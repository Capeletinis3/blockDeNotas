'use strict';
/*
 * NexoDesign: servidor estático para Hostinger (despliegue como app Node.js).
 *
 * Cuando el sitio se publica como aplicación Node.js, Hostinger no aplica el
 * archivo .htaccess. Este servidor reproduce sus reglas de seguridad:
 *   - mismas cabeceras (CSP con Trusted Types, nosniff, X-Frame-Options,
 *     Referrer-Policy, Permissions-Policy, COOP, CORP); HSTS sigue apagado;
 *   - redirección de http a https cuando el proxy de Hostinger lo indica;
 *   - sólo GET y HEAD (el resto responde 405);
 *   - 404 para archivos ocultos (salvo /.well-known/), respaldos y
 *     configuración, y protección contra recorrido de rutas;
 *   - página 404 propia, tipos MIME correctos y la misma política de caché.
 * Sin dependencias externas: sólo módulos incluidos en Node.js.
 */
const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = fs.realpathSync(path.join(__dirname, 'public'));
const PORT = Number(process.env.PORT) || 3000;

// HSTS: dejar vacío hasta confirmar que https funciona en el dominio.
// Paso 1 (prueba): HSTS=max-age=300  ·  Paso 2: HSTS=max-age=31536000
// Se activa con la variable de entorno HSTS; nunca con "preload" sin decidirlo.
const HSTS = /^max-age=\d+(; includeSubDomains)?$/.test(process.env.HSTS || '') ? process.env.HSTS : '';

const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; media-src 'self'; connect-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests; require-trusted-types-for 'script'; trusted-types 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'accelerometer=(), autoplay=(), browsing-topics=(), camera=(), display-capture=(), encrypted-media=(), fullscreen=(self), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), midi=(), payment=(), picture-in-picture=(self), publickey-credentials-get=(), screen-wake-lock=(), usb=(), xr-spatial-tracking=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
if (HSTS) SECURITY_HEADERS['Strict-Transport-Security'] = HSTS;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.txt', '.svg']);
const LONG_CACHE = new Set(['.css', '.js', '.woff2', '.jpg', '.jpeg', '.mp4']);

// Mismas reglas de bloqueo que el .htaccess.
const BLOCKED_EXT = /\.(bak|backup|old|orig|save|sav|swp|swo|tmp|temp|log|sql|sqlite|db|zip|tar|tgz|gz|bz2|7z|rar|ini|conf|cfg|config|env|ya?ml|toml|lock|md|psd|ai|sketch|fig|sh|py|php~)$/i;
const BLOCKED_NAME = /(^|\/)(package(-lock)?\.json|composer\.(json|lock)|Thumbs\.db|desktop\.ini|server\.js)$/i;
const HOST_RE = /^[a-z0-9.-]+(:\d{1,5})?$/i;

function cacheControl(ext) {
  if (ext === '.html' || ext === '.txt') return 'no-cache';
  if (LONG_CACHE.has(ext)) return 'public, max-age=604800';
  return 'no-cache';
}

function send(res, status, headers, body, isHead) {
  res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
  res.end(isHead ? undefined : body);
}

function sendText(res, status, text, isHead, extra = {}) {
  send(res, status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache', ...extra }, text, isHead);
}

let notFoundPage = null;
async function sendNotFound(res, isHead) {
  try {
    if (!notFoundPage) notFoundPage = await fsp.readFile(path.join(ROOT, '404.html'));
    send(res, 404, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' }, notFoundPage, isHead);
  } catch {
    sendText(res, 404, 'No encontrado', isHead);
  }
}

// Caché en memoria de las versiones comprimidas (los archivos de texto son pocos y chicos).
const gzCache = new Map();
async function gzipped(file, stat) {
  const key = `${file}:${stat.mtimeMs}:${stat.size}`;
  let buf = gzCache.get(key);
  if (!buf) {
    buf = zlib.gzipSync(await fsp.readFile(file), { level: 9 });
    gzCache.set(key, buf);
  }
  return buf;
}

// Convierte la ruta pedida en un archivo dentro de ROOT, o null si no corresponde servirla.
function resolveRequestPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return { error: 400 };
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return { error: 400 };
  const segments = decoded.split('/');
  // Ocultos: cualquier segmento que empiece con punto, salvo /.well-known/
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (s === '..') return { error: 400 };
    if (s.startsWith('.') && !(i === 1 && s === '.well-known' && segments.length > 2)) return { blocked: true };
  }
  if (BLOCKED_EXT.test(decoded) || decoded.endsWith('~') || BLOCKED_NAME.test(decoded)) return { blocked: true };
  const full = path.resolve(ROOT, '.' + path.posix.normalize(decoded));
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) return { blocked: true };
  return { full, decoded };
}

async function handle(req, res) {
  const isHead = req.method === 'HEAD';

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendText(res, 405, 'Método no permitido', false, { Allow: 'GET, HEAD' });
  }
  if (!req.url || req.url.length > 2048 || !req.url.startsWith('/')) {
    return sendText(res, req.url && req.url.length > 2048 ? 414 : 400, 'Solicitud inválida', isHead);
  }

  const host = req.headers.host || '';
  if (!HOST_RE.test(host)) return sendText(res, 400, 'Solicitud inválida', isHead);

  // El proxy de Hostinger termina TLS e informa el protocolo original.
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  if (proto === 'http') {
    return send(res, 301, { Location: `https://${host}${req.url}`, 'Cache-Control': 'no-cache' }, '', isHead);
  }

  const qIndex = req.url.indexOf('?');
  const pathname = qIndex === -1 ? req.url : req.url.slice(0, qIndex);
  const query = qIndex === -1 ? '' : req.url.slice(qIndex);

  const r = resolveRequestPath(pathname);
  if (r.error) return sendText(res, r.error, 'Solicitud inválida', isHead);
  if (r.blocked) return sendNotFound(res, isHead);

  let file = r.full;
  let stat;
  try {
    stat = await fsp.stat(file);
    if (stat.isDirectory()) {
      // Como Apache: /planes -> /planes/ (los enlaces relativos lo necesitan).
      if (!pathname.endsWith('/')) {
        return send(res, 301, { Location: `${pathname}/${query}`, 'Cache-Control': 'no-cache' }, '', isHead);
      }
      file = path.join(file, 'index.html');
      stat = await fsp.stat(file);
    }
    // No seguir enlaces simbólicos hacia fuera de la carpeta pública.
    const real = await fsp.realpath(file);
    if (!real.startsWith(ROOT + path.sep)) return sendNotFound(res, isHead);
    if (!stat.isFile()) return sendNotFound(res, isHead);
  } catch {
    return sendNotFound(res, isHead);
  }

  const ext = path.extname(file).toLowerCase();
  const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': cacheControl(ext),
    'Last-Modified': stat.mtime.toUTCString(),
    ETag: etag,
    'Accept-Ranges': 'bytes',
  };
  if (COMPRESSIBLE.has(ext)) headers.Vary = 'Accept-Encoding';

  const inm = req.headers['if-none-match'];
  const ims = req.headers['if-modified-since'];
  if ((inm && inm.split(',').map((s) => s.trim()).includes(etag)) ||
      (!inm && ims && Date.parse(ims) >= Math.floor(stat.mtimeMs / 1000) * 1000)) {
    return send(res, 304, { ETag: etag, 'Cache-Control': headers['Cache-Control'], 'Last-Modified': headers['Last-Modified'] }, '', true);
  }

  // Rangos (los videos los necesitan, sobre todo en Safari).
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    let start;
    let end;
    if (m && (m[1] !== '' || m[2] !== '')) {
      if (m[1] === '') { start = Math.max(0, stat.size - Number(m[2])); end = stat.size - 1; }
      else { start = Number(m[1]); end = m[2] === '' ? stat.size - 1 : Math.min(Number(m[2]), stat.size - 1); }
    }
    if (start === undefined || start > end || start >= stat.size) {
      return send(res, 416, { 'Content-Range': `bytes */${stat.size}`, 'Cache-Control': 'no-cache' }, '', isHead);
    }
    res.writeHead(206, { ...SECURITY_HEADERS, ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
    if (isHead) return res.end();
    return pipeFile(fs.createReadStream(file, { start, end }), res);
  }

  if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    const body = await gzipped(file, stat);
    return send(res, 200, { ...headers, 'Content-Encoding': 'gzip', 'Content-Length': body.length }, body, isHead);
  }

  res.writeHead(200, { ...SECURITY_HEADERS, ...headers, 'Content-Length': stat.size });
  if (isHead) return res.end();
  return pipeFile(fs.createReadStream(file), res);
}

function pipeFile(stream, res) {
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

if (process.argv.includes('--check')) {
  // Usado como "build": confirma que la carpeta pública está completa.
  for (const f of ['index.html', 'planes/index.html', '404.html', '.well-known/security.txt']) {
    fs.accessSync(path.join(ROOT, f));
  }
  console.log('public/ OK');
  process.exit(0);
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(() => {
    if (!res.headersSent) sendText(res, 500, 'Error interno', false);
    else res.destroy();
  });
});
server.headersTimeout = 15000;
server.requestTimeout = 30000;
server.listen(PORT, () => console.log(`NexoDesign escuchando en el puerto ${PORT}`));

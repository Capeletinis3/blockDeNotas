#!/usr/bin/env bash
# Verifica, desde afuera, la configuración de seguridad publicada de NexoDesign.
# Uso:   bash verificar-produccion.sh tudominio.com
#        bash verificar-produccion.sh localhost:8443 --inseguro   (sólo pruebas locales con certificado propio)
# Sólo hace peticiones GET/HEAD y algunas de métodos no permitidos a TU dominio.
set -u
DOM="${1:?Indicá el dominio, por ejemplo: bash verificar-produccion.sh nexodesign.com.ar}"
K=""; [ "${2:-}" = "--inseguro" ] && K="-k"
BASE="https://$DOM"
ok=0; fail=0
pass(){ printf '  [OK]    %s\n' "$1"; ok=$((ok+1)); }
bad(){ printf '  [FALLA] %s\n' "$1"; fail=$((fail+1)); }

echo "== 1. HTTPS y redirección"
code=$(curl -s $K -o /dev/null -w '%{http_code}' "$BASE/")
[ "$code" = "200" ] && pass "https://$DOM responde 200" || bad "https://$DOM responde $code"
loc=$(curl -s $K -o /dev/null -w '%{http_code} %{redirect_url}' "http://${DOM%%:*}/" 2>/dev/null)
case "$loc" in 301\ https://*) pass "http:// redirige con 301 a https:// ($loc)";; *) bad "http:// no redirige a https:// (obtenido: '$loc')";; esac

echo "== 1b. Páginas del sitio"
pg(){ c=$(curl -s $K -o /dev/null -w '%{http_code}' "$BASE/$1"); [ "$c" = "$2" ] && pass "/$1 -> $c" || bad "/$1 -> $c (se esperaba $2)"; }
pg "" 200
pg "planes/" 200
pg "no-existe-$$" 404
curl -s $K "$BASE/no-existe-$$" | grep -q 'Página no encontrada' && pass "Página 404 propia" || bad "La 404 no es la propia (revisar ErrorDocument)"
st=$(curl -s $K "$BASE/.well-known/security.txt")
echo "$st" | grep -q '^Contact:' && pass "security.txt publicado" || bad "security.txt no accesible"
exp=$(echo "$st" | sed -n 's/^Expires: *//p'); [ -n "$exp" ] && echo "  [INFO]  security.txt vence: $exp (renovarlo antes)"

echo "== 2. Cabeceras de seguridad"
H=$(curl -s $K -D - -o /dev/null "$BASE/" | tr -d '\r')
chk(){ echo "$H" | grep -qi "^$1: .*$2" && pass "$1" || bad "$1 ausente o distinta (se esperaba: $2)"; }
chk 'Content-Security-Policy' "default-src 'none'"
chk 'Content-Security-Policy' "frame-ancestors 'none'"
chk 'X-Content-Type-Options' 'nosniff'
chk 'X-Frame-Options' 'DENY'
chk 'Referrer-Policy' 'strict-origin-when-cross-origin'
chk 'Permissions-Policy' 'camera=()'
chk 'Cross-Origin-Opener-Policy' 'same-origin'
chk 'Cross-Origin-Resource-Policy' 'same-origin'
if echo "$H" | grep -qi '^Strict-Transport-Security:'; then
  pass "HSTS activo: $(echo "$H" | grep -i '^Strict-Transport-Security:' | cut -d' ' -f2-)"
else
  echo "  [INFO]  HSTS todavía no activado (ver GUIA_PUBLICACION.md, paso 6)"
fi
echo "$H" | grep -qi '^X-Powered-By:' && bad "Se expone X-Powered-By" || pass "Sin X-Powered-By"
echo "  [INFO]  Cabecera Server: $(echo "$H" | grep -i '^Server:' | cut -d' ' -f2- || echo '(no enviada)')"

echo "== 3. Tipos MIME"
mime(){ ct=$(curl -s $K -o /dev/null -w '%{content_type}' "$BASE/$1"); case "$ct" in $2*) pass "$1 -> $ct";; *) bad "$1 -> '$ct' (se esperaba $2)";; esac; }
mime assets/css/styles.css text/css
mime assets/js/main.js text/javascript
mime assets/fonts/montserrat-latin.woff2 font/woff2
mime assets/video/sneakpick-demostracion-h264.mp4 video/mp4

echo "== 4. Archivos y carpetas que no deben ser accesibles"
for p in .env .git/config .htaccess index.html.bak backup.zip README.md assets/ assets/img/; do
  c=$(curl -s $K -o /dev/null -w '%{http_code}' "$BASE/$p")
  case "$c" in 403|404) pass "/$p -> $c";; *) bad "/$p -> $c";; esac
done

echo "== 5. Métodos HTTP"
for m in POST PUT DELETE PATCH OPTIONS; do
  c=$(curl -s $K -o /dev/null -w '%{http_code}' -X "$m" "$BASE/")
  case "$c" in 403|405|501) pass "$m -> $c";; *) bad "$m -> $c";; esac
done

echo
echo "Resultado: $ok correctas, $fail fallas."
[ "$fail" -eq 0 ]

// Tu versión (zip, http://localhost:8090) vs. versión endurecida (Apache + .htaccess, https://localhost:8443)
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const ORIG = 'http://localhost:8090/', NEW = 'https://localhost:8443/';
const pages = [['inicio', ''], ['planes', 'planes/']];
const vps = [{ n: 'desktop', w: 1440, h: 900 }, { n: 'tablet', w: 820, h: 1180 }, { n: 'mobile', w: 390, h: 844, m: true }];

async function open(browser, url, vp, scheme) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m,
    colorScheme: scheme, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  const log = { console: [], errors: [], failed: [], hosts: new Set(), status: [] };
  page.on('console', m => log.console.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', e => log.errors.push(String(e)));
  page.on('requestfailed', r => { if (!/\.mp4$/.test(r.url())) log.failed.push(r.url()); });
  page.on('response', r => { if (r.status() >= 400) log.status.push(`${r.status()} ${r.url()}`); });
  page.on('request', r => { try { log.hosts.add(new URL(r.url()).host); } catch (e) {} });
  await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`)); });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page, log };
}

(async () => {
  const browser = await chromium.launch();
  const rep = [];
  for (const [pn, path] of pages) for (const vp of vps) for (const scheme of ['light', 'dark']) {
    const a = await open(browser, ORIG + path, vp, scheme), b = await open(browser, NEW + path, vp, scheme);
    const r = { page: pn, vp: vp.n, scheme };
    for (const [k, x] of [['orig', a], ['new', b]]) {
      await x.page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await x.page.waitForTimeout(200);
      await x.page.screenshot({ path: `${OUT}/${pn}-${vp.n}-${scheme}-${k}.png`, fullPage: true, animations: 'disabled' });
    }
    r.textEqual = (await a.page.evaluate(() => document.body.innerText)) === (await b.page.evaluate(() => document.body.innerText));
    r.htmlEqual = (await a.page.content()) === (await b.page.content());
    r.font = await b.page.evaluate(() => document.fonts.check('700 20px Montserrat'));
    r.details = await b.page.evaluate(async () => { const d = document.querySelector('details'); if (!d) return 'n/a'; d.querySelector('summary').click(); await new Promise(r => setTimeout(r, 50)); return d.open; });
    r.csp = await b.page.evaluate(() => window.__csp);
    r.log = { ...b.log, hosts: [...b.log.hosts] };
    r.origHosts = [...a.log.hosts];
    rep.push(r);
    await a.ctx.close(); await b.ctx.close();
  }
  // Navegación real entre páginas y anclas (clic)
  const n = await open(browser, NEW, vps[0], 'dark');
  const nav = [];
  for (const sel of ['a[href="planes/#tiendas-online"]', 'a[href="../#proyectos"]', 'a[href="planes/"]']) {
    try {
      await n.page.locator(sel).first().click();
      await n.page.waitForLoadState('networkidle');
      const id = new URL(n.page.url()).hash.slice(1);
      nav.push({ sel, url: n.page.url().replace(NEW, '/'), targetExists: id ? await n.page.evaluate(i => !!document.getElementById(i), id) : 'sin ancla' });
    } catch (e) { nav.push({ sel, error: String(e).slice(0, 120) }); }
  }
  // 404 en ruta profunda: estilos cargan por rutas absolutas
  const p4 = await open(browser, NEW + 'planes/x/y/noexiste', vps[2], 'light');
  const notFound = { title: await p4.page.title(), font: await p4.page.evaluate(() => getComputedStyle(document.body).fontFamily.slice(0, 12)),
    logo: await p4.page.evaluate(() => document.querySelector('.brand img').naturalWidth), csp: await p4.page.evaluate(() => window.__csp), log: { ...p4.log, hosts: [...p4.log.hosts] } };
  await p4.page.screenshot({ path: `${OUT}/404-mobile.png`, fullPage: true });
  fs.writeFileSync(`${OUT}/report2.json`, JSON.stringify({ rep, nav, notFound }, null, 1));
  await browser.close();
  console.log('done');
})();

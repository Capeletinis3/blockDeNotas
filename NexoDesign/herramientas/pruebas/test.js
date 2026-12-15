// Pruebas de regresión y seguridad: original (http://localhost:8090) vs endurecida (https://localhost:8443)
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const ORIG = 'http://localhost:8090/';
const NEW = 'https://localhost:8443/';

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true },
];
const schemes = ['light', 'dark'];

async function open(browser, url, vp, scheme) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile,
    hasTouch: !!vp.hasTouch, colorScheme: scheme, ignoreHTTPSErrors: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const log = { console: [], errors: [], failed: [], hosts: new Set(), csp: [] };
  page.on('console', m => log.console.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', e => log.errors.push(String(e)));
  page.on('requestfailed', r => log.failed.push(`${r.url()} ${r.failure() && r.failure().errorText}`));
  page.on('request', r => { try { log.hosts.add(new URL(r.url()).host); } catch (e) {} });
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page, log };
}

async function styles(page) {
  return page.evaluate(() => {
    const props = ['display','position','width','height','margin','padding','font-family','font-size','font-weight','line-height',
      'color','background-color','background-image','border','border-radius','justify-content','max-width','opacity','transform','box-shadow'];
    return [...document.querySelectorAll('body *')].filter(e => e.tagName !== 'SOURCE').map((el, i) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return { i, tag: el.tagName, rect: [r.x, r.y, r.width, r.height].map(Math.round).join(','),
        s: props.map(p => { let v = cs.getPropertyValue(p); if (p === 'background-image') v = v.replace(/url\([^)]*\)/g, 'url()'); return v; }).join('|') };
    });
  });
}

(async () => {
  const browser = await chromium.launch();
  const report = { version: browser.version(), runs: [] };
  for (const vp of viewports) for (const scheme of schemes) {
    const a = await open(browser, ORIG, vp, scheme);
    const b = await open(browser, NEW, vp, scheme);
    const run = { vp: vp.name, scheme };
    // Fuente efectivamente cargada
    run.fontsNew = await b.page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight + ' ' + f.unicodeRange.slice(0, 12)));
    run.montserratRendered = await b.page.evaluate(() => document.fonts.check("700 20px Montserrat"));
    // Estilos computados y geometría de todos los elementos
    const sa = await styles(a.page), sb = await styles(b.page);
    const diffs = [];
    if (sa.length !== sb.length) diffs.push(`count ${sa.length} vs ${sb.length}`);
    for (let i = 0; i < Math.min(sa.length, sb.length); i++) {
      if (sa[i].tag !== sb[i].tag || sa[i].s !== sb[i].s || sa[i].rect !== sb[i].rect) {
        if (sa[i].tag === 'SOURCE' || sb[i].tag === 'SOURCE') continue;
        diffs.push({ i, a: sa[i], b: sb[i] });
      }
    }
    run.styleDiffs = diffs.slice(0, 5); run.styleDiffCount = diffs.length;
    // Capturas de página completa y comparación de píxeles
    for (const [k, x] of [['orig', a], ['new', b]]) {
      await x.page.evaluate(() => window.scrollTo(0, 0));
      await x.page.waitForTimeout(150);
      await x.page.screenshot({ path: `${OUT}/${vp.name}-${scheme}-${k}.png`, fullPage: true, animations: 'disabled' });
    }
    // Animación de la línea de tiempo: estado en varias posiciones de scroll
    run.timeline = [];
    for (const frac of [0.2, 0.35, 0.45, 0.6]) {
      const st = [];
      for (const x of [a, b]) {
        st.push(await x.page.evaluate(async f => {
          window.scrollTo({ top: document.documentElement.scrollHeight * f, behavior: 'instant' });
          await new Promise(r => setTimeout(r, 200));
          const tl = document.querySelector('.tl');
          return { act: tl.classList.contains('act'), pg: tl.querySelector('.pg').style.height,
            on: [...tl.querySelectorAll('.sp')].map(s => s.classList.contains('on') ? 1 : 0).join('') };
        }, frac));
      }
      run.timeline.push({ frac, orig: st[0], new: st[1], equal: JSON.stringify(st[0]) === JSON.stringify(st[1]) });
    }
    // Videos: fuente elegida, reproducción real
    run.videos = [];
    for (const [k, x] of [['orig', a], ['new', b]]) {
      const vids = await x.page.$$('video');
      for (let i = 0; i < vids.length; i++) {
        await vids[i].scrollIntoViewIfNeeded();
        const r = await vids[i].evaluate(async v => {
          v.muted = true;
          let err = null;
          try { await Promise.race([v.play(), new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), 6000))]); }
          catch (e) { err = String(e.message || e); }
          await new Promise(r => setTimeout(r, 1200));
          const out = { currentSrc: v.currentSrc.split('/').pop(), t: +v.currentTime.toFixed(2), readyState: v.readyState,
            w: v.videoWidth, h: v.videoHeight, error: v.error && v.error.code, playErr: err,
            posterOk: await new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth > 0); im.onerror = () => res(false); im.src = v.poster; }) };
          v.pause();
          return out;
        });
        run.videos.push({ k, i, ...r });
      }
    }
    // Enlaces
    run.links = await b.page.$$eval('a', as => as.map(x => ({ href: x.getAttribute('href'), rel: x.rel, target: x.target, text: x.textContent.trim() })));
    run.linksOrig = await a.page.$$eval('a', as => as.map(x => ({ href: x.getAttribute('href'), text: x.textContent.trim() })));
    run.textEqual = (await a.page.evaluate(() => document.body.innerText)) === (await b.page.evaluate(() => document.body.innerText));
    run.cspNew = await b.page.evaluate(() => window.__csp);
    run.logNew = { console: b.log.console, errors: b.log.errors, failed: b.log.failed, hosts: [...b.log.hosts] };
    run.logOrig = { console: a.log.console, errors: a.log.errors, failed: a.log.failed, hosts: [...a.log.hosts] };
    report.runs.push(run);
    await a.ctx.close(); await b.ctx.close();
  }
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
  await browser.close();
  console.log('done');
})();

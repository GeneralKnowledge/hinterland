// The page in a browser, on a wide screen and a phone, with a tap and another setup: node grown/tools/page.mjs out-folder
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const out = process.argv[2],
  srv = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  one = async (name, o, f) => {
    const p = await (await b.newContext(o)).newPage(),
      bad = [];
    p.on('pageerror', e => bad.push(e.message));
    p.on('console', m => m.type() === 'error' && !/fonts|ERR_/.test(m.text()) && bad.push(m.text()));
    const t = Date.now();
    await p.goto(srv.url + 'grown/', { waitUntil: 'domcontentloaded' });
    const ready = () => p.waitForFunction(() => document.querySelector('#view').dataset.ready, null, { timeout: 90000 });
    await ready();
    console.log(name, 'ready after', Date.now() - t, 'ms');
    await f(p, ready);
    console.log(name, bad.length ? bad : 'no errors', 'too wide by', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  };
fs.mkdirSync(out, { recursive: true });
await Promise.all([
  one('wide', { viewport: { width: 1360, height: 850 } }, async (p, ready) => {
    // the picture further down the page: the same land without marks
    const pic = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 750; window.grown.scene(c.getContext('2d'), 750); return c.toDataURL('image/jpeg', 0.88); }); // prettier-ignore
    fs.writeFileSync(out + '/grown.jpg', Buffer.from(pic.split(',')[1], 'base64'));
    await p.mouse.click(740, 300);
    await p.waitForTimeout(300);
    await p.screenshot({ path: out + '/wide.png', fullPage: true });
    await p.evaluate(() => delete document.querySelector('#view').dataset.ready);
    await p.click('[data-p=sand]');
    await ready();
    await p.screenshot({ path: out + '/sand.png' });
    await p.evaluate(() => { delete document.querySelector('#view').dataset.ready; window.grown.change({ rain: 0.54, warm: 18, high: 1, lie: 'today', km: 300 }); }); // prettier-ignore
    await ready();
    await p.screenshot({ path: out + '/300.png' });
  }),
  one('phone', { viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, async p => {
    const at = await p.evaluate(() => { const g = window.grown, t = g.lived.list[1].at, n = g.land.n, b = document.querySelector('#view').getBoundingClientRect(); return [b.left + (t % n + 0.5) / n * b.width, b.top + (((t / n) | 0) + 0.5) / n * b.height]; }); // prettier-ignore
    await p.touchscreen.tap(...at);
    await p.waitForTimeout(300);
    console.log('phone, a tap says:', (await p.textContent('#why')).slice(0, 160));
    await p.screenshot({ path: out + '/phone.png' });
    await p.locator('#sea').scrollIntoViewIfNeeded();
    await p.evaluate(() => scrollBy(0, 200));
    await p.waitForTimeout(200);
    await p.screenshot({ path: out + '/phone2.png' });
  }),
]);
await b.close();
srv.close();

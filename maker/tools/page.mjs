// Opens the page, wide and phone size, tries both views, and saves pictures: node maker/tools/page.mjs out-prefix [seed of the yard]
import path from 'path';
import { serve, browser } from '../../base/tools/browser.mjs';
const [out, seed = 0.35] = process.argv.slice(2),
  missing = [], s = await serve(path.resolve(import.meta.dirname, '../..'), missing), b = await browser(); // prettier-ignore
await Promise.all(
  [['wide', 1280, 800], ['phone', 390, 780]].map(async ([n, width, height]) => {
    const c = await b.newContext({ viewport: { width, height }, hasTouch: n === 'phone', reducedMotion: 'reduce' }), p = await c.newPage(); // prettier-ignore
    p.on('pageerror', e => console.log(n, 'FAULT', e.message, e.stack));
    p.on('console', m => m.type() === 'error' && console.log(n, 'said', m.text()));
    const calm = () => p.waitForFunction(() => window.maker && !document.getElementById('busy').textContent, null, { timeout: 90000 });
    await p.goto(s.url + 'maker/', { waitUntil: 'domcontentloaded' });
    await calm();
    await p.waitForTimeout(3000);
    await p.screenshot({ path: `${out}-${n}-1.png` });
    for (let i = 0; i < 4; i++) {
      await p.click('#surprise');
      await p.waitForTimeout(80);
      await calm();
      console.log(n, await p.textContent('#title'), '|', await p.textContent('#need'));
    }
    await p.click('#tab-yard');
    await p.waitForTimeout(100);
    if (+seed !== 0.35) await p.evaluate(s => maker.live(s), +seed);
    await calm();
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `${out}-${n}-2.png` });
    // tap the thing nearest to the middle, as a finger would
    const at = await p.evaluate(() => { const c = document.getElementById('view').getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height * 0.5]; }); // prettier-ignore
    for (const [x, y] of [[0, 0], [60, 20], [-60, 20], [90, -20], [-90, -20], [30, 60]]) {
      await p.mouse.click(at[0] + x, at[1] + y);
      await p.waitForTimeout(300);
      if (await p.$('#back')) break;
    }
    if (!(await p.$('#back'))) (console.log(n, 'nothing tapped'), await p.click('#best'));
    await p.waitForTimeout(2000);
    await p.screenshot({ path: `${out}-${n}-3.png` });
    await p.fill('#year', '-30');
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `${out}-${n}-4.png` });
    console.log(n, 'widest', await p.evaluate(() => document.documentElement.scrollWidth), 'of', width);
  }),
); // prettier-ignore
console.log('missing', missing);
await b.close();
s.close();

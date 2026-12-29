// The beasts of js/views.js for drawings/, each on its own: node hinterland/tools/drawn-beasts.mjs [names] [LOOK=folder]     a few seconds each. See drawings.mjs.
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
import { BEASTS } from '../js/views.js';
import { keep, plate } from './plates.mjs';

const { LOOK } = process.env,
  names = process.argv.slice(2),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 1000, height: 660 }, deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('FAULT', e.stack));
await p.goto(s.url + 'base/tools/beasts.html', { timeout: 200000 });
await p.waitForFunction(() => window.bench, null, { timeout: 200000 });
await p.evaluate(`window.plate = ${plate}`);
for (const k of Object.keys(BEASTS).filter(k => !names.length || names.includes(k))) {
  const r = await p.evaluate(
    async ([k, { of = k, do: does, t = 3, side, size }, look]) => {
      const { stage } = bench,
        { Drawn } = await import('base/drawn.js'),
        pen = (window.pen ??= new Drawn(stage));
      bench.show(of, does, { w: 1000, h: 660, look: 1, from: t, long: t + 0.01, side, size });
      const far = size / (1000 / 660) / 2 / Math.tan(Math.PI / 18);
      pen.open();
      stage.draw(0, { full: true });
      const p = pen.take({ wide: 800, a: 0.66, far: far + size * 0.75, close: 1.1 });
      // a brown coat is not drawn brown: only where the light does not come is it dark
      for (let i = 0; i < p.px.length; i += 4) p.px[i] = 255 * Math.min(1, 0.36 + 1.25 * (p.px[i] / 255));
      return window.plate(pen, p, look);
    },
    [k, BEASTS[k], !!LOOK],
  );
  keep(k, r, LOOK);
}
await b.close();
s.close?.();

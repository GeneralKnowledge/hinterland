// Looks for surfaces that share a plane, which flicker because the graphics card can't tell which is in front: node hinterland/tools/flicker.mjs <packed folder> [from] [to]
// It draws each Watch scene three times from the same place, with the near plane moved by a hair. Nothing but such surfaces changes. Under 100 dots is noise.
import { serve, browser } from '../../base/tools/browser.mjs';
const [dir, from = 0, to = 99] = process.argv.slice(2),
  s = await serve(dir),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 645, height: 840 } });
p.on('pageerror', e => console.log('ERROR', e.stack.slice(0, 400)));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  const P = WebGL2RenderingContext.prototype; // while a scene goes on to its moment nothing is drawn, or it would take minutes
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const o = P[k];
    P[k] = function (...a) {
      if (!window.idle) return o.apply(this, a);
    };
  }
});
await p.goto(s.url + 'index.html', { waitUntil: 'commit' });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 90000 }); // prettier-ignore
await p.evaluate(() => game.watch.choose());
for (let k = +from; k < +to; k++) {
  const r = await p.evaluate(async k => {
    const w = game.watch,
      q = w.list[k],
      { cam } = game.stage,
      out = [];
    if (!q) return null;
    window.idle = true;
    await w.start(q);
    w.pace(1);
    for (const secs of [4, 10]) {
      for (let n = 0; w.now === q && n < secs * 20; n++) {
        while (!w.on && w.now === q) await new Promise(r => setTimeout(r, 60));
        w.frame(1 / 20);
        if (w.fast === 0) w.pace(1);
      }
      window.idle = false;
      const near = cam.near,
        seen = [0, 1, 2].map(i => {
          cam.near = near * (1 + i * 0.0007);
          cam.updateProjectionMatrix();
          game.draw(true);
          const c = Object.assign(document.createElement('canvas'), { width: 645, height: 840 }).getContext('2d'); // prettier-ignore
          c.drawImage(document.querySelector('canvas'), 0, 0, 645, 840);
          return c.getImageData(0, 0, 645, 840).data;
        });
      window.idle = true;
      cam.near = near;
      cam.updateProjectionMatrix();
      const [a, ...l] = seen;
      if (a.every((v, i) => v === a[i % 4])) throw Error('the picture is empty');
      let n = 0;
      for (let i = 0; i < a.length; i += 4)
        if (l.some(b => [0, 1, 2].some(j => Math.abs(a[i + j] - b[i + j]) > 12))) n++;
      out.push(n);
    }
    return `${out.join(' ')} dots  ${q.title}`;
  }, k);
  if (!r) break;
  console.log(k, r);
}
await b.close();
process.exit(0);

// Takes the plates of js/views.js: goes to each place, looks, and keeps what is needed to draw it (base/drawn.js) in hinterland/drawings/.
//   node hinterland/tools/drawings.mjs [names] [LOOK=folder for what they look like drawn] [PAGES=2]       about a minute each, afterwards index.js is written anew
// The beasts have a tool of their own, drawn-beasts.mjs; how a plate is kept is in plates.mjs.
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
import { VIEWS } from '../js/views.js';
import { keep, plate } from './plates.mjs';

const { LOOK, PAGES = 2 } = process.env,
  names = process.argv.slice(2),
  list = Object.keys(VIEWS).filter(k => !names.length || names.includes(k)),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
const work = async () => {
  const p = await (await b.newContext({ viewport: { width: 1000, height: 660 } })).newPage();
  p.on('pageerror', e => console.log(e.stack));
  await p.addInitScript(() => (window.BASE_TEST = true));
  await p.goto(s.url + 'hinterland/index.html', { waitUntil: 'commit', timeout: 1800000 });
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 1800000 }); // prettier-ignore
  await p.evaluate(`window.plate = ${plate}`);
  await p.evaluate(() => {
    const g = game;
    g.shell.play();
    g.weather.next = 1e9;
    g.quality.auto = false;
    g.view(true);
  });
  while (list.length) {
    const k = list.shift();
    try {
      const r = await p.evaluate(
        async ([k, V, look]) => {
          const g = game,
            { stage } = g,
            { Drawn } = await import('base/drawn.js'),
            pen = (window.pen ??= new Drawn(stage));
          g.shell.play();
          g.st.T = Math.floor(g.st.T) + (V.hour ?? 0.16);
          const at = typeof V.at === 'string' ? g.places.flatMap(p => p.list).find(p => p[0] === V.at.replace('’', "'"))[1]() : { x: V.at[0], z: V.at[1], yaw: V.at[2], pitch: V.at[3] }; // prettier-ignore
          g.visit(at);
          if (at.x !== undefined) g.st.T = Math.floor(g.st.T) + (V.hour ?? 0.16);
          for (let i = 0; i < 20; i++) g.update(1 / 30);
          g.tend(1, true);
          g.settled();
          for (let i = 0; i < 20; i++) g.update(1 / 30);
          g.tend(1, true);
          const c = stage.carried.map(o => [o, o.visible]);
          for (const [o] of c) o.visible = false;
          // from a roof across the way, for what is too large to be seen from its own square
          if (V.from) {
            const { back, up, side = 0, pitch } = V.from,
              { eye } = stage,
              [s, c] = [Math.sin(eye.yaw), Math.cos(eye.yaw)];
            Object.assign(eye, { x: eye.x + back * s + side * c, y: eye.y + up, z: eye.z + back * c - side * s, pitch, yaw: eye.yaw + (V.from.yaw ?? 0) }); // prettier-ignore
          }
          pen.open();
          stage.draw(g.landT, { full: true });
          const p = pen.take({ wide: 800, a: 0.66, mid: V.mid, tall: V.tall });
          for (const [o, v] of c) o.visible = v;
          return { ...(await window.plate(pen, p, look)), at: [Math.round(g.st.x), Math.round(g.st.z)] };
        },
        [k, VIEWS[k], !!LOOK],
      );
      keep(k, r, LOOK);
    } catch (e) {
      console.log('FAULT', k, e.message.slice(0, 300));
    }
  }
  await p.close();
};
await Promise.all(Array.from({ length: +PAGES }, work));
await b.close();
s.close?.();

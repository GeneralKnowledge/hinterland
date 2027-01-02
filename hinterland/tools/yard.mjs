// The house that keeps fighters (js/schoolyard.js): node hinterland/tools/yard.mjs [views=name,...] [city=1] with LOOK=folder for pictures, BIG=1 twice as sharp.
// Goes there at several hours of a day of practice and of an open day, says who does what, and looks at it from a camera that belongs to nobody.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const arg = n => process.argv.find(a => a.startsWith(n + '='))?.slice(n.length + 1),
  city = +(arg('city') ?? 0),
  views = arg('views')?.split(','),
  { LOOK, BIG } = process.env,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  };
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const c = await b.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: BIG ? 2 : 1 }),
  p = await c.newPage();
let up = false;
p.on('pageerror', e => (say(false, e.message + ' ' + e.stack), up || process.exit(1)));
p.on('console', m => m.type() === 'error' && say(false, m.text().slice(0, 600)));
await p.addInitScript(() => (window.BASE_TEST = true));
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 100000,
});
up = true;
console.log('loaded', performance.now() | 0);
const began = await p.evaluate(city => {
  document.getElementById('title').hidden = true;
  game.shell.play();
  game.weather.next = 1e9;
  window.Y = game.schools.all[city];
  window.run = (n, dt = 1 / 30) => {
    for (let i = 0; i < n; i++) game.update(dt);
  };
  // the day as the calendar has it, which may be another part of it than st.T says
  window.hour = u => {
    for (let i = 0; i < 2; i++) {
      const on = (((u - (game.date() % 1)) % 1) + 1) % 1;
      if (on < 0.9999) game.st.T += on; // it is that hour already, give or take a hair
    }
    game.living.advance(game.date());
  };
  // whoever plays stands at x, z of the yard
  window.stand = (x, z, yaw = 0, y = 0) => {
    const [X, Z] = Y.to(x, z);
    game.visit({ x: X, z: Z, yaw: yaw + Y.at.yaw, pitch: 0 });
    Object.assign(game.st, { x: X, z: Z, y: Y.at.y + y });
  };
  window.from = (x, y, z, X, Yy, Z, fov = 62) => {
    const [a, b] = Y.to(x, z),
      [A, B] = Y.to(X, Z),
      { eye, stage } = game,
      d = Math.hypot(A - a, B - b);
    stage.cam.fov = fov;
    stage.cam.updateProjectionMatrix();
    Object.assign(eye, { x: a, y: Y.at.y + y, z: b, yaw: Math.atan2(a - A, b - B), pitch: Math.atan2(Yy - y, d), roll: 0 }); // prettier-ignore
    Y.whip(0.0001); // it is drawn from where the eye is
    for (let i = 0; i < 2; i++) game.draw(true);
  };
  const P = Y.rules;
  // if nobody keeps fighters just now: as on the first day, somebody begins
  P.begins();
  return {
    at: Y.at,
    house: P?.s.house && {
      lord: P.s.house.lord,
      men: P.men.length,
      next: P.s.house.next,
      whip: P.name(P.s.house.whip),
    },
    day: game.date(),
  };
}, city);
console.log(JSON.stringify(began));
if (process.env.TIME)
  console.log(
    await p.evaluate(() => {
      const o = [],
        t = (n, f) => {
          const a = performance.now();
          f();
          o.push(n + ' ' + ((performance.now() - a) | 0));
        };
      t('hour', () => hour(0.42));
      t('stand', () => stand(10, 6, 0.8));
      t('run1', () => run(1));
      t('run30', () => run(30));
      t('run30', () => run(30));
      const u = game.schools.update.bind(game.schools);
      let n = 0;
      game.schools.update = (...a) => {
        const s = performance.now();
        u(...a);
        n += performance.now() - s;
      };
      t('run30', () => run(30));
      o.push('of it schools ' + (n | 0));
      t('draw', () => game.draw(true));
      return o.join(', ');
    }),
  );
const shot = async (n, v) => {
  if (!LOOK) return;
  await p.evaluate(v => from(...v), v);
  // the picture alone, without what is written over it
  await p.addStyleTag({ content: 'body > *:not(#view) { visibility: hidden !important }' });
  await p.screenshot({ path: path.join(LOOK, n + '.png') });
};
const tell = async what =>
  console.log(
    what,
    JSON.stringify(
      await p.evaluate(() => {
        const l = {};
        for (const a of Y.actors.values()) { const k = a.fights ? 'fights' : a.held ? 'held ' + a.act : a.there ? (a.want?.act ?? '-') : 'walks'; l[k] = (l[k] ?? 0) + 1; } // prettier-ignore
        return {
          u: +Y.u.toFixed(3),
          phase: Y.rules.phase(Y.u),
          ...l,
          packed: Y.packed?.filter(e => e.on).length,
          bout: Y.bout && [Y.bout.b.kind, Y.bout.state, Y.bout.t | 0],
        };
      }),
    ),
  );
const want = n => !views || views.includes(n);
// houses come and go: where there is none today, one begins
if (!began.house)
  say(
    await p.evaluate(() => {
      // somebody must have the coin for it, and there must be some who can be had: if not today, then some day soon
      for (let i = 0; i < 40 && !Y.rules.begins(); i++) {
        game.st.T += 1;
        game.living.advance(game.date());
      }
      return !!Y.rules.s.house;
    }),
    'nobody keeps fighters there: somebody begins',
  );
// ---- a day of practice
if (want('outside')) {
  await p.evaluate(() => { hour(0.2); stand(0, -24, Math.PI); run(20); }); // prettier-ignore
  await shot('outside', [24, 15, -42, 0, 2, 6]);
  await shot('gate', [-3, 1.8, -27, 0, 3, -10]);
  await shot('above', [30, 34, -26, 0, 0, 8]);
  await shot('behind', [-22, 11, 54, 0, 2, 16]);
}
for (const [n, u, v, secs] of [
  ['posts', 0.08, [6, 1.7, -2, -8, 1, -7], 12],
  ['pairs', 0.2, [6.2, 1.9, 4.6, -3, 1, -5], 16],
  ['two', 0.33, [-12, 5, -12.5, 2, 0.5, 0], 16],
  ['mass', 0.41, [3.4, 5.1, 9.2, -1, 0.5, -5], 12],
  ['meal', 0.27, [11.4, 1.7, -1, 15, 0.9, 2], 8],
  ['night', 0.85, [-12, 1.7, 2.4, -17, 0.6, 0], 2],
]) {
  if (!want(n)) continue;
  await p.evaluate(([u]) => { hour(u); stand(10, 6, 0.8); }, [u]); // prettier-ignore
  for (let i = 0; i < secs; i += 4) await p.evaluate(() => run(120));
  await tell(n);
  await shot(n, v);
  if (n === 'pairs') await shot('balcony', [-1, 1.7, -3, 0, 3.9, 9]);
}
for (const [n, v] of [
  ['hall', [-6.5, 5, 17.3, 2, 4, 12]],
  ['court', [4.2, 2.6, 27.2, -3.5, 2.2, 18.5]],
  ['view', [0.3, 5, 11.6, 0, 0.5, -6]],
]) {
  if (!want(n)) continue;
  await p.evaluate(() => { hour(0.41); stand(0, 9.6, 0); run(200); }); // prettier-ignore
  await shot(n, v);
}
// ---- an afternoon on which everybody may come in
if (want('show')) {
  const ok = await p.evaluate(() => {
    hour(0.29);
    Y.rules.shows();
    stand(10, 6, 0.8);
    hour(0.322);
    for (let i = 0; i < 2400 && Y.bout?.state !== 'fight'; i++) run(1);
    run(90);
    return Y.bout?.state;
  });
  say(ok === 'fight', `on a show day they fight: ${ok}`);
  await tell('show');
  const [x, z] = await p.evaluate(() => {
    const l = [...Y.bout.b.a, ...Y.bout.b.b].map(i => Y.actors.get(i)).filter(Boolean);
    return ['x', 'z'].map(k => l.reduce((n, a) => n + a[k] / l.length, 0));
  });
  await shot('show', [x + 4.5, 1.9, z + 4, x, 1.3, z, 64]);
  await shot('show above', [3, 5.3, 9.6, x * 0.6, 1, z - 2, 72]);
}
await b.close();
s.close();

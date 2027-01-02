// A city whose people belong to its great houses, as one sees it: LOOK=folder node hinterland/tools/bondlook.mjs [step] [noon] [morning] [evening] [knot] [talk] [riot]
// The first city is made to have been like that always (base/bound.js). CITY=1: Hartholm. SIZE=1280x720. HOUSE=0,1: before which of the great houses.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  { LOOK, SIZE = '1280x720', CITY = 0 } = process.env,
  [width, height] = SIZE.split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  },
  p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: LOOK ? 2 : 1 })).newPage(),
  HOUSES = (process.env.HOUSE ?? '0,1').split(',').map(Number),
  wants = k => !only.length || only.includes(k);
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text().slice(0, 900)));
await p.addInitScript(() => (window.BASE_TEST = true));
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 90000,
});
const made = await p.evaluate(CITY => {
  document.getElementById('title').hidden = true;
  document.head.insertAdjacentHTML(
    'beforeend',
    '<style>.bare > :not(canvas) { opacity: 0 !important }</style>',
  );
  game.st.T += 3; // whoever was being buried has been
  const C = (window.C = game.cities[+CITY]),
    B = (window.B = C.trade.court(C.side).bound);
  window.run = (n, dt = 1 / 30) => {
    for (let i = 0; i < n; i++) game.update(dt);
  };
  Object.assign(B.s, { old: true, filled: false, law: { by: null, name: null, since: -4000 } });
  B.goes(C.thousand, Math.floor(C.trade.day));
  // to the hour u of the city's day, before the door of a great house: far metres out, side to the side
  window.before = (u, { word, far = 9, side = 3, n = 0, up = 0 } = {}) => {
    if (word) B.s.word = word;
    const { st } = game,
      stand = (x, z, tx, tz) => {
        game.set({ x, z, yaw: Math.atan2(x - tx, z - tz), pitch: up });
        game.shell.play();
        game.weather.next = 1e9;
        st.hp = 1;
        game.tend(0, true);
        run(20);
      };
    st.T = Math.floor(st.T) + (st.T % 1 > u ? 1 : 0) + u;
    if (!C.folk?.[999]) stand(C.at.x + 46, C.at.z + 46, C.at.x, C.at.z);
    C.bonds.looks();
    const d = [...C.bonds.doors.at.values()][n],
      [x, z] = C.site.from(d, side, far);
    stand(C.at.x + x, C.at.z + z, C.at.x + d.x, C.at.z + d.z);
    // and then seen from a window across the street, where most of them are
    const l = C.people.list.filter(o => !o.dead && o.p.bound !== undefined && Math.hypot(o.x - st.x, o.z - st.z) < 30), // prettier-ignore
      m = l.map(o => [o, l.filter(q => Math.hypot(q.x - o.x, q.z - o.z) < 6).length]).sort((a, b) => b[1] - a[1])[0]; // prettier-ignore
    if (m) {
      const [o] = m,
        R = 9,
        open = a => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(k => !C.quarter.over(o.x + k * Math.cos(a) - C.at.x, o.z + k * Math.sin(a) - C.at.z)).length, // prettier-ignore
        a = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => i * 0.5236).sort((a, b) => open(b) - open(a))[0], // prettier-ignore
        x = o.x + R * Math.cos(a),
        z = o.z + R * Math.sin(a);
      window.seen = { x, y: (o.y ?? st.y) + 3.4, z, yaw: Math.atan2(x - o.x, z - o.z), pitch: -0.28 };
      game.set({ x: x + 2 * Math.cos(a), z: z + 2 * Math.sin(a) });
      game.shell.play();
      run(4);
      game.stage.looks = window.seen;
      document.body.classList.add('bare');
    }
    const near = C.people.list.filter(o => !o.dead && Math.hypot(o.x - st.x, o.z - st.z) < 25);
    return { near: near.length, bound: near.filter(o => o.p.bound !== undefined).length, eat: near.filter(o => String(o.act).includes('munch')).length }; // prettier-ignore
  };
  return { share: B.share, strict: B.strict, n: B.s.n };
}, CITY);
say(made.share > 0.7 && made.strict, 'nearly everybody belongs to somebody: ' + JSON.stringify(made));
const look = async name => {
  if (!LOOK) return;
  await p.evaluate(() => (game.update(0.001), game.draw(true)));
  await p.screenshot({ path: path.join(LOOK, name + '.jpg'), type: 'jpeg', quality: 88 });
};
for (const [name, u] of Object.entries({
  morning: 0.15,
  step: 0.315,
  noon: 0.365,
  evening: 0.6,
  knot: 0.639,
})) {
  if (!wants(name)) continue;
  for (const n of HOUSES) {
    const r = await p.evaluate(
      ([u, n, word]) => before(u, { n, word }),
      [u, n, { step: 'breadfolk', knot: 'the bound' }[name]],
    );
    say(name !== 'noon' || r.bound > 8, `${name}, house ${n}: ${JSON.stringify(r)}`);
    await look(`${name}-${n}`);
  }
}
if (wants('talk')) {
  const l = await p.evaluate(() => {
    if (!C.folk?.[999]) before(0.33);
    C.bonds.looks();
    const of = f => C.folk.filter(m => !m.role && m.job !== 'child' && f(m)).slice(0, 12).flatMap(m => [0, 1].map(n => C.bonds.says(m, n))).filter(Boolean); // prettier-ignore
    return { bound: of(m => C.bonds.of.has(m.i)), guards: of(m => m.job === 'guard'), own: of(m => m.own) };
  });
  for (const k in l) say(l[k].length > 3, `${k}: ${[...new Set(l[k])].join(' / ')}`);
}
await b.close();
s.close?.();

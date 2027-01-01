// A city's court with somebody from a far land on the throne, to look at (base/manners.js): node hinterland/tools/farcourt.mjs [folder for pictures] [0 or 1: which city]
// Whoever it is comes as they always come; only that they rule, and for how long already, is made up here. Says what is seen and what the street makes of it.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const [out = '/tmp/farcourt', city = 0] = process.argv.slice(2),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
fs.mkdirSync(out, { recursive: true });
p.on('pageerror', e => (console.log('PAGE', e.stack), (process.exitCode = 1)));
p.on('console', m => m.type() === 'error' && console.log('PAGE', m.text().slice(0, 500)));
await p.addInitScript(() => (window.BASE_TEST = true));
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
const got = await p.evaluate(async city => {
  const { land, kept, WAYS } = await import('/base/faraway.js'),
    g = game,
    C = (window.C = g.cities[city]),
    K = C.hall.court,
    W = K.ways;
  document.getElementById('title').hidden = true;
  window.run = (n, dt = 1 / 30) => {
    for (let i = 0; i < n; i++) g.update(dt);
  };
  let come;
  for (let i = 0; i < 400; i++) {
    W.s.next = 0;
    const n = W.s.came.length;
    W.dawn();
    come = W.s.came.at(-1);
    if (W.s.came.length > n && ['wrapped', 'mats'].every(w => land(come.land).ways.includes(w))) break;
    if (W.s.came.length > n) (delete K.c.folk[come.id], W.s.came.pop());
  }
  W.s.next = 1e9;
  const R = K.who(come.id);
  K.dies(K.ruler, 'gone');
  K.S.ruler = { id: R.id, name: R.name, just: R.just, bold: R.bold, greed: R.greed, skill: R.skill };
  for (let i = 0; i < 90; i++) ((K.c.trust = 0.3), W.dawn(), Object.defineProperty(W, 'day', { configurable: true, get: () => Math.floor(K.trade.day) + i })); // prettier-ignore
  delete W.day;
  return {
    who: `${R.name} from ${W.root(R).said}`,
    court: W.list('high').map(([w, v]) => `${WAYS[w].seen}: ${v}`),
    city: W.list('low'),
    others: W.upper.map(q => `${q.name} ${kept(W.of(q)?.has).join()}`),
    seat: W.seat,
    wear: W.wear,
    gossip: [...new Set(Array.from({ length: 900 }, (_, i) => C.hall.gossip({ i, job: 'x', p: { name: 'A' } }, i)).filter(Boolean))], // prettier-ignore
    says: null,
  };
}, +city);
console.log(JSON.stringify(got, null, 1));
// whoever rules and somebody of the court, as whoever walks in sees them
for (const [name, i] of [
  ['ruler', 999],
  ['judge', 987],
  ['treasurer', 986],
]) {
  const ok = await p.evaluate(i => {
    const g = game,
      { st } = g,
      q = C.site.place('seat'),
      m = C.folk?.[i],
      stand = (x, z, tx, tz) => {
        g.set({ x, z, yaw: Math.atan2(x - tx, z - tz), pitch: -0.05 });
        g.shell.play();
        g.weather.next = 1e9;
        st.hp = 1;
        g.tend(0, true);
        run(25);
      };
    st.T = Math.floor(st.T) + (st.T % 1 > 0.4 ? 1.4 : 0.4);
    if (!m) stand(C.at.x + q.x, C.at.z + q.z, C.at.x, C.at.z);
    const w = {},
      b = C.folk[i];
    run(2);
    C.where(b, C.now, w);
    stand(w.x + 3, w.z + 3, w.x, w.z);
    const o = C.people.list.find(o => o.p === b.p && !o.dead);
    if (!o) return false;
    stand(o.x + Math.sin(o.yaw + 0.5) * -2.4, o.z + Math.cos(o.yaw + 0.5) * -2.4, o.x, o.z);
    g.update(0.001);
    g.draw(true);
    return [o.p.name, document.getElementById('view').toDataURL('image/jpeg', 0.9).split(',')[1]];
  }, i); // prettier-ignore
  console.log(name, ok ? ok[0] : 'is not there');
  if (ok) fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(ok[1], 'base64'));
}
await p.evaluate(async () => {
  const { Director } = await import('/hinterland/js/director.js');
  game.stage.fixed = { w: 1280, h: 720, px: 1 };
  window.director = new Director(game, {});
});
const shot = async (name, f, a) => {
  const d = await p.evaluate(f, a);
  if (d) fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(d, 'base64'));
  else console.log(name, 'nothing to see');
};
for (const side of [1, -1])
  await shot(
    'throne' + side,
    async side => {
      const g = game,
        q = C.site.place('seat'),
        { st } = g;
      g.visit({ x: C.at.x + q.x, z: C.at.z + q.z, yaw: 0 });
      st.T = Math.floor(st.T) + 1.4;
      run(40, 0.1);
      const o = C.people.list.find(o => o.p === C.folk[999].p);
      console.log(JSON.stringify(o && [o.x, o.z, o.yaw]));
      const I = g.indoors,
        h = I.from.flatMap(f => f(st.x, st.z, 120) ?? []).find(h => h.id.endsWith(':throne')),
        N = I.build(h),
        { e } = N,
        D = h.room.door;
      // as near as one goes to what stands by the throne because of them
      const T = [h.room, ...(h.room.parts ?? [])].flatMap(o => o.place ?? []).find(o => o.kind === 'throne'),
        from = (T ? [[0.9 * side, 4], [-2.6 * side, 0.6]] : [[0, 0], [0, 1]]).map(([u, v]) => [T.x - Math.sin(T.yaw) * v + Math.cos(T.yaw) * u, T.z - Math.cos(T.yaw) * v - Math.sin(T.yaw) * u]), // prettier-ignore
        at = [from[0][0], 1.6, from[0][1]],
        look = [from[1][0], 0.9, from[1][1]];
      void [e, D];
      director.begin({ name: 'room', seconds: 2, T: 0.45, sky: 'fair', from: { ...h.d }, ease: 'even', hand: 0, stop: 14, bright: 1.5, cam: [{ at, look, fov: 64 }, { at, look, fov: 64 }] }); // prettier-ignore
      director.draw?.(true);
      const r = document.getElementById('view').toDataURL('image/jpeg', 0.9).split(',')[1];
      director.finish();
      return r;
    },
    side,
  );
await b.close();
s.close?.();
process.exit();

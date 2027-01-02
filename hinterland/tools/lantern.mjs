// The house with the red lantern as somebody meets it of an evening: node hinterland/tools/lantern.mjs. One is opened on the street if there is none yet.
// Looks whether there is a lantern, whether those before it are dressed and can be spoken to, whether one comes out again with less coin, and whether two lie
// under one cover and nobody else is seen. LOOK=folder keeps pictures; SIZE=1280x720 sets how large they are; CITY=1: the street in Hartholm.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const { LOOK, SIZE = '844x390', CITY = '0' } = process.env,
  [width, height] = SIZE.split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  },
  p = await (await b.newContext({ viewport: { width, height } })).newPage(),
  look = async (name, page) => {
    if (!LOOK) return;
    // the picture itself, straight from where it was drawn; with a page over it, as somebody sees it
    const jpg = await p.evaluate(page => {
      if (!page) {
        game.shell.play();
        document.querySelectorAll('.panel, #pause').forEach(e => (e.hidden = true));
      }
      window.SEES = true;
      game.update(0.001);
      for (let i = 0; i < 3; i++) game.draw(true);
      const c = game.stage.renderer.domElement;
      if (!page) window.SEES = false;
      return page ? null : c.toDataURL('image/jpeg', 0.92).split(',')[1];
    }, page);
    const to = path.join(LOOK, `${name}.jpg`);
    if (jpg) return fs.writeFileSync(to, Buffer.from(jpg, 'base64'));
    await p.screenshot({ path: to, type: 'jpeg', quality: 90, timeout: 200000 });
    await p.evaluate(() => (window.SEES = false));
  };
// A picture from a place of its own, without whoever plays in the way: from and to as [x, y, z] in the world.
const see = async (name, from, to, light = 1) => {
  if (!LOOK) return;
  const jpg = await p.evaluate(
    ([from, to, light]) => {
      const { stage } = game,
        [x, y, z] = to.map((v, i) => v - from[i]);
      window.SEES = true;
      game.update(0.001);
      game.draw(true);
      for (let k = 0; k < 3; k++) {
        Object.assign(stage.eye, { x: from[0], y: from[1], z: from[2], yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) }); // prettier-ignore
        stage.exposure = light;
        stage.draw(game.landT, { full: true });
      }
      window.SEES = false;
      return stage.renderer.domElement.toDataURL('image/jpeg', 0.92).split(',')[1];
    },
    [from, to, light],
  );
  fs.writeFileSync(path.join(LOOK, `${name}.jpg`), Buffer.from(jpg, 'base64'));
};
p.on('pageerror', e => say(false, e.stack));
p.on('console', m =>
  m.type() === 'error'
    ? say(false, m.text().slice(0, 900))
    : process.env.TRACE && console.log(Math.round(performance.now() / 1000), m.text().slice(0, 200)),
);
// nothing is drawn but for the pictures: without a graphics card that takes longer than all the rest
await p.addInitScript(() => {
  window.BASE_TEST = true;
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const f = WebGL2RenderingContext.prototype[k];
    WebGL2RenderingContext.prototype[k] = function (...a) {
      if (window.SEES) f.apply(this, a);
    };
  }
});
await p.goto(s.url + 'hinterland/index.html', { waitUntil: 'commit' });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
console.log(`begun after ${Math.round(performance.now() / 1000)} s`);
const at = await p.evaluate(city => {
  document.getElementById('title').hidden = true;
  const C = (window.C = game.cities[+city]),
    L = (window.L = C.street);
  window.run = (n, dt = 1 / 30) => {
    for (let i = 0; i < n; i++) game.update(dt);
  };
  // To [x, z] in the city, looking at [u, v], when the street's own day is u gone; never back.
  window.go = ([a, b], [c, d], u, up = 0) => {
    console.log('go', u);
    const { st } = game,
      [x, z] = [C.at.x + a, C.at.z + b];
    if (u !== undefined) {
      let T = Math.floor(st.T) - 1 + u - 0.14;
      while (T <= st.T) T++;
      st.T = T;
    }
    game.living.settle();
    game.living.advance(game.date());
    game.set({ x, z, yaw: Math.atan2(a - c, b - d), pitch: up });
    while (!C.built) C.tend(0, true);
    game.shell.play();
    game.weather.next = 1e9;
    st.hp = 1;
    game.tend(0, true);
    console.log('lived');
    run(12);
    console.log('there');
  };
  const m = L.along.at(40, 0);
  go(m, L.along.at(50, 0), 0.5);
  const S = L.street,
    B = S.bawdy;
  if (!B.house) {
    const h = S.houses.find(h => h.home !== null && h.trade !== 'baker' && h.trade !== 'guard' && !S.off(S.home[h.home]) && h.folk.every(i => B.adult(S.s.people[i]))); // prettier-ignore
    h.trade = 'bawd';
    Object.assign(B.s, { h: h.id, was: 'spinner', since: S.s.d, keeps: S.head(h).id });
  }
  while (B.there.length < 3) {
    const q = S.born(B.house, 24 + 3 * B.there.length, ['Serana', 'Marwen', 'Ilana'][B.there.length], null);
    q.guest = true;
    B.s.of[q.id] = { since: S.s.d, saves: 12 };
  }
  for (const h of S.houses) h.coin += 20;
  const h = B.house,
    f = (out, side) => S.front(h, out, side);
  // the evening of a day that has been laid out with them in it, and it is not the one on which the house stays dark
  console.log(JSON.stringify([S.s.d, !!B.house, S.s.shut, B.there.map(p => p.name), B.house?.folk.length]));
  for (let n = 0; n < 9 && !(B.s.in.length && S.s.u < 0.5); n++) go(f(7, 2), f(0, 0), 0.3);
  go(f(6, 0), f(0, 0), 0.775);
  return {
    open: B.open,
    in: B.s.in,
    who: B.there.length,
    lit: B.s.lit,
    shut: S.s.shut,
    day: S.s.d,
    house: !!B.house,
    h: B.s.h,
    log: S.s.log
      .filter(e => /lantern/.test(e.kind))
      .slice(-4)
      .map(e => [e.day, e.kind, e.what]),
    // where the pictures are taken from: [metres before the door, metres aside, height], from and to
    sees: [
      [[4.6, 2.2, 1.6], [0, -0.6, 1.15]],
      [[4, -2.6, 1.5], [1, 0.3, 1.1]],
      [[3.9, -0.6, 1.6], [1.3, -3.1, 1.0]],
      [[3.6, 0.9, 1.55], [1.2, 1.5, 1.1]],
    ].map(l => l.map(([out, side, up]) => {
      const [x, z] = f(out, side);
      return [C.at.x + x, game.st.y + up, C.at.z + z];
    })), // prettier-ignore
    u: S.s.u,
  };
}, CITY);
console.log(JSON.stringify({ ...at, sees: undefined }));
say(at.open && at.in.length, 'open, and somebody will go in');
for (const [i, [from, to]] of at.sees.entries()) await see(`1-house-${i + 1}`, from, to);
await p.evaluate(() => {
  const h = L.street.bawdy.house,
    f = (out, side) => L.street.front(h, out, side);
  go(f(5.2, 1.5), f(0, 0.2), 0.806, 0.06);
});
const near = await p.evaluate(() => {
  const B = L.street.bawdy,
    l = L.walk.filter(e => e.m && !e.o.hid && e.o.more?.calls),
    { m, o } = l[0] ?? {};
  if (!m) return null;
  const f = [-Math.sin(o.yaw), -Math.cos(o.yaw)];
  go([o.x + 2 * f[0] - C.at.x, o.z + 2 * f[1] - C.at.z], [o.x - C.at.x, o.z - C.at.z], undefined, -0.02);
  return { n: l.length, dressed: l.every(e => e.m.p.trade === 'bawd'), hands: L.hands(game.st).map(h => h.label), u: B.street.s.u, trade: m.p.trade }; // prettier-ignore
});
console.log(JSON.stringify(near));
say(near?.dressed && near.hands.some(l => /red lantern/.test(l)), 'dressed, and one can talk to them');
await look('2-close');
const talk = await p.evaluate(() => {
  const { st } = game;
  st.bag.coin = 20;
  L.hands(st).find(h => /red lantern/.test(h.label)).act(); // prettier-ignore
  return [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent);
});
console.log(talk.join(' | '));
await look('3-talk', true);
const after = await p.evaluate(async () => {
  const { st } = game,
    T = st.T,
    press = re => [...document.querySelectorAll('button')].find(b => b.offsetParent && re.test(b.textContent)).click(); // prettier-ignore
  press(/^Talk/);
  press(/wine/);
  press(/^Go in/);
  for (let i = 0; i < 40; i++) {
    run(3);
    await new Promise(r => setTimeout(r, 50));
  }
  return { coin: st.bag.coin, later: st.T - T };
});
console.log(JSON.stringify(after));
say(after.coin === 16 && after.later > 0.03, 'one has gone in, and it is later');
await look('4-after');
// behind the door
const abed = await p.evaluate(async () => {
  const S = L.street,
    B = S.bawdy,
    h = B.house,
    f = (out, side) => S.front(h, out, side);
  let n = 0;
  // whoever goes in later this evening, or tomorrow
  const next = () => B.s.in.find(e => e[2] > S.s.u);
  for (; !next() && n < 3; n++) go(f(0.5, 0), f(-3, 0), 0.3);
  const e = next();
  if (e) go(f(0.5, 0), f(-3, 0), (e[2] + e[3]) / 2);
  if (!B.pairs.length) return { n };
  const door = game.indoors.hands(game.st).find(h => /door|in/i.test(h.label));
  door?.act();
  run(60);
  const plan = game.indoors.now?.plan;
  return { n, door: door?.label, pairs: B.pairs, cover: !!L.cover?.at, at: L.cover?.at && [L.cover.at.x, L.cover.at.y, L.cover.at.z, L.cover.at.yaw], spots: plan?.spots.map(s => s.act), seen: L.walk.filter(e => e.m && !e.o.hid && e.o.home).map(e => [e.m.p.name, e.o.act]) }; // prettier-ignore
});
console.log(JSON.stringify(abed));
say(abed.cover && abed.seen.length === 2, 'two under one cover, and nobody else in the room');
// from beside the bed, as somebody would see it who had come in
if (abed.at) {
  const [x, y, z, yaw] = abed.at,
    [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  await see(
    '5-abed',
    [x + 0.2 * s + 1.15 * c, y + 1.5, z + 0.2 * c - 1.15 * s],
    [x + 0.35 * s, y + 0.1, z + 0.35 * c],
    2.5,
  ); // their heads are at +z of the bed
}
await b.close();
s.close?.();
process.exit();

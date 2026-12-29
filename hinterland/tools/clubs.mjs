// The pub with three seats and what is behind it: node hinterland/tools/clubs.mjs [front] [walk] [come] [sort ...]: looks at it by day and by night, walks in and
// out as somebody would, watches who comes of an evening, and looks at each sort of vault. SORTS in base/backroom.js. LOOK=folder keeps pictures, BIG=1 makes them twice as sharp.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  { LOOK, BIG } = process.env,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  };
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const c = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: BIG ? 2 : 1 }),
  p = await c.newPage();
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text()));
await p.addInitScript(() => (window.BASE_TEST = true));
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
await p.evaluate(() => {
  document.getElementById('title').hidden = true;
  game.shell.play();
  game.weather.next = 1e9;
  window.clubs = game.cities[0].clubs;
  window.run = (n, dt = 1 / 30) => {
    for (let i = 0; i < n; i++) game.update(dt);
  };
  window.stop = (i, T) => {
    game.st.T = Math.floor(game.st.T) + T;
    game.visit(clubs.stops()[i][1]());
    game.st.T = Math.floor(game.st.T) + T;
    run(40);
  };
  // step by step towards a place in the front's own frame, as the thumb would
  window.where = () => clubs.local(clubs.all[0], game.st.x, game.st.z).map(v => +v.toFixed(2));
});
const look = async name => {
  if (!LOOK) return;
  await p.evaluate(() => {
    game.update(0.001);
    game.draw(true);
  });
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
const all = ['front', 'walk', 'come', 'dice', 'feast', 'faith', 'goods', 'plot'],
  list = only.length ? only : all;
say((await p.evaluate(() => clubs.all.length)) === 1, 'there is one in Meridian');
if (list.includes('front'))
  for (const [i, n] of ['before it', 'in it'].entries())
    for (const [t, T] of [
      ['by day', 0.35],
      ['in the evening', 0.78],
    ]) {
      await p.evaluate(([i, T]) => stop(i, T), [i, T]);
      await look(`${n} ${t}`);
    }
if (list.includes('walk')) {
  const r = await p.evaluate(() => {
    const { st } = game,
      [f] = clubs.all,
      out = [],
      ok = (v, what) => out.push([!!v, what]),
      go = (x, z, secs = 5) => {
        for (let i = 0; i < secs * 30; i++) {
          const down = game.vale.rooms.now?.club === clubs,
            [X, Z] = down
              ? [game.vale.rooms.now.at.x + x, game.vale.rooms.now.at.z + z]
              : clubs.world(f, x, z),
            a = X - st.x,
            b = Z - st.z,
            l = Math.hypot(a, b);
          if (l < 0.15) return 0;
          st.yaw = Math.atan2(-a, -b);
          game.walk(1 / 30, { x: 0, z: -Math.min(1, l * 2), jog: false });
          clubs.update(1 / 30);
          if (!!game.vale.rooms.now !== down) return 0;
        }
        const h = game.vale.rooms.now?.at,
          [X, Z] = h ? [h.x + x, h.z + z] : clubs.world(f, x, z);
        return Math.hypot(X - st.x, Z - st.z);
      },
      hand = l => {
        const o = [];
        clubs.hands(st, o);
        return o.find(h => h.label.startsWith(l));
      };
    stop(0, 0.35);
    for (const [x, z] of [[-0.75, -5], [-0.75, -3.4], [-0.4, -2.3], [1.4, -2.2], [1.4, -1]]) go(x, z); // prettier-ignore
    ok(where()[1] > -1.4, 'one can walk in from the street as far as the cask');
    hand('Lean')?.act();
    clubs.update(0.1);
    ok(go(1.15, 1) > 0.5 && f.open === 0, 'by day it stays shut');
    st.T = Math.floor(st.T) + 0.8;
    go(1.4, -1);
    run(3);
    go(0.2, -2.1);
    ok(hand('Ask'), 'a beer can be had there');
    go(1.4, -1);
    ok(hand('Lean'), 'there is a hand for the cask');
    hand('Lean')?.act();
    for (let i = 0; i < 30; i++) clubs.update(1 / 30);
    ok(f.open === 1, 'of an evening it rolls aside');
    go(1.15, 0.6);
    const n = where();
    go(1.15, 4);
    ok(game.vale.rooms.now?.club === clubs, `the way leads down (${n})`);
    const l = [];
    for (const z of [3, 5.3, 8, 9.6]) l.push(go(0, z).toFixed(2));
    ok(
      l.every(v => v < 0.2),
      `down the stairs into the hall (${l}), ${st.y.toFixed(2)}`,
    );
    run(5);
    ok(clubs.list.length > 12, `${clubs.list.length} people there`);
    for (const z of [8, 5, 0.6, -1, -2.6]) go(0, z);
    ok(!game.vale.rooms.now, 'and up again');
    if (f.open < 0.1) for (let i = 0; i < 20; i++) clubs.update(1 / 30);
    hand('Push')?.act();
    for (let i = 0; i < 30; i++) clubs.update(1 / 30);
    go(1.15, 0.5);
    go(1.4, -1.6);
    go(-0.75, -2.4);
    ok(go(-0.75, -5) < 0.2, `out into the street (${where()})`);
    return out;
  });
  for (const [v, what] of r) say(v, what);
}
if (list.includes('come')) {
  // an evening at the counter: every one of them who goes by is counted, and the cask must be out of the way
  const r = await p.evaluate(() => {
    stop(1, 0.63);
    const through = new Set(),
      met = [];
    let open = 0;
    const [f] = clubs.all,
      t0 = game.st.T;
    run(1);
    const dt = game.st.T - t0;
    for (let i = 0; i < 2600; i++) {
      game.st.T += dt * 2;
      game.st.hp = 1;
      clubs.city.people.update(1 / 10, game.date(), game.st, true);
      clubs.update(1 / 10);
      open = Math.max(open, f.open);
      for (const o of clubs.city.people.list) {
        if (o.p.folk !== 'city') continue;
        const [x, z] = clubs.local(f, o.x, o.z);
        if (Math.abs(x - 1.2) < 0.7 && Math.abs(z) < 0.35) {
          through.add(o.p.name + o.p.id);
          if (f.open < 0.5) met.push(o.p.id);
        }
      }
    }
    return { n: through.size, open, met: met.length, T: game.st.T % 1, dt };
  });
  say(r.n > 3 && r.open === 1, `seen going through from the counter: ${r.n}, until ${r.T.toFixed(2)}`);
  say(r.met < 4, `${r.met} times somebody was in the cask`);
  // the way in, open, from where one stands to ask for a beer
  await p.evaluate(() => {
    const [f] = clubs.all,
      [x, z] = clubs.world(f, 0.45, -2.5),
      [X, Z] = clubs.world(f, 1.2, 0);
    Object.assign(game.st, { x, z, first: true, yaw: Math.atan2(x - X, z - Z), pitch: -0.1 });
    for (let i = 0; i < 40; i++) {
      f.wait = 3;
      game.update(1 / 30);
    }
  });
  await look('the cask has rolled aside');
}
for (const sort of list.filter(n => all.indexOf(n) > 2)) {
  const r = await p.evaluate(sort => {
    clubs.all[0].want = sort;
    stop(2, 0.8);
    return { at: game.vale.rooms.now?.club === clubs, here: clubs.list.length };
  }, sort);
  say(r.at && r.here > 12, `${sort}: ${r.here} people behind the cask`);
  // from the way in, and back from a far corner
  for (const [n, u, v, a, w] of [
    ['', 0, 0.12, 0.2, 0.7],
    [' from the corner', 0.94, 0.92, 0.3, 0.3],
  ]) {
    await p.evaluate(([u, v, a, w]) => {
      const { V } = clubs.now,
        { at } = game.vale.rooms.now,
        X = u => at.x + V.at.x + (u - 0.5) * V.W,
        Z = v => at.z + V.at.z + (v - 0.5) * V.D,
        x = u ? X(u) : at.x + 0.1,
        z = Z(v);
      Object.assign(game.st, { x, z, first: true, yaw: Math.atan2(x - X(a), z - Z(w)), pitch: -0.04 });
      run(12);
    }, [u, v, a, w]); // prettier-ignore
    await look(sort + n);
  }
  await p.evaluate(() => (game.st.first = false));
}
await b.close();
s.close?.();

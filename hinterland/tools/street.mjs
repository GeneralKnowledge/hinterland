// The street inside the gate of Meridian as somebody meets it: node hinterland/tools/street.mjs [walk] [day] [hands]
// walk: everybody at every hour of eight days, nobody jumping or standing in a wall. day: one day from the baker to the watch. hands: buying bread, giving,
// carrying a sack, knocking a porter down, saving. LOOK=folder keeps pictures; SIZE=1280x720 sets how large they are.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  { LOOK, SIZE = '844x390', CITY = '0' } = process.env, // CITY=1: the street in Hartholm
  [width, height] = SIZE.split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  },
  p = await (await b.newContext({ viewport: { width, height } })).newPage();
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text().slice(0, 900)));
await p.addInitScript(() => {
  window.BASE_TEST = true;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 90000,
});
await p.evaluate(n => {
  document.getElementById('title').hidden = true;
  window.C = game.cities[+n];
  window.L = C.street;
  window.A = L.span[0];
  window.run = (n, dt = 1 / 30) => {
    for (let i = 0; i < n; i++) game.update(dt);
  };
  // To (r, a), looking at (q, b), when the street's own day is u gone. It never goes back: if that is over for today, tomorrow.
  window.go = (r, a, q, b, u, up = 0) => {
    const x = C.at.x + Math.cos(a) * r,
      z = C.at.z + Math.sin(a) * r,
      tx = C.at.x + Math.cos(b) * q,
      tz = C.at.z + Math.sin(b) * q,
      { st } = game;
    if (u !== undefined) {
      let T = Math.floor(st.T) - 1 + u - 0.14;
      while (T <= st.T) T++;
      st.T = T;
    }
    game.set({ x, z, yaw: Math.atan2(x - tx, z - tz), pitch: up });
    while (!C.built) C.tend(0, true);
    game.shell.play();
    game.weather.next = 1e9;
    st.hp = 1;
    game.tend(0, true);
    run(40);
  };
}, CITY);
const look = async name => {
    if (!LOOK) return;
    await p.evaluate(() => {
      game.update(0.001);
      game.draw(true);
    });
    await p.screenshot({ path: path.join(LOOK, name + '.jpg'), type: 'jpeg', quality: 90 });
  },
  parts = { walk, day, hands };

async function walk() {
  const r = await p.evaluate(() => {
    go(186, A + 0.1, 186, A + 0.4, 0.5);
    const S = L.street,
      faults = [],
      acts = {},
      last = new Map(),
      o = {};
    let seen = 0;
    const from = game.st.T;
    for (let t = 0; t < 8; t += 0.002) {
      game.st.T = from + t;
      L.tend(true);
      for (const m of L.members) {
        L.where(m, o);
        seen++;
        const q = last.get(m.id);
        if (![o.x, o.y, o.z, o.yaw].every(Number.isFinite)) faults.push(m.p.name + ' is nowhere');
        if (q) {
          const d = Math.hypot(o.x - q[0], o.z - q[1]);
          if (d > 0.002 * 2100 * 2.2 + 1.2)
            faults.push(
              `${m.p.name} (${S.of(S.s.people[m.id]).trade}) jumps ${d.toFixed(1)} m at ${S.s.u.toFixed(3)}`,
            );
        }
        last.set(m.id, [o.x, o.z]);
        if (!o.hid) acts[o.go ? 'walking' : o.act] = (acts[o.go ? 'walking' : o.act] ?? 0) + 1;
        if (!o.hid && o.act !== 'tossdown')
          // whoever leans out of a window stands in one
          for (const t of C.around(o.x, o.z, 0.1))
            for (const h of t.solids) {
              const c = Math.cos(t.d.yaw), k = Math.sin(t.d.yaw), x = o.x - t.d.x, z = o.z - t.d.z, y = o.y - t.d.y, u = x * c - z * k, v = x * k + z * c; // prettier-ignore
              if (h.lo[1] < y + 1 && h.hi[1] > y + 0.8 && (h.planes ?? []).every(q => q[0] * u + q[1] * (y + 1) + q[2] * v < q[3] - 0.15) && u > h.lo[0] + 0.2 && u < h.hi[0] - 0.2 && v > h.lo[2] + 0.2 && v < h.hi[2] - 0.2) faults.push(`${m.p.name} (${o.act ?? 'walking'}, r ${o.r.toFixed(1)}) in a wall at ${S.s.u.toFixed(3)}`); // prettier-ignore
            }
      }
      for (const id of last.keys()) if (!S.s.people[id]) last.delete(id);
    }
    const of = {};
    for (const f of faults) {
      const k = f.replace(/^\S+ /, '').replace(/[\d.]+/g, '#');
      (of[k] ??= [0, f])[0]++;
    }
    return {
      seen,
      n: faults.length,
      of: Object.values(of)
        .sort((a, b) => b[0] - a[0])
        .slice(0, 12),
      acts,
    };
  });
  console.log(r.acts);
  say(
    r.n < r.seen * 0.002,
    `${r.seen} moments, ${r.n} odd ones\n  ${r.of.map(o => o.join(' × ')).join('\n  ')}`,
  );
}
async function day() {
  console.log(await p.evaluate(() => (go(186, A + 0.1, 186, A + 0.4, 0.05), L.said.list().join('\n'))));
  for (const [name, u, f] of [
    ['1-oven', 0.09, 'oven'],
    ['2-slops', 0.142, 'mid'],
    ['3-bread', 0.2, 'oven'],
    ['4-market', 0.33, 'mid'],
    ['5-porter', 0.4, 'porter'],
    ['6-beggar', 0.5, 'beggar'],
    ['7-lord', 0.36, 'lord'],
    ['8-evening', 0.77, 'mid'],
    ['9-watch', 0.93, 'watch'],
  ]) {
    const r = await p.evaluate(
      ([u, f]) => {
        const S = L.street,
          b = S.baker,
          [br, ba] = S.front(b, 5.2, 1.9);
        if (f === 'oven') go(br + (br > 186 ? -1 : 1), ba - 0.035, ...S.front(b, 0.4, 1.6), u, 0.02);
        if (f === 'mid') go(187.4, A + 0.12, 186, A + 0.4, u, 0.0);
        const find = ok => {
          for (let i = 0; i < 80; i++) {
            const e = L.walk.find(e => e.m && !e.o.hid && ok(e));
            if (e) return e;
            run(20, 0.1);
          }
        };
        if (!['oven', 'mid'].includes(f)) {
          go(186, A + 0.3, 186, A + 0.4, u);
          const e = find({ porter: e => e.load && e.o.go && e.o.r > 181, beggar: e => e.m.rank === 'doorless' && e.o.more?.begs && !e.o.go, lord: e => e.m.rank === 'seat' && e.o.r > 180, watch: e => e.o.more?.light && e.o.go }[f]); // prettier-ignore
          if (!e) return { none: f };
          const y = e.o.yaw,
            ahead = f === 'beggar' ? 3 : 4.2;
          game.set({
            x: e.o.x - Math.sin(y) * ahead + Math.cos(y) * 1.4,
            z: e.o.z - Math.cos(y) * ahead - Math.sin(y) * 1.4,
          });
          game.set({ yaw: Math.atan2(game.st.x - e.o.x, game.st.z - e.o.z), pitch: 0.05 });
          run(6);
        }
        const { s } = S;
        return {
          d: s.d,
          u: s.u.toFixed(3),
          today: L.said.today(),
          loaves: s.shop.loaves,
          sacks: s.shop.sacks,
          stalls: Object.keys(s.stalls).length,
          foul: S.foul.toFixed(2),
          about: C.people.list.length,
          seen: C.seen,
        };
      },
      [u, f],
    );
    console.log(name, JSON.stringify(r));
    await look(name);
  }
}
async function hands() {
  const r = await p.evaluate(() => {
    const out = [],
      S = () => L.street,
      hand = like => C.hands(game.st).find(h => like.test(h.label)),
      ok = (v, t) => out.push([!!v, t]);
    game.st.bag.coin = 9;
    game.st.bag.food = 0;
    go(186, A + 0.1, 186, A + 0.4, 0.13);
    const b = S().baker;
    go(...S().front(b, 2.3, 1.9), ...S().front(b, 0, 1.9), 0.16);
    const n = S().s.shop.loaves;
    hand(/Buy bread/)?.act();
    ok(
      S().s.shop.loaves === n - 3 && game.st.bag.food === 1,
      `bread bought: ${n} loaves, then ${S().s.shop.loaves}`,
    );
    go(186, A + 0.3, 186, A + 0.4, 0.4);
    const e = L.walk.find(e => e.m?.rank === 'doorless' && !e.o.hid && !e.o.go);
    if (e) {
      const { m } = e,
        h = S().of(S().s.people[m.id]);
      // from the middle of the street, which is always free
      const q = 1.4 / Math.hypot(C.at.x - e.o.x, C.at.z - e.o.z),
        k = e.o.r > 186 ? q : -q;
      game.set({ x: e.o.x + (C.at.x - e.o.x) * k, z: e.o.z + (C.at.z - e.o.z) * k });
      run(2);
      const c = h.bread;
      hand(new RegExp(`Give ${m.p.name} bread`))?.act();
      ok(
        h.bread > c,
        `bread given to ${m.p.name}, who says: ${[0, 1, 2, 3].map(n => L.says(m.p, n)).join(' / ')}`,
      );
    } else ok(true, 'nobody without a door sits on the street in this world');
    go(...L.opts.store, 90, L.opts.store[1], 0.18);
    const at = hand(/Carry/);
    at?.act();
    const o = S().s.you,
      sacks = S().s.shop.sacks,
      coin = game.st.bag.coin;
    ok(o, `a load to carry: ${at?.label}`);
    if (o) {
      const to = S().s.houses[o.to];
      go(...S().front(to, 1.6, -1), ...S().front(to, 0));
      hand(/Hand over/)?.act();
      ok(
        !S().s.you && game.st.bag.coin === coin + 1,
        `handed over and paid (${sacks} sacks, then ${S().s.shop.sacks})`,
      );
    }
    go(186, A + 0.3, 186, A + 0.4, 0.2);
    let porter;
    for (let i = 0; i < 600 && !porter; i++) {
      run(5, 0.2);
      porter = L.walk.find(e => e.m && e.load && !e.o.hid);
    }
    if (porter) {
      const was = S().s.orders.length;
      C.world.strike(porter.m.p, 0.8);
      ok(
        S().s.orders.length === was - 1 && S().s.lost,
        `${porter.m.p.name} was knocked down and the ${porter.load} is lost`,
      );
      ok(S().s.people[porter.m.id].held, 'and will not work for some days');
    }
    L.tend(true);
    const text = () => JSON.stringify({ ...S().s, way: 0 }), // of a day only what is left of it is kept
      kept = text();
    const all = game.worlds();
    L.load(JSON.parse(JSON.stringify(all.cities[game.cities.indexOf(C)])).street);
    L.tend(true);
    ok(
      text() === kept,
      `saved and taken up again (${Math.round(JSON.stringify(all.cities[game.cities.indexOf(C)].street).length / 1000)} KB)`,
    );
    return out;
  });
  for (const [ok, t] of r) say(ok, t);
}
for (const n of only.length ? only : Object.keys(parts)) {
  console.log('--', n);
  await parts[n]();
}
await b.close();
s.close();

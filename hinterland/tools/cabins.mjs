// Can somebody draw a cabin with a thumb, build it, live in it and find it again? node hinterland/tools/cabins.mjs [draw] [slope [triangle] [bent] [long] [round]] [plain] [camp] [old] [robbed] [mended] [privy] [rooms] [crag]
// draw: on a phone held upright, a stroke round some trees in the wood, a corner pulled, the door put in, built, walked into, shut, slept in, saved.
// slope: other shapes on falling ground. plain: the cabin of one size, with its door and floor. camp: bare earth in a camp, grass round it.
// old: two cabins left alone for years. robbed: a ruin raised again, then found by robbers.
// mended: two cabins that leak, burn and fall in, one after the other, and are mended each time (0 or 1: only that one). LOOK=folder keeps pictures.
// privy: what stands behind the lone houses, and behind a cabin somebody has moved into. rooms: a hunter's lodge, and a fine cabin with several rooms, built and walked through.
// crag: the stone hut up by the wild goats: walked up to from the valley floor, and into.
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve, browser } from '../../base/tools/browser.mjs';
const { devices } = createRequire(import.meta.url)('playwright'),
  only = process.argv.slice(2),
  { LOOK } = process.env,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
  console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
  if (!ok) process.exitCode = 1;
};
async function open(ctx) {
  const p = await (await b.newContext(ctx)).newPage();
  p.on('pageerror', e => say(false, e.stack));
  p.on('console', m => m.type() === 'error' && say(false, m.text()));
  await p.addInitScript(() => {
    window.BASE_TEST = true;
    window.BASE_DETAIL = 64;
    window.run = n => {
      for (let i = 0; i < n; i++) game.update(1 / 30);
      game.roads.works.tend(1, game.st, game.date(), true);
    };
    window.hand = like => game.craft.hands(game.st, game.facing()).find(h => like.test(h.label));
    // Walks straight on for so many seconds, and says how far that went.
    window.go = (yaw, t) => {
      const { st } = game,
        a = [st.x, st.z];
      st.yaw = game.one.yaw = yaw;
      for (let i = 0; i < t * 30; i++) {
        game.walk(1 / 30, { x: 0, z: -1, jog: false });
        game.update(1 / 30);
      }
      return Math.hypot(st.x - a[0], st.z - a[1]);
    };
    window.put = (x, z, yaw = 0) => game.set({ x, z, y: undefined, yaw, pitch: 0 });
    window.build = () => {
      const { st, craft } = game,
        t = st.T;
      let n = 0;
      if (window.O) put(O.x, O.z);
      run(2);
      st.bag.wood = 200;
      for (let h; (h = hand(/^Work on/)) && n < 60; n++) {
        h.act();
        run(1);
      }
      run(30);
      return {
        n,
        wood: 200 - st.bag.wood,
        hours: (st.T - t) * 24,
        left: craft.hands(st, 0).map(h => h.label),
      };
    };
  });
  await p.goto(s.url + 'hinterland/index.html');
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
    timeout: 200000,
  });
  await p.evaluate(() => {
    game.shell.play();
    game.weather.next = 1e9;
  });
  return p;
}
const look = async (p, name, cam) => {
  if (!LOOK) return;
  if (cam !== null)
    await p.evaluate(cam => {
      const { eye } = game;
      if (cam) {
        // from somewhere else than where the traveller is
        game.update(0.001);
        const y = Math.max(cam.y, game.sample(cam.x, cam.z) + 0.5);
        Object.assign(eye, { x: cam.x, y, z: cam.z, yaw: cam.yaw, pitch: cam.pitch ?? 0, roll: 0 });
        for (let i = 0; i < 2; i++) game.draw(true);
      } else {
        game.update(0.001);
        game.draw(true);
      }
    }, cam);
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
// A place in the wood with a few trees standing round a gap, or on a slope between so and so many metres.
const place = (p, want) =>
  p.evaluate(want => {
    const { grove, sample, water, craft } = game,
      seen = { x: 1e9, z: 0 };
    for (let k = 0; k < 4000; k++) {
      const a = k * 2.4,
        r = 5 * Math.sqrt(k),
        x = want.x + Math.cos(a) * r,
        z = want.z + Math.sin(a) * r;
      const sq = [[-4, -3], [4, -3], [4, 3], [-4, 3]].map(q => [x + q[0], z + q[1]]), // prettier-ignore
        hs = sq.map(q => sample(...q)),
        fall = Math.max(...hs) - Math.min(...hs);
      if (water(x, z) > sample(x, z) - 1 || fall < want.fall[0] || fall > want.fall[1]) continue;
      if (Math.hypot(x - seen.x, z - seen.z) > 120) put((seen.x = x), (seen.z = z));
      const l = grove.around(x, z, 9).map(t => t.d);
      if (want.trees ? grove.around(x, z, 3).length || l.length < 3 || l.length > 7 : l.length) continue;
      put(x, z);
      run(5);
      if (want.trees) return { x, z };
      if (want.plain) {
        if (!craft.plans().find(l => l.kind === 'cabin').why) return { x, z };
        continue;
      }
      if (!craft.judge({ pts: sq, trees: [0, 0, 0, 0], door: { i: 0, t: 4 } }).why) return { x, z };
    }
    return null;
  }, want);
async function draw() {
  const p = await open({ ...devices['iPhone 13'], deviceScaleFactor: 1 }),
    at = await place(p, { x: -2500, z: 3600, trees: true, fall: [0, 1.6] });
  say(!!at, `a gap between trees ${JSON.stringify(at)}`);
  await p.evaluate(() => (game.st.T = Math.floor(game.st.T) + 1.25));
  await p.evaluate(() => game.jumped());
  await look(p, 'before');
  await p.evaluate(() => game.shell.aside(game.plans));
  await look(p, 'page', null);
  await p.click('button:text-is("Draw it")');
  await look(p, 'sheet', null);
  // round the trees that stand nearest: their places in the order one passes them
  const pts = await p.evaluate(() => {
      const { sketch } = game,
        r = sketch.paper.getBoundingClientRect(),
        { x, z } = game.st,
        near = sketch.wood
          .filter(t => Math.hypot(t.x - x, t.z - z) < 9.5)
          .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
          .slice(0, 4),
        ring = near
          .map(t => [t.x, t.z])
          .sort((a, b) => Math.atan2(a[1] - z, a[0] - x) - Math.atan2(b[1] - z, b[0] - x));
      return ring.map(q => sketch.sheet(q).map((v, i) => (v / sketch.n) * r.width + (i ? r.top : r.left)));
    }),
    m = p.mouse;
  await m.move(...pts[0]);
  await m.down();
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      c = pts[(i + 1) % pts.length];
    for (let k = 1; k <= 12; k++)
      await m.move(
        a[0] + ((c[0] - a[0]) * k) / 12 + 3 * Math.sin(k * 2),
        a[1] + ((c[1] - a[1]) * k) / 12 + 3 * Math.cos(k * 3),
      );
  }
  await look(p, 'stroke', null);
  await m.up();
  await look(p, 'drawn', null);
  const told = () =>
    p.evaluate(() => ({
      say: game.sketch.line.textContent,
      n: game.sketch.pts.length,
      trees: game.sketch.plan().trees.filter(Boolean).length,
      off: game.sketch.go.disabled,
    }));
  let t = await told();
  say(t.n === pts.length && t.trees === pts.length, `${t.n} corners, ${t.trees} of them trees: ${t.say}`);
  if (t.off) return say(false, 'cannot be built');
  await p.click('button:text-is("Peg it out")');
  await p.evaluate(() => run(30));
  await look(p, 'pegs');
  const o = await p.evaluate(() => {
    const o = Object.values(game.ledger.s.made).find(o => o.kind === 'shaped');
    window.O = o;
    return o;
  });
  // half of it
  await p.evaluate(() => {
    game.st.bag.wood = Math.round(O.wood * 0.55);
    for (let h; (h = hand(/^Work on/));) {
      h.act();
      run(1);
    }
    run(30);
  });
  const view = await p.evaluate(() => {
    const d = game.roads.works.near.find(q => q.id === O.id) && O,
      [a, c] = [d.plan.pts[d.plan.door.i], d.plan.pts[(d.plan.door.i + 1) % d.plan.pts.length]],
      L = Math.hypot(c[0] - a[0], c[1] - a[1]),
      n = [(c[1] - a[1]) / L, -(c[0] - a[0]) / L], // out of the door
      m = [a[0] + ((c[0] - a[0]) * d.plan.door.t) / L, a[1] + ((c[1] - a[1]) * d.plan.door.t) / L];
    return { x: O.x + m[0], z: O.z + m[1], n };
  });
  const from = (k, side, up, dn = -0.12) => {
    const yaw = Math.atan2(view.n[0], view.n[1]) + side;
    return { x: view.x + Math.sin(yaw) * k, z: view.z + Math.cos(yaw) * k, y: 0, up, yaw, pitch: dn };
  };
  const stand = async c => p.evaluate(c => ({ ...c, y: game.sample(c.x, c.z) + c.up }), c);
  await look(p, 'half', await stand(from(10, 0.5, 2.6)));
  const done = await p.evaluate(() => build());
  say(
    !(await p.evaluate(() => O.done < 1)),
    `built with ${o.wood} wood, ${done.n} more turns, ${done.hours.toFixed(1)} hours; now ${done.left}`,
  );
  await look(p, 'done', await stand(from(10, 0.5, 2.6)));
  await look(p, 'above', await stand(from(13, 0.7, 11, -0.65)));
  // in by the door, which is shut
  const inn = await p.evaluate(async ({ x, z, n }) => {
    const yaw = Math.atan2(n[0], n[1]),
      out = [],
      pt = await import('base/plan.js'),
      is = () => pt.inside(O.plan.pts, game.st.x - O.x, game.st.z - O.z);
    put(x + n[0] * 1.6, z + n[1] * 1.6, yaw);
    run(3);
    go(yaw, 2);
    out.push(['a shut door keeps one out', !is()]);
    put(x + n[0] * 1.2, z + n[1] * 1.2, yaw);
    hand(/^Open the door/)?.act();
    run(40);
    go(yaw, 1.6);
    out.push(['an open one lets one in', is()]);
    out.push([
      `stands on the floor, ${(game.st.y - game.sample(game.st.x, game.st.z)).toFixed(2)} m over the ground`,
      game.st.y >= game.sample(game.st.x, game.st.z) - 0.05,
    ]);
    // out through a wall, in eight directions, but for the door
    hand(/^Shut the door/)?.act();
    run(40);
    const [mx, mz] = [game.st.x, game.st.z];
    let bad = 0;
    for (let k = 0; k < 8; k++) {
      Object.assign(game.st, { x: mx, z: mz });
      go(k * 0.785, 4);
      if (!is()) bad++;
    }
    out.push([`walls hold (${bad} of 8 got through)`, !bad]);
    Object.assign(game.st, { x: mx, z: mz });
    const sleep = hand(/^(Sleep|Rest)/);
    out.push([`can be slept in: ${sleep?.label}`, !!sleep]);
    // nobody cuts down the corner
    const c = O.plan.pts.findIndex((_, i) => O.plan.trees[i]),
      q = O.plan.pts[c],
      T = { x: O.x + q[0], z: O.z + q[1] },
      l = Math.hypot(...q);
    out.push([
      'its corner trees are not to be cut',
      !game.craft.felling.before(
        { x: T.x + (q[0] / l) * 1.2, z: T.z + (q[1] / l) * 1.2 },
        Math.atan2(q[0], q[1]),
      ),
    ]);
    return out;
  }, view);
  for (const [what, ok] of inn) say(ok, what);
  await p.evaluate(({ x, z, n }) => {
    put(x - n[0] * 1.2, z - n[1] * 1.2, Math.atan2(n[0], n[1]));
    game.view(true);
    run(30);
  }, view);
  await look(p, 'inside');
  await p.evaluate(() => {
    game.st.yaw += Math.PI;
    run(30);
  });
  await look(p, 'inside-door');
  // kept
  const kept = await p.evaluate(() => {
    const s = JSON.parse(JSON.stringify(game.keepsake?.() ?? game.st.book.made ?? {}));
    return Object.values(s).find(o => o.kind === 'shaped');
  });
  say(
    kept?.plan.pts.length === t.n && kept.done === 1,
    `it is in what is saved, ${JSON.stringify(kept ?? {}).length} letters`,
  );
  await p.close();
}
const SHAPES = {
  triangle: [[-3.6, 2.4], [0.4, -3.8], [3.6, 2.6]],
  bent: [[-4.5, -3], [4.5, -3], [4.5, 0.6], [0.4, 0.6], [0.4, 4], [-4.5, 4]],
  long: [[-6, -2], [5, -3.2], [6.4, 1.2], [-5, 2.6]],
  round: Array.from({ length: 9 }, (_, i) => [3.4 * Math.cos(i * 0.698), 3.4 * Math.sin(i * 0.698)]),
}; // prettier-ignore
const HOW = {
  triangle: { ends: 'gable' },
  bent: { ends: 'gable', roof: 'grass', hearth: 'yes' },
  long: { ends: 'gable', floor: 'earth', hearth: 'yes' },
  round: { roof: 'grass', hearth: 'yes' },
};
async function slope() {
  const p = await open({ viewport: { width: 1100, height: 640 } });
  let k = 0;
  for (const name in SHAPES) {
    if (only.some(o => o in SHAPES) && !only.includes(name)) {
      k++;
      continue;
    }
    const at = await place(p, { x: -2500 + 260 * k++, z: 3650, fall: k % 2 ? [0.9, 1.9] : [0, 0.7] });
    if (!at) {
      say(false, `no ground for ${name}`);
      continue;
    }
    const r = await p.evaluate(
      async ({ at, pts, how }) => {
        const l = (await import('base/plan.js')).tidy(pts).map(q => [at.x + q[0], at.z + q[1]]),
          plan = { pts: l, trees: l.map(() => 0), door: { i: 0, t: 2.4 }, floor: 'boards', ...how },
          v = game.craft.judge(plan);
        if (v.why) return v;
        put(at.x, at.z);
        const O = (window.O = game.craft.peg(plan));
        run(30);
        const b = build();
        // the roof covers all of it
        const e = game.roads.around(O.x, O.z, 1).find(e => e.solids.length > 20 || e.d.x === O.x);
        put(at.x + 14, at.z + 9);
        game.st.T = Math.floor(game.st.T) + 1.3;
        game.jumped();
        return { ...v, ...b, solids: e?.solids.length };
      },
      { at, pts: SHAPES[name], how: HOW[name] },
    );
    say(!r.why, `${name}: ${r.why ?? r.line} ${r.n} turns, ${r.hours?.toFixed(1)} hours, ${r.solids} solids`);
    if (r.why) continue;
    if (HOW[name].hearth) {
      const lit = await p.evaluate(() => {
        const { st, roads } = game,
          e = [...roads.works.hearths.values()].find(e => e.o.id === O.id),
          l = Math.hypot(e.x - O.x, e.z - O.z) || 1;
        put(e.x - ((e.x - O.x) / l) * 1.2, e.z - ((e.z - O.z) / l) * 1.2);
        st.y = e.y - 0.2;
        st.bag.wood = 3;
        const h = hand(/hearth/);
        h?.act();
        run(20);
        return { label: h?.label, wood: st.bag.wood, warm: O.warm > game.date(), smoke: roads.homes.puffs.filter(p => p.thick > 0).length }; // prettier-ignore
      });
      say(
        lit.warm && lit.wood === 2 && lit.smoke > 3,
        `a fire on the hearth, and smoke: ${JSON.stringify(lit)}`,
      );
      if (LOOK) {
        await p.evaluate(() => {
          const e = [...game.roads.works.hearths.values()].find(e => e.o.id === O.id);
          game.view(true);
          Object.assign(game.st, { yaw: Math.atan2(game.st.x - e.x, game.st.z - e.z), pitch: -0.1 });
          game.st.x += Math.sin(game.st.yaw) * 1.3;
          game.st.z += Math.cos(game.st.yaw) * 1.3;
          run(6);
        });
        await look(p, name + '-hearth');
        await p.evaluate(at => { put(at.x + 14, at.z + 9); run(5); }, at); // prettier-ignore
      }
    }
    const c = await p.evaluate(
      at => {
        const h = game.sample;
        let best = null;
        for (let a = 0; a < 6.28; a += 0.2) {
          const x = at.x + Math.sin(a) * 13,
            z = at.z + Math.cos(a) * 13,
            v =
              h(x, z) +
              (at.a === undefined ? 0 : 2 * Math.abs(Math.sin((a - at.a) / 2))) * 9 +
              3 * game.grove.around(x - Math.sin(a) * 3, z - Math.cos(a) * 3, 4).length;
          if (!best || v < best.v) best = { v, x, z, yaw: a, y: h(at.x, at.z) + 3.4, pitch: -0.1 };
        }
        return best;
      },
      { ...at, ...(name === 'bent' && { a: 0.75 }) },
    );
    await look(p, name, c);
  }
  await p.close();
}
async function plain() {
  const p = await open({ viewport: { width: 1100, height: 640 } }),
    at = await place(p, { x: -2100, z: 3500, plain: true, fall: [0, 0.5] });
  const r = await p.evaluate(at => {
    put(at.x, at.z);
    run(3);
    const q = game.craft.plans().find(l => l.kind === 'cabin');
    if (q.why) return { why: q.why };
    const o = (window.O = q.act() ?? Object.values(game.ledger.s.made).find(o => o.kind === 'cabin'));
    put(o.x + Math.sin(o.yaw) * -3.4, o.z + Math.cos(o.yaw) * -3.4, o.yaw + Math.PI);
    const b = build();
    hand(/^Open the door/)?.act();
    run(40);
    const far = go(o.yaw + Math.PI, 2);
    return {
      ...b,
      far,
      off: Math.hypot(game.st.x - o.x, game.st.z - o.z),
      up: game.st.y - game.sample(game.st.x, game.st.z),
    };
  }, at);
  say(!r.why && r.off < 2.2, `a plain cabin: ${JSON.stringify(r)}`);
  await p.evaluate(() => {
    put(O.x + Math.sin(O.yaw + 0.5) * -9, O.z + Math.cos(O.yaw + 0.5) * -9, O.yaw + 0.5 + Math.PI);
    game.st.T = Math.floor(game.st.T) + 1.3;
    game.jumped();
    game.view(true);
    run(10);
  });
  await look(p, 'plain');
  await p.close();
}
async function camp() {
  const p = await open({ viewport: { width: 1100, height: 640 } });
  const c = await p.evaluate(() => {
    const g = game.roads.trade.s.gangs.find(g => game.sample(g.x, g.z) > game.water(g.x, g.z) + 1);
    put(g.x + 1, g.z + 11);
    game.view(true);
    run(10);
    for (let i = 0; i < 60; i++) game.figure(1 / 30); // the map of roofs is made there
    const { x, y, z, w } = game.stage.U.uRoofAt.value,
      { data } = game.stage.U.uRoof.value.image,
      at = (X, Z) => data[Math.floor((Z - y) * z) * w + Math.floor((X - x) * z)] > -1e5;
    return {
      x: g.x,
      z: g.z,
      y: game.sample(g.x, g.z),
      tents: game.roads.works.near.some(o => o.id === g.id),
      in: at(g.x + 2, g.z + 1),
      out: at(g.x + 1, g.z + 9),
    };
  });
  say(c.tents && c.in && !c.out, `no grass in a camp, and grass beside it ${JSON.stringify(c)}`);
  await look(p, 'camp', { x: c.x - 9, y: c.y + 5, z: c.z + 3, yaw: -1.25, pitch: -0.42 });
  await p.close();
}
// Two cabins that nobody comes back to.
async function pair() {
  const p = await open({ viewport: { width: 1100, height: 640 } });
  const l = [];
  for (const k of [0, 1]) l.push(await place(p, { x: -2100 - 420 * k, z: 3500, fall: [0, 0.6] }));
  await p.evaluate(async ([a, c]) => {
    put(a.x, a.z);
    run(3);
    const o = game.craft
      .plans()
      .find(l => l.kind === 'cabin')
      .act();
    window.OLD = [o];
    const plan = (pts, how) => ({ pts, trees: pts.map(() => 0), floor: 'boards', roof: 'straw', ...how });
    put(c.x, c.z + 9);
    run(3);
    OLD.push(game.ledger.make({ kind: 'shaped', x: c.x, z: c.z, yaw: 0, by: 'you', owner: 'you', day: game.date(), wood: 24, r: 5,
        plan: plan([[-4, -3], [4, -3], [4, 3], [-4, 3]], { ends: 'gable', door: { i: 0, t: 2.2 }, hearth: { i: 2, t: 4 } }) })); // prettier-ignore
    for (const o of OLD) Object.assign(o, { done: 1, seen: game.date() });
  }, l);
  return p;
}
async function old() {
  const p = await pair();
  // years that nobody spends there, and what the traveller is told on coming back each time
  for (const [n, days] of [
    ['new', 0],
    ['moss', 60],
    ['leaks', 45],
    ['open', 25],
    ['ruin', 190],
  ]) {
    const r = await p.evaluate(days => {
      const { st, craft, ledger } = game,
        far = { x: 0, z: 2400 };
      put(far.x, far.z);
      for (let i = 0; i < days; i++) {
        st.T += 1;
        for (const o of OLD) Object.assign(o, { lives: [], raided: game.date() }); // nobody moves in this time, and no robbers yet
        craft.update(0, { day: game.date(), playing: false });
      }
      for (const o of OLD) Object.assign(o, { lives: [], guest: null });
      st.T = Math.floor(st.T) + 0.35;
      window.SAID = [];
      const say = (craft.say0 ??= craft.hint);
      craft.hint = (t, s) => (SAID.push(t), say(t, s));
      const told = [];
      for (const o of OLD) {
        put(o.x, o.z + 7);
        run(3);
        for (let i = 0; i < 45; i++) craft.update(1 / 30, { day: game.date(), playing: true });
        st.bag.wood = 0;
        put(o.x, o.z);
        run(1);
        told.push([
          o.worn,
          o.done,
          SAID.splice(0)
            .filter(t => !/Trees|taken|yours, for/.test(t))
            .join(' / '),
          craft
            .hands(st, 0)
            .map(h => h.label)
            .join(', '),
        ]);
        if (!ledger.s.made[o.id]) told.push('GONE');
      }
      return told;
    }, days);
    console.log('  ' + n, JSON.stringify(r));
    say(!r.includes('GONE') && r.every(q => q[1] === 1), `${n}: still there`);
    for (const k of [0, 1]) {
      const at = await p.evaluate(k => {
        const o = OLD[k],
          a = k ? 0.55 : o.yaw + 2.6 + Math.PI;
        put(o.x + 14, o.z + 9);
        run(4);
        game.view(true);
        for (let i = 0; i < 40; i++) game.figure(1 / 30);
        return { x: o.x + Math.sin(a + Math.PI) * -9.5, z: o.z + Math.cos(a + Math.PI) * -9.5, y: game.sample(o.x, o.z) + 4.2, yaw: a + Math.PI, pitch: -0.24 }; // prettier-ignore
      }, k);
      await look(p, `old-${k}-${n}`, { ...at, yaw: at.yaw + Math.PI });
    }
  }
  await p.close();
}
async function robbed() {
  const p = await pair();
  // even the ruin can be raised again; and robbers look first and burn later, and leave the walls
  const m = await p.evaluate(() => {
    const { st, craft } = game,
      o = OLD[1],
      say = [];
    o.worn = 1;
    put(o.x, o.z);
    run(1);
    st.bag.wood = 100;
    let n = 0;
    for (let h; (h = hand(/^(Raise|Mend)/)) && n < 40; n++) {
      say.push(h.label);
      h.act();
      run(1);
    }
    const wood = 100 - st.bag.wood,
      worn = o.worn,
      bed = !!hand(/^(Sleep|Rest)/);
    const G = craft.trade.s.gangs[0],
      was = [G.x, G.z];
    const steps = [];
    put(0, 2400);
    for (let d = 0; d < 400 && !o.burnt; d++) {
      Object.assign(G, { x: o.x + 300, z: o.z + 300 });
      o.lives = [];
      o.owner = 'you';
      st.T += 1;
      craft.update(0, { day: game.date(), playing: false });
      if (o.eyed !== undefined && !steps.length) steps.push(d);
      if (o.burnt) steps.push(d);
    }
    [G.x, G.z] = was;
    return { say, wood, worn, bed, steps, burnt: o.burnt, after: o.worn, done: o.done };
  });
  say(m.worn === 0 && m.bed && m.wood < 24, `raised again: ${JSON.stringify(m)}`);
  say(
    m.burnt && m.after < 1 && m.steps[1] - m.steps[0] > 4,
    'robbers leave a mark, days later a fire, and the walls stand',
  );
  // somebody else moves into the burnt one, and mends it their own way
  const other = await p.evaluate(() => {
    const { st, craft } = game,
      o = structuredClone(OLD[1]);
    Object.assign(o, { id: 'w991', x: o.x + 60, owner: 'them', lives: ['Ann'], guest: null });
    game.ledger.s.made.w991 = o;
    const done = () => o.past.filter(l => !l.open).length,
      begun = !!o.past.at(-1).open,
      times = done();
    let d = 0;
    for (; d < 200 && (o.worn > 0.12 || o.burnt); d++) {
      st.T += 1;
      craft.update(0, { day: game.date(), playing: false });
    }
    const l = o.past.at(-1);
    delete game.ledger.s.made.w991;
    return { d, worn: o.worn, begun, times: done() - times, open: l.open, black: l.burnt, lives: o.lives };
  });
  say(
    other.times === 1 && !other.open && other.black && other.worn <= 0.13,
    `whoever lives in it mends it too, and that stays: ${JSON.stringify(other)}`,
  );
  const at = await p.evaluate(() => {
    const o = OLD[1];
    game.st.T = Math.floor(game.st.T) + 1.35;
    put(o.x + 14, o.z + 9);
    run(4);
    game.view(true);
    for (let i = 0; i < 40; i++) game.figure(1 / 30);
    return { x: o.x + 5.5, z: o.z - 8.5, y: game.sample(o.x, o.z) + 3.6, yaw: 2.55, pitch: -0.2 };
  });
  await look(p, 'old-1-burnt', at);
  await p.close();
}
async function mended() {
  const p = await pair();
  for (const k of only.includes('0') ? [0] : only.includes('1') ? [1] : [0, 1])
    for (const [n, worn, burnt] of [
      ['leaky', 0.62],
      ['burnt', 0.78, 0.6],
      ['fallen', 1],
      ['fallen-again', 1],
    ]) {
      const r = await p.evaluate(
        ([k, worn, burnt]) => {
          const { st, craft } = game,
            o = OLD[k];
          Object.assign(o, { worn, lives: [], raided: game.date(), ...(burnt && { burnt }) });
          st.bag.wood = 200;
          put(o.x, o.z);
          run(1);
          let n = 0;
          for (let h; (h = hand(/^(Raise|Mend)/)) && n < 60; n++) {
            h.act();
            run(1);
          }
          // in by the door, and there is room to lie down
          const s = game.roads.works.doorstep(o);
          put(s.x, s.z, s.yaw + Math.PI);
          hand(/^Open the door/)?.act();
          run(40);
          go(s.yaw + Math.PI, 2.4);
          const bed = !!hand(/^(Sleep|Rest)/);
          hand(/^Shut the door/)?.act();
          run(40);
          const a = s.yaw + Math.PI + 0.75,
            e = game.roads.around(o.x, o.z, 1).find(e => e.d.x === o.x);
          put(o.x + 14, o.z + 9);
          st.T = Math.floor(st.T) + 1.45;
          game.jumped();
          run(4);
          game.view(true);
          for (let i = 0; i < 40; i++) game.figure(1 / 30);
          const from = a => ({ x: o.x - Math.sin(a) * 9.5, z: o.z - Math.cos(a) * 9.5, y: game.sample(o.x, o.z) + 4, yaw: a + Math.PI, pitch: -0.24 }); // prettier-ignore
          return { n, worn: o.worn, bed, past: o.past.length, area: o.plan?.pts, rests: o.rests?.length, solids: e?.solids.length, a: from(a), b: from(a + 2.4) }; // prettier-ignore
        },
        [k, worn, burnt],
      );
      say(r.worn < 0.02 && r.bed, `${k ? 'drawn' : 'plain'}, ${n}: mended in ${r.n} turns, slept in ${r.bed}, ${r.past} times so far, ${r.rests ?? 0} ends given up, ${r.solids} solids`); // prettier-ignore
      await look(p, `mended-${k}-${n}`, r.a);
      await look(p, `mended-${k}-${n}-behind`, r.b);
    }
  await p.close();
}
async function privy() {
  const p = await open({ viewport: { width: 900, height: 600 } });
  const l = await p.evaluate(async () => {
    const { loneNear } = await import('./js/lone.js'),
      { lodge } = await import('./js/lodge.js'),
      { st } = game,
      all = [];
    // the nearest ones of every kind
    for (const kind of ['hunt', 'hunt', 'hunt', 'hunt', 'fish', 'fish', 'heal', 'coal']) {
      const o = loneNear(-1500, 2500, 6000).filter(o => o.kind === kind && !all.some(e => e.id === o.id)).sort((a, b) => Math.hypot(a.x + 1500, a.z - 2500) - Math.hypot(b.x + 1500, b.z - 2500))[0]; // prettier-ignore
      if (o) all.push({ id: o.id, kind, x: o.x, z: o.z, lodge: !!(kind === 'hunt' && lodge(o.k)) });
    }
    st.T = Math.floor(st.T) + 1.3;
    return all;
  });
  for (const [i, o] of l.entries()) {
    if (only.includes(i < 4 ? '1' : '0')) continue; // 0 or 1: only half of it
    const r = await p.evaluate(o => {
      put(o.x + 20, o.z + 20);
      game.jumped();
      run(20);
      game.edge.tend(1, true);
      game.view(true);
      const e = game.edge.lone.get(o.id),
        v = e.privy;
      for (let i = 0; i < 30; i++) game.paths.update(9, false);
      game.jumped();
      run(2);
      game.view(true);
      if (!v) return null;
      const mid = [(v.x + o.x) / 2, (v.z + o.z) / 2],
        a = Math.atan2(v.x - o.x, v.z - o.z) + 1.1,
        dry = [0, 1, 2, 3, 4, 5, 6, 7].every(i => game.water(v.x + 8.5 * Math.cos(i * 0.785), v.z + 8.5 * Math.sin(i * 0.785)) < game.sample(v.x + 8.5 * Math.cos(i * 0.785), v.z + 8.5 * Math.sin(i * 0.785))), // prettier-ignore
        w = v.way[1];
      const f = v.yaw + 0.5;
      return { lives: !!game.edge.loners.who(e, 0, game.date()), sort: v.sort, far: Math.hypot(v.x - o.x, v.z - o.z), dry, worn: Math.max(...[0.2, 0.35, 0.5, 0.65, 0.8].map(u => game.paths.worn(v.way[0][0] * (1 - u) + w[0] * u, v.way[0][1] * (1 - u) + w[1] * u))), n: v.l.length, wide: { x: mid[0] + Math.sin(a) * 15, z: mid[1] + Math.cos(a) * 15, y: game.sample(...mid) + 5.5, yaw: a, pitch: -0.33 }, near: { x: v.x - Math.sin(f) * 4.6, z: v.z - Math.cos(f) * 4.6, y: game.sample(v.x, v.z) + 1.7, yaw: f + Math.PI, pitch: -0.13 } }; // prettier-ignore
    }, o);
    if (!r) {
      say(true, `${o.id}: no place for one`);
      continue;
    }
    say(r.dry && r.far > 6 && r.worn > 0.2 === r.lives, `${o.id}${o.lodge ? ' (lodge)' : ''}: ${r.sort}, ${r.far.toFixed(1)} m off, one of ${r.n} places, path worn ${r.worn.toFixed(2)}${r.lives ? '' : ', nobody lives here now'}`); // prettier-ignore
    await look(p, `privy-${i}-${r.sort}`, r.near);
    await look(p, `privy-${i}-yard`, r.wide);
  }
  if (only.includes('0')) return p.close();
  // somebody moves into a cabin; nothing happens while one looks on, and later it is moved
  const at = await place(p, { x: -2500, z: 3600, plain: true, fall: [0, 1.6] }),
    r = await p.evaluate(at => {
      const { st, ledger, edge } = game,
        o = ledger.make({ kind: 'cabin', x: at.x, z: at.z, yaw: 1, by: 'you', owner: 'folk', done: 1, day: game.date(), lives: ['Anna', 'Bert'] }), // prettier-ignore
        see = (days, off) => {
          st.T += days;
          put(o.x + off, o.z);
          run(10);
          edge.tend(1, true);
          for (let i = 0; i < 8; i++) game.paths.update(9, false);
          const e = edge.privies.shown.get(o.id);
          return (
            e && {
              at: e.at,
              sort: e.sort,
              x: e.x,
              z: e.z,
              way: e.way,
              worn: game.paths.worn(...e.way.at(-1)),
            }
          );
        };
      o.lives = ['Anna', 'Bert'];
      return [see(1, 90), see(8, 10), see(0.1, 90), (o.day = game.date(), see(96 * 3.2, 90))]; // prettier-ignore
    }, at);
  say(!r[0] && !r[1] && r[2]?.way.length > 1, `moved in: nothing on the first day, nothing while watched, then ${JSON.stringify(r[2]?.sort)}`); // prettier-ignore
  say(r[3] && r[3].at !== r[2].at, `three years on it stands ${Math.hypot(r[3].x - r[2].x, r[3].z - r[2].z).toFixed(1)} m from where it was, path worn ${r[3].worn.toFixed(2)}`); // prettier-ignore
  await p.close();
}
async function rooms() {
  const p = await open({ viewport: { width: 900, height: 600 } });
  await p.evaluate(async () => {
    window.shaped = await import('../base/shaped.js');
    // in by the first door, and into every other room by its own
    window.through = (plan, d) => {
      const g = (a, b) => game.sample(...to(a, b)) - d.y,
        to = (a, b) => [d.x + a * Math.cos(d.yaw) + b * Math.sin(d.yaw), d.z - a * Math.sin(d.yaw) + b * Math.cos(d.yaw)], // prettier-ignore
        l = shaped.rooms(plan, g);
      return l.map((r, i) => {
        const e = r.doors[0],
          back = i ? 0.75 : 1.1,
          [x, z] = to(e.x - Math.sin(e.yaw) * back, e.z - Math.cos(e.yaw) * back),
          y = i ? d.y + r.floor + 0.05 : undefined;
        game.set({ x, z, y, yaw: 0, pitch: 0 });
        if (!i) hand(/^Open the door/)?.act();
        run(i ? 3 : 40);
        for (let k = 0; k < 20; k++) game.walk(1 / 30, { x: 0, z: 0 }); // comes to a stand first
        game.set({ x, z, y });
        const far = go(d.yaw + e.yaw + Math.PI, 1.6);
        return { area: r.area, far, doors: r.doors.length, windows: r.windows.length, eye: ((x, z) => ({ x, z, y: d.y + r.floor + 1.65, yaw: d.yaw + e.yaw + Math.PI - 0.35, pitch: -0.14 }))(...to(e.x + Math.sin(e.yaw) * 0.45, e.z + Math.cos(e.yaw) * 0.45)) }; // prettier-ignore
      });
    };
  });
  const report = async (name, r) => {
    say(r.length > 1 && r.every(q => q.far > 1.1), `${name}: ${r.map(q => `${q.area.toFixed(0)} m2, ${q.doors} doors, ${q.windows} windows, ${q.far.toFixed(1)} m in`).join('; ')}`); // prettier-ignore
    for (const [i, q] of r.entries()) await look(p, `${name}-room-${i}`, q.eye);
  };
  const L = await p.evaluate(async () => {
    const { loneNear } = await import('./js/lone.js'),
      { lodge } = await import('./js/lodge.js'),
      o = loneNear(-1500, 2500, 9000).filter(o => o.kind === 'hunt' && lodge(o.k)?.fine).sort((a, b) => Math.hypot(a.x + 1500, a.z - 2500) - Math.hypot(b.x + 1500, b.z - 2500))[0]; // prettier-ignore
    if (!o) return null;
    game.st.T = Math.floor(game.st.T) + 1.3;
    put(o.x + 20, o.z);
    game.jumped();
    run(20);
    game.edge.tend(1, true);
    game.view(true);
    const at = (a, r, h) => ({ x: o.x - Math.sin(o.yaw + a) * r, z: o.z - Math.cos(o.yaw + a) * r, y: o.y + h, yaw: o.yaw + a + Math.PI, pitch: -0.2 }); // prettier-ignore
    window.LODGE = o;
    return { a: at(0.5, 11, 4), b: at(2.6, 15, 5.5), c: at(0.25, 6.5, 2) };
  });
  say(!!L, 'a hunter in a lodge');
  if (L) {
    await look(p, 'lodge-front', L.a);
    await look(p, 'lodge-behind', L.b);
    await look(p, 'lodge-door', L.c);
    await report(
      'lodge',
      await p.evaluate(async () => through((await import('./js/lodge.js')).lodge(LODGE.k), LODGE)),
    );
  }
  const at = await place(p, { x: -2500, z: 3600, fall: [0, 1.2] }),
    r = await p.evaluate(at => {
      const { craft } = game;
      let best = null;
      for (let k = 0; k < 60 && !best; k++) {
        const c = [at.x + 3 * Math.sqrt(k) * Math.cos(k * 2.4), at.z + 3 * Math.sqrt(k) * Math.sin(k * 2.4)],
          plan = { pts: [[-5, -4], [5, -3.6], [5.2, 1], [0.4, 1.2], [0.5, 5.6], [-4.8, 6]].map(q => [q[0] + c[0], q[1] + c[1]]), trees: [0, 0, 0, 0, 0, 0], door: { i: 0, t: 3 }, roof: 'grass', ends: 'gable', floor: 'boards', hearth: 'yes', inside: 'several', make: 'fine' }; // prettier-ignore
        put(...c);
        if (!craft.judge(plan).why) best = plan;
      }
      if (!best) return null;
      const plain = craft.judge({ ...best, inside: 'one', make: 'plain' }),
        fine = craft.judge(best);
      window.O = craft.peg(best);
      const b = build();
      game.view(true);
      game.st.T = Math.floor(game.st.T) + 1.4;
      game.jumped();
      run(4);
      game.view(true);
      const from = (a, r) => ({ x: O.x - Math.sin(a) * r, z: O.z - Math.cos(a) * r, y: game.sample(O.x, O.z) + 4, yaw: a + Math.PI, pitch: -0.2 }); // prettier-ignore
      return { plain: plain.wood, fine: fine.wood, line: fine.line, b, y: game.sample(O.x, O.z), a: from(0.5, 12) }; // prettier-ignore
    }, at);
  say(r && r.fine > r.plain && r.b.wood === r.fine, `drawn: ${r?.line} plain it would be ${r?.plain}`);
  if (r) {
    await look(p, 'fine-front', r.a);
    await report('fine', await p.evaluate(y => through(O.plan, { x: O.x, y: O.y ?? y, z: O.z, yaw: O.yaw }), r.y)); // prettier-ignore
  }
  await p.close();
}
async function crag() {
  const p = await open({ viewport: { width: 900, height: 600 } }),
    r = await p.evaluate(async () => {
      const o = (await import('./js/lone.js')).loneNear(752, 998, 9).find(o => o.kind === 'crag'),
        { st } = game,
        l = o.trail;
      window.C = o;
      st.T = Math.floor(st.T) + 1.35;
      put(...l.at(-1));
      game.jumped();
      run(20);
      let secs = 0,
        stuck = [];
      for (let i = l.length - 2; i >= 1; i--)
        for (let n = 0; n < 2400 && Math.hypot(l[i][0] - st.x, l[i][1] - st.z) > 2.5; n++) {
          st.yaw = game.one.yaw = Math.atan2(st.x - l[i][0], st.z - l[i][1]);
          game.walk(1 / 15, { x: 0, z: -1, jog: true });
          if (n % 10 === 0) game.update(1 / 15);
          secs += 1 / 15;
          if (n === 2399) stuck.push([i, Math.round(st.x), Math.round(st.z)]);
        }
      const far = Math.hypot(st.x - o.x, st.z - o.z);
      game.edge.tend(1, true);
      const e = game.edge.lone.get(o.id),
        d = e.to(...e.stack.door);
      put(...d);
      run(20);
      const open = game.craft.hands(st, 0).map(h => h.label).concat(game.indoors?.hands?.(st)?.map(h => h.label) ?? []); // prettier-ignore
      game.view(true);
      const at = (a, r, h) => ({ x: o.x - Math.sin(o.yaw + a) * r, z: o.z - Math.cos(o.yaw + a) * r, y: o.y + h, yaw: o.yaw + a + Math.PI, pitch: -0.16 }); // prettier-ignore
      return { secs, stuck, far, open, privy: e.privy?.sort, a: at(0.45, 11, 3.2), b: at(2.5, 16, 6.5), c: at(-1.1, 13, 3), way: { x: l[2][0] + 9, z: l[2][1] + 1, y: game.sample(...l[2]) + 4, yaw: Math.atan2(l[2][0] + 9 - l[4][0], l[2][1] + 1 - l[4][1]), pitch: -0.25 } }; // prettier-ignore
    });
  say(!r.stuck.length && r.far < 60, `hurried up in ${(r.secs / 60).toFixed(1)} minutes, ${r.far.toFixed(0)} m from the door at the last bend${r.stuck.length ? `, stuck at ${r.stuck.join(' | ')}` : ''}; ${r.privy}; at the door: ${r.open}`); // prettier-ignore
  for (const k of ['a', 'b', 'c', 'way']) await look(p, 'crag-' + k, r[k]);
  // in, and a cabin of one's own near by
  const q = await p.evaluate(() => {
    const { st, craft } = game,
      e = game.edge.lone.get(C.id),
      hands = () => game.indoors.hands(st).concat(craft.hands(st, 0));
    put(...e.to(...e.stack.door), C.yaw + Math.PI);
    run(10);
    hands()
      .find(h => /Open the door/.test(h.label))
      ?.act();
    run(60);
    const far = go(C.yaw + Math.PI, 2.2);
    run(5);
    let ok = 0,
      all = 0,
      why = {};
    for (let k = 0; k < 160; k++) {
      const x = C.x + 9 * Math.sqrt(k) * Math.cos(k * 2.4),
        z = C.z + 9 * Math.sqrt(k) * Math.sin(k * 2.4);
      const r = craft.judge({ pts: [[-3, -2.5], [3, -2.5], [3, 2.5], [-3, 2.5]].map(p => [p[0] + x, p[1] + z]), trees: [0, 0, 0, 0], door: { i: 0, t: 3 } }); // prettier-ignore
      all++;
      if (r.why) why[r.why] = (why[r.why] ?? 0) + 1;
      else ok++;
    }
    return {
      far,
      ok,
      all,
      why,
      eye: { x: st.x, z: st.z, y: C.y + 1.65, yaw: C.yaw + Math.PI - 0.5, pitch: -0.15 },
    };
  });
  say(q.far > 1.5 && q.ok > 0, `in by ${q.far.toFixed(1)} m; a cabin of one's own could stand in ${q.ok} of ${q.all} places near by: ${JSON.stringify(q.why)}`); // prettier-ignore
  await look(p, 'crag-inside', q.eye);
  await p.close();
}
for (const [k, f] of Object.entries({ draw, slope, plain, camp, old, robbed, mended, privy, rooms, crag }))
  if (!only.length || only.includes(k)) await f();
await b.close();
s.close();

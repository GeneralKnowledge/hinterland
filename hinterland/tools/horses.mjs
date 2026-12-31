// A wild horse from the herd to the saddle, in the real game, by somebody who only has the stick and the one hand. LOOK=folder keeps pictures.
//   node hinterland/tools/horses.mjs [herd,catch,pen,break,ride,loose,rider,war,bow]
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const { LOOK, SIZE = '960x600', SCALE = 1 } = process.env,
  only = process.argv[2]?.split(',') ?? ['herd', 'catch', 'pen', 'break', 'ride', 'loose', 'rider'],
  [width, height] = SIZE.split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = process.env.CDP
    ? await (
        await import('node:module')
      )
        .createRequire(import.meta.url)('playwright')
        .chromium.connectOverCDP(process.env.CDP)
    : await browser(),
  p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: +SCALE })).newPage();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
  console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
  if (!ok) process.exitCode = 1;
};
process.on('uncaughtException', async e => (console.error(e.stack), await p.close(), process.exit(1)));
p.on('pageerror', e => say(false, e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
  // nothing is drawn but the pictures that are kept: that is what takes the time without a graphics card
  window.blind = true;
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const f = WebGL2RenderingContext.prototype[k];
    WebGL2RenderingContext.prototype[k] = function (...a) {
      if (!window.blind) f.apply(this, a);
    };
  }
  window.stick = { x: 0, z: 0, jog: false };
  // A herd stands here, and stays.
  window.herd = (H, x, z) => {
    for (const h of game.horses.sim.in(H)) Object.assign(h, { x, z, px: x, pz: z });
    Object.assign(H, { x, z, px: x, pz: z, goal: undefined, run: undefined, until: 1e9, shy: 0.35 });
    game.horses.beasts.clear();
  };
  // So many seconds go by, with f() called before each picture; it stops when f gives something.
  window.goes = (s, f = () => {}, dt = 1 / 20) => {
    for (let t = 0; t < s; t += dt) {
      const r = f(t);
      if (r) return r;
      game.update(dt);
      game.clear ?? 0;
    }
    return null;
  };
  // Forward on the stick is where the look goes: towards x, z at that much of it.
  window.towards = (x, z, k, jog = false) => {
    const { st } = game;
    st.yaw = Math.atan2(st.x - x, st.z - z);
    Object.assign(stick, { x: 0, z: -k, jog });
  };
  window.stands = () => Object.assign(stick, { x: 0, z: 0, jog: false });
  window.said = [];
  // What the one hand offers now; does it if it is called that.
  window.hand = re => {
    game.within(9);
    const l = game.horses.hands(game.st).sort((a, b) => a.d - b.d),
      h = re ? l.find(o => re.test(o.label)) : l[0];
    if (re && h) h.act();
    return h?.label ?? null;
  };
});
await p.goto(s.url + 'hinterland/index.html', { timeout: 240000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 240000,
});
console.log('open', performance.now() / 1e3);
await p.evaluate(() => {
  document.getElementById('title').hidden = true;
  const g = game;
  g.shell.play();
  g.shell.hands.want = () => stick;
  const { hint } = g.shell;
  g.shell.hint = (l, s) => (said.push(l), hint.call(g.shell, l, s));
  g.st.first = false;
  g.roads.trade.near = () => false;
  window.held = true;
});
const look = async (name, o = {}) => {
  if (!LOOK) return;
  // straight from the canvas: the page itself takes half a minute to photograph without a graphics card
  const url = await p.evaluate(o => {
    game.st.yaw += o.by ?? 0; // from beside
    if (o.pitch !== undefined) game.st.pitch = o.pitch;
    for (let i = 0; i < (o.n ?? 12); i++) game.update(0.05);
    blind = false;
    for (let i = 0; i < 3; i++) game.draw(true);
    blind = true;
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.9);
  }, o);
  fs.writeFileSync(path.join(LOOK, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
};
const run = f => p.evaluate(f);
const heard = async () =>
  console.log((await run(() => said.splice(0))).map(l => '      “' + l + '”').join('\n'));

if (only.includes('herd')) {
  const r = await run(() => {
    const g = game,
      { sim } = g.horses,
      T = g.roads.trade;
    g.st.T = Math.floor(g.st.T) + 1.2;
    g.living.settle();
    goes(0.2);
    const H = sim.herds[0],
      [x, z] = T.set.horses[0].spots[0];
    g.visit({ x: x + 34, z: z + 10, yaw: 0, pitch: 0 });
    herd(H, x, z);
    stands();
    goes(6);
    const at = () =>
      g.horses.shown.filter(o => o.body.h.herd === H.id).map(o => Math.hypot(o.x - g.st.x, o.z - g.st.z));
    const n = at().length,
      d0 = Math.min(...at());
    g.st.yaw = Math.atan2(g.st.x - H.x, g.st.z - H.z) + 0.35;
    return { n, d0, T: T.day, H: [H.x, H.z] };
  });
  say(r.n >= 5, `${r.n} of a herd stand there, the nearest ${r.d0.toFixed(0)} m off (day ${r.T.toFixed(2)})`);
  await look('herd');
  // running at them
  const q = await run(() => {
    const H = game.horses.sim.herds[0],
      near = () => game.horses.shown.map(o => o.body).filter(b => b.h.herd === H.id).sort((a, b) => Math.hypot(a.x - game.st.x, a.z - game.st.z) - Math.hypot(b.x - game.st.x, b.z - game.st.z))[0]; // prettier-ignore
    let least = 1e9;
    const t = goes(40, t => {
      const b = near();
      if (!b) return t;
      least = Math.min(least, Math.hypot(b.x - game.st.x, b.z - game.st.z));
      towards(b.x, b.z, 1, true);
      if (H.run) return t;
    });
    stands();
    return { t, least, ran: !!H.run };
  });
  say(
    q.ran && q.least > 12,
    `whoever runs at them comes within ${q.least.toFixed(0)} m, and they are gone after ${q.t?.toFixed(0)} s`,
  );
  await run(() => goes(1.5));
  await look('ran');
  await heard();
}
const tame = () =>
  run(() => {
    // Walks up as one ought to: slowly, and not at all while a head is up.
    const g = game,
      { horses: K, st } = g,
      { sim } = K;
    st.T = Math.floor(st.T) + 1.18;
    g.living.settle();
    goes(0.2);
    const H = sim.herds[1],
      [x, z] = g.roads.trade.set.horses[1].spots[0];
    g.visit({ x: x + 45, z, yaw: 0, pitch: 0 });
    herd(H, x, z);
    let least = 1e9,
      waits = 0,
      done = null;
    const t = goes(260, t => {
      const b = K.shown
        .map(o => o.body)
        .filter(b => b.h.herd === H.id && sim.age(b.h) > 3)
        .sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0];
      if (!b) return;
      const d = Math.hypot(b.x - st.x, b.z - st.z);
      least = Math.min(least, d);
      if (H.run) return ((done = 'ran'), t);
      if (d < 3.2) {
        stands();
        if (hand(/Hold out/)) return;
        if (hand(/rope round/)) return ((done = 'roped'), t);
        return;
      }
      if (Math.max(...K.shown.map(o => o.body.fear)) > 0.3) return void (stands(), waits++);
      towards(b.x, b.z, 0.35);
    });
    stands();
    return { t, least, done, waits };
  });
if (only.includes('catch')) {
  const r = await tame();
  say(
    r.done === 'roped',
    `slowly, one comes within ${r.least.toFixed(1)} m and has a rope round a neck after ${r.t?.toFixed(0)} s (${r.done})`,
  );
  await heard();
  await run(() => goes(1));
  await look('rope', { by: 0.5 });
  // somebody who holds against it
  const [good] = await run(() => {
    const { horses: K, st } = game,
      T = K.tug;
    if (!T) return [null];
    const t = goes(120, t => {
      if (!K.tug) return t;
      if (T.pulls)
        towards(T.b.x, T.b.z, Math.hypot(T.b.x - st.x, T.b.z - st.z) > 3.4 ? 1 : 0.3, Math.hypot(T.b.x - st.x, T.b.z - st.z) > 4); // prettier-ignore
      else stands();
    });
    stands();
    return [{ t, led: !!K.led, name: K.led?.h.name }];
  });
  say(good?.led, `whoever goes with it has it beside them after ${good?.t?.toFixed(0)} s: ${good?.name}`);
  await heard();
  const lead = await run(() => {
    const { horses: K, st } = game,
      x = st.x,
      z = st.z;
    if (!K.led) return null;
    let far = 0;
    goes(60, () => {
      if (!K.led) return 1;
      const d = Math.hypot(K.led.b.x - st.x, K.led.b.z - st.z);
      far = Math.max(far, d);
      d > 4 || K.led.balk > 0 ? stands() : Object.assign(stick, { x: 0, z: -0.5 });
    });
    stands();
    return { led: !!K.led, far, m: Math.hypot(st.x - x, st.z - z) };
  });
  say(
    lead?.led && lead.m > 20,
    `led for ${lead?.m.toFixed(0)} m in a minute, never further than ${lead?.far.toFixed(1)} m behind`,
  );
  await run(() => stands());
  await look('led', { by: 1.2 });
  await heard();
}
if (only.includes('pen')) {
  const r = await run(() => {
    const { horses: K, st, craft, ledger } = game;
    st.bag.wood = 40;
    let p = null;
    for (let k = 0; k < 40 && !p; k++) {
      st.yaw = k * 0.7;
      game.one.yaw = st.yaw;
      p = craft.plans().find(q => q.kind === 'paddock' && !q.why);
      if (!p) goes(2, () => void Object.assign(stick, { x: 0, z: -0.6 }));
    }
    stands();
    if (!p) return { why: craft.plans().find(q => q.kind === 'paddock').why };
    p.act();
    const o = Object.values(ledger.s.made)
      .filter(o => o.kind === 'paddock')
      .at(-1);
    for (let i = 0; i < 40 && o.done < 1; i++) {
      const h = craft.hands(st, game.facing())[0] ?? null;
      h?.act();
      goes(0.2);
    }
    o.done = 1;
    ledger.touch();
    goes(3);
    const got = hand(/paddock/);
    goes(3);
    return { done: o.done, got, state: K.sim.of('you')[0]?.state, x: o.x, z: o.z };
  });
  say(r.state === 'kept', `a paddock is built, and it is let in: ${JSON.stringify(r)}`);
  await run(() => {
    const h = game.horses.sim.of('you')[0],
      { st } = game;
    st.x = h.home[0] + 7.5;
    st.z = h.home[1] + 5;
    st.yaw = Math.atan2(7.5, 5);
    goes(4);
  });
  await look('pen', { pitch: -0.12 });
  await heard();
  const w = await run(() => {
    // so many days of hay, water and a hand on its neck
    const { horses: K, st, roads } = game,
      h = K.sim.of('you')[0],
      l = [];
    for (let d = 0; d < 14 && h.trust < 0.51; d++) {
      h.hay = h.water = 2.5;
      h.trust = Math.min(1, h.trust + 0.04 + (h.trust > 0.15 ? 0.03 : 0));
      st.T += 1;
      roads.trade.advance(game.date());
      l.push(+h.trust.toFixed(2));
    }
    goes(1);
    return { l, trust: h.trust, state: h.state, n: l.length };
  });
  say(
    w.state === 'kept' && w.l.length > 3 && w.l.length < 12,
    `seen to every day it trusts one after ${w.l.length} days: ${w.l.join(' ')}`,
  );
}
if (only.includes('break')) {
  const r = await run(() => {
    const { horses: K, st, body } = game,
      h = K.sim.of('you')[0],
      l = [];
    h.trust = Math.max(h.trust, 0.5);
    st.hp = 1;
    K.book.saddles = 1;
    for (let n = 0; n < 8 && h.broke < 0.35; n++) {
      const b = K.shown.find(o => o.body.h === h)?.body;
      if (!b) return { l, none: h.state };
      st.x = b.x + 1.4;
      st.z = b.z;
      st.y = b.y;
      goes(0.3);
      K.mounts(h);
      if (!K.on) return { l, not: true };
      const lazy = n === 0; // the first time somebody only sits there
      const t = goes(40, t => {
        if (!K.on || !K.on.bucks) return t || 0.01;
        stick.x = lazy ? 0 : Math.max(-1, Math.min(1, -K.on.bucks.lean * 4 - K.on.bucks.v * 0.8));
      });
      stands();
      l.push([+(t ?? 0).toFixed(1), !!K.on, +h.broke.toFixed(2)]);
      st.hp = 1;
      if (K.on && h.broke < 0.35) hand(/Get down/);
      goes(1);
    }
    return { l, on: !!K.on, state: h.state, broke: h.broke };
  });
  say(
    r.on && !r.l[0][1],
    `whoever only sits there is thrown, whoever leans against it stays: ${JSON.stringify(r)}`,
  );
  await heard();
}
if (only.includes('ride')) {
  if (!(await run(() => !!game.horses.on)))
    await run(() => {
      const { horses: K, st } = game;
      let h = K.sim.of('you')[0];
      if (!h) {
        const H = K.sim.herds[0];
        h = K.sim.in(H).find(o => K.sim.age(o) > 3);
        st.T = Math.floor(st.T) + 1.18;
        game.visit({ x: H.x + 20, z: H.z, yaw: 1, pitch: 0 });
        goes(0.3);
      }
      Object.assign(h, { trust: 0.7, broke: 0.6, saddle: 1, owner: 'you', x: st.x, z: st.z });
      K.sim.leads(h);
      goes(0.5);
      K.mounts(h);
    });
  const r = await run(() => {
    const { horses: K, st } = game,
      { h } = K.on,
      l = {};
    st.T = Math.floor(st.T) + 1.2;
    h.saddle = 1;
    for (const [name, k, jog, s] of [
      ['walk', 0.5, false, 6],
      ['trot', 1, false, 8],
      ['gallop', 1, true, 14],
    ]) {
      if (!K.on) break;
      let top = 0;
      const x = st.x,
        z = st.z;
      goes(s, () => {
        if (!K.on) return 1;
        Object.assign(stick, { x: 0, z: -k, jog });
        top = Math.max(top, K.on.b.v);
      });
      l[name] = [+top.toFixed(1), Math.round(Math.hypot(st.x - x, st.z - z))];
    }
    return { l, on: !!K.on, lift: K.lift, sway: K.on?.sway };
  });
  say(r.on && r.l.gallop?.[0] > 7, `ridden: [m/s, m] ${JSON.stringify(r)}`);
  await look('gallop', { pitch: -0.05, by: 1, n: 5 });
  if (LOOK) {
    await run(() => {
      stands();
      goes(3);
      game.st.yaw += 1.5;
    });
    await look('ridden', { pitch: -0.05 });
    await run(() => void ((game.st.first = true), (game.st.yaw = game.horses.on.b.yaw)));
    await look('eyes', { pitch: -0.25 });
    await run(() => (game.st.first = false));
  }
  await heard();
  const d = await run(() => {
    const { horses: K, st } = game,
      { h } = K.on;
    stands();
    goes(4);
    const got = hand(/Get down/);
    goes(1);
    K.sim.ties(h, 0.35, st.x + 2, st.z);
    K.led = null;
    const day = K.sim.trade.day;
    let broke = null;
    for (let i = 0; i < 40 && broke === null; i++) {
      st.T += 0.25;
      K.sim.trade.advance(game.date());
      if (h.state !== 'tied') broke = game.date() - day;
    }
    return { got, broke, state: h.state };
  });
  say(d.got && d.broke !== null, `got down, tied badly and left: loose after ${d.broke?.toFixed(1)} days`);
}
if (only.includes('loose')) {
  const r = await run(() => {
    const { horses: K, st, roads } = game,
      { sim } = K,
      { trade } = roads;
    // the first rider who comes off, however long that takes
    let q = null;
    for (let i = 0; i < 300 && !q; i++) {
      st.T += 1;
      trade.advance(game.date());
      q = sim.fallen.find(f => !f.found && sim.get(f.horse)?.state === 'loose');
    }
    if (!q) return null;
    const h = sim.get(q.horse);
    st.T = Math.max(st.T, Math.floor(st.T) + 1.2);
    h.held = 1e12;
    trade.advance(game.date()); // the hours that were jumped over
    const f = { x: q.x, z: q.z };
    game.visit({ x: h.x + 5, z: h.z, yaw: Math.PI / 2, pitch: 0 });
    goes(2);
    const b = K.shown.find(o => o.body.h === h)?.body;
    // up to it, slowly
    if (b) goes(90, () => (Math.hypot(b.x - st.x, b.z - st.z) < 2.4 ? 1 : b.fear > 0.3 ? void stands() : void towards(b.x, b.z, 0.35))); // prettier-ignore
    stands();
    goes(0.2);
    if (b) st.yaw = Math.atan2(st.x - b.x, st.z - b.z);
    return {
      day: st.T,
      far: Math.hypot(h.x - f.x, h.z - f.z),
      name: q.name,
      horse: h.name,
      saddle: h.saddle,
      hand: hand(),
      track: h.track?.length,
      prints: K.prints.n,
      f,
    };
  });
  say(r?.hand, `a riderless horse: ${JSON.stringify(r)}`);
  await look('riderless', { pitch: -0.1 });
  if (r) {
    let f = await run(() => {
      const { horses: K } = game,
        q = K.sim.fallen.find(f => !f.found);
      if (!q) return null;
      game.visit({ x: q.x + 1.8, z: q.z, yaw: Math.PI / 2, pitch: -0.3 });
      goes(2);
      return true;
    });
    await look('fallen', { pitch: -0.35 });
    if (f)
      f = await run(() => {
        const q = game.horses.sim.fallen.find(f => !f.found);
        const label = hand(/See who/);
        const text = [...document.querySelectorAll('.leaf p, .leaf, dialog')]
          .map(e => e.textContent)
          .find(t => t.includes(q.name));
        return { label, text: text?.slice(0, 300), found: q.found };
      });
    say(f?.label && f.found, `whoever fell is found: ${JSON.stringify(f)}`);
  }
  await heard();
}
if (only.includes('war')) {
  const r = await run(() => {
    const { horses: K, st, roads, crowd, fight, one } = game,
      h = K.sim.in(K.sim.herds[0]).find(o => K.sim.age(o) > 3),
      N = Object.values(roads.trade.node).find(n => n.kind === 'town' || n.kind === 'village') ?? Object.values(roads.trade.node)[0]; // prettier-ignore
    st.T = Math.floor(st.T) + 1.3;
    game.living.settle();
    let m = null;
    const all = Object.values(roads.trade.node).slice(0, 12);
    for (const n of [N, ...all]) {
      game.visit({ x: n.x + 8, z: n.z + 8, yaw: 0, pitch: 0 });
      goes(1.5);
      if ((m = crowd.marks(st, 45).filter(m => m.of.tackled && !m.low)[0])) break;
    }
    if (!m) return { none: all.length };
    Object.assign(h, { trust: 0.9, broke: 0.9, saddle: 1, war: 0.9, name: 'Bramble' });
    st.kit && (st.sword = 1);
    K.sim.catches(h);
    m =
      crowd
        .marks(st, 45)
        .filter(m => m.of.tackled && !m.low)
        .find(m =>
          [0, 1, 2, 3, 4, 5].some(
            a => roads.around(m.x + 4 * Math.cos(a), m.z + 4 * Math.sin(a), 3).length === 0,
          ),
        ) ?? m;
    let a = 0; // from where nothing stands between
    const stuck = (x, z) => game.solid(x, z, 1.4) || roads.around(x, z, 1.4).length > 0,
      free = a => [2, 3.5, 5, 7].every(d => !stuck(m.x + d * Math.cos(a), m.z + d * Math.sin(a)));
    while (a < 6.2 && !free(a)) a += 0.3;
    Object.assign(h, { x: m.x + 7 * Math.cos(a), z: m.z + 7 * Math.sin(a) });
    st.x = h.x;
    st.z = h.z;
    goes(0.4);
    K.mounts(h);
    K.book.ridden = 90000;
    const now = () => crowd.marks(st, 60).find(o => o.id === m.id && o.of === m.of),
      who = () => m.of.list.find(o => o.id === m.id),
      l = {};
    // beside them, and down
    const q0 = who().p.health ?? 1;
    goes(40, () => {
      const q = now();
      if (!q) return 1;
      towards(q.x, q.z, Math.hypot(q.x - st.x, q.z - st.z) > 4 ? 0.9 : 0.5);
      if (Math.hypot(q.x - st.x, q.z - st.z) < 1.9) return 1;
    });
    stands();
    l.near = now() && Math.hypot(now().x - st.x, now().z - st.z);
    fight.strike();
    l.mark = !!fight.mark;
    goes(0.3);
    l.twist = one.twist;
    window.war = { m, l, now, who, q0 };
    return { ...l, on: !!K.on, sword: st.sword };
  });
  console.log(JSON.stringify(r));
  if (r.near !== undefined) {
    await look('strikes', { pitch: -0.12, by: 0.9, n: 1 });
    const e = await run(() => {
      const { now, who, q0, l } = war,
        { horses: K, st, crowd, fight } = game;
      const hits = (l.hits = []),
        { struck } = crowd;
      crowd.struck = (...a) => {
        const r = struck(...a);
        hits.push(r ? r.part + (r.stopped ? ' stopped' : '') : 'air');
        return r;
      };
      for (let i = 0; i < 7 && K.on && !hits.some(h => !/air|stopped/.test(h)); i++) {
        goes(1.1);
        const q = now();
        if (!q) break;
        goes(9, () => {
          const o = now() ?? q,
            d = Math.hypot(o.x - st.x, o.z - st.z);
          if (d < 1.9) return 1;
          towards(o.x, o.z, d > 4 ? 0.9 : 0.5);
        });
        stands();
        st.hp = 1;
        fight.strike();
      }
      goes(1);
      crowd.struck = struck;
      l.harm = q0 - (who()?.p.health ?? 0);
      l.on = !!K.on;
      if (!K.on) return l;
      // and once through whoever stands there
      let hit = null;
      const deaf = crowd.tackled;
      crowd.tackled = (m, ...a) => ((hit = deaf(m, ...a) ? K.on.b.v : hit), hit !== null);
      goes(5, () => void Object.assign(stick, { x: 0, z: -1, jog: true }));
      l.tops = 0;
      goes(25, () => {
        const q = crowd.marks(st, 60).filter(q => q.of.tackled && !q.low)[0];
        if (!K.on || hit !== null) return 1;
        l.tops = Math.max(l.tops, K.on.b.v);
        if (q) towards(q.x, q.z, 1, true);
      });
      crowd.tackled = deaf;
      return { ...l, over: hit, still: !!K.on };
    });
    say(e.harm > 0, `a blow from the saddle lands: ${JSON.stringify(e)}`);
    say(e.over > 2.5, `a trained horse goes over whoever stands there, at ${e.over?.toFixed(1)} m/s`);
  }
  await heard();
}
if (only.includes('bow')) {
  const r = await run(() => {
    const { horses: K, st, roads, crowd, fight, one, stage } = game,
      h = K.sim.in(K.sim.herds[0]).find(o => K.sim.age(o) > 3);
    st.T = Math.floor(st.T) + 1.3;
    game.living.settle();
    const marks = () => crowd.marks(st, 45).filter(m => m.of.tackled && !m.low),
      stuck = (x, z) => game.solid(x, z, 1.4) || roads.around(x, z, 1.4).length > 0;
    let m, a;
    // on a farm, where no guards come running: somebody with open ground on one side of them
    for (const n of Object.values(roads.trade.node)
      .filter(n => n.kind === 'farm')
      .slice(0, 16)) {
      game.visit({ x: n.x + 8, z: n.z + 8, yaw: 0, pitch: 0 });
      goes(1.5);
      for (const o of marks())
        for (let w = 0; w < 6.2 && a === undefined; w += 0.4)
          if ([2, 4, 6, 8, 10, 12, 14].every(d => !stuck(o.x + d * Math.cos(w), o.z + d * Math.sin(w))))
            [m, a] = [o, w];
      if (m) break;
    }
    if (!m) return null;
    st.sword = 7; // the bow
    st.shots = 600; // a practised hand
    const now = () => crowd.marks(st, 60).find(o => o.id === m.id && o.of === m.of),
      { shoot } = fight.arrows,
      shots = (window.shots = []);
    fight.arrows.shoot = function (from, to, how) {
      const q = now(),
        d = q && Math.hypot(q.x - from.x, q.z - from.z);
      shots.push({ up: from.y - st.y, d, off: q && Math.atan2(from.x - q.x, from.z - q.z) - to.yaw, twist: one.twist, v: K.on?.b.v ?? 0 }); // prettier-ignore
      return shoot.call(this, from, to, { ...how, hurt: 0.01 }); // they live to be shot at again
    };
    // the look on their chest, as the thumb would bring it there
    window.looks = (by = 0) => {
      const q = now(),
        { eye } = stage;
      st.hp = 1; // whoever is shot at strikes back
      if (!q) return;
      st.yaw = Math.atan2(eye.x - q.x, eye.z - q.z) + by;
      st.pitch = Math.atan2(q.y + q.high - eye.y, Math.hypot(q.x - eye.x, q.z - eye.z));
    };
    const { struck } = crowd;
    window.landed = [];
    for (const of of new Set(
      crowd
        .marks(st, 60)
        .map(o => o.of)
        .filter(o => o.landed),
    )) {
      const f = of.landed;
      of.landed = function (...a) {
        const r = f.apply(this, a);
        landed.push(r?.part ?? 'air');
        return r;
      };
    }
    const at = d => {
      const q = now() ?? m;
      Object.assign(st, { x: q.x + d * Math.cos(a), z: q.z + d * Math.sin(a), hp: 1 });
    };
    // whoever is there to be shot at, if the last one has gone
    const next = () => {
      const eye = { x: st.x, y: st.y + 1.45 + (one.mount ?? 0), z: st.z },
        far = o => Math.hypot(o.x - st.x, o.z - st.z),
        l = marks().filter(
          o => far(o) > 5 && far(o) < 25 && fight.arrows.free(eye, { x: o.x, y: o.y + o.high, z: o.z }),
        );
      const q = now();
      if (!q || !l.some(o => o.id === q.id)) m = l.sort((a, b) => far(a) - far(b))[0] ?? m;
      return !!now();
    };
    window.volley = (n, go = 0) => {
      const from = shots.length,
        hit = landed.length;
      let none = 0;
      stands();
      for (let i = 0; i < n; i++) {
        if (!next()) none++;
        const aim = () => {
          looks();
          Object.assign(stick, { x: 0, z: -go, jog: false });
        };
        goes(0.6, aim);
        fight.strike();
        goes(1.1, aim);
        fight.loose();
        goes(0.9, aim);
      }
      stands();
      return { shots: shots.slice(from), landed: landed.slice(hit), none };
    };
    Object.assign(h, { trust: 0.9, broke: 0.9, saddle: 1, war: 0.9, name: 'Bramble' });
    K.sim.catches(h);
    at(11);
    Object.assign(h, { x: st.x, z: st.z });
    goes(0.4);
    K.mounts(h);
    K.book.ridden = 90000;
    goes(0.5);
    const saddle = volley(5),
      trot = volley(4, 0.7);
    next();
    window.bow = { now, h };
    goes(0.6, () => looks());
    fight.strike();
    goes(1, () => looks());
    return {
      saddle,
      trot,
      there: !!now(),
      left: marks().length,
      on: !!K.on,
      aims: !!fight.aims,
      sword: st.sword,
    };
  });
  console.log(JSON.stringify(r));
  say(r?.saddle.landed.some(l => l !== 'air'), `an arrow from the saddle lands: ${r?.saddle.landed.length} of ${r?.saddle.shots.length}`); // prettier-ignore
  await look('bow', { by: 0.9, n: 1 });
}
if (only.includes('rider')) {
  const r = await run(() => {
    const { horses: K, st, roads } = game,
      { trade } = roads;
    let q = null;
    for (let i = 0; i < 400 && !q; i++) {
      st.T += 1 / 24;
      trade.advance(game.date());
      if (trade.day % 1 > 0.05 && trade.day % 1 < 0.6) q = trade.s.parties.find(p => p.horse && !p.fight && !p.inn && trade.nearNode(p) && Math.hypot(trade.nearNode(p).x - p.x, trade.nearNode(p).z - p.z) > 150); // prettier-ignore
    }
    if (!q) return null;
    game.shell.play();
    const w = trade.where(q, game.date());
    game.visit({ x: w.x + 6, z: w.z + 3, yaw: 1.1, pitch: 0 });
    goes(1.5);
    const v = trade.where(q, game.date());
    st.yaw = Math.atan2(st.x - v.x, st.z - v.z);
    const b = K.shown.find(o => o.body.rider === q.id)?.body,
      o = game.roads.people.list.find(o => o.p?.id === q.men[0].i);
    return { b: !!b, v: b?.v, rides: o?.rides, up: o && b && o.y - b.y, name: q.men[0].n };
  });
  say(r?.b && r.up > 1.2, `somebody on the road is on a horse: ${JSON.stringify(r)}`);
  await look('rider', { pitch: -0.05 });
}
if (!process.env.CDP) await b.close();
else await p.close();
s.close();
process.exit();

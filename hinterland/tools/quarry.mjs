// Can a deer be run down on foot? node hinterland/tools/quarry.mjs [names]   LOOK=folder keeps pictures.
// Somebody with a spear runs at a herd, follows the tracks and nothing else, and it is measured how that ends; then the same by somebody who gives it time to rest.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const { LOOK } = process.env,
  only = process.argv.slice(2),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 900, height: 560 } })).newPage();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
  console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
  if (!ok) process.exitCode = 1;
};
p.on('pageerror', e => say(false, e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
  // Where deer live, in the wood.
  window.homes = [];
  window.find = n => {
    const { land } = game.woods.beasts;
    for (let i = -14; i < 14 && homes.length < n; i++)
      for (let j = 4; j < 22 && homes.length < n; j += 3) {
        const o = land.home(i, j);
        if (o) homes.push({ ...o, yaw: 0 });
      }
  };
  window.legs = { x: 0, z: 0 };
  // The traveller by a herd, with a spear in hand.
  window.herd = (seed, place) => {
    const { st, woods, quarry } = game,
      { beasts } = woods;
    quarry.clear();
    beasts.herds.clear();
    beasts.pack = null;
    beasts.packIn = 1e9;
    beasts.ci = NaN;
    game.deer(place);
    st.arms = [4];
    st.sword = 4;
    let n = (seed * 7919) % 2147483647;
    Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  };
  // Runs at what can be seen within 60 m, and otherwise from track to track, a few seconds behind when the trail has to be found. Straight lines only.
  window.chase = (most, slack = 1, sight = 60) => {
    const { st, woods, quarry: Q, body } = game,
      { beasts } = woods,
      log = [];
    let t = 0,
      find = 0,
      last = null,
      hits = 0,
      slow = 0,
      aside = 0,
      was = [0, 0],
      m = 0,
      nearest = 1e9;
    for (; t < most; t += 1 / 15) {
      let q = null;
      for (const h of beasts.herds.values())
        for (const d of h.list) {
          const e = Math.hypot(d.x - st.x, d.z - st.z) * (d.id === Q.after ? 0.6 : 1);
          if (!d.hid && e < (d.lie > 0.5 ? 12 : sight) && (!q || e < q.e)) q = { d, e };
        }
      let to = q?.d;
      nearest = Math.min(nearest, q?.e ?? 1e9);
      if (!to) {
        const r = Q.trail.read(st.x, st.z, 9, beasts.time, Q.after);
        if (r && find <= 0) {
          if (Q.after !== r.id || !last) find = slack * (1.5 + 3 * Math.random());
          Q.after = r.id;
          last = Q.trail.ahead(r.mark, 14).at(-1) ?? null;
          if (!last) find = slack * 4;
        }
        to = last;
      } else if (Q.after === null || q.d.breath.heat > (Q.deer(Q.after)?.breath.heat ?? 0) + 0.1)
        Q.after = q.d.id;
      find -= 1 / 15;
      const go = to && (q || find <= 0);
      if (go) {
        // round the trees, as anybody would
        st.yaw = Math.atan2(st.x - to.x, st.z - to.z);
        let turn = 0;
        for (const o of beasts.land.trunks(st.x - Math.sin(st.yaw) * 2.5, st.z - Math.cos(st.yaw) * 2.5, 3)) {
          const a = Math.atan2(st.x - o.x, st.z - o.z) - st.yaw,
            w = a - 6.2831853 * Math.round(a / 6.2831853);
          if (Math.abs(w) < 1.1) turn -= Math.sign(w || 1) * (1.1 - Math.abs(w));
        }
        st.yaw += Math.max(-1.2, Math.min(1.2, turn));
        // caught between two of them: off to one side for a moment
        slow = Math.hypot(st.x - was[0], st.z - was[1]) < 0.1 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 12) [slow, aside] = [0, 14];
        if (aside-- > 0) st.yaw += 1.9;
        was = [st.x, st.z];
      }
      const a = [st.x, st.z];
      legs = go ? { x: 0, z: -1, jog: true } : { x: 0, z: 0 };
      game.update(1 / 15);
      m += Math.hypot(st.x - a[0], st.z - a[1]);
      if (Math.floor(t) % 20 === 0 && log.at(-1)?.t !== Math.floor(t))
        log.push({
          t: Math.floor(t),
          d: q ? +q.e.toFixed(0) : null,
          tired: +(Q.state?.tired ?? 0).toFixed(2),
          legs: +Q.legs.toFixed(2),
        });
      if (q && Math.hypot(q.d.x - st.x, q.d.z - st.z) < 3) {
        hits++;
        if (beasts.struck(st, st.yaw, 3.5, 0.4)?.fall)
          return { got: true, secs: Math.round(t), metres: Math.round(m), hits, role: q.d.role, log };
      }
    }
    return { got: false, secs: Math.round(t), metres: Math.round(m), nearest: +nearest.toFixed(1), log };
  };
});
await p.goto(`${s.url}/hinterland/`);
await p.waitForFunction(() => window.game?.quarry && !document.getElementById('go').disabled, null, {
  timeout: 120000,
});
await p.evaluate(() => {
  game.shell.playing = true;
  document.getElementById('title').hidden = true;
  game.shell.hands.want = () => ({ ...legs });
});
const look = async name => {
  if (!LOOK) return;
  await p.evaluate(() => {
    game.update(0.001);
    game.draw(true);
    game.draw(true);
  });
  await p.screenshot({
    path: path.join(LOOK, `${name.replaceAll(' ', '-')}.jpg`),
    type: 'jpeg',
    quality: 88,
  });
};
const part = async (name, f, arg) => {
  if (only.length && !only.some(o => name.includes(o))) return;
  const r = await p.evaluate(f, arg);
  await look(name);
  const { ok, ...rest } = r;
  say(ok, `${name} ${JSON.stringify(rest)}`);
};
await part('followed', () => {
  const l = [];
  find(6);
  for (let i = 1; i <= homes.length; i++) {
    herd(i, homes[i - 1]);
    l.push(chase(420));
  }
  return {
    ok: l.filter(r => r.got).length >= 2,
    got: l.filter(r => r.got).length,
    l: l.map(({ log, ...r }) => r),
    log: l[0].log,
  };
});
await part('given rest', () => {
  // half a minute at every stretch of the trail: it never tires
  if (!homes.length) find(6);
  const l = [1, 2, 4].map(i => (herd(i, homes[i - 1]), chase(240, 14, 30)));
  return {
    ok: l.filter(r => r.got && r.role !== 'calf').length < 2,
    l: l.map(({ log, ...r }) => ({ ...r, tired: log.at(-1).tired })),
  };
});
await part('a net', () => {
  // hung by the traveller across the way of a herd, who then goes round behind it and runs at it
  if (!homes.length) find(6);
  const { st, woods, drives, quarry: Q } = game,
    { beasts } = woods,
    l = [];
  let why = null;
  for (let i = 0; i < homes.length; i++) {
    herd(i + 1, homes[i]);
    const h = [...beasts.herds.values()].sort((a, b) => a.near - b.near)[0],
      lead = h.list.find(b => !b.hid);
    let o = null;
    for (let a = 0; a < 6.2 && !o; a += 0.4) {
      Object.assign(st, { x: lead.x - Math.sin(a) * 34, z: lead.z - Math.cos(a) * 34, yaw: a });
      const p = drives.plan();
      why = p.why;
      if (!why) o = p.act();
    }
    if (!o) continue;
    o.done = 1;
    for (const h of beasts.herds.values()) h.mood = 'graze';
    game.visit({ x: lead.x + Math.sin(o.yaw) * 42, z: lead.z + Math.cos(o.yaw) * 42, yaw: o.yaw, pitch: 0 });
    let held = 0;
    beasts.onHeld = () => held++;
    legs = { x: 0, z: -1, jog: true };
    const all = [...h.list];
    for (let t = 0; t < 22 && !held; t += 1 / 15) {
      const b = all[0];
      st.yaw = Math.atan2(st.x - b.x, st.z - b.z);
      game.update(1 / 15);
    }
    legs = { x: 0, z: 0 };
    Object.assign(st, { x: o.x, z: o.z });
    game.update(1 / 15);
    const roll = drives.hands(st)[0];
    l.push({ held, hung: beasts.nets.length, roll: roll?.label });
    roll?.act();
  }
  beasts.onHeld = null;
  return { ok: l.length > 2 && l.some(r => r.held) && l.every(r => r.roll), l, why };
});
await part('tracks', () => {
  if (!homes.length) find(6);
  herd(2, homes[1]);
  const { st, quarry: Q } = game;
  chase(60);
  // back to where the trail can be seen, looking along it
  const l = Q.trail.marks.filter(m => m.id === Q.after),
    m = l[Math.floor(l.length * 0.5)];
  legs = { x: 0, z: 0 };
  game.visit({ x: m.x + Math.sin(m.yaw) * 1.5, z: m.z + Math.cos(m.yaw) * 1.5, yaw: m.yaw, pitch: -0.5 });
  Q.wait = 0;
  game.update(1 / 15);
  const label = Q.hands(st)[0]?.label;
  Q.read();
  Q.wait = 0;
  for (let i = 0; i < 6; i++) game.update(1 / 15);
  return {
    ok: label === 'Read the tracks',
    label,
    marks: l.length,
    drawn: Q.small.n,
    says: document.getElementById('hint')?.textContent,
  };
});
await b.close();
s.close();

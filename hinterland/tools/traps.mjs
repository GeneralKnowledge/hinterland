// Do traps and whittling work from beginning to end? node hinterland/tools/traps.mjs [names]   LOOK=folder keeps pictures.
// Whittles, sets a snare and comes back in the morning, sets a fish trap, builds a weir, follows a hunter and a fisherman round theirs, robs one, and saves.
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
  window.run = n => {
    for (let i = 0; i < n; i++) game.update(1 / 30);
    game.tend(0.5, true);
  };
  window.hand = like => game.traps.hands(game.st).find(h => like.test(h.label));
  window.stand = (x, z, yaw, pitch = -0.4) => {
    game.visit({ x, z, yaw, pitch });
    run(2);
    game.tend(0.5, true);
    run(12);
  };
  // so many days later, without living through every minute
  window.later = d => {
    game.st.T += d;
    run(3);
    game.tend(0.5, true);
    run(12);
  };
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
const look = async name => {
    if (!LOOK) return;
    await p.evaluate(() => {
      game.update(0.001);
      game.draw(true);
      game.draw(true);
    });
    await p.screenshot({ path: path.join(LOOK, name + '.jpg'), type: 'jpeg', quality: 88 });
  },
  part = async (name, f) => {
    if (only.length && !only.some(o => name.includes(o))) return;
    try {
      const { ok, ...rest } = await p.evaluate(f);
      say(ok, `${name} ${JSON.stringify(rest)}`);
    } catch (e) {
      say(false, `${name}: ${e.message}`);
    }
    await look(name.replace(/\W+/g, '-'));
  };

await p.evaluate(async () => {
  const g = game,
    { loneNear } = await import('./js/lone.js');
  window.huts = loneNear(-600, 3000, 5200);
  g.shell.play();
  g.weather.next = 1e9;
  g.quality.auto = false;
  g.set({ T: Math.floor(g.st.T) + 0.2 });
  Object.assign(g.st.kit, { snare: 1, creel: 1 });
});
await part('whittling', () => {
  const g = game;
  g.st.kit = {};
  const o = huts.find(o => o.kind === 'hunt');
  stand(o.x - Math.sin(o.yaw) * 9, o.z - Math.cos(o.yaw) * 9, o.yaw);
  g.st.bag.wood = 12;
  for (const k of ['snare', 'creel', 'horse']) {
    g.traps.make(k);
    run(300);
  }
  // walking off leaves it unfinished, and the wood is not gone
  const had = g.st.bag.wood;
  g.traps.make('bird');
  run(30);
  const { want } = g.shell.hands;
  g.shell.hands.want = () => ({ x: 0, z: -1, jog: false });
  run(30);
  g.shell.hands.want = want;
  return { ok: g.st.kit.snare === 2 && g.st.kit.creel === 1 && g.st.kit.horse === 1 && !g.st.kit.bird && had === 8 && g.st.bag.wood === 8 && !g.traps.carve.on && g.st.sword === 2, kit: g.st.kit, wood: g.st.bag.wood }; // prettier-ignore
});
await part('a snare', () => {
  const g = game,
    { st, traps } = g;
  let set = null;
  for (let i = 0; i < 4000 && !set; i++) {
    const x = -4500 + ((i * 97.3) % 5000),
      z = 2700 + ((i * 61.7) % 4000);
    if ((traps.warren(x, z)?.near ?? 0) < 0.6 || g.water(x, z) > g.sample(x, z) - 0.3) continue;
    stand(x, z, 0);
    set = hand(/^Set a snare/);
  }
  if (!set) return { ok: false, why: 'nowhere to set one' };
  set.act();
  run(20);
  const o = g.roads.works.near.find(o => o.kind === 'snare' && o.by === 'you');
  if (!o) return { ok: false, why: 'it does not stand' };
  const food = st.bag.food,
    seen = [];
  let days = 0;
  while (o.stage !== 'caught' && days < 14) {
    if (o.stage !== 'set') hand(/again$/).act();
    later(0.5);
    days += 0.5;
    seen.push(o.stage);
  }
  hand(/^Take the rabbit$/)?.act();
  run(5);
  return { ok: st.bag.food === food + 2 && o.stage === 'set', seen, label: hand(/snare/)?.label };
});
await part('a fish trap', () => {
  const g = game,
    { st, traps } = g,
    o = huts.find(o => o.id === 'fish lake 0'),
    c = Math.cos(o.yaw),
    n = Math.sin(o.yaw);
  let set;
  for (let v = 3; v < 14 && !set; v += 0.5) {
    stand(o.x + 9 * c - v * n, o.z - 9 * n - v * c, o.yaw);
    set = hand(/^Set the fish trap/);
  }
  if (!set) return { ok: false, why: 'nowhere to set it' };
  set.act();
  run(20);
  const t = g.roads.works.near.find(o => o.kind === 'creel' && o.by === 'you'),
    food = g.angling.fishes();
  // some days nothing goes in, and some nights an otter is there first
  for (let d = 0; d < 12 && !Object.keys(t.got ?? {}).length; d++) {
    if (t.stage === 'robbed') hand(/again$/)?.act();
    later(1);
  }
  if (!hand(/^Lift/))
    return {
      ok: false,
      t: { ...t },
      now: g.date(),
      d: Math.hypot(t.x - st.x, t.z - st.z),
      hands: traps.hands(st).map(h => h.label),
    };
  const got = { ...t.got };
  hand(/^Lift/).act();
  run(5);
  return {
    ok: Object.keys(got).length > 0 && g.angling.fishes() > food,
    got,
    food: g.angling.fishes() - food,
    near: traps.pool(t.x, t.z)?.key,
  };
});
await part('a weir', async () => {
  const g = game,
    { brook } = await import('weald/js/shire.js').catch(() => import('../weald/js/shire.js'));
  let q = null;
  for (let i = 0; i < 4000 && !q; i++) {
    const b = brook(-3000 + ((i * 97.3) % 5000), 2700 + ((i * 61.7) % 5000));
    if (!(b.d < 30)) continue;
    const { x, z } = b;
    Object.assign(g.st, { x, z: z + 2.5, yaw: 0 });
    g.one.yaw = 0;
    if (!g.traps.plan().why) q = { x, z };
  }
  if (!q) return { ok: false, why: 'no brook will have one' };
  stand(q.x, q.z + 2.5, 0);
  const w = g.traps.plan().act();
  run(20);
  g.st.bag.wood = 5;
  for (let i = 0; i < 5; i++) {
    g.craft
      .hands(g.st, 0)
      .find(h => /weir/.test(h.label))
      .act();
    run(20);
  }
  for (let i = 0; i < 8 && w.stage !== 'caught'; i++) {
    hand(/again$/)?.act();
    later(0.5);
  }
  return {
    ok: w.done === 1 && Object.keys(w.got).length > 0,
    done: w.done,
    stage: w.stage,
    seen: w.seen,
    now: g.date(),
    pool: g.traps.pool(w.x, w.z),
    got: w.got,
    wide: w.long,
  };
});
await part('theirs', () => {
  const g = game,
    { traps, st } = g,
    out = { ok: true, huts: 0, traps: 0, caught: 0, missed: 0 };
  for (const o of huts.filter(o => ['hunt', 'fish'].includes(o.kind)).slice(0, 9)) {
    stand(o.x - Math.sin(o.yaw) * 7, o.z - Math.cos(o.yaw) * 7, o.yaw);
    const e = g.edge.lone.get(o.id),
      date = Math.floor(g.date()) + 1;
    out.huts++;
    // whoever it is really does kneel beside each of them when it is said that they do
    for (const [k, t] of traps.round(e, date).entries()) {
      const at = g.edge.loners.where(e, 0, date + t.at + 0.002);
      if (!at || Math.hypot(at.x - t.x, at.z - t.z) > 1.7) out.missed++;
      out.traps++;
      if (traps.stands(e, k, date + t.at - 0.01).stage === 'caught') out.caught++;
    }
    const { got } = traps.haul(e, date + 0.6);
    for (const q in got) if (!(got[q] > 0)) out.ok = false;
  }
  out.ok &&= out.traps >= 8 && out.caught > 0 && !out.missed;
  // take what is in one, and be spoken of
  let done = null;
  const h0 = huts.find(o => o.kind === 'hunt');
  stand(h0.x - Math.sin(h0.yaw) * 7, h0.z - Math.cos(h0.yaw) * 7, h0.yaw);
  for (const e of g.edge.lone.values())
    for (const [k, t] of traps.line(e).entries())
      for (let d = 0; d < 6 && !done; d++) {
        const day = Math.floor(g.date()) + d + (e.o.kind === 'fish' ? 0.4 : 0.9);
        if (t.kind === 'creel' || traps.stands(e, k, day).stage !== 'caught') continue;
        st.T += day - g.date();
        stand(t.x + 1.2, t.z, 0);
        const food = st.bag.food;
        const h = hand(/somebody's/);
        if (!h) {
          out.lost = [
            t.id,
            day,
            g.date(),
            Math.hypot(st.x - t.x, st.z - t.z),
            g.roads.works.near.filter(q => q.of).map(q => [q.id, q.stage]),
          ];
          continue;
        }
        h.act();
        run(3);
        done = { food: st.bag.food - food, again: !!hand(/somebody's/) };
        st.T = Math.floor(st.T) + 1.4;
        run(3);
        done.says = traps.says({ seat: e.o.id + '/0', id: 3 }, 0);
      }
  out.robbed = done;
  out.ok &&= done?.food === 2 && !done.again && /my snare/.test(done.says);
  return out;
});
await part('saving', () => {
  const g = game,
    was = JSON.stringify([g.st.kit, g.st.book.game, Object.values(g.ledger.s.made).filter(o => o.stage)]),
    s = JSON.parse(JSON.stringify(g.shell.state()));
  g.afresh(9);
  const empty = !Object.keys(g.st.kit).length;
  g.recall(s);
  run(3);
  return {
    ok:
      empty &&
      was === JSON.stringify([g.st.kit, g.st.book.game, Object.values(g.ledger.s.made).filter(o => o.stage)]),
    bytes: was.length,
  };
});
await b.close();
s.close();

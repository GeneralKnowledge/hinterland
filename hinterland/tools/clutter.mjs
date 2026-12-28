// How much lies about, and what becomes of it: node hinterland/tools/clutter.mjs [count] [visit] [heaps]
// count: broken carts after six years in three worlds, and man-made things beside the roads today, in two years and in six, against the same
// places if nobody ever came for any of it, and how many of them stay for good. visit: somebody comes for a cart and for something by the road, and carries it home; it can be
// broken up instead, but not while a story needs it. heaps: every village and hamlet has its rubbish heap, on free ground. LOOK=folder keeps pictures.
import path from 'node:path';
import fs from 'node:fs';
import '../tests/hooks.mjs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  want = k => !only.length || only.includes(k),
  { LOOK } = process.env,
  say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  };
if (want('count')) {
  const { Trade } = await import('base/trade.js'),
    { Ledger } = await import('base/ledger.js'),
    { YEAR } = await import('base/world.js'),
    { net } = await import('../js/roads.js'),
    { Wrecks } = await import('../js/wrecks.js');
  for (const seed of [1, 2, 3]) {
    const t = new Trade(net(), new Ledger(), seed),
      w = new Wrecks(t.ledger, t);
    let most = 0;
    t.onOver = (f, won, lost) =>
      lost.kind === 'cart' && (w.leave(f.x, f.z), (most = Math.max(most, w.all.length)));
    t.advance(6 * YEAR);
    const { lost } = t.s.tally;
    const stay = w.all.filter(o => o.stays).length;
    say(w.all.length - stay < 8 && stay > 12 && most < 70, `world ${seed}, after six years: ${lost} carts robbed; ${stay} have grown into the place, ${w.all.length - stay} still wait for somebody, never more than ${most} in all`); // prettier-ignore
  }
}
if (want('visit') || want('heaps') || want('count')) {
  if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
  const s = await serve(path.resolve(import.meta.dirname, '../..')),
    b = await browser(),
    p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  p.on('pageerror', e => say(false, e.stack));
  await p.addInitScript(() => {
    window.BASE_TEST = true;
  });
  await p.goto(s.url + 'hinterland/index.html');
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
  await p.evaluate(async () => {
    const g = game;
    document.getElementById('title').hidden = true;
    Object.assign(window, await import('./js/salvage.js'), await import('./js/steading.js'), { passing: (await import('../base/things.js')).passing, sortOf: (await import('../base/salvage.js')).sortOf }); // prettier-ignore
    window.run = n => {
      for (let i = 0; i < n; i++) g.update(0.05);
    };
    // Stand at (x, z), looking at (X, Z), on day T of this game.
    window.stand = (x, z, X, Z, T = g.st.T, pitch = -0.1) => {
      g.set({ x, z, yaw: Math.atan2(x - X, z - Z), pitch, T, first: true });
      g.shell.play();
      g.weather.next = 1e9;
      g.st.hp = 1;
      run(3);
      g.tend(0, true);
      run(2);
    };
    window.free = (x, z, d) => {
      // from where nothing is in the way
      for (let i = 0; i < 24; i++) {
        const X = x + Math.sin(i * 1.3) * d,
          Z = z + Math.cos(i * 1.3) * d;
        if (g.sample(X, Z) > g.water(X, Z) + 0.1 && Math.abs(g.sample(X, Z) - g.sample(x, z)) < 0.7 && !g.solid(X, Z, 1.5) && !g.grove.around((X + x) / 2, (Z + z) / 2, d * 0.62).length) return [X, Z]; // prettier-ignore
      }
      return [x + d, z];
    };
  });
  const shot = async name => {
    if (!LOOK) return;
    await p.evaluate(() => {
      game.eye.x = game.st.x;
      game.eye.z = game.st.z;
      game.shell.play();
      document.querySelectorAll('.panel, #pause').forEach(e => (e.hidden = true));
      game.update(0.001);
      game.draw(true);
    });
    await p.screenshot({ path: path.join(LOOK, name + '.png') });
  };
  if (want('count'))
    for (const r of await p.evaluate(() => {
      const g = game,
        t = g.edge.things,
        { trade } = g.roads,
        now = g.date(),
        { of } = passing,
        spots = {};
      for (const [i, w] of trade.ways.entries())
        for (let m = 60; m < w.d.at(-1); m += 240) {
          const { x, z } = trade.on(i, m),
            home = dwelling(x, z).d,
            use = traffic(x, z),
            k = home < 350 ? 'near houses' : use > 0.7 ? 'busy road' : 'quiet road';
          (spots[k] ??= []).length < 14 && spots[k].push([x, z]);
        }
      const count = (l, day) => {
        passing.day = () => day;
        t.cells.clear();
        const all = l.flatMap(([x, z]) => t.near(x, z, 60).filter(o => o.turn === -1 || sortOf(o.kind.split(' ')[0]))), // prettier-ignore
          part = v => +(v.length / l.length).toFixed(1);
        return { all: part(all), stay: part(all.filter(o => o.turn === -1)), ids: all.filter(o => o.turn === -1).map(o => o.id).join() }; // prettier-ignore
      };
      const out = Object.entries(spots).map(([k, l]) => {
        passing.of = null;
        const before = count(l, now).all;
        passing.of = of;
        return { k, n: l.length, before, after: [0, 192, 576].map(d => count(l, now + d)) };
      });
      passing.day = () => g.date();
      t.cells.clear();
      return out;
    }))
      say(r.after.every(a => a.all < 0.95 * r.before && a.stay > 0.25 * r.before && a.ids === r.after[0].ids), `${r.k}: ${r.before} things within 60 m before, now ${r.after[0].all}, in two years ${r.after[1].all}, in six ${r.after[2].all}; ${r.after[2].stay} of them are the same ones all along (${r.n} places)`); // prettier-ignore
  if (want('visit')) {
    // a cart left by the road near a village in the forest
    const v = await p.evaluate(() => {
      const g = game,
        { trade, wrecks } = g.roads,
        n = trade.set.nodes.find(n => n.kind === 'town' && n.land === 'wood');
      let best = null;
      for (let i = 0; i < trade.ways.length; i++)
        for (let m = 20; m < trade.ways[i].d.at(-1); m += 12) {
          const { x, z } = trade.on(i, m),
            d = Math.abs(Math.hypot(x - n.x, z - n.z) - 210) + 9 * g.grove.around(x, z, 9).length;
          if (!best || d < best.d) best = { x, z, d };
        }
      const o = (window.o = wrecks.leave(best.x + 3.4, best.z + 2, { from: n.id })),
        q = (delete o.stays, (window.q = wrecks.plan(o))),
        [x, z] = free(o.x, o.z, 7.5);
      window.at = [x, z];
      stand(x, z, o.x, o.z);
      return {
        day: o.day,
        picked: q.picked,
        ends: q.ends,
        how: q.how,
        era: g.st.era,
        home: dwelling(o.x, o.z).d,
      };
    });
    say(v.how === 'taken', `a cart ${v.home.toFixed(0)} m from a house: picked over after ${(v.picked - v.day).toFixed(1)} days, gone after ${(v.ends - v.day).toFixed(1)}`); // prettier-ignore
    await shot('cart-1-fresh');
    const when = async (day, name) => {
      const r = await p.evaluate(
        ([day]) => {
          const g = game;
          stand(...at, o.x, o.z, day - g.st.era);
          g.roads.tend(9, true);
          run(6);
          const w = g.roads.people.list.filter(q => q.p.keeps === 'salvage').map(q => ({ d: Math.hypot(q.x - o.x, q.z - o.z), act: q.act, says: g.roads.keeper(q, 1) })); // prettier-ignore
          return { stage: o.stage, w, loads: g.salvage.loads.filter(l => l.o.visible).length, there: !!g.ledger.s.made[o.id] }; // prettier-ignore
        },
        [day],
      );
      await shot(name);
      return r;
    };
    const s2 = 1 / 2100;
    let r = await when(v.picked - 60 * s2, 'cart-2-at-work');
    say(
      r.w.some(w => w.act === 'chop-wood' && w.d < 3) && !r.stage,
      `somebody is taking it apart: “${r.w[0]?.says}”`,
    );
    r = await when(v.picked + 9 * s2, 'cart-3-carried-home');
    say(r.w.some(w => !w.act && w.d > 4) && r.loads && r.stage === 1, `and goes home with the boards, ${r.w[0]?.d.toFixed(0)} m off`); // prettier-ignore
    r = await when((v.picked + v.ends) / 2, 'cart-4-picked-over');
    say(r.stage === 1, 'what is left lies there until somebody comes again');
    r = await when(v.ends + 200 * s2, 'cart-5-gone');
    say(r.stage === 3, 'and then nothing does');
    const w = await p.evaluate(() => {
      const g = game;
      g.st.T = Math.ceil(g.date()) + 1.2 - g.st.era;
      g.roads.advance();
      const gone = !g.ledger.s.made[o.id],
        had = g.ledger.deeds({ kind: 'salvaged' }, 1)[0];
      // the traveller is quicker with the next one, unless a story needs it
      const c = g.roads.wrecks.leave(g.st.x + 1, g.st.z, {});
      delete c.stays;
      g.roads.tend(9, true);
      const hand = () => g.salvage.hands(g.st).find(h => h.label.startsWith('Break')),
        { list } = g.errands,
        story = { t: { over: 0 }, wreck: () => c };
      list.push(story);
      const kept = !hand();
      list.splice(list.indexOf(story), 1);
      const before = g.st.bag.wood;
      hand()?.act();
      return { gone, had, kept, wood: g.st.bag.wood - before, left: !!g.ledger.s.made[c.id] };
    });
    say(w.gone && w.had?.by, `the book says who fetched it: ${w.had?.by}`);
    say(w.kept && w.wood === 4 && !w.left, `the traveller can break one up for ${w.wood} of wood, but not one a story needs`); // prettier-ignore
    // something by the road
    const l = await p.evaluate(() => {
      const g = game,
        { trade } = g.roads,
        now = g.date();
      let best = null;
      for (let i = 0; i < trade.ways.length; i++)
        for (let m = 40; m < trade.ways[i].d.at(-1); m += 90) {
          const { x, z } = trade.on(i, m);
          if (Math.hypot(x - g.st.x, z - g.st.z) > 2500) continue;
          for (const o of g.edge.things.near(x, z, 45)) if (o.ends && /^(spill|heap|planks|wheel)/.test(o.kind) && (!best || o.ends < best.ends) && o.ends > now + 0.2) best = o; // prettier-ignore
        }
      if (!best) return null;
      const [x, z] = free(best.x, best.z, 7);
      stand(x, z, best.x, best.z, best.ends - g.st.era - 50 / 2100);
      run(6);
      const w = g.roads.people.list.filter(q => q.p.keeps === 'salvage' && Math.hypot(q.x - best.x, q.z - best.z) < 3); // prettier-ignore
      window.thing = best;
      return { kind: best.kind, n: w.length, days: best.ends - now };
    });
    await shot('thing-1-at-work');
    say(l?.n, `somebody comes for the ${l?.kind} by the road, ${l?.days.toFixed(1)} days from now`);
    const gone = await p.evaluate(() => {
      const g = game;
      g.st.T = thing.ends - g.st.era + 4 / 2100;
      run(8);
      return !g.edge.things.near(thing.x, thing.z, 1).some(o => o.id === thing.id);
    });
    await shot('thing-2-taken');
    say(gone, 'and takes it along while one looks on');
  }
  if (want('heaps')) {
    const r = await p.evaluate(() => {
      const g = game,
        bad = [],
        seen = new Set();
      let n = 0,
        ms = 0;
      for (const o of [...sites, ...g.roads.trade.set.nodes.filter(n => n.kind === 'town')]) {
        stand(o.x + 6, o.z + 6, o.x, o.z);
        const t = performance.now();
        g.edge.middens.tend(g.eye, 99);
        ms = Math.max(ms, performance.now() - t);
        for (const [id, at] of g.edge.middens.shown) {
          if (seen.has(id)) continue;
          seen.add(id);
          n++;
          if (g.lands.some(q => g.here(q) && q !== g.edge && q.around(at.x, at.z, 0.4).some(e => Math.hypot(e.d.x - at.x, e.d.z - at.z) < 1.5))) bad.push(id); // prettier-ignore
        }
      }
      return { n, bad, ms };
    }).catch(e => ({ n: 0, bad: [e.message] })); // prettier-ignore
    say(r.n > 20 && !r.bad.length, `${r.n} rubbish heaps${r.bad.length ? `, in the way: ${r.bad.join(', ')}` : ', none in anybody’s way'}`); // prettier-ignore
    for (const [k, name] of [
      ['wood:', 'heap-village'],
      [':farm', 'heap-hamlet'],
    ]) {
      await p.evaluate(k => {
        const g = game,
          o = [...sites, ...g.roads.trade.set.nodes].find(n => n.id.includes(k) && (k === ':farm' || n.kind === 'town'));
        stand(o.x + 6, o.z + 6, o.x, o.z, Math.floor(g.st.T) + 0.25);
        const [, at] = [...g.edge.middens.shown].sort((a, b) => Math.hypot(a[1].x - o.x, a[1].z - o.z) - Math.hypot(b[1].x - o.x, b[1].z - o.z))[0]; // prettier-ignore
        stand(...free(at.x, at.z, 4.5), at.x, at.z, undefined, -0.28);
      }, k); // prettier-ignore
      await shot(name);
    }
  }
  await b.close();
  s.close();
}

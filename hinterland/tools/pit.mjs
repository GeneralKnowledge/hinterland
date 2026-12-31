// The fighting pit of a city: node hinterland/tools/pit.mjs [look] [walk] [evening] [fight] [five] [kinds] [beasts] [cost] [shove] [city=1]: looks at it from the street and from inside, goes in and up as somebody would,
// watches a bout to its end, and says what the crowd costs. LOOK=folder keeps pictures, BIG=1 makes them twice as sharp, VIEWS=name,... only those. GREAT=1: a great night.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2).filter(a => !a.includes('=')),
  city = +(process.argv.find(a => a.startsWith('city='))?.slice(5) ?? 0),
  { LOOK, BIG, VIEWS, GREAT, SPORT } = process.env,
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
await p.evaluate(
  ([city, great]) => {
    document.getElementById('title').hidden = true;
    game.shell.play();
    game.weather.next = 1e9;
    window.pit = game.cities[city].pit;
    window.GREAT = great;
    // nobody has to be moved whom nobody sees
    window.unseen = f => {
      const { crowd } = pit,
        { show } = crowd;
      crowd.show = () => {};
      try {
        return f();
      } finally {
        crowd.show = show;
      }
    };
    window.run = (n, dt = 1 / 30) => {
      for (let i = 0; i < n; i++) game.update(dt);
    };
    window.hour = T => {
      game.st.T = Math.floor(game.st.T) + T;
      game.living.advance(game.date());
    };
    window.stop = (i, T) => {
      hour(T);
      game.visit(pit.stops()[i][1]());
      hour(T);
      run(30);
    };
    // the eye alone, somewhere in there: a camera that belongs to nobody
    window.from = (x, y, z, X, Y, Z, fov = 60) => {
      const a = game.vale.rooms.now.at;
      Object.assign(game.st, {
        x: a.x + x,
        y: a.y + y - 1.6,
        z: a.z + z,
        yaw: Math.atan2(x - X, z - Z),
        pitch: Math.atan2(Y - y, Math.hypot(X - x, Z - z)),
        first: true,
      });
      game.view(true);
      game.stage.cam.fov = fov;
      game.stage.cam.updateProjectionMatrix();
    };
  },
  [city, !!GREAT],
);
const shot = async name => {
  if (!LOOK) return;
  await p.evaluate(() => {
    game.update(0.001);
    game.draw(true);
  });
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
const list = only.length ? only : ['look', 'walk', 'fight', 'cost'];
say(await p.evaluate(() => pit.stops().length > 0), 'there is one');
if (list.includes('look')) {
  if (!VIEWS || VIEWS.includes('street')) for (const T of [0.35, 0.62]) (await p.evaluate(T => stop(0, T), T), await shot(`street ${T}`)); // prettier-ignore
  await p.evaluate(() => {
    stop(GREAT ? 2 : 1, 0.6);
    hour(0.6);
    // on to the middle of the first bout
    unseen(() => {
      for (let i = 0; i < 900 && !(pit.now.bout?.stage === 'boxes' && !(pit.now.behind > 0)); i++) pit.inside(0.1); // prettier-ignore
    });
    for (let i = 0; i < 90; i++) pit.inside(1 / 15);
    run(2);
  });
  console.log(
    await p.evaluate(() =>
      JSON.stringify({
        list: pit.list.length,
        stage: pit.now.bout?.stage,
        heat: pit.now.heat,
        calls: game.stage.renderer?.info?.render,
      }),
    ),
  );
  for (const [n, ...v] of [
    ['door', 0, 1.7, 1.2, 0, 1.2, 8.3, 70],
    ['ring', 3.4, 1.75, 4.5, -0.4, 0.3, 8.6, 62],
    ['near', 1.2, 1.0, 5.6, 0, 0.35, 8.8, 55],
    ['mid', -5.3, 4.7, 3.2, 1, -0.3, 9, 70],
    ['top', 5.2, 7.5, 13.2, -0.8, 1.2, 7.4, 72],
    ['up', 0.4, 1.4, 4.3, 0, 5.2, 12, 85],
    ['across', 5.4, 4.6, 8.4, -5.4, 3.9, 8.8, 34],
    ['along', 5.0, 4.5, 3.6, 5.5, 3.9, 9, 60],
    ['wall', 0.3, 0.7, 6.4, -1.6, 0.2, 10.6, 60],
    ['bar', -1, 1.7, 11, 3.5, 1.2, 14.6, 70],
  ]) {
    if (VIEWS && !VIEWS.includes(n)) continue;
    await p.evaluate(v => (from(...v), run(2), from(...v)), v);
    await shot(n);
  }
}
// the moment somebody is thrown back in, on a great night
if (list.includes('shove')) {
  for (let n = 0; n < 3; n++) {
    const r = await p.evaluate(n => {
      if (!n) stop(2, 0.6);
      const { ring } = pit.now.V,
        t = () => game.stage.U.uTime.value;
      let e = null;
      for (let i = 0; i < 4000 && !e; i++) {
        run(1);
        e = pit.now.bout?.stage === 'boxes' && pit.now.seats.find(e => e.shoved > t() - 0.3);
      }
      if (!e) return 'nobody was';
      run(3 + n * 3);
      const [x, , z] = ring,
        a = Math.atan2(e.q.x - x, e.q.z - z) + 1.25;
      from(
        x + 2.2 * Math.sin(a),
        1.0,
        z + 2.2 * Math.cos(a),
        e.q.x * 0.8 + x * 0.2,
        0.25,
        e.q.z * 0.8 + z * 0.2,
        62,
      );
      return `${pit.now.seats.filter(e => e.shoved > t() - 1).length} hands`;
    }, n);
    console.log(r);
    await shot(`shove ${n}`);
  }
}
if (list.includes('walk')) {
  const r = await p.evaluate(() => {
    const { st } = game,
      out = [],
      ok = (v, what) => out.push([!!v, what]),
      go = (x, z, secs = 6) => {
        for (let i = 0; i < secs * 30; i++) {
          const down = !!game.vale.rooms.now,
            [X, Z] = down ? [game.vale.rooms.now.at.x + x, game.vale.rooms.now.at.z + z] : pit.world(x, z),
            a = X - st.x,
            b = Z - st.z,
            l = Math.hypot(a, b);
          if (l < 0.15) return 0;
          st.yaw = Math.atan2(-a, -b);
          game.walk(1 / 30, { x: 0, z: -Math.min(1, l * 2), jog: false });
          pit.update(1 / 30);
          if (!!game.vale.rooms.now !== down) return 0;
        }
        const h = game.vale.rooms.now?.at,
          [X, Z] = h ? [h.x + x, h.z + z] : pit.world(x, z);
        return Math.hypot(X - st.x, Z - st.z);
      },
      hand = l => {
        const o = [];
        game.vale.rooms.now ? o.push(...pit.within(st)) : pit.hands(st, o);
        return o.find(h => h.label.startsWith(l));
      };
    if (GREAT) stop(2, 0.6);
    stop(0, 0.6);
    pit.bribed = null;
    pit.rules.s.you.known = 0;
    go(0, -9.4);
    go(0, -4);
    ok(!game.vale.rooms.now, 'nobody gets in without a word or a pass');
    pit.rules.s.you.known = 0.6;
    go(0, -9.4);
    go(0, -4);
    ok(game.vale.rooms.now?.club === pit, 'and in, once somebody knows them');
    run(3);
    const { V } = pit.now;
    go(0, 1.6);
    ok(pit.list.length > 60, `${pit.list.length} people there`);
    const [up] = V.spots.up;
    // round the crowd, under the balcony, to the foot of the stairs
    const m = Math.sign(up[0][0]);
    const l = [go(m * 6.2, 1.9)];
    for (const [x, , z] of up) l.push(go(x, z));
    ok(
      l.every(v => v < 0.3),
      `up the stairs: ${l.map(v => v.toFixed(2))}, ${(st.y - game.vale.rooms.now.at.y).toFixed(2)} m`,
    );
    ok(st.y - game.vale.rooms.now.at.y > 2.8, 'on the first balcony');
    // a whole bout
    let secs = 0;
    const seen = new Set();
    hour(0.6);
    unseen(() => {
      while (secs < 700 && !pit.now?.done) {
        pit.inside(0.1);
        secs += 0.1;
        if (pit.now.bout) seen.add(pit.now.bout.stage);
      }
    });
    const n = pit.rules.s.night.bouts.find(b => b.won !== undefined);
    ok(
      pit.now.done && n,
      `a bout to its end after ${secs.toFixed(0)} s: ${JSON.stringify(n && { won: n.won, how: n.how, round: n.round })}, ${[...seen]}`,
    );
    const told = n && pit.rules.foretold(n);
    ok(told?.won === n?.won, 'it ends as it would have ended unseen');
    return out;
  });
  for (const [ok, what] of r) say(ok, what);
}
if (list.includes('evening')) {
  // both bouts of an evening with the clock going on, and then one that is not over before midnight
  const r = await p.evaluate(() => {
    const { st } = game,
      { rules } = pit,
      out = [],
      ok = (v, what) => out.push([!!v, what]),
      goes = until => {
        for (let n = 0; n < 16000 && !until(); n++) {
          st.T += 0.1 / 1800;
          if (n % 100 === 0) game.living.advance(game.date());
          pit.inside(0.1);
        }
      },
      at = () => (((game.date() % 1) + 1) % 1).toFixed(3);
    stop(GREAT ? 2 : 1, 0.51); // before the first one begins
    const N = rules.s.night;
    unseen(() => {
      for (const b of N.bouts) {
        goes(() => pit.now.bout && pit.now.b === b);
        const begins = at(),
          first = pit.now.bout?.t;
        goes(() => pit.now.done);
        ok(b.won !== undefined && first < 7, `bout ${b.k + 1}: from ${begins} (${first?.toFixed(0)} s into it) to ${at()}, ${pit.now.seats.length} people there`); // prettier-ignore
      }
    });
    st.T += 1;
    stop(GREAT ? 2 : 1, 0.51);
    const M = rules.s.night,
      b = M.bouts[0];
    unseen(() => {
      goes(() => pit.now.bout && pit.now.b === b);
      hour(0.99);
      goes(() => pit.now.done);
      const day = Math.floor(game.date());
      ok(day === M.day + 1 && b.won === pit.now.bout.over.won, `past midnight, to ${at()} of the next day: ${JSON.stringify({ won: b.won, how: b.how })}, ${pit.now.seats.length} people there`); // prettier-ignore
      goes(() => !pit.now.bout);
      game.living.advance(game.date());
      for (let i = 0; i < 300 && rules.s.night === M; i++)
        goes(() => (st.T += 0.0001) && Math.random() < 0.01);
      const l = rules.s.log.filter(e => e.day === M.day);
      ok(rules.s.night.day === day && l.length === M.bouts.length, `then the next night is made; ${l.length} of ${M.bouts.length} bouts in the book`); // prettier-ignore
    });
    return out;
  });
  for (const [ok, what] of r) say(ok, what);
}
for (const mode of ['fight', 'five']) {
  if (!list.includes(mode)) continue;
  // whoever plays signs on, climbs in, and boxes to the end: the stick and three buttons. five: against five, with a club in the belt and somebody with a knife at the rail
  const begin = await p.evaluate(five => {
    const { st } = game;
    pit.rules.s.you.known = 1;
    stop(GREAT ? 2 : 1, 0.6);
    st.hp = 1;
    st.bag.coin = 40;
    if (five) {
      Object.assign(pit.rules.s, { great: Math.floor(game.date()) + 6, grudge: null });
      const { house } = pit.rules.s;
      house.coin += 60; // of nobody's: only here
      if (!pit.rules.dares()) return 'nobody wants to see it';
      st.T += 1;
      stop(1, 0.51);
    }
    const b = five ? pit.rules.s.night.bouts.find(b => b.run) : pit.rules.signs();
    if (!b) return 'no place';
    if (five) window.with = [pit.rules.hides(b, 'club'), pit.rules.pays(b, 12, st.bag)];
    hour(b.at + 0.002);
    unseen(() => {
      for (let i = 0; i < 6000 && !pit.now.asked; i++) pit.inside(0.1);
    });
    if (!pit.now.asked) return 'nobody calls';
    const [x, y, z] = pit.now.V.spots.gate[1],
      { at } = game.vale.rooms.now;
    Object.assign(st, { x: at.x + x, y: at.y + y, z: at.z + z, first: true });
    const h = pit.within(st).find(h => h.label.startsWith('Climb'));
    if (!h) return 'no gate: ' + pit.within(st).map(h => h.label);
    h.act();
    pit.inside(0.1);
    window.plays = (secs, dt = 0.05) => {
      for (let t = 0; t < secs && pit.boxing && !pit.now.done; t += dt) {
        const M = pit.you.man,
          O = M.other;
        const far = Math.hypot(M.x - O.x, M.z - O.z);
        game.walk(dt, { x: 0.2, z: far > 0.95 ? -0.8 : 0.1, jog: false });
        if (O.punch && !O.punch.seen && ((O.punch.seen = true), Math.random() < 0.6)) pit.guard(true);
        else if (Math.random() < 0.3) pit.guard(false);
        if (!pit.you.does.guard && far < 1 && Math.random() < 2.2 * dt) Math.random() < 0.15 ? pit.push() : pit.strike(); // prettier-ignore
        if (Math.random() < 0.03 * dt)
          pit
            .within(game.st)
            .find(h => h.label.startsWith('Out with'))
            ?.act();
        pit.inside(dt);
      }
    };
    unseen(() => plays(12));
    return pit.boxing;
  }, mode === 'five');
  say(begin === true, `in the ring: ${begin}`);
  for (let i = 0; i < 3 && begin === true; i++) {
    await p.evaluate(() => {
      unseen(() => {
        for (let i = 0; i < 40 && pit.now.bout?.stage !== 'boxes'; i++) plays(1, 0.1);
      });
      plays(3.3);
      run(2);
    });
    await shot(`${mode} ${i}`);
  }
  const end = await p.evaluate(() => {
    const M = pit.you?.man,
      B = pit.now.bout,
      t = B.t;
    unseen(() => {
      for (let i = 0; i < 1600 && !pit.now.done; i++) plays(1, 0.1);
    });
    const { over } = B,
      was = pit.you?.over;
    for (let i = 0; i < 200 && pit.now.done; i++) pit.inside(0.1);
    run(3);
    return { over, was, free: !pit.boxing && !pit.you, first: game.st.first, hp: game.st.hp, due: pit.rules.s.you.due, count: M?.count, other: M?.other.count, back: pit.within(game.st).map(h => h.label) }; // prettier-ignore
  });
  say(end.over && end.free, JSON.stringify(end));
}
if (list.includes('kinds')) {
  // what is seen for a change: two against two, one against two, sticks, two women, somebody from the other city; each is put on tonight's bill
  for (const kind of ['two', 'odd', 'clubs', 'women', 'guest']) {
    const r = await p.evaluate(kind => {
      const { rules: P } = pit,
        { s } = P,
        day = Math.floor(game.date()) + 1;
      Object.assign(s, { great: day + 6, grudge: null, asked: null });
      game.st.T += 1;
      stop(1, 0.48);
      if (s.night?.day !== day) return { no: 'night', day, has: s.night?.day };
      let ids = s.men.filter(m => P.fit(m, day) && !m.she).map(m => m.id);
      const b = s.night.bouts[0];
      s.night.bouts.length = 1;
      for (const k of ['run', 'with', 'throws', 'hides', 'knife', 'kind']) delete b[k];
      if (kind === 'women') {
        ids = [];
        for (let i = 0; i < 4000 && ids.length < 2; i++) {
          const p = P.trade.residents.any(P.node, i / 4000);
          if (p && !p.post && P.women(p.id) && !ids.includes(p.id)) ids.push(p.id);
        }
        for (const id of ids) P.man(id) ?? P.takes(id, 'coin', 0);
      }
      if (kind === 'guest')
        for (const c of game.cities) {
          const o = c.places.works?.pit;
          if (!o || o === P) continue;
          const m = o.s.men[0];
          s.men.push({ ...m, guest: true, from: o.node, owes: 0 });
          ids[1] = m.id;
          b.guest = o.node;
        }
      [b.a, b.b] = ids;
      if (kind === 'two') b.with = [ids[2], ids[3]];
      if (kind === 'odd') b.with = [null, ids[2]];
      if (kind !== 'guest') b.kind = kind;
      stop(1, b.at + 0.003);
      unseen(() => {
        for (let i = 0; i < 3000 && !(pit.now.bout?.stage === 'boxes' && !(pit.now.behind > 0)); i++)
          pit.inside(0.1);
      });
      for (let i = 0; i < 70; i++) pit.inside(1 / 15);
      window.kinds = b;
      const [x, , z] = pit.now.V.ring;
      from(x + 2.6, 1.75, z - 2.9, x, 0.75, z, 52);
      run(2);
      from(x + 2.6, 1.75, z - 2.9, x, 0.75, z, 52);
      return {
        men: pit.now.bout?.men.map((m, i) => `${pit.now.ids[i]} ${m.mode} ${m.o.style}`),
        ids: [b.a, b.b, b.with],
      };
    }, kind);
    say(r.men?.length === (kind === 'two' ? 4 : kind === 'odd' ? 3 : 2), kind + ' ' + JSON.stringify(r));
    await shot('kind ' + kind);
    if (!r.men) continue;
    const over = await p.evaluate(() => {
      const now = pit.now.bout;
      unseen(() => {
        for (let i = 0; i < 16000 && !pit.now.done; i++) pit.inside(0.1);
        for (let i = 0; i < 100 && pit.now.done; i++) pit.inside(0.1);
      });
      return { over: now?.over, won: kinds.won };
    });
    say(over.won !== undefined, JSON.stringify(over));
  }
}
if (list.includes('beasts')) {
  // the first bout is over, and two dogs or two cocks are let go: from their beginning to their end, by the clock as it would be
  for (const kind of SPORT ? [SPORT] : ['cocks', 'dogs']) {
    const r = await p.evaluate(kind => {
      const { rules: P } = pit,
        { s } = P;
      Object.assign(s, { great: Math.floor(game.date()) + 9, grudge: null, asked: null });
      for (let i = 0; i < 25; i++) {
        game.st.T += 1;
        stop(1, 0.48);
        if (s.night?.sport?.kind === kind && s.night.bouts.length > 1) break;
      }
      const b = s.night?.sport;
      if (b?.kind !== kind) return { no: 'none in 25 evenings' };
      stop(1, 0.5);
      P.step();
      P.settle(s.night.bouts[0]);
      stop(1, b.at + 0.003);
      window.beasts = b;
      for (let i = 0; i < 40 && !pit.now.sport; i++) pit.inside(0.1);
      return {
        on: !!pit.now.sport,
        bets: b.bets.length,
        price: b.price,
        who: [b.a, b.b].map(P.beasts.called, P.beasts),
      };
    }, kind);
    say(r.on && r.bets > 0, `${kind} ${JSON.stringify(r)}`);
    if (!r.on) continue;
    for (const [i, act] of (kind === 'cocks'
      ? ['stands', 'faces', 'flies', 'holds', 'flies', 'crows']
      : ['strains', 'rears', 'holds', 'pins', 'stiff', 'wins']
    ).entries()) {
      const at = await p.evaluate(
        ([kind, act, i]) => {
          const { sport } = pit.now;
          if (!sport) return 'over';
          unseen(() => {
            for (let k = 0; k < (act === 'crows' || act === 'wins' ? 5000 : 1500) && pit.now.sport && !sport.f.men.some(m => m.act === act); k++) ((game.stage.U.uTime.value += 0.04), pit.inside(0.04)); // prettier-ignore
          });
          run(act === 'flies' ? 7 : 16); // by the game's own clock, or a pose begins anew when that comes back
          const [x, y, z] = pit.now.V.ring,
            [a, b] = sport.f.men,
            [cx, cz] = [(a.x + b.x) / 2, (a.z + b.z) / 2],
            l = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2,
            far = i === 0 ? 0 : kind === 'dogs' ? 2.1 : 1.35;
          if (far)
            from(x + cx + Math.sin(l) * far, y + (kind === 'dogs' ? 1 : 0.75), z + cz + Math.cos(l) * far, x + cx, y + 0.35, z + cz, 50); // prettier-ignore
          else from(x + 3.1, 1.75, z - 3.6, x, y + 0.2, z, 55);
          return `${act}: ${sport.f.t.toFixed(1)} s, ${sport.f.men.map(m => m.act + ' ' + m.hp.toFixed(2)).join(', ')}`;
        },
        [kind, act, i],
      );
      console.log(at);
      if (at !== 'over') await shot(`${kind} ${i} ${act}`);
    }
    const end = await p.evaluate(() => {
      unseen(() => {
        for (let i = 0; i < 9000 && pit.now.sport; i++) pit.inside(0.05);
        stop(1, pit.rules.s.night.bouts[1].at + 0.002);
        for (let i = 0; i < 300 && !pit.now.bout; i++) pit.inside(0.1);
      });
      return { won: beasts.won, how: beasts.how, then: !!pit.now.bout };
    });
    say(end.won !== undefined && end.then, 'and the next bout after them ' + JSON.stringify(end));
  }
}
if (list.includes('cost')) {
  const r = await p.evaluate(async () => {
    stop(GREAT ? 2 : 1, 0.6);
    for (let i = 0; i < 2000 && !pit.now.bout; i++) pit.inside(0.1);
    from(3.4, 1.75, 4.5, -0.4, 0.3, 8.6, 62);
    const time = f => {
        const t = performance.now();
        for (let i = 0; i < 40; i++) f();
        return ((performance.now() - t) / 40).toFixed(2);
      },
      { info } = game.stage.renderer;
    run(3);
    info.reset?.();
    game.draw(true);
    return {
      bodies: pit.list.length,
      triangles: info.render.triangles,
      calls: info.render.calls,
      inside: time(() => pit.inside(1 / 60)),
      update: time(() => game.update(1 / 60)),
    };
  });
  console.log(JSON.stringify(r));
}
await b.close();
s.close();

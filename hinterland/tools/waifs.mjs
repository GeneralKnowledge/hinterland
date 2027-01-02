// The children of the streets and an evening in the tavern of a great city, as somebody meets them: node hinterland/tools/waifs.mjs [street] [purse] [pay] [pub]
// street: one child of each sort is found where it is, spoken to, paid. purse: one takes a purse and is run after; they lie down in the evening. pub: a slate, a trick, somebody who sits down
// beside one, something to sell. pay: one of them is paid to listen, and some days later has something to tell. LOOK=folder keeps pictures; CITY=1: Hartholm.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  { LOOK, SIZE = '844x390', CITY = '0' } = process.env,
  [width, height] = SIZE.split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const BY = ['beg', 'shine', 'horses', 'rags', 'tumble'],
  say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  },
  p = await (await b.newContext({ viewport: { width, height } })).newPage(),
  look = async name =>
    LOOK &&
    (await p.evaluate(
      () => (document.querySelector('.leaf:not([hidden])') || game.shell.play(), game.draw(false)),
    ),
    await p.screenshot({ path: path.join(LOOK, name + '.png') }));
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
  window.run = (n, dt = 1 / 30) => {
    for (let i = 0; i < n; i++) game.update(dt);
  };
  // To [x, z] of the world, looking at [u, v], when the city's day is u gone.
  window.go = ([x, z], [tx, tz], u) => {
    const { st } = game;
    if (u !== undefined) {
      let T = Math.floor(st.T) - 1 + u - (C.now - st.T - Math.floor(C.now - st.T));
      while (T <= st.T) T++;
      st.T = T;
    }
    game.living.settle();
    game.living.advance(game.date());
    game.set({ x, z, yaw: Math.atan2(x - tx, z - tz), pitch: -0.1 });
    while (!C.built) C.tend(0, true);
    game.shell.play();
    game.weather.next = 1e9;
    st.hp = 1;
    game.tend(0, true);
    run(40);
  };
  window.press = words => {
    const b = [...document.querySelectorAll('.leaf:not([hidden]) button')].find(b =>
      b.textContent.includes(words),
    );
    b?.click();
    return !!b;
  };
  window.reads = () =>
    document.querySelector('.leaf:not([hidden])')?.innerText.replace(/\s*\n\s*/g, ' | ') ?? '';
}, CITY);
if (!only.length || only.some(k => k !== 'pub')) {
  const kids = await p.evaluate(() => {
    go([C.at.x, C.at.z], [C.at.x + 9, C.at.z], 0.22);
    const T = C.thousand,
      A = T.astray,
      l = [...T.houses.of.keys()].filter(q => T.place(q) >= 0 && T.small(T.place(q)) && T.houses.age(q) > 8 && T.houses.age(q) < 13 && !A.is(q)).slice(0, 10); // prettier-ignore
    l.forEach((q, i) => A.puts([q], ['bread', 'ran', 'road', 'full'][i % 4], null));
    // today's work is given out anew
    for (const s of C.hours.sorts) s.day = null;
    C.hours.of.clear();
    run(60);
    return A.all.map(q => [T.place(q), A.does(q), T.houses.person(q).name]);
  });
  console.log(JSON.stringify(kids));
  say(kids.length >= 10, `${kids.length} of them out there`);
  if (only.length && !only.includes('street')) BY.length = 0;
  for (const by of BY) {
    const r = await p.evaluate(by => {
      const i = C.thousand.astray.all
        .map(q => C.thousand.place(q))
        .find(i => i >= 0 && C.thousand.astray.at(i) === by);
      if (i === undefined) return null;
      const m = C.folk[i],
        o = {};
      for (let n = 0; n < 9; n++) ((C.hours.left = 9), C.hours.at(m, C.now, o));
      go([o.x + 1.2, o.z + 1.1], [o.x, o.z]);
      run(20);
      const q = C.people.list.find(k => k.p === m.p);
      if (q) go([q.x + 1.2, q.z + 1.1], [q.x, q.z]);
      // somebody who is on their way has gone on meanwhile: one step after them
      const now = C.people.list.find(k => k.p === m.p);
      if (now && Math.hypot(now.x - game.st.x, now.z - game.st.z) > 1.8)
        game.set({ x: now.x + 1, z: now.z + 1 });
      const h = game.waifs.hands(game.st),
        was = game.st.bag.coin;
      game.st.bag.coin = 20;
      return { name: m.p.name, seen: !!q, act: o.act, hands: h.map(h => h.label), was };
    }, by);
    if (!r) continue;
    await look(`1-${by}`);
    say(r.seen && r.hands.length > 0, `${by}: ${JSON.stringify(r)}`);
    if (!r.hands.length) continue;
    const t = await p.evaluate(() => {
      const c = game.st.bag.coin;
      game.waifs
        .hands(game.st)
        .sort((a, b) => a.d - b.d)[0]
        .act();
      const one = reads();
      press('1 coin') || press('Give a coin');
      const two = reads();
      press('Ask where they sleep');
      return [one, two, reads(), c - game.st.bag.coin];
    });
    await look(`2-${by}-page`);
    say(t[3] === 1 && !/undefined|NaN|null/.test(t.join()), t.join('\n      '));
    await p.evaluate(() => press('Close'));
  }
  // one of them is paid to listen
  if (!only.length || only.includes('pay')) {
    const t = await p.evaluate(() => {
      const A = C.thousand.astray,
        E = C.thousand.ears,
        open = () => {
          for (const q of A.all) {
            const m = C.folk[C.thousand.place(q)],
              o = {};
            if (!m) continue;
            for (let n = 0; n < 9; n++) ((C.hours.left = 9), C.hours.at(m, C.now, o));
            go([o.x + 1.2, o.z + 1.1], [o.x, o.z]);
            const k = C.people.list.find(k => k.p === m.p);
            if (k) go([k.x + 1.2, k.z + 1.1], [k.x, k.z]);
            const h = game.waifs.hands(game.st).sort((a, b) => a.d - b.d)[0];
            if (!h) continue;
            h.act();
            return game.waifs.at.who;
          }
        },
        pages = [];
      game.st.bag.coin = 120;
      open();
      const say = () => pages.push(reads());
      say();
      press('Ask what they could do');
      say();
      for (const q of A.all) E.gave(q, 4);
      press('Something else');
      press('Ask what they could do');
      say();
      press('Ask them to listen');
      say();
      press('alone, a week');
      say();
      press('Close');
      for (const q of A.all) E.hires(q, game.st.bag);
      for (let d = 0; d < 7; d++) {
        game.st.T += 1;
        game.living.advance(game.date());
      }
      open();
      say();
      press('found out');
      say();
      return { pages, mine: E.mine().length, coin: game.st.bag.coin };
    });
    await look('5-told');
    say(t.mine > 1 && !/undefined|NaN|null/.test(t.pages.join()), `${t.mine} in pay, ${t.coin} left\n      ${t.pages.join('\n      ')}`); // prettier-ignore
    await p.evaluate(() => press('Close'));
  }
  if (!only.length || only.includes('purse')) {
    // a hand in one's purse
    const run = await p.evaluate(() => {
      const A = C.thousand.astray,
        lifts = A.lifts.bind(A);
      Math.random = () => 0;
      A.lifts = (p, bag) => ({ ...lifts(p, bag), felt: true });
      game.waifs.kept.last = -99;
      game.st.bag.coin = 30;
      for (const q of A.all) {
        const i = C.thousand.place(q),
          m = C.folk[i],
          w = {};
        if (!m) continue;
        C.trade.lives.feels = () => 0;
        for (let n = 0; n < 9; n++) ((C.hours.left = 9), C.hours.at(m, C.now, w));
        go([w.x + 1, w.z + 1], [w.x, w.z]);
        const k = C.people.list.find(k => k.p === m.p);
        if (!k) continue;
        if (!game.waifs.runs) go([k.x + 1, k.z + 1], [k.x, k.z]);
        window.run(50);
        const R = game.waifs.runs;
        if (!R) continue;
        const at = () => C.people.list.find(k => k.p === R.m.p),
          a = [at().x, at().z];
        window.run(60);
        const o = at();
        const far = Math.hypot(o.x - a[0], o.z - a[1]);
        game.set({ x: o.x + 1, z: o.z + 0.6 });
        game.update(0.001);
        const h = game.waifs.hands(game.st).sort((a, b) => a.d - b.d)[0];
        h?.act();
        return { n: R.n, coin: game.st.bag.coin, far, label: h?.label, page: reads() };
      }
      return null;
    });
    await look('3-caught');
    say(run && run.far > 2 && /Hold on/.test(run.label), JSON.stringify(run));
    const end = await p.evaluate(
      () => (press('Ask why'), press('Take it back'), [reads(), game.st.bag.coin]),
    );
    say(end[1] === 30, end.join(' '));
    await p.evaluate(() => press('Close'));
    // and at night
    const night = await p.evaluate(() => {
      const m = C.folk[C.thousand.place(C.thousand.astray.all[0])],
        w = C.hours.windows(m, Math.floor(C.now))[0].door,
        [u, v] = w.look;
      go([C.at.x + w.x + 3.4 * (w.x - u), C.at.z + w.z + 3.4 * (w.z - v)], [C.at.x + w.x, C.at.z + w.z], 0.8);
      game.set({ pitch: -0.35 });
      window.run(60);
      return C.people.list.filter(k => C.thousand.astray.at(k.p.id - 1)).map(k => [k.p.name, k.act ?? k.now, Math.hypot(k.x - game.st.x, k.z - game.st.z).toFixed(1)]); // prettier-ignore
    });
    await look('4-night');
    say(night.length > 0, `asleep: ${JSON.stringify(night)}`);
  }
}
if (!only.length || only.includes('pub')) {
  const t = await p.evaluate(() => {
    const P = C.places.of.tavern,
      W = C.places.works,
      q = P.plan.spots.hearth[0];
    let N;
    // the first evening on which there is something of everything
    for (let d = 0; d < 60; d++) {
      go([P.d?.x ?? C.at.x + P.x, P.d?.z ?? C.at.z + P.z], [C.at.x, C.at.z], 0.6);
      N = C.places.works.tavern.s.night;
      if (N?.trick?.by != null && d > 1) break;
    }
    const at = C.places.world(P, q.x, q.z),
      to = C.places.world(P, P.plan.spots.brawl[0].x, P.plan.spots.brawl[0].z);
    game.set({ x: at[0], z: at[1], yaw: Math.atan2(at[0] - to[0], at[1] - to[1]), pitch: -0.05 });
    run(60);
    game.st.bag.coin = 12;
    const l = [];
    C.places.fight = null; // one from an evening before this, which nobody has had the time to end
    C.places.hands(game.st, l);
    // somebody without a coin and not shy, and something to sell, whether that is so tonight or not
    const K = W.tavern.cadgers,
      i = N.who.find(i => i !== N.trick?.by && K.nature(i).cheek > 0.5);
    if (i !== undefined) W.tavern.s.folk[i].coin = 0;
    N.sells = { ...K.sellers(N.day)[0], one: 'a carved spoon', coin: 1, at: 0.5 };
    return { near: C.places.near?.kind, at, st: [game.st.x, game.st.y, game.st.z], y: C.places.near?.d.y, trick: N.trick, sells: N.sells, now: C.now % 1, hands: l.map(h => h.label) }; // prettier-ignore
  });
  await look('5-pub');
  console.log(JSON.stringify(t));
  say(
    t.hands.some(h => /^(Watch|Look round)/.test(h)),
    t.hands.join(),
  );
  const pages = await p.evaluate(() => {
    const out = [];
    game.inn.counter(C.places);
    out.push(reads());
    game.st.bag.coin = 0;
    press('A beer, 1 coin');
    game.inn.counter(C.places);
    press('on the slate');
    out.push(reads());
    game.st.bag.coin = 12;
    game.inn.counter(C.places);
    press('Pay what is on the slate');
    out.push(reads());
    press('Look round the room');
    out.push(reads());
    for (const w of ['Take the bet', 'a beer, 1 coin', 'Ask how it is done', 'Stand them a beer', 'Ask whose it was', 'Buy it']) if (press(w)) out.push(`${w}: ${reads()}`); // prettier-ignore
    return out;
  });
  // a stolen comb goes back to whoever it was taken from
  const back = await p.evaluate(() => {
    press('Close');
    const { trade } = C,
      k = C.people.list.find(k => k.p.id <= 1000 && !k.dead),
      id = C.mind(k.p);
    trade.kept.add({
      what: 'comb',
      of: { id, name: k.p.name, node: C.name },
      to: { id: 'meridian:601', name: 'Somebody', node: C.name },
      how: 'taken',
    });
    const o = trade.kept.all.at(-1);
    trade.kept.goes(o.id, { id: 'you', name: 'you', node: C.name }, 'sold');
    const had = game.waifs
      .holds()
      .map(l => l.text ?? l.head)
      .join(' ');
    game.set({ x: k.x + 0.8, z: k.z + 0.8 });
    const h = game.waifs.hands(game.st).sort((a, b) => a.d - b.d)[0];
    h?.act();
    return [had, h?.label, trade.kept.now(o)[0] === id];
  });
  say(back[2], back.join(' | '));
  for (const s of pages) say(!/undefined|NaN|null/.test(s), s);
  await look('6-room');
}
await b.close();
s.close?.();
process.exit();

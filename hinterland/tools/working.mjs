// Do the lives that are lived by some work hold together in the game itself? node hinterland/tools/working.mjs [farmer] ...    LOOK=folder keeps pictures.
// farmer: a strip is worked, corn is loaded, sold and bought, the chest is used, a night is slept, and the farm goes to somebody else; then an empty house is taken over.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  { LOOK } = process.env,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const T0 = Date.now(),
  say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what} (${Math.round((Date.now() - T0) / 1000)} s)`);
    if (!ok) process.exitCode = 1;
  },
  p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
p.on('pageerror', e => say(false, e.stack || String(e)));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
await p.evaluate(() => {
  document.getElementById('title').hidden = true;
  Object.assign(window, {
    run: n => {
      for (let i = 0; i < n; i++) game.update(1 / 30);
    },
    me: () => game.life.now,
    hand: like => [...game.life.hands(game.st), ...game.farms.hands(game.st)].find(h => like.test(h.label)),
    go: (x, z) => {
      game.set({ x, z, yaw: 0, pitch: 0 });
      game.shell.play();
      game.weather.next = 1e9;
      game.st.hp = 1;
      run(6);
      game.tend(0, true);
      run(2);
    },
    words: () => [...document.querySelectorAll('.leaf')].find(e => !e.hidden)?.innerText ?? '',
    reply: like => {
      const find = () => [...document.querySelectorAll('.leaf button')].find(e => e.getClientRects().length && !e.closest('[hidden]') && like.test(e.textContent)); // prettier-ignore
      const chips = () => [...document.querySelectorAll('.leaf:not([hidden]) .chips button')];
      let e = find();
      for (let i = 0; !e && i < chips().length; i++) (chips()[i].click(), (e = find()));
      if (e) e.click();
      return !!e;
    },
    begin: async (file, name, seed) => {
      const K = (await import(`./js/life/${file}.js`))[name];
      await game.life.begin(K, { ...(seed && { seed }), long: 2 });
      const text = words();
      game.shell.play();
      game.weather.next = 1e9;
      run(20);
      return text;
    },
  });
});
// Where a page hangs: what it was doing after STUCK seconds of one step.
if (process.env.STUCK) {
  const c = await p.context().newCDPSession(p),
    at = p.evaluate.bind(p);
  await c.send('Debugger.enable');
  c.on('Debugger.paused', e => (console.log(e.params?.callFrames ?? e.callFrames.slice(0, 9).map(f => `${f.functionName} ${f.url.split('/').slice(-2).join('/')}:${f.location.lineNumber + 1}`).join('\n')), c.send('Debugger.resume'))); // prettier-ignore
  p.evaluate = async (...a) => {
    const t = setInterval(() => c.send('Debugger.pause'), 1000 * process.env.STUCK);
    try {
      console.log(`step at ${Math.round((Date.now() - T0) / 1000)} s`);
      return await at(...a);
    } finally {
      clearInterval(t);
    }
  };
}
const look = async name => {
  if (!LOOK) return;
  await p.evaluate(() => (game.update(0.001), game.draw(true)));
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
const all = {
  async farmer() {
    console.log(await p.evaluate(() => begin('farmer', 'Farmer')));
    await look('farmer-start');
    const r = await p.evaluate(async () => {
      const { turn } = await import('./js/steading.js'),
        { place } = await import('base/strips.js').catch(() => import('../base/strips.js')),
        out = {},
        f = me();
      // a day on which something has to be done
      for (let i = 0; i < 60 && !f.todo.length; i++) (game.set({ T: Math.floor(game.st.T) + 1.25 }), run(40));
      const q = f.todo[0];
      if (!q) return { none: true };
      const [u, v] = place(q.s.f, q.s.u, 0);
      go(f.o.x + q.s.f.x + u, f.o.z + q.s.f.z + v);
      out.label = hand(/your strip/)?.label;
      const before = f.h.mine.grain,
        at = game.st.T;
      for (let i = 0; i < 12; i++) {
        hand(/your strip/)?.act();
        run(150);
      }
      out.left = f.todo.filter(k => k.key === q.key && k.s.n === q.s.n && k.s.k === q.s.k).length;
      out.hours = (game.st.T - at) * 24;
      out.grain = [before, f.h.mine.grain];
      out.tools = { ...f.s.w.tools };
      return out;
    });
    console.log(r);
    say(/your strip/.test(r.label ?? ''), `something is to be done on a strip: ${r.label}`);
    say(r.left === 0, 'and it can be finished');
    await look('farmer-strip');
    const home = await p.evaluate(() => {
      const f = me();
      f.h.mine.grain += 12;
      game.farms.talk({ name: f.mate.name, at: { o: f.o, h: f.h, who: f.mate } });
      const text = words(),
        load = reply(/Load/);
      const take = reply(/Take \d+ coin out/);
      return { text, load, take, sacks: f.s.sacks, coin: game.st.bag.coin };
    });
    console.log(home.text);
    say(home.load && home.sacks > 0, `the loft gives ${home.sacks} sacks`);
    say(home.take && home.coin > 0, `and the chest some coin: ${home.coin}`);
    await look('farmer-home');
    const sold = await p.evaluate(() => {
      const f = me(),
        q = f.store(),
        had = game.st.bag.coin,
        whole = game.roads.trade.s.nodes[f.market.id].coin;
      go(q.x, q.z);
      const q2 = f.store();
      go(q2.x, q2.z);
      const h = hand(/Sell your corn/);
      h?.act();
      const text = words(),
        ok = reply(/Sell all of it/);
      return {
        text,
        ok,
        had,
        now: game.st.bag.coin,
        whole,
        left: game.roads.trade.s.nodes[f.market.id].coin,
      };
    });
    console.log(sold.text);
    say(sold.ok && sold.now > sold.had, `corn is sold: ${sold.had} to ${sold.now}`);
    say(Math.abs(sold.now - sold.had - (sold.whole - sold.left)) < 1, 'and the coin came out of the town');
    await look('farmer-store');
    const end = await p.evaluate(() => {
      const f = me(),
        [x, z] = [f.start().x, f.start().z];
      go(x, z);
      game.set({ T: Math.floor(game.st.T) + 0.8 });
      run(10);
      const sleep = hand(/sleep/)?.label;
      const notes = f.notes();
      if (!f.h)
        return {
          lost: f.s.lost,
          notes,
          seed: game.st.seed,
          day: game.st.T,
          why: game.ledger.deeds({ to: f.o.id, since: game.st.T - 60 }, 20).map(e => `${e.kind} ${e.day}`),
        };
      const line = f.h.line,
        o = f.o;
      game.farms.talk({ name: f.mate.name, at: { o, h: f.h, who: f.mate } });
      reply(/Give the farm up/);
      reply(/Yes. Go/);
      const next = game.farms.life.s.at[o.id].homes.find(h => h.line === line);
      return { sleep, notes, life: game.st.life, next: next?.folk[0].name, mine: !!next?.mine };
    });
    console.log(end);
    if (end.notes && 'lost' in end)
      return say(!!end.lost?.why && end.lost.why !== 'gone', 'the farm was lost, and for a reason');
    say(end.life === null && end.next && !end.mine, `${end.next} has the farm now`);
    const again = await p.evaluate(async () => {
      const { sites } = await import('./js/steading.js'),
        L = game.farms.life,
        o = sites.filter(o => !o.estate && L.s.at[o.id].homes.length > 1)[0],
        A = L.s.at[o.id],
        h = A.homes.at(-1);
      // a house whose people have gone
      game.roads.trade.s.nodes[o.id].folk -= h.folk.length;
      for (const p of [...h.folk]) L.goes(p.id);
      const q = o.plots[h.i];
      go(q.x, q.z - q.d);
      let w;
      for (let a = 0; a < 6.3 && !w; a += 0.5)
        (go(q.x + Math.sin(a) * (q.d / 2 + 2.5), q.z + Math.cos(a) * (q.d / 2 + 2.5)),
          (w = hand(/Look at the/)));
      w?.act();
      const text = words(),
        ok = reply(/Take it over/);
      run(30);
      return { text, ok, notes: me()?.notes(), life: game.st.life?.kind };
    });
    console.log(again);
    say(again.ok && again.life === 'farmer', 'an empty house is taken over');
  },
  async hunter() {
    console.log(await p.evaluate(() => begin('hunter', 'Hunter')));
    await look('hunter-start');
    const r = await p.evaluate(() => {
      const f = me(),
        out = { sword: game.st.sword },
        d = f.door;
      go(d.x, d.z);
      // a deer is down by the door, as if an arrow had done it
      const b = { kind: 'deer', meat: 5, size: 1 };
      game.st.bag.food += 5;
      game.skins.take(b);
      f.took(b, true);
      out.skins = game.st.bag.skins.map(s => ({ ...s }));
      out.kills = f.s.kills;
      hand(/See to the hut/)?.act();
      out.hut = words();
      out.dry = reply(/Scrape the hides/);
      out.larder = reply(/of your food in the larder/) && f.house.larder;
      return out;
    });
    console.log(r);
    say(r.skins.length === 1 && r.kills === 1, 'a deer gives meat and a hide, and is counted');
    say(r.dry && r.larder > 3, 'at the hut the hide is dried and the meat put by');
    await look('hunter-hut');
    const sold = await p.evaluate(() => {
      const f = me();
      // somebody on the road who is looking for work
      game.roads.trade.residents.leaves({
        from: 'wood:-1,1:0',
        why: 'work',
        coin: 0,
        folk: [{ name: 'Tam', sex: 0, age: 15 }],
      });
      game.set({ T: game.st.T + 3 });
      run(60);
      let q = f.store();
      go(q.x, q.z);
      q = f.store();
      go(q.x, q.z);
      const had = game.st.bag.coin;
      hand(/hides and meat|keeps the store/)?.act();
      const text = words(),
        ok = reply(/Sell the hide|Sell all \d+ hides/),
        now = game.st.bag.coin;
      hand(/keeps the store/)?.act();
      const ask = reply(/wants to learn/);
      return { text, ok, had, now, ask, said: words(), folk: f.folk };
    });
    console.log(sold);
    say(sold.ok && sold.now > sold.had, `the hide is sold: ${sold.had} to ${sold.now}`);
    say(sold.ask && sold.folk.length === 1, `${sold.folk[0]?.name} comes to learn it`);
  },
  async guard() {
    console.log(await p.evaluate(() => begin('guard', 'Guard')));
    await look('guard-start');
    const r = await p.evaluate(() => {
      const f = me(),
        out = { s: { ...f.s }, pages: [], at: [] },
        { trade } = game.roads;
      for (const what of ['gate', 'rounds', 'post', 'gate', 'rounds', 'gate']) {
        game.set({ T: Math.floor(game.st.T) + 1.1 });
        run(40);
        f.plan(f.day, what);
        f.s.duty.from = 0;
        f.s.duty.till = 1;
        for (let i = 0; i < 9 && !f.s.duty.done; i++) {
          const q = f.s.duty.at[f.s.duty.n % f.s.duty.at.length];
          out.at.push(q[2]);
          game.set({ x: q[0], z: q[1], yaw: 0, pitch: 0 });
          game.shell.play();
          game.st.hp = 1;
          run(3);
          const h = hand(/Keep watch|Look round/);
          if (!h) { out.pages.push('no hand at ' + q[2] + ' ' + game.date()); break; } // prettier-ignore
          h.act();
          const t = words();
          if (t && game.shell.sheet) (out.pages.push(t), reply(/Let them in|Call the others|You have not seen|Take the coin|Stand for both|Lend/) && out.pages.push(words().split('\n').slice(2, 5).join(' '))); // prettier-ignore
        }
        out[what] = f.s.duty.done;
      }
      out.trust = f.s.trust;
      out.men = trade.s.sides[f.side].men;
      return out;
    });
    console.log(r);
    say(r.gate && r.rounds && r.post, 'a watch is stood at a gate, on the rounds and before a door');
    say(r.pages.length > 1, `${r.pages.length} times somebody came`);
    const pay = await p.evaluate(() => {
      const f = me(),
        was = game.st.bag.coin;
      f.s.back = 5;
      go(f.home.x, f.home.z);
      hand(/armoury/)?.act();
      const text = words(),
        purse = f.N.coin;
      reply(/your pay/);
      const got = game.st.bag.coin - was;
      game.shell.play();
      f.plan(f.day, 'road');
      f.s.duty.from = 0;
      f.s.duty.till = 1;
      const men = f.S.men;
      hand(/Go out/)?.act();
      const q = f.party;
      run(40);
      return {
        text,
        got,
        took: purse - f.N.coin,
        out: men - f.S.men,
        party: q && { men: q.men.length, to: q.to },
        on: f.s.on,
        notes: f.notes(),
        marks: f.marks(),
      };
    });
    console.log(pay);
    say(
      pay.got >= 0 && pay.out > 0,
      `paid ${pay.got} out of the city's purse, and ${pay.out} go out on the road`,
    );
    await look('guard-armoury');
    const end = await p.evaluate(() => {
      const f = me(),
        told = [];
      f.s.on = null;
      for (let i = 1; i < 16 && game.st.life; i++)
        (f.daily(f.day + i), told.push(...(f.s.news ?? [])), (f.s.news = []));
      return { told, life: game.st.life?.kind ?? null, was: game.st.was, page: words() };
    });
    console.log(end);
    say(end.life === null, 'whoever never turns up is not kept');
    const again = await p.evaluate(() => {
      game.shell.play();
      game.set({ T: Math.floor(game.st.T) + 1.2 });
      const c =
        game.cities.find(c => c.name === game.st.was?.at(-1)?.city) ??
        game.cities.find(c => Math.hypot(c.at.x - game.st.x, c.at.z - game.st.z) < 400);
      run(10);
      hand(/need somebody/)?.act();
      const text = words(),
        took = reply(/Take the spear/);
      return { text, took, life: game.st.life?.kind, c: c?.name };
    });
    console.log(again);
    say(again.life === 'guard', 'asked at the armoury, and taken');
  },
  async innkeeper() {
    console.log(await p.evaluate(() => begin('innkeeper', 'Innkeeper')));
    await look('inn-start');
    const r = await p.evaluate(() => {
      const f = me(),
        out = { pages: [] },
        q = f.spots,
        { w } = f.inn,
        at = (h, x) => (game.set({ T: Math.floor(game.st.T) + h }), go(x.x, x.z));
      out.spots = Object.values(q).map(o => [o.x - f.home.x, o.z - f.home.z].map(Math.round));
      w.own.there = -1;
      at(0.2, q.counter);
      const press = like => { const h = hand(like); h?.act(); return !!h; }; // prettier-ignore
      out.opened = press(/Open up/) && w.own.there === f.day;
      w.store.grain = 2;
      const n = w.brew.length;
      go(q.pans.x, q.pans.z);
      out.brews = (press(/^Brew/), w.brew.length - n);
      w.kept = 0.5;
      go(q.rooms.x, q.rooms.z);
      out.mends = (press(/Sweep/), w.kept);
      at(0.5, q.counter);
      w.own.there = f.day;
      const was = w.store.coin;
      for (let i = 0; i < 6; i++) {
        game.shell.play();
        run(2);
        if (!press(/Serve whoever/)) { out.pages.push('no hand ' + (game.date() % 1)); break; } // prettier-ignore
        if (game.shell.sheet) (out.pages.push(words()), reply(/Write it down|Pay on the way|put outside|one on the house|in front of everybody/) && out.pages.push(words().split('\n').slice(2, 5).join(' '))); // prettier-ignore
      }
      out.sold = w.store.coin - was;
      game.shell.play();
      press(/See to the house/);
      out.page = words();
      out.dear = reply(/Make it dear/) && w.own.dear;
      out.took = reply(/Take 10 coin/);
      out.notes = f.notes();
      return out;
    });
    console.log(r);
    say(r.opened && r.brews === 1 && r.mends > 0.5, 'opened up, brewed and mended');
    say(r.sold > 0, `${r.sold} coin over the counter`);
    say(r.dear > 1, 'it costs more now');
    await look('inn-page');
    const end = await p.evaluate(() => {
      const f = me(),
        { inn } = f;
      for (let i = 1; i < 30; i++) f.daily(f.day + i);
      const news = f.s.news;
      game.shell.play();
      const said = f.gives();
      return { news, said, host: inn.w.host, own: inn.w.own, open: inn.open, life: game.st.life };
    });
    console.log(end);
    say(end.life === null && end.open && !end.own, `${end.host.name} has the inn now`);
  },
  ...Object.fromEntries([['baker', 'Baker', 0.92, 2], ['weaver', 'Weaver', 0.1, 0.5], ['smith', 'Smith', 0.1, 1], ['carpenter', 'Carpenter', 0.1, 1], ['cobbler', 'Cobbler', 0.1, 1], ['cooper', 'Cooper', 0.1, 1], ['potter', 'Potter', 0.1, 1], ['butcher', 'Butcher', 0.05, 2], ['cook', 'Cook', 0.05, 2], ['fletcher', 'Fletcher', 0.1, 1], ['mason', 'Mason', 0.1, 2], ['spinner', 'Spinner', 0.1, 1], ['mercer', 'Mercer', 0.1, 1]].map(([id, K, at, mat]) => [id, async () => {
    console.log(await p.evaluate(([id, K]) => begin(id, K), [id, K]));
    await look(id + '-start');
    const r = await p.evaluate(([at, mat]) => {
      const f = me(),
        out = { pages: [], door: [f.home.x - f.market.x, f.home.z - f.market.z].map(Math.round) };
      game.set({ T: Math.floor(game.st.T) + at });
      go(f.home.x, f.home.z);
      f.b.mat = mat;
      const was = f.b.shelf;
      let n = 0;
      for (let i = 0; i < 6; i++) { game.shell.play(); run(1); const h = hand(new RegExp(f.T.verb)); if (!h) break; h.act(); n++; } // prettier-ignore
      out.rounds = n;
      out.made = f.b.shelf - was;
      game.set({ T: Math.floor(game.st.T) + 1.25 });
      go(f.home.x, f.home.z);
      if (f.b.shelf < 1) f.b.shelf = 5;
      const till = f.b.till;
      for (let i = 0; i < 9; i++) {
        game.shell.play();
        run(1);
        const h = hand(/behind the counter/);
        if (!h) { out.pages.push('no hand at ' + (game.date() % 1)); break; } // prettier-ignore
        h.act();
        if (game.shell.sheet) (out.pages.push(words()), reply(/Write it down|will be there/) && out.pages.push(words().split('\n').slice(2, 5).join(' '))); // prettier-ignore
      }
      out.sold = f.b.till - till;
      game.shell.play();
      hand(/See to the/)?.act();
      const t = [];
      for (const c of [null, ...document.querySelectorAll('.leaf:not([hidden]) .chips button')]) (c?.click(), t.push(words()));
      out.page = t.join('\n-----\n');
      out.learns = reply(/wants to learn it/) && f.boys;
      out.notes = f.notes();
      return out;
    }, [at, mat]);
    console.log(r);
    say(r.rounds >= 2 && r.made > 0, `${r.rounds} rounds of work, ${r.made.toFixed(2)} on the shelf`);
    say(r.sold > 0, `${r.sold.toFixed(1)} coin into the till`);
    say(r.learns?.length > 0, `${r.learns?.[0]?.name} learns it`);
    await look(id + '-page');
    const end = await p.evaluate(() => {
      const f = me(),
        { i, p, name } = f.s,
        T = f.people;
      for (let d = 1; d < 25; d++) f.daily(f.day + d);
      const news = f.s.news;
      game.shell.play();
      if (game.st.life) f.gives();
      return { news, name, now: T.who(i) && T.nameOf(i), same: T.who(i) === p, shop: { ...T.s.shops[i] }, life: game.st.life, fame: f.b?.fame };
    });
    console.log(end);
    say(end.life === null && !end.same && !end.shop.b?.yours, end.now ? `${end.now} has the shop now` : 'nobody there knows enough yet: it is shut until somebody takes it');
  }])), // prettier-ignore
  // a bench that stands empty, taken by somebody who had no work, and clay from a bank
  async empty() {
    await p.evaluate(() => begin('mason', 'Mason'));
    const r = await p.evaluate(async () => {
      const f = me(),
        { city, people: T, home } = f,
        { i } = f.s,
        out = {};
      f.gives();
      game.shell.play();
      // the one that has just been left, as if nobody had wanted it
      Object.assign(T.s.shops[i], { shut: 1, was: 'Tam' });
      go(home.x, home.z);
      game.st.bag.coin = 20;
      out.label = hand(/empty shop/)?.label;
      hand(/empty shop/)?.act();
      out.text = words();
      for (let n = 0; n < 4 && !(out.took = reply(/as a potter/)); n++) reply(/Something else/);
      run(20);
      out.life = game.st.life?.kind;
      out.coin = game.st.bag.coin;
      const { water, sample } = await import('./js/map.js'),
        q = game.roads.trade.node[city.name];
      const wet = (x, z) => water(x, z) - sample(x, z) > 0.15;
      for (let r = 100; r < 2500 && !out.clay; r += 15)
        for (let a = 0; a < 6.28 && !out.clay; a += 0.1) {
          const x = q.x + r * Math.sin(a),
            z = q.z + r * Math.cos(a);
          if (wet(x, z) || !wet(x, z - 3)) continue;
          go(x, z);
          const h = hand(/Dig for clay/);
          if (!h) continue;
          h.act();
          out.clay = game.st.bag.clay ?? 'frozen';
        }
      return out;
    });
    console.log(r);
    say(r.took && r.life === 'potter' && r.coin === 6, 'an empty shop is taken, by a potter');
    say(r.clay === 1, 'who digs clay by the water');
  },
  // the hunter's other half, at the hut alone
  async hunterleaves() {
    await p.evaluate(() => begin('hunter', 'Hunter'));
    const end = await p.evaluate(() => {
      const f = me(),
        { trade } = game.roads;
      let n = 0;
      while (!f.folk.length && n++ < 9) (trade.residents.leaves({ from: 'hartholm', why: 'work', coin: 0, folk: [{ name: 'Tam', sex: 0, age: 19 }] }), trade.residents.road.forEach(m => (m.day -= 3)), f.asks(12, 30)); // prettier-ignore
      const [q] = f.folk;
      trade.lives.learns(q.mind, 'hunter', 0.6);
      f.house.larder = 20;
      for (let i = 1; i < 26; i++) f.daily(f.day + i);
      const notes = f.notes(),
        d = f.door,
        name = q.name;
      go(d.x, d.z);
      hand(/See to the hut/)?.act();
      const text = words();
      reply(/Give it up/);
      reply(/Yes. Go/);
      run(5);
      const e = game.edge.lone.get(f.s.hut);
      return {
        notes,
        text,
        name,
        owes: f.s.w.owes,
        life: game.st.life,
        who: e && game.edge.loners?.who(e, 0, game.date())?.name,
        huts: game.st.book.huts,
        was: game.st.was,
      };
    });
    console.log(end);
    say(
      end.life === null && Object.values(end.huts)[0].name === end.name,
      `${end.name} learned it and has the hut now`,
    );
  },
};
// SAID=1: only what is said at the beginning, and a picture of it.
if (process.env.SAID) for (const k in all) all[k] = async () => (console.log(await p.evaluate(([id, K]) => begin(id, K), [k, k[0].toUpperCase() + k.slice(1)])), look(k + '-start')); // prettier-ignore
for (const k of only.length ? only : Object.keys(all)) await all[k]();
await b.close();
s.close?.();
process.exit();

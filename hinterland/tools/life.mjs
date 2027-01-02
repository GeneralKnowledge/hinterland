// Does a life work from beginning to end? Lives it the way somebody at the keys would, only faster: node hinterland/tools/life.mjs [title] [fisher] [debt] [king] [bandit] [merchant] [boxer] [order]
// title: choosing one, on a phone. fisher: rowing out, fishing, stepping ashore, selling, paying. debt: not paying. king: hearing people, going out
// with guards, and two weeks of hearing people and two of not hearing them.
// bandit: the fire, a cart that is chosen, going there with them, and a place that is to be left alone.
// merchant: buying, walking to the next town with the cart, selling, paying guards, and being robbed. LOOK=folder keeps pictures.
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
async function open(ctx, test = true) {
  const p = await (await b.newContext(ctx)).newPage();
  p.on('pageerror', e => say(false, e.stack));
  await p.addInitScript(test => {
    window.BASE_TEST = test;
    window.BASE_DETAIL = 64;
    window.run = n => {
      for (let i = 0; i < n; i++) game.update(1 / 30);
    };
    window.hand = like => game.life.hands(game.st).find(h => like.test(h.label));
    window.reply = like =>
      [...document.querySelectorAll('button')].find(
        e => e.getClientRects().length && !e.closest('[hidden]') && like.test(e.textContent),
      );
  }, test);
  await p.goto(s.url + 'hinterland/index.html');
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
    timeout: 200000,
  });
  return p;
}
const look = async (p, name) => {
  if (!LOOK) return;
  await p.evaluate(() => {
    game.update(0.001);
    game.draw(true);
  });
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
// A fisherman in a world that is always the same.
const fisher = async p => {
  await p.evaluate(async () => {
    const { Fisher } = await import('./js/life/fisher.js');
    await game.life.begin(Fisher, { seed: 525478 });
    game.shell.play();
    game.weather.next = 1e9;
    run(20);
  });
  return p;
};
async function title() {
  const p = await open({ ...devices['iPhone 13'], deviceScaleFactor: 1 }, false);
  await look(p, 'title');
  const tap = like => p.evaluate(l => reply(new RegExp(l)).click(), like);
  await tap('^Begin$');
  await p.waitForSelector('button:text-is("A fisherman")');
  await look(p, 'who');
  await tap('^A fisherman');
  await p.waitForSelector('button:has-text("Begin"):visible', { timeout: 60000 });
  await look(p, 'story');
  await tap('^Begin$');
  await p.waitForFunction(() => game.shell.playing, null, { timeout: 20000 });
  const got = await p.evaluate(() => {
    const { hut } = game.life.now;
    return Math.hypot(game.st.x - hut.x, game.st.z - hut.z);
  });
  say(got < 20, `begins ${got.toFixed(0)} m from the hut`);
  await p.waitForTimeout(1500);
  await look(p, 'first');
}
async function fishing() {
  const p = await fisher(await open({ viewport: { width: 640, height: 400 } }));
  await look(p, 'hut');
  const out = await p.evaluate(() => {
    const { st } = game,
      f = game.life.now,
      { e } = f,
      [x, z] = e.to(e.end.x, e.end.z + 0.6);
    game.set({ x, z, y: game.ground.h(x, z), yaw: f.hut.yaw });
    run(8);
    const h = hand(/boat/);
    h?.act();
    run(5);
    return { h: !!h, aboard: !!f.aboard, wet: st.y - f.hut.level };
  });
  say(out.h && out.aboard, 'one can get into the boat from the landing stage');
  await p.keyboard.down('KeyW');
  const far = await p.evaluate(async () => {
    const map = await import('./js/map.js'),
      deep = (x, z) => map.water(x, z) - map.sample(x, z),
      // straight there, without going aground on the way
      open = q => [...Array(20).keys()].every(i => deep(st.x + ((q.x - st.x) * i) / 20, st.z + ((q.z - st.z) * i) / 20) > 0.3), // prettier-ignore
      { st } = game,
      { water } = game.life.now,
      D = q => Math.hypot(q.x - st.x, q.z - st.z),
      from = { x: st.x, z: st.z };
    for (let i = 0; i < 90; i++) {
      const near = [...water.shoal].sort((a, b) => D(a) - D(b)),
        q = near.find(open) ?? near[0];
      if (D(q) < 8) break;
      st.yaw = Math.atan2(st.x - q.x, st.z - q.z);
      run(15);
    }
    return { rowed: D(from), left: Math.min(...water.shoal.map(D)) };
  });
  await p.keyboard.up('KeyW');
  say(far.rowed > 15 && far.left < 9, `${far.rowed.toFixed(0)} m rowed, to where the rings are`);
  await look(p, 'rowed');
  const got = await p.evaluate(() => {
    const f = game.life.now,
      { water, s } = f;
    let n = 0;
    for (; n < 30 * 150; n++) {
      const l = water.line;
      if (!l || ((l.state === 'bite' || l.state === 'tired') && l.t > 0.35)) game.life.strike();
      run(1);
    }
    return { n: Object.values(s.fish).reduce((a, b) => a + b, 0), word: game.life.now.word };
  });
  say(got.n >= 1, `${got.n} fish in two and a half minutes`);
  await p.evaluate(() => {
    const { water } = game.life.now;
    for (let n = 0; n < 900 && water.line?.state !== 'wait'; n++) {
      if (!water.line) water.cast();
      run(1);
    }
    run(12);
  });
  await look(p, 'line');
  const shore = await p.evaluate(() => {
    const f = game.life.now,
      { st } = game;
    f.water.reel();
    // the net, and the whole of what is there kept and taken up again
    hand(/Set the net/).act();
    const kept = structuredClone(game.shell.state());
    game.recall(kept);
    game.settle(true);
    const f2 = game.life.now;
    const other = f2 !== f && f2.s.net.state === 'down';
    f2.water.board();
    run(3);
    const [x, z] = f2.e.to(f2.e.end.x + 1.55, f2.e.end.z + 1.6);
    Object.assign(f2.s.boat, { x, z });
    Object.assign(st, { x, z });
    run(3);
    const h = hand(/ashore/);
    h?.act();
    run(30);
    return { other, h: !!h, dry: st.y - f2.hut.level, aboard: f2.aboard };
  });
  say(shore.other, 'a game that is kept knows who one is, and where the net is');
  say(shore.h && !shore.aboard && shore.dry > 0.2, `ashore again, ${shore.dry.toFixed(2)} m above the water`);
  const mate = await p.evaluate(() => {
    const f = game.life.now,
      { e, s } = f,
      l = game.edge.loners.world;
    const q = game.edge.loners.who(e, 1, game.date());
    return {
      name: q.name === s.mate.name,
      alone: game.edge.loners.who(e, 0, game.date()),
      say: [0, 1, 2, 3].map(n => l.talk({ p: q }, n)),
    };
  });
  say(mate.name && mate.alone === null, `at home: ${mate.say.join(' / ')}`);
  // to the town on foot, as the crow flies, and with the shore or the wall at one hand whenever something is in the way; half way through with the other
  await p.evaluate(() => game.visit(game.life.now.start()));
  await p.keyboard.down('KeyW');
  const way = await p.evaluate(() => {
    const f = game.life.now,
      { st } = game,
      D = () => Math.hypot(st.x - f.store().x, st.z - f.store().z);
    let n = 0,
      off = 0;
    for (; n < 1400 && D() > 8; n++) {
      const x = st.x,
        z = st.z;
      st.yaw = Math.atan2(st.x - f.store().x, st.z - f.store().z) + (n < 700 ? off : -off);
      run(15);
      off = Math.hypot(st.x - x, st.z - z) < 0.3 ? off + 0.5 : Math.max(0, off - 0.3);
      if (off > 5) off = 0;
    }
    return { left: D(), min: n / 120 };
  });
  await p.keyboard.up('KeyW');
  say(
    way.left < 9,
    `on foot to the town's store in ${way.min.toFixed(1)} minutes, ${way.left.toFixed(0)} m left`,
  );
  const shop = await p.evaluate(async () => {
    const f = game.life.now,
      { st } = game;
    run(10);
    st.bag.coin = 30;
    const h = hand(/Sell/);
    h?.act();
    return { h: h?.label, food: f.N.stock.food };
  });
  await look(p, 'counter');
  const sold = await p.evaluate(food => {
    const f = game.life.now,
      { st } = game;
    reply(/^Sell all/)?.click();
    const mid = st.bag.coin,
      more = f.N.stock.food > food;
    return { mid, more, page: document.querySelector('.leaf:not([hidden])')?.textContent };
  }, shop.food);
  say(sold.mid > 30 && sold.more, `sold for ${sold.mid - 30}, and it is in the town's store: ${sold.page}`);
}
async function debt() {
  const p = await fisher(await open({ viewport: { width: 320, height: 200 } }));
  const got = await p.evaluate(() => {
    const f = game.life.now,
      { st } = game,
      heard = [];
    const { hint } = game.shell;
    game.shell.hint = (t, n) => (heard.push(t), hint.call(game.shell, t, n));
    for (let d = 0; d < 8; d++) {
      st.T = Math.floor(st.T) + 0.7;
      const [x, z] = f.e.to(...f.e.end.door);
      game.set({ x, z });
      run(8);
      const h = hand(/sleep/);
      if (!h) return { d, heard, hands: f.hands(st) };
      st.T = Math.floor(st.T) + 1.05;
      run(400);
    }
    return {
      heard,
      taken: f.s.owe.taken,
      boat: f.s.boat,
      notes: f.notes(),
      says: f.says({ seat: f.s.hut + '/1' }, 0),
    };
  });
  say(got.taken && !got.boat, 'whoever does not pay loses the boat');
  console.log(JSON.stringify(got, null, 1));
}
async function king() {
  const p = await open({ viewport: { width: 640, height: 400 } });
  const reign = seed =>
    p.evaluate(async seed => {
      const { King } = await import('./js/life/king.js');
      await game.life.begin(King, { seed });
      game.shell.play();
      game.weather.next = 1e9;
      run(30);
    }, seed);
  await reign(77);
  await look(p, 'throne');
  const sat = await p.evaluate(() => {
    const f = game.life.now,
      n = f.s.court.length,
      seen = game.cities.flatMap(c => c.people.list).filter(o => o.p.job === 'guest').length;
    hand(/Sit/).act();
    run(30);
    return { n, seen, sits: f.sits, says: [...f.leaf.body.children].map(e => e.textContent) };
  });
  await look(p, 'court');
  say(
    sat.n > 0 && sat.seen === sat.n,
    `${sat.n} waiting before the seat, and ${sat.seen} of them to be seen`,
  );
  say(sat.sits, `sitting: ${sat.says.join(' / ')}`);
  // what is worn at court: an order, taken back again; and the crown is on one's own head once there is the coin for it
  const worn = await p.evaluate(() => {
    const f = game.life.now,
      F = f.C.fashion;
    while (f.s.court.length) f.leaf.body.querySelector('button').click();
    reply(/What is worn at your court/).click();
    const page = [...f.leaf.body.children].map(e => e.textContent);
    reply(/Nobody may wear a beard/).click();
    const law = F.mode.law;
    reply(/Take it back/).click();
    reply(/Gold, and fur/).click();
    F.s.pomp = 0.8;
    F.s.crown = { form: 3, day: 0, by: f.name };
    reply(/^Back/).click();
    game.clothe();
    return { page, law, after: F.mode.law, show: F.s.you.show, head: game.one.worn.head };
  });
  say(worn.law === 'shaven' && !worn.after && worn.show === 1, `orders about beards: ${worn.page.join(' / ')}`); // prettier-ignore
  say(worn.head === 'crown3', `on one's own head: ${worn.head}`);
  const out = await p.evaluate(() => {
    const f = game.life.now,
      { trade } = f;
    reply(/four guards/).click();
    const said = f.answer;
    f.leaf.el.querySelector('.shut').click();
    const [l] = trade.route(
        f.seat.id,
        trade.set.nodes.find(n => n.kind === 'town' && trade.route(f.seat.id, n.id)).id,
      ),
      [x, z] =
        trade.ways[l[0]].way.find(q => Math.hypot(q[0] - f.at.x, q[1] - f.at.z) > 330) ??
        trade.ways[l[0]].way[0];
    game.visit({ x, z, yaw: 0, pitch: 0 });
    run(1100); // they were at the gate, and come running
    return [
      game.crowd.list.filter(o => o.party && Math.hypot(o.x - game.st.x, o.z - game.st.z) < 25).length,
      said,
      f.suite && [
        f.suite.inn,
        f.suite.camp,
        f.suite.men.map(m => m.hp),
        Math.hypot(f.suite.x - game.st.x, f.suite.z - game.st.z),
      ],
      game.st.T,
      game.crowd.list.length,
      game.edge?.wayfarers?.watching,
    ];
  });
  say(out[0] >= 3, `${out[0]} guards go along outside the walls (${JSON.stringify(out)})`);
  await look(p, 'guards');
  // Whoever hears people is thought of better in the towns than whoever does not. How many towns there are in the end depends on wars as well, and says little.
  const days = { well: [], 'not at all': [] };
  for (const [seed, how] of [77, 3, 5].flatMap(n => Object.keys(days).map(how => [n, how]))) {
    await reign(seed);
    days[how].push(
      await p.evaluate(how => {
        const f = game.life.now,
          { s, trade } = f,
          own = trade.set.nodes.filter(n => n.kind === 'town' && trade.s.nodes[n.id].side === s.side);
        for (let d = 0; d < 14 && !s.fallen; d++) {
          game.st.T = Math.floor(game.st.T) + 1.1;
          game.roads.advance();
          f.wait = 0;
          f.update(1, { playing: false });
          f.leaf.start();
          if (how === 'well') while (s.court.length) f.leaf.body.querySelector('button').click();
        }
        const l = own.map(n => (trade.s.nodes[n.id].side === s.side ? trade.s.nodes[n.id].loyal : 0));
        return [l.reduce((a, b) => a + b, 0) / l.length, !!s.fallen];
      }, how),
    );
  }
  const loyal = l => l.reduce((n, q) => n + q[0], 0) / l.length;
  say(
    loyal(days.well) > loyal(days['not at all']) + 0.02,
    `after two weeks in three worlds the towns think ${loyal(days.well).toFixed(2)} of who listened, and ${loyal(days['not at all']).toFixed(2)} of who did not`,
  );
  say(
    !Object.values(days)
      .flat()
      .some(q => q[1]),
    'and nobody has lost the seat before it could be seen coming',
  );
  await p.close();
}
async function bandit() {
  const p = await open({ viewport: { width: 640, height: 400 } });
  const at = await p.evaluate(async () => {
    const { Bandit } = await import('./js/life/bandit.js'),
      { seek } = await import('./js/life/seek.js');
    let n = 0;
    const { seed } = await seek({
      set: game.roads.set,
      date: game.era0 + 0.09,
      score: Bandit.score(),
      seed: () => ++n,
      most: 10,
      long: 60,
    });
    await game.life.begin(Bandit, { seed });
    game.shell.play();
    game.weather.next = 1e9;
    run(30);
    const f = game.life.now,
      mates = game.crowd.list.filter(o => o.net?.gang === f.s.gang);
    return {
      men: f.G.men.length,
      seen: mates.length,
      calm: !mates.some(o => game.roads.people.fray.has(o.id)),
      said: [...f.opening(), ...mates.map((o, i) => f.says(o.p, i, o.net))],
    };
  });
  await look(p, 'camp');
  say(at.seen === at.men && at.calm, `${at.seen} of ${at.men} round the fire, and none of them minds you`);
  console.log(at.said.map(l => `      ${l}`).join('\n'));
  await p.evaluate(() => {
    const { G } = game.life.now;
    game.visit({ x: G.x + 2.2, z: G.z, yaw: Math.PI / 2, pitch: 0 });
    hand(/Talk to/).act();
    run(3);
  });
  await look(p, 'boss');
  const went = await p.evaluate(() => {
    // the one with the fewest to guard it
    const all = [...document.querySelectorAll('button')].filter(e => /^The cart/.test(e.textContent)),
      many = e =>
        /nobody to guard/.test(e.textContent)
          ? 0
          : /one guard/.test(e.textContent)
            ? 1
            : +/(\d+) guards/.exec(e.textContent)[1],
      b = all.sort((p, q) => many(p) - many(q))[0],
      text = b?.textContent;
    b?.click();
    run(2);
    return text && game.life.now.party ? text : null;
  });
  say(went, `they go for: ${went}`);
  if (!went) return;
  const fight = await p.evaluate(() => {
    const f = game.life.now,
      { bag } = game.st,
      { coin } = bag;
    let lay = 0,
      fought = false;
    for (let i = 0; i < 300 && f.party && f.s.got === 0; i++) {
      const q = f.party;
      if (q.fight) fought = true;
      if (q.lying) lay++;
      if (!i || Math.hypot(game.st.x - q.x, game.st.z - q.z) > 30)
        game.visit({ x: q.x + 6, z: q.z + 6, yaw: 0, pitch: 0 });
      if (!q.fight) {
        game.st.T += 0.5 / 96;
        game.roads.advance();
      }
      run(q.fight ? 15 : 1);
    }
    run(45);
    return { lay, fought, got: bag.coin - coin, news: f.s.news, notes: f.notes() };
  });
  await look(p, 'after');
  say(fight.fought && fight.got > 0, `they lay there ${fight.lay} steps; your share ${fight.got}`);
  console.log(`      ${JSON.stringify(fight)}`);
  const rest = await p.evaluate(() => {
    const f = game.life.now;
    for (let i = 0; i < 200 && f.party; i++) {
      if (f.party.fight) run(30); // somebody else has found them on the way home
      game.st.T += 0.5 / 96;
      game.roads.advance();
    }
    f.wait = 0;
    f.update(1, { playing: false });
    if (!f.G) return { gone: f.s.out };
    f.s.trust = 6;
    const was = f.G.boss,
      click = like => {
        game.visit({ x: f.G.x + 2.2, z: f.G.z, yaw: Math.PI / 2, pitch: 0 });
        const h = hand(/Talk to|Say what/);
        if (!h) throw new Error('nobody at the fire');
        h.act();
        const b = reply(like);
        b?.click();
        return !!b;
      };
    return {
      spared: click(/left alone/) && f.G.spares?.includes(f.s.town),
      asked: click(/do it better/),
      was,
      now: f.G.boss,
      out: f.s.out,
      notes: f.notes(),
    };
  });
  say(
    rest.spared && rest.asked && (rest.was !== rest.now || rest.out),
    'a place is spared, and somebody stands up to the boss',
  );
  console.log(`      ${JSON.stringify(rest)}`);
}
async function merchant() {
  const p = await open({ viewport: { width: 640, height: 400 } });
  const at = await p.evaluate(async () => {
    const { Merchant } = await import('./js/life/merchant.js'),
      { seek } = await import('./js/life/seek.js');
    let n = 0;
    const best = await seek({
      set: game.roads.set,
      date: game.era0 + 0.09,
      score: Merchant.score(),
      seed: () => ++n,
      most: 8,
      long: 60,
    });
    await game.life.begin(Merchant, { seed: best.seed });
    game.shell.play();
    game.weather.next = 1e9;
    run(30);
    return {
      seed: best.seed,
      score: best.score,
      opening: game.life.now.opening(),
      seen: game.roads.carts.length,
    };
  });
  await look(p, 'cart');
  say(at.seen > 0, `world ${at.seed} (${at.score.toFixed(1)}): the cart stands there`);
  console.log(at.opening.map(l => `      ${l}`).join('\n'));
  const trip = await p.evaluate(() => {
    const f = game.life.now,
      { trade, s } = f,
      { bag } = game.st,
      { coin } = bag,
      { craft } = f.from,
      page = () => [...document.querySelectorAll('.leaf, .sheet')].filter(e => e.getClientRects().length).map(e => e.innerText).join(' | '); // prettier-ignore
    hand(/Buy and sell/).act();
    const first = page();
    reply(/^Take on a guard/)?.click();
    const line = (half, like) => [...document.querySelectorAll('.leaf:not([hidden]) .half')][half].querySelectorAll('.ware').forEach(e => like.test(e.textContent) && e.click()); // prettier-ignore
    line(0, craft === 'wood' ? /^Timber/ : /^Iron/);
    reply(/^Buy .* of/).click();
    const had = f.cart.load[craft],
      b = trade.node[s.first];
    game.shell.play();
    // along the road, as fast as an ox goes
    const [a, len] = [f.from, Math.hypot(b.x - f.from.x, b.z - f.from.z)],
      steps = 40;
    let behind = 0;
    for (let i = 1; i <= steps && f.cart && !f.cart.fight; i++) {
      const u = i / steps;
      game.visit({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, yaw: 0, pitch: 0 });
      run(32);
      if (f.cart) behind = Math.max(behind, Math.hypot(f.cart.x - game.st.x, f.cart.z - game.st.z));
    }
    if (!f.cart || f.cart.fight) return { robbed: true, first };
    game.visit({ x: f.cart.x + 2, z: f.cart.z, yaw: 0, pitch: 0 });
    run(5);
    hand(/Buy and sell/).act();
    const there = page();
    reply(/^Your cart/)?.click(); // on a narrow screen only one half is seen
    line(1, /./);
    reply(/^Sell .* of/).click();
    game.shell.play();
    return {
      first,
      there,
      len: Math.round(len),
      had,
      guards: f.cart.men.length - 1,
      behind: Math.round(behind),
      profit: bag.coin - coin,
      notes: f.notes(),
    };
  });
  say(trip.robbed || (trip.profit > -4 && trip.behind < 60), `one trip: ${JSON.stringify(trip)}`);
  const lost = await p.evaluate(() => {
    const f = game.life.now,
      { trade, s } = f;
    if (f.cart) {
      f.cart.load.iron = 12;
      // the largest gang comes for it; in some worlds all of them are out just then, and one is called home
      const [G] = [...trade.s.gangs].sort((a, b) => b.men.length - a.men.length);
      trade.s.parties = trade.s.parties.filter(q => q.gang !== G.id || q.fight);
      G.men = [...G.men, ...G.men.map((m, i) => ({ ...m, i: 9e8 + i }))];
      const q = trade.raid(G, 0, 10);
      Object.assign(q, { x: f.cart.x + 20, z: f.cart.z, goal: [f.cart.x, f.cart.z] });
      for (let i = 0; i < 60 && s.cart; i++) {
        game.st.T += 0.5 / 96;
        game.roads.advance();
        run(40);
      }
    }
    const news = [...(s.news ?? [])];
    game.visit({ x: f.from.x + 5, z: f.from.z, yaw: 0, pitch: 0 });
    game.st.bag.coin = 30;
    run(40);
    hand(/Ask about a cart/)?.act();
    reply(/^Buy it/)?.click();
    game.shell.play();
    run(40);
    return { news, again: !!f.cart, saved: JSON.stringify(s).length };
  });
  say(lost.again && lost.news.length > 0, `robbed, and another cart: ${JSON.stringify(lost)}`);
}
// Behind the fighting pit: waking on the straw, training, eating with somebody, the night, and an evening in the ring. LOOK keeps pictures of the yard at every hour.
async function boxer() {
  const p = await open({ viewport: { width: 1280, height: 800 } });
  const begun = await p.evaluate(async () => {
    const { Boxer } = await import('./js/life/boxer.js');
    await game.life.begin(Boxer, { seed: 4711 });
    const words = [...document.querySelectorAll('.leaf p')].map(e => e.textContent);
    game.shell.play();
    game.weather.next = 1e9;
    window.pit = game.life.now.city.pit;
    // from here one sees it, and nobody is there who looks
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
    // the crowd is not moved while nobody looks
    window.hour = h => {
      game.st.T = Math.floor(game.st.T) + h;
      game.living.advance(game.date());
      pit.behind.is.clear();
      run(3);
    };
    run(20);
    const { rooms } = game.vale;
    return {
      inside: rooms.now?.club === pit,
      lives: pit.rules.back.lives,
      z: pit.behind.z,
      words,
      here: pit.within(game.st).map(h => h.label),
    };
  });
  say(begun.inside && begun.lives.length > 3 && begun.z > 5, JSON.stringify(begun));
  await look(p, 'wakes');
  for (const [name, h, ...v] of [
    ['trains', 0.12, 0, 2.2, 16.8, 0, 0.5, 23, 78],
    ['trains2', 0.2, -5.5, 1.8, 24.4, 3, 0.7, 18.5, 74],
    ['eats', 0.3, 5.2, 1.8, 22.6, 0, 0.6, 17.5, 66],
    ['rests', 0.4, 0.5, 1.8, 23, -5, 0.5, 17.5, 74],
    ['sleeps', 0.97, 0, 2.3, 22.5, 0, 0.1, 27, 80],
  ]) {
    await p.evaluate(([h, v]) => (hour(h), run(8), from(...v), run(2), from(...v)), [h, v]);
    await look(p, name);
  }
  // a day: up, training, a bath, bread with somebody, talk; then to sleep, and what the morning brings
  const day = await p.evaluate(async () => {
    const { back, s } = pit.rules,
      wait = () => new Promise(r => setTimeout(r, 260)),
      out = {};
    game.st.T = Math.ceil(game.st.T) + 0.05;
    game.living.advance(game.date());
    run(3);
    const { at } = game.vale.rooms.now,
      go = (x, z) => (
        Object.assign(game.st, { x: at.x + x, z: at.z + z, y: at.y }),
        run(2),
        pit.within(game.st)
      ),
      { spots } = pit.now.V.yard,
      was = back.you.skill;
    go(spots.sack.x, spots.sack.z)
      .find(h => h.label === 'Work at the sack')
      .act();
    await wait();
    out.learned = back.you.skill > was;
    out.tub = !!go(spots.wash.x, spots.wash.z).find(h => h.label === 'Get into the tub');
    const [id, o] = [...pit.behind.is][0] ?? [];
    const talk = o && go(o.x, o.z + 0.5).find(h => h.label.startsWith('Talk to'));
    talk?.act();
    out.talk = [...document.querySelectorAll('.leaf:not([hidden]) p, .leaf:not([hidden]) button')].map(
      e => e.textContent,
    );
    reply(/^Share your bread/)?.click();
    out.likes = id && back.likes(id, 'you');
    game.shell.play();
    const c = pit.behind.cell('you');
    go(c.bed.x, c.bed.z - 0.8)
      .find(h => h.label === 'Your straw')
      .act();
    out.straw = [...document.querySelectorAll('.leaf:not([hidden]) p, .leaf:not([hidden]) button')].map(
      e => e.textContent,
    );
    const T = game.st.T;
    reply(/^Sleep until morning/)?.click();
    await wait();
    out.slept = +(game.st.T - T).toFixed(2);
    out.morning = [...document.querySelectorAll('.leaf:not([hidden]) p')].map(e => e.textContent);
    game.shell.play();
    // the street is not for them
    go(0, 0.2);
    out.kept = game.vale.rooms.now?.club === pit;
    out.debt = s.you.debt;
    return out;
  });
  say(
    day.learned && day.tub && day.slept > 0.8 && day.kept && day.morning.length > 1,
    JSON.stringify(day, null, 1),
  );
}
// The king's son has heard of two friends (base/order.js): told in the morning, a word with the other one, the evening after, and the knife. Then the same, and the knife is left.
async function order() {
  const p = await open({ viewport: { width: 1280, height: 800 } });
  for (const spare of [false, true]) {
    const told = await p.evaluate(async spare => {
      const { Boxer } = await import('./js/life/boxer.js');
      await game.life.begin(Boxer, { seed: spare ? 4712 : 4711 });
      game.shell.play();
      game.weather.next = 1e9;
      const pit = (window.pit = game.life.now.city.pit),
        { back, order } = pit.rules,
        text = () => [...document.querySelectorAll('.leaf:not([hidden]) p')].map(e => e.textContent);
      window.text = text;
      run(20);
      const [friend] = back.lives;
      back.turns(friend, 'you', 2);
      Object.assign(back.you, { skill: 0.85, strong: 0.85, tough: 0.85, quick: 0.8 });
      order.makes(friend);
      game.st.T = Math.floor(game.st.T) + 0.12;
      run(5);
      const out = { told: text() };
      game.shell.play();
      run(3);
      const o = pit.behind.is.get(friend),
        { at } = game.vale.rooms.now;
      Object.assign(game.st, { x: at.x + o.x, z: at.z + o.z + 0.5, y: at.y });
      run(1);
      pit
        .within(game.st)
        .find(h => h.label.startsWith('Talk to'))
        .act();
      reply(/^Ask what the two of you/).click();
      out.says = text();
      game.shell.play();
      // the next evening, and the bout before it is over
      game.st.T = Math.floor(game.st.T) + 1.5;
      game.living.advance(game.date());
      const N = pit.rules.s.night;
      for (const b of N.bouts) if (b.kind !== 'order') pit.rules.settle(b);
      game.st.T = Math.floor(game.st.T) + N.bouts.at(-1).at + 0.002;
      pit.again();
      Object.assign(game.st, { x: at.x, z: at.z + 2.4, y: at.y });
      run(10);
      const g = pit.now.V.spots.gate[1];
      out.kinds = N.bouts.map(b => b.kind ?? 'one');
      Object.assign(game.st, { x: at.x + g[0], y: at.y + g[1], z: at.z + g[2] });
      run(90);
      game.shell.play();
      out.gate = pit.within(game.st).map(h => h.label);
      pit
        .within(game.st)
        .find(h => h.label === 'Climb down into the ring')
        ?.act();
      run(30);
      out.paused = game.shell.paused;
      out.lords = pit.now.lords?.map(m => m.p.name);
      return out;
    }, spare);
    say(told.told.length > 2 && told.kinds.at(-1) === 'order' && told.lords?.length === 3, JSON.stringify(told, null, 1)); // prettier-ignore
    // seen from beside the ring: the two, or whoever has come to see them
    const at = (x, y, z, to) => p.evaluate(([x, y, z, to]) => {
      const { at } = game.vale.rooms.now,
        R = pit.now.V.ring,
        l = pit.now.lords && pit.now.seats.find(e => e.m === pit.now.lords[0])?.q,
        m = pit.now.bout?.men.map(m => m.look) ?? [],
        [X, Y, Z] = to ? [l.x, l.y + 1.2, l.z] : [R[0] + (m[0].x + m[1].x) / 2, R[1] + 0.5, R[2] + (m[0].z + m[1].z) / 2],
        [a, b, c] = to ? [l.x * 0.45, l.y + 1, R[2] + (l.z - R[2]) * 0.45] : [X + (Math.sign(R[0] - X) || 1) * x, R[1] + y, Z + (Math.sign(R[2] - Z) || 1) * z];
      Object.assign(game.st, { x: at.x + a, y: at.y + b - 1.6, z: at.z + c, yaw: Math.atan2(a - X, c - Z), pitch: Math.atan2(Y - b, Math.hypot(X - a, Z - c)), first: true });
      game.view(true);
    }, [x, y, z, to]); // prettier-ignore
    if (!spare) {
      await at(0, 0, 0, true);
      await look(p, 'lord');
    }
    const end = await p.evaluate(async spare => {
      const { bout } = pit.now,
        out = {};
      game.shell.play();
      // whoever plays has somebody else's hands for it
      delete bout.men[0].you;
      for (let i = 0; i < 2400 && !pit.now.order; i++) (bout.step(0.4), (bout.news.length = 0), run(1));
      out.won = pit.now.order?.won;
      run(70);
      out.can = pit.within(game.st).map(h => h.label);
      if (!out.won) return out;
      if (spare)
        pit
          .within(game.st)
          .find(h => h.label === 'Let it lie')
          .act();
      else {
        window.a = game.vale.rooms.now.at;
        pit
          .within(game.st)
          .find(h => h.label === 'Take the knife')
          .act();
        for (let i = 0; i < 600 && bout.last !== 'does'; i++) run(1);
        run(75);
      }
      return out;
    }, spare);
    say(true, JSON.stringify(end));
    if (!spare) {
      // for once not from behind whoever plays
      await p.evaluate(() => ((window.man = pit.you.man), (pit.you.man = null)));
      await at(1.5, 1.0, 0.1);
      await look(p, 'knife');
      await p.evaluate(() => (pit.you.man = man));
      await p.evaluate(() => (game.shell.play(), run(900)));
    }
    const last = await p.evaluate(async () => {
      if (!document.querySelector('.leaf:not([hidden]) p')) game.shell.play();
      run(600);
      await new Promise(r => setTimeout(r, 300));
      const { s } = pit.rules;
      return {
        end: s.order.end,
        text: text(),
        vow: s.vows.at(-1),
        due: s.you.due,
        here: game.life.now?.notes(),
      };
    });
    say(last.end === (spare || !end.won ? 'both' : 'done') && last.text.length > 1, JSON.stringify(last, null, 1)); // prettier-ignore
    await look(p, spare ? 'sand' : 'after');
  }
}
const all = { title, boxer, order, fisher: fishing, debt, king, bandit, merchant };
const run = k => (!only.length || only.includes(k)) && all[k]().catch(e => say(false, `${k}: ${e.message}`));
await Promise.all([run('fisher'), run('debt')]);
await Promise.all([run('king'), run('bandit')]);
await run('merchant');
await run('boxer');
await run('order');
await run('title'); // by itself: it draws all the time
await b.close();
s.close();

// Do the meetings on the road work in the game? node hinterland/tools/encounters.mjs [names]   LOOK=folder keeps pictures, SCALE=2 sharper ones.
// One of each kind comes up to whoever plays; one false plea is followed to where the trap is, and fought out.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const { LOOK } = process.env,
  only = process.argv.slice(2),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (
    await b.newContext({
      viewport: { width: 1000, height: 625 },
      deviceScaleFactor: +(process.env.SCALE ?? 1),
    })
  ).newPage();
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
    game.tend(0.3, true);
  };
  window.page = () => [...document.querySelectorAll('.leaf button, .leaf p')].filter(e => e.getClientRects().length && !e.closest('[hidden]')).map(e => e.textContent); // prettier-ignore
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
const look = async name => {
    if (!LOOK) return;
    await p.evaluate(() => {
      game.update(0.001);
      game.draw(true);
      game.draw(true);
    });
    await p.screenshot({ path: path.join(LOOK, name + '.jpg'), type: 'jpeg', quality: 88 });
  },
  part = async (name, f, arg) => {
    try {
      const { ok, ...rest } = await p.evaluate(f, arg);
      say(ok, `${name} ${JSON.stringify(rest)}`);
    } catch (e) {
      say(false, `${name}: ${e.message}`);
    }
    if (!name.includes('page') && name !== 'true there') await p.evaluate(() => game.shell.play());
    await look(name.replace(/\W+/g, '-'));
  },
  wants = k => !only.length || only.includes(k);
await p.evaluate(() => {
  const g = game;
  g.shell.play();
  g.weather.next = 1e9;
  g.quality.auto = false;
  g.set({ T: Math.floor(g.st.T) + 40.35 });
  const { trade } = g.roads,
    n = trade.set.nodes.filter(n => n.kind === 'town').sort((a, b) => Math.hypot(a.x - g.st.x, a.z - g.st.z) - Math.hypot(b.x - g.st.x, b.z - g.st.z))[0]; // prettier-ignore
  const w = g.errands.kinds.needs.sit(n, { from: 190, to: 420, best: 300 });
  g.visit({ x: w.x, z: w.z, yaw: 1, pitch: 0 });
  g.st.bag.food = 9;
  g.st.bag.coin = 40;
  for (let i = 0; i < 500 && trade.day < g.date() - 1; i++) run(5);
  run(40);
  window.back = { ...w, yaw: 1, pitch: 0 };
  game.draw(true);
  g.shell.play();
  // somebody of that kind comes, and is there
  window.comes = (kind, fits = () => true) => {
    const E = g.encounters,
      towns = trade.set.nodes.filter(n => n.kind === 'town');
    g.shell.play();
    for (const n of [null, ...(kind === 'rope' ? towns : towns.slice(0, 2))]) {
      if (n) {
        const at = g.errands.kinds.needs.sit(n, { from: 190, to: 420, best: 300 });
        if (!at) continue;
        g.visit({ x: at.x, z: at.z, yaw: 1, pitch: 0 });
        run(20);
      }
      for (let i = 0; i < 6; i++) if (E.go(kind) && fits(E.now)) return E.now;
    }
    // a land where all is well just now: what it comes of is put there
    const n = trade.nearNode(g.st, n => n.kind === 'town'),
      [id] = trade.happens.near(n).filter(id => id !== n.id && trade.happens.people(id).length > 2);
    if (kind === 'oldfolk') trade.note('hungry', trade.node[id], { to: id, w: 1 });
    const [a, b] = Object.keys(trade.s.sides),
      w = trade.happens.people(n.id)[0];
    if (kind === 'rags') trade.note('overthrown', trade.node[trade.set.sides[a].seat], { by: trade.s.sides[a].ruler?.name ?? 'Berna', name: 'Oldric', to: a }); // prettier-ignore
    if (kind === 'sentry') {
      trade.s.war = null;
      trade.note('peace', trade.node[id], { by: a, to: b });
      trade.ledger.s.deeds.at(-1).day -= 41;
    }
    if (kind === 'double') trade.note('on the road', n, { node: n.id, what: 'spill', did: 'halves', by: 'you', name: 'you', of: 'Alda', second: 'Bern', good: 'fish' }); // prettier-ignore
    if (kind === 'faithful') trade.note('trader killed', n, { name: 'Wendic', to: id });
    if (kind === 'rope') trade.note('helped themselves', trade.node[id], { node: id, by: w.id, name: w.name, what: 'fish', n: 4 }); // prettier-ignore
    // and those of wayside.js
    const band = trade.s.bands?.list.find(b => b.men.length > 2),
      F = trade.node[id];
    trade.note('fight', n, { by: a, to: b, dead: 2, names: ['Torow', 'Aldic'] });
    trade.note('broken', n, { by: a, to: 'g0', name: 'Ormud’s band' });
    trade.note('burnt', F, { by: a, to: id, node: id });
    trade.note('trader killed', n, { to: id, name: 'Neva' });
    trade.note('cheat caught', F, { to: id, name: 'Kettild', n: 1 });
    trade.note('hoard found', F, { by: 'Isketh', to: id, name: 'Coren' });
    trade.note('crowned', n, { by: a, name: 'Joro', what: 'ruler' });
    if (band) trade.note('made a custom', n, { by: band.id, what: 'dead', how: 'buries', of: 'the battle', did: 'sang' }); // prettier-ignore
    if (band) trade.note('killed a bear', n, { by: band.id, name: band.men[0].n, what: 'Aldeth' });
    trade.note('chased out', F, { to: id, name: 'Wenin', what: 'quack' });
    trade.note('foraged', F, { by: a, to: id, node: id, n: 14 });
    trade.note('clawed', F, { to: id, name: 'Hildow' });
    trade.note('died waiting', F, { to: id, name: 'Hildan', of: 'Corild' });
    const gang = trade.s.gangs.find(g => g.men.length > 3) ?? trade.s.gangs[0];
    if (['bounty', 'socks', 'avenger', 'runaway'].includes(kind) && gang) {
      Object.assign(gang, { x: n.x + 900, z: n.z });
      for (let i = gang.men.length; i < 5; i++)
        gang.men.push({ i: trade.s.next++, n: 'Orrin', tier: 1, hp: 1 });
      trade.note('price set', n, { by: a, to: gang.id, name: gang.boss, n: 11 });
      trade.note('trader killed', n, { by: gang.id, to: id, name: 'Neva' });
    }
    if (kind === 'sickline') trade.sickness.of = k => (k === n.id ? 0 : 0.3);
    for (let i = 0; i < 20; i++) if (E.go(kind) && fits(E.now)) return E.now;
    return null;
  };
  // one looks at a place from so far off
  window.towards = (to, d = 3) => {
    const a = Math.atan2(g.st.x - to.x, g.st.z - to.z);
    g.visit({ x: to.x + Math.sin(a) * d, z: to.z + Math.cos(a) * d, yaw: a + 0.45, pitch: -0.1 });
  };
});
await look('first'); // it pauses once
const STAND = [
    'door',
    'bearer',
    'gravedigger',
    'scarecrow',
    'bearhead',
    'singers',
    'sickline',
    'diggers',
    'veteran',
    'duel',
    'debts',
    'players',
    'collectors',
    'foragers',
  ],
  COME = [
    'runaway',
    'yields',
    'heralds',
    'quack',
    'deserters',
    'wedding',
    'bounty',
    'avenger',
    'weather',

    'socks',
    'bitten',
    'late',
  ];
for (const kind of [
  'made',
  'plea',
  'warned',
  'oldfolk',
  'spill',
  'spared',
  'plan',
  'letter',
  'seeker',
  'rags',
  'sentry',
  'riddler',
  'double',
  'faithful',
  'rope',
  ...STAND,
  ...COME,
]) {
  if (!wants(kind)) continue;
  await part(kind, ([kind, stand]) => {
    const E = game.encounters,
      h = comes(kind);
    if (!h) return { ok: false, none: true };
    const from = Math.hypot(h.at.x - game.st.x, h.at.z - game.st.z);
    run(60);
    const men = E.out.get(h.id) ?? [];
    if (!men.length || ['spill', 'plan', 'sentry', 'riddler', 'rope', ...stand].includes(kind)) {
      towards(h.at, 3.2);
      run(20);
    } else {
      for (let i = 0; i < 40 && Math.hypot(men[0].x - game.st.x, men[0].z - game.st.z) > 3; i++) run(30);
      // the one who looks turns round to them
      game.st.yaw = Math.atan2(game.st.x - men[0].x, game.st.z - men[0].z) + 0.3;
      run(30);
    }
    const l = E.hands(game.st);
    window.hand = l[0];
    return { ok: !!l.length, from, beside: [...game.happens.beside.all.values()].map(b => [b.kind, b.x - h.at.x, b.z - h.at.z]), label: l[0]?.label, said: game.shell.last, seen: game.crowd.list.filter(o => o.p.keeps === 'road').map(o => [o.p.name, o.p.id, o.p.job, o.p.born, o.gear, o.wear, o.doing]) }; // prettier-ignore
  }, [kind, STAND]); // prettier-ignore
  await part(kind + ' page', () => {
    hand?.act();
    const l = page();
    return { ok: l.length > 3, l };
  });
  await p.evaluate(() => game.shell.play());
}
if (wants('trap')) {
  await part('trap', () => {
    const h = comes('plea', h => h.lies);
    if (!h) return { ok: false };
    const E = game.encounters;
    run(300);
    E.H.choose(h, 'go');
    run(200);
    const lead = E.out.get(h.id)[0],
      left = Math.hypot(lead.x - game.st.x, lead.z - game.st.z);
    towards(h.spot, 5);
    run(50);
    window.h = h;
    return {
      ok: !!E.fight,
      left,
      hunted: game.crowd.hunted,
      men: E.out.get(h.id).map(m => m.name),
      health: game.st.hp,
    };
  });
  await part('trap later', async () => {
    const E = game.encounters;
    let i = 0;
    while (E.fight && !game.st.out && i++ < 200) {
      run(15);
    }
    // whoever is down wakes again after a while, in time that really goes by
    for (let k = 0; E.fight && k < 80; k++) await new Promise(f => setTimeout(f, 100));
    return {
      hp: game.st.hp,
      ok: !E.fight && !!h.over,
      how: h.how,
      s: i / 2,
      coin: game.st.bag.coin,
    };
  });
}
if (wants('true')) {
  await part('true', () => {
    const h = comes('plea', h => !h.lies);
    if (!h) return { ok: false };
    const E = game.encounters;
    run(200);
    E.H.choose(h, 'go');
    run(150);
    towards(h.spot, 9);
    run(20);
    window.h = h;
    return { ok: h.left === 'there', lies: h.lies };
  });
  await part('true there', () => {
    towards(h.spot, 4);
    run(40);
    return { ok: h.how === 'brought home', page: page() };
  });
}
await b.close();
s.close?.();
process.exit();

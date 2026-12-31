// Do the small happenings work in the game? node hinterland/tools/happens.mjs [names]   LOOK=folder keeps pictures.
// Meets one of each kind, does something about it, brings up a wolf, takes it hunting and into a town.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const { LOOK } = process.env,
  only = process.argv.slice(2),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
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
  window.hand = like => game.errands.hands(game.st).find(h => like.test(h.label));
  // a small thing of this kind comes, of that sort, and one stands before it
  window.comes = (kind, more = {}) => {
    const H = game.happens,
      was = H.go(kind);
    const h = H.now;
    if (!h) return null;
    Object.assign(h, more);
    if (was) game.visit(was);
    run(40);
    return h;
  };
  window.towards = (to, d = 2.6) => {
    const { st } = game,
      a = Math.atan2(st.x - to.x, st.z - to.z);
    game.visit({ x: to.x + Math.sin(a) * d, z: to.z + Math.cos(a) * d, yaw: a + 0.5, pitch: -0.3 }); // not hidden by whoever looks
    run(10);
  };
  window.page = () => [...document.querySelectorAll('button')].filter(e => e.getClientRects().length && !e.closest('[hidden]')).map(e => e.textContent); // prettier-ignore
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
    await p.evaluate(() => game.shell.play());
  };
await p.evaluate(() => {
  const g = game;
  g.shell.play();
  g.weather.next = 1e9;
  g.quality.auto = false;
  g.set({ T: Math.floor(g.st.T) + 30.25 });
  const n = g.roads.trade.set.nodes.filter(n => n.kind === 'town').sort((a, b) => Math.hypot(a.x - g.st.x, a.z - g.st.z) - Math.hypot(b.x - g.st.x, b.z - g.st.z))[0]; // prettier-ignore
  g.visit({ x: n.x + n.r + 60, z: n.z, yaw: 1, pitch: 0 });
  g.st.bag.food = 9;
  // the thirty days are lived first: what comes to one in the middle of them has gone by at the end
  const { trade } = g.roads;
  for (let i = 0; i < 400 && trade.day < g.date() - 1; i++) run(5);
  run(40);
  window.town = n;
});
await part('a goose follows', () => {
  const h = comes('fond', { what: 'goose' }),
    { beside } = game.happens;
  run(150);
  const at = beside.get('mine'),
    d = Math.hypot(at.x - game.st.x, at.z - game.st.z);
  towards(at);
  const l = hand(/goose/);
  l?.act();
  const words = page();
  game.happens.H.choose(h, 'keep');
  return { ok: d < 9 && !!l, d, words };
});
await part('goose near', () => {
  run(60);
  towards(game.happens.beside.get('mine'), 2.6);
  return { ok: game.yard.farm.shown !== undefined, hands: game.errands.hands(game.st).map(h => h.label) };
});
for (const [name, kind, more] of [
  ['judge', 'judge'],
  ['cousin', 'cousin'],
  ['smell', 'smell'],
  ['copied', 'copied'],
  ['found', 'found', { what: 'boot' }],
])
  // prettier-ignore
  await part(name, `(() => {
    const h = comes('${kind}', ${JSON.stringify(more ?? {})});
    if (!h) return { ok: ${kind === 'found'}, none: true };
    run(30);
    const l = game.errands.kinds.happens.hands(game.st);
    if (!l.length) towards(h.seat ? game.needs.front(h.seat) : h.at, 2);
    const o = game.errands.kinds.happens.hands(game.st);
    return { ok: o.length > 0, hands: o.map(h => h.label), near: game.crowd.list.length };
  })()`);
// those that nobody has thought of, each way that one comes by them
for (const turn of ['stays', 'turnsup', 'both', 'wager'])
  // prettier-ignore
  await part('odd ' + turn, `(() => {
    let h = null;
    for (let i = 0; i < 60 && h?.turn !== '${turn}'; i++) h = comes('odd');
    if (h?.turn !== '${turn}') return { ok: false, got: h?.turn };
    run(100);
    const near = () => game.errands.kinds.happens.hands(game.st).filter(l => /Talk|Look at|Pick up/.test(l.label));
    if (h.seat) towards(game.needs.front(h.seat), 2);
    else towards(game.happens.beside.get('mine ' + h.id) ?? h.at, 2);
    const [l] = near();
    window.odd = l;
    return { ok: !!l, label: l?.label, far: h.at && Math.hypot(h.at.x - game.st.x, h.at.z - game.st.z), over: h.over, how: h.how, thing: h.m.one, note: game.happens.notes()[0] };
  })()`);
await part('odd page', () => {
  odd.act();
  return { ok: page().length > 2, page: page() };
});
await part('wolf cub', () => {
  const g = game;
  comes('fond', { what: 'wolf' });
  g.happens.wolves.adopt(g.happens.now);
  run(120);
  const w = g.happens.wolves.list[0],
    b = g.happens.beside.get('wolf ' + w.id);
  towards(b, 1.8);
  run(30);
  return { ok: Math.hypot(b.x - g.st.x, b.z - g.st.z) < 8, notes: g.happens.notes(), size: b.size };
});
await part('wolf grown', () => {
  const g = game,
    { wolves, beside } = g.happens;
  wolves.list[0].born -= 40;
  run(60);
  const b = beside.get('wolf ' + wolves.list[0].id);
  towards(b, 3);
  run(20);
  return { ok: b.size === 1, hands: g.errands.hands(g.st).map(h => h.label) };
});
await part('wolf in town', () => {
  const g = game;
  g.visit({ x: town.x + 5, z: town.z, yaw: 1, pitch: 0 });
  run(200);
  return { ok: g.happens.wolves.feared(town.id), near: g.st.book.wolves.near };
});
await b.close();
s.close?.();
process.exit();

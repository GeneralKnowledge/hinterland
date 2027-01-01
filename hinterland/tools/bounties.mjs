// A price on somebody's head, from the board to the rope: node hinterland/tools/bounties.mjs [names]   LOOK=folder keeps pictures.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const { LOOK } = process.env,
  only = process.argv.slice(2),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (
    await b.newContext({ viewport: LOOK ? { width: 1280, height: 800 } : { width: 640, height: 400 } })
  ).newPage();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
  console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
  if (!ok) process.exitCode = 1;
};
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text()));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
  window.run = n => {
    for (let i = 0; i < n; i++) game.update(1 / 30);
    game.tend(0.5, true);
  };
  window.hand = like => game.bounties.hands(game.st).find(h => like.test(h.label));
  window.page = () => ({
    text: [...document.querySelectorAll('.leaf:not([hidden]) p')].map(q => q.textContent),
    all: [...document.querySelectorAll('.leaf:not([hidden]) button')].map(q => q.textContent),
  });
  window.seek = find => {
    // also in those parts of a conversation that are only named (base/parley.js)
    const chips = () => [...document.querySelectorAll('.leaf:not([hidden]) .chips button')];
    let e = find();
    for (let i = 0; !e && i < chips().length; i++) (chips()[i].click(), (e = find()));
    return e;
  };
  window.press = like => {
    const q = seek(() =>
      [...document.querySelectorAll('.leaf:not([hidden]) button')].find(q => like.test(q.textContent)),
    );
    q?.click();
    return !!q;
  };
  window.stand = (x, z, yaw, pitch = -0.15) => {
    game.shell.play();
    game.visit({ x, z, yaw, pitch });
    run(8);
  };
  // A gang with a price on it, at home, by day, and the traveller d metres from its fire, looking at it.
  window.camp = (d, hour = 0.3) => {
    const g = game,
      { trade } = g.roads,
      // whichever city has most people it can send
      side = [...trade.sides].sort((a, b) => trade.s.sides[b].men - trade.s.sides[a].men)[0];
    g.life.now?.end?.();
    g.st.life = null;
    g.st.book.bounties = undefined;
    g.bounties.clear();
    g.st.T = Math.floor(g.st.T) + 1 + hour;
    g.roads.advance();
    const G = trade.s.gangs.find(q => q.men.length > 3 && !trade.s.parties.some(o => o.gang === q.id));
    for (const q of trade.s.parties.filter(o => o.after === G.id)) trade.drop(q);
    trade.want(side, G.id, 3, G.x, G.z);
    G.coin = 12;
    G.held = false;
    G.next = trade.day + 9;
    const a = 0.7;
    stand(G.x + Math.sin(a) * d, G.z + Math.cos(a) * d, a);
    window.G = G;
    window.side = side;
    return { G, side, trade };
  };
});
await p.goto(s.url + 'hinterland/index.html', { waitUntil: 'commit', timeout: 200000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
await p.evaluate(() => {
  const g = game;
  g.shell.play();
  g.weather.next = 1e9;
  g.quality.auto = false;
});
const part = async (name, f) => {
  if (only.length && !only.some(o => name.includes(o))) return;
  try {
    const { ok, ...rest } = await p.evaluate(f);
    say(ok, `${name} ${JSON.stringify(rest)}`);
  } catch (e) {
    say(false, `${name}: ${e.message}`);
  }
  if (!LOOK) return;
  await p.evaluate(() => {
    game.update(0.001);
    game.draw(true);
    game.draw(true);
  });
  await p.screenshot({
    path: path.join(LOOK, name.replace(/\W+/g, '-') + '.jpg'),
    type: 'jpeg',
    quality: 88,
  });
};

await part('fire: calling out, and sitting down', () => {
  const { G } = camp(32),
    g = game,
    call = hand(/^Call out/);
  call?.act();
  const said = document.getElementById('hint').textContent;
  // walk up to them
  const a = Math.atan2(g.st.x - G.x, g.st.z - G.z);
  stand(G.x + Math.sin(a) * 4.5, G.z + Math.cos(a) * 4.5, a);
  run(60);
  const talk = hand(/^Talk/),
    about = g.roads.people.list.filter(o => o.net?.gang === G.id).length;
  talk?.act();
  return { ok: !!call && !!talk && !g.roads.busy.size && about > 3, said, about, ...page() };
});
await part('fire: warned', () => {
  const g = game,
    { trade } = g.roads,
    was = [G.x, G.z],
    had = g.st.bag.coin;
  g.bounties.s.read[G.id] = 1;
  g.shell.play();
  hand(/^Talk/)?.act();
  const said = press(/^Say (that|what)/);
  return {
    ok: said && Math.hypot(G.x - was[0], G.z - was[1]) > 300 && g.bounties.pals(G.id),
    got: g.st.bag.coin - had,
    text: page().text,
    prices: trade.prices(G.id),
  };
});
await part('fire: one of them', () => {
  const { G } = camp(60),
    g = game;
  g.bounties.s.owes[G.id] = 1;
  stand(G.x + 2.8, G.z + 2.8, 0.78);
  hand(/^Talk/)?.act();
  const asked = press(/^Ask whether/);
  const text = page().text;
  g.shell.play();
  run(4);
  const l = g.life.hands(g.st).map(h => h.label),
    kind = g.life.now?.kind;
  return { ok: asked && kind === 'bandit' && l.length > 0, text, l };
});
await part('fire: nobody has called', () => {
  const { G } = camp(14),
    g = game;
  run(30);
  const on = g.roads.busy.size > 0;
  g.roads.people.fray.clear();
  g.roads.busy.clear();
  G.held = false;
  return { ok: on };
});
await part('rope: by night', () => {
  const g = game;
  let n = 0;
  for (; n < 8 && !g.bounties.cap; n++) {
    camp(2.7, 0.85 + 0.001 * n);
    const boss = g.roads.people.list.find(o => o.p.name === G.boss);
    if (!boss) continue;
    const a = Math.atan2(boss.x - G.x, boss.z - G.z);
    stand(boss.x + Math.sin(a) * 2.3, boss.z + Math.cos(a) * 2.3, a);
    hand(/^Put a hand/)?.act();
    g.roads.people.fray.clear();
    g.roads.busy.clear();
  }
  const C = g.bounties.cap;
  return { ok: !!C, tries: n, name: C?.name, worth: C?.worth, said: document.getElementById('hint').textContent, left: G.men.length, boss: G.boss }; // prettier-ignore
});
await part('rope: they come along', () => {
  const g = game,
    C = g.bounties.cap,
    { st } = g,
    from = { x: C.x, z: C.z };
  st.T = Math.floor(st.T) + 1.3;
  C.last = g.date();
  st.yaw = 0.7;
  g.bounties.comes = 0;
  for (let i = 0; i < 240; i++) {
    st.x += Math.sin(0.7) * 0.11;
    st.z += Math.cos(0.7) * 0.11;
    g.update(1 / 30);
  }
  st.yaw = 0.7;
  run(6);
  const o = g.roads.people.list.find(q => q.p.name === C.name),
    d = Math.hypot(C.x - st.x, C.z - st.z);
  const talk = hand(/^Talk to/);
  talk?.act();
  return {
    ok: !!o && d < 4 && Math.hypot(C.x - from.x, C.z - from.z) > 5 && !!talk,
    d,
    seen: !!o,
    ...page(),
  };
});
await part('rope: the others lie down by the road', () => {
  const g = game,
    { trade } = g.roads,
    C = g.bounties.cap,
    w = trade.nearest(G.x, G.z),
    q = trade.on(w.i, w.m);
  G.held = false;
  Object.assign(C, { x: q.x + 1, z: q.z, last: g.date() });
  stand(q.x, q.z, 0);
  Object.assign(C, { x: q.x + 1, z: q.z, last: g.date() });
  g.bounties.comes = 0.05;
  run(6);
  const p = trade.s.parties.find(o => o.gang === G.id);
  const far = p?.goal && Math.hypot(p.goal[0] - q.x, p.goal[1] - q.z);
  return { ok: !!p || w.d > 1500, way: Math.round(w.d), far, cry: g.bounties.cry(G.id) };
});
await part('board: handed over', () => {
  const g = game,
    c = g.cities.find(c => c.side === side),
    { trade } = g.roads,
    C = g.bounties.cap,
    o = c.boards?.[0] ?? c.at,
    had = g.st.bag.coin;
  for (const q of trade.s.parties.filter(o => o.gang === G.id)) trade.drop(q);
  C.last = g.date();
  Object.assign(C, { x: o.x + 1, z: o.z });
  stand(o.x + 1.2, o.z + 1.2, 0.7);
  C.last = g.date();
  Object.assign(C, { x: o.x + 1, z: o.z });
  const read = g.roads.commons?.hands?.(g.st) ?? g.edge.commons?.hands?.(g.st) ?? [];
  read.find(h => /notice/.test(h.label))?.act();
  if (!page().all.some(t => /hand/.test(t))) g.bounties.board(c, 'Nothing else.');
  const first = page(),
    done = press(/^Call the guard/);
  return { ok: done && !g.bounties.cap && g.st.bag.coin > had, got: g.st.bag.coin - had, boards: c.boards?.length, read: read.length, first, then: page().text }; // prettier-ignore
});
await part('board: said where they are', () => {
  const { G } = camp(40),
    g = game;
  run(40);
  const c = g.cities.find(c => c.side === side);
  g.bounties.board(c, 'Nothing else.');
  const told = press(/^Say where/),
    text = page().text,
    { trade } = g.roads,
    sent = trade.s.parties.filter(p => p.tip).length;
  g.shell.play();
  const { onFound } = trade;
  let found = null;
  trade.onFound = (p, G, there) => (onFound(p, G, there), (found = there));
  stand(c.at.x + 900, c.at.z + 900, 0);
  for (let i = 0; i < 70 && found === null; i++) {
    g.st.T += 0.05;
    g.roads.advance();
  }
  for (let i = 0; i < 40; i++) {
    g.st.T += 0.05;
    run(1);
    g.bounties.update(1.1);
  }
  return { ok: told && sent === 1 && found !== null, text, found, due: g.bounties.s.due, grudge: g.bounties.s.grudge, left: trade.gang(G.id)?.men.length ?? 0 }; // prettier-ignore
});
await b.close();
s.close?.();

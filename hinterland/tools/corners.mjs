// The gangs of a great city as somebody meets them: node hinterland/tools/corners.mjs [marks] [corner] [fight] [night] [music]
// marks: one of each way of wearing it, near by. corner: where they stand, their page, work for them, their cloth. fight: two lots of them run into each other. night: a house is set on fire under another's cloth.
// music: an evening they have paid for. LOOK=folder keeps pictures; CITY=1: Hartholm; SCALE=2 for finer ones.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  { LOOK, SIZE = '1280x800', CITY = '0', SCALE = '1' } = process.env,
  [width, height] = SIZE.split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  does = k => !only.length || only.includes(k);
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  },
  p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: +SCALE })).newPage(),
  look = async name =>
    LOOK && (await p.evaluate(() => (game.corners.leaf.el.hidden && game.shell.play(), game.draw(false))), await p.screenshot({ path: path.join(LOOK, name + '.png') })); // prettier-ignore
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text().slice(0, 900)));
await p.addInitScript(() => {
  window.BASE_TEST = true;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
const made = await p.evaluate(n => {
  document.getElementById('title').hidden = true;
  window.C = game.cities[+n];
  window.run = (n, dt = 1 / 30) => {
    for (let i = 0; i < n; i++) (i % 20 || game.shell.play(), game.update(dt));
  };
  // To [x, z] of the city, looking at [u, v], when its day is u gone.
  window.go = ([x, z], [tx, tz], u, pitch = -0.08) => {
    const { st } = game;
    if (u !== undefined) {
      let T = Math.floor(st.T) - 1 + u - (C.now - st.T - Math.floor(C.now - st.T));
      while (T <= st.T) T++;
      st.T = T;
    }
    game.living.settle();
    game.living.advance(game.date());
    [x, z, tx, tz] = [x + C.at.x, z + C.at.z, tx + C.at.x, tz + C.at.z];
    game.set({ x, z, yaw: Math.atan2(x - tx, z - tz), pitch });
    while (!C.built) C.tend(0, true);
    game.shell.play();
    game.weather.next = 1e9;
    st.hp = 1;
    game.tend(0, true);
    run(40);
  };
  window.press = words => {
    const b = [...document.querySelectorAll('.leaf:not([hidden]) button')].find(b => b.textContent.includes(words)); // prettier-ignore
    b?.click();
    return !!b;
  };
  window.reads = () => document.querySelector('.leaf:not([hidden])')?.innerText.replace(/\s*\n\s*/g, ' | ') ?? ''; // prettier-ignore
  window.heard = [];
  const onNews = C.onNews;
  C.onNews = (t, ...o) => (heard.push(t), onNews?.(t, ...o));
  go([0, 30], [0, 0], 0.15);
  go([0, 30], [0, 0], 0.15); // the first day may be that of a great funeral, and then nobody stands at a corner
  window.K = C.thousand.crews;
  for (let d = Math.floor(C.now) + 1, n = 0; n < 400 && K.list.length < 4; n++, d++) K.step(d);
  for (const c of K.list) c.coin += 20;
  Object.assign(K.s, { today: [], laid: {} });
  C.crewlife.anew();
  window.grown = c =>
    K.fit(c).filter(q => C.thousand.place(q) >= 0 && C.folk[C.thousand.place(q)].job !== 'child');
  window.theirs = c => C.people.list.filter(o => o.world === C.world && !o.p.street && K.of(C.thousand.who(o.p.id - 1)) === c); // prettier-ignore
  // What is on today is this and nothing else, also when the clock has just been put on.
  window.today = (x, f) => {
    K.s.laid = {};
    K.s.today = x ? [x] : [];
    C.crewlife.anew();
    f();
    if (x) delete x.done; // a night may have gone by on the way there
    K.s.laid = {};
    K.s.today = x ? [x] : [];
    C.crewlife.anew();
    run(260);
  };
  return K.list.map(c => ({ name: c.name, men: c.men.length, seen: K.fit(c).filter(q => C.thousand.place(q) >= 0 && C.folk[C.thousand.place(q)].job !== 'child').length, how: c.how, q: c.q, dear: c.dear })); // prettier-ignore
}, CITY);
console.log(made);
say(made.length >= 2, `${made.length} gangs`);
const bad = t => /undefined|NaN|null|\[object/.test(t);
if (does('marks')) {
  const l = await p.evaluate(() => {
    const had = K.list.map(c => c.how),
      q = C.crewlife.corner(K.list[0]),
      row = K.list.slice(0, 4).map(c => C.thousand.place(grown(c)[0]));
    K.list.forEach((c, i) => (c.how = ['sleeve', 'wrist', 'brow', 'neck'][i % 4]));
    // one of each, side by side
    C.crewlife.has = m => {
      const n = row.indexOf(m.i);
      return n < 0 ? null : [{ from: 0.02, till: 0.9, next: k => (k ? null : { x: q.x + (n - 1.5) * 0.9 * q.dz, z: q.z - (n - 1.5) * 0.9 * q.dx, look: [q.x + 5 * q.dx, q.z + 5 * q.dz], act: 'idle-subtle', until: 0.6 }) }]; // prettier-ignore
    };
    window.undo = () => (
      delete C.crewlife.has,
      K.list.forEach((c, i) => (c.how = had[i])),
      C.crewlife.anew()
    );
    game.st.first = true;
    today(null, () => go([q.x + 2.6 * q.dx, q.z + 2.6 * q.dz], [q.x, q.z], 0.35));
    return C.people.list.filter(o => row.includes(o.p.id - 1)).map(o => [o.p.name, o.fit?.[7] >= 2 ** 21]);
  });
  say(l.length > 1 && l.every(o => o[1]), JSON.stringify(l));
  await look('1-marks');
  await p.evaluate(() => undo());
}
if (does('corner')) {
  const r = await p.evaluate(() => {
    const c = [...K.list].sort((a, b) => b.men.length - a.men.length)[0],
      q = C.crewlife.corner(c);
    game.st.first = true;
    today(null, () => go([q.x + 4 * q.dx + 1, q.z + 4 * q.dz + 1], [q.x, q.z], 0.37));
    window.c = c;
    return { c: c.name, men: grown(c).length, seen: theirs(c).length, says: theirs(c).map(o => C.hours.says(C.folk[o.p.id - 1], 3)) }; // prettier-ignore
  });
  say(r.seen > 1, JSON.stringify(r));
  await look('2-corner');
  const t = await p.evaluate(() => {
    const [o] = theirs(c),
      l = [];
    game.st.first = false;
    game.set({ x: o.x + 1, z: o.z + 1 });
    run(2);
    Object.assign(game.st.bag, { coin: 70, food: 20 });
    c.grain = 12;
    delete c.job;
    const meets = () =>
      game.corners
        .hands(game.st)
        .sort((a, b) => a.d - b.d)[0]
        .act();
    meets();
    for (const w of ['Ask who they are', 'Buy 4', 'bread in the quarter', 'Ask for the cloth']) l.push(press(w) && reads()); // prettier-ignore
    K.trusts(c, 0.5);
    press('Ask for the cloth');
    l.push(reads(), game.corners.holds().map(x => x.text ?? x.head).join(' ')); // prettier-ignore
    for (const w of ['work for them', 'The house of', 'A fire', 'It was']) l.push(press(w) && reads());
    return { l, mine: K.yours?.name, as: c.job?.as, coin: game.st.bag.coin };
  });
  await look('3-page');
  say(t.l.every(x => x && !bad(x)) && t.mine && t.as && t.coin === 45, `${t.l.join('\n      ')}\n      ${t.mine}, ${t.as}, ${t.coin}`); // prettier-ignore
  await p.evaluate(() => press('Close'));
  say(await p.evaluate(() => (run(5), !!game.one.band)), 'whoever plays has it on');
}
if (does('fight')) {
  const r = await p.evaluate(() => {
    const [a, b] = [...K.list].sort((a, b) => b.men.length - a.men.length);
    window.X = { id: 777, how: 'fight', a: a.id, b: b.id, A: grown(a).slice(0, 5), B: grown(b).slice(0, 5), q: a.q, h: 15 }; // prettier-ignore
    const q = C.crewlife.meets(X);
    game.st.first = true;
    heard.length = 0;
    today(X, () => go([q.x + 5 * q.dx + 1.5 * q.dz, q.z + 5 * q.dz - 1.5 * q.dx], [q.x, q.z], (15 - 6) / 24 - 0.006)); // prettier-ignore
    window.aim = () => (game.set({ yaw: Math.atan2(game.st.x - C.at.x - q.x, game.st.z - C.at.z - q.z), pitch: -0.13 }), run(2)); // prettier-ignore
    aim();
    return [a.name, X.A.length, b.name, X.B.length];
  });
  await look('4-words');
  for (let n = 1; n < 12 && !(await p.evaluate(() => (run(70), aim(), X.done))); n++) if (n > 1 && n < 6) await look(`4-fight-${n}`); // prettier-ignore
  const t = await p.evaluate(() => [X.done, heard, C.trade.ledger.deeds({ kind: 'fought in the street', since: 0 }, 1).map(e => [e.crew, e.other, e.down, e.n])]); // prettier-ignore
  say(t[0] === 1 && t[1].length > 3 && t[2][0]?.[2] > 0, JSON.stringify([r, ...t]));
}
if (does('night')) {
  const u = await p.evaluate(() => {
    const [c, f] = K.list,
      job = () => (c.job = { by: { id: 'you', name: 'Somebody on foot', house: null }, to: K.court.houses[0].id, way: 'burn', day: 0, e: null, as: f.id }); // prettier-ignore
    job();
    window.N = { id: 901, how: 'job', a: c.id, A: grown(c).slice(0, 7), q: c.q, h: 21.5 };
    const q = C.crewlife.meets(N);
    game.st.first = true;
    today(N, () => (go([q.x + 4, q.z + 4], [q.x, q.z], (21.5 - 6) / 24 - 0.004), job()));
    return {
      as: f.name,
      wears: N.A.map(w => K.mark(C.thousand.place(w))?.crew.name),
      seen: theirs(c).length,
    };
  });
  await look('5-night');
  const burnt = await p.evaluate(() => {
    const n = () => C.quarter.fabric?.s.houses.filter(h => h.state === 'burnt').length,
      was = n();
    for (let i = 0; i < 12 && !N.done; i++) run(120);
    return n() - was;
  });
  say(
    u.wears.every(w => w === u.as) && u.seen > 0 && burnt > 0,
    `${JSON.stringify(u)}, ${burnt} houses burnt`,
  );
}
if (does('music')) {
  const n = await p.evaluate(() => {
    const c = [...K.list].sort((a, b) => b.men.length - a.men.length)[0],
      q = C.crewlife.corner(c);
    game.st.first = true;
    today(null, () => {
      go([q.x + 5 * q.dx + 0.5, q.z + 5 * q.dz + 0.5], [q.x, q.z], 0.53);
      c.feast = Math.floor(C.now);
    });
    run(140);
    return C.people.list.filter(o => o.world === C.world && Math.hypot(o.x - C.at.x - q.x, o.z - C.at.z - q.z) < 7).length; // prettier-ignore
  });
  say(n > 6, `${n} at the music`);
  await look('6-music');
}
await b.close();
s.close?.();

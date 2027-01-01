// A lone traveller's evening, from the hook to the drawing: node hinterland/tools/camp.mjs [names]   LOOK=folder keeps pictures.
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
  window.hand = like => {
    const st = game.st;
    return [
      ...game.angling.hands(st),
      ...(game.evening?.hands(st) ?? []),
      ...game.craft.hands(st, game.facing()),
    ].find(h => like.test(h.label));
  };
  window.stand = (x, z, yaw, pitch = -0.2) => {
    game.visit({ x, z, yaw, pitch });
    run(2);
    game.tend(0.5, true);
    run(12);
  };
  window.look = () => {
    game.update(0.001);
    game.draw(true);
    game.draw(true);
  };
});
await p.addInitScript(() => (window.only_fire = () => !!game.evening.on));
await p.goto(s.url + 'hinterland/index.html', { timeout: 120000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
await p.evaluate(() => {
  const g = game;
  g.shell.play();
  g.weather.next = 1e9;
  g.quality.auto = false;
});
const shot = async name => {
    if (!LOOK) return;
    await p.evaluate(() => look());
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
    await shot(name.replace(/\W+/g, '-'));
  };

await part('fishing: a rod', () => {
  const g = game;
  g.st.bag.wood = 3;
  g.set({ T: Math.floor(g.st.T) + 0.1 });
  g.traps.make('rod');
  run(330);
  return { ok: g.st.kit.rod === 1, kit: g.st.kit };
});
// a place on a bank with fish before it, for each kind of water
await p.evaluate(() => {
  window.bank = (x0, z0, R, want = () => true) => {
    const g = game,
      { sample, water, angling } = g;
    for (let r = 2; r < R; r += 3)
      for (let a = 0; a < 6.28; a += 0.35) {
        const x = x0 + Math.cos(a) * r,
          z = z0 + Math.sin(a) * r;
        if (water(x, z) > sample(x, z) - 0.05) continue;
        for (let yaw = 0; yaw < 6.28; yaw += 0.8) {
          Object.assign(g.st, { x, z, yaw });
          if (!angling.hands(g.st).length) continue;
          const at = [x - Math.sin(yaw) * 5.5, z - Math.cos(yaw) * 5.5];
          const near = g.shoals.homes(...at, 20).filter(q => q.kind !== 'minnow');
          if (near.length && want(near)) return { x, z, yaw };
        }
      }
    return null;
  };
  window.fish = seconds => {
    const g = game,
      { angling } = g,
      was = angling.fishes(),
      seen = {};
    angling.clear(); // whatever is still out from the last place
    // they bite at once here, or this would take as long as it does
    const { random } = Math;
    Math.random = () => 1e-6 + 0.1 * random() ** 6;
    hand(/^Cast a line$/)?.act();
    if (!angling.line) return { out: false };
    for (let i = 0; i < seconds * 30 && angling.fishes() === was; i++) {
      g.update(1 / 30);
      const s = angling.line?.state;
      if (s) seen[s] = (seen[s] ?? 0) + 1;
      if (s === 'bite' || s === 'tired') g.life.strike() || angling.strike();
      if (!s) {
        run(20);
        hand(/^Cast a line$/)?.act();
      }
    }
    Math.random = random;
    return { out: true, got: { ...g.st.bag.fish }, seen, axe: g.st.sword };
  };
});
await part('fishing: the lake', () => {
  const g = game,
    b = bank(0, 2300, 420);
  if (!b) return { ok: false, why: 'no bank' };
  stand(b.x, b.z, b.yaw);
  hand(/^Cast/)?.act();
  run(60);
  return { ok: !!g.angling.line && g.angling.word === 'Reel in', b, word: g.angling.word };
});
await part('fishing: until one bites', () => {
  const g = game;
  g.angling.w?.reel();
  run(5);
  const o = fish(60);
  run(30);
  return { ok: o.out && g.angling.fishes() > 0 && g.st.sword === 2, ...o };
});
await part('fishing: how long one waits', async () => {
  const g = game,
    { bites } = await import('./js/life/fish.js'),
    all = [];
  for (const [x, z] of [
    [0, 2300],
    [-900, 3300],
    [-2100, 4200],
    [0, 900],
    [0, -300],
    [-1500, 2900],
    [-3000, 3600],
  ]) {
    for (let k = 0; k < 40; k++) {
      const X = x + ((k * 97) % 400) - 200,
        Z = z + ((k * 61) % 400) - 200,
        l = g.shoals.homes(X, Z, 20).filter(q => q.kind !== 'minnow');
      if (!l.length || g.water(X, Z) < g.sample(X, Z) + 0.3) continue;
      const lake = { roach: 0, perch: 0, trout: 0, pike: 0 };
      for (const q of l)
        lake[q.kind === 'bream' ? 'roach' : q.kind] = {
          roach: 130,
          perch: 80,
          trout: 30,
          pike: 10,
          bream: 130,
        }[q.kind];
      const at = h =>
        Math.round(
          1 /
            bites(
              X,
              Z,
              l.map(q => (q.kind === 'bream' ? { ...q, kind: 'roach' } : q)),
              lake,
              100 + h,
              0,
              [5, 19],
            ).rate,
        );
      all.push([x, z, l[0].kind, at(0.05), at(0.35)]);
      break;
    }
  }
  return { ok: all.length > 0 && all.every(l => l[3] < 200), seconds: all.map(String) };
});
await part('fishing: a brook, a mere and the river', async () => {
  const g = game,
    { meresNear } = await import('../weald/js/shire.js'),
    { river } = await import('../valley/js/land.js'),
    got = {},
    pools = [];
  for (let x = -3000; x < 0 && pools.length < 12; x += 300)
    for (let z = 2700; z < 5000 && pools.length < 12; z += 300)
      pools.push(...(g.habitats?.near('pool', x, z, 150) ?? []).filter(p => p.r > 1.1));
  for (const [what, l] of [
    ['brook', pools],
    ['mere', meresNear(-1500, 4000, 2500)],
    ['river', [600, 300, 0, -300].map(z => ({ x: river(z), z, r: 9 }))],
  ]) {
    for (const o of l.slice(0, 14)) {
      const b = bank(o.x, o.z, Math.min(200, (o.r ?? 4) * 1.6 + 9));
      if (!b) continue;
      stand(b.x, b.z, b.yaw);
      const r = fish(50);
      got[what] = { at: [Math.round(b.x), Math.round(b.z)], n: g.angling.fishes(), out: r.out };
      break;
    }
    got[what] ??= l.length;
  }
  return { ok: Object.values(got).every(o => o.out), ...got, fish: g.st.bag.fish };
});
// ---- the fire
await part('fire: roasting', () => {
  const g = game,
    { st } = g;
  g.set({ T: Math.floor(st.T) + 0.6 });
  // a dry open place in the wood by a hut or two
  let at = null;
  for (let i = 0; i < 900 && !at; i++) {
    const x = -2600 + ((i * 97.3) % 2400),
      z = 2700 + ((i * 61.7) % 2400);
    if (
      g.water(x, z) > g.sample(x, z) - 0.4 ||
      g.solid(x, z, 3) ||
      Math.abs(g.sample(x + 3, z) - g.sample(x - 3, z)) > 0.8
    )
      continue;
    if (g.evening.who(x, z).length > 1) at = { x, z };
  }
  if (!at) return { ok: false, why: 'nowhere' };
  stand(at.x, at.z, 0);
  g.st.bag.wood = 5;
  g.angling.keep({ trout: 2, roach: 1 });
  const p = g.craft.plans().find(q => q.kind === 'fire');
  if (p.why) return { ok: false, why: p.why };
  p.act();
  run(50);
  g.st.hp = 0.5;
  const label = hand(/^Roast/)?.label;
  hand(/^Roast/)?.act();
  run(100);
  return {
    ok: label === 'Roast the trout' && g.evening.sit?.phase === 'roast' && !!g.evening.stick.visible,
    label,
    sit: g.evening.sit,
    could: g.evening.who(at.x, at.z).map(o => `${o.sort} ${o.p.name} ${o.near.toFixed(2)}`),
  };
});
await part('fire: eating', () => {
  const g = game;
  run(230);
  const mid = g.evening.sit?.phase;
  window.eats = true;
  return { ok: mid === 'eat', mid };
});
await part('fire: somebody comes', () => {
  const g = game,
    { evening, st } = g;
  run(180);
  const hp = st.hp;
  delete st.book.evening.date;
  // whichever evening it is: the first who could come does
  if (!evening.on) evening.comes(g.ledger.made(st.x, st.z, 30, 'fire')[0], evening.who(st.x, st.z)[0]);
  const seen = [];
  for (let i = 0; i < 1500 && evening.on?.phase === 'comes'; i++) g.update(1 / 30);
  run(5);
  return {
    ok: evening.on?.phase === 'asks' && !!hand(/^Let them/),
    hp,
    sort: evening.on?.sort,
    name: evening.on?.p.name,
    phase: evening.on?.phase,
    seen,
  };
});
await part('fire: sharing', () => {
  const g = game,
    { evening } = g;
  hand(/^Let them/)?.act();
  for (let i = 0; i < 700 && !evening.on?.down; i++) g.update(1 / 30);
  const label = hand(/^Share/)?.label;
  hand(/^Share/)?.act();
  run(60);
  return { ok: evening.on?.down && !!evening.on.shared && !!hand(/^Talk/), label, fish: g.st.bag.fish };
});
await part('fire: talk', () => {
  hand(/^Talk/)?.act();
  const said = [];
  for (let i = 0; i < 9; i++) {
    const b = [...document.querySelectorAll('.leaf:not([hidden]) button')].find(b =>
      /^Ask what/.test(b.textContent),
    );
    if (!b) break;
    b.click();
    said.push(document.querySelector('.leaf:not([hidden]) p').textContent);
  }
  return {
    ok: said.length > 1,
    said,
    left: [...document.querySelectorAll('.leaf:not([hidden]) button')].map(b => b.textContent),
  };
});
await part('fire: a drawing of them', () => {
  const g = game,
    { evening, journal } = g,
    n = journal.s.pages.length,
    press = like =>
      [...document.querySelectorAll('.leaf:not([hidden]) button')]
        .find(b => like.test(b.textContent))
        ?.click();
  if (g.shell.playing) hand(/^Talk/)?.act();
  press(/^Draw /);
  const { folio } = journal;
  cancelAnimationFrame(folio.raf);
  folio.open(folio.at);
  return {
    ok: !folio.el.hidden && journal.s.pages.length === n + 1,
    line: journal.s.pages.at(-1).line,
    on: evening.on?.phase,
  };
});
await part('fire: given away', () => {
  const g = game,
    { journal } = g,
    said = () => document.querySelector('.leaf:not([hidden]) p').textContent,
    press = like =>
      [...document.querySelectorAll('.leaf:not([hidden]) button')]
        .find(b => like.test(b.textContent))
        ?.click();
  g.shell.play();
  hand(/^Talk/)?.act();
  press(/^Show them/);
  const a = said();
  press(/^Tear it out/);
  return {
    ok: journal.s.given.length === 1 && !journal.s.pages.length,
    a,
    b: said(),
    home: journal.s.given[0]?.home,
  };
});
await part('fire: the morning after', async () => {
  const g = game,
    { on } = g.evening;
  g.shell.play();
  const was = structuredClone([g.st.bag, g.st.kit]);
  g.set({ T: Math.floor(g.st.T) + 1.03 });
  run(3);
  return {
    ok: !g.evening.on && !!g.st.book.evening.met[on.id],
    met: g.st.book.evening.met,
    was,
    now: [g.st.bag, g.st.kit],
  };
});
// ---- the journal
await part('journal: drawing', () => {
  const g = game;
  if (!only_fire()) {
    g.st.kit.rod = 1;
    const b = bank(0, 2300, 420);
    stand(b.x, b.z, b.yaw);
    g.set({ T: Math.floor(g.st.T) + 0.1 });
    run(5);
  }
  const t = performance.now();
  g.journal.draw();
  const ms = performance.now() - t,
    { folio, s } = g.journal;
  cancelAnimationFrame(folio.raf);
  folio.upto = 0.5;
  folio.draw();
  return {
    ok: s.pages.length > 0 && !folio.el.hidden && !g.st.first,
    ms,
    long: s.pages.at(-1).d.length,
    lines: folio.d.lines.length,
    line: s.pages.at(-1).line,
    small: folio.small.textContent,
  };
});
await part('journal: finished', () => {
  const { folio } = game.journal;
  folio.open(folio.at);
  return { ok: folio.upto === 1, buttons: [...folio.row.children].map(b => b.textContent) };
});
if (!only.length || 'journal: by hand'.includes(only[0])) {
  const c = await p.evaluate(() => {
    const r = game.journal.folio.paper.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height];
  });
  await p.mouse.move(c[0] + c[2] * 0.3, c[1] + c[3] * 0.4);
  await p.mouse.down();
  for (let i = 0; i <= 20; i++)
    await p.mouse.move(c[0] + c[2] * (0.3 + 0.02 * i), c[1] + c[3] * (0.4 + 0.1 * Math.sin(i * 0.5)));
  await p.mouse.up();
}
await part('journal: by hand', () => {
  const { folio, s } = game.journal,
    a = s.pages.at(-1).hand;
  const rub = [...folio.row.children].find(b => /^Rub/.test(b.textContent));
  rub?.click();
  return { ok: a === 1 && s.pages.at(-1).hand === 0, a };
});
await part('journal: leaves', () => {
  const { journal } = game,
    { folio, s } = journal,
    press = like => [...folio.row.children].find(b => like.test(b.textContent))?.click();
  press(/^An empty/);
  const n = s.pages.length;
  press(/^The page before/);
  const at = folio.at;
  press(/^The next/);
  press(/^Tear/);
  const kept = JSON.parse(JSON.stringify(game.st.book.journal)).pages.length;
  game.shell.play();
  return { ok: at === n - 2 && kept === n - 1 && game.shell.playing, n, at, kept };
});
// ---- those who draw
await part('homes: who draws', () => {
  const g = game,
    { artists } = g,
    got = [];
  window.walls = [];
  const go = (what, l, kin, at) => {
    let n = 0;
    for (const o of l) {
      const w = artists.wall(at(o).id, () => ({ kin: kin(o), at: at(o), all: l.flatMap(kin) }));
      if (w.shown.length) walls.push({ what, at: at(o), w });
      n += w.shown.length;
    }
    got.push(`${what}: ${n} in ${l.length} houses`);
  };
  for (const c of g.cities) {
    const S = c.street?.street;
    if (S)
      go(
        c.name,
        S.houses.filter(h => h.home !== null),
        h => artists.street(c, h),
        h => ({ id: `${c.name}:${h.home}`, x: c.at.x, z: c.at.z, place: c.name, city: true }),
      );
  }
  const farms = Object.entries(g.farms.life.s.at).flatMap(([id, A]) =>
    A.homes.map(h => ({ h, id, s: g.farms.life.site?.[id] })),
  );
  go(
    'farms',
    farms,
    o => artists.farm(o.h),
    o => ({ id: `${o.id}/${o.h.i}`, x: o.s?.x ?? 0, z: o.s?.z ?? 0 }),
  );
  return {
    ok: walls.length > 2,
    got,
    lines: walls.flatMap(o => o.w.shown.map(s => `${s.by}: ${s.o.kind}, ${s.o.line}`)),
  };
});
await part('homes: a village', async () => {
  const g = game,
    { shire } = await import('../weald/js/shire.js'),
    { TOWN } = await import('./js/village.js'),
    [x, z] = shire(-1, 1).set.places[TOWN].at;
  stand(x + 6, z + 6, 0);
  run(20);
  const homes = g.woods.homes.list.filter(h => Math.hypot(h.x - x, h.z - z) < 900),
    { dweller } = await import('./js/dweller.js'),
    l = [];
  for (const h of homes)
    for (let i = 0; i < h.world.s.places[h.id].houses; i++) {
      const p = h.plots[i];
      if (!p) continue;
      // the door, from the square before it
      const X = h.x + p.x - Math.sin(p.yaw) * (p.d / 2 + 1.1),
        Z = h.z + p.z - Math.cos(p.yaw) * (p.d / 2 + 1.1);
      const { people } = dweller(g, h, i, false);
      if (!people?.length) continue;
      const kin = g.artists.village(h.world, people),
        w = g.artists.wall(`${h.id}/${i}`, () => ({
          kin,
          at: { x: h.x, z: h.z, place: h.id },
          all: g.artists.village(h.world, h.world.at(h.id)),
        }));
      if (w.shown.length)
        l.push({
          X,
          Z,
          yaw: p.yaw + Math.PI,
          n: w.shown.length,
          lines: w.shown.map(s => `${s.by}: ${s.o.kind}, ${s.o.line}`),
        });
    }
  window.homed = l.sort((a, b) => b.n - a.n);
  return { ok: l.length > 0, places: homes.map(h => h.id), l: l.map(o => o.lines) };
});
await part('homes: on the wall', async () => {
  const g = game;
  for (const o of homed) {
    stand(o.X, o.Z, o.yaw, 0);
    const d = g.indoors.hands(g.st).find(h => h.label === 'Open the door');
    if (!d) continue;
    d.act();
    run(30);
    const n = g.indoors.now,
      p = n.parts.flatMap(q => q.plan.items).find(q => q.kind === 'picture');
    if (!p) continue;
    // into the middle of the room, and towards it
    const a = [p.x - Math.sin(p.yaw) * 1.25, p.z - Math.cos(p.yaw) * 1.25],
      [x, z] = g.indoors.place(...a),
      [X, Z] = g.indoors.place(p.x, p.z);
    g.view(true);
    Object.assign(g.st, { x, z, y: n.h.d.y, yaw: Math.atan2(x - X, z - Z), pitch: -0.12 });
    run(20);
    const h = g.artists.hands(g.st).find(q => /^Look at the/.test(q.label));
    window.wall = h;
    // the sheets are drawn one by one: until the ink is on all of them
    const due = n.parts.flatMap(q => (q.solids ? q.plan.items : [])).filter(q => q.kind === 'picture').length;
    for (let i = 0; i < 40 && (g.gallery.up?.l.length ?? 0) < due; i++) {
      for (let k = 0; k < 8; k++) g.gallery.update(); // as every picture does (game/frame.js)
      await new Promise(r => setTimeout(r, 50));
    }
    g.draw(true);
    return {
      ok: !!h && g.gallery.up?.l.length === due,
      inked: [g.gallery.up?.l.length, due],
      inside: g.indoors.inside,
      lines: o.lines,
      items: n.parts.map(q => q.plan.items.filter(i => i.kind === 'picture').length),
    };
  }
  return { ok: false, tried: homed.length };
});
await part('homes: closely', () => {
  wall?.act();
  const { other } = game.journal;
  return {
    ok: !other.el.hidden && other.d.lines.length > 30,
    told: other.told.textContent,
    small: other.small.textContent,
  };
});
await part('homes: somebody’s own journal', () => {
  const g = game;
  g.shell.play();
  g.view(false);
  const w = walls.find(o => o.w.shown[0]?.by && o.what !== 'farms') ?? walls[0],
    { artists } = g,
    c = g.cities.find(c => c.name === w.what),
    h = c && c.street.street.houses.find(h => `${c.name}:${h.home}` === w.at.id),
    kin = h ? artists.street(c, h) : [],
    me = kin.find(p => artists.can(p.key, p.age));
  if (!me) return { ok: false };
  artists.opens(me, kin, { x: c.at.x, z: c.at.z, home: w.at.id, city: true });
  const { other } = g.journal;
  return {
    ok: !other.el.hidden && other.pages().length > 0,
    title: other.head.textContent,
    n: other.pages().length,
    told: other.told.textContent,
  };
});
await b.close();
s.close?.();

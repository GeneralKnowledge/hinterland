// A city that people from the wood have taken, as one walks through it: node hinterland/tools/conquest.mjs [throne] [square] [gate] [puppet]
// The strongest people of the world that is open calls the others, and is let in (the storm itself is base/conquest.js, and tests/conquest.test.mjs). throne: the seat and whoever
// stands round it; square: the fire on the market at night; gate: who stands guard there. puppet: with the ruler's own child on the seat. LOOK=folder keeps pictures; CITY=1: Hartholm.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  { LOOK, SIZE = '1280x720', CITY = 1 } = process.env,
  [width, height] = SIZE.split('x').map(Number),
  want = k => !only.filter(o => o !== 'puppet').length || only.includes(k),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  };
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const p = await (
  await b.newContext({ viewport: { width, height }, deviceScaleFactor: LOOK ? 2 : 1 })
).newPage();
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text().slice(0, 900)));
await p.addInitScript(() => {
  window.BASE_TEST = true;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 90000,
});
const has = await p.evaluate(
  ({ CITY, puppet }) => {
    document.getElementById('title').hidden = true;
    const C = (window.C = game.cities[+CITY]),
      T = C.trade,
      q = T.conquest,
      b = T.bands.list.filter(b => b.men.length > 5 && !b.first && b.folk).sort((x, y) => y.folk.admire.force - x.folk.admire.force)[0]; // prettier-ignore
    window.run = (n, dt = 1 / 30) => {
      for (let i = 0; i < n; i++) game.update(dt);
    };
    window.stand = (x, z, tx, tz, hour, pitch = 0) => {
      const { st } = game;
      st.T = Math.floor(st.T) + hour;
      game.set({ x: C.at.x + x, z: C.at.z + z, yaw: Math.atan2(x - tx, z - tz), pitch });
      game.shell.play();
      game.weather.next = 1e9;
      st.hp = 1;
      game.tend(0, true);
      run(40);
    };
    q.calls(b, C.side);
    (b.lore ??= {}).clerk = puppet ? 1 : 0;
    for (const o of T.bands.list) if (o !== b && T.s.horde.men.length < 30) for (const m of o.men.slice(1)) ((m.out = 'horde'), T.s.horde.men.push({ ...T.man(2, { n: m.n }), i: m.i, of: o.id })); // prettier-ignore
    const heir = q.heirs(C.side)[0];
    if (puppet && heir) q.takesHeir(heir);
    const Y = q.takes(q.marches());
    Y.night = 'every';
    return Y && { name: Y.name, men: Y.men, puppet: !!Y.puppet, of: C.books.men };
  },
  { CITY, puppet: only.includes('puppet') },
);
say(has, `they have the city: ${JSON.stringify(has)}`);
const see = async name => {
  const n = await p.evaluate(() => C.people.list.filter(o => !o.dead && o.d < 30 && C.folk[o.p.id - 1]?.p === o.p && C.yoke.theirs(C.folk[o.p.id - 1])).length); // prettier-ignore
  say(n > 0, `${name}: ${n} of theirs close by`);
  if (LOOK) await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
if (want('throne')) {
  await p.evaluate(() => {
    const S = C.site.place('seat'),
      a = C.site.from(S, -3, S.deep / 2 + 9),
      t = C.site.from(S, 0, S.deep / 2);
    stand(...a, ...t, 0.42, 0.05);
  });
  await see('posts');
  await p.evaluate(() => {
    const m = C.folk[999],
      w = {};
    C.where(m, C.now, w);
    const S = C.site.place('seat'),
      [x, z] = [w.x - C.at.x, w.z - C.at.z];
    const f = C.site.from(S, 0, 1),
      g = C.site.from(S, 0, 0),
      d = [f[0] - g[0], f[1] - g[1]];
    stand(x + d[0] * 2.6 + d[1] * 2.2, z + d[1] * 2.6 - d[0] * 2.2, x - d[1] * 1.4, z + d[0] * 1.4, 0.42);
  });
  await see('throne');
  const said = await p.evaluate(() => [0, 1, 2].map(n => C.yoke.says(C.folk[999], n)));
  say(said.every(Boolean), 'on the seat: ' + said.join(' | '));
}
if (want('square')) {
  await p.evaluate(() => {
    const F = C.yoke.fire;
    stand(F.x + 9, F.z + 7, F.x, F.z, 0.76);
    run(30);
  });
  await see('square');
}
if (want('gate')) {
  await p.evaluate(() => {
    const G = C.site.gates[0],
      a = G.at(17, 2),
      t = G.at(0, 0);
    stand(...a, ...t, 0.4);
  });
  await see('gate');
}
const lines = await p.evaluate(() => {
  const l = [];
  C.yoke.lines(l, C.folk[500]);
  return l;
});
say(lines.length && !/undefined|null|NaN/.test(lines.join()), 'said in the street: ' + lines.join(' | '));
await b.close();
s.close?.();
process.exit();

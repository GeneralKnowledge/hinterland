// A village whose land belongs to a great house (lives/lords.js), as one sees it: LOOK=folder node hinterland/tools/lordlook.mjs [step] [noon] [knot] [round] [talk]
// Birchholt is made to have been like that always. PLACE=3: Ashcote. SIZE=1280x720.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  { LOOK, SIZE = '1280x720', PLACE = '2' } = process.env,
  [width, height] = SIZE.split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  },
  p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: LOOK ? 2 : 1 })).newPage(),
  wants = k => !only.length || only.includes(k);
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text().slice(0, 900)));
await p.addInitScript(() => (window.BASE_TEST = true));
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 90000,
});
const made = await p.evaluate(PLACE => {
  document.getElementById('title').hidden = true;
  document.head.insertAdjacentHTML(
    'beforeend',
    '<style>.bare > :not(canvas) { opacity: 0 !important }</style>',
  );
  game.st.T += 3;
  window.run = (n, dt = 1 / 30) => {
    for (let i = 0; i < n; i++) game.update(dt);
  };
  const V = game.village,
    L = V.book,
    T = game.roads.trade,
    node = 'wood:-1,1:' + PLACE,
    B = T.court(T.s.nodes[node].side).bound,
    o = B.court.houses[0];
  Object.assign(B.s, { law: { by: null, name: null, since: -4000 } });
  B.s.land[node] = [o.id, 0, true];
  window.at = PLACE === '2' ? L.at.town : L.at.village;
  window.id = '-1,1:' + PLACE;
  // to the hour u of a day on which the steward goes round, or not; then seen from a little above, where most of them are
  window.before = (u, due, who, word) => {
    if (word) B.s.word = word;
    const { st } = game,
      stand = (x, z, yaw = 0, pitch = 0) => {
        game.set({ x, z, yaw, pitch });
        game.shell.play();
        game.weather.next = 1e9;
        st.hp = 1;
        game.tend(0, true);
        run(20);
      };
    st.T = Math.floor(st.T) + 2 + u; // a day for the city to say so, and one for the village
    while (!!due !== !(Math.floor(game.date() - V.from) % 8)) st.T++;
    const { x, z } = V.door(L.lords.houses(at)[0]);
    stand(x + 20, z + 20);
    game.living.advance(game.date()); // the days that have gone by, for everybody
    for (let i = 0; i < 99 && !(V.tend(), V.told); i++) run(1);
    run(60);
    const steward = L.lords.steward(at),
      num = q => q && 50000 + +q.slice(1),
      l = game.woods.people.list.filter(o => !o.dead && o.p.id >= 50000),
      bound = l.filter(o => o.p.bound !== undefined),
      of = who === 'steward' ? l.filter(o => o.p.id === num(steward)) : bound,
      m = of.map(o => [o, of.filter(q => Math.hypot(q.x - o.x, q.z - o.z) < 5).length]).sort((a, b) => b[1] - a[1])[0]; // prettier-ignore
    if (m) {
      const [o] = m,
        R = who === 'steward' ? 6 : 8,
        h = V.door(L.home(steward)),
        // from where the door is not behind one
        a = who === 'steward' ? (o.yaw ?? 0) + 2.2 : Math.atan2(o.x - h.x, o.z - h.z) + 0.5,
        cx = o.x + R * Math.sin(a),
        cz = o.z + R * Math.cos(a);
      stand(cx + Math.sin(a), cz + Math.cos(a), a, -0.1);
      game.stage.looks = { x: cx, y: (o.y ?? st.y) + 2.9, z: cz, yaw: a, pitch: -0.24 };
      document.body.classList.add('bare');
    }
    return { at: L.lords.of(at), land: B.s.land[node], day: L.b.day, today: V.today, all: l.length, bound: bound.length, near: bound.filter(q => m && Math.hypot(q.x - m[0].x, q.z - m[0].z) < 6).length, does: m?.[0].doing ?? m?.[0].now ?? null }; // prettier-ignore
  };
  return { house: o.name, node, side: T.s.nodes[node].side };
}, PLACE);
say(true, JSON.stringify(made));
const look = async name => {
  if (!LOOK) return;
  await p.evaluate(() => (game.update(0.001), game.draw(true)));
  await p.screenshot({ path: path.join(LOOK, name + '.jpg'), type: 'jpeg', quality: 88 });
};
for (const [name, u, due, who, word] of [
  ['step', 0.309, false, 'bound', 'breadfolk'],
  ['noon', 0.335, false, 'bound', 'breadfolk'],
  ['knot', 0.614, false, 'bound', 'the bound'],
  ['round', 0.2, true, 'steward'],
]) {
  if (!wants(name)) continue;
  const r = await p.evaluate(a => before(...a), [u, due, who, word]);
  say(who !== 'bound' || r.bound > 4, `${name}: ${JSON.stringify(r)}`);
  await look(name);
}
if (wants('talk')) {
  await p.evaluate(() => document.body.classList.remove('bare'));
  for (const who of ['bound', 'steward']) {
    const t = await p.evaluate(who => {
      if (!game.village.L.lords.of(at)) before(0.2, false, 'bound');
      const { L } = game.village,
        q = who === 'steward' ? L.lords.steward(at) : L.grown().find(p => L.lords.bound(p) && L.b.place(p) === at && L.head(L.home(p)) === p); // prettier-ignore
      game.st.bag.coin = 200;
      game.village.talk(q);
      const t = [...document.querySelectorAll('button, a, [role=button], span, p, div')].filter(o => o.textContent.trim() === 'Whose land it is').at(-1); // prettier-ignore
      t?.closest('button')?.click() ?? t?.click();
      return document.body.innerText.match(/Whose land it is[^]{0,500}/gi)?.at(-1) ?? null;
    }, who);
    say(!!t, `${who}: ${t}`);
    await look('talk-' + who);
  }
}
await b.close();
s.close?.();

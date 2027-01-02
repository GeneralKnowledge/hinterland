// Is it the same world wherever the traveller stands? Puts somebody who does nothing in one place for some days, and then the same world again with them in another, with
// other luck. Whatever is saved about people, houses, stores and news has to be the same to the last coin. (Fights the traveller stands beside are decided by the
// bodies one sees, on purpose; here nobody is let near one.)
// FINE=10 goes on by a tenth of an hour, as it is while somebody plays: then the roads are not at the hour either (js/wayfarers.js advance).
//   node hinterland/tools/parked.mjs [days=5] [nowhere,meridian,hartholm,birchholt,desert,valley]
// WAR=1 lets a war begin on the first day.
// SWORN=1 has sworn brothers in it who have been there for a generation (base/sworn.js); then there is one more place, `seat`, before their gate.
// Give it eight days or more after a change to the cities: only then have houses come and gone in both.
import { serve, browser } from '../../base/tools/browser.mjs';
import path from 'node:path';
const FINE = +(process.env.FINE ?? 1),
  days = +(process.argv[2] ?? 5),
  PLACES = process.argv[3]?.split(',') ?? [
    'nowhere',
    'meridian',
    'hartholm',
    'birchholt',
    'desert',
    'valley',
  ],
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
async function lives(where, n) {
  const p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
  p.on('pageerror', e => console.error(where, e.stack));
  await p.addInitScript(n => {
    window.BASE_TEST = true;
    window.BASE_DETAIL = 64;
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
      WebGL2RenderingContext.prototype[k] = () => {}; // nobody looks
    let q = 4711;
    Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
    window.luck = () => (q = 1000 + n);
  }, n);
  await p.goto(s.url + 'hinterland/index.html', { timeout: 240000 });
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
    timeout: 240000,
  });
  console.error(where, 'opened');
  const out = await p.evaluate(
    async ([where, days, fine, war, sworn]) => {
      document.getElementById('title').hidden = true;
      const g = window.game,
        { st } = g,
        [M, H] = g.cities,
        T = g.roads.trade,
        by = f => T.set.nodes.find(f),
        near = (n, d = 60) => ({ x: n.x + d, z: n.z + d });
      g.shell.play();
      T.near = () => false;
      if (sworn) {
        const W = T.sworn,
          was = W.r;
        let k = 0;
        Object.assign(T.s.sworn, { list: [], letters: [], from: undefined });
        W.r = () => (k++ ? 0.6 : 0);
        W.dawn();
        W.r = was;
      }
      const spot = {
        seat: () => near(T.s.sworn.list[0].seat, 30),
        nowhere: () => ({ x: st.x, z: st.z }),
        meridian: () => ({ x: M.at.x, z: M.at.z }),
        hartholm: () => ({ x: H.at.x, z: H.at.z }),
        birchholt: () => near(by(n => n.id === 'wood:-1,1:2')),
        valley: () => near(by(n => n.id.startsWith('vale:'))),
        desert: () => near(T.set.nodes.filter(n => n.kind === 'town').sort((a, b) => Math.hypot(b.x - M.at.x, b.z - M.at.z) - Math.hypot(a.x - M.at.x, a.z - M.at.z))[0], 300),
      }[where](); // prettier-ignore
      g.living.settle();
      window.luck();
      if (war) T.declare(...T.sides);
      const all = () =>
          JSON.parse(JSON.stringify({ book: g.ledger.s, ...g.worlds() }), (k, v) =>
            typeof v === 'string' && /^\{["}]/.test(v) ? JSON.parse(v) : v,
          ),
        first = all();
      g.visit({ ...spot, yaw: 0, pitch: 0 }, { unseen: true });
      let ms = 0,
        most = 0;
      for (let i = 0; i < days * 24 * fine; i++) {
        st.T += 1 / 24 / fine;
        st.hp = 1;
        for (const q of g.folk()) q.tend(1, false);
        const t = performance.now();
        if (fine > 1) g.roads.advance();
        else g.living.advance(g.date());
        const d = performance.now() - t;
        ms += d;
        most = Math.max(most, d);
        if (i % (24 * fine) === 0) await new Promise(r => setTimeout(r));
      }
      // to the next full hour: in the middle of one, the street that is watched is some minutes ahead, as it should be
      if (fine > 1) {
        st.T += Math.ceil(g.date() * 24) / 24 - g.date() + 1e-6;
        g.roads.advance();
      }
      return { ms: ms / days, most, first, date: g.date(), all: all() };
    },
    [where, days, FINE, !!process.env.WAR, !!process.env.SWORN],
  );
  console.error(where, 'done');
  await p.context().close();
  return out;
}
const got = {};
for (let i = 0; i < PLACES.length; i += 3)
  await Promise.all(PLACES.slice(i, i + 3).map(async (w, k) => (got[w] = await lives(w, 77 * (i + k)))));
await b.close();
s.close();
// where two of them part, with the paths that differ
const MINE = /^(paths|fallen|stains)$/; // what feet and hands have done to the ground
const LOOKS = /^(stage|grown)$/; // of a broken cart: how it was drawn when somebody last saw it (js/wrecks.js look)
const HOUR = process.env.EXACT ? 0 : 0.05; // whoever is watched does within the hour what the others do at the end of it
function parts(a, b, at = [], out = []) {
  if (Object.is(a, b) || Math.abs(a - b) < HOUR) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
      if (
        (at.length || !MINE.test(k)) &&
        !(at.length === 1 && /^(ashlar|weald)$/.test(at[0]) && !/^(0,1|-1,1|village)$/.test(k)) &&
        !(at[0] === 'book' && at[1] === 'lands') &&
        !(LOOKS.test(k) && (a.kind ?? b.kind) === 'wreck')
      )
        parts(a[k], b[k], [...at, k], out);
  } else out.push([at, a, b]);
  return out;
}
// What a street writes down, without the order within a day: where somebody watches, a note is made at its minute, elsewhere at the end of the hour, and one from outside,
// such as a letter, comes before or after it. What is in the notes has to be the same.
if (!process.env.EXACT)
  for (const w of PLACES)
    for (const o of [got[w].first, got[w].all])
      for (const c of Object.values(o.cities ?? {})) {
        const log = c?.street?.log;
        if (!log?.rows) continue;
        const l = log.rows.map(([k, ...v]) => Object.fromEntries(log.kinds[k].map((n, i) => [n, v[i]]))),
          kind = new Map(l.map(e => [e.id, e.kind]));
        c.street.log = l.map(({ id, day, why, ...e }) => JSON.stringify({ day: Math.floor(day), ...e, why: why.map(i => kind.get(i)) })).sort(); // prettier-ignore
      }
let bad = 0;
for (const w of PLACES.slice(1)) {
  const l = parts(got[PLACES[0]].first, got[w].first);
  if (l.length)
    console.log(
      `${w} begins with ${l.length} differences: ${l
        .slice(0, 4)
        .map(
          ([at, a, b]) =>
            `${at.join('.')}: ${JSON.stringify(a)?.slice(0, 40)} / ${JSON.stringify(b)?.slice(0, 40)}`,
        )
        .join('; ')}`,
    );
}
for (const w of PLACES) {
  const l = w === PLACES[0] ? [] : parts(got[PLACES[0]].all, got[w].all),
    by = {};
  for (const [at, a, b] of l)
    (by[at.slice(0, 3).join('.')] ??= []).push(
      `${at.slice(3).join('.')}: ${JSON.stringify(a)?.slice(0, 50)} / ${JSON.stringify(b)?.slice(0, 50)}`,
    );
  bad += l.length;
  console.log(
    `${w}: ${l.length} differences, ${got[w].ms.toFixed(0)} ms a day, ${got[w].most.toFixed(0)} ms the longest hour`,
  );
  for (const k in by) console.log(`   ${k} (${by[k].length}) ${by[k].slice(0, 2).join('; ')}`);
}
console.log(bad ? 'It is NOT the same world everywhere.' : 'The same world wherever one stands.');
process.exit(bad ? 1 : 0);

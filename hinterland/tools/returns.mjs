// Who knows somebody who comes home after years in the wild? node hinterland/tools/returns.mjs [world=1] [years=3]
// In a world that nobody plays, four people who have a family leave their homes and go to live with a wild band: two of Birchholt or Ashcote, one of a town in the
// forest or the desert, and one of a farm. The first of the village quarrels with a brother or a sister before that, where there is one; the family of the second
// does not live to see them again. Years later whoever is still alive out there goes home, and everybody is asked.
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const [seed = 1, years = 3] = process.argv.slice(2).map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
p.on('pageerror', e => console.error(e.stack));
await p.addInitScript(seed => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 32;
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; // prettier-ignore
  let q = 4711 + seed;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
}, seed);
await p.goto(s.url + 'hinterland/index.html', { timeout: 240000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
const go = days =>
  p.evaluate(async days => {
    const g = window.game;
    for (let h = 0; h < days * 24; h++) {
      g.st.T += 1 / 24;
      g.st.hp = 1;
      g.living.advance(g.date());
      if (h % 24 === 0) await new Promise(r => setTimeout(r));
    }
  }, days);
await p.evaluate(seed => {
  const g = window.game;
  document.getElementById('title').hidden = true;
  g.afresh(seed);
  g.living.settle();
  g.shell.play();
  g.roads.trade.near = () => false;
}, seed);
await go(6);
const out = await p.evaluate(() => {
  const g = window.game,
    T = g.roads.trade,
    R = T.residents,
    { L, b } = g.village,
    say = [],
    name = id => R.person(id)?.name ?? b.w.people.find(q => q.id === id)?.name,
    can = (node, f = () => true) => (R.at(node) ?? []).filter(q => q.adult && q.years < 45 && q.free && f(q)),
    kin = id => R.from.map(({ at }) => at.self?.(id)).find(Boolean)?.kin ?? {},
    has = (id, is) => Object.values(kin(id)).includes(is),
    wild = [];
  const home = ['wood:-1,1:2', 'wood:-1,1:3'].flatMap(n => can(n)),
    one = home.find(q => has(q.id, 'wed') && has(q.id, 'sibling')) ?? home.find(q => has(q.id, 'sibling')) ?? home[0],
    two = home.find(q => q.house !== one.house && has(q.id, 'parent') && ![one.id, ...Object.keys(kin(one.id))].some(k => k === q.id || k in kin(q.id))) ?? home.find(q => q.house !== one.house), // prettier-ignore
    town = T.set.nodes.filter(n => n.kind === 'town' && !n.own).flatMap(n => can(n.id, q => has(q.id, 'wed')))[0],
    farm = T.set.nodes.filter(n => n.kind === 'farm').flatMap(n => can(n.id, q => has(q.id, 'parent')))[0],
    bands = T.bands.list.filter(q => !q.holds).sort((x, y) => y.men.length - x.men.length);
  const sib = Object.keys(kin(one.id)).find(k => kin(one.id)[k] === 'sibling');
  if (sib) {
    const e = b.tell('quarrel', { by: one.id, to: sib, place: b.place(one.id), what: 'the field', w: 2 });
    L.hear(sib, e);
    L.shift(sib, one.id, -0.5, e);
  }
  if (sib) say.push(`${one.name} and ${name(sib)} have quarrelled.`);
  for (const [what, q] of Object.entries({ 'with a family': one, 'whose family dies': two, 'of a town': town, 'of a farm': farm })) {
    if (!q) continue;
    const o = { what, id: q.id, name: q.name, node: q.node, house: q.house, post: q.post, kin: kin(q.id), names: {}, feel: {} }; // prettier-ignore
    for (const k in o.kin) {
      o.names[k] = name(k);
      if (/^p\d/.test(k)) o.feel[k] = [L.feel(k, q.id), L.feel(q.id, k)];
    }
    o.i = T.bands.fetches(q, 'hungry').i;
    const B = bands[wild.length % Math.max(1, Math.min(2, bands.length))],
      m = { ...T.man(1, { n: o.name }), i: o.i, from: o.node, why: 'hungry', since: Math.floor(T.day) };
    B.men.push(m);
    o.band = B.id;
    wild.push(o);
    say.push(`${o.name}, ${what} (${T.node[o.node].name}), goes to live with ${B.name}. At home: ${Object.keys(o.kin).map(k => `${o.names[k]} (${o.kin[k]})`).join(', ') || 'nobody'}.`); // prettier-ignore
  }
  const t = wild[1];
  for (const k in t.kin) if (b.is(k)) L.die(k, 'illness', []);
  say.push(`The family of ${t.name} falls ill and dies: ${Object.values(t.names).join(', ')}.`);
  window.wild = wild;
  return say;
});
console.log(out.join('\n'));
for (let y = 0; y < years * 4; y++) await go(24);
console.log(`\n${years} years later:`);
console.log(
  await p.evaluate(() => {
    const g = window.game,
      T = g.roads.trade,
      R = T.residents,
      { L, b } = g.village,
      say = [],
      pct = v => Math.round(v * 100) / 100;
    for (const o of window.wild) {
      const l = T.bands.list.flatMap(B => [...B.men, ...(B.folk?.kept ?? [])].map(m => [B, m])),
        [B, m] = l.find(([, m]) => m.i === o.i) ?? [],
        was = T.lives.past(o.id);
      say.push(`\n${o.name}, ${o.what}`);
      if (!m && !(was && R.person(o.id) && !R.person(o.id).gone)) {
        const at = Object.entries(T.lives.s.past ?? {}).find(([, q]) => q.was === o.id)?.[0];
        say.push(`  is ${at ? 'on the way, or lives somewhere else, as ' + (R.person(at)?.node ?? at) : 'dead'}.`);
        continue;
      }
      if (m) {
        const lived = T.lives.own(o.i).length;
        B.men = B.men.filter(q => q !== m);
        if (B.folk?.kept) B.folk.kept = B.folk.kept.filter(q => q !== m);
        const q = R.enters(o.i, o.node, { name: o.name, why: 'home again' });
        say.push(`  comes home from ${B.name}, with ${lived} memories of these years; in the book as ${q?.id} (was ${o.id}), called ${q?.name}.`); // prettier-ignore
      } else say.push('  had come home already, without being asked.');
      const q = R.person(o.id);
      if (!q || q.gone) {
        say.push('  could not be taken in.');
        continue;
      }
      const now = R.from.map(({ at }) => at.self?.(o.id)).find(Boolean);
      for (const k in o.kin) {
        const there = R.person(k),
          is = now.kin[k],
          f = /^p\d/.test(k) && b.is(k) ? `; thinks ${pct(L.feel(k, o.id))} of them, ${pct(o.feel[k][0])} before` : '',
          knows = T.lives.own(k).filter(m => m.thing === o.name).map(m => m.did); // prettier-ignore
        say.push(`  ${o.names[k]}, ${o.kin[k]}: ${!there || there.gone ? 'dead or gone' : `lives in ${T.node[there.node]?.name}${there.node === q.node ? '' : ' now'}, ${is ? 'still ' + is : 'no longer ' + o.kin[k]}${there.house === q.house ? ', under the same roof' : ''}${f}${knows.length ? `; remembers (${knows.join(', ')})` : ''}`}.`); // prettier-ignore
      }
      const old = o.house === q.house ? 'the same house' : 'another house';
      say.push(`  sleeps in ${old}; has ${pct(q.coin)} coin in it; the post they held: ${o.post ?? 'none'}, now ${q.post ?? 'none'}.`); // prettier-ignore
      if (/^p/.test(o.id)) say.push('  the village says: ' + b.w.events.filter(e => e.by === o.id && ['wentoff', 'backagain'].includes(e.kind)).map(e => g.village.said.what(null, e)).join(' / ')); // prettier-ignore
      say.push('  remembers: ' + T.lives.own(o.id).slice(-6).map(m => `${m.thing} (${m.did})`).join(', ')); // prettier-ignore
    }
    return say.join('\n');
  }),
);
await go(20);
console.log('\nand after twenty more days:');
console.log(
  await p.evaluate(() =>
    window.wild
      .map(o => {
        const q = window.game.roads.trade.residents.person(o.id),
          { b } = window.game.village,
          last = /^p/.test(o.id) ? b.w.events.filter(e => e.by === o.id || e.to === o.id).slice(-3).map(e => e.kind + (e.what ? ' ' + e.what : '')).join(', ') : ''; // prettier-ignore
        return `  ${o.name} ${q && !q.gone ? 'is there' : 'is not there'}${last && ` (last in the village's book: ${last})`}`;
      })
      .join('\n'),
  ),
);
await b.close();
s.close();

// What becomes of a traveller who preaches, over many villages: node lives/tools/prophet.mjs [from] [to] [years]. One nobody knows, one
// who has given bread to a dozen people first, one who has struck a few; one who feeds whoever begs, one who foretells whatever comes to mind, one who
// pays people to believe; and one who joins what others have begun and wants to lead it, by bread and patience or with coin. The last two: `take`.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import '../../hinterland/tests/hooks.mjs';
import { check } from '../../record/form.js';
import { begin } from '../../base/rites.js';
import { live } from './faiths.mjs';
import { OMENS } from '../omens.js';

const KINDS = ['stranger', 'kind', 'rough', 'feeder', 'seer', 'payer'],
  SLY = ['patient', 'sly'];
// Somebody who wants to lead what others have built up.
export function take(seed, years, kind = 'patient') {
  const L = live(seed, 1),
    { b, faith, company } = L,
    r = { kind, seed, joined: 0, tried: 0, won: 0, paid: 0, out: 0, led: 0, rules: 0, n: 0 };
  L.you;
  for (let i = 0; i < years * 96; i++) {
    L.step();
    if (faith.mine) {
      r.led++;
      r.n = Math.max(r.n, faith.believers(faith.mine).length);
      if (company.standing(faith.mine).rules) r.rules++;
      faith.performs(faith.whereof(faith.mine));
      continue;
    }
    const x = faith.part;
    if (!x) {
      const y = faith.beliefs.filter(o => faith.believers(o).length > 3 && !faith.group(o)?.more.wild).sort((o, q) => faith.believers(q).length - faith.believers(o).length)[0]; // prettier-ignore
      if (!y) continue;
      if (faith.enters(y)) r.joined++;
      else if (i % 4 === 0) L.give(faith.head(y), 'bread', 4, L.you);
      continue;
    }
    faith.attends(faith.whereof(x));
    const { l, pro } = company.count(x, L.you),
      no = l.filter(q => !pro.includes(q));
    if (i % 4 === 0 && no.length) {
      const q = no[(i >> 2) % no.length];
      if (kind === 'sly' && company.price(q, L.you) !== null)
        r.paid += +company.pays(q, company.price(q, L.you), L.you, x).took; // prettier-ignore
      else L.give(q, 'bread', 4, L.you);
    }
    if (i % 12 === 0 && pro.length * 2 > l.length) {
      const o = company.challenges(x, L.you);
      if (o) (r.tried++, (r.won += +o.won));
    }
    if (!faith.mine && !faith.part) r.out++;
  }
  r.faults = check(b.w).slice(0, 2);
  const s = L.rest.sums;
  if (L.coin() !== L.rest.coin || L.food() !== s.begun + s.grown + s.given - s.eaten) r.faults.push('sums');
  return r;
}
export function preach(seed, years, kind = 'stranger') {
  const L = live(seed, 1),
    { b, faith } = L,
    { town } = L.at,
    here = () => L.grown().filter(p => b.place(p) === town),
    r = { kind, seed, asked: 0, joined: 0, most: 0, done: 0, name: null, forbidden: 0, custom: 0, with: 0, called: null, foretold: 0, right: 0, rules: 0, paid: 0, out: 0, why: {} }; // prettier-ignore
  if (kind === 'kind') for (const p of here().slice(0, 12)) L.give(p, 'bread', 4, L.you);
  if (kind === 'rough') for (const p of here().slice(0, 4)) L.did('struck', p, { seen: 0.6 });
  L.you;
  const x = faith.invents(begin(() => L.chance('test'), 'rain'));
  for (let i = 0; i < years * 96; i++) {
    L.step();
    if (kind === 'feeder')
      for (const p of L.poor.people(town)) {
        if (L.head(L.home(p)) === p && L.lasts(L.home(p)) < 2) L.give(p, 'bread', 4, L.you);
        if (L.company.of(p) !== L.you) L.company.asks(p);
      }
    if (kind === 'seer' && !L.omens.open(L.you)) {
      const l = Object.keys(OMENS);
      r.foretold += L.omens.says(L.you, l[Math.floor(L.chance('test') * l.length)], 9, town) !== null;
    }
    if (kind === 'payer' && i % 8 === 0) {
      const q = here().find(p => faith.mind(x, p) < 0.05 && L.company.price(p, L.you) !== null);
      if (q) r.paid += L.company.pays(q, L.company.price(q, L.you), L.you, x).took;
    }
    r.with = Math.max(r.with, L.company.with(L.you).length);
    r.called ??= L.company.group(L.you)?.name ?? null;
    if (L.company.standing(x).rules) r.rules++;
    if (faith.drought) {
      // two people a day, the whole market place every third
      for (const p of here().slice((i * 2) % 20, ((i * 2) % 20) + 2)) {
        const o = faith.preaches(p);
        if (!o) continue;
        r.asked++;
        if (o.joined) r.joined++;
        else r.why[o.why] = (r.why[o.why] ?? 0) + 1;
      }
      if (i % 3 === 0) faith.calls(town);
      if (faith.performs(town)) r.done++;
    }
    r.most = Math.max(r.most, faith.believers(x).length);
    const g = faith.group(x);
    r.name ??= g?.name ?? null;
    if (g?.more.forbidden) r.forbidden = 1;
    if (x.custom) r.custom = 1;
  }
  Object.assign(r, { hits: x.hits, misses: x.misses, end: faith.believers(x).length, leads: faith.leads(x), right: b.w.events.filter(e => e.kind === 'cametrue' && e.by === L.you).length, out: L.rest.company.deals.filter(d => d.out.length).length, faults: check(b.w).slice(0, 2) }); // prettier-ignore
  const s = L.rest.sums;
  if (L.coin() !== L.rest.coin || L.food() !== s.begun + s.grown + s.given - s.eaten) r.faults.push('sums');
  return r;
}
if (!isMainThread)
  parentPort.on('message', a => parentPort.postMessage((SLY.includes(a[2]) ? take : preach)(...a)));
else if (process.argv[1]?.endsWith('prophet.mjs')) {
  const [from = 1, to = 20, years = 3] = process.argv.slice(2).map(Number),
    left = [...KINDS, ...SLY].flatMap(k =>
      Array.from({ length: to - from + 1 }, (_, i) => [from + i, years, k]),
    ),
    all = [];
  await Promise.all([0, 1, 2, 3].map(() => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url)),
      next = () => (left.length ? w.postMessage(left.shift()) : (w.terminate(), done()));
    w.on('message', r => (all.push(r), next()));
    w.on('error', fail);
    next();
  }))); // prettier-ignore
  for (const k of KINDS) {
    const l = all.filter(r => r.kind === k).sort((x, y) => x.seed - y.seed),
      mean = f => (l.reduce((a, r) => a + f(r), 0) / l.length).toFixed(1),
      why = {};
    for (const r of l) for (const q in r.why) why[q] = (why[q] ?? 0) + r.why[q];
    console.log(`${k}: told ${mean(r => r.asked)} one by one, ${mean(r => r.joined)} tried it; at most ${mean(r => r.most)} (${l.map(r => r.most).join(' ')}), at the end ${mean(r => r.end)}; came true ${mean(r => r.hits)}, did not ${mean(r => r.misses)}; a name in ${l.filter(r => r.name).length} of ${l.length} (${l.map(r => r.name).filter(Boolean).slice(0, 6).join(', ')}); forbidden ${l.filter(r => r.forbidden).length}, custom ${l.filter(r => r.custom).length}; no because of ${JSON.stringify(why)}; went with them ${mean(r => r.with)} (${l.map(r => r.called).filter(Boolean).slice(0, 4).join(', ')}); foretold ${mean(r => r.foretold)}, right ${mean(r => r.right)}; paid ${mean(r => r.paid)}, got about ${mean(r => r.out)}; ruled in ${l.filter(r => r.rules).length}; faults ${l.flatMap(r => r.faults).join(' ') || 0}`); // prettier-ignore
  }
  for (const k of SLY) {
    const l = all.filter(r => r.kind === k).sort((x, y) => x.seed - y.seed),
      n = f => l.filter(f).length;
    console.log(`${k}: joined in ${n(r => r.joined)} of ${l.length}, asked to lead in ${n(r => r.tried)}, won in ${n(r => r.won)}, put out in ${n(r => r.out)}; at most ${l.map(r => r.n).join(' ')} followers; ruled a place in ${n(r => r.rules)}; faults ${l.flatMap(r => r.faults).join(' ') || 0}`); // prettier-ignore
  }
}

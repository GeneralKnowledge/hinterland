// What becomes of a traveller who preaches, over many villages: node lives/tools/prophet.mjs [from] [to] [years]. Three of them in each: one nobody knows, one
// who has given bread to a dozen people first, and one who has struck a few.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import '../../hinterland/tests/hooks.mjs';
import { check } from '../../record/form.js';
import { begin } from '../../base/rites.js';
import { live } from './faiths.mjs';

const KINDS = ['stranger', 'kind', 'rough'];
export function preach(seed, years, kind = 'stranger') {
  const L = live(seed, 1),
    { b, faith } = L,
    { town } = L.at,
    here = () => L.grown().filter(p => b.place(p) === town),
    r = { kind, seed, asked: 0, joined: 0, most: 0, done: 0, name: null, forbidden: 0, custom: 0, why: {} };
  if (kind === 'kind') for (const p of here().slice(0, 12)) L.give(p, 'bread', 4, L.you);
  if (kind === 'rough') for (const p of here().slice(0, 4)) L.did('struck', p, { seen: 0.6 });
  L.you;
  const x = faith.invents(begin(() => L.chance('test'), 'rain'));
  for (let i = 0; i < years * 96; i++) {
    L.step();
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
  Object.assign(r, { hits: x.hits, misses: x.misses, end: faith.believers(x).length, leads: faith.leads(x), faults: check(b.w).slice(0, 2) }); // prettier-ignore
  const s = L.rest.sums;
  if (L.coin() !== L.rest.coin || L.food() !== s.begun + s.grown + s.given - s.eaten) r.faults.push('sums');
  return r;
}
if (!isMainThread) parentPort.on('message', a => parentPort.postMessage(preach(...a)));
else if (process.argv[1]?.endsWith('prophet.mjs')) {
  const [from = 1, to = 20, years = 3] = process.argv.slice(2).map(Number),
    left = KINDS.flatMap(k => Array.from({ length: to - from + 1 }, (_, i) => [from + i, years, k])),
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
    console.log(`${k}: told ${mean(r => r.asked)} one by one, ${mean(r => r.joined)} tried it; at most ${mean(r => r.most)} (${l.map(r => r.most).join(' ')}), at the end ${mean(r => r.end)}; came true ${mean(r => r.hits)}, did not ${mean(r => r.misses)}; a name in ${l.filter(r => r.name).length} of ${l.length} (${l.map(r => r.name).filter(Boolean).slice(0, 6).join(', ')}); forbidden ${l.filter(r => r.forbidden).length}, custom ${l.filter(r => r.custom).length}; no because of ${JSON.stringify(why)}; faults ${l.flatMap(r => r.faults).join(' ') || 0}`); // prettier-ignore
  }
}

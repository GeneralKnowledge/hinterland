// What people come to believe, over many villages: node lives/tools/faiths.mjs [from] [to] [years]; one village told from day to day: ... tell 7 8
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import '../../hinterland/tests/hooks.mjs';
import { check } from '../../record/form.js';
import { words, asks, apart } from '../../base/rites.js';
import { Book } from '../../record/book.js';
import { Lives, YEAR } from '../days.js';
const { found } = await import('hinterland/js/village/found.js');

export function live(seed, years, faith = true, look = null, graves = faith, law = false) {
  const o = found({
      seed,
      town: { name: 'Birchholt', at: [0, 0] },
      village: { name: 'Ashcote', at: [900, 0] },
    }),
    L = new Lives(new Book(o.world), { ...o.at, sway: true });
  L.animals.begin();
  L.tempt.begin();
  L.healer.begin([500, 300]);
  if (faith) {
    L.faith.begin();
    L.poor.begin();
    L.omens.begin();
    L.signs.begin(seed);
    L.company.begin();
    L.feasts.begin();
  }
  if (law) L.law.begin(['Hartholm', 'Meridian']);
  if (graves) L.graves.begin({ town: [80, 0], village: [980, 0] });
  for (let i = 0; i < years * YEAR; i++) {
    L.step();
    look?.(L);
  }
  return L;
}
const KINDS = 'drought rain sign claimed tried seemed stricter split founded follows forbade wentwild cameback ended custom blamed shunned tookroad arrived movedon stayed notseen heardof dreamt withdrew healed camebegging takenin tookon wenton goeswith gathered foretold cametrue notcome bribed ousted ruled unruled'.split(' '); // prettier-ignore
export function sums(seed, years, faith = true) {
  const t = Date.now();
  const L = live(seed, years, faith),
    { b } = L,
    ev = b.w.events.filter(e => e.day > 0),
    n = Object.fromEntries(KINDS.map(k => [k, ev.filter(e => e.kind === k).length])),
    names = id => b.get(id).name;
  const s = L.rest.sums,
    faults = check(b.w).slice(0, 3);
  if (L.coin() !== L.rest.coin) faults.push(`coin ${L.coin()} is not ${L.rest.coin}`);
  if (L.food() !== s.begun + s.grown + s.given - s.eaten) faults.push('food does not add up');
  const say = x => ({ rite: x.rite, day: x.day, end: x.end, hits: x.hits, misses: x.misses, joined: x.joined ?? 0, n: L.faith.believers(x).length, by: names(x.by), words: words(x.rite, x.rite.who && names(x.rite.who)), asks: asks(x.rite), custom: x.custom && names(x.custom) }), // prettier-ignore
    groups = b.w.groups.filter(g => g.kind === 'following').map(g => ({ name: g.name, since: g.since, end: g.end, most: g.members.length, wild: !!g.more.camp, belief: L.faith.belief(g.more.belief) && say(L.faith.belief(g.more.belief)) })); // prettier-ignore
  return {
    seed, n, faults, groups,
    people: L.people().length,
    customs: faith ? L.rest.faith.beliefs.filter(x => x.custom).map(say) : [],
    live: faith ? L.faith.beliefs.map(say) : [],
    bad: ev.filter(e => ['theft', 'quarrel', 'squeezed', 'tookback', 'hushed'].includes(e.kind)).length / years,
    hungry: ev.filter(e => e.kind === 'hungry').length / years,
    died: ev.filter(e => e.kind === 'died').length / years,
    // whoever was wrong somewhere, went on, and was right somewhere else
    right: ev.filter(e => e.kind === 'stayed').map(e => ({ who: names(e.by), n: e.n, before: ev.filter(x => x.kind === 'movedon' && x.by === e.by && x.day < e.day).length, day: e.day })), // prettier-ignore
    kb: Math.round(JSON.stringify(b.w).length / 1024),
    ms: Date.now() - t,
  }; // prettier-ignore
}

if (workerData === 'faiths')
  parentPort.on('message', ([seed, years, faith]) => parentPort.postMessage(sums(seed, years, faith)));
else if (isMainThread && process.argv[1]?.endsWith('faiths.mjs')) {
  const args = process.argv.slice(2);
  if (args[0] === 'tell') {
    const L = live(+args[1], +(args[2] ?? 6)),
      { b } = L,
      nm = i => (i ? (b.get(i).name ?? i) : '-');
    for (const e of b.w.events.filter(e => e.day > 0 && KINDS.includes(e.kind) && !['claimed', 'dreamt'].includes(e.kind)))
      console.log(`${String(e.day).padStart(4)} ${e.kind.padEnd(9)} ${nm(e.by)} > ${nm(e.to)} ${e.place ? '@' + nm(e.place) : ''} ${e.what?.[0] === 'g' ? b.get(e.what).name : ''} ${e.n ?? ''} ${e.more ? JSON.stringify(e.more) : ''}`); // prettier-ignore
  } else {
    const [from = 1, to = 24, years = 6] = args.map(Number),
      off = args.includes('off'),
      left = Array.from({ length: to - from + 1 }, (_, i) => from + i),
      all = [];
    await Promise.all([0, 1, 2, 3].map(() => new Promise((done, fail) => {
      const w = new Worker(new URL(import.meta.url), { workerData: 'faiths' }),
        next = () => (left.length ? w.postMessage([left.shift(), years, !off]) : (w.terminate(), done()));
      w.on('message', r => (all.push(r), next()));
      w.on('error', fail);
      next();
    }))); // prettier-ignore
    all.sort((x, y) => x.seed - y.seed);
    const mean = f => (all.reduce((a, r) => a + f(r), 0) / all.length).toFixed(1);
    for (const r of all) {
      console.log(`\n${r.seed}: ${r.people} people, ${r.n.drought} droughts, ${r.n.sign} signs, ${r.n.tried} tried, ${r.n.seemed} seemed to help, ${r.n.wentwild} went wild, ${r.n.shunned} shunned, ${r.n.tookroad}/${r.n.arrived}/${r.n.movedon}/${r.n.stayed} road, bad ${r.bad.toFixed(1)}, hungry ${r.hungry.toFixed(1)}, ${r.kb} KB, ${r.ms} ms ${r.faults}`); // prettier-ignore
      for (const g of r.groups) console.log(`   ${g.name}${g.wild ? ' (wild)' : ''}: day ${g.since} to ${g.end ?? 'now'}, ${g.most} ever; ${g.belief?.words} for ${g.belief?.rite.for}; ${g.belief?.asks.join('; ')}`); // prettier-ignore
      for (const w of r.right)
        console.log(
          `   ${w.who} stayed on day ${w.day} with ${w.n} who listened, after ${w.before} places where few did`,
        );
      for (const c of r.customs) console.log(`   custom in ${c.custom}: ${c.words} for ${c.rite.for}`);
    }
    const g = all.flatMap(r => r.groups.map(x => x.belief?.rite).filter(Boolean));
    let d = 0,
      k = 0;
    for (const [i, x] of g.entries()) for (const y of g.slice(i + 1)) (d += apart(x, y)), k++; // prettier-ignore
    console.log('\nmean of', all.length, 'villages,', years, 'years:', KINDS.map(k => `${k} ${mean(r => r.n[k])}`).join(', ')); // prettier-ignore
    console.log(`groups ${mean(r => r.groups.length)}, none in ${all.filter(r => !r.groups.length).length}; names ${new Set(all.flatMap(r => r.groups.map(x => x.name))).size}; apart ${(d / k).toFixed(2)}; customs ${mean(r => r.customs.length)}; preachers who found people ${all.filter(r => r.right.length).length}, after failing elsewhere ${all.filter(r => r.right.some(w => w.before)).length}; bad ${mean(r => r.bad)}, hungry ${mean(r => r.hungry)}, died ${mean(r => r.died)}, people ${mean(r => r.people)}, ${mean(r => r.kb)} KB, ${mean(r => r.ms)} ms; a belief ruled in ${all.filter(r => r.n.ruled).length}; faults ${all.filter(r => r.faults.length).length}`); // prettier-ignore
  }
}

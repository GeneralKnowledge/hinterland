// What somebody has on their plate: everything in the record of Birchholt and Ashcote (lives/) that somebody who stepped into their shoes this
// morning would have to deal with. Nothing is made up here and nothing is changed: each line of THREADS only looks for one kind of thing that is
// so already, and says it to whoever would be them. A person nobody would call a hero may have six of these, and a leader none.
//   stakes(L, p, ahead)   [{ kind, when, push, who: [ids], text, ways: [..] }], the most pressing first
//                         when: 'now' (today), 'soon' (it will not wait more than a few days) or 'long' (what one could want of a life)
//   ahead(L)              what will happen in the next days if nobody does anything: the same world, really lived on from here
//   worth(l)              how good an hour there is in them: 0 for a life in which nothing calls for anybody
//   cast(L, n)            the n people of this world with the best beginnings, each with another kind of trouble
import { now } from 'record/form.js';
import { Book } from 'record/book.js';
import { Lives, WRONG } from 'lives/days.js';
import { good, TRADE } from 'lives/words.js';

const DAYS = 3, // an hour at the table is not quite two days; what comes on the third is seen coming
  many = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`,
  up = s => s[0].toUpperCase() + s.slice(1),
  FELT = { theft: 'stealing', squeezed: 'taking more than the toll', waived: 'letting people through without the toll', hushed: 'asking money for silence', tookback: 'taking what was not yours' }; // prettier-ignore

// Somebody as you would call them.
export function yours(L, p, q) {
  if (!q) return 'somebody';
  if (q[0] === 'h') return `${yours(L, p, L.head(q))}’s house`;
  if (q === p) return 'you';
  const kin = L.kin.of(p, q)?.word;
  return kin ? `your ${kin} ${L.b.get(q).name}` : L.b.get(q).name;
}
const goods = (what, n) => (what === 'coin' ? many(n, 'coin') : (good(what) ?? `some ${what}`)),
  was = e => ((e.what === 'coin' ? e.n !== 1 : /^some .*s$/.test(goods(e.what, e.n))) ? 'were' : 'was'),
  alive = (L, q) => !!q && (q[0] === 'h' ? L.b.members(q).length > 0 : L.b.is(q) && !!L.home(q)),
  person = (L, x) => (x?.[0] === 'h' ? L.head(x) : x),
  recent = (L, days) => L.b.w.events.filter(e => L.b.day - e.day <= days && e.day > 0),
  spark = (p, q) => (((+p.slice(1) + +q.slice(1)) * 7919) % 97) / 97; // as lives/days.js has it: whether two take to each other

// One line for each kind of thing. Each gives what there is of it, or nothing.
const THREADS = {
  hunger(L, p, h) {
    const days = L.lasts(h),
      coin = L.has(h, 'coin');
    if (days >= 3 || coin >= L.mouths(h) * 6) return [];
    const kids = L.b.members(h).filter(q => L.age(q) < 14 && q !== p).length;
    return [{ when: 'now', push: 0.9 - 0.15 * days, who: [], text: `There is food in the house for ${days < 1 ? 'today and no longer' : many(Math.floor(days), 'day')}, and ${coin ? many(coin, 'coin') : 'no coin'}.${kids ? ` ${up(many(kids, 'child', 'children'))} will ask you what there is for supper.` : ''}`, ways: ['work for it', 'ask', 'borrow', 'hunt or fish', 'steal'] }]; // prettier-ignore
  },
  mice(L, p, h) {
    const o = L.pests?.of(h);
    return o && !L.has(h, 'cat') ? [{ when: 'soon', push: 0.35 + Math.min(0.2, o.n / 100), who: [], text: `There are ${o.kind} in the house, and they eat what you have put by.`, ways: ['get a cat', 'set traps', 'leave them'] }] : []; // prettier-ignore
  },
  ill(L, p, h) {
    return L.b.members(h).filter(q => q !== p && L.b.get(q).ill).map(q => ({ when: 'now', push: 0.75, who: [q], text: `${up(yours(L, p, q))} is ill at home.`, ways: ['fetch the healer', 'sit with them', 'see that there is food'] })); // prettier-ignore
  },
  debt(L, p, h) {
    const out = [];
    for (const d of L.b.w.debts) {
      if (d.end !== null || ['silence'].includes(d.kind)) continue;
      const [a, z] = [now(d.owes), now(d.owed)],
        mine = [p, h].includes(a),
        theirs = [p, h].includes(z),
        q = person(L, mine ? z : a),
        age = L.b.day - d.day;
      if (mine === theirs || !alive(L, q)) continue;
      const left = d.n - (d.paid ?? 0),
        thing = d.kind === 'thing' ? (L.b.get(d.what)?.kind ?? 'something') : null,
        what = d.kind === 'favour' ? 'a favour' : d.kind === 'promise' ? 'what you promised' : thing ? `${good(thing) ?? `a ${thing}`} back` : goods(d.what, left), // prettier-ignore
        N = yours(L, p, q),
        money = ['money', 'goods'].includes(d.kind);
      out.push(mine
        ? { when: age > 25 ? 'soon' : 'long', push: (money ? 0.5 : 0.28) + Math.min(0.25, age / 160), who: [q], text: `You owe ${N} ${what}, and have for ${many(Math.max(1, age), 'day')}.`, ways: ['pay it', 'do something for them', 'ask for time', 'say nothing'] } // prettier-ignore
        : { when: 'long', push: (money ? 0.38 : 0.2) + Math.min(0.2, age / 200), who: [q], text: `${up(N)} owes you ${d.kind === 'promise' ? 'what was promised' : what}.`, ways: ['ask for it', 'let it stand', 'use it'] }); // prettier-ignore
    }
    return out
      .sort((x, y) => y.push - x.push)
      .filter((x, i, l) => l.findIndex(y => y.text === x.text) === i)
      .slice(0, 2);
  },
  // Somebody did you or yours a wrong, as far as you know, and it is not settled.
  wronged(L, p) {
    return L.known(p)
      .map(k => ({ k, d: L.believed(k) }))
      .filter(
        ({ k, d }) =>
          WRONG.includes(d.kind) &&
          d.by !== p &&
          L.b.day - k.day < 60 &&
          L.hurt(p, d) > 0.5 &&
          L.victim(d) !== d.by &&
          !L.rest.settled[p + ' ' + L.root(k.of)],
      ) // prettier-ignore
      .map(({ k, d }) => {
        const own = d.to === p || d.to === L.home(p) ? 'you' : yours(L, p, person(L, d.to)),
          did = { theft: `${goods(d.what, d.n)} ${was(d)} stolen from ${own}`, squeezed: `${own} had to pay ${many(d.n ?? 1, 'coin')} too much at the gate`, slighted: `${own} ${own === 'you' ? 'were' : 'was'} passed over`, hushed: `${own} had to pay for somebody’s silence`, tookback: `${goods(d.what, d.n)} ${was(d)} taken from ${own}`, spared: 'whoever did it was let go' }[d.kind]; // prettier-ignore
        if (!did || (d.by && !alive(L, d.by))) return null;
        return { when: k.sure > 0.5 && d.by ? 'soon' : 'long', push: 0.4 + 0.3 * k.sure, who: d.by ? [d.by] : [], text: `${up(did)}. ${d.by ? (k.sure > 0.8 ? `It was ${yours(L, p, d.by)}, and you know it.` : `You think it was ${yours(L, p, d.by)}. You did not see it.`) : 'You do not know who it was.'}`, ways: ['find out', 'have it out with them', 'go to the elder', 'get even', 'let it go'] }; // prettier-ignore
      })
      .filter(Boolean)
      .sort((x, y) => y.push - x.push)
      .slice(0, 1);
  },
  // You did something, and it has not come out, or not to everybody.
  secret(L, p) {
    const DID = { theft: e => `You stole ${goods(e.what, e.n)} from ${yours(L, p, e.to)}`, squeezed: e => `You took ${many(e.n, 'coin')} more than the toll from ${yours(L, p, e.to)}, and kept it`, waived: e => `You let ${yours(L, p, e.to)} through the gate without the toll`, keptkey: e => `You found the key to ${yours(L, p, e.to)}’s money chest, and told nobody`, keptit: e => `You found ${good(e.what) ?? 'something'} that belongs to ${yours(L, p, e.to)}, and said nothing`, letblame: e => `You let ${yours(L, p, e.to)} think that somebody else had done what you did`, broke: e => `You broke ${good(e.what) ?? 'something'} of ${yours(L, p, e.to)}’s` }; // prettier-ignore
    return recent(L, 60)
      .filter(
        e =>
          e.by === p &&
          DID[e.kind] &&
          !Object.keys(L.rest.tried ?? {}).includes(`${L.root(e.id)} ${p}`) &&
          alive(L, person(L, e.to)),
      ) // prettier-ignore
      .map(e => {
        const know = L.grown().filter(
            q => q !== p && L.home(q) !== L.home(p) && q !== e.to && b1(L, q, e.id, p),
          ),
          they = person(L, e.to),
          told = b1(L, they, e.id, p);
        if (told && e.kind !== 'waived') return null;
        return { when: know.length ? 'soon' : 'long', push: 0.45 + Math.min(0.3, 0.15 * know.length), who: [they, ...know.slice(0, 1)], text: `${DID[e.kind](e)}. ${know.length ? `${up(yours(L, p, know[0]))} knows.` : 'Nobody knows.'}`, ways: ['own up', 'make it good in secret', 'keep them quiet', 'let somebody else be blamed'] }; // prettier-ignore
      })
      .filter(Boolean)
      .sort((x, y) => y.push - x.push)
      .slice(0, 1);
  },
  silence(L, p) {
    return L.b.w.debts
      .filter(d => d.kind === 'silence' && d.end === null && [now(d.owes), now(d.owed)].includes(p))
      .map(d => {
        const mine = now(d.owes) === p,
          q = person(L, mine ? now(d.owed) : now(d.owes)), // a house may owe or be owed: whoever speaks for it
          e = L.b.get(d.why);
        if (!alive(L, q)) return null;
        return { when: 'long', push: mine ? 0.35 : 0.5, who: [q], text: mine ? `You know what ${yours(L, p, q)} did${FELT[e?.kind] ? `, ${FELT[e.kind].replace('yours', 'theirs')}` : ''}, and took money for keeping quiet.` : `${up(yours(L, p, q))} knows about you${FELT[e?.kind] ? `, and about the ${e.kind === 'theft' ? 'theft' : 'gate'}` : ''}. You have paid once for that to stay so.`, ways: mine ? ['ask for more', 'tell the elder', 'give it back'] : ['pay again', 'own up first', 'find something on them'] }; // prettier-ignore
      })
      .filter(Boolean)
      .slice(0, 1);
  },
  judged(L, p) {
    const e = recent(L, 60).findLast(
      e => ['punished', 'accused', 'dismissed'].includes(e.kind) && e.to === p,
    );
    if (!e) return [];
    const by = e.kind === 'accused' ? e.by : null,
      did = [e, ...e.why.map(x => L.b.get(x))].flatMap(x => [x, ...(x?.why ?? []).map(y => L.b.get(y))]).find(x => FELT[x?.kind]), // prettier-ignore
      right = did?.by === p;
    return [{ when: e.kind === 'accused' ? 'now' : 'long', push: 0.6, who: by ? [by] : did ? [person(L, did.to)].filter(x => x && x !== p && alive(L, x)) : [], text: { punished: `You were found guilty${did ? ` of ${FELT[did.kind]}` : ''}${e.n ? `, and paid ${many(e.n, 'coin')}` : ''}. ${right ? 'Everybody knows it, and it is true.' : did ? 'You did not do it.' : ''}`, accused: `${up(yours(L, p, e.by))} has accused you before the elder${did ? ` of ${FELT[did.kind]}` : ''}. ${right ? 'It is true.' : 'You did not do it.'}`, dismissed: `You had a post here, and they took it from you${did ? `, for ${FELT[did.kind]}` : ''}.` }[e.kind].trim(), ways: ['clear your name', 'make it good', 'win people over', 'leave'] }]; // prettier-ignore
  },
  enemy(L, p) {
    const q = L.grown().filter(q => q !== p && L.feel(q, p) < -0.3).sort((x, y) => L.feel(x, p) - L.feel(y, p))[0]; // prettier-ignore
    if (!q) return [];
    const near = L.home(q) === L.home(p);
    return [{ when: 'long', push: 0.3 + 0.4 * -L.feel(q, p) + (near ? 0.15 : 0), who: [q], text: `${up(yours(L, p, q))} cannot stand you${near ? ', and lives under the same roof' : ''}.`, ways: ['find out why', 'make peace', 'keep away', 'give them a reason'] }]; // prettier-ignore
  },
  love(L, p) {
    if (now(L.b.get(p).wed)) return [];
    const q = L.grown().filter(q => L.fits(p, q)).sort((x, y) => L.feel(p, y) - L.feel(p, x))[0]; // prettier-ignore
    if (!q || L.feel(p, q) < 0.2) return [];
    const rival = L.grown().filter(r => r !== p && L.fits(r, q) && L.feel(r, q) > 0.25).sort((x, y) => L.feel(y, q) - L.feel(x, q))[0]; // prettier-ignore
    return [{ when: rival && L.feel(q, rival) > 0.25 ? 'soon' : 'long', push: 0.3 + 0.35 * L.feel(p, q) + (rival ? 0.15 : 0), who: rival ? [q, rival] : [q], text: `You think of ${yours(L, p, q)} more than you should.${rival ? ` So does ${yours(L, p, rival)}.` : ''}`, ways: ['go and see them', 'bring something', 'win over the family', 'say it'] }]; // prettier-ignore
  },
  // What is held against another family at home, and against yours next door (lives/houses.js).
  feud(L, p, h) {
    if (!L.houses?.r) return [];
    const line = L.houses.line(p),
      t = L.houses.r.tales.filter(t => t.end === null && !t.good && t.big >= 0.5 && t.know.includes(p) && !t.no.includes(p) && [line, h].includes(t.side)).sort((x, y) => y.big - x.big)[0]; // prettier-ignore
    if (!t) return [];
    const q = L.houses
      .of(t.against)
      .filter(q => L.head(L.home(q)) === q && !(L.kin.of(p, q)?.near >= 0.25))
      .sort((x, y) => L.feel(p, x) - L.feel(p, y))[0];
    if (!q) return [];
    const back = L.houses.tales(t.against, t.side).some(o => !o.good),
      child = L.b.get(t.of).day < L.b.get(p).born;
    return [{ when: 'long', push: 0.25 + 0.3 * t.big + (back ? 0.1 : 0), who: [q], text: `Your family does not speak well of ${yours(L, p, q)} and theirs.${child ? ' It is about something from before you were born.' : ''}${back ? ' They tell it the other way round.' : ''}`, ways: ['ask what really happened', 'hear the other side', 'let it rest'] }]; // prettier-ignore
  },
  // Somebody comes by for more, because of what they know.
  held(L, p) {
    const x = L.plots?.r?.held.find(x => x.over === p && x.end === null && x.n && alive(L, x.by));
    return x ? [{ when: 'soon', push: 0.55 + 0.05 * Math.min(4, x.n), who: [x.by], text: `${up(yours(L, p, x.by))} knows what you did, and has asked something of you for keeping quiet ${x.n > 1 ? `${x.n} times` : 'once'}.`, ways: ['pay again', 'own up first', 'let it be said'] }] : []; // prettier-ignore
  },
  // What you have said yes to, and nobody may know (lives/plots.js).
  plan(L, p) {
    const x = L.plots?.r?.l.find(x => x.end === null && p in x.in && alive(L, x.to));
    if (!x) return [];
    const n = Object.keys(x.in).length - 1,
      N = yours(L, p, x.to);
    return [{ when: 'soon', push: 0.6, who: [x.by === p ? x.to : x.by], text: `${x.by === p ? 'You have' : `${up(yours(L, p, x.by))} has`} been asking round: ${x.aim === 'seat' ? `${N} is to be leader no longer` : `${N} is to be blamed for something they did not do`}.${n > 1 ? ` ${n} have said yes${x.by === p ? '' : ', and you are one of them'}.` : ''}${x.in[p] ? ' You were promised something for it.' : ''}`, ways: ['go on with it', 'step back', `tell ${N}`] }]; // prettier-ignore
  },
  // Whom somebody at home will not let you marry (lives/suitors.js).
  forbidden(L, p) {
    const s = L.suitors?.r?.l.find(s => s.off === null && s.no && [s.p, s.q].includes(p)),
      no = s && L.b.get(s.no);
    if (!no || !alive(L, no.by) || no.by === p) return [];
    const q = s.p === p ? s.q : s.p;
    return [{ when: 'soon', push: 0.6, who: [q, no.by], text: `You and ${yours(L, p, q)} would marry. ${up(yours(L, p, no.by))} has said no.`, ways: ['talk them round', 'wait', 'go all the same'] }]; // prettier-ignore
  },
  post(L, p) {
    const w = L.b.get(p).wants.find(w => w.what === 'post' || w.what === 'lead');
    if (!w) return [];
    const o = L.b.get(w.of),
      old = now(o.held),
      asks = (L.rest.asks[w.of] ?? []).filter(q => q !== p && alive(L, q));
    if (w.what === 'post') return [{ when: 'soon', push: 0.55, who: asks.slice(0, 1), text: `There is nobody as ${o.what}. You want it${asks.length ? `, and so does ${yours(L, p, asks[0])}` : ''}.`, ways: ['ask the elder', 'be seen to be useful', 'spoil it for the other'] }]; // prettier-ignore
    return old ? [{ when: 'long', push: 0.5, who: [old], text: `${L.b.get(o.of).name} would do better with you than with ${yours(L, p, old)}.`, ways: ['win people house by house', 'find what speaks against them', 'stand up and ask'] }] : []; // prettier-ignore
  },
  // What one knows and is paid not to look away from; or could look away from.
  duty(L, p) {
    const job = L.job(p);
    if (!job) return [];
    const k = L.known(p).filter(k => { const d = L.believed(k); return ['theft', 'squeezed'].includes(d.kind) && d.by && d.by !== p && alive(L, d.by) && L.b.day - d.day < 60 && !Object.keys(L.rest.tried ?? {}).some(x => x.startsWith(L.root(k.of) + ' ')); }).sort((x, y) => y.sure - x.sure)[0]; // prettier-ignore
    if (!k) return [];
    const d = L.believed(k);
    return [{ when: 'soon', push: 0.4 + 0.3 * k.sure + (L.feel(p, d.by) > 0.3 ? 0.15 : 0), who: [d.by, person(L, d.to)].filter(x => x && x !== p), text: `You are ${job.what === 'leader' ? `the one who speaks for ${L.b.get(job.of).name}` : job.what}. ${up(yours(L, p, d.by))} ${d.kind === 'theft' ? `stole ${goods(d.what, d.n)} from ${yours(L, p, d.to)}` : 'takes more than the toll'}${k.sure > 0.7 ? ', and you know it' : ', you think'}. Nobody has asked you yet.`, ways: ['bring it before everybody', 'speak to them alone', 'look away', 'be paid for it'] }]; // prettier-ignore
  },
  learns(L, p) {
    const o = L.learning.of(p);
    if (!o) return [];
    const m = L.learning.master(o.at),
      f = m ? L.feel(p, m) : 0,
      mine = L.learning.skill(p, o.trade);
    if (!m || m === p) return [];
    return [{ when: f < -0.1 ? 'soon' : 'long', push: 0.4 - 0.5 * Math.min(0, f), who: [m], text: o.done ? `You know ${TRADE[o.trade]} now, and still sleep in ${yours(L, p, m)}’s house. There is no door of your own yet.` : `You live with ${yours(L, p, m)}, to learn ${TRADE[o.trade]}. ${f < -0.1 ? 'You count the days.' : mine < 0.3 ? 'So far you have learned to sweep.' : 'You spoil less than you did.'}`, ways: ['work', 'run home', 'find another master', 'save for a door of your own'] }]; // prettier-ignore
  },
  key(L, p, h) {
    const k = L.tempt.keys?.find(k => k.of === h);
    return k ? [{ when: 'now', push: 0.6, who: k.by && k.by !== p && alive(L, k.by) ? [k.by] : [], text: 'The key to your money chest is gone.', ways: ['look for it', 'ask who has been there', 'move the coin'] }] : []; // prettier-ignore
  },
  grief(L, p) {
    const e = recent(L, 40).findLast(e => e.kind === 'died' && L.kin.of(p, e.to)?.near >= 0.45);
    return e ? [{ when: 'long', push: 0.4, who: [], text: `${up(yours(L, p, e.to))} died ${e.day > L.b.day - 8 ? 'this week' : 'not long ago'}${e.what === 'violence' ? ', by somebody’s hand' : ''}.`, ways: ['go to the grave', 'see to what was left'] }] : []; // prettier-ignore
  },
};
// Does q hold p to be the one who did e?
function b1(L, q, e, p) {
  const k = L.b.knows(q, e);
  return !!k && L.believed(k).by === p && k.sure > 0.4;
}

const LOUD = { heldover: 0.7, forbadematch: 0.6, eloped: 0.8, keptall: 0.6, clearedname: 0.7, accused: 0.8, punished: 0.7, theft: 0.6, tookback: 0.6, quarrel: 0.5, hushed: 0.6, dismissed: 0.7, defaulted: 0.5, moved: 0.5, died: 0.9, ill: 0.6, wed: 0.5, refused: 0.4, keptkey: 0.3, beat: 0.5, sentback: 0.5, stood: 0.4, cameout: 0.6, banished: 0.8, undone: 0.4, appointed: 0.5, slighted: 0.5, squeezed: 0.5 }; // prettier-ignore
export function ahead(L, days = DAYS) {
  const from = L.b.day,
    M = new Lives(new Book(structuredClone(L.b.w)));
  for (let i = 0; i < days; i++) M.step();
  return M.b.w.events.filter(e => e.day > from && LOUD[e.kind]);
}
export function stakes(L, p, next = []) {
  const h = L.home(p),
    l = Object.entries(THREADS).flatMap(([kind, f]) => f(L, p, h).map(x => ({ kind, ...x }))),
    // what is going to happen to them anyway belongs to the thread it grows out of, and makes it pressing
    mine = next.filter(e => [e.by, e.to, ...(e.who ?? [])].some(x => x === p || x === h));
  for (const e of mine) {
    const other = [e.by, e.to].map(x => person(L, x)).find(x => x && x !== p),
      t = l.find(x => other && x.who.includes(other)) ?? null;
    if (t) Object.assign(t, { push: Math.min(1, t.push + 0.2), when: t.when === 'long' ? 'soon' : t.when, comes: e.kind }); // prettier-ignore
  }
  return l.sort((x, y) => y.push - x.push);
}
// Something for today, something that will not wait, and something to live for; with different people, asking for different things.
export function worth(l) {
  const one = [...new Map(l.toReversed().map(x => [x.kind, x])).values()],
    has = w => one.some(x => x.when === w),
    who = new Set(l.flatMap(x => x.who));
  if (one.length < 3 || who.size < 2 || !(has('now') || has('soon'))) return 0;
  return one.reduce((a, x) => a + x.push, 0) + 0.25 * Math.min(4, who.size) + 0.5 * (has('now') + has('soon') + has('long')) + 0.3 * l.filter(x => x.comes).length; // prettier-ignore
}
export function cast(L, n = 3, { from = 15, to = 62, next = ahead(L) } = {}) {
  const all = L.grown()
      .filter(p => L.age(p) >= from && L.age(p) < to && !L.b.get(p).ill && !L.apart(p) && p !== L.rest.you)
      .map(p => ({ p, l: stakes(L, p, next) }))
      .map(o => ({ ...o, v: worth(o.l) }))
      .filter(o => o.v > 0)
      .sort((x, y) => y.v - x.v || x.p.slice(1) - y.p.slice(1)),
    out = [];
  while (out.length < n) {
    // not two of one house, and rather somebody whose first trouble is another one
    const o = all.filter(o => !out.some(x => L.home(x.p) === L.home(o.p))).sort((x, y) => far(y) - far(x))[0];
    if (!o) break;
    out.push(o);
  }
  return out;
  function far(o) {
    return o.v - 1.2 * out.filter(x => x.l[0].kind === o.l[0].kind).length;
  }
}

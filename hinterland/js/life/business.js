// What the neighbours want of whoever one is, when they come to the door or up to one on the green (callers.js). Nothing of it is made up for the
// traveller: each line of KINDS looks in the record of the two places (lives/) for somebody who has a reason of their own to come, which was there before
// one stepped into these shoes, and whatever one answers goes into the same record, by the same rules the others live by.
//   business(L, me, x)   [{ kind, key, p: who comes, v: how much it weighs, hail: what they call out, says, ways: [[what one may answer, () => what they
//                        say to that]], off: what they say if one walks away }], the weightiest first
//   x: { said: Said, t: the time of day, bag, kit, s: what the life keeps (s.word, s.beside), arm(what), fish: where there is water with fish, or null }
import { now } from 'record/form.js';
import { DEEDS, WRONG, DAILY } from 'lives/days.js';
import { good } from 'lives/words.js';
import { PRICE } from 'lives/animals.js';
import { BOW } from 'base/arms.js';

const up = s => s[0].toUpperCase() + s.slice(1),
  coins = n => (n === 1 ? 'one coin' : `${n} coins`),
  goods = (what, n) => (what === 'coin' ? coins(n) : (good(what) ?? `some ${what}`)),
  cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  EATEN = ['bread', 'grain', 'flour', 'cheese', 'meat'],
  was = e => (e.what === 'coin' && e.n !== 1 ? 'were' : 'was');
export const FROM = 0.4; // nobody comes with business of this kind once the tables are laid

// The day's feast, before they sit down to it: { name }, or null.
export const tonight = (L, p, t) => {
  const c = t < FROM && !L.apart(p) && L.feasts.coming(L.b.place(p));
  return c && !c.in && !L.feasts.today(L.b.place(p)) ? c : null;
};
// What is worth running across the green for, besides whatever was very good or very bad of somebody.
const SPICE = { affair: 1, eloped: 1, livedwith: 0.8, leftthem: 0.9, framed: 0.9, accused: 0.7, refusedhand: 0.7, quarrel: 0.5, wed: 0.5, wentoff: 0.6, banished: 0.9, punished: 0.7, stood: 0.6, madeup: 0.35, turnedaway: 0.45, forbadematch: 0.8, undone: 0.6, confessed: 0.9, lostcow: 0.4, strayed: 0.4, threw: 0.7, cheated: 0.7 }; // prettier-ignore
const met = (L, me, q) => L.b.place(q) === L.b.place(me) && !L.b.get(q).ill && !L.apart(q) && q !== me,
  next = (L, me, q) => met(L, me, q) && L.home(q) !== L.home(me),
  open = (L, kind, by, to) => L.b.w.debts.find(d => d.kind === kind && d.end === null && now(d.owes) === by && now(d.owed) === to); // prettier-ignore

const KINDS = {
  // Somebody one lives with: there is nothing on the table for tonight yet.
  table(L, me, x) {
    const f = tonight(L, me, x.t),
      h = L.home(me);
    if (!f) return [];
    const l = L.b.members(h).filter(q => q !== me && !L.b.get(q).ill && L.age(q) >= 7).sort((p, q) => +(L.age(q) >= 14) - +(L.age(p) >= 14) || L.feel(q, me) - L.feel(p, me) || L.age(q) - L.age(p)), // prettier-ignore
      q = l[0],
      share = L.feasts.share(h);
    if (!q || share >= 0.95) return [];
    const chest = Math.floor(L.has(h, 'coin')),
      some = Math.min(8, Math.floor(chest / 2)),
      ways = [];
    if (!x.kit.rod) ways.push(['Take the fishing rod from behind the door', () => { x.kit.rod = 1; return x.fish ? `Good. They bite in the morning, ${x.fish}. Two or three will do. And be back before the sun is high!` : 'Good. Go down to the water with it. And be back before the sun is high!'; }]); // prettier-ignore
    if (!x.has(BOW)) ways.push(['Take the old bow down from the wall', () => { x.arm(BOW); return 'Mind where you point it. A hare would do, and a deer would make us the talk of the place. Be back before the sun is high!'; }]); // prettier-ignore
    if (some >= 2) ways.push([`Take ${coins(some)} out of the chest, and see who will sell`, () => { L.leaves(h, 'coin', some); x.bag.coin += some; return 'Do not let them see that we need it. Ask whoever has goats, or hens. And be back before the sun is high!'; }]); // prettier-ignore
    ways.push(['They can manage without us this once', () => { L.shift(q, me, -0.06); return 'So we sit down at a table to which we brought nothing. As you like. I will be looking at my plate.'; }]); // prettier-ignore
    return [{ key: 'table', p: q, v: 3, hail: 'Wait a moment!', says: `Today is ${f.name}, and everybody brings something. ${share < 0.1 ? 'We have nothing to put on the table, nothing at all.' : share < 0.5 ? 'What we have put by would hardly do for two.' : 'We have a little put by, but it is not enough.'} ${L.age(q) < 14 ? 'The others will laugh at us!' : 'They will all see who brought what.'}`, ways, off: 'Then I will see to it myself, as always!' }]; // prettier-ignore
  },
  // A child of the house, or a wife or husband, would like an animal; or there are mice, and somebody has to say so (lives/pests.js).
  begs(L, me, x) {
    const h = L.home(me),
      g = L.pests?.beg(h),
      o = L.pests?.of(h);
    if (!g || g.to !== me || g.due === undefined || !met(L, me, g.p)) return [];
    const kid = L.age(g.p) < 14,
      A = `a ${g.what}`,
      n = g.what === 'cat' ? 0 : PRICE[g.what],
      purse = Math.floor(x.bag.coin),
      mice = g.what === 'cat' && o?.kind,
      ways = [],
      gets = () => {
        // out of one's own pocket, into the house's chest, out of which it is paid
        if (n) {
          x.bag.coin -= n;
          L.brings(h, 'coin', n);
        }
        L.pests.yes(h);
        return kid ? `${up(A)}! ${mice ? `The ${mice} do not know it yet. ` : ''}I will feed it. I will feed it every day! I will call it … I have to think about what I will call it!` : `I had two more reasons ready. I will keep them for the next one.${mice ? ` And the ${mice} can look for another house.` : ''}`; // prettier-ignore
      };
    if (purse >= n)
      ways.push([n ? `Yes: here are ${coins(n)} for ${A}` : `Yes: see who has ${A} for us`, gets]);
    if (mice && !L.pests.r.at[h]?.traps) ways.push(['Say that you will set traps instead', () => { L.pests.traps(h, me); L.pests.no(h); return kid ? 'A trap does not sit on your lap.' : 'You set traps last time, too. I have still got the thumb.'; }]); // prettier-ignore
    ways.push(['Say no', () => { L.pests.no(h); return kid ? 'You always say no! I will ask again. I will ask every day!' : 'No. I see. We will talk about it again.'; }]); // prettier-ignore
    return [{ key: `begs ${g.e}`, p: g.p, v: 1.4 + (mice ? 0.8 : 0) + 0.2 * g.n, hail: kid ? 'Can I ask you something? Please?' : 'I want to ask you something.', says: `${kid ? `Can we have ${A}? Please!` : `I would like us to have ${A}.`}${mice ? ` There are ${mice} in the ${L.has(h, 'grain') > 3 ? 'grain' : 'bread'}. ${kid ? `A cat would eat them all up!` : `I can hear them at night, and by now they can hear me.`}` : kid ? ` I would look after it all by myself. ${g.what === 'dog' ? 'It could sleep in my bed.' : 'It would hardly eat anything.'}` : ' The house is so quiet.'}${g.n > 1 ? ` ${kid ? 'You said no last time, but that was last time.' : 'I know what you said. I am asking all the same.'}` : ''}`, ways, off: kid ? 'You did not say no!' : 'I will take that for a maybe.' }]; // prettier-ignore
  },
  // One owes them coin.
  owed(L, me, x) {
    const h = L.home(me);
    return L.b.w.debts
      .filter(
        d =>
          d.end === null &&
          d.what === 'coin' &&
          ['money', 'goods'].includes(d.kind) &&
          [me, h].includes(now(d.owes)),
      ) // prettier-ignore
      .flatMap(d => {
        const z = now(d.owed),
          q = z?.[0] === 'h' ? L.head(z) : z,
          age = L.b.day - d.day,
          left = d.n - d.paid;
        if (!q || !next(L, me, q) || age < 4 || left < 1) return [];
        const f = tonight(L, me, x.t),
          purse = Math.floor(x.bag.coin),
          chest = Math.floor(L.has(h, 'coin')),
          ways = [],
          pays = n => L.b.pay(d.id, n, { by: me, to: L.home(q), w: 1 }),
          thanks = n => (n >= left ? 'All of it! Then there is nothing between us any more. I am glad.' : `${up(coins(n))}. It is a beginning. I will remember that you did not hide.`); // prettier-ignore
        if (purse >= 1) ways.push([`Give them ${purse >= left ? `the ${coins(left)}` : `the ${coins(purse)} you have on you`}`, () => { const n = Math.min(left, purse); x.bag.coin -= n; L.brings(L.home(q), 'coin', n); L.hear(q, pays(n)); L.shift(q, me, 0.08, null, 0.08); return thanks(n); }]); // prettier-ignore
        if (purse < left && chest + purse >= left) ways.push([`Fetch the rest from the chest at home (there ${chest === 1 ? 'is one coin' : `are ${coins(chest)}`} in it)`, () => { x.bag.coin -= purse; L.leaves(h, 'coin', left - purse); L.brings(L.home(q), 'coin', left); L.hear(q, pays(left)); L.shift(q, me, 0.1, null, 0.1); return thanks(left); }]); // prettier-ignore
        if (f) ways.push(['Swear in front of everybody that it is paid by the next feast', () => { L.feasts.swears(d.id); L.shift(q, me, 0.05, null, 0.03); return `In front of everybody. Good. Then everybody will know, too, if it is not.`; }]); // prettier-ignore
        ways.push(['Say that they will get it when you have it', () => { const row = L.temper(q).bold > 0.5; if (row) L.rows(q, me, d.why); else L.shift(q, me, -0.1); return row ? 'When you have it! Hear that, all of you? That is what a word is worth in that house!' : 'I see. Then I know where I stand.'; }]); // prettier-ignore
        return [{ key: 'owed ' + d.id, p: q, v: 1.2 + Math.min(1, left / 20) + Math.min(0.6, age / 90), hail: 'A word with you.', says: `You have owed me ${coins(left)} for ${age > 40 ? 'longer than I like to count' : `${age} days`}. ${f ? 'Tonight we sit at the same table, and I would like to have it before that.' : 'I have waited long enough, I think.'}`, ways, off: 'Running away does not make it less!' }]; // prettier-ignore
      });
  },
  // They owe one something, and would sooner say so than be asked.
  owes(L, me, x) {
    const h = L.home(me);
    return L.b.w.debts
      .filter(d => d.end === null && ['money', 'goods'].includes(d.kind) && [me, h].includes(now(d.owed)))
      .flatMap(d => {
        const z = now(d.owes),
          q = z?.[0] === 'h' ? L.head(z) : z,
          left = d.n - d.paid;
        if (!q || !next(L, me, q) || L.b.day - d.day < 4 || left < 1 || L.temper(q).dutiful < 0.35) return [];
        const what = goods(d.what, left),
          ways = [
            ['Let it go: they owe you nothing', () => { const e = L.b.tell('forgave', { by: me, to: q, place: L.b.place(me), why: [d.why].filter(Boolean), w: 1 }); for (const y of [q, me]) L.hear(y, e); L.b.forgive(d.id, 'forgiven', e); L.shift(q, me, 0.25, e, 0.1); return 'You mean it? … I had a whole speech ready. I will tell them at home. Thank you.'; }], // prettier-ignore
            ['Say that they can do you a favour instead, some day', () => { L.b.forgive(d.id, 'forgiven', d.why); L.b.owe(q, me, null, 1, { kind: 'favour', why: d.why }); L.shift(q, me, 0.08); return 'A favour. That can be worth more than coin, or less. Good: ask me when you need it.'; }], // prettier-ignore
          ];
        if (d.what === 'coin') ways.push(['Take what they have got', () => { const n = L.duns(q, d); x.bag.coin += n; return n >= left ? 'Here, then. That is all of it. I hope you need it more than we do.' : n ? `${up(coins(n))}. That is what there is in the house.` : 'You can turn my pockets out. There is nothing in them. That is what I came to say.'; }]); // prettier-ignore
        ways.push(['Tell them that you want it by tomorrow', () => { L.shift(q, me, -0.1); return 'By tomorrow. And where do I get it from by tomorrow? … Yes. Good. By tomorrow.'; }]); // prettier-ignore
        return [{ key: 'owes ' + d.id, p: q, v: 0.9 + Math.min(0.8, left / 25), hail: 'I have been meaning to come.', says: `I know what I owe you: ${what}. I have not got it. ${tonight(L, me, x.t) ? 'And I did not want to sit across from you tonight and look past you.' : 'I did not want you to hear it from somebody else.'}`, ways, off: 'Another time, then. I did try.' }]; // prettier-ignore
      });
  },
  // Somebody has fallen out with somebody, and would like it to end, but will not be the one to go.
  word(L, me, x) {
    if (x.s.word) return [];
    const { b } = L;
    return b.w.events
      .filter(
        e =>
          e.kind === 'quarrel' &&
          b.day - e.day < 90 &&
          b.day > e.day &&
          !(L.rest.settled['made up ' + e.id] > b.day - 8),
      ) // prettier-ignore
      .flatMap(e => [
        [e.by, e.to, e],
        [e.to, e.by, e],
      ]) // prettier-ignore
      .filter(
        ([p, r]) =>
          r?.[0] === 'p' &&
          b.is(p) &&
          b.is(r) &&
          r !== me &&
          next(L, me, p) &&
          next(L, me, r) &&
          L.home(p) !== L.home(r) &&
          L.feel(p, r) < 0.2 &&
          L.feel(p, me) > -0.15 &&
          L.age(p) > 15 &&
          L.age(r) > 15,
      ) // prettier-ignore
      .map(([p, r, e]) => {
        const d = open(L, 'favour', me, p),
          R = x.said.name(p, r),
          over = e.why[0] && b.knows(p, e.why[0]) && x.said.what(p, L.believed(b.knows(p, e.why[0]))),
          takes = () => ((x.s.word = { p, r, e: e.id, d: d?.id ?? null, day: b.day }), `Go to ${R}, then. Say it as if it were nothing. Say … no. You will find the words.`); // prettier-ignore
        return {
          key: `word ${p} ${r}`,
          p,
          v: 1.3 + (d ? 0.5 : 0) + 0.4 * L.temper(p).kind - (b.day - e.day) / 120,
          hail: 'Have you got a moment?',
          says: `${up(R)} and I have not spoken since ${x.said.ago(e.day) === 'yesterday' ? 'yesterday' : 'we had words'}.${over ? ` ${up(over)}.` : ''} ${tonight(L, me, x.t) ? 'And tonight we sit at the same table.' : 'It has gone on for long enough.'} I would let it rest. But I cannot be the one who goes there.${d ? ' You do owe me a favour.' : ''}`, // prettier-ignore
          ways: [
            [`Say that you will take the word to ${b.get(r).name}`, takes],
            ['Say that they have to go themselves', () => { const good = L.patches(p, r, e.id); L.shift(p, me, good ? 0.08 : -0.06); return good ? 'Myself … You are right. I am going. Now, before I think about it.' : 'You do not know them as I do. But I will try.'; }], // prettier-ignore
            ['Say that it is none of your business', () => { L.shift(p, me, d ? -0.15 : -0.05); return d ? 'It was none of mine, either, when you needed somebody.' : 'No. I suppose it is not.'; }], // prettier-ignore
          ],
          off: 'No, go on. It was nothing.',
        };
      });
  },
  // Somebody who cannot stand one, and has a reason that they know.
  sore(L, me, x) {
    const { b } = L;
    return L.grown()
      .filter(q => next(L, me, q) && L.feel(q, me) < -0.28)
      .flatMap(q => {
        const k = [...(L.tie(q, me)?.why ?? [])].reverse().map(e => b.knows(q, e)).find(k => k && b.get(k.of) && ([L.believed(k).by, b.get(k.of).to].includes(me))), // prettier-ignore
          e = k && L.believed(k),
          what = e && x.said.what(q, e);
        if (!what) return [];
        const row = b.w.events.findLast(y => y.kind === 'quarrel' && [y.by, y.to].includes(me) && [y.by, y.to].includes(q)), // prettier-ignore
          root = e.kind === 'quarrel' && e.why?.[0] && b.knows(q, e.why[0]),
          over = root && x.said.what(q, L.believed(root)),
          did = e.by === me && (DEEDS[e.kind] ?? 0) < -0.1,
          n = cap(e.n && e.what === 'coin' ? e.n : 5, 3, 12),
          ways = [];
        if (did && x.bag.coin >= n) ways.push([`Give them ${coins(n)} for it`, () => { x.bag.coin -= n; L.brings(L.home(q), 'coin', n); const y = b.tell('madegood', { by: me, to: q, what: 'coin', n, place: b.place(q), why: [k.of], w: 1 }); for (const z of [q, me]) L.hear(z, y); L.shift(q, me, 0.22, y, 0.08); L.rest.settled[q + ' ' + L.root(k.of)] = b.day; return 'Coin. … Well. It is more than I thought would ever come from you.'; }]); // prettier-ignore
        if (row && !(L.rest.settled['made up ' + row.id] > b.day - 8)) ways.push(['Hold out your hand', () => (L.reaches(q, row) ? '… I came here to shout at you. Give me that hand, before I change my mind.' : 'Put that away. I am not one of your friends.')]); // prettier-ignore
        else ways.push(['Say that you are sorry for it', () => { const v = L.temper(q).kind > 0.4; L.shift(q, me, v ? 0.15 : 0.03, null, v ? 0.05 : 0); return v ? 'Are you? … I did not think I would ever hear that.' : 'That is easily said.'; }]); // prettier-ignore
        ways.push(['Say that they should get out of your way', () => { L.rows(me, q, k.of); return L.temper(q).bold > 0.55 ? 'Out of your way! It is my road as much as yours! Look at them, everybody, that is how they talk in that house!' : 'I am going. But everybody has heard it.'; }]); // prettier-ignore
        ways.push(['Say nothing, and look at them until they have finished', () => { L.shift(q, me, -0.03); return '… And nothing to say for yourself. I thought so.'; }]); // prettier-ignore
        return [{ key: 'sore ' + q, p: q, v: 1.2 - L.feel(q, me) + 0.6 * L.temper(q).bold, hail: 'You! Stay where you are.', says: `${up(what)}.${over ? ` It was about this: ${over}.` : ''} ${tonight(L, me, x.t) ? 'And now I am to sit at one table with you, and pass you the bread.' : 'Do not think that I have forgotten it.'}`, ways, off: 'Yes, go! That is what you are good at!' }]; // prettier-ignore
      });
  },
  // Somebody who would not mind being asked.
  love(L, me, x) {
    const f = tonight(L, me, x.t);
    if (!f) return [];
    return L.grown()
      .filter(q => next(L, me, q) && L.fits(me, q) && L.feel(q, me) > 0.1)
      .map(q => ({
        key: 'love ' + q,
        p: q,
        v: 1.5 + L.feel(q, me),
        hail: 'Oh. It is you.',
        says: `I only wanted to ask … whether you know yet where you will be sitting tonight. At ${f.name} everybody sits where they like.`, // prettier-ignore
        ways: [
          ['Say that you will keep a place for them', () => { x.s.beside = q; L.calls(q); L.shift(q, me, 0.06, null, 0.03); return 'Good! I mean: good. Then I know where to look.'; }], // prettier-ignore
          ['Ask why they want to know', () => { const v = L.calls(q); x.s.beside = q; return v > 0.3 ? 'Why! … Because I would like to sit there too, if you must have it said. There. Now I have said it.' : 'No reason. One asks. It does not matter … I will look for you, then.'; }], // prettier-ignore
          ['Say that you have promised it to somebody', () => { L.shift(q, me, -0.1); return 'Oh. Of course. I only asked.'; }], // prettier-ignore
        ],
        off: 'It does not matter!',
      }));
  },
  // Somebody has taken something from them, and they don't know who. Perhaps one does; perhaps it was oneself.
  robbed(L, me, x) {
    const { b } = L;
    return b.w.events
      .filter(e => e.kind === 'theft' && e.by && e.to && b.day - e.day < 50)
      .flatMap(e => {
        const q = e.to[0] === 'h' ? L.head(e.to) : e.to;
        if (!q || !b.is(q) || !next(L, me, q) || L.rest.settled[q + ' ' + L.root(e.id)]) return [];
        const k = b.knows(q, e.id);
        if (k && L.believed(k).by) return [];
        const mine = e.by === me,
          ours = !mine && L.home(e.by) === L.home(me),
          known = b.knows(me, e.id),
          who = known && L.believed(known).by,
          sees = who && who !== me && b.is(who),
          foe = L.grown().filter(y => next(L, me, y) && L.home(y) !== L.home(q) && y !== who && L.feel(me, y) < -0.25).sort((y, z) => L.feel(me, y) - L.feel(me, z))[0], // prettier-ignore
          ways = [];
        if (mine && x.bag.coin >= 1) {
          const n = Math.max(1, Math.min(Math.floor(x.bag.coin), e.what === 'coin' ? e.n : Math.round(0.5 * (e.n ?? 4)))); // prettier-ignore
          ways.push([`Say that it was you, and give them ${coins(n)}`, () => { x.bag.coin -= n; return L.ownsUp(e.id, n) > 0 ? '… You. I would have sworn for you. That you say it to my face counts for something. Not for everything.' : 'You! And you let me stand here and ask! Give me that. And now get out of my sight.'; }]); // prettier-ignore
        }
        if (sees) ways.push([`Say what you know: it was ${x.said.name(null, who)}`, () => { L.tellTo(me, known, q); L.shift(q, me, 0.12, null, 0.08); if (ours) L.shift(who, me, -0.3); return known.sure > 0.7 ? `${b.get(who).name}? … ${b.get(who).name}! And still says good morning to me! Thank you. I will know what to do.` : `You are not certain. But I had thought of ${b.get(who).name} myself. I will keep my eyes open.`; }]); // prettier-ignore
        if (foe) ways.push([`Say that it was ${b.get(foe).name}, which is not so as far as you know`, () => { L.hear(q, e.id, { how: 'told', from: me, sure: 0.6, as: { by: foe } }); return `${b.get(foe).name}. I knew it. I always knew it. That will cost somebody dear.`; }]); // prettier-ignore
        ways.push([mine || sees ? 'Say that you have not seen anything' : 'Say that you have heard nothing, but will listen', () => { if (!mine && !sees) L.shift(q, me, 0.04); return mine ? 'Nobody has. … You would tell me, would you not?' : 'Nobody has ever seen anything here. It is always the same.'; }]); // prettier-ignore
        // whoever knows nothing and has nobody to blame can still ask
        if (ways.length < 2) ways.push(['Ask who has been by lately', () => { L.shift(q, me, 0.02); return 'Everybody. It is a village. That is just what I have been lying awake over.'; }]); // prettier-ignore
        return [{ key: 'robbed ' + e.id, p: q, v: 1.2 + (mine ? 1 : sees ? 0.6 : 0) - (b.day - e.day) / 60, hail: 'You there! You have eyes in your head.', says: `${up(goods(e.what, e.n))} ${was(e)} taken from our house, ${x.said.ago(e.day)}, and nobody can tell me by whom. I am asking everybody. Did you see anything? Or hear anything?`, ways, off: 'And there goes another who has seen nothing.' }]; // prettier-ignore
      });
  },
  // Somebody knows what one did, and has thought about what that is worth.
  hush(L, me, x) {
    const { b } = L,
      h = L.home(me),
      n = L.price(me);
    if (L.has(h, 'coin') < 6) return [];
    return b.w.events
      .filter(e => e.by === me && ['theft', 'tookback', 'squeezed'].includes(e.kind) && b.day - e.day < 90)
      .flatMap(e => L.grown().map(q => [e, q, b.knows(q, e.id)]))
      .filter(
        ([e, q, k]) =>
          k &&
          L.believed(k).by === me &&
          next(L, me, q) &&
          ![e.to, L.head(e.to) ?? ''].includes(q) &&
          L.home(q) !== e.to &&
          L.feel(q, me) < 0.2 &&
          L.temper(q).greedy > 0.45 &&
          !L.rest.settled[q + ' ' + L.root(e.id)] &&
          !b.w.debts.some(d => d.kind === 'silence' && d.why === e.id),
      ) // prettier-ignore
      .map(([e, q, k]) => {
        const v = e.to[0] === 'h' ? L.head(e.to) : e.to,
          V = v ? b.get(v).name : 'them',
          tells = () => { if (v && b.is(v)) L.tellTo(q, k, v); L.rest.settled[q + ' ' + L.root(e.id)] = b.day; }; // prettier-ignore
        return {
          key: `hush ${q} ${e.id}`,
          p: q,
          v: 2.4,
          hail: 'You and I should talk. Not so loud.',
          says: `${up(x.said.what(q, L.believed(k)))}. I know it, and ${V} does not. It would be a pity if somebody said so${tonight(L, me, x.t) ? ' tonight, over the soup' : ''}. ${up(coins(n))}, and I have a very bad memory.`, // prettier-ignore
          ways: [
            [`Fetch ${coins(n)} out of the chest for it`, () => { L.silences(q, k, me, n); L.shift(me, q, -0.2); return 'What was I saying? I have quite forgotten. A fine day for it.'; }], // prettier-ignore
            [`Say that you will tell ${V} yourself`, () => { L.rest.settled[q + ' ' + L.root(e.id)] = b.day; x.s.says = { e: e.id, q }; return 'You will not. … Will you? I would like to see that.'; }], // prettier-ignore
            ['Ask what people will say of somebody who knew it all along, and came for coin', () => { if (L.temper(q).bold < 0.55) { L.rest.settled[q + ' ' + L.root(e.id)] = b.day; L.shift(q, me, -0.05); return 'I … It was only a joke. Nobody needs to know that I asked.'; } tells(); return `They will say that I told ${V} the truth. Which I am going to do now.`; }], // prettier-ignore
            ['Tell them to say it to whoever they like', () => { tells(); L.shift(q, me, -0.08); return `Good. ${V} will be glad to hear it.`; }], // prettier-ignore
          ],
          off: `As you like. ${V} has time for me, I am sure.`,
        };
      });
  },
  // A child who knows something before everybody else.
  tidings(L, me, x) {
    const { b } = L,
      dear = id => (id?.[0] === 'p' && id !== me && b.is(id) ? Math.abs(L.feel(me, id)) + (L.kin.of(me, id)?.near ?? 0) : 0); // prettier-ignore
    const l = L.people()
      .filter(q => L.age(q) >= 6 && L.age(q) < 14 && met(L, me, q) && L.feel(q, me) > -0.1)
      .flatMap(q => [q, ...b.members(L.home(q))].flatMap(y => L.known(y).map(k => ({ q, y, k })))) // what is said at home, children hear
      .filter(({ k }) => b.day - b.get(k.of).day < 24 && !b.knows(me, k.of) && !DAILY.includes(b.get(k.of).kind) && L.believed(k).by !== me); // prettier-ignore
    const o = l
      .map(o => {
        const e = L.believed(o.k),
          size = SPICE[e.kind] ?? Math.max(0, -(DEEDS[e.kind] ?? 0)) + (WRONG.includes(e.kind) ? 0.3 : 0);
        return { ...o, e, v: size < 0.3 ? 0 : size + 0.5 * (dear(e.by) + dear(e.to)) };
      }) // prettier-ignore
      .sort((p, q) => q.v - p.v)[0];
    const what = o && o.v > 0.5 && x.said.what(o.q, o.e);
    if (!what) return [];
    const from = o.y === o.q ? 'I saw it myself. Nearly.' : `They talk about it at home when they think that I am asleep. ${b.get(o.y).name} said it.`, // prettier-ignore
      knows = () => L.hear(me, o.k.of, { how: 'told', from: o.y === o.q ? o.q : o.y, sure: 0.75 * o.k.sure, as: o.k.as }); // prettier-ignore
    return [{
      key: `tidings ${o.k.of}`,
      p: o.q,
      v: 0.8 + Math.min(1, o.v),
      hail: 'I know something! I know something!',
      says: `Do you want to hear it? You must not say that you have it from me. ${up(what)}!`,
      heard: knows,
      ways: [
        ['Ask how they come to know it', () => from],
        ...(x.bag.coin >= 1 ? [['Give them a coin for it', () => { x.bag.coin--; L.give(o.q, 'coin', 1, me); return 'A whole one! I will listen at every door from now on!'; }]] : []), // prettier-ignore
        ['Say that one does not carry such things about', () => { L.shift(o.q, me, -0.04); return 'But it is true! Everybody else gave me something …'; }], // prettier-ignore
      ],
      off: 'Then I will tell somebody else!',
    }]; // prettier-ignore
  },
  // There is nothing in the house next door.
  needy(L, me, x) {
    const h = L.home(me),
      what = EATEN.find(k => L.has(h, k) >= 6);
    return L.grown()
      .filter(
        q => next(L, me, q) && L.head(L.home(q)) === q && L.lasts(L.home(q)) < 3 && L.feel(q, me) > -0.3,
      )
      .map(q => {
        const f = tonight(L, me, x.t),
          ways = [];
        if (x.bag.food >= 1) ways.push(['Give them what you carry', () => { const n = Math.min(3, Math.floor(x.bag.food)); x.bag.food -= n; L.give(q, 'bread', 4 * n, me); return 'You had that for yourselves … I will not forget it. None of us will.'; }]); // prettier-ignore
        if (what && L.lasts(h) > 6) ways.push([`Let them take ${goods(what, 6)} from your shelf`, () => { L.shares(q, what, 6); return 'I did not like to ask. You made it easy. When you need somebody, send for me.'; }]); // prettier-ignore
        ways.push(['Say that you have little enough yourselves', () => { const e = L.b.tell('refused', { by: me, to: q, what: 'food', place: L.b.place(q), why: [], w: 1 }); for (const y of [q, me]) L.hear(y, e); return 'No. Of course. I only thought … It does not matter.'; }]); // prettier-ignore
        return { key: 'needy ' + L.home(q), p: q, v: 1.3, hail: 'May I ask you something?', says: `${f ? `Everybody is carrying something to the tables, and we ` : 'We '}have had thin soup for days. I do not ask for the big ones, but the little ones do not understand it. Could you spare something?`, ways, off: 'Yes. You are busy. I see that.' }; // prettier-ignore
      });
  },
};
export const kinds = Object.keys(KINDS);

export function business(L, me, x) {
  return Object.entries(KINDS)
    .flatMap(([kind, f]) => f(L, me, x).map(o => ({ kind, ...o })))
    .filter(o => !(L.b.day - (L.rest.asked[`${me} called ${o.key}`] ?? -99) < 12))
    .sort((a, b) => b.v - a.v);
}
// How many different people would come, each with something else: for whoever looks for a good life to begin in (js/life.js).
export function callers(L, me, x) {
  const l = [];
  for (const o of business(L, me, x)) if (!l.some(y => y.p === o.p || y.kind === o.kind)) l.push(o);
  return l;
}

// A word one carries for somebody (KINDS.word): what one can say to the other, [[text, f]].
export function carried(L, me, x, r) {
  const { word } = x.s;
  if (!word || word.r !== r) return [];
  const { b } = L,
    { p, e, d } = word,
    P = b.get(p).name,
    done = () => {
      x.s.word = null;
      if (d && b.get(d).end === null) b.forgive(d, 'returned', e);
    },
    good = () => (L.shift(p, me, 0.15, null, 0.08), done());
  if (!b.is(p) || !L.home(p)) return ((x.s.word = null), []);
  return [
    [`Say that ${P} would let it rest, if they would`, () => {
      const took = L.patches(p, r, e);
      good();
      return took ? `Did ${P} say that? … I have been waiting to hear it since the day after. Tell them that there is a place beside me.` : `${P} sends somebody. ${P} could have come. No.`; // prettier-ignore
    }],
    [`Say that ${P} is sorry, and has not slept since, which ${P} never said`, () => {
      L.shift(r, p, 0.25);
      const took = L.patches(p, r, e),
        found = took && L.temper(r).open > 0.5;
      good();
      if (found) L.shift(p, me, -0.12);
      return took ? `Not slept! … Poor fool. I will go over there at once${found ? ` and say that I heard it` : ''}.` : `Then ${P} knows now how it has been for me. It is too late for that.`; // prettier-ignore
    }],
    [`Say that ${P} calls them a liar in front of everybody, which is not so`, () => {
      L.shift(r, p, -0.2);
      const q = L.rows(r, p, e);
      done();
      if (b.knows(p, q)) L.shift(p, me, -0.35, q, -0.3);
      return `A liar! … I will tell ${P} what I think of that, and I will not do it quietly.`;
    }],
  ]; // prettier-ignore
}

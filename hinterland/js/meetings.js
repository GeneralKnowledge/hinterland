// Two people who run into each other: somebody comes out of the wood to one of those who live by themselves (loners.js), they stand for a minute, something
// changes hands, and they part. No price, no errand, and nothing that is counted anywhere. Who comes is always one of the few who know that house, and on
// which day follows from the house and the date alone, so nothing is saved but the dead.
//   on(o, date)      { s: one of MET, day, who: the visitor's number } for a house of lone.js, or null
//   joins(e, m, l)   puts it into the day l of whoever lives there (offland.js); null if that day has no room for it
import { hash } from 'base/random.js';
import { way, ground } from './offland.js';

const OFTEN = 0.34, // of all days
  LONG = 0.026, // of a day, how long they stand there
  STEP = 0.003, // and how long it takes to hand something over
  OFF = 26, // metres along the path into the wood, from the door
  D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  to = (a, b) => Math.atan2(a[0] - b[0], a[1] - b[1]);

// Which of those in a house it is that stands at the end of the path.
export const HOST = { hunt: 0, coal: 1, fish: 0, mill: 0, wheel: 1 };
// house, who comes, what they bring, what they go home with, and what is said, the visitor first, by turns. $h, $v: their names.
export const MET = [
  ['hunt', 'hermit', 'basket', 'catch', ['Candles. I made too many. One sits there and makes them.', 'A hare. It ran into the only snare that I had forgotten.', 'It will rain tomorrow. I have it in the knee.', 'You had it in the knee last week.', 'And one day it will have rained.']],
  ['hunt', 'hermit', 'basket', null, ['You are $h. I have been saying it on the way, so as not to lose it.', 'And you are $v.', 'Yes. I had that one already.', 'Was there something?', 'No. I only wanted to say it to somebody.']],
  ['hunt', 'gatherer', 'basket', 'catch', ['Those are the good ones. That one is not. I left it in, so that you learn it.', 'Which one?', 'You will find out. No. That one. Give it here.', 'Take the bird. I have eaten bird since Sunday.']],
  ['hunt', 'soldier', null, 'catch', ['Were you at the ford?', 'On the other side of it.', 'Ah. Then that was you who shouted.', 'It was cold. Does the shoulder still hurt?', 'Only when I lift something. So I stopped lifting.']],
  ['hunt', 'shepherd', 'sack', null, ['Wool. It is what the hedge kept. The hedge did not want it back.', 'I saw your ewe by the stream. The one with the opinion.', 'She is not lost. She is making a point.']],
  ['hunt', 'exile', null, 'catch', ['I am not supposed to be here.', 'I am not supposed to have two.', 'I could mend something for it.', 'You could take it and go, before we are both polite.']],
  ['coal', 'hermit', null, 'sack', ['Is it warm there, beside it?', 'On one side. Then one turns round.', 'I had a fire that lasted all winter once. I called it $h.', 'That is my name.', 'Is it? Then we have met.']],
  ['coal', 'pedlar', 'basket', 'sack', ['Needles, thread, a bell. Nobody has ever bought the bell.', 'What does it do?', 'It rings. Then one looks round.', 'There is nobody here to look round.', 'That is what they all say. Here. Take the bell.']],
  ['coal', 'gatherer', 'basket', null, ['You have a splinter. Give me the hand.', 'It is not a splinter, it is a hand. They all look like that.', 'There. That was a tree.', 'I had got used to it.']],
  ['coal', 'soldier', null, null, ['That smoke. I thought for a moment that it was somewhere else.', 'It is only wood.', 'Yes. I will just stand here, until it is only wood.']],
  ['fish', 'hermit', 'basket', 'catch', ['Do they mind, when you pull them out?', 'They have never said.', 'I would say something.', 'That is why you live alone, and they do too, now.']],
  ['fish', 'shepherd', 'sack', 'catch', ['Cheese. It fell into the ash. It is better for it.', 'Fish. It fell into the boat.', 'My father said never to eat what has no feet.', 'What did he die of?', 'A cow.']],
  ['fish', 'exile', null, 'catch', ['There was a fish on the stone again this morning.', 'Was there? It must have jumped.', 'It was cleaned.', 'They are very clean animals.']],
  ['fish', 'soldier', 'basket', 'catch', ['I have not been in a boat since.', 'It is tied up. One can sit in it.', 'Not today.', 'It is tied up tomorrow as well.']],
  ['mill', 'pedlar', 'basket', 'sack', ['Has it turned today?', 'It has thought about it.', 'I have ribbons. They show you where the wind comes from.', 'I have a mill. It shows me that it does not.']],
  ['mill', 'gatherer', 'basket', null, ['I can see your sails from my kitchen. When they stop I put the kettle on.', 'Then you drink a good deal.', 'It is how I know what time it is.']],
  ['mill', 'shepherd', 'sack', 'sack', ['I have carried this up the hill, and now I am going to carry it down again.', 'It is flour now.', 'It is just as heavy.', 'I could keep some.', 'I see. So that is how it works.']],
  ['wheel', 'hermit', null, 'sack', ['How do you sleep, with that?', 'How do you sleep without?', 'I listen to the mice.', 'There you are.']],
  ['wheel', 'gatherer', 'basket', null, ['Cress. It grows below your wheel. So it is half yours.', 'Which half?', 'The wet one.']],
  ['wheel', 'exile', null, 'sack', ['It is only the sweepings that I am asking for.', 'We do not sweep. We would only find things.', 'That is a whole sack.', 'Then somebody must have swept very badly.']],
]; // prettier-ignore
// What each of them says to whoever stands there as well.
export const ASIDE = {
  hermit: ['Two in one day. I shall have to lie down.', 'I speak to people every month or so. It keeps the voice from closing.', 'I live further up. No, further. You would have to be lost.'], // prettier-ignore
  pedlar: ['I go round. When I have been everywhere I start again, and they have all grown older.', 'I am not selling today. Today I am only carrying it.', 'The best part of the road is the bit where one stops.'], // prettier-ignore
  shepherd: ['They are over there. They are always over there.', 'I have forty of them and I am the only one who worries.', 'I only came down because one does not hear any words up there.'], // prettier-ignore
  soldier: ['I walk. It is the standing about that gets into the leg.', 'We were on different sides. It turns out that there was only one hill.', 'Nobody asks what I did. That is why I come here.'], // prettier-ignore
  gatherer: ['I know where they grow. I am not going to look in that direction now.', 'One bends down for eighty years, and then it is not worth the trouble to get up.', 'Take care where you step. That is supper.'], // prettier-ignore
  exile: ['You have not seen me. You need not say it in a special voice.', 'I had a door. It was a brown one.', 'They were right, more or less. It is the more that I think about.'], // prettier-ignore
};
const HOSTS = [
  'That is $v. $v comes by. I have never asked where from.',
  'We are not friends. We only stand here now and then.',
  'I had something over. It would only have gone bad.',
];

// How the visitor is spoken of before anybody knows their name.
export const CALLED = { hermit: 'a hermit', pedlar: 'a pedlar', shepherd: 'a shepherd', soldier: 'an old soldier', gatherer: 'somebody who looks for mushrooms', exile: 'somebody who was sent away' }; // prettier-ignore

export function on(o, date) {
  if (HOST[o.kind] === undefined || hash(o.k, date, 1990) > OFTEN) return null;
  const l = MET.filter(m => m[0] === o.kind),
    // not the same as the last few times
    m = l[(Math.floor(hash(o.k, 3, 1991) * l.length) + date) % l.length];
  return { s: m, day: date, who: 191000 + (o.k % 1200) * 6 + Object.keys(ASIDE).indexOf(m[1]) };
}
// The place where they meet, and the way on from there by which the other comes and goes: { p, l } or null.
export function place(e) {
  if (e.meets !== undefined) return e.meets;
  const { front, wood } = ground(e);
  let l = wood[0];
  if (!l) {
    // a mill has no wood to go to: away from the door, whichever side is dry
    for (const a of [Math.PI, 2.2, -2.2, 1.2, -1.2]) {
      const b = e.o.yaw + a,
        w = way(front, [front[0] + Math.sin(b) * 60, front[1] + Math.cos(b) * 60], e.o.k);
      if (w) {
        l = w;
        break;
      }
    }
  }
  if (!l) return (e.meets = null);
  let d = 0,
    i = 0;
  while (i < l.length - 2 && d < OFF) d += D(l[i], l[++i]);
  const end = l.at(-1),
    a = to(end, l[i]),
    more = [0, 0.5, -0.5, 1, -1].reduce((w, t) => w ?? way(end, [end[0] + Math.sin(a + t) * 70, end[1] + Math.cos(a + t) * 70], e.o.k + 5), null); // prettier-ignore
  return (e.meets = { p: l[i], back: l.slice(0, i + 1), l: [...l.slice(i + 1), ...(more ?? []).slice(1)] });
}
const speedy = (l, speed) => l.reduce((a, p, i) => a + (i ? D(p, l[i - 1]) : 0), 0) / speed;
// speed: metres in a day of walking. Gives { l: the host's day, guest: the visitor's, from, till, at: when they stand together, p }.
export function joins(e, m, l, speed) {
  const w = place(e);
  if (!w || w.l.length < 3) return null;
  const go = [w.p, ...w.l],
    // where the other stops, a step or two off
    q = [w.p[0] + Math.sin(to(w.l[0], w.p)) * 1.35, w.p[1] + Math.cos(to(w.l[0], w.p)) * 1.35],
    [, , brings, takes] = m.s,
    fits = l
      .map((s, k) => {
        if (!k || s.boat || !l[k + 1] || l[k - 1].boat) return null;
        // a miller hardly ever sits, and leaves a job for it
        if (e.o.kind === 'mill' ? !s.act || s.carry : !s.seat || !/sit|whittle/.test(s.act ?? ''))
          return null;
        const from = [l[k - 1].p, ...w.back.slice(1)],
          out = speedy(from, speed),
          home = speedy([w.p, ...[...w.back].reverse().slice(1, -1), s.p], speed);
        return l[k + 1].t - s.t > out + home + LONG + 2 * STEP + 0.006 ? { k, from, out, home } : null;
      })
      .filter(Boolean);
  if (!fits.length) return null;
  const f = fits[Math.floor(hash(e.o.k, m.day, 1992) * fits.length)],
    sit = l[f.k],
    yaw = to(w.p, q), // the way a body looks is the way from what it looks at
    added = [];
  let t = sit.t,
    was = l[f.k - 1].p;
  const step = (p, more) => {
    added.push({ t, p, ...more });
    t += D(was, p) / speed;
    was = p;
  };
  for (const p of f.from.slice(1, -1)) step(p, takes && { carry: takes });
  step(w.p, { act: 'idle-listening', yaw, ...(takes && { carry: takes }) });
  const at = t,
    mid = at + 0.55 * LONG,
    end = at + LONG;
  added.push({ t: mid, p: w.p, act: takes || brings ? 'interact' : 'idle-talking', yaw });
  added.push({ t: mid + STEP, p: w.p, act: 'idle-talking', yaw, ...(brings && { carry: brings }) });
  t = end;
  for (const p of [...w.back].reverse().slice(1, -1)) step(p, brings && { carry: brings });
  const rest = { ...sit, t, ...(brings && { carry: brings }) };
  const walk = speedy([...w.l].reverse().concat([q]), speed),
    guest = [];
  t = at - walk - 0.002;
  const far = w.l.at(-1);
  guest.push({ t: -1, p: far });
  was = far;
  const from = t;
  for (const p of [...w.l].reverse().slice(1)) {
    guest.push({ t, p, ...(brings && { carry: brings }) });
    t += D(was, p) / speed;
    was = p;
  }
  guest.push({ t, p: q, act: 'idle-talking', yaw: yaw + Math.PI, ...(brings && { carry: brings }) });
  guest.push({ t: mid, p: q, act: takes || brings ? 'interact' : 'idle-listening', yaw: yaw + Math.PI });
  guest.push({ t: mid + STEP, p: q, act: 'idle-listening', yaw: yaw + Math.PI, ...(takes && { carry: takes }) }); // prettier-ignore
  t = end;
  was = q;
  for (const p of w.l) {
    guest.push({ t, p, ...(takes && { carry: takes }) });
    t += D(was, p) / speed;
    was = p;
  }
  return { l: [...l.slice(0, f.k), ...added, rest, ...l.slice(f.k + 1)], guest, from, till: t, at: [at, end], p: w.p, go }; // prettier-ignore
}
const named = (s, h, v) => s.replaceAll('$h', h).replaceAll('$v', v);
// What is being said at that time of the day: { n, by: 'h' or 'v', text } or null.
export function said(m, part, h, v) {
  const [a, b] = m.at,
    lines = m.s[4];
  if (part < a || part >= b) return null;
  const n = Math.floor(((part - a) / (b - a)) * lines.length);
  return { n, by: n % 2 ? 'h' : 'v', text: named(lines[n], h, v) };
}
export const aside = (m, visitor, n, h, v) => {
  const l = visitor ? ASIDE[m.s[1]] : HOSTS;
  return named(l[(n + m.day) % l.length], h, v);
};

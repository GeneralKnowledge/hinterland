// What is said at the table behind a fighting pit, by those who sit there: nothing but what is so. Who boxes tonight and what is to be known about them, how last night went, who
// cannot stand whom, who has done whose work. Whoever says it is somebody at that table, and nobody says anything about themselves that they would rather not hear said.
//   talk(P, ids, day, name)   P: the pit (base/pit.js), ids: who sits there. Gives lines, the one that matters most today first; the same ones all day
import { hash } from 'base/random.js';
import { SO } from './pitcallers.js';

const num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  DID = {
    ring: 'swept the ring',
    sand: 'swept in here',
    water: 'carried the water',
    pot: 'stood at the pot',
  };
export function talk(P, ids, day, name) {
  const { s, back } = P,
    l = [],
    // somebody at the table who is none of these
    by = (...not) => ids.filter(id => !not.includes(id)).sort((a, b) => hash(num(a), day, 3381 + l.length) - hash(num(b), day, 3381 + l.length))[0], // prettier-ignore
    say = (who, text) => who && l.push(`${name(who)}: “${text}”`),
    tonight = s.night?.day === day ? s.night.bouts.filter(b => b.won === undefined) : [];
  for (const b of tonight) {
    const [x, y] = P.stand(b).map(t => t[0]);
    if (!x || !y || b.run) continue;
    const me = [x, y].includes('you'),
      foe = x === 'you' ? y : x;
    if (me) {
      say(by(foe), `${name(foe)} and you tonight. I have my soup on it. I am not telling you on whom.`);
      if (ids.includes(foe)) say(foe, back.likes(foe, 'you') > 0.1 ? 'We do not have to talk about tonight. Pass me that.' : 'Eat. You will want something to bring up.'); // prettier-ignore
    } else say(by(x, y), `${name(x)} against ${name(y)} tonight.${P.calls.sees(foe)[0] ? ` ${SO[P.calls.sees(foe)[0]](name(foe))}` : ''}`); // prettier-ignore
  }
  const night = s.log.findLast(e => day - e.day === 1 && e.won !== undefined && e.beaten === undefined),
    last = night && {
      won: [night.a, night.b][night.won],
      lost: [night.a, night.b][1 - night.won],
      came: night.how !== 'did not come',
    };
  if (last) say(by(last.won, last.lost), last.won === 'you' ? `They were still talking about you at the bar when I had swept up, and ${name(last.lost)} has said nothing since.` : last.lost === 'you' && !last.came ? 'They called your name three times last night. I counted. Then they called somebody else’s.' : last.lost === 'you' ? 'You got up too early last night. Lie there. Count. Nobody pays you for getting up.' : `${name(last.won)} beat ${name(last.lost)} last night. I had thought so, and I said so, and nobody listens to me.`); // prettier-ignore
  // who has done what since this morning, and for whom
  const { work } = back,
    mine = Object.keys(work.s.by).find(j => work.s.by[j] === 'you'),
    other = Object.keys(work.s.by).find(j => work.s.by[j] && work.s.by[j] !== 'you');
  if (mine) say(by(), `You have ${DID[mine]} today. I saw it. I did not help, but I saw it.`);
  else if (other) say(by(work.s.by[other]), `${name(work.s.by[other])} has ${DID[other]}. Somebody has to, and it is never the ones who talk.`); // prettier-ignore
  // two who would rather not sit at one table
  const all = back.lives.filter(id => id !== 'you'),
    sour = all.flatMap(a => all.filter(b => b !== a).map(b => [back.likes(a, b), a, b])).sort((p, q) => p[0] - q[0])[0]; // prettier-ignore
  if (sour?.[0] < -0.3) say(by(sour[1], sour[2]), `Do not put ${name(sour[1])} beside ${name(sour[2])}. Not at the table, and not anywhere.`); // prettier-ignore
  if (s.champ && s.champ.id !== 'you' && all.length) say(by(s.champ.id), `Nobody has beaten ${name(s.champ.id)} yet. I have tried. I do not remember it.`); // prettier-ignore
  const great = s.great - day;
  if (great > 0 && great < 6) say(by(), `${great === 1 ? 'Tomorrow' : `In ${great} days`} the ropes come down. I like it better with ropes. One can hold on to a rope.`); // prettier-ignore
  const owes = all.filter(id => P.man(id)?.owes > 0).sort((a, b) => P.man(b).owes - P.man(a).owes)[0];
  if (owes) say(ids.includes(owes) ? owes : by(), ids.includes(owes) ? 'I count it every night, what I owe them. It is the only sum I can do.' : `${name(owes)} owes them more than any of us. You can see it in how they hold a spoon.`); // prettier-ignore
  return l.slice(0, 5);
}

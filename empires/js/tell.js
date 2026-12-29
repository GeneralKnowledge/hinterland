// What happened, in words. Nothing here is made up: every sentence is one event of ages.js and what it says it came from.
import { KNOWS } from './minds.js';
import { titleOf } from './realms.js';
const num = n => Math.round(n).toLocaleString('en'),
  about = n => num(n > 2000 ? Math.round(n / 100) * 100 : n > 100 ? Math.round(n / 10) * 10 : n),
  cap = s => s[0].toUpperCase() + s.slice(1),
  many = (n, one, more = one + 's') => (n === 1 ? `one ${one}` : `${num(n)} ${more}`);
export { num, about, cap };

const BUILT = {
    court: ['a hall for its ruler', 'a palace', 'a palace with gilded roofs that can be seen from the sea'],
    temple: ['a temple', 'a great temple', 'a temple larger than any building before it'],
    school: ['a school', 'an academy with a library', 'a house of learning with towers to watch the stars from'],
  },
  WALL = ['', 'an earth bank with a fence', 'a stone wall', 'a double wall with towers'],
  WHY = { hunger: 'after bread ran short', taxes: 'over taxes', belief: 'over what may be believed', people: 'because its people never felt they belonged', distance: 'because its rulers were far away', unpaid: 'when officials and soldiers went unpaid', heir: 'when nobody agreed who should rule next', war: 'after lost battles' },
  FOR = { belief: 'over their beliefs', 'old wrongs': 'over old wrongs', riches: 'for its riches', glory: 'because its ruler wanted a name', throne: 'over the throne', rising: 'to bring it back' },
  BORN = { famine: 'years of hunger', plague: 'the sickness', war: 'the war', fear: 'years of fear', new: 'too much reading, said its enemies' };

// how much it is worth stopping for: 0 to 3
export function tell(w, e) {
  const P = i => w.places[i]?.name ?? 'somewhere',
    R = (i, y = e.year) => titleOf(w, w.realms[i], y),
    who = i => {
      const p = w.people[i];
      return p ? `${p.name} ${p.line}` : 'somebody';
    },
    B = i => w.creeds[i]?.name ?? '';
  switch (e.kind) {
    case 'arrive':
      return `${about(e.n)} ${w.folks[e.folk].name} come ashore: ${e.text}.`;
    case 'landed':
      return `They found ${P(e.place)}.`;
    case 'welcome':
      return `${P(e.place)} takes them in.`;
    case 'seized':
      return `The ${w.folks[e.folk].name} take ${P(e.place)} from the people they found there.`;
    case 'found':
      return `Families from ${P(e.from)} found ${P(e.place)}${e.ruin ? `, beside what is left of ${P(e.ruin)}` : ''}.`;
    case 'ruin':
      return `The last people leave ${P(e.place)}${e.n > 300 ? `, where ${about(e.n)} once lived` : ''}.`;
    case 'famine':
      return `Hunger in ${P(e.place)}: ${about(e.n)} die.`;
    case 'plague':
      return `Sickness comes to ${P(e.place)} with the traders and spreads along the roads. ${about(e.n)} die.`;
    case 'mine':
      return `The silver of ${P(e.place)} runs out.`;
    case 'creed':
      return `${who(e.who)} begins to preach ${B(e.creed)} in ${P(e.place)}. It comes from ${BORN[e.what]}.`;
    case 'learned':
      return `${P(e.place)} finds out ${{ letters: 'how to write things down', arches: 'how to build an arch', lenses: 'how to grind lenses', steel: 'how to make steel', print: 'how to print', powder: 'black powder', plough: 'the heavy plough', remedies: 'remedies that work', stars: 'how to reckon by the stars', ships: 'how to build ships with a keel and sails', mills: 'how to let water drive a mill', water: 'how to lead clean water into a town', ditches: 'how to lead rivers onto dry fields', rotation: 'how to rest a field under clover', engines: 'engines driven by steam' }[KNOWS[e.know].id]}${e.school ? ', in its school' : ''}.`; // prettier-ignore
    case 'king':
    case 'dead':
      return `${who(e.who)}, ruler of ${R(e.realm)}, dies after ${many(Math.max(1, e.n), 'year')}.`;
    case 'child':
      return `A child of ${e.n}, ${who(e.who)}, inherits ${R(e.realm)}. ${who(e.to)} rules in its name.`;
    case 'regent':
      return `${who(e.who)}, who ruled for the young ${who(e.to)}, keeps the throne of ${R(e.realm)}. The heir is not seen again.`;
    case 'coup':
      return `The soldiers put ${who(e.who)} on the throne of ${R(e.realm)}.`;
    case 'turn':
      return { priests: `The priests now rule ${P(w.realms[e.realm].seat.id)}. ${who(e.who)} speaks for them.`, council: `${P(w.realms[e.realm].seat.id)} has had enough of kings. A council rules, with ${who(e.who)} at its head.`, king: `${who(e.who)} makes an end of the ${e.was === 'priests' ? 'rule of priests' : 'council'} in ${P(w.realms[e.realm].seat.id)} and takes a crown.` }[e.what]; // prettier-ignore
    case 'union':
      return `No child is left to inherit ${R(e.to)}. It goes to ${R(e.realm)} without a war.`;
    case 'league':
      return `${P(w.realms[e.realm].seat.id)} and ${w.realms[e.to].name} swear to stand together, for fear of ${R(e.by)}.`;
    case 'sworn':
      return `${P(e.place)} swears loyalty to ${R(e.realm)}.`;
    case 'yield':
      return `${P(e.place)} opens its gates to ${R(e.realm)}.`;
    case 'war':
      return e.what === 'rising' ? `${cap(R(e.realm))} sends soldiers against the rising in ${w.realms[e.to].name}.` : `${cap(R(e.realm))} goes to war with ${R(e.to)}, ${FOR[e.what]}.`;
    case 'battle':
      return `${cap(R(e.realm))} ${e.win ? 'wins' : 'loses'} at ${P(e.place)}. ${about(e.n)} are dead.`;
    case 'taken':
      return `${cap(R(e.realm))} takes ${P(e.place)} from ${R(e.to)}.`;
    case 'sacked':
      return `${cap(R(e.realm))} takes ${P(e.place)} and burns it.`;
    case 'peace':
      return `Peace between ${R(e.realm)} and ${R(e.to)} after ${many(Math.max(1, e.n), 'year')} and ${about(e.dead)} dead.`;
    case 'revolt':
      return `${P(e.place)}${e.n > 1 ? ` and ${many(e.n - 1, 'other town')}` : ''} leave${e.n > 1 ? '' : 's'} ${R(e.realm)}, ${WHY[e.what]}.`;
    case 'claim':
      return `${who(e.who)}, governor of ${P(e.place)}, claims the throne of ${R(e.realm)} and takes ${many(e.n, 'town')} along.`;
    case 'wall':
      return `${P(e.place)} finishes ${WALL[e.n]}.`;
    case 'great':
      return `${who(e.who)} gives ${P(e.place)} ${BUILT[e.what][e.n - 1]}.`;
    case 'bent':
      return { court: `${cap(R(e.realm))} lives for splendour: one in ${num(e.n)} of its people works for the palace.`, temple: `${cap(R(e.realm))} lives for its faith: one in ${num(e.n)} of its people serves the temples.`, school: `${cap(R(e.realm))} lives for learning: one in ${num(e.n)} of its people works for its schools.` }[e.what]; // prettier-ignore
    case 'further':
      return { court: `${cap(R(e.realm))} cannot stop: one in ${num(e.n)} of its people now gilds, cooks, sings or serves for the palace.`, temple: `${cap(R(e.realm))} prays harder still: one in ${num(e.n)} of its people is now a priest, or feeds and builds for them.`, school: `${cap(R(e.realm))} wants to know everything: one in ${num(e.n)} of its people now studies, copies, measures or builds for those who do.` }[e.what]; // prettier-ignore
    case 'empire':
      return `${w.realms[e.realm].name} rules ${e.places} towns, several peoples and ${about(e.n)} heads. Others begin to call it an empire.`;
    case 'faded':
      return `Nobody calls ${w.realms[e.realm].name} an empire any more. It has ${many(e.n, 'town')} left.`;
    case 'fallen':
      return `The empire of ${w.realms[e.realm].name} is no more. It lasted ${num(e.n)} years.`;
    case 'drought':
      return `A bad summer: the fields give ${e.n}% less than they should.`;
  }
  return '';
}
// Why it came to that: the events it says it came from, and theirs, furthest first.
export function chain(w, e, most = 3) {
  const l = [];
  for (let k = e; k && l.length < most; ) {
    const c = w.events[k.why.find(i => w.events[i])];
    if (!c || l.includes(c)) break;
    l.unshift(c);
    k = c;
  }
  return l;
}

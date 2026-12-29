// Whoever has no post at a court and is listened to all the same (base/softly.js), as one meets them: whoever gives out the bread on the market, and whoever is married to
// the ruler, beside the seat. What they say, what is said of them in the street, and what the traveller can bring them and ask of them. court.js gives them bodies.
import { YEAR } from 'base/world.js';
import { sexOf } from 'base/clothes.js';
import { POSTS } from 'base/court.js';

const GIFT = 5,
  FLOUR = 3,
  PLEAS = { bread: 'the bread', taxes: 'the taxes', peace: 'the war', another: 'who ought to have the seat' };
export const SOFT = ['giver', 'mate'];
export const wed = p => (sexOf(p) === 1 ? 'wife' : 'husband');

// Two things they would say, first one and then the other.
export function says(court, role, p) {
  const { soft, ruler: R, c } = court,
    { s } = soft,
    mine = s.plea && p.id in s.plea.won;
  if (role === 'mate')
    return [
      R?.you ? 'We have hardly spoken since you sat down there.' : `${R?.name ?? 'Nobody'} hears people until noon. I hear them afterwards. They say it better by then.`, // prettier-ignore
      mine ? `I may mention ${PLEAS[s.plea.what]} at supper. I have mentioned it at four suppers.` : c.trust < 0.35 ? 'They used to wave. I still wave.' : 'I know everybody’s children by name. It is remarkable what that is good for.', // prettier-ignore
    ];
  return [
    soft.poor > 0.45 ? 'One each. I know. I know. One each, and tomorrow again.' : 'There is no hurry. There is enough today.', // prettier-ignore
    s.dole ? 'This is the city’s own bread. It took eleven suppers and two christenings.' : mine ? `Somebody ought to say something about ${PLEAS[s.plea.what]}. So I went to see somebody.` : 'My family has asked me what it costs. I have asked them what the gate cost, with the lion on it.', // prettier-ignore
  ];
}

// What is said of them in the street: only what one can see from there, or what somebody's aunt has heard.
export function talk(court, l) {
  const { soft, dear, c } = court,
    { s } = soft,
    G = soft.giver,
    R = court.lord,
    P = s.plea;
  if (c.riot) l.push(c.riot.over === 'bread' ? `First they give it, and then they take it away. If they had never given it, I would be at home.` : 'I only went to look. Then I had a stone in my hand.', 'My brother is a guard. I looked for him up there, and he was looking for me.'); // prettier-ignore
  if (G) {
    const v = dear.of(G);
    if (v > 0.55) l.push(`${G.name} asked after my knee. By name. The knee has no name, I mean me.`, `If ${G.name} said walk into the river, I would ask which part of it.`); // prettier-ignore
    else if (v > 0.35) l.push(`There is bread on the market again, from ${G.name}. You stand in a row, and nobody asks you anything.`); // prettier-ignore
    if (G.greed > G.just) l.push(`${G.name} gives it out with rings on. I do not mind. You can’t eat a ring.`); // prettier-ignore
  }
  if (s.dole) l.push(s.dole.name === 'you' ? 'The city gives bread now. I keep looking for who is laughing.' : `The city gives bread now, every morning. That was ${s.dole.name}. It was not the one who signed it.`); // prettier-ignore
  if (s.refused && court.trade.day - s.refused.day < 30) l.push(`${s.refused.name} went and asked about ${PLEAS[s.refused.what]}, and was told no. In front of people. My wife has taken it personally.`); // prettier-ignore
  if (s.eased) l.push(`They took less this time. ${s.eased.name} had a word with somebody. I would like to know what the word was.`); // prettier-ignore
  if (P && P.what !== 'another' && Object.keys(P.won).length > 3 && R) {
    const q = Object.keys(P.won).map(i => court.who(i)).find(p => p && court.post(p) && court.who(p.mate)?.id in P.won); // prettier-ignore
    l.push(
      q
        ? `I carry water for ${q.name}. It is cold in there. It is about ${PLEAS[P.what]}, and it will stay cold until it is done.`
        : `All the good houses are talking about ${PLEAS[P.what]}. You can hear it through the kitchens.`,
    );
  }
  const w = Object.keys(POSTS).map(k => [k, court.holder(k)]).find(([, p]) => p && sexOf(p) === 1); // prettier-ignore
  if (w && s.open < 0.25) l.push(`They have made a woman ${POSTS[w[0]].title}. My uncle says that it can’t work. My uncle keeps geese.`); // prettier-ignore
}

// The page of a word with one of them. say(text), act(label, f): f gives back the answer.
export function page(hall, role, p, { l, say, act, st }) {
  const { court, city } = hall,
    { soft, dear, lord: L, trade } = court,
    { s } = soft,
    h = court.house(p),
    likes = court.yours.likes[p.id] ?? 0,
    who = court.who(p.mate),
    k = who && court.post(who),
    since = p.alms && Math.floor((trade.day - p.alms.since) / YEAR),
    v = dear.of(p),
    P = s.plea,
    heat = trade.s.wanted[court.side]?.you;
  l.push({
    text: `Of the house of ${h.name}${who ? `, ${wed(p)} of ${who.name}${who === court.ruler ? ', who rules here' : k ? `, the ${POSTS[k].title}` : ''}` : ''}.`,
    small: v > 0.6 ? 'People who go by touch their hats. Some of them have no hat.' : v > 0.4 ? 'People nod who do not nod to anybody.' : undefined, // prettier-ignore
    mark: likes,
  });
  if (since > 0) l.push({ text: '', small: `Has given out bread for ${since === 1 ? 'a year' : `${since} years`} now.` }); // prettier-ignore
  say(hall.answer ?? `“${says(court, role, p)[0]}”`);
  const warm = by => court.pleases(p, by * (1 - Math.max(0, likes)));
  if (st.bag.coin >= GIFT)
    act(`Give ${GIFT} in coin, for bread`, () => {
      st.bag.coin -= GIFT;
      h.coin += GIFT;
      warm(0.14 + 0.2 * p.just);
      return p.just > 0.4
        ? `“That is forty people,” says ${p.name}, who has counted.`
        : `${p.name} thanks you loudly enough for the next street.`;
    });
  if (st.bag.food >= FLOUR)
    act(`Bring ${FLOUR} of your own food`, () => {
      st.bag.food -= FLOUR;
      court.N.stock.food += FLOUR;
      warm(0.12 + 0.2 * p.just);
      return 'It is gone before you have put it down. Somebody small says thank you, with their mouth full.';
    });
  if (likes >= 0.15)
    act('Ask what is talked about in the good houses', () => {
      if (!P) return s.dole ? '“Whose bread it is. As if it had a name on it.”' : '“Hems,” says ' + p.name + '. “It is quite restful.”'; // prettier-ignore
      const by = court.who(P.by),
        n = new Set(Object.keys(P.won).map(i => court.who(i)?.house).filter(Boolean)).size; // prettier-ignore
      if (!(p.id in P.won)) return `“Something. They stop when I come in, so it is either me, or ${PLEAS[P.what]}.”`; // prettier-ignore
      if (P.what === 'another') return `${p.name} looks at the nearest guard, and says that the weather is holding.`; // prettier-ignore
      return `“${cap(PLEAS[P.what])}. ${by === p ? 'I began it' : `${by?.name ?? 'Somebody'} began it`}. ${n === 1 ? 'It has not left the house yet' : `They say it in ${n} houses now`}. ${L ? `${L.name} thinks that it is everybody’s own idea.` : 'There is only nobody to say it to.'}”`; // prettier-ignore
    });
  if (likes >= 0.3 && heat?.heat > 0.3 && L)
    act('Ask for a good word about yourself', () => {
      const J = [court.holder('judge'), court.holder('guard'), L].filter(q => q && q !== p).map(q => [q, soft.word(p, q)]).sort((a, b) => b[1] - a[1])[0]; // prettier-ignore
      court.pleases(p, -0.25);
      if (!J || J[1] < 0.2) return `“I will say it,” says ${p.name}. “I ought to tell you that nobody I know knows anybody.”`; // prettier-ignore
      heat.heat *= 1 - 0.85 * Math.min(1, J[1] + 0.25);
      return p.mate === J[0].id
        ? `“${J[0].name} will not remember it tomorrow. I shall see to that tonight.”`
        : `“I am seeing somebody on Thursday who sees ${J[0].name} on Friday. Keep your hat on until Saturday.”`;
    });
  if (likes >= 0.45 && L && !P)
    for (const [what, label] of [
      ['bread', !s.dole && 'Say that the city itself could give bread'],
      ['taxes', !s.eased && 'Say that people can’t pay what they are asked for'],
      ['peace', trade.s.war?.of.includes(court.side) && 'Say that somebody ought to end the war'],
    ])
      if (label)
        act(label, () => {
          court.pleases(p, -0.15);
          return soft.starts(p, what)
            ? `${p.name} says nothing for a while. “I would have to begin with ${soft.first(p)?.name ?? 'somebody'},” says ${p.name}, and it is clear that it has begun.`
            : `“One can’t always be asking,” says ${p.name}. “They stop hearing it.”`;
        });
  void city;
}
const cap = s => s[0].toUpperCase() + s.slice(1);

// The record in words. A sentence is a list of plain strings and of { id, text }, which the page makes tappable. It adds nothing: what is not in the
// record is not said.
import { now } from '../record/form.js';
import { YEAR, SEASONS } from './days.js';
import { WORDS } from './words.js';

export const plural = (n, a, b = a + 's') => `${Number(n).toLocaleString('en')} ${n === 1 ? a : b}`;
export const date = d => (d < 1 ? ago(1 - d) : `day ${((d - 1) % YEAR) + 1} of ${SEASONS[Math.floor(((d - 1) % YEAR) / 24)]}${d > YEAR ? `, year ${Math.floor((d - 1) / YEAR) + 1}` : ''}`).replace(/^day (\d+) of/, (_, n) => `day ${((n - 1) % 24) + 1} of`); // prettier-ignore
export function ago(days) {
  const y = Math.round(days / YEAR);
  return days < 1
    ? 'today'
    : days < 2
      ? 'yesterday'
      : days < 40
        ? `${Math.round(days)} days ago`
        : days < YEAR
          ? 'earlier this year'
          : y === 1
            ? 'a year ago'
            : `${y} years ago`;
}
const STUFF = { grain: 'grain', flour: 'flour', bread: 'bread', meat: 'meat and fish', coin: 'coins' };
const amount = (n, what) => (what === 'coin' ? plural(n, 'coin') : what === 'bread' ? plural(n, 'loaf', 'loaves') : what === 'grain' || what === 'flour' ? `${plural(n, 'measure')} of ${what}` : `${plural(n, 'portion')} of ${STUFF[what] ?? 'food'}`); // prettier-ignore

export class Teller {
  constructor(L) {
    this.L = L;
    this.b = L.b;
    const same = new Map();
    for (const p of L.people()) same.set(L.b.get(p).name, (same.get(L.b.get(p).name) ?? 0) + 1);
    this.same = same;
  }
  name(id) {
    if (!id) return 'somebody';
    const r = this.b.get(id);
    if (id[0] === 'p') return this.same.get(r.name) > 1 && r.line ? `${r.name} ${r.line}` : r.name;
    if (id[0] === 'h') return this.house(id);
    return r.name ?? r.what ?? id;
  }
  house(h) {
    const head = this.b.members(h).length ? this.L.head(h) : null;
    return head ? `${this.name(head)}’s household` : `the ${this.b.get(h).line ?? ''} household`;
  }
  who(id) {
    if (!id) return 'somebody';
    if (id[0] === 'h') {
      const l = this.b.members(id);
      return l.length ? { id: this.L.head(id), text: this.house(id) } : this.house(id);
    }
    return { id, text: this.name(id) };
  }
  list(l, most = 3) {
    const out = l
      .slice(0, most)
      .flatMap((id, i, a) => [
        i ? (i === a.length - 1 && l.length <= most ? ' and ' : ', ') : '',
        this.who(id),
      ]);
    if (l.length > most) out.push(` and ${l.length - most} others`);
    return out.filter(Boolean);
  }
  post(o) {
    const r = this.b.get(o);
    return `${r.what === 'leader' ? 'leader' : r.what} of ${this.name(r.of)}`.replace(
      'of the gate of',
      'of the gate at',
    );
  }
  // An event, or an event as somebody believes it.
  event(e) {
    // What somebody is said to have done, when the record says so.
    const of = x => {
      const done = this.#matter(x);
      return done ? ` of ${done}` : '';
    };
    const W = id => this.who(id),
      place = e.place ? [' in ', W(e.place)] : [],
      n = () => amount(e.n, e.what),
      s = {
        harvest: () => [`The harvest is ${{ poor: 'poor', fair: 'fair', good: 'good' }[e.what]}.`],
        waived: () => [W(e.by), ' lets ', W(e.to), ' through the gate without paying the toll.'],
        squeezed: () => [
          W(e.by),
          ' makes ',
          W(e.to),
          ` pay ${plural(e.n, 'coin')} more than the toll, and keeps it.`,
        ],
        theft: () =>
          e.by
            ? [W(e.by), ` steals ${n()} from `, W(e.to), '.']
            : [`Somebody steals ${n()} from `, W(e.to), '.'],
        tookback: () =>
          e.by
            ? [W(e.by), ` takes ${n()} from `, W(e.to), ' to get even.']
            : [`${cap(n())} is missing at `, W(e.to), '.'],
        hungry: () => [W(e.who[0]), ' does not have enough to eat.'],
        refused: () => [
          W(e.by),
          ' refuses ',
          W(e.to),
          e.what === 'grain' || e.what === 'food' ? ' food.' : '.',
        ],
        helped: () => [W(e.by), ` gives ${n()} to `, W(e.to), '.'],
        lent: () => [W(e.by), ` lends ${n()} to `, W(e.to), '.'],
        lentcow: () => [
          W(e.by),
          ' lets ',
          W(e.to),
          ` keep the cow ${this.b.get(e.what)?.name}, for half the milk.`,
        ],
        tookcow: () => [
          W(e.by),
          ' fetches the cow ',
          `${this.b.get(e.what)?.name}`,
          ' back from ',
          W(e.to),
          '.',
        ],
        lostkey: () => [W(e.by), ' has lost a key.'],
        foundkey: () => [W(e.by), ' finds the lost key and brings it back to ', W(e.to), '.'],
        keptkey: () => [W(e.by), ' finds the lost key of ', W(e.to), ' and says nothing.'],
        envies: () => [W(e.by), ' resents how much ', W(e.to), ' has.'],
        stood: () => [
          W(e.by),
          ' asks for the place of ',
          W(e.to),
          ` as leader. ${e.n} of ${e.more.of} are for it.`,
        ],
        returned: () => [W(e.by), ' returns a favour: ', `${n()} for `, W(e.to), '.'],
        paid: () => [W(e.by), ` pays back ${n()} to `, W(e.to), '.'],
        defaulted: () => [W(e.by), ' still can’t pay back what they owe ', W(e.to), '.'],
        forgave: () => [W(e.by), ' forgives ', W(e.to), '.'],
        quarrel: () => [W(e.by), ' has words with ', W(e.to), e.more?.over ? ` about ${e.more.over}.` : '.'],
        madeup: () => [W(e.by), ' and ', W(e.to), ' make up.'],
        turnedaway: () => [W(e.by), ' will not make up with ', W(e.to), '.'],
        madegood: () => [W(e.by), ` makes it good with ${n()} to `, W(e.to), '.'],
        hushed: () =>
          e.n
            ? [W(e.by), ' takes ', plural(e.n, 'coin'), ' from ', W(e.to), ' to keep quiet.']
            : [W(e.by), ' wants money from ', W(e.to), ' to keep quiet, and gets none.'],
        accused: () => [W(e.by), ' accuses ', W(e.to), ` before the leader${of(e)}.`],
        punished: () => [
          'The leader, ',
          W(e.by),
          ', finds ',
          W(e.to),
          ` guilty${of(e)}.` + (e.n ? ` They pay ${plural(e.n, 'coin')}.` : ''),
        ],
        spared: () => ['The leader, ', W(e.by), ', lets ', W(e.to), ' go although much speaks against them.'],
        cleared: () => ['The leader, ', W(e.by), ', does not believe it of ', W(e.to), ' and lets them go.'],
        banished: () => [
          'The leader, ',
          W(e.by),
          ', sends ',
          W(e.to),
          ' away. Nobody is to give them a roof.',
        ],
        pardoned: () => [
          'The leader, ',
          W(e.by),
          ', lets ',
          W(e.to),
          e.more?.how === 'wronged' ? ' come home. It was not them.' : ' come home.',
        ],
        refusedhome: () => [W(e.to), ' asks to come home. The leader, ', W(e.by), ', says no.'],
        sentoff: () => [`Somebody is sent away from ${e.more.town}.`],
        wandered: () => [W(e.by), ' goes on to another wood.'],
        broughtout: () => [W(e.by), ` brings ${n()} out to `, W(e.to), '.'],
        dismissed: () => [W(e.to), ` is no longer ${this.post(e.what)}.`],
        appointed: () => [W(e.by), ' makes ', W(e.to), ` ${this.post(e.what)}.`],
        slighted: () => [
          W(e.to),
          ' was the better choice for the post, and was passed over by ',
          W(e.by),
          '.',
        ],
        missing: () => [
          W(e.by),
          ` counts the tolls at the gate. ${plural(e.n, 'coin')} ${e.n === 1 ? 'is' : 'are'} missing.`,
        ],
        lookedaway: () => [W(e.by), ' finds out about ', W(e.to), ' and says nothing.'],
        ill: () => [W(e.to), ' falls ill.'],
        born: () =>
          e.to
            ? [
                'A child is born to ',
                W(e.by),
                ': ',
                W(e.to),
                ...after(this.L.kin.blood(e.to, e.more?.after)?.word),
                '.',
              ]
            : ['A child is born.'],
        wed: () => [W(e.by), ' and ', W(e.to), ' marry.'],
        moved: () => [
          W(e.by),
          ` moves to `,
          W(e.place),
          e.who.length > 1 ? ' with the whole household' : '',
          ...(e.to ? [', near ', W(e.to)] : []),
          '.',
        ],
        takenin: () => [W(e.by), ' takes in ', ...this.list(e.who), ', who have nobody left.'],
        gift: () => [`A stranger gives ${n()} to `, W(e.to), '.'],
        trade: () => [W(e.who[0]), ' begins to bake for the street.'],
        leader: () => [
          W(e.by),
          ' becomes leader',
          ...(e.place ? [' of ', W(e.place)] : []),
          ...(e.to ? [' after ', W(e.to)] : []),
          '.',
        ],
        died: () => {
          const x = e.day > 0 ? e.to : e.by; // the generator says who died with `by`
          return [
            W(x),
            {
              age: ' dies of old age',
              illness: ' dies of an illness',
              hunger: ' dies of hunger',
              raid: ' is killed in a raid',
              flood: ' drowns',
              fire: ' dies in a fire',
              sickness: ' dies in a sickness',
              birth: ' dies in childbirth',
            }[e.what] ?? ' dies',
            ...place,
            '.',
          ];
        },
        // from before, by the generator
        found: () => [...(e.by ? [W(e.by), ' and others settle '] : ['People settle ']), W(e.place), '.'],
        split: () => [W(e.by), ' leads people away after a quarrel, and founds ', W(e.place), '.'],
        wayside: () => [W(e.by), ' opens a house by the road, which becomes ', W(e.place), '.'],
        arrive: () => [`${plural(e.n, 'person', 'people')} arrive from beyond the map.`],
        beyond: () => [`Far away, ${e.more?.text ?? 'something drove them out'}.`],
        build: () => [
          ...(e.by ? [W(e.by), ' builds '] : ['They build ']),
          `${{ graves: 'a burial place', inn: 'an inn', fence: 'a wooden wall', wall: 'a stone wall', hold: 'a stronghold' }[e.what] ?? `a ${e.what}`}`,
          ...place,
          '.',
        ],
        hunger: () => ['There is hunger', ...place, '.'],
        flood: () => ['The river floods ', W(e.place), '.'],
        fire: () => ['Fire goes through ', W(e.place), '.'],
        sickness: () => ['A sickness goes through ', W(e.place), '.'],
        raid: () => ['Raiders from ', W(e.by), ' attack ', W(e.place), '.'],
        rift: () => [
          W(e.by),
          ' will not accept ',
          W(e.to),
          ' as leader',
          ...(e.place ? [' of ', W(e.place)] : []),
          '.',
        ],
        mixed: () => [
          W(e.by),
          ' and ',
          W(e.to),
          ' marry, the first from two different peoples',
          ...place,
          '.',
        ],
        leave: () => ['People leave ', W(e.place), ' for ', W(e.to), '.'],
        sky: () => [e.what === 'drought' ? 'There is a drought.' : 'The summer is cold and wet.'],
      }[e.kind];
    if (!s && WORDS[e.kind]) return [...WORDS[e.kind](e).map(x => (x.who ? W(x.who) : x === 'S' ? W(e.by) : x === 'O' ? W(e.to) : x)), '.'].filter(x => x !== ''); // prettier-ignore
    return s ? s().filter(x => x !== '') : [e.kind, ...place, '.'];
  }
  // Why somebody decided as they did, from what they weighed at that moment.
  // The deed that an accusation or a verdict goes back to.
  #matter(e, deep = 4) {
    for (const id of e.why) {
      const x = this.b.get(id),
        word = DEED[x.kind] ?? (deep ? this.#matter(x, deep - 1) : null);
      if (word) return word;
    }
    return null;
  }
  because(e) {
    const w = e.more?.because;
    if (!w) return [];
    const by = this.b.get(e.by),
      kin = e.to?.[0] === 'p' ? this.L.kin.of(e.by, e.to)?.word : null,
      out = [],
      say = (when, t) => when && out.push(t),
      to = e.to && this.name(e.to[0] === 'h' && this.b.members(e.to).length ? this.L.head(e.to) : e.to);
    say(kin, `${to} is ${by.name}’s ${kin}.`);
    say(w.tie > 0.35, `${by.name} is fond of ${to}.`);
    say(w.tie < -0.2, `${by.name} doesn’t like ${to}.`);
    say(!kin && Math.abs(w.tie ?? 1) < 0.12, `${to} means little to ${by.name}.`);
    say(w.asked > 0, `${to} asked.`);
    say(w.need > 0 && e.kind === 'waived', `${to} has little money.`);
    say(w.need > 0 && e.kind !== 'waived', `${by.name} is short at home.`);
    say(w.owed > 0, `${by.name} owed ${to} a favour.`);
    // What somebody is like explains a bent decision, not a fair one.
    const bent = BENT.includes(e.kind);
    say(bent && w.greed > 0.6, `${by.name} likes money.`);
    say(w.kind > 0.6, `${by.name} is kind.`);
    say(bent && w.duty < 0.4, `Rules mean little to ${by.name}.`);
    say(w.duty > 0.7, `${by.name} takes duty seriously${bent ? ', but not enough this time' : ''}.`);
    say(w.risk !== undefined && w.risk < 0.15, 'There was little risk of being caught.');
    say(w.anger > 0, `${by.name} was angry.`);
    say(w.plenty > 0.3, `${by.name} has plenty.`);
    say(
      w.proof !== undefined,
      w.proof > 0.6
        ? 'The witnesses were convincing.'
        : w.proof > 0.35
          ? 'The witnesses were fairly sure.'
          : 'Hardly anybody could say for certain.',
    );
    return out;
  }
  want(p, w) {
    const x = w.of && this.who(w.of[0] === 'o' ? null : w.of);
    return {
      food: ['Food for the household'],
      pay: ['To pay back ', x],
      leave: ['To move away from hunger'],
      post: [`To become ${w.of ? this.post(w.of) : 'somebody'}`],
      justice: ['To settle something with ', x],
      marry: ['Somebody to marry'],
      lead: ['To lead the place'],
      key: ['The key back that was lost'],
      care: ['Somebody at home to get well'],
    }[w.what];
  }
  temper(p) {
    const t = this.L.temper(p),
      words = [
        ['bold', 'timid'],
        ['kind', 'hard'],
        ['greedy', 'content with little'],
        ['dutiful', 'careless of rules'],
        ['talkative', 'close-mouthed'],
      ];
    const l = ['bold', 'kind', 'greedy', 'dutiful', 'open']
      .map((k, i) => [Math.abs(t[k] - 0.5), t[k] > 0.62 ? words[i][0] : t[k] < 0.38 ? words[i][1] : null])
      .filter(x => x[1])
      .sort((x, y) => y[0] - x[0])
      .map(x => x[1]);
    return l.length ? cap(l.slice(0, 3).join(', ')) : 'Neither one thing nor the other';
  }
  works(p) {
    const { L, b } = this,
      job = L.job(p),
      age = L.age(p),
      h = L.home(p),
      trade = h && b.get(h).trade;
    if (job) return cap(this.post(job.id));
    if (age < 12) return 'A child';
    return (
      {
        farmer: 'Works the fields',
        baker: 'Bakes for the street',
        miller: 'Works at the mill',
        guard: 'From a family of guards',
        fisher: 'Fishes',
        hunter: 'Hunts',
        smith: 'Works iron',
        weaver: 'Weaves',
        woodcutter: 'Cuts wood',
        merchant: 'Trades',
        innkeeper: 'Keeps an inn',
        builder: 'Builds',
        healer: 'Heals',
        quarrier: 'Breaks stone',
        salter: 'Makes salt',
        miner: 'Digs for iron',
        raider: 'Was a raider',
      }[trade] ?? 'Works for hire'
    );
  }
  // Everything that happened to somebody, oldest first.
  life(p) {
    const { b } = this,
      r = b.get(p),
      l = [];
    if (r.born !== null)
      l.push({
        day: r.born,
        text: [
          'Born',
          ...(r.mother || r.father
            ? [' to ', ...this.list([r.mother, r.father].filter(Boolean))]
            : [', nobody knows to whom']),
          '.',
        ],
      });
    r.homes.slice(1).forEach(h => {
      const from = b.get(h.who).places.find(x => x.from <= h.from && (x.until === null || x.until > h.from));
      if (h.from < 1 && from)
        l.push({ day: h.from, text: ['Moves into another household in ', this.who(from.who), '.'] });
    });
    for (const m of r.wed) {
      if (!b.w.events.some(e => e.day > 0 && e.id === m.why))
        l.push({ day: m.from, text: ['Marries ', this.who(m.who), '.'] });
      if (m.until !== null && r.dead !== m.until && b.get(m.who).dead === m.until)
        l.push({
          day: m.until,
          text: [
            this.who(m.who),
            ' dies, and leaves them widowed.'.replace('them', r.sex === 1 ? 'her' : 'him'),
          ],
        });
    }
    for (const e of b.w.events)
      if (
        e.w >= 1 &&
        e.kind !== 'harvest' &&
        !(e.kind === 'died' && e.day < 1) &&
        (e.by === p ||
          e.to === p ||
          (e.who.includes(p) && !['punished', 'spared', 'cleared', 'appointed'].includes(e.kind)))
      )
        l.push({ day: e.day, e: e.id, text: this.event(e) });
    if (r.dead !== null && r.dead < 1)
      l.push({ day: r.dead, text: ['Dies', r.more?.of ? ` (${r.more.of})` : '', '.'] });
    return l.sort((x, y) => x.day - y.day);
  }
  // Who they are fond of, and who not, with the thing that did most for it.
  ties(p) {
    const { L, b } = this;
    return L.people()
      .filter(q => q !== p && L.age(q) > 5)
      .map(q => ({ q, v: L.feel(p, q), kin: L.kin.of(p, q)?.word, why: L.tie(p, q)?.why.at(-1) }))
      .filter(x => Math.abs(x.v) > 0.18 || x.kin)
      .sort((x, y) => Math.abs(y.v) - Math.abs(x.v) || +x.q.slice(1) - +y.q.slice(1))
      .map(x => ({
        ...x,
        word:
          x.v > 0.75
            ? 'loves'
            : x.v > 0.4
              ? 'is fond of'
              : x.v > 0.12
                ? 'likes'
                : x.v < -0.5
                  ? 'can’t stand'
                  : x.v < -0.15
                    ? 'dislikes'
                    : 'feels little for',
        reason: x.why && b.get(x.why),
      }));
  }
  debts(p) {
    const { b, L } = this,
      h = L.home(p),
      mine = x => x === p || (x === h && L.head(h) === p);
    return b.w.debts
      .filter(d => d.end === null && (mine(now(d.owes)) || mine(now(d.owed))))
      .map(d => {
        const owes = mine(now(d.owes)),
          what =
            d.kind === 'favour'
              ? 'a favour'
              : d.kind === 'silence'
                ? 'silence'
                : amount(d.n - d.paid, d.what);
        return {
          d,
          text: owes
            ? [`Owes `, this.who(now(d.owed)), ` ${what}.`]
            : ['Is owed ', `${what} by `, this.who(now(d.owes)), '.'],
          why: d.why,
        };
      });
  }
  sure(k) {
    return k.how === 'saw' && k.sure > 0.9
      ? 'Was there'
      : { saw: 'Saw it', told: 'Was told', 'worked out': 'Has worked it out' }[k.how] +
          (k.sure > 0.75 ? ', and is sure' : k.sure > 0.45 ? ', and thinks so' : ', and half believes it');
  }
}
const cap = s => s[0].toUpperCase() + s.slice(1);

// A child named after a grandmother; nothing is said when the tie is too far to have a word.
const after = word => (word ? [` (named after a ${word})`] : []);
const BENT = ['waived', 'squeezed', 'spared', 'slighted', 'lookedaway', 'theft'],
  DEED = {
    squeezed: 'taking too much at the gate',
    theft: 'theft',
    waived: 'letting carts by without toll',
    lookedaway: 'looking away',
    hushed: 'asking money for silence',
    tookback: 'helping themselves to what was not theirs',
  };

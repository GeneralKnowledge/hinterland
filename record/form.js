// How a world with people in it is written down: which lists there are, what a record in each of them says, and whether a world holds together.
// Plain data, so it can be kept, sent and read by anything. README.md says what is meant by it. Nothing here draws, and nothing comes from chance.
export const FORM = 'hinterland world';
export const VERSION = 2;
// STEPS[n] makes a world of version n + 1 into one of version n + 2, as in base/keep.js. Whenever a record changes: VERSION one up, a step, a test.
export const STEPS = [
  // 1: before people had a temper and wants of their own (the generator does not give them any)
  w => {
    for (const p of w.people) Object.assign(p, { temper: {}, wants: [], ill: null });
    for (const r of w.ties) r.trust = null;
    w.rest = {};
  },
];

// An id is a letter for the list and a number, 'p12'. So it is unique in the whole world, and whoever reads it knows what it is.
// What a field may be: 'text', 'number', 'day', 'yes', 'goods' ({ grain: 3 }), 'any', 'many' (a list of any); letters are ids of those lists ('ph' a person or a household);
// '[e]' a list of them; '<h>' spells, one after the other; '<h*>' spells that may overlap. A '?' behind: null where it is not known, or not so.
// A spell is a stretch of time: { who, from, until, how, why, end }: until null means still; why and end are the events that began and ended it.
export const LISTS = {
  folks: { f: { name: 'text' } },
  people: {
    p: {
      name: 'text',
      line: 'text?', // the family's name
      sex: 'number?', // 0 a man, 1 a woman
      folk: 'f?',
      born: 'day?',
      dead: 'day?', // null: lives
      father: 'p?',
      mother: 'p?',
      from: 's?', // where they came from, when that is not here
      came: 'e?', // and what brought them
      homes: '<h>',
      wed: '<p>',
      temper: 'goods', // { bold: 0.7 }, from 0 to 1. Empty: nobody has looked yet
      wants: 'many', // [{ what, of, why, since }], what matters most first
      ill: 'e?', // the illness they have now
      counted: '<n>', // when they were, or are, only one of a number
      holds: 'goods',
    },
  },
  // Who eats from one pot. Not a family: that is father, mother and wed.
  households: {
    h: {
      line: 'text?',
      folk: 'f?',
      from: 'h?',
      since: 'day',
      end: 'day?',
      places: '<s>',
      trade: 'text?',
      holds: 'goods',
    },
  },
  places: {
    s: {
      name: 'text',
      kind: 'text?',
      at: 'at',
      folk: 'f?',
      by: 'p?',
      from: 's?',
      since: 'day',
      end: 'day?',
      why: 'e?',
      under: '<psg>', // whom it answers to: a ruler, or the place where the ruler sits
      holds: 'goods',
    },
  },
  // Whatever outlives its owner: houses, mills, bridges, boats, swords, papers. Bread and firewood are goods.
  things: {
    t: {
      kind: 'text',
      name: 'text?',
      place: 's?',
      at: 'at?',
      built: 'day?',
      by: 'ph?',
      end: 'day?',
      why: 'e?',
      own: '<phsgf>', // three different facts
      live: '<ph*>',
      work: '<ph*>',
    },
  },
  // People who are only counted. n = was + born - died + came - left - out + back; `out` became somebody, `back` was somebody and is counted again.
  counts: {
    n: {
      name: 'text',
      place: 's?',
      folk: 'f?',
      n: 'number',
      was: 'number',
      since: 'day',
      born: 'number',
      died: 'number',
      came: 'number',
      left: 'number',
      out: 'number',
      back: 'number',
    },
  },
  groups: {
    g: {
      kind: 'text',
      name: 'text',
      place: 's?',
      since: 'day',
      end: 'day?',
      why: 'e?',
      members: '<phs*>',
      holds: 'goods',
    },
  },
  // A post is there when nobody holds it.
  posts: { o: { what: 'text', of: 'sgftn', since: 'day', end: 'day?', held: '<p>' } },
  // Money, grain, a favour, a promise. Who owes and who is owed can change, because a debt outlives both.
  debts: {
    d: {
      kind: 'text',
      what: 'text?',
      n: 'number',
      paid: 'number',
      day: 'day',
      why: 'e?',
      owes: '<phsg>',
      owed: '<phsg>',
      end: 'day?',
      how: 'text?',
    },
  },
  // What a feels about b, from -1 to 1. both: b feels the same. Blood and marriage are not repeated here.
  ties: {
    r: { a: 'phsgf', b: 'phsgf', kind: 'text', v: 'number', trust: 'number?', both: 'yes', why: '[e]' },
  },
  events: {
    e: {
      day: 'day',
      kind: 'text',
      by: 'phsgfn?',
      to: 'phsgfn?',
      who: '[phsgf]',
      what: 'any', // a thing's id, the name of goods, or a word
      n: 'number?',
      place: 's?',
      at: 'at?',
      why: '[e]',
      w: 'number',
    },
  },
  // Who knows of an event. as: what they believe, where that is not what happened: { by: 'p7' }.
  knows: { k: { who: 'phsgf', of: 'e', day: 'day', how: 'text', from: 'p?', sure: 'number', as: 'any' } },
};
export const LISTED = Object.keys(LISTS);
export const listOf = {}; // 'p' -> 'people'
const FIELDS = {}; // 'people' -> [[name, { ... }]]
for (const list of LISTED) {
  const [letter, fields] = Object.entries(LISTS[list])[0];
  listOf[letter] = list;
  FIELDS[list] = Object.entries(fields).map(([name, form]) => [name, read(form)]);
}
function read(form) {
  const maybe = form.endsWith('?'),
    f = maybe ? form.slice(0, -1) : form,
    word = /^(text|number|day|yes|goods|any|many|at)$/.test(f);
  if (word) return { is: f, maybe };
  if (f[0] === '<') return { is: 'spells', many: f.includes('*'), of: f.replace(/[<>*]/g, '') };
  if (f[0] === '[') return { is: 'list', of: f.slice(1, -1) };
  return { is: 'id', of: f, maybe };
}
const ID = /^[a-z][1-9]\d*$/;
const EMPTY = { spells: () => [], list: () => [], goods: () => ({}), yes: () => false, many: () => [] };

// A record with everything in it that such a record has. What was not said is null, never missing.
export function record(list, id, o = {}) {
  const r = { id };
  for (const [k, f] of FIELDS[list]) r[k] = o[k] ?? EMPTY[f.is]?.() ?? null;
  if (o.more) r.more = o.more; // whatever else its maker wants to keep. Nobody else may count on it
  for (const k in o) if (!(k in r) && k !== 'more') throw Error(`${list} have no "${k}"`);
  return r;
}
// made: how it came about: { by, seed, rules (version of the generator), ... }. grain: how many days what lies before day 0 may be off.
export function fresh({ made = {}, day = 0, land = null } = {}) {
  const w = {
    form: FORM,
    version: VERSION,
    made,
    clock: { day, year: 96, grain: 1 },
    luck: {},
    next: {},
    land,
    rest: {}, // what whoever runs the world has to keep besides: how far it has got with things. Nobody else may count on it
  };
  for (const list of LISTED) w[list] = [];
  return w;
}
export function upgrade(w, to = VERSION, steps = STEPS) {
  if (w?.form !== FORM) throw Error('This is not a world.');
  if (w.version > to) throw Error('This world comes from a newer version.');
  for (let v = w.version; v < to; v++) {
    w = steps[v - 1](w) ?? w;
    w.version = v + 1;
  }
  return w;
}

const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
export const now = spells => spells.find(x => x.until === null)?.who ?? null;

// Everything that is wrong with a world, as sentences. None: it holds together.
export function check(w, most = 50) {
  const bad = [],
    all = new Map(),
    say = (...t) => void bad.push(t.join(' '));
  if (w.form !== FORM || w.version !== VERSION) return ['This is not a world of version ' + VERSION];
  for (const list of LISTED) {
    let top = 0;
    for (const r of w[list]) {
      if (listOf[r.id?.[0]] !== list || !ID.test(r.id)) say(list, 'have an id', r.id);
      if (all.has(r.id)) say(r.id, 'is there twice');
      all.set(r.id, r);
      top = Math.max(top, +r.id.slice(1));
    }
    if (top >= (w.next[list] ?? 1)) say('the next of', list, 'would get the id of an older one');
  }
  const today = w.clock.day;
  for (const list of LISTED)
    for (const r of w[list]) {
      const known = (id, of, k) => {
        if (typeof id !== 'string' || !of.includes(id[0]) || !all.has(id)) say(r.id, k, 'names', id);
      };
      const loose = (v, k) => {
        // free text or free data: whatever looks like an id has to be one
        if (typeof v === 'string') ID.test(v) && !all.has(v) && say(r.id, k, 'names', v);
        else if (v && typeof v === 'object') for (const i in v) loose(v[i], k);
      };
      const right = {
        text: v => typeof v === 'string',
        number: Number.isFinite,
        day: v => Number.isFinite(v) && v <= today,
        yes: v => typeof v === 'boolean',
        at: v => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite),
        goods: v => v && Object.values(v).every(n => Number.isFinite(n) && n >= 0),
      };
      for (const [k, f] of FIELDS[list]) {
        const v = r[k];
        if (v === undefined) say(r.id, 'does not say', k);
        else if (f.is === 'any' || (f.is === 'many' && Array.isArray(v))) loose(v, k);
        else if (v === null) f.maybe || say(r.id, 'has no', k);
        else if (f.is === 'id') known(v, f.of, k);
        else if (f.is === 'list')
          Array.isArray(v) ? v.forEach(id => known(id, f.of, k)) : say(r.id, k, 'is no list');
        else if (f.is === 'spells') {
          if (!Array.isArray(v)) {
            say(r.id, k, 'is no list');
            continue;
          }
          let last = -Infinity;
          v.forEach((x, i) => {
            known(x.who, f.of, k);
            for (const e of [x.why, x.end]) if (e) known(e, 'e', k);
            const a = x.from ?? -Infinity,
              b = x.until ?? Infinity;
            if (b < a || a > today || (x.until !== null && !(b <= today)))
              say(r.id, k, 'has a spell that cannot be', a, b);
            if (!f.many && (a < last || (last === Infinity && i))) say(r.id, k, 'has two at once');
            last = b;
          });
        } else if (!right[f.is](v)) say(r.id, k, 'is', JSON.stringify(v));
      }
      if (r.more !== undefined) loose(r.more, 'more');
      for (const k in r)
        if (k !== 'id' && k !== 'more' && !(k in LISTS[list][r.id[0]]))
          say(r.id, 'has a field nobody knows,', k);
    }
  if (bad.length) return bad.slice(0, most); // what follows needs every record to be whole

  const get = id => all.get(id),
    gone = id => {
      const r = get(id);
      return (r.dead ?? r.end ?? null) !== null;
    };
  const out = {},
    back = {};
  for (const p of w.people) {
    for (const q of [p.father, p.mother]) {
      const a = q && get(q);
      if (a && a.born !== null && p.born !== null && a.born >= p.born)
        say(p.id, 'is older than a parent,', q);
      if (a === p) say(p.id, 'is their own parent');
    }
    if (p.mother && get(p.mother).dead !== null && p.born !== null && get(p.mother).dead < p.born)
      say(p.id, 'was born after their mother died');
    if (p.dead !== null && p.born !== null && p.dead < p.born) say(p.id, 'died before being born');
    for (const m of p.wed)
      if (!get(m.who).wed.some(n => n.who === p.id && n.from === m.from && n.until === m.until))
        say(p.id, 'is married to', m.who, 'but not the other way');
    if (p.dead !== null && [p.homes, p.wed, p.counted].some(l => now(l)))
      say(p.id, 'is dead but still lives somewhere');
    for (const c of p.counted) {
      if (c.until !== null) out[c.who] = (out[c.who] ?? 0) + 1;
      if (c.from !== null) back[c.who] = (back[c.who] ?? 0) + 1;
    }
  }
  for (const c of w.counts) {
    if (c.n < 0 || c.n !== c.was + c.born - c.died + c.came - c.left - c.out + c.back)
      say(c.id, 'does not add up');
    if (c.out !== (out[c.id] ?? 0) || c.back !== (back[c.id] ?? 0))
      say(c.id, 'has let go of or taken back others than its people say');
  }
  // Nothing may still be held by somebody who is gone, nor anybody hold on to what is gone.
  const HELD = {
    people: ['homes'],
    households: ['places'],
    places: ['under'],
    things: ['own', 'live', 'work'],
    groups: ['members'],
    posts: ['held'],
    debts: ['owes', 'owed'],
  };
  for (const list in HELD)
    for (const r of w[list])
      for (const k of HELD[list])
        for (const x of r[k]) {
          if (x.until !== null) continue;
          if (gone(x.who)) say(r.id, k, 'is still', x.who, 'who is gone');
          if ((r.end ?? null) !== null) say(r.id, 'is gone but', k, 'is still', x.who);
        }
  for (const s of w.places) {
    // Up from ruler to ruler, and never round in a circle.
    const seen = new Set();
    for (let at = s.id; at?.[0] === 's'; at = now(get(at).under)) {
      if (seen.has(at)) {
        say(s.id, 'answers to itself in the end');
        break;
      }
      seen.add(at);
    }
  }
  for (const e of w.events) {
    if (![0, 1, 2, 3].includes(e.w)) say(e.id, 'has weight', e.w);
    for (const y of e.why)
      if (+y.slice(1) >= +e.id.slice(1) || get(y).day > e.day) say(e.id, 'comes before its reason', y);
  }
  for (const d of w.debts) {
    if (d.paid < 0 || (d.paid > d.n && !near(d.paid, d.n))) say(d.id, 'is paid more than it was');
    if (d.how === 'paid' && !near(d.paid, d.n)) say(d.id, 'says it is paid');
  }
  for (const r of w.ties) if (Math.abs(r.v) > 1) say(r.id, 'is stronger than there is');
  for (const k of w.knows) {
    if (k.day < get(k.of).day) say(k.id, 'knows', k.of, 'before it happened');
    if (k.sure < 0 || k.sure > 1) say(k.id, 'is surer than sure');
  }
  return bad.slice(0, most);
}

// The book of every place (base/annals.js) in words, for tools/annals.mjs and whoever else reads what that wrote.
const YEAR = 96,
  WAY = { raid: 'driven out by soldiers', levy: 'called to arms', wild: 'went to live in the wild', robber: 'joined robbers', empty: 'nothing was left there', work: 'looked for work', hunger: 'hunger', 'to learn': 'went to learn a trade', heardof: 'had heard of the place', takenin: 'is taken in', camebegging: 'came begging', backagain: 'is back', bound: 'to learn there', wed: 'is married', moved: 'moved on', wentoff: 'just went', camefar: 'from a far land', nowelcome: 'was not made welcome', shutshop: 'the workshop is shut', openedup: 'opens a workshop', tookshop: 'takes over the workshop', leftthem: 'was left for somebody else' }; // prettier-ignore

export class Telling {
  constructor({ book, names }) {
    Object.assign(this, { s: book, names, of: new Map(), all: [], calls: {} });
    for (const at in book.at) for (const o of book.at[at].l) this.all.push({ ...o, at });
    this.all.sort((a, b) => a.n - b.n);
    this.start = Math.min(...this.all.map(o => o.day));
    for (const o of this.all) {
      this.of.set(o.n, o);
      if (o.h !== undefined && o.who?.[0]?.[1]) this.calls[o.h] ??= o.who[0][1];
    }
  }
  when(day) {
    const d = day - this.start;
    return `year ${Math.floor(d / YEAR) + 1}, day ${(d % YEAR) + 1}`;
  }
  place(at) {
    if (at == null) return 'somewhere';
    const [node, part] = at.split('/'),
      [name, kind, to] = this.names[node] ?? [node],
      called = kind === 'farm' ? `farm ${+node.slice(-1) + 1} of ${this.names[to]?.[0] ?? to}` : name;
    return { street: `the street of ${called}`, gate: `the huts before ${called}` }[part] ?? called;
  }
  house(h) {
    return this.calls[h] ? `${this.calls[h]}’s household (h${h})` : `household h${h}`;
  }
  who(o) {
    const l = (o.who ?? []).map(([, name, born]) => {
      const age = Math.floor((o.day - born) / YEAR);
      return name ? `${name}${born == null ? '' : ` (${Math.max(0, age)})`}` : 'somebody';
    });
    return l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : (l[0] ?? 'somebody');
  }
  // what it came of, in a few words: the lines it names, or else the words its place had for it
  cause(o) {
    const l = [];
    for (const n of o.why ?? []) l.push(`n${n}`);
    if (o.of) l.push(...o.of);
    if (!l.length && o.after) l.push(`after n${o.after}`);
    return l.length ? ` [${l.join('; ')}]` : '';
  }
  says(o) {
    const many = (o.who?.length ?? 1) > 1,
      c = o.c ? `: ${WAY[o.c] ?? o.c}` : '',
      h = o.h === undefined ? '' : this.house(o.h),
      to = o.to != null && o.k === 'blow' ? `, ${this.house(o.to)}` : '';
    return {
      there: () => `${this.who(o)} ${many ? 'live' : 'lives'} there${o.what ? `, ${o.what}` : ''} (h${o.h})`,
      born: () => `${this.who(o)} ${many ? 'are' : 'is'} born into ${h}`,
      died: () => `${this.who(o)} ${many ? 'die' : 'dies'}${c}`,
      came: () => `${this.who(o)} ${many ? 'come' : 'comes'}${o.from ? ` from ${this.place(o.from)}` : ', nobody knows from where'}${c} (h${o.h})`, // prettier-ignore
      went: () => `${this.who(o)} ${many ? 'leave' : 'leaves'}${o.to ? ` for ${this.place(o.to)}` : ''}${c}${o.all ? ', and with them the whole household' : ''} (h${o.h})`, // prettier-ignore
      began: () => `a new household, ${h}${o.from?.length ? `, out of ${o.from.map(x => this.house(x)).join(' and ')}` : ''}${o.what ? `, ${o.what}` : ''}`, // prettier-ignore
      ended: () => `${h} is no more${o.to != null ? `; whoever was left lives with ${this.house(o.to)}` : ', nobody is left of it'}`, // prettier-ignore
      joined: () => `${this.who(o)} ${many ? 'go' : 'goes'} to live with ${h}, from ${this.house(o.from)}`,
      house: () => (o.to == null && o.from != null ? `${h} has no home any more (door ${o.from})` : `${h} has a home${o.to == null ? '' : ` (door ${o.to})`}${o.from == null ? '' : `, before that door ${o.from}`}`), // prettier-ignore
      trade: () => `${h}: ${o.from ?? 'no trade'}, now ${o.to ?? 'none'}`,
      blow: () => `${h}: ${WAY[o.c] ?? o.c}${o.what ? ` (${o.what})` : ''}${to}`,
      land: () => `${this.place(o.at)}: ${o.c}${typeof o.what === 'number' ? ` (${o.what})` : ''}${o.by && !/:\d+$/.test(o.by) ? `, ${this.names[o.by]?.[0] ?? o.by}` : ''}`, // prettier-ignore
      waits: () => `nobody has come to live here for ${o.what} days: ${Object.entries(o.no ?? {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} on ${n}`).join(', ') || 'only chance'}`, // prettier-ignore
    }[o.k]();
  }
  line(o, place = false) {
    return `n${o.n}  ${this.when(o.day)}${place ? `, ${this.place(o.at)}` : ''}: ${this.says(o)}${this.cause(o)}`; // prettier-ignore
  }
  back(o, all = new Map()) {
    for (const n of o.why ?? []) {
      const q = this.of.get(n);
      if (q && !all.has(n)) (all.set(n, q), this.back(q, all));
    }
    return [...all.values()].sort((a, b) => a.n - b.n);
  }
  // Everything about one household, wherever it was.
  life(h) {
    return this.all.filter(o => o.h === h || (o.to === h && ['blow', 'ended'].includes(o.k)) || (['began', 'joined'].includes(o.k) && [].concat(o.from ?? []).includes(h))); // prettier-ignore
  }
  years(at) {
    const { y } = this.s.at[at],
      n = k => Object.values(y).reduce((a, o) => a + (o[k] ?? 0), 0),
      l = Object.values(y).map(o => o.folk ?? o.all).filter(v => v !== undefined); // prettier-ignore
    return `${this.place(at).padEnd(34)} ${String(l[0] ?? '').padStart(5)} to ${String(l.at(-1) ?? '').padStart(5)} people; born ${n('born')}, came ${n('came')}, died ${n('died')}, went ${n('went')}; households begun ${n('began')}, ended ${n('ended')}, moved on ${n('moved on')}`; // prettier-ignore
  }
}
// The households that have lived in the most places, and those that came back to a place they had left: [[h, [places]]].
export function journeys(T) {
  const at = {};
  for (const o of T.all) if (o.h !== undefined && ['there', 'came', 'went', 'began'].includes(o.k)) { const l = (at[o.h] ??= []); if (l.at(-1) !== o.at) l.push(o.at); } // prettier-ignore
  return Object.entries(at).filter(([, l]) => l.length > 2).sort((a, b) => b[1].length - a[1].length || a[0] - b[0]); // prettier-ignore
}
export function tells(o, what) {
  const T = new Telling(o),
    n = /^([hn])(\d+)$/.exec(what ?? '');
  if (!what) return Object.keys(o.book.at).map(at => T.years(at)).join('\n'); // prettier-ignore
  if (what === 'journeys') return journeys(T).map(([h, l]) => `h${h} ${T.calls[h] ?? ''}: ${l.map(at => T.place(at)).join(' > ')}${new Set(l).size < l.length ? '   (came back)' : ''}`).join('\n'); // prettier-ignore
  if (n?.[1] === 'h') return T.life(+n[2]).map(l => T.line(l, true)).join('\n'); // prettier-ignore
  if (n) return [...T.back(T.of.get(+n[2])), T.of.get(+n[2])].map(l => T.line(l, true)).join('\n'); // prettier-ignore
  return Object.keys(o.book.at)
    .filter(at => at === what || T.place(at).toLowerCase().includes(what.toLowerCase()))
    .map(at => [T.years(at), ...T.all.filter(l => l.at === at).map(l => '  ' + T.line(l))].join('\n'))
    .join('\n\n');
}
// What does not add up in it: [sentence].
export function wrongs(s) {
  const l = [],
    lines = new Map();
  for (const at in s.at) for (const o of s.at[at].l) lines.set(o.n, o);
  for (const at in s.at) {
    const P = s.at[at];
    if (!P.now) continue;
    const years = Object.values(P.y),
      n = k => years.reduce((a, y) => a + (y[k] ?? 0), 0),
      now = Object.values(P.now).reduce((a, h) => a + h[3].length, 0);
    if (P.first !== undefined && P.first + n('born') + n('came') - n('died') - n('went') !== now) l.push(`${at}: ${P.first} + ${n('born')} born + ${n('came')} came - ${n('died')} died - ${n('went')} went is not ${now}`); // prettier-ignore
    const hs = Object.values(P.now).map(h => h[0]);
    if (new Set(hs).size !== hs.length) l.push(`${at}: one household twice`);
  }
  const where = {};
  for (const at in s.at) for (const h of Object.values(s.at[at].now ?? {})) (where[h[0]] ??= []).push(at);
  for (const h in where) if (where[h].length > 1) l.push(`household ${h} is in ${where[h].join(' and ')}`);
  for (const o of lines.values())
    for (const w of o.why ?? []) if (!(w < o.n) || !lines.has(w)) l.push(`line ${o.n} comes of ${w}`);
  return l;
}

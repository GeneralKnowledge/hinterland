// The names people give each other. Somebody who knows of a deed, or of the same thing done over and over, may call whoever did it something, and others
// take it up or don't. So a name has a day, a giver and a reason, it can be unfair (they were wrong about who did it, or it was somebody else's doing),
// and after some years it may stick to a whole house. It only looks at `lives/` and changes nothing there: it draws from a stream of its own and keeps
// what it knows in `rest.legends`. Call look() after every day.

const YEAR = 96,
  EVENING = 6, // every how many days people sit together and talk
  REACH = 2 * YEAR; // what lies further back gives nobody a new name

// What earns one. of: whom it is about. need: how often. fond: true for praise, false for mockery. names: which, or what follows from the event itself.
const SECRET = ['theft', 'keptkey', 'tookback', 'hushed', 'bribed', 'squeezed'];
const TRACES = {
  'a torn scrap of cloth': ['Torn-Sleeve', 'Rag-Cuff'],
  'a dropped button': ['One-Button', 'Loose-Button'],
  'a trail of crumbs': ['Crumbs', 'Crumb-Chin'],
  'a line of footprints': ['Softfoot', 'Wet-Boots'],
  'the key, still in the lock': ['Key-in-the-Lock', 'Turnkey'],
};
export const EARNS = {
  theft: { of: 'by', need: 1, fond: false, names: e => TRACES[e.more?.trace] ?? ['Light-Finger', 'Two-Pockets', 'Bare-Shelf'] },
  tookback: { of: 'by', need: 1, fond: false, names: () => ['Even-Hand', 'Tit-for-Tat'] },
  squeezed: { of: 'by', need: 2, fond: false, names: () => ['Heavy-Thumb', 'Toll-and-a-Half', 'Itching-Palm'] },
  waived: { of: 'by', need: 4, fond: null, names: () => ['Open-Gate', 'Wave-Through'] },
  hushed: { of: 'by', need: 1, fond: false, names: () => ['Penny-Tongue', 'Paid-to-be-Quiet'] },
  brokeword: { of: 'by', need: 2, fond: false, names: () => ['Next-Feast', 'By-and-By', 'Tomorrow'] },
  keptword: { of: 'by', need: 2, fond: true, names: () => ['Good-as-Said'] },
  defaulted: { of: 'by', need: 2, fond: false, names: () => ['Hole-in-the-Purse', 'Owes-a-Little'] },
  lent: { of: 'by', need: 4, fond: null, names: () => ['Long-Purse', 'Counts-Twice'] },
  lentcow: { of: 'by', need: 3, fond: null, names: () => ['Half-the-Milk', 'Cow-Lender'] },
  tookcow: { of: 'by', need: 2, fond: false, names: () => ['Fetch-the-Cow', 'Rope-in-Hand'] },
  helped: { of: 'by', need: 2, fond: true, names: () => ['Open-Hand', 'Full-Basket'] },
  fed: { of: 'by', need: 4, fond: true, names: () => ['Open-Door', 'Bread-at-the-Door', 'Warm-Step'] },
  takenin: { of: 'by', need: 1, fond: true, names: () => ['Room-for-One-More', 'Everybody’s-Mother'].slice(0, 1) },
  healed: { of: 'by', need: 4, fond: true, names: () => ['Warm-Hands', 'Bitter-Cup'] },
  lostone: { of: 'by', need: 1, fond: false, names: () => ['Too-Late', 'Last-Cup'] },
  quarrel: { of: 'by', need: 3, fond: false, names: e => (e.more?.feast ? ['Sour-Cup', 'Table-Thunder', 'Vinegar'] : ['Sharp-Tongue', 'Thistle']) },
  accused: { of: 'by', need: 3, fond: false, names: () => ['Points-a-Finger', 'All-Ears', 'Saw-You'] },
  forgave: { of: 'by', need: 4, fond: true, names: () => ['Let-It-Go', 'No-Harm-Done'] },
  spared: { of: 'by', need: 1, fond: false, names: () => ['One-Eye-Shut', 'Kin-First'] },
  lookedaway: { of: 'by', need: 1, fond: false, names: () => ['Looks-Away', 'One-Eye-Shut'] },
  dismissed: { of: 'to', need: 2, fond: false, names: () => ['Was-the-Guard', 'Twice-Guard'] },
  slighted: { of: 'to', need: 2, fond: null, names: () => ['Nearly', 'Next-Time'] },
  banished: { of: 'to', need: 1, fond: false, names: () => ['Sleeps-Out', 'Smoke-in-the-Wood'] },
  pardoned: { of: 'to', need: 1, fond: null, names: () => ['Came-Back', 'Twice-Welcome'] },
  hunted: { of: 'by', need: 3, fond: true, names: e => (e.what === 'boar' ? ['Boar’s-Bane'] : ['Stag-on-the-Shoulder', 'Antler']) },
  emptyhanded: { of: 'by', need: 2, fond: false, names: () => ['Empty-Bag', 'Scares-the-Deer'] },
  stinted: { of: 'by', need: 1, fond: false, names: () => ['Small-Dish'] },
  cametrue: { of: 'by', need: 1, fond: true, names: () => ['Said-So', 'Knew-Before'] },
  notcome: { of: 'by', need: 3, fond: false, names: () => ['Dry-Cloud', 'Any-Day-Now'] },
  lostkey: { of: 'by', need: 2, fond: false, names: () => ['Where’s-My-Key', 'Pat-the-Pocket'] },
  foundkey: { of: 'by', need: 3, fond: true, names: () => ['Straight-Back'] },
  founded: { of: 'by', need: 1, fond: null, names: () => ['Loud-Prayer', 'Follow-Me'] },
  raised: { of: 'by', need: 1, fond: true, names: () => ['Rooftree'] },
  forbade: { of: 'by', need: 1, fond: false, names: () => ['Not-in-My-Street', 'Shut-That'] },
  bribed: { of: 'by', need: 2, fond: false, names: () => ['Buys-the-Round', 'Coin-for-a-Yes'] },
  withdrew: { of: 'by', need: 1, fond: null, names: () => ['Out-There', 'Moss-on-the-Door'] },
  shunned: { of: 'to', need: 1, fond: false, names: () => ['Cross-the-Road', 'Ill-Wind'] },
  ill: { of: 'to', need: 3, fond: null, names: () => ['Always-Abed', 'Thin-Blood'] },
  fox: { of: 'to', need: 3, fond: null, names: () => ['Feeds-the-Fox'] },
}; // prettier-ignore
// What rubs off on a whole house, when one of them has been called it for long.
const RUBS = ['theft', 'squeezed', 'hushed', 'brokeword', 'defaulted', 'lent', 'lentcow', 'helped', 'fed', 'takenin', 'forgave', 'quarrel', 'waived', 'tookback', 'stinted', 'founded', 'shunned']; // prettier-ignore
// What the old call a forebear of theirs, for what the years remember of them.
const FORE = {
  found: ['Firstcomer', 'Drove-the-First-Post', 'Here-Will-Do'],
  split: ['Walked-Out', 'Took-Half'],
  rift: ['Would-Not-Kneel', 'Says-No'],
  camp: ['Night-Rider', 'Smoke-on-the-Hill'],
  seized: ['Took-the-Gate', 'Iron-Knock'],
  lone: ['Alone-with-the-Trees', 'Shut-the-Door'],
  claim: ['Wants-It-All'],
  mill: ['Millstone'],
  bridge: ['Dry-Feet', 'Crossed-First'],
  smithy: ['Sparks'],
  inn: ['One-More-Cup'],
  market: ['Weigh-It-Again'],
  fence: ['Stakes'],
  wall: ['Stone-on-Stone'],
  hold: ['High-Door'],
  castle: ['High-Door'],
};

export class Names {
  constructor(L) {
    this.L = L;
    this.b = L.b;
    L.rest && (this.b.w.rest.legends ??= { names: [], blamed: {}, next: 1 });
  }
  get s() {
    return this.b.w.rest.legends;
  }
  chance() {
    return this.L.chance('legends');
  }
  pick(l) {
    return l[Math.floor(this.chance() * l.length)];
  }
  // Those in use now, for a person or a house.
  of(who) {
    return this.s.names.filter(n => n.who === who && n.stuck !== null && n.end === null);
  }

  look() {
    const { b } = this;
    if (b.day % EVENING) return;
    this.#blame();
    for (const s of [this.L.at.town, this.L.at.village]) this.#evening(s);
    if (b.day % 24 === 0) this.#houses();
  }

  // What people hold to be true about wrongs, before they forget it: the record keeps what they knew only for a time. By event: who is said to have done it,
  // and which people say so ('nobody': they know of it and not whose doing it was).
  #blame() {
    for (const k of this.b.w.knows) {
      const e = this.b.get(k.of);
      if (e.day < 1 || !(k.as || SECRET.includes(e.kind)) || k.who === e.by) continue;
      const id = (k.as && 'by' in k.as ? k.as.by : e.by) ?? 'nobody',
        o = (this.s.blamed[k.of] ??= {});
      for (const x in o) if (x !== id) o[x] = o[x].filter(q => q !== k.who);
      if (!(o[id] ??= []).includes(k.who)) o[id].push(k.who);
    }
  }

  #evening(place) {
    const { L, b, s } = this,
      here = L.grown().filter(p => b.place(p) === place);
    if (here.length < 4) return;
    // ---- somebody finds a word for somebody
    for (let i = 0; i < 2; i++) {
      const p = this.pick(here);
      if (this.chance() > 0.25 + 0.6 * L.temper(p).open) continue;
      if (L.age(p) > 48 && this.chance() < 0.12) this.#forebear(p, place);
      else this.#coins(p, place);
    }
    // ---- and others say it, or stop saying it
    for (const n of s.names) {
      if (n.end !== null || n.place !== place) continue;
      const said = Object.keys(n.say).filter(p => here.includes(p));
      for (const p of said) {
        const q = this.pick(here);
        if (q === n.who || n.say[q] || q === p || L.home(q) === n.who) continue;
        const like = n.dead ? 0.1 : L.feel(q, n.house ? L.head(n.who) : n.who),
          own = n.why.some(e => b.knows(q, e)), // they know of it themselves
          yes = 0.16 + 0.3 * (L.trust(q, p) - 0.3) + (own ? 0.25 : 0) + (n.fond === false ? -0.5 : 0.3) * like;
        // The dead are mostly talked of in their own family.
        if (this.chance() < (n.dead ? (b.get(q).line === b.get(n.who).line ? 0.35 : 0.03) : 0.6 * yes)) n.say[q] = b.day;
      }
      for (const p of said) if (n.fond === false && !n.dead && L.feel(p, n.house ? L.head(n.who) : n.who) > 0.55 && p !== n.by && this.chance() < 0.1) delete n.say[p]; // prettier-ignore
      for (const p in n.say) if (!b.is(p)) delete n.say[p];
      const c = Object.keys(n.say).length;
      n.most = Math.max(n.most, c);
      if (n.stuck === null && c >= (n.dead ? 2 : Math.max(4, here.length / 5))) n.stuck = b.day;
      if (n.stuck === null ? b.day - n.day > YEAR : c < 2) n.end = b.day;
    }
  }

  #coins(p, place) {
    const { L, b, s } = this,
      sums = new Map();
    for (const k of L.known(p)) {
      const e = L.believed(k),
        rule = EARNS[e.kind],
        o = rule && e[rule.of];
      if (!o || e.day < 1 || b.day - e.day > REACH || k.sure < 0.3) continue;
      const who = o[0] === 'h' ? (b.members(o).length ? L.head(o) : null) : o;
      if (!who || who[0] !== 'p' || who === p || !b.is(who) || L.home(who) === L.home(p) || b.place(who) !== place) continue; // prettier-ignore
      const key = who + ' ' + e.kind,
        x = sums.get(key) ?? { who, kind: e.kind, l: [] };
      x.l.push(e.id);
      sums.set(key, x);
    }
    const l = [...sums.values()].filter(x => x.l.length >= EARNS[x.kind].need && !s.names.some(n => n.who === x.who && n.kind === x.kind && (n.end === null || b.day - n.end < YEAR))); // prettier-ignore
    if (!l.length) return;
    const worth = x => {
      const f = L.feel(p, x.who),
        { fond, need } = EARNS[x.kind],
        has = this.of(x.who).length;
      return ((x.l.length / need) * (0.4 + (fond === null ? 0.3 : fond ? Math.max(0, f + 0.2) : Math.max(0, 0.45 - f)))) / (1 + 2 * has); // prettier-ignore
    };
    const x = l.map(x => ({ ...x, v: worth(x) * (0.7 + 0.6 * this.chance()) })).sort((x, y) => y.v - x.v)[0];
    if (x.v < 0.45) return;
    const last = b.get(x.l.at(-1)),
      { names, fond } = EARNS[x.kind],
      free = names(last).filter(t => !s.names.some(n => n.text === t && n.end === null));
    if (!free.length) return;
    this.#add({ who: x.who, text: this.pick(free), kind: x.kind, fond, by: p, place, why: x.l.slice(-6), unfair: this.#unfair(x.who, x.kind, x.l) }); // prettier-ignore
  }
  // They have it wrong: most of what it is for was somebody else's doing.
  #unfair(who, kind, l) {
    const { of } = EARNS[kind];
    let n = 0;
    for (const e of l) {
      const o = this.b.get(e)[of];
      n += !(o === who || (o?.[0] === 'h' && this.L.home(who) === o));
    }
    return n * 2 > l.length;
  }
  #add(o) {
    this.s.names.push({ id: this.s.next++, day: this.b.day, say: { [o.by]: this.b.day }, most: 1, stuck: null, end: null, house: false, dead: false, unfair: false, from: null, ...o }); // prettier-ignore
  }

  // The old talk about those who were before them.
  #forebear(p, place) {
    const { b, s } = this,
      up = new Map();
    let l = [p];
    for (let g = 1; g < 7 && l.length; g++) {
      l = l.flatMap(x => [b.get(x).father, b.get(x).mother].filter(Boolean));
      for (const x of l) up.set(x, g);
    }
    this.fore ??= b.w.events.filter(e => e.day < 1 && e.by?.[0] === 'p' && FORE[e.kind === 'build' ? e.what : e.kind]);
    const c = this.fore.filter(e => up.has(e.by) && !s.names.some(n => n.who === e.by));
    if (!c.length) return;
    const e = this.pick(c),
      kind = e.kind === 'build' ? e.what : e.kind,
      free = FORE[kind].filter(t => !s.names.some(n => n.text === t && n.end === null));
    if (free.length) this.#add({ who: e.by, text: this.pick(free), kind, fond: null, by: p, place, why: [e.id], dead: true });
  }

  // What one of them was called for long enough, all of them are called.
  #houses() {
    const { L, b, s } = this;
    for (const n of s.names) {
      if (n.end !== null || n.stuck === null || n.house || n.dead || b.day - n.stuck < 1.5 * YEAR || !b.is(n.who) || !RUBS.includes(n.kind)) continue; // prettier-ignore
      const h = L.home(n.who);
      if (!h || b.members(h).filter(q => L.age(q) >= 10).length < 2 || s.names.some(x => x.who === h && (x.end === null || x.kind === n.kind))) continue; // prettier-ignore
      if (this.chance() > 0.22) continue;
      const by = this.pick(Object.keys(n.say).filter(p => L.home(p) !== h && b.is(p)));
      if (by) this.#add({ who: h, line: b.get(h).line, text: n.text, kind: n.kind, fond: n.fond, by, place: n.place, why: n.why, house: true, from: n.id, unfair: !b.members(h).some(q => q !== n.who && b.w.events.some(e => e.kind === n.kind && e[EARNS[n.kind].of] === q)) }); // prettier-ignore
    }
  }
}

// Breeding, as the traveller does it (g.breeding): which of the animals they have could have young with which, what may come of it, and the day on which it does.
// What is born with what is base/strain.js; nothing here is a story. A wolf that was brought up by hand and a dog are one kind, and their young are half of each; a mare
// and a donkey have a mule, and that is the end of it. Whoever keeps the best of every litter has a breed of their own after some years, and it costs them: who gives more eats
// more, who is quick is out of breath sooner, and brothers and sisters put together bring out what is wrong with the family.
// The animals themselves stay where they are kept: in the yard (keeping.js), among the horses (horses.js) and the wolves (wolf.js). On each of them:
//   genes   what it was born with                       with   { day: when it is due, genes, kind, name: of the father }
//   born, grows (yard only)   the day, and how long it is young
//   st.book.breeding   { on: day, rest: { id: until when }, owed: [{ day, x, z, kind, genes, name, by }], best: { 'horse pace': [how much, name] }, house: { dog: what people call them } }
import { Leaf } from 'base/leaf.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/world.js';
import { range } from 'base/paces.js';
import { LITTER, body, bloodOf, bred, colour, crossed, found, hopes, likeness, merit, ofHorse, paint, sheIs, traits, wolfish, young } from 'base/strain.js'; // prettier-ignore

const { floor, round, hypot, max, min } = Math,
  up = s => s[0].toUpperCase() + s.slice(1),
  kmh = v => round(3.6 * v),
  REACH = 40, // metres within which two of them are together
  WINTER = new Set(['horse', 'donkey', 'camel', 'goat', 'sheep', 'goose']), // nothing comes of it then
  ROUND = new Set(['cow', 'sheep', 'goat', 'pig', 'goose', 'donkey', 'camel']),
  HERS = { dog: 'bitch', wolf: 'she-wolf', horse: 'mare', donkey: 'jenny', cow: 'cow', sheep: 'ewe', goat: 'nanny goat', pig: 'sow', cat: 'cat', hen: 'hen', goose: 'goose', camel: 'camel', mule: 'mule', ferret: 'ferret', ox: 'ox' }, // prettier-ignore
  HIS = { dog: 'dog', wolf: 'wolf', horse: 'stallion', donkey: 'donkey', cow: 'bull', sheep: 'ram', goat: 'billy goat', pig: 'boar', cat: 'tom', hen: 'cock', cock: 'cock', goose: 'gander', camel: 'bull camel', mule: 'mule', ferret: 'ferret', ox: 'ox' }, // prettier-ignore
  YOUNG = { dog: ['puppy', 'puppies'], horse: ['foal', 'foals'], donkey: ['foal', 'foals'], mule: ['foal', 'foals'], camel: ['foal', 'foals'], cow: ['calf', 'calves'], sheep: ['lamb', 'lambs'], goat: ['kid', 'kids'], pig: ['piglet', 'piglets'], cat: ['kitten', 'kittens'], ferret: ['kit', 'kits'], hen: ['chick', 'chicks'], goose: ['gosling', 'goslings'] }, // prettier-ignore
  MANY = { dog: 'dogs', horse: 'horses', donkey: 'donkeys', cow: 'cattle', sheep: 'sheep', goat: 'goats', pig: 'pigs', cat: 'cats', hen: 'hens', goose: 'geese', camel: 'camels', ferret: 'ferrets' }, // prettier-ignore
  NAMES = {
    dog: ['Bracken', 'Soot', 'Thistle', 'Rook', 'Burr', 'Flint', 'Tansy', 'Moss', 'Ember', 'Tick', 'Barley', 'Gorse', 'Fern', 'Pitch', 'Wren', 'Hob', 'Sedge', 'Patch'],
    cow: ['Daisy', 'Cowslip', 'Bramble', 'Primrose', 'Star', 'Rosy', 'Clover', 'Blossom', 'Crumple', 'Buttercup', 'Mallow', 'Plum'],
    cat: ['Mouser', 'Ash', 'Tib', 'Smut', 'Ginger', 'Velvet', 'Pounce', 'Sparrow'],
    pig: ['Acorn', 'Truffle', 'Baron', 'Puddle', 'Crumb'],
    donkey: ['Burdock', 'Pepper', 'Juniper', 'Patience', 'Dust'],
  }, // prettier-ignore
  // what each is kept for is what is written about it: [which, its name, is more of it better: 1, or -1]
  SHOWN = {
    speed: [['pace', 'How fast it is', 1], ['wind', 'How long it lasts', 1], ['pull', 'How strong it is', 1], ['amble', 'How softly it goes', 1]],
    work: [['pace', 'How fast it is', 1], ['wind', 'How long it lasts', 1], ['pull', 'How strong it is', 1], ['nose', 'How good its nose is', 1], ['herds', 'How well it reads sheep', 1]],
    milk: [['milk', 'How much milk', 1], ['cream', 'How much cream is on it', 1]],
    wool: [['milk', 'How much wool', 1]],
    eggs: [['milk', 'How many eggs', 1]],
    loads: [['pull', 'How much it carries', 1]],
    meat: [['pull', 'How much of it there is', 1]],
    mice: [['pace', 'How fast it is', 1]],
  }, // prettier-ignore
  // what one may be the best of
  BEST = { horse: ['pace', 'high', 'pull'], cow: ['milk', 'cream', 'high'], goat: ['milk', 'cream'], dog: ['pace', 'high', 'nose', 'herds'], pig: ['weight'], sheep: ['milk'], hen: ['milk'], cat: ['high'] },
  SAID = { pace: 'the fastest', high: 'the tallest', milk: 'the one that gives most', cream: 'the one with the best cream', weight: 'the heaviest', pull: 'the strongest', nose: 'the one with the best nose', herds: 'the best with sheep' },
  num = s => [...String(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 7),
  parts = (v, one) => (v > 0.45 * one ? 'far more than most' : v > 0.15 * one ? 'more than most' : v > -0.15 * one ? 'as most do' : v > -0.45 * one ? 'less than most' : 'far less than most'); // prettier-ignore

export class Breeding {
  constructor(g) {
    Object.assign(this, { g, wait: 0, at: null, with: null });
  }
  get s() {
    const s = (this.g.st.book.breeding ??= {});
    s.rest ??= {};
    s.owed ??= [];
    s.best ??= {};
    s.house ??= {};
    return s;
  }
  get day() {
    return this.g.date();
  }

  // ---------------------------------------------------------------- one of them, wherever it is kept: { of: its own record, in, id, kind, she, genes, name, x, z, little, yours }
  card(o) {
    const { yard } = this.g,
      b = yard.farm.find(o.id);
    return { of: o, in: 'yard', id: o.id, kind: yard.as(o), she: yard.she(o), genes: yard.genes(o), name: o.name ?? null, x: b?.x ?? o.x, z: b?.z ?? o.z, little: !!o.young, yours: !!o.yours }; // prettier-ignore
  }
  horse(h) {
    return { of: h, in: 'horses', id: `horse ${h.id}`, kind: 'horse', she: h.mare, genes: ofHorse(h), name: h.name ?? null, x: h.x, z: h.z, little: this.g.horses.sim.age(h) < 3, yours: h.owner === 'you' }; // prettier-ignore
  }
  wolf(w) {
    const { wolves } = this.g.happens,
      b = wolves.body(w);
    return { of: w, in: 'wolves', id: `wolf ${w.id}`, kind: 'wolf', she: !!w.sex, genes: wolves.genes(w), name: w.name, x: b.x, z: b.z, little: wolves.size(w) < 1, yours: true }; // prettier-ignore
  }
  // All the traveller's.
  all() {
    const { yard, horses, happens } = this.g;
    return [
      ...yard.s.away.filter(o => o.yours && bred(yard.as(o))).map(o => this.card(o)),
      ...(horses?.mine ?? []).map(h => this.horse(h)),
      ...(happens?.wolves?.list ?? []).map(w => this.wolf(w)),
    ];
  }

  // ---------------------------------------------------------------- who with whom
  // Why nothing would come of her just now, or null.
  #not(c) {
    if (c.little) return `${this.#the(c)} is too young.`;
    if (c.of.with) return null;
    if (this.s.rest[c.id] > this.day)
      return `${this.#the(c)} has had young not long ago, and wants to be left alone.`;
    if (WINTER.has(c.kind) && (this.day % YEAR) / 24 >= 3) return 'Nothing will come of it in winter.';
    return null;
  }
  // Those of the traveller's near by that it could have young with.
  mates(c) {
    return this.all().filter(o => o.id !== c.id && o.she !== c.she && crossed(c.kind, o.kind) && hypot(o.x - c.x, o.z - c.z) < REACH && !o.little && !(o.she && (o.of.with || this.#not(o)))); // prettier-ignore
  }
  // And those of the people here, who ask something for it.
  others(c) {
    const { yard, horses, st } = this.g,
      kept = yard.kept().filter(o => !o.young && !o.bad && o.kind !== 'chick' && bred(yard.as(o))),
      near = kept.filter(o => crossed(c.kind, yard.as(o)) && yard.she(o) !== c.she).map(o => this.card(o)); // prettier-ignore
    for (const h of c.she ? (horses?.sim?.l ?? []) : [])
      if (h.state === 'kept' && h.owner && h.owner !== 'you' && h.mare !== c.she && crossed(c.kind, 'horse') && hypot(h.x - st.x, h.z - st.z) < 60) near.push(this.horse(h)); // prettier-ignore
    // Where they have only ewes, one ram goes round all the farms, and another after a year.
    const one = c.she && !near.length && ROUND.has(c.kind) && kept.find(o => yard.as(o) === c.kind);
    if (one) near.push({ ...this.card(one), id: 'round', she: false, name: null, round: true, genes: found(c.kind, `${one.key} goes round.${floor(this.day / YEAR)}`, { she: false }) }); // prettier-ignore
    return near.sort((a, b) => merit(b.kind, b.genes) - merit(a.kind, a.genes)).slice(0, 3);
  }
  #fee(o) {
    return max(2, round(0.18 * (o.in === 'horses' ? 160 : this.g.yard.worth(o.of)) * (o.in === 'horses' ? merit('horse', o.genes) : 1))); // prettier-ignore
  }
  // She is with young from now on.
  #takes(she, he) {
    const { carry } = LITTER[she.kind === 'cock' ? 'hen' : she.kind];
    she.of.with = { day: round(10 * (this.day + carry)) / 10, genes: { ...he.genes }, kind: he.kind, name: he.name ?? this.#who(he) }; // prettier-ignore
  }
  pairs(she, he) {
    if (she.she === he.she || !crossed(she.kind, he.kind) || she.little || he.little || she.of.with) return false; // prettier-ignore
    this.#takes(she, he);
    return true;
  }

  // ---------------------------------------------------------------- the day it happens
  update(dt) {
    if ((this.wait -= dt) > 0 || !this.g.st.book) return;
    this.wait = 1;
    const { s } = this,
      today = floor(this.day),
      { st } = this.g;
    for (const c of this.all()) if (c.of.with && this.day >= c.of.with.day) this.#born(c);
    // what was kept for the traveller, when they come by
    for (const o of s.owed)
      if (
        this.day >= o.day &&
        hypot(o.x - st.x, o.z - st.z) < 40 &&
        this.#into(o.kind, o.genes, { x: st.x + 1, z: st.z + 1, led: 'you' }, `owed ${o.day}`, o.by)
      ) {
        // prettier-ignore
        s.owed = s.owed.filter(q => q !== o);
        this.#say(`There are young ones, and ${o.name} has kept the best of them for you, as agreed.`, 8);
        break;
      }
    if (s.on === today) return;
    s.on = today;
    for (const k in s.rest) if (s.rest[k] < this.day) delete s.rest[k];
    for (const o of this.g.yard.s.away) {
      if (o.born === undefined || !o.young) continue;
      const k = (this.day - o.born) / o.grows;
      o.young = k >= 1 ? 0 : round(100 * (0.34 + 0.6 * k)) / 100;
      if (!o.young) this.#grown(this.card(o));
    }
    for (const c of this.all()) if (c.in !== 'yard' && !c.little && c.genes.gen > 0 && !c.of.seen) ((c.of.seen = true), this.#grown(c)); // prettier-ignore
  }
  #born(c) {
    const { s, g } = this,
      dad = c.of.with,
      kind = crossed(c.kind, dad.kind),
      L = LITTER[c.kind],
      n0 = L.n[0] + floor(hash(num(c.id), floor(dad.day), 3621) * (L.n[1] - L.n[0] + 1)),
      got = [];
    delete c.of.with;
    s.rest[c.id] = round(this.day + L.carry + 0.5 * L.grows);
    for (let i = 0; i < n0; i++) {
      const id = `${c.id} ${floor(dad.day)}.${i}`,
        genes = young(c.genes, dad.genes, id),
        o = this.#into(kind, genes, { x: c.x + 0.8 * (hash(num(id), 1, 3622) - 0.5), z: c.z + 0.8 * (hash(num(id), 2, 3622) - 0.5), dad, led: ['hen', 'goose', 'cat'].includes(kind) ? null : (c.of.led ?? null) }, id, c); // prettier-ignore
      if (!o) break;
      got.push(o);
    }
    if (!s.house[bloodOf(c.kind)] && c.name) s.house[bloodOf(c.kind)] = c.name;
    const word = YOUNG[kind],
      how = o => colour(o.kind, paint(o.kind, o.genes, o.she)),
      said = got.slice(0, 4).map(o => `${o.name ? o.name + ', ' : ''}${how(o)}`);
    if (!got.length) return this.#say(`${this.#the(c)} has had young, and there was no room for one of them. The neighbours have taken them in.`, 8); // prettier-ignore
    const what = got.length === 1 ? `a ${word[0]}` : `${NUMBER[got.length] ?? got.length} ${word[1]}`,
      w = (c.genes.wolf + dad.genes.wolf) / 2,
      weak = got.filter(o => traits(o.kind, o.genes).weak).length;
    this.#say(
      `${this.#the(c)} has ${what}: ${said.join('; ')}${got.length > 4 ? '; and more behind them' : ''}.` +
        (w > 0 && w < 1 ? ` They are ${wolfish(w)}.` : '') +
        (kind === 'mule' ? ' It has its mother’s legs and somebody else’s ears.' : '') +
        (weak
          ? ` ${weak === 1 ? 'One' : up(NUMBER[weak] ?? String(weak))} of them is small and breathes badly. Father and mother had the same fault in them.`
          : '') + // prettier-ignore
        (got.length < n0 ? ' The others are with the neighbours; there is no room for more.' : ''),
      11,
    );
    g.roads?.trade?.note?.('young born', { x: c.x, z: c.z }, { by: 'you', name: c.name ?? undefined, what: kind, n: got.length, w: 0 }); // prettier-ignore
  }
  // One more, where its kind is kept. Gives its card, or null where there is no room.
  #into(kind, genes, at, id, from) {
    const { g } = this,
      day = floor(this.day),
      { wolves } = g.happens ?? {};
    if (kind === 'horse') {
      if (from?.in !== 'horses') return null;
      return this.horse(g.horses.sim.foals(from.of, at.dad)); // the strands are thrown there, with the number it gets
    }
    const she = hash(num(id), 3, 3622) < 0.5;
    if (kind === 'dog' && genes.wolf >= 0.5) {
      if (!wolves?.room) return null;
      return this.wolf(wolves.comes({ born: this.day, sex: +she, x: at.x, z: at.z, genes }));
    }
    if (g.yard.free < 1) return null;
    const as = kind === 'hen' && !she ? 'cock' : kind,
      took = new Set(this.all().map(c => c.name)),
      names = (NAMES[kind] ?? (kind === 'mule' ? NAMES.donkey : null))?.filter(n => !took.has(n)),
      p = paint(as, genes, she),
      o = {
        id: `bred/${id.replace(/[/ ]+/g, '-')}`,
        kind: kind === 'mule' || kind === 'camel' ? 'donkey' : kind === 'ferret' ? 'cat' : as,
        ...(['mule', 'camel', 'ferret'].includes(kind) && { as: kind }),
        young: 0.34,
        born: round(100 * this.day) / 100,
        grows: LITTER[kind]?.grows ?? 40,
        coat: p.coat,
        mark: -1,
        ...(names?.length && { name: names[floor(hash(num(id), 4, 3622) * names.length)] }),
        ...(kind === 'cow' && !she && { bull: true }),
        genes,
        she,
        x: round(10 * at.x) / 10,
        z: round(10 * at.z) / 10,
        yours: true,
        led: at.led ?? null,
        ...(at.led !== 'you' && { held: true }),
        since: day,
        from: { key: null, owner: 'nobody', person: null, folk: null, stolen: false },
      }; // prettier-ignore
    g.yard.adopt(o);
    return this.card(o);
  }
  // It has grown up, and is measured against all there were before it.
  #grown(c) {
    const { s } = this,
      blood = bloodOf(c.kind),
      t = traits(c.kind, c.genes);
    if (!c.genes.gen) return;
    for (const k of BEST[blood] ?? []) {
      const was = s.best[`${blood} ${k}`],
        v = k === 'milk' && !c.she ? 0 : k === 'cream' && !c.she ? 0 : t[k];
      if (!v || v <= (was?.[0] ?? 0)) continue;
      s.best[`${blood} ${k}`] = [round(1e3 * v) / 1e3, c.name ?? this.#who(c)];
      if (was) return this.#say(`${up(this.#the(c))} is grown, and is ${SAID[k]} of all the ${MANY[blood]} you have bred. ${up(was[1])} was, until today.`, 8); // prettier-ignore
    }
    if (c.name && c.in !== 'wolves') this.#say(`${c.name} is grown.`, 4); // (wolf.js says so itself)
  }

  // ---------------------------------------------------------------- in words
  #say(s, t) {
    this.g.hint(s, t);
  }
  #word(c) {
    if (c.genes.wolf > 0 && c.genes.wolf < 1 && bloodOf(c.kind) === 'dog') return c.genes.wolf >= 0.2 ? 'wolf dog' : c.she ? HERS.dog : HIS.dog; // prettier-ignore
    return c.little ? (YOUNG[bloodOf(c.kind)] ?? ['young one'])[0] : (c.she ? HERS : HIS)[c.kind];
  }
  #who(c) {
    return `the ${colour(c.kind, paint(c.kind, c.genes, c.she))} ${this.#word(c)}`;
  }
  #the(c) {
    return c.name ?? this.#who(c);
  }
  #title(c) {
    return c ? (c.name ?? this.#word(c)) : '';
  }
  // What it looks like and how big it is, in a sentence.
  says(c) {
    const t = traits(c.kind, c.genes),
      p = paint(c.kind, c.genes, c.she),
      marks = { 1: 'a white blaze', 2: 'white feet', 3: 'a blaze and white feet', 4: ['dog', 'cat', 'wolf'].includes(c.kind) ? 'stripes' : 'a dark streak', 5: 'spots', 6: 'a dark face and legs', 7: 'a white band round its middle', 8: 'a dark saddle', 9: 'tan feet and cheeks', 10: 'a spotted rump', 11: 'colour on its head and tail only', 12: 'a pale mane', 13: 'a black muzzle', 14: 'dark streaks all over' }[p.pattern], // prettier-ignore
      broad = t.girth > 1.05 ? 'broad' : t.girth < 0.95 ? 'narrow' : '',
      kg =
        t.weight < 10 ? round(10 * t.weight) / 10 : t.weight < 60 ? round(t.weight) : 5 * round(t.weight / 5);
    return `${up(`${colour(c.kind, p)}`)}${marks && !(p.pattern === 5 && p.coat === 1 && c.kind === 'cat') ? `, with ${marks}` : ''}${broad && `, ${broad}`}. ${c.little ? 'It will stand' : 'Stands'} ${round(100 * t.high)} cm at the shoulder and ${c.little ? 'weigh' : 'weighs'} about ${kg} kg.`; // prettier-ignore
  }
  #bars(c) {
    const t = traits(c.kind, c.genes),
      l = (SHOWN[body(c.kind).gives] ?? []).filter(([k]) => c.she || !['milk', 'cream'].includes(k));
    return [
      ...l.map(([k, text]) => ({
        text,
        mark: min(
          1,
          max(
            -1,
            (k === 'herds' || k === 'amble' ? 1.2 * (t[k] - 0.5) : t[k] - 1) /
              (k === 'pace'
                ? t.pace > 1
                  ? range(c.kind, c.genes.wolf).best / range(c.kind, c.genes.wolf).usual - 1
                  : 0.3
                : 0.6),
          ),
        ),
      })),
      ...(l.some(([k]) => k === 'pace') ? [{ text: `Flat out it does ${kmh(t.top)} km/h. Most do ${kmh(range(c.kind, c.genes.wolf).usual)}, and none was ever known to do more than ${kmh(range(c.kind, c.genes.wolf).best)}.` }] : []), // prettier-ignore
      { text: 'How easy it is to handle', mark: min(1, max(-1, 2 * t.calm - 1)) },
      { text: `It eats ${parts(t.feed - 1, 0.6)}.` },
    ];
  }
  look(c) {
    Object.assign(this, { at: c, with: null, told: null });
    this.leaf ??= new Leaf({ title: () => up(this.#title(this.at)) + (this.with ? ` and ${this.#the(this.with.o)}` : ''), lines: () => this.#page(), onShut: () => this.g.shell.play() }); // prettier-ignore
    this.g.shell.aside(this.leaf);
  }
  #again(f) {
    return () => {
      f();
      this.leaf.start();
    };
  }
  #page() {
    const c = this.at,
      l = [],
      { st } = this.g,
      act = (label, f, quiet) => l.push({ act: [label, this.#again(f)], quiet });
    if (!c) return l;
    if (this.with) return this.#pair(c, this.with);
    const { genes: G } = c,
      t = traits(c.kind, G),
      dogs = bloodOf(c.kind) === 'dog',
      kin = dogs ? (G.wolf < 0.5 ? likeness(G) : []) : likeness(G, c.kind),
      breed = !kin.length ? '' : kin[0][1] > 0.84 && kin.length < 2 ? `A ${kin[0][0]}, as anybody can see.` : kin[0][1] > 0.64 ? `Nearly a ${kin[0][0]}.` : `There is something of a ${kin.map(k => k[0]).join(' and of a ')} in it.`, // prettier-ignore
      blood = [breed, dogs && wolfish(G.wolf) && `It is ${wolfish(G.wolf)}.`, G.gen && (G.gen === 1 ? 'You bred it yourself.' : `The ${NTH[G.gen] ?? G.gen + 'th'} generation of your own breeding.`), t.weak && 'There is a fault in it that its father and its mother both carried. It is smaller than it should be, and soon out of breath.'].filter(Boolean); // prettier-ignore
    if (this.told) l.push({ text: this.told });
    l.push({ text: this.says(c), small: blood.join(' ') }, ...this.#bars(c));
    if (!c.yours) return l;
    if (c.of.with) {
      const n = max(1, Math.ceil(c.of.with.day - this.day));
      l.push({ text: `She is with young, by ${c.of.with.name}. ${n === 1 ? 'It will be today or tomorrow.' : `About ${n} days from now.`}` }); // prettier-ignore
      return l;
    }
    const no = c.she ? this.#not(c) : c.little ? this.#not(c) : null;
    if (['mule', 'ox'].includes(c.kind)) l.push({ text: 'It will have no young ones.' });
    else if (no) l.push({ text: no });
    else {
      const own = this.mates(c),
        theirs = this.others(c);
      if (!own.length && !theirs.length) l.push({ text: `For young ones there has to be a ${c.she ? HIS[c.kind] : HERS[c.kind]} near by, yours or somebody else’s.${dogs && G.wolf === 0 ? ' Or a wolf that somebody has brought up by hand.' : dogs && G.wolf === 1 ? ' Or a dog.' : ''}` }); // prettier-ignore
      for (const o of own.slice(0, 6)) act(`Put ${c.she ? 'her' : 'him'} with ${this.#the(o)}`, () => (this.with = { o, fee: 0 })); // prettier-ignore
      // nobody lets a wolf near theirs
      if (dogs && G.wolf >= 0.5 && theirs.length)
        l.push({ text: 'Nobody here will let a wolf near their dog.' });
      else
        for (const o of theirs) {
          const fee = c.she ? this.#fee(o) : 0;
          act(c.she ? `Ask for ${this.#who(o)} that ${o.round ? 'goes round the farms' : 'is kept here'}: ${fee} ${fee === 1 ? 'coin' : 'coins'} (you have ${floor(st.bag.coin)})` : `Lend him to ${this.#who(o)} that is kept here`, () => (this.with = { o, fee, theirs: true }), true); // prettier-ignore
        }
    }
    return l;
  }
  // What may come of the two of them, before anybody decides.
  #pair(c, { o, fee, theirs }) {
    const she = c.she ? c : o,
      he = c.she ? o : c,
      kind = crossed(she.kind, he.kind),
      H = hopes(kind, she.genes, he.genes),
      l = [],
      cm = v => round(100 * v),
      kin = this.#kin(she, he),
      near = H.colours.slice(0, 5).map(([w, k]) => `${w} (${k > 0.9 ? 'nearly all' : k > 0.6 ? 'most' : k > 0.4 ? 'about half' : k > 0.18 ? 'about a quarter' : k > 0.07 ? 'one in ten' : 'hardly ever'})`); // prettier-ignore
    l.push({ text: `${o.name ? `${o.name}. ` : ''}${this.says(o)}` }, ...this.#bars(o));
    l.push({ head: 'What may come of it' });
    l.push({ text: `${kind === 'mule' ? 'A mule. ' : ''}Between ${cm(H.high[0])} and ${cm(H.high[1])} cm at the shoulder${(SHOWN[body(kind).gives] ?? []).some(([k]) => k === 'pace') ? `, and ${kmh(H.top[0])} to ${kmh(H.top[1])} km/h flat out` : ''}. ${up(near.join(', '))}.${H.wolf && bloodOf(kind) === 'dog' ? ` ${up(wolfish(H.wolf))}.` : ''}`, small: `After ${LITTER[she.kind].carry} days. Each of them gets half of what it is from either side, and no two the same half.` }); // prettier-ignore
    if (kin) l.push({ text: kin });
    if (fee > this.g.st.bag.coin) l.push({ text: 'You have not got that much.' });
    else
      l.push({ act: [theirs && !c.she ? 'Agree on it: they keep the best one for you' : fee ? `Pay ${fee} and bring them together` : 'Bring them together', this.#again(() => this.#agreed(c, o, fee, theirs))] }); // prettier-ignore
    l.push({ act: ['Think about it', this.#again(() => (this.with = null))], quiet: true });
    return l;
  }
  // Two that have the same strands from somewhere have the same faults as well.
  #kin(a, b) {
    if (!a.genes.gen || !b.genes.gen) return null;
    let n = 0;
    for (const s of [a.genes.a, a.genes.b]) for (const q of [b.genes.a, b.genes.b]) { let k = 0; for (let i = 0; i < 17; i++) k += +(s[i] === q[i]); n = max(n, k); } // prettier-ignore
    return n > 9
      ? 'They are close kin. What is good in the family comes out again, and so does what is not.'
      : null;
  }
  #agreed(c, o, fee, theirs) {
    const { yard, st } = this.g;
    this.with = null;
    if (fee && o.in === 'yard') yard.pays(o.of, fee);
    else if (fee) st.bag.coin -= fee;
    st.T += 0.01;
    if (theirs && !c.she) {
      // what they get of it is theirs; the best is what was agreed
      const kind = crossed(o.kind, c.kind),
        L = LITTER[o.kind],
        l = Array.from({ length: max(2, L.n[1]) }, (_, i) => young(o.genes, c.genes, `${o.id} ${floor(this.day)}.${i}`)).sort((a, b) => merit(kind, b) - merit(kind, a)); // prettier-ignore
      this.s.owed = [...this.s.owed.slice(-3), { day: round(10 * (this.day + L.carry + 2)) / 10, x: round(st.x), z: round(st.z), kind, genes: l[0], name: 'somebody here', by: null }]; // prettier-ignore
      this.told = `They shake your hand. Come by again in ${L.carry + 2} days.`;
      return;
    }
    const she = c.she ? c : o,
      he = c.she ? o : c;
    this.told = this.pairs(she, he) ? `${this.#the(she)} has looked ${this.#the(he)} over, and is content.` : 'Nothing comes of it.'; // prettier-ignore
    this.told = up(this.told);
  }
  // For the page about oneself.
  notes() {
    const { s } = this,
      l = [];
    for (const c of this.all()) if (c.of.with) l.push(`${up(this.#the(c))} is with young.`);
    for (const o of s.owed) l.push(`Somebody is keeping ${/^[aeiou]/.test(o.kind) ? 'an' : 'a'} ${YOUNG[o.kind][0]} for you${this.day >= o.day ? ', and it is time to fetch it' : ''}.`); // prettier-ignore
    for (const [blood, name] of Object.entries(s.house)) {
      const most = max(
        0,
        ...this.all()
          .filter(c => bloodOf(c.kind) === blood)
          .map(c => c.genes.gen ?? 0),
      );
      if (most >= 3) l.push(`People have begun to know your ${MANY[blood]}, and call them ${name}’s.`);
    }
    return l;
  }
  clear() {
    this.at = this.with = null;
  }
}
const NUMBER = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'],
  NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth']; // prettier-ignore

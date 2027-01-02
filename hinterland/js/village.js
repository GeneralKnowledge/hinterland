// The people of Birchholt, a market place by the lake, and of Ashcote, the village that sells to it: about forty-five of them, each with a family,
// a temper, wants of their own, and what they know and think of the others (lives/). They live by g.date(), wherever the traveller is: whatever days
// have gone by are lived when somebody next looks. While the forest there is awake, base/world.js gives them bodies: it is told who lives in the
// two places and what they are at (tended, abouts), and it says who was struck or killed. Nothing else of theirs is kept in two places.
import { dwells, marked, past } from 'base/dwelt.js';
import { Parley } from 'base/parley.js';
import { standing } from 'base/homes.js';
import { Book } from 'record/book.js';
import { now, upgrade } from 'record/form.js';
import { terse, wordy } from 'record/keep.js';
import { Lives, YEAR } from 'lives/days.js';
import { Names } from 'legends/names.js';
import { shire } from 'weald/js/shire.js';
import { found, PLOTS } from './village/found.js';
import { hut, churchyards } from './lone.js';
import { Said, WORK } from './village/said.js';
import { TRADE } from 'lives/words.js';
import { begin as more } from 'lives/more.js';
import { WEEK as DUES } from 'lives/lords.js';
import { Stock } from './village/stock.js';
import { turn, cups } from './customs/brewing.js';
import { ofVillage } from './wordof.js';
import { FROM } from './feastday.js';
import { hue, way } from 'base/bonds.js';
import { hash } from 'base/random.js';
import { says } from 'base/ordinary.js';
import { season } from 'base/season.js';
import { KEPT } from 'base/memory.js';
import { RATION } from 'base/trade.js';
import { GEAR } from 'base/crowd.js';

const KEY = '-1,1',
  NOON = [0.28, 0.34],
  DUSK = [0.585, 0.615], // as long as somebody keeps to one thing (SLOT in base/people.js)
  PRACTICE = { staff: 'spear-thrust', wrestle: 'fighting-idle', dance: 'dance', sitstill: 'sit-ground-idle' };
export const TOWN = KEY + ':2',
  FARM = KEY + ':3'; // where they are, as weald/js/shire.js numbers its places
const FIRST = 50000, // their ids in base/world.js begin here, far from any it gives out
  HARVEST = YEAR / 2, // the record's year begins with the harvest, the game's in spring
  BUDGET = 5; // milliseconds a frame for days that have to be caught up with
// What base/world.js knows them to be doing by day.
const JOB = { farmer: 'farmer', merchant: 'merchant', woodcutter: 'woodcutter', fisher: 'gatherer' };
// What base/world.js says somebody died of, in the village's words.
const HOW = { sickness: 'illness', mishap: 'fall' };
const cap = s => s[0].toUpperCase() + s.slice(1);

// Two places in that square are nobody's but these people's, from the first day of it.
export const keeps = world => (world.kept[TOWN] = world.kept[FARM] = true);
export class Village {
  constructor(g, realms) {
    Object.assign(this, { g, realms });
    this.clear();
    this.leaf = new Parley({
      title: () => this.b.get(this.who_).name,
      onShut: () => g.shell.play(),
      lines: () => this.#page(),
    });
  }
  clear() {
    this.L = this.b = this.world = this.stock = null;
    this.done = -1; // the last day the bodies were told of
    this.fed = null; // what came on carts, if that is settled: a story that happened once (js/watch/tales.js)
    this.kept = null;
    this.reply = null;
  }

  // ---------------------------------------------------------------- their days
  // The first look at them, or a game taken up again: a year of theirs lies behind them when the traveller comes.
  #begin() {
    const { set } = shire(-1, 1),
      today = Math.floor(this.g.date());
    if (this.kept)
      try {
        const o = JSON.parse(this.kept);
        this.from = o.from;
        this.heard = o.heard;
        this.b = new Book(upgrade(wordy(o.world)));
        this.L = new Lives(this.b);
      } catch (e) {
        console.warn('The village could not be read, and begins again.', e);
        this.b = null;
      }
    const past = !this.b;
    if (past) {
      const o = found({ seed: this.g.st.seed, town: set.places[TOWN], village: set.places[FARM] });
      this.from = today - ((((today - HARVEST) % YEAR) + YEAR) % YEAR) - YEAR;
      this.heard = []; // what the traveller has been told, by event
      this.b = new Book(o.world);
      this.L = new Lives(this.b, o.at);
    }
    this.born = Math.floor(this.g.st.era ?? today); // what they lived before that is nobody else's business
    this.L.rest.sway = true; // wealth brings influence (lives/sway.js)
    this.L.animals.begin(); // a game from before there were any gets them now
    this.stock = new Stock(this);
    this.L.tempt.begin(); // unwatched food and lost keys (lives/tempt.js)
    this.L.faith.begin(Math.floor(this.from - (this.g.st.era ?? 0)), this.from, this.g.st.seed); // what they make of droughts, illness and graves (lives/faith.js), under the moon and the weather that are in the sky
    this.L.learning.begin(); // children who go to a master (lives/learning.js)
    this.L.poor.begin(); // those who have nothing (lives/poor.js)
    this.L.omens.begin(); // what somebody says will happen (lives/omens.js)
    this.L.signs.begin(this.g.st.seed); // when the sun goes dark, and who knows of it (lives/signs.js)
    this.L.feasts.late = true;
    this.L.feasts.begin(); // the four days a year that everybody keeps (lives/feasts.js)
    this.L.marked.begin(); // what all of it does to them (lives/marked.js)
    if (!this.L.dealings.r) this.L.dealings.begin(); // what they want of each other, and the ways they go about it (lives/dealings.js)
    this.L.ordinary.begin(); // what they do on any day, and why (lives/ordinary.js)
    this.L.company.begin(); // who goes with whom, and what comes of it (lives/company.js)
    more(this.L, { past }); // things that turn up elsewhere, one small thing that leads to another, somebody young who is not at home, somebody from a far land (lives/more.js)
    const o = hut() ?? { x: set.places[TOWN].at[0] + 260, z: set.places[TOWN].at[1] };
    this.L.healer.begin([Math.round(o.x), Math.round(o.z)]); // somebody may go and live in the wood, and make medicine (lives/healer.js)
    if (this.g.outcasts) this.L.law.site = (from, n) => this.g.outcasts.glade(from, n);
    this.L.law.begin(['Hartholm', 'Meridian']); // those who will not stop are sent away (lives/law.js)
    // Where they are buried, and the church of Birchholt (lives/graves.js). Without a map there is still a place for it.
    const yard = id => churchyards().find(c => c.of === id) ?? { x: set.places[id].at[0] + 75, z: set.places[id].at[1] }, // prettier-ignore
      spot = id => [Math.round(yard(id).x), Math.round(yard(id).z)];
    this.L.graves.begin({ town: spot(TOWN), village: spot(FARM) });
    this.names = new Names(this.L); // listens for the nicknames they give each other, and changes nothing (legends/names.js)
    this.kept = null;
    this.L.past = h => this.past(h);
    this.said = new Said(this.L);
  }
  // Those who go with the traveller and could get up and walk now, by their number in base/world.js.
  follows() {
    const { L, b } = this;
    if (!L.rest.you) return [];
    const l = L.company.with(L.you),
      small = l.flatMap(p => b.members(L.home(p)).filter(q => L.age(q) < 7 && !l.includes(q))); // who is carried or led by the hand
    return [...new Set([...l, ...small])].filter(p => !b.get(p).ill && b.place(p)).map(p => FIRST + +p.slice(1)); // prettier-ignore
  }
  // Under which name one of base/world.js is in the book of what happened to people, and the other way round.
  mind(id) {
    return id >= FIRST ? 'p' + (id - FIRST) : id;
  }
  number(p) {
    return FIRST + +p.slice(1);
  }
  // The place in the book for one of base/world.js.
  at(place) {
    return this.L && { [TOWN]: this.L.at.town, [FARM]: this.L.at.village }[place];
  }
  // Before the door of a household, as somebody stands who looks at it: { x, z, yaw }; before the place itself while nobody is near enough for its
  // houses to stand.
  door(h) {
    const { L, b } = this,
      s = b.place(h),
      id = s === L.at.town ? TOWN : FARM,
      v = this.g.woods.villages?.find(o => o.id === id),
      i = L.rest.house?.[s]?.[h],
      m = i !== undefined && v?.plots[i % standing(v)];
    if (!m) return { ...this.#stands(L.head(h)), yaw: 0, rough: true };
    const d = m.d / 2 + 1.6;
    return { x: v.x + m.x - Math.sin(m.yaw) * d, z: v.z + m.z - Math.cos(m.yaw) * d, yaw: m.yaw };
  }
  // The doors of the houses that have rats, for whoever draws them (js/wilds.js): a cat that has come has something to run after.
  rats() {
    const { L } = this;
    if (!L?.pests?.r || !this.world) return [];
    return Object.keys(L.pests.r.at).filter(h => L.pests.of(h)?.kind === 'rats' && this.b.is(h)).map(h => ({ id: h, ...this.door(h) })).filter(d => !d.rough); // prettier-ignore
  }
  // Which of the two places somebody at x, z is at, by its number in the book, or null.
  within(x, z, far = 120) {
    if (!this.L) return null;
    const { set } = shire(-1, 1),
      k = [TOWN, FARM].find(p => Math.hypot(set.places[p].at[0] - x, set.places[p].at[1] - z) < far);
    return k ? this.at(k) : null;
  }
  // The record of the two places, begun or taken up again if nobody has looked yet.
  get book() {
    if (!this.L) this.#begin();
    return this.L;
  }
  get today() {
    return Math.floor(this.g.living?.day ?? this.g.date()) - this.from;
  }
  get ready() {
    return !!this.L && this.b.day >= this.today;
  }
  // And the forest has been told who lives there.
  get told() {
    return this.ready && this.done === this.b.day && this.world === this.realms.world(KEY);
  }
  // The years behind them when the traveller comes: nothing of that is news, and no cart of today's brings them anything then.
  #before() {
    return this.b.day + this.from < this.born;
  }
  // Lives the days that have gone by; no longer than ms at a time, if that is given.
  #catch(ms = Infinity) {
    if (!this.L) this.#begin();
    const end = performance.now() + ms;
    if (this.owes) this.#tells();
    while (this.b.day < this.today && performance.now() < end) {
      this.#sits();
      this.L.step();
      this.#housed();
      this.#tells();
      this.names.look();
      for (const e of this.#went()) this.#gone(e);
      this.#late();
      this.#news();
    }
    if (this.b.day >= this.today && this.g.date() % 1 >= FROM - 0.002) this.#sits();
    return this.b.day >= this.today;
  }
  // On a feast day everybody goes to the tables when it is time, and only then it is settled how full they are.
  sits(day) {
    if (this.L && this.b.day === this.today && day % 1 >= FROM - 0.002) this.#sits();
  }
  #sits() {
    const n = this.b.w.events.length;
    if (this.L.feasts.sits()) this.#news(n);
  }
  // Somebody wants to know something. In the middle of an hour of the whole world (base/clock.js) the villages stand as they did: their day has its own turn in it, or it
  // would come before the roads or after them by who happened to ask, and a game that was read back would go another way.
  #asked() {
    if (!this.L || !this.g.living?.running) this.#catch();
  }
  // Whoever has gone on today from the wood round here to somewhere else (lives/law.js), or left by themselves, is on the road, and may turn up in another place.
  #went() {
    const l = this.b.w.events,
      k = l.findLastIndex(e => e.day < this.b.day);
    return l.slice(k + 1).filter(e => e.kind === 'wandered' || (e.kind === 'wentoff' && /^(a (trade|master)|nowelcome|the road|their lord)$/.test(e.what))); // prettier-ignore
  }
  #from(e) {
    return 'wood:' + (e.place === this.L.at.village ? FARM : TOWN);
  }
  #gone(e) {
    // prettier-ignore
    const { trade } = this.g.roads ?? {},
      p = e?.by;
    if (!p || !trade?.residents || this.#before()) return; // long ago, and nobody knows
    this.#known();
    const x = this.b.get(p),
      t = this.L.temper(p);
    for (const [k, n] of Object.entries(this.L.learning.s?.knows[p] ?? {})) trade.lives.learns(p, k, n); // what they have learned they take along
    trade.residents.leaves({ from: this.#from(e), why: e.what ?? 'banished', coin: e.kind === 'wentoff' ? e.n : 0, folk: [{ name: x.name, sex: x.sex, age: this.L.age(p), kind: t.kind, bold: t.bold, hues: this.L.hues(p), mind: p, ...(this.L.afar.of(p) && { afar: structuredClone(this.L.afar.of(p)) }) }] }); // prettier-ignore
  }
  // Once a day, whoever is near or not: the carts and the villages tell each other, always as things stand in the morning.
  #tells() {
    const { trade } = this.g.roads ?? {},
      day = this.b.day + this.from;
    this.owes = false;
    if (!trade || this.#before()) return;
    if (trade.running) return void (this.owes = true); // it was the trade that asked: as soon as it is done
    trade.advance(day);
    for (const [place, s] of [[TOWN, this.L.at.town], [FARM, this.L.at.village]]) this.#told(place, this.b.members(s)); // prettier-ignore
    this.#lords(trade);
  }
  // Whose the land of the two places is, as it stands in the city this morning (base/bound.js); and what the steward has fetched goes there (lives/lords.js).
  #lords(trade) {
    const { L } = this,
      sent = L.lords.taken();
    for (const [place, s] of [
      [TOWN, L.at.town],
      [FARM, L.at.village],
    ]) {
      const node = 'wood:' + place,
        court = trade.court?.(trade.s.nodes[node]?.side),
        B = court?.bound,
        o = B?.farm(node);
      L.lords.set(s, o ? { house: o.id, name: o.name, word: B.s.word, faith: B.s.faith ?? 0.2, law: !!B.s.law, care: B.s.care, wants: Math.round(100 * B.wants) / 100, hue: hue(o.id), old: B.always(node) } : null); // prettier-ignore
      for (const id in sent) {
        const h = court?.c.houses[id],
          { coin, grain } = sent[id];
        if (!h && s !== L.at.village) continue; // perhaps the other place has another ruler
        delete sent[id];
        if (!h) trade.purses.put(node, coin);
        else {
          h.coin += coin;
          h.grain = Math.max(0, h.grain + grain * RATION);
        }
      }
    }
  }
  // What the carters take along from here.
  #news(from = 0) {
    const { b, L } = this,
      { trade } = this.g.roads ?? {};
    if (!trade || this.#before()) return;
    for (let i = b.w.events.length; i-- > from && b.w.events[i].day >= b.day - 1;) {
      const e = b.w.events[i],
        node = this.#from(e);
      if (e.day === b.day && e.by !== L.rest.you && e.to !== L.rest.you) ofVillage(trade, node, e, id => id && b.get(id).name, id => id); // prettier-ignore
    }
  }
  // The traveller has not brought back what they borrowed.
  #late() {
    const { L, b } = this;
    for (const d of b.w.debts)
      if (d.end === null && L.rest.you && now(d.owes) === L.rest.you && b.day - d.day === 48) {
        const h = now(d.owed);
        if (h && b.members(h).length) L.did('defaulted', L.head(h), { what: 'coin', n: d.n - d.paid, seen: 0 }); // prettier-ignore
      }
  }
  tend() {
    this.lives(BUDGET);
  }
  // Up to today, and tells the forest of it. True when they have caught up. The clock of the whole world asks every midnight (living.js).
  lives(ms) {
    const world = this.realms.world(KEY);
    if (world && world !== this.world) this.#meet(world);
    if (!world) this.world = null;
    const caught = this.#catch(ms);
    if (caught && world && this.realms.awake(KEY) && this.done !== this.b.day) this.#bodies();
    return caught;
  }
  // Somebody is near enough for the forest there to be awake.
  #meet(world) {
    this.world = world;
    this.done = -1;
    keeps(world);
    const mine =
      f =>
      (p, ...a) =>
        p.id >= FIRST && this.L ? f('p' + (p.id - FIRST), ...a) : null;
    const others = world.talk; // the other towns of that square (countryfolk.js)
    world.talk = (o, n) => (o.p.id >= FIRST ? mine(id => this.#line(id, n))(o.p) : others?.(o, n));
    world.abouts = (p, day) => mine(id => this.#abouts(id, day, p))(p);
    world.onStruck = mine(id => this.b.is(id) && this.L.did('struck', id, { seen: 0.6 }));
    world.onDie = mine((id, of, by, e) => {
      if (!this.b.is(id)) return;
      const why = by === 'you' ? this.L.did('killed', id, { w: 3, seen: 0.9 }) : of === 'violence' ? this.#setUpon(id, e) : null; // prettier-ignore
      this.L.die(id, HOW[of] ?? of, why ? [why] : []);
    });
  }
  // One of them has fallen out there, against somebody. Who it was is written down here as it was; who knows of it is another matter: those of the village who were
  // there and come home (#tidings). Where nobody does, their people have the wounds to go by and nothing else. Returns what happened, or null.
  #setUpon(id, e) {
    const { world, b, L } = this,
      f = world.event(world.event(e)?.why[0]),
      me = FIRST + +id.slice(1);
    // on the road, or at home when others came for what the place has (`lines`)
    const sides = f?.sides ?? f?.lines;
    if (!sides) return null;
    const ours = sides[0].includes(me) ? 0 : 1,
      of = l => l.map(i => world.s.people[i]).filter(Boolean),
      foes = of(sides[1 - ours]),
      // the boldest of them who still stood, and the same one for all who fell that day
      foe = foes.sort((x, y) => !!x.dead - !!y.dead || y.bold - x.bold || x.id - y.id)[0],
      mates = sides[ours].filter(i => i >= FIRST && i !== me).map(i => 'p' + (i - FIRST)).filter(p => b.w.people.some(o => o.id === p) && b.is(p)), // prettier-ignore
      people = f.folk === foe?.folk || ours === 1 ? f.folk : f.against,
      why = b.tell('setupon', { to: id, who: mates, what: f.kind === 'robbed' ? 'robbed' : f.sides ? 'fight' : f.kind === 'raid' ? 'raid' : 'war', place: b.place(id), w: 3, more: { foe: foe?.id ?? null, name: foe?.name ?? null, of: world.def(people)?.name ?? null, began: ours === 0 } }); // prettier-ignore
    const near = [...new Set([...b.members(L.home(id) ?? ''), L.kin.wed(id), ...L.kin.children(id), ...L.kin.parents(id)])].filter(p => p && p !== id && b.is(p)), // prettier-ignore
      saw = mates.length || f.sides || !ours ? mates : near.slice(); // at home their own people see it
    if (saw.length) (L.rest.tidings ??= []).push({ e: why, mates: saw, near });
    return why;
  }
  // Whoever was there and is home again tells it in the house of the dead, and then it goes round like everything else.
  #tidings() {
    const { L, b, world } = this,
      l = L.rest.tidings;
    if (!l?.length || !world) return;
    L.rest.tidings = l.filter(t => {
      const mates = t.mates.filter(p => b.is(p)),
        back = mates.filter(p => !world.s.people[FIRST + +p.slice(1)]?.away);
      for (const p of back) L.hear(p, t.e);
      if (!back.length) return (t.mates = mates).length; // all of them gone: nobody will ever know
      for (const p of t.near) if (b.is(p) && b.place(p) === b.place(back[0])) L.hear(p, t.e, { how: 'told', from: back[0], sure: 0.95 }); // prettier-ignore
      t.mates = mates.filter(p => !back.includes(p));
      return t.mates.length;
    });
  }
  // Whoever asks base/memory.js about one of them is told from their own book.
  #known() {
    const { L, b } = this,
      all = this.g.roads?.trade?.lives;
    if (!all) return;
    L.marked.also = p => all.own(p).filter(m => m.day <= b.day + this.from + 1).map(m => ({ ...m, day: m.day - this.from })); // prettier-ignore
    all.elsewhere = id => {
      if (!/^p\d+$/.test(id) || !b.w.people.some(o => o.id === id)) return null;
      const l = L.marked.life(id, false),
        moments = l.moments.map(m => ({ ...m, day: m.day + this.from })),
        spells = l.spells.map(s => ({ ...s, from: s.from + this.from, until: s.until === undefined ? undefined : s.until + this.from })); // prettier-ignore
      return { ...l, moments, spells };
    };
  }
  // Tells the forest who lives in the two places today.
  #bodies() {
    const { L, b, world } = this,
      { at, rest } = L;
    this.done = b.day;
    this.g.edge?.customs?.anew(); // what they are at today is known now
    this.#tidings();
    this.#known();
    if (!rest.house) this.#housed(true);
    for (const [place, s] of [
      [TOWN, at.town],
      [FARM, at.village],
    ]) {
      const homes = b.members(s),
        housed = homes.filter(h => !L.poor.is(h)),
        house = rest.house[s];
      const q = world.s.places[place];
      world.tended(
        place,
        homes
          .flatMap(h => b.members(h))
          .filter(p => p !== rest.you)
          .map(p => this.#body(p, house)), // whoever is played walks about by themselves
      );
      q.graves = 0; // their dead have names, and lie in the churchyard: churchyard.js
      q.houses = Math.min(PLOTS, Math.max(q.houses, housed.length));
      q.stock.grain = Math.max(60, homes.reduce((n, h) => n + L.meals(h), 0)); // prettier-ignore
      for (const g of ['timber', 'tools', 'cures']) q.stock[g] = Math.max(q.stock[g], 25);
    }
    this.#visits();
  }
  // Every day, whoever is near or not: which household lives in which house, what the houses remember, and who has ale.
  #housed(now) {
    const { L, b } = this,
      { at, rest } = L;
    if (!now && this.#before()) return;
    for (const [place, s] of [
      [TOWN, at.town],
      [FARM, at.village],
    ]) {
      const housed = b.members(s).filter(h => !L.poor.is(h)),
        house = ((rest.house ??= {})[s] ??= {});
      for (const h in house) if (!housed.includes(h)) delete house[h];
      for (const h of housed) {
        const taken = Object.values(house);
        house[h] ??= [...Array(99).keys()].find(i => !taken.includes(i));
      }
      this.#dwells(s, housed, house);
      this.#brews(place, s, housed);
    }
  }
  // Whose turn it is to brew (customs/brewing.js, which shows it before their door where there is room), until that ale is gone; and what they have of it.
  #brews(place, s, housed) {
    const { L, b } = this,
      [x, z] = shire(-1, 1).set.places[place].at,
      K = Math.round(Math.abs(x) * 3 + Math.abs(z)),
      { no, k } = turn(K, b.day + this.from),
      all = (L.rest.brews ??= {}),
      l = housed.filter(h => b.members(h).some(p => L.age(p) >= 16));
    if (all[s]?.no !== no) all[s] = { no, h: l.length ? l[(no + K) % l.length] : null };
    for (const h of housed) {
      const { holds } = b.get(h),
        n = h === all[s].h ? cups(k) : 0;
      if (n) holds.ale = n;
      else delete holds.ale;
    }
  }
  // The number of the house that has that brewing, for those who draw it; undefined in other places.
  brewer(place, no) {
    const s = this.at(place),
      o = s && this.L.rest.brews?.[s];
    return o?.no === no ? this.L.rest.house[s][o.h] : undefined;
  }
  // What the houses there remember (base/dwelt.js), by the number of the house: rest.dwelt.
  #dwells(s, housed, house) {
    const { L, b } = this,
      { rest } = L,
      book = ((rest.dwelt ??= {})[s] ??= {}),
      by = Object.fromEntries(housed.map(h => [house[h], h]));
    for (const e of b.w.events.slice(-300)) {
      const h = e.kind === 'died' && e.day > (rest.dwelt.day ?? 0) && b.get(e.to).homes.at(-1)?.who,
        i = h && Object.keys(book).find(i => book[i].now?.id === h);
      if (i) marked(book, i, e.what, e.day, b.get(e.to).name);
    }
    for (const i of new Set([...Object.keys(book), ...Object.keys(by)])) {
      const h = by[i],
        was = book[i]?.now?.id,
        why = was && was !== h ? (b.is(was) && b.members(was).length ? 'went away' : 'died') : null;
      dwells(book, i, h && { id: h, name: b.get(L.head(h) ?? b.members(h)[0])?.name, trade: b.get(h).trade, kids: b.members(h).filter(p => L.age(p) < 14).length }, b.day, why); // prettier-ignore
    }
    if (s === L.at.village) rest.dwelt.day = b.day;
  }
  // What the house of somebody there remembers, or null.
  past(h) {
    const { L, b } = this,
      s = b.place(h),
      i = L.rest.house?.[s]?.[h];
    return i === undefined || !L.rest.dwelt?.[s] ? null : past(L.rest.dwelt[s], i, b.day);
  }
  // How many they are, and how many of them go hungry, for the book the roads keep of the same two places (base/trade.js).
  // And one store: what can be spared here is what the carts find there, and what they take or bring is gone or eaten here (lives/larder.js).
  #told(place, homes) {
    const { L, b } = this,
      { trade } = this.g.roads ?? {},
      N = trade?.s.nodes['wood:' + place],
      people = h => b.members(h).length,
      all = homes.reduce((n, h) => n + people(h), 0);
    if (!N) return;
    N.folk = all;
    N.hunger =
      homes.reduce((n, h) => n + ((L.rest.hungry[h] ?? 0) > 3 ? people(h) : 0), 0) / Math.max(1, all);
    const s = place === TOWN ? L.at.town : L.at.village;
    const came = trade.stores('wood:' + place, L.larder.lies(s)),
      n = Math.round(this.fed ? (this.fed.get(b.day)?.[+(place !== TOWN)] ?? 0) : came);
    // how many of them lie ill, for the roads (base/sickness.js); and somebody has it from a cart that came yesterday
    const l = homes.flatMap(h => b.members(h)),
      ail = ((trade.s.sick ??= {})['wood:' + place] ??= { n: 0, had: 0, day: b.day + this.from });
    if (ail.brought) {
      const well = l.filter(p => !b.get(p).ill && p !== L.rest.you);
      if (well.length) L.falls(well[Math.floor(hash(b.day, well.length, 2621) * well.length)]);
      delete ail.brought;
    }
    ail.n = l.length ? l.filter(p => b.get(p).ill).length / l.length : 0;
    this.onCart?.(b.day, place === TOWN, n);
    L.larder.moved(s, n);
    if (place === TOWN) this.#purse(trade, 'wood:' + place);
  }
  // What the households sold outside and spent outside since yesterday, out of the purse of the town and into it (base/purses.js). In their own book
  // the town has a till of its own, which stays as it is.
  #purse(trade, node) {
    const { L, b } = this,
      { holds } = b.get(L.at.town),
      till = (L.rest.till ??= holds.coin ?? 0),
      more = Math.round((holds.coin ?? 0) - till);
    if (!more) return;
    const n = Math.max(more, -Math.floor(trade.purses.of(node)));
    if (n > 0) trade.purses.put(node, n);
    else trade.purses.take(node, -n);
    holds.coin -= n;
    L.rest.coin -= n;
  }
  #body(p, house) {
    const { L, b, world } = this,
      r = b.get(p),
      t = L.temper(p),
      id = x => FIRST + +x.slice(1),
      was = world.s.people[id(p)],
      wed = now(r.wed),
      o = {
        id: id(p),
        name: r.name,
        born: r.born + this.from,
        sex: r.sex,
        grows: L.grows(p),
        hues: L.hues(p),
        thin: L.rest.thin?.[p]?.thin,
        rank:
          L.job(p)?.what === 'leader'
            ? undefined
            : Math.round(8 * (0.12 + 0.6 * (1 - Math.exp(-L.wealth(L.home(p)) / 160)))) / 8, // what their house has shows in what they wear
        job: this.#job(p),
        bold: t.bold,
        kind: t.kind,
        greed: t.greedy,
        partner: wed && wed !== L.rest.you ? id(wed) : null,
        parents: L.kin.parents(p).map(id),
        house: house[L.home(p)],
        bound: L.lords.bound(p) ? L.lords.of(p).hue : undefined, // whose they are, by the arms
        dye: L.job(p) ? undefined : L.poor.is(p) ? [5, 8, 1][id(p) % 3] : (house[L.home(p)] * 5 + 3) % 16, // a household wears one colour; whoever has a post, that of the place
        hood: +(id(p) % 4 === 0),
        ill: !!r.ill,
        brought: L.afar.wears(p) ?? undefined, // how they dress where somebody of theirs came from (lives/afar.js)
      };
    if (r.ill) o.health = Math.min(was?.health ?? 1, 0.5);
    else if (was?.ill) o.health = 1;
    return o;
  }
  #job(p) {
    const { L, b } = this,
      post = L.job(p)?.what;
    if (L.age(p) < 13) return 'child';
    if (post) return post === 'leader' ? 'leader' : 'guard';
    const { trade } = b.get(L.home(p));
    return trade === 'merchant' && L.head(L.home(p)) !== p ? 'idle' : (JOB[trade] ?? 'idle');
  }
  // Every eighth day somebody goes from door to door for the lord, and at noon those who are the lord's stand before that door and wait for what there is.
  #dues(p, t) {
    const { L, b } = this,
      place = b.place(p),
      s = L.lords.steward(place);
    if (!s) return null;
    if (p === s) {
      const l = b.day % DUES ? [] : L.lords.houses(place).filter(h => h !== L.home(s));
      if (!l.length || t < 0.06 || t > 0.56 || (t > NOON[0] && t < NOON[1])) return null;
      const h = l[Math.floor(((t - 0.06) / 0.5) * l.length)];
      return { doing: 'at the door', to: L.rest.house?.[place]?.[h] ?? 0 };
    }
    if (!L.lords.bound(p) || L.age(p) < 6) return null;
    // what they do together (base/bonds.js): breadfolk stand at noon until the first piece lies on the step, the bound stand together in the evening for the knot
    const dusk = way(L.lords.of(p).word).rite === 'knot' && t > DUSK[0] && t < DUSK[1],
      still = dusk || (way(L.lords.of(p).word).rite === 'step' && t < NOON[0] + 0.03);
    if (!dusk && (t < NOON[0] || t > NOON[1])) return null;
    const { x, z, yaw, rough } = this.door(L.home(s));
    return rough ? null : { doing: 'gathering', round: [x - 2.2 * Math.sin(yaw), z - 2.2 * Math.cos(yaw)], side: (+p.slice(1) * 0.618) % 1, wide: 1.6 + 1.5 * ((+p.slice(1) * 0.37) % 1), ...(still && { act: 'bowed' }) }; // prettier-ignore
  }
  // Who goes to see whom today, and when: two people at one door, for whoever is looking.
  #visits() {
    const { L, b } = this;
    this.calls = new Map();
    for (const { who, to } of L.trips) {
      if (to?.[0] !== 'h' || this.calls.has(who) || !b.is(to) || !b.is(who)) continue;
      const h = L.home(who),
        host = b.members(to).length && L.head(to);
      if (!host || !h || h === to || b.place(to) !== b.place(h) || this.calls.has(host)) continue;
      const at = 0.35 + 0.17 * ((+who.slice(1) * 0.618) % 1),
        house = L.rest.house[b.place(to)]?.[to];
      if (house === undefined) continue; // on the road, or out in the wood
      for (const x of [who, host]) this.calls.set(x, { at, house, side: x === who ? 1 : -1 });
    }
  }
  #abouts(p, day, body) {
    const { L, b } = this,
      t = day - Math.floor(day),
      afoot = this.g.roads?.trade?.jobs?.afoot?.(); // who of them is on an errand, which base/trade.js keeps
    if (afoot && (afoot.has?.(p) ?? afoot.includes(p))) return { doing: 'travelling' };
    if (this.g.healing?.away(p, t)) return { doing: 'travelling' }; // has gone to fetch the healer
    if (!b.is(p) || b.get(p).ill || L.marked.low(p)) return null;
    const yard = this.g.churchyard?.abouts(p, t); // at a grave, or in the church
    if (yard) return yard;
    const feast = this.g.feastday?.abouts(p, t); // four days a year, and the days before
    if (feast) return feast;
    const r = L.faith.rites().find(x => x.who.includes(p)); // those who do something together today, where they live
    if (r) {
      const [from, to] = { dawn: [0, 0.045], dusk: [0.6, 0.66] }[r.when] ?? [0.68, 0.74];
      if (t >= from && t < to)
        return { doing: 'gathering', to: r.id, round: r.at, side: r.who.indexOf(p) / r.who.length };
    }
    const art = t < 0.055 && L.afar.practice(p); // what somebody from a far land teaches them, before work (lives/afar.js)
    if (art) return { doing: 'gathering', to: +art.by.slice(1), side: art.side, wide: art.by === p ? 0.1 : 3.2, act: PRACTICE[art.way], ...(art.way === 'staff' && { gear: GEAR.spear }) }; // prettier-ignore
    const j = this.g.law?.crowd(p, t); // somebody stands in front of everybody
    if (j) return j;
    const due = L.lords.of(p) && this.#dues(p, t); // the day on which the steward goes round
    if (due) return due;
    const c = this.calls?.get(p);
    if (c && t > c.at && t < c.at + 0.075) return { doing: 'visiting', to: c.house, side: c.side };
    // Those who have nothing go from door to door, and sleep where there is a fire.
    if (L.poor.is(p)) {
      const n = Object.keys(L.rest.house?.[b.place(p)] ?? {}).length;
      return t < 0.06 || t > 0.56 || !n ? { doing: 'by the fire' } : { doing: 'at the door', to: (+p.slice(1) + Math.floor(t * 12) * 3) % n }; // prettier-ignore
    }
    if (t < 0.05 || t > 0.58 || (t > 0.29 && t < 0.34) || L.age(p) < 13 || L.job(p)) return null;
    const h = L.home(p),
      { trade } = b.get(h);
    // at their craft, but for what has to be done in the house between two pieces of work (customs/household.js)
    return ['weaver', 'baker', 'smith', 'miller', 'innkeeper'].includes(trade) && !this.world?.custom?.(body, day)?.task // prettier-ignore
      ? {
          doing: 'at the door',
          to: L.rest.house?.[b.place(h)]?.[h] ?? 0,
          says: says({
            task: 'attrade',
            why: season(day).name === 'summer' && +p.slice(1) % 3 === 0 ? 'harvest' : trade,
          }),
        }
      : null;
  }

  // ---------------------------------------------------------------- talking
  #line(p, n) {
    if (!this.ready || !this.b.is(p)) return null;
    if (this.L.age(p) < 3) return ''; // they cannot talk yet
    // Nobody says the same twice on one day to somebody who walks past, nor what another has just said; and whoever has come with something of their own says that.
    if (this.g.life?.now?.callers?.now?.p === p) return '';
    if (this.passed?.day !== this.b.day) this.passed = { day: this.b.day, said: new Set() };
    const { said } = this.passed,
      bare = x => x.replace(/\b[Mm]y [\w-]+ (?=[A-Z])/g, '').slice(0, 60), // whoever it is to them, it is the same story
      sits = this.L.feasts.today(this.b.place(p)) && this.g.date() % 1 < 0.6, // it is still going on
      l = this.said.lines(p).filter(x => !said.has(bare(x)) && !(sits && / was kept in /.test(x))),
      text = l[n % l.length];
    if (text) said.add(bare(text));
    return text ?? '';
  }
  // Which of the families somebody seen out there belongs to, by their id in the book, or null.
  family(o) {
    if (!this.world || !this.ready || o.world !== this.world || o.p.id < FIRST) return null;
    const p = 'p' + (o.p.id - FIRST);
    return this.b.is(p) ? p : null;
  }
  // Somebody within reach to talk to, for the one button (game/taking.js).
  // For whoever is seen somewhere else than here.
  line(p, n) {
    return this.#line(p, n);
  }
  hands(st) {
    const out = [];
    if (!this.world || !this.ready) return out;
    for (const o of this.g.woods.people.list) {
      if (o.world !== this.world || o.p.id < FIRST || o.dead || o.fray || o.party) continue;
      const d = Math.hypot(o.x - st.x, o.z - st.z),
        p = 'p' + (o.p.id - FIRST);
      if (d < 2.4 && this.b.is(p)) out.push({ d, label: `Talk to ${o.p.name}`, stay: true, act: () => this.talk(p) }); // prettier-ignore
    }
    return out;
  }
  talk(p) {
    this.who_ = p;
    this.reply = null;
    this.g.shell.aside(this.leaf);
  }
  // Somebody can be paid for, by whoever has the coin.
  #frees(p, again) {
    const { L, g } = this,
      h = L.home(p),
      { bag } = g.st;
    if (!L.lords.bound(h)) return [];
    const n = L.lords.price(h),
      all = this.b.members(h).length > 1;
    if (bag.coin < n) return [{ text: `They could be paid for: ${n} coins${all ? ', for everybody in the house' : ''}.` }]; // prettier-ignore
    return [{ act: [`Pay for ${all ? 'the whole house' : 'them'} (${n} of your ${Math.floor(bag.coin)} coins)`, () => {
      if (L.lords.buys(h, L.you, n)) {
        bag.coin -= n;
        again(L.temper(p).bold > 0.5 ? 'You have bought us? … No. You have bought nobody. I see. Give me a moment.' : 'And whose are we now? … Nobody’s. I shall have to think what one does in the morning.'); // prettier-ignore
      } else this.leaf.start();
    }] }, ...(g.along?.offers(p) ?? []).map(([label, f]) => ({ act: [label, () => again(f())] }))]; // prettier-ignore
  }
  #page() {
    const { L, b, said, who_: p, g } = this,
      { st } = g,
      { you } = L,
      r = b.get(p),
      l = [],
      again = text => {
        this.reply = text;
        this.leaf.start();
      },
      post = L.job(p),
      learns = L.learning.of(p),
      trade = b.get(L.home(p)).trade,
      own = g.life?.now?.me,
      kin = own && b.is(own) && L.kin.of(own, p)?.word,
      come = g.life?.now?.comes?.(p, again); // they have come because they want something themselves (life/callers.js)
    l.push({
      text: this.reply ?? come?.says ?? said.hail(p),
      small: `${kin ? `Your ${kin}. ` : ''}${Math.floor(L.age(p))} years old. ${cap(post ? `${post.what === 'leader' ? 'speaks for' : post.what + ' at'} ${b.get(post.of).name}` : L.poor.is(p) ? (L.poor.orphan(p) ? 'a child who has nobody, and begs' : 'has no house and no work, and begs') : L.age(p) < 13 ? 'a child' : learns ? `is learning ${TRADE[learns.trade]} from ${b.get(L.learning.master(learns.at) ?? p).name}` : (WORK[trade] ?? 'works for hire'))}.${!this.reply && !come && L.afar.greets(p) ? ` ${cap(L.afar.greets(p))}.` : ''}`, // prettier-ignore
      mark: L.feel(p, you),
    });
    if (come) return [...l, ...come.rows];
    // What can be done at once stands together; a part with a name of its own comes after it (base/parley.js).
    const later = [],
      add = (lines = []) => {
        const n = lines.findIndex(x => x.head);
        l.push(...(n < 0 ? lines : lines.slice(0, n)));
        if (n >= 0) later.push(...lines.slice(n));
      };
    const law = g.law?.talks(p, again);
    if (law) l.push(...law.lines.filter(x => x.act || !this.reply));
    if (law?.only) return l;
    if (!this.reply) add(g.feastday?.lines(p, again));
    if (L.age(p) >= 12) add(g.outcasts?.lines(p, again));
    const heals = p === L.healer.id && g.healing;
    if (heals && L.feel(p, you) > -0.45) add(heals.page(again));
    else add(g.healing?.offers(p, again));
    add(g.fields?.offers(trade, again));
    add(g.wants?.lines(r.name));
    const ours = g.life?.now?.lines?.(p, again) ?? [], // what there is between the two of them, if one is of this place oneself
      named = ours.findIndex(x => x.head);
    l.push(...(named < 0 ? ours : ours.slice(0, named)));
    add(g.creed?.beside(p, again));
    if (named >= 0) l.push(...ours.slice(named).map(x => (x.head ? { ...x, open: true } : x)));
    l.push(...later);
    const goods = [];
    if (st.bag.food >= 1)
      goods.push({ act: [`Give something to eat (you have ${Math.floor(st.bag.food)})`, () => {
        st.bag.food--;
        const short = L.lasts(L.home(p)) < 3;
        L.give(p, 'bread', 4, you);
        again(L.poor.is(p) ? L.company.of(p) === you ? 'You always have something for us.' : 'Bless you. There are days when nobody opens.' : L.age(p) < 14 ? 'For me? Thank you! I will tell them at home.' : short ? 'We had almost nothing left. I will not forget this.' : 'That is kind of you.');
      }] }); // prettier-ignore
    if (st.bag.coin >= 5)
      goods.push({ act: [`Give 5 coins (you have ${Math.floor(st.bag.coin)})`, () => {
        st.bag.coin -= 5;
        L.give(p, 'coin', 5, you);
        again(L.temper(p).greedy > 0.6 ? 'Now you are somebody I like to see.' : 'For me? Then thank you.');
      }] }); // prettier-ignore
    for (const o of this.stock.wares(L.home(p)))
      if (st.bag.coin >= o.price && L.feel(p, you) > -0.3)
        goods.push({ act: [`Buy ${o.words} for ${o.price} ${o.price > 1 ? 'coins' : 'coin'} (you have ${Math.floor(st.bag.coin)})`, () => {
          if (!L.sell(p, o.what, o.n, o.price)) return this.leaf.start();
          st.bag.coin -= o.price;
          st.bag.food += o.food;
          again(o.what === 'eggs' ? 'Laid this morning. Mind how you carry them.' : 'Eat it soon, or it will not be as good.');
        }] }); // prettier-ignore
    const due = L.owed(p).reduce((n, d) => n + d.n - d.paid, 0);
    if (due && st.bag.coin >= 1)
      goods.push({ act: [`Pay back what you owe (${due} coins)`, () => {
        st.bag.coin -= L.repay(p, Math.floor(st.bag.coin));
        again(L.owed(p).length ? 'That is part of it.' : 'Then we are even. Good.');
      }] }); // prettier-ignore
    if (goods.length) l.push({ head: 'Give and buy' }, ...goods);
    if (L.age(p) < 12) {
      l.push({ head: 'Family' }, { text: said.family(p) }, ...said.mice(p).map(text => ({ text })));
      return l;
    }
    const f = L.feel(p, you);
    l.push({ head: 'Family' }, { text: f < -0.45 ? 'That is none of your business.' : said.family(p) });
    if (f < -0.45) return l;
    const far = L.afar.lines(p);
    if (far.length) l.push({ head: 'From far away' }, ...far);
    const wants = r.wants
      .map(w => said.want(p, w))
      .filter(Boolean)
      .slice(0, 2);
    const heavy = said.heavy(p);
    if (heavy.length) l.push({ head: 'What stays with them' }, ...heavy.map(text => ({ text })));
    wants.unshift(...said.mice(p));
    if (wants.length) l.push({ head: 'On their mind' }, ...wants.map(text => ({ text })));
    const work = said.learns(p);
    if (work.length) l.push({ head: 'About the work' }, ...work.map(text => ({ text })));
    const weight = said.weight(p);
    if (weight) l.push({ head: 'Who owes whom' }, { text: weight });
    const lord = said.lord(p);
    if (lord) l.push({ head: 'Whose land it is' }, { text: lord }, ...this.#frees(p, again));
    const healer = said.healer(p);
    if (healer) l.push({ head: 'About the healer' }, healer);
    const others = said.others(p);
    if (others.length)
      l.push({ head: 'About the others' }, ...others.map(({ text, small }) => ({ text, small })));
    const creed = said.creed(p);
    if (creed.length)
      l.push({ head: 'What they believe' }, ...creed.map(({ text, small }) => ({ text, small })));
    l.push(...(g.creed?.lines(p, again) ?? []));
    const news = said.news(p);
    if (news.length)
      l.push(
        {
          head: 'What they have heard',
          asked: () => {
            // from now on one knows it too
            for (const { k } of news) {
              if (L.played) L.tellTo(p, k, you);
              if (!this.heard.includes(k.of)) this.heard.push(k.of);
            }
            this.heard = this.heard.filter(e => b.day - b.get(e).day < YEAR).slice(-40);
          },
        },
        ...news.map(({ text }) => ({ text })),
      );
    // What the traveller has been told elsewhere and this one does not know: said to the right person, it has consequences.
    const tell = (
      L.played
        ? L.known(you)
            .filter(k => b.day - k.day < 40)
            .map(k => k.of)
        : this.heard
    )
      .filter(e => !b.knows(p, e))
      .map(e => ({ e, v: L.hurt(p, b.get(e)) }))
      .filter(x => x.v > 0.3)
      .sort((x, y) => y.v - x.v)
      .slice(0, 3);
    if (tell.length) {
      l.push({ head: 'You could tell them' });
      for (const { e, v } of tell)
        l.push({ quiet: true, act: [`${cap(said.what(null, b.get(e)))}.`, () => {
          if (L.played) L.tellTo(you, b.knows(you, e), p);
          else L.say(p, e);
          L.shift(p, you, 0.04, null, 0.05);
          again(v > 0.6 ? 'Is that so? I did not know that. I will not forget it.' : 'Nobody told me that. I am glad you did.');
        }] }); // prettier-ignore
    }
    return l;
  }

  // ---------------------------------------------------------------- for the other parts of the game. All of these may be called at any time.
  // The first who fits: { trade, post, at (a node of base/trade.js), near ({ x, z }) }. { id, name, trade, post, home: { x, z } } or null.
  who({ trade, post, at, near } = {}) {
    this.#asked();
    const { L, b } = this,
      s = at && { ['wood:' + TOWN]: L.at.town, ['wood:' + FARM]: L.at.village }[at];
    if (at && !s) return null;
    const far = p => {
        const o = this.#stands(p);
        return near ? Math.hypot(o.x - near.x, o.z - near.z) : 0;
      },
      l = L.grown().filter(p => !L.apart(p) && (!s || b.place(p) === s) && (!trade || b.get(L.home(p)).trade === trade) && (!post || (L.job(p)?.what ?? '').startsWith(post)) && !b.get(p).ill); // prettier-ignore
    const p = l.sort((x, y) => far(x) - far(y) || +(L.head(L.home(y)) === y) - +(L.head(L.home(x)) === x) || L.age(y) - L.age(x))[0]; // prettier-ignore
    return p ? this.#card(p) : null;
  }
  #stands(p) {
    const [x, z] = this.b.get(this.b.place(p)).at;
    return { x, z };
  }
  #card(p) {
    const { L, b } = this;
    return { id: p, name: b.get(p).name, trade: b.get(L.home(p)).trade, post: L.job(p)?.what ?? null, home: this.#stands(p) }; // prettier-ignore
  }
  #is(id) {
    this.#asked();
    return this.b.w.people.some(p => p.id === id) && this.b.is(id) && this.L.home(id);
  }
  // Those of them who have gone to live in the wood for what they believe: { id, name, x, z, men: [{ i, n, from, why, since }], food, ways }. `ways` is what can
  // be seen and heard of it (base/rites.js). They are people of this record, and nobody else counts them.
  wild() {
    this.#asked();
    const { L, b } = this;
    if (!L) return [];
    return L.faith.groups.filter(g => g.more.wild).map(g => {
      const homes = b.members(g.more.camp),
        [x, z] = b.get(g.more.camp).at,
        since = b.get(g.more.camp).since + this.from;
      return { id: g.id, name: g.name, x, z, ways: g.more.ways, food: homes.reduce((n, h) => n + L.meals(h), 0), men: homes.flatMap(h => b.members(h)).map(p => ({ i: p, n: b.get(p).name, from: b.get(b.get(g.more.camp).from).name, why: 'belief', since })) }; // prettier-ignore
    }); // prettier-ignore
  }
  // Something the traveller did to one of them: 'gave', 'rescued', 'struck', 'broke' (a promise).
  tell(id, kind, { n = null, what = null } = {}) {
    if (this.#is(id)) this.L.did(kind, id, { n, what, seen: 0.3 });
  }
  // Coin the traveller borrows from one of them, and pays back. Says how much it came to: the purse in st.bag is for whoever asks to change.
  owe(id, what, n) {
    return this.#is(id) && what === 'coin' && this.L.feel(id, this.L.you) > -0.2 ? this.L.lend(id, n) : 0;
  }
  pay(id, what, n) {
    return this.#is(id) && what === 'coin' ? this.L.repay(id, n) : 0;
  }
  // The head of the richest house of one of the two places, now.
  richest(node) {
    this.#asked();
    const { L } = this,
      s = L && { ['wood:' + TOWN]: L.at.town, ['wood:' + FARM]: L.at.village }[node];
    const h = s && L.sway.houses(s).sort((x, y) => L.wealth(y) - L.wealth(x) || x.slice(1) - y.slice(1))[0];
    return h ? { ...this.#card(L.head(h)), wealth: L.wealth(h) } : null;
  }
  // Keys that somebody has lost and nobody has found yet, or that the traveller has: { id, who, name, house, since, held, door: { x, z } }.
  keys() {
    this.#asked();
    const { L, b } = this;
    if (!L) return [];
    return L.tempt.keys
      .filter(k => (!k.by || k.by === L.rest.you) && b.is(k.of) && b.members(k.of).length)
      .map(k => {
        const p = L.head(k.of);
        return { id: k.id, who: p, name: b.get(p).name, house: k.of, since: k.day, held: !!k.by, door: this.#stands(p) }; // prettier-ignore
      });
  }
  #lost(key) {
    return this.keys().some(k => k.id === key) ? this.L.tempt.keys.find(k => k.id === key) : null;
  }
  // The traveller picks one up. False: somebody else was there first.
  found(key) {
    const k = this.#lost(key);
    if (k) k.by = this.L.you;
    return !!k;
  }
  // They bring it back. Says how much coin they are given: the purse is for whoever asks to change.
  returns(key) {
    const k = this.#lost(key);
    return k ? this.L.tempt.returns(k, this.L.you) : 0;
  }
  // Every wrong of the last days that is hidden from somebody, and all the ways to the truth: what lies there to be seen (trace), and who saw, heard
  // or guessed what, how sure they are, whom they take it for, and whether they would tell the traveller.
  secrets(days = 60) {
    this.#asked();
    const { L, b } = this;
    if (!L) return [];
    const name = x => (x ? (b.get(x).name ?? null) : null);
    return b.w.events
      .filter(
        e =>
          e.day > b.day - days &&
          e.by &&
          ['theft', 'tookback', 'squeezed', 'hushed', 'keptkey'].includes(e.kind),
      ) // prettier-ignore
      .map(e => ({
        ...{ id: e.id, kind: e.kind, by: e.by, name: name(e.by), to: e.to, what: e.what, n: e.n, day: e.day, trace: e.more?.trace ?? null }, // prettier-ignore
        because: e.more?.because ?? null,
        knows: L.people()
          .map(p => ({ p, k: b.knows(p, e.id) }))
          .filter(x => x.k)
          .map(({ p, k }) => {
            const { by } = L.believed(k);
            return { id: p, name: name(p), how: k.how, from: name(k.from), sure: k.sure, blames: by, right: by === e.by, tells: !L.silent(p, k, L.you) }; // prettier-ignore
          }),
      }));
  }
  // They take something out of a house. Says how much it came to. seen: whether somebody saw them do it; left out, it is chance.
  robs(house, { what = 'coin', n = 1, key = null, seen = null } = {}) {
    this.#asked();
    const { L, b } = this;
    if (!L || !L.rest.homes.includes(house) || !b.is(house) || !b.members(house).length) return 0;
    const k = key && this.#lost(key),
      e = L.takes(L.you, house, { what, n, why: k?.why ?? null, seen: seen === null ? 0.35 : +seen, more: k ? { key: true } : undefined }); // prettier-ignore
    if (k) L.tempt.keys.splice(L.tempt.keys.indexOf(k), 1);
    return e ? b.get(e).n : 0;
  }
  // Somebody who sets out from one of the two places, and why it matters to them that it goes well. Null for any other place.
  sets(node, why) {
    const at = { ['wood:' + TOWN]: 'town', ['wood:' + FARM]: 'village' }[node];
    if (!at) return null;
    this.#asked();
    const { L, b, said } = this,
      push = p => {
        const w = b.get(p).wants.find(x => ['food', 'pay', 'care', 'marry'].includes(x.what));
        return (w?.push ?? 0) + (b.get(L.home(p)).trade === 'merchant' ? 0.3 : 0) + 0.2 * L.temper(p).bold;
      },
      p = L.grown()
        .filter(q => b.place(q) === L.at[at] && L.age(q) > 17 && L.age(q) < 62 && !b.get(q).ill && !L.job(q))
        .sort((x, y) => push(y) - push(x) || x.slice(1) - y.slice(1))[0];
    if (!p) return null;
    const w = b
        .get(p)
        .wants.map(x => said.want(p, x))
        .filter(Boolean)[0],
      kin = b.members(L.home(p)).filter(q => q !== p && L.kin.of(p, q)).map(q => ({ id: q, name: b.get(q).name, word: L.kin.of(p, q).word })), // prettier-ignore
      t = L.temper(p);
    return { id: p, name: b.get(p).name, kin, bold: t.bold, honest: t.dutiful, because: w ?? null, why };
  }
  // The grown people of one of the two places, by the map's name for it, and what the map may know of them and do (residents.js).
  residents(node) {
    const at = { ['wood:' + TOWN]: 'town', ['wood:' + FARM]: 'village' }[node];
    if (!at) return null;
    this.#asked();
    const { L, b } = this;
    return L.grown().filter(p => b.place(p) === L.at[at] && L.age(p) > 15 && p !== L.rest.you);
  }
  // The same as residents(), as things stand, for whatever only wants to name one of them: nothing is worked out for it, and a village that has
  // not begun has nobody yet (null).
  known(node) {
    const at = { ['wood:' + TOWN]: 'town', ['wood:' + FARM]: 'village' }[node];
    if (!at || !this.L) return null;
    const { L, b } = this;
    return L.grown().filter(p => b.place(p) === L.at[at] && L.age(p) > 15 && p !== L.rest.you);
  }
  resident(id) {
    if (!this.#is(id) || !this.L.home(id)) return null;
    const { L, b } = this,
      h = L.home(id),
      node = { [L.at.town]: 'wood:' + TOWN, [L.at.village]: 'wood:' + FARM }[b.place(id)];
    return node ? { name: b.get(id).name, hues: L.hues(id), node, house: h, coin: L.has(h, 'coin'), bread: L.lasts(h), care: L.temper(id).kind, post: L.job(id)?.what ?? null } : null; // prettier-ignore
  }
  // Coin or bread into the house of somebody, or out of it.
  into(id, what, n) {
    const { L } = this,
      h = this.#is(id) && L.home(id);
    if (!h) return;
    n = Math.round(n);
    if (n > 0) L.brings(h, what, n);
    else if (n < 0 && L.has(h, what)) L.leaves(h, what, Math.min(-n, L.has(h, what)));
  }
  // Who somebody is, for wherever they go (base/residents.js). What they are to each other stands in the book here, and stays there.
  self(id) {
    const { L, b } = this;
    if (!L || !/^p\d+$/.test(id) || !b.w.people.some(o => o.id === id) || !b.is(id)) return null;
    const t = L.temper(id),
      kin = {},
      put = (l, is) => l.forEach(q => q && q !== id && b.is(q) && (kin[q] ??= is)),
      { father, mother } = b.get(id);
    put([L.kin.wed(id)], 'wed');
    put([father, mother], 'parent');
    put(L.kin.children(id), 'child');
    put(
      [father, mother].filter(Boolean).flatMap(q => L.kin.children(q)),
      'sibling',
    );
    return { age: L.age(id), sex: b.get(id).sex, kind: t.kind, bold: t.bold, hues: L.hues(id), kin, names: Object.fromEntries(Object.keys(kin).map(q => [q, b.get(q).name])) }; // prettier-ignore
  }
  // Somebody of theirs comes home, however long it was. Nobody else can: who lives here is this village's own business.
  takes(node, q) {
    const s = { ['wood:' + TOWN]: 'town', ['wood:' + FARM]: 'village' }[node];
    if (!s || !/^p\d+$/.test(q.was)) return null;
    this.#asked();
    if (!this.b.w.people.some(o => o.id === q.was)) return null;
    const e = this.L.comesHome(q.was, this.L.at[s], q.coin);
    this.done = -1;
    return e && q.was;
  }
  // Whose every thing is that has a name of its own here: a person, the head of a household, or the place.
  owned() {
    if (!this.b) return [];
    const { b, L } = this,
      gone = {}; // those who are out in the wild or under arms have another name there, and it is still theirs
    for (const [id, o] of Object.entries(this.g.roads.trade.lives.s.past ?? {}))
      if (!o.at && o.was) gone[o.was] = id;
    const mine = o => (o?.[0] === 'h' && b.is(o) && b.members(o).length ? L.head(o) : o),
      who = o => gone[mine(o)] ?? mine(o);
    return b.w.things.filter(t => t.end === null && now(t.own)).map(t => [t.id, who(now(t.own)), who(t.at && now(t.at)) ?? who(now(t.own))]); // prettier-ignore
  }
  // For whoever comes home (base/homeagain.js): what those there think of each other is in their own book.
  feels(p, q) {
    return this.#is(p) && this.#is(q) ? this.L.feel(p, q) - (this.L.kin.of(p, q)?.near ?? 0) : 0;
  }
  felt(what, p, q, v) {
    const { L, b } = this;
    if (!this.#is(p) || !this.#is(q)) return;
    const e = b.tell('homeword', { by: p, to: q, place: b.place(p), what, w: Math.abs(v) > 0.3 ? 2 : 1 });
    for (const o of L.people()) if (L.home(o) === L.home(p) || o === q) L.hear(o, e);
    L.shift(p, q, v, e, v / 2);
    this.done = -1;
  }
  work(id, past, again) {
    if (!this.#is(id)) return null;
    const o = this.L.learning.returns(id, again),
      name = p => p && this.b.get(p).name;
    this.done = -1;
    return o && { ...o, of: name(o.of) };
  }
  goes(id, why, how = null) {
    if (why === 'dead' && how) {
      if (this.#is(id)) this.L.die(id, how, []);
      this.done = -1;
      return;
    }
    if (why === 'dead') return this.back(id, { by: 'you', dead: true });
    const e =
      this.#is(id) && this.L.goesOff(id, ['wild', 'shame', 'afraid', 'levy'].includes(why) ? why : null);
    const left = e && this.b.get(e);
    if (left && !KEPT.has(why)) this.#gone(left);
    else if (left?.n) this.g.roads?.trade?.purses.put(this.#from(left), left.n); // there is nothing to buy out there: it goes on what one needs for it, and from there on the army feeds them
    this.done = -1;
  }
  // How it went for them. by: 'you' where it was the traveller's doing.
  back(id, { kind = 'back', n = null, what = null, by = null, dead = false } = {}) {
    if (!this.#is(id)) return;
    const { L } = this,
      e = by === 'you' ? [L.did(dead ? 'killed' : kind === 'back' ? 'rescued' : kind, id, { n, what, w: dead ? 3 : 2, seen: 0.3 })] : []; // prettier-ignore
    if (dead) L.die(id, 'violence', e);
    this.done = -1;
  }

  // ---------------------------------------------------------------- kept with the game
  save() {
    return this.L
      ? JSON.stringify({ from: this.from, heard: this.heard, world: terse(this.b.w) })
      : this.kept;
  }
  load(text) {
    this.clear();
    this.kept = text ?? null;
  }
}

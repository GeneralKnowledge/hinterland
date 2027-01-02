// The public houses of a city: the courthouse, the hall, the record house, the scribe’s and the post. They are houses of its rows like any other, chosen where the homes are
// chosen (lodgings.js), and those who work there are some of its thousand. What is judged, decided and written there for the people of the street is street/offices.js;
// letters and how they travel are base/mail.js. Here is where they stand, who is before them at what hour, and what whoever is playing can do there.
//   city.offices (PublicHouses): door(kind), front(kind): [x, z] in the city, spot(m, k, part, at) for city.js, says(m, n), rules(): what street/offices.js asks for
//   g.offices (Offices): what can be done there, and a letter one carries oneself. Kept in the ledger: st.book.mail = { carry: letter, found: [letters] }
import { hash } from 'base/random.js';
import { GEAR } from 'base/crowd.js';
import { DESKS } from './desks.js';
import { HALL, PAID } from './street/offices.js';
import { OVER } from './wordof.js';

const { hypot, min, max, floor, sin, cos, PI } = Math,
  COURT = 6, // the day of the week on which the judge hears people (street/thefts.js)
  RATION = 0.11, // what one loaf is of what lies in a city's store (base/trade.js)
  DAY = [0.02, 0.6],
  SCRIPT = 1, // coin, for a letter
  BRINGS = 2,
  cap = s => s[0].toUpperCase() + s.slice(1),
  many = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`,
  list = l => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
const OF = { records: 772, scribe: 773, court: 774, hall: 776, post: 777 },
  TITLE = { court: 'The courthouse', hall: 'The hall', records: 'The record house', scribe: 'The scribe’s', post: 'The post' }, // prettier-ignore
  // what is to be decided in the hall
  MATTER = { rent: 'that nobody is put out over the rent for three weeks', gutter: 'that every door pays two pence, and the gutter is raked', watch: 'that every door pays a penny, and more guards go round at night', bread: 'that the city opens its store for those who have nothing to eat', lantern: 'that the red lantern comes down' }, // prettier-ignore
  LINES = {
    records: ['Everything is in here. That is what people like about it, and what they do not like about it.', 'Wash your hands first.', 'They all ask to see their own page. Then they ask to see somebody else’s.'], // prettier-ignore
    scribe: ['You say it, I write it. I do not say it back to you in the street.', 'I keep a copy of everything. Nobody has asked me why yet.', 'Most of them say the same three things. I put them differently each time.'], // prettier-ignore
    court: ['It is once a week. If you are early you wait, and if you are late it has been decided.', 'They all look at the floor on the way in. On the way out you can tell.'], // prettier-ignore
    hall: [
      'One door, one hand. Whoever has no door can listen.',
      'It used to be a barn. On some evenings one can still hear that.',
    ],
    post: ['It goes when a cart goes. If the cart comes back, there is an answer. If the cart does not come back, there is that.', 'People press it into my hand as if it were an egg.'], // prettier-ignore
  };

export class PublicHouses {
  constructor(city) {
    this.city = city;
    this.at = new Map();
  }
  static has(i) {
    return i in DESKS;
  }
  // Which door it is now, or null where a city has too few houses.
  door(kind) {
    const { city } = this,
      { doors } = city;
    if (!doors?.length) return null;
    if (this.of !== doors) {
      this.of = doors;
      this.at.clear();
      const at = new Map(doors.map(d => [d.i, d]));
      for (const [i, k] of city.lodging.offices) this.at.set(k, at.get(i));
    }
    return this.at.get(kind) ?? null;
  }
  front(kind) {
    const d = this.door(kind);
    return d && (d.stand ??= this.city.beside(...(d.by ?? d.via?.[0] ?? this.city.site.from(d, 0, 1.4)), d));
  }
  get rules() {
    return this.city.street?.street?.offices ?? null;
  }
  who(kind) {
    const { city } = this,
      p = city.trade?.residents.person(city.thousand.mind(OF[kind]));
    return p && !p.gone ? p : null;
  }
  // For street/offices.js.
  gives() {
    const { city } = this;
    if (!this.door('records')) return null;
    return (this.out ??= {
      votes: !!city.kind.def.commons,
      at: kind => this.front(kind),
      get ruler() {
        return city.books?.ruler ?? null;
      },
      get keeper() {
        return city.offices.who('records');
      },
      get scribe() {
        return city.offices.who('scribe');
      },
      grain: n => {
        const { stock } = city.trade.s.nodes[city.name],
          k = min(n, floor((stock.food * 0.5) / RATION));
        stock.food -= k * RATION;
        return k;
      },
    });
  }
  // Is there something on today that people come for? The house, or null.
  today(part) {
    const { rules } = this;
    if (!rules?.on) return null;
    const d = rules.weekday;
    if (d === COURT && part > 0.29 && part < 0.45) return rules.cases.s.open.some(c => c.brought !== undefined) ? 'court' : null; // prettier-ignore
    if (d === HALL && part > 0.5 && part < 0.63) return rules.s.matter ? 'hall' : null;
    return null;
  }
  // For city.js: those who work there, and on such a day some who have come to look.
  spot(m, k, part, at) {
    const kind = DESKS[m.i];
    if (kind) {
      const p = this.front(kind),
        d = this.door(kind);
      if (!p || part < DAY[0] || part > DAY[1]) return null;
      const h = hash(m.i, k, 2811),
        s = m.i === 775 ? -0.9 : 0.35;
      return at(p[0] + s * cos(d.yaw), p[1] - s * sin(d.yaw), ['idle-foldarms', 'idle-subtle', 'idle-listening', 'idle-a'][floor(h * 4)], { yaw: d.yaw + PI, via: d.via, gear: m.i === 775 ? GEAR.spear : GEAR.none }); // prettier-ignore
    }
    if (!['townsman', 'trader'].includes(m.job) || m.i % 11 !== 3) return null;
    const on = this.today(part),
      p = on && this.front(on);
    if (!p) return null;
    const a = m.i * 2.4,
      r = 2.2 + 3.4 * m.q(17),
      x = p[0] + r * cos(a),
      z = p[1] + r * sin(a);
    if (this.city.quarter.over(x, z)) return null;
    return at(x, z, m.i & 1 ? 'idle-listening' : 'idle-talking', { yaw: Math.atan2(x - p[0], z - p[1]) });
  }
  says(m, n) {
    const kind = DESKS[m.i],
      { rules } = this;
    if (!kind || !rules?.on) return null;
    const l = [...LINES[kind]],
      { s } = rules;
    if (kind === 'hall' && s.last) l.unshift(this.last());
    if (kind === 'hall' && s.matter) l.unshift(`${this.person(s.matter.by)} wants ${MATTER[s.matter.what]}. ${rules.weekday === HALL ? 'Today, before the evening.' : 'Come and see.'}`); // prettier-ignore
    if (kind === 'court') l.unshift(this.waits());
    return l[n % l.length];
  }
  person(id) {
    return this.rules.person(id)?.name ?? 'somebody who has gone';
  }
  last() {
    const { last: q } = this.rules.s,
      { votes } = this.rules.on;
    return `They asked ${MATTER[q.what]}. ${votes ? `${many(q.yes, 'hand')} for it, ${q.no} against.` : `${this.city.books?.ruler?.name ?? 'The seat'} listened to it.`} ${q.good ? 'So it was done.' : 'So nothing was done.'}`; // prettier-ignore
  }
  waits() {
    const l = this.rules.cases.s.open.filter(c => c.brought !== undefined);
    return l.length ? `${many(l.length, 'matter')} for the judge${this.rules.weekday === COURT ? ' today' : ', on the day'}. ${l.some(c => c.thinks !== 'you' && this.rules.person(this.rules.local(c.thinks))?.jail) ? 'There is somebody behind the door at the back, waiting for it.' : 'Everybody is at home, looking at the wall.'}` : 'Nothing to be judged. I have swept twice.'; // prettier-ignore
  }
}

// ==================================================================== whoever is playing
export class Offices {
  constructor(g) {
    this.g = g;
    this.wait = 0;
  }
  get trade() {
    return this.g.roads?.trade;
  }
  get kept() {
    return (this.g.st.book.mail ??= { carry: null, found: [] });
  }
  place(id) {
    return this.trade.node[id]?.name ?? 'somewhere';
  }
  update(dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 1;
    const { trade } = this;
    if (!trade?.mail || trade.onMailbag) return;
    trade.onMailbag = o => this.#robbed(o);
    trade.mail.on = (what, l) => this.#post(what, l);
  }
  // The people of a street hear of their own letters.
  #post(what, l) {
    for (const c of this.g.cities) {
      const S = c.street?.street;
      if (!S || c.street.before()) continue;
      const by = S.thefts.local(l.by),
        whom = S.thefts.local(l.whom);
      if (what === 'written' && S.s.people[by]) S.tell('a letter went', { by, name: l.other, what: l.kind, of: this.place(l.to), w: 0 }); // prettier-ignore
      if (what === 'came' && S.s.people[whom]) S.tell('a letter came', { to: whom, name: l.name, what: l.kind, of: this.place(l.from), n: l.coin ?? 0, w: 1 }); // prettier-ignore
    }
  }
  #robbed({ letters, coin }) {
    if (!letters.length) return;
    this.g.st.bag.coin += coin;
    this.kept.found = [...this.kept.found, ...letters].slice(-6);
    this.g.hint(`Among it is a bag with ${many(letters.length, 'letter')}${coin ? `, and ${coin} coin that somebody had put in one of them` : ''}. They are for people who will wait for them.`, 9); // prettier-ignore
  }
  // What one of these letters says.
  text(l) {
    const at = this.place(l.from);
    return {
      well: `“${l.other}, it is ${l.name}. Somebody is writing this for me. We are all still here, and your place at the table is mostly used for the bread. How is ${this.place(l.to)}? Say something.”`, // prettier-ignore
      asks: `“${l.other}, it is ${l.name}, in ${at}. I would not ask if I knew whom else to ask. We have had nothing since the day before yesterday.”`, // prettier-ignore
      sends: `“${l.name} to ${l.other}. Here is what I can spare. Do not write back about it.”`,
      cannot: `“${l.name} to ${l.other}. I have counted it three times, and there is nothing over. I am sorry. I mean that.”`, // prettier-ignore
      glad: `“${l.other}! It was read to me twice. I am well. There is a dog here that looks like ${at} in the rain. ${l.name}.”`, // prettier-ignore
    }[l.kind];
  }
  hands(st) {
    const { g } = this,
      l = [],
      { trade } = this,
      { carry, found } = this.kept;
    if (!trade?.mail) return l;
    // a letter that one carries, where it is for
    const mine = [...(carry ? [carry] : []), ...found];
    if (mine.length) {
      const o = mine.find(o => {
        const n = trade.node[o.to];
        return n && hypot(n.x - st.x, n.z - st.z) < 70;
      });
      if (o) l.push({ d: 1.4, label: `Hand over the letter for ${o.other}`, act: () => this.#brings(o) });
    }
    for (const c of g.cities) {
      if (!c.built || c.asleep || hypot(c.at.x - st.x, c.at.z - st.z) > c.site.most) continue;
      const H = c.offices;
      if (!H.rules?.on) continue;
      for (const kind in OF) {
        const m = c.folk[OF[kind]],
          o = m && c.people.list.find(o => o.p === m.p && !o.dead),
          d = o ? hypot(o.x - st.x, o.z - st.z) : 99;
        if (d < 3) l.push({ d: 0.35 + d * 0.2, label: `Talk to ${m.p.name}, ${{ court: 'the clerk of the court', hall: 'who opens the hall', records: 'who keeps the records', scribe: 'the scribe', post: 'who has the letters' }[kind]}`, stay: true, act: () => g.errands.talk(() => this.#page(kind, c, m)) }); // prettier-ignore
      }
    }
    return l;
  }
  #page(kind, c, m) {
    const p = this[`_${kind}`](c.offices, c, m.p.name);
    return { name: `${m.p.name}. ${TITLE[kind]}`, ...p };
  }
  // ---- the courthouse: who is to be judged, and a word for them or against them
  _court(H, c) {
    const { rules } = H,
      { cases } = rules,
      name = id => (id === 'you' ? 'you' : (this.trade.residents.person(id)?.name ?? 'somebody')),
      l = cases.s.open.filter(q => q.brought !== undefined),
      over = q => OVER[q.kind] ?? `some ${q.what}`,
      text = [`“${H.waits()}”`],
      replies = [];
    for (const q of l.slice(0, 4)) {
      text.push(`${cap(name(q.to))} says that ${name(q.thinks)} did it: ${over(q)}.`);
      if (q.thinks === 'you' || q.words?.you) continue;
      const who = name(q.thinks),
        says = on => () => {
          cases.speaks(q.id, 'you', on);
          const T = this.trade.lives,
            to = on > 0 ? q.thinks : q.to;
          T.happened({ who: [to], to: 'you', did: 'shared', living: 1, good: 0.5, relief: 0.5, place: c.name, keep: 9 }); // prettier-ignore
          if (on < 0) T.happened({ who: [q.thinks], to: 'you', did: 'accused', living: 1, wrong: q.thinks === q.by ? 0.2 : 0.8, hurt: 0.3, place: c.name, keep: 9 }); // prettier-ignore
          return on > 0 ? `“You would put your name to that?” It is written down that you think well of ${who}. The judge will see it.` : `It is written down, with your name under it. ${who} will be told who said it. That is how it is done.`; // prettier-ignore
        };
      replies.push([`Speak for ${who}`, says(1)], [`Speak against ${who}`, says(-1)]);
    }
    const last = cases.s.last.findLast(q => ['warned', 'fined', 'shamed', 'banished', 'cleared', 'wronged'].includes(q.end)); // prettier-ignore
    if (last && !l.length) text.push(`The last one was ${name(last.thinks)}, over ${over(last)}: ${{ warned: 'told not to do it again', fined: 'made to pay', shamed: 'stood in the square', banished: 'sent away', cleared: 'let go' }[last.sentence ?? last.end] ?? 'found guilty'}.`); // prettier-ignore
    return { text, replies };
  }
  // ---- the hall
  _hall(H) {
    const { rules } = H,
      { matter: q, last } = rules.s,
      text = [],
      replies = [];
    if (q) {
      const l = rules.hands(),
        [yes, no] = [1, -1].map(v => l.filter(o => o.up === v).length);
      text.push(`“${H.person(q.by)} wants ${MATTER[q.what]}. ${rules.weekday === HALL ? 'It is today, when the work is done.' : 'It will be asked tomorrow or the day after.'}”`); // prettier-ignore
      text.push(yes > no * 1.4 ? 'From what one hears in the lane, most of them are for it.' : no > yes ? 'From what one hears in the lane, it will not go through.' : 'From what one hears in the lane, it could go either way.'); // prettier-ignore
      if (!rules.on.votes)
        text.push(
          '“They can hold up as many hands as they have. Then somebody goes up to the seat with it.”',
        );
      if (q.you) text.push(`You have said that you are ${q.you > 0 ? 'for' : 'against'} it.`);
      else
        for (const [v, label] of [[1, 'Say that you are for it'], [-1, 'Say that you are against it']]) replies.push([label, () => ((q.you = v), 'A few of them nod. Those who know you will think about it, and those who do not will ask who that was.')]); // prettier-ignore
    } else text.push('“Nothing this week. People are content, or they are tired.”');
    if (last) text.push(`“${H.last()}”`);
    return { text, replies };
  }
  // ---- the record house
  _records(H, c, name) {
    const { rules } = H,
      { g } = this,
      { st } = g,
      S = rules.street,
      own = g.law.city(c.side),
      keeper = rules.on.keeper,
      text = ['There are shelves up to the beams, and a smell of mice and glue.'],
      replies = [];
    if (this.open?.H === H) {
      const p = rules.person(this.open.id),
        o = p && rules.about(p.id),
        w = rules.s.wrong.find(w => (w.to ?? w.by) === this.open.id);
      if (o) {
        text.length = 0;
        text.push(`${p.name}. ${o.owns ? `Has ${many(o.owns, 'house')}.` : ''} ${o.rents ? `Rents from ${o.rents}.` : ''} ${o.owes.length ? `Owes ${list(o.owes.slice(0, 5).map(([q, n]) => `${q} ${n} pence`))}${o.owes.length > 5 ? `, and less to ${o.owes.length - 5} more` : ''}.` : 'Owes nobody.'} ${o.owed ? `Is owed ${o.owed} pence.` : ''} ${o.stood ? `Has stood before the judge ${o.stood === 1 ? 'once' : `${o.stood} times`}.` : 'Has never stood before the judge.'}`.replace(/ +/g, ' ')); // prettier-ignore
        if (w && S.s.d - w.day > 1) {
          text.push({ page: 'Close to the spine there is a thin edge of paper, where a page has been cut out.', note: 'The sum has been written twice, and the ink of the second one is blacker.', deed: 'The deed to the house is on newer paper than everything round it.' }[w.kind]); // prettier-ignore
          replies.push(['Ask the scribe for the copy', () => {
            this.open = null;
            rules.found(w, 'you');
            return `The scribe looks for a long time, and then does not look at you. “It is not the same,” says the scribe. By evening ${H.person(w.by)} is before the judge, and ${name} is packing.`;
          }]); // prettier-ignore
        }
      }
    }
    // one page after another, those of whom there is most to read first
    const l = S.houses.filter(h => h.home !== null).map(h => S.head(h)).map(p => [p, rules.about(p.id)]).map(([p, o]) => [p, o.owes.length + 2 * o.stood + o.owns + (rules.s.wrong.some(w => (w.to ?? w.by) === p.id) ? 1 : 0)]).sort((a, b) => b[1] - a[1] || a[0].id - b[0].id), // prettier-ignore
      n = this.open?.H === H ? this.open.n + 1 : 0,
      next = l[n % max(1, l.length)]?.[0];
    if (next) replies.push([n ? 'Turn the page' : 'Ask to see the book of the street', () => {
      this.open = { H, id: next.id, n };
      return this._records(H, c, name).text;
    }]); // prettier-ignore
    const mine = own.record.at(-1);
    if (mine && keeper && st.bag.coin >= PAID.page)
      replies.push([`Lay ${PAID.page} coin on your own page, and look away`, () => {
        if (!rules.weak(keeper)) {
          own.known.push({ day: floor(g.date()), kind: 'bribed', e: null });
          this.trade.want(c.side, 'you', 1.2, st.x, st.z);
          return `${name} looks at the coin as if it were something the cat had brought in, and calls for a guard.`;
        }
        st.bag.coin -= PAID.page;
        keeper.coin += PAID.page;
        own.record = own.record.filter(r => r !== mine);
        return `When you look back the coin is gone, and ${name} is mending a quill. “I find nothing under that name,” says ${name}. “Not for that day.”`;
      }]); // prettier-ignore
    return { text, replies };
  }
  // ---- the scribe
  _scribe(H, c, name) {
    const { rules } = H,
      { mail } = this.trade,
      { bag } = this.g.st,
      S = rules.street,
      text = [`${name} has ink on both hands and on one ear.`],
      replies = [],
      l = mail.box(c.name).filter(l => S.s.people[rules.local(l.by)]);
    text.push(l.length ? `“${l[0].name} was here. For ${l[0].other}, in ${this.place(l[0].to)}. I do not say what was in it. It was a short one.”` : '“Nobody today. They come when somebody has died, or when somebody has not written.”'); // prettier-ignore
    const poor = S.houses.find(h => h.home !== null && h.coin < 6 && mail.away(c.name).length && !mail.box(c.name).some(l => rules.local(l.by) === S.head(h).id)), // prettier-ignore
      a = poor && mail.away(c.name)[0];
    if (a && bag.coin >= SCRIPT) {
      const p = S.head(poor);
      replies.push([`Pay for a letter from ${p.name}, who cannot`, () => {
        bag.coin -= SCRIPT;
        poor.likes.you = min(1, (poor.likes.you ?? 0) + 0.3);
        const o = mail.write({ from: c.name, by: S.mind(p.id), whom: a.is, kind: poor.hungry ? 'asks' : 'well' });
        return o ? `${p.name} is fetched, and stands there, and does not know how to begin. In the end it is four lines, for ${a.name} in ${this.place(o.to)}. It takes the whole afternoon.` : `${p.name} is fetched, and says there is nobody to write to after all, and thanks you.`;
      }]); // prettier-ignore
    }
    return { text, replies };
  }
  // ---- the post
  _post(H, c) {
    const { mail } = this.trade,
      { kept } = this,
      box = mail.box(c.name),
      text = [
        box.length ? `${cap(many(box.length, 'letter'))} in the box: ${list([...new Set(box.map(l => `for ${this.place(l.to)}`))])}. They go when a cart goes.` : 'The box is empty. “The last cart took them all,” you are told.', // prettier-ignore
      ],
      replies = [],
      last = mail.log(c.name).at(-1);
    if (last?.lost)
      text.push(`“The last cart from ${this.place(last.from)} did not get through. There was something on it for ${last.other}. I have not said so yet.”`); // prettier-ignore
    else if (last?.there)
      text.push(`“Something came for ${last.other}, from ${last.name}. It was read out loud, on the step.”`);
    if (kept.carry) text.push(`You have one with you for ${kept.carry.other}, in ${this.place(kept.carry.to)}.`);
    else
      for (const l of box.slice(0, 3))
        replies.push([`Take the one for ${l.other}, in ${this.place(l.to)}`, () => {
          if (kept.carry || !mail.takes(c.name, l.id)) return 'It has gone meanwhile.';
          kept.carry = l;
          return `It is light, and somebody has drawn a line round the name so that it cannot get lost. There will be ${BRINGS} coin for you in ${this.place(l.to)}, if ${l.other} has them.`;
        }]); // prettier-ignore
    if (kept.found.length)
      replies.push([`Put ${many(kept.found.length, 'letter')} into the box that you found by the road`, () => {
        const n = kept.found.length;
        for (const l of kept.found) if (l.from === c.name || l.to !== c.name) mail.puts(c.name, l);
          else mail.comes(l);
        kept.found = [];
        return n > 1 ? 'They are turned over one after the other. You are not asked by which road.' : 'It is turned over twice. You are not asked by which road.';
      }]); // prettier-ignore
    if (kept.carry && !kept.carry.read)
      replies.push(['Read the one you carry', () => ((kept.carry.read = 1), this.text(kept.carry))]);
    return { text, replies };
  }
  #brings(l) {
    const { kept, g } = this,
      { mail, residents } = this.trade,
      p = residents.person(l.whom);
    if (kept.carry === l || kept.carry?.id === l.id) kept.carry = null;
    kept.found = kept.found.filter(o => o !== l);
    delete l.lost;
    mail.comes(l);
    if (!p || p.gone) return g.hint(`Nobody here knows where ${l.other} is now. You leave it with somebody who says they will ask.`, 8); // prettier-ignore
    const n = min(BRINGS, floor(p.coin));
    p.coin -= n;
    g.st.bag.coin += n;
    this.trade.lives.happened({ who: [l.whom], to: 'you', did: 'shared', living: 1, good: 0.4, relief: 0.3, place: this.place(l.to), keep: 9 }); // prettier-ignore
    g.hint(`${l.other} holds it for a while before opening it. ${this.text(l)}${n ? ` There is ${n} coin for you.` : ' There is no coin, and a long handshake.'}`, 14); // prettier-ignore
  }
  // For the page about oneself.
  notes() {
    const { carry } = this.kept;
    return carry ? [`You carry a letter for ${carry.other}, in ${this.place(carry.to)}.`] : [];
  }
}

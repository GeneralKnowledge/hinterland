// The law as whoever is playing meets it. In Birchholt and Ashcote it is lives/law.js, by which everybody there is judged: here is only what one sees of it
// and can say. In the two cities the same rule (base/law.js) goes by what base/trade.js has been told, and whoever has the seat is the judge.
// Nowhere is anything known that nobody saw. Kept in the ledger (st.book.law): { cities: { side: { record, known, out, told } }, doors }.
import { ASHCOTE, BIRCHHOLT } from './land.js';
import { standing } from 'base/homes.js';
import { Leaf } from 'base/leaf.js';
import { tries, weight } from 'base/law.js';
import { now } from 'record/form.js';
import { bearing } from 'base/world.js';
import { sight } from 'base/unheard.js';
import { wind } from './asking.js';

const TOWN = BIRCHHOLT,
  FARM = ASHCOTE,
  FIRST = 50000, // as in village.js
  POOR = 150, // so much coin for its poor a city counts, and no more
  GIFT = 0.4, // days of staying away that one coin stands for
  GOOD = 10, // and one good deed they have heard of
  // what the ledger calls it, and what the law does
  AS = { robbed: 'robbed', fight: 'struck', murdered: 'killed', slain: 'killed', 'arms stolen': 'robbed', 'armoury burnt': 'burnt', 'stole crops': 'theft' }, // prettier-ignore
  DID = { robbed: 'robbing', struck: 'attacking people on the road', killed: 'killing', burnt: 'burning what belongs to all', theft: 'stealing' }, // prettier-ignore
  up = s => s[0].toUpperCase() + s.slice(1),
  many = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`,
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Law {
  constructor(g) {
    this.g = g;
    this.wait = 0;
    this.shout = 0; // seconds until somebody comes at whoever should not be here
    this.lines = [];
    this.asked = null; // the guard who has told them to come along, { side, id, t: seconds since }
    if (g.standing) g.standing.onGood = id => this.good(id);
    this.leaf = new Leaf({ title: () => this.title, lines: () => this.lines, onShut: () => this.#shut() });
  }
  get kept() {
    return (this.g.st.book.law ??= { cities: {}, doors: {} });
  }
  // The rules of the two villages, once they have lived up to today.
  get sim() {
    const v = this.g.village;
    return v?.ready && v.L.law.on ? v.L.law : null;
  }
  get L() {
    return this.g.village.L;
  }
  #page(title, lines, shut) {
    this.title = title;
    this.lines = lines;
    this.shut = shut ?? null;
    // where something has to be answered there is no way round it
    this.leaf.el.querySelector('.shut').hidden = shut === null;
    if (this.g.shell.sheet === this.leaf) this.leaf.start();
    else this.g.shell.aside(this.leaf);
  }
  #shut() {
    const f = this.shut;
    this.shut = undefined;
    if (f) f();
    else if (f !== null) this.g.shell.play();
  }

  // ================================================================ Birchholt and Ashcote
  get banished() {
    return this.sim?.out(this.L.rest.you) ?? null;
  }
  // What somebody there has to say about it, above all else on their page. { lines, only: nothing else is said }, or null.
  talks(p, again) {
    const { sim, L } = this;
    if (!sim || L.age(p) < 12) return null;
    const { b } = this.g.village,
      { charge } = sim,
      o = this.banished,
      judge = L.judge(),
      mine = L.rest.you,
      f = L.feel(p, mine);
    if (o) {
      if (sim.out(p) || L.apart(p)) return null;
      const at = sim.stands(mine),
        lines = [];
      if (p === judge) {
        lines.push({
          text: 'You were told to go. Say what you have to say, and then go.',
          small: this.#stands(at),
        });
        if (b.day > o.asked) lines.push({ act: ['Ask to be let back', () => this.#asks(again)] });
        return { lines, only: true };
      }
      if (f > 0.35)
        return { lines: [{ text: 'You should not be here. Come in from the lane, before somebody sees you.', small: 'They would speak for you, if you asked to come back.' }] }; // prettier-ignore
      return { lines: [{ text: f < -0.2 ? 'You! You were sent away. Go, or I will call the others.' : 'I am not supposed to talk to you. Nobody is. Please go.', small: '' }], only: true }; // prettier-ignore
    }
    if (charge && p === judge) {
      const deed = this.#deed(charge.of),
        say = plea => () => again(this.#verdict(L.answers(plea)));
      return {
        only: true,
        lines: [
          { text: `So you have come. ${up(this.g.village.said.name(judge, charge.by, 'by'))} says that ${deed}. What do you say?`, small: this.#before() }, // prettier-ignore
          { act: ['“It was me. I will make it good.”', say('owned')] },
          { act: ['“It was not me.”', say('denied')] },
          { act: ['Say nothing', say('silent')] },
        ],
      };
    }
    if (charge && judge && b.knows(p, charge.e))
      return { lines: [{ text: `They want you before ${b.get(judge).name}, over ${this.#noun(charge.of)}. If you do not go, it will be decided without you.`, small: '' }] }; // prettier-ignore
    if (p === judge && sim.counts > 0.4)
      return { lines: [{ text: sim.counts > 1.6 ? 'I have had you in front of me too often. The next time, you will not sleep here again.' : 'I have not forgotten why you stood here. Do not make a habit of it.', small: '' }] }; // prettier-ignore
    return null;
  }
  #deed(e) {
    const { village } = this.g;
    return village.said.what(village.L.judge(), { ...village.b.get(e), by: village.L.rest.you }) ?? 'you did something'; // prettier-ignore
  }
  #noun(e) {
    const { b } = this.g.village,
      { kind } = b.get(e);
    return { theft: 'something that was stolen', struck: 'a blow', killed: 'a death', defaulted: 'a debt', forbidden: 'what was forbidden' }[kind] ?? 'something you did'; // prettier-ignore
  }
  #before() {
    const n = (this.sim.s.record[this.L.rest.you] ?? []).length;
    return n ? `You have stood here ${n === 1 ? 'once' : `${n} times`} before.` : '';
  }
  // What was decided, in the words of whoever decided it.
  #verdict(v) {
    const { L, b } = this.g.village;
    if (!v) return 'Not today. Come back when there is somebody to hear you.';
    this.told = this.sim.s.court?.e;
    this.stood = { day: b.day, t: this.g.date() % 1, at: [this.g.st.x, this.g.st.z] };
    if (v.kind === 'cleared') return 'Nobody here can say that it was you. Then it was not you. Go.';
    if (v.kind === 'spared') return 'There is a good deal against you. I am going to forget it, this once, because of who you are. Do not ask me why.'; // prettier-ignore
    const h = now(b.w.debts.find(d => d.why === v.id)?.owed),
      pay = v.n ? ` You owe ${h && b.members(h).length ? `${b.get(L.head(h)).name}’s house ` : ''}${many(v.n, 'coin')} for it.` : ''; // prettier-ignore
    const times = (this.sim.s.record[L.rest.you] ?? []).length;
    return {
      warned: `It was you, then.${pay} That is all, this time. There will not be many times.`,
      fined: `${times > 1 ? 'This is not the first time.' : 'It is not only this. I hear things.'}${pay} Pay it, and do not let me see you here again for anything of the kind.`,
      shamed: `Stand there. No, there, where everybody can see you. Look at this face, all of you, and remember it.${pay} One more time, and you can go and live with the foxes.`, // prettier-ignore
      banished: `${times > 2 ? 'I have warned you, and I have made you pay, and here you stand again.' : 'If it were only this. But people come to me with your name every day.'} It is enough. You are to be gone from Birchholt and from Ashcote, and nobody is to give you a roof or a fire.${this.others()}`, // prettier-ignore
    }[v.more.sentence];
  }
  // Which way the fire of the others is, as people here say it.
  others() {
    const { sim } = this,
      { b, L } = this.g.village,
      c = sim.s.camps.find(x => b.members(x).length);
    if (!c) return '';
    const [x, z] = b.get(c).at,
      at = b.get(L.at.town).at;
    return ` There are others like you in the wood, ${wind({ x: at[0], z: at[1] }, { x, z })} of here. Go to them, if they will have you.`; // prettier-ignore
  }
  #stands(at) {
    if (!at) return '';
    const l = [
      `You have been gone for ${many(at.days, 'day')}.`,
      at.paid ? '' : 'What you owe has not been paid.',
      at.kindness ? `You have done something for people here ${at.kindness === 1 ? 'once' : `${at.kindness} times`} since.` : '',
      at.word.length ? `${at.word.length === 1 ? 'One person speaks' : `${many(at.word.length, 'person', 'people')} speak`} for you.` : 'Nobody speaks for you.',
      at.wronged ? 'You have made it up to those you wronged.' : 'Those you wronged have had nothing from you.',
      at.sum >= at.need ? 'It might be enough.' : at.sum > at.need * 0.6 ? 'It is not far from enough.' : 'It is not enough.',
    ]; // prettier-ignore
    return l.filter(Boolean).join(' ');
  }
  #asks(again) {
    const { sim, L } = this,
      { b } = this.g.village,
      e = sim.asks(L.rest.you),
      r = e && b.get(e);
    again(!r ? 'There is nobody to ask.' : r.kind === 'pardoned' ? 'Then come back. You can sleep here again, and people may talk to you. They will be watching you. So will I.' : 'No. Not yet. There are people here who still lock their doors because of you.'); // prettier-ignore
    this.told = e;
  }

  // The day somebody is shamed or sent away everybody comes and stands round them for a while, and they stand in the middle. For village.js.
  crowd(p, t) {
    const { sim, L } = this,
      c = sim?.s.court,
      { b } = this.g.village;
    if (!c || c.day !== b.day || (c.kind !== 'shamed' && c.kind !== 'banished') || L.age(p) < 7 || L.apart(p)) return null; // prettier-ignore
    const mine = c.to === L.rest.you,
      s = this.stood;
    if (mine ? s?.day !== b.day || t < s.t || t > s.t + 0.035 : t < 0.36 || t > 0.44) return null;
    const from = mine ? b.place(c.judge) : b.is(c.to) && !L.apart(c.to) ? b.place(c.to) : L.at.town;
    if (b.place(p) !== from) return null;
    if (p === c.to) return { doing: 'gathering', wide: 0.1 };
    const id = +p.slice(1);
    return { doing: 'gathering', side: (id * 0.618) % 1, wide: p === c.judge ? 2 : 4 + 1.6 * ((id * 0.37) % 1), ...(mine && { round: s.at }) }; // prettier-ignore
  }

  // ---- a door with nobody at it. Who sees it depends on who is there.
  #doors(st, l) {
    const { g } = this,
      v = g.village;
    if (!this.sim || g.life.now?.kind === 'king') return;
    for (const id of [TOWN, FARM]) {
      const h = g.woods.villages.find(x => x.id === id);
      if (!h?.plots || D(h, st) > 130) continue;
      const s = v.at(id);
      for (const home of v.b.members(s)) {
        const i = v.L.rest.house?.[s]?.[home],
          m = i === undefined || !v.b.members(home).length ? null : h.plots[i % standing(h)];
        if (!m) continue;
        const r = m.d / 2 + 0.9,
          d = Math.hypot(h.x + m.x - Math.sin(m.yaw) * r - st.x, h.z + m.z - Math.cos(m.yaw) * r - st.z);
        if (d > 1.7 || this.kept.doors[home] === v.b.day) continue;
        const what = ['bread', 'cheese', 'meat', 'grain', 'eggs'].find(k => v.L.has(home, k) >= 6) ?? (v.L.has(home, 'coin') >= 12 ? 'coin' : null); // prettier-ignore
        if (what) l.push({ d: 1.6 + d * 0.1, label: `Steal from ${v.b.get(v.L.head(home)).name}’s house`, act: () => this.#steal(home, what) }); // prettier-ignore
      }
    }
  }
  // Is anybody who lives there near enough, awake, and looking this way?
  seen(r = 17) {
    const { g } = this;
    return g.woods.people.list.find(o => o.p.id >= FIRST && !o.dead && o.world.age(o.p) > 7 && o.doing !== 'asleep' && D(o, g.st) < (g.craft.dark() > 0.5 ? r * 0.45 : r)); // prettier-ignore
  }
  #steal(home, what) {
    const { g } = this,
      { st } = g,
      by = this.seen(),
      // those asleep behind the wall may wake
      wakes = !by && g.craft.dark() > 0.5 && Math.random() < 0.15,
      n = g.village.robs(home, { what, n: what === 'coin' ? 8 : 4, seen: by || wakes ? 1 : 0 });
    this.kept.doors[home] = g.village.b.day;
    if (!n) return g.hint('There is nothing there worth taking.', 4);
    st.bag[what === 'coin' ? 'coin' : 'food'] += n;
    bearing.of?.wicked(0.03);
    g.one.play('pick-up', {});
    g.hint(`${what === 'coin' ? many(n, 'coin') : `Food, ${n} of it`}. ${by ? `${by.p.name} has seen you.` : wakes ? 'Somebody inside has woken up.' : 'Nobody saw you. In the morning they will count.'}`, 6); // prettier-ignore
  }

  // ================================================================ the two cities
  city(side) {
    return (this.kept.cities[side] ??= { record: [], known: [], out: null });
  }
  #home(side) {
    return this.g.cities.find(c => c.side === side);
  }
  get date() {
    return Math.floor(this.g.date());
  }
  // Whoever has the seat there does not stand before it.
  reigns(side) {
    return !!this.g.roads.trade?.s.sides[side]?.ruler?.you;
  }
  // Who judges there: whoever has that post at court, if there is one, or the ruler. { name, just, bold, greed } or null.
  judge(side) {
    const { trade } = this.g.roads;
    return trade.court?.(side)?.holder?.('judge') ?? trade.s.sides[side].ruler;
  }
  // They have heard what one did (base/trade.js, want). e: which event it was.
  heard(side, w, e) {
    const o = this.city(side),
      d = e && this.g.ledger.s.deeds.findLast(x => x.id === e),
      kind = d?.dead > 0 ? 'killed' : (AS[d?.kind] ?? (w > 3 ? 'burnt' : w > 2 ? 'robbed' : 'struck'));
    if (e && o.known.some(x => x.e === e)) return;
    o.known.push({ day: this.date, kind, e: e ?? null });
    if (o.known.length > 20) o.known.shift();
  }
  // Somebody there has gone to the judge over them (base/cases.js).
  accused(side, c) {
    const o = this.city(side);
    if (this.reigns(side) || o.known.some(x => x.case === c.id)) return;
    o.known.push({ day: this.date, kind: c.kind, e: null, worth: c.worth, case: c.id });
  }
  // Somebody else has owned up to what they stood there for: it is struck out, and they may come in again.
  righted(side, c) {
    const o = this.city(side),
      r = o.record.find(r => r.of?.includes(c.id));
    if (!r) return;
    r.of = r.of.filter(id => id !== c.id);
    if (r.of.length) return;
    o.record = o.record.filter(x => x !== r);
    if (o.out?.day === r.day) o.out = null;
    this.#calms(this.#home(side), 0);
    this.g.hint(`Somebody in ${this.#home(side).title} has owned up to what you were blamed for. Your name is struck out.`, 8); // prettier-ignore
  }
  #cases(side) {
    return this.g.roads.trade.cases[this.g.roads.trade.set.sides[side].seat];
  }
  // It has been made good: there is nothing left to answer for.
  dropped(side, id) {
    const o = this.city(side);
    o.known = o.known.filter(x => x.case !== id);
  }
  // How a city stands to somebody it has sent away, over what it feels: for its gates and its guards. Null: as always.
  bars(city) {
    if (!this.kept.cities[city.side]?.out || this.reigns(city.side)) return null;
    return this.#beyond(city, this.g.st) > 0 ? -0.3 : -0.6;
  }
  // How far outside the wall of a city somebody is, 0 inside.
  #beyond({ at, site }, st) {
    return D(at, st) > site.most ? D(at, st) - site.most : site.outside(st.x - at.x, st.z - at.z);
  }
  // A guard, or whoever was sent for it, has beaten them: they are not left in a ditch, but brought before the seat. What to do then, or null.
  takes(o) {
    const { g } = this,
      side = this.#catcher(o);
    if (side && this.reigns(side)) return () => g.life.now.carried?.(o);
    if (!side) return null;
    const c = this.#home(side);
    if (!c) return null;
    if (this.city(side).out && !this.city(side).known.length)
      return () =>
        this.#throws(c, 'They carry you to the gate, one at each end, and put you down outside it.');
    if (!this.city(side).known.length) return null;
    return () => this.trial(side, true);
  }
  #catcher(o) {
    const c = this.g.cities.find(x => x.world === o?.world);
    if (c) return o.p.job === 'guard' ? c.side : null;
    const { party } = this.g.roads.bodies.get(o?.p?.id) ?? {};
    return o?.world === this.g.roads.world && party && !party.gang && !party.feud && party.after === 'you' ? party.side : null; // prettier-ignore
  }
  // In the morning, before whoever has the seat.
  trial(side, caught = false) {
    const { g } = this,
      { st } = g,
      c = this.#home(side),
      T = g.roads.trade,
      R = this.judge(side),
      o = this.city(side),
      kinds = [...new Set(o.known.map(x => x.kind))].sort((x, y) => weight(y) - weight(x)),
      n = o.known.length;
    st.T = Math.floor(st.T) + (st.T % 1 < 0.2 ? 0 : 1) + 0.24; // the seat is empty at night
    g.fight.wake();
    for (const p of g.folk()) p.advance();
    T.caught(side);
    g.visit(c.front('seat'));
    const list = kinds.slice(0, 3).map(k => DID[k] ?? 'breaking the peace');
    const say = plea => () => this.#sentence(side, plea, caught);
    this.#page(
      `Before the seat of ${c.title}`,
      [
        { text: R ? `${R.name} looks at you for a while. ${R.just > 0.62 ? '“Let them stand up by themselves.”' : R.just < 0.33 ? '“Is that all it is?”' : '“This is the one?”'}` : 'The seat is empty. Whoever is nearest to it clears their throat.', small: caught ? 'You were brought here with your hands tied. People have come to look.' : 'You came by yourself. People have come to look.' }, // prettier-ignore
        { text: `It is read out: ${list.join(', ')}. ${n === 1 ? 'Once, that they know of.' : `${n} times, that they know of.`}`, small: o.record.length ? `You have stood here ${o.record.length === 1 ? 'once' : `${o.record.length} times`} before.` : '' }, // prettier-ignore
        { act: ['“It was me.”', say('owned')] },
        { act: ['“You have the wrong one.”', say('denied')] },
        { act: ['Say nothing', say(null)] },
      ],
      null,
    );
  }
  #sentence(side, plea, caught) {
    const { g } = this,
      { st } = g,
      c = this.#home(side),
      o = this.city(side),
      R = this.judge(side) ?? { just: 0.4, bold: 0.5, greed: 0.5 },
      C = this.#cases(side),
      // what they deny, and what nobody can say for certain
      doubt = o.known.filter(x => x.case && plea !== 'owned' && C.find(x.case) && !C.stands(C.find(x.case))),
      known = o.known.filter(x => !doubt.includes(x)),
      lean = 0.5 * (st.fame[side] ?? 0) + (plea === 'owned' ? 0.35 : plea === 'denied' ? -0.3 : 0) + (caught ? 0 : 0.35), // prettier-ignore
      v = tries({ cases: known, record: o.record, day: this.date, judge: R, lean }),
      asked = v.fine,
      pays = Math.min(asked, Math.floor(st.bag.coin)),
      text = [],
      day = this.date;
    for (const x of doubt) C.settled(x.case, 'cleared', day);
    if (!known.length) {
      o.known = [];
      return this.#cleared(c, caught);
    }
    if (v.kind === 'fined' && pays < asked * 0.5) v.kind = 'shamed'; // whoever cannot pay stands in the square for it
    st.bag.coin -= pays;
    // first to those who lost something, and the city has the use of what is left
    let left = pays;
    for (const x of known) {
      const k = C.find(x.case),
        p = k && k.by === 'you' && C.is(k.to),
        n = p ? Math.min(left, Math.round(x.worth)) : 0;
      if (n) ((p.coin += n), (left -= n));
      if (k) C.settled(k.id, v.kind, day, v.w);
    }
    g.roads.trade.purses.put(g.roads.trade.set.sides[side].seat, left);
    o.record.push({ day, w: v.w, ...(known.every(x => x.case) && { of: known.map(x => x.case) }) });
    o.record = o.record.slice(-10);
    o.known = [];
    g.roads.trade.caught(side); // whoever is out looking for you goes home
    const W = g.roads.trade.s.wanted[side];
    if (W?.you) delete W.you; // it has been judged, and nobody else is sent for it
    (g.roads.told ??= {})[side] = -1;
    g.ledger.note('judged', day, c.at.x, c.at.z, { by: side, to: 'you', what: v.kind, n: pays, w: v.kind === 'banished' ? 3 : 2 }); // prettier-ignore
    st.evil = Math.max(0, (st.evil ?? 0) - 0.15);
    if (plea === 'denied')
      text.push('“They have the wrong one,” somebody repeats at the back, and there is laughter.');
    const paid = pays ? ` They take ${pays} in coin.` : '';
    if (v.kind === 'warned') text.push('“Then you know now that we see it. Go.”');
    if (v.kind === 'fined') text.push(`“That has a price.”${paid} You are given a receipt, for some reason.`);
    if (v.kind === 'shamed') text.push(`You are stood in the square until evening, with a board round your neck. Somebody has written on it what you did, and spelled it wrong.${paid} Children come to look, and then their parents.`); // prettier-ignore
    if (v.kind === 'banished') {
      o.out = { day, need: v.need, coin: 0, asked: day, good: 0 };
      text.push(`“${v.sum > 7 ? 'There is a rope for this in other places' : 'It has been too often'}. ${c.title} does not know you any more. Take them down, and shut the gate.”${paid}`, 'They walk you down through every street there is. It is a long way. Nobody throws anything. They only look.'); // prettier-ignore
    }
    // It is done with: whoever is still allowed in is let in, though nobody is glad of it.
    if (v.kind !== 'banished') this.#calms(c, -0.1);
    if (v.kind === 'shamed') st.T = Math.floor(st.T) + 0.6;
    const after = () => {
      if (v.kind === 'banished') return this.#throws(c, `The gate of ${c.title} comes down behind you. ${this.sim ? 'There are people in the woods who have heard that sound.' : ''}`); // prettier-ignore
      g.shell.play();
    };
    this.#page(`Before the seat of ${c.title}`, [...text.map(t => ({ text: t })), { act: [v.kind === 'banished' ? 'Go' : 'Walk away', after] }], after); // prettier-ignore
    return v;
  }
  #cleared(c, caught) {
    const { g } = this;
    this.#calms(c, 0);
    g.ledger.note('judged', this.date, c.at.x, c.at.z, {
      by: c.side,
      to: 'you',
      what: 'cleared',
      n: 0,
      w: 1,
    });
    this.#page(`Before the seat of ${c.title}`, [{ text: `“Did anybody see it?” Nobody has seen it. “Then why ${caught ? 'are their hands tied' : 'are we all standing here'}?”`, small: 'You may go. People still move their purses when you pass.' }, { act: ['Walk away', () => g.shell.play()] }], () => g.shell.play()); // prettier-ignore
    return { kind: 'cleared' };
  }
  // Their opinion of them, no worse than that.
  #calms(c, least) {
    const w = c.world,
      [f] = Object.keys(w.s.folks),
      v = w.you(f);
    if (v < least) w.s.you[f] = Math.min(1, w.own(f) + least - v);
    c.alert = 0;
  }
  #throws(c, words) {
    const { g } = this;
    g.fight.wake();
    g.visit(c.outside(c.at.x + 40, c.at.z + 3));
    g.shell.play();
    g.hint(words, 8);
  }
  // At the gate: { d, label, act }
  #gates(st, l) {
    const { g } = this;
    for (const c of g.cities) {
      if (!c.built || this.reigns(c.side) || D(c.at, st) > c.site.most + 35) continue;
      const o = this.kept.cities[c.side],
        d = Math.min(...c.gates.map(x => D(x.at, st)));
      if (!o || d > 15) continue;
      if (o.known.length)
        l.push({ d: 1.2, label: 'Give yourself up', stay: true, act: () => g.shell.blink(() => this.trial(c.side)) }); // prettier-ignore
      else if (o.out) l.push({ d: 1.2, label: 'Call up to the gate', stay: true, act: () => this.#gate(c) });
    }
  }
  // How far they have made up for it, in days: staying away is the slow way, and doing something about it the quick one.
  amends(side) {
    const { out } = this.city(side);
    return out && this.date - out.day + GIFT * Math.min(POOR, out.coin) + GOOD * out.good;
  }
  // Something was done for that city, and they have heard of it.
  good(side) {
    const { out } = this.kept.cities[side] ?? {};
    if (out) out.good++;
  }
  #gate(c, said) {
    const { g } = this,
      { bag } = g.st,
      o = this.city(c.side).out,
      S = g.roads.trade.s.sides[c.side],
      fresh = S.ruler && S.ruler.since > o.day, // whoever sent them away has the seat no more
      sum = this.amends(c.side),
      lines = [
        { text: said ?? '“You again.” A face, over the edge of the wall. “You are not to come in. It is written down here.”', small: `You have been gone for ${many(this.date - o.day, 'day')}. ${o.good ? `They have heard of something good you did, ${o.good === 1 ? 'once' : `${o.good} times`}.` : 'They have heard nothing good of you since.'}${fresh ? ` ${S.ruler.name} has the seat now, and has never seen you.` : ''}` }, // prettier-ignore
      ];
    if (o.coin < POOR && bag.coin >= 10)
      lines.push({ act: [`Give 10 coins for their poor (${o.coin ? `${o.coin} so far` : `you have ${Math.floor(bag.coin)}`})`, () => {
        bag.coin -= 10;
        o.coin += 10;
        this.#gate(c, o.coin >= POOR ? '“That is more than most of them give who live here. I will say so, up there.”' : 'A basket comes down on a rope, and goes up again.');
      }] }); // prettier-ignore
    if (o.asked < this.date || fresh)
      lines.push({ act: ['Ask whether you may come in again', () => {
        o.asked = this.date;
        if (!fresh && sum < o.need) return this.#gate(c, sum > 0.6 * o.need ? '“Not yet, they say. But they talked about it.”' : '“They laughed. Then they said no.”'); // prettier-ignore
        const { record } = this.city(c.side);
        this.city(c.side).out = null;
        for (const r of record) r.w *= 0.5;
        this.#calms(c, 0);
        g.ledger.note('let back', this.date, c.at.x, c.at.z, { by: c.side, to: 'you', w: 2 });
        this.#page(`The gate of ${c.title}`, [{ text: '“You can come in.” The grille goes up, a hand at a time. “Keep to the right on the ramps. And keep your hands where people can see them.”' }], undefined); // prettier-ignore
      }] }); // prettier-ignore
    this.#page(`The gate of ${c.title}`, lines, undefined);
  }

  // ================================================================ every frame
  hands(st) {
    const l = [];
    if (this.g.crowd.hunted || st.savage) return l;
    this.#gates(st, l);
    this.#doors(st, l);
    const { asked } = this,
      o = asked && this.#guard(asked);
    if (o && D(o, st) < 5) l.push({ d: 0.2, label: `Go with ${o.p.name ?? 'the guard'}`, stay: true, act: () => {
      this.asked = null;
      this.g.shell.blink(() => this.trial(asked.side));
    } }); // prettier-ignore
    return l;
  }
  #guard({ side, id }) {
    return this.#home(side)?.people.list.find(o => o.p.id === id && !o.dead) ?? null;
  }
  // Inside the wall of a city that has something to ask them: the first guard who sees them says so. Whoever goes along goes by themselves; whoever does
  // not is fetched.
  #streets(dt) {
    const { g } = this,
      { st } = g,
      c = g.cities.find(c => c.built && D(c.at, st) < c.site.most + 5),
      due = c && !this.reigns(c.side) && this.kept.cities[c.side]?.known.some(x => x.case);
    if (!due || g.shell.sheet) return void (this.asked = null);
    if (this.asked) {
      const o = this.#guard(this.asked);
      if (!o) return void (this.asked = null);
      if (o.fray) return;
      this.asked.t += dt;
      if (this.asked.t < 14 && D(o, st) < 16) return;
      this.asked = null;
      this.pause = 40;
      c.alert = 40;
      const l = c.people.list.filter(q => q.p.job === 'guard' && !q.dead && D(q, st) < 34).sort((a, b) => D(a, st) - D(b, st)); // prettier-ignore
      for (const q of l.slice(0, 3)) c.people.rouse(q, 'fight');
      if (l.length) g.hint('“Then we do it the other way.”', 5);
      return;
    }
    if ((this.pause = Math.max(0, (this.pause ?? 0) - dt)) > 0) return;
    const o = c.people.list.find(o => o.p.job === 'guard' && !o.dead && !o.fray && o.doing !== 'asleep' && D(o, st) < 13 && Math.abs(o.y - st.y) < 3 && sight(o, st, { dark: g.craft.dark() }) > 0.25); // prettier-ignore
    if (!o) return;
    this.asked = { side: c.side, id: o.p.id, t: 0 };
    const x = this.kept.cities[c.side].known.find(x => x.case),
      k = this.#cases(c.side).find(x.case),
      who = k && this.#cases(c.side).is(k.to)?.name;
    g.hint(`“You. Stand still. ${who ? `${who} has been to the judge about you.` : 'The judge wants to see you.'} Are you coming, or do I have to carry you?”`, 9); // prettier-ignore
  }
  update(dt, playing) {
    const { g, sim } = this;
    if (playing) this.#streets(dt);
    if (!playing || !sim || g.st.out || (this.wait -= dt) > 0) return;
    this.wait = 0.5;
    const { village: v, st } = g,
      here = v.within(st.x, st.z, 95);
    if (!here || !v.world) return void (this.shout = 0);
    const { charge, s } = sim;
    if (this.banished) this.#driven(v);
    else if (charge && this.said !== charge.e) {
      const o = this.seen(24);
      if (!o || !v.b.knows('p' + (o.p.id - FIRST), charge.e)) return;
      this.said = charge.e;
      g.hint(
        `“You there! They want you before ${v.b.get(v.L.judge()).name}, over ${this.#noun(charge.of)}.”`,
        7,
      );
    } else if (s.court?.to === v.L.rest.you && s.court.e !== this.told && v.b.day - s.court.day < 40) {
      // decided while they were away
      this.told = s.court.e;
      if (s.court.kind !== 'banished' && this.seen(24)) g.hint(`“You did not come, so it was decided without you.${s.court.kind === 'warned' ? ' You have been warned.' : ' You will have to pay for it.'}”`, 7); // prettier-ignore
    }
  }
  // Not wanted here, and somebody has seen it.
  #driven(v) {
    const { g } = this,
      l = g.woods.people.list.filter(o => o.p.id >= FIRST && !o.dead && o.doing !== 'asleep'),
      by = this.seen(g.craft.dark() > 0.5 ? 9 : 22),
      name = by && 'p' + (by.p.id - FIRST);
    if (!by || !v.b.is(name) || v.L.feel(name, v.L.rest.you) > 0.3) return void (this.shout = 0);
    const men = l.filter(o => (o.p.job === 'guard' || (o.p.bold > 0.5 && o.world.age(o.p) > 17 && o.world.age(o.p) < 55)) && D(o, g.st) < 45 && v.L.feel('p' + (o.p.id - FIRST), v.L.rest.you) < 0.3); // prettier-ignore
    if (!this.shout) {
      this.shout = 0.01;
      this.sim.comesBack(name);
      return g.hint(`“${['That is the one they sent away!', 'You are not to be here! Somebody, come!', 'They are back! Look, they are back!'][v.b.day % 3]}”`, 6); // prettier-ignore
    }
    if ((this.shout += 0.5) > 7)
      for (const o of men.slice(0, 3)) if (!o.fray) g.woods.people.rouse(o, 'fight');
  }
  // Is there any place that has sent them away?
  get sent() {
    return !!this.banished || this.g.cities.some(c => this.kept.cities[c.side]?.out);
  }
  // What is known of them, for the page about oneself.
  notes() {
    const l = [],
      { sim } = this;
    if (sim) {
      const o = this.banished,
        n = (sim.s.record[this.L.rest.you] ?? []).length;
      if (o) l.push({ text: 'You have been sent away from Birchholt and Ashcote.', small: `${this.#stands(sim.stands(this.L.rest.you))}${this.others()}`, mark: -0.8 }); // prettier-ignore
      else if (sim.charge) l.push({ text: 'You are to answer for something in Birchholt.', small: `${up(this.#noun(sim.charge.of))}. Whoever speaks for the place will hear you.`, mark: -0.4 }); // prettier-ignore
      else if (n) l.push({ text: `You have been found guilty ${n === 1 ? 'once' : `${n} times`} in Birchholt.`, small: sim.counts > 1.6 ? 'Once more, and they will send you away.' : 'It fades, if nothing is added to it.', mark: -0.2 * Math.min(3, sim.counts) }); // prettier-ignore
    }
    for (const c of this.g.cities) {
      const o = this.kept.cities[c.side];
      if (o?.out) l.push({ text: `You have been sent away from ${c.title}.`, small: `Their gates stay shut to you. ${this.amends(c.side) >= o.out.need ? 'It may have been long enough. You could ask at the gate.' : 'Time helps, and coin for their poor, and whatever good they hear of you.'}`, mark: -0.8 }); // prettier-ignore
      else if (o?.known.length) l.push({ text: `${c.title} knows of ${many(o.known.length, 'thing')} you did.`, small: 'You can wait for whoever they send, or give yourself up at a gate. That speaks for you.', mark: -0.4 }); // prettier-ignore
    }
    return l;
  }
}

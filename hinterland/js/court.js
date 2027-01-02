// The court of a city as one meets it: the treasurer on the top terrace, the keeper before the granary, the warden at the gate. Who they are, what they
// take and whom they obey is base/court.js; here they get a place to stand, a voice, and a page on which the traveller can give, ask, carry, tell and threaten.
// Nothing is offered that is not so: the sack comes out of the granary, a secret is one that somebody really has.
import { hash } from 'base/random.js';
import { Parley } from 'base/parley.js';
import { POSTS } from 'base/court.js';
import { CALLS, WAYS, kept, land } from 'base/faraway.js';
import { DYES } from 'base/looks.js';
import { GEAR } from 'base/crowd.js';
import { YEAR } from 'base/world.js';
import { wind } from './asking.js';
import { court } from './greats.js';
import { SOFT, says, talk, page, wed } from './salon.js';

const GIFT = 10,
  SWAY = 20,
  SECRET = 8,
  many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`,
  cap = s => s[0].toUpperCase() + s.slice(1);
// In how long a row people stand for bread on the market in the morning: the poor of the city's thousand, from FIRST on.
const FIRST = 930;
// The row for bread: how many places it is long, and how far apart they stand.
export const ROW = 9,
  STEP = 0.85;
// Which of the city's thousand they are, what they wear, and where they are by day: at which place of the plan, how far across it and how far out from its
// front (for the seat: from the throne), and what they do there.
export const COURT = {
  985: { role: 'ear', dye: 13, at: ['seat', 1.5, 0.4, 'idle-listening'] },
  986: { role: 'coin', dye: 4, at: ['seat', 6.2, 4.6, 'idle-foldarms'] },
  987: { role: 'judge', dye: 15, at: ['seat', -6.4, 4.2, 'idle-subtle'] },
  988: { role: 'grain', dye: 9, at: ['granary', 3.3, 1.2, 'idle-foldarms'] },
  989: { role: 'roads', dye: 7, at: ['gate', 1.8, -24, 'idle-listening'] },
  982: { role: 'giver', dye: 3, at: [null, 0, 0, 'interact'] },
  981: { role: 'mate', dye: 11, at: ['seat', -4.7, 0.6, 'idle-subtle'] },
  984: { role: 'regent', dye: 6, at: ['seat', -1.5, 0.4, 'idle-foldarms'] },
};
const BY = Object.fromEntries(Object.entries(COURT).map(([i, o]) => [o.role, { ...o, i: +i }]));

export class Hall {
  constructor(city) {
    this.city = city;
    this.open = null; // whose page it is: a post
    this.leaf = null;
  }
  get court() {
    return this.city.trade?.court(this.city.side);
  }
  get g() {
    return this.city.g;
  }
  has(role) {
    if (SOFT.includes(role)) return this.court?.soft[role]; // no post, and listened to all the same (salon.js)
    return role === 'regent' ? this.court?.regent : role in POSTS ? this.court?.holder(role) : null;
  }
  // Somebody who is regent and has a post besides stands beside the child.
  here(role) {
    const p = this.has(role);
    return p && (role === 'regent' || p !== this.court.regent) ? p : null;
  }
  // Where on the market bread can be given out: with room for a row of people that is in nobody's way, neither a stall's nor of whatever stands in the middle.
  // room(x, z): how far it is to the edge of the market, or false outside. { x, z, yaw }, looking along the row.
  static dole(site, stalls, room) {
    const M = site.place('market'),
      R = Math.hypot(M.wide, M.deep) / 2;
    let best = { x: M.x, z: M.z, yaw: M.yaw, v: -9 };
    for (let i = 0; i < 260; i++) {
      const a = hash(i, 1, 1604) * 6.283,
        r = R * Math.sqrt(hash(i, 2, 1604)),
        yaw = hash(i, 3, 1604) * 6.283,
        x = M.x + r * Math.cos(a),
        z = M.z + r * Math.sin(a);
      let v = 9;
      for (let n = 0; n <= ROW && v > best.v; n += 1.5) {
        const px = x - Math.sin(yaw) * STEP * n,
          pz = z - Math.cos(yaw) * STEP * n;
        v = Math.min(v, room(px, pz) || -9, Math.hypot(px - M.x, pz - M.z) - 5, ...stalls.map(s => Math.hypot(s.x - px, s.z - pz) - 1.6)); // prettier-ignore
      }
      if (v > best.v) best = { x, z, yaw, v };
    }
    return best;
  }
  static spot(m, k, slot, make, { site, dole, offices }) {
    if (m.role === 'giver') {
      const part = (((k * slot) % 1) + 1) % 1,
        night = part > 0.66 && part < 0.97;
      return make(dole.x, dole.z, night ? 'in' : BY.giver.at[3], { in: night, yaw: dole.yaw, gear: GEAR.basket }); // prettier-ignore
    }
    const part = (((k * slot) % 1) + 1) % 1,
      [kind, u, v, act] = BY[m.role].at,
      sits = m.role === 'judge' && offices?.today(part) === 'court' && offices.door('court'),
      night = part > 0.66 && part < 0.97,
      p = site.place(kind),
      G = site.gates[0],
      [x, z] = p ? site.from(p, u, v + (kind === 'seat' ? court(p).throne : p.deep / 2)) : G.at(v, u),
      f = sits && offices.front('court');
    // on the day on which people are heard, the judge is where they are heard, a step before the one who writes and the one with the spear
    if (f) {
      const [c, n] = [Math.cos(sits.yaw), Math.sin(sits.yaw)];
      return make(f[0] - 0.28 * c + 0.55 * n, f[1] + 0.28 * n + 0.55 * c, 'idle-listening', { yaw: sits.yaw + Math.PI, via: sits.via }); // prettier-ignore
    }
    const o = kind === 'seat' ? { via: [site.from(p, 0, p.deep / 2 + 0.8)], place: 'seat' } : {};
    return make(x, z, night ? 'in' : act, { in: night, yaw: (p ?? G).yaw + Math.PI, ...o });
  }
  // Somebody who stands in the row for bread, in the first half of the day, while there is somebody who gives it. null for everybody else.
  row(m, part, make) {
    const n = m.i - FIRST;
    if (n < 0 || n >= ROW || part > 0.45 || !this.here('giver')) return null;
    const { x, z, yaw } = this.city.dole,
      a = 0.5 * Math.sin(n * 0.45) - 0.2, // no row of people was ever straight
      v = 0.5 + STEP * (n + 1),
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    return make(x - s * v + c * a, z - c * v - s * a, n % 3 ? 'idle-a' : 'idle-listening', { yaw: yaw + Math.PI }); // prettier-ignore
  }
  // The names of today for the bodies of the city's thousand.
  update(folk) {
    const { court } = this;
    if (!court) return;
    this.#dress(folk);
    for (const role in BY) {
      const m = folk[BY[role].i],
        p = this.here(role);
      if (!m) continue;
      if (!m.post) {
        m.post = true;
        if (role === 'judge') m.hood = 0; // there is a wig
        Object.assign(m.p, { rank: 1, trade: role === 'coin' || role === 'judge' ? 'reckoner' : 'landlord' }); // what they wear (base/clothes.js)
      }
      m.gone = !p;
      if (!p || m.p.name === p.name) continue;
      Object.assign(m.p, {
        name: p.name,
        dye: BY[role].dye,
        born: -court.age(p),
        grows: p.grows,
        hues: p.hues,
        health: 1,
        dead: false,
      });
      delete this.city.dead[m.i];
    }
    const r = folk[999];
    if (r) Object.assign(r.p, { rank: 1, trade: 'leader', ...(court.ruler?.hues !== undefined && { hues: court.ruler.hues }) }); // prettier-ignore
  }

  // What is worn at this court, and how far that has got in the streets (base/fashion.js): looked at once a day, or when somebody else has the seat.
  #dress(folk) {
    const { court, city } = this,
      { fashion: F, ruler: R } = court,
      W = (city.world.style ??= { set: {}, own: [990, 991, 992, 993].map(i => folk[i]?.p.id) }),
      l = [[999, R], [998, court.holder('guard')], ...Object.keys(BY).map(r => [BY[r].i, this.here(r)])], // prettier-ignore
      now = `${F.day}:${l.map(([, p]) => p?.id).join()}`;
    W.mode = F.mode;
    if (this.now === now) return;
    this.now = now;
    for (const [i, p] of l) {
      const id = folk[i]?.p.id,
        set = p && !p.you ? F.set(p) : undefined;
      if (JSON.stringify(set) !== JSON.stringify(W.set[id])) W.set[id] = set; // the same object while nothing has changed
    }
  }

  // ---------------------------------------------------------------- what is said
  #line(p, l, n = 0) {
    return l[Math.floor(hash(p.name.length * 31 + Math.floor(this.city.now), n, 1601) * l.length)];
  }
  says(role, n) {
    const { court } = this,
      p = this.here(role),
      { c, S } = court ?? {};
    if (!p) return null;
    if (SOFT.includes(role)) return says(court, role, p)[n % 2];
    const R = S.ruler?.name ?? 'nobody',
      strong = role !== 'regent' && court.hold(role) > 0.6,
      sly = p.greed > 0.55 && p.greed > p.just;
    const l = {
      regent: [`${R} is ${court.ruler ? Math.floor(court.age(court.ruler)) : "young"}. Until that is a better number, you may speak to me.`, 'It is a great deal of work, and I would give it up tomorrow. Not today.'],
      ear: [strong ? `${R} is resting. I will say you were here, if it seems useful.` : 'Wait there. I will ask whether you can be heard.', sly ? 'Everybody tells me things. I never ask them to.' : 'I write down who comes. It is a long book, and most of it is weather.'],
      coin: [c.unpaid > 3 ? 'The guard has been told Thursday. I did not say which.' : c.chest < 15 ? 'There is enough. There is enough if nobody asks.' : 'Every coin is counted twice.', sly ? 'Twice, by me.' : 'The second time by somebody who does not like me. It works very well.'],
      grain: [c.held ? 'The granary is shut. There are reasons. They have been written down.' : court.N.stock.food < 40 ? 'I can see the floor. I had hoped not to see it before spring.' : 'Bread for the city. It leaves by the front door, with a porter under it.', sly ? 'There are rats. You would not believe what they can carry.' : 'I sleep above it. One hears a mouse.'],
      judge: [p.just > 0.6 ? 'Tell it in the order in which it happened.' : 'It depends on who did it.', sly ? 'I am open to being persuaded.' : 'I have been wrong four times. I can tell you their names.'],
      roads: [S.fear > 0.35 ? 'I would not go out there alone. I would not go out there.' : 'The roads are quiet. Say who told you, if anybody asks.', sly ? 'There is a small thing to pay on carts. It is new. It is quite an old new thing.' : 'Nobody thanks you for a cart that arrives.'],
    }[role]; // prettier-ignore
    return l[n % l.length];
  }
  // What people in the street have noticed. Only what can be seen from the street, and some of them draw the wrong thing from it.
  gossip(m, n) {
    const { court } = this;
    if (!court || hash(m.i, n + Math.floor(this.city.now / 3), 1602) > 0.4) return null;
    const { c, S } = court,
      R = court.ruler,
      q = court.regent,
      l = [];
    if (m.job === 'guard' && c.unpaid > 3)
      return this.#line(m.p, [`${Math.min(99, Math.floor(c.unpaid))} days. That is how long we have been guarding this for nothing.`, 'Whoever pays us, that is who we guard. I never said that.'], n); // prettier-ignore
    if (q) l.push(`${R?.name} has the seat, and ${q.name} has the city. It is only until ${R?.name} is grown.`, `They measured the little one against the door again. ${q.name} did not come to look.`); // prettier-ignore
    const B = court.who(c.behind?.id);
    if (B && c.behind.seen > 0.5) l.push(`If you want something, don't ask ${R.name}. Ask ${B.name}. Everybody does.`, `${R.name} says it, and then they all look at ${B.name}.`); // prettier-ignore
    else if (B && c.behind.seen > 0.15) l.push(`There was a light at ${B.name}'s until morning. People going in and out. Not at ${R.name}'s.`); // prettier-ignore
    if (c.held && this.city.now - c.held.day > 2) l.push('My cousin carries for the granary. It is full, he says. So where is the bread?', `They say there is no grain. ${R?.name ?? 'Nobody'} says so too, and looks surprised.`); // prettier-ignore
    for (const k in POSTS) {
      const p = court.holder(k);
      if (p?.took > 14)
        l.push(`${p.name} has had the roof done, in slate. Being ${POSTS[k].title} must be a fine thing.`);
      if (k !== 'guard' && p && court.ruler && p !== q && p.house === court.ruler.house) l.push(`${p.name} is ${POSTS[k].title} now. A cousin, or something like it. They looked everywhere, and there one was.`); // prettier-ignore
    }
    this.city.yoke?.lines(l, m);
    talk(court, l);
    this.#seen(l);
    this.#far(l, m);
    const reign = c.reigns.at(-1);
    if (reign?.paid && this.city.now - reign.from < 40) l.push(`${reign.maker ?? 'Somebody'} put ${reign.name} up there. It was not done for love.`); // prettier-ignore
    if (!S.ruler) {
      const o = court.claimants()[0]?.p;
      if (o) l.push(`They are up there now, deciding. ${court.age(o) < 15 ? `${o.name} is ${Math.floor(court.age(o))}. Whoever likes that likes it for a reason.` : `${o.name} thinks it is ${o.name}.`}`); // prettier-ignore
    }
    return l.length ? this.#line({ name: m.p.name + m.i }, l, n) : null;
  }

  // What they have on, up there, and who does not.
  #seen(l) {
    const { court } = this,
      { fashion: F, ruler: R } = court,
      { s } = F;
    if (!R) return;
    const { beard, hue } = s.law;
    if (beard)
      l.push(
        {
          shaven: `I had that beard for eleven years. ${R.name} has had the city for less than that.`,
          'guard bearded': 'You can tell the new guards. It itches, and they are not allowed to scratch.',
          'guard only': `If it has a beard, it stands beside ${R.name}. If it does not, you can talk to it.`,
        }[beard.kind],
      );
    if (beard?.known) l.push(`${beard.known} was told about the beard. ${beard.known} said yes, and went home, and nothing happened.`); // prettier-ignore
    if (hue) l.push(`My good coat is ${DYES[hue.what][0]}. It was my good coat.`);
    if (F.crown !== null) l.push(`${s.crown.by} had that crown made. ${s.pomp > 0.6 ? 'I counted the stones, until the guard asked what I was counting.' : 'Close by it is smaller.'}`); // prettier-ignore
    if (s.pomp > 0.6) l.push(court.N.hunger > 0.3 ? 'I looked at the hem, when they went by. That hem is a winter of bread.' : 'They went by all in one colour, like a row of beans.'); // prettier-ignore
    const b = F.borrowed.find(b => b.what !== 'metal');
    if (b) l.push(b.what === 'form' ? `${b.p.name} has the same beard as ${b.from} now. Shorter, to be polite.` : `${b.p.name} used to dress quite differently. That was before ${b.from}.`); // prettier-ignore
    const W = s.of[R.id];
    if (W?.turn?.why === 'against') l.push(`${W.turn.from} would never have gone about like that. I think that is why ${R.name} does.`); // prettier-ignore
  }

  // What is done up there as in a far land somebody came from, and down here or not (base/manners.js). Whoever speaks knows only what goes round.
  #far(l, m) {
    const { court } = this,
      { ways: F, lord: R } = court,
      { s, only } = F,
      o = F.root(R),
      last = s.came.at(-1),
      their = w => WAYS[w].seen,
      our = w => their(w).replace(/\bthemselves\b/g, 'ourselves').replace(/\btheir\b/g, 'our').replace(/\bthem\b/g, 'us').replace(/\bthey\b/g, 'we'); // prettier-ignore
    if (o && !o.gen)
      l.push(`${R.name} came here alone, from ${o.said}. Now it is ${R.name} who says who may come in.`, `They say ${R.name} ${CALLS[s.came.find(x => x.id === R.id)?.call ?? 'sword'].some}. Nobody asks up there.`); // prettier-ignore
    else if (o) l.push(`${R.name}? Born here. But one of them came from ${o.said}, and you can tell.`);
    if (s.law) l.push(`We are all to do it now, by order. People who ${their(s.law.way)}, that is us. My mother would have laughed.`); // prettier-ignore
    if (s.apart && only.length)
      l.push(`Up there they ${their(only[0])}. Down here nobody does. It is two cities with one wall round them.`, `My sister washes for one of the great houses. They ${their(only.at(-1))}, she says, all of them, and look at you if you don't.`); // prettier-ignore
    else if (only.length) l.push(`Have you heard? At court they ${their(only[m.i % only.length])} now.`);
    const ours = s.ours.at(-1);
    if (ours) l.push(ours.by === R?.name ? `We ${our(ours.way)} here now. ${ours.by} does, so my neighbour does, so I do.` : `Here we ${our(ours.way)}. ${court.trade.day - ours.day > 2 * YEAR || !ours.by ? 'We always have.' : `That is from ${ours.by}'s time.`}`); // prettier-ignore
    if (last && court.trade.day - last.day < 60 && court.who(last.id)) l.push(`There is somebody new at court, ${last.name}, from ${land(last.land).said}. Came on foot.`); // prettier-ignore
  }

  // ---------------------------------------------------------------- a word with one of them
  hands(st, l) {
    const { city, court } = this;
    if (!court || city.office('ruler')?.you) return;
    for (const [role, i] of [...Object.keys(BY).map(r => [r, BY[r].i]), ['guard', 998]]) {
      const m = city.folk[i],
        p = role === 'guard' ? court.holder('guard') : this.here(role);
      if (!m || !p || m.p.dead) continue;
      const o = city.people.list.find(o => o.p === m.p && !o.dead);
      if (!o) continue;
      const d = Math.hypot(o.x - st.x, o.z - st.z);
      if (d < 3) l.push({ d: d * 0.4, label: `Talk to ${p.name}`, act: () => this.meet(role) });
    }
  }
  meet(role) {
    this.leaf ??= new Parley({
      title: () => this.has(this.open)?.name ?? 'Nobody',
      lines: () => this.#page(),
      onShut: () => this.g.shell.play(),
    });
    this.open = role;
    this.answer = null;
    this.who = false;
    this.g.shell.aside(this.leaf);
  }
  title(role) {
    if (SOFT.includes(role)) return role === 'mate' ? wed(this.has(role)) : 'who gives out the bread';
    return role === 'regent' ? 'regent' : POSTS[role].title;
  }
  #page() {
    const { court, open: role, g } = this,
      p = this.has(role),
      { st } = g,
      l = [];
    if (!p) return [{ text: 'There is nobody here any more.' }];
    const { c } = court,
      Y = court.yours,
      likes = Y.likes[p.id] ?? 0,
      h = court.house(p),
      years = Math.floor((court.trade.day - (p.since ?? court.trade.day)) / YEAR),
      say = t => l.push({ text: t }),
      act = (label, f) =>
        l.push({
          quiet: true,
          act: [
            label,
            () => {
              this.answer = f();
              this.leaf.start();
            },
          ],
        }),
      pay = n => (st.bag.coin -= n),
      { trade } = court;
    if (SOFT.includes(role)) return (page(this, role, p, { l, say, act, st }), l);
    l.push({
      text: `${cap(this.title(role))} of ${this.city.title}${years > 0 ? `, for ${many(years, 'year')} now` : ''}. Of the house of ${h.name}${court.ruler && h.id === court.ruler.house ? ', as the ruler is' : ''}.`,
      small: role !== 'regent' && court.hold(role) > 0.6 ? `Whoever comes in with a paper looks at ${p.name} first.` : undefined, // prettier-ignore
      mark: likes,
    });
    const o = court.ways.root(p),
      w = kept(court.ways.of(p)?.has, 0.3).find(w => o || !(court.ways.s.low[w] > 0.6));
    if (o || w) say(`${o ? (o.gen ? `One of ${p.name}'s family came from ${o.said}.` : `${p.name} came from ${o.said}, alone.`) : ''}${w ? ` ${court.ruler && !o && court.ways.much(court.ruler, w) ? `As ${court.ruler.name} does, ${p.name} is one of those who` : 'They are people who'} ${WAYS[w].seen}.` : ''}`.trim()); // prettier-ignore
    say(this.answer ?? `“${role === 'guard' ? 'You want something. Say it standing.' : this.says(role, 0)}”`);
    // ---- somebody who belongs to their house
    const M = this.city.bonds?.asked(h.id);
    if (M && st.bag.coin >= M.price)
      act(`Buy ${M.name} free${M.n > 1 ? `, and the ${M.n - 1} who live there too` : ''}: ${M.price}`, () => {
        if (!court.bound.buys(M.id, 'you', M.price))
          return `“${M.name}? There is nobody here of that name now.”`;
        pay(M.price);
        this.city.bonds.looks();
        return `${p.name} has to ask who that is. Then it is written down, and sanded, and you are given the paper. “You will find that they come back,” says ${p.name}. “They do not know how to buy bread.”`;
      });
    if (M?.alone && trade.brought.room && st.bag.coin >= M.alone)
      act(`Buy ${M.name}${M.n > 1 ? ' alone' : ''}, and take them with you: ${M.alone}`, () => {
        if (!trade.belongs.leads(M.id, 'bought')) return `“${M.name} cannot be spared. There are children there.”`; // prettier-ignore
        pay(M.alone);
        this.city.bonds.looks();
        this.g.along.sold();
        return `“What do you want with them?” asks ${p.name}, and does not wait for it. ${M.name} is fetched, and has brought a spoon.`;
      });
    for (const m of this.g.along.here(this.city)) {
      const L = trade.belongs.lords().find(l => l.kind === 'house' && l.id === h.id && l.side === court.side),
        n = trade.belongs.pays(m, L);
      if (n > 0)
        act(`Leave ${m.n} with the house of ${h.name}, for ${n} coin`, () => {
          if (!trade.belongs.sells(m, L)) return '“Not today.”';
          st.bag.coin += n;
          this.city.bonds.looks();
          return m.said === 'bound' ? `“They can begin at noon,” says ${p.name}. “That is when there is bread.”` : `${m.n} looks from you to ${p.name} and back. “You said that you would find me something.” “They have,” says ${p.name}.`; // prettier-ignore
        });
    }
    if (M && st.bag.coin < M.price)
      say(`You ask what ${M.name} would cost. It is ${M.price}, and you have ${Math.floor(st.bag.coin)}.`);
    // ---- a letter
    const L = Y.letter;
    if (L?.to === p.id)
      act('Hand over the letter', () => {
        Y.letter = null;
        if (L.open) {
          court.pleases(p, -0.3);
          return `${p.name} turns it over, and looks at the wax, and at you. “Thank you,” ${p.name} says, very politely. There is no coin.`;
        }
        st.bag.coin += 3;
        court.pleases(p, 0.2);
        if (court.who(L.from)) {
          court.pleases(court.who(L.from), 0.15);
          court.binds(court.who(L.from).house, p.house, 0.15);
        }
        return `${p.name} reads it by the window, and burns it. You get three in coin, and are not asked your name.`;
      });
    else if (!L && likes >= 0 && role !== 'regent') {
      const others = Object.keys(POSTS).map(k => court.holder(k)).filter(q => q && q !== p && q !== court.regent && q.house !== p.house), // prettier-ignore
        q = others[Math.floor(hash(Math.floor(trade.day), p.born, 1603) * others.length)];
      if (q)
        act('Is there anything to carry?', () => {
          Y.letter = {
            from: p.id,
            to: q.id,
            name: p.name,
            day: Math.floor(trade.day),
            true: p.took > 6 ? 1 : 0,
          };
          return `A letter, folded small, with wax on it. “For ${q.name}, the ${POSTS[court.post(q)].title}. Into the hand. If you are asked, it is about a horse.”`;
        });
    }
    // ---- the seat is empty
    if (!trade.s.sides[this.city.side].ruler && role !== 'regent') {
      const all = court.claimants().slice(0, 5),
        lean = court.leaning(p);
      say(
        c.sway?.[p.id]
          ? `“It is settled, as far as I am concerned. ${court.who(c.sway[p.id])?.name ?? 'Well'}. We did not speak.”`
          : `“They will want to know what I think, about the seat. I think ${lean?.name ?? 'nothing yet'}. I can think again.”`,
      );
      if (!c.sway?.[p.id] && p.greed > 0.3 && st.bag.coin >= SWAY)
        for (const o of all)
          if (o.p !== lean)
            act(
              `Put ${SWAY} in coin on the table, and say ${o.p.name}${court.age(o.p) < 15 ? `, who is ${Math.floor(court.age(o.p))}` : ''}`,
              () => {
                // prettier-ignore
                pay(SWAY);
                court.house(p).coin += SWAY;
                court.sways(p, o.p);
                this.#bribed(p, SWAY);
                return `The coin is not looked at. After a while it is not there. “${o.p.name},” says ${p.name}. “Why not?”`;
              },
            );
    }
    // ---- something for them
    if (st.bag.coin >= GIFT)
      act(`Give ${p.name} ${GIFT} in coin`, () => {
        if (p.just > 0.62 && p.greed < 0.45) {
          court.pleases(p, -0.1);
          return `“Pick that up,” says ${p.name}. “Now go out, and come in again, and we will say that you have just arrived.”`;
        }
        pay(GIFT);
        court.house(p).coin += GIFT;
        court.pleases(p, 0.15 + 0.35 * p.greed);
        this.#bribed(p, GIFT);
        return p.greed > 0.6 ? '“For the poor,” says somebody who is wearing two rings on one finger.' : `${p.name} hesitates, and then does not.`; // prettier-ignore
      });
    // ---- something for you
    if (likes >= 0.35) this.#favours(role, p, act, court, st);
    // ---- what you know
    for (const id of Y.knows) {
      const q = court.who(id),
        k = q && court.post(q);
      if (!k || q.took < 1) continue;
      if (q === p)
        act(`Say that you know what ${p.name} has taken`, () => {
          const n = Math.floor(Math.min(20, h.coin * 0.3));
          Y.knows = Y.knows.filter(i => i !== id);
          court.pleases(p, -1);
          if (p.bold > 0.6 && court.hold(role) > 0.4) {
            trade.want(this.city.side, 'you', 2.5, st.x, st.z);
            return `“Then there are two of us,” says ${p.name}, and calls the guard by name. It would be well to be somewhere else.`;
          }
          h.coin -= n;
          st.bag.coin += n;
          return `It is very quiet. ${n} in coin. “You will not come again,” says ${p.name}. It is not a question.`;
        });
      else if (role === 'regent' || role === 'judge')
        act(`Say what ${q.name} has taken`, () => this.#tells(q, k, p));
    }
    return l;
  }
  // Whoever rules can be told too, at the seat (city.js offers it).
  tellable(st, l) {
    const { court, city } = this;
    if (!court?.ruler || court.regent || city.office('ruler').you) return;
    const o = city.people.list.find(o => o.p === city.folk[999]?.p && !o.dead);
    if (!o || Math.hypot(o.x - st.x, o.z - st.z) > 5) return;
    for (const id of court.yours.knows) {
      const q = court.who(id),
        k = q && court.post(q);
      if (k && q.took >= 1) return l.push({ d: 0.8, label: `Say what ${q.name} has taken`, act: () => this.g.hint(this.#tells(q, k, court.ruler), 9) }); // prettier-ignore
    }
  }
  #tells(q, k, p) {
    const { court, g } = this,
      Y = court.yours,
      what = court.accuse(k, 'you', null);
    Y.knows = Y.knows.filter(i => i !== q.id);
    court.pleases(q, -1);
    if (what === 'nothing' || what === 'warned')
      return `${p.name} thanks you, and writes nothing down. By evening ${q.name} will have heard who said it.`;
    if (what === 'refused') {
      court.trade.want(court.side, 'you', 3, g.st.x, g.st.z);
      return `${q.name} is sent for, and told to go. ${q.name} stays where they are. Nobody moves. Then everybody looks at you.`;
    }
    g.st.bag.coin += 10;
    if (court.who(p.id)) court.pleases(p, 0.4);
    return what === 'fined'
      ? `The books are fetched. ${q.name} pays it back, in front of everybody, and counts slowly. There is ten for you.`
      : `The books are fetched. Before the bell ${q.name} is no longer ${POSTS[k].title}. There is ten for you, and a house that will remember your face.`;
  }
  #favours(role, p, act, court, st) {
    const { trade, c } = court,
      { side, at } = this.city,
      heat = trade.s.wanted[side]?.you,
      cost = n => court.pleases(p, -n);
    if ((role === 'guard' || role === 'judge') && heat?.heat > 0.3)
      act('Ask for your name to be forgotten', () => {
        heat.heat *= 0.25;
        cost(0.3);
        return `“What name?” says ${p.name}.`;
      });
    if (role === 'grain' && court.N.stock.food > 12)
      act('Ask for a sack, by the back door', () => {
        court.N.stock.food -= 4;
        p.took += 2;
        st.bag.food += 8;
        cost(0.2);
        return 'It is on the step when you go round. Eight of food. Nobody has put it there.';
      });
    if (role === 'roads')
      act('Ask who is waiting out there', () => {
        const G = [...trade.s.gangs].sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0]; // prettier-ignore
        cost(0.1);
        return G ? `“${G.name}. ${cap(wind(at, G))} of here, ${G.men.length} of them, the last time anybody counted. ${p.greed > 0.6 ? 'They are quite regular people.' : 'I have asked for guards.'}”` : '“Nobody. I looked twice, because I did not believe it either.”'; // prettier-ignore
      });
    if (role === 'ear' && st.bag.coin >= SECRET) {
      const Y = court.yours,
        q = Object.keys(POSTS).map(k => court.holder(k)).find(q => q && q !== p && q.took > 6 && !Y.knows.includes(q.id) && !court.kin(p, q)); // prettier-ignore
      act(`Ask what is said about the others: ${SECRET}`, () => {
        st.bag.coin -= SECRET;
        cost(0.1);
        if (!q) return '“About the others? That they are honest. I was as surprised as you are.”';
        Y.knows.push(q.id);
        return `“${q.name}, the ${POSTS[court.post(q)].title}. About ${Math.round(q.took)} in all, so far. I have no idea why I say this to you.”`;
      });
    }
    void c;
  }
  #bribed(p, n) {
    const { court, city } = this;
    court.trade.note('bribed', { x: city.at.x, z: city.at.z }, { by: 'you', to: city.side, name: p.name, n, quiet: 1, w: 1 }); // prettier-ignore
  }
  // For the page about oneself: a letter one carries, and what one knows.
  notes(again) {
    const { court } = this,
      Y = court?.c.yours,
      l = [];
    if (!Y) return l;
    const L = Y.letter,
      to = L && court.who(L.to);
    if (L && !to) Y.letter = null;
    else if (L) {
      l.push({
        text: `You carry a letter from ${L.name} to ${to.name}, at the court of ${this.city.title}.`,
      });
      if (!L.open)
        l.push({
          quiet: true,
          act: [
            'Break the wax',
            () => {
              L.open = 1;
              if (L.true && court.who(L.from) && !Y.knows.includes(L.from)) Y.knows.push(L.from);
              again();
            },
          ],
        });
      else l.push({ text: '', small: L.true ? `“Keep the other book where it is. If somebody asks for it, there is no other book. ${L.name}.”` : `“My sister's girl is fourteen, and can read. If a place should come free. ${L.name}.”` }); // prettier-ignore
    }
    for (const id of Y.knows) {
      const q = court.who(id),
        k = q && court.post(q);
      if (k && q.took >= 1) l.push({ text: `You know that ${q.name}, ${POSTS[k].title} of ${this.city.title}, has been taking what is not theirs.`, small: 'The judge would like to hear it, or whoever rules. So would they.' }); // prettier-ignore
    }
    return l;
  }
}

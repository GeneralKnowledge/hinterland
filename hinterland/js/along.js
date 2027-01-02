// Those who walk with the traveller because they have nowhere else to be (base/brought.js): how one sees them, and what can become of them. They are taken to a city, where a bed and work can
// be found for them, or nothing is found and they are left there; or to sworn brothers who are looking for somebody (brothers.js), or to a door with a red lantern (lantern.js).
//   walks             for following.js: [{ key, p, world, x, z }]
//   from(p, m)        m comes along from now on, and was p until now, if they were to be seen
//   here(city)        those who are beside the traveller, in that city
//   hands, page       talking to them, and to those in the streets who might come along
// Nothing is kept here. Whoever is not grown can be helped and can go home, and nothing else is offered: base/brought.js asks that again.
import { YEAR } from 'base/world.js';
import { GROWN } from 'base/brought.js';
import { hash } from 'base/random.js';
import { creed, restless } from 'base/bonds.js';
import { BODY } from './residents.js';

const { floor, hypot, max, sin, cos } = Math,
  ROOM = 6, // coin: the first weeks of a room
  HUT = 4,
  SEES = 13, // metres from which a brother knows a face
  any = (l, a, b = 0) => l[floor(hash(a, b, 2171) * l.length)];
export class Along {
  constructor(g) {
    this.g = g;
    this.was = new Map(); // where somebody stood when they came along
  }
  get trade() {
    return this.g.roads.trade;
  }
  get brought() {
    return this.trade.brought;
  }
  get walks() {
    return (this.trade?.brought?.list ?? []).map(m => {
      const { p } = this.#body(m),
        at = this.was.get(m.i);
      return { key: `along ${m.i}`, p, world: this.g.roads.world, ...at };
    });
  }
  #body(m) {
    const b = this.g.roads.body({ id: 'along', side: 'free', kind: 'helpers' }, { i: m.i, n: m.n, tier: 0, hp: m.hp ?? 1 }); // prettier-ignore
    b.party = null;
    b.bound = null;
    b.along = m;
    delete b.p.bound;
    delete b.p.order;
    Object.assign(b.p, { dye: [8, 9, 11][m.i % 3], born: floor(m.born / YEAR) });
    return b;
  }
  from(p, m) {
    const o = p && this.g.roads.people.list.find(q => q.p === p);
    this.was.clear();
    if (o) this.was.set(m.i, { x: o.x, z: o.z });
  }
  sold() {
    this.was.clear();
  }
  // Brothers on the road, or before their gate, know who belongs to them. They take them back, and are civil about it.
  update(dt) {
    if ((this.t = (this.t ?? 0) - dt) > 0) return;
    this.t = 0.7;
    const { g } = this;
    for (const m of this.trade?.brought?.list ?? []) {
      const o = m.of && this.trade.sworn.of(m.of),
        at = o?.seat && g.following.at.get(`along ${m.i}`);
      if (!at) continue;
      const q = g.roads.people.list.find(q => q.p.livery && !q.dead && !q.fray && hypot(q.x - at.x, q.z - at.z) < SEES && g.roads.bodies.get(q.p.id)?.m.sworn === o.id); // prettier-ignore
      if (!q) continue;
      this.brought.caught(m);
      return g.hint(`“${m.n},” says ${q.p.name}, quite gently. “You are a long way from your row.” They take ${m.n} by the arm. Nobody says anything to you.`, 9); // prettier-ignore
    }
  }
  struck(p, m, hurt) {
    m.hp = (m.hp ?? 1) - hurt;
    p.health = max(0, m.hp);
    this.g.roads.world.wrong(p.folk, m.hp <= 0.05 ? -0.25 : -0.1);
    if (m.hp > 0.05) {
      this.brought.home(m); // they have seen enough
      return false;
    }
    this.brought.dies(m, 'you');
    p.dead = this.g.date();
    return true;
  }

  // ---------------------------------------------------------------- in a city
  // The one the traveller is in, or stands before: { id, city, life }. life: its full street, where there is one.
  get town() {
    const { st, cities } = this.g,
      c = (cities ?? []).find(c => hypot(c.at.x - st.x, c.at.z - st.z) < 1200 && c.site.outside(st.x - c.at.x, st.z - c.at.z) < 60); // prettier-ignore
    return c ? { id: c.name, city: c, life: c.street?.street ? c.street : null } : null;
  }
  here(city) {
    return this.town?.city === city ? this.brought.list : [];
  }
  sells(city, m) {
    const r = this.brought.settles(m, city.name, 'sold', { street: { how: 'lantern' } });
    return !!r?.q;
  }
  hands(st) {
    const { g, trade } = this,
      l = [];
    if (!trade || st.savage) return l;
    for (const m of this.brought.list) {
      const o = g.following.at.get(`along ${m.i}`),
        d = o && hypot(o.x - st.x, o.z - st.z);
      // they are behind whoever leads, and answer first only if one turns round to them
      const before =
        d < 4.2 && (-sin(st.yaw) * (o.x - st.x) - cos(st.yaw) * (o.z - st.z)) / max(d, 0.1) > 0.7;
      if (d < 4.2)
        l.push({ d: before ? 0.25 * d : d + 1.2, label: `Talk to ${m.n}`, act: () => this.talk(m) });
    }
    if (!this.brought.room) return l;
    for (const c of g.cities ?? []) {
      const s = c.built && c.street?.street;
      if (!s) continue;
      for (const { m, o } of c.street.walk) {
        if (!m || o.hid || m.rank !== 'doorless') continue;
        const d = hypot(o.x - st.x, o.z - st.z);
        if (d < 2.4) this.#may(l, d, `${c.name}:${BODY + m.id}`, () => this.#poor(s, m.id));
      }
    }
    // in a city, by the colour of their arms
    for (const c of g.cities ?? [])
      for (const q of (c.built && c.people?.list) || []) {
        const d = q.p.bound === undefined || q.dead || q.fray ? 9 : hypot(q.x - st.x, q.z - st.z),
          m = d < 2.4 && c.folk?.find(m => m.p === q.p),
          id = m && c.thousand.mind(m.i);
        if (id && trade.belongs.of(id)) l.push({ d: d + 0.3, label: `Ask ${q.p.name} whose they are`, act: () => g.errands.talk(() => this.#theirs(id, q.p.name)) }); // prettier-ignore
      }
    for (const q of g.edge?.loners?.people?.list ?? []) {
      const at = q.p.at;
      if (!at?.G || q.dead || q.fray) continue;
      const d = hypot(q.x - st.x, q.z - st.z);
      if (d < 2.4 && (at.h.folk.length === 1 || at.G.grown(at.h).length > 1)) this.#may(l, d, at.G.mind(at.q), () => ({ need: at.h.thin > 1 || at.h.does === 'beg' ? 1 : at.h.coin < 8 ? 0.6 : 0.2 })); // prettier-ignore
    }
    return l;
  }
  #poor(s, id) {
    const p = s.s.people[id],
      h = p && s.of(p);
    if (!h || h.home !== null || (h.folk.length > 1 && s.grown(h).length < 2)) return null; // nobody leaves children behind who have nobody else
    return { need: h.coin < 12 ? 1 : 0.6, likes: h.likes.you ?? 0, does: h.trade in s.crafts ? 'craft' : undefined }; // prettier-ignore
  }
  #may(l, d, id, f) {
    const p = this.trade.residents.person(id);
    if (!p || p.gone || p.years < GROWN || !f()) return;
    l.push({ d: d + 0.35, label: `Ask ${p.name} to come with you`, act: () => this.g.errands.talk(() => this.#asked(p, f)) }); // prettier-ignore
  }
  // ---------------------------------------------------------------- those who belong to somebody
  // id: as in the book. [[label, f]]: what whoever is playing can do for one of them, wherever they are met; f gives back what is said to it.
  offers(id) {
    const { trade } = this,
      { belongs } = trade,
      L = belongs.of(id),
      p = L && trade.residents.person(id),
      { bag } = this.g.st,
      l = [];
    if (!p || p.gone || p.years < 17 || !p.free || !L.price || !this.brought.room) return l;
    const { name } = p;
    if ((bag.coin ?? 0) >= L.price)
      l.push([`Pay ${L.price} coin for ${name} alone, and take them with you`, () => {
        if (!belongs.leads(id, 'bought')) return '“They need me here.”';
        bag.coin -= L.price;
        this.was.clear();
        return `${name} looks for something to carry, and there is nothing. “So I simply walk?”`;
      }]); // prettier-ignore
    l.push(['“Come with me. Now, while nobody is looking.”', () => {
      const guard = this.#guard();
      if (guard) return `“Not so loud.” ${guard} has stopped over there, and is looking at you both.`;
      if (hash(floor(p.years * 97) + name.length, 5, 2172) > 0.55 * restless(L.faith)) return `“${creed(L.word, 1, 0, hash(name.length, floor(p.years), 2173))} You would not understand it. You belong to nobody.”`; // prettier-ignore
      if (!belongs.leads(id, 'ran')) return '“I cannot. Not with the small ones here.”';
      this.was.clear();
      return `${name} rolls their sleeves up as far as they go, so that one does not see the colour. “Walk as if I were carrying something for you.”`;
    }]); // prettier-ignore
    return l;
  }
  #guard() {
    const { st } = this.g;
    for (const c of this.g.cities ?? [])
      for (const q of c.people?.list ?? []) if (q.p.job === 'guard' && !q.p.bound && !q.dead && hypot(q.x - st.x, q.z - st.z) < 14) return q.p.name ?? 'A guard'; // prettier-ignore
    return null;
  }
  #theirs(id, name) {
    const L = this.trade.belongs.of(id);
    if (!L) return { name, text: [`${name} is nobody’s now.`], replies: [] };
    return {
      name: `${name}, one of ${L.word} of ${L.name}`,
      text: [`“${creed(L.word, L.faith, hash(name.length, 3, 2174), hash(name.length, floor(this.trade.day), 2175))}”`], // prettier-ignore
      replies: this.offers(id),
    };
  }
  // Somebody who has nothing. They come if it is bad enough, and if they have no reason not to trust this one.
  #asked(p, f) {
    const { trade } = this,
      o = !p.gone && f(),
      { name } = p;
    if (!o) return { name, text: [`${name} picks up a blanket, and that is the move done.`], replies: [] };
    const trust = (o.likes ?? 0) + trade.lives.feels(p.id, 'you'),
      { bold } = trade.lives.temper(p.id),
      go = (said, v) => () => {
        if (trust < -0.25) return '“I know who you are. People who go with you do not write home.”';
        if (o.need + 0.5 * bold + trust < v)
          return '“I have a place here. It is a bad one, but I know where it is.”';
        const m = this.brought.asks(p, said, o.does);
        if (!m) return '“Not today.”';
        this.was.clear();
        return said === 'place' ? '“With a roof? You have seen the roof yourself?” They are already standing up.' : '“So I would be theirs. And there is bread every day? Every day?” They think about it for as long as it takes to stand up.'; // prettier-ignore
      };
    const orders = trade.sworn.serfs.seats;
    return {
      name,
      text: [any(['“If you want me to move, say so. Everybody else just says it with a broom.”', '“I am not begging. I am sitting here, and people can see that.”', '“Yes? You have stopped. Nobody stops.”'], floor(hash(name.length, p.years, 7) * 99))], // prettier-ignore
      replies: [
        ['“Come with me. I know where there is a bed and work.”', go('place', 0.85)],
        ...(orders.length ? [[`“There are sworn brothers who would feed you. You would belong to them.”`, go('bound', 1.15)]] : []), // prettier-ignore
      ],
    };
  }

  // ---------------------------------------------------------------- what becomes of them
  talk(m) {
    this.g.errands.talk(() => this.page(m));
  }
  page(m) {
    const { g, trade, brought } = this,
      { bag } = g.st,
      name = m.n,
      replies = [];
    if (!brought.list.includes(m)) return { name, text: [`${name} is not with you any more.`], replies };
    const T = this.town,
      home = trade.node[m.from]?.name ?? 'home',
      grown = brought.grown(m),
      text = [
        T
          ? any([`“So this is ${trade.node[T.id].name}. Where does one stand, here, so as not to be in the way?”`, '“So many doors. Is one of them for me?”'], m.i) // prettier-ignore
          : { ran: '“Do not stop here. I keep hearing horses.”', bought: '“I keep waiting for somebody to call me back.”', asked: m.said === 'bound' ? '“Is it far? I am not afraid of it. I only want to know when we eat.”' : '“Tell me again about the roof.”' }[m.how], // prettier-ignore
      ];
    const settle = (how, o, coin, line) => () => {
      const r = brought.settles(m, T.id, how, { coin, ...o });
      if (!r) return '“No. Not here.”';
      bag.coin -= coin;
      return line;
    };
    if (T?.life) {
      const s = T.life.street,
        door = h => `${s.head(h).name}, ${T.life.said.call(h)}`;
      for (const h of s.hires(brought.age(m)).slice(0, 2)) replies.push([`Ask ${door(h)}: a bed and work`, settle('place', { street: { how: 'hand', h: h.id } }, 0, `${s.head(h).name} looks at ${name}’s hands, and then at the back of them. “There is a corner behind the bench. We begin before it is light.” ${name} has stopped listening after the word corner.`)]); // prettier-ignore
      const [o] = s.rooms();
      if (o && grown && (bag.coin ?? 0) >= ROOM) replies.push([`Pay ${ROOM} coin for a room of their own`, settle('place', { street: { how: 'room', o: o.i } }, ROOM, `It has one window, and it does not shut. ${name} opens the door, goes in, and then comes out again to see whether it still opens from this side.`)]); // prettier-ignore
      if (grown) replies.push(['Leave them here', settle('street', { street: { how: 'street' } }, 0, `You say that you will be back in a moment. ${name} nods, and looks at the place where you said they should wait.`)]); // prettier-ignore
    } else if (T && trade.gates[T.id]) {
      if (grown && (bag.coin ?? 0) >= HUT) replies.push([`Give them ${HUT} coin for a hut before the gate`, settle('place', { street: { how: 'gate' } }, HUT, `“Here? Next to these?” Somebody with a hammer is already showing ${name} how the corner goes. There is always work where there is a gate.`)]); // prettier-ignore
      if (grown) replies.push(['Leave them here', settle('street', { street: { how: 'gate' } }, 0, `You say that you will be back in a moment. ${name} nods, and sits down where they can see the road.`)]); // prettier-ignore
    }
    replies.push([`“Go home, to ${home}.”`, () => {
      const to = brought.home(m);
      return `“${trade.node[to].name}.” ${name} says it twice, to hear whether it is still a word. Then they go, and do not turn round until they are quite small.`;
    }]); // prettier-ignore
    if (!T) text.push('In a city there would be a bed for them, and work, if somebody asked for it.');
    if (!grown) text.push('They are hardly more than a child.');
    return { name, text, replies };
  }
}

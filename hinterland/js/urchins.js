// The children of a city, and whoever cries the news there. Twice a day somebody stands before the board inside each gate and says aloud what is on it
// (commons.js: only what has really happened). Children stand and listen, and run off to say it again in the streets behind, for whoever gives them
// something. Others go round with a tray or a basket, run with what somebody has bought, sweep before a shop, turn the spit by the tavern, or sit where the
// better people come by. Whoever has no door to go in by (astray.js) begs, cleans shoes, holds horses, and sleeps by the wall of an oven. What each of the others does stays the same from day to day; towards the evening most of them are let off, and play (base/games.js) wherever a
// street leaves them room. cityday.js moves them. That they repeat the crier for a coin is made up; the rest is as it was.
import { GAMES } from 'base/games.js';
import { hash } from 'base/random.js';

const { hypot, floor, min, max, sin, cos, round, atan2, PI } = Math,
  CRY = [0.13, 0.41], // when the crier begins
  LONG = 0.028, // and for how long
  HEAR = 11, // who stop and listen, at each board
  PLAY = 0.47, // when they are let off
  HOME = 0.6,
  // what falls to how many of them
  LOT = [['hawk', 0.27], ['errand', 0.24], ['echo', 0.17], ['sweep', 0.13], ['play', 1]], // prettier-ignore
  // use: what it is carried in; food: what one gets for a coin, if one can eat it
  WARES = [
    { what: 'pies', one: 'a pie', use: 'tray', food: 1, cry: ['Pies! Hot when I left!', 'There is meat in it. My aunt says that there is meat in it.', 'I have eleven left. If I eat one I have to say that somebody took it.'] }, // prettier-ignore
    { what: 'apples', one: 'an apple', use: 'apples', food: 1, cry: ['Apples! The good side is up!', 'They are from outside the gate. I picked up nearly all of them myself.', 'You can look at one for nothing. If you turn it round you have to buy it.'] }, // prettier-ignore
    { what: 'herbs', one: 'a bunch of herbs', use: 'greens', cry: ['Green parsley, green cress! It was green this morning!', 'That is for soup, and that is for the stomach. If you mix them up you need more of the second one.', 'My mother is at the wall by first light for these.'] }, // prettier-ignore
    { what: 'candles', one: null, use: 'candles', cry: ['Candles! It gets dark every evening!', 'Tallow, not wax. If you want wax you have to talk to somebody taller.', 'They smell like a sheep. That is because they are a sheep.'] }, // prettier-ignore
  ],
  SAYS = {
    errand: ['I cannot stop. If it is cold when I get there I get nothing.', 'Up the hill with it, and down with the empty one. Every house here is up the hill.', 'I know forty doors. I know which of them have a dog.', 'He gave me a farthing and said not to run. Then he said to be quick.'], // prettier-ignore
    sweep: ['I sweep it over there, and the one over there sweeps it back.', 'One farthing for the front and one for the yard. Nobody ever wants the yard.', 'You have walked over it. I had just done that.'], // prettier-ignore
    spit: ['If it stops it burns on one side, and I get the burnt side.', 'You can smell it for nothing. I have been smelling it since it was light.', 'I do not turn it with this arm any more. This arm is for tomorrow.'], // prettier-ignore
    play: ['You are it!', 'It is our street until the lamps are out.', 'We are not allowed on the market, because of last time.', 'I am nine. I have worked all day. Now I am a horse.'], // prettier-ignore
    crier: ['I do not make it up and I do not leave it out. I only say it loudly.', 'The voice goes first and the legs go after it. I give it six more years.', 'They pay me by the board. If nothing has happened, I get the same. I have thought about that.'], // prettier-ignore
    hears: ['Sh. I want to hear this.', 'They say it the same way every time, whether it is a wedding or a war.', 'My eyes are not what they were. I come here for the ears.'], // prettier-ignore
    echo: ['Hear it, hear it! All the news from the gate! A coin for the whole of it!', 'I was in front. I heard all of it. I can do the voice too.', 'I only leave out what I did not understand.'], // prettier-ignore
  };

export class Urchins {
  // busy(m, D): until when somebody has other work that day, if they have any
  constructor(city, busy = () => undefined) {
    Object.assign(this, { city, busy, day: null, games: [], live: new Map(), heard: new Map() });
  }
  #plan(D) {
    const { city } = this;
    if (this.day === D && this.doors === city.doors) return;
    if (this.doors !== city.doors) ((this.open = this.#open()), (this.walls = null));
    Object.assign(this, { day: D, doors: city.doors, who: new Map(), games: [] });
    this.live.clear();
    const { folk, site } = city,
      kids = [],
      idle = [],
      spits = city.stand.filter(s => s.what === 'spit');
    for (const m of folk) {
      if (m.moved || m.role) continue;
      if (m.job === 'child') kids.push(m);
      else if (free(m) && !city.clubs?.of?.is.has(m.i)) idle.push(m);
    }
    // at every board somebody who cries, and those who live nearest come to listen
    this.boards = city.stand.filter(o => o.what === 'board').map(b => ({ ...b, face: this.#before(b) }));
    this.boards.forEach((b, i) => {
      idle.sort((a, c) => near(a.home, b) - near(c.home, b));
      const crier = idle.splice(floor(hash(i, city.kind.look, 2731) * min(8, idle.length)), 1)[0];
      if (!crier) return;
      this.who.set(crier.i, { as: 'crier', b });
      idle.splice(0, HEAR - 4).forEach((m, n) => this.who.set(m.i, { as: 'hears', b, n: n + 4 }));
    });
    let echo = 0;
    for (const m of kids) {
      const q = hash(m.i, 1, 2732);
      let u = 0,
        as = LOT.find(([, k]) => q < (u += k))[0];
      const out = city.thousand?.astray.at(m.i);
      if (out) {
        this.who.set(m.i, { as: 'out', by: out, n: 0 });
        continue;
      }
      const o = { as, n: 0 };
      const s = spits.findIndex(s => kids.every(k => near(k.home, s) >= near(m.home, s)));
      if (s >= 0) ((as = o.as = 'spit'), (o.at = spits.splice(s, 1)[0]));
      if (as === 'echo') {
        o.b = this.boards.reduce((a, b) => (near(m.home, b) < near(m.home, a) ? b : a));
        o.n = echo++ % 4;
      }
      if (as === 'hawk') o.ware = WARES[floor(hash(m.i, 2, 2732) * WARES.length)];
      this.who.set(m.i, o);
    }
    this.#teams(
      kids.filter(m => this.who.get(m.i).as !== 'out'),
      D,
    );
  }
  // Where whoever reads a board aloud stands, and which way: with their back to it.
  #before(b) {
    const g = this.city.site.gates.reduce((a, c) => (near(c, b) < near(a, b) ? c : a)),
      [x, z] = g.at(-17, 0),
      d = hypot(x - b.x, z - b.z) || 1;
    return [(x - b.x) / d, (z - b.z) / d];
  }
  // Those who live near each other play together, where there is room.
  #teams(kids, D) {
    const left = new Set(kids),
      names = Object.keys(GAMES).filter(n => n !== 'hide'),
      free = [...this.open];
    for (let k = 0; left.size > 1 && free.length && k < 40; k++) {
      const [a] = left,
        q = n => hash(a.i, n + 10 * (D % 97), 2733),
        s = free.splice(free.reduce((b, s, i) => (near(a.home, s) < near(a.home, free[b]) ? i : b), 0), 1)[0], // prettier-ignore
        all = names.filter(n => GAMES[n].r * 0.62 <= s.r),
        name = all[floor(q(1) * all.length)] ?? 'bones',
        { play, n } = GAMES[name],
        many = min(left.size, n[0] + floor(q(2) * (n[1] - n[0] + 1))),
        team = [...left].sort((b, c) => near(b.home, a.home) - near(c.home, a.home)).slice(0, max(2, many)),
        g = { name, play, o: { x: s.x, z: s.z, n: team.length, r: s.r, k: 7 * q(3) }, at: null, l: [] };
      team.forEach((m, i) => {
        left.delete(m);
        this.live.set(m.i, { g, i });
      });
      this.games.push(g);
    }
  }
  #now(g, day) {
    if (g.at !== day) ((g.at = day), (g.l = g.play(g.o, (day - floor(day)) * this.city.secs)));
    return g.l;
  }
  // (x, z, r) => is there so much room there, with nothing built or put down?
  #clear() {
    const { city } = this,
      { site } = city,
      stands = [...(city.stalls ?? []), ...city.stand];
    return (x, z, r) => {
      if (stands.some(s => hypot(s.x - x, s.z - z) < r + 1.7) || site.water(x, z, 1) !== null) return false;
      if (site.outside(x, z) > 0) return false;
      const boxes = [...site.places.filter(p => !p.out), ...site.fill.gaps];
      for (const b of boxes) {
        if (hypot(b.x - x, b.z - z) > r + 40) continue;
        const [u, v] = site.to(b, x, z);
        if (hypot(max(0, Math.abs(u) - b.wide / 2), max(0, Math.abs(v) - b.deep / 2)) < r) return false;
      }
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 2 * PI;
        if (city.quarter.over(x + r * cos(a), z + r * sin(a))) return false;
      }
      return true;
    };
  }
  // Places in the streets where nobody has put anything: { x, z, r: how much room there is }.
  #open() {
    const { city } = this,
      { site } = city,
      l = [],
      clear = this.#clear();
    for (const [i, k] of site.net.knots.entries()) {
      if (l.length > 44) break;
      const q = hash(i, city.kind.look, 2734);
      if (q > 0.3 || l.some(s => hypot(s.x - k.x, s.z - k.z) < 15)) continue;
      const r = [3.6, 2.6, 1.7].find(r => clear(k.x, k.z, r));
      if (r) l.push({ x: k.x, z: k.z, r });
    }
    return l;
  }
  // A spot by the side of one of the wider ways, among people.
  #busy(q, from, reach) {
    const l = this.city.wide,
      all = l.filter(p => hypot(p[0] - from.x, p[1] - from.z) < reach);
    const p = (all.length ? all : l)[floor(q(0) * (all.length || l.length))],
      s = this.city.site.net.stroll(p[0], p[1], 2, n => q(1 + n)),
      side = (q(4) < 0.5 ? -1 : 1) * max(0, (s.half ?? 1.5) - 0.9);
    return { x: s.x + s.dz * side, z: s.z - s.dx * side, look: [s.x, s.z] };
  }
  has(m, D) {
    const child = m.job === 'child';
    if (!child && !free(m)) return null;
    this.#plan(D);
    const o = this.who.get(m.i);
    if (!o) return null;
    const q = k => hash(m.i, k + 40 * (D % 89), 2735);
    if (!child)
      return CRY.map(t => ({ from: t - 0.07, till: t + LONG + 0.08, next: n => (n ? null : this.#board(o, t)), o })); // prettier-ignore
    if (o.as === 'out') {
      // all day and all night, and asleep where a wall is warm
      const door = this.#wall(m),
        up = 0.01 + 0.04 * q(6);
      return [{ from: -0.1, till: 0.9, o, door, next: (n, t) => (n ? this.#out(o, m, t, k => q(8 + 5 * n + k)) : { ...door, until: up }) }]; // prettier-ignore
    }
    const play = this.live.get(m.i),
      games = (n, t) => {
        if (!play || t.was.live || t.at > HOME - 0.04) return null;
        // they come together one after the other, and it goes on until somebody calls them in
        const { x, z } = this.#now(play.g, D + t.at + 0.012)[play.i];
        return { x, z, live: day => this.#now(play.g, day)[play.i], until: HOME - 0.02 * q(5), pace: 1.7 };
      },
      till = o.as === 'hawk' ? 0.58 : HOME + 0.035,
      from = this.busy(m, D) + 0.07 || 0.04 + 0.05 * q(6);
    return [
      {
        from,
        till,
        o,
        next: (n, t) => (o.as !== 'hawk' && t.at > PLAY + 0.02 * q(7) ? games(n, t) : this.#work(o, m, n, t, k => q(8 + 5 * n + k), games)), // prettier-ignore
      },
    ];
  }
  #board({ as, b, n }, t) {
    const [u, v] = b.face,
      at = (f, s) => [b.x + u * f + v * s, b.z + v * f - u * s];
    if (as === 'crier') {
      const [x, z] = at(0.75, 0);
      return { x, z, look: at(5, 0), act: 'crier', until: t + LONG, carry: 'bell', back: 'bell' };
    }
    const a = (n - (HEAR - 1) / 2) * 0.42,
      r = 2.3 + 0.9 * (n % 2) + 0.4 * hash(n, 3, 2736),
      [x, z] = at(0.75 + r * cos(a), r * sin(a));
    return { x, z, look: at(0.75, 0), act: ['idle-listening', 'idle-foldarms', 'idle-subtle'][n % 3], until: t + LONG + 0.004 * hash(n, 4, 2736) }; // prettier-ignore
  }
  // Where somebody sleeps who has no door: along a wall with room before it, as near to the tavern's oven as there is any. Those who belong together lie together.
  #wall(m) {
    const { thousand } = this.city,
      l = (this.walls ??= this.#walls()),
      n = max(0, thousand.astray.all.indexOf(thousand.who(m.i)));
    return { ...l[n % l.length], act: 'sleeping' };
  }
  #walls() {
    const { site } = this.city,
      clear = this.#clear(),
      by = site.place('tavern') ?? site.place('market'),
      l = [];
    for (const p of site.places.filter(p => !p.out && p.wide > 3).sort((a, b) => near(a, by) - near(b, by))) {
      for (const [u, v, long] of [
        [-1, 0, p.deep],
        [1, 0, p.deep],
        [0, -1, p.wide],
      ])
        // prettier-ignore
        for (let k = 0.8 - long / 2; k < long / 2 - 0.5 && l.length < 40; k += 0.9) {
          const at = d => site.from(p, u * (p.wide / 2 + d) + (v && k), v * (p.deep / 2 + d) + (u && k)),
            [x, z] = at(0.8),
            [a, b] = at(0);
          if (clear(x, z, 0.5) && clear(...at(1.9), 1)) l.push({ x, z, look: [a, b], yaw: atan2(x - a, z - b) });
        }
      if (l.length >= 40) break;
    }
    return l.length ? l : [{ x: by.x, z: by.z, yaw: 0 }];
  }
  // Somebody without a door.
  #out(o, m, t, q) {
    const { city } = this,
      { site } = city;
    if (t.at > HOME - 0.07 + 0.04 * hash(m.i, 5, 2735)) return null;
    const market = site.place('market');
    if (o.by === 'beg') {
      const p = city.holy?.length && q(0) < 0.5 ? city.holy[floor(q(1) * city.holy.length)] : null;
      return p && !city.minster
        ? { x: p.x, z: p.z, yaw: p.yaw + PI, act: 'beg', stay: 120 + 90 * q(2) }
        : { ...this.#busy(q, market, 90), act: 'beg', stay: 90 + 90 * q(2) };
    }
    if (o.by === 'horses') {
      const p = [site.place('tavern'), site.place('stable')][floor(2 * q(0))] ?? market,
        [x, z] = site.from(p, (q(1) - 0.5) * p.wide * 0.7, p.deep / 2 + 1.2 + q(2));
      return { x, z, look: site.from(p, 0, p.deep / 2 + 9), act: q(3) < 0.5 ? 'idle-listening' : 'idle-subtle', stay: 60 + 60 * q(4) }; // prettier-ignore
    }
    const p = this.#busy(q, o.by === 'rags' ? m.home : market, o.by === 'rags' ? 130 : 80);
    if (o.by === 'rags') return { ...p, act: 'pick-up', stay: 6 + 8 * q(5), carry: 'sack', back: 'sack', pace: 1 }; // prettier-ignore
    return o.by === 'shine'
      ? { ...p, act: q(6) < 0.7 ? 'kneel' : 'sit-ground-idle', stay: 80 + 80 * q(5) }
      : { ...p, act: ['dance-charleston', 'dance-simple', 'idle-subtle'][floor(3 * q(5))], stay: 30 + 40 * q(6), pace: 1.6 }; // prettier-ignore
  }
  // The nth thing somebody does that day. q: chance.
  #work(o, m, n, t, q, games) {
    const { city } = this,
      { was } = t;
    if (o.as === 'play') return t.at < 0.4 ? this.#little(m, n, q) : games(n, t);
    if (o.as === 'spit') {
      const { site } = city;
      if (n) return null;
      const [x, z] = site.from(o.at, -1.6, -0.07);
      return { x, z, look: site.from(o.at, 0, -0.07), act: 'turnspit', until: PLAY };
    }
    if (o.as === 'sweep') {
      // before three shops near their own door, the same every day
      const l = (o.shops ??= city.stalls.filter(s => s.gap).sort((a, b) => near(a, m.home) - near(b, m.home)).slice(0, 4)); // prettier-ignore
      if (!l.length) return null;
      const s = l[n % l.length],
        [x, z] = city.site.from(s, (q(0) - 0.5) * 2, (s.gap.deep ?? 2) / 2 + 0.9);
      return {
        x,
        z,
        look: [s.x, s.z],
        act: 'sweep',
        stay: 45 + 50 * q(1),
        carry: 'cleaner',
        back: 'cleaner',
      };
    }
    if (o.as === 'echo') {
      const t1 = CRY.find(c => t.at < c + LONG * 0.5);
      // back before the board when it is time
      if (t1 !== undefined && t.at > t1 - 0.05) return { ...this.#board({ ...o, as: 'hears' }, t1), pace: 2 };
      const p = this.#busy(q, n < 2 ? o.b : m.home, 110);
      return t.at < CRY[0] ? { ...p, act: 'idle-subtle', stay: 20 * q(5) } : { ...p, act: 'cry', stay: 22 + 25 * q(5), pace: 1.9 }; // prettier-ignore
    }
    if (o.as === 'errand') {
      const s = (o.shop ??= city.stalls.length ? city.stalls.slice().sort((a, b) => near(a, m.home) - near(b, m.home))[floor(hash(m.i, 3, 2732) * min(9, city.stalls.length))] : null); // prettier-ignore
      if (!s) return null;
      if (n % 2 === 0) {
        const [x, z] = city.site.from(s, (q(0) - 0.5) * 1.4, s.gap ? (s.gap.deep ?? 2) / 2 + 0.8 : 2);
        return { x, z, look: [s.x, s.z], act: 'idle-listening', stay: 8 + 12 * q(1), pace: 1.8 };
      }
      const l = (o.doors ??= city.doors.filter(d => !d.aloft && near(d, s) > 25).sort((a, b) => near(a, s) - near(b, s)).slice(0, 26)), // prettier-ignore
        d = l[floor(q(2) * l.length)] ?? m.home,
        p = d.via?.[0] ?? d.by ?? [d.x + 0.7 * sin(d.yaw), d.z + 0.7 * cos(d.yaw)];
      return { x: p[0], z: p[1], look: [d.x, d.z], act: 'interact', stay: 5 + 8 * q(3), carry: ['basket', 'armful', 'basket', 'sack'][floor(q(4) * 4)], pace: 2.1 }; // prettier-ignore
    }
    // hawk: what they sell they fetch in the morning, and then they go where people are
    const { use } = o.ware;
    if (!n) return { ...this.#busy(q, m.home, 60), act: 'pick-up', stay: 8 };
    if (t.at > 0.3 && t.at < 0.33 && was.act !== 'sit-ground-idle') return { ...this.#busy(q, was, 40), act: 'sit-ground-idle', stay: 50, carry: use, back: use }; // prettier-ignore
    return { ...this.#busy(q, q(6) < 0.4 ? city.site.place('market') : was, 70), act: use, stay: 18 + 30 * q(5), carry: use, back: use, pace: 1.05 }; // prettier-ignore
  }
  // Too small for work: about their own door, and looking at everything.
  #little(m, n, q) {
    const p = this.#busy(q, m.home, 45);
    return { ...p, act: ['sit-ground-idle', 'idle-subtle', 'dance-simple', 'kneel'][floor(q(5) * 4)], stay: 25 + 50 * q(6), pace: 1.6 }; // prettier-ignore
  }

  // ---------------------------------------------------------------- what they say
  get news() {
    return this.city.g.edge?.commons?.news?.() ?? [];
  }
  says(m, n, { o }) {
    const play = this.live.get(m.i),
      day = this.city.now;
    if (o.as === 'hawk') return o.ware.cry[n % o.ware.cry.length];
    if (o.as === 'out') return this.city.g.waifs?.says(this.city, m, n) ?? null;
    const as = play && m.does?.to?.live ? 'play' : o.as,
      l = SAYS[as];
    // the crier says it for nothing, but only as long as it is time
    if (as === 'crier') {
      const t = CRY.findIndex(t => day % 1 >= t && day % 1 < t + LONG),
        news = this.news;
      if (t >= 0) return news.length ? news[n % news.length] : 'A lost dog. A room to let. Nobody has done anything to anybody. That is all.'; // prettier-ignore
    }
    return l[floor(hash(m.i, n + round(day), 2737) * l.length)];
  }
  // Somebody of these is before you: something for a coin.
  hands(st, l) {
    const { city } = this,
      { g } = city;
    if (!this.who) return;
    for (const p of city.people?.list ?? []) {
      if (p.world !== city.world || p.dead || p.fray || p.p.street) continue;
      const d = hypot(p.x - st.x, p.z - st.z),
        m = d < 2.4 && city.folk[p.p.id - 1],
        o = m && m.job === 'child' && city.hours.now(m, city.now)?.o;
      if (!o || !(st.bag.coin >= 1)) continue;
      const pay = (label, does) => l.push({ d: d * 0.8, label, act: () => {
        st.bag.coin -= 1;
        city.trade?.purses.put(city.name, 1);
        does();
      } }); // prettier-ignore
      if (o.as === 'hawk' && o.ware.one)
        pay(`Buy ${o.ware.one}, 1 coin`, () => {
          if (o.ware.food) st.bag.food += o.ware.food;
          else st.hp = min(1, st.hp + 0.08);
          g.hint({ pies: 'It is mostly crust. It is still warm in the middle.', apples: 'The other side has a hole in it, and nobody is at home in there any more.', herbs: 'You chew some of it. It is bitter enough to do some good.' }[o.ware.what], 5); // prettier-ignore
        });
      else if (o.as === 'echo' && city.now % 1 > CRY[0]) {
        const news = this.news,
          n = this.heard.get(m.i) ?? 0;
        pay('Give a coin for the news', () => {
          this.heard.set(m.i, n + 1);
          this.#kind(m);
          g.hint(
            `“${news.length ? news[n % news.length] : 'Nothing has happened. But I can tell you that very well.'}”`,
            9,
          );
        });
      }
    }
  }
  // They remember it, as everybody does (base/memory.js).
  #kind(m) {
    const { city } = this;
    city.trade?.lives.happened({ who: [city.mind(m.p)], thing: 'you', living: 1, did: 'shared', good: 0.4, relief: 0.3, place: city.name }); // prettier-ignore
  }
}
// Townspeople who have nothing else to do by the clock (bearers.js and clubs.js have the others).
const free = m => (m.i >= 672 && m.i < 700) || (m.i >= 860 && m.i < 990);
const near = (a, b) => hypot(a.x - b.x, a.z - b.z);

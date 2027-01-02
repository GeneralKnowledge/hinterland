// The gangs of a city as they are seen in its streets (crews.js has who they are and what they live on). From the middle of the morning until after the lamps are lit they stand at the
// corner that is theirs, or go round their quarter together, slowly, in the middle of the street. When two lots of them run into each other they stop, and words are said. Sometimes it is more
// than words: then it is a real fight with fists (base/brawl.js), and how it went when somebody was there is how it was. Nobody who is a child stands with them.
// On an evening they have paid for there is music at the corner, and half of the quarter comes. Who was paid to go to somebody's house goes there, by night, under whichever cloth it is to be
// blamed on. A sort of work for cityday.js, as bearers.js and urchins.js are: nothing is kept here but a fight while it is going on.
import { hash } from 'base/random.js';
import { side } from './lodgings.js';

const { hypot, floor, min, max, cos, sin, atan2, PI } = Math,
  FROM = 0.19, // parts of a day after it has become light
  TILL = 0.7,
  LEG = 0.08, // how long they stay at one place
  BEFORE = 0.012, // so long before it happens they are there
  AFTER = 0.03,
  MUSIC = [0.44, 0.67],
  GUESTS = 0.3, // of those who live in that quarter
  part = h => (h - 6) / 24, // the hour of a meeting as a part of the day
  STANDS = [
    'idle-foldarms',
    'idle-talking',
    'idle-subtle',
    'idle-listening',
    'sit-ground-idle',
    'idle-foldarms',
  ],
  WORDS = [
    ['This is our side of the street.', 'Streets have two sides. You are on both of them.', 'Say that again.', 'I would, but you did not understand it the first time.'], // prettier-ignore
    ['Nice cloth. Did your mother cut that from something?', 'She cut it from yours.', 'Hold my jug.'],
    ['You looked at me.', 'I looked at the wall. You were in front of it.', 'So you did look.'],
    ['There are more of us.', 'Then it will take longer.', 'That is what I said about the soup.'],
  ],
  SAYS = {
    corner: ['You can stand here. Just do not stand here long.', 'We look after this street. Ask anybody. Ask them while we are here.', 'It is only a piece of cloth. That is why it matters who wears it.', 'He was going to be a cooper. Then there were enough coopers.', 'Nobody has broken in here since we stand here. Before that it was us.'], // prettier-ignore
    words: ['Keep walking. This is not about you.', 'If you are with them, this is a bad moment to say so.'],
    job: ['You have not seen us. Go on, say it.', 'We are out for the air.'],
    feast: ['They have paid for all of this. I am not going to ask from what.', 'Two jugs, and nobody has written it down.', 'The guard came by. He danced. Badly.', 'My windows have been whole since the spring. So I dance.'], // prettier-ignore
  };

export class CrewLife {
  constructor(city) {
    Object.assign(this, { city, D: null, who: new Map(), spots: new Map(), on: null, hit: -99, clock: 0 });
  }
  get crews() {
    return this.city.thousand?.crews ?? null;
  }
  // Something has changed in the middle of a day: everybody is asked anew what they have on.
  anew() {
    this.D = null;
    this.city.hours.of.clear();
  }
  #plan(D) {
    const { city, crews } = this;
    if (this.D === D && this.doors === city.doors) return;
    if (this.doors !== city.doors) this.spots.clear();
    Object.assign(this, { D, doors: city.doors, who: new Map(), feasts: [] });
    for (const c of crews.list) {
      const l = crews.fit(c).map(p => city.thousand.place(p)).filter(i => i >= 0 && city.folk[i]?.job !== 'child'); // prettier-ignore
      l.forEach((i, n) => this.who.set(i, { c, n, of: l.length, p: city.thousand.who(i) }));
      if (c.feast === D) this.feasts.push(c);
    }
  }
  // Somewhere in quarter q where there is room at the side of one of the wider ways: { x, z, dx, dz: the way it runs }. k: which of them.
  spot(q, k) {
    const key = `${q}/${k}`;
    if (this.spots.has(key)) return this.spots.get(key);
    const { wide, site, quarter, kind } = this.city,
      u = n => hash(n, q * 31 + k, 2391 + kind.look),
      things = [...(this.city.stalls ?? []), ...(this.city.stand ?? [])],
      all = wide.filter(([x, z]) => side({ x, z }) === q && hypot(x, z) > 45),
      l = all.length ? all : wide;
    let best = null,
      most = -1e9;
    for (let n = 0; n < 24; n++) {
      const p = l[floor(u(n) * l.length)],
        s = site.net.stroll(p[0], p[1], 0, () => 0),
        off = max(0, (s.half ?? 1.6) - 1.5) * (u(n + 20) < 0.5 ? -1 : 1),
        x = s.x + s.dz * off,
        z = s.z - s.dx * off,
        v = min(3.5, s.half ?? 1.5) - hypot(x, z) / 160 - (quarter.over(x, z) ? 9 : 0) - 1.5 * things.filter(o => hypot(o.x - x, o.z - z) < 3.4).length - (side({ x, z }) !== q ? 2 : 0) - (site.water(x, z, 2) !== null ? 9 : 0); // prettier-ignore
      if (v > most) ((most = v), (best = { x, z, dx: s.dx, dz: s.dz }));
    }
    this.spots.set(key, best);
    return best;
  }
  #own(c) {
    return +c.id.split(':c')[1] || 0;
  }
  // The corner that is theirs.
  corner(c) {
    return this.spot(c.q, 100 + this.#own(c));
  }
  // What they have on today that has an hour: [from, till, meeting].
  #dates(o) {
    return this.crews.s.today
      .filter(x => x.A.includes(o.p) || x.B?.includes(o.p))
      .map(x => {
        // in time, from their own corner
        const [a, b] = [this.corner(o.c), this.meets(x)];
        return [part(x.h) - BEFORE - (1.5 * hypot(a.x - b.x, a.z - b.z)) / 1.3 / this.city.secs, part(x.h) + AFTER, x]; // prettier-ignore
      })
      .sort((a, b) => a[0] - b[0]);
  }
  has(m, D) {
    if (!this.crews?.list.length || m.role) return null;
    this.#plan(D);
    const o = this.who.get(m.i);
    if (!o) return this.#guest(m, D);
    const q = hash(m.i, D % 97, 2392),
      dates = this.#dates(o),
      last = dates.at(-1),
      // home again from wherever they are last
      walk = max(this.#walk(m, this.corner(o.c)), last ? this.#walk(m, this.meets(last[2])) : 0),
      till = min(0.88, max(TILL - 0.02 * q + 0.6 * walk, last ? last[1] + walk + 0.02 : 0));
    return [{ from: FROM + 0.02 * q - min(0.08, 0.6 * walk), till, o, next: (n, t) => this.#next(o, t, D, till - walk - 0.014) }]; // prettier-ignore
  }
  // How long it is from their door to there, as a part of the day: not everybody of a quarter found a room in it.
  #walk(m, p) {
    return (1.45 * hypot(m.home.x - p.x, m.home.z - p.z)) / 1.35 / this.city.secs;
  }
  #next(o, t, D, end) {
    if (t.at > end) return null;
    const { c, n } = o,
      dates = this.#dates(o),
      now = dates.find(d => t.at >= d[0] - 0.004 && t.at < d[1] - 0.002);
    if (now) return this.#date(o, now);
    const soon = dates.find(d => d[0] > t.at),
      leg = floor((t.at + 0.004) / LEG),
      till = min((leg + 1) * LEG, soon ? soon[0] : 9, end + 0.01);
    if (c.feast === D && t.at > MUSIC[0] - 0.02 && !soon) return this.#dances(c, n, till + 0.06, o);
    // at their corner, and in the afternoon once round the quarter
    const p = leg % 4 === 1 ? this.spot(c.q, floor(7 * hash(leg, this.#own(c) + D, 2393))) : this.corner(c),
      a = (n / max(3, o.of)) * 2 * PI + 0.4,
      r = 0.75 + 0.07 * o.of;
    return { x: p.x + r * cos(a), z: p.z + r * sin(a), look: n % 3 === 2 ? [p.x + 9 * cos(a), p.z + 9 * sin(a)] : [p.x, p.z], act: STANDS[floor(6 * hash(n, leg + D, 2394))], until: till + 0.002 * n, pace: 1.35, as: 'corner' }; // prettier-ignore
  }
  // Where two lots of them stop in front of each other, or where those go who have been paid to.
  meets(x) {
    if (x.how !== 'job') return this.spot(x.q, 200 + (x.id % 9));
    const { site, wide } = this.city,
      to = site.place(x.h < 15 ? 'market' : 'castle') ?? site.place('market'),
      [u, v] = site.from(to, to.wide * 0.3, to.deep / 2 + 6),
      p = wide.reduce((a, b) => (hypot(b[0] - u, b[1] - v) < hypot(a[0] - u, a[1] - v) ? b : a));
    return { x: p[0], z: p[1], dx: 1, dz: 0 };
  }
  #date(o, [, till, x]) {
    const p = this.meets(x),
      A = x.A.includes(o.p),
      l = A ? x.A : x.B,
      k = l.indexOf(o.p),
      s = A ? -1 : 1,
      row = x.how === 'job' ? 0.6 + 0.8 * (k >> 1) : 1.3 + 0.8 * (k >> 1),
      v = (k % 2 ? 0.55 : -0.55) * (k > 1 ? 1.3 : 0.8);
    return { x: p.x + s * p.dx * row - p.dz * v, z: p.z + s * p.dz * row + p.dx * v, look: [p.x - 3 * s * p.dx, p.z - 3 * s * p.dz], act: k === 0 ? 'idle-talking' : k % 3 ? 'idle-foldarms' : 'idle-subtle', until: till, pace: x.how === 'job' ? 1.5 : 1.25, as: x.how === 'job' ? 'job' : 'words' }; // prettier-ignore
  }
  #dances(c, n, until, o) {
    const p = this.corner(c),
      play = n < 2,
      a = n * 2.4,
      r = play ? 0.6 : 1.9 + 0.11 * min(n, 26);
    return { x: p.x + r * cos(a), z: p.z + r * sin(a), look: play ? [p.x + 5 * cos(a), p.z + 5 * sin(a)] : [p.x, p.z], act: play ? ['drumming', 'guitar-playing'][n] : ['dance-simple', 'clapping', 'dance-charleston', 'idle-listening', 'dance-simple'][floor(5 * hash(n, this.#own(c), 2395))], until, as: o ? 'corner' : 'feast' }; // prettier-ignore
  }
  #guest(m, D) {
    for (const c of this.feasts) {
      if (side(m.home) !== c.q || m.job === 'guard' || hash(m.i, D, 2396) > GUESTS) continue;
      const q = hash(m.i, D, 2397),
        walk = this.#walk(m, this.corner(c));
      if (walk > 0.09) continue;
      return [{ from: MUSIC[0] + 0.05 * q, till: MUSIC[1] + 0.03 * q + 0.4 * walk, o: null, next: n => (n ? null : this.#dances(c, 8 + floor(40 * q), MUSIC[1] + 0.03 * q - 0.6 * walk - 0.016, null)) }]; // prettier-ignore
    }
    return null;
  }

  // ---------------------------------------------------------------- when it is more than words
  // Those of a meeting who have a body here.
  #there(l) {
    const { people, folk, thousand } = this.city;
    return l.map(p => folk[thousand.place(p)]?.p).filter(Boolean).map(p => people.list.find(o => o.p === p && !o.dead)).filter(Boolean); // prettier-ignore
  }
  update(dt, day, st, playing) {
    const { city, crews } = this;
    this.clock += dt;
    if (!crews?.list.length || !playing) return;
    if (this.on) this.#goes(dt);
    if ((this.wait = (this.wait ?? 0) + dt) < 0.4) return;
    this.wait = 0;
    const at = day - floor(day),
      X = st.x - city.at.x,
      Z = st.z - city.at.z;
    for (const x of crews.s.today) {
      if (x.done || this.on) continue;
      const t = at - part(x.h);
      if (x.how === 'job') {
        const p = this.meets(x);
        if (t < AFTER - 0.01 || hypot(p.x - X, p.z - Z) > 60) continue;
        // somebody is standing there and sees what comes of it
        crews.settles(x);
        if (crews.s.fires.length) city.quarter.goes(day);
        city.onNews?.('They are gone, each by another street. A little later somebody shouts.', 6);
        continue;
      }
      if (t < -0.004 || t > AFTER - 0.008) continue;
      const p = this.meets(x);
      if (hypot(p.x - X, p.z - Z) > 42) continue;
      const A = this.#there(x.A),
        B = this.#there(x.B);
      if (!A.length || !B.length || [...A, ...B].some(o => hypot(o.x - city.at.x - p.x, o.z - city.at.z - p.z) > 9)) continue; // prettier-ignore
      this.#begins(x, A, B);
    }
    this.#comes(st);
  }
  #begins(x, A, B) {
    const { crews } = this,
      [a, b] = [crews.find(x.a), crews.find(x.b)],
      words = [...WORDS[x.id % WORDS.length]];
    if (!a || !b) return;
    this.on = { x, t: 0, next: 0, words, A, B, down: [], blows: false };
    this.city.onNews?.(`${a.name[0].toUpperCase()}${a.name.slice(1)} and ${b.name} have stopped in front of each other. ${x.how === 'fight' ? 'Somebody takes off a hat and gives it to somebody else to hold.' : 'Neither of them is going round.'}`, 6); // prettier-ignore
  }
  // For one of them: how much they stand, and what is to be done when that was too much.
  #fists(p, takes, onDown) {
    const { people, world } = this.city,
      f = people.fray.get(people.id(world, p));
    if (f) Object.assign(f, { fists: true, takes, onDown, end: 60 });
    return f;
  }
  #goes(dt) {
    const F = this.on,
      { people, world } = this.city,
      { x } = F;
    F.t += dt;
    if (F.t > F.next && F.words.length && !F.blows) {
      this.city.onNews?.(`“${F.words.shift()}”`, 2.8);
      F.next = F.t + 2.8;
    }
    if (x.how === 'words') {
      if (F.t < 11) return;
      this.on = null;
      return this.crews.settles(x);
    }
    if (!F.blows) {
      if (F.words.length || F.t < F.next) return;
      F.blows = true;
      const go = (us, them, name) =>
        us.forEach((o, i) => {
          people.brawl(world, o.p, them[i % them.length].p, o.x, o.z);
          const f = this.#fists(o.p, 3 + floor(4 * hash(o.p.id, x.id, 2398)), () => this.#down(o.p));
          // whoever is done with one of them looks for the next
          if (f) f.pick = g => this.#next1(g, them, name);
        });
      go(F.A, F.B, 'b');
      go(F.B, F.A, 'a');
      return;
    }
    const up = l => l.filter(o => !F.down.includes(o.p) && people.fray.get(people.id(world, o.p))?.mode === 'fight').length,
      [a, b] = [up(F.A), up(F.B)]; // prettier-ignore
    if (a && b && F.t < 90) return;
    this.on = null;
    for (const o of [...F.A, ...F.B]) {
      const f = people.fray.get(people.id(world, o.p));
      if (!f) continue;
      f.pick = null;
      if (f.mode === 'fight' && f.foe !== 'you') f.mode = 'back';
    }
    const { thousand } = this.city,
      c = this.crews.find(a >= b ? x.a : x.b),
      down = F.down.map(p => thousand.who(p.id - 1)).filter(Boolean);
    this.crews.settles(x, { won: a === b ? null : a > b ? 'a' : 'b', down });
    if (c && a !== b) this.city.onNews?.(`${c.name[0].toUpperCase()}${c.name.slice(1)} have the street. Somebody gets their hat back.`, 6); // prettier-ignore
    if (F.helped) this.crews.trusts(this.crews.find(F.helped), 0.15);
  }
  #next1(f, them, name) {
    const { people, world } = this.city,
      F = this.on;
    // whoever plays is one of the other side, if they have hit anybody of this one
    if (F?.you === name) return 'you';
    let best = null,
      least = 1e9;
    for (const o of them) {
      const id = people.id(world, o.p),
        g = people.fray.get(id);
      if (!g || g.mode !== 'fight' || F?.down.includes(o.p)) continue;
      const d = hypot(g.x - f.x, g.z - f.z);
      if (d < least) ((least = d), (best = id));
    }
    return best;
  }
  #down(p) {
    this.on?.down.push(p);
  }

  // ---------------------------------------------------------------- whoever plays
  // With nothing in their hands, close to one of them: then it is a matter of the street, and nobody calls the guard for it.
  brawling(st) {
    return !st.sword && !!this.crews?.list.length && this.clock - this.hit < 20;
  }
  // Is this one of them? They have been hit by whoever plays, with a fist.
  punched(p) {
    const { city, crews } = this,
      { people, world, thousand, g } = city,
      c = crews?.list.length && !p.street && !g.st.sword ? crews.of(thousand.who(p.id - 1)) : null;
    if (!c || p.job === 'child') return false;
    this.hit = this.clock;
    const F = this.on,
      id = people.id(world, p),
      f = people.fray.get(id),
      side = F?.blows && (F.A.some(o => o.p === p) ? 'a' : F.B.some(o => o.p === p) ? 'b' : null);
    if (side) {
      F.you = side;
      F.helped = side === 'a' ? F.x.b : F.x.a;
    }
    if (f?.mode === 'down') return true;
    if (f?.fists && f.takes > 0) {
      if (--f.takes === 0) {
        people.brawls?.drop(f, { fx: f.x - g.st.x, fz: f.z - g.st.z });
        f.onDown?.(f);
      }
      return true;
    }
    if (!F?.blows) crews.trusts(c, -0.3);
    // and whoever of them stands there is in it too
    for (const o of people.list) {
      if (o.world !== world || o.dead || hypot(o.x - g.st.x, o.z - g.st.z) > 9 || o.p.job === 'child' || o.p.street) continue; // prettier-ignore
      if (crews.of(thousand.who(o.p.id - 1)) === c) this.#at(o);
    }
    return true;
  }
  #at(o) {
    const { people } = this.city;
    if (people.fray.has(o.id)) return;
    people.fray.set(o.id, { world: o.world, p: o.p, x: o.x, z: o.z, yaw: o.yaw, mode: 'fight', foe: 'you', t: 0, next: 0.4 + Math.random(), fists: true, takes: 3 + floor(3 * hash(o.p.id, 3, 2399)), end: 40 }); // prettier-ignore
  }
  // Whoever wears the cloth of one of them is seen by the others too.
  #comes(st) {
    const { crews, city } = this,
      mine = crews.yours;
    if (!mine || this.on || st.sword || this.clock - (this.came ?? -999) < 240) return;
    for (const c of crews.list) {
      if (c === mine || crews.beef(mine, c) < 0.25) continue;
      const l = this.#there(crews.fit(c)).filter(o => !o.fray && o.p.job !== 'child' && hypot(o.x - st.x, o.z - st.z) < 7); // prettier-ignore
      if (l.length < 2) continue;
      this.came = this.hit = this.clock;
      city.onNews?.(`“Look at the cloth on that one,” says ${l[0].p.name}. They are ${c.name}, and you are not.`, 6); // prettier-ignore
      for (const o of l.slice(0, 3)) this.#at(o);
      return;
    }
  }
  says(m, n, w) {
    const as = m.does?.was?.as ?? (w.o ? 'corner' : 'feast'),
      to = m.does?.to?.as ?? as,
      l = SAYS[to] ?? SAYS.corner;
    return l[(m.i + n) % l.length];
  }
}

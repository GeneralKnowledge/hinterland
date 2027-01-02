// Those who were sent away (lives/law.js), as one comes upon them: a small fire in a glade, a few roofs of branches, and people who stop talking when
// somebody comes. They are people of the village's record, or came from further off, and each can say why they are here. Everything about them is
// lives/law.js's; here they have a body, a day and a voice. Where they camp is any [x, z] that glade() offers. If that is the ground before a dry cave
// (caves/dwellers.js), they live in it: their fire, beds and things are inside (caves/lodgers.js), and before it one only sees who comes and goes.
import { stage } from 'base/daily.js';
import { GEAR } from 'base/crowd.js';
import { site } from 'base/bands.js';
import { dens, siteOf } from 'base/camp.js';
import { style, clad } from 'base/camps.js';
import { bearing } from 'base/world.js';
import { about, hash, lerp } from 'base/random.js';
import { DAY } from './peoples.js';
import { wind } from './asking.js';
import { Bandit } from './life/bandit.js';

const TAG = 924,
  SEEN = 255,
  SLOT = 0.05, // how long somebody keeps at one thing, in days
  SEASON = 24,
  FROM = [0.04, 0.64, 0.8], // up, back at the fire, asleep
  num = p => 6e4 + +p.slice(1),
  part = d => d - Math.floor(d),
  up = s => s[0].toUpperCase() + s.slice(1),
  flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  many = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`;

export class Outcasts {
  constructor(g) {
    this.g = g;
    this.wait = 0;
    this.near = null;
    const def = { name: 'people who were sent away', wants: {}, arms: 0, dye: 9, sign: 3, unarmed: true },
      s = { people: {}, folks: { sent: { leader: null, regard: {} } }, parties: [], log: [], marks: [], places: {}, roads: {}, you: {}, hour: 0 }; // prettier-ignore
    this.world = {
      ...{ tag: TAG, s, set: { folks: { sent: def } }, at: () => [], abroad: () => true, kin: () => 'human' },
      ...{
        age: p => -p.born,
        def: () => def,
        leader: () => null,
        fighters: () => [],
        own: () => 0,
        you: () => 0,
      },
      wrong: () => {},
      strike: (p, hurt) => this.#struck(p, hurt),
      talk: (o, n) => g.village.line(o.p.of, n),
    };
  }
  get sim() {
    const v = this.g.village;
    return v?.ready && v.L.law.on ? v.L.law : null;
  }
  // A place in the wood for a new fire, for lives/law.js: in reach of where they were sent from, and out of everybody's way.
  // Asked in the middle of one of their days, so it may only look at the book, and not at village.js, which would go on living.
  // far: whether it may be a long way off, in the mountains.
  glade(from, n, far = true) {
    const { trade } = this.g.roads ?? {},
      { b, L } = this.g.village,
      glades = trade?.set.glades ?? [],
      taken = [
        ...(trade?.bands?.list ?? []),
        ...(L.rest.wild ?? []).map(id => b.get(id).at).map(([x, z]) => ({ x, z })),
      ],
      seed = Math.floor(9973 * hash(n, 3, 1621));
    // Some go further, to a dry cave in the mountains, and live in it.
    const cave = far && hash(n, 5, 1621) < 0.35 && site({ near: from, from: 330, to: 3500, seed, glades: this.g.caves?.camps() ?? [], taken }); // prettier-ignore
    if (cave) return cave.map(Math.round);
    for (const to of [1000, 2200]) {
      const at = site({ near: from, from: 330, to, seed, glades, taken });
      if (at) return at.map(Math.round);
    }
    return null;
  }
  // Every fire that has somebody at it: { id, x, z, men: [who], cave: the one they live in, or null, way: how they have come to live there }.
  // Whoever has lived under stone for a season lives as that lets them (base/camps.js): the fire is all the light there is and must not go out, the
  // sun hurts, and what they wear is the colour of what they sit in. Nothing says so here: style() is asked, with the cold that drove them in and
  // the rock over them.
  camps() {
    const { sim } = this;
    if (!sim) return [];
    const { b } = this.g.village;
    return sim.s.camps
      .map(id => ({ id, x: b.get(id).at[0], z: b.get(id).at[1], men: b.members(id).flatMap(h => b.members(h)), cave: this.g.caves?.behind(...b.get(id).at) ?? null, old: b.day - (b.get(id).since ?? b.day) }))
      .filter(c => c.men.length)
      .map(c => (c.cave && c.old > SEASON ? { ...c, way: style({ to: 'fire', why: 'cold' }, { wood: 0 }) } : c)); // prettier-ignore
  }

  // ---------------------------------------------------------------- where each of them is
  #yaw(c) {
    return hash(Math.round(c.x), Math.round(c.z), 1622) * 6.283;
  }
  // One stretch of the day: [x, z, what], from the fire.
  #spot(c, i, k) {
    const p = part(k * SLOT + SLOT / 2),
      n = c.men.length,
      id = num(c.men[i]),
      h = q => hash(id, k * 7 + q, 1623),
      [a, near] = about(n, siteOf(c))[i];
    if (this.g.village.b.get(c.men[i]).ill || p < FROM[0] || p > FROM[2]) {
      const l = dens(n, siteOf(c)),
        [x, z, y] = l[i % l.length],
        s = i < l.length ? -0.5 : 0.5;
      return [x + Math.cos(y) * s, z - Math.sin(y) * s, { act: 'sleeping', yaw: y + Math.PI / 2, asleep: true }]; // prettier-ignore
    }
    const sit = [
      Math.sin(a) * 2.7 * near,
      Math.cos(a) * 2.7 * near,
      { act: 'sit-ground-idle', sit: 1, yaw: a },
    ];
    if (p > FROM[1] || h(1) < 0.3) return sit;
    if (h(1) < 0.6) {
      // to the snares, or for wood, or for anything that can be eaten
      const w = h(2) * 6.283;
      return [Math.sin(w) * 55, Math.cos(w) * 55, { away: true, gear: h(3) < 0.5 ? GEAR.basket : GEAR.none }];
    }
    const w = h(2) * 6.283,
      r = 4.6 + 2 * h(3),
      act = ['fixing-kneeling', 'chop-wood', 'idle-foldarms', 'fixing-kneeling'][Math.floor(h(4) * 4)];
    return [Math.sin(w) * r, Math.cos(w) * r, { act, yaw: w + 1.2, gear: act === 'chop-wood' ? GEAR.tool : GEAR.none }]; // prettier-ignore
  }
  // The same for somebody who lives in a cave: { x, y, z, in: whether that is inside, more }, in the world, y in the cave's own height.
  #abode(c, i, k) {
    const p = part(k * SLOT + SLOT / 2),
      { o } = c.cave,
      home = this.g.caves.home(c.cave, c.men.length),
      id = num(c.men[i]),
      h = q => hash(id, k * 7 + q, 1623),
      at = (s, more) => ({
        x: o.x + s.x,
        y: s.y,
        z: o.z + s.z,
        in: true,
        a: s.a,
        more: { yaw: s.yaw, ...more },
      }),
      bed = home.beds[i] ?? home.seats[i],
      seat = home.seats[i];
    if (this.g.village.b.get(c.men[i]).ill || p < FROM[0] || p > FROM[2])
      return at(bed, { act: 'sleeping', asleep: true });
    // whoever has lived in there for a season keeps out of the sun, and goes out for wood when it is low
    if (p > FROM[1] || h(1) < 0.35 || (c.way && p > 0.12 && p < 0.5))
      return at(seat, { act: 'sit-ground-idle', sit: 1 });
    if (h(1) > 0.6 && h(1) < 0.8 && !bed.shared) {
      // something of theirs to mend, beside where they sleep
      const [x, , z] = home.fire,
        r = Math.hypot(bed.x - x, bed.z - z),
        n = Math.max(1.3, r - 0.85) / r;
      return at({ ...bed, x: x + (bed.x - x) * n, z: z + (bed.z - z) * n, yaw: bed.a + Math.PI }, { act: 'fixing-kneeling' }); // prettier-ignore
    }
    const w = h(2) * 6.283,
      away = h(1) <= 0.6,
      r = away ? 55 : 2.5 + 2 * h(3),
      act = h(4) < 0.6 ? 'chop-wood' : 'idle-foldarms';
    return { x: c.x + Math.sin(w) * r, y: 0, z: c.z + Math.cos(w) * r, in: false, more: away ? { away, gear: h(3) < 0.5 ? GEAR.basket : GEAR.none } : { act, yaw: w + 1.2, gear: act === 'chop-wood' ? GEAR.tool : GEAR.none } }; // prettier-ignore
  }
  // From one such place to another on foot: [{ x, y, z, in }], by the mouth of the cave if they have to, and not through the fire.
  #way(c, A, B) {
    const { o } = c.cave,
      { fire, way } = this.g.caves.home(c.cave, c.men.length),
      [fx, , fz] = [o.x + fire[0], 0, o.z + fire[2]],
      round = (p, q) => {
        const dx = q.x - p.x,
          dz = q.z - p.z,
          t = Math.max(0, Math.min(1, ((fx - p.x) * dx + (fz - p.z) * dz) / (dx * dx + dz * dz || 1))),
          x = p.x + dx * t - fx,
          z = p.z + dz * t - fz,
          l = Math.hypot(x, z);
        if (l > 0.95 || t < 0.05 || t > 0.95) return [];
        const s = l > 0.02 ? 1.25 / l : 0,
          [u, v] = s ? [x * s, z * s] : [(-dz / Math.hypot(dx, dz)) * 1.25, (dx / Math.hypot(dx, dz)) * 1.25];
        return [{ x: fx + u, y: p.y, z: fz + v, in: true }];
      },
      out = [...way].reverse().map(([x, y, z]) => ({ x: o.x + x, y, z: o.z + z, in: true })),
      door = { ...out.at(-1), in: false };
    if (A.in && B.in) return [A, ...round(A, B), B];
    if (!A.in && !B.in) return [A, B];
    const [i, e] = A.in ? [A, B] : [B, A],
      l = [i, ...round(i, out[0]), ...out, door, e];
    return A.in ? l : l.reverse();
  }
  #dweller(c, i, day) {
    const off = 0.012 * hash(num(c.men[i]), 1, 1624),
      k = Math.floor((day + off) / SLOT),
      B = this.#abode(c, i, k),
      A = this.#abode(c, i, k - 1),
      l = this.#way(c, A, B);
    let left = (day - k * SLOT + off) * DAY * 1.3;
    for (let j = 1; j < l.length; j++) {
      const p = l[j - 1],
        q = l[j],
        d = Math.hypot(q.x - p.x, q.z - p.z);
      if (left < d) {
        const u = left / d;
        return { x: lerp(p.x, q.x, u), y: lerp(p.y, q.y, u), z: lerp(p.z, q.z, u), in: p.in && q.in, yaw: Math.atan2(p.x - q.x, p.z - q.z), gear: A.more.away ? A.more.gear : (B.more.gear ?? GEAR.none) }; // prettier-ignore
      }
      left -= d;
    }
    return B.more.away ? null : { x: B.x, y: B.y, z: B.z, in: B.in, ...B.more };
  }
  // Where the i-th of them is at that moment and what they do, or null if they are away. in: inside their cave, with y in the cave's own height.
  where(c, i, day) {
    if (c.cave) return this.#dweller(c, i, day);
    const off = 0.012 * hash(num(c.men[i]), 1, 1624),
      k = Math.floor((day + off) / SLOT),
      [A, B] = [this.#spot(c, i, k - 1), this.#spot(c, i, k)],
      { u } = stage([{ t: -1, p: A }, { t: k * SLOT - off, p: B }], day, DAY, 1.3); // prettier-ignore
    if (u >= 1 && B[2].away) return null;
    const x = lerp(A[0], B[0], u),
      z = lerp(A[1], B[1], u),
      yaw = this.#yaw(c),
      [co, si] = [Math.cos(yaw), Math.sin(yaw)],
      { away: _, yaw: to = 0, ...more } = B[2],
      going = u < 1;
    return {
      ...(going ? { gear: A[2].away ? A[2].gear : B[2].gear } : more),
      x: c.x + x * co + z * si,
      z: c.z - x * si + z * co,
      yaw: yaw + (going ? Math.atan2(A[0] - B[0], A[1] - B[1]) : to),
    };
  }
  #body(p) {
    const { L, b } = this.g.village,
      { people } = this.world.s,
      id = num(p),
      t = L.temper(p);
    people[id] ??= { id, of: p, folk: 'sent', job: 'outcast', home: null, health: 1, grudge: {}, parents: [], dye: [9, 10, 11, 8][id % 4], hood: +(id % 3 === 0) }; // prettier-ignore
    return Object.assign(people[id], { name: b.get(p).name, born: -L.age(p), bold: 0.6 * t.bold, ill: !!b.get(p).ill, hues: L.hues(p) }); // prettier-ignore
  }
  // Called while the roads are peopled (wayfarers.js).
  show(add, day) {
    const { roads, stage } = this.g;
    this.world.s.hour = day * 24;
    for (const c of this.camps()) {
      if (Math.hypot(c.x - stage.eye.x, c.z - stage.eye.z) > SEEN + 60) continue;
      if (!c.cave) roads.fires.push({ x: c.x, y: roads.up(c.x, c.z), z: c.z, wide: 1.1, hot: 0.8 });
      for (const [p, o] of this.bodies(c, day)) add(this.world, p, o);
    }
  }
  // [[who, what base/people.js wants to know]] of those at one fire: inside their cave, or before it.
  bodies(c, day, inside = false) {
    return c.men.flatMap((p, i) => {
      const o = !this.world.s.people[num(p)]?.dead && this.where(c, i, day);
      return o && !!o.in === inside
        ? [
            [
              this.#body(p),
              {
                gear: GEAR.none,
                ...(c.way && clad(c.way, num(p), { first: i === 0 })),
                ...o,
                doing: 'outcast',
              },
            ],
          ]
        : [];
    });
  }
  // Their fires, for base/works.js.
  standing(at) {
    return this.camps()
      .filter(c => !c.cave && flat(c, at) < 420)
      .map(c => ({ id: 'sent' + c.id, kind: 'wild', poor: true, x: c.x, z: c.z, yaw: this.#yaw(c), done: 1, many: c.men.length, sig: `${dens(c.men.length, siteOf(c)).length}.${Math.round(c.x)}` })); // prettier-ignore
  }

  // ---------------------------------------------------------------- meeting them
  update(dt, playing) {
    if (!playing || (this.wait -= dt) > 0) return;
    this.wait = 0.4;
    const { g, sim } = this,
      { st } = g;
    const inside = g.caves?.lodgers.now;
    this.near = this.camps().find(c => (inside ? c.id === inside.id : flat(c, st) < 40)) ?? null;
    if (!this.near || st.out) return;
    const met = (g.st.book.law ??= { cities: {}, doors: {} }).met ?? [];
    if (this.near.cave && !inside) {
      // somebody lives in there, and one can turn round
      if (this.smelt === this.near.id || met.includes(this.near.id) || flat(this.near, st) > 14) return;
      this.smelt = this.near.id;
      return g.hint(
        this.near.way
          ? 'The rock over the hole is black a long way up, and the path to it is trodden hard. Nobody is about by day. People have lived in there for a good while.'
          : 'Smoke comes out under the top of the hole, and somebody has swept before it. People live in there.',
        6,
      );
    }
    if (met.includes(this.near.id) || !this.#here().some(o => o.world === this.world)) return;
    g.st.book.law.met = [...met, this.near.id].slice(-20);
    g.hint(
      sim.out(g.village.L.rest.you)
        ? 'A small fire. They look up, and see that you have nowhere to go either, and make room.'
        : this.near.way
          ? 'A fire that has not been out for a long time, and people the colour of it. They look at you with their eyes half shut, as one looks into the light.'
          : this.near.men.length > 1
            ? `A small fire, and ${this.near.men.length} people living at it. They have stopped talking, and look at you.`
            : 'A small fire, and somebody who lives at it. They look up, and wait for what you will do.',
      7,
    );
  }
  // The people whoever is playing has round them: in the cave, or outside.
  #here() {
    const { lodgers } = this.g.caves ?? {};
    return lodgers?.now ? lodgers.list : this.g.roads.people.list;
  }
  hands(st) {
    const out = [];
    if (!this.near) return out;
    for (const o of this.#here()) {
      if (o.world !== this.world || o.dead || o.fray) continue;
      const d = flat(o, st);
      if (d < 2.4 && this.g.village.b.is(o.p.of)) out.push({ d, label: `Talk to ${o.p.name}`, stay: true, act: () => this.g.village.talk(o.p.of) }); // prettier-ignore
    }
    return out;
  }
  #struck(p, hurt) {
    const { L, b } = this.g.village;
    if (!b.is(p.of)) return true;
    p.health -= hurt;
    bearing.of?.wicked(p.health < 0.05 ? 0.12 : 0.03);
    if (p.health > 0.05) return (L.did('struck', p.of, { seen: 0.2 }), false);
    p.dead = true;
    L.die(p.of, 'violence', [L.did('killed', p.of, { w: 3, seen: 0.2 })]);
    return true;
  }

  // ---------------------------------------------------------------- what can become of them, and of whoever sits down with them
  // Would they rob carts, if somebody said it first? About 0 is undecided.
  #wild(p) {
    const { L } = this.g.village,
      t = L.temper(p);
    return 0.5 * t.bold + 0.3 * t.greedy - 0.6 * t.dutiful + 0.6 * L.feel(p, L.you) + (L.lasts(L.home(p)) < 1.5 ? 0.3 : 0) - 0.12; // prettier-ignore
  }
  // They take to the road together, and whoever is playing is their boss (life/bandit.js). Those who do not want to stay where they are.
  #bandits(again) {
    const { g, near, sim } = this,
      { b, L } = g.village,
      yes = near.men.filter(p => !b.get(p).ill && L.age(p) > 14 && this.#wild(p) > 0),
      no = near.men.filter(p => !yes.includes(p));
    if (yes.length < 2)
      return again(yes.length ? `${b.get(yes[0]).name} looks up. Nobody else does. Two are not a band, they are two people who will be found in a ditch.` : 'Nobody says anything. “We were sent away for less,” says somebody then. “I would like to keep my head.”'); // prettier-ignore
    const names = yes.map(p => b.get(p).name),
      at = { x: near.x, z: near.z };
    for (const p of yes) sim.goes(p);
    // their fire is where they already have one, unless somebody stays behind at it
    if (no.length)
      [at.x, at.z] = this.glade([near.x, near.z], Math.floor(g.date()), false) ?? [near.x + 40, near.z];
    g.st.life = Bandit.gathers(g, at, names);
    this.near = null;
    g.shell.play();
    g.hint(`${names.join(' and ')} ${names.length > 2 ? 'are all' : 'are'} looking at you. “Well? Where?” ${no.length ? `The new fire is ${wind({ x: g.st.x, z: g.st.z }, at)} of here.` : 'Talk to them by the fire.'}`, 10); // prettier-ignore
  }
  // Others who live out here, and do not ask where one comes from.
  #others(p) {
    const { g } = this,
      at = this.camps().find(c => c.men.includes(p)),
      o = at && (g.wild?.cards() ?? []).filter(x => x.ways && (x.ways.guests ?? 0) > -0.3 && flat(x, at) < 3500).sort((x, y) => flat(x, at) - flat(y, at))[0]; // prettier-ignore
    if (!o) return null;
    const n = Math.max(1, Math.round(flat(o, at) / 100)) * 100;
    return `There are some who have gone further than we have, ${n > 900 ? `${(n / 1000).toFixed(1).replace('.0', '')} kilometres` : `${n} metres`} ${wind(at, o)} of here. ${(o.ways.fours ?? 0) > 0.3 ? 'They run on their hands, and wear skins.' : 'They have their own ways, and a fire at night.'} They do not ask what you did either.`; // prettier-ignore
  }

  // ---------------------------------------------------------------- what they have to say. [{ head } | { text, small }]
  lines(p, again) {
    const { sim, g } = this,
      { L, b } = g.village,
      o = sim?.out(p);
    if (!o || L.healer.id === p) return [];
    const { you } = L.rest,
      l = [{ head: 'Why they live here' }, { text: this.why(p) }],
      left = this.#left(p, o);
    if (left) l.push({ text: left });
    const mine = sim.out(you),
      others = b.members(b.place(p)).flatMap(h => b.members(h)).filter(q => q !== p); // prettier-ignore
    if (mine) l.push({ text: L.feel(p, you) < -0.2 ? 'And now you. I hope you like it here as much as you deserve.' : 'So they have sent you away as well. Sit down. Nobody here will ask, and everybody here will tell you.' }); // prettier-ignore
    l.push({ text: others.length ? `${others.length === 1 ? `Besides me there is only ${b.get(others[0]).name}` : `There are ${others.length + 1} of us`}. We eat what we catch. ${L.lasts(L.home(p)) < 1.5 ? 'Lately that is not much.' : 'It is enough, mostly.'}` : `There is nobody else at this fire. ${L.lasts(L.home(p)) < 1.5 ? 'And not much on it.' : ''}`.trim() }); // prettier-ignore
    const further = this.#others(p);
    if (further) l.push({ text: further });
    // Whoever has been sent away themselves is listened to. Whoever has the seat of a city has better things to do.
    const { now } = g.life ?? {};
    if (again && g.law.sent && this.near?.men.includes(p) && now?.kind !== 'king' && !(now?.kind === 'bandit' && !now.s.out))
      l.unshift({ act: ['Say that carts go by, not far from here', () => this.#bandits(again)] }, { text: '', small: `Whoever wants to comes with you, and you would be a band.${now && !now.s?.out ? ' What you were until now would be over.' : ''}` }); // prettier-ignore
    return l;
  }
  why(p) {
    const { L, b, said } = this.g.village,
      o = this.sim.out(p),
      e = b.get(o.why),
      t = L.temper(p);
    if (o.town) {
      const { town, for: what, poor, wronged } = e.more;
      if (wronged) return `They say I ${{ theft: 'stole', struck: 'beat a man', defaulted: 'cheated people', forbidden: 'broke their law' }[what]}, in ${town}. ${up(many(e.n, 'time'))}. It was somebody with a coat like mine. In the end I no longer knew what to say, and that was my confession.`; // prettier-ignore
      return {
        theft: poor
          ? `I took bread, in ${town}. The first time they let me off, and then I was hungry again. After ${many(e.n, 'time')} they stood me in front of everybody, and then they showed me the gate.`
          : `I took things, in ${town}. ${up(many(e.n, 'time'))}, that they know of. I was good at it, and then I was not.`,
        struck: `I hit people. I am not proud of it. In ${town} they counted along, and at ${e.n} they were done counting.`,
        defaulted: `I owed half of ${town}. I always meant to pay. They say everybody who stands there says that.`,
        forbidden: `In ${town} somebody decided what one may believe. I went on as before. They were quite friendly about it, until they were not.`,
      }[what];
    }
    // What they were sent away for, as they know it themselves. Somebody else may have done it.
    const deed = b.get(o.root),
      n = (this.sim.s.record[p] ?? []).length,
      place = b.get(o.from).name;
    if (deed.by !== p) return `They say that ${said.what(null, { ...deed, by: p }) ?? 'it was me'}. It was not me. ${n > 1 ? 'The other times it was, and that was enough for them.' : 'Nobody asked twice.'}`; // prettier-ignore
    const what = said.what(p, deed),
      need = deed.more?.because?.need ?? 0;
    return `${what ? `${up(what)}.` : 'You will have heard what I did.'} ${n > 1 ? `It was not the first time. I have stood there ${many(n, 'time')}, and the last time all of ${place} stood round me.` : `Once was enough for ${place}.`} ${need > 0.4 ? 'We had nothing left to eat. Nobody wanted to hear that.' : t.dutiful < 0.35 ? 'I would do it again, only better.' : 'I think about it more than they do.'}`; // prettier-ignore
  }
  #left(p, o) {
    const { L, b } = this.g.village;
    if (o.town) {
      const { left } = b.get(o.why).more;
      return left === 'nobody' ? 'Nobody came to the gate to see me go. I looked.' : `I left ${left} there. I do not know what they were told.`; // prettier-ignore
    }
    const kin = L.kin.children(p).concat(L.kin.parents(p)).concat(b.get(p).wed.filter(w => w.until === null).map(w => w.who)).filter(q => b.is(q) && !L.apart(q)), // prettier-ignore
      fed = b.w.events.findLast(e => e.kind === 'broughtout' && e.to === p && e.day > b.day - 40);
    return [
      kin.length ? `${kin.slice(0, 2).map(q => b.get(q).name).join(' and ')} ${kin.length > 1 ? 'are' : 'is'} still down there.` : '',
      fed && b.is(fed.by) ? `${b.get(fed.by).name} comes out sometimes, with something to eat. Do not tell anybody.` : '',
      o.refused ? 'I asked to come home. They said no.' : `I have been out here for ${many(b.day - o.day, 'day')}. One day I will go and ask.`,
    ].filter(Boolean).join(' '); // prettier-ignore
  }
}

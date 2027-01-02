// The tavern, the smithy and the stable of a great city: where they stand, what is in them, who works and who sits there, and what can be done there.
// The buildings and their insides are made in base/hall.js; what there is in the stores, who comes in the evening, what is said, owed and
// fought about is worked out in base/workshops.js and base/tavern.js, whether anybody is near or not. Here it is only shown, and handed to whoever plays.
// One for each city (city.js): city.places. An inn beside the road (wayside.js) is a Places of its own, with houses of its own.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { lightHall } from 'base/hall.js';
import { addition } from 'base/annex.js';
import { house } from 'base/townplan.js';
import { NAMES } from 'base/workshops.js';
import { SHUT } from 'base/tavern.js';
import { PUPILS } from 'base/pupils.js';
import { GEAR } from 'base/crowd.js';
import { rough } from 'base/handmade.js';
import { hash } from 'base/random.js';
import { told } from './told.js';

const cap = s => s[0].toUpperCase() + s.slice(1),
  part = day => ((day % 1) + 1) % 1,
  // the nth of the city's thousand, and what they do there. Regulars of the tavern follow on from REGULAR.
  STAFF = { 700: ['tavern', 'keeper'], 701: ['tavern', 'server'], 702: ['smithy', 'smith'], 703: ['smithy', 'striker'], 704: ['stable', 'ostler'] }, // prettier-ignore
  LEARNS = Object.fromEntries(Object.entries(PUPILS).map(([kind, q]) => [q.is, kind])), // whose body it is, if there is somebody who learns
  LOADED = ['granary', 'brewhouse'],
  REGULAR = 705,
  NEAR = 52; // from how far one sees what is inside
const LINES = {
  keeper: [
    'Sit where there is a stool that will hold you.',
    'If you want to fight, the street is outside. If you want to fight in here, mind the jugs.',
    'That leg has been mended four times. It is more nail than stool by now.',
  ],
  server: [
    'Mind, it is hot.',
    'If he says he has paid, he has not.',
    'I hear everything in here. I say about half of it.',
  ],
  smith: ['Stand back a little. It spits.', 'You judge it by the colour. That is why it is dark in here.', 'Bring me something broken and I will tell you if it is worth it.'], // prettier-ignore
  striker: [
    'He taps where he wants it. I hit where he taps.',
    'You get used to the noise. People tell me you do.',
  ],
  ostler: ['Never walk round behind one without saying something first.', 'Hay goes up when it snows, and I go up to fetch it.'], // prettier-ignore
};
const WHY = {
  debt: n => [`You have owed me ${n} since last week!`, 'I said I would pay it!'],
  cheat: () => ['Show me those dice. Show me!', 'They are the same dice as yours!'],
  grudge: () => ['You again. I have not forgotten.', 'Then come and remind me.'],
  plate: () => ['That was the last of it. That was mine.', 'It was in my bowl when I looked!'],
  sponger: () => ['That is the fifth one I have bought you. The fifth!', 'I was about to. I was getting up!'],
  trick: () => ['You knew it would come out like that.', 'Of course I knew. That is what a trick is.'],
  beer: () => ['What did you say about my mother?', 'I have never met your mother!'],
};

const NOTHING = { wood: 0, kept: 0, casks: 0, grain: 0, brew: 0, hay: 0, coin: 0, beds: { bed: 0, barn: 0 } };
export class Places {
  constructor(city) {
    this.city = city;
    this.all = this.plots().map(p => ({ ...p, plan: p.P.plan() }));
    this.of = Object.fromEntries(this.all.map(p => [p.kind, p]));
  }
  // Where loads come from that are not from one of these: [x, z] in the city.
  source(kind) {
    const { site } = this.city,
      p = kind === 'gate' ? null : site.place(kind);
    return p ? site.from(p, p.wide * 0.2, p.deep / 2 + 1) : site.gates[0].at(-10, 1.2);
  }
  // What stands there: [{ kind, P: one of PLACES, k, yaw, ... }].
  plots() {
    const { site, kind: how } = this.city;
    return ['tavern', 'stable', 'smithy'].map((kind, i) => {
      const p = site.place(kind),
        k = hash(i, how.look, 971),
        [x, z] = house(p);
      return {
        kind,
        P: addition(kind, p.add, k, { sand: !!how.sand }),
        x,
        z,
        y: p.y,
        k,
        yaw: p.yaw + Math.PI,
      }; // the plan's fronts look the other way
    });
  }
  // The trade's side of it: stores, loads, the tavern's guests.
  get works() {
    const { trade, city } = { trade: this.city.trade, city: this.city };
    const W = trade?.works[trade.set.sides[city.side].seat];
    if (W && !W.tavern.names) W.tavern.names = i => city.thousand?.nameOf(REGULAR + i);
    if (W && !W.tavern.who) W.tavern.who = i => city.thousand?.mind(REGULAR + i); // who they are to residents.js
    return W;
  }
  // What the city's carriers were to bring to the houses of work today and have not set out with, for porters who are somebody (street/rules.js):
  // where each load is, and the door it goes to. One they take on has by: 'porter', and is theirs to bring.
  wants() {
    const W = this.works;
    if (!W) return [];
    for (const l of W.w.loads.filter(l => l.by === 'porter')) W.arrive(l, false); // yesterday's, that never came
    return W.w.loads
      .filter(l => typeof l.by === 'number' && !l.taken && l.out > W.trade.day)
      .map(({ id, what, from, to }) => {
        const p = this.of[to];
        return {
          id,
          what,
          at: this.source(LOADED.includes(from) ? from : 'gate'),
          door: p ? this.on(p, ...p.plan.door[0]) : this.source('brewhouse'),
        };
      });
  }
  load(id) {
    return this.works?.w.loads.find(l => l.id === id);
  }
  // Whether the nth of the city's people works in one of these, or drinks there.
  static has(i) {
    return (i >= 700 && i < REGULAR + 24) || i in LEARNS;
  }
  // Walls and roofs, once. thing: as city.js builds everything.
  raise(thing, list) {
    const gable = !!this.city.kind.gable;
    for (const p of this.all) {
      const askew = { seed: p.k, years: 0.8, means: 0.5, much: 0.32, W: p.P.W, D: p.P.D, H: 3.2, top: 6.5 };
      thing(p.x, p.z, p.yaw, p.y, b => p.P.shell(b, { gable, k: p.k, cloth: this.city.kind.dyes[3] }), {
        fine: true,
        askew,
      });
      p.shell = list.at(-1);
      p.d = p.shell.d;
      p.shell.rooms = [{ c: p.plan.hall.c, h: p.plan.hall.h }, ...(p.plan.more ?? [])];
    }
  }
  // From a place's own frame to the city's, and to the world.
  on(p, x, z) {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    return [p.x + x * c + z * s, p.z - x * s + z * c];
  }
  world(p, x, z) {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    return [p.d.x + x * c + z * s, p.d.z - x * s + z * c];
  }
  local(p, X, Z) {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      x = X - p.d.x,
      z = Z - p.d.z;
    return [c * x - s * z, s * x + c * z];
  }

  // ---------------------------------------------------------------- who is where
  // A spot in one of these places, for city.js: with `via`, the way in from the street.
  #in(kind, q, act, o = {}) {
    act = this.can(act ?? q.act);
    const p = this.of[kind],
      [x, z] = this.on(p, q.x, q.z);
    return {
      x,
      z,
      act,
      yaw: q.yaw + p.yaw,
      gear: GEAR.none,
      place: kind,
      via: p.plan.door.map(([x, z]) => this.on(p, x, z)),
      ...o,
    };
  }
  // What there is a movement for, or else the nearest thing to it.
  can(act = 'idle-a') {
    const { moves } = this.city.g.stage;
    return moves?.has(act) || moves?.uses?.[act]
      ? act
      : ({ drink: 'sitting-idle', smith: 'hammering', bellows: 'farm-watering' }[act] ?? act);
  }
  // Where one of the city's people is in the kth stretch of the day, if that is any of our business. part: of the day.
  spot(m, k, part, from) {
    const { i } = m,
      W = this.works;
    if (!W) return null;
    const learns = i in LEARNS && this.learner(m) && [LEARNS[i], 'pupil'],
      job = STAFF[i] ?? learns,
      late = part > SHUT && part < 0.965,
      h = n => hash(i, k, 972 + n);
    if (job) {
      const [kind, as] = job,
        l = this.of[kind].plan.spots[as];
      if (kind === 'tavern') {
        if (late) return null;
        if (learns) {
          if (part > 0.6 && part < 0.965) return null; // the evening is no place for a child
          const q = l[Math.floor(h(1) * l.length)];
          return this.#in(kind, q, q.act);
        }
        return as === 'keeper'
          ? this.#in(
              kind,
              l[Math.floor(h(1) * l.length)],
              h(2) < 0.5 ? 'idle-listening' : kind === 'tavern' ? 'pour' : 'brushes',
            )
          : this.#in(
              kind,
              l[Math.floor(h(1) * l.length)],
              h(2) < 0.4 ? 'idle-listening' : kind === 'tavern' ? 'serves' : 'brushes',
            );
      }
      if (part > 0.6 && part < 0.965) return null;
      const q =
        kind === 'smithy' && !W.hot ? l.at(-1) : l[h(1) < 0.65 ? 0 : 1 + Math.floor(h(2) * (l.length - 1))];
      return this.#in(kind, q, kind === 'smithy' && !W.hot ? 'idle-foldarms' : q.act, { high: q.high });
    }
    // somebody who has something to sell goes from table to table with it
    const X = W.tavern.s.night?.sells;
    if (X && part > 0.5 && part < SHUT && i < REGULAR && this.#seller(X) === i)
      return this.#in('tavern', this.of.tavern.plan.spots.brawl[1], 'idle-talking');
    if (i >= REGULAR && i < REGULAR + W.tavern.s.folk.length) return this.#guest(m, i - REGULAR, part, h, W);
    // whoever carries something here today
    for (const l of W.w.loads)
      if (l.by === i) {
        const day = (k * 6) / 100,
          led = this.city.g.haulage?.has(`${this.city.name} ${i}`), // then it is not on their own back
          room = led ? ((i % 5) - 2) * 3.4 : 0, // for a cart beside another cart
          gear = led ? GEAR.none : GEAR.pack,
          gone = l.out - (from ?? day);
        if (gone > 0.06 || gone < -0.14) continue;
        if (gone > 0) {
          const [x, z] = this.source(LOADED.includes(l.from) ? l.from : 'gate');
          return { x: x + room, z, act: 'pick-up', gear: GEAR.none };
        }
        const p = this.of[l.to];
        if (!p) {
          const [x, z] = this.source('brewhouse');
          return { x: x + room, z, act: 'interact', gear };
        }
        if (led) {
          // the donkey stays in the street, and what it has brought is taken off before the door
          const [x, z] = this.on(p, ...p.plan.door[0]);
          return { x, z, act: 'interact', gear, yaw: p.yaw + Math.PI };
        }
        const s = p.plan.spots,
          q = s.look?.[1] ?? s.ostler?.[2] ?? s.server[0];
        return this.#in(l.to, q, 'interact', { gear });
      }
    return null;
  }
  // Which place in the city whoever sells there tonight has, or -1.
  #seller(X) {
    if (this.sells !== X) ((this.sells = X), (this.sold = this.city.thousand?.at(X.id) ?? -1));
    return this.sold;
  }
  #guest(m, n, part, h, W) {
    const { s } = W.tavern,
      N = s.night,
      plan = this.of.tavern.plan.spots,
      by = N && part > 0.45 && part < SHUT && N.who.includes(n);
    if (by) {
      // whoever shows something stands up for it, in the middle
      if (N.trick?.by === n && part >= N.trick.at - 0.04 && part < N.trick.at + 0.03) return this.#in('tavern', plan.brawl[0], { song: 'singing', goose: 'dance-charleston' }[N.trick.what] ?? 'idle-talking'); // prettier-ignore
      const f = N.fight;
      if (f?.done && (f.won === f.a ? f.b : f.a) === n && part > f.at) return null; // they have been taken home
      const d = N.dice.indexOf(n),
        rest = N.who.filter(i => !N.dice.includes(i)),
        l = [...plan.sit.slice(0, 4), ...plan.hearth, ...plan.bar, ...plan.sit.slice(4)],
        q = d >= 0 ? plan.dice[d] : l[rest.indexOf(n) % l.length],
        stands = plan.bar.includes(q);
      return this.#in(
        'tavern',
        q,
        stands
          ? h(1) < 0.5
            ? 'idle-talking'
            : 'idle-listening'
          : h(1) < 0.45 && N.beer[n]
            ? 'drink'
            : h(1) < 0.8
              ? 'sitting-talking'
              : 'sitting-idle',
        { seat: q.seat, high: stands ? undefined : plan.hearth.includes(q) ? 0.6 : 0.76, inn: true }, // on the knee, by the fire
      );
    }
    // by day two or three sit about with nothing to do, on the bench outside if the sun shines
    if (part > 0.1 && part < 0.44 && h(3) < 0.13 && s.folk[n].hurt < W.trade.day) {
      const out = n % 5 < 2;
      return this.#in(
        'tavern',
        out ? plan.bench[n % 2] : plan.hearth[n % 4],
        h(1) < 0.5 ? 'drink' : 'sitting-idle',
        {
          seat: (out ? plan.bench : plan.hearth)[0].seat,
          high: 0.6,
          ...(out ? { via: undefined } : {}),
        },
      );
    }
    return null;
  }

  // The stalls of the stable, for whoever keeps the animals (js/keeping.js): one for each, with whose it is. They are filled from there.
  pens() {
    const p = this.of.stable,
      { city } = this;
    if (!p.d || !city.folk.length) return [];
    return p.plan.spots.berth.map((q, i) => {
      const [x, z] = this.world(p, q.x, q.z),
        m = city.folk[[704, 420, 431, 442, 453][i] ?? 460 + i];
      return {
        id: `${city.name}:stall:${i}`,
        x,
        y: p.d.y,
        z,
        yaw: p.yaw,
        w: 2.1,
        d: 2.7,
        owner: { name: m.p.name, id: m.p.id },
        city: city.name,
      };
    });
  }

  // ---------------------------------------------------------------- what is seen
  around(x, z, r, o) {
    for (const p of this.all)
      if (p.fit && Math.hypot(p.d.x - x, p.d.z - z) < r + p.fit.thing.R) o.push(p.fit.thing);
  }
  #sign(p, W) {
    const S = W?.store;
    if (this.dead || !S) return 'x';
    if (p.P.state) return JSON.stringify(this.state(p));
    if (p.kind === 'tavern')
      return [
        S.tavern.wood > 0,
        Math.min(4, Math.ceil(S.tavern.casks)),
        Math.min(4, Math.round(S.tavern.food * 1.6)),
      ].join();
    if (p.kind === 'smithy') return [W.hot, Math.round(S.smithy.iron), ...this.#shelf(S)].join();
    return Math.round(S.stable.hay / 3) + '';
  }
  // Nobody lives here any more: cold hearths, bare shelves, no lamp.
  get dead() {
    return false;
  }
  // For houses that say themselves what can be seen in them: out of what the works have.
  state(p) {
    return p.P.state(this.works.store[p.kind]);
  }
  #shelf(S) {
    return Object.entries(S.smithy.shelf).flatMap(([k, n]) => Array(n).fill(k));
  }
  #fit(p, W) {
    this.#unfit(p);
    const { stage, homes } = this.city,
      S = W?.store,
      b = new Mason(p.k),
      o = {
        tavern: () => ({
          lit: S.tavern.wood > 0,
          beer: Math.min(1, S.tavern.casks / 4),
          food: Math.min(4, Math.round(S.tavern.food * 1.6)),
        }),
        smithy: () => ({ lit: W.hot, iron: Math.min(16, Math.round(S.smithy.iron)), has: this.#shelf(S) }),
        stable: () => ({ hay: Math.min(1.2, S.stable.hay / 12) }),
      }[p.kind];
    rough(
      b,
      p.k,
      q =>
        p.P.fit(q, {
          k: p.k,
          ...(this.dead ? p.P.state(NOTHING) : !S ? {} : p.P.state ? this.state(p) : o()),
        }),
      0.009,
    ); // nobody here owns a straight stool
    const m = new THREE.Mesh(given(b.geometry()), homes.mat),
      R = b.solids.reduce(
        (v, h) => Math.max(v, Math.hypot(Math.max(-h.lo[0], h.hi[0]), Math.max(-h.lo[2], h.hi[2]))),
        0,
      );
    m.rotation.y = p.yaw;
    m.renderOrder = 1;
    p.fit = { on: stage.put(m, p.d, false), thing: { d: p.d, solids: b.solids, rooms: [], R, reach: R } };
    p.sig = this.#sign(p, W);
  }
  #unfit(p) {
    if (!p.fit) return;
    this.city.stage.take(p.fit.on);
    p.fit.on.object.geometry.dispose();
    p.fit = null;
  }
  update(dt, day, st, playing) {
    const { stage } = this.city,
      { eye } = stage,
      W = this.works,
      h = ((day % 1) + 1) % 1;
    let best = null,
      least = NEAR;
    for (const p of this.all) {
      p.far = Math.hypot(p.d.x - eye.x, p.d.z - eye.z);
      if (p.fit && p.far > NEAR + 25) this.#unfit(p);
      if (p.far < NEAR && (!p.fit || ((p.look = (p.look ?? 0) - dt) < 0 && p.sig !== this.#sign(p, W))))
        this.#fit(p, W);
      if (!(p.look > 0)) p.look = 1.5;
      if (p.far < least) {
        least = p.far;
        best = p;
      }
    }
    this.near = best;
    const S = W?.store,
      open = h < SHUT || h > 0.965;
    const warm =
        !!S && { tavern: S.tavern.wood > 0 && open, smithy: W.hot && h < 0.62, stable: false }[best?.kind],
      lamps = this.dead
        ? best?.plan.lamps.map(() => 0)
        : {
            tavern: [warm ? 1 : 0.15, ...(open ? [1, 1, 1] : [0, 0.4, 0])],
            smithy: [warm ? 1 : 0.15, 1],
            stable: [1, 1],
          }[best?.kind];
    // Eyes made for the dark outside would see nothing but glare in here (as in base/within.js).
    const dim = Math.min(1, 1.3 / (stage.exposure || 1));
    lightHall(stage, this, best && { d: best.d, plan: best.plan, lamps: (lamps ?? [1, 1, 1, 1]).map(v => v * dim) }); // prettier-ignore
    this.fire = warm ? best.plan.lamps[0] : null;
    if (W && best?.kind === 'tavern' && playing) this.#evening(dt, day, st, W);
    else this.fight = null;
  }

  // ---------------------------------------------------------------- a fight, when somebody is there to see it
  #evening(dt, day, st, W) {
    const { people, folk, world } = this.city,
      p = this.of.tavern,
      N = W.tavern.s.night,
      f = N?.fight,
      F = this.fight;
    if (F) {
      F.t += dt;
      const on = [F.a, F.b].map(i => people.fray.get(people.id(world, folk[REGULAR + i].p)));
      if (F.t > F.next && F.words.length) {
        this.city.onNews?.(`“${F.words.shift()}”`, 3.5);
        F.next = F.t + 3;
      }
      if (F.over || F.t > 60 || on.some(e => !e)) this.fight = null;
      return;
    }
    if (!f || f.done || day < N.day + f.at || p.far > 34) return;
    const pair = [f.a, f.b].map(i => folk[REGULAR + i]),
      seen = pair.map(m => people.list.find(o => o.p === m.p && !o.dead));
    if (seen.some(o => !o || o.fray)) return;
    f.seen = true;
    this.fight = { a: f.a, b: f.b, t: 0, next: 0, words: WHY[f.why](f.n) };
    pair.forEach((m, i) => {
      const q = p.plan.spots.brawl[i],
        foe = pair[1 - i];
      people.brawl(world, m.p, foe.p, ...this.world(p, q.x, q.z));
      this.#fists(people.fray.get(people.id(world, m.p)), 3 + Math.floor(3 * hash(m.i, N.day, 973)), () => {
        if (this.fight) this.fight.over = true;
        W.tavern.settle(i ? f.a : f.b, true);
        for (const o of pair) {
          const e = people.fray.get(people.id(world, o.p));
          if (e && o !== m && e.foe !== 'you') e.mode = 'back';
        }
      });
    });
  }
  // Whoever plays says that somebody's dice are loaded. If they are, the others have seen it too, and it costs the cheat what is in front of them; if not, it is an insult.
  accuse(i) {
    const { city, works: W } = this,
      T = W.tavern,
      p = T.s.folk[i],
      name = T.name(i),
      m = city.folk[REGULAR + i],
      right = p.cheat > 0 && !(T.day - p.known < 25);
    if (right) {
      const n = Math.min(p.coin, 5);
      p.coin -= n;
      city.g.st.bag.coin += n;
      p.known = Math.floor(T.day);
      delete T.s.you.owes[i];
      city.onNews?.(
        `Somebody picks up ${name}'s dice and throws three sixes, twice. ${n} coin is pushed across to you.`,
        7,
      );
    } else {
      p.grudge.you = 1;
      city.onNews?.(`“Say that again,” says ${name}.`, 5);
    }
    if (p.hot > (right ? 0.75 : 0.35) && !city.g.st.sword) this.punched(m.p);
  }
  #fists(e, takes, onDown) {
    const p = this.of.tavern;
    Object.assign(e, { fists: true, takes, onDown, end: 45 });
    // between the tables, not through them
    e.keep = f => {
      if (f.mode !== 'fight' && f.mode !== 'down') return;
      const [x, z] = this.local(p, f.x, f.z),
        q = this.world(p, Math.max(-2.2, Math.min(2.1, x)), Math.max(-1.35, Math.min(1.45, z)));
      [f.x, f.z] = q;
    };
  }
  // The fire that is burning near by, as homes.js wants its lamps: seen from the middle of the city.
  flames() {
    if (!this.fire) return [];
    const p = this.near,
      [x, z] = this.world(p, this.fire[0], this.fire[2]),
      C = this.city.at;
    return [[x - C.x, p.d.y - C.y + this.fire[1] - (p.kind === 'tavern' ? 0.3 : 0.25), z - C.z, 0.55, 1.4]];
  }
  // Whether whoever plays is in the tavern with nothing in their hands: then a blow is a brawl, and nobody calls the guard for it.
  brawling(st) {
    const p = this.of.tavern;
    if (st.sword || !p.d) return false;
    const [x, z] = this.local(p, st.x, st.z);
    return Math.abs(x) < 7 && Math.abs(z) < 4.6;
  }
  // They have been hit by whoever plays, with a fist. They hit back, until one of them has had enough.
  punched(p) {
    const { people, world, folk, g } = this.city,
      id = people.id(world, p),
      m = folk[p.id - 1],
      n = p.id - 1 - REGULAR,
      f = people.fray.get(id);
    if (f?.mode === 'down') return;
    if (f?.fists && f.takes > 0) {
      if (--f.takes === 0) {
        people.brawls?.drop(f, { fx: f.x - g.st.x, fz: f.z - g.st.z });
        f.onDown?.(f);
      }
      return;
    }
    const o = people.list.find(o => o.p === p);
    if (!o || !m) return;
    world.wrong('city', -0.03);
    people.fray.set(id, { world, p, x: o.x, z: o.z, yaw: o.yaw, mode: 'fight', foe: 'you', t: 0, next: 0.5 });
    this.#fists(people.fray.get(id), 2 + Math.floor(3 * hash(m.i, 3, 974)), () => {
      const guest = this.works?.tavern.s.folk[n];
      if (guest) guest.hurt = Math.floor(this.works.trade.day) + 2;
    });
  }

  // ---------------------------------------------------------------- what can be done there
  hands(st, l) {
    const W = this.works,
      h = ((this.city.now % 1) + 1) % 1,
      reach = (kind, x, z, r, label, act) => {
        const [X, Z] = this.world(this.of[kind], x, z),
          d = Math.hypot(X - st.x, Z - st.z);
        if (d < r) l.push({ d: d * 0.6, label, act });
      };
    if (!W || !this.near || Math.abs(st.y - this.near.d.y) > 2.5) return;
    if (this.near.kind === 'tavern' && (h < SHUT || h > 0.965)) {
      const T = W.tavern,
        at = this.of.tavern.plan.spots;
      reach('tavern', 3.45, 0.35, 2.1, 'Ask for a beer', () => this.city.g.inn.counter(this));
      if (h > 0.46 && T.s.night?.dice.length && Math.floor(this.city.now) === T.s.night.day && !this.fight)
        reach('tavern', at.dice.reduce((v, q) => v + q.x / at.dice.length, 0), at.dice.reduce((v, q) => v + q.z / at.dice.length, 0), 2.2, 'Sit down to the dice', () => this.city.g.inn.dice(this)); // prettier-ignore
    }
    if (this.near.kind === 'tavern' && !this.fight) {
      const label = this.city.g.inn.label?.(this),
        [q] = this.of.tavern.plan.spots.hearth;
      if (label) reach('tavern', q.x, q.z, 2.4, label, () => this.city.g.inn.room(this));
    }
    if (this.near.kind === 'smithy' && h < 0.62)
      reach('smithy', 4.4, 0, 2.6, 'See what the smith has', () => this.city.g.trade('smith', this.word('smithy'), this.counter())),
        reach('smithy', 0.2, -4.6, 1.8, 'See what the smith has', () => this.city.g.trade('smith', this.word('smithy'), this.counter())); // prettier-ignore
  }
  // The smith's shelf, as the shop (game/having.js) wants it.
  counter() {
    const W = this.works;
    return W
      ? { left: k => W.store.smithy.shelf[k] ?? 0, take: k => W.buy(k), put: (k, coin) => W.sell(k, coin), coin: () => Math.floor(W.store.smithy.coin) } // prettier-ignore
      : undefined;
  }
  // How a place is doing, in a sentence or two.
  word(kind) {
    const W = this.works;
    if (kind !== 'smithy') return '';
    const { smithy: M } = W.store;
    return W.hot
      ? M.doing
        ? `There is ${M.doing.what === 'plates' ? 'a breastplate' : ({ long: 'a long sword', axe: 'an axe' }[M.doing.what] ?? `a ${M.doing.what}`)} on the anvil.`
        : 'The fire is in.'
      : M.iron < 1
        ? 'The forge is cold. There is no iron.'
        : 'The forge is cold. There is no charcoal.';
  }
  // Whoever learns in the tavern or at the smith's (base/pupils.js), with the body m has: their own name and size. Null where nobody does.
  learner(m) {
    const p = this.works?.pupils.of(LEARNS[m.i]) ?? null;
    if (!p) return null;
    m.p.name = p.name;
    m.p.born = -p.age;
    return p;
  }
  #learns(m, n) {
    const p = this.learner(m);
    if (!p) return null;
    const smith = LEARNS[m.i] === 'smithy',
      { trade, pupils: P } = this.works,
      f = trade.lives.feels(P.mind(LEARNS[m.i]), P.master(LEARNS[m.i])),
      from = trade.node[p.from]?.name,
      l = p.done
        ? ['I know it now. I am looking for somewhere that has no smith yet.', 'I know it now. I am looking for a house by a road, with a good roof.'].filter((_, i) => i === +!smith) // prettier-ignore
        : p.skill < 0.3
          ? smith
            ? [
                'I am allowed to sweep. I am not allowed to touch.',
                'Everything here is hot. Also what does not look it.',
              ]
            : [
                'I wash the jugs. There are always more jugs.',
                'I am not to listen to what they say. It is very loud, though.',
              ]
          : smith
            ? ['I made a nail. A whole one.', 'You must hit it before you have finished thinking about it.']
            : ['I can carry six. Seven, once.', 'You learn who pays by their shoes.'];
    if (from && !p.done) l.push(`I walked here from ${from}. By myself.`);
    if (f < -0.12) l.unshift(smith ? 'Do not ask me about my hand. Please.' : 'Not so loud. I am supposed to be downstairs.'); // prettier-ignore
    return l[n % l.length];
  }
  // What somebody here says, or nothing.
  says(m, n) {
    if (m.i in LEARNS) return this.#learns(m, n);
    const W = this.works,
      job = STAFF[m.i]?.[1];
    if (!W) return null;
    const S = W.store,
      T = W.tavern,
      one = l => l[Math.floor(hash(m.i, n, 975) * l.length)];
    if (job === 'keeper' || job === 'server') {
      if (S.tavern.casks < 1 && S.tavern.beer < 1)
        return 'There is no beer. There is a cask on its way, they say. They have been saying it since noon.';
      const e = T.s.log.at(-1);
      if (e && W.trade.day - e.day < 4 && n % 2 === 0)
        return `${T.name(e.a)} and ${T.name(e.b)} went at it ${W.trade.day - e.day < 1 ? 'tonight' : 'the other night'}. ${{ debt: 'Money.', cheat: 'Dice.', grudge: 'They have been at it for weeks.', plate: 'It was about the last bowl.', sponger: 'One of them never buys.', trick: 'It was a bet. It is always a bet.', beer: 'Nobody knows what about, least of all them.' }[e.why]} ${T.name(e.won)} walked home.`;
      const N = T.s.night,
        owes = T.s.folk.filter(p => p.slate > 3).sort((a, b) => b.slate - a.slate)[0];
      if (T.s.you.bill > 2 && n % 3 === 0) return `There are ${T.s.you.bill} strokes here under “stranger”. I do not know many strangers.`; // prettier-ignore
      if (owes && n % 3 === 1) return `${T.name(owes.i)} has ${owes.slate} on the slate. I have stopped saying it aloud. I point.`; // prettier-ignore
      if (N?.trick?.went === 'well' && Math.floor(this.city.now) === N.day && n % 3 === 2 && part(this.city.now) > N.trick.at) return `Did you see ${N.trick.name}? I have seen it forty times. I still look.`; // prettier-ignore
      return one(LINES[job]);
    }
    if (job === 'smith' && !W.hot)
      return this.word('smithy').replace('The forge is cold. ', 'Cold, as you see. ');
    if (job === 'ostler' && S.stable.hay < 3)
      return 'That is the last of the hay. If none comes by tomorrow I do not know what I shall give them.';
    if (job) return one(LINES[job]);
    const load = W.w.loads.find(l => l.by === m.i && l.taken);
    if (load) return `${cap(NAMES[load.what])}, for the ${load.to}. Mind your back.`;
    const i = m.i - REGULAR;
    if (!T.s.folk[i]) return null;
    return this.gossip(i, n);
  }
  // One of the regulars: what they owe, what they mind, and what they have heard, from whom.
  gossip(i, n) {
    const T = this.works.tavern,
      p = T.s.folk[i],
      { you } = T.s,
      top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];
    if (you.owes[i] && n % 2 === 0) return `You owe me ${you.owes[i]}. I am only saying it.`;
    if (you.owed[i] && n % 2 === 0) return `I know, I know. ${you.owed[i]}. When I am paid.`;
    if (p.slate > 2 && n % 4 === 3) return `I am drinking on the slate. It is the same beer. It only tastes of ${T.name(-5)}.`; // prettier-ignore
    const g = top(p.grudge),
      o = top(p.owes);
    if (n % 3 === 1 && g && g[1] > 0.3)
      return `If ${g[0] === 'you' ? 'that stranger' : T.name(+g[0])} comes over here, I shall not be answerable.`;
    if (n % 3 === 2 && o) return `Do not tell ${T.name(+o[0])} I am here. It is only ${o[1]}.`;
    const k = T.tells(i, n);
    return k && this.heard(k);
  }
  // Something that is told on: { e: the deed, from: who told them, as tavern.js has it }.
  heard(k) {
    const T = this.works.tavern,
      node = this.city.g.roads,
      line = told(k.e, id => (id === 'you' ? 'somebody on foot' : node.name1(id))).replace(
        'in the tavern in The',
        'in The',
      ),
      by =
        k.from >= 0
          ? `${T.name(k.from)} says `
          : k.from === -2
            ? 'I was sitting right there: '
            : 'They say on the market that ';
    return (
      by +
      (/^(A|An|The|You|They|Somebody|People|Guards|Arms|Nobody) /.test(line)
        ? line[0].toLowerCase() + line.slice(1)
        : line)
    );
  }
  // From where to see it, and what to look at: [x, z, x, z].
  front(kind) {
    const p = this.of[kind],
      f = p.plan.door[0];
    return [...this.on(p, f[0] - 1.2, f[1] - 4.2), ...this.on(p, f[0] + 0.6, 0)];
  }
  inside(kind) {
    const p = this.of[kind],
      f = p.plan.door[2] ?? p.plan.door.at(-1);
    return [...this.on(p, f[0], f[1] - 0.2), ...this.on(p, { tavern: 0.6, smithy: -3.2, stable: -2 }[kind], 2)]; // prettier-ignore
  }
}

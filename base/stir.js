// What people make of it when something happens among them: somebody is shoved, two begin to beat each other, one is left lying there. Most take no notice and go
// on, and are held up by those who do; so a small jam builds up behind it by itself, and is gone again a little after. Some take a step back, some stop and look,
// round a beating they stand in a ring, one of them joins in, and now and then somebody tries to stop it.
// Nothing of it is written down beforehand. What somebody does follows from who they are (how bold, how old, a guard, fond of the one it happens to, in a
// hurry) and from what they have in front of them; whoever is shoved shoves back, or fights, or goes, and all the rest is only what comes of that.
//   const stir = new Stir(people, { shut })       shut(x, z, y): a wall is there
//   stir.push(by, o, dx, dz, hard)                o is shoved that way. by: who did it, an id or 'you'. hard: 0..1, from an elbow to being run into
//   stir.beat(a, b)                               two go for each other with their fists; b may be 'you'
//   stir.punched(o, hit, weight)                  whoever is playing has struck o with bare hands
//   stir.update(list, now, dt, st)                list: everybody as people.js has them; changed in it is whoever is held up, stops or is in it
// What a game may say of its people, on the world they live in: bold(p) 0..1, bond(p, q) 0..1, how fond p is of q. `people.rough`: how many times a minute
// somebody among a hundred is shoved out of the way without anybody having asked for it.
// Where people are by the hour goes on without them, as in makeway.js: they are late on their own way, and hurry a little afterwards.
import { hash } from './random.js';
import { ACTS } from './acts.js';
import { Actor, pushed, hold, longOf } from './acting.js';
import { Late } from './late.js';

const { hypot, min, max, abs, sin, cos, atan2, floor, exp, PI } = Math,
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  FAR = 45, // metres: further off nobody sees it
  AGAIN = 0.4, // how much faster than usual they go until they are where they should be
  LONG = 60, // seconds: nobody lets themselves be held up for longer
  RING = 2.6, // metres from the middle of a fight to those who look on
  ROW = 0.62,
  HITS = 0.4, // seconds until the hands are there (acts.js, pushes)
  // from how far off somebody notices
  SEEN = { shoved: 5, beating: 9.5, dead: 5 },
  LOOKS = ['idle-foldarms', 'idle-subtle', 'idle-listening', 'idle-subtle'],
  CHEERS = ['cheer-one-arms', 'insult', 'cheer-two-arms', 'angry', 'clapping', 'argues'],
  SAYS = {
    glares: [
      'Watch where you are going.',
      'What was that for?',
      'Keep your hands to yourself.',
      'Do that again. Go on.',
    ],
    shoves: ['You want to push somebody?', 'Get off me.', 'Go and push your own people.'],
    fights: ['Right. Come here.', 'That is enough out of you.', 'You have had that coming.'],
    parts: ['Leave them be!', 'That is enough! Enough!', 'Stop it, the pair of you.'],
    joins: ['I saw that!', 'Pick on me instead.'],
  };

export class Stir {
  constructor(people, { shut = () => false } = {}) {
    Object.assign(this, { people, shut });
    this.who = new Map(); // whoever is late, or has something to do with it
    this.scenes = [];
    this.sore = new Map(); // how often somebody has been shoved lately
    this.bumps = new Map(); // shoulders that were knocked against in passing
    this.soon = []; // hands that are on their way
    this.now = 0;
    this.n = 0;
    this.last = -9;
  }
  // Never the same twice, but the same again from the same beginning.
  #r() {
    return hash(++this.n, 7, 2231);
  }
  get weave() {
    return this.people.weave;
  }
  has(id) {
    return !!this.who.get(id)?.on;
  }
  // Whether anybody is thrown to the ground, or being beaten, near there.
  #scene(kind, x, z, more) {
    const s = {
      id: ++this.n,
      kind,
      x,
      z,
      t: this.now,
      who: new Set(),
      ring: new Map(),
      over: 0,
      calm: 0,
      ...more,
    };
    this.scenes.push(s);
    return s;
  }
  bold(o) {
    const { world, p } = o;
    return (world.bold?.(p) ?? p.bold ?? 0.4) * (world.age(p) > 58 ? 0.5 : 1);
  }
  #bond(o, id) {
    const q = id !== undefined && this.at.get(id)?.p,
      { p, world } = o;
    if (!q || q === p) return 0;
    if (p.partner === q.id || p.parents?.includes?.(q.id) || q.parents?.includes?.(p.id)) return 1;
    if (o.party && o.party === this.at.get(id).party) return 0.8;
    return world.bond?.(p, q) ?? 0;
  }
  // Whether this is any business of theirs: not of soldiers on the march, of children, of those on a horse, or of whoever is no human being.
  #minds(o) {
    return !(o.march || o.rides || o.dead || o.lift || o.rig || o.world.kin(o.p) !== 'human' || o.world.age(o.p) < 16 || this.people.makeway?.has(o.id)); // prettier-ignore
  }
  #of(o) {
    let w = this.who.get(o.id);
    if (!w) {
      this.who.set(o.id, (w = { id: o.id, h: k => hash(o.id, k, 2237), trail: new Late(), late: 0, x: 0, z: 0, yaw: o.yaw, on: false, stuck: 0, seen: new Map(), role: null, at: { x: o.x, z: o.z } })); // prettier-ignore
      const s = this.weave?.of(o.id); // where they are seen, a little beside where they should be
      if (s && hypot(s[0] - o.x, s[1] - o.z) < 2) w.at = { x: s[0], z: s[1] };
      w.trail.put(this.now, o);
    }
    return w;
  }
  // They leave off what they were about, just where they are seen to be.
  #takes(w) {
    if (w.on) return;
    w.on = true;
    if (this.weave) [w.x, w.z] = this.weave.settles(w.id);
  }

  // ---------------------------------------------------------------- what is done to somebody
  push(by, o, dx, dz, hard = 0.4, deep = 0) {
    const w = this.who.get(o.id);
    if (!this.#minds(o) || w?.hit || (this.people.fray.has(o.id) && !this.people.fray.get(o.id).stir))
      return false;
    const v = this.#of(o),
      l = hypot(dx, dz) || 1,
      age = o.world.age(o.p),
      falls = this.#r() < hard * hard * (age > 58 ? 1.5 : 1) * (o.p.job === 'guard' ? 0.4 : 1) - 0.05;
    this.#takes(v);
    this.people.fray.delete(o.id);
    this.#hits(v, o, dx / l, dz / l, { falls, by, deep, soft: deep > 0 });
    const n = this.sore.get(o.id);
    if (!deep) this.sore.set(o.id, { n: (n && this.now - n.t < 60 ? n.n : 0) + 1, t: this.now });
    let s = this.scenes.find(s => s.kind === 'shoved' && hypot(s.x - v.at.x, s.z - v.at.z) < 2.5 && !s.over);
    s ??= this.#scene('shoved', v.at.x, v.at.z, { hurt: o.id, by, falls });
    s.falls ||= falls;
    s.last = this.now;
    s.who.add(o.id).add(by);
    v.hit.scene = s;
    return true;
  }
  #hits(w, o, dx, dz, how) {
    const P = pushed(w.yaw, dx, dz, how.falls);
    w.role = null;
    w.hit = {
      t: this.now,
      dx,
      dz,
      ...how,
      up: 0,
      stays: how.beaten ? 9 + 9 * this.#r() : 0.8 + 2.2 * this.#r(),
    };
    w.hit.actor = new Actor(P.name, { x: w.at.x, z: w.at.z, yaw: P.yaw, mirror: P.mirror, tall: o.tall }, ...(how.beaten ? ['curls'] : [])); // prettier-ignore
  }
  // Two with their fists. Whoever is already in it goes on with the one they have.
  beat(a, b) {
    const { fray } = this.people,
      of = id => this.scenes.find(s => s.kind === 'beating' && !s.over && s.who.has(id)),
      o = this.at.get(a),
      q = b === 'you' ? null : this.at.get(b),
      foe = b === 'you' ? this.st : q;
    if (!o || !foe || !this.#minds(o) || (q && !this.#minds(q))) return null;
    const s =
      of(b) ?? of(a) ?? this.#scene('beating', (o.x + foe.x) / 2, (o.z + foe.z) / 2, { by: a, hurt: b });
    s.who.add(a).add(b);
    if (!fray.has(a)) this.#fists(o, b, s);
    if (q && !fray.has(b)) this.#fists(q, a, s);
    return s;
  }
  // Nobody has anything more to do with that one.
  ends(id) {
    for (const [k, f] of this.people.fray) if (f.stir && f.foe === id) this.people.fray.delete(k);
    for (const s of this.scenes) if (s.who.has(id)) s.over ||= this.now;
  }
  #fists(o, foe, scene) {
    const w = this.#of(o),
      { people } = this;
    this.#takes(w);
    w.role = w.hit = null;
    let ok = [w.at.x, w.at.z];
    people.fray.set(o.id, {
      world: o.world,
      p: o.p,
      x: w.at.x,
      z: w.at.z,
      yaw: w.yaw,
      mode: 'fight',
      foe,
      t: 0,
      next: 0.3 + 0.6 * this.#r(),
      end: foe === 'you' ? 40 : 16 + 16 * this.#r(),
      reach: 9, // nobody is run after for long
      fists: true,
      stir: scene,
      takes: 3 + floor(4 * this.#r()) + (o.p.job === 'guard' ? 2 : 0),
      onDown: f => this.#beaten(o.id, f),
      keep: f => {
        if (this.shut(f.x, f.z, f.y ?? 0)) [f.x, f.z] = ok;
        else ok = [f.x, f.z];
      },
    });
  }
  // They have had enough, and stay down for a while.
  #beaten(id, f) {
    const w = this.who.get(id),
      o = this.at.get(id);
    if (!w || !o) return;
    w.at = { x: f.x, z: f.z };
    w.yaw = f.yaw;
    const back = f.fell === 'front' ? 1 : -1;
    this.people.fray.delete(id);
    this.#hits(w, o, back * sin(f.yaw), back * cos(f.yaw), {
      falls: true,
      beaten: true,
      by: f.foe,
      scene: f.stir,
    });
    f.stir.down = id;
    const v = this.who.get(f.foe),
      q = this.at.get(f.foe);
    if (
      v &&
      q &&
      this.#r() < 0.25 + 0.7 * this.bold(q) - (q.p.job === 'guard' ? 0.5 : 0) &&
      !this.#bond(q, id)
    ) {
      this.people.fray.delete(f.foe);
      this.#takes(v);
      v.role = { kind: 'kicks', to: id, s: f.stir, t: this.now, until: this.now + 7, leaves: true, how: this.#r() < 0.65 ? 'kicks' : 'stamps', times: 1 + floor(3 * this.#r()) }; // prettier-ignore
    }
  }
  // Bare hands. true: this has been seen to, and it is a matter between the two of them.
  punched(o, hit, { weight = 1, stopped = false } = {}) {
    const { people, st } = this,
      f = people.fray.get(o.id);
    if (!st || st.sword || !this.#minds(o) || (f && !f.stir) || this.who.get(o.id)?.hit?.falls) return false;
    if (!this.at?.has(o.id) || o.world.calm?.(o.x, o.z)) return false;
    if (!f) {
      o.world.wrong?.(o.p.folk, -0.03);
      const was = this.who.get(o.id);
      if (was) was.hit = null;
      if (this.#temper(o, 'you', 0.45) < 0.42) {
        this.push('you', o, hit.fx ?? hit.dx, hit.fz ?? hit.dz, 0.55);
        o.world.beaten?.(o);
        return true;
      }
      this.beat(o.id, 'you');
      this.#says('fights', o);
    }
    o.world.beaten?.(o); // whoever stands there may have something to say about it
    people.brawls.feel(o, hit, { weight });
    const g = people.fray.get(o.id);
    if (g && !stopped && --g.takes <= 0) {
      people.brawls.drop(g, hit);
      g.onDown(g);
    }
    return true;
  }
  // How much somebody will put up with: from 0, not a word, to 1.
  #temper(o, by, more = 0) {
    const n = this.sore.get(o.id)?.n ?? 1,
      armed = by === 'you' && this.st?.sword ? 0.4 : 0;
    return (
      0.45 * this.bold(o) +
      0.45 * this.#r() +
      0.17 * (n - 1) +
      more +
      (o.p.job === 'guard' ? 0.25 : 0) -
      armed
    );
  }
  #says(what, o) {
    if (o && hypot(o.x - this.st.x, o.z - this.st.z) < 9 && !(this.now - this.said < 3)) {
      this.said = this.now;
      this.people.onSay?.(SAYS[what][floor(this.#r() * SAYS[what].length)], 2.6, o);
    }
  }
  // On their feet again: what now?
  #answers(o, w, hit) {
    const by = hit.by,
      q = by === 'you' ? this.st : this.at.get(by);
    if (hit.soft || hit.beaten || !q || (by !== 'you' && q.dead) || (by === 'you' && this.st.out)) return;
    const T = this.#temper(o, by, hit.falls ? 0.12 : 0),
      d = hypot(q.x - w.at.x, q.z - w.at.z);
    if (d > 7 || T < 0.3) return;
    if (T > 0.82 && d < 5) {
      this.beat(o.id, by);
      if (by === 'you') this.#says('fights', o);
    } else if (T > 0.6 && d < 4)
      w.role = { kind: 'shoves', to: by, t: this.now, until: this.now + 5, hard: 0.35 + 0.3 * this.#r() }; // prettier-ignore
    else {
      w.role = { kind: 'glares', to: by, t: this.now, until: this.now + 1.6 + 2.6 * this.#r() };
      if (by === 'you') this.#says('glares', o);
    }
  }

  // ---------------------------------------------------------------- one step for everybody
  update(list, now, dt, st) {
    this.now = now;
    this.st = st;
    this.at = new Map(list.map(o => [o.id, o]));
    this.rigs = list.filter(o => o.rig && o.d < FAR).map(o => o.rig); // nobody stands in a cart
    if (dt <= 0) return;
    this.#rough(list, dt);
    this.#happens(list, dt);
    if (!this.scenes.length && !this.who.size) return;
    for (const e of [...this.soon])
      if (now >= e.t) {
        this.soon.splice(this.soon.indexOf(e), 1);
        e.act();
      }
    for (const o of list) {
      if (o.d > FAR || o.march || o.dead || o.lift) continue;
      if (this.people.makeway?.has(o.id)) {
        this.#leaves(o.id);
        continue;
      }
      let w = this.who.get(o.id);
      const s = this.#near(w?.at ?? o);
      if (!w) {
        const still = o.exact || o.seat || o.sit || o.down || o.rides,
          behind = !s && this.weave && !still && this.#ahead(o, o.x, o.z, -sin(o.yaw), -cos(o.yaw));
        // whoever comes up behind somebody who is held up is part of it as well
        if (!s && !(behind && this.who.get(behind.q.id)?.on && behind.v < 0.3)) continue;
        if (still || this.people.fray.has(o.id)) {
          if (s && !o.look && !this.people.fray.has(o.id)) this.#looks(o, s);
          continue;
        }
        w = this.#of(o);
      }
      w.now = now;
      w.trail.put(now, o, { on: w.on, long: w.late + LONG });
      this.#one(o, w, true, s, dt);
    }
    // whoever would be gone by now, but was held up
    for (const [id, w] of this.who) {
      if (w.now === now) continue;
      if (!w.on || now - (w.now ?? now) > 1.5 * LONG || !w.trail.last) {
        this.#leaves(id);
        continue;
      }
      const o = { ...w.trail.last.item, rig: null, hauls: null };
      o.d = hypot(w.at.x - st.x, w.at.z - st.z);
      if (o.d < FAR) this.#one(o, w, false, this.#near(w.at), dt);
      if (w.on && o.d < FAR) list.push(o);
      else this.#leaves(id);
    }
    this.#knocked();
  }
  #knocked() {
    for (const [id, b] of this.bumps) {
      const o = this.at.get(id),
        t = this.now - b.t;
      if (!o || t > longOf('bumped')) this.bumps.delete(id);
      else o.plays ??= { name: 'bumped', t, mirror: b.mirror };
    }
  }
  #leaves(id) {
    const w = this.who.get(id);
    if (w) for (const s of this.scenes) this.#gives(s, w);
    this.who.delete(id);
  }
  #near({ x, z }) {
    let best = null,
      least = 1e9;
    for (const s of this.scenes) {
      const d = hypot(s.x - x, s.z - z) - SEEN[s.kind];
      if (d < 4 && d < least) [best, least] = [s, d];
    }
    return best;
  }
  // Where it is, and whether it is over.
  #happens(list) {
    const { people, now, st } = this;
    for (const l of people.lying) {
      if (this.dead?.has(l)) continue;
      (this.dead ??= new WeakSet()).add(l);
      if (this.began && !l.old && !l.bones && hypot(l.x - st.x, l.z - st.z) < FAR)
        this.#scene('dead', l.x, l.z, { l, hurt: people.id(l.how.world, l.how.p) });
    }
    this.began = true;
    for (const s of this.scenes) {
      if (s.kind === 'shoved') {
        const w = this.who.get(s.hurt);
        if (w?.hit) Object.assign(s, w.at);
        if (!w?.hit && now - s.last > 1.5) s.over ||= now;
      } else if (s.kind === 'dead') {
        if (now - s.t > 90 || !people.lying.includes(s.l)) s.over ||= now;
      } else {
        let n = 0,
          x = 0,
          z = 0,
          fights = 0;
        const put = (p, k) => ((n += k), (x += p.x * k), (z += p.z * k));
        for (const id of s.who) {
          const f = people.fray.get(id),
            w = this.who.get(id);
          if (w?.role?.kind === 'kicks') s.last = now;
          if (id === 'you') {
            if ([...people.fray.values()].some(f => f.stir === s && f.foe === 'you' && f.mode === 'fight'))
              put(st, 1.5);
          } else if (f?.stir === s && f.mode === 'fight') (put(f, 1), fights++);
          else if (w?.hit?.beaten) put(w.at, 1);
        }
        if (n) {
          // the ring does not run after them: it gives way, and closes again
          const k = 1 - exp(-0.9 * max(0, now - (s.moved ?? now)));
          s.x += (x / n - s.x) * k;
          s.z += (z / n - s.z) * k;
          s.moved = now;
        }
        if (fights) s.last = now;
        else if (now - (s.last ?? s.t) > 1.2) s.over ||= now;
      }
    }
    this.scenes = this.scenes.filter(s => !s.over || now - s.over < 5);
    for (const [id, n] of this.sore) if (now - n.t > 60) this.sore.delete(id);
  }
  // Now and then somebody has no patience, and puts whoever is in front of them out of their way.
  #rough(list, dt) {
    const often = this.people.rough ?? 0.12;
    if (!often || this.#r() > (often * dt * list.length) / 6000) return;
    const o = list[floor(this.#r() * list.length)];
    if (!o || o.d > 32 || !this.#walks(o) || this.bold(o) < 0.45 || o.p.job === 'guard') return;
    const q = this.#ahead(o, o.x, o.z, -sin(o.yaw), -cos(o.yaw)),
      p = q && this.at.get(q.q.id);
    if (p && q.d < 1.3 && this.#minds(p) && !p.exact) this.#off(this.#of(o), p.id, 0.3 + 0.4 * this.#r());
  }
  #walks(o) {
    return this.#minds(o) && !(o.exact || o.seat || o.sit || o.down || this.people.fray.has(o.id));
  }
  #off(w, to, hard) {
    this.#takes(w);
    w.role = { kind: 'shoves', to, t: this.now, until: this.now + 4, hard };
    this.last = this.now;
  }
  #ahead(o, x, z, fx, fz, thin = 0) {
    return this.weave?.ahead(o.id, x, z, fx, fz, { r: max(-0.25, (o.rig ? 0.75 : 0.24) - thin), far: o.rig ? 2 : 1.1, of: o.party?.id ?? null }); // prettier-ignore
  }
  #looks(o, s, most = 2) {
    const a = wrap(atan2(o.x - s.x, o.z - s.z) - o.yaw);
    o.look = abs(a) < most ? -a : 0;
  }

  #one(o, w, live, s, dt) {
    const { now, people } = this,
      f = people.fray.get(o.id);
    if (w.late > LONG + 20) w.role = null;
    if (f) {
      // in it: brawl.js moves them, and here is only kept how late that makes them
      if (!w.on) return;
      w.late += dt;
      const p = w.trail.at(now - w.late);
      w.x = f.x - p.x;
      w.z = f.z - p.z;
      w.yaw = f.yaw;
      w.at = { x: f.x, z: f.z };
      this.#puts(o, w, p);
      return;
    }
    if (w.hit) return this.#struck(o, w, dt);
    if (s && !w.seen.has(s.id) && !w.role) this.#notices(o, w, s);
    if (w.role) {
      this.#takes(w);
      if (this.#plays(o, w, w.role, dt)) return;
      for (const s of this.scenes) this.#gives(s, w);
      w.role = null;
    }
    this.#passes(o, w, live, s, dt);
  }
  // What they do about it, once and for all.
  #notices(o, w, s) {
    const { now } = this,
      d = hypot(s.x - w.at.x, s.z - w.at.z);
    if (d > SEEN[s.kind] || s.over || s.who.has(w.id) || o.exact || o.seat || o.sit || o.d > 40) return;
    const { p } = o,
      bold = this.bold(o),
      guard = p.job === 'guard',
      fond = this.#bond(o, s.hurt),
      q = this.#r(),
      kid = o.world.age(p) < 16,
      stay = (a, b) => now + a + b * this.#r(),
      are = kind => [...this.who.values()].filter(v => v.role?.kind === kind && v.role.s === s).length;
    if (o.rig || o.world.kin(p) !== 'human') return void w.seen.set(s.id, 'passes');
    let role = null;
    if (s.kind === 'shoved') {
      if (s.falls && !are('helps') && !kid && q < 0.1 + fond) role = { kind: 'helps', until: stay(5, 3) };
      else if (d < 2 && q < 0.6) role = { kind: 'back', until: stay(1.2, 2) };
      else if (d > 1.2 && q > (s.falls ? 0.76 : 0.88)) role = { kind: 'stares', until: stay(2, 6) };
    } else if (s.kind === 'dead') {
      if (fond > 0.4) role = { kind: 'mourns', until: stay(30, 25) };
      else if (d < 2 && q < 0.4) role = { kind: 'back', until: stay(1, 1.6) };
      else if (q > 0.88) role = { kind: 'stares', until: stay(3, 7) };
    } else {
      // those who come at whoever is playing are never more than a handful
      const you = s.who.has('you'),
        side = you ? 'you' : fond ? this.people.fray.get(s.hurt)?.foe : null,
        armed = you && this.st.sword;
      if (!kid && !are('parts') && q < (guard ? 1 : fond ? 0.25 : 0.035 + 0.05 * bold))
        role = { kind: 'parts', until: stay(9, 6), tries: 0 }; // prettier-ignore
      else if (
        !kid &&
        !armed &&
        side &&
        s.who.size < 7 &&
        q < 0.35 * fond + (you ? 0.55 * max(0, bold - 0.35) : 0)
      )
        role = { kind: 'joins', side, until: stay(3, 1) }; // prettier-ignore
      else if (q > (kid ? 0.3 : 0.55) + 0.014 * s.ring.size)
        role = { kind: 'ring', until: Infinity, stays: 1 + 4 * this.#r() };
      else if (d < RING + 0.4) role = { kind: 'back', until: stay(1.5, 3) };
    }
    w.seen.set(s.id, role?.kind ?? 'passes');
    if (role) w.role = { ...role, s, t: now };
    // whoever has it right before them starts back from it
    if (role?.kind === 'back' && d < 2.3 && abs(wrap(atan2(w.at.x - s.x, w.at.z - s.z) - w.yaw)) < 1.1) {
      this.#takes(w);
      w.hit = { t: now, soft: true, deep: 9, then: w.role, actor: new Actor('stepsback', { x: w.at.x, z: w.at.z, yaw: atan2(w.at.x - s.x, w.at.z - s.z), tall: o.tall }) }; // prettier-ignore
      w.role = null;
    }
  }
  // A place in the ring, as near to where they come from as there is one.
  #place(s, w) {
    let k = w.role.key;
    const at = (row, i) => {
      const R = RING + row * ROW,
        n = floor((2 * PI * R) / 0.6),
        a = ((i + 0.5 * (row % 2)) / n) * 2 * PI;
      return [s.x + R * cos(a), s.z + R * sin(a)];
    };
    if (k !== undefined && !(this.now - w.role.asked > 1.5)) return at(...w.role.slot);
    const a = atan2(w.at.z - s.z, w.at.x - s.x);
    let best = null,
      least = 1e9;
    for (let row = 0; row < 3; row++) {
      const n = floor((2 * PI * (RING + row * ROW)) / 0.6);
      for (let i = 0; i < n; i++) {
        const key = `${row} ${i}`,
          off = abs(wrap((2 * PI * i) / n - a)) * RING + row * 0.7 - (key === k ? 0.8 : 0),
          by = s.ring.get(key);
        if (off >= least || (by !== undefined && by !== w.id)) continue;
        const [x, z] = at(row, i);
        if (this.shut(x, z, w.y ?? 0) || this.rigs.some(r => hypot(r.x - x, r.z - z) < 1.15)) continue;
        [least, best] = [off, [row, i]];
      }
    }
    this.#gives(s, w);
    if (!best) return null;
    k = `${best[0]} ${best[1]}`;
    s.ring.set(k, w.id);
    Object.assign(w.role, { key: k, slot: best, asked: this.now });
    return at(...best);
  }
  #gives(s, w) {
    for (const [k, id] of s.ring) if (id === w.id) s.ring.delete(k);
  }
  // One step of it for somebody who has stopped for it. false: they have had enough, and go on.
  #plays(o, w, r, dt) {
    const { now, people, st } = this,
      { s, kind } = r;
    if (now > r.until) return false;
    if (s?.over && !r.leaves) {
      r.leaves = true;
      if (kind !== 'mourns') r.until = min(r.until, now + (r.stays ?? 0.4 + 2 * this.#r()));
    }
    w.late += dt;
    const p = w.trail.at(now - w.late),
      goes = (x, z, v = 1.3) => {
        // on foot, to there; how far it still is
        const dx = x - p.x - w.x,
          dz = z - p.z - w.z,
          d = hypot(dx, dz),
          k = d > 0.03 ? min(1, (min(v, d * 3 + 0.1) * dt) / d) : 0;
        if (!this.shut(p.x + w.x + dx * k, p.z + w.z + dz * k, w.y ?? 0)) {
          w.x += dx * k;
          w.z += dz * k;
        }
        if (d > 0.4) w.way = [dx, dz];
        return d;
      },
      turns = (x, z, k = 6) =>
        (w.yaw += wrap(atan2(p.x + w.x - x, p.z + w.z - z) - w.yaw) * (1 - exp(-dt * k)));
    let act = LOOKS[floor(w.h(3) * LOOKS.length)],
      go = 0,
      more = null;
    w.way = null;
    if (kind === 'stares') {
      turns(s.x, s.z);
      act = r.act ?? (w.h(8) < 0.6 ? 'gawks' : act);
    } else if (kind === 'back') {
      // away from it without turning one's back on it
      const dx = w.at.x - s.x,
        dz = w.at.z - s.z,
        d = hypot(dx, dz) || 1,
        to = s.kind === 'beating' ? RING + 0.7 : 2.1;
      r.to ??= [w.at.x + (dx / d) * max(0.4, to - d), w.at.z + (dz / d) * max(0.4, to - d)];
      if (goes(...r.to, 1.1) > 0.15) go = 0.8;
      w.way = null;
      turns(s.x, s.z, 8);
    } else if (kind === 'ring') {
      const at = this.#place(s, w);
      if (!at) return false;
      const d = goes(...at, 1.6);
      if (d > 0.4) go = 1.3;
      else {
        w.way = null;
        // each has their own time in which they shout, or fold their arms
        const n = floor(now / (2.5 + 3 * w.h(4)) + 9 * w.h(5));
        if (hash(w.id, n, 2239) < 0.12 + 0.5 * this.bold(o) && !s.over)
          act = CHEERS[floor(hash(w.id, n, 2241) * CHEERS.length)];
      }
      if (!w.way) turns(s.x, s.z);
    } else if (kind === 'kicks') {
      // whoever has won is not always done with it
      const v = this.who.get(r.to),
        lies = v?.hit?.falls && !v.hit.up && v;
      if (!lies) return false;
      const { x, z } = lies.at,
        d = goes(x + (0.62 * (w.at.x - x)) / (hypot(w.at.x - x, w.at.z - z) || 1), z + (0.62 * (w.at.z - z)) / (hypot(w.at.x - x, w.at.z - z) || 1), 2); // prettier-ignore
      turns(x, z, 10);
      if (d < 0.25) {
        w.way = null;
        r.hand ??= now;
        const t = now - r.hand;
        act = undefined;
        more = { plays: { name: r.how, t }, exact: true };
        if (t > ACTS[r.how].hits && !r.done) {
          r.done = true;
          lies.hit.actor.bump(w.at.x, w.at.z, 1.2);
          lies.hit.stays += 1.5;
          people.onClash?.(x, z, 0.1);
        }
        if (t > longOf(r.how)) {
          if (--r.times <= 0) return false;
          r.hand = r.done = undefined;
        }
      } else go = 1.4;
    } else if (kind === 'mourns' || kind === 'helps') {
      const v = this.who.get(s.hurt),
        lies = kind === 'mourns' ? { at: s, yaw: s.l?.yaw ?? 0 } : v?.hit?.falls ? v : null;
      if (!lies) {
        // up again: a word with them
        if (!r.up) Object.assign(r, { up: now, until: now + 1.5 + 2 * this.#r() });
        const q = v?.at ?? s;
        turns(q.x, q.z);
        act = 'talk';
      } else {
        const side = (r.side ??=
            cos(lies.yaw) * (w.at.x - lies.at.x) - sin(lies.yaw) * (w.at.z - lies.at.z) > 0 ? 1 : -1),
          d = goes(lies.at.x + cos(lies.yaw) * 0.66 * side, lies.at.z - sin(lies.yaw) * 0.66 * side, 2);
        if (d < 0.3) {
          w.way = null;
          turns(lies.at.x, lies.at.z);
          more = { kneel: true, gear: -1 };
          act = undefined;
          r.there ??= now;
          if (lies.hit && now - r.there > 1.6) lies.hit.stays = 0; // a hand up
        } else go = 1.6;
      }
    } else {
      // to somebody, and hands on them
      const to = kind === 'parts' ? (r.to ??= this.#worst(s)) : (r.to ?? r.side),
        q = to === 'you' ? st : (this.people.fray.get(to) ?? this.who.get(to)?.at ?? this.at.get(to));
      if (!q || (to === 'you' && st.out)) return false;
      const d = hypot(q.x - w.at.x, q.z - w.at.z),
        near = kind === 'glares' ? 1.3 : kind === 'joins' ? 2 : 0.8;
      if (kind === 'glares') {
        if (d > 5) return false;
        act = now - r.t < 0.4 ? 'idle-subtle' : w.h(6) < 0.6 ? 'talk' : 'idle-foldarms';
        turns(q.x, q.z, 9);
      } else if (r.hand) {
        const t = now - r.hand,
          name = kind === 'parts' ? (to === 'you' ? 'hauls' : 'dragsoff') : 'pushes',
          u = this.who.get(to);
        turns(q.x, q.z, 9);
        const b = { x: q.x, z: q.z, y: o.y, yaw: q.yaw ?? 0, tall: 1 };
        more = { plays: { name, t, mirror: r.mirror, other: hold({ x: w.at.x, z: w.at.z, y: o.y, yaw: w.yaw, tall: o.tall }, b, u?.hit?.actor?.look.plays) }, exact: true }; // prettier-ignore
        act = undefined;
        if (t > longOf(name)) {
          r.hand = 0;
          if (kind === 'shoves') return false;
          if (++r.tries > 2 || s.over) {
            // it is over: between them, for as long as it takes. It is not: they have done what they could
            w.role = s.over ? { kind: 'stares', act: 'bars', s, t: now, until: now + 2.5 + 2 * this.#r(), leaves: true } : { kind: 'ring', s, t: now, until: Infinity, stays: 1 }; // prettier-ignore
            return true;
          }
          r.to = null;
        }
      } else if (d > near + 0.25) {
        goes(
          q.x + ((w.at.x - q.x) / d) * near,
          q.z + ((w.at.z - q.z) / d) * near,
          kind === 'shoves' ? 2 : 2.6,
        );
        go = 2;
      } else if (kind === 'joins') {
        w.role = null;
        const a = this.beat(o.id, to);
        if (a && to === 'you') this.#says('joins', o);
        this.#puts(o, w, p);
        return true;
      } else {
        turns(q.x, q.z, 30);
        r.hand = now;
        r.mirror = this.#r() < 0.5;
        const dx = (q.x - w.at.x) / (d || 1),
          dz = (q.z - w.at.z) / (d || 1);
        if (to === 'you') this.#says(kind, o);
        else if (kind === 'parts') this.#says(kind, o);
        this.soon.push({ t: now + (kind === 'parts' ? 0.5 : HITS), act: () => (kind === 'parts' ? this.#parts(o, w, to, s, dx, dz) : this.#thrusts(o, to, dx, dz, r.hard)) }); // prettier-ignore
      }
    }
    if (kind === 'parts' || kind === 'helps' || kind === 'mourns') more = { exact: true, ...more }; // straight through to them
    if (w.way) w.yaw += wrap(atan2(-w.way[0], -w.way[1]) - w.yaw) * (1 - exp(-dt * 7));
    w.at = { x: p.x + w.x, z: p.z + w.z };
    this.#puts(o, w, p, {
      act: go ? undefined : act,
      go,
      seat: undefined,
      sit: 0,
      work: 0,
      held: true,
      ...more,
    });
    return true;
  }
  #thrusts(o, to, dx, dz, hard) {
    const { people, st } = this,
      w = this.who.get(o.id),
      q = to === 'you' ? st : this.at.get(to);
    if (!w || !q) return;
    const at = to === 'you' ? st : (this.who.get(to)?.at ?? q);
    if (hypot(at.x - w.at.x, at.z - w.at.z) > 1.35) return; // out of reach by now
    if (to === 'you') people.onPushed?.(o, dx, dz, hard);
    else this.push(o.id, q, dx, dz, hard);
    people.onClash?.(at.x, at.z, 0.08);
  }
  // Whom somebody takes hold of who wants it to stop: whoever began it, as long as they are at it.
  #worst(s) {
    const l = [...s.who].filter(id => id !== 'you' && this.people.fray.get(id)?.stir === s);
    if (s.who.has('you') && (this.#r() < 0.5 || !l.length)) return 'you';
    return l.includes(s.by) && this.#r() < 0.7 ? s.by : l[floor(this.#r() * l.length)];
  }
  #parts(o, w, to, s, dx, dz) {
    const { people } = this,
      f = people.fray.get(to);
    s.calm += o.p.job === 'guard' ? 0.7 : 0.28;
    if (to === 'you') people.onPushed?.(o, -dx, -dz, 0.3, true);
    else if (f) {
      Object.assign(f, { stun: 1.1, back: 0.35, push: 1.8, bx: -dx, bz: -dz, blow: null, lands: 0 });
      f.next = max(f.next, 1.7);
      if (this.#r() < 0.12 && o.p.job !== 'guard') {
        // no thanks for it
        w.role = null;
        f.foe = o.id;
        this.beat(o.id, to);
        return;
      }
    }
    if (this.#r() < s.calm - 0.15) for (const f of people.fray.values()) if (f.stir === s) f.end = 0;
  }

  // ---- those who only want to get by
  #passes(o, w, live, s, dt) {
    const { now, weave } = this,
      t = now - w.late,
      p = w.trail.at(t),
      x = p.x + w.x,
      z = p.z + w.z;
    let [vx, vz] = w.trail.goes(t),
      v = hypot(vx, vz),
      f = 1;
    if (v > 0.15 && weave && !p.item.exact) {
      const fx = vx / v,
        fz = vz / v,
        thin = max(0, min(0.5, 0.09 * (w.stuck - 2.5 - 3 * w.h(7)))), // after a while one squeezes through
        see = w.on ? [x, z] : (weave.of(o.id) ?? [x, z]),
        a = this.#ahead(o, see[0], see[1], fx, fz, thin);
      const D = s && !s.over ? hypot(s.x - x, s.z - z) : 99;
      // whoever comes the other way gives way as they always do; it is those who stand, or go slowly, that hold one up
      if (a && a.v > -0.25) {
        const room = max(0, min(1, (a.d - 0.12) / 0.55));
        f = max(room, min(1, max(0, a.v) / v), D < 9 ? 0 : D < 14 ? 0.4 : 0.7); // and out of sight of it, it thins out again
      }
      // a look at it on the way past costs a little time as well
      if (D < SEEN[s?.kind]) f = min(f, w.h(8) < 0.6 ? 0.72 : 0.95);
      if (f < 0.98) this.#takes(w);
      if (w.on && !o.rig) {
        const free = q => {
          const X = p.x + w.x + -fz * q * 0.5 + fx * 0.35,
            Z = p.z + w.z + fx * q * 0.5 + fz * 0.35;
          return !this.shut(X, Z, w.y ?? 0) && !weave.any(o.id, X, Z, max(0.15, 0.42 - thin));
        };
        if (f < 0.55) {
          // round it, if there is anywhere to go
          w.side ??= w.h(9) < 0.5 ? 1 : -1;
          const q = free(w.side) ? w.side : free(-w.side) ? (w.side = -w.side) : 0;
          if (q && hypot(w.x, w.z) < 4.5) {
            w.x += -fz * q * 0.65 * dt;
            w.z += fx * q * 0.65 * dt;
            f = max(f, 0.35);
          }
          w.stuck += q ? 0 : dt;
          if (
            !q &&
            a &&
            D < 12 &&
            w.stuck > 3 &&
            now - this.last > 12 &&
            this.bold(o) > 0.55 &&
            this.#r() < 0.25 * dt
          ) {
            const e = this.at.get(a.q.id);
            if (e && this.#minds(e) && !e.exact) this.#off(w, e.id, 0.25 + 0.3 * this.#r());
          }
        } else {
          w.stuck = max(0, w.stuck - dt);
          // and back to where they always go
          const l = hypot(w.x, w.z),
            k = l > 0.01 ? max(0, 1 - ((f > 0.9 ? 0.4 : 0.1) * dt) / l) : 0;
          w.x *= k;
          w.z *= k;
        }
      }
    } else if (w.on) {
      const l = hypot(w.x, w.z),
        k = l > 0.01 ? max(0, 1 - (0.7 * dt) / l) : 0;
      w.x *= k;
      w.z *= k;
      w.stuck = 0;
    }
    if (!w.on) {
      w.yaw = o.yaw;
      const q = weave?.of(o.id);
      w.at = q ? { x: q[0], z: q[1] } : { x: o.x, z: o.z };
      w.y = o.y;
      if (s && !s.over) this.#looks(o, s);
      else if (!s) this.who.delete(o.id);
      return;
    }
    w.late = max(0, w.late + dt * (1 - f) - (f > 0.9 ? AGAIN * dt : 0));
    if (w.late > LONG) w.late = LONG;
    const q = w.trail.at(now - w.late);
    if (this.shut(q.x + w.x, q.z + w.z, q.y)) {
      // their own way is never in a wall
      const l = hypot(w.x, w.z),
        k = max(0, 1 - (2.5 * dt) / (l || 1));
      w.x *= k;
      w.z *= k;
    }
    if ((live && w.late === 0 && hypot(w.x, w.z) < 0.05) || (!live && now - w.late >= w.trail.last.t)) {
      w.on = false;
      w.x = w.z = 0;
    }
    w.yaw += wrap(q.yaw - w.yaw) * (1 - exp(-dt * 6));
    w.at = { x: q.x + w.x, z: q.z + w.z };
    const { item } = q;
    this.#puts(o, w, q, { act: f < 0.2 && v > 0.15 ? undefined : item.act, go: (item.go ?? 0) * f, seat: item.seat, sit: item.sit, work: item.work, gear: item.gear }); // prettier-ignore
    if (now - (w.lame ?? -99) < 40) o.lame = true;
    if (s && !s.over && w.h(8) < 0.7) this.#looks(o, s);
    if (o.rig && q.rig) {
      Object.assign(o.rig, q.rig, { beast: q.rig.beast && { ...q.rig.beast } });
      for (const c of [o.rig, o.rig.beast])
        if (c) {
          c.x += w.x;
          c.z += w.z;
        }
      o.yaw = w.yaw = q.yaw;
    }
  }
  #puts(o, w, p, more) {
    const { land } = this.people,
      rise = land.up(w.at.x, w.at.z) - land.up(p.x, p.z);
    w.y = p.y + (abs(rise) < 0.6 ? rise : 0);
    Object.assign(o, { x: w.at.x, z: w.at.z, y: w.y, yaw: w.yaw }, more);
    o.d = hypot(o.x - this.people.stage.eye.x, o.z - this.people.stage.eye.z);
  }
  // Thrown off their balance, or on the ground, and up again.
  #struck(o, w, dt) {
    const { hit } = w,
      { now } = this,
      { actor } = hit,
      t = now - hit.t;
    w.late += dt;
    const p = w.trail.at(now - w.late),
      was = [actor.x, actor.z];
    actor.update(dt);
    if (this.shut(actor.x, actor.z, w.y ?? 0)) {
      // against the wall, and no further
      actor.o[0] += was[0] - actor.x;
      actor.o[1] += was[1] - actor.z;
      [actor.x, actor.z] = was;
    }
    w.x = actor.x - p.x;
    w.z = actor.z - p.z;
    w.yaw = actor.yaw;
    w.at = { x: actor.x, z: actor.z };
    // whoever stands there gets it as well
    if (!hit.passed && hit.deep < 2 && t > 0.15 && t < 0.8) {
      const q = this.weave?.any(o.id, actor.x + 0.3 * hit.dx, actor.z + 0.3 * hit.dz, 0.42),
        e = q && q.id !== hit.by && this.at.get(q.id);
      if (e && this.#r() < 0.45) {
        hit.passed = true;
        this.bumps.set(e.id, { t: now, mirror: this.#r() < 0.5 });
      } else if (e && this.#r() < 0.7) {
        hit.passed = true;
        this.push(
          hit.by,
          e,
          hit.dx + 0.8 * (this.#r() - 0.5),
          hit.dz + 0.8 * (this.#r() - 0.5),
          0.2,
          hit.deep + 1,
        );
      }
    }
    if (hit.falls && !hit.up && t > actor.long * (hit.beaten ? 0 : 1) + hit.stays) {
      hit.up = now;
      actor.now('getsup');
      actor.then();
    }
    if (actor.done && (!hit.falls || hit.up)) {
      w.hit = null;
      if (hit.then) {
        w.role = { ...hit.then, t: now, until: max(hit.then.until, now + 0.8) };
        return this.#puts(o, w, p, { act: 'gawks', go: 0, held: true, exact: true });
      }
      if (hit.falls && (hit.beaten || w.h(11) < 0.3)) w.lame = now;
      this.#answers(o, w, hit);
    }
    this.#puts(o, w, p, { act: undefined, go: 0, seat: undefined, sit: 0, work: 0, held: true, exact: true, gear: hit.falls ? -1 : o.gear, plays: actor.look.plays, sprawls: actor.lies }); // prettier-ignore
  }
}

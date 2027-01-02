// Fighting, for the one who is playing: striking, shooting and warding off with whatever is in the hand (arms.js), being hurt, being knocked out and waking up later. There is no dying and no
// starting again: whoever falls wakes where they fell, or near it, some hours later and poorer. What it does to the world is the world's business (world.js).
import { splatF } from './glsl-gore.js';
import { arm as armTo, second, curl, add, sub, mix, unit, dot, cross } from './grips.js';
import { Worn, between } from './sheathed.js';
import { slung, off } from './archery.js';
import { PART } from './moves.js';
import * as THREE from 'base/vendor/three.module.min.js';
import { smooth } from './random.js';
import { Flame } from './flame.js';
import { shake } from './pad.js';
import { Burst } from './burst.js';
import {
  ARMS,
  AXE,
  SPEAR,
  DARTS,
  SHIELD,
  STRINGS,
  SWORD,
  LONG,
  MACE,
  DAGGER,
  BOW,
  shape,
  scabbard,
  shield,
  pack,
  brand,
  Cord,
} from './arms.js';
import { Arrows } from './arrows.js';
import { lays, rough, strays } from './flight.js';
import { Shots } from './shot.js';
import { KINDS, LOAD } from './stuck.js';
import { Solid, sweep, aimed, raised, BEFORE } from './solid.js';
import { LANDS } from './moves.js';
import { ways, placed, swing, own } from './swing.js';
import { through as reaches, rings } from './brawl.js';
import { GEAR, WEAR } from './crowd.js';
import { hold, longOf } from './acting.js';
import { ACTS } from './acts.js';
// the arms of traveller.js, as grips.js wants them
const REACH = { upper: 0.27, fore: 0.25, palm: 0.072 },
  THICK = 0.016, // a handle, as a radius
  CHOKE = 0.3, // how much nearer to its head an axe is held while it is only carried
  BRAND = 0.018; // the stick of a torch, the same
// fist: the middle of one. arm as traveller.js has it in J.arms, side 1 for the right. Whatever is held goes through here, or it shows through the hand.
// Where each hangs while nobody means harm, as sheathed.js names it.
const HANGS = { [SWORD]: 4, [LONG]: 4, [MACE]: 5, [BOW]: 7, [AXE]: 'axe', [DAGGER]: 'dagger' },
  EASE = 3.5, // seconds after the last of a fight before anything is put away
  SIZE = 0.94, // how large this figure is, next to one of the crowd
  SHORT = { upper: REACH.upper / SIZE, fore: REACH.fore / SIZE, palm: REACH.palm / SIZE, right: [1, 0, 0], up: [0, 1, 0], ahead: [0, 0, -1] }; // prettier-ignore
const lerp = (a, b, k) => a + (b - a) * k,
  fist = ([, , h, tip, , out], side, R, r = THICK) => {
    const f = unit(sub(tip, h)),
      x = out ?? R;
    return add(add(h, f, REACH.palm), unit(add(x, f, -dot(x, f))), -side * Math.max(0.004, r - 0.004));
  };
const NEARS = 30; // metres: so far the hand allows for the weight of an arrow by itself
const FLINGS = 0.16; // seconds from letting go of the button until a throwing spear leaves the hand
const TIME = 0.55,
  PARRY = 0.35, // how long after raising a guard a blow is turned aside altogether
  // how high a movement is aimed, when it is not the chest
  AT = {
    'punch-cross': 1.58,
    'punch-jab': 1.58,
    'melee-hook': 1.56,
    'kick-front': 1.05,
    'two-handed-overhead-slam': 1.6,
    'sword-regular-c': 1.45,
  },
  ROLL = 0.72,
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);
const V = `attribute vec3 aCol;varying vec3 vP,vN,vC,vL;void main(){vL=position;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vC=aCol;gl_Position=projectionMatrix*viewMatrix*w;}`;
export class Fight {
  // people: People. st: where the player is; keeps hp (0 to 1), sword (which of ARMS), shield (whether there is one), blade: { hit } for a sword better than others, wear (helmet, plates),
  // coat: { soft }. one: Traveller. onOut(): goes dark; the game moves time on and calls wake(). stops(x, y, z): whether an arrow would be stuck in something there; without it nothing is shot.
  constructor(stage, people, st, one, { frag, sound, hint, onOut, stops }) {
    Object.assign(this, {
      stage,
      people,
      st,
      one,
      sound,
      hint,
      onOut,
      t: 9,
      time: TIME,
      lands: TIME * 0.5,
      more: 1,
      hit: true,
      sore: 0,
    });
    this.holds = (S, put) => this.#holds(S, put);
    st.hp ??= 1;
    st.sword ??= 0;
    st.wear ??= 0;
    st.shield ??= 0;
    const mat = stage.mat(
        V,
        `${frag}
varying vec3 vP,vN,vC,vL;${splatF}void main(){vec3 n=normalize(vN),V=-normalize(vP);if(dot(n,V)<0.)n=-n;float hot=sat((vC.x-.5)*.7);vec3 k=min(vC,vec3(.4));float shine=smoothstep(.02,.0,vC.x-vC.z*1.35)*mix(.45,1.,smoothstep(.1,.3,vC.x));splat(k,vL.xz*1.3+vL.y*vec2(.7,1.),uGore.y*step(.01,shine)+uGore.x*.5*step(shine,.01),0.,shine);float sh=softSand(vP.xz,vP.y+uCam.y);vec3 c=k*uLightCol*sh*sat(dot(n,uLight))*.33+k*mix(uAmbSide,uAmbUp,n.y*.5+.5)*.4+uLightCol*sh*pow(sat(dot(n,normalize(uLight+V))),40.)*.3*shine+skyAt(reflect(-V,n))*.10*shine;float in0=indoors(vP);if(in0>0.){c=mix(c,k*uLightCol*sh*sat(dot(n,uLight))*.33+hallLight(k*mix(1.,.34,shine),n,vP)+hallShine(n,V,vP)*shine,in0*uHallC.w);gBlue*=1.-in0;}gl_FragColor=vec4(film(air(c,vP))+hot*hot*vec3(1.,.42,.10),1.);}`,
        { uGore: (this.uGore = stage.goreOfMine ??= { value: new THREE.Vector4() }) },
        { side: THREE.DoubleSide },
      ),
      thing = geometry => {
        const m = new THREE.Mesh(geometry, mat);
        m.visible = false;
        m.frustumCulled = false;
        return m;
      };
    this.mesh = thing(shape(1));
    this.board = thing(shield());
    this.pack = thing(pack());
    this.packs = [this.pack.geometry]; // with the tent on it, and without
    this.cord = new Cord();
    this.string = thing(this.cord.geometry);
    this.sheath = thing(scabbard());
    this.worn = Object.assign(new Worn(), { plain: true });
    people.stops = stops;
    this.shots = new Shots(); // where an arrow goes into an animal
    this.arrows = stops
      ? new Arrows(stage, mat, {
          stops,
          people,
          onHit: (...a) => this.#arrived(...a),
          onTouch: (...a) => this.#touched(...a),
          onSelf: (...a) => this.#pierced(...a),
          onBeast: (...a) => this.#wounds(...a),
          onAim: m => this.shots.aim(m),
        })
      : null;
    this.up = 0; // how far a guard is raised, or a bow
    this.wait = 0;
    this.age = 0;
    stage.carried.push(this.mesh, this.board, this.string);
    this.bursts = people.marks ? [0, 1, 2, 3].map(() => new Burst(stage)) : [];
    this.red = document.createElement('div');
    this.red.id = 'hurt';
    document.getElementById('view').after(this.red);
    this.at = { x: 0, y: 0, z: 0 };
    stage.put(this.mesh, this.at);
    stage.put(this.string, this.at);
    stage.put(this.sheath, (this.sheathAt = { x: 0, y: 0, z: 0 }));
    stage.carried.push(this.sheath);
    stage.put(this.board, (this.boardAt = { x: 0, y: 0, z: 0 }));
    stage.put(this.pack, (this.packAt = { x: 0, y: 0, z: 0 }));
    stage.carried.push(this.pack);
    people.onBlow = (o, n, way) => this.#hurt(o, n, way);
    // what is held up goes where the blow is coming: nobody has to steer that with a thumb
    people.onWind = b => this.warding && this.#covers(b.x, b.z) && (this.comes = { ...b, t: b.secs + 0.15 });
    people.solidOf = () => this.solid;
    people.wearOf = () => st.wear;
    // how they are to somebody who would take hold of what they have, and what comes of that (grapple.js)
    people.me = () => ({
      yaw: one.yaw,
      open: this.t > this.lands && this.t < this.time ? this.time - this.t : this.reel > 0 ? this.reel : 0, // a blow gone by, or a stumble: somebody who can fight sees that
      up: !st.out && !this.rolls && !this.dive && !this.gone,
      gear: st.sword === 1 ? GEAR.sword : st.sword === SPEAR ? GEAR.spear : st.sword === MACE ? GEAR.mace : GEAR.none, // prettier-ignore
      wear: (st.wear ?? 0) | (this.shielded ? WEAR.shield : 0),
    });
    people.onHeld = h => {
      if (h && !this.held) {
        shake(0.5, 120);
        this.aims = null;
        this.again = null;
        if (this.t < this.time) this.t = this.time;
        this.hint?.(h.tug.some(T => T.owns === 'weapon') ? 'Your weapon is held. Strike to wrench it free.' : 'Somebody pulls at your shield.', 2.5); // prettier-ignore
      }
      this.held = h;
    };
    // several of them have them by the arms (piles.js)
    people.onPiled = p => {
      if (p && !this.piled) {
        shake(0.5, 120);
        this.aims = null;
        this.again = null;
        if (!this.warned) this.hint?.('They have you by the arms. Strike to throw them off.', 3); // said once
        this.warned = true;
      }
      this.piled = p;
    };
    people.onSeized = (...a) => {
      shake(0.8, 200);
      this.held = null;
      this.reel = 0.45;
      one.play('hit-chest', { arms: true });
      this.onSeized?.(...a);
    };
    people.guarded = (x, z) => this.warding && this.#covers(x, z);
    if (this.arrows) {
      people.sees = (a, b) => this.arrows.free(a, b);
      people.onLoose = (o, from, to, how) => {
        this.arrows.cast(o, from, to, how);
        const d = Math.hypot(from.x - st.x, from.z - st.z);
        if (how.kind === 'dart') d < 12 && this.sound.swish?.();
        else this.sound.twang?.(1 / (1 + (d / 16) ** 2));
      };
    }
    people.onMeet = (o, hit, how) => this.#met(o, hit, how);
    people.onClash = (x, z, k = 0.5) => this.#ring(x, z, k);
    people.onPushed = (...a) => this.#pushed(...a);
    this.y = new THREE.Vector3(0, 1, 0);
    for (const k of ['v', 'a', 'X', 'Z', 'Z2']) this[k] = new THREE.Vector3();
    this.M = new THREE.Matrix4();
  }
  #ring(x, z, k) {
    const { eye } = this.stage,
      dx = x - eye.x,
      dz = z - eye.z,
      d = Math.hypot(dx, dz);
    this.sound.clang?.(k / (1 + (d / 14) ** 2), Math.sin(Math.atan2(dx, -dz) + eye.yaw) * 0.7);
  }
  #sparks(...a) {
    const l = this.bursts;
    if (l.length) l[(this.spark = ((this.spark ?? 0) + 1) % l.length)].at(...a);
  }
  // Two of the others have met: heard and seen from where the player stands.
  #met(o, hit, { hard, wood, weight }) {
    const { eye } = this.stage,
      d = Math.hypot(hit.x - eye.x, hit.z - eye.z);
    if (!(d <= 60)) return; // also when it is nowhere: a blow without a place must not stop the fight
    this.#ring(hit.x, hit.z, hard ? (wood ? 0.35 : 0.75) : 0.08);
    if (wood) this.sound.knock?.(0.7 / (1 + (d / 9) ** 2));
    else if (d < 25 && !hard) this.sound.thud?.((0.3 * Math.min(1.2, weight)) / (1 + (d / 7) ** 2));
    if (d < 30) this.#sparks(hit.x, hit.y, hit.z, hit.dx, hit.dz, hard && !wood);
  }
  // Where they strike from: the ground, or as much above it as a saddle lifts them, `one.mount` metres (a game says so).
  get #stands() {
    const { st, one } = this;
    return one.mount
      ? Object.create(st, {
          y: {
            get: () => st.y + (one.mount ?? 0),
          },
        })
      : st;
  }
  // Whoever is playing, as something that can be hit.
  get solid() {
    const { J } = this.one,
      { board, boardAt, mesh, at, arm } = this;
    if (!J?.arms) return null;
    const on = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
      caps = [
        { part: 'head', side: 0, a: on(J.neck, J.Hu, 0.06), b: on(J.head, J.Hu, 0.05), r: 0.11 },
        { part: 'chest', side: 0, a: on(J.waist, J.Uh, 0.1), b: J.neck, r: 0.16 },
        { part: 'belly', side: 0, a: J.hip, b: J.waist, r: 0.15 },
        ...J.arms.flatMap(([a, b, c], i) => [
          { part: 'arm', side: i ? 1 : -1, a, b, r: 0.07 },
          { part: 'arm', side: i ? 1 : -1, a: b, b: c, r: 0.055 },
        ]),
        ...J.legs.flatMap(([a, b, c], i) => [
          { part: 'leg', side: i ? 1 : -1, a, b, r: 0.09 },
          { part: 'leg', side: i ? 1 : -1, a: b, b: c, r: 0.075 },
        ]),
      ],
      p = [at.x, at.y, at.z],
      v = this.v.set(0, 1, 0).applyQuaternion(mesh.quaternion),
      blade = mesh.visible && arm.long ? { a: p, b: on(p, [v.x, v.y, v.z], arm.long) } : null,
      n = this.a.set(0, 0, 1).applyQuaternion(board.quaternion),
      shield = board.visible
        ? { at: [boardAt.x, boardAt.y, boardAt.z], out: [n.x, n.y, n.z], r: 0.33 }
        : null;
    return new Solid({ caps, blade, shield, guard: this.one.grip?.guard ?? 0 });
  }
  get arm() {
    const a = this.wild ?? ARMS[this.st.sword]; // wild: JAWS (arms.js), for as long as somebody lives like an animal
    return a.shot?.throws && !(this.st.darts > 0) ? ARMS[0] : a; // all of them thrown: bare hands
  }
  get shielded() {
    return !!this.st.shield && !this.arm.both;
  }
  // How heavy what hangs in the shield is: 0.5 for each throwing spear. With one in it, it covers less; with two nobody can hold it up.
  get burden() {
    if (!this.st.shield) return 0;
    return (this.arrows?.store?.group('shield') ?? []).reduce((n, o) => n + LOAD[o.kind], 0);
  }
  // Lets go of the shield. onShed(l), given by a game: it lies there from now on, with all that is in it.
  sheds() {
    const { st, arrows } = this;
    if (!st.shield) return;
    this.onShed?.();
    st.shield = 0;
    arrows?.store?.drops('shield');
    this.guards = false;
    this.sound.knock?.(0.6);
    shake(0.3, 90);
  }
  // Gets the spears out of it, which takes both hands and a moment. How many there were.
  frees() {
    const store = this.arrows?.store,
      l = store?.group('shield').filter(o => o.kind === 'dart') ?? [];
    for (const o of l) store.take(o);
    this.reel = Math.max(this.reel ?? 0, 0.9);
    this.sound.knock?.(0.5);
    return l.length;
  }
  // Somebody is so near that a throwing spear is better stabbed with.
  #close() {
    const { st, people } = this;
    return people.marks?.(st, 2.5).some(m => (m.foe || m.prey) && !m.low && Math.hypot(m.x - st.x, m.z - st.z) < 2.4); // prettier-ignore
  }
  // Whom a blow is meant for: whoever is nearest to where the player looks or walks, and rather somebody who means harm. Those who do not are only
  // meant when they are looked straight at. Needs people.marks().
  #meant() {
    const { st, one } = this,
      { reach, leap = 1.7 } = this.arm;
    let best = null,
      least = 1e9;
    for (const m of this.people.marks?.(st, reach + leap) ?? []) {
      const d = Math.hypot(m.x - st.x, m.z - st.z),
        to = Math.atan2(st.x - m.x, st.z - m.z),
        a = Math.min(Math.abs(wrap(to - st.yaw)), st.first ? 9 : Math.abs(wrap(to - one.yaw)));
      if (
        m.foe || m.prey
          ? d > reach + leap - 0.1 || (a > 1.25 && d > 2.2)
          : d > reach + (this.arm.leap ?? 0.5) || a > 0.6
      )
        continue;
      const k = d + a * 1.3 + (m.foe ? 0 : 3) + (m.low ? 3 : 0);
      if (k < least) {
        least = k;
        best = m;
      }
    }
    return best;
  }
  // at: { x, z }, something that is to be struck and is not a person, such as a tree. Otherwise the blow finds who it is meant for.
  strike(at) {
    const { arm } = this;
    if (this.st.out || this.rolls || this.dive) return;
    if (!at && this.piled) {
      if (this.wrung > 0) return;
      this.wrung = 0.28;
      this.piled.wrench();
      shake(0.35, 90);
      this.one.feel?.({ part: 'chest', side: Math.random() < 0.5 ? -1 : 1 }, Math.sin(this.one.yaw + 1.6), Math.cos(this.one.yaw + 1.6), 0.5); // prettier-ignore
      this.sound.swish?.();
      return;
    }
    if (!at && this.#gripped) {
      // what they would strike with is in somebody else's hand
      this.held.wrench();
      shake(0.35, 90);
      this.sound.swish?.();
      return;
    }
    if (arm.shot && !at && !(arm.shot.throws && this.#close())) return this.#draw();
    if (this.reel > 0) return void (this.again = { at }); // still finding their feet
    if (!at && this.t >= this.time && this.#tackle()) return;
    if (this.t < this.time) {
      this.again = this.t > 0.12 && { at }; // pressed too soon: it follows as soon as this one is over
      return;
    }
    this.again = null;
    this.mark = at ? null : this.#meant();
    this.spot = at ?? this.mark;
    // at nobody: where the walker is going, or, standing still, where they look
    this.way = this.one.yaw;
    if (!this.spot && !this.st.first && this.people.marks && !(this.one.go > 0.3)) this.way = this.st.yaw;
    if (this.stage.moves) {
      const c = this.arm.chain ?? ARMS[0].chain;
      this.link = this.t < this.time + 0.6 ? ((this.link ?? -1) + 1) % c.length : 0;
      const late = this.slow?.() ?? 1,
        [name, time, lands, more, wide] = c[this.link].map((v, i) => (i === 1 || i === 2 ? v * late : v));
      this.wide = wide;
      this.time = time;
      this.lands = lands;
      this.more = more;
      this.name = name;
      this.swing = null;
      // running into it makes it heavier
      this.rush = this.one.mount
        ? 1 + 0.045 * Math.min(12, this.goes ?? 0)
        : this.one.fast * this.one.go > 0.6
          ? 1.3
          : 1;
      const how = this.#how(this.mark);
      this.cut = false;
      if (arm.long > 0 && this.st.sword) {
        how.swing = this.swing = this.#swings(how, name, more, wide);
        this.time = Math.max(time, this.swing.lands + 0.26);
        this.lands = this.swing.lands;
        this.one.blow(this.swing);
      } else {
        this.one.play(name, { lands });
        this.one.act.up = this.mark ? raised(sweep(this.stage.moves, name, arm.long), how.high) : 0;
      }
      if (this.mark) this.people.warn?.(this.mark, this.lands, this.#stands, how);
    }
    this.t = 0;
    this.hit = false;
    this.sound.swish?.();
  }

  // A blow of their own, made for this moment: going sideways it goes that way too, at a run with a point it is a thrust, a heavy one comes from above, and
  // otherwise one follows from where the last has ended. No two are the same.
  #swings(how, name, more, wide) {
    const { arm, st } = this,
      { PI, random } = Math,
      yaw = this.spot ? Math.atan2(st.x - this.spot.x, st.z - this.spot.z) : this.way,
      [vx, vz] = this.pace ?? [0, 0],
      right = vx * Math.cos(yaw) - vz * Math.sin(yaw),
      ahead = -vx * Math.sin(yaw) - vz * Math.cos(yaw),
      hard = more > 1.3 ? 0.9 : 0.45,
      thrust = name === 'spear-thrust' || (st.sword !== AXE && !arm.blunt && !wide && more < 1.3 && ahead > 2.6 && Math.abs(right) < 1), // prettier-ignore
      to = Math.abs(right) > 0.9 ? Math.sign(right) : this.link && this.went ? -this.went : -1;
    this.went = to;
    // from above when it is meant for the head or is a heavy one, level otherwise, and rising now and then
    const tilt = wide
        ? 0.1 * (random() - 0.5)
        : hard > 0.8
          ? 1.15 + 0.3 * random()
          : how.high > 1.5
            ? 0.25 + 0.5 * random()
            : how.high < 0.7
              ? 0.2 + 0.4 * random()
              : random() < 0.2
                ? -0.5 - 0.3 * random()
                : 0.75 * random(),
      way = to > 0 ? 2 * PI - tilt : PI + tilt,
      s = swing({ at: [0, how.high, -1.05], way, thrust, long: arm.long, both: !!arm.both && !this.shielded, keeps: this.shielded, hard, lands: Math.max(0.29, this.lands) }); // prettier-ignore
    this.#follows(s, how.high);
    return s;
  }
  // It goes where they are now.
  #follows(s, high) {
    const { st, mark: m } = this;
    if (!m) return;
    const o = m.of?.crowd?.solid?.(m.id),
      yaw = Math.atan2(st.x - m.x, st.z - m.z),
      top = o ? o.high - m.y - 0.07 : 9,
      p = high > 1.5 && o ? o.head : [m.x, m.y + Math.min(high * (m.tall ?? 1), top), m.z],
      { y } = this.#stands,
      q = own(p, { x: st.x, y, z: st.z }, yaw);
    for (let i = 0; i < 3; i++) s.at[i] = q[i];
    s.at[2] = Math.min(-0.4, Math.max(-1.6, s.at[2]));
  }

  // The way this blow goes. Looking down at somebody aims for their legs, looking up for the head.
  #how(m) {
    const { st, arm, name } = this,
      d = m ? Math.max(0.6, Math.hypot(m.x - st.x, m.z - st.z)) : 2,
      low = st.first ? st.pitch < Math.atan2(-0.75, d) : st.pitch < -0.42,
      up = st.first ? st.pitch > -0.05 : st.pitch > 0.16;
    return {
      name,
      swing: this.swing,
      edge: !arm.blunt && name !== 'spear-thrust' && !!this.swing && !this.swing.thrust,
      long: arm.long,
      high: name === 'two-handed-overhead-slam' ? 1.6 : low ? 0.45 : up ? 1.62 : (AT[name] ?? 1.22),
      weight: arm.weight * (this.more > 1.4 ? 1.3 : 1) * (this.rush ?? 1),
    };
  }

  // ---- with the whole body
  // At a full run with bare hands, or behind a shield, one throws oneself at whoever is in the way. Whether there was somebody.
  #tackle() {
    const { st, one, people } = this,
      bare = !st.sword;
    if (
      one.mount ||
      !people.tackled ||
      !this.stage.moves ||
      !(bare || this.shielded) ||
      one.fast * one.go < 0.75
    )
      return false;
    let best = null,
      least = 4.2;
    for (const m of people.marks(st, least)) {
      const d = Math.hypot(m.x - st.x, m.z - st.z),
        a = Math.abs(wrap(Math.atan2(st.x - m.x, st.z - m.z) - one.yaw));
      if (m.low || !m.of?.tackled || a > (m.foe ? 0.7 : 0.35) || d > least) continue;
      least = d;
      best = m;
    }
    if (!best) return false;
    this.dive = { t: 0, mark: best, yaw: Math.atan2(st.x - best.x, st.z - best.z), bare };
    this.again = null;
    this.sound.swish?.();
    return true;
  }
  #dives(dt) {
    const { st, one, people, dive } = this;
    one.dive = !!dive?.bare;
    if (!dive) return;
    dive.t += dt;
    const m = people.marks(st, 6).find(m => m.id === dive.mark.id && m.of === dive.mark.of),
      d = m ? Math.hypot(m.x - st.x, m.z - st.z) : 9;
    if (m) dive.yaw = Math.atan2(st.x - m.x, st.z - m.z);
    if (d > 1.05 && dive.t < 0.55) return;
    this.dive = null;
    one.dive = false;
    if (d <= 1.3) {
      const x = -Math.sin(dive.yaw),
        z = -Math.cos(dive.yaw),
        o = people.tackled(m, x, z);
      shake(0.8, 180);
      one.caught = 0.05;
      this.sound.thud?.(0.7);
      this.#sparks(m.x - x * 0.4, m.y + 1, m.z - z * 0.4, x, z, false);
      if (!dive.bare) {
        this.#ring(m.x, m.z, 0.3);
        one.shove = [-x * 5, -z * 5];
        return;
      }
      void o;
    }
    if (dive.bare) this.#tumble(dive.yaw, 0.3, 2.6);
  }
  // Both hands against somebody who stands in the way, whoever they are: not a blow, and no harm in it, but nobody likes it (stir.js). Running makes it harder.
  shovable() {
    const { st, one } = this;
    let best = null,
      least = 1.45;
    if (st.out || !this.people.pushed) return null;
    for (const m of this.people.marks?.(st, least) ?? []) {
      const to = Math.atan2(st.x - m.x, st.z - m.z),
        d = Math.hypot(m.x - st.x, m.z - st.z);
      if (m.low || !m.of?.pushed || d > least) continue;
      if (Math.min(Math.abs(wrap(to - st.yaw)), st.first ? 9 : Math.abs(wrap(to - one.yaw))) > 1) continue;
      least = d;
      best = m;
    }
    return best;
  }
  push() {
    const { one, st } = this;
    if (st.out || one.mount || this.rolls || this.dive || this.reel > 0 || this.shoves || this.t < this.time)
      return false;
    const m = this.shovable();
    this.shoves = { t: 0, m, hard: 0.45 + 0.35 * Math.min(1, one.fast * one.go), yaw: m ? Math.atan2(st.x - m.x, st.z - m.z) : one.yaw }; // prettier-ignore
    this.sound.swish?.();
    return true;
  }
  #shoving(dt) {
    const { one, st, shoves: s, people } = this;
    if (s) {
      s.t += dt;
      const m = s.m && people.marks(st, 2.5).find(m => m.id === s.m.id && m.of === s.m.of);
      if (m && !s.hit) Object.assign(s, { yaw: Math.atan2(st.x - m.x, st.z - m.z), at: m });
      const by = wrap(s.yaw - one.yaw);
      one.yaw += Math.max(-12 * dt, Math.min(12 * dt, by));
      const { at } = s;
      one.plays = { name: 'pushes', t: s.t, other: at && hold({ x: st.x, z: st.z, y: st.y, yaw: one.yaw, tall: 1 }, { x: at.x, z: at.z, y: at.y, yaw: at.yaw ?? 0, tall: 1 }, null) }; // prettier-ignore
      if (!s.hit && s.t > 0.4) {
        s.hit = true;
        const x = -Math.sin(s.yaw),
          z = -Math.cos(s.yaw);
        if (m && Math.hypot(m.x - st.x, m.z - st.z) < 1.7 && people.pushed(m, x, z, s.hard)) {
          this.sound.thud?.(0.35);
          shake(0.35, 90);
        }
      }
      if (s.t > longOf('pushes')) this.shoves = one.plays = null;
    } else if (this.falls) {
      // thrown off their feet for a moment
      this.falls.t += dt;
      one.plays = this.falls.t < longOf(this.falls.name) ? { ...this.falls } : null;
      if (!one.plays) this.falls = null;
    }
  }
  // Somebody has given them a shove, or, with holds, has them by the arm and wants them away from there.
  #pushed(o, dx, dz, hard, holds) {
    const { st, one } = this;
    if (st.out || this.rolls?.t < 0.5) return;
    const k = this.warding ? 0.5 : 1;
    one.shove = [dx * (holds ? 2.2 : 2.4 + 3 * hard) * k, dz * (holds ? 2.2 : 2.4 + 3 * hard) * k];
    one.feel({ part: 'chest', side: 0 }, dx, dz, 0.5 * k);
    this.reel = Math.max(this.reel ?? 0, (holds ? 0.7 : 0.45) * k);
    if (this.t < this.time && !this.hit) this.t = this.time;
    this.shoves = null;
    this.aims = null;
    const c = Math.cos(one.yaw),
      s = Math.sin(one.yaw),
      r = c * dx - s * dz,
      f = -s * dx - c * dz;
    if (k === 1 && !holds) this.falls = { t: 0, name: Math.abs(r) > Math.abs(f) ? 'staggers' : f > 0 ? 'stumbles' : 'reels', mirror: Math.abs(r) > Math.abs(f) && r < 0 }; // prettier-ignore
    this.sound.thud?.(0.35);
    shake(0.5, 130);
  }
  // Rolls out of the way: towards yaw. A blow that comes above it goes over it.
  roll(yaw = this.one.yaw) {
    if (
      this.st.out ||
      this.one.mount ||
      this.rolls ||
      this.dive ||
      this.reel > 0 ||
      !this.stage.moves ||
      this.since2 < 0.35
    )
      return false;
    if (this.t < this.time && !this.hit) return false; // committed to a blow
    this.aims = null;
    this.t = Math.max(this.t, this.time);
    this.#tumble(yaw, 0.02, 6.4);
    this.sound.swish?.();
    return true;
  }
  #tumble(yaw, from, speed) {
    this.rolls = { t: 0, yaw, speed, time: ROLL * (1 - from) };
    this.guards = false;
    this.one.play('roll', { from, to: 0.78, rate: 1.833 * 0.78 * 1.28, whole: true });
  }

  // ---- a bow: pressed it is drawn, let go of it shoots. It is aimed by hand: it goes where one looks, as long as that is near. Somebody who shoots allows for its
  // weight over the first thirty metres without thinking of it; further off one has to hold over it oneself, and into the wind.
  #draw() {
    if (this.aims || !this.arrows) return;
    if (this.wait > 0) return void (this.soon = true);
    this.aims = { t: 0, go: false, yaw: this.st.yaw, pitch: this.st.pitch, far: 30, sway: [0, 0], at: null };
    if (!this.arm.shot.throws) this.sound.creak?.();
  }
  // The button has been let go of.
  loose() {
    this.soon = false;
    if (this.aims) this.aims.go = true;
  }
  #eye() {
    const { x, y, z } = this.#stands;
    return { x, y: y + 1.45, z };
  }
  // How far away it is, along where one looks, that something is met: a person, an animal, the ground. most: if there is nothing.
  #ranges(most) {
    const { eye } = this.stage,
      { st, people } = this,
      c = Math.cos(eye.pitch),
      d = [-Math.sin(eye.yaw) * c, Math.sin(eye.pitch), -Math.cos(eye.yaw) * c],
      // from behind them the look goes past their shoulder first
      from = Math.hypot(eye.x - st.x, eye.z - st.z) + 0.6,
      p = s => [eye.x + d[0] * s, eye.y + d[1] * s, eye.z + d[2] * s];
    let best = most;
    for (const m of people.marks(st, most)) {
      const v = [m.x - eye.x, m.y + m.high - eye.y, m.z - eye.z],
        s = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
      if (s < from || s > best) continue;
      const q = p(s),
        // as broad as they are, and as tall
        tall = Math.max(0.35, m.high * 0.8);
      if (Math.hypot(q[0] - m.x, q[2] - m.z) < (m.prey ? 0.6 : 0.42) && Math.abs(q[1] - m.y - m.high) < tall) best = s; // prettier-ignore
    }
    for (let s = from; s < best; s += s < 40 ? 0.7 : 1.4) if (this.arrows.stops(...p(s))) return s;
    return best;
  }
  // Whoever the point would be on: { x, y, z ... } one of marks(), or null. Only for the ring, and for them, who may see it coming.
  #over({ yaw, pitch }, far) {
    const from = this.#eye();
    let best = null,
      least = 1;
    for (const m of this.people.marks(this.st, far)) {
      if (m.low) continue;
      const d = Math.hypot(m.x - from.x, m.z - from.z) || 0.1,
        a = Math.abs(wrap(Math.atan2(from.x - m.x, from.z - m.z) - yaw)) * d,
        h = Math.abs(Math.atan2(m.y + m.high - from.y, d) - pitch) * d,
        k = Math.max(a / (m.prey ? 0.8 : 0.5), h / Math.max(0.5, m.high * 0.8));
      if (k < least && this.arrows.free(from, { x: m.x, y: m.y + m.high, z: m.z })) [best, least] = [m, k];
    }
    return best;
  }
  // How steady the hand is, in radians. It gets better with every arrow somebody has shot, and worse when they walk, when they hold it for long, and when it hardly is drawn.
  #unsteady(pull) {
    const { st, aims } = this,
      new_ = 1 / (1 + (st.shots ?? 0) / 90),
      hurt = 1 + 1.5 * (1 - Math.min(1, st.hp ?? 1));
    return (0.0022 + 0.0075 * new_ + 0.0045 * Math.min(6, this.goes ?? 0) + 0.004 * Math.max(0, aims.t - 3.5) + 0.03 * (1 - pull)) * hurt; // prettier-ignore
  }
  #bow(dt) {
    const { st, stage } = this,
      { shot } = this.arm;
    this.wait = Math.max(0, this.wait - dt);
    // looking about is slower with a bow drawn, or nobody could hold it on anything far away
    this.fine = this.aims && this.aims.shot === undefined ? 1 - 0.55 * Math.min(1, this.aims.t / 0.3) * (this.mark ? 1 : 0.75) : 1; // prettier-ignore
    if (!shot || st.out || !this.arrows) {
      this.aims = null;
      this.soon = false;
      return this.ring?.remove();
    }
    if (this.soon && this.wait <= 0) {
      this.soon = false;
      this.#draw();
    }
    const { aims } = this;
    if (!aims) return this.ring?.remove();
    aims.t += dt;
    if (aims.shot === undefined) {
      const pull = Math.min(1, aims.t / shot.full),
        speed = shot.speed * (0.6 + 0.4 * pull),
        kind = shot.throws ? 'dart' : shot.bolt ? 'bolt' : 'shaft',
        from = this.#eye(),
        { eye } = stage;
      if ((aims.look = (aims.look ?? 0) - dt) <= 0) {
        aims.look = 0.08;
        aims.far = this.#ranges(shot.far * 3);
      }
      // the hand wanders, slowly and never the same way twice
      const w = this.#unsteady(pull) * (shot.bolt ? 0.5 : 1),
        t = (this.wanders = (this.wanders ?? 100 * Math.random()) + dt);
      aims.sway = [
        w * (Math.sin(t * 1.7) + 0.6 * Math.sin(t * 2.9 + 1.3) + 0.35 * Math.sin(t * 6.1)),
        w * (0.8 * Math.sin(t * 1.3 + 2) + 0.6 * Math.sin(t * 2.3) + 0.35 * Math.sin(t * 5.3 + 4)),
      ];
      const yaw = eye.yaw + aims.sway[0],
        pitch = eye.pitch + aims.sway[1],
        c = Math.cos(pitch) * aims.far,
        at = { x: eye.x - Math.sin(yaw) * c, y: eye.y + Math.sin(pitch) * aims.far, z: eye.z - Math.cos(yaw) * c },
        D = Math.hypot(at.x - from.x, at.z - from.z) || 1,
        near = Math.min(1, NEARS / D),
        // what somebody raises it by without thinking, for a place no further off than NEARS
        sinks = { x: from.x + (at.x - from.x) * near, y: from.y + (at.y - from.y) * near, z: from.z + (at.z - from.z) * near },
        way = lays(from, sinks, speed, { kind }); // prettier-ignore
      aims.at = at;
      aims.yaw = Math.atan2(from.x - at.x, from.z - at.z);
      aims.pitch = Math.atan2(at.y - from.y, D) + (way.pitch - Math.atan2(sinks.y - from.y, D * near));
      const m = (this.mark = this.#over({ yaw: aims.yaw, pitch: Math.atan2(at.y - from.y, D) }, shot.far * 1.6)); // prettier-ignore
      this.#ringed(m);
      if (m && (aims.seen = (aims.seen ?? 0.25) - dt) < 0) {
        // whoever sees it coming puts up what they have
        aims.seen = 0.6;
        this.people.warn?.(m, 0.75, st, { high: 1.2, arrow: true });
      }
      if ((aims.go || aims.t > 6) && aims.t >= shot.draw) aims.lets = (aims.lets ?? 0) + dt;
      if (aims.lets > (shot.throws ? FLINGS : 0)) {
        const a = this.arm,
          much = rough(st.shots ?? 0) + 0.02 * (1 - pull),
          own = () => strays(much);
        aims.shot = 0;
        aims.pull = pull;
        if (shot.throws) st.darts--;
        st.shots = (st.shots ?? 0) + 1;
        this.arrows.shoot(
          from,
          { yaw: aims.yaw + own(), pitch: aims.pitch + own() },
          { speed: speed * (1 + 1.5 * own()), hurt: (a.hit + a.more * Math.random()) * (0.35 + 0.65 * pull), kind },
        ); // prettier-ignore
        this.wait = shot.wait;
        if (shot.throws) this.sound.swish?.();
        else this.sound.twang?.();
        shake(0.35, 60);
        this.ring?.remove();
      }
    } else if ((aims.shot += dt) > (shot.throws ? 0.45 : 0.22)) this.aims = null;
  }
  // The whole of a throw, as others make it too (acts.js): drawn back while the button is held, and flung.
  #flings() {
    const { aims, one, arm } = this,
      A = aims && arm.shot?.throws,
      { lets } = ACTS.throws.flings;
    if (A)
      one.plays = { name: 'throws', t: aims.shot !== undefined ? lets + aims.shot : aims.lets ? Math.min(lets, lets - FLINGS + aims.lets) : Math.min(lets - FLINGS, aims.t) }; // prettier-ignore
    else if (this.flung) one.plays = null;
    this.flung = A;
  }
  // The point that is aimed at, as it wanders. Round it a ring that closes as the bow is drawn, and on it a small mark on the side the wind blows to, as one feels it.
  #ringed(m) {
    const { eye, cam, size } = this.stage,
      { aims, st } = this,
      p = aims.at,
      v = this.v
        .set(p.x - eye.x, p.y - eye.y, p.z - eye.z)
        .applyMatrix4(cam.matrixWorldInverse)
        .applyMatrix4(cam.projectionMatrix),
      r = (this.ring ??= Object.assign(document.createElement('div'), { id: 'aim', innerHTML: '<i></i><b></b>' })); // prettier-ignore
    if (v.z > 1) return r.remove();
    if (!r.isConnected) document.getElementById('view').after(r);
    r.className = m ? (m.foe || m.prey ? 'on' : 'on calm') : '';
    const wide = 1.5 - 0.7 * Math.min(1, aims.t / this.arm.shot.full);
    r.at = [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5, wide, r.className]; // for a television (net/screen.js)
    r.style.transform = `translate(${((v.x * 0.5 + 0.5) * size.w).toFixed(1)}px,${((0.5 - v.y * 0.5) * size.h).toFixed(1)}px) scale(${wide.toFixed(2)})`; // prettier-ignore
    const [wx, wz] = this.arrows.air.at(st.x, st.z),
      side = wx * Math.cos(eye.yaw) - wz * Math.sin(eye.yaw),
      on = -wx * Math.sin(eye.yaw) - wz * Math.cos(eye.yaw),
      blows = Math.hypot(wx, wz);
    r.style.setProperty('--wind', `${Math.atan2(side, on).toFixed(2)}rad`);
    r.style.setProperty('--blows', Math.min(1, blows / 7).toFixed(2));
  }
  // An arrow has met somebody: what it met says what comes of it.
  #touched({ of, who, hit }, o, [dx, dy, dz]) {
    if (o.by) {
      of.grazed(who, { ...hit, dx, dy, dz }, o.hurt);
      return hit.part === 'blade' || this.#glances(rings(hit.part, Math.max(0, who.wear ?? 0)), o)
        ? 'bounce'
        : 'stick';
    }
    const l = Math.hypot(dx, dz) || 1,
      r = of.landed(who, { ...hit, dx, dy, dz, fx: dx / l, fz: dz / l }, o.hurt, {
        weight: { bolt: 0.95, dart: 1.5 }[o.kind] ?? 0.6,
        arrow: true,
        kind: o.kind,
      });
    this.#lands(r);
    return r.part === 'blade' || this.#glances(r.rung, o) ? 'bounce' : 'stick';
  }
  // Most of what meets iron slides off it.
  #glances(iron, { kind }) {
    return iron && Math.random() < (kind === 'shaft' ? 0.85 : 0.6);
  }
  // One has got to an animal: where it goes in, and what comes of it (shot.js). onShot(mark, hit, kept), given by a game.
  #wounds(mark, o, way) {
    const h = this.shots.hit(mark, o, way, { depth: o.kind === 'dart' ? 0.5 : 0.36 });
    if (h === undefined) return undefined; // one without bones of its own
    if (!h) return 'past';
    const { st, people } = this,
      b = mark.id,
      soon = h.dies && h.dies < 30,
      small = h.k * h.size < 0.55,
      n = h.now || (small && h.organ !== 'graze') ? 99 : mark.foe ? o.hurt * (soon ? 1.3 : h.dies ? 1 : h.organ === 'graze' ? 0.25 : 0.6) : h.organ === 'graze' ? 0.01 : 0.09, // prettier-ignore
      r = people.struck(st, Math.atan2(-o.vx, -o.vz), 1e3, n, mark);
    if (!r) return undefined;
    if (!b.fall) this.shots.takes(mark, h);
    let kept = null;
    if (h.organ !== 'graze') {
      const K = KINDS[o.kind],
        back = (K.long - K.deep * (o.kind === 'bolt' ? 1.6 : 1)) / h.k;
      kept = { kind: o.kind, bone: h.bone, at: h.at.map((v, i) => v - h.way[i] * back), way: h.way };
      this.arrows.store?.beast(mark.of.bodies, b, kept);
      this.#lands({ ...r, at: undefined });
    }
    this.onShot?.(mark, h, kept);
    return kept ? 'stick' : 'past';
  }
  // Somebody else's arrow, on its way from p to q: whether it meets whoever is playing. A shield that is held up covers whatever is behind it, a blade nothing.
  #pierced(p, q, o) {
    const { st } = this;
    if (st.out || this.gone || Math.abs(q[0] - st.x) > 2 || Math.abs(q[2] - st.z) > 2) return null;
    if (this.rolls?.t < 0.5) return null; // over their head
    const { solid, one } = this,
      hit = solid?.line(p, q);
    if (!hit) return null;
    const v = Math.hypot(o.vx, o.vy, o.vz) || 1,
      way = [o.vx / v, o.vy / v, o.vz / v],
      l = Math.hypot(way[0], way[2]) || 1,
      dx = way[0] / l,
      dz = way[2] / l,
      board =
        hit.part === 'shield' ||
        (this.warding && this.shielded && this.#covers(q[0] - dx * 4, q[2] - dz * 4) && hit.part !== 'leg');
    one.feel({ ...hit, part: board ? 'shield' : hit.part }, dx, dz, board ? 0.4 : 0.6);
    if (board) {
      this.sound.knock?.(0.9);
      this.jolt = 1;
      shake(0.35, 70);
      if (o.kind === 'dart' && this.burden < 0.5) this.onHeavy?.();
      const K = KINDS[o.kind];
      return { what: 'stick', group: 'shield', most: 5, at: this.#carries(this.board, this.boardAt, [hit.x, hit.y, hit.z], way, K.long - K.deep, () => this.board.visible, o.kind === 'dart') }; // prettier-ignore
    }
    if (hit.part === 'blade' || rings(hit.part, st.wear)) {
      this.#ring(hit.x, hit.z, 0.8);
      this.#sparks(hit.x, hit.y, hit.z, dx, dz, true);
      if (hit.part === 'blade') return { what: 'bounce' };
    }
    this.sound.thud?.(0.5);
    shake(0.7, 160);
    this.reel = Math.max(this.reel ?? 0, 0.25);
    this.aims = null;
    if (hit.part === 'leg') this.limp = Math.min(9, (this.limp ?? 0) + 4);
    this.#stays(hit, 1.4 * o.hurt);
    one.play(hit.part === 'head' ? 'hit-head' : 'hit-chest', { arms: true });
    this.sore = 1;
    this.#lose(o.hurt * Math.min(2.2, reaches(hit.part, st.wear, false)), o.by);
    if (rings(hit.part, st.wear) && Math.random() < 0.8) return { what: 'bounce' };
    // it stays in them, for a while, wherever that is: along the bone it is in, which has the same place in every one of these lists
    const i = solid.caps.indexOf(hit.cap);
    if (i < 0) return { what: 'gone' };
    const { J } = one,
      frame = () => {
        const { a, b } = this.solid.caps[i],
          Y = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
          k = J.cr[0] * Y[0] + J.cr[1] * Y[1] + J.cr[2] * Y[2],
          X = unit(J.cr.map((v, j) => v - k * Y[j]));
        return [a, [X, Y, [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]]];
      },
      [C, axes] = frame(),
      dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
      tail = [hit.x, hit.y, hit.z].map(
        (e, i) => e - way[i] * (KINDS[o.kind].long - KINDS[o.kind].deep) - C[i],
      ),
      at = axes.map(e => dot(e, tail)),
      to = axes.map(e => dot(e, way)),
      until = this.age + 25,
      out = (k, axes) => [0, 1, 2].map(i => axes.reduce((s, e, j) => s + e[i] * k[j], 0));
    return { what: 'stick', group: 'you', most: 3, at: () => {
      if (this.age > until || st.out) return null;
      if (!one.mesh.visible) return undefined;
      const [c, axes] = frame(), a = out(at, axes);
      return { x: c[0] + a[0], y: c[1] + a[1], z: c[2] + a[2], way: out(to, axes) };
    } }; // prettier-ignore
  }
  // Where the end of an arrow is that is stuck in something carried, from now on.
  #carries(mesh, at, p, way, deep, there, stays) {
    const back = mesh.quaternion.clone().invert(),
      tail = new THREE.Vector3(p[0] - way[0] * deep - at.x, p[1] - way[1] * deep - at.y, p[2] - way[2] * deep - at.z).applyQuaternion(back), // prettier-ignore
      to = new THREE.Vector3(...way).applyQuaternion(back),
      until = this.age + 40;
    const f = () => {
      if ((this.age > until && !stays) || !this.st.shield) return null;
      if (!there()) return undefined;
      const a = tail.clone().applyQuaternion(mesh.quaternion);
      return { x: at.x + a.x, y: at.y + a.y, z: at.z + a.z, way: to.clone().applyQuaternion(mesh.quaternion).toArray() }; // prettier-ignore
    };
    f.local = { at: tail.toArray(), way: to.toArray() };
    return f;
  }
  // An arrow has reached somebody without a pose of their own: the same as a blow, from afar.
  #arrived(mark, yaw, hurt) {
    const r = this.people.struck(this.st, yaw, 1e3, hurt, mark);
    if (r) this.#lands(r);
    return !!r;
  }

  // ---- warding off
  // Whether a guard is held up: a shield, or else what is in the hand. In its first moment it turns a blow aside, and whoever struck loses their footing.
  guard(on) {
    const { shot } = this.arm;
    if (on && shot && !shot.throws) return;
    if (on && this.shielded && this.burden >= 1) return this.sheds(); // no arm holds that up
    const { one } = this;
    if (on && !this.guards) this.since = 0;
    // a tap of it on the move is a roll that way, while there is anybody to roll away from
    if (!on && this.guards && this.since < 0.22 && this.goes > 0.7 && this.people.hunted > 0)
      this.roll(this.going);
    this.guards = on;
  }
  get warding() {
    return (
      !!this.guards &&
      !this.held &&
      !this.piled &&
      (!this.arm.shot || this.arm.shot.throws) &&
      !this.aims &&
      !this.st.out &&
      this.t >= this.time &&
      !(this.reel > 0) &&
      !this.rolls
    );
  }
  // Whether what is held up is in the way of something that comes from there: a shield covers more than a blade does.
  #covers(x, z) {
    const { st, one } = this;
    return (
      Math.abs(wrap(Math.atan2(st.x - x, st.z - z) - (st.first ? st.yaw : one.yaw))) <
      (this.shielded ? (this.burden >= 0.5 ? 0.8 : 1.25) : 0.9)
    );
  }
  // Whether somebody has hold of what is in the right hand.
  get #gripped() {
    return this.held?.tug.find(T => T.owns === 'weapon') ?? null;
  }
  // They are pulled about by whoever hangs on it.
  #hauled(dt) {
    const { held, one, st, piled } = this;
    this.wrung = (this.wrung ?? 0) - dt;
    if (piled) {
      if (st.out) this.piled = null;
      else one.shove = [0, 1].map(i => (one.shove?.[i] ?? 0) + piled.v[i] * Math.min(1, dt * 7));
    }
    if (!held) return;
    if (st.out) return void (this.held = null);
    const k = Math.min(1, dt * 7);
    one.shove = [0, 1].map(i => (one.shove?.[i] ?? 0) + held.v[i] * k);
    this.yanked = (this.yanked ?? 0) - dt;
    if (held.heave < 0.6 || this.yanked > 0) return;
    shake(0.4, 90);
    this.yanked = 0.4;
  }
  // The right hand on a weapon that is held at the other end.
  #clung(S, put) {
    const T = this.#gripped;
    if (!T) return;
    const body = { ...REACH, right: S.cr, up: [0, 1, 0], ahead: S.cf };
    this.holds1 = armTo(S.arms[1][0], 1, { at: T.at, way: T.way, r: 0.016, either: true }, body, this.holds1);
    put(1, this.holds1, 1);
  }
  // How much of a blow from there gets through.
  #ward(o) {
    if (!this.warding || !this.#covers(o.x, o.z)) return 1;
    if (this.since < PARRY) {
      this.people.stagger?.(o);
      return 0;
    }
    return this.shielded ? SHIELD : this.arm.ward;
  }
  // way: the movement it came with (brawl.js); then it lands on whatever of the player is in its way, or on nothing. Gives { stopped } to whoever struck.
  // Fresh from the stone, a blade does more, for so many blows that land (st.kit.keen).
  #keen(arm) {
    return this.st.kit?.keen > 0 && arm.long > 0 && !arm.blunt ? 1.2 : 1;
  }
  #hurt(o, n, way) {
    const { st, one } = this;
    if (st.out || this.gone) return null;
    const D = Math.hypot(o.x - st.x, o.z - st.z) || 1;
    if (D > (way?.long > 1 ? 3.2 : 2.5)) return null;
    if (this.rolls?.t < 0.5 && way) return null; // over their head
    const through = way?.asks ? 1 : this.#ward(o),
      dx = (st.x - o.x) / D,
      dz = (st.z - o.z) / D;
    const S = way?.swing,
      w = S && ways(S);
    const meets = () =>
      S
        ? this.solid?.blow(placed(w.ways, { x: o.x, y: o.y, z: o.z, tall: o.tall }, way.yaw), 0.03, w.at)
        : this.solid?.blow(
            aimed(
              sweep(this.stage.moves, way.name, way.long),
              { x: o.x, y: o.y, z: o.z, tall: o.tall },
              way.yaw,
              { x: st.x, y: st.y + way.high, z: st.z },
              0.45,
            ),
          );
    if (way?.asks) return meets();
    if (way) {
      const { weight, blunt } = way;
      if (through < 1) {
        const by = this.shielded ? 'shield' : 'blade';
        this.#ring(st.x, st.z, this.shielded ? 0.45 : st.sword ? 0.9 : 0.1);
        if (this.shielded) this.sound.knock?.(0.8);
        else if (!st.sword) this.sound.thud?.(0.35);
        this.#sparks(st.x - dx * 0.5, st.y + 1.2, st.z - dz * 0.5, dx, dz, !!st.sword && !this.shielded);
        shake(0.4, 80);
        this.jolt = 1;
        one.feel({ part: by, side: 0 }, dx, dz, 0.5 * weight);
        one.shove = [dx * 1.6 * weight, dz * 1.6 * weight];
        // holding against one after another wears the arm out, and at last what is held up is beaten aside
        this.tired = (this.tired ?? 0) + (through ? weight * (this.shielded ? 0.24 : 0.34) : 0);
        if (this.tired > 1) {
          this.tired = 0.4;
          this.reel = 0.8;
          one.play('hit-chest', { arms: true });
          shake(0.7, 160);
          this.onBeaten?.(o, dx, dz); // what was in the hand may be there no longer
        }
        // a shield or a parry stops it; a blade held up stops all but the heaviest, and bare arms not much
        if (!through || this.shielded || (st.sword && weight < 1)) return { stopped: true };
        this.#lose(n * through * (st.sword ? 0.5 : 1), o);
        return { stopped: true };
      }
      const hit = meets();
      if (!hit) return null;
      const stops = hit.part === 'shield' || hit.part === 'blade',
        rung = !stops && rings(hit.part, st.wear);
      one.feel(
        hit,
        hit.dx * 0.7 + dx * 0.4,
        hit.dz * 0.7 + dz * 0.4,
        weight * (stops ? 0.45 : rung ? 0.7 : 1),
      );
      this.#ring(hit.x, hit.z, stops || rung ? 0.8 : 0.15);
      this.#sparks(hit.x, hit.y, hit.z, hit.dx, hit.dz, stops || rung);
      if (stops) {
        one.shove = [dx * 1.2 * weight, dz * 1.2 * weight];
        shake(0.3, 80);
        return { stopped: true };
      }
      this.sound.thud?.(0.4);
      shake(0.7, 160);
      one.shove = [dx * 2.6 * weight, dz * 2.6 * weight];
      // it takes a moment to strike back, longer after one on the head
      this.reel = 0.18 + 0.2 * weight * (hit.part === 'head' ? 1.5 : 1);
      if (this.t < this.time && !this.hit) this.t = this.time;
      this.aims = null;
      one.play(hit.part === 'head' ? 'hit-head' : 'hit-chest', { arms: true });
      if (hit.part === 'leg') this.limp = Math.min(9, (this.limp ?? 0) + 3.5);
      this.sore = 1;
      const harm = n * reaches(hit.part, st.wear, blunt);
      this.#stays(hit, harm);
      this.#lose(harm, o);
      return { stopped: false };
    }
    if (through < 1) {
      this.#ring(st.x, st.z, this.shielded || st.sword ? 0.8 : 0.2);
      this.#sparks(st.x - dx * 0.5, st.y + 1.2, st.z - dz * 0.5, -dx, -dz, !!st.sword || this.shielded);
      shake(0.4, 80);
      this.jolt = 1;
      if (!through) return;
      n *= through;
    }
    this.sore = Math.max(this.sore, through);
    if (through === 1) shake(0.7, 160);
    if (this.t > this.time && through === 1) this.one.play('hit-chest', { arms: true });
    this.#ring(st.x, st.z, st.wear ? 0.9 : 0.4);
    this.#lose(n * (st.wear & 32 ? 0.5 : 1) * (st.wear & 16 ? 0.75 : 1), o);
    return null;
  }
  // A game may keep what is left of it in a leg or an arm: onSore(part, n, side).
  #stays(hit, n) {
    if (hit.part === 'leg' || hit.part === 'arm') this.onSore?.(hit.part, n, hit.side || 1);
  }
  #lose(n, o) {
    const { st } = this;
    this.people.gore?.bled(Math.min(1, 1.6 * n));
    st.hp -= n * ((st.wear & 32 && st.coat?.soft) || 1) * (st.soft ?? 1);
    if (st.hp <= 0) {
      st.hp = 0;
      st.out = true;
      this.onOut(o);
    }
  }
  // Hurt by something that is not a person: b { x, z }.
  bitten(b, n) {
    this.#hurt(b, n);
  }
  wake(hp = 0.45) {
    this.st.out = false;
    this.st.hp = hp;
    this.sore = this.limp = this.reel = this.tired = 0;
    this.rolls = this.dive = null;
    this.people.fray.clear();
  }
  update(dt) {
    const { st, one, arm } = this;
    this.t += dt;
    this.age += dt;
    this.reel = Math.max(0, (this.reel ?? 0) - dt);
    this.limp = Math.max(0, (this.limp ?? 0) - dt);
    this.since2 = (this.since2 ?? 9) + dt;
    one.lame = this.limp > 0;
    if (dt > 0) {
      // which way they are going, and how fast
      const x = st.x - (this.px ?? st.x),
        z = st.z - (this.pz ?? st.z);
      this.goes = Math.min(9, Math.hypot(x, z) / dt);
      if (this.goes < 9) this.pace = [x / dt, z / dt]; // for the way a blow goes
      if (this.goes > 0.3) this.going = Math.atan2(-x, -z);
      this.px = st.x;
      this.pz = st.z;
    }
    this.tired = Math.max(0, (this.tired ?? 0) - dt * 0.16);
    if (this.comes && (this.comes.t -= dt) < 0) this.comes = null;
    const { high = 1.2 } = this.comes ?? {},
      to = high > 1.45 ? 1 : high < 0.7 ? -1 : 0;
    this.lift = (this.lift ?? 0) + (to - (this.lift ?? 0)) * (1 - Math.exp(-dt * 13));
    if (this.rolls && (this.rolls.t += dt) > this.rolls.time) {
      this.rolls = null;
      this.since2 = 0;
    }
    this.#dives(dt);
    this.#shoving(dt);
    this.#hauled(dt);
    one.swing = this.t < this.time ? this.t / this.time : 0;
    this.#bow(dt);
    this.#flings();
    this.#stance(dt);
    this.feel(dt, this.people.hunted);
    this.#face();
    for (const b of this.bursts) b.update(dt);
    this.arrows?.update(dt);
    this.shots.update(dt);
    if (!this.hit && !this.cut && this.mark && this.stage.moves && this.name) {
      // on its way round: when will it meet something?
      const S = this.swing,
        quick = S ? 1 : LANDS[this.name] / this.lands;
      if (S && this.t < S.from + 0.06) this.#follows(S, this.#how(this.mark).high);
      if (this.t > this.lands - (S ? 0.14 : BEFORE / quick)) {
        const m = this.mark;
        this.cut = true;
        this.lands +=
          (this.people.reaches?.(m, this.#stands, Math.atan2(st.x - m.x, st.z - m.z), this.#how(m)) ?? 0) /
          quick;
      }
    }
    if (!this.hit && this.t > this.lands) {
      this.hit = true;
      const { spot, mark } = this,
        yaw = spot ? Math.atan2(st.x - spot.x, st.z - spot.z) : st.first ? st.yaw : this.way,
        hurt =
          (arm.hit + arm.more * Math.random()) *
          this.more *
          ((st.sword === 1 && st.blade?.hit) || 1) *
          this.#keen(arm),
        behind = mark?.yaw !== undefined && Math.abs(wrap(mark.yaw - yaw)) < 1,
        r = this.people.struck(
          this.#stands,
          yaw,
          arm.reach,
          hurt * (behind ? (arm.back ?? 1) : 1),
          mark,
          arm.blunt,
          this.stage.moves && this.#how(mark),
        );
      if (r && this.#keen(arm) > 1) st.kit.keen--;
      if (r) this.#lands(r);
      else this.onAir?.(yaw, arm, this.more);
      // a wide one also catches whoever else means harm and stands in its way
      if (this.wide)
        for (const m of this.people.marks?.(st, arm.reach) ?? []) {
          const to = Math.atan2(st.x - m.x, st.z - m.z);
          if (!m.foe || m.id === mark?.id || Math.abs(wrap(to - yaw)) > 1.2) continue;
          if (Math.hypot(m.x - st.x, m.z - st.z) > arm.reach) continue;
          const also = this.people.struck(
            this.#stands,
            to,
            arm.reach,
            hurt * 0.7,
            m,
            arm.blunt,
            this.stage.moves && this.#how(m),
          );
          if (also) this.#lands(also);
        }
    }
    if (this.again && this.t >= this.time && !(this.reel > 0) && !this.rolls && !this.dive)
      this.strike(this.again.at);
    this.carry(dt);
  }
  // What is heard, seen and felt when somebody has been struck.
  #lands(r) {
    const { st, one } = this,
      near = Math.hypot((r.who ?? r.beast).x - st.x, (r.who ?? r.beast).z - st.z) < 4,
      hard = r.who && (r.who.wear || r.who.world.kin(r.who.p) === 'machine'),
      o = r.who ?? r.beast,
      d = Math.hypot(o.x - st.x, o.z - st.z) || 1,
      dx = (o.x - st.x) / d,
      dz = (o.z - st.z) / d;
    if (near) {
      one.caught = r.stopped ? 0.1 : 0.07;
      shake(r.stopped ? 0.6 : 0.45);
      if (r.stopped && this.t < this.time) one.rebound();
    }
    if (r.at) {
      // on what it landed on, and where
      const { x, y, z } = r.at,
        iron = r.rung || r.part === 'blade';
      this.#ring(x, z, iron ? (near ? 1 : 0.6) : r.part === 'shield' ? 0.4 : st.sword && near ? 0.12 : 0);
      if (r.part === 'shield') this.sound.knock?.(near ? 0.9 : 0.4);
      else if (!iron) this.sound.thud?.(near ? 0.45 : 0.25);
      this.#sparks(x, y, z, r.stopped ? -dx : dx, r.stopped ? -dz : dz, iron);
      if (r.dead) this.onKill?.(r);
      return;
    }
    if (r.who) {
      this.#ring(o.x, o.z, hard ? 1 : st.sword && near ? 0.2 : 0);
      if (!hard) this.sound.thud?.(near ? 0.45 : 0.25);
    }
    this.#sparks(o.x - dx * 0.25, (o.y ?? st.y) + (r.who ? 1.25 : 0.7), o.z - dz * 0.25, dx, dz, !!hard);
    if (r.dead) this.onKill?.(r);
  }
  // Tells the figure how to stand and what its arms are busy with.
  #stance(dt) {
    const g = this.people.gore?.mine;
    if (g) {
      this.people.gore.ages(g, dt, 0, this.st.under ? 0 : (this.stage.rain ?? 0));
      this.uGore.value.set(...this.people.gore.sum(g));
    }
    const { st, one, arm, aims } = this,
      { shot } = arm,
      ease = k => 1 - Math.exp(-dt * k),
      wards = this.warding;
    this.since = (this.since ?? 0) + dt;
    const bow = shot && !shot.throws ? shot : null;
    this.up += ((aims && bow ? 1 : 0) - this.up) * ease(aims ? 16 : 7);
    this.shut = (this.shut ?? 0) + ((wards ? 1 : 0) - (this.shut ?? 0)) * ease(wards ? 26 : 12);
    this.jolt = (this.jolt ?? 0) * (1 - ease(9));
    this.pull = !bow
      ? 0
      : aims
        ? aims.shot === undefined
          ? shot.bolt
            ? 1
            : smooth(0.05, shot.full, aims.t)
          : 0
        : shot?.bolt
          ? this.wait > 0
            ? 1 - Math.min(1, this.wait / shot.wait + 0.2)
            : 1
          : 0;
    if (aims) this.pitch = aims.pitch;
    one.wary = this.people.hunted > 0 || wards;
    one.armed = !!st.sword && !(this.worn.t < 1);
    one.stance = arm.wary;
    one.slow = !!this.piled || wards || aims || this.reel > 0 || this.burden >= 1;
    Object.assign((one.grip ??= {}), {
      guard: this.shut * (1 - 0.35 * this.jolt),
      shield: this.shielded,
      both: arm.both,
      shot: bow ? (shot.bolt ? 'crossbow' : 'bow') : null,
      up: this.up,
      draw: this.pull,
      pitch: this.pitch ?? 0,
      high: this.lift ?? 0,
    });
  }
  // While a blow is on its way the body turns to whoever it is meant for and steps up to them; between blows it keeps facing whoever means harm. gait.js does the turning.
  #face() {
    const { st, one, people } = this,
      { reach } = this.arm;
    one.aim = one.minds = null;
    one.twist = 0;
    if (!people.marks || st.out) return;
    if (this.rolls) {
      const { t, time, yaw, speed } = this.rolls;
      one.aim = { yaw, go: Math.max(1.2, speed * (1 - 0.75 * (t / time) ** 2)), sure: true };
      return;
    }
    if (this.dive) {
      one.aim = { yaw: this.dive.yaw, go: this.dive.bare ? 7.6 : 6.6, sure: true };
      return;
    }
    if (this.aims) {
      one.aim = { yaw: this.aims.yaw, go: 0 };
      if (one.mount) one.twist = wrap(this.aims.yaw - one.yaw);
      return;
    }
    if (this.t < this.time) {
      if (this.mark && !this.hit) {
        const m = people.marks(st, reach + 4).find(m => m.id === this.mark.id && m.of === this.mark.of);
        if (m) this.mark = this.spot = m;
      }
      const s = this.spot,
        d = s ? Math.hypot(s.x - st.x, s.z - st.z) : 0,
        left = this.lands - this.t,
        gap = d - Math.max(1.25, reach - 1);
      if (one.mount) one.twist = wrap((s ? Math.atan2(st.x - s.x, st.z - s.z) : this.way) - one.yaw); // the horse goes where it goes
      if (this.t < this.lands + 0.12)
        one.aim = {
          yaw: s ? Math.atan2(st.x - s.x, st.z - s.z) : this.way,
          go:
            this.mark && left > 0 && gap > 0.1
              ? Math.min(this.arm.leap ? 11 : 7, gap / Math.max(0.06, left))
              : 0,
        };
    } else if (people.hunted) {
      let near = 5;
      for (const m of people.marks(st, near)) {
        const d = Math.hypot(m.x - st.x, m.z - st.z);
        if (!m.foe || d > near) continue;
        near = d;
        one.minds = Math.atan2(st.x - m.x, st.z - m.z);
      }
    }
  }
  // Getting over it, sooner when nobody is after you. Given by a game: most(), how far, for now; mends(), how well, 1 as usual; slow(), how long a blow takes, 1 as usual.
  feel(dt, hunted) {
    const { st } = this;
    this.sore = Math.max(0, this.sore - dt * 0.7);
    if (!st.out)
      st.hp = Math.min(
        Math.max(st.hp, this.most?.() ?? 1),
        st.hp + dt * (hunted ? 0.004 : 0.022) * (this.mends?.() ?? 1),
      );
    const red = Math.min(0.95, this.sore * 0.5 + Math.max(0, 0.75 - st.hp) * 0.9);
    if (Math.abs(red - (this.was ?? 0)) > 0.02) this.red.style.opacity = this.was = red;
  }
  // Where nobody can be struck, such as a room: the arm still swings, and nothing comes of it.
  idle(dt) {
    this.t += dt;
    this.hit = true;
    this.aims = this.rolls = this.dive = null;
    this.one.dive = false;
    this.ring?.remove();
    this.#stance(dt);
    this.one.aim = this.one.minds = null;
    if (this.again && this.t >= this.time) this.strike(this.again.at);
    this.carry(dt);
  }
  // Puts what is carried into the hands. By itself for places where nobody fights, such as a room.
  carry(dt) {
    const { st, one, mesh, at, v } = this,
      { J } = one,
      right = J?.arms?.[1],
      left = J?.arms?.[0],
      shot = !this.arm.shot?.throws && this.arm.shot,
      gone = this.arm === ARMS[0] || this.aims?.shot >= 0 || (this.arm.shot?.throws && this.wait > 0.3), // the last one has just left the hand
      seen = !!(st.sword && right && one.mesh.visible && !gone),
      form = shape(st.sword);
    const busy1 =
      one.wary || this.t < this.time || !!this.aims || !!this.rolls || !!this.dive || this.up > 0.05;
    this.calm = busy1 ? 0 : (this.calm ?? EASE) + dt;
    const worn = this.worn.step(dt, { gear: HANGS[st.sword] ?? -1, board: st.shield && !st.pack && !this.#behind() ? 1 : 0, calm: this.calm >= EASE && !st.out, hurry: this.t < this.time || !!this.aims || this.warding, busy: !!st.sword && HANGS[st.sword] === undefined }); // prettier-ignore
    one.grips = this.#gripped
      ? (this.clung ??= (S, put) => this.#clung(S, put))
      : st.sword || this.lit > 0 || worn
        ? this.holds
        : null;
    if (one.grips) one.closed ??= [];
    if (one.closed && !this.arm.other) one.closed[0] = undefined;
    this.#torch(J, left, dt);
    mesh.visible = seen;
    if (form && form !== mesh.geometry) {
      mesh.geometry = form;
      mesh.scale.setScalar(st.sword === AXE ? 1.18 : 1);
    }
    this.#board(J, left);
    this.#pack(J);
    this.string.visible = seen && !!shot;
    this.sheath.visible = false;
    if (!seen) {
      this.arrows?.nock(null);
      if (this.worn.s < 1 && right && one.mesh.visible) this.#hung(J);
      return;
    }
    if (shot) {
      this.#hang(J, left, right);
      if (worn) this.#hung(J);
      return;
    }
    this.arrows?.nock(null);
    // through the middle of the fist, its edge to where the knuckles look
    const X = unit(sub(right[3], right[2])),
      busy = this.t < this.time || one.wary || (one.grip?.guard ?? 0) > 0.1,
      choke = st.sword === AXE ? CHOKE : 0;
    this.choke =
      (this.choke ?? choke) + ((busy ? 0 : choke) - (this.choke ?? choke)) * (1 - Math.exp(-dt * 9));
    this.ready = (this.ready ?? 0) + (+!!one.wary - (this.ready ?? 0)) * (1 - Math.exp(-dt * 9));
    this.#points(J, right[4]);
    const c = add(fist(right, 1, J.R), v.toArray(), -this.choke);
    Object.assign(at, { x: c[0], y: c[1], z: c[2] });
    this.#turn(mesh, v, this.X.set(...X));
    if (HANGS[st.sword]) this.#hung(J);
  }
  // Where it is black (`dark`, 0 to 1, said by the place they are in) they light a torch and hold it up in the left hand, if that one is free. unlit: they would rather
  // not be seen.
  #torch(J, left, dt) {
    const { st, one } = this,
      on = this.dark > 0.5 && left && !this.arm.both && !this.unlit && !st.out;
    this.lit = Math.max(0, Math.min(1, (this.lit ?? 0) + (on ? dt : -dt) / 0.5));
    if (!this.lit) {
      if (this.brand) this.brand.visible = false;
      return this.flame?.out();
    }
    if (!this.brand) {
      this.flame = new Flame(this.stage);
      this.brand = new THREE.Mesh(brand(), this.mesh.material);
      this.brandAt = { x: 0, y: 0, z: 0 };
      this.stage.put(this.brand, this.brandAt);
      this.stage.carried.push(this.brand, this.flame.mesh);
    }
    const { flame, brand: b, brandAt } = this,
      { F, R } = J,
      way = unit([F[0] * 0.3 - R[0] * 0.18, 1, F[2] * 0.3 - R[2] * 0.18]),
      c = fist(left, -1, R, BRAND),
      g = add(c, way, 0.6);
    Object.assign(brandAt, { x: c[0], y: c[1], z: c[2] });
    this.#turn(b, this.a.set(...way), this.X.set(...R));
    b.visible = one.mesh.visible;
    // out of sight, in first person, it still gives its light
    flame.hidden = !one.mesh.visible;
    if (flame.hidden)
      flame.burn(st.x - Math.sin(st.yaw) * 0.5 - Math.cos(st.yaw) * 0.35, st.y + 1.5, st.z - Math.cos(st.yaw) * 0.5 + Math.sin(st.yaw) * 0.35, dt, this.lit); // prettier-ignore
    else flame.burn(...g, dt, this.lit);
  }
  // Which way a blade or a spear points, into v. J: the body as it stands; fa: which way the right forearm goes.
  #points({ F, R, hand: H }, fa) {
    const T = this.#gripped;
    if (T) return this.v.set(...T.way).normalize();
    const { st, one, v } = this,
      k = this.t < this.time ? 1 : 0,
      guard = this.shielded ? 0 : (one.grip?.guard ?? 0);
    const pole = st.sword === SPEAR || st.sword === DARTS,
      // at rest: a blade hangs forward and down, a spear stands beside its owner, and lies level when they run
      w = H?.w > 0 ? 1 - H.w : 1,
      run = Math.min(1, one.fast * one.go),
      up = (this.ready ??= +!!one.wary),
      low = pole ? lerp(0.98 - 0.86 * run, 0.35, up) : -0.35 + 0.6 * up * (1 - run),
      on = pole ? lerp(0.12 + 0.88 * run, 0.94, up) : 1;
    if (H) v.set(F[0] * on * w, low * w, F[2] * on * w);
    else
      v.set(
        fa[0] * 0.6 * k + F[0] * (1 - 0.4 * k),
        fa[1] * k * 0.6 - 0.35 * (1 - k) + 0.25 * k,
        fa[2] * 0.6 * k + F[2] * (1 - 0.4 * k),
      );
    if (H?.w > 0) v.addScaledVector(this.a.set(...H.along), H.w);
    if (this.aims && this.arm.shot?.throws) {
      const { yaw, pitch } = this.aims;
      return v.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch) + 0.12, -Math.cos(yaw) * Math.cos(pitch)).normalize(); // prettier-ignore
    }
    // held across in front of its owner
    if (guard > 0.01)
      v.normalize().lerp(this.a.set(-R[0] * 0.75 + F[0] * 0.2, 0.62, -R[2] * 0.75 + F[2] * 0.2), guard);
    return v.normalize();
  }
  // The hands on what is held. Between blows the right hand turns to the handle, so that it runs through the fist and not through the fingers; in a blow the
  // weapon goes where the recorded hand and the blow take it. The left hand, on what takes both, follows, and lets go of what it cannot reach. S, put: see
  // `grips` in traveller.js.
  #holds(S, put) {
    const { t, s } = this.worn;
    if (t === 1 && s === 1) return this.#grasps(S, put, 1);
    const { one } = this,
      L = this.#frame(S);
    // what the hands would do with it anyway, as far as it is out
    this.#grasps(S, (i, g, k = 1) => put(i, g, k * smooth(0.8, 1, i || !this.worn.board ? t : s)), t);
    const bring = (i, g, k) =>
      put(i, { ...g, e: L.out(g.e), w: L.out(g.w), f: L.dir(g.f), back: L.dir(g.back) }, k);
    if (HANGS[this.st.sword] === BOW && t < 1 && t > 0)
      bring(0, armTo(L.in(S.arms[0][0]), -1, { at: off(L.in(S.arms[0][0])), way: [0, 0.2, -1], r: 0.018, either: true }, SHORT), smooth(0, 0.25, t) * (1 - smooth(0.6, 1, t))); // prettier-ignore
    this.worn.pose({ by: [0, 0, 0], on: L.on, turned: v => L.face(PART.hips, v), shoulder: i => L.in(S.arms[i][0]), BODY: SHORT, put: bring }); // prettier-ignore
    for (const i of [0, 1]) if (t < 0.9 || s < 0.9 || i === 0) one.closed[i] = this.worn.shut[i] ? 1 : t < 0.9 || (i && s < 0.75) ? 0.2 : undefined; // prettier-ignore
  }
  // The body as sheathed.js sees it: where its middle is over the ground, facing -z, as large as one of the crowd; and back from there to the world.
  #frame(S) {
    const { R, F } = S,
      f = unit([F[0], 0, F[2]]),
      r = unit(add(R, f, -dot(R, f))),
      O = S.hip,
      axes = (x, y) => [x, y, cross(x, y)],
      hips = axes(S.hr, S.Uh),
      chest = axes(S.cr, S.Up),
      of = part => (part === PART.chest ? chest : hips),
      turn = ([x, y, z], p) => add(add(add([0, 0, 0], x, p[0]), y, p[1]), z, p[2]),
      dir = v => add(add([0, v[1], 0], r, v[0]), f, -v[2]),
      back = v => [dot(v, r), v[1], -dot(v, f)],
      into = p => add([0, 0.95, 0], back(sub(p, O)), 1 / SIZE),
      out = p => add(O, dir(sub(p, [0, 0.95, 0])), SIZE);
    return {
      dir,
      out,
      in: into,
      back,
      face: (part, v) => back(turn(of(part), v)),
      on: (part, p) => {
        if (part === PART.foreL || part === PART.handL) {
          const [, e, h, tip] = S.arms[0];
          return into(
            part === PART.foreL ? mix(e, h, (1.13 - p[1]) / 0.24) : mix(h, tip, (0.89 - p[1]) / 0.2),
          );
        }
        const c = part === PART.chest,
          q = turn(of(part), sub(p, [0, c ? 1.1 : 0.95, 0]));
        return into(add(c ? S.waist : O, q, SIZE));
      },
    };
  }
  // Whatever is not in the hands: the weapon and the shield where they hang, or on the way out.
  #hung(J) {
    const { mesh, board, boardAt, at, st, worn } = this,
      L = this.#frame(J),
      back = v => L.back(v.toArray()),
      e = [0, 1, 2].map(() => new THREE.Vector3()),
      axes = m => (m.updateMatrix(), m.matrix.extractBasis(...e), e.map(v => back(v.normalize()))),
      set = (m, to, T, X, Y, Z) => {
        const p = L.out(T.at);
        Object.assign(to, { x: p[0], y: p[1], z: p[2] });
        m.quaternion.setFromRotationMatrix(
          this.M.makeBasis(...[X, Y, Z].map(v => new THREE.Vector3(...L.dir(v)))),
        );
        m.visible = true;
      },
      minus = v => v.map(q => -q),
      ends = { hands: [0, 1].map(i => J.arms[i] && L.in(fist(J.arms[i], i ? 1 : -1, J.R))) };
    {
      const [x, y, z] = axes(mesh);
      ends.grip = { at: L.in([at.x, at.y, at.z]), X: minus(z), Y: y, Z: x };
    }
    if (board.visible) {
      const [x, y, z] = axes(board);
      ends.arm = { at: L.in([boardAt.x, boardAt.y, boardAt.z]), X: minus(z), Y: x, Z: minus(y) };
    }
    this.sheath.visible = false;
    for (const { thing, T } of worn.things(L.on, false, 0, ends)) {
      if (thing === 'scabbard') {
        this.sheath.scale.set(1, st.sword === LONG ? 1.27 : st.sword === DAGGER ? 0.4 : 1, 1);
        set(this.sheath, this.sheathAt, T, T.Z, T.Y, T.X.map(v => -v)); // prettier-ignore
      } else if (thing.startsWith('round')) {
        if (worn.s < 1) set(board, boardAt, T, T.Y, minus(T.Z), minus(T.X));
      } else if (worn.t < 1) set(mesh, at, T, T.Z, T.Y, minus(T.X));
    }
    if (HANGS[st.sword] === BOW && worn.t < 1) {
      const [x, y, z] = axes(mesh),
        T = between(slung(L.in(J.arms[0][0]), worn.t), { at: L.in([at.x, at.y, at.z]), X: x, Y: y, Z: z }, smooth(0.6, 1, worn.t)); // prettier-ignore
      set(mesh, at, T, T.X, T.Y, T.Z);
      this.string.quaternion.copy(mesh.quaternion);
    }
  }
  // Whether the shield is on the back because both hands are wanted.
  #behind() {
    return (this.arm.both || this.lit > 0.5) && !this.st.pack;
  }
  #grasps(S, put, out) {
    const { st, one, arm } = this,
      [sh, , h, tip] = S.arms[0],
      rest = 1 - Math.min(1, S.hand?.w ?? 0),
      busy = !st.out && !this.rolls && (this.t < this.time || one.wary || (one.grip?.guard ?? 0) > 0.1);
    if (arm.shot && !arm.shot.throws) {
      // hanging from the hand; when it is raised traveller.js has the arms
      const i = +!!arm.shot.bolt,
        up = one.grip?.up ?? 0,
        side = i ? 1 : -1;
      this.#hangs(S, up);
      if (up < 1)
        put(i, armTo(S.arms[i][0], side, { at: fist(S.arms[i], side, S.cr), way: this.v.toArray(), r: THICK }, { ...REACH, right: S.cr, up: [0, 1, 0], ahead: S.cf }), 1 - up); // prettier-ignore
      one.closed[0] = i ? undefined : 1;
      return;
    }
    this.#points(S, S.arms[1][4]);
    const way = this.v.toArray(),
      body = { ...REACH, right: S.cr, up: [0, 1, 0], ahead: S.cf },
      // between blows it is held where both can have it; in a blow it goes its own way
      still = busy && this.t >= this.time,
      by = (this.by ??= [0, 0, 0]),
      at = add(fist(S.arms[1], 1, S.cr), by),
      left = q => second(q, way, arm.other, THICK, mix(h, tip, 0.55), sh, body, this.holds2, this.on2);
    let g = arm.other && left(at);
    for (let i = 0; i < 3; i++) by[i] += ((still && g ? by[i] + g.off[i] : 0) - by[i]) * 0.2;
    const k1 = !st.sword ? 0 : Math.max(rest, Math.min(1, Math.hypot(...by) / 0.05));
    if (k1 > 0.01) {
      const r = (this.holds1 = armTo(S.arms[1][0], 1, { at, way, r: THICK }, body, this.holds1));
      put(1, r, k1);
      if (g) g = left(fist(S.arms[1], 1, S.cr));
    }
    if (this.lit > 0) {
      // the torch: up beside the head, out of the way of the eyes
      const { F, R } = S,
        a = armTo(S.arms[0][0], -1, { at: add(add(add(S.arms[0][0], F, 0.33), R, -0.13), [0, 1, 0], 0.02), way: unit([F[0] * 0.3 - R[0] * 0.18, 1, F[2] * 0.3 - R[2] * 0.18]), r: BRAND }, body); // prettier-ignore
      put(0, a, this.lit * (1 - (one.grip?.guard ?? 0)));
      one.closed[0] = 1;
    }
    if (!g) return;
    const k = busy ? Math.max(0, Math.min(1, (0.13 - g.miss) / 0.08)) : 0;
    this.holds2 = g;
    this.on2 = (this.on2 ?? 0) + (k - (this.on2 ?? 0)) * 0.22;
    if (this.on2 > 0.01) put(0, g, this.on2);
    one.closed[0] = this.on2 > 0.4 ? curl(THICK) : undefined;
  }
  // Turns a mesh so that its y lies along v and its x as near to X as it can.
  #turn(mesh, v, X) {
    X.addScaledVector(v, -X.dot(v)).normalize();
    this.Z.crossVectors(X, v);
    mesh.quaternion.setFromRotationMatrix(this.M.makeBasis(X, v, this.Z));
  }
  // The shield: hanging on the left arm, held out in front, or on the back when both hands are needed.
  #board(J, arm) {
    const { st, one, board, boardAt, X, a } = this;
    board.visible = !!(st.shield && arm && one.mesh.visible);
    if (!board.visible) return;
    const { F, R, chest, Up, cf } = J,
      g = this.shielded ? (one.grip?.guard ?? 0) : 0,
      back = this.#behind(), // where a pack already is, the shield stays on the arm
      [, e, h] = arm,
      z = this.Z2;
    if (back) {
      z.set(-cf[0], -cf[1], -cf[2]);
      Object.assign(boardAt, {
        x: chest[0] - cf[0] * 0.27,
        y: chest[1] - cf[1] * 0.27 + 0.02,
        z: chest[2] - cf[2] * 0.27,
      });
    } else {
      z.set(-R[0] * (1 - g) + F[0] * g, 0.05, -R[2] * (1 - g) + F[2] * g);
      const k = 0.6 + 0.1 * g,
        out = 0.085;
      Object.assign(boardAt, {
        x: e[0] + (h[0] - e[0]) * k + z.x * out,
        y: e[1] + (h[1] - e[1]) * k + 0.1 * g,
        z: e[2] + (h[2] - e[2]) * k + z.z * out,
      });
    }
    z.normalize();
    a.set(...Up)
      .addScaledVector(z, -(Up[0] * z.x + Up[1] * z.y + Up[2] * z.z))
      .normalize();
    X.crossVectors(a, z);
    board.quaternion.setFromRotationMatrix(this.M.makeBasis(X, a, z));
  }
  // On the back, over the cloak. st.pack: 0 none, 1 with a tent rolled up on it, 2 without.
  #pack(J) {
    const { st, one, pack: m, packAt, X, a } = this,
      z = this.Z2;
    m.visible = !!(st.pack && J?.chest && one.mesh.visible);
    if (!m.visible) return;
    m.geometry = this.packs[st.pack === 2 ? 1 : 0] ?? (this.packs[1] = pack(false));
    const { chest, Up, cf } = J;
    z.set(-cf[0], -cf[1], -cf[2]);
    Object.assign(packAt, {
      x: chest[0] + z.x * 0.185 + Up[0] * 0.02,
      y: chest[1] + z.y * 0.185 + Up[1] * 0.02,
      z: chest[2] + z.z * 0.185 + Up[2] * 0.02,
    });
    z.normalize();
    a.set(...Up)
      .addScaledVector(z, -(Up[0] * z.x + Up[1] * z.y + Up[2] * z.z))
      .normalize();
    X.crossVectors(a, z);
    m.quaternion.setFromRotationMatrix(this.M.makeBasis(X, a, z));
  }
  // Which way a bow (its upper end) or a crossbow (its point) goes, into v; up: how far it is raised. Z: away from where a bow shoots.
  #hangs({ F, R, aim = F }, up) {
    const { v, X, Z, a } = this;
    if (this.arm.shot.bolt) {
      // its point along the aim, or down in front of its owner
      v.set(F[0] * 0.75, -0.5, F[2] * 0.75)
        .lerp(a.set(...aim), up)
        .normalize();
      return X.set(...R);
    }
    // upright and turned to the aim, or hanging by the side
    v.set(F[0] * 0.8, 0.5, F[2] * 0.8)
      .lerp(a.set(0, 1, 0), up)
      .normalize();
    Z.set(F[0] * 0.5, -0.8, F[2] * 0.5)
      .multiplyScalar(-1)
      .lerp(a.set(-aim[0], -aim[1], -aim[2]), up);
    Z.addScaledVector(v, -Z.dot(v)).normalize();
    return X.crossVectors(v, Z);
  }
  // A bow or crossbow, its string, and what lies on it.
  #hang(J, left, right) {
    const { st, one, mesh, string, at, v, X, a } = this,
      { shot } = this.arm,
      { up, draw } = one.grip ?? { up: 0, draw: 0 },
      aim = J.aim ?? J.F,
      c1 = fist(shot.bolt ? right : left, shot.bolt ? 1 : -1, J.R);
    Object.assign(at, { x: c1[0], y: c1[1], z: c1[2] });
    this.#turn(mesh, v, this.#hangs(J, up));
    string.quaternion.copy(mesh.quaternion);
    const c = this.cord.set(STRINGS[st.sword], draw),
      on = this.aims ? this.aims.shot === undefined : shot.bolt && this.wait <= 0;
    this.arrows?.nock(
      on
        ? a
            .set(...c)
            .applyQuaternion(mesh.quaternion)
            .add(at)
        : null,
      shot.bolt ? v : X.set(...aim),
      shot.bolt,
    );
  }
}

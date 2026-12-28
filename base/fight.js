// Fighting, for the one who is playing: striking, shooting and warding off with whatever is in the hand (arms.js), being hurt, being knocked out and waking up later. There is no dying and no
// starting again: whoever falls wakes where they fell, or near it, some hours later and poorer. What it does to the world is the world's business (world.js).
import * as THREE from 'base/vendor/three.module.min.js';
import { smooth } from './random.js';
import { Flame } from './flame.js';
import { shake } from './pad.js';
import { Burst } from './burst.js';
import { ARMS, AXE, SPEAR, SHIELD, STRINGS, shape, shield, pack, Cord } from './arms.js';
import { Arrows } from './arrows.js';
const TIME = 0.55,
  PARRY = 0.35, // how long after raising a guard a blow is turned aside altogether
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);
const V = `attribute vec3 aCol;varying vec3 vP,vN,vC;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vC=aCol;gl_Position=projectionMatrix*viewMatrix*w;}`;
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
    st.hp ??= 1;
    st.sword ??= 0;
    st.wear ??= 0;
    st.shield ??= 0;
    const mat = stage.mat(
        V,
        `${frag}
varying vec3 vP,vN,vC;void main(){vec3 n=normalize(vN),V=-normalize(vP);if(dot(n,V)<0.)n=-n;float hot=sat((vC.x-.5)*.7);vec3 k=min(vC,vec3(.4));float shine=smoothstep(.02,.0,vC.x-vC.z*1.35)*mix(.45,1.,smoothstep(.1,.3,vC.x));float sh=softSand(vP.xz,vP.y+uCam.y);vec3 c=k*uLightCol*sh*sat(dot(n,uLight))*.33+k*mix(uAmbSide,uAmbUp,n.y*.5+.5)*.4+uLightCol*sh*pow(sat(dot(n,normalize(uLight+V))),40.)*.3*shine+skyAt(reflect(-V,n))*.10*shine;gl_FragColor=vec4(film(air(c,vP))+hot*hot*vec3(1.,.42,.10),1.);}`,
        {},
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
    this.arrows = stops
      ? new Arrows(stage, mat, { stops, people, onHit: (...a) => this.#arrived(...a) })
      : null;
    this.up = 0; // how far a guard is raised, or a bow
    this.wait = 0;
    this.flame = new Flame(stage);
    stage.carried.push(this.mesh, this.board, this.string, this.flame.mesh);
    this.burst = people.marks ? new Burst(stage) : null;
    this.red = document.createElement('div');
    this.red.id = 'hurt';
    document.getElementById('view').after(this.red);
    this.at = { x: 0, y: 0, z: 0 };
    stage.put(this.mesh, this.at);
    stage.put(this.string, this.at);
    stage.put(this.board, (this.boardAt = { x: 0, y: 0, z: 0 }));
    stage.put(this.pack, (this.packAt = { x: 0, y: 0, z: 0 }));
    stage.carried.push(this.pack);
    people.onBlow = (o, n) => this.#hurt(o, n);
    people.onClash = (x, z) => this.#ring(x, z, 0.5);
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
  get arm() {
    return ARMS[this.st.sword];
  }
  get shielded() {
    return !!this.st.shield && !this.arm.both;
  }
  // Whom a blow is meant for: whoever is nearest to where the player looks or walks, and rather somebody who means harm. Those who do not are only
  // meant when they are looked straight at. Needs people.marks().
  #meant() {
    const { st, one } = this,
      { reach } = this.arm;
    let best = null,
      least = 1e9;
    for (const m of this.people.marks?.(st, reach + 1.7) ?? []) {
      const d = Math.hypot(m.x - st.x, m.z - st.z),
        to = Math.atan2(st.x - m.x, st.z - m.z),
        a = Math.min(Math.abs(wrap(to - st.yaw)), st.first ? 9 : Math.abs(wrap(to - one.yaw)));
      if (m.foe ? d > reach + 1.6 || (a > 1.25 && d > 2.2) : d > reach + 0.5 || a > 0.6) continue;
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
    if (this.st.out) return;
    if (this.arm.shot && !at) return this.#draw();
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
      const [name, time, lands, more, wide] = c[this.link];
      this.wide = wide;
      this.time = time;
      this.lands = lands;
      this.more = more;
      this.one.play(name, { lands });
    }
    this.t = 0;
    this.hit = false;
    this.sound.swish?.();
    if (this.st.sword === AXE) this.sound.whoosh?.();
  }

  // ---- a bow: pressed it is drawn, let go of it shoots. Whoever is nearest to where one looks is aimed at.
  #draw() {
    if (this.aims || !this.arrows) return;
    if (this.wait > 0) return void (this.soon = true);
    this.aims = { t: 0, go: false };
    this.sound.creak?.();
  }
  // The button has been let go of.
  loose() {
    this.soon = false;
    if (this.aims) this.aims.go = true;
  }
  #sight() {
    const { st } = this,
      { shot } = this.arm;
    let l = [];
    for (const m of this.people.marks(st, shot.far)) {
      const d = Math.hypot(m.x - st.x, m.z - st.z),
        a = Math.abs(wrap(Math.atan2(st.x - m.x, st.z - m.z) - st.yaw)),
        most = m.foe ? (d < 7 ? 0.9 : 0.32) : m.prey ? 0.2 : Math.min(0.3, 0.05 + 0.5 / d);
      if (m.low || a > most || d > shot.far) continue;
      l.push({ m, k: a + d * 0.004 + (m.foe ? 0 : m.prey ? 0.04 : 0.12) });
    }
    l = l.sort((a, b) => a.k - b.k).slice(0, 3);
    const from = this.#eye();
    return l.find(({ m }) => this.arrows.free(from, { x: m.x, y: m.y + m.high, z: m.z }))?.m ?? null;
  }
  #eye() {
    const { x, y, z } = this.st;
    return { x, y: y + 1.45, z };
  }
  #bow(dt) {
    const { st, one, aims } = this,
      { shot } = this.arm;
    this.wait = Math.max(0, this.wait - dt);
    if (!shot || st.out || !this.arrows) {
      this.aims = null;
      this.soon = false;
      return this.ring?.remove();
    }
    if (this.soon && this.wait <= 0) {
      this.soon = false;
      this.#draw();
    }
    if (!aims) return this.ring?.remove();
    aims.t += dt;
    if (aims.shot === undefined) {
      // looking for somebody again costs something, following them does not
      if ((aims.look = (aims.look ?? 0) - dt) <= 0) {
        aims.look = 0.12;
        this.mark = this.#sight();
      } else if (this.mark)
        this.mark =
          this.people.marks(st, shot.far).find(q => q.id === this.mark.id && q.of === this.mark.of) ?? null;
      const m = this.mark,
        s = Math.hypot((m?.x ?? 0) - st.x, (m?.z ?? 0) - st.z);
      aims.yaw = m ? Math.atan2(st.x - m.x, st.z - m.z) : st.yaw;
      aims.pitch = m
        ? Math.atan2(m.y + m.high - st.y - 1.45, s)
        : Math.max(-0.9, Math.min(1.1, st.pitch + (st.first ? 0 : 0.1)));
      this.#ringed(m);
      if ((aims.go || aims.t > 6) && aims.t >= shot.draw) {
        const pull = Math.min(1, aims.t / shot.full),
          a = this.arm;
        aims.shot = 0;
        aims.pull = pull;
        this.arrows.shoot(this.#eye(), aims, m, {
          speed: shot.speed * (0.6 + 0.4 * pull),
          hurt: (a.hit + a.more * Math.random()) * (0.35 + 0.65 * pull),
          bolt: shot.bolt,
          // far off, or hardly drawn, not every one goes where it should
          sure: Math.random() < 1.15 - (m ? Math.hypot(m.x - st.x, m.z - st.z) : 0) / 90 - 0.35 * (1 - pull),
        });
        this.wait = shot.wait;
        this.sound.twang?.();
        shake(0.35, 60);
        this.ring?.remove();
      }
    } else if ((aims.shot += dt) > 0.22) this.aims = null;
  }
  // A ring round whoever is aimed at, or where the arrow would go.
  #ringed(m) {
    const { eye, cam, size } = this.stage,
      { st, aims } = this,
      far = 30,
      p = m
        ? { x: m.x, y: m.y + m.high, z: m.z }
        : {
            x: st.x - Math.sin(aims.yaw) * Math.cos(aims.pitch) * far,
            y: st.y + 1.45 + Math.sin(aims.pitch) * far,
            z: st.z - Math.cos(aims.yaw) * Math.cos(aims.pitch) * far,
          },
      v = this.v
        .set(p.x - eye.x, p.y - eye.y, p.z - eye.z)
        .applyMatrix4(cam.matrixWorldInverse)
        .applyMatrix4(cam.projectionMatrix),
      r = (this.ring ??= Object.assign(document.createElement('div'), { id: 'aim' }));
    if (v.z > 1) return r.remove();
    if (!r.isConnected) document.getElementById('view').after(r);
    r.className = m ? (m.foe || m.prey ? 'on' : 'on calm') : '';
    r.style.transform = `translate(${((v.x * 0.5 + 0.5) * size.w).toFixed(1)}px,${((0.5 - v.y * 0.5) * size.h).toFixed(1)}px) scale(${(1.5 - 0.7 * Math.min(1, aims.t / this.arm.shot.full)).toFixed(2)})`;
  }
  // An arrow has reached somebody: the same as a blow, from afar.
  #arrived(mark, yaw, hurt) {
    const r = this.people.struck(this.st, yaw, 1e3, hurt, mark);
    if (r) this.#lands(r);
    return !!r;
  }

  // ---- warding off
  // Whether a guard is held up: a shield, or else what is in the hand. In its first moment it turns a blow aside, and whoever struck loses their footing.
  guard(on) {
    if (on && this.arm.shot) return;
    if (on && !this.guards) this.since = 0;
    this.guards = on;
  }
  get warding() {
    return !!this.guards && !this.arm.shot && !this.st.out && this.t >= this.time;
  }
  // How much of a blow from there gets through.
  #ward(o) {
    const { st, one } = this;
    if (
      !this.warding ||
      Math.abs(wrap(Math.atan2(st.x - o.x, st.z - o.z) - (st.first ? st.yaw : one.yaw))) > 1.25
    )
      return 1;
    if (this.since < PARRY) {
      this.people.stagger?.(o);
      return 0;
    }
    return this.shielded ? SHIELD : this.arm.ward;
  }
  #hurt(o, n) {
    const { st } = this;
    if (st.out || this.gone) return;
    if (Math.hypot(o.x - st.x, o.z - st.z) > 2.5) return;
    const through = this.#ward(o);
    if (through < 1) {
      const d = Math.hypot(o.x - st.x, o.z - st.z) || 1,
        dx = (o.x - st.x) / d,
        dz = (o.z - st.z) / d;
      this.#ring(st.x, st.z, this.shielded || st.sword ? 0.8 : 0.2);
      this.burst?.at(st.x + dx * 0.5, st.y + 1.2, st.z + dz * 0.5, dx, dz, !!st.sword || this.shielded);
      shake(0.4, 80);
      this.jolt = 1;
      if (!through) return;
      n *= through;
    }
    st.hp -=
      n *
      (st.wear & 32 ? 0.5 : 1) *
      (st.wear & 16 ? 0.75 : 1) *
      ((st.wear && st.coat?.soft) || 1) *
      (st.soft ?? 1);
    this.sore = Math.max(this.sore, through);
    if (through === 1) shake(0.7, 160);
    if (this.t > this.time && through === 1) this.one.play('hit-chest', { arms: true });
    this.#ring(st.x, st.z, st.wear ? 0.9 : 0.4);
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
    this.sore = 0;
    this.people.fray.clear();
  }
  update(dt) {
    const { st, one, arm } = this;
    this.t += dt;
    one.swing = this.t < this.time ? this.t / this.time : 0;
    this.#bow(dt);
    this.#stance(dt);
    this.feel(dt, this.people.hunted);
    this.#face();
    this.burst?.update(dt);
    this.arrows?.update(dt);
    if (!this.hit && this.t > this.lands) {
      this.hit = true;
      const { spot, mark } = this,
        yaw = spot ? Math.atan2(st.x - spot.x, st.z - spot.z) : st.first ? st.yaw : this.way,
        hurt = (arm.hit + arm.more * Math.random()) * this.more * ((st.sword === 1 && st.blade?.hit) || 1),
        behind = mark?.yaw !== undefined && Math.abs(wrap(mark.yaw - yaw)) < 1,
        r = this.people.struck(st, yaw, arm.reach, hurt * (behind ? (arm.back ?? 1) : 1), mark, arm.blunt);
      if (r) this.#lands(r);
      else this.onAir?.(yaw, arm, this.more);
      // a wide one also catches whoever else means harm and stands in its way
      if (this.wide)
        for (const m of this.people.marks?.(st, arm.reach) ?? []) {
          const to = Math.atan2(st.x - m.x, st.z - m.z);
          if (!m.foe || m.id === mark?.id || Math.abs(wrap(to - yaw)) > 1.2) continue;
          if (Math.hypot(m.x - st.x, m.z - st.z) > arm.reach) continue;
          const also = this.people.struck(st, to, arm.reach, hurt * 0.7, m, arm.blunt);
          if (also) this.#lands(also);
        }
    }
    if (this.again && this.t >= this.time) this.strike(this.again.at);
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
      one.caught = 0.07;
      shake(0.45);
    }
    if (r.who) {
      this.#ring(o.x, o.z, hard ? 1 : st.sword && near ? 0.2 : 0);
      if (!hard) this.sound.thud?.(near ? 0.45 : 0.25);
    }
    this.burst?.at(o.x - dx * 0.25, (o.y ?? st.y) + (r.who ? 1.25 : 0.7), o.z - dz * 0.25, dx, dz, !!hard);
    if (r.dead) this.onKill?.(r);
  }
  // Tells the figure how to stand and what its arms are busy with.
  #stance(dt) {
    const { st, one, arm, aims } = this,
      { shot } = arm,
      ease = k => 1 - Math.exp(-dt * k),
      wards = this.warding;
    this.since = (this.since ?? 0) + dt;
    this.up += ((aims ? 1 : 0) - this.up) * ease(aims ? 16 : 7);
    this.shut = (this.shut ?? 0) + ((wards ? 1 : 0) - (this.shut ?? 0)) * ease(wards ? 26 : 12);
    this.jolt = (this.jolt ?? 0) * (1 - ease(9));
    this.pull = aims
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
    one.held = st.sword === AXE;
    one.wary = this.people.hunted > 0 || wards;
    one.armed = !!st.sword;
    one.stance = arm.wary;
    one.slow = wards || aims;
    Object.assign((one.grip ??= {}), {
      guard: this.shut * (1 - 0.35 * this.jolt),
      shield: this.shielded,
      both: arm.both,
      shot: shot ? (shot.bolt ? 'crossbow' : 'bow') : null,
      up: this.up,
      draw: this.pull,
      pitch: this.pitch ?? 0,
    });
  }
  // While a blow is on its way the body turns to whoever it is meant for and steps up to them; between blows it keeps facing whoever means harm. gait.js does the turning.
  #face() {
    const { st, one, people } = this,
      { reach } = this.arm;
    one.aim = one.minds = null;
    if (!people.marks || st.out) return;
    if (this.aims) {
      one.aim = { yaw: this.aims.yaw, go: 0 };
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
      if (this.t < this.lands + 0.12)
        one.aim = {
          yaw: s ? Math.atan2(st.x - s.x, st.z - s.z) : this.way,
          go: this.mark && left > 0 && gap > 0.1 ? Math.min(7, gap / Math.max(0.06, left)) : 0,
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
  // Getting over it, sooner when nobody is after you.
  feel(dt, hunted) {
    const { st } = this;
    this.sore = Math.max(0, this.sore - dt * 0.7);
    if (!st.out) st.hp = Math.min(1, st.hp + dt * (hunted ? 0.004 : 0.022));
    const red = Math.min(0.95, this.sore * 0.5 + Math.max(0, 0.75 - st.hp) * 0.9);
    if (Math.abs(red - (this.was ?? 0)) > 0.02) this.red.style.opacity = this.was = red;
  }
  // Where nobody can be struck, such as a room: the arm still swings, and nothing comes of it.
  idle(dt) {
    this.t += dt;
    this.hit = true;
    this.aims = null;
    this.ring?.remove();
    this.#stance(dt);
    this.one.aim = this.one.minds = null;
    if (this.again && this.t >= this.time) this.strike(this.again.at);
    this.carry(dt);
  }
  // Puts what is carried into the hands. By itself for places where nobody fights, such as a room.
  carry(dt) {
    const { st, one, mesh, flame, at, v } = this,
      { J } = one,
      right = J?.arms?.[1],
      left = J?.arms?.[0],
      { shot } = this.arm,
      seen = !!(st.sword && right && one.mesh.visible),
      form = shape(st.sword);
    mesh.visible = seen;
    if (form && form !== mesh.geometry) {
      mesh.geometry = form;
      mesh.scale.setScalar(st.sword === AXE ? 1.18 : 1);
    }
    this.#board(J, left);
    this.#pack(J);
    this.string.visible = seen && !!shot;
    if (st.sword !== AXE || !right) flame.out();
    if (!seen) {
      if (st.sword === AXE && st.first && right) {
        const s = Math.sin(st.yaw),
          c = Math.cos(st.yaw);
        flame.hidden = true;
        flame.burn(st.x - s * 0.5 + c * 0.35, st.y + 1.35, st.z - c * 0.5 - s * 0.35, dt);
      } else flame.out();
      this.arrows?.nock(null);
      return;
    }
    if (shot) return this.#hang(J, left, right);
    this.arrows?.nock(null);
    const [, , h, , fa] = right,
      { F, R } = J,
      k = this.t < this.time ? 1 : 0,
      H = J.hand,
      guard = this.shielded ? 0 : (one.grip?.guard ?? 0);
    Object.assign(at, { x: h[0] + fa[0] * 0.05, y: h[1] + fa[1] * 0.05, z: h[2] + fa[2] * 0.05 });
    if (st.sword !== AXE) {
      const pole = st.sword === SPEAR,
        // at rest: a blade hangs forward and down, a spear stands beside its owner, and lies level when they run
        w = H?.w > 0 ? 1 - H.w : 1,
        run = one.fast * one.go,
        low = pole ? (one.wary ? 0.35 : 0.98 - 0.86 * run) : -0.35,
        on = pole ? (one.wary ? 0.94 : 0.12 + 0.88 * run) : 1;
      if (H) v.set(F[0] * on * w, low * w, F[2] * on * w);
      else
        v.set(
          fa[0] * 0.6 * k + F[0] * (1 - 0.4 * k),
          fa[1] * k * 0.6 - 0.35 * (1 - k) + 0.25 * k,
          fa[2] * 0.6 * k + F[2] * (1 - 0.4 * k),
        );
      if (H?.w > 0) v.addScaledVector(this.a.set(...H.along), H.w);
      // held across in front of its owner
      if (guard > 0.01)
        v.normalize().lerp(this.a.set(-R[0] * 0.75 + F[0] * 0.2, 0.62, -R[2] * 0.75 + F[2] * 0.2), guard);
      mesh.quaternion.setFromUnitVectors(this.y, v.normalize());
      return;
    }
    // the axe is held up and out to the side, like a torch, with its edge turned outwards, and comes down edge first
    const up = (this.high =
        (this.high ?? 1) + ((k ? 0 : 1) - (this.high ?? 1)) * (1 - Math.exp(-dt * (k ? 30 : 9)))),
      w = 1 - up,
      g = H?.w > 0 ? H.along : fa;
    v.set(
      g[0] * w + (F[0] * 0.42 + R[0] * 0.34) * up,
      g[1] * w + 0.86 * up + (H ? 0 : 0.25 * w),
      g[2] * w + (F[2] * 0.42 + R[2] * 0.34) * up,
    ).normalize();
    if (guard > 0.01)
      v.lerp(this.a.set(-R[0] * 0.6 + F[0] * 0.35, 0.72, -R[2] * 0.6 + F[2] * 0.35), guard).normalize();
    const { X, Z } = this;
    if (H?.w > 0) X.set(...H.edge);
    else X.crossVectors(v, Z.set(R[0], R[1], R[2])).normalize();
    Z.set(R[0], R[1], R[2]);
    X.multiplyScalar(1 - 0.85 * up).addScaledVector(Z, 0.85 * up);
    this.#turn(mesh, v, X);
    flame.hidden = false;
    flame.burn(
      at.x + v.x * 0.72 + X.x * 0.12,
      at.y + v.y * 0.72 + X.y * 0.12,
      at.z + v.z * 0.72 + X.z * 0.12,
      dt,
      1,
      1 + w * 0.8,
    );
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
      back = this.arm.both && !st.pack, // where a pack already is, the shield stays on the arm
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
  // A bow or crossbow, its string, and what lies on it.
  #hang(J, left, right) {
    const { st, one, mesh, string, at, v, X, Z, a } = this,
      { F, R } = J,
      { shot } = this.arm,
      { up, draw } = one.grip ?? { up: 0, draw: 0 },
      aim = J.aim ?? F,
      hand = shot.bolt ? right : left,
      [, , h, , fa] = hand;
    Object.assign(at, { x: h[0] + fa[0] * 0.05, y: h[1] + fa[1] * 0.05, z: h[2] + fa[2] * 0.05 });
    if (shot.bolt) {
      // its point along the aim, or down in front of its owner
      v.set(F[0] * 0.75, -0.5, F[2] * 0.75)
        .lerp(a.set(...aim), up)
        .normalize();
      this.#turn(mesh, v, X.set(...R));
    } else {
      // upright and turned to the aim, or hanging by the side
      v.set(F[0] * 0.8, 0.5, F[2] * 0.8)
        .lerp(a.set(0, 1, 0), up)
        .normalize();
      Z.set(F[0] * 0.5, -0.8, F[2] * 0.5)
        .multiplyScalar(-1)
        .lerp(a.set(-aim[0], -aim[1], -aim[2]), up);
      Z.addScaledVector(v, -Z.dot(v)).normalize();
      X.crossVectors(v, Z);
      mesh.quaternion.setFromRotationMatrix(this.M.makeBasis(X, v, Z));
    }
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

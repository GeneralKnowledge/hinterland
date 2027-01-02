// Animals on four legs that mind their own business: deer in families that graze, look up when one of them barks, and are gone; wolves that hunt
// them after dark, and keep level with a walker and never come closer, unless a game lets them (`hunt`). How they look is in bodies.js, how they
// keep together and take fright in kin.js.
import { within } from './paces.js';
import { hash } from './random.js';
import { among, fright, calm, TEMPER, wrap } from './kin.js';
import { Bodies } from './bodies.js';
import { fresh, run, best, tired } from './breath.js';
import { relay } from './chase.js';
import { crosses, NET } from './drive.js';
import { hunt } from './pack.js';
import { habit, begin, bout, busy, drop, post, CLOSE, SOAKS } from './atease.js';

export const COATS = {
    deer: [
      [0x45301d, 0x8d7a5c, 0x7a6547, 0x110d0a],
      [0x5a3d22, 0x9c8560, 0x7a6547, 0x110d0a],
    ],
    wolf: [[0x3b3a38, 0x857d6e, 0xb8912c, 0x0b0a09]],
  },
  PACE = { deer: { walk: 0.9, run: 17 } },
  ROUGH = 15, // nearer than this to wild boar, and deer go
  PATIENT = 420; // seconds they wait for rain to end
export class Beasts {
  // land: { h(x, z), trunks(x, z, r): [{ x, z }], dark(): 0..1 how dark it is, home(i, j): whether a herd lives in that square of 420 m, or where: { x, z },
  //   season(): 0 spring to 3 winter, if a game has them; warm(), snow(): for breath.js; ground(x, z): for trail.js; fewer(i, j): how many of a herd have
  //   been killed, lost(i, j): one more is; rain(): 0..1, lee(): the yaw of whoever has the wind behind him; part(): the hour, 0 at sunrise: without it they do the same all day; shore(x, z, r, n): as shore.js gives it,
  //   where they can drink; they go there at dawn and at dusk }. trail: a Trail, for a game where deer that were put to flight can be followed. onCry(what, beast): 'deer' for the bark of one that has seen something, 'stag' in autumn.
  // hunt, for a game where wolves are to be feared and deer can be hunted: { fire(x, z): how far the nearest fire is, bite(b, n), brave: 0..1 how
  // quickly they dare, or a function of the pack that gives it: a pack for which it is less than nothing only watches for a while and goes its way, smell(): whether the walker carries meat }. Then struck() hits what is near, and `dead` holds what lies there, with `meat` on it.
  hunt = null;
  trail = null;
  dead = [];
  led = []; // deer that somebody else says where they go: lead(), drive(), and fell() or let()
  // nets hung across their way, [{ x, z, yaw, long }], and people other than the walker whom deer run from, [{ x, z, speed }]: both for drive.js
  nets = [];
  men = [];
  time = 0;
  count = 0;
  constructor(stage, homes, land, bodies = new Bodies(stage, homes.U, COATS, { h: land.h })) {
    this.stage = stage;
    this.land = land;
    this.herds = new Map();
    this.pack = null;
    this.packIn = 40;
    this.bodies = bodies;
  }
  #beast(kind, x, z, k) {
    return {
      id: ++this.count,
      kind,
      breath: fresh(kind, { stout: 0.88 + 0.26 * k }),
      x,
      z,
      y: this.land.h(x, z),
      yaw: k * 6.28,
      v: 0,
      step: k * 9,
      low: 0.5,
      size: 0.86 + 0.24 * k,
      head: +(kind === 'deer' && k > 0.8), // a stag
      goal: null,
      wait: 6 * k,
      seed: k,
      bank: 0,
    };
  }
  // A deer of a hunt that is told, and not found out: it is at (x, z), goes where drive() sends it, and lies where it is after fell(), with no meat on it for
  // whoever comes by, because it is somebody's already. let(): it is gone, or has been carried off.
  lead(x, z, yaw = 0) {
    const b = Object.assign(this.#beast('deer', x, z, 0.62), { yaw, head: 1, size: 1.04 });
    this.led.push(b);
    return b;
  }
  drive(b, dt, v, yaw, low = 0) {
    this.#move(b, Math.min(dt, 0.1), v, yaw, low);
  }
  fell(b) {
    this.let(b);
    this.dead.push(Object.assign(b, { fall: 0.01, gone: 0, v: 0, meat: 0, lie: 0 }));
  }
  let(b) {
    this.led = this.led.filter(o => o !== b);
    this.dead = this.dead.filter(o => o !== b);
  }
  // who: the walker { x, z }, and how fast it goes.
  update(dt, who, speed) {
    const { land, herds } = this,
      C = 420,
      ci = Math.floor(who.x / C),
      cj = Math.floor(who.z / C);
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.air = { warm: land.warm?.() ?? 0.5, snow: land.snow?.() ?? 0 };
    if (this.ci !== ci || this.cj !== cj) {
      this.ci = ci;
      this.cj = cj;
      for (let i = ci - 1; i <= ci + 1; i++)
        for (let j = cj - 1; j <= cj + 1; j++) {
          const k = i + ',' + j;
          if (herds.has(k)) continue;
          const l = land.home(i, j);
          if (!l) continue;
          const x = l.x ?? (i + 0.2 + 0.6 * hash(i, j, 921)) * C,
            z = l.z ?? (j + 0.2 + 0.6 * hash(i, j, 922)) * C;
          const list = this.#family(i, j, x, z),
            kept = land.kept?.(i, j); // those a game knows to be alive: a function of the beast
          // hinds that were killed are not there; whoever is left of a herd is
          for (let n = land.fewer?.(i, j) ?? 0; n > 0 && list.length; n--) {
            const [gone] = list.splice(
              Math.max(
                list.findLastIndex(b => !b.mum && !kept?.(b)),
                0,
              ),
              1,
            );
            for (const b of list) if (b.mum === gone) b.mum = b.hid = null;
          }
          for (const b of list) b.y = land.h(b.x, b.z);
          land.marked?.(i, j, list); // what a game remembers of some of them
          if (list.length) herds.set(k, { i, j, x, z, mood: 'graze', t: 0, list });
        }
      for (const [k, h] of herds) if (Math.abs(h.i - ci) > 2 || Math.abs(h.j - cj) > 2) herds.delete(k);
    }
    const out = [],
      hunters = this.pack?.prey ? this.pack.list.map(b => ({ x: b.x, z: b.z, speed: b.v })) : [];
    for (const h of herds.values()) {
      let near = 1e9;
      for (const b of h.list) near = Math.min(near, Math.hypot(b.x - who.x, b.z - who.z));
      h.near = near;
      if (near > (this.#hunted(h) ? 620 : 330)) continue;
      this.#graze(dt, h, [{ x: who.x, z: who.z, speed }, ...this.men, ...hunters]);
      if (near < 270) for (const b of h.list) if (Math.hypot(b.x - who.x, b.z - who.z) < 260) out.push(b);
    }
    this.#wolves(dt, who, out);
    for (const b of this.led) if (Math.hypot(b.x - who.x, b.z - who.z) < 260) out.push(b);
    for (const b of this.dead) {
      b.gone += dt;
      b.fall = Math.min(1, (b.fall ?? 0) + dt * 2.6);
      if (Math.hypot(b.x - who.x, b.z - who.z) < 260) out.push(b);
    }
    if (this.dead.length && (this.dead[0].gone > 900 || this.dead.length > 8)) this.dead.shift();
    this.bodies.draw(out);
    this.shown = out;
  }
  // Has it been made to run in the last minute or two? Then it is wary, runs farther, and leaves a trail that can be followed.
  #hunted(h) {
    return h.ran !== undefined && this.time - h.ran < 150;
  }
  // The one that cannot keep up leaves the others and tries to hide.
  #part(h, b) {
    h.list.splice(h.list.indexOf(b), 1);
    for (const c of h.list) if (c.mum === b) c.mum = null;
    b.mum = null;
    const o = { i: h.i, j: h.j, x: b.x, z: b.z, mood: 'flee', t: 5, ran: h.ran, alone: true, list: [b] };
    o.way = h.way + (b.seed < 0.5 ? 1 : -1) * (0.7 + 0.5 * b.seed);
    b.home = b.home ?? `${h.i},${h.j}`;
    this.herds.set('alone ' + b.id, o);
    this.onPart?.(b);
  }
  // Who lives there: an old hind that leads, her daughters and most years a calf with each; or stags by themselves. In autumn one stag is with them.
  #family(i, j, x, z) {
    const season = this.land.season?.() ?? 1,
      at = (q, r = 10) => [x + r * (hash(q, i, 924 + j) - 0.5), z + r * (hash(q, j, 925 + i) - 0.5)],
      one = (q, o) => Object.assign(this.#beast('deer', ...at(q), hash(q, i * 31 + j, 926)), { head: 0, nr: q, cell: i + ',' + j }, o), // prettier-ignore
      k = (q, s) => hash(q, i * 17 + j, s),
      // heavy antlers, and in autumn they hardly eat
      stag = q => one(q, { role: 'stag', head: 1, size: 1.02 + 0.12 * k(q, 927), breath: fresh('deer', { stout: season === 2 ? 0.78 : 0.94 }) }); // prettier-ignore
    if (hash(i, j, 928) < 0.24) return Array.from({ length: season === 2 ? 1 : 1 + Math.floor(3 * hash(i, j, 923)) }, (_, q) => stag(q)); // prettier-ignore
    const list = Array.from({ length: 3 + Math.floor(3 * hash(i, j, 923)) }, (_, q) =>
      one(q, {
        role: q ? 'hind' : 'lead',
        size: q ? 0.88 + 0.1 * k(q, 927) : 0.99,
        // about one in eight is old or not well
        breath: fresh('deer', { stout: q && k(q, 932) < 0.13 ? 0.66 : 0.88 + 0.26 * k(q, 933) }),
      }),
    );
    for (const mum of [...list])
      if (k(list.indexOf(mum), 929) < 0.6) {
        const q = 10 + list.length,
          c = one(q, {
            role: 'calf',
            mum,
            coat: 1,
            breath: fresh('calf', { stout: [0.6, 0.8, 0.95, 1][season] }),
            pied: season < 2 ? 0.3 : 0,
            size: [0.36, 0.48, 0.58, 0.66][season] + 0.04 * k(q, 927),
          });
        c.x = mum.x + 1.4;
        c.z = mum.z + 0.6;
        if (season === 0) c.hid = { x: x + 26 * (k(q, 930) - 0.5), z: z + 26 * (k(q, 931) - 0.5) }; // left lying in the fern while she feeds
        if (c.hid) Object.assign(c, c.hid);
        list.push(c);
      }
    if (season === 2) list.push(stag(9));
    return list;
  }
  #graze(dt, h, threats) {
    const { land } = this,
      { list } = h,
      // one that is worn out lets somebody come nearer, one that was chased looks out farther
      worn = tired(list[0]?.breath ?? { heat: 0, worn: 0, wind: 1 }),
      wary = this.#hunted(h),
      // one that has left the others lies flat under the ferns until it has its breath back, and lets people walk past
      hides = h.alone && h.mood !== 'flee' && worn > 0.12,
      T = hides
        ? { ...TEMPER.deer, sees: 8, flees: 7 - 3 * worn }
        : {
            ...TEMPER.deer,
            sees: TEMPER.deer.sees * (wary ? 1.3 : 1),
            // somebody who comes running is not waited for
            flees: TEMPER.deer.flees * (wary || threats[0].speed > 5 ? 1.7 : 1) * (1 - 0.72 * worn),
          },
      up = list.filter(b => !b.hid),
      lead = up[0];
    if (!lead) return;
    h.t -= dt;
    if (h.mood !== 'flee') {
      const first = fright(up, threats, T, dt);
      if (first && h.mood === 'graze') {
        h.mood = 'look';
        h.t = 1.4 + 2.2 * Math.random();
        if (list.length > 1) this.onCry?.('deer', first);
      }
      const near = Math.min(...up.map(b => b.close));
      if (up.some(b => b.fear > 1) || (h.mood === 'look' && h.t < 0 && near < 40)) {
        h.mood = 'flee';
        h.t = 7;
        const f = (up.find(b => b.fear > 1) ?? lead).from ?? threats[0];
        h.way = this.#away(lead, threats, f) + (Math.random() - 0.5) * 0.9;
        for (const b of up) b.late = b === lead ? 0 : 0.1 + 0.5 * Math.random();
        h.ran = this.time;
        this.onRun?.(h);
        for (const b of up) drop(b);
        this.#leave(h, 200);
      } else if (h.mood === 'look' && h.t < -5) {
        h.mood = 'graze';
        calm(up);
      }
    } else if (h.t < 0) {
      const near = Math.min(...threats.map(t => Math.hypot(t.x - lead.x, t.z - lead.z)));
      if (near > (wary ? 92 - 50 * worn : 95)) {
        // some way off they stop and look back
        h.mood = 'look';
        h.t = -1;
        h.x = lead.x;
        h.z = lead.z;
        calm(up);
        for (const b of up) b.goal = null;
      } else {
        const f = threats.reduce((a, t) => (Math.hypot(t.x - lead.x, t.z - lead.z) < Math.hypot(a.x - lead.x, a.z - lead.z) ? t : a)); // prettier-ignore
        h.way += wrap(this.#away(lead, threats, f) - h.way) * Math.min(1, dt * 0.8);
      }
    }
    let parts = null;
    const part = land.part?.();
    h.now = part === undefined ? 'graze' : bout(part, this.time, hash(h.i, h.j, 934));
    if (h.mood === 'graze') {
      this.#cover(h, dt, lead);
      this.#yields(h, up);
      if (!h.cover) this.#thirst(h, dt, up, part);
    }
    for (const b of list) {
      const K = PACE.deer;
      let how = null;
      let v = 0,
        to = b.yaw,
        low = 1,
        lie = 0;
      if (b.hid && b.fed && h.mood === 'graze' && !b.fear) {
        // she has come to it: it gets up, drinks, and lies down again where it was
        const m = b.mum;
        how = habit(b, dt, { way: 'deer', mood: 'young', mates: up, mum: m, tall: 0.98, walk: K.walk, home: { x: b.hid.x, z: b.hid.z, r: 3 } }); // prettier-ignore
        ({ v, yaw: to, low, lie } = how);
        if (b.doing !== 'seek' && b.doing !== 'suckle' && ((b.fed += dt) > 6 || m.doing !== 'nurse')) {
          to = Math.atan2(b.x - b.hid.x, b.z - b.hid.z);
          v = Math.hypot(b.x - b.hid.x, b.z - b.hid.z) > 0.6 ? K.walk : 0;
          low = 0.1;
          if (!v || m.fall) b.fed = m.calls = null;
        }
      } else if (b.hid) {
        // a very young one stays where it was left, flat on the ground, until somebody nearly treads on it
        b.fed = null;
        lie = 1;
        low = 0.9;
        if (threats.some(t => Math.hypot(t.x - b.x, t.z - b.z) < 2.6)) b.hid = null;
      } else if (hides && b.fear < 2) {
        lie = 1;
        low = 0.7;
      } else if (b.held > 0) {
        // in the net: it throws itself about, and that is what wears it out
        b.held -= dt;
        run(b.breath, dt, K.run, this.#how(b));
        to = b.yaw + 1.6 * Math.sin(this.time * 9 + b.seed * 6);
        low = 0.35 + 0.35 * Math.sin(this.time * 13 + b.seed * 9);
        b.late = 0;
      } else if (h.mood === 'flee' && (b.late = (b.late ?? 0) - dt) < 0) {
        const n = among(up, b, T),
          at = b.mum && !b.mum.fall ? b.mum : null;
        v = run(b.breath, dt, K.run * (0.88 + 0.16 * b.seed) * (b.mum ? 0.93 : 1), this.#how(b));
        let x = -Math.sin(h.way) * 6 + n.vx * 0.5 + n.x * 0.8,
          z = -Math.cos(h.way) * 6 + n.vz * 0.5 + n.z * 0.8;
        if (at) {
          x += (at.x - b.x) * 0.5;
          z += (at.z - b.z) * 0.5;
        } else if (b !== lead && !b.prey) {
          x += (lead.x - b.x) * 0.12;
          z += (lead.z - b.z) * 0.12;
        }
        to = Math.atan2(-x, -z);
        low = 0.3 * tired(b.breath);
        if (b.breath.down) {
          // it can no more: it stands with its head low, and turns to whoever comes
          const f = threats.reduce((a, t) => (Math.hypot(t.x - b.x, t.z - b.z) < Math.hypot(a.x - b.x, a.z - b.z) ? t : a)); // prettier-ignore
          v = 0;
          to = Math.atan2(b.x - f.x, b.z - f.z);
          low = 0.55;
        }
        if (list.length > 1 && b !== lead && tired(b.breath) > 0.6 && tired(lead.breath) < tired(b.breath) - 0.12) parts = b; // prettier-ignore
      } else if (b.fear) {
        // all heads up, and turned to where it comes from
        low = 0;
        const f = b.from ?? threats[0];
        to = b.yaw + Math.max(-1, Math.min(1, wrap(Math.atan2(b.x - f.x, b.z - f.z) - b.yaw))) * 0.3;
      } else {
        if (b === lead && !h.drink && Math.random() < dt / 90) {
          h.x += 50 * (Math.random() - 0.5);
          h.z += 50 * (Math.random() - 0.5);
        }
        const c = b.mum && !b.mum.fall ? b.mum : b === lead ? h : lead,
          n = among(up, b, T);
        if (h.drink) [v, to, low] = this.#drinks(h, b, up.indexOf(b), dt);
        else {
          how = habit(b, dt, {
            way: b.role === 'stag' ? 'stag' : 'deer',
            mood: b.mum && h.now === 'graze' ? 'young' : h.now,
            mates: up,
            trunk: b.head ? post(b, dt, land.trunks) : null,
            walk: K.walk,
            mum: b.mum && !b.mum.fall && (land.season?.() ?? 1) < 3 ? b.mum : null, // until the first winter
            tall: 0.98,
            home: h.cover ? { x: h.cover.x, z: h.cover.z, r: 2.4 } : { x: c.x, z: c.z, r: b.mum ? 4 : b === lead ? 12 : 11 }, // prettier-ignore
            wet: h.cover ? 1 : 0,
            lee: h.cover?.lee,
          });
          ({ v, yaw: to, low, lie } = how);
          if (h.cover && v > K.walk && Math.hypot(b.x - h.cover.x, b.z - h.cover.z) > 7) v *= 1.7; // at a trot
          const call = b.role !== 'stag' && !b.mum && this.#visits(b, list, dt);
          if (call) [v, to, low, lie] = call;
          // not into one another
          if (n.near < 1.3 && !how.lie && !CLOSE.has(b.doing))
            [v, to] = [Math.max(v, 0.5), Math.atan2(-n.x, -n.z)];
        }
        if (b.role === 'stag' && (this.land.season?.() ?? 1) === 2) {
          b.call = (b.call ?? 20 * Math.random()) - dt;
          if (b.call < 0) {
            b.call = 14 + 40 * Math.random();
            b.bells = 2.4;
            this.onCry?.('stag', b);
          }
          if ((b.bells = (b.bells ?? 0) - dt) > 0) {
            v = 0;
            low = -0.35; // the muzzle goes up when it roars
          }
        }
      }
      b.lie = (b.lie ?? 0) + (lie - (b.lie ?? 0)) * (1 - Math.exp(-dt * 3));
      if (b.lie > 0.3 && v < 3) v = 0; // up first
      if ((h.mood !== 'flee' || b.late > 0) && !(b.held > 0)) run(b.breath, dt, v, this.#how(b));
      const was = v > 3 && this.nets.length ? { x: b.x, z: b.z } : null;
      b.pressed = v > 3 ? this.#pressed(b, threats) : 0;
      if (was) to = this.#nets(b, to);
      this.#move(b, dt, v, to, low);
      b.look = (b.look ?? 0) + ((how?.look ?? 0) - (b.look ?? 0)) * (1 - Math.exp(-dt * 5));
      b.tip = (b.tip ?? 0) + ((how?.tip ?? 0) - (b.tip ?? 0)) * (1 - Math.exp(-dt * 6));
      b.hop = how?.hop ?? 0;
      if (how?.bank) b.bank = how.bank;
      if (!how && !h.drink) drop(b);
      if (was) this.#tangled(b, was);
      if ((wary || b.bleeds > 0.05) && !b.hid) this.trail?.step(b.id, b, this.time, { tired: tired(b.breath), hurt: b.bleeds ?? b.hurt ?? 0, from: b.wound, ground: land.ground?.(b.x, b.z) ?? 0 }); // prettier-ignore
    }
    if (parts) this.#part(h, parts);
  }
  // Heavy rain they sit out under the biggest tree there is close by. When it won't end they go on eating in it.
  #cover(h, dt, lead) {
    const { land } = this,
      hard = (land.rain?.() ?? 0) > SOAKS;
    h.rained = hard ? (h.rained ?? 0) + dt : 0;
    if (!hard || h.rained > PATIENT) return (h.cover = null);
    if (h.cover) return;
    if (h.drink) this.#leave(h, 300);
    let best = 0;
    for (const t of land.trunks(lead.x, lead.z, 90)) {
      const v = (t.girth ?? 0.3) * (1 - Math.hypot(t.x - lead.x, t.z - lead.z) / 110);
      if (v > best && !(land.wet?.(t.x, t.z) > 0)) [best, h.cover] = [v, t];
    }
    h.cover = {
      x: (h.cover ?? lead).x,
      z: (h.cover ?? lead).z,
      lee: land.lee?.() ?? lead.yaw,
      tree: best > 0,
    };
  }
  // A hind goes to the calf she has left lying in the fern, when her udder is full, and not by day only: it is a few minutes here, some hours in life.
  #visits(b, list, dt) {
    if (b.calls === undefined || b.calls === null) {
      if ((b.full = (b.full ?? 15 + 120 * Math.random()) - dt) > 0) return null;
      b.full = 140 + 160 * Math.random();
      b.calls = list.find(c => c.hid && c.mum === b && !c.fall) ?? null;
      if (!b.calls) return null;
    }
    const c = b.calls,
      d = Math.hypot(c.x - b.x, c.z - b.z);
    if (!c.hid || c.fall) return (b.calls = null);
    if (b.doing === 'nurse') return null;
    if (c.fed) return [0, b.yaw, 0.3, 0]; // she waits for it
    if (d > 1.7)
      return [PACE.deer.walk * Math.min(1.5, 0.6 + d / 8), Math.atan2(b.x - c.x, b.z - c.z), 0.25, 0];
    // there: it gets up
    begin(b, 'look', { long: 14 });
    c.fed = 0.01;
    c.empty = 0;
    return [0, b.yaw, 0.5, 0];
  }
  // At first light and at dusk they go down to the water one behind the other, stand side by side along it, and every now and then a head comes up.
  #thirst(h, dt, up, part) {
    const { land } = this;
    if (part === undefined || !land.shore) return;
    const f = part - Math.floor(part),
      due =
        f > 0.93 ||
        f < 0.05 ||
        (f > 0.55 + 0.045 * hash(h.i * 7 + Math.floor(this.land.day?.() ?? 0), h.j, 936) && f < 0.69); // not on the stroke of the hour
    // where it was is under water: a brook that has been dammed, or has risen
    if (h.pool?.at && land.wet?.(h.pool.at[0].x, h.pool.at[0].z) > 0.25) {
      if (h.drink) [h.x, h.z] = [h.drink.from.x, h.drink.from.z];
      h.pool = h.drink = null;
    }
    if (h.drink) {
      h.drink.t += dt;
      if (up.every(b => (b.drank ?? 0) > b.thirst) || h.drink.t > 420) this.#leave(h, 700);
      return;
    }
    if (!due || this.time < (h.sated ?? 0)) return;
    if (!h.pool || Math.hypot(h.pool.from.x - h.x, h.pool.from.z - h.z) > 90)
      h.pool = { from: { x: h.x, z: h.z }, at: land.shore(h.x, h.z, 260, up.length) };
    if (!h.pool.at) return void (h.sated = this.time + 60);
    h.drink = { t: 0, at: h.pool.at, from: { x: h.x, z: h.z } };
    for (const b of up) Object.assign(b, { drank: 0, thirst: 22 + 40 * Math.random() });
    // new here: they were on their way before anybody looked
    if (this.time - (h.since ??= this.time) < 1)
      up.forEach((b, i) => {
        const p = this.#stand(h, i),
          back = 0.6 + (hash(h.i, h.j, 935) < 0.5 ? 0 : 6 + 2.4 * i);
        b.x = p.x + Math.sin(p.yaw) * back;
        b.z = p.z + Math.cos(p.yaw) * back;
        b.y = land.h(b.x, b.z);
        b.yaw = p.yaw;
      });
  }
  #stand(h, i) {
    const { at } = h.drink,
      p = at[i % at.length],
      row = Math.floor(i / at.length) * 1.9; // no room at the edge: behind the others
    return row
      ? { x: p.x + Math.sin(p.yaw) * row, z: p.z + Math.cos(p.yaw) * row, yaw: p.yaw, water: p.water }
      : p;
  }
  // Wild boar come to where they are: they do not run from them, but they go away, thirsty or not, and come back when the others have gone.
  #yields(h, up) {
    if (this.time < (h.asks ?? 0)) return;
    h.asks = this.time + 1;
    let near = ROUGH,
      by = null;
    for (const r of this.land.rough?.() ?? [])
      for (const b of up) {
        const d = Math.hypot(b.x - r.x, b.z - r.z);
        if (d < near) [near, by] = [d, r];
      }
    if (!by) return;
    this.#leave(h, 45);
    const [lead] = up,
      a = Math.atan2(lead.x - by.x, lead.z - by.z);
    // away from them, on dry ground
    for (const t of [0, 0.7, -0.7, 1.4, -1.4]) {
      const x = by.x + Math.sin(a + t) * 34,
        z = by.z + Math.cos(a + t) * 34;
      if (this.land.wet?.(x, z) > 0) continue;
      [h.x, h.z] = [x, z];
      break;
    }
    h.sated = Math.max(h.sated ?? 0, this.time + 45);
    h.yielded = this.time;
    for (const b of up) {
      b.goal = null;
      drop(b);
    }
  }
  #leave(h, dry) {
    if (!h.drink) return;
    // back to where they came from, or a little nearer
    const { from, at } = h.drink,
      d = Math.hypot(from.x - at[0].x, from.z - at[0].z) || 1,
      k = Math.min(1, 45 / d);
    h.x = at[0].x + (from.x - at[0].x) * k;
    h.z = at[0].z + (from.z - at[0].z) * k;
    h.drink = null;
    h.sated = this.time + dry;
  }
  // What one of them does about it: [how fast, which way, head down].
  #drinks(h, b, i, dt) {
    const p = this.#stand(h, i),
      d = Math.hypot(b.x - p.x, b.z - p.z),
      before = i && h.list.filter(o => !o.hid)[i - 1];
    if (d > 9 && before && Math.hypot(before.x - p.x, before.z - p.z) > 7) {
      // one behind the other, as long as there is some way to go
      const e = Math.hypot(b.x - before.x, b.z - before.z);
      busy(b, 'walk', dt);
      return [
        e > 2.6 ? Math.min(2.2, 0.75 + (e - 2.6) * 0.4) : 0,
        Math.atan2(b.x - before.x, b.z - before.z),
        0.25,
      ];
    }
    if (d > (b.there ? 0.8 : 0.3)) {
      b.there = false;
      busy(b, 'walk', dt);
      return [Math.min(1.15, 0.25 + d * 0.6), Math.atan2(b.x - p.x, b.z - p.z), 0.2];
    }
    b.there = true;
    b.sip = (b.sip ?? 2 * Math.random()) - dt;
    if (b.sip < 0) {
      b.sips = !b.sips;
      b.sip = b.sips ? 5 + 9 * Math.random() : 1.5 + 4 * Math.random() ** 2;
    }
    if (b.sips) b.drank = (b.drank ?? 0) + dt;
    b.water = p.water; // where the lips go
    busy(b, b.sips ? 'drink' : 'look', dt);
    return [0, p.yaw, b.sips ? 1 : 0];
  }
  // Which way it goes from the one it is most afraid of; from a whole line of people, away from the line.
  #away(b, threats, f) {
    let x = 0,
      z = 0,
      n = 0;
    for (const t of threats) {
      const d = Math.max(4, Math.hypot(t.x - b.x, t.z - b.z));
      if (d > 90) continue;
      x += (t.x - b.x) / d ** 1.5;
      z += (t.z - b.z) / d ** 1.5;
      n++;
    }
    return n > 1 ? Math.atan2(x, z) : Math.atan2(f.x - b.x, f.z - b.z);
  }
  // Somebody is on its heels, or there are people on every side but one: then it does not look where it is going. 0..2
  #pressed(b, threats) {
    let n = 0,
      near = 0;
    for (const t of threats) {
      const d = Math.hypot(t.x - b.x, t.z - b.z);
      if (d < 6) return 2;
      if (d < 11) near = 1;
      n += d < 90;
    }
    return near || +(n > 2);
  }
  // One that is not pressed sees a net in time and goes round it, or at a full gallop two out of five do.
  #nets(b, to) {
    if (b.pressed || (b.v > 6 && b.seed < 0.6)) return to;
    const on = { x: b.x - Math.sin(to) * NET.sees, z: b.z - Math.cos(to) * NET.sees };
    return this.nets.some(q => crosses(q, b, on)) ? to + (b.seed < 0.5 ? 1.2 : -1.2) : to;
  }
  #tangled(b, was) {
    if (this.time < (b.free ?? 0)) return;
    const net = this.nets.find(q => crosses(q, was, b));
    // when two hang in it, it is down, and the others go over them
    if (!net || (net.full > this.time && ++net.in > NET.most)) return;
    if (!(net.full > this.time)) net.in = 1;
    net.full = this.time + 30;
    b.held = NET.holds * (0.5 + 0.6 * b.seed) * (b.role === 'stag' ? 0.6 : b.mum ? 1.4 : 1);
    b.free = this.time + b.held + 4; // whoever has torn loose is not caught by the same net again
    b.v = 0;
    this.onHeld?.(b);
  }
  // What it does at a steep place: goes along it, or over it if it is pressed and it is a drop. Up a wall nobody goes. Comes back with the way it
  // goes instead of `to`, or null.
  #steep(b, to) {
    const { h } = this.land,
      on = Math.max(3, b.v * 0.6),
      y = h(b.x, b.z),
      rise = a => h(b.x - Math.sin(a) * on, b.z - Math.cos(a) * on) - y;
    const e = rise(to) / on;
    if (Math.abs(e) < 0.85) return null;
    let turn = null;
    for (const a of [0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4])
      if (Math.abs(rise(to + a)) / on < 0.85 && (turn === null || Math.abs(a) < Math.abs(turn))) turn = a;
    if (e < 0 && b.pressed && (turn === null || b.seed > 0.85 || b.pressed === 2)) return to;
    return to + (turn ?? 2.8);
  }
  // Over the edge, and how it came down. b.fell: how far, all in all.
  #falls(b, dt) {
    const h = this.land.h(b.x, b.z);
    b.drop += 9.8 * dt;
    b.y -= b.drop * dt;
    if (b.y > h) return;
    // from what height it would have come down as hard; running down a slope is no fall
    b.fell += (b.drop * b.drop) / 19.6;
    b.y = h;
    b.drop = 0;
    b.landed = this.time;
    if (b.kind !== 'deer' || b.fall) return;
    if (b.fell > 5.5) this.kill(b);
    else if (b.fell > 2.6) {
      // it gets up, but one leg does not
      b.broken = true;
      b.hurt = Math.max(b.hurt ?? 0, 0.8);
    }
  }
  #how(b) {
    const { air, land } = this;
    return {
      warm: air.warm,
      snow: air.snow,
      hurt: Math.min(1, (b.hurt ?? 0) + (b.lame ? 0.45 : 0)),
      wet: land.ground?.(b.x, b.z) === 'water',
    };
  }
  // Three to five of them, after dark, some way off to one side. They stop when one stops, and look.
  #wolves(dt, who, out) {
    const dark = this.land.dark();
    if (!this.pack) {
      if (dark > 0.7 && (this.packIn -= dt) < 0) {
        const a = Math.random() * 6.283;
        this.pack = {
          side: Math.random() < 0.5 ? 1 : -1,
          list: Array.from({ length: 3 + Math.floor(3 * Math.random()) }, (_, i) =>
            this.#beast(
              'wolf',
              who.x + Math.sin(a) * (85 + 5 * i),
              who.z + Math.cos(a) * (85 + 5 * i),
              Math.random(),
            ),
          ),
        };
      }
      return;
    }
    if (this.#chase(dt, who, out, dark)) return;
    if (this.hunt && this.#stalk(dt, who, out, dark)) return;
    const { pack } = this;
    // Most want nothing to do with people: they look for a minute or three, and then there is something else in the wood.
    pack.watch = (pack.watch ?? 60 + 120 * Math.random()) - dt;
    const shy = pack.watch < 0 && this.hunt && this.#dares() < 0;
    let gone = true;
    pack.list.forEach((b, i) => {
      const dx = b.x - who.x,
        dz = b.z - who.z,
        d = Math.hypot(dx, dz) || 1,
        a = Math.atan2(dx, dz),
        want = dark > 0.5 && !shy ? 36 + 9 * i : 400,
        face = Math.atan2(dx, dz);
      let v = 0,
        to = face;
      if (d < want - 7) {
        to = face + Math.PI + 0.4;
        v = d < want - 16 ? 6.5 : 2.2;
      } else if (d > want + 9) {
        to = face;
        v = d > want + 25 ? 5.5 : 1.8;
      } else if ((b.wait -= dt) < 0) {
        b.wait = 5 + 9 * Math.random();
        b.stroll = Math.random() < 0.35;
      }
      if (!v && b.stroll) {
        to = a + this.pack.side * 1.57;
        v = 1.3;
      }
      if (v) {
        this.#straight(b);
        this.#move(b, dt, v, to, 0.35);
      } else this.#idles(b, dt, pack.list, 'graze');
      if (d < 260) gone = false;
      out.push(b);
    });
    if (gone) {
      this.pack = null;
      this.packIn = (shy ? 300 : 120) + 200 * Math.random();
    }
  }
  // Nothing to do just now: they sniff about, scratch, sit, play, and look over at whoever is there.
  #idles(b, dt, mates, mood) {
    const { v, yaw, low, lie, look, tip, hop, bank } = habit(b, dt, { way: 'wolf', mood, mates, walk: 0.9 }),
      ease = k => 1 - Math.exp(-dt * k);
    this.#move(b, dt, b.lie > 0.3 ? 0 : v, yaw, low);
    b.lie = (b.lie ?? 0) + (lie - (b.lie ?? 0)) * ease(2);
    b.look = (b.look ?? 0) + (look - (b.look ?? 0)) * ease(5);
    b.tip = (b.tip ?? 0) + (tip - (b.tip ?? 0)) * ease(5);
    b.hop = hop;
    if (bank) b.bank = bank;
  }
  // Whoever runs or hunts has nothing else in mind.
  #straight(b) {
    if (b.doing) Object.assign(b, { lie: 0, look: 0, tip: 0, hop: 0 });
    drop(b);
  }
  #dares() {
    const { brave = 0.02 } = this.hunt;
    return typeof brave === 'function' ? brave(this.pack) : brave;
  }
  // The pack as one (pack.js): some behind whoever it is after, some ahead, and one or two going in. What they mean to do is kept apart in `mind`; the
  // legs follow as well as they can. Comes back with those whose leap has just arrived. prey: { x, z, vx, vz }.
  #together(dt, prey, out, how) {
    const { list } = this.pack,
      minds = list.map(b => Object.assign((b.mind ??= { b }), { x: b.x, z: b.z, yaw: b.yaw })),
      was = minds.map(m => m.rush),
      bites = hunt(minds, prey, dt, how);
    minds.forEach((m, i) => {
      this.#straight(m.b);
      const { b } = m,
        dx = m.x - b.x,
        dz = m.z - b.z,
        still = Math.hypot(dx, dz) < 0.2 * dt;
      if (b.off > 0) b.off -= dt;
      if (m.rush && !was[i]) how.go?.(b);
      this.#move(b, dt, still ? 0 : how.tires ? run(b.breath, dt, m.v * (b.off > 0 ? 0.6 : 1), this.air) : m.v * (b.off > 0 ? 0.6 : 1), still ? Math.atan2(b.x - prey.x, b.z - prey.z) : Math.atan2(-dx, -dz), m.wind > 0 ? -0.1 : 0.35); // prettier-ignore
      out.push(b);
    });
    return bites.map(m => m.b);
  }
  // Still some way behind it: chase.js says who runs in front and who cuts the corner.
  #relay(dt, b, out) {
    const { list } = this.pack;
    list.forEach(w => this.#straight(w));
    relay(list, b, this.pack).forEach(({ x, z, v }, i) => {
      const w = list[i];
      this.#move(w, dt, run(w.breath, dt, v, this.air), Math.atan2(w.x - x, w.z - z), 0.3);
      out.push(w);
    });
  }
  // Wolves go for deer rather than for people. They come up slowly and spread, then all run at once, after the one that is slowest: a calf, or one that
  // is old. After half a minute they give it up, and mostly they do. Afterwards they are fed, and mind nobody.
  #chase(dt, who, out, dark) {
    const { pack } = this,
      { list } = pack,
      c = list[0],
      far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    if (pack.run || (pack.dare ?? 0) > 0.3) return ((pack.prey = null), false);
    if (!pack.prey) {
      if (pack.fed || dark < 0.7 || (pack.look = (pack.look ?? 8) - dt) > 0) return false;
      pack.look = 12 + 20 * Math.random();
      let h = null;
      for (const q of this.herds.values())
        if (q.near < 300 && q.list.some(b => !b.hid) && far(q.list[0], c) < 210 && (!h || far(q.list[0], c) < far(h.list[0], c))) h = q; // prettier-ignore
      if (!h) return false;
      const up = h.list.filter(b => !b.hid),
        weak = b => b.size + 0.3 * b.seed;
      pack.prey = { h, b: up.reduce((a, b) => (weak(b) < weak(a) ? b : a)), t: 0, way: Math.random() * 6.28 };
      if (Math.random() < 0.3) pack.prey.b.lame = true;
    }
    const P = pack.prey,
      { b } = P;
    P.t += dt;
    if (b.fall) {
      // they lie round it and eat
      P.fed = (P.fed ?? 0) + dt;
      b.left = (b.left ?? b.meat) - dt * 0.025;
      b.meat = Math.min(b.meat, Math.max(0, Math.ceil(b.left)));
      if (P.fed > 90 || far(who, b) < 9) {
        pack.prey = null;
        pack.fed = true;
      }
    }
    let near = 1e9;
    for (const w of list) near = Math.min(near, far(w, b));
    const rush = P.rush !== undefined || P.h.mood === 'flee' || near < 20;
    if (rush && !b.fall) P.rush = (P.rush ?? 0) + dt;
    b.prey = true;
    // They go on for as long as it is getting slower and they are not. A sound one is given up after half a minute; one that is failing they follow for longer.
    const worn = tired(b.breath),
      poor = b.lame || b.hurt || b.breath.stout < 0.75,
      fit = list.reduce((a, w) => Math.max(a, best(w.breath)), 0);
    if (
      ((P.rush > 26 && (near > (poor ? 90 : 40) || (near > 14 && worn < 0.4 && !poor) || fit < 5)) ||
        P.rush > (poor ? 110 : 70) ||
        P.t > 150) &&
      !b.fall
    ) {
      b.prey = false;
      pack.prey = null;
      pack.look = 60 + 60 * Math.random();
      return false;
    }
    if (rush && !b.fall && near > 9) this.#relay(dt, b, out);
    else if (rush && !b.fall) {
      const prey = { x: b.x, z: b.z, vx: -Math.sin(b.yaw) * b.v, vz: -Math.cos(b.yaw) * b.v };
      for (const w of this.#together(dt, prey, out, { run: 15.5, tires: true }))
        // a stag is not taken from in front
        if (!b.fall && !(w.off > 0) && Math.random() < (b.role === 'stag' ? 0.03 : b.lame ? 0.16 : b.mum ? 0.12 : 0.06) + 0.2 * worn) this.kill(b); // prettier-ignore
    } else
      list.forEach((w, i) => {
        const a = P.way + (i / list.length) * 6.2832,
          d = far(w, b),
          ahead = Math.min(1.2, d / 14), // where it will be, not where it is
          r = b.fall ? 1.3 : 17,
          x = b.x - Math.sin(b.yaw) * b.v * ahead + Math.sin(a) * r,
          z = b.z - Math.cos(b.yaw) * b.v * ahead + Math.cos(a) * r,
          g = Math.hypot(w.x - x, w.z - z),
          n = among(list, w, { room: 1.4, hold: 99 });
        let v = b.fall ? (g > 0.6 ? 2.5 : 0) : g > 3 ? (d > 60 ? 4.5 : 1.9) : 0;
        if (w.off > 0) {
          w.off -= dt;
          v *= 0.6;
        }
        if (b.fall && !v) {
          // they eat, and look up; one after the other has had enough, and lies down with it still in sight
          if (P.fed > 25 + 50 * w.seed) this.#idles(w, dt, list, 'rest');
          else {
            const t = busy(w, 'eat', dt) + w.seed * 20,
              up = Math.sin(t * 0.9) > 0.86;
            this.#move(w, dt, 0, Math.atan2(w.x - b.x, w.z - b.z), up ? 0.1 : 0.94 + 0.06 * Math.sin(t * 6));
            w.look = up ? 0.8 * Math.sin(t * 0.4) : 0.25 * Math.sin(t * 2.3);
          }
        } else {
          this.#straight(w);
          this.#move(w, dt, v, v ? Math.atan2(w.x - x - n.x, w.z - z - n.z) : Math.atan2(w.x - b.x, w.z - b.z), b.fall ? 0.4 : 0.7); // prettier-ignore
        }
        if (far(w, who) < 260) out.push(w);
      });
    if (list.every(w => far(w, who) > 330)) {
      b.prey = false;
      this.pack = null;
      this.packIn = 120 + 200 * Math.random();
    }
    return true;
  }
  // They come closer ring by ring, as long as nothing burns near by; then one at a time they run in, bite and turn away. Once half are dead the rest are gone.
  #stalk(dt, who, out, dark) {
    const { hunt, pack } = this,
      fire = hunt.fire(who.x, who.z),
      safe = fire < 13 || dark < 0.5 || hunt.off?.(),
      beaten = pack.lost > 0 && pack.list.length <= Math.max(1, pack.lost);
    pack.dare = Math.max(
      0,
      Math.min(
        1,
        (pack.dare ?? 0) +
          dt * (safe || pack.fed ? -0.12 : beaten ? -1 : this.#dares() * (hunt.smell?.() ? 2 : 1)),
      ),
    );
    this.near = 1e9;
    if (!pack.dare && !pack.run) {
      this.closing = false;
      return false;
    }
    this.closing = pack.dare > 0.25;
    if (beaten) pack.run = (pack.run ?? 0) + dt;
    const vx = (who.x - (pack.at?.x ?? who.x)) / dt,
      vz = (who.z - (pack.at?.z ?? who.z)) / dt,
      jump = Math.hypot(vx, vz) > 12; // carried off somewhere else, not run
    pack.at = { x: who.x, z: who.z };
    // Sure of themselves: all round, and in and out again. Four of them leave about as much time between two bites as one alone would.
    if (pack.dare > 0.75 && !beaten && !pack.run) {
      const prey = { x: who.x, z: who.z, vx: jump ? 0 : vx, vz: jump ? 0 : vz };
      for (const b of this.#together(dt, prey, out, {
        ring: 6.5,
        run: 8.6,
        most: 1,
        chance: () => 2.4 + 2.4 * Math.random(),
        go: b => this.onRush?.(b),
      }))
        // prettier-ignore
        if (!safe && !(b.off > 0)) hunt.bite(b, 0.11 + 0.06 * Math.random());
      for (const b of pack.list) this.near = Math.min(this.near, Math.hypot(b.x - who.x, b.z - who.z));
      return true;
    }
    const ring = 34 - 25 * Math.min(1, pack.dare * 1.3);
    let all = true;
    pack.list.forEach((b, i) => {
      const dx = b.x - who.x,
        dz = b.z - who.z,
        d = Math.hypot(dx, dz) || 1,
        face = Math.atan2(dx, dz);
      this.near = Math.min(this.near, d);
      let v = 0,
        to = face;
      if (beaten || pack.run) {
        to = face + Math.PI;
        v = 8;
      } else if (b.off > 0) {
        b.off -= dt;
        to = face + Math.PI - 0.7 * pack.side;
        v = 6;
      } else {
        const want = safe ? Math.max(32 - fire * 0.5, 24) + 4 * i : ring + 2.5 * i,
          e = d - want;
        to = face + pack.side * (1.57 - Math.max(-1, Math.min(1, e / 6)) * 1.3);
        v = Math.abs(e) > 14 ? 6 : 2.1;
      }
      this.#move(b, dt, v, to, v > 5 ? 0.3 : 0.45);
      if (d < 200) all = false;
      out.push(b);
    });
    if (all) {
      this.pack = null;
      this.packIn = 200 + 260 * Math.random();
      this.closing = false;
    }
    return true;
  }
  // What a blow could be meant for within r, as in people.js.
  marks(st, r) {
    if (!this.hunt) return [];
    return (this.shown ?? [])
      .filter(b => !b.fall && Math.hypot(b.x - st.x, b.z - st.z) < r)
      .map(b => ({
        of: this,
        id: b,
        x: b.x,
        y: b.y ?? this.land.h(b.x, b.z),
        z: b.z,
        high: b.kind === 'deer' ? 0.95 : 0.6,
        foe: b.kind === 'wolf',
        prey: b.kind === 'deer',
      }));
  }
  // A blow at whatever stands in front, or an arrow's worth of luck: returns the beast that was hit, or null.
  struck(st, yaw, reach, hurt, mark) {
    if (!this.hunt) return null;
    let who = null,
      best = reach + 0.5;
    for (const b of this.shown ?? []) {
      if (b.fall || (mark && mark.id !== b)) continue;
      const dx = b.x - st.x,
        dz = b.z - st.z,
        d = Math.hypot(dx, dz),
        a = Math.abs(wrap(Math.atan2(-dx, -dz) - yaw));
      if (d < best && (mark || a < 0.95 || d < 1)) {
        best = d;
        who = b;
      }
    }
    if (!who) return null;
    who.hp = (who.hp ?? (who.kind === 'wolf' ? 0.7 : 0.5)) - hurt;
    if (who.mind) Object.assign(who.mind, { rush: false, wind: 0, away: 1.2 });
    who.off = 1.8;
    if (who.hp > 0) {
      if (who.kind === 'deer') this.#bolts(who, st);
      return who;
    }
    this.kill(who);
    return who;
  }
  // One of them has been hit and is still on its legs: they are all off, and that one first.
  #bolts(b, st) {
    for (const h of this.herds.values()) {
      if (!h.list.includes(b)) continue;
      const up = h.list.filter(o => !o.hid);
      if (b.hid) b.hid = null;
      Object.assign(h, { mood: 'flee', t: 9, ran: this.time, way: Math.atan2(st.x - b.x, st.z - b.z) + (Math.random() - 0.5) * 1.2 }); // prettier-ignore
      for (const o of up) {
        o.late = o === b ? 0 : 0.15 + 0.5 * Math.random();
        drop(o);
      }
      this.onRun?.(h);
      this.#leave(h, 400);
    }
  }
  kill(b) {
    for (const h of this.herds.values()) {
      const i = h.list.indexOf(b);
      if (i >= 0) {
        h.list.splice(i, 1);
        h.mood = 'flee';
        h.t = 8;
        h.way ??= Math.random() * 6.283;
      }
    }
    const l = this.pack?.list,
      i = l?.indexOf(b) ?? -1;
    if (i >= 0) {
      l.splice(i, 1);
      this.pack.lost = (this.pack.lost ?? 0) + 1;
      if (!l.length) {
        this.pack = null;
        this.packIn = 400;
        this.closing = false;
      }
    }
    b.fall = 0.01;
    b.gone = 0;
    b.v = 0;
    b.meat = b.kind === 'deer' ? (b.mum ? 2 : 5) : 1;
    b.lie = 0;
    this.dead.push(b);
    if (b.kind === 'deer') this.onDead?.(b);
  }
  #move(b, dt, v, to, low) {
    const { land } = this;
    if (v > 0.1) {
      if ((b.see = (b.see ?? 0) - dt) < 0) {
        b.see = 0.15;
        let turn = 0;
        for (const t of land.trunks(
          b.x - Math.sin(b.yaw) * Math.max(3, b.v * 0.35),
          b.z - Math.cos(b.yaw) * Math.max(3, b.v * 0.35),
          v > 3 ? 4.5 : 1.8,
        )) {
          const a = wrap(Math.atan2(b.x - t.x, b.z - t.z) - b.yaw);
          if (Math.abs(a) < 1.3) turn -= Math.sign(a || 1) * (1.3 - Math.abs(a)) * 0.9;
        }
        b.turn = Math.max(-1.2, Math.min(1.2, turn));
      }
      if (v > 0.3 && (b.looks = (b.looks ?? 0) - dt) < 0) {
        b.looks = 0.12;
        b.along = this.#steep(b, to);
        // one that is only strolling there thinks better of it
        if (b.along !== null && v < 3) ((b.goal = null), (b.bent = b.along));
      }
      to = b.along ?? to + (b.turn ?? 0);
    }
    const off = wrap(to - b.yaw);
    b.yaw += off * (1 - Math.exp(-dt * (v > 3 ? 4 : 2)));
    b.bank += ((v > 3 ? -off * 0.25 : 0) - b.bank) * (1 - Math.exp(-dt * 4));
    b.v = within(b, b.v + (v - b.v) * (1 - Math.exp(-dt * (v > b.v ? 2.6 : 2))), dt);
    const x = b.x - Math.sin(b.yaw) * b.v * dt,
      z = b.z - Math.cos(b.yaw) * b.v * dt;
    // whoever only walks does not step off an edge
    if (b.v < 3 && !b.drop && land.h(b.x, b.z) - land.h(x, z) > 1.1 * b.v * dt + 0.04) {
      b.v = 0;
      b.goal = null;
      b.bent = b.yaw + 2.6; // and turns round
    } else {
      b.x = x;
      b.z = z;
    }
    const y = land.h(b.x, b.z);
    if (b.drop || b.y - y > 0.9) {
      if (!b.drop) {
        b.drop = 0.01;
        if (this.time - (b.landed ?? -9) > 2) b.fell = 0;
      }
      this.#falls(b, dt);
    } else b.y += (y - b.y) * (1 - Math.exp(-dt * 14));
    b.low += (low - b.low) * (1 - Math.exp(-dt * (low < b.low ? 5 : 1.6)));
    b.step += dt * (b.v < 3 ? b.v * 4.2 : 11 + b.v * 0.4);
  }
}

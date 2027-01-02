// People who fight one another with weapons in their hands, without a picture and without a world: the rules of brawl.js and the bodies of moves.js, and nothing
// else. For tests and for counting: each is { gear, wear, skill, health, frail }, and foe is the other one.
//
//   const D = new Duel([{ gear: GEAR.sword, skill: 0.8 }, { gear: GEAR.mace, wear: WEAR.plates, skill: 0.4 }], 7);
//   while (!D.over && D.t < 90) D.step();      D.men[0].f is their entry in People.fray, D.log what every blow met
import { Moves, Mover, PARTS } from '../moves.js';
import { Solid } from '../solid.js';
import { Brawl } from '../brawl.js';
import { Wounds } from '../wounds.js';
import { AtWork } from '../atwork.js';
import { Gore } from '../gore.js';
import { GEAR, WEAR } from '../crowd.js';
import { rng } from '../random.js';
import { flies, lays } from '../flight.js';
import { through } from '../brawl.js';

export const STEP = 1 / 30;
let moves;
export class Duel {
  constructor(men, seed = 1, { apart = 5, harm = true, keep } = {}) {
    moves ??= new Moves();
    this.luck = rng((seed * 0.6180339887) % 1);
    this.t = 0;
    this.log = [];
    this.pose = new Float32Array(PARTS * 8 * men.length);
    this.away = { x: 900, y: 0, z: 900, yaw: 0, out: false };
    this.darts = []; // thrown spears: in the air, in somebody (on) or in the ground
    const fray = new Map(),
      wounds = new Wounds(),
      world = {
        s: { hour: 12, folks: {} },
        def: () => ({}),
        kin: () => 'human',
        ...(harm && {
          harm: (p, n) => ((p.health = Math.max(0, p.health - n)), p.health <= 0 && (p.dead = true)),
        }),
      };
    this.people = {
      fray,
      wounds,
      gore: new Gore(),
      stage: {},
      pieces: { list: [], drop: () => ({}), sever() {}, take() {} },
      list: [],
      lying: [],
      solids: () => [],
      land: { up: () => 0, clear: () => true },
      crowd: {
        moves,
        solid: id => this.#solid(id),
        posed: id => this.men[id].mover.broken?.last ?? null,
        fix: () => null,
      },
      packs: () => new Map(),
      id: (w, p) => p.id,
      lie: (w, p, x, z, day, yaw) =>
        this.people.lying.push({ how: { p }, x, z, yaw, ends: this.men.find(m => m.p === p)?.f.ends }),
      onLoose: (o, from, to, { speed, hurt, kind }) =>
        this.darts.push({ ...from, kind, hurt, by: o.id, t: this.t, ...lays(from, to, speed, { kind }) }),
      stuck: { load: () => 0.5, sheds: (_, id) => this.darts.forEach(d => d.on?.id === id && d.on.board && (d.on = { lies: this.t })), loses() {} }, // prettier-ignore
      onMeet: (q, hit, how) => this.log.push({ t: this.t, on: q.id, part: hit.part, how }),
    };
    this.men = men.map((m, id) => {
      const a = (id / men.length) * 6.2831853,
        x = (Math.sin(a) * apart) / 2,
        z = (Math.cos(a) * apart) / 2,
        p = { id, folk: `${m.side ?? id}`, health: 1, bold: 0.5, ...m, kit: { gear: m.gear ?? -1, wear: m.wear ?? 0 } },
        o = { id, p, world, x, y: 0, z, yaw: a, tall: m.tall ?? 1, gear: p.kit.gear, wear: p.kit.wear, d: 3 },
        f = { mode: 'fight', world, p, x, z, y: 0, yaw: a, t: 0, end: 1e9, next: 0.6 + 0.5 * this.luck(), foe: m.foe ?? (id + 1) % men.length, reach: 99, keep, champion: m.champion, darts: m.darts }; // prettier-ignore
      fray.set(id, f);
      const mover = new Mover(id + 3),
        busy = new AtWork(id + 3); // their other hand, as crowd.js has it
      mover.second = (M, a, dt, out, at) => busy.second(M, a, dt, out, at, o, mover);
      return { o, f, p, mover, row: id };
    });
    this.people.list = this.men.map(m => m.o);
    this.brawls = new Brawl(this.people);
    this.people.brawls = this.brawls;
    this.#draws(0);
  }
  get over() {
    return this.men.some(m => m.p.dead || m.f.mode === 'down' || !this.people.fray.has(m.o.id));
  }
  // The one who still stands, or -1.
  get won() {
    const l = this.men.filter(m => !m.p.dead && m.f.mode === 'fight');
    return l.length === 1 ? l[0].o.id : -1;
  }
  #solid(id) {
    const m = this.men[id];
    return m && (m.solid ??= Solid.from(this.pose, m.row * PARTS * 8, m.o, { gear: m.o.sheathed || m.out > 0 ? GEAR.none : m.o.gear, board: m.o.wear & WEAR.tall ? 'tall' : !!(m.o.wear & WEAR.shield), guard: m.mover.wards ?? 0 })); // prettier-ignore
  }
  #draws(dt) {
    for (const m of this.men) {
      // out of the scabbard, which takes a moment (sheathed.js)
      const has = m.o.gear !== GEAR.none && !m.o.sheathed;
      if (has && m.had === false) m.out = m.o.hurry ? 0.25 : 0.8;
      m.had = has;
      m.out = Math.max(0, (m.out ?? 0) - dt);
      const v = dt ? Math.hypot(m.o.x - (m.x ?? m.o.x), m.o.z - (m.z ?? m.o.z)) / dt : 0;
      m.go = (m.go ?? 0) + (v - (m.go ?? 0)) * Math.min(1, dt * 8);
      m.x = m.o.x;
      m.z = m.o.z;
      m.mover.show(moves, m.o, m.go * 1.35, dt, this.t, this.pose, m.row * PARTS * 8);
      m.solid = null;
    }
  }
  // Thrown spears fly as they do in arrows.js, and meet whatever is there.
  #fly(dt) {
    for (const d of this.darts) {
      if (d.on || d.done) continue;
      for (let i = 0; i < 4 && !d.on && !d.done; i++) {
        const was = [d.x, d.y, d.z];
        flies(d, dt / 4, null);
        for (const m of this.men) {
          const { f } = m,
            hit =
              m.o.id !== d.by &&
              !m.p.dead &&
              this.#solid(m.o.id)?.line(
                [was[0] + (f.vx ?? 0) * dt, was[1], was[2] + (f.vz ?? 0) * dt],
                [d.x, d.y, d.z],
              );
          if (!hit) continue;
          const v = Math.hypot(d.vx, d.vy, d.vz),
            full = { ...hit, dx: d.vx / v, dy: d.vy / v, dz: d.vz / v },
            board = hit.part === 'shield';
          d.on = { id: m.o.id, board, part: hit.part, t: this.t };
          this.log.push({ t: this.t, on: m.o.id, part: hit.part, dart: true });
          if (!board && hit.part !== 'blade') m.p.health = Math.max(0.3, m.p.health - d.hurt * through(hit.part, Math.max(0, m.o.wear), false)); // prettier-ignore
          this.brawls.feel(m.o, full, { weight: 0.6, n: board ? 0 : 0.3, arrow: true });
          if (board && f) this.brawls.laden(f);
          break;
        }
        if (d.y < 0) d.done = true;
      }
    }
  }
  step(dt = STEP) {
    const was = Math.random;
    Math.random = this.luck;
    try {
      this.t += dt;
      for (const { o } of this.men) o.plays = o.mixes = o.hurry = undefined;
      this.brawls.update(this.people.list, dt, this.away);
      this.#fly(dt);
      this.#draws(dt);
    } finally {
      Math.random = was;
    }
  }
}
// So many of them, each with a seed of its own: how often the first wins, how long it takes, and what the blows meet.
export function duels(a, b, n = 40, { most = 120, ...how } = {}) {
  const r = { won: 0, lost: 0, open: 0, secs: 0, met: {}, begun: [0, 0], near: 0 };
  for (let i = 1; i <= n; i++) {
    const D = new Duel(
        [a, b].map(m => ({ ...m, frail: undefined })),
        i,
        how,
      ),
      last = [];
    while (!D.over && D.t < most) {
      D.step();
      D.men.forEach(({ f }, k) => {
        if (f.blow && f.blow !== last[k]) r.begun[k]++;
        last[k] = f.blow;
      });
    }
    r[D.won === 0 ? 'won' : D.won === 1 ? 'lost' : 'open']++;
    r.secs += D.t / n;
    for (const l of D.log) {
      const k = `${l.on ? 'a' : 'b'} ${l.part}`;
      r.met[k] = (r.met[k] ?? 0) + 1;
    }
  }
  return r;
}

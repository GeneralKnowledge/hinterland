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
import { WEAR } from '../crowd.js';
import { rng } from '../random.js';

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
      onMeet: (q, hit, how) => this.log.push({ t: this.t, on: q.id, part: hit.part, how }),
    };
    this.men = men.map((m, id) => {
      const a = (id / men.length) * 6.2831853,
        x = (Math.sin(a) * apart) / 2,
        z = (Math.cos(a) * apart) / 2,
        p = { id, folk: `${m.side ?? id}`, health: 1, bold: 0.5, ...m, kit: { gear: m.gear ?? -1, wear: m.wear ?? 0 } },
        o = { id, p, world, x, y: 0, z, yaw: a, tall: m.tall ?? 1, gear: p.kit.gear, wear: p.kit.wear, d: 3 },
        f = { mode: 'fight', world, p, x, z, y: 0, yaw: a, t: 0, end: 1e9, next: 0.6 + 0.5 * this.luck(), foe: m.foe ?? (id + 1) % men.length, reach: 99, keep }; // prettier-ignore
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
    return m && (m.solid ??= Solid.from(this.pose, m.row * PARTS * 8, m.o, { gear: m.o.gear, board: m.o.wear & WEAR.tall ? 'tall' : !!(m.o.wear & WEAR.shield), guard: m.mover.wards ?? 0 })); // prettier-ignore
  }
  #draws(dt) {
    for (const m of this.men) {
      const v = dt ? Math.hypot(m.o.x - (m.x ?? m.o.x), m.o.z - (m.z ?? m.o.z)) / dt : 0;
      m.go = (m.go ?? 0) + (v - (m.go ?? 0)) * Math.min(1, dt * 8);
      m.x = m.o.x;
      m.z = m.o.z;
      m.mover.show(moves, m.o, m.go * 1.35, dt, this.t, this.pose, m.row * PARTS * 8);
      m.solid = null;
    }
  }
  step(dt = STEP) {
    const was = Math.random;
    Math.random = this.luck;
    try {
      this.t += dt;
      for (const { o } of this.men) o.plays = o.mixes = undefined;
      this.brawls.update(this.people.list, dt, this.away);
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

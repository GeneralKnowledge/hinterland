// Small birds about the trees: finches, tits and thrushes in little parties that sit in the tops, fly off together when somebody comes close, and are quiet
// after dark. A few parties round the walker, always in the same clumps of trees; nothing is saved.
import { Birds } from 'base/birds.js';
import { hash } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { sample, water } from './map.js';

const { floor, hypot } = Math,
  C = 45, // a party to a square this wide, where trees stand in it
  MOST = TOUCH ? 3 : 5,
  LOOKS = [['bright', 0.2], ['dark', 0.24], ['pied', 0.18], ['white', 0.17]], // prettier-ignore
  AWAY = { x: 0, z: 1e6, r: 6 };
export class Songbirds {
  constructor(g) {
    Object.assign(this, { g, wait: 0 });
    this.birds = new Birds(g.edge.stage, { max: MOST * 7, ground: (x, z) => Math.max(sample(x, z), water(x, z)), perches: (x, z, r, n) => g.grove.tops(x, z, r, n) }); // prettier-ignore
    this.birds.t = 0;
    this.parties = Array.from({ length: MOST }, (_, i) => {
      const [look, size] = LOOKS[i % LOOKS.length];
      return { at: null, f: this.birds.flock({ n: 3 + (i % 4), look, size, home: { ...AWAY }, high: 7, shy: 7, speed: 7, loose: 1.5 }) }; // prettier-ignore
    });
  }
  // The squares with trees round the walker, the nearest first.
  #clumps(st) {
    const l = [];
    for (let i = floor(st.x / C) - 2; i <= floor(st.x / C) + 2; i++)
      for (let j = floor(st.z / C) - 2; j <= floor(st.z / C) + 2; j++) {
        if (hash(i, j, 3201) > 0.5) continue;
        const p = { id: `${i},${j}`, x: (i + hash(i, j, 3202)) * C, z: (j + hash(i, j, 3203)) * C, r: 8 };
        if (this.g.grove.about(p.x, p.z, p.r).length) l.push(p);
      }
    return l.sort((a, b) => hypot(a.x - st.x, a.z - st.z) - hypot(b.x - st.x, b.z - st.z)).slice(0, MOST);
  }
  update(dt, { v = 0 } = {}) {
    const { st, sky } = this.g,
      day = sky.sun.y > 0.02;
    if ((this.wait -= dt) < 0) {
      this.wait = 3;
      const near = day ? this.#clumps(st) : [],
        free = near.filter(p => !this.parties.some(q => q.at === p.id));
      for (const q of this.parties) {
        if (q.at && near.some(p => p.id === q.at)) continue;
        const p = free.shift();
        if (p) this.birds.put(q.f, p);
        else if (q.at) {
          q.f.home = { ...AWAY };
          for (const b of q.f.birds) b.z = AWAY.z;
        }
        q.at = p?.id ?? null;
      }
    }
    if (this.parties.some(q => q.at) || this.birds.mesh.visible) this.birds.update(dt, { x: st.x, y: st.y, z: st.z, v });
  }
}

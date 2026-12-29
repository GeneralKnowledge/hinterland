// Trees: a few along the edges of fields and beside the river, woods further out. Each is there until somebody wants its ground.
import { Grove, OAK, BIRCH, KINDS as ANY } from 'base/trees.js';
import { hash, noise, smooth } from 'base/random.js';
import { EAST, SOUTH } from './land.js';

const { hypot, min, round, abs } = Math,
  KINDS = [OAK, BIRCH, { ...ANY[3] }, { ...ANY[1] }]; // the last beside the paved roads
export class Trees {
  constructor(stage, past, ask) {
    this.stage = stage;
    this.year = -1;
    const near = (x, z) => min(...past.towns.map(t => hypot(t.first[0] - x, t.first[1] - z)));
    const rows = past.verge.filter(v => v.kind === 'tree');
    this.grove = new Grove(stage, {
      spacing: 8,
      far: 1500,
      kinds: KINDS,
      beyond: true,
      also: (x, z, size) => rows.filter(v => v.x >= x && v.x < x + size && v.z >= z && v.z < z + size).map(v => ({ x: v.x, z: v.z, y: past.y(v.x, v.z) - 0.15, s: 0.42 + 0.06 * hash(v.x | 0, v.z | 0, 4603), kind: 3, from: v.born, gone: v.died ?? 1e9 })), // prettier-ignore
      plant: (x, z, a, b) => {
        const wet = past.land.wet(x, z);
        if (wet < 2.5) return null;
        const away = abs(x) > EAST || abs(z) > SOUTH,
          s = away ? 'wild' : ask(x, z, 499),
          wood = smooth(0.02, 0.3, noise(x / 240, z / 240, 4601) + smooth(420, 900, near(x, z)) * 0.5 - 0.12);
        const p = s === 'field' ? 0.004 : s === 'edge' ? 0.14 : wet < 14 ? 0.3 : 0.05 + 0.75 * wood;
        if (a > p) return null;
        return { kind: wet < 14 ? 2 : b < 0.7 ? 0 : 1, size: (0.5 + 0.55 * b) * (wood > 0.4 ? 1 : 0.8), y: past.y(x, z) - 0.15 }; // prettier-ignore
      },
    });
    // the year in which a tree has to go
    this.until = t => {
      if (abs(t.x) > EAST - 2 || abs(t.z) > SOUTH - 2) return 1e9;
      let lo = 1e9;
      for (const [a, b] of [[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]]) lo = min(lo, ask.since(t.x + a, t.z + b, !a && !b)); // prettier-ignore
      return lo;
    };
    stage.before.push(() => this.#keep());
  }
  set(year) {
    this.year = year;
  }
  #keep() {
    const { grove: g, year } = this;
    let did = false;
    for (const c of g.cells.values()) {
      if (c.of === year) continue;
      c.of = year;
      const o = c.row * (g.data.length / g.rows);
      c.list.forEach((t, k) => {
        t.full ??= t.s;
        t.gone ??= this.until(t);
        const s = t.gone <= year || t.from > year ? 0 : t.from ? t.full * min(1, 0.3 + (year - t.from) / 40) : t.full; // prettier-ignore
        if (s === t.s) return;
        t.s = s;
        g.data[o + k * 8 + 3] = s;
        did = true;
      });
    }
    if (did) {
      g.tex.clearUpdateRanges?.();
      g.tex.needsUpdate = true;
      this.stage.dirty();
    }
  }
}

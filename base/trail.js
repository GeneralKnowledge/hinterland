// What a running animal leaves behind, and what somebody who knows how to look can tell from it. No drawing in it: a game shows `marks` as it likes.
//
//   const trail = new Trail();
//   trail.step(id, { x, z, yaw, v }, now, { tired, hurt, ground });    each time it moves; ground: 0 soft, 1 rock, 'water' where nothing is left
//   trail.read(x, z, r)      the freshest mark within reach and what it says, or null
//   trail.ahead(mark, m)     the marks that follow it, for some metres: what can be seen once one knows what to look for
//
// Kinds of mark: 'step', a hoof; 'scuff', earth thrown up by one that no longer lifts its feet; 'blood'; 'bed', where it stood or lay to cool;
// 'in' and 'out', where it went into water and came out of it.
const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);

export class Trail {
  // most: marks kept in all. lasts: seconds until one can no longer be read.
  constructor({ most = 1400, lasts = 900 } = {}) {
    Object.assign(this, { most, lasts, marks: [], runs: new Map(), n: 0 });
  }
  #add(run, kind, x, z, yaw, now, more) {
    const m = {
      n: this.n++,
      id: run.id,
      kind,
      x,
      z,
      yaw,
      t: now,
      way: run.way,
      side: (run.side = -run.side),
      ...more,
    };
    run.last = m;
    this.marks.push(m);
    if (this.marks.length > this.most) this.marks.splice(0, this.marks.length - this.most);
    this.fresh = true;
    return m;
  }
  step(id, { x, z, yaw, v }, now, { tired = 0, hurt = 0, ground = 0, from } = {}) {
    let run = this.runs.get(id);
    if (!run)
      this.runs.set(
        id,
        (run = { id, x, z, way: 0, due: 0, side: 1, still: 0, wet: ground === 'water', bled: 0 }),
      );
    const gone = Math.hypot(x - run.x, z - run.z);
    // carried off to another place by the game, not walked
    if (gone > 40) Object.assign(run, { x, z, due: 0 });
    else run.way += gone;
    run.x = x;
    run.z = z;
    const more = { tired, v };
    if ((ground === 'water') !== run.wet) {
      run.wet = !run.wet;
      return this.#add(run, run.wet ? 'in' : 'out', x, z, yaw, now, more);
    }
    if (run.wet) return null;
    if (v < 0.25) {
      if (++run.still === 60 && tired > 0.25) return this.#add(run, 'bed', x, z, yaw, now, more);
      return null;
    }
    run.still = 0;
    if (run.way < run.due) return null;
    // a gallop leaves its marks far apart; a tired one's are close together
    const stride = (0.75 + 0.24 * v) * (1 - 0.45 * tired);
    run.due = Math.max(run.due + stride, run.way + 0.3 * stride);
    run.bled += stride * hurt;
    if (run.bled > 5) {
      run.bled = 0;
      this.#add(run, 'blood', x, z, yaw, now, { ...more, from });
    }
    if (ground > 0.35) return null;
    const c = Math.cos(yaw) * 0.13 * run.side,
      s = -Math.sin(yaw) * 0.13 * run.side;
    return this.#add(run, tired > 0.55 && v > 2.5 ? 'scuff' : 'step', x + c, z + s, yaw, now, {
      ...more,
      stride,
    });
  }
  forget(id) {
    this.runs.delete(id);
    this.marks = this.marks.filter(m => m.id !== id);
    this.fresh = true;
  }
  update(now) {
    let k = 0;
    while (k < this.marks.length && now - this.marks[k].t > this.lasts) k++;
    if (k) {
      this.marks.splice(0, k);
      this.fresh = true;
    }
  }
  // Where marks cross, whoever reads them takes the one they are after (of), and otherwise the freshest.
  read(x, z, r = 2.5, now = 0, of = null) {
    let best = null;
    for (const m of this.marks) {
      if (Math.hypot(m.x - x, m.z - z) > r) continue;
      if (best?.id !== of || m.id === of) best = m; // they are kept in the order they were made
    }
    if (!best) return null;
    const on = this.ahead(best, 30),
      end = on.at(-1) ?? best,
      others = new Set();
    for (const m of this.marks)
      if (m.id !== best.id && Math.abs(m.t - best.t) < 20 && Math.hypot(m.x - best.x, m.z - best.z) < 9)
        others.add(m.id);
    return {
      mark: best,
      id: best.id,
      age: now - best.t,
      tired: best.tired,
      way: end === best ? best.yaw : Math.atan2(best.x - end.x, best.z - end.z),
      turns: end === best ? 0 : wrap(Math.atan2(best.x - end.x, best.z - end.z) - best.yaw),
      water: best.kind === 'in' || on.find(m => m.kind === 'in' || m.kind === 'out')?.kind === 'in',
      bed: best.kind === 'bed' || on.some(m => m.kind === 'bed'),
      blood: best.kind === 'blood' || on.some(m => m.kind === 'blood'),
      from: [best, ...on].find(m => m.from)?.from, // where the blood comes from, if whoever leaves it knows (shot.js)
      others: others.size,
      last: !on.length,
    };
  }
  ahead(mark, far) {
    const l = [];
    for (const m of this.marks) if (m.id === mark.id && m.n > mark.n && m.way - mark.way <= far) l.push(m);
    return l;
  }
}

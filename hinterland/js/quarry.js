// Running a deer down on foot. It is faster than anybody, but it cannot sweat and cannot pant while it gallops: whoever finds its tracks again soon enough,
// time after time, comes up with one that can no longer run. How long things can run is in base/breath.js, what the deer do in base/beasts.js, and what they
// leave behind in base/trail.js; here is what the traveller sees of it, can read from it and is slowed by.
// Not every arrow kills (base/shot.js). A deer that is hit and lives goes about its days with the arrow in it, and is known by it when it is met again:
//   st.book.shafts    { 'i,j': [{ nr, kind, bone, at, way, day, organ, dies, heals, slow, bleeds }] }, by herd; nr: which of them. At most KEPT in all, for a season
//   st.book.deer      deer killed by the traveller, by herd: { 'i,j': { n, day } }, until others have taken their place (base/stock.js)
import { Trail } from 'base/trail.js';
import { Prints } from 'base/prints.js';
import { fresh, run, best, tired, RUNNERS } from 'base/breath.js';
import { missing, lose } from 'base/stock.js';
import { MOST } from 'base/stuck.js';
import { YEAR } from 'base/world.js';
import { smooth } from 'base/random.js';
import { sample, water, out } from './map.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  FAR = 70, // how far off tracks are drawn
  KEPT = 24,
  SEASON = YEAR / 4,
  WOOD = 260, // so many trees gone within an hour's walk, and a town has to go too far for its wood
  HERD = 5, // of so many a herd is gone
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  KIND = { step: 0, scuff: 1, bed: 2, blood: 3, in: 1, out: 1 },
  // two toes; thrown-up earth; flattened ground; drops. vB says which
  SHAPE = `float shape(vec2 p){
  if(vB<.5){vec2 q=vec2(abs(p.x)-.34,p.y);q.x+=.16*q.y;return smoothstep(.16,-.1,length(q*vec2(2.5,1.05))-.72);}
  float n=sin(p.x*9.+vT.x*40.)*sin(p.y*7.+vT.z*31.);
  if(vB<1.5)return smoothstep(.2,-.25,length(p*vec2(1.2,1.))-.62-.22*n);
  if(vB<2.5)return .8*smoothstep(.3,-.2,length(p*vec2(1.05,1.))-.7-.06*n);
  float d=1.;for(int i=0;i<5;i++){float f=float(i);d=min(d,length(p-.62*vec2(sin(f*2.4+vT.x*9.),cos(f*3.7+vT.z*7.)))-.13-.03*f);}
  return smoothstep(.05,-.05,d);
}`,
  INK = 'vB>2.5?vec3(.2,.012,.008):vec3(.045,.03,.018)';

// What a hunter reads from how it takes the blow, and from the blood.
const DEEP = 'It leaps, and runs flat out. It will not get far.',
  SAYS = {
    heart: DEEP,
    lungs: DEEP,
    throat: DEEP,
    liver: 'It humps its back and trots off. That one will lie down somewhere, if nobody hurries it.',
    gut: 'It humps its back and walks away stiffly. It may go on like that for a long time.',
    flesh: 'It starts, and runs with the others, the arrow in it. It may well live.',
    leg: 'It runs on three legs. It may well live.',
    face: 'It shakes its head and is gone. It will live.',
    graze: 'Only the skin. It will have forgotten by tomorrow.',
  },
  BRIGHT = 'There is bright blood on the leaves, with bubbles in it.',
  BLOOD = {
    lungs: BRIGHT,
    heart: 'There is blood on both sides of the track, and a lot of it.',
    throat: 'There is blood on both sides of the track, and a lot of it.',
    liver: 'The blood is dark, nearly brown.',
    gut: 'There are a few dark drops, with bits of grass in them.',
    flesh: 'There are a few drops of blood, less at every step.',
    leg: 'There are a few drops of blood, always beside the same foot.',
  };
export class Quarry {
  constructor(g) {
    Object.assign(this, {
      g,
      after: null,
      told: 0,
      wait: 0,
      lit: null,
      breath: fresh('person'),
      was: null,
      ran: 0,
    });
    const { beasts } = g.woods,
      { land } = beasts;
    this.beasts = beasts;
    this.trail = beasts.trail = new Trail();
    // Hooves, and larger things under them: what is drawn is somewhat bigger than life, or nobody would see it from standing height.
    this.small = new Prints(g.stage, 700, { shape: SHAPE, size: [0.2, 0.27], ink: INK, deep: 0.55 });
    this.large = new Prints(g.stage, 260, { shape: SHAPE, size: [0.55, 0.7], ink: INK, deep: 0.5 });
    // how warm it is for somebody who runs: the hour, the season, the rain
    land.warm = () => this.warm();
    land.ground = (x, z) => {
      const y = sample(x, z),
        rock = out.rock;
      return water(x, z) > y + 0.04 ? 'water' : Math.max(0, rock);
    };
    land.fewer = (i, j) => missing(g.st.book.deer, `${i},${j}`, g.date(), YEAR);
    land.kept = (i, j) => b => !!g.st.book.shafts?.[`${i},${j}`]?.some(o => o.nr === b.nr);
    land.marked = (i, j, list) => this.#knows(`${i},${j}`, list);
    beasts.onDead = b => this.#fell(b);
    beasts.onRun = h => this.#ran(h);
  }
  warm() {
    const { stage, date, air } = this.g,
      season = Math.floor((date() % YEAR) / (YEAR / 4)),
      sun = stage.sky.sun.y;
    return Math.max(
      0,
      Math.min(
        1,
        [0.42, 0.62, 0.4, 0.12][season] + 0.42 * smooth(-0.1, 0.75, sun) - 0.12 - 0.25 * (air?.rain ?? 0),
      ),
    );
  }
  // Which of the deer near by the tracks belong to.
  deer(id) {
    for (const h of this.beasts.herds.values()) for (const b of h.list) if (b.id === id) return b;
    return null;
  }
  #fell(b) {
    const { st, date } = this.g,
      h = b.home ?? `${Math.floor(b.x / 420)},${Math.floor(b.z / 420)}`;
    lose((st.book.deer ??= {}), h, date(), YEAR);
    if (b.id === this.after) this.after = this.lit = null;
    const l = st.book.shafts?.[b.cell];
    if (l)
      this.#keeps(
        b.cell,
        l.filter(o => o.nr !== b.nr),
      );
  }
  #keeps(k, l) {
    const all = (this.g.st.book.shafts ??= {});
    if (l.length) all[k] = l;
    else delete all[k];
    // the oldest are forgotten first
    const list = Object.entries(all).flatMap(([c, m]) => m.map(o => [c, o]));
    for (const [c, o] of list.sort((a, b) => a[1].day - b[1].day).slice(0, Math.max(0, list.length - KEPT)))
      if (!(all[c] = all[c].filter(q => q !== o)).length) delete all[c];
  }
  // The traveller has hit an animal: what comes of it can be seen, and a deer is remembered for it.
  shot({ id: b }, h, kept) {
    const { g } = this;
    if (b.kind !== 'deer') return;
    if (!b.fall) {
      this.after = b.id;
      this.lit = null;
      if (b.nr !== undefined && kept) {
        const l = (g.st.book.shafts?.[b.cell] ?? []).filter(o => o.nr !== b.nr),
          own = (g.st.book.shafts?.[b.cell] ?? []).filter(o => o.nr === b.nr).slice(1 - MOST.beast),
          r = v => v.map(e => Math.round(e * 1e3) / 1e3);
        const { organ, dies, heals, slow, bleeds } = h;
        this.#keeps(b.cell, [...l, ...own, { nr: b.nr, kind: kept.kind, bone: kept.bone, at: r(kept.at), way: r(kept.way), day: g.date(), organ, dies: Math.round(dies), heals, slow, bleeds }]); // prettier-ignore
      }
    }
    const said = h.now || b.fall ? null : SAYS[h.organ];
    if (said) g.hint(said, 6);
  }
  // A herd has been made again: some of them carry what they were shot with, and some did not live.
  #knows(k, list) {
    const { st, date } = this.g,
      now = date(),
      l = st.book.shafts?.[k];
    if (!l) return;
    const keep = [];
    for (const o of l) {
      const b = list.find(q => q.nr === o.nr),
        secs = (now - o.day) * 1800;
      if (!b || now - o.day > SEASON) continue;
      if (o.dies && secs > o.dies) {
        list.splice(list.indexOf(b), 1);
        for (const q of list) if (q.mum === b) q.mum = q.hid = null;
        lose((st.book.deer ??= {}), k, now, YEAR);
        continue;
      }
      keep.push(o);
      const left = o.dies ? 1 : Math.max(0, 1 - secs / (o.heals || 1));
      Object.assign(b, { wound: o.organ, marked: true });
      this.g.stage.stuck?.beast(this.beasts.bodies, b, { kind: o.kind, bone: o.bone, at: o.at, way: o.way });
      if (left > 0) this.g.fight?.shots.takes({ of: this.beasts, id: b }, { ...o, dies: o.dies && o.dies - secs, slow: o.slow * left, bleeds: o.bleeds * left * left, heals: o.heals * left, lame: o.organ === 'leg' }); // prettier-ignore
    }
    this.#keeps(k, keep);
  }
  // One of them has an arrow in it that has been there for some time.
  #known() {
    const { st, hint } = this.g;
    for (const b of this.beasts.shown ?? [])
      if (b.marked && !b.fall && D(b, st) < 38) {
        b.marked = false;
        hint('One of them has your arrow in it. It carries it as if it had always been there.', 6);
        return;
      }
  }
  // They are off. If it was the traveller they ran from, this may be the start of something.
  #ran(h) {
    const { st, hint } = this.g,
      d = D(h.list[0], st);
    if (d > 75) return;
    this.ran++;
    if (!this.told && Math.hypot(this.g.body.vx, this.g.body.vz) > 3) {
      this.told = 1;
      hint(
        'Nobody outruns a deer. But it cannot keep it up, and you can. Look for its tracks before it has its breath back.',
        7,
      );
    }
  }
  // ------------------------------------------------------------------ reading
  #says(r) {
    const off = wrap(r.way - this.g.st.yaw),
      a = Math.abs(off),
      where =
        a < 0.4
          ? 'straight ahead'
          : a > 2.5
            ? 'back behind you'
            : `${a < 1 ? 'a little ' : ''}to the ${off > 0 ? 'left' : 'right'}`,
      l = [];
    if (r.mark.kind === 'bed') l.push('It stood here to get its breath. The grass is still down.');
    else if (r.tired > 0.75) l.push('Short steps, and earth thrown everywhere. It can hardly lift its feet.');
    else if (r.tired > 0.45) l.push('The steps are getting shorter. It is tiring.');
    else if (r.mark.v > 6) l.push('Long leaps, deep at the toes. It has plenty left.');
    else l.push('It walked here, and looked back.');
    if (r.blood) l.push(BLOOD[r.from] ?? 'There is blood on the leaves.');
    if (r.water) l.push('They go into the water. It came out somewhere on the other side.');
    else l.push(`They go ${where}.`);
    if (r.others > 1 && r.tired < 0.45)
      l.push('The whole herd went this way. One of them will tire first, and leave the rest.');
    l.push(
      r.age < 12
        ? 'A moment ago.'
        : r.age < 45
          ? 'Not long ago.'
          : r.age < 150
            ? 'A while ago. It will have rested.'
            : 'Cold. It has had all the rest it needs.',
    );
    return l.join(' ');
  }
  read() {
    const { st, hint } = this.g,
      r = this.trail.read(st.x, st.z, 3, this.beasts.time, this.after);
    if (!r) return;
    // the one that is failing is the one to follow, if its tracks are here too
    this.after = r.id;
    this.lit = { n: r.mark.n, id: r.id, way: r.mark.way, t: this.beasts.time };
    this.wait = 0;
    hint(this.#says(r), 6);
  }
  hands(st) {
    if (st.savage) return [];
    const r = this.near;
    if (!r) return [];
    // whoever has just read this stretch need not read it again
    if (
      this.lit?.id === r.id &&
      r.mark.way - this.lit.way < 26 &&
      r.mark.n >= this.lit.n &&
      this.beasts.time - this.lit.t < 40
    )
      return [];
    return [{ d: 2.2, label: 'Read the tracks', act: () => this.read(), stay: true }];
  }
  // How fast the traveller's legs still are, 0..1. It only tells while somebody is after something: getting about is no hunt.
  get legs() {
    if (this.after === null) return 1;
    return Math.max(0.62, Math.min(1, best(this.breath) / RUNNERS.person.steady));
  }
  update(dt, { playing }) {
    const { st, body, eye } = this.g,
      { trail, beasts } = this,
      now = beasts.time,
      v = Math.hypot(body.vx, body.vz);
    if (playing)
      run(this.breath, dt, Math.min(v, 8), { warm: this.warm(), wet: water(st.x, st.z) > st.y + 0.2 });
    trail.update(now);
    this.small.place();
    this.large.place();
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.35;
    if (playing) this.#known();
    if (this.after !== null && !trail.marks.some(m => m.id === this.after)) this.after = this.lit = null;
    this.near = playing && trail.marks.length ? trail.read(st.x, st.z, 3, now, this.after) : null;
    const small = [],
      large = [];
    for (const m of trail.marks) {
      if (Math.hypot(m.x - eye.x, m.z - eye.z) > FAR) continue;
      m.y ??= sample(m.x, m.z);
      const kind = KIND[m.kind],
        // once somebody knows what to look for, the next stretch stands out
        seen = this.lit?.id === m.id && m.n >= this.lit.n && m.way - this.lit.way < 60,
        k = (seen ? 1.9 : m.id === this.after ? 0.95 : 0.7) * (1 - 0.7 * smooth(0, trail.lasts, now - m.t));
      (kind ? large : small).push({ x: m.x, y: m.y, z: m.z, yaw: m.yaw, side: m.side, k, kind });
    }
    this.small.show(small.slice(-700));
    this.large.show(large.slice(-260));
  }
  clear() {
    this.trail.marks.length = 0;
    this.trail.runs.clear();
    this.after = this.lit = this.near = null;
    this.breath = fresh('person');
    this.wait = 0;
  }
  // How much of what a town lives on is still there, 0 to 1, for the trade (base/trade.js): the trees one could have felled round it, and the herds of its wood.
  living() {
    const { g } = this,
      { land } = this.beasts,
      near = new Map(),
      squares = n => {
        const i = Math.floor(n.x / 420),
          j = Math.floor(n.z / 420),
          l = [];
        for (let a = i - 2; a <= i + 2; a++) for (let b = j - 2; b <= j + 2; b++) if (land.home(a, b)) l.push([a, b]);
        near.set(n.id, l);
        return l;
      };
    return {
      woods: n => Math.max(0, 1 - g.ledger.stumps(n.x, n.z, 300, g.date()).reduce((v, t) => v + 1 - Math.max(0, t.old), 0) / WOOD),
      game: n => {
        const l = near.get(n.id) ?? squares(n);
        return l.length ? Math.max(0, 1 - l.reduce((v, [i, j]) => v + Math.min(HERD, land.fewer(i, j)), 0) / (HERD * l.length)) : 1;
      },
    };
  }
  // For whoever wants to know how it stands with the one that is being followed.
  get state() {
    const b = this.after === null ? null : this.deer(this.after);
    return b && { d: D(b, this.g.st), tired: tired(b.breath), down: !!b.breath.down };
  }
}

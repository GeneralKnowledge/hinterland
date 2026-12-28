// Running a deer down on foot. It is faster than anybody, but it cannot sweat and cannot pant while it gallops: whoever finds its tracks again soon enough,
// time after time, comes up with one that can no longer run. How long things can run is in base/breath.js, what the deer do in base/beasts.js, and what they
// leave behind in base/trail.js; here is what the traveller sees of it, can read from it and is slowed by.
//   st.book.deer      deer killed by the traveller, by herd: { 'i,j': { n, day } }, until others have taken their place (base/stock.js)
import { Trail } from 'base/trail.js';
import { Prints } from 'base/prints.js';
import { fresh, run, best, tired, RUNNERS } from 'base/breath.js';
import { missing, lose } from 'base/stock.js';
import { YEAR } from 'base/world.js';
import { smooth } from 'base/random.js';
import { sample, water, out } from './map.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  FAR = 70, // how far off tracks are drawn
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
    if (r.blood) l.push('There is blood on the leaves.');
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
  // For whoever wants to know how it stands with the one that is being followed.
  get state() {
    const b = this.after === null ? null : this.deer(this.after);
    return b && { d: D(b, this.g.st), tired: tired(b.breath), down: !!b.breath.down };
  }
}

// Snow over this land: when (base/snow.js), what it does to the sky and the ground, and what everybody who goes through it leaves behind (base/marks.js).
// The same marks are left in mud: on the wet edge of a marsh or a brook at any time, and on trodden earth in rain and in the thaw.
//   g.snow.at(x, z, y)    0..1, how much lies there; g.snow.soft(x, z): 'snow', 'mud' or null
import { snows, lying, chill } from 'base/snow.js';
import { Marks } from 'base/marks.js';
import { Trod } from 'base/trod.js';
import { Clods } from 'base/clods.js';
import { smooth } from 'base/random.js';
import { sample, water, out } from './map.js';
import { deck } from './bridges.js';

const NEAR = 48, // whose steps are seen
  EVERY = 0.12;
export class Snow {
  constructor(g) {
    this.g = g;
    this.marks = new Marks(g.stage, (x, z) => this.soft(x, z));
    this.trod = new Trod(g.stage);
    g.stage.hooves = new Clods(g.stage, (x, y, z) => this.under(x, y, z));
    // Every hoof and paw that comes down says so to the clods it throws up; the grass hears of it there too.
    const { hooves } = g.stage,
      step = hooves.step.bind(hooves);
    hooves.step = (x, y, z, how) => {
      step(x, y, z, how);
      const { yaw = 0, tall = 1, down } = how;
      if (Math.abs(y - sample(x, z)) < 0.4) this.trod.press(x, z, -Math.sin(yaw), -Math.cos(yaw), { r: (down ? 0.35 : 0.14) + 0.2 * tall, k: 0.9 }); // prettier-ignore
    };
    this.now = snows(g.date(), g.st.seed);
    this.here = 0;
    this.t = 0;
    g.woods.beasts.land.snow = () => this.here;
  }
  at(x, z, y = sample(x, z)) {
    return lying(this.now, x, z, y) * (1 - smooth(0, 0.5, -out.hue));
  }
  soft(x, z) {
    const y = sample(x, z),
      { rock, hue } = out;
    if (hue < -0.4 || water(x, z) > y + 0.02 || deck(x, z, y) > y + 0.02) return null; // boards keep no marks
    if (this.at(x, z, y) > 0.3 && rock > -0.3) return rock > 0.45 ? null : 'snow';
    if (rock < -0.05) return 'mud';
    return this.wet > 0.35 && rock > 0.08 && rock < 0.3 ? 'mud' : null;
  }
  // What a hoof throws up there.
  under(x, y, z) {
    const h = sample(x, z),
      { rock, hue } = out,
      wet = water(x, z);
    if (wet > y + 0.02 && wet - h < 1.5) return { wet };
    if (this.at(x, z, h) > 0.3) return { bare: 1, col: [0.8, 0.83, 0.9] };
    if (hue < -0.4) return { bare: 1, col: [0.5, 0.37, 0.22] }; // sand
    return { bare: smooth(0.02, 0.3, Math.abs(rock)), col: [0.15, 0.1, 0.06] };
  }
  // Before the sky is worked out: what falls, and as what.
  sky(dt) {
    const { g } = this,
      { skies, eye, U } = g,
      shown = skies.held && (skies.kind === 'snow' || skies.kind === 'white'),
      s = (this.now = snows(g.date(), g.st.seed));
    if (shown)
      Object.assign(s, { line: -400, to: -400, deep: 1, thaw: 0, falling: skies.kind === 'snow' ? 1 : 0 });
    U.uSnow.value.set(s.high, s.line, s.deep, 1);
    const y = eye.y + chill(eye.x, eye.z);
    // It comes down as snow where it will also lie, and always high up in the mountains.
    skies.cold = Math.max(smooth(s.high - 120, s.high + 60, eye.y), s.falling * smooth(s.to - 40, s.to, y));
    if (s.falling > 0.3 && !skies.held) {
      skies.kind = skies.cold > 0.5 ? 'snow' : 'rain';
      skies.left = Math.max(skies.left, 20);
      this.fell = true;
    } else if (this.fell && !skies.held) {
      this.fell = false;
      if (skies.kind === 'snow') skies.left = 0;
    }
  }
  update(dt, { inside, rate = 1 }) {
    const { g, marks, now } = this,
      { eye, U, air } = g;
    this.here = inside ? 0 : this.at(eye.x, eye.z);
    // where it melts, everything drips
    const drip =
      now.thaw * smooth(now.line + 460, now.line + 200, eye.y + chill(eye.x, eye.z) + 420) * (1 - air.dry);
    this.wet = U.uTurf.value.z = Math.max(U.uTurf.value.z, 0.75 * drip);
    marks.update(dt * rate, now.falling * g.skies.cold > 0.3 ? 5 : this.here < 0.1 && this.was > 0.1 ? 400 : 0.8 + 3 * air.rain); // prettier-ignore
    g.stage.hooves.update(dt);
    if (!inside) this.trod.update(dt * rate);
    if (this.t <= 0) this.was = this.here;
    if (inside || (this.t -= dt) > 0) return;
    this.t = EVERY;
    const close = o => Math.abs(o.x - eye.x) < NEAR && Math.abs(o.z - eye.z) < NEAR;
    const { st, body } = g;
    if (body.ground && !g.weather.held) this.trod.go('you', st.x, st.z, g.horses?.on ? 'hoof' : 'foot');
    let k = 0;
    for (const p of g.folk()) {
      k++;
      const { crowd, carts } = p.people;
      for (const [id, o] of crowd.known)
        if (o.seen === crowd.tick && o.go > 0.1 && close(o)) {
          marks.go(`${k} ${id}`, o.x, o.z);
          this.trod.go(`${k} ${id}`, o.x, o.z);
        }
      (carts ?? []).forEach((c, i) => this.#cart(`${k} cart ${i}`, c, close));
    }
    (g.roads.carts ?? []).forEach((c, i) => c.litter || this.#cart(`road ${i}`, c, close));
    (g.haulage.carts ?? []).forEach((c, i) => this.#cart(`load ${i}`, c, close));
  }
  #cart(id, c, close) {
    if (!close(c)) return;
    id = c.id ?? id; // one that comes or goes changes the places of the others in the list
    this.marks.go(id, c.x, c.z, 'cart');
    this.trod.go(id, c.x, c.z, 'cart');
    if (c.beast && !c.beast.rest) {
      this.marks.go(id + ' beast', c.beast.x, c.beast.z, 'hoof');
      this.trod.go(id + ' beast', c.beast.x, c.beast.z, 'hoof');
    }
  }
}

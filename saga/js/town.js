// The two towns on their river, for the film: the same valley, houses, walls and years as in Two Towns (megacity/), lying on the island. A camera goes where a
// film puts it; the year is a number. Setting up is done a little at a time by start(), for whoever waits before the title.
import { Stage, TOUCH } from 'base/stage.js';
import { Homes } from 'base/homes.js';
import { Water } from 'base/water.js';
import { Moves } from 'base/moves.js';
import { greenery } from 'base/plants.js';
import { smooth } from 'base/random.js';
import { Past } from 'megacity/js/past.js';
import { Land } from 'megacity/js/land.js';
import { paint, ground, asker } from 'megacity/js/ground.js';
import { Model } from 'megacity/js/model.js';
import { NearBy } from 'megacity/js/near.js';
import { Walls } from 'megacity/js/walls.js';
import { Places } from 'megacity/js/places.js';
import { Trees } from 'megacity/js/trees.js';
import { around } from './site.js';
import WORLD from '../worlds/world.js';

const { max, min, floor, hypot } = Math,
  WIND = [0.8, 0.6];
export class Town {
  constructor(canvas) {
    this.canvas = canvas;
  }
  *start() {
    const past = (this.past = new Past(WORLD, new Land(WORLD.seed, { bank: WORLD.place.bank, round: (x, z) => around(WORLD.place, x, z) }))), // prettier-ignore
      out = { h: 0, rock: 0, hue: 0 };
    this.year = past.years;
    this.out = out;
    yield 0.2;
    let painted;
    for (const it = paint(past); ;) {
      const r = it.next();
      if (r.done) {
        painted = r.value;
        break;
      }
      yield 0.4;
    }
    this.sample = (x, z) => {
      const w = past.land.wet(x, z);
      out.h = past.y(x, z);
      // sand where the river meets the sea, rock where it is steep
      const beach = smooth(-1.2, -3.2, out.h) * smooth(900, 1300, x),
        e = 9,
        steep = hypot(x / 1150, z / 560) < 0.7 ? 0 : hypot(past.y(x + e, z) - past.y(x - e, z), past.y(x, z + e) - past.y(x, z - e)) / (2 * e); // prettier-ignore
      out.rock = max(w < 6 ? -0.02 * smooth(6, 0, w) : 0, 0.8 * smooth(0.75, 1.25, steep));
      out.hue = beach ? -0.6 * beach : 0;
      return out.h;
    };
    const stage = (this.stage = new Stage(this.canvas, {
        sample: this.sample,
        out,
        wind: WIND,
        land: ground,
        tall: 560,
        dust: [0.5, 0.55, 0.58],
        haze: 0.007,
        gain: 1.8,
        moss: 'mixed',
        uniforms: { ...greenery({ snow: 900 }), ...painted },
      })),
      { U } = stage;
    stage.moves = new Moves();
    for (const c of stage.casc) stage.renderer.initRenderTarget(c.rt);
    this.homes = new Homes(stage, { homes: [], road: () => 99, sample: this.sample, daub: 0xa8987c, smoke: 0 });
    this.homes.U.uOld.value.set(0xa1998a);
    U.uBreeze.value.set(...WIND, 0.5, 0);
    yield 0.6;
    const ask = (this.ask = asker(past, painted)),
      { homes } = this;
    this.model = new Model(stage, past, homes);
    this.walls = new Walls(stage, past, homes);
    this.places = new Places(stage, past, homes, { near: TOUCH ? 110 : 170, fine: TOUCH ? 42 : 60 });
    this.near = new NearBy(stage, past, homes, this.model, { reach: TOUCH ? 78 : 150, fine: TOUCH ? 34 : 58 });
    this.trees = new Trees(stage, past, ask);
    const grove = stage.shadeFor;
    stage.shadeFor = i => {
      grove?.(i);
      this.model.shade.visible = i > 0 || stage.lift < 14;
    };
    yield 0.8;
    const river = new Water(stage),
      R = past.land.river.pts;
    this.reaches = [];
    for (let i = 0; i < R.length - 1; i += 24) {
      const l = R.slice(i, i + 25);
      this.reaches.push(river.ribbon(l.map(([x, z], k) => { const a = l[max(0, k - 1)], b = l[min(l.length - 1, k + 1)]; return { x, z, y: () => past.land.level(x), half: past.land.river.wide / 2, dx: b[0] - a[0], dz: b[1] - a[1], speed: 0.7 }; }), 7, 1.6)); // prettier-ignore
    }
    this.flows = this.reaches.map(e => e.at.y);
    // the sea begins where the river ends
    this.sea = river.ribbon(
      Array.from({ length: 30 }, (_, i) => ({ x: 4350, z: -4350 + i * 300, y: () => -4, half: 2900, dx: 0, dz: 1, speed: 0.3 })), // prettier-ignore
      24,
      1,
    );
    this.settled = null;
    yield 1;
  }
  // The year from now on.
  show(year) {
    year = max(0, min(this.past.years, year));
    this.year = year;
    this.stage.U.uYearNow.value = year;
    if (this.settled !== null && floor(year) !== this.settled) {
      this.settled = null;
      this.near.rest(true);
      this.walls.end();
    }
    this.model.set(year);
    this.walls.set(year);
    this.places.set(year);
    this.trees.set(floor(year));
  }
  // It stands still, and somebody is down there: the houses themselves.
  settle() {
    this.settled = floor(this.year);
    this.near.rest(false);
    this.near.begin(this.settled);
    this.walls.begin(this.settled);
  }
  // Everything that belongs near this spot, at once or for so many milliseconds. Whether there is more to do.
  tend(ms, at = this.stage.eye) {
    let more = false;
    if (this.settled !== null) more = this.near.tend(ms) || this.walls.tend(at);
    this.places.tend({ x: at.x, z: at.z, air: this.stage.lift > 30 });
    return more;
  }
  // From where to where one looks, and through which lens.
  look([x, y, z], [X, Y, Z], fov, roll = 0) {
    const { stage } = this,
      { eye, cam } = stage,
      f = stage.fixed ?? { w: innerWidth, h: innerHeight },
      low = this.past.y(x, z) + 0.35;
    y = max(y, low);
    Object.assign(eye, { x, y, z, yaw: Math.atan2(x - X, z - Z), pitch: Math.atan2(Y - y, hypot(X - x, Z - z)), roll });
    if (f.w < f.h) fov *= 1 + 0.45 * smooth(1, 0.5, f.w / f.h);
    if (Math.abs(cam.fov - fov) > 0.001) {
      stage.wide = [fov, fov];
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const up = y - this.past.y(x, z),
      air = up > 24 ? up : 0;
    if (air || stage.lift) stage.rise(air, Math.abs((stage.lift || 1) - (air || 1)) > 0.5 * (air || 1));
    // from high up the ground is drawn too coarsely for a river bed: the water is lifted out of it
    const lift = air ? min(5, max(0, air - 14) * 0.035) : 0;
    this.reaches.forEach((e, i) => (e.at.y = this.flows[i] + lift));
    this.places.lift(lift);
  }
  // T: the time of day, 0 sunrise, 0.25 noon, 0.5 sunset
  // dull: how thick the clouds are, 0 to 1
  light(T, dt, dull = 0) {
    const { U } = this.stage;
    this.stage.overcast = dull;
    U.uCloud.value = dull ? 0.35 + 0.65 * dull : 0;
    U.uStormy.value = 0.75 * smooth(0.3, 0.9, dull);
    U.uMist.value.set(0.0035 * smooth(0, 0.1, dull), 2, 16, 0.3);
    this.stage.light(T, dt);
  }
}

// The sea as it is seen and heard: base/ocean.js draws it, coast.js says where it is and how high it stands. Here the two come together with the day and the weather.
import { Vector4 } from 'base/vendor/three.module.min.js';
import { Ocean } from 'base/ocean.js';
import { smooth } from 'base/random.js';
import { drift, shelter, shore, level, mark, sea, MEAN, LAST } from './coast.js';

// What the ground shader asks for (shade.js).
export const uniforms = { uShore: { value: new Vector4(-1e4, -1e4, -1e4, MEAN) }, uShoreX: { value: LAST } };

export class Sea {
  constructor(g) {
    this.g = g;
    this.ocean = new Ocean(g.stage, { drift, shelter, east: LAST + 60 });
    this.ocean.mean = MEAN;
    this.swell = null;
    this.seen = 0;
  }
  // How high the swell runs, in metres: it takes hours to rise in a wind, and a day to go down again.
  #blows() {
    const { skies, air } = this.g,
      { storm = 0, rain = 0 } = skies.now ?? {};
    return 0.55 + 0.45 * Math.sin(this.g.date() * 1.3) ** 2 + 0.5 * rain + 0.4 * (air.gust ?? 0) + 1.7 * storm;
  }
  update(dt, { rate = 1 } = {}) {
    const { g, ocean } = this,
      date = g.date(),
      want = this.held ?? this.#blows();
    this.swell = this.swell === null || !dt ? want : this.swell + (want - this.swell) * (1 - Math.exp((-dt * rate) / (want > this.swell ? 50 : 240))); // prettier-ignore
    sea.y = level(date);
    sea.swell = this.swell;
    ocean.level = sea.y;
    ocean.swell = this.swell;
    ocean.update(dt);
    const near = g.eye.x < LAST + 5000 || g.flight.on;
    ocean.mesh.visible = near && !g.inside();
    if (!near) return;
    const run = 0.35 * this.swell;
    uniforms.uShore.value.set(sea.y, mark(date, 0.035) + run, mark(date, 0.6) + run + 0.12, MEAN);
  }
  // How near the shore the ear is: 0 far inland, 1 at the water.
  near(x, z) {
    return x > LAST ? 0 : smooth(420, 0, shore(x, z));
  }
}

// What lives in the forest and belongs to nobody, besides deer and wolves: owls, bats, squirrels, bears. How they behave is in base/wild.js;
// this says where and when, what a bear does to a traveller, and which bears are dead: st.book.wild.bears, { id: day }.
import { Wild } from 'base/wild.js';
import { cry } from 'base/calls.js';
import { hash, smooth } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { YEAR } from 'base/world.js';
import { glade } from 'weald/js/land.js';
import { shiresNear, brook } from 'weald/js/shire.js';
import { LAKE } from './lands.js';
import { sample, water } from './map.js';

const RANGE = 900,
  HEARD = { roar: 60, huff: 22, chuck: 18, squeak: 6 },
  SAID = {
    seen: 'A bear. It has seen you too. Stand still, or go back the way you came.',
    warns: 'It is telling you to go. Go slowly.',
    comes: 'It is coming.',
  };
export class Wilds extends Wild {
  constructor(g, homes) {
    const { grove, sky } = g,
      still = () => 1 - smooth(0.1, 0.5, g.air?.rain ?? 0),
      winter = () => (g.date() % YEAR) / (YEAR / 4) >= 3;
    super(
      g.stage,
      homes.U,
      {
        h: sample,
        trees: grove,
        trunks: (x, z, r) => grove.around(x, z, r).map(e => e.d),
        dark: () => smooth(0.02, -0.12, sky.sun.y),
        wet: (x, z) => water(x, z) > sample(x, z) - 0.1,
        owls: still,
        bats: () => (winter() ? 0 : still()),
        squirrels: () => (winter() ? 0.34 : 1) * still(),
        den: (i, j) => this.#den(i, j),
      },
      { share: TOUCH ? 0.6 : 1, say: (what, b) => this.#say(what, b) },
    );
    this.g = g;
    this.told = {};
    this.onBear = (what, b) => {
      if (what === 'dead') return this.#died(b);
      const now = performance.now();
      if (now < (this.told[what] ?? 0)) return;
      this.told[what] = now + 90e3;
      g.hint(
        b.mum || !this.#cubs(b)
          ? SAID[what]
          : what === 'seen'
            ? 'A bear, with young. Do not go near them.'
            : SAID[what],
        6,
      );
    };
  }
  get dens() {
    const w = (this.g.st.book.wild ??= {});
    return (w.bears ??= {});
  }
  #cubs(b) {
    return [...this.bears.values()].find(e => e?.b === b)?.kids.length ?? 0;
  }
  #died(b) {
    if (b.id) this.dens[b.id] = Math.floor(this.g.date());
    if (!this.g.wild?.bear()) this.g.hint('The bear is dead. There is a great deal of meat on it.', 5);
  }
  // One square of 900 m in four has a bear, deep in the woods and away from everybody. In winter they sleep. A dead one's place is taken after two years.
  #den(i, j) {
    const { g } = this,
      id = i + ',' + j;
    if (hash(i, j, 975) > 0.27 || (g.date() % YEAR) / (YEAR / 4) >= 3) return null;
    if (g.date() - (this.dens[id] ?? -1e9) < 2 * YEAR) return null;
    for (let k = 0; k < 16; k++) {
      const x = (i + 0.1 + 0.8 * hash(i, j, 980 + k)) * RANGE,
        z = (j + 0.1 + 0.8 * hash(j, i, 980 + k)) * RANGE;
      if (
        g.forested(x, z) &&
        glade(x, z) < 0.6 &&
        brook(x, z).d > 20 &&
        Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 260 &&
        shiresNear(x, z, 10).every(o => o.places.every(p => Math.hypot(p.x - x, p.z - z) > 280))
      )
        return { id, x, z, cubs: hash(i, j, 976) < 0.45 ? 1 + Math.floor(2 * hash(i, j, 977)) : 0 };
    }
    return null;
  }
  #say(what, b) {
    const { eye } = this.g.stage,
      dx = b.x - eye.x,
      dz = b.z - eye.z,
      d = Math.hypot(dx, dz),
      far = HEARD[what];
    if (d < 4 * far)
      cry(
        this.g.sound,
        what,
        b.seed,
        1 / (1 + (d / far) ** 2),
        Math.sin(Math.atan2(dx, -dz) + eye.yaw) * 0.7,
      );
  }
  // Fires near the traveller, where the moths are, and so the bats.
  get lights() {
    const { g } = this,
      { st } = g;
    return [
      ...g.ledger.made(st.x, st.z, 45, 'fire').filter(o => o.lit !== false),
      ...(g.roads.fires ?? []),
      ...g.folk().flatMap(p => p.people.camps ?? []),
    ];
  }
  step(dt, v) {
    if ((this.look = (this.look ?? 0) - dt) < 0) {
      this.look = 1;
      this.lit = this.lights;
    }
    this.update(dt, this.g.st, v, this.lit);
  }
  // The owl that sits near by, if there is one: it is the one that calls.
  get caller() {
    return this.owls.find(b => b.mood === 'sit');
  }
}

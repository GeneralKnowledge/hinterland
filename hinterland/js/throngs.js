// A street full of people for the arena: some two hundred and forty walk up and down a stretch of a street in Meridian, a few stand about talking, and
// carts go through the middle of them. Nobody here knows of anybody else: each has a round of their own to go, straight up the street and back, and how
// they get through is left to base/weave.js. So this is where to look when that is changed.
import { GEAR } from 'base/crowd.js';
import { TOUCH } from 'base/stage.js';
import { hash } from 'base/random.js';

const { PI, floor, sin, cos, atan2 } = Math,
  R = 186, // the street runs in a circle round the middle of the city
  A = 0.42, // where along it
  WIDE = 4.3, // to either side
  LONG = 30,
  CARTS = 4;
export const MANY = TOUCH ? 130 : 240;

// So far round something shaped like a running track: two straights of 2 * l, `w` to either side, and a half circle at each end. [along, beside]
export function lap(d, l, w) {
  const turn = PI * w,
    all = 4 * l + 2 * turn;
  d = ((d % all) + all) % all;
  if (d < 2 * l) return [d - l, w];
  d -= 2 * l;
  if (d < turn) return [l + w * sin(d / w), w * cos(d / w)];
  d -= turn;
  if (d < 2 * l) return [l - d, -w];
  d -= 2 * l;
  return [-l - w * sin(d / w), -w * cos(d / w)];
}
export class Throngs {
  constructor(city) {
    this.city = city;
    this.t = 0;
    this.carts = [];
  }
  // A place on the street, `u` metres along and `v` to the outer side.
  at(u, v) {
    const { x, z } = this.city.at,
      a = A + u / R;
    return [x + cos(a) * (R + v), z + sin(a) * (R + v)];
  }
  // Where whoever comes to look stands: at the side, with the street before them.
  get stand() {
    const [x, z] = this.at(-17, 4.9),
      [X, Z] = this.at(4, 0.5);
    return { x, z, yaw: atan2(x - X, z - Z), pitch: -0.06 };
  }
  folk() {
    const l = {};
    for (let i = 1; i <= MANY; i++) {
      const h = k => hash(i, k, 2203);
      l[i] = {
        id: i,
        name: ['Ald', 'Bren', 'Cor', 'Dag', 'Edda', 'Fenn', 'Gar', 'Hild', 'Isk', 'Jor'][i % 10],
        folk: 'blue',
        dye: floor(h(1) * 6),
        job: 'farmer',
        trade: ['farmer', 'woodcutter', 'digger', 'gatherer'][floor(h(2) * 4)],
        rank: 0.15 + 0.6 * h(3) ** 2,
        home: null,
        health: 1,
        bold: 0.5,
        born: -18 - 45 * h(4),
        grudge: {},
        parents: [],
      };
    }
    return l;
  }
  show(add, world) {
    const { city, t } = this,
      up = (x, z) => city.up(x, z);
    this.carts = [];
    for (const p of Object.values(world.s.people)) {
      const h = k => hash(p.id, k, 2207),
        cart = p.id <= CARTS;
      if (!cart && p.id <= CARTS + 14) {
        // seven pairs who have stopped to talk, in everybody's way
        const n = p.id - CARTS - 1,
          s = n % 2 ? 1 : -1,
          q = n >> 1,
          [x, z] = this.at((q - 3) * 8.5 + s * 0.5, 3.4 * sin(q * 2.3)),
          [X, Z] = this.at((q - 3) * 8.5, 3.4 * sin(q * 2.3));
        add(world, p, {
          x,
          z,
          y: up(x, z),
          yaw: atan2(x - X, z - Z),
          gear: GEAR.none,
          act: s > 0 ? 'talk' : 'idle-subtle',
          doing: 'city',
        });
        continue;
      }
      const w = cart ? 1.6 + 0.5 * p.id : 0.5 + (WIDE - 0.5) * h(5),
        l = cart ? LONG + 14 : LONG * (0.6 + 0.6 * h(6)),
        v = cart ? 0.85 + 0.1 * p.id : 0.85 + 0.65 * h(7),
        way = h(8) < 0.5 ? -1 : 1,
        off = h(9) * 400,
        on = d => {
          const [a, b] = lap(way * (off + v * t + d), l, w);
          return this.at(a, b);
        },
        [x, z] = on(0),
        [X, Z] = on(0.15),
        yaw = atan2(x - X, z - Z),
        o = { x, z, y: up(x, z), yaw, go: v, doing: 'city', gear: cart ? GEAR.none : h(10) < 0.3 ? GEAR.basket : h(10) < 0.4 ? GEAR.pack : GEAR.none }; // prettier-ignore
      if (cart) {
        const back = d => {
            const [x, z] = on(-d),
              [X, Z] = on(-d + 1.2);
            return { x, z, y: up(x, z), yaw: atan2(x - X, z - Z) };
          },
          rig = Object.assign(back(1.7), { id: `throng ${p.id}` });
        this.carts.push(rig);
        o.hauls = o.rig = rig;
      }
      add(world, p, o);
    }
  }
}

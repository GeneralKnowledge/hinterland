// Men who march through a street, three abreast, with whoever leads them on horseback before them. This only says where each is; people make way by
// base/makeway.js, for which `march` is. Nobody goes along a ruler: the way itself strays a little, and each man strays from it by himself.
import { Line } from 'base/makeway.js';
import { GEAR, WEAR } from 'base/crowd.js';
import { USES } from 'base/uses.js';
import { hash, noise } from 'base/random.js';

const { atan2, floor, sin, min, max } = Math,
  SHOW = USES.drill.long, // seconds that it takes them to show what they can do with a spear
  ROW = 1.45, // from one row to the next
  FILE = 0.86,
  HORSE = 3.4,
  SAYS = ['Out of the road.', 'Keep back.', 'Left foot, right foot, all the way from the gate.', 'Not now.'],
  HIGH = 1.52; // the top of the saddle
export class Column {
  // way: [[x, z], ...]; up(x, z); men: ids; riders: how many of them ride, before the others; cheer: how glad people are to see them, 0..1; hard: how
  // rough they are with whoever is in the way; every: metres from one display of weapons to the next; pushed: see makeway.js; wide(s): how much room there is
  // to either side, if anybody knows: they draw together where it is narrow, and go fewer abreast if it is too narrow somewhere
  constructor({
    id,
    way,
    up,
    men,
    riders = 1,
    cheer = 0.3,
    hard = 0.3,
    pace = 1.12,
    every = 26,
    pushed = [],
    wide = () => 9,
  }) {
    Object.assign(this, { id, way, up, men, riders, cheer, hard, pace, every, pushed });
    this.line = new Line(way);
    this.room = Array.from({ length: Math.ceil(this.line.long) + 1 }, (_, s) => wide(s));
    const least = min(...this.room);
    this.files = least < 0.75 ? 1 : least < 1.15 ? 2 : 3;
    this.front = riders * HORSE + 0.6;
    this.long = this.front + Math.ceil((men.length - riders) / this.files) * ROW;
    this.wideAt = s => 0.69 + (FILE * (this.files - 1) * this.#apart(s)) / 2;
    this.horses = [];
  }
  // How far apart the files go: 1 where there is room, less where there is not, and never all at once.
  #apart(s) {
    let l = 9;
    const { room } = this;
    for (let a = -3; a <= 3; a++)
      l = min(l, (room[max(0, min(room.length - 1, floor(s + a)))] ?? 9) + 0.25 * Math.abs(a));
    return max(0.5, min(1, (l - 0.5) / 1.3));
  }
  // The first of them has gone d metres.
  march(d) {
    if (d < 0 || d - this.long > this.line.long) return null;
    return { id: this.id, way: this.way, head: d + 1.5, tail: d - this.long, wide: 1.55, wideAt: this.wideAt, cheer: this.cheer, hard: this.hard, pushed: this.pushed }; // prettier-ignore
  }
  // f(id, o) for each who is on the way when the first has gone d metres
  each(d, f) {
    const { line, up, riders, files, every, pace } = this,
      shows = ((d % every) + every) % every; // so far since they last began to show what they can do
    this.horses = [];
    this.men.forEach((id, i) => {
      const rides = i < riders,
        n = i - riders,
        row = floor(n / files),
        file = rides ? 0 : (n % files) - (files - 1) / 2,
        s0 = d - (rides ? i * HORSE : this.front + row * ROW + 0.12 * sin(d * 0.6 + i * 2.1)),
        near = rides ? 1 : this.#apart(s0),
        s = s0 - file * 0.95 * (1 - near); // where they draw together they no longer go shoulder to shoulder
      if (s < 0 || s > line.long) return;
      const place = s => {
          const [x, z, fx, fz] = line.at(s),
            v = file * FILE * near + 0.13 * noise(s / 4.1, i * 7.7, 2231) + 0.1 * sin(s / 6.5);
          return [x - fz * v, z + fx * v];
        },
        [x, z] = place(s),
        [X, Z] = place(s + 0.8),
        yaw = atan2(x - X, z - Z),
        y = up(x, z),
        o = {
          x,
          y,
          z,
          yaw,
          go: this.pace,
          march: true,
          exact: true,
          doing: 'march',
          says: SAYS[id % SAYS.length],
          party: { id: this.id, kind: 'march' },
        };
      if (rides) {
        const bob = 0.02 * sin(d * 5.2 + i);
        this.horses.push({ id: `${this.id} horse ${i}`, kind: 'horse', x, y, z, yaw, gear: 'saddle' });
        Object.assign(o, { rides: true, act: 'sitting-idle', gear: GEAR.none, worn: WEAR.helmet, seat: { x: x + 0.05 * Math.sin(yaw), y: y + HIGH + bob, z: z + 0.05 * Math.cos(yaw), lip: 0.1, floor: y, astride: 0.36 } }); // prettier-ignore
      } else {
        // it goes down the column like a wave
        const time = shows / pace - 0.07 * row;
        Object.assign(o, time > 0 && time < SHOW ? { act: 'drill', time } : { act: 'march' });
        Object.assign(o, { gear: GEAR.spear, worn: hash(id, 4, 2232) < 0.8 ? WEAR.helmet : 0 });
      }
      f(id, o);
    });
  }
}

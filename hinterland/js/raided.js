// The arena's street, shut off at both ends and searched from door to door (search.js), with everybody else looking on from behind the soldiers.
import { GEAR, WEAR } from 'base/crowd.js';
import { hash } from 'base/random.js';
import { Search } from './search.js';
import { Sweep } from './sweep.js';

const { floor, atan2, cos, sin, abs, max } = Math,
  SQUADS = 3,
  LONG = 27, // so far to either side of the middle it is shut off
  LINE = 10, // soldiers who shut it off
  FIRST = 2 + 3 * SQUADS, // the first of those, by number
  SOLDIER = { exact: true, march: true, doing: 'march', party: { id: 'search', kind: 'march' }, worn: WEAR.helmet, gear: GEAR.spear }, // prettier-ignore
  STAY = [
    'Nobody goes through.',
    'The street is shut. Go round.',
    'You will get your street back when we are done with it.',
  ],
  LOOK = [
    'They say somebody is hidden in there.',
    'I live there. I only want to go home.',
    'That family never did anybody any harm.',
    'Who told them it was this street?',
    'Somebody ought to do something.',
  ],
  // most have nothing to do with it, and it costs some of them dear all the same
  ENDS = ['open', 'hides', 'killed', 'open', 'struck', 'hides', 'open', 'struck'];
export class Raided {
  // street: throngs.js; many: how many people there are, soldiers after them from number `from` on
  constructor(street, { many, from, homes }) {
    Object.assign(this, { street, many, from, t: 0 });
    const { city } = street,
      { x, z } = city.at,
      list = [];
    for (const d of city.doors) {
      const [line, m] = street.street,
        on = line.of(d.x, d.z, 6);
      // only the houses on the street itself, not those behind them or above
      if (!on || d.via || d.up || abs(on[0] - m) > LONG - 4) continue;
      const [ox, oz] = [sin(d.yaw), cos(d.yaw)],
        [, , fx, fz] = line.at(on[0]);
      if ((fx * oz - fz * ox) * on[1] > -0.5 * abs(on[1])) continue; // it opens to another side
      list.push({ u: on[0] - m, id: d.i, x: x + d.x, z: z + d.z, ox, oz });
    }
    list.sort((a, b) => a.u - b.u);
    let n = 1;
    this.search = new Search({
      homes: list.map((h, i) => ({
        ...h,
        end: i === list.length - 1 ? 'found' : ENDS[i % ENDS.length],
        who: Array.from({ length: 2 + (i % 3) }, () => n++),
      })),
      men: Array.from({ length: 1 + 3 * SQUADS }, (_, i) => from + i),
      from: street.at(-LONG - 9, 0.4),
    });
    this.outside = n;
    this.sweep = new Sweep({ search: this.search, homes, up: (x, z) => city.up(x, z) });
  }
  // Whether somebody who has no part in it would stand in the way there.
  shut(x, z) {
    const [line, m] = this.street.street,
      { at } = this.street.city,
      on = line.of(x - at.x, z - at.z, 9);
    return !!on && abs(on[0] - m) < LONG + 10;
  }
  // It begins anew a while after it is over.
  get second() {
    return this.t % (this.search.end + 40);
  }
  update(dt) {
    this.t += dt;
    this.sweep.update(dt, this.second);
  }
  clear() {
    this.sweep.clear();
  }
  show(add, world) {
    const { people } = world.s,
      { second: t, search, street, from, many } = this,
      hurt = search.passed(max(0, t - 14), t).some(e => e.type === 'struck' || e.type === 'killed'),
      stand = (id, u, v, o) => {
        const [x, z] = street.at(u, v);
        add(world, people[id], { x, z, y: street.city.up(x, z), ...o });
      },
      facing = (u, v, U, V) => {
        const [x, z] = street.at(u, v),
          [X, Z] = street.at(U, V);
        return atan2(x - X, z - Z);
      };
    this.sweep.show((id, o) => add(world, people[id], o), t);
    // whoever gave the order waits in the middle, and turns to where there is something to see
    const last = search.passed(-1, t).findLast(e => e.house !== undefined),
      h = search.homes.find(h => h.id === last?.house);
    {
      const [x, z] = street.at(-2, 0.3);
      stand(search.officer, -2, 0.3, { ...SOLDIER, says: 'House by house. That is the order.', yaw: h ? atan2(x - h.x, z - h.z) : 0, gear: GEAR.none, worn: WEAR.helmet | WEAR.plates, act: t % 9 < 4 ? 'talk' : 'idle-foldarms' }); // prettier-ignore
    }
    for (let i = 0; i < LINE; i++) {
      const end = i % 2 ? 1 : -1,
        v = ((i >> 1) - (LINE / 2 - 1) / 2) * 1.2 + 0.2 * (hash(i, 1, 2295) - 0.5),
        u = end * (LONG + 0.3 * hash(i, 2, 2295));
      stand(from + FIRST - 1 + i, u, v, { ...SOLDIER, says: STAY[i % 3], yaw: facing(u, v, u + end, v) });
    }
    // and all who want to see, or would like to go home
    for (let id = this.outside; id <= many; id++) {
      const h = k => hash(id, k, 2296),
        end = h(1) < 0.55 ? -1 : 1,
        row = floor(9 * h(2) ** 1.4),
        v = (h(3) - 0.5) * 5.4,
        u = end * (LONG + 1.5 + 0.75 * row + 0.4 * h(4)),
        angry = hurt && h(5) < 0.55;
      stand(id, u, v, {
        yaw: facing(u, v, end * (LONG - 9), v * 0.5 + 3 * (h(6) - 0.5)),
        gear: GEAR.none,
        doing: 'city',
        says: LOOK[id % 5],
        act: angry ? ['cheer-one-arms', 'cheer-two-arms'][id % 2] : ['idle-subtle', 'idle-foldarms', 'talk', 'idle-subtle'][id % 4], // prettier-ignore
      });
    }
  }
}

// Who is in The Wolfmen, and how a shot asks things of them. They are the game's own: the camp, its fire, its people and their evening are js/wild.js, the
// bear is base/wild.js. Here they only get their marks to stand on.
//   play(o, { night: 3 })                    their evening as it is, from its third second (gathering.js: 0 round the fire, 14 dance, 27 howl)
//   play(o, { man: (i, t, d) => ({ x, z, yaw, ... }), big: t => ({ act, at, ... }) })     each man and the bear on their marks, in the frame of the shot
import { GEAR, WEAR, WILD } from 'base/crowd.js';
import { hash } from 'base/random.js';
import { sample } from '../js/map.js';

const WARM = 0.5, // seconds that a shot runs before it is seen (12 steps in js/director.js)
  ID = 8e4;
// No two alike: [how tall, whose skin, paint, dye, skin tone]. The first is the one the story is about; he goes bare-headed, so that he is known again.
const LOOKS = [
  [1.04, null, 'none', 8, 0.35],
  [1.1, 'stag', 'red', 10, 0.7],
  [0.93, 'wolf', 'none', 9, 0.2],
  [1.0, 'raven', 'blue', 11, 0.55],
  [1.07, 'wolf', 'red', 8, 0.9],
  [0.96, null, 'clay', 3, 0.1],
  [1.02, 'stag', 'none', 11, 0.45],
  [0.9, 'raven', 'ash', 10, 0.8],
  [1.12, 'wolf', 'blue', 9, 0.6],
  [0.98, null, 'red', 12, 0.3],
  [1.05, 'wolf', 'clay', 10, 0.05],
  [0.94, 'stag', 'ash', 8, 0.65],
];
const look = more => i => {
  const [tall, skin, ink, folk, tone] = LOOKS[i % LOOKS.length];
  return { tall, skin, hood: WILD[ink], folk, tone, ...more?.(i) };
};

let on = null; // the scene that is being played
class Scene {
  constructor(g, d, { night, man, big, n, looks, ways }) {
    const { x, z, yaw } = d.frame;
    Object.assign(this, { g, d, night, big, t: -WARM, said: new Map() });
    const act = man && (i => {
      const q = man(i, this.t, this);
      if (!q) return null;
      const [X, , Z] = d.place([q.x, 0, q.z]);
      return { gear: GEAR.none, ...q, x: X, z: Z, yaw: (q.yaw ?? 0) + yaw };
    }); // prettier-ignore
    this.film = g.wild.direct({ x, z, yaw, n: n ?? 12, bpm: 120, act, look: look(looks), ways: { fire: !man, ...ways } });
    g.wild.film.home = !!man; // on their marks they have no camp
    this.#set();
  }
  // Something that happens once, from the second `at` on: the same object every time it is asked for, as Mover wants it.
  once(key, at, o) {
    if (this.t < at) return undefined;
    if (!this.said.has(key)) this.said.set(key, o);
    return this.said.get(key);
  }
  #set() {
    const { g, d, big, t } = this;
    this.film.at((this.night ?? 0) + Math.max(-WARM, t) + WARM);
    const q = big?.(Math.max(0, t));
    if (!q) return;
    const { wild } = g.woods,
      to = o => (([x, , z]) => ({ x, z }))(d.place([o.x, 0, o.z])),
      a = to(q.from ?? q);
    this.bear ??= wild.put('bear', a.x, undefined, a.z, 0, { coat: 0, size: 1.25 });
    wild.pose(this.bear, q.from ? { ...q, from: a, to: to(q.to) } : { ...q, ...a, yaw: q.yaw + d.frame.yaw });
    this.stands = q.up || q.act === 'rear';
  }
  step(dt) {
    this.t += dt;
    this.#set();
  }
  // For the camera.
  man(i) {
    const o = this.g.crowd.list.find(o => o.p?.id === ID + i && o.p.folk === 'film');
    return (this.last ??= {})[i] = o ?? this.last?.[i] ?? { ...this.d.frame, y: sample(this.d.frame.x, this.d.frame.z) };
  }
  beast() {
    const { x, z, yaw } = this.bear;
    return { x, y: sample(x, z), z, yaw, tall: this.stands ? 1.42 : 0.8, sit: 0 };
  }
  end() {
    this.film.end();
    if (this.bear) this.g.woods.wild.take(this.bear);
  }
}
export const play = (o, scene) => ({
  cast: {
    ...Object.fromEntries(['one', 'two', 'three', 'four', 'five', 'six'].map((n, i) => [n, () => () => on.man(i)])),
    ...(scene.big && { bear: () => () => on.beast() }),
  },
  set(g, d) {
    on = new Scene(g, d, scene);
    g.update(0);
  },
  each: (g, t, dt) => on?.step(dt),
  end() {
    on?.end();
    on = null;
  },
  ...o,
});
export { GEAR, WEAR, WILD, hash };

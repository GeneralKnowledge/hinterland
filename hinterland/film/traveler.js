// The Traveler: a man alone on the road for a day and a night, filmed as one films nature.
import { move } from '../js/director.js';
import { sites } from '../js/steading.js';

// What a shot has found and needs again.
const now = {};
const node = (g, id) => g.roads.set.nodes.find(o => o.id === id) ?? g.roads.trade.node[id],
  // A way through the country as a shot wants it: the frame lies at its first point and looks along it.
  along = (...way) => ({
    from: () => {
      const [a, b] = way;
      return { x: a[0], z: a[1], yaw: Math.atan2(a[0] - b[0], a[1] - b[1]) };
    },
    walk: (g, d) => way.map(p => inside(d.frame, p)),
  }),
  // A place in the world, as the frame has it.
  inside = (f, [x, z]) => {
    const c = Math.cos(f.yaw),
      s = Math.sin(f.yaw),
      [dx, dz] = [x - f.x, z - f.z];
    return [dx * c - dz * s, dx * s + dz * c];
  },
  // Standing at one place with the face to another.
  facing = ([x, z], to) => ({ x, z, yaw: Math.atan2(x - to.x, z - to.z) }),
  UNDERBOUGH = [-587, -1353],
  HARTHOLM = [-752, 1332],
  FARM = 'vale:bridgeend:farm1',
  hire = g => g.errands.kinds.hire,
  sit = g => {
    if (!g.one.act?.loop) g.one.play('sit-ground-idle', { loop: true });
  },
  // His camp: a fire, the tent behind it, and he beside it.
  CAMP = { x: -3545, z: 699.8, yaw: 0.15 },
  camp = g => {
    const { x } = CAMP,
      z = 700;
    for (const o of Object.values(g.ledger.s.made))
      if (o.kind === 'tent' || o.kind === 'fire') g.ledger.raze(o.id);
    g.ledger.make({ kind: 'fire', x, z: z - 1.9, yaw: 0, by: 'you', done: 1, day: g.date() + 0.4 });
    const T = g.st.T;
    g.craft.pitch(x - 2.6, z - 3.4, 0.94);
    g.one.act = null;
    g.st.T = T;
    g.st.tent = 0;
    g.roads.works.wait = 0;
    g.visit({ ...CAMP, pitch: 0 });
    sit(g);
  },
  // Camp shots are measured from the ground by the fire, whichever way he sits.
  byFire = p => [
    p[0] * Math.cos(0.15) - p[2] * Math.sin(0.15),
    p[1],
    p[0] * Math.sin(0.15) + p[2] * Math.cos(0.15),
  ],
  key = (at, look, fov, more) => ({ at: byFire(at), look: byFire(look), fov, ...more }),
  // The deer have not heard anybody, and the one that is filmed stays where it feeds.
  unafraid = () => {
    Object.assign(now.herd, { mood: 'graze', t: 0 });
    for (const b of now.herd.list) Object.assign(b, { fear: 0, from: null });
    Object.assign(now.deer, { goal: null, wait: 99, up: false });
  },
  // The market stall he stops at: a place on the ring of stalls round the middle of Hartholm.
  stall = (g, r, b = 0) => {
    const c = g.cities[1].at,
      n = Math.round((2.6 * 44) / 6.2831853 - 0.5),
      a = ((n + 0.5) * 6.2831853) / 44 + b;
    return [c.x + Math.cos(a) * r, c.z + Math.sin(a) * r];
  };

export const shots = [
  {
    // Before the sun: mist in the valley, and somebody's smoke.
    name: 'dawn',
    seconds: 6,
    T: 0.035,
    sky: 'fair',
    from: g => facing(UNDERBOUGH, node(g, 'vale:underbough')),
    ease: 'even',
    hand: 0,
    stop: 11,
    grade: 'gold',
    cam: [
      { at: [0, 16, -20], look: [0, -70, -760], fov: 42 },
      { at: [0, 9, -75], look: [60, -78, -760], fov: 40 },
    ],
  },
  {
    // Boots on the path.
    name: 'boots',
    seconds: 2.6,
    T: 0.11,
    sky: 'fair',
    alone: true,
    ...along([-1170, 3520], [-1100, 3520]),
    pace: 1.15,
    ease: 'even',
    hand: 0.7,
    stop: 1.8,
    low: 0.14,
    warm: 40,
    grade: 'gold',
    cam: [
      { on: 'hero', part: 0.32, size: 0.95, side: 128, rise: 3, fov: 30, frame: [0.1, -0.1] },
      { on: 'hero', part: 0.32, size: 0.85, side: 96, rise: 3, fov: 30, frame: [-0.1, -0.1] },
    ],
  },
  {
    // Beside him through the wood, with the trees going by.
    name: 'path',
    seconds: 4.6,
    T: 0.11,
    sky: 'fair',
    alone: true,
    ...along([-1160, 3520], [-1090, 3520]),
    pace: 1.15,
    ease: 'even',
    hand: 0.6,
    stop: 2,
    warm: 60,
    grade: 'gold',
    cam: move.track({
      on: 'hero',
      size: 2.2,
      part: 1.05,
      side: -72,
      drift: 34,
      rise: 2,
      fov: 26,
      frame: [-0.25, 0],
    }),
  },
  {
    // He looks up into the leaves.
    name: 'face',
    seconds: 3,
    T: 0.11,
    sky: 'fair',
    alone: true,
    ...along([-1150, 3520], [-1080, 3520]),
    pace: 1.0,
    ease: 'even',
    hand: 0.6,
    stop: 1.6,
    warm: 40,
    grade: 'gold',
    cam: move.push({
      on: 'hero',
      size: 0.85,
      by: 0.75,
      part: 'face',
      side: 38,
      rise: 1,
      fov: 17,
      frame: [0.28, 0.05],
    }),
  },
  {
    // Away into the light between the trunks.
    name: 'deep',
    seconds: 5.5,
    T: 0.1,
    sky: 'fair',
    alone: true,
    ...along([-1840, 4020], [-1840, 3940]),
    pace: 1.15,
    ease: 'soft',
    hand: 0.3,
    stop: 4,
    warm: 90,
    grade: 'gold',
    cam: [
      { on: 'hero', part: 'chest', size: 2.4, side: 168, rise: 3, fov: 34 },
      { on: 'hero', part: 'chest', size: 9, side: 176, rise: 12, fov: 34, frame: [0, -0.15] },
    ],
  },
  {
    // Deer, a long way off, through a long lens.
    name: 'deer',
    seconds: 4,
    T: 0.27,
    sky: 'fair',
    from: g => {
      g.places
        .find(p => p.id === 'wood')
        .list.find(s => s[0].includes('deer'))[1]();
      const p = { x: g.st.x, z: g.st.z };
      let one = null,
        near = 1e9;
      for (const h of g.woods.beasts.herds.values())
        for (const q of h.list) {
          const d = Math.hypot(q.x - p.x, q.z - p.z);
          if (d < near && q.role !== 'calf') [near, one, now.herd] = [d, q, h];
        }
      // From wherever there is neither a rise nor a tree between them and the lens.
      let u = null,
        least = 1e9;
      for (let k = 0; k < 48; k++) {
        const a = (k * Math.PI) / 24,
          v = [Math.sin(a), Math.cos(a)],
          at = r => [one.x + v[0] * r, one.z + v[1] * r],
          y = g.sample(...at(18)) + 2.1,
          foot = g.sample(one.x, one.z) + 0.6;
        let bad = Math.max(0, Math.abs(y - foot - 1.5) - 1.5);
        for (let r = 3; r < 21; r += 1.5) {
          const [x, z] = at(r);
          bad +=
            4 * Math.max(0, g.sample(x, z) + 0.7 - (foot + ((y - foot) * r) / 18)) +
            3 * g.walls(x, z, 0.9).length;
        }
        if (bad < least) [least, u] = [bad, v];
      }
      now.deer = one;
      unafraid();
      return { x: one.x + u[0] * 46, z: one.z + u[1] * 46, yaw: Math.atan2(u[0], u[1]) };
    },
    who: true,
    each: unafraid,
    low: 2.1,
    bright: 1.05,
    grade: 'gold',
    cast: {
      deer: g => () => ({ ...now.deer, y: g.sample(now.deer.x, now.deer.z), yaw: 0, tall: 1, sit: 0 }),
    },
    ease: 'even',
    hand: 0.8,
    stop: 2,
    cam: [
      { at: [0.4, 2.3, -28], look: ['deer', 1.05], fov: 18, frame: [0.3, 0] },
      { at: [-0.8, 2.6, -28.4], look: ['deer', 1.05], fov: 15, frame: [0.22, 0] },
    ],
  },
  {
    // Over the last rise, and the valley opens.
    name: 'crest',
    seconds: 7.5,
    T: 0.1,
    sky: 'fair',
    from: g => facing(UNDERBOUGH, node(g, 'vale:underbough')),
    walk: [
      [0, 13],
      [0, 7],
      [0, 1],
    ],
    pace: 1.2,
    low: 1.9,
    ease: 'soft',
    hand: 0.3,
    stop: 8,
    grade: 'gold',
    cam: [
      { on: 'hero', part: 'chest', size: 2.1, side: 160, rise: 6, fov: 36, frame: [0.1, 0] },
      { t: 0.45, on: 'hero', part: 'chest', size: 4.5, side: 172, rise: 12, fov: 40, frame: [0.05, -0.1] },
      { on: 'hero', part: 'chest', size: 15, side: 186, rise: 17, fov: 46, frame: [0, -0.35] },
    ],
    fixed: true,
  },
  {
    // Market day in Hartholm.
    name: 'market',
    seconds: 3.4,
    T: 0.16,
    sky: 'fair',
    from: g => {
      const n = Math.round((2.6 * 44) / 6.2831853 - 0.5),
        m = n % 2 ? -1 : 1,
        [a, b] = [stall(g, 97 + m, -0.052), stall(g, 97 + m, -0.03)];
      now.side = m;
      return { x: a[0], z: a[1], yaw: Math.atan2(a[0] - b[0], a[1] - b[1]) };
    },
    walk: (g, d) =>
      [
        stall(g, 97 + now.side, -0.052),
        stall(g, 97 + now.side, -0.03),
        stall(g, 97 + now.side * 0.9, -0.005),
      ].map(p => inside(d.frame, p)),
    pace: 1.3,
    set: g => (now.took = false),
    each: (g, t) => {
      if (t > 2.9 && !now.took) {
        now.took = true;
        g.one.play('pickup-table');
      }
    },
    ease: 'even',
    hand: 0.7,
    stop: 2.4,
    cam: (g, d) => {
      const m = now.side,
        o = inside(d.frame, stall(g, 97 + m * 4.2, 0.055)),
        p = inside(d.frame, stall(g, 97 + m * 2.5, 0.031));
      return [
        { at: [o[0], 1.65, o[1]], look: ['hero', 'chest'], fov: 40 },
        { at: [p[0], 1.5, p[1]], look: ['hero', 'chest'], fov: 32 },
      ];
    },
  },
  {
    // Over the counter.
    name: 'trade',
    seconds: 3.4,
    T: 0.16,
    sky: 'fair',
    from: g => {
      const n = Math.round((2.6 * 44) / 6.2831853 - 0.5),
        m = n % 2 ? -1 : 1,
        [a, b] = [stall(g, 97 + m * 1.2), stall(g, 97 - m)];
      now.side = m;
      now.took = false;
      return { x: a[0], z: a[1], yaw: Math.atan2(a[0] - b[0], a[1] - b[1]) };
    },
    who: true,
    each: (g, t) => {
      if (t > 0.7 && !now.took) {
        now.took = true;
        g.one.play('pickup-table');
      }
    },
    ease: 'even',
    hand: 0.6,
    stop: 1.8,
    grade: 'gold',
    fixed: true,
    cam: [
      { on: 'hero', part: 1.38, size: 2.0, side: 30, rise: 4, fov: 24, frame: [0.25, 0] },
      { on: 'hero', part: 1.42, size: 1.25, side: 18, rise: 2, fov: 24, frame: [0.2, 0] },
    ],
  },
  {
    // A hand with the harvest, for his supper.
    name: 'farm',
    seconds: 4.5,
    T: 0.5,
    sky: 'fair',
    from: g => {
      const o = sites.find(o => o.id === FARM),
        f = o.fields[0];
      return { x: o.x + f.x, z: o.z + f.z, yaw: f.yaw + 2.2 };
    },
    who: true,
    set: g => g.errands.put('hire', { farm: FARM, done: 3, day: g.date() }),
    end: g => g.errands.put('hire', null),
    each: g => {
      if (!g.one.act) g.one.play('farm-harvest');
    },
    ease: 'even',
    hand: 0.6,
    stop: 2.8,
    warm: 40,
    grade: 'gold',
    cam: [
      { on: 'hero', part: 0.85, size: 2.3, side: -52, rise: 9, fov: 28, frame: [-0.2, 0] },
      { on: 'hero', part: 0.9, size: 1.6, side: -30, rise: 7, fov: 28, frame: [-0.15, 0] },
    ],
  },
  {
    // And the supper.
    name: 'supper',
    seconds: 4.5,
    T: 0.575,
    sky: 'fair',
    from: g => {
      const n = node(g, FARM),
        h = hire(g),
        q = h.pot(n),
        a = n.yaw + 1;
      g.visit({ ...h.at(n, -3, -2), yaw: 0, pitch: 0 });
      for (let i = 0; i < 30; i++) g.update(0.05);
      const { people } = g.roads.world.s,
        id = 69999, // somebody of the farm, who sits down with him (js/hire.js)
        p = (people[id] ??= { id, name: 'Edda', sex: 'f', folk: g.roads.trade.s.nodes[n.id].side, job: 'farmer', home: null, health: 1, bold: 0.4, born: -40, grudge: {}, parents: [] }); // prettier-ignore
      g.errands.put('hire', { farm: n.id, name: p.name, id, folk: p.folk, done: 8, day: g.date() });
      return { x: q.x + Math.sin(a) * 1.7, z: q.z + Math.cos(a) * 1.7, yaw: a };
    },
    who: true,
    set: g => {
      g.roads.works.wait = 0;
      sit(g);
    },
    each: sit,
    end: g => g.errands.put('hire', null),
    ease: 'even',
    hand: 0.5,
    stop: 2.4,
    warm: 40,
    grade: 'gold',
    bright: 1.3,
    cam: (g, d) => {
      const n = node(g, FARM),
        h = hire(g),
        c = h.at(n, -2.4, -4.9),
        q = h.pot(n),
        a = inside(d.frame, [c.x, c.z]),
        b = inside(d.frame, [q.x, q.z]),
        near = k => [a[0] + (b[0] - a[0]) * k, 1.2 - 0.3 * k, a[1] + (b[1] - a[1]) * k];
      return [
        { at: near(0.3), look: [b[0] * 0.5, 0.65, b[1] * 0.5], fov: 40 },
        { at: near(0.42), look: [b[0] * 0.45, 0.7, b[1] * 0.45], fov: 42 },
      ];
    },
  },
  {
    // Four hundred metres above Hartholm.
    name: 'ridge',
    seconds: 8,
    T: 0.4,
    sky: 'clear',
    from: () => facing(HARTHOLM, { x: -1800, z: 2700 }),
    who: true,
    set: (g, d) => {
      d.step(0.05, true);
      const c = g.cities[1];
      for (let i = 0; i < 4000 && !c.built; i++) c.prepare();
    },
    ease: 'soft',
    hand: 0.15,
    stop: 11,
    warm: 20,
    cam: [
      { at: [-0.9, 1.75, 2.2], look: [0, 0.9, -12], fov: 36 },
      { t: 0.4, at: [-2.4, 2.6, 5], look: [0, -2, -30], fov: 40 },
      { at: [-5.5, 6.5, 14], look: [0, -14, -60], fov: 38 },
    ],
  },
  {
    // The tent is up and the light is going.
    name: 'camp',
    seconds: 5.5,
    T: 0.64,
    sky: 'fair',
    from: () => CAMP,
    who: true,
    set: g => {
      camp(g);
      now.bats = g.woods.wild.put('bats', CAMP.x - 2.5, g.st.y + 4, 698.4, 0, { many: 14, r: 5 });
    },
    end: g => {
      g.st.tent = 1; // he takes it along
      g.woods.wild.take(now.bats);
    },
    each: sit,
    ease: 'even',
    hand: 0.3,
    stop: 4,
    warm: 40,
    cam: [key([6.4, 1.25, -0.6], [-0.6, 0.75, -1.2], 40), key([4.4, 0.95, 0], [-0.6, 0.75, -1.1], 35)],
  },
  {
    // His face in the firelight. Something howls, a long way off.
    name: 'embers',
    seconds: 4.5,
    T: 0.8,
    sky: 'clear',
    from: () => CAMP,
    who: true,
    set: camp,
    end: g => (g.st.tent = 1), // he takes it along
    each: sit,
    ease: 'even',
    hand: 0.4,
    stop: 1.8,
    warm: 40,
    grade: 'night',
    cam: [key([2.2, 1.15, -2.3], [0, 0.72, 0.1], 26), key([1.7, 1.1, -2.1], [0, 0.78, 0.1], 22)],
  },
  {
    // Somebody else is awake.
    name: 'owl',
    seconds: 3.4,
    T: 0.8,
    sky: 'clear',
    from: () => CAMP,
    who: true,
    set: (g, d) => {
      camp(g);
      const fire = [CAMP.x, 698.1],
        l = g.grove
          .about(CAMP.x, 700, 60)
          .map(t => [Math.hypot(t.x - fire[0], t.z - fire[1]), g.grove.bough(t, 2.6, 8)])
          .filter(([r, p]) => p && r > 12)
          .sort((a, b) => a[0] - b[0]),
        p = l[0][1],
        r = Math.hypot(p.x - fire[0], p.z - fire[1]);
      now.owl = g.woods.wild.put('owl', p.x, p.y, p.z, p.way);
      now.perch = { ...p, u: [(p.x - fire[0]) / r, (p.z - fire[1]) / r] };
      const { u } = now.perch,
        at = (m, up, side) => [
          ...inside(d.frame, [p.x + u[0] * m - u[1] * side, p.z + u[1] * m + u[0] * side]).toSpliced(
            1,
            0,
            p.y + up - d.frame.y,
          ),
        ];
      d.keys = [
        { at: at(2.6, 0.35, 0.5), look: at(0, 0.18, 0.2), fov: 20 },
        { at: at(2.3, 0.3, 0.2), look: at(0, 0.18, 0.15), fov: 18 },
      ];
    },
    each: (g, t) => {
      sit(g);
      const { u } = now.perch,
        to = Math.atan2(-u[0], -u[1]) - now.perch.way;
      now.owl.turn = t > 1.3 ? to : 0;
    },
    end: g => {
      g.st.tent = 1;
      g.woods.wild.take(now.owl);
    },
    ease: 'even',
    hand: 0.3,
    stop: 2,
    warm: 30,
    grade: 'night',
    bright: 1.7,
    cam: [
      { at: [0, 5, 10], look: [0, 1, 0], fov: 20 },
      { at: [0, 5, 10], look: [0, 1, 0], fov: 20 },
    ],
  },
  {
    // The night goes over him.
    name: 'lapse',
    seconds: 9,
    T: [0.6, 0.93],
    sky: 'clear',
    from: () => CAMP,
    who: true,
    set: camp,
    end: g => (g.st.tent = 1), // he takes it along
    each: sit,
    rush: 0.5,
    ease: 'soft',
    hand: 0,
    stop: 8,
    warm: 30,
    grade: 'night',
    cam: [key([8, 1, 4], [0, 3.2, -2.5], 52), key([8.6, 1.3, 4.7], [0, 4.6, -2.5], 54)],
  },
  {
    // Morning, and on.
    name: 'leave',
    seconds: 8,
    T: 0.12,
    sky: 'fair',
    alone: true,
    ...along([142, 770], [139, 755], [137, 741], [136, 726], [136, 718], [137, 703]),
    pace: 1.2,
    ease: 'soft',
    hand: 0.2,
    stop: 8,
    warm: 30,
    grade: 'gold',
    fixed: true,
    cam: [
      { on: 'hero', part: 'chest', size: 2.4, side: 192, rise: 3, fov: 38 },
      { t: 0.45, on: 'hero', part: 'chest', size: 6, side: 186, rise: 14, fov: 40, frame: [0, -0.15] },
      { on: 'hero', part: 'chest', size: 34, side: 180, rise: 24, fov: 46, frame: [0, -0.4] },
    ],
  },
];

export const cut = {
  fade: { boots: 0.8, crest: 0.5, supper: 0.5, ridge: 0.8, camp: 1, lapse: 0.8, leave: 1.2 },
  in: 1.5,
  out: 2.5,
  words: [{ text: 'T H E   T R A V E L E R', size: 0.085, y: 0.44, from: 1.8, to: 5.2, in: 1.2, out: 0.9 }],
};
export const title = 'The Traveler';
export const sound = () => import('./sound/traveler.js');
export const credits = [
  'Guitar, violin and cello: recordings from tonejs-instruments by Nicholaus P. Brosowsky, CC BY 3.0, tuned and filtered',
  'Sounds: Kenney and authors on OpenGameArt and Freesound, CC0',
];

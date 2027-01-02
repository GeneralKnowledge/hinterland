// The country: every land, which of them are awake, and all their people as one crowd.
import { smooth } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { Quality } from 'base/quality.js';
import { swept } from 'base/things.js';
import { StormRing } from 'base/stormring.js';
import { builtNear } from 'desert/js/world.js';
import { realmsNear, realm, mine as realmAt, SIZE as REALM } from 'ashlar/js/realm.js';
import { shiresNear, shire, mine as shireAt, SIZE as SHIRE } from 'weald/js/shire.js';
import { shares, reach, ERG, ASHLAR, VERDURE, WEALD, LAKE, RING, CITIES } from '../lands.js';
import { sample, clock as dunes, counted, dunesOn } from '../map.js';
import { OldDesert } from '../old-desert.js';
import { Sands, Valley, Forest, DAY } from '../peoples.js';
import { City } from '../city.js';
import { Wayfarers } from '../wayfarers.js';
import { Homesteads } from '../homesteads.js';
import { tidy } from '../steading.js';
import { swept as innyard } from '../crossings.js';
import { swept as walled } from '../schoolplots.js';
import { pastured } from '../homesteads/bounds.js';
import { cities as sites } from '../cities.js';
import { FUEL } from 'base/gathered.js';
import { felled, carried } from '../grows.js';
import { Ripples } from 'base/ripples.js';
import { Outskirts, nobody, taken } from '../outskirts.js';
import { Arena } from '../arena.js';
import { Schoolyards } from '../schoolyard.js';
import { within } from 'base/blocks.js';

export const FAR = TOUCH ? [1500, 620] : [1900, 900]; // how far off trees are drawn, in the valley and elsewhere
const yarded = (x, z, by) => innyard(x, z, by) || walled(x, z, by);
const WAIT = 900; // metres to a city beyond which nobody waits for it when a game begins
const LOW = 1500; // higher up than this, houses and whoever lives in them are too small to be seen

export function country(g) {
  const { stage, st, sound, weather, air, plants, grove, look } = g,
    { eye, U } = stage;
  let looking = 0,
    landT = 0,
    share = [0, 0, 0, 1];

  // What whoever walks goes round (base/aside.js): trees and what lies about, not houses, whose doors people know.
  stage.inWay = (x, z, r) =>
    grove.around(x, z, r).concat(
      [sands, woods, edge].flatMap(p => p.things.around(x, z, r)),
      edge.habitats.around(x, z, r),
    );
  // And what nobody gets through who fights or is shoved (base/stops.js), houses too.
  stage.walls = (x, z, r) => g.walls(x, z, r);
  stage.laid = true; // whoever dies stays where they fell: js/fallen.js
  // And who is about besides people, whom they find their way round as they do round each other (base/weave.js): whoever is playing, and carts.
  // What each is called there is put together once, not in every picture.
  const called = new Map();
  const call = (name, id) => {
    let m = called.get(name);
    if (!m || m.size > 5000) called.set(name, (m = new Map()));
    let k = m.get(id);
    if (!k) m.set(id, (k = `${name} ${id}`));
    return k;
  };
  stage.others = me => {
    const l = [{ id: 'you', x: st.x, z: st.z, r: 0.3 }].concat(g.haulage?.about ?? []);
    for (const p of folk())
      if (p.people !== me) for (const o of p.people.list) if (o.d < 40 && !o.dead) l.push({ id: call(p.name, o.id), x: o.x, z: o.z, r: 0.27 }); // prettier-ignore
    return l;
  };
  // Whoever has men marching through a street puts them here, as base/makeway.js wants them: everybody makes way for them, in whichever part they live.
  g.marches = [];
  stage.marches = () => g.marches.flatMap(f => f());
  // Asked for the same places over and over, so what stands where is kept for a while, by half metres.
  const wall = new Map();
  let since = 0;
  stage.inWall = (x, y, z) => {
    if (Math.abs(stage.frame - since) > 600 || wall.size > 20000) {
      wall.clear();
      since = stage.frame;
    }
    const k = (Math.round(x * 2) * 2 ** 20 + Math.round(z * 2)) * 2 ** 12 + Math.round(y / 2); // one number for the three
    let v = wall.get(k);
    if (v === undefined) {
      const p = { x: Math.round(x * 2) / 2, y, z: Math.round(z * 2) / 2 };
      wall.set(
        k,
        (v = g
          .walls(p.x, p.z, 1)
          .some(e => !e.tree && e.solids && [0.6, 1.5].some(h => within(e.solids, e.d, p.x, y + h, p.z)))),
      );
    }
    return v;
  };
  // Tables, stalls, boards and casks near a place: what is higher than a step and no higher than somebody's chest. By squares of two metres, kept as long.
  const tables = new Map(),
    NONE = [];
  let laid = 0;
  stage.low = (x, z, y) => {
    if (Math.abs(stage.frame - laid) > 300) {
      tables.clear();
      laid = stage.frame;
    }
    const X = Math.floor(x / 2),
      Z = Math.floor(z / 2),
      k = X * 2 ** 22 + Z;
    let l = tables.get(k);
    if (!l) {
      l = NONE;
      for (const e of g.walls(X * 2 + 1, Z * 2 + 1, 2))
        if (!e.tree && e.solids)
          for (const q of e.solids) {
            if (q.hi[1] - q.lo[1] < 0.02 || q.hi[1] + e.d.y < y + 0.4 || q.hi[1] + e.d.y > y + 1.4 || q.lo[1] + e.d.y > y + 1.1) continue; // prettier-ignore
            const c = Math.cos(e.d.yaw),
              s = Math.sin(e.d.yaw),
              mx = (q.lo[0] + q.hi[0]) / 2,
              mz = (q.lo[2] + q.hi[2]) / 2,
              far = Math.hypot(q.hi[0] - q.lo[0], q.hi[2] - q.lo[2]) / 2 + 1.7;
            if (Math.hypot(e.d.x + mx * c + mz * s - X * 2 - 1, e.d.z - mx * s + mz * c - Z * 2 - 1) > far)
              continue;
            if (l === NONE) l = [];
            l.push({ x: e.d.x, z: e.d.z, c, s, x0: q.lo[0], x1: q.hi[0], z0: q.lo[2], z1: q.hi[2] });
          }
      tables.set(k, l);
    }
    return l;
  };

  const ring = new StormRing(stage, { ...RING, y: sample(RING.x, RING.z) }, { bolts: weather.bolts, sound });
  air.ring = ring;
  const old = new OldDesert(g),
    sands = new Sands(g),
    vale = new Valley(g),
    woods = new Forest(g),
    cities = CITIES.map(c => new City(g, { day: DAY, id: c.id })),
    roads = new Wayfarers(g, { day: DAY }),
    here = p => p.stage.on,
    villages = () => [sands, vale, woods].filter(here).flatMap(p => p.villages),
    edge = new Outskirts(g, villages, DAY),
    farms = new Homesteads(g, { day: DAY, roads }),
    arena = new Arena(g, edge.homes, DAY),
    schools = new Schoolyards(g, edge.homes, DAY), // the houses that keep fighters, before the cities
    peopled = [sands, vale, woods, ...cities, roads, edge, farms, arena, schools],
    folk = () => peopled.filter(here),
    inside = () => old.deep || vale.rooms.now,
    lift = () => (g.flight?.on ? g.flight.lift : 0);

  // Each land, and whether anybody is near enough for it to be awake.
  const high = CITIES.map(c => sample(c.x, c.z));
  const near = new Map([
    [
      old,
      () => builtNear(eye.x, eye.z, 2600, lift() ? 17000 : 7000).length > 0 || reach(eye.x, eye.z)[ERG] > 0,
    ],
    [
      sands,
      () => lift() < LOW && (reach(eye.x, eye.z)[ASHLAR] > 0 || realmsNear(eye.x, eye.z, 1700).length > 0),
    ],
    [
      vale,
      () => {
        const r = lift() * 5;
        return Math.abs(eye.x) < 2600 + r && eye.z > -4200 - r && eye.z < LAKE.z + 1500 + r;
      },
    ],
    [
      woods,
      () => lift() < LOW && (reach(eye.x, eye.z)[WEALD] > 0 || shiresNear(eye.x, eye.z, 1100).length > 0),
    ],
    ...cities.map((c, i) => [
      c,
      () =>
        Math.hypot(eye.x - CITIES[i].x, eye.z - CITIES[i].z) <
        (stage.wilderness && !c.built
          ? sites[c.name].most + 400
          : (i ? 1500 : 3400) + 2 * Math.max(lift(), eye.y - high[i] - 60)), // from a mountain it is seen from further off
    ]),
    [roads, () => lift() < LOW],
    [edge, () => lift() < 700],
    [farms, () => lift() < 700],
    [arena, () => arena.on],
    [schools, () => lift() < LOW && schools.close],
    [ring, () => Math.hypot(eye.x - RING.x, eye.z - RING.z) < 5000 + 2 * lift()],
  ]);
  const lands = [...near.keys()];
  counted.of = id => roads.trade?.s.nodes[id]?.folk ?? null;
  felled.test = (x, z, r) =>
    edge.outside.stumps(x, z) ||
    edge.outside.test(x, z, r) ||
    g.brothers?.test(x, z, r) ||
    g.fallen?.holds(x, z);
  taken.test = (x, z) => tidy(x, z) || pastured(x, z) || yarded(x, z, 4) || g.fallen?.holds(x, z);
  swept.test = (x, z, kind) =>
    (FUEL.has(kind) && carried(x, z)) ||
    tidy(x, z) ||
    pastured(x, z) ||
    yarded(x, z) ||
    edge.outside.test(x, z, 1.4);
  // Nobody lives alone right beside a city, a farm on the road or a gang.
  nobody.test = (x, z) =>
    CITIES.some(
      c => Math.hypot(x - c.x, z - c.z) < sites[c.id].most + 25 && sites[c.id].outside(x - c.x, z - c.z) < 14,
    ) ||
    roads.set.lairs.some(l => Math.hypot(l[0] - x, l[1] - z) < 28) ||
    yarded(x, z, 12);

  // The country ahead is drawn up a square at a time before anybody gets there: several at once would be felt.
  const drawn = new Set();
  function ahead() {
    for (const [name, size, mine, make] of [
      ['a', REALM, realmAt, realm],
      ['w', SHIRE, shireAt, shire],
    ]) {
      let next = null,
        d = 4300;
      const u = Math.floor(eye.x / size),
        v = Math.floor(eye.z / size);
      for (let i = u - 2; i <= u + 2; i++)
        for (let j = v - 2; j <= v + 2; j++) {
          const q = Math.hypot(
            Math.max(0, i * size - eye.x, eye.x - (i + 1) * size),
            Math.max(0, j * size - eye.z, eye.z - (j + 1) * size),
          );
          if (q < d && !drawn.has(name + i + ',' + j)) {
            d = q;
            next = [i, j];
          }
        }
      if (!next) continue;
      if (drawn.size > 60) drawn.clear();
      drawn.add(name + next);
      if (mine(...next)) return make(...next);
    }
  }
  function wake(dt, all) {
    share = [...shares(eye.x, eye.z)];
    if (((looking -= dt) > 0 && !all) || inside()) return;
    looking = 0.7;
    if (!all && lift() < LOW) ahead();
    for (const [p, wanted] of near) {
      const on = wanted();
      if (on === here(p)) continue;
      p.stage.show(on);
      if (!on) p.hide?.();
    }
    const wide = reach(eye.x, eye.z),
      b = Math.min(
        1,
        share[VERDURE] / (share[VERDURE] + share[WEALD] + 1e-6) + smooth(0.02, 0.4, wide[VERDURE]),
      );
    grove.far = FAR[1] + (FAR[0] - FAR[1]) * b;
    U.uTurf.value.x = grove.far * 0.91;
    plants.share(share, quality.now('plants'));
    if (reach(eye.x, eye.z)[ERG] > 0) landT = dunesOn(st.T); // dunes only stir for somebody who can see them
  }
  // all: everything at once; 'near': all but a city far off, which is built little by little while somebody already walks (a whole city takes many seconds).
  const far = p => cities.includes(p) && Math.hypot(p.at.x - eye.x, p.at.z - eye.z) > WAIT,
    whole = (p, all) => (all === 'near' ? !far(p) : all);
  function tend(dt, all) {
    if (old.on && (all || stage.frame % 20 === 0)) old.tend(!!all, share[ERG]);
    for (const p of folk()) p.tend(dt, whole(p, all));
    if (here(woods)) g.cult.tend(dt, all);
  }
  // Everything round the eye at once, for somebody who has just been put down there.
  // again: somebody has only just been put here, so the ground is there unless it has changed.
  function arrive(again = false, all = true) {
    if (reach(eye.x, eye.z)[ERG] > 0) landT = dunesOn(st.T);
    dunes.T = landT;
    wake(0, true);
    if (!again || !stage.clip.stands(eye.x, eye.z, landT)) stage.settle(landT);
    tend(0, all);
  }
  // Before a game begins: the days everybody has behind them are lived a little at a time, so that the page never stands still.
  function* open(all = true) {
    landT = dunes.T = reach(eye.x, eye.z)[ERG] > 0 ? dunesOn(st.T) : 0;
    yield* vale.build();
    stage.mark('ruins');
    wake(0, true);
    for (const p of folk()) p.prepare();
    const wait = () => folk().filter(p => !p.ready && whole(p, all));
    for (let i = 0; i < 9000 && wait().length; i++) {
      for (const p of wait()) p.prepare();
      yield;
    }
    stage.mark('people');
    for (const p of [vale, woods]) if (here(p)) p.homes.ground();
    for (let l = 0; l < stage.clip.lv.length; l++) {
      stage.settle(landT, l);
      yield;
    }
    stage.mark('ground');
  }
  // Houses have been put up or taken away: the ground under them is drawn again, and the wood round them.
  function redraw(homes, now) {
    if (now) stage.settle(landT);
    else stage.clip.stale();
    for (const h of homes) if (Math.hypot(h.x - eye.x, h.z - eye.z) < 2000) grove.renew(h.x, h.z, 95);
  }
  // Every fight is over.
  function hush() {
    for (const p of peopled) {
      if (!p.people.laid) p.people.lying.length = 0;
      p.people.fray.clear();
    }
  }
  function later(days) {
    st.T += days;
    for (const p of peopled) p.advance();
  }

  // Everybody within reach, whichever land they are of, as one crowd: for a fight.
  const crowd = {
    marks(...a) {
      const l = folk().flatMap(p => p.people.marks(...a));
      l.push(
        ...g.smalls.marks(...a),
        ...g.rovers.marks(...a),
        ...g.ibex.marks(...a),
        ...g.marmots.marks(...a),
        ...g.pigeons.marks(...a),
      );
      if (here(woods)) l.push(...woods.beasts.marks(...a));
      l.push(...g.edge.watering.herd.marks(...a));
      for (const p of [woods, vale]) if (here(p)) l.push(...p.wild.marks(...a));
      return l;
    },
    struck(...a) {
      const of = a[4]?.of;
      for (const p of folk()) {
        if (of && of !== p.people) continue;
        const r = p.people.struck(...a);
        if (r) return r;
      }
      const b = here(woods) && (!of || of === woods.beasts) && woods.beasts.struck(...a);
      const w =
        !b &&
        (((!of || of === g.edge.watering.herd) && g.edge.watering.herd.struck(...a)) ||
          [woods, vale].reduce(
            (hit, p) => hit || (here(p) && (!of || of === p.wild) && p.wild.struck(...a)),
            null,
          ) ||
          ((!of || of === g.rovers) && g.rovers.struck(...a)) ||
          ((!of || of === g.ibex) && g.ibex.struck(...a)) ||
          ((!of || of === g.marmots) && g.marmots.struck(...a)) ||
          (of === g.pigeons && g.pigeons.struck(...a)) ||
          ((!of || of === g.smalls) && g.smalls.struck(...a)));
      if (w) {
        sound.thud(0.6);
        return { beast: w };
      }
      if (b) {
        sound.thud(0.6);
        if (b.fall && b.kind === 'wolf') g.hint('The others will think about that.', 4);
        return { beast: b };
      }
      const y = !of && g.yard.struck(...a);
      if (y) {
        sound.thud(0.5);
        return { beast: y };
      }
    },
    warn(mark, ...a) {
      mark.of?.warn?.(mark, ...a);
    },
    reaches: (mark, ...a) => mark.of?.reaches?.(mark, ...a) ?? 0,
    touch(...a) {
      let best = null;
      for (const p of folk()) {
        const r = p.people.touch(...a);
        if (r && r.hit.k < (best?.hit.k ?? 9)) best = r;
      }
      return best;
    },
    tackled: (mark, ...a) => mark.of?.tackled?.(mark, ...a),
    pushed: (mark, ...a) => mark.of?.pushed?.(mark, ...a),
    stagger(o) {
      for (const p of folk()) p.people.stagger(o);
    },
    get hunted() {
      return folk().reduce((n, p) => n + (p.people.hunted || 0), 0);
    },
    get list() {
      return folk().flatMap(p => p.people.list);
    },
    get lying() {
      return folk().flatMap(p => p.people.lying.map(l => ({ __proto__: l, of: p })));
    },
    // what has fallen out of somebody's hands: { of: whose list it is in, it }
    get dropped() {
      return folk().flatMap(p => p.people.pieces.list.filter(o => o.thing && !o.broken).map(it => ({ of: p.people.pieces, it }))); // prettier-ignore
    },
    set stops(f) {
      for (const p of peopled) p.people.stops = f;
    },
    fray: { clear: hush },
    clear: hush,
    set onBlow(f) {
      for (const p of peopled) p.people.onBlow = f;
    },
    set onPushed(f) {
      for (const p of peopled) p.people.onPushed = f;
    },
    set onClash(f) {
      for (const p of peopled) p.people.onClash = f;
    },
    set onWind(f) {
      for (const p of peopled) p.people.onWind = f;
    },
    set onLoose(f) {
      for (const p of peopled) p.people.onLoose = f;
    },
    set sees(f) {
      for (const p of peopled) p.people.sees = f;
    },
    set guarded(f) {
      for (const p of peopled) p.people.guarded = f;
    },
    set solidOf(f) {
      for (const p of peopled) p.people.solidOf = f;
    },
    set wearOf(f) {
      for (const p of peopled) p.people.wearOf = f;
    },
    // somebody has hold of what whoever is playing has in the hand (base/grapple.js)
    set me(f) {
      for (const p of peopled) p.people.me = f;
    },
    set onHeld(f) {
      for (const p of peopled) p.people.onHeld = f;
    },
    // and several who have them by the arms (base/piles.js)
    set onPiled(f) {
      for (const p of peopled) p.people.onPiled = f;
    },
    set onSeized(f) {
      for (const p of peopled) p.people.onSeized = f;
    },
    set onMeet(f) {
      for (const p of peopled) p.people.onMeet = f;
    },
  };

  // Water that is stirred by whoever is in it, near the eye, and by the stones that stand in brooks.
  stage.ripples = new Ripples(stage);
  stage.ripples.rocks = (x, z, r) => edge.habitats.near('stream', x, z, r);
  stage.glass = 1;

  const quality = new Quality(
    stage,
    {
      plants: v => {
        plants.share(share, v);
        for (const p of peopled) p.amount(v);
        ring.amount(v);
        if (g.under) g.under.amount = v;
        grove.amount = 0.45 + 0.55 * v;
        grove.near = 25 + 28 * v;
        grove.mid = 90 + 65 * v;
      },
      shadows: v => stage.shadowSize(v),
      clouds: v => {
        for (const p of peopled) p.clouds(v);
        air.shafts.mesh.material.visible = v > 0.35;
      },
    },
    { start: TOUCH ? 'medium' : 'high' },
  );

  // The nearest fire lights the ground, the grass and the trunks round it, whoever lit it.
  stage.ember = e => {
    let best = null,
      d = 130;
    if (!inside())
      for (const p of folk()) {
        const f = p.homes?.fire;
        if (!f) continue;
        const q = Math.hypot(f[0] - e.x, f[2] - e.z);
        if (q < d) {
          d = q;
          best = f;
        }
      }
    return best && [best[0], best[1] + 0.5, best[2], 1 + 3 * look.shade];
  };
  for (const p of peopled) if (p.homes) p.homes.warm = 0.14;

  return {
    ring,
    old,
    sands,
    vale,
    caves: vale.caves, // natural caves, and who may live in them
    woods,
    village: woods.village,
    cities,
    roads,
    edge,
    commons: edge.commons, // what a village, a crossroads and a city street have for everybody
    farms,
    habitats: edge.habitats, // near(kind, x, z, r): where an animal of some kind could live
    arena,
    schools,
    lands,
    peopled,
    here,
    folk,
    villages,
    inside,
    lift,
    wake,
    tend,
    arrive,
    open,
    redraw,
    hush,
    later,
    crowd,
    quality,
    busy: () => crowd.hunted > 0,
    // Does anything that somebody built stand here?
    solid: (x, z, r) => lands.some(p => here(p) && p !== roads && p.around(x, z, r).length > 0),
    get share() {
      return share;
    },
    get landT() {
      return landT;
    }, // the day the dunes are drawn as they lie
  };
}

// What there is to look on at, for watch.js, which says at its top what a scene is made of. A scene shows what is there: whoever is followed is somebody of the
// world with a day of their own, and what is said of them is so. One whose system is missing is not listed (`if`), one that finds nobody is passed over.
import { BOUTS } from '../arena.js';
import { YEAR } from 'base/world.js';
import { hash } from 'base/random.js';
import { loneNear, churchyards } from '../lone.js';
import { shire } from 'weald/js/shire.js';
import { sites as hamlets } from '../steading.js';
import { on, said, CALLED, HOST } from '../meetings.js';
import { LAKE } from '../lands.js';
import { Reel, MARCH, STORM } from './siege.js';
import { SETTLED } from '../settled.js';
import { fallen } from 'base/snow.js';
import { pomp } from 'base/pomp.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  pick = (o, k, or = '') => o[k] ?? or,
  place = (g, name) =>
    g.places
      .flatMap(p => p.list)
      .find(s => s[0].includes(name))?.[1](),
  years = n => `${Math.floor(n)} years old`;

// ---------------------------------------------------------------- somebody who lives alone, or with one other
const HOUSE = { fish: 'hut', hunt: 'cabin', coal: 'camp', mill: 'mill', wheel: 'mill' };
function lone(kind, i, near = LAKE, fits = () => true) {
  return (g, w) => {
    const l = loneNear(near.x, near.z, 9000)
        .filter(o => o.kind === kind && fits(o))
        .sort((a, b) => flat(a, near) - flat(b, near)),
      with2 = o => +(kind === 'fish' && hash(o.k, 6, 1532) < 0.6); // rather where there are two: loners.js, pair()
    for (const o of l.slice(0, 4).sort((a, b) => with2(b) - with2(a))) {
      w.go({ x: o.x + 6, z: o.z + 6 }, 0.1);
      const { loners, lone } = g.edge,
        e = [...lone.values()].find(e => e.o.id === o.id),
        p = e && loners.who(e, i, g.date());
      if (!p) continue;
      const other = loners.pair(e) ? loners.who(e, 1 - i, g.date()) : null;
      return { o, e, p, other, now: () => loners.where(e, i, g.date()), house: HOUSE[kind] };
    }
    return null;
  };
}
const alone = (g, { it }) => {
    const q = it.now();
    if (!q) return null;
    if (q.boat) return it.e.boat ? { x: it.e.boat.x, z: it.e.boat.z, y: it.e.boat.y, yaw: it.e.boat.yaw + Math.PI } : null; // prettier-ignore
    const id = 922 * 1e5 + it.p.id;
    return { ...q, y: g.crowd.list.find(o => o.id === id)?.y };
  },
  // What they are at this moment, as js/loners.js has it.
  AT = { 'chop-wood': 'splitting wood', kneel: 'looking at the ground, at a track perhaps', 'idle-listening': 'standing still and listening', 'shovel-dig': 'raking out what has gone cold' }, // prettier-ignore
  KIND = { hunt: { hammering: 'scraping a hide', 'fixing-kneeling': 'seeing to a snare' }, coal: { hammering: 'sawing a trunk into boards', 'fixing-kneeling': 'patching the stack with earth' }, fish: { hammering: 'hanging up what was caught', 'fixing-kneeling': 'mending a net' }, wheel: { interact: 'at the gate', 'fixing-kneeling': 'seeing to the sacks' } }, // prettier-ignore
  busy = (g, { it }) => {
    const q = it.now();
    if (!q) return `${it.p.name} is indoors.`;
    if (q.boat) return `${it.p.name} is out on the water.`;
    const does = KIND[it.o.kind]?.[q.act] ?? AT[q.act] ?? (q.seat || /sit/.test(q.act ?? '') ? 'sitting down for a while' : q.act ? 'standing about' : 'on the way somewhere'); // prettier-ignore
    return `${it.p.name} is ${does}.`;
  },
  home = (g, { it }) => ({ x: it.o.x, z: it.o.z, yaw: it.o.yaw });

// ---------------------------------------------------------------- a day on which a city buries somebody (js/funerals.js, base/dear.js)
// Day by day through that world until somebody dies there whom it fits: it did happen, or the scene is passed over.
const carried = (fits, most) => (g, w) => {
    const today = () => Math.floor(g.date()),
      next = () => {
        for (const c of g.cities) {
          const R = c.funerals.dear?.s.rites.find(R => R.on >= today() && fits(R));
          if (R) return { c, R };
        }
      };
    let it = next();
    for (let d = 0; d < most && !it; d++) {
      w.until(w.day + 1);
      it = next();
    }
    if (!it) return null;
    w.until(w.day + it.R.on - today());
    w.go(it.c.front('market'), 0.27);
    const F = it.c.funerals;
    F.begins(g.date());
    return F.f ? { ...it, F, f: F.f, b: F.b } : null;
  },
  spoken = (it, g) => {
    const { F, f, R } = it,
      l = F.speech.l,
      n = Math.floor(((F.secs(g.date()) - f.T.says) / f.says) * l.length);
    return l[n] ? `${F.speech.by ? F.speech.by + ': ' : ''}“${l[n]}”` : `${R.name} is lifted down.`;
  },
  // Whoever rules in Hartholm dies today, of nothing in particular. o: they held so much, had so much to spend and were so loved (base/pomp.js), instead of what is so;
  // guests: that many onlookers and no more.
  dies = (o, guests) => (g, w) => {
    const c = g.cities[1];
    w.go(c.front('seat'), 0.02);
    const court = c.trade.court(c.side);
    // while the seat is empty: on, until somebody has it again
    for (let d = 0; d < 20 && !court.ruler; d++) w.until(w.day + 1);
    if (!court.ruler) return null;
    court.c.trust = Math.max(court.c.trust, 0.75); // nobody is to blame
    const R = court.dies(court.ruler) ?? court.dear.s.rites.findLast(R => R.of === 'ruler');
    if (!R) return null;
    R.level = 0;
    if (o) {
      R.pomp = pomp({ of: 'ruler', ...o });
      R.dear = o.dear;
      R.few = o.few;
      R.reigned = o.years ?? R.reigned;
      if (guests) R.pomp.guests = guests;
    }
    w.until(w.day + R.on - Math.floor(g.date()));
    w.go(c.front('market'), 0.3 - 100 / c.secs);
    const F = c.funerals;
    F.begins(g.date());
    return F.f ? { c, R, F, f: F.f, b: F.b } : null;
  },
  people = it => [...it.f.who.values()].filter(q => q.role === 'watch').length.toLocaleString('en'),
  // One burial after another, each on a day of its own: the next one is got ready when it is asked for.
  buries = (o, n) => (g, w) => {
    const { it } = w,
      { c, F } = it;
    if (it.n === n) return;
    it.n = n;
    const now = g.date(),
      on = Math.floor(now) + (now % 1 > 0.12 ? 1 : 0),
      m = o.job && c.folk.filter(m => m.job === o.job && !m.role && !m.p.dead && m.p.born < -45).sort((a, b) => a.i - b.i)[7 + n]; // prettier-ignore
    it.R = F.trial({ ...o, on, m });
    w.day += on - Math.floor(now);
    w.hour(0.3 - 60 / c.secs);
    F.begins(g.date());
    it.f = F.f;
    it.b = F.b;
  },
  ENOUGH = 18, // pictures a second, below which it is no pleasure
  // How many pictures a second there are, as whoever sits before it sees them.
  measures = (g, { it }) => {
    const q = it.rate,
      now = performance.now(),
      dt = (now - q.late) / 1000;
    q.late = now;
    if (dt > 5 || document.hidden || (q.wait -= dt) > 0) return; // they were somewhere else
    q.t += dt;
    q.k++;
    it.found.set(q.n, { all: it.all, fps: q.k / q.t });
  },
  counts = it => {
    const soldiers = [...it.f.who.values()].filter(q => ['front', 'back', 'lines', 'bears'].includes(q.role)).length, // prettier-ignore
      l = [...(it.found?.values() ?? [])],
      o = l.at(-1),
      said = l
        .map(o => `${o.all.toLocaleString('en')}: ${o.fps < 10 ? o.fps.toFixed(1) : Math.round(o.fps)}`)
        .join(', ');
    return `${(it.all ?? 0).toLocaleString('en')} onlookers and ${soldiers} soldiers. ${o ? `Pictures a second: ${said}.` : 'Counting.'}${o && o.fps < ENOUGH ? ' That was too many.' : ''}`; // prettier-ignore
  },
  // t: seconds into it, out of the times of the procession (base/funeral.js), or b: out of those of what came after (base/backlash.js).
  // place: not the coffin but the market from above, or somebody at a window. ready: what has to be done first.
  carry = ({ t, b, say, place, ready, ...o }) => ({
    ...o,
    T(g, w) {
      ready?.(g, w);
      const { it } = w;
      return 0.3 + (b ? it.b.from + b(it.b) : t(it.f)) / it.c.secs;
    },
    who(g, { it }) {
      if (b || place) return null;
      const B = it.f.body(Math.max(0, it.F.secs(g.date())));
      return { x: B.x + it.c.at.x, y: B.y, z: B.z + it.c.at.z, yaw: B.yaw };
    },
    at(g, { it }) {
      if (place === 'window') {
        const l = it.F.mourning.sills,
          q = (it.sill ??= l.find(q => it.c.people.list.some(o => o.act === 'looksout' && Math.hypot(o.x - q.x, o.z - q.z) < 0.5)) ?? l[4]); // prettier-ignore
        return { x: q.x, y: q.y, z: q.z, yaw: q.yaw };
      }
      if (place)
        return { x: it.F.middle[0] + it.c.at.x, z: it.F.middle[1] + it.c.at.z, yaw: it.f.body(0).yaw };
      if (!b) return this.who(g, { it });
      // between what burns and those who stand before it
      const { front: a } = it.b,
        r = Math.max(a.in, (a.in + a.deep / 2 + 6) / 2);
      return { x: a.x + Math.sin(a.yaw) * r + it.c.at.x, z: a.z + Math.cos(a.yaw) * r + it.c.at.z, yaw: a.yaw + Math.PI }; // prettier-ignore
    },
    say: (g, { it }) => say(it, g),
  });

// ---------------------------------------------------------------- two people who run into each other (meetings.js)
const meets = (g, w) => {
    // the first day on which it happens somewhere by daylight
    for (let k = 0; k < 6; k++, w.until(w.day + 1)) {
      const date = Math.floor(g.date());
      // first those who have a pause in the middle of the day: every house that is looked at takes a second or two
      const l = ['wheel', 'coal', 'mill', 'hunt', 'fish'].flatMap(k => loneNear(LAKE.x, LAKE.z, 9000).filter(o => o.kind === k && on(o, date))); // prettier-ignore
      for (const o of l) {
        w.go({ x: o.x + 6, z: o.z + 6 }, 0.1);
        const { loners, lone } = g.edge,
          e = [...lone.values()].find(e => e.o.id === o.id),
          m = e && loners.meeting(e, date);
        if (!m || m.at[0] > 0.55) continue;
        const v = loners.caller(m),
          h = loners.who(e, HOST[o.kind], g.date());
        if (v.dead || !h) continue;
        const part = () => g.date() - date;
        return { o, e, m, v, h, part, now: () => loners.stands(e, m, part()) };
      }
    }
    return null;
  },
  caller = (g, { it }) => ({ ...it.now(), y: g.crowd.list.find(o => o.doing === 'caller')?.y }),
  where = (g, { it }) => ({ x: it.m.p[0], z: it.m.p[1], yaw: it.o.yaw });

// ---------------------------------------------------------------- somebody of the street in a city, by trade or by how they stand
const street = (n, fits) => (g, w) => {
  const c = g.cities[n];
  w.go(c.front('market'), 0.11);
  for (let i = 0; i < 40 && !c.street?.street?.s.way; i++) c.tend(0, true);
  const S = c.street;
  if (!S?.street) return null;
  S.tend(true);
  // of all who fit, the one who is out of doors most, and does most there
  const { s } = S.street,
    out = m =>
      (s.way[m.id] ?? []).reduce(
        (n, [t, , , , act], i, l) =>
          act === 'in'
            ? n
            : n + Math.min(0.65, l[i + 1]?.[0] ?? 1) - Math.min(0.65, t) + (act === 'interact') * 0.1,
        0,
      ),
    m = S.members
      .filter(m => fits(S.street.of(s.people[m.id]), s.people[m.id], S.street))
      .sort((a, b) => out(b) - out(a))[0];
  if (!m) return null;
  return { c, S, m, p: S.street.s.people[m.id], h: S.street.of(S.street.s.people[m.id]) };
};
const inStreet = (g, { it }) => {
    const o = it.S.where(it.m, {});
    return o.hid ? null : { ...o };
  },
  streetDoor = (g, { it }) => {
    const o = it.S.where(it.m, {});
    return { x: o.x, y: o.y, z: o.z, yaw: o.yaw ?? 0 };
  };

// ---------------------------------------------------------------- one of a household outside the towns
const farmer =
  (fits = () => true) =>
  (g, w) => {
    const o = hamlets.filter(o => !o.dry && !o.estate).sort((a, b) => flat(a, LAKE) - flat(b, LAKE));
    for (const site of o.slice(0, 5)) {
      w.go({ x: site.x + 4, z: site.z + 14 }, 0.2);
      const A = g.farms.life.s.at[site.id],
        l = (A?.homes ?? []).filter(h => h.built >= 1 && h.folk.length > 1 && fits(h, g)),
        h = l.sort((a, b) => b.folk.length - a.folk.length)[0];
      if (!h) continue;
      const p = h.folk.find(p => { const a = g.farms.life.age(p); return a > 20 && a < 60; }); // prettier-ignore
      if (p) return { site, h, p, plot: site.plots[h.i] };
    }
    return null;
  };
const atFarm = (g, { it }) => {
  const q = g.crowd.list.find(o => o.p.id === it.p.id && o.p.at?.h === it.h);
  return q ? { x: q.x, y: q.y, z: q.z, yaw: q.yaw, act: q.act } : null;
};
const FARMWORK = {
  hoe: 'hoeing between the rows',
  'farm-watering': 'watering the beds',
  'farm-harvest': 'bringing in what is ripe',
  'farm-plant-seed': 'putting seed in the ground',
  'shovel-dig': 'digging the beds over',
  'fixing-kneeling': 'weeding, on both knees',
  interact: 'seeing to the animals',
  hammering: 'mending something that broke',
  'chop-wood': 'splitting wood',
  'sit-ground-idle': 'sitting down for a moment',
  'sitting-idle': 'sitting on the bench by the fire',
  'sitting-talking': 'talking with the neighbours',
  'idle-listening': 'listening to somebody',
};

// ---------------------------------------------------------------- what is still to come in a hunt, as watch.js asks for it
// It is not played through beforehand, so how long is judged from how it stands: how far the herd still is, and how tired the deer. How it ends nobody knows.
const running = h => {
    const { phase, tired: t } = h;
    if (h.done || phase === 'struck' || phase === 'lost') return null;
    if (phase === 'creep') return { n: 1, what: 'the chase', secs: (flat(h.deer, h.hunter) - 40) / 1.7 };
    if (phase === 'spent' || t > 0.68) return { n: 4, what: 'close enough for the spear', secs: phase === 'spent' ? 0 : 130 * (0.93 - t) }; // prettier-ignore
    if (phase === 'run' && !h.unseen)
      return { n: 2, what: 'it gets out of sight, and there are only its tracks' };
    h.unseen = true;
    return { n: 3, what: phase === 'track' ? 'the deer tires, if the tracks hold' : 'the deer begins to tire', secs: 130 * (0.7 - t), dull: true }; // prettier-ignore
  },
  driving = h => {
    const { phase, drive, all } = h;
    if (h.done || phase === 'struck' || phase === 'lost') return null;
    if (phase === 'creep') return { n: 1, what: 'the drive', secs: 9 - h.secs };
    if (phase === 'spent') return { n: 3, what: 'they reach it, or it gets away' };
    const d = Math.min(...all.filter(b => !b.hid).map(b => flat(b, drive.goal)));
    return { n: 2, what: `the ${h.kind === 'cliff' ? 'edge' : 'net'}, if they go that way. The nearest deer is ${Math.round(d)} metres from it`, near: d < 28 }; // prettier-ignore
  };

// ---------------------------------------------------------------- the scenes
const LIVES = [
  // js/hunts.js plays these and says what goes on; a seed settles where it is and who hunts, not how it ends.
  ...[
    ['hunt', 'run', 4, 'Running down a deer', 'One hunter follows one deer until it cannot run any more.'],
    [
      'net',
      'net',
      1,
      'Deer driven into a net',
      'Several people, a long net between the trees, and a herd that must come this way.',
    ],
    [
      'cliff',
      'cliff',
      3,
      'Deer driven over an edge',
      'Several people, a herd, and a place where the ground stops.',
    ],
  ].map(([id, kind, seed, title, about]) => ({
    id,
    title,
    about,
    if: g => !!g.hunts,
    set(g) {
      const h = g.hunts.start({ seed, kind });
      return h ? { h } : null;
    },
    // when they went home with nothing, that is still to be read
    over: (g, { it }) => it.h.done && (it.h.phase !== 'lost' || (it.read ??= performance.now() + 7000) < performance.now()), // prettier-ignore
    next: (g, { it }) => (it.h.drive ? driving : running)(it.h),
    beats: [
      [60, 6, 10, 150],
      [14, 14, 16, 60],
      [400, 6, 10, 160],
    ].map(([secs, far, high, side]) => ({
      secs,
      far,
      high,
      side,
      who: (g, { it }) => it.h.hunter,
      say: (g, { it }) => it.h.says,
    })),
    end: g => g.hunts.stop(),
  })),
  {
    id: 'fisher',
    title: 'A day with a fisherman',
    about: 'Out on the lake before sunrise, the nets in the afternoon, the bench in the evening.',
    set: lone('fish', 0, LAKE, o => o.lake.id === 'lake'),
    beats: [
      {
        T: 0.028,
        secs: 26,
        who: alone,
        at: home,
        far: 8,
        high: 8,
        side: 130,
        say: (g, { it }) => `${it.p.name} lives by the lake${it.other ? `, with ${it.other.name}` : ' alone'}, and rows out as soon as there is light.`, // prettier-ignore
      },
      { T: 0.16, secs: 26, who: alone, at: home, far: 4.5, side: 60, say: 'They bite in the morning. After that it is mostly sitting in a boat.' }, // prettier-ignore
      {
        T: 0.25,
        secs: 20,
        who: (g, w) => { const q = w.it.other && g.edge.loners.where(w.it.e, 1, g.date()); return q && !q.boat ? q : null; }, // prettier-ignore
        at: home,
        far: 5,
        say: (g, { it }) => it.other ? `${it.other.name} stays on the shore. There is wood to split, and there are nets to mend.` : 'Nobody is at the hut. The door is shut and the nets hang outside.', // prettier-ignore
      },
      { T: 0.6, secs: 24, who: alone, at: home, far: 5, side: 50, say: (g, { it }) => `Back in the afternoon. What was caught goes on the rack, and ${it.p.name} looks over the net for holes.` }, // prettier-ignore
      { T: 0.68, secs: 24, who: alone, at: home, far: 5.5, side: 30, say: 'Evening, on the bench by the door. Tomorrow is the same again.' }, // prettier-ignore
    ],
  },
  {
    id: 'farmer',
    title: 'A day on a small farm',
    about: 'A family with a house, six beds of vegetables, and neighbours round one well.',
    set: farmer(),
    beats: [
      {
        T: 0.06,
        secs: 24,
        who: atFarm,
        at: (g, { it }) => it.plot,
        say: (g, { it }) => `${it.p.name} ${it.h.line}, ${years(g.farms.life.age(it.p))}. ${it.h.folk.length} live in this house, and ${Math.floor(it.h.coin)} coins are all the money they have.`, // prettier-ignore
      },
      ...[0.16, 0.3, 0.46].map(T => ({
        T,
        secs: 22,
        who: atFarm,
        at: (g, { it }) => it.plot,
        say(g, w) {
          const q = atFarm(g, w),
            { it } = w;
          return !q ? `${it.p.name} is indoors.` : q.act ? `${it.p.name} is ${pick(FARMWORK, q.act, 'at work')}.` : `${it.p.name} is on the way to the next thing.`; // prettier-ignore
        },
      })),
      {
        T: 0.66,
        secs: 26,
        who: atFarm,
        at: (g, { it }) => ({ x: it.site.x, z: it.site.z }),
        far: 9,
        say: 'In the evening everybody comes out to the fire on the green.',
      },
    ],
  },
  {
    id: 'hunter',
    title: 'A hunter in the woods',
    about: 'A cabin far from the road, snares to look at, and home before dark.',
    set: lone('hunt', 0),
    beats: [
      { T: 0.03, secs: 22, who: alone, at: home, say: (g, { it }) => `${it.p.name} lives alone in the wood and looks at the snares first, every morning.` }, // prettier-ignore
      { T: 0.13, secs: 26, who: alone, at: home, far: 6, side: 160, say: 'Then out by a way that was not yesterday’s, so that nothing learns to expect it.' }, // prettier-ignore
      { T: 0.24, secs: 22, who: alone, at: home, far: 11, high: 14, side: 60, say: 'Some days there is nothing at all.' }, // prettier-ignore
      { T: 0.56, secs: 22, who: alone, at: home, say: busy }, // prettier-ignore
      { T: 0.7, secs: 24, who: alone, at: home, side: 25, say: (g, { it }) => `${it.p.name} sits outside until it is dark. Hardly anybody comes here.` }, // prettier-ignore
    ],
  },
  {
    id: 'burner',
    title: 'The charcoal burners',
    about: 'Two people, one smoking stack, and nobody may sleep while the smoke is blue.',
    set: lone('coal', 0),
    beats: [
      { T: 0.09, secs: 24, who: alone, at: home, far: 7, say: (g, { it }) => `${it.p.name}${it.other ? ` and ${it.other.name} live` : ' lives'} beside the stack. If it breaks through anywhere, all of it is ash.` }, // prettier-ignore
      { T: 0.18, secs: 22, who: alone, at: home, say: busy },
      { T: 0.72, secs: 24, who: alone, at: home, far: 8, say: 'One of them is always up, all night long.' },
    ],
  },
  {
    id: 'miller',
    title: 'The watermill',
    about: 'One lifts the gate in the morning and shuts it at dusk. In between the wheel turns.',
    if: () => loneNear(LAKE.x, LAKE.z, 9000).some(o => o.kind === 'wheel'),
    set: lone('wheel', 0),
    beats: [
      { T: 0.042, secs: 22, who: alone, at: home, far: 7, say: (g, { it }) => `${it.p.name} goes to lift the gate. Before that nothing here moves.` }, // prettier-ignore
      { T: 0.12, secs: 20, at: home, far: 17, high: 12, say: 'As long as there is water in the pond, it grinds.' }, // prettier-ignore
      { T: 0.39, secs: 20, who: alone, at: home, say: 'There is time to sit down while the stones do the work.' }, // prettier-ignore
      { T: 0.66, secs: 22, who: alone, at: home, far: 8, say: 'At dusk the gate goes down again, and one can hear the frogs.' }, // prettier-ignore
    ],
  },
  {
    id: 'lads',
    title: 'Two friends by the lake',
    about: 'Dag and Fenn, their cabin, their fire, and no plans for tomorrow.',
    if: g => !!g.edge.lads,
    set(g, w) {
      w.go(place(g, 'The lads'), 0.2);
      return {};
    },
    beats: [0.08, 0.22, 0.45, 0.64, 0.76].map((T, n) => ({
      T,
      secs: 24,
      who: g => { const q = g.edge.lads.at(n % 2); return q?.head ? q : null; }, // prettier-ignore
      at: () => ({ x: 85, z: 2334 }),
      far: n > 2 ? 7 : 6,
      say: [
        'Dag and Fenn came to the south shore of the lake and stayed.',
        'There is always something to build, and nobody who says when.',
        'If it is warm, work can wait.',
        'Evening. What they brewed themselves is nearly drinkable.',
        'They sit by the fire until it is only embers.',
      ][n],
    })),
  },
  ...[
    [
      'baker',
      0,
      'The baker of Hartholm',
      'Up in the dark, and sold out by noon if it goes well.',
      (h, p, s) => h.trade === 'baker' && s.rank(h) !== 'doorless',
    ],
    [
      'porter',
      1,
      'A porter in Hartholm',
      'Carries what others have bought, for pennies a load.',
      (h, p, s) => h.trade === 'porter' && s.rank(h) !== 'doorless',
    ],
    [
      'landlord',
      1,
      'Somebody who owns the street',
      'Rent from most of the doors, and a dislike of the rest.',
      (h, p, s) => h.trade === 'landlord' && s.grown(h)[0] === p,
    ],
    [
      'beggar',
      1,
      'Without a door',
      'Had a house once. Sits by the gate now, and can say how it came to that.',
      (h, p, s) => s.rank(h) === 'doorless',
    ],
  ].map(([id, , title, about, fits]) => ({
    id,
    title,
    about,
    set: street(1, (h, p, s) => s.age(p) > 17 && s.age(p) < 60 && fits(h, p, s)),
    beats: [0.13, 0.22, 0.32, 0.45, 0.6].map((T, n) => ({
      T,
      secs: 24,
      who: inStreet,
      at: streetDoor,
      far: 5,
      say(g, { it }) {
        const { S, h, p } = it,
          s = S.street,
          fell = n && s.rank(h) === 'doorless' ? S.said.fell(h) : [];
        if (n === 0) return `${p.name}, ${years(s.age(p))}. ${h.folk.length > 1 ? `${h.folk.length} in the household` : 'Nobody else at home'}, ${h.coin >= 1 ? `${Math.round(h.coin)} pence to live on` : 'no money in the house'}${s.owes(h) >= 1 ? `, and ${Math.round(s.owes(h))} owed` : ''}.`; // prettier-ignore
        if (fell.length) return fell[(n - 1) % fell.length];
        const o = S.where(it.m, {});
        const load = s.s.orders.find(q => q.id === s.s.loads[p.id])?.what,
          { loaves, open } = s.s.shop;
        if (load) return `${p.name} is carrying ${load} to somebody who sent for it.`;
        if (h.trade === 'baker' && !o.hid && open) return loaves ? `${loaves === 1 ? 'One loaf' : `${loaves} loaves`} left to sell today.` : 'Nothing baked yet, or nothing left.'; // prettier-ignore
        return o.hid ? `${p.name} is indoors.` : o.go ? `${p.name} is on the way somewhere.` : { market: 'It is market day.', 'an ordinary day': 'An ordinary day in the street.' }[S.said.today()] ?? `${p.name} is out in the street.`; // prettier-ignore
      },
    })),
  })),
];

const MOMENTS = [
  {
    id: 'meeting',
    title: 'Two people run into each other',
    about: 'Somebody who lives alone, and somebody who comes by. They swap a thing or a word, and part.',
    once: true,
    set: meets,
    beats: [
      { T: (g, w) => w.it.m.at[0] - 0.008, secs: 17, who: caller, at: where, far: 6, side: 30, say: (g, { it }) => `This is ${it.v.name}, ${CALLED[it.m.s[1]]}. They have come by before, now and then.` }, // prettier-ignore
      { T: (g, w) => w.it.m.at[0], secs: 54, who: caller, at: where, far: 5, high: 8, side: 75, say: (g, { it }) => { const s = said(it.m, it.part(), it.h.name, it.v.name); return s ? `${it[s.by].name}: “${s.text}”` : ''; } }, // prettier-ignore
      { T: (g, w) => w.it.m.at[1] + 0.001, secs: 18, who: caller, at: where, far: 7, side: 150, say: (g, { it }) => `That was all. ${it.v.name} goes on, and ${it.h.name} has work to do.` }, // prettier-ignore
    ],
  },
  {
    id: 'march',
    title: 'The Order marches on a hedge of spears',
    about: 'Ranks in white, a village with long spears, and a trebuchet that nobody has seen.',
    flow: g => new Reel(g, 'order', MARCH),
  },
  {
    id: 'settled',
    title: 'Two armies settle it with one fight',
    about: 'One from each side, two spears and a sword, and everybody else looks on.',
    flow: g => new Reel(g, 'settled', SETTLED),
  },
  {
    id: 'storm',
    title: 'The Order storms a city gate',
    about: 'A ram, ladders and burning pitch from below; hot oil and long forks from above.',
    flow: g => new Reel(g, 'storm', STORM),
  },
  {
    id: 'uprising',
    title: 'Ten shields against fifty peasants',
    about: 'Soldiers in a line, and a village that has had enough.',
    if: () => 'uprising' in BOUTS,
    news: g => (g.arena.battle?.over ?? null) !== null || 'go',
    set(g) {
      g.arena.start('uprising');
      return {};
    },
    beats: [
      {
        secs: 150,
        far: 13,
        high: 24,
        at(g) {
          const { battle: b, at } = g.arena,
            l = b?.men.filter(m => m.mode === 'fight') ?? [],
            mid = f => l.reduce((n, m) => n + f(m), 0) / l.length;
          return l.length ? { x: mid(m => m.x), z: mid(m => m.z) } : { x: at[0], z: at[1] };
        },
        say(g) {
          const { battle: b } = g.arena,
            up = side => b.men.filter(m => m.side === side && m.mode === 'fight').length;
          return b.over === null ? `${up(0)} soldiers and ${up(1)} peasants are still fighting.` : `The ${b.over ? 'peasants' : 'soldiers'} have won.`; // prettier-ignore
        },
      },
    ],
    end: g => g.arena.stop(),
  },
  {
    id: 'five',
    title: 'Five against five',
    about: 'Swords, shields and spears, until one side is down.',
    set(g) {
      g.arena.start('watch');
      return {};
    },
    beats: [
      { secs: 40, far: 12, high: 16, at: g => ({ x: g.arena.at[0], z: g.arena.at[1] }), say: 'Two sides on open ground, to see how they fight.' }, // prettier-ignore
    ],
    end: g => g.arena.stop(),
  },
  {
    id: 'tavern',
    title: 'An evening in the tavern',
    about: 'Beer, dice, old debts, and sometimes fists.',
    set(g, w) {
      const c = g.cities[1],
        works = c.places?.works;
      if (!works) return null;
      // the first evening within three weeks on which two of them mean to have it out
      for (let d = 0; d < 20 && !works.tavern?.s.night?.fight; d++) {
        w.day++;
        w.hour(0.6);
      }
      const p = c.front('in tavern');
      w.go(p, 0.62);
      return { c, p, night: works.tavern?.s.night, works };
    },
    beats: [0.62, 0.65, 0.68].map((T, n) => ({
      T,
      secs: 28,
      set(g, w) {
        const l = g.crowd.list.filter(o => flat(o, w.it.p) < 9 && /drink|sit|talk/.test(o.act ?? ''));
        w.it.one = l.length ? w.one(o => o.id === l[(n * 5) % l.length].id) : null;
      },
      who: (g, w) => w.it.one?.() ?? null,
      at: (g, w) => ({ x: w.it.p.x - Math.sin(w.it.p.yaw) * 4, y: w.it.p.y, z: w.it.p.z - Math.cos(w.it.p.yaw) * 4 }), // prettier-ignore
      far: 3.4,
      high: 14,
      say(g, w) {
        const { c, one } = w.it,
          m = one && c.folk.find(m => m.p === one.p),
          // the first thing they say that names somebody
          said =
            m &&
            [n, n + 1, n + 2, n + 3]
              .map(k => c.places.says?.(m, k))
              .find(t => t && !/a guest and a guest/.test(t));
        return said ? `${one.p.name}: “${said}”` : 'The bell at dusk will shut it.';
      },
    })),
  },
  {
    id: 'storm',
    title: 'Snowed in at an inn',
    about: 'Everybody who was on the road, one fire, and not enough beds.',
    own: true,
    // The next snowstorm that catches enough of them out there. Who comes, and what they have to tell, nobody knows before.
    set(g, w) {
      const { trade } = g.roads,
        from = Math.floor(g.date()),
        ahead = d => {
          w.day += d - Math.floor(g.date());
          w.hour(0.7);
          trade.advance(g.date());
        };
      let best = null;
      for (let d = from + 1; d < from + 2 * YEAR; d++) {
        const o = g.wayside.all.find(({ at, works }) => works && fallen(d + 0.45, trade.s.seed, at.x, at.z, at.y).falling > 0.5); // prettier-ignore
        if (!o) continue;
        ahead(d);
        const many = o => (o.works?.w.storm ? o.works.snowed.here.length : 0);
        best = g.wayside.all.filter(o => many(o) > 11).sort((a, b) => many(b) - many(a))[0];
        if (best) break;
      }
      if (!best) return null;
      const [x, z, X, Z] = best.front('tavern'),
        p = { x, y: best.at.y, z, yaw: Math.atan2(x - X, z - Z) };
      w.go(p);
      return { o: best, p };
    },
    beats: [
      { secs: 14, at: (g, { it }) => it.p, far: 13, high: 9, side: 205, say: (g, { it }) => `${it.o.at.name}. Whoever was near enough has come in out of it.` }, // prettier-ignore
      ...[0.71, 0.76, 0.8, 0.84, 0.95].map((T, n) => ({
        T,
        secs: n === 4 ? 24 : 34,
        set(g, w) {
          w.it.one = w.it.text = null;
          w.it.until = 0;
        },
        // whoever is speaking; and when nobody is, the one who spoke last
        who(g, w) {
          const { it } = w,
            said = n < 4 && it.o.spoken,
            loud = said?.at,
            find = f => g.crowd.list.find(q => q.p.of === it.o && !q.dead && f(q));
          if (loud && loud !== it.one && g.date() > it.until && find(q => q.p.at === loud)) {
            it.one = loud;
            it.text = said.text;
            it.until = g.date() + 0.002;
          }
          const o = (it.one && find(q => q.p.at === it.one)) ?? find(q => (n === 4 ? /lie|sleep/.test(q.act ?? '') : /sit|drink|talk/.test(q.act ?? ''))); // prettier-ignore
          if (o) it.one = o.p.at;
          return o ?? null;
        },
        at: (g, { it }) => { const { tavern: q } = it.o.of, [x, z] = it.o.on(q, -2, 1); return { x, y: q.d.y, z }; }, // prettier-ignore
        far: 3.6,
        high: 16,
        say(g, { it }) {
          const { snowed } = it.o.works,
            { here } = snowed;
          if (n === 4) {
            const m = k => here.filter(o => o.bed === k).length,
              l = [['on the floor', m('floor')], ['in chairs', m('chair')], ['on the stairs', m('stairs')]].filter(q => q[1]); // prettier-ignore
            return l.length ? `${here.length} under one roof: ${l.map(q => `${q[1]} ${q[0]}`).join(', ')}.` : `${here.length} under one roof, and a bed for each.`; // prettier-ignore
          }
          return it.text ?? `${here.length} people, one fire.`;
        },
      })),
    ],
  },
  {
    id: 'market',
    title: 'The market of Hartholm',
    about: 'Everybody comes past here once a day.',
    set(g, w) {
      const c = g.cities[1];
      w.go(c.front('market'), 0.22);
      return { c, p: c.front('market') };
    },
    beats: [
      { T: 0.22, secs: 20, at: (g, { it }) => ({ x: it.p.x - Math.sin(it.p.yaw) * 14, z: it.p.z - Math.cos(it.p.yaw) * 14, y: it.p.y }), far: 15, high: 20, say: 'A thousand people live in Hartholm. Each has a door, a trade and a way to go.' }, // prettier-ignore
      ...['trader', 'carrier', 'child'].map((job, n) => ({
        T: 0.24 + 0.04 * n,
        secs: 22,
        set(g, w) {
          w.it.one = w.one(o => o.p.trade === job, w.it.p);
        },
        who: (g, w) => w.it.one?.() ?? null,
        at: (g, { it }) => it.p,
        far: 5,
        say: (g, w) => w.it.one ? `${w.it.one.p.name}${{ trader: ' buys and sells here', carrier: ' carries things from one end of the city to the other', child: `, ${years(-w.it.one.p.born)}, out in the crowd` }[job]}.` : 'People come and go.', // prettier-ignore
      })),
    ],
  },
  {
    id: 'court',
    title: 'Before the ruler',
    about: 'Who rules Hartholm, and who stands behind the seat.',
    set(g, w) {
      const c = g.cities[1];
      w.go(c.front('seat'), 0.2);
      // while the seat is empty: on, until somebody has it again
      for (let d = 0; d < 20 && !c.office('ruler'); d++) {
        w.day++;
        w.later(0.2);
      }
      const m = c.folk[999]; // the ruler, once the city is there
      return m && c.office('ruler') ? { c, m, S: c.books } : null;
    },
    beats: [
      ...[0.2, 0.35].map((T, n) => ({
        T,
        secs: 28,
        who: (g, { it }) => { const o = it.c.where(it.m, g.date(), {}); return o.hid ? null : o; }, // prettier-ignore
        at: (g, { it }) => it.c.front('seat'),
        far: n ? 9 : 5.5,
        high: 14,
        side: n ? -30 : 25,
        say(g, { it }) {
          const { ruler: R, commander: C, chest, arms } = it.S;
          return n === 0
            ? `${R.name} rules in Hartholm. ${R.just > 0.62 ? 'People say it could be worse.' : R.just < 0.33 ? 'People say it could not be worse.' : 'People say they will see.'}` // prettier-ignore
            : `${C ? `${C.name} commands the guard. ` : 'Nobody commands the guard. '}There are arms for ${Math.round(arms)}${Number.isFinite(chest) ? ` and ${Math.round(chest)} coins` : ''}.`; // prettier-ignore
        },
      })),
    ],
  },
  {
    id: 'ruler-buried',
    title: 'A ruler is carried through the streets',
    about:
      'Today’s ruler of Hartholm, buried with what the city has: the coffin, the guard, the court, and everybody who came.',
    seed: 35,
    own: true,
    once: true,
    set: dies(),
    beats: [
      { t: f => f.T.out + 14, secs: 26, far: 8, high: 16, side: 25, say: it => `${it.R.name}, ${it.R.title} of ${it.c.title}, is dead at ${it.R.age}. ${it.f.who.size} people have come out.` }, // prettier-ignore
      { t: f => f.T.halt * 0.6, secs: 28, far: 6, high: 22, side: -40, say: it => it.R.dear > 0.7 ? 'Those who put on black were not asked to.' : 'Some have put on black. Others came as they were.' }, // prettier-ignore
      { t: f => f.T.says + 2, secs: 74, far: 7, high: 14, side: 150, say: spoken },
      { t: f => f.T.on + 30, secs: 26, far: 9, high: 24, side: 20, say: () => `Then on, to the church. Whoever stood nearest falls in behind.` }, // prettier-ignore
      { t: f => f.T.open - 6, secs: 24, far: 9, high: 20, side: 160, say: it => it.R.gave ? `${it.R.name} gave away bread ${it.R.gave} times when there was little. People counted.` : 'Tomorrow there will be another. Today there is this.' }, // prettier-ignore
    ].map(carry),
  },
  {
    id: 'great-ruler',
    title: 'The greatest funeral there could be',
    about:
      'The same city, if its ruler had held all the land for thirty years and been loved for it. More than two thousand people in one square.',
    seed: 9,
    own: true,
    once: true,
    set: dies({ power: 1, coin: 900, taste: 1, dear: 0.85, years: 30 }),
    beats: [
      { t: () => -75, secs: 26, far: 30, high: 34, side: 40, place: 'market', say: it => `They have been coming in through the gates since before it was light. ${people(it)} of them, and the stalls have been packed up to make room.` }, // prettier-ignore
      { t: f => f.T.out + 10, secs: 30, far: 11, high: 20, side: 25, say: it => `${it.R.name} is brought out. In front ${it.R.pomp.before} soldiers, behind ${it.R.pomp.behind}, and along the way as many again on both sides.` }, // prettier-ignore
      { t: f => f.T.halt * 0.55, secs: 26, far: 7, high: 12, side: -35, say: () => 'The points go down as it comes by, and up again behind it.' }, // prettier-ignore
      { t: f => f.T.halt - 34, secs: 30, far: 16, high: 26, side: 150, say: () => 'Nobody told them when to weep, or how. Each begins when it takes them.' }, // prettier-ignore
      { t: f => f.T.halt + 5, secs: 15, far: 13, high: 14, side: 160, say: () => 'This part they have practised.' }, // prettier-ignore
      { t: f => f.T.says + 1, secs: 50, far: 8, high: 12, side: 165, say: spoken },
      { t: f => f.T.says + 52, secs: 30, far: 6, high: 6, side: 0, place: 'window', say: () => 'Whoever lives here has visitors today. Some of them they had never met.' }, // prettier-ignore
      { t: f => f.T.on + 40, secs: 30, far: 24, high: 32, side: 30, say: it => `It cost ${Math.round(it.R.pomp.spent)} coins. Somebody wrote that down, and somebody else will have to find them.` }, // prettier-ignore
    ].map(carry),
  },
  {
    id: 'four-burials',
    title: 'Four burials',
    about:
      'A porter, a weaver, the richest merchant in the city, and whoever ruled it. The same city, the same church.',
    seed: 9,
    own: true,
    once: true,
    set(g, w) {
      const c = g.cities[1];
      w.go(c.front('market'), 0.05);
      return { c, F: c.funerals, n: -1 };
    },
    beats: [
      [{ job: 'carrier', title: 'porter', coin: 1, taste: 0.2, dear: 0.25 }, it => `${it.R.name}, porter, ${it.R.age}. A sheet, a board, and two who had the morning off. ${it.f.who.size < 9 ? 'Nobody stops.' : 'Some people stop.'}`, 7, 18], // prettier-ignore
      [{ job: 'maker', title: 'weaver', coin: 34, taste: 0.5, dear: 0.5 }, it => `${it.R.name}, weaver, ${it.R.age}. A good box and a cloth over it. The whole street has come, which is ${people(it)} people.`, 8, 20], // prettier-ignore
      [{ job: 'trader', title: 'merchant', coin: 3000, taste: 1, dear: 0.45, power: 0.12 }, it => `${it.R.name}, merchant, ${it.R.age}, had more than anybody else in the city. ${it.R.pomp.fires} fires, black cloth at every window that was asked, and ${people(it)} people. No soldiers: those one can’t buy.`, 13, 24], // prettier-ignore
      [{ of: 'ruler', power: 0.75, coin: 500, taste: 0.8, dear: 0.6 }, it => `And whoever ruled it. ${people(it)} people, ${it.R.pomp.standards} standards. It is the same church.`, 17, 26], // prettier-ignore
    ].flatMap(
      ([o, say, far, high], n) =>
      [0.45, 1].map(part => carry({ t: f => (part < 1 ? f.T.halt * part : f.T.halt + 4), secs: part < 1 ? 26 : 22, far, high, side: part < 1 ? 30 : 150, say, ready: buries(o, n) })), // prettier-ignore
    ),
  },
  {
    id: 'how-many',
    title: 'How many people fit into one square?',
    about:
      'A trial: five hundred onlookers at a ruler’s funeral, then a thousand, and on until this machine has had enough.',
    seed: 9,
    own: true,
    once: true,
    set: dies({ power: 1, coin: 900, taste: 1, dear: 0.85, few: true }, 500),
    beats: [500, 1000, 1500, 2000, 3000, 4000, 5000, 6000].map((n, i) => ({
      ...carry({ t: f => f.T.halt + 2 + i * 9, secs: 12, far: 27, high: 27, side: 150, say: counts }),
      set(g, { it }) {
        const found = (it.found ??= new Map()),
          last = [...found.values()].at(-1);
        if (last?.fps < ENOUGH) return; // nobody else is let in
        it.all = it.F.fills(n, true);
        it.rate = { n, t: 0, k: 0, wait: 2.5, late: performance.now() };
      },
      each: measures,
    })),
  },
  {
    id: 'preacher-burnt',
    title: 'They burn their preacher, and go on from there',
    about: 'Somebody spoke against whoever rules. This is what the city does about it.',
    seed: 33,
    own: true,
    once: true,
    set: carried(R => R.of === 'preacher' && R.level > 1, 130),
    beats: [
      { t: f => f.T.halt * 0.5, secs: 28, far: 6, high: 24, side: 20, say: it => `${it.R.name} preached here. ${it.R.how === 'condemned' ? `${it.R.by} signed the paper.` : it.R.how ? (it.R.known ? `Everybody knows it was ${it.R.by}'s doing.` : 'Nobody says who did it.') : 'It was an illness, they say.'}` }, // prettier-ignore
      { t: f => f.T.halt * 0.8, secs: 24, far: 9, high: 28, side: -30, say: it => `${it.F.wears.size} of them agreed on one cloth, so that they could be counted.` }, // prettier-ignore
      { t: f => f.T.says + 2, secs: 74, far: 9, high: 16, side: 140, say: spoken },
      { t: f => f.T.lit + 30, secs: 30, far: 11, high: 20, side: 60, say: () => 'In the middle of the city, where nobody can say they did not see it.' }, // prettier-ignore
      { b: b => b.there * 0.55, secs: 26, far: 22, high: 26, side: 10, say: it => it.R.at === 'judge' ? `Nobody goes home. They go to the house of the judge.` : `Nobody goes home. They go to where ${it.c.office('ruler')?.name ?? 'the ruler'} lives.` }, // prettier-ignore
      { b: b => b.there + 4, secs: 26, far: 24, high: 22, side: 25, say: () => 'They want somebody to come out. Nobody comes out.' }, // prettier-ignore
      {
        b: b => b.lit + 34,
        secs: 34,
        far: 26,
        high: 20,
        side: -20,
        say: it =>
          it.R.level > 2
            ? 'By now there are more of them than there are guards.'
            : 'It can be seen from every street.',
      },
    ].map(carry),
  },
  {
    id: 'wolfmen',
    title: 'The night of the Wolfmen',
    about: 'People who went into the woods, and what they do at night.',
    set(g, w) {
      g.roads.advance();
      const o = g.wild.best('wolf');
      if (!o) return null;
      w.day = Math.floor(o.day - g.st.era);
      w.go({ x: o.b.x + 5, z: o.b.z + 5 }, o.day - g.st.era - w.day);
      return { b: o.b, T: o.day - g.st.era - w.day };
    },
    beats: [0, 1, 2].map(n => ({
      T: 0.7 + 0.03 * n,
      secs: 36,
      set(g, w) {
        w.it.one = n === 1 ? w.one(o => o.world === g.wild.world, w.it.b) : null;
      },
      who: (g, w) => w.it.one?.() ?? null,
      at: (g, { it }) => ({ x: it.b.x, z: it.b.z }),
      far: [12, 5, 19][n],
      high: [10, 8, 7][n],
      say(g, w) {
        const { b, one } = w.it,
          name = b.name[0].toUpperCase() + b.name.slice(1);
        return [
          `${name}, ${b.men.length} of them. They were villagers once: hungry, or robbed, or the last of a place that emptied.`, // prettier-ignore
          one ? `${one.p.name} was not born to this.` : 'None of them was born to this.',
          'From the road one only hears it.',
        ][n];
      },
    })),
  },
  {
    id: 'wolves',
    title: 'Wolves after a deer',
    about: 'They pick the weakest, and mostly they still go hungry.',
    news(g) {
      const { pack } = g.woods.beasts;
      return pack?.prey?.b ? 'chosen' : pack ? 'come' : 'go';
    },
    set(g, w) {
      const d = g.places.flatMap(p => p.list).find(s => s[0] === 'Where there are deer');
      w.hour(0.76);
      d[1]();
      g.woods.beasts.packIn = -1;
      return {};
    },
    beats: [
      {
        secs: 100,
        who(g) {
          const { pack, herds } = g.woods.beasts,
            b = pack?.prey?.b ?? pack?.list?.[0];
          if (pack) pack.temper = 1;
          return b ?? [...herds.values()].sort((a, c) => flat(a, g.st) - flat(c, g.st))[0]?.list[0] ?? null;
        },
        far: 9,
        high: 13,
        side: 90,
        say: g => { const { pack } = g.woods.beasts; return pack?.prey?.b ? 'They have chosen one, and it knows.' : pack ? 'A pack has come up out of the dark.' : 'Deer, at nightfall. Something has made them lift their heads.'; }, // prettier-ignore
      },
    ],
  },
  {
    id: 'cart',
    title: 'A cart on the road',
    about: 'Goods for another town, and a long way between here and there.',
    set(g, w) {
      w.hour(0.15); // they rest at night
      g.roads.advance();
      const { trade } = g.roads,
        l = trade.s.parties.filter(p => p.kind === 'cart' && p.legs && !p.camp && !p.fight);
      if (!l.length) return null;
      const p = l.sort((a, b) => flat(trade.where(a, trade.day), LAKE) - flat(trade.where(b, trade.day), LAKE))[0]; // prettier-ignore
      return { p, trade };
    },
    beats: [
      ...[8, 5, 16].map((far, n) => ({
        secs: 24,
        who: (g, { it }) => { const q = it.trade.where(it.p, g.date()); return q && Number.isFinite(q.x) ? q : null; }, // prettier-ignore
        far,
        high: n === 2 ? 20 : 9,
        side: [60, 130, 20][n],
        say(g, { it }) {
          const { nodes } = it.trade.set,
            name = id => nodes.find(q => q.id === id)?.name,
            a = name(it.p.from),
            b = name(it.p.to);
          return n || !a || !b || a === b ? 'If somebody robs it, there will be less to eat where it was going.' : `On the way from ${a} to ${b}.`; // prettier-ignore
        },
      })),
    ],
  },
  {
    id: 'service',
    title: 'In the church of Birchholt',
    about: 'Every eighth day those who still believe in it come together.',
    if: g => !!g.churchyard,
    set: yardDay(
      t => t.service,
      (g, t) => (t.service.when === 'dawn' ? 0.07 : 0.61),
    ),
    beats: [
      {
        secs: 24,
        at: (g, { it }) => it.yard,
        far: 22,
        high: 13,
        side: 180,
        say: (g, { it }) =>
          `${it.today.service.who.length} people have come today. Nobody remembers who built it.`,
      },
      {
        secs: 30,
        who: (g, w) => mourner(g, w, w.it.today.service.who),
        at: (g, { it }) => it.yard,
        far: 5,
        say: (g, w) => `${w.it.L.b.get(w.it.today.service.who[0]).name} comes whenever there is a service.`,
      },
    ],
  },
  {
    id: 'feast',
    title: 'A feast day in Birchholt',
    about:
      'Four days a year everybody eats together. What is on the tables is what they have really brought.',
    if: g => !!g.feastday,
    set: feastDay(0.47),
    beats: [
      {
        secs: 22,
        at: (g, { it }) => it.green,
        far: 17,
        high: 7,
        side: 150,
        say: (g, { it }) => `It is ${it.f.name}. ${it.f.who.length} people sit down today.`,
      },
      {
        secs: 30,
        who: (g, w) => mourner(g, w, w.it.f.who),
        at: (g, { it }) => it.green,
        far: 4.5,
        say: (g, { it }) =>
          ({ good: 'There is plenty this time.', fair: 'There is just enough.', poor: 'There is hardly anything this time.' })[it.f.how], // prettier-ignore
      },
    ],
  },
  {
    id: 'feastfire',
    title: 'The evening of a feast',
    about: 'Round the fire, once the tables are empty.',
    if: g => !!g.feastday,
    set: feastDay(0.695),
    beats: [
      {
        secs: 30,
        at: (g, { it }) => it.green,
        far: 14,
        high: 4,
        side: 120,
        say: (g, { it }) => `In Birchholt they call it ${it.f.name}.`,
      },
    ],
  },
  {
    id: 'burial',
    title: 'Somebody is buried',
    about: 'Those who knew them stand round the grave.',
    if: g => !!g.churchyard,
    seed: 117, // few die: in this world two are buried within ten days, in most nobody is for a year or longer
    set: yardDay(
      t => t.burial?.who.length > 3,
      () => 0.37,
    ),
    beats: [
      {
        secs: 26,
        at: (g, w) => mourner(g, w, w.it.today.burial.who) ?? w.it.yard,
        far: 11,
        high: 20,
        side: 180,
        say(g, { it }) {
          const r = it.L.b.get(it.today.burial.p),
            of = r.more?.of;
          return `${r.name} is buried in ${it.name} today, ${Math.floor((r.dead - r.born) / YEAR)} years old${of ? `, dead of ${of}` : ''}.`; // prettier-ignore
        },
      },
      {
        secs: 30,
        who: (g, w) => mourner(g, w, w.it.today.burial.who),
        at: (g, { it }) => it.yard,
        far: 5,
        say(g, { it }) {
          const { L } = it,
            { who, p } = it.today.burial,
            q = who[0],
            kin = q && L.kin.of(q, p)?.word;
          return q ? `${L.b.get(q).name} is here${kin ? `. The dead was their ${kin}` : ''}. ${who.length} people came.` : 'Nobody came.'; // prettier-ignore
        },
      },
    ],
  },
];
// The first day, within some years, on which something happens in one of the two churchyards; the days before it go by.
function yardDay(fits, hour) {
  return (g, w) => {
    const { village } = g;
    for (let d = 0; d < 700; d++) {
      w.hour(0.02);
      village.who(); // lives the days that have gone by
      const { L } = village;
      if (!L?.graves?.on) return null;
      for (const [k, name, of] of [
        ['town', 'Birchholt', '-1,1:2'],
        ['village', 'Ashcote', '-1,1:3'],
      ]) {
        // prettier-ignore
        const today = L.graves.yard(L.at[k])?.today,
          yard = churchyards().find(c => c.of === of);
        if (!today || !yard || !fits(today)) continue;
        w.go({ x: yard.x, z: yard.z }, hour(g, today));
        return { L, today, yard, name };
      }
      w.day++;
    }
    return null;
  };
}
// The next feast day of Birchholt; the days before it go by.
function feastDay(hour) {
  return (g, w) => {
    const { village } = g;
    for (let d = 0; d < 60; d++) {
      w.hour(0.02);
      village.who(); // lives the days that have gone by
      const { L } = village,
        f = L?.feasts?.today(L.at.town),
        h = f && g.woods.villages.find(v => v.id === '-1,1:2'),
        [x, z] = h ? [h.x, h.z] : (shire(-1, 1).set.places['-1,1:2']?.at ?? []);
      if (f) {
        const green = { x, z, y: 0 };
        w.go(green, hour);
        return { L, f, green, yard: green };
      }
      w.day++;
    }
    return null;
  };
}
const mourner = (g, w, ids) => {
  for (const p of ids) {
    const q = g.crowd.list.find(o => o.p.id === 50000 + +p.slice(1) && flat(o, w.it.yard) < 26);
    if (q) return q;
  }
  return null;
};
export const SCENES = [
  ...LIVES.map(s => ({ part: 'Lives', ...s })),
  ...MOMENTS.map(s => ({ part: 'Moments', ...s })),
];

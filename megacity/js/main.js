// Two towns, and all their years: from above, and on foot in any year one likes. Nothing here decides what happens; that was worked out in grow.js.
import { Stage, TOUCH } from 'base/stage.js';
import { Shell } from 'base/shell.js';
import { Walker } from 'base/walker.js';
import { Sound } from 'base/sound.js';
import { Homes } from 'base/homes.js';
import { Water } from 'base/water.js';
import { greenery } from 'base/plants.js';
import { vellum } from 'base/vellum.js';
import { Bench } from 'base/bench.js';
import { Tour } from 'base/tour.js';
import { smooth } from 'base/random.js';
import WORLD from '../worlds/2.js';
import { Past, alive } from './past.js';
import { EAST, SOUTH } from './land.js';
import { paint, ground, asker, trodden } from './ground.js';
import { Treads } from './treads.js';
import { Model } from './model.js';
import { NearBy } from './near.js';
import { Walls } from './walls.js';
import { Places } from './places.js';
import { Trees } from './trees.js';
import { Years } from './years.js';
import { Film } from './film.js';
import { Moves } from 'base/moves.js';
import { Burial } from './burial.js';

const { max, min, hypot, sin, cos, floor, round, abs, exp } = Math,
  EYE = 1.68,
  WIND = [0.8, 0.6];
const book = vellum(),
  past = new Past(WORLD),
  out = { h: 0, rock: 0, hue: 0 };
function sample(x, z) {
  const w = past.land.wet(x, z);
  out.rock = w < 6 ? -0.02 * smooth(6, 0, w) : 0;
  out.hue = 0;
  return (out.h = past.y(x, z));
}
let painted;
for (const it = paint(past); ;) {
  const r = it.next();
  if (r.done) {
    painted = r.value;
    break;
  }
}
const st = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    T: 0.24,
    year: 130,
    air: true,
    ax: 0,
    az: 0,
    dist: 1150,
    tilt: -0.95,
    turn: 0,
  },
  stage = new Stage(document.getElementById('view'), {
    sample,
    out,
    wind: WIND,
    land: ground,
    tall: 60,
    dust: [0.5, 0.55, 0.58],
    haze: 0.009,
    gain: 1.8,
    moss: 'mixed',
    uniforms: { ...greenery({ snow: 900 }), ...painted },
  }),
  { U, eye } = stage,
  sound = new Sound(),
  body = new Walker(st),
  homes = new Homes(stage, { homes: [], road: () => 99, sample, daub: 0xa8987c, smoke: 0 });
stage.moves ??= new Moves();
// it begins high up, where the nearer shadows are never drawn; the graphics card wants to know of them all the same
for (const c of stage.casc) stage.renderer.initRenderTarget(c.rt);
homes.U.uOld.value.set(0xa1998a);
U.uBreeze.value.set(...WIND, 0.5, 0);
const ask = asker(past, painted),
  model = new Model(stage, past, homes),
  walls = new Walls(stage, past, homes),
  places = new Places(stage, past, homes, { near: TOUCH ? 110 : 150, fine: TOUCH ? 42 : 60 }),
  near = new NearBy(stage, past, homes, model, { reach: TOUCH ? 78 : 125, fine: TOUCH ? 34 : 58 }),
  trees = new Trees(stage, past, ask),
  treads = new Treads(past);
near.treads = treads;
// the grove would have the shadows to itself
{
  const grove = stage.shadeFor;
  stage.shadeFor = i => {
    grove?.(i);
    model.shade.visible = i > 0 || !st.air;
  };
}
const river = new Water(stage),
  reaches = [],
  R = past.land.river.pts;
for (let i = 0; i < R.length - 1; i += 24) {
  const l = R.slice(max(0, i), i + 25);
  reaches.push(river.ribbon(l.map(([x, z], k) => { const a = l[max(0, k - 1)], b = l[min(l.length - 1, k + 1)]; return { x, z, y: () => past.land.level(x), half: past.land.river.wide / 2, dx: b[0] - a[0], dz: b[1] - a[1], speed: 0.7 }; }), 7, 1.6)); // prettier-ignore
}
const flows = reaches.map(e => e.at.y);

// ------------------------------------------------------------------ the year
let settled = null,
  quiet = 0;
function show(year, now) {
  st.year = max(0, min(past.years, year));
  U.uYearNow.value = st.year;
  if (settled !== null && floor(st.year) !== settled) {
    settled = null;
    near.rest(true);
    walls.end();
  }
  model.set(st.year);
  walls.set(st.year);
  places.set(st.year);
  trees.set(floor(st.year));
  quiet = now ? 1 : 0;
  page.show(st.year);
}
// The year stands still, and there is somebody down there: now the houses themselves.
function settleYear() {
  settled = floor(st.year);
  if (treads.year !== settled) pace = treads.of(settled);
  if (st.air) return;
  free();
  near.rest(false);
  near.begin(settled);
  walls.begin(settled);
}
// Works out for some milliseconds where people walk. True while there is something to do.
let pace = null;
function tread(ms) {
  if (!pace) return false;
  for (const t = performance.now(); performance.now() - t < ms;)
    if (pace.next().done) {
      pace = null;
      trodden(U, treads);
      near.dress();
      stage.dirty();
      break;
    }
  return true;
}
// Out of whatever has been built where one stands.
function free() {
  const y = floor(st.year),
    n = nearestWay(st.x, st.z, y);
  if (!n) return;
  const shut =
    past.around(st.x, st.z, 2, y).some(p => past.on(p, y).some(h => hypot(h.mid[0] - st.x, h.mid[1] - st.z) < 14 && inside(h.out, st.x, st.z))) || // prettier-ignore
    past.places.some(p => alive(p, y) && !p.out && inside(p.ground, st.x, st.z));
  if (shut) Object.assign(st, { x: n.x, z: n.z, y: past.y(n.x, n.z) });
}
function inside(o, x, z) {
  let s = 0;
  for (let i = 0; i < o.length; i++) {
    const [a, b] = o[i],
      [c, d] = o[(i + 1) % o.length],
      k = Math.sign((c - a) * (z - b) - (d - b) * (x - a));
    if (k && s && k !== s) return false;
    s ||= k;
  }
  return true;
}
function nearestWay(x, z, y) {
  let b = null;
  for (const w of past.ways) {
    if (!alive(w, y) || w.kind === 'alley') continue;
    for (let i = 1; i < w.pts.length; i++) {
      const [ax, az] = w.pts[i - 1],
        u = w.pts[i][0] - ax,
        v = w.pts[i][1] - az,
        t = min(1, max(0, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1))),
        X = ax + u * t,
        Z = az + v * t,
        d = hypot(X - x, Z - z);
      if (d < (b?.d ?? 1e9) && past.land.wet(X, Z) > 3) b = { d, x: X, z: Z, yaw: Math.atan2(-u, -v), w };
    }
  }
  return b;
}

// ------------------------------------------------------------------ up and down
function walk(x = st.ax, z = st.az, look) {
  const n = nearestWay(x, z, floor(st.year));
  if (!n) return;
  st.air = false;
  Object.assign(st, { x: n.x, z: n.z, y: past.y(n.x, n.z), yaw: look ? Math.atan2(-(look[0] - n.x), -(look[1] - n.z)) : n.yaw, pitch: 0 }); // prettier-ignore
  body.vx = body.vz = body.vy = 0;
  stage.rise(0, true);
  place();
  stage.settle(0);
  settleYear();
  mode();
}
function rise() {
  if (st.air) return;
  st.air = true;
  Object.assign(st, { ax: st.x, az: st.z, dist: 420, turn: st.yaw });
  near.end();
  walls.end();
  place();
  stage.rise(eye.y - past.y(eye.x, eye.z), true);
  stage.settle(0);
  mode();
}
function mode() {
  document.body.classList.toggle('walking', !st.air);
  document.body.classList.toggle('flying', st.air);
  const looks = st.air || rite?.films;
  shell.hands.grab = !looks;
  shell.hands.on = shell.playing && !looks;
  if (shell.playing) looks ? document.exitPointerLock?.() : document.pointerLockElement || shell.hands.hold();
  page.mode();
}
function place() {
  if (!st.air) {
    Object.assign(eye, {
      x: st.x,
      z: st.z,
      y: st.y + EYE + abs(sin(body.bob)) * 0.045,
      yaw: st.yaw,
      pitch: st.pitch,
    });
    return;
  }
  st.ax = max(-EAST + 60, min(EAST - 60, st.ax));
  st.az = max(-SOUTH + 60, min(SOUTH - 60, st.az));
  st.dist = max(70, min(1900, st.dist));
  const flat = cos(st.tilt) * st.dist,
    g = past.y(st.ax, st.az);
  Object.assign(eye, {
    x: st.ax + sin(st.turn) * flat,
    z: st.az + cos(st.turn) * flat,
    yaw: st.turn,
    pitch: st.tilt,
  });
  eye.y = max(past.y(eye.x, eye.z) + 12, g - sin(st.tilt) * st.dist);
}
// ------------------------------------------------------------------ the film
let reel = null;
function roll(angle) {
  unbury();
  if (!st.air) rise();
  // held upright there is less room at the sides, so the camera stands further back
  const wide = innerWidth < innerHeight ? 1.45 : 1;
  reel = { film: new Film(past, angle, wide), t: 0, was: reel?.was ?? { ...st } };
  model.slow = 3;
  page.rolling(reel);
}
function cut() {
  if (!reel) return;
  const { year } = st;
  Object.assign(st, { ...reel.was, air: true, year });
  reel = null;
  model.slow = 1.25;
  page.rolling(null);
  show(year);
}
function frame(dt) {
  if (!page.held) reel.t += dt;
  const w = reel.film.words(reel.t);
  if (
    reel.film.angle === 'film' &&
    ['king', 'martyr'].includes(w?.[3]?.kind) &&
    !(reel.seen ??= new Set()).has(w[3]) &&
    reel.t > w[0] + 2.6
  ) {
    // prettier-ignore
    reel.seen.add(w[3]);
    return bury(
      page.rites.find(r => r.e === w[3].e),
      reel,
    );
  }
  const { film, t } = reel,
    { year, ...cam } = film.look(t);
  Object.assign(st, cam);
  show(year);
  page.caption(film.words(t), film.seconds - t);
  if (t > film.seconds) cut();
}
// ------------------------------------------------------------------ a funeral, in the streets
// Filmed, shot by shot, or for whoever would rather walk beside it. The year stands still meanwhile.
let rite = null;
function bury(r, within = null) {
  if (!within) cut();
  unbury();
  reel = null;
  const was = { ...st };
  show(r.year, true);
  const b = new Burial({ stage, past, homes, touch: TOUCH, brief: !!within }, r);
  rite = { b, r, was, s: 0, t: 0, black: 1, ready: 0, films: true, within };
  walk(...b.middle);
  st.T = r.kind === 'martyr' ? 0.53 : 0.2 + 0.12 * ((r.year * 0.618) % 1);
  mode();
  page.burying(rite);
}
function unbury(stay = false) {
  if (!rite) return;
  rite.b.end();
  const { was, r, within } = rite;
  rite = null;
  page.burying(null);
  if (within && stay) {
    // back into the film, after what has been seen
    st.T = was.T;
    rise();
    near.rest(true);
    reel = within;
    const { say } = reel.film;
    reel.t = max(reel.t, ...say.filter(w => w[3]?.e?.year === r.e.year).map(w => w[1] - 1));
    return page.rolling(reel);
  }
  if (within) Object.assign(was, within.was);
  model.slow = 1.25;
  if (st.air) return;
  st.T = was.T;
  rise();
  show(r.e.year);
}
// From the film to the street, and back.
function along() {
  if (!rite) return;
  rite.films = !rite.films;
  if (!rite.films) {
    const q = rite.b.film(rite.s),
      o = rite.b.f.body(q?.t ?? rite.t);
    walk(o.x + 5, o.z + 5, [o.x, o.z]);
    rite.t = q?.t ?? rite.t;
  } else {
    // to the shot that comes next
    let s = 0;
    for (const q of rite.b.shots) {
      if (q.to > rite.t) break;
      s += q.to - q.from;
    }
    rite.s = s;
    mode();
  }
  page.burying(rite);
}
function mourn(dt) {
  const { b, films } = rite;
  b.films = films;
  if (films) {
    const at = b.film(rite.s);
    if (!at) return void unbury(true);
    // the houses round about first, behind a dark picture
    if (!rite.ready) {
      Object.assign(eye, b.eye(at.t, at.q));
      const t = performance.now();
      while (near.tend(20) && performance.now() - t < 24);
      walls.tend({ x: eye.x, z: eye.z });
      rite.wait = (rite.wait ?? 0) + 1;
      if (!near.tend(1) || rite.wait > 220 || window.BASE_TEST) rite.ready = 1;
      b.show(at.t, 0);
      page.dark(1, rite);
      return;
    }
    if (!page.held) rite.s += dt;
    rite.t = at.t;
    Object.assign(eye, b.eye(at.t, at.q));
    // a cut is no turn of the head: what follows the eye is told
    if (rite.q !== at.q) ((rite.q = at.q), stage.settle(0));
    b.show(at.t, page.held ? 0 : dt);
    const left = b.seconds - rite.s;
    page.dark(max(0, 1 - at.u * (rite.s < 2 ? 0.8 : 99), left < 1.5 ? 1 - left / 1.5 : 0), rite);
    page.caption([0, 0, at.q.say], 9);
  } else {
    rite.t += dt;
    b.show(rite.t, dt);
    page.dark(0, rite);
    page.caption([0, 0, b.told(rite.t)], 9);
    if (rite.t > b.long) unbury();
  }
}
// ------------------------------------------------------------------ one frame
const land = { h: (x, z) => past.y(x, z), rock: () => 0 };
const around = r => [
  ...near.around(st.x, st.z, r),
  ...walls.around(st.x, st.z, r),
  ...places.around(st.x, st.z, r),
  wetAt(),
];
// Nobody walks into the river: where it begins is as good as a wall.
const BANK = { d: { x: 0, y: 0, z: 0, yaw: 0 }, solids: [], rooms: [] };
const wetAt = () => BANK;
function update(dt) {
  if (reel && shell.playing) frame(dt);
  else if (page.playing) show(st.year + dt * page.speed);
  if (page.playing && st.year >= past.years) page.play(false);
  quiet += dt;
  if (settled === null && quiet > 0.35 && !page.playing && !reel) settleYear();
  if (shell.playing && !st.air && !rite?.films) {
    const was = [st.x, st.z];
    shell.hands.poll(dt);
    body.step(dt, shell.hands.want(), { ground: land, around, onStep: ({ side, up, jog }) => sound.step(ask(st.x, st.z, st.year) === 'bare' ? 'stone' : 'sand', 1, { up, jog, side }), still: shell.hands.resting }); // prettier-ignore
    if (past.land.wet(st.x, st.z) < 1.2 && st.y < past.land.level(st.x) + 0.7) {
      // back to the bank
      [st.x, st.z] = was;
      st.y = max(past.y(st.x, st.z), st.y);
      body.vx = body.vz = 0;
    }
  } else if (shell.playing && st.air && !reel) page.fly(dt);
  if (!page.still && !st.air && !rite) st.T += dt / 2400;
  place();
  if (rite) mourn(shell.playing ? dt : 0);
  if (st.air) stage.rise(max(13, eye.y - past.y(eye.x, eye.z)));
  // from high up the ground is drawn too coarsely for a river bed: the water is lifted out of it
  const up = st.air ? min(5, max(0, stage.lift - 14) * 0.035) : 0;
  reaches.forEach((e, i) => (e.at.y = flows[i] + up));
  places.lift(up);
  U.uTime.value += dt;
  stage.light(st.T, dt);
  book.hour(U.uNight.value);
  // what is still to be drawn, a little at a time
  if (settled !== null && !st.air)
    near.tend(window.BASE_TEST ? 1e9 : 5) ||
      walls.tend(rite?.films ? eye : st) ||
      tread(window.BASE_TEST ? 1e9 : 6);
  else if (settled !== null) tread(4);
  const worn = treads.year !== null && treads.year === settled ? 1 : 0;
  if (U.uWorn.value !== worn)
    ((U.uWorn.value += max(-dt * 2, min(dt * 2, worn - U.uWorn.value))), stage.dirty());
  places.tend(st.air ? { x: st.ax, z: st.az, air: true } : rite?.films ? eye : st);
  sound.update({ gust: st.air ? 0.53 : 0.25, storm: 0, inside: 0, slide: 0, hum: 0, high: st.air ? 1 : 0.5 });
}
const draw = full => stage.draw(0, { full });
function ready() {
  // everything at once, for a picture or a measurement
  place();
  if (st.air) stage.rise(max(13, eye.y - past.y(eye.x, eye.z)), true);
  stage.settle(0);
  if (settled === null) settleYear();
  if (!st.air) {
    while (near.tend(1e9));
    while (walls.tend(st));
    tread(1e9);
    while (near.tend(1e9));
  }
  places.all_(st.air ? { x: st.ax, z: st.az, air: true } : st);
  tread(1e9);
  U.uWorn.value = 1;
  update(0);
  draw(true);
}

// ------------------------------------------------------------------ the page
const page = new Years({ past, st, show, walk, rise, stage, canvas: document.getElementById('view'), roll, cut: () => (rite ? unbury() : cut()), bury, along }), // prettier-ignore
  ten = n => show(st.year + n);
const shell = new Shell({
  id: 'two-towns-1',
  title: 'Two Towns',
  line: `${past.towns[0].name} and ${past.towns[1].name}, from a few houses beside a ford until they are one city. An experiment beside Hinterland.`,
  touchHow: 'From above: one finger moves, two fingers turn and come closer, a tap on a street walks there. On foot: left thumb walks, right thumb looks. The red line moves the years.', // prettier-ignore
  keysHow: 'From above: drag to move, wheel to come closer, right button to turn, click a street to walk there. On foot: W A S D and the mouse, Shift to run, Q and E for ten years back or on, V to go up. At a funeral: V to walk along or to watch, Q to leave it. Escape frees the mouse and pauses.', // prettier-ignore
  padHow:
    'Left stick moves, right stick looks. LB and RB: ten years back or on. Y: up, or down to the street; at a funeral, walk along or watch, and B leaves it.',
  rest: false,
  fixed: true,
  look: (dx, dy) => {
    st.yaw -= dx;
    st.pitch = max(-1.5, min(1.5, st.pitch - dy));
  },
  pad: {
    hurry: [0, 6, 7],
    press: {
      0: () => (reel || rite?.films) && page.hold(),
      1: () => (rite ? unbury() : cut()),
      4: () => reel || rite || ten(-10),
      5: () => reel || rite || ten(10),
      3: () => (rite ? along() : reel || (st.air ? walk() : rise())),
    },
  },
  onPlay: () => {
    sound.vol = shell.prefs.vol;
    sound.start();
    mode();
  },
  onPause: () => sound.mute(true),
  report: () => stage.report(),
  test: () => tester,
  doors: [
    ['Films from other angles', () => page.open('films')],
    ['Watch the film', () => (shell.play(), roll('film'))],
  ],
  pages: [
    ['What happened, year by year', () => page.open('tale')],
    ['The same trade, humble to royal', () => page.open('trades')],
  ],
  extras: [
    { label: 'Light', buttons: [['Morning', 0.09], ['Noon', 0.24], ['Evening', 0.46], ['Night', 0.62]].map(([n, T]) => [n, () => void (st.T = T)]) }, // prettier-ignore
  ],
});
page.shell = shell;
shell.onVolume = v => sound.setVolume(v);
shell.state = () => ({ ...st });
addEventListener('keydown', e => {
  if (!shell.playing) return;
  if (reel)
    return void (e.code === 'Space' ? page.hold() : ['KeyV', 'KeyQ', 'KeyE'].includes(e.code) && cut());
  if (rite)
    return void (e.code === 'KeyV' ? along() : e.code === 'KeyQ' ? unbury() : e.code === 'Space' && rite.films && page.hold()); // prettier-ignore
  if (e.code === 'KeyQ') ten(-10);
  if (e.code === 'KeyE') ten(10);
  if (e.code === 'KeyV') st.air ? walk() : rise();
});
const begin = () => {
  cut();
  unbury();
  Object.assign(st, {
    air: true,
    ax: 0,
    az: 20,
    dist: innerWidth < innerHeight ? 1150 : 1050,
    tilt: -0.95,
    turn: innerWidth < innerHeight ? 1.45 : 0,
    T: 0.2,
  });
  near.end();
  walls.end();
  show(0, true);
};
const s = shell.load(),
  saved = Number.isFinite(s?.year);
begin();
if (saved) {
  Object.assign(st, { ...s, prefs: undefined, air: true });
  show(s.year, true);
}
ready();
const see = (name, year, x, z, yaw, T = 0.2) => ({
  name,
  set: () => {
    show(year, true);
    st.T = T;
    if (x === undefined)
      (rise(), Object.assign(st, { air: true, ax: 0, az: 20, dist: 1050, tilt: -0.95, turn: 0 }));
    else {
      walk(x, z);
      if (yaw !== undefined) st.yaw = yaw;
    }
    ready();
  },
});
const M = y => past.places.find(p => p.kind === 'market' && p.born <= y),
  scenes = [
    see('From above, year 150', 150),
    see('From above, year 440', 440),
    see('Market, year 200', 200, M(200).x, M(200).z),
    see('Market, year 440', 440, M(200).x, M(200).z),
    {
      ...see('Run through the city', 440, past.towns[1].first[0], past.towns[1].first[1]),
      go: 'jog',
      seconds: 15,
    },
    see('At night', 400, M(200).x, M(200).z, undefined, 0.62),
  ];
const bench = new Bench({
    stage,
    scenes,
    update,
    draw,
    keep: () => {
      const was = { ...st };
      return () => {
        if (was.air) rise();
        else walk(was.x, was.z);
        Object.assign(st, was);
        show(was.year, true);
        ready();
      };
    },
  }),
  tester = new Tour({ game: 'megacity', shell, bench, at: () => [st.x, st.z], wrong: () => !st.air && st.y < past.y(st.x, st.z) - 1.2 && 'under the ground' }); // prettier-ignore
window.game = { tester, bench, st, stage, body, shell, update, draw, ready, past, model, near, walls, places, trees, page, roll, cut, reel: () => reel, rite: () => rite, bury, unbury, along, frame, show, walk, rise, eye, sample, scenes }; // prettier-ignore
window.game.set = o => {
  if (o.year !== undefined) show(o.year, true);
  if (o.T !== undefined) st.T = o.T;
  if (o.x !== undefined) {
    walk(o.x, o.z);
    if (o.here) Object.assign(st, { x: o.x, z: o.z, y: o.y ?? past.y(o.x, o.z) });
    Object.assign(st, { yaw: o.yaw ?? st.yaw, pitch: o.pitch ?? 0 });
  } else if (o.ax !== undefined) {
    if (!st.air) rise();
    Object.assign(st, o);
  }
  ready();
};
shell.open({ saved, go: 'See the years', home: 'Back to year 0', onAgain: begin, onHome: begin });
if (!window.BASE_TEST)
  stage.run(dt => {
    if (!shell.paused) {
      update(dt);
      draw(false);
    }
  });

// A walk through a land that grew: 60 km of it, made from its seed when the page opens. A test beside Hinterland, to see and feel how such a land is;
// nothing of the game itself lives here. What every game shares is in base/, how the land grows is in grown/.
import { Vector2 } from 'base/vendor/three.module.min.js';
import { Stage, TOUCH } from 'base/stage.js';
import { Shell } from 'base/shell.js';
import { Walker } from 'base/walker.js';
import { Sound } from 'base/sound.js';
import { Traveller } from 'base/traveller.js';
import { Follow } from 'base/follow.js';
import { greenery } from 'base/plants.js';
import { Shafts, Motes, Skies } from 'base/air.js';
import { Ways } from 'base/ways.js';
import { Flight, Signs } from 'base/fly.js';
import { Quality } from 'base/quality.js';
import { Bench, show } from 'base/bench.js';
import { Tour } from 'base/tour.js';
import { PACE, gait } from 'base/gait.js';
import { smooth } from 'base/random.js';
import { ground as shade } from 'hinterland/js/shade.js';
import { growing } from 'valley/js/grows.js';
import { paint } from 'grown/js/paint.js';
import { make, sample, out, water, river, townsNear } from './land.js';
import { forest } from './grows.js';
import { Waters } from './waters.js';
import { Towns } from './towns.js';
import { chart, lakes, about } from './map.js';

const { hypot, max, min, sin, cos, floor, atan2, PI } = Math,
  $ = id => document.getElementById(id),
  DAY = 1800,
  ask = new URLSearchParams(location.search),
  st = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, T: 0.12, seed: 5, walked: 0, played: 0, first: false, back: 6.5, high: 0 };
const sound = new Sound(),
  body = new Walker(st),
  goTo = [], // filled when the land is there: [name, () => where to stand]
  buttons = (from, to) =>
    Array.from({ length: to - from }, (_, k) => {
      const b = [`Place ${k + 1}`, () => goTo[from + k] && shell.blink(() => visit(goTo[from + k][1]()))];
      return b;
    });
let g = null; // what is made once there is a land: { stage, land, ... }

// ------------------------------------------------------------------ title, menu, keys
const hour = T => () => {
    st.T = floor(st.T) + T;
    g.stage.frame = 0;
    g.fresh = true;
  },
  shell = new Shell({
    id: 'roam-1',
    title: 'The Big New Land',
    line: 'Sixty kilometres of land, grown from one number.',
    fixed: true,
    touchHow:
      'The stick on the left walks; push it past its edge to run, tap it twice to keep walking. Drag anywhere else to look. Map shows all of the land: tap a place to go there. Fly lifts you up to look at it.',
    keysHow:
      'W A S D to walk, Shift to go faster, F to keep walking. The mouse looks. M is the map, G flies and lands, V changes the view. Hold R to rest while time passes. Escape pauses.',
    padHow: 'Left stick walks, right stick looks, the left trigger hurries. View is the map, up on the cross flies, press the right stick to change the view. Hold B to rest.',
    pad: { hurry: [6], toggle: 10, rest: 1, press: { 8: () => shell.aside(g.chart), 11: () => view(!st.first), 12: () => (g.flight.on ? down() : up()) } },
    look: (dx, dy) => {
      looked = 0;
      st.yaw -= dx;
      st.pitch = max(-1.5, min(1.5, st.pitch - dy));
    },
    onPlay: () => {
      sound.vol = shell.prefs.vol;
      sound.start();
    },
    onPause: () => sound.mute(true),
    report: () => g?.stage.report() ?? '',
    test: () => g.tester,
    extras: [
      {
        label: 'The land',
        buttons: [
          ['The map', () => (shell.aside(g.chart), 'stay')],
          ['Fly', () => !g.flight.on && up(), () => !!g?.flight.on],
          ['Grow another land', () => another(1 + floor(Math.random() * 9999))],
          ['The first land again', () => another(5)],
        ],
      },
      { label: 'Go to', buttons: buttons(0, 9) },
      {
        label: 'The view',
        buttons: [
          ['Behind the traveller', () => view(false), () => !st.first],
          ["Through the traveller's eyes", () => view(true), () => st.first],
        ],
      },
      { label: 'The hour', buttons: [['Sunrise', hour(0.99)], ['Morning', hour(0.1)], ['Noon', hour(0.3)], ['Sunset', hour(0.605)], ['Night', hour(0.8)]] }, // prettier-ignore
      {
        label: 'How much is drawn',
        buttons: [['Less', 'low'], ['Middling', 'medium'], ['Everything', 'high']].map(([n, k]) => [n, () => g.quality.use(k), () => g?.quality.name === k]), // prettier-ignore
      },
      { label: 'How fast it runs here', buttons: [['Speed test, about two minutes', () => show(g.bench)]] },
    ],
  });
shell.hands.runAt = PACE[0].runAt;
shell.hands.wheel = k => {
  if (!st.first) st.back = max(3, min(16, st.back * (k > 0 ? 1.1 : 0.91)));
};
shell.onVolume = v => sound.setVolume(v);
for (const [id, words, f] of [
  ['map', 'Map', () => shell.aside(g.chart)],
  ['fly-up', 'Fly', () => up()],
])
  document.body.append(Object.assign(document.createElement('button'), { id, className: 'hud', textContent: words, onclick: f }));
addEventListener('keydown', e => {
  if (!shell.playing || e.repeat || !g) return;
  if (e.code === 'KeyM') shell.aside(g.chart);
  if (e.code === 'KeyG' && !g.flight.on) up();
  if (e.code === 'KeyV') view(!st.first);
});
function another(seed) {
  // where the page is shown inside another its address can't be changed, so the number is left where the next start finds it
  try {
    localStorage.setItem('roam-seed', seed);
    localStorage.removeItem(shell.id);
    shell.state = null;
    location.reload();
  } catch {
    location.search = `?seed=${seed}`;
  }
}

// ------------------------------------------------------------------ the land grows
const chosen = (() => {
    if (ask.has('seed')) return +ask.get('seed');
    try {
      return +localStorage.getItem('roam-seed') || 0;
    } catch {
      return 0;
    }
  })(),
  saved = shell.load(),
  same = saved && Number.isFinite(saved.x) && (!chosen || chosen === saved.seed);
if (same) for (const k in st) if (typeof saved[k] === typeof st[k]) st[k] = saved[k];
if (chosen) st.seed = Math.abs(Math.round(chosen)) % 100000 || 5;
const words = $('title').querySelector('p'),
  first = words.textContent,
  over = $('growing'),
  pic = over.getContext('2d');
let shown = -1e9;
const t0 = performance.now(),
  land = await make({ seed: st.seed, km: +(ask.get('km') ?? (window.BASE_TEST ? 25 : 60)) }, (s, l) => {
    words.textContent = `${s}. This takes half a minute or so.`;
    if (performance.now() - shown < 1500) return;
    if (over.width !== l.n) over.width = over.height = l.n;
    pic.putImageData(new ImageData(paint(l, 1), l.n, l.n), 0, 0);
    shown = performance.now();
  });
const grew = performance.now() - t0;
words.textContent = first;

// ------------------------------------------------------------------ what is drawn
const wind = (land.g.dials.wind * PI) / 180,
  blows = [-sin(wind), cos(wind)],
  stage = new Stage($('view'), {
    sample,
    out,
    wind: blows,
    land: shade,
    tall: 2600,
    dust: [0.62, 0.58, 0.52],
    haze: 0.006,
    gain: 1.75,
    moss: 'mixed',
    uniforms: { ...greenery({ snow: 2650, litter: true }), ...Ways.uniforms(), uPave: { value: [new Vector2(1e7, 1e7), new Vector2(1e7, 1e7)] } },
  }),
  { eye, U, sky } = stage;
U.uBreeze.value.set(...blows, 0.5, 0);
const plants = growing(stage),
  grove = forest(stage, TOUCH ? 1500 : 1900),
  waters = new Waters(stage),
  towns = new Towns(stage),
  skies = new Skies(stage, { high: 1500 }),
  shafts = new Shafts(stage, (x, z) => (sample(x, z), out.rock < 0.2 ? max(0, out.hue) : 0)),
  motes = new Motes(stage),
  one = new Traveller(stage),
  camera = new Follow(eye),
  signs = new Signs(stage),
  DEEP = 1.15; // how far one sinks in: beyond that it is swimming
U.uTurf.value.x = grove.far * 0.92;
stage.body = one.mesh;
stage.put(one.mesh, st);
const quality = new Quality(
  stage,
  {
    plants: v => {
      for (const k in plants) plants[k].amount = v;
      grove.amount = 0.45 + 0.55 * v;
      grove.near = 26 + 32 * v;
      grove.mid = 95 + 70 * v;
    },
    shadows: v => stage.shadowSize(v),
    clouds: v => (shafts.mesh.material.visible = v > 0.35),
  },
  { start: TOUCH ? 'medium' : 'high' },
);
const top = (x, z) => {
    const h = sample(x, z);
    return max(h, out.water);
  },
  flight = new Flight({
    st,
    shell,
    ground: top,
    most: 12000,
    where: () => near(4000)?.name ?? about(st.x, st.z).toLowerCase(),
    onLand: () => down(),
  });
function near(r) {
  let b = null,
    d = r;
  for (const p of land.towns) {
    const e = hypot(p.x - st.x, p.z - st.z);
    if (!p.small && e < d) ((b = p), (d = e));
  }
  return b;
}

// ------------------------------------------------------------------ walking
const ground = {
    h: (x, z) => {
      const h = sample(x, z);
      return out.water > h + DEEP ? out.water - DEEP : h;
    },
    rock: () => max(0, out.rock),
  },
  around = r => grove.around(st.x, st.z, r + 2).concat(towns.around(st.x, st.z, r)),
  look = { sit: 0 };
let looked = 9,
  clock = 0,
  rate = 1,
  wood = 0,
  told = '',
  asked = 0,
  edge = 0;
const wet = () => {
  const h = sample(st.x, st.z);
  return max(0, out.water - h);
};
function onStep({ stone, rock, up, jog, side }) {
  const w = wet() > 0.02;
  sound.step(stone ? 'stone' : w || rock > 0.14 ? 'gravel' : 'sand', w ? 1.5 : 0.8, { jog, up, side });
}
function walk(dt) {
  let want = shell.hands.want();
  const P = PACE[+st.first],
    slow = 1 - 0.55 * smooth(0.25, 1.1, wet());
  Object.assign(body, { walk: P.walk * slow, jog: P.jog * slow, stride: P.stride });
  if (st.first) {
    body.grip = 9;
    one.yaw = st.yaw;
  } else want = gait(dt, want, { st, one, body, looked });
  st.walked += body.step(dt, want, { ground, around, onStep, onLand: v => v > 3 && sound.step('sand', 2.2), still: shell.hands.resting });
}
// The land ends where its map does.
function kept(dt) {
  const m = land.half - 250;
  if (Math.abs(st.x) < m && Math.abs(st.z) < m) return;
  st.x = max(-m, min(m, st.x));
  st.z = max(-m, min(m, st.z));
  if ((edge -= dt) < 0) shell.hint('This is where the land that was grown ends.', 4);
  edge = 6;
}
function figure(dt) {
  const by = around(9),
    air = !body.ground,
    h = ground.h(st.x, st.z),
    on = st.y < h + 0.12 && wet() < 0.6,
    slope = on ? [(ground.h(st.x + 0.5, st.z) - h) * 2, (ground.h(st.x, st.z + 0.5) - h) * 2] : [0, 0],
    w = U.uBreeze.value,
    blow = 1.5 + 6 * w.z * (0.5 + 0.5 * sin(clock * 0.7)),
    turn = st.yaw - one.yaw - 2 * PI * Math.round((st.yaw - one.yaw) / (2 * PI));
  one.update(dt, st, body, { under: (x, z, y) => body.under(x, z, y, ground, by), sit: look.sit, air, slope, wind: [w.x * blow, w.y * blow], gaze: Math.abs(turn) < 2 ? turn : 0, onPlant: null });
  sample(st.x, st.z);
  wood = max(0, out.hue);
  one.uShade.value += (body.shade * (1 - 0.45 * smooth(0.15, 0.6, wood)) - one.uShade.value) * (1 - Math.exp(-dt * 4));
  if (st.first) stage.bodySeen = false;
  else {
    camera.far = st.back;
    camera.height = st.high;
    stage.bodySeen = camera.update(dt, st, st.yaw, st.pitch, (x, z) => { const y = sample(x, z); return max(y, out.water + 0.15); }, by.filter(e => !e.tree)) > 0.8; // prettier-ignore
  }
  one.mesh.visible = stage.bodySeen;
  U.uMan.value.set(st.x - eye.x, st.y - eye.y, st.z - eye.z, air ? 0 : 1);
}
function update(dt) {
  const resting = shell.hands.resting,
    playing = shell.playing,
    f = st.T - floor(st.T),
    lift = flight.on ? flight.lift : 0;
  clock += dt;
  rate += ((resting ? 60 : 1) - rate) * (1 - Math.exp(-dt * 0.9));
  st.T += (dt * rate) / DAY;
  if (playing) {
    st.played += dt;
    flight.on ? flight.step(dt) : walk(dt);
    kept(dt);
  }
  U.uTime.value = clock % 3600;
  sample(st.x, st.z);
  skies.dry = out.hue < -0.6;
  skies.update(dt * min(rate, 8), f);
  U.uHaze.value = 1 / (17000 + min(60000, 14 * lift) - 7000 * min(1, skies.mist * 0.35));
  U.uMist.value.set(0.001 * skies.mist * smooth(600, 60, lift), st.y - lift + 2, 26, 0.1 + 0.22 * (1 - min(1, sky.sun.y * 2.5)));
  look.sit += ((resting ? 1 : 0) - look.sit) * (1 - Math.exp(-dt * 2.2));
  body.dip *= Math.exp(-dt * 5);
  shell.hands.poll(dt);
  looked += dt;
  eye.x = st.x;
  eye.z = st.z;
  eye.yaw = st.yaw;
  eye.pitch = st.pitch;
  eye.roll = 0;
  if (flight.on) {
    eye.y = st.y;
    one.mesh.visible = stage.bodySeen = false;
    U.uMan.value.w = 0;
    stage.rise(lift);
    if ((asked -= dt) < 0) {
      asked = 0.4;
      signs.list = names(lift);
    }
  } else {
    eye.y = st.y + 1.68 - body.dip - look.sit * 0.78 + Math.abs(sin(body.bob)) * 0.045;
    if (st.first) eye.roll = sin(body.bob) * 0.0016;
    figure(dt);
    if (playing && (asked -= dt) < 0) {
      asked = 1;
      const p = townsNear(st.x, st.z, 240).find(q => !q.small && hypot(q.x - st.x, q.z - st.z) < q.r + 60);
      if (p && told !== p.name) shell.hint(`${p.name}, where ${p.n} people live.`, 5);
      if (p) told = p.name;
    }
  }
  U.uCover.value.y = max(1500, eye.y + 1000);
  stage.light(st.T, dt, { inside: flight.on ? 0 : 0.55 * wood });
  if (playing) quality.update(dt);
  const r = lift < 60 ? river(st.x, st.z) : null;
  sound.outdoors({ river: r ? min(1, 0.25 + r.w / 9) / (1 + (max(0, r.d - r.w) / 16) ** 2) : 0, fall: 0, leaves: min(1, wood + 0.2) * skies.now.wind, rain: skies.now.rain });
  shafts.power.value = lift > 30 ? 0 : (1 - stage.overcast) * (0.5 + 0.5 * min(1, skies.mist)) * (sky.sun.y > 0.04 ? 1 : 0.15);
  motes.update(skies.now.rain);
  sound.update({ gust: 0.18 + 0.3 * skies.now.wind, storm: 0, inside: 0, slide: 0, hum: 0, high: 0.4 });
  if (playing) sound.quiet(dt, 0);
}
function draw(full) {
  if (g?.fresh) {
    full = true;
    g.fresh = false;
  }
  waters.tend(full);
  towns.tend(full);
  signs.update();
  stage.draw(0, { full, budget: 2.5, fast: rate > 3 || flight.on });
}
// The names seen from the air: the greatest from far, all of them from near.
function names(lift) {
  const far = max(5000, min(40000, lift * 9));
  return land.towns
    .filter(p => !p.small && hypot(p.x - eye.x, p.z - eye.z) < (p.n > 150 ? far : far * 0.45))
    .slice(0, 40)
    .map(p => ({ x: p.x, y: top(p.x, p.z) + 24, z: p.z, name: p.name, big: p.n > 150 }));
}

// ------------------------------------------------------------------ being somewhere else
function settle(filled) {
  one.place(st, st.yaw);
  camera.snap();
  eye.x = st.x;
  eye.z = st.z;
  if (!filled) stage.settle(0);
  skies.jump();
  update(0);
  draw(true);
}
// The nearest dry and fairly level place.
function foothold(x, z) {
  for (let k = 0; k < 4000; k++) {
    const a = k * 2.4,
      r = 4 * Math.sqrt(k),
      X = x + cos(a) * r,
      Z = z + sin(a) * r,
      h = sample(X, Z);
    if (out.water > h - 0.1 || Math.abs(sample(X + 2, Z) - h) + Math.abs(sample(X, Z + 2) - h) > 1.8) continue;
    return { x: X, z: Z };
  }
  return { x, z };
}
function visit(p) {
  if (flight.on) {
    flight.show(false);
    signs.show(false);
  }
  stage.rise(0, true);
  const q = p.exact ? p : foothold(p.x, p.z);
  Object.assign(st, { pitch: 0, ...p, x: q.x, z: q.z });
  st.y = ground.h(st.x, st.z);
  Object.assign(body, { vx: 0, vz: 0, vy: 0, ground: true, bob: 0, dip: 0 });
  one.yaw = st.yaw;
  settle();
  if (!p.exact && !clearing()) return;
  if (!p.exact) settle();
}
// Not behind a tree trunk, nor with one at the camera: a few steps aside, if that helps. true: stands somewhere else now.
function clearing() {
  const trees = grove.around(st.x, st.z, 34).filter(e => e.tree),
    s = sin(st.yaw),
    c = cos(st.yaw),
    bad = (x, z) =>
      trees.reduce((n, { d }) => {
        const dx = d.x - x,
          dz = d.z - z,
          back = dx * s + dz * c, // behind the traveller, towards the camera
          side = Math.abs(dx * c - dz * s);
        return n + (back > -16 && back < 12 && side < 1.6 + max(0, -back) * 0.12 ? (back > 0 ? 2 : 1) : 0);
      }, 0);
  let b = [bad(st.x, st.z), st.x, st.z];
  for (let k = 1; k < 120 && b[0]; k++) {
    const x = st.x + cos(k * 2.4) * 1.5 * Math.sqrt(k),
      z = st.z + sin(k * 2.4) * 1.5 * Math.sqrt(k),
      n = bad(x, z);
    if (n >= b[0]) continue;
    const h = sample(x, z);
    if (out.water > h - 0.1 || Math.abs(sample(x + 2, z) - h) > 1) continue;
    b = [n, x, z];
  }
  if (b[1] === st.x && b[2] === st.z) return false;
  Object.assign(st, { x: b[1], z: b[2] });
  st.y = ground.h(st.x, st.z);
  return true;
}
function soar(x, z, h, yaw = st.yaw, pitch = -0.5) {
  const back = h / Math.tan(-pitch),
    X = x + sin(yaw) * back,
    Z = z + cos(yaw) * back;
  if (!flight.on) flight.show(true);
  signs.show(true);
  Object.assign(st, { x: X, z: Z, y: max(top(x, z) + h, top(X, Z) + 30), yaw, pitch });
  Object.assign(body, { vx: 0, vz: 0, vy: 0, ground: true, bob: 0, dip: 0 });
  eye.x = X;
  eye.y = st.y;
  eye.z = Z;
  flight.lift = st.y - top(X, Z);
  asked = 0;
  stage.rise(flight.lift, true);
  settle();
}
const up = () => shell.blink(() => soar(st.x, st.z, 260)),
  down = () => shell.blink(() => visit({ x: st.x, z: st.z, yaw: st.yaw }));
function view(v) {
  st.first = v;
  shell.hands.runAt = PACE[+v].runAt;
  camera.snap();
  one.lastYaw = undefined;
  if (!v) one.yaw = st.yaw;
}
const toward = (x, z, X, Z) => atan2(x - X, z - Z), // stand at x, z and look at X, Z
  beside = (p, d = p.r + 34) => {
    // outside a town, where one sees it whole: on the driest level side
    let best = null;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 2 * PI,
        x = p.x + sin(a) * d,
        z = p.z + cos(a) * d,
        h = sample(x, z);
      if (out.water > -1e8) continue;
      const s = -Math.abs(h - sample(p.x, p.z) - 5) - 12 * max(0, out.hue);
      if (!best || s > best.s) best = { s, x, z, yaw: toward(x, z, p.x, p.z), pitch: -0.03 };
    }
    return best ?? { x: p.x, z: p.z, yaw: 0 };
  };

// ------------------------------------------------------------------ where to go first
function sights() {
  const { g: l, n, size: C, half } = land,
    at = i => [((i % n) + 0.5) * C - half, (((i / n) | 0) + 0.5) * C - half],
    inner = i => i % n > 12 && i % n < n - 12 && i > 12 * n && i < (n - 12) * n,
    best = f => {
      let b = -1,
        v = 0;
      for (let i = 0; i < n * n; i++) {
        if (!inner(i)) continue;
        const s = f(i);
        if (s > v) ((v = s), (b = i));
      }
      return b;
    },
    pools = lakes(0.6).filter(o => !o.salt),
    big = land.towns.filter(p => !p.small),
    // the town with the most lake near it
    lakeside = big
      .map(p => ({ p, l: pools.reduce((s, o) => s + o.squares.filter(i => hypot(at(i)[0] - p.x, at(i)[1] - p.z) < 1500).length, 0) }))
      .filter(o => o.l > 8 && o.p.n > 30)
      .sort((a, b) => min(b.l, 80) * b.p.n - min(a.l, 80) * a.p.n)[0]?.p,
    list = [],
    add = (name, f) => list.push([name, f]),
    shore = o => {
      // on land by a lake, looking over the most water
      let b = null;
      for (const i of o.squares)
        for (const d of [1, -1, n, -n]) {
          if (l.pool[i + d] || l.ocean[i + d]) continue;
          const [x, z] = at(i + d),
            s = hypot(x - o.x, z - o.z) - 60 * l.trees[i + d] * 10;
          if (!b || s > b.s) b = { s, x, z };
        }
      return b ? { x: b.x, z: b.z, yaw: toward(b.x, b.z, o.x, o.z) } : { x: o.x, z: o.z };
    };
  if (lakeside) add(`${lakeside.name}, by a lake`, () => beside(lakeside));
  if (pools[0]) add(`The largest lake, ${pools[0].km2.toFixed(0)} km²`, () => shore(pools[0]));
  if (big[0]) add(`${big[0].name}, the largest town`, () => beside(big[0]));
  const r = best(i => (l.ocean[i] || l.pool[i] ? 0 : l.q[i])),
    [rx, rz] = at(r),
    b = river(rx, rz);
  add('The greatest river', () => ({ x: rx + (b?.w ?? 0) + 14, z: rz, yaw: 0.7 }));
  const forestAt = best(i => (l.cover[i] === 6 ? l.trees[i] * (l.q[i] > 0.02 ? 1.2 : 1) : 0)),
    sand = best(i => (l.cover[i] === 9 ? 2 - l.steep[i] * 9 - l.moist[i] : 0)),
    peak = best(i => l.h[i] * (l.steep[i] < 0.5 ? 1 : 0.7) * (l.trees[i] < 0.2 ? 1 : 0.75));
  add('Deep in the forest', () => ({ x: at(forestAt)[0], z: at(forestAt)[1], yaw: 1 }));
  add('The desert', () => ({ x: at(sand)[0], z: at(sand)[1], yaw: 2 }));
  add('The highest mountain', () => ({ x: at(peak)[0], z: at(peak)[1], yaw: 0.4, pitch: -0.12 }));
  const salt = lakes(0.5).find(o => o.salt);
  if (salt) add('A salt lake', () => shore(salt));
  const coast = big.find(p => p !== big[0] && [6, -6, 6 * n, -6 * n].some(d => l.ocean[p.at + d]));
  if (coast) add(`${coast.name}, by the sea`, () => beside(coast));
  return list.slice(0, 9);
}
goTo.push(...sights());
const box = [...document.querySelectorAll('#extras button')].filter(b => /^Place \d$/.test(b.textContent));
box.forEach((b, k) => (goTo[k] ? (b.textContent = goTo[k][0]) : (b.hidden = true)));
const home = () => visit(goTo[0][1]());

// ------------------------------------------------------------------ measured and looked at after every change
const scene = (name, k, T) => ({
    name,
    set() {
      skies.set('fair');
      skies.jump();
      st.T = T;
      visit({ ...(goTo.find(o => o[0].includes(k)) ?? goTo[0])[1](), T });
    },
  }),
  bench = new Bench({
    stage,
    update,
    draw,
    scenes: [
      scene('By a lake', goTo[0][0], 0.12),
      scene('The great river', 'greatest river', 0.2),
      scene('In the forest', 'forest', 0.25),
      scene('In the desert', 'desert', 0.1),
      scene('On the mountain', 'mountain', 0.3),
      scene('The largest town', 'largest town', 0.6),
      { name: 'From the air', set: () => ((st.T = 0.14), soar(0, 0, 2500)) },
      scene('Night', goTo[0][0], 0.8),
    ],
    keep() {
      const was = { ...st },
        auto = quality.auto,
        fly = flight.on;
      quality.auto = false;
      shell.ready = false;
      shell.playing = true;
      document.body.classList.remove('play');
      return () => {
        if (flight.on && !fly) (flight.show(false), signs.show(false), stage.rise(0, true));
        Object.assign(st, was);
        quality.auto = auto;
        settle();
        shell.ready = true;
        document.body.classList.add('play');
      };
    },
  }),
  tester = new Tour({
    game: 'roam',
    shell,
    bench,
    at: () => [st.x, st.z],
    wrong: () => (!Number.isFinite(st.x + st.y + st.z) ? 'where the traveller is has stopped being a number' : !flight.on && st.y < sample(st.x, st.z) - 1.2 && 'under the ground'),
  });
g = { stage, land, quality, bench, tester, flight, signs, fresh: false };
g.chart = chart({
  me: () => st,
  onShut: () => shell.play(),
  acts: [
    ['Go there', p => { shell.play(); shell.blink(() => visit(p.id ? beside(land.towns.find(q => q.id === p.id)) : { x: p.x, z: p.z, yaw: st.yaw })); }], // prettier-ignore
    ['Fly over it', p => { shell.play(); shell.blink(() => soar(p.x, p.z, p.mark === 'land' ? 1400 : 220)); }], // prettier-ignore
  ],
});
shell.state = () => (flight.on ? { ...st, ...foothold(st.x, st.z) } : { ...st });
window.game = { st, stage, body, shell, eye, U, land, plants, grove, waters, towns, skies, one, camera, quality, bench, tester, flight, sound, grew, goTo, chart: g.chart, visit, soar, view, update, draw, settle, sample, out, water, river, set: o => { Object.assign(st, o); if (o.y === undefined) st.y = ground.h(st.x, st.z); one.yaw = st.yaw; settle(); } }; // prettier-ignore

// ------------------------------------------------------------------ off
view(st.first);
if (!same) Object.assign(st, goTo[0][1]());
eye.x = st.x;
eye.z = st.z;
const programs = stage.compile();
for (let l = stage.clip.lv.length - 1; l >= 0; l--) {
  stage.settle(0, l);
  await new Promise(r => setTimeout(r));
}
quality.push();
await programs;
same ? visit({ x: st.x, z: st.z, yaw: st.yaw, pitch: st.pitch, exact: true }) : home();
over.classList.add('done');
setTimeout(() => over.remove(), 1500);
shell.open({ saved: same && st.played > 5, go: 'Walk', home: 'Back to the start', onAgain: home, onHome: home });
if (!window.BASE_TEST)
  stage.run(dt => {
    if (!shell.paused) {
      update(dt);
      draw(false);
    }
    return shell.playing;
  });

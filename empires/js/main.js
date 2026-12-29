// The page: an island, a line of years with everybody on it, and what one can ask.
import * as THREE from 'base/vendor/three.module.min.js';
import { open } from './isle.js';
import { Film, EVERY } from './film.js';
import { Island } from './island.js';
import { Towns } from './towns.js';
import { tell, chain, num, about, cap } from './tell.js';
import { KNOWS } from './minds.js';
import { titleOf } from './realms.js';

const LANDS = {
    volcano: { name: 'The volcano', text: 'The island of the film: 28 km across, steep, with good ground only by the sea.', seed: 5 },
    forest: { name: 'The great forest', text: '45 km across, wet and fertile. Room for several realms.', seed: 2 },
    lakes: { name: 'Two lakes', text: 'Mountains all round, a dry plain and two lakes inside.', seed: 2 },
    basin: { name: 'The dry basin', text: 'Forest outside, desert within. Few places to live.', seed: 3 },
  },
  $ = id => document.getElementById(id),
  { min, max, hypot, floor, round, sin, cos, PI, exp } = Math,
  make = (tag, o = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), o);
    e.append(...kids.filter(k => k !== null));
    return e;
  },
  still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// -------------------------------------------------------------------- the picture
const canvas = $('view'),
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setClearColor(0x26617f);
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(38, 1, 0.3, 900),
  // where one looks, from how far, how steeply and from which side
  eye = { x: 0, z: 0, d: 60, tilt: 0.95, turn: 0 },
  goal = { ...eye };
let land, island, towns, film, w,
  year = 0,
  playing = true,
  speed = 7,
  hold = 0,
  shown = -1,
  end = 1000,
  chosen = null,
  said = null,
  sparks = [],
  busy = false; // prettier-ignore

function size() {
  const W = innerWidth,
    H = innerHeight;
  renderer.setPixelRatio(min(devicePixelRatio || 1, 2));
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  // the strip covers the lower part, so the middle of the island sits above it
  const under = $('strip').hidden ? 0 : $('strip').offsetHeight + 10;
  camera.setViewOffset(W, H, 0, under / 2, W, H);
  camera.updateProjectionMatrix();
  drawShares();
}
addEventListener('resize', size);
const wideEnough = () => {
  const across = island.wide * (land === 'volcano' ? 0.8 : 0.86),
    a = (camera.fov * PI) / 360;
  return max(across / 2 / Math.tan(a) / camera.aspect, (across * 0.62) / 2 / Math.tan(a) / 0.72);
};
function look() {
  const h = island ? max(0, island.floor(eye.x, eye.z)) : 0;
  camera.position.set(eye.x + eye.d * cos(eye.tilt) * sin(eye.turn), h + eye.d * sin(eye.tilt), eye.z + eye.d * cos(eye.tilt) * cos(eye.turn));
  if (island) camera.position.y = max(camera.position.y, island.floor(camera.position.x, camera.position.z) + 0.5);
  camera.lookAt(eye.x, h, eye.z);
}

// -------------------------------------------------------------------- colours: far enough apart to tell neighbours from each other
const INKS = [[196, 48, 40], [44, 92, 178], [232, 178, 38], [122, 56, 150], [22, 140, 128], [236, 118, 34], [226, 104, 150], [150, 196, 60], [240, 232, 214], [108, 176, 226], [170, 22, 92], [172, 148, 104], [20, 96, 60], [255, 150, 120]]; // prettier-ignore
let inks, taken, colours, of;
function colourOf(id, now) {
  if (inks[id] !== undefined) return inks[id];
  const used = new Array(INKS.length).fill(0);
  for (const r of now.values()) if (inks[r.id] !== undefined) used[inks[r.id]] += 1 + r.n;
  let b = 0;
  for (let k = 0; k < INKS.length; k++) if (used[k] * 1000 + (taken[k] ?? 0) < used[b] * 1000 + (taken[b] ?? 0)) b = k;
  taken[b] = (taken[b] ?? 0) + 1;
  return (inks[id] = b);
}

async function begin(name, seed) {
  busy = true;
  $('wait').hidden = false;
  $('strip').hidden = true;
  $('card').hidden = true;
  chosen = null;
  if (land !== name) {
    const [o, picture] = await Promise.all([
      fetch(new URL(`../lands/${name}.json`, import.meta.url)).then(r => r.json()),
      new Promise((ok, no) => Object.assign(new Image(), { onload: e => ok(e.target), onerror: no, src: new URL(`../lands/${name}.jpg`, import.meta.url).href })),
    ]);
    const isle = await open(o);
    if (island) scene.remove(island.group);
    if (towns) scene.remove(towns.group);
    island = new Island(isle, picture);
    scene.add(island.group);
    land = name;
  }
  if (towns) scene.remove(towns.group);
  towns = new Towns(island);
  scene.add(towns.group);
  film = new Film(island.isle, seed);
  w = film.w;
  inks = {};
  taken = {};
  year = 0;
  shown = -1;
  end = 1000;
  said = null;
  hold = 0;
  $('to').max = end;
  sparks.forEach(s => scene.remove(s.o));
  sparks = [];
  $('said').textContent = 'Nobody lives here yet.';
  shares.on = 0;
  $('wait').hidden = true;
  $('strip').hidden = false;
  size();
  Object.assign(eye, { x: 0, z: 0, d: wideEnough() * 1.25, tilt: 0.95, turn: 0 });
  Object.assign(goal, eye, { d: wideEnough() });
  film.grow(EVERY * 2);
  $('follow').checked = true;
  play(true);
  busy = false;
}

// -------------------------------------------------------------------- a year on the screen
function paint(force) {
  const k = max(1, floor(year / EVERY));
  if (k === shown && !force) return;
  const f = film.at(k * EVERY);
  if (!f) return;
  shown = k;
  const by = $('shows').value,
    kinds = by === 'realm' ? null : f[by];
  of = new Uint16Array(w.places.length);
  colours = [[0, 0, 0], ...INKS];
  if (kinds) for (let i = 0; i < f.id.length; i++) of[f.id[i]] = 1 + ((kinds[i] * 5) % INKS.length);
  else for (let i = 0; i < f.id.length; i++) if (f.realms.has(f.realm[i])) of[f.id[i]] = 1 + colourOf(f.realm[i], f.realms);
  island.colour(film.region, of, colours);
  if (force || film.waysAt !== shown) {
    const many = film.road.reduce((a, b) => a * 31 + b, 7) | 0; // drawn again only when a road changed
    if (many !== film.drawn || force) island.ways(film.links, film.road);
    film.drawn = many;
    film.waysAt = shown;
  }
  towns.show(f, w.places, colours, of);
  $('year').textContent = `Year ${floor(year)}`;
  if (chosen) card();
}
// What happened between two years: the greatest of it is said, and shown where it was.
const LOUD = { empire: 9, fallen: 8, faded: 6, bent: 8, further: 9, turn: 6, claim: 7, arrive: 6, creed: 5, plague: 7, seized: 6, league: 5, union: 5, revolt: 4, sacked: 4, great: 4, taken: 3, war: 3, learned: 4, coup: 4, famine: 2, wall: 1, battle: 2, landed: 5, regent: 5 };
const loud = e => (LOUD[e.kind] ?? 0) + e.w * 1.6 + (e.kind === 'revolt' ? min(3, e.n / 8) : 0) + (e.kind === 'great' ? e.n * 0.7 : 0);
function happens(a, b) {
  let top = null;
  for (let y = floor(a) + 1; y <= floor(b); y++)
    for (const e of film.byYear[y] ?? []) {
      const v = loud(e);
      if (e.place && ['battle', 'taken', 'sacked', 'plague', 'revolt', 'claim'].includes(e.kind) && sparks.length < 24) spark(e);
      if (v > 5.4 && (!top || v > loud(top))) top = e;
    }
  if (!top || (said && performance.now() - said.t < 1900 && loud(top) <= loud(said.e))) return;
  say(top);
}
const where = e => w.places[e.place] ?? (e.kind === 'arrive' ? { at: e.at } : w.realms[e.realm]?.seat);
function say(e) {
  said = { e, t: performance.now() };
  $('said').textContent = tell(w, e);
  const p = where(e);
  if ($('follow').checked && p && !still) {
    const [x, z] = island.spot(p.at),
      near = e.w > 2 || loud(e) > 7;
    Object.assign(goal, { x: x * (near ? 0.85 : 0.45), z: z * (near ? 0.85 : 0.45), d: wideEnough() * (near ? 0.5 : 0.8), tilt: near ? 0.78 : 0.9, turn: (goal.turn ?? 0) + (near ? 0.12 : 0.04) });
  }
  if (loud(e) > 8 && playing) hold = 1.6;
}
// A burst where they fight, smoke where it burns.
const DISC = new THREE.RingGeometry(0.72, 1, 40).rotateX(-PI / 2);
function spark(e) {
  const p = w.places[e.place],
    [x, z] = island.spot(p.at),
    o = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ color: e.kind === 'plague' ? 0x2a2438 : e.kind === 'revolt' || e.kind === 'claim' ? 0xffe08a : 0xff5a2a, transparent: true, depthWrite: false, depthTest: false }));
  o.position.set(x, island.floor(x, z) + 0.12, z);
  scene.add(o);
  sparks.push({ o, t: 0, r: min(4.5, 0.9 + (e.kind === 'plague' ? 3.2 : 0) + (e.n ?? 0) ** 0.25 * 0.25) });
}

// -------------------------------------------------------------------- the line: how many live under whom, year by year
const shares = { on: 0 };
function drawShares() {
  if (!film) return;
  const c = $('shares'),
    W = round(c.clientWidth * min(2, devicePixelRatio || 1)),
    H = round(c.clientHeight * min(2, devicePixelRatio || 1));
  if (!W) return;
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
    shares.on = 0;
  }
  const g = c.getContext('2d');
  if (!shares.on) {
    g.clearRect(0, 0, W, H);
    shares.top = shares.top0 = land === 'volcano' ? 30000 : 170000;
  }
  const step = (EVERY / end) * W;
  for (; shares.on < film.frames.length; shares.on++) {
    const f = film.frames[shares.on],
      x = (f.year / end) * W,
      tall = H * min(1, (f.row.pop / shares.top) ** 0.6);
    let y = H;
    const l = [...f.realms.values()].sort((a, b) => a.id - b.id);
    let free = f.row.pop;
    for (const r of l) {
      const h = (r.pop / f.row.pop) * tall,
        [a, b, d] = INKS[colourOf(r.id, f.realms)];
      g.fillStyle = `rgb(${a} ${b} ${d})`;
      g.fillRect(x - step, y - h, step + 1, h + 0.6);
      y -= h;
      free -= r.pop;
    }
    g.fillStyle = '#a99874';
    g.fillRect(x - step, H - tall, step + 1, max(0, (free / f.row.pop) * tall));
  }
}

// -------------------------------------------------------------------- names over the island
const labels = [];
function name3() {
  const f = film.frames[shown - 1];
  if (!f) return;
  const W = innerWidth,
    H = innerHeight - $('strip').offsetHeight - 16,
    l = [],
    v = new THREE.Vector3();
  for (const r of f.realms.values()) if (r.n > 2) l.push({ s: r.pop, p: w.places[r.seat], t: r.title, k: '' });
  if (eye.d < island.wide * 0.75) for (let k = 0; k < f.id.length; k++) l.push({ s: f.pop[k] / 1e6, p: w.places[f.id[k]], t: w.places[f.id[k]].name, k: 'town' });
  l.sort((a, b) => b.s - a.s);
  const had = [],
    most = W < 620 ? 9 : 18;
  let n = 0;
  for (const o of l) {
    if (n >= most) break;
    const [x, z] = island.spot(o.p.at);
    v.set(x, island.floor(x, z) + 0.2 + (towns.tall.get(o.p.id) ?? 0), z).project(camera);
    const X = (v.x * 0.5 + 0.5) * W,
      Y = (-v.y * 0.5 + 0.5) * innerHeight,
      big = o.k ? 15 : min(27, 15 + 26 * (o.s / f.row.pop)),
      half = o.t.length * big * 0.215,
      y = Y - big - (o.k ? 14 : 20);
    if (v.z > 1 || X - half < 4 || X + half > W - 4 || y < 6 || Y > H) continue;
    if (had.some(b => Math.abs(b[0] - X) < b[2] + half + 6 && Math.abs(b[1] - y) < (b[3] + big) * 0.62)) continue;
    had.push([X, y, half, big]);
    const e = (labels[n] ??= $('names').appendChild(make('b')));
    n++;
    if (e.textContent !== o.t) e.textContent = o.t;
    e.className = o.k;
    e.style.cssText = `font-size:${big.toFixed(0)}px;transform:translate(${X.toFixed(1)}px,${y.toFixed(1)}px) translateX(-50%)`;
  }
  for (let k = 0; k < labels.length; k++) labels[k].hidden = k >= n;
}

// -------------------------------------------------------------------- what one can ask
const LIFE = { council: 'A council rules', king: 'A crown rules', priests: 'Priests rule', league: 'Free towns bound by an oath', elders: 'Its elders decide' };
function card() {
  const f = film.frames[shown - 1],
    el = $('card'),
    k = f?.id.indexOf(chosen) ?? -1,
    p = w.places[chosen];
  if (k < 0) {
    if (p) el.replaceChildren(shut(), make('h2', { textContent: p.name }), make('p', { textContent: p.since > year ? 'Nobody has settled here yet.' : 'Nobody lives here any more.' }));
    return;
  }
  const r = f.realms.get(f.realm[k]),
    out = [shut(), make('h2', { textContent: p.name })],
    say = t => out.push(make('p', { textContent: t }));
  say(`${about(f.pop[k])} people, mostly ${w.folks[f.folk[k]].name}. Most of them follow ${w.creeds[f.creed[k]].name}. Founded in the year ${p.since}.`);
  if (!r) say('No ruler but its own elders.');
  else {
    const l = w.people[r.ruler],
      total = Object.values(r.hands).reduce((a, b) => a + b, 0);
    out.push(make('h3', { textContent: cap(r.title) }));
    say(`${LIFE[r.rule]}${l ? `, ${l.name} ${l.line} at its head` : ''}. ${r.n === 1 ? 'One town' : `${r.n} towns`}, ${about(r.pop)} people.${p.id === r.seat ? ' This is its seat.' : ''}`);
    if (r.edge) say(`${r.edge === 1 ? 'One of its towns lies' : `${r.edge} of its towns lie`} on a border and ${r.edge === 1 ? 'has' : 'have'} to be defended.`);
    say(`Taxes take ${round(r.tax * 100)} in every 100${r.paid < 0.9 ? ', and that is too little to pay everybody' : ''}. ${r.mean > 0.68 ? 'Most towns are content.' : r.mean > 0.5 ? 'Some towns grumble.' : 'Many towns would rather leave.'}`);
    out.push(make('h3', { textContent: 'Who lives from the taxes, in 1,000 people' }));
    const rows = [['Officials', 'officials'], ['Soldiers', 'soldiers'], ['Keeping up what was built', 'keep'], ['Splendour', 'court'], ['Faith', 'temple'], ['Learning', 'school'], ['Roads and walls', 'works']].map(([t, q]) => [t, r.hands[q]]), // prettier-ignore
      top = max(...rows.map(a => a[1]));
    if (total > 1) out.push(make('div', { className: 'bars' }, ...rows.flatMap(([t, v]) => [make('span', { textContent: t }), make('i', { style: `width:${(100 * v) / top}%` }), make('span', { textContent: ((1000 * v) / r.pop).toFixed(1) })])));
  }
  el.replaceChildren(...out);
}
const shut = () => make('button', { className: 'x', textContent: '×', ariaLabel: 'Close', onclick: () => ((chosen = null), ($('card').hidden = true)) });
function sheet(...kids) {
  $('page').replaceChildren(...kids);
  if (!$('sheet').open) $('sheet').showModal();
  $('page').scrollTop = 0;
}
$('shut').onclick = () => $('sheet').close();
$('sheet').onclick = e => e.target === $('sheet') && $('sheet').close();
$('told').onclick = () => {
  play(false);
  const l = [];
  for (let y = 1; y <= year; y++) for (const e of film.byYear[y] ?? []) if (loud(e) > 6.4) l.push(e);
  l.reverse();
  sheet(
    make('h2', { textContent: 'What happened' }),
    make('p', { textContent: l.length ? 'The latest first. Press one to go there.' : 'Nothing worth telling yet.' }),
    make('ol', {}, ...l.slice(0, 260).map(e => {
      const why = chain(w, e, 2).map(c => tell(w, c));
      return make('li', {}, make('button', { onclick: () => { $('sheet').close(); go(e.year); say(e); } }, make('b', { textContent: e.year }), make('span', { textContent: tell(w, e) + (why.length && !['landed'].includes(e.kind) ? ` It began with this: ${why[0]}` : '') })));
    })),
  ); // prettier-ignore
};
$('world').onclick = () => {
  const f = film.frames.at(-1),
    known = KNOWS.filter((_, i) => (w.ever ?? 0) & (1 << i)).map(k => k.name);
  sheet(
    make('h2', { textContent: 'The island' }),
    make('p', { textContent: 'Every history here is worked out while you watch. Nobody decides that there will be an empire, or whether it lives for gold, faith or learning.' }),
    make('div', { className: 'row' },
      make('button', { className: 'go', textContent: 'Another history', onclick: () => { $('sheet').close(); begin(land, 1 + floor(Math.random() * 99999)); } }),
      make('button', { textContent: `${end + 500} years`, onclick: () => { end += 500; $('to').max = end; shares.on = 0; drawShares(); $('sheet').close(); play(true); } })),
    make('h3', { textContent: 'Other islands' }),
    make('div', { className: 'lands' }, ...Object.entries(LANDS).map(([k, o]) => {
      const b = make('button', { onclick: () => { $('sheet').close(); begin(k, o.seed); } }, make('img', { src: new URL(`../lands/${k}.jpg`, import.meta.url).href, alt: '', loading: 'lazy' }), make('b', { textContent: o.name }), make('small', { textContent: o.text }));
      b.setAttribute('aria-pressed', k === land);
      return b;
    })),
    make('h3', { textContent: `This history, by the year ${w.year}` }),
    make('p', { textContent: f ? `${num(f.row.pop)} people in ${f.row.places} towns and villages. History number ${w.seed}. What they have found out: ${known.length ? known.join(', ') : 'nothing new yet'}.` : '' }),
  ); // prettier-ignore
};
function play(on) {
  playing = on;
  if (on && year >= end) go(0);
  $('play').textContent = on ? 'Stop' : 'Play';
}
$('play').onclick = () => play(!playing);
function go(y) {
  film.grow(min(end, y), 4000);
  year = max(EVERY, min(y, w.year));
  if ($('follow').checked) Object.assign(goal, { x: 0, z: 0, d: wideEnough(), tilt: 0.95 });
  // the last great thing before it, so that the words belong to the year
  let e = null;
  for (let y = floor(year); y > year - 60 && y > 0 && !e; y--) for (const o of film.byYear[y] ?? []) if (loud(o) > 6.4 && (!e || loud(o) > loud(e))) e = o;
  said = null;
  $('said').textContent = e ? tell(w, e) : 'Quiet years.';
  paint(true);
  $('to').value = year;
  drawShares();
}
let wish = null;
$('to').oninput = e => {
  play(false);
  wish = +e.target.value;
};
$('shows').onchange = () => paint(true);

// -------------------------------------------------------------------- fingers and mouse
const fingers = new Map();
let moved = 0,
  pinch = null;
const mine = () => ($('follow').checked = false),
  drag = (dx, dy) => {
    const k = (eye.d * 2 * Math.tan((camera.fov * PI) / 360)) / innerHeight,
      a = eye.turn,
      u = -dx * k,
      v = (-dy * k) / sin(eye.tilt),
      R = island.wide * 0.55;
    goal.x = eye.x = max(-R, min(R, eye.x + u * cos(a) + v * sin(a)));
    goal.z = eye.z = max(-R, min(R, eye.z - u * sin(a) + v * cos(a)));
  },
  zoom = k => (goal.d = max(3.5, min(wideEnough() * 1.5, goal.d * k)));
canvas.onpointerdown = e => {
  if (e.isTrusted) canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size === 1) moved = 0;
  pinch = null;
};
canvas.onpointermove = e => {
  const p = fingers.get(e.pointerId);
  if (!p || busy) return;
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  moved += hypot(dx, dy);
  if (moved < 7) return;
  mine();
  if (fingers.size === 1) {
    if (e.buttons === 2 || e.shiftKey) {
      goal.turn = eye.turn -= dx * 0.006;
      goal.tilt = eye.tilt = max(0.25, min(1.5, eye.tilt + dy * 0.005));
    } else drag(dx, dy);
    return;
  }
  const [a, b] = [...fingers.values()],
    now = { d: hypot(a.x - b.x, a.y - b.y), t: Math.atan2(a.y - b.y, a.x - b.x), y: (a.y + b.y) / 2 };
  if (pinch) {
    zoom(pinch.d / max(20, now.d));
    eye.d = goal.d;
    let t = now.t - pinch.t;
    if (t > PI) t -= 2 * PI;
    if (t < -PI) t += 2 * PI;
    goal.turn = eye.turn += t;
    goal.tilt = eye.tilt = max(0.25, min(1.5, eye.tilt + (now.y - pinch.y) * 0.004));
  }
  pinch = now;
};
const lift = e => {
  const had = fingers.delete(e.pointerId);
  pinch = null;
  if (had && e.type === 'pointerup' && moved < 7 && !fingers.size) tap(e.clientX, e.clientY);
};
canvas.onpointerup = lift;
canvas.onpointercancel = lift;
canvas.oncontextmenu = e => e.preventDefault();
canvas.onwheel = e => {
  e.preventDefault();
  mine();
  zoom(exp(max(-60, min(60, e.deltaY)) * 0.004));
};
addEventListener('keydown', e => {
  if (e.target.matches('input,select,button') || $('sheet').open) return;
  const d = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
  if (d) (mine(), drag(...d));
  else if (e.key === ' ') play(!playing);
  else if (e.key === '+') zoom(0.85);
  else if (e.key === '-') zoom(1.18);
});
function tap(x, y) {
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  // step along the way one looks until it goes into the ground
  const { origin: o, direction: d } = ray.ray;
  let t = 0;
  for (; t < 400; t += 0.1) if (o.y + d.y * t < island.floor(o.x + d.x * t, o.z + d.z * t)) break;
  const X = o.x + d.x * t,
    Z = o.z + d.z * t;
  let best = null;
  for (const p of towns.now ?? []) {
    const v = hypot(p.x - X, p.z - Z) - p.r;
    if (!best || v < best.v) best = { v, id: p.id };
  }
  const c = island.cell(X, Z);
  if (best && best.v > 1.2) best = c >= 0 && film.region[c] ? { id: film.region[c] } : null;
  if (!best) return void ((chosen = null), ($('card').hidden = true));
  chosen = best.id;
  $('card').hidden = false;
  card();
}

// -------------------------------------------------------------------- and it goes on
let last = performance.now(),
  tick = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = min(0.1, (t - last) / 1000);
  last = t;
  if (busy || !film) return;
  if (wish !== null) {
    // the years up to there may still have to happen
    film.grow(wish, 60);
    year = max(EVERY, min(wish, w.year));
    $('year').textContent = `Year ${floor(year)}`;
    if (w.year >= wish) wish = null;
    paint();
    drawShares();
  } else if (playing && !$('sheet').open) {
    const was = year,
      slow = hold > 0 ? 0.12 : 1;
    hold -= dt;
    year = min(end, w.year, year + dt * speed * slow);
    if (floor(year) > floor(was)) {
      happens(was, year);
      $('to').value = year;
    }
    paint();
    if (year >= end) play(false);
  }
  // a little ahead of whoever watches, and never for long
  if (w.year < min(end, year + 40)) {
    film.grow(min(end, year + 40), 9);
    if (tick % 12 === 0) drawShares();
  }
  const k = 1 - exp(-dt * 1.7);
  for (const q of ['x', 'z', 'd', 'tilt', 'turn']) eye[q] += (goal[q] - eye[q]) * k;
  for (const s of sparks) {
    s.t += dt * 1.1;
    s.o.scale.setScalar(0.2 + s.r * s.t ** 0.6);
    s.o.material.opacity = 1 - s.t;
    if (s.t >= 1) (scene.remove(s.o), s.o.material.dispose());
  }
  sparks = sparks.filter(s => s.t < 1);
  island.time.value = still ? 0 : t / 1000;
  look();
  renderer.render(scene, camera);
  if (tick++ % 2 === 0) name3();
}
size();
requestAnimationFrame(frame);
begin('volcano', LANDS.volcano.seed).catch(e => {
  $('wait').textContent = 'The island could not be opened. Please load the page again.';
  throw e;
});
window.empires = { go, begin, eye, goal, look, play, get film() { return film; }, frame: () => renderer.render(scene, camera), titleOf }; // prettier-ignore

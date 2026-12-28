// Weir: one valley where the water really runs. What every game shares is in base/. The rules are in flow.js (water), dams.js, beavers.js and
// wheels.js, none of which draws anything; this file puts them in front of somebody.
import { Stage, TOUCH } from 'base/stage.js';
import { Shell } from 'base/shell.js';
import { Walker } from 'base/walker.js';
import { Sound } from 'base/sound.js';
import { Traveller } from 'base/traveller.js';
import { Follow } from 'base/follow.js';
import { gait, PACE } from 'base/gait.js';
import { sandV } from 'base/glsl.js';
import { turfF } from 'base/glsl-green.js';
import { greenery } from 'base/plants.js';
import { Skies } from 'base/air.js';
import { Puffs } from 'base/water.js';
import { Homes } from 'base/homes.js';
import { Bodies } from 'base/bodies.js';
import { Rings, Splash } from 'base/splash.js';
import { Quality } from 'base/quality.js';
import { Bench, show } from 'base/bench.js';
import { Tour } from 'base/tour.js';
import { smooth } from 'base/random.js';
import { sample, out, mid, bedAt, riverZ, riverBed, HEAD, FOOT, RIVER, WEIR, MILL, MILL2, RACE2, LEAT, OLD, TOP, source } from './land.js';
import { valley, passing, feeds, WEATHER } from './valley.js';
import { Skin } from './skin.js';
import { Sticks } from './sticks.js';
import { Mills } from './mills.js';
import { Dams, NOTCH } from './dams.js';
import { Beavers } from './beavers.js';
import { Felled } from './felled.js';
import { site, WORK } from './wheels.js';
import { growing, forest, boggy } from './grows.js';
import { Trickles } from './trickles.js';
import { SHOWS, SEEPS, stream } from './source.js';
import { Life } from './pools.js';
import { Leaning, freeOf } from './leaning.js';
import { Shoal } from './shoal.js';
import { COATS } from './kinds.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  DAY = 1500,
  HURRY = 12;
const HOME = { x: mid(-36) + 11, z: -34, yaw: 0.75, pitch: -0.1 };
const st = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, T: 0.2, back: 6, high: 0.6, first: false, above: false, fast: false, weather: 'fair', played: 0 };
const stage = new Stage(document.getElementById('view'), {
    sample,
    out,
    wind: [0.45, 0.89],
    land: { v: sandV, f: boggy },
    tall: 200,
    dust: [0.46, 0.54, 0.54],
    haze: 0.01,
    gain: 1.75,
    moss: true,
    uniforms: greenery({ snow: 1e5 }),
  }),
  { eye, U, sky } = stage;
U.uBreeze.value.set(0.45, 0.89, 0.4, 0);
const sound = new Sound(),
  body = new Walker(st),
  plants = growing(stage),
  felled = [];
const grove = forest(stage, TOUCH ? 380 : 560, (x, z) => (!freeOf(x, z) || felled.some(f => Math.hypot(f[0] - x, f[1] - z) < 0.1) ? 0 : 1)),
  skies = new Skies(stage, { high: 900 }),
  homes = new Homes(stage, { homes: [], road: () => 99, sample, dry: () => 1 }),
  one = new Traveller(stage, { cloth: [0.085, 0.024, 0.018], dust: [0.1, 0.075, 0.045] }),
  camera = new Follow(eye),
  rings = new Rings(stage),
  splash = new Splash(stage),
  spray = new Puffs(stage, 22);
U.uTurf.value.x = grove.far * 0.9;
stage.body = one.mesh;
stage.put(one.mesh, st);

// ------------------------------------------------------------------ the water and what stands in it
let V, flow, dams, mills, skin, sticks, beavers, trees, seen;
const pan = (x, z) => {
  const dx = x - eye.x,
    dz = z - eye.z,
    d = Math.hypot(dx, dz);
  return [1 / (1 + (d / 9) ** 1.7), Math.sin(Math.atan2(dx, -dz) + eye.yaw) * 0.7];
};
function hear(kind, x, z) {
  if (st.fast && kind !== 'clang' && Math.random() > 0.3) return;
  const [k, p] = pan(x, z);
  if (k < 0.03) return;
  if (kind === 'clang') {
    sound.clang(0.85 * k, p);
    sound.knock(0.6 * k, p);
  } else if (kind === 'slap') sound.slap?.(1.2 * k, p);
  else if (kind === 'fall') sound.thud(1.2 * k);
  else if (kind === 'knock') sound.knock(0.5 * k, p);
  else if (kind === 'set') sound.knock(0.3 * k, p);
  else if (kind === 'gnaw') sound.step('gravel', 0.5 * k, { side: 1 });
  else if (kind === 'saw') sound.step('sand', 1.3 * k, { side: 1 });
}
trees = new Felled(stage, grove, homes.mat, hear);
const about = (x, z, r) => {
  const l = grove.about(x, z, r);
  for (const t of l) trees.thick(t);
  return l;
};
V = valley();
flow = V.flow;
dams = new Dams(flow);
mills = new Mills(stage, homes.mat, feeds(V));
mills.sound = hear;
skin = new Skin(stage, flow, V.built);
sticks = new Sticks(stage, homes.mat, flow, dams);
const bodies = new Bodies(stage, homes.U, { beaver: [[0x4a2f1b, 0x6e4c30, 0xb7702a, 0x15110e]], ...COATS }, { h: (x, z) => sample(x, z), many: { beaver: 24, duck: 40, swan: 14, heron: 3, fish: 4, deer: 6 } });
const leaning = new Leaning(stage, grove, homes.mat),
  shoal = new Shoal(stage),
  leaps = [];
const colony = () =>
  (beavers = new Beavers({
    flow,
    dams,
    trees: about,
    ground: sample,
    fell: (t, to) => {
      const n = trees.fell(t, to);
      felled.push([t.x, t.z]);
      return n;
    },
    onSound: (k, b) => {
      hear(k, b.x, b.z);
      if (k === 'slap') {
        const y = flow.level(b.x, b.z);
        if (Number.isFinite(y)) {
          rings.add(b.x, y, b.z, 2.6, 0.9, 2.6);
          splash.at(b.x, y, b.z, 0.7);
        }
      }
    },
  }));
colony();
const life = new Life({
  flow,
  ground: (x, z) => sample(x, z),
  shade: leaning.shade,
  blocked: (x, z) => {
    const c = flow.cell(x, z);
    return dams.at.get(c)?.top > 0.05 || V.built.has(c) || beavers.lodges.some(l => Math.hypot(l.x - x, l.z - z) < 2.3) || mills.wheels.some(m => Math.hypot(m.x - x, m.z - z) < 1.7);
  },
  on: (what, x, z, k, yaw) => {
    const y = flow.level(x, z);
    if (!Number.isFinite(y)) return;
    rings.add(x, y, z, what === 'rise' ? 0.7 : 1.3 * k, 0.6, 2.4);
    if (what === 'leap') leaps.push({ x, y, z, yaw, k, t: 0 });
    if (what === 'land' || what === 'up') {
      splash.at(x, y, z, 0.5 * k);
      hear('slap', x, z);
    } else if (what !== 'rise') hear('set', x, z);
  },
});
let soaked = 0;
// Trees that a pond has come up round.
function soak() {
  const d = beavers.dam;
  if (!d?.wide) return;
  for (const t of grove.about(d.at.x, d.at.z - 34, 62)) if (flow.h[flow.cell(t.x, t.z)] > 0.4) {
      trees.drown(t);
      felled.push([t.x, t.z]);
    } // prettier-ignore
}
// The river goes on past where it is reckoned, and the spring comes down over the rocks.
const beyond = [-1, 1].map(s => {
  const l = [];
  for (let i = 0; i <= 40; i++) {
    const x = s < 0 ? -360 + i * 7.5 + 1.2 : 58.6 + i * 7.5,
      q = riverZ(x + 1) - riverZ(x - 1);
    l.push({ x, z: riverZ(x), y: () => riverBed(x) + 0.9, half: RIVER.half, dx: 2, dz: q, speed: 1.25 });
  }
  const e = skin.water.ribbon(l, 11, 2.5);
  return { e, y0: e.at.y, i: s < 0 ? 4 : flow.nx - 5, x: s < 0 ? flow.x0 + 3.4 : flow.x0 + (flow.nx - 5) * flow.size };
});
const trickles = new Trickles(stage, skin.water, source);
const lipFall = skin.water.fall(
  [-0.55, -0.2, 0.2, 0.55].map(u => [MILL.flumeEnd + 0.02, MILL.bed + 0.2, MILL.z + u]),
  0.75,
  [-1, 0],
  0.55,
  0.95,
);
spray.add(...Array.from({ length: 14 }, (_, i) => ({ x: 0, y: -99, z: 0, w: 1.6, h: 0.9, thick: 0, climb: 0.5, seed: i / 14, far: 90 })));

function weather(k) {
  st.weather = k;
  WEATHER[k].forEach((q, i) => (flow.sources[i].rate = q));
  trickles.set(WEATHER[k][0]);
  skies.set({ dry: 'clear', fair: 'fair', wet: 'broken', storm: 'rain' }[k]);
}
let due = 0,
  told = 0;
function water(dt) {
  const k = st.fast ? HURRY : 1;
  due += dt * k;
  if (due > 0.045) {
    const t = Math.min(due, 0.8);
    due = 0;
    flow.run(t);
    dams.wear(t);
    skin.update();
    for (const b of beyond) {
      // the river outside stands as high as where it goes over into the reckoned part
      const c = flow.cell(b.x, riverZ(b.x));
      b.e.at.y = b.y0 + flow.h[c] + flow.bed[c] - riverBed(b.x) - 0.9;
    }
    lipFall.object.visible = flow.h[V.lip] > 0.03;
    foam();
  }
  // in small steps, so that hurry does not make them jump past where they go
  let left = Math.min(1.2, dt * k);
  while (left > 0) {
    const t = Math.min(0.1, left);
    beavers.update(t, st.fast ? null : { x: st.x, z: st.z, still: Math.hypot(body.vx, body.vz) < 0.4 });
    left -= t;
  }
  life.update(Math.min(0.1, dt), { x: st.x, z: st.z, still: Math.hypot(body.vx, body.vz) < 0.4 });
  if ((soaked -= dt * k) < 0) {
    soaked = 60;
    soak();
  }
  trees.update(dt * Math.min(4, k), beavers.logs);
  mills.update(dt * Math.min(4, k));
  const carried = [];
  for (const b of beavers.list)
    if (b.load) carried.push({ x: b.x - Math.sin(b.yaw) * 0.42, y: b.y + 0.2 * b.size, z: b.z - Math.cos(b.yaw) * 0.42, yaw: b.yaw + 1.35 });
  sticks.update(beavers.lodges, carried);
  bodies.draw(
    beavers.list.map(b => ({
      kind: 'beaver',
      x: b.x,
      y: b.y + (b.swim ? 0.02 * Math.sin(clock * 2 + b.id) : 0),
      z: b.z,
      yaw: b.yaw,
      size: b.size,
      step: b.step,
      v: b.swim ? 0.5 : b.v,
      low: b.mood === 'gnaw' ? 0.35 + 0.25 * Math.sin(clock * 11) : b.mood === 'set' ? 0.8 : 0,
      tail: b.tail,
      tip: b.mood === 'gnaw' ? 0.75 : 0,
      seed: b.id,
    })).concat(
      life.birds.filter(b => b.mood !== 'wait').map(b => ({
        kind: b.kind, coat: b.coat, x: b.x, z: b.z, yaw: b.yaw, size: b.size, step: b.step, v: b.v, seed: b.id,
        y: b.y + (b.mood === 'be' && b.kind !== 'heron' ? 0.008 * Math.sin(clock * 1.7 + b.id * 20) - 0.02 : 0),
        low: b.low, tip: b.kind === 'duck' ? -1.35 * b.tip : 0, fold: b.fold, flap: 0.75, rise: 0.12, beat: clock * (b.kind === 'duck' ? 26 : 9) + b.id * 9,
        look: b.mood === 'be' ? 0.5 * Math.sin(clock * 0.23 + b.id * 30) : 0,
      })),
      life.deer,
      leaps.map(l => ({ kind: 'fish', x: l.x - Math.sin(l.yaw) * l.t * 0.9, z: l.z - Math.cos(l.yaw) * l.t * 0.9, y: l.y + 2.4 * l.t - 4.9 * l.t * l.t, yaw: l.yaw, size: 1 + l.k * 0.5, step: 0, v: 0, low: 0, climb: true, tip: 1.1 - 4.4 * l.t, swing: 0 })),
    ),
  ); // prettier-ignore
  for (const l of [...leaps])
    if ((l.t += dt) > 0.5) {
      leaps.splice(leaps.indexOf(l), 1);
      rings.add(l.x - Math.sin(l.yaw) * 0.45, l.y, l.z - Math.cos(l.yaw) * 0.45, 1.2, 0.8, 2.2);
      hear('set', l.x, l.z);
    }
  shoal.draw(life.fish, (x, z) => flow.level(x, z), clock);
  if ((told -= dt) < 0) {
    told = 0.5;
    for (const b of beavers.list)
      if (b.swim && b.under < 0.4 && b.v > 0.2) rings.add(b.x, b.y + 0.17 * b.size, b.z, 1.1, 0.3, 1.8);
    gauge();
    offers();
  }
}
// Spray where water drops: the foot of a dam it runs over, of the spillway, of the wheel.
function foam() {
  const l = [];
  for (const [c, o] of dams.at) if (o.top > 0.3 && Math.abs(flow.qz[c + flow.nx]) > 0.12) l.push([c + flow.nx, Math.abs(flow.qz[c + flow.nx])]);
  for (const c of V.sill) if (Math.abs(flow.qz[c + flow.nx]) > 0.05) l.push([c + flow.nx, Math.abs(flow.qz[c + flow.nx])]);
  if (flow.h[V.lip] > 0.05) l.push([V.tail + 1, 0.5]);
  l.sort((a, b) => b[1] - a[1]);
  spray.list.forEach((p, i) => {
    const e = l[(i * Math.max(1, Math.floor(l.length / 14))) % Math.max(1, l.length)];
    if (!e || i >= l.length) return void (p.thick = 0);
    const [x, z] = flow.at(e[0]);
    Object.assign(p, { x, z, y: flow.bed[e[0]] + flow.h[e[0]] + 0.25, thick: Math.min(0.16, 0.03 + 0.12 * e[1]) });
  });
}

// ------------------------------------------------------------------ what one can do
const front = d => [st.x - Math.sin(st.yaw) * d, st.z - Math.cos(st.yaw) * d];
const say = (t, s = 6) => shell.hint(t, s);
let building = []; // { d, cells, i, wait }
function nearWater() {
  for (const d of [2.2, 1, 3.6, 5, 0]) {
    const [x, z] = front(d),
      c = flow.cell(x, z);
    if (c > 0 && flow.h[c] > 0.06) return [x, z, c];
  }
  return null;
}
function buildDam() {
  const n = nearWater();
  if (!n) return say('Stand by the water and look at it.');
  const [x, z] = n,
    old = dams.near(x, z, 3.5);
  let p;
  if (old) {
    // one more layer on what stands here
    const c = old.row.reduce((a, b) => (flow.ground[b] < flow.ground[a] ? b : a)),
      crest = old.crest + 0.3;
    if (old.kind === 'stick') return say('This one is theirs. They will see to it.');
    if (crest - flow.ground[c] > 1.55) return say('It is as high as logs and hands can make it.');
    const [mx, mz] = flow.at(c),
      row = dams.line(mx, mz, crest);
    if (!row) return say('The ground is too wide and flat for a higher one. The water would only go round.');
    old.crest = crest;
    for (const k of row) if (!dams.at.has(k)) {
        dams.at.set(k, { top: 0, kind: 'log', dam: old });
        old.row.push(k);
      } // prettier-ignore
    p = { row: old.row, crest };
    building.push({ d: old, wait: 0 });
  } else {
    p = dams.plan(x, z);
    if (p.no) return say(p.no, 8);
    building.push({ d: dams.lay('log', p.row, p.crest), wait: 0 });
  }
  const logs = p.logs ?? Math.ceil(p.row.length * 0.7);
  say(`${logs} logs from bank to bank. Four people would need about ${Math.max(1, Math.round(logs / 9))} ${logs < 14 ? 'day' : 'days'}. Here it takes a moment.`, 6);
}
function build(dt) {
  for (const b of [...building]) {
    if ((b.wait -= dt) > 0) continue;
    b.wait = 0.16;
    if (!dams.list.includes(b.d)) {
      building.splice(building.indexOf(b), 1);
      continue;
    }
    // from the banks to the middle, a layer at a time
    let best = null,
      low = 1e9;
    for (const c of b.d.row)
      if (dams.short(c) > 0.02) {
        const y = flow.bed[c] - 0.004 * Math.abs(flow.at(c)[0] - mid(flow.at(c)[1]));
        if (y < low) {
          low = y;
          best = c;
        }
      }
    if (best === null) {
      building.splice(building.indexOf(b), 1);
      continue;
    }
    dams.raise(best, Math.min(0.26, dams.short(best)));
    const [x, z] = flow.at(best);
    hear('knock', x, z);
  }
}
function breakDam() {
  const at = [front(2), front(0.6), front(3.6)].find(p => dams.near(...p, 2.6));
  if (!at) return;
  const d = dams.near(...at, 2.6);
  building = building.filter(b => b.d !== d);
  const n = dams.breach(...at, 2.1);
  st.fast = false;
  hear('fall', ...at);
  say(d.kind === 'stick' ? 'You tear a hole in the dam. Somebody will hear the water run.' : 'The logs go, and the water after them.', 5);
  return n;
}
// What a wheel would do here: the plan of one, or { no: why not }. On a dam it is set below the crest, anywhere else where the stream is strongest.
function wheelPlan() {
  const n = nearWater(),
    [fx, fz] = n ?? front(1.5),
    d = dams.near(fx, fz, 4.5);
  if (d?.kind === 'stick') return { no: 'This dam is theirs. They would only build it up again.' };
  if (d) {
    // two squares side by side, near where one looks, over the bed of the stream
    let best = null,
      least = 1e9;
    for (const c of d.row) {
      const o = dams.at.get(c),
        o2 = dams.at.get(c + 1);
      if (!(o?.top > 0.3) || !(o2?.top > 0.3) || o.firm || o2.firm) continue;
      const [x, z] = flow.at(c),
        s = Math.hypot(x + 0.375 - fx, z - fz) + 2.5 * (flow.ground[c] - flow.ground[d.row.reduce((a, b) => (flow.ground[b] < flow.ground[a] ? b : a))]);
      if (s < least) ((least = s), (best = c));
    }
    if (best === null) return { no: 'There is no room for a wheel on this dam.' };
    const nx = flow.nx,
      up = best - 2 * nx,
      low = best + 4 * nx,
      yUp = flow.bed[up] + flow.h[up],
      yLow = Math.max(flow.bed[low] + flow.h[low], flow.ground[best + 2 * nx] + 0.12),
      over = d.row.reduce((q, c) => q + Math.max(0, flow.qz[c + nx]) * flow.size, 0),
      s = site({ dam: true, fall: yUp - yLow, across: Math.max(over, 0.55 * passing(flow, flow.at(best)[1] - 6)) });
    if (s.no) return s;
    const [x, z] = flow.at(best);
    return { s: { ...s, notch: [best, best + 1], lip: d.crest - NOTCH }, x: x + 0.375, z: z + 0.45 + s.r, y: yLow + s.r - 0.06, vx: 0, vz: 1, up, low, dam: d };
  }
  if (!n) return { no: 'Stand by the water and look at it.' };
  let c = n[2],
    most = 0;
  // the best square within reach: a carpenter would look for it as well
  for (let a = -5; a <= 5; a++)
    for (let b = -5; b <= 5; b++) {
      const o = n[2] + a + b * flow.nx,
        v = Math.hypot(...flow.speed(o)),
        k = Math.min(flow.h[o], 0.5) * v ** 3;
      if (flow.h[o] > 0.16 && !dams.at.get(o)?.top && !V.built.has(o) && k > most) ((most = k), (c = o));
    }
  const [vx, vz] = flow.speed(c),
    v = Math.hypot(vx, vz);
  let wide = 0;
  for (const s of [-1, 1])
    for (let q = s < 0 ? 0 : 1; q < 16; q++) {
      const [x, z] = flow.at(c),
        o = flow.cell(x + (-vz / (v || 1)) * s * q * 0.75, z + (vx / (v || 1)) * s * q * 0.75);
      if (o < 0 || flow.h[o] < 0.1) break;
      wide += 0.75;
    }
  const s = site({ deep: flow.h[c], v, across: wide });
  if (s.no) return { no: v < 0.55 ? 'The water is too still here to push a wheel. Find where it runs, or build a dam and stand beside it.' : s.no };
  const [x, z] = flow.at(c);
  return { s, x, z, y: flow.ground[c] + 0.08 + s.r, vx, vz, c };
}
// One ready made, to see how it goes: a dam of logs with its pond full and a wheel on it. Goes to it.
function example() {
  const z = 40,
    seen = () => ((m = mills.wheels.find(w => w.yours && Math.abs(w.z - z) < 8)) => m && visit(facing(m.x + 5, m.z + 4.5, m.x, m.z, -0.15)))();
  if (mills.wheels.some(w => w.yours && Math.abs(w.z - z) < 8)) return seen();
  visit(facing(mid(z) + 4, z + 4, mid(z), z, -0.15));
  let d = dams.near(mid(z), z, 5);
  if (!d) {
    const p = dams.plan(mid(z), z);
    if (p.no) return say(p.no, 8);
    d = dams.lay('log', p.row, p.crest);
  }
  for (const c of d.row) if (dams.short(c) > 0) dams.raise(c, dams.short(c));
  pass(240);
  visit(facing(mid(z) + 4, z + 4, mid(z), z, -0.15));
  wheelHere();
  pass(30);
  seen();
}
const DOES = { knocker: 'a clapper that scares birds', hammer: 'a hammer', stone: 'a hammer and a millstone', fulling: 'a hammer', saw: 'a hammer and a millstone' };
const strength = w => {
  const hp = w / 745.7;
  return hp < 0.1 ? 'less than a tenth of a horse' : hp < 0.95 ? `${hp.toFixed(1)} of a horse` : `${hp.toFixed(1)} horses`;
};
function wheelHere() {
  const mine = mills.wheels.find(m => m.yours && Math.hypot(m.x - st.x, m.z - st.z) < 5);
  if (mine) {
    for (const c of mine.notch ?? []) {
      const o = dams.at.get(c);
      if (o) ((o.firm = false), building.some(b => b.d === o.dam) || building.push({ d: o.dam, wait: 0 }));
    }
    mills.remove(mine);
    stage.dirty();
    return offers();
  }
  if (mills.wheels.filter(m => m.yours).length > 5) return say('That is enough wheels for one brook.');
  const p = wheelPlan();
  if (p.no) return say(p.no, 8);
  if (mills.wheels.some(m => Math.hypot(m.x - p.x, m.z - p.z) < 3.4)) return say('There is a wheel here already.');
  const { s, x, y, z, vx, vz } = p,
    yaw = Math.atan2(-vz, vx),
    // towards which bank, and how far off that is
    ax = [Math.sin(yaw), Math.cos(yaw)],
    dry = k => {
      for (let q = 0.6; q < 8; q += 0.4) if (!(flow.h[flow.cell(x + ax[0] * k * q, z + ax[1] * k * q)] > 0.1)) return q;
      return 9;
    },
    side = dry(1) < dry(-1) ? 1 : -1,
    reach = Math.max(0.7, Math.min(4.5, dry(side) - s.wide / 2)),
    e = s.wide / 2 + 0.2 + reach + 1.2,
    floor = Math.max(-0.85, sample(x + ax[0] * side * e, z + ax[1] * side * e) + 0.12 - y);
  if (s.notch) {
    for (const c of s.notch) {
      dams.at.get(c).firm = true;
      dams.raise(c, dams.short(c));
    }
  }
  const foot = y - s.r;
  mills.own(
    s,
    { x, y, z },
    yaw,
    s.notch
      ? () => {
          const o = s.notch.reduce((q, c) => q + Math.max(0, flow.qz[c + flow.nx]) * flow.size, 0),
            a = flow.bed[p.up] + flow.h[p.up],
            b = flow.bed[p.low] + flow.h[p.low];
          return { q: o, v: 1, head: Math.max(0, a - Math.max(b, foot)), drowned: Math.max(0, b - foot - 0.1) };
        }
      : () => {
          const u = Math.hypot(...flow.speed(p.c)),
            h = flow.h[p.c];
          return { q: u * Math.min(h, 0.6) * s.wide, v: u, head: 0, drowned: Math.max(0, h - s.r * 0.9) };
        },
    { side, reach, floor: Math.min(floor, -0.45) },
  );
  stage.dirty();
  hear('knock', x, z);
  say(
    s.notch
      ? `A wheel on the dam. The water drops ${(p.s.r ? flow.bed[p.up] + flow.h[p.up] - foot : 0).toFixed(1)} m on to it: ${strength(s.watts)}, enough for ${DOES[s.works.at(-1)] ?? 'nothing yet'}.`
      : s.watts > 300
        ? `The stream gives this wheel ${strength(s.watts)}, enough for ${DOES[s.works.at(-1)]}.`
        : `The stream gives this wheel ${strength(s.watts)}: enough for ${DOES[s.works.at(-1)] ?? 'turning, and no more'}. For real work, build a dam and set a wheel on it.`,
    9,
  );
}
function sluice() {
  mills.open = mills.open ? 0 : 1;
  for (const c of V.sluice) flow.bed[c] = flow.ground[c] + (mills.open ? 0 : 1.1);
  say(mills.open ? 'The board goes up. Water runs to the wheel.' : 'The board goes down. The leat runs dry.', 4);
}
function offers() {
  const by = !!nearWater();
  shell.offer('dam', by ? 'Dam' : null);
  shell.offer('wheel', mills.wheels.some(m => m.yours && Math.hypot(m.x - st.x, m.z - st.z) < 5) ? 'Take wheel' : by ? 'Wheel' : null);
  const d = [front(2), front(0.6)].some(p => dams.near(...p, 2.6)),
    g = Math.hypot(st.x - mills.gateAt.x, st.z - mills.gateAt.z) < 4;
  shell.offer('break', g ? (mills.open ? 'Shut leat' : 'Open leat') : d ? 'Break' : null);
  shell.offer('fast', st.fast ? 'Slower' : 'Faster');
  shell.offer('above', st.above ? 'Walk' : 'Above');
}

// ------------------------------------------------------------------ what the water is doing, in words
const box = document.createElement('div');
box.id = 'gauge';
document.body.append(box);
const litres = q => (q < 1 ? `${Math.round(Math.max(0, q) * 100) * 10} l/s` : `${q.toFixed(1)} m³/s`);
function gauge() {
  const m = mills.mill,
    big = mills.wheels[1],
    near = mills.wheels.filter(w => Math.hypot(w.x - st.x, w.z - st.z) < 45),
    doing = w =>
      w.wheel.idle ? `stands still, ${w === m && !mills.open ? 'the leat is shut' : w.wheel.why || 'getting going'}` : `${w.wheel.rpm.toFixed(0)} turns a minute${w.wheel.on.length ? `, ${w.wheel.on.map(k => ({ stone: 'grinding', hammer: 'hammering', saw: 'sawing', fulling: 'fulling cloth', knocker: 'clapping' })[k]).join(', ')}` : `, but ${w.wheel.why || 'getting going'}`}`,
    c = nearWater()?.[2],
    o = st.z < -62 ? source.at(st.x, st.z) : null,
    small = o && o.d < 4 && !c ? o.a * flow.sources[0].rate : 0,
    lines = small || st.z < TOP ? [small > SHOWS * 0.5 ? `A ${o.half < 0.35 ? 'trickle' : 'small stream'}, ${small < 0.01 ? (small * 1000).toFixed(1) : (small * 1000).toFixed(0)} l/s, ${(stream(small, 0.05).wide * 100).toFixed(0)} cm wide` : (source.damp(st.x, st.z) > 0.4 || (o && o.d < 3.5)) ? 'Soaked ground: water seeps out of the soil here' : 'High ground, where the rain gathers'] : [`Brook ${litres(passing(flow, Math.max(TOP + 6, Math.min(FOOT - 8, st.z))))} here, ${litres(flow.sources[0].rate)} from all the streams above`];
  if (c) lines.push(`${(flow.h[c] * 100).toFixed(0)} cm deep, ${Math.hypot(...flow.speed(c)).toFixed(1)} m/s`);
  if (Math.abs(st.z + 60) < 85) lines.push(`Beavers: ${beavers.news.toLowerCase()}${beavers.dam && beavers.built < 0.93 ? `, ${Math.round(beavers.built * 100)}%` : ''}`);
  near.sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z));
  for (const w of near.slice(0, 2)) lines.push(`${w.name}: ${doing(w)}`);
  if (nearWater() && !near.some(w => Math.hypot(w.x - st.x, w.z - st.z) < 5)) {
    const p = wheelPlan();
    lines.push(p.no ? `A wheel here: no. ${p.no}` : `A wheel ${p.s.notch ? 'on this dam' : 'here'} would drive ${DOES[p.s.works.at(-1)] ?? 'nothing'}`);
  }
  const at = life.pool(st);
  if (at && Math.hypot(at.x - st.x, at.z - st.z) < 12 + Math.sqrt(at.area)) {
    const n = {};
    for (const b of life.birds) if (life.pool(b) === at) n[b.child ? 'young' : b.kind] = (n[b.child ? 'young' : b.kind] ?? 0) + 1;
    const f = life.fish.filter(o => life.pool(o) === at).length,
      some = (k, one, more) => (n[k] ? `, ${n[k]} ${n[k] === 1 ? one : more}` : '');
    lines.push(`Quiet water, ${at.area.toFixed(0)} m², ${at.most.toFixed(1)} m deep: ${f} fish${some('duck', 'duck', 'ducks')}${some('swan', 'swan', 'swans')}${some('heron', 'heron', 'herons')}${some('young', 'young one', 'young ones')}`);
  }
  if (st.fast) lines.push(`Time runs ${HURRY} times as fast`);
  box.textContent = lines.join('\n');
  return { m, big };
}

// ------------------------------------------------------------------ walking
const top = (x, z) => {
    const h = sample(x, z),
      o = dams.at.get(flow.cell(x, z));
    return Math.max(h, o?.top > 0.1 ? flow.ground[flow.cell(x, z)] + o.top : h, leaning.top(x, z, st.y));
  },
  ground = { h: top, rock: () => Math.max(0, out.rock) },
  walls = (x, z, r) => [...mills.things.filter(t => Math.hypot(t.d.x - x, t.d.z - z) < r + 14), ...leaning.solids.filter(t => Math.hypot(t.d.x - x, t.d.z - z) < r + 2)],
  around = r => grove.around(st.x, st.z, r + 2).concat(walls(st.x, st.z, r));
function onStep({ stone, rock, up, jog, side }) {
  const wet = flow.level(st.x, st.z) > st.y - 0.02;
  sound.step(stone ? 'stone' : wet || rock > 0.14 ? 'gravel' : 'sand', wet ? 1.5 : 0.8, { jog, up, side });
  if (wet) rings.add(st.x, flow.level(st.x, st.z), st.z, 1.2, 0.5, 1.6);
}
let looked = 9,
  clock = 0,
  lift = 0;
function walk(dt, want = shell.hands.want()) {
  want = gait(dt, want, { st, one, body, looked });
  const deep = Math.max(0, flow.level(st.x, st.z) - st.y),
    slow = 1 - 0.55 * smooth(0.2, 0.9, deep);
  body.walk *= slow;
  body.jog *= slow;
  body.step(dt, want, { ground, around, onStep, onLand: v => v > 3 && sound.step('sand', 2.2), still: false });
  // a strong stream pushes
  if (deep > 0.35) {
    const [vx, vz] = flow.speed(flow.cell(st.x, st.z)),
      k = Math.min(0.55, deep * 0.4) * dt * Math.max(0, Math.hypot(vx, vz) - 0.8);
    st.x += vx * k;
    st.z += vz * k;
  }
  // the valley is as far as it goes
  st.x = Math.max(-170, Math.min(170, st.x));
  st.z = Math.max(-300, Math.min(230, st.z));
}
function figure(dt) {
  const near = around(9),
    air = !body.ground,
    h = ground.h(st.x, st.z),
    slope = st.y < h + 0.12 ? [(ground.h(st.x + 0.5, st.z) - h) * 2, (ground.h(st.x, st.z + 0.5) - h) * 2] : [0, 0],
    b = U.uBreeze.value;
  one.update(dt, st, body, {
    under: (x, z, y) => body.under(x, z, y, ground, near),
    sit: 0,
    air,
    slope,
    wind: [b.x * 1.6, b.y * 1.6],
    gaze: Math.abs(wrap(st.yaw - one.yaw)) < 2 ? wrap(st.yaw - one.yaw) : 0,
    onPlant: null,
  });
  if (st.first && !st.above) stage.bodySeen = false;
  else if (st.above) {
    // from over the valley, looking the way one walks
    stage.bodySeen = true;
    const s = Math.sin(st.yaw),
      c = Math.cos(st.yaw),
      H = 34,
      B = 25;
    Object.assign(eye, { x: st.x + s * B, z: st.z + c * B, yaw: st.yaw, pitch: -0.86 + st.pitch * 0.4, roll: 0 });
    eye.y = Math.max(st.y + H, sample(eye.x, eye.z) + 24);
  } else {
    camera.far = st.back;
    camera.height = st.high;
    stage.bodySeen =
      camera.update(dt, st, st.yaw, st.pitch, (x, z) => Math.max(sample(x, z), flow.level(x, z) + 0.15), near.filter(e => !e.tree)) > 0.8;
  }
  one.mesh.visible = stage.bodySeen;
  lift = st.above ? eye.y - sample(eye.x, eye.z) : 0;
  stage.rise(lift);
  U.uMan.value.set(st.x - eye.x, st.y - eye.y, st.z - eye.z, air ? 0 : 1);
}

const quality = new Quality(
  stage,
  {
    plants: v => {
      for (const k in plants) plants[k].amount = v;
      grove.amount = 0.45 + 0.55 * v;
      grove.near = 24 + 26 * v;
      grove.mid = 85 + 60 * v;
    },
    shadows: v => stage.shadowSize(v),
    clouds: v => (spray.amount = v),
  },
  { start: TOUCH ? 'medium' : 'high' },
);

// ------------------------------------------------------------------ one frame
function update(dt) {
  const playing = shell.playing;
  clock += dt;
  st.T += (dt * (st.fast ? HURRY * 0.35 : 1)) / DAY;
  if (st.T % 1 > 0.66) st.T += 0.3; // the nights are short here: there is something to look at
  if (playing) {
    st.played += dt;
    walk(dt);
    build(dt);
  }
  U.uTime.value = clock % 3600;
  skies.update(dt, st.T - Math.floor(st.T));
  U.uHaze.value = 1 / 5200;
  body.dip *= Math.exp(-dt * 5);
  shell.hands.poll(dt);
  looked += dt;
  Object.assign(eye, { x: st.x, z: st.z, y: st.y + 1.68 - body.dip + Math.abs(Math.sin(body.bob)) * 0.045, yaw: st.yaw, pitch: st.pitch, roll: 0 });
  figure(dt);
  water(dt);
  rings.update(dt);
  splash.update(dt);
  stage.light(st.T, dt);
  spray.update();
  if (playing) quality.update(dt);
  // how loud the water is from here
  let run = 0,
    fall = 0;
  const c0 = flow.cell(st.x, st.z);
  if (c0 > 0)
    for (let b = -10; b <= 10; b += 2)
      for (let a = -10; a <= 10; a += 2) {
        const c = c0 + a + b * flow.nx;
        if (!(flow.h[c] > 0.03)) continue;
        const v = Math.hypot(...flow.speed(c)),
          d = 1 / (1 + (a * a + b * b) / 30);
        run = Math.max(run, d * Math.min(1, 0.25 + 0.35 * v));
        const e = c + flow.nx;
        if (flow.h[e] > 0.02) fall = Math.max(fall, d * Math.min(1, Math.max(0, flow.bed[c] + flow.h[c] - flow.bed[e] - flow.h[e] - 0.12) * Math.min(1.4, Math.abs(flow.qz[e]) * 3)));
      }
  const thread = st.z < -62 ? source.at(st.x, st.z) : null;
  if (thread) run = Math.max(run, Math.min(0.5, 1.6 * Math.sqrt(thread.a)) / (1 + thread.d));
  sound.outdoors({ river: run, fall: 0.35 * fall, leaves: 0.3 * skies.now.wind, rain: skies.now.rain });
  sound.update({ gust: 0.1 + 0.2 * skies.now.wind, storm: 0, inside: 0, slide: 0, hum: 0, high: 0.2 });
}
let fresh = false;
function draw(full) {
  if (fresh) {
    full = true;
    fresh = false;
  }
  stage.draw(0, { full, budget: 2.5 });
}
function settle() {
  one.place(st, st.yaw);
  camera.snap();
  eye.x = st.x;
  eye.z = st.z;
  figure(0);
  stage.rise(lift, true);
  stage.settle(0);
  skies.jump();
  skin.update();
  update(0);
  stage.draw(0, { full: true });
}
function visit(p) {
  Object.assign(st, p);
  st.y = top(st.x, st.z);
  Object.assign(body, { vx: 0, vz: 0, vy: 0, ground: true, bob: 0, dip: 0 });
  one.yaw = st.yaw;
  settle();
}
// Time passes while nobody looks: seconds of water and of beavers.
function pass(secs) {
  for (let t = 0; t < secs; t += 0.4) {
    flow.run(0.4);
    dams.wear(0.4);
    for (let i = 0; i < 4; i++) beavers.update(0.1, null);
  }
  trees.update(9, beavers.logs, secs);
  trees.update(9, beavers.logs, 0);
  for (let i = 0; i < 300; i++) mills.update(0.1);
  soak();
  life.survey(true);
  skin.update();
  sticks.stale = true;
}
// Years: the family, the dam and the pond as they would be by then.
function years(n) {
  beavers.years(n);
  for (let i = 0; i < 3; i++) trees.update(9, [], 999);
  pass(40);
}
// The valley as it was: no dams, no beavers' work, the trees back.
function afresh() {
  for (const m of mills.wheels.filter(m => m.yours)) mills.remove(m);
  for (const d of [...dams.list]) dams.remove(d);
  building = [];
  trees.clear();
  const cut = felled.splice(0);
  if (cut.length) grove.renew(mid(-60), -60, 140);
  colony();
  if (!mills.open) sluice();
  weather('fair');
  sticks.stale = true;
}
const facing = (x, z, tx, tz, pitch = -0.08) => ({ x, z, yaw: Math.atan2(x - tx, z - tz), pitch });
// Beside the longest of the streams, a part of the way down it, looking after the water.
const along = (part, off, pitch) => {
  const l = source.streams[0].points.filter(p => p.a > SEEPS * 1.6 && p.z < TOP),
    i = Math.floor(part * (l.length - 1)),
    p = l[i],
    q = l[Math.min(l.length - 1, i + 14)],
    e = Math.hypot(q.x - p.x, q.z - p.z) || 1,
    [dx, dz] = [(q.x - p.x) / e, (q.z - p.z) / e];
  return facing(p.x - dx * 2 + dz * off * 0.5, p.z - dz * 2 - dx * off * 0.5, q.x, q.z, pitch);
};
const STOPS = [
  ['Where the beavers live', () => HOME],
  ['Where the brook begins', () => along(0.02, 3.4, -0.3)],
  ['The first trickles', () => along(0.12, 2.6, -0.28)],
  ['Where small streams meet', () => along(0.62, 4.5, -0.2)],
  ['The old bend, a quiet pond', () => facing(OLD.x + 13, OLD.z + 9, OLD.x, OLD.z - 1, -0.14)],
  ['A tree one can cross by', () => ((t = leaning.list.find(o => o.across && o.z > -20)) => facing(t.x - t.dx * 4, t.z + 5.5, t.x + t.dx * 4, t.z, -0.1))()],
  ['The spillway and the leat', () => facing(mid(38) - 6, 50, mid(38) + 2, 38)],
  ['The mill by the brook', () => facing(MILL.brook - 2.5, 61, MILL.wheel.x, 65.5)],
  ['The large mill on the river', () => facing(MILL2.x - 15, RACE2.z0 - 5, MILL2.x - 1, RACE2.z - 0.5)],
];
const stop = name => STOPS.find(o => o[0] === name)[1];
const beaverSpot = () => {
  const d = beavers.dam?.at,
    w = beavers.dam?.wide;
  // a great one is seen from the bank, over the length of it
  if (w > 9) return facing(d.x + w + 1.5, d.z + 6, d.x - w * 0.4, d.z - 14, -0.13);
  return d ? facing(d.x + 7.5, d.z + 9.5, d.x - 1, d.z - 2, -0.12) : HOME;
};

const shell = new Shell({
  id: 'weir-1',
  title: 'Weir',
  line: 'Put something in its way, and see where it goes.',
  touchHow:
    'Left thumb walks, right thumb looks. By the water you can build a dam, raise it, break it, or set a wheel; a wheel on a dam does real work. Faster makes ponds fill and beavers work while you watch. Above shows the valley from the air.',
  keysHow:
    'W A S D to walk, Shift to go faster. E builds a dam or raises it, B breaks it, R sets a wheel (on a dam it does real work), H hurries time, G looks from above. Escape pauses.',
  rest: false,
  look: (dx, dy) => {
    looked = 0;
    st.yaw -= dx;
    st.pitch = Math.max(-1.4, Math.min(1.2, st.pitch - dy));
  },
  onPlay: () => {
    sound.vol = shell.prefs.vol;
    sound.start();
  },
  onPause: () => sound.mute(true),
  report: () => stage.report(),
  test: () => tester,
  acts: [
    { id: 'dam', label: 'Dam', key: 'KeyE', hidden: true, press: buildDam },
    { id: 'break', label: 'Break', key: 'KeyB', hidden: true, press: () => (Math.hypot(st.x - mills.gateAt.x, st.z - mills.gateAt.z) < 4 ? sluice() : breakDam()) },
    { id: 'wheel', label: 'Wheel', key: 'KeyR', hidden: true, press: wheelHere },
    { id: 'fast', label: 'Faster', key: 'KeyH', press: () => ((st.fast = !st.fast), offers()) },
    { id: 'above', label: 'Above', key: 'KeyG', press: () => above(!st.above) },
  ],
  extras: [
    {
      label: 'Go to',
      buttons: [...STOPS.map(([n, f]) => [n, () => shell.blink(() => visit(f()))]), ['A dam with a wheel, ready made', () => shell.blink(example)], ["The beavers' dam", () => shell.blink(() => visit(beaverSpot()))]],
    },
    {
      label: 'What comes down the brook',
      buttons: [
        ['A dry summer', 'dry'],
        ['Fair weather', 'fair'],
        ['After rain', 'wet'],
        ['A flood', 'storm'],
      ].map(([n, k]) => [n, () => weather(k), () => st.weather === k]),
    },
    {
      label: 'Let time pass',
      buttons: [
        ['Ten minutes', () => shell.blink(() => (pass(600), settle()))],
        ['Half an hour: the beavers build', () => shell.blink(() => (pass(1800), settle()))],
        ['Ten years: the great dam', () => shell.blink(() => (years(10), visit(beaverSpot())))],
        ['Put the valley back as it was', () => shell.blink(() => (afresh(), pass(240), visit(HOME)))],
      ],
    },
    {
      label: 'The hour',
      buttons: [
        ['Morning', 0.08],
        ['Noon', 0.3],
        ['Evening', 0.58],
      ].map(([n, T]) => [
        n,
        () => {
          st.T = T;
          stage.frame = 0;
          update(0);
          fresh = true;
        },
      ]),
    },
    {
      label: 'The view',
      buttons: [
        ['Numbers on', () => (box.hidden = false), () => !box.hidden],
        ['Numbers off', () => (box.hidden = true), () => box.hidden],
        ['Behind the traveller', () => (st.first = false), () => !st.first],
        ["Through the traveller's eyes", () => (st.first = true), () => st.first],
      ],
    },
    { label: 'How fast it runs here', fold: true, buttons: [['Speed test', () => setTimeout(() => show(bench).then(() => shell.pause()), 50)]] },
  ],
});
shell.hands.runAt = PACE[0].runAt;
function above(on) {
  st.above = on;
  camera.snap();
  figure(0);
  stage.rise(lift, true);
  stage.settle(0);
  fresh = true;
  offers();
}
shell.onVolume = v => sound.setVolume(v);
// Kept: where one stands. The water and the dams begin anew each time; a whole valley of water is too much to keep.
shell.state = () => ({ x: st.x, z: st.z, yaw: st.yaw, pitch: st.pitch, T: st.T, played: st.played });

const scene = (name, at, T, more = () => {}) => ({
  name,
  set() {
    if (st.above) above(false);
    st.fast = false;
    more();
    st.T = T;
    visit({ ...at(), T });
    this.p = { x: st.x, y: st.y, z: st.z, yaw: st.yaw, pitch: st.pitch };
  },
  each() {
    Object.assign(st, this.p);
    one.yaw = st.yaw;
    body.vx = body.vz = 0;
  },
});
const scenes = [
  scene('The brook', () => HOME, 0.1),
  scene('The mill by the brook', stop('The mill by the brook'), 0.14),
  scene('The large mill on the river', stop('The large mill on the river'), 0.12),
  scene("The beavers' pond", beaverSpot, 0.16, () => beavers.built < 0.9 && !window.QUICK && pass(1500)),
  scene('From above, in a hurry', beaverSpot, 0.2, () => {
    above(true);
    st.fast = true;
  }),
  scene('Where the brook begins', stop('Where the brook begins'), 0.2),
  scene('Where small streams meet', stop('Where small streams meet'), 0.18),
  scene('The old bend, with ducks', stop('The old bend, a quiet pond'), 0.18, () => life.survey(true)),
  scene('The great dam', beaverSpot, 0.2, () => (beavers.dam?.wide ?? 0) < 9 && !window.QUICK && years(10)),
  scene('A flood', stop('The spillway and the leat'), 0.3, () => (weather('storm'), pass(60))),
];
const keep = () => {
  const was = { ...st };
  return () => {
    weather(was.weather);
    Object.assign(st, was);
    settle();
  };
};
const bench = new Bench({ stage, scenes, update, draw, keep }),
  tester = new Tour({
    game: 'weir',
    shell,
    bench,
    at: () => [st.x, st.z],
    more: () => ({ corners: skin.corners }),
    wrong: () => (!Number.isFinite(st.x + st.y + st.z) ? 'where the traveller is has stopped being a number' : st.y < sample(st.x, st.z) - 1.2 && 'under the ground'),
  });
window.game = {
  bench, tester, st, stage, U, eye, body, shell, flow, dams, mills, skin, sticks, trees, grove, quality, skies, V, STOPS, HOME, sample, out,
  get beavers() { return beavers; },
  visit, pass, weather, above, afresh, buildDam, breakDam, wheelHere, sluice, build, update, draw, settle, beaverSpot, mid, facing, box, life, leaning, years, wheelPlan, example, walk, gauge, along, source, trickles,
  set: o => {
    Object.assign(st, o);
    if (o.y === undefined) st.y = top(st.x, st.z);
    one.yaw = st.yaw;
    settle();
  },
}; // prettier-ignore

async function begin() {
  const s = shell.load(),
    saved = Number.isFinite(s?.x) && s.played > 1;
  Object.assign(st, HOME);
  if (saved) Object.assign(st, { x: s.x, z: s.z, yaw: s.yaw, pitch: s.pitch, T: s.T, played: s.played });
  weather('fair');
  eye.x = st.x;
  eye.z = st.z;
  const programs = stage.compile();
  // the brook has been running for a while when somebody comes
  for (let i = 0; i < 24; i++) {
    flow.run(20);
    await new Promise(r => setTimeout(r));
  }
  for (let i = 0; i < 200; i++) mills.update(0.1);
  stage.mark('water');
  quality.push();
  await programs;
  visit({ x: st.x, z: st.z, yaw: st.yaw, pitch: st.pitch });
  life.survey(true);
  // the trees have to stand before the beavers look round
  grove.update(true);
  stage.mark('first picture');
  const teach = () => setTimeout(() => shell.hint(shell.how, 14), 1500);
  shell.open({
    saved,
    go: 'Walk',
    home: 'Back to the beavers',
    onGo: () => !saved && teach(),
    onAgain: () => {
      afresh();
      visit(HOME);
      teach();
    },
    onHome: () => visit(HOME),
  });
  offers();
  if (!window.BASE_TEST)
    stage.run(dt => {
      if (!shell.paused) {
        update(dt);
        draw(false);
      }
      return shell.playing;
    });
}
begin();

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
import { sample, out, mid, bedAt, riverZ, riverBed, HEAD, FOOT, RIVER, WEIR, MILL, MILL2, RACE2, LEAT } from './land.js';
import { valley, passing, feeds, WEATHER } from './valley.js';
import { Skin } from './skin.js';
import { Sticks } from './sticks.js';
import { Mills } from './mills.js';
import { Dams } from './dams.js';
import { Beavers } from './beavers.js';
import { Felled } from './felled.js';
import { site, WORK } from './wheels.js';
import { growing, forest } from './grows.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  DAY = 1500,
  HURRY = 12;
const HOME = { x: mid(-36) + 11, z: -34, yaw: 0.75, pitch: -0.1 };
const st = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, T: 0.2, back: 6, high: 0.6, first: false, above: false, fast: false, weather: 'fair', played: 0 };
const stage = new Stage(document.getElementById('view'), {
    sample,
    out,
    wind: [0.45, 0.89],
    land: { v: sandV, f: turfF },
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
const grove = forest(stage, TOUCH ? 380 : 560, (x, z) => (felled.some(f => Math.hypot(f[0] - x, f[1] - z) < 0.1) ? 0 : 1)),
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
const bodies = new Bodies(stage, homes.U, { beaver: [[0x4a2f1b, 0x6e4c30, 0xb7702a, 0x15110e]] }, { h: (x, z) => sample(x, z), many: 8 });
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
const springTop = HEAD - 6.2;
{
  const x = mid(HEAD),
    y = sample(x, springTop) + 0.1,
    lip = [-1.5, -0.9, -0.3, 0.3, 0.9, 1.5].map(u => [x + u, y + 0.12 * Math.abs(u), springTop]);
  skin.water.fall(lip, y - bedAt(HEAD) - 0.1, [0, 1], 2.6, 0.25);
}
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
  trees.update(dt * Math.min(4, k), beavers.logs);
  mills.update(dt * Math.min(4, k));
  const carried = [];
  for (const b of beavers.list)
    if (b.load) carried.push({ x: b.x - Math.sin(b.yaw) * 0.42, y: b.y + 0.2 * b.size, z: b.z - Math.cos(b.yaw) * 0.42, yaw: b.yaw + 1.35 });
  sticks.update(beavers.lodge ? [beavers.lodge] : [], carried);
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
    })),
  );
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
function wheelHere() {
  const mine = mills.wheels.find(m => m.yours && Math.hypot(m.x - st.x, m.z - st.z) < 5);
  if (mine) {
    mills.remove(mine);
    return offers();
  }
  const n = nearWater();
  if (!n) return say('Stand by the water and look at it.');
  if (mills.wheels.filter(m => m.yours).length > 5) return say('That is enough wheels for one brook.');
  // the best square within reach: a carpenter would look for it as well
  let best = null,
    most = 0;
  for (let a = -3; a <= 3; a++)
    for (let b = -3; b <= 3; b++) {
      const c = n[2] + a + b * flow.nx,
        v = Math.hypot(...flow.speed(c)),
        k = Math.min(flow.h[c], 0.5) * v ** 3;
      if (flow.h[c] > 0.14 && !dams.at.get(c)?.top && !V.built.has(c) && k > most) {
        most = k;
        best = c;
      }
    }
  const c = best ?? n[2],
    [vx, vz] = flow.speed(c),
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
  if (s.no) return say(s.no, 7);
  const [x, z] = flow.at(c);
  if (mills.wheels.some(m => Math.hypot(m.x - x, m.z - z) < 3.4)) return say('There is a wheel here already.');
  mills.own(s, { x, y: flow.ground[c] + 0.08 + s.r, z }, Math.atan2(-vz, vx), () => {
    const u = Math.hypot(...flow.speed(c)),
      h = flow.h[c];
    return { q: u * Math.min(h, 0.6) * s.wide, v: u, head: 0, drowned: Math.max(0, h - s.r * 0.9) };
  });
  stage.dirty();
  hear('knock', x, z);
  const best2 = s.works.at(-1),
    hp = s.watts / 745.7;
  say(
    `${s.kind === 'river' ? 'A large wheel' : 'A small wheel'}, ${(s.r * 2).toFixed(1)} m across. The water gives it ${hp < 0.1 ? 'less than a tenth of a horse' : hp < 0.95 ? `${hp.toFixed(1)} of a horse` : `the strength of ${hp.toFixed(1)} horses`}: ${best2 ? `enough for ${WORK[best2].name}.` : 'it turns, and that is all.'}`,
    8,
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
      w.wheel.idle ? 'stands still' : `${w.wheel.rpm.toFixed(0)} turns a minute${w.wheel.on.length ? `, ${w.wheel.on.map(k => ({ stone: 'grinding', hammer: 'hammering', saw: 'sawing', fulling: 'fulling cloth', knocker: 'knocking' })[k]).join(', ')}` : ', too weak to work'}`,
    c = nearWater()?.[2],
    lines = [`Brook ${litres(passing(flow, Math.max(HEAD + 6, Math.min(FOOT - 8, st.z))))} here, ${litres(flow.sources[0].rate)} from the spring`];
  if (c) lines.push(`${(flow.h[c] * 100).toFixed(0)} cm deep, ${Math.hypot(...flow.speed(c)).toFixed(1)} m/s`);
  if (Math.abs(st.z + 60) < 75) lines.push(`Beavers: ${beavers.news.toLowerCase()}${beavers.dam && beavers.built < 0.93 ? `, ${Math.round(beavers.built * 100)}%` : ''}`);
  for (const w of near.slice(0, 2)) lines.push(`${w.name}: ${doing(w)}`);
  if (st.fast) lines.push(`Time runs ${HURRY} times as fast`);
  box.textContent = lines.join('\n');
  return { m, big };
}

// ------------------------------------------------------------------ walking
const top = (x, z) => {
    const h = sample(x, z),
      o = dams.at.get(flow.cell(x, z));
    return o?.top > 0.1 ? Math.max(h, flow.ground[flow.cell(x, z)] + o.top) : h;
  },
  ground = { h: top, rock: () => Math.max(0, out.rock) },
  walls = (x, z, r) => mills.things.filter(t => Math.hypot(t.d.x - x, t.d.z - z) < r + 14),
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
  st.z = Math.max(HEAD - 60, Math.min(230, st.z));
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
  skin.update();
  sticks.stale = true;
}
// The valley as it was: no dams, no beavers' work, the trees back.
function afresh() {
  for (const d of [...dams.list]) dams.remove(d);
  building = [];
  for (const m of mills.wheels.filter(m => m.yours)) mills.remove(m);
  trees.clear();
  const cut = felled.splice(0);
  if (cut.length) grove.renew(mid(-60), -60, 140);
  colony();
  if (!mills.open) sluice();
  weather('fair');
  sticks.stale = true;
}
const facing = (x, z, tx, tz, pitch = -0.08) => ({ x, z, yaw: Math.atan2(x - tx, z - tz), pitch });
const STOPS = [
  ['Where the brook begins', () => facing(mid(-108) + 5, -106, mid(-124), -128, 0.05)],
  ['Where the beavers live', () => HOME],
  ['The spillway and the leat', () => facing(mid(38) - 6, 50, mid(38) + 2, 38)],
  ['The mill by the brook', () => facing(MILL.brook - 2.5, 61, MILL.wheel.x, 65.5)],
  ['The large mill on the river', () => facing(MILL2.x - 15, RACE2.z0 - 5, MILL2.x - 1, RACE2.z - 0.5)],
];
const beaverSpot = () => {
  const d = beavers.dam?.at;
  return d ? facing(d.x + 7.5, d.z + 9.5, d.x - 1, d.z - 2, -0.12) : HOME;
};

const shell = new Shell({
  id: 'weir-1',
  title: 'Weir',
  line: 'Put something in its way, and see where it goes.',
  touchHow:
    'Left thumb walks, right thumb looks. By the water you can build a dam, raise it, break it, or set a wheel. Faster makes ponds fill and beavers work while you watch. Above shows the valley from the air.',
  keysHow:
    'W A S D to walk, Shift to go faster. E builds a dam or raises it, B breaks it, R sets a wheel, H hurries time, G looks from above. Escape pauses.',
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
      buttons: [...STOPS.map(([n, f]) => [n, () => shell.blink(() => visit(f()))]), ["The beavers' dam", () => shell.blink(() => visit(beaverSpot()))]],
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
  scene('The mill by the brook', STOPS[3][1], 0.14),
  scene('The large mill on the river', STOPS[4][1], 0.12),
  scene("The beavers' pond", beaverSpot, 0.16, () => beavers.built < 0.9 && !window.QUICK && pass(1500)),
  scene('From above, in a hurry', beaverSpot, 0.2, () => {
    above(true);
    st.fast = true;
  }),
  scene('A flood', STOPS[2][1], 0.3, () => (weather('storm'), pass(60))),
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
  visit, pass, weather, above, afresh, buildDam, breakDam, wheelHere, sluice, build, update, draw, settle, beaverSpot, mid, facing, box,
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

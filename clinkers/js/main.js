// Clinkers: two mountains with somebody living in them. This page only watches: the rock is left out where it would be in the way, and time can go
// faster. Nothing that is done here changes what they do. What every game shares is in base/.
import { Stage } from 'base/stage.js';
import { Shell } from 'base/shell.js';
import { Sound } from 'base/sound.js';
import { carried, through, bang } from './blast.js';
import { Bench, show } from 'base/bench.js';
import { Tour } from 'base/tour.js';
import * as THREE from 'base/vendor/three.module.min.js';
import { Peaks } from './peaks.js';
import { Teller } from './tell.js';
import { Inside } from './inside.js';
import { Visit } from './visit.js';
import { DAY } from './warren.js';
import { C, W, H, D, metres } from './rock.js';

const el = (html, parent = document.body) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return parent.appendChild(t.content.firstChild);
  },
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  HALL = {
    hearth: 'Hearth',
    forge: 'Forge',
    furnace: 'Furnace',
    nests: 'Nests',
    cradle: 'The bed',
    beds: 'Mushrooms',
    hoard: 'What they are proud of',
    loft: 'Hiding hole',
    cathedral: 'Cathedral',
  },
  SPEEDS = [1, 5, 20, 80];

const stage = new Stage(document.getElementById('view'), { sample: () => 0, out: { h: 0, rock: 0, hue: 0 } }),
  sound = new Sound(),
  st = { x: 0, y: 0, z: 0, yaw: Math.PI, pitch: -0.35, far: 13, room: 4 }; // x, y, z: what one looks at; far: from how far away
let peaks, tell, inside, w, chosen, follow = false, speed = 0, still = false; // prettier-ignore
const own = { tGlow: { value: null }, uGlowSize: { value: new THREE.Vector3(1, 1, 1) }, uCut: { value: new THREE.Vector4() }, uHole: { value: new THREE.Vector3() } }, // prettier-ignore
  zero = { x: 0, y: 0, z: 0 },
  lamp = { at: [0, 0, 0], c: [0.17, 0.15, 0.13], r: 9 }, // a little light where one looks, for those who work in the dark
  made = new Map();

// ------------------------------------------------------------------ which mountain, and what is looked at
function mountain(o) {
  w = o;
  choose(null);
  if (inside) inside.group.visible = false;
  inside = made.get(o.id);
  if (!inside) {
    made.set(o.id, (inside = new Inside(o, stage, own)));
    stage.put(inside.group, zero, false);
  }
  inside.group.visible = true;
  own.tGlow.value = inside.glow.tex;
  stage.enter({
    objects: [inside.group],
    ambient: [0.085, 0.08, 0.085],
    fog: [0.012, 0.011, 0.014],
    thick: 0.004,
    lamps: [lamp],
  });
  hall(o.s.rooms[0]);
  halls();
  $name.textContent = o.s.called;
}
function look(p, far = st.far) {
  Object.assign(st, { x: p[0], y: p[1], z: p[2], far });
}
function hall(r) {
  const [x, y, z] = metres(r.at);
  follow = false;
  look([x, y + 0.8, z], 4 + r.half[0] * 0.45);
  st.room = Math.max(r.half[0], r.half[1]) * C + 0.6;
  if (r.kind === 'cathedral')
    Object.assign(st, { y: y + 1.6, z: z + 1, far: 9, room: 5.4, yaw: Math.PI, pitch: -0.25 });
}
function choose(p, go = true) {
  chosen = p;
  follow = !!p && go;
  if (p) {
    if (go) st.room = Math.min(st.room, 2.4);
    if (go) st.far = Math.min(st.far, 5);
    card();
  } else $card.hidden = true;
}

// ------------------------------------------------------------------ what is written over the picture
el(`<style>
.over{position:fixed;z-index:2;color:var(--ink);text-shadow:0 1px 3px #000}.over[hidden]{display:none}
#top{left:max(16px,env(safe-area-inset-left));top:max(12px,env(safe-area-inset-top));max-width:calc(100% - 130px);pointer-events:none}#top b{font-weight:400;font-size:24px;display:block;line-height:1.15}#top span{font-size:15px;opacity:.85}
#card{left:max(12px,env(safe-area-inset-left));bottom:calc(128px + env(safe-area-inset-bottom,0px));width:min(400px,calc(100% - 24px));max-height:30vh;overflow:auto;background:#1b1210e0;padding:12px 16px;border-radius:12px;touch-action:pan-y;font-size:15px;line-height:1.3}#card h3{margin:0;font-weight:400;font-size:21px}#card i{font-style:normal;opacity:.8;display:block;margin-bottom:6px}#card p{margin:0 0 4px}
#bar{left:0;right:0;bottom:max(12px,env(safe-area-inset-bottom));padding:0 12px;display:flex;flex-direction:column;gap:8px;pointer-events:none}#bar>div{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;pointer-events:auto;touch-action:pan-x}#bar button[hidden]{display:none}#bar button{flex:none;min-height:44px;font:inherit;font-size:16px;color:var(--ink);background:#1b1210cc;border:1px solid #e3b27c55;border-radius:22px;padding:6px 16px}#bar button[aria-pressed=true]{background:#e3b27c;color:#1b1210;text-shadow:none}
body.visiting #hint{bottom:auto;top:max(76px,12vh)}body:not(.visiting) #stick,body:not(.visiting) .offer,.visiting .over{display:none!important}#black{position:fixed;inset:0;z-index:1;pointer-events:none;opacity:0;background:#000;transition:opacity .4s}body:not(.watching) .over{display:none!important}
.told{padding:max(20px,env(safe-area-inset-top)) 20px 90px;position:fixed;inset:0;overflow:auto;background:#1b1210f5;z-index:5;touch-action:pan-y}.told>*{max-width:640px;margin-left:auto;margin-right:auto}.told h2{font-weight:400;margin-top:0}.told p{margin-top:0;margin-bottom:14px}.told small{opacity:.7;display:block;font-size:14px}.told button{position:fixed;right:20px;bottom:max(20px,env(safe-area-inset-bottom));min-height:44px;font:inherit;padding:6px 20px;border-radius:22px;border:0;background:#e3b27c;color:#1b1210}
</style>`, document.head); // prettier-ignore
const $top = el('<div id="top" class="over"><b></b><span></span></div>'),
  $name = $top.firstChild,
  $day = $top.lastChild,
  $card = el('<div id="card" class="over" hidden></div>'),
  $bar = el('<div id="bar" class="over"><div></div><div></div></div>'),
  button = (parent, label, f, on) => {
    const b = el('<button></button>', parent);
    b.textContent = label;
    b.onclick = () => (f(), marks());
    if (on) b.on = on;
    return b;
  };
const marks = () => {
  for (const b of $bar.querySelectorAll('button')) if (b.on) b.setAttribute('aria-pressed', b.on());
};
function halls() {
  const l = $bar.children[0];
  l.textContent = '';
  const n = {};
  for (const r of [...w.s.rooms].sort((a, b) => (b.kind === 'cathedral') - (a.kind === 'cathedral'))) {
    n[r.kind] = (n[r.kind] ?? 0) + 1;
    button(l, HALL[r.kind] + (n[r.kind] > 1 ? ' ' + n[r.kind] : ''), () => (choose(null), hall(r)));
  }
  l.many = w.s.rooms.length;
}
button($bar.children[1], 'Go in yourself', () => goIn());
// The story they are in the middle of, and straight to where it goes on.
const STORY = {
  word: ['Somebody has had a vision', 'The cathedral'],
  dig: ['They are digging a cathedral', 'The cathedral'],
  arm: ['They are arming for the great day', 'The great day'],
  march: ['It is the great day', 'The great day'],
  war: ['They are at war with each other', 'The fighting'],
};
let leap = null; // time runs on, unseen, until something is so
const $story = button($bar.children[1], '', () => {
  const f = w.s.faith,
    k = f?.stage;
  if (!STORY[k] || leap) return;
  const fighting = () => w.s.people.find(p => p.act?.k === 'fight'),
    church = () => w.room('cathedral')[0];
  if (k === 'arm' || k === 'march')
    leap = {
      done: () => f.stage === 'over' || (f.at && w.s.now > f.at + 12),
      then: () => (look([19.6, 6.4, 2.6], 5), Object.assign(st, { yaw: 2.4, pitch: -0.25, room: 2.6 })),
    };
  else if (k === 'war')
    leap = { done: () => f.stage === 'over' || fighting(), then: () => fighting() && choose(fighting()) };
  else
    leap = {
      done: () => f.stage === 'over' || church(),
      then: () => church() && (hall(church()), (st.yaw = Math.PI)),
    };
  choose(null);
  leap.t = 0;
});
function run(dt) {
  leap.t += dt;
  $black.style.opacity = 1;
  if (leap.t < 0.45) return;
  for (const t = performance.now(); performance.now() - t < 45 && !leap.done();)
    peaks.advance(peaks.now + 0.004);
  if (!leap.done() && leap.t < 25) return;
  leap.then();
  leap = null;
  inside.next = 0;
  $black.style.opacity = 0;
  halls();
}
button($bar.children[1], 'Somebody else', () => {
  const l = w.s.people.filter(p => p.act && p !== chosen && !out(p)),
    busy = l.filter(p => !['sit', 'sleep', 'stand', 'eat', 'gaze'].includes(p.act.k)),
    q = busy.length && Math.random() < 0.8 ? busy : l;
  if (q.length) choose(q[Math.floor(Math.random() * q.length)]);
});
button($bar.children[1], 'What happened', () => shell.aside(told()));
const $fast = button(
  $bar.children[1],
  'Time ×1',
  () => ((speed = (speed + 1) % SPEEDS.length), ($fast.textContent = 'Time ×' + SPEEDS[speed])),
);
const $other = button($bar.children[1], 'The other mountain', () => {
  mountain(peaks.other(w));
  $other.textContent = 'To ' + peaks.other(w).s.called;
});
// The history of a mountain, newest first, each thing with what led to it.
function told() {
  const e = el('<section class="told"><h2></h2><div></div><button>Back</button></section>');
  e.hidden = true;
  e.children[0].textContent = 'What happened in ' + w.s.called;
  e.children[2].onclick = () => shell.play();
  return {
    el: e,
    start() {
      e.hidden = false;
      const said = new Set();
      for (const { e: q, day } of tell.news(w, 160, 2)) {
        if (['hall', 'risen', 'fitted', 'died'].includes(q.kind) && q.why.length < 1) continue;
        if (said.has(q.id)) continue; // a story already told is not told again by itself
        const led = tell.chain(q, 5),
          t = led.some(o => o !== q && said.has(o.id)) ? tell.line(q) : tell.story(q, 5);
        for (const o of led) said.add(o.id);
        const p = el('<p><small></small><span></span></p>', e.children[1]),
          ago = Math.floor(w.day - day);
        p.firstChild.textContent = ago < 1 ? 'Today' : ago < 2 ? 'Yesterday' : ago + ' days ago';
        p.lastChild.textContent = t;
        if (e.children[1].children.length > 40) break;
      }
    },
    stop: () => e.remove(),
  };
}
let shownCard = '';
function card() {
  if (!chosen) return;
  const q = tell.person(w, chosen),
    t = [q.name, q.what, ...q.lines].join('|');
  if (t === shownCard && !$card.hidden) return;
  shownCard = t;
  $card.textContent = '';
  el('<h3></h3>', $card).textContent = q.name;
  el('<i></i>', $card).textContent = q.what[0].toUpperCase() + q.what.slice(1);
  for (const l of q.lines) el('<p></p>', $card).textContent = l;
  $card.hidden = false;
}

// ------------------------------------------------------------------ going in oneself
let visit = null,
  gone = null; // out for some days: { to: the day they come back, t: seconds since }
const $black = el('<div id="black"></div>'),
  ACTS = ['camp', 'off', 'board', 'lamp'];
const TREAD = 1; // how much noise the visitor's steps make: all that anybody in there goes by
function goIn(back) {
  choose(null);
  // they have heard the steps on the hill before anybody is in
  w.stranger = { at: w.s.door, noise: TREAD };
  for (let i = 0; i < 24; i++) {
    peaks.advance(peaks.now + 0.4 / DAY);
    w.notice();
  }
  visit = new Visit(w, {
    tread: TREAD,
    sound,
    hint: (t, s) => shell.hint(t, s),
    out: () => setTimeout(cameOut, 0),
  });
  document.body.classList.add('visiting');
  shell.hands.grab = true;
  shell.hint(
    back ??
      `A crack in the hill. All round it are stumps${w.s.made.trees > 20 ? `, ${Math.round(w.s.made.trees / 10) * 10} or so` : ''}, cut knee high with very small strokes.${w.s.faith?.fight ? '' : ' It is quiet.'}`,
    9,
  );
}
function leave() {
  if (!visit) return;
  visit.quit();
  visit = gone = null;
  $black.style.opacity = 0;
  document.body.classList.remove('visiting');
  shell.hands.grab = false;
  document.exitPointerLock?.();
  for (const id of ACTS) shell.offer(id, null);
  Object.assign(st, { yaw: Math.PI, pitch: -0.35 });
  hall(w.s.rooms[0]);
}
function cameOut() {
  if (w.s.camp) return goOff();
  leave();
  shell.hint('You are out again. An old mine, and nobody in it.', 9);
}
// Two or three days somewhere else. In here they go by as they would have, in a few seconds with nothing to see.
function goOff() {
  visit.quit();
  gone = { to: peaks.now + 2 + Math.random(), t: 0 };
  for (const id of ACTS) shell.offer(id, null);
}
function away(dt) {
  gone.t += dt;
  $black.style.opacity = Math.min(1, gone.t * 2);
  if (gone.t < 0.6) return;
  if (gone.there) {
    if (gone.t > gone.there + 0.4) ((gone = null), ($black.style.opacity = 0));
    return;
  }
  if (!peaks.advance(gone.to, 14) || gone.t < 2) return;
  gone.there = gone.t;
  inside.next = 0;
  goIn('Two days later. Your things are further in, where you left them.');
}
// One frame of it. The light is in the hand, a little to the right.
function visiting(dt) {
  if (gone) away(dt);
  if (!visit.over) visit.update(dt, shell.playing && !gone ? shell.hands.want() : { x: 0, z: 0 });
  const { p } = visit,
    e = visit.eye();
  Object.assign(stage.eye, e);
  Object.assign(st, { x: p.x, y: p.y + 0.5, z: p.z, yaw: p.yaw, far: 4 }); // where the ears are
  own.uCut.value.set(0, 0, 0, 0);
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  lamp.at = [e.x + c * 0.25 - s * 0.2, e.y - 0.25, e.z - s * 0.25 - c * 0.2];
  const k = visit.lamp ? 0.95 + 0.05 * Math.sin(stage.U.uTime.value * 11) : 0.04;
  stage.deepU.uLampC.value[0].set(0.3 * k, 0.2 * k, 0.11 * k, 7);
  if (gone || visit.over) return;
  shell.offer('camp', visit.canCamp() ? 'Put your things down' : null);
  shell.offer('off', w.s.camp ? 'Go away for two days' : null);
  shell.offer(
    'board',
    visit.boards() ? 'Take the boards down' : w.s.camp && visit.way() ? 'Board it up' : null,
  );
  shell.offer('lamp', visit.lamp ? 'Light off' : 'Light on');
}

// ------------------------------------------------------------------ one frame
const out = p => ['wood', 'slag'].includes(p.act?.k) && w.s.now > p.act.t0 + p.act.walk; // outside, where this page does not look
const ball = new THREE.Frustum(),
  m4 = new THREE.Matrix4(),
  round = new THREE.Sphere(new THREE.Vector3(), 1.2);
// Somebody out of the picture, or on the side that is cut away, need not be drawn. It goes by the picture before this one.
function hides(p) {
  const u = own.uCut.value;
  round.center.set(p[0] - stage.eye.x, p[1] - stage.eye.y, p[2] - stage.eye.z);
  return p[0] * u.x + p[1] * u.y + p[2] * u.z > u.w + 1.2 || !ball.intersectsSphere(round);
}
let tick = 0,
  low = 0; // how far the picture is moved up, to leave room for what is written about somebody
// Looking in from above: the eye is so far from the place it looks at, and that place a little above the middle of the picture.
function above(dt) {
  const { eye } = stage,
    c = Math.cos(st.pitch),
    d = [Math.sin(st.yaw) * c, -Math.sin(st.pitch), Math.cos(st.yaw) * c];
  low += ((chosen ? 0.24 : 0.08) - low) * (1 - Math.exp(-dt * 4));
  const q = low * st.far * (innerWidth < innerHeight ? 1 : 0.6);
  Object.assign(eye, {
    x: st.x + d[0] * st.far + Math.sin(st.yaw) * Math.sin(st.pitch) * q,
    y: st.y + d[1] * st.far - c * q,
    z: st.z + d[2] * st.far + Math.cos(st.yaw) * Math.sin(st.pitch) * q,
    yaw: st.yaw,
    pitch: st.pitch,
    roll: 0,
  });
  // whatever stands between the eye and the place it looks at is left out
  own.uCut.value.set(...d, d[0] * st.x + d[1] * st.y + d[2] * st.z + Math.min(st.room, st.far * 0.8));
  lamp.at = [st.x + d[0] * 1.5, st.y + 1.2, st.z + d[2] * 1.5];
  stage.deepU.uLampC.value[0].set(...lamp.c, lamp.r);
}
function update(dt) {
  if (leap) run(dt);
  if (!still && !gone && !leap) peaks.advance(peaks.now + (dt * (visit ? 1 : SPEEDS[speed])) / DAY, 7);
  inside.out = out;
  inside.hides = hides;
  ball.setFromProjectionMatrix(m4.multiplyMatrices(stage.cam.projectionMatrix, stage.cam.matrixWorldInverse));
  if (chosen && (chosen.gone || !w.s.people.includes(chosen))) choose(null);
  inside.update(dt, [st.x, st.y, st.z], 4);
  if (follow && chosen) {
    const q = inside.seen.find(o => o.p === chosen);
    if (q) {
      const k = 1 - Math.exp(-dt * 5);
      st.x += (q.at[0] - st.x) * k;
      st.y += (q.at[1] - st.y) * k;
      st.z += (q.at[2] - st.z) * k;
    }
  }
  if (visit) visiting(dt);
  else above(dt);
  stage.U.uTime.value += dt;
  stage.exposure = stage.U.uExp.value = (visit ? 0.95 : 1.35) * (1 + 1.6 * flash);
  if ((tick -= dt) < 0) {
    tick = 0.4;
    card();
    const h = (w.day % 1) * 24;
    $day.textContent = `${w.own.length} of them. Day ${Math.floor(w.day)}, ${w.night ? 'night' : h < 10 ? 'morning' : h < 14 ? 'midday' : 'afternoon'} outside`;
    const f = STORY[w.s.faith?.stage];
    $story.hidden = !f;
    if (f) (($story.textContent = f[1]), ($day.textContent += `. ${f[0]}`));
    if ($bar.children[0].many !== w.s.rooms.length) halls();
  }
}
const draw = full => stage.draw(0, { full });

// What is heard: whoever hammers or digs near the place that is looked at, and the fires.
let beat = 0,
  flash = 0;
// What goes off in there. Whoever has gone in hears what the ways leave of it; whoever looks on from above, how near it is.
function bangs(dt) {
  flash *= Math.exp(-dt * 9);
  for (const o of peaks.list)
    for (const b of o.bangs.splice(0)) {
      if (o.s.now - b.t > 1.5 || gone || leap) continue;
      const p = metres(b.at),
        pan = q => {
          const [x, , z] = metres(q),
            a = x - st.x,
            c = z - st.z;
          return clamp((a * Math.cos(st.yaw) - c * Math.sin(st.yaw)) / (Math.hypot(a, c) + 0.5), -0.9, 0.9);
        };
      if (o !== w) bang(sound, through, b.big, o === peaks.list[0] ? -0.6 : 0.6);
      else if (visit) {
        const way = w.stranger && carried(w.rock, b.at, w.stranger.at);
        if (way) bang(sound, way, b.big, pan(way.at));
      } else {
        const d = Math.hypot(p[0] - st.x, p[1] - st.y, p[2] - st.z) + st.far * 0.5,
          k = 1 / (1 + (d / 9) ** 2);
        bang(sound, { metres: d, thud: 0.75 * k, crack: 0.6 * k * k }, b.big, pan(b.at));
        if (d < 14) flash = Math.max(flash, b.big * (1 - d / 14));
      }
    }
}
function noises(dt) {
  if ((beat -= dt) > 0) return;
  beat = 0.42 + Math.random() * 0.12;
  const near = p =>
      clamp(1.15 - Math.hypot(p[0] - st.x, p[1] - st.y, p[2] - st.z) / 9, 0, 1) *
      clamp(12 / (st.far + 6), 0.2, 1),
    pan = p => clamp(((p[0] - st.x) * Math.cos(st.yaw) - (p[2] - st.z) * Math.sin(st.yaw)) / 6, -0.8, 0.8);
  let fire = 0;
  for (const f of inside.fires()) fire = Math.max(fire, near(metres(f.at)));
  sound.burn(fire * 0.6);
  sound.update({ gust: 0.05, storm: 0, inside: 1, slide: 0, high: 0, hum: 0, bed: 0.3 });
  let n = 0;
  for (const { p, at } of inside.seen) {
    const k = p.act?.k,
      v = near(at) * (visit && !['lurk', 'bolt', 'shadow', 'peek'].includes(k) ? 0.5 : 1);
    if (v < 0.05 || n > 2 || w.where(p, w.s.now).moving || Math.random() < 0.35) continue;
    if (['forge', 'mend', 'hone'].includes(k)) (n++, sound.clang(v * 0.55, pan(at)));
    else if (k === 'dig' || k === 'carve') (n++, sound.knock(v * 0.4, pan(at)));
  }
}

// ------------------------------------------------------------------ fingers and mouse
const view = document.getElementById('view'),
  at = new Map();
let moved = 0;
view.addEventListener('pointerdown', e => {
  if (!shell.playing || visit) return;
  at.set(e.pointerId, [e.clientX, e.clientY]);
  if (at.size === 1) moved = 0;
  view.setPointerCapture?.(e.pointerId);
});
view.addEventListener('pointermove', e => {
  const o = at.get(e.pointerId);
  if (!o || !shell.playing || visit) return;
  const n = [e.clientX, e.clientY],
    dx = n[0] - o[0],
    dy = n[1] - o[1],
    slide = (a, b) => {
      const k = (st.far * 1.1) / innerHeight;
      follow = false;
      st.x -= Math.cos(st.yaw) * a * k;
      st.z += Math.sin(st.yaw) * a * k;
      st.y += b * k;
    };
  moved += Math.hypot(dx, dy);
  if (at.size === 1) {
    if (e.shiftKey || e.buttons === 2) slide(dx, dy);
    else {
      st.yaw -= dx * 0.006;
      st.pitch = clamp(st.pitch - dy * 0.005, -1.5, 0.5);
    }
  } else if (at.size === 2) {
    const q = [...at.entries()].find(([i]) => i !== e.pointerId)[1],
      a = Math.hypot(o[0] - q[0], o[1] - q[1]),
      b = Math.hypot(n[0] - q[0], n[1] - q[1]);
    st.far = clamp((st.far * a) / Math.max(20, b), 1.4, 45);
    slide(dx / 2, dy / 2);
  }
  at.set(e.pointerId, n);
  st.x = clamp(st.x, 0, W * C);
  st.y = clamp(st.y, 0, H * C);
  st.z = clamp(st.z, 0, D * C);
});
const up = e => {
  if (at.delete(e.pointerId) && !at.size && moved < 9 && shell.playing && e.type === 'pointerup')
    tap(e.clientX, e.clientY);
};
view.addEventListener('pointerup', up);
view.addEventListener('pointercancel', up);
view.addEventListener('contextmenu', e => e.preventDefault());
view.addEventListener('wheel', e => (st.far = clamp(st.far * Math.exp(e.deltaY * 0.001), 1.4, 45)), {
  passive: true,
});
const v3 = new THREE.Vector3();
function tap(x, y) {
  let b = null,
    n = 46;
  for (const o of inside.seen) {
    v3.set(o.at[0] - stage.eye.x, o.at[1] - stage.eye.y, o.at[2] - stage.eye.z).project(stage.cam);
    if (v3.z > 1) continue;
    const d = Math.hypot((v3.x * 0.5 + 0.5) * innerWidth - x, (0.5 - v3.y * 0.5) * innerHeight - y);
    if (d < n) {
      n = d;
      b = o.p;
    }
  }
  choose(b);
}

// ------------------------------------------------------------------ title, menu and saving
const shell = new Shell({
  id: 'clinkers-3',
  title: 'Clinkers',
  line: 'Two mountains, and somebody is living in them.',
  touchHow: 'Drag to turn, pinch to come closer, two fingers to move. Tap one of them to follow it.',
  keysHow: 'Drag to turn, wheel to come closer, right button to move. Click one of them to follow it.',
  rest: false,
  settings: { sound },
  look: (dx, dy) => {
    if (!visit) return;
    visit.p.yaw -= dx;
    visit.p.pitch = clamp(visit.p.pitch - dy, -1.4, 1.4);
  },
  acts: [
    { id: 'camp', key: 'KeyE', press: () => visit?.canCamp() && visit.camp() },
    { id: 'off', key: 'KeyO', press: () => visit && !gone && goOff() },
    { id: 'board', key: 'KeyB', press: () => visit?.board() },
    { id: 'lamp', key: 'KeyL', press: () => visit && (visit.lamp = !visit.lamp) },
  ],
  onPlay() {
    document.body.classList.add('watching');
    document.exitPointerLock?.();
    sound.vol = shell.prefs.vol;
    sound.start();
    sound.mute(false);
  },
  onPause: () => (sound.mute(true), document.body.classList.remove('watching')),
  report: () => stage.report(),
  test: () => tester,
  extras: [
    {
      label: 'For testing',
      fold: true,
      buttons: [
        ['Let one of them look out (go in first)', () => visit?.look()],
        [
          'Set off a pot of powder deep down (go in first)',
          () => {
            const at = (w.room('cathedral')[0] ?? w.s.rooms.at(-1)).at;
            setTimeout(() => w.bangs.push({ at, t: w.s.now, big: 1 }), 2500);
          },
        ],
        ['Speed test', () => setTimeout(() => show(bench).then(() => shell.pause()), 50)],
      ],
    },
  ],
});
shell.hands.grab = false;
shell.onVolume = v => sound.setVolume(v);
shell.state = () => ({ ...st, w: w.id, world: peaks.save() });
const born = await (await fetch(new URL('../world.json', import.meta.url))).json();
function begin(world) {
  for (const i of made.values()) i.group.removeFromParent();
  made.clear();
  inside = null;
  peaks = new Peaks({}, structuredClone(world));
  tell = new Teller(peaks);
}
const s = shell.load(),
  saved = !!s?.world?.warrens;
begin(saved ? s.world : born);
mountain((saved && peaks.by(s.w)) || peaks.list[0]);
$other.textContent = 'To ' + peaks.other(w).s.called;
function settle() {
  inside.next = 0;
  update(0);
  while (!inside.skin.update(50));
  update(0);
  draw(true);
}
settle();

const place = (name, set) => ({ name, go: 'stay', set: () => (set(), settle()) }),
  first = k => w.s.rooms.find(r => r.kind === k) ?? w.s.rooms[0];
const scenes = [
  place(
    'The hearth',
    () => (choose(null), hall(first('hearth')), Object.assign(st, { yaw: Math.PI, pitch: -0.35 })),
  ),
  place(
    'The whole mountain',
    () => (
      choose(null),
      Object.assign(st, { x: (W * C) / 2, y: 6, z: (D * C) / 2, yaw: 2.6, pitch: -0.5, far: 34, room: 30 })
    ),
  ),
  place('A forge', () => (choose(null), hall(first('forge')), Object.assign(st, { yaw: 2.4, pitch: -0.3 }))),
  place('Somebody at work', () =>
    choose(
      w.s.people.find(p => ['dig', 'smelt', 'forge', 'cook', 'tend'].includes(p.act?.k)) ?? w.s.people[0],
    ),
  ),
];
const bench = new Bench({ stage, scenes, update, draw, keep: () => ((was => () => (Object.assign(st, was), settle()))({ ...st })) }), // prettier-ignore
  tester = new Tour({ game: 'clinkers', shell, bench, at: () => [st.x, st.z] });
const again = () => {
  begin(born);
  mountain(peaks.list[0]);
  settle();
};
window.game = {
  visit: () => visit,
  tester,
  bench,
  st,
  stage,
  shell,
  update,
  draw,
  settle,
  peaks: () => peaks,
  inside: () => inside,
  choose,
  tap,
  still: v => (still = v),
};
shell.open({
  saved,
  go: 'Watch',
  home: 'Look in from above',
  onAgain: again,
  onHome: () => (leave(), choose(null), hall(w.s.rooms[0])),
});
if (!window.BASE_TEST)
  stage.run(dt => {
    if (!shell.paused) {
      update(dt);
      noises(dt);
      bangs(dt);
      draw(false);
    }
  });

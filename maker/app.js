// The page: invents things one at a time, and lets a yard live through its years.
import * as THREE from 'base/vendor/three.module.min.js';
import { Scene } from './scene.js';
import { invent, title, a } from './invent.js';
import { PLACES, FINDS, MATTER } from './matter.js';
import { STUFF, TASKS, REACH, stated, must, serves } from './needs.js';
import { someNeed, someone, MUCH } from './wants.js';
import { Yard, HOUSE, TRADES } from './yard.js';
import { Measured } from './judge.js';

const $ = id => document.getElementById(id),
  esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`),
  cap = s => s[0].toUpperCase() + s.slice(1),
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches,
  box = $('view-box'),
  S = new Scene($('view'));
let view = 'invent',
  dirty = 20, // pictures still to draw; nothing is drawn while nothing changes
  turn = !calm;
const later = () => new Promise(done => setTimeout(done, 30)),
  redraw = (n = 3) => (dirty = Math.max(dirty, n));

// ------------------------------------------------------------------ one thing
const CARRY = [['eggs', 'hand'], ['milk', 'hand'], ['apples', 'back'], ['firewood', 'back'], ['baby', 'back'], ['water', 'two'], ['lamb', 'two'], ['turnips', 'push'], ['piglets', 'push'], ['hay', 'push'], ['stones', 'drag'], ['firewood', 'drag']], // prettier-ignore
  CAP = { hand: 7, back: 20, two: 45, push: 60, drag: 90 },
  names = Object.keys(STUFF),
  GROUPS = [
    ['Keep', names.filter(s => !STUFF[s].hung).map(s => ({ do: 'keep', what: s }))],
    ['Hang up to dry or store', names.filter(s => STUFF[s].hung).map(s => ({ do: 'dry', what: s }))],
    ['Have a place to', Object.keys(TASKS).map(s => ({ do: 'use', what: s }))],
    ['Carry', CARRY.map(([what, way]) => ({ do: 'move', what, way }))],
    ['Reach', Object.keys(REACH).map(s => ({ do: 'reach', what: s }))],
    ['Press', [{ do: 'press', what: 'apples' }]],
  ],
  BY = { hand: 'in one hand', back: 'on the back', two: 'between two people', push: 'a long way alone', drag: 'over soft ground' },
  key = q => [q.do, q.what, q.way].filter(Boolean).join(' '),
  word = q => (q.do === 'use' ? TASKS[q.what].say : q.do === 'reach' ? REACH[q.what].say : q.do === 'press' ? 'apples, for the juice' : STUFF[q.what].say + (q.way ? ` ${BY[q.way]}` : '')); // prettier-ignore
$('what').innerHTML = GROUPS.map(([g, L]) => `<optgroup label="${g}">${L.map(q => `<option value="${key(q)}">${esc(g.startsWith('Keep') ? `Keep ${word(q)}` : g.startsWith('Hang') ? `Hang up ${word(q)}` : g === 'Carry' ? `Carry ${word(q)}` : g === 'Press' ? `Press ${word(q)}` : q.do === 'use' ? `Somewhere to ${word(q)}` : cap(word(q)))}</option>`).join('')}</optgroup>`).join(''); // prettier-ignore
$('place').innerHTML = Object.entries(PLACES).filter(([, p]) => p.ground === 'green').map(([k, p]) => `<option value="${k}">${esc(cap(p.name))}</option>`).join('') + Object.entries(PLACES).filter(([, p]) => p.ground !== 'green').map(([k, p]) => `<option value="${k}">${esc(cap(p.name))}, with what grows there</option>`).join(''); // prettier-ignore
$('heap').innerHTML = Object.entries(FINDS).map(([k, f]) => `<button aria-pressed="false" data-k="${k}">${esc(cap(f.say.replace(/^an? /, '')))}</button>`).join(''); // prettier-ignore

let now = {
    need: { do: 'keep', what: 'hens', much: 4, foe: 'foxes', rain: true },
    place: 'forest',
    heap: ['cartside', 'shutter', 'oar'],
    seed: 0.4321,
  },
  turnNo = 0;
const range = q => {
  if (q.do === 'press') return [50, 500, 50];
  if (!MUCH[q.what] || q.do === 'use' || q.do === 'reach') return null;
  let [lo, hi] = MUCH[q.what];
  if (q.do === 'move') hi = Math.max(1, Math.min(hi, Math.floor(CAP[q.way] / STUFF[q.what].kg)));
  lo = Math.min(lo, hi);
  return lo === hi ? null : [lo, hi, hi > 60 ? 5 : 1];
};
function form() {
  const q = now.need,
    R = range(q),
    s = q.do === 'use' || q.do === 'reach' || q.do === 'press' ? null : STUFF[q.what];
  let o = [...$('what').options].find(o => o.value === key(q));
  if (!o) {
    o = new Option(`Carry ${word(q)}`, key(q));
    $('what').querySelector('optgroup[label=Carry]').append(o);
  }
  $('what').value = o.value;
  $('much').hidden = $('much-l').hidden = !R;
  if (R) [$('much').min, $('much').max, $('much').step, $('much').value] = [...R, q.much];
  $('much-l').textContent = R ? `How much: ${q.much} ${q.do === 'press' ? 'kg of weight' : s.alive ? s.say : s.hung ? 'pieces' : 'litres'}` : ''; // prettier-ignore
  $('foe').closest('label').hidden = !(s?.eaten && q.do !== 'move');
  $('foe').checked = !!q.foe;
  $('foe-t').textContent = s?.eaten ? `Safe from ${s.eaten}` : '';
  $('rain').closest('label').hidden =
    !(q.do === 'keep' || q.do === 'dry' || q.do === 'use') || !!s?.wet || !!s?.hot;
  $('rain').checked = !!q.rain;
  $('place').value = now.place;
  for (const b of $('heap').children) b.setAttribute('aria-pressed', now.heap.includes(b.dataset.k));
}
async function make() {
  const no = ++turnNo;
  form();
  $('busy').textContent = 'Trying ideas…';
  await later();
  if (no !== turnNo || view !== 'invent') return;
  const q = now.need,
    who = someone(now.seed, { place: now.place, heap: now.heap.map((what, i) => ({ what, id: 'h' + i })) }),
    t0 = performance.now(),
    t = invent(q, who),
    ms = performance.now() - t0;
  S.clear();
  $('busy').textContent = '';
  $('need').textContent = `Somebody ${must(q).replace('had to', 'has to').replace('needed', 'needs')}.`;
  $('title').textContent = t.works ? title(t) : 'No idea worked';
  if (t.works) {
    let lo = [9, 0, 9], hi = [-9, 0, -9]; // prettier-ignore
    for (const p of t.pieces) for (const v of [p.a, p.b, p.c, ...(p.p ?? [])]) if (v) for (const k of [0, 1, 2]) (lo[k] = Math.min(lo[k], v[k])), (hi[k] = Math.max(hi[k], v[k])); // prettier-ignore
    if (t.at) S.beside(t.at, hi[2] - 0.03);
    S.thing('it', t, {}, now.seed);
    S.person({ x: hi[0] + 0.6, z: 0.1, yaw: 0.3 });
    const size = Math.max(hi[0] - lo[0] + 1.3, hi[1] - lo[1], 1.9);
    Object.assign(S.look, {
      x: (lo[0] + hi[0]) / 2 + 0.3,
      y: Math.max(0.6, hi[1] / 2),
      z: 0,
      up: 0.28,
      far: size * 1.75,
    });
    const seen = new Set();
    $('proof').innerHTML = t.list
      .filter(l => !seen.has(l.say) && seen.add(l.say))
      .map(l => `<li>${esc(l.say)}</li>`)
      .join('');
    const old = [...new Set(t.pieces.map(p => p.from?.what).filter(w => FINDS[w]))].map(w => FINDS[w].say),
      stuff = [...new Set(t.pieces.map(p => MATTER[p.of]?.say ?? p.of))];
    $('work').textContent = `${t.pieces.length} pieces, ${Math.round(t.kilos)} kg. ${old.length ? `Made with ${list(old)}. ` : `Made of ${list(stuff)}. `}${t.tried} ideas were built and measured, ${t.worked} of them worked. That took ${Math.max(0.1, ms / 1000).toFixed(1)} seconds.`; // prettier-ignore
  } else {
    S.person({ x: 0, z: 0, yaw: 0.3 });
    Object.assign(S.look, { x: 0, y: 0.9, z: 0, up: 0.2, far: 5 });
    $('proof').innerHTML = '';
    $('work').textContent = `${t.tried} ideas were built and measured, and each of them failed. Try less of it, another place, or other old things.`; // prettier-ignore
  }
  const F = new Map();
  for (const f of t.failed)
    for (const s of new Set(f.bad))
      F.set(s.replace(/[\d.]+/g, '#'), { s, n: (F.get(s.replace(/[\d.]+/g, '#'))?.n ?? 0) + 1 });
  $('failed').innerHTML = [...F.values()].sort((p, q) => q.n - p.n).slice(0, 5).map(f => `<li>${esc(f.s)}${f.n > 1 ? ` <span class="soft">(${f.n} ideas)</span>` : ''}</li>`).join('') || '<li>Every idea worked, after some correcting.</li>'; // prettier-ignore
  $('side').scrollTop = 0;
  redraw(12);
}
const list = L => (L.length < 2 ? (L[0] ?? '') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`);
$('another').onclick = () => ((now.seed = Math.random()), make());
$('surprise').onclick = () => {
  const s = Math.random(),
    who = someone(s);
  now = { need: someNeed(s), place: who.place, heap: [...new Set(who.heap.map(h => h.what))], seed: s };
  make();
};
$('what').onchange = e => {
  const q = { ...GROUPS.flatMap(g => g[1]).find(q => key(q) === e.target.value) },
    R = q.what && range(q),
    s = STUFF[q.what];
  if (!q.do) return;
  if (R) q.much = Math.round((R[0] + (R[1] - R[0]) * 0.35) / R[2]) * R[2] || 1;
  else if (MUCH[q.what] && q.do !== 'use' && q.do !== 'reach') q.much = 1;
  if (q.what === 'embers' && q.do === 'keep') q.much = 4;
  if (q.do === 'keep' && s?.alive && s.eaten) q.foe = s.eaten;
  now.need = q;
  make();
};
$('much').oninput = e => {
  now.need = { ...now.need, much: +e.target.value };
  $('much-l').textContent = $('much-l').textContent.replace(/[\d.]+/, e.target.value);
};
$('much').onchange = make;
$('foe').onchange = e => (
  (now.need = { ...now.need, foe: e.target.checked ? STUFF[now.need.what].eaten : undefined }),
  make()
);
$('rain').onchange = e => ((now.need = { ...now.need, rain: e.target.checked || undefined }), make());
$('place').onchange = e => ((now.place = e.target.value), make());
$('heap').onclick = e => {
  const k = e.target.dataset?.k;
  if (!k) return;
  now.heap = now.heap.includes(k) ? now.heap.filter(v => v !== k) : [...now.heap, k];
  make();
};

// ------------------------------------------------------------------ the yard
let y = null,
  year = 0,
  chosen = null,
  playing = 0;
const ago = n => (n === 0 ? 'Today' : n === -1 ? 'Last year' : `${-n} years ago`),
  shown = new Map(); // what of a thing is standing there now
async function live(seed) {
  const no = ++turnNo;
  stop();
  chosen = null;
  $('years').hidden = true;
  $('name').hidden = true;
  $('story').innerHTML =
    '<p class="soft">Each year somebody needs something, looks round the yard, and takes or makes it.</p>';
  const Y = new Yard(seed);
  S.clear();
  shown.clear();
  S.yard(Y, HOUSE);
  S.person({ x: 0.4, z: -1.2, yaw: 0.2 });
  Object.assign(S.look, {
    x: 0,
    y: 0.5,
    z: -3,
    yaw: 0.35,
    up: 0.42,
    far: box.clientWidth < box.clientHeight * 1.1 ? 25 : 19,
  });
  redraw(12);
  while (!Y.done) {
    $('busy').textContent = `${ago(Y.year)}…`;
    await later();
    if (no !== turnNo) return;
    const t = performance.now();
    while (!Y.done && performance.now() - t < 120) Y.step();
  }
  $('busy').textContent = '';
  y = Y;
  $('year').min = Y.from;
  $('years').hidden = false;
  at(0);
}
function at(n) {
  year = n;
  $('year').value = n;
  $('when').textContent = ago(n);
  const L = y.at(n),
    keep = new Set(L.map(t => t.id));
  for (const id of [...shown.keys()]) if (!keep.has(id)) (S.drop(id), shown.delete(id));
  for (const t of L) {
    if (shown.get(t.id) === t.pieces) continue;
    S.thing(t.id, t, t.at, (+t.id.slice(1) * 0.618) % 1);
    shown.set(t.id, t.pieces);
  }
  if (chosen && !keep.has(chosen)) chosen = null;
  tellYard();
  redraw(4);
}
const nameOf = id => y.households.find(h => h.id === id)?.name ?? '',
  DID = {
    made: 'made it',
    used: 'took it',
    broke: 'It broke',
    mended: 'mended it',
    took: 'took from it',
    moved: 'moved it',
    left: 'left it',
  };
function tellYard() {
  if (chosen) {
    const t = y.things.find(t => t.id === chosen),
      s = y.at(year).find(t => t.id === chosen),
      line = p => {
        const who = nameOf(p.by),
          job = p.job && (p.did === 'made' || p.did === 'used') ? ` ${serves(p.job)}` : '',
          why = p.why
            ? `${p.did === 'broke' ? '' : p.did === 'made' ? ', ' : ': '}${p.did === 'broke' ? cap(p.why) : p.why}`
            : '';
        return p.did === 'broke' ? (why || 'It broke') + '.' : `${who} ${DID[p.did]}${job}${why}.`;
      };
    $('story').innerHTML = `<button class="back" id="back">Back to the whole yard</button><h2>${esc(cap((t.full ?? t.name).replace(/^an? /, '')))}</h2><p>${s?.job ? `It is used ${esc(serves(s.job))}.` : 'Nobody uses it at the moment.'}</p><ol>${t.past.filter(p => p.year <= year).map(p => `<li><time>${ago(p.year)}</time><span>${esc(line(p))}</span></li>`).join('')}</ol>`; // prettier-ignore
    $('back').onclick = () => ((chosen = null), tellYard(), redraw());
    return;
  }
  const h = y.who(year),
    L = y.log
      .filter(l => l.year <= year)
      .slice(-40)
      .reverse(),
    use = y.at(year).filter(t => t.job).length,
    all = y.at(year).length;
  $('story').innerHTML = `<h2>${esc(cap(h.name))}, ${esc(a(TRADES[h.trade].say))}</h2><p>${all} things in the yard, ${use} of them in use. Tap one to read its past.</p><ol>${L.map(l => `<li class="${l.year === year ? 'new' : ''}"><time>${ago(l.year)}</time>${l.thing ? `<button data-t="${l.thing}">${esc(l.text)}.</button>` : `<span>${esc(l.text)}.</span>`}</li>`).join('')}</ol>`; // prettier-ignore
}
$('story').onclick = e => e.target.dataset?.t && choose(e.target.dataset.t);
function choose(id) {
  if (!id || !y.at(year).some(t => t.id === id)) {
    chosen = null;
  } else chosen = id;
  tellYard();
  $('side').scrollTop = 0;
  redraw();
}
function stop() {
  clearInterval(playing);
  playing = 0;
  $('play').classList.remove('on');
  $('play').setAttribute('aria-label', 'Play the years');
}
$('play').onclick = () => {
  if (playing) return stop();
  if (year >= 0) at(y.from);
  $('play').classList.add('on');
  $('play').setAttribute('aria-label', 'Pause');
  playing = setInterval(() => (year < 0 ? at(year + 1) : stop()), 700);
};
$('year').oninput = e => (stop(), at(+e.target.value));
$('again').onclick = () => live(Math.random());
$('best').onclick = () => {
  if (!y) return;
  // the ones with the longest past first, round and round
  const L = y.at(year).map(t => t.t).sort((p, q) => q.past.length - p.past.length); // prettier-ignore
  if (L.length) choose(L[(L.findIndex(t => t.id === chosen) + 1) % L.length].id);
};

// ------------------------------------------------------------------ which of the two
function show(v) {
  view = v;
  for (const k of ['invent', 'yard']) {
    $('tab-' + k).setAttribute('aria-selected', k === v);
    $(k).hidden = k !== v;
  }
  $('name').hidden = $('years').hidden = true;
  $('busy').textContent = '';
  $('side').scrollTop = 0;
  stop();
  if (v === 'invent') {
    S.look.yaw = 0.6;
    make();
  } else live(y?.seed ?? 0.35);
}
$('tab-invent').onclick = () => view !== 'invent' && show('invent');
$('tab-yard').onclick = () => view !== 'yard' && show('yard');
document.querySelector('nav').onkeydown = e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const v = view === 'invent' ? 'yard' : 'invent';
  show(v);
  $('tab-' + v).focus();
};

// ------------------------------------------------------------------ looking about
const fingers = new Map(),
  c = $('view');
let moved = 0,
  gap = 0;
const zoom = k => {
  S.look.far = Math.max(1.4, Math.min(view === 'yard' ? 34 : 14, S.look.far * k));
  redraw();
};
c.onpointerdown = e => {
  c.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  moved = 0;
  turn = false;
};
c.onpointermove = e => {
  const p = fingers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p[0],
    dy = e.clientY - p[1];
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  moved += Math.abs(dx) + Math.abs(dy);
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()],
      d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (gap) zoom(gap / d);
    gap = d;
    return;
  }
  turnBy(-dx * 0.008, dy * 0.006);
};
c.onpointerup = c.onpointercancel = e => {
  fingers.delete(e.pointerId);
  gap = 0;
  if (e.type === 'pointerup' && moved < 6 && view === 'yard' && y) pick(e);
};
const turnBy = (a, b) => {
  S.look.yaw += a;
  S.look.up = Math.max(0.03, Math.min(1.35, S.look.up + b));
  redraw();
};
c.addEventListener('wheel', e => (e.preventDefault(), (turn = false), zoom(Math.exp(e.deltaY * 0.001))), {
  passive: false,
});
c.onkeydown = e => {
  const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[
    e.key
  ];
  if (k) turnBy(...k);
  else if (e.key === '+' || e.key === '=') zoom(0.9);
  else if (e.key === '-') zoom(1.1);
  else return;
  turn = false;
  e.preventDefault();
};
const ray = new THREE.Raycaster();
function pick(e) {
  const b = c.getBoundingClientRect(),
    M = [...shown.keys()].map(k => [S.at.get(k).m, k]);
  let hit = null;
  // a fingertip is wide and a pole is thin: look a little around as well
  for (const [dx, dy] of [
    [0, 0],
    [9, 0],
    [-9, 0],
    [0, 9],
    [0, -9],
    [16, 12],
    [-16, 12],
    [16, -12],
    [-16, -12],
  ]) {
    ray.setFromCamera(
      { x: ((e.clientX + dx - b.left) / b.width) * 2 - 1, y: 1 - ((e.clientY + dy - b.top) / b.height) * 2 },
      S.stage.cam,
    );
    hit = ray.intersectObjects(M.map(m => m[0]), false)[0]; // prettier-ignore
    if (hit) break;
  }
  choose(hit && M.find(m => m[0] === hit.object)[1]);
}
const v3 = new THREE.Vector3();
function label() {
  const o = view === 'yard' && chosen && S.at.get(chosen);
  $('name').hidden = !o;
  if (!o) return;
  o.m.geometry.boundingBox ?? o.m.geometry.computeBoundingBox();
  const g = o.m.geometry.boundingBox,
    t = y.things.find(t => t.id === chosen);
  v3.set((g.min.x + g.max.x) / 2, g.max.y + 0.1, (g.min.z + g.max.z) / 2)
    .applyMatrix4(o.m.matrixWorld)
    .project(S.stage.cam);
  $('name').textContent = cap((t.full ?? t.name).replace(/^an? /, ''));
  const w = box.clientWidth,
    half = $('name').offsetWidth / 2 + 6;
  $('name').style.left = `${Math.max(half, Math.min(w - half, ((v3.x + 1) / 2) * w))}px`;
  $('name').style.top = `${Math.max(60, ((1 - v3.y) / 2) * box.clientHeight - 8)}px`;
}
new ResizeObserver(() => {
  S.stage.fixed = { w: box.clientWidth, h: box.clientHeight };
  redraw(4);
}).observe(box);
S.stage.fixed = { w: box.clientWidth, h: box.clientHeight };

let last = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  if (turn && view === 'invent') {
    S.look.yaw += dt * 0.25;
    redraw(1);
  }
  if (dirty <= 0) return;
  dirty--;
  S.frame(dt, dirty < 1);
  label();
}
requestAnimationFrame(frame);
window.maker = { S, Measured, stated, get y() { return y; }, choose, at, live }; // prettier-ignore
make();

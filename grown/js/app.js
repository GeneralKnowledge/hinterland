// The page: turns the dials into a land while one watches, and says of any place why it is as it is.
import { growing, STEPS, DIALS, SIZES, lies } from './ground.js';
import { COVER } from './cover.js';
import { paint, rivers, LEAST, TINT } from './paint.js';
import { begin, places, roads, boats, onFoot, SPAN } from './people.js';
import { PRESETS } from './presets.js';

const $ = id => document.getElementById(id),
  cv = $('view'),
  cx = cv.getContext('2d'),
  under = document.createElement('canvas'),
  KIND = Object.keys(COVER),
  FROM = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'],
  RANGE = ['rain', 'warm', 'high', 'sea', 'lively', 'wind-d'],
  soon = () => new Promise(r => requestAnimationFrame(() => setTimeout(r)));
let set = { seed: 5, km: 60, people: true, ...DIALS },
  g = null, // the land on the map
  water = [],
  lived = null, // { list, ways, s, land }
  layer = 'land',
  mark = -1,
  job = 0;
const eye = { x: 0, y: 0, k: 1 }; // the corner that is seen, 0 to 1, and how close

try {
  const o = JSON.parse(localStorage.getItem('grown') ?? '{}');
  for (const k in set) if (typeof o[k] === typeof set[k]) set[k] = o[k];
  if (!SIZES[set.km]) set.km = 60;
  if (!lies.includes(set.lie)) set.lie = DIALS.lie;
} catch {
  /* nothing kept, or not allowed to look */
}

// ------------------------------------------------------------------ growing
async function grow() {
  const me = ++job,
    { seed, km, people, ...dials } = set;
  try {
    localStorage.setItem('grown', JSON.stringify(set));
  } catch {
    /* it only starts afresh next time */
  }
  say('Rock is pushed up');
  mark = -1;
  why();
  await soon();
  if (me !== job) return;
  let l,
    t = performance.now();
  lived = null;
  going(false);
  for (l of growing(seed, dials, km)) {
    if (performance.now() - t < (l.n > 400 ? 400 : 130) || l.step === STEPS) continue;
    show(l, l.n > 300 ? 1 : 2, []);
    say(`Rain is carving: ${((l.step * 40000) / 1e6).toFixed(1)} million years`);
    await soon();
    if (me !== job) return;
    t = performance.now();
  }
  l.settle();
  show(l, l.n > 700 ? 2 : l.n > 300 ? 3 : 4, rivers(l));
  tell();
  why();
  if (people && peopled()) {
    await soon();
    if (me !== job) return;
    lived = { years: begin(l), ways: new Map(), list: [], y: 0 };
    if (!(await pass(SPAN, me))) return;
  }
  say(`Seed ${seed}, ${km} km across${lived ? `, year ${lived.y}` : ''}`);
  cv.dataset.ready = seed;
}
// Years go by. false: something else was asked for meanwhile.
async function pass(many, me) {
  const o = lived,
    y = o.years,
    to = y.y + many;
  let t = performance.now();
  going(true);
  while (y.y < to && !o.halt) {
    y.step();
    if (performance.now() - t < 160 && y.y < to) continue;
    keep(o);
    Object.assign(o, { list: places(y.s), y: y.y, boats: boats(y) });
    draw();
    say(`Year ${y.y}, on the way to year ${to}`);
    await soon();
    if (me !== job) return false;
    t = performance.now();
  }
  keep(o);
  Object.assign(o, { list: places(y.s), y: y.y, halt: false, boats: boats(y) });
  going(false);
  draw();
  tell();
  why();
  return true;
}
// What the years changed on the roads is taken over, and their film, which this page never plays back, is thrown away.
function keep(o) {
  roads(o.years.film, o.ways);
  o.years.film.length = 0;
}
function going(on) {
  $('more').hidden = !lived || on;
  $('halt').hidden = !on;
  $('more').textContent = `${SPAN} more years`;
}
$('more').onclick = async () => {
  const me = job;
  if (await pass(SPAN, me)) say(`Seed ${set.seed}, ${set.km} km across, year ${lived.y}`);
};
$('halt').onclick = () => lived && (lived.halt = true);
// history/ counts in squares of 100 m; three times that is too coarse to say who can walk where
const peopled = () => SIZES[set.km].size < 200;
const say = t => ($('now').textContent = t);
function show(l, S, w) {
  g = l;
  water = w;
  colour(S);
  draw();
}
function colour(S) {
  const W = g.n * S,
    c = under.getContext('2d');
  if (under.width !== W) under.width = under.height = W;
  const img = c.createImageData(W, W);
  paint(g, S, img.data, layer);
  c.putImageData(img, 0, 0);
}

// ------------------------------------------------------------------ the map
function draw() {
  const dpr = Math.min(3, devicePixelRatio || 1),
    W = Math.round(cv.clientWidth * dpr);
  if (!g || !W) return;
  if (cv.width !== W) cv.width = cv.height = W;
  scene(cx, W, dpr, eye, lived);
}
function scene(c, W, dpr, at, folk) {
  const { n } = g,
    z = (W / n) * at.k, // dots to a square
    X = x => (x - at.x * n) * z,
    Y = y => (y - at.y * n) * z,
    d = dpr * Math.min(1.5, Math.max(0.75, W / dpr / 700));
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingQuality = 'high';
  c.drawImage(under, X(0), Y(0), n * z, n * z);
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = '#2b6f8d';
  for (const { q, line } of water) {
    c.lineWidth = Math.max(0.5 * d, Math.min(1.1, 0.12 + 0.09 * Math.sqrt(q / LEAST(g))) * z * Math.max(1, n / 500));
    c.beginPath();
    c.moveTo(X(line[0][0]), Y(line[0][1]));
    for (let k = 1; k < line.length - 1; k++) c.quadraticCurveTo(X(line[k][0]), Y(line[k][1]), X((line[k][0] + line[k + 1][0]) / 2), Y((line[k][1] + line[k + 1][1]) / 2)); // prettier-ignore
    c.lineTo(X(line.at(-1)[0]), Y(line.at(-1)[1]));
    c.stroke();
  }
  if (folk && layer === 'land') {
    const step = [1, n, n + 1, n - 1],
      wet = i => g.ocean[i] || g.pool[i] === 1 || g.pool[i] === 3,
      mid = i => [X((i % n) + 0.5), Y(((i / n) | 0) + 0.5)];
    for (const [least, wide, col] of [[2, 2.6, '#4a3320'], [2, 1.2, '#f3e2b8']]) { // prettier-ignore
      c.beginPath();
      for (const [e, v] of folk.ways) {
        const a = e >> 2;
        if (v < least || (wet(a) && wet(a + step[e & 3]))) continue; // over open water they go by boat
        c.moveTo(...mid(a));
        c.lineTo(...mid(a + step[e & 3]));
      }
      c.lineWidth = wide * d;
      c.strokeStyle = col;
      c.stroke();
    }
    // the ways of the boats, the busiest the thickest, and the landings they go between
    c.strokeStyle = '#fffdf2';
    for (const { way, vol } of folk.boats?.ways ?? []) {
      const l = way.filter((_, k) => k % 5 === 0 || k === way.length - 1).map(mid);
      c.beginPath();
      c.moveTo(...l[0]);
      for (let k = 1; k < l.length - 1; k++) c.quadraticCurveTo(...l[k], (l[k][0] + l[k + 1][0]) / 2, (l[k][1] + l[k + 1][1]) / 2);
      c.lineTo(...l.at(-1));
      c.lineWidth = Math.min(2.4, 0.8 + vol / 60) * d;
      c.setLineDash([0.5 * d, (3 + c.lineWidth / d) * d]);
      c.stroke();
    }
    c.setLineDash([]);
    for (const i of folk.boats?.landings ?? []) {
      const [x, y] = mid(i),
        r = 2.1 * d * Math.sqrt(at.k) * (n > 300 ? 0.7 : 1);
      c.fillStyle = '#13242e';
      c.fillRect(x - r - d, y - r - d, 2 * r + 2 * d, 2 * r + 2 * d);
      c.fillStyle = '#ffd23e';
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const used = [];
    c.textBaseline = 'middle';
    const big = folk.list.filter(p => !p.small);
    for (const p of [...folk.list].reverse()) {
      const [x, y] = mid(p.at),
        r = (p.small ? 1.5 : 1.8 + 0.23 * Math.sqrt(p.n)) * d * Math.sqrt(at.k) * (n > 300 ? 0.7 : 1);
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fillStyle = p.small ? '#4a1c12' : '#c4351b';
      c.fill();
      if (!p.small) {
        c.lineWidth = 1.2 * d;
        c.strokeStyle = '#fff';
        c.stroke();
      }
    }
    for (const p of big.slice(0, Math.round((n > 300 ? 10 : 7) * at.k * at.k))) {
      const [x, y] = mid(p.at),
        f = (12.5 + Math.min(5, p.n / 130)) * d;
      c.font = `800 ${f}px Overpass, system-ui, sans-serif`;
      const w = c.measureText(p.name).width,
        r = (4 + 0.23 * Math.sqrt(p.n)) * d;
      for (const [a, b] of [[x + r, y], [x - r - w, y], [x - w / 2, y - r - f * 0.6], [x - w / 2, y + r + f * 0.7]]) { // prettier-ignore
        const box = [a - 2, b - f * 0.6, a + w + 2, b + f * 0.6];
        if (box[0] < 0 || box[2] > W || box[1] < 0 || box[3] > W) continue;
        if (used.some(u => box[0] < u[2] && box[2] > u[0] && box[1] < u[3] && box[3] > u[1])) continue;
        used.push(box);
        c.lineWidth = 3.4 * d;
        c.strokeStyle = '#fffdf2';
        c.strokeText(p.name, a, b);
        c.fillStyle = '#13242e';
        c.fillText(p.name, a, b);
        break;
      }
    }
  }
  if (mark >= 0 && c === cx) {
    const x = X((mark % n) + 0.5),
      y = Y(((mark / n) | 0) + 0.5);
    for (const [w, col] of [[6, '#fff'], [3, '#d6127e']]) { // prettier-ignore
      c.beginPath();
      c.arc(x, y, 9 * d, 0, 7);
      c.lineWidth = w * d;
      c.strokeStyle = col;
      c.stroke();
    }
  }
}
function zoom(k, u = 0.5, v = 0.5) {
  k = Math.max(1, Math.min(g ? 6 * Math.max(1, g.n / 250) : 6, k));
  eye.x += u / eye.k - u / k;
  eye.y += v / eye.k - v / k;
  eye.k = k;
  hold();
}
function hold() {
  eye.x = Math.max(0, Math.min(1 - 1 / eye.k, eye.x));
  eye.y = Math.max(0, Math.min(1 - 1 / eye.k, eye.y));
  cv.style.touchAction = eye.k > 1.01 ? 'none' : 'pan-y pinch-zoom';
  draw();
}
$('in').onclick = () => zoom(eye.k * 1.6);
$('out').onclick = () => zoom(eye.k / 1.6);
{
  const at = new Map();
  let moved = 0;
  const where = e => {
    const b = cv.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height];
  };
  cv.addEventListener('pointerdown', e => {
    if (!at.size) moved = 0;
    at.set(e.pointerId, where(e));
    if (eye.k > 1.01) cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    const o = at.get(e.pointerId);
    if (!o) return;
    const p = where(e);
    if (at.size === 2) {
      const q = [...at].find(([k]) => k !== e.pointerId)[1],
        was = Math.hypot(o[0] - q[0], o[1] - q[1]),
        now = Math.hypot(p[0] - q[0], p[1] - q[1]);
      moved = 1;
      if (was > 0.01) zoom((eye.k * now) / was, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    } else {
      moved += Math.hypot(p[0] - o[0], p[1] - o[1]);
      if (eye.k > 1.01 && moved > 0.012) {
        eye.x -= (p[0] - o[0]) / eye.k;
        eye.y -= (p[1] - o[1]) / eye.k;
        hold();
      }
    }
    at.set(e.pointerId, p);
  });
  cv.addEventListener('pointerup', e => {
    if (at.delete(e.pointerId) && !at.size && moved < 0.012) ask(...where(e));
  });
  cv.addEventListener('pointercancel', e => at.delete(e.pointerId));
  cv.addEventListener('wheel', e => {
    if (!e.ctrlKey && eye.k <= 1.01 && e.deltaY > 0) return; // the page scrolls on
    e.preventDefault();
    zoom(eye.k * Math.exp(-e.deltaY * 0.002), ...where(e));
  }, { passive: false }); // prettier-ignore
}

// ------------------------------------------------------------------ why
const CALLED = { sea: 'The sea', lake: 'A lake', snow: 'Snow that never melts', rock: 'Bare rock', heath: 'Heath above the trees', pine: 'Pine forest', leaf: 'Forest', grass: 'Grass with single trees', steppe: 'Dry steppe', sand: 'Sand desert', stone: 'Stony desert', marsh: 'Marsh', salt: 'A salt flat' }, // prettier-ignore
  BECAUSE = { iron: 'the iron in the hill', salt: 'the salt', hill: 'the high ground', mouth: 'the river mouth', ford: 'the ford', river: 'the river', coast: 'the coast', lake: 'the lake', wood: 'the wood', field: 'the good soil', inn: 'the road' }; // prettier-ignore
function ask(u, v) {
  if (!g?.cover) return;
  const x = Math.min(g.n - 1, Math.floor((eye.x + u / eye.k) * g.n)),
    y = Math.min(g.n - 1, Math.floor((eye.y + v / eye.k) * g.n));
  mark = y * g.n + x;
  // a finger is wide: a town under it is what is meant
  const near = lived?.list.filter(p => !p.small).map(p => [Math.hypot((p.at % g.n) - x, ((p.at / g.n) | 0) - y), p]).sort((a, b) => a[0] - b[0])[0]; // prettier-ignore
  if (near && near[0] < (7 * g.n) / 250 / eye.k) mark = near[1].at;
  draw();
  why();
  // on a phone the map stays at the top while the page goes by under it: bring the answer back into sight
  const top = $('why').getBoundingClientRect().top,
    from = innerWidth < 980 ? $('top').getBoundingClientRect().bottom : 0;
  if (top < from) scrollBy({ top: top - from - 8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
const area = l => { const a = l.all.reduce((s, c) => s + (g.pool[c] === 1 || g.pool[c] === 3 ? 1 : 0), 0) * (g.size / 1000) ** 2; return `${a < 10 ? a.toFixed(1) : Math.round(a).toLocaleString('en-GB')} km²`; }; // prettier-ignore
const km_ = squares => `${((squares * g.size) / 1000).toFixed(1)} km`; // a way so many squares long
const tens = v => (Math.round(v / 10) * 10).toLocaleString('en-GB');
function why() {
  const out = [],
    add = (t, x) => out.push(Object.assign(document.createElement(t), { textContent: x }));
  if (mark < 0 || !g?.cover) {
    add('h3', 'Why is it like that here?');
    add('p', 'Tap anywhere on the map.');
    $('why').replaceChildren(...out);
    return;
  }
  const i = mark,
    kind = KIND[g.cover[i]],
    up = Math.max(0, g.h[i] - g.sea),
    pond = g.lakes[g.pool_[i] - 1],
    mm = g.mm[i],
    dry = g.dry[i],
    town = lived?.list.find(p => p.at === i && !p.small),
    [rain, sun] = [`${tens(mm)} mm of rain a year`, `the warmth could dry out ${tens(dry)} mm`],
    r = g.river(i);
  if (town) {
    add('h3', `${town.name}, ${town.n} people`);
    add('p', `Founded in year ${town.since}${BECAUSE[town.why] ? `, for ${BECAUSE[town.why]}` : ''}. Nobody chose the spot for them.`);
    const [b, ...others] = lived.boats?.of(town.id) ?? [];
    if (b) {
      const way = onFoot(lived.years.land, b.from, b.to),
        names = [b, ...others].slice(0, 3).map(q => q.name);
      add('p', `Its boats trade with ${names.length < 2 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`}. To ${b.name} it is ${km_(b.water)} over the water${way === null ? ', and there is no short way round on foot' : way > b.water * 1.2 ? `, or ${km_(way)} round the shore` : ''}.`);
    }
  } else add('h3', kind === 'sea' ? 'The sea' : `${CALLED[kind]}, ${tens(up)} m up`);
  const led = g.over[i] < 5 && g.by[i] > 0.02,
    // the highest ground the wind has come over in the last stretch: 9 km on the smallest land, more on a wider one
    a = (g.dials.wind * Math.PI) / 180;
  let ridge = 0;
  for (let k = 2; k < 90 * Math.min(2, Math.sqrt((g.n * g.size) / 25000)); k++) {
    const x = Math.round((i % g.n) + Math.sin(a) * k),
      y = Math.round(((i / g.n) | 0) - Math.cos(a) * k);
    if (x < 0 || y < 0 || x >= g.n || y >= g.n) break;
    ridge = Math.max(ridge, g.h[y * g.n + x] - g.sea);
  }
  const behind = ridge > up + 250 && ridge > 400 ? ` The wind has just crossed ground ${tens(ridge)} m high and lost its rain there.` : '',
    faces = !behind && mm > 1300 && up > 150 ? ' The wind has to climb here, and lets its rain fall.' : '';
  add('p', {
    sea: `${tens(g.sea - g.h[i])} m deep. ${g.sea > 2 ? `It rose ${Math.round(g.sea)} m when the last ice melted, and filled the lowest valleys.` : 'This side of the land lies lowest.'}`,
    lake: !pond ? '' : pond.runs
      ? `Water fills a hollow${g.ice[i] > 30 ? ' that ice dug out' : g.late[i] < -2e-4 ? ' where the ground has been sinking' : ''} until it runs over the lowest edge, ${tens(pond.high - g.sea)} m up. It covers ${area(pond)} and is ${tens(g.flat[i] - g.h[i])} m deep here.`
      : `A salt lake of ${area(pond)}. Rivers run in and none runs out: it spreads until the sun takes as much as comes in, and never reaches its lowest edge.`,
    salt: 'Water ran in here and found no way out. The sun took it, and left its salt.',
    snow: `The mean of a year is ${g.cold[i].toFixed(0)} °C, and ${rain} fall. It never all melts.`,
    rock: 'Too steep for soil to stay.',
    heath: `The mean of a year is ${g.cold[i].toFixed(0)} °C. No tree gets through that.`,
    marsh: `Flat ground, ${g.over[i].toFixed(1)} m above the stream, with ${rain}. The water has nowhere to go.`,
  }[kind] ?? `${rain[0].toUpperCase()}${rain.slice(1)}, and ${sun}.${behind}${faces}${led && mm < dry * 0.65 ? ' The river close by waters it from below.' : ''}`); // prettier-ignore
  if (r.q > 0.02 && kind !== 'sea' && kind !== 'lake') add('p', `Water runs through here, about ${r.wide < 1.5 ? 'a metre' : `${Math.round(r.wide)} m`} wide when full. To get over it: ${r.cross}.`);
  $('why').replaceChildren(...out);
}
// ------------------------------------------------------------------ what came of it
function tell() {
  const s = g.shares(),
    rows = [
      ['Forest', s.leaf + s.pine, TINT.leaf],
      ['Grass', s.grass, TINT.grass],
      ['Steppe', s.steppe, TINT.steppe],
      ['Desert', s.sand + s.stone + s.salt, TINT.sand],
      ['Marsh', s.marsh, TINT.marsh],
      ['Too cold, bare', s.heath + s.snow + s.rock, TINT.rock],
    ];
  $('shares').replaceChildren(
    ...rows.map(([name, v, col]) => {
      const d = document.createElement('div'),
        w = document.createElement('span'),
        i = document.createElement('i'),
        b = document.createElement('b');
      i.style.width = `${v * 100}%`;
      i.style.background = col;
      w.append(i);
      b.textContent = v > 0 && v < 0.005 ? '<1%' : `${Math.round(v * 100)}%`;
      d.append(name, w, b);
      return d;
    }),
  );
  const wet = g.lakes.map(l => [l.all.filter(c => g.pool[c] === 1 || g.pool[c] === 3).length, l]).filter(l => l[0] * (g.size / 1000) ** 2 >= 0.5).sort((a, b) => b[0] - a[0]), // prettier-ignore
    salt = wet.filter(l => !l[1].runs).length,
    most = g.q.reduce((a, b) => Math.max(a, b)),
    wide = Math.round(3.4 * Math.sqrt(9 * most));
  $('water').textContent = `${wet.length ? `${wet.length} ${wet.length === 1 ? 'lake' : 'lakes'} of half a square kilometre or more${salt ? `, ${salt} of them salt and without a way out` : ''}. The largest covers ${area(wet[0][1])}.` : 'No large lake.'} The greatest river is about ${wide} m wide when full. On foot it takes some ${Math.round(set.km / 7.5)} hours to cross this land.`;
  const l = lived?.list ?? [],
    all = l.reduce((a, p) => a + p.n, 0),
    towns = l.filter(p => !p.small);
  $('folk').textContent = !peopled() ? 'Shares of the dry land. Its squares are too large to say where people could live.'
    : !set.people ? 'Shares of the dry land. Nobody lives here yet.'
    : !lived ? 'Shares of the dry land.'
    : !all ? 'Shares of the dry land. People came, and nobody could stay.'
    : `Shares of the dry land. After ${lived.y} years ${all.toLocaleString('en-GB')} people live here, in ${towns.length} ${towns.length === 1 ? 'place' : 'places'} and ${l.length - towns.length} farms and huts.${towns[0] ? ` The largest is ${towns[0].name}, with ${towns[0].n}.` : ''}${lived.boats?.landings.length ? ` ${lived.boats.landings.length} landings have boats, and ${Math.round(lived.boats.share * 100)}% of the trade goes over water.` : ''}`; // prettier-ignore
}

// ------------------------------------------------------------------ the controls
const WORD = {
  rain: v => (v < 0.12 ? 'hardly any' : v < 0.35 ? 'little' : v < 0.65 ? 'some' : v < 0.85 ? 'much' : 'very much'),
  warm: v => `${v} °C`,
  high: v => (v < 0.05 ? 'none' : v < 0.45 ? 'low' : v < 0.85 ? 'middling' : v < 1.1 ? 'high' : 'very high'),
  sea: v => `${Math.round(v * 100)}%`,
  lively: v => (v < 0.05 ? 'at rest' : v < 0.35 ? 'a little' : v < 0.7 ? 'some' : 'much'),
  'wind-d': v => FROM[Math.round(v / 45) % 8],
};
const key = id => (id === 'wind-d' ? 'wind' : id);
function dials() {
  for (const id of RANGE) {
    $(id).value = set[key(id)];
    $(id + '-o').textContent = WORD[id](set[key(id)]);
  }
  $('seed').value = set.seed;
  $('lie').value = set.lie;
  $('km').value = set.km;
  $('people').disabled = !peopled();
  $('people').checked = set.people;
  $('from').textContent = `Wind from the ${WORD['wind-d'](set.wind)}`;
  $('arrow').setAttribute('transform', `rotate(${set.wind} 12 12)`);
  for (const b of $('presets').children) {
    const want = { ...DIALS, ...PRESETS[b.dataset.p].dials };
    b.setAttribute('aria-pressed', Object.keys(want).every(k => want[k] === set[k]));
  }
}
function change(o) {
  set = { ...set, ...o };
  dials();
  grow();
}
for (const [k, p] of Object.entries(PRESETS)) {
  const b = document.createElement('button');
  b.textContent = p.name;
  b.dataset.p = k;
  b.onclick = () => change({ ...DIALS, ...p.dials });
  $('presets').append(b);
}
for (const id of RANGE) {
  $(id).oninput = () => ($(id + '-o').textContent = WORD[id](+$(id).value));
  $(id).onchange = () => change({ [key(id)]: +$(id).value });
}
$('km').onchange = () => ((eye.k = 1), (eye.x = eye.y = 0), change({ km: +$('km').value }));
$('lie').onchange = () => change({ lie: $('lie').value });
$('people').onchange = () => change({ people: $('people').checked });
$('seed').onchange = () => change({ seed: Math.max(1, Math.min(999999, Math.floor(+$('seed').value) || 1)) });
const dice = (a, b, s = 1) => +(a + Math.floor((Math.random() * (b - a)) / s + 0.5) * s).toFixed(2);
$('another').onclick = () => change({ seed: dice(1, 9999) });
$('any').onclick = () => change({ seed: dice(1, 9999), rain: dice(0.1, 0.96, 0.02), warm: dice(4, 26, 0.5), high: dice(0.2, 1.2, 0.05), sea: dice(0.05, 0.5, 0.01), lively: dice(0, 1, 0.05), wind: dice(0, 315, 45), lie: 'seed' }); // prettier-ignore
$('layers').onclick = e => {
  const l = e.target.dataset?.l;
  if (!l || !g?.cover) return;
  layer = l;
  for (const b of $('layers').children) b.setAttribute('aria-pressed', b.dataset.l === l);
  colour(g.n > 700 ? 2 : g.n > 300 ? 3 : 4);
  draw();
};
new ResizeObserver(draw).observe(cv);
document.fonts?.ready.then(draw);
dials();
grow();
window.grown = { get land() { return g; }, get lived() { return lived; }, get set() { return set; }, change, ask, scene: (c, W) => scene(c, W, 1, { x: 0, y: 0, k: 1 }, lived) }; // prettier-ignore

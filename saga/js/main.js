// From Fire to War, played live: nothing is recorded but its sound. This sets everything up a little at a time, plays the shots of film.js one after another, and
// has the few buttons there are. ?frames=30 hands every picture to whoever asks for it (tools/record.mjs).
import { Lens, RAYS } from 'base/lens.js';
import { TOUCH } from 'base/stage.js';
import { Island } from './island.js';
import { Birth } from './birth.js';
import { Ages } from './ages.js';
import { Town } from './town.js';
import { War } from './war.js';
import { film } from './film.js';
import { Spread } from './spread.js';

const el = (tag, o = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), o);
    e.append(...kids);
    return e;
  },
  ask = new URLSearchParams(location.search),
  taken = ask.has('frames'),
  view = document.getElementById('view'),
  { min, max } = Math,
  pause = () => new Promise(f => (taken ? f() : setTimeout(f)));
const bar = el('i'),
  start = el('button', { id: 'start', textContent: 'Play', disabled: true }),
  title = el('div', { id: 'title' }, el('h1', { textContent: 'From Fire to War' }), el('p', { textContent: 'A volcano, five million years of rain, two towns, one morning' }), start, el('div', { className: 'load' }, bar), el('small', { textContent: 'Everything in it is worked out by the machine in your hand while you watch. The end is bloody.' })), // prettier-ignore
  words = el('div', { id: 'words' }),
  count = el('div', { id: 'count' }),
  last = el('canvas', { id: 'last' }),
  dark = el('div', { id: 'dark' }),
  marks = el('div', { className: 'marks' }),
  line = el('div', { id: 'line' }, el('div', { className: 'whole' }, el('b')), marks),
  hold = el('button', { textContent: 'Pause' }),
  mute = el('button', { textContent: 'Sound off' }),
  keys = el('div', { id: 'keys' }, hold, line, mute);
document.body.append(last, dark, words, count, keys, title);

// ---- setting up
const w = { clock: 0 };
async function make() {
  const parts = [
    [0.3, () => (w.isle = new Island(5)).run()],
    [0.35, () => (w.town = new Town(view)).start(), k => k],
    [0.35, () => (w.war = new War(w.town, { touch: TOUCH })).start(), k => k],
  ];
  let done = 0,
    t0 = performance.now(),
    i = 0;
  for (const [much, go, how] of parts) {
    let n = 0;
    for (const k of go()) {
      n++;
      bar.style.width = `${100 * (done + much * (how ? how(k) : min(1, n / 84)))}%`;
      if (++i && performance.now() - t0 > 40) {
        await pause();
        t0 = performance.now();
      }
    }
    done += much;
  }
  const { stage } = w.town;
  w.ages = new Ages(new Birth(stage.renderer, w.isle));
  w.lens = new Lens(stage, { rays: taken ? (ask.get('rays')?.split(',').map(Number) ?? RAYS.film) : RAYS.live });
  w.lens.on(true);
  w.size = () => {
    stage.fit();
    return { w: stage.size.w, h: stage.size.h };
  };
  w.film = film(w.ages, new Spread(w.ages.birth));
  for (const [name, at] of [['Fire', 0], ['Towns', first('towns')], ['War', first('war')], ['After', first('after')]]) marks.append(el('button', { textContent: name, style: `left:${(100 * at) / w.film.long}%`, onclick: () => jump(at) })); // prettier-ignore
}
const first = part => w.film.find(s => s.part === part).from;

// ---- playing
let now = null, // the shot
  t = 0, // seconds into it
  going = false,
  fades = 0, // how long the last picture still shows, and of how much
  faded = 1,
  ended = false;
function begin(s) {
  const was = now;
  now = s;
  t = 0;
  if (s.fade && was && w.film.indexOf(was) === w.film.indexOf(s) - 1) {
    last.width = view.width;
    last.height = view.height;
    last.getContext('2d').drawImage(view, 0, 0);
    fades = faded = s.fade;
  } else fades = 0;
  if ((s.part === 'war' || s.part === 'after') && w.war.used && (s.name === 'down' || !was || was.part !== s.part)) again();
  if (s.part !== 'war' && s.part !== 'after' && w.war.field) w.war.close();
  if (s.part === 'after' && was?.part !== 'after') audio?.to(s.from);
  s.begin?.(w);
  if (s.part === 'war') w.war.used = true;
  w.lens.cut();
}
// What has been fought is set up anew.
function again() {
  if (w.film.indexOf(now) > 0 && w.film[w.film.indexOf(now) - 1].part === 'war' && now.part === 'after' && w.war.goes && !w.war.after) return; // straight on
  w.war.close();
  for (const _ of w.war.start());
  w.war.used = false;
}
function jump(at) {
  const s = w.film.findLast(s => s.from <= at + 1e-6);
  if (s.part === 'after' && now?.part !== 'after') w.war.used = false; // the end is there already
  now = null;
  begin(s);
  audio?.to(s.from);
  ended = false;
  dark.style.opacity = 0;
  if (!going) play(true);
}
function step(dt) {
  w.clock += dt;
  t += dt;
  w.town.stage.U.uTime.value += dt;
  if (t >= now.seconds || now.done?.(w, t)) {
    const i = w.film.indexOf(now) + 1;
    if (i >= w.film.length) {
      ended = true;
      return;
    }
    const over = max(0, t - now.seconds);
    begin(w.film[i]);
    t = over;
  }
  now.step?.(w, t, dt);
  fades = max(0, fades - dt);
}
function draw(dt) {
  const { town, lens } = w,
    { stage } = town;
  if (!now.keys || now.part !== 'island') lens.note();
  const o = now.draw(w, t, dt);
  if (!o.bare) {
    // whoever comes down to the ground wants the houses themselves, not the picture of them from far off
    if (town.year >= 194 && now.name === 'two' && town.settled === null) town.settle();
    const cut = t <= dt + 1e-6;
    town.tend(taken ? 1e9 : cut && now.name === 'down' ? 20 : 5);
    if (cut) {
      stage.settle(0);
      lens.cut();
      stage.fresh = true;
    }
    lens.set({ focus: o.focus, stop: o.stop, fov: null, grade: o.grade });
    lens.open();
    stage.draw(0, { full: cut || taken });
    lens.develop();
  }
  const said = now.say?.find(([a, b]) => t >= a && t < b);
  if (said) {
    const [a, b, text] = said;
    if (words.textContent !== text) words.textContent = text;
    words.style.opacity = min(1, (t - a) / 0.7, (b - t) / 0.7);
  } else words.style.opacity = 0;
  if (count.textContent !== o.count) count.textContent = o.count;
  last.style.opacity = fades / faded;
  last.hidden = !fades;
  const at = now.from + t;
  dark.style.opacity = max(0, 1 - at / 1.5, 1 - (w.film.long - at) / 2.5);
  if (!taken) line.querySelector('b').style.width = `${(100 * at) / w.film.long}%`;
}
let was = 0;
function frame(ms) {
  if (!going) return;
  requestAnimationFrame(frame);
  const dt = min(0.05, max(0.001, (ms - was) / 1000));
  was = ms;
  step(dt);
  if (ended) return finish();
  draw(dt);
  audio?.keep(now.from + t);
}
function play(yes) {
  going = yes;
  hold.textContent = yes ? 'Pause' : 'Go on';
  document.body.classList.toggle('playing', yes);
  if (yes) {
    was = performance.now();
    requestAnimationFrame(frame);
    audio?.play();
    awake();
  } else audio?.pause();
}
function finish() {
  play(false);
  audio?.stop();
  start.textContent = 'Play again';
  now = null;
  title.hidden = false;
  keys.hidden = true;
}
let lock;
async function awake() {
  try {
    lock ??= await navigator.wakeLock?.request('screen');
    lock?.addEventListener('release', () => (lock = null));
  } catch {}
}
// ---- its sound: one recording as long as the film, which follows the picture
let audio = null;
class Track {
  constructor(data) {
    const raw = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    this.a = new Audio(URL.createObjectURL(new Blob([raw], { type: 'audio/mpeg' })));
  }
  play() {
    this.a.play().catch(() => {});
  }
  pause() {
    this.a.pause();
  }
  to(t) {
    this.a.currentTime = t;
  }
  stop() {
    this.a.pause();
    this.a.currentTime = 0;
  }
  keep(t) {
    if (Math.abs(this.a.currentTime - t) > 0.35 && !this.a.seeking) this.a.currentTime = t;
  }
}
const loads = taken ? null : import('../sound/film.js').then(m => (audio = new Track(m.default)), () => (mute.hidden = true)); // prettier-ignore

// ---- the buttons
keys.hidden = true;
start.onclick = () => {
  title.hidden = true;
  keys.hidden = false;
  jump(0);
};
hold.onclick = () => play(!going);
mute.onclick = () => {
  audio.a.muted = !audio.a.muted;
  mute.textContent = audio.a.muted ? 'Sound on' : 'Sound off';
};
line.querySelector('.whole').onclick = e => {
  const r = line.getBoundingClientRect();
  jump(((e.clientX - r.left) / r.width) * w.film.long);
};
let hide;
const wake = () => {
  keys.classList.add('up');
  clearTimeout(hide);
  hide = setTimeout(() => keys.classList.remove('up'), 2600);
};
addEventListener('pointermove', wake);
addEventListener('pointerdown', wake);
addEventListener('keydown', e => {
  if (e.code === 'Space' && title.hidden) (e.preventDefault(), play(!going), wake());
});
document.addEventListener('visibilitychange', () => document.hidden && going && play(false));

make().then(
  async () => {
    await loads;
    title.classList.add('ready');
    start.disabled = false;
    if (!taken) return;
    const { photo } = await import('./photo.js');
    title.remove();
    keys.remove();
    window.shoot = {
      long: w.film.long,
      shots: w.film.map(({ name, from, seconds, part }) => ({ name, from, seconds, part })),
      begin(name) {
        w.war.used = false;
        now = null;
        ended = false;
        begin(w.film.find(s => s.name === name));
      },
      // goes on by dt; says which shot that is, and whether the film is over. still: nothing is drawn
      next(dt, still) {
        step(dt);
        if (ended) return null;
        if (!still) draw(dt);
        else if (now.part === 'war' || now.part === 'after') now.draw(w, t, dt);
        return [now.name, t];
      },
      photo: () => photo(view, last, dark, words, count),
      w,
    };
  },
  e => {
    title.querySelector('small').textContent = 'This could not be set up here: it needs a browser with WebGL 2.';
    console.error(e);
  },
);
window.addEventListener('contextmenu', e => e.preventDefault());

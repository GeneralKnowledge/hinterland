// The page: the picture, the news and the people's book. All that is read here is asked of the simulation and of the record; the page keeps nothing of its own
// but the packed world, in the browser, so that somebody can come back to the same people.
import { Book } from '../record/book.js';
import { upgrade, check } from '../record/form.js';
import { pack, unpack } from '../record/keep.js';
import { Lives, YEAR } from './days.js';
import { Teller, date, ago, plural } from './tell.js';
import { View } from './view.js';

const $ = id => document.getElementById(id),
  KEY = 'hinterland sixty',
  still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let L = null,
  T = null,
  playing = false,
  page = { is: 'news' },
  back = [];

// ---- making the page out of sentences. Text is always text.
const el = (tag, more = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), more);
  e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== ''));
  return e;
};
const say = l => l.map(x => (typeof x === 'string' ? x : x.id[0] === 'p' ? el('button', { className: 'who', onclick: ev => (ev.stopPropagation(), go({ is: 'person', id: x.id })) }, x.text) : x.text)); // prettier-ignore
const row = (e, note = true) =>
  el('li', {}, note && el('time', {}, date(e.day)), el('div', {}, ...say(T.event(e))), more(e));
const more = e => (e.more?.because || e.why.length || L.b.w.knows.some(k => k.of === e.id) ? el('button', { className: 'soft', style: 'min-height:32px;text-decoration:underline', onclick: () => go({ is: 'event', id: e.id }) }, 'Why, and who knows') : null); // prettier-ignore

const PAGES = {
  news() {
    const l = L.b.w.events
      .filter(e => e.day > 0 && e.w >= 2 && e.kind !== 'harvest')
      .slice(-50)
      .reverse();
    if (l.length)
      return [
        el(
          'ul',
          {},
          l.map(e => row(e)),
        ),
      ];
    // Before anything has happened: who is who, and who belongs to whom on the other side of the gate.
    const { b } = L,
      some = [L.judge(), ...L.holder('captain of the gate'), ...L.holder('guard of the gate'), ...L.rest.bakers.map(h => L.head(h))],
      kin = p => L.grown().map(q => [q, L.kin.of(p, q)]).filter(([q, k]) => k && L.home(q) !== L.home(p)).sort((x, y) => y[1].near - x[1].near).slice(0, 2); // prettier-ignore
    return [
      el(
        'p',
        {},
        `${plural(L.people().length, 'person', 'people')} from a village and one street of the town nearby. Their families, moves and dead come from 150 years that this world has lived through.`,
      ),
      el('p', {}, 'Nothing is planned for them. Press Play and see what they do.'),
      el('h3', {}, 'Some to begin with'),
      el('ul', {}, some.filter((p, i) => p && some.indexOf(p) === i).map(p => el('li', {}, ...say([T.who(p)]), `, ${L.job(p) ? T.works(p).toLowerCase().replace(T.name(L.job(p).of).toLowerCase(), T.name(L.job(p).of)) : 'a baker'}. ${T.temper(p)}.`, ...kin(p).map(([q, k]) => el('div', { className: 'soft' }, k.word[0].toUpperCase() + k.word.slice(1) + ': ', ...say([T.who(q)]), ` in ${T.name(b.place(q))}`))))), // prettier-ignore
    ];
  },
  people() {
    const part = (s, title) => [
      el('h3', {}, title),
      ...L.rest.homes.filter(h => L.b.place(h) === s && L.b.members(h).length).map(h => el('div', { style: 'margin:0 0 12px' },
        el('p', { className: 'soft', style: 'margin:0 0 4px' }, `${T.house(h)}${(L.rest.hungry[h] ?? 0) > 1 ? ', hungry' : ''}`),
        el('div', { className: 'people' }, L.b.members(h).sort((x, y) => L.age(y) - L.age(x)).map(p => el('button', { onclick: () => go({ is: 'person', id: p }) }, el('b', {}, T.name(p)), el('small', {}, `${Math.floor(L.age(p))}${L.job(p) ? ', ' + L.job(p).what : ''}`)))))),
    ]; // prettier-ignore
    return [
      ...part(L.at.village, `The village of ${T.name(L.at.village)}`),
      ...part(L.at.town, `The street in ${T.name(L.at.town)}`),
    ];
  },
  person({ id: p }) {
    const { b } = L,
      r = b.get(p),
      here = L.rest.homes.includes(L.home(p)),
      title = el('h2', {}, `${r.name}${r.line ? ' ' + r.line : ''}`);
    const life = T.life(p),
      past = el('ul', {}, life.slice(-40).reverse().map(x => el('li', {}, el('time', {}, x.day < 1 ? ago(b.day - x.day) : date(x.day)), el('div', {}, ...say(x.text)), x.e ? more(b.get(x.e)) : null))); // prettier-ignore
    if (r.dead !== null || !here) {
      return [
        title,
        el('p', { className: 'soft' }, r.dead !== null ? `Died ${ago(b.day - r.dead)}${r.born !== null ? `, ${plural(Math.floor((r.dead - r.born) / YEAR), 'year')} old` : ''}.` : `Lives in ${b.place(p) ? T.name(b.place(p)) : 'another place'}, and is not one of the sixty.`), // prettier-ignore
        el('h3', {}, 'Life'),
        past,
      ];
    }
    const h = L.home(p),
      family = T.ties(p),
      debts = T.debts(p),
      knows = L.known(p).filter(k => b.get(k.of).day > b.day - 60 && b.get(k.of).day > 0 && !['ill', 'harvest', 'born', 'appointed'].includes(b.get(k.of).kind)).slice(-12).reverse(); // prettier-ignore
    return [
      title,
      el(
        'p',
        {},
        `${plural(Math.floor(L.age(p)), 'year')} old. ${T.works(p)}. ${r.ill ? 'Ill at the moment.' : ''}`,
      ),
      L.age(p) >= 8 ? el('p', { className: 'soft' }, T.temper(p) + '.') : null,
      el(
        'p',
        { className: 'soft' },
        `At home there is food for ${plural(Math.floor(L.lasts(h)), 'day')} and ${plural(L.has(h, 'coin'), 'coin')}.`,
      ),
      r.wants.length && L.age(p) >= 14 ? [el('h3', {}, 'Wants'), el('ul', {}, r.wants.map(w => el('li', {}, ...say(T.want(p, w)), '.', w.why ? el('div', { className: 'soft' }, 'Because: ', ...say(T.event(believed(p, w.why)))) : null)))] : null, // prettier-ignore
      debts.length
        ? [
            el('h3', {}, 'Owes and is owed'),
            el(
              'ul',
              {},
              debts.map(d => el('li', {}, ...say(d.text))),
            ),
          ]
        : null,
      family.length ? [el('h3', {}, 'What they feel'), feelings(p, family)] : null,
      knows.length ? [el('h3', {}, 'Has heard or seen'), el('ul', {}, knows.map(k => el('li', {}, el('div', {}, ...say(T.event(L.believed(k)))), el('div', { className: 'soft' }, T.sure(k), k.from ? [' (', ...say([T.who(k.from)]), ')'] : '', '.'), wrong(k) ? el('div', { className: 'wrong' }, 'That is not how it was.') : null)))] : null, // prettier-ignore
      el('h3', {}, 'Step in'),
      el('p', { className: 'soft' }, 'As a stranger passing through. They will remember it.'),
      el('div', { className: 'act' }, ...[['coin', 20, 'Give 20 coins'], ['bread', 10, 'Give 10 loaves']].map(([what, n, t]) => el('button', { onclick: () => (L.give(p, what, n), keep(), show()) }, t))), // prettier-ignore
      el('h3', {}, 'Life'),
      past,
    ].flat();
  },
  event({ id }) {
    const { b } = L,
      e = b.get(id),
      led = e.why.map(x => b.get(x)),
      came = b.w.events.filter(x => x.why.includes(id)),
      know = b.w.knows
        .filter(k => k.of === id && b.is(k.who) && L.rest.homes.includes(L.home(k.who)))
        .sort((x, y) => y.sure - x.sure || x.day - y.day),
      reasons = T.because(e),
      can = L.people().filter(p => L.age(p) >= 14 && !b.knows(p, id));
    return [
      el('p', { className: 'soft' }, date(e.day)),
      el('p', { style: 'font:700 23px/1.25 Alegreya,serif' }, ...say(T.event(e))),
      reasons.length ? [el('h3', {}, 'What they weighed'), el('p', {}, reasons.join(' '))] : null,
      led.length
        ? [
            el('h3', {}, 'What led to it'),
            el(
              'ul',
              {},
              led.map(x => row(x)),
            ),
          ]
        : null,
      came.length
        ? [
            el('h3', {}, 'What came of it'),
            el(
              'ul',
              {},
              came.slice(0, 20).map(x => row(x)),
            ),
          ]
        : null,
      know.length ? [el('h3', {}, know.length > 40 ? 'Nearly everybody knows' : `${plural(know.length, 'person knows', 'people know')} of it`), know.length > 40 ? null : el('ul', {}, know.slice(0, 40).map(k => el('li', {}, ...say([T.who(k.who)]), ': ', T.sure(k).toLowerCase(), k.from ? [' (', ...say([T.who(k.from)]), ')'] : '', '.', wrong(k) ? el('div', { className: 'wrong' }, b.get(k.of).by && !L.believed(k).by ? 'Does not know who it was.' : ['Thinks it was ', ...say([T.who(L.believed(k).by)]), '.']) : null)))] : null, // prettier-ignore
      e.day > 0 && can.length && e.w < 3 ? [el('h3', {}, 'Tell somebody'), el('p', { className: 'soft' }, 'They hear it from a stranger, and half believe it.'), el('div', { className: 'people' }, can.slice(0, 60).map(p => el('button', { onclick: () => (L.say(p, id), keep(), show()) }, el('b', {}, T.name(p)), el('small', {}, L.job(p)?.what ?? ''))))] : null, // prettier-ignore
    ].flat();
  },
};
// Those with a reason or a place in the family, one by one; the others in a line for each feeling.
function feelings(p, all) {
  const why = x => x.reason?.w > 0 && Math.abs(L.tie(p, x.q)?.v ?? 0) > 0.12,
    line = x => el('li', {}, cap(x.word), ' ', ...say([T.who(x.q)]), x.kin ? ` (${x.kin})` : '', '.', why(x) ? el('div', { className: 'soft' }, ...say(T.event(believed(p, x.reason.id)))) : null), // prettier-ignore
    own = all.filter(x => x.kin || why(x)).slice(0, 14),
    rest = new Map();
  for (const x of all) if (!x.kin && !why(x)) rest.set(x.word, [...(rest.get(x.word) ?? []), x.q]);
  return el('ul', {}, own.map(line), [...rest].map(([word, l]) => el('li', {}, cap(word), ' ', l.slice(0, 12).flatMap((q, i) => [i ? ', ' : '', ...say([T.who(q)])]), l.length > 12 ? ` and ${l.length - 12} more` : '', '.'))); // prettier-ignore
}
const cap = t => t[0].toUpperCase() + t.slice(1);
const wrong = k => k.as && L.believed(k).by !== L.b.get(k.of).by;
const believed = (p, e) => (L.b.knows(p, e) ? L.believed(L.b.knows(p, e)) : L.b.get(e));

function show(top = false) {
  if (!L) return;
  T = new Teller(L);
  const m = $('main'),
    at = m.scrollTop,
    deep = page.is === 'person' || page.is === 'event';
  m.replaceChildren(
    ...[
      deep
        ? el(
            'button',
            { className: 'back', onclick: () => ((page = back.pop() ?? { is: 'news' }), show(true)) },
            'Back',
          )
        : null,
      ...PAGES[page.is](page),
    ]
      .flat()
      .filter(Boolean),
  );
  m.scrollTop = top ? 0 : at;
  $('feed').classList.toggle('on', page.is === 'news');
  $('all').classList.toggle('on', page.is === 'people');
  $('said').hidden = deep;
  view.about(page.is === 'person' ? { by: page.id, who: [] } : page.is === 'event' ? L.b.get(page.id) : null);
  $('day').textContent = L.b.day < 1 ? 'The evening before the first day' : date(L.b.day).replace(/^d/, 'D');
}
function go(to) {
  if (to.is === 'news' || to.is === 'people') back = [];
  else {
    back.push(page);
    set(false); // whoever is reading wants the world to wait
  }
  page = to;
  show(true);
}

// ---- time
const view = new View($('c'), p => go({ is: 'person', id: p }));
let last = 0;
function day() {
  const from = L.b.w.events.length;
  L.step();
  view.walk(L.trips);
  const e = L.b.w.events
    .slice(from)
    .filter(x => x.w >= 2 && x.kind !== 'harvest')
    .at(-1);
  if (e) {
    T = new Teller(L);
    $('said').textContent = T.event(e).map(x => x.text ?? x).join(''); // prettier-ignore
    $('said').onclick = () => go({ is: 'event', id: e.id });
  }
  if (L.b.day % 24 === 0) keep();
}
function set(on) {
  playing = on;
  $('play').textContent = on ? 'Pause' : 'Play';
  $('play').classList.toggle('on', !on);
  if (!on && L) keep();
}
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  if (!L) return;
  if (view.t < 1) {
    view.t = still ? 1 : Math.min(1, view.t + dt / (playing ? 1.5 : 1.8));
    view.draw();
  } else if (playing) {
    day();
    if (page.is === 'news') show();
    else $('day').textContent = date(L.b.day).replace(/^d/, 'D');
  }
}
$('play').onclick = () => {
  if (!playing && page.is !== 'news') ((page = { is: 'news' }), (back = []), show(true));
  set(!playing);
};
$('next').onclick = () => L && (set(false), day(), show());
$('season').onclick = () => {
  if (!L) return;
  set(false);
  const to = Math.floor((L.b.day - 1) / 24) * 24 + 25;
  do day();
  while (L.b.day < to);
  show();
};
$('feed').onclick = () => go({ is: 'news' });
$('all').onclick = () => go({ is: 'people' });
document.addEventListener('visibilitychange', () => document.hidden && set(false));

// ---- worlds: the one that was kept, or a new one
let keeping = Promise.resolve();
function keep() {
  const w = L.b.w;
  keeping = keeping.then(async () => {
    try {
      localStorage.setItem(KEY, await pack(w));
    } catch {
      /* the page works without */
    }
  });
}
function open(world) {
  L = new Lives(new Book(world));

  start();
}
function start() {
  page = { is: 'news' };
  back = [];
  $('said').textContent = '';
  $('wait').hidden = true;
  $('title').textContent = `${L.b.get(L.at.village).name} and ${L.b.get(L.at.town).name}`;
  view.begin(L);
  view.t = 1;
  set(false);
  show(true);
}
function grow(seed, luck = 0) {
  set(false);
  L = null;
  $('wait').hidden = false;
  $('wait').textContent = 'Growing 150 years of history';
  const done = ({ world }) => {
      L = new Lives(new Book(world));
      L.rest.luck = luck;
      L.rest.world = seed;
      start();
    },
    slow = () => setTimeout(async () => done((await import('./grow.js')).grow(seed)), 50);
  try {
    const w = new Worker(new URL('./grow.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) =>
      data.done
        ? (w.terminate(), done(data.done))
        : ($('wait').textContent = `Growing 150 years of history: year ${data.year}`);
    w.onerror = () => (w.terminate(), slow());
    w.postMessage(seed);
  } catch {
    slow();
  }
}
$('new').onclick = () => L && (set(false), $('again').showModal());
$('stay').onclick = () => $('again').close();
$('luck').onclick = () => ($('again').close(), grow(L.rest.world ?? 1, 1 + Math.floor(Math.random() * 1e6)));
$('fresh').onclick = () => ($('again').close(), grow(1 + Math.floor(Math.random() * 9999)));
(async () => {
  try {
    const text = localStorage.getItem(KEY),
      w = text && upgrade(await unpack(text));
    if (w && w.rest.lives && !check(w, 1).length) return open(w);
  } catch {
    /* then a new one */
  }
  grow(1);
})();
requestAnimationFrame(frame);
window.sixty = () => L; // for looking into it from the browser's console

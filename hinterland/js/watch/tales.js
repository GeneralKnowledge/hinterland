// Turns a story that tools/seek-stories.mjs found into a scene. What is kept of a story is the seed of its world, whom it is about and which events it is made
// of; the words come from the world itself, on the day, out of its own record. If an event is not there any more, because the rules have changed since, the
// story is over at once and the next scene comes: nothing is ever shown that did not happen.
//   { id, seed, title, about, tells: [[day of the game, kind, by, to], ...], who: 'p32', name, carts }
// carts: what came to the two villages and left them, 'day:to one:to the other ...', in meals. What the roads bring hangs on every city and every war of that
// world; with this, only a change to the lives of the villagers themselves makes a story untrue. `seek-stories.mjs carts` writes it down.
// who and name: somebody of the two villages, whom the camera follows; the events are those of lives/. Without them it is a story of the whole land, out of
// base/ledger.js, and the camera goes to where each event was.
// [76, 'sun'] or [40, 'moon'] is that day's eclipse, looked at in the sky, where base/moon.js has it.
// Days below 0 lie before the game begins: those are told on the first day, with how long ago it was.
import { eclipses } from 'base/moon.js';
import { told } from '../told.js';
const up = t => t[0].toUpperCase() + t.slice(1),
  BODY = 50000; // what a number of the record is as a body: village.js

// The two books, each with its events, the day of one as the game counts, and what it says.
export const BOOKS = {
  lives: {
    all: g => g.village.b?.w.events ?? [],
    day: (g, e) => e.day + g.village.from - g.st.era,
    says(g, e, past) {
      const { said } = g.village,
        t = said.what(null, e);
      return t && up(past ? `${said.ago(e.day)} ${t}` : t) + '.';
    },
  },
  land: {
    all: g => g.ledger.s.deeds,
    day: (g, e) => Math.floor(e.day - g.st.era),
    says: (g, e, past) => told(e, id => g.roads.name1(id), past ? ago(g.date() - e.day) : ''),
  },
};
const ago = n => (n < 2 ? 'Yesterday' : n < 14 ? `${Math.round(n)} days ago` : n < 48 ? `${Math.round(n / 7)} weeks ago` : 'Earlier this year'); // prettier-ignore
const later = n => (n < 1 ? '' : n === 1 ? 'The next day' : n < 14 ? `${n} days later` : `${['Two', 'Three', 'Four', 'Five'][Math.round(n / 7) - 2] ?? Math.round(n / 7)} weeks later`); // prettier-ignore

// Somebody as they are now: among those who can be seen, or else the place they live at.
const camp = (g, p) => g.outcasts?.camps().find(c => c.men.includes(p)),
  body = (g, p) => {
    const n = +p.slice(1),
      ids = [BODY + n, 6e4 + n]; // 6e4: outcasts.js
    return g.crowd.list.find(o => ids.includes(o.p?.id)) ?? null;
  },
  lives = (g, p) => {
    const { b, L } = g.village,
      c = camp(g, p),
      at = c ? [c.x, c.z] : b.get(b.place(p) ?? L.at.town).at;
    return { x: at[0], z: at[1] };
  },
  // whoever sits in the seat of a city, if this is about them
  ruler = (g, e) => {
    if (!['overthrown', 'crowned'].includes(e?.kind)) return null;
    const c = g.cities.find(c => Math.hypot(c.at.x - e.x, c.at.z - e.z) < 300),
      m = c?.folk[e.what === 'commander' ? 998 : 999],
      o = m && c.where(m, g.date(), {});
    return o && !o.hid ? o : null;
  };

// Begins a little before it is at its darkest.
const SKY = {
  sun: { T: 0.427, says: 'The light is going, and there is no cloud.' },
  moon: { T: 0.765, says: 'The full moon is red.' },
};

const loads = l =>
  new Map(
    l.split(' ').map(t => {
      const [day, ...n] = t.split(':').map(Number);
      return [day, n];
    }),
  );
export const tale = ({ id, seed, title, about, who, name, tells, carts }) => {
  const book = BOOKS[who ? 'lives' : 'land'],
    shown = d => Math.max(0, d + (who ? 0 : 1)); // the land's book is written in the course of a day, so it is read the morning after
  return {
    id,
    part: 'Stories that happened',
    seed,
    title,
    about,
    own: true,
    once: true,
    set(g, w) {
      w.hour(0.02);
      if (carts) g.village.fed = loads(carts);
      g.village.who();
      return !who || g.village.b?.w.people.find(p => p.id === who)?.name === name ? {} : null;
    },
    over: (g, { it }) => it.wrong,
    beats: tells.map(([d, kind, by, to], n) => {
      const now = shown(d),
        same = tells.slice(0, n).filter(t => shown(t[0]) === now).length, // on one day the hours go forward
        sky = SKY[kind],
        alone = !same && !(shown(tells[n + 1]?.[0] ?? 1e9) === now);
      const card = later(now - (n ? shown(tells[n - 1][0]) : 0));
      if (sky)
        return {
          day: now,
          T: sky.T,
          secs: 40,
          card,
          sky: kind,
          set(g, w) {
            const o = eclipses(g.st.seed).on(d);
            w.it.wrong = !(o?.of === kind && o.full === 1);
          },
          at: who ? g => lives(g, who) : g => g.st,
          say: sky.says,
        };
      return {
        day: now,
        T: alone ? [0.14, 0.32, 0.22, 0.42][n % 4] : 0.14 + 0.12 * same,
        secs: who ? 15 : 12,
        card,
        set(g, w) {
          const e = book.all(g).find(e => e.kind === kind && (e.by ?? null) === by && (e.to ?? null) === to && book.day(g, e) === d); // prettier-ignore
          w.it.e = e;
          w.it.wrong = !e;
        },
        who: who ? g => body(g, who) : (g, { it }) => ruler(g, it.e),
        at: who ? g => lives(g, who) : (g, { it }) => it.e && { x: it.e.x, z: it.e.z },
        far: who || ['overthrown', 'crowned'].includes(kind) ? 5.5 : 34,
        high: who || ['overthrown', 'crowned'].includes(kind) ? undefined : 24,
        side: [30, -25, 60, -50][n % 4],
        say: (g, { it }) => it.e && book.says(g, it.e, d < 0),
      };
    }),
  };
};

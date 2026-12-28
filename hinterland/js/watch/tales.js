// Turns a story that tools/seek-stories.mjs found into a scene. What is kept of a story is the seed of its world, whom it is about and which events it is made
// of; the words come from the world itself, on the day, out of its own record. If an event is not there any more, because the rules have changed since, the
// story is over at once and the next scene comes: nothing is ever shown that did not happen.
//   { id, seed, title, about, who: 'p32', name, tells: [[day of the game, kind, by, to], ...] }
// Days below 0 lie before the game begins: those are told on the first day, with how long ago it was.
const up = t => t[0].toUpperCase() + t.slice(1),
  BODY = 50000; // what a number of the record is as a body: village.js
const day = (g, e) => e.day + g.village.from - g.st.era;
export const told = (g, [d, kind, by, to]) =>
  g.village.b.w.events.find(e => e.kind === kind && e.by === by && e.to === to && day(g, e) === d);

// Somebody as they are now: among those who can be seen, or else the place they live at.
const camp = (g, p) => g.outcasts?.camps().find(c => c.men.includes(p)),
  body = (g, p) => g.crowd.list.find(o => o.p?.id === BODY + +p.slice(1) || (o.p?.id === +p.slice(1) && o.p.name === g.village.b.get(p).name && camp(g, p))) ?? null, // prettier-ignore
  lives = (g, p) => {
    const { b } = g.village,
      c = camp(g, p),
      at = c ? [c.x, c.z] : b.get(b.place(p) ?? g.village.L.at.town).at;
    return { x: at[0], z: at[1] };
  };
const later = n => (n < 1 ? '' : n === 1 ? 'The next day' : n < 14 ? `${n} days later` : n < 21 ? 'Two weeks later' : n < 28 ? 'Three weeks later' : `${Math.round(n / 7)} weeks later`); // prettier-ignore

export const tale = ({ id, seed, title, about, who, name, tells }) => ({
  id,
  part: 'Stories that happened',
  seed,
  title,
  about,
  own: true,
  once: true,
  set(g, w) {
    w.hour(0.02);
    g.village.who();
    const r = g.village.b?.w.people.find(p => p.id === who);
    return r?.name === name ? { who } : null;
  },
  over: (g, { it }) => it.wrong,
  beats: tells.map(([d, ...q], n) => {
    const now = Math.max(0, d),
      same = tells.slice(0, n).filter(t => Math.max(0, t[0]) === now).length, // on one day the hours go forward
      before = Math.max(0, tells[n - 1]?.[0] ?? 0);
    return {
      day: now,
      T: 0.14 + 0.12 * same + (tells[n + 1]?.[0] > now && !same ? [0, 0.18, 0.08, 0.28][n % 4] : 0),
      secs: 15,
      card: later(now - before),
      set(g, w) {
        w.it.e = told(g, [d, ...q]);
        w.it.wrong = !w.it.e;
      },
      who: g => body(g, who),
      at: g => lives(g, who),
      far: 5.5,
      side: [30, -25, 60, -50][n % 4],
      say(g, { it }) {
        const { said } = g.village,
          t = it.e && said.what(null, it.e);
        return t && `${up(d < 0 ? `${said.ago(it.e.day)} ${t}` : t)}.`;
      },
    };
  }),
});

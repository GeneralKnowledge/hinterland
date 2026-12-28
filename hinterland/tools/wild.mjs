// How dangerous are the woods, and to whom? Days and nights go by round one walker who does nothing about anything: no fire, no blow struck.
// node hinterland/tools/wild.mjs [nights for each season and way] [still | walks | meat]
// The land is flat and all forest, with as many deer and bears in it as the game has where it is wildest; the animals are the game's own.
import '../tests/hooks.mjs';
import { pathToFileURL } from 'node:url';
const { Beasts } = await import('base/beasts.js');
const { Wild } = await import('base/wild.js');
const { hash, smooth } = await import('base/random.js');
const { nerve } = await import('../js/nerve.js').catch(() => ({ nerve: () => 0.022 }));

const DAY = 2100, // seconds in one
  SEASONS = ['spring', 'summer', 'autumn', 'winter'];

export function days(n, { season = 1, walks = false, meat = false, seed = 1, fire = 1e9 } = {}) {
  let q = (seed * 7919 + season * 104729) % 2147483647;
  const old = Math.random;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const out = {
    bites: 0,
    attacks: 0,
    wolves: 0,
    bears: 0,
    packs: 0,
    warned: 0,
    unwarned: 0,
    kills: 0,
    deer: 0,
    met: 0,
  };
  try {
    let t = 0,
      last = -1e9,
      told = -1e9;
    const stage = { mat: () => ({}), put() {}, eye: { x: 0, y: 0, z: 0 } },
      // the sun as in the game: down for a good third of the day
      dark = () => smooth(0.02, -0.12, Math.sin(((t % DAY) / DAY) * 6.2832) + 0.2),
      land = {
        h: () => 0,
        trunks: () => [],
        dark,
        season: () => season,
        home: (i, j) => (hash(i, j, 951) > 0.6 ? null : { x: (i + 0.1 + 0.8 * hash(i, j, 960)) * 420, z: (j + 0.1 + 0.8 * hash(j, i, 960)) * 420 }), // prettier-ignore
        trees: null,
        den: (i, j) =>
          hash(i, j, 975) > 0.27 || season === 3
            ? null
            : { id: `${i},${j}`, x: (i + 0.1 + 0.8 * hash(i, j, 980)) * 900, z: (j + 0.1 + 0.8 * hash(j, i, 980)) * 900, cubs: hash(i, j, 976) < 0.45 ? 1 + Math.floor(2 * hash(i, j, 977)) : 0 }, // prettier-ignore
      },
      bodies = { draw() {} },
      B = new Beasts(stage, null, land, bodies),
      W = new Wild(stage, null, land, { bodies, say: () => {} }),
      who = { x: 200 + 9000 * seed, z: 300 },
      hunt = {
        get brave() {
          return nerve(season, meat, B.pack);
        },
        fire: () => fire,
        off: () => false,
        smell: () => meat,
        bite(b) {
          out.bites++;
          if (t - last > 60) {
            out.attacks++;
            out[b.kind === 'wolf' ? 'wolves' : 'bears']++;
            out[t - told < 60 ? 'warned' : 'unwarned']++;
          }
          last = t;
        },
      };
    B.hunt = W.hunt = hunt;
    B.onRush = () => {};
    W.onBear = what => ((told = t), what === 'seen' && out.met++);
    const kill = B.kill.bind(B);
    B.kill = b => (b.kind === 'deer' && out.kills++, kill(b));
    let pack = null,
      way = 0.7;
    const seen = new Set();
    for (const dt = 0.1; t < n * DAY; t += dt) {
      const speed = walks ? 1.5 : 0;
      if (walks) {
        way += 0.02 * (Math.random() - 0.5);
        who.x += Math.sin(way) * speed * dt;
        who.z += Math.cos(way) * speed * dt;
      }
      B.update(dt, who, speed);
      W.update(dt, who, speed, []);
      if (B.closing) told = t;
      if (B.pack && B.pack !== pack) out.packs++;
      pack = B.pack;
      for (const h of B.herds.values()) if (h.near < 270) h.list.forEach(b => seen.add(b));
    }
    out.deer = seen.size;
  } finally {
    Math.random = old;
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = +(process.argv[2] ?? 6),
    only = process.argv[3];
  const rows = {};
  for (const [name, o] of Object.entries({
    still: {},
    walks: { walks: true },
    meat: { walks: true, meat: true },
  }))
    if (!only || only === name)
      SEASONS.forEach((s, season) => {
        const l = [1, 2, 3, 4].map(seed => days(n / 4, { ...o, season, seed })),
          sum = k => l.reduce((a, r) => a + r[k], 0),
          by = k => +(sum(k) / n).toFixed(2);
        rows[`${name}, ${s}`] = Object.fromEntries(['packs', 'wolves', 'bears', 'met', 'warned', 'unwarned', 'kills', 'deer'].map(k => [k, by(k)])); // prettier-ignore
      });
  console.log(
    `For each day and night, the mean of ${n}. wolves, bears: attacks by them. met: bears that stood up to look.`,
  );
  console.table(rows);
}

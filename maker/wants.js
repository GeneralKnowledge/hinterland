// Needs and people made up by chance, for trying the generator out. In a world they come from who lives there (yard.js).
import { rng } from '../base/random.js';
import { FINDS, PLACES } from './matter.js';
import { STUFF, TASKS, REACH } from './needs.js';

const of = (r, L) => L[Math.floor(r() * L.length)];
export const MUCH = { apples: [20, 90], turnips: [30, 160], grain: [30, 220], eggs: [4, 12], salt: [6, 30], hay: [120, 500], firewood: [80, 400], stones: [15, 50], water: [10, 90], milk: [5, 25], dye: [20, 80], live_fish: [20, 70], embers: [4, 4], hens: [2, 8], geese: [1, 5], rabbits: [2, 6], piglets: [1, 4], lamb: [1, 1], baby: [1, 1], fish: [8, 40], herbs: [6, 24], washing: [3, 9], skins: [2, 5], meat: [3, 9], tools: [5, 12], nets: [1, 3] }; // prettier-ignore
const some = (r, what, k = 1) => {
  const [a, b] = MUCH[what],
    v = a + (b - a) * r() * k;
  return b > 60 ? Math.round(v / 5) * 5 || 5 : Math.max(1, Math.round(v));
};
export function someNeed(seed, two = true) {
  const r = rng(seed),
    k = r();
  let q;
  if (k < 0.42) {
    const what = of(
        r,
        Object.keys(STUFF).filter(s => !STUFF[s].hung),
      ),
      s = STUFF[what];
    q = { do: 'keep', what, much: some(r, what) };
    if (s.eaten && (s.alive || r() < 0.65)) q.foe = s.eaten;
    if (q.foe && !s.alive && q.foe !== 'mice' && q.much > 60) q.much = 60;
    if (!s.wet && !s.hot && r() < 0.5) q.rain = true;
  } else if (k < 0.58) {
    const what = of(r, Object.keys(STUFF).filter(s => STUFF[s].hung)); // prettier-ignore
    q = { do: 'dry', what, much: some(r, what) };
    if (STUFF[what].eaten && r() < 0.7) q.foe = STUFF[what].eaten;
    if (what !== 'washing' && r() < 0.45) q.rain = true;
  } else if (k < 0.74) {
    q = { do: 'use', what: of(r, Object.keys(TASKS)) };
    if (r() < 0.3 && q.what !== 'climb') q.rain = true;
  } else if (k < 0.9) {
    const way = of(r, ['hand', 'back', 'two', 'push', 'push', 'drag']),
      what = of(r, { hand: ['apples', 'eggs', 'milk', 'water', 'rabbits', 'embers'].slice(0, 5), back: ['apples', 'firewood', 'hens', 'turnips', 'fish_', 'baby'].filter(s => s !== 'fish_'), two: ['water', 'lamb', 'turnips', 'stones', 'geese'], push: ['turnips', 'piglets', 'water', 'stones', 'geese', 'grain', 'hay'], drag: ['firewood', 'stones', 'hay', 'turnips'] }[way]); // prettier-ignore
    const cap = { hand: 7, back: 20, two: 45, push: 60, drag: 90 }[way],
      s = STUFF[what];
    q = { do: 'move', what, way, much: some(r, what) };
    q.much = Math.max(1, Math.min(q.much, Math.floor(cap / s.kg)));
    return q;
  } else if (k < 0.96) return { do: 'reach', what: of(r, Object.keys(REACH)) };
  else return { do: 'press', what: 'apples', much: 100 + Math.round(r() * 8) * 50 };
  // now and then one thing should do two jobs
  if (two && !STUFF[q.what]?.hot && r() < 0.3) {
    const also = of(r, [{ do: 'use', what: 'sit' }, { do: 'keep', what: 'hens', much: 3, foe: 'foxes' }, { do: 'dry', what: 'herbs', much: 8 }, { do: 'keep', what: 'firewood', much: 80 }, { do: 'use', what: 'chop' }, { do: 'dry', what: 'tools', much: 6 }]); // prettier-ignore
    if (!(also.do === q.do && also.what === q.what) && !(also.do === 'use' && q.do === 'use')) q.also = also;
  }
  return q;
}
export function someone(seed, more = {}) {
  const r = rng((seed * 7.77 + 0.31) % 1),
    ways = {},
    heap = [],
    K = Object.keys(FINDS),
    n = Math.floor(r() * 9);
  for (const k of ['box', 'drum', 'basket', 'log', 'sling', 'shed', 'hoops', 'lid', 'hat', 'dug', 'posts', 'legs', 'crossed', 'piles', 'stump', 'mast', 'wall', 'hung', 'barrow', 'cart', 'board', 'pole', 'woven', 'hide', 'net', 'clay', 'iron', 'cord', 'thatch']) ways[k] = r(); // prettier-ignore
  for (let i = 0; i < n; i++) heap.push({ what: of(r, K), id: 'h' + i });
  return {
    seed,
    place: of(r, Object.keys(PLACES)),
    means: r(),
    thrift: 0.25 + 0.7 * r(),
    ways,
    heap,
    has: { wall: r() < 0.6, bough: r() < 0.25, stump: r() < 0.35 },
    ...more,
  };
}

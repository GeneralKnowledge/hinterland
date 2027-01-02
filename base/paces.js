// How fast each kind can go, and how soon: metres a second, and metres a second more each second. From what is measured of the living (sources in base/ANIMALS.md);
// `trot` is what it keeps up for a long way. Nobody is quite like the next of their kind, but the difference is small (an eighth at the very most), so that no fox leaves the
// others behind. One in five hundred is a good deal quicker: whoever knows him calls him Reckless Joe.
export const PACES = {
  //        walk  trot  top   from (how fast it gets faster) and stop (slower)
  deer: { walk: 1.3, trot: 4.2, top: 18.5, from: 6.5, stop: 6 }, // red deer up to 72 km/h
  gazelle: { walk: 1.1, trot: 4, top: 23, from: 8, stop: 7 }, // 80 to 97 km/h
  wolf: { walk: 1.4, trot: 3.2, top: 17, from: 9, stop: 10 }, // 62 to 67 km/h, and eight to nine all night
  dog: { walk: 1.3, trot: 3.2, top: 11.5, from: 8.5, stop: 9.5 }, // a farm dog, 41 km/h; for the breeds see FASTEST
  fox: { walk: 0.9, trot: 2.7, top: 13.5, from: 9.5, stop: 10 }, // 48 to 50, some say 72 km/h
  cat: { walk: 0.8, trot: 2.4, top: 11, from: 11, stop: 11 }, // 40 km/h, not for long; the quickest 48
  bear: { walk: 1.3, trot: 2.8, top: 13, from: 6, stop: 6 }, // 48 km/h; a running walk where others trot
  boar: { walk: 1.1, trot: 2.9, top: 15, from: 7, stop: 6 }, // the kind up to 56 km/h
  boarlet: { walk: 0.7, trot: 1.9, top: 7.5, from: 7, stop: 7 },
  pig: { walk: 0.9, trot: 2.2, top: 4.7, from: 4.5, stop: 5 }, // a grown fat one, 17 km/h
  ibex: { walk: 1.0, trot: 3, top: 13, from: 7.5, stop: 8 }, // 44 to 78 km/h for wild goats, on level ground
  nanny: { walk: 1.0, trot: 3, top: 12.5, from: 7.5, stop: 8 },
  goat: { walk: 1.0, trot: 2.8, top: 9.5, from: 6.5, stop: 7 },
  sheep: { walk: 0.9, trot: 2.6, top: 8.5, from: 5.5, stop: 6 }, // wild ones 48 to 60 km/h; not in all that wool
  cow: { walk: 1.1, trot: 2.9, top: 7.6, from: 3, stop: 3.5 }, // 27 km/h
  ox: { walk: 1.0, trot: 2.7, top: 6.5, from: 2.6, stop: 3 },
  horse: { walk: 1.7, trot: 4.2, top: 13.4, from: 5.2, stop: 5.5 }, // a riding horse flat out, 48 km/h; polo ponies gain 6 m/s each second
  donkey: { walk: 1.3, trot: 3, top: 10.5, from: 4.5, stop: 5 },
  mule: { walk: 1.5, trot: 3.4, top: 12, from: 4.8, stop: 5 },
  camel: { walk: 1.4, trot: 3.5, top: 11, from: 4.5, stop: 5 }, // 40 km/h
  rabbit: { walk: 0.4, trot: 1.6, top: 12, from: 12, stop: 12 }, // up to 54 km/h, which it hardly ever does
  hare: { walk: 0.5, trot: 2.2, top: 19, from: 12, stop: 12 }, // 64 to 72 km/h
  marmot: { walk: 0.5, trot: 1.6, top: 4.3, from: 6, stop: 7 }, // 15.6 km/h
  roe: { walk: 0.9, trot: 2.6, top: 16, from: 10, stop: 11 }, // 60 km/h
  polecat: { walk: 0.5, trot: 1.6, top: 6, from: 8, stop: 8 },
  stoat: { walk: 0.5, trot: 1.6, top: 8, from: 10, stop: 10 },
  weasel: { walk: 0.4, trot: 1.3, top: 6, from: 10, stop: 10 },
  marten: { walk: 0.6, trot: 1.9, top: 9, from: 10, stop: 10 },
  wildcat: { walk: 0.8, trot: 2.4, top: 12, from: 11, stop: 11 },
  lynx: { walk: 1, trot: 2.7, top: 16, from: 10, stop: 10 }, // 60 km/h
  elk: { walk: 1.4, trot: 3.5, top: 14, from: 6, stop: 7 },
  auroch: { walk: 1.1, trot: 2.8, top: 11, from: 4, stop: 4 },
  jackal: { walk: 1, trot: 2.9, top: 14, from: 9, stop: 9 },
  badger: { walk: 0.5, trot: 1.6, top: 7, from: 5, stop: 6 }, // up to 30 km/h
  otter: { walk: 0.6, trot: 1.8, top: 7, from: 6, stop: 7 },
  ferret: { walk: 0.5, trot: 1.6, top: 6, from: 8, stop: 8 },
};
// The animals people breed have an ordinary speed above, and here the most that any of their kind has been measured at, in metres a second: as far as anybody gets by putting the
// quick to the quick, and no further. How near one comes is in its strands (strain.js). Those marked * are by eye: nobody seems to have measured them.
export const FASTEST = {
  horse: 19.5, // Winning Brew, a thoroughbred, 70.35 km/h over 402 m
  dog: 19, // trained greyhounds, 68 km/h
  wolf: 18.5, // * the quickest of a kind said to do 64 km/h
  camel: 18, // racing camels, 65 km/h in a sprint
  mule: 16, // *
  donkey: 13.4, // 48 km/h
  cat: 13.4, // 48 km/h
  cow: 11.2, // 40 km/h; the bulls of Pamplona keep up 25 through the streets
  ox: 8.5, // *
  goat: 12.5, // as wild ones, 45 km/h
  sheep: 12, // * wild ones 48 and more
  pig: 7.5, // *
  ferret: 7.5, // *
  hen: 4, // 14 km/h
  cock: 4,
  goose: 4, // *
};
// What is ordinary and what is the most, for a kind and a share of wolf: { usual, best, from }
export function range(kind, wolf = 0) {
  const k = kind === 'chick' ? 'hen' : kind,
    P = PACES[k] ?? { top: k === 'goose' ? 3.3 : 3.2, from: 20 }; // birds: so light that they are at it at once
  if (k !== 'dog' && k !== 'wolf') return { usual: P.top, best: FASTEST[k] ?? 1.2 * P.top, from: P.from };
  const mix = (a, b) => a + (b - a) * wolf;
  return { usual: mix(PACES.dog.top, PACES.wolf.top), best: mix(FASTEST.dog, FASTEST.wolf), from: mix(PACES.dog.from, PACES.wolf.from) }; // prettier-ignore
}
// seed: 0 to 1, the animal's own. Gives { walk, trot, top, from, stop, joe }
export function paceOf(kind, seed = 0.5) {
  const P = PACES[kind];
  if (!P) return null;
  // two numbers out of one, each as likely high as low, mostly near the middle
  const u = n => { const v = Math.sin((seed + 0.013) * 127.1 * n + n * 311.7) * 43758.5453; return v - Math.floor(v); }, // prettier-ignore
    bell = n => (u(n) + u(n + 7) + u(n + 13) + u(n + 19) - 2) / 2, // -1 to 1, spread 0.29
    joe = u(29) < 0.002,
    k = joe ? 1.22 : 1 + 0.125 * bell(1),
    own = { joe };
  for (const q in P) own[q] = P[q] * (q === 'from' || q === 'stop' ? 1 + 0.16 * bell(3) + (joe ? 0.2 : 0) : q === 'top' ? k : 1 + 0.08 * bell(5)); // prettier-ignore
  return own;
}
// How fast it goes a moment later, if it goes at v now and wants to go at `want`: what pushes it is worth less the faster it goes (an animal's legs give so much power and no more,
// Williams and others 2009), and nobody goes faster than they can.
export function sped(P, v, want, dt) {
  const to = Math.min(want, P.top);
  return to > v ? Math.min(to, v + P.from * Math.min(1, 1.35 * (1 - v / (P.top * 1.08))) * dt) : Math.max(to, v - P.stop * dt); // prettier-ignore
}
// The same for somebody who eases towards a speed anyway: what it has come to, `now`, from v, no sooner than legs can. b: the animal, which keeps its own pace.
export function within(b, now, dt) {
  const P = (b.pace ??= paceOf(b.kind, b.seed) ?? false),
    v = b.v;
  if (!P) return now;
  return now > v ? Math.min(now, sped(P, v, now, dt)) : Math.max(now, v - P.stop * dt);
}

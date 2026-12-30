// Lands for the tests, each made once.
import './hooks.mjs';
const { Ground, STEPS } = await import('grown/js/ground.js'),
  made = new Map(),
  make = (seed, dials = {}, size = { n: 125, size: 200 }) => {
    const k = seed + JSON.stringify([dials, size]);
    if (!made.has(k)) {
      const g = new Ground(seed, dials, size); // as wide as on the page, but in larger squares, so that the tests are quick
      for (let i = 0; i < STEPS; i++) g.grow();
      made.set(k, g.settle());
    }
    return made.get(k);
  },
  mean = (g, a, ok) => {
    let s = 0,
      n = 0;
    for (let i = 0; i < a.length; i++) if (g.h[i] > g.sea && ok(i % g.n, (i / g.n) | 0)) ((s += a[i]), n++);
    return s / n;
  },
  desert = s => s.sand + s.stone + s.salt;
export { make, mean, desert };

// What tools/flocks.mjs looks at. Each runs in the page: `stand`, `run`, `look`, `at` are its helpers.
export const VIEWS = {
  'bees-hive': async () => {
    const g = game;
    at(30, 0.25);
    const p = g.yard.places().find(q => g.bees.keeps(q.key, q.h) && q.h.plots.length) ?? g.yard.places()[0];
    stand(p.h.x, p.h.z);
    const n = g.bees.land.nests(g.st.x, g.st.z, 200).find(n => n.kind === 'skep');
    if (!n) return { none: p.key };
    const a = n.yaw + 0.5;
    stand(n.x - Math.sin(a) * 3.5, n.z - Math.cos(a) * 3.5, a + Math.PI, -0.35);
    run(8);
    return { n: g.bees.bees.length, x: n.x, z: n.z };
  },
  'bees-nest': async () => {
    const g = game;
    at(30, 0.25);
    let n = null;
    for (let i = 0; i < 40 && !n; i++) {
      const x = -1500 - 120 * (i % 8), z = 3200 + 200 * Math.floor(i / 8);
      n = g.bees.land.nests(x, z, 150).find(n => n.kind === 'comb');
    }
    if (!n) return { none: 1 };
    const a = n.yaw + 0.4;
    stand(n.x - Math.sin(a) * 3.5, n.z - Math.cos(a) * 3.5, a + Math.PI, -0.1);
    run(8);
    return { n: g.bees.bees.length, x: n.x, z: n.z };
  },
  fish: async () => {
    const g = game;
    at(30, 0.25);
    const { LAKE } = await import('./js/lands.js');
    stand(LAKE.x + 100, LAKE.z);
    const s = g.smalls.land.shoals();
    const q = s.at(-1);
    let a = look(q, LAKE);
    let d = 0;
    while (g.sample(q.x + Math.sin(a) * d, q.z + Math.cos(a) * d) < g.smalls.land.level(q.x, q.z) && d < 30) d += 0.5;
    stand(q.x + Math.sin(a) * (d + 0.5), q.z + Math.cos(a) * (d + 0.5), a, -0.3);
    run(8);
    return { s: s.length, d, shoals: g.smalls.shoals.size };
  },
};

// The walls of both cities, tried out: node hinterland/tools/walls.mjs [world]
// Somebody climbs every stair and walks along the top from gatehouse to gatehouse; the guards up there keep to it all day; nothing built against the wall is
// in the way of a street, a gate or somebody's walk; the gates shut and open; an army that gets in leaves a hole; and what it all costs to draw.
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 320, height: 200 } }),
  say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  };
p.on('pageerror', e => say(false, e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
const got = await p.evaluate(async seed => {
  const { Walker } = await import('base/walker.js'),
    { within } = await import('base/blocks.js'),
    { history } = await import('./js/wall.js'),
    { sample } = await import('./js/map.js'),
    g = game,
    all = [];
  g.afresh(seed, 10);
  g.shell.play();
  for (const c of g.cities) {
    const out = { name: c.title, climbed: 0, stuck: [], fell: [], off: [], inside: 0, blocked: [], steps: 0 },
      f = c.front('gate'),
      { x: X, y: Y, z: Z } = c.at,
      { cos, sin, hypot, atan2 } = Math;
    Object.assign(g.st, { x: f.x, y: f.y, z: f.z });
    const t0 = performance.now();
    while (!c.built || c.quarter?.ready === false) c.tend(0, true);
    while (c.rampart.tend());
    out.built = performance.now() - t0;
    const { rampart: R } = c,
      { w } = R,
      ground = { h: (x, z) => sample(x, z, 0), rock: () => 0 },
      // walks to a point the way a player would; false if it can't be reached
      go = (me, q, [x, z]) => {
        for (let i = 0; i < 1500; i++) {
          const dx = X + x - q.x,
            dz = Z + z - q.z,
            d = hypot(dx, dz);
          if (d < 0.35) return true;
          q.yaw = 0;
          me.step(1 / 30, { x: dx / d, z: dz / d }, { ground, around: r => c.around(q.x, q.z, r) });
        }
        return false;
      },
      on = (p, u, v) => {
        const s = w.line.sides[p.side];
        return [s.p[0] + s.ux * u + s.nx * v, s.p[1] + s.uz * u + s.nz * v];
      };
    out.stairs = R.stairs.size;
    for (const [i, t] of R.stairs) {
      const p = w.parts[i],
        a = on(p, t.u0 - 0.9, -3.05),
        q = { x: X + a[0], y: Y, z: Z + a[1], yaw: 0 },
        me = new Walker(q);
      const up = go(me, q, on(p, t.u1 - 1.4, -3.05)) && go(me, q, on(p, t.u1 - 1.4, -0.7));
      if (up && Math.abs(q.y - Y - p.high) < 0.4) out.climbed++;
      else
        out.stuck.push(
          `stair ${i}: ${(q.y - Y).toFixed(1)} of ${p.high} m at ${[q.x - X, q.z - Z].map(Math.round)} by ${c
            .around(q.x, q.z, 0.6)
            .filter(e => !R.around(q.x, q.z, 1).includes(e))
            .map(e => `something ${Math.round(e.R)} m wide`)}`,
        );
    }
    for (const [k, way] of R.ways.entries()) {
      const xz = ([r, a]) => [cos(a) * r, sin(a) * r],
        a = xz(way[0]),
        q = { x: X + a[0], y: Y + R.walk(...a), z: Z + a[1], yaw: 0 },
        me = new Walker(q);
      for (const [i, e] of way.entries())
        if (!go(me, q, xz(e)) || Math.abs(q.y - Y - (R.walk(...xz(e)) ?? 0)) > 0.75) {
          out.fell.push(
            `round ${k}, ${i} of ${way.length}: ${(q.y - Y).toFixed(1)} m instead of ${R.walk(...xz(e))}`,
          );
          break;
        }
    }
    // the guards up there, and everybody who goes along the wall below, through a whole day
    const o = {},
      up = c.folk.filter(m => m.round);
    out.guards = up.length;
    for (let t = 0; t < 1; t += 0.004)
      for (const m of c.folk) {
        c.where(m, Math.floor(c.now) + t, o);
        const x = o.x - X,
          z = o.z - Z,
          r = hypot(x, z);
        if (m.round && !(R.walk(x, z) > 4 && Math.abs(o.y - Y - R.walk(x, z)) < 0.01))
          out.off.push([m.i, +t.toFixed(3), Math.round(r), o.y - Y]);
        if (o.hid || r < 205) continue;
        out.steps++;
        for (const e of R.around(o.x, o.z, 0.5)) if (within(e.solids, e.d, o.x, o.y + 1, o.z)) out.inside++, out.blocked.push(`${m.job} ${m.i} ${o.act} at ${Math.round(r)}, ${atan2(z, x).toFixed(2)}`); // prettier-ignore
      }
    // the ways through the gates and the outer street
    for (let i = 0; i < 4; i++)
      for (let r = 214; r < 262; r += 0.5)
        for (const v of [-3, 0, 3]) {
          const a = (i * Math.PI) / 2,
            x = X + cos(a) * r - sin(a) * v,
            z = Z + sin(a) * r + cos(a) * v;
          if (R.around(x, z, 0.5).some(e => within(e.solids, e.d, x, Y + 1, z)))
            out.blocked.push(`gate ${i} at ${r}, ${v}`);
          if (Math.abs(sample(x, z, 0) - Y) > 0.3) out.blocked.push(`no level way at gate ${i}, ${r}`);
        }
    for (let a = 0; a < 6.283; a += 0.004)
      for (const v of [-2, 0, 2]) {
        const x = X + cos(a) * (219 + v),
          z = Z + sin(a) * (219 + v);
        if (R.around(x, z, 0.5).some(e => within(e.solids, e.d, x, Y + 1, z)))
          out.blocked.push(`street at ${a.toFixed(2)}`);
      }
    // the grille comes down for whoever has a bad name, and goes up again
    const run = n => {
      for (let i = 0; i < n; i++) g.update(1 / 30);
    };
    Object.assign(g.st, { x: X + 262, y: Y, z: Z });
    const was = c.world.s.you.city ?? 0;
    c.world.s.you.city = -0.4;
    c.world.wrong('city', -0.1);
    run(60);
    out.shut = c.gates[0].shut;
    c.world.s.you.city = 0.3;
    run(120);
    out.open = c.gates[0].shut;
    c.world.s.you.city = was;
    // stormed: a hole, and later none
    Object.assign(g.st, { x: X + 500, z: Z });
    const drawn = R.w,
      day = Math.floor(c.trade.day);
    g.ledger.note('sacked', day, X, Z, { by: 'somebody', to: c.side, w: 3 });
    R.look();
    while (R.tend());
    out.hole = R.w !== drawn && R.w.parts.filter(p => p.breach).length;
    out.known = history(c.name, g.st.seed, { since: [{ day, from: 0 }], day: day + 200 }).parts.filter(
      p => p.breach,
    ).length;
    const t1 = performance.now();
    for (const e of R.cells) e.dirty = true;
    let most = 0;
    for (let more = true; more;) {
      const t = performance.now();
      more = R.tend();
      most = Math.max(most, performance.now() - t);
    }
    out.draw = [performance.now() - t1, most];
    out.tris = [0, 1, 2].map(k => R.cells.reduce((t, e) => t + (e.meshes.filter((_, i) => Math.min(i, 2) === k).reduce((n, m) => n + (m.object.geometry.index?.count ?? m.object.geometry.attributes.position.count) / 3, 0)), 0)); // prettier-ignore
    all.push(out);
  }
  return all;
}, process.argv[2] ?? 'walls');
for (const o of got) {
  const l = a => (a.length ? `: ${[...new Set(a.map(String))].slice(0, 6).join(' | ')}` : '');
  say(
    o.climbed === o.stairs && o.stairs > 5,
    `${o.name}: ${o.climbed} of ${o.stairs} stairs can be climbed${l(o.stuck)}`,
  );
  say(!o.fell.length, `${o.name}: one can walk along the top from gate to gate${l(o.fell)}`);
  say(!o.off.length && o.guards > 6, `${o.name}: ${o.guards} guards stay up there all day${l(o.off)}`);
  say(o.inside / o.steps < 0.002 && !o.blocked.some(b => /^(gate|no|street)/.test(b)), `${o.name}: ${o.inside} of ${o.steps} steps by the wall are in something${l(o.blocked)}`); // prettier-ignore
  say(
    o.shut > 0.9 && o.open < 0.1,
    `${o.name}: the grille comes down (${o.shut.toFixed(2)}) and goes up (${o.open.toFixed(2)})`,
  );
  say(o.hole === 1 && !o.known, `${o.name}: an army leaves ${o.hole} hole, and later none`);
  console.log(`      built in ${o.built.toFixed(0)} ms; the wall again in ${o.draw[0].toFixed(0)}, at most ${o.draw[1].toFixed(0)} at once; triangles: ${o.tris.map(Math.round).join(' far, ')} small, leaves last`); // prettier-ignore
}
await b.close();
s.close?.();
process.exit();

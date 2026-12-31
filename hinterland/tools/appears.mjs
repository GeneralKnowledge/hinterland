// Does anything pop up, vanish or jump? Stands in a city, a village, at a homestead and by lone houses at several hours, and watches every body that is drawn within 30 m:
//   comes, goes     somebody is there from one moment to the next, or is not any more, in plain sight
//   jumps           somebody is further along than anybody can run
//   hands           something is in their hands, or gone from them, although they neither stood still nor bent for it
//   crowds          two who do the same thing stand in each other (nearer than 0.35 m)
//   node hinterland/tools/appears.mjs [places=city,village,homestead,camp] [hours=0.3,0.45,0.6,0.74] [secs=40] [show=12]
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).map(a => a.split(/=(.*)/s).slice(0, 2))),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 480, height: 270 } })).newPage();
p.on('pageerror', e => console.log('FAULT', e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; // prettier-ignore
});
await p.goto(s.url + 'hinterland/index.html', { timeout: 240000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
const got = await p.evaluate(
  async ([places, hours, secs]) => {
    const { Crowd } = await import('base/crowd.js'),
      { USES } = await import('base/uses.js'),
      { sites } = await import('./js/steading.js'),
      g = window.game,
      out = {};
    document.getElementById('title').hidden = true;
    g.shell.play();
    const bends = /pick-up|interact|kneel|fixing|tie|toss|scoop|draw|water|bind|load|wash|bake|hang|setsdown/,
      show = Crowd.prototype.show;
    let see = null;
    Crowd.prototype.show = function (list, dt) {
      see?.(this, list, dt);
      return show.call(this, list, dt);
    };
    const near = like => g.roads.trade.set.nodes.find(like),
      at = {
        city: () => ({ x: g.cities[0].at.x + 6, z: g.cities[0].at.z + 6 }),
        village: () => { const n = near(n => n.id.startsWith('vale:')); return { x: n.x + 9, z: n.z + 9 }; }, // prettier-ignore
        homestead: () => { const o = sites.find(o => o.id.startsWith('wood')); return { x: o.x + 4, z: o.z + 6 }; }, // prettier-ignore
        wood: () => { const n = near(n => n.id === 'wood:-1,1:2'); return { x: n.x + 8, z: n.z + 8 }; }, // prettier-ignore
      };
    for (const where of places)
      for (const h of hours) {
        const l = [],
          was = new Map();
        see = null;
        g.set({ ...at[where](), yaw: 0, pitch: 0, T: Math.floor(g.st.T) + 1 + h });
        g.shell.play();
        g.living.settle?.();
        g.weather.next = 1e9;
        const run = n => { for (let i = 0; i < n; i++) (g.st.hp = 1), g.update(1 / 30); }; // prettier-ignore
        run(90);
        await new Promise(r => setTimeout(r));
        let t = 0,
          bodies = 0;
        see = (crowd, list, dt) => {
          const { eye } = crowd.stage,
            here = new Map();
          for (const q of list) {
            const d = Math.hypot(q.x - eye.x, q.z - eye.z);
            if (d > 30) continue;
            bodies = Math.max(bodies, list.length);
            const act = q.act ?? '',
              k = crowd.known?.get(q.id),
              at = k?.seen >= crowd.tick - 1 ? k : q, // where they were drawn
              has = USES[act]?.walks
                ? act
                : (q.gear ?? -1) >= 0
                  ? 'gear ' + q.gear
                  : q.hauls
                    ? 'cart'
                    : q.bears
                      ? 'load'
                      : '';
            here.set(q.id, {
              x: at.x,
              z: at.z,
              act,
              has,
              d,
              down: q.down,
              does: q.doing ?? q.p?.job,
              v: 0,
              still: 0,
            });
          }
          const old = was.get(crowd) ?? new Map();
          if (t > 0.2)
            for (const [id, q] of here) {
              const w = old.get(id);
              if (!w) {
                if (q.d < 28 && !crowd.gone?.has(id)) l.push({ kind: 'comes', id, ...q });
                continue;
              }
              q.v = Math.hypot(q.x - w.x, q.z - w.z) / Math.max(dt, 1e-3);
              q.still = q.v < 0.25 ? w.still + dt : 0;
              q.bent = bends.test(w.act) || bends.test(q.act) ? 0 : (w.bent ?? 9) + dt;
              if (q.v > 9 && dt > 0) l.push({ kind: 'jumps', id, ...q, by: +(q.v * dt).toFixed(2) });
              if (q.has !== w.has && q.bent > 0.6)
                l.push({ kind: 'hands', id, ...q, from: w.has, was: w.act });
            }
          for (const [id, w] of old) if (!here.has(id) && w.d < 27) l.push({ kind: 'goes', id, ...w });
          if (Math.round(t * 30) % 90 === 0) {
            const q = [...here];
            q.forEach(([i, a], n) => q.slice(n + 1).forEach(([j, c]) => { if (a.act && a.act === c.act && !a.down && Math.hypot(a.x - c.x, a.z - c.z) < 0.35) l.push({ kind: 'crowds', id: i, other: j, ...a }); })); // prettier-ignore
          }
          was.set(crowd, here);
        };
        for (; t < secs; t += 1 / 30) {
          g.st.hp = 1;
          g.update(1 / 30);
          if (Math.round(t * 30) % 60 === 0) await new Promise(r => setTimeout(r));
        }
        out[`${where} ${h}`] = { bodies, l };
      }
    return out;
  },
  [(o.places ?? 'city,village,homestead,wood').split(','), (o.hours ?? '0.3,0.45,0.6,0.74').split(',').map(Number), +(o.secs ?? 40)], // prettier-ignore
);
for (const [where, { bodies, l }] of Object.entries(got)) {
  const n = {};
  for (const e of l) n[e.kind] = (n[e.kind] ?? 0) + 1;
  console.log(`${where}: up to ${bodies} bodies, ${JSON.stringify(n)}`);
  const seen = {};
  for (const e of l) {
    const k = `${e.kind}: ${e.does ?? ''} ${e.kind === 'hands' ? `${e.from || 'nothing'} -> ${e.has || 'nothing'}, doing ${e.was || 'nothing'} -> ${e.act || 'nothing'}` : (e.act ?? '')}`;
    (seen[k] ??= []).push(e.d);
  }
  for (const [k, d] of Object.entries(seen).sort((a, b) => b[1].length - a[1].length).slice(0, +(o.show ?? 12))) console.log(`    ${d.length} x ${k}, nearest ${Math.min(...d).toFixed(0)} m`); // prettier-ignore
}
await b.close();
s.close();

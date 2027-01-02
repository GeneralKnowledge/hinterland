// Works the ground out on several cores at once and lays it beside what the game works out by itself: node cores/try.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { serve, browser } from '../base/tools/browser.mjs';
const root = path.resolve(import.meta.dirname, '..'), made = path.join(import.meta.dirname, 'made.js');
// a helper knows no import map, so everything it needs is joined into one file first, as base/tools/join.mjs does for the game
execFileSync('npx', ['--yes', 'esbuild@0.25.12', path.join(import.meta.dirname, 'ground.js'), '--bundle', '--format=esm', '--charset=utf8', '--log-level=warning', ...['base', 'desert', 'ashlar', 'valley', 'weald', 'hinterland', 'lives', 'record'].map(n => `--alias:${n}=${path.join(root, n)}`), `--outfile=${made}`], { stdio: 'inherit' });
process.on('exit', () => fs.rmSync(made, { force: true }));
const s = await serve(root), b = await browser(), p = await (await b.newContext({ viewport: { width: 430, height: 785 } })).newPage();
p.on('pageerror', e => console.error('PAGE', e.message));
await p.addInitScript(() => { window.BASE_TEST = true; for (const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; });
await p.goto(s.url + 'hinterland/index.html', { timeout: 100000 }); await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 100000 });
console.log(await p.evaluate(async () => {
  const g = game, L = [], C = g.stage.clip, N = 256, M = 255, imp = n => import('hinterland/js/'+n).catch(()=>import('/hinterland/js/'+n));
  const [st, cr, sc, po, mp] = await Promise.all(['steading.js','crossings.js','schoolplots.js','beavers/pond.js','map.js'].map(imp));
  document.getElementById('title').hidden = true; g.shell.play();
  const W = []; const state = { sites: st.sites, inns: cr.inns, yards: sc.yards, now: po.now, day: mp.today.day, treads: null };
  L.push(`sites ${st.sites.length} inns ${cr.inns.length} yards ${sc.yards.length}`);
  let size = 0; try { structuredClone(state); } catch (e) { L.push('clone ' + e.message); for (const k of ['sites','inns','yards']) try { structuredClone(state[k]); } catch (e) { L.push(k + ' ' + e.message); state[k] = JSON.parse(JSON.stringify(state[k])); } }
  for (let i = 0; i < 3; i++) { const w = new Worker('/cores/made.js', { type: 'module' }); const up = await new Promise((r, j) => { w.onmessage = e => r(e.data.up); w.onerror = e => j(Error(e.message)); }); L.push('worker up ms ' + Math.round(up)); W.push(w); }
  let id = 0; const open = new Map(); for (const w of W) w.onmessage = e => { open.get(e.data.id)(e.data); open.delete(e.data.id); };
  const ask = (w, m) => new Promise(r => { m.id = ++id; open.set(m.id, r); w.postMessage(m); });
  for (const w of W) await ask(w, { state });

  const levels = (x, z) => { const J = []; for (let l = C.top - 1; l >= 0; l--) { const s = C.lv[l].s, f = C.lv[l-1]?.s, cx = Math.round(x/s), cz = Math.round(z/s), a = Math.round(x/f), b = Math.round(z/f); const skip = l && (s >= 32) === (f >= 32) ? [a-128,a+128,b-128,b+128] : null; for (let q = 0; q < 8; q++) J.push({ l, s, x0: cx-128, x1: cx+128, z0: cz-128+32*q, z1: cz-96+32*q, T: C.lv[0].T, skip }); } return J; };
  for (const [name, x, z] of [['cold, helpers first: wood', -1500, 5200], ['cold: desert', 3000, 5600], ['cold: valley', 300, 300]]) {
    const jobs = levels(x, z), a = performance.now(), res = [];
    await Promise.all(W.map(async w => { while (jobs.length) { const j = jobs.shift(); res.push([j, await ask(w, j)]); } }));
    const wall = performance.now() - a; g.stage.eye.x = x; g.stage.eye.z = z; const t = performance.now(); g.stage.settle(C.lv[0].T); const here = performance.now() - t;
    const at = []; let n = 0, soft = 0; for (const [j, r] of res) { let k = 0; const o = j.l*N*N; for (let zz = j.z0; zz < j.z1; zz++) for (let xx = j.x0; xx < j.x1; xx++, k++) { if (j.skip && 2*xx >= j.skip[0] && 2*xx < j.skip[1] && 2*zz >= j.skip[2] && 2*zz < j.skip[3]) continue; const q = o+(zz&M)*N+(xx&M), d = Math.abs(C.H[q]-r.H[k]); if (d) { n++; if (d > 0.01) at.push([Math.round(xx*j.s/100)*100, Math.round(zz*j.s/100)*100]); } else if (C.RK[2*q] !== r.R[2*k] || C.RK[2*q+1] !== r.R[2*k+1]) soft++; } }
    const by = {}; for (const q of at) by[q] = (by[q] ?? 0) + 1;
    L.push(`${name}: 3 helpers ${Math.round(wall)} ms, here ${Math.round(here)} ms; heights differ ${n}, cover only ${soft}; where: ${JSON.stringify(Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,8))}`);
  }
  return L.join('\n');
}));
await b.close(); s.close();

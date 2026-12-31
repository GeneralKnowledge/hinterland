// A gallery of everything a game makes, each weighed by itself, so that nothing grows heavy without anybody noticing:
//   node base/tools/weigh.mjs hinterland [--out folder] [--only 'part of a name'] [--all] [--part 1/3] [--save]
// It goes round the places of the automatic test (the main ones, or --all), takes every thing that is drawn, looks at its shapes (examine.js), and leaves it out
// once to see how much of the picture is its doing. What it finds is held against the game's weights.json: it ends with 1 if something is new and heavy or
// has grown by a quarter. --save writes weights.json anew, when that is meant. --part splits the places among several that run at once.
// In the folder: index.html, the gallery, heaviest first, and weights.json, the numbers. Counts are exact and the same on every machine; there are no times here.
import fs from 'fs';
import path from 'path';
import { serve, browser } from './browser.mjs';
import { root } from './games.mjs';
import { judge } from '../examine.js';
const args = process.argv.slice(2),
  opt = (n, or) => {
    const i = args.indexOf(n);
    return i < 0 ? or : args.splice(i, 2)[1];
  },
  flag = n => {
    const i = args.indexOf(n);
    return i >= 0 && !!args.splice(i, 1);
  },
  out = path.resolve(opt('--out', '/tmp/weigh')),
  only = opt('--only'),
  [part, parts] = opt('--part', '1/1').split('/').map(Number),
  all = flag('--all'),
  save = flag('--save'),
  [game] = args,
  book = path.join(root, game, 'weights.json'),
  old = fs.existsSync(book) ? JSON.parse(fs.readFileSync(book, 'utf8')) : null;
const web = await serve(root),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 422, height: 195 } });
p.on('pageerror', e => console.log('PAGE', e.message));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 128;
});
await p.goto(`${web.url}${game}/`, { timeout: 240000 });
await p.waitForFunction(
  () => window.game?.tester && document.getElementById('go')?.disabled === false,
  null,
  { timeout: 240000 },
);
const names = await p.evaluate(
  async ([all, only, part, parts]) => {
    const THREE = await import('base/vendor/three.module.min.js'),
      { Probe } = await import('base/probe.js'),
      { examine } = await import('base/examine.js'),
      g = window.game,
      t = g.tester,
      { stage } = t,
      r = stage.renderer;
    stage.hold = () => {}; // nothing but this moves it
    document.getElementById('title').hidden = true;
    t.probe = new Probe({ game: g, stage });
    const things = (window.things = new Map()),
      prints = new Map(),
      looked = new WeakMap(),
      small = new THREE.WebGLRenderTarget(240, 180),
      cam = new THREE.PerspectiveCamera(35, 4 / 3, 0.001, 1e6),
      px = new Uint8Array(240 * 180 * 4),
      paper = Object.assign(document.createElement('canvas'), { width: 240, height: 180 }),
      draw = () => t.draw(false);
    // the shape by itself: its sides in colours by which way they face, and its triangles as lines
    const picture = geo => {
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', geo.attributes.position);
      if (geo.index) q.setIndex(geo.index);
      q.computeBoundingSphere();
      const { center: c, radius: R } = q.boundingSphere;
      if (!(R > 0) || !Number.isFinite(R)) return '';
      const s = new THREE.Scene(),
        flat = new THREE.MeshNormalMaterial({
          side: THREE.DoubleSide,
          flatShading: true,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        }),
        line = new THREE.MeshBasicMaterial({ wireframe: true, color: 0, transparent: true, opacity: 0.35 });
      s.background = new THREE.Color(0.9, 0.88, 0.84);
      s.add(new THREE.Mesh(q, flat), new THREE.Mesh(q, line));
      cam.position.set(c.x + R * 1.9, c.y + R * 1.3, c.z + R * 2.6);
      cam.lookAt(c);
      cam.updateMatrixWorld();
      r.setRenderTarget(small);
      r.clear();
      r.render(s, cam);
      r.readRenderTargetPixels(small, 0, 0, 240, 180, px);
      r.setRenderTarget(null);
      flat.dispose();
      line.dispose();
      const ctx = paper.getContext('2d'),
        im = ctx.createImageData(240, 180);
      for (let y = 0; y < 180; y++) im.data.set(px.subarray((179 - y) * 960, (180 - y) * 960), y * 960);
      for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
      ctx.putImageData(im, 0, 0);
      return paper.toDataURL('image/jpeg', 0.75);
    };
    window.weighAt = async i => {
      const s = window.stops[i];
      try {
        await t.bench.fair(async () => s.set());
        for (let k = 0; k < 12; k++) {
          s.each?.(1 / 30);
          t.update(1 / 30);
          if (k % 6 === 5) {
            draw();
            await new Promise(f => setTimeout(f, 30));
          }
        }
        for (let k = 0; k < 2; k++) (draw(), await new Promise(f => setTimeout(f, 60))); // the plants have to be asked about
        // pictures of far people are taken one a frame; until then they stand there as bodies, which weighs a hundred times as much
        for (let k = 0; k < 200 && t.stage.pictures?.wait.length; k++) draw();
        const w = t.probe.weigh(draw),
          rows = [...w.things].sort((a, b) => b[1].seen + b[1].sun - a[1].seen - a[1].sun);
        for (const [name, e] of rows) {
          let q = things.get(name);
          if (!q)
            things.set(
              name,
              (q = {
                name,
                seen: 0,
                sun: 0,
                each: 0,
                copies: 0,
                calls: 0,
                at: '',
                shapes: [],
                picture: '',
                places: 0,
              }),
            );
          q.places++;
          if (e.seen + e.sun > q.seen + q.sun)
            Object.assign(q, { seen: e.seen, sun: e.sun, calls: e.calls, copies: e.copies, at: s.name });
          q.each = Math.max(q.each, e.each);
          for (const geo of e.shapes) {
            const o = geo.attributes.position,
              held = looked.get(geo);
            if (!o || (held && held === o.version) || q.shapes.length > 23 || o.count > 400000) continue;
            looked.set(geo, o.version);
            let x;
            try {
              x = examine(geo);
            } catch (err) {
              console.error(name, err);
              continue;
            }
            if (x.print)
              (prints.get(x.print) ?? prints.set(x.print, new Set()).get(x.print)).add(
                geo.attributes.position.array ?? geo.attributes.position.data?.array,
              );
            if (q.shapes.some(v => v.print === x.print)) continue;
            q.shapes.push(x);
            if (!q.picture || x.triangles > 1.2 * q.shown) {
              q.shown = x.triangles;
              q.picture = picture(geo);
            }
          }
          if (e.seen > 15000 && (!q.tried || e.seen > 1.5 * q.tried)) {
            q.tried = e.seen;
            const u = t.probe.unseen(draw, name);
            if (q.dots === undefined || e.seen / (u.dots + 1) > q.tried0)
              Object.assign(q, {
                dots: u.dots,
                of: u.of,
                thick: e.seen,
                tried0: e.seen / (u.dots + 1),
                thin: `${s.name}`,
              }); // where it is most in vain
          }
        }
        return `${w.triangles} triangles, ${w.calls} calls, ${rows.length} things`;
      } catch (e) {
        return `could not be weighed: ${e.message}`;
      } finally {
        try {
          s.end?.();
        } catch {
          /* the next place is set up anew */
        }
      }
    };
    window.kept = () => {
      for (const q of things.values())
        q.kept = Math.max(
          0,
          ...q.shapes.filter(x => x.triangles > 500).map(x => prints.get(x.print)?.size ?? 0),
        );
      return [...things.values()];
    };
    window.stops = t
      .stops()
      .filter((s, i) => all || only || t.main(s, i))
      .filter(s => !only || s.name.includes(only))
      .filter((s, i) => i % parts === part - 1);
    return window.stops.map(s => s.name);
  },
  [all, only, part, parts],
);
for (const [i, n] of names.entries()) {
  const t = Date.now();
  console.log(
    `${String(i + 1).padStart(3)} of ${names.length}  ${n.padEnd(40)} ${await p.evaluate(i => weighAt(i), i)} (${((Date.now() - t) / 1000).toFixed(0)} s)`,
  );
}
const things = await p.evaluate(() => kept());
await b.close();
web.close();
// ---------------------------------------------------------------- the numbers, and the page
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, `part-${part}.json`), JSON.stringify(things));
const merged = new Map();
for (let i = 1; i <= parts; i++) {
  const f = path.join(out, `part-${i}.json`);
  if (!fs.existsSync(f)) continue;
  for (const q of JSON.parse(fs.readFileSync(f, 'utf8'))) {
    const o = merged.get(q.name);
    if (!o) merged.set(q.name, q);
    else {
      const [big, less] = q.seen + q.sun > o.seen + o.sun ? [q, o] : [o, q];
      merged.set(q.name, {
        ...big,
        places: q.places + o.places,
        dots: big.dots ?? less.dots,
        of: big.of ?? less.of,
        thick: big.thick ?? less.thick,
        kept: Math.max(q.kept, o.kept),
        picture: big.picture || less.picture,
      });
    }
  }
}
const list = [...merged.values()].sort((a, b) => b.seen + b.sun - a.seen - a.sun);
for (const q of list) q.wrong = judge(q, old ? (old[q.name] ?? null) : undefined);
const weights = Object.fromEntries(list.filter(q => q.seen + q.sun > 1000).sort((a, b) => (a.name < b.name ? -1 : 1)).map(q => [q.name, q.seen + q.sun])); // prettier-ignore
fs.writeFileSync(path.join(out, 'weights.json'), JSON.stringify(weights, null, 1) + '\n');
if (save) fs.writeFileSync(book, JSON.stringify({ ...(only ? old : {}), ...weights }, null, 1) + '\n');
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`),
  n = v => Math.round(v).toLocaleString('en-GB');
fs.writeFileSync(
  path.join(out, 'index.html'),
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(game)}: everything it makes, weighed</title>
<style>body{font:16px/1.45 system-ui,sans-serif;margin:0 auto;max-width:1300px;padding:20px;background:#f6f3ec;color:#2b2722}h1{font-size:26px;margin:0 0 4px}.how{color:#6a6257;margin:0 0 16px}
input{font:inherit;padding:8px 10px;width:min(360px,60vw)}label{margin-left:12px;white-space:nowrap}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,165px),1fr));gap:12px;margin-top:16px}
article{background:#fff;border:1px solid #ddd5c6;border-radius:8px;overflow:hidden}article img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:#e6e1d6}article div{padding:10px 12px}
h2{font-size:15px;margin:0 0 4px;overflow-wrap:anywhere}p{margin:2px 0;font-size:14px}.wrong{color:#9c2f14;font-weight:600}.bad{border-color:#c9532f}</style>
<h1>Everything ${esc(game)} makes, weighed</h1><p class="how">${list.length} things from ${parts > 1 ? 'all parts of the round' : `${names.length} places`}, heaviest first. ${list.filter(q => q.wrong.length).length} have something that is worth a look. The colours only show which way a side faces.</p>
<input id="q" placeholder="Part of a name or place" aria-label="Search"><label><input type="checkbox" id="w" style="width:auto"> only what is worth a look</label><main>
${list.map(q => `<article class="${q.wrong.length ? 'bad' : ''}">${q.picture ? `<img loading="lazy" alt="" src="${q.picture}">` : ''}<div><h2>${esc(q.name)}</h2><p><b>${n(q.seen)}</b> triangles seen${q.sun ? `, ${n(q.sun)} for shadows` : ''}</p><p>${n(q.each)} each, ${n(q.copies)} copies, ${n(q.calls)} drawing call${q.calls === 1 ? '' : 's'}</p><p>Most at: ${esc(q.at)}</p>${q.dots === undefined ? '' : `<p>${n(q.dots)} of ${n(q.of)} dots are its doing</p>`}${q.wrong.map(w => `<p class="wrong">${esc(w)}</p>`).join('')}</div></article>`).join('\n')}
</main><script>const f=()=>{const s=q.value.toLowerCase();for(const a of document.querySelectorAll('article'))a.hidden=!(a.textContent.toLowerCase().includes(s)&&(!w.checked||a.classList.contains('bad')))};q.oninput=w.onchange=f</script></html>`,
);
console.log(`\n${list.length} things. The gallery: ${out}/index.html`);
for (const q of list.filter(q => q.wrong.length).slice(0, 40))
  console.log(`${n(q.seen + q.sun).padStart(9)}  ${q.name}: ${q.wrong.join('; ')} (${q.at})`);
const grown = list.filter(q => q.wrong.some(w => /^(has grown|new, and)/.test(w)));
if (grown.length) console.log(`\n${grown.length} heavier than weights.json allows. If that is meant: --save`);
process.exit(grown.length ? 1 : 0);

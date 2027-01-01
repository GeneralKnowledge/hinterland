// Goes into houses of every kind and out again on foot: node hinterland/tools/indoors.mjs [city] [castle] [row] [village] [farm] [lone] [mill] [crag] [many]
// Says of each whether the door opened, whether one gets in and stands on its floor, whether a shut door stops one, and whether one gets out. many: ten of each.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright'),
  root = path.resolve(import.meta.dirname, '../..'),
  only = process.argv.slice(2).filter(a => a !== 'many'),
  many = process.argv.includes('many') ? 10 : 3,
  types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const srv = http
    .createServer((q, r) => {
      const f = path.join(root, decodeURI(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
      fs.readFile(f, (e, d) => {
        r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] ?? 'text/plain' });
        r.end(d);
      });
    })
    .listen(0),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), // prettier-ignore
  p = await b.newPage({ viewport: { width: 480, height: 270 } });
let bad = 0;
p.on('pageerror', e => (bad++, console.log('PAGE', e.stack)));
await p.addInitScript(() => (window.BASE_TEST = true));
await p.goto(`http://localhost:${srv.address().port}/hinterland/index.html`, { timeout: 200000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
for (const kind of only.length
  ? only
  : ['city', 'castle', 'row', 'village', 'farm', 'lone', 'mill', 'crag']) {
  const r = await p.evaluate(
    async ([kind, many]) => {
      const g = game,
        { st } = g,
        I = g.indoors,
        run = n => {
          for (let i = 0; i < n; i++) g.update(0.1);
        },
        { shire } = await import('/weald/js/shire.js'),
        town = shire(-1, 1).places.find(o => o.id === '-1,1:2');
      g.shell.playing = false;
      if (kind === 'city') g.visit(g.cities[1].front('in tavern'));
      if (kind === 'castle') {
        const c = g.cities[1],
          p = c.site.place('seat');
        g.visit({ x: c.at.x + p.x, z: c.at.z + p.z });
      }
      if (kind === 'row') g.visit(g.cities[0].front('in tavern'));
      if (kind === 'village') g.visit({ x: town.x + 5, z: town.z + 5 });
      if (kind === 'farm') {
        const [o] = (await import('/hinterland/js/steading.js')).sites;
        g.visit({ x: o.x + 5, z: o.z + 5 });
      }
      if (kind === 'lone' || kind === 'mill') {
        const { loneNear } = await import('/hinterland/js/lone.js'),
          l = [];
        const R = kind === 'mill' ? 12 : 4;
        for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) l.push(...loneNear(town.x + a * 250, town.z + b * 250, 180)); // prettier-ignore
        const o = l.find(o => (kind === 'mill' ? ['wheel'] : ['fish', 'heal', 'hunt']).includes(o.kind));
        g.visit({ x: o.x - Math.sin(o.yaw) * 9, z: o.z - Math.cos(o.yaw) * 9 });
      }
      if (kind === 'crag') g.visit({ x: 744, z: 994 });
      run(25);
      const all = I.from
          .flatMap(f => f(st.x, st.z, 120) ?? [])
          .filter(
            h => (kind === 'castle') === h.id.endsWith(':throne') && (!['lone', 'mill', 'crag'].includes(kind) || h.id.startsWith({ mill: 'lone wheel', lone: 'lone', crag: 'lone crag' }[kind])), // prettier-ignore
          ),
        out = [];
      for (let n = 0; n < Math.min(many, all.length); n++) {
        const h = all[Math.floor(((n + 0.5) * all.length) / many) % all.length],
          { d, room } = h,
          c = Math.cos(d.yaw),
          s = Math.sin(d.yaw),
          W = (x, z) => [d.x + x * c + z * s, d.z - x * s + z * c],
          t0 = performance.now(),
          N = I.build(h),
          ms = performance.now() - t0,
          D = room.door,
          { e } = N,
          at = k => W(D.x + e.ox * k, D.z + e.oz * k),
          put = k => {
            const [x, z] = at(k);
            Object.assign(st, { x, z });
            st.y = Math.max(g.ground.h(x, z), g.body.under(x, z, d.y + 0.3, g.ground, g.walls(x, z, 3)));
            Object.assign(g.body, { vx: 0, vz: 0, vy: 0, ground: true });
          },
          go = (k, secs) => {
            const [x, z] = at(k);
            for (let i = 0; i < secs * 30; i++) {
              const a = x - st.x,
                b = z - st.z,
                l = Math.hypot(a, b);
              if (l < 0.15) break;
              // forwards is -z of whoever walks
              st.yaw = Math.atan2(-a, -b);
              g.walk(1 / 30, { x: 0, z: -Math.min(1, l * 2), jog: false });
              I.update(1 / 30, st, { day: 1 });
            }
            return Math.hypot(x - st.x, z - st.z);
          },
          say = [];
        put(1.5);
        go(-0.9, 1.5);
        if (I.within(st.x, st.z)) say.push('walked through a shut door');
        I.drop();
        go(-0.9, 1.5);
        if (Math.hypot(st.x - at(-0.9)[0], st.z - at(-0.9)[1]) < 0.6)
          say.push('walked into a house nobody opened');
        put(1.5);
        I.update(0.5, st, { day: 1 });
        const hand = I.hands(st)[0];
        if (!hand) say.push('no button');
        else hand.act();
        if (I.now?.h.id !== h.id) say.push('opened another door');
        for (let i = 0; i < 10; i++) I.update(0.1, st, { day: 1 });
        let far = go(-0.75, 4);
        if (far > 0.35) say.push(`did not get in, ${far.toFixed(2)} m short`);
        if (Math.abs(st.y - d.y) > 0.12) say.push(`stands ${(st.y - d.y).toFixed(2)} m off the floor`);
        far = go(1.4, 4);
        if (far > 0.5) say.push(`did not get out, ${far.toFixed(2)} m short`);
        I.turn(0);
        for (let i = 0; i < 10; i++) I.update(0.1, st, { day: 1 });
        if (I.swapped.size) say.push('the hole stays when the door is shut');
        out.push([h.id, `${h.who.trade}, ${h.who.heads} heads`, `${ms.toFixed(0)} ms`, `${I.now ? I.now.on[0].object.geometry.attributes.position.count / 3 : 0} triangles`, say.join('; ') || 'ok']); // prettier-ignore
        I.drop();
      }
      return out;
    },
    [kind, many],
  );
  for (const l of r) {
    if (l.at(-1) !== 'ok') bad++;
    console.log(kind, l.join(' | '));
  }
}
await b.close();
srv.close();
console.log(bad ? `${bad} faults` : 'Every door leads in and out.');
process.exit(bad ? 1 : 0);

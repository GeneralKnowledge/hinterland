// How do hunts end that somebody only watches? node hinterland/tools/hunts.mjs [seeds: 1,2,3 or 1-12] [run | net | cliff]   LOOK=folder keeps pictures.
// Each is played from the first step to the end, with the traveller kept beside the hunter, as whoever watches has it.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const { LOOK } = process.env,
  kind = process.argv[3] ?? 'run',
  [a, z] = (process.argv[2] ?? '1-8').split('-').map(Number),
  seeds = z
    ? Array.from({ length: z - a + 1 }, (_, i) => a + i)
    : (process.argv[2] ?? '1').split(',').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 900, height: 560 } })).newPage();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
p.on('pageerror', e => {
  console.log('FAULT', e.stack);
  process.exitCode = 1;
});
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.goto(`${s.url}/hinterland/`);
await p.waitForFunction(() => window.game?.hunts && !document.getElementById('go').disabled, null, { timeout: 120000 }); // prettier-ignore
await p.evaluate(() => {
  game.shell.playing = true;
  document.getElementById('title').hidden = true;
  game.shell.hands.want = () => ({ x: 0, z: 0 });
});
let got = 0;
for (const seed of seeds) {
  await p.evaluate(
    ([seed, kind]) => {
      let n = seed * 7919;
      Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
      game.hunts.start({ seed, kind });
      window.said = [];
    },
    [seed, kind],
  );
  let r,
    last = '';
  do {
    r = await p.evaluate(() => {
      const { hunts, st } = game,
        h = hunts.on,
        was = h.phase;
      for (let i = 0; i < 150 && !h.done && h.phase === was; i++) {
        const m = h.hunter;
        Object.assign(st, { x: m.x + Math.sin(m.yaw + 0.5) * 4.5, z: m.z + Math.cos(m.yaw + 0.5) * 4.5, yaw: m.yaw + 0.25, pitch: -0.1, first: 1 }); // prettier-ignore
        game.update(1 / 15);
        if (said.at(-1)?.[1] !== h.says) said.push([Math.round(h.secs), h.says]);
      }
      if (h.phase === 'struck' && was === 'struck')
        for (let i = 0; i < 40 && !h.done; i++) game.update(1 / 15);
      return { phase: h.phase, done: h.done, got: h.got, secs: Math.round(h.secs), m: Math.round(h.ran ?? 0), tired: +h.tired.toFixed(2), role: h.deer.role, name: h.name, d: Math.round(Math.hypot(h.deer.x - h.hunter.x, h.deer.z - h.hunter.z)) }; // prettier-ignore
    });
    if (LOOK && (r.phase !== last || r.secs % 40 < 10)) {
      await p.evaluate(() => {
        game.draw(true);
        game.draw(true);
      });
      await p.screenshot({ path: path.join(LOOK, `${kind}-${seed}-${String(r.secs).padStart(3, '0')}-${r.phase}.jpg`), type: 'jpeg', quality: 85 }); // prettier-ignore
    }
    // and from the other side: what they are waiting by, or what they have
    if (LOOK && r.phase !== last) {
      await p.evaluate(() => {
        const h = game.hunts.on,
          o = h.phase === 'struck' || h.phase === 'spent' ? h.deer : (h.net ?? h.deer),
          a = (o.yaw ?? 0) + 2.6;
        Object.assign(game.st, { x: o.x + Math.sin(a) * 7, z: o.z + Math.cos(a) * 7, yaw: a, pitch: -0.12 });
        for (let i = 0; i < 12; i++) game.update(1 / 60);
        game.draw(true);
        game.draw(true);
      });
      await p.screenshot({ path: path.join(LOOK, `${kind}-${seed}-${String(r.secs).padStart(3, '0')}-${r.phase}-there.jpg`), type: 'jpeg', quality: 85 }); // prettier-ignore
    }
    last = r.phase;
  } while (!r.done);
  got += r.got;
  console.log(seed, JSON.stringify(r));
  if (LOOK) console.log((await p.evaluate(() => said)).map(l => `   ${l[0]} s: ${l[1]}`).join('\n'));
}
console.log(`${got} of ${seeds.length} had it`);
await b.close();
s.close();

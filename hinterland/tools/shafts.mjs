// What arrows and spears that stay where they hit cost: node hinterland/tools/shafts.mjs [folder of the game] [seconds] [picture.jpg]   DARTS=1: throwing spears as well
// Fifty against fifty with twenty-five archers behind each, always with the same luck. Gives the time a step takes while they shoot and afterwards, and how
// much is handed to the graphics card. For before and after: git worktree add ../before <commit>, and give that folder.
import fs from 'node:fs';
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const [root = path.resolve(import.meta.dirname, '../..'), secs = 40, shot] = process.argv.slice(2),
  s = await serve(path.resolve(root)),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.on('pageerror', e => {
  console.log('FAULT', e.message);
  process.exitCode = 1;
});
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
const r = await p.evaluate(
  async ([secs, darts]) => {
    const g = game,
      { arena, stage } = g;
    let seed = 1;
    Math.random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    g.shell.playing = true;
    g.weather.next = 1e9;
    for (const S of arena.lines.sides)
      Object.assign(S, {
        n: 50,
        bows: 25,
        comes: darts ? 'runs' : 'walks',
        shields: 'half',
        darts: darts ? 'all' : 'none',
      });
    arena.start('lines');
    const out = [],
      info = stage.renderer.info;
    info.autoReset = false;
    let ms = [];
    for (let i = 0; i < secs * 30; i++) {
      const t = performance.now();
      g.update(1 / 30);
      ms.push(performance.now() - t);
      if (i % 150 !== 149) continue;
      info.reset();
      const d = performance.now();
      for (let k = 0; k < 3; k++) stage.draw(0);
      const drawn = (performance.now() - d) / 3,
        V = arena.battle.volleys,
        K = arena.stage.stuck ?? stage.stuck;
      ms.sort((a, b) => a - b);
      out.push({
        at: Math.round((i + 1) / 30),
        step: +(ms.reduce((a, b) => a + b) / ms.length).toFixed(2),
        worst: +ms[Math.floor(ms.length * 0.95)].toFixed(2),
        draw: +drawn.toFixed(1),
        calls: Math.round(info.render.calls / 3),
        triangles: Math.round(info.render.triangles / 3),
        shot: V.shot.join('+'),
        ground: V.fell.length,
        ...(K && { stuck: K.list.length, seen: K.seen }),
        stand: arena.battle.count(0) + arena.battle.count(1),
      });
      ms = [];
    }
    return out;
  },
  [+secs, !!process.env.DARTS],
);
console.table(r);
if (shot) {
  const url = await p.evaluate(
    () => (game.draw(true), document.getElementById('view').toDataURL('image/jpeg', 0.9)),
  );
  fs.writeFileSync(shot, Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
s.close?.();
process.exit();

// Does the right song play where it should, and nothing where it should not? node hinterland/tools/music.mjs
// Plays the game with six made-up songs of 40 seconds in place of those in music/. Needs ffmpeg. Three minutes without a graphics card.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { serve, browser } from '../../base/tools/browser.mjs';
import { run } from './songs.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'songs-')),
  raw = path.join(dir, 'raw'),
  made = path.join(dir, 'made');
fs.mkdirSync(raw);
fs.mkdirSync(made);
['woods-1', 'woods-2', 'village-1', 'river-1', 'city-1', 'road-1'].forEach((n, i) =>
  spawnSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    `sine=${220 + 55 * i}:d=40`,
    path.join(raw, n + '.wav'),
  ]),
);
await run(made, [raw]);
const s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
let bad = 0;
const say = (ok, what) => {
  if (!ok) bad++;
  console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
};
async function game() {
  const p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
  p.asked = [];
  p.on('pageerror', e => say(false, e.stack.slice(0, 400)));
  p.on('console', m => m.type() === 'warning' && /music|song/.test(m.text()) && say(false, m.text()));
  await p.route('**/hinterland/music/*', r => {
    const f = path.basename(new URL(r.request().url()).pathname);
    if (f.endsWith('.mp3')) p.asked.push(f);
    return r.fulfill({ path: path.join(made, f), contentType: f.endsWith('.js') ? 'text/javascript' : 'audio/mpeg' }); // prettier-ignore
  });
  await p.addInitScript(() => {
    window.BASE_TEST = true;
    window.BASE_DETAIL = 64;
  });
  await p.goto(s.url + 'hinterland/index.html');
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
  await p.click('#go', { timeout: 240000 });
  await p.evaluate(() => {
    game.music.often = 'most';
    // The music alone, by the clock on the wall. `quick`: whether somebody has been here for long enough, and waited.
    window.hears = async (seconds, quick) => {
      const { music } = game;
      for (let t = 0; t < seconds; t += 0.1) {
        if (quick) {
          music.away = 99;
          music.wait = Math.min(music.wait, 0.5);
        }
        game.tunes(0.13, false, null);
        await new Promise(r => setTimeout(r, 100));
      }
      const v = music.voices.at(-1);
      return { file: music.now?.file ?? null, going: v?.gain.gain.value ?? 0, place: music.place };
    };
    window.go = async name => {
      const [, find] = game.places.flatMap(l => l.list).find(l => l[0].includes(name)) ?? [];
      if (!find) throw Error('no place called ' + name);
      game.visit(find());
      game.tunes(9, false, null);
    };
  });
  return p;
}
const villages = [],
  p = await game(),
  hears = (...a) => p.evaluate(a => window.hears(...a), a);
say(!p.asked.length, 'no song is fetched while the game opens');
for (const [name, want] of [
  ['Deep in the forest', 'woods'],
  ['Meridian, the market', 'city'],
  ["fisherman's hut", 'river'],
]) {
  await p.evaluate(n => go(n), name);
  const h = await hears(10, true);
  say(
    h.place === want && h.file?.startsWith(want) && h.going > 0.2,
    `${name}: ${h.place}, ${h.file}, ${h.going.toFixed(2)}`,
  );
  // what each village near here is taken for, in its middle, without going there
  villages.push(
    ...(await p.evaluate(async () => {
      const g = game,
        { whereabouts } = await import('./js/game/tunes.js'),
        { x, z } = g.st,
        is = g.edge
          .villages()
          .filter(h => h.world?.s.places[h.id]?.folk)
          .map(h => (Object.assign(g.st, { x: h.x, z: h.z }), whereabouts(g)));
      Object.assign(g.st, { x, z });
      return is;
    })),
  );
}
say(villages.length && villages.every(k => k === 'village'), `villages: ${villages}`);
const roads = await p.evaluate(async () => {
  const g = game,
    { whereabouts } = await import('./js/game/tunes.js'),
    { road } = await import('./js/outskirts.js'),
    { x, z } = g.st,
    of = (x, z) => (Object.assign(g.st, { x, z }), whereabouts(g)),
    roads = [];
  for (let i = 0; i < 4000 && roads.length < 8; i++) {
    const a = x + 1600 * (Math.random() - 0.5),
      b = z + 1600 * (Math.random() - 0.5);
    if (road(a, b) < 2) roads.push(of(a, b));
  }
  Object.assign(g.st, { x, z });
  return roads;
});
say(roads.includes('road') && !roads.includes('woods'), `on roads: ${roads}`);
const again = await p.evaluate(async () => {
  const { sound } = game;
  sound.silence(true);
  await hears(1);
  sound.silence(false);
  sound.start();
  return hears(1);
});
say(!!again.file, 'with the sound off and on again it goes on');
await p.evaluate(() => (game.music.often = 'off'));
const off = await hears(11, true);
say(!off.file && !(await p.evaluate(() => game.music.voices.length)), 'turned off, it goes and stays away');
await b.close();
s.close();
fs.rmSync(dir, { recursive: true });
console.log(bad ? `${bad} faults` : 'The music is where it should be.');
process.exit(bad ? 1 : 0);

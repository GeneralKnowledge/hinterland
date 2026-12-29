// Stands in many places, records what is heard there and says how loud it is and how high: node hinterland/tools/hear.mjs folder [names] [seconds]
// Needs ffmpeg. The folder gets a .wav for each place. `level` is loudness (LUFS; -23 is a quiet film, -16 a loud one), `phone` what is left of it on a small
// speaker, which has nothing below 350 Hz (mean dB); `hiss` how far what lies
// above 4 kHz is below the rest, in dB: less than about 6 begins to sound like static. Names: only places that match, as a pattern.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { serve, browser } from '../../base/tools/browser.mjs';
const [, , dir, only = '', secs = 8] = process.argv;
if (!dir) throw Error('Give a folder for the recordings');
fs.mkdirSync(dir, { recursive: true });
const PLACES = [
  ['lake', 'The lake, where', 0.14],
  ['lake-night', 'The lake, where', 0.72],
  ['shore', "fisherman's hut", 0.2],
  ['shore-night', "fisherman's hut", 0.72],
  ['fall', 'The great fall', 0.14],
  ['aqueduct', 'aqueduct', 0.2],
  ['rain', 'aqueduct', 0.25, 'rain'],
  ['forest-dawn', 'Deep in the forest', 0.03],
  ['forest-windy', 'Deep in the forest', 0.2, 'broken'],
  ['forest-still', 'Deep in the forest', 0.2, 'misty'],
  ['walk-forest', 'Deep in the forest', 0.2, 'fair', true],
  ['walk-road', ', a clearing', 0.2, 'fair', true],
  ['walk-sand', 'broken ring', 0.2, 'fair', true],
  ['forest-night', 'Deep in the forest', 0.75],
  ['clearing', ', a clearing', 0.2],
  ['market', 'Meridian, the market', 0.2],
  ['market-night', 'Meridian, the market', 0.8],
  ['town', 'Hartholm, the market', 0.2],
  ['old-desert', 'broken ring', 0.2],
  ['temple', 'Inside', 0.2],
].filter(p => new RegExp(only).test(p[0]));
const s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  queue = [...PLACES];
async function listen() {
  const p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
  p.setDefaultTimeout(240000); // on a busy machine
  p.on('pageerror', e => {
    console.log('PAGE', e.message);
    process.exitCode = 1;
  });
  p.on('console', m => m.type() === 'warning' && /nature|singing/.test(m.text()) && console.log(m.text()));
  await p.addInitScript(() => {
    window.BASE_TEST = true;
    window.BASE_DETAIL = 64;
  });
  await p.goto(s.url + 'hinterland/index.html');
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
    timeout: 240000,
  });
  await p.click('#go', { timeout: 240000 });
  await p.evaluate(async () => {
    const { sound } = game,
      c = sound.ctx,
      code = `registerProcessor('tap',class extends AudioWorkletProcessor{process(i){if(i[0].length)this.port.postMessage([i[0][0].slice(),(i[0][1]??i[0][0]).slice()]);return true}})`;
    await c.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    const tap = new AudioWorkletNode(c, 'tap', { channelCount: 2, channelCountMode: 'explicit' });
    sound.lim.connect(tap).connect(c.destination);
    window.kept = null;
    // which of the short sounds are made, and how often
    window.made = {};
    for (const k of [
      'thunder',
      'thud',
      'zap',
      'whoosh',
      'swish',
      'clang',
      'slap',
      'step',
      'pluck',
      'grind',
    ]) {
      const f = sound[k];
      sound[k] = function (...a) {
        made[k] = (made[k] ?? 0) + 1;
        return f.apply(this, a);
      };
    }
    tap.port.onmessage = e => window.kept?.push(e.data);
    let was = performance.now();
    game.shell.playing = true;
    game.weather.next = 1e9;
    setInterval(() => {
      const now = performance.now(),
        dt = Math.min(0.1, (now - was) / 1000);
      was = now;
      game.st.hp = 1;
      game.update(dt);
      game.tend(dt, false);
    }, 40);
  });
  await p.waitForFunction(() => game.nature.ready, null, { timeout: 60000 });
  for (let q; (q = queue.shift());) {
    const [name, place, T, sky = 'fair', walk = false] = q;
    const got = await p.evaluate(
      async ([place, T, sky, secs, walk]) => {
        const g = game,
          all = g.places.flatMap(l => l.list),
          [title, find] = all.find(l => l[0].includes(place)) ?? [];
        if (!find) return null;
        g.skies.set(sky);
        g.skies.jump();
        g.st.night = null;
        g.st.T = Math.floor(g.st.T) + T;
        g.visit(find());
        g.shell.hands.want = () => ({ x: 0, z: walk ? -1 : 0, jog: false }); // walking straight on, or standing
        g.nature.t = 100; // the same gusts each time, so that two versions can be compared
        g.nature.callers.length = g.ring.rolls.length = 0; // no thunder from where one came from
        await new Promise(r => setTimeout(r, 3500));
        window.kept = [];
        window.made = {};
        await new Promise(r => setTimeout(r, secs * 1000));
        const k = window.kept;
        window.kept = null;
        const d = new Float32Array(k.length * 256);
        k.forEach((a, i) => {
          for (let j = 0; j < 128; j++) {
            d[(i * 128 + j) * 2] = a[0][j];
            d[(i * 128 + j) * 2 + 1] = a[1][j];
          }
        });
        let t = '';
        const u = new Uint8Array(d.buffer);
        for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
        return {
          title,
          rate: g.sound.ctx.sampleRate,
          raw: btoa(t),
          loops: Object.entries(g.nature.loops)
            .map(([k, l]) => [k, l[0].gain.value])
            .filter(l => l[1] > 0.002)
            .map(([k, v]) => k + ' ' + v.toFixed(3)),
          made: Object.entries(window.made).map(([k, n]) => n + 'x ' + k),
          who: Object.entries(Object.groupBy(g.nature.callers, o => o.k)).map(([k, l]) => l.length + ' ' + k),
        };
      },
      [place, T, sky, +secs, walk],
    );
    if (!got) {
      console.log(name, 'no such place');
      process.exitCode = 1;
      continue;
    }
    const f = path.join(dir, name + '.wav'),
      ff = (...a) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...a], { encoding: 'utf8' }).stderr;
    fs.writeFileSync(f + '.raw', Buffer.from(got.raw, 'base64'));
    ff('-y', '-f', 'f32le', '-ar', String(got.rate), '-ac', '2', '-i', f + '.raw', f);
    fs.unlinkSync(f + '.raw');
    const mean = h =>
        +ff('-i', f, '-af', h + 'volumedetect', '-f', 'null', '-').match(/mean_volume: ([-\d.]+)/)[1],
      level = ff('-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-').split('Summary').pop();
    console.log(
      name.padEnd(13),
      'level',
      level.match(/I:\s+([-\d.]+)/)[1].padStart(6),
      ' phone',
      mean('highpass=f=350,highpass=f=350,').toFixed(1).padStart(6),
      ' peak',
      level.match(/Peak:\s+([-\d.]+|-inf)/)[1].padStart(6),
      ' hiss',
      (mean('highpass=f=350,highpass=f=350,') - mean('highpass=f=4000,highpass=f=4000,'))
        .toFixed(0)
        .padStart(3),
      ' ',
      [...got.loops, ...got.who, ...got.made].join(', '),
    );
  }
}
await Promise.all([listen(), PLACES.length > 3 && listen(), PLACES.length > 8 && listen()]);
await b.close();
s.close();

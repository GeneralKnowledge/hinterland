// Which song is played where, and how it comes and goes: base/music.js.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { Music, FORM, meant, pick, cut, lasts, level, IN, around, beside, SONG, MOST, LEAST } =
    await import('base/music.js'),
  { SONGS } = await import('hinterland/music/songs.js'),
  { named, PLACES } = await import('hinterland/tools/songs.mjs');

const song = (file, ...places) => ({ file, places, seconds: 180 }),
  A = song('a', 'woods'),
  B = song('b', 'woods', 'river'),
  C = song('c', 'road');

test('a place has its own songs, or borrows', () => {
  assert.deepEqual(meant([A, B, C], 'woods'), [A, B]);
  assert.deepEqual(meant([A, B, C], 'desert', { desert: ['city', 'road'] }), [C]);
  assert.deepEqual(meant([A, B, C], null, {}), []);
});
test('what has not been heard comes first, then what was heard longest ago', () => {
  for (const r of [0, 0.5, 0.99]) {
    assert.equal(pick([A, B], new Map([['a', 5]]), () => r), B); // prettier-ignore
    assert.equal(pick([A, B], new Map([['a', 5], ['b', 3]]), () => r), B); // prettier-ignore
  }
  assert.equal(pick([], new Map()), null);
});
test('a slice begins with whole pieces and says where in it the wanted moment is', () => {
  const size = 7000 * FORM.bytes;
  for (const from of [0, 8, 16, 160]) {
    const { a, b, skip } = cut(size, from, from + 8);
    assert.ok(a % FORM.bytes === 0 && b % FORM.bytes === 0 && b <= size);
    assert.ok(Math.abs((a / FORM.bytes) * (FORM.frame / FORM.rate) + skip - from) < 1e-9);
    assert.ok(skip < 0.13);
  }
  assert.equal(cut(size, 160, 168).b, size, 'and never goes past the end');
});
test('a song comes and goes without a jump, also when it is told to go while it is still coming', () => {
  for (const gone of [Infinity, 60, 3]) {
    let was = 0;
    for (let t = 0; t <= 180; t += 0.12) {
      const v = level(t, 180, gone);
      assert.ok(v >= 0 && v <= 1 && Math.abs(v - was) < 0.04, `${gone} at ${t}`);
      was = v;
    }
    assert.ok(was < 0.03);
  }
  assert.equal(level(IN, 180), 1);
});
test('music is level with what is around or a little above, and never drowns it', () => {
  for (const l of [0.005, 0.01, 0.018])
    assert.ok((beside(l) * SONG) / l >= 1 && (beside(l) * SONG) / l < 1.4);
  assert.equal(beside(1), MOST);
  assert.equal(beside(0), LEAST);
  assert.ok(Math.abs(around(0.05, 0.04, null) - 0.03) < 1e-9, 'its own sound does not make it louder');
  assert.ok(around(0.9, 0, 0.01) < 0.04, 'nor does one blow');
});
test('the name says where', () => {
  assert.deepEqual(named('/x/hinterland-woods-4101.mp3'), { places: ['woods'], name: 'woods-4101.mp3' });
  assert.deepEqual(named('River Woods 2.wav'), { places: ['river', 'woods'], name: 'river-woods-2.mp3' });
  assert.deepEqual(named('nothing.mp3').places, []);
});
test('the list is what is in the folder', () => {
  const dir = new URL('../music/', import.meta.url),
    there = fs.readdirSync(dir).filter(f => f.endsWith('.mp3'));
  assert.deepEqual(SONGS.map(s => s.file).sort(), there.sort(), 'run node hinterland/tools/songs.mjs');
  for (const s of SONGS) {
    assert.ok(s.places.length && s.places.every(p => PLACES.includes(p)));
    assert.equal(Math.round(lasts(fs.statSync(new URL(s.file, dir)).size)), s.seconds);
  }
});

// ---- a whole hour, with something that only counts instead of playing
const param = () => ({ value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }),
  node = () => ({ gain: param(), connect: o => o, disconnect() {}, start() {}, stop() {} }),
  tick = () => new Promise(r => setImmediate(r));
async function hour(often, where, seconds = 3600) {
  const asked = [];
  globalThis.fetch = async f => (asked.push(f), { ok: true, arrayBuffer: async () => new ArrayBuffer(180 / 0.024 * FORM.bytes) }); // prettier-ignore
  const ctx = {
      currentTime: 0,
      createGain: node,
      createBufferSource: node,
      decodeAudioData: async () => ({}),
    },
    m = new Music(
      { ctx, out: node() },
      { songs: [A, B, C], instead: { village: ['road'] }, quick: ['village'] },
    ),
    log = [];
  m.often = often;
  for (let t = 0; t < seconds; t += 0.5) {
    ctx.currentTime = t;
    m.update(0.5, where(t));
    await tick();
    log.push({ t, song: m.now?.file ?? null, voices: m.voices.length });
  }
  return { m, log, asked };
}
test('now and then is less than mostly, and off is nothing', async () => {
  const share = async o => (await hour(o, () => ({ place: 'woods' }))).log.filter(l => l.song).length / 7200,
    [off, some, most] = [await share('off'), await share('some'), await share('most')];
  assert.equal(off, 0);
  assert.ok(some > 0.35 && some < 0.75 && most > 0.85, `${some} ${most}`);
});
test('another place has another song, a bend of the road has not, and a fight has none', async () => {
  const { log } = await hour(
      'most',
      t => ({ place: t < 60 ? 'woods' : t < 90 ? 'road' : t < 120 ? 'woods' : 'village', calm: t > 200 && t < 260 ? 0 : 1 }), // prettier-ignore
      330,
    ),
    at = t => log.find(l => l.t === t).song;
  assert.ok('ab'.includes(at(55)) && at(85) === at(55) && at(118) === at(55));
  assert.equal(at(160), 'c');
  assert.equal(at(230), null);
  assert.equal(at(255), null);
  assert.equal(at(325), 'c');
  assert.ok(log.every(l => l.voices <= 2));
});
test('nothing is fetched before it is wanted, and one song at a time', async () => {
  const { asked, log } = await hour('most', () => ({ place: 'woods' }), 100);
  assert.equal(asked.length, 1);
  assert.ok(log.find(l => l.song).t < 40);
});

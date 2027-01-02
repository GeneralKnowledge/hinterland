// Puts songs into the game, and takes them out: needs ffmpeg.
//   node hinterland/tools/songs.mjs folder-or-files ...          takes these in, beside those that are there
//   node hinterland/tools/songs.mjs --instead folder-or-files ... takes these in, in place of all that are there
//   node hinterland/tools/songs.mjs                               writes the list anew, after files in hinterland/music/ were deleted or renamed
// Where a song is played is in its name: woods, village, river, city, road or desert, one of them or several (hinterland-woods-4101.mp3,
// river-woods-2.wav). A song with the same name takes the place of the one before it. Every song is made equally loud and a little more even,
// silence at both ends is cut off, and it is written as an mp3 that base/music.js can unpack a few seconds at a time.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import '../tests/hooks.mjs';
const { FORM, LOW, lasts } = await import('base/music.js');
export const PLACES = ['woods', 'village', 'river', 'city', 'road', 'desert'];
const AS_LOUD = -20, // LUFS
  ALSO = { wood: 'woods', forest: 'woods', town: 'city', sand: 'desert' },
  EVEN = 'acompressor=threshold=-26dB:ratio=2:attack=60:release=900:knee=8',
  EDGE = 'silenceremove=start_periods=1:start_threshold=-52dB',
  TRIM = `${EDGE},areverse,${EDGE},areverse`;

const exec = promisify(execFile),
  ff = async (...a) =>
    (await exec('ffmpeg', ['-hide_banner', '-nostats', '-y', ...a], { maxBuffer: 1e8 })).stderr;
// 'hinterland-woods-4101.mp3': { places: ['woods'], name: 'woods-4101.mp3' }
export function named(file) {
  const words = path.parse(file).name.toLowerCase().split(/[^a-z0-9]+/).filter(w => w && w !== 'hinterland'), // prettier-ignore
    is = w => (PLACES.includes(w) ? w : ALSO[w]),
    places = [...new Set(words.map(is).filter(Boolean))];
  return { places, name: [...places, ...words.filter(w => !is(w))].join('-') + '.mp3' };
}
async function take(from, to) {
  const said = await ff('-i', from, '-af', `${TRIM},${EVEN},ebur128`, '-f', 'null', '-'),
    by = AS_LOUD - said.split('Summary').pop().match(/I:\s+([-\d.]+)/)[1]; // prettier-ignore
  await ff('-i', from, '-map', '0:a:0', '-map_metadata', '-1', '-af', `${TRIM},${EVEN},volume=${by.toFixed(2)}dB,alimiter=limit=0.8:level=false`, // prettier-ignore
    '-ar', String(FORM.rate), '-ac', '2', '-c:a', 'libmp3lame', '-b:a', FORM.kbps + 'k', '-reservoir', '0', '-write_xing', '0', '-id3v2_version', '0', to); // prettier-ignore
}
// How strong it is above LOW, as base/music.js hears it: a low organ has little there though it is as loud as a flute.
async function strength(f) {
  const said = await ff('-i', f, '-af', `pan=mono|c0=0.5*c0+0.5*c1,highpass=f=${LOW},volumedetect`, '-f', 'null', '-'); // prettier-ignore
  return +(10 ** (said.match(/mean_volume: ([-\d.]+)/)[1] / 20)).toFixed(3);
}
// Every piece has to begin where base/music.js will look for it.
function whole(f) {
  const d = fs.readFileSync(f);
  for (let i = 0; i + 1 < d.length; i += FORM.bytes) if (d[i] !== 0xff || d[i + 1] >> 5 !== 7) return false;
  return true;
}
export async function run(dir, given, instead) {
  const files = given.flatMap(f =>
      fs.statSync(f).isDirectory() ? fs.readdirSync(f).map(n => path.join(f, n)) : [f]).filter(f => /\.(mp3|wav|flac|ogg|m4a)$/i.test(f)), // prettier-ignore
    nowhere = files.filter(f => !named(f).places.length);
  if (nowhere.length)
    throw Error(`No place in the name of ${nowhere.join(', ')}. It has to have one of: ${PLACES.join(', ')}`);
  if (given.length && !files.length) throw Error('No songs there.');
  const old = fs.readdirSync(dir).filter(f => f.endsWith('.mp3')),
    fresh = new Set();
  for (const f of files) {
    const { name } = named(f);
    if (fresh.has(name)) throw Error(`Two songs would be called ${name}`);
    fresh.add(name);
  }
  const queue = [...files],
    one = async () => {
      for (let f; (f = queue.shift());) {
        const to = path.join(dir, named(f).name);
        await take(f, to + '.new.mp3');
        fs.renameSync(to + '.new.mp3', to);
      }
    };
  await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, one));
  if (instead) for (const f of old) if (!fresh.has(f)) fs.rmSync(path.join(dir, f));
  const list = [];
  for (const file of fs
    .readdirSync(dir)
    .filter(f => f.endsWith('.mp3'))
    .sort()) {
    const f = path.join(dir, file),
      { places } = named(file);
    if (!whole(f))
      throw Error(`${file} was not made by this tool: give it as a song to take in, from another folder`);
    if (!places.length) throw Error(`No place in the name of ${file}`);
    list.push({ file, places, seconds: Math.round(lasts(fs.statSync(f).size)), strong: await strength(f) });
  }
  fs.writeFileSync(
    path.join(dir, 'songs.js'),
    `// Written by tools/songs.mjs from the songs in this folder. Where a song is played is the beginning of its name.\nexport const SONGS = [${list.length ? '\n' : ''}${list.map(s => `  { file: '${s.file}', places: [${s.places.map(p => `'${p}'`).join(', ')}], seconds: ${s.seconds}, strong: ${s.strong} },\n`).join('')}];\n`,
  );
  return list;
}
if (path.resolve(process.argv[1] ?? '') === import.meta.filename) {
  const args = process.argv.slice(2),
    instead = args[0] === '--instead',
    dir = path.resolve(import.meta.dirname, '../music'),
    list = await run(dir, instead ? args.slice(1) : args, instead);
  for (const s of list) console.log(s.file.padEnd(34), `${Math.floor(s.seconds / 60)}:${String(s.seconds % 60).padStart(2, '0')}`, ` ${s.places.join(', ')}`); // prettier-ignore
  const none = PLACES.filter(p => !list.some(s => s.places.includes(p)));
  if (none.length) console.log('No song of its own yet for:', none.join(', '));
  const mb = list.reduce((n, s) => n + fs.statSync(path.join(dir, s.file)).size, 0) / 1e6;
  console.log(`${list.length} songs, ${mb.toFixed(1)} MB`);
}

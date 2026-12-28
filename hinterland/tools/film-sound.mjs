// Puts the finished sound of a film where the game can load it: node hinterland/tools/film-sound.mjs lads mix.wav
// It becomes a file of code, because a published page may load code from beside it and not always anything else. Needs ffmpeg.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
const [, , name, mix] = process.argv;
if (!name || !mix) throw Error('Give the name of a film and its sound');
const out = path.resolve(import.meta.dirname, `../film/sound/${name}.js`),
  mp3 = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', mix, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', '-'],
    { maxBuffer: 1e9 },
  );
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(
  out,
  `// Made by tools/film-sound.mjs. An mp3, written as letters.\nexport default '${mp3.toString('base64')}';\n`,
);
console.log(out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');

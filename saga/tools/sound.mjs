// Puts the finished sound where the page can load it, as a file of code: node saga/tools/sound.mjs mix.wav
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
const out = path.resolve(import.meta.dirname, '../sound/film.js'),
  mp3 = execFileSync('ffmpeg', ['-v', 'error', '-i', process.argv[2], '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', '-'], { maxBuffer: 1e9 }); // prettier-ignore
fs.writeFileSync(out, `// Made by saga/tools/sound.mjs out of saga_sound.py. An mp3, written as letters.\nexport default '${mp3.toString('base64')}';\n`); // prettier-ignore
console.log(out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');

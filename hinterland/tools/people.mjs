// Why do places grow and shrink? Reads what longrun.mjs has written, and the lines of the rules that changed a number:
//   node hinterland/tools/people.mjs <folder> [root of the code that it was written with = .]
// Each line that adds to or takes from a place is put under a cause by what stands there. What fits nothing is named by itself, so that nothing is hidden.
import fs from 'node:fs';
import path from 'node:path';
const DIRS = ['base', 'hinterland/js', 'hinterland/js/homesteads', 'hinterland/js/street', 'hinterland/js/village'], // prettier-ignore
  // [file, what stands in that line or the few above it, cause]. The first that fits counts.
  WHY = [
    ['trade.js', /K\.food > 4 && N\.folk < \(n\.room/, 'born on the farms, without a name'],
    ['trade.js', /N\.folk - gone|N\.folk = Math\.max\($/, 'towns: born or come without a name (+), gone for hunger, want of a roof or of work (-), a third of them dead'],
    ['trade.js', /joined the city|gates\[n\.id\]\?\.taken/, 'huts before a gate: taken into the city, mostly strangers'],
    ['trade.js', /torn down|near\.length/, 'huts before a gate: torn down, and some go to the towns'],
    ['trade.js', /folk [-+]= [34];|N\.folk = 4;/, 'a family goes from a town to a farm (the same number on both sides)'],
    ['trade.js', /residents\.flee|T\.folk \+= N\.folk/, 'fled from a raid, by name, and is somewhere else or on the road'],
    ['trade.js', /T\.edge|T\.folk \+= k/, 'refugees who reach a town, without a name'],
    ['trade.js', /#mourn|dies\(how\)|trader = null|N\.folk - 1\)/, 'killed, or dead of an illness'],
    ['trade.js', /r\('roofs'\)|missed/, 'killed or driven off in a sack or by a wrecked harvest'],
    ['musters.js', /./, 'taken for the army without a name'],
    ['world.js', /./, 'desert towns: born, died, left and arrived, by name'],
    ['thousand.js', /generation|folk \+= 1/, 'cities: an empty place filled, by somebody from the road or a stranger'],
    ['thousand.js', /s\.dead\[i\] = T\.day;\n.*\n?.*folk = max|N\.folk = max/, 'cities: died'],
    ['thousand.js', /./, 'cities: left, by name'],
    ['ports.js', /#person|folk\+\+/, 'Saltwick: born'],
    ['ports.js', /folk \+= /, 'Saltwick: arrived, by name'],
    ['ports.js', /kept|#parts|#drops\(q/, 'Saltwick: left, by name'],
    ['ports.js', /./, 'Saltwick: died'],
    ['village.js', /./, 'the two villages: born, died, left and arrived, by name'],
    ['residents.js', /folk \+= 1/, 'arrived on a farm or came home, by name'],
    ['residents.js', /if \(why !== 'dead'\)[^]*folk - 1/, 'farms: left, by name'],
    ['residents.js', /'dead'/, 'farms: died, by name'],
    ['life.js', /./, 'farms: died, by name'],
    ['folkways.js', /./, 'went to live with a wild people, by name'],
    ['jobs.js', /./, 'died of what nobody brought in time'],
    ['pedlars.js', /./, 'went on the road to sell'],
  ]; // prettier-ignore
const text = {};
export function cause(at, root = '.') {
  const [file, line] = at.split(':'),
    lines = f => (text[f] ??= fs.readFileSync(f, 'utf8').split('\n')),
    all = DIRS.map(d => path.join(root, d, file)).filter(f => fs.existsSync(f)),
    where = all.find(f => /folk/.test(lines(f)[line - 1])) ?? all[0]; // two files may have one name
  if (!where) return at;
  const l = lines(where),
    own = l[line - 1] ?? '',
    near = l.slice(Math.max(0, line - 9), line).join('\n');
  for (const s of [own, near]) for (const [f, re, why] of WHY) if (f === file && re.test(s) && (s === near || re.source !== '.')) return why; // prettier-ignore
  return `${at} ${own.trim().slice(0, 80)}`;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [dir, root = '.'] = process.argv.slice(2),
    S = {};
  let before = 0,
    after = 0;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.jsonl'))) {
    const l = fs.readFileSync(path.join(dir, f), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(o => o.k === 's' && o.crowds), // prettier-ignore
      n = o => (o ? Object.values(o.nodes).reduce((n, x) => n + x[0], 0) : 0);
    before += n(l[0]);
    after += n(l.at(-1));
    for (const o of l.slice(1)) for (const at in o.crowds) for (const i of [0, 1]) (S[cause(at, root)] ??= [0, 0])[i] += o.crowds[at][i]; // prettier-ignore
  }
  console.log(`${Math.round(before)} people at the beginning, ${Math.round(after)} at the end`);
  for (const [why, [up, down]] of Object.entries(S).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1])) console.log(`${('+' + Math.round(up)).padStart(6)} ${('-' + Math.round(down)).padStart(6)}  ${why}`); // prettier-ignore
}

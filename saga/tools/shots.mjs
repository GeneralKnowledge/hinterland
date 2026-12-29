// The shots of the film and how long each is, for its sound: node saga/tools/shots.mjs [folder fps]   (with a folder: as long as tools/record.mjs really took them)
import fs from 'fs';
await import('../../hinterland/tests/hooks.mjs');
const { film } = await import('../js/film.js'),
  { Ages } = await import('../js/ages.js'),
  [folder, fps] = process.argv.slice(2),
  long = s => (folder ? fs.readdirSync(`${folder}/${s.name}`).length / +fps : s.seconds);
console.log(JSON.stringify({ T: {}, feet: [], shots: film(new Ages(null), null).map(s => ({ name: s.name, long: long(s), when: [0, long(s)] })) })); // prettier-ignore

// The shots of the film and how long each is, for its sound: node saga/tools/shots.mjs
await import('../../hinterland/tests/hooks.mjs');
globalThis.matchMedia ??= () => ({ matches: false });
const { film } = await import('../js/film.js'),
  { Ages } = await import('../js/ages.js');
console.log(JSON.stringify({ T: {}, feet: [], shots: film(new Ages(null), null).map(s => ({ name: s.name, long: s.seconds, when: [0, s.seconds] })) })); // prettier-ignore

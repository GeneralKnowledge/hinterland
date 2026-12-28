// The films there are, for the page where one chooses. A film itself is film/<name>.js, loaded only when somebody wants to see it:
//   shots     what is seen, as js/director.js wants it
//   cut       how it is put together: see js/cinema.js
//   sound     () => import(...) of its finished sound (tools/film-sound.mjs)
//   credits   whom to thank, line by line
export const FILMS = [
  {
    id: 'lads',
    title: 'The Lads',
    line: 'Two friends, a lake, and the days it takes to put up a cabin.',
    long: '1 min 12 s',
    load: () => import('../film/lads.js'),
  },
];

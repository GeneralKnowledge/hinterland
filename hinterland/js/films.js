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
  {
    id: 'traveler',
    title: 'The Traveler',
    line: 'One man on foot, for a day and a night.',
    long: '1 min 21 s',
    load: () => import('../film/traveler.js'),
  },
  {
    id: 'wolfmen',
    title: 'The Wolfmen',
    line: 'A fire in the deep wood, those who dance round it, and a bear.',
    long: '1 min 44 s',
    load: () => import('../film/wolfmen.js'),
  },
  {
    id: 'duel',
    title: 'Two Swords',
    line: 'A man with two swords, two archers and one who comes running.',
    long: '56 s',
    load: () => import('../film/duel.js'),
  },
  {
    id: 'plate',
    title: 'The Man in Plate',
    line: 'Six men hold a corridor. One comes in out of the storm.',
    long: '1 min 1 s',
    load: () => import('../film/plate.js'),
  },
  {
    id: 'cup',
    title: 'The Cup',
    line: 'A man sits outside an inn with his wine. Six have come for him.',
    long: '1 min 26 s',
    load: () => import('../film/cup.js'),
  },
];

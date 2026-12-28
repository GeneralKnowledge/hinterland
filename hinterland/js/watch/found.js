// Stories that tools/seek-stories.mjs came across in worlds of their own. See tales.js for what is in one.
import { tale } from './tales.js';

export const FOUND = [
  {
    id: 'aelfric',
    seed: 3,
    title: 'The baker who became the leader',
    about:
      'Aelfric got a post at the gate, lost it over somebody who had not paid, and did not leave it at that.',
    who: 'p32',
    name: 'Aelfric',
    tells: [
      [-148, 'slighted', 'p1', 'p32'],
      [-115, 'turnedaway', 'p32', 'p1'],
      [7, 'appointed', 'p1', 'p32'],
      [24, 'waived', 'p32', 'p34'],
      [26, 'dismissed', 'p1', 'p32'],
      [27, 'stood', 'p32', 'p1'],
      [27, 'leader', 'p32', 'p1'],
      [31, 'appointed', 'p32', 'p34'],
    ],
  },
].map(tale);

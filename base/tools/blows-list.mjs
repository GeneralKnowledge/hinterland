// Which moments of Carnegie Mellon's recordings become the blows, kicks, blocks and dodges of base/blows-data.js; read by blows.mjs.
//   by: the part that strikes or wards; of the right side, whoever did it with the left is turned round. take: how many versions are kept; people are mixed from them.
//   from: recordings in which every moment is looked for that fits `kind`, `high` (metres), `fast` (metres a second), `lead` (true: with the hand in front);
//   at: moments picked by eye, 'recording:side:second' (side 0 left, 1 right).
//   back: it is played to that moment and back again, for a knee that is lifted for a kick. more: what is done to the keys afterwards, in blows.mjs.
const BOX = '13_17 13_18 14_01 14_02 14_03 15_13 17_10 79_08 80_10 143_23 02_05'.split(' '),
  DRILL = '144_13 144_14 144_20 144_21'.split(' ');
export const BLOWS = {
  // ---- fists, from boxers
  jab: {
    by: 'fist',
    kind: 'straight',
    lead: true,
    high: [1.3, 1.65],
    fast: 4,
    take: 6,
    from: [...BOX, ...DRILL],
  },
  straight: { by: 'fist', kind: 'straight', lead: false, high: [1.3, 1.65], fast: 4.5, take: 6, from: BOX },
  hook: { by: 'fist', kind: 'hook', high: [1.36, 1.65], fast: 6, reach: [0.3, 0.6], take: 6, from: BOX },
  uppercut: { by: 'fist', kind: 'under', reach: [0.2, 0.5], high: [1.4, 1.65], fast: 6, take: 5, from: BOX },
  bodyhook: {
    by: 'fist',
    kind: 'hook',
    high: [0.95, 1.2],
    fast: 4.5,
    reach: [0.3, 0.65],
    take: 5,
    from: BOX,
  },
  bodyblow: { by: 'fist', kind: 'low', high: [0.95, 1.16], fast: 3.3, take: 5, from: [...BOX, ...DRILL] },
  // ---- karate: a long step behind every one of them
  lungepunch: {
    by: 'fist',
    take: 5,
    at: [
      '135_09:1:2.52',
      '135_09:0:4.4',
      '135_09:1:6.33',
      '135_09:0:8.27',
      '135_09:1:10.93',
      '135_09:0:12.72',
      '135_06:1:2.77',
    ],
  },
  knifehand: {
    by: 'edge',
    take: 4,
    at: [
      '135_10:1:3.95',
      '135_10:0:5.35',
      '135_10:1:6.95',
      '135_10:0:8.35',
      '135_10:1:10.1',
      '135_10:0:11.7',
    ],
  },
  hammers: { by: 'fist', both: true, take: 3, at: ['86_06:1:46.63', '86_06:1:48.37', '86_06:1:50.17'] },
  // ---- kicks
  frontkick: {
    by: 'foot',
    kind: 'front',
    high: [0.95, 1.3],
    fast: 4.4,
    take: 5,
    from: ['144_05', '144_06', '144_09', '144_10', '143_24', '135_04'],
  },
  highkick: {
    by: 'foot',
    kind: 'front',
    high: [1.38, 1.6],
    fast: 4.4,
    take: 4,
    from: ['144_05', '144_06', '144_09', '144_10'],
  },
  roundkick: {
    by: 'shin',
    take: 4,
    at: ['135_07:1:0.97', '135_07:0:3.67', '135_07:1:6.42', '135_07:0:9.35'],
  },
  sidekick: {
    by: 'foot',
    take: 5,
    at: [
      '135_11:1:2.87',
      '135_11:1:5.05',
      '135_11:1:7.35',
      '135_11:0:10.87',
      '135_11:0:13.1',
      '135_11:0:15.38',
      '135_11:0:17.73',
    ],
  },
  lowkick: { by: 'foot', take: 4, at: ['74_03:1:1.85', '74_04:1:1.4', '74_05:1:1.48', '74_06:1:1.47'] },
  legkick: {
    by: 'shin',
    take: 4,
    more: 'legkick',
    at: ['135_07:1:0.97', '135_07:0:3.67', '135_07:1:6.42', '135_07:0:9.35'],
  },
  flyingkick: { by: 'foot', air: true, take: 1, at: ['75_16:1:2.05'] },
  // ---- knees and elbows. Nobody has recorded an elbow that may be used, so the hips, back and feet are those of a recorded hook, and the arm is folded
  // and led by its elbow along key poses of its own
  knee: {
    by: 'knee',
    back: true,
    more: 'knee',
    take: 4,
    at: ['144_05:1:2.86', '144_09:0:3.12', '144_10:0:3.48', '144_09:0:12.12', '144_10:0:12.56'],
  },
  elbow: { by: 'elbow', more: 'elbow', take: 4, like: 'hook' },
  elbowup: { by: 'elbow', more: 'elbowup', take: 4, like: 'uppercut' },
  elbowdown: { by: 'elbow', more: 'elbowdown', take: 4, like: 'hook' },
  elbowback: { by: 'elbow', more: 'elbowback', take: 3, like: 'jab' },
  spinelbow: { by: 'elbow', more: 'spinelbow', take: 3, like: 'jab' },
  // ---- blocks: the forearm goes to meet it
  highblock: { by: 'arm', take: 4, at: ['144_07:0:3.05', '144_08:0:3.7', '144_08:0:5.5', '144_07:0:4.5'] },
  risingblock: { by: 'arm', take: 4, at: ['135_06:0:8.9', '135_06:1:9.7', '135_06:0:10.6', '135_06:1:11.1'] },
  midblock: { by: 'arm', take: 4, at: ['144_07:0:6.5', '144_07:0:11.6', '144_08:0:7.4', '144_08:0:8.8'] },
  lowblock: { by: 'arm', take: 4, at: ['144_07:0:8.3', '144_07:0:10.05', '144_07:0:12.0', '144_07:0:12.9'] },
  sweepblock: {
    by: 'arm',
    take: 5,
    at: [
      '135_05:0:2.92',
      '135_05:1:4.73',
      '135_05:0:6.62',
      '135_05:1:8.85',
      '135_05:0:10.47',
      '135_05:1:12.17',
    ],
  },
  ducks: {
    by: 'head',
    take: 5,
    at: [
      '14_02:1:3.98',
      '14_02:1:4.63',
      '14_02:1:12.35',
      '14_02:1:20.52',
      '14_03:1:8.62',
      '14_03:1:18.83',
      '14_03:1:32.8',
      '17_10:1:6.1',
    ],
  },
};
// How they stand between blows, and never quite still: [recording, second it begins, how long].
export const GUARDS = {
  boxguard: ['13_17:6.4:1.6', '14_01:3.17:1.6', '14_02:26:1.6'],
  karateguard: ['135_10:7:0.5', '135_10:9:0.5', '135_10:5.7:0.4'],
  highguard: ['144_09:25.75:0.8', '144_05:21.3:0.8', '144_10:16.6:0.7'],
  brawlguard: ['143_23:5:1.6', '02_05:3.5:1.6', '80_10:1.2:1.6'],
};

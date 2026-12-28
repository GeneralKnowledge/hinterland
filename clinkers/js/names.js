// Names for them, for their mountains and for what they make. Short and hard, like something dropped on stone.
const A = 'Sk Gr Kl Tr N M Dr P Sn V Cl B Gn W T Str Kn H Cr R'.split(' '),
  B = 'i o u e a ie oo ea'.split(' '),
  Z = 'ck g t bb rr st mp nk dge ll ss tch x rn v zz'.split(' '),
  E = ['', '', '', 'le', 'et', 'in', 'ut', 'er'];
const pick = (l, r) => l[Math.floor(r * l.length)];
export function name(draw, taken) {
  for (let i = 0; i < 60; i++) {
    const n = pick(A, draw()) + pick(B, draw()) + pick(Z, draw()) + pick(E, draw());
    if (n.length < 9 && n.length > 2 && !taken.has(n)) return n;
  }
  return 'Nub' + taken.size;
}
export const mountain = draw =>
  pick(['Under', 'Low', 'Old', 'Far', 'Black'], draw()) +
  pick(['clag', 'vug', 'grist', 'tock', 'sump', 'knock', 'dross', 'smitch'], draw());
const HEAD = {
    iron: ['Grey', 'Cold', 'Rust', 'Long'],
    copper: ['Red', 'Warm', 'Penny', 'Fox'],
    murk: ['Dark', 'Hush', 'Night', 'Blind'],
    silver: ['White'],
  },
  TAIL = {
    blade: ['Word', 'Tooth', 'Answer', 'Splinter', 'Sorry'],
    spike: ['Needle', 'Finger', 'Hint', 'Thorn'],
    maul: ['Knock', 'Argument', 'Lump', 'Full Stop'],
    thrower: ['Cough', 'Spit', 'Sneeze', 'Hiccup'],
    bell: ['Voice', 'Throat', 'Moan'],
    kettle: ['Belly', 'Mother', 'Gurgle'],
    lamp: ['Eye', 'Noon', 'Stare'],
    door: ['No', 'Never', 'Lid'],
    hand: ['Hand', 'Helper', 'Grip'],
  };
export const KINDS = Object.keys(TAIL);
export const thing = (kind, metal, draw) =>
  `the ${pick(HEAD[metal] ?? HEAD.iron, draw())} ${pick(TAIL[kind], draw())}`;
// What only their metal can do, and what is wrong with it. bite: how much more than a plain blade it is worth in a fight; harm: how often in a day it hurts somebody.
export const DOES = {
  blade: [['is so thin that it rings when somebody breathes near it, and goes through mail as if through cheese', 2.6], ['never cools: it burns through a shield in the time it takes to swear', 2.8], ['has an edge that folds itself new again every night', 2.1]],
  spike: [['shoots out to three times its length when it is squeezed', 2.4], ['finds the gap in any armour by itself, because it is loose at the joint in a clever way', 2.7]],
  maul: [['hits twice, the second time a moment later and harder', 2.8], ['makes the floor jump under whoever it misses', 2.4]],
  thrower: [['spits a hot nail through a plank door', 3.1], ['throws a cloud of sparks that sticks to wool', 2.5]],
  bell: [['can be heard through forty paces of rock, and nobody can sit down while it sounds', 1.4]],
  kettle: [['boils without a fire if it is insulted', 1.1]],
  lamp: [['burns white, with no oil in it', 1.5]],
  door: [['shuts by itself and only opens for one knock, which has a mistake in it', 1.6]],
  hand: [['is a metal hand that holds on until it is told a secret', 1.9]],
}; // prettier-ignore
export const QUIRKS = [
  ['it hums before anybody dies', 0],
  ['it cuts whoever leans on it', 0.05],
  ['it only works for somebody who is angry', 0],
  ['it gets heavier the longer it is owned', 0],
  ['it smells of rain', 0],
  ['it goes off by itself about once a month', 0.035],
  ['its maker can hear it wherever it is', 0],
  ['it pulls towards the nearest warm thing', 0.03],
];

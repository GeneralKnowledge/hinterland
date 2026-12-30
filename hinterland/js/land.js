// The one place to ask about the land: what lies where, where water runs, which places and ways there are. Whoever wants to know something about
// the country asks here and never one of the four lands it is made of, so that another land (the grown island) can answer instead one day.
// Only questions, nothing is drawn or kept. Heights and the face of the water are map.js, the sea is coast.js.
// Names that two lands have in common say whose they are: wood, sand, vale, erg. tests/land.test.mjs says who may still go past this file.
export {
  ERG,
  ASHLAR,
  VERDURE,
  WEALD,
  AT,
  HOME,
  BIRCHHOLT,
  ASHCOTE,
  LAKE,
  RING,
  CITIES,
  cityAt,
  bend,
  shares,
  reach,
  most,
} from './lands.js'; // first, because it tells the lands where they lie

// The forest: brooks, ponds and bogs, clearings, thickets, villages square by square, ways.
export { shire, shiresNear, mine as shireAt, SIZE as SHIRE } from 'weald/js/shire.js';
export {
  brook,
  fen,
  fensNear,
  bogOf,
  mere,
  mereOf,
  meresNear,
  copse,
  copsesNear,
  tide,
} from 'weald/js/shire.js';
export { glade, road as woodRoad, waysNear as woodWays } from 'weald/js/land.js';

// The dry country people live in.
export { realm, realmsNear, mine as realmAt, SIZE as REALM } from 'ashlar/js/realm.js';
export { road as sandRoad, waysNear as sandWays } from 'ashlar/js/land.js';

// The mountains and their valley: the river's line, the villages, the old stones.
export {
  sites as valeRuins,
  river as valeRiver,
  half as valeHalf,
  middle as valeMiddle,
  level as valeLevel,
} from 'valley/js/land.js';
export {
  FALLS,
  SIDE as valeSide,
  END as valeEnd,
  brook as valeBrook,
  lived as valeLived,
} from 'valley/js/land.js';
export { setting as valeSetting, homes as valeVillages } from 'valley/js/folk.js';
export { outside as hollowOutside, mouth as hollowMouth, head as hollowHead } from 'valley/js/hollow.js';

// The old empty desert.
export { builtNear, HOME as ergHome } from 'desert/js/world.js';

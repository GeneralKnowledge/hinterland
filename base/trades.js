// Which of the many movements belongs to which trade: what somebody of that trade is seen doing before their door or at their bench. For any game.
//   atWork('weaver', r)    r: 0 to 1, which part of the work it is; an `act` (uses.js, crafttools.js), or null for a trade that is not known here
//   carrying('casks')      an `act` for whoever has such goods with them, on the way
const WORK = {
  weaver: ['weaves', 'weaves', 'cards', 'measures'],
  spinner: ['spin', 'spin', 'cards'],
  cobbler: ['hammer', 'straps', 'hammer'],
  potter: ['throws', 'throws', 'pounds'],
  chandler: ['stir', 'fills', 'stir'],
  cooper: ['shaves', 'hoop', 'shaves', 'hammer'],
  carpenter: ['planes', 'hews', 'bores', 'saw', 'hammer'],
  mason: ['carves', 'mortars', 'setsblock', 'carves'],
  plasterer: ['daubs', 'mortars'],
  smith: ['smith', 'smith', 'quenches'],
  fletcher: ['fletches', 'fletches', 'shaves'],
  bowyer: ['shaves', 'shaves', 'saw'],
  cook: ['chops', 'pounds', 'plucks', 'pot'],
  baker: ['pounds', 'pounds', 'pot'],
  butcher: ['chops', 'chops', 'plucks'],
  mercer: ['measures', 'counts', 'measures'],
  spicer: ['weighs', 'pounds', 'weighs'],
  clerk: ['writes', 'counts', 'writes'],
  groom: ['brushes', 'straps', 'shoes'],
  gardener: ['plants', 'hedges', 'hoe'],
  shepherd: ['shears', 'cards'],
  potboy: ['fills', 'serves'],
};
const GOODS = { casks: 'rolls', wine: 'rolls', ale: 'rolls', iron: 'crate', fish: 'crate', cheese: 'crate', eggs: 'crate', greens: 'onhead', bread: 'onhead', yarn: 'bale', leather: 'bale', cloth: 'bale', hay: 'bale', clay: 'hod', bricks: 'hod', stone: 'hod', staves: 'armful', wood: 'armful' }; // prettier-ignore
export const TRADES = Object.keys(WORK);
export const atWork = (trade, r = 0) => {
  const l = WORK[trade];
  return l ? l[Math.min(l.length - 1, Math.floor(r * l.length))] : null;
};
export const carrying = what => GOODS[what] ?? 'sack';

// Setups by name: nothing but positions of the dials. What is left out stands as in "Like today" (DIALS in ground.js).
export const PRESETS = {
  today: { name: 'Like today', dials: {} },
  forest: { name: 'All forest', dials: { rain: 0.9, warm: 13, high: 0.35, lie: 'seed' } },
  sand: { name: 'All sand', dials: { rain: 0.04, warm: 27, high: 0.25, lie: 'seed' } },
  snow: { name: 'High and cold', dials: { rain: 0.75, warm: 4.5, high: 1, lie: 'across' } },
  marsh: { name: 'Low and wet', dials: { rain: 0.95, warm: 11, high: 0, sea: 0.2, lie: 'seed' } },
  isles: { name: 'Islands', dials: { rain: 0.6, warm: 19, high: 0.7, sea: 0.65, lie: 'seed' } },
};
// How the island of Hinterland is grown (60 km): forest, mountains and desert as in "Like today", with the sea all round.
export const HINTERLAND = { lie: 'isle', sea: 0.4 };

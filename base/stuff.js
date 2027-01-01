// The stuff things are built of, by its number in the shader (homeF in glsl-folk.js). 10 and up is cloth, dyed.
// For WOOD, DAUB and THATCH a block's `course` says how new it is: 0 as old as the rest, 1 put there last week.
export const STONE = 0,
  DAUB = 1,
  WOOD = 2,
  THATCH = 3,
  BURNT = 4,
  GLOW = 5,
  STRAW = 6,
  IRON = 7,
  EARTH = 8,
  OLD = 9;
// A window of a home, for a block: dark by day, with the sky in it, and lit in the evening from when the people of that house want light until they sleep.
// whose: 0 to 1, a number of the house; means: how well off they are, 0 to 1; which: 0 to 1, which of its windows. Fires and candles are plain GLOW.
export const windowOf = (whose, means = 0.4, which = 0.5) => ({
  mat: GLOW,
  course: -1 - 0.9 * Math.max(0, Math.min(1, means)),
  seed: (Math.floor((whose - Math.floor(whose)) * 64) + 0.03 + 0.94 * (which - Math.floor(which))) / 64,
});

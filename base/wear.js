// What becomes of things that nobody comes for: iron rusts, wood and cloth rot, bones bleach, everything sinks in and grass grows through it.
// One rule for every wreck, battlefield and heap, so that things of the same age look the same age wherever they lie. Nothing here draws or draws lots:
// whoever wants two things of a kind to differ hands over days that differ. Who takes a thing before that is another question.
// Days are days of the world, 96 to a year.

// last: days until nothing is left to see. worn: until it looks as bad as it ever will. sinks: until it lies as deep as it will, and how deep that is.
export const STUFF = {
  straw: { last: 90, worn: 40, sinks: 60, deep: 0.8 },
  cloth: { last: 110, worn: 60, sinks: 80, deep: 0.7 },
  wood: { last: 192, worn: 130, sinks: 190, deep: 0.6 },
  bone: { last: 960, worn: 200, sinks: 700, deep: 0.8 },
  iron: { last: 1920, worn: 150, sinks: 1200, deep: 0.75 },
  stone: { last: Infinity, worn: 4800, sinks: 9600, deep: 0.35 },
};
const GRASS = 70, // days until grass stands through something as high as it will
  part = v => Math.min(1, Math.max(0, v));

// worn 0 as it was to 1 rusted, rotten or bleached; sunk 0 lies on top to 1 all under the ground; grown 0 bare to 1 grass through all of it;
// gone: nothing is left to see. dry: 0 a marsh, 0.5 ordinary ground, 1 a desert, where little rots and less grows.
export const wear = (stuff, days, dry = 0.5) => {
  const s = STUFF[stuff],
    d = Math.max(0, days),
    t = stuff === 'stone' ? d : d * 2 ** (1 - 2 * part(dry));
  return {
    worn: part(t / s.worn),
    sunk: s.deep * Math.sqrt(part(d / s.sinks)),
    grown: part(d / GRASS) * part(2 - 2 * dry),
    gone: t >= s.last,
  };
};

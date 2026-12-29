// What things are made of, and the pieces that lie about to be used. No drawing in here, and nothing about what a thing is for.
//   d      kilos in a cubic metre
//   pa     how much bending it takes before it breaks, in millions of pascals, with the caution of somebody who can't calculate
//   mat    its number in the shader (base/stuff.js); 10 and up is dyed cloth
//   burns  it catches fire; tight: water stays in it; soft: it gives way and can only pull, never push
//   life   years out of doors before it is likely to have given way
export const MATTER = {
  oak: { d: 700, pa: 9, mat: 2, burns: true, life: 40 },
  pine: { d: 520, pa: 6, mat: 2, burns: true, life: 16 },
  hazel: { d: 650, pa: 9, mat: 2, burns: true, life: 7 },
  drift: { d: 480, pa: 4, mat: 2, burns: true, life: 14 },
  stone: { d: 2300, pa: 1, mat: 0, life: 900 },
  clay: { d: 1800, pa: 1, mat: 1, tight: true, life: 9 },
  iron: { d: 7800, pa: 90, mat: 7, life: 60 },
  straw: { d: 130, pa: 0.1, mat: 6, burns: true, soft: true, life: 5 },
  wicker: { d: 260, pa: 3, mat: 6, burns: true, life: 6 },
  hide: { d: 900, pa: 4, mat: 21, burns: true, tight: true, soft: true, life: 6 },
  cloth: { d: 400, pa: 3, mat: 24, burns: true, soft: true, life: 4 },
  cord: { d: 500, pa: 12, mat: 6, burns: true, soft: true, life: 5 },
  bone: { d: 1500, pa: 12, mat: 1, life: 120 },
};

// Where somebody lives decides what is lying about and what has to be fetched: price in hours of work for a piece of ordinary size.
export const PLACES = {
  forest: { name: 'the forest', wood: ['oak', 'hazel', 'pine'], pole: 0.4, board: 2, stone: 1.5, woven: 1.6, hide: 3, cloth: 5, clay: 3, thatch: 1.2, drum: 5, ground: 'green' },
  valley: { name: 'the valley', wood: ['pine', 'oak'], pole: 0.8, board: 2.2, stone: 0.6, woven: 1.4, hide: 2.4, cloth: 3.5, clay: 2, thatch: 0.6, drum: 5, ground: 'green' },
  desert: { name: 'the desert', wood: ['drift', 'pine'], pole: 2.6, board: 7, stone: 0.4, woven: 1.1, hide: 1.4, cloth: 2, clay: 1, thatch: 1.4, drum: 12, ground: 'sand' },
  shore: { name: 'the shore', wood: ['drift', 'pine'], pole: 0.6, board: 1.6, stone: 0.5, woven: 1.3, hide: 2.4, cloth: 1.6, clay: 3, thatch: 1, drum: 6, ground: 'sand' },
}; // prettier-ignore

// Large things that lie about when what they belonged to is gone. `panel`: long, wide, thick, and how wide the gaps in it are; the rest say their form.
// Whoever makes something may take one whole in place of a floor, a wall or a roof. what: the name other parts of the game know it by.
export const FINDS = {
  door: { form: 'panel', size: [1.75, 0.85, 0.05], gap: 0, of: 'oak', say: 'an old door' },
  shutter: { form: 'panel', size: [0.95, 0.6, 0.035], gap: 0, of: 'pine', say: 'a shutter' },
  cartside: { form: 'panel', size: [1.7, 0.6, 0.05], gap: 0.07, of: 'pine', say: 'the side of a cart' },
  tailboard: { form: 'panel', size: [1.05, 0.5, 0.04], gap: 0, of: 'oak', say: 'the tailboard of a cart' },
  tabletop: { form: 'panel', size: [1.5, 0.75, 0.045], gap: 0, of: 'oak', say: 'a table top' },
  rack: { form: 'panel', size: [1.6, 0.8, 0.045], gap: 0.05, of: 'hazel', say: 'a drying rack' },
  hurdle: { form: 'panel', size: [1.8, 1.05, 0.05], gap: 0.02, of: 'wicker', say: 'a hurdle' },
  ladder: { form: 'panel', size: [2.4, 0.42, 0.06], gap: 0.2, of: 'pine', say: 'a ladder' },
  bedframe: { form: 'panel', size: [1.85, 0.9, 0.07], gap: 0.12, of: 'pine', say: 'a bed frame' },
  wheel: { form: 'wheel', R: 0.5, of: 'oak', say: 'a cart wheel' },
  smallwheel: { form: 'wheel', R: 0.27, of: 'oak', say: 'a barrow wheel' },
  barrel: { form: 'drum', L: 0.85, R: 0.3, of: 'oak', tight: true, say: 'a barrel' },
  trough: { form: 'half', L: 1.4, R: 0.24, of: 'oak', tight: true, say: 'a trough' },
  sail: { form: 'sheet', size: [2.2, 1.6], of: 'cloth', say: 'a piece of sail' },
  net: { form: 'sheet', size: [2, 1.4], of: 'cord', gap: 0.022, say: 'an old net' },
  cowhide: { form: 'sheet', size: [1.7, 1.3], of: 'hide', say: 'a cowhide' },
  oar: { form: 'pole', L: 2.6, R: 0.026, of: 'pine', say: 'an oar' },
  mast: { form: 'pole', L: 3.4, R: 0.055, of: 'pine', say: 'a mast' },
  shaft: { form: 'pole', L: 2.1, R: 0.035, of: 'oak', say: 'the shaft of a cart' },
  axle: { form: 'pole', L: 1.5, R: 0.045, of: 'oak', say: 'an axle' },
  rib: { form: 'pole', L: 2.3, R: 0.05, of: 'bone', say: "a whale's rib" },
  millstone: { form: 'stone', size: [0.7, 0.14, 0.7], of: 'stone', say: 'a worn millstone' },
}; // prettier-ignore

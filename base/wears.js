// Everybody in a crowd has the same shape: a body, and on it every weapon, hat, beard, hide and garment there is. What somebody does not have the graphics card
// used to work out first and throw away then, three triangles of every four. Here the shape is laid out in lots, the body first, and it is told which lots
// somebody needs, so that only those are drawn (Crowd in crowd.js).
//   lots(g)       puts the triangles of a shape in the order of LOTS; [from, how many corners] for the body and for each lot that is in it
//   needs(row, i) one bit for each lot of which the person in row i has anything
// What of it is really to be seen is still decided corner by corner in pose() of glsl-folk.js, by the same rules; too much here is only wasted, too little would be
// missing. So whoever adds a piece to shape() with a number of its own adds it to a lot, and its rule to has(); hinterland/tests/wears.test.mjs says if they forgot.
// By their number in shape(). In one lot is what few people have, or what somebody has only one of: each lot is one more draw.
export const LOTS = [
  [11, 14, 15], // spear, sword, mace
  [10, 12, 13, 16, 17], // tool, pack, basket, drum
  [20, 21], // helmet, breastplate
  [23, 39], // shields
  [22, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38], // hides, animals' heads, what the wild hang about themselves
  [40, 41, 42, 80], // hair
  [43, 44, 81, 82, 83], // beards
  [45, 46, 47, 48], // hands with fingers
  [50, 51, 52, 53], // what goes round the body
  [54, 55, 56, 57], // on the head
  [58, 59], // the rest of clothes.js
  [60, 61, 62, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79], // finery.js
  [63], // badges, which whole armies have
  [84], // hats (tailoring.js)
  [85, 86, 89], // the hats of a city, its coats, and sleeves
  [87, 88], // wigs and robes
  [96, 97, 98], // a dress: skirt, bodice, sleeves
  [93, 94], // satchels, wallets, rolled-up blankets (bags.js)
];
const { floor } = Math,
  BODY = 9.5, // up to there everybody has it
  LOT = new Map(LOTS.flatMap((l, k) => l.map(b => [b, k]))),
  bits = (v, from, n) => floor(v / 2 ** from) % 2 ** n,
  fract = v => v - floor(v),
  EDGE = 0.002; // the card reckons less exactly than we do: close to a limit both sides of it count

export function lots(g) {
  const I = g.index.array,
    S = g.attributes.aSkin,
    of = LOTS.map(() => []),
    body = [];
  for (let i = 0; i < I.length; i += 3) {
    const b = Math.round(S.getX(I[i])),
      k = LOT.get(b);
    if (b > BODY && k === undefined) throw new Error(`no lot for piece ${b}`);
    (b > BODY ? of[k] : body).push(I[i], I[i + 1], I[i + 2]);
  }
  let at = 0;
  const ranges = [body, ...of].map(l => {
    I.set(l, at);
    at += l.length;
    return [at - l.length, l.length];
  });
  return ranges;
}
// Whether somebody has a piece. o: their numbers, as the attributes of the crowd have them.
export function has(b, o, look = fract(o.seed * 57.31), q = fract(o.seed * 131.7)) {
  const { gear, wear, hood, tall, fit, fitting, hair, fine, rich = 0 } = o;
  if (b < BODY) return true;
  if (fit < -0.5) return b === 23 || b === 39 ? bits(wear, b - 20, 1) > 0 : false;
  if (b < 20) return b - 10 === gear;
  if (b < 40) return bits(wear, b - 20, 1) > 0;
  if (b > 59 && b < 80) return bits(fine, b - 60, 1) > 0;
  if (b > 49 && b < 60) return bits(fit, b - 50, 1) > 0;
  if (b > 95 && b < 99) return bits(rich, 20, 1) > 0;
  if (b > 44 && b < 49) return true;
  if (b > 83 && b < 90) {
    const hat = bits(rich, 10, 4),
      suit = bits(rich, 14, 2),
      robe = bits(rich, 18, 2);
    return b === 84 ? hat > 0 && hat < 6 : b === 85 ? hat > 5 : b === 86 ? suit > 0 : b === 87 ? bits(rich, 16, 2) > 0 : b === 88 ? robe > 0 : suit + robe > 0; // prettier-ignore
  }
  if (b > 92) {
    const bag = bits(fit, 15, 3);
    return b === 93 ? bag === 1 || bag === 2 || bag === 5 : (bag === 3 || bag === 4) && gear !== 2;
  }
  const wild = hood > 4.5,
    cowl = (hood > 0.5 && hood < 1.5) || (hood > 3.5 && hood < 4.5),
    known = hair > 0 && !wild,
    she = bits(fitting, 19, 2);
  if (b < 43 || b === 80) {
    if (bits(fit, 5, 1) || bits(rich, 16, 2) || wear % 2 || [4, 6, 8, 10].some(k => bits(wear, k, 1)))
      return false;
    if (known) {
      const cut = bits(hair, 0, 3);
      return b === (cowl || cut === 2 ? 41 : cut < 2 ? 40 : cut === 3 ? 42 : cut === 4 ? 80 : 0);
    }
    const l = she && !wild && !cowl ? (she > 1 ? 0.7 : look < 0.8 ? look * 0.625 : 0.9) : look;
    return b === (wild ? (l < 0.62 ? 41 : l < 0.88 ? 40 : 42) : cowl || (l > 0.52 && l < 0.86) ? 41 : l < 0.52 ? 40 : 42); // prettier-ignore
  }
  if (known) {
    const chin = bits(hair, 3, 3);
    return !(hood > 1.5 && hood < 3.5) && b === (chin < 1 ? 0 : chin < 3 ? 42 + chin : 78 + chin);
  }
  if (b > 80 || tall < 0.9 || she > 1 || (hood > 1.5 && hood < 3.5)) return false;
  return b === (wild ? (q < 0.25 ? 43 : q < 0.85 ? 44 : 0) : q < 0.36 ? 43 : q < 0.58 ? 44 : 0); // as if nobody's hair spoke against it
}
const o = {};
export function read({ aAt, aDo, aWho, aFit, aLook }, i) {
  const k = i * 4,
    z = aDo[k + 2];
  o.wear = floor((z + 1) / 16);
  o.gear = z - o.wear * 16;
  o.seed = aDo[k + 3];
  o.tall = aAt[k + 3];
  o.hood = aWho[k + 2];
  o.fit = aFit[k];
  o.fitting = aFit[k + 3];
  o.hair = aLook[k];
  o.fine = aLook[k + 1];
  o.rich = aLook[k + 3];
  return o;
}
export function needs(row, i) {
  const o = read(row, i),
    look = fract(o.seed * 57.31),
    q = fract(o.seed * 131.7);
  let n = 0;
  for (let k = 0; k < LOTS.length; k++)
    for (const b of LOTS[k])
      if (
        has(b, o, look, q) ||
        (b > 39 && b < 45 && (has(b, o, look - EDGE, q - EDGE) || has(b, o, look + EDGE, q + EDGE)))
      ) {
        n |= 1 << k;
        break;
      }
  return n;
}

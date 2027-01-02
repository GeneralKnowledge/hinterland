// Those who hang in oil on the walls of the rich, and what their weavers made: painted beforehand by tools/ancestors.mjs, and kept in drawings/ as they are, for a
// phone needs a quarter of a second for each of them. Any rich house may have any of them, and says it comes from them. Only whoever rules now, and those who belong
// to them, are painted in the game itself (artists.js, reigning()).
//   painted({ crowned, she, sand, u, had }, where, line, day)     one of SITTERS as artists.js hangs it: { o, key, by, grand }. had: a Set of those that hang there already
//   woven({ two, sand, u }, where)                                the same, of HANGINGS
//   sits(i)                                                       what the painter has before them: { kind: 'state', k, bs, room }
//   robed(p, { age, set, crown, mate, plain, tone })              somebody in what they were painted in
import { hash } from 'base/random.js';
import { outfit, sexOf, KIT } from 'base/clothes.js';
import { FINERY } from 'base/looks.js';
import { sort } from 'base/stateroom.js';

const { floor, hypot, max } = Math,
  num = key => [...String(key)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 7),
  any = (l, u) => l[floor(u * l.length) % l.length];
// Colours somebody has to pay for (looks.js), as the cloth of a house has them (homes.js): the nearest there is, and never twice the same.
export const OLD = [0x9a1420, 0x1f3a8a, 0x1d6238, 0x5c2280, 0x1c1a20, 0x137070, 0xa83a5e];
const WALLS = { 3: 0x7e2a1f, 4: 0x263a6a, 2: 0x2f5a30, 6: 0x4a2a54, 13: 0x581a24, 7: 0x1f4c4a };
export function near(l) {
  const at = c => [16, 8, 0].map(b => (c >> b) & 255),
    out = [];
  for (const c of l) {
    const [a, b, d] = at(c ?? 0x9a1420);
    out.push(+Object.keys(WALLS).filter(k => !out.includes(+k)).sort((m, n) => { const f = k => { const [x, y, z] = at(WALLS[k]); return hypot(a / (a + b + d + 1) - x / (x + y + z), b / (a + b + d + 1) - y / (x + y + z), d / (a + b + d + 1) - z / (x + y + z)); }; return f(m) - f(n); })[0]); // prettier-ignore
  }
  return out;
}
// Somebody in what they were painted in: a gown to the ground, a mantle, a chain; the crown for who has one. As crowd.js draws them.
export function robed(p, { age, set, crown, mate, plain, tone = 0.35 }) {
  const id = num(p.id),
    she = p.sex ?? sexOf(p),
    young = age < 15,
    { fit } = outfit(id, { trade: 'leader', rank: 1, age, sex: she, set: { ...set, rich: max(plain ? 0.6 : 0.9, set.rich ?? 0), thread: max(3, set.thread ?? 0), motif: set.motif || 1 + (id % 7), marks: 0, hair: she ? 0.7 : set.hair, pieces: plain ? (id % 3 ? FINERY.chain : FINERY.ruff) : ((set.pieces ?? 0) & (FINERY.glasses | FINERY.ruff)) | (young ? 0 : FINERY.mantle | FINERY.chain) | (crown ? FINERY.crown : 0) | (mate ? FINERY.circlet : 0) } }); // prettier-ignore
  fit[0] = (fit[0] | (young || hash(id, 1, 2939) < 0.8 ? KIT.gown : 0)) & ~(KIT.straw | KIT.cap | KIT.kerchief | KIT.coif | KIT.pouch); // prettier-ignore
  return { id, tall: age < 17 ? 0.5 + 0.028 * age : (she ? 0.94 : 1.01) + 0.04 * (hash(id, 2, 2939) - 0.5), folk: 3, tone, hood: 0, fit, gear: -1, wear: 0, work: 0, sit: 0, age, she: !!she }; // prettier-ignore
}
// Forty of them, the last twelve with a crown; as many women as men, and as many before the light of the sand as before that of the wood.
export const SITTERS = Array.from({ length: 40 }, (_, i) => {
  const crowned = i >= 28,
    u = n => hash(i, n, 2941);
  return {
    file: `sat${i}`,
    crowned,
    she: i % 2 === 1,
    sand: (i >> 1) % 2 === 1,
    as: crowned ? ['seated', 'standing'][(i >> 2) % 2] : ['half', 'half', 'seated', 'standing'][(i >> 2) % 4],
    age: floor(26 + 48 * u(1)),
    k: floor(1e6 * u(2)),
  };
});
export const HANGINGS = [
  [['horse'], ['goat'], ['rabbit'], ['horse', 'dog'], ['stag', 'rabbit']],
  [['stag'], ['fox'], ['dog'], ['stag', 'fox'], ['wolf', 'stag']],
].flatMap((l, i) =>
  l.map((beasts, j) => ({ file: `wove${5 * i + j}`, beasts, sand: !i, k: 71 + 13 * i + j })),
);
export function sits(i) {
  const { crowned, she, sand, as, age, k } = SITTERS[i],
    u = n => hash(i, n, 2941),
    [hue, colour] = [any(OLD, u(3)), any(OLD, u(4))],
    set = { rich: 0.6 + 0.4 * crowned, thread: 3, motif: 1 + floor(7 * u(5)), metal: 0, marks: 0, hair: she ? 0.7 : u(6), beard: u(7), form: floor(4 * u(8)), pieces: 0, hue, colour, crown: crowned ? floor(4 * u(9)) : 0 }, // prettier-ignore
    who = robed({ id: `sat ${i}`, sex: +she }, { age, set, plain: !crowned, crown: crowned, tone: (sand ? 0.35 : 0.15) + 0.45 * u(10) }); // prettier-ignore
  return {
    kind: 'state',
    k,
    bs: [who],
    f: {},
    day: null,
    room: { as, crowned, rich: crowned ? 0.9 : 0.35 + 0.3 * u(11), dyes: near([colour, hue]), sign: crowned ? (sand ? 4 : 6) : 0, keen: any(['books', 'stars', 'garden', ...(crowned ? ['arms'] : [])], u(12)), sand }, // prettier-ignore
  };
}
export function painted({ crowned, she, sand, u, had }, where, line, day = null) {
  const all = SITTERS.filter(s => s.crowned === crowned && s.she === she && s.sand === !!sand),
    left = all.filter(s => !had?.has(s.file)),
    s = any(left.length ? left : all, u),
    a = sort({ k: s.k, who: [s], as: s.as }).a;
  had?.add(s.file);
  return { o: { kind: 'state', file: s.file, a, k: s.k, f: {}, day, line }, key: 'ancestors', by: null, grand: { kind: 'painting', a, in: where } }; // prettier-ignore
}
export function woven({ two, sand, u }, where) {
  const { file, k } = any(
    HANGINGS.filter(h => h.beasts.length > 1 === !!two && h.sand === !!sand),
    u,
  );
  return { o: { kind: 'woven', file, a: 0.78, k, f: {}, day: null, line: 'Eleven people wove this, and two of them could not see it any more when it was done' }, key: 'weavers', by: null, grand: { kind: 'tapestry', a: 0.78, in: where } }; // prettier-ignore
}

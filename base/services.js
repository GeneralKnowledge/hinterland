// What those have at their camp who do something for a village, and how they are dressed for it (folkways.js SERVES says what there is and who comes to it).
// Every kind stands on the same piece of ground, on the far side from where they work. A new one: its things here, its words in SERVES.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, THATCH, BURNT, STRAW, IRON } from './stuff.js';
import { stick, rag } from './goods.js';
import { drum } from './homestead.js';
import { KIT, dyed } from './clothes.js';
import { WEAR, GEAR } from './crowd.js';
import { FINERY } from './looks.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  pale = { mat: DAUB, ...no },
  reed = { mat: STRAW, ...no },
  iron = { mat: IRON, ...no },
  { sin, cos } = Math,
  WHERE = 3.05, // which way from the fire
  chance = (i, q) => hash(i, q, 2047),
  spot = (a, r) => [sin(a) * r, cos(a) * r],
  sheet = (b, l, o) => b.hex([...l, ...l.map(([x, y, z]) => [x, y + 0.025, z])], { ...o, solid: false }),
  posts = (b, h, l, tall, r = 0.06) =>
    l.forEach(([x, z]) => drum(b, [x, h(x, z) - 0.3, z], [x, h(x, z) + tall, z], r, w, 6));

// services[what](b, h): drawn with a Mason; h(x, z) is how high the ground is
export const services = {
  // boards on trunks, a cloth behind that has been several other things, and faces on sticks waiting for whoever puts them on
  play(b, h) {
    const [x, z] = spot(WHERE, 15.5),
      y = h(x, z);
    for (const u of [-1.7, 1.7])
      for (const v of [-0.9, 0.9]) {
        const low = h(x + u, z + v) - 0.3;
        b.block(x + u, low, z + v, 0.35, y + 0.55 - low, 0.35, w);
      }
    for (let i = 0; i < 9; i++) b.block(x - 1.8 + 0.45 * i, y + 0.55, z, 0.42, 0.07, 2.4, w);
    posts(b, h, [[x - 2, z - 1.25], [x + 2, z - 1.25]], 3, 0.055); // prettier-ignore
    stick(b, [x - 2.1, y + 2.95, z - 1.25], [x + 2.1, y + 2.95, z - 1.25], 0.035, w);
    for (let i = 0; i < 6; i++) {
      const u = x - 2 + 0.68 * i,
        fold = 0.12 * (i % 2);
      sheet(b, [[u, y + 2.93, z - 1.25], [u + 0.64, y + 2.93, z - 1.25], [u + 0.7, y + 0.66, z - 1.12 - fold], [u - 0.02, y + 0.66, z - 1.22 + fold]], rag(i * 3 + 1)); // prettier-ignore
    }
    for (let i = 0; i < 4; i++) {
      const u = x - 1.5 + i,
        dark = { mat: BURNT, ...no };
      stick(b, [u, y + 0.6, z - 0.95], [u, y + 1.75, z - 1], 0.02, w);
      drum(b, [u, y + 1.74, z - 0.97], [u, y + 1.74, z - 0.91], 0.16, i % 2 ? pale : rag(i * 5 + 2), 9);
      for (const s of [-1, 1])
        b.block(u + 0.055 * s, y + 1.76, z - 0.9, 0.04, 0.03 + 0.03 * (i % 2), 0.03, dark);
      b.block(u, y + 1.64 + 0.02 * (i % 3), z - 0.9, 0.11, 0.025, 0.03, dark);
    }
    // and trunks for whoever comes to watch them practise
    for (let i = 0; i < 3; i++) {
      const [u, v] = [x - 1.4 + 1.4 * i, z + 3 + 0.3 * chance(i, 1)];
      b.block(u, h(u, v) - 0.05, v, 1.1, 0.42, 0.34, { ...w, yaw: 0.2 * chance(i, 2) });
    }
  },
  // two biers, spades stood in the earth, and boards already cut
  bury(b, h) {
    for (const k of [0, 1]) {
      const [x, z] = spot(WHERE - 0.12 + 0.17 * k, 15.5),
        y = h(x, z);
      for (const s of [-0.3, 0.3]) {
        stick(b, [x + s, y + 0.45, z - 1.35], [x + s, y + 0.45, z + 1.35], 0.035, w);
        for (const v of [-0.8, 0.8]) stick(b, [x + s, y - 0.1, z + v], [x + s, y + 0.45, z + v], 0.03, w);
      }
      for (let i = 0; i < 6; i++) b.block(x, y + 0.45, z - 0.85 + 0.34 * i, 0.68, 0.04, 0.14, w);
      if (k) sheet(b, [[x - 0.42, y + 0.52, z - 1], [x + 0.42, y + 0.52, z - 1], [x + 0.42, y + 0.52, z + 1], [x - 0.42, y + 0.52, z + 1]], rag(9)); // prettier-ignore
    }
    for (let i = 0; i < 4; i++) {
      const [x, z] = spot(WHERE + 0.24 + 0.035 * i, 15.2),
        y = h(x, z);
      stick(b, [x, y + 0.1, z], [x + 0.1 * chance(i, 3), y + 1.25, z + 0.05], 0.022, w);
      b.block(x, y - 0.1, z, 0.2, 0.3, 0.04, { ...iron, yaw: 0.4 * i });
    }
    const [x, z] = spot(WHERE - 0.32, 15.8);
    for (let i = 0; i < 7; i++)
      b.block(x, h(x, z) + 0.06 * i, z, 0.5, 0.05, 2, { ...w, yaw: 0.06 * chance(i, 4) });
  },
  // beds of straw in a row under one cloth, a bucket to each, and herbs drying over them
  heal(b, h) {
    const [x, z] = spot(WHERE, 15.5),
      y = h(x, z);
    posts(b, h, [-2.3, 0, 2.3].map(u => [x + u, z - 1.1]), 2.3); // prettier-ignore
    posts(b, h, [-2.3, 0, 2.3].map(u => [x + u, z + 1.1]), 1.7); // prettier-ignore
    for (const u of [x - 2.4, x])
      sheet(b, [[u, y + 2.3, z - 1.2], [u + 2.4, y + 2.3, z - 1.2], [u + 2.4, y + 1.7, z + 1.2], [u, y + 1.7, z + 1.2]], pale); // prettier-ignore
    for (let i = 0; i < 4; i++) {
      const u = x - 1.75 + 1.15 * i;
      b.block(u, h(u, z) - 0.02, z, 0.75, 0.16, 1.8, { ...reed, yaw: 0.04 * i });
      sheet(b, [[u - 0.36, y + 0.2, z - 0.3], [u + 0.36, y + 0.2, z - 0.3], [u + 0.36, y + 0.17, z + 0.85], [u - 0.36, y + 0.17, z + 0.85]], i % 2 ? pale : rag(i * 4 + 1)); // prettier-ignore
      drum(b, [u + 0.5, y, z + 0.8], [u + 0.5, y + 0.26, z + 0.8], 0.12, w, 8);
    }
    for (let i = 0; i < 9; i++)
      drum(b, [x - 2 + 0.5 * i, y + 2.12, z - 1.05], [x - 2 + 0.5 * i, y + 1.84, z - 1.02], 0.055, rag(i % 2 ? 6 : 12), 5); // prettier-ignore
  },
  // one seat higher than the two before it, and a stick across the way between them
  judge(b, h) {
    const [x, z] = spot(WHERE, 15.5),
      y = h(x, z);
    b.block(x, y - 0.1, z, 1.7, 0.6, 1.3, { mat: STONE, yaw: 0.1 });
    b.block(x, y + 0.5, z - 0.2, 0.7, 0.42, 0.5, w);
    b.block(x, y + 0.9, z - 0.45, 0.8, 0.95, 0.09, w);
    for (const s of [-1.5, 1.5]) b.block(x + s, h(x + s, z + 2.1) - 0.05, z + 2.1, 0.5, 0.42, 0.45, w);
    posts(b, h, [[x, z + 1.6], [x, z + 2.7]], 0.9, 0.045); // prettier-ignore
    stick(b, [x, y + 0.85, z + 1.5], [x, h(x, z + 2.7) + 0.85, z + 2.8], 0.03, w);
  },
  // a platform on four legs, with a ladder, from which one sees who comes
  guard(b, h) {
    const [x, z] = spot(WHERE, 16.5),
      y = h(x, z);
    posts(b, h, [-0.8, 0.8].flatMap(u => [-0.8, 0.8].map(v => [x + u, z + v])), 3.7, 0.09); // prettier-ignore
    b.block(x, y + 2.8, z, 1.9, 0.09, 1.9, w);
    for (const [A, B] of [
      [
        [-0.85, -0.85],
        [0.85, -0.85],
      ],
      [
        [-0.85, -0.85],
        [-0.85, 0.85],
      ],
      [
        [0.85, -0.85],
        [0.85, 0.85],
      ],
    ])
      // prettier-ignore
      stick(b, [x + A[0], y + 3.6, z + A[1]], [x + B[0], y + 3.6, z + B[1]], 0.04, w);
    for (const s of [-0.24, 0.24]) stick(b, [x + s, y - 0.1, z + 1.75], [x + s, y + 3, z + 0.95], 0.04, w);
    for (let i = 0; i < 8; i++) {
      const [up, back] = [y + 0.3 + 0.34 * i, z + 1.65 - 0.09 * i];
      stick(b, [x - 0.27, up, back], [x + 0.27, up, back], 0.026, w);
    }
    drum(b, [x + 0.6, y + 2.9, z - 0.6], [x + 0.6, y + 3.2, z - 0.6], 0.13, iron, 8); // something to beat on
  },
  // bundles of straw, and a piece of roof on no house, to try it out on
  build(b, h) {
    const [x, z] = spot(WHERE, 15.5),
      y = h(x, z);
    for (let i = 0; i < 9; i++) {
      const [u, up] = i < 5 ? [i - 2, 0.2] : [i - 6.5, 0.55];
      drum(b, [x - 2.2 + 0.42 * u, y + up, z - 0.6], [x - 2.2 + 0.42 * u, y + up, z + 0.7], 0.2, reed, 7);
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++)
        stick(b, [x + 0.3 + 0.7 * i, y - 0.2, z + 1.2 * s], [x + 0.3 + 0.7 * i, y + 1.75, z - 0.08 * s], 0.045, w); // prettier-ignore
    for (let k = 0; k < 4; k++) {
      // each layer over the one below it, hanging down the slope
      const low = [y + 0.12 + 0.36 * k, z + 1.2 - 0.27 * k],
        l = 2.5 - 0.35 * (k === 3),
        p = [[x + 0.1, ...low], [x + 0.1 + l, ...low], [x + 0.1 + l, low[0] + 0.6, low[1] - 0.45], [x + 0.1, low[0] + 0.6, low[1] - 0.45]]; // prettier-ignore
      b.hex([...p, ...p.map(([a, c, d]) => [a, c + 0.1, d + 0.09])], { mat: THATCH, ...no });
    }
    stick(b, [x + 0.1, y + 1.72, z], [x + 2.6, y + 1.72, z], 0.045, w);
  },
  // a string on sticks round a bowl of black water: whoever wants to know something steps over it
  foretell(b, h) {
    const [x, z] = spot(WHERE, 15.5),
      l = Array.from({ length: 9 }, (_, i) => [x + 1.7 * sin(i * 0.698), z + 1.7 * cos(i * 0.698)]);
    posts(b, h, l, 0.8, 0.028);
    l.forEach(([X, Z], i) => {
      const [U, V] = l[(i + 1) % 9];
      if (i) stick(b, [X, h(X, Z) + 0.72, Z], [U, h(U, V) + 0.72, V], 0.011, reed);
    });
    drum(b, [x, h(x, z) - 0.2, z], [x, h(x, z) + 0.34, z], 0.42, { mat: STONE, ...no }, 9);
    drum(b, [x, h(x, z) + 0.33, z], [x, h(x, z) + 0.36, z], 0.31, iron, 9);
  },
}; // whoever listens at doors for others has nothing there that shows it

// How they are dressed who do it: d as attired() in camps.js has it, { kit, main, trim, look, o }, changed here. first: whoever speaks for them.
const HEAD = KIT.cowl | KIT.kerchief | KIT.straw | KIT.cap,
  ON = WEAR.helmet | WEAR.feathers | WEAR.skull;
export function served(d, what, id, first) {
  const h = k => hash(id, k, 2048),
    { o } = d,
    put = (bits, colour) => (d.look = [d.look[0] ?? 0, (d.look[1] ?? 0) | bits, colour ?? d.look[2] ?? 0x7a2a20, d.look[3] ?? 0]), // prettier-ignore
    of = l => l[Math.floor(h(3) * l.length)],
    bare = () => ((o.worn = (o.worn ?? 0) & ~ON), (o.hood = 0));
  if (what === 'foretell' && first) return void put(FINERY.circlet, 0xb8a35c);
  if (!first && h(1) > 0.55) return; // the others have come as they are
  if (what === 'play') {
    d.kit &= ~HEAD;
    bare();
    put(h(2) < 0.5 ? FINERY.plume : FINERY.ruff, of([0x8a2028, 0x1f6a68, 0x7a4f8a, 0xa86f1c]));
    d.main = dyed(of([0x8c4a2c, 0x3a6a5a, 0x7a3a5a, 0x9a7a30]));
  } else if (what === 'heal') {
    d.kit = (d.kit & ~(HEAD | KIT.leather)) | KIT.apron | KIT.kerchief;
    d.trim = dyed(0xbfb7a2);
    bare();
  } else if (what === 'bury') {
    d.kit |= KIT.gown | KIT.rope;
    [d.main, d.trim] = [dyed(0x24211f), dyed(0x3a3330)];
  } else if (what === 'judge') {
    d.kit = (d.kit & ~(KIT.shawl | KIT.cowl | KIT.kerchief)) | KIT.gown;
    d.main = dyed(0x3a2024);
    if (first) put(FINERY.ruff | FINERY.chain);
  } else if (what === 'guard') {
    o.gear = GEAR.spear;
    put(FINERY.spaulder);
  } else if (what === 'build') {
    d.kit = (d.kit & ~HEAD) | KIT.straw | KIT.apron | KIT.leather;
    bare();
  }
}

// How kept animals deal with each other: geese in a line behind their gander, cows that lick a neighbour or push it off its grass, pigs in a heap,
// goats that rear up and butt, a cock that calls his hens to what he found. It only says what each should be doing now (b.act); farmyard.js does it.
//
// What is known of the real ones, and what became of it here:
//   Cows have an order that hardly changes, push each other from food, lick a companion's neck, and rest at the same time (msdvetmanual.com, social
//   behavior of cattle). So the higher one takes the place of the lower, two that are near lick, and most of them lie down together.
//   Sheep spread out to graze, do as the others do, and pack together and look when something comes, then run as one (the same, of sheep).
//   Pigs dig with the snout for most of the day, greet with grunts and snout to snout, and sleep in a heap (humaneworld.org, about pigs).
//   A gander gives his family its place among the others, and a family beats a pair (pmc.ncbi.nlm.nih.gov/articles/PMC3188398): he goes first, stands
//   between them and whoever comes, and afterwards they all cry over it with their necks out.
//   Goats, donkeys, hens, dogs and cats: as anybody can see them do it.
import { KINDS } from './bodies.js';
import { wrap } from './kin.js';

const FAMILY = { ox: 'cow', cock: 'hen' }, // who counts itself among whom
  HOUSE = new Set(['hen', 'goose', 'cat', 'chick']); // those that keep to the others of their own house
const any = l => l[Math.floor(Math.random() * l.length)],
  some = (a, b) => a + (b - a) * Math.random(),
  far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  facing = (a, b) => Math.atan2(a.x - b.x, a.z - b.z), // the way from a to b
  // a point so far in front of an animal and to its right
  by = (b, front, right) => [
    b.x - Math.sin(b.yaw) * front + Math.cos(b.yaw) * right,
    b.z - Math.cos(b.yaw) * front - Math.sin(b.yaw) * right,
  ],
  head = b => (-KINDS[b.kind].neck[2] + 0.42 * KINDS[b.kind].tall) * b.size, // how far in front of its middle its head is
  wide = b => KINDS[b.kind].wide * b.size;
const go = (b, [x, z], o = {}) => (b.act = { x, z, ...o }),
  still = (b, o = {}) => (b.act = { x: b.x, z: b.z, yaw: b.yaw, ...o });

// One behind the other: each goes to where the one before it has just been. abreast: how many go side by side.
const file = (l, gap, v, abreast = 1) =>
  l.forEach((b, i) => {
    if (!i) return;
    const p = l[Math.max(0, i - abreast)],
      d = far(p, b),
      w = Math.min(v * 2.2, p.v + (d - gap) * 1.4);
    if (w > 0.12) go(b, [p.x, p.z], { v: w });
    else still(b, { yaw: facing(b, p) });
  });
// All go to the next place, the first of them in front. True as long as they are on their way.
const move = (G, l, C, { gap, v, abreast }) => {
  const [lead] = l;
  if (G.t < 0 || Math.hypot(lead.x - G.at[0], lead.z - G.at[1]) < 0.7) return false;
  // it waits for those who dawdle
  const last = l[l.length - 1];
  if (far(lead, last) > gap * l.length * 1.6 + 2.5) still(lead, { low: 0, look: 0.5 });
  else go(lead, G.at, { v });
  file(l, gap, v, abreast);
  return true;
};
// across: over to the other side, so that it is a walk worth watching
const place = (G, C, across) => {
  const a = across
      ? Math.atan2(C.home[0] - G.at[0], C.home[1] - G.at[1]) + some(-0.9, 0.9)
      : Math.random() * 6.28,
    r = C.roam * (0.35 + 0.6 * Math.random());
  G.at = [C.home[0] + Math.sin(a) * r, C.home[1] + Math.cos(a) * r];
};
const near = (l, b, r) => l.filter(o => o !== b && !o.act && far(o, b) < r);
// Two of them do something together until its time is over: one of DUETS below.
const duet = (G, l, dt, C) => {
  const P = G.pair;
  if (!P) return;
  const { a, b } = P;
  // their time together begins when the one has come to the other
  if (SIT.has(P.of) && !P.met) {
    if ((P.late = (P.late ?? 0) + dt) > 14) return void (G.pair = null);
    if (a.there) P.met = true;
    else P.t = -dt;
  }
  if (
    (P.t += dt) > P.long ||
    !l.includes(a) ||
    !l.includes(b) ||
    far(a, b) > P.far ||
    DUETS[P.of](a, b, P, C) === false
  )
    G.pair = null;
};
const begin = (G, of, a, b, long, max = 9) =>
  (G.pair = {
    of,
    a,
    b,
    t: 0,
    long,
    far: max,
    side: Math.sign(wrap(facing(b, a) - b.yaw) || 1) > 0 ? -1 : 1,
  });
const SIT = new Set(['lick', 'nibble', 'lean', 'greet']);
const DUETS = {
  // a licks b's neck, and b holds still for it
  lick(a, b, P) {
    const [nx, nz] = by(b, head(b) * 0.72, 0),
      out = P.side * (head(a) + wide(b) * 0.35),
      yaw = b.yaw + (P.side * Math.PI) / 2;
    go(a, [nx + Math.cos(b.yaw) * out, nz - Math.sin(b.yaw) * out], {
      yaw,
      v: a.H.walk * 1.1,
      touch: true,
      low: 0.16 + 0.07 * Math.sin(P.t * 5.5),
      turn: 0.12 * Math.sin(P.t * 2.7),
    });
    still(b, { low: 0.3, touch: true, turn: 0.18 * -P.side });
  },
  // the higher one wants the grass where the lower one stands
  oust(a, b, P) {
    if (!P.at) P.at = [b.x, b.z];
    const d = far(a, b);
    if (!P.gone && d > wide(a) + head(a) + 0.5)
      go(a, [b.x, b.z], { v: a.H.walk * 1.5, low: 0.55, turn: 0.2 * Math.sin(P.t * 6) });
    else {
      P.gone ??= P.t;
      const w = facing(a, { x: P.at[0], z: P.at[1] });
      go(b, [P.at[0] - Math.sin(w + 0.4) * 4.2, P.at[1] - Math.cos(w + 0.4) * 4.2], { v: b.H.walk * 2.2 });
      go(a, P.at, { v: a.H.walk, low: 1 });
      if (P.t > P.gone + 5) return false;
    }
  },
  // side by side, head to tail, each at the other's withers
  nibble(a, b, P) {
    const [x, z] = by(b, head(b) * 1.25, P.side * wide(b) * 2.1);
    go(a, [x, z], {
      yaw: b.yaw + Math.PI,
      touch: true,
      low: 0.36 + 0.03 * Math.sin(P.t * 11),
      turn: P.side * -0.42,
    });
    still(b, { low: 0.36 + 0.03 * Math.sin(P.t * 10 + 2), touch: true, turn: P.side * -0.42 });
  },
  // side by side, one with its head over the other's back
  lean(a, b, P) {
    const [x, z] = by(b, -0.12 * head(b), P.side * wide(b) * 2.15);
    go(a, [x, z], { yaw: b.yaw + P.side * 0.45, touch: true, low: 0.12 });
    still(b, { low: 0.3, touch: true });
  },
  // snout to snout
  greet(a, b, P, C) {
    const w = facing(b, a),
      r = (head(a) + head(b)) * 1.02;
    go(a, [b.x - Math.sin(w) * r, b.z - Math.cos(w) * r], {
      yaw: w + Math.PI,
      touch: true,
      low: 0.28 + 0.05 * Math.sin(P.t * 7),
    });
    still(b, { yaw: w, low: 0.3 + 0.05 * Math.sin(P.t * 6 + 1), touch: true });
    if (a.there && !P.said) P.said = C.say(b.kind, b) ?? true;
  },
  // two goats: they rear up and come down head to head, some rounds of it, and one has had enough
  butt(a, b, P, C) {
    P.mid ??= [(a.x + b.x) / 2, (a.z + b.z) / 2, facing(a, b)];
    const [x, z, w] = P.mid,
      ready = (P.ready ??= 0),
      k = ready ? ((P.t - ready) % 2.6) / 2.6 : 0, // up, down on each other, back
      up = k < 0.42 ? Math.sin((k / 0.42) * 1.57) : k < 0.5 ? 1 - (k - 0.42) / 0.08 : 0,
      gap = head(a) * (k > 0.38 && k < 0.62 ? 0.92 : 1.5);
    for (const [q, s] of [
      [a, 1],
      [b, -1],
    ])
      go(q, [x + s * Math.sin(w) * gap, z + s * Math.cos(w) * gap], {
        yaw: s > 0 ? w : w + Math.PI,
        touch: true,
        slide: ready ? 9 : 3,
        tip: 0.72 * up,
        low: up > 0.1 ? 0.12 : k > 0.38 && k < 0.7 ? 0.62 : 0.2,
        v: q.H.walk * 1.3,
      });
    if (!ready && a.there && b.there) P.ready = P.t;
    if (!ready && P.t > 9) return false;
    const n = ready ? Math.floor((P.t - ready) / 2.6 + 0.52) : 0;
    if (n > (P.n ?? 0)) {
      P.n = n;
      C.say('knock', a);
    }
    if (P.n > P.rounds) {
      b.fear = { x: a.x, z: a.z, t: 1.1 }; // enough
      return false;
    }
  },
  // one hen goes for another, who makes room
  peck(a, b, P, C) {
    if (far(a, b) > 0.34) go(a, [b.x, b.z], { v: a.H.walk * 3.4, low: 0.25 });
    else {
      b.fear = { x: a.x, z: a.z, t: 0.7 };
      C.say('hen', b);
      return false;
    }
  },
  // a bow, and off they go; then the other way round
  play(a, b, P, C) {
    const k = P.t % 7,
      [q, r] = P.t % 14 < 7 ? [a, b] : [b, a]; // r runs
    if (k < 1.5) {
      go(q, by(r, 1.25, 0), {
        yaw: facing(q, r),
        v: 2.4,
        tip: q.there || k > 0.7 ? -0.42 : 0,
        wag: 0.1 * Math.sin(P.t * 21),
      });
      still(r, { yaw: facing(r, q), wag: 0.09 * Math.sin(P.t * 19) });
      if (!P.said && k > 0.7) P.said = C.say('bark', q) ?? true;
      return;
    }
    P.way ??= Math.random() * 6.28;
    const w = P.way + P.t * 1.15,
      R = 3.2 + 1.2 * Math.sin(P.t * 0.9);
    go(r, [C.home[0] + Math.sin(w) * R, C.home[1] + Math.cos(w) * R], { v: 4.6 });
    go(q, [r.x, r.z], { v: far(q, r) > 1.2 ? 5 : 3 });
  },
};

const HABITS = {
  goose(G, l, dt, C) {
    const lead = l[0],
      T = C.danger(lead, 5.2);
    if (l.length < 2) return;
    if (T && G.do !== 'face' && !(G.brave > 0)) [G.do, G.t, G.said] = ['face', 6, 0];
    G.brave = (G.brave ?? 0) - dt;
    if (G.do === 'face') {
      // he goes towards them, neck out and low, hissing, and the others stand behind him
      if (!T || G.t < 0) [G.do, G.t, G.brave, G.said] = ['cry', 3.4, 22, 0];
      else {
        const w = facing(lead, T);
        if ((G.said -= dt) < 0) {
          G.said = some(1.1, 2);
          C.say('hiss', lead);
        }
        const d = far(lead, T);
        go(lead, d > 2.3 ? [lead.x - Math.sin(w), lead.z - Math.cos(w)] : [lead.x, lead.z], { yaw: w, low: 0.58, v: 0.7, turn: 0.1 * Math.sin(G.t * 5) }); // prettier-ignore
        l.slice(1).forEach((b, i) => {
          const s = (i % 2 ? 1 : -1) * 0.3 * (1 + Math.floor(i / 2)),
            back = 0.65 + 0.22 * Math.floor(i / 2);
          go(b, [lead.x + Math.sin(w) * back + Math.cos(w) * s, lead.z + Math.cos(w) * back - Math.sin(w) * s], { yaw: facing(b, T), low: 0, v: 1.1 }); // prettier-ignore
        });
        return;
      }
    }
    if (G.do === 'cry') {
      if (G.t < 0) G.do = 'graze';
      else {
        if ((G.said -= dt) < 0) {
          G.said = some(0.5, 1);
          C.say('goose', any(l));
        }
        const x = l.reduce((v, b) => v + b.x / l.length, 0),
          z = l.reduce((v, b) => v + b.z / l.length, 0);
        l.forEach((b, i) => go(b, [x + (b.x - x) * Math.min(1, 0.62 / (Math.hypot(b.x - x, b.z - z) || 1)), z + (b.z - z) * Math.min(1, 0.62 / (Math.hypot(b.x - x, b.z - z) || 1))], { yaw: facing(b, { x, z }), low: 0.5 + 0.12 * Math.sin(G.t * 9 + i * 2), v: 0.9 })); // prettier-ignore
        return;
      }
    }
    if (G.do === 'walk') {
      if (move(G, l, C, { gap: 0.62, v: 0.5 })) return;
      [G.do, G.t] = ['graze', some(9, 22)];
    }
    if (G.t < 0 || !G.do) {
      place(G, C, true);
      [G.do, G.t] = ['walk', 34];
      return;
    }
    // they crop the grass close together, and one of them has its neck up; they take turns
    const up = l[Math.floor(G.age / 7) % l.length];
    for (const b of l) b.about = [lead.x, lead.z, 0.8 + 0.22 * l.length];
    lead.about = [...G.at, 1];
    if (l.length > 2) still(up, { low: 0, turn: 0.8 * Math.sin(G.age * 0.9) });
  },
  cow(G, l, dt, C) {
    l.sort((a, b) => b.size * (b.kind === 'ox' ? 1.1 : 1) - a.size * (a.kind === 'ox' ? 1.1 : 1)); // the order among them
    if (G.do === 'walk') {
      if (l.length > 1 && move(G, l, C, { gap: 2.5, v: 0.62 })) return;
      [G.do, G.t] = ['graze', some(45, 95)];
    }
    if (G.do === 'lie') {
      if (G.t < 0) [G.do, G.t] = ['graze', some(45, 95)];
      else
        for (const b of l) {
          // most of them, one after the other, and up again in the same way
          const s = b.seed;
          if (s < 0.82 && G.long - G.t > 9 * s && G.t > 6 * s)
            still(b, { lie: 1, low: 0.1, turn: 0.25 * Math.sin(G.age * 0.25 + s * 9) });
          else b.about = [...G.at, 3];
        }
      if (G.do === 'lie') return;
    }
    if (G.t < 0 || !G.do) {
      const lie = G.do && Math.random() < 0.5;
      if (!lie) place(G, C);
      [G.do, G.t] = lie ? ['lie', (G.long = some(50, 100))] : ['walk', 40];
      G.pair = null;
      return;
    }
    // grass on, more or less all the same way
    for (const b of l) b.about = [...G.at, Math.min(C.roam * 0.6, 2 + l.length)];
    duet(G, l, dt, C);
    if (!G.pair && (G.next -= dt) < 0) {
      G.next = some(5, 14);
      const a = any(l),
        o = near(l, a, 8);
      if (!o.length) return;
      const b = any(o);
      if (Math.random() < 0.62) begin(G, 'lick', a, b, 24, 10);
      else begin(G, 'oust', ...(l.indexOf(a) < l.indexOf(b) ? [a, b] : [b, a]), 16, 12);
    }
  },
  sheep(G, l, dt, C) {
    const T = C.danger(l[0], 9);
    if (T && l.length > 1 && !(G.calm > 0)) {
      // all heads up, close together, and looking at it
      const x = l.reduce((v, b) => v + b.x / l.length, 0),
        z = l.reduce((v, b) => v + b.z / l.length, 0),
        r = 0.45 * Math.sqrt(l.length);
      G.stare = (G.stare ?? 0) + dt;
      if (G.stare > 11) [G.calm, G.stare] = [16, 0]; // it does nothing: they go on eating
      for (const b of l) {
        const d = Math.hypot(b.x - x, b.z - z) || 1,
          k = Math.min(1, r / d);
        go(b, [x + (b.x - x) * k, z + (b.z - z) * k], { yaw: facing(b, T), low: 0, v: 1 });
      }
      return;
    }
    G.calm = (G.calm ?? 0) - dt;
    if (G.do === 'walk') {
      if (l.length > 1 && move(G, l, C, { gap: 0.95, v: 0.65, abreast: 2 })) return;
      [G.do, G.t] = ['graze', some(30, 70)];
    }
    if (G.t < 0 || !G.do) {
      place(G, C);
      [G.do, G.t] = ['walk', 26];
      return;
    }
    for (const b of l) b.about = [...G.at, 1.2 + 0.7 * Math.sqrt(l.length)];
  },
  goat(G, l, dt, C) {
    duet(G, l, dt, C);
    // up against a tree for its leaves
    for (const b of l) {
      const U = b.up;
      if (!U) continue;
      if ((U.t -= dt) < 0 || b.act) b.up = null;
      else {
        const w = facing(b, U),
          r = U.r + head(b) * 0.95;
        go(b, [U.x + Math.sin(U.way) * r, U.z + Math.cos(U.way) * r], { yaw: U.way, v: 0.9, touch: true, ...(b.there ? { tip: 0.95, low: 0.02 + 0.05 * Math.sin(U.t * 5), turn: 0.25 * Math.sin(U.t * 1.7) } : { yaw: w }) }); // prettier-ignore
      }
    }
    if (G.pair || (G.next -= dt) > 0) return;
    G.next = some(5, 13);
    const a = any(l),
      o = near(l, a, 7);
    if (a.act) return;
    if (o.length && Math.random() < 0.6) {
      begin(G, 'butt', a, any(o), 30, 9);
      G.pair.rounds = 1 + Math.floor(3 * Math.random());
      return;
    }
    const t = C.trunks?.(a.x, a.z, 9)[0];
    if (t) a.up = { x: t.x, z: t.z, r: 0.12 + (t.r ?? 0.25), way: facing(a, t), t: some(14, 24) };
  },
  donkey(G, l, dt, C) {
    duet(G, l, dt, C);
    for (const b of l) b.about = [...(G.at ?? C.home), 2 + l.length];
    if (G.t < 0) {
      place(G, C);
      G.t = some(40, 80);
    }
    if (G.pair || (G.next -= dt) > 0) return;
    G.next = some(8, 20);
    const a = any(l),
      [b] = near(l, a, 9);
    if (b) begin(G, Math.random() < 0.55 ? 'nibble' : 'lean', a, b, some(18, 34), 11);
  },
  pig(G, l, dt, C) {
    if (C.night || G.do === 'heap') {
      // on their side in a row, back to belly, every other one the other way round
      if (!C.night && G.t < 0) [G.do, G.t] = ['root', some(40, 80)];
      else {
        const [x, z, w] = (G.heap ??= [l[0].x, l[0].z, l[0].yaw]);
        let s = 0;
        l.forEach((b, i) => {
          const row = Math.floor(i / 5);
          s = i % 5 ? s + (i % 2 ? 1 : 1) * wide(b) * 1.5 : 0;
          const c = s - Math.min(l.length, 5) * 0.14;
          go(b, [x + Math.cos(w) * c + Math.sin(w) * row * 1.05, z - Math.sin(w) * c + Math.cos(w) * row * 1.05], { yaw: i % 2 ? w + Math.PI + 0.2 * b.seed : w - 0.25 * b.seed, touch: true, v: 0.9, ...(b.there ? { lie: 1, low: 0.42, turn: 0.3 * (b.seed - 0.5) + (Math.sin(G.age * 0.7 + b.seed * 40) > 0.985 ? 0.3 : 0) } : { low: 0.35 }) }); // prettier-ignore
        });
        return;
      }
    }
    G.heap = null;
    duet(G, l, dt, C);
    if (G.t < 0 || !G.do) {
      place(G, C);
      const heap = G.do && l.length > 1 && Math.random() < 0.45;
      [G.do, G.t] = heap ? ['heap', some(45, 90)] : ['root', some(40, 80)];
      return;
    }
    // the sow leads, and the others dig along behind her
    l.forEach((b, i) => (b.about = i ? [l[0].x, l[0].z, 1.5 + 0.4 * l.length] : [...G.at, 2.5]));
    if (G.pair || (G.next -= dt) > 0) return;
    G.next = some(6, 15);
    const a = any(l),
      [b] = near(l, a, 6);
    if (b) begin(G, Math.random() < 0.7 ? 'greet' : 'oust', a, b, 9, 8);
  },
  hen(G, l, dt, C) {
    const cock = l.find(b => b.kind === 'cock'),
      hens = l.filter(b => b.kind === 'hen');
    if (G.do === 'call' && cock && G.t > 0) {
      // he has found something, says so, and lets them have it
      if ((G.said = (G.said ?? 0) - dt) < 0) {
        G.said = some(0.7, 1.3);
        C.say('hen', cock);
      }
      still(cock, { low: 0.62 + 0.3 * Math.sin(G.t * 15) });
      const [x, z] = by(cock, 0.3, 0);
      hens.forEach((b, i) => {
        const a = cock.yaw + 1.1 * (i - (hens.length - 1) / 2) + Math.PI,
          p = { x: x + Math.sin(a) * -0.24, z: z + Math.cos(a) * -0.24 };
        go(b, [p.x, p.z], { yaw: facing(b, { x, z }), v: 1.5, low: b.there ? 1 : 0, touch: true });
      });
      return;
    }
    if (G.do === 'dust' && G.t > 0) {
      // a bath in the dust, for some of them
      const [x, z] = G.spot;
      G.who.forEach((b, i) => {
        if (!l.includes(b)) return;
        const shake = Math.sin(G.t * 1.3 + i * 2) > 0.1 ? 1 : 0;
        go(b, [x + Math.sin(i * 2.1) * 0.21, z + Math.cos(i * 2.1) * 0.21], { yaw: i * 2.1 + 0.6, v: 0.7, touch: true, ...(b.there ? { lie: 1, low: 0.35, wag: 0.16 * shake * Math.sin(G.t * 24 + i), roll: 0.22 * shake * Math.sin(G.t * 17 + i) } : {}) }); // prettier-ignore
      });
    } else G.do = null;
    duet(G, l, dt, C);
    if (cock && !cock.act) for (const b of hens) b.about ??= [cock.x, cock.z, 2.6];
    if (cock && !G.pair && Math.sin(G.age * 0.4) > 0.2 && !(cock.v > 0.1))
      still(cock, { low: 0, turn: 0.7 * Math.sin(G.age * 1.3) }); // he keeps watch
    if (G.pair || G.do || (G.next -= dt) > 0 || !hens.length) return;
    G.next = some(4, 11);
    const k = Math.random();
    if (cock && k < 0.32) [G.do, G.t] = ['call', some(5, 8)];
    else if (k < 0.62) {
      const b = any(hens);
      [G.do, G.t, G.spot, G.who] = ['dust', some(16, 30), [b.x, b.z], [b, ...near(hens, b, 3).slice(0, 2)]];
    } else if (hens.length > 1) {
      const [a, b] = [...hens]
        .sort((p, q) => q.seed - p.seed)
        .slice(-2 - Math.floor(Math.random() * (hens.length - 1)));
      if (a && b && far(a, b) < 4) begin(G, 'peck', a, b, 4, 6);
    }
  },
  chick(G, l, dt, C) {
    const hen = C.hen;
    if (!hen) return;
    if ((G.next -= dt) < 0) {
      G.warm = G.warm ? 0 : 1;
      G.next = G.warm ? some(12, 22) : some(18, 40);
    }
    const warm = G.warm && hen.v < 0.15 && !hen.fear;
    if (warm && !hen.act) still(hen, { lie: 1, low: 0.05, turn: 0.4 * Math.sin(G.age * 0.6) });
    l.forEach((b, i) => {
      const a = hen.yaw + 2.4 * (i - (l.length - 1) / 2) * (warm ? 1 : 0.45),
        r = warm ? 0.1 : hen.v > 0.12 ? 0.2 + 0.07 * i : 0,
        p = [hen.x + Math.sin(a) * r, hen.z + Math.cos(a) * r];
      if (warm) go(b, p, { v: 1.1, yaw: a + Math.PI, touch: true, lie: +!!b.there });
      else if (r || far(b, hen) > 0.8)
        go(b, r ? p : [hen.x, hen.z], { v: Math.max(1, hen.v * 1.7), touch: true }); // after her
      else b.about = [hen.x, hen.z, 0.45];
    });
  },
  dog(G, l, dt, C) {
    duet(G, l, dt, C);
    if (C.night) return void (G.pair = null);
    if (G.pair || (G.next -= dt) > 0) return;
    G.next = some(12, 35);
    const a = any(l),
      [b] = near(l, a, 14);
    if (b && !C.danger(a, 4)) begin(G, 'play', a, b, some(14, 24), 20);
  },
  cat(G, l, dt, C) {
    duet(G, l, dt, C);
    if (G.pair || (G.next -= dt) > 0) return;
    G.next = some(12, 30);
    const a = any(l),
      [b] = near(l, a, 8);
    if (b) begin(G, 'lick', a, b, some(14, 26), 9);
  },
};

export class Company {
  constructor(say = () => {}, trunks = null) {
    Object.assign(this, { say, trunks, groups: new Map() });
  }
  // All that are out in one yard. o: { who: the walker, speed, night, home(b), roam(b) }. Afterwards each may have `act`, what it does now: { x, z, yaw, v,
  // low, lie, tip, turn, ...}, or `about`: [x, z, how far round it], where it keeps to by itself.
  update(dt, l, o) {
    const groups = new Map();
    for (const b of l) {
      const kind = FAMILY[b.kind] ?? b.kind,
        key = HOUSE.has(kind) ? `${kind} ${b.o.house}` : kind;
      if (!HABITS[kind] || (o.night && !HOUSE.has(kind) && kind !== 'pig' && kind !== 'dog')) continue; // they lie where they are
      if (b.fear && !b.fear.told && (kind === 'sheep' || kind === 'goose')) {
        // the fright of one is everybody's
        b.fear.told = true;
        for (const q of l) if (q !== b && !q.fear && q.kind === b.kind && far(q, b) < 12) q.fear = { ...b.fear, t: b.fear.t + 0.3 * q.seed }; // prettier-ignore
      }
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(b);
    }
    for (const k of this.groups.keys()) if (!groups.has(k)) this.groups.delete(k);
    // hens first: chicks go by what their hen does
    for (const [key, all] of [...groups].sort((a, b) => (a[0] < b[0] ? 1 : -1))) {
      const kind = key.split(' ')[0],
        g = all.filter(b => !b.fear).sort((a, b) => a.seed - b.seed);
      if (!g.length || (g.length < 2 && kind !== 'chick' && kind !== 'hen' && kind !== 'goat')) continue;
      let G = this.groups.get(key);
      if (!G)
        this.groups.set(
          key,
          (G = { t: some(0, 9), next: some(1, 7), age: 0, do: 'graze', at: [g[0].x, g[0].z] }),
        );
      G.t -= dt;
      G.age += dt;
      const others = l.filter(b => b.kind === 'dog' && b.v > 1.2 && kind !== 'dog');
      HABITS[kind](G, g, dt, {
        say: this.say,
        trunks: this.trunks,
        night: o.night,
        home: o.home(g[0]),
        roam: o.roam(g[0]),
        hen: kind === 'chick' && groups.get(`hen ${g[0].o.house}`)?.find(b => b.kind === 'hen'),
        danger: (b, r) =>
          [o.who, ...others].filter(q => far(q, b) < r).sort((p, q) => far(p, b) - far(q, b))[0],
      });
    }
  }
}

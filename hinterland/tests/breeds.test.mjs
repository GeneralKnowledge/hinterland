// Breeds of dogs: families of the same blood that look and do otherwise (base/strain.js), one skin whose bones are drawn out or thickened (base/shape.js), and what each is good
// for beside somebody (js/hound.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/map.js');
const { MENAGERIE } = await import('base/menagerie.js'),
  { shaped, coded, decoded } = await import('base/shape.js'),
  { AT } = await import('base/rig.js'),
  { Gait } = await import('base/fourlegs.js'),
  { BREEDS, found, young, traits, paint, likeness } = await import('base/strain.js'),
  { Farmyard, COATS } = await import('base/farmyard.js'),
  { Small } = await import('base/small.js'),
  { Hound } = await import('hinterland/js/hound.js'),
  { nerve } = await import('../js/nerve.js');
const L = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
  mean = l => l.reduce((n, v) => n + v, 0) / l.length,
  spread = l => Math.sqrt(mean(l.map(v => (v - mean(l)) ** 2))),
  grey = i => found('dog', `g${i}`, { breed: 'greyhound' }),
  mast = i => found('dog', `m${i}`, { breed: 'mastiff' }),
  half = i => young(grey(i), mast(i), `h${i}`),
  T = k => g => traits('dog', g)[k];
// the two breeds, what lies between, every corner there is, and dogs as they come
const SHAPES = [
  ...L(3, i => paint('dog', grey(i)).shape),
  ...L(3, i => paint('dog', mast(i)).shape),
  ...L(4, i => paint('dog', half(i)).shape),
  ...L(6, i => paint('dog', found('dog', `y${i}`)).shape),
  ...L(24, i => coded(Object.fromEntries(['legs', 'muzzle', 'ears', 'tail', 'chest', 'heavy', 'hair'].map((k, j) => [k, ((i * 7 + j * 11 + i * j) % 5) / 2 - 1])))),
]; // prettier-ignore

test('an ordinary dog is as it was drawn, and every other stands on its feet as high as it', () => {
  for (const kind of ['dog', 'wolf', 'horse']) {
    const [rig] = MENAGERIE[kind],
      plain = shaped(rig, coded({}));
    for (const b in AT)
      plain.J[b].forEach((v, i) => assert.ok(Math.abs(v - rig.J[b][i]) < 1e-9, `${kind} ${b}`));
    for (const w of SHAPES) {
      const r = shaped(rig, w),
        skin = (b, p) => r.J[b][1] + r.S[b][1] * (p[1] - rig.J[b][1]) + r.S[b][2] * (p[2] - rig.J[b][2]);
      for (const i of [0, 1])
        for (const b of ['hoof', 'toe'])
          assert.ok(
            Math.abs(skin(b + i, [0, 0, rig.J[b + i][2]])) < 1e-9,
            `${kind} ${w}: a foot in the ground or above it`,
          );
      assert.ok(
        Math.abs(skin('chest', [0, rig.H, rig.J.chest[2]]) - rig.H) < 1e-9,
        `${kind} ${w}: not as high`,
      );
      // and a bone begins where the one before it ends
      for (const [a, b] of [
        ['blade0', 'arm0'],
        ['fore0', 'cannon0'],
        ['thigh1', 'shin1'],
        ['neck', 'nape'],
        ['head', 'snout'],
        ['tail', 'tail2'],
      ])
        // prettier-ignore
        assert.ok(Math.abs(skin(a, rig.J[b]) - r.J[b][1]) < 1e-9, `${kind} ${w}: ${a} and ${b}`);
    }
  }
  const w = coded({ legs: 0.5, tail: -1, heavy: 1 });
  assert.ok(Math.abs(decoded(w).legs - 0.5) < 0.04 && decoded(w).tail === -1 && decoded(w).heavy === 1);
});

test('whatever its shape, it walks, runs, lies down and drinks as a dog does', () => {
  const dt = 1 / 30;
  for (const [kind, w] of [...SHAPES.map(w => ['dog', w]), ...SHAPES.slice(-12).map(w => ['horse', w])]) {
    const rig = shaped(MENAGERIE[kind][0], w),
      { J, H } = rig,
      turned = ([x, y, z, q], v) => {
        const a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); // prettier-ignore
        return [v[0] + q * a + y * c - z * b, v[1] + q * b + z * a - x * c, v[2] + q * c + x * b - y * a];
      },
      on = (g, b, p) =>
        turned(
          g.Q[AT[b]],
          p.map((v, i) => v - J[b][i]),
        ).map((v, i) => v + g.P[AT[b]][i]);
    for (const v of [1, 5, 12]) {
      const g = new Gait(rig, () => 0),
        o = { x: 0, y: 0, z: 0, yaw: 0, v, size: 1, seed: 0.37, low: 0, look: 0, lie: 0, tip: 0, tail: 0.2 };
      let S,
        was = [],
        all = 0,
        slid = 0;
      for (let t = 0; t < 2; t += dt) {
        o.z -= v * dt;
        S = g.pose(o, t + 1, S);
        S.feet.forEach((f, i) => {
          const b = (i < 2 ? 'hoof' : 'toe') + (i % 2),
            p = on(g, b, J[(i < 2 ? 'tipF' : 'tipH') + (i % 2)]),
            z = o.z + p[2];
          if (t > 0.6 && f.down && was[i]?.down && was[i].at === f.x) (all++, (slid += +(Math.abs(z - was[i].z) > 0.05 * H))); // prettier-ignore
          was[i] = { down: f.down, at: f.x, z };
        });
        for (const [a, b] of [
          ['arm0', 'fore0'],
          ['thigh1', 'shin1'],
          ['nape', 'head'],
        ]) {
          // prettier-ignore
          const now = Math.hypot(...g.P[AT[a]].map((q, i) => q - g.P[AT[b]][i])),
            made = Math.hypot(...J[a].map((q, i) => q - J[b][i]));
          assert.ok(Math.abs(now - made) < 2e-3 * H, `${w}: ${a} to ${b}`);
        }
      }
      assert.ok(slid <= all * 0.12, `${w} at ${v}: ${slid} of ${all} steps slide`);
    }
    for (const way of ['drink', 'lie']) {
      const g = new Gait(rig, () => 0),
        o = {
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          v: 0,
          size: 1,
          seed: 0.37,
          low: 0,
          look: 0,
          lie: 0,
          tip: 0,
          tail: 0.2,
        };
      let S;
      for (let t = 0; t < 5; t += dt) {
        if (way === 'lie') o.lie = Math.min(1, t);
        else if (t > 0.5) Object.assign(o, { doing: 'drink', did: t - 0.5, low: Math.min(1, t) });
        S = g.pose(o, t + 1, S);
      }
      if (way === 'drink') {
        const y = on(g, 'head', rig.nose)[1];
        assert.ok(Math.abs(y) < 0.05 * H, `${w}: its lips are ${(y / H).toFixed(3)} off the water`);
      } else {
        const y = on(g, 'chest', [0, rig.keel.chest, J.chest[2]])[1];
        assert.ok(y > -0.06 * H && y < 0.12 * H, `${w}: it lies ${(y / H).toFixed(3)} off the ground`);
      }
    }
  }
});

test('a shaggy one is shaggy and a smooth one smooth, out of the same skin', () => {
  const hair = g => shaped(MENAGERIE.dog[0], paint('dog', g).shape).hair,
    l = b => L(40, i => hair(found('dog', `${b}${i}`, { breed: b })));
  assert.ok(mean(l('sheepdog')) > 0.9 && mean(l('terrier')) > 0.4 && Math.max(...l('greyhound')) < 0.05);
  // what comes of a smooth and a shaggy one is neither
  const m = mean(L(60, i => hair(young(grey(i), found('dog', `s${i}`, { breed: 'sheepdog' }), `x${i}`))));
  assert.ok(m > 0.03 && m < 0.6, String(m));
});

test('a breed breeds true; of two of them come young between them, and in the next litter all sorts', () => {
  for (const name in BREEDS) {
    const { kind } = BREEDS[name],
      one = i => found(kind, `${name}${i}`, { breed: name }),
      is = g => likeness(g, kind);
    // prettier-ignore
    const l = L(60, i => young(one(i), one(i + 60), `p${i}`));
    assert.ok(l.every(g => is(g)[0]?.[0] === name) && l.filter(g => is(g)[0][1] > 0.84 && !is(g)[1]).length > 50, name); // prettier-ignore
  }
  const G = L(80, grey), M = L(80, mast), H = L(80, half), N = L(80, i => young(half(i), half(i + 80), `n${i}`)); // prettier-ignore
  for (const k of ['top', 'weight', 'wind', 'pull']) {
    const [a, b] = [mean(G.map(T(k))), mean(M.map(T(k)))].sort((x, y) => x - y),
      c = mean(H.map(T(k)));
    assert.ok(c > a + 0.15 * (b - a) && c < b - 0.15 * (b - a), `${k}: ${c} between ${a} and ${b}`);
    assert.ok(spread(N.map(T(k))) > 1.25 * spread(H.map(T(k))), k);
  }
  const legs = g => decoded(paint('dog', g).shape).muzzle;
  assert.ok(Math.abs(mean(H.map(legs)) - (mean(G.map(legs)) + mean(M.map(legs))) / 2) < 0.08);
  assert.ok(H.filter(g => likeness(g).length === 2).length > 50, 'one sees what it comes of');
  assert.ok(L(200, i => found('dog', `y${i}`)).filter(g => likeness(g).length).length < 20);
});

test('they are what the books say, and each has its catch', () => {
  const of = (one, k) => mean(L(100, one).map(T(k)));
  assert.ok(of(grey, 'high') > 0.67 && of(grey, 'high') < 0.76 && of(grey, 'weight') > 27 && of(grey, 'weight') < 40); // prettier-ignore
  assert.ok(of(mast, 'high') > 0.7 && of(mast, 'weight') > 54 && of(mast, 'weight') < 100);
  assert.ok(of(grey, 'top') > 17 && of(mast, 'top') < 10.5);
  assert.ok(of(grey, 'wind') < 0.8 && of(mast, 'feed') > 1.8);
  const t = (b, k) => of(i => found('dog', `${b}${i}`, { breed: b }), k);
  assert.ok(
    t('scent hound', 'nose') > 1.6 && t('scent hound', 'calm') < 0.45 && t('scent hound', 'weight') > 22,
  );
  assert.ok(t('sheepdog', 'herds') > 0.85 && t('sheepdog', 'calm') > 0.75 && t('sheepdog', 'weight') < 25);
  assert.ok(t('terrier', 'high') < 0.37 && t('terrier', 'weight') < 9 && t('terrier', 'feed') < 0.5);
  // a strand from before there were breeds says nothing of its shape: then it is an ordinary one
  const old = { a: found('dog', 'x').a.slice(0, 29), b: found('dog', 'x').b.slice(0, 29), wolf: 0, gen: 1 };
  assert.ok(['legs', 'muzzle', 'ears', 'tail', 'chest'].every(k => Math.abs(decoded(paint('dog', old).shape)[k]) < 0.06)); // prettier-ignore
  assert.ok(Number.isFinite(traits('dog', young(old, grey(1), 'z')).weight));
});

// ---- beside somebody, on open grass with a hare in it
const walk = (breed, n, { places = 'forms' } = {}) => {
  let q = 4711 + n * 97;
  const random = Math.random;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const stage = { mat: () => ({}), put() {}, eye: { x: 0, y: 0, z: 0 } },
    g = { st: { x: 0, z: 0, seen: {}, bag: { coin: 90, food: 3 }, book: {} }, date: () => 40, said: [], hint: s => g.said.push(s), crowd: { marks: () => [], list: [] }, flight: {} }, // prettier-ignore
    F = new Farmyard(stage, { uFolk: { value: [] } }, { h: () => 0, trunks: () => [], dark: () => 0, part: () => 0.3 }, { coats: { dog: COATS.dog } }), // prettier-ignore
    away = [];
  F.say = () => {};
  g.yard = { s: { away }, farm: F, adopt: o => away.push(o) };
  g.hound = new Hound(g);
  g.hound.adopt('Soot', { name: `A${n}` }, 0, 0, breed);
  g.smalls = new Small(null, null, { h: () => 0, dark: () => 0.5, hunters: () => g.hound.threats(), places: kind => (kind === places ? [{ id: 'f', x: 30, z: 0 }] : []) }, { bodies: { draw() {} } }); // prettier-ignore
  const go = secs => {
    for (let i = 0; i < secs * 30; i++) {
      F.update(1 / 30, g.st, 0, [], away.map(o => ({ ...o, led: () => ({ x: 0, z: 0, yaw: 0, y: 0 }) }))); // prettier-ignore
      g.smalls.update(1 / 30, g.st, 0);
      g.hound.update(1 / 30);
    }
    return g;
  };
  return { g, go, done: () => (Math.random = random) };
};
test('a greyhound has some of the hares it runs after and not all, a mastiff does not even try', () => {
  let ran = 0,
    had = 0;
  for (let n = 0; n < 40; n++) {
    const w = walk('greyhound', n),
      g = w.go(25);
    ran += +!!g.st.seen['hound course'];
    had += g.smalls.dead.length;
    for (const b of g.smalls.dead) assert.ok(b.kind === 'hare' && b.meat > 0);
    if (g.smalls.dead.length)
      assert.ok(!g.smalls.shown.some(b => b.kind === 'hare' && !b.fall), 'it runs on, dead');
    w.done();
  }
  assert.ok(ran > 30, `${ran} of 40 ran`);
  assert.ok(had > ran * 0.1 && had < ran * 0.75, `${had} of ${ran} hares`);
  for (let n = 0; n < 5; n++) {
    const w = walk('mastiff', n),
      g = w.go(15);
    assert.ok(!g.st.seen['hound course'] && !g.smalls.dead.length);
    w.done();
  }
});
test('wolves think better of a mastiff, and not of a greyhound; and it eats for two', () => {
  const guard = breed => mean(L(12, n => { const w = walk(breed, n); w.go(0.2); w.done(); return w.g.hound.guard; })); // prettier-ignore
  assert.ok(guard('mastiff') > 0.8 && guard('greyhound') < 0.1 && guard() < 0.1);
  const dare = k => L(4000, i => nerve(3, true, { temper: (i + 0.5) / 4000 }, k)).filter(v => v > 0).length;
  assert.ok(dare(1) < 0.3 * dare(0) && dare(1) > 0);
  const w = walk('mastiff', 1).go(1);
  assert.match(w.hound.fed(), /out of the bag/);
  assert.equal(w.st.bag.food, 2);
});
test('horses too: five of them, each with its catch, and what comes of two is one horse', () => {
  const of = (b, k) => mean(L(80, i => traits('horse', found('horse', `${b}${i}`, { breed: b }))[k])),
    plain = k => mean(L(200, i => traits('horse', found('horse', `y${i}`))[k]));
  assert.ok(Math.abs(plain('high') - 1.46) < 0.03 && Math.abs(plain('weight') - 455) < 25);
  assert.ok(of('courser', 'top') > 17.5 && of('courser', 'calm') < 0.3 && of('courser', 'wind') < 0.85);
  assert.ok(of('warhorse', 'weight') > 530 && of('warhorse', 'pull') > 1.15 && of('warhorse', 'feed') > 1.2);
  assert.ok(of('palfrey', 'amble') > 0.85 && of('palfrey', 'calm') > 0.85 && of('palfrey', 'top') < 13.6);
  assert.ok(of('cart horse', 'pull') > 1.4 && of('cart horse', 'top') < 11.5);
  assert.ok(of('hill pony', 'high') < 1.27 && of('hill pony', 'feed') < 0.8);
  const a = i => found('horse', `c${i}`, { breed: 'courser' }),
    b = i => found('horse', `d${i}`, { breed: 'cart horse' }),
    half = L(80, i => traits('horse', young(a(i), b(i), `f${i}`)).top);
  assert.ok(mean(half) > 12 && mean(half) < 16.5 && Math.max(...half) < of('courser', 'top') + 0.5);
  assert.ok(L(200, i => found('horse', `y${i}`)).filter(g => likeness(g, 'horse').length).length < 45);
});
test('there are breeds, and each says where it stands on a strand', () => {
  for (const [name, b] of Object.entries(BREEDS)) for (const v of Object.values(b.is)) assert.ok(v >= 0 && v <= 1, name); // prettier-ignore
});

test('a small one goes down after rabbits and for rats; it has some, and nobody else tries', () => {
  let down = 0,
    had = 0;
  for (let n = 0; n < 12; n++) {
    const w = walk('terrier', n, { places: 'burrow' });
    w.g.smalls.land.places = kind => (kind === 'burrow' ? [{ id: 'f', x: 12, z: 0 }] : []);
    w.g.date = () => 40 + n;
    const g = w.go(25);
    down += +!!g.st.seen['hound earth'];
    had += g.smalls.dead.filter(b => b.kind === 'rabbit' && b.meat === 1).length;
    w.done();
  }
  assert.ok(down > 8 && had > 0 && had < 12, `${down} went down, ${had} rabbits`);
  const w = walk('scent hound', 1, { places: 'burrow' }).go(20);
  assert.ok(!w.st.seen['hound earth']);
  const r = walk('terrier', 3, { places: 'rats' });
  r.g.smalls.land.places = kind =>
    kind === 'rats' ? L(6, i => ({ id: `r${i}`, x: 6 + i, z: 3 * (i % 2), r: 2.5 })) : [];
  r.g.smalls.land.dark = () => 1;
  r.go(40);
  assert.ok(
    r.g.smalls.dead.some(b => b.kind === 'rat' && !b.meat),
    'no rats',
  );
  r.done();
});
test('one that reads sheep fetches what has strayed, once, and leaves alone what somebody has put there', () => {
  const brings = (breed, more) => {
    const w = walk(breed, 2),
      { g } = w,
      { yard } = g,
      o = { id: 'ewe', kind: 'sheep', x: 30, z: 8, led: null, since: 0, ...more },
      b = { x: 30, z: 8, v: 0 };
    let who = null;
    yard.s.away.push(o);
    yard.lead = (id, f) => (assert.equal(id, 'ewe'), (who = f), true);
    const { get } = yard.farm.loose;
    yard.farm.loose.get = id => (id === 'ewe' ? b : get.call(yard.farm.loose, id));
    const own = yard.s.away.filter(o => o.id !== 'ewe');
    for (let i = 0; i < 60 * 30; i++) {
      yard.farm.update(1 / 30, g.st, 0, [], own.map(o => ({ ...o, led: () => ({ x: 0, z: 0, yaw: 0, y: 0 }) }))); // prettier-ignore
      const to = who?.();
      if (to) {
        assert.ok(to.driven);
        const d = Math.hypot(b.x, b.z);
        b.x -= (b.x / d) * 0.05;
        b.z -= (b.z / d) * 0.05;
      }
      g.hound.update(1 / 30);
    }
    w.done();
    return { at: Math.hypot(b.x, b.z), who, said: g.said.filter(s => /brought you a sheep/.test(s)).length };
  };
  const a = brings('sheepdog');
  assert.ok(a.at < 5.5 && !a.who && a.said === 1, JSON.stringify(a));
  assert.ok(brings('sheepdog', { held: true }).at > 25);
  assert.ok(brings('greyhound').at > 25);
});
test('a nose is worth a long way', () => {
  const reach = breed => {
    const w = walk(breed, 4).go(0.2);
    return w.hound.reach({ x: 0, z: 0 }, { x: 5, z: 5 });
  };
  assert.ok(reach('scent hound') > 1.4 * reach() && reach('greyhound') < 0.8 * reach());
});

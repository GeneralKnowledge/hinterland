// What a body learns behind the fighting pit (base/practice.js): only what it has done, little by little, and not for ever; who shows it; and what comes of not stopping.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { begun } = await import('./thousands.mjs');
const { ENOUGH, KNOWS, fades, learns, shows, steps, strains } = await import('base/practice.js');
const { Bout } = await import('base/boxing.js');
const { Lesson } = await import('../js/lesson.js');
const { GROWN, KNOWN, LACKS, SHOWS } = await import('../js/pitwords.js');

const clamp = v => Math.max(-1, Math.min(1, v));
// One lesson, by somebody who does what it is for: near enough for it, and with so much time between two.
function had(kind, what, does = true, { near = 0.9, every = 11, next = null } = {}) {
  const you = { on: 0, by: 0, next: null, guard: false },
    L = new Lesson({ seed: 5, you: { skill: 0.3 }, other: { skill: 0.5, strong: 0.6 }, from: [{ x: 0, z: 1.5, yaw: 0 }, { x: 0, z: -1, yaw: Math.PI }], kind, what, does: you }), // prettier-ignore
    [M] = L.bout.men;
  for (let t = 0, k = 0; t < 130 && !L.over; t += 1 / 30, k++) {
    const D = M.D ?? 2,
      edge = Math.max(Math.abs(M.x), Math.abs(M.z)) > 1.7;
    if (does && kind === 'feet') ((you.on = clamp((D - 1.2) * 3)), (you.by = edge || D < 1.1 ? 0.8 : 0.1));
    else if (does) {
      you.on = clamp((D - near) * 3);
      if (k % every === 0 && D < near + 0.12 && M.wind > 0.3)
        you.next = next ?? (D < 0.92 ? 'hook' : 'cross');
    }
    L.step(1 / 30);
    L.bout.news.length = 0;
  }
  return L;
}
const after = L => (k => (learns(k, L.did), k))({});

test('each is learnt by doing just that, and nothing by standing there', () => {
  const hooks = after(had('drill', 'hooks', true, { near: 0.74 })),
    reach = after(had('drill', 'reach', true, { near: 1, next: 'cross' })),
    kicks = after(had('drill', 'kicks', true, { near: 1.15, next: 'frontkick' })),
    feet = after(had('feet')),
    none = after(had('spars', null, false));
  assert.ok(hooks.hooks > 0.06 && !(hooks.kicks > 0) && hooks.hooks > 2 * (hooks.reach ?? 0), JSON.stringify(hooks)); // prettier-ignore
  assert.ok(reach.reach > 0.06 && reach.reach > 2 * (reach.hooks ?? 0), JSON.stringify(reach));
  assert.ok(kicks.kicks > 0.06, JSON.stringify(kicks));
  assert.ok(feet.feet > 0.06 && !feet.hooks, JSON.stringify(feet));
  assert.deepEqual(none, {});
  assert.ok(had('feet').well > 0.6 && had('feet', null, false).well < 0.5);
});

test('it takes weeks, never ends, and goes again if it is not used', () => {
  const k = {};
  let days = 0;
  while ((k.hooks ?? 0) < 0.5 && days < 60) (learns(k, { hooks: 12 }), days++);
  assert.ok(days > 4 && days < 20, `${days} days`);
  for (let i = 0; i < 200; i++) learns(k, { hooks: 20 });
  assert.ok(k.hooks <= 0.95 && steps(k.hooks) === 4);
  const was = k.hooks;
  fades(k, { hooks: 10 }, 13);
  assert.equal(k.hooks, was, 'not in a few days');
  for (let d = 15; d < 45; d++) fades(k, { hooks: 10 }, d);
  assert.ok(k.hooks < 0.75 * was && k.hooks > 0.3 * was);
});

test('whoever knows nothing of it boxes as ever, and whoever does is a little better and not another person', () => {
  const ends = knows => {
    let won = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const b = new Bout(seed, { skill: 0.5, knows }, { skill: 0.5 }, { rounds: 14 });
      for (let t = 0; t < 1500 && !b.over; t += 0.5) b.step(0.5);
      won += b.over?.won === 0;
    }
    return won;
  };
  const plain = ends(undefined),
    zero = ends(Object.fromEntries(KNOWS.map(k => [k, 0]))),
    all = ends(Object.fromEntries(KNOWS.map(k => [k, 0.8])));
  assert.equal(plain, zero);
  assert.ok(all > plain && all < 40, `${plain} of 40, and ${all}`);
});

test('a blow that is held back hurts less', () => {
  const worn = soft => {
    const b = new Bout(7, { skill: 0.6 }, { skill: 0.6 }, { rounds: 1, once: true, soft });
    for (let t = 0; t < 40; t += 0.1) b.step(0.1);
    return b.men[0].worn + b.men[1].worn;
  };
  assert.ok(worn(0.8) < 0.5 * worn(0));
});

function lodged(from = 3) {
  for (let seed = from; seed < from + 30; seed++) {
    const t = begun(seed, 12),
      { pit } = t.works.meridian,
      { back } = pit;
    back.purse = { coin: 30 };
    Object.assign(pit.s.you, { lives: true, known: 1 });
    const l = back.lives.filter(id => id !== 'you' && pit.fit(pit.man(id)));
    if (l.length > 1) return { t, pit, back, l };
  }
  assert.fail('no such world');
}
test('more than enough is paid for, and sooner or later something gives', () => {
  const { back } = lodged(),
    { you } = back;
  Object.assign(you, { worn: 0.1, hurt: {}, sick: 0, today: 0, ate: true });
  const by = [];
  for (let i = 0; i < ENOUGH; i++) by.push(back.trains('stones'));
  assert.equal(you.worn, 0.1);
  assert.deepEqual(you.hurt, {});
  let n = 0;
  while (!back.spent && n++ < 12) by.push(back.trains('stones'));
  assert.ok(by[ENOUGH] < 0.5 * by[0]);
  assert.ok(you.worn > 0.5 && you.hurt.ribL > 0.1, JSON.stringify(you));
  assert.ok(strains(2, 0.9) === 0 && strains(5, 0.5) > strains(3, 0.5));
});

test('whoever has practised with them comes again, for what they are good at, and not for ever if it is no', () => {
  const { t, pit, back, l } = lodged(),
    [id] = l,
    { calls } = pit;
  const day = Math.floor(t.day) + 1;
  t.advance(day + 0.25);
  back.you.today = 0;
  Object.assign(back.you, { worn: 0, sick: 0, hurt: {} });
  for (const o of l) back.turns(o, 'you', 0.2 - back.likes(o, 'you'));
  const asks = () => {
    for (let i = 0; i < 8; i++) {
      const c = calls.next(0.3);
      if (!c || c.kind === 'again') return c;
      if (c.kind === 'falls') calls.falls(c, false);
      else if (c.kind === 'did') calls.owns(c.id, 'word');
      calls.had(c.kind);
    }
    return null;
  };
  assert.equal(asks(), null, 'nobody has practised with them yet');
  const was = back.likes(id, 'you');
  for (let i = 0; i < 2; i++) back.spars(id, { hooks: 6 }, 'light');
  assert.ok(back.likes(id, 'you') > was);
  assert.equal(asks(), null, 'once a day is enough');
  back.partner(id).last = day - 1;
  back.you.today = 0;
  delete calls.s.had.again;
  pit.man(id).hurt = 0;
  const c = asks();
  assert.equal(c?.id, id);
  assert.ok(['spars', 'hard', 'feet', 'drill'].includes(c.how));
  for (let i = 0; i < 3; i++) back.puts(id);
  assert.equal(asks(), null);
});

test('there are words for all of it', () => {
  for (const k of KNOWS) assert.ok(GROWN[k].length === 4 && KNOWN[k].length === 4 && LACKS[k], k);
  for (const style of [undefined, 'kicker'])
    for (const strong of [0, 1]) for (const quick of [0, 1]) for (const tough of [0, 1]) assert.ok(SHOWS[shows({ style, strong, quick, tough })]); // prettier-ignore
});

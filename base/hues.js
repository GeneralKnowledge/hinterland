// What colour somebody's skin, hair and eyes are: from both parents, as blood really goes. Everybody has two strands of twelve places and hands a mixture of them on,
// so that a child stands somewhere between its parents, brothers and sisters are alike and not the same, and what nobody has seen for two generations can come back:
// red hair and blue eyes show only where both strands say so.
//
// One number is kept with a person, `hues` (hues(), at birth). Where nothing is known it follows from their number, always the same for the same one. What it looks
// like goes to the graphics card in front of the point of `tone` (tinted()), and hued in glsl-folk.js takes it apart there. How grey somebody is, is looks.js.
//   places  0 to 5  skin, 6 to 9 hair: a 1 is a darker one    10  red hair    11  blue eyes
// However many generations go by, a people grows neither lighter nor more alike. Each has shades of its own, close together; what is mixed comes of who marries whom.
import { hash } from './random.js';

const PLACES = 12,
  SKIN = 0b111111,
  HAIR = 0b1111000000,
  RED = 1 << 10,
  BLUE = 1 << 11,
  WHOLE = (1 << PLACES) - 1,
  mix = (a, b, k) => a + (b - a) * k,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  num = of => [...String(of ?? '')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 7),
  ones = v => {
    let n = 0;
    for (; v; v &= v - 1) n++;
    return n;
  };
// How often each place is a 1 among a people. sun: 0 the forest, 1 the desert. folk: which people; one has more red heads than its neighbours, another fewer.
function often(sun, folk) {
  const h = k => 2 * hash(folk, k, 2411) - 1,
    s = clamp(sun, 0, 1);
  return [
    clamp(mix(0.27, 0.62, s) + 0.05 * h(1), 0, 1),
    clamp(mix(0.57, 0.93, s) + 0.06 * h(2), 0, 1),
    mix(0.2, 0.04, s) * (1 + 0.6 * h(3)),
    mix(0.5, 0.12, s) * (1 + 0.25 * h(4)),
  ];
}
// A strand out of the whole people. n: the first of somebody's two, or the second.
function strand(id, n, p, salt) {
  let v = 0;
  for (let i = 0; i < PLACES; i++)
    if (hash(id, i + n * PLACES, 2417 + salt) < p[i < 6 ? 0 : i < 10 ? 1 : i - 8]) v |= 1 << i;
  return v;
}
// What a parent hands on: each place from one of their two strands.
function handed(hues, id, n, salt) {
  const m = Math.floor(hash(id, 90 + n, 2423 + salt) * (WHOLE + 1)),
    a = hues >> PLACES,
    b = hues & WHOLE;
  return (a & m) | (b & ~m);
}
// parents: their `hues`, as many as are known; for who is not, it is somebody of the same people. id: the number of whoever is born; salt: another for each world that
// counts from 1. pools: how often each is so among a people from elsewhere, as often() gives it (faraway.js).
export function hues(id, parents = [], { sun = 0, folk, salt = 0, pools } = {}) {
  const l = parents.filter(v => v !== undefined && v !== null).slice(0, 2),
    p = l.length < 2 && (pools ?? often(sun, num(folk))),
    [a, b] = [0, 1].map(n => (n < l.length ? handed(l[n], id, n, salt) : strand(id, n, p, salt)));
  return (a << PLACES) | b;
}
// How it shows. skin: 0 pale to 12 dark; hair: 0 fair to 8 black; red; blue: the eyes.
export function shown(hues) {
  const a = hues >> PLACES,
    b = hues & WHOLE;
  return {
    skin: ones(a & SKIN) + ones(b & SKIN),
    hair: ones(a & HAIR) + ones(b & HAIR),
    red: !!(a & b & RED),
    blue: !!(a & b & BLUE),
  };
}
// tone: 0 to 1, a number of their own, for the shade of their hose and the like. With the colours in front of the point; below 1 nothing is known of them, and the
// graphics card makes up colours out of the tone alone. The part behind the point has three figures, so that it may be rounded to three without running over.
export function tinted(tone, hues) {
  if (tone >= 1 || hues === undefined || hues === null) return tone;
  const { skin, hair, red, blue } = shown(hues);
  return (
    1 + skin + 16 * hair + 256 * red + 512 * blue + (Math.floor(clamp(tone, 0, 0.999) * 500) * 2 + 1) / 1000
  );
}
// The same with the skin at least as dark as k says, 0 to 1, as it goes on the dead.
export function darkened(tone, k) {
  const skin = (Math.floor(tone) - 1) % 16;
  return tone + Math.max(0, Math.round(10.8 * k) - skin);
}
const known = new WeakMap();
// Somebody whose parents nobody knows. sun(): asked only when they are first seen.
export function found(p, sun) {
  let k = known.get(p);
  if (!k || k.name !== p.name || k.id !== p.id)
    known.set(p, (k = { name: p.name, id: p.id, hues: hues(p.id, [], { sun: sun(), folk: p.folk }) }));
  return k.hues;
}

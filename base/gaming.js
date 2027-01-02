// Games people play for coin in the evening: rules only, nothing here is drawn, and no place or purse is known here. Whoever holds the table says who sits at it, and moves
// the coin afterwards. All of it is plain data, and chance is whatever r() is handed in, so that a game goes on the same after it has been put away.
//
//   HAZARD    two dice. Whoever casts names a main, five to nine, and throws. hazard(main) is the cast; throws(c, r, pair) one throw of it, until c.won is true or false.
//             What was thrown is what counts: a pair of dice is { load: [face, face] } or null for honest ones, and a loaded die falls as it is weighted.
//             sinks(pair, r) lays them in a cup of water, three times: an honest die turns as it likes, a loaded one always comes up the same.
//   KARNOEFFEL  cards, the oldest game of which the name is known (Nordlingen, 1426). Forty-eight of them, five each, most tricks take it, and in one suit the world stands on
//             its head: the lowly Karnoeffel beats the Pope, the Pope beats the king. deal(r, seats), may(g, seat), plays(g, seat, card), picks(g, seat, sense), says(g, seat).
//             Two against two, those opposite each other together; or one against one.
//   TABLES    the race with fifteen men each and two dice, which was old already then. tables(), moves(t, r), ahead(t). It plays itself and can be looked on at.
//   EYES      looks(who, t, care): whether somebody is looking at your hands at that moment. It is known beforehand and it is to be seen, so nobody is caught by a throw of dice.
//
// Who knows better than the dice what will come? Nobody: what a main is worth is worth(main), and it is the same for everybody.
import { hash } from './random.js';

const { max, min, floor, abs } = Math,
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7);

// ================================================================ hazard
export const MAINS = [5, 6, 7, 8, 9],
  HEAVY = 0.55; // how often a loaded die falls on its face without being asked; otherwise it falls like any other
export const die = (r, face = 0) => (face && r() < HEAVY ? face : 1 + floor(6 * r()));
// Those which help a main: together they make it.
export const pairFor = main => ({ load: [min(6, main - 2), main - min(6, main - 2)].map(f => max(1, f)) });
export const hazard = main => ({ main, chance: null, thrown: [], won: null });
export function throws(c, r, pair = null) {
  if (c.won !== null) return null;
  const d = [die(r, pair?.load[0]), die(r, pair?.load[1])],
    n = d[0] + d[1];
  c.thrown.push(d);
  if (c.chance === null) {
    if (n === c.main || (n === 11 && c.main === 7) || (n === 12 && c.main % 2 === 0)) c.won = true;
    else if (n < 4 || n > 10) c.won = false;
    else c.chance = n;
  } else if (n === c.chance) c.won = true;
  else if (n === c.main) c.won = false;
  return d;
}
const ways = n => 6 - abs(7 - n);
export function worth(main) {
  let p = 0;
  for (let n = 2; n < 13; n++) {
    if (n === main || (n === 11 && main === 7) || (n === 12 && main % 2 === 0)) p += ways(n) / 36;
    else if (n > 3 && n < 11) p += ((ways(n) / 36) * ways(n)) / (ways(n) + ways(main));
  }
  return p;
}
// [[face, face] three times]: whoever looks at it can say for themselves whether that is chance.
export const sinks = (pair, r) =>
  Array.from({ length: 3 }, () => [0, 1].map(i => pair?.load[i] || 1 + floor(6 * r())));

// ================================================================ Karnoeffel
export const SUITS = ['acorns', 'leaves', 'hearts', 'bells'],
  RANKS = { 11: 'Under', 12: 'Over', 13: 'King' },
  HAND = 5,
  CHOSEN = { 11: 'the Karnöffel', 7: 'the Devil', 6: 'the Pope', 2: 'the Emperor' }; // and only in the chosen suit
// A card is a number: suit * 20 + rank (2 to 10, 11 Under, 12 Over, 13 King).
export const suit = c => floor(c / 20),
  rank = c => c % 20,
  named = (c, trump) =>
    (suit(c) === trump && CHOSEN[rank(c)]) || `the ${RANKS[rank(c)] ?? rank(c)} of ${SUITS[suit(c)]}`;
const PARTLY = { 3: 12.5, 4: 11.5, 5: 10.5 }, // beat all below the king, below the Over, below the Under
  WHOLE = { 11: 100, 6: 98, 2: 97 },
  AFTER = { 13: 5, 12: 4, 10: 3, 9: 2, 8: 1 };
// What a card is worth in a trick of that suit. The Devil is strong only where he comes first.
export function strength(c, led, trump, first = false) {
  const s = suit(c),
    n = rank(c);
  if (s !== trump) return s === led ? n : 0;
  if (n === 7) return first ? 99 : 0;
  return WHOLE[n] ?? PARTLY[n] ?? (led === trump ? AFTER[n] : 0);
}
// g: { n: seats, hands: [[card]], up: [the card each had face up], trump, turn, trick: [[seat, card]], won: [tricks of each side], gone: [card], over: side | null }
export function deal(r, n = 4, first = 0) {
  const pack = [];
  for (let s = 0; s < 4; s++) for (let k = 2; k < 14; k++) pack.push(s * 20 + k);
  for (let i = pack.length - 1; i > 0; i--) {
    const j = floor(r() * (i + 1));
    [pack[i], pack[j]] = [pack[j], pack[i]];
  }
  const hands = Array.from({ length: n }, (_, i) => pack.slice(i * HAND, i * HAND + HAND)),
    up = hands.map(h => h[0]),
    order = up.map((_, i) => (first + i) % n),
    low = order.reduce((a, b) => (rank(up[b]) < rank(up[a]) ? b : a)); // of two alike the first one dealt
  return { n, hands, up, trump: suit(up[low]), turn: first, trick: [], won: [0, 0], gone: [], over: null };
}
export const side = (g, seat) => seat % 2;
export const may = (g, seat) => {
  if (g.over !== null || g.turn !== seat) return [];
  const h = g.hands[seat];
  // the Devil does not open the first trick, unless there is nothing else
  if (g.trick.length || g.won[0] + g.won[1] > 0) return h;
  const l = h.filter(c => suit(c) !== g.trump || rank(c) !== 7);
  return l.length ? l : h;
};
export function best(g, trick = g.trick) {
  if (!trick.length) return null;
  const led = suit(trick[0][1]);
  let top = 0;
  trick.forEach(([, c], i) => {
    if (i && strength(c, led, g.trump) > strength(trick[top][1], led, g.trump, top === 0)) top = i;
  });
  return trick[top];
}
// Gives { seat, trick } when that card has ended the trick, true when it has not, and false for a card that may not be played.
export function plays(g, seat, c) {
  if (!may(g, seat).includes(c)) return false;
  g.hands[seat] = g.hands[seat].filter(o => o !== c);
  g.trick.push([seat, c]);
  g.turn = (seat + 1) % g.n;
  if (g.trick.length < g.n) return true;
  const { trick } = g,
    [by] = best(g);
  g.won[side(g, by)]++;
  g.gone.push(...trick.map(t => t[1]));
  Object.assign(g, { trick: [], turn: by });
  if (g.won[side(g, by)] > HAND / 2) g.over = side(g, by);
  return { seat: by, trick };
}
// How strong a card is in general, before anything is led.
const might = (c, trump) => {
  const s = strength(c, suit(c), trump, true);
  return suit(c) === trump ? (s > 90 ? s : s > 10 ? s + 1 : 3 + s / 10) : s;
};
// What somebody would play, who sees their own hand and the table and nothing else. sense: 0 to 1, how well they play. Whoever knows the game leads a king, lets
// the Devil come first, never beats the one opposite, and takes a trick with the least that will do; whoever does not, puts down the best they have.
export function picks(g, seat, sense = 1) {
  const l = [...may(g, seat)].sort((a, b) => might(a, g.trump) - might(b, g.trump));
  if (!l.length) return null;
  const poor = sense < 0.3;
  if (!g.trick.length) {
    if (poor) return l.at(-1);
    const devil = l.find(c => suit(c) === g.trump && rank(c) === 7);
    return devil ?? (sense > 0.55 ? l.find(c => suit(c) !== g.trump && rank(c) > 11) : null) ?? l[0];
  }
  const top = best(g),
    last = g.trick.length === g.n - 1,
    led = suit(g.trick[0][1]),
    ours = g.n > 2 && side(g, top[0]) === side(g, seat),
    worth = c => strength(c, led, g.trump),
    now = strength(top[1], led, g.trump, top === g.trick[0]),
    wins = l.filter(c => worth(c) > now).sort((a, b) => worth(a) - worth(b));
  if (ours && !poor && (last || now >= 11)) return l[0];
  if (!wins.length) return l[0];
  return poor ? wins.at(-1) : wins[0];
}
// What somebody says across the table to the one opposite, so that everybody hears it: it is allowed, and it is true as far as it goes.
export function says(g, seat) {
  const h = g.hands[seat],
    has = n => h.includes(g.trump * 20 + n);
  if (has(11)) return 'Play what you like. I can look after it.';
  if (has(6) || has(2)) return has(6) ? 'I have somebody in Rome.' : 'I have a friend with a crown.';
  if (has(7)) return 'Let me come first once. Only once.';
  if (h.some(c => rank(c) === 13)) return 'I have a king. Mind the three.';
  return [3, 4, 5].some(has) ? 'Something small, and it bites a little.' : 'Nothing. I have come for the company.'; // prettier-ignore
}
// How good a hand is, 0 to 1: for whoever is asked whether they want to play for double.
export const hope = (g, seat) =>
  min(1, g.hands[seat].reduce((n, c) => n + (might(c, g.trump) > 90 ? 0.34 : might(c, g.trump) > 12 ? 0.18 : might(c, g.trump) > 10 ? 0.07 : 0), 0)); // prettier-ignore
// A whole deal by those who sit there; sense: [of each seat]. Gives the side that took it.
export function dealt(r, sense = [0.7, 0.7, 0.7, 0.7], first = 0) {
  const g = deal(r, sense.length, first);
  while (g.over === null) plays(g, g.turn, picks(g, g.turn, sense[g.turn]));
  return g.over;
}

// ================================================================ tables
// t: { men: [[25 points of the one], [of the other]], turn, dice, won, n }. Each counts from their own side: 24 is furthest from home, 0 is off the board, 25 is the bar.
const SET = { 24: 2, 13: 5, 8: 3, 6: 5 };
export const tables = () => ({
  men: [0, 1].map(() => Array.from({ length: 26 }, (_, i) => SET[i] ?? 0)),
  turn: 0,
  dice: null,
  won: null,
  n: 0,
});
const theirs = p => 25 - p,
  home = m => m.slice(7).every(n => !n);
export const pips = m => m.reduce((n, k, i) => n + k * i, 0);
function steps(t, d) {
  const [m, o] = [t.men[t.turn], t.men[1 - t.turn]],
    l = [];
  for (let p = 25; p > 0; p--) {
    if (!m[p] || (m[25] && p < 25)) continue;
    const q = p - d;
    if (q > 0 ? o[theirs(q)] < 2 : home(m) && (q === 0 || !m.slice(p + 1, 7).some(Boolean)))
      l.push([p, max(0, q)]);
  }
  return l;
}
// What a step is worth to somebody who has played it a few times.
function good(t, [p, q]) {
  const [m, o] = [t.men[t.turn], t.men[1 - t.turn]];
  if (!q) return 3;
  return (
    (o[theirs(q)] === 1 ? 4 + 0.1 * (25 - theirs(q)) : 0) + // somebody stands there alone
    (m[q] === 1 ? 2.5 : m[q] ? 0.8 : -1 - 0.06 * (25 - q)) +
    (p < 25 && m[p] === 2 ? -1.6 : m[p] === 1 ? 1.2 : 0) +
    (p > 18 ? 0.7 : 0) +
    (q < 7 && p > 6 ? 0.5 : 0)
  );
}
// One throw and what is made of it. Gives { dice, steps: [[from, to, hit]] }.
export function moves(t, r, care = 1) {
  if (t.won !== null) return null;
  const dice = [die(r), die(r)],
    done = [];
  for (const d of dice[0] < dice[1] ? [dice[1], dice[0]] : dice) {
    const l = steps(t, d);
    if (!l.length) continue;
    const s = l.map(e => [e, good(t, e) + (1 - care) * 5 * r()]).reduce((a, b) => (b[1] > a[1] ? b : a))[0],
      [m, o] = [t.men[t.turn], t.men[1 - t.turn]],
      hit = s[1] > 0 && o[theirs(s[1])] === 1;
    m[s[0]]--;
    m[s[1]]++;
    if (hit) ((o[theirs(s[1])] = 0), o[25]++);
    done.push([...s, hit]);
  }
  t.dice = dice;
  t.n++;
  if (t.men[t.turn][0] === 15) t.won = t.turn;
  else t.turn = 1 - t.turn;
  return { dice, steps: done };
}
// How likely the first is to win, as somebody would say who counts what both still have to go.
export function ahead(t) {
  const [a, b] = t.men.map(pips),
    lead = b - a + (t.turn ? -4 : 4);
  return max(0.03, min(0.97, 0.5 + (0.9 * lead) / (20 + 0.55 * min(a, b)) / 2));
}
export function raced(r, care = [1, 1]) {
  const t = tables();
  t.turn = r() < 0.5 ? 0 : 1;
  while (t.won === null && t.n < 600) moves(t, r, care[t.turn]);
  return t.won ?? (pips(t.men[0]) < pips(t.men[1]) ? 0 : 1);
}

// ================================================================ eyes
// People do not stare. They look at your hands for a while and then into their mug; who is careful, or has something to lose, looks more often. t in seconds.
const BLINK = 2.6;
export function looks(who, t, care = 0.4) {
  const n = num(who),
    at = t / BLINK + 7 * hash(n, 1, 2351);
  return hash(n, floor(at) % 65521, 2352) < care;
}
// For how long they still will, or will not: it can be told from how somebody sits.
export function turns(who, t, care = 0.4) {
  const now = looks(who, t, care);
  for (let d = 0.2; d < 20; d += 0.2) if (looks(who, t + d, care) !== now) return d;
  return 20;
}

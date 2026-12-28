// What people do when they want something nobody can give them: a rite, made of small parts. Plain functions that keep nothing. A rite is not picked from a
// list of religions: its parts come from who somebody is and what had just happened to them, it changes when it fails, and it takes its name from
// what the neighbours see. Whether it works is not known here, or anywhere else.
//
// A rite: { for, act, to, when, where, gift, also: [acts], rules: [...], mark, who, because: { act: 'e12' } }. who: the dead one it is for, by id.
// draw: a function that gives chance from 0 to 1, from a stream of whoever calls.

// What somebody may turn to, and what goes with it. call: whose skin and voice. at: where one goes. mark: what is put on. skin: what they wear.
export const TO = {
  moon: { at: 'hill', dye: 12, mark: 'white cloth', call: 1, one: 'the moon' },
  sun: { at: 'hill', dye: 3, mark: 'yellow cloth', one: 'the sun' },
  lake: { at: 'shore', dye: 9, mark: 'blue clay', paint: 'blue', one: 'the lake' },
  wind: { at: 'hill', dye: 11, mark: 'loose ribbons', one: 'the wind' },
  tree: { at: 'old tree', dye: 6, mark: 'leaves in the hair', one: 'the old tree' },
  stone: { at: 'standing stone', dye: 13, mark: 'grey clay', paint: 'clay', one: 'the stone' },
  fire: { at: 'fire', dye: 1, mark: 'ash on the face', paint: 'ash', one: 'the fire' },
  earth: { at: 'field', dye: 5, mark: 'earth on the hands', paint: 'clay', one: 'the ground' },
  wolf: { at: 'wood', dye: 14, mark: 'a wolf skin', skin: 1, call: 1, one: 'the wolves' },
  stag: { at: 'wood', dye: 4, mark: 'antlers', skin: 1, call: 0.5, one: 'the stag' },
  bear: { at: 'wood', dye: 2, mark: 'a bear skin', skin: 1, call: 0.4, one: 'the bear' },
  raven: { at: 'wood', dye: 15, mark: 'black feathers', skin: 0.6, call: 0.8, one: 'the raven' },
  dead: { at: 'grave', dye: 0, mark: 'ash on the brow', paint: 'ash', one: 'the dead' },
};
// What is done. odd: how strange it looks to a neighbour, 0 to 1. they: what whoever does it is called.
export const ACTS = {
  dance: { odd: 0.3, does: 'dance', they: 'Dancers', loud: 0.6 },
  sing: { odd: 0.1, does: 'sing', they: 'Singers', loud: 0.6 },
  howl: { odd: 0.6, does: 'howl', they: 'Howlers', loud: 1 },
  silence: { odd: 0.2, does: 'say nothing', they: 'Silent' },
  kneel: { odd: 0.1, does: 'kneel', they: 'Kneelers' },
  walk: { odd: 0.15, does: 'walk in a line', they: 'Walkers' },
  wash: { odd: 0.2, does: 'wash in cold water', they: 'Washers' },
  burn: { odd: 0.3, does: 'burn green branches', they: 'Burners' },
  tie: { odd: 0.05, does: 'tie strips of cloth', they: 'Ribbon Folk' },
  bury: { odd: 0.25, does: 'bury a coin', they: 'Coin Folk' },
  drum: { odd: 0.3, does: 'beat on pots', they: 'Drummers', loud: 1 },
  turn: { odd: 0.35, does: 'turn on the spot', they: 'Turners' },
};
export const WHEN = {
  dusk: 'at dusk',
  dawn: 'at first light',
  'full moon': 'when the moon is full',
  'new moon': 'when there is no moon',
};
// How many days after it was done somebody still says that this is why. `quiet`: what is asked for is that nothing happens.
export const FOR = {
  rain: { days: 6, wish: 'rain', all: true },
  harvest: { days: 24, wish: 'a good harvest', all: true },
  illness: { days: 9, wish: 'the sick to get well' },
  hunger: { days: 9, wish: 'food in the house' },
  child: { days: 72, wish: 'a child' },
  beasts: { days: 20, wish: 'the animals to be left alone', quiet: true },
  grief: { days: 12, wish: 'word from the dead' },
};
// What is asked of whoever does it, one after the other, when it has not been enough. wild: hard to keep under a neighbour's eyes.
export const RULES = {
  'no meat': { says: 'nobody eats meat', odd: 0.12 },
  'no iron': { says: 'nobody touches iron on that day', odd: 0.12 },
  'no names': { says: 'nobody says a name after dark', odd: 0.2 },
  'no hair cut': { says: 'nobody cuts their hair', odd: 0.1 },
  'no fire': { says: 'no fire burns at home that night', odd: 0.12 },
  'no roof': { says: 'nobody sleeps under a roof', odd: 0.4, wild: 1 },
  'no strangers': { says: 'nobody speaks of it to others', odd: 0.2 },
  'no debts': { says: 'nobody owes another anything', odd: -0.1 },
  shared: { says: 'whoever has bread shares it', odd: -0.1 },
};
const GIFTS = ['bread', 'milk', 'eggs', 'coin', 'hen'], // in the order in which they get dearer
  // What a trade puts before somebody's eyes all day.
  TRADE = {
    fisher: { to: ['lake', 'wind'], act: ['wash', 'silence'] },
    farmer: { to: ['earth', 'sun', 'stone'], act: ['walk', 'bury', 'kneel'] },
    woodcutter: { to: ['tree', 'bear', 'raven'], act: ['tie', 'burn'] },
    hunter: { to: ['wolf', 'stag', 'bear'], act: ['howl', 'silence'] },
    wanderer: { to: ['wind', 'sun', 'raven', 'stag'], act: ['walk', 'turn', 'dance'] },
    smith: { to: ['fire'], act: ['burn', 'drum'] },
    baker: { to: ['fire', 'earth'], act: ['kneel'] },
    miller: { to: ['wind', 'lake'], act: ['turn'] },
    weaver: { to: ['tree', 'moon'], act: ['tie', 'sing'] },
    innkeeper: { to: ['fire', 'dead'], act: ['sing', 'drum'] },
    guard: { to: ['raven', 'moon'], act: ['silence', 'walk'] },
    merchant: { to: ['wind', 'sun'], act: ['bury'] },
  };

function pick(draw, l) {
  // [[what, weight]]
  let v = draw() * l.reduce((a, x) => a + x[1], 0);
  for (const [k, w] of l) if ((v -= w) < 0) return k;
  return l[0][0];
}
const weigh = (all, more) => {
  const w = new Map(all.map(k => [k, 0.25]));
  for (const [k, v] of more) if (w.has(k)) w.set(k, w.get(k) + v);
  return [...w];
};
// The first of its kind. of: { trade, bold, kind, open, dutiful, dead (somebody they miss, by id), moon (0 full, 4 new), winter, night: heard at night: 'wolf' ... }.
// was: a rite they believe in already; the new one is likely to take after it.
export function begin(draw, wish, of = {}, was = null) {
  const t = TRADE[of.trade] ?? {},
    { bold = 0.5, kind = 0.5, open = 0.5, dutiful = 0.5 } = of,
    to = pick(draw, weigh(Object.keys(TO).filter(k => k !== 'dead' || of.dead), [
      ...(t.to ?? []).map(k => [k, 2.2]),
      ['dead', wish === 'grief' ? 9 : of.dead ? 1.5 : 0],
      ['moon', of.moon === 0 ? 1.8 : 0.2],
      ['wolf', of.winter ? 1.6 : 0],
      ['fire', of.winter ? 0.9 : 0],
      ['lake', wish === 'rain' ? 0.8 : 0],
      ['sun', wish === 'harvest' ? 0.8 : 0],
      ['earth', wish === 'harvest' ? 0.8 : wish === 'child' ? 0.5 : 0],
      [of.heard, 2.5],
      [was?.to, 7],
    ])), // prettier-ignore
    call = TO[to].call ?? 0,
    act = pick(draw, weigh(Object.keys(ACTS), [
      ...(t.act ?? []).map(k => [k, 1.2]),
      ['howl', 1.1 * call * bold],
      ['dance', 1.4 * bold * open],
      ['sing', 1.1 * open],
      ['silence', 0.9 * (1 - open)],
      ['kneel', 0.9 * dutiful],
      ['walk', 0.6 * dutiful],
      ['wash', to === 'lake' ? 1.6 : 0],
      ['tie', to === 'tree' ? 1.6 : 0],
      ['burn', to === 'fire' ? 1.6 : 0],
      ['bury', to === 'earth' ? 1.2 : 0],
      ['drum', 0.7 * bold],
      [was?.act, 1.5],
    ])), // prettier-ignore
    rite = {
      for: wish,
      act,
      to,
      when: pick(draw, [['dusk', 1.4], ['dawn', 1], ['full moon', to === 'moon' || call ? 1.6 : 0.25], ['new moon', to === 'dead' || to === 'raven' ? 0.9 : 0.15]]), // prettier-ignore
      where: TO[to].at,
      gift:
        draw() < 0.12 + 0.3 * kind
          ? pick(draw, [
              ['bread', 2],
              ['milk', 1],
              ['eggs', 1],
            ])
          : null,
      also: [],
      rules: [...(was?.rules ?? [])].slice(0, 1),
      mark: was?.mark ?? null,
      who: to === 'dead' ? (was?.who ?? of.dead) : null,
      because: {},
    };
  return rite;
}
// It was done, and did not help. Whoever goes on believing thinks that it was not done well enough. Gives a new rite and what is different in it: { rite, what, is }.
export function alter(draw, rite, of = {}) {
  const r = { ...rite, also: [...rite.also], rules: [...rite.rules], because: { ...rite.because } },
    { bold = 0.5, kind = 0.5, dutiful = 0.5 } = of,
    dearer = GIFTS[GIFTS.indexOf(r.gift) + 1],
    rules = Object.keys(RULES).filter(k => !r.rules.includes(k)),
    what = pick(draw, [
      ['gift', dearer ? 0.5 + kind + (r.for === 'harvest' ? 0.5 : 0) : 0],
      ['rule', r.rules.length < 3 ? 0.3 + dutiful : 0],
      ['act', 0.7],
      ['also', r.also.length < 2 ? 0.4 + bold : 0],
      ['when', 0.7],
      ['to', 0.35],
    ]);
  if (what === 'gift') r.gift = dearer;
  else if (what === 'rule')
    r.rules.push(pick(draw, rules.map(k => [k, k === 'no roof' ? 0.3 + bold * (TO[r.to].skin ? 2 : 0.6) : k === 'shared' ? 0.4 + kind : 1]))); // prettier-ignore
  else if (what === 'act' || what === 'also') {
    const act = pick(draw, Object.keys(ACTS).filter(k => k !== r.act && !r.also.includes(k)).map(k => [k, k === 'howl' ? 0.3 + 1.5 * (TO[r.to].call ?? 0) : 1])); // prettier-ignore
    if (what === 'also') r.also.push(act);
    else r.act = act;
  } else if (what === 'when')
    r.when = pick(draw, Object.keys(WHEN).filter(k => k !== r.when).map(k => [k, k.includes('full') ? 1.6 : 1])); // prettier-ignore
  else {
    r.to = pick(draw, Object.keys(TO).filter(k => k !== r.to && k !== 'dead').map(k => [k, 1])); // prettier-ignore
    r.where = TO[r.to].at;
    r.who = null;
  }
  return { rite: r, what, is: { gift: r.gift, rule: r.rules.at(-1), act: r.act, also: r.also.at(-1), when: r.when, to: r.to }[what] }; // prettier-ignore
}
// How strange it looks to whoever does not do it, from 0 to 1, and what it costs somebody to join.
export const odd = r => Math.min(1, Math.max(0, ACTS[r.act].odd + 0.6 * r.also.reduce((a, k) => a + ACTS[k].odd, 0) + r.rules.reduce((a, k) => a + RULES[k].odd, 0) + (r.gift === 'hen' ? 0.2 : 0) + (r.mark ? 0.1 : 0) + (r.when.includes('moon') ? 0.05 : 0) + (TO[r.to].skin && r.mark ? 0.15 : 0))); // prettier-ignore
export const cost = r => 0.05 + 0.35 * odd(r) + (r.gift ? 0.04 * (1 + GIFTS.indexOf(r.gift)) : 0);
export const wild = r => Math.min(1, 0.45 * (TO[r.to].skin ?? 0) + (r.where === 'wood' ? 0.15 : 0) + (r.rules.includes('no roof') ? 0.5 : 0)); // prettier-ignore
export const same = (a, b) => a.for === b.for && a.act === b.act && a.to === b.to && a.when === b.when;
// How far two of them are apart, 0 to 1.
export const apart = (a, b) =>
  ['for', 'act', 'to', 'when', 'gift', 'mark'].filter(k => (a[k] ?? null) !== (b[k] ?? null)).length / 6;

const HERE = { hill: 'on the hill', shore: 'by the water', 'old tree': 'under the oldest tree', 'standing stone': 'at the standing stone', fire: 'round a fire', field: 'at the edge of the field', wood: 'out in the wood', grave: 'at the grave', shrine: 'at the shrine', church: 'in the church' }, // prettier-ignore
  GIVES = { bread: 'leave bread', milk: 'pour out milk', eggs: 'leave eggs', coin: 'leave a coin', hen: 'kill a hen' }; // prettier-ignore
const list = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]);
// "dance and beat on pots on the hill when the moon is full, and leave bread for the moon". name: how to call the dead it is for.
export function words(r, name = null) {
  const to = r.to === 'dead' && name ? name : TO[r.to].one;
  return `${list([r.act, ...r.also].map(k => ACTS[k].does))} ${HERE[r.where] ?? ''} ${WHEN[r.when]}, ${r.gift ? `and ${GIVES[r.gift]} for ${to}` : `for ${to}`}`; // prettier-ignore
}
export const asks = r => r.rules.map(k => RULES[k].says);
// What the neighbours call those who do it. has: names that are taken.
export function named(draw, r, { head, place }, has = []) {
  const { they } = ACTS[r.act],
    to = r.to === 'dead' ? 'Grave' : r.to[0].toUpperCase() + r.to.slice(1),
    l = [
      [`${head}’s People`, 1],
      [`the ${they}`, 1],
      [`the ${to} ${they}`, 1.4],
      [`the ${they} of ${place}`, 0.6],
      [`the ${to} Folk`, 1.2],
      [`the Children of the ${to === 'Grave' ? 'Dead' : to}`, 0.8],
      [`the ${r.when === 'dawn' ? 'Early' : r.when === 'dusk' ? 'Evening' : r.when === 'full moon' ? 'Full Moon' : 'Dark Moon'} People`, 0.8], // prettier-ignore
    ];
  if (TO[r.to].paint === 'ash') l.push(['the Ashen', 1.6]);
  if (TO[r.to].paint === 'blue') l.push(['the Blue Hands', 1.6]);
  if (TO[r.to].paint === 'clay') l.push(['the Clay Faces', 1.6]);
  if (TO[r.to].skin && r.mark) l.push([`the ${{ wolf: 'Wolfmen', stag: 'Antlered', bear: 'Bearskins', raven: 'Feathered' }[r.to]}`, 3]); // prettier-ignore
  if (r.rules.includes('no roof')) l.push(['the Roofless', 1.6]);
  if (r.rules.includes('no names')) l.push(['the Nameless', 1.6]);
  if (r.rules.includes('shared')) l.push(['the Sharers', 1.6]);
  if (r.gift === 'milk') l.push(['the Milk Givers', 1]);
  const free = l.filter(x => !has.includes(x[0]));
  return free.length ? pick(draw, free) : `${head}’s People of ${place}`;
}
// For the drawing (camps, dances, calls and skins): what of it can be seen and heard. n: how many are in it.
export const ways = (r, n = 5) => ({
  sign: r.to,
  skins: r.mark && TO[r.to].skin ? Math.min(1, 0.35 + 0.08 * n) * TO[r.to].skin : 0,
  paint: r.mark && TO[r.to].paint ? 0.8 : 0,
  ink: TO[r.to].paint ?? null,
  dye: TO[r.to].dye,
  night: { 'full moon': 'full', 'new moon': 'new' }[r.when] ?? 'every',
  dawn: r.when === 'dawn',
  rite: { dance: 'ring', turn: 'ring', howl: 'ring', sing: 'still', silence: 'still', kneel: 'kneel', walk: 'walk', drum: 'stamp', burn: 'ring' }[r.act] ?? 'gift', // prettier-ignore
  call:
    r.act === 'howl' || r.also.includes('howl') ? 1 : r.act === 'sing' || r.also.includes('sing') ? 0.4 : 0,
  drums: r.act === 'drum' || r.also.includes('drum') ? 1 : 0,
  fire:
    r.when !== 'dawn' && (r.to === 'fire' || r.act === 'burn' || ['dance', 'howl', 'drum'].includes(r.act)),
  where: r.where,
  because: { ...r.because },
});

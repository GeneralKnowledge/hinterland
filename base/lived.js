// What a life leaves behind in somebody: what they cannot stop thinking about, what frightens them, what they hold on to; when that is stirred again; when it
// is too much; and what a few who share it come to do together. Nothing here is a list of fears, faiths or peoples. The subject of a mark is whatever the
// event was about, any noun at all: a wolf, carrots, a spider, a key, a cow by her name. The rest follows from the event: what they did in it is what
// they do again, where it was is where they go, what they lacked is what they share. Plain functions that keep nothing.
//
// A life, as much of it as is known (days; everything from 0 to 1 unless said):
//   { id, temper: { broods, bold, open }, moments, spells }
//   moments: [{ id, day, thing, did, place, when, alone, came, danger, hurt, loss, relief, wonder, good, wrong, to, seen, well, common, living }]
//      good: it was simply good, as sweet bread is. wrong: what they did to somebody else (`to`) by it. seen: how many saw whose opinion counts; well: how it looked, -1 to 1.
//      common: how many of those around had it too, 0 to 1. living: the thing is somebody, or an animal; then `thing` is best an id, for names come twice.
//      thing: what it was about. did: what they did, a word of DID. place, when: words. came: it came to where they lay or lived.
//      danger, hurt, loss: how near it came to killing them, what it did to them, what it took. relief: how well it ended against what they feared.
//   spells: [{ id, thing, way, from, until, share, usual, hard, living }]      something that went on for weeks: ate carrots, slept in reeds, was without salt
//      way: 'ate' | 'slept' | 'worked' | 'heard' | 'without' ...; share: how much of that was this; usual: how much of it is so for everybody around;
//      hard: how bad things were otherwise, so that it was this that kept them going (or, for 'without', how much they needed it)
import { hash } from './random.js';
const { max, min, exp, abs } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  or = l => 1 - l.reduce((a, v) => a * (1 - clamp(v)), 1); // several reasons together, never more than 1

// What a body can do about something. turn: which way it goes in need; they: said of several who do it together; gait: how one walks who has it in the
// legs (gaits.js); act: the movement that shows it; loud: how far it is heard. A new verb is a line; a verb nobody knows is taken as standing still.
export const DID = {
  'lay still': { turn: 'still', they: 'lie down and do not move', gait: 'glide', act: 'sleeping' },
  hid: { turn: 'away', they: 'cover their heads and wait', gait: 'wary', act: 'kneel' },
  ran: { turn: 'away', they: 'run, all of them, until nobody can', gait: 'wary', act: null },
  'kept quiet': { turn: 'still', they: 'say nothing at all', gait: 'glide', act: 'pray' },
  watched: { turn: 'still', they: 'stand and watch for it', gait: 'wary', act: 'idle-listening' },
  climbed: { turn: 'away', they: 'climb up out of reach', gait: 'stilts', act: null },
  waded: { turn: 'on', they: 'walk out into the water', gait: 'stilts', act: null },
  dug: { turn: 'work', they: 'dig, with their hands if they must', gait: 'wary', act: 'one-hand-dig' },
  struck: { turn: 'at', they: 'beat on whatever they have, as if it were there', gait: 'march', act: null, loud: 0.8 },
  stood: { turn: 'at', they: 'stand shoulder to shoulder and give no ground', gait: 'march', act: 'idle-sword' },
  shouted: { turn: 'at', they: 'shout until they are hoarse', gait: null, act: 'angry', loud: 1 },
  'called back': { turn: 'on', they: 'call, and wait for an answer', gait: 'fours', act: 'idle-a', loud: 1 },
  followed: { turn: 'on', they: 'go one behind the other where it went', gait: 'fours', act: null },
  sang: { turn: 'on', they: 'sing the same few words', gait: null, act: 'singing', loud: 0.6 },
  'carried it': { turn: 'on', they: 'carry it from hand to hand and never put it down', gait: 'bearer', act: 'ember' },
  'fed it': { turn: 'on', they: 'give it something to eat before they eat', gait: 'bearer', act: 'greeting' },
  ate: { turn: 'on', they: 'eat it together, slowly, to the last bit', gait: null, act: 'sit-ground-idle' },
  shared: { turn: 'on', they: 'break it, and everybody gets the same', gait: 'bearer', act: 'greeting' },
  counted: { turn: 'work', they: 'count, and tie a knot for each', gait: 'glide', act: 'cord' },
  held: { turn: 'still', they: 'hold on to each other', gait: null, act: 'pray' },
  wept: { turn: 'still', they: 'weep, whoever can', gait: 'glide', act: 'pray' },
}; // prettier-ignore
const known = did => DID[did] ?? DID.watched;

// ---------------------------------------------------------------- one person
const YEAR = 96;
// The dead are missed less sharply after a season or two, or nobody could go on. Not so where it was torn from them: that stays as it was for much longer.
const eased = ({ loss = 0, danger = 0, hurt = 0, day }, now, broods) => {
  const torn = min(1, 0.25 + 0.3 * loss ** 2 + 0.5 * max(danger, hurt));
  return loss * (torn + (1 - torn) * 2 ** (-max(0, now - day) / (25 + 60 * broods)));
};
// How much a moment weighs on somebody on day `now`. Being alone with it makes it more. A small thing is gone in weeks, a great one never quite.
function moment(m, now, broods) {
  const { hurt = 0, loss = 0, common = 0, good = 0, wrong = 0, seen = 0, well = 0 } = m,
    // what everybody around saw is talked out among them; what it took from somebody is still theirs
    [danger, relief, wonder] = [m.danger, m.relief, m.wonder].map(v => (v ?? 0) * (1 - 0.7 * common)),
    whole = l => clamp(or([0.75 * danger ** 1.5, 0.7 * hurt, 0.95 * l, 0.8 * wonder ** 1.5, 0.45 * relief * danger, 0.6 * good ** 1.5, 0.85 * wrong, 0.75 * seen * abs(well)]) * (m.alone ? 1.2 : 1)),
    force = whole(loss),
    age = max(0, now - m.day),
    stays = force ** 2 * (0.35 + 0.6 * broods),
    half = 6 + 2.2 * YEAR * force ** 2 * (0.5 + broods);
  return whole(eased(m, now, broods)) * (stays + (1 - stays) * 2 ** (-age / half));
} // prettier-ignore
// What everybody has all the time is not noticed; what is there day after day, and only that, gets into the head.
function spell(s, now, broods) {
  const until = min(now, s.until ?? now),
    long = max(0, until - s.from),
    { share = 1, usual = 0, hard = 0.3 } = s,
    force = clamp(share * (1 - usual)) ** 1.5 * (1 - exp(-long / 45)) * (0.3 + 0.55 * hard);
  // whoever once went without something that kept them alive goes on fearing for it long after there is plenty
  const lasts = s.way === 'without' ? 9 * YEAR * hard ** 3 : 0;
  return force * 2 ** (-(now - until) / (20 + 300 * force * (0.5 + broods) + lasts));
}
// What somebody dwells on, the strongest first; for most people on most days that is nothing. Each: { about, strength, feel, pull, fear, grief, want, did, place, when,
// came, since, from: [ids of events] }. pull: how much they are drawn to it; fear; grief: what it took; want: how they go on missing it. feel is the plainest of these in a word: 'longing', 'fear', 'grief', 'craving' or 'awe'.
// The plainest word for it.
const feels = v => {
  const [[k]] = Object.entries(v).sort((a, b) => b[1] - a[1]);
  return (k === 'pull' || k === 'fear') && v.pull > 0.15 && v.fear > 0.15 && abs(v.pull - v.fear) < 0.3 ? 'awe' : FEEL[k]; // prettier-ignore
};
const FEEL = {
  pull: 'longing',
  fear: 'fear',
  grief: 'grief',
  want: 'craving',
  guilt: 'guilt',
  shame: 'shame',
  pride: 'pride',
};
// The same small thing over and over is noticed less each time. What nearly killed them is not.
const dulled = f => f.map(x => x[0]).sort((a, b) => b - a).map((v, i) => v * min(1, v * v * 0.9 + 0.4 ** i)); // prettier-ignore
export function marks(life, now, { least = 0.22 } = {}) {
  const { broods = 0.5, bold = 0.5 } = life.temper ?? {},
    by = new Map(),
    to = about =>
      by.get(about) ??
      by
        .set(about, {
          about,
          f: [],
          pull: [],
          fear: [],
          grief: [],
          want: [],
          guilt: [],
          shame: [],
          pride: [],
          top: 0,
        })
        .get(about);
  for (const m of life.moments ?? []) {
    if (m.day > now) continue;
    const f = moment(m, now, broods);
    if (f < 0.02) continue;
    for (const thing of [m.thing].flat()) {
      const o = to(thing),
        loss = eased(m, now, broods),
        { danger = 0, hurt = 0, relief = 0, wonder = 0, good = 0, wrong = 0, seen = 0, well = 0 } = m;
      o.f.push([f, m.id]);
      // it could have, and did not: that is what makes somebody go back to it
      o.pull.push(f * clamp(wonder + good + relief * (0.4 + 0.6 * bold) * (danger > 0.3 ? 1.1 : 0.7) - 0.7 * hurt - 0.5 * loss));
      o.fear.push(f * clamp(danger * (1.15 - 0.55 * bold) * (1 - 0.65 * relief) + 0.6 * hurt));
      o.grief.push(f * loss);
      o.guilt.push(f * wrong);
      (well < 0 ? o.shame : o.pride).push(f * seen * abs(well));
      if (f > o.top) Object.assign(o, { top: f, did: m.did, place: m.place, when: m.when, came: !!m.came, living: !!m.living, to: m.to, known: m.seen > 0, since: m.day });
    }
  } // prettier-ignore
  for (const s of life.spells ?? []) {
    if (s.from > now) continue;
    const f = spell(s, now, broods);
    if (f < 0.02) continue;
    const o = to(s.thing),
      { hard = 0.3 } = s;
    o.f.push([f, s.id]);
    if (s.way === 'without') o.want.push(f);
    else {
      // whoever lived on it is thankful, or never wants to see it again, and that is theirs alone
      const kind = hash(life.id ?? 0, s.from, 2051) + 0.55 * hard - 0.5 * (s.hurt ?? 0);
      if (kind > 0.55) o.pull.push(f);
      else o.fear.push(0.6 * f);
    }
    o.way ??= s.way;
    o.living ||= !!s.living;
    if (f > o.top) Object.assign(o, { top: f, did: s.did ?? { ate: 'ate', slept: 'held', worked: 'counted', without: 'shared', heard: 'watched' }[s.way], place: s.place, when: s.when, since: s.from }); // prettier-ignore
  }
  return [...by.values()]
    .map(({ f, top: _, ...o }) => {
      const v = {
        pull: or(o.pull),
        fear: or(o.fear),
        grief: or(o.grief),
        want: or(o.want),
        guilt: or(o.guilt),
        shame: or(o.shame),
        pride: or(o.pride),
      };
      return { ...o, ...v, strength: or(dulled(f)) ** (1.35 - 0.7 * broods), feel: feels(v), from: f.sort((a, b) => b[0] - a[0]).map(x => x[1]) }; // prettier-ignore
    })
    .filter(o => o.strength >= least)
    .sort((a, b) => b.strength - a.strength || (a.about < b.about ? -1 : 1));
}
// Something is there again. around: [{ thing, near }], near 0..1: a howl far off is 0.3, the wolf itself 1; dark, alone: 0..1. Gives the one that gets to them
// most, or null: { about, how: 'nervous' | 'drawn' | 'low', much, turn, does, from }. A mark that nothing stirs lies still.
export function stirred(list, around, { dark = 0, alone = 0 } = {}) {
  let best = null;
  for (const a of around)
    for (const m of list) {
      if (m.about !== a.thing) continue;
      const nervous = m.strength * (m.fear + 0.25 * m.grief) * (0.45 + 0.55 * a.near) * (1 + 0.35 * dark + 0.25 * alone),
        drawn = m.strength * m.pull * (0.5 + 0.5 * a.near),
        low = m.strength * m.grief * 0.9,
        much = clamp(max(nervous, drawn, low));
      if (much < 0.08 || much <= (best?.much ?? 0)) continue;
      const how = much === clamp(nervous) ? 'nervous' : much === clamp(drawn) ? 'drawn' : 'low',
        d = known(m.did);
      // a little of it shows in the hands; with much of it they do what they did then
      best = { about: m.about, how, much, turn: much > 0.35 ? (how === 'nervous' && d.turn === 'on' ? 'away' : d.turn) : 'restless', does: much > 0.35 ? m.did : null, from: m.from };
    } // prettier-ignore
  return best;
}
// How much somebody carries today, 0..1, and what is most of it. awake: nights without proper sleep; hungry, cold, pain: 0..1; stirs: what stirred() gave, today.
export function strain({ awake = 0, hungry = 0, cold = 0, pain = 0, alone = 0, stirs = [] } = {}, list = []) {
  const l = {
    awake: 0.8 * (1 - exp(-((awake / 4) ** 2))),
    hungry: 0.45 * hungry,
    cold: 0.3 * cold,
    pain: 0.5 * pain,
    alone: 0.2 * alone,
    fear: 0.75 * or(stirs.filter(s => s?.how === 'nervous').map(s => s.much)),
    grief: 0.55 * or(list.map(m => m.strength * m.grief)),
  };
  return { much: or(Object.values(l)), most: Object.entries(l).sort((a, b) => b[1] - a[1])[0][0] };
}
// It was too much. What that looks like is not drawn from a hat: they do what they did the worst time before, and cannot stop. Null while they hold.
// { does, turn, about, days, from }. turn 'at': they go for whatever is nearest; 'away': they are gone, and somebody has to look for them.
export function breaks(load, list, { bold = 0.5, broods = 0.5 } = {}, id = 0, day = 0) {
  const holds = 0.72 + 0.14 * bold - 0.12 * broods + 0.1 * hash(id, 5, 2052);
  if (load.much < holds || hash(id, day, 2053) > (load.much - holds) * 2.2 + 0.25) return null;
  const m = list[0],
    does = m?.did ?? (load.most === 'awake' ? 'wept' : bold > 0.6 ? 'shouted' : 'lay still');
  return { does, turn: known(does).turn, about: m?.about ?? null, days: 1 + Math.round(5 * load.much * (0.5 + broods)), most: load.most, from: m?.from ?? [] }; // prettier-ignore
}

// What a mark makes somebody want, the strongest first: { want, of, to, much, quietly, place, when, from }. This is where a deal, a favour, a lie or a journey can begin;
// how they go about it is not decided here. want:
//   'have' more of it; 'store' it, never to be without; 'near' it, for it lives; 'see' it again; 'keep' what is left of it; 'away' from it, or somebody beside them;
//   'mend' what they did, to `to`; 'show' it once more; 'hide' that it was so, or prove otherwise. quietly: they would rather nobody knew why.
export function wants(list) {
  const what = m =>
    ({
      longing: m.living ? 'near' : 'have',
      craving: m.living ? 'near' : 'store',
      awe: 'see',
      grief: 'keep',
      fear: 'away',
      guilt: 'mend',
      pride: 'show',
      shame: 'hide',
    })[m.feel];
  return list.map(m => ({ want: what(m), of: m.about, to: m.to ?? null, much: m.strength, quietly: m.feel === 'shame' || (m.feel === 'guilt' && !m.known), place: m.place ?? null, when: m.when ?? null, from: m.from })); // prettier-ignore
}

// ---------------------------------------------------------------- several of them
// What people who live together share. lives: the first is whoever they gathered round, whose voice counts for more. Things nobody else has a mark of stay
// that person's own; what several have, or one so strongly that the others hear of it every night, becomes everybody's. Null while there is nothing.
// around: the lives of their neighbours, if they have any. What those carry just as much does not set this group apart, and is taken off.
export function shared(lives, now, { around = [] } = {}) {
  const others = new Map(),
    n = lives.length;
  for (const l of around) marks(l, now).forEach((m, j) => others.set(m.about, (others.get(m.about) ?? 0) + (m.strength * (j ? 0.6 : 1) * (n + 0.6)) / around.length)); // prettier-ignore
  const all = lives.map(l => marks(l, now)),
    by = new Map();
  all.forEach((list, i) =>
    list.forEach((m, j) => {
      const o = by.get(m.about) ?? by.set(m.about, { about: m.about, much: 0, who: [] }).get(m.about),
        f = m.strength * (i ? 1 : 1.6) * (j ? 0.6 : 1);
      o.much += f;
      o.who.push({ who: lives[i].id, f, m });
    }),
  );
  const l = [...by.values()].map(o => ({ ...o, much: (o.much - (others.get(o.about) ?? 0)) / (0.6 + 0.4 * n) })).sort((a, b) => b.much - a.much || (a.about < b.about ? -1 : 1)); // prettier-ignore
  if (!l.length || l[0].much < 0.3) return null;
  // they feel about it as most of them do, and do what most of them did, whoever told it best
  const whole = o => {
    o.who.sort((a, b) => b.f - a.f);
    const all = o.who.reduce((a, x) => a + x.f, 0),
      sum = k => o.who.reduce((a, x) => a + x.f * x.m[k], 0) / all,
      most = k => {
        const c = new Map();
        for (const { f, m } of o.who) if (m[k] !== undefined) c.set(m[k], (c.get(m[k]) ?? 0) + f);
        return [...c].sort((a, b) => b[1] - a[1])[0]?.[0];
      },
      v = { pull: sum('pull'), fear: sum('fear'), grief: sum('grief'), want: sum('want'), guilt: sum('guilt'), shame: sum('shame'), pride: sum('pride') },
      { m, who } = o.who[0];
    return { ...m, ...v, did: most('did'), place: most('place'), when: most('when'), way: most('way'), living: !!most('living'), came: !!most('came'), feel: feels(v), much: clamp(o.much), who, with: o.who.length, from: o.who.flatMap(x => x.m.from) }; // prettier-ignore
  };
  return { first: whole(l[0]), also: l.slice(1).filter(o => o.much > 0.22).slice(0, 3).map(whole) };
}; // prettier-ignore
// What they come to do about it, all of it out of the same events: { about, feel, act (a verb of DID), when, place, rule, from }.
//   rule: { keep, of }: 'none' nobody has it or says its name; 'last' it is never used up; 'equal' everybody gets the same; 'only' it and nothing else;
//   'names' of the dead it took are said; 'safe': it lives, and nobody harms it or lets harm come to it
export function custom(s) {
  const { first: m } = s,
    keep = {
      guilt: 'equal',
      shame: 'none',
      pride: 'last',
      fear: 'none',
      grief: 'names',
      craving: m.living ? 'safe' : 'equal',
      awe: m.living ? 'safe' : 'last',
      longing: m.living ? 'safe' : m.way === 'ate' ? 'only' : 'last',
    }[m.feel];
  return { about: m.about, feel: m.feel, act: m.did ?? 'watched', when: m.when ?? 'dusk', place: m.place ?? null, rule: { keep, of: m.about }, from: m.from }; // prettier-ignore
}

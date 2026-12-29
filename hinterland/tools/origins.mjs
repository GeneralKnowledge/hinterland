// A tool to find things out with. The peoples of base/camps.js were written by hand; here each is worked back into what must have happened to them, as plain
// events of single people, and base/lived.js is given only the events. Where the same people does not come out again, a rule or a kind of event is missing.
//   node hinterland/tools/origins.mjs            the five, and what differs
//   node hinterland/tools/origins.mjs others     events nobody wrote a people for
//   node hinterland/tools/origins.mjs stories    people out of the hundred stories: what their past makes them want
//   node hinterland/tools/origins.mjs nights     one person each: what stirs them later, and when it is too much
import { marks, wants, shared, custom, stirred, strain, breaks, DID } from '../../base/lived.js';

// n people to whom the same happened, each a little otherwise. Each of f(i) gives { moments, spells }.
const all = (n, f) =>
  Array.from({ length: n }, (_, i) => ({
    id: 100 + i,
    temper: { broods: 0.35 + 0.08 * (i % 5), bold: 0.3 + 0.12 * ((i * 3) % 5) },
    ...f(i),
  }));
const e = (id, day, thing, did, place, when, more) => ({ id, day, thing, did, place, when, ...more }),
  s = (id, thing, way, from, until, share, usual, hard, more) => ({ id, thing, way, from, until, share, usual, hard, ...more }); // prettier-ignore

export const FIVE = {
  stakes: {
    says: 'Riders came at night and burned the farms. Those who lay in a ditch under the bank lived.',
    land: { stone: 0.1 },
    now: 200,
    lives: all(9, i => ({
      moments: [
        e('raid' + i, 0, 'riders', i % 4 ? 'hid' : 'ran', 'the ditch', 'dusk', { came: 1, danger: 0.95, hurt: i % 3 ? 0.1 : 0.5, loss: i % 2 ? 0.7 : 0.2, relief: 0.2 }),
        e('smoke' + i, 40, 'riders', 'watched', 'the ditch', 'dusk', { danger: 0.5, came: 1 }),
      ],
      spells: [s('hole' + i, 'a hole', 'slept', 0, 120, 1, 0, 0.7)],
    })),
    want: { edge: 'stakes', homes: 'stakes', gait: 'wary', act: 'hid' },
  },
  reeds: {
    says: 'The river took the village in one night. Those who got up onto the reed stacks floated.',
    land: { water: 20, stone: 0.1 },
    now: 300,
    lives: all(9, i => ({
      moments: [e('flood' + i, 0, 'the water', i % 3 ? 'climbed' : 'waded', 'the shore', 'dusk', { danger: 0.9, came: 1, relief: 0.8, loss: i % 2 ? 0.8 : 0.1 })],
      spells: [s('stack' + i, 'reeds', 'slept', 1, 90, 1, 0, 0.8), s('fish' + i, 'fish', 'ate', 1, 300, 0.7, 0.2, 0.4)],
    })),
    want: { edge: 'reeds', homes: 'reeds', gait: 'stilts', act: 'climbed' },
  },
  fallen: {
    says: 'Two armies met. The few left over on both sides buried everybody, and then had nowhere to go.',
    land: { field: 100, stone: 0.2 },
    now: 250,
    lives: all(9, i => ({
      moments: [
        e('battle' + i, 0, 'battle', i % 3 ? 'stood' : 'struck', 'the field', 'dusk', { danger: 0.95, hurt: 0.3, relief: 0.6, loss: 0.7 }),
        ...[1, 2, 3].map(k => e(`grave${i}.${k}`, k, 'the dead', 'dug', 'the field', 'dusk', { loss: 0.45 })),
      ],
      spells: [s('tent' + i, 'banners', 'slept', 0, 60, 1, 0, 0.5)],
    })),
    want: { edge: 'fallen', homes: 'fallen', gait: 'march', act: 'stood' },
  },
  cords: {
    says: 'A child cried out while they hid in the rocks, and that was how they were found. They waited there for a year afterwards.',
    land: { stone: 0.9 },
    now: 420,
    lives: all(9, i => ({
      moments: [e('cry' + i, 0, 'a voice', 'kept quiet', 'the rocks', 'dusk', { danger: 0.95, loss: 0.8, relief: 0.1, came: 1 })],
      spells: [s('days' + i, 'days', 'worked', 1, 380, 0.8, 0, 0.6), s('cave' + i, 'stone', 'slept', 1, 380, 1, 0, 0.4)],
    })),
    want: { edge: null, homes: 'cords', gait: 'glide', act: 'kept quiet', more: 'web' },
  },
  embers: {
    says: 'In the long winter every fire went out. Somebody walked two days and came back with one in a bowl.',
    land: { stone: 0.2 },
    now: 260,
    lives: all(9, i => ({
      moments: [e('bowl' + i, 60, 'fire', 'carried it', 'the hearth', 'dusk', { danger: 0.8, relief: 1, wonder: 0.6, loss: i % 3 ? 0 : 0.5 })],
      spells: [s('cold' + i, 'firewood', 'without', 0, 60, 1, 0.1, 1), s('oven' + i, 'an oven', 'slept', 60, 150, 1, 0.05, 0.6)],
    })),
    want: { edge: 'embers', homes: 'embers', gait: 'bearer', act: 'carried it', fire: 'embers' },
  },
}; // prettier-ignore

// Nobody wrote a people for these.
export const OTHERS = {
  carrots: {
    says: 'The grain failed. One field of carrots did not, and they lived on nothing else until spring.',
    land: { stone: 0.1 },
    now: 190,
    lives: all(9, i => ({ moments: [], spells: [s('c' + i, 'carrots', 'ate', 0, 180, 0.95, 0.05, 0.9), s('salt' + i, 'salt', 'without', 0, 180, 0.6, 0.3, 0.5), s('barn' + i, 'cloth', 'slept', 0, 90, 1, 0, 0.6)] })),
  },
  wolf: {
    says: 'One of them met a wolf alone at night. It stood over him, and went. The others had only heard it told.',
    land: { stone: 0.1 },
    now: 60,
    lives: all(6, i => ({ moments: i ? [e('told' + i, 20, 'a wolf', 'followed', 'the wood', 'dusk', { wonder: 0.5, living: 1 })] : [e('wolf', 0, 'a wolf', 'called back', 'the wood', 'full moon', { alone: 1, danger: 0.95, relief: 1, wonder: 0.8, living: 1 })] })),
  },
  wolves: {
    says: 'In the same wood, other wolves came into the camp and took two of them.',
    land: { stone: 0.1 },
    now: 60,
    lives: all(6, i => ({ moments: [e('bite' + i, 0, 'a wolf', i % 2 ? 'shouted' : 'climbed', 'the camp', 'dusk', { came: 1, danger: 0.95, hurt: 0.4, loss: 0.5, relief: 0.1 })] })),
  },
  key: {
    says: 'She was locked in a cellar for a month, and a stranger opened the door.',
    land: { stone: 0.8 },
    now: 120,
    lives: all(5, i => ({ moments: i ? [e('t' + i, 40, 'a key', 'carried it', 'the door', 'dawn', { wonder: 0.55 })] : [e('door', 30, 'a key', 'carried it', 'the door', 'dawn', { danger: 0.8, relief: 1, wonder: 0.9, alone: 1 })], spells: i ? [] : [s('cellar', 'stone', 'slept', 0, 30, 1, 0, 1)] })),
  },
  cow: {
    says: 'All they had left was one cow. She died in the last week of winter.',
    land: { stone: 0.1 },
    now: 80,
    lives: all(7, i => ({ moments: [e('cow' + i, 40, 'a cow', i % 2 ? 'held' : 'fed it', 'the byre', 'dawn', { loss: 0.85 })], spells: [s('milk' + i, 'a cow', 'ate', 0, 40, 0.8, 0.2, 1)] })),
  },
}; // prettier-ignore

// Single people out of the hundred stories (their numbers there), each with what the story needs them to want. An animal has a life as well.
const one = (says, now, temper, moments, spells, want) => ({
  says,
  now,
  life: { id: 7, temper, moments, spells },
  want,
});
export const STORIES = {
  1: one('The guard who once had some of that sweet bread', 40, { broods: 0.6 }, [e('bite', 10, 'sweet bread', 'ate', 'the gate', 'noon', { good: 0.95 })], [s('gruel', 'gruel', 'ate', 0, 40, 0.9, 0.9, 0.3)], ['have', 'sweet bread']),
  36: one('The man in the pear tree, whose ladder is gone', 1, { broods: 0.5 }, [e('stuck', 0, 'the pear tree', 'kept quiet', 'the pear tree', 'noon', { danger: 0.2, seen: 0.7, well: -0.9 })], [], ['hide', 'the pear tree']),
  49: one('The boy who heard a wolf last week, on the way to the kiln', 7, { broods: 0.5, bold: 0.3 }, [e('howl', 0, 'a wolf', 'ran', 'the path', 'dusk', { danger: 0.6, alone: 1 })], [], ['away', 'a wolf']),
  51: one('The woman whose thief turned out to have been hungry', 30, { broods: 0.6 }, [e('stocks', 0, 'the stocks', 'shouted', 'the square', 'noon', { wrong: 0.7, to: 'the thief' })], [], ['mend', 'the stocks', 'the thief', true]),
  63: one('The dog whose master went to the war', 200, { broods: 0.9 }, [], [s('gone', 'the master', 'without', 20, 200, 1, 0, 1, { living: 1, did: 'watched', place: 'the crossroads', when: 'dusk' })], ['near', 'the master']),
  64: one('The boy who took a wooden horse', 3, { broods: 0.8 }, [e('took', 0, 'a wooden horse', 'hid', 'the step', 'dusk', { good: 0.4, wrong: 0.6, alone: 1, to: 'the other boy' })], [], ['mend', 'a wooden horse', 'the other boy', true]),
  81: one('Old Ymma, whom soldiers once carried out of her house', 2400, { broods: 0.8, bold: 0.8 }, [e('carried', 0, 'the house', 'held', 'the house', 'dawn', { loss: 0.95, hurt: 0.4 })], [], ['keep', 'the house']),
  83: one('Dagmar, for whom the battle isn’t over', 900, { broods: 0.8, bold: 0.6 }, [0, 3, 8].map(d => e('fight' + d, d, 'battle', 'struck', 'the field', 'dawn', { danger: 0.95, hurt: 0.6, loss: 0.3 })), [], ['away', 'battle']),
  89: one('The hunter whose arrow it was', 960, { broods: 0.7 }, [e('arrow', 0, 'the arrow', 'carried it', 'the next valley', 'dawn', { wrong: 1, loss: 0.2, alone: 1, to: 'the widow' })], [], ['mend', 'the arrow', 'the widow', true]),
  93: one('The healer who gave the wrong leaves', 1500, { broods: 0.6 }, [e('leaves', 0, 'the leaves', 'kept quiet', 'the hut', 'night', { wrong: 0.95, alone: 1, to: 'the apprentices' })], [], ['mend', 'the leaves', 'the apprentices', true]),
}; // prettier-ignore

export async function comes(o) {
  const { parts } = await import('../../base/camps.js'),
    got = shared(o.lives, o.now);
  if (!got) return null;
  const every = o.lives.flatMap(l => marks(l, o.now, { least: 0.1 }));
  return { got, custom: custom(got), parts: parts(got, every, o.land) };
}
const line = ({ got, custom: c, parts: p }) =>
  `about ${c.about} (${c.feel}, ${got.first.much.toFixed(2)}, ${got.first.with} people), also ${got.also.map(m => `${m.about} (${m.feel})`).join(', ') || 'nothing'}\n` +
  `   at ${c.when}, ${c.place ?? 'where they are'}: they ${DID[c.act]?.they ?? c.act}; rule: ${c.rule.keep} of ${c.rule.of}\n` +
  `   edge ${p.edge}, homes ${p.homes}, fire ${p.fire}, ${p.more.join(' + ') || 'nothing more'}, ${p.hang ? `${p.hang} hung ${p.out ? 'outside' : 'inside'}` : 'nothing hung'}, walk ${p.gait}`; // prettier-ignore

if (globalThis.process?.argv[1]?.endsWith('origins.mjs')) {
  await import('../tests/hooks.mjs');
  const what = process.argv[2] ?? 'five';
  if (what === 'stories')
    for (const [n, { says, now, life, want }] of Object.entries(STORIES)) {
      const m = marks(life, now),
        [w] = wants(m),
        got = w && [w.want, w.of, w.to, w.quietly];
      console.log(`${n}. ${says}\n   ${m.map(x => `${x.about}: ${x.feel} ${x.strength.toFixed(2)}`).join(', ') || 'nothing'} | wants to ${got?.slice(0, 3).filter(Boolean).join(', ')}${w?.quietly ? ', quietly' : ''}${want.every((v, i) => got?.[i] === v) ? '' : '   DIFFERENT: ' + want}`); // prettier-ignore
    }
  else if (what === 'nights') {
    const [bit, war, spider] = [
      { id: 1, temper: { broods: 0.7, bold: 0.25 }, moments: [e('bite', 0, 'a wolf', 'hid', 'the hut', 'dusk', { came: 1, alone: 1, danger: 0.95, hurt: 0.6 })] },
      { id: 2, temper: { broods: 0.5, bold: 0.95 }, moments: [0, 9, 20, 41].map(d => e('fight' + d, d, 'battle', 'struck', 'the field', 'dawn', { danger: 0.9, relief: 0.95, wonder: 0.4 })) },
      { id: 3, temper: { broods: 0.9, bold: 0.2 }, moments: [e('spider', 0, 'a spider', 'ran', 'the bed', 'dusk', { came: 1, alone: 1, danger: 0.6, hurt: 0.5 })] },
    ]; // prettier-ignore
    for (const [who, l, thing] of [['bitten by a wolf', bit, 'a wolf'], ['four battles, won', war, 'battle'], ['woke with a spider', spider, 'a spider']]) {
      const m = marks(l, 90),
        st = stirred(m, [{ thing, near: 0.35 }], { dark: 1 });
      console.log(who, '|', m.map(x => `${x.about}: ${x.feel} ${x.strength.toFixed(2)}`).join(), '|', st ? `${st.how} ${st.much.toFixed(2)}: ${st.does ?? 'restless'}` : 'nothing');
      let day = 0;
      for (; day < 30; day++) {
        const b = breaks(strain({ awake: day, stirs: [st] }, m), m, l.temper, l.id, day);
        if (b) { console.log(`   with ${thing} about and no sleep, breaks in night ${day}: ${b.does} (${b.turn}) for ${b.days} days`); break; }
      }
    } // prettier-ignore
  } else
    for (const [k, o] of Object.entries(what === 'others' ? OTHERS : FIVE)) {
      const r = await comes(o);
      console.log(`${k}: ${o.says}\n   ${r ? line(r) : 'nothing came of it'}`);
      if (!r || !o.want) continue;
      const bad = Object.entries(o.want).filter(([q, v]) => (q === 'act' ? r.custom.act : q === 'more' ? (r.parts.more.includes(v) ? v : null) : r.parts[q]) !== v); // prettier-ignore
      console.log(
        bad.length
          ? `   DIFFERENT: ${bad.map(([q, v]) => `${q} should be ${v}`).join(', ')}`
          : '   the same people',
      );
    }
}

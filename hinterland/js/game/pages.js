// The pages one can open: what to build, who thinks what of the traveller and what has happened, and the map.
import { YEAR } from 'base/world.js';
import { RANKS } from 'base/trade.js';
import { Leaf } from 'base/leaf.js';
import { binder } from 'base/binder.js';
import { Chart } from 'base/chart.js';
import { Sketch } from 'base/sketch.js';
import * as atlas from '../atlas.js';
import { POWERS } from '../powers.js';
import { told } from '../told.js';

const SIDE = { throne: 'throne', free: 'free' };

export function pages(g) {
  const { st, shell, craft, errands, standing, ledger, roads, date, soar, foothold, visit } = g;
  const plans = new Leaf({
    title: 'Build something',
    onShut: () => shell.play(),
    lines: () => [
      {
        text: `You have ${st.bag.wood} wood. A plan costs nothing: peg it out, then bring the wood a piece at a time.`,
        small: 'Nobody needs you to build anything.',
      },
      { head: 'A cabin of any shape' },
      {
        text: 'Draw its walls on the ground with a finger, round what is there. Trees can be its corners.',
      },
      { act: ['Draw it', () => shell.aside(sketch)] },
      { head: 'Something to look at' },
      { act: ['Sit down and draw', () => g.journal.open()] },
      { head: 'Something small, with a knife' },
      { text: 'Snares, a fish trap, a spoon, a wooden horse.' },
      { act: ['Sit down and whittle', () => shell.aside(g.traps.page)] },
      ...[...craft.plans(), g.traps.plan(), g.drives.plan()].flatMap(p => [
        { head: `${p.name[0].toUpperCase()}${p.name.slice(1)}${p.wood ? `, ${p.wood} wood` : ''}` },
        p.why
          ? { text: p.why }
          : {
              act: [
                p.kind === 'fire' ? 'Light it here' : p.kind === 'tent' ? 'Pitch it here' : 'Peg it out here',
                () => {
                  shell.play();
                  p.act();
                },
              ],
            },
      ]),
    ],
  });
  const sketch = new Sketch({
    title: 'Draw a cabin',
    me: () => ({ x: st.x, z: st.z, yaw: g.facing() }),
    ground: g.sample,
    wet: (x, z) => g.water(x, z) > g.sample(x, z),
    trees: (x, z, r) =>
      g.grove.around(x, z, r).map(({ d }) => {
        const t = g.grove.at(d.x, d.z);
        return { x: d.x, z: d.z, r: t ? craft.felling.thick(t) : 0.4 };
      }),
    blocks: (x, z) => craft.taken(x, z),
    say: plan => craft.judge(plan),
    options: [
      {
        key: 'roof',
        name: 'Roof',
        of: [
          ['straw', 'straw'],
          ['grass', 'grass'],
        ],
      },
      {
        key: 'ends',
        name: 'Ends',
        of: [
          ['slope', 'sloping'],
          ['gable', 'gables'],
        ],
      },
      {
        key: 'floor',
        name: 'Floor',
        of: [
          ['boards', 'boards'],
          ['earth', 'earth'],
        ],
      },
      {
        key: 'hearth',
        name: 'Hearth',
        of: [
          ['yes', 'yes'],
          ['no', 'none'],
        ],
      },
      {
        key: 'inside',
        name: 'Inside',
        of: [
          ['one', 'one room'],
          ['several', 'several rooms'],
        ],
      },
      {
        key: 'make',
        name: 'Make',
        of: [
          ['plain', 'plain'],
          ['fine', 'fine, with a porch'],
        ],
      },
    ],
    onShut: () => shell.play(),
    done: plan => {
      shell.play();
      craft.peg(plan);
    },
  });
  const ago = d => {
      const n = Math.round(date() - d);
      return n < 1
        ? 'today'
        : n < 2
          ? 'yesterday'
          : n < YEAR
            ? `${n} days ago`
            : n < 2 * YEAR
              ? 'last year'
              : `${Math.floor(n / YEAR)} years ago`;
    },
    named = id => roads.name1(id),
    leafed = (title, lines) => new Leaf({ title, lines, onShut: () => shell.play() });
  // ---- the book one carries: oneself, what one has (having.js), people, what was said and what has happened, and the map
  // How one feels, in words and never as a bar. Whoever has something to add to it pushes a function on g.feels that gives a line or nothing.
  const feels = [
    () =>
      st.hp > 0.95
        ? null
        : st.hp > 0.7
          ? 'You have a few bruises.'
          : st.hp > 0.4
            ? 'You are hurt. It would be as well to sit down somewhere for a while.'
            : 'You are badly hurt, and the edges of everything are dark.',
  ];
  const leaf = leafed(
    () => g.life.now?.name ?? 'You',
    () => {
      const l = [],
        part = (head, lines) => lines.length && l.push({ head }, ...lines),
        say = list => list.map(text => ({ text })),
        own = g.life.notes(),
        how = feels.map(f => f()).filter(Boolean);
      if (how.length) l.push(...say(how));
      if (g.healing.mine.bottles && st.hp < 0.9)
        l.push({
          act: [
            'Drink a medicine yourself',
            () => {
              g.healing.drink();
              leaf.start();
            },
          ],
        });
      if (st.kit.skin)
        l.push({
          act: [
            `Drink from your waterskin, ${st.kit.skin} left`,
            () => {
              st.kit.skin--;
              st.hp = Math.min(1, st.hp + 0.12);
              leaf.start();
            },
          ],
        });
      part('Your life', say(own));
      part('On the land', say(g.farms.notes()));
      part('What you have been asked', say([...errands.notes(), ...g.offices.notes()]));
      part(
        'At court',
        g.cities.flatMap(c => c.hall.notes(() => leaf.start())),
      );
      part('What is held against you', g.law.notes());
      part('People of the wild', g.wild.notes());
      if (g.healing.mine.learned) part('What you know', say(['How the healer makes a medicine: two handfuls of flowers and one of mushrooms, at any fire.'])); // prettier-ignore
      if (g.creed.any)
        l.push({ act: [g.creed.mine ? 'What you preach' : 'Who goes with you', () => g.creed.open()] });
      if (!l.length)
        l.push(
          { text: 'You are well, you owe nobody anything, and nobody is waiting for you.' },
          {
            text: '',
            small: 'Once somebody asks something of you, or holds something against you, it stands here.',
          },
        );
      return l;
    },
  );
  // Who thinks what of the traveller, and why.
  const people = leafed('What people think of you', () => {
    const l = [],
      near = g.life.circle(),
      T = roads.trade;
    if (near.length) l.push({ head: 'Those who know you' }, ...near, { head: 'The powers of the land' });
    if (st.evil > 0.08)
      l.push({
        text:
          st.evil > 0.5
            ? 'People have heard what you do to those who never harmed you.'
            : 'There is some talk about what you have done to people who never harmed you.',
        small: 'Nobody but the Takers likes that. It fades slowly.',
      });
    const none = [];
    for (const id of standing.ids) {
      const v = standing.of(id),
        p = POWERS[id],
        deeds = SIDE[id]
          ? ledger
              .deeds({ by: 'you' }, 60)
              .filter(e => e.to === id || roads.sideOf(e.to) === id)
              .slice(0, 3)
          : [],
        why = deeds.map(e => told(e, named, ago(e.day)));
      for (const o of standing.ids)
        if (o !== id) {
          const f = standing.feels(id, o),
            n = (st.fame[o] ?? 0) - 0.32;
          if (n > 0.03 && f < -0.2) why.push(`You are friendly with ${POWERS[o].name}.`);
        }
      const h = SIDE[id] ? T.heat(id) : 0,
        r = T.rank(h);
      if (r >= 0) why.push(`You are wanted. The next to come: ${RANKS[r].name}.`);
      if (!why.length && Math.abs(v) < 0.02) {
        none.push(p.short.replace(/^The /, 'the '));
        continue;
      }
      l.push(
        { head: p.short },
        { text: `${p.short} ${standing.word(v, p.many)}.`, mark: v, small: why.join(' ') },
      );
    }
    if (none.length)
      l.push({
        text: `${none.length === standing.ids.length ? 'Nobody has an opinion of you yet: not' : 'No opinion of you:'} ${none.length > 1 ? `${none.slice(0, -1).join(', ')} or ${none.at(-1)}` : none[0]}.`,
      });
    return l;
  });
  // What was said on the screen and has gone again, and what people talk about.
  const talk = leafed('What you have heard', () => {
    const l = [],
      heard = [...st.heard].reverse(),
      news = roads.trade.tales.around(
        st.x,
        st.z,
        {
          kind: [
            'war',
            'peace',
            'judged',
            'let back',
            'taken',
            'crowned',
            'slain',
            'overthrown',
            'took for what they know',
            'learned it',
            'a horde gathers',
            'took the heir',
            'would not pay',
            'kept both',
            'the heir came home',
            'marched on the horde',
            'the horde marches',
            'laid siege',
            'built for the siege',
            'came out at them',
            'opened to them',
            'siege given up',
            'stormed the city',
            'the horde is no more',
            'took the city',
            'took the seat',
            'a puppet on the seat',
            'is the law now',
            'judged their way',
            'gathered in the square',
            'fought for the lead',
            'the city rose',
            'the yoke is broken',
            'regent',
            'would be ruler',
            'rose and lost',
            'gave it back',
            'everybody knows',
            'dismissed',
            'fed the poor',
            'feeds the poor',
            'talked round',
            'would not hear of it',
            'sent from court',
            'no more bread',
            'riot',
            'most are bound',
            'born to it',
            'taken for it',
            'land taken',
            'ran from their lord',
            'unbound',
            'bonds broken',
            'gave them bread',
            'would not strike',
            'put down',
            'spoke against',
            'condemned',
            'carried to the grave',
            'burnt in the market',
            'threw stones',
            'burnt down',
            'opened the granary',
            'fought over the seat',
            'died',
            'broken',
            'went over',
            'hungry',
            'sickness',
            'clawed',
            'mauled',
            'glimpsed',
            'it was a man',
            'laid at their door',
            'left to them',
            'would not sell it',
            'knew it again',
            'doubted it',
            'would not hear it',
            'owned up to it',
            'their name was cleared',
            'many died',
            'stores gone',
            'no game',
            'wood gone',
            'cold',
            'sacked',
            'armoury burnt',
            'left empty',
            'settled',
            'came among them',
            'accused',
            'trader killed',
            'fell avenging',
            'bread refused',
            'road given up',
            'bad harvest',
            'murdered',
            'beaten',
            'called',
            'scattered',
            'taken in',
            'killed a bear',
          ],
        },
        14,
      );
    let day = null;
    for (const { t, d } of heard) {
      if (ago(d) !== day) l.push({ head: (day = ago(d)).replace(/^./, c => c.toUpperCase()) });
      l.push({ text: t });
    }
    if (!heard.length)
      l.push({ text: 'Nothing yet. What is said to you, and what you notice, can be read again here.' });
    l.push({ head: 'What people talk about' });
    for (const e of news) l.push({ text: told(e, named, ago(e.day)) });
    if (!news.length) l.push({ text: 'Nothing, for once.' });
    return l;
  });
  shell.told = t => {
    st.heard.push({ t, d: Math.round(date() * 100) / 100 });
    if (st.heard.length > 30) st.heard.splice(0, st.heard.length - 30);
  };
  // The map. Everything is on it already; what has been found could be all there is, one day.
  const chart = new Chart({
    paint: atlas.paint,
    things: (...a) => {
      const o = atlas.things(...a);
      o.places.unshift(...(g.friends?.marks() ?? []));
      o.places.push(
        ...errands.marks(),
        ...g.farms.marks(),
        ...g.life.marks(),
        ...g.wild.marks(),
        ...g.fields.marks(),
      );
      return o;
    },
    about: atlas.about,
    font: 'Grenze, "Palatino Linotype", Palatino, Georgia, serif',
    me: () => st,
    first: { x: 2300, z: 800, wide: 20000 },
    key: [
      ['#334f29', 'Forest'],
      ['#8e9852', 'Grass'],
      ['#d0a470', 'Desert with towns'],
      ['#e2c28c', 'Old desert'],
    ],
    onShut: () => shell.play(),
    acts: [
      [
        'Fly over it',
        p => {
          shell.play();
          shell.blink(() => soar(p.x, p.z, p.mark === 'land' ? 2500 : 220));
        },
      ],
      [
        'Go there',
        p => {
          shell.play();
          shell.blink(() => {
            const q = foothold(p.x + (p.name && p.mark !== 'land' ? 26 : 0), p.z + (p.mark ? 12 : 0));
            visit({ ...q, yaw: Math.atan2(q.x - p.x, q.z - p.z), pitch: 0 });
          });
        },
      ],
    ],
  });
  const book = binder(shell, [
    { name: 'You', icon: 'you', page: leaf },
    { name: 'Things', icon: 'pack', page: g.gear },
    { name: 'People', icon: 'people', page: people },
    { name: 'Heard', icon: 'heard', page: talk },
    { name: 'Map', icon: 'map', page: chart },
  ]);
  // What is read and not carried about
  const shelf = new Leaf({
    title: 'Your shelf',
    onShut: () => shell.menu(),
    lines: () => [
      { act: ['Your journal', () => g.journal.open()] },
      { text: '', small: 'Draw what you see, and look at what you have drawn.' },
      { act: ['Your maps', () => g.papermaps.open()] },
      { text: '', small: 'On paper, as somebody has drawn them for you.' },
      { act: ['The books of legends', () => g.legends()] },
      { text: '', small: 'Every family’s story, as they tell it.' },
    ],
  });
  return { plans, sketch, leaf, people, talk, chart, book, shelf, feels };
}

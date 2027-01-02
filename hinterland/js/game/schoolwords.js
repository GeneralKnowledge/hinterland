// What one says and does in the house that keeps fighters (js/schoolyard.js): at the gate, with those who practise, with whoever has the whip, with whoever owns them.
// The rules are base/school.js's; here they are put in front of whoever plays.
import { Leaf } from 'base/leaf.js';
import { hash } from 'base/random.js';
import { GATE, SEAT } from 'base/school.js';
import { Z0, SX, SZ } from 'base/schoolhouse.js';

const { hypot, abs, floor } = Math,
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  pick = (l, u) => l[floor(u * l.length) % l.length];

const often = n => ['never', 'once', 'twice'][n] ?? `${n} times`;

// How they came to be here, as they say it themselves.
const CAME = {
  debt: 'I owed. Somebody bought what I owed, and me with it',
  sold: 'I was sold. It was done at a table, and I was not at the table',
  bread: 'I was hungry. They have bread here. That is the whole of it',
  glory: 'I came by myself. You need not look at me like that',
};
export function story(P, m) {
  const owes = Math.ceil(m.owes),
    l = [`“${CAME[m.why] ?? CAME.debt}.”`];
  if (owes > 0) l.push(`${owes} coin are still written against them. An afternoon won takes seven off.`);
  else l.push('Nothing is written against them any more.');
  l.push(m.won + m.lost ? `They have won ${often(m.won)} before people, and lost ${often(m.lost)}.` : 'They have not stood there yet when the gate was open.'); // prettier-ignore
  return l;
}
// A line in passing, as they say it: whoever shows it puts the marks round it. n: how often they have been asked.
export function line(P, m, n) {
  const day = floor(P.day),
    u = hash(num(m.id), day + n, 3520),
    h = P.s.house,
    whip = P.name(h.whip),
    row = h.row && [h.row.a, h.row.b].includes(m.id) ? P.name(h.row.a === m.id ? h.row.b : h.row.a) : null;
  if (m.id === h.whip)
    return pick(['Not the head. I have said it four times today. Not the head.', 'I was on that sand nine years. Now I have this.', 'If I do not stop it, somebody up there will. They would do it with less care.', 'A dead one is worth nothing, and a tired one is worth half. Remember that when you think that I am kind.', `${Math.ceil(m.owes)} coin. That is what I owe. People think whoever has the whip owes nothing.`], u); // prettier-ignore
  if (m.hurt > day) return pick(['It only hurts when I do something. So I do nothing. They let me, until the day after tomorrow.', 'Do not touch that.', 'The one who did it has said sorry. We share a wall.'], u); // prettier-ignore
  if (row && u < 0.5) return `Me and ${row}, next time the gate is open. ${h.lord.name} thinks it will draw people. It will.`; // prettier-ignore
  if (m.mood < -0.3) return pick(['Do not look at the gate. Everybody looks at the gate.', 'There are four of them with spears. There are more of us than that. I only say that I can count.', `${whip} is not the worst. ${whip} has a door that shuts, that is all.`, 'Do you know what they ate up there yesterday? I do. I can smell.'], u); // prettier-ignore
  return pick(['Wood is heavier than iron. That is on purpose. Afterwards iron is nothing.', 'We take care of each other’s hands. On the day we shall not, but today is not the day.', 'You hear them up there before you see them. It goes into your knees. Then it goes away.', `I have ${m.won + m.lost || 'no'} strokes on my wall.`, 'In the pit in the city they use their fists. I thought that was hard.', 'When they lift the cup, you live. Nobody knows why it is a cup.', `${h.lord.name} knows all our names. It is like being a horse, but a good one.`], u); // prettier-ignore
}
const LORD = [
  'Look at their shoulders. I had them fed on beans and barley for that.',
  'Everybody tells me that it is cruel. Then they ask when it is open next.',
  'I know what each of them cost. I try not to know it while they are fighting.',
  'Stand here. From here one sees it as it is meant.',
];

export function schoolwords(g) {
  const { st } = g; // g.shell comes later than this
  let title = '',
    lines = () => [],
    said = '';
  const leaf = new Leaf({
      title: () => title,
      lines: () => lines(),
      onShut: () => g.shell.play(),
      low: true,
    }),
    again = f => () => {
      const y = leaf.el.scrollTop;
      if (f() === false) return;
      leaf.start();
      leaf.el.scrollTop = y;
    },
    open = (t, l) => {
      title = t;
      lines = l;
      said = '';
      g.shell.aside(leaf);
    },
    cap = s => s[0].toUpperCase() + s.slice(1),
    when = P => {
      const n = P.s.house.next - floor(P.day);
      return P.open ? 'today' : P.s.house.day?.show && P.day % 1 < GATE ? 'this afternoon' : n < 1 ? 'soon' : n === 1 ? 'tomorrow' : `in ${n} days`; // prettier-ignore
    };
  const signs = P => {
    const { you } = P.s,
      day = floor(P.day);
    if (you.stands?.day === day) return [{ text: 'Your name is on the board for this afternoon.' }];
    if (you.signs) return [{ text: `You have said that you will stand there. That is ${when(P)}.` }];
    return [
      ...(you.away !== undefined && day - you.away < 30 ? [{ text: '“They called your name, and there was nobody. It took me a while to make them stop laughing.”' }] : []), // prettier-ignore
      {
        act: ['Ask to fight when the gate is next open', again(() => (P.signs(), (said = `“You?” A long look, from the feet upwards. “Good. People like to see somebody from the road. It is ${when(P)}. Be here.”`)))], // prettier-ignore
      },
      { text: '', small: 'With iron, before everybody. What you are paid depends on how it ends, and you need not be dead for it to hurt.' }, // prettier-ignore
    ];
  };
  const fighter = (yard, a) => {
    const P = yard.rules,
      m = a.m,
      day = floor(P.day),
      { bag } = st,
      whip = P.s.house.whip === a.id,
      at = P.phase(yard.u),
      l = [...story(P, m).map(text => ({ text }))];
    if (said) l.unshift({ text: said });
    if (whip) l.push(...signs(P));
    else if (m.hurt > day) l.push({ text: 'They are not to be hit today, by anybody.' });
    else if (['posts', 'pairs', 'two', 'mass', 'free'].includes(at))
      l.push({ act: [`Practise with ${a.p.name}`, () => (g.shell.play(), yard.spars(a.id))] }, { text: '', small: 'With wood. Nobody is to be hurt.' }); // prettier-ignore
    const cost = P.price(a.id);
    if (bag.coin >= cost)
      l.push({
        act: [`Buy ${a.p.name} free, ${cost} coin`, again(() => {
          bag.coin -= P.ransoms(a.id);
          g.shell.play();
          g.hint(`${P.s.house.lord.name} has it counted twice. Then the gate is opened for ${a.p.name}, who stands there, and does not know which foot.`, 8); // prettier-ignore
          return false;
        })], // prettier-ignore
      });
    else l.push({ text: `It would take ${cost} coin to have them let go.` });
    if (!whip && m.mood < -0.15 && m.why !== 'glory' && P.s.you.known >= 0.3) {
      if (P.s.you.door !== undefined && day - P.s.you.door < 4) l.push({ text: '“Not here,” they say, without moving their mouth. “We know which door.”' }); // prettier-ignore
      else l.push({ act: ['Say that the small door will not be barred', again(() => (P.unbars(), (said = 'They go on winding the rag round their hand. “Which night?” they say. You say that it is for them to choose.')))] }, { text: '', small: 'If they try it, some of them may not live. And it will be known who had been there.' }); // prettier-ignore
    }
    return l;
  };
  const gate = yard => {
    const P = yard.rules,
      { bag } = st,
      way = P.way(),
      l = said ? [{ text: said }] : [];
    if (yard.let) return [...l, { text: 'The gate is open.' }];
    if (way === 'fights' || way === 'guest')
      l.push({ act: ['Have it opened', again(() => ((yard.let = 90), (said = way === 'fights' ? '“You are the one from the road. They are waiting for you.”' : '“You again. Mind the sand, they are at it.”')))] }); // prettier-ignore
    else if (bag.coin >= SEAT)
      l.push(
        { text: '“They are only practising. If you want to see it from below, it is two coin.”' },
        { act: [`Give ${SEAT} coin`, again(() => ((bag.coin -= SEAT), P.pays(SEAT), (yard.let = 90), (said = 'It goes into a bowl. A bar is lifted on the other side.')))] }, // prettier-ignore
      );
    else l.push({ text: '“It is two coin from below. From the stairs it costs nothing.”' });
    l.push({ text: `The gate is open to everybody ${when(P)}.` });
    return l;
  };
  const near = (yard, x, z, y) => {
    let best = null,
      least = 2.4;
    for (const a of yard.actors.values()) {
      if (!a.m && a.id !== 'lord') continue; // guards and guests have nothing to say but what anybody says
      const d = hypot(a.x - x, a.z - z) + 2 * abs(a.y - y);
      if (d < least && !a.scene && !a.lies && a.want?.act !== 'sleeping') ((least = d), (best = a));
    }
    return best && { a: best, d: least };
  };
  return {
    says(p) {
      const P = p.yard?.rules,
        m = P?.man(p.of);
      p.said = (p.said ?? 0) + 1;
      if (m) return line(P, m, p.said);
      if (p.job === 'lord') return LORD[p.said % LORD.length];
      if (p.job === 'guard') return ['From the stairs it costs nothing.', 'Do not give them anything through the bars.', 'I have a cousin in there.'][p.said % 3]; // prettier-ignore
      return 'I am told that the tall one is worth looking at.';
    },
    hands(yard, st) {
      const P = yard.rules;
      if (!P?.s.house || yard.spar) return [];
      const [x, z] = yard.back(st.x, st.z),
        y = st.y - yard.at.y,
        l = [];
      if (abs(x) < 3.4 && z < Z0 + 0.2 && z > Z0 - 4 && !P.open) l.push({ d: 1.6, label: yard.let ? 'Ask at the gate' : 'Knock at the gate', act: () => open('The gate', () => gate(yard)) }); // prettier-ignore
      if (abs(x) > SX + 4 || z < -SZ - 4) return l;
      const o = near(yard, x, z, y);
      if (!o || o.a.fights) return l;
      const { a, d } = o;
      if (a.m) l.push({ d, label: `Talk to ${a.p.name}`, act: () => open(a.id === P.s.house.whip ? `${a.p.name}, who has the whip` : a.p.name, () => (a.m && P.man(a.id) ? fighter(yard, a) : [{ text: 'They have gone.' }])) }); // prettier-ignore
      else if (a.id === 'lord')
        l.push({ d, label: `Talk to ${a.p.name}`, act: () => open(`${cap(a.p.name)}, whose house this is`, () => [...(said ? [{ text: said }] : []), { text: `“${LORD[floor(P.day) % LORD.length]}”` }, { text: `${P.men.length} of them live here. ${P.name(P.s.house.whip)} has the whip.` }, ...signs(P)]) }); // prettier-ignore
      return l;
    },
  };
}

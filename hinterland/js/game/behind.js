// What one says, reads and does in the yard behind a fighting pit (js/pitback.js): training, the tub, the pot, one's own straw, the slate, and those who live there too.
// The rules are base/pitlife.js's; here they are put in front of whoever plays.
import { Leaf } from 'base/leaf.js';
import { OPEN, SHUT } from 'base/pit.js';
import { ROOMS } from 'base/pitlife.js';
import { KNOWS, steps } from 'base/practice.js';
import { KNOWN, NAMED, SHOWS } from '../pitwords.js';
import { SO } from '../pitcallers.js';
import { bad } from '../pittoil.js';
import { THINGS } from 'base/pitkeep.js';
import { after } from './after.js';
import { booth } from './booth.js';

const DUTY = { ring: 'the sand of the ring', sand: 'the yard, with the broom', water: 'the water, from the barrels by the bar to the butt', pot: 'the pot, before noon', market: 'the market, for barley' }, // prettier-ignore
  NOT = {
    sick: 'You get as far as the first breath, and are sick on the sand.',
    worn: 'Your arms do not come up. Not today.',
    hand: 'You take hold, and let go again. That hand holds nothing today.',
    leg: 'After three steps you are standing on one leg.',
    enough: 'You have done enough for one day. You could go on. Tomorrow you would know it, and sooner or later something would give.', // prettier-ignore
  },
  made = new WeakMap(),
  HOUR = 0.034; // of a day, for one thing done
export function behind(g, yard) {
  if (!made.has(yard)) made.set(yard, pages(g, yard));
  return made.get(yard);
}
// What came in the night, in the words of whoever had it done to them. o: one of back.s.news.
export function morning(o, name) {
  const by = o.by && name(o.by),
    to = o.to && name(o.to);
  if (o.what === 'unpaid')
    return `There was no coin for ${by}’s bread. They have been told that it was you who stopped.`;
  const lent = { paid: `${by} has put ${o.n} coin down beside your head, without waking you. That is what they owed`, owes: `${by} has gone round the table the other way again. They still owe you ${o.n} coin`, waits: `${by} has asked whether you slept well. You still owe them ${o.n} coin`, leaves: `There was no coin from ${by} this morning, and a servant who did not know where to look. It was ${o.n} in all`, alone: `${by} boxed last night, and looked round for you once. You had said that you would be there`, nursed: `${by} sat with you for a while in the dark, with a wet rag. You were not supposed to notice` }[o.what]; // prettier-ignore
  if (lent) return `${lent}.`;
  if (o.by === 'you') {
    if (o.stopped)
      return `You stood over ${to}’s straw, and somebody else was awake. You have been seen, and hit, and everybody knows by now.`;
    const did = { food: `Something is in ${to}’s bowl that was not in anybody else’s`, purse: `You have what was under ${to}’s straw`, hand: `You stepped on ${to}’s hand in the dark, with all your weight, and were gone` }[o.what]; // prettier-ignore
    return `${did}. ${o.seen ? 'They know who it was.' : 'Nobody saw you.'}`;
  }
  if (o.stopped === 'you')
    return `You had ${by} by the wrist, and did not let go until everybody was awake. It will be some days before that hand is of use again.`;
  if (o.stopped === 'door') return `In the night the bench before your opening moved a hand’s breadth, and stopped. In the morning ${by} has a split brow and looks at nobody.`; // prettier-ignore
  if (o.stopped) return `You woke because two people were falling over each other in the dark. ${name(o.stopped)} had been awake. The other one was ${by}.`; // prettier-ignore
  const did = {
    food: 'You are sick, and it was not the barley. Nobody else is',
    purse: 'Some of your coin is gone. The rest has been put back tidily, which is worse',
    hand: 'Somebody stood on your right hand in the night. It is thick and blue, and it does not close',
  }[o.what];
  return `${did}. ${by ? `You saw who it was. It was ${by}.` : 'You did not see who it was.'}`;
}
// What there is to do about it, one day, outside. o: a step of one of s.vows in base/order.js.
export const vow = (o, v) => ({ tell: `${o.name} was family to ${v.for.name}, and has to be told by somebody.`, join: `${o.name} has said nothing since. It is not that they have nothing to say.`, door: `${o.name} is at court, and has no love for that house.`, him: `${v.on.name} sleeps somewhere, like anybody else.` })[o.what]; // prettier-ignore
function pages(g, yard) {
  const { st, shell } = g,
    P = () => yard.house.rules,
    B = () => P().back;
  let title = '',
    lines = () => [],
    said = '';
  const leaf = new Leaf({ title: () => title, lines: () => lines(), onShut: () => shell.play(), low: true }),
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
      shell.aside(leaf);
    },
    name = id => {
      const n = P().name(id).replace(/,$/, '');
      return n[0].toUpperCase() + n.slice(1);
    },
    first = id => name(id).replace(/,.*$/, ''),
    late = () => {
      const h = yard.house.hour;
      return h > OPEN - HOUR;
    },
    time = h => Math.floor(st.T) + h;
  // How one is, for whoever feels it.
  const body = () => {
    const { you: y } = B(),
      hurt = { eyeL: 'your left eye', eyeR: 'your right eye', handL: 'your left hand', handR: 'your right hand', legL: 'your left leg', legR: 'your right leg', ribs: 'your ribs', nose: 'your nose', jaw: 'your jaw', cutL: 'a cut over the left eye', cutR: 'a cut over the right eye' }, // prettier-ignore
      l = Object.entries(y.hurt).filter(([k, v]) => hurt[k] && v > 0.12).sort((a, b) => b[1] - a[1]).map(([k]) => hurt[k]); // prettier-ignore
    return [
      { text: y.worn > 0.7 ? 'You are one bruise.' : y.worn > 0.35 ? 'It hurts to breathe in, and a little less to breathe out.' : y.worn > 0.1 ? 'You are stiff.' : 'Nothing hurts. It feels as if something were missing.', small: [l.length ? `Not right yet: ${l.join(', ')}.` : '', y.sick > 0.3 ? 'Your belly is full of knives.' : '', y.ate ? '' : 'You have had thin soup, because there was no coin for more.'].filter(Boolean).join(' ') }, // prettier-ignore
      ...[
        ['What you know about it', y.skill],
        ['Strength', y.strong],
        ['What you can take', y.tough],
        ['Quickness', y.quick],
      ].map(([text, v]) => ({ text, mark: Math.max(-1, Math.min(1, (v - 0.5) * 2)) })),
      // and what it has learnt, by having done it
      ...KNOWS.map(k => [B().knows[k] ?? 0, k]).filter(([v]) => steps(v)).sort((a, b) => b[0] - a[0]).map(([v, k]) => ({ text: KNOWN[k][steps(v) - 1] })), // prettier-ignore
    ];
  };
  // Whether there is a reason not to. They are told once that it is enough, and after that it is theirs to know.
  let told = null;
  const not = () => {
    const b = B(),
      day = Math.floor(g.date());
    if (b.spent) return b.spent;
    if (!b.enough || told === day) return null;
    told = day;
    return 'enough';
  };
  const thinks = id => {
    const v = B().likes(id, 'you');
    return v > 0.6 ? 'They would go a long way for you, and look as if they hoped that nobody would ask them to.' : v > 0.35 ? 'They move over when you come, so that there is room.' : v > 0.1 ? 'They nod.' : v > -0.15 ? 'They look at your hands, as everybody does here.' : v > -0.5 ? 'They do not look at you. It takes them some trouble.' : 'They look at you for a long time, and then at where you sleep.'; // prettier-ignore
  };
  return {
    // Somebody has come from the castle.
    order() {
      const { order: O, s } = P(),
        o = O.s,
        who = { son: `the son of ${o.of}`, daughter: `the daughter of ${o.of}`, kin: `of the house of ${o.of}` }[o.kin], // prettier-ignore
        n = first(o.friend);
      O.tells();
      s.wants = null;
      open('Somebody from the castle', () => [
        { text: `They have wiped their boots, which nobody does here. They read it from a paper. ${o.name}, ${who}, who rules here, has heard that you and ${n} would do anything for each other.` }, // prettier-ignore
        { text: `${o.name} would like to see that. Tomorrow evening, the two of you, until one is dead. If there are two who can walk afterwards, neither will.` }, // prettier-ignore
        { text: '', small: 'They fold the paper. Two of the guard stay at the door.' },
        { act: ['Look round for ' + n, () => shell.play()] },
      ]);
    },
    // How it ended, for whoever does not walk out. again(): somebody else's life
    ends(again) {
      const o = P().order.s,
        n = P().s.vows.at(-1)?.for.name ?? 'your friend';
      open('The sand', () => [
        { text: `${o.name} waits a little longer than one would think. Then a hand goes up, not very high, and the guard climbs down into the ring.` }, // prettier-ignore
        { text: `You and ${n} lie quite near each other. Somebody sweeps the sand towards you both, and then goes to fetch more.` }, // prettier-ignore
        { text: '', small: `It has been seen by six hundred people. Some of them will not forget who sat up there.` }, // prettier-ignore
        { act: ['Be somebody else', again] },
      ]);
    },
    after() {
      const { s, order } = P(),
        v = s.vows.at(-1),
        n = v.for.name;
      open(n, () => [
        { text: `Nobody shouts. ${order.s.name} claps, twice, and stops, because nobody else does. “Less dull than Tuesday,” you hear, and a purse is left at the slate.` }, // prettier-ignore
        { text: `The others carry ${n} past you. They do it well. Nobody looks at your hands.` },
        ...v.steps.map(o => ({ text: '', small: vow(o, v) })),
        { act: ['Go to your straw', () => shell.play()] },
      ]);
    },
    // Somebody has come up, and is heard out. w: { says, ways: [[an answer, f]] } (pitcallers.js); f gives what they say to that, or nothing if something else begins
    hears(who, w, done) {
      let end = null;
      open(who, () =>
        end !== null
          ? [{ text: end }, { act: ['Go on', () => shell.play()] }]
          : [
              ...w.says.map(text => ({ text })),
              ...w.ways.map(([label, f]) => ({
                act: [
                  label,
                  () => {
                    const s = f();
                    if (s === undefined) return;
                    done();
                    if (!s) return shell.play();
                    end = s;
                    leaf.start();
                  },
                ],
              })),
            ],
      );
    },
    // Something at which one trains by oneself: what of LEARNS; kind: 'dummy' for the straw man
    trains(what, kind) {
      const b = B();
      if (late()) return void g.hint('The lamps are being lit over there. It is too late for that.', 4);
      const no = (what === 'sand' ? bad(yard, 'legL', 'legR') && 'leg' : what === 'sack' ? bad(yard, 'handL') && bad(yard, 'handR') && 'hand' : bad(yard, 'handL', 'handR') && 'hand') || not(); // prettier-ignore
      if (no) return void g.hint(NOT[no], 5);
      if (what !== 'sack') return void yard.begins(what);
      if (!b.you.hit) g.hint('It comes back. Hit it when it does, and go round it with the stick. Cover up does nothing: it is a sack.', 7); // prettier-ignore
      b.you.hit = true;
      yard.onSack(kind, L => (L.landed < 14 ? (kind === 'dummy' ? 'Its face has not changed.' : 'It hangs still again before you have got your breath back.') : L.rows > 4 ? 'Three, and three, and three. Somebody behind you has counted aloud without noticing.' : L.caught > 8 ? 'You have begun to know when it comes back. So will others, when they come forward.' : kind === 'dummy' ? 'There is straw on the floor, and it is not yours.' : 'The sack hangs still again. It has learned nothing. You have, perhaps.')); // prettier-ignore
    },
    // The work of the house: 'ring', 'sand', 'water' or 'pot'.
    works(what) {
      const { work } = B();
      if (!work.takes(what)) return void g.hint(what === 'market' && work.left.market > 0.03 ? 'There is nothing in the box to buy it with. That has happened before.' : 'That has been done.', 3); // prettier-ignore
      if (what === 'market') return void g.hint('Four coin are counted into your hand. “Barley. Where everything is sold, up in the middle of the town. You will be back before the lamps are lit.” It is not a question. The door to the street is through the great room.', 9); // prettier-ignore
      if (what === 'pot' || what === 'water') return void yard.begins(what);
      g.hint(what === 'ring' ? 'It is on the sand of the ring, where the lamps are at night. You know what it is.' : 'Where it is dark, and where the straw lies. Go there and sweep.', 6); // prettier-ignore
      yard.begins('sweep', what);
    },
    // Something is left over from the market.
    change() {
      const { work } = B(),
        n = work.errand.coin,
        does = keeps => () => {
          const got = work.delivers(keeps); // before the page is gone, or it would be taken for silence
          shell.play();
          yard.brought(got, keeps);
        };
      open('The sack', () => [
        { text: 'They lift it with one hand, and put it down again. “Good. Was there anything left?”' },
        { act: [`Give back the ${n} coin`, does(false)] },
        { act: ['“No.”', does(true)] },
      ]);
    },
    serves() {
      const b = B();
      if (b.keep.served >= 20) return void g.hint('“They have had enough,” says whoever stands at the barrels.', 4); // prettier-ignore
      yard.begins('mugs');
    },
    // Whoever keeps the slate.
    keeper(id) {
      const n = first(id);
      open(`${n}, who keeps the slate`, () => {
        const { you, house } = P().s,
          b = B(),
          { work, keep } = b,
          { favour: f } = work,
          l = [],
          h = yard.house.hour,
          todo = Object.keys(DUTY).filter(j => h < OPEN - 0.02 && work.left[j] > 0.03 && !(j === 'market' && work.errand)), // prettier-ignore
          { ran } = work.s;
        l.push(said ? { text: said } : { text: ran && Math.floor(g.date()) - ran.day < 4 ? '“Look who it is. I sent you for barley once. Do you remember? I do.”' : f > 0.6 ? `${n} pushes a stool over with one foot, which they do for nobody.` : f > 0.3 ? '“You,” they say, and it sounds almost like a name.' : f > -0.1 ? `${n} goes on writing. They know who it is. They know everybody by their walk.` : f > -0.4 ? '“If you have nothing to do, I can find something.”' : `${n} looks at you as one looks at a leak.` }); // prettier-ignore
        if (work.lame) l.push({ text: '“You cannot box like that. You can carry things like that. What you do here comes off the slate until you can.”' }); // prettier-ignore
        for (const j of todo) l.push({ act: [yard.turn(j, { ring: 'Sweep the ring', sand: 'Sweep the yard', water: 'Carry water', pot: 'Stir the pot', market: 'Fetch barley from the market' }[j]), () => (shell.play(), this.works(j))] }); // prettier-ignore
        if (!todo.length) l.push({ text: '', small: h < OPEN - 0.02 ? 'Everything is done that there is to do today. In the evening somebody is needed for the mugs.' : 'There are mugs to be carried over there.' }); // prettier-ignore
        l.push({ head: 'What there is in the chest' });
        for (const [k, label, yes] of [
          ['rags', 'Linen for the hands', 'It has been a shirt, and then a sheet. It is wound twice round the thumb. Your hands will last longer in it.'], // prettier-ignore
          ['salve', 'A pot of grease for what is open', 'It smells of sheep and of something worse. What is open will close sooner.'],
          ['blanket', 'A blanket', 'Somebody has died in it, they say, but warm. You will get up less tired.'],
          ['meat', 'A piece of meat, for today', 'You eat it standing, with your back to the others. Today you will have more in you.'],
        ])
          l.push(keep.has(k) ? { text: '', small: `${label}: you have that.` } : { act: [`${label}, ${THINGS[k].price} coin`, again(() => void (said = keep.buys(k) ? yes : '“With what?”'))] }); // prettier-ignore
        const c = keep.credit;
        l.push({ head: 'The slate' });
        if (you.debt > 0) l.push({ text: `Over your name it says ${you.debt}.` });
        if (c >= 3) for (const k of c > 8 ? [5, c] : [c]) l.push({ act: [`Borrow ${k} coin. ${k + Math.ceil(k / 5)} are written down`, again(() => void (said = keep.borrows(k) ? '“Everybody thinks it is for the last time,” they say, and count it out.' : '“No.”'))] }); // prettier-ignore
        else l.push({ text: '', small: house.coin < 12 ? 'There is hardly anything in the box. They do not say so, but they keep a hand on it.' : '“I have lent you what I am going to lend you, for now.”' }); // prettier-ignore
        return l;
      });
    },
    broom() {
      open('The broom', () => [
        ...['sand', 'ring'].map(j => ({ act: [yard.turn(j, { sand: 'The yard', ring: 'The ring, on the other side' }[j]), () => (shell.play(), this.works(j))] })), // prettier-ignore
        { text: '', small: 'A coin for either. Whoever does it for somebody else has done them a kindness, and is looked at for it.' }, // prettier-ignore
      ]);
    },
    washes() {
      const { spots } = yard.plan,
        b = B();
      if (b.work.water < 0.06) return void g.hint('There is a finger of water in the butt, and something lives in it. Somebody has to carry some.', 5); // prettier-ignore
      const open_ = Object.keys(b.you.hurt).some(k => /cut|brow|cheek/.test(k));
      yard.begins('moment', {
        q: spots.wash,
        long: 6.5,
        bare: true,
        body: t => (t < 5 ? { act: 'rub' } : { plays: { name: 'wipesbrow', t: t - 5 }, act: 'idle-subtle' }),
        then: () => (b.washes(), g.hint(open_ ? 'It is red for a moment, and then only brown. What is open will close sooner.' : 'Cold, all the way to the elbows. Now it is a day.', 5)), // prettier-ignore
      });
    },
    tidies() {
      const { bed } = yard.cell('you'),
        b = B();
      yard.begins('moment', {
        look: [0.5, -0.5, 0.35],
        q: { x: bed.x, z: bed.z - 0.8 },
        yaw: Math.PI,
        long: 7,
        body: t => ({ plays: { name: 'makesbed', t } }),
        then: () => (
          b.tidies(),
          g.hint(
            'It is straw again, and not a place where somebody has lain. You will sleep better on it.',
            5,
          )
        ),
      });
    },
    // At the table: there is something to eat, and there are others.
    eats(seat) {
      const b = B(),
        h = yard.house.hour,
        what = b.eats(h),
        words = {
          bread:
            'Bread from yesterday, and something to dip it in. It is very quiet. Everybody is counting what hurts.',
          hot: 'Barley, and something that was once a carrot, and it is hot. Nobody speaks until the second half of the bowl.', // prettier-ignore
          cold: 'Nobody has stood at the pot today. It is what there was yesterday, and it has thought about it.',
          thin: 'Water that a bone has been shown to. The barley is for those who have paid.',
        }[what];
      if (what) {
        st.hp = Math.min(1, st.hp + 0.1);
        g.wants.eats({ hot: 0.7, bread: 0.45, cold: 0.4, thin: 0.15 }[what], what === 'hot');
      }
      // one after the other, by whoever sits there by then
      const had = new Set(),
        next = () => {
          // whoever says it: it is said once
          const of = s => s?.slice(s.indexOf(':')),
            s = yard.talk().find(s => !had.has(of(s)));
          had.add(of(s));
          return had.size < 5 ? s : null;
        };
      yard.begins('meal', { q: seat, seat: seat.seat, words: words ?? '', next });
    },
    // kind: 'spars', lightly; 'hard'; 'feet'; 'drill', and what
    spars(id, kind = 'spars', what) {
      if (late()) return void g.hint('The lamps are being lit over there. It is too late for that.', 4);
      const no = not();
      if (no) return void g.hint(no === 'enough' ? '“That is enough for today,” they say. “I know that face. If you want to all the same, say so again.”' : '“Not like that,” they say, and push you back with one finger.', 5); // prettier-ignore
      yard.onSand(id, kind, first(id), what);
    },
    // How the two of them want to do it.
    sand(id) {
      const n = first(id),
        b = B(),
        q = b.partner(id),
        v = b.likes(id, 'you'),
        what = b.teaches(id),
        go = (kind, what) => () => (shell.play(), this.spars(id, kind, what));
      open(`On the sand with ${n}`, () => [
        { text: q.n > 5 ? `You have stood here with ${n} so often that the sand has two hollows.` : q.n > 1 ? `You have done this before, you and ${n}.` : `“And how do you want it?” asks ${n}.` }, // prettier-ignore
        { act: ['Lightly, as it comes', go('spars')] },
        { act: ['Only the feet. Nobody hits', go('feet')] },
        ...(what !== 'feet' ? [v > 0 || q.n > 1 ? { act: [`Let them show you ${SHOWS[what]}`, go('drill', what)] } : { text: '', small: `They know ${SHOWS[what]}. They do not show that to everybody.` }] : []), // prettier-ignore
        { act: ['As if it were evening', go('hard')] },
        { text: '', small: 'The last one is felt tomorrow. It is also the one that is remembered.' },
      ]);
    },
    // From the wall, as long as it takes until one sees what they always do.
    looks(id) {
      const o = yard.is.get(id),
        b = B(),
        { st } = g,
        { at } = g.vale.rooms.now;
      if (!o) return;
      const x = st.x - at.x,
        z = st.z - at.z;
      yard.begins('moment', {
        q: { x, z },
        yaw: Math.atan2(x - o.x, z - o.z),
        look: [0.35, -0.08, 0.25],
        long: 16,
        body: () => ({ act: 'idle-foldarms' }),
        hint: `You look at ${first(id)} as one looks at weather.`,
        then: () => {
          const was = b.name.seen(id);
          b.name.saw(id, yard.works(id) ? 1 : 0.5);
          const k = b.name.seen(id),
            s = k > was && P().calls.sees(id, k).at(-1);
          g.hint(s ? SO[s](first(id)) : 'They know that you are looking. It was not much.', 7);
        },
      });
    },
    // Somebody who cannot stand: on their own straw, and somebody else beside it.
    nurses(id) {
      const b = B(),
        { sits, bed } = yard.cell(id),
        o = yard.is.get(id) ?? sits;
      if (b.work.water < 0.06)
        return void g.hint('There is no water in the butt. Somebody has to carry some.', 4);
      yard.begins('moment', {
        q: { x: o.x, z: o.z - 0.75 },
        yaw: Math.PI,
        look: [0.7, -0.35, -0.1],
        long: 9,
        body: t => ({ plays: { name: 'scrubs', t }, act: 'idle-subtle' }),
        hint: `${first(id)} says that it is nothing, and holds still.`,
        then: () => g.hint(b.keep.nurses(id) ? `The water is brown. ${first(id)} has not made a sound, and your sleeve is torn where they held it. They will stand sooner for it.` : 'That has been done today.', 6), // prettier-ignore
      });
    },
    bathes() {
      const b = B(),
        { spots } = yard.plan;
      if (b.you.bathed) return void g.hint('Once is a bath. Twice is soup.', 4);
      if (b.work.water < 0.25)
        return void g.hint('There is not enough in the butt for that. Somebody has to carry some.', 4);
      yard.begins('moment', {
        q: spots.bath,
        look: [2.4, -0.3, -0.2],
        long: 22,
        bare: true,
        body: () => ({ act: 'sitting-idle', seat: [0.2, 0.1] }),
        hint: 'It is not warm any more, and not clean. You stay in until your fingers are old.',
        then: () => (b.bathes(), g.hint('You get out. Less of you hurts than went in.', 4)),
      });
    },
    pot() {
      const { you: y } = B();
      g.hint(!B().work.cooked ? 'A bone, and a ring of yesterday. Nobody has been at it yet.' : y.ate ? 'Barley, and something that was once a carrot. There is enough of it. Sit down at the table, and somebody will hand you a bowl.' : 'Water that a bone has been shown to. The barley is for those who have paid. One coin a day, says a mark on the wall.', 5); // prettier-ignore
    },
    bars() {
      B().bars();
      g.hint('You push the bench across. It would not stop anybody. It would wake you.', 5);
    },
    straw() {
      open('Your straw', () => {
        const l = [...body()],
          b = B(),
          h = yard.house.hour,
          w = b.warned,
          own = b.s.plans.find(p => p.by === 'you'),
          on = P().s.night?.bouts.some(o => o.won === undefined && P().stand(o).flat().includes('you'));
        if (said) l.unshift({ text: said });
        if (h < OPEN - 0.02 && h > 0.02)
          l.push({ act: ['Lie there until the lamps are lit', () => (shell.play(), yard.passes(time(OPEN + 0.002), 'You hear them come in before you see the light. There are always more of them than one thinks.'))] }); // prettier-ignore
        if (on && h < SHUT && h > OPEN - 0.02)
          l.push({ text: '', small: 'You are on the bill tonight. They will not let you sleep through it.' }); // prettier-ignore
        else l.push({ act: ['Sleep until morning', () => (shell.play(), this.sleeps())] });
        if (!b.s.barred)
          l.push({ act: ['Put the bench before the opening', again(() => (b.bars(), (said = 'It would not stop anybody. It would wake you.')))], quiet: true }); // prettier-ignore
        else l.push({ text: '', small: 'The bench stands before the opening.' });
        if (w) l.push({ text: `${first(w.from)} has said, without looking at you: “I would not sleep too well tonight, if I were you. Ask ${first(w.by)} why.”` }); // prettier-ignore
        l.push({ head: 'Tonight' });
        if (own) l.push({ text: `You will get up when the others snore, and go to ${first(own.to)}.` });
        else
          for (const id of b.lives.filter(id => id !== 'you'))
            l.push({ act: [`Go to ${first(id)} when it is dark`, () => this.goes(id)], quiet: true });
        return l;
      });
    },
    goes(id) {
      const n = first(id);
      open(`${n}, asleep`, () => [
        { text: 'What for?' },
        ...[
          ['food', `Something in the bowl. ${n} will be too sick to box for a day.`],
          ['purse', 'What is under the straw.'],
          ['hand', `The hand, with all your weight. It will be four days before ${n} closes it again.`],
        ].map(([what, text]) => ({ act: [text, () => (B().goes(id, what), this.straw())], quiet: true })),
        { act: ['Nothing. Sleep', () => this.straw()] },
        { text: '', small: 'If somebody who likes them is awake, everybody will know. What is known here is paid back here.' }, // prettier-ignore
      ]);
    },
    sleeps() {
      const { calls } = P();
      calls.nightly();
      if (calls.stirs) return this.stirs();
      yard.passes(Math.floor(st.T) + (st.T % 1 > 0.05 ? 1 : 0) + 0.03);
      st.hp = 1;
      setTimeout(() => this.wakes(), 120);
    },
    // In the middle of the night somebody stands there, and they have woken in time.
    stirs() {
      const { calls } = P(),
        p = calls.stirs,
        { bed } = yard.cell('you'),
        { at } = g.vale.rooms.now;
      yard.stands = p.by;
      yard.passes(Math.max(st.T, Math.floor(st.T) + (st.T % 1 > 0.05 ? 0.975 : 0)) + 0.005);
      setTimeout(() => {
        Object.assign(st, { x: at.x + bed.x, z: at.z + bed.z - 0.55, y: at.y });
        yard.callers.faces(0);
        let end = null;
        const does = how => () => {
          const o = calls.wakes(how),
            n = first(o.by);
          end = {
            grabs: o.stopped ? `You have a wrist, and then the rest of it. It is ${n}. Neither of you says a word, and it is a strange thing to do so quietly. Then the lamp is lit, and everybody has seen it.` : `You have a wrist, and then you have not. There is a knee, and the wall. “Lie still,” says ${n}.`, // prettier-ignore
            shouts: o.stopped ? `You shout. ${first(o.stopped)} is there before you have finished, with the bench. It is ${n}, and ${n} goes, and not quickly enough.` : `You shout. Somebody tells you to be quiet. Nobody gets up. It is ${n}, and ${n} is not in a hurry.`, // prettier-ignore
            still: `You breathe as somebody breathes who is asleep, and look through your lashes. It is ${n}. You know now. You let it happen.`, // prettier-ignore
          }[how];
          leaf.start();
        };
        open('In the night', () =>
          end
            ? [{ text: end }, { act: ['Sleep, if you can', () => (shell.play(), (yard.stands = null), yard.passes(Math.floor(st.T) + (st.T % 1 > 0.05 ? 1 : 0) + 0.03), (st.hp = 1), setTimeout(() => this.wakes(), 120))] }] // prettier-ignore
            : [
                { text: 'You wake, and do not know why. There was light between the planks. Now somebody is standing in it.' }, // prettier-ignore
                { act: ['Take hold of them', does('grabs')] },
                { act: ['Shout', does('shouts')] },
                { act: ['Lie still, and see who it is', does('still')] },
              ],
        );
      }, 160);
    },
    // What whoever plays wakes up to.
    wakes() {
      const b = B(),
        news = b.s.news.splice(0),
        tonight = P().s.night?.day === Math.floor(g.date()) ? P().s.night.bouts : [],
        you = tonight.find(o => P().stand(o).flat().includes('you')),
        F = g.life.now?.morning?.(),
        ahead = tonight.length ? { text: you ? `Tonight it is you${you.with ? ' and one more' : ''}, against ${P().stand(you).find(l => !l.includes('you')).map(first).join(' and ')}.` : `Tonight: ${tonight.map(o => (o.run ? `${first(o.a)} against five` : P().stand(o).map(l => l.map(first).join(' and ')).join(' against '))).join(', and ')}.` } : { text: 'Nobody boxes tonight.' }; // prettier-ignore
      // the first one says what that day has come to, and asks
      if (F) return void after(g, { ...F, lines: [...F.lines.slice(0, 1), ...news.map(o => ({ text: morning(o, first) })), ...F.lines.slice(1), ahead] }); // prettier-ignore
      open('Morning', () => [
        ...(news.length
          ? news.map(o => ({ text: morning(o, first) }))
          : [{ text: ['Somebody coughs. Somebody tells them to stop. It is morning.', 'Nobody came. You lie there for a while and listen to that.', 'There is a line of light under the roof, and it is on the hand of whoever sleeps next to you.'][Math.floor(g.date()) % 3] }]), // prettier-ignore
        ahead,
        ...body(),
        ...(B().work.who && Object.values(B().work.who).includes('you') ? [{ text: '', small: `It is your turn today: ${DUTY[Object.keys(B().work.who).find(j => B().work.who[j] === 'you')]}. If you do not, somebody else has to.` }] : []), // prettier-ignore
        { act: ['Get up', () => (shell.play(), this.rises())] },
      ]);
    },
    // Out of the straw, and into what there is to put on.
    rises() {
      const { bed } = yard.cell('you');
      yard.begins('moment', {
        q: { x: bed.x, z: bed.z - 0.85 },
        yaw: 0,
        look: [2.7, -0.1, 0.1],
        long: 5.4,
        body: t => (t < 2.6 ? { plays: { name: 'stretches', t }, act: 'idle-subtle' } : { plays: { name: 'dresses', t: t - 2.6 }, act: 'idle-subtle' }), // prettier-ignore
      });
    },
    slate() {
      open('The slate by the door', () => {
        const l = [],
          { you, men } = P().s,
          b = B(),
          n = b.lives.length;
        if (said) l.push({ text: said });
        if (you.lives) {
          l.push({ text: you.debt > 0 ? `Over your name it says ${you.debt}. When it says nothing, the door to the street is a door like any other.` : 'Nothing is written over your name any more. Somebody has wiped it with a sleeve. You could go.', small: `You have ${st.bag.coin} in coin.` }); // prettier-ignore
          for (const c of [5, 20])
            if (you.debt > 0 && st.bag.coin >= c)
              l.push({ act: [`Pay ${Math.min(c, you.debt)}`, again(() => void (said = b.clears(c) > 0 ? 'A thumb goes over the slate, and a smaller number stands there.' : '“That is all of it,” they say, and look at you as if you had just come in.'))] }); // prettier-ignore
          if (you.due) l.push({ act: [`Take what is yours, ${you.due} coin`, again(() => void (said = `It is counted out: ${P().collects(st.bag)}.`))] }); // prettier-ignore
          l.push({
            act: ['Say when you want to box, and against how many', () => booth(g, yard.house).ring()],
          });
        }
        const { dares } = b.name;
        if (dares.length) l.push({ head: 'Chalked up beside it' });
        for (const D of dares) l.push({ text: D.to === 'you' ? `${name(D.by)}, and under it you.${D.yes ? '' : ' Somebody has drawn a small hen beside your name.'}` : D.by === 'you' ? `You, and under it ${first(D.to)}.${D.yes ? '' : ` ${first(D.to)} has wiped at it with a thumb, and it can still be read.`}` : `${first(D.by)}, and under it ${first(D.to)}. Hard, so that the chalk broke.` }); // prettier-ignore
        const mine = b.name.says('you');
        if (mine) l.push({ text: '', small: NAMED.you[mine] });
        l.push({ head: `They sleep here, ${n} of ${ROOMS}` });
        for (const id of b.lives) {
          const m = id === 'you' ? you : men.find(m => m.id === id),
            why = { debt: 'owes the house', pushed: 'was brought', glory: 'wants to be here', coin: 'has nowhere better', grudge: 'has nowhere better' }[m?.why]; // prettier-ignore
          l.push({ text: id === 'you' ? 'You' : name(id), small: `${m?.won ?? 0} won, ${m?.lost ?? 0} lost.${why ? ` ${why[0].toUpperCase()}${why.slice(1)}.` : ''}${m?.hurt > g.date() ? ' Cannot stand yet.' : ''}` }); // prettier-ignore
        }
        return l;
      });
    },
    talks(id) {
      open(name(id), () => {
        const b = B(),
          l = [],
          m = P().man(id),
          v = b.likes(id, 'you'),
          { you } = P().s,
          { night } = P().s,
          on = night?.day === Math.floor(g.date()) && night.bouts.find(o => o.won === undefined && !o.begun && !o.run && !o.with && [o.a, o.b].includes(id)); // prettier-ignore
        if (!m) return [{ text: 'They are gone.' }];
        if (said) l.push({ text: said });
        else l.push({ text: { debt: '“I owe them. You know how that is, or you would not be here.”', pushed: '“Four of them brought me. I counted. I will know them again.”', glory: '“Have you heard them, when somebody falls? I would do it for nothing. Do not tell them.”', coin: '“It is dry, and there is barley.”', grudge: '“There is somebody here I am not finished with.”' }[m.why], small: thinks(id) }); // prettier-ignore
        const O = P().order;
        if (O.on && O.s.friend === id) {
          const o = O.s;
          if (o.said) l.push({ text: o.said === 'lets' ? '“In the second round,” they say. “I have thought about it. You have somewhere to go. I have a blanket.”' : '“I will not lie down. Do not you either. Then it was at least a fight.”' }); // prettier-ignore
          else l.push({ act: ['Ask what the two of you are going to do', again(() => void (O.asks(), (said = 'They go on winding the rag round their hand, and unwind it, and wind it again.')))] }); // prettier-ignore
        }
        const w = b.warned;
        if (w?.from === id)
          l.push({ text: `They lean over. “${first(w.by)} has been asking how well you sleep.”` });
        if (!b.you.gave.includes(id)) l.push({ act: ['Share your bread, 1 coin', again(() => void (said = b.shares(id, st.bag) ? (b.likes(id, 'you') > 0.35 ? 'They break it, and give you the larger half back.' : 'They eat it quickly, with their back to the wall. “Why?” they ask.') : 'You have nothing to share.'))] }); // prettier-ignore
        const { keep } = b,
          L = keep.owed(id),
          mine = keep.owing(id);
        if (you.lives && m.hurt > g.date()) {
          if (keep.s.nursed[id] === Math.floor(g.date()))
            l.push({ text: '', small: 'You have sat with them today.' }); // prettier-ignore
          else
            l.push({
              act: ['Fetch water and a rag, and see to them', () => (shell.play(), this.nurses(id))],
            });
        }
        if (L) {
          l.push({ text: `They owe you ${L.n} coin${L.late ? ', and have for some time' : ''}.` });
          l.push({ act: ['Ask for it', again(() => void (said = { paid: 'They count it out, twice, in case it should be more than they owe.', 'not yet': '“I have not got it. Do you think I would sleep here if I had it?”', denies: '“What coin?” they say, and say it so that the others can hear.' }[keep.wants(id)]))] }); // prettier-ignore
          l.push({ act: ['“Forget it.”', again(() => void (keep.lets(id), (said = 'They look at you for the trick in it. There is none. That troubles them more.')))], quiet: true }); // prettier-ignore
        } else if (mine) l.push({ act: [`Give them back the ${mine} coin`, again(() => void (said = keep.gives(id) ? '“I had forgotten it,” they say. They had not.' : 'You have not got it.'))] }); // prettier-ignore
        else if (you.lives && v > 0.25) l.push({ act: ['Ask them for 3 coin, until you have some', again(() => void (said = keep.from(id, 3) ? 'They turn away while they look for it, so that you do not see where it was.' : '“I have less than you,” they say.'))], quiet: true }); // prettier-ignore
        if (you.lives) {
          l.push({ act: ['Go on to the sand with them', () => this.sand(id)] });
          if (v > 0.35 && b.s.sworn !== id) l.push({ act: ['Swear to look out for each other', again(() => void (said = b.swears(id) ? '“One of us sleeps, the other does not,” they say, and spit in their hand.' : '“No.”'))] }); // prettier-ignore
          if (b.s.sworn === id)
            l.push({ text: '', small: 'The two of you have sworn. When you sleep, they mostly do not.' });
          if (v > 0.1 && !P().s.wants) l.push({ act: ['Ask them to stand beside you tomorrow, two against two', again(() => void (said = P().asks('two', null, id) ? '“You take the big one,” they say.' : '“Not tomorrow.”'))], quiet: true }); // prettier-ignore
        }
        // what one can know of them, by having looked
        const N = b.name,
          k = N.seen(id),
          of = k ? P().calls.sees(id, k) : [];
        if (NAMED.them[N.says(id)]) l.push({ text: '', small: NAMED.them[N.says(id)] });
        if (k) l.push({ text: of.length ? `You have watched them. ${of.map(s => SO[s](first(id))).join(' ')}` : 'You have watched them. There is nothing in particular about them, and that is worth knowing as well.' }); // prettier-ignore
        if (you.lives && !(N.s.seen[id] >= 4) && yard.is.has(id)) l.push({ act: ['Stand there and watch them for a while', () => (shell.play(), this.looks(id))], quiet: true }); // prettier-ignore
        if (you.lives && !N.dares.some(D => [D.by, D.to].includes('you')) && !P().s.wants) l.push({ act: ['Chalk their name up under yours, for tomorrow', again(() => void (said = { true: '“Took you long enough,” they say.', false: 'They read it, and go on reading it. “I would rather not,” they say. It stays there all the same.', null: '“Not tomorrow,” says whoever keeps the slate.' }[N.writes(id)]))], quiet: true }); // prettier-ignore
        if (on && v > 0.4) l.push({ act: ['Ask them to go down tonight', again(() => void (said = b.lies(id, on) ? 'They say nothing for some time. “In the second round,” they say then. “And after that you owe me something that is not coin.”' : '“Do not ask me that.”'))], quiet: true }); // prettier-ignore
        const K = b.s.kept;
        if (K?.id === id)
          l.push({ text: `You pay for them, 2 coin a day. ${K.got ? `It has brought ${K.got} so far.` : 'It has brought nothing yet.'}` }, { act: ['Stop paying', again(() => void (b.drops(), (said = '“I knew it,” they say.')))], quiet: true }); // prettier-ignore
        else if (!K) l.push({ act: ['Pay for their bread and their lessons, 2 coin a day', again(() => void (said = b.keeps(id) ? '“And what do you get?” A third of what they win. They think about it, and hold out a hand.' : '“With what?”'))], quiet: true }, { text: '', small: 'Whoever eats well and is shown how it is done gets better. A third of every prize is yours.' }); // prettier-ignore
        return l;
      });
    },
  };
}

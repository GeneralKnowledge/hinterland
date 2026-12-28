// What happened, in words. An event is only who, what and why; here it becomes a sentence, and what led to it a story. Nothing is made up here:
// every line comes from the event it is about.
import { WORD } from './warren.js';

const THE = {
    iron: 'iron',
    copper: 'copper',
    murk: 'murk',
    stew: 'stew',
    picks: 'picks',
    coal: 'coal',
    wood: 'wood',
    caps: 'mushrooms',
    blades: 'blades',
  },
  HALL = {
    cathedral: 'the cathedral',
    loft: 'a hole high in a wall, to hide in',
    hearth: 'a hearth',
    forge: 'a forge',
    furnace: 'a furnace',
    nests: 'a hall to sleep in',
    cradle: 'a dark hall for the bed',
    beds: 'a hall for mushrooms',
    hoard: 'a hall for what they are proud of',
  },
  GOAL = { anvil: 'the anvil', kettle: 'the kettle', thing: 'what was taken', cradle: 'the bed' },
  WANT = {
    bell: 'a bell',
    blade: 'a blade',
    spike: 'a spike',
    maul: 'a maul',
    thrower: 'a thing that spits',
    kettle: 'a kettle',
    lamp: 'a lamp',
    door: 'a door',
    hand: 'a metal hand',
  };
const and = l => (l.length < 2 ? (l[0] ?? 'nobody') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1));

export class Teller {
  constructor(peaks) {
    this.peaks = peaks;
  }
  who = id => (id ? (this.peaks.who(id)?.name ?? 'somebody long gone') : 'somebody');
  hill = id => this.peaks.by(id)?.s.called ?? 'the other mountain';
  // One event as a sentence.
  line(e) {
    const n = this.who(e.by),
      m = this.who(e.to),
      o = e.other && this.hill(e.other),
      w = e.what;
    switch (e.kind) {
      case 'founded':
        return `Ten of them came in at the crack with a tub of the old bed and lit a fire.`;
      case 'hall':
        return `They finished ${HALL[w] ?? 'a hall'}.`;
      case 'risen':
        return `${n} came up out of the bed${e.who?.length ? `, tended by ${and(e.who.map(this.who))}` : ''}${e.other ? `. The bed was ${o}’s` : ''}.`;
      case 'buried':
        return `${n} carried ${m} back to the bed.`;
      case 'kept':
        return `${cap(w)} fit nobody else, so they were hung up.`;
      case 'bed spoilt':
        return `What was growing in the bed went black.`;
      case 'bed robbed':
        return `${n} of ${o} carried off what was growing in the bed.`;
      case 'fitted':
        return e.again
          ? `${n} made ${m}’s ${WORD[w]} again, to the new measure.`
          : `${n} made ${m} ${w === 'claws' || w === 'arms' ? '' : 'a '}${WORD[w]}${e.metal === 'iron' ? '' : ' of ' + e.metal}.${e.n > 0.95 ? ' It is very fine work.' : ''}`;
      case 'outgrown':
        return `${n} no longer fitted into its ${WORD[w]}.`;
      case 'worn out':
        return `${n} wore its ${WORD[w]} down to stumps.`;
      case 'quarrel':
        return `${n} and ${m} fell out over ${w}.`;
      case 'blows':
        return `It came to blows, and ${n} had the better of ${m}.`;
      case 'bell':
        return e.to ? `The bell went from ${m} to ${n}.` : `${n} was given the bell.`;
      case 'broke':
        return `${n}’s pick broke.`;
      case 'spared':
        return `${n}, who has the bell, let ${m} stay all the same.`;
      case 'cast out':
        return `${n} had ${m} put out.`;
      case 'hunger':
        return `The mushrooms ran out.`;
      case 'lost':
        return `${n} left ${w} outside.`;
      case 'lifted':
        return `${n} came home from the wood with ${w}.`;
      case 'sunstruck':
        return `${n} stayed out too long and the sun dried it half to a husk.`;
      case 'carved':
        return `${n} cut it into the wall for everybody to see.`;
      case 'toy':
        return `${n} made ${w}.`;
      case 'breach':
        return `${n} dug into water, and it came down through the halls.`;
      case 'fire out':
        return `The first fire went out.`;
      case 'fire lit':
        return `${n} got the fire going again.`;
      case 'burnt':
        return `${n} had fed the fire with ${e.n > 14 ? 'nearly everything there was to burn' : 'what there was to burn'}.`;
      case 'seized':
        return {
          make: `Something got hold of ${n}: it had to make ${WANT[e.make] ?? 'something'} out of ${e.metal}, and wanted ${e.odd} for it.`,
          hoard: `${n} began to hide the ${THE[e.thing] ?? 'stores'} where nobody would find ${e.thing === 'picks' ? 'them' : 'it'}.`,
          dig: `${n} heard a humming in the rock and had to get to it.`,
          quiet: `${n} could not bear the hammering any more.`,
          fire: `${n} got it into its head that the fire was dying, and could not leave it alone.`,
        }[w];
      case 'hum':
        return `${n} went at the wall alone, where the humming was.`;
      case 'found':
        return `There was murk there, more than anybody had seen.`;
      case 'nothing':
        return `There was nothing there.`;
      case 'wonder':
        return `${n} made ${w}${this.does(e)}.`;
      case 'smashed':
        return `${n} never got the ${e.metal} it wanted, and broke the anvil.`;
      case 'walked out':
        return `${n} never got the ${e.metal} it wanted, and walked out into the daylight.`;
      case 'silent':
        return `${n} never got the ${e.metal} it wanted. It has not said a word since.`;
      case 'talked down':
        return `${n} sat with ${m} until it let go of it.`;
      case 'hushed':
        return `${n} took the heads off all the hammers and hid them.`;
      case 'quiet over':
        return `${n} let them hammer again.`;
      case 'theft':
        return e.thing
          ? `${n} took ${w} for itself.`
          : `${m} found ${e.n || 'all the'} ${THE[w] ?? w} in the hole where ${n} sleeps.`;
      case 'harmed':
        return `${cap(w)} hurt ${n}, as it does.`;
      case 'died':
        return this.death(e, n, m);
      case 'comer':
        return {
          killed: `Somebody from above came in for the metal. They kept ${w}, and the rest went to the bed.`,
          stripped: `Somebody from above came in for the metal. They put them out again without ${w}.`,
          fled: `Somebody from above got as far as the first bend and ran. They left ${w}.`,
        }[e.how];
      case 'stolen':
        return o ? `${n} of ${o} went home with ${w}.` : `Somebody from above got away with ${w}.`;
      case 'camp':
        return 'Somebody from above came in and put their things down, and nobody showed itself.';
      case 'boarded':
        return 'Somebody from above shut a way with boards.';
      case 'gnawed':
        return `${n} went through the boards.`;
      case 'moved':
        return `${n} had a look at ${w} and put it somewhere else.`;
      case 'gift':
        return `${n} left ${w} beside what somebody from above had put down.`;
      case 'pilfered':
        return `${n} carried off ${w}, which somebody from above had left.`;
      case 'returned':
        return `${cap(w)} is back where it belongs.`;
      case 'road':
        return `${n} had them dig towards the knocking on the other side of the mountain.`;
      case 'met':
        return `The two ways met, and there stood ${o}.`;
      case 'trade':
        return `${n} of ${o} came with ${w === 'caps' ? 'a sack of mushrooms' : `${e.n} ${w === 'blades' ? 'blades' : 'bars of ' + w}`}.`;
      case 'cheated':
        return `The ${w === 'blades' ? 'blades' : 'bars'} from ${o} were slag inside.`;
      case 'mocked':
        return `${n} of ${o} laughed at ${w}.`;
      case 'taken in':
        return `${n} came from ${o} with nowhere to go, and was let in.`;
      case 'sheltered':
        return `${o} took ${n} in, whom they had put out.`;
      case 'demand':
        return e.thing ? `${n} sent to ${o} for ${w}.` : `${n} sent to ${o} to have it put right.`;
      case 'paid':
        return `${n} gave ${o} what they asked.`;
      case 'settled':
        return e.thing ? `${o} gave ${w} back.` : `${o} paid, and that was that.`;
      case 'refused':
        return `${n} sent ${o} away with nothing.`;
      case 'swallowed':
        return `${n} swallowed it. Not everybody could.`;
      case 'war':
        return `${n} took down the blades: there would be war with ${o}${e.thing ? ` over ${w}` : ''}.`;
      case 'vision':
        return `${n} came out of the dark and said that ${w}.`;
      case 'followers':
        return `There were six who believed ${n}.`;
      case 'cathedral':
        return `The cathedral was finished, and ${e.n} of them stood in it with their heads back.`;
      case 'march':
        return `${n} rang for the great day: ${e.n} of them took up blades and went to the crack in the hill, to go up and put an end to the people above.`;
      case 'powder':
        return `${n} put coal dust, the yellow that comes off the ore and the salt that grows on old walls into one pot, and has no eyebrows now. Everybody wanted some.`;
      case 'went off':
        return `The powder went off while ${n} was stirring it.`;
      case 'sky':
        return `They got as far as the daylight. ${w}. Nobody went out.`;
      case 'blamed':
        return `${n} said it was ${m} who had stopped first.`;
      case 'civil war':
        return `Everybody was armed already. They went to war with each other, ${w}, ${n}’s side and ${m}’s side.`;
      case 'made up':
        return `After ${e.days < 2 ? 'a day' : e.days + ' days'}${e.n ? ` and ${e.n} dead` : ' and a great many bruises'} they made it up. They agreed that it had been the fault of the people above.`;
      case 'forgotten':
        return `Nobody talked about what ${n} had said any more.`;
      case 'war came':
        return `${o} meant to have war.`;
      case 'raid':
        return `${n} led ${e.who.length} of them to ${o} for ${GOAL[w] ?? 'metal'}.`;
      case 'won back':
        return `${n} brought ${w} home from ${o}.`;
      case 'sacked':
        return `${n} of ${o} broke ${GOAL[w] ?? 'the anvil'} and took iron.`;
      case 'fought off':
        return `${o} left again: ${w}. ${e.lost ? `It cost ${e.lost} here` : 'Nobody here died'}${e.n ? ` and ${e.n} of theirs` : ''}.`;
      case 'peace':
        return `After ${e.days < 2 ? 'a day' : e.days + ' days'} and ${e.n} dead there was peace with ${o}: ${{ tired: 'they were tired of it', 'had what it came for': 'they had what they came for' }[w] ?? w}.`;
    }
    return `${n}: ${e.kind}.`; // prettier-ignore
  }
  does(e) {
    for (const w of this.peaks.list) {
      const t = w.s.things.find(t => t.id === e.thing);
      if (t) return `. It ${t.does}${t.quirk ? `, but ${t.quirk}` : ''}`;
    }
    return '';
  }
  death(e, n, m) {
    return { starved: `${n} starved.`, drowned: `${n} drowned in the dark.`, old: `${n} was old, and went and lay down in the bed by itself.`, daylight: `The sun had ${n}.`, 'by a thing': `${n} died of it.`, slain: `${m} killed ${n}.`, powder: `${n} held on to it for too long.`, you: `${n} died at your hand.` }[e.how] ?? `${n} died.`; // prettier-ignore
  }
  // What led to it, the earliest first, each once. At most n events.
  chain(e, n = 7) {
    const seen = new Set(),
      l = [],
      go = (q, deep) => {
        if (!q || seen.has(q.id) || deep > 6) return;
        seen.add(q.id);
        for (const id of q.why) go(this.peaks.find(id), deep + 1);
        if (q.kind !== 'founded') l.push(q);
      };
    go(e, 0);
    return l.sort((a, b) => a.day - b.day).slice(-n);
  }
  // The same as a story: lines with how long lay between them.
  story(e, n) {
    let last = null;
    const said = new Set();
    return this.chain(e, n)
      .map(q => {
        const d = last === null ? 0 : q.day - last;
        last = q.day;
        const t = this.line(q);
        if (said.has(t)) return '';
        said.add(t);
        return d < 1
          ? t
          : d < 2
            ? `The day after, ${low(t)}`
            : d < 12
              ? `${number(Math.round(d))} days later ${low(t)}`
              : `Long after that, ${low(t)}`;
      })
      .filter(Boolean)
      .join(' ');
  }
  // Who somebody is, in a few lines: [what it is, what it does now, what is on its mind and why].
  person(w, p) {
    const age = Math.floor(w.day - p.born),
      best = Object.entries(p.craft).sort((a, b) => b[1] - a[1])[0],
      craft = { dig: 'digger', smelt: 'smelter', forge: 'smith', tend: 'tender of beds', haul: 'carrier' }[
        best[0]
      ],
      stage = w.stage(p),
      what =
        stage === 'button'
          ? `${age < 1 ? 'less than a day' : age + (age === 1 ? ' day' : ' days')} out of the bed`
          : `${best[1] > 1.12 ? 'the best kind of ' : ''}${craft}${stage === 'old' ? ', old' : ''}${w.s.bell === p.id ? ', has the bell' : ''}`,
      lines = [];
    if (p.of !== w.id) lines.push(`From ${this.hill(p.of)}.`);
    lines.push(this.doing(w, p));
    if (p.obs) {
      const e = this.peaks.find(p.obs.e);
      if (e) lines.push(this.story(e, 3));
    } else {
      const down = w.heaviest(p),
        up = w.heaviest(p, true),
        e = this.peaks.find(w.mood(p) < -0.05 ? (down ?? up) : (up ?? down));
      if (e) lines.push(`${w.mood(p) < -0.05 ? 'It broods: ' : 'On its mind: '}${low(this.line(e))}`);
    }
    if (p.minds) {
      const o = this.peaks.find(p.minds);
      if (o)
        lines.push(
          `${this.who(o.by)} went into the bed it came out of, and it has never liked ${this.who(o.to)}.`,
        );
    }
    const f = w.s.faith,
      i = f?.stage === 'war' ? f.sides.findIndex(o => o.who.includes(p.id)) : -1;
    if (i >= 0)
      lines.push(
        `Is on ${f.sides[i].by === p.id ? 'its own' : this.who(f.sides[i].by) + '’s'} side in the war.`,
      );
    else if (f && !['over', 'war'].includes(f.stage) && f.who.includes(p.id))
      lines.push(`${f.by === p.id ? 'Knows' : 'Believes'} that ${f.what}.`);
    if (p.mute) lines.push('It does not speak.');
    const t = Object.entries(p.ties).filter(([id]) => w.s.people.some(q => q.id === id)).sort((a, b) => b[1] - a[1]); // prettier-ignore
    if (t.length && t[0][1] > 0.3)
      lines.push(
        `Likes ${this.who(t[0][0])}${t.at(-1)[1] < -0.25 ? `, can’t stand ${this.who(t.at(-1)[0])}` : ''}.`,
      );
    else if (t.length && t.at(-1)[1] < -0.25) lines.push(`Can’t stand ${this.who(t.at(-1)[0])}.`);
    const kit = Object.values(p.kit);
    if (kit.length) {
      const by = [...new Set(kit.map(k => k.by))];
      lines.push(
        `Wears ${and(kit.map(k => WORD[k.kind]))}, made to measure by ${and(by.map(id => (id === p.id ? 'itself' : this.who(id))))}${kit.some(k => k.small) ? '. Some of it no longer fits' : ''}.`,
      );
    }
    return { name: p.name, what, lines };
  }
  doing(w, p) {
    const a = p.act;
    if (!a) return 'Stands about.';
    const go = w.s.now < a.t0 + a.walk,
      q = this.peaks.who(a.whose),
      l = {
        dig: 'Digging', char: 'Burning charcoal', mix: 'Mixing powder, with its face turned away', smelt: `Smelting ${a.metal}`, cook: 'Stirring the kettle', tend: 'Picking mushrooms', sow: 'Setting the bed', nurse: 'Sitting with what grows in the bed', lift: `Fetching ${this.who(a.dead)}, who is dead`, bury: `Carrying ${this.who(a.dead)} back to the bed`,
        wood: 'Out for wood, while it is dark', slag: 'Carrying slag out', bail: 'Bailing out water', mend: 'Mending what was broken', hone: q ? `Beating the dents out of ${q === p ? 'its own' : q.name + '’s'} ${WORD[a.kind]}` : 'Sharpening', carve: 'Cutting pictures into the wall', eat: a.raw ? 'Eating raw mushrooms' : 'Eating', sleep: 'Asleep', sit: a.how === 'drum' ? 'Drumming' : 'Sitting with the others', gaze: 'Looking at what they have made', stand: 'Standing about', bout: `Fighting ${this.who(a.foe)}`, fight: `Fighting ${this.who(a.foe)}`,
        charge: 'Running at them', hide: 'Hiding', visit: 'Looking round, as a guest', flee: 'Running for home', fit: 'In a rage', bolt: 'Running to hide', lurk: 'Keeping quiet', shadow: 'Going along with somebody from above, unseen', peek: 'Looking out of its hole', preach: 'Telling them how it is', kneel: 'Listening to what will happen to the people above', muster: 'Waiting for the great day to begin', behold: 'Looking at the outside', taunt: 'Shouting what it thinks of the others', throw: 'Throwing a pot with a lit string in it', gnaw: 'Going through some boards', pry: 'Looking at what somebody from above left', pilfer: 'Carrying off something from above', hang: 'Putting back what it is proud of',
        forge: a.make === 'kit' && q ? `Making ${q === p ? 'its own' : q.name + '’s'} ${WORD[a.kind]}` : { pick: 'Forging a pick', blade: 'Forging a blade', toy: 'Making something small' }[a.make], crave: { work: 'Making it at last', shout: 'Shouting for what it needs', take: 'Taking what it needs', odd: 'Looking for something odd', stash: 'Hiding stores', guard: 'Guarding its hole', feed: 'Feeding the fire', hush: 'Hiding hammers' }[a.what],
      }[a.k]; // prettier-ignore
    return `${l ?? 'Busy'}${go && !['charge', 'bolt', 'shadow', 'pilfer', 'flee', 'bury', 'lift', 'wood', 'slag'].includes(a.k) ? ', on the way there' : ''}.`;
  }
  // The days worth telling, newest first: [{ day, text, e }]
  news(w, n = 12, least = 1) {
    return w.s.log.filter(e => e.w >= least && e.kind !== 'buried').slice(-n).reverse().map(e => ({ day: e.day, text: this.line(e), e })); // prettier-ignore
  }
}
const cap = t => (t ? t[0].toUpperCase() + t.slice(1) : t),
  low = t =>
    /^(The|There|It|They|Ten|Somebody|Something|What|After|Nobody|You)\b/.test(t)
      ? t[0].toLowerCase() + t.slice(1)
      : t,
  number = n =>
    ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'][
      n
    ] ?? String(n);

// What the traveller preaches, foretells and pays for, and who goes with them. They make up something that ought to help, tell people, do it with whoever comes, and may put up something for it. Nothing
// here helps it along: who believes them, whether it comes true and what the neighbours think is decided in lives/faith.js, for them as for anybody else.
import { ACTS, FOR, TO, WHEN, words } from 'base/rites.js';
import { WORKS } from 'base/works.js';
import { Leaf } from 'base/leaf.js';
import { OMENS, SPANS } from 'lives/omens.js';
import { MOON, ROUND } from 'base/moon.js';

const PARTS = {
  for: { head: 'What for', of: Object.keys(FOR), say: k => FOR[k].wish },
  act: { head: 'What is done', of: Object.keys(ACTS), say: k => ACTS[k].does },
  to: { head: 'Who it is for', of: Object.keys(TO).filter(k => k !== 'dead'), say: k => TO[k].one },
  when: { head: 'When', of: Object.keys(WHEN), say: k => WHEN[k] },
  gift: {
    head: 'What is given',
    of: [null, 'bread', 'milk', 'eggs', 'coin', 'hen'],
    say: k => ({ bread: 'bread', milk: 'milk', eggs: 'eggs', coin: 'a coin', hen: 'a hen' })[k] ?? 'nothing',
  },
};
const HALLOWED = ['shrine', 'cabin', 'brew', 'farm']; // what can be called a shrine, of what one has built
const YES = ['I will try it. What harm can it do?', 'You may be right. I will do it.', 'Nobody else has had a better idea. Count me in.'], // prettier-ignore
  NO = {
    cost: ['You want me to do that, where everybody can see me? No.', 'And what would the neighbours say?', 'I have enough to do without that.'],
    other: ['We have our own way of doing this, and it is not yours.', 'There is somebody here who says otherwise, and I believe them.'],
    wrong: ['You have said that before, and I remember what came of it.', 'Last time it did not help. Why should it now?'],
    duty: ['That has been forbidden here. You should go.', 'Not so loud. We are not allowed to.'],
    need: ['Why? We are not short of anything at the moment.', 'Come back when there is something to be afraid of.'],
    unknown: ['I do not know you.', 'You are not from here. How would you know what helps here?', 'Show me first that it helps.'],
    trust: ['And who are you, to know such a thing? I hardly know you.', 'Everybody who comes through here knows something. You are not the first.', 'Perhaps. Show me first that it helps.'],
    tie: ['From you? I would not take the time of day from you.', 'Go and tell that to somebody who has not met you.'],
  }; // prettier-ignore
const COME = ['You are the only one who ever stops. I will come.', 'I have nothing to pack. Let us go.', 'Where you eat, I can eat. I will come along.'], // prettier-ignore
  STAY = {
    home: ['I have a house and people here. Where would I go?', 'And who does my work?'],
    other: ['I go with somebody already.', 'There is somebody here who looks after me.'],
    hungry: [
      'Come with you? I do not know you. Have you something to eat?',
      'Everybody wants something. Nobody has any bread.',
    ],
    soon: ['You have been good to me. Let me think about it.', 'Not yet. Come by again.'],
    young: ['I have to stay here.'],
  },
  PAID = ['For that I will say whatever you like.', 'Give it here, and be quiet about it.', 'I have always thought so. From now on.'], // prettier-ignore
  UNPAID = {
    honest: ['Put that away. Everybody here is going to hear of it.', 'You think that I am for sale? Others will want to know that.'],
    little: ['For that? You must think very little of me.', 'That is not much.'],
  }, // prettier-ignore
  WHILE = { 3: 'within three days', 9: 'within nine days', 24: 'before the season is over' };
const up = s => s[0].toUpperCase() + s.slice(1),
  many = (n, one, more) => `${n} ${n === 1 ? one : more}`,
  any = l => l[Math.floor(Math.random() * l.length)];

export class Creed {
  constructor(g) {
    this.g = g;
    this.was = null;
    this.draft = this.omen = null;
    this.offers = {}; // what they were last offered, by person
    const onShut = () => g.shell.play();
    this.form = new Leaf({ title: 'What ought to be done', onShut, lines: () => this.#form() });
    this.leaf = new Leaf({ title: () => (this.mine ? 'What you preach' : 'Who goes with you'), onShut, lines: () => this.#page() }); // prettier-ignore
    this.word = new Leaf({ title: 'What is going to happen', onShut, lines: () => this.#omen() });
  }
  get faith() {
    const { village } = this.g;
    return village.ready && village.L.faith.on ? village.L.faith : null;
  }
  get mine() {
    return this.faith?.mine ?? null;
  }
  // Is there anything to say on the page?
  get any() {
    const { faith } = this;
    if (!faith?.L.rest.you) return false;
    const { L } = faith;
    return !!(faith.mine || faith.part || L.company.with(L.you).length || L.omens.open(L.you) || L.has(L.you, 'coin')); // prettier-ignore
  }
  // One of the two places whose people can be talked to, if the traveller is at it.
  get here() {
    return this.g.village.within(this.g.st.x, this.g.st.z);
  }

  // ---- on somebody's page: lines for it. again(text): what they answer.
  lines(p, again) {
    const { faith } = this,
      { L } = this.g.village,
      x = this.mine;
    if (!faith || L.age(p) < 14 || L.feel(p, L.you) < -0.45) return [];
    const out = [],
      { company, omens } = L,
      theirs = faith.holds(p);
    if (!x && !faith.part) out.push({ quiet: true, act: ['Say that you know what ought to be done', () => this.invent()] }); // prettier-ignore
    if (x && faith.mind(x, p) < 0.05 && L.b.day - (x.heard[p] ?? -99) > 16)
      out.push({ act: [`Preach to them: for ${FOR[x.rite.for].wish}, ${words(x.rite)}`, () => {
        const r = faith.preaches(p);
        again(!r ? 'You have told me that already.' : r.joined ? any(YES) : any(NO[r.why] ?? NO.trust));
      }] }); // prettier-ignore
    if (L.signs.book(p)) out.push({ quiet: true, act: ['Ask about the notches cut into their doorpost', () => again(this.#notches(p))] }); // prettier-ignore
    if (!omens.open(L.you)) out.push({ quiet: true, act: ['Say that you know what is going to happen', () => this.g.shell.aside(this.word)] }); // prettier-ignore
    if (!x && !faith.part && theirs && !faith.yours(faith.head(theirs)))
      out.push({ quiet: true, act: [`Ask to be one of those who ${words(theirs.rite)}`, () => {
        const lead = L.b.get(faith.head(theirs)).name;
        again(faith.enters(theirs) ? `Then come when we do it. ${faith.head(theirs) === p ? 'I will show you.' : `${lead} will want to see you there.`}` : `You would have to ask ${faith.head(theirs) === p ? 'me when I know you better' : `${lead}, and ${lead} does not know you well enough`}.`);
      }] }); // prettier-ignore
    out.push(...this.#coin(p, again));
    return out;
  }
  // Whoever writes down when the sun and the moon go dark shows it to somebody they like.
  #notches(p) {
    const { signs } = this.g.village.L,
      r = signs.shows(p);
    if (!r) return 'Those? They are nothing. Ask me when I know you better.';
    const n = r.l.filter(o => o.full === 1),
      know = r.sun ?? r.moon,
      what = know?.of === 'sun' ? 'the sun' : 'the moon';
    if (!r.l.length) return 'I have only just begun. A long cut for when all of it goes dark, a short one for a bite. Ask me in a year or two.'; // prettier-ignore
    return `${this.#marks(r.l)} ${
      !know ? `I cannot make anything of it yet${n.length ? '. But it is not nothing, I am sure of that' : ''}.`
      : know.sure ? `Count the moons between. It goes round: after ${ROUND} moons the same comes again. It will be ${what} next, in ${many(know.day - signs.b.day, 'day', 'days')}.`
      : `If you ask me, ${what} is next, in ${many(know.day - signs.b.day, 'day', 'days')}. I have not counted it twice.`
    }`; // prettier-ignore
  }
  // The days on which all of it went dark, as moons ago.
  #marks(l) {
    const { b } = this.g.village,
      out = [];
    for (const of of ['sun', 'moon']) {
      const n = l.filter(o => o.of === of && o.full === 1).map(o => b.day - o.day).reverse(); // prettier-ignore
      if (n.length) out.push(`${of === 'sun' ? 'The sun went dark' : 'The moon turned red'} ${n.slice(0, 4).map(d => (d < 16 ? many(d, 'day', 'days') : `${Math.round(d / MOON)} moons`)).join(', then ')} ago.`); // prettier-ignore
    }
    return out.join(' ') || 'Only small bites out of them so far.';
  }
  // To pay somebody for being on one's side: for what one preaches, or against whoever leads those one has joined.
  #coin(p, again) {
    const { faith, g } = this,
      { L } = faith,
      { company } = L,
      x = this.mine ?? faith.part,
      { bag } = g.st,
      lead = L.job(p)?.what === 'leader' && faith.group(x ?? {})?.more.forbidden;
    if (!x || company.bought(p, L.you) || faith.head(x) === p) return [];
    if (x === this.mine ? faith.mind(x, p) > 0.25 && !lead : !faith.mind(x, p)) return [];
    const n = this.offers[p] ?? 5;
    if (bag.coin < n) return [];
    return [{ quiet: true, act: [`Offer them ${n} coins ${lead ? 'to allow it again' : x === this.mine ? 'to say that they believe you' : 'to be for you, and not for whoever leads it now'} (you have ${Math.floor(bag.coin)})`, () => {
      const o = company.pays(p, n, L.you, x);
      if (o.took) bag.coin -= n;
      this.offers[p] = o.why === 'little' ? n * 2 : 5;
      again(o.took ? any(PAID) : any(UNPAID[o.why]));
    }] }]; // prettier-ignore
  }
  // On anybody's page, however young: whether they go with the traveller.
  beside(p, again) {
    const { faith } = this,
      { L } = this.g.village;
    if (!faith || L.age(p) < 7 || L.feel(p, L.you) < -0.3) return [];
    if (L.company.of(p) === L.you) return [{ quiet: true, act: ['Say that they should stay here', () => {
      L.company.leaves(p);
      again('If you say so.');
    }] }]; // prettier-ignore
    if (!L.poor.is(p) && !(faith.mine && faith.mind(faith.mine, p) > 0.4)) return [];
    return [{ act: ['Ask them to come with you', () => {
      const r = L.company.asks(p);
      again(any(r.comes ? COME : (STAY[r.why] ?? STAY.soon)));
      if (r.comes) this.g.hint('They go where you go, as long as they get something to eat.', 6);
    }] }]; // prettier-ignore
  }

  // ---- what is going to happen
  #omen() {
    const { L } = this.faith,
      d = (this.omen ??= { what: 'rain', days: 9 }),
      all = Object.keys(OMENS),
      { harvest, says } = OMENS[d.what],
      { here } = this,
      l = [{ text: `“${up(says)}${harvest ? '' : `, ${WHILE[d.days]}`}.”`, small: 'It is remembered whether you were right. What happens all the time impresses nobody; what nobody expected does. If you help it along, do not be seen.' }]; // prettier-ignore
    l.push({ head: 'What' }, { quiet: true, act: [`${up(says)} (change)`, () => {
      d.what = all[(all.indexOf(d.what) + 1) % all.length];
      this.word.start();
    }] }); // prettier-ignore
    if (OMENS[d.what].awe) l.push({ text: L.signs.s.yours.length ? this.#marks(L.signs.s.yours) : 'You have never written down when that happened. Somebody here may have.', small: 'A moon is eight days.' }); // prettier-ignore
    if (!harvest)
      l.push({ head: 'By when' }, { quiet: true, act: [`${up(WHILE[d.days])} (change)`, () => {
        d.days = SPANS[(SPANS.indexOf(d.days) + 1) % SPANS.length];
        this.word.start();
      }] }); // prettier-ignore
    if (here)
      l.push({ act: [`Say it aloud in ${L.b.get(here).name}`, () => {
      const n = L.omens.says(L.you, d.what, d.days, here);
      this.g.shell.play();
      this.g.hint(n ? `${many(n, 'person has', 'people have')} heard you. Now they wait and see.` : 'Nobody was listening.', 6); // prettier-ignore
    }] }); // prettier-ignore
    else l.push({ text: 'There is nobody here to hear it. It would have to be in Birchholt or Ashcote.' });
    return l;
  }

  // ---- making it up
  invent() {
    this.draft ??= { for: this.faith.drought ? 'rain' : 'illness', act: any(PARTS.act.of), to: any(PARTS.to.of), when: 'dusk', gift: null }; // prettier-ignore
    this.g.shell.aside(this.form);
  }
  #form() {
    const d = this.draft,
      l = [
        { text: `“For ${FOR[d.for].wish}, ${words({ ...d, where: TO[d.to].at, also: [] })}.”`, small: 'Whether it is true, nobody can tell you. You will have to see what happens, like everybody else.' }, // prettier-ignore
      ];
    for (const k in PARTS) l.push(...this.#choice(k, d[k], is => (d[k] = is), this.form));
    l.push({ act: ['This is what I believe', () => {
      this.faith.invents(d, this.here ?? undefined);
      this.draft = null;
      this.was = null;
      this.g.shell.play();
      this.g.hint('Now find somebody who believes it too. Most will not.', 6);
    }] }); // prettier-ignore
    return l;
  }
  // One part of it. Each touch goes on to the next there is.
  #choice(k, is, set, leaf) {
    const { head, of, say } = PARTS[k];
    return [{ head }, { quiet: true, act: [`${up(say(is))} (change)`, () => {
      set(of[(of.indexOf(is) + 1) % of.length]);
      leaf.start();
    }] }]; // prettier-ignore
  }

  // ---- how it stands, and what one can do about it
  open() {
    this.edit = null;
    this.reply = null;
    this.g.shell.aside(this.leaf);
  }
  #page() {
    const { faith, here, g } = this,
      x = this.mine,
      l = [];
    if (this.reply) l.push({ text: this.reply });
    if (!x) {
      l.push(...this.#others(), ...this.#beside());
      if (!l.length) l.push({ text: 'You have nothing to say to anybody at the moment.', small: 'Talk to people in Birchholt or Ashcote if you think you know what ought to be done.' }); // prettier-ignore
      return l;
    }
    const { b } = g.village,
      all = faith.believers(x),
      crowd = faith.group(x),
      say = text => {
        this.reply = text;
        this.leaf.start();
      },
      name = p => b.get(p).name;
    l.push({ text: `For ${FOR[x.rite.for].wish}, ${words(x.rite)}.`, small: x.hits + x.misses ? `It came true ${many(x.hits, 'time', 'times')}, and ${many(x.misses, 'time', 'times')} it did not.` : 'It has not been put to the test yet.' }); // prettier-ignore
    if (!faith.leads(x))
      l.push({ text: 'You have not been heard of for a long time. Others speak for it now.' });
    if (x.custom) l.push({ text: `Everybody in ${b.get(x.custom).name} does it by now. Few remember that it was you who began it.` }); // prettier-ignore
    l.push({ head: 'Who does it' }, { text: all.length ? `${all.slice(0, 6).map(name).join(', ')}${all.length > 6 ? ` and ${many(all.length - 6, 'other', 'others')}` : ''}.` : 'Nobody but you.', small: crowd ? `People call them ${crowd.name}.${crowd.more.forbidden ? ' It has been forbidden.' : ''}` : '' }); // prettier-ignore
    const stands = faith.L.company.standing(x);
    if (stands.rules) l.push({ text: `${b.get(stands.place).name} goes by what you say. Whoever speaks for it believes you, and those who do not believe pay all the same.`, small: 'It lasts as long as most of them do.' }); // prettier-ignore
    l.push(...this.#beside());
    l.push({ head: here ? `Here in ${b.get(here).name}` : 'Here' });
    if (!here)
      l.push({ text: 'There is nobody within hearing. It would have to be in Birchholt or Ashcote.' });
    else {
      const no = faith.hinders(x, here);
      if (no) l.push({ text: { moon: `It is done ${WHEN[x.rite.when]}, and that is not today.`, soon: 'It has only just been done. Now one has to wait.', nobody: `Nobody here is waiting for ${FOR[x.rite.for].wish} now.` }[no] }); // prettier-ignore
      else l.push({ act: [`Do it now, with whoever comes along`, () => this.#does(here)] }); // prettier-ignore
      if (x.called !== b.day)
        l.push({ act: ['Stand up and say it to everybody', () => {
          const r = faith.calls(here);
          say(!r.heard ? 'Nobody stops to listen. Those who are about have heard it before.' : r.joined.length ? `${many(r.heard, 'person listens', 'people listen')}. ${r.joined.map(name).join(' and ')} will try it.` : `${many(r.heard, 'person listens', 'people listen')} for a while, and then ${r.heard === 1 ? 'goes' : 'they go'} back to work.`); // prettier-ignore
        }] }); // prettier-ignore
    }
    // Chosen first and said once: every change costs some of those who were sure of it.
    const parts = ['act', 'to', 'when', 'gift'],
      is = (this.edit ??= Object.fromEntries(parts.map(k => [k, x.rite[k]]))),
      other = parts.filter(k => is[k] !== x.rite[k]);
    l.push({ head: 'Say that it must be done differently' });
    for (const k of parts) l.push(...this.#choice(k, is[k], v => (is[k] = v), this.leaf).slice(1));
    if (other.length)
      l.push({ text: `“${up(words({ ...x.rite, ...is }))}.”`, small: all.length ? 'Those who were sure of the old way will be a little less so.' : '' }, { act: ['Say it like this from now on', () => {
        for (const k of other) faith.changes(k, is[k]);
        this.edit = null;
        say('You tell them that it was not done well enough.');
      }] }); // prettier-ignore
    l.push({ head: 'Enough of it' }, { quiet: true, act: [all.length ? 'Leave it to the others' : 'Give it up', () => {
      faith.leaves();
      this.was = null;
      say(all.length ? 'You say no more about it. They go on without you.' : 'It was only an idea.');
    }] }); // prettier-ignore
    return l;
  }
  // Those who have come along, and what has been put by for the traveller.
  #beside() {
    const { faith, g } = this,
      { L } = faith,
      { b } = L,
      l = [],
      say = text => {
        this.reply = text;
        this.leaf.start();
      },
      mates = L.company.with(L.you),
      { bag } = g.st,
      o = L.omens.open(L.you),
      n = L.has(L.you, 'coin');
    if (mates.length) {
      const homes = [...new Set(mates.map(p => L.home(p)))],
        crowd = L.company.group(L.you),
        short = homes.filter(h => L.lasts(h) < 2);
      l.push({ head: 'By name' }, { text: `${mates.map(p => b.get(p).name + (L.age(p) < 14 ? `, who is ${Math.floor(L.age(p))}` : '')).join('; ')}.`, small: [crowd ? `People call them ${crowd.name}.` : '', short.length ? `${short.length === homes.length ? 'They have' : 'Some of them have'} nothing left to eat.` : 'They have enough to eat for today.'].filter(Boolean).join(' ') }); // prettier-ignore
      if (short.length && bag.food >= 1)
        l.push({ act: [`Share out what you have (${Math.floor(bag.food)} of food)`, () => {
          for (const h of short) {
            if (bag.food < 1) break;
            bag.food--;
            L.give(L.head(h), 'bread', 4, L.you);
          }
          say('They sit down where they are and eat.');
        }] }); // prettier-ignore
    }
    if (o) l.push({ head: 'What you have foretold' }, { text: `${up(OMENS[o.what].says)}. ${OMENS[o.what].harvest ? 'The harvest will show it.' : `There ${o.until - b.day === 1 ? 'is one day' : `are ${Math.max(0, o.until - b.day)} days`} left.`}` }); // prettier-ignore
    if (n) l.push({ head: 'What they have given' }, { act: [`Take the ${n === 1 ? 'coin' : `${n} coins`} they have put by for you`, () => {
      bag.coin += L.company.collects();
      say('It is yours. Some would say it is for those who have nothing.');
    }] }); // prettier-ignore
    return l;
  }
  // Those the traveller has joined, and what they think of who should lead them.
  #others() {
    const { faith, here, g } = this,
      { L } = faith,
      { b } = L,
      x = faith.part,
      say = text => {
        this.reply = text;
        this.leaf.start();
      };
    if (!x) return [];
    const { head, l: all, pro } = L.company.count(x, L.you),
      name = b.get(head).name,
      at = faith.whereof(x),
      part = pro.length / Math.max(1, all.length),
      out = [{ head: 'Those you have joined' }, { text: `For ${FOR[x.rite.for].wish}, they ${words(x.rite)}. ${name} leads them${faith.group(x) ? `, and people call them ${faith.group(x).name}` : ''}.`, small: all.length < 2 ? 'There is hardly anybody else.' : part > 0.5 ? `If it came to it, most of them would rather have you than ${name}.` : part > 0.25 ? `Some of them would rather have you than ${name}. It would not be enough.` : `They look to ${name}. Hardly anybody would choose you.` }]; // prettier-ignore
    if (here === at) {
      if (x.last === b.day && faith.s.attended !== b.day) out.push({ act: ['Do it with them today', () => {
        const l = faith.attends(here);
        g.shell.play();
        if (l) g.one.play('kneel', {});
        g.hint(l ? `${many(l.length, 'other does', 'others do')} it with you. They will know your face now.` : 'It is over for today.', 5); // prettier-ignore
      }] }); // prettier-ignore
      if (all.length > 1) out.push({ act: [`Say that it should be you who leads them, and not ${name}`, () => {
        const r = L.company.challenges(x, L.you);
        say(!r ? 'They have only just settled that. You will have to wait.' : r.won ? `${r.n} of ${r.of} are for you. ${name} goes, and will not forget it.` : `Only ${r.n} of ${r.of} are for you. They want you to go.`); // prettier-ignore
      }] }); // prettier-ignore
    }
    out.push({ quiet: true, act: ['Have nothing more to do with them', () => {
      faith.puts(x, L.you, null);
      say('You do not go there any more.');
    }] }); // prettier-ignore
    return out;
  }
  #does(place) {
    const { g, faith } = this,
      { b } = g.village,
      l = faith.performs(place),
      x = this.mine;
    g.shell.play();
    if (!l) return;
    g.one.play('kneel', {});
    g.hint(l.length ? `${up(l.slice(0, 3).map(p => b.get(p).name).join(', '))}${l.length > 3 ? ` and ${many(l.length - 3, 'other', 'others')}` : ''} will do it with you ${WHEN[x.rite.when]}. Now everybody waits.` : 'You do it alone. A few people have stopped to look. Now you wait.', 7); // prettier-ignore
  }

  // ---- what one has built, called a shrine
  hands(st) {
    const x = this.mine,
      { g } = this,
      out = [];
    if (!x) return out;
    for (const o of g.roads.works.near) {
      const made = g.ledger.s.made[o.id],
        d = Math.hypot(o.x - st.x, o.z - st.z);
      if (!made || made.owner !== 'you' || made.done < 1 || !HALLOWED.includes(made.kind)) continue;
      if (d > WORKS[made.kind].room + 3) continue;
      if (made.creed === x.id) out.push({ d: 0.65, label: 'At your shrine', stay: true, act: () => this.open() }); // prettier-ignore
      else out.push({ d: made.kind === 'shrine' ? 0.65 : 2.3, label: 'Declare this a shrine', act: () => this.#hallows(made) }); // prettier-ignore
    }
    return out;
  }
  #hallows(made) {
    const { g, faith } = this,
      x = this.mine,
      place = g.village.within(made.x, made.z);
    for (const o of Object.values(g.ledger.s.made)) if (o.creed === x.id) delete o.creed;
    made.creed = x.id;
    g.ledger.touch();
    faith.hallows(place, [made.x, made.z]);
    g.one.play('kneel', {});
    g.hint(place ? `From now on this is where it is done. ${g.village.b.get(place).name} can see it from here.` : 'From now on this is a shrine. It is a long way from anybody who could come to it.', 6); // prettier-ignore
  }

  // ---- what has become of it since yesterday
  // What was foretold, and who has come or gone.
  #hears(day) {
    const { L } = this.faith,
      { company, omens } = L,
      now = { day, of: L.rest, mates: company.with(L.you), name: company.group(L.you)?.name, omen: omens.open(L.you), rules: Object.values(company.s.rule).some(r => r.belief === this.mine?.id) }, // prettier-ignore
      was = this.then;
    if (was?.day === day && was.of === L.rest && was.mates.length === now.mates.length && was.omen === now.omen) return; // prettier-ignore
    this.then = now;
    if (was?.of !== L.rest) return;
    const come = now.mates.filter(p => !was.mates.includes(p)),
      gone = was.mates.filter(p => !now.mates.includes(p)),
      { b } = L,
      line =
        now.rules && !was.rules ? 'Whoever speaks for them believes you now, and so do most of the others. What you say is done there.'
        : was.rules && !now.rules ? 'They do not go by what you say any more.'
        : was.omen && !now.omen ? (was.omen.is ? `It has happened as you said: ${OMENS[was.omen.what].says}. ${was.omen.odds > 0.7 ? 'Nobody is much surprised.' : 'People look at you, and lower their voices.'}` : `You said that ${OMENS[was.omen.what].says}, and nothing came of it.`)
        : now.name && !was.name ? `People have a name for those who go with you: ${now.name}.`
        : gone.length && day !== was.day ? `${b.get(gone[0]).name} does not go with you any more.`
        : come.length && day !== was.day ? `${b.get(come[0]).name} has begun to follow you.`
        : null; // prettier-ignore
    if (line) this.g.hint(line, 7);
  }
  update() {
    const { g, faith } = this,
      x = this.mine,
      day = g.village.b?.day;
    if (faith?.L.rest.you) this.#hears(day);
    if (!x || (this.was?.id === x.id && this.was.day === day)) return;
    const { b } = g.village,
      crowd = faith.group(x),
      { was } = this,
      now = { id: x.id, day, hits: x.hits, misses: x.misses, all: faith.believers(x), name: crowd?.name, no: !!crowd?.more.forbidden, custom: x.custom, leads: faith.leads(x) }; // prettier-ignore
    this.was = now;
    if (was?.id !== x.id) return;
    const lost = was.all.filter(p => !now.all.includes(p)).length,
      won = now.all.filter(p => !was.all.includes(p)).length,
      wish = FOR[x.rite.for].wish,
      line =
        now.custom && !was.custom ? `In ${b.get(x.custom).name} everybody does it now, as if it had always been so.`
        : now.no && !was.no ? `${up(now.name)} have been forbidden.`
        : now.name && !was.name ? `People have a name for those who listen to you: ${now.name}.`
        : now.hits > was.hits ? `It came true: ${wish}. ${won ? `${many(won, 'more person does', 'more people do')} it now.` : 'People look at you differently.'}`
        : now.misses > was.misses ? `It did not help. ${lost ? `${many(lost, 'person has', 'people have')} turned away from you.` : 'People are beginning to talk.'}`
        : was.leads && !now.leads ? 'They have stopped waiting for you. Somebody else speaks for it now.'
        : won > 1 ? `Word gets about: ${won} more people do as you say.`
        : null; // prettier-ignore
    if (line) g.hint(line, 7);
  }
}

// What the traveller preaches. They make up something that ought to help, tell people, do it with whoever comes, and may put up something for it. Nothing
// here helps it along: who believes them, whether it comes true and what the neighbours think is decided in lives/faith.js, for them as for anybody else.
import { ACTS, FOR, TO, WHEN, words } from 'base/rites.js';
import { WORKS } from 'base/works.js';
import { Leaf } from 'base/leaf.js';

const PARTS = {
  for: { head: 'What for', of: ['rain', 'harvest', 'illness'], say: k => FOR[k].wish },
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
const up = s => s[0].toUpperCase() + s.slice(1),
  many = (n, one, more) => `${n} ${n === 1 ? one : more}`,
  any = l => l[Math.floor(Math.random() * l.length)];

export class Creed {
  constructor(g) {
    this.g = g;
    this.was = null;
    this.draft = null;
    const onShut = () => g.shell.play();
    this.form = new Leaf({ title: 'What ought to be done', onShut, lines: () => this.#form() });
    this.leaf = new Leaf({ title: 'What you preach', onShut, lines: () => this.#page() });
  }
  get faith() {
    const { village } = this.g;
    return village.ready && village.L.faith.on ? village.L.faith : null;
  }
  get mine() {
    return this.faith?.mine ?? null;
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
    if (!x) return [{ quiet: true, act: ['Say that you know what ought to be done', () => this.invent()] }];
    if (faith.mind(x, p) > 0.05 || L.b.day - (x.heard[p] ?? -99) <= 16) return [];
    return [{ act: [`Preach to them: for ${FOR[x.rite.for].wish}, ${words(x.rite)}`, () => {
      const r = faith.preaches(p);
      again(!r ? 'You have told me that already.' : r.joined ? any(YES) : any(NO[r.why] ?? NO.trust));
    }] }]; // prettier-ignore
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
    if (!x) return [{ text: 'You have nothing to say to anybody at the moment.', small: 'Talk to people in Birchholt or Ashcote if you think you know what ought to be done.' }]; // prettier-ignore
    const { b } = g.village,
      all = faith.believers(x),
      crowd = faith.group(x),
      say = text => {
        this.reply = text;
        this.leaf.start();
      },
      name = p => b.get(p).name;
    if (this.reply) l.push({ text: this.reply });
    l.push({ text: `For ${FOR[x.rite.for].wish}, ${words(x.rite)}.`, small: x.hits + x.misses ? `It came true ${many(x.hits, 'time', 'times')}, and ${many(x.misses, 'time', 'times')} it did not.` : 'It has not been put to the test yet.' }); // prettier-ignore
    if (!faith.leads(x))
      l.push({ text: 'You have not been heard of for a long time. Others speak for it now.' });
    if (x.custom) l.push({ text: `Everybody in ${b.get(x.custom).name} does it by now. Few remember that it was you who began it.` }); // prettier-ignore
    l.push({ head: 'Who does it' }, { text: all.length ? `${all.slice(0, 6).map(name).join(', ')}${all.length > 6 ? ` and ${many(all.length - 6, 'other', 'others')}` : ''}.` : 'Nobody but you.', small: crowd ? `People call them ${crowd.name}.${crowd.more.forbidden ? ' It has been forbidden.' : ''}` : '' }); // prettier-ignore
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
  update() {
    const { g, faith } = this,
      x = this.mine,
      day = g.village.b?.day;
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

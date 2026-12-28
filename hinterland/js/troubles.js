// The troubles of people who live in the wild (base/troubles.js), as whoever plays comes across them: at the fire of the band, by the road outside a
// village, or in a wood where somebody is whistling through their teeth. Each has two sides, and either side may be the first one met. An enemy of the band
// meets the other side of it, and bringing somebody home is a way to stop being one.
//
// Belongs to needs.js: whoever asks for help in a place is one of its asks, of the kind 'wild', with { trouble, role: 'elder' | 'keeper' | 'watch' | 'kin' | 'finder' }.
// The others stand somewhere because of the trouble itself, which keeps where: at. led: 'you' while the traveller has them by the arm.
import { bearing, YEAR } from 'base/world.js';
import { D, any, wind } from './asking.js';

const cap = s => s[0].toUpperCase() + s.slice(1),
  part = d => d - Math.floor(d),
  r1 = v => Math.round(v * 10) / 10;

export class Troubled {
  constructor(wants) {
    this.w = wants;
    this.g = wants.g;
  }
  get T() {
    return this.w.trade?.bands?.troubles ?? null;
  }
  get list() {
    return this.w.needs && this.T ? this.T.list : [];
  }
  get folk() {
    return this.w.needs.people;
  }
  get dark() {
    const p = part(this.w.day);
    return p > 0.72 || p < 0.2;
  }
  node(t) {
    return this.w.trade.node[t.node];
  }
  trouble(a) {
    return this.list.find(t => t.id === a.trouble);
  }
  name(b) {
    return b?.name ?? 'the people in the wood';
  }

  // ---------------------------------------------------------------- where everybody is
  // Somewhere near [x, z] where somebody could be lying: dry, level and not inside a tree.
  #ground(x, z) {
    const { g } = this;
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4,
        X = x + Math.cos(a) * i * 3,
        Z = z + Math.sin(a) * i * 3;
      if (
        g.water(X, Z) < g.sample(X, Z) - 0.3 &&
        Math.abs(g.sample(X + 2, Z) - g.sample(X - 2, Z)) < 1.6 &&
        !g.grove.around(X, Z, 2).length &&
        !g.solid(X, Z, 2)
      )
        // prettier-ignore
        return { x: r1(X), z: r1(Z), yaw: a % 6 };
    }
    return 0;
  }
  // A place for whoever has none yet.
  settle() {
    const { w, g } = this;
    for (const t of this.list) {
      if (t.over || t.at !== undefined) continue;
      const b = this.T.band(t),
        n = t.node && this.node(t);
      if ((t.fact === 'hurt' || t.fact === 'wood') && b && D(b, g.st) < 700)
        return (t.at = this.#ground(b.x + Math.sin(t.way) * t.far, b.z + Math.cos(t.way) * t.far));
      if (n && D(n, g.st) < 700 && (t.fact === 'home' || t.fact === 'thief' || t.kind === 'join'))
        return (t.at = w.sit(n, { best: 120 }) ?? 0);
      if ((t.fact === 'held' || t.fact === 'kept') && this.T.ask(t)?.at) {
        const p = w.beside(this.T.ask(t).at, 2.2, 0.9);
        return (t.at = { x: r1(p.x), z: r1(p.z), yaw: p.yaw });
      }
    }
    return null;
  }
  // How somebody from the band looks.
  #wild(t) {
    const b = this.T.band(t),
      m = b && this.T.man(t);
    if (!m) return {};
    const { able: _, ...d } = this.g.wild.dress(b.ways, m.i, m.since, this.w.day);
    if (t.kind === 'child') for (const k of ['wear', 'tall', 'build']) delete d[k];
    return d;
  }
  *people() {
    for (const t of this.list) {
      if (!t.at || t.dead) continue;
      const o = { key: 'wild' + t.id, at: t.at, t, n: this.node(t) ?? this.w.trade.node[this.T.band(t)?.from] ?? this.w.trade.set.nodes[0], role: 'lone', ...(t.kind === 'child' && { born: this.#born(t) }) }; // prettier-ignore
      if (t.led)
        yield {
          ...o,
          exact: true,
          look: { ...(['lost', 'child'].includes(t.kind) && this.#wild(t)), act: undefined },
        };
      else if (t.over) continue;
      else if (t.kind === 'lost')
        yield { ...o, exact: t.fact !== 'home', look: t.fact === 'home' ? {} : { ...this.#wild(t), act: 'sit-ground-idle', sit: 1 } }; // prettier-ignore
      else if (t.kind === 'child')
        yield { ...o, exact: true, look: { ...(t.fact === 'wood' && this.#wild(t)), act: 'sit-ground-idle', sit: 1 } }; // prettier-ignore
      else if (t.kind === 'join' || (t.kind === 'hides' && !t.got)) yield o;
    }
  }
  #born(t) {
    const c = this.T.man(t);
    return c ? -(c.age + (this.w.day - c.since) / YEAR) : -8;
  }
  // Every frame: whoever is being brought along. And whether that has come to anything.
  update(dt) {
    const { g, w, T } = this,
      { st } = g;
    for (const t of this.list) {
      if (!t.led || t.over) continue;
      const b = T.band(t),
        far = D(t.at, st);
      if (!b || far > 70) {
        // out of sight, and they sit down where they are
        delete t.led;
        continue;
      }
      const yaw = g.one.yaw,
        to = {
          x: st.x + Math.cos(yaw) * 0.9 + Math.sin(yaw) * 0.7,
          z: st.z - Math.sin(yaw) * 0.9 + Math.cos(yaw) * 0.7,
        },
        d = D(to, t.at),
        s = Math.min(1, (dt * Math.max(2.2, d * 2.4)) / (d || 1));
      if (d > 0.25) t.at = { x: t.at.x + (to.x - t.at.x) * s, z: t.at.z + (to.z - t.at.z) * s, yaw: Math.atan2(t.at.x - to.x, t.at.z - to.z) }; // prettier-ignore
      const home = D(b, st);
      // They see who it is that is coming, and who is holding on to them.
      if (home < 70 && b.own < -0.3 && ['lost', 'child'].includes(t.kind)) {
        b.own = -0.25;
        w.hint(`Somebody at the fire stands up, and says a name. Nobody reaches for anything.`, 6);
      }
      if (home < 13) this.#arrives(t, b);
      else if (t.fact === 'hurt') {
        const n = w.trade.node[T.man(t)?.from];
        if (n && D(n, st) < 55) {
          T.stays(t, 'you');
          w.like(n, 0.08);
          w.hint(`${t.name} lets go of you at the first house. A door opens. Somebody says the name, and then says it again, louder.`, 8); // prettier-ignore
        }
      }
    }
  }
  #arrives(t, b) {
    const { T, w } = this;
    if (t.kind === 'join') {
      const room = b.ways.guests + b.own > -0.15;
      if (room) {
        T.goes(t, 'you');
        b.own = Math.min(1, b.own + 0.15);
        w.hint(`They look at ${t.name}, and at the bundle. Then somebody moves over on the log.`, 7);
      } else {
        T.end(t, 'stayed', 'you');
        w.hint(`Nobody moves over. ${t.name} stands there for a while, and says that it was only to look, and goes home.`, 7); // prettier-ignore
      }
      return;
    }
    T.back(t);
    bearing.of?.wicked(-0.06);
    if (t.kind === 'child')
      return w.hint(`${t.name} lets go of your hand and runs, and then they are all telling ${t.name} off at once. Nobody lets go of ${t.name} for the rest of the day.`, 8); // prettier-ignore
    w.hint(
      `${any(['Nobody says anything. One of them puts both hands on', 'They are all up at once, and all of them have to touch', 'Somebody laughs, and has to stop, and holds on to'], t.id)} ${t.name}. Then they look at you, and it is another look than before.`,
      8,
    );
  }
  // Struck down by the traveller.
  slain(t) {
    const { T, w } = this,
      b = T.band(t);
    if (t.dead) return;
    t.dead = true;
    if (t.kind === 'lost' && b) {
      T.dies(t);
      b.own = -1;
      b.in = false;
    } else {
      const p = T.who(t);
      if (p) p.gone = 'dead';
      if (t.node) w.like(this.node(t), -0.3);
      T.end(t, 'stayed', 'you');
    }
    bearing.of?.wicked(0.2);
  }

  // ---------------------------------------------------------------- what can be done
  // At the camp of b, for wild.js. l: [{ d, label, act }].
  hands(b, st) {
    const t = b && (this.T?.of(b) ?? this.list.findLast(t => t.band === b.id && this.w.day - t.over < 1.5)),
      l = [];
    if (!t || t.led || (t.over && !t.told && t.by !== 'you') || this.g.busy()) return l;
    const { people } = this.g.roads,
      o = people.list
        .filter(o => o.p.folk === b.id && !o.dead && o.act !== 'sleeping')
        .sort((p, q) => D(p, st) - D(q, st))[0];
    if (o && D(o, st) < 3)
      l.push({
        d: 0.5,
        label: t.over ? 'Ask how it is now' : 'Ask what is wrong',
        act: () => this.w.talk(() => ({ name: `${o.p.name}, of ${this.name(b)}`, ...this.camp(b, t) })),
      });
    return l;
  }
  // Out in the wood, also for whoever goes on hands and feet.
  found(st) {
    const l = [];
    for (const t of this.list) {
      if (!t.at || t.over || !['hurt', 'held', 'wood', 'kept'].includes(t.fact) || D(t.at, st) > 2.8)
        continue;
      if (t.led) {
        l.push({ d: 1.4, label: `Let ${t.name} sit down`, act: () => void delete t.led });
        continue;
      }
      if (t.kind === 'child')
        l.push({ d: 0.3, label: 'Take the child by the hand', act: () => this.#hand(t) });
      else if (t.fact === 'hurt')
        l.push({ d: 0.1, label: 'Let them lean on you', act: () => this.#lead(t, `${t.name} weighs hardly anything. “Not fast,” says ${t.name}. “I have been fast.”`) }); // prettier-ignore
      else l.push({ d: 0.3, label: 'Cut the rope', act: () => this.#cut(t) });
    }
    return l;
  }
  #lead(t, words) {
    t.met ??= this.w.day;
    t.led = 'you';
    this.w.hint(words, 7);
  }
  // A child goes with anybody, which is why somebody looks after it.
  #hand(t) {
    const { w } = this,
      a = this.T.ask(t);
    if (t.fact === 'kept') {
      if (!this.dark && a) return w.hint(`${a.name} has not said yes. ${a.name} has put the needle down.`, 5);
      w.like(this.node(t), -0.1);
      if (a) a.cut = true;
    }
    this.#comes(t);
    this.#lead(t, `${t.name} takes two of your fingers, and holds them the whole way, and asks what they are for.`); // prettier-ignore
  }
  // From now on it is wherever whoever plays leaves it.
  #comes(t) {
    t.fact = 'wood';
    t.until = Math.max(t.until, this.w.day + 2);
  }
  #cut(t) {
    const { w } = this,
      a = this.T.ask(t);
    if (!this.dark && a) return w.hint(`${a.name} is looking straight at you. By night, perhaps.`, 5);
    if (a) {
      a.cut = true;
      w.like(this.node(t), -0.1);
    }
    this.#lead(t, `The rope was not a very good one. ${t.name} stands up, and falls over, and stands up. “Which way is the wood?”`); // prettier-ignore
  }

  // ---------------------------------------------------------------- at the fire
  camp(b, t) {
    const { w, T, g } = this,
      { bag } = g.st,
      text = [],
      replies = [];
    if (t.over) return { text: [this.#after(t)], replies };
    if (b.own < -0.05 && !b.in)
      return {
        text: ['They look at you, and then into the fire. Something is wrong. It is not for you to know.'],
        replies,
      };
    const trusted = b.in || b.own > 0.2;
    t.told ??= w.day;
    if (t.kind === 'lost') {
      const at =
          t.fact === 'hurt' && t.at ? t.at : { x: b.x + Math.sin(t.way) * 99, z: b.z + Math.cos(t.way) * 99 },
        a = T.ask(t),
        to = cap(wind(b, at));
      text.push(
        `${t.name} is not back. ${t.name} went out ${any(['to look at the snares', 'after a deer', 'to see what the smoke was', 'for water, and took the good skin'], t.id)}, and that was ${w.day - t.day < 1 ? 'this morning' : 'yesterday, or before that'}.`,
        b.ways.call > 0.2
          ? 'We have howled. Then one has to be quiet and listen, and that is the worse half of it.'
          : 'We keep the fire high. One can see it from the hills. One could.',
      );
      replies.push([
        '“Which way?”',
        () => {
          t.asked = true;
          return [
            `${to}. We have looked, as far as one dares to at night.`,
            ...(t.fact === 'home' ? [`${t.name} had been talking about soup.`] : t.fact === 'held' ? ['There is a barn that way. We do not go near it now. We did go near it.'] : []), // prettier-ignore
          ];
        },
      ]);
      if (t.fact === 'held' && a?.met)
        replies.push([
          `“They have ${t.name}, in ${this.node(t).name}.”`,
          () => {
            if (b.men.length > 5 && b.sure > 0.35) {
              b.shuns[t.node] = w.day + 40;
              w.like(this.node(t), -0.06);
              T.end(t, 'freed', b.id);
              return ['Nobody answers. They get up, all of them, one after the other.', `Before it is light ${t.name} is sitting by the fire again. In ${this.node(t).name} they are looking for the door.`]; // prettier-ignore
            }
            return [
              'They have walls there, and we have sticks.',
              'You have clothes. They would talk to somebody who has clothes.',
            ];
          },
        ]);
      if (t.fact === 'home' && t.met)
        replies.push(
          [
            `“${t.name} has gone home.”`,
            () => {
              T.stays(t, 'you');
              return ['Home.', b.sure > 0.5 ? 'One of them says that this is home. Nobody says yes, and nobody says no.' : 'Well, says somebody. And then, after some time: was there soup?']; // prettier-ignore
            },
          ],
          [
            `“${t.name} is dead.”`,
            () => {
              T.stays(t, 'you');
              t.lie = true;
              b.sure = Math.min(1, b.sure + 0.12);
              bearing.of?.wicked(0.04);
              return [`They put a stone where ${t.name} used to sit. Nobody sits there after that.`, 'It is a good stone. They carried it a long way.']; // prettier-ignore
            },
          ],
        );
    } else if (t.kind === 'child') {
      const a = T.ask(t),
        at = t.node ? this.node(t) : { x: b.x + Math.sin(t.way) * 99, z: b.z + Math.cos(t.way) * 99 };
      text.push(
        `${t.name} is not where ${t.name} sleeps. The place was still warm, says one. It was cold, says another. They have been saying that since it was light.`,
        'Everybody thought that somebody else was looking.',
      );
      if (!t.lifted)
        replies.push([
          'Look where the child sleeps',
          () => {
            t.lifted = true;
            if (t.fact === 'asleep') {
              T.end(t, 'back', 'you');
              b.own = Math.min(1, b.own + 0.1);
              return ['There is a heap of skins beside it, and the heap is breathing.', `${t.name} was cold, and crept under. They have been calling right over it all morning. Nobody wants to be the first to laugh, and then somebody is.`]; // prettier-ignore
            }
            t.asked = true;
            return [`You lift the skins, and there are only skins. There are small feet in the ash, and they go ${wind(b, at)}.`, t.fact === 'kept' ? `They do not wander. They go to where one can see the smoke of ${this.node(t).name}.` : 'They go round every puddle, and through every second one.']; // prettier-ignore
          },
        ]);
      if (t.fact === 'kept' && a?.met)
        replies.push([
          `“${t.name} is in ${this.node(t).name}, with ${a.name}.”`,
          () => {
            b.own = Math.min(1, b.own + 0.15);
            if (b.men.length > 5 && b.sure > 0.35) {
              w.like(this.node(t), -0.06);
              T.fetch(t, 'you');
              return ['In a house?', `They go, all of them. They do not break anything. ${a.name} wakes up, and the window is full of faces, and ${t.name} is waving at them.`]; // prettier-ignore
            }
            t.nudged = (t.nudged ?? 0) + 0.2;
            return ['Then it is warm, says one. Then it is gone, says another.', 'If we go there they will count us. You go. Say that we are not angry. Say that it has left its stick here.']; // prettier-ignore
          },
        ]);
    } else if (t.kind === 'raid') {
      if (!trusted)
        text.push('They are blacking their faces out of the fire. When you come nearer they are only warming their hands.'); // prettier-ignore
      else {
        t.heard = true;
        text.push(
          `There is nothing left. We have boiled the skins, and then we have drunk that.`,
          `Tonight we go to ${this.node(t).name}. There is a barn there. It is their winter, we know that. It is also ours.`,
        );
        replies.push([
          '“They will be sitting up for you.”',
          () => {
            const other = T.places(b, null, 2300).find(
              n => n.id !== t.node && w.trade.s.nodes[n.id].stock.food > 6,
            );
            if (!other) return ['Then they will be sitting up. We are not going to be less hungry tomorrow.'];
            t.node = other.id;
            t.warned = 0.12;
            const a = T.ask(t);
            if (a && !a.over) w.needs.end(a, 'you');
            delete t.ask;
            return [`They talk about it without you. Then it is ${other.name}.`, 'It is further. But nobody there has done anything to us.']; // prettier-ignore
          },
        ]);
        if (b.in)
          replies.push([
            '“I will stand by the road, and whistle.”',
            () => {
              t.warned = 0;
              t.with = true;
              bearing.of?.wicked(0.05);
              return [
                'Then nobody will be caught. You have a whole coat. You could have been anybody, and you are here.',
              ];
            },
          ]);
      }
      const need = Math.max(1, Math.ceil(b.men.length * 2.2 - b.food) + 1),
        k = Math.min(need, Math.floor(bag.food));
      if (k > 0)
        replies.push([
          `Put down ${k} of food`,
          () => {
            bag.food -= k;
            this.w.trade.bands.fed(b, k);
            if (b.food > b.men.length * 2.2) {
              T.end(t, 'fed', 'you');
              return ['It is quiet for as long as it takes to eat it.', 'Nobody goes anywhere tonight.'];
            }
            return ['It goes round the fire once. It does not get as far as the last one, and the last one says that it does not matter.']; // prettier-ignore
          },
        ]);
    } else if (t.kind === 'hides') {
      text.push(
        `There were ${t.n} skins on that branch. It takes a month to make one, and it is a month that one can smell.`,
        'This morning there was the branch.',
      );
      if (t.got)
        replies.push([
          'Give them the skins',
          () => {
            b.hides = (b.hides ?? 0) + t.n;
            b.own = Math.min(1, b.own + 0.3);
            b.ways.guests = Math.min(1, b.ways.guests + 0.1);
            T.end(t, 'back', 'you');
            return ['They count them, and smell them, and count them again.', 'One of them holds the smallest one against you, to see how long you are.']; // prettier-ignore
          },
        ]);
      else if (!t.seen)
        replies.push([
          'Look under the branch',
          () => {
            t.seen = true;
            return t.fact === 'thief'
              ? [`There are boots in the mud. Nobody here has boots. They came from ${this.node(t).name}, and they went back deeper than they came.`]
              : ['There are no boots. There are only feet, and they went round the dry twigs without looking. Whoever it was knows where the dry twigs are.']; // prettier-ignore
          },
        ]);
      else if (t.fact === 'own' && !t.owned)
        replies.push([
          '“Whoever it was had no boots.”',
          () => {
            t.owned = true;
            return ['Nobody says anything. Then they look at their feet, all of them but one.', `${t.name} walks a little way with you, and says: my mother is in ${this.w.trade.node[T.man(t)?.from]?.name ?? 'the village'}. She has one blanket. I was going to say that it was a bear.`]; // prettier-ignore
          },
        ]);
      else if (t.fact === 'own') {
        text.splice(0, 2, `${t.name} is waiting for what you will say.`);
        replies.push(
          [
            '“It was a bear.”',
            () => {
              T.end(t, 'given', 'you');
              b.own = Math.min(1, b.own + 0.1);
              return [`They all nod. It was a big one, says somebody. ${t.name} does not look at you, and that is how one can tell.`]; // prettier-ignore
            },
          ],
          [
            `“It was ${t.name}.”`,
            () => {
              const m = T.man(t);
              t.exposed = true;
              if (b.sure > 0.45 && m) T.stays(t, 'you');
              else {
                b.hides = (b.hides ?? 0) + t.n;
                T.end(t, 'found out', 'you');
              }
              return t.how === 'home'
                ? ['They do not shout. They only move together, until there is no place left on the log.', `${t.name} goes home to that blanket. There is one fewer round the fire, and more room, and it is colder.`] // prettier-ignore
                : ['Somebody laughs. A mother, says somebody else, as if it were a kind of animal.', 'The skins are back on the branch, all but one, and nobody counts them.']; // prettier-ignore
            },
          ],
        );
        if (bag.food >= 4)
          replies.push([
            'Give 4 of food, for the mother',
            () => {
              bag.food -= 4;
              b.hides = (b.hides ?? 0) + t.n;
              b.own = Math.min(1, b.own + 0.2);
              bearing.of?.wicked(-0.06);
              T.end(t, 'back', 'you');
              return [`${t.name} is gone before it is light, and back before anybody is hungry. The skins hang on the branch again, a little to the left.`]; // prettier-ignore
            },
          ]);
      } else {
        text.push('It was boots, then.');
        if (t.met)
          replies.push([
            `“It was ${t.name}, in ${this.node(t).name}.”`,
            () => {
              const p = T.who(t);
              if (p) p.gone = 'afraid';
              b.hides = (b.hides ?? 0) + t.n;
              b.own = Math.min(1, b.own + 0.15);
              w.like(this.node(t), -0.06);
              T.end(t, 'found out', 'you');
              return ['Four of them go. They say that they did not do anything. They only stood round the bed until somebody woke up.', `${t.name} has moved away. Nobody in ${this.node(t).name} hangs anything out at night now.`]; // prettier-ignore
            },
          ]);
      }
    } else if (t.kind === 'drive') {
      const a = T.ask(t),
        at = this.node(t).name;
      text.push(
        `There was somebody at the edge of the trees, counting us. They had got as far as ${Math.max(2, b.men.length - 2)}, and then somebody sneezed.`,
        `From ${at}, by the hat.`,
      );
      if (a?.met) {
        replies.push([
          '“They want you gone. Go before they come.”',
          () => {
            this.w.trade.bands.held = () => false;
            this.g.wild.had = null;
            return T.away(t, 'you')
              ? [
                  'It does not take long. It is only skins, and a pot, and whoever is asleep.',
                  'They leave the fire burning, so that somebody will think that they are still here.',
                ]
              : ['Where to? You tell us a place, and we will go there.'];
          },
        ]);
        if (!t.terms)
          replies.push([
            `“Would you leave ${t.why === 'grain' ? 'the barn' : 'them'} alone, for a sack of grain?”`,
            () => {
              if (!trusted && b.sure > 0.6)
                return ['We do not want anything from there. We had everything from there, once.'];
              t.terms = 'camp';
              return [t.why === 'grain' ? 'We only go there when there is nothing. If there is something, why would we go?' : 'They cannot sleep? Tell them that we can go behind the hill for the loud part.', 'But they have to say it as well.']; // prettier-ignore
            },
          ]);
      }
    } else {
      text.push(
        `Somebody from ${this.node(t).name} stands over there at night, behind the same tree, with a bundle. They think that one cannot see them.`,
        'We have started to put the light on that side out, so that they can feel hidden.',
      );
      if (!t.room && b.ways.guests + b.own <= -0.15)
        replies.push([
          '“You were all new here once.”',
          () => {
            t.room = true;
            b.ways.guests = Math.min(1, b.ways.guests + 0.2);
            return ['They think about it. One of them seems to have forgotten it, and is surprised.'];
          },
        ]);
    }
    return { text, replies };
  }
  #after(t) {
    const by = t.by === 'you';
    if (t.kind === 'child')
      return {
        back: t.fact === 'asleep' ? `${t.name} was under the skins the whole time. We have agreed not to talk about it.` : `${t.name} is back, and has seen a snail, and we have heard everything about it.`, // prettier-ignore
        brought: `${t.name} says that you have cold fingers. That is meant well.`,
        returned: `Somebody came out of ${this.node(t)?.name} with ${t.name} by the hand, and stood there, and did not know how one knocks on a wood.`, // prettier-ignore
        friends: 'We have somebody there now. They bring socks. We do not know yet what one does with them.',
        fetched: `${t.name} is here. ${t.name} asks when there will be a bed.`,
        kept: `We put something to eat where ${t.name} slept. It is always gone in the morning. It is the birds. We know that it is the birds.`, // prettier-ignore
      }[t.how] ?? 'It is over.'; // prettier-ignore
    return (
      {
        back: t.kind === 'hides' ? 'The skins are there. We take turns looking at them.' : `${t.name} is back. ${t.fact === 'late' ? 'There was a deer, and it was far, and it was heavy. That is all it was.' : `${t.by} found them. They had been whistling the whole time, and everybody thought that it was a bird.`}`, // prettier-ignore
        brought: `${t.name} is asleep over there. We keep looking whether it is true.`,
        dead: `We found ${t.name}. It was not even very far.`,
        home: t.lie
          ? 'We do not sit there. That is where the stone is.'
          : `${t.name} lives in a house now. Somebody saw a hat.`,
        freed: `${t.name} is here again, and will not go near a barn. Or a door.`,
        fed: 'We have eaten. One forgets at once how it was.',
        took: `We have eaten. In ${this.node(t)?.name} they have not, I suppose.`,
        caught: 'They were sitting in the dark. We heard the bell, and then we ran, and then we counted.',
        given: t.kind === 'raid' ? 'There was a sack in front of the barn. It was just standing there. We looked at it for an hour.' : 'It was a bear. We have agreed on that.', // prettier-ignore
        sold: 'Somebody is warm in them now. I hope that it itches.',
        'found out': by
          ? 'You have good eyes. We are not sure yet whether we like that.'
          : 'It is all right now.',
        moved: 'It is a good place here as well. The ground is harder.',
        stood:
          'They came with torches. Then they saw how many we are, and had only come to say good evening.',
        quiet: 'Nobody is counting us any more. One almost misses it.',
        peace: `We keep away from the barn, and they put out a sack. Nobody has ever written it down. That is why it works.`,
        went: `${t.name} is learning how to sleep on the ground. One has to lie down, and then not mind.`,
        stayed: 'There is nobody behind the tree now. We have put the light back on.',
      }[t.how] ?? 'It is over.'
    );
  }

  // ---------------------------------------------------------------- by the road, outside a village
  // Whoever asks strangers for help over it.
  asks(a) {
    const t = this.trouble(a),
      { w } = this,
      replies = [];
    if (!t)
      return { text: ['It is all settled. Do not ask me how. I was asleep.'], replies: [w.sheds.ask(a)] };
    const o = this.#role(a, t);
    return { text: o.text, replies: [...o.replies, w.sheds.ask(a)] };
  }
  #role(a, t) {
    return { elder: () => this.#elder(a, t), keeper: () => this.#keeper(a, t), watch: () => this.#watch(a, t), kin: () => this.#kin(a, t), finder: () => this.#finder(a, t) }[a.role](); // prettier-ignore
  }
  #pay(a, n = a.pay) {
    a.paid = this.w.day;
    this.g.st.bag.coin += n;
    return `${n} in coin.`;
  }
  // ---- they want them gone
  #elder(a, t) {
    const { w, T } = this,
      b = T.band(t),
      n = this.node(t),
      replies = [],
      name = this.name(b);
    if (t.over) {
      const gone = t.how === 'moved' || t.how === 'gone';
      if (gone && t.by !== n.id && !a.paid)
        return { text: ['It is quiet out there. I went and listened. There is a black ring on the ground, and it is still warm.', `Was that you? I shall say that it was you. ${this.#pay(a)}`], replies }; // prettier-ignore
      return {
        text: [
          {
            moved:
              'They have gone. We went out with torches, all of us, and there was nobody. It was the best evening we have had in years.',
            gone: 'They have gone. The dog still answers them.',
            stood:
              'We went out there. There were more of them than we had thought. We wished them a good evening.',
            quiet: 'Oh, those. One gets used to it. My wife says that she cannot sleep now when they do not.',
            peace:
              'We put out a sack, and nobody takes anything. I do not know what to call that. We used to call it neighbours.',
          }[t.how] ?? 'It is over.',
        ],
        replies,
      };
    }
    const text =
      w.fresh || !a.told
        ? [
            t.why === 'grain'
              ? 'Those out there have been in our barn. We know that it was them, because they left the door open. One of us would have shut it.'
              : 'Do you hear that at night? Every time. Nobody has slept. The dog has started to answer them, and now we have it on both sides.',
            `We want them gone. ${cap(name)}. ${cap(wind(n, b))} of here, ${Math.round(D(n, b) / 100) * 100} steps. ${a.pay} in coin, and I do not need to know how.`, // prettier-ignore
          ]
        : [
            a.lied
              ? 'You said that they had gone. I went to look, and they waved.'
              : 'They are still there. I counted. I counted quickly.',
          ];
    a.told = true;
    if (t.terms === 'camp')
      replies.push([
        '“They will keep away, for a sack of grain now and then.”',
        () => {
          T.peace(t, 'you');
          b.own = Math.min(1, b.own + 0.2);
          w.like(n, 0.08);
          return ['A sack.', 'It is what they take anyway. It is only that we would be giving it.', `Good. I shall say that it was my idea. ${this.#pay(a, Math.ceil(a.pay / 2))}`]; // prettier-ignore
        },
      ]);
    if (!a.lied)
      replies.push([
        '“They have gone.”',
        () => {
          a.lied = true;
          t.angry = true;
          t.until = Math.max(t.until, w.day + 2);
          w.like(n, -0.04);
          bearing.of?.wicked(0.04);
          return [
            'Already? Well.',
            `${this.#pay(a)} I shall go and have a look in the morning. Not because of you.`,
          ];
        },
      ]);
    if (!t.angry)
      replies.push([
        '“There are more of you than of them. Take torches.”',
        () => {
          t.angry = true;
          t.until = w.day + 0.2;
          bearing.of?.wicked(0.05);
          return [
            'There are, are there not? Nobody has ever put it like that.',
            'Tonight, then. Before anybody thinks about it.',
          ];
        },
      ]);
    replies.push([
      '“What have they done to you?”',
      () => [
        t.why === 'grain'
          ? 'It was not much. It was the way the rest of it looked afterwards.'
          : `Nothing. That is what is so hard to explain to anybody. ${this.w.trade.node[b.from]?.id === n.id ? 'And some of them used to live here. One of them owes me a ladder.' : ''}`.trim(), // prettier-ignore
      ],
    ]);
    return { text, replies };
  }
  // ---- they have one of them on a rope
  #keeper(a, t) {
    const { w, T, g } = this,
      { bag } = g.st,
      b = T.band(t),
      n = this.node(t),
      p = this.folk.person(a.who),
      replies = [],
      free = (how, by) => {
        const n = t.node;
        T.back(t, by);
        t.how = how;
        t.node = n;
      };
    if (a.cut || t.led) return { text: ['There was one here on a rope. Now I have a rope.'], replies };
    if (t.over)
      return {
        text: [
          t.by === 'you'
            ? 'It is better so. I had started to share my dinner, and then one is lost.'
            : t.by && t.by !== t.node
              ? 'They came and fetched that one. They were in the room, all of them, and nobody had heard a door.'
              : 'We let that one go. The fence is mended. It has never been mended so well, and nobody dares to say so.',
        ],
        replies,
      };
    const text =
      w.fresh || !a.told
        ? [
            `This one was in our barn at night, with both arms full. ${t.name}, it says. ${b.ways.skins > 0.4 ? 'Do not mind the skins. One gets used to the skins.' : ''}`.trim(),
            'We have not decided. Nobody here has ever had one before. Some are for the river, and some are for soup.',
          ]
        : ['It has eaten the soup. That was not what they meant, but it is eaten.'];
    a.told = true;
    if (bag.coin >= a.owes)
      replies.push([
        `Pay for the grain, ${a.owes} in coin`,
        () => {
          bag.coin -= a.owes;
          if (p) p.coin += a.owes;
          delete b.shuns[t.node];
          free('brought', 'you');
          return ['Then nothing has been stolen. Then it has only been a very bad customer.', `${t.name} is gone before the knot is on the ground.`]; // prettier-ignore
        },
      ]);
    replies.push(
      [
        '“Let them work for it.”',
        () => {
          if ((p?.care ?? 0) < 0.35) return ['And who is going to watch? I am going to watch. No.'];
          t.until = Math.min(t.until, w.day + 1);
          t.works = true;
          return [
            'There is the fence. There has been the fence for six years.',
            'Until tomorrow, then. And it gets the soup.',
          ];
        },
      ],
      [
        `“The others are ${wind(n, b)} of here.”`,
        () => {
          b.own = Math.max(-1, b.own - 0.5);
          b.in = false;
          w.like(n, 0.06);
          bearing.of?.wicked(0.08);
          free('freed', t.node);
          const d = T.drive(b);
          if (d) {
            d.angry = true;
            d.node = t.node;
            d.until = w.day + 1.2;
          }
          return [`${t.name} looks at you, and does not say anything, and is only learning your face.`, 'We shall let this one go, and walk behind it. And we shall bring torches.']; // prettier-ignore
        },
      ],
    );
    return { text, replies };
  }
  // ---- they have found a child, and washed it
  #finder(a, t) {
    const { w, T } = this,
      b = T.band(t),
      n = this.node(t),
      p = this.folk.person(a.who),
      care = p?.care ?? 0.5,
      replies = [];
    if (!t.over && t.fact !== 'kept')
      return {
        text: [
          a.cut
            ? 'The bed is empty. The window was open. I had only closed my eyes.'
            : `Hold the hand, will you? It runs off. It is a wild one. It said so itself, very politely.`,
        ],
        replies,
      };
    if (t.over)
      return {
        text: [
          {
            brought: a.cut ? 'Somebody came in the night and took it. I hope that it was somebody who had a right to.' : 'It is with its own people. I have the shirt here. It folds up very small.', // prettier-ignore
            back: 'They found it, I am told. That is good. That is what one wants.',
            returned: `I took it back myself. They stood up, all of them. I had been going to say something, and then I only gave them the shirt.`,
            friends: `I go out there on Sundays. They have a place for me on the log. One smells of smoke for days, and I do not wash it out at once.`,
            fetched:
              'I woke up, and they were all at the window, quite quiet. I opened it. What else does one do?',
            kept: `${t.name} is asleep. ${t.name} sleeps in the bed now, and not under it. Speak softly.`,
          }[t.how] ?? 'It is over.',
        ],
        replies,
      };
    const text =
      w.fresh || !a.told
        ? [
            `This one stood at the well when it got light, and was talking to the bucket. ${t.name}, it says. I have washed it. It took three buckets, and the third one was still brown.`,
            any(['The shirt was here already. It was made for somebody, and then it was not needed.', 'It ate with both hands, and then it put its head on the table and was asleep. I have not had a head on that table for a long time.', 'I have only the one room. I had always thought that it was full.'], t.id), // prettier-ignore
          ]
        : [`${t.name} has asked me why the house does not go anywhere.`];
    a.told = true;
    replies.push(
      [
        '“Somebody is looking for that child.”',
        () => {
          if (care + (t.nudged ?? 0) > 0.55) {
            this.#comes(t);
            t.led = 'you';
            t.met ??= w.day;
            return ['I know. I heard them, last night. I thought, one more night.', `Take it. ${cap(wind(n, b))}, is it not? Take it now, before I have finished this sleeve.`]; // prettier-ignore
          }
          t.nudged = (t.nudged ?? 0) + 0.2;
          return [
            'Then they should have looked before. It has slept in a bed. Did you see how it sleeps in a bed?',
            'I am not saying no. I am saying, not today.',
          ];
        },
      ],
      [
        '“Come along, and see where it lives.”',
        () => {
          if (care + (t.nudged ?? 0) < 0.3) return ['Out there? With my shoes?'];
          if (b.ways.guests + b.own <= -0.15)
            return ['I went as far as the trees. Something growled, and I do not think that it was the dog.', 'You would have to talk to them first. Do they talk?']; // prettier-ignore
          T.friends(t, 'you');
          b.own = Math.min(1, b.own + 0.2);
          w.like(n, 0.06);
          return ['Now? I have nothing to bring. One cannot go to people and bring nothing.', `${a.name} takes the bread, and the shirt, and ${t.name}, and walks into the wood as if it were somebody's kitchen.`]; // prettier-ignore
        },
      ],
      [
        '“Keep it. It is warm here.”',
        () => {
          T.keeps(t, 'you');
          w.like(n, 0.04);
          bearing.of?.wicked(0.06);
          return ['Do you think so? I did not like to think it by myself.', 'Then I shall leave the sleeves long. They grow so fast.']; // prettier-ignore
        },
      ],
    );
    return { text, replies };
  }
  // ---- somebody is sitting up
  #watch(a, t) {
    const { w, T } = this,
      b = T.band(t),
      n = this.node(t),
      p = this.folk.person(a.who),
      replies = [];
    if (t.over)
      return {
        text: [
          {
            took: 'I had closed my eyes for as long as it takes to say it. There is a very clean place now where the sacks were.',
            caught:
              'I have rung it! I have rung the bell! It was much louder than I had thought. I fell off the chair.',
            given:
              'The sack was gone in the morning, and there was a bird in its place. A dead one. I think that it is meant kindly.',
            fed: 'Nobody came. I sat there all night with the bell. I nearly rang it anyway.',
          }[t.how] ?? 'Nobody came. One is almost offended.',
        ],
        replies,
      };
    const text = [
      w.fresh || !a.told
        ? 'Somebody has been round the barn. There are marks, and they are not all feet. So I sit here at night. I have a bell.'
        : 'Still nobody. I have oiled the bell.',
    ];
    a.told = true;
    if (t.heard)
      replies.push([
        '“They are coming tonight.”',
        () => {
          t.warned = 0.9;
          t.warner = 'you';
          w.like(n, 0.08);
          if (b.in) bearing.of?.wicked(0.06);
          return ['Tonight. Then I need more people, and a rope, and somebody else to hold the bell.', 'How do you know that? No. I would rather not.']; // prettier-ignore
        },
      ]);
    replies.push(
      [
        '“Put a sack in front of it, and go to bed.”',
        () => {
          if ((p?.care ?? 0) < 0.4 || w.trade.s.nodes[n.id].stock.food < 9)
            return ['And tomorrow two sacks? And then the barn, and I hold the door for them?'];
          T.peace(t, 'you');
          return ['Just put it there.', 'It is a very strange thing to do. I have been thinking about it since the first night, and I did not like to be the one who says it.']; // prettier-ignore
        },
      ],
      [
        '“Nobody is coming. Go to sleep.”',
        () => {
          t.warned = 0;
          return [
            'Do you think so? I have not lain down since the new moon.',
            'If anybody asks, I was only resting the bell.',
          ];
        },
      ],
    );
    return { text, replies };
  }
  // ---- somebody they love has packed a bundle
  #kin(a, t) {
    const { w, T } = this,
      b = T.band(t),
      replies = [];
    if (t.over) {
      if (t.how === 'stayed' && t.by === 'you' && !a.paid)
        return {
          text: [`${t.name} is at home. The bundle is unpacked. I have not said that I knew.`, this.#pay(a)],
          replies,
        };
      return {
        text: [
          t.how === 'went'
            ? `${t.name} has gone. I have looked out of that window so often that I know every tree. They all look as if they were standing in front of somebody.`
            : t.how === 'stayed'
              ? `${t.name} came home at four in the morning, and said that it was only a walk. It was cold, I think. Thank God that it was cold.`
              : 'I do not know. Nobody tells me anything.',
        ],
        replies,
      };
    }
    const text =
      w.fresh || !a.told
        ? [
            `${t.name} has packed a bundle, and hidden it, and thinks that I have not seen it. My bread knife is in it.`,
            `It is because of those in the wood. ${cap(this.name(b))}. ${t.name} stands on the road and listens. If you could say something. One does not listen to me, I am from here.`,
          ]
        : [`${t.name} looked at me this morning as if I were a house.`];
    a.told = true;
    replies.push([
      '“What do they want out there?”',
      () => [
        {
          hungry:
            'To eat, I suppose. We have been counting the slices here. I had hoped that nobody could tell.',
          alone: 'I do not know. Somebody to sit next to. I sit there all the time.',
          heard: 'It started with the noise at night. I put the blanket over my head. I looked, and there was somebody standing at the window.', // prettier-ignore
        }[t.why],
      ],
    ]);
    if (t.met)
      replies.push([
        `“${t.name} should go.”`,
        () => {
          t.urged = (t.urged ?? 0) + 0.7;
          a.agreed = true;
          return ['You are supposed to say the other thing.', 'Then they should have the good shoes. Will you say that? I cannot say that. Say that somebody left them on the step.']; // prettier-ignore
        },
      ]);
    return { text, replies };
  }

  // ---------------------------------------------------------------- those who stand somewhere because of it
  lone(t) {
    const { w, T, g } = this,
      { bag } = g.st,
      b = T.band(t),
      replies = [],
      first = !t.met;
    t.met ??= w.day;
    if (t.kind === 'join') return this.#bundle(t, b, first);
    if (t.over) return { text: ['It is all right now.'], replies };
    if (t.kind === 'child') {
      if (t.fact === 'wood') {
        replies.push([
          'Hold out a hand',
          () => {
            this.#comes(t);
            t.led = 'you';
            return [
              `Your fingers are cold. The fire is ${wind(t.at, b)} of here, I think, but I am only small.`,
            ];
          },
        ]);
        return { text: [first ? 'I am not lost. I am here. It is the fire that is lost.' : 'It is still lost.', 'I went up that tree, and I saw it, and I came down, and it was gone. I have done it four times.'], replies }; // prettier-ignore
      }
      if (!t.wish)
        replies.push([
          '“Do you want to go home?”',
          () => {
            t.wish = true;
            t.nudged = (t.nudged ?? 0) + 0.25;
            return ['Yes. But the sleeve is not finished, and then somebody would be sad.', `${T.ask(t)?.name ?? 'Somebody'} has heard it, and goes on sewing, and has sewn the sleeve to the table cloth.`]; // prettier-ignore
          },
        ]);
      return { text: [first ? 'There is a box here, and one gets into it, and then it is called a bed.' : 'I have been in the bed again.', 'Are they cross? I only wanted to see where the smoke goes. It does not go anywhere. It just stops.'], replies }; // prettier-ignore
    }
    if (t.kind === 'hides') {
      const k = 4 * t.n,
        p = T.who(t),
        give = words => {
          t.got = true;
          return words;
        };
      if (t.got) return { text: ['I have nothing. I never had anything.'], replies };
      if (bag.coin >= k)
        replies.push([
          `Buy them, ${k} in coin`,
          () => {
            bag.coin -= k;
            if (p) p.coin += k;
            return give(['A pleasure. If anybody asks, they are from a relative.']);
          },
        ]);
      replies.push(
        [
          '“Those belong to somebody.”',
          () => {
            if ((p?.care ?? 0) > 0.4) return give(['...', 'They were hanging there. It was so cold, and they were just hanging there. Take them. Do not say my name.']); // prettier-ignore
            return ['Everything belongs to somebody. At the moment it is me.'];
          },
        ],
        [
          '“They know where you live.”',
          () => {
            bearing.of?.wicked(0.04);
            return give(['Do they?', 'I have been hearing something under the window. I thought that it was the cat. We have not got a cat. Take them, take them.']); // prettier-ignore
          },
        ],
      );
      return { text: [first ? `Skins! Good skins, ${t.n} of them. They have hardly been worn. By the, by the animal.` : 'They are still for sale. They do smell a little of smoke.'], replies }; // prettier-ignore
    }
    if (t.fact === 'home') {
      const N = w.trade.s.nodes[t.node];
      replies.push([
        '“They are looking for you.”',
        () => {
          if (N.hunger > 0.25 || b.sure > 0.65) {
            T.back(t);
            return ['Are they? With torches?', 'I had thought that they would just move together a little, and close the gap.', `${t.name} hangs the hat on the fence, and goes. It is a good hat. Somebody will find it.`]; // prettier-ignore
          }
          return ['I know. I have heard them. I shut the window, and then I opened it again.', 'Tell them that I am well. Or tell them that I am dead, if that is easier to say. It is not easy to say soup.']; // prettier-ignore
        },
      ]);
      return { text: first ? [`I only came to look at the house. Then somebody opened a window and said, there is soup.`, `I am from here, you know. I lived out there with ${this.name(b)}. I can still do the noise. They have asked me not to.`] : ['There was soup again.'], replies }; // prettier-ignore
    }
    if (t.fact === 'held')
      return { text: [first ? 'They gave me soup. I had to think which end of the spoon it was.' : 'It is not a bad rope. I have had time to look at it.', `If you see the others, say that I did not tell them anything. They did not ask, but say it.`], replies }; // prettier-ignore
    // hurt
    if (bag.food >= 1 && !(t.fed > w.day))
      replies.push([
        'Give them something to eat',
        () => {
          bag.food -= 1;
          t.fed = w.day + 2;
          t.until += 1;
          b.own = Math.min(1, b.own + 0.1);
          return [
            'It goes in without being looked at.',
            'Now I can wait. I am good at waiting, it is only that I was running out of it.',
          ];
        },
      ]);
    replies.push([
      'Hold out an arm',
      () => {
        t.led = 'you';
        return [`Slowly. The fire is ${wind(t.at, b)} of here. Or there is ${w.trade.node[T.man(t)?.from]?.name ?? 'the village'}, that is where I come from. They have beds. I do not mind which. I do mind, but I am not going to say it.`]; // prettier-ignore
      },
    ]);
    return { text: first ? ['Do not laugh. I stepped on a stone, and the stone was not there.', 'I have been whistling. One whistles, and then a bird answers, and one is so glad, and then it is a bird.'] : ['I have counted the trees that I can see. Forty-one. Forty-one again.'], replies }; // prettier-ignore
  }
  #bundle(t, b, first) {
    const { w, T, g } = this,
      { bag } = g.st,
      replies = [],
      stays = words => {
        T.end(t, 'stayed', 'you');
        return words;
      };
    if (t.over) return { text: ['I have changed my mind. Please do not look at the bundle.'], replies };
    const a = T.ask(t);
    if (a?.agreed && !t.shoes)
      replies.push([
        '“Somebody left you the good shoes.”',
        () => {
          t.shoes = true;
          t.urged = (t.urged ?? 0) + 0.4;
          return ['On the step? Those are not...', 'Oh.'];
        },
      ]);
    if (a?.met)
      replies.push([
        `“${a.name} has seen the bundle.”`,
        () => {
          t.urged = (t.urged ?? 0) - 0.45;
          return T.wants(t) <= 0
            ? stays(['And has not said anything? For how long?', 'It is cold here, anyway.'])
            : [`I know. I put the knife on top, so that ${a.name} would see it. And nobody said a word.`];
        },
      ]);
    if (t.why === 'hungry' && bag.food >= 3)
      replies.push([
        'Give 3 of food',
        () => {
          bag.food -= 3;
          const p = T.who(t);
          if (p) p.bread += 3;
          return stays([
            'Bread. It is only that there was no bread.',
            'I did not even want to howl. I can hardly sing.',
          ]);
        },
      ]);
    replies.push(
      [
        '“Come. I will take you to them.”',
        () => {
          t.led = 'you';
          return ['Now? With the bundle?', 'Do not walk so fast. Yes. Do walk fast.'];
        },
      ],
      [
        '“They are cold, and they are hungry, and they smell.”',
        () => {
          t.urged = (t.urged ?? 0) - 0.3;
          return T.wants(t) <= 0 ? stays(['Do they? One does not hear that part, from here.']) : ['So do we. But they do it together.']; // prettier-ignore
        },
      ],
    );
    return {
      text: first
        ? [
            {
              hungry:
                'I am only standing here. They eat out there, do they not? One can smell it when the wind is right.',
              alone:
                'There are eleven people in our street, and they all have a door. Out there they have one fire. I have thought about that a good deal.',
              heard: `Have you heard them? Everybody here puts a pillow on it. I went out in my shirt.`,
            }[t.why],
          ]
        : ['Still here. I had got as far as that tree.'],
      replies,
    };
  }

  // ---------------------------------------------------------------- said and written
  // One of the band, before anything else they would say (wild.js). Null: nothing is wrong.
  says(o, b) {
    const t = this.T?.of(b);
    if (!t || (b.own < -0.05 && !b.in)) return null;
    return {
      child: `${t.name}? Is ${t.name} with you? Look behind you. Sometimes ${t.name} is behind one.`,
      lost: `Have you seen ${t.name}? No. You would have said so.`,
      raid: 'Is that food? No. It is only a bag.',
      hides: 'Somebody has been here. Smell the branch.',
      drive: 'Do they want something, those with the hats?',
      join: 'Do not look over there. There is somebody behind the tree, and they are shy.',
    }[t.kind];
  }
  // In the wood, not far from somebody who is lying there.
  hears() {
    const { st } = this.g;
    for (const t of this.list)
      if (['hurt', 'wood'].includes(t.fact) && t.at && !t.over && !t.led && !t.near && D(t.at, st) < 65) {
        t.near = true;
        this.w.hint(
          t.kind === 'child'
            ? `Somebody small is howling, ${wind(st, t.at)} of you. It is quite a good howl, and then it has to stop and sniff.`
            : `Somebody is whistling, ${wind(st, t.at)} of you, not very well, and always the same three notes.`,
          7,
        );
      }
  }
  rumour(n) {
    const l = this.list.filter(t => !t.over && !t.met && t.node && D(this.node(t), this.g.st) < 1400);
    if (!l.length || n % 4 !== 1) return null;
    const t = l[((n - 1) / 4) % l.length],
      at = this.node(t).name,
      who = this.name(this.T.band(t));
    return (
      {
        lost: t.fact === 'held' ? `They have one of ${who} on a rope in ${at}. People walk past twice.` : t.fact === 'home' ? `Somebody has come back to ${at} out of the wood. Sits on the bench, and wears a hat, and growls when the dog does.` : null, // prettier-ignore
        child: `In ${at} there is a very small shirt on the line, and beside it a skin with ears. Nobody there has a child that size.`,
        hides:
          t.fact === 'thief' ? `${t.name} in ${at} is selling skins. ${t.name} is afraid of rabbits.` : null,
        drive: `In ${at} they are looking for somebody who would say something to ${who}. Nobody has slept enough to do it well.`,
        raid: null,
        join: `They say that ${t.name} in ${at} stands on the road at night, and listens.`,
      }[t.kind] ?? null
    );
  }
  notes() {
    const l = [];
    for (const t of this.list) {
      const b = this.T.band(t),
        a = this.T.ask(t),
        at = t.node && this.node(t).name;
      if (t.over || !b || !(t.told || t.met || a?.met)) continue;
      const who = this.name(b);
      if (t.kind === 'lost')
        l.push(
          t.led ? `${t.name} is holding on to you. The fire of ${who} is ${wind(this.g.st, b)} of here.`
            : t.met && t.fact === 'home' ? `${t.name}, who lived with ${who}, is in ${at}, and wears a hat.`
            : (t.met || a?.met) && t.fact === 'held' ? `${t.name}, one of ${who}, is on a rope outside ${at}.`
            : t.met ? `${t.name}, one of ${who}, lies in the wood and cannot walk.`
            : `${t.name} has not come back to the fire of ${who}.${t.asked && t.at && t.fact === 'hurt' ? ` ${cap(wind(b, t.at))} of it, they think.` : ''}`, // prettier-ignore
        );
      else if (t.kind === 'child')
        l.push(
          t.led ? `You have ${t.name} by the hand. The fire of ${who} is ${wind(this.g.st, b)} of here.`
            : t.fact === 'kept' && (t.met || a?.met) ? `${t.name}, a child of ${who}, is in ${at}, and ${a?.name ?? 'somebody'} is sewing sleeves for it.`
            : t.met ? `${t.name}, a child of ${who}, sits under a tree in the wood.`
            : `${t.name}, a child of ${who}, is not where it sleeps.${t.asked ? ' There are small feet in the ash.' : ''}`, // prettier-ignore
        );
      else if (t.kind === 'raid')
        l.push(t.heard ? `${cap(who)} are hungry, and mean to go to the barn of ${at}.` : a?.met ? `${a.name} sits up at night in ${at}, with a bell.` : `${cap(who)} are up to something.`); // prettier-ignore
      else if (t.kind === 'hides')
        l.push(t.got ? `You have ${t.n} skins that belong to ${who}.` : t.met ? `${t.name}, outside ${at}, sells ${t.n} skins that belong to ${who}.` : `Somebody has taken ${t.n} skins from ${who}.${t.seen ? (t.fact === 'thief' ? ` The boots went to ${at}.` : ' It was somebody without boots.') : ''}`); // prettier-ignore
      else if (t.kind === 'drive')
        l.push(a?.met ? `${a.name} in ${at} wants ${who} gone, and pays ${a.pay}.${t.terms ? ` They would keep away for a sack of grain.` : ''}` : `Somebody from ${at} has been counting ${who}.`); // prettier-ignore
      else l.push(`${t.met || a?.met ? t.name : 'Somebody'} from ${at} thinks of going to live with ${who}.`);
    }
    return l;
  }
  // For the list of places: the nearest band gets a trouble of that kind, and here is where it is met first. Null if there is none.
  begin(kind, fact) {
    const { T, g, w } = this;
    for (const b of [...w.trade.bands.list].sort((p, q) => D(p, g.st) - D(q, g.st))) {
      for (const t of T.list) if (t.band === b.id && !t.over) T.end(t, 'gone');
      const m = b.men.find((m, i) => i && !m.out),
        n = T.places(b, fact === 'home' ? null : 'town')[0],
        t =
          kind === 'child'
            ? T.child(b, fact)
            : fact
              ? m && (fact === 'hurt' || n)
                ? T.miss(b, m, fact, fact === 'hurt' ? null : n.id)
                : null
              : T[kind](b);
      if (t) return t;
    }
    return null;
  }
  // The same, with a spot from which one sees whoever that is: { x, z, yaw, pitch }. For the fire it is by day.
  go(kind, fact) {
    const { w, T, g } = this,
      t = this.begin(kind, fact);
    if (!t) return void w.hint('The people in the wood have no such trouble just now.', 6);
    const b = T.band(t),
      a = T.ask(t);
    if (a) a.at ||= w.sit(this.node(t)) ?? undefined;
    if (t.fact === 'home' || t.fact === 'thief') t.at = w.sit(this.node(t), { best: 120 }) ?? 0;
    const at = a?.at || t.at;
    if (at) {
      const s = Math.sin(at.yaw),
        c = Math.cos(at.yaw),
        x = at.x + s * 6 + c * 1.8,
        z = at.z + c * 6 - s * 1.8;
      return { x, z, yaw: Math.atan2(x - at.x, z - at.z), pitch: 0 };
    }
    b.own = Math.max(b.own, 0.3);
    g.later(1.45 - part(w.day));
    return { x: b.x + 11, z: b.z + 4, yaw: Math.atan2(11, 4), pitch: 0 };
  }
}

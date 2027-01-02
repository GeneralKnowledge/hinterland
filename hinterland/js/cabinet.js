// Small creatures, caught and kept: butterflies, moths, beetles, dragonflies, snails, spiders, frogs, toads, newts, crayfish, lizards, scorpions, snakes, and a queen with her ants. What one sees is
// what one catches: the very one that sat there, as large as it was. Nothing is thrown for. Whoever walks up to it finds the place empty, whoever creeps (js/thieving.js) gets near, and the net
// comes down where the creature was: if it is still there, it is in it. What they are, and how they are looked after, is base/cabinet.js; who else collects them, base/collectors.js; the case,
// the box and the panes at home stand among the other furniture (js/ownroom.js), and here is what lives in them.
//   st.kit.net            a net on a stick, made with a knife (js/traps.js)        st.kit.ants   a jar with a queen in it
//   st.caught             what is carried, as base/cabinet.js has it               p.keeps, p.fed, p.colony   the same in a piece of furniture
//   st.book.emptied       { id of a place: the day on which whoever lived there was taken }
import {
  BoxGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
} from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { Exchange } from 'base/exchange.js';
import { Leaf } from 'base/leaf.js';
import { CARRIES, CASE, CREATURES, caught, colony, fares, grow, isSnake, kindOf, list, name, refuses, says, worth } from 'base/cabinet.js'; // prettier-ignore
import { HOOP, LEAN, POLE, net, pen, pin, walk } from 'base/showcase.js';
import { YEAR } from 'base/world.js';
import { hash, lerp, smooth } from 'base/random.js';
import { built } from './indoors.js';

const { sin, cos, hypot, min, max, floor, round, atan2, asin, PI } = Math,
  NET = 2.1, // metres a net reaches
  HAND = 1.55,
  LANDS = 0.34, // seconds until it comes down
  SWING = 0.95,
  ALONE = 12, // days until somebody else lives where one was taken
  LOOKS = 7, // from here on one may want to creep
  ANTS = 90, // drawn in one box
  DIG = 2, // metres from an ant hill
  cap = s => s[0].toUpperCase() + s.slice(1),
  coins = n => `${n} ${n === 1 ? 'coin' : 'coins'}`,
  // how large a body is drawn beside how large it is for its kind
  DRAWN = { spider: 0.85, newt: 0.65, crayfish: 0.85, scorpion: 0.68, butterfly: 1.025 },
  NEAR = { spider: 1.6, newt: 1.3, snail: 1.3 }, // so much larger than life in the box, or nobody would see them in there
  MISSED = { butterfly: 'Over the hedge, and not even in a hurry.', dragonfly: 'It was there. Then it was somewhere else, looking at you.', lizard: 'You have a handful of warm stone.', frog: 'Plop.', toad: 'Plop, but slower.', moth: 'It goes round you once, and back to the light.' }; // prettier-ignore

export class Cabinet {
  constructor(g) {
    Object.assign(this, { g, swing: null, about: false, wait: 0, t: 0, shown: null, live: [], near: [] });
    const shut = () => g.shell.play();
    this.page = new Exchange({ onShut: shut, page: () => this.#inside() });
    this.leaf = new Leaf({ title: 'The ants', onShut: shut, lines: () => this.#ants() });
  }
  get caught() {
    return (this.g.st.caught ??= []);
  }
  get people() {
    return this.g.roads.trade.collectors;
  }

  // ------------------------------------------------------------------ where they live
  // For whoever puts them into the world (js/wilds.js, js/roosts.js): was the one that lived there taken, and nobody has come yet? And it has just been.
  empty(id) {
    const d = this.g.st.book.emptied?.[id];
    return d !== undefined && this.g.date() - d < ALONE;
  }
  emptied(id) {
    const l = (this.g.st.book.emptied ??= {}),
      day = floor(this.g.date());
    for (const k in l) if (day - l[k] >= ALONE) delete l[k];
    l[id] = day;
  }
  // What can be caught near a place: [{ of: who keeps it, b: its body, k: which of CREATURES, d }], nearest first.
  #about(x, z, r) {
    const { smalls, butterflies, roosts } = this.g,
      l = [];
    for (const of of [butterflies, smalls, roosts])
      for (const b of of?.within?.(x, z, r) ?? []) {
        const k = kindOf(b);
        if (k) l.push({ of, b, k, d: hypot(b.x - x, b.z - z) });
      }
    return l.sort((a, b) => a.d - b.d);
  }
  // That one, as it is written down once it is in the jar.
  #as({ b, k }) {
    const { g } = this,
      n = g.roads.trade.nearNode(g.st),
      far = n ? hypot(n.x - g.st.x, n.z - g.st.z) : Infinity,
      size = b.k?.broods ? b.size / b.k.size / DRAWN.butterfly : b.kind === 'moth' ? 0.88 + 0.24 * (b.seed ?? 0.5) : (b.size ?? 1) / (DRAWN[b.kind] ?? 1); // prettier-ignore
    return caught(k, {
      size,
      her: b.her,
      // what can be seen of a rare one is seen: a black adder, a blue crayfish; only which way a snail turns has to be looked for
      odd: b.k?.broods ? !!b.odd : k === 'adder' ? b.coat === 2 : k === 'crayfish' ? b.coat === 1 : undefined,
      u: b.seed ?? 1,
      day: g.date(),
      at: far < 1500 ? `near ${n.name}` : 'a long way from anybody',
    });
  }

  // ------------------------------------------------------------------ catching
  get #free() {
    const { g } = this;
    return !this.swing && !g.st.savage && !g.life.aboard && !g.horses.on && !g.crowd.hunted && !g.traps.carve.on && !g.angling.line; // prettier-ignore
  }
  hands(st) {
    const { g } = this,
      l = this.#asks(st);
    if (!this.#free) return l;
    const has = st.kit.net > 0;
    // without a net only whoever creeps means to take anything
    if (has || g.thieving.creeping) {
      const o = this.#about(st.x, st.z, has ? NET : HAND).find(o => Math.abs(o.b.y - st.y) < 2.1);
      if (o) l.push({ d: 0.5 + 0.35 * o.d, label: `Catch ${CREATURES[o.k].one.replace(/^an? /, 'the ')}`, act: () => this.catches(o) }); // prettier-ignore
    }
    const hill = this.wants && !st.kit.ants && g.under?.near(st.x, st.z, DIG, 'hill')[0];
    if (hill) l.push({ d: 1.2, label: 'Dig for the queen', act: () => this.#digs() });
    return l;
  }
  catches(o) {
    const { g } = this,
      { st } = g;
    if (this.caught.length >= CARRIES)
      return g.hint(`You have ${list(this.caught)}, and not one jar left.`, 5);
    this.swing = {
      o,
      t: 0,
      net: st.kit.net > 0,
      arm: st.sword,
      at: { x: o.b.x, y: o.b.y, z: o.b.z },
      done: false,
    };
    st.sword = 0;
    g.one.yaw = atan2(st.x - o.b.x, st.z - o.b.z);
    if (this.swing.net) g.sound.swish();
    else g.one.play('pick-up', {});
  }
  // It has come down. Whether anything is in it is only a matter of where the creature is now.
  #lands(s) {
    const { g } = this,
      { o, at } = s,
      { b } = o,
      there = o.of.within(b.x, b.z, 0.05).includes(b),
      off = hypot(b.x - at.x, b.y - at.y, b.z - at.z);
    if (!there || off > (s.net ? HOOP + 0.22 : 0.3)) return g.hint(MISSED[b.k?.broods ? 'butterfly' : b.kind] ?? 'Gone.', 3); // prettier-ignore
    const K = CREATURES[o.k],
      c = this.#as(o);
    if (K.bites && !s.net) {
      // it was told that it would be picked up, and did not agree
      g.one.feel?.({ part: 'arm', side: 1 }, 0, 0, 0.3);
      g.st.hp = max(min(g.st.hp, 0.15), g.st.hp - K.bites);
      return g.hint(isSnake(o.k) ? 'It bites, once, and is gone. Your hand gets heavy. A net would have been the thing.' : 'It stings. For a while there is nothing in the world but your thumb.', 7); // prettier-ignore
    }
    o.of.lift(b);
    this.caught.push(c);
    g.sound.thud?.(0.15);
    const first = !g.st.seen.caught;
    g.st.seen.caught = 1;
    g.hint(`${cap(name(c))}. ${says(c)}`, 5);
    if (first) setTimeout(() => g.hint(K.into === 'case' ? 'It wants a case, at home, among the furniture. Or somebody who has one.' : 'It wants a box, at home, among the furniture. Or somebody who has one.', 6), 5200); // prettier-ignore
  }
  #digs() {
    const { g } = this;
    if ((((g.date() % YEAR) + YEAR) % YEAR) / YEAR >= 0.75) return g.hint('Frozen hard. They are a metre down, all in one heap, waiting.', 5); // prettier-ignore
    g.one.play('pick-up', {});
    g.st.hp = max(min(g.st.hp, 0.2), g.st.hp - 0.03);
    g.st.kit.ants = 1;
    g.sound.thud?.(0.4);
    g.hint('Up to the elbow in it. It burns like nettles. But there she is, larger than the others, and you put her in a jar with forty of them and a handful of their hill.', 8); // prettier-ignore
  }
  // For what one has with one (game/having.js).
  loads() {
    return [...(this.caught.length ? [`in jars and folded leaves ${list(this.caught)}`] : []), ...(this.g.st.kit.ants ? ['a jar of ants, with their queen'] : [])]; // prettier-ignore
  }
  lines(act) {
    const l = this.caught;
    if (!l.length) return [];
    return [{ head: 'In jars and folded leaves' }, ...l.flatMap(c => [{ text: `${cap(name(c))}.`, small: says(c, this.g.date()) }, act('Let it go', () => this.gives(c))])]; // prettier-ignore
  }
  gives(c) {
    const i = this.caught.indexOf(c);
    if (i >= 0) this.caught.splice(i, 1);
  }
  // Those the healer can use.
  cures() {
    return this.caught.filter(c => CREATURES[c.k].cures);
  }

  // ------------------------------------------------------------------ at home
  // What the button says before one of the pieces, or null if it is none of these.
  word(p) {
    if (p.kind === 'case') return p.keeps?.length ? 'Look into the case' : 'Open the case';
    if (p.kind === 'box') return p.keeps?.length ? 'See to the box' : 'Open the box';
    if (p.kind === 'ants') return 'Look at the ants';
    return null;
  }
  opens(o, p) {
    this.on = { o, p };
    this.#days(p);
    this.g.shell.aside(p.kind === 'ants' ? this.leaf : this.page);
  }
  #days(p) {
    const day = this.g.date();
    if (p.colony) grow(p.colony, day);
    if (p.kind === 'box' && p.keeps?.length && fares(p, day) === 'gone') {
      p.left = list(p.keeps);
      p.keeps = [];
    }
  }
  // A day has gone by at one of their cabins (js/craft.js).
  dawn(o, day) {
    for (const p of o.has ?? []) if (p.colony || p.keeps) this.#days(p, day);
  }
  #changed() {
    this.g.ownroom.changed(this.on.o);
    this.shown = null;
  }
  #feeds(p) {
    const { bag } = this.g.st;
    if (bag.food < 1) return false;
    bag.food--;
    if (p.colony) p.colony.fed = this.g.date();
    else p.fed = this.g.date();
    this.#changed();
    return true;
  }
  #inside() {
    const { o, p } = this.on,
      { g } = this,
      day = g.date(),
      box = p.kind === 'box',
      l = (p.keeps ??= []),
      how = fares(p, day),
      say = p.left
        ? `There is a gap between two of the sticks, no wider than a thumb. It was wide enough for ${p.left}.`
        : box && l.length
          ? { well: 'They look at you as if it were you who was in there.', hungry: 'They are all at the front, and very still. They are hungry.', asleep: 'Under the bark, all of them, cold, and fast asleep. They want nothing until spring.' }[how] // prettier-ignore
          : !box && l.length === CASE
            ? 'There is not one pin left. You stand before it longer than you meant to.'
            : undefined,
      item = (c, i, words, from, to) => ({ id: `${i}${c.k}`, icon: 'pack', name: cap(name(c)), small: says(c, day), why: words === 'Put in' && refuses(p.kind, p, c), acts: [[words, () => { from.splice(from.indexOf(c), 1); to.push(c); if (box) p.fed ??= day; this.#changed(); }]] }); // prettier-ignore
    delete p.left;
    const mine = this.caught,
      foot = [];
    if (box && l.length && how !== 'asleep')
      foot.push(g.st.bag.food >= 1 ? { act: ['Feed them, 1 food', this.page.again(() => { this.#feeds(p); p.fed = day; this.page.say('It takes a moment. Then it is gone, and nobody in there has moved.'); })] } : { text: 'You have nothing with you to feed them with.' }); // prettier-ignore
    return {
      title: box ? 'The box' : 'The case',
      say,
      halves: [
        { head: box ? 'In the box' : 'In the case', empty: box ? 'Earth, a dish and a stone.' : 'Linen, and a row of pins.', items: l.map((c, i) => item(c, i, 'Take out', l, mine)) }, // prettier-ignore
        {
          head: 'With you',
          empty: 'You have nothing in your jars.',
          items: mine.map((c, i) => item(c, i, 'Put in', mine, l)),
        },
      ],
      foot,
    };
  }
  #ants() {
    const { p } = this.on,
      { g } = this,
      { st } = g,
      c = p.colony,
      winter = (((g.date() % YEAR) + YEAR) % YEAR) / YEAR >= 0.75,
      again = f => this.leaf.again(f);
    if (!c) {
      if (!st.kit.ants) return [{ text: 'Two panes, and a finger of earth between them. Nobody lives there.', small: 'In the wood, on the sunny side of a fir, a pine or an oak, there are hills of needles. In each of them is a queen.' }]; // prettier-ignore
      return [
        { text: 'The ones in the jar have all gone to the side where the box is.' },
        { act: ['Tip them in', again(() => { delete st.kit.ants; p.colony = colony(g.date()); this.#changed(); })] }, // prettier-ignore
      ];
    }
    grow(c, g.date());
    const n = c.folk < 30 ? 'The queen, and a handful who have stayed with her.' : c.folk < 80 ? 'A few dozen. One could nearly learn their names.' : c.folk < 250 ? 'A hundred or two, and all of them on the way somewhere.' : c.folk < 600 ? 'Hundreds. If you stand still you can hear them.' : 'So many that the earth seems to move. It is a town, and it has no king that anybody asks.', // prettier-ignore
      d = c.dug < 0.08 ? 'They have begun to dig, straight down.' : c.dug < 0.4 ? 'There is a shaft, and ways going off it, and here and there a room.' : c.dug < 0.95 ? 'Ways over ways, and rooms between them: one for the young, one for what they eat, one for the dead.' : 'They have dug through all of it. Now they only tidy.', // prettier-ignore
      hungry = fares({ keeps: [1], fed: c.fed }, g.date()) !== 'well',
      l = [{ text: n, small: d }];
    if (winter)
      l.push({ text: 'In one heap, at the bottom, hardly moving. They want nothing until spring.' });
    else if (hungry) l.push({ text: 'They run up and down the glass. They are hungry.' });
    if (!winter) l.push(st.bag.food >= 1 ? { act: ['Put some crumbs in, 1 food', again(() => this.#feeds(p))] } : { text: 'You have nothing with you to feed them with.' }); // prettier-ignore
    l.push({ act: ['Take them back to the wood', again(() => { delete p.colony; this.#changed(); })], quiet: true }); // prettier-ignore
    return l;
  }

  // ------------------------------------------------------------------ whoever else collects
  // They live where they live, and can be asked by anybody who comes upon them there.
  #asks(st) {
    const { g, people } = this;
    if (!people || g.crowd.hunted || g.flight.on || st.savage || this.swing) return [];
    const n = g.roads.trade.nearNode(st);
    if (!n || hypot(n.x - st.x, n.z - st.z) > (n.r ?? 0) + 260) return [];
    const mine = people.at(n.id);
    if (!mine.length) return [];
    for (const q of g.crowd.list) {
      const d = hypot(q.x - st.x, q.z - st.z);
      if (q.dead || d > 2.5 || !q.p?.name) continue;
      const one = mine.find(([, c]) => c.name === q.p.name);
      if (one) return [{ d: d + 0.35, label: this.caught.length ? `Show ${q.p.name} what you have caught` : `Ask ${q.p.name} about the cases on the wall`, act: () => this.#talks(one[0]) }]; // prettier-ignore
    }
    return [];
  }
  #talks(id) {
    const { g, people } = this,
      { st } = g;
    g.errands.talk(() => {
      const c = people.s[id],
        has = Object.values(c.has),
        rare = has.find(o => o.odd),
        best = rare ?? has.sort((a, b) => worth(b) - worth(a))[0],
        text = [
          c.after
            ? `“They were ${c.after}’s. I only meant to dust them.” There are ${has.length} kinds in the cases on the wall now.`
            : has.length > 3
              ? `There are cases all along one wall, ${has.length} kinds in them. ${c.name} sees you looking, and does not pretend to be busy.`
              : `“It is only a few. I have only begun.” ${c.name} holds the first one up to the light for you.`, // prettier-ignore
          `The one everybody is shown is ${name(best)}.`,
        ],
        replies = [];
      for (const o of this.caught) {
        const w = people.wants(id, o);
        if (!w) continue;
        const it = CREATURES[o.k].one.replace(/^an? /, 'the ');
        if (w.coin > 0) replies.push([`Sell ${it}, ${coins(w.coin)}`, () => this.#sells(id, o, w.coin)]);
        const t = people.spares(id).find(s => s.k !== o.k && !this.#has(s.k));
        if (t) replies.push([`Swap ${it} for ${CREATURES[t.k].one}`, () => {
          const got = people.trades(id, t.k, o);
          if (!got) return '“No. I have thought about it again.”';
          this.gives(o);
          this.caught.push(got);
          return `“I had two of them.” You both look into each other’s jar at the same time. ${says(got, g.date())}`;
        }]); // prettier-ignore
        replies.push([`Give ${it} away`, () => this.#sells(id, o, 0)]);
      }
      if (this.caught.length && !replies.length) text.push('“Very nice,” about all of it. Better ones hang on the wall, and you can both see that.'); // prettier-ignore
      const no = people.lacks(id)[0];
      if (no) replies.push(['“Which one is missing?”', () => `“${cap(CREATURES[no].one)}.” It comes without a moment’s thought. “${CREATURES[no].where} So they say. ${st.kit.net ? 'You have a net, I see.' : 'You would want a net. A hoop, a stick, an old shirt.'}”`]); // prettier-ignore
      return { name: c.name, text, replies };
    });
  }
  #sells(id, o, coin) {
    const { people, g } = this,
      w = people.wants(id, o),
      got = people.takes(id, o, coin);
    if (got === null) return '“No. I have thought about it again.”';
    this.gives(o);
    g.st.bag.coin += got;
    if (o.odd) return `For a while there is no answer. Then: “Do you know what this is? Do you know how long I have looked for ${CREATURES[o.k].one} like that?” ${got ? 'The coin is counted out without a word about the price.' : 'You are shaken by the hand, for a long time.'}`; // prettier-ignore
    if (!got) return '“For nothing? But nobody gives one away.” It is already being carried to the window.';
    return w.why === 'none' ? '“That was the gap in the second row.” The coin is on the table before you have put the jar down.' : '“I have one. But look at it, and look at yours.” And there is the coin.'; // prettier-ignore
  }
  // Whether they have one of a kind, with them or at home.
  #has(k) {
    return this.caught.some(c => c.k === k) || Object.values(this.g.ledger.s.made).some(o => o.owner === 'you' && o.has?.some(p => p.keeps?.some(c => c.k === k))); // prettier-ignore
  }

  // ------------------------------------------------------------------ every frame
  update(dt, { playing }) {
    const { g } = this,
      { st } = g;
    this.t += dt;
    if ((this.wait -= dt) < 0) {
      this.wait = 0.4;
      this.about = playing && this.#free && !g.ownroom.here && !!this.#about(st.x, st.z, LOOKS).length;
      // is there a box of theirs that waits for a queen?
      this.wants = Object.values(g.ledger.s.made).some(o => o.owner === 'you' && o.has?.some(p => p.kind === 'ants' && !p.colony)); // prettier-ignore
      this.#shows(playing ? g.ownroom.here : null);
    }
    if (this.swing) this.#swings(dt, playing);
    for (const f of this.live) f(dt);
  }
  #swings(dt, playing) {
    const { g, swing: s } = this,
      { one, st } = g,
      t = (s.t += dt);
    if (!s.done && t >= LANDS) {
      s.done = true;
      this.#lands(s);
    }
    if (t >= SWING || !playing) {
      this.swing = null;
      one.reach = null;
      if (this.mesh) this.mesh.visible = false;
      if (s.arm && !st.sword && st.arms.includes(s.arm)) st.sword = s.arm;
      return;
    }
    const J = one.J;
    if (!J?.head || !s.net) return;
    const S = sin(one.yaw),
      C = cos(one.yaw),
      put = (x, y, f) => [J.head[0] + x * C - f * S, J.head[1] + y, J.head[2] - x * S - f * C],
      k = smooth(0.1, LANDS, t), // over the shoulder, and down
      w = smooth(0, 0.1, t) * (1 - smooth(SWING - 0.25, SWING, t)),
      hand = [0, 1, 2].map(i => lerp(put(0.3, 0.05, 0.1)[i], put(0.12, -0.5, 0.5)[i], k));
    this.arms ??= [0, 1].map(() => ({ at: [0, 0, 0], w: 0 }));
    Object.assign(this.arms[1], { at: hand, w });
    one.reach = this.arms;
    if (!this.mesh) {
      const b = new Mason(0.3);
      net(b);
      this.hold = { x: 0, y: 0, z: 0 };
      this.mesh = new Mesh(b.geometry(), g.edge.homes.mat);
      Object.assign(this.mesh, { frustumCulled: false, renderOrder: 1 });
      this.mesh.rotation.order = 'YXZ';
      g.stage.put(this.mesh, this.hold);
    }
    const [, , wrist, tip] = J.arms[1],
      h = [0, 1, 2].map(i => lerp(wrist[i], tip[i], 0.7)),
      d = [s.at.x - h[0], s.at.y + 0.03 - h[1], s.at.z - h[2]],
      far = hypot(...d) || 1,
      down = asin(max(-1, min(1, d[1] / far)));
    // the hand slides along the stick, so that the hoop comes down on the spot
    const slide = max(0, POLE - far) * k;
    Object.assign(this.hold, { x: h[0] - (d[0] / far) * slide, y: h[1] - (d[1] / far) * slide, z: h[2] - (d[2] / far) * slide }); // prettier-ignore
    this.mesh.rotation.set(lerp(1.5, down, k), atan2(-d[0], -d[2]), 0);
    this.mesh.visible = w > 0.5;
  }
  // What lives in the furniture, for as long as they are in the room with it.
  #shows(o) {
    const l = o?.has?.filter(p => p !== this.g.ownroom.carry?.from && (p.keeps?.length || p.colony)) ?? [],
      sig = o ? [o.id, ...l.map(p => [p.x, p.z, p.yaw, p.keeps?.length, +!!p.colony])].join() : null;
    if (sig === this.shown && (o || !this.live.length)) return;
    this.#hides();
    this.shown = sig;
    if (!l.length) return;
    const { d } = built(this.g, o, { seed: 0.5, means: 0.3, heads: 0 });
    for (const p of l) {
      // from the frame of the piece into the world
      const yaw = o.yaw + p.yaw,
        x = o.x + p.x * cos(o.yaw) + p.z * sin(o.yaw),
        z = o.z - p.x * sin(o.yaw) + p.z * cos(o.yaw),
        to = (u, v, t) => [x + u * cos(yaw) + t * sin(yaw), d.y + v, z - u * sin(yaw) + t * cos(yaw)];
      if (p.kind === 'case') this.#pinned(p, to, yaw);
      if (p.kind === 'box') this.#penned(p, to, yaw);
      if (p.colony) this.#dwellers(p, { x, y: d.y, z }, yaw);
    }
  }
  #hides() {
    const { smalls, butterflies, stage } = this.g;
    for (const b of this.puts ?? []) smalls.take(b);
    if (butterflies) butterflies.pins = [];
    for (const m of this.swarm ?? []) {
      stage.take(m.put);
      m.mesh.geometry.dispose();
      m.mesh.material.dispose();
      m.mesh.dispose();
    }
    Object.assign(this, { puts: [], swarm: [], live: [], shown: null });
  }
  #body(c, [x, y, z], yaw, o) {
    const K = CREATURES[c.k],
      coat = c.odd && K.body === 'adder' ? 2 : c.odd && K.body === 'crayfish' ? 1 : K.coat,
      b = this.g.smalls.put(K.body, x, y, z, yaw, { size: (c.mm / K.mm) * (DRAWN[K.body] ?? 1), coat, pitch: 0, low: 0, seed: 0.5, ...o }); // prettier-ignore
    this.puts.push(b);
    return b;
  }
  #pinned(p, to, yaw) {
    p.keeps.forEach((c, i) => {
      const K = CREATURES[c.k],
        [x, y, z] = to(...pin(i));
      if (K.body === 'butterfly')
        this.g.butterflies.pins.push({ kind: c.k, her: c.her, odd: c.odd, x, y, z, way: yaw, up: LEAN, sits: 3, luck: i, size: 1.18 * (c.mm / K.mm) * { orangetip: 0.026, brimstone: 0.031, speckled: 0.024, fritillary: 0.034, blue: 0.02, peacock: 0.032 }[c.k] }); // prettier-ignore
      else
        this.#body(c, [x, y, z], yaw + PI, {
          pitch: LEAN,
          size: (K.body === 'dragonfly' ? 1.15 : 1.5) * (c.mm / K.mm),
          fly: true,
          flap: 0,
        });
    });
  }
  // They walk about, and sit, and walk about: each at its own pace, and never through the wood.
  #penned(p, to, yaw) {
    const winter = fares(p, this.g.date()) === 'asleep';
    p.keeps.forEach((c, i) => {
      const long = isSnake(c.k),
        pace = { snail: 0.004, spider: 0.05, lizard: 0.25, frog: 0.3, toad: 0.05 }[c.k] ?? 0.05,
        room = { x: long ? 0.1 : pen.x, z: long ? 0.06 : 0.09 }, // before the dish, the wood and the heap of earth, not in them
        spot = n => [room.x * (2 * hash(i + 7 * n, round(p.k * 999), 2101) - 1), room.z * (2 * hash(round(p.k * 999), i + 7 * n, 2102) - 1) - 0.06], // prettier-ignore
        s = { n: 0, at: spot(0), to: spot(1), rest: 1 + 3 * i, yaw: long ? PI / 2 : 6.28 * hash(i, 3, 2103) },
        b = this.#body(c, to(s.at[0], pen.y, s.at[1]), yaw + s.yaw, {});
      b.size *= NEAR[b.kind] ?? 1;
      if (winter) return void (b.low = 1);
      this.live.push(dt => {
        if ((s.rest -= dt) > 0) return void (b.v = 0);
        const [u, v] = [s.to[0] - s.at[0], s.to[1] - s.at[1]],
          far = hypot(u, v);
        if (far < 0.01) {
          s.to = spot(++s.n + 1);
          s.rest = 2 + 9 * hash(s.n, i, 2104);
          return;
        }
        // (a body looks along its -z)
        const turn = long ? 0 : atan2(sin(atan2(-u, -v) - s.yaw), cos(atan2(-u, -v) - s.yaw)),
          go = Math.abs(turn) < 0.4 ? min(far, pace * dt) : 0;
        s.yaw += turn * min(1, dt * 5);
        s.at = [s.at[0] + (u / far) * go, s.at[1] + (v / far) * go];
        const hop = (b.kind === 'frog' || b.kind === 'toad') && go ? 0.03 * Math.abs(sin(this.t * 7)) : 0;
        [b.x, b.y, b.z] = to(s.at[0], pen.y + hop, s.at[1]);
        b.yaw = yaw + s.yaw + (long ? 0.06 * sin(this.t * 1.3) : 0);
        b.v = go ? pace : 0;
        b.step += dt * 9 * +!!go;
      });
    });
  }
  #dwellers(p, at, yaw) {
    const n = min(ANTS, max(6, round(p.colony.folk / 8))),
      mesh = new InstancedMesh(
        new BoxGeometry(0.011, 0.0036, 0.003),
        new MeshBasicMaterial({ color: 0x5c3822 }),
        n,
      ),
      m = new Matrix4(),
      winter = (((this.g.date() % YEAR) + YEAR) % YEAR) / YEAR >= 0.75;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.rotation.y = yaw;
    this.swarm.push({ mesh, put: this.g.stage.put(mesh, at, false) });
    const move = () => {
      for (let i = 0; i < n; i++) {
        const [x, y, z, turn] = walk(p, i, winter ? 0 : this.t);
        mesh.setMatrixAt(i, m.makeRotationZ(turn).setPosition(x, y, z));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.material.color.set(0x5c3822).multiplyScalar(0.25 + 0.75 * max(0, min(1, this.g.sky.sun.y * 3)));
    };
    move();
    this.live.push(move);
  }
  // Another game, or a jump to somewhere else.
  clear() {
    if (this.swing) this.g.one.reach = null;
    this.swing = null;
    if (this.mesh) this.mesh.visible = false;
    this.#hides();
  }
}

// A city that people from the wood have taken (base/conquest.js), as one walks through it. Who of its guards and of its court is one of theirs, what those have on, the posts they have
// put up before the seat, the fire on the market on the nights on which they used to meet between the trees, and what everybody says about it when none of them is near.
// Nothing is decided here: it all follows from s.sides[side].yoke, which is plain data, and it is gone on the day that is gone.
import { hash } from 'base/random.js';
import { Mason } from 'base/blocks.js';
import { GEAR, WEAR, WILD, guise } from 'base/crowd.js';
import { attired, clad, token } from 'base/camps.js';
import { drum } from 'base/homestead.js';
import { firestones, stick } from 'base/goods.js';
import { WOOD, BURNT } from 'base/stuff.js';
import { MINDS } from 'base/learning.js';

const { sin, cos, floor, PI, hypot, atan2 } = Math,
  DUSK = 0.7,
  LATE = 0.86,
  num = s => +String(s).replace(/\D/g, '') || 0,
  // what hangs on their posts, for whoever holds to an animal
  HEAD = { wolf: 'a wolf', bear: 'a bear', stag: 'a stag', raven: 'a raven' },
  ROUND = {
    stamp: ['angry', 'dance-simple'],
    spar: ['clapping', 'angry', 'cheer-two-arms'],
    kneel: ['kneel'],
    still: ['sit-ground-idle', 'pray'],
    walk: ['idle-listening'],
  },
  DANCE = ['dance-simple', 'dance-charleston', 'dance-simple', 'cheer-two-arms'];

export class Yoke {
  constructor(city) {
    this.city = city;
    this.worn = new Map();
  }
  get now() {
    return this.city.books?.yoke ?? null;
  }
  get court() {
    return this.city.trade?.court(this.city.side);
  }
  // Whether this one of the city's thousand came out of the wood: so many of the guards as are really theirs, and whoever of the court did.
  theirs(m) {
    const Y = this.now;
    if (!Y) return false;
    if (m.role === 'ruler') return !Y.puppet;
    if (m.role === 'commander') return !!this.court.holder('guard')?.wild;
    if (m.role === 'by the ruler') return true; // whoever stands that close is their own
    const p = m.role && this.city.hall.has(m.role);
    if (p) return !!p.wild;
    return m.job === 'guard' && hash(m.i, 1, 2203) < Y.men / (this.city.books.men + 1);
  }
  // What they have on: what they had on in the wood, and over it what was lying about in the armoury. null for everybody else.
  looks(m) {
    const Y = this.now;
    if (!Y || !this.theirs(m)) return null;
    const k = `${Y.band}:${Y.since}:${floor(Y.soft * 4)}`;
    let o = this.worn.get(m.i);
    if (o?.k === k) return o.d;
    const id = m.p.id + 7919 * num(Y.band),
      first = m.role === 'ruler' || m.role === 'regent',
      { wear, ...body } = guise(id, { sign: Y.sign, skins: Y.skins, first }),
      { wear: how, badge } = Y.look ?? {},
      has = clad('stakes', id, { first, grim: Y.ate > 0 }),
      d = attired({ ...has, ...body, worn: wear | (has.worn ?? 0) }, { wear: how === 'plain' ? null : how, band: num(Y.band), badge }, id, { first }), // prettier-ignore
      ink = WILD[Y.ink];
    if (ink && d.hood !== 0 && hash(id, 2, 2203) < Y.paint) d.hood = ink;
    delete d.tall; // they are as tall as they are
    delete d.gait;
    // a winter in the armoury: whoever likes iron has found some
    if (m.job === 'guard' && !first && hash(id, 3, 2203) < 0.3 + 0.5 * Y.soft) d.worn = (d.worn & ~(WEAR.hide | WEAR.wolf | WEAR.antlers | WEAR.skull | WEAR.feathers)) | WEAR.plates; // prettier-ignore
    if (d.gear === GEAR.none || d.gear === undefined || first) delete d.gear;
    this.worn.set(m.i, (o = { k, d }));
    return d;
  }
  // The middle of the market, in the city's own frame.
  get fire() {
    return this.city.squares?.[0];
  }
  gathers(day = this.city.now) {
    // not while a great funeral has the market
    return !!this.now && !this.city.funerals?.R && !!this.city.trade.conquest.gathers(this.city.side, day);
  }
  // Where somebody is on such a night: theirs go round the fire, and some of the others stand behind them, because it was said that they should.
  spot(m, k, part, from, at) {
    if (!this.now || part < DUSK || part > LATE || m.role || m.job === 'child' || !this.gathers(from))
      return null;
    const mine = m.job === 'guard',
      F = this.fire;
    if (mine ? m.i < 64 || !this.theirs(m) : hash(m.i, 4, 2203) > 0.045) return null;
    const h = n => hash(m.i, k, 2204 + n),
      a = h(1) * 2 * PI,
      r = mine ? 3.4 + 1.3 * h(2) : 7.2 + 1.6 * h(2),
      l = mine ? (ROUND[this.now.rite] ?? DANCE) : ['idle-listening', 'idle-foldarms', 'idle-subtle'],
      x = F.x + sin(a) * r,
      z = F.z + cos(a) * r;
    if (this.city.quarter?.over(x, z)) return null;
    return at(x, z, l[floor(h(3) * l.length)], { yaw: a, gear: GEAR.none });
  }
  // For the roads, which keep every fire there is (wayfarers.js).
  fires(l, day) {
    const part = ((day % 1) + 1) % 1;
    if (part < DUSK - 0.02 || part > LATE + 0.04 || !this.city.built || !this.gathers(day)) return;
    const { x, z } = this.fire,
      { at, site } = this.city;
    l.push({ x: at.x + x, y: at.y + site.floor(x, z) + 0.1, z: at.z + z, wide: 1.9, hot: 1.3 });
  }
  // What they have put up: posts before the seat, with what they hold to on them; and a black place on the market.
  update() {
    const { city, now: Y } = this,
      key = Y && city.built ? `${Y.band}:${Y.since}` : null;
    if (key === (this.key ?? null)) return;
    for (const id of this.put ?? []) city.homes.drop(id);
    this.put = [];
    this.worn.clear();
    this.key = key;
    if (!key) return;
    const S = city.site.place('seat'),
      thing = HEAD[Y.sign] ?? Y.laws.concat(Y.waits).find(l => l.of)?.of ?? 'a wolf',
      up = (id, x, z, yaw, make) => {
        const b = new Mason(0.41),
          name = `yoke ${city.name} ${id}`;
        make(b);
        city.homes.thing(
          name,
          { x: city.at.x + x, y: city.at.y + city.site.floor(x, z), z: city.at.z + z, yaw },
          b,
          {},
        );
        this.put.push(name);
      };
    for (const [i, u] of [-0.44, -0.2, 0.2, 0.44].entries()) {
      const [x, z] = city.site.from(S, u * S.wide, S.deep / 2 + 2.6),
        tall = 3.3 + 0.9 * hash(i, 5, 2203);
      up('post ' + i, x, z, S.yaw, b => {
        const lean = 0.16 * (hash(i, 6, 2203) - 0.5),
          w = { mat: WOOD, solid: false };
        drum(b, [0, -0.5, 0], [lean, tall, 0], 0.1, w, 7);
        stick(b, [lean - 0.55, tall - 0.5, 0], [lean + 0.55, tall - 0.42, 0], 0.05, w);
        token(b, thing, [lean, tall + 0.12, 0.12], 0, i, 1.5);
        for (const s of [-1, 1])
          token(b, thing, [lean + s * 0.46, tall - 0.5, 0.05], s * 0.4, i * 2 + s, 0.9);
        // strips of what hung here before
        for (let j = 0; j < 3; j++) stick(b, [lean - 0.3 + 0.3 * j, tall - 0.5, 0.03], [lean - 0.34 + 0.32 * j, tall - 1.3 - 0.3 * hash(i, j, 2205), 0.06], 0.035, { mat: 10 + [3, 8, 12][j], glyph: -1, solid: false }); // prettier-ignore
      });
    }
    if (Y.night) {
      const { x, z } = this.fire;
      up('fire', x, z, 0, b => {
        firestones(b, 1.25, 13);
        for (let i = 0; i < 9; i++) b.block(0.7 * sin(i * 2.4), 0.02, 0.7 * cos(i * 2.4), 0.9, 0.11, 0.16, { mat: BURNT, yaw: i * 1.1, solid: false }); // prettier-ignore
      });
    }
  }
  // ---------------------------------------------------------------- what is said
  #one(l, m, n) {
    return l[floor(hash(m.i + floor(this.city.now), n, 2206) * l.length) % l.length];
  }
  // By somebody who is one of them, or by whoever wears the crown for them. null: whatever they would say otherwise.
  says(m, n) {
    const Y = this.now,
      c = this.court;
    if (!Y) return null;
    const C = c.who(Y.chief)?.name ?? 'The first of us',
      law = Y.laws[n % Math.max(1, Y.laws.length)];
    if (m.role === 'ruler' && Y.puppet) {
      const R = c.ruler,
        fond = (R?.raised?.years ?? 0) > 1;
      return this.#one([`I am the one who rules here. ${C} told me so this morning.`, fond ? `They are my people. I was cold before, and nobody had noticed.` : `Do not look behind me. ${C} does not like it when somebody looks behind me.`, 'I may sign with my own name. What is over the name, they write.'], m, n); // prettier-ignore
    }
    if (!this.theirs(m)) return null;
    if (m.role === 'ruler' || m.role === 'regent')
      return this.#one(['You stand. I sit. That is all there is to ruling, and they needed eight books for it.', law ? `With us ${law.says}. Now it is with everybody.` : 'We have only begun. First we eat.', Y.puppet ? `${c.ruler?.name ?? 'The little one'} decides everything. I only say what.` : 'It is a hard chair. I understand now why the old one was so bad-tempered.'], m, n); // prettier-ignore
    const know = Object.keys(Y.lore ?? {}).filter(k => Y.lore[k] > 0.5 && MINDS[k]);
    return this.#one([
      'There is a stone under every foot here. How do you hear anybody coming?',
      `I had a bed given to me. I sleep beside it.`,
      law ? `${law.says[0].toUpperCase()}${law.says.slice(1)}. It is not hard to remember.` : `${C} says we stay. So we stay.`,
      Y.soft > 0.4 ? 'My neighbour has shown me how one eats soup. I have shown my neighbour how one eats everything else.' : 'They all lock their doors. I have tried every one of them.',
      know.length ? `You think we know nothing. ${MINDS[know[n % know.length]].odd[Y.odd?.[know[n % know.length]] ?? 0]}` : 'You have a good coat. I only say it.',
    ], m, n); // prettier-ignore
  }
  // By everybody else, when none of them is standing beside it.
  lines(l, m) {
    const Y = this.now,
      S = this.city.books,
      c = this.court;
    if (!Y) {
      // and for a while afterwards
      const o = S?.yokes?.at(-1);
      if (o && this.city.now - o.to < 60 && o.how !== 'grew like them') {
        l.push(`They are gone. I have washed the step three times, and it still smells of wet dog.`, `My neighbour was one of those who danced with them. Nobody says so. Everybody knows it.`); // prettier-ignore
        if (o.left[0]) l.push(`We have kept one thing of theirs: ${o.left[0].says}. It was not all bad. Do not tell anybody that I said so.`); // prettier-ignore
      }
      const H = this.city.trade?.conquest.horde;
      if (H?.side === this.city.side && H.known) {
        l.push(`${H.name} have called, and they come, from everywhere. My cousin counted the fires and stopped.`, 'I have put a chest against the door. It is not a big chest.'); // prettier-ignore
        const p = H.heir && c.who(H.heir.id);
        if (p?.captive) l.push(`They have ${p.name}. Out riding, they say, with one servant. With one!`, `What do they want with ${p.name}? Coin, if we are lucky.`); // prettier-ignore
      }
      return;
    }
    const C = c.who(Y.chief)?.name ?? 'the one with the teeth',
      P = Y.puppet && c.who(Y.puppet)?.name,
      law = Y.laws[floor(hash(m.i, floor(this.city.now), 2207) * Y.laws.length)];
    l.push(`${C} has never worn shoes, and now we all have to bow to the feet.`, 'Do not laugh when they pass. Whoever laughed last week is not here this week.'); // prettier-ignore
    if (P) l.push(`${P} has the crown. Watch the eyes, when ${P} speaks: they go to ${C} first, and then back to us.`, `It is ${P} who signs, and ${C} who breathes on the ink.`); // prettier-ignore
    if (law) l.push(`Everybody has to live as they do now: ${law.says}. I have done it every day, and I still do not know what for.`); // prettier-ignore
    if (Y.laws.length > 2) l.push(`That is ${Y.laws.length} new laws. I keep them in my head, because whoever can write is asked up there, and stays.`); // prettier-ignore
    if (this.gathers()) l.push('There is a fire on the market tonight. One goes. It is better if one goes.');
    if (Y.soft > 0.5) l.push(`One of them has married the baker. They have a child. It has shoes.`);
    if (Y.dread < 0.35)
      l.push(`There are not so many of them, if one counts. I have counted. I am not the only one.`);
  }
}

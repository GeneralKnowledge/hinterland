// The people before the gates of a city, where they can be seen and talked to. Who they are and what becomes of them is base/gatefolk.js, whether or not
// anybody is near; which huts and stalls there are is outside.js. Here each household gets one of the huts, and everybody a day that follows from the hour
// and from what they live off just now. loners.js draws them among its own.
import { stage } from 'base/daily.js';
import { GEAR } from 'base/crowd.js';
import { hash } from 'base/random.js';
import { stroll } from 'base/winding.js';
import { bearing, YEAR } from 'base/world.js';
import { Minds } from './minds.js';
import { CITIES } from './lands.js';

const { hypot, floor, atan2, cos, sin, abs, min, max } = Math,
  TAG = 931,
  SEEN = 150,
  WALK = 1.2,
  DAY = [0.02, 0.62], // light enough to be about
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7),
  one = (l, n) => l[((n % l.length) + l.length) % l.length],
  coin = n => `${n} coin${n === 1 ? '' : 's'}`;
// Where each kind of work is done: beside what, and what the hands do meanwhile.
const AT = {
  carry: { by: 'wagons', act: 'interact', gear: GEAR.pack },
  wash: { by: 'wash', act: 'fixing-kneeling' },
  sell: { by: 'stall', act: 'idle-talking', behind: true },
  cheat: { by: 'stall', act: 'idle-talking' },
  brew: { by: 'ale', act: 'stir', behind: true },
  beg: { by: 'rest', act: 'sit-ground-idle' },
  wood: { by: null, act: 'pick-up', gear: GEAR.pack },
  tan: { by: 'pits', act: 'stir' },
  hire: { by: 'rest', act: 'idle-foldarms' },
};
const SAY = {
  carry: ['A sack from a cart to a back, and from my back to whoever has a door. That is all of it.', 'The carters know who does not drop things. It took me a year to be one of those.'], // prettier-ignore
  wash: [
    'Whoever goes in wants to be clean. Whoever comes out needs it more.',
    'My hands have not been dry since I came here.',
  ],
  sell: ['The same as inside, and you do not pay the gate. Do not say it so loud, though.', 'Look at it properly. I would rather sell nothing than have you come back angry.'], // prettier-ignore
  cheat: ['This? It comes from very far away. You would not know the name.', 'It helps against nearly everything. I take it myself, every day, and look at me.'], // prettier-ignore
  brew: [
    'It is thin, and it is cheap, and nobody asks where you slept.',
    'They stop for one cup before the gate, because inside it costs twice that.',
  ],
  beg: [
    'I had a trade. You would not think so.',
    'You can walk past. Most do. I only ask that you do not step over me.',
  ],
  tan: [
    'You get used to it. My wife says that I have, and stands over there when she says it.',
    'Bark, water, and most of a year. If you take it out too early it is only a dead cow again.',
    'They wear my boots in there and hold their noses when they walk past. I sell to them all the same.',
  ],
  hire: [
    'You stand here before it is light. Somebody comes and points. That is how it is decided.',
    'It is the ones they know who go first. To be known you have to go first.',
    'At harvest they take everybody. In the snow they do not even come out to say no.',
  ],
  wood: ['Every week I have to walk further for it. There were trees where you are standing.', 'It is not stealing if it lay on the ground. Most of it lay on the ground.'], // prettier-ignore
};
const CAME = {
  'no land': f => `There were four of us at home, near ${f}, and land for one.`,
  hunger: f => `We ate the seed corn, in ${f}. After that you can only leave.`,
  debt: f => `I owed more in ${f} than I will earn. So I am here now, and they are there.`,
  kin: () => 'My sister was supposed to be here. She is not, and I stayed.',
  fire: f => `It took one night, in ${f}. I still smell it on this blanket.`,
  work: f => `They said in ${f} that there was work. There is. There are also a hundred of us.`,
  banished: f => `They do not want me back in ${f}. We need not talk about that.`,
  'driven off': f => `I had a hut before ${f}, until somebody up there wanted a better view.`,
};

export class GateLife {
  // edge: the Outskirts, for what stands outside a city; people: whose crowd they are drawn with
  constructor(g, edge, people, secs) {
    Object.assign(this, { g, edge, people, secs, folk: new Map(), plans: new Map() });
    const you = { gate: 0 };
    this.world = {
      tag: TAG,
      s: { people: {}, folks: { gate: { leader: null, regard: {} } }, parties: [], log: [], marks: [], places: {}, roads: {}, you, hour: 0 }, // prettier-ignore
      set: { folks: { gate: {} } },
      at: () => [],
      abroad: () => true,
      kin: () => 'human',
      age: p => -p.born,
      def: () => ({ name: 'people before the gates', wants: {}, arms: 0, dye: 0, sign: 3 }),
      leader: () => null,
      fighters: () => [],
      own: () => you.gate,
      you: () => you.gate,
      wrong: (f, by) => (you.gate = max(-1, you.gate + by)),
      strike: (p, hurt) => this.#struck(p, hurt),
      talk: ({ p }, n) => this.#say(p, n),
    };
    this.minds = new Minds(people, this.world, p => p.of ?? null, () => this.trade?.lives); // prettier-ignore
  }
  get trade() {
    return this.g.roads?.trade;
  }
  // The body of somebody, and who they are.
  #body(G, h, q) {
    const of = G.mind(q);
    let p = this.folk.get(of);
    if (!p) {
      const c = CITIES.findIndex(c => c.id === G.id);
      p = { id: c * 40000 + q.id, of, name: q.name, folk: 'gate', home: null, health: 1, bold: 0.5 * this.trade.lives.temper(of).bold, sex: q.sex, hues: q.hues, grudge: {}, parents: [], house: c * 40000 + h.id, dye: one([0, 6, 9, 10, 11, 12, 14], num(of)), rank: 0.1 }; // prettier-ignore
      this.folk.set(of, p);
    }
    p.born = -G.age(q);
    p.job = p.trade =
      { carry: 'porter', sell: 'hawker', cheat: 'hawker', tan: 'tanner' }[h.does] ?? 'labourer';
    p.at = { G, h, q };
    return p;
  }

  // ---------------------------------------------------------------- where they are
  // Every household has one of the huts, and keeps it as long as it stands.
  #huts(G, t) {
    const huts = t.things.filter(o => o.kind === 'hut' || o.kind === 'shelter'),
      had = new Set();
    for (const h of G.homes) {
      if (h.hut >= huts.length || had.has(h.hut)) delete h.hut;
      if (h.hut !== undefined) had.add(h.hut);
    }
    for (const h of G.homes)
      if (h.hut === undefined) {
        const i = huts.findIndex((_, i) => !had.has(i));
        if (i < 0) continue;
        h.hut = i;
        had.add(i);
      }
    return huts;
  }
  // A day as a list of places: { t: when they set off for it, x, z, yaw, act, gear, in }
  #plan(G, h, q, t, huts, date) {
    const me = num(G.mind(q)),
      key = `${date} ${h.does} ${h.hut} ${t.things.length} ${h.took}`,
      had = this.plans.get(me);
    if (had?.key === key) return had.l;
    const r = k => hash(me, k + 20 * (date % 89), 2431),
      { x: X, z: Z } = t.c,
      spot = (o, u, v, face) => {
        const c = cos(o.yaw),
          s = sin(o.yaw);
        return {
          x: X + o.x + u * c + v * s,
          z: Z + o.z - u * s + v * c,
          yaw: face ? o.yaw : o.yaw + Math.PI,
        }; // out of the front is -z
      },
      hut = huts[h.hut],
      door = spot(hut, 0.5 * (r(1) - 0.5), -hut.deep / 2 - 0.7, true),
      near = (kind, n = 0) => t.things.filter(o => o.kind === kind).sort((a, b) => hypot(a.x - hut.x, a.z - hut.z) - hypot(b.x - hut.x, b.z - hut.z))[n], // prettier-ignore
      l = [{ t: -1, p: [door.x, door.z], in: true }],
      go = (t, { x, z, yaw }, act, o) => l.push({ t, p: [x, z], yaw, act, ...o }),
      child = G.age(q) < 14,
      w = AT[h.does] ?? AT.beg,
      up = DAY[0] + 0.05 * r(2),
      down = DAY[1] + 0.04 * r(3);
    // before anything else: a look at the sky, and whatever there is to eat
    go(up, door, r(4) < 0.5 ? 'idle-listening' : 'munch');
    if (child) {
      const fire = near('fire') ?? hut;
      for (let u = up + 0.05, i = 5; u < down; u += 0.07 + 0.05 * r(i), i++) {
        const o = i % 2 ? fire : (near('hut', 1 + (i % 4)) ?? hut);
        go(
          u,
          spot(o, (o.wide / 2 + 1.2) * (r(i + 8) < 0.5 ? 1 : -1), 3 * (r(i + 12) - 0.5)),
          i % 3 ? 'idle-subtle' : 'sit-ground-idle',
        );
      }
    } else if (h.does === 'wood') {
      // away from the city, by a different way each time, and back with as much as one can carry
      const a = atan2(hut.x, hut.z) + 1.1 * (r(5) - 0.5),
        out = (d, k) => ({ x: X + hut.x + sin(a + 0.3 * (r(k) - 0.5)) * d, z: Z + hut.z + cos(a + 0.3 * (r(k) - 0.5)) * d, yaw: 6.28 * r(k) }); // prettier-ignore
      for (const u of [up + 0.04, up + 0.3]) {
        go(u, out(60, 6), 'pick-up', { gear: GEAR.none });
        go(u + 0.07, out(85, 7), 'pick-up', { gear: GEAR.none });
        go(u + 0.15, door, 'split', { gear: GEAR.pack });
      }
    } else if (h.does === 'hire' && t.gates?.length) {
      // all of them at one gate, in a loose row to the side of the road, before it opens; and by sunrise it is decided
      const g = t.gates.reduce((a, b) => ((b.use ?? 0) > (a.use ?? 0) ? b : a)),
        d = hypot(g.x, g.z) || 1,
        [ox, oz] = [g.x / d, g.z / d],
        side = 4.6 + 1.3 * r(20),
        off = 9 + 8 * hash(h.id, q.id, 2432),
        wait = { x: X + g.x + ox * off - oz * side, z: Z + g.z + oz * off + ox * side, yaw: atan2(-oz, ox) + 0.5 * (r(21) - 0.5) }, // prettier-ignore
        inn = near('ale') ?? near('fire') ?? hut;
      go(0.002, wait, r(22) < 0.6 ? 'idle-foldarms' : 'idle-subtle', { gear: GEAR.none });
      if (h.took === date) {
        go(0.075 + 0.02 * r(23), { x: X + g.x - ox * 3, z: Z + g.z - oz * 3, yaw: 0 }, null, {
          in: true,
          gear: GEAR.tool,
        });
        go(0.52 + 0.05 * r(24), spot(inn, 1.6 * (r(25) - 0.5), -inn.deep / 2 - 1), 'munch');
      } else {
        // some stay until noon, because now and then somebody comes late
        go(0.1, { ...wait, x: wait.x - oz * 1.2, z: wait.z + ox * 1.2 }, 'sit-ground-idle');
        go(0.17 + 0.12 * r(23), door, 'idle-listening');
        go(0.34 + 0.05 * r(24), spot(inn, 2 * (r(25) - 0.5), -inn.deep / 2 - 1.2), 'idle-subtle');
      }
    } else {
      const all = t.things.filter(o => o.kind === w.by),
        o =
          near(w.by, h.does === 'sell' || h.does === 'cheat' ? h.id % min(4, max(1, all.length)) : 0) ??
          near('stall') ??
          hut,
        side = (r(6) - 0.5) * min(2.4, o.wide * 0.6),
        work = w.behind ? spot(o, side, o.deep / 2 + 0.35) : spot(o, side, -o.deep / 2 - 0.8, true);
      go(up + 0.04, work, w.act);
      if (h.does === 'carry') {
        // to the gate and back, all day long
        const g = t.gates?.length
          ? t.gates.reduce((a, b) => (hypot(b.x - o.x, b.z - o.z) < hypot(a.x - o.x, a.z - o.z) ? b : a))
          : hut;
        for (let u = up + 0.05 + 0.13 * r(15); u < down - 0.12; u += 0.14 + 0.05 * r(16)) {
          const d = hypot(g.x - o.x, g.z - o.z) || 1,
            k = max(0, 1 - (6 + 7 * r(17)) / d),
            w = 5 * (r(18) - 0.5); // not all on one spot
          go(u, { x: X + o.x + (g.x - o.x) * k + (w * (g.z - o.z)) / d, z: Z + o.z + (g.z - o.z) * k - (w * (g.x - o.x)) / d, yaw: atan2(o.x - g.x, o.z - g.z) }, 'idle-foldarms', { gear: GEAR.pack }); // prettier-ignore
          go(u + 0.08, work, AT.carry.act, { gear: GEAR.none });
        }
      } else if (r(9) < 0.7) {
        const noon = 0.3 + 0.08 * r(10);
        go(noon, door, 'munch');
        go(noon + 0.05, work, h.does === 'tan' ? 'fixing-kneeling' : w.act);
      }
    }
    // in the evening they sit round the nearest fire, unless they can't bear those who sit there
    const fire = near('fire');
    if (fire) {
      const a = 6.28 * hash(me, 3, 2431),
        x = X + fire.x + 1.7 * sin(a),
        z = Z + fire.z + 1.7 * cos(a);
      go(down, { x, z, yaw: a }, 'sit-ground-idle');
    }
    go(down + 0.08 + 0.06 * r(14), door, null, { in: true });
    this.plans.set(me, { key, l });
    return l;
  }
  // Round what stands in the way, not through it.
  #round(t, x, z) {
    for (const o of t.things) {
      if (o.kind === 'fire' || o.kind === 'wagons' || o.kind === 'patch' || o.kind === 'heap') continue;
      const u = x - t.c.x - o.x,
        v = z - t.c.z - o.z;
      if (abs(u) > 9 || abs(v) > 9) continue;
      const c = cos(o.yaw),
        s = sin(o.yaw),
        a = u * c - v * s,
        b = u * s + v * c,
        A = o.wide / 2 + 0.35 - abs(a),
        B = o.deep / 2 + 0.35 - abs(b);
      if (A <= 0 || B <= 0) continue;
      const p = A < B ? a + Math.sign(a || 1) * A : a,
        q = A < B ? b : b + Math.sign(b || 1) * B;
      return [t.c.x + o.x + p * c + q * s, t.c.z + o.z - p * s + q * c];
    }
    return [x, z];
  }
  #where(l, part, t, me) {
    const { k, s, w, u, there } = stage(l, part, this.secs, WALK);
    if (there) return s.in ? null : { x: s.p[0], z: s.p[1], yaw: s.yaw, act: s.act, gear: GEAR.none };
    const go = stroll(...w.p, ...s.p, u, me + k, 3),
      [x, z] = this.#round(t, go.x, go.z);
    return { x, z, yaw: atan2(-go.dx, -go.dz), gear: s.gear ?? GEAR.none };
  }
  show(add, day) {
    const { eye } = this.edge.stage,
      date = floor(day),
      part = day - date;
    for (const c of CITIES) {
      const G = this.trade?.gates?.[c.id],
        t = G?.homes.length && this.edge.outside.towns.get(c.id);
      // (an army lies there: they are all inside, and their huts are gone)
      if (!t || this.edge.outside.fled === c.id || hypot(c.x - eye.x, c.z - eye.z) > 900) continue;
      const huts = this.#huts(G, t);
      t.gates ??= this.edge.outside.gates(c);
      const l = [];
      for (const h of G.homes) {
        if (h.hut === undefined) continue;
        for (const q of h.folk) {
          if (G.age(q) < 4) continue;
          const at = this.#where(this.#plan(G, h, q, t, huts, date), part, t, num(G.mind(q))),
            d = at ? hypot(at.x - eye.x, at.z - eye.z) : 1e9;
          if (d < SEEN) l.push({ d, G, h, q, at });
        }
      }
      for (const { G, h, q, at } of l.sort((a, b) => a.d - b.d).slice(0, this.most ?? 24)) add(this.world, this.#body(G, h, q), { ...at, doing: h.does }); // prettier-ignore
    }
    if (this.plans.size > 400) this.plans.clear();
  }

  // The fires they sit round when it gets dark, as outskirts.js wants its lights.
  lit(day) {
    const part = day % 1,
      { eye } = this.edge.stage;
    if (part < 0.57 || part > 0.8) return [];
    return CITIES.flatMap(c => {
      const t = this.trade?.gates?.[c.id]?.homes.length && this.edge.outside.towns.get(c.id);
      if (!t) return [];
      return t.things
        .filter(o => o.kind === 'fire' && hypot(o.x + c.x - eye.x, o.z + c.z - eye.z) < 110)
        .map(o => ({ x: o.x + c.x, y: this.g.sample(o.x + c.x, o.z + c.z) + 0.3, z: o.z + c.z }));
    });
  }

  // ---------------------------------------------------------------- what they say, and what can be done
  #say(p, n) {
    return this.minds.talk(
      p,
      n,
      () => this.g.life?.says(p, n),
      () => this.#own(p, n),
    );
  }
  #own(p, n) {
    const { G, h, q } = p.at,
      { lives, node } = this.trade,
      l = [],
      own = lives.own(p.of),
      last = f => own.findLast(f),
      name = node[G.id].name,
      who = id => G.find(id)?.p.name;
    if (G.age(q) < 14)
      return one(['You are from inside. You have shoes.', 'We are not allowed near the wall. I have touched it, though.', `I was born in ${h.from ?? 'another place'}, but I do not remember it.`], n + q.id); // prettier-ignore
    if (h.thin > 2)
      l.push('We have not eaten today. I am not saying it so that you do something. I am only saying it.');
    const torn = last(m => m.thing === G.ruler && m.did !== 'followed' && m.loss);
    if (torn) l.push(`They came with hooks and pulled it down, on a day like any other. I have put it up again. ${torn.did === 'stood' ? 'I stood in the door, that time.' : 'Next time I will be quicker with the blankets.'}`); // prettier-ignore
    const helped = last(m => m.did === 'shared');
    if (helped)
      l.push(
        `${helped.facts?.name ?? 'Somebody'} gave us bread when there was none. I have not forgotten which door that was.`,
      );
    const cheated = last(m => m.what === 'cheated');
    if (cheated) l.push(`${who(cheated.by) ?? 'Somebody who has gone now'} sold me something that was mostly chalk. I know the face, and so does everybody I have told.`); // prettier-ignore
    const fouled = last(m => m.what === 'fouled' || m.did === 'fouled');
    if (fouled)
      l.push(
        fouled.by === p.of
          ? `They say that I spoil the water for them. ${who(fouled.to) ?? 'Somebody'} has said it to my face. Where else should it go?`
          : `${who(fouled.by) ?? 'The tanner'} lets the pits run out above where I wash. I have had to do a whole basket again.`,
      );
    if (h.does === 'hire') {
      const day = floor(this.trade.day);
      if (h.took === day)
        l.push('They took me this morning. I have not felt my back since noon, but they took me.');
      else if (h.waits > 3)
        l.push(
          `${h.waits} mornings now, and nobody has pointed at me. I stand in the front and I stand in the back. It makes no difference.`,
        );
      if (h.known > 0.6)
        l.push('The foreman at the granary knows my name. That is worth more than a cousin.');
    }
    if (h.does === 'tan' && h.pits?.length) {
      const next = Math.ceil(72 - (this.trade.day - h.pits[0]));
      l.push(
        next > 1
          ? `${h.pits.length > 1 ? `${h.pits.length} pits are full.` : 'One pit is full.'} The first is leather in ${next} days, if nobody pulls anything down.`
          : 'We open a pit tomorrow. You may want to stand somewhere else.',
      );
    }
    if (h.caught && h.does === 'cheat')
      l.push('The guards and I have met. We do not have to meet again, do we?');
    else if (h.caught) l.push('I sold things once that I would not have bought. That is over.');
    // and then what they tell anybody, each beginning somewhere else
    const years = floor((this.trade.day - h.day) / YEAR),
      more = [...SAY[h.does ?? 'beg'], (CAME[h.why] ?? (f => `I came from ${f}. That is all there is to it.`))(h.from ?? name)]; // prettier-ignore
    if (years) more.push(years > 1 ? `${years} winters in this hut. Inside they still call us the ones who have just come.` : 'I have had one winter here. You learn which side of the hut to sleep on.'); // prettier-ignore
    if (h.coin > 40)
      more.push('A little more, and we can pay for a room inside. I have already chosen the window.');
    for (let i = 0; i < more.length; i++) l.push(one(more, i + num(p.of)));
    return l[n % l.length];
  }
  hands(st) {
    const out = [],
      { bag } = this.g.st;
    for (const o of this.people.list) {
      if (o.world !== this.world || o.dead || o.fray) continue;
      const d = hypot(o.x - st.x, o.z - st.z),
        { G, h, q } = o.p.at ?? {};
      if (!h || d > 2.2 || G.age(q) < 14 || !(bag.coin >= 2)) continue;
      if (h.does === 'beg' || h.thin > 2) out.push({ d: d + 0.3, label: `Give ${o.p.name} ${coin(2)}`, act: () => this.#gives(o.p, 2) }); // prettier-ignore
      else if (h.does === 'cheat') out.push({ d: d + 0.3, label: `Buy the cure for everything (${coin(2)})`, act: () => this.#buys(o.p, 2) }); // prettier-ignore
    }
    return out;
  }
  #gives(p, n) {
    const { h, q, G } = p.at;
    this.g.st.bag.coin -= n;
    h.coin += n;
    h.thin = max(0, h.thin - 3);
    this.trade.lives.happened({ who: G.grown(h).map(o => G.mind(o)), thing: 'you', living: 1, did: 'shared', good: 0.6, relief: 0.5, place: 'before the gates' }); // prettier-ignore
    this.g.hint(`${q.name} looks at it, and then at you, and puts it away quickly.`, 4);
  }
  #buys(p, n) {
    this.g.st.bag.coin -= n;
    p.at.h.coin += n;
    this.g.hint('It is chalk, and something green. You feel exactly as you did before.', 4);
  }
  #struck(p, hurt) {
    p.health -= hurt;
    const dead = p.health <= 0.05,
      { G, q } = p.at;
    this.world.wrong('gate', -0.25);
    bearing.of?.wicked(dead ? 0.2 : 0.05);
    this.minds.struck(p, hurt, dead, 'before the gates');
    if (!dead) return false;
    p.dead = this.g.date();
    G.dies(G.mind(q));
    return true;
  }
}

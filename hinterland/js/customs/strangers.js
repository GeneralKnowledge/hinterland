// Whoever has come along the road and stays for a day or a few (base/pedlars.js): the pedlar behind a blanket, the tinker among pots, the grinder at the stone,
// somebody on the painted wagon who has a cure for everything, somebody on a box who knows what the sky will do. The village goes to look. Who they are,
// where they go next and what comes of it is the simulation's; here is where they stand, who stands round them, what they say and what one can buy.
// Their things and how they hold them: base/onroad.js. On the road js/wayfarers.js draws them, with what wagon() and LOAD here say.
import { Mason } from 'base/blocks.js';
import { cartAt } from 'base/carts.js';
import { seatOn } from 'base/seat.js';
import { hash } from 'base/random.js';
import { wet } from 'base/climate.js';
import { told } from '../told.js';
import { water } from '../map.js';
import { showWagon, blanket, tinkering, grinding, foretelling, STAGE, BOX } from 'base/onroad.js';

const { sin, cos, atan2, hypot, floor, min, max, PI } = Math,
  any = (l, ...k) => l[floor(hash(...k, 2841) * l.length)],
  UP = 0.03, // out from wherever they slept
  LAID = 0.085, // everything is laid out
  PACKED = 0.625,
  IN = 0.66,
  // when somebody speaks to all of them at once
  SHOWS = { quack: [[0.2, 0.272], [0.372, 0.45], [0.525, 0.605]], prophet: [[0.285, 0.36], [0.53, 0.61]] }, // prettier-ignore
  LAY = { pedlar: blanket, tinker: tinkering, grinder: grinding, prophet: foretelling };
// what they have on their backs, or push, on the road; a use from onroad.js
export const LOAD = { pedlar: 'pack', tinker: 'pans', grinder: 'wheeled', prophet: 'strides' };
export const TRADE = {
  pedlar: 'hawker',
  tinker: 'maker',
  grinder: 'maker',
  quack: 'merchant',
  prophet: 'faithful',
};

const LOOKS = {
  quack: ['My mother’s knee has been bad since the flood. It cannot do any harm, can it?', 'He says that it helps against nearly everything. I have nearly everything.', 'Look at that beast up there. It must be from very far away.', 'I had some last time. I am still alive, so.', 'What does it taste of? If it tastes bad, it is good.', 'I am only here for the wagon.'],
  prophet: ['And if it is true? Then we would have known.', 'Somebody should say that to the priest. Not me.', 'My grandfather could do that with his elbow.', 'I had wanted to do the washing tomorrow. Now I do not know.', 'Ssh. It is about the sky again.'],
  pedlar: ['I need a needle. One. And I have been looking at it all for as long as you see me here.', 'We do not see blue like that here.', 'A looking glass! I look like my aunt.', 'What news? He always knows something.', 'That comb is horn. They told me the last one was horn, too.'],
  tinker: ['That pot was my mother’s. It has more patches than pot by now.', 'He says that he can do it. He also said that the last time.', 'Mind the sparks.', 'It only leaks when there is something in it.'],
  grinder: ['He comes twice a year, and the bread knife knows it.', 'I like the noise. Nobody else here does.', 'Do the scythe first, before my husband sees that I have brought the good knife.', 'Do not touch it now. Now it is a knife again.'],
  child: ['He gave me a drop to try. It burns!', 'Is it alive? It moved. It did move!', 'We are not to go near him, says my mother. This is not near.', 'I am going to have a wagon like that. A red one.', 'He has been everywhere. He has seen the sea twice.'],
}; // prettier-ignore

export class Strangers {
  constructor(g) {
    this.g = g;
    this.shares = true;
    this.known = new Map();
  }
  get book() {
    return this.g.roads?.trade?.pedlars;
  }
  // What the simulation calls a village: the land it lies in comes before its own name.
  node(h) {
    const all = (this.nodes ??= new Map());
    if (!all.has(h.id)) all.set(h.id, this.g.roads.trade.set.nodes.find(n => n.id === h.id || n.id.endsWith(':' + h.id))?.id); // prettier-ignore
    return all.get(h.id);
  }
  // ---- where
  // Room for a few people round somebody, on level dry ground, near where everybody comes by. Two of them at the most have a place.
  #pitches(v) {
    const { h } = v,
      sig = `${v.n} ${h.fields.length}`,
      was = this.known.get(h.id);
    if (was?.h === h && was.sig === sig) return was.l;
    const road = this.g.edge.road,
      free = (x, z, r) =>
        h.plots.every(m => hypot(m.x - x, m.z - z) > m.r + r) &&
        h.fields.every(f => {
          const c = f.c ?? 1,
            s = f.s ?? 0,
            X = x - f.x,
            Z = z - f.z;
          return Math.abs(X * c - Z * s) > f.w + r || Math.abs(X * s + Z * c) > f.d + r;
        }) &&
        (h.spots ?? []).every(s => hypot(s.x - x, s.z - z) > s.r + r) &&
        [h.well, h.store, h.pile].every(s => !s || hypot(s.x - x, s.z - z) > 1.4 + r),
      tried = [];
    for (const need of [3.6, 2.7, 2]) {
      for (let r = 5; r < 44; r += 2)
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * 6.283 + r,
            x = sin(a) * r,
            z = cos(a) * r,
            d = road(h.x + x, h.z + z);
          if (d < 4.2 || !free(x, z, need)) continue;
          // they look to the middle of the village, or to the road if it goes by outside
          const l = hypot(x, z) || 1,
            f = [-x / l, -z / l],
            fx = x + f[0] * 3.4,
            fz = z + f[1] * 3.4;
          if (!free(fx, fz, need * 0.6) || road(h.x + fx, h.z + fz) < 2.2) continue;
          const y = v.ground(h.x + x, h.z + z),
            steep = max(...[[2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2], [f[0] * 5, f[1] * 5]].map(([a, b]) => Math.abs(v.ground(h.x + x + a, h.z + z + b) - y))); // prettier-ignore
          if (steep > 0.75 || water(h.x + x, h.z + z) > y - 0.25) continue;
          tried.push({ x: h.x + x, z: h.z + z, y, yaw: atan2(f[0], f[1]), v: r * 0.05 + min(d, 25) * 0.05 + steep * 1.5 + 0.5 * v.luck(i, r, 2842) }); // prettier-ignore
        }
      if (tried.length > 5) break;
    }
    tried.sort((a, b) => a.v - b.v);
    const one = tried[0],
      two = one && tried.find(p => hypot(p.x - one.x, p.z - one.z) > 13),
      l = [one, two].filter(Boolean);
    this.known.set(h.id, { h, sig, l });
    return l;
  }
  // Where one of them is in a village: from there (u to its left, w in front) into the world. Whoever came first has the better place.
  place(v, r) {
    const l = this.#pitches(v),
      all = this.book.list
        .filter(q => q.at === this.node(v.h))
        .sort((a, b) => a.came - b.came || a.id - b.id),
      p = l[all.indexOf(r)];
    if (!p) return null;
    const c = cos(p.yaw),
      s = sin(p.yaw);
    return { ...p, to: (u, w) => [p.x + u * c + w * s, p.z - u * s + w * c] };
  }

  // Nobody stands in the logs round the fire, or in the pole.
  #clear({ h }, [x, z]) {
    for (const [a, b, r] of [[h.x, h.z, 3.8], ...(h.pole ? [[h.x + h.pole.x, h.z + h.pole.z, 0.6]] : [])]) {
      const d = hypot(x - a, z - b) || 1;
      if (d < r) ((x = a + ((x - a) / d) * r), (z = b + ((z - b) / d) * r));
    }
    return [x, z];
  }

  // ---- who goes to look
  plan(v, date, free, clear) {
    const l = [];
    for (const r of this.book?.at(this.node(v.h), date) ?? []) {
      const P = this.place(v, r);
      if (!P) continue;
      const some = free.filter(p => v.age(p) >= 5 && !l.some(e => e[0] === p)).sort((a, b) => hash(a.id, date, r.id, 2843) - hash(b.id, date, r.id, 2843)), // prettier-ignore
        says = p => any(v.age(p) < 13 ? LOOKS.child : LOOKS[r.kind], p.id, date),
        look = P.to(0, r.kind === 'quack' ? 0.4 : 0),
        shows = SHOWS[r.kind];
      if (shows) {
        // half a ring of them, the small ones in front. People come when they have heard the bell, not all at once, and some go before it is over
        const taken = shows.map(() => 0),
          near = r.kind === 'quack' ? STAGE.out + 1.1 : 1.9,
          most = r.kind === 'quack' ? 13 : 8;
        for (const p of some) {
          const k = floor(hash(p.id, date, 2844) ** 1.7 * shows.length),
            i = [k, (k + 1) % shows.length].find(j => taken[j] < most && clear(p, shows[j][0] - 0.012, shows[j][1] + 0.01)); // prettier-ignore
          if (i === undefined || hash(p.id, date, 2845) > (v.age(p) < 14 ? 0.95 : 0.72)) continue;
          const n = taken[i]++,
            q = j => hash(p.id, date, j, 2846),
            row = v.age(p) < 13 ? 0 : 1 + floor(n / 7),
            a = (((n * 5) % 7) / 6 - 0.5) * 2.3 + 0.24 * (q(1) - 0.5),
            R = near + row * 0.95 + 0.4 * q(2),
            at = this.#clear(v, P.to(sin(a) * R, cos(a) * R)),
            [from, to] = shows[i],
            stay = (act, s) => ({ x: at[0], z: at[1], act, look, stay: s }),
            pool = r.kind === 'quack' ? ['idle-listening', 'idle-foldarms', 'clapping', 'idle-talking', 'head-nod', 'cheer-one-arms'] : ['idle-listening', 'idle-foldarms', 'pray', 'idle-talking', 'head-nod']; // prettier-ignore
          l.push([p, from - 0.01 + 0.014 * q(3), to - 0.008 * q(4), {
            at, look, says: says(p), act: 'idle-listening',
            turns: [0, 1, 2, 3].map(j => stay(j % 2 ? pool[floor(q(10 + j) * pool.length)] : pool[floor(q(10 + j) * 2)], (j % 2 ? 3 : 8) + 5 * q(20 + j))),
          }]); // prettier-ignore
        }
      } else {
        // one or two at a time, all day: they turn things over, wait for a pot, and hear what he has heard elsewhere
        let n = 0;
        for (const p of some) {
          if (n > 11) break;
          const q = j => hash(p.id, date, j, 2847),
            from = LAID + 0.02 + ((n * 0.0413 + 0.03 * q(1)) % (PACKED - LAID - 0.08)),
            to = from + 0.022 + 0.03 * q(2);
          if (!clear(p, from, to)) continue;
          const u = ((n % 3) - 1) * 0.75 + 0.3 * (q(3) - 0.5),
            at = this.#clear(v, P.to(u, 1.35 + 0.45 * q(4) + 0.5 * (r.kind === 'tinker'))),
            carry = r.kind === 'tinker' ? 'bucket' : undefined,
            stay = (act, s) => ({ x: at[0], z: at[1], act, look, stay: s });
          n++;
          l.push([p, from, to, {
            at, look, says: says(p), carry, act: 'idle-talking',
            turns: [stay('idle-talking', 7 + 5 * q(5)), stay(r.kind === 'pedlar' ? 'pick-up' : 'idle-foldarms', 4), stay('idle-listening', 9 + 6 * q(6)), stay('interact', 3)],
          }]); // prettier-ignore
        }
      }
    }
    return l;
  }

  // ---- what stands there
  things(v, day) {
    const t = day - floor(day),
      l = [];
    if (t < LAID - 0.02 || t > PACKED) return l;
    for (const r of this.book?.at(this.node(v.h), floor(day)) ?? []) {
      const lay = LAY[r.kind],
        P = lay && this.place(v, r);
      if (!P) continue;
      const left = min(1, r.stock / 5);
      l.push({
        id: `stranger ${r.id}`,
        sig: `${r.kind} ${v.h.id} ${floor(left * 4)}`,
        make: () => {
          const b = new Mason(hash(r.id, 1, 2848));
          lay(b, r.id, left);
          return { at: { x: P.x, y: P.y, z: P.z, yaw: P.yaw }, b, reach: 3 };
        },
      });
    }
    return l;
  }
  // The painted wagon, for whoever draws carts (base/homes.js). w: { x, z, yaw }, as it goes along the road, or where it stands.
  wagon(r, w, { up, out = 0, open = false, camp = null } = {}) {
    const id = `wagon ${r.id}`,
      years = min(12, max(0, this.book.age(r) - 24) * 0.5),
      make = b => showWagon(b, r.id, { open, years });
    if (!camp) {
      const c = cartAt(id, w, out, up, { donkey: true }),
        [s, k] = [sin(w.yaw), cos(w.yaw)];
      c.x += s * 0.75; // it is longer than a cart
      c.z += k * 0.75;
      c.y = up(c.x, c.z);
      return Object.assign(c, { sig: 'shut', make });
    }
    const s = sin(camp.yaw),
      c = cos(camp.yaw),
      [bx, bz] = [camp.x - 2.6 * c + 1.2 * s, camp.z + 2.6 * s + 1.2 * c]; // the donkey stands behind it, where there is no crowd
    return { id, x: camp.x, z: camp.z, y: camp.y ?? up(camp.x, camp.z), yaw: camp.yaw, sig: open ? 'open' : 'shut', make, beast: { id, x: bx, z: bz, y: up(bx, bz), yaw: camp.yaw + 1.9, gear: null, rest: true } }; // prettier-ignore
  }
  // Those who stay in a village near by. put(r, how) draws one of them, as the same person they are on the road; carts gets the wagon.
  show(put, carts, day, up) {
    const { customs } = this.g.edge ?? {},
      date = floor(day),
      t = day - date;
    if (!this.book || !customs) return;
    for (const v of customs.near ?? [])
      for (const r of this.book.here(this.node(v.h), day)) {
        const P = v.n && this.place(v, r);
        if (!P) continue;
        const works = date > floor(r.came),
          open = works && t > LAID && t < PACKED;
        if (r.kind === 'quack') carts.push(this.wagon(r, P, { up, open, camp: { x: P.x, z: P.z, y: P.y, yaw: P.yaw - PI / 2 } })); // prettier-ignore
        if (t < UP || t > IN) continue;
        put(r, this.#does(r, P, t, date, works));
      }
  }
  #does(r, P, t, date, works) {
    const slot = floor(t / 0.007),
      q = j => hash(r.id, date, slot, j, 2849),
      at = (u, w, lu, lw, o) => {
        const [x, z] = P.to(u, w),
          [lx, lz] = P.to(lu, lw);
        return { x, z, yaw: atan2(x - lx, z - lz), ...o };
      },
      show = (SHOWS[r.kind] ?? []).find(([a, b]) => t > a - 0.016 && t < b),
      out = works && t > LAID && t < PACKED;
    if (!out) return r.kind === 'quack' ? at(0.4, 1.6, 0, 6, { act: t < LAID ? 'interact' : 'idle-foldarms' }) : at(-0.4, -0.9, 0, 5, { act: 'sit-ground-idle', sit: 1 }); // prettier-ignore
    switch (r.kind) {
      case 'quack': {
        if (!show) return at(-0.6 + q(1) * 0.5, STAGE.out + 0.75, 0.4 * (q(2) - 0.5), 6, { act: q(3) < 0.5 ? 'idle-talking' : q(3) < 0.75 ? 'cureall' : 'idle-subtle' }); // prettier-ignore
        const calls = t < show[0];
        return at(-STAGE.at[1] + 0.3 * (q(4) - 0.5), STAGE.at[0] + 0.15, 0.8 * (q(5) - 0.5), 6, { lift: STAGE.high, act: calls ? 'crier' : q(6) < 0.62 ? 'cureall' : q(6) < 0.85 ? 'idle-talking' : 'cheer-two-arms' }); // prettier-ignore
      }
      case 'prophet':
        if (!show) return at(0.1, -0.75, 0, 5, { act: q(1) < 0.4 ? 'pray' : 'sit-ground-idle', sit: q(1) < 0.4 ? 0 : 1 }); // prettier-ignore
        return at(0, 0, 0.8 * (q(2) - 0.5), 5, { lift: BOX, act: t < show[0] ? 'cry' : q(3) < 0.5 ? 'foretell' : 'idle-talking' }); // prettier-ignore
      case 'tinker': {
        const [x, z] = P.to(0, -0.72);
        return at(0, -0.72, 0.05, 5, {
          act: 'tinker',
          seat: seatOn(0.43, { x, y: P.y, z, yaw: P.yaw + PI }),
        });
      }
      case 'grinder':
        return at(0, -0.52, 0, 5, { act: q(1) < 0.8 ? 'whet' : 'idle-talking' });
      default:
        return q(1) < 0.55 ? at(0.15, -0.95, 0, 5, { act: 'sit-ground-idle', sit: 1 }) : at(-0.2, -0.85, 0.5 * (q(2) - 0.5), 5, { act: q(1) < 0.85 ? 'idle-talking' : 'pick-up' }); // prettier-ignore
    }
  }

  // ---- what they say
  says(r, n) {
    const { book, g } = this,
      { trade } = book,
      day = g.date(),
      name = id => g.roads.name1(id),
      l = [],
      once = (...a) => l.push(any(a, r.id, floor(n / 3)));
    // what they carry about with them is what has happened to them
    if (r.word && r.at) l.push(`${r.word.rain ? 'Rain' : 'Not a drop'}, ${r.word.rain ? 'before' : 'until'} ${this.#days(r.word.by - floor(day))}. It has been shown to me. Bring in what you have to bring in.`); // prettier-ignore
    if (r.said && day - r.said.day < 40 && r.kind === 'prophet')
      l.push(r.said.right ? `Ask them in ${name(r.said.at)} who told them about the ${r.said.rain ? 'rain' : 'dry days'}. ${r.right > 3 ? 'They wept.' : 'They will remember it.'}` : `In ${name(r.said.at)} they did not listen properly. I never said which ${r.said.rain ? 'rain' : 'days'}.`); // prettier-ignore
    if (r.chased && day - r.chased < 30) l.push(any(['If anybody asks, you have not seen me. There has been a misunderstanding.', 'They threw things. I have been in this trade for years, and people still throw things.'], r.id, r.chased)); // prettier-ignore
    const news = r.heard.filter(h => h.at !== r.at).map(h => trade.ledger.s.deeds.find(e => e.id === h.id)).filter(Boolean); // prettier-ignore
    for (const e of news.slice(0, 2)) l.push(told(e, name, 'I have it from the road'));
    if (r.robbed) l.push('They took everything, down to the needle in my hat. But they left me the hat, so I began again.'); // prettier-ignore
    if (r.was) l.push({ quack: `I used to be an honest ${r.was}. One does not live on that.`, prophet: `I was a ${r.was}, until a night on the road when I should have died and did not. Since then I am told things.`, pedlar: 'I sold something else before. This is better. Nobody has ever come after me because of a ribbon.', tinker: 'I have had other trades. A pot is a pot. It leaks or it does not.' }[r.kind] ?? 'I have been other things as well.'); // prettier-ignore
    if (r.met) {
      const q = book.of(+Object.keys(r.met).at(-1));
      if (q) l.push(`${q.name}, the ${q.kind === 'quack' ? 'one with the wagon' : q.kind}, and I share a fire now and then. ${q.kind === 'quack' ? 'Do not drink anything there.' : 'One is less alone.'}`); // prettier-ignore
    }
    if (r.kind === 'quack') once('It is good for the knee, the tooth, the heart, and for cows. One bottle. If it does not help, take two.', 'A duke wept when I gave it to him. I will not say which one.', 'What is in it? Eleven things, and three of them do not have a name here.'); // prettier-ignore
    if (r.kind === 'pedlar') once('Needles, ribbon, combs, a bit of the city. Look, that costs nothing.', r.stock < 1 ? 'There is not much left. I have to go to the city again.' : 'It is lighter than when I set out. That is how I know that it was a good week.', 'I do not go where carts go. Where carts go, they have everything.'); // prettier-ignore
    if (r.kind === 'tinker') once('Bring me the pot. No, with the hole.', 'I have mended pots in here that I mended before, and that my father mended.', 'They say that I steal chickens. I have never stolen a chicken here.'); // prettier-ignore
    if (r.kind === 'grinder') once('A blunt knife cuts whoever holds it.', 'You can hear who comes to me, by the knife. She is angry with somebody, that one.', 'Twenty villages, and in each one I am the man with the wheel.'); // prettier-ignore
    if (r.kind === 'prophet') once('You look up too little. All of you.', 'I did not ask for it.'); // prettier-ignore
    if (r.from) l.push({ 'no land': `I am from ${name(r.from)}, the third son. There was a field for one and a half.`, hunger: `From ${name(r.from)}. There was nothing to eat there. There is not much to eat here either, but one sees something of the world.`, debt: `Do not say in ${name(r.from)} that you have seen me. I owe somebody there.`, kin: `In ${name(r.from)} they all died in one winter. Then I left.`, fire: `We had a house in ${name(r.from)}. Then we had a chimney.`, work: `I could not stand it in ${name(r.from)}. Every day the same six people.` }[r.why] ?? `I am from ${name(r.from)}, once.`); // prettier-ignore
    if (!r.at) {
      const to = trade.party(r.party)?.to;
      if (to) l.push(`To ${name(to)}. They have not seen me there for a while.`);
    }
    return l[n % l.length];
  }
  #days(n) {
    return n <= 1 ? 'tomorrow evening' : `${['', '', 'two', 'three', 'four', 'five', 'six'][min(6, n)]} days are over`; // prettier-ignore
  }

  // ---- what one can have from them, wherever they are met: [{ label, act }]
  offers(r, st) {
    const { g } = this,
      { bag, kit } = st,
      name = r.name,
      pay = (n, label, f) =>
        l.push({
          label: `${label}, ${n} coin`,
          act: () => {
            if (bag.coin < n) return g.hint(`${name} looks at your purse, and is sorry.`, 4);
            bag.coin -= n;
            this.book.earns(r, n);
            g.hint(f(), 6);
          },
        }),
      l = [];
    if (r.kind === 'grinder' && st.kit.keen !== undefined ? st.kit.keen < 30 : r.kind === 'grinder')
      pay(2, 'Have your blade sharpened', () => {
        kit.keen = 40;
        g.sound?.clang(0.3);
        return 'Sparks, for as long as it takes to say a short prayer. Then your blade goes through a hair, and you did not feel it.'; // prettier-ignore
      });
    if (r.kind === 'pedlar') {
      if (kit.skin === undefined) pay(4, 'Buy a waterskin', () => ((kit.skin = 5), 'It is full, and tastes of goat. A coin more than at an inn, but the inn does not come to you.')); // prettier-ignore
      else pay(1, 'Buy a paper of dried apples', () => ((bag.food += 2), 'They are sweet, and there is a small worm in one of them, dried as well.')); // prettier-ignore
    }
    if (r.kind === 'tinker')
      pay(1, 'Have your pot mended', () => ((st.hp = min(1, st.hp + 0.04)), `${name} finds a hole in it that you did not know about, closes it, and gives you a bowl of what is on the fire while it cools.`)); // prettier-ignore
    if (r.kind === 'quack')
      pay(2, 'Buy the cure for everything', () => {
        const [by, line] = {
          willow: [
            0.2,
            'It is very bitter. After a while your head is quieter than it has been for days. How odd.',
          ],
          honey: [0.05, 'Honey, water, and something brown. You could have had worse.'],
          chalk: [0, 'It is chalk, and something green. You feel exactly as you did before.'],
          ditchwater: [-0.06, 'There was a small leg in it. You are not well for an hour.'],
          lead: [
            -0.1,
            'It is sweet, and heavy. Your stomach turns over and lies down again on the other side.',
          ],
        }[r.brew ?? 'chalk'];
        st.hp = max(0.08, min(1, st.hp + by));
        return line;
      });
    if (r.kind === 'prophet')
      pay(1, r.word && r.at ? 'Ask about the days to come' : 'Give a coin for the road', () => {
        const { seed } = g.st,
          now = wet(g.date(), seed).length;
        return r.word && r.at ? `“${r.word.rain ? 'Rain' : 'No rain'}, ${r.word.rain ? 'before' : 'until'} ${this.#days(r.word.by - floor(g.date()))}.” ${name} looks at ${now ? 'the puddles' : 'the sky'}, quickly, and away again.` : `${name} lays a hand on your head. It smells of onions.`; // prettier-ignore
      });
    return l;
  }
  hands() {
    return []; // they are among those of the road, and so is this: js/wayfarers.js
  }
}

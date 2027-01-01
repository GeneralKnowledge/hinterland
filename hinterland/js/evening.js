// An evening at one's own fire: sitting down, roasting what was caught, and whoever happens upon it. Nobody is made up for that: it is somebody who has lost
// their home and is on the road (`trade.s.road`), or who will stand at a lone house near by tomorrow morning and is on the way there (meetings.js), or a
// neighbour from the next hut in the wood who has seen the smoke. What they tell has happened: to them (base/memory.js), or round about (the ledger). What
// the traveller tells has, too. They sit until morning, go on where they were going, and remember it.
//   st.book.evening     { date: the last evening somebody was looked for, met: { id: { n: how often, day, shared } }, best: the finest fish so far }
//   evening.on          the guest who is about: { p, id, sort, x, z, yaw, phase: 'comes' | 'asks' | 'sits' | 'goes' }, or null
import * as THREE from 'base/vendor/three.module.min.js';
import { shapeOf } from 'base/held.js';
import { GEAR } from 'base/crowd.js';
import { YEAR } from 'base/world.js';
import { hash, lerp, smooth } from 'base/random.js';
import { KINDS } from './life/fish.js';
import { state } from './angling.js';
import { loneNear } from './lone.js';
import { sent, SENT } from './sent.js';
import { on as meets, ASIDE, CALLED } from './meetings.js';
import { yarn } from './yarns.js';
import { told, because, cause } from './told.js';
import { wind } from './asking.js';
import { sample, water } from './map.js';

const { sin, cos, hypot, atan2, floor, min, max } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  UP = new THREE.Vector3(0, 1, 0),
  ROAST = 9, // seconds over the fire
  EAT = 6,
  FAR = 36, // where somebody is first seen, beyond the light
  WALK = 1.25,
  PATIENCE = 45, // how long somebody stands there and waits to be asked
  LONELY = 1500, // how far a neighbour comes
  CALLS = 2600,
  ROAD = 6000,
  any = (l, k) => l[floor(hash(floor(k), 7, 2871) * l.length)],
  cap = s => s[0].toUpperCase() + s.slice(1);
// How each asks for a place at a fire; what they leave there for somebody who shared; and what one is told of it in the morning.
const COMES = {
  road: ['I saw the light. I will not stay long. I have nowhere to be, but I will not stay long.', 'Is there room? I can stand, if there is not.'],
  neighbour: ['So it is you. I saw smoke where there is none, as a rule.', 'I live over there. I thought I would see who does not.'],
  hermit: ['Do not get up. I was only going to walk past, and then I did not.'],
  pedlar: ['A fire! I have been smelling it for an hour. May I put this down?'],
  shepherd: ['Have you seen a ewe? No. Then may I sit until she has thought about it?'],
  soldier: ['I am coming in from the left. I say so because I should want to be told.'],
  gatherer: ['You are sitting on the good moss. No, stay. I will sit on the other.'],
  exile: ['I can go round. If you would rather that I went round, I will.'],
}; // prettier-ignore
const AGAIN = ['You again. Good. That saves the first half of it.', 'I hoped that it was you. One hopes, and then it is somebody with a dog.'],
  LEFT = {
    road: [null, 'The place where they lay is swept clean, as one leaves a house.'],
    neighbour: [b => (b.food += 2), 'There is a hare by the ashes, tied up with grass. Two of food.'],
    hermit: [(b, k) => (k.cup = (k.cup ?? 0) + 1), 'There is a wooden cup where they sat. It was not there before.'],
    pedlar: [b => (b.coin += 2), 'There are two coins on the stone nearest to you, one on the other.'],
    shepherd: [b => b.food++, 'There is a cheese on a leaf, with a bite out of it.'],
    soldier: [b => (b.wood += 3), 'There is wood by the ashes that you did not cut, all of one length.'],
    gatherer: [b => b.food++, 'There are mushrooms in a leaf. One of them is lying apart, and that one you leave.'],
    exile: [(b, k) => (k.snare = (k.snare ?? 0) + 1), 'There is a snare on the stone, and nobody who made it.'],
  }; // prettier-ignore
// What somebody says to a deed of the traveller's, told by the traveller.
const DEEDS = {
  built: [d => `I built ${{ cabin: 'a cabin', shaped: 'a cabin, with walls of my own', bridge: 'a bridge', farm: 'a farm', house: 'a house', shrine: 'a shrine', privy: 'a privy' }[d.what] ?? 'something'}, with my own hands.`, 'Does it stand straight? No. They do not. It does not matter to the rain.'],
  mended: [() => 'Something of mine was falling in, and I mended it.', 'Most people build a new one next to it.'],
  'goods returned': [() => 'I brought a town back what had been taken from it.', 'And they let you go again? With your hands empty? Well. I should have carried it more slowly.'],
  helped: [d => `I helped ${d.name ?? 'somebody'} by the road.`, 'That goes round, you know. It gets back to where it started, and by then nobody knows it any more.'],
  worked: [() => 'I have worked for a day on somebody else’s land.', 'It is the bending down. The rest of it is only standing up again.'],
  gave: [d => `I made ${d.what ?? 'something'}, and gave it to ${d.name ?? 'somebody'}.`, 'And what did they say? No, do not tell me. I should like to guess it on the way.'],
  salvaged: [() => 'I took a broken cart to pieces, by the road.', 'Somebody’s bad day. It burns as well as any other.'],
  'robbed a trap': [d => `I took ${d.what ?? 'something'} out of somebody else’s trap.`, 'I see.', 1],
  robbed: [() => 'I have robbed a cart.', 'I see. I think I left something, over there.', 2],
  killed: [d => `I have killed somebody. ${d.name ?? 'I never heard the name'}.`, 'You could have kept that. I shall have to carry it now, too.', 2],
  'killed alone': [d => `There was somebody who lived alone. ${d.name}. That was me.`, 'I live alone.', 2],
}; // prettier-ignore

export class Evening {
  constructor(g) {
    Object.assign(this, { g, sit: null, on: null, been: 0, at: { x: 0, y: 0, z: 0 }, wait: 0 });
    this.arms = [0, 1].map(() => ({ at: [0, 0, 0], w: 0 }));
  }
  get s() {
    const s = (this.g.st.book.evening ??= {});
    s.met ??= {};
    return s;
  }
  // The fire one sits at: the nearest that burns; own: only one's own.
  #fire(own = false) {
    const { st, ledger, roads } = this.g,
      l = ledger.made(st.x, st.z, 30, 'fire').filter(o => o.by === 'you' && o.lit !== false);
    if (!own) l.push(...(roads.fires ?? []));
    return l.reduce((b, o) => (D(o, st) < (b ? D(b, st) : 9) ? o : b), null);
  }
  get busy() {
    const { g } = this;
    return !!g.st.savage || !!g.st.out || g.crowd.hunted || g.traps.carve.on || !!g.angling.line || !!g.life.aboard || g.flight.on;
  } // prettier-ignore

  // ------------------------------------------------------------------ what one can do
  hands(st) {
    const l = [];
    if (this.busy) return l;
    const { g, on, sit } = this,
      { bag } = st,
      f = this.#fire(),
      near = f && D(f, st) < 4.2,
      best = this.#best();
    if (on && on.phase !== 'goes' && D(on, st) < 5.5) {
      const d = 0.5 + 0.1 * D(on, st);
      if (on.phase === 'asks') l.push({ d: d - 0.2, label: 'Let them sit down', act: () => this.#welcome() });
      if (on.phase === 'sits') {
        if (!on.shared && (best || bag.food >= 1))
          l.push({ d: d - 0.1, label: `Share ${best ? `the ${best}` : 'your food'} with ${on.p.name}`, act: () => this.#share(best) }); // prettier-ignore
        else l.push({ d, label: `Talk to ${on.p.name}`, act: () => g.errands.talk(() => this.#page()) });
      }
    }
    if (!near || (sit && sit.phase !== 'sits')) return l;
    if (best) l.push({ d: 1.1, label: `Roast the ${best}`, act: () => this.#begin('roast', best) });
    else if (bag.food >= 1 && (st.hp < 0.95 || !sit || g.wants.hungry > 0)) l.push({ d: 1.5, label: 'Roast some of your food', act: () => this.#begin('roast', 'food') }); // prettier-ignore
    if (g.skins.raw) l.push({ d: 1.7, label: g.skins.raw === 1 ? 'Scrape and dry the hide' : 'Scrape and dry the hides', act: () => this.#begin('sits') || g.skins.dry() }); // prettier-ignore
    if (!sit) l.push({ d: 1.9, label: 'Sit down by the fire', act: () => this.#begin('sits') });
    else if (!on) l.push({ d: 2.4, label: 'Take out your journal', act: () => g.journal.open() });
    return l;
  }
  // The finest fish in the bag.
  #best() {
    const { fish } = this.g.angling;
    return Object.keys(KINDS).findLast(k => fish[k]) ?? null;
  }
  #begin(phase, what = null) {
    const { g } = this,
      { st, one } = g,
      f = this.#fire(),
      d = D(f, st),
      a = atan2(st.x - f.x, st.z - f.z);
    // near enough to hold a stick over it, and turned towards it
    if (!this.sit) {
      const r = max(1.35, min(1.9, d));
      Object.assign(st, { x: f.x + sin(a) * r, z: f.z + cos(a) * r });
      st.y = g.ground.h(st.x, st.z);
      Object.assign(g.body, { vx: 0, vz: 0 });
      this.arm = st.sword;
      st.sword = 0;
    }
    one.yaw = a;
    this.sit = { phase, t: 0, what, x: st.x, z: st.z, f };
    if (one.act?.name !== 'sit-ground-idle') one.play('sit-ground-idle', { hold: true });
    if (what) {
      this.#stick(what);
      one.reach = this.arms;
      g.hint(any(['The fat drips, and the fire answers.', 'You turn it. There is nothing else that has to be done.', 'It smells of more than it is.'], g.st.T * 99), 5); // prettier-ignore
    }
  }
  #stick(what) {
    const { g } = this,
      name = what === 'food' ? 'joint' : 'fishstick',
      all = (this.sticks ??= {});
    if (!all[name]) {
      const m = (all[name] = new THREE.Mesh(shapeOf(name), g.edge.homes.mat));
      Object.assign(m, { frustumCulled: false, renderOrder: 1, visible: false });
      g.stage.put(m, this.at);
    }
    this.stick = all[name];
  }
  #up() {
    const { st, one } = this.g;
    if (this.stick) this.stick.visible = false;
    this.stick = null;
    one.reach = null;
    if (one.act?.name === 'sit-ground-idle') one.act = null;
    if (this.arm && !st.sword && st.arms.includes(this.arm)) st.sword = this.arm;
    this.sit = null;
  }
  // Roasted, and then eaten. A pike does more good than a roach.
  #eaten(what) {
    const { g } = this,
      { st } = g,
      n = what === 'food' ? 1 : KINDS[what].food;
    st.hp = min(1, st.hp + 0.12 + 0.12 * n);
    g.wants.eats(0.3 + 0.25 * n);
    if (what !== 'food') {
      const { best } = this.s;
      if (!best || KINDS[what].coin >= KINDS[best].coin) this.s.best = what;
    }
    g.hint(
      what === 'food'
        ? any(['Burnt outside, and hot inside. That is how it should be.', 'You eat with your fingers, and lick them.'], st.T * 77)
        : any(['The skin crackles. You eat it to the last bone, and give the fire the bones.', 'It was swimming a while ago. You think of that, and go on eating.', 'It wants salt. It is very good.'], st.T * 77),
      6,
    ); // prettier-ignore
    const share = g.hound?.fed();
    if (share) setTimeout(() => g.hint(share, 5), 6200);
  }
  #sits(dt) {
    const { g, sit, arms } = this,
      { one, st, body } = g,
      J = one.J;
    if (this.busy || hypot(body.vx, body.vz) > 0.4 || D(sit, st) > 0.8) return this.#up();
    sit.t += dt;
    if (sit.phase === 'sits') return;
    const { t, what } = sit,
      eats = sit.phase === 'eat',
      long = eats ? EAT : ROAST;
    if (t >= long) {
      if (eats) {
        this.#eaten(what);
        this.stick.visible = false;
        one.reach = null;
        return Object.assign(sit, { phase: 'sits', t: 0, what: null });
      }
      if (what === 'food') st.bag.food -= 1;
      else if (g.angling.fish[what]) {
        if (!--g.angling.fish[what]) delete g.angling.fish[what];
      }
      return Object.assign(sit, { phase: 'eat', t: 0 });
    }
    if (!J?.head) return;
    const s = sin(one.yaw),
      c = cos(one.yaw),
      put = (x, y, f) => [J.head[0] + x * c - f * s, J.head[1] + y, J.head[2] - x * s - f * c],
      bite = eats ? smooth(0.15, 0.4, (t / 2) % 1) * (1 - smooth(0.6, 0.85, (t / 2) % 1)) : 0,
      w = eats ? 1 - smooth(long - 0.5, long, t) : smooth(0, 0.7, t);
    arms[0].w = 0.5 * w;
    arms[1].w = w;
    arms[0].at = put(-0.14, -0.5, 0.3);
    // over the fire, turned a little now and then; then from the knee to the mouth
    const held = eats ? put(lerp(0.26, 0.3, bite), lerp(-0.42, -0.2, bite), lerp(0.34, 0.26, bite)) : put(0.13, -0.42 + 0.01 * sin(t * 1.3), 0.4); // prettier-ignore
    arms[1].at = held;
    const [, , wrist, tip] = J.arms[1],
      at = this.at;
    for (const [i, k] of ['x', 'y', 'z'].entries()) at[k] = lerp(wrist[i], tip[i], 0.7);
    const way = eats ? [-0.86, 0.24 + 0.2 * bite, 0.3] : [-0.12, -0.12, 1],
      v = new THREE.Vector3(way[0] * c - way[2] * s, way[1], -way[0] * s - way[2] * c).normalize();
    this.stick.quaternion.setFromUnitVectors(UP, v);
    if (!eats) this.stick.rotateY(1.2 * floor(t / 2.2) + 1.2 * smooth(0.8, 1, (t / 2.2) % 1));
    this.stick.visible = w > 0.5;
  }

  // ------------------------------------------------------------------ who comes
  // Everybody who could, tonight: [{ p, id: in trade.lives, sort, from: { x, z }, near }], whoever has the most reason first.
  who(x, z) {
    const { g } = this,
      { trade } = g.roads,
      { loners } = g.edge,
      day = g.date(),
      date = floor(day),
      l = [];
    for (const m of trade.s.road ?? []) {
      const n = trade.node[m.from],
        [q] = m.folk;
      if (!n || m.folk.length !== 1 || day - m.day < 1 || D(n, { x, z }) > ROAD) continue;
      const p = (this.known ??= new Map()).get(q.mind) ?? { id: 960000 + m.id, name: q.name, sex: q.sex, folk: 'alone', job: 'exile', home: null, health: 1, bold: q.bold ?? 0.3, born: -(day - q.born) / YEAR, grudge: {}, parents: [], dye: 9, seat: 'road/' + m.id }; // prettier-ignore
      this.known.set(q.mind, p);
      l.push({ p, id: q.mind, sort: 'road', from: n, place: n.name, why: m.why, near: 0.2 });
    }
    const gone = seat => g.ledger.deeds({ kind: 'killed alone', to: seat }, 1).length > 0;
    for (const o of loneNear(x, z, CALLS)) {
      const m = meets(o, date + 1),
        d = D(o, { x, z });
      if (m && !gone('guest/' + m.who)) l.push({ p: loners.caller(m), id: 'alone:guest/' + m.who, sort: m.s[1], from: o, to: o, near: 0.35 + d / CALLS }); // prettier-ignore
      if (d < LONELY && ['hunt', 'coal', 'fish'].includes(o.kind)) {
        const p = loners.who({ o }, 0, day);
        if (p)
          l.push({ p, id: 'alone:' + p.seat, sort: 'neighbour', from: o, to: o, near: 0.5 + d / LONELY });
      }
    }
    // and whoever has heard something of somebody on foot, and has come to look (sent.js)
    for (const o of sent(trade, x, z, day, this.s.sent)) l.push(o);
    return l.filter(o => !o.p.dead).sort((a, b) => a.near - b.near);
  }
  // Ground one can stand on.
  #dry(x, z) {
    const y = sample(x, z);
    return water(x, z) < y - 0.1 && !this.g.solid(x, z, 0.5) && Math.abs(sample(x + 1, z) - y) + Math.abs(sample(x, z + 1) - y) < 1.4; // prettier-ignore
  }
  // Can somebody walk that line without swimming or climbing?
  #open(a, b) {
    const L = D(a, b);
    let y = sample(a.x, a.z);
    for (let u = 2; u < L; u += 2) {
      const x = lerp(a.x, b.x, u / L),
        z = lerp(a.z, b.z, u / L),
        h = sample(x, z);
      if (water(x, z) > h + 0.35 || Math.abs(h - y) > 1.9) return false;
      y = h;
    }
    return true;
  }
  // Somebody sets out towards the fire f. Out of the direction they really come from, if one can walk there.
  comes(f, o) {
    const a0 = atan2(o.from.x - f.x, o.from.z - f.z);
    for (let k = 0; k < 24; k++) {
      const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.26,
        b = { x: f.x + sin(a) * FAR, z: f.z + cos(a) * FAR },
        stop = { x: f.x + sin(a) * 4.4, z: f.z + cos(a) * 4.4 };
      if (!this.#dry(b.x, b.z) || !this.#dry(stop.x, stop.z) || !this.#open(b, stop)) continue;
      if (o.tale) this.s.sent = [...(this.s.sent ?? []), o.tale.id].slice(-30); // nobody comes twice for the same thing
      return (this.on = { ...o, f, x: b.x, z: b.z, yaw: atan2(b.x - f.x, b.z - f.z), out: b, to: stop, phase: 'comes', t: 0, n: this.s.met[o.id]?.n ?? 0, line: 0 }); // prettier-ignore
    }
    return null;
  }
  #look(f, rate) {
    const { g, s } = this,
      { st } = g,
      day = g.date(),
      part = day % 1;
    if (this.on || s.date === floor(day) || part < 0.52 || part > 0.86) return;
    if ((this.been += rate) < 24) return;
    s.date = floor(day);
    this.been = 0;
    // after some evenings nobody comes, and to some fires nobody would
    if (st.evil > 0.5 || g.edge.loners.world.s.you.alone < -0.2) return void (this.shy = 14);
    const l = this.who(st.x, st.z);
    if (!l.length || hash(floor(day), st.seed % 9973, 2872) < 0.25) return;
    const k = floor(hash(floor(day), st.seed % 9973, 2873) ** 2 * l.length);
    this.comes(f, l[k]);
  }
  // Where a guest sits: across the fire from the traveller, or as near to that as there is room.
  #place(f) {
    const { st } = this.g,
      a0 = atan2(st.x - f.x, st.z - f.z);
    for (const b of [1.7, -1.7, 2.3, -2.3, 1.3, -1.3, 3.1]) {
      const p = { x: f.x + sin(a0 + b) * 1.75, z: f.z + cos(a0 + b) * 1.75 };
      if (this.#dry(p.x, p.z)) return p;
    }
    return { x: f.x + sin(a0 + 2) * 1.75, z: f.z + cos(a0 + 2) * 1.75 };
  }
  #welcome() {
    const { on, g } = this;
    if (on?.phase !== 'asks') return;
    on.seat = this.#place(on.f);
    Object.assign(on, { phase: 'sits', t: 0 });
    g.hint(`${on.p.name}: “${on.n ? 'I know where. ' : ''}${any(['That is kind. It is mostly the feet.', 'Then I shall sit here, where the smoke is not. There. Now it is here.', 'You need not talk. It is good that you could.'], on.p.id + on.n)}”`, 6); // prettier-ignore
  }
  #share(best) {
    const { on, g } = this,
      { bag } = g.st;
    if (best) {
      if (!--g.angling.fish[best]) delete g.angling.fish[best];
    } else bag.food--;
    on.shared = best ?? 'food';
    on.eats = 26;
    g.one.play('interact', { arms: true });
    if (this.sit) this.sit.again = true;
    g.hint(`${on.p.name}: “${any(best ? [`Did you catch it? A ${best}. My mother did them in clay.`, 'I will take the tail. No, the tail. It is the best, nobody believes it.', 'This was in the water today. One can taste that.'] : ['I have had something today. I do not remember what. Thank you.', 'I will eat slowly, and then it is more.'], on.p.id + floor(g.date()))}”`, 6); // prettier-ignore
  }
  // ---- talking. What they tell is so, and each thing is told once in an evening.
  #tales() {
    const { on, g } = this,
      day = g.date(),
      { trade } = g.roads,
      called = id => (id === 'you' ? 'you' : (trade.residents?.person(id)?.name ?? 'somebody')),
      name = id => g.roads.name1(id);
    if (SENT[on.sort]) return SENT[on.sort].tells(on, name, trade.ledger);
    const own = trade.lives
        .life(on.id)
        .moments.map(m => yarn(m, called, day))
        .filter(Boolean),
      met = this.s.met[on.id];
    if (on.sort === 'road')
      own.unshift(
        `I had a house in ${on.place}. I can tell you how many steps it was from the door to the well.`,
        'I am not looking for much. A place where somebody has died, and they need one more. That is how one gets a door. I do not say so when I knock.',
      );
    if (on.sort === 'neighbour')
      own.unshift(`It is ${wind(on.f, on.from)} from here, my place. If you see no smoke, knock harder.`);
    if (met?.shared) own.unshift(`The last time it was ${met.shared === 'food' ? 'bread' : `a ${met.shared}`}. I have told people about it.`); // prettier-ignore
    const heard = g.roads.trade.tales
        .around(on.f.x, on.f.z, { since: day - 80, x: on.f.x, z: on.f.z, r: 4200 }, 60)
        .filter(e => e.by !== 'you' && e.to !== 'you' && e.w > 0)
        .map(e => [e, told(e, name, null)])
        .filter(([, s]) => s)
        .slice(0, 5),
      // the first they tell, they tell with what it came of, unless that is one of the others they are about to tell
      c = heard[0] && cause(heard[0][0], trade.ledger),
      also = c && !heard.some(([e]) => e.id === c.id) ? ` ${because(heard[0][0], name, trade.ledger) ?? ''}`.trimEnd() : '', // prettier-ignore
      round = heard.map(([, s], i) => `${['They say that ', 'I heard it from somebody who was there: ', 'And you will not know this: ', 'Then there is this. ', 'One more, and then I am quiet: '][i]}${i === 3 ? cap(s) : s.replace(/^(A|An|The|Somebody|People) /, w => w.toLowerCase())}${i ? '' : also}`); // prettier-ignore
    return [...own, ...round, ...(ASIDE[on.sort] ?? [])];
  }
  // What the traveller could tell, newest first: [[label, answer, how bad]].
  mine() {
    const { g } = this,
      seen = new Set(),
      l = [];
    for (const d of g.ledger.deeds({ by: 'you' }, 80)) {
      const D = DEEDS[d.kind];
      if (!D || seen.has(d.kind)) continue;
      seen.add(d.kind);
      l.push([D[0](d), D[1], D[2] ?? 0]);
      if (l.length > 3) break;
    }
    if (this.s.best) l.push([`I once caught ${KINDS[this.s.best].one}. It was this long.`, any(['Your hands were nearer together when you began.', 'And it said nothing at all?', 'They grow after they are eaten. It is well known.'], this.on.p.id), 0]); // prettier-ignore
    return l;
  }
  #page() {
    const { on, g } = this,
      { st } = g,
      tales = (on.tales ??= this.#tales()),
      replies = [];
    if (on.line < tales.length)
      replies.push([
        on.line ? 'Ask what else there is' : 'Ask what they have to tell',
        () => `“${tales[on.line++]}”`,
      ]);
    if (!on.whither)
      replies.push([
        'Ask where they are going',
        () => {
          on.whither = true;
          return on.sort === 'neighbour'
            ? '“Home. It is not far, but it is dark, and here it is not.”'
            : SENT[on.sort]
              ? `“${SENT[on.sort].whither(on)}”`
              : on.to
                ? `“There is a house ${wind(on.f, on.to)} of here. I come by there now and then. They do not know yet that it is tomorrow.”`
                : '“Until somebody says that I can stay. It has to be somebody with a roof.”';
        },
      ]);
    for (const [label, answer, bad] of this.mine())
      if (!on.told?.includes(label))
        replies.push([
          `“${label}”`,
          () => {
            (on.told ??= []).push(label);
            on.bad = max(on.bad ?? 0, bad);
            return `“${answer}”`;
          },
        ]);
    for (const extra of g.journal?.shows?.(on) ?? []) replies.push(extra);
    const draws = g.artists?.guest(on);
    if (draws)
      replies.push([
        'Ask what they carry rolled up there',
        () => (g.artists.opens(draws.me, draws.kin, draws.at), null),
      ]);
    if (on.sort === 'road' && !on.given && st.bag.coin >= 3)
      replies.push([
        'Give them three coins for the road',
        () => {
          st.bag.coin -= 3;
          const m = g.roads.trade.s.road.find(m => m.folk[0].mind === on.id);
          if (m) m.coin += 3;
          on.given = true;
          return '“I will say that somebody lent it to me. Then I shall have to come back.”';
        },
      ]);
    return {
      name: on.p.name,
      text: [on.shared ? 'They hold their hands to the fire, and turn them over.' : 'They look into the fire, and then at what you are eating, and then into the fire.'],
      replies,
    }; // prettier-ignore
  }
  // For loners.js, when somebody speaks to them by the way.
  says(p, n) {
    const { on } = this;
    if (!on || on.p !== p) return null;
    if (on.phase === 'goes') return 'I have to be on my way while I still know which way it is.';
    if (on.phase === 'comes') return 'Is that your fire?';
    return n % 2 ? 'It is a good fire.' : 'You did not have to.';
  }

  // ------------------------------------------------------------------ parting
  // What the two of them have had together is written down for both.
  #remember() {
    const { on, g, s } = this,
      day = floor(g.date()),
      { lives } = g.roads.trade,
      had = s.met[on.id],
      { world } = g.edge.loners;
    if (on.past) return;
    on.past = true;
    s.met[on.id] = { n: (had?.n ?? 0) + 1, day, ...(on.shared && { shared: on.shared }) };
    const ids = Object.keys(s.met);
    if (ids.length > 60) delete s.met[ids.sort((a, b) => s.met[a].day - s.met[b].day)[0]];
    if (on.shared) world.s.you.alone = min(1, world.s.you.alone + 0.12);
    if (on.bad > 1) world.wrong('alone', -0.12);
    if (!on.tale) lives.happened({ day, who: [on.id], to: 'you', thing: 'fire', did: on.shared ? 'ate' : 'sat', when: 'at night', good: on.shared ? 0.5 : 0.25, relief: on.sort === 'road' ? 0.4 : 0.1, facts: { kind: 'fire', what: on.shared ?? null } }); // prettier-ignore
  }
  #leaves(line) {
    const { on, g } = this;
    if (!on || on.phase === 'goes') return;
    if (on.phase === 'sits') this.#remember();
    Object.assign(on, { phase: 'goes', t: 0 });
    if (line) g.hint(`${on.p.name}: “${line}”`, 6);
  }
  // The night is over, however one has spent it. Whoever was given something has left something.
  #morning(slept) {
    const { on, g } = this;
    if (on.phase !== 'sits') return void (this.on = null);
    if (!slept) return this.#leaves(any(['It gets light. I had better go before I like it here.', 'Good fire. I shall say so to the next one.'], on.p.id)); // prettier-ignore
    this.#remember();
    const [gives, left] = LEFT[on.sort] ?? SENT[on.sort]?.left ?? LEFT.road,
      line = typeof left === 'function' ? left(on) : left;
    if (on.shared) gives?.(g.st.bag, g.st.kit, this.s, { ...on, day: g.date() });
    const { name } = on.p,
      leaf = g.artists?.leaves(on);
    setTimeout(() => g.hint(`${name} has gone. ${leaf ? leaf : on.shared ? line : 'The grass has already stood up again.'}`, 7), 5200); // prettier-ignore
    this.on = null;
  }

  // ------------------------------------------------------------------ every frame, before the figure moves
  update(dt, { playing, rate = 1 }) {
    const { g } = this,
      day = g.date(),
      slept = this.day !== undefined && day - this.day > 0.05 && day - this.day < 1.2,
      away = this.day !== undefined && (day - this.day >= 1.2 || day < this.day);
    this.day = day;
    if (this.sit) {
      if (slept || away) this.#up();
      else if (playing) this.#sits(dt);
    }
    if (away) this.on = null;
    else if (this.on && slept) this.#morning(true);
    if (this.on) this.#guest(dt * min(rate, 5), day);
    if (!playing || (this.wait -= dt) > 0) return;
    this.wait = 1;
    if (this.shy > 0 && (this.shy -= 1) <= 0) g.hint('Somebody stood out there, beyond the light. Now nobody does.', 6); // prettier-ignore
    const f = this.#fire(true);
    if (f && !this.busy) this.#look(f, max(1, min(rate, 8)));
    else this.been = 0;
  }
  #guest(dt, day) {
    const { on, g } = this,
      { st } = g,
      go = (to, near) => {
        const d = D(on, to);
        if (d < near) return true;
        const n = min(d, WALK * dt);
        on.yaw = atan2(on.x - to.x, on.z - to.z);
        on.x -= sin(on.yaw) * n;
        on.z -= cos(on.yaw) * n;
        return false;
      },
      face = p => atan2(on.x - p.x, on.z - p.z);
    on.t += dt;
    if (on.p.health < 0.06 || on.p.dead) {
      // nobody comes to live anywhere any more
      const l = g.roads.trade.s.road,
        i = l ? l.findIndex(m => m.folk[0].mind === on.id) : -1;
      if (i >= 0) l.splice(i, 1);
      return void (this.on = null);
    }
    if (on.p.health < (on.hp ??= on.p.health) || (g.crowd.hunted && on.phase !== 'goes')) this.#leaves(null);
    if (on.phase === 'comes') {
      if (D(st, on.f) > 14) return this.#leaves(null);
      if (!on.heard && D(on, on.f) < 19) {
        on.heard = true;
        g.hint(CALLED[on.sort] ?? SENT[on.sort] ? `A branch breaks. There is ${CALLED[on.sort] ?? SENT[on.sort].called} at the edge of the light.` : 'A branch breaks. There is somebody at the edge of the light.', 6); // prettier-ignore
      }
      if (!go(on.to2 ?? on.to, 0.3)) return;
      Object.assign(on, { phase: 'asks', t: 0 });
      const l = COMES[on.sort] ?? SENT[on.sort]?.comes ?? COMES.road;
      return g.hint(`${on.p.name}: “${on.n ? any(AGAIN, on.p.id + on.n) : any(l, on.p.id)}”`, 8);
    }
    if (on.phase === 'asks') {
      on.yaw = face(st);
      if (D(st, on.f) > 16) return this.#leaves(null);
      if (on.t > PATIENCE) this.#leaves('Well. It was good to have seen it.');
      return;
    }
    if (on.phase === 'sits') {
      if (!on.down && go(on.seat, 0.12)) on.down = true;
      if (on.down) on.yaw = face(on.f);
      if (on.eats > 0) on.eats -= dt;
      if (D(st, on.f) > 60) return this.#leaves(null);
      if (on.bad > 1 && !g.shell.sheet) return this.#leaves('It is late. It is later than I thought.');
      if (day % 1 > 0.015 && day % 1 < 0.3) this.#morning(false);
      return;
    }
    if (go(on.out, 0.5) || on.t > 80) this.on = null;
  }
  // Drawn with those who live alone (loners.js).
  show(add, world) {
    const { on } = this;
    if (!on) return;
    const sits = on.phase === 'sits' && on.down;
    add(world, on.p, {
      x: on.x,
      z: on.z,
      yaw: on.yaw,
      sit: sits ? 1 : 0,
      act: sits ? (on.eats > 0 ? (on.shared === 'food' ? 'munch' : 'gnaw') : undefined) : on.phase === 'asks' ? 'idle-listening' : undefined,
      gear: GEAR.none,
      exact: true,
      doing: 'guest',
    }); // prettier-ignore
  }
  clear() {
    if (this.sit) this.#up();
    this.on = null;
    this.day = undefined;
    this.been = 0;
  }
}

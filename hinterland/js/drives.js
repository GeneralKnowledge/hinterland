// Hunting together in the wood: neighbours who hang a net between the trees where deer run, or use an edge the land has, and then walk the herd towards it
// in a line. Some mornings the hunter of a hut near by does this with others, and whoever comes past sees it; hunts.js can begin one to be watched. The
// rules are in base/drive.js, what deer make of nets and edges in base/beasts.js. The traveller can hang a net too: it stays in the ledger (`made`,
// kind 'net'), and catches only what somebody drives into it.
//   st.book.drives        the last day on which a party was out, so that there is one a day at most
import { GEAR } from 'base/crowd.js';
import { Drive, edge } from 'base/drive.js';
import { WORKS } from 'base/works.js';
import { hash } from 'base/random.js';
import { loneNear } from './lone.js';
import { sample, water } from './map.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  NAMES = ['Marth', 'Osk', 'Tilda', 'Bram', 'Runa', 'Hale', 'Wick', 'Sunn'],
  LONG = 14, // metres of net the traveller can carry
  THEIRS = 22;

export class Drives {
  party = null;
  constructor(g) {
    Object.assign(this, { g, wait: 0, look: 4, nets: new Map() });
    const { roads } = g,
      { also } = roads.works;
    roads.works.also = at => [...also(at), ...(this.party?.net ? [this.party.net] : [])];
  }
  // The edge nearest to a herd that they could be driven over, or null.
  cliff(at) {
    return edge(sample, at.x, at.z, 150, 4.5);
  }
  // Where a net would hang: across the easiest way from the herd, on dry and fairly level ground.
  #place(at, seed) {
    const { g } = this;
    for (let k = 0; k < 16; k++) {
      const a = 6.283 * hash(seed, k, 2311),
        r = 42,
        o = { x: at.x - Math.sin(a) * r, z: at.z - Math.cos(a) * r, yaw: a, long: THEIRS },
        y = sample(o.x, o.z);
      if (
        [-1, -0.5, 0, 0.5, 1].every(e => {
          const x = o.x + (Math.cos(a) * e * THEIRS) / 2,
            z = o.z - (Math.sin(a) * e * THEIRS) / 2,
            v = sample(x, z);
          return water(x, z) < v - 0.1 && Math.abs(v - y) < 3 && !g.solid(x, z, 0.3);
        }) &&
        !this.cliff({ x: (at.x + o.x) / 2, z: (at.z + o.z) / 2 })
      )
        return o;
    }
    return null;
  }
  // p: the hunter whose idea it is. Comes back with what hunts.js has as `on`, or null if there is no place for it here.
  begin({ herd, p, seed, kind = 'net', watched = false }) {
    const lead = herd.list.find(b => !b.hid),
      goal = kind === 'cliff' ? this.cliff(lead) : this.#place(lead, seed);
    if (!goal) return null;
    const drive = new Drive({ herd: lead, goal, n: 4, wait: kind === 'cliff' ? 0 : 2 });
    // nobody stands in the water or in a tree
    for (const m of drive.men)
      for (
        let k = 0;
        k < 12 && (water(m.x, m.z) > sample(m.x, m.z) - 0.1 || this.g.solid(m.x, m.z, 0.8));
        k++
      ) {
        m.x += 2.2 * Math.cos(k * 2.4);
        m.z += 2.2 * Math.sin(k * 2.4);
      }
    drive.men.forEach((m, i) => (m.p = i ? this.#neighbour(seed, i) : p));
    const h = {
      kind,
      drive,
      herd,
      watched,
      p,
      name: p.name,
      net: goal.long ? { id: 'net of ' + seed, kind: 'net', ...goal, done: 1, by: p.name } : null,
      hunter: drive.men[0],
      deer: lead,
      all: [...herd.list],
      phase: 'creep',
      says:
        kind === 'cliff'
          ? 'Behind the herd the ground stops. The hunters know it, and the deer know it too, as long as they have time to think.'
          : 'A net hangs between the trees, where deer always run. Two kneel beside it. The others have gone round behind the herd.',
      tired: 0,
      secs: 0,
      done: false,
      got: false,
    };
    this.party = h;
    this.g.roads.works.wait = 0;
    return h;
  }
  end() {
    if (!this.party) return;
    this.party = null;
    this.g.woods.beasts.men = [];
    this.g.roads.works.wait = 0;
  }
  #neighbour(seed, i) {
    const k = Math.floor(hash(seed, i, 2312) * NAMES.length);
    return { id: 9100 + (seed % 97) * 8 + i, name: NAMES[k], folk: 'alone', job: 'hunter', home: null, health: 1, bold: 0.5, born: -20 - 30 * hash(seed, i, 2313), grudge: {}, parents: [], dye: [0, 6, 9, 10, 11, 12, 2, 14][(k + i) % 8], seat: null }; // prettier-ignore
  }
  // Loners.js asks who else is about.
  show(add, world) {
    const h = this.party;
    if (!h) return;
    for (const m of h.drive.men)
      add(world, m.p, {
        x: m.x,
        z: m.z,
        yaw: m.yaw,
        gear: GEAR.spear,
        doing: 'hunter',
        act: m.v > 0.3 ? undefined : h.phase === 'struck' ? (m.blow ? 'fixing-kneeling' : 'idle-subtle') : m.beats ? 'idle-subtle' : 'kneel', // prettier-ignore
        ...(m.blow && m.since < 2 && { fray: 'fight', blow: m.blow }),
      });
  }
  update(dt, playing) {
    const { g } = this,
      { beasts } = g.woods;
    if ((this.wait -= dt) < 0) {
      this.wait = 0.5;
      this.#hung(beasts);
    }
    const h = this.party;
    if (!h) {
      if (playing && (this.look -= dt) < 0) this.#chance();
      return;
    }
    dt = Math.min(dt, 0.1);
    h.secs += dt;
    for (const m of h.drive.men) if (m.blow) m.since += dt;
    if (!h.done) this.#step(dt, h, beasts);
    // whoever is not being watched goes home when there is nobody to see it
    else if (!h.watched && ((h.over = (h.over ?? 0) + dt) > 240 || D(h.hunter, g.st) > 230)) this.end();
  }
  #step(dt, h, beasts) {
    const { drive } = h;
    // they wait until everybody is in place; or until the deer have noticed by themselves
    if (drive.phase === 'wait' && (h.secs > 9 || h.herd.mood === 'flee')) {
      drive.begin();
      h.phase = 'run';
      h.says = 'Now they walk, all in one line, and make all the noise they can.';
    }
    beasts.men = drive.heard.map(m => ({ x: m.x, z: m.z, speed: m.v }));
    if (h.phase === 'struck') {
      if ((h.since += dt) > 14) h.done = true;
      return;
    }
    const was = drive.men.map(m => ({ x: m.x, z: m.z })),
      hit = drive.step(dt, h.all);
    drive.men.forEach((m, i) => this.#ground(m, was[i], dt));
    // the one to look at: whoever is nearest to where it happens
    if (h.phase === 'spent') h.hunter = drive.men.reduce((a, b) => (D(b, h.deer) < D(a, h.deer) ? b : a));
    const stuck = h.all.find(b => !b.fall && (b.held > 0 || b.broken)),
      fell = h.kind === 'cliff' && h.all.find(b => b.fall && b.fell > 5);
    if (stuck && h.phase !== 'spent') {
      h.phase = 'spent';
      h.deer = stuck;
      h.says =
        stuck.held > 0
          ? 'One is in it. It will not hold for long.'
          : 'It went over the edge, and it cannot get up.';
    }
    if (hit) {
      const m = drive.men.reduce((a, b) => (D(b, hit) < D(a, hit) ? b : a));
      Object.assign(m, { v: 0, blow: { name: 'spear-thrust', lands: 0.4 }, since: 0 });
      h.hunter = m;
      beasts.kill(hit);
    }
    if (hit || fell) {
      Object.assign(h, { phase: 'struck', since: 0, got: true, deer: hit ?? fell });
      for (const m of drive.men) m.v = 0;
      h.says = hit
        ? 'It is over. Whoever walked in the line has a share, and whoever knelt by the net, and whoever knotted it.'
        : 'It did not see the edge until it was over it. They will climb down for it together.';
      this.#share(h);
    } else if (drive.phase === 'done' || (h.phase === 'spent' && (h.tries = (h.tries ?? 0) + dt) > 70)) {
      Object.assign(h, { phase: 'lost', done: true });
      h.says =
        'They broke out at the side, all of them, as they do every other time. Somebody rolls up the net.';
      if (h.tries)
        h.says = 'It has torn itself loose, or it lies where nobody can get to it. They stand and look.';
      else if (h.kind === 'cliff') h.says = 'They turned along the edge and were gone. Deer are not fools.';
    }
  }
  // Round the trees, and never into deep water or over the edge themselves.
  #ground(m, was, dt) {
    const y = sample(m.x, m.z);
    if (water(m.x, m.z) > y + 0.9) Object.assign(m, { ...was, v: 0 });
    else if (sample(was.x, was.z) - y > 1.2 * m.v * dt + 0.05) {
      // to what lies at the bottom they climb down, a foot at a time; otherwise they stay up here
      const k = this.party.phase === 'spent' ? 0.12 : 0;
      Object.assign(m, { x: was.x + (m.x - was.x) * k, z: was.z + (m.z - was.z) * k, v: m.v * k });
    }
    for (const o of this.g.woods.beasts.land.trunks(m.x, m.z, 1.2)) {
      const c = D(o, m) || 1;
      if (c < 0.75) {
        m.x = o.x + ((m.x - o.x) / c) * 0.75;
        m.z = o.z + ((m.z - o.z) / c) * 0.75;
      }
    }
    m.y = sample(m.x, m.z);
  }
  // The traveller who was there when it was caught gets something too.
  #share(h) {
    const { st, hint } = this.g;
    if (h.watched || D(h.deer, st) > 45) return;
    st.bag.food += 2;
    hint(`${h.name} cuts you a piece. "You were there. That is how it goes."`, 6);
  }
  // Is there a party out this morning, near enough to come upon and far enough not to have been seen gathering?
  #chance() {
    this.look = 3;
    const { g } = this,
      { st } = g,
      { beasts } = g.woods,
      day = Math.floor(g.date()),
      part = g.date() % 1;
    if (part < 0.1 || part > 0.42 || st.book.drives === day || g.hunts.on || beasts.pack || st.savage) return;
    for (const h of beasts.herds.values()) {
      if (h.mood !== 'graze' || h.alone || h.near < 95 || h.near > 230 || h.list.length < 3) continue;
      const seed = Math.floor(hash(h.i * 31 + day, h.j, 2310) * 1e5);
      if (seed % 100 > 24) continue;
      const o = loneNear(h.x, h.z, 900).find(o => o.kind === 'hunt'),
        p = o && g.edge.loners.who({ o }, 0, g.date());
      if (!p) continue;
      if (this.begin({ herd: h, p, seed, kind: this.cliff(h) ? 'cliff' : 'net' })) {
        st.book.drives = day;
        return;
      }
    }
  }
  // The nets that hang near by, for the deer.
  #hung(beasts) {
    const now = new Map();
    for (const o of this.g.roads.works.near)
      if (o.kind === 'net' && !(o.done < 1)) now.set(o.id, this.nets.get(o.id) ?? { x: o.x, z: o.z, yaw: o.yaw, long: o.long }); // prettier-ignore
    this.nets = now;
    beasts.nets = [...now.values()];
  }

  // ------------------------------------------------------------------ the traveller's own, as craft.js has its plans
  plan() {
    const { g } = this,
      { st } = g,
      yaw = g.facing(),
      x = st.x - Math.sin(yaw) * 2,
      z = st.z - Math.cos(yaw) * 2,
      K = WORKS.net;
    return {
      kind: 'net',
      name: K.name,
      wood: K.wood,
      why: this.#why(x, z, yaw),
      act: () => {
        const o = g.ledger.make({ kind: 'net', x, z, yaw, long: LONG, by: 'you', done: 0, day: Math.floor(g.date()) }); // prettier-ignore
        g.ledger.touch();
        g.roads.works.wait = 0;
        g.hint(
          'A net sees nothing coming by itself. Go round behind the deer, and make them run this way.',
          7,
        );
        return o;
      },
    };
  }
  #why(x, z, yaw) {
    const { g } = this,
      y = sample(x, z);
    if (g.roads.works.near.some(o => o.kind === 'net' && D(o, { x, z }) < LONG))
      return 'There is one here already.';
    for (const e of [-1, -0.5, 0, 0.5, 1]) {
      const X = x + (Math.cos(yaw) * e * LONG) / 2,
        Z = z - (Math.sin(yaw) * e * LONG) / 2,
        v = sample(X, Z);
      if (water(X, Z) > v - 0.1) return 'There is water here.';
      if (Math.abs(v - y) > 3) return 'The ground is too steep.';
      if (g.solid(X, Z, 0.25)) return 'Something is in the way.';
    }
    return null;
  }
  hands(st) {
    const { g } = this;
    return g.roads.works.near
      .filter(o => o.kind === 'net' && o.by === 'you' && o.done >= 1 && D(o, st) < 3)
      .map(o => ({
        d: 1.8,
        label: 'Roll up the net',
        act: () => {
          g.ledger.raze(o.id);
          st.bag.wood += WORKS.net.wood;
          g.ledger.touch();
          g.roads.works.wait = 0;
        },
      }));
  }
}

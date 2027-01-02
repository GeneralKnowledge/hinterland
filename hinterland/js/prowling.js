// The one who goes out alone at night (base/prowls.js), for as long as somebody is there to see it. The simulation has settled at dawn where they mean to go; what
// happens there is settled where it happens. They come across the fields on hands and feet, lie at the edge of the place for a long while, and then go for somebody
// who is still out of doors: anybody, and also whoever is playing. If all doors are shut they find one that is not. Afterwards there is somebody lying there, or somebody
// with three stripes across the face, and whoever has seen it can say so. They can be stopped, too. Whoever turns them over finds a man, and the claw.
//   abroad(b, i)   is that one of the band out and about, so that they are not at the fire?
//   show(add)      their body, while there is one          hands(st, l)   what lies there to be taken
import { GEAR } from 'base/crowd.js';
import { CLAW } from 'base/arms.js';
import { hash } from 'base/random.js';

const { atan2, hypot, floor, min, max } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  SEEN = 230, // metres from the place within which it is played out
  OUT = 0.72, // of the day: from when on that one is missing from the fire
  LAST = 0.95, // and until when they stay away
  EDGE = 42,
  RUN = 9.2;

export class Prowling {
  constructor(g, wild) {
    Object.assign(this, { g, wild, now: null, left: [] });
  }
  get prowls() {
    return this.wild.bands?.prowls;
  }
  // When in the night it comes to it, as a part of the day: another hour each time.
  hour(b) {
    return 0.8 + 0.09 * hash(b.claw.tonight.day, b.claw.i, 1561);
  }
  abroad(b, i) {
    const c = b.claw;
    if (!c?.tonight || b.men[i]?.i !== c.i) return false;
    const u = this.g.date() - c.tonight.day;
    return u > OUT && u < LAST;
  }
  update(dt, playing) {
    const { g, wild, now } = this,
      day = g.date();
    if (!wild.bands || !playing) return;
    if (now) return this.#goes(now, dt, day);
    if ((this.wait = (this.wait ?? 0) - dt) > 0) return;
    this.wait = 1;
    for (const b of wild.bands.list) {
      const t = b.claw?.tonight;
      if (!t || t.done) continue;
      const u = day - t.day,
        n = g.roads.trade.node[t.to],
        at = this.hour(b);
      if (!n || u < at - 0.035 || u > at + 0.01 || D(n, g.st) > SEEN) continue;
      const i = b.men.findIndex(m => m.i === b.claw.i),
        a = atan2(b.x - n.x, b.z - n.z);
      if (i < 0 || b.men[i].out) continue;
      this.now = { b, m: b.men[i], n, at, a, x: n.x + Math.sin(a) * 150, z: n.z + Math.cos(a) * 150, yaw: a, mode: 'comes', t: 0, wind: 0 }; // prettier-ignore
      t.done = true; // from here on it is no longer for the dawn to say
      return;
    }
  }
  get people() {
    return this.g.roads.people;
  }
  // The body in the list of the roads, once it has been drawn.
  body(s) {
    return this.people.list.find(o => o.world === this.wild.world && o.p.m === s.m);
  }
  #goes(s, dt, day) {
    const { g, prowls } = this,
      { st } = g,
      { b, m, n } = s,
      o = this.body(s),
      f = o && this.people.fray.get(o.id);
    if (!wildHas(b, m) || !b.claw || b.claw.i !== m.i) return void (this.now = null); // dead, or gone
    // somebody fights with them, and People moves them; a wound is enough, then it is every man for himself
    if (f && f.mode !== 'back') {
      Object.assign(s, { x: f.x ?? o.x, z: f.z ?? o.z });
      s.hp ??= m.hp;
      if (m.hp < s.hp - 0.05 && f.foe === 'you' && !s.hit) {
        s.hit = true;
        b.claw.hits++;
        if (m.hp > 0.05 && m.hp < 0.6) {
          this.people.fray.delete(o.id);
          s.mode = 'goes';
          prowls.glimpsed(b, n, { name: 'you' });
          g.hint('It lets go of you. A moment later it is over the wall, on hands and feet, and quite silent.', 6); // prettier-ignore
        }
      }
      return;
    }
    s.t += dt;
    s.wind = max(0, s.wind - dt);
    const u = day - (b.claw.tonight?.day ?? floor(day)),
      far = D(s, st),
      go = (x, z, v) => {
        const d = hypot(x - s.x, z - s.z);
        if (d < 0.05) return d;
        const k = min(1, (v * dt) / d);
        s.yaw = atan2(s.x - x, s.z - z);
        s.x += (x - s.x) * k;
        s.z += (z - s.z) * k;
        return d;
      };
    if (s.mode === 'comes') {
      const [x, z] = [n.x + Math.sin(s.a) * EDGE, n.z + Math.cos(s.a) * EDGE];
      if (go(x, z, D(s, { x, z }) > 40 ? 5 : 2.2) < 0.3) s.mode = 'waits';
      if (s.t > 90) s.mode = 'waits';
    } else if (s.mode === 'waits') {
      s.low = 1;
      if (far < 24 && this.#alone(st)) return this.#at(s, 'you');
      if (u < s.at && s.t < 240) return;
      const who = this.#picks(s);
      if (who === 'you') return this.#at(s, who);
      s.low = 0;
      s.mode = who ? 'runs' : 'door';
      s.who = who;
      s.t = 0;
    } else if (s.mode === 'runs') {
      const { o: q } = s.who,
        d = go(q.x, q.z, RUN);
      if (q.dead || s.t > 25) return void (s.mode = 'goes');
      if (d < 3 && !s.wind) s.wind = 0.42;
      if (d < 1.1) this.#strikes(s);
    } else if (s.mode === 'door') {
      // nobody is outside: a house at the edge, and one hears it
      if (go(n.x + Math.sin(s.a) * 14, n.z + Math.cos(s.a) * 14, RUN) > 1 && s.t < 12) return;
      s.mode = 'goes';
      const v = prowls.r();
      if (v < 0.5) {
        prowls.strikes(b, n, v < 0.25 ? 'throat' : 'left');
        g.nature?.strike('roar', { x: s.x, y: g.roads.up(s.x, s.z) + 1, z: s.z, loud: 0.7 });
        if (far < 160) g.hint('A door bangs. Somebody cries out, once. Then something goes over the wall on hands and feet.', 7); // prettier-ignore
      } else prowls.glimpsed(b, n);
    } else {
      s.low = 0;
      go(b.x, b.z, RUN);
      if (far > 170 || s.t > 200) this.now = null;
    }
  }
  // Nobody of the place within a stone's throw of whoever plays, and no fire.
  #alone(st) {
    if (st.out || this.g.inside() || st.savage || this.wild.near) return false;
    return !this.#folk().some(q => D(q.o, st) < 12);
  }
  #folk() {
    return this.g.folk().flatMap(({ people }) => people.list.filter(o => o.world !== this.wild.world && !o.dead && !o.inside && !people.fray.has(o.id) && !o.rides && o.world.age(o.p) >= 18).map(o => ({ o, people }))); // prettier-ignore
  }
  // Whoever is out of doors there, the one who is most by themselves; whoever plays is one of them.
  #picks(s) {
    const l = this.#folk().filter(q => D(q.o, s.n) < 75),
      by = q => min(20, ...l.filter(o => o !== q).map(o => D(o.o, q.o))),
      best = l.map(q => [q, by(q) - 0.2 * D(q.o, s)]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
      { st } = this.g;
    if (D(st, s.n) < 75 && this.#alone(st) && (!best || D(st, s) < D(best.o, s))) return 'you';
    return best;
  }
  #at(s, _who) {
    const o = this.body(s);
    s.low = 0;
    if (!o) return;
    s.mode = 'goes'; // once it is over
    this.people.rouse(o, 'fight', { end: 30 });
    this.g.nature?.strike('roar', { x: s.x, y: o.y + 1, z: s.z, loud: 0.9 });
    this.g.hint('Something comes at you out of the dark, low down, and fast. There is iron on its hand.', 5);
  }
  #strikes(s) {
    const { g, prowls } = this,
      { b, n } = s,
      { o, people } = s.who,
      how = prowls.r() < 0.55 ? 'throat' : 'left',
      real = g.roads.trade.residents.at(n.id)?.find(p => p.name === o.p.name),
      y = o.y + (how === 'throat' ? 1.47 : 1.6) * (o.tall ?? 1),
      dx = (o.x - s.x) / (D(o, s) || 1),
      dz = (o.z - s.z) / (D(o, s) || 1),
      line = people.crowd.solid(o.id)?.line([o.x - dx, y, o.z - dz], [o.x + dx, y, o.z + dz]),
      hit = line && { ...line, fx: dx, fz: dz, edge: true, fast: 14, weight: 1 };
    s.mode = 'goes';
    s.t = 0;
    if (hit) people.brawls?.marks(o, hit, { n: how === 'throat' ? 0.9 : 0.3, weight: 0.8, blunt: false, by: null, off: null }); // prettier-ignore
    if (how === 'throat') {
      o.p.health = 0;
      o.p.dead = g.date();
      people.lie(o.world, o.p, o.x, o.z, g.date(), atan2(dx, dz));
      const l = people.lying.at(-1);
      if (l?.how.p === o.p) {
        l.how.fall = 'front';
        if (hit) people.brawls?.ends(l, hit, o.tall);
      }
    } else o.p.health = min(o.p.health ?? 1, 0.45);
    prowls.strikes(b, n, how, real ? { id: real.id, name: real.name, p: real } : { name: o.p.name });
    g.sound.thud?.(0.5);
    if (D(s, g.st) < 90) g.hint(how === 'throat' ? `It is over before ${o.p.name} can call out. Then it is gone again, on hands and feet.` : `${o.p.name} screams. Something lets go, and is gone over the wall.`, 6); // prettier-ignore
  }
  // Their body: the one of the band it is, on hands and feet, with iron on the right hand.
  show(add) {
    const s = this.now;
    if (!s) return;
    const p = this.wild.person(s.b, s.m),
      d = this.wild.looks(s.b, s.m);
    add(this.wild.world, p, { ...d, x: s.x, z: s.z, yaw: s.yaw, fours: true, low: s.low ? 0.9 : 0, wind: s.wind, claw: true, gear: GEAR.none, exact: true, doing: 'pack', net: { pack: true } }); // prettier-ignore
  }
  // That one is dead by the hand of whoever plays, and somebody has to turn them over.
  killed(b, m, { x, z }, { of }) {
    this.left.push({ x, z, of, band: b.id, i: m.i, day: this.g.date() });
    if (this.now?.m === m) this.now = null;
    this.g.hint(`You turn it over. It is somebody, and the name was ${m.n}. On the right hand there is a strap, and on the strap ${of}.`, 9); // prettier-ignore
  }
  hands(st, l) {
    const whose = o => this.wild.bands?.of(o.band)?.claw;
    // for a while it lies there; or one of them has fetched it
    this.left = this.left.filter(o => this.g.date() - o.day < 3 && (whose(o)?.i ?? o.i) === o.i);
    for (const o of this.left)
      if (D(o, st) < 2.4 && !st.arms.includes(CLAW))
        l.push({ d: 0.3, label: 'Take the claw', act: () => {
          const c = whose(o);
          if (c) c.known = 'lost';
          this.left = this.left.filter(q => q !== o);
          st.arms.push(CLAW);
          this.g.one.play('pick-up', {});
          this.g.hint('You pull the strap off the hand. It fits yours. Whoever is found with such wounds from now on, they will say it was the same thing as before.', 8); // prettier-ignore
        } }); // prettier-ignore
  }
  // What somebody could say who saw whoever is playing do it by night, and did not know them.
  seenAs(st) {
    const claw = st.arms.includes(CLAW),
      { savage } = st;
    if (!savage && !(claw && st.sword === CLAW)) return null;
    return [
      'throat',
      ...(claw ? ['claws'] : []),
      ...(savage ? ['fours'] : []),
      ...(savage && savage.ways.skins > 0.3 ? ['hair'] : []),
    ];
  }
}
const wildHas = (b, m) => b.men.includes(m);

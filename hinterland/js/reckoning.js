// What a band does to somebody, in front of all of them: one of their own who has done wrong, or whoever they have beaten or caught. What it is and why was settled in the
// simulation (b.due, base/folkways.js), and there is an hour for it. Whoever is at the camp then sees it from the beginning to the end, and nothing is skipped: they
// come together, whoever decides says what for, and it is done. Whoever belongs to them can do it with their own hands, or speak against it; anybody at all can
// cut the ropes, and then has all of them to deal with. If nobody was there it has been done by the morning after.
// The young are never there: they are sent into the wood beforehand. What is done with whoever is taken away is told, if at all, and not seen.
//   where(b, i, day, base)   one of the band while it goes on, or null      others(b, day)   somebody who is not one of them      hands(b, st, l)
import { GEAR } from 'base/crowd.js';
import { hash } from 'base/random.js';
import { DAY } from './peoples.js';
import { TIERS } from 'base/trade.js';

const { sin, cos, atan2, hypot, min, max, floor, ceil, sqrt, PI } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  AWAY = 0.3, // of a day that the young stay in the wood afterwards
  COME = 26, // seconds before it begins: they put down what they are at
  SAYS = 7, // for which somebody speaks
  EACH = 2.4, // from one blow to the next
  AFTER = 12,
  RING = 4.6,
  WORDS = {
    all: n => [`Everybody knows what ${n} did. Everybody has one. Then it is over, and nobody speaks of it.`],
    maims: n => [`${n} knows which hand it was. Hold it out.`],
    kills: n => [`There is nothing more to say about ${n}. Look, or do not look.`],
    away: n => [`When the leaves are down you can come back, ${n}. Until then nobody here knows you.`],
    kept: n => [`From today ${n} fetches the water for the one it was done to.`],
  };

export class Reckoning {
  constructor(g, wild) {
    Object.assign(this, { g, wild, now: null });
  }
  get bands() {
    return this.wild.bands;
  }
  #mine(b) {
    const { st } = this.g;
    return !!b.in || st.savage?.id === b.id || (b.own ?? 0) > 0.55;
  }
  update(dt, day, playing) {
    const { g, now } = this;
    if (now) return this.#runs(now, day);
    if (!playing || (this.wait = (this.wait ?? 0) - dt) > 0) return;
    this.wait = 0.5;
    const b = this.bands?.list.find(b => b.due && D(b, g.st) < 60);
    if (!b || b.holds) return;
    const { due } = b,
      s = (day - due.day - due.at) * DAY;
    // they saw it coming a while ago, or it is too late for that now
    if (due.day !== floor(day) || s < -COME || s > 0) return this.#later(b, day);
    const open = this.#open(b, RING + 0.6, 9);
    this.now = {
      b,
      due,
      day,
      t0: day,
      x: open.x,
      z: open.z,
      yaw: open.a,
      men: b.men.filter(m => !m.out && !(due.own && m.i === due.whom.i)),
      done: 0, // how many blows, or whether it has happened
      add: 0,
      n: 0,
    };
    g.hint(due.own ? `They put down what they are at. Something is going to be done about ${due.whom.n}.` : `They have somebody. ${due.whom.n} is led to the open place by the fire, with both hands tied.`, 7); // prettier-ignore
  }
  // Open ground that wide, as near as can be to so far from the fire: nothing built, no tree, no heap. Where there is none, the emptiest there is.
  #open(b, wide, off) {
    const { g } = this,
      beds = this.wild.beds(b),
      yaw = this.wild.yaw(b) + 0.9;
    let best = null;
    for (const d of [0, 2, -2, 4, 6, 9, 12, 16])
      for (let k = 0; k < 16; k++) {
        const a = yaw + (k % 2 ? -1 : 1) * ceil(k / 2) * (PI / 8),
          x = b.x + sin(a) * (off + d),
          z = b.z + cos(a) * (off + d);
        let n = 8 * beds.filter(([X, Z]) => hypot(X - x, Z - z) < wide + 1.7).length;
        for (let i = 0; i < 24 && n < (best?.n ?? 99); i++) {
          const q = i * 2.4,
            r = wide * sqrt((i + 0.5) / 24),
            [X, Z] = [x + sin(q) * r, z + cos(q) * r];
          if (g.solidAt(X, g.roads.up(X, Z) + 0.5, Z)) n++;
        }
        if (!best || n < best.n) best = { x, z, a, n };
        if (!best.n) return best;
      }
    return best;
  }
  // Not today any more: whoever plays has only just come. It waits for tomorrow, so that nobody finds it over who stands there.
  #later(b, day) {
    const u = day - floor(day);
    if (b.due.day < floor(day) || u > b.due.at)
      if (u < 0.52) Object.assign(b.due, { day: floor(day), at: min(0.57, u + 60 / DAY) });
  }
  // Whether the young have been sent into the wood: they see nothing of it, nor what is left of it.
  hides(b, day) {
    return this.now?.b === b || (this.after?.id === b.id && day < this.after.until) || !!b.due;
  }
  // Seconds since they were all there.
  secs(s, day) {
    return (day - s.t0) * DAY - COME + s.add;
  }
  // From when on it is done, and how long that takes.
  #long(s) {
    return SAYS + (s.due.act === 'all' ? s.men.length * EACH : s.due.act === 'away' || s.due.act === 'kept' ? 9 : 7); // prettier-ignore
  }
  #runs(s, day) {
    const { g } = this,
      { b, due } = s,
      t = this.secs(s, day),
      { n } = due.whom,
      hot = g.crowd?.hunted > 0 && D(b, g.st) < 60;
    if (
      (!s.over && b.due !== due) ||
      !this.bands.list.includes(b) ||
      t < -COME - 5 ||
      D(b, g.st) > 140 ||
      (hot && !s.over)
    ) {
      // it has come to blows, or whoever plays has gone: the rest of it is for the morning
      this.now = null;
      return;
    }
    if (t > 0 && !s.said) {
      s.said = true;
      g.hint(`“${WORDS[due.act](n)[0]}”`, 6);
    }
    const body = () => g.roads.people.list.find(o => o.world === this.wild.world && o.p.name === n && o.p.folk === b.id); // prettier-ignore
    if (s.over) {
      if (t > s.over + (due.act === 'away' ? 3 : 1) * AFTER) this.now = null;
      return;
    }
    if (due.act === 'all') {
      const k = max(0, min(s.men.length, floor((t - SAYS) / EACH)));
      while (s.done < k) {
        s.done++;
        this.#blow(body(), s, 0.05);
      }
    }
    if ((due.act === 'maims' || due.act === 'kills') && t > SAYS + 5 && !s.done) {
      s.done = 1;
      this.#cut(body(), s);
    }
    if (t > this.#long(s)) this.#ends(s, t, {});
  }
  #blow(o, s, k) {
    if (!o) return;
    this.g.sound.thud?.(0.5);
    s.hurt = (s.hurt ?? 0) + k;
    // no blow of these kills anybody
    const { m } = o.p,
      full = TIERS[m?.tier ?? 1].hp;
    if (m) m.hp = max(0.3 * full, (m.hp ?? full) - k * full);
  }
  // The blow itself. kills: across the throat, from behind; maims: a finger, on the block.
  #cut(o, s, by = null) {
    const { g } = this,
      { due, b } = s,
      { people } = g.roads,
      kills = due.act === 'kills';
    s.by = by;
    if (o) {
      const [hx, hz] = [sin(s.yaw), cos(s.yaw)],
        y = o.y + (kills ? 1.45 : 0.62) * (o.tall ?? 1) * (kills ? 0.72 : 1),
        line = people.crowd.solid(o.id)?.line([o.x + hx, y, o.z + hz], [o.x - hx, y, o.z - hz]),
        hit = line && { ...line, fx: -hx, fz: -hz, edge: true, fast: 16, weight: 1.1 };
      if (hit) people.brawls?.marks(o, hit, { n: kills ? 0.9 : 0.2, weight: kills ? 1.1 : 0.4, blunt: false, by: null, off: null }); // prettier-ignore
      g.stage.stains?.add(o.x, o.z, kills ? 0.42 : 0.2);
      if (kills) {
        o.p.health = 0;
        o.p.dead = g.date();
        people.lie(o.world, o.p, o.x, o.z, g.date(), s.yaw);
        const l = people.lying.at(-1);
        if (l?.how.p === o.p) l.how.fall = 'behind';
      }
    }
    g.sound.thud?.(0.7);
    const w = kills ? `It is quick. ${due.whom.n} goes over on one side, and somebody lets go of the rope.` : `${due.whom.n} does not cry out until it is done.`; // prettier-ignore
    g.hint(by ? `${w} You have the knife in your hand, and nobody takes it from you.` : w, 6);
    if (by) {
      b.own = min(1, (b.own ?? 0) + 0.2);
      this.wild.wicked(kills ? 0.2 : 0.08);
    }
  }
  #ends(s, t, how) {
    s.over = max(t, 0.01);
    s.spared = !!how.spared;
    this.after = { id: s.b.id, until: this.g.date() + AWAY };
    if (s.b.due === s.due) this.bands.folkways.done(s.b, { ...how, ...(s.by && { by: 'you' }) });
  }

  // ---------------------------------------------------------------- where they are
  // One of the band, or null for whoever is not in it. base: where they would be otherwise.
  where(b, i, day, base) {
    const s = this.now;
    if (s?.b !== b) return null;
    const m = b.men[i],
      t = this.secs(s, day);
    if (s.due.own && m.i === s.due.whom.i) return this.#victim(s, t, base);
    const k = s.men.indexOf(m);
    if (k < 0 || !base) return null;
    s.from ??= new Map();
    if (!s.from.has(m.i)) s.from.set(m.i, { x: base.x, z: base.z });
    const from = s.from.get(m.i);
    if (hypot(from.x - s.x, from.z - s.z) > 70) return null; // too far off to have heard
    const n = s.men.length,
      gap = 0.9, // where whoever plays stands, if they come
      a = s.yaw + gap / 2 + ((k + 0.5) / n) * (2 * PI - gap),
      r = RING + 0.5 * hash(k, 1, 1571);
    let x = s.x + sin(a) * r,
      z = s.z + cos(a) * r,
      more = { act: ['idle-foldarms', 'idle-listening', 'idle-a', 'idle-listening'][k % 4] };
    if (s.over && (s.flees || t > s.over + 3 + k * 0.4)) return null;
    if (s.due.act === 'all' && !s.over) {
      // one after the other goes in, and back
      const u = (t - SAYS - k * EACH) / EACH + 1;
      if (u > 0 && u < 1.6) {
        const q = u < 0.6 ? u / 0.6 : u < 1 ? 1 : 1 - (u - 1) / 0.6;
        x += (s.x - x) * q * (1 - 0.95 / r);
        z += (s.z - z) * q * (1 - 0.95 / r);
        more = u >= 0.6 && u < 1 ? { act: k % 3 ? 'punch-cross' : 'melee-hook' } : {};
      }
    } else if ((s.due.act === 'maims' || s.due.act === 'kills') && k === 0 && !s.by) {
      // whoever decides does it, or whoever they have for that
      const u = min(1, max(0, (t - SAYS) / 3));
      x += (s.x - sin(s.yaw) * 0.75 - x) * u;
      z += (s.z - cos(s.yaw) * 0.75 - z) * u;
      more = u < 1 ? {} : { act: t < SAYS + 5.4 ? 'one-hand-slash-combo' : 'idle-a' };
      more.gear = GEAR.sword;
    } else if (s.due.act === 'away' && t > SAYS) more.turned = PI; // nobody looks after them
    const go = min(1, (t + COME) / max(2, hypot(x - from.x, z - from.z) / 1.5)),
      X = from.x + (x - from.x) * go,
      Z = from.z + (z - from.z) * go,
      { turned = 0, ...o } = more;
    return { x: X, z: Z, yaw: go < 1 ? atan2(from.x - x, from.z - z) : atan2(X - s.x, Z - s.z) + turned, ...(go < 1 ? {} : o), reckons: true }; // prettier-ignore
  }
  // The one it is done to, in the middle.
  #victim(s, t, base) {
    s.vfrom ??= base && hypot(base.x - s.x, base.z - s.z) < 70 ? { x: base.x, z: base.z } : { x: s.x - sin(s.yaw) * 16, z: s.z - cos(s.yaw) * 16 }; // prettier-ignore
    const f = s.vfrom,
      u = min(1, (t + COME) / 20),
      at = { x: f.x + (s.x - f.x) * u, z: f.z + (s.z - f.z) * u },
      { act } = s.due;
    // whoever goes, goes out between two of them, away from the fire
    const away = act === 'away' && t > SAYS && !s.spared;
    if (s.flees || away) {
      const w = s.yaw + 0.9,
        k = s.flees ? (t - s.flees) * 5 : (t - SAYS) * 1.1;
      return { x: s.x + sin(w) * k, z: s.z + cos(w) * k, yaw: w + PI, reckons: true };
    }
    if (u < 1) return { ...at, yaw: atan2(f.x - s.x, f.z - s.z), reckons: true };
    if (act === 'all') {
      const k = (t - SAYS) / EACH,
        hit = k > 0 && !s.over && k % 1 > 0.62;
      return { ...at, yaw: s.yaw + PI + 0.8 * floor(max(0, k)), act: hit ? 'hit-chest' : s.done > 5 ? 'kneel' : 'walk-injured', still: true, reckons: true }; // prettier-ignore
    }
    return { ...at, yaw: s.yaw + PI, act: 'kneel', ...(act === 'maims' && s.done && { act: 'hit-chest' }), reckons: true }; // prettier-ignore
  }
  // Somebody who is not one of them, for as long as they are there: { m, o }, or null.
  other(b, day) {
    const s = this.now;
    // one of their own who has been let go or sent off is not in the band any more
    const gone = s && (s.flees || (s.due.act === 'away' && s.over && !s.spared));
    if (s?.b === b && (!s.due.own || (gone && !b.men.some(m => m.i === s.due.whom.i)))) return s.done && s.due.act === 'kills' ? null : s.over && !gone ? null : { m: { ...s.due.whom, tier: 1 }, o: this.#victim(s, this.secs(s, day), null) }; // prettier-ignore
    // until then they sit tied to a tree at the edge of the camp
    if (b.due && !b.due.own && !b.holds) {
      if (this.tied?.due !== b.due) this.tied = { due: b.due, at: this.#open(b, 1, 16) };
      const { x, z, a } = this.tied.at;
      return { m: { ...b.due.whom, tier: 1 }, o: { x, z, yaw: a, act: 'sit-ground-idle', sit: 1 } }; // prettier-ignore
    }
    return null;
  }

  // ---------------------------------------------------------------- what one can do about it
  hands(b, st, l) {
    const { g } = this,
      s = this.now?.b === b ? this.now : null,
      { due } = b,
      folk = this.bands.folkways;
    if (!due) return;
    const at = s ? s : due.own ? null : this.other(b, g.date())?.o,
      n = due.whom.n;
    if (!at || (s && s.over)) return;
    const d = D(at, st),
      t = s ? this.secs(s, g.date()) : 0,
      before = !s || !s.done || due.act === 'all';
    if (s && t > 0 && this.#mine(b) && d < 3.2 && due.act === 'all' && !s.struck)
      l.push({ d: 0.1, label: `Strike ${n} as well`, act: () => {
        s.struck = true;
        g.one.play('punch-cross', { arms: true });
        this.#blow(g.roads.people.list.find(o => o.p.name === n && o.p.folk === b.id), s, 0.1);
        b.own = min(1, (b.own ?? 0) + 0.12);
        this.wild.wicked(0.05);
        g.hint(`${n} looks at you. You are one of them now, as far as ${n} can see.`, 5);
      } }); // prettier-ignore
    if (s && t > 0 && !s.done && this.#mine(b) && d < 3.2 && (due.act === 'kills' || due.act === 'maims'))
      l.push({ d: 0.1, label: 'Take the knife', act: () => {
        s.done = 1;
        s.by = 'you';
        g.one.play('one-hand-slash-combo', { arms: true });
        this.#cut(g.roads.people.list.find(o => o.p.name === n && o.p.folk === b.id), s, 'you');
      } }); // prettier-ignore
    if (s && before && !s.spoke && t > -COME / 2 && d < 9)
      l.push({ d: 0.4, label: `Speak for ${n}`, act: () => {
        s.spoke = true;
        const a = b.folk?.admire ?? {},
          p = 0.12 + 0.4 * max(0, b.own ?? 0) + (b.in ? 0.15 : 0) + 0.45 * (a.mercy ?? 0) - 0.3 * (a.force ?? 0);
        if (folk.r() < p) {
          this.#ends(s, t, { spared: true, by: 'you' });
          s.flees = due.own ? 0 : t;
          g.hint(`Nobody says anything for a long time. Then somebody unties ${n}, and they go back to what they were at.`, 7); // prettier-ignore
        } else {
          b.own = (b.own ?? 0) - (this.#mine(b) ? 0.05 : 0.15);
          g.hint(this.#mine(b) ? 'They let you finish. Then they go on.' : 'They look at you as if a tree had spoken.', 5); // prettier-ignore
        }
      } }); // prettier-ignore
    if ((due.act === 'kills' || due.act === 'maims') && before && d < 2.4)
      l.push({ d: 0.2, label: `Cut ${n} loose`, act: () => {
        const night = !s && (g.date() % 1 > 0.72 || g.date() % 1 < 0.03);
        g.one.play('pick-up', {});
        if (!s) {
          // tied to a tree at the edge of the camp, long before anybody has come together
          const day = g.date();
          this.now = { b, due, day, t0: day - COME / DAY, x: at.x, z: at.z, yaw: at.yaw, vfrom: at, men: [], done: 0, add: 0, n: 0 }; // prettier-ignore
        }
        this.now.flees = max(t, 0.01);
        this.#ends(this.now, t, { fled: true, by: 'you' });
        b.own = min(b.own ?? 0, night ? -0.1 : -0.7);
        if (night) return g.hint(`${n} rubs both wrists, looks at the sleepers, and is gone.`, 6);
        this.wild.rise(b, `“Run,” you say, and ${n} runs. Now they have only you.`);
      } }); // prettier-ignore
  }
}

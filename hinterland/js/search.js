// Soldiers go from door to door, because somebody is missing, or is said to be hidden there. The whole of it is worked out once, when the order is given: which
// three men go to which house, how long they are in there, who comes out, who does not want them in and what that costs them. After that nobody reckons anything:
// each of them is looked up in a list of places and times (base/track.js), also when nobody is near, and what matters to the world is a list of events.
//   const s = new Search({ homes, men, from, seed, up })
//     homes: [{ id, x, z: the ground before the door, ox, oz: from the house into the street, who: [ids], end, whom }], in the order they are to be searched.
//       end: 'open'    they let them in, and stand before their house meanwhile
//            'hides'   nobody answers. The door is kicked in, and somebody is brought out
//            'struck'  one of them (whom, or the first) stands in the doorway, and is struck down
//            'killed'  ... and does not get up again
//            'found'   whoever is looked for (whom) is there. It ends with that
//     men: ids, three to a squad and the first of all to give the orders; from: [x, z], where they come from and go to
//   s.each(t, f)          f(id, o) for everybody who is to be seen t seconds after the order
//   s.passed(a, b)        what happened between: [{ t, type: 'sentmen' | 'searched' | 'struck' | 'killed' | 'foundher' | 'over', house, who, by }]
//   s.change(id, end, whom)   before its door has been knocked at, it can still turn out otherwise there; what has happened stays as it was
//   s.doors(t)            [{ house, open }], s.heaps(t): [{ house, x, z }], what has been thrown out of the houses
import { Actor, pushed } from 'base/acting.js';
import { Track } from 'base/track.js';
import { hash } from 'base/random.js';

const { hypot, max } = Math;
// Somebody who fell so many seconds ago, as base/acting.js has them: { actor }. how: which way they fell, and how they lie afterwards.
export function lying({ x, z, yaw, name, mirror, then }, secs) {
  const actor = new Actor(name, { x, z, yaw, mirror });
  actor.t = Math.min(secs, actor.long);
  actor.update(0);
  if (secs > actor.long) {
    const more = secs - actor.long;
    actor.now(then);
    actor.t = more;
    actor.update(0);
  }
  return { actor };
}
const SQUAD = 3,
  KNOCK = { act: 'bangs' },
  GUARD = { act: 'idle-subtle', spear: true },
  LONG = 1.25; // how fast they go from one to the next
export class Search {
  constructor({ homes, men, from, seed = 1, reach = 14 }) {
    Object.assign(this, { homes: homes.map(h => ({ ...h })), men, from, seed, reach });
    this.#plan();
  }
  change(id, end, whom) {
    const h = this.homes.find(h => h.id === id);
    Object.assign(h, { end, whom });
    this.#plan();
  }
  #plan() {
    const { homes, men, from, seed } = this,
      q = (h, k) => hash(h.id, k, 2280 + seed),
      squads = [];
    this.tracks = [];
    this.events = [{ t: 0, type: 'sentmen', n: homes.length }];
    this.opens = [];
    this.thrown = [];
    const tell = (t, type, house, more) => this.events.push({ t, type, house, ...more }),
      track = (id, t, x, z) => (this.tracks.push(new Track(id, t, x, z)), this.tracks.at(-1)),
      n = max(1, Math.floor((men.length - 1) / SQUAD));
    for (let k = 0; k < n; k++)
      squads.push(
        men
          .slice(1 + k * SQUAD, 1 + (k + 1) * SQUAD)
          .map((id, i) => track(id, 1.5 * k + 0.6 * i, from[0] + 0.7 * i, from[1] + 0.5 * k)),
      );
    let stop = 1e9;
    for (const h of homes) {
      // whoever is done first, and then whoever is nearest
      const [then, S] = squads
          .map(s => [max(...s.map(m => m.end)) + hypot(s[0].x - h.x, s[0].z - h.z) / LONG, s])
          .sort((a, b) => a[0] - b[0])[0],
        [A, B, C] = S;
      if (then > stop - 6) break;
      const { ox, oz } = h,
        // so far out from the door, and so far beside it
        by = (o, s) => [h.x + ox * o - oz * s, h.z + oz * o + ox * s],
        door = [h.x - ox * 0.9, h.z - oz * 0.9],
        inside = [h.x - ox * 1.6, h.z - oz * 1.6],
        way = (m, o, s) => {
          // along the street, not along the walls
          const [x, z] = by(1.9, s);
          if (hypot(m.x - h.x, m.z - h.z) > 3) m.to(x, z, LONG);
          return m.to(...by(o, s), LONG);
        };
      way(A, 0.1, 0);
      way(B, 0.5, 0.95);
      way(C, 1.5, -1.2);
      const t0 = max(A.end, B.end - 1),
        hard = h.end === 'hides',
        two = h.end === 'struck' || h.end === 'killed';
      tell(t0, 'searched', h.id, { who: S.map(m => m.id) });
      A.till(t0, { at: door }).stay(hard ? 3.2 : 2.2, { ...KNOCK, at: door });
      if (hard) {
        A.stay(1.1, { act: 'kick-front', at: door })
          .stay(1.4, { at: door })
          .stay(1.1, { act: 'kick-front', at: door });
        tell(A.end - 2, 'kicked', h.id, { who: [A.id] });
      }
      const open = A.end - (hard ? 0.4 : 0.2),
        who = h.who.map((id, i) => ({ id, i, m: null })),
        whom = who.find(w => w.id === h.whom) ?? who[0];
      this.opens.push({ t: open, house: h.id });
      let into = open + 0.6;
      if (two && whom) {
        // in the doorway
        const m = (whom.m = track(whom.id, open, ...inside));
        m.to(...by(-0.35, 0), 1.1).stay(2.6, { act: 'talk', at: by(1, 0) });
        A.to(...by(0.75, 0.1), 0.9, { at: door }).till(m.end - 0.35, { act: 'talk', at: door });
        A.stay(0.9, { plays: 'shoves', at: door });
        const hit = m.end,
          dead = h.end === 'killed',
          fell = by(0.35, -0.75);
        tell(hit, 'struck', h.id, { by: A.id, who: whom.id });
        if (dead) {
          // struck once, up again, and at them
          m.stay(0.9, { plays: 'reels', at: by(1, 0) })
            .to(...by(-0.5, 0), 1.2)
            .stay(0.8, { at: by(1, 0) })
            .to(...by(0.05, 0), 1.2);
          A.till(m.end - 0.25, { at: door, spear: true }).stay(1.2, {
            act: 'spear-thrust',
            at: door,
            spear: true,
          });
          tell(m.end + 0.2, 'killed', h.id, { by: A.id, who: whom.id });
        }
        // along the wall, and not on their own floor
        const [ax, az] = [m.x - fell[0], m.z - fell[1]],
          yaw = Math.atan2(-ox, -oz),
          P = pushed(yaw, -ax, -az, true);
        whom.falls = { yaw: P.yaw, name: P.name, mirror: P.mirror, then: dead ? 'lies' : 'curls' };
        whom.fell = m.end;
        whom.dead = dead;
        into = A.end + (dead ? 1.6 : 0.3);
        A.till(into, { at: fell, spear: dead });
      }
      // in, out with whoever lives there, and through their things
      A.till(into, { at: door })
        .to(...by(-0.4, 0), 1.2)
        .to(...inside, 1.2);
      B.till(into + 0.9, { at: door })
        .to(...by(-0.3, 0), 1.2)
        .to(...inside, 1.2);
      const long = 8 + 9 * q(h, 3) + 2 * who.length;
      let side = 1.7;
      for (const w of who) {
        if (w === whom && w.m) continue;
        if (h.end === 'found' && w === whom) continue;
        const kept = hard && w === whom, // they have to be looked for
          m = (w.m = track(w.id, kept ? into + long * 0.6 : open + 1.4 + 1.1 * w.i, ...inside));
        m.to(...by(0.3, 0.1), kept ? 1.6 : 1.1, kept ? { rough: true } : {}).to(
          ...by(1.25 + 0.5 * q(h, w.i), side),
          kept ? 1.5 : 1.1,
          kept ? { rough: true } : {},
        );
        side += 0.75;
      }
      let done = into + long;
      A.gone(done - A.end);
      // some of it lands in the street
      if (q(h, 4) < 0.75) {
        const heap = by(1.1 + 0.4 * q(h, 5), -2 - 0.5 * q(h, 6)),
          near = [heap[0] + ox * 0.5, heap[1] + oz * 0.5];
        A.to(...by(0.4, 0), 1.2, { basket: true }).to(...near, 1.2, { basket: true });
        this.thrown.push({ t: A.end + 0.3, house: h.id, x: heap[0], z: heap[1], k: q(h, 7) });
        A.stay(5 + 3 * q(h, 8), { act: 'searches', at: heap });
      } else A.to(...by(1.4, -0.3), 1.2);
      B.gone(max(1, A.end - B.end - 2.5));
      if (h.end === 'found' && whom) {
        const m = (whom.m = track(whom.id, B.end, ...inside));
        m.to(...by(0.4, 0), 1).to(...by(2.6, 0.2), 1);
        tell(m.end, 'foundher', h.id, { by: B.id, who: whom.id });
        stop = m.end;
        m.stay(3, { at: [A.x, A.z] }).to(...from, 1.1);
        whom.away = true;
      }
      B.to(...by(0.4, 0.2), 1.2).to(...by(1.6, 0.5), 1.2);
      done = max(A.end, B.end);
      // the third keeps an eye on them, and on the street
      C.till(done - 0.5, { ...GUARD, at: who.length ? by(1.4, 1.9) : by(6, 0) });
      B.till(done, { at: by(1.4, 1.9) });
      for (const w of who) {
        const { m } = w;
        if (!m || w.away) continue;
        if (w.dead) m.stay(1e5, { ...w.falls, falls: true, killed: true });
        else if (w.fell) {
          m.till(done + 4, { ...w.falls, falls: true });
          const { actor } = lying({ x: m.x, z: m.z, ...w.falls }, 60);
          actor.now('getsup');
          m.stay(actor.long, { ...w.falls, rises: true });
          actor.t = actor.long;
          m.x = actor.update(0).x;
          m.z = actor.z;
          m.to(...by(0.2, 0), 0.7, { lame: true }).to(...inside, 0.7, { lame: true });
        } else {
          const lost = who.find(o => o.dead);
          m.till(done + 1 + 3 * q(h, 20 + w.i), {
            at: w.i % 2 ? door : [C.x, C.z],
            act:
              hard && w === whom ? 'kneel' : ['idle-foldarms', 'talk', 'idle-subtle'][(w.i + h.who[0]) % 3],
          });
          if (lost) {
            m.to(...by(1.1, -0.62 + (w.i % 2 ? 0.75 : -0.7)), 2);
            m.stay(90 + 60 * q(h, 30 + w.i), { kneel: true, at: [lost.m.x, lost.m.z] });
          } else m.stay(4 + 14 * q(h, 40 + w.i), { at: door, act: 'talk' });
          m.to(...by(0.2, 0), 1).to(...inside, 1);
        }
      }
    }
    // and off again, when there is no more to be done
    let end = 0;
    for (const s of squads)
      for (const m of s) {
        const [x, z] = [m.x, m.z];
        m.to((x + from[0]) / 2, (z + from[1]) / 2, LONG).to(...from, LONG);
        end = max(end, m.end);
      }
    tell(end, 'over');
    this.end = end;
    this.officer = men[0];
    this.events.sort((a, b) => a.t - b.t);
  }
  each(t, f) {
    for (const m of this.tracks) {
      const o = m.at(t);
      if (o) f(m.id, o);
    }
  }
  passed(a, b) {
    return this.events.filter(e => e.t > a && e.t <= b);
  }
  doors(t) {
    return this.homes.map(h => ({ house: h.id, open: this.opens.some(o => o.house === h.id && o.t <= t) }));
  }
  heaps(t) {
    return this.thrown.filter(o => o.t <= t);
  }
}

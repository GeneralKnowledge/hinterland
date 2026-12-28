// The crusade that never gets out of the door. Somebody has a vision about the people above. Others come to believe it; they dig a cathedral, they
// arm themselves, and on the great day they march to the crack in the hill, and there is the outside. Nobody goes out. It must have been somebody's
// fault. This is one warren's own affair and needs no second mountain. Everything is kept in `s.faith`, and every step is an event with its cause.
import { place, cell, far, OPEN } from './rock.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  VISIONS = [
    'the sun is a hole that the people above left open, and somebody has to go up and shut it',
    'the people above are carrying the mountain away, one stone at a time',
    'the people above have the first fire, the big one, and it was stolen',
    'the people above walk about on the roof on purpose',
    'every tree is a nail that the people above have driven into the mountain',
  ],
  SKIES = [
    'It was raining',
    'There was a cow',
    'There was a great deal of sky',
    'The wind moved something',
    'A bird looked at them',
    'It was much too big',
  ],
  LEAST = 13; // as many as it takes for anybody to be listened to

export const BELIEVE = 0.45; // the share of them it takes before they begin to dig

const grown = w => w.own.filter(p => w.grown(p)),
  hall = w => w.room('cathedral')[0];

// Once a day.
export function dawn(w) {
  const { s } = w,
    f = s.faith;
  if (!f) return begin(w);
  const by = s.people.find(p => p.id === f.by),
    l = grown(w),
    here = f.who.map(id => s.people.find(p => p.id === id)).filter(Boolean);
  f.who = here.map(p => p.id);
  if (f.stage === 'over') return w.day - f.ended > 45 ? void (s.faith = null) : undefined;
  if (f.stage === 'war') return feud(w, f);
  if (!by) return lost(w, f);
  spread(w, f, by, l, here);
  if (f.stage === 'word') {
    if (f.who.length > l.length * BELIEVE && f.who.length > 5) {
      if (w.build('cathedral', [f.e])) f.stage = 'dig';
    } else if (w.day - f.day > 25 && f.who.length < l.length * 0.25) lost(w, f);
  } else if (f.stage === 'dig') {
    if (hall(w)) {
      f.stage = 'arm';
      f.armed = w.day;
      f.church = w.event('cathedral', { by: by.id, n: f.who.length, w: 3 }, [f.e]).id;
      for (const p of here) w.feel(p, 0.35, w.find(f.church));
    } else if (!s.works.some(q => q.kind === 'cathedral') && !w.build('cathedral', [f.e])) lost(w, f);
  } else if (f.stage === 'arm') {
    const ready = s.have.blades / Math.max(1, f.who.length);
    if (w.day - f.armed > 5 && (ready > 0.75 || w.day - f.armed > 16) && !w.stranger && !s.battle) {
      f.stage = 'march';
      f.at = s.now + 260; // the bell is rung, and one finishes what one is about
      f.march = w.event('march', { by: by.id, n: f.who.length, w: 3 }, [f.church]).id;
      for (const p of here) if (s.have.blades > 0) ((p.armed = true), s.have.blades--);
    }
  }
}
function begin(w) {
  const { s } = w,
    l = grown(w);
  if (l.length < LEAST || !w.room('forge').length || s.battle || w.day - s.born < 30) return;
  if (Object.values(s.others).some(o => o.war) || w.luck('faith') > 0.025) return;
  // whoever is proud and hot and listens to nobody
  const p = l
    .filter(p => !p.obs && !p.mute)
    .sort((a, b) => b.temper.proud + b.temper.hot + b.long - a.temper.proud - a.temper.hot - a.long)[0];
  if (!p) return;
  const why = [...s.log].reverse().find(e => ['camp', 'comer', 'boarded', 'stolen', 'sunstruck'].includes(e.kind) && w.day - e.day < 40), // prettier-ignore
    what = VISIONS[Math.floor(w.luck('faith') * VISIONS.length)],
    e = w.event('vision', { by: p.id, what, w: 3 }, [why?.id]);
  s.faith = { by: p.id, what, e: e.id, day: w.day, stage: 'word', who: [p.id] };
}
// Whoever likes the one who had it, or has nothing better, or sees that all the others have gone over.
function spread(w, f, by, l, here) {
  const share = here.length / l.length;
  for (const p of l) {
    if (f.who.includes(p.id)) {
      if (f.stage === 'word' && w.tie(p, by) < -0.35) f.who = f.who.filter(id => id !== p.id);
      continue;
    }
    const pull =
      0.05 +
      0.4 * Math.max(-0.2, w.tie(p, by)) +
      0.35 * share +
      0.1 * p.temper.proud +
      0.1 * (1 - w.mood(p)) -
      0.16 * p.temper.curious;
    if (w.luck('faith') < clamp(pull, 0.01, 0.6)) {
      f.who.push(p.id);
      w.like(p, by, 0.15);
      if (f.who.length === 6) w.event('followers', { by: by.id, n: 6, w: 2 }, [f.e]);
    } else if (share > 0.4) w.like(p, by, -0.05); // it is hard to live with
  }
}
function lost(w, f) {
  w.event('forgotten', { by: f.by, w: 2 }, [f.e]);
  Object.assign(f, { stage: 'over', ended: w.day });
}

// ---------------------------------------------------------------- the great day
// Everybody has come as far as the crack, or as many as will.
function sky(w, f) {
  const { s } = w,
    here = f.who.map(id => s.people.find(p => p.id === id)).filter(Boolean),
    by = here.find(p => p.id === f.by) ?? here[0],
    seen = SKIES[Math.floor(w.luck('faith') * SKIES.length)],
    e = w.event('sky', { by: by?.id, what: seen, n: here.length, w: 3 }, [f.march]);
  for (const p of here) w.feel(p, -0.3, e);
  // somebody says aloud that it was not they who stopped first
  const l = grown(w).filter(p => p !== by && p.hp > 0.4),
    foe = l.sort((a, b) => b.temper.hot + b.temper.brave + b.temper.proud - w.tie(b, by) - a.temper.hot - a.temper.brave - a.temper.proud + w.tie(a, by))[0]; // prettier-ignore
  if (!by || !foe || l.length < 6) return lost(w, f);
  const g = w.event('blamed', { by: foe.id, to: by.id, w: 3 }, [e.id]);
  w.like(foe, by, -0.8);
  w.like(by, foe, -0.8);
  // and everybody has to be on one side
  f.sides = [{ by: by.id, who: [] }, { by: foe.id, who: [] }]; // prettier-ignore
  for (const p of grown(w)) {
    const q =
        w.tie(p, by) - w.tie(p, foe) + (f.who.includes(p.id) ? 0.1 : -0.25) + 0.5 * (w.luck('faith') - 0.5),
      i = p === by ? 0 : p === foe ? 1 : f.sides[0].who.length > f.sides[1].who.length + 3 ? 1 : f.sides[1].who.length > f.sides[0].who.length + 3 ? 0 : q > 0 ? 0 : 1; // prettier-ignore
    f.sides[i].who.push(p.id);
  }
  f.stage = 'war';
  f.war = w.event('civil war', { by: by.id, to: foe.id, what: f.sides.map(o => o.who.length).join(' against '), w: 3 }, [g.id]).id; // prettier-ignore
  f.since = w.day;
  f.dead = 0;
  f.fight = { from: s.now, until: s.now + 330 }; // there and then, with everything they had made for somebody else
  for (const p of grown(w)) w.stop(p);
}
const side = (f, p) => (f.stage === 'war' ? f.sides.findIndex(o => o.who.includes(p.id)) : -1);

// ---------------------------------------------------------------- brother against brother
function feud(w, f) {
  const { s } = w,
    [a, b] = f.sides.map(o => o.who.filter(id => s.people.some(p => p.id === id))),
    head = f.sides.find(o => !s.people.some(p => p.id === o.by)),
    all = a.length + b.length,
    days = w.day - f.since;
  if (head || f.dead > all * 0.22 || days > 9 || a.length < 3 || b.length < 3) {
    const e = w.event('made up', { by: f.by, n: f.dead, days: Math.round(days), what: head ? 'headless' : f.dead ? 'tired' : 'dull', w: 3 }, [f.war]); // prettier-ignore
    for (const p of w.own) {
      w.feel(p, 0.3, e);
      for (const o of w.own) if (w.tie(p, o) < -0.1) w.like(p, o, 0.15);
      p.armed && ((p.armed = false), s.have.blades++);
    }
    Object.assign(f, { stage: 'over', ended: w.day, fight: null });
    return;
  }
  if (w.stranger || (days > 1.2 && w.luck('faith') > 0.7)) return;
  f.fight = { from: s.now, until: s.now + 330 };
  for (const p of w.own) if (p.act?.k === 'sleep' && p.rest > 0.25 && side(f, p) >= 0) w.stop(p);
}
// What somebody does about it, instead of its work. True when it has something to do.
export function act(w, p) {
  const { s } = w,
    f = s.faith;
  if (!f || f.stage === 'over' || !w.grown(p)) return false;
  if (f.stage === 'war') return fight(w, p, f);
  if (!f.who.includes(p.id)) return false;
  const by = p.id === f.by,
    church = hall(w);
  if (f.stage === 'march') {
    if (s.now < f.at - 170 && p.fed < 0.35) return false;
    if (s.now > f.at + 90) return sky(w, f), false; // prettier-ignore
    // to the last bend, and then to where one can see it
    const go = s.now < f.at,
      c = w.rock.near(
        s.door + Math.round((go ? 9 : by ? 2 : 3) + (go ? 13 : 8) * w.luck('faith')) * w.DEEP,
        4,
      );
    return c >= 0 && w.go(p, go ? 'muster' : 'behold', c, go ? 12 : 60, { pace: 1.1, yaw: Math.PI });
  }
  // the word is given out at the end of the day, in the hearth to begin with
  if (w.day % 1 < 0.55 || w.day % 1 > 0.72 || (p.sermon ?? 0) > w.day - 0.6) return false;
  const at = church ?? s.rooms[0],
    [x, y, z] = place(at.at),
    i = f.who.indexOf(p.id);
  let c = w.rock.near(cell(x + (by ? 0 : ((i % 7) - 3) * 2), y, z + (church ? (by ? 8 : 4 - 2 * Math.floor(i / 7)) : by ? 4 : -2 - Math.floor(i / 7))), 3); // prettier-ignore
  if (c < 0 || !w.go(p, by ? 'preach' : 'kneel', c, 70 + 30 * w.luck('faith'), { yaw: by ? Math.PI : 0 })) return false; // prettier-ignore
  p.sermon = w.day;
  return true;
}
function fight(w, p, f) {
  const { s } = w,
    i = side(f, p),
    b = f.fight;
  if (i < 0 || !b || s.now < b.from || s.now > b.until || p.hp < 0.2 || p.temper.brave < 0.12) return false;
  const foes = f.sides[1 - i].who.map(id => s.people.find(o => o.id === id)).filter(o => o && (o.hp > 0.12 || w.tie(p, o) < 0) && o.act?.k !== 'lurk'); // prettier-ignore
  if (!foes.length) return false;
  // now and then a pot of powder, from a little way off
  if (w.s.have.powder > 0 && s.now > (f.bang ?? 0) && w.luck('powder') < 0.6) {
    const o = foes.find(o => far(o.at, p.at) > 3 && far(o.at, p.at) < 20);
    if (o && w.hurl(p, w.cellOf(o))) {
      f.bang = s.now + 9 + 45 * w.luck('powder') ** 2;
      return true;
    }
  }
  if (w.fight(p, foes, 0.8)) return true;
  // they meet in the cathedral: it is the only hall that is big enough
  const at = hall(w) ?? s.rooms[0],
    d = far(p.at, at.at);
  if (d < 9) {
    const o = foes.filter(o => far(o.at, at.at) < 12).sort((a, b) => far(a.at, p.at) - far(b.at, p.at))[0];
    const path = o && w.rock.route(p.at, o.at);
    if (path) return w.go(p, 'charge', path[Math.min(path.length - 1, 6)], 0.1, { pace: 1.35 });
    // nobody left to throw it at: then only for the noise of it, where nobody stands
    if (w.s.have.powder > 0 && s.now > (f.bang ?? 0) && w.luck('powder') < 0.4) {
      const to = w.rock.near(at.at + Math.round(18 * (w.luck('powder') - 0.5)) * w.DEEP, 3);
      if (to >= 0 && far(to, p.at) > 6 && !s.people.some(o => far(w.cellOf(o), to) < 6) && w.hurl(p, to)) {
        f.bang = s.now + 14 + 50 * w.luck('powder');
        return true;
      }
    }
    return w.go(p, 'taunt', p.at, 5, { yaw: i ? 0 : Math.PI });
  }
  const c = w.rock.near(at.at + (i ? -5 : 5) * w.DEEP + Math.round(8 * (w.luck('faith') - 0.5)), 4);
  return c >= 0 && w.go(p, 'charge', c, 1, { pace: 1.2 });
}
export function slain(w, p) {
  const f = w.s.faith;
  if (f?.stage === 'war') f.dead++;
  return f?.war;
}
// How many blades they want for it.
export const blades = w => (w.s.faith?.stage === 'arm' ? w.s.faith.who.length : 0);
// How many pots of powder. Nobody thinks of it before there is somebody to go and blow up.
export const powder = w =>
  ['arm', 'war'].includes(w.s.faith?.stage) ? Math.min(12, Math.ceil(w.s.faith.who.length * 0.6)) : 0;
// Whether it is out there fighting now, or would be.
export const fighting = (w, p) => {
  const f = w.s.faith,
    b = f?.stage === 'war' && f.fight;
  return (
    !!b &&
    w.s.now > b.from &&
    w.s.now < b.until &&
    side(f, p) >= 0 &&
    w.grown(p) &&
    p.hp >= 0.2 &&
    p.temper.brave >= 0.12
  );
};
export const sides = side;
// A hall high enough to feel small in, on two rows of pillars that were left standing.
export function nave(rock, c, half) {
  const [x, , z] = place(c);
  return rock.hall(c, half).filter(o => {
    const [a, , b] = place(o),
      u = Math.abs(a - x),
      v = (((b - z) % 5) + 5) % 5;
    return !((u === 5 || u === 6) && (v === 2 || v === 3) && Math.abs(b - z) < 10 && rock.k[o] !== OPEN);
  });
}

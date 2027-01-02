// What a family of a homestead sees for itself that it has to be done, besides what every day brings: a fence after a stormy night, a blade before the harvest, the corn after
// a week without rain; and whoever lives two doors further on, whom one has not spoken to for days. Each is a function* of somebody's day as those in days.js, and gives true if
// there was something. It follows from the date, the sky and the house, so that nothing of it is kept. Why: base/ordinary.js.
import { dry, wet } from 'base/climate.js';
import { task } from 'base/fieldwork.js';
import { hash } from 'base/random.js';

const CALLS = 7, // days between two visits, or about that
  WAITS = 0.03; // of a day: for so long somebody stands before another's door until one of them has time
const sky = P => P.days.seed;
// Once a day for each house: what there is.
function today(P, s) {
  const all = (P.seen ??= new Map());
  let d = all.get(s.h);
  if (!d) {
    const { date, o } = P,
      q = n => hash(o.k * 7 + s.h.i, date, n, 2341),
      storm = wet(date - 1, sky(P)).some(r => r.hard);
    all.set(s.h, (d = { fence: storm && q(1) < 0.6 ? 'wind' : q(2) < 0.05 ? 'old' : null, edge: q(3) < 0.12, looks: q(4) < 0.3 })); // prettier-ignore
  }
  return d;
}
export function* sees(P, s) {
  const { at, o, date } = P,
    d = today(P, s),
    F = o.fields[s.h.i % (o.fields.length || 1)],
    gate = at.fields[s.h.i % (o.fields.length || 1)];
  // before anything else: what is in there would be in the corn by noon
  if (d.fence && s.k === 0) {
    P.for(s, 'fence', d.fence);
    d.fence = null;
    P.to(s, at.wood, 0.004, { act: 'pick-up' });
    yield;
    const [x, z, a] = s.home.pen;
    P.to(s, [x, z, a], 0.03, { act: 'hammer', carry: 'armful' });
    yield;
    return true;
  }
  const job = F && task(o, F, date, hash(o.k + (s.h.i % o.fields.length), date % 97, 1652));
  if (d.edge && job && ['reap', 'plough', 'weed'].includes(job.work) && s.k <= 1 && s.t < 0.25) {
    P.for(s, 'whets', 'season');
    d.edge = false;
    P.to(s, s.home.shed ?? s.home.yard, 0.014, { act: 'whet' });
    yield;
    return true;
  }
  if (d.looks && gate && s.k === 0 && P.f > 0.1 && P.f < 0.5 && s.t > 0.35) {
    const n = dry(date, sky(P));
    P.for(s, 'inspects', n > 5 ? 'dry' : n < 2 ? 'rain' : 'grows');
    d.looks = false;
    P.to(s, gate, 0.012, { yaw: gate[2] });
    yield;
    return true;
  }
  return (yield* helps(P, s)) || (yield* calls(P, s));
}
// Somebody of another house lies ill: one of the neighbours sees to the animals there and splits some wood, in the morning, before their own field.
function* helps(P, s) {
  if (s.helped || s.t > 0.27 || P.farms.age(s.who) < 16 || !P.days.sick) return false;
  const all = (P.helped ??= new Map()),
    ill = [...P.all.values()].find(q => q.h !== s.h && !all.has(q.h) && lies(P, q));
  if (!ill || hash(s.who.id, ill.who.id, 2344) > 0.6) return ((s.helped = true), false);
  all.set(ill.h, s.who.id);
  s.helped = true;
  const { pen, yard } = P.at.plots[ill.h.i],
    of = ill.who.name;
  P.for(s, 'helps', 'ill', { of });
  P.to(s, pen, 0.012, { act: 'scatter', carry: 'bucket' });
  yield;
  P.for(s, 'helps', 'ill', { of });
  P.to(s, yard, 0.02, { act: 'sweep' });
  yield;
  return true;
}
// As days.js has it: whoever stays in bed that day.
function lies(P, q) {
  const bad = P.days.sick(q.who);
  return !!bad?.needs && (bad.lame || bad.fever > 0.6 || P.farms.age(q.who) < 12);
}
// Somebody of another house: they stand there until one of those has done with what they were at, or go home again.
function* calls(P, s) {
  const all = (P.callers ??= new Map()),
    mine = all.get(s.h);
  if (mine && !mine.met && s.t >= mine.t - 0.004 && s.t < mine.until) {
    mine.met = true;
    const [x, z, a] = mine.at,
      q = [x - 1.15 * Math.sin(a), z - 1.15 * Math.cos(a)];
    P.for(s, 'hosts', 'visit', { of: mine.name });
    P.to(s, [...q, a], 0, { act: 'idle-listening' });
    mine.begin = s.t;
    s.t = Math.max(s.t, mine.t) + 0.02;
    yield;
    return true;
  }
  if (s.called || s.t < 0.4 || s.t > 0.55 || hash(s.who.id, P.date, 2342) > 1 / CALLS) return false;
  const { homes } = P.farms.s.at[P.o.id],
    h = homes.filter(h => h !== s.h && h.built >= 1 && !all.has(h) && P.lively(h)).sort((a, b) => hash(a.i, P.date, 2343) - hash(b.i, P.date, 2343))[0]; // prettier-ignore
  s.called = true;
  if (!h) return false;
  const [x, z, a] = P.at.plots[h.i].yard,
    to = h.folk.find(p => P.farms.age(p) > 15 && p.id !== h.mine?.who),
    v = { name: s.who.name, at: [x, z, (a ?? 0) + Math.PI] };
  P.for(s, 'visits', 'friend', { of: to?.name });
  P.to(s, [x, z, a], 0.004, { act: 'idle-subtle' });
  Object.assign(v, { t: s.t, until: s.t + WAITS });
  all.set(h, v);
  yield;
  // one does not wait for ever
  while (!v.met && s.t < v.until) {
    s.t += 0.004;
    yield;
  }
  if (!v.met) return true;
  P.to(s, [x, z, a], 0, { act: 'idle-talking', l: [s.at, s.at] });
  s.t = Math.max(s.t, v.begin) + 0.02;
  yield;
  return true;
}

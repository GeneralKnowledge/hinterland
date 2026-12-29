// What somebody wants done, and what that asks of a thing. Nobody writes down an object here: a need is something people do with some stuff in some
// circumstances, and what a thing has to be able to do for it follows from what the stuff is like. `ask` turns a need into demands, `meets` puts the
// demands to a thing that has been measured.
//   g: half as thick as one of them, in metres. kg: a litre of it (or one of it, where it is counted). l: litres each takes up
import { add } from './form.js';

export const STUFF = {
  apples: { say: 'apples', g: 0.035, kg: 0.6, eaten: 'mice', damp: true },
  turnips: { say: 'turnips', g: 0.045, kg: 0.65, eaten: 'mice' },
  grain: { say: 'grain', g: 0.003, kg: 0.75, eaten: 'mice', damp: true },
  eggs: { say: 'eggs', g: 0.021, kg: 0.6, eaten: 'dogs' },
  salt: { say: 'salt', g: 0.003, kg: 1.1, damp: true },
  hay: { say: 'hay', g: 0.05, kg: 0.07, damp: true },
  firewood: { say: 'firewood', g: 0.045, kg: 0.4, damp: true, long: 0.45 },
  stones: { say: 'stones', g: 0.06, kg: 1.5 },
  water: { say: 'water', g: 0.003, kg: 1, wet: true },
  milk: { say: 'milk', g: 0.003, kg: 1, wet: true, eaten: 'dogs' },
  dye: { say: 'dye', g: 0.003, kg: 1, wet: true },
  live_fish: { say: 'live fish', g: 0.003, kg: 1, wet: true, eaten: 'cats' },
  embers: { say: 'a fire', g: 0.03, kg: 0.4, hot: true },
  hens: { say: 'hens', g: 0.06, kg: 2, alive: true, area: 0.1, tall: 0.38, eaten: 'foxes' },
  geese: { say: 'geese', g: 0.08, kg: 5, alive: true, area: 0.2, tall: 0.6, eaten: 'foxes' },
  rabbits: { say: 'rabbits', g: 0.045, kg: 2, alive: true, area: 0.12, tall: 0.3, eaten: 'foxes' },
  piglets: { say: 'piglets', g: 0.07, kg: 8, alive: true, area: 0.2, tall: 0.42 },
  lamb: { say: 'a sick lamb', g: 0.08, kg: 9, alive: true, area: 0.35, tall: 0.55 },
  baby: { say: 'a baby', g: 0.07, kg: 6, alive: true, area: 0.26, tall: 0.25, open: true, gentle: true },
  fish: { say: 'fish', hung: true, drop: 0.32, each: 0.09, kg: 0.4, eaten: 'cats' },
  herbs: { say: 'herbs', hung: true, drop: 0.3, each: 0.12, kg: 0.2, damp: true },
  washing: { say: 'wet clothes', hung: true, drop: 0.75, each: 0.55, kg: 1.2 },
  skins: { say: 'skins', hung: true, drop: 0.9, each: 0.6, kg: 1.5, eaten: 'dogs', damp: true },
  meat: { say: 'meat', hung: true, drop: 0.45, each: 0.2, kg: 3, eaten: 'dogs' },
  tools: { say: 'tools', hung: true, drop: 0.9, each: 0.16, kg: 1.2, damp: true },
  nets: { say: 'nets', hung: true, drop: 1.0, each: 0.9, kg: 3 },
};
// Who eats it, how high it has to be to be out of their reach, and how that is said.
const FOES = {
  mice: { y: 0.45, say: "where mice can't climb to it" },
  cats: { y: 1.25, say: 'out of the cats’ reach' },
  dogs: { y: 1.1, say: 'out of the dogs’ reach' },
  foxes: { shut: true, say: 'where no fox gets in' },
};
// What is done at a level place.
export const TASKS = {
  sit: { say: 'sit', w: 0.42, d: 0.3, y: [0.34, 0.54], kg: 85, people: true },
  sit_two: { say: 'sit side by side', w: 1.0, d: 0.3, y: [0.36, 0.54], kg: 170, people: true },
  lie: { say: 'sleep', w: 1.75, d: 0.62, y: [0.12, 0.6], kg: 90, people: true },
  chop: { say: 'cut things up standing', w: 0.55, d: 0.4, y: [0.68, 1.0], kg: 60 },
  knead: { say: 'knead and roll', w: 0.95, d: 0.5, y: [0.68, 0.95], kg: 40, close: true },
  eat: { say: 'eat together', w: 1.2, d: 0.65, y: [0.55, 0.85], kg: 50 },
  gut: { say: 'gut fish', w: 0.8, d: 0.4, y: [0.7, 1.0], kg: 30 },
  sell: { say: 'lay out things to sell', w: 1.3, d: 0.6, y: [0.5, 1.0], kg: 50 },
  climb: { say: 'reach up high', w: 0.36, d: 0.26, y: [0.4, 1.0], kg: 90, people: true },
};
// How a thing is to be moved about: how much one can manage, all in all.
export const WAYS = {
  hand: { say: 'by one hand', max: 16 },
  back: { say: 'on one’s back', max: 38 },
  two: { say: 'by two people', max: 85 },
  push: { say: 'by one person over a long way', max: 130 },
  drag: { say: 'dragged over soft ground', max: 160 },
};
// Things that one can't get to with bare hands.
export const REACH = {
  apples_up: { say: 'pick apples', stuff: 'apples', far: 3.4, up: true, holds: 1.2 },
  bucket_down: { say: 'fetch a lost bucket out of a well', far: 3, hook: true, kg: 6 },
  ladle: { say: 'ladle hot dye', stuff: 'dye', far: 1.1, holds: 1.2 },
  coals: { say: 'move glowing embers', stuff: 'embers', far: 1, holds: 1.5, hot: true },
  weed: { say: 'pull weed out of a pond', far: 2.8, comb: true, kg: 5 },
  crabs: { say: 'scoop up crabs from a boat', stuff: 'stones', far: 1.8, holds: 6 },
  roof: { say: 'get snow off a roof', far: 3.2, blade: true, kg: 4 },
};
const no = (a, b) => (a === 1 ? b : `${a} ${b}`);

// need: { do: 'keep' | 'dry' | 'use' | 'move' | 'reach' | 'press' | 'feed', what, much, foe, rain, way, also: another need that the same thing should do }
export function tell(q) {
  const s = STUFF[q.what];
  let t;
  if (q.do === 'keep') t = `keep ${count(q)}`;
  if (q.do === 'dry') t = `hang up ${count(q)}`;
  if (q.do === 'move') t = `carry ${count(q)} ${WAYS[q.way].say}`;
  if (q.do === 'use') t = `have somewhere to ${TASKS[q.what].say}`;
  if (q.do === 'reach') t = REACH[q.what].say;
  if (q.do === 'press') t = `press ${s.say} with the weight of ${q.much} kg`;
  if (q.foe) t += `, ${FOES[q.foe].say}`;
  if (q.rain) t += q.do === 'use' ? ', out of the rain' : ', dry when it rains';
  if (q.also) t += `, and ${tell(q.also)} with the same thing`;
  return t;
}
const count = q => {
  const s = STUFF[q.what];
  if (s.alive) return q.much === 1 ? s.say : `${no(q.much, s.say)}`;
  if (s.hung) return `${s.say}, ${q.much} ${q.much === 1 ? 'piece' : 'at a time'}`;
  if (s.hot) return s.say;
  return `${q.much} litres of ${s.say}`;
};
export const stated = q => {
  const t = tell(q);
  return t[0].toUpperCase() + t.slice(1);
};

// The same as something that happened: 'had to keep 4 hens', 'needed somewhere to sit'.
export const must = q => {
  const t = tell(q);
  return t.startsWith('have ') ? `needed ${t.slice(5)}` : `had to ${t}`;
};
// And as what a thing is for: 'made it to keep 4 hens', 'made it as somewhere to sit'.
export const serves = job => (job.startsWith('have ') ? `as ${job.slice(5)}` : `to ${job}`);

// The demands, each { k, ...how much }, and the bays: the places in the thing where something goes.
export function ask(q) {
  const D = [],
    s = STUFF[q.what],
    foe = FOES[q.foe];
  let bay;
  if (q.do === 'keep' || q.do === 'move' || q.do === 'press') {
    if (s.hung) return ask({ ...q, do: 'dry' });
    if (s.alive) {
      const area = s.area * q.much;
      bay = { kind: 'hold', g: s.g, area, h: s.tall, litres: area * s.tall * 1000, kg: s.kg * q.much, shut: !s.open, alive: true, gentle: s.gentle }; // prettier-ignore
    } else
      bay = {
        kind: 'hold',
        g: s.g,
        litres: q.much,
        kg: s.kg * q.much,
        tight: !!s.wet,
        hot: !!s.hot,
        long: s.long,
        tall: s.tall,
      };
    if (q.do === 'press') Object.assign(bay, { litres: 9, kg: 8, g: 0.02, y0: 0.4 });
    D.push({
      k: 'hold',
      litres: bay.litres,
      g: bay.g,
      shut: !!bay.shut,
      tight: !!bay.tight,
      area: bay.area,
      tall: s.tall,
    });
    if (s.damp && !q.way) D.push({ k: 'ground', y: 0.06 });
    if (s.gentle) D.push({ k: 'open', g: s.g });
    if (!s.hot) D.push({ k: 'mouth', y: 1.75 });
  } else if (q.do === 'dry') {
    bay = { kind: 'hang', m: s.each * q.much, drop: s.drop, kg: s.kg * q.much };
    D.push({ k: 'hang', m: bay.m, drop: s.drop, y: foe?.y ? foe.y - s.drop * 0.2 : 0.12 });
  } else if (q.do === 'use') {
    const t = TASKS[q.what];
    bay = { kind: 'flat', w: t.w, d: t.d, y: t.y, kg: t.kg, close: t.close, people: t.people };
    D.push({ k: 'flat', w: t.w, d: t.d, y: t.y, kg: t.kg, close: t.close, room: t.people ? 0.85 : 0.75 });
    if (!t.people) D.push({ k: 'steady' });
  } else if (q.do === 'reach') {
    const t = REACH[q.what];
    D.push({ k: 'reach', ...t, g: STUFF[t.stuff]?.g, wet: STUFF[t.stuff]?.wet });
    return { bays: [], tool: t, demands: [...D, { k: 'light', kg: 4 }] };
  }
  bay.what = q.what;
  if (foe?.y && q.do !== 'dry') {
    bay.y0 = foe.y;
    D.push({ k: 'above', y: foe.y, who: q.foe });
  }
  if (q.do === 'dry') bay.y0 = foe?.y ? foe.y - s.drop * 0.2 : 0.12;
  if (q.rain) {
    bay.rain = true;
    D.push({ k: 'dry' });
  }
  if (bay.hot) D.push({ k: 'cool' });
  if (q.do === 'press') D.push({ k: 'press', kg: q.much });
  if (q.way) D.push({ k: 'way', way: q.way, kg: bay.kg });
  D.forEach(d => (d.of = 0));
  const bays = [bay];
  if (q.also) {
    const b = ask(q.also);
    b.demands.forEach(d => (d.of = 1));
    bays.push(...b.bays);
    D.push(...b.demands);
  }
  return { bays, demands: D, way: q.way, press: q.do === 'press' ? q.much : 0 };
}

const cm = v => `${Math.round(v * 100)} cm`,
  l = v => `${v < 10 ? v.toFixed(1) : Math.round(v)} litres`;
// Puts the demands to a thing. m: a Measured. Gives [{ k, ok, how (0 not at all, 1 as well as was asked), say, part }], and what it weighs with everything in it.
export function meets({ demands, bays }, m) {
  const out = [],
    say = (k, how, text, more) =>
      out.push({ k, how: Math.max(0, Math.min(1, how)), ok: how >= 0.98, say: text, ...more }),
    place = [], // where each bay turned out to be
    cargo = [];
  for (const d of demands) {
    const b = bays[d.of ?? 0];
    if (d.k === 'hold') {
      const c = m.hold(d.g, { shut: d.shut, tight: d.tight });
      if (!c) {
        say(
          d.k,
          0,
          d.tight ? 'It does not hold water' : d.shut ? 'It can be got out of' : 'Everything falls out',
          { d },
        );
        continue;
      }
      place[d.of] = c;
      let how = c.litres / (d.litres * 0.95);
      if (d.area)
        how = Math.min(
          how,
          ((c.hi[0] - c.lo[0]) * (c.hi[2] - c.lo[2])) / (d.area * 0.9),
          (c.hi[1] - c.lo[1]) / (d.tall * 0.88),
        );
      say(d.k, how, d.area ? `Room for them: ${cm(c.hi[0] - c.lo[0])} by ${cm(c.hi[2] - c.lo[2])}, ${cm(c.hi[1] - c.lo[1])} high` : `Holds ${l(c.litres)}, ${l(d.litres)} needed`, { d, c }); // prettier-ignore
      // one has to be able to put it in and get it out again
      const all = m.hold(d.g, { shut: true });
      if (
        all &&
        all.litres > c.litres * 0.6 &&
        !m.pieces.some(p => p.job === 'lid' || p.job === 'gate' || p.job === 'plunger')
      )
        say('open', 0, 'There is no way in', { d });
      for (const u of [0.3, 0.7])
        for (const v of [0.3, 0.7])
          cargo.push({ at: [c.lo[0] + (c.hi[0] - c.lo[0]) * u, c.floor + 0.03, c.lo[2] + (c.hi[2] - c.lo[2]) * v], kilos: (b.kg * Math.min(1.2, how)) / 4 }); // prettier-ignore
    } else if (d.k === 'flat') {
      const fit = m
          .flats()
          .map(f => {
            const a = Math.max(f.w, f.d),
              e = Math.min(f.w, f.d),
              size = Math.min(1, a / d.w) * Math.min(1, e / d.d) * Math.min(1, f.full / 0.8),
              off = f.y < d.y[0] ? d.y[0] - f.y : f.y > d.y[1] ? f.y - d.y[1] : 0;
            return { f, how: size * Math.max(0, 1 - off / 0.25) * Math.min(1, f.room / d.room) };
          })
          .sort((p, q) => q.how - p.how)[0],
        f = fit?.f;
      if (!f) {
        say(d.k, 0, 'There is nothing level on it', { d });
        continue;
      }
      place[d.of] = { lo: [f.middle[0] - f.w / 2, f.y, f.middle[2] - f.d / 2], hi: [f.middle[0] + f.w / 2, f.y + 0.02, f.middle[2] + f.d / 2], floor: f.y, middle: f.middle }; // prettier-ignore
      say(
        d.k,
        fit.how + 0.03,
        `A level place ${cm(Math.max(f.w, f.d))} by ${cm(Math.min(f.w, f.d))}, ${cm(f.y)} up`,
        { d },
      );
      // somebody sits down near the end, not in the middle
      const [x, z] = f.w >= f.d ? [f.w * 0.36, 0] : [0, f.d * 0.36];
      if (d.kg > 100)
        for (const s of [-0.7, 0.7]) cargo.push({ at: add(f.middle, [x * s, 0.02, z * s]), kilos: d.kg / 2 });
      else cargo.push({ at: add(f.middle, [x * 0.85, 0.02, z * 0.85]), kilos: d.kg });
    } else if (d.k === 'hang') {
      const h = m.hang(d.drop, d.y);
      if (h.m) {
        const X = [0, 1, 2].map(k => h.at.map(v => v[k]));
        place[d.of] = {
          lo: X.map(v => Math.min(...v)),
          hi: X.map(v => Math.max(...v)),
          floor: Math.min(...X[1]) - d.drop,
        };
        const n = Math.min(12, h.at.length);
        for (let i = 0; i < n; i++)
          cargo.push({
            at: add(h.at[Math.floor(((i + 0.5) / n) * h.at.length)], [0, 0.06, 0]),
            kilos: b.kg / n,
          });
      }
      say(d.k, h.m / (d.m * 0.95), h.m ? `${h.m.toFixed(1)} metres to hang things from, ${d.m.toFixed(1)} needed` : 'Nothing can hang freely from it', { d }); // prettier-ignore
    } else if (d.k === 'reach') {
      const r = m.pieces.find(p => p.job === 'shaft'),
        far = r ? Math.max(...m.L.map(b => b.c[1] + b.h[0] * Math.abs(b.a[0][1]))) - 0.1 : 0;
      say(d.k, r ? far / (d.far * (d.up ? 0.55 : 0.95)) : 0, `Reaches ${(far + (d.up ? 1.5 : 0)).toFixed(1)} metres${d.up ? ' up, held at the chest' : ''}`, { d }); // prettier-ignore
      if (d.holds) {
        const c = m.hold(d.g, { tight: d.wet });
        say(
          'hold',
          c ? c.litres / d.holds : 0,
          c ? `Its end holds ${l(c.litres)}, ${l(d.holds)} needed` : 'Its end holds nothing',
          { d },
        );
        if (c) cargo.push({ at: [c.middle[0], c.floor + 0.02, c.middle[2]], kilos: Math.min(d.holds, 4) });
      } else {
        const n = m.pieces.filter(p => p.job === 'tooth').length,
          w = m.pieces.find(p => p.job === 'blade');
        say('end', d.hook ? +(n > 0) : d.comb ? n / 4 : +!!w, d.hook ? 'It has a hook to catch with' : d.comb ? `${n} teeth to catch weed` : 'It has a broad edge', { d }); // prettier-ignore
      }
      if (d.hot) {
        const bad = m.pieces.some(
          p => p.job !== 'shaft' && p.job !== 'lash' && !['iron', 'clay', 'stone'].includes(p.of),
        );
        say('cool', bad ? 0 : 1, bad ? 'Its end would burn' : 'Its end does not burn', { d });
      }
    } else if (d.k === 'light') say(d.k, d.kg / m.kilos, `Weighs ${m.kilos.toFixed(1)} kg`, { d });
    else if (d.k === 'steady') {
      // on nothing but cords it swings when one works at it
      const { deep, by } = m.joins,
        firm =
          m.pieces.some((p, i) => p.form !== 'cord' && deep[i] === 0) ||
          by.some((L, i) => m.pieces[i].form !== 'cord' && deep[i] === 0 && L.length);
      say(d.k, firm ? 1 : 0, firm ? 'It stands firm to work at' : 'It swings when one works at it', { d });
    } else {
      const c = place[d.of];
      if (!c) continue;
      if (d.k === 'above')
        say(
          d.k,
          (c.floor + 0.02) / d.y,
          `${cm(c.floor)} off the ground; ${d.who} are stopped by ${cm(d.y)}`,
          { d },
        );
      if (d.k === 'ground')
        say(
          d.k,
          c.floor > 0.035 ? 1 : 0.4,
          c.floor > 0.035 ? 'Off the damp ground' : 'It lies on the damp ground',
          { d },
        );
      if (d.k === 'mouth')
        say(d.k, d.y / Math.max(d.y, c.floor), `Its bottom is ${cm(c.floor)} up, within an arm’s reach`, {
          d,
        });
      if (d.k === 'open') {
        const shut = m.hold(d.g, { shut: true });
        say(
          d.k,
          shut && shut.litres > 20 ? 0 : 1,
          shut && shut.litres > 20 ? 'It would be shut in' : 'Open, so that one can reach in',
          { d },
        );
      }
      if (d.k === 'dry') {
        const r = m.dry(c.lo, c.hi);
        say(d.k, r / 0.86, `${Math.round(r * 100)}% of it is out of the rain`, { d });
      }
      if (d.k === 'cool') {
        const bad = m.pieces.find((p, i) => ['oak', 'pine', 'hazel', 'drift', 'wicker', 'hide', 'cloth', 'straw', 'cord'].includes(p.of) && m.joins.of[i].some(b => near(b, c, 0.07))); // prettier-ignore
        say(
          d.k,
          bad ? 0 : 1,
          bad ? 'The fire would set it alight' : 'Nothing that burns is close to the fire',
          { d },
        );
      }
      if (d.k === 'press') {
        const beam = m.pieces.find(p => p.job === 'beam'),
          w = m.pieces.filter(p => p.job === 'weight'),
          kg = w.reduce((s, p) => s + p.s[0] * p.s[1] * p.s[2] * 2300, 0);
        if (!beam || !w.length) say(d.k, 0, 'Nothing presses', { d });
        else {
          const x = v => Math.abs(v[0] - beam.pivot[0]),
            f = (kg * x(w[0].c)) / Math.max(0.05, x(c.middle));
          say(
            d.k,
            f / d.kg,
            `${Math.round(kg)} kg of stone at the end of the beam press with ${Math.round(f)} kg`,
            { d },
          );
        }
      }
      if (d.k === 'way') {
        const w = WAYS[d.way],
          all = m.kilos + d.kg,
          wheels = m.pieces.filter(p => p.form === 'wheel').length,
          grip = m.pieces.filter(p => p.job === 'handle' || p.job === 'strap').length,
          on =
            d.way === 'push' ? wheels > 0 : d.way === 'drag' ? m.pieces.some(p => p.job === 'runner') : true;
        say(d.k, on && grip ? w.max / all : 0, !on ? 'It neither rolls nor slides' : !grip ? 'There is nothing to hold it by' : `Weighs ${Math.round(all)} kg full; ${w.max} kg can be managed ${w.say}`, { d }); // prettier-ignore
      }
    }
  }
  const tool = demands.some(d => d.k === 'reach'),
    b = m.bear(cargo),
    loose = m.loose();
  if (loose.length)
    say(
      'joined',
      0,
      `${loose.length} of its pieces ${loose.length > 1 ? 'are' : 'is'} not held by anything`,
      { loose },
    );
  say('strong', b.worst.use > 0 ? 1 / b.worst.use : 1, b.worst.folds ? `Its ${m.pieces[b.worst.i].job} would fold over sideways` : b.worst.use > 1 ? `Its ${m.pieces[b.worst.i].job} breaks under the weight` : `Its weakest piece bears ${b.worst.use < 0.1 ? 'over ten' : (1 / b.worst.use).toFixed(1)} times the load on it`, { i: b.worst.i }); // prettier-ignore
  if (!tool && !demands.some(d => d.way === 'back' || d.way === 'hand')) say('stands', b.tip / 7, b.tip >= 90 ? 'It is dug in or held, and can’t tip over' : b.tip > 0 ? `It tips over only when it leans ${Math.round(b.tip)}°` : 'It falls over', {}); // prettier-ignore
  return {
    list: out,
    works: out.every(o => o.ok),
    how: out.reduce((p, o) => p * o.how, 1),
    place,
    cargo,
    bear: b,
  };
}
const near = (b, c, e) =>
  [0, 1, 2].every(k => {
    const r = [0, 1, 2].reduce((s, j) => s + b.h[j] * Math.abs(b.a[j][k]), 0),
      hi = k === 1 ? c.hi[1] + 0.35 : c.hi[k];
    return b.c[k] + r > c.lo[k] - e && b.c[k] - r < hi + e;
  });

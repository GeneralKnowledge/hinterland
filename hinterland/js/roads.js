// The setting for trade (base/trade.js): which villages, farms and cities there are round the two great cities, and the roads that join them,
// made into one net out of the roads each land has for itself.
import { CITIES, LAKE, RING, shares, ERG, ASHLAR, WEALD } from './lands.js'; // first, because it tells the lands where they lie
import { hash } from 'base/random.js';
import { realm, realmsNear } from 'ashlar/js/realm.js';
import { shire, shiresNear, meresNear, fensNear, fen, copse, brook } from 'weald/js/shire.js';
import { waysNear as woodWays, field as acres } from 'weald/js/land.js';
import { waysNear as sandWays } from 'ashlar/js/land.js';
import { sites as ruins } from 'valley/js/land.js';
import { glade } from 'weald/js/land.js';
import { setting as vale, homes as villages } from 'valley/js/folk.js';
import { partings, NEVER } from 'base/partings.js';
import { sample, out, water, home, firstly, hard, parted, footpath } from './map.js';
import { settle, sites, dens, stood, G as stead } from './steading.js';
import { loneNear } from './lone.js';
import { lead } from './lead.js';
import { settle as lodge, lodged, fresh } from './crossings.js';
import { settle as walls, levelled } from './schoolplots.js';
import { worth } from 'base/worth.js';
import { ranges } from './ranges.js';
import { faiths } from './faiths.js';
import { HAVEN, reaches } from './coast.js';
import { BOATS, GLEANERS, SALTERS, trip } from './harbour/fleet.js';

const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  NAMES = [
    [
      'Ald',
      'Bren',
      'Cor',
      'Dag',
      'Edda',
      'Fenn',
      'Gar',
      'Hild',
      'Isk',
      'Jor',
      'Kett',
      'Lorn',
      'Mard',
      'Nev',
      'Orr',
      'Pell',
      'Rusk',
      'Sig',
      'Tor',
      'Wen',
    ],
    ['a', 'an', 'ek', 'en', 'eth', 'ic', 'ild', 'in', 'is', 'o', 'ow', 'ra', 'ric', 'wen'],
  ];
const cap = s => s[0].toUpperCase() + s.slice(1);
// The two places whose people live in lives/ (village.js), about as many as they are when it begins.
const VILLAGE = { '-1,1:2': { own: true, folk: 35 }, '-1,1:3': { own: true, folk: 27 } };
// Where water runs over a trade road and nobody has laid a bridge yet: the two crossings nearest to Hartholm. { id, x, z, w, dx, dz }, as `over` in
// weald/js/shire.js; net() finds them. All others have one (bridges.js).
export const FORDS = [];
// Once, because the homesteads change the ground they stand on, and whoever looked for a place for them again would find another.
let known = null;
export const net = () => (known ??= draw());
function draw() {
  const places = [],
    lines = home.lines.map((l, i) => ({ way: l.way, king: i === 3 || i === 4 }));
  for (const c of CITIES)
    places.push({
      id: c.id,
      name: cap(c.id),
      kind: 'city',
      x: c.x,
      z: c.z,
      side: c.id === 'meridian' ? 'throne' : 'free',
      r: 370,
      pit: c.pit, // whether there is a house where people box for money (base/pit.js)
      school: c.school, // 'stands': whether there has always been a house that keeps fighters (base/school.js); elsewhere one may begin
    });
  for (const [land, R] of [
    ['sand', realm(0, 1)],
    ['wood', shire(-1, 1)],
  ]) {
    for (const p of R.places)
      places.push({
        id: land + ':' + p.id,
        home: p.id,
        name: cap(p.name),
        kind: 'town',
        land,
        x: p.x,
        z: p.z,
        craft: land === 'sand' ? 'iron' : 'wood',
        r: 130,
        lone: R.set.places[p.id].room < 14, // two or three old ones who want nothing from anybody
        plots: p.plots, // as many houses as the place has a living for (base/worth.js)
        out: Math.max(0, (p.homes?.length ?? 0) - p.plots), // and so many who find none can stay at its edge
        folk: Math.round(4.2 * p.plots),
        ...VILLAGE[p.id],
      });
    for (const l of R.lines) lines.push({ way: l.way });
  }
  for (const h of villages)
    places.push({
      id: 'vale:' + h.id,
      home: h.id,
      name: cap(vale.places[h.id].name),
      kind: 'town',
      land: 'vale',
      x: h.x,
      z: h.z,
      craft: 'wood',
      plots: h.homes.filter(q => !q.out).length,
      out: h.homes.filter(q => q.out).length,
      folk: Math.round(4.2 * h.homes.filter(q => !q.out).length),
      r: 110,
    });
  for (const r of vale.roads) lines.push({ way: r.way });
  // Where lines cross, begin or end, one point of the net. A line is cut wherever another comes to it.
  const points = places.map(p => ({ id: p.id, at: [p.x, p.z], r: p.r })),
    point = q => {
      let b = null,
        e = 1e9;
      for (const p of points) {
        const d = D(p.at, q);
        if (d < p.r && d - p.r < e) {
          e = d - p.r;
          b = p;
        }
      }
      if (!b) points.push((b = { id: 'x' + points.length, at: q, r: 70 }));
      return b;
    };
  for (const l of lines) {
    point(l.way[0]);
    point(l.way.at(-1));
  }
  // The harbour, and the road that leads to it through the forest. After all the others, so that the points of the net have the numbers they had.
  const port = {
    id: HAVEN.id,
    name: HAVEN.name,
    kind: 'town',
    land: 'wood',
    x: HAVEN.x,
    z: HAVEN.z,
    port: true, // it has no craft but the sea (base/ports.js)
    r: 130,
    plots: HAVEN.homes,
    out: 0,
    folk: Math.round(2.6 * HAVEN.homes), // whoever lives off the water, or off those who do
    gives: ['sea'],
  };
  places.push(port);
  points.push({ id: port.id, at: [port.x, port.z], r: port.r });
  const coast = shire(Math.floor(port.x / 2560), Math.floor(port.z / 2560))
    .lines.filter(l => !l.way.some(q => reaches(...q) && water(...q) > sample(...q))) // one of them goes down to the beach and into the sea
    .map(l => ({ way: l.way }));
  for (const l of coast) {
    lines.push(l);
    point(l.way[0]);
    point(l.way.at(-1));
  }
  const roads = [],
    seen = new Set();
  for (const l of lines) {
    let from = null,
      way = [];
    l.way.forEach((q, i) => {
      way.push(q);
      let hit = null,
        e = 1e9;
      for (const p of points) {
        const d = D(p.at, q);
        if (d < (p.id[0] === 'x' && !p.id.includes(':') ? 48 : p.r) && d < e) {
          e = d;
          hit = p;
        }
      }
      if (i === 0 || i === l.way.length - 1) hit = point(q);
      if (!hit) return;
      if (from && hit !== from && way.length > 1) {
        const k = [from.id, hit.id].sort().join() + Math.round(way.length / 6);
        if (!seen.has(k)) {
          seen.add(k);
          roads.push({ a: from.id, b: hit.id, way: [...way], king: l.king });
        }
      }
      from = hit;
      way = [q];
    });
  }
  // Only what can be reached from a city.
  const reach = new Set([CITIES[0].id]);
  for (let k = 0; k < 60; k++)
    for (const r of roads)
      if (reach.has(r.a) || reach.has(r.b)) {
        reach.add(r.a);
        reach.add(r.b);
      }
  const kept = roads.filter(r => reach.has(r.a)),
    towns = places.filter(p => p.kind === 'town' && !p.port && !p.lone && reach.has(p.id));
  const long = w => w.reduce((v, q, i) => v + (i ? D(q, w[i - 1]) : 0), 0),
    dist = from => {
      const d = { [from]: 0 };
      for (let k = 0; k < 60; k++)
        for (const r of kept) {
          const l = (r.long ??= long(r.way));
          if (d[r.a] !== undefined && d[r.a] + l < (d[r.b] ?? 1e9)) d[r.b] = d[r.a] + l;
          if (d[r.b] !== undefined && d[r.b] + l < (d[r.a] ?? 1e9)) d[r.a] = d[r.b] + l;
        }
      return d;
    },
    dm = dist('meridian'),
    dh = dist('hartholm');
  for (const t of [...towns, port]) {
    t.side = dm[t.id] < dh[t.id] ? 'throne' : 'free';
    t.far = Math.min(dm[t.id], dh[t.id]);
  }
  const near = towns
      .filter(t => t.far < 6500)
      .sort((a, b) => a.far - b.far)
      .slice(0, 14),
    nodes = [...places.filter(p => p.kind === 'city' && reach.has(p.id)), ...near, port];
  // who has water with fish in it at the door, and who has salt in the ground
  for (const t of near) {
    t.gives = [];
    if (
      t.land === 'vale' ||
      meresNear(t.x, t.z, 500).length ||
      Math.hypot(t.x - LAKE.x, t.z - LAKE.z) < LAKE.r + 500
    )
      t.gives.push('water');
    if (/salt/i.test(t.name)) t.gives.push('salt');
  }
  // The hamlets that feed each town, as many and as large as it takes and the ground allows, beside the road that leads to it, where the ground is fairly level and dry. A road is cut in two where the way to a farm leaves it.
  const level = (x, z) => {
    const h = sample(x, z);
    let v = 0;
    for (const [a, b] of [
      [14, 0],
      [-14, 0],
      [0, 14],
      [0, -14],
    ])
      v = Math.max(
        v,
        Math.abs(sample(x + a, z + b) - h),
        water(x + a, z + b) > sample(x + a, z + b) - 0.5 ? 99 : 0,
      );
    // a brook that slips through between those
    for (const [a, b] of [
      [0, 0],
      [7, 7],
      [-7, 7],
      [7, -7],
      [-7, -7],
    ])
      if (water(x + a, z + b) > sample(x + a, z + b) - 0.2) v = 99;
    return v;
  };
  // Not where the old stones stand: a homestead needs some sixty metres round about.
  const stones = (x, z) =>
    [...realmsNear(x, z, 200), ...shiresNear(x, z, 200)].some(o =>
      o.ruins.some(q => Math.hypot(q.x - x, q.z - z) < (q.r ?? 12) + 52),
    );
  // Nor across a brook of the forest, which is easily missed because it is narrower than the steps in which the ground is looked at.
  // Nor in a wet hollow, or where people cut through one.
  const across = (x, z) =>
    shares(x, z)[WEALD] > 0.3 && (brook(x, z).d < 34 || fensNear(x, z, 80).some(f => f.short));
  // Nor does a farm's lane leave the road where those on foot are cutting off its bend.
  const bent = q =>
    shares(...q)[WEALD] > 0.3 &&
    fensNear(...q, 220).some(f => f.short && D(q, f.from) + D(q, f.to) < 1.6 * D(f.from, f.to));
  // How many homesteads a piece of land feeds: water near by and level ground help, and the soil is what it is.
  const land = (w, x, z) =>
    Math.round(2 + 11 * Math.min(1, 0.22 * w.water + 0.16 * w.level + 0.8 * hash(x, z, 738) ** 1.7));
  // Nor on the other side of water from the road.
  const wade = (a, b) => Array.from({ length: 12 }, (_, i) => [a[0] + ((b[0] - a[0]) * (i + 1)) / 12, a[1] + ((b[1] - a[1]) * (i + 1)) / 12]).some(q => water(...q) > sample(...q) - 0.15); // prettier-ignore
  for (const t of [...near, port]) {
    let hungry = Math.round((t.port ? 4 : (t.plots ?? 8)) * (1.4 + 0.9 * hash(t.x, t.z, 736))); // so many homesteads can sell what they have there
    for (let f = 0; f < 5 && hungry > 1; f++) {
      let best = null,
        e = 1e9;
      for (let k = 0; k < 90; k++) {
        const l = kept.filter(r => r.a === t.id || r.b === t.id),
          r = l[Math.floor(hash(k, f, 731 + t.x) * l.length)];
        if (!r) break;
        const w = r.a === t.id ? r.way : [...r.way].reverse();
        let want = 260 + 480 * hash(k, f, 732 + t.z),
          i = 1;
        while (i < w.length - 2 && want > 0) {
          want -= D(w[i], w[i - 1]);
          i++;
        }
        if (i < 2 || i > w.length - 3) continue;
        const q = w[i],
          n = w[i + 1],
          L = D(q, n) || 1,
          s = hash(k, f, 733) < 0.5 ? 1 : -1,
          off = 44 + 40 * hash(k, f, 737) ** 2,
          x = q[0] - ((n[1] - q[1]) / L) * off * s,
          z = q[1] + ((n[0] - q[0]) / L) * off * s;
        if (
          nodes.some(
            o => Math.hypot(o.x - x, o.z - z) < (o.kind === 'city' ? 330 : o.kind === 'farm' ? 190 : 200),
          ) ||
          kept.some(o => o.way.some(p => D(p, [x, z]) < (o === r ? 41 : 48))) // nor in the bend of a road, which would go through somebody's garden
        )
          continue;
        const v =
          level(x, z) +
          (shares(x, z)[ERG] > 0.2 ? 50 : 0) +
          0.004 * k +
          (stones(x, z) || across(x, z) || bent(q) || wade(q, [x, z]) ? 50 : 0);
        if (v < e) {
          e = v;
          best = {
            r,
            q,
            x,
            z,
            w: worth(x, z, { height: sample, wet: () => 0, water: fresh }, { r: 40 }).why,
          };
        }
      }
      if (!best || e > 5) continue;
      const id = t.id + ':farm' + f,
        { r, q, x, z } = best,
        i = r.way.indexOf(q);
      kept.splice(
        kept.indexOf(r),
        1,
        { a: r.a, b: id + '+', way: r.way.slice(0, i + 1), king: r.king },
        { a: id + '+', b: r.b, way: r.way.slice(i), king: r.king },
        { a: id + '+', b: id, way: [q, [x + (q[0] - x) * 0.35, z + (q[1] - z) * 0.35]], lane: true },
      );
      nodes.push({
        id,
        name: `a farm by ${t.name}`,
        kind: 'farm',
        land: t.land,
        x,
        z,
        side: t.side,
        to: t.id,
        yaw: Math.atan2(q[0] - x, q[1] - z),
        farms: Math.min(hungry, land(best.w, x, z)),
      });
      hungry -= nodes.at(-1).farms;
    }
  }
  const wet = shire(-1, 1).lines.flatMap(l => l.over).sort((a, b) => Math.hypot(a.x - CITIES[1].x, a.z - CITIES[1].z) - Math.hypot(b.x - CITIES[1].x, b.z - CITIES[1].z)); // prettier-ignore
  for (const o of wet)
    if (FORDS.length < 2 && !FORDS.some(f => Math.hypot(f.x - o.x, f.z - o.z) < 60) && kept.some(r => r.way.some(p => D(p, [o.x, o.z]) < 25)))
      FORDS.push({ ...o, id: 'ab'[FORDS.length] }); // prettier-ignore
  // Deep in the trees, or among the rocks, well away from any road or house, but not so far that they could not get at one.
  const lairs = [];
  for (let k = 0; k < 900 && lairs.length < 26; k++) {
    const t = nodes[k % nodes.length],
      a = hash(k, 1, 734) * 6.283,
      d = 420 + 700 * hash(k, 2, 734),
      x = t.x + Math.sin(a) * d,
      z = t.z + Math.cos(a) * d;
    if (
      nodes.some(o => Math.hypot(o.x - x, o.z - z) < 300) ||
      lairs.some(l => D(l, [x, z]) < 420) ||
      Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 60
    )
      continue;
    let e = 1e9;
    for (const r of kept) for (const p of r.way) e = Math.min(e, D(p, [x, z]));
    if (e < 130 || e > 520 || level(x, z) > 3.2) continue;
    sample(x, z);
    if (shares(x, z)[WEALD] > 0.5 && out.hue < 0.55) continue;
    lairs.push([Math.round(x), Math.round(z)]);
  }
  // Where a fort with farms round it could stand by itself (base/serfs.js): green land, level as far as its fields go, in sight of a road and of no place.
  const seats = [];
  for (let k = 0; k < 1600 && seats.length < 14; k++) {
    const t = nodes[k % nodes.length],
      a = hash(k, 5, 734) * 6.283,
      d = 340 + 800 * hash(k, 6, 734),
      x = Math.round(t.x + Math.sin(a) * d),
      z = Math.round(t.z + Math.cos(a) * d);
    if (
      nodes.some(o => Math.hypot(o.x - x, o.z - z) < (o.kind === 'city' ? 620 : 320)) ||
      lairs.some(l => D(l, [x, z]) < 330) ||
      seats.some(l => D(l, [x, z]) < 420) ||
      Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 110
    )
      continue;
    const w = shares(x, z);
    if (w[ERG] + w[ASHLAR] > 0.1) continue;
    let e = 1e9;
    for (const r of kept) for (const p of r.way) e = Math.min(e, D(p, [x, z]));
    if (e < 85 || e > 340 || loneNear(x, z, 100).length || (w[WEALD] > 0.3 && brook(x, z).d < 75)) continue;
    const y = sample(x, z);
    if (level(x, z) > 2.2 || [0, 1, 2, 3, 4, 5, 6, 7].some(i => { const u = x + 46 * Math.sin(i * 0.785), v = z + 46 * Math.cos(i * 0.785); return Math.abs(sample(u, v) - y) > 5 || level(u, v) > 3.4; })) continue; // prettier-ignore
    seats.push([x, z]);
  }
  // Ways that were there before the farms: the forest's own tracks, the desert's, and the trail to a hut in the trees.
  const trail = o => (o.trail ?? []).slice(1).map((p, i) => [...o.trail[i], ...p]);
  const paths = (x, z, r) => {
    const w = [...shares(x, z)];
    return [...loneNear(x, z, 460).flatMap(trail), ...(w[WEALD] > 0 ? woodWays(x, z, r) : []), ...(w[ASHLAR] > 0 ? sandWays(x, z, r).filter(s => !s[7] || s[8]) : [])]; // prettier-ignore
  };
  // How far it is to the nearest of the valley's ruins: its aqueduct goes right across.
  const old = (x, z) =>
    Math.min(...ruins.map(s => (s.type === 'aqueduct' ? Math.max(Math.abs(z - s.z) - 7, Math.abs(x - s.x) - 420) : Math.hypot(x - s.x, z - s.z) - 0.6 * s.clear))); // prettier-ignore
  // Where people who have gone to live in the wild could have their fire (base/bands.js): where something came down once and the light got in, level,
  // dry, off the roads and out of sight of everybody.
  const glades = [];
  for (let x = -4000; x < 1200; x += 40)
    for (let z = 1600; z < 6400; z += 40) {
      if (glade(x, z) < 0.95 || shares(x, z)[WEALD] < 0.97) continue;
      if (glades.some(l => D(l, [x, z]) < 420)) continue;
      const near = Math.min(...nodes.map(o => Math.hypot(o.x - x, o.z - z)));
      if (near < 430 || near > 2600 || kept.some(r => r.way.some(p => D(p, [x, z]) < 170))) continue;
      const h = sample(x, z);
      let ok = true;
      for (let k = 0; k < 8 && ok; k++) {
        const X = x + 13 * Math.cos(k * 0.7854),
          Z = z + 13 * Math.sin(k * 0.7854),
          y = sample(X, Z);
        ok = Math.abs(y - h) < 2 && out.hue < 0.4 && water(X, Z) < y - 0.3;
      }
      if (ok) glades.push([x, z]);
    }
  // And where those who have nothing to eat could live off the water (base/bands.js): a dry, level place at the rim of a fen, a bog or a mere, as far
  // from everybody as a glade is. [x, z, x and z of the middle of the water]
  const waters = [];
  for (const f of [...fensNear(-1400, 4000, 3400), ...meresNear(-1400, 4000, 3400)])
    for (let a = 0; a < 16; a++) {
      const r = f.r + 14,
        x = Math.round(f.x + r * Math.cos(a * 0.3927)),
        z = Math.round(f.z + r * Math.sin(a * 0.3927)),
        h = sample(x, z),
        near = Math.min(...nodes.map(o => Math.hypot(o.x - x, o.z - z)));
      if (near < 430 || near > 2600 || kept.some(r => r.way.some(p => D(p, [x, z]) < 170))) continue;
      let ok = water(x, z) < h - 0.25;
      for (let k = 0; k < 8 && ok; k++) {
        const X = x + 11 * Math.cos(k * 0.7854),
          Z = z + 11 * Math.sin(k * 0.7854),
          y = sample(X, Z);
        ok = Math.abs(y - h) < 1.6 && water(X, Z) < y - 0.1;
      }
      if (!ok) continue;
      waters.push([x, z, Math.round(f.x), Math.round(f.z)]);
      break;
    }
  dens.push(...lairs);
  // A hamlet is families on ground of their own, or one landlord's. Where a town is large and there is much to sell, somebody has bought out the others
  // more often; never two by one town.
  const farms = nodes.filter(n => n.kind === 'farm'),
    estates = new Map();
  for (const n of farms) {
    const t = nodes.find(q => q.id === n.to),
      v = 0.075 * n.farms + 0.05 * (t.plots ?? 8) - 0.75 * hash(n.x, n.z, 739);
    if (n.farms > 4 && v > 0.35 && v > (estates.get(t.id)?.v ?? 0)) estates.set(t.id, { v, id: n.id });
  }
  const held = new Set([...estates.values()].map(e => e.id));
  settle(farms, kept, { ground: sample, water, old, paths }, n => held.has(n.id), towns);
  for (const o of sites) {
    const n = nodes.find(q => q.id === o.id);
    Object.assign(n, {
      folk: 2 * o.plots.length,
      room: Math.round(4.6 * o.plots.length),
      hands: 2 * o.plots.length,
      size: o.plots.length / 7, // what it brings in, beside an ordinary one
    });
    if (o.estate) n.name = `the estate by ${nodes.find(q => q.id === n.to).name}`;
  }
  // Where roads meet far from everybody, a house beside the road.
  const crossings = lodge(nodes, kept, {
    ground: sample,
    water,
    free: (x, z) =>
      !stones(x, z) &&
      !across(x, z) &&
      old(x, z) > 45 &&
      !loneNear(x, z, 70).length &&
      Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 45 &&
      Math.hypot(x - RING.x, z - RING.z) > RING.wide + 40,
  });
  // And near each great city the house that keeps fighters.
  walls(nodes, kept, {
    ground: sample,
    water,
    free: (x, z) => !stones(x, z) && !across(x, z) && old(x, z) > 12 && !loneNear(x, z, 60).length && CITIES.every(c => Math.hypot(x - c.x, z - c.z) > 330), // prettier-ignore
  });
  // ways through a wet hollow, for whoever is on foot
  const cuts = new Set();
  for (const r of kept)
    r.way.forEach((q, i) => {
      if (i % 4 === 0 && shares(...q)[WEALD] > 0.5)
        for (const f of fensNear(...q, 90)) if (f.short && r.way.some(p => D(p, f.from) < 1)) cuts.add(f);
    });
  const own = apart(kept, old);
  return {
    fords: FORDS,
    cuts: [...[...cuts].map(f => ({ way: f.short })), ...own.cuts], // where whoever is on foot leaves the road and comes back to it further on
    loops: own.loops, // and where the carts do, because it is too steep for them
    crossings,
    glades,
    wet: waters,
    horses: ranges(
      nodes,
      kept.map(r => r.way),
    ), // where wild ones live
    sky: 4, // the calendar begins 300 days before the first day of play (START in peoples.js), the moon on it; it comes round every 8
    sides: {
      throne: { name: 'Meridian', seat: 'meridian', dye: 13, sign: 4, sand: true },
      free: { name: 'Hartholm', seat: 'hartholm', dye: 2, sign: 6 },
    },
    nodes,
    roads: kept,
    lairs,
    seats,
    lead,
    solid: [
      [LAKE.x, LAKE.z, LAKE.r + 20],
      ...meresNear(0, 3000, 6000).map(m => [m.x, m.z, m.r + 14]),
      ...CITIES.map(c => [c.x, c.z, 290]),
    ],
    names: NAMES,
    jobs: true,
    pedlars: true,
    works: true,
    birds: true,
    mail: true,
    tales: true,
    gatefolk: true,
    again: true, // places that emptied before the first day (base/again.js)
    leaks: true,
    needs: true,
    faiths, // what is prayed to in the two cities, for an order that grows out of it (base/sworn.js)
    ports: [{ node: port.id, boats: BOATS, sands: GLEANERS, tables: SALTERS, fire: 1, trip }],
  };
}

// Where carts and feet part (base/partings.js). Looked for last, when everybody has their place, so nothing in the land makes way for it.
function apart(roads, old) {
  const kept = { loops: [], cuts: [] },
    fields = (x, z) => shares(x, z)[WEALD] > 0.3 && acres(x, z) < 3,
    // somebody's ground, or something that stands there
    taken = (x, z) => {
      stead.clear = stead.worn = 0;
      stood(x, z, 0);
      lodged(x, z, 0, stead);
      levelled(x, z, 0, stead);
      if (stead.clear > 0.02 || stead.worn > 0.02) return true;
      if (CITIES.some(c => Math.hypot(x - c.x, z - c.z) < 345) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 24 || Math.hypot(x - RING.x, z - RING.z) < RING.wide + 6) return true; // prettier-ignore
      if (old(x, z) < 7 || loneNear(x, z, 16).length) return true;
      return [...realmsNear(x, z, 120), ...shiresNear(x, z, 120)].some(
        o => o.ruins.some(q => Math.hypot(q.x - x, q.z - z) < (q.hidden ? 62 : (q.r ?? 12) + 5)) || o.places.some(p => Math.hypot(p.x - x, p.z - z) < p.R + 8),
      ); // prettier-ignore
    },
    known = new Map(), // the two of them often ask about the same place
    worse = most => (x, z) => {
      if (hard.k >= most) return NEVER;
      const k = hard.k,
        key = x * 8192 + z;
      let no = known.get(key);
      if (no === undefined) {
        no = water(x, z) > sample(x, z) - 0.25 || fields(x, z) || taken(x, z);
        if (!no && shares(x, z)[WEALD] > 0.3) {
          const f = fen(x, z);
          no = f.f && f.e < f.f.r + 7;
          const c = copse(x, z);
          no ||= c.c && c.e < c.c.r + 5;
        }
        known.set(key, no);
      }
      return no ? NEVER : k;
    },
    [cart, foot] = [worse(4.5), worse(5.5)];
  for (const r of roads) {
    if (r.lane) continue;
    const { loops, cuts } = partings(r.way, { height: firstly, cart, foot });
    for (const l of loops) if (parted(r.way, l)) kept.loops.push({ way: l.way });
    for (const l of cuts) kept.cuts.push({ way: l.way, grass: !footpath(l.way) }); // grass: only trodden (paths.js)
  }
  return kept;
}

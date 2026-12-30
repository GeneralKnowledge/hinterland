// What is heard: the wind, the water, the leaves, the animals and the people, as loud as they are from here.
// base/nature.js plays them; this file says what there is. Until its recordings are there, base/sound.js makes something like them itself.
import { smooth, hash, lerp } from 'base/random.js';
import { Nature } from 'base/nature.js';
import { voices } from '../nerve.js';
import { sample } from '../map.js';
import { ERG, ASHLAR, VERDURE, WEALD, LAKE } from '../land.js';

export function hearing(g) {
  const {
      st,
      body,
      sound,
      weather,
      skies,
      air,
      look,
      ring,
      old,
      folk,
      inside,
      cult,
      crowd,
      grove,
      woods,
      here,
    } = g,
    nature = new Nature(sound),
    scene = { ear: {}, spots: [], calls: {} },
    pick = l => l[Math.floor(Math.random() * l.length)];
  let due = 0,
    shore = null, // the nearest still water, where waves lap and frogs sit
    clock = 0;

  // Where somebody who calls could be just now.
  scene.place = kind => {
    if (kind === 'owl' && woods.wild.caller) return woods.wild.caller;
    if (kind === 'frog') {
      const f = g.smalls.croaker;
      if (f) return f;
    }
    if (kind === 'song' || kind === 'owl') {
      const r = kind === 'owl' ? 110 : 55,
        [t] = grove.tops(st.x, st.z, r, 1);
      return t && Math.hypot(t.x - st.x, t.z - st.z) > (kind === 'owl' ? 30 : 7) ? t : null;
    }
    if (kind === 'wolf') return pick(woods.beasts.pack?.list ?? []);
    const a = Math.random() * 6.283,
      by = kind === 'cricket' ? st : shore;
    if (!by) return null;
    const d = kind === 'cricket' ? 4 + 16 * Math.random() : 9 * Math.random(),
      x = by.x + Math.cos(a) * d,
      z = by.z + Math.sin(a) * d;
    return { x, y: sample(x, z), z };
  };
  // What there is round the traveller, looked at twice a second. deep, room: as frame.js has them.
  function around(deep, room) {
    const { share } = g,
      sun = lerp(g.sky.sun.y, -0.12, g.stage.eclipse), // when it goes dark at noon, birds fall silent and crickets begin
      day = smooth(-0.08, 0.06, sun),
      low = 1 - smooth(0.12, 0.45, sun), // morning and evening, when birds sing most
      dry = 1 - 0.95 * Math.min(1, air.rain * 1.4),
      green = share[VERDURE] + share[WEALD],
      out = !deep && !room,
      year = voices(g.date()),
      down = 1 - smooth(25, 160, g.lift()), // from high up there is only the wind
      spots = [];
    shore = null;
    if (!deep)
      for (const p of folk()) {
        if (room && p !== g.vale) continue;
        for (const s of p.spots()) {
          if (s.kind === 'shore') shore = s;
          else spots.push(s);
        }
        const f = !room && p.homes?.fire;
        if (f) spots.push({ kind: 'fire', x: f[0], y: f[1], z: f[2], loud: Math.min(1, f[3] ?? 1) });
      }
    if (!deep && !room) spots.push(...g.edge.spots()); // the water going over at a mill
    if (out) {
      const dx = st.x - LAKE.x,
        dz = st.z - LAKE.z,
        d = Math.hypot(dx, dz) || 1,
        k = Math.min(1, LAKE.r / d);
      if (d < LAKE.r + 90) shore = { x: LAKE.x + dx * k, y: LAKE.y, z: LAKE.z + dz * k };
      // Voices: the more people are about, the fuller; they come from the middle of them. Two or three make no hum.
      let n = 0,
        x = 0,
        z = 0;
      for (const o of crowd.list)
        if (!o.dead && !o.down && o.d < 60) {
          const w = 1 - o.d / 60;
          n += w;
          x += o.x * w;
          z += o.z * w;
        }
      if (n > 1.5)
        spots.push({
          kind: 'crowd',
          x: x / n,
          y: st.y,
          z: z / n,
          loud: smooth(1.5, 16, n) * (0.4 + 0.6 * day),
        });
    }
    const wood = out ? green * down * (1 - 0.85 * g.sea.near(st.x, st.z)) : 0;
    Object.assign(scene, {
      spots,
      leaves: wood * Math.min(1, 0.3 + 0.7 * look.shade),
      insects: out
        ? (1 - day) *
          dry *
          (1 - g.sea.near(st.x, st.z)) *
          down *
          (green + 0.35 * share[ASHLAR]) *
          (1 - ring.dark) *
          year.insects
        : 0,
      calls: {
        song: wood * day * dry * (0.45 + 0.55 * low) * year.song,
        cricket: out
          ? 0.7 *
            day *
            (1 - low) *
            dry *
            (1 - g.sea.near(st.x, st.z)) *
            down *
            (green + 0.5 * share[ASHLAR]) *
            year.insects
          : 0,
        owl: here(woods) ? wood * share[WEALD] * (1 - day) * dry * year.owl : 0,
        wolf: here(woods) && woods.beasts.pack ? wood * (1 - day) : 0,
        frog: shore ? wood * (1 - smooth(-0.02, 0.12, sun)) * year.croak : 0,
        wave: shore ? down * Math.min(1, 0.35 + 0.65 * skies.now.wind) : 0,
      },
    });
  }
  // Whoever works with a hammer or an axe is heard doing it, each in their own time.
  function work(dt) {
    const was = clock;
    clock += dt;
    for (const o of crowd.list) {
      if (o.d > 75) continue;
      const kind = o.act === 'hammering' ? 'hammer' : /^chop/.test(o.act ?? '') ? 'chop' : null;
      if (!kind || o.dead) continue;
      const own = hash(String(o.id).length, o.p?.born ?? 0, 78),
        beat = (kind === 'hammer' ? 0.85 : 2.1) * (0.9 + 0.3 * own);
      if (Math.floor(was / beat + own) !== Math.floor(clock / beat + own))
        nature.strike(kind, { ...o, loud: 1 });
    }
  }
  function hear(dt, playing, deep, room) {
    let river = 0,
      fall = 0,
      leaves = deep || room ? 0 : Math.min(1, 0.35 + 0.65 * look.shade) * skies.now.wind * (1 - air.dry);
    for (const p of folk()) {
      const s = !deep && p.sound();
      if (s) {
        river = Math.max(river, s.river);
        fall = Math.max(fall, s.fall);
        if (room) leaves = s.leaves;
      }
    }
    if (!deep && !room) {
      const d = Math.max(0, Math.hypot(st.x - LAKE.x, st.z - LAKE.z) - LAKE.r);
      river = Math.max(river, 0.35 / (1 + (d / 14) ** 2));
    }
    if ((due -= dt) < 0) {
      due = 0.5;
      around(deep, room);
    }
    if (playing && !deep && !room && !g.flight.on) work(dt);
    const real = nature.ready;
    if (real) river = fall = leaves = 0;
    const o = g.share[ERG] > 0.5 ? old.odd() : 0,
      green = 0.12 + 0.24 * skies.now.wind,
      still = 1 - 0.85 * ring.calm,
      wet = air.rain * (1 + 0.8 * air.wild),
      high = smooth(30, 400, g.lift());
    sound.outdoors({
      river,
      fall,
      leaves,
      rain: real || inside() ? 0 : wet,
      ...g.sea.heard(deep ? 0 : inside() ? 0.25 : 1),
    });
    Object.assign(scene.ear, { x: g.eye.x, y: g.eye.y, z: g.eye.z, yaw: g.eye.yaw });
    nature.update(dt, {
      ...scene,
      wind: Math.min(1, Math.max(air.dry * air.gust + (1 - air.dry) * skies.now.wind, high) * still),
      open: deep || room ? 0 : Math.max(high, 1 - 0.55 * look.shade),
      rain: inside() ? 0 : Math.min(1, 0.6 * wet),
      inside: room || deep ? 0 : look.inside,
    });
    sound.burn(g.flight.on ? 0 : 0.8 * (g.fight.lit ?? 0));
    sound.update({
      gust: Math.max((air.gust * air.dry + green * (1 - air.dry)) * still, 0.8 * ring.roar),
      storm: Math.max(Math.max(air.storm, air.roar * 0.8) * still, 0.55 * ring.roar ** 2),
      inside: look.inside,
      bed: real ? 0.13 + 0.25 * air.dry : 1,
      slide: air.dry * body.slide * Math.min(1, Math.hypot(body.vx, body.vz) / 3),
      hum:
        air.dry * body.slide * 0.8 +
        (old.on ? old.hum(g.clock) * g.share[ERG] : 0) +
        0.55 * (inside() ? 0 : ring.calm),
      high: air.dry > 0.5 ? smooth(-6, 10, st.y - sample(st.x + 40, st.z + 40)) : 0.3,
    });
    if (playing && !cult.here && !weather.now && air.storm < 0.1 && ring.dark < 0.3)
      sound.quiet(dt * Math.min(g.rate, 3), o);
  }
  return { hear, nature };
}

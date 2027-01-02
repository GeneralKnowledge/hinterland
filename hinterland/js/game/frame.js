// One frame of the game, from the hour down to the picture. Everything that moves by itself is moved from here, in this order.
import { meet } from 'base/meet.js';
import { smooth } from 'base/random.js';
import { eclipses } from 'base/moon.js';
import { spare } from 'base/spare.js';
import { clock as dunes } from '../map.js';
import { VERDURE, ERG, LAKE } from '../lands.js';
import { level, DAY } from '../peoples.js';

export function frame(g) {
  const {
      stage,
      st,
      body,
      prints,
      scatter,
      air,
      look,
      ways,
      ring,
      old,
      vale,
      standing,
      craft,
      errands,
      quality,
    } = g,
    { folk, inside, date, cult } = g,
    { sky, eye, U } = stage;
  let clock = 0, // seconds since the page was opened
    rate = 1, // how fast time goes by: faster for somebody who rests
    fresh = false, // the next picture has to be complete
    lit = 0.02,
    hour = null; // the time the sky shows
  const moonlit = d => {
    sky.place(d + 0.8);
    return sky.moon.y > 0.35 && sky.moonBright > 0.45;
  };
  function nightWalk(on) {
    if (!on) st.night = null;
    else if (st.night === null) {
      let d = Math.floor(st.T);
      for (let i = 0; i < 9 && !moonlit(d); i++) d++;
      st.night = d;
    }
  } // the sky stays at night while everything else goes on
  // Whether the sun or the moon is covered now, by the sky of this game.
  let cycle = null,
    of = null,
    told = null,
    asked = null; // seconds since somebody asked for one from the menu
  function shade(now, dt) {
    if (of !== st.seed) cycle = eclipses((of = st.seed));
    const o = cycle.at(now),
      day = Math.floor(now);
    if (asked !== null) {
      asked += dt;
      o.sun = Math.max(o.sun, smooth(0, 25, asked) * (1 - smooth(75, 100, asked)));
      if (asked > 100) asked = null;
      return o;
    }
    if (o.sun > 0.25 && told !== day && g.shell.playing && !inside()) {
      told = day;
      g.hint('The light is going, and it is not the clouds.', 6);
    }
    return o;
  }
  function skyTime(dt) {
    const want = st.night === null ? st.T : st.night + 0.8 + 0.05 * Math.sin(st.T * 6.28318);
    if (hour === null || dt === 0 || Math.abs(want - hour) < 0.004) return (hour = want);
    let from = Math.floor(want) + hour - Math.floor(hour);
    if (from > want + 0.004) from -= 1;
    return (hour =
      from + Math.max(Math.min(want - from, dt * 0.004), (want - from) * (1 - Math.exp(-dt * 1.1)))); // always forwards, through at most one day
  }
  function update(dt) {
    const resting = g.shell.hands.resting,
      playing = g.shell.playing;
    clock += dt;
    rate += ((resting && !cult.kneeling ? 70 : 1) - rate) * (1 - Math.exp(-dt * 0.9));
    st.T += (dt * rate) / DAY;
    dunes.T = stage.clip.lv[0].T;
    // What is made in the background shares this much; there is no hurry unless time flies, and none at all to be saved where nobody plays or a film is made.
    spare.begin(
      !dt || !playing || stage.patience || globalThis.BASE_TEST
        ? Infinity
        : rate > 3
          ? 12
          : stage.size.ms > 20
            ? 2.5
            : 4,
    ); // less for one that is late already
    spare.thrifty = !!dt && playing && !stage.patience && !globalThis.BASE_TEST;
    spare.takes(() => {
      if (g.living.settle(dt && playing ? 2.5 : 4)) g.living.advance(g.date(), 12);
    }); // first what is left of the past of places nobody has been to yet
    if (playing) {
      st.played += dt;
      g.walk(dt);
      g.within(dt);
      g.teach(dt);
    }
    g.paths.update(dt, playing);
    g.ruts.update(dt);
    g.finds.update(dt);
    g.wake(dt);
    const felt = old.on
        ? old.step(dt, {
            playing: playing && !g.flight.on,
            inside: g.share[ERG] > 0.5,
            sky,
            storm: air.storm,
          })
        : 0,
      { deep } = old,
      now = deep?.sky ? 4.82 : skyTime(dt),
      room = vale.rooms.now;
    U.uTime.value = clock % 3600;
    if (deep?.sky) stage.spin = clock * 0.02;
    ring.update(inside() ? 0 : dt * Math.min(rate, 2), {
      playing: playing && !inside() && rate < 3,
      lift: g.flight.lift,
    });
    const dark = shade(now, dt);
    sky.red = dark.moon;
    g.snow.sky(dt);
    air.update(dt, {
      covered: dark.sun,
      rate,
      now,
      playing,
      room: inside() ? 1 : body.room,
      share: g.share,
      canopy: look.shade,
      level: g.share[VERDURE] > 0.5 ? level(Math.min(st.z, LAKE.z - 200)) + 2 : st.y + 1 - g.flight.lift,
    });
    g.snow.update(dt, { inside: inside(), rate });
    g.ice.update(dt);
    g.sea.update(dt, { rate });
    if (g.flight.on) {
      const h = g.flight.lift,
        k = smooth(20, 900, h);
      U.uHaze.value = 1 / ((1 / U.uHaze.value) * (1 - k) + Math.max(1 / U.uHaze.value, 40000) * k);
      U.uMist.value.x /= 1 + h / 150;
    }
    U.uCover.value.y = Math.max(1200, eye.y + 900); // the higher, the further one sees; and the clouds stay overhead
    if (playing) standing.fade(dt / DAY);
    look.inside += (body.room - look.inside) * (1 - Math.exp(-dt / 1.1));
    look.sit += ((resting || g.life.sits ? 1 : 0) - look.sit) * (1 - Math.exp(-dt * 2.2));
    body.dip *= Math.exp(-dt * 5);
    g.shell.hands.poll(dt);
    look.since += dt;
    const shake = 0.45 * ring.roar + air.roar * (body.room ? 0.2 : 1) + felt;
    eye.x = st.x;
    eye.z = st.z;
    const seat = g.life.chair;
    if (seat)
      look.low = 0.88 - (seat.y - st.y); // one sits higher than one kneels
    else if (resting || look.sit < 0.05) look.low = 0.78;
    eye.y =
      st.y +
      1.68 -
      body.dip -
      look.sit * look.low -
      body.low * 0.82 +
      Math.abs(Math.sin(body.bob)) * 0.045 -
      body.slide * 0.1 +
      g.horses.eye;
    if (st.savage) eye.y -= 0.7 * smooth(2, 5, Math.hypot(body.vx, body.vz)); // down on one's hands
    eye.yaw = st.yaw + shake * 0.0022 * Math.sin(clock * 23);
    eye.pitch = st.pitch + shake * 0.0022 * Math.sin(clock * 31 + 1);
    eye.roll =
      Math.sin(body.bob) * 0.0016 +
      shake * 0.003 * Math.sin(clock * 17) +
      (air.weather.held ? 0.22 * Math.sin(clock * 1.3) : 0);
    if (g.flight.on) g.aloft(dt);
    else g.figure(dt);
    // at a table the words would stand before whoever sits there: on a wide screen one looks a little lower
    if (seat && !st.first && innerWidth > innerHeight) eye.pitch -= 0.27 * look.sit;
    if (stage.looks) Object.assign(eye, stage.looks); // a film holds the camera, and the traveller is somewhere else
    if (!st.first && !g.flight.on) {
      eye.yaw += shake * 0.0015 * Math.sin(clock * 23);
      eye.pitch += shake * 0.0015 * Math.sin(clock * 31 + 1);
      eye.roll = shake * 0.002 * Math.sin(clock * 17);
    }
    if (!inside() && !g.flight.on)
      g.indoors.update(dt, st, { day: Math.max(0.04, Math.min(1, sky.sun.y * 4)) });
    g.friends?.step(dt, playing);
    const v = Math.hypot(body.vx, body.vz),
      how = {
        day: date(),
        playing,
        rate,
        mist: air.mist,
        v,
        calm: sky.sun.y > 0 ? (1 - 0.8 * air.rain) * (1 - 0.9 * stage.eclipse) : 0.1,
      };
    if (playing && !g.flight.on && !inside()) errands.update(dt);
    if (!inside()) g.skins.update(dt);
    if (!inside() && playing) g.hound.update(dt);
    if (playing) g.breeding.update(dt);
    if (!inside()) g.angling.update(dt, { ...how, playing: playing && !g.flight.on, rain: air.rain });
    if (!inside()) g.life.update(dt, { ...how, playing: playing && !g.flight.on, rain: air.rain });
    if (playing && !inside()) g.creed.update();
    if (playing && !inside()) g.feastday.hears();
    if (playing && !inside()) (g.along.update(dt), g.following.update(dt));
    g.crows.update(dt * Math.min(rate, 4), how);
    g.starlings.update(dt * Math.min(rate, 4), how);
    g.hawks.update(dt * Math.min(rate, 4), how);
    g.songbirds.update(dt * Math.min(rate, 4), how);
    g.pets.update(Math.min(dt * rate, 0.2));
    g.letters.update(dt);
    g.offices.update(dt);
    g.pigeons.update(dt * Math.min(rate, 4), how);
    g.journeys.update(dt * Math.min(rate, 4), dt, how);
    g.vultures.update(dt * Math.min(rate, 4), how);
    g.grouse.update(dt * Math.min(rate, 4), how);
    g.outcasts.update(dt, playing && !g.flight.on && (!inside() || !!g.caves.lodgers.now));
    g.law.update(dt, playing && !g.flight.on && !inside());
    g.thieving.update(dt, playing && !g.flight.on && !inside());
    g.corners.update();
    g.waifs.update(dt, playing && !g.flight.on && !inside());
    g.company.update(dt, playing && !g.flight.on && !inside());
    g.wild.update(dt, { ...how, playing: playing && !g.flight.on && !inside() });
    craft.update(dt, { day: how.day, playing: playing && !g.flight.on && !inside() });
    g.sores.update(dt, { playing });
    g.wants.update(dt, { playing: playing && !g.flight.on, v, rate });
    g.ownroom.update(dt, { playing: playing && !g.flight.on && !inside() });
    g.cabinet.update(dt, { playing: playing && !g.flight.on && !inside() });
    g.traps.update(dt, { playing: playing && !g.flight.on && !inside() });
    g.bounties.update(dt, { playing: playing && !g.flight.on && !inside() });
    g.evening.update(dt, { playing: playing && !g.flight.on && !inside(), rate });
    g.hunts.update(dt * Math.min(rate, 3));
    g.drives.update(dt * Math.min(rate, 3), playing && !g.flight.on && !inside());
    g.quarry.update(dt, { playing: playing && !g.flight.on && !inside() });
    for (const p of folk())
      if (!deep && (!room || p === vale)) p.update(dt, g.flight.on ? { ...how, playing: false } : how);
    if (deep || room || g.flight.lift > 250) {
      g.horses.hide();
      g.happens.hide();
      g.yard.hide();
      g.smalls.hide();
      g.shoals.hide();
      g.rovers.hide();
      g.ibex.hide();
      g.marmots.hide();
      g.seals.hide();
      g.nests.hide();
      g.herons.hide();
      g.fowl.hide();
      g.beavers.hide();
      g.bees.hide();
      g.butterflies.hide();
      // but the cat by the fire is there to be seen
      g.pets.draw();
    } else {
      g.happens.step(dt * Math.min(rate, 3));
      g.encounters.step(dt * Math.min(rate, 3));
      g.haulage.update(dt * Math.min(rate, 3));
      g.horses.update(dt * Math.min(rate, 3), v);
      g.yard.update(dt * Math.min(rate, 3), v);
      g.smalls.update(dt * Math.min(rate, 3), st, v, g.thieving.creeping);
      g.shoals.step(dt * Math.min(rate, 3), v);
      g.rovers.step(dt * Math.min(rate, 3), v);
      g.ibex.step(dt * Math.min(rate, 3), v);
      g.marmots.step(dt * Math.min(rate, 3), v);
      g.seals.step(dt * Math.min(rate, 3), g.flight.on ? 0 : v);
      g.nests.step(dt * Math.min(rate, 3));
      g.treetops.step(dt);
      g.underwater.step(dt);
      g.herons.step(dt * Math.min(rate, 3), v);
      g.fowl.step(dt * Math.min(rate, 3), v);
      g.beavers.step(dt * Math.min(rate, 3));
      g.bees.update(dt * Math.min(rate, 3), st, v);
      g.butterflies.update(dt * Math.min(rate, 3), st, v, g.thieving.creeping);
      g.shore.update(Math.min(dt * rate, 0.2));
      g.roosts.update(Math.min(dt * rate, 0.2));
      // and what they all make of one another
      meet(
        [g.yard.farm, g.smalls, g.rovers, g.woods.beasts, g.woods.wild, g.vale.wild].flatMap(
          o => o?.shown ?? [],
        ),
        dt * Math.min(rate, 3),
        g.hearBeast,
      );
    }
    stage.ripples.body(st, st.x, st.y, st.z, 0.2, 1.7);
    stage.stirring.rain.value = air.rain * (1 - g.skies.cold);
    const was = stage.exposure;
    stage.light(now, dt, { inside: Math.max(look.inside, 0.6 * look.shade), storm: air.storm });
    if (deep)
      U.uExp.value = stage.exposure = was + (1.15 * (deep.bright ?? 1) - was) * (1 - Math.exp(-dt * 1.3));
    else if (room)
      U.uExp.value = stage.exposure = lit += (0.95 * (room.bright ?? 1) - lit) * (1 - Math.exp(-dt * 1.3));
    else lit = 0.02;
    if (st.savage) U.uExp.value = stage.exposure * (1 + 0.9 * craft.dark()); // eyes that have got used to it
    if (playing) quality.update(dt);
    ways.update(dt);
    if (air.dry > 0 || prints.n) prints.update(dt, (0.6 + 1.2 * air.gust + 40 * air.storm ** 2) * rate);
    if (air.dry > 0 && !inside() && g.flight.lift < 120) scatter.update(dunes.T);
    if (air.dry <= 0 || g.flight.lift >= 120) bare();
    cult.update(dt, { playing: playing && !g.flight.on, kneel: look.sit, rate });
    room?.club?.inside(dt);
    g.hear(dt, playing, deep, room);
    if (playing) g.tunes(dt, deep, room);
    cult.hear(playing && !g.flight.on);
  }
  const bare = () => {
    for (const t of scatter.tiers) for (const e of t.sets) e.object.visible = false;
  }; // no desert stones and straw where there is no desert
  function draw(full) {
    if (g.flight.on) g.signs.update();
    if (fresh && !inside()) {
      full = true;
      fresh = false;
    }
    if (!inside()) g.tend(1 / 60, false);
    if (!g.journal.sight && !g.crowd.hunted) g.gallery.update();
    g.journal.drawn(() =>
      stage.draw(g.landT, {
        full,
        budget: stage.patience ?? (g.shell.hands.resting ? 6 : 2.5),
        fast: rate > 3,
      }),
    );
  }
  // The hour has jumped: the sky is there at once, and the next picture is a complete one.
  function jumped() {
    hour = null;
    update(0);
    fresh = true;
  }
  // The same on coming into the light or out of it: for a moment the eye is wrong.
  function dazzle() {
    look.inside = 0;
    jumped();
    stage.exposure *= sky.sun.y > 0 ? 2.2 : 0.5;
  }
  // Somebody has been put down somewhere else altogether.
  function settled() {
    look.inside = 0;
    hour = null;
    update(0);
    scatter.update(dunes.T, true);
    if (air.dry <= 0) bare();
    draw(true);
  }
  return {
    update,
    draw,
    nightWalk,
    darken: () => (asked = asked === null ? 0 : null), // the sun is covered now, out of its turn; again: no longer
    get darkened() {
      return asked !== null;
    },
    jumped,
    dazzle,
    settled,
    get clock() {
      return clock;
    },
    get rate() {
      return rate;
    },
  };
}

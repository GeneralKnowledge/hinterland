// Walking: what is underfoot and in the way, one step after the other, and the figure that is seen doing it.
import { gait } from 'base/gait.js';
import { within } from 'base/blocks.js';
import { WIND } from 'base/dunes.js';
import { Roofs } from 'base/roofs.js';
import { LEDGE } from 'base/under.js';
import { smooth } from 'base/random.js';
import { sample, out, water } from '../map.js';
import { L as lone } from '../lone.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);

export function walking(g) {
  const {
      stage,
      st,
      body,
      one,
      camera,
      sound,
      prints,
      grove,
      weather,
      air,
      look,
      ring,
      old,
      vale,
      lands,
      here,
      inside,
    } = g,
    { U, eye } = stage;
  let onBody = false;
  const ground = {
    h: (x, z) => {
      if (g.life.aboard) return g.life.aboard.y;
      if (old.deep) return old.deep.y;
      if (vale.rooms.now) return vale.rooms.ground.h(x, z);
      const s = sample(x, z);
      if (!old.on) return ((onBody = false), g.ice?.holds(x, z) ? Math.max(s, water(x, z)) : s);
      const b = old.height(x, z, st.y);
      onBody = b > s;
      return onBody ? b : s;
    },
    get step() {
      return vale.rooms.now?.shape ? LEDGE : 0;
    },
    rock: () => (inside() || onBody ? 1 : Math.max(0, out.rock, 0.4 * lone.firm)), // laid stones hold as rock does
  };
  const walls = (x, z, r) => {
      if (inside()) return (old.deep ?? vale.rooms.now).things;
      let l = grove.around(x, z, r + 2);
      for (const p of lands) if (here(p)) l = l.concat(p.around(x, z, r));
      return g.indoors.hollow(l);
    },
    around = r => walls(st.x, st.z, r),
    // Whether something stands there, or the ground, that an arrow would not go through.
    solidAt = (x, y, z) =>
      y < ground.h(x, z) || walls(x, z, 1).some(e => e.solids && within(e.solids, e.d, x, y, z)),
    wetness = (x, z) => (inside() || g.ice?.holds(x, z) ? -Infinity : water(x, z));
  const roofs = new Roofs(stage); // where rain and grass stay out
  function onStep({ stone, rock, up: rise, jog, side, heading }) {
    const wet = wetness(st.x, st.z) > st.y - 0.02,
      dry = air.dry > 0.5;
    sound.step(
      stone
        ? 'stone'
        : wet
          ? 'splash'
          : g.snow.here > 0.3
            ? 'snow'
            : g.snow.soft(st.x, st.z) === 'mud'
              ? 'mud'
              : dry
                ? rock > 0.12
                  ? 'gravel'
                  : 'sand'
                : rock > 0.14
                  ? 'earth'
                  : 'grass',
      (dry || stone ? 0.7 : 1) * (g.thieving.creeping ? 0.3 : 1),
      { jog, up: rise, side, leaves: dry ? 0 : look.shade }, // under trees there are leaves on the ground
    );
    if (st.first && !stone && dry)
      prints.add(
        st.x + Math.cos(heading) * 0.13 * side,
        st.z - Math.sin(heading) * 0.13 * side,
        heading,
        -side,
      );
    else if (st.first && !stone && !dry)
      g.snow.marks.print(
        st.x + Math.cos(heading) * 0.13 * side,
        st.z - Math.sin(heading) * 0.13 * side,
        heading,
        -side,
      );
  }
  function walk(dt, want = g.shell.hands.want()) {
    if (g.flight.on) return g.flight.step(dt);
    if (g.life.aboard) return g.life.row(dt, want);
    if (g.life.now?.table?.seated(dt, want)) return; // on a bench, among others (life/table.js)
    if (vale.rooms.now?.club?.walks?.(dt, want)) return; // in the ring of a fighting pit
    old.lent = Math.min(1, Math.hypot(want.x, want.z));
    if (weather.held || st.out) return;
    if (g.horses.on) return g.horses.ride(dt, want, { ground, around });
    want = gait(dt, want, { st, one, body, looked: look.since });
    if (!inside()) g.thieving.walks(dt, body);
    if (st.savage && !one.aim) g.wild.pace(body);
    const deep = Math.max(0, wetness(st.x, st.z) - st.y),
      slow = 1 - 0.6 * smooth(0.22, 1.1, deep);
    body.walk *= slow;
    const { jog, walk } = g.wants.legs,
      hurt = g.sores.legs; // a bad leg (sores.js)
    body.walk *= walk * hurt.walk;
    body.jog *= slow * Math.min(g.quarry.legs, jog) * hurt.jog;
    if (old.on && body.ground) old.doorways();
    const { x, y, z } = st,
      stood = body.ground;
    st.walked += body.step(dt, want, {
      ground,
      around,
      onStep,
      onLand: v => v > 3 && sound.step(air.dry > 0.5 ? 'sand' : 'grass', 1.8),
      still: g.shell.hands.resting,
    });
    if (vale.rooms.step() || inside() || !stood) return;
    const v = Math.hypot(body.vx, body.vz) || 1,
      ax = st.x + (body.vx / v) * 0.3,
      az = st.z + (body.vz / v) * 0.3,
      level = water(ax, az);
    if (level < -1e6 || g.ice?.holds(ax, az)) return;
    const wet = level - body.under(ax, az, y, ground, around(1));
    if (wet > 1.15 && wet > water(x, z) - y) {
      if (!body.ground) {
        st.y = y;
        body.vy = 0;
        body.ground = true;
      }
      st.x = x;
      st.z = z;
      body.vx *= 0.5;
      body.vz *= 0.5;
    } // too deep to go on
  }
  function figure(dt) {
    if (!inside()) roofs.update(dt, st.x, st.z, (x, z, r) => walls(x, z, r).filter(e => !e.tree), ground.h);
    const near = around(12),
      aloft = !!weather.held || !body.ground,
      h = ground.h(st.x, st.z),
      onLand = !inside() && st.y < h + 0.12,
      slope = onLand ? [(ground.h(st.x + 0.5, st.z) - h) * 2, (ground.h(st.x, st.z + 0.5) - h) * 2] : [0, 0],
      b = U.uBreeze.value,
      blow =
        body.room || inside()
          ? 0.2
          : (2.2 + 8 * air.gust + 12 * air.storm) * air.dry * (1 - ring.calm) +
            (1 + 4 * b.z * (0.5 + 0.5 * Math.sin(g.clock * 0.7))) * (1 - air.dry) * (1 - ring.calm);
    g.clothe();
    one.seat = g.life.chair ?? (look.sit > 0.05 && !g.shell.hands.resting ? one.seat : null);
    const up = g.horses.lift, // how high the horse is, if there is one
      at = up ? { x: st.x, y: st.y + up, z: st.z, yaw: st.yaw, pitch: st.pitch } : st;
    one.update(dt, at, body, {
      under: (x, z, y) => body.under(x, z, y, ground, near),
      sit: look.sit,
      air: aloft || up > 0,
      slope,
      wind:
        ring.wind && !body.room
          ? ring.wind.map(v => v * 5)
          : weather.held
            ? [Math.cos(g.clock * 3) * 14, Math.sin(g.clock * 3) * 14]
            : [WIND[0] * blow, WIND[1] * blow],
      gaze: Math.abs(wrap(st.yaw - one.yaw)) < 2 ? wrap(st.yaw - one.yaw) : 0,
      onPlant:
        st.first || up
          ? null
          : (x, z, yaw, side) => {
              if (!inside() && body.under(x, z, st.y, ground, near) < ground.h(x, z) + 0.03) {
                if (air.dry > 0.5) prints.add(x, z, yaw + Math.PI, side);
                else g.snow.marks.print(x, z, yaw + Math.PI, side);
              }
            },
    });
    sample(st.x, st.z);
    const wood = inside() ? 0 : Math.max(0, out.hue);
    look.shade += (wood - look.shade) * (1 - Math.exp(-dt * 0.9));
    one.uShade.value +=
      (body.shade * (1 - 0.45 * smooth(0.15, 0.6, wood)) - one.uShade.value) * (1 - Math.exp(-dt * 4));
    if (st.first) stage.bodySeen = false;
    else {
      camera.far = Math.min(st.back, vale.rooms.now?.back ?? Infinity); // nearer where it is crowded
      camera.height = st.high;
      stage.bodySeen =
        camera.update(
          dt,
          at,
          st.yaw,
          st.pitch,
          (x, z) =>
            old.deep ? old.deep.y : inside() ? st.y - 3 : Math.max(ground.h(x, z), water(x, z) + 0.15),
          near.filter(e => !e.tree),
          body.low,
        ) > 0.8;
    }
    if (vale.rooms.now?.club?.boxing || vale.rooms.now?.club?.toil?.seen) stage.bodySeen = false; // one of the two who are drawn there
    one.mesh.visible = stage.bodySeen;
    if (inside()) g.fight.idle(dt);
    else g.fight.update(dt);
    U.uMan.value.set(st.x - eye.x, st.y - eye.y, st.z - eye.z, stage.bodySeen && !aloft ? 1 : 0);
  }
  return { ground, walls, solidAt, walk, figure };
}

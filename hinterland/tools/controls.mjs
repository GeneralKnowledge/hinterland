// Can one play it with thumbs, and with a game controller, and does a blow reach whoever it is meant for? node hinterland/tools/controls.mjs [blows] [arms] [contact] [trade] [thumbs] [desk] [pad]
import path from 'node:path';
import { createRequire } from 'node:module';
import { serve, browser } from '../../base/tools/browser.mjs';
const { devices } = createRequire(import.meta.url)('playwright'),
  only = process.argv.slice(2),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
const say = (ok, what) => {
  console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
  if (!ok) process.exitCode = 1;
};
async function open(ctx) {
  const p = await (await b.newContext(ctx)).newPage();
  p.setDefaultTimeout(120000); // a slow machine is no fault of the game
  p.on('pageerror', e => say(false, e.message));
  await p.addInitScript(() => {
    window.BASE_TEST = true;
    window.BASE_DETAIL = 64;
    // a controller that is not there, until `pad.on`
    window.pad = {
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    navigator.getGamepads = () => (window.pad.on ? [window.pad] : []);
    window.run = n => {
      for (let i = 0; i < n; i++) game.update(1 / 30);
    };
  });
  await p.goto(s.url + 'hinterland/index.html');
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
    timeout: 200000,
  });
  return p;
}
const WAYS = [
  // what, means harm, how far off, how far the look is off, how far the body is, whether it should land
  ['somebody who means harm, the body turned away', true, 1.9, 0.2, 1.6, true],
  ['somebody who means harm, three metres off', true, 3, 0.2, 0.2, true],
  ['a stranger who is looked at, the body turned away', false, 1.7, 0.1, 1.6, true],
  ['not a stranger off to the side', false, 1.5, 1.2, 1.3, false],
];
async function blows() {
  const p = await open({ viewport: { width: 320, height: 200 } });
  const got = await p.evaluate(async ways => {
    const g = game,
      { st, one, body, crowd, fight } = g;
    await g.bench.scenes.find(s => s.name === 'A town by day').set();
    g.shell.playing = true;
    g.weather.next = 1e9;
    run(30);
    const home = { x: st.x, z: st.z, T: st.T };
    return ways.map(
      ([, foe, d, look, turned, lands]) =>
        [0.2, 1.4, 2.6, 3.8, 5].filter(a => {
          crowd.clear();
          Object.assign(st, home); // back among them, whoever has run away
          run(2);
          const o = crowd.list
            .filter(q => !q.dead && q.world.age(q.p) > 18 && !q.party && q.doing !== 'asleep')
            .sort((p, q) => p.d - q.d)[0];
          st.x = o.x + Math.sin(a) * d;
          st.z = o.z + Math.cos(a) * d;
          st.y = g.ground.h(st.x, st.z);
          body.vx = body.vz = 0;
          st.yaw = a + look;
          one.place(st, a + turned);
          Object.assign(st, { hp: 1, out: false, sword: 1 });
          if (foe)
            g.folk()
              .find(l => l.people.list.includes(o))
              .people.rouse(o, 'fight');
          const P = g.folk().find(l => l.people.list.includes(o)).people,
            { landed } = P;
          let met = false; // a shield or a blade in the way counts too
          P.landed = function (...a) {
            met = true;
            return landed.apply(this, a);
          };
          o.p.health = 1;
          fight.t = 9;
          fight.strike();
          run(14);
          delete P.landed;
          o.p.health = 1; // or they lie in bed the next time
          return met === lands;
        }).length,
    );
  }, WAYS);
  WAYS.forEach(([what], i) => say(got[i] === 5, `a blow reaches ${what}: ${got[i]} of 5`));
}
// Every weapon does what it is for: bows reach somebody far off and not through a wall, a shield stops a blow from in front and not from behind.
async function arms() {
  const p = await open({ viewport: { width: 320, height: 200 } });
  const got = await p.evaluate(async () => {
    const { ARMS } = await import('base/arms.js'),
      g = game,
      { st, one, crowd, fight, body } = g;
    await g.bench.scenes.find(s => s.name === 'A town by day').set();
    g.shell.playing = true;
    g.weather.next = 1e9;
    run(30);
    const home = { x: st.x, z: st.z, T: st.T },
      luck = Math.random,
      r = {};
    const wrapped = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
    let met = null; // whom something has met, also where they had an axe of their own in its way
    // somebody d away in the direction a, looked at, and with no axe of their own; alone: nobody else is about
    const before = (i, d, a = 0.2) => {
      crowd.clear();
      Object.assign(st, home, { hp: 1, out: false, sword: i, shield: 0, wear: 0, pitch: 0 });
      run(2);
      const o = crowd.list
        .filter(
          q =>
            !q.dead && q.world.age(q.p) > 18 && !q.party && q.doing !== 'asleep' && q.p.job !== 'woodcutter',
        )
        .sort((p, q) => p.d - q.d)[0];
      st.x = o.x + Math.sin(a) * d;
      st.z = o.z + Math.cos(a) * d;
      st.y = g.ground.h(st.x, st.z);
      body.vx = body.vz = 0;
      st.yaw = a;
      one.place(st, a);
      o.p.health = 9;
      Object.assign(fight, { t: 9, wait: 0, aims: null });
      met = null;
      return o;
    };
    const people = o => g.folk().find(l => l.people.list.includes(o)).people;
    for (const { people: P } of g.folk()) {
      const { landed } = P;
      P.landed = (who, ...a) => ((met = who), landed.call(P, who, ...a));
    }
    r.melee = [0, 1, 2, 3, 4, 5, 6].filter(i => {
      const o = before(i, 1.7);
      fight.strike();
      run(18);
      o.p.health = 1;
      return met?.id === o.id;
    }).length;
    // every move of every one of them: it is seen, it is that weapon's own, and it lands
    r.moves = [];
    for (let i = 0; i < 7; i++)
      for (let k = 0; k < ARMS[i].chain.length; k++) {
        const o = before(i, 1.7),
          [name] = ARMS[i].chain[k];
        fight.link = k - 1;
        fight.t = fight.time;
        fight.strike();
        run(2);
        const seen = one.act?.name;
        run(20);
        if (seen !== name || met?.id !== o.id)
          r.moves.push(`${ARMS[i].short} ${k + 1}: ${seen}, ${o.p.health}`);
        o.p.health = 1;
      }
    Math.random = () => 0.4; // no bad luck
    r.shots = [7, 8].map(
      i =>
        [
          [9, 0.2],
          [18, 1.5],
          [18, 2.7],
          [18, 4],
          [18, 5.4],
        ].filter(([d, a]) => {
          const o = before(i, d, a);
          if (!fight.arrows.free({ x: st.x, y: st.y + 1.45, z: st.z }, { x: o.x, y: o.y + 1.1, z: o.z }))
            return true; // something stands there
          fight.strike();
          // aimed by hand: looked at, until the point is on them and stays there
          for (let i = 0; i < 32; i++) {
            const { eye } = g.stage;
            st.yaw += wrapped(Math.atan2(eye.x - o.x, eye.z - o.z) - eye.yaw - (fight.aims?.sway[0] ?? 0));
            st.pitch += Math.atan2(o.y + 1.1 - eye.y, Math.hypot(o.x - eye.x, o.z - eye.z)) - eye.pitch - (fight.aims?.sway[1] ?? 0); // prettier-ignore
            run(1);
          }
          fight.loose();
          run(30);
          const hit = !!met;
          for (const q of crowd.list) if (q.p.health > 1) q.p.health = 1;
          return hit;
        }).length,
    );
    // up against a wall: the arrow stays in it
    const wall = before(7, 9);
    fight.arrows.stops = (x, y, z) => Math.hypot(x - st.x, z - st.z) > 3 || y < g.ground.h(x, z);
    fight.strike();
    run(32);
    fight.loose();
    run(30);
    r.wall = wall.p.health === 9 && fight.arrows.list.some(o => o.stuck);
    fight.arrows.stops = g.solidAt;
    wall.p.health = 1;
    // blows, warded off
    const blow = (i, shield, turned, late) => {
      const o = before(i, 1.6),
        P = people(o);
      st.shield = shield;
      P.rouse(o, 'fight');
      run(1);
      fight.guard(true);
      fight.t = 9;
      if (late) fight.since = 9;
      one.yaw = st.yaw + turned;
      P.onBlow(o, 0.2);
      const f = P.fray.get(o.id);
      fight.guard(false);
      o.p.health = 1;
      return { lost: 1 - st.hp, reels: f.next > 1.5 };
    };
    r.none = blow(1, 1, 3, true).lost;
    r.shield = blow(1, 1, 0, true).lost;
    r.sword = blow(1, 0, 0, true).lost;
    r.parry = blow(1, 1, 0, false);
    Math.random = luck;
    // whoever is beaten down or killed in the middle of feeling a blow falls over, and does not stand there
    r.falls = [[0.8], [0.3, 0.9], [0.3, 0.45]].map(blows => {
      const o = before(1, 1.7),
        P = people(o);
      P.rouse(o, 'fight');
      o.p.health = 1;
      for (const b of blows) {
        P.struck(st, st.yaw, 3, b, { id: o.id, of: P });
        run(4);
      }
      run(6);
      const now = P.crowd.known.get(o.id)?.mover.now;
      if (!o.p.dead) o.p.health = 1;
      return now;
    });
    // sight, while a bow is drawn, must not cost much
    before(7, 18);
    fight.strike();
    const t = performance.now();
    for (let i = 0; i < 60; i++) fight.update(1 / 60);
    r.ms = (performance.now() - t) / 60;
    return r;
  });
  say(got.melee === 7, `every weapon lands: ${got.melee} of 7`);
  say(!got.moves.length, `every move of every weapon is seen and lands ${got.moves.join('; ')}`);
  say(
    got.shots[0] === 5 && got.shots[1] === 5,
    `a bow and a crossbow reach somebody far off: ${got.shots} of 5`,
  );
  say(
    got.falls.every(n => /^death/.test(n)),
    `whoever is beaten down falls: ${got.falls}`,
  );
  say(got.wall, 'an arrow stays in a wall');
  say(got.none > 0.15, 'a shield is no help against a blow from behind');
  say(got.shield < 0.03, `held in front it stops nearly all: ${got.shield.toFixed(3)} of 0.2`);
  say(got.sword > got.shield && got.sword < 0.12, `a sword stops some: ${got.sword.toFixed(3)} of 0.2`);
  say(
    got.parry.lost === 0 && got.parry.reels,
    'raised just in time it turns the blow aside, and they lose their footing',
  );
  say(got.ms < 4, `a drawn bow costs ${got.ms.toFixed(1)} ms a frame here, with the rest of the fighting`);
}
// What a blow or an arrow meets decides what comes of it, for them and for whoever plays (base/solid.js, base/brawl.js), and one can throw oneself at
// somebody and roll away. In the arena, where everybody stands where they are put.
async function contact() {
  const p = await open({ viewport: { width: 320, height: 200 } });
  const got = await p.evaluate(async () => {
    const g = game,
      { st, one, fight, arena } = g,
      { people } = arena,
      { keys } = g.shell.hands,
      r = {};
    g.shell.playing = g.shell.hands.on = true;
    g.weather.next = 1e9;
    // the other one stands d away, looks at the traveller and does nothing until told to
    const set = (kind, d, kit) => {
      keys.clear();
      fight.guard(false);
      arena.start(kind);
      run(1);
      const f = [...people.fray.values()][0],
        o = () => people.list[0],
        hold = (k = 1) => {
          Object.assign(f, {
            x: arena.at[0],
            z: arena.at[1],
            vx: 0,
            vz: 0,
            next: 9,
            hop: 0,
            round: 9,
            way: 0,
          });
          if (k) run(k);
        };
      if (kit) f.p.kit = kit;
      Object.assign(st, { x: arena.at[0], z: arena.at[1] + d, yaw: 0, pitch: 0, hp: 1 });
      one.yaw = 0;
      hold(3);
      Object.assign(fight, { t: 9, wait: 0, reel: 0, tired: 0, limp: 0 });
      return { f, o, hold };
    };
    const { WEAR, GEAR } = await import('base/crowd.js'),
      SWORD = GEAR.sword,
      BOARD = WEAR.shield;
    const blow = (ward, pitch, wear, gear = SWORD) => {
      const { f, hold } = set('plain', 1.5, { gear, wear });
      f.gear = gear;
      f.ward = ward;
      f.hold = 9;
      if (!ward) f.open = 9; // nor do they raise anything by themselves
      f.sees = 9; // no stepping out of the way
      hold(12);
      f.sees = 9;
      st.pitch = pitch;
      let at = null;
      const { landed } = people;
      people.landed = function (who, hit, ...a) {
        const q = landed.call(this, who, hit, ...a);
        at = q;
        return q;
      };
      fight.link = -1;
      fight.strike();
      run(12);
      delete people.landed;
      return {
        part: at?.part,
        rung: !!at?.rung,
        health: f.p.health,
        stun: f.stun > 0 || f.mode === 'down',
        lame: !!f.lame || !!f.kneel,
      };
    };
    r.shield = blow({ shield: true, both: false, side: 0, high: 0.15 }, 0, BOARD);
    r.open = blow(null, 0, 0);
    r.head = blow(null, 0.3, 0, GEAR.none);
    // an arm may be in the way
    for (let i = 0; i < 6 && r.helmet?.part !== 'head'; i++)
      r.helmet = blow(null, 0.3, WEAR.helmet, GEAR.none);
    r.leg = blow(null, -0.8, 0, GEAR.none);
    // arrows
    const shot = (wear, ward) => {
      const { f, hold } = set('bow', 9, { gear: SWORD, wear });
      f.ward = ward;
      f.hold = 99;
      hold(12);
      fight.arrows.list.forEach(a => (a.left = 0));
      let at = null;
      const { landed } = people;
      people.landed = function (...a) {
        return (at = landed.apply(this, a));
      };
      fight.strike();
      for (let i = 0; i < 40; i++) hold();
      fight.loose();
      for (let i = 0; i < 25; i++) hold();
      delete people.landed;
      return { part: at?.part, health: f.p.health, stuck: fight.arrows.list.some(a => a.on) };
    };
    r.arrow = shot(0, null);
    r.stopped = shot(BOARD, { shield: true, both: false, side: 0, high: 0.15 });
    // whoever has just been hit in the face does not strike straight away
    {
      const { f, o } = set('plain', 1.4);
      f.next = 0.05;
      people.brawls.feel(o(), { part: 'head', side: 0, dx: 1, dy: 0, dz: 0 }, { weight: 0.6 });
      let n = 0;
      while (!(f.lands > 0) && n++ < 90) run(1);
      r.wait = n / 30;
    }
    // on one knee they go on fighting
    {
      const { f, o } = set('plain', 1.4);
      people.brawls.leg(f.p, 0.9);
      people.brawls.feel(o(), { part: 'leg', side: 1, dx: 1, dy: 0, dz: 0 }, { weight: 1 });
      f.next = 0.5;
      let n = 0;
      while (!(f.lands > 0) && n++ < 200) run(1);
      r.knee = f.kneel && f.lands > 0;
    }
    // at a full run
    for (const kind of ['bare', 'shield']) {
      const { f, hold } = set(kind, 9);
      keys.add('KeyW').add('ShiftLeft');
      let n = 0;
      while (st.z - arena.at[1] > 3.2 && n++ < 200) hold();
      fight.strike();
      for (let i = 0; i < 25 && !(f.flat > 0); i++) hold();
      r[kind + 'Run'] = f.flat > 0;
      run(40);
    }
    // a tap of Block on the move
    {
      const { hold } = set('shield', 1.6);
      keys.add('KeyD');
      hold(12);
      const { x } = st;
      fight.guard(true);
      hold(3);
      fight.guard(false);
      hold(2);
      r.rolls = !!fight.rolls;
      hold(20);
      r.far = Math.abs(st.x - x);
      keys.clear();
    }
    // a guard is of use only against what it faces
    {
      const { o } = set('shield', 1.5);
      // from in front, and then from behind
      for (const [side, z] of [
        ['front', -1.5],
        ['back', 1.5],
      ]) {
        one.yaw = st.yaw = 0;
        fight.guard(true);
        fight.t = 9;
        run(12);
        fight.reel = 0;
        fight.since = 9;
        one.yaw = 0;
        st.hp = 1;
        const back = people.onBlow({ ...o(), x: st.x, y: st.y, z: st.z + z }, 0.2, {
          name: 'sword-attack',
          long: 0.93,
          high: 1.22,
          weight: 0.8,
          yaw: z > 0 ? 0 : Math.PI,
        });
        r[side] = { stopped: !!back?.stopped, lost: 1 - st.hp };
        fight.guard(false);
      }
    }
    // a bow: pressed again as soon as an arrow is gone, sooner or later than the next can be drawn
    const { hold: stay } = set('bow', 9),
      frames = n => {
        for (let i = 0; i < n; i++) g.update(1 / 60);
      };
    st.sword = 7;
    r.bent = [];
    r.soon = 0; // how often it was too early, and had to wait
    const whole = () =>
      [
        st.x,
        st.z,
        one.yaw,
        ...one.J.arms.flat(2).filter(v => v !== undefined),
        ...one.J.neck,
        ...one.J.head,
      ].every(Number.isFinite);
    for (let gap = 1; gap < 30 && !r.bent.length; gap++) {
      stay(0);
      fight.strike();
      frames(36);
      fight.loose();
      frames(gap);
      fight.strike();
      r.soon += +!!fight.soon;
      for (let i = 0; i < 30 && !r.bent.length; i++) {
        frames(1);
        if (!whole()) r.bent.push(gap);
      }
      fight.loose();
      if (!r.bent.length) frames(50);
    }
    // whatever ever does go wrong with the figure is over once it is put somewhere
    Object.assign(one, { sway: [NaN, NaN], gaze: NaN, lean: NaN, tilt: NaN, low: NaN, v: NaN });
    one.place(st, 0);
    run(2);
    r.mends = whole();
    // leaving while beaten, before the dark has come and gone
    fight.bitten({ x: st.x, z: st.z + 1 }, 5);
    r.beaten = !!st.out;
    arena.stop();
    r.late = null;
    try {
      arena.world.out();
    } catch (e) {
      r.late = e.message;
    }
    r.up = !st.out && st.hp > 0;
    r.given = st.sword === 2 && !st.shield; // what they had before
    return r;
  });
  const how = o => JSON.stringify(o);
  say(
    got.shield.part === 'shield' && got.shield.health === 1,
    `a blow on a shield does no harm: ${how(got.shield)}`,
  );
  say(
    got.open.health < 1 && got.open.stun,
    `with nothing in the way it does, and they reel: ${how(got.open)}`,
  );
  say(got.soon > 3 && !got.bent.length, `a bow can be drawn again at any moment after a shot ${got.bent}`);
  say(got.mends, 'a figure that is put somewhere is whole again');
  say(
    got.beaten && got.up && !got.late,
    `leaving the arena while beaten, they stand again ${got.late ?? ''}`,
  );
  say(got.head.part === 'head', `looking up strikes the head: ${how(got.head)}`);
  say(
    got.helmet.rung && got.helmet.health > got.head.health + 0.1,
    `a helmet turns most of that: ${how(got.helmet)}`,
  );
  say(got.leg.part === 'leg' && got.leg.lame, `looking down strikes a leg, and they limp: ${how(got.leg)}`);
  say(got.arrow.health < 1 && got.arrow.stuck, `an arrow stays in whoever it hits: ${how(got.arrow)}`);
  say(
    got.stopped.part === 'shield' && got.stopped.health === 1,
    `a shield stops an arrow: ${how(got.stopped)}`,
  );
  say(got.wait > 0.5, `somebody hit in the face needs ${got.wait.toFixed(1)} s before they strike`);
  say(got.knee, 'on one knee they still strike');
  say(
    got.bareRun && got.shieldRun,
    'at a full run one can throw somebody over, with bare hands and behind a shield',
  );
  say(got.rolls && got.far > 1.5, `a tap of Block on the move rolls ${got.far.toFixed(1)} m`);
  say(got.front.stopped && got.front.lost < 0.05, `a shield held towards a blow stops it: ${how(got.front)}`);
  say(!got.back.stopped && got.back.lost > 0.05, `held the other way it does not: ${how(got.back)}`);
  say(got.given, 'after the arena they have what they had');
}
// Buying, wearing, losing, and what is left after saving.
async function trade() {
  const p = await open({ viewport: { width: 640, height: 480 } });
  const got = await p.evaluate(async () => {
    const g = game,
      { st, one } = g,
      r = {},
      press = w => {
        const b = [...document.querySelectorAll('.leaf:not([hidden]) button')].find(b =>
          b.textContent.startsWith(w),
        );
        b?.click();
        return !!b;
      },
      // a line of the page (0: what they have, 1: what one has), and then what can be done with it
      deal = (half, name, w) => {
        const l = [...document.querySelectorAll('.leaf:not([hidden]) .half')][half].querySelectorAll('.ware');
        [...l].find(b => b.textContent.startsWith(name))?.click();
        return press(w);
      },
      big = s => ((s = s.replace(/^an? /, '')), s[0].toUpperCase() + s.slice(1));
    g.shell.play();
    // at a stall in the city by day
    const c = g.places.flatMap(p => p.list).find(([n]) => n === 'Meridian, the market');
    g.visit(c[1]());
    st.T = Math.floor(st.T) + 0.25;
    run(10);
    const C = g.cities[0].at;
    r.stalls = new Set();
    for (let i = 0; i < 44; i++) {
      const a = ((i + 0.5) * Math.PI) / 22;
      for (const o of g.cities[0].hands({
        x: C.x + Math.cos(a) * 97,
        z: C.z + Math.sin(a) * 97,
        kit: st.kit,
        hp: 1,
      }))
        r.stalls.add(o.label);
    }
    r.stalls = [...r.stalls];
    st.bag = { food: 3, wood: 0, coin: 40 };
    g.trade('smith');
    r.bought = deal(0, 'Mace', 'Buy a mace') && st.sword === 6 && st.arms.includes(6) && st.bag.coin === 23;
    r.poor = !deal(0, 'Plate armour', 'Buy');
    r.sold =
      deal(1, 'Food', 'Sell all of it') &&
      st.bag.coin === 26 &&
      deal(1, 'Mace', 'Sell a mace') &&
      !st.arms.includes(6);
    g.trade('weaver');
    r.cloak = deal(0, 'Green cloak', 'Buy a green cloak') && st.dress.cloak === 'green';
    const was = one.outside.uniforms.uCloth.value.x;
    g.shell.play();
    run(2);
    r.seen = one.outside.uniforms.uCloth.value.x !== was;
    st.wear = 48;
    st.dress.cloak = 'none';
    run(3);
    r.armour = one.worn.body === 'plates' && one.worn.head === 'helmet' && !one.worn.cloak;
    r.kept = JSON.stringify(g.shell.state().closet.cloak) === '["red","green"]';
    // everything on every shelf, one after the other, and every weapon back again
    const { SHOPS, worth } = await import('/hinterland/js/wares.js'),
      wrong = [];
    Object.assign(st, { arms: [2], sword: 2, shield: 0, wear: 0, coat: null });
    st.closet = { cloak: ['red'], tunic: ['linen'], head: ['hood'] };
    st.dress = { cloak: 'red', tunic: 'linen', head: 'hood' };
    r.wares = 0;
    for (const [kind, { stock }] of Object.entries(SHOPS))
      for (const o of stock) {
        if (o.has(st)) continue;
        st.bag.coin = 100;
        g.trade(kind);
        if (!deal(0, big(o.name), `Buy ${o.name}, `) || !o.has(st) || st.bag.coin !== 100 - o.cost)
          wrong.push(o.name);
        r.wares++;
        g.shell.play();
        run(1); // worn or held, and drawn
      }
    r.own = structuredClone({ arms: st.arms, closet: st.closet, wear: st.wear, shield: st.shield });
    for (const i of st.arms.filter(i => worth(i))) {
      st.bag.coin = 0;
      g.trade('smith');
      const name = (await import('base/arms.js')).ARMS[i].name;
      if (!deal(1, big(name), `Sell ${name}, `) || st.arms.includes(i) || st.bag.coin !== worth(i))
        wrong.push('selling ' + name);
    }
    g.shell.play();
    r.wrong = wrong;
    // left on, to be found again after the page is closed
    Object.assign(st, { arms: r.own.arms, sword: 7, shield: 1 });
    Object.assign(st.dress, { cloak: 'blue', tunic: 'leather', head: 'straw' });
    run(3);
    r.had = JSON.stringify([st.arms, st.sword, st.shield, st.wear, st.dress, st.closet, st.bag]);
    st.played = 60; // less than that is not gone on with
    g.shell.save();
    return r;
  });
  await p.reload();
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
    timeout: 200000,
  });
  await p.click('#go');
  const back = await p.evaluate(() => {
    const { st, one } = game;
    run(3);
    return {
      has: JSON.stringify([st.arms, st.sword, st.shield, st.wear, st.dress, st.closet, st.bag]),
      worn: one.worn.body === 'plates' && one.worn.head === 'helmet' && !!one.worn.cloak,
    };
  });
  say(
    !got.wrong.length,
    `each of ${got.wares} things can be bought, and each weapon sold ${got.wrong.join('; ')}`,
  );
  say(back.has === got.had && back.worn, `all of it is still there, and worn, when the page is opened again`);
  if (back.has !== got.had) console.log(got.had, back.has);
  say(got.stalls.length === 3, `the market sells: ${got.stalls.join('; ')}`);
  for (const [k, what] of Object.entries({
    bought: 'what is bought is paid for, and in the hand',
    poor: 'nothing is sold to somebody who cannot pay',
    sold: 'food and weapons can be sold',
    cloak: 'a cloak that is bought is worn',
    seen: 'and it is seen',
    armour: 'so are armour, a helmet, and no cloak',
    kept: 'clothes are kept with the game',
  }))
    say(got[k], what);
}
async function thumbs() {
  const p = await open(devices['iPhone 13 landscape']);
  await p.tap('#go');
  await p.evaluate(() => run(3));
  const line = await p.context().newCDPSession(p),
    touch = (type, ...at) =>
      line.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) }),
    mid = async q => {
      const r = await p.locator(q).boundingBox();
      return [r.x + r.width / 2, r.y + r.height / 2];
    },
    now = () =>
      p.evaluate(() => ({ ...game.shell.hands.want(), yaw: game.st.yaw, t: game.fight.t, x: game.st.x }));
  const [x, y] = await mid('#stick'),
    k = await mid('#act-strike'),
    first = await now();
  await touch('touchStart', [x, y - 40]);
  const walk = await now();
  await touch('touchMove', [x, y - 85]);
  const go = await now();
  await touch('touchStart', [x, y - 85], k);
  const hit = await now();
  await touch('touchMove', [x, y - 85], [k[0] - 60, k[1]]);
  const turned = await now();
  await touch('touchEnd');
  say(walk.z < -0.5 && !walk.jog, 'the stick in the corner walks');
  say(go.jog, 'pushed past its edge it runs');
  say(hit.t === 0 && hit.z < -0.9 && first.t > 0, 'Strike strikes while the other thumb runs');
  say(turned.yaw !== hit.yaw && turned.z < -0.9, 'and the thumb that struck turns the view');
  say((await now()).z === 0, 'letting go stops');
  await p.evaluate(() => {
    Object.assign(game.st, { arms: [2, 1, 7], sword: 1, shield: 1 });
    run(10);
  });
  const block = await mid('#act-block');
  await touch('touchStart', block);
  const up = await p.evaluate(() => game.fight.warding || game.fight.guards);
  await touch('touchEnd');
  say(
    up && !(await p.evaluate(() => game.fight.guards)),
    'Block holds a guard up for as long as it is pressed',
  );
  await p.tap('#act-swap');
  await p.evaluate(() => run(10));
  say((await p.evaluate(() => game.st.sword)) === 2, 'the button beside it changes weapons');
  await p.tap('#act-swap');
  await p.evaluate(() => run(10));
  await touch('touchStart', k);
  const drawn = await p.evaluate(() => (run(20), !!game.fight.aims && !game.fight.aims.go));
  await touch('touchEnd');
  say(
    drawn && (await p.evaluate(() => (run(3), game.fight.arrows.list.some(o => o.left > 0)))),
    'Strike draws a bow, and lets go of the arrow',
  );
  // a finger that the phone never says was lifted: the next one walks all the same, and the bow lets go
  const lost = await p.evaluate(async () => {
    const { hands } = game.shell,
      q = document.getElementById('stick').getBoundingClientRect(),
      [x, y] = [q.x + q.width / 2, q.y + q.height / 2],
      send = (el, type, pointerId, y, isPrimary = false) =>
        el.dispatchEvent(
          new PointerEvent(type, {
            pointerId,
            pointerType: 'touch',
            isPrimary,
            clientX: x,
            clientY: y,
            bubbles: true,
          }),
        ),
      view = document.getElementById('view'),
      walks = (id, first) => {
        send(view, 'pointerdown', id, y, first);
        send(view, 'pointermove', id, y - 60);
        return hands.want().z < -0.9;
      },
      real = Element.prototype.setPointerCapture;
    Element.prototype.setPointerCapture = () => {}; // these fingers are made up
    run(60);
    walks(50, true);
    send(view, 'pointermove', 50, y);
    const second = walks(51);
    send(view, 'pointerup', 51, y);
    send(document.getElementById('act-strike'), 'pointerdown', 52, y);
    run(20);
    const drawn = !!game.fight.aims && !game.fight.aims.go,
      after = walks(53, true),
      loosed = !!game.fight.aims?.go;
    run(20);
    const free = !game.fight.aims;
    hands.auto = false; // two quick touches of the stick walk on by themselves
    send(view, 'pointerup', 53, y);
    Element.prototype.setPointerCapture = real;
    return { second, drawn, after, loosed, free, still: hands.want().z === 0 };
  });
  say(
    Object.values(lost).every(Boolean),
    `a finger the phone lost track of holds nothing up: ${JSON.stringify(lost)}`,
  );
  // nothing lies over anything else, sideways or upright
  for (const size of [p.viewportSize(), { width: 360, height: 640 }]) {
    await p.setViewportSize(size);
    const over = await p.evaluate(() => {
      const { acts } = game.shell;
      for (const k of ['block', 'swap', 'take', 'make']) game.shell.offer(k, 'Long words');
      const l = [
        ...Object.values(acts),
        ...['stick', 'rest', 'pause', 'map'].map(i => document.getElementById(i)),
      ]
        .map(e => [e.id, e.getBoundingClientRect()])
        .filter(([, r]) => r.width);
      return l.flatMap(([a, p], i) =>
        l
          .slice(i + 1)
          .filter(([, q]) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom)
          .map(([b]) => `${a} and ${b}`),
      );
    });
    say(!over.length, `${size.width} by ${size.height}: no button lies over another ${over.join(', ')}`);
  }
}
// Keys and a mouse, and every way of putting a bow down: one walks on afterwards.
async function desk() {
  const p = await open({ viewport: { width: 640, height: 400 } }),
    { keyboard, mouse } = p,
    look = f => p.evaluate(f);
  await p.click('#go');
  await look(async () => {
    await game.bench.scenes.find(s => s.name === 'By the lake').set();
    game.shell.playing = true;
    game.weather.next = 1e9;
    Object.assign(game.st, { arms: [2, 1, 7, 8], sword: 1, shield: 1, hp: 1 });
    run(10);
  });
  // how fast one walks, with W held
  const walk = async () => {
    await keyboard.down('KeyW');
    const v = await look(() => (run(40), Math.hypot(game.body.vx, game.body.vz)));
    await keyboard.up('KeyW');
    await look(() => run(30));
    return v;
  };
  const v = await walk();
  say(v > 1, `W walks: ${v.toFixed(1)} m a second`);
  await keyboard.down('ShiftLeft');
  const fast = await walk();
  await keyboard.up('ShiftLeft');
  say(fast > v * 1.4, `and with Shift one runs: ${fast.toFixed(1)}`);
  await p.waitForFunction(() => document.pointerLockElement, null, { timeout: 5000 }).catch(() => {});
  const yaw = await look(() => game.st.yaw);
  await mouse.move(300, 200);
  await mouse.move(360, 200);
  say((await look(() => game.st.yaw)) !== yaw, 'the mouse looks round');
  await look(() => run(60));
  await mouse.down();
  say(await look(() => game.fight.t < 0.1), 'a click strikes');
  await mouse.up();
  await look(() => run(60));
  await mouse.down({ button: 'right' });
  const up = await look(() => game.fight.guards);
  await mouse.up({ button: 'right' });
  say(up && !(await look(() => game.fight.guards)), 'the right button blocks');
  await keyboard.press('KeyX');
  say((await look(() => game.st.sword)) === 2, 'X changes weapons');
  const ways = {
    'a quick press': [() => keyboard.press('KeyE')],
    'a full draw': [() => keyboard.down('KeyE'), () => look(() => run(40)), () => keyboard.up('KeyE')],
    'held for ten seconds': [
      () => keyboard.down('KeyE'),
      () => look(() => run(300)),
      () => keyboard.up('KeyE'),
    ],
    'another weapon taken while it is drawn': [
      () => keyboard.down('KeyE'),
      () => look(() => run(15)),
      () => keyboard.press('KeyX'),
      () => look(() => run(5)),
      () => keyboard.up('KeyE'),
    ],
    'paused while it is drawn': [
      () => keyboard.down('KeyE'),
      () => look(() => (run(15), game.shell.pause(), run(5))),
      () => keyboard.up('KeyE'),
      () => look(() => game.shell.play()),
    ],
    'beaten down while it is drawn': [
      () => keyboard.down('KeyE'),
      () => look(() => (run(15), (game.st.out = true), run(5), (game.st.out = false), (game.st.hp = 1))),
      () => keyboard.up('KeyE'),
    ],
    'Block held first': [
      () => look(() => (game.st.sword = 1)),
      () => keyboard.down('KeyQ'),
      () => look(() => run(5)),
      () => look(() => (game.st.sword = 7)),
      () => keyboard.press('KeyE'),
      () => look(() => run(20)),
      () => keyboard.up('KeyQ'),
    ],
  };
  for (const sword of [7, 8]) {
    const slow = [];
    for (const [what, steps] of Object.entries(ways)) {
      await p.evaluate(sword => Object.assign(game.st, { sword, hp: 1, out: false }), sword);
      await look(() => run(75));
      for (const f of steps) await f();
      await look(() => run(20));
      const now = await walk();
      if (!(now > v * 0.9)) slow.push(`${what}: ${now.toFixed(1)}`);
    }
    say(
      !slow.length,
      `one walks on after ${sword === 7 ? 'a bow' : 'a crossbow'}, however it was put down ${slow.join('; ')}`,
    );
  }
}
async function controller() {
  const p = await open({ viewport: { width: 640, height: 360 } }),
    wait = t => new Promise(r => setTimeout(r, t)),
    now = () =>
      p.evaluate(() => ({
        play: game.shell.playing,
        sheet: !!game.shell.sheet,
        first: game.st.first,
        t: game.fight.t,
        rest: game.shell.hands.resting,
        yaw: game.st.yaw,
        v: Math.hypot(game.body.vx, game.body.vz),
        at: document.activeElement?.id,
      }));
  // Holds a button until the page has had time to see it; gives how things are then.
  const press = async i => {
    const set = v =>
      p
        .evaluate(([i, v]) => (window.pad.buttons[i] = { pressed: !!v, value: v }), [i, v])
        .then(() => wait(250));
    await set(1);
    const r = await now();
    await set(0);
    return r;
  };
  await p.evaluate(() => {
    pad.on = true;
    dispatchEvent(new Event('gamepadconnected'));
  });
  await wait(200);
  say((await press(0)).at === 'go' && (await press(0)).play, 'A on the title begins');
  const was = await now();
  await p.evaluate(() => {
    pad.axes = [0, -1, 0.6, 0];
    run(40);
  });
  const walk = await now();
  await p.evaluate(() => {
    pad.buttons[6] = { pressed: true, value: 1 };
    run(40);
  });
  const go = await now();
  await p.evaluate(() => {
    pad.axes = [0, 0, 0, 0];
    pad.buttons[6] = { pressed: false, value: 0 };
    run(20);
  });
  say(walk.v > 1 && walk.yaw !== was.yaw, 'one stick walks and the other looks');
  say(go.v > walk.v * 1.5, 'the left trigger hurries');
  say((await press(2)).t < 0.5, 'X strikes');
  await p.evaluate(() => run(40));
  say((await press(7)).t < 0.5, 'the right trigger strikes');
  say((await press(1)).rest && !(await now()).rest, 'B rests for as long as it is held');
  say((await press(11)).first && !(await press(11)).first, 'the right stick, pressed, changes the view');
  await p.evaluate(() => (game.st.arms = [2, 1]));
  const had = await p.evaluate(() => game.st.sword);
  await press(15);
  say((await p.evaluate(() => game.st.sword)) !== had, 'the cross changes weapons');
  await p.evaluate(() => (pad.buttons[4] = { pressed: true, value: 1 }));
  await wait(250);
  const up = await p.evaluate(() => game.fight.guards);
  await p.evaluate(() => (pad.buttons[4] = { pressed: false, value: 0 }));
  await wait(250);
  say(up && !(await p.evaluate(() => game.fight.guards)), 'the left shoulder blocks');
  say((await press(8)).sheet && !(await press(1)).sheet && (await now()).play, 'the map opens and shuts');
  say(
    !(await press(9)).play && (await press(13)).at === 'back' && (await press(0)).play,
    'the menu, and out again',
  );
}
// One after the other: two of these at once are too slow to answer a touch.
for (const [name, f] of Object.entries({ blows, arms, contact, trade, thumbs, desk, pad: controller }))
  if (!only.length || only.includes(name)) await f();
await b.close();
s.close();

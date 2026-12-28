// Can one play it with thumbs, and with a game controller, and does a blow reach whoever it is meant for? node hinterland/tools/controls.mjs [blows] [thumbs] [pad]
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
          const was = (o.p.health = 1);
          fight.t = 9;
          fight.strike();
          run(14);
          const hit = o.p.health < was || !!o.p.dead;
          o.p.health = 1; // or they lie in bed the next time
          return hit === lands;
        }).length,
    );
  }, WAYS);
  WAYS.forEach(([what], i) => say(got[i] === 5, `a blow reaches ${what}: ${got[i]} of 5`));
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
  say((await press(8)).sheet && !(await press(1)).sheet && (await now()).play, 'the map opens and shuts');
  say(
    !(await press(9)).play && (await press(13)).at === 'back' && (await press(0)).play,
    'the menu, and out again',
  );
}
// One after the other: two of these at once are too slow to answer a touch.
for (const [name, f] of Object.entries({ blows, thumbs, pad: controller }))
  if (!only.length || only.includes(name)) await f();
await b.close();
s.close();

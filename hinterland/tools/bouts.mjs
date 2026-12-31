// Looks at the fights without end in the Watch menu: node hinterland/tools/bouts.mjs [n=1] [at=20,40] [view=0] [great] [phone] [won] [game]. round=3.1: from the other side, LOOK=folder keeps the pictures, BIG=1 twice as sharp.
//   n: the fight's number, at: seconds into it, won: on to its end as well, several fights: n=4/8 at=3,5/20, game: goes to it from inside the pit as somebody would, presses every button, and comes back out again.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const arg = (k, or) => process.argv.find(a => a.startsWith(k + '='))?.slice(k.length + 1) ?? or,
  has = k => process.argv.includes(k),
  LOOK = process.env.LOOK ?? '/tmp/bouts',
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  };
fs.mkdirSync(LOOK, { recursive: true });
const p = await (
  await b.newContext(
    has('phone')
      ? { viewport: { width: 393, height: 760 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }
      : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: process.env.BIG ? 2 : 1 },
  )
).newPage();
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text()));
await p.addInitScript(() => (window.BASE_TEST = true));
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
const ns = arg('n', '1').split('/').map(Number),
  film = () => p.waitForFunction(() => game.watch.on && game.watch.film?.tape, null, { timeout: 200000 }),
  go = (secs, dt = 1 / 30) =>
    p.evaluate(
      ([secs, dt]) => {
        for (let t = 0; t < secs; t += dt) game.watch.film.step(dt); // a picture of each would take minutes
      },
      [secs, dt],
    ),
  shot = async name => {
    await p.evaluate(() => (game.watch.frame(0.001), game.watch.film.draw(true)));
    await p.waitForTimeout(700); // the dark goes away
    await p.screenshot({ path: path.join(LOOK, name + '.png') });
  };
if (has('game')) {
  await p.evaluate(() => {
    document.getElementById('title').hidden = true;
    game.shell.play();
    const { pit } = game.cities[0];
    game.visit(pit.stops()[1][1]());
    for (let i = 0; i < 90; i++) game.update(1 / 30);
    window.coin = game.st.bag.coin;
  });
  const label = await p.evaluate(() => {
    const { at } = game.vale.rooms.now;
    Object.assign(game.st, { x: at.x + 0.2, y: at.y, z: at.z + 2.6 });
    for (let i = 0; i < 30; i++) game.update(1 / 30);
    window.was = [game.st.x, game.st.z, game.st.T];
    return game.cities[0].pit.within(game.st).map(o => o.label);
  });
  say(label.includes('Watch fight after fight'), `in the pit there is: ${label.join(', ')}`);
  console.log('offered:', await p.evaluate(() => document.getElementById('act-take')?.textContent));
  await p.evaluate(() => {
    const { pit } = game.cities[0];
    pit
      .within(game.st)
      .find(o => /^Watch/.test(o.label))
      .act();
  });
  await film();
  await go(4);
  for (const k of ['Space', 'KeyS', 'ArrowLeft', 'KeyV', 'Space', 'KeyS', 'ArrowRight']) {
    await p.keyboard.press(k);
    await go(k === 'ArrowRight' ? 3 : 1);
  }
  const f = await p.evaluate(() => [game.watch.film.n, game.watch.film.eye.view, game.watch.film.slow]);
  say(f[1] === 1 && f[2] === true, `the keys do what they say: fight ${f[0]}, view ${f[1]}, slow ${f[2]}`);
  await p.evaluate(() => (game.watch.touched(), game.watch.film.buttons.list.click()));
  await p.waitForTimeout(300);
  const back = await p.evaluate(() => ({
    playing: game.shell.playing,
    room: game.vale.rooms.now?.club === game.cities[0].pit,
    show: game.cities[0].pit.show,
    off: Math.hypot(game.st.x - was[0], game.st.z - was[1]),
    T: game.st.T - was[2],
    coin: game.st.bag.coin - coin,
    first: document.querySelector('#watch .bout') === null,
  }));
  say(back.playing && back.room && !back.show && back.off < 0.7 && Math.abs(back.T) < 0.01 && !back.coin && back.first, `and one is back where one stood: ${JSON.stringify(back)}`); // prettier-ignore
} else
  for (const [i, n] of ns.entries()) {
    await p.evaluate(() => game.watch.on && game.watch.leave?.());
    await p.evaluate(
      ([n, great]) => {
        game.shell.prefs.bout = n - 1;
        game.watch.choose();
        game.watch.start(game.watch.list.find(s => s.id === (great ? 'great fights' : 'fights')));
      },
      [n, has('great')],
    );
    await p.waitForFunction(n => game.watch.on && game.watch.film?.tape?.card.n === n, n, {
      timeout: 200000,
    });
    await p.evaluate(v => (game.watch.film.eye.view = +v), arg('view', 0));
    let t = 0;
    for (const at of (arg('at', '6,20').split('/')[i] ?? '6').split(',').map(Number)) {
      await go(at - t);
      t = at;
      if (arg('round'))
        await p.evaluate(r => (game.watch.film.eye.turn(r, 0), game.watch.film.eye.cut()), +arg('round'));
      await shot(`${n} ${at}`);
      console.log(
        await p.evaluate(() =>
          JSON.stringify({
            t: game.watch.film.tape.t,
            stage: game.watch.film.tape.stage,
            words: document.querySelector('#watch .bout').innerText.split('\n').slice(0, 9),
            calls: game.stage.renderer.info.render,
          }),
        ),
      );
    }
    if (has('won')) {
      await p.evaluate(() => {
        const f = game.watch.film;
        while (!f.tape.over) f.tape.step(0.1);
      });
      for (const at of [3, 5]) (await go(at === 3 ? 3 : 2), await shot(`${n} won ${at}`));
      await go(8);
      const now = await p.evaluate(() => game.watch.film.n);
      say(now === n + 1, `and after fight ${n} comes fight ${now}`);
    }
  }
await b.close();
s.close();

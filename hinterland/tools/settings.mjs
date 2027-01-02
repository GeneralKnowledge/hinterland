// The sound switch and the settings: node hinterland/tools/settings.mjs [folder for pictures]
// With the sound off no AudioContext may ever be made, not in the game, nor in Watch, nor in a film; and all of it is remembered.
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const s = await serve(process.argv[3] ?? path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  pics = process.argv[2],
  ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
  p = await ctx.newPage();
let bad = 0;
const say = (ok, what) => {
    if (!ok) bad++;
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
  },
  shot = n => pics && p.screenshot({ path: `${pics}/${n}.png` }),
  open = async () => {
    await p.goto(s.url + (process.argv[3] ? 'index.html' : 'hinterland/index.html'));
    await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
      timeout: 90000,
    });
  },
  made = () => p.evaluate(() => window.MADE),
  press = (where, words) =>
    p.evaluate(
      ([where, words]) => {
        const l = [...document.querySelectorAll(where + ' button')].find(b =>
          b.textContent.startsWith(words),
        );
        l.click();
        return l.textContent;
      },
      [where, words],
    );
p.on('pageerror', e => say(false, e.stack.slice(0, 400)));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
  window.MADE = 0;
  const C = window.AudioContext;
  window.AudioContext = class extends C {
    constructor(...a) {
      super(...a);
      window.MADE++;
    }
  };
});
await open();
say((await press('#title', 'Sound')) === 'Sound: off', 'the button on the title turns it off');
await shot('title');
await press('#title', 'Settings');
await shot('settings');
await p.evaluate(() => {
  const row = w =>
      [...document.querySelectorAll('.leaf:not([hidden]) .pick')].find(r => r.textContent.startsWith(w)),
    tap = (w, b) => [...row(w).querySelectorAll('button')].find(x => x.textContent === b).click();
  tap('Bigger', 'On');
  tap('Show pictures', 'On');
  tap('How much is drawn', 'Less');
  const i = row('People').querySelector('input');
  i.value = 0.5;
  i.oninput();
});
await p.waitForTimeout(1200);
await shot('big');
await press('.leaf:not([hidden])', 'Close');
say(await p.evaluate(() => !document.getElementById('title').hidden), 'the page goes back to the title');
await open();
const now = await p.evaluate(() => ({
  off: game.sound.off,
  q: game.quality.name,
  people: game.quality.people,
  big: document.body.classList.contains('big'),
  frames: !!document.getElementById('frames'),
}));
say(now.off && now.q === 'low' && now.people > 0.4 && now.people < 0.6 && now.big && now.frames, 'all of it is remembered: ' + JSON.stringify(now)); // prettier-ignore
await p.evaluate(() => {
  game.shell.play();
  for (let i = 0; i < 90; i++) game.update(1 / 30);
  game.sound.step('sand', 1);
  game.sound.thud(1);
  game.draw(true);
});
say((await made()) === 0, 'playing with the sound off makes no AudioContext');
await p.evaluate(() => game.shell.pause());
await shot('menu');
await press('#menu', 'Settings');
await press('.leaf:not([hidden])', 'Close');
say(await p.evaluate(() => !document.getElementById('menu').hidden), 'the page goes back to the pause menu');
await p.evaluate(() => game.watch.choose());
await p.evaluate(() => game.watch.start(game.watch.list[0]));
await p.waitForTimeout(3000);
await shot('watch');
say((await made()) === 0, 'nor does Watch');
say((await press('#watch', 'Sound')) === 'Sound: on', 'it is turned on there');
await p.waitForTimeout(1500);
say(
  (await made()) === 1 && (await p.evaluate(() => game.sound.ctx?.state)) === 'running',
  'and is heard at once',
);
await press('#watch', 'Sound');
await p.waitForTimeout(1000);
say(
  await p.evaluate(() => game.sound.ctx === null && game.sound.kept.state === 'suspended'),
  'and off again: it rests',
);
await p.evaluate(() => game.watch.leave());
await open();
await p.evaluate(() => void game.films.list[0].play(() => {}));
await p.waitForFunction(() => game.films.clock?.now?.() > 2, null, { timeout: 280000 });
await shot('film');
say((await made()) === 0, 'nor does a film, and it goes on without');
await press('#cinema', 'Sound');
await p.waitForFunction(() => game.films.clock?.src, null, { timeout: 60000 }).catch(() => {});
say(await p.evaluate(() => !!game.films.clock?.src && game.sound.ctx.state === 'running'), 'turned on during the film, its sound joins in'); // prettier-ignore
await press('#cinema', 'Sound');
const [t, t1] = await p.evaluate(async () => {
  const { clock } = game.films, // BASE_TEST: no picture asks it by itself
    t = clock.now();
  for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 100)).then(() => clock.now());
  return [t, clock.t];
});
say(t1 > t + 1, 'turned off again, the film goes on');
await press('#cinema', 'Stop');
// BASE_TEST: nor does a picture notice by itself that it was pressed
await p.waitForFunction(() => (game.stage.hold?.(0), !game.films.on), null, { timeout: 60000 });
say(await p.evaluate(() => game.sound.ctx === null), 'and all is still when it is over');
console.log(bad ? `${bad} faults` : 'The switch and the settings work.');
await b.close();
process.exit(bad ? 1 : 0);

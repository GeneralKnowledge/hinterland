// Presses what a player would, on a phone's screen: Walk, Map, a place, Go there, Fly, Land, the menu. node roam/tools/press.mjs folder
import { serve, browser } from '../../base/tools/browser.mjs';
const out = process.argv[2] ?? '/tmp/roam',
  s = await serve(new URL('../..', import.meta.url).pathname),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })).newPage(),
  wrong = [],
  pic = n => p.screenshot({ path: `${out}/press-${n}.jpg`, type: 'jpeg', quality: 80, timeout: 20000 }),
  at = () => p.evaluate('[game.st.x | 0, game.st.z | 0, game.flight.on, game.shell.playing].join(" ")');
p.on('pageerror', e => wrong.push(e.stack ?? e.message));
await p.goto(`${s.url}roam/index.html`);
await p.waitForTimeout(6000);
await pic('growing');
await p.waitForFunction('window.game && !document.getElementById("go").disabled', null, { timeout: 90000 });
const press = async sel => p.evaluate(q => document.querySelector(q).click(), sel);
await press('#go');
await p.waitForTimeout(2500);
console.log('walking', await at());
await pic('walk');
await press('#map');
await p.waitForTimeout(3000);
await p.touchscreen.tap(195, 330);
await p.waitForTimeout(1500);
await pic('map');
await p.evaluate(() => [...document.querySelectorAll('#chart-card button')].find(e => /Go there/.test(e.textContent)).click());
await p.waitForTimeout(6000);
console.log('gone there', await at());
await press('#fly-up');
await p.waitForTimeout(6000);
console.log('flying', await at());
await pic('fly');
await press('#land');
await p.waitForTimeout(6000);
console.log('landed', await at());
await press('#pause');
await p.waitForTimeout(800);
await pic('menu');
console.log(wrong.length ? wrong.join('\n') : 'nothing went wrong');
await b.close();
s.close();

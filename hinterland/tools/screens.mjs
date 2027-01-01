// Can every page be used with a controller alone? node hinterland/tools/screens.mjs [folder for pictures]   (about a minute)
// Opens each page at 1280 by 800, goes from button to button with the cross, and says which can't be reached, can't be seen or are cut off at the side.
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(),
  pics = process.argv[2];
let bad = 0;
const say = (ok, what) => {
  if (!ok) bad++;
  console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
};
p.on('pageerror', e => say(false, e.stack.slice(0, 400)));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
  window.pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; // prettier-ignore
  navigator.getGamepads = () => [window.pad];
  let t = 1e6;
  window.press = i => {
    const { pads } = game.shell;
    pad.buttons[i] = { pressed: true, value: 1 };
    pads.step((t += 1000));
    pad.buttons[i] = { pressed: false, value: 0 };
    pads.step((t += 1000));
  };
  // From button to button until nothing new comes. What there is, and what was reached.
  window.walk = () => {
    const { shell } = game,
      box = shell.sheet?.el ?? [document.getElementById('menu'), document.getElementById('title')].find(e => !e.hidden), // prettier-ignore
      all = [...box.querySelectorAll('button,summary,input,a[href]')].filter(e => !e.disabled && e.getClientRects().length && e.checkVisibility() && getComputedStyle(e).visibility !== 'hidden'), // prettier-ignore
      seen = new Set(),
      name = e => e.textContent.trim().slice(0, 40) || e.getAttribute('aria-label') || e.closest('label')?.textContent || e.type, // prettier-ignore
      off = [];
    const note = () => {
      const e = document.activeElement;
      if (!all.includes(e)) return;
      const r = e.getBoundingClientRect();
      if (!seen.has(e) && (r.bottom < 0 || r.top > innerHeight || r.right > innerWidth + 1 || r.left < -1)) off.push(name(e)); // prettier-ignore
      seen.add(e);
    };
    press(13);
    note();
    // from each one that was reached, every way there is
    for (const e of seen)
      for (const way of e.type === 'range' ? [12, 13] : [12, 13, 14, 15]) {
        e.focus();
        press(way);
        note();
      }
    return { n: all.length, missed: all.filter(e => !seen.has(e)).map(name), off };
  };
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 100000,
});
const PAGES = {
  title: () => {},
  lives: () => game.life.choose({ nobody() {}, back: () => game.shell.title() }),
  settings: () => game.shell.settings.open(),
  pause: () => (game.shell.play(), game.update(1 / 30), game.village.who(), game.shell.pause()),
  you: () => (game.shell.play(), game.shell.aside(game.leaf)),
  gear: () => (game.shell.play(), game.shell.aside(game.gear)),
  people: () => (game.shell.play(), game.shell.aside(game.people)),
  heard: () => (game.shell.play(), game.shell.aside(game.talk)),
  shelf: () => (game.shell.play(), game.shell.aside(game.shelf)),
  how: () => (game.shell.play(), game.shell.aside(game.shell.explained)),
  build: () => (game.shell.play(), game.shell.aside(game.plans)),
  drawing: () => (game.shell.play(), game.shell.aside(game.sketch)),
  shop: () => (game.shell.play(), (game.st.bag.coin = 99), game.trade('smith', '“Good steel.”')),
  ware: () => document.querySelector('.ware:not(.not)').click(), // and something there opened
  talk: () => {
    game.shell.play();
    game.village.talk(game.village.book.grown()[0]);
  },
  topic: () => document.querySelector('.leaf.talk:not([hidden]) .chips button').click(),
  map: () => (game.shell.play(), game.shell.aside(game.chart)),
  trying: () => (game.shell.play(), game.shell.pause(), game.shell.more()),
  books: () => {
    game.shell.play();
    game.legends();
  },
  watch: () => (game.shell.play(), game.watch.choose()),
};
for (const [name, open] of Object.entries(PAGES)) {
  await p.evaluate(open);
  await p.waitForTimeout(150);
  const { n, missed, off } = await p.evaluate(() => walk());
  say(n && !missed.length && !off.length, `${name}: ${n - missed.length} of ${n} reached${missed.length ? '; not: ' + missed.join(' / ') : ''}${off.length ? '; out of sight: ' + off.join(' / ') : ''}`); // prettier-ignore
  if (pics) await p.screenshot({ path: path.join(pics, name + '.png') });
}
await p.evaluate(() => game.watch.leave());
const chosen = await p.evaluate(() => {
  game.shell.play();
  game.shell.aside(game.chart);
  game.chart.frame();
  const was = { ...game.chart.at };
  pad.axes[2] = 1;
  for (let i = 0; i < 20; i++) game.shell.pads.step(5e6 + i);
  pad.axes[2] = 0;
  game.shell.pads.step(6e6);
  return { moved: game.chart.at.x - was.x, card: !game.chart.card.hidden, on: document.activeElement.textContent }; // prettier-ignore
});
say(chosen.moved > 100 && chosen.card && /Fly/.test(chosen.on), `on the map the right stick moves the land and chooses a place: ${JSON.stringify(chosen)}`); // prettier-ignore
const left = await p.evaluate(() => (press(1), game.shell.playing));
say(left, 'and B leaves it');
const back = await p.evaluate(() => {
  game.shell.pause();
  game.shell.settings.open();
  press(1);
  return !document.getElementById('menu').hidden;
});
say(back, 'B goes from Settings back to the pause menu');
const turned = await p.evaluate(() => {
  const { shell } = game,
    on = () => shell.sheet?.el.querySelector('.marks [aria-current]')?.textContent,
    l = [];
  shell.play();
  game.book.open(game.leaf);
  shell.play();
  press(13); // the cross, downwards, opens the book
  for (let i = 0; i < 5; i++) (l.push(on()), press(5));
  press(4);
  l.push(on());
  press(1);
  return { l: l.join(), playing: shell.playing };
});
say(turned.l === 'You,Things,People,Heard,Map,Map' && turned.playing, `the shoulders turn the pages of the book: ${turned.l}`); // prettier-ignore
const said = await p.evaluate(() => {
  const { shell } = game,
    now = () => [...document.querySelectorAll('#hint p:not(.gone)')].map(e => e.textContent).join('|'),
    l = [];
  for (const o of [...shell.said]) document.getElementById('hint').replaceChildren(); // whatever the world has just said
  shell.said.length = 0;
  shell.hint('A sword.', 2);
  shell.hint('An axe.', 2);
  l.push(now() === 'An axe.');
  shell.hint('Somebody says something.', 6);
  l.push(now() === 'An axe.|Somebody says something.');
  shell.pause();
  shell.play();
  l.push(/Somebody says/.test(now()));
  l.push(
    game.st.heard.at(-1).t === 'Somebody says something.' && !game.st.heard.some(o => o.t === 'An axe.'),
  );
  return l;
});
say(said.every(Boolean), `what is said stands one under the other, outlasts a pause and can be read again: ${said}`); // prettier-ignore
console.log(bad ? `${bad} faults` : 'Every page works with a controller.');
await b.close();
process.exit(bad ? 1 : 0);

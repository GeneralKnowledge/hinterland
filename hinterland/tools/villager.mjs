// Being somebody of Birchholt: choosing them on a small screen, stepping out of their own door, their thoughts, their chest, and talking to a
// neighbour about what is between the two of them. node hinterland/tools/villager.mjs [seed]. LOOK=folder keeps pictures.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const seed = +(process.argv[2] ?? 752088),
  { LOOK } = process.env,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
  console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
  if (!ok) process.exitCode = 1;
};
const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); // a Steam Deck's screen
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text()));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
  window.run = n => { for (let i = 0; i < n; i++) game.update(1 / 30); }; // prettier-ignore
  window.shown = () =>
    [...document.querySelectorAll('button')].filter(e => e.getClientRects().length && !e.closest('[hidden]'));
  window.reply = like => shown().find(e => like.test(e.textContent));
  window.page = () => [...document.querySelectorAll('.leaf')].find(e => !e.hidden)?.innerText ?? '';
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
const look = async name => {
  if (!LOOK) return;
  await p.evaluate(() => (game.update(0.001), game.draw(true)));
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
await p.evaluate(() => game.life.choose({ nobody() {}, done: () => game.shell.play() }));
await look('1-who');
say(await p.evaluate(() => !!reply(/^Somebody of Birchholt/)), 'it is on the page where one chooses');
const t = Date.now();
await p.evaluate(seed => game.life.people({ seed, done: () => game.shell.play() }), seed);
console.log(`      the villages took ${((Date.now() - t) / 1000).toFixed(1)} s`);
await look('2-cast');
console.log(await p.evaluate(() => page()));
await p.evaluate(() => !shown().some(e => /^\S+, \d+$/.test(e.textContent)) && reply(/^Anybody/).click());
const who = await p.evaluate(() => { const e = shown().find(e => /^\S+, \d+$/.test(e.textContent)); e.click(); return e.textContent; }); // prettier-ignore
const w = Date.now();
await p.waitForFunction(() => !!reply(/^Begin$/), null, { timeout: 60000 });
console.log(`      and getting up ${((Date.now() - w) / 1000).toFixed(1)} s`);
await look('3-opening');
console.log('\n' + (await p.evaluate(() => page())));
await p.evaluate(() => (reply(/^Begin$/).click(), (game.weather.next = 1e9), run(20)));
const at = await p.evaluate(() => { const v = game.life.now, d = game.village.door(v.h); return { rough: !!d.rough, far: Math.hypot(d.x - game.st.x, d.z - game.st.z), body: game.woods.people.list.some(o => o.p.id === game.village.number(v.me)) }; }); // prettier-ignore
say(!at.rough && at.far < 6, `${who} stands ${at.far.toFixed(1)} m from their own door`);
say(!at.body, 'and there is no second one of them about');
await look('4-door');
say(await p.evaluate(() => { const v = game.life.now, d = game.village.door(v.h); game.set({ x: d.x, z: d.z, y: game.ground.h(d.x, d.z) }); run(2); const h = v.hands(game.st)[0]; h?.act(); return !!h && /In the house/.test(page()); }), 'the house and its chest'); // prettier-ignore
await look('5-house');
await p.evaluate(() => game.shell.play());
const talked = await p.evaluate(() => {
  const v = game.life.now,
    { L } = v,
    seen = [];
  for (const q of L.grown()) { if (q === v.me) continue; const n = v.lines(q, () => {}).filter(x => x.act).length; if (n) seen.push([q, n]); } // prettier-ignore
  seen.sort((x, y) => y[1] - x[1]);
  if (!seen.length) return null;
  game.village.talk(seen[0][0]);
  return { n: seen.length, text: page() };
});
say(!!talked, `${talked?.n} people with whom there is something to settle`);
console.log(talked?.text.slice(0, 900));
await look('6-talk');
await p.evaluate(() => (game.shell.play(), game.life.notes())).then(l => console.log('\n' + l.join('\n')));
const day = await p.evaluate(() => (game.sleep(true), game.life.now.L.b.day));
await p.waitForTimeout(2500); // the eyes close first
say(await p.evaluate(() => (run(90), game.life.now.L.b.day)) === day + 1, `the next morning ${await p.evaluate(() => game.life.now.name)} is still themselves`); // prettier-ignore
await look('7-morning');
await b.close();
s.close?.();
process.exit();

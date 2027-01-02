// Rats in one's own house, a child who begs for a cat, and the cat, in the real game: node hinterland/tools/pests.mjs [seed]. LOOK=folder keeps pictures.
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
const p = await (
  await b.newContext({ viewport: { width: 800, height: 500 }, deviceScaleFactor: +(process.env.SCALE ?? 1) })
).newPage();
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text()));
// nothing is drawn but the pictures: the machine that tries this has no graphics card
await p.addInitScript(() => {
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const draws = WebGL2RenderingContext.prototype[k];
    WebGL2RenderingContext.prototype[k] = function (...a) { if (window.PICTURE) draws.apply(this, a); }; // prettier-ignore
  }
  const next = window.requestAnimationFrame;
  window.requestAnimationFrame = f => (window.STILL ? 0 : next.call(window, f));
});
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
  window.run = n => { for (let i = 0; i < n; i++) game.update(1 / 30); }; // prettier-ignore
  window.shown = () =>
    [...document.querySelectorAll('button')].filter(e => e.getClientRects().length && !e.closest('[hidden]'));
  window.reply = like => shown().find(e => like.test(e.textContent));
  window.page = () => [...document.querySelectorAll('.leaf')].find(e => !e.hidden)?.innerText ?? '';
});
await p.goto(s.url + 'hinterland/index.html', { timeout: 90000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
const look = async name => {
  if (!LOOK) return;
  await p.evaluate(() => ((window.PICTURE = true), game.update(0.001), game.draw(true)));
  await p.screenshot({ path: path.join(LOOK, name + '.png'), timeout: 90000 });
  await p.evaluate(() => (window.PICTURE = false));
};
await p.evaluate(seed => game.life.people({ seed, done: () => game.shell.play() }), seed);
await p.evaluate(() => !shown().some(e => /^\S+, \d+$/.test(e.textContent)) && reply(/^Anybody/).click());
await p.evaluate(() =>
  shown()
    .find(e => /^\S+, \d+$/.test(e.textContent))
    .click(),
);
await p.waitForFunction(() => !!reply(/^Begin$/), null, { timeout: 60000 });
await p.evaluate(() => (reply(/^Begin$/).click(), (window.STILL = true), (game.weather.next = 1e9), run(5)));
// somebody of Birchholt with a child at home, and rats
const who = await p.evaluate(() => {
  const v = game.life.now,
    { L } = v,
    { b } = L,
    small = h => b.members(h).find(q => L.age(q) > 5 && L.age(q) < 14 && !b.get(q).ill),
    h = b.members(b.place(v.me)).find(h => small(h) && L.age(L.head(h)) > 20 && !game.village.door(h).rough),
    me = L.head(h),
    kid = small(h);
  v.s.p = L.rest.you = me;
  while (L.has(h, 'cat')) L.animals.leaves(h, 'cat');
  L.gain(h, 'grain', 200);
  const rats = b.tell('mice', { to: h, what: 'rats', place: b.place(h) });
  L.pests.r.at[h] = { kind: 'rats', n: 14, e: rats, eaten: 0 };
  const e = b.tell('begged', { by: kid, to: me, what: 'cat', n: 1, place: b.place(h), why: [rats], more: { for: 'rats' } }); // prettier-ignore
  L.pests.r.begs[h] = { p: kid, to: me, what: 'cat', n: 1, e, due: b.day + 14 };
  const d = game.village.door(h);
  game.set({
    x: d.x - 5 * Math.sin(d.yaw),
    z: d.z - 5 * Math.cos(d.yaw),
    yaw: d.yaw + Math.PI,
    pitch: -0.15,
  });
  v.callers.clear();
  v.s.calls = { day: b.day, n: 0, next: 0, had: ['table'] };
  return { h, me: b.get(me).name, kid: b.get(kid).name, t: game.date() % 1 };
});
console.log('     ', JSON.stringify(who));
say(await p.evaluate(h => game.village.rats().some(o => o.id === h), who.h), 'the rats have their hole by the door'); // prettier-ignore
await p.evaluate(() => run(90));
say(await p.evaluate(() => [...game.smalls.rats.values()].flat().some(b => b)), 'and are there');
const came = await p.evaluate(() => {
  const { callers } = game.life.now;
  for (let i = 0; i < 60 && !callers.now?.here; i++) run(30);
  return callers.now && { kind: callers.now.kind, here: callers.now.here, p: callers.now.p };
});
say(came?.kind === 'begs' && came.here, `a child comes and asks (${JSON.stringify(came)})`);
if (came) {
  await look('1-comes');
  await p.evaluate(q => game.village.talk(q), came.p);
  console.log((await p.evaluate(() => page())).slice(0, 700));
  await look('2-asks');
  await p.evaluate(() => reply(/^Yes/)?.click());
  console.log((await p.evaluate(() => page())).slice(0, 300));
  await look('3-yes');
}
await p.evaluate(() => (game.shell.play(), run(120)));
say(await p.evaluate(h => game.life.now.L.has(h, 'cat') === 1, who.h), 'there is a cat in the house');
const cat = await p.evaluate(h => { const c = game.yard.farm.shown.find(b => b.kind === 'cat' && b.id?.startsWith(h + '.')); return c && { id: c.id, x: c.x, z: c.z }; }, who.h); // prettier-ignore
say(!!cat, 'and in the yard to be seen');
if (cat) {
  // from four sides, for something may stand before it
  for (let i = 0; i < 4; i++) {
    await p.evaluate(({ id, a }) => { const { x, z } = game.yard.farm.shown.find(b => b.id === id), d = 2.2; game.st.first = true; game.set({ x: x + d * Math.sin(a), z: z + d * Math.cos(a), yaw: a, pitch: -0.6 }); run(1); }, { id: cat.id, a: 0.8 + i * 1.57 }); // prettier-ignore
    await look(`4-cat-${i}`);
  }
}
const door = await p.evaluate(h => { const d = game.village.door(h); game.set({ x: d.x, z: d.z }); run(2); game.life.now.hands(game.st).find(o => /Your house/.test(o.label))?.act(); return page(); }, who.h); // prettier-ignore
say(/The cat has found out/.test(door), 'the page of the house says so');
await look('5-house');
await p.evaluate(() => { game.shell.play(); const { L } = game.life.now; for (let i = 0; i < 12; i++) L.step(); }); // prettier-ignore
say(await p.evaluate(h => !game.life.now.L.pests.r.at[h] && !game.village.rats().some(o => o.id === h), who.h), 'twelve days later they are gone'); // prettier-ignore
await b.close();
s.close?.();
process.exit();

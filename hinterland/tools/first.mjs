// The first half hour, as somebody has it who presses Begin and has never played: node hinterland/tools/first.mjs [seed]. It is played by the clock, and what is
// said, who comes and what is answered is written down with the minute. LOOK=folder keeps pictures; PHONE=1 on an upright phone; PART=feast leaves the morning out; PICK=n always gives the n-th answer; PAD=1 answers with a controller; DAYS=n goes on for n days.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const { LOOK, PHONE, PICK } = process.env,
  seed = +(process.argv[2] ?? 1),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  began = Date.now();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
  console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
  if (!ok) process.exitCode = 1;
};
const p = await (await b.newContext(PHONE ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } })).newPage(); // prettier-ignore
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text()));
// without pictures nothing is drawn at all: the machine that tries this has no graphics card, and would spend most of its time on that
if (!LOOK) await p.addInitScript(() => { for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; }); // prettier-ignore
await p.addInitScript(() => {
  window.BASE_TEST = 'lives';
  window.BASE_DETAIL = 64;
  window.shown = () => [...document.querySelectorAll('button')].filter(e => e.getClientRects().length && !e.closest('[hidden]'));
  window.reply = like => shown().find(e => like.test(e.textContent));
  window.page = () => [...document.querySelectorAll('.leaf,.parley')].find(e => !e.hidden)?.innerText ?? '';
});
await p.goto(s.url + 'hinterland/index.html', { timeout: 90000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 100000 }); // prettier-ignore
const look = async (name, page) => {
  if (!LOOK) return;
  if (!page) await p.evaluate(() => (game.update(0.001), game.draw(true)));
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
console.log(`      ${((Date.now() - began) / 1000).toFixed(0)} s until the title`);
const t = Date.now();
await p.evaluate(seed => {
  let n = seed * 7919; // the same worlds each time, for whoever compares
  game.life.looks();
  game.life.first.seed = () => ((n += 104729), n % 1e6);
  document.getElementById('go').click();
}, seed);
await p.waitForTimeout(LOOK ? 3000 : 0);
await look('1-waiting', true);
await p.waitForFunction(() => !!reply(/^Begin$/), null, { timeout: 110000 });
console.log(`      ${((Date.now() - t) / 1000).toFixed(1)} s until one may begin; world ${await p.evaluate(() => game.st.seed)}`); // prettier-ignore
await look('2-who', true);
console.log('\n' + (await p.evaluate(() => page())) + '\n');
await p.evaluate(() => reply(/^Begin$/).click());
await look('3-door');
// What somebody does who is a little curious: goes towards whoever calls, answers, fishes some, lays it on the table, sits down.
await p.evaluate(pick => {
  const { st, shell } = game,
    v = game.life.now;
  window.log = [];
  const at = () => `${Math.floor(window.clock / 60)}:${String(Math.floor(window.clock % 60)).padStart(2, '0')}`;
  window.note = t => log.push(`${at()}  ${t}`);
  window.clock = 0;
  const hint = shell.hint.bind(shell);
  shell.hint = (t, ...a) => (note(t), hint(t, ...a));
  let n = 0;
  window.step = (secs, d = 0.2) => {
    for (let t = 0; t < secs; t += d) {
      if (shell.sheet) return; // a page has opened by itself
      if (!shell.playing) shell.play(); // without a window of its own the mouse cannot be held, and then the game pauses
      game.update(d);
      window.clock += d;
      const o = v.callers.now;
      if (o?.here && !o.told && !shell.paused) {
        game.village.talk(o.p);
        const q = game.village.leaf,
          ways = o.ways;
        note(`   ${o.b.name}: ${o.says}`);
        const k = pick === undefined ? n++ % Math.max(1, ways.length - 1) : Math.min(ways.length - 1, pick);
        const b = [...q.el.querySelectorAll('button')].find(e => e.textContent === ways[k][0]);
        if (!b) note('FAULT no such button: ' + ways[k][0]);
        window.onTalk?.(o.kind);
        b?.click();
        note(`   > ${ways[k][0]}`);
        note(`   ${o.b.name}: ${game.village.reply}`);
        shell.play();
      }
    }
  };
}, PICK === undefined ? undefined : +PICK);
const go = (secs, d) => p.evaluate(([secs, d]) => step(secs, d), [secs, d]),
  flush = async () => console.log((await p.evaluate(() => log.splice(0))).join('\n'));
await go(14);
await flush();
if (LOOK) {
  // the page of the first who comes, as it stands before anything is answered
  await p.evaluate(() => {
    for (let i = 0; i < 400 && !game.life.now.callers.now?.here; i++) game.update(0.2), (window.clock += 0.2);
    const o = game.life.now.callers.now;
    if (o) game.village.talk(o.p);
  });
  await look('4-talk', true);
  await p.evaluate(() => game.shell.play());
}
await look('4-first-word');
// with nothing but a controller: the first answer is chosen with the button that says yes, and the page shut with the one that says no
if (process.env.PAD) {
  say(
    await p.evaluate(() => {
      const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; // prettier-ignore
      navigator.getGamepads = () => [pad];
      let t = 1e6;
      const { shell, village, life } = game,
        press = i => {
          for (const on of [true, false]) ((pad.buttons[i] = { pressed: on, value: +on }), shell.pads.step((t += 1000)));
        };
      for (let i = 0; i < 400 && !life.now.callers.now?.here; i++) (game.update(0.2), (window.clock += 0.2));
      const o = life.now.callers.now;
      if (!o) return false;
      village.talk(o.p);
      for (let i = 0; i < 6 && !village.reply; i++) press(i ? 13 : 0), i && press(0);
      const said = village.reply;
      press(1);
      return !!said && !shell.sheet;
    }),
    'somebody who has come can be answered with a controller alone',
  );
}
if (process.env.PART === 'feast') await p.evaluate(() => ((game.st.T = 0.395), game.update(0)));
else for (let i = 0; i < 8; i++) {
  await go(40);
  await flush();
}
await look('5-morning');
if (process.env.WHY) console.log(await p.evaluate(async () => {
  const { business } = await import('/hinterland/js/life/business.js'), v = game.life.now, c = v.callers, w = game.village; // prettier-ignore
  return JSON.stringify({ s: v.s.calls, playing: game.shell.playing, paused: game.shell.paused, sheet: game.shell.sheet?.el.innerText, out: game.st.out, at: [game.st.x, game.st.z], home: v.home, now: !!c.now, going: c.going.length, t: game.date() % 1, within: w.within(game.st.x, game.st.z, 260), place: w.b.place(v.me), l: business(v.L, v.me, c.x).map(o => { const b = game.woods.people.list.find(q => q.world === w.world && q.p.id === w.number(o.p)), d = w.door(w.L.home(o.p)); return [o.kind, w.b.get(o.p).name, !!b, b?.party?.kind, b && Math.hypot(b.x - game.st.x, b.z - game.st.z) | 0, d.rough, Math.hypot(d.x - game.st.x, d.z - game.st.z) | 0]; }) }); // prettier-ignore
}));
// two fish, as if they had been caught: how that plays is tried by tools/angling
await p.evaluate(() => {
  game.angling.keep({ trout: 2, perch: 1 });
  const d = game.village.door(game.life.now.h);
  game.set({ x: d.x, z: d.z, y: game.ground.h(d.x, d.z) });
});
await go(1);
say(await p.evaluate(() => { const h = game.life.now.hands(game.st).find(o => /feast/.test(o.label)); h?.act(); return !!h; }), 'what was caught can be put by at the door'); // prettier-ignore
for (let k = 0; k < 20 && (await p.evaluate(() => game.date() % 1 < 0.425)); k++) await go(20);
await flush();
const seat = await p.evaluate(() => { const h = game.feastday.abouts(game.life.now.me, game.date() % 1); if (!h) return null; game.set({ x: h.way[1][0], z: h.way[1][1] }); return true; }); // prettier-ignore
say(seat, 'there is a place at the table');
await go(25);
say(await p.evaluate(() => { const h = game.life.now.hands(game.st).find(o => /^Sit/.test(o.label)); h?.act(); return !!h && game.life.sits; }), 'and one can sit down on it'); // prettier-ignore
await go(4);
await look('6-table');
await go(110);
await flush();
await look('7-table-later');
say(await p.evaluate(() => game.life.now.word === 'Stay till dusk'), 'when all is said one may stay till dusk');
await p.evaluate(() => game.life.strike());
await p.waitForTimeout(600);
await go(10);
await look('8-fire');
await p.evaluate(() => game.life.now.hands(game.st).find(o => o.label === 'Dance')?.act());
await go(6);
await look('9-dance');
await flush();
await p.evaluate(() => game.sleep(true, 'Morning, in your own bed.'));
await p.waitForTimeout(600);
await p.evaluate(() => step(4));
await flush();
console.log('\n' + (await p.evaluate(() => page())) + '\n');
await look('10-after', true);
say(await p.evaluate(() => !!reply(/^Say how it was/)), 'the morning after is told');
await p.evaluate(() => reply(/^Say how it was/)?.click());
await look('11-questions', true);
// and then the life goes on: DAYS=100 days, an hour at a time, with two minutes of play in each, whoever comes answered, and now and then a break
if (process.env.DAYS) {
  await p.evaluate(() => game.shell.play());
  const came = {};
  for (let d = 0; d < +process.env.DAYS; d++) {
    const o = await p.evaluate(d => {
      try {
        const kinds = [];
        window.onTalk = k => kinds.push(k);
        for (let h = 0; h < 24; h++) {
          game.st.T += 1 / 24;
          game.st.hp = 1;
          game.living.advance(game.date());
        }
        step(100, 0.5); // long enough for somebody to come
        if (game.shell.sheet) kinds.push('a page: ' + page().slice(0, 60)), game.shell.play();
        if (d % 25 === 24) game.recall(JSON.parse(JSON.stringify(game.shell.state())));
        return { kinds, log: log.splice(0).filter(x => /FAULT|undefined|NaN|null/.test(x)), me: game.life.now?.name ?? 'nobody any more' };
      } catch (e) {
        return { bad: e.stack.slice(0, 500) };
      }
    }, d);
    if (o.bad || o.log.length) say(false, `day ${d}: ${o.bad ?? o.log.join(' ')}`);
    for (const k of o.kinds ?? []) came[k] = (came[k] ?? 0) + 1;
    if (o.me !== came.me) console.log(`      day ${d}: ${(came.me = o.me)}`);
  }
  console.log('      who came:', JSON.stringify(came));
}
console.log(`      ${((Date.now() - began) / 1000).toFixed(0)} s`);
await b.close();
s.close?.();
process.exit();

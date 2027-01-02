// The worlds kept to begin in (js/worlds.js, worlds/): puts one there, and looks whether those that are there still are what is said of them.
//   node hinterland/tools/worlds.mjs add <id> <file.json.gz of longrun.mjs KEEP=...> [day]     writes worlds/<id>.json, lived on to the morning of that day; its words go into worlds/list.js by hand
//   node hinterland/tools/worlds.mjs check [ids]      opens each in the game, lives ten days on in it, and begins in it as everybody one could be. LOOK=<folder> keeps pictures
//   node hinterland/tools/longrun.mjs <folder> <id> <years>      lives on in one of them, to see what a change does to it
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { serve, browser } from '../../base/tools/browser.mjs';
import { VERSION } from '../js/game/state.js';
const [what, id, from, day] = process.argv.slice(2),
  home = path.resolve(import.meta.dirname, '../worlds');

if (what === 'add') {
  let text = gunzipSync(fs.readFileSync(from)).toString();
  const w = JSON.parse(text),
    begins = w.era + w.T;
  if (day && +day > begins) {
    // on to the day that is wanted, by the same rules and so to the same end as where it was seen
    const s = await serve(path.resolve(import.meta.dirname, '../..')),
      b = await browser(),
      p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
    await p.addInitScript(() => Object.assign(window, { BASE_TEST: true, BASE_DETAIL: 32 }));
    await p.goto(s.url + 'hinterland/index.html', { timeout: 240000 });
    await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
    text = await p.evaluate(async ([t, hours]) => {
      const g = window.game;
      window.requestAnimationFrame = () => 0; // nobody looks, and a picture takes longer than a day
      g.recall(JSON.parse(t));
      g.living.settle();
      g.roads.trade.near = () => false;
      for (let h = 0; h < hours; h++) ((g.st.T += 1 / 24), g.living.advance(g.date()));
      return JSON.stringify(g.shell.state());
    }, [text, (+day - Math.floor(begins)) * 24]); // prettier-ignore
    await b.close();
    s.close();
  }
  // only the world, and nothing of a traveller who was never there
  const { worlds, book, seed, era, T } = JSON.parse(text),
    now = era + T,
    o = { version: VERSION, seed, era: Math.floor(now), T: now - Math.floor(now) };
  fs.writeFileSync(path.join(home, id + '.json'), JSON.stringify({ ...o, zip: gzipSync(JSON.stringify({ book, worlds }), { level: 9 }).toString('base64') })); // prettier-ignore
  console.log(`${id}: day ${o.era} of world ${seed}, ${Math.round(fs.statSync(path.join(home, id + '.json')).size / 1000)} kB`); // prettier-ignore
  for (const e of book.deeds.slice(-12)) console.log(Math.floor(e.day), e.kind);
} else if (what === 'check') {
  const { WORLDS } = await import('../worlds/list.js'),
    { LOOK } = process.env,
    s = await serve(path.resolve(import.meta.dirname, '../..')),
    say = (ok, t) => {
      console.log(`${ok ? 'fine ' : 'FAULT'} ${t}`);
      if (!ok) process.exitCode = 1;
    };
  if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
  let now = '';
  const b = await browser(),
    p = await (
      await b.newContext({ viewport: LOOK ? { width: 960, height: 600 } : { width: 320, height: 200 } })
    ).newPage();
  p.on('pageerror', e => say(false, `${now}: ${e.stack}`));
  p.on('console', m => m.type() === 'error' && say(false, `${now}: ${m.text()}`));
  await p.addInitScript(() => {
    window.BASE_TEST = true;
    window.BASE_DETAIL = 64;
    window.shown = () => [...document.querySelectorAll('button')].filter(e => e.getClientRects().length && !e.closest('[hidden]')); // prettier-ignore
    window.press = t =>
      shown()
        .find(e => e.textContent.startsWith(t))
        .click();
    window.page = () => [...document.querySelectorAll('.leaf')].find(e => !e.hidden)?.innerText ?? '';
  });
  await p.goto(s.url + 'hinterland/index.html', { timeout: 240000 });
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
  await p.evaluate(() => (window.requestAnimationFrame = () => 0)); // without a graphics card each picture takes seconds: only those that are asked for
  for (const w of WORLDS.filter(w => !id || id.split(',').includes(w.id))) {
    now = w.id;
    const look = async name => {
        if (!LOOK) return;
        await p.evaluate(() => (game.update(0.001), game.draw(true)));
        await p.screenshot({ path: path.join(LOOK, `${w.id}-${name}.png`) });
      },
      opens = async () => {
        await p.evaluate(id => game.life.world(id, { done: () => game.shell.play() }), w.id);
        return p.evaluate(() => page());
      },
      t = Date.now(),
      text = await opens();
    say(w.tells.every(x => text.includes(x.slice(0, 40))), `${w.id} opens in ${((Date.now() - t) / 1000).toFixed(1)} s, on day ${await p.evaluate(() => Math.floor(game.date()))}`); // prettier-ignore
    await look('1-page');
    const lived = await p.evaluate(() => {
      const before = game.ledger.s.deeds.at(-1)?.id;
      for (let h = 0; h < 240; h++) ((game.st.T += 1 / 24), game.living.advance(game.date()));
      return { more: game.ledger.s.deeds.at(-1)?.id - before, coin: Number.isFinite(game.till.all) };
    });
    say(lived.more > 0 && lived.coin, `     ${lived.more} deeds in the ten days after`);
    const CRAFT = 'Somebody with a craft', // has a page of its own
      reads = () => p.evaluate(() => shown().filter(e => e.closest('.leaf')).map(e => e.textContent)), // prettier-ignore
      all = [];
    await opens();
    for (const who of await reads()) {
      if (/^(Close|Back|×|Somebody of)/.test(who) || !who.trim()) continue;
      if (who !== CRAFT) {
        all.push([who]);
        continue;
      }
      await opens();
      await p.evaluate(t => press(t), who);
      for (const k of await reads())
        if (!/^(Close|Back|×|Somebody else)/.test(k) && k.trim()) all.push([who, k]);
    }
    for (const way of all) {
      const who = way.at(-1);
      await opens();
      for (const t of way) await p.evaluate(t => press(t), t);
      if (!/^Nobody/.test(who)) {
        await p.waitForFunction(() => shown().some(e => e.textContent === 'Begin'), null, {
          timeout: 200000,
        });
        if (LOOK) console.log((await p.evaluate(() => page())).replace(/^/gm, '        '));
        await p.evaluate(() => press('Begin'));
      }
      const st = await p.evaluate(() => {
        for (let i = 0; i < 60; i++) game.update(1 / 30);
        const { x, y, z } = game.st;
        return { ok: [x, y, z].every(Number.isFinite) && game.shell.playing, x, z, kind: game.st.life?.kind ?? 'nobody' }; // prettier-ignore
      });
      say(st.ok, `     ${st.kind} begins at ${Math.round(st.x)}, ${Math.round(st.z)}`);
      await look(st.kind);
    }
    await opens();
    await p.evaluate(() => press('Somebody of'));
    say(await p.evaluate(() => shown().some(e => /^\S+, \d+$/.test(e.textContent) || /^Anybody/.test(e.textContent))), '     and there are villagers to be'); // prettier-ignore
    await look('2-cast');
  }
  await b.close();
  s.close();
} else console.log('add or check');

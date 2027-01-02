// Do the lives that are lived by some work hold together in the game itself? node hinterland/tools/working.mjs [farmer] ...    LOOK=folder keeps pictures.
// farmer: a strip is worked, corn is loaded, sold and bought, the chest is used, a night is slept, and the farm goes to somebody else; then an empty house is taken over.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  { LOOK } = process.env,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  },
  p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
p.on('pageerror', e => say(false, e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 });
await p.evaluate(() => {
  document.getElementById('title').hidden = true;
  Object.assign(window, {
    run: n => {
      for (let i = 0; i < n; i++) game.update(1 / 30);
    },
    me: () => game.life.now,
    hand: like => [...game.life.hands(game.st), ...game.farms.hands(game.st)].find(h => like.test(h.label)),
    go: (x, z) => {
      game.set({ x, z, yaw: 0, pitch: 0 });
      game.shell.play();
      game.weather.next = 1e9;
      game.st.hp = 1;
      run(6);
      game.tend(0, true);
      run(2);
    },
    words: () => [...document.querySelectorAll('.leaf')].find(e => !e.hidden)?.innerText ?? '',
    reply: like => {
      const find = () => [...document.querySelectorAll('.leaf button')].find(e => e.getClientRects().length && !e.closest('[hidden]') && like.test(e.textContent)); // prettier-ignore
      const chips = () => [...document.querySelectorAll('.leaf:not([hidden]) .chips button')];
      let e = find();
      for (let i = 0; !e && i < chips().length; i++) (chips()[i].click(), (e = find()));
      if (e) e.click();
      return !!e;
    },
    begin: async (file, name, seed) => {
      const K = (await import(`./js/life/${file}.js`))[name];
      await game.life.begin(K, { ...(seed && { seed }), long: 2 });
      const text = words();
      game.shell.play();
      game.weather.next = 1e9;
      run(20);
      return text;
    },
  });
});
const look = async name => {
  if (!LOOK) return;
  await p.evaluate(() => (game.update(0.001), game.draw(true)));
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
const all = {
  async farmer() {
    console.log(await p.evaluate(() => begin('farmer', 'Farmer')));
    await look('farmer-start');
    const r = await p.evaluate(async () => {
      const { turn } = await import('./js/steading.js'),
        { place } = await import('base/strips.js').catch(() => import('../base/strips.js')),
        out = {},
        f = me();
      // a day on which something has to be done
      for (let i = 0; i < 60 && !f.todo.length; i++) (game.set({ T: Math.floor(game.st.T) + 1.25 }), run(40));
      const q = f.todo[0];
      if (!q) return { none: true };
      const [u, v] = place(q.s.f, q.s.u, 0);
      go(f.o.x + q.s.f.x + u, f.o.z + q.s.f.z + v);
      out.label = hand(/your strip/)?.label;
      const before = f.h.mine.grain,
        at = game.st.T;
      for (let i = 0; i < 12; i++) {
        hand(/your strip/)?.act();
        run(150);
      }
      out.left = f.todo.filter(k => k.key === q.key && k.s.n === q.s.n && k.s.k === q.s.k).length;
      out.hours = (game.st.T - at) * 24;
      out.grain = [before, f.h.mine.grain];
      out.tools = { ...f.s.w.tools };
      return out;
    });
    console.log(r);
    say(/your strip/.test(r.label ?? ''), `something is to be done on a strip: ${r.label}`);
    say(r.left === 0, 'and it can be finished');
    await look('farmer-strip');
    const home = await p.evaluate(() => {
      const f = me();
      f.h.mine.grain += 12;
      game.farms.talk({ name: f.mate.name, at: { o: f.o, h: f.h, who: f.mate } });
      const text = words(),
        load = reply(/Load/);
      const take = reply(/Take \d+ coin out/);
      return { text, load, take, sacks: f.s.sacks, coin: game.st.bag.coin };
    });
    console.log(home.text);
    say(home.load && home.sacks > 0, `the loft gives ${home.sacks} sacks`);
    say(home.take && home.coin > 0, `and the chest some coin: ${home.coin}`);
    await look('farmer-home');
    const sold = await p.evaluate(() => {
      const f = me(),
        q = f.store(),
        had = game.st.bag.coin,
        whole = game.roads.trade.s.nodes[f.market.id].coin;
      go(q.x, q.z);
      const q2 = f.store();
      go(q2.x, q2.z);
      const h = hand(/Sell your corn/);
      h?.act();
      const text = words(),
        ok = reply(/Sell all of it/);
      return { text, ok, had, now: game.st.bag.coin, whole, left: game.roads.trade.s.nodes[f.market.id].coin };
    });
    console.log(sold.text);
    say(sold.ok && sold.now > sold.had, `corn is sold: ${sold.had} to ${sold.now}`);
    say(Math.abs(sold.now - sold.had - (sold.whole - sold.left)) < 1, 'and the coin came out of the town');
    await look('farmer-store');
    const end = await p.evaluate(() => {
      const f = me(),
        [x, z] = [f.start().x, f.start().z];
      go(x, z);
      game.set({ T: Math.floor(game.st.T) + 0.8 });
      run(10);
      const sleep = hand(/sleep/)?.label;
      const notes = f.notes();
      const line = f.h.line,
        o = f.o;
      game.farms.talk({ name: f.mate.name, at: { o, h: f.h, who: f.mate } });
      reply(/Give the farm up/);
      reply(/Yes. Go/);
      const next = game.farms.life.s.at[o.id].homes.find(h => h.line === line);
      return { sleep, notes, life: game.st.life, next: next?.folk[0].name, mine: !!next?.mine };
    });
    console.log(end);
    say(end.life === null && end.next && !end.mine, `${end.next} has the farm now`);
    const again = await p.evaluate(async () => {
      const { sites } = await import('./js/steading.js'),
        L = game.farms.life,
        o = sites.filter(o => !o.estate && L.s.at[o.id].homes.length > 1)[0],
        A = L.s.at[o.id],
        h = A.homes.at(-1);
      // a house whose people have gone
      game.roads.trade.s.nodes[o.id].folk -= h.folk.length;
      for (const p of [...h.folk]) L.goes(p.id);
      const q = o.plots[h.i];
      go(q.x, q.z - q.d);
      let w;
      for (let a = 0; a < 6.3 && !w; a += 0.5) (go(q.x + Math.sin(a) * (q.d / 2 + 2.5), q.z + Math.cos(a) * (q.d / 2 + 2.5)), (w = hand(/Look at the/)));
      w?.act();
      const text = words(),
        ok = reply(/Take it over/);
      run(30);
      return { text, ok, notes: me()?.notes(), life: game.st.life?.kind };
    });
    console.log(again);
    say(again.ok && again.life === 'farmer', 'an empty house is taken over');
  },
};
for (const k of only.length ? only : Object.keys(all)) await all[k]();
await b.close();
s.close?.();
process.exit();

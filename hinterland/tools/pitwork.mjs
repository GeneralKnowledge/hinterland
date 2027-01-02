// The house behind a fighting pit as a place where one works: sent out for barley and back with it, the keeper, somebody who cannot stand, a coin lent; and in the evening mugs,
// the rake between two bouts, and somebody's corner from their name being called until it is over. Whether each of them can be begun, and what it leaves behind.
//   node hinterland/tools/pitwork.mjs [seed] [which, which]     which: market, keeper, nurse, loan, looks, board, hand, mugs, rake, corner; all of them unless said
// WHO=phone: on an upright telephone. LOOK=folder keeps pictures.
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve, browser } from '../../base/tools/browser.mjs';
const { devices } = createRequire(import.meta.url)('playwright'),
  [seed = 4711, only = ''] = process.argv.slice(2),
  { LOOK, WHO } = process.env,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const ctx = WHO === 'phone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 800 } },
  p = await (await b.newContext(ctx)).newPage(),
  fault = s => ((process.exitCode = 1), console.log('FAULT', s));
p.on('pageerror', e => fault(e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
p.setDefaultNavigationTimeout(120000);
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
const look = async name => {
  if (!LOOK) return;
  await p.evaluate(() => (game.camera.snap(), game.update(0.001), game.draw(true)));
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
await p.evaluate(
  async ({ seed }) => {
    await game.life.pit({ seed: +seed });
    const pit = (window.pit = game.life.now.city.pit),
      { shell, st } = game,
      said = (window.said = []),
      hint = shell.hint.bind(shell);
    shell.hint = (s, n) => (s && said.push(s), hint(s, n));
    shell.play();
    game.weather.next = 1e9;
    game.update(1 / 30);
    Object.assign(window, {
      P: pit.rules,
      B: pit.rules.back,
      wait: ms => new Promise(r => setTimeout(r, ms)),
      goes(secs, each) {
        for (let t = 0; t < secs; t += 1 / 30) {
          game.update(1 / 30);
          if (each?.(t) === false) return t;
        }
        return secs;
      },
      at(x, z, y = 0) {
        const { at } = game.vale.rooms.now;
        Object.assign(st, { x: at.x + x, z: at.z + z, y: at.y + y });
        game.update(1 / 30);
      },
      act(like) {
        const l = pit.within(st),
          h = l.find(h => like.test(h.label));
        if (!h) return l.map(h => h.label).join(', ') || 'nothing';
        h.act();
        return null;
      },
      page(like) {
        const b = [...document.querySelectorAll('.leaf:not([hidden]) button:not(.shut)')].find(e => like.test(e.textContent)); // prettier-ignore
        b?.click();
        return !!b;
      },
      text: () => document.querySelector('.leaf:not([hidden])')?.innerText.replace(/\n+/g, ' / '),
      hour(h) {
        st.T = Math.floor(st.T) + h;
        game.living.advance(game.date());
        pit.behind.callers.clear(1e6);
        goes(0.2);
      },
      coins: () => ({ bag: st.bag.coin, house: P.s.house.coin, debt: P.s.you.debt, favour: B.work.favour }),
      pages: (await import('./js/game/behind.js')).behind(game, pit.behind),
      friend: () => B.lives.find(id => id !== 'you'),
    });
    B.you.worn = 0;
  },
  { seed },
);
const todo = {
  async market() {
    // the first morning on which it is asked for
    await p.evaluate(() => {
      hour(0.12);
      B.work.s.larder = 0;
      B.work.left.market = 1;
      B.work.who.market = 'you';
      pages.works('market');
    });
    await p.evaluate(() => (at(0, 1), at(0, 0.3), goes(0.3)));
    const out = await p.evaluate(() => {
      const { city } = pit,
        s = city.stalls[0];
      return [game.st.z - game.vale.rooms.now.at.z, city.at.x + s.x, city.at.z + s.z, !!B.work.errand];
    });
    console.log('  out by the front:', out);
    // on the market, by the city's own list of what can be done there
    const bought = await p.evaluate(async () => {
      const { city } = pit,
        { st } = game,
        s = city.stalls[0];
      const was = { ...st },
        l = [];
      Object.assign(st, { x: city.at.x + s.x, z: city.at.z + s.z });
      st.y = pit.p.d.y;
      pit.hands(st, l);
      const h = l.find(h => /barley/.test(h.label));
      h?.act();
      Object.assign(st, was);
      return [h?.label, { ...B.work.errand }];
    });
    console.log('  ', bought);
    if (!bought[0]) fault('no barley on the market');
    await p.evaluate(() => (at(0, 0.9), goes(1.5)));
    await look('market-1');
    await p.evaluate(() => (at(pit.behind.plan.spots.pot.x, pit.behind.plan.spots.pot.z), goes(0.5), pit.strike(), wait(500))); // prettier-ignore
    console.log('  ', await p.evaluate(() => text()));
    await look('market-2');
    await p.evaluate(() => (page(/Give back/), wait(400)));
    return p.evaluate(() => [B.work.errand, B.work.s.larder, B.work.s.by.market]);
  },
  async keeper() {
    await p.evaluate(() => {
      hour(0.2);
      const { slate } = pit.behind.plan.spots;
      at(slate.x, slate.z + 1.6);
      goes(25);
    });
    await look('keeper-1');
    const no = await p.evaluate(async () => {
      const o = pit.behind.is.get(pit.behind.keeper);
      if (!o) return 'nobody keeps the slate';
      at(o.x + 0.4, o.z + 0.9);
      game.st.bag.coin += 6;
      pages.keeper(pit.behind.keeper); // whoever else stands there is not who is meant
      await wait(500);
      return null;
    });
    if (no) return fault(no);
    console.log('  ', await p.evaluate(() => text()));
    await look('keeper-2');
    return p.evaluate(async () => {
      const a = coins();
      page(/Linen/);
      await wait(200);
      page(/Borrow/);
      await wait(200);
      const t = text().slice(0, 90);
      page(/^×|Close/);
      game.shell.play();
      return [a, coins(), t, { ...B.keep.s.has }];
    });
  },
  async nurse() {
    const r = await p.evaluate(async () => {
      hour(0.3);
      const id = friend(),
        m = P.man(id);
      m.hurt = game.date() + 3;
      goes(30);
      const o = pit.behind.is.get(id);
      at(o.x, o.z - 1);
      const was = m.hurt;
      B.work.left.water = 0.2;
      pages.nurses(id);
      goes(5);
      window.back_ = () => [+(was - m.hurt).toFixed(2), B.likes(id, 'you')];
      return !!pit.toil;
    });
    if (!r) fault('nobody kneels there');
    await look('nurse');
    return p.evaluate(() => (goes(6), back_()));
  },
  async loan() {
    return p.evaluate(async () => {
      const id = friend(),
        a = coins();
      game.st.bag.coin += 5;
      B.turns(id, 'you', 0.5);
      B.keep.lends(id, 3);
      pages.talks(id);
      await wait(300);
      const t = text();
      page(/Ask for it/);
      await wait(200);
      const u = text().slice(0, 120);
      game.shell.play();
      return [t, u, a, coins()];
    });
  },
  // somebody is looked at, until one sees something about them
  async looks() {
    await p.evaluate(() => {
      hour(0.26);
      goes(20);
      const id = B.lives.find(id => id !== 'you' && pit.behind.is.has(id) && P.fit(P.man(id))),
        o = pit.behind.is.get(id);
      window.who = id;
      at(o.x + 1, o.z + 1.2);
      B.name.s.seen[id] = 0.5;
      pages.looks(id);
      goes(6);
    });
    await look('looks');
    return p.evaluate(async () => {
      goes(12);
      pages.talks(who);
      await wait(300);
      const t = text();
      game.shell.play();
      return [B.name.s.seen[who], t];
    });
  },
  async board() {
    const r = await p.evaluate(async () => {
      P.s.wants = null;
      B.name.s.dares = [];
      B.name.whispers('you');
      const yes = B.name.writes(B.lives.find(id => id !== 'you' && P.fit(P.man(id))));
      pages.slate();
      await wait(400);
      return [yes, text()];
    });
    await look('board');
    await p.evaluate(() => game.shell.play());
    return r;
  },
  async hand() {
    const no = await p.evaluate(async () => {
      hour(0.4);
      goes(10);
      const id = friend(),
        { spots } = pit.behind.plan;
      B.name.s.of = {};
      B.turns(id, 'you', 0.8);
      P.calls.s.last = { day: Math.floor(game.date()), foe: id, won: true, how: 'knocked out' };
      at(spots.sand[0], spots.sand[2] + 2);
      pit.behind.callers.clear(0.1);
      goes(25, () => !pit.behind.callers.now?.here);
      const no = act(/^Listen/);
      await wait(400);
      if (no) return no;
      page(/Take the hand/);
      await wait(200);
      page(/Go on/);
      await wait(400);
      return goes(6, () => !(pit.toil?.secs > 0.75)) >= 6 ? 'no hand was taken' : null;
    });
    if (no) fault(no);
    await look('hand');
    return p.evaluate(() => (goes(5), [!!pit.toil, B.name.of('you')]));
  },
  async mugs() {
    const no = await p.evaluate(() => {
      hour(0.5);
      at(0, 3);
      goes(3);
      const q = pit.now.V.spots.bar[0];
      at(q.x, q.z);
      goes(1);
      return act(/mugs/);
    });
    if (no) return fault(`mugs: ${no}`);
    for (let i = 0; i < 9; i++) {
      await p.evaluate(() => {
        goes(3);
        const e = pit.now.seats.find(e => e.thirsty);
        if (!pit.toil) return;
        if (!pit.toil.full) {
          const q = pit.now.V.spots.bar[0];
          at(q.x, q.z);
        } else if (e)
          ((game.st.yaw = e.q.yaw - 1.9),
            at(
              e.q.x + 1.1 * Math.cos(e.q.yaw) + 0.5 * Math.sin(e.q.yaw),
              e.q.z - 1.1 * Math.sin(e.q.yaw) + 0.5 * Math.cos(e.q.yaw),
              e.q.y,
            ));
        goes(0.4);
      });
      if (i === 1) await look('mugs-1');
      if (i === 2) {
        // in the open, where one sees what is carried
        await p.evaluate(() => {
          const q = pit.now.V.spots.bar[0];
          game.st.yaw = q.yaw;
          at(q.x, q.z + 0.2 * Math.cos(q.yaw));
          goes(0.6);
        });
        await look('mugs-0');
      }
      await p.evaluate(() => (pit.strike(), goes(2)));
      if (i === 1) await look('mugs-2');
    }
    return p.evaluate(() => [B.keep.served, pit.toil?.full, coins(), act(/Put the tray/)]);
  },
  async rake() {
    const no = await p.evaluate(() => {
      pit.now.bout = null;
      pit.now.calm = 60;
      B.work.spills();
      B.work.spills();
      const [x, y, z] = pit.now.V.spots.gate[1];
      at(x, z, y);
      goes(0.5);
      return act(/Rake/);
    });
    if (no) return fault(`rake: ${no}`);
    for (let n = 0; n < 40; n++) {
      const on = await p.evaluate(() => {
        pit.now.calm = 60;
        const T = pit.toil,
          q = T?.places?.find(q => q.n > 0);
        if (!T) return false;
        if (q && !T.stroke) (at(q.x + 0.6, q.z + 0.5, q.y), pit.strike());
        goes(0.5);
        return true;
      });
      if (n === 3) await look('rake');
      if (!on) break;
    }
    return p.evaluate(() => [B.work.left.night, !!pit.toil, coins()]);
  },
  async corner() {
    const no = await p.evaluate(() => {
      // somebody who sleeps there is on tonight
      pit.now.bout = pit.now.b = pit.now.done = null;
      pit.now.sport = null;
      const N = P.s.night,
        id = friend(),
        b = N.bouts.find(b => b.won === undefined);
      if (!b) return 'no bout is left tonight';
      if (![b.a, b.b].includes(id)) b.a = id;
      delete b.run;
      B.turns(id, 'you', 0.5);
      hour(Math.max(pit.hour, b.at - 0.004));
      pit.now.calm = 3;
      const [x, y, z] = pit.now.V.spots.gate[1];
      at(x, z, y);
      goes(0.3);
      window.who = id;
      return act(/corner/);
    });
    if (no) return fault(`corner: ${no}`);
    const done = [];
    let n = 0;
    for (let i = 0; i < 160; i++) {
      const r = await p.evaluate(() => {
        const T = pit.toil;
        if (!T) return null;
        goes(3, () => !T.rests || T.does || pit.now.bout.since < 1);
        if (!T.rests && T.bout && Math.random() < 0.1) pit.strike();
        const l = T.rests && !T.does ? pit.within(game.st) : [];
        l[0]?.act();
        return [l[0]?.label ?? '', T.bout?.round, pit.now.bout?.over?.how];
      });
      if (!r) break;
      if (r[0]) done.push(`${r[1]}: ${r[0]}`);
      if (i === 8) await look('corner-1');
      if (r[0] && n++ < 3) {
        await p.evaluate(() => goes(1.6));
        await look(`corner-2${n}`);
      }
    }
    return p.evaluate(
      done => [done, !!pit.toil, { ...B.keep.s.corner }, B.likes(who, 'you'), P.s.log.at(-1)],
      done,
    );
  },
};
for (const [name, f] of Object.entries(todo)) {
  if (only && !only.split(',').includes(name)) continue;
  console.log(`-- ${name}`);
  await p.evaluate(() => void (said.length = 0));
  const r = await f();
  console.log('  ', JSON.stringify(r));
  console.log('  said:', (await p.evaluate(() => said)).join(' | '));
}
await b.close();
s.close?.();
process.exit();

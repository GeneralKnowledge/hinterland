// Being judged, in the real game: node hinterland/tools/law.mjs [village] [city] [fire] [band]. LOOK=folder keeps pictures.
// village: steals from doors in Birchholt in front of people until it is enough, and comes back. city: gives themselves up, is sent away, stands at
// the gate, is let in again. fire: those who live in the wood because of it. band: making bandits of them. witch: learning the healer's craft.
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
};
async function open() {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: LOOK ? 2 : 1 })).newPage(); // prettier-ignore
  p.on('pageerror', e => say(false, e.stack));
  await p.addInitScript(() => {
    window.BASE_TEST = true;
    window.BASE_DETAIL = 64;
    window.run = n => {
      for (let i = 0; i < n; i++) game.update(1 / 30);
    };
    const open = q => [...document.querySelectorAll(q.split(',').map(x => '.leaf:not([hidden]) ' + x).join())]; // prettier-ignore
    window.text = () => open('p,small').map(e => e.textContent).join(' '); // prettier-ignore
    window.seek = find => {
      // also in those parts of a conversation that are only named (base/parley.js)
      const chips = () => [...document.querySelectorAll('.leaf:not([hidden]) .chips button')];
      let e = find();
      for (let i = 0; !e && i < chips().length; i++) (chips()[i].click(), (e = find()));
      return e;
    };
    window.press = like => {
      const e = seek(() => open('button').find(e => like.test(e.textContent)));
      if (!e) throw Error(`No ${like} on the page: ${text()}`);
      e.click();
    };
    window.hour = t => (game.st.T = Math.floor(game.st.T) + t);
  });
  await p.goto(s.url + 'hinterland/index.html');
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
  await p.evaluate(() => {
    game.shell.play();
    window.hints = [];
    const { hint } = game.shell;
    game.shell.hint = (t, ...a) => (hints.push(t), hint.call(game.shell, t, ...a));
    for (let i = 0; i < 9999 && !game.village.ready; i++) game.village.tend();
  });
  return p;
}
const look = async (p, name) => {
  if (!LOOK) return;
  await p.evaluate(() => {
    if (!game.shell.sheet) game.shell.play();
    game.update(0.001);
    game.draw(true);
  });
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};

async function village() {
  const p = await open(),
    o = await p.evaluate(() => {
      const v = game.village,
        H = game.woods.villages.find(h => h.id === '-1,1:2'),
        out = { said: [], took: 0 };
      hour(0.3);
      game.visit({ x: H.x + 4, z: H.z + 12, yaw: 0, pitch: 0 });
      run(60);
      const steal = () => {
        for (const m of H.plots) {
          const r = m.d / 2 + 0.9;
          game.st.x = H.x + m.x - Math.sin(m.yaw) * r;
          game.st.z = H.z + m.z - Math.cos(m.yaw) * r;
          const h = game.law.hands(game.st).find(h => /Steal/.test(h.label));
          if (!h) continue;
          run(8);
          h.act();
          return out.took++;
        }
      };
      for (let d = 0; d < 80 && !game.law.banished; d++) {
        if (d % 2 === 0 && !v.L.law.charge) steal();
        game.st.T++;
        for (let i = 0; i < 99 && !v.ready; i++) v.tend();
        run(10);
        if (!v.L.law.charge) continue;
        v.talk(v.L.judge());
        press(d % 3 ? /It was me/ : /It was not me/);
        out.said.push(text().slice(0, 160));
        game.shell.play();
      }
      out.gone = !!game.law.banished;
      return out;
    });
  say(o.took > 1 && o.said.length > 0 && o.gone, `${o.took} thefts, answered ${o.said.length} times, sent away: ${o.gone}`); // prettier-ignore
  const q = await p.evaluate(() => {
    const H = game.woods.villages.find(h => h.id === '-1,1:2'),
      n = hints.length;
    game.shell.play();
    game.st.T++;
    hour(0.3);
    game.visit({ x: H.x + 4, z: H.z + 12, yaw: 0, pitch: 0 });
    run(400);
    return { said: hints.slice(n), after: game.woods.people.fray.size };
  });
  say(q.said.length > 0 && q.after > 0, `back again: ${q.said.join(' ')} ${q.after} come running`);
  await look(p, 'driven-off');
  await p.close();
}
async function city() {
  const p = await open();
  await p.evaluate(() => {
    const c = (window.C = game.cities.find(c => c.side === 'free'));
    game.st.bag.coin = 60;
    hour(0.3);
    game.visit(c.outside(c.at.x + 40, c.at.z + 3));
    run(60);
    window.gate = () => {
      const G = c.site.gates[0],
        [x, z] = G.at(9, 0);
      game.visit({ x: c.at.x + x, z: c.at.z + z, yaw: G.yaw, pitch: 0.1 });
      run(120);
      return game.law.hands(game.st).find(h => /gate|yourself/.test(h.label))?.label;
    };
    game.roads.world.s.you.gang = 1; // bandits may be passing the gate just then, and this is not about them
    game.roads.trade.want('free', 'you', 1.5, c.at.x, c.at.z);
  });
  say((await p.evaluate(() => gate())) === 'Give yourself up', 'one can give oneself up at the gate');
  await p.evaluate(() => {
    game.law.trial('free');
    run(1);
  });
  await look(p, 'before-the-seat');
  const free = await p.evaluate(() => {
    press(/It was me/);
    press(/Walk away/);
    return !game.law.bars(C);
  });
  say(free, 'the first time one walks away');
  const out = await p.evaluate(() => {
    for (const w of [3, 4, 1.5]) game.roads.trade.want('free', 'you', w, C.at.x, C.at.z);
    game.law.takes({ world: C.world, p: { job: 'guard' } })();
    press(/wrong one/);
    press(/^Go$/);
    run(90);
    return {
      far: C.site.outside(game.st.x - C.at.x, game.st.z - C.at.z),
      label: gate(),
      shut: C.gates[0].shut,
    };
  });
  say(out.far > 0 && out.shut === 1 && out.label === 'Call up to the gate', 'caught again: put outside, and the gate is shut'); // prettier-ignore
  await look(p, 'shut-out');
  const back = await p.evaluate(() => {
    const { out } = game.law.city('free');
    out.day -= 60;
    out.asked -= 60;
    out.good = 8; // how much it takes depends on who has the seat
    game.st.bag.coin = 60;
    game.law.hands(game.st)[0].act();
    for (let i = 0; i < 4; i++) press(/Give 10/);
    press(/Ask whether/);
    game.shell.play();
    run(120);
    return !game.law.city('free').out && C.gates[0].shut < 0.1;
  });
  say(back, 'after two months, forty coins and some good deeds the gate opens');
  await p.close();
}
async function fire() {
  const p = await open(),
    o = await p.evaluate(() => {
      const c = game.outcasts.camps().sort((x, y) => y.men.length - x.men.length)[0];
      if (!c) return null;
      hour(0.71);
      game.visit({ x: c.x + 1.8, z: c.z + 6, yaw: Math.atan2(1.8, 6) + 0.2, pitch: -0.15 });
      run(60);
      const l = game.roads.people.list.filter(o => o.world === game.outcasts.world);
      return { men: c.men.length, seen: l.length, why: c.men.map(m => game.outcasts.why(m)) };
    });
  say(o && o.seen === o.men && o.why.every(t => t.length > 30 && !/undefined|null/.test(t)), `at the fire: ${o?.why.join(' | ')}`); // prettier-ignore
  await look(p, 'their-fire');
  await p.evaluate(() => game.village.talk(game.outcasts.camps().sort((x, y) => y.men.length - x.men.length)[0].men[0])); // prettier-ignore
  await look(p, 'their-story');
  await p.close();
}
// Sent away oneself, and those at the fire asked whether they would come along to the road.
async function band() {
  const p = await open(),
    o = await p.evaluate(() => {
      const v = game.village,
        { L } = v,
        out = {};
      // three who are of that kind, and have been given something to eat
      while (L.law.outcasts().length < 3) for (let i = 0; i < 9; i++) (game.st.T++, v.tend());
      game.roads.advance(); // the carts and gangs live through those days as well
      const c = game.outcasts.camps().sort((x, y) => y.men.length - x.men.length)[0];
      for (const q of c.men) {
        Object.assign(v.b.get(q).temper, { bold: 0.9, dutiful: 0.1 });
        L.give(q, 'bread', 6, L.you);
      }
      game.law.city('free').out = { day: Math.floor(game.date()), need: 60, coin: 0, asked: 0, good: 0 };
      hour(0.4);
      game.visit({ x: c.x + 1.8, z: c.z + 6, yaw: 0.3, pitch: -0.15 });
      run(60);
      v.talk(c.men[0]);
      out.text = text();
      out.men = c.men.length;
      press(/carts go by/);
      run(120);
      const { now } = game.life;
      out.kind = now?.kind;
      out.boss = now?.s.boss;
      out.gang = now?.G?.men.map(m => m.n);
      out.left = L.law.outcasts().length;
      game.st.T += 2;
      run(60);
      out.after =
        now?.G?.men.length ??
        game.ledger
          .deeds({}, 6)
          .map(e => e.kind + ' ' + (e.name ?? ''))
          .join();
      const h = now?.G && now.hands({ x: now.G.x, z: now.G.z });
      h?.[0]?.act();
      run(2);
      out.fire = [...document.querySelectorAll('button')].filter(e => e.getClientRects().length).map(e => e.textContent).join(' / '); // prettier-ignore
      return out;
    });
  say(o.kind === 'bandit' && o.boss && o.gang?.length >= 2 && o.after >= 2 && o.gang.length <= o.men, `a band of ${o.gang}, two days later ${o.after}. ${o.text} >> ${o.fire}`); // prettier-ignore
  await look(p, 'band');
  await p.close();
}
// Sent away, taught by the healer, and then making medicines at the outcasts' fire and giving one of them to somebody ill there.
async function witch() {
  const p = await open(),
    o = await p.evaluate(() => {
      const v = game.village,
        { L, b } = v,
        { healing } = game,
        out = {};
      while (!healing.id || !L.law.outcasts().length) for (let i = 0; i < 9; i++) (game.st.T++, v.tend());
      game.law.city('free').out = { day: Math.floor(game.date()), need: 60, coin: 0, asked: 0, good: 0 };
      Object.assign(healing.mine, { flowers: 4, mushrooms: 1 });
      const offered = () =>
        [...document.querySelectorAll('button')].some(e => /shown how/.test(e.textContent));
      v.talk(healing.id);
      out.before = offered();
      press(/Give what you have picked/);
      press(/shown how/);
      out.told = text();
      Object.assign(healing.mine, { flowers: 2, mushrooms: 1 });
      const c = game.outcasts.camps()[0],
        sick = c.men[0];
      hour(0.71);
      game.visit({ x: c.x + 1.8, z: c.z + 1.4, yaw: 0.3, pitch: -0.15 });
      run(60);
      healing.brews(game.st)[0]?.act();
      out.made = healing.mine.bottles;
      out.again = healing.brews(game.st).length;
      const was = L.feel(sick, L.you);
      b.get(sick).ill ??= b.tell('ill', { by: sick, place: b.place(sick), w: 1 });
      v.talk(sick);
      press(/your medicine/);
      const n = b.w.events.length;
      for (let i = 0; i < 40 && b.is(sick) && b.get(sick).ill; i++) (game.st.T++, v.tend());
      out.end = b.w.events.slice(n).filter(e => e.kind === 'healed' && e.by === L.you).length;
      if (b.is(sick)) {
        v.talk(sick);
        out.after = document.body.innerText.match(/.*(standing here without you|out of bed).*/)?.[0];
        out.warmer = L.feel(sick, L.you) > was;
      }
      return out;
    });
  say(!o.before && o.made === 1 && !o.again && o.end === 1 && o.warmer, `taught, brewed, cured: ${JSON.stringify(o)}`); // prettier-ignore
  await p.close();
}
const all = { village, city, fire, band, witch };
for (const k in all) if (!only.length || only.includes(k)) await all[k](); // one after the other: each draws the whole world
await b.close();
s.close();

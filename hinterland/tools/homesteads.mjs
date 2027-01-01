// The homesteads as somebody meets them: node hinterland/tools/homesteads.mjs [day] [work] [plot] [grow] [cheese]
// day: everybody somewhere sensible at every hour, nobody inside a wall, and whoever goes to market gets there. work: talking, buying, working for
// pay, taking what is not theirs. plot: renting ground, sowing, watering, picking, building, selling, saving. grow: a new house goes up beside
// the others. cheese: one bought from the family that made it, one taken from the shelf. LOOK=folder keeps pictures.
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
  ctx = await b.newContext({ viewport: { width: 844, height: 390 } }),
  p = await ctx.newPage();
p.on('pageerror', e => say(false, e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
await p.evaluate(async () => {
  const { sites, turn, BEDS, inside } = await import('./js/steading.js');
  document.getElementById('title').hidden = true;
  Object.assign(window, { sites, turn, BEDS, inside });
  window.f = game.farms;
  window.home = (at = o) => f.life.s.at[at.id];
  // Families of their own in the forest, with a plot to spare, whom no army has driven out.
  window.o = sites.find(
    o =>
      o.id.startsWith('wood') &&
      !home(o).lord &&
      home(o).homes.length > 2 &&
      home(o).homes.length < o.plots.length,
  );
  window.go = (x, z, t) => {
    game.set({ x, z, yaw: 0, pitch: 0, ...(t && { T: Math.floor(game.st.T) + t }) });
    game.shell.play();
    game.weather.next = 1e9;
    game.st.hp = 1;
    run(4);
    game.tend(0, true);
    run(2);
  };
  window.run = n => {
    for (let i = 0; i < n; i++) game.update(1 / 30);
  };
  window.hand = like => f.hands(game.st).find(h => like.test(h.label));
  window.seek = find => {
    // also in those parts of a conversation that are only named (base/parley.js)
    const chips = () => [...document.querySelectorAll('.leaf:not([hidden]) .chips button')];
    let e = find();
    for (let i = 0; !e && i < chips().length; i++) (chips()[i].click(), (e = find()));
    return e;
  };
  window.reply = like =>
    seek(() =>
      [...document.querySelectorAll('.leaf button')].find(
        e => e.getClientRects().length && !e.closest('[hidden]') && like.test(e.textContent),
      ),
    );
  window.words = () => [...document.querySelectorAll('.leaf')].find(e => !e.hidden)?.innerText ?? '';
  window.meet = (ok = () => true) => {
    // walk up to somebody of the place who is out of doors, at whatever hour there is one
    for (const t of [0.12, 0.2, 0.4, 0.5]) {
      go(o.x + 3, o.z + 6, t);
      const q = f.people.list
        .filter(q => q.world === f.world && q.p.at.o === o && f.life.age(q.p.at.who) > 15 && ok(q.p.at))
        .sort((a, b) => a.d - b.d)[0];
      if (!q) continue;
      game.set({ x: q.x + 0.8, z: q.z + 0.6 });
      run(1);
      const l = f.hands(game.st).filter(h => h.label === `Talk to ${q.p.name}`)[0];
      if (!l) continue;
      l.act();
      return q.p;
    }
    return null;
  };
});
const look = async name => {
    if (!LOOK) return;
    await p.evaluate(() => {
      game.update(0.001);
      game.draw(true);
    });
    await p.screenshot({ path: path.join(LOOK, name + '.png') });
  },
  parts = { day, work, plot, grow, cheese };
async function cheese() {
  const r = await p.evaluate(async () => {
    const { spots, stand } = await import('./js/homesteads/spots.js'),
      l = home().homes,
      h = l.find(h => h.built >= 1 && h.folk.length > 1),
      all = () => l.reduce((n, q) => n + (q.cheese?.length ?? 0), 0),
      mine = () => game.needs?.s?.pack?.cheese ?? game.st.bag.goods?.cheese ?? game.st.bag.food;
    for (const q of l) q.cheese = [f.life.s.day - 40, f.life.s.day - 30, f.life.s.day - 20];
    h.regard = 0;
    game.st.bag.coin = 20;
    const out = { met: !!meet(at => at.h === h), before: [all(), mine(), h.coin] };
    reply(/Buy a cheese/)?.click();
    out.bought = [all(), mine(), h.coin, game.st.bag.coin, words().slice(0, 120)];
    game.shell.play();
    const q = stand(spots(o).dairy, [0, -0.6]);
    game.set({ x: q[0], z: q[1] });
    run(2);
    const take = hand(/Take a cheese/);
    take?.act();
    out.taken = [!!take, all(), mine(), Math.min(...l.map(q => q.regard))];
    return out;
  });
  console.log(JSON.stringify(r));
  say(
    r.met && r.bought[0] === r.before[0] - 1 && r.bought[2] > r.before[2] && r.bought[3] < 20,
    'a cheese is bought from the family that made it',
  );
  say(
    r.taken[0] && r.taken[1] === r.before[0] - 2 && r.taken[3] < 0,
    'one is taken from the shelf, and is missed',
  );
}
async function day() {
  const r = await p.evaluate(() => {
    const faults = [],
      acts = {},
      { life, days } = f;
    let seen = 0,
      market = 0;
    for (const at of sites)
      for (const h of life.s.at[at.id].homes)
        for (const who of h.folk) {
          if (life.age(who) < 3) continue;
          let was = null;
          for (let t = 0; t < 1; t += 0.004) {
            const q = days.where(at, h, who, life.s.day + t);
            if (!q) {
              was = null;
              continue;
            }
            seen++;
            if (q.act) acts[q.act] = (acts[q.act] ?? 0) + 1;
            if (q.market === 2) market++;
            if (![q.x, q.z, q.yaw].every(Number.isFinite)) faults.push(`${who.name}: not a number`);
            const step = was && Math.hypot(q.x - was.x, q.z - was.z);
            if (step > 0.004 * 2100 * 1.25 * 2 + 2.5)
              faults.push(`${who.name} jumps ${step.toFixed(1)} m at ${t.toFixed(3)} in ${at.id}`);
            for (const p of at.plots) {
              const [u, v] = inside(at, p, q.x, q.z);
              if (Math.abs(u) < p.w / 2 - 0.25 && Math.abs(v) < p.d / 2 - 0.25) faults.push(`${who.name} is in the wall of ${at.id} ${p.i} (${q.act ?? 'walking'}) at ${t.toFixed(3)}`); // prettier-ignore
            }
            was = q;
          }
        }
    return { faults: faults.length, some: faults.slice(0, 8), acts, seen, market };
  });
  console.log(r.acts);
  say(r.faults < r.seen * 0.0005, `${r.seen} moments looked at, ${r.faults} odd ones ${r.some.join('; ')}`);
  say(r.market > 5, `whoever goes to market stands there (${r.market} moments)`);
  for (const [n, t] of [
    ['morning', 0.1],
    ['noon', 0.31],
    ['evening', 0.69],
    ['night', 0.85],
  ]) {
    // prettier-ignore
    const n1 = await p.evaluate(t => {
      go(o.x + 5, o.z + 7, t);
      return f.people.list.length;
    }, t);
    console.log(`${n}: ${n1} people about`);
    await look('day-' + n);
  }
}
async function work() {
  const talk = await p.evaluate(() => {
    go(o.x + 3, o.z + 6, 0.12);
    const q = meet();
    return q && { name: q.name, words: words() };
  });
  say(talk?.words.includes('years old'), `somebody to talk to: ${talk?.name}`);
  console.log(talk?.words);
  await look('talk');
  const bought = await p.evaluate(() => {
    game.st.bag.coin = 20;
    for (const h of home().homes) h.store = { ...h.store, carrots: 60 };
    f.chat.start();
    const b = reply(/^Buy .*carrots/),
      was = b?.textContent;
    b?.click();
    return { was, bag: { ...game.st.bag.goods }, coin: game.st.bag.coin };
  });
  say(bought.bag.carrots > 0 && bought.coin < 20, `bought: ${bought.was}, ${JSON.stringify(bought.bag)}, ${bought.coin} coin left`); // prettier-ignore
  const done = await p.evaluate(() => {
    reply(/Ask if there is work/)?.click();
    const said = words().slice(0, 260),
      { job } = f.life.s;
    if (!job) return { said };
    game.shell.play();
    const h = f.life.home(o, job.i);
    let n = 0;
    for (let k = 0; k < 40 && job.n < job.want; k++) {
      if (job.field) {
        const F = o.fields[0];
        go(o.x + F.x + 5 * Math.cos(k * 1.3), o.z + F.z + 5 * Math.sin(k * 1.3));
      } else {
        const B = BEDS[k % 6];
        go(...turn(o.plots[h.i], B.x, B.z));
      }
      const q = hand(/^(Pick|Weed|Dig|Cut)/);
      if (q) {
        q.act();
        n++;
      }
    }
    const coin = game.st.bag.coin,
      q = meet(a => a.h === h);
    const ask = reply(/work is done/);
    ask?.click();
    return { said, job: { ...job }, n, met: !!q, asked: !!ask, pay: game.st.bag.coin - coin, goods: { ...game.st.bag.goods }, over: !f.life.s.job, reply: words().slice(0, 260) }; // prettier-ignore
  });
  say(done.over && done.asked, `worked for pay: ${JSON.stringify(done)}`);
  const theft = await p.evaluate(() => {
    game.shell.play();
    const h = home().homes.find(h => h.built >= 1);
    Object.assign(h.beds[0], { c: 'carrots', g: 1, old: 0 });
    const was = h.regard,
      n = game.st.bag.goods.carrots ?? 0;
    go(...turn(o.plots[h.i], BEDS[0].x, BEDS[0].z));
    const q = hand(/^Take the carrots/);
    q?.act();
    return { label: q?.label, was, now: h.regard, got: (game.st.bag.goods.carrots ?? 0) - n };
  });
  say(theft.got > 0 && theft.now < theft.was, `taking what is not yours is remembered: ${JSON.stringify(theft)}`); // prettier-ignore
}
async function plot() {
  const r = await p.evaluate(() => {
    // spring, and a place with ground to spare
    const s = (Math.ceil(game.date() / 96) * 96 + 8 - game.date()) | 0;
    game.later(s);
    window.o = sites.find(o => !o.estate && !o.dry && home(o).homes.length > 2 && home(o).homes.length < 6);
    game.st.bag.coin = 30;
    for (const h of home().homes) h.regard = 0;
    go(o.x + 3, o.z + 6, 0.12);
    meet();
    const said = words();
    reply(/empty plot/)?.click();
    game.shell.play();
    const { you } = home();
    if (!you) return { said };
    const P = o.plots[you.i],
      out = { place: o.id, coin: game.st.bag.coin, sown: [], label: [] };
    for (let i = 0; i < 3; i++) {
      go(...turn(P, BEDS[i].x, BEDS[i].z), 0.2);
      hand(/^Sow/)?.act();
      if (!i) out.page = words();
      reply([/^Carrots/, /^Tea/, /^Turnips/][i])?.click();
      out.sown.push(you.beds[i].c);
      const w = hand(/^Weed and water/);
      w?.act();
      out.label.push(w?.label);
    }
    return out;
  });
  say(r.sown?.join() === 'carrots,tea,turnips', `a plot of one's own, sown: ${JSON.stringify(r)}`);
  await look('sown');
  const h = await p.evaluate(() => {
    const { you } = home(),
      P = o.plots[you.i];
    game.st.bag.wood = 12;
    go(...turn(P, 0, -P.d / 2 - 1), 0.2);
    for (let i = 0; i < 12; i++) hand(/^Build/)?.act();
    const built = you.built;
    for (let i = 0; i < 10 && you.beds[1].g < 1; i++) game.later(4); // early in the year, or in a dry one, it takes longer
    go(...turn(P, BEDS[1].x, BEDS[1].z), 0.2);
    const tea = hand(/^Pick the tea/);
    tea?.act();
    const left = { ...you.beds[1] };
    // written down and taken up again
    const kept = JSON.parse(JSON.stringify(game.shell.state()));
    game.recall(kept);
    const again = home().you;
    return { built, tea: game.st.bag.goods.tea, left, saved: again?.beds[1].c, wood: again?.wood, bytes: JSON.stringify(kept.worlds.farms).length, all: JSON.stringify(kept).length, notes: f.notes(), marks: f.marks() }; // prettier-ignore
  });
  say(h.built === 1 && h.tea >= 5 && h.saved === 'tea', `built, picked and kept: ${JSON.stringify(h)}`);
  await p.evaluate(() => {
    const { you } = home(),
      P = o.plots[you.i],
      [x, z] = turn(P, -7, 13);
    go(x, z, 0.2);
    game.set({ yaw: Math.atan2(x - P.x, z - P.z), pitch: -0.12 });
    run(2);
  });
  await look('plot');
  const sold = await p.evaluate(() => {
    game.trade('cart', '');
    [...document.querySelectorAll('.leaf:not([hidden]) .ware')]
      .find(e => /tea/i.test(e.textContent))
      ?.click();
    const was = game.st.bag.coin,
      b = reply(/^Sell .*tea/),
      label = b?.textContent;
    b?.click();
    const r = { label, got: game.st.bag.coin - was, left: game.st.bag.goods.tea ?? 0 };
    game.shell.play();
    return r;
  });
  say(sold.got > 0 && !sold.left, `sold: ${JSON.stringify(sold)}`);
}
async function grow() {
  const r = await p.evaluate(() => {
    window.o = sites.find(o => !o.estate && !o.dry && home(o).homes.length > 2 && home(o).homes.length < 6);
    const N = game.roads.trade.s.nodes[o.id],
      n = home().homes.length;
    N.folk += 3.2;
    game.later(1);
    const h = home().homes.at(-1),
      out = { n, now: home().homes.length, built: [h.built], line: h.line };
    return out;
  });
  say(r.now === r.n + 1 && r.built[0] < 0.2, `three people come, and begin a house: ${JSON.stringify(r)}`);
  for (const d of [0, 5, 5, 6]) {
    const k = await p.evaluate(d => {
      if (d) game.later(d);
      const h = home().homes.at(-1),
        P = o.plots[h.i],
        [x, z] = turn(P, -6, -11);
      go(x, z, 0.15);
      game.set({ yaw: Math.atan2(x - P.x, z - P.z), pitch: -0.04 });
      run(2);
      return h.built;
    }, d);
    console.log(`  after ${d} days more: ${k.toFixed(2)} built`);
    await look('grow-' + k.toFixed(2));
  }
}
for (const k of only.length ? only : Object.keys(parts)) await parts[k]();
await b.close();
s.close();

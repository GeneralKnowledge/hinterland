// Stealing in a city and what comes of it, in the real game: node hinterland/tools/thieves.mjs [purse] [room] [guild] [pad] [court]. LOOK=folder keeps pictures.
// purse: creeps up behind somebody, and is heard when they walk. room: a chest in a house at night. guild: is noticed, goes along, burns a book, sells a
// cup. pad: a purse, a door, a chest and a talk with a game controller and nothing else. court: is seen, told to come along by a guard, and heard by the judge.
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
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })).newPage(); // prettier-ignore
  p.on('pageerror', e => say(false, e.stack));
  p.on('console', m => m.type() === 'error' && say(false, m.text()));
  await p.addInitScript(() => {
    window.BASE_TEST = true;
    // a controller that is not there, until `pad.on`
    window.pad = { connected: true, on: false, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; // prettier-ignore
    navigator.getGamepads = () => (window.pad.on ? [window.pad] : []);
    window.BASE_DETAIL = 64;
    window.run = n => {
      for (let i = 0; i < n; i++) game.update(1 / 30);
    };
    const open = q => [...document.querySelectorAll(q.split(',').map(x => '.leaf:not([hidden]) ' + x).join())]; // prettier-ignore
    window.text = () => open('p,small').map(e => e.textContent).join(' '); // prettier-ignore
    window.press = like => {
      const e = open('button').find(e => like.test(e.textContent));
      if (!e) throw Error(`No ${like} on the page: ${text()} [${open('button').map(e => e.textContent)}]`);
      e.click();
    };
    // the street's u: 0 in the dead of night
    window.hour = u => {
      game.st.T = Math.floor(game.st.T) + ((u + 0.86) % 1);
      for (const p of game.folk()) p.advance?.();
    };
  });
  await p.goto(s.url + 'hinterland/index.html');
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
  await p.evaluate(() => {
    game.shell.play();
    window.hints = [];
    const { hint } = game.shell;
    game.shell.hint = (t, ...a) => (hints.push(t), hint.call(game.shell, t, ...a));
    const c = (window.city = game.cities[0]);
    game.visit(c.front('seat'));
    hour(0.4);
    run(20);
    c.street.tend(true);
    run(10);
    window.S = c.street.street;
    window.G = S.guild;
    // stands behind somebody of the street who can be seen, d metres off
    window.behind = (d, e) => {
      Object.assign(game.st, { x: e.x + Math.sin(e.yaw) * d, z: e.z + Math.cos(e.yaw) * d, yaw: e.yaw });
      game.st.y = game.city?.up?.(game.st.x, game.st.z) ?? c.up(game.st.x, game.st.z);
      game.body.vx = game.body.vz = 0;
    };
    window.folk = f => c.people.list.filter(o => o.p.street && !o.dead && (!f || f(o)));
    window.all = () => [...game.thieving.hands(game.st), ...game.company.hands(game.st), ...game.law.hands(game.st)]; // prettier-ignore
    window.does = like => {
      const o = all()
        .sort((a, b) => a.d - b.d)
        .find(o => like.test(o.label));
      if (!o) throw Error(`No ${like} in reach: ${all().map(o => o.label)}`);
      hints.length = 0;
      o.act();
      return hints.join(' ');
    };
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
const TOLD = {
  async purse(p) {
    const o = await p.evaluate(() => {
      const out = {
        doors: S.set.homes.length,
        people: Object.keys(S.s.people).length,
        near: city.people.list.length,
      };
      const c = city,
        home = S.set.homes[Math.floor(S.set.homes.length / 2)];
      Object.assign(game.st, { x: c.at.x + home.x, z: c.at.z + home.z });
      game.st.y = c.up(game.st.x, game.st.z);
      run(30);
      const o = folk(o => S.age(S.s.people[o.p.street]) > 15 && S.of(S.s.people[o.p.street]).coin > 40).sort((a, b) => S.of(S.s.people[b.p.street]).coin - S.of(S.s.people[a.p.street]).coin)[0]; // prettier-ignore
      if (!o) return { ...out, none: true };
      game.thieving.toggle();
      out.creeps = game.thieving.creeping;
      behind(1.1, o);
      run(12);
      out.low = game.body.low;
      behind(1.1, o);
      run(2);
      behind(1.1, o);
      out.wary = game.thieving.wary.of(o.p.id);
      out.labels = all().map(o => o.label);
      return out;
    });
    say(!o.none, `somebody with a purse is out of doors (${JSON.stringify(o)})`);
    say(o.creeps && o.low > 0.3, 'one goes down to creep');
    say(
      o.labels?.some(l => /purse/.test(l)),
      'from behind there is a purse to take',
    );
    await look(p, 'purse');
    const t = await p.evaluate(() => {
      const had = game.st.bag.coin,
        n = city.trade.cases[city.name].s.open.length,
        words = does(/purse/);
      return { words, got: game.st.bag.coin - had, more: city.trade.cases[city.name].s.open.length - n };
    });
    say(
      t.got > 0 || /wrist|button/.test(t.words),
      `the purse: ${t.words} ${t.got} coins, ${t.more} more on the judge's list`,
    );
  },
  async room(p) {
    const o = await p.evaluate(() => {
      hour(0.98);
      run(5);
      city.street.tend(true);
      const h = S.houses.filter(h => h.home !== null && h.coin > 60 && h.folk.length > 1 && h.folk.filter(i => city.street.home(i)).length > 1).sort((a, b) => b.coin - a.coin); // prettier-ignore
      for (const q of h) {
        const d = city.street.at.get(q.home);
        if (d.via) continue;
        Object.assign(game.st, { x: city.at.x + d.x + Math.sin(d.yaw) * 0.4, z: city.at.z + d.z + Math.cos(d.yaw) * 0.4, yaw: d.yaw }); // prettier-ignore
        game.st.y = city.up(game.st.x, game.st.z);
        run(20);
        const door = game.indoors.hands(game.st)[0];
        if (!door || !game.indoors.at.some(o => o.h.id === `${city.name}:${q.home}`)) continue;
        door.act();
        if (game.indoors.now?.h.id !== `${city.name}:${q.home}`) continue;
        run(20);
        window.H = q;
        game.thieving.creeping = true;
        const { now } = game.indoors,
          c = now.parts.flatMap(o => o.plan.items).find(o => ['chest', 'smallChest', 'cupboard', 'dresser', 'hamper', 'crocks', 'bed'].includes(o.kind)); // prettier-ignore
        if (!c) continue;
        const { d: D } = now.h,
          to = (x, z) => [D.x + x * Math.cos(D.yaw) + z * Math.sin(D.yaw), D.z - x * Math.sin(D.yaw) + z * Math.cos(D.yaw)], // prettier-ignore
          r = now.parts[0].plan.start,
          k = Math.hypot(r[0] - c.x, r[1] - c.z),
          [x, z] = to(c.x + ((r[0] - c.x) * 1) / k, c.z + ((r[1] - c.z) * 1) / k);
        Object.assign(game.st, { x, z, y: D.y });
        run(15);
        return {
          house: q.trade,
          rank: S.rank(q),
          kind: c.kind,
          inside: game.indoors.inside,
          folk: q.folk.length,
          seen: folk(o => q.folk.includes(o.p.street)).map(o => o.at?.act ?? o.act ?? '?'),
          asleep: q.folk.filter(i => city.street.sleeps(i)).length,
          labels: all().map(o => o.label),
        };
      }
      return { none: true, tried: h.length };
    });
    say(!o.none && o.inside, `inside at night (${JSON.stringify(o)})`);
    say(o.seen?.length > 0, 'those who live there are there');
    await look(p, 'room');
    const t = await p.evaluate(() => {
      const had = game.st.bag.coin,
        words = does(/Look into/);
      return { words, got: game.st.bag.coin - had, hot: game.thieving.kept.hot.map(o => o.what) };
    });
    say(!!t.words, `the chest: ${t.words} [${t.hot}]`);
    await p.evaluate(() => (game.thieving.creeping = false));
  },
  async guild(p) {
    const o = await p.evaluate(() => {
      hour(0.42);
      run(5);
      city.street.tend(true);
      // a guild as street/guild.js would make one, now
      const l = S.houses.filter(h => h.trade !== 'guard' && h.coin < 200).map(h => S.head(h)).filter(p => G.grown(p)).slice(0, 4), // prettier-ignore
        d = S.s.d;
      S.s.guild = { since: d, head: l[0].id, folk: l.map(p => ({ id: p.id, day: d })), box: 200, paid: null, last: d, took: [], you: {} }; // prettier-ignore
      G.did.you = [2, d];
      const rich = G.marks()[0];
      for (const p of l.slice(1))
        S.s.debts.push({ owes: S.of(p).id, owed: rich.id, n: 13, day: d, why: null });
      window.rich = rich;
      run(5);
      const o = folk(o => G.has(o.p.street))[0] ?? null;
      return { members: l.map(p => p.name), out: !!o, notices: G.notices(), rich: S.head(rich).name };
    });
    say(o.notices, `one of them would like a word (${JSON.stringify(o)})`);
    const m = await p.evaluate(() => {
      // whoever of them is out of doors at some hour of the day
      for (let u = 0.2; u < 0.78; u += 0.02) {
        hour(u);
        run(3);
        city.street.tend(true);
        for (const e of city.street.walk) {
          if (!e.m || e.o.hid || !G.has(e.m.id)) continue;
          Object.assign(game.st, { x: e.o.x + 1.2, z: e.o.z, y: e.o.y });
          game.st.bag.coin = 9;
          hints.length = 0;
          for (let i = 0; i < 40 && !game.company.purse; i++) {
            Object.assign(game.st, { x: e.o.x + 1.2, z: e.o.z });
            run(1);
          }
          if (game.company.purse) return { u, words: hints.join(' '), coin: game.st.bag.coin, labels: all().map(o => o.label) }; // prettier-ignore
        }
      }
      return null;
    });
    say(!!m, `a purse is gone: ${JSON.stringify(m)}`);
    await p.evaluate(() => does(/sleeve/));
    await look(p, 'asks');
    const t = await p.evaluate(() => {
      const out = [text()];
      press(/What would/);
      out.push(text());
      press(/Walk on|Is there/);
      return { out, coin: game.st.bag.coin, in: G.you.in };
    });
    say(t.in !== undefined && t.coin === 9, `goes along: ${t.out.join(' | ')}`);
    const w = await p.evaluate(() => {
      const out = [];
      game.thieving.kept.hot.push({ what: `${S.head(rich).name}’s book of debts`, book: rich.id, worth: 0, from: S.head(rich).name, city: city.name, day: 1 }); // prettier-ignore
      game.thieving.kept.hot.push({
        what: 'a silver cup',
        worth: 26,
        from: 'somebody',
        city: city.name,
        day: 1,
      });
      const { company } = game;
      // the head is met at some hour
      for (let u = 0.2; u < 0.99 && !out.length; u += 0.02) {
        hour(u);
        run(3);
        city.street.tend(true);
        const e = city.street.walk.find(e => e.m?.id === G.s.head && !e.o.hid);
        if (!e) continue;
        Object.assign(game.st, { x: e.o.x + 1.2, z: e.o.z, y: e.o.y });
        run(1);
        if (!all().some(o => /quiet word/.test(o.label))) continue;
        does(/quiet word/);
        out.push(text());
      }
      void company;
      return { out, work: G.work(), owe: G.owe(rich).length };
    });
    say(w.out.length > 0, `the head says: ${w.out} ${JSON.stringify(w.work)}`);
    await look(p, 'head');
    const e = await p.evaluate(() => {
      const out = [];
      if (/I will see to it/.test([...document.querySelectorAll('.leaf:not([hidden]) button')].map(e => e.textContent).join())) press(/I will see to it/); // prettier-ignore
      out.push(text());
      press(/Burn/);
      out.push(text());
      press(/Sell/);
      out.push(text());
      G.you.trust = 3;
      game.st.bag.coin = 200;
      game.company
        .hands(game.st)
        .find(o => /quiet word/.test(o.label))
        .act();
      press(/Buy it/);
      out.push(text());
      press(/Walk on/);
      return { out, owe: G.owe(rich).length, coin: game.st.bag.coin, tunic: game.st.dress.tunic, hush: game.thieving.hush }; // prettier-ignore
    });
    say(e.owe === 0 && e.tunic === 'soft' && e.hush === 0.1, `works for them: ${JSON.stringify(e)}`);
    await p.evaluate(() => {
      game.st.first = false;
      game.thieving.creeping = true;
      run(20);
    });
    await look(p, 'suit');
    await p.evaluate(() => (game.thieving.creeping = false));
  },
  async pad(p) {
    // a button is held until the page has had time to see it
    const press = async i => {
      const set = v => p.evaluate(([i, v]) => (window.pad.buttons[i] = { pressed: !!v, value: v }), [i, v]);
      await set(1);
      await p.waitForTimeout(250);
      await set(0);
      await p.waitForTimeout(250);
    };
    const near = await p.evaluate(() => {
      pad.on = true;
      dispatchEvent(new Event('gamepadconnected'));
      const home = S.set.homes[Math.floor(S.set.homes.length / 2)];
      Object.assign(game.st, { x: city.at.x + home.x, z: city.at.z + home.z });
      run(30);
      const o = folk(o => S.age(S.s.people[o.p.street]) > 15 && !o.go).sort((a, b) => S.of(S.s.people[b.p.street]).coin - S.of(S.s.people[a.p.street]).coin)[0]; // prettier-ignore
      if (!o) return null;
      window.who = o;
      behind(1.8, o);
      run(6);
      return o.p.name;
    });
    say(!!near, `behind ${near}`);
    await press(10);
    const low = await p.evaluate(() => (run(1), { creeps: game.thieving.creeping, label: document.getElementById('act-creep').textContent, key: document.getElementById('act-creep').dataset.pad })); // prettier-ignore
    say(low.creeps && low.label === 'Stand up', `the left stick, pressed, creeps (${JSON.stringify(low)})`);
    const got = await p.evaluate(() => {
      behind(1.8, who);
      pad.axes = [0, -1, 0, 0];
      let n = 0;
      while (n++ < 90 && !/purse/.test(document.getElementById('act-take').textContent)) {
        game.shell.hands.poll(1 / 30);
        run(1);
      }
      pad.axes = [0, 0, 0, 0];
      run(1);
      window.had = city.trade.cases[city.name].s.next;
      hints.length = 0;
      return { n, label: document.getElementById('act-take').textContent, shown: getComputedStyle(document.getElementById('act-take')).display }; // prettier-ignore
    });
    say(
      /purse/.test(got.label) && got.shown !== 'none',
      `the stick walks up to them: ${JSON.stringify(got)}`,
    );
    await look(p, 'pad');
    await press(0);
    const t = await p.evaluate(() => ({
      words: hints.join(' '),
      more: city.trade.cases[city.name].s.next - had,
    }));
    say(!!t.words, `A takes it: ${t.words} (${t.more})`);
    // a door, and what is behind it
    const at = await p.evaluate(() => {
      hour(0.98);
      run(5);
      city.street.tend(true);
      for (const q of S.houses.filter(h => h.home !== null && h.coin > 60).sort((a, b) => b.coin - a.coin)) {
        const d = city.street.at.get(q.home);
        if (d.via) continue;
        Object.assign(game.st, { x: city.at.x + d.x + Math.sin(d.yaw) * 0.4, z: city.at.z + d.z + Math.cos(d.yaw) * 0.4, yaw: d.yaw }); // prettier-ignore
        game.st.y = city.up(game.st.x, game.st.z);
        run(20);
        if (document.getElementById('act-take').textContent !== 'Open the door') continue;
        if (!game.indoors.at.some(o => o.h.id === `${city.name}:${q.home}`)) continue;
        window.H = q;
        return `${city.name}:${q.home}`;
      }
      return null;
    });
    await press(0);
    say(at && (await p.evaluate(() => (run(20), game.indoors.now?.h.id))) === at, 'A opens a door');
    const box = await p.evaluate(() => {
      const { now } = game.indoors,
        c = now.parts.flatMap(o => o.plan.items).find(o => ['chest', 'smallChest', 'cupboard', 'dresser', 'hamper', 'crocks', 'bed'].includes(o.kind)), // prettier-ignore
        { d: D } = now.h,
        r = now.parts[0].plan.start;
      if (!c) return null;
      S.s.debts = S.s.debts.filter(d => d.owed !== H.id); // no book: only the chest is in question
      for (const q of S.houses) if (S.s.doors[q.home] === H.id) q.late = 0;
      const k = Math.hypot(r[0] - c.x, r[1] - c.z),
        x = c.x + (r[0] - c.x) / k,
        z = c.z + (r[1] - c.z) / k;
      Object.assign(game.st, { x: D.x + x * Math.cos(D.yaw) + z * Math.sin(D.yaw), z: D.z - x * Math.sin(D.yaw) + z * Math.cos(D.yaw), y: D.y }); // prettier-ignore
      run(15);
      hints.length = 0;
      return document.getElementById('act-take').textContent;
    });
    say(/Look into/.test(box), `at the chest: ${box}`);
    await press(0);
    say(/coin|blankets|and a/.test(await p.evaluate(() => hints.join(' '))), `A looks into it: ${await p.evaluate(() => hints.join(' '))}`); // prettier-ignore
    await press(10);
    say(!(await p.evaluate(() => game.thieving.creeping)), 'the left stick, pressed again, stands up');
    // outside a city it is for hurrying, as it always was
    await p.evaluate(() => {
      game.thieving.creeping = false;
      game.st.x += 900;
      run(2);
      pad.axes = [0, -1, 0, 0];
    });
    await press(10);
    say(await p.evaluate(() => game.shell.hands.quick && !game.thieving.creeping), 'elsewhere it hurries');
  },
  async court(p) {
    const o = await p.evaluate(() => {
      hour(0.45);
      run(5);
      city.street.tend(true);
      const { cases } = S.thefts,
        to = S.head(S.houses.find(h => h.home !== null && h.coin > 80 && h.trade !== 'guard'));
      const c = cases.done({ day: S.date, by: 'you', to: S.mind(to.id), what: 'coin', worth: 4, saw: [S.mind(to.id)], place: S.place }); // prettier-ignore
      c.n = 16;
      cases.brings(c.id, S.date);
      window.C = c;
      window.back = S.of(to);
      const known = game.law.city(city.side).known.length;
      hints.length = 0;
      const g = city.people.list.filter(o => o.p.job === 'guard' && !o.dead);
      let tries = 0;
      for (const o of g) {
        Object.assign(game.st, { x: o.x - Math.sin(o.yaw) * 2.5, z: o.z - Math.cos(o.yaw) * 2.5, y: o.y });
        run(4);
        tries++;
        if (game.law.asked) break;
      }
      return { known, asked: !!game.law.asked, guards: g.length, tries, words: hints.join(' '), labels: all().map(o => o.label) }; // prettier-ignore
    });
    say(o.known > 0, 'the law has been told');
    say(o.asked, `a guard says so: ${JSON.stringify(o)}`);
    await look(p, 'guard');
    const t = await p.evaluate(async () => {
      const had = back.coin;
      does(/Go with/);
      await new Promise(f => setTimeout(f, 400));
      const out = [text()];
      press(/wrong one/);
      out.push(text());
      press(/Walk away|Go$/);
      return { out, end: S.thefts.cases.s.last.at(-1), left: game.law.city(city.side).known.length, back: back.coin - had }; // prettier-ignore
    });
    say(t.end?.id !== undefined && t.left === 0, `judged: ${JSON.stringify(t)}`);
  },
};
for (const k of only.length ? only : Object.keys(TOLD)) {
  const p = await open();
  try {
    await TOLD[k](p);
  } catch (e) {
    say(false, `${k}: ${e.message}`);
  }
  await p.close();
}
await b.close();
s.close?.();
process.exit();

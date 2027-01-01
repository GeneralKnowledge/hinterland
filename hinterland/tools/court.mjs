// The court of a city as somebody meets it: node hinterland/tools/court.mjs [stand] [talk] [child] [soft]
// stand: every minister at their place, on the ground and clear of others. talk: a gift, a letter, a secret, an accusation. child: a child on the seat, a
// regent beside it, and backing somebody while the seat is empty. soft: whoever gives out bread, and whoever is married to the ruler, to talk to; and what one
// is asked and can order as king about it. The king's side of it is lived in life.mjs king. LOOK=folder keeps pictures; SIZE=1280x720; CITY=1 does it in Hartholm.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  { LOOK, SIZE = '844x390', CITY = 0 } = process.env,
  [width, height] = SIZE.split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  },
  p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: LOOK ? 2 : 1 })).newPage();
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text().slice(0, 900)));
await p.addInitScript(() => {
  window.BASE_TEST = true;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 90000,
});
await p.evaluate(CITY => {
  document.getElementById('title').hidden = true;
  window.C = game.cities[+CITY];
  window.H = C.hall;
  window.K = H.court;
  window.BODY = {
    mate: 981,
    giver: 982,
    regent: 984,
    ear: 985,
    coin: 986,
    judge: 987,
    grain: 988,
    roads: 989,
    guard: 998,
    ruler: 999,
  };
  window.run = (n, dt = 1 / 30) => {
    for (let i = 0; i < n; i++) game.update(dt);
  };
  // To the city's hour u (0..1, half is noon), so that whoever has a post is at it, and in front of them.
  window.before = (role, far = 2.2, side = -0.9) => {
    const { st } = game,
      find = () => C.people.list.find(o => o.p === C.folk[BODY[role]].p && !o.dead),
      stand = (x, z, tx, tz) => {
        game.set({ x, z, yaw: Math.atan2(x - tx, z - tz), pitch: 0 });
        game.shell.play();
        game.weather.next = 1e9;
        st.hp = 1;
        game.tend(0, true);
        run(20);
      };
    st.T = Math.floor(st.T) + (st.T % 1 > 0.4 ? 1.4 : 0.4);
    if (!C.folk?.[999]) stand(C.at.x + 46, C.at.z + 46, C.at.x, C.at.z);
    run(2);
    const w = {};
    C.where(C.folk[BODY[role]], C.now, w);
    stand(w.x + 3, w.z + 3, w.x, w.z);
    const o = find();
    if (!o) return null;
    stand(o.x + Math.sin(o.yaw + side) * -far, o.z + Math.cos(o.yaw + side) * -far, o.x, o.z);
    const q = find();
    if (!q) return null;
    return { name: q.p.name, d: Math.hypot(q.x - st.x, q.z - st.z), y: q.y ?? null, others: C.people.list.filter(e => e !== q && !e.dead && Math.hypot(e.x - q.x, e.z - q.z) < 0.6).length }; // prettier-ignore
  };
  window.labels = () => {
    const l = [];
    H.hands(game.st, l);
    return l.map(e => e.label);
  };
}, CITY);
const look = async name => {
    if (!LOOK) return;
    await p.evaluate(() => {
      game.update(0.001);
      game.draw(true);
    });
    await p.screenshot({ path: path.join(LOOK, name + '.jpg'), type: 'jpeg', quality: 88 });
  },
  words = () => p.evaluate(() => [...document.querySelectorAll('*')].filter(e => !e.children.length && e.checkVisibility?.() && e.textContent.trim()).map(e => e.textContent.trim()).join('\n')), // prettier-ignore
  press = t => p.evaluate(t => {
      const e = [...document.querySelectorAll('button, a, [role=button]')].find(e => e.checkVisibility() && e.textContent.includes(t)); // prettier-ignore
      e?.click();
      return !!e;
    }, t), // prettier-ignore
  parts = { stand, talk, child, soft };

async function stand() {
  for (const role of ['ruler', 'guard', 'ear', 'coin', 'judge', 'grain', 'roads']) {
    const r = await p.evaluate(role => before(role), role),
      l = await p.evaluate(() => labels());
    const [no, why] = await p.evaluate(
      k => [k !== 'ruler' && (!K.holder(k) || K.holder(k) === K.regent), K.regent?.name],
      role,
    );
    if (no) {
      say(true, `${role}: nobody has the post today, or the regent does (${why ?? 'no regent'})`);
      continue;
    }
    say(r && r.d < 4 && !r.others, `${role}: ${JSON.stringify(r)} ${role === 'ruler' ? '' : l}`);
    if (role !== 'ruler') say(l.some(t => t.includes(r?.name)), `${role} can be spoken to`); // prettier-ignore
    await look('stand-' + role);
  }
}
async function soft() {
  await p.evaluate(() => {
    const free = K.folk.filter(q => q !== K.ruler && !K.post(q) && K.age(q) >= 18 && q !== K.regent);
    if (!K.soft.giver) {
      const q = free.find(q => q.id !== K.ruler.mate);
      Object.assign(q, { alms: { since: K.trade.day - 100, n: 0.5 }, dear: 0.62 });
      K.house(q).coin = 60;
    }
    if (!K.soft.mate) {
      const q = free.find(q => q !== K.soft.giver && K.age(q) < 60);
      if (q) (Object.assign(q, { mate: K.ruler.id }), (K.ruler.mate = q.id));
    }
    game.st.bag.coin = 60;
    game.st.bag.food = 9;
  });
  for (const role of ['giver', 'mate']) {
    if (!(await p.evaluate(role => K.soft[role]?.name, role))) {
      say(true, `${role}: nobody today`);
      continue;
    }
    const r = await p.evaluate(role => before(role), role),
      l = await p.evaluate(() => labels());
    say(r && r.d < 4 && l.some(t => t.includes(r.name)), `${role}: ${JSON.stringify(r)} ${l}`);
    if (role === 'giver')
      await p.evaluate(() => {
        // from the side, with those who have come for it
        const o = C.people.list.find(o => o.p === C.folk[982].p);
        game.set({ x: o.x + 5 * Math.sin(o.yaw) + 5 * Math.cos(o.yaw), z: o.z + 5 * Math.cos(o.yaw) - 5 * Math.sin(o.yaw), yaw: 0, pitch: -0.1 }); // prettier-ignore
        game.st.yaw = Math.atan2(
          game.st.x - o.x - 2 * Math.sin(o.yaw),
          game.st.z - o.z - 2 * Math.cos(o.yaw),
        );
        run(5);
      });
    await look('soft-' + role);
    await p.evaluate(role => H.meet(role), role);
    await p.waitForTimeout(300);
    await look(`soft-${role}-page`);
    say(await press('in coin, for bread'), 'bread can be paid for');
    say(await press('of your own food'), 'or brought');
    await p.evaluate(role => {
      K.yours.likes[K.soft[role].id] = 0.7;
      K.trade.want(C.side, 'you', 2, 0, 0);
      K.soft.s.plea = null;
      K.soft.s.dole = null;
      K.soft.s.rest = 0;
      H.meet(role);
    }, role);
    await p.waitForTimeout(300);
    await look(`soft-${role}-friend`);
    for (const t of ['talked about', 'good word', 'the city itself could give bread']) {
      say(await press(t), `“${t}”`);
      await p.waitForTimeout(150);
      console.log('      ' + (await words()).split('\n').filter(l => l.length > 45).slice(1, 3).join(' / ')); // prettier-ignore
    }
  }
}
async function talk() {
  await p.evaluate(() => {
    game.st.bag.coin = 200;
    K.holder('coin').took = 20;
    before('coin');
    H.meet('coin');
  });
  await p.waitForTimeout(300);
  await look('talk-treasurer');
  const name = await p.evaluate(() => K.holder('coin').name),
    page = await words();
  say(page.includes(name) && /treasurer/i.test(page), 'the page says who it is');
  const had = await p.evaluate(() => game.st.bag.coin);
  say(await press('10 in coin'), 'a gift is offered');
  await p.waitForTimeout(200);
  const r = await p.evaluate(() => ({ coin: game.st.bag.coin, likes: K.yours.likes[K.holder('coin').id] }));
  say(r.likes !== undefined && r.coin <= had, `a gift: ${had} to ${r.coin}, liked ${r.likes}`);
  await p.evaluate(() => {
    K.yours.likes[K.holder('coin').id] = 0.5;
    H.meet('coin');
  });
  await p.waitForTimeout(200);
  say(await press('anything to carry'), 'there is a letter to carry');
  const to = await p.evaluate(() => {
    const L = K.yours.letter,
      role = L && Object.keys(BODY).find(k => k !== 'ruler' && H.has(k)?.id === L.to);
    if (role) H.meet(role);
    return role;
  });
  await p.waitForTimeout(200);
  say(to && (await press('Hand over the letter')), `the letter goes to the ${to}`);
  say(await p.evaluate(() => !K.yours.letter), 'and is gone');
  await p.evaluate(() => {
    K.yours.knows.push(K.holder('coin').id);
    H.meet('judge');
  });
  await p.waitForTimeout(200);
  say(await press('has taken'), 'the judge can be told');
  await p.waitForTimeout(200);
  await look('talk-judge');
  say(await p.evaluate(() => !K.yours.knows.length), 'and has been');
}
async function child() {
  const r = await p.evaluate(() => {
    const { S } = K,
      R = K.ruler;
    game.st.bag.coin = 100;
    // the ruler dies, and the seat stands empty for three days
    K.trade.fell(K.side, 'ruler', 'somebody');
    before('ear');
    H.meet('ear');
    return { gone: !S.ruler, was: R?.name, who: K.claimants().slice(0, 4).map(c => [c.p.name, Math.floor(K.age(c.p))]) }; // prettier-ignore
  });
  await p.waitForTimeout(200);
  say(r.gone && r.who.length > 0, `after ${r.was}: ${JSON.stringify(r.who)}`);
  say(/about the seat|It is settled/.test(await words()), 'the chamberlain has a view on it');
  await look('empty-seat');
  const q = await p.evaluate(() => {
    game.shell.play();
    // the youngest of the claimants gets it
    const kid = K.folk.filter(q => K.age(q) < 14 && K.age(q) > 3).sort((a, b) => K.age(b) - K.age(a))[0];
    if (!kid) return null;
    (K.c.late ??= { id: 'nobody', name: '', house: kid.house, of: [], line: [] }).line = [kid.id];
    K.choose({ but: K.folk.filter(q => q !== kid).map(q => q.id) });
    return { kid: kid.name, age: K.age(K.ruler), regent: K.regent?.name };
  });
  say(q?.regent, `a child: ${JSON.stringify(q)}`);
  const s = await p.evaluate(() => before('ruler', 5));
  say(s, `on the seat: ${JSON.stringify(s)}, as tall as ${await p.evaluate(() => C.folk[999].tall)}`);
  await look('child');
  const q2 = await p.evaluate(() => {
    const r = before('regent');
    H.meet('regent');
    return r;
  });
  await p.waitForTimeout(200);
  say(q2 && /regent/i.test(await words()), `the regent: ${JSON.stringify(q2)}`);
  await look('regent');
}
for (const k of only.length ? only : Object.keys(parts)) await parts[k]();
await b.close();
s.close?.();
process.exit();

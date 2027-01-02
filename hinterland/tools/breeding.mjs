// Breeding in the real game (js/breeding.js): a she-wolf and a dog, their young, a mare and a foal, a cow that gives more than the grass she stands in. LOOK=folder keeps pictures.
//   node hinterland/tools/breeding.mjs [dogs,breeds,horses,cows,village]
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const { LOOK, SIZE = '960x600', SCALE = 1 } = process.env,
  only = process.argv[2]?.split(',') ?? ['dogs', 'breeds', 'horses', 'cows', 'village'],
  [width, height] = SIZE.split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: +SCALE })).newPage();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const say = (ok, what) => {
  console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
  if (!ok) process.exitCode = 1;
};
process.on('uncaughtException', async e => (console.error(e.stack), await p.close(), process.exit(1)));
p.on('pageerror', e => say(false, e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
  // nothing is drawn but the pictures that are kept: that is what takes the time without a graphics card
  window.blind = true;
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const f = WebGL2RenderingContext.prototype[k];
    WebGL2RenderingContext.prototype[k] = function (...a) {
      if (!window.blind) f.apply(this, a);
    };
  }
  window.goes = (s, dt = 1 / 20) => {
    for (let t = 0; t < s; t += dt) game.update(dt);
  };
  window.said = [];
  // So many days later, and nobody has moved.
  window.later = n => {
    for (let i = 0; i < n * 2; i++) {
      game.st.T += 0.5;
      for (const w of game.happens.wolves.list) w.fed = game.date();
      for (const h of game.horses.mine) Object.assign(h, { hay: 3, water: 3, dry: 0, empty: 0 });
      game.roads.advance();
      goes(1.2);
    }
    game.st.T = Math.floor(game.st.T) + 1.2;
    game.living.settle();
    goes(1);
  };
  // One of the traveller's own in the yard, standing at x, z beside them.
  window.own = (kind, name, she, x, z, more) => {
    const g = game;
    g.yard.adopt({ id: `own/${name}`, kind, young: 0, mark: -1, name, she, x: g.st.x + x, z: g.st.z + z, yours: true, led: null, held: true, since: 0, from: { key: null, owner: 'nobody', person: null, folk: null, stolen: false }, ...more }); // prettier-ignore
    return g.yard.s.away.at(-1);
  };
  window.page = () => [...document.querySelectorAll('.leaf:not([hidden])')].map(e => e.innerText).join('\n');
  window.press = re => {
    const b = [...document.querySelectorAll('.leaf:not([hidden]) button')].find(b => re.test(b.textContent));
    b?.click();
    return !!b;
  };
});
await p.goto(s.url + 'hinterland/index.html', { timeout: 240000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
await p.evaluate(() => {
  document.getElementById('title').hidden = true;
  const g = game;
  g.shell.play();
  const { hint } = g.shell;
  g.shell.hint = (l, s) => (said.push(l), hint.call(g.shell, l, s));
  g.st.first = false;
  g.roads.trade.near = () => false;
  g.st.T = Math.floor(g.st.T) + 1.2;
  g.living.settle();
  const [x, z] = g.roads.trade.set.horses[0].spots[0];
  g.visit({ x, z, yaw: 0, pitch: 0 });
  goes(1);
});
const run = (f, a) => p.evaluate(f, a),
  heard = async () => console.log((await run(() => said.splice(0))).map(l => '      “' + l + '”').join('\n')),
  look = async (name, at) => {
    if (!LOOK) return;
    const url = await run(at => {
      const { st } = game,
        x = at.x - at.d * Math.sin(at.yaw), z = at.z - at.d * Math.cos(at.yaw); // prettier-ignore
      Object.assign(st, { x, z, yaw: Math.atan2(x - at.x, z - at.z), pitch: at.pitch ?? -0.12 });
      for (let i = 0; i < 24; i++) game.update(0.05);
      blind = false;
      for (let i = 0; i < 3; i++) game.draw(true);
      blind = true;
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
    }, at);
    fs.writeFileSync(path.join(LOOK, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
  },
  sheet = async name => LOOK && (await p.screenshot({ path: path.join(LOOK, name + '.jpg'), type: 'jpeg', quality: 85, timeout: 120000 })); // prettier-ignore

if (only.includes('dogs')) {
  const r = await run(() => {
    const g = game,
      w = g.happens.wolves.comes({ born: g.date() - 70, sex: 1, x: g.st.x + 3, z: g.st.z - 2, name: 'Stop' });
    window.rook = own('dog', 'Rook', false, 3, -4);
    goes(1);
    g.breeding.look(g.breeding.wolf(w));
    return page();
  });
  console.log(r);
  say(/Put her with Rook/.test(r), 'she can be put with a dog');
  await sheet('page-wolf');
  const q = await run(() => (press(/Put her with Rook/), page()));
  console.log(q);
  say(/half wolf/i.test(q), 'the page says what may come of it');
  await sheet('page-pair');
  const t = await run(() => {
    press(/Bring them together/);
    game.shell.play();
    later(7);
    return game.happens.wolves.list.map(w => [w.name, w.genes?.wolf ?? 1]);
  });
  say(t.length > 3, `her young: ${JSON.stringify(t)}`);
  await heard();
  const u = await run(() => {
    later(26);
    const { wolves } = game.happens,
      a = wolves.list.map(w => wolves.body(w));
    a.forEach((b, i) => Object.assign(b, { x: game.st.x + 1.3 * (i - a.length / 2), z: game.st.z - 5 }));
    goes(0.5);
    return [a.map(b => [b.size.toFixed(2), b.coat]), { x: a[a.length >> 1].x, z: a[a.length >> 1].z }];
  });
  console.log(JSON.stringify(u[0]));
  await heard();
  await look('wolfdogs', { ...u[1], yaw: 0.3, d: 5 });
}
if (only.includes('breeds')) {
  // a greyhound, a mastiff and a cross of the two beside each other, and what the page says of the first two
  const r = await run(async () => {
    const S = await import('base/strain.js'),
      [a, b] = [S.found('dog', 'kin 11', { breed: 'greyhound' }), S.found('dog', 'mate 11', { breed: 'mastiff' })],
      l = [a, S.young(a, b, 'half 1'), b].map((genes, i) => own('dog', ['Swift', 'Both', 'Bear'][i], i !== 2, 1.5 * (i - 1), -5, { genes, coat: S.paint('dog', genes).coat })); // prettier-ignore
    goes(1);
    const c = l.map(o => game.breeding.card(o));
    Object.assign(window, { c, l });
    game.breeding.look(c[2]);
    const pages = [page()];
    game.breeding.look(c[0]);
    pages.push(page());
    return {
      pages,
      guard: (Object.assign(l[2], { led: 'you', held: false }), goes(1), game.hound.guard),
      at: { x: game.st.x, z: game.st.z - 5 },
    };
  });
  console.log(r.pages.join('\n\n'), '\n', r.guard);
  say(/A mastiff, as anybody/.test(r.pages[0]) && /A greyhound, as anybody/.test(r.pages[1]), 'one sees what they are'); // prettier-ignore
  say(r.guard > 0.5, 'and wolves do as well');
  await sheet('page-greyhound');
  await run(() => {
    Object.assign(l[2], { led: null, held: true });
    game.shell.play();
    l.forEach((o, i) =>
      Object.assign(game.yard.farm.find(o.id), {
        x: game.st.x + 1.5 * (i - 1) + 2.4,
        z: game.st.z - 5,
        yaw: 1.2,
      }),
    );
  });
  await look('breeds', { ...r.at, yaw: 0.2, d: 4.2, pitch: -0.16 });
}
if (only.includes('horses')) {
  const r = await run(() => {
    const g = game,
      { sim } = g.horses,
      all = sim.l.filter(h => h.state === 'herd' && sim.age(h) > 4),
      [she, he] = [all.find(h => h.mare), all.find(h => !h.mare)],
      at = [g.st.x + 14, g.st.z];
    g.happens.wolves.s.list = [];
    sim.catches(she);
    sim.shuts(she, ...at);
    sim.catches(he);
    sim.shuts(he, at[0] + 9, at[1]);
    window.mare = she;
    goes(2);
    g.breeding.look(g.breeding.horse(she));
    return [page(), she.name, he.name];
  });
  console.log(r[0]);
  await sheet('page-mare');
  const q = await run(he => {
    press(new RegExp(`Put her with ${he}`));
    const s = page();
    press(/Bring them together/);
    game.shell.play();
    later(25);
    return [
      s,
      game.horses.mine.map(h => [
        h.name,
        game.horses.shown.some(o => o.body.h === h) ? 'seen' : 'not seen',
        h.genes?.gen ?? 0,
        game.horses.sim.age(h).toFixed(2),
        h.state,
      ]),
    ];
  }, r[2]);
  console.log(q[0]);
  say(q[1].length === 3, `a foal: ${JSON.stringify(q[1])}`);
  await heard();
  await look('foal', await run(() => ({ x: mare.home[0], z: mare.home[1], yaw: 0.5, d: 7 })));
  const a = await run(
    () => (later(45), game.horses.mine.map(h => [h.name, game.horses.sim.age(h).toFixed(2), h.state])),
  );
  say(a.length === 3 && +a.at(-1)[1] > 2, `and it grows up: ${JSON.stringify(a)}`);
  await heard();
}
if (only.includes('cows')) {
  const r = await run(() => {
    const g = game,
      l = Array.from({ length: 9 }, (_, i) => own('cow', `Cow ${i}`, i > 0, -4 - 2.4 * (i % 3), -4 - 3.4 * Math.floor(i / 3), { bull: i === 0 || undefined, id: `own/${i}/1.cow` })); // prettier-ignore
    goes(2);
    const best = l.slice(1).sort((a, b) => g.breeding.card(b).genes.a.slice(7, 9).localeCompare(g.breeding.card(a).genes.a.slice(7, 9)))[0]; // prettier-ignore
    g.yard.look(best.id);
    return page();
  });
  console.log(r);
  say(/Milk her/.test(r) && /Look it over/.test(r), 'a cow can be milked and looked over');
  await sheet('page-cow');
  const q = await run(() => (press(/Look it over/), page()));
  console.log(q);
  say(/Put her with/.test(q), 'and has a page of her own');
  await sheet('page-cow-over');
  await run(() => game.shell.play());
  await look('cows', await run(() => ({ x: game.st.x - 6.4, z: game.st.z - 7.4, yaw: 0.9, d: 10 })));
}
if (only.includes('village')) {
  const r = await run(() => {
    const g = game,
      pl = g.edge.villages?.[0] ?? g.woods.villages?.[0],
      at = { x: pl.x + 6, z: pl.z + 6 };
    g.visit({ ...at, yaw: 0, pitch: 0 });
    goes(2);
    g.yard.s.away.length = 0;
    const l = g.yard.kept(),
      n = {};
    for (const o of l) n[o.kind] = (n[o.kind] ?? 0) + 1;
    const out = [JSON.stringify(n)];
    for (const k of Object.keys(n)) {
      const o = own(['cock', 'chick'].includes(k) ? 'hen' : k, `My ${k}`, true, 1, 1);
      goes(0.3);
      g.breeding.look(g.breeding.card(o));
      out.push(k + ': ' + page().split('\n').slice(-9).filter(Boolean).join(' | '));
      g.shell.play();
      g.yard.s.away.length = 0;
    }
    return out.join('\n');
  });
  console.log(r);
  say(/Ask for/.test(r), 'somebody in a village has a male for her');
}
await heard();
await b.close();
s.close();

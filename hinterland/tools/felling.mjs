// Can one see how far a tree has been cut? node hinterland/tools/felling.mjs   LOOK=folder keeps pictures
// Cuts trees of several kinds blow by blow, from one side and from two, goes away and comes back, and lets one fall.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const { LOOK, KINDS } = process.env,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 900, height: 700 } }),
  say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  };
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
p.on('pageerror', e => say(false, e.stack));
p.on('console', m => m.type() === 'error' && say(false, m.text()));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
await p.evaluate(() => {
  const g = game;
  g.shell.play();
  g.weather.next = 1e9;
  g.st.sword = 2;
  g.st.T = Math.floor(g.st.T) + 0.45;
  window.run = n => {
    for (let i = 0; i < n; i++) g.update(1 / 30);
  };
  // The nearest tree of a kind, and somebody standing before it on the side the light comes from.
  window.find = (kind, least) => {
    const { grove } = g,
      k = grove.kinds.findIndex(k => k.name === kind);
    let best = null;
    const like = [k, 0]; // where that kind does not grow, an oak is made into one
    for (const k of like) {
      for (const c of grove.cells.values())
        for (const t of c.list)
          if (t.kind === k && t.s > least && !g.craft.felling.spare(t)) {
            const d = Math.hypot(t.x - g.st.x, t.z - g.st.z);
            if (!best || d < best.d) best = { t, d };
          }
      if (best) {
        best.t.kind = like[0];
        break;
      }
    }
    if (!best) return null;
    return (window.T = { x: best.t.x, z: best.t.z, kind: best.t.kind });
  };
  window.to = (side, far) => {
    const r = g.craft.felling.thick(g.grove.at(T.x, T.z)) + far;
    g.set({ x: T.x + Math.sin(side) * r, z: T.z + Math.cos(side) * r, y: undefined, yaw: side, pitch: -0.2 });
    run(2);
  };
  window.blow = (side, n) => {
    const f = g.craft.felling;
    let r;
    for (let i = 0; i < n; i++) r = f.blow(g.grove.at(T.x, T.z), side, g.date());
    return { done: r.done, wood: r.wood };
  };
});
const look = async (name, side, far = 2.6, high = 1.3, aim = 0.7) => {
  if (!LOOK) return;
  await p.evaluate(
    ([side, far, high, aim]) => {
      const { eye } = game,
        y = game.sample(T.x, T.z);
      game.update(0.001);
      Object.assign(eye, { x: T.x + Math.sin(side) * far, y: y + high, z: T.z + Math.cos(side) * far, yaw: side, pitch: Math.atan2(aim - high, far), roll: 0 }); // prettier-ignore
      for (let i = 0; i < 2; i++) game.draw(true);
    },
    [side, far, high, aim],
  );
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
const S = 0.5;
// As a player does it: an axe, a tree in reach, the button, seen from behind. And no new program for trees or chips may be needed when the blow lands.
for (const [kind, n] of [
  ['oak', 1],
  ['oak', 4],
  ['birch', 3],
]) {
  const played = await p.evaluate(
    ([kind, n]) => {
      const g = game,
        { programs } = g.stage.renderer.info,
        gl = g.stage.renderer.getContext(),
        of = l => l.filter(p => /uFoot|vec3\(\.21,\.135/.test(gl.getShaderSource(p.fragmentShader))).length;
      find(kind, 0.6);
      to(0.5, 0.6);
      const h = g.craft.hands(g.st, g.facing()).find(h => h.label === 'Chop');
      if (!h) return null;
      g.draw(true);
      const was = of(programs);
      for (let i = 0; i < n; i++) (h.act(), run(40));
      g.draw(true);
      return { cuts: Object.values(g.ledger.s.cuts), was, more: of(programs) - was };
    },
    [kind, n],
  );
  say(played?.cuts.length && !played.more, `played: ${JSON.stringify(played)}`);
  if (LOOK) await p.screenshot({ path: path.join(LOOK, `played-${kind}-${n}.png`) });
}
await p.evaluate(() => (game.ledger.s.cuts = {}));
console.log(await p.evaluate(() => game.grove.kinds.map(k => k.name).join()));
for (const [kind, least] of (KINDS ?? 'oak:0.8,birch:0.5,coppice:0.8').split(',').map(q => q.split(':'))) {
  const at = await p.evaluate(([k, l]) => find(k, +l), [kind, least]);
  if (!at) {
    console.log('none near:', kind);
    continue;
  }
  await p.evaluate(([s, both]) => ((T.both = both), to(s + 2.5, 3)), [S, kind === 'birch']); // this one from two sides
  await look(kind + '-0', S + 0.5);
  const need = Math.ceil(await p.evaluate(() => game.craft.felling.need(game.grove.at(T.x, T.z))));
  const one = await p.evaluate(s => { const r = blow(s, 1); run(40); return r; }, S); // prettier-ignore
  await look(kind + '-1', S + 0.5);
  await look(kind + '-1near', S + 0.3, 1.9, 1.7, 0.2);
  const more = await p.evaluate(([s, n]) => { const r = n > 0 ? (n > 1 && T.both && blow(s + 3, 1), blow(s, n - (n > 1 && T.both))) : null; run(40); return r; }, [S, need - 2]); // prettier-ignore
  say(one.done > 0 && (!more || (more.done < 1 && more.done > one.done)), `${kind}: ${need} blows, after one ${one.done.toFixed(2)}, before the last ${more?.done.toFixed(2)}`); // prettier-ignore
  await look(kind + '-2', S + 0.5);
  await look(kind + '-2near', S + 0.9, 1.5, 1.0, 0.7);
  await look(kind + '-2far', S + 0.3, 12, 1.7, 2);
  // away, a season later, and back
  const back = await p.evaluate(() => {
    const { st } = game,
      n = JSON.stringify(game.ledger.s.cuts);
    const was = [st.x, st.z];
    game.set({ x: st.x + 2500, z: st.z, y: undefined });
    run(40);
    const gone = game.craft.felling.begun.size;
    game.set({ x: was[0], z: was[1], y: undefined });
    run(40);
    return { gone, now: game.craft.felling.begun.size, same: n === JSON.stringify(game.ledger.s.cuts) };
  });
  say(
    back.gone === 0 && back.now > 0 && back.same,
    `${kind}: still cut after going away ${JSON.stringify(back)}`,
  );
  await look(kind + '-3back', S + 0.5);
  const fell = await p.evaluate(s => { game.grove.at(T.x, T.z).kind = T.kind; const r = blow(s, 1); run(50); return { ...r, down: game.craft.felling.down.length, cuts: Object.keys(game.ledger.s.cuts).length }; }, S); // prettier-ignore
  say(fell.wood > 0 && fell.down > 0 && !fell.cuts, `${kind}: it falls ${JSON.stringify(fell)}`);
  await look(kind + '-4falls', S + 1.5, 7, 1.7, 1.5);
  await p.evaluate(() => (run(90), game.roads.works.tend(1, game.st, game.date(), true)));
  await look(kind + '-5down', S + 1.2, 4, 1.7, 0.4);
  await p.evaluate(() => run(330));
}
await b.close();
s.close?.();
process.exit();

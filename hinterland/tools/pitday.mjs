// An ordinary day behind a fighting pit, from the second morning on, with everything in it that is done with one's own hands: whether each of them can be begun, goes on, comes
// to its end and leaves something behind, and what it looks like.
//   node hinterland/tools/pitday.mjs [seed] [which, which]     which: wash, straw, bread, ring, sand, water, pot, sack, dummy, stones, rope, rounds, noon, bath, and with somebody else: light, feet, drill, hard; all of them unless said
// WHO=phone: on an upright telephone. LOOK=folder keeps pictures. DAYS=n: first lives so many days in which nothing is done, and says what has come of it.
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve, browser } from '../../base/tools/browser.mjs';
const { devices } = createRequire(import.meta.url)('playwright'),
  [seed = 4711, only = ''] = process.argv.slice(2),
  { LOOK, WHO, DAYS = 0 } = process.env,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const ctx = WHO === 'phone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 800 } },
  p = await (await b.newContext(ctx)).newPage(),
  fault = s => ((process.exitCode = 1), console.log('FAULT', s));
if (process.env.EYE)
  p.on('console', m => m.type() === 'log' && console.log('  page:', m.text().slice(0, 200)));
p.on('pageerror', e => fault(e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
const look = async name => {
  if (!LOOK) return;
  // without what is said, or it would be all one sees
  await p.evaluate(
    () => (
      game.camera.snap(),
      game.update(0.001),
      game.draw(true),
      (document.getElementById('hint').style.opacity = window.WORDS ? 1 : 0)
    ),
  );
  if (process.env.EYE)
    console.log(
      name,
      await p.evaluate(() => {
        const { eye } = game.stage,
          { st } = game,
          { at } = game.vale.rooms.now;
        return [eye.x - st.x, eye.y - st.y, eye.z - st.z, st.x - at.x, st.z - at.z, st.yaw, st.back, st.first]
          .map(v => +(+v).toFixed(2))
          .join(' ');
      }),
    );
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
    window.goes = (secs, each) => {
      for (let t = 0; t < secs; t += 1 / 30) {
        game.update(1 / 30);
        if (each?.(t) === false) return t;
      }
      return secs;
    };
    window.at = (x, z, y = 0, yaw) => {
      const { at } = game.vale.rooms.now;
      Object.assign(st, { x: at.x + x, z: at.z + z, y: at.y + y, ...(yaw !== undefined && { yaw }) });
      game.update(1 / 30);
    };
    window.act = like => {
      const h = pit.within(st).sort((a, b) => a.d - b.d)[0];
      if (!like.test(h?.label ?? '')) return h?.label ?? 'nothing';
      h.act();
      return null;
    };
    window.page = like => {
      const b = [...document.querySelectorAll('.leaf:not([hidden]) button:not(.shut)')].find(e => like.test(e.textContent)); // prettier-ignore
      b?.click();
      return !!b;
    };
    window.wait = ms => new Promise(r => setTimeout(r, ms));
    // by the stick, as far as the boxing is concerned
    const walks = pit.walks.bind(pit);
    pit.walks = (dt, want) => {
      const on = walks(dt, want);
      if (on && pit.mat && window.steers) [pit.you.does.on, pit.you.does.by] = steers;
      return on;
    };
    window.pages = (await import('./js/game/behind.js')).behind(game, pit.behind);
    window.morning = async () => {
      pages.sleeps();
      await wait(900);
      for (let i = 0; i < 4 && shell.sheet; i++) {
        window.woke = document.querySelector('.leaf:not([hidden])')?.innerText;
        page(/Get up|Go on|Lie still|Sleep, if/) || [...document.querySelectorAll('.leaf:not([hidden]) button:not(.shut)')].at(-1)?.click(); // prettier-ignore
        await wait(700);
      }
    };
    window.you = () => {
      const { you, work } = pit.rules.back;
      const { knows } = pit.rules.back;
      return { knows: { ...knows }, with: JSON.stringify(pit.rules.back.s.with ?? {}), hurt: { ...you.hurt }, hour: +pit.hour.toFixed(3), coin: st.bag.coin, skill: you.skill, strong: you.strong, tough: you.tough, quick: you.quick, worn: you.worn, today: you.today, had: you.had, left: { ...work.left }, who: { ...work.who }, by: { ...work.s.by }, favour: work.favour }; // prettier-ignore
    };
    // at work in a place that is walked about in: straight there, as if it had been walked
    window.sweeps = async what => {
      let n = 0;
      while (pit.toil?.places && n++ < 60) {
        const p = pit.toil.places.find(p => p.n > 0);
        if (!p) break;
        if (!pit.toil.stroke) (at(p.x + 0.6, p.z + 0.5, p.y > 0.1 || p.y < -0.1 ? p.y : 0), pit.strike());
        goes(0.4);
      }
    };
  },
  { seed },
);
for (let i = 0; i <= +DAYS; i++) {
  await p.evaluate(() => morning());
  const [w, y] = await p.evaluate(() => [window.woke, you()]);
  console.log(`\n-- morning ${i + 2}: ${w?.replace(/\n+/g, ' / ')}\n  `, JSON.stringify(y));
}
await p.evaluate(() => goes(1.2));
await look('00-dresses');
await p.evaluate(() => goes(6));
const todo = {
  straw: [async () => (at(bed().x, bed().z - 0.8), act(/Shake/)), 3, 7],
  wash: [() => (at(S().wash.x, S().wash.z), act(/^Wash/)), 2.5, 7],
  bread: [() => (at(S().table[1].x, S().table[1].z), act(/^Sit down and eat/)), 8, 30, () => act(/Get up/)],
  ring: [() => (at(S().broom.x, S().broom.z), act(/broom|ring/) && act(/yard/)), 0, 0, () => page(/ring/)],
  sand: [() => (at(S().broom.x, S().broom.z), act(/Sweep the yard|broom/)), 0, 0, () => page(/yard/)],
  water: [() => (at(S().butt.x, S().butt.z), act(/Carry water/))],
  pot: [() => (at(S().pot.x, S().pot.z), act(/Stir/))],
  sack: [() => (at(S().sack.x, S().sack.z), act(/sack/))],
  dummy: [() => (at(S().dummy.x, S().dummy.z), act(/straw man/))],
  stones: [() => (at(S().stones.x, S().stones.z), act(/stones/))],
  rope: [() => (at(S().rope.x, S().rope.z), act(/rope/))],
  rounds: [() => (at(S().sand[0], S().sand[2] + 1.5), act(/Run/))],
  noon: [() => (at(S().table[2].x, S().table[2].z), act(/^Sit down and eat/)), 8, 34, () => act(/Get up/)],
  ...Object.fromEntries([['light', /Lightly/], ['feet', /Only the feet/], ['drill', /show you/], ['hard', /evening/]].map(([name, like]) => [name, [new Function(`const id = pit.rules.back.lives.find(id => id !== 'you' && pit.rules.fit(pit.rules.man(id))), o = pit.behind.is.get(id);
    pit.rules.back.turns(id, 'you', 0.4);
    at(S().sand[0], S().sand[2] + 1.2);
    pit.behind.callers.clear(60);
    pages.sand(id);
    return null;`), 0, 0, new Function(`return page(${like})`)]])), // prettier-ignore
  bath: [() => (at(S().bath.x + 0.9, S().bath.z + 0.6), act(/tub/)), 6, 20],
};
await p.evaluate(() => {
  window.S = () => pit.behind.plan.spots;
  window.bed = () => pit.behind.cell('you').bed;
});
let k = 1;
for (const [name, [begin, mid = 0, rest = 0, end]] of Object.entries(todo)) {
  if (only && !only.split(',').includes(name)) continue;
  const no = await p.evaluate(
    async ({ f, name }) => {
      said.length = 0;
      if (name === 'noon') game.st.T = Math.floor(game.st.T) + 0.29;
      if (name === 'pot' && pit.hour < 0.16) game.st.T = Math.floor(game.st.T) + 0.17;
      if (/sack|stones|rope|rounds|light|feet|drill|hard/.test(name)) pit.rules.back.you.today = 0;
      pit.behind.callers.clear(30);
      window.was = you();
      return (0, eval)(`(${f})`)();
    },
    { f: begin.toString(), name },
  );
  if (no) {
    fault(`${name}: ${typeof no === 'string' ? `what is offered is “${no}”` : no}`);
    continue;
  }
  const n = `${String(k++).padStart(2, '0')}-${name}`;
  if (mid) {
    await p.evaluate(s => goes(s), mid);
    await look(n);
    await p.evaluate(s => goes(s), rest);
    if (end) await p.evaluate(f => (0, eval)(`(${f})`)(), end.toString());
  } else {
    if (end) (await p.evaluate(() => wait(300)), await p.evaluate(async f => ((0, eval)(`(${f})`)(), await wait(400)), end.toString())); // prettier-ignore
    for (let i = 0; i < 48; i++) {
      const on = await p.evaluate(
        async ({ name, i }) => {
          const T = pit.toil;
          if (!T && !pit.mat) return false;
          if (/ring|sand/.test(name)) {
            const p = T.places.find(p => p.n > 0);
            if (!p) goes(1.2);
            else if (i % 2 === 0)
              (at(p.x + 0.6, p.z + 0.5, p.y > 0.1 || p.y < -0.1 ? p.y : 0), pit.strike(), goes(0.45));
            else await sweeps(name);
          } else if (name === 'water') {
            const q = T.full ? S().butt : pit.behind.barrels;
            if (i % 2 === 0)
              (at(
                q.x,
                q.z,
                0,
                Math.atan2(
                  game.st.x - game.vale.rooms.now.at.x - q.x,
                  game.st.z - game.vale.rooms.now.at.z - q.z,
                ),
              ),
                pit.strike(),
                goes(2.6));
            else {
              goes(2.2);
              if (T.full) (at((q.x + S().butt.x) / 2, pit.behind.plan.door[1] - 0.8), goes(0.2));
            }
          } else if (name === 'pot') goes(4, t => void pit.strike());
          else if (/light|feet|drill|hard/.test(name)) {
            let c = 0;
            goes(4.3, () => {
              const { does, man: M } = pit.you ?? {};
              if (!M || !pit.mat) return false;
              const { kind, what } = pit.mat.L,
                want = kind === 'feet' ? 1.2 : ({ hooks: 0.72, reach: 1, kicks: 1.14 }[what] ?? 0.9),
                D = M.D ?? 2;
              window.steers = [Math.max(-1, Math.min(1, (D - want) * 3)), 0.1];
              steers[1] =
                kind === 'feet' && (Math.max(Math.abs(M.x), Math.abs(M.z)) > 1.7 || D < 1.1) ? 0.8 : 0.1;
              if (kind !== 'feet' && --c < 0 && D < want + 0.12 && M.wind > 0.3)
                ((c = 12), what === 'kicks' ? (does.next = 'frontkick') : pit.strike());
            });
          } else if (/sack|dummy/.test(name)) {
            let c = 0;
            goes(4.3, () => {
              const { does, man: M } = pit.you ?? {};
              if (!M) return false;
              does.on = Math.max(-1, Math.min(1, ((M.D ?? 2) - 0.95) * 3));
              if (--c < 0 && M.D < 1.06 && M.wind > 0.35) ((c = 9), pit.strike());
            });
          } else if (name === 'stones')
            goes(i ? 3.3 : 2, t => void (T.L.wind > (T.L.up > 0.1 ? 0.1 : 0.5) && Math.round(t * 30) % 9 === 0 && pit.strike())); // prettier-ignore
          else if (name === 'rope')
            goes(i ? 1.8 : 1.4, t => void (T.C.wind > 0.3 && Math.round(t * 30) % 14 === 0 && pit.strike())); // prettier-ignore
          else if (name === 'rounds') {
            // by the stick, towards a place that goes round before them
            const { at: A } = game.vale.rooms.now,
              { hands } = game.shell,
              want = hands.want.bind(hands);
            hands.want = (...o) => {
              const { st } = game,
                a = Math.atan2(st.x - A.x - S().sand[0], st.z - A.z - S().sand[2]) + 0.5,
                [x, z] = [A.x + S().sand[0] + 2.1 * Math.sin(a) - st.x, A.z + S().sand[2] + 2.1 * Math.cos(a) - st.z], // prettier-ignore
                l = Math.hypot(x, z) || 1;
              const c = Math.cos(st.yaw),
                s = Math.sin(st.yaw);
              return { ...want(...o), x: (x * c - z * s) / l, z: (x * s + z * c) / l };
            };
            game.wants.legs.jog = true;
            goes(4, () => !!pit.toil);
            game.wants.legs.jog = false;
            delete hands.want;
            console.log(pit.toil?.L.laps, pit.toil?.wind);
          }
          return !!(pit.toil || pit.mat);
        },
        { name, i },
      );
      if (i === 0 || i === 1 || i === 4) await look(`${n}-${i}`);
      if (!on) break;
      if (i === 47) fault(`${name} does not come to an end`);
    }
    if (name === 'sand') await look(n + '-done');
  }
  const [was, now, said] = await p.evaluate(() => (goes(0.5), [was, you(), said.splice(0)]));
  const moved = Object.entries(now).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(was[k])).map(([k, v]) => `${k} ${JSON.stringify(was[k])} > ${JSON.stringify(v)}`); // prettier-ignore
  console.log(`\n${name}: ${moved.join('; ')}\n   ${said.join('\n   ')}`);
  if (await p.evaluate(() => !!(pit.toil || pit.mat)))
    (fault(`${name}: still at it`), await p.evaluate(() => pit.toil?.ends()));
}
await b.close();
s.close?.();
process.exit();

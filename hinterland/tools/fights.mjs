// Fights that can be repeated, and what happened in them: node hinterland/tools/fights.mjs [bout ...] [--n 8]
// Every bout of js/arena.js is fought with the same luck each time. For those with whoever is playing in them, somebody quite ordinary plays:
// they face the nearest, hold their guard up, and strike when they can.
// What is counted: blows begun, and where they ended (shield, blade, a part of the body, nothing); how long until one side is down; how much of
// the time anybody stands inside somebody else, stands about, or goes round and round without a blow; how many strike at the same moment.
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const args = process.argv.slice(2),
  at = args.indexOf('--n'),
  N = at < 0 ? 8 : +args.splice(at, 2)[1],
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 320, height: 200 } });
p.on('pageerror', e => {
  console.log('FAULT', e.message);
  process.exitCode = 1;
});
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
const kinds = args.length
  ? args
  : await p.evaluate(async () =>
      Object.entries((await import('/hinterland/js/arena.js')).BOUTS)
        .filter(([, b]) => !b.many)
        .map(([k]) => k),
    );
for (const kind of kinds) {
  const r = await p.evaluate(
    async ([kind, N]) => {
      const g = game,
        { st, fight, one, arena } = g,
        { people } = arena,
        { brawls } = people,
        { BOUTS } = await import('/hinterland/js/arena.js'),
        { watch } = BOUTS[kind],
        luck = Math.random,
        t = {
          began: 0, // blows of theirs
          met: {}, // what they met
          mine: 0,
          on: {}, // what mine met
          got: {}, // what theirs did to the one who plays
          long: [],
          won: 0,
          inside: 0,
          pairs: 0,
          idle: 0,
          alive: 0,
          atOnce: {},
          floored: 0,
          lame: 0,
          lameBlows: 0,
          swaps: 0,
          stuck: 0,
          ms: 0,
          n: 0,
        };
      let seed = 1;
      Math.random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      g.shell.playing = true;
      g.weather.next = 1e9;
      const add = (o, k) => (o[k] = (o[k] ?? 0) + 1),
        { meet } = brawls,
        { landed, onBlow } = people;
      brawls.meet = function (o, q, hit, how) {
        add(t.met, hit.part);
        return meet.call(this, o, q, hit, how);
      };
      people.landed = function (who, hit, ...a) {
        const r = landed.call(this, who, hit, ...a);
        add(t.on, hit.part);
        return r;
      };
      people.onBlow = (o, n, way) => {
        const hp = st.hp,
          r = onBlow(o, n, way);
        if (way?.asks) return r; // it only wants to know when
        add(t.got, !r ? 'nothing' : r.stopped ? (st.hp < hp ? 'partly' : 'stopped') : 'hurt');
        return r;
      };
      arena.start(kind);
      for (let i = 0; i < N; i++) {
        const { round } = arena,
          { won } = arena,
          was = new Map();
        let T = 0;
        while (arena.round === round && !arena.over && !st.out && T < 120) {
          const up = [...people.fray.values()].filter(f => f.mode === 'fight');
          if (!watch && !st.out) {
            const foes = people
              .marks(st, 40)
              .filter(m => m.foe)
              .sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z));
            if (foes[0]) {
              const m = foes[0],
                d = Math.hypot(m.x - st.x, m.z - st.z);
              st.yaw = Math.atan2(st.x - m.x, st.z - m.z);
              if (!fight.arm.shot && d > 2.2 && d < 30) {
                st.x -= Math.sin(st.yaw) * 0.06;
                st.z -= Math.cos(st.yaw) * 0.06;
              }
              if (fight.arm.shot) {
                if (Math.floor(T * 30) % 55 === 5) fight.strike();
                if (Math.floor(T * 30) % 55 === 45) {
                  fight.loose();
                  t.mine++;
                }
              } else if (Math.floor(T * 30) % 40 === 0) fight.guard(true);
              else if (Math.floor(T * 30) % 40 === 24) {
                fight.guard(false);
                if (d < 2.6) {
                  fight.strike();
                  t.mine++;
                }
              }
            }
          }
          const t0 = performance.now();
          g.update(1 / 30);
          t.ms += performance.now() - t0;
          t.n++;
          T += 1 / 30;
          let now = 0;
          up.forEach((f, i) => {
            t.alive++;
            const w = was.get(f) ?? { blow: null, foe: f.foe, still: 0, quiet: 0 };
            was.set(f, w);
            if (f.blow && f.blow !== w.blow) {
              t.began++;
              if (f.lame) t.lameBlows++;
              w.quiet = 0;
            }
            w.blow = f.blow;
            if (f.foe !== w.foe) t.swaps++;
            w.foe = f.foe;
            if (f.lame) t.lame++;
            if (f.flat > 0 && !w.flat) t.floored++;
            w.flat = f.flat > 0;
            if (f.lands > 0) now++;
            w.quiet += 1 / 30;
            if (w.quiet > 8) t.stuck++;
            if (
              Math.hypot(f.vx ?? 0, f.vz ?? 0) < 0.15 &&
              !(f.lands > 0 || f.stun > 0 || f.flat > 0 || f.ward)
            )
              t.idle++;
            for (const q of up.slice(i + 1)) {
              t.pairs++;
              if (Math.hypot(q.x - f.x, q.z - f.z) < 0.5) t.inside++;
            }
          });
          add(t.atOnce, now);
        }
        t.long.push(+T.toFixed(1));
        if (arena.won > won) t.won++;
        if (!arena.over) {
          st.out = true; // they are beaten, which the page would only say later; or two minutes are over
          arena.world.out();
        }
        while (arena.round === round) g.update(1 / 30);
      }
      Math.random = luck;
      Object.assign(brawls, { meet });
      delete brawls.meet;
      delete people.landed;
      people.onBlow = onBlow;
      arena.stop();
      return t;
    },
    [kind, N],
  );
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0),
    share = (o, n = sum(o)) =>
      Object.entries(o)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k} ${Math.round((100 * v) / (n || 1))}%`)
        .join(', '),
    pc = (a, b) => `${((100 * a) / (b || 1)).toFixed(1)}%`;
  console.log(`\n${kind}: ${N} fights, ${r.won} won by blue, seconds each: ${r.long.join(' ')}`);
  if (sum(r.met) || !sum(r.got))
    console.log(
      `  their blows at each other: ${r.began}, ${pc(sum(r.met), r.began)} met something: ${share(r.met)}`,
    );
  if (sum(r.got)) console.log(`  their blows that came near the player: ${sum(r.got)}; ${share(r.got)}`);
  if (r.mine)
    console.log(`  the player's: ${r.mine}, ${pc(sum(r.on), r.mine)} met something: ${share(r.on)}`);
  console.log(
    `  floored ${r.floored}, changed whom they fight ${r.swaps}, limping ${pc(r.lame, r.alive)} of the time and ${r.lameBlows} blows struck so`,
  );
  console.log(
    `  standing idle ${pc(r.idle, r.alive)}, eight seconds without a blow ${pc(r.stuck, r.alive)}, inside each other ${pc(r.inside, r.pairs)}`,
  );
  console.log(
    `  striking at the same moment: ${Object.entries(r.atOnce)
      .map(([k, v]) => `${k}: ${pc(v, sum(r.atOnce))}`)
      .join(', ')}; ${(r.ms / r.n).toFixed(2)} ms a step`,
  );
}
await b.close();
s.close();
process.exit();

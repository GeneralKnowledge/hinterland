// Pictures of ordinary days in the game itself: node hinterland/tools/everyday.mjs <folder> [street|village|town|watch] [task,task,...]
// For each task (base/ordinary.js) the next time somebody does it, from close by, and what they say when one asks. Without tasks: every one that turns up within two weeks.
// FAR=3.4 metres, SIZE=844x475, SCALE=2 for pictures somebody else will see, MORE=1: a second picture a little later.
// In a village or town also ACT=rub or ACT='pick-up washing': only that movement of a task that has several, WHEN=0.3: how much of it is over by then (0.67).
// In a street BEFORE=0.44: only what begins before noon, NEXT=packed: only what that comes after.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const [dir, where = 'street', tasks = ''] = process.argv.slice(2),
  {
    SIZE = '844x475',
    SCALE = 1,
    MORE,
    FAR = 3.4,
    ACT = '',
    WHEN = 2 / 3,
    BEFORE = 0.8,
    NEXT = '',
  } = process.env,
  [width, height] = SIZE.split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: +SCALE })).newPage();
fs.mkdirSync(dir, { recursive: true });
p.on('pageerror', e => ((process.exitCode = 1), console.log('FAULT', e.stack)));
p.on(
  'console',
  m =>
    (m.type() === 'error' || m.text().startsWith('step')) &&
    console.log(m.type() === 'error' ? 'FAULT' : '', m.text().slice(0, 600)),
);
await p.addInitScript(() => (window.BASE_TEST = true));
await p.goto(s.url + 'hinterland/index.html', { waitUntil: 'commit' });
const t0 = Date.now(),
  took = w => console.log(w, Math.round((Date.now() - t0) / 1000), 's');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 300000,
});
took('begun');
await p.evaluate(
  async ([where, tasks, TOLD, FAR, ACT, WHEN, BEFORE, NEXT]) => {
    document.getElementById('title').hidden = true;
    const THREE = await import('/base/vendor/three.module.min.js'),
      { DOES } = await import('/base/ordinary.js'),
      C = (window.C = game.cities[0]),
      { st } = game,
      run = (n, dt = 1 / 30) => {
        for (let i = 0; i < n; i++) game.update(dt);
      },
      settle = () => {
        game.living.settle();
        game.living.advance(game.date());
      },
      // The camera before whoever it is, where nothing is in between; the traveller is out of the picture, behind it.
      ray = new THREE.Raycaster(),
      hit = (from, d, far) => {
        ray.set(from, d);
        ray.near = 0.45;
        ray.far = far;
        ray.camera = game.stage.cam;
        let q = far;
        game.stage.scene.traverseVisible(m => {
          if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || !m.geometry?.attributes?.position) return;
          const l = [];
          try {
            m.raycast(ray, l);
          } catch {}
          for (const h of l) q = Math.min(q, h.distance);
        });
        return q;
      },
      // o: where they are drawn { x, y, z, yaw }; far: how many metres
      look = (o, far) => {
        const at = new THREE.Vector3(o.x, (o.y ?? game.sample(o.x, o.z)) + 1.3, o.z);
        let best = null;
        for (const e of [0.55, -0.55, 1.1, -1.1, 0, 1.7, -1.7, 2.4, -2.4, 3.1]) {
          const a = o.yaw + Math.PI + e,
            d = new THREE.Vector3(Math.sin(a), 0.08, Math.cos(a)).normalize();
          let q = hit(at, d, far + 0.4);
          // not from under the eaves
          if (q >= far && hit(at.clone().addScaledVector(d, far), new THREE.Vector3(0, 1, 0), 4) < 4)
            q = far - 0.5;
          if (!best || q > best.q + 0.3) best = { q, d };
          if (q >= far) break;
        }
        const r = Math.max(1.2, Math.min(far, best.q - 0.3)),
          c = at.clone().addScaledVector(best.d, r);
        game.stage.looks = { x: c.x, y: c.y, z: c.z, yaw: Math.atan2(c.x - at.x, c.z - at.z), pitch: -Math.atan2(c.y - at.y, r) - 0.02, roll: 0 }; // prettier-ignore
        game.set({ x: at.x + best.d.x * (r + 7), z: at.z + best.d.z * (r + 7) });
      };
    window.run = run;
    game.weather.next = 1e9;
    st.hp = 1;
    const log = w => TOLD && console.log('step', w, Math.round(performance.now() / 1000));
    const todo = new Set(tasks ? tasks.split(',') : Object.keys(DOES));
    if (where === 'street') {
      const L = C.street;
      const mid = L.along.at(20, 0);
      game.set({ x: C.at.x + mid[0], z: C.at.z + mid[1] });
      log('set');
      settle();
      log('settled');
      while (!C.built) C.tend(0, true);
      log('built');
      game.shell.play();
      game.tend(0, true);
      log('tended');
      run(5);
      log('ran');
      window.next = (tries = 14) => {
        const S = L.street;
        for (; tries > 0; tries--) {
          const l = [];
          for (const id in S.s.way)
            for (const [i, w] of S.s.way[id].entries()) if (todo.has(w[5]?.task) && !w[5].in && w[1] > S.s.u + 0.004 && w[1] < BEFORE && (!NEXT || S.s.way[id][i + 1]?.[5]?.task === NEXT) && !S.off(S.home[S.of(S.s.people[id]).home] ?? S.gone)) l.push({ id: +id, w, n: S.s.way[id][i + 1] }); // prettier-ignore
          l.sort((a, b) => a.w[1] - b.w[1]);
          const o = l[0];
          if (!o) {
            st.T = Math.floor(st.T) + 1 + 0.02;
            settle();
            run(2);
            continue;
          }
          const { w, id } = o,
            greets = o.n?.[5]?.greets;
          todo.delete(w[5].task);
          const u = greets ? o.n[1] + 1.6 / C.secs : w[1] + Math.min(0.002, ((o.n?.[0] ?? 1) - w[1]) / 2);
          // the last ten seconds go by as they do in play, so that whoever comes by has had time to go round them
          const live = greets ? 0 : 10;
          st.T += u - live / C.secs - S.s.u;
          settle();
          const m = L.members.find(m => m.id === id);
          game.set({ x: C.at.x + w[2] + 3, z: C.at.z + w[3] + 3 });
          game.tend(0, true);
          run(6);
          run(live * 12, 1 / 12);
          const o2 = L.walk.find(e => e.m === m)?.o,
            b = o2 && !o2.hid && (C.people.list.find(e => e.p === m.p) ?? o2);
          log(`${w[5].task} ${S.s.people[id]?.name} ${!!o2} ${o2?.hid} ${o2?.go} ${!!b}`);
          if (!b) continue;
          window.again = () => look(b, FAR);
          again();
          run(3);
          return {
            task: w[5].task,
            name: S.s.people[id].name,
            says: L.says(m.p, 0),
            to: L.says(m.p, 1),
            u: +S.s.u.toFixed(3),
          };
        }
        return null;
      };
    } else if (where === 'watch') {
      // guards who have been relieved (js/barracks.js), in front of a watch house
      const at = C.folk.find(m => m.i < 104 && m.job === 'guard').home;
      game.set({ x: C.at.x + at.x, z: C.at.z + at.z });
      settle();
      while (!C.built) C.tend(0, true);
      game.shell.play();
      game.tend(0, true);
      run(5);
      const { Barracks } = await import('/hinterland/js/barracks.js'),
        B = C.hours.sorts.find(q => q instanceof Barracks),
        steps = [0, 1, 2, 3, 4, 5, 6].flatMap(d =>
          [1, 2].flatMap(q => [0.05, 0.08, 0.095, 0.11, 0.125].map(t => [d, q, t])),
        ),
        first = Math.floor(C.now) + 1;
      // only those who have hours off by daylight are asked, a few moments of each: their ways are looked for one by one
      window.next = () => {
        while (steps.length) {
          const [d, q, t] = steps.shift(),
            D = first + d,
            off = C.folk.filter(m => !m.p.dead && B.has(m, D)?.[0].from === -0.06 + q * 0.235);
          st.T += D - 0.06 + q * 0.235 + t - C.now;
          settle();
          run(1); // the city looks at the clock again
          C.hours.left = 1e9;
          log(`${q} ${t}: ${off.length} off`);
          for (const m of off) {
            const o = {};
            if (!C.hours.at(m, C.now, o) || o.hid || o.go || !todo.has(m.does?.to?.task)) continue;
            const { task } = m.does.to;
            game.set({ x: o.x + 3, z: o.z + 3 });
            game.tend(0, true);
            run(70, 1 / 12);
            const b = C.people.list.find(e => e.p === m.p && !e.hid);
            if (!b) continue;
            todo.delete(task);
            steps.unshift([d, q, t]);
            window.again = () => look(b, FAR);
            again();
            run(3);
            return {
              task,
              name: m.p.name,
              yaw: typeof m.home.yaw,
              says: C.hours.says(m, 0),
              u: +(C.now % 1).toFixed(3),
            };
          }
        }
        return null;
      };
    } else {
      const V = game.village,
        lands = [game.woods, game.vale, game.sands].filter(l => l?.villages?.length),
        // the village whose people are known by name from birth, or a town away from there
        town = lands.flatMap(l => l.villages).filter(v => !V.at(v.id) && v.world?.at(v.id).length > 9)[+(new URLSearchParams(location.search).get('n') ?? 0)], // prettier-ignore
        h = () => (where === 'town' ? town : lands.flatMap(l => l.villages).find(v => V.at(v.id)));
      if (where === 'town') {
        log(`town: ${town.id}, ${town.world.at(town.id).length} people`);
        game.set({ x: town.x, z: town.z });
        game.tend(0, true);
        run(10);
      }
      window.next = async (tries = 14) => {
        for (; tries > 0; tries--) {
          settle();
          const v = h(),
            c = v && game.edge.customs.of(v),
            day = game.date(),
            all = c ? [...game.edge.customs.day(c, Math.floor(day))] : [],
            l = all.flatMap(([id, x]) => x.filter(q => todo.has(q[2].task) && (!ACT || `${q[2].act} ${q[2].carry ?? ''}`.startsWith(ACT)) && q[0] > (day % 1) + 0.001).map(q => ({ id, q }))).sort((a, b) => a.q[0] - b.q[0]); // prettier-ignore
          if (!l.length) {
            st.T = Math.floor(st.T) + 1 + 0.09;
            run(3);
            continue;
          }
          const { id, q } = l[0],
            [from, , what] = q;
          todo.delete(what.task);
          // greetings are at the beginning, and the rest is well under way in the middle. The last half minute goes by as it does in play: nobody hurries after the clock then
          const secs = 2100,
            to = what.live ? from + 0.0262 : from + WHEN * (q[1] - from),
            t = what.live?.(Math.floor(day) + to, secs) ?? { x: what.at[0], z: what.at[1] };
          st.T += to - 30 / secs - (day % 1);
          settle();
          game.set({ x: t.x + 3, z: t.z + 3 });
          game.tend(0, true);
          run(30 * 30);
          const o = lands
            .filter(l => l.villages.includes(v))
            .flatMap(l => l.people.list)
            .find(o => o.p?.id === id);
          if (!o) continue;
          window.again = () => look(o, FAR);
          again();
          run(3);
          return {
            task: what.task,
            name: o?.p.name,
            doing: o?.doing,
            act: o?.act,
            says: o?.says,
            off: +Math.hypot(o.x - t.x, o.z - t.z).toFixed(2), // metres from where it is to be done
            u: +(game.date() % 1).toFixed(3),
          };
        }
        return null;
      };
    }
  },
  [where, tasks, !!process.env.TOLD, +FAR, ACT, +WHEN, +BEFORE, NEXT],
);
took('there');
const shot = async name => {
  await p.evaluate(() => {
    game.shell.play();
    for (const e of document.querySelectorAll('body *'))
      if (!e.querySelector('canvas') && e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; // only the picture
    game.draw(true);
  });
  await p.screenshot({ path: path.join(dir, name + '.jpg'), type: 'jpeg', quality: 88 });
};
for (let o; (o = await p.evaluate(() => next()));) {
  console.log(JSON.stringify(o));
  await shot(`${where}-${o.task}`);
  if (MORE) {
    await p.evaluate(() => {
      run(90, 1 / 60);
      again();
    });
    await shot(`${where}-${o.task}-2`);
  }
}
await b.close();
s.close?.();
process.exit();

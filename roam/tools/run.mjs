// Runs and flies over the land for a while without drawing much, and says how long a frame's own work takes and whether anything was wrong:
// node roam/tools/run.mjs [seed] [seconds of running at each place]
import { serve, browser } from '../../base/tools/browser.mjs';
const [, , seed = 5, long = 14] = process.argv,
  s = await serve(new URL('../..', import.meta.url).pathname),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 320, height: 200 } }),
  wrong = [];
p.on('pageerror', e => wrong.push(e.stack ?? e.message));
await p.addInitScript('window.BASE_TEST = true');
await p.goto(`${s.url}roam/index.html?seed=${seed}&km=60`);
await p.waitForFunction('window.game && !document.getElementById("go").disabled', null, { timeout: 90000 });
console.log(
  await p.evaluate(async long => {
    const g = game,
      lines = [];
    g.shell.playing = true;
    g.shell.hands.want = () => ({ x: 0, z: -1, jog: true });
    const go = (name, set) => {
      set();
      const x = g.st.x,
        z = g.st.z,
        ms = { up: [], water: [], town: [], clip: [] };
      let bad = '';
      for (let k = 0; k < long * 30; k++) {
        let t = performance.now();
        const did = n => (ms[n].push(performance.now() - t), (t = performance.now()));
        g.update(1 / 30);
        did('up');
        g.waters.tend();
        did('water');
        g.towns.tend();
        did('town');
        g.stage.clip.update(g.eye.x, g.eye.z, 0, 2.5);
        did('clip');
        if (!g.flight.on && g.st.y < g.sample(g.st.x, g.st.z) - 1.2) bad = ' UNDER THE GROUND';
      }
      const say = a => `${(a.reduce((p, q) => p + q, 0) / a.length).toFixed(1)} (${Math.max(...a).toFixed(0)})`;
      lines.push(`${name}: went ${Math.round(Math.hypot(g.st.x - x, g.st.z - z))} m; ms a frame, and the longest: moving ${say(ms.up)}, water ${say(ms.water)}, houses ${say(ms.town)}, ground ${say(ms.clip)}${bad}`);
    };
    for (const k of [0, 3, 4, 5, 6]) go(g.goTo[k][0], () => g.visit(g.goTo[k][1]()));
    go('Flying at 300 m', () => g.soar(0, 0, 300));
    go('Flying at 3 km', () => g.soar(0, 0, 3000));
    return lines.join('\n');
  }, +long),
);
console.log(wrong.length ? wrong.slice(0, 5).join('\n') : 'nothing went wrong');
await b.close();
s.close();

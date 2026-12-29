// Flocks, shoals, bees and butterflies as somebody finds them, with pictures. node hinterland/tools/flocks.mjs folder [names]
// Each view goes to where one of them really is, waits, says what it found and takes a picture. SIZE=390x844 for a phone, WAIT= seconds more.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
import { VIEWS } from './flocks-views.mjs';
const [out = '/tmp/flocks', ...only] = process.argv.slice(2),
  [width, height] = (process.env.SIZE ?? '960x540').split('x').map(Number),
  names = Object.keys(VIEWS).filter(n => !only.length || only.some(o => n.includes(o))),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
fs.mkdirSync(out, { recursive: true });
const open = async () => {
  const p = await (await b.newContext({ viewport: { width, height } })).newPage();
  p.on('pageerror', e => {
    console.log('FAULT', e.stack);
    process.exitCode = 1;
  });
  p.on('console', m => /error/i.test(m.type()) && !/ERR_/.test(m.text()) && console.log(m.text().slice(0, 900)));
  await p.addInitScript(() => {
    window.BASE_TEST = true;
    window.BASE_DETAIL = 64;
    window.run = (secs, step = 1 / 30) => {
      for (let i = 0; i < secs / step; i++) game.update(step);
    };
    window.stand = (x, z, yaw = 0, pitch = -0.3) => {
      game.visit({ x, z, yaw, pitch });
      run(0.1);
      game.tend(0.5, true);
      run(0.4);
    };
    // yaw from one place to another
    window.look = (a, b) => Math.atan2(a.x - b.x, a.z - b.z);
    window.at = (day, hour) => {
      game.set({ T: day + hour });
      run(0.1);
    };
  });
  await p.goto(s.url + 'hinterland/index.html', { timeout: 200000 });
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
  await p.evaluate(() => {
    game.shell.play();
    game.weather.next = 1e9;
    game.quality.auto = false;
    game.st.first = true;
  });
  return p;
};
const jobs = [...names];
await Promise.all(
  Array.from({ length: Math.min(3, jobs.length) }, async () => {
    const p = await open();
    for (let n; (n = jobs.shift());) {
      try {
        const said = await p.evaluate(VIEWS[n]);
        await p.evaluate(() => {
          game.update(0.001);
          game.draw(true);
          game.draw(true);
        });
        await p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 90 });
        console.log(n, JSON.stringify(said));
      } catch (e) {
        console.log('FAULT', n, e.message.slice(0, 600));
        process.exitCode = 1;
      }
    }
  }),
);
await b.close();
s.close();

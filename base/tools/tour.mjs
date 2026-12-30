// Plays a game's automatic test here before it is given to anyone: node base/tools/tour.mjs game [from to] [picture.jpg] [results.json]
// Two results.json against each other: node base/tools/tour.mjs against old.json new.json
// There is no graphics card in the cloud, so the times mean little; what it finds wrong does count.
import fs from 'fs';
import { serve, browser } from './browser.mjs';
import { root } from './games.mjs';
import { said, against } from '../findings.js';
const [, , game, from = 0, to = 999, picture, out] = process.argv;
if (game === 'against') {
  const [old, now] = [from, to].map(f => JSON.parse(fs.readFileSync(f)));
  for (const q of against(old, now))
    console.log(`${q.name.padEnd(38)} a frame ${q.cost.join(' -> ')} ms (${q.time > 0 ? '+' : ''}${q.time}%), ${q.tri.join(' -> ')} thousand triangles (${q.shapes > 0 ? '+' : ''}${q.shapes}%)`); // prettier-ignore
  process.exit();
}
const s = await serve(root),
  b = await browser(),
  c = await b.newContext({ viewport: { width: 110, height: 220 }, hasTouch: true, isMobile: true }),
  p = await c.newPage();
await c.route(
  u => u.hostname !== 'localhost' && /^http/.test(u.protocol),
  r => r.abort(),
);
p.on('pageerror', e => console.log('PAGE', e.stack.slice(0, 400)));
await p.addInitScript(
  asked => {
    window.BASE_DETAIL = 128;
    window.kept = {};
    window.claude = {
      use: async n =>
        n === 'db'
          ? {
              doc: q => ({
                set: async v => {
                  kept[q] = v;
                },
                get: async () => ({ exists: !!asked && q === 'tests/next', data: () => (q === 'tests/next' ? asked : undefined) }), // prettier-ignore
              }),
            }
          : n === 'assets'
            ? {
                upload: x =>
                  new Promise(f => {
                    const r = new FileReader();
                    r.onload = () => {
                      window.sheet = r.result;
                      f({ id: 'here' });
                    };
                    r.readAsDataURL(x);
                  }),
              }
            : null,
    };
  },
  process.env.ASKED ? JSON.parse(fs.readFileSync(process.env.ASKED)) : null,
);
await p.goto(`${s.url}${game}/`);
await p.waitForFunction(
  () => window.game?.tester && document.getElementById('test0')?.disabled === false,
  null,
  { timeout: 120000 },
);
// Where the player is just as the test begins, and just after it has put them back.
await p.evaluate(
  ([a, b]) => {
    const t = game.tester,
      { stops, keep } = t,
      at = () => JSON.stringify(game.st);
    t.stops = () => stops().slice(a, b);
    t.keep = () => {
      window.was = at();
      const back = keep();
      return async () => {
        await back();
        window.now = at();
      };
    };
  },
  [+from, +to],
);
await p.tap('#test0');
await p
  .getByRole('button', {
    name: process.env.HERE ? 'Just here' : process.env.ASKED ? 'Start the test' : 'Every place',
    exact: true,
  })
  .click(); // HERE=1: only where one stands; ASKED=file.json: what base/asked.js would find in the page's database
let told = '';
const teller = setInterval(async () => {
  const now = await p.evaluate(() => document.querySelector('#tour p')?.textContent ?? '').catch(() => '');
  if (now && now !== told) console.log((told = now));
}, 3000);
await p.waitForFunction(() => document.querySelector('#bench.done'), null, { timeout: 0, polling: 1000 });
clearInterval(teller);
const r = await p.evaluate(() => ({ r: JSON.parse(JSON.stringify(game.tester.last)), sheet: window.sheet }));
let bad = r.r.faults.filter(f => !/heat/.test(f)).length;
for (const q of r.r.rows) {
  bad += q.faults.length;
  console.log(
    `${q.faults.length ? 'FAULT' : 'fine '} ${q.name.padEnd(38)} there in ${q.arrive} ms, ${q.fps} fps, sums ${q.work} ms ${q.faults.join('; ')}`,
  );
}
for (const f of r.r.faults) console.log('  ', f);
console.log('\nWhat to repair first');
for (const f of r.r.first ?? []) console.log(`${String(f.harm).padStart(7)}  ${said(f)}`);
if (out) fs.writeFileSync(out, JSON.stringify(r.r));
const [was, now] = await p.evaluate(() => [window.was, window.now]);
if (was !== now) {
  bad++;
  console.log(`FAULT the player was not put back as they were: ${was} is now ${now}`);
}
if (picture && r.sheet) fs.writeFileSync(picture, Buffer.from(r.sheet.split(',')[1], 'base64'));
await b.close();
s.close();
process.exit(bad ? 1 : 0);

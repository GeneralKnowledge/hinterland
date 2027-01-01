// Plays films in the game as somebody would, from the title: node hinterland/tools/films.mjs [lads ...] [size=390x844] [stop=12] [out=folder] [from=menu]
// Says how far each shot came behind its sound and how many pictures it got, and whether the game is afterwards as it was. stop: press Stop after so many
// seconds of film. from=menu: out of a game that is under way, from its pause menu. There is no graphics card in the cloud, so pictures are few here: that is what shows whether the film keeps time all the same.
import fs from 'fs';
import path from 'path';
import { serve, browser } from '../../base/tools/browser.mjs';
const args = process.argv.slice(2),
  o = Object.fromEntries(args.filter(a => a.includes('=')).map(a => a.split('='))),
  [width, height] = (o.size ?? '300x140').split('x').map(Number),
  wrong = [],
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width, height }, hasTouch: true });
p.on('pageerror', e => wrong.push(e.stack));
p.on('console', m => m.type() === 'error' && !/Failed to load|ERR_/.test(m.text()) && wrong.push(m.text()));
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 240000,
});
const all = await p.evaluate(async () =>
    (await import('/hinterland/js/films.js')).FILMS.map(f => [f.id, f.title]),
  ),
  only = args.filter(a => !a.includes('=')),
  // Presses Play and gives the game as it would be saved at that moment. The same again as soon as the film is over: the world does not wait for long.
  press = title =>
    p.evaluate(title => {
      const button = [...document.querySelectorAll('.leaf button')].find(b => b.textContent === title),
        was = JSON.stringify(game.shell.state());
      window.after = null;
      button.click();
      const look = setInterval(() => {
        if (game.cinema.on) return;
        clearInterval(look);
        window.after = JSON.stringify(game.shell.state());
      }, 5);
      return was;
    }, title);
if (o.out) fs.mkdirSync(o.out, { recursive: true });
const from = o.from ?? 'title';
if (from === 'menu') {
  await p.click('#go');
  await p.click('.leaf button:text-is("Begin")'); // whose life it is
  await p.waitForTimeout(4000);
  await p.evaluate(() => game.shell.pause());
}
for (const [id, title] of all.filter(([id]) => !only.length || only.includes(id))) {
  const t0 = Date.now();
  await p.click(`#${from} button:text-is("Watch")`);
  const before = await press(title);
  let at = -1,
    begun = 0,
    shown = '';
  while (!(await p.evaluate(() => window.after))) {
    const q = await p.evaluate(() => ({
      t: game.cinema.clock?.t ?? -1,
      shot: game.cinema.log?.at(-1)?.shot,
      real: performance.now() / 1000,
    }));
    if (q.t > 0 && !begun) {
      begun = q.real - q.t;
      console.log(`${title}: begins after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
    if (q.t > 0) at = Math.max(at, q.t);
    if (o.out && q.t > 0 && q.shot !== shown) {
      shown = q.shot;
      await p.waitForTimeout(700);
      await p.screenshot({ path: path.join(o.out, `${id}-${shown}.jpg`), type: 'jpeg' });
    }
    if (o.stop && q.t > +o.stop)
      // a tap, and then whatever lies under a finger where Stop is; both at once, because here a picture can take longer than Stop stays
      await p.evaluate(() => {
        const el = document.getElementById('cinema'),
          at = el?.querySelector('button').getBoundingClientRect();
        if (!at) return;
        el.dispatchEvent(new PointerEvent('pointerdown'));
        document.elementFromPoint(at.x + at.width / 2, at.y + at.height / 2).click();
      });
    await p.waitForTimeout(250);
  }
  await p.click('.leaf:not([hidden]) button:text-is("Close")'); // it ends at the list it was chosen from
  const r = await p.evaluate(
      from => ({
        log: game.cinema.log,
        trouble: game.cinema.trouble?.stack,
        back: !document.getElementById(from).hidden,
        left:
          !!document.getElementById('cinema') ||
          !!game.stage.hold ||
          !!game.stage.target ||
          !!game.stage.fixed ||
          game.shell.busy,
      }),
      from,
    ),
    after = await p.evaluate(() => window.after);
  for (const q of r.log ?? [])
    console.log(
      `  ${q.shot.padEnd(10)} ${(q.late * 1000).toFixed(0).padStart(5)} ms late, ${q.pictures} pictures at ${q.px.toFixed(2)}`,
    );
  console.log(`  stopped at ${at.toFixed(1)} s`);
  if (r.trouble) wrong.push(r.trouble);
  if (!r.back) wrong.push(`${title}: not back at the ${from}`);
  if (r.left) wrong.push(`${title}: something of it is still there`);
  if (before !== after) {
    const [x, y] = [JSON.parse(before), JSON.parse(after)];
    const dif = (a, b, at) =>
      a && b && typeof a === 'object' && typeof b === 'object'
        ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(
            k => (at.endsWith('.quarter') && a[k] === undefined ? [] : dif(a[k], b[k], at + '.' + k)), // Hartholm has been built since, out of this world's own seed
          )
        : JSON.stringify(a) === JSON.stringify(b) || Math.abs(a - b) < 0.002 // the world goes on by itself behind the title
          ? []
          : [`${at}: ${JSON.stringify(a)?.slice(0, 60)} -> ${JSON.stringify(b)?.slice(0, 60)}`];
    const all = dif(x, y, '');
    if (all.length) wrong.push(`${title}: the game is not as it was: ${all.slice(0, 12).join('; ')}`);
  }
}
await b.close();
s.close();
console.log(wrong.length ? wrong.join('\n') : 'Every film plays, and the game is as it was.');
process.exit(wrong.length ? 1 : 0);

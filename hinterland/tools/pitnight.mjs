// The first day and night behind a fighting pit, lived the way a patient somebody would, with the clock beside it: what is said and asked, and when, and whether anything is missing.
//   node hinterland/tools/pitnight.mjs [seed] [answers]     answers: for each kind of caller which one of the answers is taken, as place=2,falls=0 (2 is the third)
// DAYS=n: so many days, one after the other.
// WHO=phone: on an upright telephone. LOOK=folder keeps pictures. WINS=1: the other one tonight can hardly stand, so that whoever plays wins, WINS=0 so bad that they lose.
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve, browser } from '../../base/tools/browser.mjs';
const { devices } = createRequire(import.meta.url)('playwright'),
  [seed = 4711, ways = ''] = process.argv.slice(2),
  { LOOK, WHO, WINS, DAYS = 1 } = process.env,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const ctx = WHO === 'phone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 800 } },
  p = await (await b.newContext(ctx)).newPage();
p.on('pageerror', e => ((process.exitCode = 1), console.log('FAULT', e.stack)));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
const look = async name => {
  if (!LOOK) return;
  await p.evaluate(() => (game.update(0.001), game.draw(true)));
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
await p.evaluate(
  async ({ seed, ways, wins }) => {
    await game.life.pit({ seed: +seed });
    const answers = Object.fromEntries(ways.split(',').map(s => s.split('='))),
      pit = (window.pit = game.life.now.city.pit),
      { shell, st } = game,
      log = (window.log = []),
      text = () => [...document.querySelectorAll('.leaf')].filter(e => !e.hidden).flatMap(e => [...e.querySelectorAll('h2,p,button:not(.shut)')].map(e => e.textContent)); // prettier-ignore
    let t = 0,
      kept = '';
    const say = (k, s) => log.push([t, pit.hour.toFixed(3), k, s]);
    say('opens', text().join(' / '));
    const hint = shell.hint.bind(shell);
    shell.hint = (s, n) => (s && say('hint', s), hint(s, n));
    shell.play();
    game.weather.next = 1e9;
    const you = pit.rules.back.you;
    if (wins) you.skill = +wins ? 0.95 : 0.02;
    // in the ring: go by what is open, as somebody would who has understood it
    let c = 0;
    const walks = pit.walks.bind(pit);
    pit.walks = dt => {
      if (!walks(dt, { x: 0, z: 0 })) return false;
      const { does, man: M } = pit.you,
        { bout } = pit.bouts,
        O = bout.men.find(m => m !== M && !m.down) ?? M,
        D = M.D ?? 2,
        L = pit.mat?.L;
      does.on = Math.max(-1, Math.min(1, (D - 0.95) * 3));
      does.by = 0;
      if (+wins && !L) Object.assign(O, { worn: Math.max(O.worn, 0.85), wind: Math.min(O.wind, 0.2) });
      const step = L?.step_?.id,
        comes = !!O.punch && O.punch.t < 0.5;
      pit.guard(step === 'cover' || (comes && step !== 'hit' && step !== 'aside'));
      if (step === 'aside' && comes) ((does.by = 1), (does.dodge = true));
      if (--c < 0 && D < 1.1 && !/cover|aside|breath/.test(step) && (step === 'hit' || !comes) && M.wind > 0.3) ((c = 22), pit.guard(false), pit.strike()); // prettier-ignore
      return true;
    };
    let trained = 0,
      gate = 0,
      straw = 0,
      today = 0;
    const act = like => {
      const h = pit.within(st).find(h => like.test(h.label));
      if (h) (say('does', h.label), h.act());
      return !!h;
    };
    const at = (x, z) => {
      const { at } = game.vale.rooms.now;
      Object.assign(st, { x: at.x + x, z: at.z + z, y: at.y });
    };
    // goes on for so long, and stops where there is something to look at
    window.goes = async secs => {
      const end = t + secs;
      let was = pit.boxing;
      while (t < end) {
        if (shell.sheet) {
          const l = text(),
            s = l.join(' / ');
          if (s !== kept) {
            kept = s;
            say('page', s);
            t += 0.25 * s.split(' ').length; // it is read
            return 'page';
          }
          const c = pit.behind.callers.now?.c,
            b = [...document.querySelectorAll('.leaf:not([hidden]) button:not(.shut)')].filter(e => e.getClientRects().length); // prettier-ignore
          const k = /^How was it/.test(s) ? b.length - 1 : Math.min(b.length - 1, +(answers[l.length > 2 && c ? c.kind : /In the night/.test(s) ? 'night' : ''] ?? 0)); // prettier-ignore
          say('answers', b[k].textContent);
          b[k].click();
          await new Promise(r => setTimeout(r, 420));
          if (/the first morning|^Morning/.test(s)) return 'over';
          continue;
        }
        game.update(1 / 30);
        t += 1 / 30;
        if (was !== pit.boxing) {
          was = pit.boxing;
          say(was ? 'boxes' : 'has boxed', was ? '' : JSON.stringify(pit.rules.s.calls.last ?? null));
          return was ? 'boxes' : 'boxed';
        }
        if (pit.boxing || t % 1 > 1 / 30) continue;
        if (act(/^Listen/)) continue;
        if (pit.behind.callers.now) continue;
        const { spots } = pit.now.V.yard,
          h = pit.hour,
          { had } = pit.rules.calls.s,
          last = pit.rules.calls.s.last?.day === Math.floor(game.date()) ? pit.rules.calls.s.last : null;
        if (today !== Math.floor(game.date()))
          ((today = Math.floor(game.date())), (trained = gate = straw = 0));
        if (h > 0.24 && h < 0.45 && trained < 2 && had.shows && (trained++, at(spots.sack.x, spots.sack.z - 0.2), !act(/sack/))) say('FAULT', 'no sack'); // prettier-ignore
        if (h > 0.5 && !last) {
          const [x, y, z] = pit.now.V.spots.gate[1];
          at(x, z);
          act(/^Climb|ready$/);
        }
        if (last && ++gate === 1) at(spots.sand[0] + 1, spots.sand[2] + 2.2);
        if (last && last.said && !pit.rules.calls.s.deal && ++straw > 20) {
          const { bed } = pit.behind.cell('you');
          at(bed.x, bed.z - 0.6);
          if (act(/straw/)) {
            await new Promise(r => setTimeout(r, 50));
            [...document.querySelectorAll('.leaf:not([hidden]) button')].find(e => /Sleep until/.test(e.textContent))?.click(); // prettier-ignore
            await new Promise(r => setTimeout(r, 500));
          }
        }
      }
      return '';
    };
  },
  { seed, ways, wins: WINS },
);
let n = 0,
  done = 0;
for (let k = 0; k < 400 * +DAYS; k++) {
  const is = await p.evaluate(() => goes(12));
  const l = await p.evaluate(() => log.splice(0));
  for (const [t, h, k, s] of l) console.log(`${String(Math.floor(t / 60)).padStart(3)}:${String(Math.floor(t % 60)).padStart(2, '0')}  ${h}  ${k.padEnd(9)} ${s}`); // prettier-ignore
  if (is || k % 8 === 7) await look(`${String(n++).padStart(2, '0')}-${is || 'goes'}`);
  if (is === 'over' && ++done >= +DAYS) break;
}
console.log(
  done >= +DAYS
    ? `fine  ${done} times a day, a night, and a morning`
    : ((process.exitCode = 1), 'FAULT it has not come to a morning'),
);
await b.close();
s.close?.();
process.exit();

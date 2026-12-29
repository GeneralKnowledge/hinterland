// The game on a television, with two real browsers and one real server: node hinterland/tools/tv.mjs [folder for pictures]. A telephone types the numbers the other
// shows, the picture and the sound arrive there, words and the pause too; it is brought back; found again without numbers; found again after the
// television was loaded anew; wrong numbers lead nowhere. Needs npm install in hinterland/server. Exits with 1 if any of it fails.
import fs from 'fs';
import { start } from '../server/server.mjs';
import { browser } from '../../base/tools/browser.mjs';
const [, , pics] = process.argv,
  bad = [],
  ok = (what, yes, more = '') => {
    console.log(`${yes ? 'fine ' : 'FAULT'} ${what}${more !== '' ? `: ${more}` : ''}`);
    if (!yes) bad.push(what);
    return yes;
  },
  rest = ms => new Promise(r => setTimeout(r, ms)),
  until = async (what, f, ms = 40000) => {
    const t = Date.now();
    let v;
    while (Date.now() - t < ms) {
      v = await f();
      if (v)
        return (
          ok(
            what,
            true,
            `${v === true ? '' : JSON.stringify(v) + ', '}${((Date.now() - t) / 1000).toFixed(1)} s`,
          ),
          v
        );
      await rest(150);
    }
    ok(what, false, 'waited ' + ms / 1000 + ' s');
  };
if (pics) fs.mkdirSync(pics, { recursive: true });
const s = await start({ port: 0, admin: 'the-one-who-looks-after-it', friend: 'only-a-friend-of-theirs' }),
  url = `http://127.0.0.1:${s.port}/`,
  b = await browser(),
  errors = [];
const page = async (at, o) => {
  const c = await b.newContext(o),
    p = await c.newPage();
  p.setDefaultTimeout(120000);
  p.on('pageerror', e => errors.push(e.stack));
  await c.route(
    u => u.hostname !== '127.0.0.1',
    r => r.abort(),
  );
  await p.addInitScript(() => (window.BASE_DETAIL = 64));
  await p.goto(url + at);
  return p;
};
const shot = async (p, n) => pics && (await p.screenshot({ path: `${pics}/${n}.png` }));
try {
  const tv = await page('tv', { viewport: { width: 1280, height: 720 } }),
    code = () =>
      tv.evaluate(
        () =>
          /^\d{3} \d{3}$/.test(document.getElementById('code').textContent) &&
          document.getElementById('code').textContent.replace(' ', ''),
      ),
    first = await until('the television shows its numbers', code);
  await shot(tv, 'tv-numbers');
  const g = await page('', {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  });
  await g.waitForFunction(() => window.game && document.getElementById('go')?.disabled === false);
  await g.evaluate(() => {
    game.quality.auto = false;
    game.quality.use('low');
  });
  const state = () => g.evaluate(() => game.screen.state),
    door = '#title button:text-is("Show on a TV")',
    type = async n => {
      for (const d of n) await g.click(`.leaf:not([hidden]) .digits button:text-is("${d}")`);
    };
  await g.click(door);
  await shot(g, 'phone-numbers');
  await type(first === '000000' ? '000001' : '000000');
  await until('wrong numbers lead nowhere', () =>
    g.evaluate(() => game.screen.state === 'off' && /No TV is showing/.test(game.screen.leaf.el.textContent)),
  );
  await type(await code());
  await until('the right ones lead to it', async () => (await state()) === 'on');
  // what arrives: a picture that is not black, of the right shape
  const seen = () =>
    tv.evaluate(() => {
      const v = document.getElementById('v');
      if (!v.videoWidth || !document.getElementById('wait').hidden) return null;
      const c = Object.assign(document.createElement('canvas'), { width: 32, height: 18 }),
        x = c.getContext('2d');
      x.drawImage(v, 0, 0, 32, 18);
      const d = x.getImageData(0, 0, 32, 18).data;
      let n = 0,
        lo = 255,
        hi = 0;
      for (let i = 0; i < d.length; i += 4) {
        n += d[i];
        lo = Math.min(lo, d[i]);
        hi = Math.max(hi, d[i]);
      }
      return n / (d.length / 4) > 8 && hi - lo > 20 ? [v.videoWidth, v.videoHeight] : null;
    });
  const wide = await until('the picture is there', seen);
  ok('it is as wide as a television', wide && Math.abs(wide[0] / wide[1] - 16 / 9) < 0.02);
  await shot(g, 'phone-on');
  await g.click('button:text-is("Back to the title")');
  await g.click('#go');
  await until('the game goes on', () => g.evaluate(() => game.shell.playing));
  await until('the television knows', () =>
    tv.evaluate(() => getComputedStyle(document.getElementById('still')).opacity === '0'),
  );
  const stats = p =>
    p.evaluate(async () => {
      const o = { frames: 0, energy: 0, codec: '' },
        r = await tv.pc.getStats();
      r.forEach(x => {
        if (x.type === 'inbound-rtp' && x.kind === 'video')
          Object.assign(o, {
            frames: x.framesDecoded,
            delay: Math.round((1000 * x.jitterBufferDelay) / x.jitterBufferEmittedCount),
            decode: Math.round((1000 * x.totalDecodeTime) / x.framesDecoded),
            codec: r.get(x.codecId)?.mimeType,
          });
        if (x.type === 'inbound-rtp' && x.kind === 'audio') o.energy = x.totalAudioEnergy;
      });
      return o;
    });
  // drawn small from here on: there is no graphics card, and this is about pictures arriving at all
  if (!pics) await g.evaluate(() => Object.assign(game.screen.shape, { w: 320, h: 180 }));
  const n0 = (await stats(tv)).frames;
  await until('new pictures keep coming', async () => (await stats(tv)).frames > n0 + 10);
  await until('sound is heard there', async () => (await stats(tv)).energy > 0 && (await stats(tv)).energy);
  ok('and not here', await g.evaluate(() => !!game.sound.far && !!game.sound.tape));
  console.log('      ' + JSON.stringify(await stats(tv)));
  await g.evaluate(() => game.shell.hint('A word for the sofa.', 20));
  await until('words are written there', () =>
    tv.evaluate(() => document.getElementById('hint').textContent === 'A word for the sofa.'),
  );
  await shot(tv, 'tv-playing');
  await shot(g, 'phone-playing');
  await g.evaluate(() => game.shell.pause());
  await until('a pause shows', () =>
    tv.evaluate(() => +getComputedStyle(document.getElementById('still')).opacity > 0.9),
  );
  await g.evaluate(() => game.shell.offer('take', 'Take the wood'));
  await until('and what can be done here', () =>
    tv.evaluate(() => document.getElementById('offers').textContent.includes('Take the wood')),
  );
  // the television is loaded anew: found again by itself
  await tv.reload();
  await until('the game notices that the television went', async () => (await state()) !== 'on');
  await shot(tv, 'tv-again');
  await until('both are ready again', async () => (await state()) === 'off' && (await code()));
  ok(
    'the picture is as before',
    await g.evaluate(() => !game.stage.fixed && !document.body.classList.contains('away') && !game.sound.far),
  );
  await g.click('#menu button:text-is("Show on a TV")');
  await until('one press is enough the next time', async () => (await state()) === 'on');
  await until('the picture is there, while paused', seen);
  await g.click('button:text-is("Bring it back here")');
  await until('brought back, the television waits with new numbers', async () => {
    const c = await code();
    return c && c !== first && c;
  });
  // a line that breaks without a word
  await g.click('.leaf:not([hidden]) .shut');
  await g.click('#menu button:text-is("Show on a TV")');
  await until('once more', async () => (await state()) === 'on');
  await until('with its picture', seen);
  await tv.evaluate(() => {
    const p = tv.pc;
    p.close();
    p.oniceconnectionstatechange = null;
    location.reload();
  });
  await until('a line that breaks is taken up again, or given back', async () => (await state()) !== 'on');
  await until('there again', async () => (await state()) === 'off' || (await seen()));
  ok('no errors on either page', !errors.length, errors[0] ?? '');
} catch (e) {
  ok('ran to the end', false, e.message.split('\n')[0]);
  console.log(errors[0] ?? '');
} finally {
  await b.close();
  s.close();
}
console.log(bad.length ? `${bad.length} of it failed` : 'All of it works');
process.exit(bad.length ? 1 : 0);

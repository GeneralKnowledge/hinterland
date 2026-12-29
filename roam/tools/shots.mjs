// Pictures of the walk, wide and as on a phone, and what went wrong while they were taken: node roam/tools/shots.mjs [folder] [wide|phone] [seed] [km]
import { serve, browser } from '../../base/tools/browser.mjs';
const [, , out = '/tmp/roam', which = 'wide', seed = 5, km = 60] = process.argv,
  s = await serve(new URL('../..', import.meta.url).pathname),
  b = await browser(),
  p = await b.newPage(which === 'phone' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: 1100, height: 620 } }),
  wrong = [];
(await import('fs')).mkdirSync(out, { recursive: true });
p.on('pageerror', e => wrong.push(e.stack ?? e.message));
p.on('console', m => /error|warn/.test(m.type()) && !/fonts|ReadPixels|GPU stall/.test(m.text()) && wrong.push(m.text().slice(0, 1500)));
await p.addInitScript('window.BASE_TEST = true');
const t = Date.now();
await p.goto(`${s.url}roam/index.html?seed=${seed}&km=${km}`);
try {
  await p.waitForFunction('window.game && !document.getElementById("go").disabled', null, { timeout: 110000 });
  console.log(which, 'ready after', Date.now() - t, 'ms, of which growing', await p.evaluate('Math.round(game.grew)'));
  await p.evaluate('document.getElementById("title").hidden = true; document.getElementById("growing")?.remove()');
  const list = await p.evaluate('game.goTo.map(o => o[0])'),
    take = async (name, f) => {
      const ms = await p.evaluate(`(async () => { const t = performance.now(); ${f}; for (let i = 0; i < 4; i++) { game.update(0.05); game.draw(true); } return performance.now() - t; })()`);
      await p.screenshot({ path: `${out}/${which}-${name}.jpg`, type: 'jpeg', quality: 82 });
      console.log(name, Math.round(ms), 'ms', await p.evaluate('[game.st.x|0, game.st.y|0, game.st.z|0, game.stage.renderer.info.render.triangles].join(" ")'));
    };
  for (let k = +(process.argv[6] ?? 0); k < list.length; k++) if (which === 'wide' || k < 2) await take(`${k}`, `game.visit(game.goTo[${k}][1]())`);
  console.log(list.join(' | '));
  await take('air', 'game.st.T = 0.14; game.soar(game.goTo[1][1]().x, game.goTo[1][1]().z, 900)');
  await take('high', 'game.soar(0, 0, 6000)');
} catch (e) {
  console.log(e.message);
}
console.log(wrong.length ? wrong.slice(0, 6).join('\n') : 'nothing went wrong');
await b.close();
s.close();

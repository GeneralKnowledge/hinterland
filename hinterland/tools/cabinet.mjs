// Catching small creatures and keeping them at home, tried in the running game, with pictures: node hinterland/tools/cabinet.mjs out-folder [home] [catch] [net]
// home: a cabin is set down near Birchholt with a full case, a box and ants in it. catch: one of everything is put before the traveller, and caught or not, with the net and by hand, creeping and not. net: the swing, in pictures.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright'),
  root = path.resolve(import.meta.dirname, '../..'),
  [, , dir = '/tmp/cabinet', ...only] = process.argv,
  does = k => !only.length || only.includes(k),
  types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' },
  srv = http
    .createServer((q, r) => {
      const f = path.join(root, decodeURI(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
      fs.readFile(f, (e, d) => {
        r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] ?? 'text/plain' });
        r.end(d);
      });
    })
    .listen(0),
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), // prettier-ignore
  p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.on('pageerror', e => console.log('PAGE', e.stack));
p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.log(m.text().slice(0, 400)));
await p.addInitScript(() => (window.BASE_TEST = true));
await p.goto(`http://localhost:${srv.address().port}/hinterland/index.html`, { timeout: 200000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
const t0 = Date.now(),
  said = (...l) => console.log(`${Math.round((Date.now() - t0) / 1000)}s`, ...l);
fs.mkdirSync(dir, { recursive: true });
const shot = async name => {
  said(name);
  const url = await p.evaluate(() => {
    game.shell.playing = false;
    game.draw(true);
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
  });
  fs.writeFileSync(path.join(dir, `${name}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
};
await p.evaluate(async () => {
  const g = game,
    { shire } = await import('/weald/js/shire.js'),
    town = shire(-1, 1).places.find(o => o.id === '-1,1:2');
  document.getElementById('title').hidden = true;
  g.st.T = Math.floor(g.st.T) + 0.3;
  // open, level ground
  for (let i = 0; i < 900 && !window.AT; i++) {
    const a = i * 2.4,
      r = 90 + i * 0.4,
      x = town.x + Math.cos(a) * r,
      z = town.z + Math.sin(a) * r,
      l = [0, 1, 2, 3].map(k => g.sample(x + 4 * Math.cos(k * 1.57), z + 4 * Math.sin(k * 1.57)));
    if (Math.max(...l) - Math.min(...l) < 0.5 && !g.grove.around(x, z, 7).length) window.AT = { x, z };
  }
});
if (does('home')) {
  const r = await p.evaluate(async () => {
    const g = game,
      at = window.AT,
      { NAMES, CREATURES, caught, colony } = await import('/base/cabinet.js'),
      keeps = NAMES.filter(k => CREATURES[k].into === 'case' && k !== 'speckled').slice(0, 12).map((k, i) => caught(k, { size: 0.9 + 0.02 * i, her: i % 3 === 1, odd: k === 'orangetip', day: 1 })), // prettier-ignore
      has = [
        { kind: 'case', k: 0.3, x: -1.1, z: 1.55, yaw: 0, keeps },
        { kind: 'box', k: 0.6, x: 0.2, z: 1.6, yaw: 0, fed: g.date(), keeps: ['frog', 'lizard', 'newt'].map(k => caught(k, { day: 1 })) }, // prettier-ignore
        {
          kind: 'ants',
          k: 0.45,
          x: 1.35,
          z: 1.7,
          yaw: 0,
          colony: { ...colony(g.date()), folk: 700, dug: 0.9 },
        },
      ];
    window.O = g.ledger.make({ kind: 'cabin', x: at.x, z: at.z, yaw: 0.6, y: g.sample(at.x, at.z), by: 'you', done: 1, day: Math.floor(g.date()), has }); // prettier-ignore
    g.ledger.touch();
    g.visit({ x: at.x, z: at.z });
    g.shell.playing = true;
    for (let i = 0; i < 30; i++) g.update(0.1);
    return { here: g.ownroom.here?.id, pins: g.butterflies.pins.length, puts: g.cabinet.puts?.length, swarm: g.cabinet.swarm?.length, word: g.cabinet.word(has[0]) }; // prettier-ignore
  });
  said('home', r);
  for (const [name, x, z, pitch] of [
    ['case', -1.1, 0.75, -0.75],
    ['box', 0.2, 0.55, -0.7],
    ['ants', 1.35, 0.85, -0.42],
    ['room', 0.3, -1.3, -0.3],
  ]) {
    // prettier-ignore
    const labels = await p.evaluate(
      ([x, z, pitch]) => {
        const g = game,
          o = window.O,
          c = Math.cos(o.yaw),
          s = Math.sin(o.yaw),
          stand = () => Object.assign(g.st, { x: o.x + x * c + z * s, z: o.z - x * s + z * c, yaw: o.yaw + Math.PI, pitch, first: true }); // prettier-ignore
        g.shell.playing = true;
        stand();
        for (let i = 0; i < 20; i++) (g.update(0.05), stand());
        return g.ownroom.hands(g.st).map(h => h.label);
      },
      [x, z, pitch],
    );
    said(name, labels);
    await shot(name);
  }
}
if (does('catch')) {
  const l = await p.evaluate(async () => {
    const g = game,
      { st } = g,
      at = window.AT,
      r = [];
    g.visit({ x: at.x + 25, z: at.z });
    st.first = false;
    st.kit.net = 1;
    g.shell.playing = true;
    for (let i = 0; i < 20; i++) g.update(0.1);
    const C = g.cabinet,
      tries = (what, make, creeping, net) => {
        st.kit.net = +net;
        st.caught.length = 0;
        st.hp = 1;
        g.thieving.creeping = creeping;
        make();
        let label = null;
        for (let i = 0; i < 20 && !label; i++) {
          g.update(0.06);
          label = C.hands(st).find(h => /Catch/.test(h.label)) ?? null;
        }
        label?.act();
        for (let i = 0; i < 16 && (C.swing || i < 2); i++) g.update(0.06);
        r.push([what, creeping ? 'creeping' : 'upright', net ? 'net' : 'hand', label?.label ?? 'nothing offered', st.caught.map(c => `${c.k} ${c.mm} ${c.at}`).join(), +st.hp.toFixed(2)].join(' | ')); // prettier-ignore
      },
      fly = d => () => {
        g.butterflies.list.length = 0;
        Object.assign(g.butterflies.add('peacock', st.x - d, st.z), { does: 'rests', for: 60, sits: 2, y: st.y + 0.5 }); // prettier-ignore
      };
    for (const [c, n] of [[true, true], [false, true], [true, false], [false, false]]) for (const d of [1.4, 1.9]) tries(`butterfly at ${d}`, fly(d), c, n); // prettier-ignore
    return r;
  });
  said(l.join('\n'));
}
if (does('net')) {
  await p.evaluate(() => {
    game.visit({ x: window.AT.x + 25, z: window.AT.z });
    game.st.first = false;
    game.shell.playing = true;
    for (let i = 0; i < 10; i++) game.update(0.1);
  });
  await p.evaluate(() => {
    const g = game,
      { st } = g;
    st.kit.net = 1;
    g.thieving.creeping = true;
    st.caught.length = 0;
    g.butterflies.list.length = 0;
    Object.assign(st, { yaw: 0.2, pitch: -0.12, back: 3.4 });
    Object.assign(g.butterflies.add('peacock', st.x + 1.6, st.z - 0.5), { does: 'rests', for: 60, sits: 2, y: st.y + 0.5 }); // prettier-ignore
    for (let i = 0; i < 3; i++) g.update(0.03);
    g.cabinet
      .hands(st)
      .find(h => /Catch/.test(h.label))
      ?.act();
  });
  for (const i of [1, 2, 3]) {
    said(
      await p.evaluate(() => {
        game.shell.playing = true;
        for (let k = 0; k < 4; k++) game.update(0.03);
        const { swing, mesh, hold } = game.cabinet;
        return [swing?.t, mesh?.visible, hold, { x: game.st.x, y: game.st.y, z: game.st.z }];
      }),
    );
    await shot(`net-${i}`);
  }
}
await b.close();
srv.close();

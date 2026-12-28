// How they look, side by side: node clinkers/tools/designs.mjs out-folder [views as JSON]
import fs from 'fs';
import path from 'path';
import { serve, browser } from '../../base/tools/browser.mjs';
const root = path.resolve(import.meta.dirname, '../..'),
  out = process.argv[2] ?? '/tmp/designs';
fs.mkdirSync(out, { recursive: true });
const s = await serve(root),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 1600, height: 760 } });
p.on(
  'console',
  m =>
    /error|warn/i.test(m.type()) &&
    !/GPU stall|not valid|404/.test(m.text()) &&
    console.log(m.text().slice(0, 900)),
);
p.on('pageerror', e => console.log('PAGE', e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 128;
});
await p.route('**/blank', r =>
  r.fulfill({
    contentType: 'text/html',
    body: '<script type="importmap">{"imports":{"base/":"/base/"}}</script><canvas id="view"></canvas>',
  }),
);
await p.goto(s.url + 'blank');
const views = JSON.parse(process.argv[3] ?? 'null') ?? [
  {
    name: 'one-body',
    eye: { x: 8, y: 0.8, z: -0.4, yaw: Math.PI, pitch: -0.09 },
    fov: 38,
    who: [0, 0.25, 0.5, 0.75, 1].map((long, i) => ({
      p: [10 - i, 0, 3],
      f: [0.12 * (i - 2), 0, -1],
      long,
      act: 'stand',
      seed: [0.12, 0.5, 0.8, 0.2, 0.75][i],
      size: 1.04,
      gear: [['belt'], ['ring'], ['belt'], ['ring'], ['goggles']][i],
    })),
  },
  {
    name: 'armed',
    eye: { x: 8, y: 0.8, z: -0.4, yaw: Math.PI, pitch: -0.09 },
    fov: 38,
    who: [0, 0.25, 0.5, 0.75, 1].map((long, i) => ({
      p: [10 - i, 0, 3],
      f: [0.12 * (i - 2) + 0.3 * (i % 2), 0, -1],
      long,
      act: ['stand', 'brawl', 'dig', 'stand', 'hammer'][i],
      tool: [null, null, 'pick', null, 'hammer'][i],
      seed: [0.12, 0.5, 0.8, 0.2, 0.75][i],
      size: 1.04,
      kit: { claws: 3, helm: [3, 3, 12, 3, 11][i], plate: [3, 3, 3, 11, 3][i], arms: 3 },
    })),
  },
  {
    name: 'life',
    eye: { x: 8, y: 0.8, z: -0.4, yaw: Math.PI, pitch: -0.09 },
    fov: 38,
    who: [
      { size: 0.45, pale: 1, long: 0.5 },
      { size: 0.75, pale: 0.5, long: 0.5 },
      { size: 1.05, long: 0.25 },
      { size: 1.3, long: 0, wild: 1 },
      { size: 1, long: 0.75, gear: ['shelves', 'shawl'], pale: 0.25 },
    ].map((w, i) => ({
      p: [10 - i, 0, 3],
      f: [i === 4 ? 0.9 : 0, 0, i === 4 ? 0.5 : -1],
      act: 'stand',
      seed: 0.5,
      ...w,
    })),
  },
];
for (const v of views) {
  const u = await p.evaluate(async v => {
    window.S ??= await (
      await import('/clinkers/js/sheet.js')
    ).sheet(document.getElementById('view'), 1600, 760);
    S.stage.wide = [v.fov ?? 40, 60];
    S.stage.size.w = 0;
    for (const w of v.who) S.folk.add(w);
    S.draw(v.eye);
    return document.getElementById('view').toDataURL('image/jpeg', 0.92);
  }, v);
  fs.writeFileSync(path.join(out, v.name + '.jpg'), Buffer.from(u.split(',')[1], 'base64'));
}
await b.close();
s.close();

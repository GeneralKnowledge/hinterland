// A family of Birchholt or Ashcote that goes back to somebody from a far land (lives/afar.js), in the real game: what they say of it, what they have on, what stands
// in their house, and the school in the morning, if there is one. node hinterland/tools/afar.mjs [first seed] [folder for pictures] [room or school, if only that]
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const [from = 1, out, only] = process.argv.slice(2),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
if (out) fs.mkdirSync(out, { recursive: true });
p.on('pageerror', e => (console.log('PAGE', e.stack), (process.exitCode = 1)));
await p.addInitScript(() => (window.BASE_TEST = true));
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
const got = await p.evaluate(async from => {
  const g = game,
    V = g.village,
    { land, WAYS } = await import('/base/faraway.js');
  document.getElementById('title').hidden = true;
  for (let seed = from; seed < from + 40; seed++) {
    g.st.seed = seed;
    V.clear();
    V.who();
    const { L, b } = V,
      o = L.afar.r.came[0],
      kin = o ? L.people().filter(q => L.afar.root(q)) : [];
    if (kin.length < 3 || !L.afar.r.schools.some(x => x.end === null)) {
      if (kin.length < 3) continue;
      // nobody teaches it there: whoever keeps most of it does, so that it can be looked at
      const by = kin.filter(q => L.age(q) > 20)[0],
        l = L.grown().filter(q => b.place(q) === b.place(by) && L.home(q) !== L.home(by) && !L.poor.is(q)).slice(0, 6); // prettier-ignore
      if (!by || l.length < 4) continue;
      L.afar.r.schools.push({ place: b.place(by), way: 'staff', by, first: by, l, since: b.day, end: null });
    }
    window.kin = kin;
    return {
      seed,
      who: `${b.get(o.p).name} from ${land(o.land).said} (${o.call}), ${Math.round((b.day - o.day) / 96)} years ago`,
      kin: kin.map(q => ({ name: b.get(q).name, age: Math.floor(L.age(q)), gen: L.afar.root(q).way.length, wears: L.afar.wears(q), has: L.afar.of(q)?.has, lines: L.afar.lines(q).map(x => x.text) })), // prettier-ignore
      rooms: [...new Set(kin.map(q => L.home(q)))].map(h => [h, L.afar.rooms(h)]),
      school: L.afar.r.schools.map(x => WAYS[x.way].art),
    };
  }
  return null;
}, +from);
console.log(JSON.stringify(got, null, 1));
if (out && got) {
  await p.evaluate(async () => {
    const { Director } = await import('/hinterland/js/director.js');
    game.stage.fixed = { w: 1280, h: 720, px: 1 };
    window.director = new Director(game, {});
    window.still = () => document.getElementById('view').toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  const shot = async (name, f, a) => {
    const d = await p.evaluate(f, a);
    if (!d) return console.log(name, 'nothing to see');
    fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(d, 'base64'));
  };
  for (const [i, [h, l]] of only === 'school' ? [] : got.rooms.filter(x => x[1].length).slice(0, 2).entries())
    await shot(`room-${i + 1}`, async h => {
      const g = game,
        d = g.village.door(h);
      g.visit({ x: d.x, z: d.z, yaw: d.yaw });
      for (let i = 0; i < 20; i++) g.update(0.1);
      const o = g.indoors.from.flatMap(f => f(d.x, d.z, 12) ?? []).sort((a, b) => Math.hypot(a.d.x - d.x, a.d.z - d.z) - Math.hypot(b.d.x - d.x, b.d.z - d.z))[0]; // prettier-ignore
      if (!o) return null;
      const N = g.indoors.build(o),
        { e } = N,
        D = o.room.door;
      console.log(JSON.stringify(o.who.brought));
      g.indoors.hands(g.st)[0]?.act();
      director.begin({ name: 'room', seconds: 2, T: 0.45, sky: 'fair', from: { ...o.d }, ease: 'even', hand: 0, stop: 11, bright: 1.5, cam: [{ at: [D.x - e.ox * 0.45, 1.75, D.z - e.oz * 0.45], look: [D.x - e.ox * 4, 0.7, D.z - e.oz * 4], fov: 74 }, { at: [D.x - e.ox * 0.45, 1.75, D.z - e.oz * 0.45], look: [D.x - e.ox * 4, 0.7, D.z - e.oz * 4], fov: 74 }] }); // prettier-ignore
      const r = still();
      director.finish();
      return r;
    }, h), console.log(h, l.join()); // prettier-ignore
  if (only !== 'room')
    await shot('school', async () => {
      const g = game,
        V = g.village,
        x = V.L.afar.r.schools.find(x => x.end === null),
        door = V.door(V.L.home(x.by));
      g.visit({ x: door.x, z: door.z, yaw: 0 });
      g.st.T = 0.04;
      for (let i = 0; i < 30; i++) g.update(0.1); // the forest hears who lives there now
      const at = g.woods.people.list.find(o => o.p?.id === V.number(x.by));
      if (!at) return null;
      director.begin({ name: 'school', seconds: 4, T: 0.05, sky: 'fair', from: { x: at.x, z: at.z, yaw: 0 }, ease: 'even', hand: 0, stop: 9, bright: 1.2, cam: [{ at: [4, 2.6, 8], look: [0, 0.8, 0], fov: 46 }, { at: [4, 2.6, 8], look: [0, 0.8, 0], fov: 46 }] }); // prettier-ignore
      for (let i = 0; i < 8; i++) director.step(1 / 6);
      director.draw(true);
      return still();
    });
}
await b.close();
s.close?.();
process.exit();

// Two mountains live with nobody there, and then: what happened? node clinkers/tools/alone.mjs [days] [first world] [how many worlds] [all]
import '../tests/hooks.mjs';
const { Peaks } = await import('clinkers/js/peaks.js'),
  { Teller } = await import('clinkers/js/tell.js').catch(() => ({})),
  [, , days = 200, seed = 1, many = 1, all] = process.argv;
for (let i = +seed; i < +seed + +many; i++) {
  const t = performance.now(),
    w = new Peaks({ seed: i });
  for (let d = 10; d <= +days; d += 10) w.advance(d);
  const ms = Math.round(performance.now() - t),
    tell = Teller && new Teller(w);
  console.log(
    `\nWorld ${i}: ${days} days in ${ms} ms, kept in ${Math.round(JSON.stringify(w.save()).length / 1024)} KB`,
  );
  for (const o of w.list) {
    const n = {};
    for (const e of o.s.log) if (e.w > 1) n[e.kind] = (n[e.kind] ?? 0) + 1;
    const k = {};
    for (const p of o.own) k[p.act?.k] = (k[p.act?.k] ?? 0) + 1;
    console.log(
      o.s.called,
      'n',
      o.own.length,
      'rooms',
      o.s.rooms.map(r => r.kind).join(' '),
      'dug',
      o.s.made.dug,
      'bars',
      o.s.made.bars,
      'works',
      o.s.works.map(q => q.kind + q.i + '/' + q.cells.length).join(' '),
      JSON.stringify(o.s.have),
      'things',
      o.s.things.map(t => t.name + '@' + t.at).join('; '),
    );
    console.log(
      '  mood',
      (o.own.reduce((a, p) => a + o.mood(p), 0) / o.own.length).toFixed(2),
      JSON.stringify(k),
      JSON.stringify(n),
    );
    if (all && tell) for (const e of o.s.log) if (e.w > 1) console.log('   ', tell.line(e));
  }
}

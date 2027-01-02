// What ordinary days look like: who does what, when and why, with nobody playing.
//   node hinterland/tools/ordinary.mjs day [who=shop|plain|baker|hand|guard|landlord|reckoner|raker] [world=1] [day=40] [days=1]   one person of a street, hour by hour
//   node hinterland/tools/ordinary.mjs years [worlds=1-3] [years=4]                                 how varied the days of each kind are, and what changes them
//   node hinterland/tools/ordinary.mjs changes [worlds=1-3] [years=2]                               what somebody does more and less of when something has happened to them
// The street is alone here, without its city (js/street/rules.js), 24 doors. Pictures of it in the game: everyday.mjs.
import '../tests/hooks.mjs';
const { Street, CRAFTS, YEAR } = await import('../js/street/rules.js'),
  [how = 'day', ...rest] = process.argv.slice(2),
  N = 24,
  along = { long: 6 + 6 * N, half: 5, at: (s, x, way) => (way ? [x, s, 0, 1] : [x, s]) },
  homes = Array.from({ length: N }, (_, i) => ({ i, x: i % 2 ? 4.6 : -4.6, z: 6 + 6 * i, yaw: ((i % 2 ? -1 : 1) * Math.PI) / 2, s: 6 + 6 * i, side: i % 2 ? 4.6 : -4.6 })), // prettier-ignore
  names = [['Ser', 'Mar', 'Il', 'Tov', 'Ad', 'Ber', 'Cor', 'Hal'], ['ana', 'ek', 'is', 'a', 'un', 'ort']], // prettier-ignore
  street = seed => new Street({ homes, along, gate: [0, along.long + 20, 0, 1], store: [0, 0, 1], secs: 2100, names, from: ['Birchholt'] }, { seed, day: 0, past: 96 }), // prettier-ignore
  // the hour of the clock from the part of the street's day: it begins in the dead of night, dawn 0.14, noon 0.46, sunset 0.78
  clock = u => {
    const l = [[0, 1], [0.14, 6], [0.46, 12], [0.78, 18], [1, 25]], // prettier-ignore
      i = Math.min(
        3,
        l.findLastIndex(q => q[0] <= u),
      ),
      h = l[i][1] + ((u - l[i][0]) / (l[i + 1][0] - l[i][0])) * (l[i + 1][1] - l[i][1]);
    return `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
  },
  KIND = {
    shop: (S, p) => S.of(p).trade in CRAFTS && S.head(S.of(p)) === p,
    baker: (S, p) => S.of(p).trade === 'baker' && S.head(S.of(p)) === p,
    plain: (S, p) => S.age(p) >= 14 && S.of(p).home !== null && !p.learns && (S.of(p).trade === 'spinner' || S.head(S.of(p)) !== p), // prettier-ignore
    hand: (S, p) => ['porter', 'labourer', 'hawker'].includes(S.of(p).trade) && S.head(S.of(p)) === p,
    ...Object.fromEntries(['guard', 'landlord', 'reckoner', 'raker'].map(t => [t, (S, p) => S.of(p).trade === t && S.head(S.of(p)) === p])), // prettier-ignore
  },
  // what somebody is at in a stretch, in one word
  does = ([, , , , act, more]) => more?.task ?? (more?.in ? 'at home' : act);

if (how === 'day') {
  const [who = 'shop', world = 1, day = 40, days = 1] = rest,
    S = street(+world);
  S.advance(+day + 0.001);
  const p = Object.values(S.s.people).find(p => KIND[who](S, p) && p.ill <= 0);
  for (let d = +day; d < +day + +days && S.s.people[p.id]; d++) {
    S.advance(d + 0.001);
    console.log(`\n${p.name}, ${S.age(p)}, ${S.of(p).trade}, day ${d}`);
    for (const w of S.s.way[p.id])
      console.log(`  ${clock(w[1])}  ${does(w)}${w[5]?.task ? ` (${w[4]})` : ''}${w[5]?.why ? `: ${S.daily?.tells(p, w[5]) ?? w[5].why}` : ''}`); // prettier-ignore
  }
} else if (how === 'years') {
  const [worlds = '1-3', years = 4] = rest,
    [a, b = a] = worlds.split('-').map(Number),
    all = Object.fromEntries(
      Object.keys(KIND).map(k => [k, { days: 0, kinds: 0, long: 0, of: {}, same: 0 }]),
    );
  let took = 0,
    size = 0;
  for (let w = a; w <= b; w++) {
    const S = street(w),
      last = {};
    for (let d = 1; d <= years * YEAR; d++) {
      const t = performance.now();
      S.advance(d + 0.001);
      took += performance.now() - t;
      for (const p of Object.values(S.s.people)) {
        if (p.ill > 0) continue;
        for (const k in KIND) {
          if (!KIND[k](S, p)) continue;
          const o = all[k],
            l = S.s.way[p.id] ?? [],
            day = l.filter((q, i) => (l[i + 1]?.[0] ?? 1) > 0.14 && q[0] < 0.8),
            s = [...new Set(day.map(does))],
            sig = s.join();
          o.days++;
          o.kinds += s.length;
          o.long += Math.max(...day.map(q => (l[l.indexOf(q) + 1]?.[0] ?? 0.8) - Math.max(0.14, q[1])).map(v => Math.min(0.66, v))) / 0.66; // prettier-ignore
          for (const q of s) o.of[q] = (o.of[q] ?? 0) + 1;
          if (last[p.id] === sig) o.same++;
          last[p.id] = sig;
        }
      }
    }
    size += JSON.stringify(S.s).length;
  }
  for (const k in all) {
    const o = all[k];
    console.log(`\n${k}: ${o.days} days. ${(o.kinds / o.days).toFixed(1)} different things a day; the longest takes ${Math.round((100 * o.long) / o.days)}% of the daylight; ${Math.round((100 * o.same) / o.days)}% of days are the same as the one before`); // prettier-ignore
    console.log('  ' + Object.entries(o.of).sort((x, y) => y[1] - x[1]).slice(0, 40).map(([q, n]) => `${q} ${((100 * n) / o.days).toFixed(n / o.days < 0.01 ? 1 : 0)}%`).join(', ')); // prettier-ignore
  }
  console.log(
    `\n${(took / ((b - a + 1) * years * YEAR)).toFixed(2)} ms a day, ${Math.round(size / (b - a + 1) / 1000)} kB kept`,
  );
} else if (how === 'changes') {
  const [worlds = '1-3', years = 2] = rest,
    [a, b = a] = worlds.split('-').map(Number),
    // how things stand with somebody in the morning, before the day is laid out
    WHEN = {
      'somebody of theirs has died': (S, p) => !!p.lost?.length,
      'somebody at home is ill': (S, p) => S.of(p).folk.some(i => i !== p.id && S.s.people[i]?.ill > 0),
      'went hungry these days': (S, p) => S.of(p).hungry > 0,
      'less than six pence in the house': (S, p) => S.of(p).coin < 6,
      'a small child at home': (S, p) => S.of(p).folk.some(i => S.age(S.s.people[i]) < 5),
      'the house is dirty': (S, p) => S.of(p).due?.dirt > 2,
      'market day': S => S.s.market,
    },
    all = Object.fromEntries(
      Object.keys(WHEN).map(k => [
        k,
        [
          { days: 0, of: {} },
          { days: 0, of: {} },
        ],
      ]),
    );
  for (let w = a; w <= b; w++) {
    const S = street(w);
    for (let d = 1; d <= years * YEAR; d++) {
      const was = Object.fromEntries(Object.entries(WHEN).map(([k, f]) => [k, new Set(Object.values(S.s.people).filter(p => f(S, p)).map(p => p.id))])); // prettier-ignore
      S.advance(d + 0.001);
      for (const p of Object.values(S.s.people)) {
        if (p.ill > 0 || S.age(p) < 14 || S.of(p).home === null || p.learns) continue;
        const did = new Set((S.s.way[p.id] ?? []).map(does));
        for (const k in WHEN) {
          const day = k === 'market day', // of the day itself and not of who it is
            o = all[k][(day ? WHEN[k](S, p) : was[k].has(p.id)) ? 1 : 0];
          o.days++;
          for (const q of did) o.of[q] = (o.of[q] ?? 0) + 1;
        }
      }
    }
  }
  for (const k in all) {
    const [no, yes] = all[k],
      l = [...new Set([...Object.keys(no.of), ...Object.keys(yes.of)])].map(q => [q, (100 * (no.of[q] ?? 0)) / (no.days || 1), (100 * (yes.of[q] ?? 0)) / (yes.days || 1)]); // prettier-ignore
    console.log(
      `\n${k}: ${yes.days} days of ${yes.days + no.days}. On how many of a hundred days, otherwise and then:`,
    );
    console.log('  ' + l.sort((x, y) => Math.abs(y[2] - y[1]) - Math.abs(x[2] - x[1])).slice(0, 9).map(([q, n, y]) => `${q} ${n.toFixed(1)} → ${y.toFixed(1)}`).join(', ')); // prettier-ignore
  }
}

// The barber-surgeon of a street (rules.js): somebody of the street who shaves, and sews and binds whoever has been cut, because nobody else dares to. Which of them
// it is nobody decided: whoever has the nerve for it and lives by small wares, and when they die somebody else has to learn it, on whoever comes first.
// How good they are comes of how many they have had under their hands, and is kept where everything is kept that people have learned (base/memory.js, 'wounds').
//
// The wounds themselves are not here. set.wounds, if there is one (../surgeons.js, out of base/wounds.js), by the numbers people have on this street:
//   ails(id)          null, or { needs: they ought to be seen to, lame: they cannot go there, fever, hope, worst: { key, deep, how } }
//   tends(id, skill, name)  somebody sees to them. Gives [{ key, did: 'bound' | 'sewn' | 'set' | 'off', wonder: nobody had thought that they would live }]
//   hurts(id, key, deep, how)   a day's work has cut them
const FEE = { bound: 1, sewn: 3, set: 2, off: 8 }, // pence
  LONG = 0.028, // of a day, for one of them
  FEVER = 0.35, // from here on they stay in bed
  RISK = { cooper: 3, cobbler: 1.6, guard: 1.5, labourer: 2.2, porter: 1.5, baker: 1.4, raker: 1.6 }, // how much more easily one is hurt at that than by getting up
  HARM = [['armL', 'cut'], ['armR', 'cut'], ['legL', 'cut'], ['legR', 'blunt'], ['armL', 'blunt'], ['head', 'blunt']]; // prettier-ignore
const cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export class Barber {
  constructor(street) {
    this.street = street;
  }
  r() {
    return this.street.r('wounds');
  }
  // Whoever it is now, or null.
  get who() {
    const { street } = this,
      { s } = street,
      is = p => p && !p.learns && street.age(p) >= 17 && street.of(p)?.home !== null;
    if (is(s.people[s.barber])) return s.people[s.barber];
    let best = null,
      most = -9;
    for (const h of street.houses) {
      if (h.home === null || ['guard', 'landlord', 'reckoner', 'baker'].includes(h.trade)) continue;
      const p = street.head(h),
        id = street.mind(p.id),
        n =
          ({ chandler: 0.5, spinner: 0.35, cobbler: 0.3 }[h.trade] ?? 0) +
          0.6 * p.bold +
          2 * (street.lives.knows(id).wounds ?? 0) +
          (street.age(p) > 60 ? -1 : 0);
      if (is(p) && n > most) ((most = n), (best = p));
    }
    s.barber = best?.id;
    return best;
  }
  get skill() {
    const p = this.who;
    return p ? 0.55 + 0.27 * (this.street.lives.knows(this.street.mind(p.id)).wounds ?? 0) : 0;
  }
  fee(did) {
    return did.reduce((n, d) => n + FEE[d.did], 0);
  }
  // In the morning, before anybody knows what they will do today. go, inside, at: how rules.js lays out a day.
  day(go, inside, at) {
    const { street } = this,
      { s } = street,
      W = street.set.wounds?.();
    if (!W) return;
    // a day's work cuts somebody now and then
    for (const p of Object.values(s.people)) {
      const age = street.age(p);
      if (age < 6 || p.ill > 0 || p.held || this.r() > 0.0011 * (age < 14 ? 1.5 : (RISK[street.of(p).trade] ?? 1))) continue; // prettier-ignore
      const [key, how] = HARM[Math.floor(this.r() * HARM.length)],
        deep = 0.14 + 0.5 * this.r() ** 2;
      W.hurts(p.id, key, deep, how);
      if (deep > 0.3) street.of(p).sick = street.tell('was hurt', { by: p.id, what: key, w: 1 });
    }
    const b = this.who;
    let u = 0.19;
    // the worst of them first
    const l = Object.values(s.people).map(p => [p, W.ails(p.id)]).filter(e => e[1]).sort((x, y) => x[1].hope - y[1].hope); // prettier-ignore
    for (const [p, a] of l) {
      // in the evening, whoever lives with them has bound it up as well as they could
      if (street.of(p).folk.length > 1) W.tends(p.id, 0.28);
      if (a.fever > FEVER) p.ill = Math.max(p.ill, 1);
      if (!a.needs || !b || b === p || s.busy[b.id] === 1 || b.ill > 0 || b.held || u > 0.62) continue;
      const h = street.of(b),
        home = street.of(p),
        lame = a.lame || a.fever > FEVER,
        yaw = street.face(h);
      delete p.held;
      s.busy[p.id] = 2;
      if (lame && home.home !== null) {
        // to those who cannot come they go themselves
        const v = go(b, u, street.front(home, 0.9, 0.6), 'interact', { yaw: street.face(home, true) });
        go(b, v + 0.004, street.door(home), 'in', { in: true });
        u = v + 0.004 + LONG;
      } else {
        const v = go(p, u - 0.012, street.front(h, 1.5, 1.2), 'sit-ground-idle', { yaw });
        if (!(s.busy[b.id] === 2 && s.way[b.id].at(-1)[4] === 'fixing-kneeling')) go(b, Math.max(u - 0.01, 0.17), street.front(h, 1.5, 0.45), 'fixing-kneeling', { yaw: yaw - 1.5 }); // prettier-ignore
        u = Math.max(u, v) + LONG;
        inside(p, u);
      }
      s.busy[b.id] = 2;
      at(u - 0.004, 'sewn', p.id);
    }
    if (s.busy[b?.id] === 2) inside(b, u + 0.01);
  }
  // They are done with somebody.
  does(id) {
    const { street } = this,
      { s } = street,
      p = s.people[id],
      b = this.who,
      W = street.set.wounds?.();
    if (!p || !b || !W) return;
    const did = W.tends(id, this.skill, b.name),
      h = street.of(p),
      to = street.of(b),
      pays = Math.min(this.fee(did), Math.max(0, h.coin));
    if (!did.length) return;
    h.coin -= pays;
    to.coin += pays;
    street.lives.learns(street.mind(b.id), 'wounds', 0.02 * did.length);
    const off = did.find(d => d.did === 'off'),
      wonder = did.some(d => d.wonder);
    if (h !== to) h.likes[to.id] = cap((h.likes[to.id] ?? 0) + (wonder ? 0.5 : off ? 0.02 : 0.12), -1, 1);
    delete p.held;
    street.tell('was sewn up', { by: b.id, to: id, what: off ? off.key : did[0].key, off: !!off, ...(wonder && { wonder }), w: off || wonder ? 3 : 1, why: h.sick ? [h.sick] : [] }); // prettier-ignore
  }
  // What there is to be said about it: by whoever does it, by whoever was under their hands, and by everybody else.
  says(p, h) {
    const { street } = this,
      { s } = street,
      l = [],
      a = street.set.wounds?.()?.ails(p.id),
      b = s.barber && s.people[s.barber],
      last = s.log.findLast(e => e.kind === 'was sewn up' && s.d - e.day < 12),
      LIMB = { armL: 'left arm', armR: 'right arm', legL: 'left leg', legR: 'right leg', belly: 'belly', back: 'chest', head: 'head' }; // prettier-ignore
    if (p === b) {
      l.push('Beards in the morning, arms in the afternoon. It is the same razor. I wipe it.', 'Come early. It is not the cut that kills them, it is the week they wait.'); // prettier-ignore
      if (last?.off) l.push(`I took ${s.people[last.to] ? s.people[last.to].name + '’s' : 'somebody’s'} ${LIMB[last.what]} off. It was that or all of them.`); // prettier-ignore
      return l;
    }
    const saved = s.log.findLast(e => e.kind === 'was sewn up' && e.wonder && s.d - e.day < 60);
    if (saved?.to === p.id) l.push(`They had already opened the window for me. ${b?.name ?? 'The barber'} shut it again, and asked for hot water.`); // prettier-ignore
    else if (saved && s.people[saved.to]) l.push(`${s.people[saved.to].name} should be in the ground. ${b?.name ?? 'The barber'} sat there for a night and a day, and will not say what was done.`); // prettier-ignore
    if (a?.needs || a?.fever > 0.12) {
      const part = LIMB[a.worst.key];
      if (a.worst.how === 'burn' && a.fever <= 0.4) l.push(`It pulls. My ${part}. They put goose fat on it, and linen on that, and every morning the linen has to come off again.`, 'I thought that I had dreamed the smoke. Then it was in my hair.'); // prettier-ignore
      else l.push(a.fever > 0.4 ? 'I am hot, and then I am cold. It smells, under the cloth. Do not look at it.' : a.fever > 0.12 ? `It throbs. My ${part}. It was only a cut, last week.` : `Look at that. My ${part}. I am not going to look at it myself.`); // prettier-ignore
      if (b) l.push(`${b.name} sews. ${h.coin < 2 ? 'I have not got the pence for it, but they say one can owe.' : 'Badly, but they sew.'}`); // prettier-ignore
    } else if (a)
      l.push(`It has closed. ${b ? `${b.name} pulled the thread out with their teeth.` : 'It itches.'}`);
    if (last && b && last.to !== p.id && s.people[last.to])
      l.push(last.off ? `${b.name} took ${s.people[last.to].name}’s ${LIMB[last.what]} off. One heard it as far as the gate.` : `${s.people[last.to].name} sat before ${b.name}’s door and bit on a strap. The whole street found something to do there.`); // prettier-ignore
    return l;
  }
}

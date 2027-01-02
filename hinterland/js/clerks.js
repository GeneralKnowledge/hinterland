// The day of whoever writes at the court of a city (desks.js): what there is to write, to copy, to look up and to carry to somebody's door follows from the cases that are open
// there and from those that were decided these last days (base/cases.js); why it is done and what is said of it is in base/ordinary.js. Nothing is kept, and what is written changes
// nothing: the cases go their way by themselves. cityday.js moves them.
import { DOES, says } from 'base/ordinary.js';
import { GEAR } from 'base/crowd.js';
import { hash } from 'base/random.js';

const CLERK = 774,
  COURT = 6, // the day of the week on which the judge hears people (street/thefts.js)
  DAY = [0.015, 0.6],
  HEARS = [0.29, 0.45], // and when
  NOON = 0.3,
  { sin, cos, PI } = Math;

export class Clerks {
  constructor(city) {
    this.city = city;
  }
  has(m, D) {
    if (m.i !== CLERK || !this.city.offices?.rules?.on || !this.city.offices.front('court')) return null;
    let day = null; // what there is to do is looked at when they come, and not before
    const next = n => (day ??= this.day(D))[n] ?? null;
    return [{ from: DAY[0], till: DAY[1], next }];
  }
  says(m, n) {
    const s = m.does?.to;
    return n === 0 && s?.task ? says(s) : null;
  }
  // Before one of those doors, `aside` metres from the middle of it.
  #at(kind, aside = 0.35, out = 0) {
    const { offices } = this.city,
      p = offices.front(kind),
      d = offices.door(kind);
    return p && { x: p[0] + aside * cos(d.yaw) + out * sin(d.yaw), z: p[1] - aside * sin(d.yaw) + out * cos(d.yaw), via: d.via, yaw: d.yaw + PI }; // prettier-ignore
  }
  // The stops of that day, in order: everything that has a reason today, and what is left of it sorting papers.
  day(D) {
    const { city } = this,
      { rules } = city.offices,
      { cases } = rules,
      S = rules.street,
      weekday = ((rules.weekday % 8) + 8) % 8,
      name = id => cases.is(id)?.name ?? null,
      r = n => hash(D, n, CLERK, 2331),
      { secs } = city,
      l = [],
      does = (task, why, stay, where, more = {}) => where && l.push({ ...where, act: DOES[task].act ?? 'idle-subtle', gear: GEAR.none, stay, task, why, ...more }), // prettier-ignore
      here = this.#at('court'),
      // somebody of the street who has to be told something, if they are at home there
      home = id => {
        const p = S.s.people[rules.local(id)],
          h = p && S.of(p);
        if (!h || h.home === null || p.jail) return null;
        const [x, z] = S.front(h, 1.6, 0.6);
        return { x, z, via: S.home[h.home]?.via, yaw: S.face(h, true) + PI };
      },
      open = cases.s.open.filter(c => c.brought !== undefined),
      old = cases.s.last.filter(c => c.done !== undefined && cases.trade.day - c.done < 5 && c.thinks),
      hears = weekday === COURT && open.length > 0;
    does('opens', 'morning', 9, here);
    if (r(1) < 0.4) does('sweeps', 'dirt', 50, this.#at('court', -0.6, 0.4));
    for (const c of open.slice(0, 3))
      does('petitions', 'open', 90 + 50 * r(c.id), here, { of: name(c.to) ?? undefined });
    for (const c of old.slice(-2)) does('copies', 'judged', 110, here, { of: name(c.thinks) ?? undefined });
    if (old.length) does('confers', 'copy', 45, this.#at('scribe', 0.9, 0.9), {});
    // whoever has stood there before has a page in the record house
    const again = open.find(c => c.thinks && c.thinks !== 'you' && cases.record(c.thinks).length);
    if (again) does('looksup', 'record', 80, this.#at('records', 0.2), { act: 'writes', of: name(again.thinks) ?? undefined }); // prettier-ignore
    if (hears) {
      const away = open.map(c => c.thinks).find(id => S.s.people[rules.local(id)]?.ill > 0);
      if (away) does('awaits', 'absent', 60, this.#at('court', 0.2, 1.2), { of: name(away) ?? undefined });
      does('attends', 'court', 0, here, { stay: undefined, until: HEARS[1] });
    } else for (const c of open) if (c.thinks && c.thinks !== 'you' && l.length < 9) does('summons', 'case', 25, home(c.thinks), { of: name(c.thinks) ?? undefined }); // prettier-ignore
    // papers, and who comes by, until noon, and after it
    const fill = (until, n) => {
      does('sorts', 'quiet', 0, here, { stay: undefined, until });
      if (r(n) < 0.35) does('confers', 'colleague', 50, this.#at('scribe', 0.9, 0.9));
    };
    if (!hears) fill(NOON - 0.03 * r(2), 3);
    does('counter', 'alone', 0.022 * secs, this.#at('court', -0.5, 0.2));
    fill(0.47 + 0.05 * r(4), 5);
    does('sorts', 'quiet', 0, here, { stay: undefined, until: 0.565 });
    does('closes', 'evening', 9, here);
    return l.map(s => (s.of === undefined ? (delete s.of, s) : s));
  }
}

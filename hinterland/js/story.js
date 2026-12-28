// What an errand with several people in it needs, whoever they are: where each of them stands, their bodies, talking to them, and what follows
// when one of them is struck down. A story of its own (bread.js) is a class on top of this that says who there is and what they say.
//   roles  { role: { id, job, born, dye, act | sit, men: how many stand with them, side: t => whose they are, title: t => what is written over them } }
//   t      the plain record kept in st.task: { at: { role: {x,z,yaw} }, name: { role }, met: {}, slain: {}, ... }
import { GEAR } from 'base/crowd.js';
import { D } from './asking.js';

export class Story {
  constructor(g, kind, roles, { hint, all, talk }) {
    Object.assign(this, { g, kind, roles, hint, all, talk, wait: 0.9 });
  }
  get t() {
    return this.all.of(this.kind);
  }
  set t(v) {
    this.all.put(this.kind, v);
  }
  get trade() {
    return this.g.roads.trade;
  }
  get day() {
    return this.g.date();
  }
  here(r) {
    return !!this.t?.at[r] && !this.t.slain[r];
  }
  front(r) {
    const { x, z, yaw } = this.t.at[r];
    return { x: x + Math.sin(yaw) * 1.5, z: z + Math.cos(yaw) * 1.5, yaw };
  }
  props(at) {
    const { t } = this,
      l = [];
    if (!t || !this.trade) return l;
    for (const r in this.roles)
      if (this.roles[r].men && this.here(r) && D(t.at[r], at) < 300)
        l.push({ id: this.kind + r + t.k, kind: 'fire', x: t.at[r].x, z: t.at[r].z, yaw: 0, done: 1 });
    return l;
  }
  figures(add) {
    const { t, g } = this;
    if (!t || !this.trade) return;
    const { world } = g.roads,
      body = (key, name, folk, job, born, o, r) => {
        const was = world.s.people[key],
          p =
            was?.name === name
              ? was
              : (world.s.people[key] = {
                  id: key,
                  name,
                  folk,
                  job,
                  home: null,
                  health: 1,
                  bold: job === 'guard' ? 0.9 : 0.1,
                  born,
                  grudge: {},
                  parents: [],
                  keeps: this.kind,
                  role: r,
                });
        if (p.dead) {
          if (r && !t.slain[r]) {
            t.slain[r] = Math.floor(this.day) || 1;
            this.slain(r);
          }
          return;
        }
        p.dye = o.dye;
        add(world, p, { gear: GEAR.none, doing: 'wait', ...o });
      };
    for (const r in this.roles) {
      if (!this.here(r) || D(t.at[r], g.st) > 170) continue;
      const { id, job = 'elder', born, dye, act, sit, men = 0, side } = this.roles[r],
        a = this.front(r),
        s = Math.sin(a.yaw),
        c = Math.cos(a.yaw);
      body(id, t.name[r], side(t), job, born, { ...a, dye, ...(sit ? { sit: 1 } : { act: act ?? 'idle-subtle' }), ...(job === 'guard' ? { gear: GEAR.sword } : {}) }, r); // prettier-ignore
      for (let i = 0; i < men; i++) {
        const q = i % 2 ? 1 : -1;
        body(id + 20 + i, `one of ${t.name[r]}'s`, side(t), 'guard', -25 - i, {
          x: a.x + s * 0.7 + c * 2.1 * q,
          z: a.z + c * 0.7 - s * 2.1 * q,
          yaw: a.yaw + q * 0.5,
          gear: GEAR.spear,
          ...(this.day % 1 > 0.7 ? { sit: 1 } : {}),
        });
      }
    }
  }
  slain() {}
  want(side, w, at) {
    this.trade.want(side, 'you', w, at.x, at.z);
  }
  note(kind, node, o) {
    const n = this.trade.node[node];
    return this.g.ledger.note(kind, Math.floor(this.day), n.x, n.z, { w: 1, ...o });
  }
  // The buttons for talking. more(st) in the class above adds whatever else can be done.
  hands(st) {
    const { t } = this,
      l = [];
    if (!t || !this.trade || this.g.busy()) return l;
    for (const r in this.roles) {
      if (!this.here(r)) continue;
      const d = D(this.front(r), st);
      if (d < 3.6)
        l.push({
          d: 0.1 + d * 0.05,
          label: t.met[r] ? `Talk to ${t.name[r]}` : 'Talk',
          act: () => {
            this.fresh = !t.met[r];
            t.met[r] ??= this.day;
            t.first ??= r;
            this.talk(() => ({ name: this.roles[r].title(t, this), ...this[r]() }));
            this.fresh = false;
          },
        });
    }
    return l;
  }
  marks() {
    const { t } = this;
    if (!t || t.over) return [];
    return Object.keys(this.roles)
      .filter(r => t.met[r] && this.here(r))
      .map(r => ({ x: t.at[r].x, z: t.at[r].z, name: t.name[r], mark: 'wonder', note: 'You have spoken here', m: 40, dot: 60 })); // prettier-ignore
  }
  load() {
    return null;
  }
  // For the list of places. most: days that may go by before the world has one of these.
  goTo(who, most, none, waited) {
    let n = 0;
    while ((!this.t || this.t.over) && !this.find() && n < most) {
      n++;
      this.g.later(1);
    }
    const a = this.here(who) && this.t.at[who];
    if (!a) {
      this.hint(this.t && !this.t.over ? 'Nobody of that kind is there just now.' : none, 7);
      return null;
    }
    if (n) this.hint(waited(n), 8);
    const x = a.x - Math.sin(a.yaw) * 5 + Math.cos(a.yaw) * 1.8,
      z = a.z - Math.cos(a.yaw) * 5 - Math.sin(a.yaw) * 1.8;
    return { x, z, yaw: Math.atan2(x - a.x, z - a.z) + 0.5, pitch: 0 };
  }
}

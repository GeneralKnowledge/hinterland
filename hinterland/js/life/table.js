// A feast for somebody who lives there (js/feastday.js keeps it): a place on the bench like everybody else's, between one's own people or beside whoever
// asked for that; what happens at the table is heard as it happens; and in the evening there is the fire, and room to dance round it if that is their custom.
import { FROM } from '../feastday.js';
import { D } from '../asking.js';

const OVER = 0.6,
  DUSK = 0.66,
  LATE = 0.75,
  NEAR = 9, // from so far off one sees one's own place
  PAUSE = [9, 16], // seconds between two things that are said at table
  up = s => s[0].toUpperCase() + s.slice(1),
  LIKE = { good: 'Nobody has seen a table like that for years.', fair: 'There is just enough, and nobody says so.', poor: 'There is hardly anything in the bowls, and everybody eats slowly.' }; // prettier-ignore

export class Table {
  constructor(g, life) {
    Object.assign(this, { g, life, at: null, next: 0, push: 0, dance: 0 });
  }
  // Today's feast where one lives, if they have sat down to it.
  get feast() {
    const { L, me } = this.life;
    return L.feasts.on && !L.apart(me) ? L.feasts.today(L.b.place(me)) : null;
  }
  get t() {
    return this.g.date() % 1;
  }
  // What is kept of it with the life, for the day it is about: { day, told: what of it has been said, sat }.
  get s() {
    const { s } = this.life,
      { day } = this.life.L.b;
    return s.feast?.day === day ? s.feast : (s.feast = { day, told: 0, sat: false });
  }
  #seat() {
    const f = this.feast;
    return f && this.t < OVER && this.t >= FROM ? this.g.feastday.abouts(this.life.me, this.t) : null;
  }
  // Whoever has asked for it sits next to one.
  #beside() {
    const f = this.feast,
      q = this.life.s.beside,
      [i, j] = [f.who.indexOf(this.life.me), f.who.indexOf(q)];
    if (i < 0 || j < 0 || this.s.moved) return;
    this.s.moved = true;
    const k = i % 3 < 2 ? i + 1 : i - 1; // three to a bench
    if (k < f.who.length) [f.who[k], f.who[j]] = [f.who[j], f.who[k]];
  }
  hands(st) {
    const { g, life } = this,
      f = this.feast,
      out = [];
    if (!f || this.at) return out;
    const o = this.#seat();
    if (o) {
      const d = Math.hypot(o.at[0] - st.x, o.at[1] - st.z);
      if (d < NEAR) out.push({ d: 0.2 + d / 20, label: 'Sit down with the others', act: () => this.sit() });
    }
    if (this.t > DUSK && this.t < LATE && f.how !== 'poor' && f.does.includes('dance')) {
      const q = g.feastday.abouts(life.me, this.t);
      if (q && Math.hypot(q.look[0] - st.x, q.look[1] - st.z) < 7)
        out.push({ d: 1.9, label: this.dance > 0 ? 'Stop dancing' : 'Dance', act: () => this.dances() });
    }
    return out;
  }
  sit() {
    const o = this.#seat(),
      { g, s } = this,
      { st, one, body } = g;
    if (!o) return;
    if (this.life.s.beside) this.#beside();
    const at = this.#seat() ?? o,
      yaw = Math.atan2(-(at.look[0] - at.at[0]), -(at.look[1] - at.at[1]));
    Object.assign(st, { x: at.at[0], z: at.at[1], y: at.seat.floor, yaw, pitch: -0.22 }); // down at the table and whoever sits at it, clear of the words below
    Object.assign(body, { vx: 0, vz: 0, vy: 0, ground: true });
    one.place(st, yaw);
    this.at = { seat: at.seat, yaw };
    this.push = 0;
    this.next = 3;
    if (!s.sat) {
      s.sat = true;
      const { L } = this.life;
      L.feasts.joins(this.feast.place);
      st.hp = 1;
      g.shell.hint(`${up(this.feast.name)}. ${LIKE[this.feast.how]} ${this.feast.ale ? 'Somebody fills your cup. ' : ''}Walk away from the table to get up.`, 8); // prettier-ignore
    }
  }
  rise() {
    if (!this.at) return;
    const { st, one } = this.g,
      { yaw } = this.at;
    // over the bench, backwards
    Object.assign(st, { x: st.x + Math.sin(yaw) * 0.9, z: st.z + Math.cos(yaw) * 0.9 });
    st.y = this.g.ground.h(st.x, st.z);
    this.at = null;
    one.place(st, one.yaw);
  }
  // What the big button does while one sits there, once what there was to hear has been heard.
  get word() {
    return this.at && this.s.told >= this.#said().length ? 'Stay till dusk' : null;
  }
  strike() {
    if (!this.at) return false;
    if (this.word)
      this.g.shell.blink(() => {
        const { st, one } = this.g;
        this.rise();
        st.T = Math.floor(this.g.date()) + DUSK + 0.004 - st.era;
        const q = this.g.feastday.abouts(this.life.me, this.t);
        if (q) {
          Object.assign(st, { x: q.at[0], z: q.at[1], pitch: -0.04, yaw: Math.atan2(-(q.look[0] - q.at[0]), -(q.look[1] - q.at[1])) }); // prettier-ignore
          st.y = this.g.ground.h(st.x, st.z);
          one.place(st, st.yaw);
        }
        this.g.jumped();
        this.#dusk();
      });
    return true;
  }
  #dusk() {
    const f = this.feast;
    if (!f || this.s.lit) return;
    this.s.lit = true;
    this.g.shell.hint(
      `It gets dark, and ${f.does.includes('fire') ? 'they put a torch to the great fire' : 'somebody lights a fire'}.${f.does.includes('dance') && f.how !== 'poor' ? ' The first ones are dancing already.' : ''}`,
      7,
    );
  }
  // Somebody holds out a hand, or one begins alone.
  dances() {
    const { g, life } = this,
      { L, me } = life;
    if (this.dance > 0) return this.#stops();
    this.dance = 14;
    g.one.play('dance-simple', { loop: true, whole: true });
    if (this.s.danced) return;
    this.s.danced = true;
    const near = g.woods.people.list.filter(o => o.world === g.village.world && !o.fray && D(o, g.st) < 9).map(o => g.village.mind(o.p.id)).filter(q => typeof q === 'string' && L.b.is(q) && L.age(q) > 13 && L.home(q) !== L.home(me)), // prettier-ignore
      q = near.includes(life.s.beside) ? life.s.beside : near.filter(q => L.feel(q, me) > -0.1).sort((a, b) => +L.fits(me, b) - +L.fits(me, a) || L.feel(b, me) - L.feel(a, me))[0]; // prettier-ignore
    for (const p of near) L.shift(p, me, 0.03);
    if (!q) return g.shell.hint('You dance, and nobody minds how.', 5);
    const N = L.b.get(q).name;
    if (L.fits(me, q)) L.calls(q);
    L.shift(q, me, 0.08, null, 0.03);
    g.shell.hint(L.fits(me, q) ? `${N} dances across from you, and does not look away.` : `${N} claps, and is dancing too before long.`, 6); // prettier-ignore
  }
  #stops() {
    this.dance = 0;
    if (this.g.one.act?.name === 'dance-simple') this.g.one.act = null;
  }
  // What is heard at the table, in the order in which it happened: the tail of the day's feast in the record.
  #said() {
    const f = this.feast,
      { L, me } = this.life,
      { said } = this.g.village;
    if (!f) return [];
    const near = id => (id?.[0] === 'p' && L.home(id) === L.home(me) ? 1 : 0),
      l = f.what.map(e => L.b.get(e)).sort((a, b) => b.w + near(b.by) + near(b.to) - a.w - near(a.by) - near(a.to)), // prettier-ignore
      mine = L.feasts.brought?.[L.home(me)] ?? 0,
      out = [];
    if (mine > 7) out.push('Somebody says that the best of it came from your house. Your people look at their plates, and are pleased.'); // prettier-ignore
    else if (mine < 1) out.push('Somebody asks what your house has brought. Nobody answers.');
    const q = this.life.s.beside;
    if (q && f.who.includes(q)) out.push(`${L.b.get(q).name} has found the place beside you, and pushes the bread across before you ask for it.`); // prettier-ignore
    return [...out, ...l.map(e => `${up(said.what(null, e))}.`)].slice(0, 9);
  }
  // In walking.js: whoever sits does not walk, and gets up if they go on trying to.
  seated(dt, want) {
    if (!this.at) return false;
    this.push = Math.hypot(want.x, want.z) > 0.5 ? this.push + dt : 0;
    if (this.push > 0.35) this.rise();
    return true;
  }
  update(dt, playing) {
    const { g, t } = this;
    if (!playing) return;
    if (this.dance > 0 && (Math.hypot(g.body.vx, g.body.vz) > 0.6 || (this.dance -= dt) <= 0)) this.#stops();
    const f = this.feast;
    if (!f) {
      if (this.at) this.rise();
      return;
    }
    if (t >= DUSK && t < LATE && !this.at && g.village.within(g.st.x, g.st.z) === f.place) this.#dusk();
    if (t > LATE - 0.005 && t < LATE + 0.03 && !this.s.late && g.village.within(g.st.x, g.st.z) === f.place) {
      this.s.late = true;
      g.shell.hint('The fire burns down, and they go home one after the other. Your own bed is where it always is.', 8); // prettier-ignore
    }
    if (!this.s.called && !this.at && t > FROM && t < OVER - 0.05 && g.village.within(g.st.x, g.st.z, 300) === f.place) { // prettier-ignore
      this.s.called = true;
      g.shell.hint(`The sun is high, and everybody is going to the tables. Your place is between your own people.`, 8); // prettier-ignore
    }
    if (!this.at) return;
    g.body.vx = g.body.vz = 0;
    if (t >= OVER) {
      this.rise();
      return g.shell.hint('They get up, one after the other. When it is dark there will be a fire.', 7);
    }
    const l = this.#said();
    if (this.s.told < l.length && (this.next -= dt) < 0) {
      g.shell.hint(l[this.s.told++], 7);
      this.next = PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]);
    }
  }
}

// Loads that go through a city with a donkey: hay, grain, firewood and casks on a small cart behind it, iron, charcoal and bread in its baskets.
// What is sent where, and who takes it, is settled elsewhere (base/workshops.js for the city's own carriers). Here the donkey follows whoever that
// is through the streets, waits where they stop, and stays with them, empty, until nobody is looking.
//
// Anybody may add to `who`: functions that give [{ id, what, due, full, at(o), up(x, z) }], those who have a load to take today: what it is, whether it is
// still to come or on its way (due) and already on the cart (full), where they are now ({ x, z, yaw, go, hid if they are indoors }), and the ground. has(id) says whether a donkey is with them, so that they carry nothing themselves.

const CART = new Set(['hay', 'grain', 'wood', 'casks']),
  NEAR = 130, // from how far off anybody looks
  LEAD = 1.65, // how far behind whoever leads it its middle is
  POLE = 1.65, // from there to the middle of the cart
  GAP = 2.3, // and how close the next donkey comes to the middle of whatever goes before it
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);

// How much room there is before a donkey, 0 none to 1 enough, for those on the same way: two who set out together go one behind the other, not through each other.
export function room(b, all) {
  const fx = -Math.sin(b.yaw),
    fz = -Math.cos(b.yaw);
  let k = 1;
  for (const a of all) {
    if (a === b || Math.abs(wrap(a.yaw - b.yaw)) > 1 || (a.x - b.x) * fx + (a.z - b.z) * fz <= 0) continue;
    for (const q of a.cart ? [a, a.cart] : [a])
      k = Math.min(k, Math.max(0, (Math.hypot(q.x - b.x, q.z - b.z) - GAP) / 0.8));
  }
  return k;
}
// b, a donkey { x, z, yaw, cart: { x, z, yaw } or null }, goes after p, and the cart is dragged after it. free: how much room it has to do so, 0 to 1.
export function follow(b, p, dt, free = 1) {
  const dx = p.x - b.x,
    dz = p.z - b.z,
    d = Math.hypot(dx, dz);
  if (d > 12) return set(b, p);
  if (d > LEAD) {
    const v = Math.min((d - LEAD) * 4, (p.go || 0) * 1.4 + 0.8) * free,
      turn = wrap(Math.atan2(-dx, -dz) - b.yaw);
    b.yaw += turn * (1 - Math.exp(-dt * (1 + 3 * v)));
    const go = Math.min(v * dt, d - LEAD);
    b.x += (dx / d) * go;
    b.z += (dz / d) * go;
  }
  if (b.cart) drag(b);
}
function drag({ x, z, cart: c }) {
  const dx = x - c.x,
    dz = z - c.z,
    d = Math.hypot(dx, dz) || 1;
  c.yaw = Math.atan2(-dx, -dz);
  c.x = x - (dx / d) * POLE;
  c.z = z - (dz / d) * POLE;
}
// Behind them, where they have come from.
export function set(b, p) {
  const s = Math.sin(p.yaw ?? 0),
    c = Math.cos(p.yaw ?? 0);
  b.yaw = p.yaw ?? 0;
  b.x = p.x + s * LEAD;
  b.z = p.z + c * LEAD;
  if (b.cart) Object.assign(b.cart, { x: b.x + s * POLE, z: b.z + c * POLE, yaw: b.yaw });
}

// How far beside their way somebody of a city is drawn just now (base/weave.js).
export const swerves = (city, m) => (m && city.people?.weave?.aside(city.world.tag * 1e5 + m.p.id)) || [0, 0];

export class Haulage {
  carts = []; // for homes.js, which draws them
  who = [];
  #with = new Map();
  #t = 0;
  constructor(g) {
    this.g = g;
    for (const c of g.cities)
      this.who.push(
        () => this.#carriers(c),
        () => c.street?.hauls() ?? [],
      );
    g.yard.teams.push(() => [...this.#with.values()].filter(b => b.near).map(b => b.beast));
  }
  // The city's own: those who have something to fetch today, from the morning on.
  #carriers(city) {
    const W = city.places.works,
      l = [],
      up = (x, z) => city.up(x, z);
    if (!W || !city.built || city.asleep) return l;
    for (const q of W.w.loads) {
      const m = city.folk[q.by];
      if (!m || m.p.dead || l.some(o => o.id === `${city.name} ${q.by}`)) continue;
      l.push({
        id: `${city.name} ${q.by}`,
        what: q.what,
        due: true,
        full: !!q.taken,
        up,
        at: o => city.where(m, city.now, o),
      });
    }
    // and those who still have a donkey with them
    for (const [id, b] of this.#with) {
      const [name, i] = id.split(' ');
      if (name === city.name && city.folk[i] && !city.folk[i].p.dead && !l.some(o => o.id === id))
        l.push({
          id,
          what: b.what,
          due: false,
          full: false,
          up,
          at: o => city.where(city.folk[i], city.now, o),
        });
    }
    for (const q of l) q.beside = () => swerves(city, city.folk[q.id.split(' ')[1]]);
    return l;
  }
  // What people walk round: donkeys and their carts.
  get about() {
    const l = [];
    // two rounds for each: a donkey is three times as long as it is wide
    const put = (id, b, half, r) => {
      const sx = Math.sin(b.yaw) * half,
        sz = Math.cos(b.yaw) * half;
      l.push({ id: `${id} a`, x: b.x - sx, z: b.z - sz, r, beast: true }, { id: `${id} b`, x: b.x + sx, z: b.z + sz, r, beast: true }); // prettier-ignore
    };
    for (const [id, b] of this.#with)
      if (b.near) {
        put(`haul ${id}`, b, 0.5, 0.42);
        if (b.cart) put(`load ${id}`, b.cart, 0.4, 0.65);
      }
    return l;
  }
  has(id) {
    return this.#with.has(id);
  }
  update(dt) {
    const { g } = this,
      { st } = g,
      stay = new Set();
    for (const f of this.who)
      for (const q of f()) {
        const p = q.at((this.o ??= {})),
          [dx, dz] = q.beside?.() ?? [0, 0],
          far = Math.hypot(p.x - st.x, p.z - st.z);
        // it goes after them where they are seen, and with them round whoever is in the way
        p.x += dx;
        p.z += dz;
        let b = this.#with.get(q.id);
        if (!b) {
          // it is there before anybody comes, and does not appear out of the air
          if (p.hid || !q.due || (far < 50 && this.#t > 1)) continue;
          const cart = CART.has(q.what) ? { x: 0, z: 0, yaw: 0 } : null;
          this.#with.set(q.id, (b = { x: 0, z: 0, yaw: 0, cart, what: q.what }));
          set(b, p);
          // not where another one stands already
          const all = [...this.#with.values()].filter(a => a !== b);
          for (
            let i = 1;
            i < 6 &&
            all.some(
              a =>
                Math.min(
                  ...[b, b.cart ?? b].flatMap(m =>
                    [a, a.cart ?? a].map(q => Math.hypot(m.x - q.x, m.z - q.z)),
                  ),
                ) < GAP,
            );
            i++
          )
            // prettier-ignore
            set(b, { x: p.x + Math.sin(p.yaw ?? 0) * 1.6 * i, z: p.z + Math.cos(p.yaw ?? 0) * 1.6 * i, yaw: p.yaw });
        }
        const from = Math.hypot(b.x - st.x, b.z - st.z);
        if (!q.due && from > 60) continue; // done, and out of sight
        stay.add(q.id);
        b.near = from < NEAR;
        if (p.hid) {
          if (from > 60) set(b, p);
        } else follow(b, p, dt, room(b, this.#with.values()));
        b.beast = { id: `haul ${q.id}`, x: b.x, y: q.up(b.x, b.z), z: b.z, yaw: b.yaw, gear: b.cart ? 'collar' : 'pack', rest: !p.go }; // prettier-ignore
        if (b.cart) Object.assign(b.cart, { y: q.up(b.cart.x, b.cart.z), empty: !q.full });
      }
    for (const id of this.#with.keys()) if (!stay.has(id)) this.#with.delete(id);
    this.#t += dt;
    this.carts = [...this.#with.values()].filter(b => b.cart && b.near).map(b => b.cart);
  }
}

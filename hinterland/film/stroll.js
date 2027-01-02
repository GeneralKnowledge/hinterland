// A walk down a full street of a city at its busiest, behind whoever plays and then through their own eyes: who carries what, and whether any two look alike.
//   node hinterland/tools/film.mjs stroll look=3 only=behind,eyes
// Nobody is put there: it is the street's own people on an ordinary market day (js/street/).
import { WEEK, COUNT, BEGIN } from '../js/street/rules.js';
import { lived } from './street.js';

const PACE = 1.25,
  CARTS = ['hay', 'grain', 'wood', 'casks'],
  market = d => d % 2 !== 0 && d % WEEK !== COUNT;
// u: the moment of the street's day; start: metres along it; side: metres beside its middle; dir: 1 or -1, which way
const stroll = (
  name,
  { city = 1, u = 0.36, start, side = 0.9, dir = 1, seconds = 12, busy, cart, packs, cam, ...more },
) => {
  let L, f, at0;
  const at = d => {
      const [x, z] = L.along.at(start + dir * d, side * dir);
      return [L.city.at.x + x, L.city.at.z + z];
    },
    // in the frame of `from`
    here = d => {
      const [x, z] = at(d),
        a = x - f.x,
        b = z - f.z;
      return [a * Math.cos(f.yaw) - b * Math.sin(f.yaw), a * Math.sin(f.yaw) + b * Math.cos(f.yaw)];
    },
    up = (d, h) => {
      const [x, z] = at(d);
      return h + L.city.up(x, z) - f.y;
    };
  return {
    name,
    seconds,
    sky: 'clear',
    grade: 'plain',
    stop: 11,
    hand: 0.12,
    ease: 'even',
    from(g) {
      L = g.cities[city].street;
      const { st } = g,
        off = g.date() - st.T;
      if (!L.today) {
        const [x, z] = L.along.at(60).map((v, i) => v + [L.city.at.x, L.city.at.z][i]);
        g.visit({ x, z, yaw: 0, pitch: 0 });
        while (!L.city.built) L.city.tend(0, true);
        L.tend(true);
      }
      let d = Math.floor(L.street.now) + 1;
      while (!market(d)) d++;
      st.T = d + 0.0005 - 1 + BEGIN - off;
      lived(g, L);
      // busy: wherever in that morning and along that street most can be seen who carry something, and with cart: a cart among them, or with packs as well a donkey that carries it on its back
      if (busy) {
        let best;
        const S = L.along.long;
        // the world goes only forwards, so it is the first moment that is good enough, not the best of them
        look: for (let n = 0; n < 10; n++)
          for (let v = 0.24; v < 0.5; v += 0.015) {
            st.T = d + n + v - 1 + BEGIN - off;
            lived(g, L);
            const l = [];
            L.each(({ id }, o) => {
              if (o.hid) return;
              const [aside, s] = L.along.near(o.x - L.city.at.x, o.z - L.city.at.z);
              if (aside < 3.5) l.push([s, o.gear >= 0 || o.load || o.act === 'tray' ? 1 : 0.25, id]);
            });
            for (const { at: a } of Object.values(L.street.s.stalls))
              l.push([L.along.near(a[0], a[1])[1], -1]);
            for (const q of L.hauls()) {
              if (!q.full || CARTS.includes(q.what) === !!packs) continue;
              const o = q.at({}),
                [aside, s] = L.along.near(o.x - L.city.at.x, o.z - L.city.at.z);
              if (o.go && !o.hid && aside < 2.2) l.push([s, 9]);
            }
            if (v < 0.25) console.error(`day ${d + n}: ${l.length} in the street, ${l.filter(e => e[1] === 1).length} with something`); // prettier-ignore
            best = -9;
            for (let s = 25; s < S - 25; s += 3)
              for (const way of [1, -1]) {
                let sum = 0;
                for (const [q, w] of l) {
                  const ahead = (q - s) * way;
                  if (ahead > -4 && ahead < 2.5 && w > 0 && w < 9) sum -= 1.5;
                  else if (w < 0)
                    sum -= ahead > -4 && ahead < 7 ? 6 : 0; // a stall in the way
                  else if (ahead > (w === 9 ? 5 : 2.5) && ahead < (w === 9 ? 10 : 20))
                    sum += w === 9 ? (cart ? 9 : 2) : w * (1.3 - ahead / 20);
                }
                if (sum > best) [best, at0] = [sum, [d + n, v, s, way]];
              }
            if (best > busy) break look;
          }
        [d, u, start, dir] = at0;
        console.error(`day ${d}, ${u.toFixed(2)}, ${start} m, ${dir}: ${best.toFixed(1)}`);
      }
      const T = d + u - 1 + BEGIN - off;
      this.T = [T, T + seconds / L.city.secs];
      this.day = 0;
      st.T = T;
      lived(g, L);
      // whoever leads a donkey has it with them already: it never comes out of the air beside somebody
      const { x: wasX } = st;
      st.x += 900;
      g.haulage.update(0);
      st.x = wasX;
      const [x, z] = at(0),
        [X, Z] = at(1);
      return (f = { x, z, y: L.city.up(x, z), yaw: Math.atan2(x - X, z - Z) });
    },
    ...(more.who && { walk: () => Array.from({ length: 30 }, (_, i) => here(i * 1.5)), pace: PACE }),
    cam: () =>
      Array.from({ length: 9 }, (_, i) => {
        const d = (i / 8) * seconds * PACE;
        const [x, z] = here(d + cam.back),
          [X, Z] = here(d + cam.back + cam.ahead);
        return { at: [x, up(d + cam.back, cam.up), z], look: [X, up(d + cam.back + cam.ahead, cam.at), Z], fov: cam.fov }; // prettier-ignore
      }),
    ...more,
  };
};
const BEHIND = { back: -3.6, ahead: 9, up: 2.1, at: 1.35, fov: 46 },
  EYES = { back: 0, ahead: 9, up: 1.66, at: 1.45, fov: 52 };
const HIGH = { back: 0, ahead: 8, up: 2.3, at: 1.2, fov: 54 };
export const shots = [
  stroll('busy', { busy: 9, seconds: 8, side: 0.4, cam: EYES }),
  stroll('cart', { busy: 13, cart: true, seconds: 8, side: 0.9, cam: HIGH }),
  stroll('packs', { busy: 11, cart: true, packs: true, seconds: 8, side: 1.3, cam: EYES }),
  stroll('cart-behind', { busy: 13, cart: true, seconds: 8, side: -0.2, who: true, cam: BEHIND }),
  stroll('behind', { start: 40, who: true, cam: BEHIND }),
  stroll('eyes', { start: 70, dir: -1, side: 0.3, cam: EYES }),
];
export const cut = { in: 0.3, out: 0.5 };

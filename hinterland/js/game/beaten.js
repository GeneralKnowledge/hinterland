// Fighting, and being laid out: who takes what, where one wakes, and what is said about it.
import { FRAG } from 'base/glsl.js';
import { Fight } from 'base/fight.js';
import { ARMS, AXE, SPEAR, MACE } from 'base/arms.js';
import { GEAR, WEAR } from 'base/crowd.js';
import { disarm, strip } from '../wares.js';
import { most, ERG, ASHLAR, VERDURE, WEALD } from '../lands.js';

const WAKE = {
  [ERG]: 'You wake in the sand.',
  [ASHLAR]: 'You wake in the sand. Whoever it was has lost interest.',
  [VERDURE]: 'You wake in the long grass. Somebody dragged you out here.',
  [WEALD]: 'You wake among the ferns. Somebody has dragged you off the path and left you.',
};

export function beaten(g) {
  const { stage, st, one, sound, crowd, roads, cities, here, folk, villages, craft } = g;
  // Knocked out by the guards of a city: they are ready for the next time, they keep whatever one fought with, and it takes until the next day to be oneself again.
  const guards = o => cities.find(c => c.world === o?.world && o.p?.job === 'guard'),
    taken = () => {
      const l = [...new Set([...st.arms, st.sword])].filter(k => k && k !== AXE);
      for (const k of l) disarm(st, k);
      const had = [...l.map(k => ARMS[k].short.toLowerCase()), ...(st.shield ? ['shield'] : [])];
      st.shield = 0;
      if (st.wear) {
        strip(st, WEAR.helmet | WEAR.plates);
        had.push('armour');
      }
      return had;
    };
  // A blow too many against what was held up: it is struck out of the hand, and lies some steps away.
  const GEARS = { [SPEAR]: GEAR.spear, [MACE]: GEAR.mace };
  const slips = (o, dx, dz) => {
    const k = st.sword,
      of = crowd.list.includes(o) && g.folk().find(p => p.people.list.includes(o))?.people;
    if (!of || !k || k === AXE || st.shield || Math.random() > 0.55) return;
    disarm(st, k);
    st.sword = 0;
    const side = Math.random() < 0.5 ? -1 : 1,
      it = of.pieces.drop(o, { gear: GEARS[k] ?? GEAR.sword }, [st.x, st.y + 1.2, st.z], [dx * 1.5 + dz * side * 1.6, 2.4, dz * 1.5 - dx * side * 1.6]); // prettier-ignore
    it.own = k;
    sound.clang(0.8);
    g.shell.hint(`Your ${ARMS[k].short.toLowerCase()} is struck out of your hand.`, 3);
  };
  // Pulled out of their hand, or off their arm, by whoever had hold of it (base/grapple.js). gets: they have it now.
  const seized = (o, what, { gets, u, at }) => {
    const k = st.sword,
      of = g.folk().find(p => p.people.list.some(q => q.id === o.id))?.people,
      from = at ?? [st.x, st.y + 1.1, st.z],
      way = [u[0] * 2.4, 1.6, u[1] * 2.4];
    if (what === 'shield') {
      st.shield = 0;
      of?.pieces.drop(o, { wear: WEAR.shield }, from, way);
      g.shell.hint('Your shield is torn off your arm.', 3);
      return;
    }
    if (!k || k === AXE) return;
    disarm(st, k);
    st.sword = 0;
    if (!gets && of) of.pieces.drop(o, { gear: GEARS[k] ?? GEAR.sword }, from, way).own = k;
    g.shell.hint(`Your ${ARMS[k].short.toLowerCase()} is pulled out of your hand${gets ? ', and now they have it' : ''}.`, 3); // prettier-ignore
  };
  // Their own shield, let go of: it lies there like anybody else's, with the spears that were too much for it.
  const NOBODY = { p: { id: -1 }, folk: 0, tone: 0.5, hood: 0, build: 0, tall: 1 };
  const sheds = () => {
    const { people } = folk().find(p => here(p)) ?? {};
    if (!people) return;
    const yaw = st.first ? st.yaw : one.yaw,
      [x, z] = [-Math.sin(yaw), -Math.cos(yaw)],
      it = people.pieces.drop(NOBODY, { wear: WEAR.shield }, [st.x + 0.4 * x + 0.3 * z, st.y + 1, st.z + 0.4 * z - 0.3 * x], [1.2 * x + z, 0.8, 1.2 * z - x]); // prettier-ignore
    it.broken = it.keeps = fight.burden >= 0.5;
    // the face of it looks along -x there, and along z in the hand
    stage.stuck?.drops('shield', it, people.pieces, ([a, b, c]) => [-c, b, a]);
  };
  const fight = new Fight(stage, crowd, st, one, {
    frag: FRAG,
    sound,
    hint: (...a) => g.shell.hint(...a),
    stops: (x, y, z) => g.solidAt(x, y, z),
    onOut: o => {
      const c = guards(o);
      if (c) {
        c.garrison.won();
        st.weak = st.T + 0.6;
      }
      return (o?.world?.out ?? g.law.takes(o))
        ? g.shell.blink(o?.world?.out ?? g.law.takes(o))
        : g.shell.blink(() => {
            // whoever did it takes what they want and leaves
            st.T += 0.35 + 0.3 * Math.random();
            const by = guards(o),
              lost = by ? taken() : [];
            if (!by && st.sword && st.sword !== AXE && Math.random() < 0.6) {
              lost.push(ARMS[st.sword].short.toLowerCase());
              disarm(st, st.sword);
            }
            if (!by && st.shield && Math.random() < 0.3) {
              st.shield = 0;
              lost.push('shield');
            }
            if (!by && st.wear && Math.random() < 0.4) {
              strip(st, WEAR.helmet | WEAR.plates);
              lost.push('armour');
            }
            g.horses.lost();
            const words = !o?.says && (g.encounters.beaten(o) ?? g.wild.beaten(o) ?? roads.beaten(o));
            for (const p of folk()) p.advance();
            fight.wake();
            const h = villages().reduce(
                (a, b) =>
                  !a || Math.hypot(b.x - st.x, b.z - st.z) < Math.hypot(a.x - st.x, a.z - st.z) ? b : a,
                null,
              ),
              a = h && Math.hypot(h.x - st.x, h.z - st.z) < 110 ? Math.atan2(st.x - h.x, st.z - h.z) : null,
              r = Math.random() * 6.283,
              gate = cities
                .filter(here)
                .map(c => c.outside(st.x, st.z))
                .find(Boolean);
            g.visit(
              gate ??
                (a === null
                  ? { x: st.x + Math.sin(r) * 60, z: st.z + Math.cos(r) * 60, yaw: r, pitch: 0 }
                  : { x: h.x + Math.sin(a) * 118, z: h.z + Math.cos(a) * 118, yaw: a + Math.PI, pitch: 0 }),
            );
            g.shell.hint(
              o?.says
                ? o.says
                : gate
                  ? `You wake outside the gate, in the dust. ${lost.length && by ? `The guards have kept your ${lost.length > 1 ? `${lost.slice(0, -1).join(', ')} and ${lost.at(-1)}` : lost[0]}, and there are more of them on the wall.` : 'Nobody has come to help you up.'}`
                  : words
                    ? `You wake where they left you. ${words}`
                    : lost.length
                      ? `${WAKE[most(st.x, st.z)].split('.')[0]}. Your ${lost.join(' and ')} ${lost.length > 1 ? 'are' : 'is'} gone.`
                      : o?.world?.kin(o.p) === 'machine'
                        ? 'You wake where you fell. You have been put down neatly, with your hands folded.'
                        : WAKE[most(st.x, st.z)],
              7,
            );
          });
    },
  });
  fight.mends = () => g.wants.mends * g.sores.mends;
  fight.slow = () => g.wants.arms * g.sores.arms;
  fight.onSore = (...a) => g.sores.hurt(...a);
  fight.most = () => (st.T < (st.weak ?? -1) ? 0.6 : 1);

  fight.onAir = (yaw, hands, more) => craft.chop(yaw, hands, more);
  fight.onBeaten = slips;
  fight.onSeized = seized;
  fight.onShed = sheds;
  let told = 0;
  fight.onHeavy = () => {
    if (told++ < 3) g.shell.hint('A spear hangs in your shield and drags it down. Pull it out when you can, or let the shield go.', 6); // prettier-ignore
  };
  fight.onShot = (mark, hit, kept) => g.quarry?.shot(mark, hit, kept);
  return { fight };
}

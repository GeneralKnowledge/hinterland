// Whatever lies or stands within reach, and the one button that does something with it; and the other that builds.
import { GEAR, WEAR } from 'base/crowd.js';
import { ARMS, SWORD, SPEAR, MACE, DARTS, SHEAF } from 'base/arms.js';
import { ICON } from '../life.js';
import { CLOTHES, arm, dress, owns, cloakLike } from '../wares.js';

const LABEL = {
  sword: 'Take the sword',
  spear: 'Take the spear',
  helmet: 'Take the helmet',
  armour: 'Take the armour',
};
// Which of ARMS it is that somebody has let fall.
const FELL = { [GEAR.sword]: SWORD, [GEAR.spear]: SPEAR, [GEAR.mace]: MACE };

const MAKE = {
  fire: 'Light a fire',
  tent: 'Pitch your tent',
  whittle: 'Whittle',
  any: 'Build',
  binds: 'Bind it up',
  crutch: 'Cut a crutch',
};
export function taking(g) {
  const { stage, st, sound, sands, woods, roads, cities, here, inside, crowd, craft, errands } = g;
  let hand = null,
    grasp = 0; // how long until the next look round
  function within(dt) {
    if (g.flight.on) return;
    if ((grasp -= dt) > 0) return;
    grasp = 0.2;
    hand = null;
    if (g.journal.sight) {
      // a sheet of paper is held up, and that takes both of them
      for (const k of ['block', 'swap', 'push']) g.shell.offer(k, null);
      hand = { kind: 'do', label: 'Draw this', act: () => g.journal.draw() };
      g.shell.offer('take', hand.label);
      return g.shell.offer('make', 'Put it away');
    }
    const sets = g.ownroom.offers();
    if (sets) {
      // both hands are full of something that is to stand somewhere
      for (const k of ['block', 'swap']) g.shell.offer(k, null);
      hand = { kind: 'do', label: sets.take, act: () => g.ownroom.sets() };
      for (const k in sets) g.shell.offer(k, sets[k]);
      return;
    }
    const { shot } = ARMS[st.sword];
    if (st.savage) {
      // hands and teeth: nothing that was made is of any use
      for (const k of ['block', 'swap', 'push']) g.shell.offer(k, null);
      const [o] = [...g.wild.hands(st), ...(g.needs?.troubled.found(st) ?? [])].sort((a, b) => a.d - b.d);
      hand = o ? { kind: 'do', ...o } : null;
      g.shell.offer('take', o?.label ?? null);
      return g.shell.offer('make', 'Howl');
    }
    g.shell.offer('block', shot && !shot.throws ? null : g.fight.burden >= 1 ? 'Let go' : 'Block');
    // what one would hold next
    const l = [...st.arms].sort((a, b) => a - b),
      next = l[(l.indexOf(st.sword) + 1) % l.length] ?? 0;
    g.shell.offer('swap', l.length > 1 && !g.life.aboard ? ARMS[next].short : null, ICON[next]);
    const { on, beside } = g.horses;
    g.shell.offer(
      'push',
      on
        ? on.fear > 0.2
          ? 'Calm it'
          : null
        : !g.life.aboard && g.fight.shovable()
          ? 'Push'
          : beside
            ? 'See to it'
            : null,
    );
    if (inside()) {
      const toil = g.vale.rooms.now?.club?.toil;
      g.shell.offer('strike', toil ? toil.word : 'Strike', toil?.word ? 'hook' : ICON[st.sword]);
      if (g.vale.rooms.now?.club?.boxing) {
        g.shell.offer('block', 'Cover up');
        g.shell.offer('swap', null);
        g.shell.offer('push', 'Swing');
        g.shell.offer('make', null);
      } else if (toil) for (const k of ['block', 'swap', 'push', 'make']) g.shell.offer(k, null);
      // whoever lives in a cave can be spoken to there
      const club = g.vale.rooms.now?.club, // or in a cellar behind a pub
        [o] = (club?.within(st) ?? (g.caves.lodgers.now ? g.outcasts.hands(st) : [])).sort(
          (a, b) => a.d - b.d,
        );
      hand = o ? { kind: 'do', ...o } : null;
      return g.shell.offer('take', o?.label ?? null);
    }
    const want = k =>
      k === 'sword'
        ? !st.arms.includes(SWORD)
        : k === 'spear'
          ? !st.arms.includes(SPEAR)
          : k === 'helmet'
            ? !owns(st, WEAR.helmet)
            : k === 'armour'
              ? !owns(st, WEAR.plates)
              : false;
    let best = 2.4;
    for (const { things } of [sands, woods].filter(here))
      for (const o of things.near(st.x, st.z, 2.4))
        if (o.can && want(o.can)) {
          const d = Math.hypot(o.x - st.x, o.z - st.z);
          if (d < best) {
            best = d;
            hand = { kind: o.can, act: () => things.take(o) };
          }
        }
    for (const l of crowd.lying) {
      if (l.how.bare) continue;
      const d = Math.hypot(l.x - st.x, l.z - st.z),
        h = l.how,
        k =
          want('sword') && h.gear === GEAR.sword
            ? 'sword'
            : want('spear') && h.gear === GEAR.spear
              ? 'spear'
              : want('armour') && h.wear & WEAR.plates
                ? 'armour'
                : want('helmet') && h.wear & WEAR.helmet
                  ? 'helmet'
                  : null;
      if (k && d < best) {
        best = d;
        hand = {
          kind: k,
          act: () => {
            if (k === 'sword' || k === 'spear') h.gear = GEAR.none;
            else h.wear -= k === 'helmet' ? WEAR.helmet : WEAR.plates;
            l.of.people.laid?.again(l);
          },
        };
      } else if (!k && d < best) {
        // nothing better: what they wore, if one has none like it
        const dye = l.of.homes?.U?.uFolk?.value[h.folk],
          id = dye && cloakLike(dye);
        if (!id || st.closet.cloak.includes(id)) continue;
        best = d;
        hand = {
          kind: 'do',
          label: `Take ${CLOTHES.cloak[id].name}`,
          act: () => {
            l.how.bare = true;
            dress(st, 'cloak', id);
          },
        };
      }
    }
    // what was struck out of a hand, one's own too
    for (const { of, it } of crowd.dropped) {
      const d = Math.hypot(it.x - st.x, it.z - st.z) - (it.own ? 0.6 : 0),
        k = it.own ?? FELL[it.gear];
      if (d >= best || (it.wear ? st.shield : !k || st.arms.includes(k))) continue;
      best = d;
      hand = {
        kind: 'do',
        label: it.wear ? 'Take the shield' : `Take ${it.own ? 'your' : 'the'} ${ARMS[k].short.toLowerCase()}`,
        act: () => {
          if (!of.take(it)) return;
          sound.clang(0.4);
          if (it.wear) ((st.shield = 1), stage.stuck?.bares(it));
          else arm(st, k);
        },
      };
    }
    // a throwing spear that stands or lies about, or is stuck in a shield that does
    const store = stage.stuck,
      dart = (st.arms.includes(DARTS) ? st.darts : 0) < SHEAF && store?.near('dart', st.x, st.z, Math.min(best, 1.9)); // prettier-ignore
    if (dart) {
      best = dart.d;
      hand = {
        kind: 'do',
        label: dart.o.piece ? 'Pull the spear out' : 'Take the throwing spear',
        act: () => {
          const { piece } = dart.o;
          if (!store.take(dart.o)) return;
          // the shield is of use again
          if (piece && !store.list.some(o => o.piece === piece && o.kind === 'dart')) piece.broken = piece.keeps = false; // prettier-ignore
          sound.knock?.(0.4);
          arm(st, DARTS, 1);
        },
      };
    }
    // one's own shield, with a spear in it
    if (g.fight.burden >= 0.5) {
      const fights = crowd.hunted > 0;
      best = 0.3;
      hand = {
        kind: 'do',
        label: fights ? 'Throw the shield down' : 'Pull the spear out of your shield',
        act: () => {
          if (fights) return g.fight.sheds();
          const n = g.fight.frees();
          if (st.arms.includes(DARTS) || n) arm(st, DARTS, n);
        },
      };
    }
    for (const o of [
      ...roads.hands(st),
      ...g.indoors.hands(st),
      ...g.salvage.hands(st),
      ...g.lying.hands(st),
      ...cities.filter(here).flatMap(c => c.hands(st)),
      ...craft.hands(st, g.facing()),
      ...g.ownroom.hands(st),
      ...g.cabinet.hands(st),
      ...g.wants.hands(st),
      ...g.traps.hands(st),
      ...g.angling.hands(st),
      ...g.skins.hands(st),
      ...g.hound.hands(st),
      ...g.horses.hands(st),
      ...g.evening.hands(st),
      ...g.artists.hands(st),
      ...g.papermaps.hands(st),
      ...g.bounties.hands(st),
      ...g.brothers.hands(st),
      ...g.along.hands(st),
      ...g.finds.hands(st),
      ...g.quarry.hands(st),
      ...g.drives.hands(st),
      ...errands.hands(st),
      ...g.life.hands(st),
      ...g.letters.hands(st),
      ...g.offices.hands(st),
      ...g.village.hands(st),
      ...g.law.hands(st),
      ...g.thieving.hands(st),
      ...g.waifs.hands(st),
      ...g.corners.hands(st),
      ...g.company.hands(st),
      ...g.outcasts.hands(st),
      ...g.healing.brews(st),
      ...g.farms.hands(st),
      ...(here(g.edge)
        ? [
            ...g.healing.hands(st),
            ...g.edge.hands(st),
            ...g.churchyard.hands(st),
            ...g.fields.hands(st),
            ...g.fallen.hands(st),
          ]
        : []),
      ...g.creed.hands(st),
      ...g.yard.hands(st),
      ...g.wild.hands(st),
      ...g.bees.hands(st),
    ])
      if (o.d < best) {
        best = o.d;
        hand = { kind: 'do', label: o.label, act: o.act, stay: o.stay };
      }
    if (g.ownroom.here) g.shell.offer('make', 'Furnish');
    else
      g.shell.offer(
        'make',
        !g.life.aboard && !g.life.now?.early && !crowd.hunted && !g.traps.carve.on && MAKE[making()],
      );
    g.shell.offer('take', hand && (hand.label ?? LABEL[hand.kind]));
  }
  // What the Build button does: after dark a fire at once, the tent beside one, or something for the hands; by day whatever there is wood for.
  function making() {
    const wood = st.bag.wood > 0,
      sore = g.sores.does; // a strip of the shirt, a forked branch
    if (sore) return sore;
    if (craft.dark() <= 0.4) return wood || st.tent ? 'any' : null;
    if (wood && craft.fire(st.x, st.z) > 11) return 'fire';
    return st.tent ? 'tent' : wood && g.traps.byFire() ? 'whittle' : null;
  }
  function make() {
    if (g.journal.sight) return g.journal.lower();
    if (st.savage) return g.wild.call();
    if (g.ownroom.carry) return g.ownroom.drops();
    if (g.ownroom.here) return g.shell.aside(g.ownroom.page);
    const what = making();
    if (!what) return;
    if (what === 'binds' || what === 'crutch') return g.sores.act(what);
    if (what === 'whittle') return g.traps.open();
    if (what !== 'any') {
      const p = craft.plans().find(q => q.kind === what);
      return p.why ? g.shell.hint(p.why, 4) : p.act();
    }
    g.shell.aside(g.plans);
  }
  function pick() {
    if (!hand) return;
    hand.act();
    if (hand.stay) return;
    if (hand.kind === 'do') {
      hand = null;
      grasp = 0;
      return g.shell.offer('take', null);
    }
    sound.clang(0.4);
    if (hand.kind === 'sword') arm(st, SWORD);
    else if (hand.kind === 'spear') arm(st, SPEAR);
    else st.wear |= hand.kind === 'helmet' ? WEAR.helmet : WEAR.plates;
    hand = null;
    grasp = 0;
    g.shell.offer('take', null);
  }
  return { within, make, pick };
}

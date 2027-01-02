// Whoever is on the roads, or lying beside them: the trade of the whole map (base/trade.js) where it can be seen, met, helped and robbed.
// Trade says who is where and what they want; here they get bodies, and what is done to them goes back to it. Camps, broken carts
// and what the traveller has built are drawn here too (base/works.js), because they belong to no village.
import { Minds } from './minds.js';
import { deck } from './bridges.js';
import { Part } from './part.js';
import { Homes } from 'base/homes.js';
import { People } from 'base/people.js';
import { GEAR } from 'base/crowd.js';
import { Team } from 'base/team.js';
import { cartAt, LEADS, LONG } from 'base/carts.js';
import { Trade, TIERS, RANKS, GOODS } from 'base/trade.js';
import { Works } from 'base/works.js';
import { bearing, YEAR } from 'base/world.js';
import { drought, dry, crop, wet } from 'base/climate.js';
import { about, hash } from 'base/random.js';
import { net } from './roads.js';
import { shares, WEALD } from './lands.js';
import { told, because } from './told.js';
import { Wrecks } from './wrecks.js';
import { Hurts } from './borne.js';
import { because as camped, camps, doings, fires as campfires, packing, tents } from './bivouac.js';
import { says } from 'base/ordinary.js';
import { clad } from 'base/camps.js';
import { lies } from 'base/borne.js';
import { LOAD as KIT, TRADE } from './customs/strangers.js';
import { Faceoff } from './faceoff.js';
import { Besieged, stumps } from './besieged.js';

const { hypot } = Math,
  SEEN = 250,
  DEF = {
    throne: { name: 'the Throne of Meridian', throne: true, wants: { rule: 1 }, arms: 0.9, dye: 13, sign: 4 },
    free: {
      name: 'the Commons of Hartholm',
      commons: true,
      wants: { free: 1, rule: 0.2 },
      arms: 0.75,
      dye: 2,
      sign: 6,
    },
    gang: {
      name: 'people who live off the road',
      sort: 'outlaw',
      taker: true,
      wants: { apart: true },
      arms: 0.2,
      dye: 8,
      sign: 3,
      hoods: true,
    },
  };
const LOAD = { food: 'grain', wood: 'timber', iron: 'iron', wares: 'cloth and pots', wool: 'wool' },
  any = (l, a, b) => l[Math.floor(hash(a, b, 971) * l.length)];
export const WEIGHT = { food: 'food', wood: 'wood', coin: 'coin' };
// Which carts a donkey pulls: seven in ten, and one's own only when one has a donkey for it (p.beast).
export const pulls = p => p.beast ?? (!p.own && hash(p.id, 3, 977) < 0.7);
export class Wayfarers extends Part {
  constructor(g, { day }) {
    super();
    this.g = g;
    this.secs = day;
    this.name = 'roads';
    const stage = (this.stage = g.stage.part());
    this.eye = stage.eye;
    this.set = net();
    this.bodies = new Map();
    this.busy = new Map();
    this.camps = new Map();
    this.faces = []; // two armies that settle it with one fight (faceoff.js)
    const you = {},
      world = (this.world = {
        tag: 921,
        s: {
          people: {},
          folks: {
            throne: { leader: null, regard: {} },
            free: { leader: null, regard: {} },
            gang: { leader: null, regard: {} },
          },
          parties: [],
          log: [],
          marks: [],
          places: { road: { folk: 'free', houses: 0 } },
          roads: {},
          you,
          hour: 0,
        },
        set: { folks: DEF },
        at: () => [],
        abroad: () => true,
        kin: () => 'human',
        age: p => -p.born,
        def: f => DEF[f],
        leader: () => null,
        fighters: () => [],
        own: f => you[f] ?? 0,
        you: f => this.opinion(f),
        wrong: (f, by) => {
          you[f] = Math.max(-1, Math.min(1, (you[f] ?? 0) + by));
          if (f !== 'gang') bearing.of?.done(DEF[f] ?? DEF.free, by);
        },
        // four guards whose own ruler strikes one of them: that one gives way, and the others look on
        answers: (o, who) =>
          !this.trade?.yours(o.p.folk) ? undefined : o === who && o.party?.kind !== 'cart' ? { how: 'fight', end: 9, spares: true } : o === who ? { how: 'flee' } : null, // prettier-ignore
        strike: (p, hurt) => this.#struck(p, hurt),
        talk: (o, n) => this.#say(o, n),
      });
    this.homes = new Homes(stage, {
      homes: [{ id: 'road', x: 1e7, y: 0, z: 1e7, world, fire: false, lamps: [] }],
      road: () => 99,
      sample: g.sample,
      smoke: 0.5,
    });
    this.grown = new WeakSet(); // cities whose trees have been seen to
    this.sieges = []; // armies before the gate of a city (besieged.js)
    this.up = (x, z) => {
      for (const S of this.sieges) {
        const y = S.up(x, z);
        if (y !== null) return y;
      }
      return deck(x, z, stage.clip.h(x, z));
    };
    this.people = new People(stage, this.homes, { up: this.up, clear: () => true }, { day, max: 64 });
    this.people.throwers = 0.3;
    // whoever is on the road goes by a plain number in the book; one's own soldiers have it from the court
    this.minds = new Minds(
      this.people,
      world,
      p => (!this.trade?.yours(p.folk) && this.bodies.get(p.id)?.m?.i) || null,
      () => this.trade?.lives,
    );
    this.hurts = new Hurts(this);
    this.team = new Team(this.people); // sworn brothers
    this.people.onRoused = (o, f) =>
      o.net && o.p.livery && f.mode === 'fight' && this.team.joins(f, o.net.id);
    this.people.onPlaced = (list, dt) => this.hurts.placed(list, dt);
    this.people.onDrawn = () => this.hurts.drawn();
    this.people.more = (add, now) => this.#show(add, now);
    this.people.friend = o => !!o.net?.gang && this.friendly(o.net.gang);
    this.works = new Works(this.homes, () => g.ledger, g.sample, g.sound);
    this.works.also = at => this.#standing(at);
  }
  // Those who go from village to village (customs/strangers.js).
  get strangers() {
    return this.g.edge?.customs?.strangers;
  }
  // ---- beginning, saving
  begin(seed, state) {
    this.trade = new Trade(this.set, this.g.ledger, seed, state, state ? 0 : Math.max(0, this.g.date() - 60));
    this.bodies.clear();
    this.busy.clear();
    this.hurts.clear();
    this.world.s.people = {};
    const t = this.trade;
    t.land = this.g.quarry?.living() ?? t.land; // the trees and the deer the towns live on are those one can fell and shoot
    this.wrecks = new Wrecks(this.g.ledger, t, this.g.salvage?.ways);
    if (this.g.salvage)
      Object.assign(t.lies.ways, { people: this.g.salvage.ways.people, busy: this.g.salvage.ways.busy });
    t.near = (x, z) =>
      (this.watching && Math.hypot(x - this.g.st.x, z - this.g.st.z) < SEEN) ||
      (this.watching && this.sieges.some(S => S.stage !== 'never' && hypot(x - S.p.x, z - S.p.z) < 200));
    t.advance(this.g.date());
    t.onDeath = (p, m) => {
      const b = this.bodies.get(m.i);
      if (!b || b.p.dead) return; // (whoever fell in a fight of two lies there already)
      b.p.health = 0;
      b.p.dead = this.world.s.hour / 24 || 1;
      const o = this.people.list.find(q => q.p === b.p);
      if (o) this.people.lie(this.world, b.p, o.x, o.z, this.g.date(), o.yaw);
    };
    t.onDown = (p, m) => this.hurts.falls(p, m);
    t.onOver = (f, won, lost) => {
      if (lost.kind === 'cart') this.#wreck(f.x, f.z, lost);
      const E = this.busy.get(lost.id);
      if (lost.gang && E && !won.gang) {
        this.#thanked(won, 0.1);
      }
    };
    t.onGood = (side, v) => bearing.of?.add(side, v);
    t.onFound = (p, gang, there) => this.g.bounties?.found(p, gang, there);
    t.onBroken = (gang, by, paid) => {
      this.g.bounties?.broken(gang, by, paid);
      if (by === 'you') {
        this.onNews?.(`${gang.name} will not trouble anybody again.`);
        this.onBroken?.(gang);
      }
    };
    t.onAccused = (side, c) => this.g.law?.accused(side, c);
    t.onOwnedUp = (side, c) => this.g.law?.righted(side, c);
    t.onWanted = (side, by, W, w, e) => {
      if (by !== 'you') return;
      this.g.law?.heard(side, w, e);
      const r = t.rank(W.heat),
        k = (this.told ??= {});
      if (r > (k[side] ?? -1))
        this.onNews?.(
          [
            `${t.set.sides[side].name} knows it was you. Somebody will be sent.`,
            `${t.set.sides[side].name} has put a price on you.`,
            `${t.set.sides[side].name} is sending its own guards after you.`,
            `The king's guards of ${t.set.sides[side].name} are looking for you.`,
            `Half of ${t.set.sides[side].name} is out looking for you.`,
          ][r],
        );
      k[side] = r;
    };
    t.onBlamed = p => this.onNews?.('They have found their dead, and you beside them.');
    t.onWar = (a, b) =>
      this.onNews?.(`They say ${t.set.sides[a].name} has gone to war with ${t.set.sides[b].name}.`);
  }
  save() {
    return this.trade && structuredClone(this.trade.save());
  }
  // Everybody goes on until now, not only those on the road (living.js).
  advance() {
    this.g.living.advance(this.g.date());
    this.trade.advance(this.g.date());
  }
  clear() {
    this.faces = [];
    for (const S of this.sieges) S.end();
    this.sieges = [];
    this.people.fray.clear();
    this.people.lying.length = 0;
  }
  // What somebody on the road makes of the traveller: their side's opinion, and whether they are wanted there.
  opinion(f) {
    const { world, trade } = this,
      w =
        (world.s.you[f] ?? 0) +
        (bearing.of?.sway(DEF[f] ?? DEF.free) ?? 0) -
        (this.trade?.sworn.cross(f) ? 0.7 : 0) - // whoever has killed one of them
        (f === 'gang' ? 0 : Math.min(1.2, (trade?.heat(f) ?? 0) * 0.3));
    return Math.max(trade?.yours(f) ? 0 : -1, Math.min(1, w)); // nobody attacks their own ruler
  }
  sideOf(id) {
    return this.trade.s.nodes[id]?.side;
  }
  name1(id) {
    const { trade } = this;
    return id === 'you'
      ? 'you'
      : (trade.node[id]?.name ??
          trade.inns?.get(id)?.name ??
          trade.set.sides[id]?.name ??
          trade.s.names?.[id] ??
          trade.gang(id)?.name ??
          'somebody');
  }

  // ---- bodies
  body(party, m) {
    let b = this.bodies.get(m.i);
    if (!b) {
      const gang = !!party.gang || !!party.bound, // bounties.js: whoever is led on a rope
        r = party.rover && this.trade.pedlars.of(party.rover);
      b = {
        p: {
          id: m.i,
          name: m.n,
          folk: gang ? 'gang' : party.sworn ? 'free' : party.side,
          ...(m.sworn && {
            livery: { to: this.trade.sworn.of(m.sworn)?.faith.to ?? 'sun', white: !!m.white },
          }),
          job: m.levy
            ? 'farmer'
            : m.tier
              ? 'guard'
              : r
                ? r.kind
                : party.kind === 'helpers'
                  ? 'farmer'
                  : 'merchant',
          ...(r && { rover: r.id, sex: r.sex, trade: TRADE[r.kind] }),
          home: null,
          bold: 0.9,
          born: r ? -this.trade.pedlars.age(r) : -22 - 24 * hash(m.i, 1, 972),
          grudge: {},
          parents: [],
          away: party.id,
          dye: party.feud || party.beast ? 11 : gang ? [8, 10, 11, 9][m.i % 4] : undefined,
        },
        m,
      };
      this.bodies.set(m.i, b);
      this.world.s.people[m.i] = b.p;
    }
    b.party = party;
    if (m.sworn) b.p.livery.white = !!m.white; // the day comes when they are given it
    if (party.rover) {
      const r = this.trade.pedlars.of(party.rover); // who may live by something else than last year
      if (r) ((b.p.job = r.kind), (b.p.trade = TRADE[r.kind]));
    }
    b.p.health = Math.max(0, m.hp / TIERS[m.tier].hp);
    return b;
  }
  dress(m, party) {
    return this.#dress(m, party);
  }
  #dress(m, party) {
    // those who live wild come as they are: there is no hiding what they have turned into (base/bands.js)
    if (party.wild && party.gang && !party.home) {
      const style = this.trade.bands?.of(party.wild)?.style;
      return { armed: true, gear: m.i % 3 ? GEAR.mace : GEAR.spear, ...clad(style || 'flowers', m.i, { first: m.n === party.men[0]?.n, grim: true }) }; // prettier-ignore
    }
    // peasants fetched for an army have what they were handed, or what they took off the wall at home
    if (m.levy) return { armed: m.tier > 0, gear: m.tier > 1 ? GEAR.spear : m.i % 4 ? GEAR.tool : GEAR.none };
    // the guards of a city have archers with them, a third of those who are sent; the same ones as long as they are out
    const bow = m.tier > 2 && !m.boss && party.kind === 'hunters' && m.i % 3 === 2;
    // people out of the forest who have come along (base/folkways.js) wear what they have worn there all the time
    const own = m.of && this.g.wild?.clothes(m.of, m.i);
    if (own) return { armed: true, ...own, gear: own.gear >= 0 ? own.gear : GEAR.sword };
    return {
      armed: m.tier > 0,
      gear: bow ? GEAR.bow : m.tier > 0 ? (m.tier > 2 && !m.boss ? GEAR.spear : GEAR.sword) : GEAR.none,
    };
  }
  #show(add, day) {
    const { trade, eye, world } = this,
      carts = (this.carts = []),
      fires = (this.fires = []);
    if (!trade || !this.watching) return;
    for (const c of this.g.cities ?? []) c.yoke?.fires(fires, day);
    const put = (party, m, o) => {
      if (!m || m.hp <= 0) return;
      const b = this.body(party, m),
        F = this.faces.find(F => F.has(party)),
        S = this.sieges.find(S => S.at.has(m.i));
      add(F?.world(m) ?? world, b.p, {
        ...this.#dress(m, party),
        ...(F ? F.place(m, o, this.beat) : S ? S.place(m, o, this.beat) : o),
        net: party,
        party: party.gang ? undefined : party,
        doing: party.kind,
      });
    };
    for (const p of trade.s.parties) {
      const w = trade.where(p, day),
        d = Math.hypot(w.x - eye.x, w.z - eye.z);
      if (d > SEEN + 40 || this.sieges.some(S => S.has(p))) continue;
      const fx = -Math.sin(w.yaw),
        fz = -Math.cos(w.yaw),
        side = p.legs ? (hash(p.id, 1, 973) > 0.5 ? 1 : -1) : 0,
        r = p.rover && trade.pedlars.of(p.rover), // somebody who lives on the road, with a wagon or with everything on their back
        wagon = r?.kind === 'quack',
        kit = r && !wagon ? KIT[r.kind] : undefined,
        wide = p.kind === 'host' ? 3 : p.men.length > 5 ? 2 : 1,
        // whoever is hurt, and those who carry them, have a place of their own (borne.js)
        men = this.hurts.show(p, w, put, { wide, long: p.kind === 'cart' ? 2.6 + (pulls(p) ? LONG : 0) : 0 });
      if (p.kind === 'left') continue;
      // in the yard of an inn: where the cart stands there, and who sits at the fire (wayside.js)
      const stay = p.inn && this.g.wayside?.stay(p, day);
      if (stay) {
        men.forEach((m, i) => stay.men[i] && put(p, m, stay.men[i]));
        if (wagon) carts.push(this.strangers.wagon(r, w, { up: this.up, camp: stay.cart }));
        if (p.kind === 'cart') carts.push(cartAt(`road ${p.id}`, stay.cart, 0, this.up, { donkey: !stay.cart.left && pulls(p), camp: stay.cart.left ? null : stay.cart })); // prettier-ignore
        continue;
      }
      let cx = w.x + fz * side * 8,
        cz = w.z - fx * side * 8;
      if (p.lying) {
        men.forEach((m, i) => {
          const h = (p.hides ??= this.#hides(p, w));
          put(p, m, {
            x: h[i % h.length][0],
            z: h[i % h.length][1],
            yaw: Math.atan2(
              h[i % h.length][0] - (p.road?.[0] ?? w.x),
              h[i % h.length][1] - (p.road?.[1] ?? w.z),
            ),
            sit: 1,
            look: 0,
            lurking: true,
          });
        });
        continue;
      }
      p.hides = null;
      if (p.down) {
        put(p, men[0], { x: cx, z: cz, yaw: Math.atan2(cx - w.x, cz - w.z), sit: 1, gear: GEAR.none });
        continue;
      }
      if (camps(p) && !p.fight) {
        const at = p.kind === 'muster' ? w : { x: w.x + fz * side * 34, z: w.z - fx * side * 34 },
          S = this.sieges.find(S => S.p === p),
          lie = doings(p, men, at, day),
          now = S ? S.works(men, lie, day) : lie;
        for (const f of campfires(p, at)) fires.push({ x: f.x, y: this.up(f.x, f.z), z: f.z });
        const packs = packing(p, day) > 0.02 && p.breaks !== undefined;
        men.forEach((m, i) => {
          const o = now[i];
          // why, for whoever is near enough to be asked
          if (o && Math.hypot(o.x - eye.x, o.z - eye.z) < 9) o.says = says(camped(o, { packs, far: Math.hypot(o.x - at.x, o.z - at.z), waits: p.stands !== undefined, bare: p.kind === 'muster' && m?.levy })) ?? undefined; // prettier-ignore
          put(p, m, o);
        });
        continue;
      }
      if (p.camp) {
        fires.push({ x: cx, y: this.up(cx, cz), z: cz });
        men.forEach((m, i) => {
          const [a, r] = about(men.length, p.id)[i];
          put(p, m, {
            x: cx + Math.cos(a) * 1.8 * r,
            z: cz + Math.sin(a) * 1.8 * r,
            yaw: Math.atan2(Math.cos(a), Math.sin(a)),
            sit: 1,
          });
        });
        if (p.kind === 'cart') carts.push(cartAt(`road ${p.id}`, w, 0, this.up, { donkey: pulls(p), camp: { x: cx + 3, z: cz + 1 } })); // prettier-ignore
        if (wagon) carts.push(this.strangers.wagon(r, w, { up: this.up, camp: { x: cx + fz * side * 3.4, z: cz - fx * side * 3.4, yaw: w.yaw + 0.2 } })); // prettier-ignore
        continue;
      }
      const cart = p.kind === 'cart' || wagon || p.wagon,
        rig = cart ? {} : null,
        water = p.kind === 'fetchers' ? (p.homeward ? 'buckets' : 'bucket') : undefined,
        donkey = wagon || (cart && pulls(p));
      const seat = p.horse && this.g.horses?.seat(p);
      if (seat) {
        put(p, men[0], { ...seat, gear: GEAR.none });
        continue;
      }
      men.forEach((m, i) => {
        if (!m) return;
        const row = Math.floor(i / wide),
          back = row * 1.7 + (cart && i > 0 ? 2.6 : 0) + (donkey ? (i ? LONG : 0.35) : 0),
          out =
            (wide > 1 && !(donkey && !i) ? ((i % wide) - (wide - 1) / 2) * 1.15 : i % 2 ? 0.55 : -0.35) +
            0.9 * side +
            (donkey && !i ? LEADS : 0);
        put(p, m, {
          x: w.x - fx * back - fz * out,
          z: w.z - fz * back + fx * out,
          yaw: w.yaw,
          gear: cart && i === 0 ? GEAR.none : this.#dress(m, p).gear,
          hauls: i === 0 && !donkey ? rig : null, // the hands are on its shafts, where no donkey is between them
          rig: i === 0 ? rig : null,
          act: kit ?? water,
          ...(water && { gear: GEAR.none }),
        });
      });
      if (wagon)
        carts.push(Object.assign(rig, this.strangers.wagon(r, w, { up: this.up, out: -0.35 + 0.9 * side })));
      else if (cart)
        carts.push(Object.assign(rig, cartAt(`road ${p.id}`, w, -0.35 + 0.9 * side, this.up, { donkey })));
    }
    for (const g of trade.s.gangs) {
      // at home, round their fire
      const d = Math.hypot(g.x - eye.x, g.z - eye.z),
        out = trade.s.parties.some(p => p.gang === g.id);
      if (d > SEEN) {
        this.camps.delete(g.id);
        continue;
      }
      fires.push({ x: g.x, y: this.up(g.x, g.z), z: g.z });
      if (out) continue;
      let c = this.camps.get(g.id);
      if (!c)
        this.camps.set(
          g.id,
          (c = {
            id: 'c' + g.id,
            gang: g.id,
            side: 'gang',
            kind: 'gang',
            home: true,
            x: g.x,
            z: g.z,
            px: g.x,
            pz: g.z,
            load: {},
          }),
        );
      c.men = g.men;
      const night = day % 1 > 0.7;
      g.men.forEach((m, i) => {
        const [a, near] = about(g.men.length, Math.round(g.x))[i],
          up = !lies(m) && ((!night && i % 3 === 1) || (i === 1 && day % 1 < 0.78)),
          r = up ? 9 + 3 * Math.sin(day * 60 + i) : 2.7 * near,
          b = up ? a + ((day * 40) % 6.283) : a;
        put(c, m, {
          x: g.x + Math.cos(b) * r,
          z: g.z + Math.sin(b) * r,
          yaw: up ? -b - 3.1 : Math.atan2(Math.cos(b), Math.sin(b)),
          sit: up ? 0 : 1,
        });
      });
    }
    for (const S of this.sieges) S.show(add);
    this.g.bounties?.show(put);
    this.g.brothers?.show(put, day, add);
    this.g.following?.more(add);
    this.#lurkers(put, day);
    // those of them who are staying in a village are not on any road
    this.strangers?.show(
      (r, o) => {
        const b = this.body({ id: `stays ${r.id}`, side: r.side, rover: r.id }, { i: r.i, n: r.name, tier: 0, hp: r.hp ?? 1 });
        add(world, b.p, { gear: GEAR.none, doing: 'stays', ...o });
        b.stays = r;
      },
      carts,
      day,
      this.up,
    ); // prettier-ignore
    this.g.wayside?.show(add, day);
    this.g.wild?.show(add, day);
    this.g.outcasts?.show(add, day);
    this.g.salvage.figures(add, day);
    this.g.horses?.lying(f => {
      const p = { id: 7e8 + f.id, name: f.name, folk: 'throne', job: 'merchant', home: null, bold: 0.5, born: -30 - (f.id % 20), grudge: {}, parents: [] }; // prettier-ignore
      add(world, p, { x: f.x, z: f.z, y: this.up(f.x, f.z), yaw: f.id % 6.28, gear: -1, exact: true, sprawls: true, armed: false }); // prettier-ignore
    });
    this.onShow?.(add, day);
  }
  // The deep forest, away from any road: people nobody has heard of, who hear somebody coming and are behind the trees by then. Which squares they
  // keep to is fixed; a square that has been cleared stays quiet for a year.
  #lurkers(put, day) {
    const { st, body, ledger, out, sample } = this.g,
      C = 460,
      l = (this.lurk ??= new Map()),
      ci = Math.floor(st.x / C),
      cj = Math.floor(st.z / C);
    for (const [k, L] of l) if (Math.abs(L.i - ci) > 2 || Math.abs(L.j - cj) > 2) l.delete(k);
    for (let i = ci - 1; i <= ci + 1; i++)
      for (let j = cj - 1; j <= cj + 1; j++) {
        const k = i + ',' + j;
        if (l.has(k) || hash(i, j, 991) > 0.42) continue;
        const x = (i + 0.25 + 0.5 * hash(i, j, 992)) * C,
          z = (j + 0.25 + 0.5 * hash(i, j, 993)) * C,
          w = shares(x, z)[WEALD];
        sample(x, z);
        const deep =
          w > 0.95 &&
          out.hue > 0.72 &&
          this.trade.nearest(x, z).d > 170 &&
          !this.set.nodes.some(n => Math.hypot(n.x - x, n.z - z) < 480) &&
          !this.trade.bands?.list.some(b => Math.hypot(b.x - x, b.z - z) < 380) &&
          !ledger.deeds({ kind: 'cleared', x, z, r: 60, since: day - YEAR }, 1).length;
        const n = 3 + Math.floor(3 * hash(i, j, 994));
        l.set(k, {
          i,
          j,
          none: !deep,
          id: 'l' + k,
          kind: 'gang',
          gang: 'wild',
          side: 'gang',
          home: true,
          wild: true,
          x,
          z,
          px: x,
          pz: z,
          load: {},
          count: n,
          men: Array.from({ length: n }, (_, q) => ({
            i: 3e5 + ((i & 63) * 64 + (j & 63)) * 8 + q,
            n: any(this.set.names[0], i * 9 + q, j) + any(this.set.names[1], q + 5, i - j),
            tier: 1,
            hp: TIERS[1].hp,
          })),
        });
      }
    for (const L of l.values()) {
      if (L.none) continue;
      const far = Math.hypot(L.x - st.x, L.z - st.z),
        busy = this.busy.has(L.id);
      if (!busy && far > 170) {
        L.hides = null;
        continue;
      }
      if (!L.hides && far < 125) {
        const v = Math.hypot(body.vx, body.vz),
          dx = v > 0.5 ? body.vx / v : -Math.sin(st.yaw),
          dz = v > 0.5 ? body.vz / v : -Math.cos(st.yaw),
          px = st.x + dx * 40,
          pz = st.z + dz * 40;
        L.px = L.x;
        L.pz = L.z;
        L.hides = this.#hides({ id: L.i * 7 + L.j, road: [px, pz], wide: 3 }, { x: px, z: pz });
        L.x = px;
        L.z = pz;
      }
      if (!L.hides) continue;
      L.lying = !busy;
      L.men.forEach((m, q) => {
        const [x, z] = L.hides[q % L.hides.length];
        put(L, m, { x, z, yaw: Math.atan2(x - st.x, z - st.z), sit: 1, look: 0, lurking: true });
      });
    }
  }
  // Behind the nearest trunks on both sides of the road, or flat behind the first rise.
  #hides(p, w) {
    const road = p.road ?? [w.x, w.z],
      l = [],
      trees = this.g.grove.around(w.x, w.z, 16).map(t => t.d);
    for (const t of trees) {
      const d = Math.hypot(t.x - road[0], t.z - road[1]);
      if (d < (p.wide ?? 5) || d > 26) continue;
      l.push([t.x + ((t.x - road[0]) / d) * 0.9, t.z + ((t.z - road[1]) / d) * 0.9]);
      if (l.length > 9) break;
    }
    for (let i = l.length; i < 10; i++) {
      const a = hash(p.id, i, 977) * 6.283,
        r = 2 + 5 * hash(i, p.id, 977);
      l.push([w.x + Math.cos(a) * r, w.z + Math.sin(a) * r]);
    }
    return l;
  }
  // What stands about that nobody has built by hand here: the camps of gangs.
  #standing(at) {
    const l = [],
      { trade } = this;
    if (!trade) return l;
    // the tents of an army that has been told to stay, or is only just coming together
    for (const p of trade.s.parties)
      if (camps(p) && !p.fight && Math.hypot(p.x - at.x, p.z - at.z) < 420) {
        const w = trade.where(p, this.g.date()),
          side = p.kind === 'muster' ? 0 : p.legs ? (hash(p.id, 1, 973) > 0.5 ? 1 : -1) : 0;
        l.push(...tents(p, { x: w.x - Math.cos(w.yaw) * side * 34, z: w.z + Math.sin(w.yaw) * side * 34 }, this.g.date())); // prettier-ignore
      }
    for (const g of trade.s.gangs)
      if (Math.hypot(g.x - at.x, g.z - at.z) < 420)
        l.push({
          id: g.id,
          kind: 'camp',
          x: g.x,
          z: g.z,
          yaw: hash(Math.round(g.x), 1, 978) * 6.283,
          done: 1,
          hoard: Object.values(g.hoard ?? {}).reduce((a, v) => a + v, 0),
        });
    return l.concat(this.g.brothers?.standing(at) ?? [], this.g.wild?.standing(at) ?? [], this.g.outcasts?.standing(at) ?? [], this.g.lying?.standing(at) ?? []); // prettier-ignore
  }
  #wreck(x, z, p) {
    this.wrecks.leave(x + 2.6, z + 1.4, { of: p?.side, from: p?.from });
  }

  // ---- what is done to them
  #struck(p, hurt) {
    const { trade, world } = this,
      b = this.bodies.get(p.id);
    if (b?.stays?.at) {
      // before a whole village, and they will not stay for more of it
      const r = b.stays;
      r.hp = (r.hp ?? 1) - hurt;
      const dead = r.hp <= 0.05;
      world.wrong(r.side, dead ? -0.16 : -0.06);
      bearing.of?.wicked(dead ? 0.2 : 0.05);
      this.minds.struck(p, hurt, dead, trade.node[r.at]?.name);
      trade.pedlars.struck(r, dead);
      if (dead) p.dead = this.g.date();
      return dead;
    }
    if (b?.bound) return this.g.brothers.struck(p, b.bound, hurt);
    if (b?.along) return this.g.along.struck(p, b.along, hurt);
    if (!b || !b.party) {
      p.health -= hurt;
      world.wrong(p.folk, -0.25);
      bearing.of?.wicked(p.health < 0.05 ? 0.2 : 0.05);
      if (p.health > 0.05) return false;
      p.dead = this.g.date();
      return true;
    }
    const { party, m } = b,
      was = m.hp,
      gang = !!party.gang;
    const dead = trade.hit(party, m, hurt);
    this.minds.struck(p, hurt, dead, 'the road');
    p.health = Math.max(0, m.hp / TIERS[m.tier].hp);
    if (trade.yours(party.side)) {
      const court = trade.court(party.side),
        seen = party.men.filter(q => q !== m && q.hp > 0).length,
        w = court.wronged({ name: p.name, job: 'guard', hurt: Math.min(1, hurt), dead, seen });
      this.g.life?.now?.wronged?.(p, { ...w, dead, seen, dares: seen ? court.dares(true) : null });
      if (dead) p.dead = this.g.date();
      if (seen) party.foe = null;
      else this.#engage(party); // nobody is left to go on with whatever they were doing
      return dead;
    }
    this.#engage(party);
    if (!gang) {
      world.wrong(party.side, dead ? -0.16 : was > 0 ? -0.06 : 0);
      if (party.kind === 'cart' && world.you(party.side) > -0.5) bearing.of?.wicked(dead ? 0.14 : 0.03);
      if (party.kind === 'cart') party.robbed = true;
    } else {
      world.wrong('gang', dead ? -0.1 : -0.02);
      bearing.of?.add('takers', dead ? -0.05 : 0);
    }
    if (dead) p.dead = this.g.date();
    return dead;
  }
  #engage(party) {
    party.held = true;
    const E = this.busy.get(party.id) ?? { party };
    E.t = 0;
    this.busy.set(party.id, E);
    if (party.gang) {
      const g = this.trade.gang(party.gang);
      if (g) g.held = true;
    }
    return E;
  }
  #thanked(won, v) {
    bearing.of?.add(won.side, v);
    this.world.s.you[won.side] = Math.min(1, (this.world.s.you[won.side] ?? 0) + 0.25);
    this.g.ledger.note('helped', Math.floor(this.g.date()), won.x, won.z, { by: 'you', to: won.side, w: 2 });
    this.onNews?.(
      won.kind === 'cart'
        ? 'The driver looks at you for a while. “I will say who it was, when I get there.”'
        : `The men of ${this.name1(won.side)} will remember that.`,
    );
  }
  // Knocked out by one of them.
  beaten(o) {
    const party = this.bodies.get(o?.p?.id)?.party,
      { trade, g } = this;
    if (!party || o.world !== this.world) return null;
    for (const E of this.busy.values()) this.#done(E, false);
    const { bag } = g.st,
      had = Math.floor(bag.coin + bag.food);
    if (party.gang) {
      const G = trade.gang(party.gang);
      if (G) G.loot += had;
      bag.coin = bag.food = 0;
      if (!party.home) trade.back(party);
      return had
        ? 'They have taken everything you were carrying.'
        : 'They looked for something worth taking, and did not find it.';
    }
    bag.coin = Math.floor(bag.coin * 0.3);
    trade.caught(party.side);
    (this.told ??= {})[party.side] = -1;
    bearing.of?.wicked(-0.15);
    return `${this.name1(party.side)} counts it as paid, for the most part.`;
  }
  #done(E, seen) {
    this.busy.delete(E.party.id);
    const { trade } = this,
      p = E.party,
      g = p.gang && trade.gang(p.gang);
    if (g) g.held = false;
    if (
      p.kind === 'cart' &&
      p.robbed &&
      !p.men.some(
        m =>
          m.hp > 0 &&
          this.people.fray.get(this.people.id(this.world, this.bodies.get(m.i)?.p ?? { id: 0 }))?.mode ===
            'fight',
      )
    ) {
      const load = { ...p.load };
      if (GOODS.some(k => load[k] > 0.5)) {
        this.#wreck(p.x, p.z, p);
        trade.lies.leave(p.x + 0.8, p.z + 1.4, { goods: load, of: p.side, from: p.from });
      }
      for (const k of GOODS) p.load[k] = 0;
    }
    if (p.wild) {
      if (p.men.filter(m => m.hp > 0).length * 2 <= p.men.length) {
        this.g.ledger.note('cleared', Math.floor(this.g.date()), p.px, p.pz, {
          by: 'you',
          n: p.men.length,
          w: 1,
        });
        for (const s of trade.sides) bearing.of?.add(s, 0.03 * p.men.length);
        p.none = true;
        this.gain({}, 4 + 3 * p.men.length);
      } else p.hides = null;
      return;
    }
    if (p.home) {
      const left = p.men.filter(m => m.hp > 0),
        n = p.slain ?? 0;
      if (g) g.men = left;
      for (const s of trade.sides) if (n) bearing.of?.add(s, 0.02 * n);
      p.slain = 0;
      if (g && !left.length) trade.settle({ ...p, slain: n }, seen);
      return;
    }
    if (!trade.s.parties.includes(p)) return;
    trade.settle(p, seen);
  }

  // ---- every frame
  tend(dt, all) {
    for (const o of this.works.near)
      if (o.kind === 'wreck' && this.g.ledger.s.made[o.id]) this.wrecks.look(o, this.g.date());
    this.works.tend(dt, this.g.st, this.g.date(), all);
  }
  around(x, z, r) {
    return this.homes.around(x, z, r);
  }
  update(dt, { day, playing }) {
    const {
      trade,
      people,
      world,
      g: { st },
    } = this;
    if (!trade) return;
    world.s.hour = day * 24;
    this.works.update(dt);
    this.watching = this.g.lift() < 400;
    trade.you = { x: st.x, z: st.z, armed: st.sword > 0 };
    if (this.g.living.day > day - 1 / 24) trade.advance(day, 160); // what is left of the hour
    this.beat = dt;
    for (const F of this.faces) F.update(dt);
    this.faces = this.faces.filter(F => !F.over && trade.near(F.f.x, F.f.z));
    this.#besieges(dt);
    for (const f of trade.s.fights) {
      if (!trade.near(f.x, f.z) || this.sieges.some(S => S.f === f && S.stage !== 'never')) continue;
      // one of each, and the others look on
      if (f.duel && trade.champions.two(f)) {
        if (this.faces.some(F => F.f === f)) continue;
        const F = new Faceoff(this, f);
        this.faces.push(F);
        if (F.stage !== 'never')
          this.onNews?.('They are not going to fight, all of them. One from each side is.');
        continue;
      }
      f.next = (f.next ?? 1.2) - dt;
      const a = trade.party(f.a),
        b = trade.party(f.b);
      if (a && b) this.#clash(a, b);
      if (f.next < 0) {
        f.next = 1.7;
        trade.round(f);
      }
    }
    this.hurts.begin(dt);
    people.update(dt, day, st, playing);
    this.homes.update(
      dt,
      day,
      people.carts.concat(
        this.carts ?? [],
        this.g.haulage?.carts ?? [],
        this.g.arena?.throng ? this.g.arena.throng.carts.concat(this.g.arena.people.carts ?? []) : [],
      ),
      (this.fires ?? []).concat(
        this.works.fires(st.x, st.z, 200).map(o => ({ x: o.x, y: o.y ?? this.up(o.x, o.z), z: o.z })),
      ),
      { x: 0.5, y: 0.2 },
    );
    if (playing && !st.out) this.#watch(dt, st);
    if (this.bodies.size > 400)
      for (const [i, b] of this.bodies)
        if (!people.list.some(o => o.p === b.p)) {
          this.bodies.delete(i);
          delete world.s.people[i];
        }
  }
  // Armies before a gate, as far as they can be seen from here.
  #besieges(dt) {
    const { trade, eye, sieges } = this,
      near = p => hypot(p.x - eye.x, p.z - eye.z) < SEEN + 130;
    for (const c of this.g.cities ?? [])
      if (c.built && !this.grown.has(c)) (this.grown.add(c), stumps(this, c));
    for (const p of trade.s.parties)
      if ((p.works || (p.horde && p.siege && p.fight)) && near(p) && !sieges.some(S => S.p === p && S.stage !== 'home'))
        sieges.push(new Besieged(this, p)); // prettier-ignore
    for (const S of sieges) {
      if (!near(S.before?.gate ?? S.p) && S.stage !== 'home') S.end();
      else S.update(dt);
    }
    this.sieges = sieges.filter(S => !S.over);
  }
  #clash(a, b) {
    const { people, world } = this,
      A = this.trade.borne.able(a),
      B = this.trade.borne.able(b);
    if (!A.length || !B.length) return;
    const go = (us, them, P, Q) =>
      us.forEach((m, i) => {
        const p = this.body(P, m).p,
          k = people.id(world, p),
          f = people.fray.get(k),
          o = people.list.find(q => q.id === k);
        if (!o) return;
        const foe = this.body(Q, them[i % them.length]).p;
        if (
          f &&
          (f.foe === 'you' ||
            (f.mode === 'fight' && them.some(q => people.id(world, this.bodies.get(q.i)?.p ?? {}) === f.foe)))
        )
          return;
        people.brawl(world, p, foe, o.x, o.z);
        if (m.sworn) this.team.joins(people.fray.get(k), P.id);
      });
    go(A, B, a, b);
    go(B, A, b, a);
  }
  // Who goes for the traveller, and who has finished with them.
  // A gang that has a reason of its own to leave the traveller alone: a promise made on an errand, or because they are one of them.
  friendly(gang) {
    return !!(this.pals?.(gang) || this.g.life?.pals(gang) || this.g.bounties?.pals(gang));
  }
  #watch(dt, st) {
    const day = this.g.date(),
      { people, trade, world } = this,
      met = new Map();
    for (const o of people.list)
      if (o.net && !o.dead) {
        const l = met.get(o.net) ?? met.set(o.net, []).get(o.net);
        l.push(o);
      }
    for (const [p, l] of met) {
      if (p.fight) continue;
      const d = Math.min(...l.map(o => o.d)),
        v = world.you(p.gang ? 'gang' : p.side),
        hunting = p.after === 'you',
        E = this.busy.get(p.id);
      let go = false;
      if (p.gang) {
        const friend = v > 0.25 || this.friendly(p.gang);
        go =
          !friend &&
          d <
            (p.lying
              ? p.wild
                ? 12.5
                : 11
              : p.home
                ? day % 1 > 0.7 && l.every(o => o.sit)
                  ? Math.hypot(this.g.body.vx, this.g.body.vz) < 2
                    ? 1.9
                    : 10
                  : 19
                : 24) &&
          (!p.lying || !this.#cartComes(p));
        if (go && !E)
          this.onNews?.(
            this.g.bounties?.cry(p.gang) ??
              (p.lying
                ? any(
                    [
                      'They were waiting among the trees.',
                      'Somebody whistles, and they are all round you.',
                      'You walked past the first of them already.',
                    ],
                    p.id,
                    1,
                  )
                : p.home
                  ? 'They have seen you.'
                  : 'They want whatever you have.'),
          );
        if (go) p.lying = false;
      } else if (hunting) {
        go = d < 34;
        if (go && !E)
          this.onNews?.(
            p.feud
              ? `“You killed ${p.feud.of}. I am ${p.feud.name}. Remember it.”`
              : `“That is the one.” ${RANKS[p.rank]?.name[0].toUpperCase()}${RANKS[p.rank]?.name.slice(1)} from ${this.name1(p.side)}.`,
          );
      } else if (p.kind !== 'cart' && p.kind !== 'flight') go = v < -0.45 && d < 26;
      if (go && !E) {
        this.#engage(p);
        for (const o of l) people.rouse(o, o.p.job === 'guard' ? 'fight' : 'flee');
      } else if (E) {
        const left = l.filter(o => o.p.health > 0),
          n = p.count ?? p.men.length;
        if (hunting || p.gang)
          for (const o of left)
            if (!people.fray.has(o.id) && o.d < 40 && (left.length > n * 0.34 || left.length > 2))
              people.rouse(o, 'fight');
        if (!p.wild && left.length <= n * 0.34 && left.length < 3 && (p.slain ?? 0) > 1)
          for (const o of left) {
            const f = people.fray.get(o.id);
            if (f?.mode === 'fight' && f.foe === 'you') {
              f.mode = 'flee';
              f.t = 0;
            }
          }
      }
    }
    for (const E of [...this.busy.values()]) {
      const p = E.party,
        l = met.get(p) ?? [],
        on = l.some(o => {
          const f = people.fray.get(o.id);
          return f && f.foe === 'you' && f.mode === 'fight';
        });
      E.t = on ? 0 : E.t + dt;
      const c = l.find(o => o.p.health > 0);
      if (c && !p.home && !p.fight) {
        p.x = p.px = c.x;
        p.z = p.pz = c.z;
        if (p.legs) {
          /* back on to the road where they left it */ const q = trade.nearest(p.x, p.z),
            L = p.legs[p.leg];
          if (L && L[0] !== q.i) {
            p.legs = null;
          }
        }
      }
      if (E.t > 5 || (!l.length && E.t > 1))
        this.#done(
          E,
          this.g.crowd.list.some(o => !o.dead && o.net !== p && o.d < 90 && o.world.age(o.p) > 12),
        );
    }
  }
  #cartComes(p) {
    return this.trade.s.parties.some(o => o.kind === 'cart' && Math.hypot(o.x - p.x, o.z - p.z) < 120);
  }

  // ---- what lies near enough to be taken: [{ d, label, act }]
  hands(st) {
    const l = [],
      { g } = this,
      add = (o, label, act) => l.push({ d: Math.hypot(o.x - st.x, o.z - st.z) * 0.6, label, act });
    if (!this.people.hunted)
      for (const o of this.people.list)
        if (
          o.p.job === 'merchant' &&
          o.p.folk !== 'gang' &&
          !o.dead &&
          !o.fray &&
          !o.borne &&
          !o.helps &&
          !o.net?.own &&
          this.opinion(o.p.folk) > -0.4
        )
          if (Math.hypot(o.x - st.x, o.z - st.z) < 3)
            add(o, `Trade with ${o.p.name}`, () => g.trade('cart', `${o.p.name} has stopped for you.`));
    if (!this.people.hunted && this.strangers)
      for (const o of this.people.list) {
        const r = o.p.rover && !o.dead && !o.fray && !o.net?.fight && hypot(o.x - st.x, o.z - st.z) < 3.2 && this.trade.pedlars.of(o.p.rover); // prettier-ignore
        if (r && !this.minds.afraid(o.p))
          for (const e of this.strangers.offers(r, st)) add(o, e.label, e.act);
      }
    for (const o of this.works.near) {
      const d = Math.hypot(o.x - st.x, o.z - st.z);
      if (d > 7) continue;
      if (o.kind === 'camp') {
        const G = this.trade.gang(o.id);
        if (
          G &&
          !this.people.list.some(q => q.net?.gang === o.id && !q.dead) &&
          Object.values(G.hoard ?? {}).some(v => v >= 1)
        )
          add({ x: o.x, z: o.z }, 'Take back what they stole', () => {
            this.gain(G.hoard, G.loot);
            const had = G.hoard;
            G.hoard = {};
            G.loot = 0;
            this.onHoard?.(G, had);
          });
      }
    }
    return l;
  }
  gain(load, coin = 0) {
    const { bag } = this.g.st,
      got = [];
    const food = Math.round(load.food ?? 0),
      wood = Math.round(load.wood ?? 0),
      c = Math.round(
        Math.max(0, coin) + 2 * (load.iron ?? 0) + 1.6 * (load.wool ?? 0) + 3 * (load.wares ?? 0),
      );
    bag.food += food;
    bag.wood += wood;
    bag.coin += c;
    if (food) got.push(`${food} of food`);
    if (wood) got.push(`${wood} of wood`);
    if (c) got.push(`${c} in coin`);
    this.onNews?.(
      got.length
        ? `You have taken ${got.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`
        : 'There is nothing left worth carrying.',
    );
  }

  // ---- what they say
  #say(o, n) {
    const r = o.p.rover && !this.minds.afraid(o.p) && this.trade.pedlars.of(o.p.rover);
    if (r && this.strangers) return this.strangers.says(r, n);
    const kept = (o.p.keeps || o.net?.kind === 'walker') && this.keeper?.(o, n);
    if (kept) return kept;
    if (o.p.order && !this.minds.afraid(o.p)) return this.g.brothers.sighs(o, n);
    return this.minds.talk(
      o.p,
      n,
      () => o.net && this.g.life?.says(o.p, n, o.net),
      () => (o.net ? this.#own(o, n) : 'Fair walking to you.'),
    );
  }
  #own(o, n) {
    const p = o.net,
      { trade } = this,
      name = id => this.name1(id),
      one = l => any(l, o.p.id + n * 7, 2);
    if (p.gang)
      return one([
        'You are all right. Keep walking, though.',
        'Nobody chose this. Well, the boss did.',
        'There is a cart due. Do not be on the road when it comes.',
      ]);
    if (p.sworn || o.p.livery) return this.g.brothers.says(o, n);
    const S = trade.s.sides[p.side],
      city = trade.set.sides[p.side].name;
    if (this.opinion(p.side) < -0.2)
      return one(['I know that face.', 'Keep your distance.', 'We have been told about you.']);
    if (p.feud) return `I am looking for whoever killed ${p.feud.of}.`;
    const B = p.beast && trade.driven.get(p.beast);
    if (B) return B.led === p.id ? `This is ${B.name}. She has been away for a few days.` : `They have taken a ${B.kind} from one of us. Her name is ${B.name}. We are going to ask for her.`; // prettier-ignore
    if (p.kind === 'hunters') {
      const g = trade.gang(p.after);
      return g
        ? one([
            `We are after ${g.name}. They are not far.`,
            `${g.boss}. If you hear that name, you did not see us.`,
          ])
        : 'We are looking for somebody.';
    }
    if (o.p.job === 'farmer' && (p.took || p.muster))
      return one([
        p.homeward ? 'I am going home. I do not want to talk about it.' : 'I have a field, you know. It does not wait.',
        p.homeward ? 'There were more of us on the way there.' : 'He stood in the door and pointed at me. That was all.',
        p.kind === 'muster' ? 'They say there are spears for everybody. I have not seen them.' : `They say it is for ${city}. I have been there twice.`,
      ]); // prettier-ignore
    if (p.kind === 'levy') return one(['Orders. Do not make it harder than it is.', 'One from every second house. I do not choose them. Well, I do.', 'You look strong enough. Keep walking.']); // prettier-ignore
    if (p.kind === 'muster') return one(['The pointed end goes away from you. It takes them two days.', `When they all have something to hold, we go to ${name(p.for)}.`, 'If somebody came down on us now, that would be it.']); // prettier-ignore
    if (p.kind === 'rider')
      return p.order
        ? one(['Have you seen our men? I have something for them, and I am late.', `I was told they are at ${name(p.to)}. That was days ago.`, 'Out of the road. This is worth more than both of us.']) // prettier-ignore
        : one(['I am going home to say where we are. They have no idea.', 'I had it all in my head this morning.']); // prettier-ignore
    if (p.kind === 'fetchers') return one(p.homeward ? ['It gets heavier. It really does.', 'If they have left without us, I am drinking all of it.'] : ['Is there a brook this way?', 'Forty men, and it is always me.']); // prettier-ignore
    if (p.kind === 'host' && p.stands !== undefined)
      return one(['We are waiting for word. We have been waiting for a while.', 'Nobody tells us anything. Perhaps it is over.', p.breaks !== undefined ? 'We are off as soon as the water is back.' : 'Do not touch that.']); // prettier-ignore
    if (p.kind === 'host')
      return one([
        'Out of the road.',
        `We are going to have a word with ${name(p.to)}.`,
        'They say it will be over by the harvest.',
      ]);
    if (p.kind === 'flight') return 'They came out of nowhere. Do not go that way.';
    if (p.kind === 'patrol')
      return one([
        `Keep to the road. ${city} cannot be everywhere.`,
        S.fear > 0.4 ? 'It has been bad. We find a cart nearly every week.' : 'Quiet, lately.',
        this.news(n),
      ]);
    const k = GOODS.filter(k => p.load[k] >= 1).map(k => LOAD[k]);
    return one([
      k.length
        ? `${k.join(' and ')[0].toUpperCase()}${k.join(' and ').slice(1)}, for ${name(p.to)}.`
        : `Going home, to ${name(p.to)}.`,
      S.fear > 0.35 ? 'I would not do this road alone, not now.' : 'Same road, same stones, twenty years.',
      this.weather(),
      this.news(n),
    ]);
  }
  // The one thing everybody on a road has an opinion on.
  weather() {
    const day = this.g.date(),
      { seed } = this.g.st,
      is = drought(day, seed);
    if (is)
      return is.day > 18
        ? `${is.day} days without a drop. The corn is standing there like straw.`
        : `Not a drop for ${is.day} days. It had better rain soon.`;
    if ([0, 1, 2].every(k => wet(day - k, seed).length))
      return 'Rain, and rain, and rain. The wheels go in to the axle.';
    if (!dry(day, seed) && dry(day - 1, seed) > 8)
      return 'Rain at last. I had forgotten what it smells like.';
    return crop(day, seed) < 0.7
      ? 'A bad year for corn. You will see what bread costs by spring.'
      : this.news(1);
  }
  // Something that really happened lately, as people pass it on.
  news(n = 0) {
    const r = this.rumour?.(n);
    if (r) return r;
    const l = this.trade.tales.around(
        this.g.st.x,
        this.g.st.z,
        {
          kind: [
            'robbed',
            'took a vow',
            'opened a house',
            'began to build',
            'was fetched back',
            'rose against the order',
            'ran from the order',
            'is looking for somebody',
            'found them a place',
            'left them standing there',
            'was sold to them',
            'sold them at a door',
            'the order was seized',
            'the order is no more',
            'took to the road they had kept',
            'sold without a cart',
            'war',
            'peace',
            'taken',
            'taken for the army',
            'did not come home',
            'fought after the peace',
            'fell upon',
            'settled by two',
            'would not abide by it',
            'charged',
            'raided',
            'crowned',
            'slain',
            'overthrown',
            'took for what they know',
            'learned it',
            'a horde gathers',
            'took the heir',
            'would not pay',
            'kept both',
            'the heir came home',
            'marched on the horde',
            'the horde marches',
            'laid siege',
            'built for the siege',
            'came out at them',
            'opened to them',
            'siege given up',
            'stormed the city',
            'the horde is no more',
            'took the city',
            'took the seat',
            'a puppet on the seat',
            'is the law now',
            'judged their way',
            'gathered in the square',
            'fought for the lead',
            'the city rose',
            'the yoke is broken',
            'regent',
            'would be ruler',
            'rose and lost',
            'gave it back',
            'everybody knows',
            'would not go',
            'dismissed',
            'fed the poor',
            'feeds the poor',
            'talked round',
            'would not hear of it',
            'sent from court',
            'no more bread',
            'riot',
            'most are bound',
            'born to it',
            'taken for it',
            'land taken',
            'ran from their lord',
            'unbound',
            'bonds broken',
            'gave them bread',
            'would not strike',
            'put down',
            'spoke against',
            'condemned',
            'carried to the grave',
            'burnt in the market',
            'threw stones',
            'burnt down',
            'opened the granary',
            'fought over the seat',
            'died',
            'broken',
            'price set',
            'brought in',
            'went over',
            'hungry',
            'sickness',
            'clawed',
            'mauled',
            'glimpsed',
            'it was a man',
            'laid at their door',
            'left to them',
            'would not sell it',
            'knew it again',
            'doubted it',
            'would not hear it',
            'owned up to it',
            'their name was cleared',
            'many died',
            'stores gone',
            'no game',
            'wood gone',
            'cold',
            'trader killed',
            'sacked',
            'armoury burnt',
            'left empty',
            'grew',
            'gathered outside',
            'torn down',
            'cheat caught',
            'moved inside',
            'before the judge',
            'word of',
            'figure',
            'joined the city',
            'settled',
            'came among them',
            'goods returned',
            'bread given',
            'bread refused',
            'came home',
            'joined them',
            'burnt',
            'opened its gate',
            'arms missing',
            'arms back',
            'hanged',
            'cleared',
            'taken away',
            'never came back',
            'fell avenging',
            'goods sold',
            'blamed',
            'plot shown',
            'gone wild',
            'called',
            'stole food',
            'drove off',
            'scattered',
            'taken in',
            'killed a bear',
          ],
          since: this.trade.day - 40,
        },
        9,
      ),
      e = l[n % Math.max(1, l.length)];
    if (!e) return 'Nothing ever happens here, and I like it.';
    // what the traveller did was done by whoever it is that does such things, if they have a name for them here
    const as = e.as ?? 'somebody on foot',
      t = told(e.by === 'you' ? { ...e, by: as } : e, id =>
        id === 'you' || id === as ? as : this.name1(id),
      ),
      why = because(e, id => this.name1(id), this.trade.ledger); // and what it came of, if they know
    return (
      (e.by === 'you'
        ? e.as
          ? `That was ${as} again, they say. `
          : 'They say it was one person, on foot. '
        : this.trade.tales.heardAs(e, id => this.name1(id)) || 'Have you heard? ') +
      t +
      (why ? ` ${why}` : '')
    );
  }
}

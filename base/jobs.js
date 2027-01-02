// What people do about their own troubles. Something is wrong in a town: a cart was robbed, the store is empty, nobody keeps the road. Then
// somebody there, who is one person and has a reason, gets up and goes: after what was stolen, to a place that has bread, to the city to ask for
// guards, or for medicine. They are one more party on the roads of base/trade.js, so whatever can happen to anybody out there can happen to them, and
// whoever is playing can meet them, help them, be there before them, or hear about it afterwards. Nobody waits for the player: it all goes on alone.
//
// Kept in trade.s.jobs, plain data:
//   list    { id, kind: 'fetch'|'bread'|'plea'|'cure'|'proof', node: whose trouble it is, who: a person's id, party, day, stage, ... }. stage:
//           'out' on the way there, 'back' on the way home, 'hurt' sitting by the road, 'yours' the player has taken it over, 'over' with `how`
//   people  { id: { id, name, node, is, of, bold, honest, went, did, last } } who has ever gone for a town and lived. The same ones go again.
//   A job keeps out: the id of its 'set out', and every later deed of it names that (why), so that what came of it can be followed back.
import { because, whys } from './ledger.js';
const MOST = 6, // out at once on the whole map
  CARRY = 18, // what one person gets home with
  TALK = 14, // days a finished one is still talked about
  KIN = ['son', 'daughter', 'brother', 'sister', 'mother', 'father', 'neighbour'],
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Jobs {
  constructor(trade) {
    this.trade = trade;
    this.leave = () => false; // (robbery) => true: that one is somebody else's story
    this.ask = () => null; // (node, kind) => { id, name, bold, honest, kin: [{ id, name, word }], because } where a game knows the people of a place
    this.tell = () => {}; // (their id, { dead, by, what, n }): how it went for one of those
  }
  get s() {
    return (this.trade.s.jobs ??= { list: [], people: {} });
  }
  get day() {
    return this.trade.day;
  }
  r() {
    return this.trade.r('jobs');
  }
  of(party) {
    return this.s.list.find(j => j.party === party);
  }
  // The latest one about a robbery, or for a town.
  about(event) {
    return this.s.list.findLast(j => j.event === event);
  }
  for(node) {
    return this.s.list.findLast(j => j.node === node && j.stage !== 'over');
  }
  person(j) {
    return j.name;
  }
  home(j) {
    return this.trade.node[j.node];
  }
  store(j) {
    return this.trade.s.nodes[j.node];
  }

  // A game sends somebody of a town: kind, to a spot { x, z }, with whatever else belongs to it. Null if nobody goes.
  send(kind, node, at, o) {
    return this.for(node) ? null : this.#start(kind, this.trade.node[node], { goal: [at.x, at.z] }, { x: at.x, z: at.z, ...o }); // prettier-ignore
  }

  // A place remembers that somebody from `from` stole its bread (e, the deed), and sends the next one from there away (bread). Kept on the place as
  // spurned: { from: { e, day } } until then, or for a year.
  spurns(node, from, e) {
    const N = this.trade.s.nodes[node];
    if (N && from !== node) (N.spurned ??= {})[from] = { e: e.id, day: Math.floor(this.day) };
  }

  // Who it is that went: under their own name where a game knows them, or else the number they have here.
  soul(j) {
    return this.s.people[j.who]?.folk ?? j.who;
  }

  // Which of the people a game knows (ask) are on the road now, and so not at home.
  afoot() {
    return this.s.list
      .filter(j => this.trade.party(j.party) && j.stage !== 'over')
      .flatMap(j => this.s.people[j.who]?.folk ?? []);
  }

  // ---------------------------------------------------------------- who goes
  // Whoever has the best reason: a relative of the driver who was killed, somebody who has gone before, or somebody who was only a number until now.
  who(node, kind) {
    const { trade, s } = this,
      N = trade.s.nodes[node],
      busy = new Set(s.list.filter(j => j.stage !== 'over').map(j => j.who)),
      known = this.ask(node, kind),
      free = Object.values(s.people).filter(p => p.node === node && !busy.has(p.id) && this.day - p.last > 6),
      kin = kind === 'fetch' && N.lost && this.day - N.lost.day < 20 && N.kin?.find(k => k.bold <= 0.45); // the bold ones go after whoever did it, with a sword (trade.js)
    if (known) {
      const { id, name, bold, honest, because, kin } = known,
        old = Object.values(s.people).find(p => p.folk === id);
      if (busy.has(old?.id)) return null;
      return Object.assign(old ?? this.#new(node, { name }), { folk: id, bold, honest, because, kin: kin?.map(k => [k.id, k.name, k.word]) }); // prettier-ignore
    }
    if (kin && !Object.values(s.people).some(p => p.name === kin.name)) {
      return this.#new(node, { name: kin.name, is: kin.is, of: N.lost.name, bold: kin.bold });
    }
    if (free.length && this.r() < 0.4) return free.sort((a, b) => b.did - a.did || a.id - b.id)[0];
    return this.#new(node, {});
  }
  #new(node, o) {
    const p = {
      id: this.trade.s.next++,
      name: this.trade.name('jobs'),
      node,
      bold: this.r(),
      honest: this.r(),
      went: 0,
      did: 0,
      last: -99,
      ...o,
    };
    this.s.people[p.id] = p;
    return p;
  }
  // why: the deed it comes of, where that is not o.event
  #start(kind, n, goal, o = {}, why) {
    const { trade } = this,
      N = trade.s.nodes[n.id],
      p = this.who(n.id, kind);
    if (!p) return null;
    const j = {
        id: trade.s.next++,
        kind,
        node: n.id,
        who: p.id,
        name: p.name,
        is: p.is,
        of: p.of,
        because: p.because ?? undefined,
        day: this.day,
        stage: 'out',
        ...o,
      },
      walker = trade.out('walker', N.side, n, {
        job: j.id,
        men: [trade.man(p.bold > 0.6 ? 1 : 0, { n: p.name })],
        ...goal,
      });
    if (!walker) return null;
    if (p.folk && o.of) j.is = 'neighbour'; // the family is somebody else's to tell
    if (kind === 'cure') {
      const k = p.kin?.length && p.kin[Math.floor(this.r() * p.kin.length)]; // one of their own, where they have any
      j.ill = k ? k[1] : trade.name('jobs', [p.name, trade.node[j.to].name, n.name]);
      if (k) [j.sick, , j.kin] = k;
    }
    j.party = walker.id;
    p.went++;
    p.last = this.day;
    this.s.list.push(j);
    j.out = trade.note('set out', n, { by: n.id, name: p.name, soul: p.folk ?? p.id, what: kind, to: j.to, why: because(j.event, why), w: 0 })?.id; // prettier-ignore
    return j;
  }

  // ---------------------------------------------------------------- once a day: what is wrong, and does anybody get up
  dawn() {
    const { trade, s } = this;
    for (const j of s.list)
      if (j.stage !== 'over' && j.stage !== 'yours' && !trade.party(j.party)) this.dead(j, null);
      else if (j.stage === 'yours' && this.day > (j.until ?? j.taken + 9)) this.#broken(j);
    s.list = s.list.filter(j => j.stage !== 'over' || this.day - j.end < TALK);
    const busy = new Set(s.list.filter(j => j.stage !== 'over').map(j => j.node));
    for (const n of trade.set.nodes) {
      if (n.kind !== 'town' || busy.has(n.id) || busy.size >= MOST) continue;
      if (trade.s.nodes[n.id].folk > 7 && this.#want(n)) busy.add(n.id);
    }
    const all = Object.values(s.people);
    if (all.length > 60)
      for (const p of all
        .filter(p => !s.list.some(j => j.who === p.id))
        .sort((a, b) => a.did - b.did || a.last - b.last)
        .slice(0, all.length - 50))
        delete s.people[p.id];
  }
  #want(n) {
    const { trade } = this,
      { s } = trade,
      N = s.nodes[n.id];
    if (N.hunger > 0.3 && N.stock.food < 6 && this.r() < 0.2 + 0.5 * N.hunger) {
      const from = this.larder(n);
      if (from) return this.#start('bread', n, { to: from.id }, { to: from.id }, N.hungry);
    }
    const M = this.stolen(n);
    if (M && this.r() < 0.3 + 0.3 * N.hunger)
      return this.#start(
        'fetch',
        n,
        { goal: [M.x, M.z] },
        { event: M.id, gang: M.by, good: M.good, x: M.x, z: M.z },
      );
    const seat = trade.set.sides[N.side].seat,
      bad = trade.ledger?.deeds({ kind: 'robbed', since: this.day - 30 }, 60).filter(e => this.#ours(n, e));
    if (bad?.length > 1 && this.day - (N.asked2 ?? -99) > 40 && this.r() < 0.12) {
      N.asked2 = this.day;
      return this.#start('plea', n, { to: seat }, { to: seat, event: bad[0].id, n: bad.length });
    }
    // somebody there lies ill, and it is one of theirs (sickness.js keeps the deed that said so)
    const ill = trade.sickness.s[n.id]?.e;
    if (ill && this.r() < 0.08) {
      const way = trade.route(n.id, seat),
        far = way?.reduce((v, l) => v + trade.ways[l[0]].long, 0);
      if (far)
        return this.#start('cure', n, { to: seat }, { to: seat, ill: null, kin: KIN[Math.floor(this.r() * KIN.length)], until: this.day + 1 + ((2 * far) / 1900) * (0.75 + 0.7 * this.r()) }, ill); // prettier-ignore
    }
    return null;
  }
  #ours(n, e) {
    const from = this.trade.node[e.node];
    return e.node === n.id || (from?.kind === 'farm' && from.to === n.id);
  }
  // Something of this town's that is still lying in somebody's camp, and that nobody has gone for yet.
  stolen(n) {
    const { trade } = this;
    for (const e of trade.ledger?.deeds({ kind: 'robbed', since: this.day - 16 }, 60) ?? []) {
      if (!this.#ours(n, e) || this.day - e.day < 1 || this.about(e.id) || this.leave(e)) continue;
      const G = trade.gang(e.by),
        good = G && e.goods?.find(k => (G.hoard?.[k] ?? 0) >= 4);
      if (good) return { ...e, good };
    }
    return null;
  }
  // The nearest place that has bread to spare. Whose it is comes second when one is hungry, and that is where the trouble begins.
  larder(n) {
    const { trade } = this;
    let best = null,
      e = 1e9;
    for (const o of trade.set.nodes) {
      const N = trade.s.nodes[o.id];
      if (o === n || o.kind === 'farm' || N.folk < 6 || N.stock.food < 18 || !trade.route(n.id, o.id))
        continue;
      const d = D(n, o) * (N.side === trade.s.nodes[n.id].side ? 1 : 1.4);
      if (d < e) {
        e = d;
        best = o;
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- on the way. Everything below is called by trade.js.
  arrive(p) {
    const j = this.of(p.id);
    if (!j) return false;
    if (j.stage === 'back' || p.homeward) this.#home(j, p);
    else this[j.kind](j, p);
    return true;
  }
  // Is whoever is playing standing there too?
  #company(p) {
    const y = this.trade.you;
    return !!y && this.trade.near(p.x, p.z) && D(y, p) < 70;
  }
  #turn(j, p, why) {
    j.stage = 'back';
    j.found = why;
    p.dark = false; // from here on they sleep at night like anybody
    this.trade.back(p);
  }

  // What was stolen: first to the broken cart, then along what was dropped, then wait for the dark.
  fetch(j, p) {
    const { trade } = this,
      G = trade.gang(j.gang),
      W = this.s.people[j.who];
    if (!j.trail) {
      j.trail = this.day;
      if (!G) return this.#turn(j, p, 'nobody');
      p.goal = [G.x + (j.x > G.x ? 24 : -24), G.z + 8];
      p.wait = 6;
      return;
    }
    if (!G) return this.#turn(j, p, 'nobody');
    if (trade.day % 1 < 0.78) {
      p.goal = [p.x, p.z]; // still too light. They lie there and look.
      p.wait = 3;
      j.lying = p.dark = true;
      return;
    }
    j.lying = false;
    const n = Math.min(CARRY, Math.round(G.hoard?.[j.good] ?? 0)),
      with_ = this.#company(p);
    if (n < 2) return this.#turn(j, p, 'gone');
    const out = trade.s.parties.some(o => o.gang === G.id),
      luck = 0.34 + 0.22 * W.bold + 0.1 * Math.min(3, W.did) + (out ? 0.3 : 0) + (with_ ? 0.35 : 0) + (j.help ?? 0) - 0.02 * G.men.length, // prettier-ignore
      v = this.r();
    if (v < luck) {
      G.hoard[j.good] = 0;
      p.load[j.good] = n;
      j.got = n;
      if (with_) j.with = 'you';
      trade.note('fetched', p, { by: j.node, name: j.name, soul: this.soul(j), from: G.id, what: j.good, n, why: because(j.out), w: 1 }); // prettier-ignore
      this.onChange?.(j);
      if (W.honest < 0.12 && this.store(j).hunger < 0.4) {
        // it is a great deal, for one person, and nobody is looking
        this.#gone(W);
        trade.drop(p);
        return this.#over(j, 'kept');
      }
      return this.#turn(j, p, 'got');
    }
    if (v < luck + 0.22) return this.#turn(j, p, 'afraid');
    if (W.honest < 0.35 && this.store(j).hunger > 0.25 && this.r() < 0.6) {
      // caught, and fed, and asked what there is to go home to
      G.men.push(trade.man(1, { n: j.name }));
      this.#gone(W);
      trade.drop(p);
      trade.note('joined them', G, {
        by: j.node,
        to: G.id,
        name: j.name,
        soul: this.soul(j),
        why: because(j.out),
        w: 2,
      });
      return this.#over(j, 'joined');
    }
    if (this.r() < 0.3 && !with_) {
      trade.s.dead++;
      trade.drop(p);
      return this.dead(j, G.id);
    }
    p.men[0].hp = 0.15;
    this.hurt(p, G.id);
  }

  // Bread, from wherever there is some. They have nothing to pay with but the asking.
  bread(j, p) {
    const { trade } = this,
      N = trade.s.nodes[j.to],
      W = this.s.people[j.who],
      ours = p.side,
      war = trade.atWar(ours, N.side),
      kind = N.side === ours ? 0.9 : war ? 0.3 : 0.62 + 0.4 * (trade.s.sides[N.side].regard[ours] ?? 0),
      n = Math.min(CARRY, Math.max(0, N.stock.food - 6)),
      was = N.spurned?.[j.node];
    if (n < 4) return this.#turn(j, p, 'none');
    // the last one from there went off with a sack of theirs: this one is shown the road, and with that it is even
    if (was) {
      delete N.spurned[j.node];
      if (this.day - was.day < 96) {
        trade.note('bread refused', trade.node[j.to], { by: j.to, to: j.node, name: j.name, soul: this.soul(j), why: because(was.e, j.out), w: 1 }); // prettier-ignore
        return this.#turn(j, p, 'refused');
      }
    }
    if (this.r() < kind + (j.help ?? 0)) {
      N.stock.food -= n;
      p.load.food = j.got = n;
      if (N.side !== ours) {
        j.foe = N.side;
        trade.regard(ours, N.side, 0.05);
        trade.note('bread given', trade.node[j.to], { by: j.to, to: j.node, name: j.name, soul: this.soul(j), n, war, why: because(j.out), w: war ? 2 : 1 }); // prettier-ignore
      }
      return this.#turn(j, p, 'got');
    }
    if (W.bold > 0.5 && W.honest < 0.6) {
      N.stock.food -= n / 2;
      p.load.food = j.got = n / 2;
      trade.regard(N.side, ours, -0.05);
      trade.note('bread stolen', trade.node[j.to], { by: j.node, to: j.to, name: j.name, soul: this.soul(j), n: n / 2, why: because(j.out), w: 1 }); // prettier-ignore
      return this.#turn(j, p, 'stole');
    }
    if (N.side !== ours) trade.regard(ours, N.side, -0.04);
    this.#turn(j, p, 'refused');
  }

  // A word with whoever rules. A fair one listens; the others have a great deal to do.
  plea(j, p) {
    const { trade } = this,
      side = p.side,
      S = trade.s.sides[side],
      N = this.store(j),
      at = trade.node[j.to],
      heard =
        this.r() < 0.15 + 0.8 * (trade.courts[side].will('ear')?.just ?? 0) - 0.4 * S.uproar + (j.help ?? 0);
    // what it was about: a robbery, or what came of one (a road nobody takes), or bread that was promised and never came
    const e = trade.ledger.get(j.event),
      bread = e?.kind === 'promised',
      o = trade.note(heard ? 'heard' : 'not heard', at, { by: side, to: j.node, name: j.name, soul: this.soul(j), who: S.ruler?.name, ...(bread && { what: 'bread' }), why: because(j.out), w: 1 }); // prettier-ignore
    if (heard) {
      N.loyal = Math.min(1, N.loyal + 0.12);
      const by = [e, ...(e ? whys(e).map(id => trade.ledger.get(id)) : [])].map(d => d && trade.gang(d.by)).find(Boolean); // prettier-ignore
      if (bread) return void (trade.relief(side, j.node, 12, 3, o?.id), this.#turn(j, p, 'heard'));
      S.fear = Math.min(1, S.fear + 0.3); // the more they worry, the more of them are out on the roads
      if (by) trade.want(side, by.id, 1.5, by.x, by.z, o?.id); // whoever is sent goes because they were heard
    } else N.loyal = Math.max(0, N.loyal - 0.12);
    this.#turn(j, p, heard ? 'heard' : 'refused');
  }

  // Medicine for somebody at home. It costs what it costs, and they have what they have. Whoever is in a hurry walks through the night.
  cure(j, p) {
    const S = this.trade.s.sides[p.side],
      W = this.s.people[j.who];
    if (this.r() < 0.92 - 0.35 * (this.trade.courts[p.side].will('grain')?.greed ?? 0.5) + (j.help ?? 0)) {
      j.got = 1;
      this.#turn(j, p, 'got');
    } else this.#turn(j, p, 'dear');
    p.dark = W.bold > 0.4;
  }

  // Something that would clear somebody they know, from wherever it is said to be (send). They only want to see it, and to bring one piece of it home.
  proof(j, p) {
    const W = this.s.people[j.who],
      v = this.r(),
      luck = 0.42 + 0.25 * W.bold + (j.help ?? 0) + (this.#company(p) ? 0.3 : 0);
    if (v < luck) {
      j.got = 1;
      return this.#turn(j, p, 'got');
    }
    if (v < luck + 0.2 || !j.gang) return this.#turn(j, p, 'afraid');
    p.men[0].hp = 0.15;
    this.hurt(p, j.gang);
  }

  // Back at their own door.
  #home(j, p) {
    const { trade } = this,
      N = this.store(j),
      W = this.s.people[j.who];
    let n = 0;
    for (const k in p.load) {
      N.stock[k] += p.load[k];
      n += p.load[k];
      p.load[k] = 0;
    }
    trade.drop(p);
    if (W) W.last = this.day;
    if (j.kind === 'cure') {
      if (j.stage !== 'over' && j.got && this.day < j.until) {
        if (W) W.did++;
        return this.saved(j);
      }
      return this.late(j);
    }
    if (n >= 1) {
      if (j.kind === 'bread' || j.good === 'food') N.hunger = Math.max(0, N.hunger - 0.35);
      if (W) W.did++;
      trade.note('came home', this.home(j), { by: j.node, name: j.name, soul: this.soul(j), what: j.good ?? 'food', n: Math.round(n), from: j.kind === 'bread' ? j.to : j.gang, why: because(j.out), w: 1 }); // prettier-ignore
      if (j.with === 'you' || j.helped) this.onThanks?.(j);
      return this.#over(j, 'done');
    }
    if (j.kind === 'proof' && j.found === 'got') {
      if (W) W.did++;
      return this.#over(j, 'done');
    }
    if (j.kind === 'plea') {
      if (W && j.found === 'heard') W.did++;
      return this.#over(j, j.found === 'heard' ? 'done' : 'empty');
    }
    trade.note('came home empty', this.home(j), {
      by: j.node,
      name: j.name,
      soul: this.soul(j),
      what: j.kind,
      why: because(j.out),
      w: 0,
    });
    this.#over(j, 'empty');
  }

  saved(j, by) {
    this.trade.note('got well', this.home(j), { by: by ?? j.node, to: j.node, name: j.name, soul: this.soul(j), who: j.ill, is: j.kin, why: because(j.out), w: 1 }); // prettier-ignore
    if (j.helped) this.onThanks?.(j);
    this.#over(j, by ?? 'done');
  }
  late(j) {
    const N = this.store(j);
    N.folk = Math.max(1, N.folk - 1);
    this.trade.s.dead++;
    this.trade.note('died waiting', this.home(j), { by: j.how, to: j.node, name: j.ill, soul: j.sick, of: j.name, is: j.kin, got: !!j.got, why: because(j.out), w: 2 }); // prettier-ignore
    if (j.sick) this.tell(j.sick, { dead: true, by: null });
    this.#over(j, 'late');
  }

  // ---------------------------------------------------------------- what goes wrong
  // Robbed and beaten on the way, but alive: they sit where it happened, until they can walk or somebody comes by.
  hurt(p, by) {
    const j = this.of(p.id);
    if (!j) return;
    j.before = j.stage;
    j.stage = 'hurt';
    p.camp = p.dark = false;
    j.by = by;
    p.after = null;
    p.fight = null;
    p.men[0].hp = Math.max(0.12, p.men[0].hp);
    p.down = this.day + 1 + 0.8 * this.r();
    this.trade.note('waylaid', p, {
      by,
      to: j.node,
      name: j.name,
      soul: this.soul(j),
      why: because(j.out),
      w: 1,
    });
    this.onChange?.(j);
  }
  // On their feet again, or not.
  up(p, helped) {
    const j = this.of(p.id);
    p.down = 0;
    if (!j) return this.trade.drop(p);
    if (!helped && this.r() < 0.2) {
      this.trade.s.dead++;
      this.trade.drop(p);
      return this.dead(j, j.by, true);
    }
    p.men[0].hp = 0.4;
    this.#turn(j, p, 'beaten');
  }
  dead(j, by, slow) {
    const { trade } = this,
      N = this.store(j),
      W = this.s.people[j.who],
      side = N.side;
    N.folk = Math.max(1, N.folk - 1);
    j.by = by;
    const at = j.gang && by === j.gang ? (trade.gang(by) ?? this.home(j)) : this.home(j),
      e = trade.note('never came back', at, { by, to: j.node, name: j.name, soul: this.soul(j), what: j.kind, why: because(j.out), slow, w: 2 }); // prettier-ignore
    if (by && by !== 'you' && trade.gang(by)) trade.want(side, by, 0.5, at.x, at.z, e?.id);
    if (by && W && this.r() < 0.35)
      (trade.s.feuds ??= []).push({
        node: j.node,
        side,
        by,
        name: trade.name('jobs'),
        is: ['brother', 'sister', 'cousin'][Math.floor(this.r() * 3)],
        of: j.name,
        at: [at.x, at.z],
        from: this.day + 1.5,
        why: e?.id,
      });
    if (W) this.#gone(W, { dead: true, by });
    this.#over(j, 'dead');
  }
  #gone(W, how = { dead: true, by: null }) {
    if (W.folk) this.tell(W.folk, how); // whoever does not come home is dead to those who wait
    delete this.s.people[W.id];
  }
  #over(j, how) {
    j.stage = 'over';
    j.how = how;
    j.end = this.day;
    const W = this.s.people[j.who];
    if (W?.folk && (how === 'you' || how === 'broken' || j.helped || j.with === 'you'))
      this.tell(W.folk, {
        by: 'you',
        broken: how === 'broken',
        what: j.good ?? null,
        n: j.sent ?? j.got ?? null,
      });
    this.onChange?.(j);
  }

  // ---------------------------------------------------------------- the player's part in it
  // "Go home, I will see to it." From now on it hangs on them.
  take(j) {
    const p = this.trade.party(j.party);
    if (p) {
      p.down = 0;
      this.trade.back(p);
      p.job = null; // walks home, and waits there like everybody else
    }
    j.stage = 'yours';
    j.taken = this.day;
    this.onChange?.(j);
  }
  // Told that there is no use in going on, truly or not.
  turn(j, why = 'told') {
    const p = this.trade.party(j.party);
    if (p) this.#turn(j, p, why);
  }
  // Whoever went and is sitting at home is struck down there.
  slain(j) {
    const N = this.store(j),
      W = this.s.people[j.who];
    N.folk = Math.max(1, N.folk - 1);
    if (W) this.#gone(W, { dead: true, by: 'you' });
    j.slain = true;
    if (j.stage === 'yours') this.#over(j, 'dead');
  }
  // n of what was wanted has got there by the player's hand.
  give(j, n, good) {
    const N = this.store(j);
    N.stock[good] += n;
    if (good === 'food') N.hunger = Math.max(0, N.hunger - 0.03 * n);
    N.loyal = clamp(N.loyal + 0.06, 0, 1);
    this.trade.note(j.kind === 'bread' ? 'fed' : 'goods returned', this.home(j), {
      by: 'you',
      to: j.node,
      what: good,
      why: because(j.out),
      w: 2,
    });
    j.sent = n;
    this.#over(j, 'you');
  }
  #broken(j) {
    this.trade.note('promise broken', this.home(j), { by: 'you', to: j.node, name: j.name, soul: this.soul(j), why: because(j.out), w: 1 }); // prettier-ignore
    if (j.kind === 'cure') this.late(j);
    this.#over(j, 'broken');
    this.onBroken?.(j);
  }
}

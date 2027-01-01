// Somebody is blamed for what another did, and whether it ever comes out. Four things are kept apart here:
//   what happened        the deeds in the ledger. They are never changed, and nobody in the land can read them
//   what points to it    what somebody has seen, or has on them, or can count on their fingers: that it has come again since
//   what is believed     what somebody was told, or has worked out. It may be wrong, and it gets wronger on the way
//   what is known        what somebody saw with their own eyes, or did themselves
// A matter is opened where a wrong blame is laid, and lives in the heads of a few people. Each of them may keep it to themselves, tell somebody, say it to the face
// of whoever they think it was, or stand up where it is believed. Those who believe the other thing may hear it, or not. Whoever did it may own up. Somebody of the
// blamed one's own may go about and ask. And when nobody who knows anything is left, it stays as it is: most of them do.
//   blames({ kind, node, e, of: { id, name, from }, did: { id, name, band }, harm: [deeds], saw: [ids], good, case })   it is believed in `node` now that it was `of`
//   matters              all that are open or were lately; of(id): those in which that one is blamed
//   hears(id, M, how, o) somebody knows, or believes, something of it now. how: HOW
// What comes of it is written down as deeds of their own, each naming the blame in its why:
//   'laid at their door', 'doubted it', 'asked about it', 'kept it to themselves', 'said it to their face', 'owned up to it', 'would not hear it', 'their name was cleared'
// Kept in trade.s.matters: { id, kind, node, day, e, of, did, harm, state: 'believed' | 'doubted' | 'disputed' | 'cleared', n: how often it has come again,
//   kin: whose they were, knows: { id: { how, of: id or null where they only think that it was not that one, name, sure, from, day, e, still: they let it be } } }
import { because } from './ledger.js';
import { KINDS } from './happens.js';

const { max, min, floor, hypot } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  // how somebody has it, and how sure that makes them. The first three are knowing, the others believing
  HOW = { did: 1, saw: 0.95, hit: 0.6, again: 0.45, near: 0.5, told: 0.5, asked: 0.5 },
  KNOWS = new Set(['did', 'saw']),
  NEAR = 3000, // as far as it is the same thing that comes at night
  LONG = 4 * 96, // days, and then nobody begins with it any more
  TALK = 96, // days a matter that is settled is still remembered as one
  MOST = 24,
  FEW = 7; // as many as can know something of one matter

export class Evidence {
  constructor(trade) {
    this.trade = trade;
    trade.ledger?.hears('evidence', e => this.#deed(e));
  }
  get matters() {
    return (this.trade.s.matters ??= []);
  }
  r() {
    return this.trade.r('evidence');
  }
  one(l) {
    return l[floor(this.r() * l.length)];
  }
  is(id) {
    const p = this.trade.residents.person(id);
    return p && !p.gone ? p : null;
  }
  of(id) {
    return this.matters.filter(M => M.of.id === id);
  }
  find(id) {
    return this.matters.find(M => M.id === id) ?? null;
  }
  // Somebody has another name in the book from now on.
  renamed(a, b) {
    for (const M of this.matters) {
      for (const o of [M.of, M.did]) if (o.id === a) o.id = b;
      M.kin = M.kin.map(id => (id === a ? b : id));
      if (M.knows[a]) ((M.knows[b] = M.knows[a]), delete M.knows[a]);
      for (const k of Object.values(M.knows)) for (const f of ['of', 'from']) if (k[f] === a) k[f] = b;
    }
  }
  #note(kind, M, o) {
    return this.trade.note(kind, this.trade.node[o.node ?? M.node], { node: M.node, about: M.kind, ...(M.good && { good: M.good }), w: 1, ...o, why: because(M.e, ...(o.why ?? [])) }); // prettier-ignore
  }
  #felt(id, o) {
    this.trade.lives.happened({ who: [id], place: this.trade.node[this.is(id)?.node]?.name, ...o });
  }
  feels(p, q) {
    return q === undefined || q === null ? 0 : this.trade.homeagain.feels(p, q);
  }

  // ---------------------------------------------------------------- how one begins
  blames({ kind, node, e, of, did, harm = [], saw = [], kin, good, case: of2 }) {
    const { trade, matters } = this;
    if (!trade.node[node] || (of.id !== undefined && of.id === did.id)) return null;
    const M = { id: trade.s.next++, kind, node, day: floor(trade.day), e: e?.id, of: { ...of }, did: { ...did }, harm: harm.slice(0, 8), state: 'believed', n: 0, kin: (kin ?? this.#kin(of.id)).slice(0, 6), knows: {}, ...(good && { good }), ...(of2 !== undefined && { case: of2 }) }; // prettier-ignore
    if (did.id !== undefined) this.hears(did.id, M, 'did', { of: did.id, name: did.name });
    // under one roof one notices: there is more in the jar than there was, and nobody says why
    const near = did.id === undefined ? [] : this.trade.residents.kin(did.id).filter(p => !p.gone && p.id !== of.id && p.id !== did.id); // prettier-ignore
    if (near.length && this.r() < 0.3)
      this.hears(this.one(near).id, M, 'near', { of: did.id, name: did.name });
    for (const id of saw)
      if (id !== did.id && id !== of.id) this.hears(id, M, 'saw', { of: did.id, name: did.name });
    matters.push(M);
    if (matters.length > MOST)
      matters.splice(
        max(
          0,
          matters.findIndex(m => m.state === 'cleared'),
        ),
        1,
      );
    return M;
  }
  // Whose they are, here or wherever they came from.
  #kin(id) {
    if (id === undefined) return [];
    const { residents } = this.trade;
    return [...new Set([...residents.kin(id).map(p => p.id), ...residents.whose(id).filter(o => o.p).map(o => o.id)])]; // prettier-ignore
  }
  // The judge has heard the right one in the meantime.
  settled(of, node) {
    const M = this.matters.find(M => M.case === of && M.node === node && M.state !== 'cleared');
    if (M)
      this.#clears(M, { by: { id: M.did.id, name: M.did.name }, did: M.did, how: 'owned', judged: true });
  }
  hears(id, M, how, { of = null, name, sure = HOW[how], from, e } = {}) {
    const k = M.knows[id];
    if (k && (KNOWS.has(k.how) || k.sure >= sure)) return null;
    if (!k && Object.keys(M.knows).length >= FEW) return null;
    return (M.knows[id] = { how, of, sure: Math.round(100 * clamp(sure)) / 100, day: floor(this.trade.day), ...(name && { name }), ...(from !== undefined && { from }), ...(e !== undefined && { e }) }); // prettier-ignore
  }
  #deed(e) {
    if (e.kind === 'it was a man') return this.#unmasked(e);
    if (e.kind === 'clawed' || e.kind === 'mauled' || e.kind === 'glimpsed') return this.#again(e);
  }
  // It lies there, and it has a face. Everything that was done at night round about is put down to it: whether it was all its doing nobody asks that day.
  #unmasked(e) {
    const { trade } = this,
      harm = trade.ledger.deeds(
        { kind: ['clawed', 'mauled'], since: e.day - LONG, x: e.x, z: e.z, r: NEAR },
        40,
      ),
      others = harm.filter(h => h.band !== e.band);
    if (!harm.length) return;
    const o = trade.note('laid at their door', e, { node: e.to, to: e.to, name: e.name, soul: e.soul, from: e.from, n: harm.length, dead: harm.filter(h => h.kind === 'clawed').length, why: because(e.id, ...harm.slice(0, 3).map(h => h.id)), w: 2 }); // prettier-ignore
    if (!others.length || !o) return;
    const band = others[0].band,
      b = trade.bands?.of(band),
      c = b?.claw,
      hit = trade.ledger.deeds({ kind: 'hit it', since: e.day - LONG }, 12).filter(h => h.band === band && h.soul !== undefined && this.is(h.soul)), // prettier-ignore
      M = this.blames({ kind: 'claw', node: e.to, e: o, of: { id: e.soul, name: e.name, from: e.from }, did: { id: c?.i, name: c?.n, band }, harm: others.map(h => h.id), saw: (b?.men ?? []).slice(0, 3).map(m => m.i) }); // prettier-ignore
    // whoever struck it knows where, and that one has no such wound
    if (M && hit[0]) this.hears(hit[0].soul, M, 'hit', { e: hit[0].id });
  }
  // It was dead, and it has come again. Whoever can count may begin to wonder.
  #again(e) {
    const { trade } = this;
    for (const M of this.matters) {
      const at = trade.node[M.node];
      if (
        M.kind !== 'claw' ||
        M.state === 'cleared' ||
        e.day <= M.day ||
        hypot(at.x - e.x, at.z - e.z) > NEAR
      )
        continue;
      M.n++;
      if (this.r() > { clawed: 0.6, mauled: 0.4, glimpsed: 0.12 }[e.kind]) continue;
      const [id] = trade.some(e.to, 1),
        k =
          id !== undefined &&
          id !== e.mind &&
          this.hears(id, M, 'again', { e: e.id, sure: min(0.85, HOW.again + 0.08 * M.n) });
      if (k) this.#doubts(id, k, M, [e.id]);
    }
  }
  // The first time that somebody says aloud what does not fit.
  #doubts(id, k, M, why = []) {
    const p = id === 'you' ? { name: 'the traveller', node: M.node } : this.is(id);
    if (!p || k.said) return;
    k.said = 1;
    if (M.state === 'believed') M.state = 'doubted';
    this.#note('doubted it', M, { node: p.node, to: M.node, by: id, name: p.name, of: M.of.name, mind: M.of.id, how: k.how, n: M.n, why: [k.e, ...why] }); // prettier-ignore
  }

  // ---------------------------------------------------------------- somebody has to make up their mind, and may be told what to do (happens.js, `wrong`)
  // Whether that one knows enough of it to do something, and has not let it be.
  may(id, M) {
    const k = M.knows[id];
    return !!k && k.how !== 'did' && !k.still && k.sure >= 0.4 && id !== 'you' && !!this.is(id);
  }
  // h: the happening. way: 'say' it where it is believed, 'face' whoever they think it was, or 'leave' it.
  does(h, p, way) {
    const M = this.find(h.matter);
    if (!M || M.state === 'cleared') return null;
    const you = p.id === 'you',
      who = you ? { id: 'you', name: 'the traveller', node: M.node } : p;
    // whoever plays has it from somebody, and may have it wrong
    if (you) M.knows.you ??= { how: 'told', of: h.them, name: h.thinks, sure: 0.6, from: h.q, day: floor(this.trade.day) }; // prettier-ignore
    const k = M.knows[p.id];
    if (!k) return null;
    if (way === 'say') return this.#stands(who, k, M);
    const it = way === 'face' && k.of !== null && this.is(k.of);
    if (it) return this.#faces(who, it, k, M);
    if (way === 'face') return null; // they are not to be found
    k.still = 1;
    if (!you) this.#note('kept it to themselves', M, { node: p.node, to: M.node, by: p.id, name: p.name, of: M.of.name, mind: M.of.id, how: 'rest', quiet: 1 }); // prettier-ignore
  }

  // ---------------------------------------------------------------- day after day
  dawn() {
    const { trade } = this,
      day = floor(trade.day),
      wild = id => trade.bands?.list.some(b => b.men.some(m => m.i === id));
    trade.s.matters = this.matters.filter(M =>
      M.state === 'cleared' ? day - M.done < TALK : day - M.day < 2 * LONG,
    );
    for (const M of [...this.matters]) {
      if (M.state === 'cleared') continue;
      for (const id in M.knows) {
        if (id === 'you') continue; // they see to it themselves
        const key = M.knows[id];
        if (!this.is(id)) {
          // what nobody has told goes with them
          if (!trade.lives.past(id) && !wild(Number(id))) delete M.knows[id];
          continue;
        }
        if (key.still || key.day >= day || this.r() > 0.035) continue;
        this.#stirs(this.is(id), key, M);
        if (M.state === 'cleared') break;
      }
      if (M.state !== 'cleared' && this.r() < 0.012) this.#asks(M);
    }
  }
  #care(p) {
    return p.care ?? 0.5;
  }
  // One who knows something, on a day when it will not leave them alone.
  #stirs(p, k, M) {
    if (k.how === 'did') return this.#owns(p, k, M);
    // now and then they go about with it for some days, and would like to be told what to do
    const H = this.trade.happens;
    if (H && !k.mulled && this.r() < 0.4) {
      k.mulled = 1;
      const o = this.may(p.id, M) && KINDS.wrong.fits(H, p, this.trade.node[p.node]);
      if (o && H.begin(p, 'wrong', o)) return;
    }
    const dear = k.of === null ? 0 : max(0, this.feels(p.id, k.of)),
      fear =
        k.of === null
          ? 0
          : (this.trade.lives.marks(p.id, this.trade.day).find(m => m.about === k.of)?.fear ?? 0),
      u = this.r();
    // whoever did it is of their own house, or dear to them, or they are afraid, or it is simply easier
    if (u < 0.1 + (k.how === 'near' ? 0.45 : 0) + 0.5 * dear + 0.4 * fear - 0.15 * this.#care(p)) {
      k.still = 1;
      if (KNOWS.has(k.how)) this.#note('kept it to themselves', M, { node: p.node, to: M.node, by: p.id, name: p.name, of: M.of.name, mind: M.of.id, how: dear > fear ? 'dear' : fear > 0 ? 'fear' : 'rest', quiet: true, w: 0 }); // prettier-ignore
      return;
    }
    // one has said it once or twice, and then there is the hay to bring in
    if (this.r() < 0.42) k.still = 1;
    const it = k.of !== null && this.is(k.of);
    if (it && it.node === p.node && k.sure > 0.4 && u < 0.4 + 0.3 * (p.bold ?? 0.5))
      return this.#faces(p, it, k, M);
    if (p.node === M.node && k.sure >= 0.4 && u > 0.55) return this.#stands(p, k, M);
    this.#tells(p, k, M);
  }
  // To somebody of their own, or of the blamed one's, or whoever is there. It loses something on the way, and now and then it is another name that arrives.
  #tells(p, k, M) {
    const { trade } = this,
      { kin } = M,
      own = trade.residents.kin(p.id).map(q => q.id),
      to = [...(this.r() < 0.5 ? kin : []), ...(this.r() < 0.5 ? own : []), ...trade.some(this.r() < 0.3 ? M.node : p.node, 2)]
        .map(id => this.is(id))
        .find(q => q && q.id !== p.id && q.id !== k.of && q.id !== M.of.id && !(q.id in M.knows)); // prettier-ignore
    if (!to) return;
    let { of, name } = k;
    if (of !== null && this.r() < 0.12) {
      const wrong = trade.some(p.node, 3).map(id => this.is(id)).find(q => q && ![of, p.id, to.id, M.of.id].includes(q.id)); // prettier-ignore
      if (wrong) ((of = wrong.id), (name = wrong.name));
    }
    const sure = k.sure * clamp(0.75 + 0.3 * this.feels(to.id, p.id), 0.35, 0.95),
      q = this.hears(to.id, M, 'told', { of, name, sure, from: p.id });
    if (!q) return;
    this.#doubts(p.id, k, M);
    this.#felt(to.id, { thing: M.of.name, did: 'heard', wonder: 0.3, wrong: 0.2, ...(kin.includes(to.id) && { relief: 0.4, wrong: 0.6 }) }); // prettier-ignore
  }
  // Somebody of the blamed one's own goes about and asks. They find whoever knows something, or a good many people who have work to do.
  #asks(M) {
    if ((M.asked ?? 0) > 2) return;
    const { trade } = this,
      kin = M.kin
        .filter(id => !(id in M.knows))
        .map(id => this.is(id))
        .filter(Boolean),
      p = kin.length && this.one(kin);
    if (!p || this.r() > 0.3 + 0.5 * this.#care(p)) return;
    M.asked = (M.asked ?? 0) + 1;
    const open = Object.entries(M.knows).filter(
        ([id, k]) => k.how !== 'did' && this.is(id) && (!k.still || this.r() < 0.3),
      ),
      met = open.length && this.r() < 0.55 ? this.one(open) : null;
    this.#note('asked about it', M, { to: M.node, by: p.id, name: p.name, of: M.of.name, mind: M.of.id, how: met ? 'heard' : 'nothing', ...(met && { from: met[0], other: this.is(met[0]).name }) }); // prettier-ignore
    if (met) this.hears(p.id, M, 'asked', { of: met[1].of, name: met[1].name, sure: max(0.45, 0.9 * met[1].sure), from: met[0] }); // prettier-ignore
  }
  // Said to the face of whoever they think it was.
  #faces(p, it, k, M) {
    if (k.faced) return this.#tells(p, k, M);
    k.faced = 1;
    const right = it.id === M.did.id,
      gives = right && this.r() < 0.35 * this.#care(it) + 0.15 * k.sure,
      e = this.#note('said it to their face', M, { node: p.node, to: M.node, by: p.id, name: p.name, mind: it.id, other: it.name, of: M.of.name, did: gives ? 'owned' : right ? 'denied' : 'wrong' }); // prettier-ignore
    this.#felt(it.id, {
      to: p.id,
      living: 1,
      thing: M.of.name,
      did: 'accused',
      ...(right ? { danger: 0.5 } : { wrong: 0.6, hurt: 0.3 }),
    });
    if (gives) return this.#clears(M, { by: it, did: M.did, how: 'owned', why: [e?.id] });
    if (!right)
      k.sure = Math.round(100 * k.sure * 0.5) / 100; // it did not look like that on them
    else k.sure = min(0.95, k.sure + 0.1);
  }
  // Whoever did it, and somebody else has it on them. Some can't live with that. Most can.
  #owns(p, k, M) {
    const v =
      0.3 * this.#care(p) +
      0.3 * max(0, this.feels(p.id, M.of.id)) +
      (M.state === 'believed' ? 0 : 0.1) -
      0.08 -
      0.2 * (p.bold ?? 0.5);
    if (this.r() < v) return this.#clears(M, { by: p, did: M.did, how: 'owned' });
    if (this.r() < 0.5) k.still = 1;
  }
  // In front of those who believe it.
  #stands(p, k, M) {
    const { trade } = this,
      l = Object.entries(M.knows).filter(
        ([id, o]) => o.how !== 'did' && o !== k && this.is(id)?.node === M.node,
      ),
      word = 0.85 * k.sure + 0.35 * l.reduce((a, [, o]) => a + o.sure, 0) + 0.05 * min(6, M.n),
      // it is hard to have been wrong, and harder when somebody is dead of it
      hard = 0.9 + (this.is(M.of.id) ? 0 : 0.15) + 0.35 * this.r();
    this.#doubts(p.id, k, M);
    if (word > hard)
      return this.#clears(M, { by: p, did: k.of === null ? null : { id: k.of, name: k.name }, how: k.how });
    k.stood = (k.stood ?? 0) + 1;
    if (k.stood > 1) k.still = 1;
    if (M.state !== 'disputed' || k.stood === 1) this.#note('would not hear it', M, { to: M.node, by: p.id, name: p.name, of: M.of.name, mind: M.of.id, how: k.how }); // prettier-ignore
    M.state = 'disputed';
    for (const id of trade.some(M.node, 2)) if (id !== p.id) this.#felt(id, { to: p.id, living: 1, thing: M.of.name, did: 'would not hear', wrong: 0.2 }); // prettier-ignore
  }

  // ---------------------------------------------------------------- and it comes out
  // did: who they say it was instead, or null where they only know that it was not that one.
  #clears(M, { by, did, how, why = [], judged }) {
    const { trade } = this,
      day = floor(trade.day),
      own = how === 'owned',
      it = did?.id !== undefined ? this.is(did.id) : null,
      e0 = own && this.#note('owned up to it', M, { to: M.node, by: by.id, name: by.name, of: M.of.name, mind: M.of.id, why }),
      e = this.#note('their name was cleared', M, { to: M.node, name: M.of.name, soul: M.of.id, by: by.id, other: by.name, how, ...(did?.name && { of: did.name, mind: did.id }), n: day - M.day, why: [e0?.id, ...why], w: 2 }); // prettier-ignore
    M.state = 'cleared';
    M.done = day;
    const kin = M.kin.filter(id => this.is(id)),
      there = trade.some(M.node, 3).filter(id => id !== by.id && id !== did?.id && !kin.includes(id));
    if (this.is(M.of.id))
      this.#felt(M.of.id, { to: by.id, living: 1, did: 'was believed by', good: 0.7, relief: 0.9 });
    for (const id of kin)
      this.#felt(id, { thing: M.of.name, did: 'was right about', loss: 0.4, relief: 0.6, wrong: 0.4 });
    for (const id of there)
      this.#felt(id, { thing: M.of.name, did: 'was wrong about', wrong: 0.5, loss: 0.3 });
    if (it) {
      for (const id of [...there, ...kin]) this.#felt(id, { to: it.id, living: 1, did: 'let another carry it', wrong: own ? 0.35 : 0.7 }); // prettier-ignore
      this.#felt(it.id, { thing: M.of.name, did: own ? 'owned up over' : 'was found out over', danger: 0.4, ...(own ? { relief: 0.8 } : { hurt: 0.5 }) }); // prettier-ignore
    }
    if (!judged && M.case !== undefined && did && did.id === M.did.id)
      trade.owns.book(M.node).truth(M.case, day);
    // then it is still out there, and they sit up for it again
    if (M.kind === 'claw')
      for (const n of trade.set.nodes) {
        const at = trade.node[M.node];
        if (n.kind === 'city' || hypot(n.x - at.x, n.z - at.z) > NEAR / 2) continue;
        const N = trade.s.nodes[n.id];
        N.wakes = floor(max(N.wakes ?? 0, day + 30));
      }
    return e;
  }
}

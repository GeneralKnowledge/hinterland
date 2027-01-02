// Three stories set up on purpose and then left alone (Reuben, 1 January 2027): node hinterland/tools/followed.mjs [cow,boat,apprentice] [worlds, as 1,2,3] [years=3]
//   cow          a farmer's cow is stolen: is it missed, sold or found again, does the milk stop, and whose affair does it become?
//   boat         a fisher of Saltwick with a loan on the boat goes to live in the wild, the boat is lost, and years later they come home
//   apprentice   somebody who learns a trade goes away for years, the master dies, and they come home
// Only the first event of each is caused here, and what fate has to do in between (a boat lost, a master's death); everything else has to come of the world itself.
// Each step says yes, no, or that the game has no way to do it yet; `by hand` is what this tool had to do because nothing in the game does. Last, what came of
// it: every deed whose causes lead back to the beginning, in how many systems, among how many people and houses. Nobody plays. It reads trade.owns where there is one.
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const [, , which = 'cow,boat,apprentice', worlds = '1', years = 3] = process.argv,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();

// Everything in here runs in the page.
function inside(stories) {
  const g = window.game,
    T = g.roads.trade,
    R = T.residents,
    { L, b } = g.village,
    A = L.animals,
    P = T.ports.of('saltwick'),
    YEAR = 96,
    books = { land: new Map(), village: new Map() },
    wrote = new Map(), // which file wrote a deed
    milk = [],
    day = () => Math.floor(g.date());
  Error.stackTraceLimit = 14;
  const writer = () =>
    new Error().stack.split('\n').slice(2).filter(l => !/ledger\.js|book\.js|<anonymous>|Trade\.note|Port\.note|#note|#tell/.test(l)).map(l => l.match(/([\w-]+\.js):\d+:\d+/)?.[1]).find(Boolean) ?? 'this tool'; // prettier-ignore
  T.ledger.hears('followed', e => (books.land.set(e.id, e), wrote.set(e.id, writer())));
  const tell = b.tell.bind(b),
    gain = L.gain.bind(L);
  b.tell = (...a) => {
    const id = tell(...a);
    books.village.set(id, b.get(id));
    wrote.set(id, writer());
    return id;
  };
  L.gain = (h, what, n) => (what === 'milk' && milk.push([day(), h, n]), gain(h, what, n));
  const now = l => l?.findLast(x => x.until === null)?.who ?? null,
    named = p => (p && b.w.people.some(q => q.id === p) ? b.get(p).name : p),
    // what came of a deed: everything that names it, or something that came of it, as its cause
    follows = (book, id) => {
      const l = [id];
      for (const e of book.values())
        if (!l.includes(e.id) && [].concat(e.why ?? []).some(w => l.includes(w))) l.push(e.id);
      return l.slice(1).map(id => book.get(id));
    },
    said = e => (books.village.has(e.id) ? g.village.said.what(null, e) : window.told(e)),
    out = {},
    step = (k, what, is, how = '') =>
      out[k].steps.push([what, is === true ? 'yes' : is === false ? 'NO' : is, how]),
    goWild = (id, why) => {
      const q = R.person(id);
      if (!q) return null;
      const B = T.bands.list.filter(x => !x.holds).sort((x, y) => y.men.length - x.men.length)[0],
        man = T.bands.fetches(q, why);
      if (!man) return null;
      const m = { ...man, tier: 1, hp: 0.95 };
      B.men.push(m);
      return { i: m.i, band: B, name: q.name, node: q.node, left: day() };
    },
    // home again, if they are still out there and have not come by themselves
    comesHome = o => {
      const there = T.bands.list.find(B => [...B.men, ...(B.folk?.kept ?? [])].some(m => m.i === o.i));
      if (there) {
        there.men = there.men.filter(m => m.i !== o.i);
        if (there.folk?.kept) there.folk.kept = there.folk.kept.filter(m => m.i !== o.i);
        return [R.enters(o.i, o.node, { name: o.name, why: 'home again' }), 'by hand'];
      }
      const at = Object.entries(T.lives.s.past ?? {}).find(([, q]) => q.was === o.id)?.[0];
      const q = R.person(o.id),
        live = q && !q.gone ? q : at && R.person(at);
      if (live && !live.gone) return [live, 'by themselves'];
      return [
        null,
        o.home ? 'came home by themselves, and has died since' : at ? 'still on the road' : 'died out there',
      ];
    },
    // the day somebody is there again
    sees = o => {
      const q = R.person(o.id);
      if (day() > o.left + 1 && q && !q.gone) o.home ??= day();
    },
    acts = {};

  // ------------------------------------------------------------------ the cow
  acts.cow = {
    at: {
      // the twelfth day of summer: ten days on either side are the same season
      36() {
        const c = A.all.find(t => {
            const h = now(t.own);
            return (
              h?.[0] === 'h' && h === now(t.live) && !t.more.bull && A.grown(t) && b.members(h).length > 1
            );
          }),
          h = now(c?.own),
          poor = L.grown().filter(p => L.home(p) && L.home(p) !== h && b.place(p) === b.place(h)).sort((x, y) => L.temper(x).dutiful + L.lasts(L.home(x)) / 20 - L.temper(y).dutiful - L.lasts(L.home(y)) / 20)[0], // prettier-ignore
          o = (this.o = {
            cow: c?.id,
            name: c?.name,
            h,
            owner: L.head(h),
            thief: poor,
            v: b.day,
            to: L.home(poor),
            day: day(),
          });
        o.e = b.tell('theft', { by: poor, to: h, what: c.id, n: 1, place: b.place(h), w: 3 });
        A.move(c.id, o.to, o.e, 'stolen');
        L.hear(poor, o.e);
        // as with every other theft (takes() in days.js): somebody may have seen it, and in the house they guess at somebody poor whom they do not like
        L.sees(o.e, [poor, ...b.members(h)], 0.4);
        const like = q => (L.lasts(L.home(q)) < 4 ? 0.35 : 0) - L.feel(o.owner, q),
          guess = L.grown().filter(q => L.home(q) && L.home(q) !== h && b.place(q) === b.place(h)).sort((x, y) => like(y) - like(x))[0]; // prettier-ignore
        for (const q of b.members(h)) if (L.age(q) > 8) L.hear(q, o.e, { how: 'worked out', sure: 0.35, as: { by: guess && like(guess) > 0.35 ? guess : null } }); // prettier-ignore
      },
    },
    daily() {
      const { o } = this;
      if (o && !o.knew) o.knew = structuredClone(b.knows(o.owner, o.e) ?? b.knows(o.h, o.e));
    },
    ends() {
      const { o } = this,
        c = b.get(o.cow),
        ev = [...books.village.values()].filter(e => e.day >= o.v),
        k = 'cow',
        about = ev.filter(e => e.what === o.cow && e.id !== o.e),
        came = follows(books.village, o.e),
        sum = (h, a, z) =>
          Math.round(milk.filter(([d, q]) => q === h && d >= a && d < z).reduce((v, m) => v + m[2], 0)),
        fam = new Set([
          ...b.w.people.filter(p => b.is(p.id) && L.home(p.id) === o.to).map(p => p.id),
          o.thief,
        ]);
      out[k].title = `${named(o.owner)} owns the cow ${o.name}; ${named(o.thief)} takes her`;
      out[k].first = [books.village, o.e];
      step(
        k,
        'A named farmer owns the cow',
        true,
        `${named(o.owner)}, and it stands in the book that she is theirs`,
      );
      step(k, 'A robber steals her', 'by hand', 'nobody in the game but the player can take a cow');
      const knows = o.knew;
      step(
        k,
        'The farmer notices',
        knows ? 'by hand' : false,
        knows
          ? `and thinks it was ${knows.as && 'by' in knows.as ? (named(knows.as.by) ?? 'nobody they could name') : named(o.thief)}`
          : 'nobody of the house ever finds out that she is gone',
      );
      const acts = ev.filter(e => e.by === o.owner && [...came, ...about].includes(e));
      step(k, 'The farmer does something about it', acts.length > 0, acts.slice(0, 2).map(said).join('; '));
      const own = c.own.map(x => x.who),
        back = own.at(-1) === o.h;
      step(k, 'She is sold, or comes back', back || about.some(e => e.kind === 'soldcow'), about.slice(0, 3).map(said).join('; ') || `${c.end ? 'she is dead now' : `she still stands with ${named(L.head(o.to))}`}, and nothing else was ever done with her`); // prettier-ignore
      const [m0, m1, n0, n1] = [sum(o.h, o.day - 10, o.day), sum(o.h, o.day + 1, o.day + 11), sum(o.to, o.day - 10, o.day), sum(o.to, o.day + 1, o.day + 11)]; // prettier-ignore
      step(
        k,
        'The farmer has less milk',
        m1 < m0,
        `${m0} in the ten days before, ${m1} in the ten after; the thief's house ${n0} and ${n1}`,
      );
      const theirs = came.filter(
        e => [e.by, e.to, ...(e.who ?? [])].some(p => fam.has(p)) && e.by !== o.thief,
      );
      step(k, "It reaches the robber's family, or whoever bought her", theirs.length > 0, theirs.slice(0, 2).map(said).join('; ')); // prettier-ignore
    },
  };

  // The same where robbers can do it by themselves (base/driven.js): a cow of a farm, and the nearest gang.
  if (T.driven)
    acts.cow = {
      o: null,
      at: {
        36() {
          const farms = T.set.nodes.filter(n => n.kind === 'farm'),
            cows = farms.flatMap(n => T.driven.herds(n.id).flatMap(p => p.kinds.map((kind, n2) => ({ kind, n: n2, pen: p.pen, owner: p.owner, at: n })))).filter(c => c.kind === 'cow' && T.owns.is(c.owner)), // prettier-ignore
            gangs = T.s.gangs.filter(q => q.men.length && !q.held),
            near = c => Math.min(...gangs.map(q => Math.hypot(q.x - c.at.x, q.z - c.at.z))),
            c = cows.sort((x, y) => near(x) - near(y))[0];
          if (!c || !gangs.length) return;
          const gang = gangs.sort(
              (x, y) => Math.hypot(x.x - c.at.x, x.z - c.at.z) - Math.hypot(y.x - c.at.x, y.z - c.at.z),
            )[0],
            who = T.owns.is(c.owner);
          this.o = { owner: c.owner, name: who.name, at: c.at, pen: c.pen, gang: gang.name ?? 'robbers', gone: () => T.driven.lacks(c.pen).length }; // prettier-ignore
          this.o.lacked = this.o.gone();
          this.o.beast = T.driven.robs(gang, c);
          this.o.e = [...books.land.values()].findLast(e => e.kind === 'took the beast').id;
          this.o.less = this.o.gone() > this.o.lacked;
        },
      },
      daily() {
        const { o } = this;
        if (o?.beast) o.knew ||= T.lives.own(o.owner).some(m => m.thing === o.beast.name);
      },
      ends() {
        const { o } = this,
          k = 'cow';
        if (!o) return step(k, 'A named farmer owns the cow', false, 'no farm with a cow, or no robbers');
        const came = follows(books.land, o.e),
          q = o.beast,
          is = (...l) => came.filter(e => l.includes(e.kind)),
          tells = l => l.slice(0, 3).map(said).join('; '),
          sold = is('sold the beast on'),
          end = is('ate the beast', 'the beast came home'),
          gang = is('knew the robbers', 'let the robbers be', 'told the guards', 'price set', 'went for the beast', 'came too late', 'fetched the beast', 'was beaten off', 'broken'); // prettier-ignore
        out[k].title = `${o.name} of ${o.at.name} owns the cow ${q.name}; ${o.gang} drive her off`;
        out[k].first = [books.land, o.e];
        step(k, 'A named farmer owns the cow', true, `trade.owns knows her as beast:${q.id}`);
        step(k, 'A robber steals her', 'by hand', 'through the same function robbers use by themselves now');
        const acts = came.filter(e => [e.by, e.who, e.mind].includes(o.owner) || ['asked for it back', 'asked the wrong one', 'asked their people', 'saw the beast again', 'fetched it themselves'].includes(e.kind)); // prettier-ignore
        step(
          k,
          'The farmer notices',
          o.knew,
          o.knew
            ? `it stands among what has happened to ${o.name}`
            : 'nothing in what has happened to them says so',
        );
        step(k, 'The farmer does something about it', acts.length > 0, tells(acts));
        step(k, 'She is sold, or comes back', sold.length + is('the beast came home').length > 0, tells([...sold, ...end]) || (q.dead ? 'she is dead' : 'the robbers still have her')); // prettier-ignore
        step(k, 'The farmer has less milk', o.less, 'she is not in the pen, and gives none');
        const other = came.filter(e => ['made it good', 'would not answer for them', 'asked their people', 'asked for it back', 'fetched it themselves', 'let them keep it', 'would not give it back', 'brought it back'].includes(e.kind)); // prettier-ignore
        step(k, "It reaches the robber's family, or whoever bought her", other.length > 0, tells(other));
        step(k, 'The robbers hear of it', gang.length > 0, gang.slice(0, 5).map(said).join('; '));
      },
    };

  // ------------------------------------------------------------------ the boat
  acts.boat = {
    o: null,
    at: {
      6() {
        // a fisher with somebody at home, whose boat is their own
        const k = P.boats.findIndex((B, k) => {
            const p = P.at(`b${k}.0`);
            return (
              p &&
              !B.gone &&
              R.person(P.name(p.id))?.free &&
              P.s.houses[p.house]?.boat === k &&
              P.house(p.house).length > 1
            );
          }),
          p = P.at(`b${k}.0`),
          h = P.s.houses[p.house];
        this.o = { k, p: p.id, name: p.name, h: h.id, id: P.name(p.id), fam: P.house(h.id).filter(q => q !== p).map(q => [q.id, q.name]) }; // prettier-ignore
        h.coin = Math.min(h.coin, 6);
        this.lost('the first');
      },
    },
    // what the sea does; as in ports.js, when everybody gets ashore
    lost() {
      const { o } = this,
        B = P.boats[o.k],
        e = P.note('boat lost', { name: o.name, names: [], dead: 0, n: o.k + 1, who: o.id, w: 2 });
      Object.assign(B, { gone: day(), e: e.id });
      delete B.out;
      delete B.done;
      return e;
    },
    daily() {
      const { o } = this;
      if (!o) return;
      const h = P.s.houses[o.h],
        B = P.boats[o.k];
      if (h?.owes && !o.loan) o.loan = { ...h.owes };
      // the new boat is there, and most of the loan is not paid: now they go
      if (o.loan && !B.gone && !o.wild && h?.owes) {
        o.owed = Math.round(h.owes.n);
        o.wild = goWild(o.id, 'owes');
        if (o.wild) o.wild.id = o.id;
      }
      if (o.wild && !o.second && day() >= o.wild.left + 8) {
        o.second = this.lost();
        o.debt = h?.owes ? Math.round(h.owes.n) : 0;
      }
      if (o.wild) {
        // who has to pay now, and how much of it is left
        const owes = Object.values(P.s.houses).find(
          h => h.owes && (h.owes.was === o.id || h.owes.e === o.loan.e),
        );
        if (owes && owes.id !== o.h)
          o.falls = { name: P.house(owes.id)[0]?.name, n: Math.round(owes.owes.n) };
        // or it goes with one of them who has left as well
        const word = T.owns.s.words.find(
          w => w.what === 'coin' && (w.to === o.loan.to || w.of === o.loan.name),
        );
        if (word) o.word = `${word.name} still owed ${word.n} of it, wherever they had gone`;
        const place = o.wild.home && P.find(o.id)?.slot;
        if (place) o.place ??= place;
        const q = P.at(`b${o.k}.0`);
        if (q && q.id !== o.taker?.id) (o.takers ??= []).push((o.taker = { id: q.id, name: q.name, house: q.house, day: day() })); // prettier-ignore
        if (h)
          Object.assign(o, { leftOwing: h.owes ? Math.round(h.owes.n) : 0, leftCoin: Math.round(h.coin), n: P.house(o.h).length }); // prettier-ignore
        else o.gone ??= day();
      }
      if (o.wild) sees(o.wild);
      if (o.wild && !o.back && day() >= o.wild.left + this.away) [o.back, o.how] = comesHome(o.wild);
    },
    ends() {
      const { o } = this,
        k = 'boat',
        ev = [...books.land.values()];
      out[k].title = `${o.name} of Saltwick, boat ${o.k + 1}`;
      step(k, 'A fisher owns a boat, with a loan outstanding', !!o.loan, o.loan ? `${o.loan.name} of ${T.node[o.loan.node]?.name} lent for it; ${o.owed ?? 'nothing'} still owed when they went` : 'nobody lent them anything'); // prettier-ignore
      if (!o.wild) return step(k, 'They go to live in the wild', false, o.loan ? 'the new boat never came while the loan stood' : ''); // prettier-ignore
      out[k].first = [books.land, o.second.id];
      const came = follows(books.land, o.second.id),
        after = ev.filter(e => e.day > o.wild.left),
        about = after.filter(e => e.node === 'saltwick' || e.to === 'saltwick');
      step(
        k,
        'They go to live in the wild',
        'by hand',
        `with ${o.wild.band.name}, leaving ${o.fam.map(q => q[1]).join(', ')}`,
      );
      step(k, 'The boat is lost', 'by hand', 'as the rules of the sea do it');
      const debt = about.filter(e => ['paid back', 'never paid back', 'left with the debt', 'broke their word', 'kept their word'].includes(e.kind) && (e.of === o.loan.name || e.mind === o.loan.to)); // prettier-ignore
      step(k, 'The family has to deal with the debt', debt.length > 0 || o.leftOwing < o.debt || !!o.falls || !!o.word, [...debt.map(said), o.falls && `${o.falls.name} has to pay it now, ${o.falls.n} at the last count`].filter(Boolean).join('; ') || (o.leftOwing < o.debt && `they pay it off bit by bit, ${o.debt} down to ${o.leftOwing}`) || o.word || (o.gone ? 'the house is gone, and nobody asked for the coin' : `${o.leftOwing ?? 0} are still owed, and nothing has come of it`)); // prettier-ignore
      const boat = about.filter(e => e.kind === 'new boat' && e.n === o.k + 1),
        other = (o.takers ?? []).filter(q => q.id !== o.p),
        owner = T.owns?.whose?.(`boat:saltwick.${o.k}`);
      step(k, 'Somebody else takes over the boat', !!other.length && !P.boats[o.k].gone, [other.length ? `${other.map(q => q.name).join(', then ')} at the oars` : 'nobody rows it', boat.length ? 'there is a new one' : P.boats[o.k].gone ? 'it was never replaced' : '', owner ? `it belongs to ${R.person(owner)?.name ?? R.person(P.name(owner))?.name ?? owner}` : 'whose it is stands with the house, not with a person'].filter(Boolean).join('; ')); // prettier-ignore
      const q = o.back || (o.wild.home && { id: o.id });
      step(k, 'They come home', q ? (o.how === 'by hand' ? 'by hand' : true) : false, q ? `${o.how === 'by hand' ? 'by hand' : 'by themselves'}, after ${Math.round((((o.wild.home ?? day()) - o.wild.left) / 96) * 10) / 10} years, as ${q.id === o.id ? 'the same person' : 'somebody else: ' + q.id}` : o.how); // prettier-ignore
      const since = after.filter(e => e.day >= (o.wild.home ?? 1e9) && [e.who, e.by, e.mind, e.to].some(x => x && (x === q?.id || x === o.id))), // prettier-ignore
        slot = o.place;
      step(k, 'Saltwick has to find a place for them', !!slot, slot ? (slot[0] === 'b' ? `at an oar of boat ${+slot[1] + 1}` : 'work on land') : 'no work'); // prettier-ignore
      step(k, 'Somebody answers for what they left: the boat, the debt', since.some(e => /word|debt|boat|paid|asked|gave|fetched|place|others live/.test(e.kind)), since.map(said).slice(0, 3).join('; ') || 'nobody says a word about it'); // prettier-ignore
      out[k].came = came;
    },
  };

  // ------------------------------------------------------------------ the apprentice
  acts.apprentice = {
    o: null,
    at: {
      6() {
        // old enough to go by themselves, or soon
        const may = p => L.age(p) >= 15 && R.person(p) && b.is(p);
        let p = Object.keys(L.learning.s.of).filter(p => may(p) && !L.learning.of(p).done).sort((x, y) => L.age(y) - L.age(x))[0]; // prettier-ignore
        if (!p) {
          // nobody of that age learns just now: the next one begins
          const h = L.rest.homes.find(h => b.is(h) && L.learning.room(h));
          p = h && L.people().filter(q => may(q) && L.age(q) < 18 && L.home(q) !== h && q !== L.head(L.home(q)) && !L.learning.of(q)).sort((x, y) => L.age(y) - L.age(x))[0]; // prettier-ignore
          if (p) L.learning.binds(p, h);
        }
        if (!p) return;
        const l = L.learning.of(p);
        this.o = { id: p, name: named(p), age: Math.floor(L.age(p)), trade: l.trade, at: l.at, from: l.from, master: L.learning.master(l.at), kin: [...L.kin.parents(p)].filter(q => b.is(q)) }; // prettier-ignore
      },
    },
    daily() {
      const { o } = this;
      if (!o) return;
      if (!o.wild) {
        if (day() < begun + 20 || !R.person(o.id)?.free || !L.learning.of(o.id)) return;
        o.v = b.day;
        o.wild = goWild(o.id, 'hungry');
        if (o.wild) o.wild.id = o.id;
        o.e = [...books.village.values()].findLast(e => e.kind === 'wentoff' && e.by === o.id)?.id;
        return;
      }
      if (!o.died && day() >= o.wild.left + YEAR) {
        o.died = true;
        o.still = !!L.learning.of(o.id);
        o.lived = b.is(o.master) && !!L.home(o.master);
        if (o.lived) L.die(o.master, 'illness', []);
      }
      if (o.wild) sees(o.wild);
      if (o?.wild && !o.back && day() >= o.wild.left + this.away) [o.back, o.how] = comesHome(o.wild);
    },
    ends() {
      const { o } = this,
        k = 'apprentice';
      if (!o) return step(k, 'Somebody learns a trade', false, 'nobody in Birchholt or Ashcote');
      out[k].title = `${o.name}, ${o.age}, learns to be a ${o.trade} with ${named(o.master)}`;
      if (!o.wild)
        return step(
          k,
          'They leave their village',
          false,
          'nobody could go: too young, or no longer learning',
        );
      if (o.e) out[k].first = [books.village, o.e];
      const ev = [...books.village.values()].filter(e => e.day >= o.v);
      step(
        k,
        'They leave their village',
        'by hand',
        o.e ? said(books.village.get(o.e)) : 'the village has no word of it',
      );
      const next = ev.filter(e => e.kind === 'bound' && e.to && (L.home(e.by) === o.at || e.to === o.master)),
        shop = ev.filter(e => e.kind === 'tookshop');
      step(k, 'The master dies, or takes somebody else', 'by hand', [o.lived ? 'the master was made to die of an illness' : 'the master was not there any more', next.length ? `another learns there: ${next.map(e => named(e.by)).join(', ')}` : 'nobody else learns there', shop.length ? shop.map(said).join('; ') : '', o.still ? 'a year on, the place still stood in the book as theirs' : ''].filter(Boolean).join('; ')); // prettier-ignore
      const home = o.back && b.is(o.id) && L.home(o.id),
        e = ev.findLast(e => e.kind === 'backagain' && e.by === o.id);
      if (!home) return step(k, 'They come home', false, o.how);
      step(
        k,
        'They come home',
        o.how === 'by hand' ? 'by hand' : true,
        `${o.how}, ${Math.floor(L.age(o.id))} years old; ${e ? said(e) : ''}`,
      );
      const roof = b.members(home).filter(p => p !== o.id),
        knows = [...roof, ...o.kin].filter(
          (p, i, l) => b.is(p) && l.indexOf(p) === i && e && b.knows(p, e.id),
        );
      step(k, 'The household knows them again', knows.length > 0, knows.map(p => `${named(p)} (thinks ${L.feel(p, o.id).toFixed(1)} of them)`).join(', ') || (o.kin.some(p => b.is(p)) ? 'their parents do not know of it' : 'nobody of theirs is left')); // prettier-ignore
      const l = L.learning.of(o.id),
        job = L.job(o.id),
        since = ev.filter(
          x =>
            e && x.day >= e.day && x.id !== e.id && (x.by === o.id || x.to === o.id || x.who?.includes(o.id)),
        );
      step(k, 'The village finds a new place for them', !!(l || job || since.some(x => ['bound', 'tookshop', 'hired', 'wed', 'tookon'].includes(x.kind))), l ? `learns again, to be a ${l.trade}` : job ? `is ${job.what}` : `${since.some(x => x.kind === 'wed') ? 'married, but ' : ''}no work of their own; ${L.learning.skill(o.id, o.trade) > 0.02 ? `and what they know of the trade (${L.learning.skill(o.id, o.trade).toFixed(2)}) is of no use to anybody` : ''}`); // prettier-ignore
      step(
        k,
        'Something more comes of it among the others',
        since.length > 0,
        since.slice(0, 4).map(said).join('; '),
      );
    },
  };
  for (const k in acts) acts[k].away = Math.round((stories.years - 0.7) * YEAR);
  // What has to hold for whatever is somebody's (base/owns.js), looked at every day: nothing is two people's or in two places, nothing is nobody's, no debt is gone
  // without a word, and nobody answers one deed twice.
  const ANSWERS = ['asked for it back', 'asked the wrong one', 'owned to it', 'brought it back', 'let them keep it', 'would not give it back', 'gave their word', 'kept their word', 'broke their word', 'took over the boat', 'left with the debt', 'paid back', 'never paid back', 'fetched it themselves', 'asked their people', 'made it good', 'would not answer for them', 'bought another', 'the beast came home', 'saw the beast again', 'let the robbers be', 'told the guards', 'went for the beast', 'came too late', 'fetched the beast', 'was beaten off'], // prettier-ignore
    rules = {
      things: new Set(),
      words: new Map(),
      loans: new Map(),
      odd: {},
      since: {},
      n: { words: 0, settled: 0 },
    },
    wrong = (rule, t) => {
      const l = (rules.odd[rule] ??= []);
      if (!l.includes(t)) l.push(t);
    },
    // somebody, a house or a place in the book of the two villages
    inBook = id => {
      try {
        return b.is(id);
      } catch {
        return false;
      }
    },
    holds = () => {
      const { owns } = T,
        seen = new Map(),
        days = day() - begun,
        known = id => id === 'you' || /^(at|guards|rider):/.test(id) || T.gang(id) || T.bands.of(id) || owns.is(id) || owns.awaits(id) || inBook(id); // prettier-ignore
      for (const kind in owns.from)
        for (const [id, owner, holder] of owns.from[kind].all()) {
          const key = `${kind}:${id}`;
          rules.things.add(key);
          if (/^rider:/.test(owner)) rules.n.passing = (rules.pass ??= new Set()).add(key).size; // somebody riding through, with a name and in no book
          if (seen.has(key)) wrong('twice', `${key}: ${seen.get(key)} and ${owner}`);
          seen.set(key, owner);
          // the day somebody dies, or the thing is taken over, may pass
          const bad = owner == null ? 'nobody' : !known(owner) ? `${owner}, whom nobody knows` : null;
          if (!bad) delete rules.since[key];
          else if (days - (rules.since[key] ??= days) > 2) wrong('ownerless', `${key}: ${bad} (holder ${holder ?? 'none'})`); // prettier-ignore
        }
      const l = [...books.land.values()],
        late = l.filter(e => e.day >= day() - 2);
      for (const w of owns.s.words) if (!rules.words.has(w)) (rules.words.set(w, days), rules.n.words++);
      for (const [w] of rules.words) {
        if (owns.s.words.includes(w)) continue;
        rules.words.delete(w);
        if (late.some(e => /^(kept|broke) their word$|paid back$|^never to be paid$/.test(e.kind) && (e.by === w.by || e.mind === w.to)) || owns.s.words.some(v => v.to === w.to && v.by === w.by && v.what === w.what)) rules.n.settled++; // prettier-ignore
        else wrong('gone', `day ${days}: ${w.n} ${w.what} that ${w.name} owed ${w.of} (${owns.is(w.by) ? 'here' : owns.awaits(w.by) ? 'away' : 'dead'}; ${owns.is(w.to) ? 'here' : owns.awaits(w.to) ? 'away' : 'dead'})`); // prettier-ignore
      }
      for (const e of l)
        if (e.kind === 'lent for a boat' && !rules.loans.has(e.id)) rules.loans.set(e.id, { e });
      for (const [id, o] of rules.loans) {
        if (o.over) continue;
        const ports = T.ports.list ?? [P];
        if (ports.some(P => Object.values(P.s.houses).some(h => h.owes?.e === id))) continue;
        if (l.some(e => /paid back$/.test(e.kind) && e.day >= o.e.day && e.of === o.e.name))
          o.over = 'settled';
        else if (owns.s.words.some(w => w.what === 'coin' && (w.to === o.e.by || w.of === o.e.name)))
          o.over = 'word';
        else ((o.over = 'gone'), wrong('gone', `day ${days}: what ${o.e.name} lent ${o.e.of}`));
      }
    };
  const begun = day(),
    l = stories.which.filter(k => acts[k]);
  for (const k of l) out[k] = { steps: [] };
  window.follow = {
    dawn() {
      try {
        holds();
      } catch (e) {
        rules.broke ??= e.stack.slice(0, 300);
      }
      for (const k of l) {
        try {
          acts[k].at[day() - begun]?.call(acts[k]);
          acts[k].daily?.();
        } catch (e) {
          if (!out[k].broke) out[k].broke = `${day() - begun}: ${e.stack.slice(0, 300)}`;
        }
      }
    },
    ends() {
      const did = new Map();
      for (const e of books.land.values()) {
        if (!ANSWERS.includes(e.kind) || e.why === undefined || !e.why?.length) continue;
        const key = [e.kind, e.by, e.who, e.to, e.mind, e.what, e.why[0]].join('|');
        if (did.has(key)) wrong('again', `${said(e)} (day ${did.get(key).day - begun} and ${e.day - begun})`);
        did.set(key, e);
      }
      out.rules = { ...rules.n, things: rules.things.size, open: T.owns.s.words.length, loans: rules.loans.size, odd: rules.odd, broke: rules.broke, answers: did.size }; // prettier-ignore
      for (const k of l) {
        try {
          acts[k].ends();
        } catch (e) {
          out[k].broke ??= e.stack.slice(0, 400);
        }
        if (!out[k].first) continue;
        const [book, id] = out[k].first,
          came = follows(book, id),
          all = [book.get(id), ...came],
          who = new Set(all.flatMap(e => [e.by, e.to, e.mind, ...(Array.isArray(e.who) ? e.who : [e.who])]).filter(x => typeof x === 'string' && /^p\d|[:~]/.test(x))); // prettier-ignore
        out[k].chain = { deeds: came.length, systems: [...new Set(all.map(e => wrote.get(e.id)))], people: who.size, houses: new Set([...who].map(p => (/^p\d/.test(p) && b.is(p) ? L.home(p) : R.person(p)?.house)).filter(Boolean)).size, told: came.slice(0, 8).map(e => `${e.day - book.get(id).day}: ${said(e)}`) }; // prettier-ignore
        delete out[k].first;
        delete out[k].came;
      }
      return out;
    },
  };
}

const sums = {};
for (const seed of worlds.split(',').map(Number)) {
  const p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
  p.on('pageerror', e => console.error(e.stack));
  await p.addInitScript(seed => {
    window.BASE_TEST = true;
    window.BASE_DETAIL = 32;
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; // prettier-ignore
    let q = 4711 + seed;
    Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  }, seed);
  await p.goto(s.url + 'hinterland/index.html', { timeout: 240000 });
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
  await p.evaluate(async seed => {
    const g = window.game;
    document.getElementById('title').hidden = true;
    g.afresh(seed);
    g.living.settle();
    g.shell.play();
    g.roads.trade.near = () => false;
    const { told } = await import('/hinterland/js/told.js'),
      T = g.roads.trade,
      name = id =>
        T.node[id]?.name ?? T.set.sides[id]?.name ?? T.s.names?.[id] ?? T.residents.person(id)?.name ?? id;
    window.told = e => told(e, name) ?? e.kind;
  }, seed);
  await p.evaluate(inside, { which: which.split(','), years: +years });
  for (let d = 0; d < years * 96; d += 12)
    await p.evaluate(async () => {
      const g = window.game;
      for (let h = 0; h < 12 * 24; h++) {
        g.st.T += 1 / 24;
        g.st.hp = 1;
        g.living.advance(g.date());
        if (h % 24 === 0) {
          window.follow.dawn();
          await new Promise(r => setTimeout(r));
        }
      }
    });
  const out = await p.evaluate(() => window.follow.ends());
  console.log(`\n===== world ${seed}, ${years} years`);
  const { odd, broke, ...n } = out.rules;
  delete out.rules;
  console.log(`\nwhat is whose, looked at every day: ${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(', ')}${broke ? `; broke: ${broke}` : ''}`); // prettier-ignore
  for (const [rule, what] of Object.entries({
    twice: 'two people’s, or in two places',
    ownerless: 'nobody’s',
    gone: 'a debt gone without a word',
    again: 'one deed answered twice',
  })) {
    // prettier-ignore
    console.log(`  ${odd[rule] ? 'NO ' : 'ok '} ${what}: ${odd[rule]?.length ?? 0}`);
    for (const t of odd[rule]?.slice(0, 6) ?? []) console.log(`        ${t}`);
    const t = ((sums.rules ??= {})[what] ??= {});
    t[odd[rule] ? 'NO' : 'ok'] = (t[odd[rule] ? 'NO' : 'ok'] ?? 0) + 1;
  }
  for (const [k, o] of Object.entries(out)) {
    console.log(`\n${k}: ${o.title ?? ''}`);
    for (const [what, is, how] of o.steps) {
      console.log(`  ${is.padEnd(8)}${what}${how ? `: ${how}` : ''}`);
      const t = ((sums[k] ??= {})[what] ??= {});
      t[is] = (t[is] ?? 0) + 1;
    }
    if (o.chain) console.log(`  came of it: ${o.chain.deeds} deeds, ${o.chain.systems.length} systems (${o.chain.systems.join(', ')}), ${o.chain.people} people, ${o.chain.houses} houses`); // prettier-ignore
    for (const t of o.chain?.told ?? []) console.log(`      day ${t}`);
    if (o.broke) console.log('  broke: ' + o.broke);
  }
  await p.close();
}
console.log('\n===== all worlds');
for (const k in sums) for (const [what, t] of Object.entries(sums[k])) console.log(`${k}: ${what}: ${Object.entries(t).map(([is, n]) => `${is} ${n}`).join(', ')}`); // prettier-ignore
await b.close();
s.close();

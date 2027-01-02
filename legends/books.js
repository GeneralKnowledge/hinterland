// The books themselves: one for every family of the two places, one for those who came with nothing, and one for the places. Plain data, so that any page can
// show them: { id, title, sub, hook, chapters: [{ title, blocks }] }, and people() gives a card for whoever is named. A block is
//   { t: 'p', say: [text or { id, text }], by?: who told it, truth?: how it was }, { t: 'tree', roots: [{ id, text, years, nick, wed, more, kids }] },
//   { t: 'list', items: [say, ...] }.
// What a family tells of the long years before the days were counted has been handed down, from somebody who was there to a child, and on to whoever is
// alive. Each of them really lived, and at the same time. On the way numbers grow and shame is left out, and what nobody passed on is not told any more.
import { Scribe, Page, YEAR, num, many, times, up, join, lot } from './scribe.js';
import { Teller } from './matters.js';
import { now } from '../record/form.js';

const EARLY = [
    'found',
    'split',
    'rift',
    'lone',
    'camp',
    'seized',
    'claim',
    'build',
    'mixed',
    'fallen',
    'wayside',
  ],
  s = who => ({ who, as: 's' }),
  o = who => ({ who, as: 'o' });

export class Library {
  constructor(world) {
    this.S = new Scribe(world);
    this.T = new Teller(this.S);
  }
  // Every book there is, the fullest first. Made when it is opened: open(id).
  get shelf() {
    return (this.list ??= this.#shelf());
  }
  open(id) {
    const x = this.shelf.find(b => b.id === id);
    return x && { ...x, chapters: x.make() };
  }
  // The stories to open first: { book, chapter, title }, no two about the same.
  picks(most = 6) {
    const out = [],
      had = new Set();
    for (const m of this.T.all()) {
      if (out.length === most) break;
      if (m.who.slice(0, 2).some(p => had.has(p)) || ['secret', 'name'].includes(m.kind)) continue;
      for (const b of this.shelf) {
        const chapter = this.open(b.id).chapters.findIndex(c => c.title === m.title);
        if (chapter < 0) continue;
        out.push({ book: b.id, chapter, title: m.title });
        m.who.slice(0, 2).forEach(p => had.add(p));
        break;
      }
    }
    return out;
  }
  #shelf() {
    const { S } = this,
      by = new Map();
    for (const p of S.met) if (S.line(p)) (by.get(S.line(p)) ?? by.set(S.line(p), []).get(S.line(p))).push(p); // prettier-ignore
    const fam = [...by].map(([line, l]) => {
        const m = this.#of(l),
          alive = l.filter(p => S.get(p).dead === null).length;
        return { id: line, kind: 'family', title: `The Book of the ${line}`, sub: alive ? `${up(num(alive))} living` : 'None living', hook: m[0]?.title ?? null, weight: m.reduce((n, x) => n + x.score, 0) + l.length, make: () => this.#family(line, l, m) }; // prettier-ignore
      }).filter(b => by.get(b.id).length > 1 || b.weight > 15).sort((x, y) => y.weight - x.weight), // prettier-ignore
      alone = [...S.met].filter(p => !S.line(p)),
      m = this.#of(alone, 9);
    const { town, village } = S.at,
      T = S.get(town).name;
    return [
      { id: 'places', kind: 'places', title: `The History of ${T}`, sub: `and of ${S.get(village).name}`, hook: `${S.year(S.b.day) - S.year(S.get(town).since)} years`, make: () => this.#places() }, // prettier-ignore
      ...fam,
      ...(m.length ? [{ id: 'nobody', kind: 'nobody', title: 'The Book of Those Without a Family', sub: `${up(num(alone.length))} who came along the road`, hook: m[0]?.title ?? null, make: () => m.map(x => ({ title: x.title, blocks: x.make(null) })) }] : []), // prettier-ignore
    ];
  }
  // What there is to tell of these: the best of it, and not three times about the same.
  #of(l, most = 7) {
    const mine = new Set(l),
      had = {},
      out = [];
    for (const m of this.T.all()) {
      const who = m.who.filter(p => mine.has(p));
      if (!who.length || !(mine.has(m.who[0]) || mine.has(m.who[1]))) continue;
      const k = m.who[0] + (m.kind === 'faith' || m.kind === 'seat' ? m.kind : '');
      if ((had[k] ?? 0) > 1 || ['secret', 'name'].includes(m.kind)) continue;
      had[k] = (had[k] ?? 0) + 1;
      out.push(m);
      if (out.length === most) break;
    }
    return out;
  }

  // ---------------------------------------------------------------- one family
  #family(line, l, matters) {
    const chapters = [this.#before(line, l), { title: 'The family', blocks: this.#tree(line, l) }];
    for (const m of matters) chapters.push({ title: m.title, blocks: m.make(line) });
    chapters.push(this.#names(line, l), this.#others(line, l), this.#dead(line, l));
    return chapters.filter(c => c?.blocks.length);
  }
  #ups(p, line) {
    const { S } = this,
      up_ = r => [r.father, r.mother].filter(q => q && S.line(q) === line);
    const out = [];
    for (let l = up_(S.get(p)); l.length; l = l.flatMap(q => up_(S.get(q)))) out.push(...l);
    return out;
  }

  // ---- the long years
  #before(line, l) {
    const { S } = this,
      pg = new Page(S, { line }),
      living = l.filter(p => S.get(p).dead === null),
      ups = new Set(l.flatMap(p => this.#ups(p, line))),
      first = [...ups].sort((x, y) => S.get(x).born - S.get(y).born)[0] ?? l[0],
      kin = S.w.people.filter(p => p.line === line),
      blocks = [];
    const a = [],
      root = S.get(first),
      F = S.w.folks.find(f => f.id === root.folk),
      far = S.w.events.find(e => e.kind === 'beyond' && e.more?.folk === root.folk),
      came = root.came && S.get(root.came);
    if (far) a.push([`the ${F.name} came from beyond the map, because ${far.more.text}`]);
    if (came)
      a.push([o(first), ` ${line} was one of the ${num(came.n)} who came over in the year ${S.year(came.day)}, ${num(S.age(first, came.day))} years old`]); // prettier-ignore
    else
      a.push([
        `the oldest of the family anybody can name is `,
        o(first),
        `, born in the year ${S.year(root.born)}`,
      ]);
    const all = kin.filter(p => p.dead === null).length;
    a.push([`${up(num(living.length))} ${living.length === 1 ? 'of the family lives' : `${line} live`} here now`, all > living.length + 5 ? `, and there are ${all - living.length} more in the rest of the land` : '']); // prettier-ignore
    blocks.push({ t: 'p', say: pg.p(a, 0) });
    // Whatever the forebears of those who live here did, and their brothers and sisters.
    const near = new Set([...ups, ...[...ups].flatMap(p => S.kin.children(p).filter(q => S.line(q) === line)), ...l]),
      did = S.w.events.filter(e => e.day < 1 && EARLY.includes(e.kind) && near.has(e.by) && e.what !== 'graves'),
      weigh = e => e.w * 2 + (ups.has(e.by) ? 3 : 0) + ({ camp: 3, seized: 4, rift: 3, split: 3, found: 2, lone: 1 }[e.kind] ?? 0),
      best = [...did].sort((x, y) => weigh(y) - weigh(x)).filter((e, i, l) => l.slice(0, i).filter(x => x.kind === e.kind).length < 2 + 2 * ups.has(e.by)).slice(0, 8).sort((x, y) => x.day - y.day); // prettier-ignore
    for (const e of best) blocks.push(this.#handed(e, line, l, pg));
    const led = S.w.events.filter(e => e.day < 1 && e.kind === 'leader' && near.has(e.by));
    if (led.length) {
      const by = new Map();
      for (const e of led) (by.get(e.place) ?? by.set(e.place, []).get(e.place)).push(e);
      blocks.push({ t: 'p', say: pg.p([...by].slice(0, 4).map(([place, l]) => [{ place }, l.length > 1 ? ` was led by ${num(l.length)} of them, one after another: ` : ' was once led by ', ...join(l.slice(0, 7).map(e => [o(e.by), `, from the year ${S.year(e.day)}`]))]), 0) }); // prettier-ignore
    }
    const lost = S.w.events.filter(e => e.day < 1 && ['raid', 'war', 'flood', 'fire', 'seized', 'broken', 'revolt'].includes(e.kind) && e.who.some(p => near.has(p) && S.get(p).dead === e.day)).slice(-4); // prettier-ignore
    if (lost.length) blocks.push({ t: 'p', say: pg.p(lost.map(e => [`${{ raid: 'raiders', war: 'a war', flood: 'a flood', fire: 'a fire', seized: 'raiders', broken: 'the fighting at a raiders’ camp', revolt: 'a rising' }[e.kind]} took `, ...join(e.who.filter(p => near.has(p) && S.get(p).dead === e.day).slice(0, 4).map(p => [o(p)])), ` in the year ${S.year(e.day)}`]), 0) }); // prettier-ignore
    return { title: 'Where they came from', blocks };
  }
  // From whoever was there to somebody alive today, through people who knew each other. Null: nobody passed it on.
  chain(p, l) {
    const { S } = this;
    let best = null;
    for (const q of l) {
      if (S.get(q).dead !== null || S.age(q) < 14) continue;
      if (q === p) return [p];
      // the way up from q to p, through either parent
      const way = this.#way(q, p);
      if (!way) continue;
      const path = way.reverse(), // from p down to q
        said = [p];
      let i = 0;
      while (i < path.length - 1) {
        const from = S.get(path[i]);
        let j = path.length - 1;
        // whoever was at least seven when the other was still alive
        while (j > i && from.dead !== null && S.get(path[j]).born + 7 * YEAR > from.dead) j--;
        if (j === i) break;
        said.push(path[j]);
        i = j;
      }
      if (i === path.length - 1 && (!best || said.length < best.length || (said.length === best.length && S.get(q).born < S.get(best.at(-1)).born))) best = said; // prettier-ignore
    }
    return best;
  }
  #way(q, p, deep = 9) {
    if (q === p) return [q];
    if (!deep) return null;
    const r = this.S.get(q);
    for (const x of [r.father, r.mother]) {
      const w = x && this.#way(x, p, deep - 1);
      if (w) return [q, ...w];
    }
    return null;
  }
  #handed(e, line, l, pg) {
    const { S, T } = this,
      way =
        this.chain(e.by, l) ??
        S.kin
          .parents(e.by)
          .map(p => this.chain(p, l))
          .find(Boolean) ??
        null, // or through a brother or sister
      when = T.when(e.day).replace(/in the \w+ of the year/, 'in the year'),
      real = S.tell(e);
    if (!way)
      return { t: 'p', say: pg.p([[when, ...real]], 0), by: ['Nobody in the family tells this any more.'] };
    // Told once more: numbers grow, and what is hard to say of one's own is said more gently.
    let n = e.n,
      kind = e.kind;
    for (const [i] of way.slice(1).entries()) {
      if (n && ['found', 'split', 'camp', 'seized'].includes(e.kind) && lot(e.id, line, i) < 0.55)
        n = Math.round(n * (1.2 + 0.5 * lot(e.id, i)));
      if (['camp', 'seized'].includes(e.kind) && lot(e.id, line, 'shame', i) < 0.6) kind = 'soft' + e.kind;
    }
    const soft = {
        softcamp: () => [s(e.by), ` led ${num(n - 1)} others out of `, { place: e.more.from }, ' into the woods, because they would not be told how to live'],
        softseized: () => [s(e.by), ' came to ', { place: e.place }, ' when somebody had to put it in order, and stayed to lead it'],
      }, // prettier-ignore
      say = soft[kind]?.() ?? S.tell({ ...e, n }),
      t = way.at(-1),
      from = way.at(-2),
      word = from && (S.word(t, from) ?? this.#far(t, from)),
      by =
        way.length === 1
          ? [{ id: t, text: S.name(t, line) }, ' was there.']
          : [{ id: t, text: S.name(t, line) }, ` tells it, and had it from ${S.get(t).sex === 1 ? 'her' : 'his'} ${word} `, { id: from, text: S.get(from).name }, way.length === 2 ? (from === e.by ? ', who was there.' : ', who was alive then.') : `, who had it from ${way.length === 3 ? 'somebody who was there' : 'those before'}.`]; // prettier-ignore
    const changed = kind !== e.kind || n !== e.n;
    return { t: 'p', say: pg.p([[when, ...say]], 0), by, ...(changed && { truth: new Page(S, { line }).p([[when, ...real]], 0) }) }; // prettier-ignore
  }
  #far(t, p) {
    for (let g = 1, l = [t]; g < 9; g++) {
      l = l.flatMap(x => this.S.kin.parents(x));
      if (l.includes(p)) return `${'great-'.repeat(Math.max(0, g - 2))}${g > 1 ? 'grand' : ''}${this.S.get(p).sex === 1 ? 'mother' : 'father'}`; // prettier-ignore
    }
    return 'kinsman';
  }

  // ---- the tree: those who live here, those before them, and how many others there were
  #tree(line, l) {
    const { S } = this,
      in_ = new Set([...l, ...l.flatMap(p => this.#ups(p, line))]),
      kids = p => S.kin.children(p).filter(q => S.line(q) === line),
      node = p => {
        const r = S.get(p),
          all = kids(p),
          shown = all.filter(q => in_.has(q)),
          wed = r.wed.at(-1)?.who,
          n = S.nicks(p)[0];
        return {
          id: p,
          text: S.name(p, line),
          years: `${S.year(r.born)}${r.dead !== null ? `–${S.year(r.dead)}` : ''}`,
          dead: r.dead !== null,
          here: S.met.has(p),
          nick: n?.text ?? null,
          wed: wed ? { id: wed, text: S.name(wed, line) } : null,
          more: all.length - shown.length,
          kids: shown.sort((x, y) => S.get(x).born - S.get(y).born).map(node),
        };
      },
      tops = [...in_].filter(p => !S.kin.parents(p).some(q => in_.has(q))),
      roots = tops.filter((p, i) => !tops.slice(0, i).some(q => S.get(p).wed.some(x => x.who === q))); // a couple once
    return [{ t: 'tree', roots: roots.map(node) }];
  }

  // ---- what they are called, and since when
  #names(line, l) {
    const { S, T } = this,
      pg = new Page(S, { line }),
      items = [];
    const mine = S.legends.names.filter(n => n.stuck !== null && ((n.house && l.some(p => now(S.get(p).homes) === n.who)) || (!n.house && S.line(n.who) === line && (S.met.has(n.who) || l.some(q => this.#way(q, n.who)))))); // prettier-ignore
    const seen = new Set();
    for (const n of mine) {
      if (seen.has(n.who + n.kind)) continue;
      seen.add(n.who + n.kind);
      const when = `${S.season(n.day)} of the year ${S.year(n.day)}`;
      if (n.house) {
        const src = S.legends.names.find(x => x.id === n.from);
        items.push(pg.p([[`The whole house is called ${n.text}`, src ? ' after ' : '', ...(src ? [o(src.who)] : []), `, since the ${when}`], n.unfair ? ['nobody else who lives there ever did anything of the kind'] : null], 0)); // prettier-ignore
      } else if (n.dead) {
        const e = S.get(n.why[0]);
        items.push(pg.p([[o(n.who), `, dead since the year ${S.year(S.get(n.who).dead ?? 0)}, is ${n.text} when the family talks of old times. `, o(n.by), ' calls ', { who: n.who, as: 'x' }, ` that, because in the year ${S.year(e.day)} `, ...S.tell(e)]], 0)); // prettier-ignore
      } else {
        const e = S.get(n.why.at(-1)),
          wrong = n.unfair ? S.person(e.by, e.day) : null;
        items.push({ say: pg.p([[o(n.who), ` is ${n.text}. ${up(T.why(n))}, and `, o(n.by), ` said it first, in the ${when}`], n.end !== null ? ['hardly anybody says it now'] : null], 0), ...(wrong && { truth: new Page(S, { line }).p([['that was ', o(wrong), '. The name belongs to somebody else']]) }) }); // prettier-ignore
      }
    }
    return { title: 'What people call them', blocks: items.length ? [{ t: 'list', items: items.map(x => (Array.isArray(x) ? { say: x } : x)) }] : [] }; // prettier-ignore
  }

  // ---- what others say, and what nobody says
  #others(line, l) {
    const { S, T } = this,
      mine = new Set(l),
      pg = new Page(S, { line }),
      blocks = [];
    const guilty = T.days.filter(e => e.kind === 'punished' && mine.has(e.to)),
      by = new Map();
    for (const e of guilty) (by.get(e.to) ?? by.set(e.to, []).get(e.to)).push(e);
    if (by.size) {
      const c = [...by].sort((x, y) => y[1].length - x[1].length).slice(0, 5).map(([p, l]) => [o(p), ` ${times(l.length)}`, ` for ${[...new Set(l.map(e => S.deed(e)).filter(Boolean))].slice(0, 2).join(' and for ') || 'something nobody wrote down'}`]); // prettier-ignore
      blocks.push({ t: 'p', say: pg.p([['the family does not bring this up, but the neighbours remember who has stood before the leader: ', ...join(c)]]) }); // prettier-ignore
    }
    for (const m of T.all().filter(m => m.kind === 'secret' && m.who.some(p => mine.has(p))).slice(0, 3)) blocks.push(...m.make(line)); // prettier-ignore
    // Whom they get on with, house by house, and whom not.
    const sum = new Map();
    for (const r of S.w.ties) {
      if (!mine.has(r.a) || !S.met.has(r.b) || S.get(r.a).dead !== null || S.get(r.b).dead !== null) continue;
      const k = S.line(r.b);
      if (!k || k === line) continue;
      const x = sum.get(k) ?? { v: 0, n: 0, worst: null };
      x.v += r.v;
      x.n++;
      if (!x.worst || r.v < x.worst.v) x.worst = r;
      sum.set(k, x);
    }
    const f = [...sum].filter(([, x]) => x.n > 1).map(([k, x]) => ({ k, v: x.v / x.n, worst: x.worst })).sort((x, y) => y.v - x.v); // prettier-ignore
    if (f.length > 1) {
      const bad = f.filter(x => x.worst.v < -0.25).sort((x, y) => x.worst.v - y.worst.v)[0];
      blocks.push({ t: 'p', say: pg.p([[`they get on best with the ${f[0].k}`], bad ? ['the worst blood is with the ', bad.k, ': ', o(bad.worst.a), ' cannot stand ', o(bad.worst.b)] : null]) }); // prettier-ignore
    }
    return { title: 'What the neighbours say', blocks };
  }

  #dead(line, l) {
    const { S } = this,
      pg = new Page(S, { line }),
      items = l
        .filter(p => S.get(p).dead !== null)
        .sort((x, y) => S.get(x).dead - S.get(y).dead)
        .map(p => {
          const e = S.events(p).find(e => e.kind === 'died');
          return { say: pg.p([[s(p), ' ', ...(e ? S.tell(e).slice(1).map(x => (typeof x === 'string' ? x.trim() : x)) : ['died']), ` in the ${S.season(S.get(p).dead)} of the year ${S.year(S.get(p).dead)}, ${S.age(p, S.get(p).dead) ? `${num(S.age(p, S.get(p).dead))} years old` : 'not yet a year old'}`]]) }; // prettier-ignore
        });
    return { title: 'Those they have buried', blocks: items.length ? [{ t: 'list', items }] : [] };
  }

  // ---------------------------------------------------------------- the places
  #places() {
    const { S, T } = this,
      { town, village } = S.at,
      old = S.w.events.filter(e => e.day < 1 && (e.place === town || e.place === village || (e.by === town && ['war', 'raid', 'broken'].includes(e.kind)))), // prettier-ignore
      chapters = [],
      yr = e => `in the year ${S.year(e.day)}, `,
      paras = (l, pg, n = 3) => {
        const out = [];
        for (let i = 0; i < l.length; i += n) out.push({ t: 'p', say: pg.p(l.slice(i, i + n), 0) });
        return out;
      };
    for (const p of [town, village]) {
      const pg = new Page(S),
        name = S.get(p).name,
        here = old.filter(e => e.place === p),
        l = here.filter(e => ['found', 'split', 'build', 'war', 'raid', 'seized', 'rift', 'fallen'].includes(e.kind) && (e.w > 1 || e.what === 'graves')), // prettier-ignore
        why = S.get(p).why && S.get(S.get(p).why),
        rift = why?.why.map(x => S.get(x)).find(x => x.kind === 'rift'),
        first = [...(rift && !l.includes(rift) ? [[yr(rift), ...S.tell(rift)]] : []), ...l.map((e, i) => [i && l[i - 1].day === e.day ? '' : yr(e), ...S.tell(e)])], // prettier-ignore
        few = first.length > 20 ? [...first.slice(0, 14), ...first.slice(-6)] : first,
        again = [
          ['flood', n => `the river has flooded it ${n}`],
          ['fire', n => `fire has gone through it ${n}`],
          ['hunger', n => `${n} there was not enough to eat`],
          ['sickness', n => `${n} a sickness went from house to house`],
        ].map(([k, f]) => {
          const x = [...new Set(here.filter(e => e.kind === k).map(e => S.year(e.day)))];
          return x.length ? [`${f(times(x.length))}, in the year${x.length > 1 ? 's' : ''} `, ...join(x.map(String))] : null;
        }), // prettier-ignore
        grew = here.filter(e => e.kind === 'grow').at(-1),
        now_ = S.w.people.filter(
          q => q.dead === null && now(q.homes) && S.get(now(q.homes)).place === p,
        ).length;
      chapters.push({ title: `How ${name} came to be`, blocks: [...paras(few, pg), ...(again.some(Boolean) ? [{ t: 'p', say: pg.p(again, 0) }] : []), ...(grew ? [{ t: 'p', say: pg.p([[yr(grew), ...S.tell(grew)], now_ > 50 ? `${now_} live there today` : null], 0) }] : [])] }); // prettier-ignore
    }
    const pg = new Page(S),
      led = S.w.posts.find(x => x.id === S.at.seat).held;
    chapters.push({ title: `Those who led ${S.get(town).name}`, blocks: [{ t: 'list', items: led.map(x => {
      const e = x.why && S.get(x.why),
        nick = S.nicks(x.who)[0];
      return { say: [{ id: x.who, text: S.get(x.who).name + (S.line(x.who) ? ` ${S.line(x.who)}` : '') }, `${nick ? `, ${nick.text}` : ''}, from the year ${S.year(x.from)}${x.until === null ? ' until today' : ` to ${S.year(x.until)}`}${e?.kind === 'leader' && e.to && S.word(e.to, x.who) ? `. ${up({ son: 'the son', daughter: 'the daughter', brother: 'a brother', sister: 'a sister', nephew: 'a nephew', niece: 'a niece', grandson: 'a grandson', granddaughter: 'a granddaughter', cousin: 'a cousin' }[S.word(e.to, x.who)] ?? 'kin')} of the one before` : ''}.`] };
    }) }] }); // prettier-ignore
    // Year by year, since the days are counted.
    const BIG = ['darksun', 'redmoon', 'harvest', 'leader', 'stood', 'ruled', 'unruled', 'raised', 'tookover', 'founded', 'forbade', 'banished', 'wentwild', 'shunned', 'custom', 'died', 'withdrew'], // prettier-ignore
      size = { ruled: 9, unruled: 7, leader: 0, stood: 8, wentwild: 8, raised: 7, tookover: 6, banished: 6, shunned: 6, founded: 5, forbade: 4, custom: 4, withdrew: 4, died: 3, harvest: 2, darksun: 1, redmoon: 0.5 }, // prettier-ignore
      blocks = [];
    for (let y = 151; y <= S.last; y++) {
      const got = new Set(),
        l = T.days.filter(e => S.year(e.day) === y && BIG.includes(e.kind) && size[e.kind] && !(e.kind === 'harvest' && e.what === 'fair')).filter(e => !(['harvest', 'darksun', 'redmoon'].includes(e.kind) && (got.has(e.kind) || !got.add(e.kind)))).sort((x, z) => size[z.kind] - size[x.kind]).filter((e, i) => i < 5 && (size[e.kind] > 1 || i < 2)).sort((x, z) => x.day - z.day), // prettier-ignore
        born = T.days.filter(e => e.kind === 'born' && S.year(e.day) === y).length,
        wed = T.days.filter(e => e.kind === 'wed' && S.year(e.day) === y).length;
      if (!l.length) continue;
      const say = pg.p([...l.map((e, i) => [i ? T.when(e.day, l[i - 1].day) : `in ${S.season(e.day)}, `, ...S.tell(e)]), [`${born ? `${up(many(born, 'child', 'children'))} ${born === 1 ? 'was' : 'were'} born` : 'no child was born'}${wed ? ` and ${many(wed, 'couple')} married` : ''}`]], 0); // prettier-ignore
      blocks.push({ t: 'p', head: `The year ${y}`, say });
    }
    chapters.push({ title: 'Year by year', blocks });
    return chapters.filter(c => c.blocks.length);
  }

  // ---------------------------------------------------------------- a card for somebody
  person(p) {
    const { S, T } = this,
      r = S.get(p),
      N = q => ({ id: q, text: S.name(q, null) }),
      kids = S.kin.children(p),
      met = S.met.has(p),
      t = r.temper,
      words = [
        ['bold', 'bold', 'timid'],
        ['kind', 'kind', 'hard'],
        ['greedy', 'fond of money', 'content with little'],
        ['dutiful', 'dutiful', 'careless of rules'],
        ['open', 'talkative', 'close-mouthed'],
      ].map(([k, hi, lo]) => [Math.abs((t[k] ?? 0.5) - 0.5), (t[k] ?? 0.5) > 0.62 ? hi : (t[k] ?? 0.5) < 0.38 ? lo : null]).filter(x => x[1]).sort((x, y) => y[0] - x[0]).slice(0, 3).map(x => x[1]), // prettier-ignore
      posts = S.w.posts.flatMap(x =>
        x.held
          .filter(y => y.who === p)
          .map(y => ({
            what: `${x.what} of ${S.get(x.of).name}`.replace('of the gate of', 'of the gate at'),
            from: S.year(y.from),
            until: y.until === null ? null : S.year(y.until),
          })),
      );
    const W = { theft: 5, punished: 2, banished: 6, pardoned: 3, stood: 6, leader: 5, founded: 5, raised: 5, wentwild: 5, takenin: 4, bound: 3, beat: 2, ranhome: 4, sentback: 4, learned: 3, tookshop: 5, shutshop: 4, withdrew: 5, shunned: 6, wed: 3, split: 5, found: 5, seized: 6, camp: 6, rift: 5, lone: 3, build: 4, ruled: 5, keptkey: 3, killed: 6, hushed: 4, bribed: 3, camebegging: 5, died: 9, claim: 4, mixed: 3, tookover: 4, cametrue: 1, lostone: 3, ousted: 5, blamed: 3, dismissed: 1, forbade: 3, farm: 1, fishery: 1 }, // prettier-ignore
      seen = {},
      ev = (met ? S.events(p) : S.w.events.filter(e => e.by === p || e.to === p)).filter(e => W[e.kind] && !(e.who.includes(p) && ![e.by, e.to].includes(p) && !['takenin', 'wentwild'].includes(e.kind)) && !(e.kind === 'leader' && e.day > 0)),
      best = ev.map(e => ({ e, v: W[e.kind] - 1.5 * ((seen[e.kind] = (seen[e.kind] ?? 0) + 1) - 1) })).sort((x, y) => y.v - x.v).slice(0, 10).map(x => x.e).sort((x, y) => x.day - y.day), // prettier-ignore
      life = best.map(e => {
        const said = T.asSaid(e),
          own = S.person(e.by, e.day) === p;
        // A secret of theirs is not on their card, except where one asks how it was.
        if (said !== e && own) return { year: S.year(e.day), say: ['Something happened that nobody ever found out.'], truth: new Page(S, { self: p }).p([S.tell(e)]) }; // prettier-ignore
        const say = S.tell(said);
        return say && { year: S.year(e.day), say: new Page(S, { self: p }).p([say]) };
      }).filter(Boolean); // prettier-ignore
    return {
      id: p,
      name: r.line ? `${r.name} ${r.line}` : r.name,
      nicks: S.nicks(p).map(n => n.text),
      born: S.year(r.born),
      dead: r.dead !== null ? S.year(r.dead) : null,
      age: r.dead !== null ? S.age(p, r.dead) : S.age(p),
      met,
      words: met && Object.keys(t).length ? words : [],
      parents: S.kin.parents(p).map(N),
      wed: r.wed.map(x => N(x.who)),
      kids: kids.map(N),
      posts:
        posts.length > 4
          ? [...posts.slice(0, 1), { what: `${num(posts.length - 1)} more posts after that`, from: null }]
          : posts,
      life,
    };
  }
}

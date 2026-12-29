// Finds what hangs together in the counted days, and tells it: feuds, a leader and their kin, the wrong one judged, what nobody found out, debts put off
// from feast to feast, beliefs, banishment, those who came with nothing. Nothing is made up: a matter is there only if its events are, and how it is told
// follows from them. Each: { kind, who: [whom it is about], title, score, blocks }. A block is { t: 'p', say } with, where it was otherwise than people
// say, { truth }.
import { ACTS, TO } from '../base/rites.js';
import { Page, YEAR, num, many, times, up, join, one } from './scribe.js';

const HOSTILE = { quarrel: 1, theft: 3, tookback: 3, keptkey: 2.5, accused: 2, refused: 1.5, turnedaway: 1.5, slighted: 1.5, hushed: 3, tookcow: 1.5, squeezed: 2, defaulted: 1, blamed: 3, stood: 3, ousted: 3, forbade: 2, banished: 4, punished: 1, spared: 0, envies: 1.5 }, // prettier-ignore
  WARM = ['madeup', 'forgave', 'helped', 'pardoned', 'madegood', 'turnedaway', 'lent', 'broughtout', 'lostkey', 'foundkey'];
const s = who => ({ who, as: 's' }),
  o = who => ({ who, as: 'o' }),
  h = who => ({ who, as: 'h' });

export class Teller {
  constructor(S) {
    this.S = S;
    this.days = S.w.events.filter(e => e.day > 0).sort((x, y) => x.day - y.day);
  }
  // "In the autumn of the year 152," and after that only what has changed.
  when(day, was) {
    const { S } = this,
      y = S.year(day),
      n = S.season(day);
    if (was === null || was === undefined) return `in the ${n} of the year ${y}, `;
    const d = day - was;
    if (S.year(was) === y && S.season(was) === n) return d < 1 ? '' : d < 3 ? one(['a day or two later, ', 'very soon after, '], day) : d < 9 ? one(['some days later, ', 'within the week, '], day) : one(['later that ' + n + ', ', 'before the ' + n + ' was out, '], day); // prettier-ignore
    if (S.year(was) === y) return `that ${n}, `;
    return y - S.year(was) === 1 ? one([`in the ${n} of the next year, `, `the ${n} after, `, `in the year ${y}, in ${n}, `], day) : `in the ${n} of the year ${y}, `; // prettier-ignore
  }
  // Where somebody lived on a day.
  place(p, day) {
    const h = this.S.home(p, day);
    return h && this.S.get(h).places.find(x => x.from <= day && (x.until === null || x.until >= day))?.who;
  }
  // Events one after the other, as paragraphs. The same between the same two, again and again, is said once.
  runs(l, pg, { most = 14, was = null, line = null } = {}) {
    const { S } = this,
      runs = [];
    for (const e of l) {
      const r = runs.at(-1),
        x = r?.l[0],
        both = ['quarrel', 'madeup'].includes(e.kind);
      if (r && x.kind === e.kind && !['stood', 'leader', 'theft', 'banished', 'pardoned'].includes(e.kind) && ((S.person(x.by, x.day) === S.person(e.by, e.day) && S.person(x.to, x.day) === S.person(e.to, e.day)) || (both && S.person(x.by, x.day) === S.person(e.to, e.day) && S.person(x.to, x.day) === S.person(e.by, e.day)))) r.l.push(e); // prettier-ignore
      else if (r && x.kind === e.kind && ['cameback', 'accused', 'broughtout'].includes(e.kind) && x.what === e.what && (e.kind === 'cameback' || x.to === e.to) && x.by !== e.by && S.year(x.day) === S.year(e.day)) (r.too ??= []).push(e); // prettier-ignore
      else runs.push({ l: [e] });
    }
    const blocks = [],
      told = new Set(),
      kept = runs.slice(0, most);
    let para = [],
      truth = [];
    const flush = day => {
      if (para.length) blocks.push({ t: 'p', say: pg.p(para, day), ...(truth.length && { truth: pg.p(truth, day) }) });
      para = [];
      truth = [];
    };
    for (const { l, too } of kept) {
      const e = l[0],
        key = [e.kind, S.person(e.by, e.day), S.person(e.to, e.day)].join(' '),
        t = S.tell(this.asSaid(e), told.has(key));
      told.add(key);
      if (!t) continue;
      // The others who did the same.
      if (too) t.splice(1, 0, ...[...new Set(too.map(x => x.by))].flatMap((q, i, all) => [i === all.length - 1 ? ' and ' : ', ', o(q)]));
      if (para.length >= 4) flush(e.day);
      const w = this.when(e.day, was),
        body = [w, ...t];
      if (l.length > 1) {
        const had = new Set([e.more?.feast]),
          feasts = [];
        for (const f of l.slice(1).map(x => x.more?.feast).filter(Boolean)) if (!had.has(f)) (had.add(f), feasts.push(f));
        if (!feasts.length && l.slice(1).some(x => x.more?.feast)) feasts.push('the feasts after it');
        if (feasts.length) body.push(`. It was the same at ${feasts.length > 1 ? `${feasts.slice(0, -1).join(', ')} and ${feasts.at(-1)}` : feasts[0]}${l.length > feasts.length + 1 ? `, ${times(l.length)} in all` : ''}`);
        else body.push(`, and again ${l.length === 2 ? this.when(l[1].day, e.day).replace(/, $/, '') : `${times(l.length - 1)} before the year ${S.year(l.at(-1).day)} was out`}`); // prettier-ignore
      }
      para.push(body);
      const x = this.truth(e);
      if (x) truth.push(...x);
      was = l.at(-1).day;
      const mind = this.excuse(e, pg.line);
      if (mind) para.push(mind);
    }
    flush(l.at(-1)?.day);
    return blocks;
  }
  // What a family says for one of its own, where there is something to be said. Others leave it out of their books.
  excuse(e, line) {
    const w = e.more?.because;
    if (!line || !w || !['theft', 'squeezed', 'tookback'].includes(e.kind) || !e.by || this.asSaid(e) !== e) return null;
    const p = this.S.person(e.by, e.day);
    if (this.S.line(p) !== line) return null;
    if (w.need > 0.3 && e.kind === 'theft') return ['the family says there was not enough to eat at home'];
    if (w.tie < -0.3) return ['the family says that ', o(this.S.person(e.to, e.day)), ' had it coming'];
    return null;
  }
  // A wrong as people had it: whoever they thought it was, or nobody.
  asSaid(e) {
    if (!['theft', 'keptkey', 'tookback'].includes(e.kind) || !e.by) return e;
    const x = this.S.said(e);
    if (x.known || x.knew > 2) return e;
    return { ...e, by: x.who, said: true, kind: e.kind === 'keptkey' ? 'nokey' : x.who ? 'said' + e.kind : 'gone' };
  }
  // What the record has to say to that, where it was otherwise.
  truth(e) {
    if (!['theft', 'keptkey', 'tookback'].includes(e.kind) || !e.by) return null;
    const x = this.S.said(e);
    if (x.known || x.knew > 2) return null;
    const who = this.S.person(e.by, e.day);
    if (e.kind === 'keptkey') return [[s(who), ' had found the key, and told nobody']];
return [['it was ', o(who)], x.who ? [o(x.who), ' had nothing to do with it'] : ['nobody ever knew']];
  }

  all() {
    return (this.found ??= [...this.feuds(), ...this.seats(), ...this.wrongs(), ...this.names(), ...this.secrets(), ...this.debtors(), ...this.beliefs(), ...this.exiles(), ...this.healers(), ...this.comers()].sort((x, y) => y.score - x.score)); // prettier-ignore
  }

  // ---- two who cannot leave each other alone
  feuds() {
    const { S } = this,
      by = new Map();
    for (const e of this.days) {
      if (HOSTILE[e.kind] === undefined && !WARM.includes(e.kind)) continue;
      const p = S.person(e.by, e.day),
        q = S.person(e.to, e.day);
      if (!p || !q || p === q) continue;
      const k = [p, q].sort().join(' ');
      (by.get(k) ?? by.set(k, []).get(k)).push(e);
    }
    const out = [];
    for (const [k, l] of by) {
      const [a, b] = k.split(' '),
        bad = l.filter(e => HOSTILE[e.kind]),
        sum = bad.reduce((n, e) => n + HOSTILE[e.kind], 0),
        kinds = new Set(bad.map(e => e.kind)).size,
        both = new Set(bad.map(e => S.person(e.by, e.day))).size;
      if (bad.length < 3 || kinds < 2 || sum < 7) continue;
      const kin = S.word(a, b),
        first = bad[0],
        pg = page => page ?? new Page(S),
        [x, y] = S.person(first.by, first.day) === a ? [a, b] : [b, a],
        last = l.at(-1),
        dead = [a, b].find(p => S.get(p).dead !== null);
      out.push({
        kind: 'feud',
        who: [x, y],
        score: sum * 0.7 + kinds * 2.5 + both * 2 + (kin ? 3 : 0),
        title: `${S.name(x)} and ${S.name(y)}`,
        make: line => {
          const p = pg(new Page(S, { line })),
            blocks = [],
            fam = S.word(x, y),
            near = this.place(x, first.day) === this.place(y, first.day),
            lead = [];
          if (fam) lead.push([s(y), ' was ', o(x), `’s ${fam}, which did not help`]);
          else if (S.line(x) && S.line(x) === S.line(y)) lead.push([s(x), ' and ', o(y), ' were of one family']);
          else lead.push([s(x), ' and ', o(y), one([' could not leave each other alone', ' had never had much to say to each other that was kind', near ? ' lived in the same place, and it was too small for both' : ' did not even live in the same place'], k)]); // prettier-ignore
          const old = S.w.events.filter(e => e.day < 1 && ['quarrel', 'refused'].includes(e.kind) && [e.by, e.to].includes(x) && [e.by, e.to].includes(y))[0]; // prettier-ignore
          if (old) lead.push(['it went back to the year ', String(S.year(old.day)), ', when ', ...S.tell(old)]);
          else if (first.kind === 'quarrel' && !first.why.length) lead.push([one(['how it began nobody could say', 'nobody could say what it was about', 'nobody remembered a reason'], x, y)]); // prettier-ignore
          blocks.push({ t: 'p', say: p.p(lead, first.day) }, ...this.runs(l, p, { most: 16 }));
          const end = [];
          if (dead) {
            const d = S.events(dead).find(e => e.kind === 'died' && (e.to === dead || e.by === dead)),
              other = dead === a ? b : a;
            if (d) end.push([...S.tell(d), ` in the year ${S.year(d.day)}`]);
            if (last.kind === 'madeup' || last.kind === 'forgave') end.push(['they had made their peace by then']);
            else if (S.get(other).dead === null) end.push([s(other), one([' is still there', ' is still alive'], k)]); // prettier-ignore
          } else {
            const v = [S.tie(a, b), S.tie(b, a)];
            end.push(Math.max(...v) < -0.2 ? ['neither has forgiven the other to this day'] : Math.min(...v) > 0.1 ? ['strange to say, they get on now'] : Math.min(...v) < -0.2 ? [s(v[0] < v[1] ? a : b), ' has not forgotten it. ', { ...o(v[0] < v[1] ? b : a) }, ' has'] : ['nowadays they nod to each other, and no more']); // prettier-ignore
          }
          blocks.push({ t: 'p', say: p.p(end) });
          return blocks;
        },
      });
    }
    // One quarrelsome person is one story or two, not nine.
    const used = {};
    return out.sort((x, y) => y.score - x.score).filter(m => m.who.every(p => (used[p] = (used[p] ?? 0) + 1) < 3)); // prettier-ignore
  }

  // ---- who led, and whom they gave the posts to
  seats() {
    const { S } = this,
      out = [];
    for (const post of S.w.posts) {
      if (post.what !== 'leader' || !S.here.includes(post.of)) continue;
      for (const x of post.held) {
        const to = x.until ?? S.b.day,
          from = Math.max(x.from, 1);
        if (to <= 1) continue;
        const p = x.who,
          mine = this.days.filter(e => e.day >= from && e.day <= to && e.by === p),
          of = k => mine.filter(e => e.kind === k),
          given = of('appointed'),
          own = given.filter(e => S.word(p, e.to) && e.to !== p),
          out_ = of('dismissed'),
          bent = [...of('spared'), ...of('lookedaway')],
          passed = of('slighted'),
          rose = this.days.find(e => e.kind === 'stood' && e.by === p && e.more.won && Math.abs(e.day - x.from) < 2),
          tried = this.days.filter(e => e.kind === 'stood' && e.to === p && e.day >= from && e.day <= to);
        if (given.length + tried.length + (rose ? 2 : 0) + of('punished').length < 3) continue;
        out.push({
          kind: 'seat',
          who: [p, ...(rose ? [rose.to] : [])],
          score: 8 + own.length + (rose ? 6 : 0) + tried.length * 2 + bent.length * 2 + Math.min(6, passed.length / 2),
          title: `When ${S.name(p)} led ${S.get(post.of).name}`,
          make: line => {
            const pg = new Page(S, { line }),
              blocks = [],
              a = [];
            if (rose) {
              a.push([this.when(rose.day), ...S.tell(rose)]);
              const { owing } = rose.more.because;
              if (owing > 0) a.push([owing === 1 ? 'one house there' : `${num(owing)} houses there`, ` owed `, o(p), ' money, or kept a cow of ', h(p), S.get(p).sex === 1 ? 's' : ''].map(t => (t === 's' ? 's' : t))); // prettier-ignore
              const kin = S.word(p, rose.to);
              if (kin) a.push([o(rose.to), ' was ', h(p), ` own ${kin}`]);
            } else a.push([s(p), ` led `, { place: post.of }, x.from < 1 ? ` already before the days were counted, since the year ${S.year(x.from)}` : ` from the year ${S.year(x.from)}`]); // prettier-ignore
            blocks.push({ t: 'p', say: pg.p(a, x.from) });
            const b = [];
            if (given.length > 2) {
              const names = [...new Set(own.map(e => e.to))];
              b.push([s(p), ` gave out the posts at the gate ${times(given.length)}`, own.length ? `, and ${own.length === given.length ? 'every time' : times(own.length)} it was to somebody of ${''}` : ', and never once to family', ...(own.length ? [h(p), ' own kin'] : [])]); // prettier-ignore
              if (names.length) b.push([names.length > 1 ? 'there were ' : 'that was ', ...join(names.slice(0, 4).map(q => [h(p), ` ${S.word(p, q)} `, o(q)])), names.length > 4 ? `, and ${num(names.length - 4)} more` : '']); // prettier-ignore
              if (out_.length) b.push([out_.length === 1 ? 'one of the guards' : `${up(num(out_.length))} guards`, ` had to be put out again${of('dismissed').length > 3 ? ', for letting friends through or for keeping what was not theirs' : ''}`]); // prettier-ignore
            }
            if (passed.length > 1) b.push([`those who were passed over kept count: ${num(passed.length)} times the better one did not get it`]); // prettier-ignore
            if (b.length) blocks.push({ t: 'p', say: pg.p(b) });
            const c = [];
            for (const [i, e] of bent.slice(0, 3).entries()) c.push([this.when(e.day, i ? bent[i - 1].day : null), ...S.tell(e), ...(S.word(p, e.to) ? [`. It was ${''}`, h(p), ` ${S.word(p, e.to)}`] : [])]); // prettier-ignore
            const v = of('punished'),
              hard = v.filter(e => S.word(p, e.to)),
              most = v.map(e => e.n ?? 0).sort((x, y) => y - x)[0];
            if (v.length > 2) c.push([s(p), ` sat in judgement and found somebody guilty ${times(v.length)}`, hard.length ? `, ${hard.length === 1 ? 'once' : `${times(hard.length)}`} one of ${''}` : '', ...(hard.length ? [h(p), ' own kin'] : []), most ? `. The dearest cost ${many(most, 'coin')}` : '']); // prettier-ignore
            if (c.length) blocks.push({ t: 'p', say: pg.p(c) });
            const d = [];
            for (const [i, e] of tried.slice(0, 5).entries()) d.push([this.when(e.day, i ? tried[i - 1].day : null), ...S.tell(e, tried.slice(0, i).some(x => x.by === e.by))]);
            if (x.until === null) d.push([s(p), ' leads there to this day']);
            else if (S.get(p).dead !== null && Math.abs(S.get(p).dead - x.until) < 2) d.push([s(p), ` led until ${''}`, h(p), ` death, in the year ${S.year(x.until)}`]); // prettier-ignore
            if (d.length) blocks.push({ t: 'p', say: pg.p(d) });
            return blocks;
          },
        });
      }
    }
    return out;
  }

  // ---- somebody is judged for what another did
  wrongs() {
    const { S } = this,
      out = [];
    for (const e of this.days) {
      if (e.kind !== 'punished' && e.kind !== 'cleared') continue;
      const x = S.root(e);
      if (!x || x.day < 1 || !x.by || S.person(x.by, x.day) === e.to || !e.to) continue;
      const said = this.days.find(a => a.kind === 'accused' && a.id === e.why[0]);
      if (!said) continue;
      const real = S.person(x.by, x.day),
        guilty = e.kind === 'punished',
        after = this.days.filter(a => a.day > e.day && a.day < e.day + YEAR && ((a.why.includes(e.id) && a.kind !== 'forgave') || (a.kind === 'banished' && a.to === e.to))).slice(0, 4); // prettier-ignore
      out.push({
        kind: 'wrong',
        who: [e.to, said.by, real],
        score: (guilty ? 17 : 7) + after.length * 2,
        title: guilty ? `What ${S.name(e.to)} did not do` : `What was said of ${S.name(e.to)}`,
        make: line => {
          const pg = new Page(S, { line });
          return [
            { t: 'p', say: pg.p([[this.when(x.day), x.kind === 'theft' ? `${S.what(x)} was gone from ` : 'something was done to ', ...(x.kind === 'theft' ? [] : []), o(S.person(x.to, x.day)), ...(x.more?.trace ? [`, and there was ${x.more.trace}`] : [])], [this.when(said.day, x.day), ...S.tell(said)], [o(e.to), ' said it was not so'], [...S.tell(e)]].filter((l, i) => i !== 2 || e.more?.plea === 'denied'), e.day) }, // prettier-ignore
            ...this.runs(after, pg, { was: e.day }),
            { t: 'p', say: pg.p([guilty ? ['that is how it stands in everybody’s memory'] : ['some still think so']]), truth: pg.p([['it was ', o(real)], [o(e.to), ' had nothing to do with it']]) }, // prettier-ignore
          ];
        },
      });
    }
    const had = new Set();
    return out.sort((x, y) => y.score - x.score).filter(m => !had.has(m.who[0]) && had.add(m.who[0]));
  }

  // ---- a name that is wrong, or that went over to a whole house
  names() {
    const { S } = this;
    return S.legends.names.filter(n => n.stuck !== null && !n.dead && (n.unfair || n.house)).map(n => {
      const src = n.from ? S.legends.names.find(x => x.id === n.from) : null,
        p = src ? src.who : n.who,
        e = S.get(n.why.at(-1));
      return {
        kind: 'name',
        who: [p, n.by],
        house: n.house ? n.who : null,
        score: n.house ? 11 : 15,
        title: n.house ? `How a whole house came to be called ${n.text}` : `Why ${S.name(p)} is called ${n.text}`,
        make: line => {
          const pg = new Page(S, { line }),
            a = [],
            blocks = [];
          if (n.house) {
            a.push([this.when(src.day), o(src.by), ' first called ', o(p), ` ${n.text}. ${up(this.why(src, p))}`]);
            a.push([this.when(n.day), o(n.by), ' began to say it of the whole house, and others took it up. By now ', num(n.most), ' people say it']);
            blocks.push({ t: 'p', say: pg.p(a, 0) });
            if (n.unfair) blocks.push({ t: 'p', say: pg.p([[`of the others who live there nobody ever did anything of the kind`], ['they answer to it all the same']].slice(0, 1)) }); // prettier-ignore
          } else {
            const real = S.person(e.by, e.day);
            a.push([this.when(e.day), `${S.what(e)} was gone from `, o(S.person(e.to, e.day)), ...(e.more?.trace ? [`. ${up(e.more.trace)} was all there was to go by`] : [])]);
            a.push([this.when(n.day, e.day), o(n.by), ` said whose doing it was, and called `, o(p), ` ${n.text}`]);
            a.push([`${up(num(n.most))} people have called `, o(p), ` that since`]);
            blocks.push({ t: 'p', say: pg.p(a, 0), truth: pg.p([['it was ', o(real)], ['the name belongs to somebody else']]) });
          }
          return blocks;
        },
      };
    }); // prettier-ignore
  }
  // Why somebody was given a name, in a few words.
  why(n) {
    const { S } = this,
      l = n.why.map(x => S.get(x)),
      e = l.at(-1),
      c = l.length;
    const W = {
      theft: () => (c > 1 ? `things had gone missing ${times(c)}` : `${S.what(e)} had gone missing${e.more?.trace ? `, and there was ${e.more.trace}` : ''}`),
      squeezed: () => `the toll at the gate had come out too high ${times(c)}`,
      waived: () => `friends had gone through the gate for nothing ${times(c)}`,
      hushed: () => 'there had been money for silence',
      brokeword: () => `a debt had been sworn to for the next feast, ${times(c)}`,
      defaulted: () => 'what had been borrowed did not come back',
      lent: () => `there had been a loan for one house after another, ${num(c)} of them${l.some(x => x.more?.back > x.n) ? ', and more was wanted back than was lent' : ''}`,
      lentcow: () => 'there had been a cow for many a house, for half the milk',
      tookcow: () => 'a cow had been fetched back once too often',
      helped: () => `there had been help ${times(c)}, and nothing asked for it`,
      fed: () => 'nobody who had knocked there had gone on hungry',
      takenin: () => 'there had been a bed for a child who had nobody',
      healed: () => 'one after another had got well there',
      lostone: () => 'one had been given medicine, and had died',
      quarrel: () => `there had been words at the table ${times(c)}`,
      accused: () => `it had been the same voice before the leader ${times(c)}`,
      forgave: () => `one wrong after another had been let go, ${num(c)} of them`,
      spared: () => 'one of the family had been let off',
      lookedaway: () => 'somebody had known, and said nothing',
      dismissed: () => `the post at the gate had been lost ${times(c)}`,
      slighted: () => `the post at the gate had gone to somebody else ${times(c)}`,
      banished: () => 'there had been nights out in the wood',
      pardoned: () => 'nobody had thought to see that face again',
      hunted: () => `there had been a stag or a boar for the feast ${times(c)}`,
      emptyhanded: () => `there had been nothing in the bag after ${num(c)} hunts`,
      stinted: () => 'there had been a very small dish at the feast',
      cametrue: () => 'something had been foretold, and had come',
      notcome: () => `${num(c)} things had been foretold, and none had come`,
      founded: () => 'others had begun to pray the same way',
      raised: () => 'there stood a church where there had been none',
      forbade: () => 'some had been told to stop praying',
      bribed: () => 'there had been coin for a yes',
      withdrew: () => 'there was smoke in the wood where nobody had lived',
      shunned: () => 'people had begun to cross the road',
      ill: () => 'it had been one illness after another',
      fox: () => 'the fox had come again and again',
      lostkey: () => 'the key had been lost again',
      foundkey: () => 'whatever was found had been brought back',
      keptword: () => 'what had been sworn had been done',
      tookback: () => 'a wrong had been paid back in kind',
    }; // prettier-ignore
    return W[n.kind]?.() ?? 'nobody remembers why';
  }

  // ---- what never came out
  secrets() {
    const { S } = this,
      by = new Map();
    for (const e of this.days) {
      if (e.kind !== 'theft' || !e.by) continue;
      const x = S.said(e),
        p = S.person(e.by, e.day);
      if (x.knew > 1 || this.days.some(a => a.kind === 'accused' && a.to === p && S.root(a)?.id === e.id)) continue;
      (by.get(p) ?? by.set(p, []).get(p)).push(e);
    }
    return [...by].map(([p, l]) => {
      const key = l.find(e => e.more?.key),
        coin = l.reduce((n, e) => n + (e.what === 'coin' ? e.n : 0), 0);
      return {
        kind: 'secret',
        who: [p],
        others: l.map(e => S.person(e.to, e.day)),
        score: 6 + l.length * 1.5 + (key ? 5 : 0) + coin / 15,
        title: l.length > 1 ? 'What nobody found out' : key ? 'The lost key' : 'What was never cleared up',
        make: line => {
          const pg = new Page(S, { line }),
            some = l.slice(0, 5);
          return [
            { t: 'p', say: pg.p([...some.map((e, i) => { const x = S.said(e); return [this.when(e.day, i ? some[i - 1].day : null), `${S.what(e)} ${e.what === 'coin' && e.n > 1 ? 'were' : 'was'} gone from `, o(S.person(e.to, e.day)), e.more?.trace ? `, and there was ${e.more.trace}` : '', ...(x.wrong ? ['. Some said it was ', o(x.who)] : [])]; }), ['nobody ever said whose doing it was']]), truth: pg.p([['it was ', o(p), l.length > 1 ? ' every time' : ''], ...this.#because(l.at(-1), p)]) }, // prettier-ignore
          ];
        },
      };
    }); // prettier-ignore
  }
  #because(e, p) {
    const w = e.more?.because;
    if (!w) return [];
    return [w.need > 0.3 ? ['there was not enough to eat at home'] : w.tie < -0.3 ? [s(p), ' could not stand ', o(this.S.person(e.to, e.day))] : w.greed > 0.65 ? ['nobody was hungry. It was just there'] : null].filter(Boolean); // prettier-ignore
  }

  // ---- before the next feast, always
  debtors() {
    const { S } = this,
      by = new Map();
    for (const e of this.days) if (['brokeword', 'keptword'].includes(e.kind)) (by.get(e.by) ?? by.set(e.by, []).get(e.by)).push(e);
    return [...by].filter(([, l]) => l.filter(e => e.kind === 'brokeword').length > 1).map(([p, l]) => {
      const broke = l.filter(e => e.kind === 'brokeword'),
        lend = this.days.filter(e => ['lent'].includes(e.kind) && S.person(e.to, e.day) === p),
        from = [...new Set(lend.map(e => S.person(e.by, e.day)))],
        no = this.days.filter(e => e.kind === 'refused' && S.person(e.to, e.day) === p),
        acc = this.days.filter(e => e.kind === 'accused' && e.to === p && S.root(e)?.kind === 'defaulted'),
        end = S.get(p).dead;
      return {
        kind: 'debt',
        who: [p, ...from.slice(0, 1)],
        score: 6 + broke.length * 2 + no.length + acc.length + (end !== null ? 3 : 0),
        title: `${S.name(p)}, who would pay before the next feast`,
        make: line => {
          const pg = new Page(S, { line }),
            a = [],
            c = [];
          if (lend.length) a.push([s(p), ' borrowed ', times(lend.length) === 'once' ? '' : `${times(lend.length)}, `, 'from ', ...join(from.slice(0, 3).map(q => [o(q)])), `, ${lend.reduce((n, e) => n + (e.what === 'coin' ? e.n : 0), 0)} coins in all`]); // prettier-ignore
          a.push([lend.length ? 'at one feast after another ' : 'at one feast after another ', s(p), ' stood up and swore to pay before the next. ', up(times(broke.length)), ' the next one came, and it was not paid', l.length > broke.length ? `. ${up(times(l.length - broke.length))} it was` : '']); // prettier-ignore
          if (acc.length) c.push([...join([...new Set(acc.map(e => e.by))].map(q => [o(q)])), ' went to the leader about it']);
          for (const [i, e] of no.slice(0, 2).entries()) c.push([this.when(e.day, i ? no[i - 1].day : null), ...S.tell(e)]);
          if (end !== null) c.push([s(p), ` died in the year ${S.year(end)}`, ', and the debts went to those who were left']);
          return [{ t: 'p', say: pg.p(a, 0) }, ...(c.length ? [{ t: 'p', say: pg.p(c) }] : [])];
        },
      };
    }); // prettier-ignore
  }

  // ---- what people came to believe
  beliefs() {
    const { S } = this;
    return S.w.groups.filter(g => g.kind === 'following').map(g => {
      const f = this.days.find(e => e.kind === 'founded' && e.what === g.id),
        id = g.more.belief,
        rite = S.rite(id),
        all = this.days.filter(e => e.more?.belief === id || e.what === g.id || (f && e.why.includes(f.why[0]) && ['raised', 'tookover'].includes(e.kind))),
        big = all.filter(e => ['founded', 'forbade', 'lifted', 'split', 'raised', 'tookover', 'fellempty', 'custom', 'ruled', 'unruled', 'ended', 'wentwild', 'cameback', 'ousted', 'bribed', 'follows'].includes(e.kind)),
        first = all.find(e => ['sign', 'split'].includes(e.kind)) ?? (f && S.get(f.why[0])),
        hits = all.filter(e => e.kind === 'seemed').length;
      if (!f) return null;
      const head = f.by;
      return {
        kind: 'faith',
        who: [head, ...new Set(big.map(e => e.by).filter(p => p && p !== head && p[0] === 'p'))],
        score: 9 + new Set(big.map(e => e.kind)).size * 2.2,
        title: up(g.name),
        make: line => {
          const pg = new Page(S, { line }),
            wish = first?.more?.for ? { rain: 'it would not rain', harvest: 'the harvest was at stake', illness: 'somebody was ill', hunger: 'there was not enough to eat', child: 'a child was wished for', beasts: 'the animals kept dying', grief: 'somebody had died' }[first.more.for] : null, // prettier-ignore
            a = [];
          if (first) a.push([this.when(first.day), ...(wish ? [`when ${wish}, `] : []), s(first.by), first.more?.rite ? ` began to ${ACTS[first.more.rite.act].does} for ${TO[first.more.rite.to].one}` : ' began something new']);
          if (rite) a.push([`by the end this is what they did: they ${rite}`]);
          if (hits) a.push([`${up(times(hits))} what they asked for came, or seemed to`]);
          return [{ t: 'p', say: pg.p(a, 0) }, ...this.runs(big.filter(e => e !== first), pg, { was: first?.day ?? null, most: 12 })]; // prettier-ignore
        },
      };
    }).filter(Boolean); // prettier-ignore
  }

  // ---- sent away
  exiles() {
    const { S } = this;
    return this.days.filter(e => e.kind === 'banished').map(e => {
      const p = e.to,
        next = this.days.find(x => x.kind === 'banished' && x.to === p && x.day > e.day)?.day ?? Infinity,
        l = this.days.filter(x => x.day >= e.day && x.day < next && [x.by, x.to].includes(p) && ['broughtout', 'refusedhome', 'pardoned', 'wandered', 'unbidden', 'theft', 'died'].includes(x.kind)), // prettier-ignore
        x = S.root(S.get(e.why[0]));
      return {
        kind: 'exile',
        who: [p, e.by, ...new Set(l.filter(x => x.kind === 'broughtout').map(x => x.by))],
        score: 13 + l.length,
        title: `The winter ${S.name(p)} slept outside`.replace('winter', S.season(e.day)),
        make: line => {
          const pg = new Page(S, { line }),
            blocks = [];
          blocks.push({ t: 'p', say: pg.p([...(x && x.day > 0 && x.by === p ? [[this.when(x.day), ...S.tell(x)]] : []), [this.when(e.day, x?.day > 0 && x?.by === p ? x.day : null), ...S.tell(e)], ['it was not the first time that ', o(p), ' had stood there']].slice(0, this.days.some(y => y.kind === 'punished' && y.to === p && y.day < e.day - 2) ? 3 : -1), e.day) }); // prettier-ignore
          blocks.push(...this.runs(l, pg, { was: e.day }));
          return blocks;
        },
      };
    }); // prettier-ignore
  }

  // ---- the one in the wood
  healers() {
    const { S } = this;
    return this.days.filter(e => e.kind === 'withdrew').map(e => {
      const p = e.by,
        well = this.days.filter(x => x.kind === 'healed' && x.by === p),
        lost = this.days.filter(x => x.kind === 'lostone' && x.by === p);
      if (well.length < 3) return null;
      const kin = [...new Set(well.map(x => x.to))];
      return {
        kind: 'healer',
        who: [p],
        others: lost.map(x => x.to),
        score: 9 + Math.min(6, well.length / 10) + lost.length,
        title: `${S.name(p)} in the wood`,
        make: line => {
          const pg = new Page(S, { line });
          return [
            { t: 'p', say: pg.p([[this.when(e.day), ...S.tell(e)], [`when somebody was ill, they sent for `, { who: p, as: 'x' }, `. ${up(num(kin.length))} people got well again after what `, s(p), ' gave them, some of them more than once']], 0) }, // prettier-ignore
            ...(lost.length ? [{ t: 'p', say: pg.p([[`${lost.length === 1 ? 'one did' : `${num(lost.length)} did`} not: `, ...join(lost.slice(0, 5).map(x => [o(x.to), `, in the year ${S.year(x.day)}`]))], ['that is remembered longer than the others']].slice(0, 1)) }] : []), // prettier-ignore
          ];
        },
      };
    }).filter(Boolean); // prettier-ignore
  }

  // ---- those who came with nothing, and what became of them
  comers() {
    const { S } = this;
    return this.days.filter(e => e.kind === 'camebegging').map(e => {
      const p = e.by,
        l = this.days.filter(x => x.day >= e.day && ([x.by, x.to].includes(p) || (x.who.includes(p) && x.kind === 'takenin')) && ['fed', 'takenin', 'tookon', 'goeswith', 'wentaway', 'wed', 'theft', 'accused', 'punished', 'banished', 'pardoned', 'keptkey', 'founded', 'born', 'died', 'helped', 'wenton', 'stood', 'leader', 'appointed', 'shunned', 'blamed'].includes(x.kind)); // prettier-ignore
      const kinds = new Set(l.map(x => x.kind));
      if (kinds.size < 3 || !kinds.has('takenin') && !kinds.has('tookon')) return null;
      return {
        kind: 'comer',
        who: [p, ...new Set(l.filter(x => ['takenin', 'tookon'].includes(x.kind)).map(x => x.by))],
        score: 6 + kinds.size * 1.3,
        title: `${S.name(p)}, who came along the road`,
        make: line => {
          const pg = new Page(S, { line }),
            fed = l.filter(x => x.kind === 'fed');
          return [
            { t: 'p', say: pg.p([[this.when(e.day), ...S.tell(e)], fed.length ? [...join([...new Set(fed.map(x => x.by))].slice(0, 4).map(q => [o(q)])), ' gave ', { who: p, as: 'x' }, ' something to eat'] : null], e.day) }, // prettier-ignore
            ...this.runs(l.filter(x => x.kind !== 'fed'), pg, { was: e.day, most: 10 }),
          ];
        },
      };
    }).filter(Boolean); // prettier-ignore
  }
}

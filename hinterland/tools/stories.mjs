// What people do about their own troubles (js/doers.js) and Bread for the enemy (js/bread.js), each lived through several times over from the same
// moment with something else done each time, and once with nobody there. The endings have to differ. node hinterland/tools/stories.mjs [doers|bread|armoury|needs|wild] [world] [full]
import { serve, browser } from '../../base/tools/browser.mjs';
import path from 'node:path';
const [, , only = 'all', seed = '', full] = process.argv,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  bad = [];
const open = async () => {
  const p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
  p.on('pageerror', e => {
    console.log('PAGE', e.stack.slice(0, 600));
    bad.push(e.message);
  });
  await p.addInitScript(() => {
    window.BASE_TEST = true;
    window.BASE_DETAIL = 64;
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
      WebGL2RenderingContext.prototype[k] = () => {}; // nobody looks, and nothing that is said or done hangs on it
  });
  await p.goto(s.url + 'hinterland/');
  await p.waitForFunction(() => window.game && document.getElementById('go')?.disabled === false, null, {
    timeout: 120000,
  });
  await p.evaluate(() => {
    const g = game,
      { st, errands } = g;
    window.T = () => g.roads.trade;
    window.log = [];
    const hint = g.shell.hint.bind(g.shell);
    g.shell.hint = (l, n) => {
      log.push('  | ' + l);
      hint(l, n);
    };
    window.run = (n, dt = 0.1) => {
      g.shell.playing = true;
      for (let i = 0; i < n; i++) {
        st.hp = 1;
        g.update(dt);
      }
    };
    window.stand = (x, z) => {
      g.visit({ x, z, yaw: 0, pitch: 0 });
      run(8);
      st.x = x;
      st.z = z;
      run(4);
    };
    window.world = seed => {
      st.seed = +seed;
      st.book = {};
      g.ledger.take(st.book);
      st.task = null;
      g.roads.begin(+seed);
    };
    window.keep = () => {
      st.fame = {};
      Object.assign(st.bag, { food: 0, wood: 0, coin: 0 });
      window.back = JSON.stringify(g.shell.state());
    };
    window.again = () => {
      log.length = 0;
      const o = JSON.parse(back);
      Object.assign(st, structuredClone({ ...o, worlds: undefined }));
      g.ledger.take(st.book);
      g.roads.begin(st.seed, o.worlds.roads);
      g.crowd.clear();
      window.KEPT = errands.kinds.armoury.t;
    };
    window.days = n => {
      for (let i = 0; i < n * 8; i++) {
        st.T += 0.125;
        g.roads.advance();
        for (const k of errands.list) {
          if (k.wait > 1e6) continue;
          k.wait = 0;
          k.update(0);
        }
      }
    };
    // Goes up to o { x, z }, presses the button that begins with `label`, and says the things given, by the words on the buttons.
    window.talk = (o, ...say) => {
      stand(o.x + 0.6, o.z + 0.5);
      read('Talk', ...say);
    };
    // What the button would do that begins with `label`. Two people may stand close together, and it is for the nearest.
    const near = label =>
      [...errands.hands(st), ...g.wild.hands(st)]
        .filter(h => h.label.startsWith(label))
        .sort((a, b) => a.d - b.d)[0];
    window.read = (label, ...say) => {
      for (let i = 0; i < 12 && g.busy(); i++) run(40); // a fight that comes past
      const h = near(label);
      if (!h) return log.push(KEPT?.over ? '  (nobody there any more)' : `!! no "${label}" here`);
      h.act();
      const page = document.querySelector('.leaf:not([hidden])'),
        words = () => log.push(...[...page.querySelectorAll('p')].map(e => '  ' + e.textContent)),
        all = () => [...page.querySelectorAll('button')].filter(e => !e.classList.contains('shut'));
      log.push('# ' + page.querySelector('h2').textContent);
      words();
      log.push(
        '    [' +
          all()
            .map(e => e.textContent)
            .join(' / ') +
          ']',
      );
      for (const w of say) {
        const e = all().find(e => e.textContent.includes(w));
        if (!e) {
          log.push(`!! cannot say "${w}"`);
          continue;
        }
        log.push('  > ' + e.textContent);
        e.click();
        words();
      }
      if (/undefined|NaN|null/.test(log.join())) log.push('!! a word is missing');
      page.querySelector('.shut').click();
      g.shell.playing = true;
    };
    window.press = label => {
      const h = near(label);
      log.push(h ? '* ' + h.label : `!! no "${label}" here`);
      h?.act();
    };
    // ---- somebody on an errand of a kind
    window.job = () => T().jobs.s.list.find(j => j.id === W);
    window.party = () => T().party(job().party);
    window.meet = (...say) => {
      const p = party();
      if (!p) return log.push('!! not on the road');
      errands.put('caravan', null); // or the same pile may be that story's, and nobody gives it away twice
      errands.kinds.caravan.wait = 1e9; // and it is not to begin just now
      const w = T().where(p, g.date());
      stand(w.x + 3, w.z);
      const o = g.crowd.list.find(o => o.net === p);
      if (!o) return log.push('!! not to be seen');
      talk(o, ...say);
    };
    window.call = (...say) => {
      const n = T().node[job().node];
      stand(n.x, n.z);
      const a = job().seat;
      if (!a) return log.push('!! nowhere at home');
      stand(a.x + 4, a.z);
      talk({ x: a.x + Math.sin(a.yaw) * 1.5, z: a.z + Math.cos(a.yaw) * 1.5 }, ...say);
    };
    window.until = (f, most = 25) => {
      for (let i = 0; i < most * 8; i++) {
        if (f()) return true;
        days(0.125);
      }
      log.push('!! it never came to that');
    };
    window.camp = () => {
      const G = T().gang(job().gang);
      if (!G) return log.push('!! no camp');
      st.T = Math.floor(st.T) + 0.8;
      g.roads.advance();
      const a = errands.kinds.doers.sack(G),
        L = Math.hypot(a.x - G.x, a.z - G.z);
      const there = () => stand(a.x + ((a.x - G.x) / L) * 1.4, a.z + ((a.z - G.z) / L) * 1.4);
      there();
      // sometimes one of them is awake: then it is fought out first
      for (let i = 0; i < 12 && g.busy(); i++) run(40);
      there();
    };
    window.how = () => {
      const j = job(),
        N = T().s.nodes[NODE],
        r = v => Math.round(v * 100) / 100;
      return {
        stage: j?.stage ?? 'forgotten',
        how: j?.how,
        folk: Math.round(N.folk),
        food: Math.round(N.stock.food),
        fame: Object.fromEntries(Object.entries(st.fame).map(([k, v]) => [k, r(v)])),
        bag: { ...st.bag },
        coat: st.coat?.name,
        book: g.ledger
          .deeds({ since: DAY }, 80)
          .filter(e => e.name === WHO || e.by === 'you' || e.to === 'you')
          .map(e => e.kind),
      };
    };
    // ---- The empty armoury
    window.A = () => errands.kinds.armoury;
    window.a = r => A().front(r);
    window.night = f => {
      game.st.T = Math.floor(game.st.T) + 0.8;
      const s = A().spot;
      stand(s.x + 1, s.z + 1);
      f();
    };
    window.armoury = () => {
      const t = KEPT, // the record itself, also when the game has put it away
        S = T().s.sides[SIDE],
        r = v => Math.round(v * 100) / 100;
      return {
        boy: t.ran ? 'gone' : t.hanged === 'boy' ? 'hanged' : t.free ? 'free' : 'waiting',
        by: t.freed,
        keeper: t.hanged === 'keeper' ? 'hanged' : 'in the job',
        arms: t.load ? 'with you' : t.back ? 'back' : 'gone',
        rack: r(S.arms),
        kin: T().jobs.s.list.find(j => j.id === t.job)?.how,
        fame: Object.fromEntries(Object.entries(st.fame).map(([k, v]) => [k, r(v)])),
        bag: { ...st.bag },
        shield: st.shield,
        over: !!t.over,
      };
    };
    // ---- Everyday needs: a0() is the ask, and find('want', f) goes on until there is a new one of a kind with a place to stand
    window.N = () => errands.kinds.needs;
    window.a0 = () => T().needs.s.asks.find(a => a.id === W);
    window.ask = (kind, f = () => true) => {
      for (let d = 0; d < 500; d++) {
        for (const a of T().needs.s.asks.filter(
          a => a.kind === kind && !a.over && T().day - a.day < 1.2 && f(a),
        )) {
          const n = T().node[a.node];
          st.x = n.x;
          st.z = n.z;
          for (let i = 0; i < 25; i++) {
            N().wait = 0;
            N().update(0);
          }
          if (!a.at || (kind === 'spite' && !a.foeAt) || !f(a)) continue; // f again: by now it is known where things stand
          window.W = a.id;
          if (a.shed) window.SHED = a.shed;
          window.NODE = a.node;
          window.DAY = a.day;
          return `${a.name} of ${n.name}, day ${Math.round(T().day)}, ${JSON.stringify({ good: a.good, n: a.n, pay: a.pay, in: a.shed && N().needs.people.shed(a.shed) })}`;
        }
        days(1);
      }
    };
    window.who = (o = a0().at) => N().front(o);
    // An animal gets out, and it goes on until somebody has it in that way (or nobody, for null).
    window.lose = (hold, kinds) => {
      for (const n of T().set.nodes.filter(n => n.kind === 'town'))
        for (let i = 0; i < 6; i++) {
          stand(n.x, n.z);
          for (const a of T().needs.s.asks) if (a.kind === 'stray' && !a.over) N().needs.end(a, 'late');
          for (const o of [...g.yard.s.away]) g.yard.home(o.id, null);
          const a = N().strays.begin(kinds);
          if (!a) break;
          for (let d = 0; d < 5 && !a.over && (hold ? !a.holdAt || !a.at : !a.at); d++) {
            for (let k = 0; k < 30; k++) {
              N().wait = 0;
              N().update(0);
            }
            if (hold ? !a.holdAt || !a.at : !a.at) days(1);
          }
          if (a.over || (a.hold ?? null) !== hold || !a.at) continue;
          window.W = a.id;
          window.NODE = a.node;
          window.DAY = a.day;
          return `${a.name} of ${T().node[a.node].name}, ${a.words} of ${a.whose}, pays ${a.pay}${hold ? `; ${a.holds} has it, ${a.fee}` : ''}`;
        }
    };
    // Nobody does anything, until it has ended by itself.
    window.wait = () => {
      for (let d = 0; d < 9 && !a0().over; d++) days(1);
    };
    // The page about the animal, and the button on it that begins with `label`.
    window.leaf = label => {
      g.yard.look(a0().animal);
      const e = [...document.querySelectorAll('.leaf:not([hidden]) button')].find(e =>
        e.textContent.startsWith(label),
      );
      log.push(e ? `  > ${e.textContent}` : `!! no "${label}" on the page of the animal`);
      e?.click();
      g.shell.play();
      run(4);
    };
    window.beast = () => g.yard.card(a0().animal);
    window.stray = () => {
      const a = a0();
      return {
        how: a.how,
        by: a.by && 'another',
        lost: a.lost,
        beast: ((f = g.yard.fate(a.animal)) => f?.how ?? f)(),
        paid: !!a.paid,
        paidFor: !!a.paidFor,
        coin: [a.who, a.holder].map(p => Math.round(N().needs.people.person(p)?.coin ?? -1)),
        fame: Object.fromEntries(Object.entries(st.fame).map(([k, v]) => [k, Math.round(v * 100) / 100])),
        bag: st.bag.coin,
      };
    };
    // A band in the wood has a trouble of that kind, and it goes on until everybody in it has a place.
    window.band = (kind, fact, f = () => true) => {
      const b = [...T().bands.list].sort((p, q) => q.men.length - p.men.length).find(f);
      if (!b) return;
      stand(b.x + 30, b.z);
      b.own = 0.3;
      const t = N().troubled.begin(kind, fact);
      if (!t || t.band !== b.id) return;
      window.TR = t.id;
      window.KEPT_BAND = b.id;
      place();
      const a = T().bands.troubles.ask(t);
      return `${b.name}, ${b.men.length} of them, ${t.name ?? ''} ${t.fact ?? t.why ?? ''} ${t.node ? T().node[t.node].name : ''}${a ? `, ${a.name} asks` : ''}`;
    };
    window.tr = () => T().bands.s.troubles.find(t => t.id === TR);
    // Until it has ended by itself.
    window.until = () => {
      for (let i = 0; i < 24 && !tr().over; i++) days(0.5);
    };
    window.wolves = () => T().bands.of(KEPT_BAND);
    // Everybody in it gets a place to stand: as when one has walked there.
    window.place = () => {
      const t = tr(),
        n = t.node && T().node[t.node],
        a = T().bands.troubles.ask(t);
      for (const p of [n, wolves()])
        if (p) {
          stand(p.x + 40, p.z);
          for (let i = 0; i < 20; i++) {
            N().wait = 0;
            N().update(0);
          }
        }
      if (a && !a.at) log.push('!! nowhere for who asks');
    };
    window.kin = (...say) => talk(N().front(T().bands.troubles.ask(tr()).at), ...say);
    window.them = (...say) => {
      const { at, fact } = tr();
      talk(['hurt', 'held', 'wood', 'kept'].includes(fact) ? at : N().front(at), ...say);
    };
    // At the fire, by day, beside whoever is awake.
    window.fire = (...say) => {
      const day = Math.floor(st.T);
      for (let i = 0; i < 30; i++) {
        stand(wolves().x + 5, wolves().z + 5);
        const o = g.roads.people.list.find(o => o.p.folk === wolves().id && !o.dead && o.act !== 'sleeping');
        if (o) {
          stand(o.x + 1.2, o.z);
          if (errands.hands && g.wild.hands(st).some(h => h.label.startsWith('Ask')))
            return read('Ask', ...say);
        }
        st.T = day + ((st.T - day + 0.03) % 1);
        g.roads.advance();
      }
      log.push('!! nobody awake at the fire');
    };
    // Walks to p with whoever holds on.
    window.lead = p => {
      const from = { x: st.x, z: st.z },
        n = Math.ceil(Math.hypot(p.x - from.x, p.z - from.z) / 8);
      for (let i = 1; i <= n && !tr().over; i++) {
        st.x = from.x + ((p.x - from.x) * i) / n;
        st.z = from.z + ((p.z - from.z) * i) / n;
        for (let k = 0; k < 12; k++) N().troubled.update(0.1);
      }
    };
    window.wild = () => {
      const t = tr(),
        b = wolves(),
        r = v => Math.round(v * 100) / 100;
      return {
        how: t?.how,
        by: t?.by === 'you' ? 'you' : t?.by && 'another',
        men: b?.men.length,
        out: b?.men.filter(m => m.out).length,
        own: b && r(b.own),
        sure: b && r(b.sure),
        food: b && Math.round(b.food),
        hides: b?.hides,
        next: T()
          .bands.troubles.list.filter(o => o.band === KEPT_BAND && o.id !== TR)
          .map(o => o.kind + ' ' + (o.fact ?? o.why ?? '')),
        fame: Object.fromEntries(Object.entries(st.fame).map(([k, v]) => [k, r(v)])),
        bag: [st.bag.coin, Math.round(st.bag.food)],
      };
    };
    window.shed = () => N().needs.people.shed(SHED);
    window.door = say => {
      const { at } = shed();
      stand(at.x + Math.sin(at.yaw) * 1.8, at.z + Math.cos(at.yaw) * 1.8);
      read('Try the key', say);
    };
    window.hour = h => {
      st.T = Math.floor(st.T) + h;
      g.roads.advance();
    };
    window.needs = () => {
      const a = a0() ?? {},
        w = T().needs.s.asks.find(o => o.kind === 'who' && o.day >= DAY && o.node === NODE),
        r = v => Math.round(v * 100) / 100;
      return {
        how: a.how,
        by: a.by === 'you' ? 'you' : a.by && 'another',
        did: a.did,
        peace: !!a.peace,
        warned: !!a.warned,
        shed:
          window.SHED &&
          (o =>
            o && [
              o.holds,
              Math.floor(o.n),
              o.thief && 'robbed',
              o.over && 'opened',
              N().needs.people.person(o.who)?.gone,
            ])(shed()),
        price: r(N().needs.price(NODE, 'food')),
        post: N().needs.s.post[NODE]?.fed,
        after: w && [w.name, w.how ?? 'asking'],
        fame: Object.fromEntries(Object.entries(st.fame).map(([k, v]) => [k, r(v)])),
        bag: structuredClone(st.bag),
      };
    };
    // ---- Bread for the enemy
    window.B = () => errands.kinds.bread;
    window.at = r => B().front(r);
    window.bread = () => {
      const t = B().t?.k === W ? B().t : null,
        N = T().s.nodes[NODE],
        r = v => Math.round(v * 100) / 100;
      return {
        gate: N.side === SIDE ? 'shut' : 'opened',
        came: t?.came,
        by: t?.by,
        over: t ? !!t.over : 'forgotten',
        war: !!T().s.war,
        fame: Object.fromEntries(Object.entries(st.fame).map(([k, v]) => [k, r(v)])),
        bag: { ...st.bag },
        coat: st.coat?.name,
        book: g.ledger
          .deeds({ since: DAY }, 80)
          .filter(e =>
            [
              'bread given',
              'opened its gate',
              'taken away',
              'informed on',
              'killed',
              'peace',
              'taken',
            ].includes(e.kind),
          )
          .map(e => e.kind + (e.by === 'you' ? ' by you' : '')),
      };
    };
  });
  return p;
};
// Each set: how to find the case (true when there is one), what the end of it looks like, and the lives.
const someone = kind => `(() => {
  for (let i = 0; i < 3200; i++) {
    const j = T().jobs.s.list.find(j => j.kind === '${kind}' && j.stage === 'out' && T().party(j.party) && T().day - j.day > 0.1);
    if (j && T().day % 1 < 0.4) { window.W = j.id; window.WHO = j.name; window.NODE = j.node; window.DAY = j.day; return WHO + ' of ' + T().node[j.node].name + ', day ' + Math.round(T().day); }
    days(0.125);
  }
})()`;
const SETS = {
  'doers: after stolen goods': {
    find: someone('fetch'),
    end: 'how()',
    lives: {
      'nobody there': () => until(() => job()?.stage === 'over', 40),
      'taken over, and done': () => {
        meet('I will see to it');
        camp();
        press('Carry off');
        call('Hand over');
      },
      'taken over, and forgotten': () => {
        meet('I will see to it');
        days(11);
        call();
      },
      'told there is no use': () => {
        T().jobs.s.people[job().who].bold = 0.2; // the bold ones go anyway
        meet('There is no use');
        until(() => job()?.stage === 'over');
        call();
      },
      'too late': () => {
        until(() => job()?.stage === 'over', 40);
        if (!['dead', 'kept', 'joined'].includes(job().how)) call();
      },
      'robbed by you': () => {
        const p = party(),
          j = job();
        p.load[j.good] = j.got = 10;
        T().jobs.s.people[j.who].bold = 0.2;
        T().gang(j.gang).hoard[j.good] = 0;
        j.stage = 'back';
        j.found = 'got';
        T().back(p);
        meet('Give me the');
        until(() => job()?.stage === 'over');
      },
    },
  },
  'doers: medicine': {
    find: someone('cure'),
    end: 'how()',
    lives: {
      'nobody there': () => until(() => job()?.stage === 'over', 40),
      'too poor, and nobody helps': () => {
        job().help = -9;
        until(() => job()?.stage === 'over');
        call();
      },
      'given the money': () => {
        game.st.bag.coin = 6;
        meet('Give them six');
        job().until += 9;
        until(() => job()?.stage === 'over');
        call('Take what');
      },
      'carried the last part by you': () => {
        job().help = 9;
        job().until += 9;
        until(() => job()?.stage === 'back');
        meet('Let me take it');
        call('Hand over');
      },
      'carried by you, and forgotten': () => {
        job().help = 9;
        job().until += 9;
        until(() => job()?.stage === 'back');
        meet('Let me take it');
        days(30);
      },
      'beaten on the way, and helped up': () => {
        T().jobs.hurt(party(), T().s.gangs[0]?.id);
        job().until += 9;
        game.st.bag.food = 4;
        meet('Give them something to eat');
        until(() => job()?.stage === 'over');
      },
    },
  },
  ...Object.fromEntries(
    ['town', 'gang', 'foe'].map(how => [
      `armoury: gone to ${{ town: 'a town', gang: 'robbers', foe: 'the other city' }[how]}`,
      {
        find: `(() => { for (let i = 0; i < 1400; i++) { const t = A().t; if (t && !t.over && t.how === '${how}' && T().day - t.began < 1) { window.W = t.k; window.SIDE = t.side; window.KEPT = t; return t.n + ' spears of ' + T().set.sides[t.side].name + ' at ' + (T().node[t.to]?.name ?? t.to) + ', day ' + Math.round(T().day); } days(1); } })()`,
        end: 'armoury()',
        lives: {
          'nobody there': () => days(14),
          'the captain first, and then asleep on it': () => {
            talk(a('captain'), 'if it was nobody');
            days(9);
            talk(a('captain'));
          },
          'the captain first, and the cart told of': () => {
            talk(a('captain'));
            talk(a('holder'));
            talk(a('captain'), 'I know where they are');
            days(4);
            talk(a('captain'));
          },
          'the apprentice first, and the truth': () => {
            talk(a('boy'), 'Where did the cart go');
            talk(a('captain'));
            night(() => press('Pull the cart away'));
            talk(a('captain'), 'It was ' + KEPT.name.keeper);
            days(1);
            talk(a('boy'));
          },
          'the apprentice first, and told to run': () => {
            talk(a('boy'), 'Run');
            days(12);
            talk(a('keeper'));
          },
          'the keeper made to talk, and paid off': () => {
            talk(a('keeper'), 'Who has the key');
            talk(a('boy'));
            talk(a('keeper'), 'with a lamp', 'worth to you');
            days(12);
            talk(a('keeper'));
          },
          'the keeper made to talk, and a ditch': () => {
            talk(a('boy'));
            talk(a('keeper'), 'with a lamp', 'Help me get them back');
            talk(a('holder'), A().t.how === 'town' ? 'going to hang' : 'Buy them');
            talk(a('captain'), 'in a ditch');
            talk(a('keeper'));
            days(12);
          },
          'the keeper sent to say it': () => {
            talk(a('boy'));
            talk(a('keeper'), 'with a lamp', 'say so yourself');
            days(12);
          },
          'taken, and kept': () => {
            night(() => press('Pull the cart away'));
            days(9);
          },
          'the wrong name': () => {
            night(() => press('Pull the cart away'));
            talk(a('captain'), 'It was ' + KEPT.name.boy);
            days(3);
            talk(a('captain'));
          },
        },
      },
    ]),
  ),
  'needs: something to bring': {
    find: `ask('want', a => a.good !== 'sword')`,
    end: 'needs()',
    lives: {
      'nobody there': () => days(10),
      'promised, and brought': () => {
        talk(who(), 'see what I can', 'Where would');
        N().add(a0().good, a0().n);
        talk(who(), 'Give ');
        talk(who());
      },
      'promised, and forgotten': () => {
        talk(who(), 'see what I can');
        days(a0().until - T().day + 0.6);
        talk(who());
      },
    },
  },
  'needs: a hungry guard': {
    find: `ask('guard')`,
    end: 'needs()',
    lives: {
      'nobody there': () => days(3),
      'given what they asked for': () => {
        N().add(a0().good, 1);
        talk(who(), 'just go and eat', 'Give ');
        talk(who());
      },
      'nothing on you': () => {
        talk(who());
        talk(who());
      },
    },
  },
  'needs: a town short of grain': {
    find: `ask('dear')`,
    end: 'needs()',
    lives: {
      'nobody there': () => days(14),
      'all of it sold': () => {
        game.st.bag.food = a0().n;
        talk(who(), 'Who has grain', 'Sell ' + a0().n);
        talk(who());
      },
      'some of it sold': () => {
        game.st.bag.food = 5;
        talk(who(), 'Sell 5');
      },
    },
  },
  'needs: a jealous neighbour': {
    find: `ask('spite')`,
    end: 'needs()',
    lives: {
      'nobody there': () => days(12),
      'done by night, and nothing said': () => {
        talk(who());
        const { at, foeAt } = a0();
        stand(N().cart(a0()).x + 1.5, N().cart(a0()).z);
        hour(0.8);
        press({ wheel: 'Pull', salt: 'Pour', tea: 'Change' }[a0().deed]);
        hour(0.95);
        talk(who(at));
        talk(who(foeAt), 'I saw nobody');
      },
      'done by night, and the asker given away': () => {
        talk(who());
        const { foeAt } = a0();
        stand(N().cart(a0()).x + 1.5, N().cart(a0()).z);
        hour(0.8);
        press({ wheel: 'Pull', salt: 'Pour', tea: 'Change' }[a0().deed]);
        hour(0.95);
        talk(who(foeAt), 'Ask ');
      },
      'done in broad daylight': () => {
        talk(who());
        const { foeAt } = a0();
        stand(N().cart(a0()).x + 1.5, N().cart(a0()).z);
        hour(0.4);
        press({ wheel: 'Pull', salt: 'Pour', tea: 'Change' }[a0().deed]);
        press({ wheel: 'Pull', salt: 'Pour', tea: 'Change' }[a0().deed]);
        game.st.bag.coin = 20;
        talk(who(foeAt), 'say sorry');
      },
      'the other one warned': () => {
        talk(who(), 'Do it yourself');
        talk(who(a0().foeAt), 'is paying people');
      },
      'peace made': () => {
        talk(who());
        talk(who(a0().foeAt), 'What is it between');
        talk(who(), '“');
        talk(who(a0().foeAt));
      },
    },
  },
  'needs: grain held back': {
    // a buyer at the gate, and somebody in the same place who has a shed full
    find: `ask('dear', a => { const o = N().needs.s.sheds.find(o => o.node === a.node && o.who !== a.who && o.holds === 'grain' && o.at !== 0 && !o.over); if (o) window.SHED = o.id; return o; })`,
    end: 'needs()',
    lives: {
      'nobody there': () => days(8),
      'the ground looked at, and told of': () => {
        const o = shed();
        if (o.at) {
          stand(o.at.x + Math.sin(o.at.yaw) * 1.8, o.at.z + Math.cos(o.at.yaw) * 1.8);
          press('Look at the shed');
        }
        talk(who(), 'What goes on', 'grain on the ground');
        talk(who());
      },
      'told by a neighbour who was right': () => {
        const o = shed();
        o.known[a0().who] = o.who;
        N().needs.people.tie = () => 0;
        talk(who(), 'What goes on', 'Look in');
        talk(who());
      },
      'told to the one who has it': () => {
        const o = shed();
        a0().who = o.who;
        N().sheds.hear(o, 'nobody', 'somebody');
        talk(who(), 'What goes on', 'Look in');
      },
      'told by a neighbour who was wrong': () => {
        const o = shed(),
          F = N().needs.people;
        o.known[a0().who] = F.at(o.node).find(p => p.id !== o.who && p.id !== a0().who).id;
        F.tie = () => 0;
        talk(who(), 'What goes on', 'Look in');
        talk(who());
      },
    },
  },
  ...Object.fromEntries(
    ['savings', 'grain', 'loot', 'nothing'].map(b => [
      `needs: a key to ${{ savings: 'savings', grain: 'hidden grain', loot: 'stolen coin', nothing: 'an empty shed' }[b]}`,
      {
        find: `ask('key', a => { const o = N().needs.people.shed(a.shed); if (o?.holds === '${b}') window.SHED = o.id; return o?.holds === '${b}'; })`,
        end: 'needs()',
        lives: {
          'nobody there': () => days(9),
          'found, and given back': () => {
            talk(who());
            stand(a0().lie.x + 1, a0().lie.z);
            press('Pick up the key');
            talk(who(), 'Give the key back');
            talk(who());
          },
          'found, looked at, and said so': () => {
            stand(a0().lie.x + 1, a0().lie.z);
            press('Pick up the key');
            window.door(shed().n >= 1 ? 'Leave it' : 'Walk on');
            talk(who(), 'I have looked');
          },
          ...(b === 'nothing'
            ? {}
            : {
                'found, emptied, and the key given back': () => {
                  talk(who());
                  stand(a0().lie.x + 1, a0().lie.z);
                  press('Pick up the key');
                  window.door('Take ');
                  talk(who(), 'Give the key back');
                  days(1);
                  stand(a0().at.x + 3, a0().at.z);
                  const w = N().needs.s.asks.find(a => a.kind === 'who' && a.shed === shed()?.id);
                  if (w) talk(who(w.at), 'It was me');
                },
              }),
          ...(b === 'grain' || b === 'loot'
            ? {
                'the door opened for everybody': () => {
                  stand(a0().lie.x + 1, a0().lie.z);
                  press('Pick up the key');
                  window.door('Call ');
                },
              }
            : {}),
        },
      },
    ]),
  ),
  'needs: an animal that has got out': {
    find: `lose(null, ['goat', 'cow', 'sheep'])`,
    end: 'stray()',
    lives: {
      'nobody there': () => wait(),
      'found, and handed over': () => {
        talk(who(), 'Where was it');
        const c = beast();
        stand(c.x + 1, c.z);
        game.yard.take(a0().animal);
        run(3);
        stand(who().x + 2, who().z + 1);
        game.yard.lead(a0().animal, null);
        game.yard.put(a0().animal, who().x + 3, who().z);
        talk(who(), 'Hand it over');
        talk(who());
      },
      'found, and kept': () => {
        talk(who());
        const c = beast();
        stand(c.x + 1, c.z);
        leaf('Keep');
        days(0.25);
        talk(who());
      },
    },
  },
  'needs: somebody wants coin for it': {
    find: `lose('ransom')`,
    end: 'stray()',
    lives: {
      'nobody there': () => wait(),
      'paid for, and handed over': () => {
        game.st.bag.coin = a0().fee;
        talk(who(a0().holdAt), 'in coin for it');
        game.yard.lead(a0().animal, null);
        game.yard.put(a0().animal, who().x + 3, who().z);
        talk(who(), 'Hand it over');
      },
      'told that they are neighbours': () => {
        N().needs.people.person(a0().holder).care = 0.9;
        talk(who(a0().holdAt), 'your neighbours');
        talk(who(a0().holdAt));
      },
    },
  },
  'needs: somebody has taken it in': {
    find: `lose('keep', ['cat', 'dog'])`,
    end: 'stray()',
    lives: {
      'nobody there': () => wait(),
      'told where it is': () => {
        talk(who());
        N().needs.people.person(a0().holder).care = 0.4;
        talk(who(a0().holdAt), 'looking for it');
        talk(who(), 'by the fire');
      },
      'and nothing said': () => {
        talk(who(a0().holdAt), 'have not seen it');
        talk(who());
      },
    },
  },
  'needs: it was sold': {
    find: `lose('bought', ['cow', 'goat', 'sheep'])`,
    end: 'stray()',
    lives: {
      'nobody there': () => wait(),
      'found out, and told': () => {
        talk(who(), 'Where was it');
        talk(who(a0().holdAt));
        talk(who(), 'says that you sold it', 'Tell ');
        talk(who());
      },
      'found out, and nothing said': () => {
        talk(who(a0().holdAt));
        talk(who(), 'says that you sold it', 'not heard anything');
      },
      'bought back': () => {
        game.st.bag.coin = a0().fee;
        talk(who(a0().holdAt), 'in coin for it');
        game.yard.lead(a0().animal, null);
        game.yard.put(a0().animal, who().x + 3, who().z);
        talk(who(), 'Hand it over');
      },
    },
  },
  'wild: hurt in the wood': {
    find: `band('lost', 'hurt')`,
    end: 'wild()',
    lives: {
      'nobody there': () => until(),
      'brought to the fire': () => {
        game.st.bag.food = 2;
        fire('Which way');
        them('something to eat', 'Hold out');
        lead(wolves());
        fire();
      },
      'brought to a bed': () => {
        them('Hold out');
        lead(T().node[wolves().men.find(m => m.i === tr().i).from]);
      },
      'an enemy brings them': () => {
        wolves().own = -0.9;
        them('Hold out');
        lead(wolves());
      },
    },
  },
  'wild: held in a village': {
    find: `band('lost', 'held')`,
    end: 'wild()',
    lives: {
      'nobody there': () => until(),
      'paid for': () => {
        game.st.bag.coin = 20;
        kin('Pay for');
        kin();
      },
      'cut loose': () => {
        them();
        game.st.T = Math.floor(game.st.T) + 0.8;
        game.roads.advance();
        stand(tr().at.x + 1, tr().at.z);
        press('Cut the rope');
        lead(wolves());
        kin();
      },
      'the band told': () => {
        kin();
        fire('They have');
        kin();
      },
      'the camp given away': () => {
        kin('The others are');
        days(3);
      },
      'let them work': () => {
        kin('Let them work');
        until();
        kin();
      },
    },
  },
  'wild: a child somebody has washed': {
    find: `band('child', 'kept')`,
    end: 'wild()',
    lives: {
      'nobody there': () => until(),
      'handed over': () => {
        them('want to go home');
        kin('Somebody is looking');
        if (!tr().led) kin('Somebody is looking');
        lead(wolves());
        kin();
        fire();
      },
      'both of them': () => {
        kin('Come along');
        kin();
        fire();
      },
      'the band told': () => {
        fire('Look where');
        kin();
        fire('is in');
        until();
        kin();
      },
      'left there': () => {
        kin('Keep it');
        kin();
        fire();
      },
      'taken by night, by an enemy': () => {
        wolves().own = -0.9;
        them();
        game.st.T = Math.floor(game.st.T) + 0.8;
        game.roads.advance();
        stand(tr().at.x + 1, tr().at.z);
        press('Take the child');
        lead(wolves());
        kin();
      },
    },
  },
  'wild: a child under a tree': {
    find: `band('child', 'wood')`,
    end: 'wild()',
    lives: {
      'nobody there': () => until(),
      'taken to the fire': () => {
        fire('Look where');
        them('Hold out');
        lead(wolves());
        fire();
      },
    },
  },
  'wild: a child nobody looked for properly': {
    find: `band('child', 'asleep')`,
    end: 'wild()',
    lives: {
      'nobody there': () => until(),
      'the skins lifted': () => {
        fire('Look where');
        fire();
      },
    },
  },
  'wild: gone home': {
    find: `band('lost', 'home')`,
    end: 'wild()',
    lives: {
      'nobody there': () => until(),
      'told that it is so': () => {
        them('looking for you');
        if (!tr().over) fire('has gone home');
      },
      'told that they are dead': () => {
        them();
        fire('is dead');
        fire();
      },
    },
  },
  'wild: a hungry night': {
    find: `(b => { for (const o of T().bands.list) o.food = o.men.length; return band('raid'); })()`,
    end: 'wild()',
    lives: {
      'nobody there': () => until(),
      'food for them': () => {
        game.st.bag.food = 60;
        fire('Put down');
      },
      'the other side warned': () => {
        fire();
        kin('coming tonight');
        until();
        // whoever sat up may be the one who holds the rope now, and stands elsewhere with that
        const { id, who } = T().bands.troubles.ask(tr());
        if (T().needs.s.asks.some(a => a.id > id && a.who === who))
          log.push('  (has somebody on a rope now)');
        else kin();
      },
      'a sack put out': () => {
        T().needs.people.person(T().bands.troubles.ask(tr()).who).care = 0.8;
        kin('Put a sack');
        days(1);
        kin();
      },
      'standing by the road': () => {
        wolves().in = true;
        fire('stand by the road');
        until();
      },
      'sent elsewhere': () => {
        fire('sitting up for you');
        until();
      },
    },
  },
  'wild: skins stolen': {
    find: `(b => { for (const p of Object.values(T().needs.s.folk)) if (+p.id.slice(1) % 3 === 0) { p.coin = 0; p.care = 0.3; } return band('hides'); })()`,
    end: 'wild()',
    lives: {
      'nobody there': () => until(),
      'bought back': () => {
        fire('Look under');
        game.st.bag.coin = 40;
        them('Buy them');
        fire('Give them the skins');
      },
      'frightened out of them': () => {
        them('know where you live');
        fire('Give them the skins');
      },
      'the name said': () => {
        fire('Look under');
        them();
        fire('It was');
      },
    },
  },
  'wild: one of their own': {
    find: `(b => { for (const p of Object.values(T().needs.s.folk)) p.coin = 50; return band('hides'); })()`,
    end: 'wild()',
    lives: {
      'nobody there': () => until(),
      'it was a bear': () => {
        fire('Look under');
        fire('no boots');
        fire('It was a bear');
      },
      'the name said': () => {
        fire('Look under');
        fire('no boots');
        fire('It was ' + tr().name);
        fire();
      },
      'food for the mother': () => {
        game.st.bag.food = 6;
        fire('Look under');
        fire('no boots');
        fire('Give 4');
      },
    },
  },
  'wild: a village wants them gone': {
    find: `band('drive')`,
    end: 'wild()',
    lives: {
      'nobody there': () => until(),
      'told to go': () => {
        kin();
        fire('They want you gone');
        kin();
      },
      'come to terms': () => {
        kin('What have they done');
        fire('Would you leave');
        kin('They will keep away');
        kin();
      },
      'a lie': () => {
        kin('They have gone');
        until();
        kin();
      },
      torches: () => {
        kin('Take torches');
        until();
        kin();
      },
    },
  },
  'wild: somebody with a bundle': {
    find: `band('join')`,
    end: 'wild()',
    lives: {
      'nobody there': () => until(),
      'taken to them': () => {
        them('Come. I will');
        lead(wolves());
        kin();
      },
      'talked out of it': () => {
        kin('What do they want');
        them('has seen the bundle');
        if (!tr().over) them('They are cold');
        if (!tr().over) them('They are cold');
        kin();
      },
      'the good shoes': () => {
        them();
        kin('should go');
        them('good shoes');
        until();
        kin();
      },
    },
  },
  'bread for the enemy': {
    find: `(() => { for (let i = 0; i < 900; i++) { const t = B().t; if (t && !t.over && ['baker', 'captain', 'elder'].every(r => t.at[r])) { window.W = t.k; window.NODE = t.node; window.SIDE = t.side; window.DAY = Math.floor(t.began); return T().node[t.node].name + ', bread in ' + T().node[t.from].name + ', day ' + Math.round(T().day); } days(1); } })()`,
    end: 'bread()',
    lives: {
      'nobody there': () => days(24),
      'the baker first, by night, and nothing said': () => {
        talk(at('baker'), 'They are the enemy', 'Take the sack');
        game.st.T = Math.floor(game.st.T) + 0.8;
        talk(at('elder'), 'What happens', 'Give them the sack', 'told not to say');
        talk(at('baker'), 'wooden spoon');
        days(5);
      },
      'the baker first, and the name said aloud': () => {
        talk(at('baker'), 'Take the sack');
        talk(at('elder'), 'Give them the sack', 'sent it');
        talk(at('captain'), 'your own people fed them');
        days(9);
      },
      'the name said aloud, and nothing done about it': () => {
        talk(at('baker'), 'Take the sack');
        talk(at('elder'), 'Give them the sack', 'sent it');
        days(9);
      },
      'the captain first, and the baker given away': () => {
        talk(at('captain'), 'children');
        talk(at('baker'));
        talk(at('captain'), 'I know who');
        days(12);
      },
      'stopped with the sack': () => {
        talk(at('baker'), 'Take the sack');
        talk(at('captain'), 'Hand over');
        talk(at('baker'));
        days(12);
      },
      'the one with the key first, and food of your own': () => {
        game.st.bag.food = 14;
        talk(at('elder'), 'Open it now', 'of your own food', 'From me');
        days(5);
        talk(at('elder'));
      },
      'sold to them': () => {
        talk(at('baker'), 'Take the sack');
        talk(at('elder'), 'worth to you');
        days(5);
      },
    },
  },
};
let page;
for (const [set, S] of Object.entries(SETS)) {
  if (only !== 'all' && !set.startsWith(only)) continue;
  await page?.context().close();
  page = await open(); // a new one for each, or a fight from the last story goes on in this one
  const worlds = seed ? [seed] : [2, 5, 10, 4];
  let found = null;
  for (const w of worlds) {
    found = await page.evaluate(`(() => { world(${w}); const r = ${S.find}; if (r) keep(); return r; })()`);
    if (found) {
      console.log(`\n# ${set}, world ${w}: ${found}`);
      break;
    }
  }
  if (!found) {
    console.log(`\n# ${set}: no case`);
    bad.push('no case');
    continue;
  }
  const ends = [];
  for (const [n, f] of Object.entries(S.lives)) {
    const r = await page.evaluate(
      `(() => { again(); try { (${f})(); } catch (x) { log.push('!! ' + x.stack.slice(0, 500)); } return { log: [...log], end: ${S.end} }; })()`,
    );
    const wrong = r.log.filter(l => l.includes('!!'));
    console.log(`\n## ${n}`);
    if (full || wrong.length) console.log(r.log.join('\n'));
    console.log(JSON.stringify(r.end));
    bad.push(...wrong);
    ends.push(JSON.stringify(r.end));
  }
  const k = new Set(ends).size;
  console.log(`\n${k} different endings out of ${ends.length}.`);
  if (k < ends.length - 1) bad.push('too much alike');
}
console.log(bad.length ? `\nBROKEN: ${bad.length}` : '\nNothing broken.');
if (bad.length) process.exitCode = 1;
await b.close();
s.close();

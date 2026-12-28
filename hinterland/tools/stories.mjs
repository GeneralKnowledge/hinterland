// What people do about their own troubles (js/doers.js) and Bread for the enemy (js/bread.js), each lived through several times over from the same
// moment with something else done each time, and once with nobody there. The endings have to differ. node hinterland/tools/stories.mjs [doers|bread] [world] [full]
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
    };
    window.days = n => {
      for (let i = 0; i < n * 8; i++) {
        st.T += 0.125;
        g.roads.advance();
        for (const k of errands.list) {
          k.wait = 0;
          k.update(0);
        }
      }
    };
    // Goes up to o { x, z }, presses the button that begins with `label`, and says the things given, by the words on the buttons.
    window.talk = (o, ...say) => {
      stand(o.x + 1.6, o.z + 1.2);
      const h = errands.hands(st).find(h => h.label.startsWith('Talk'));
      if (!h) return log.push('!! nobody to talk to');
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
      const h = errands.hands(st).find(h => h.label.startsWith(label));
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
      stand(a.x + ((a.x - G.x) / L) * 1.4, a.z + ((a.z - G.z) / L) * 1.4);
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
        T().jobs.hurt(party(), T().s.gangs[0].id);
        job().until += 9;
        game.st.bag.food = 4;
        meet('Give them something to eat');
        until(() => job()?.stage === 'over');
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
  page ??= await open();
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

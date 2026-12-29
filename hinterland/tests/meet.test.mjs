// Where a television and a game find each other (base/net/meet.js): only the right numbers or the right secret lead to it, and only once.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Meet } = await import('base/net/meet.js');
const KEY = 'k'.repeat(48);
function room(o = {}) {
  const at = { t: 0 };
  let n = 0;
  const m = new Meet({ now: () => at.t, pick: () => 111111 + n++, ...o });
  const come = (from = 'home') => {
    const heard = [],
      l = m.join(d => heard.push(JSON.parse(d)), { from });
    return { heard, ...l, last: () => heard.at(-1) };
  };
  return { m, at, come };
}

test('the numbers lead a game to the television, and what they say is passed on both ways', () => {
  const { come } = room({ game: 'G' }),
    tv = come(),
    g = come();
  tv.hear({ t: 'screen', key: KEY });
  assert.deepEqual(tv.last(), { t: 'code', code: '111111', game: 'G' });
  g.hear({ t: 'call', code: '111111' });
  assert.equal(tv.last().t, 'met');
  assert.equal(g.last().t, 'met');
  g.hear({ t: 'pass', d: { sdp: 1 } });
  assert.deepEqual(tv.last(), { t: 'pass', d: { sdp: 1 } });
  tv.hear({ t: 'pass', d: 2 });
  assert.deepEqual(g.last(), { t: 'pass', d: 2 });
  g.leave();
  assert.equal(tv.last().code, '111112', 'other numbers next time');
});

test('a second game can neither join nor listen', () => {
  const { come } = room(),
    [tv, g, spy] = [come(), come(), come('elsewhere')];
  tv.hear({ t: 'screen', key: KEY });
  g.hear({ t: 'call', code: '111111' });
  for (const who of [{ code: '111111' }, { key: KEY }, {}, { code: null }, { key: {} }]) {
    spy.hear({ t: 'call', ...who });
    assert.equal(spy.last().t, 'no');
  }
  const n = spy.heard.length;
  spy.hear({ t: 'pass', d: 1 });
  g.hear({ t: 'pass', d: 'mine' });
  assert.equal(spy.heard.length, n);
});

test('the secret finds it without numbers, and not when it is gone', () => {
  const { come } = room(),
    [tv, g, h] = [come(), come(), come()];
  tv.hear({ t: 'screen', key: KEY });
  g.hear({ t: 'call', key: KEY });
  assert.equal(g.last().t, 'met');
  tv.leave();
  assert.equal(g.last().t, 'left');
  h.hear({ t: 'call', key: KEY });
  assert.deepEqual(h.last(), { t: 'no', why: 'away' });
});

test('guessing is stopped, for that address only, and for ten minutes', () => {
  const { come, at } = room(),
    tv = come(),
    bad = come('bad');
  tv.hear({ t: 'screen', key: KEY });
  for (let i = 0; i < 10; i++) bad.hear({ t: 'call', code: '00000' + i });
  assert.equal(bad.last().why, 'wrong');
  const more = come('bad'); // a new line does not help
  more.hear({ t: 'call', code: '111111' });
  assert.equal(more.last().why, 'often');
  at.t = 601;
  more.hear({ t: 'call', code: '111111' });
  assert.equal(more.last().t, 'met');
});

test('a television that comes back on a new line takes over from its old one', () => {
  const { come, m } = room(),
    [old, tv, g] = [come(), come(), come()];
  old.hear({ t: 'screen', key: KEY });
  tv.hear({ t: 'screen', key: KEY });
  old.leave();
  g.hear({ t: 'call', key: KEY });
  assert.equal(tv.last().t, 'met');
  assert.equal(m.codes.size + m.keys.size, 0);
});

test('a short or odd secret is no television', () => {
  const { come, m } = room();
  for (const key of ['short', undefined, {}, 'x'.repeat(65), 'a b'.repeat(16)])
    come().hear({ t: 'screen', key });
  assert.equal(m.keys.size, 0);
});

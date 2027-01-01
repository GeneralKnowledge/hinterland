// The banana test. A good nobody has written anything for, added at run time by its entry alone (base/everyday.js add), turns up wherever goods do:
// somebody asks for some, somebody has too many and wants rid of them, some are taken and some are given, and that leads on to something else; and
// whatever way an ask about it turns, what is said reads as a sentence. And no other file in the game names it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const { look } = await import('../tools/anything.mjs'),
  { DIRS } = await import('base/needs.js'),
  { says } = await import('hinterland/js/turns.js');

// made in towns as well as on farms: a good only farms make is seldom taken from a town or given by one, as it should be
const ENTRY = { many: 'bananas', coin: 1, use: 0.05, town: 3, share: 0.5 },
  root = new URL('../../', import.meta.url).pathname;

test('bananas are asked for, offered, taken, given, and lead on, from their entry alone', () => {
  const R = { asks: Object.fromEntries(DIRS.map(d => [d, []])), deeds: {}, led: [], both: 0, any: {}, words: [] },
    done = () =>
      R.asks.lack.length && R.asks.spare.length && R.deeds['helped themselves'] && R.deeds['gave away'] && R.led.length && R.both; // prettier-ignore
  // as many worlds as it takes, up to fifteen: in six there are some four gifts of any one good
  for (let seed = 1; seed <= 15 && !done(); seed++) {
    const r = look(ENTRY, { seeds: [seed], days: 144 });
    for (const d of DIRS) R.asks[d].push(...r.asks[d]);
    for (const [k, n] of Object.entries(r.deeds)) R.deeds[k] = (R.deeds[k] ?? 0) + n;
    R.led.push(...r.led);
    R.both += r.both;
    R.words.push(...r.words);
    for (const d of DIRS) R.any[d] ??= r.any[d];
  }
  assert.ok(R.asks.lack.length, 'nobody asked for bananas');
  assert.ok(R.asks.spare.length, 'nobody had too many bananas');
  assert.ok(R.deeds['helped themselves'], `no bananas were taken: ${JSON.stringify(R.deeds)}`);
  assert.ok(R.deeds['gave away'], `no bananas were given: ${JSON.stringify(R.deeds)}`);
  assert.ok(R.led.length, 'nothing that happened to bananas led to anything');
  assert.ok(R.both, 'never somebody with too many in one place while somebody in another had none');
  // every way an ask can turn, said of bananas: one about bananas where there was one, else one about something else, said of bananas instead
  for (const d of DIRS) {
    const w = R.words.find(w => (w.a.dir ?? 'lack') === d),
      other = R.any[d];
    assert.ok(w || other, `no ask turned the way of ${d}`);
    const text = w ? w.text : says({ ...other, good: 'bananas', e: undefined }, { name: id => id, book: null, day: other.day }); // prettier-ignore
    for (const s of text) {
      assert.match(s, /^[A-Z0-9“]/, `${d}: ${s}`);
      assert.match(s, /[.?!”]$/, `${d}: ${s}`);
      assert.doesNotMatch(s, /undefined|null|NaN|\[object/, `${d}: ${s}`);
    }
    assert.match(text[0], /banana/, `${d}: ${text[0]}`);
  }
});

// ('banana' alone is how a seal lies on a rock, in base/seals.js: not the good)
test('no other source file names it', () => {
  const found = [],
    skip = new Set(['node_modules', 'vendor', '.git', 'notes']),
    walk = dir => {
      for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, f.name);
        if (f.isDirectory()) skip.has(f.name) || walk(p);
        else if (/\.(m?js|json|html)$/.test(f.name) && !/anything\.(test\.)?mjs$/.test(f.name) && /\bbananas\b/i.test(fs.readFileSync(p, 'utf8'))) found.push(path.relative(root, p)); // prettier-ignore
      }
    };
  walk(root);
  assert.deepEqual(found, []);
});

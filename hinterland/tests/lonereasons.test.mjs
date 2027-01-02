// Why those who live by themselves are at what one sees them at (js/lonereasons.js): every place in the lists of their days, in all sorts of houses.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { lonely } = await import('hinterland/js/lonereasons.js'),
  { says, tells, DOES } = await import('base/ordinary.js'),
  { GEAR } = await import('base/crowd.js'),
  { readFileSync } = await import('node:fs');
const p = [3, 4],
  ask = (s, o) => lonely({ p, ...s }, { i: 0, of: 'Orsa', cold: false, ...o });

test('what is fetched, made and carried out there has a reason', () => {
  for (const [s, o, task] of [
    [{ carry: 'buckets', act: 'fixing-kneeling' }, { kind: 'coal' }, 'waters'],
    [{ carry: 'faggot' }, { kind: 'hunt' }, 'gathers'],
    [{ carry: 'armful', act: 'pick-up' }, { kind: 'coal' }, 'saws'],
    [{ carry: 'sack' }, { kind: 'mill' }, 'heaves'],
    [{ carry: 'sack' }, { kind: 'coal' }, 'takesdown'],
    [{ carry: 'hamper' }, { kind: 'hunt' }, 'takesdown'],
    [{ carry: 'hamper' }, { kind: 'wheel' }, 'digs'],
    [{ act: 'interact' }, { kind: 'mill' }, 'turnsmill'],
    [{ act: 'idle-foldarms' }, { kind: 'coal' }, 'mindsstack'],
    [{ act: 'idle-listening' }, { kind: 'fish', i: 1 }, 'waitsfor'],
    [{ act: 'fixing-kneeling', gear: GEAR.spear }, { kind: 'hunt' }, 'snares'],
    [{ gear: GEAR.spear }, { kind: 'hunt' }, 'hunts'],
    [{ boat: true }, { kind: 'fish' }, 'fishes'],
    [{ act: 'bread' }, { kind: 'mill', of: undefined }, 'eatsout'],
  ]) {
    const r = ask(s, o);
    assert.equal(r?.task, task, JSON.stringify([s, o, r]));
    for (const t of [says(r), tells(r)])
      assert.ok(t && !/[{}]|undefined/.test(t), `${JSON.stringify(r)}: ${t}`);
  }
  assert.equal(ask({ in: true }, { kind: 'fish' }), null);
});
test('no two activities have one name, or the later would take the place of the earlier', () => {
  const l = readFileSync(new URL('../../base/ordinary.js', import.meta.url), 'utf8').match(
    /^ {2}[a-z]+: \{/gm,
  );
  assert.equal(new Set(l).size, l.length, l.filter((x, i) => l.indexOf(x) !== i).join());
  assert.equal(l.length, Object.keys(DOES).length);
});

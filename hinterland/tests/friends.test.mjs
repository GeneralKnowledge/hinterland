// Walking with friends (server/room.mjs): somebody whose line is cut is back before the server has seen that the old one is dead.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Room } = await import('hinterland/server/room.mjs');
const admin = 'a'.repeat(16),
  friend = 'f'.repeat(16),
  at = [5, 0, 7, 0, 0, 0, 0, '', 5, 0, 7, 'red linen hood 0 0'],
  begun = most => new Room({ admin, friend, most, kept: { seed: 1 } }),
  comes = (room, name, key = friend, unseen = false) => {
    const heard = [],
      c = room.join(s => heard.push(JSON.parse(s))),
      joins = () => c.hear({ t: 'join', name, at, unseen });
    c.hear({ t: 'hello', key });
    joins();
    return { ...c, heard, joins, kinds: () => heard.map(m => m.t) };
  };

test('whoever looks round unseen is not announced when they come back', () => {
  const room = begun(),
    guest = comes(room, 'Bo');
  comes(room, 'Ada', admin, true);
  assert.ok(!guest.kinds().includes('came'));
  comes(room, 'Cy', friend, true);
  assert.ok(guest.kinds().includes('came'), 'nobody else can do that');
});
test('and does not stay behind as a figure of their own', () => {
  const room = begun(),
    guest = comes(room, 'Bo'),
    old = comes(room, 'Ada', admin, true),
    again = comes(room, 'Ada', admin, true),
    { id } = again.heard.find(m => m.t === 'welcome').all.find(p => p.name === 'Ada');
  old.leave();
  assert.ok(again.heard.some(m => m.t === 'gone' && m.id === id));
  assert.ok(!guest.kinds().includes('gone'), 'guests hear nothing of it');
});
test('in a full world whoever comes back may ask again, and is let in once the old line is gone', () => {
  const room = begun(2);
  comes(room, 'Ada');
  const old = comes(room, 'Bo'),
    again = comes(room, 'Bo');
  assert.equal(again.kinds().at(-1), 'full');
  old.leave();
  again.joins();
  assert.equal(room.here.size, 2);
  assert.ok([...room.here.values()].every(p => p.in));
});

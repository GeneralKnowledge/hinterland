// The towns that both the roads (base/trade.js) and the country round them (base/world.js) know, in the land as Hinterland has it.
import './hooks.mjs';
import { test } from 'node:test';
await import('hinterland/js/lands.js'); // before the forest: it says where there is any
const { World } = await import('base/world.js'),
  { shire } = await import('weald/js/shire.js');

test('a band whose last member fell in one fight does not go into the next', () => {
  // seeds near which it happened, with somebody standing by a village so that strangers come past
  const { set } = shire(-2, 1),
    [x, z] = Object.values(set.places)[2].at;
  for (const n of [218, 318, 418]) {
    const w = new World(set, n * 7919, null, 170);
    for (let d = 170; d < 300; d += 3) {
      w.toward = [x + 60, z + 60];
      w.advance(d);
    }
  }
});

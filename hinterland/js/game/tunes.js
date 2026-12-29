// When there is music, and which: base/music.js plays it, music/songs.js says what there is, this file says where the traveller is.
import { smooth } from 'base/random.js';
import { Music } from 'base/music.js';
import { SONGS } from '../../music/songs.js';
import { road } from '../outskirts.js';
import { cities as sites } from '../cities.js';
import { CITIES, LAKE, ERG, ASHLAR } from '../lands.js';

const LOOK = 1.5, // seconds
  BY = { fall: 30, river: 24, brook: 11, shore: 20 }; // metres to water that one is still beside

// Which place it is here, by the names tools/songs.mjs knows. Whatever is most itself comes first: a road through a village is the village.
export function whereabouts(g) {
  const { x, z } = g.st,
    d = (a, b) => Math.hypot(a - x, b - z);
  for (const c of CITIES) {
    const s = sites[c.id];
    if (s && d(c.x, c.z) < s.most + 60 && s.outside(x - c.x, z - c.z) < 25) return 'city';
  }
  for (const h of g.edge.villages()) {
    if (d(h.x, h.z) > 260 || !h.world?.s.places[h.id]?.folk) continue;
    if (d(h.x, h.z) < 45 || h.plots.some(q => !q.out && d(h.x + q.x, h.z + q.z) < 28)) return 'village';
  }
  if (d(LAKE.x, LAKE.z) < LAKE.r + 35 || g.sea.near(x, z) > 0.5) return 'river';
  for (const p of g.folk()) for (const s of p.spots()) if (d(s.x, s.z) < (BY[s.kind] ?? 0)) return 'river';
  if (road(x, z) < 6) return 'road';
  return g.share[ERG] + g.share[ASHLAR] > 0.5 ? 'desert' : 'woods';
}

export function tunes(g) {
  const music = new Music(g.sound, {
    songs: SONGS,
    from: new URL('../../music/songs.js', import.meta.url).href.replace(/[^/]*$/, ''),
    instead: { desert: ['road'], river: ['woods'], road: ['woods'], village: ['road'], city: ['village'] },
    quick: ['city', 'village'],
  });
  let due = 0,
    place = null;
  // deep, room: as frame.js has them.
  function play(dt, deep, room) {
    if (!music.songs.length) return;
    if ((due -= dt) < 0) {
      due = LOOK;
      if (deep || room)
        place = null; // under the ground there is only what is there
      else if (g.flight.lift < 60) place = whereabouts(g); // from high up it stays what it was
    }
    const { air, ring, look } = g,
      storm = Math.max(air.storm, air.roar, ring.roar, ring.dark),
      fight = g.crowd.hunted > 0 || g.arena.on || g.films?.on;
    music.update(dt, { place, calm: fight ? 0 : (1 - smooth(0.15, 0.6, storm)) * (1 - 0.35 * look.inside) });
  }
  return { tunes: play, music };
}
// Its lines on the page of settings. put(name, value) keeps what is chosen; there are none while there is no song.
export const rows = (music, put) =>
  music.songs.length
    ? [
        { head: 'Music' },
        {
          pick: [
            'Gentle music',
            [
              ['Off', 'off'],
              ['Now and then', 'some'],
              ['Mostly', 'most'],
            ],
            () => music.often,
            v => put('music', (music.often = v)),
          ],
        },
        {
          slide: [
            'How loud the music is',
            0.05,
            1,
            () => music.loud,
            v => put('musicLoud', (music.loud = v)),
          ],
        },
      ]
    : [];
export function chosen(music, has) {
  if (['off', 'some', 'most'].includes(has.music)) music.often = has.music;
  if (has.musicLoud > 0) music.loud = Math.min(1, has.musicLoud);
}

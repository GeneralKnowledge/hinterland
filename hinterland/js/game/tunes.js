// When there is music, and which: base/music.js plays it, music/songs.js says what there is, this file says where the traveller is.
import { smooth } from 'base/random.js';
import { Music } from 'base/music.js';
import { SONGS } from '../../music/songs.js';
import { road } from '../outskirts.js';
import { cities as sites } from '../cities.js';
import { CITIES, LAKE, ERG, ASHLAR } from '../lands.js';

const LOOK = 1.5, // seconds
  NATURE = 0.7, // how loud nature is to begin with: Reuben found it too loud beside music (29 December 2026)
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
    turned: () => g.nature.loud / NATURE,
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
      // the sky is dark for hundreds of metres round the storm circle, the lake with it; only right under it is there no music
      storm = Math.max(air.storm, air.roar, ring.roar, smooth(0.8, 1, ring.dark)),
      fight = g.crowd.hunted > 0 || g.arena.on || g.films?.on;
    music.update(dt, { place, calm: fight ? 0 : (1 - smooth(0.15, 0.6, storm)) * (1 - 0.35 * look.inside) });
  }
  // While the page of settings lies over a game that stands still, it goes on sounding, and music comes at once, so that both can be set by ear.
  let ticking = 0;
  function listen(on) {
    const { sound } = g;
    clearInterval(ticking);
    if (!on) return sound.mute(true);
    let quiet = true;
    ticking = setInterval(() => {
      if (g.shell.playing) return clearInterval(ticking);
      if (sound.kept && !sound.off) sound.start(); // it was turned on just now
      if (document.hidden !== quiet) sound.mute((quiet = document.hidden));
      const { deep } = g.old,
        room = g.vale.rooms.now;
      g.hear(0.12, false, deep, room);
      if (music.often !== 'off') music.soon();
      play(0.12, deep, room);
    }, 120);
  }
  g.nature.loud = NATURE;
  return { tunes: play, music, listen };
}
// Their lines on the page of settings. put(name, value) keeps what is chosen; none about music while there is no song.
export const rows = ({ music, nature }, put) => [
  { head: 'What you hear' },
  { text: '', small: 'When you come here from the game, you hear it change as you move these.' },
  { slide: ['How loud nature is', 0, 1.2, () => nature.loud, v => put('natureLoud', (nature.loud = v))] },
  ...(music.songs.length
    ? [
        {
          slide: [
            'How loud the music is',
            0.05,
            1,
            () => music.loud,
            v => put('musicLoud', (music.loud = v)),
          ],
        },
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
      ]
    : []),
];
export function chosen({ music, nature }, has) {
  if (['off', 'some', 'most'].includes(has.music)) music.often = has.music;
  if (has.musicLoud > 0) music.loud = Math.min(1, has.musicLoud);
  if (has.natureLoud >= 0) nature.loud = Math.min(1.2, has.natureLoud);
}

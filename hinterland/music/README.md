# The songs

Gentle instrumental music, whole songs of a few minutes, played low under the sounds of the country. Those that are here are first attempts,
made with Reuben's own music project (GeneralKnowledge/JewGrass, `laptop/songs/hinterland` says how), and are meant to be replaced.
With none here nothing is played, and Settings says nothing of music.

To put songs in: name each after the place it is for, and hand the folder over.

    node hinterland/tools/songs.mjs path/to/folder             beside those that are here
    node hinterland/tools/songs.mjs --instead path/to/folder   in place of all of them

- The places are `woods`, `village`, `river` (and lake and sea), `city`, `road` and `desert`. `hinterland-woods-4101.mp3` is for the woods,
  `river-woods-2.wav` for both. A place without a song borrows one: `instead` in `js/game/tunes.js`.
- To take one out, delete it here and run the tool with nothing after it. To swap one, hand over another of the same name.
- Don't put files here by hand: the tool makes them all equally loud and writes them so that they can be unpacked in pieces (`FORM` in `base/music.js`).
- 3 minutes are 2.5 MB. The published page takes 64 MB at a time, so more than about twenty songs have to be sent in several goes.
- How loud all of it is: as loud as what is heard around it or a little more, `ABOVE` in `base/music.js`; how long the pauses are: `REST`; how long one has to be somewhere: `STAY`.
- `node hinterland/tools/music.mjs` plays the game with made-up songs and says whether the right one is heard where it should be.

- `prompts/` has what JewGrass's `kaggle/plan.py` made songs from, or is to make them from: `tracks.yaml` twelve tests, `big-run.yaml` 120 more, written by
  `node hinterland/tools/prompts.mjs`.

Not built yet, until there are many songs: laying one over another, and going straight from one into the next where their keys and tempos agree.

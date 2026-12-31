# How people move

`moves-data.js` holds 84 short clips of a human body walking, running, fighting, falling, sitting, sleeping, digging, chopping and so on, for every game.

- **Where they come from:** the human animations of [Mesh2Motion](https://github.com/Mesh2Motion). The animations are dedicated to the public domain under
  CC0 1.0 (`licences/mesh2motion-assets-CC0.txt`), so no credit is owed; this is a thank-you. Mesh2Motion's own program is MIT, and none of its code is here.
- **What was done to them:** `tools/moves.mjs` fits each clip to our bodies (sixteen parts, `PART` in `moves.js`) and packs the frames as small numbers.
  It is only needed for adding clips: `node base/tools/moves.mjs <folder with skeleton.glb and clips/*.glb> <three's meshopt_decoder.module.js>`.
- **Adding from elsewhere:** check the licence at its source first, and put it in `licences/` with a line here.

## Using them

A game asks for them with `stage.moves ??= new Moves()` before it makes its people. Without that line everybody moves by sums, as before.

- `Moves`: the clips. `has(name)`, `long(name)`, `sample(name, t, out)`, `mix`, `write`.
- `Mover`: one body going from clip to clip without a jolt. `once(name, lands)` plays a blow that lands after `lands` seconds, whatever its own length.
- `habit(p, v, t)`: which clip suits what somebody is doing. Give a person `act: 'chop-wood'` (any clip's name) to choose it yourself.
- Crowds read the same frames from a texture, so a thousand people cost no more sums than ten.

## One movement in many versions

`takes-data.js` (270 KB) holds what about 220 recordings have in common and how they differ, for `takes.js`.

- **Where they come from:** Carnegie Mellon University's [motion capture library](http://mocap.cs.cmu.edu), free to use and change, also in something that is
  sold; only the recordings themselves may not be sold. The words of thanks it asks for are in `licences/carnegie-mellon-motion-capture.txt`; keep that file with the game.
- **What was done to them:** `node base/tools/takes.mjs <folder with the .bvh files>` puts each on our body, cuts it into rounds from step to step (or into pieces of
  a few seconds), and takes from all of them together the middle one, how it changes with the pace, the ways in which people differ most, and dials. A dial is
  what the recordings of drunk people, say, have that the others have not. `tools/takes-list.mjs` says which recording is what. `look` at the end prints what came out.
- **In the game:** the pose is the middle one, plus each way times a number of the person's own, plus the dials. The foot that carries is then held still on
  the ground. It costs less than a millionth of a second for one person, and 3 when a dial changes.
- **A new dial or movement:** name its recordings in `takes-list.mjs`, make the data again, look at `tools/acts.mjs only=walk-<dial>`.
- **Everything else** goes through `vary.js`: any clip, and the falls and the dead (`sprawl`). Work with tools differs in `#pace` and `#stroke` of `uses.js`. Sitting is
  legs from the clip and the rest from recordings of people who sit; talking at a table takes the arms of those who talk standing whenever they lift them.
  `hinterland/tests/alike-moves.test.mjs` goes through every clip, act and use, so a new one that is the same for everybody fails there.
- **Fighting with the body alone** (`blows-data.js`, 140 KB, for `blows.js`): punches, kicks, knees, blocks and ducks out of about 45 more recordings of the same library
  (boxers, karate, kicking drills), 27 kinds in 125 versions. `node base/tools/blows.mjs <folder>` finds the moment at which each lands, turns it so that this is straight ahead and with the
  right, and writes it down as eleven key poses. All versions of a kind have the same eleven moments, so everybody's own is a mixture of two. `tools/blows-list.mjs` says which moment is what.
  Elbows are not in any recording that may be used: hips, back and feet are those of a hook or a stance, and the arm is led by its elbow along key poses (`ARMS` in `blows.mjs`).
  Left out, because nobody in this world does it: somersaults and spinning jumps (recordings 87, 88, 90).
- Crowds far off have six walks and six runs, five ways of standing and three of anything else (`FAR_WAYS` and `table` in `moves.js`).

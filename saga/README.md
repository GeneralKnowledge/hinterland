# From Fire to War

One film in one world, played live: a bare sea, a volcano, millions of years of rain, two towns, a battle, and the field afterwards. A showcase, beside
Hinterland; nothing in the game uses this folder, and it changes nothing for the game.

| file | what it does |
| --- | --- |
| `js/site.js`, `island.js`, `birth.js` | an island comes out of the sea and is worn down by water (`weir/`), a little at a time; every height it ever had is kept as pictures |
| `js/ages.js` | the camera and the light over the island: its shots, and the time in millions of years |
| `js/town.js` | the two towns of `megacity/`, standing in the valley that the island made |
| `js/spread.js`, `worlds/spread.js` | the lights of the other towns; which ones, and when, was worked out by the empires' experiment |
| `js/war.js` | the two lines (`base/battlefield.js`), the man the film goes with, and what lies there afterwards. The battle that is over was fought out beforehand, by the same sums |
| `js/film.js` | the shots, one after another, and what is said |
| `js/main.js` | sets it up, plays it, has the buttons |
| `sound/saga_sound.py` | its sound: how to make it stands in the file. Then `node saga/tools/sound.mjs out.wav` |
| `tools/record.mjs` | stills (`look=3 only=rank,face`) and the video file |

Everything in the battle follows from what went before, so a change to `base/battle.js` changes this film. Look at the stills again after one: that he is
in the picture, and that the lines meet about half a second into `crash`, where the sound has it.

Tests: `node --test saga/tests/*.test.mjs`.

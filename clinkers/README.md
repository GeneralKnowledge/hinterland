# Clinkers (working title)

An experiment beside Hinterland, not part of it: two mountains with a small people living in each. The page only watches. Nothing in the normal game
uses this folder.

They are a fungus that walks. All of them are one creature: it grows in a dark bed, comes up as a button, and what it does from day to day makes it
broad or long, bigger, cleverer or wilder. They dig holes too small for a human, grow mushrooms, smelt and forge, make claws and armour to the measure
of whoever is to wear them, get odd ideas, take what is not theirs, and go to war with the other mountain. Whoever is put into the bed when dead
gives what they knew, and their grudges, to the next that grows there.

## Who keeps what

- `js/rock.js` the rock in cells of 0.4 m: what is open, ore, water, ways through it. In metres: `floor`, `roof`, `fits`, `way`, `open`.
- `js/warren.js` one mountain and everybody in it: work, hunger, liking and grudges, shape, armour, digging, the bed. No picture.
- `js/peaks.js` both mountains, and what goes on between them: trade, theft, demands, raids, peace. `save()` gives everything back.
- `js/tell.js` says in words what happened, and what led to it (every event has `why`, the ids of others).
- `js/names.js` names.
- `js/shapes.js`, `js/folk.js` their bodies, from broad (0) to long (1), and how they move; `js/look.js` the materials; `js/merge.js` geometry.
- `js/skin.js`, `js/inside.js` the dug-out rock, the light of the fires, and what stands in the halls.
- `js/main.js` the page: which place or whom one looks at, and what is written.
- `world.json` the two mountains as the page begins: world 4 after 85 days, shortly before a theft and a war. Made by `node clinkers/tools/grow.mjs 4 85`;
  make it again after a change to how they live, and see that the war is still there (a test does).

## Trying things

- `node --test clinkers/tests/*.test.mjs` the society by itself, a few seconds.
- `node clinkers/tools/alone.mjs` lets worlds run with nobody watching.
- `node clinkers/tools/designs.mjs out` pictures of the bodies and the armour.

## Not there yet

The outside of the mountain with its stumps, and a place in Hinterland's land.

## The crusade

`js/crusade.js`: one warren's own story, no second mountain needed. Somebody has a vision about the people above (`word`), enough of them believe it
and dig a cathedral (`dig`), they arm (`arm`), march to the crack (`march`), and nobody goes out. Somebody is blamed, everybody is on one side or the
other, and they fight in the cathedral (`war`) until too many are dead, a leader is, or it has gone on too long (`over`, for 45 days). State: `s.faith`.

## Powder

While they arm and fight they make powder at the charcoal pit (`mix`) and throw it, at one another or for the noise (`hurl`, `#blast`). What goes off is
left in `warren.bangs` for whoever draws the game. `blast.js` says what is left of it elsewhere: `carried()` along the ways, `outside()` so many metres from
a hole (for Hinterland's land; nothing is left at 90 m), `through` from the next mountain. In the middle of a fight nobody hears a visitor for `DIN`
seconds, if the fight is deep and out of sight; then they are told, and it is quiet.

## Going in

What they notice is only `stranger.noise` (1 is walking), set in one place, `TREAD` in main.js; see `notice()` in warren.js.

Nobody is to be seen, ever; that is the whole point (Reuben, 28 December 2026). `warren.stranger` is set before anybody is in: fires are covered,
treasures carried off, everybody runs (`bolt`) to a hiding hole (`loft`) that no person can reach or look into, and keeps quiet (`lurk`) or goes
along unseen (`shadow`) through burrows one cell wide. Nothing else may be dug near those (`#secret`). `camp()` is what somebody leaves there:
while they are away it is looked at (`pry`), moved, swapped or carried off by somebody with a name. `board()` shuts a way; they go through (`gnaw`).
`peek()` is the glimpse, once in ten hours or so in there (For testing in the menu brings one on), gone in a third of a second. `tests/visit.test.mjs` walks through every hall and counts who is in view.
`js/visit.js` is the walking, `js/hole.js` the rock as base/under.js wants it.

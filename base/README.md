# The base

What every game here shares: drawing, ground, sky, weather, walking, touch and keyboard, menus,
saving and sound. A game folder holds only what is its own. UNKNOWN, the cave game, is made in Godot, has a repository of its own and does not use this.

## Start a game

`node base/tools/new-game.mjs my-game "My game"` copies `starter/`: ground, one thing standing on it, a walk, a title, a menu,
saving and a speed test, in about 60 lines. Serve the repository's root folder and open `/my-game/`. For rooms and
doorways instead of open ground, start from how `building/js/main.js` uses `indoors.js`.

## How a fix reaches every game

There is one `base/`, on the branch `main`, and no game has a copy of its own in the repository. Only what is published is a copy.

1. Before working, take in what others fixed: `git fetch origin main && git merge origin/main`.
2. A fault in something shared is mended in `base/`, in a commit of its own, never worked around inside one game.
3. Only Hinterland has to go on working. The old prototypes stay as they were last published; nothing is kept for their sake, and they are not checked.
   `node base/tools/check.mjs` plays Hinterland; name another game to play that one.
4. Bring it to `main`. Then `node base/tools/release.mjs` says which published games are behind, and
   `node base/tools/release.mjs /tmp/out hinterland` checks it in full and lays it out to be published.

The pause menu says which template a published game has, as in "Template 1a2b3c4, 2026-12-26".

A game has a `game.json` (`tools/games.mjs` says what is in it) and puts these on `window.game`: `st` (where the player is), `shell`,
`stage`, `update(dt)`, `draw()`, `bench` with its `scenes`, and `ready()` if its places take time to appear. The checks use them.
A fault that got past the checks earns a new check in `check.mjs`, so that it cannot come back.

## What is in it

| File | What it gives a game |
| --- | --- |
| `frame.js` | The frame loop, and sharpness that drops to hold the frame rate. Both stages are built on it |
| `stage.js` | Open ground: the renderer, light and shadow |
| `indoors.js` | Rooms and what is seen through their doorways |
| `draft.js`, `bake.js`, `interior.js` | Drawing up a room, its light, and its painted surfaces |
| `hear.js` | Sound that comes through doorways |
| `helper.js` | Heavy sums beside the game, also where a page refuses helpers |
| `traveller.js`, `follow.js`, `gait.js` | A figure seen from behind, the camera that follows, and how fast each view walks and runs |
| `figure.js` | Somebody else who is playing, as a figure like the traveller's own; `hinterland/js/friends.js` shows how |
| `toys.js` | Small bright things built from simple shapes and painted by corner: a car, a bird, a coin, a tree |
| `flat.js` | The 2D stage: a camera, sky, far ridges, glow and tint on a plain canvas |
| `forms.js` | Bodies melted together from simple shapes |
| `ground.js` | Endless ground from one function, `sample(x, z)`. When the land itself changes, call `stage.clip.stale()`: it is made again in the background. `stage.settle()` does it at once and stops the picture for a moment |
| `fly.js` | Flying over the land to see how it lies: `Flight` moves the traveller, `Signs` puts names over places. Call `stage.rise(height)` every frame, `stage.rise(0, true)` after landing. Not switched on unless a game makes one |
| `chart.js` | A map to drag, zoom and tap, painted from the same rule as the ground, however far it goes. Open it with `shell.aside(chart)` |
| `sky.js` | Sky light, sun, moon, stars. `eclipses(seed)` in `moon.js` says when the sun or the moon goes dark, by a round of 23 moons; a game that wants it sets `stage.eclipse` and `sky.red` from its `at(time)` |
| `glsl.js`, `surfaces.js` | Every shader, and the sand, stone, cliff and gravel textures painted at the start |
| `roomlight.js` | Light in rooms made of blocks, worked out once as the room opens: soft shadows, dark corners, colour off the walls |
| `blocks.js` | `Mason` builds things from six-sided blocks; the walker bumps into them. `geometry(true)` is only what is thinner than 16 cm, which `Homes` leaves out from far off |
| `storms.js` | Blown sand, plumes, twisters, lightning (`strike` a place on the ground, or a `bolt` from one point to another) |
| `stormring.js` | A circle of standing stones under a storm of its own: lightning on every tip, signs that light up, clouds turning round an open eye, wind and leaves going round, calm in the middle. `new StormRing(stage, at)`, on level ground; the game asks it for `calm`, `dark`, `roar` and `wind` |
| `dunes.js`, `weather.js` | The shape of open sand, and weather that comes and goes over it |
| `world.js` | A living world without a picture: factions, settlements, named people, food, trade, disputes, leaders, and what caused what. Runs in Node too |
| `worth.js` | Where people would settle, and why: what a spot is worth (water, dry and level ground, where ways meet, a neighbour with fish or game), `choose` for one place, `settle` for a whole stretch of land, `households` for how many it feeds. |
| `townplan.js`, `townfill.js`, `township.js` | How a place grows, from a hamlet to a city: its ways, then its houses in the order in which they were built. `township()` joins a village to the land and leads the country's roads through it |
| `homes.js`, `glsl-folk.js` | Its towns: houses, walls, banners, fires, smoke, carts and marks on the land, in the colours of whoever holds them. How stone, mud, timber, shingles and thatch look is all in `homeF`: relief, worn edges and the dark under the eaves are worked out in the shader from `aFace` (where on a face, and how large it is), so they cost no polygons |
| `people.js`, `crowd.js` | Its people as someone walking past sees them, up to 80 at once in one draw call. `people.led = { has(world, p), show(add) }` takes over those who are not at home because they go with somebody |
| `realms.js` | Living worlds side by side without end: opened as someone comes near, kept as they were when they leave, saved with the game |
| `lanes.js` | Ways between places that find the easy ground, and the level ground places stand on |
| `drinkers.js` | A herd in dry country that walks to water early and late, in single file, one on guard; leaps away from whoever comes near. Given `trees` it eats from them and lies under them, given a `kite` it can be driven into an old stone trap, and with `hunt` it can be killed. `hinterland/js/watering.js` is the example |
| `rovers.js` | Foxes and wild boar, between the wood and the farms at night: a fox mouses, scavenges and tries for the hens unless a dog sees it, with cubs before the earth in spring; wolves at a den (`land.dens`) with pups that are fed by whoever comes home, and that withdraw from people; boar root in a field in the dark and lie in a heap by day, and a sow with young warns, then charges. Everything they go to is a function the game hands in, and with `hunt` they can be killed. `hinterland/js/rovers.js` is the example |
| `ibex.js` | Wild goats of the mountains: a herd that grazes a meadow early and late and lies on ledges between, whistles at whoever comes from below and goes up the rock by leaps, is slower to notice somebody above it; old males spar, kids play. `land.herds(x, z, r)` says where the ledges and meadows are; with `hunt` they can be killed, and roll down what is steep. `hinterland/js/ibex.js` is the example |
| `marmots.js` | Marmots: a family round its burrows on a mountain meadow, one upright on watch while the others eat; it whistles, all go under, and after a while one looks out first. Asleep from autumn to spring. `land.holes(x, z, r)` says where the burrows are; with `hunt` they can be killed. `hinterland/js/marmots.js` is the example |
| `nests.js` | A pair of blackbirds at the nest: she sits on the eggs, then both look for worms and bring them to chicks that gape as soon as one lands; whoever comes near is scolded. `land.nests(x, z, r)` gives the nests, `cup(b)` builds one with a Mason. |
| `waders.js` | Herons: one bird by itself in the shallows, quite still, that wades, leans, stabs and swallows, goes up with a croak and sleeps in a tree. `land.shore(x, z)` says where one can stand. In the air it is a bird of `birds.js` (look `heron`, `afoot`), on foot a body. `hinterland/js/herons.js` is the example; the look `vulture` is used by `hinterland/js/vultures.js` |
| `fowl.js` | Ducks and swans on still water, given only `land.pools(x, z, r)`: ducks dabble, upend, sleep, fly up and come down again further off, ducklings follow in a row in summer; a pair of swans with grey young threatens whoever comes close, and small cygnets ride on her back. `hinterland/js/waterfowl.js` is the example |
| `foliage.js` | The year as growing things show it: leaves that turn and fall, pale reeds, fresh green, and how high still water stands. `foliage(u, uYear.value)` once a day; left alone it is always summer |
| `climate.js` | The weather of a whole land from the day and the seed alone, for everybody who asks: `wet`, `dry`, `drought`, `crop` (what the fields give), `heaven` (how the sky looks), `quarter` (a season taken together). `Skies.course` in `air.js` takes `heaven`; `world.js`, `trade.js` and `lives/faith.js` ask it too |
| `snow.js` | When it snows, how far down and how long it lies, from the date and the seed alone: `snows(date, seed)`, `lying(s, x, z, y)`; `fallen(date, seed, x, z, y)` gives how deep and how hard it snows at one place now; `uSnow` puts it on ground, plants and roofs. Left alone there is none |
| `overwater.js` | Midges in columns over water, and dragonflies that hang and dart |
| `where.js` | Several games on one map: where each begins, what ground is its own, and whose ground runs into it |
| `handmade.js`, `stuff.js` | Built things out of true, as people made them: `crooked` leans and sags a whole building (what one bumps into follows), `rough` puts each timber a little off, `boards` and `prop` mend, five kinds of `fence`, plank doors, shutters, ricks and small keepsakes. All from a seed, by `years` (how old) and `means` (how well off). `Mason.bend` is what it works with, and `Mason.loft` makes round things without edges, like a haystack; `Mason.round` (or `drum`) turned and coopered things such as barrels and pots, smooth all round with fewer triangles than blocks; `course` on STRAW says which: 0 coiled baskets, 0.2 a sheaf, 0.5 sacking, 1 loose hay; `course` 0 to 1 on wood, mud and thatch is how new a piece is. Use these for anything people built instead of straight blocks |
| `bounds.js` | A boundary along any line, not all made by one hand: dry stone, hedge, stumps, rails, hurdles, and living trees with rails nailed from trunk to trunk (`runs` says which stretch is what, `bound` draws it, `trunks` says where trees belong). `Gates` swing open for whoever comes and fall shut behind them. `bald` for dry lands: no moss |
| `soil.js` | Where a wall, a lane or a yard meets the ground: `fray` (the edge of open earth), `foot` and `square` (dust, moss or sand along the foot of what stands there), all drawn as one thin see-through layer by `soilMesh`. Inside a house open to the eye (`indoors()` in glsl.js) `homeF` adds filled joints, soot, swept clay, nailed boards and darker corners by itself, for whatever is made of the materials in `stuff.js` |
| `barns.js` | A barn one walks into, an open shed (between two living trees if there are any), old tools on their pegs, hay rack, bee skeps, dung heap, hen house, harrow, barrow, ladder. Out of true and mended like everything in `handmade.js` |
| `ruins.js`, `things.js`, `crops.js` | Nine kinds of ruin; small things lying about, the same ones in the same place each time (a larger game keeps places clear of them with `swept`); corn that grows and is cut, in one piece or in strips (`strips.js`) |
| `garden.js` | Carrots, onions, cabbages, turnips, beans, pumpkins, flax and tea in small beds: how long each takes, what it gives and is worth (`CROPS`), and every plant drawn as far along as its bed is |
| `goods.js`, `cabins.js` | Everyday things of no value, single and as litter (`KINDS`, for `things.js`), the stones round a fire (`firestones`); a fisherman's hut, a rowing boat, a hunter's cabin |
| `housework.js` | Washing and dairy work: a wash place, a line with linen on it, a dairy with vat, press and shelves, a churn, where people stand at each (`AT`), and what they do there: `rub`, `beat`, `wring`, `hang`, `ladle`, `press`, `salt`, `churn`, `spin` |
| `season.js`, `strips.js`, `fieldwork.js` | What time of year it is (`season(day)`: one answer for leaves, fields, work and animals) and how corn stands then (`corn(day, course)`); a field's strips and which of three courses each is on, straight or, with `bow`, bent and narrowing with blunt corners (ask `within`, `place`, `depth` and `outline`, never its width and length); what there is to do in a field today, sheaves and how much hay is left |
| `furniture.js` | Stools, benches, settles, three sorts of table, shelves, chests, beds, mugs, jugs, spoons, dice, candles, a hearth, a forge, anvil, tools, stalls, hay. Each takes a number: another number, another carpenter. Put them down with `put` from `goods.js` |
| `hall.js` | A tavern, a smithy and a stable one walks into from the street: the shell always there, the furniture only near by, and plans of where people sit and work (`PLACES`). `lightHall` lights the nearest one by its fires; without it nothing changes |
| `backroom.js` | A pub with three seats (`snug`), the great cask that hides a way (`tun`), and the hallway, stairs and vault behind it (`vault`), furnished for one of five `SORTS` and never twice alike. For `rooms.js` |
| `homely.js`, `household.js` | What makes a home: beds, cloths, herbs, fruit of the season, toys, tools of a trade. `arrange(room, who)` puts it where it belongs, from trade, means, heads, faith and years; `furnish` builds it. |
| `habits.js` | What somebody is like, seen in their home: 30 habits (dice, a cat, a stolen sign, a half-built boat). `habitsOf(who, q)`; `household.js` puts them in. |
| `chambers.js` | Houses of more than one room: `divide(room, who)` cuts a floor into rooms, each with a `use` (`USES` in `household.js`) and doors, by means and size; `given(l, who)` does so for rooms already built (cabins); `home(room, who)` furnishes them all. Pass it a plain room and it stays one. |
| `within.js` | Closed houses one can go into: the door opens, the wall has a hole there and the rooms behind it are built, one house at a time and each room only once it can be seen into; inner doors open and shut (`pass(x, z)` for people). The others cost nothing. Off unless a game makes a `Within`. |
| `workshops.js`, `tavern.js` | No drawing in them. What brewhouse, tavern, smithy and stable have in store, use, run out of and send for; and a tavern's evenings: regulars, beer, dice for coin, debts, gossip, quarrels with a reason. Off until a game's net says `works: true` |
| `inns.js` | No drawing. Inns beside the road, one for each of `set.crossings`: what each has in store, earns from whoever comes by, pays and runs out of; when one opens where trade crosses (more than .6 passers-by a day) and when it shuts (a month without money). `trade.inns.list`, `.near(x, z, far)`; `inn.free(kind)`, `inn.bed(kind, purse)`. |
| `innplan.js` | No drawing. How the houses of an inn stand round their yard, grown and never laid out: `lay({ k, gate, roads, rise, wet, free, sand, not })` puts the taproom by the road, then the stable, the beds and the barn (`BARNS`: left, right, behind, over the road or none) where the ground and the others leave room, then well, fire, carts, fences. `route(houses, a, b)`: the way round them on foot |
| `innyard.js` | The inn's houses on such a plan: `houses(at)` (taproom, stable, beds, barn, each perhaps the other way round), `yard(b, { plan, ... })` for what stands between, `spotsOf(plan)` for people and carts. Without a barn the brewing is done under a roof in the yard, and whoever is poor sleeps in the stable. What hangs in the kitchen follows `gives` |
| `annex.js` | What sticks out of a house. Of an inn, decided by `annexes(k, floors)` in `innplan.js`: a storeroom, a back room full of windows and plants, an outside stair, sheds, a roof deep enough for a wagon; `covers(h)` gives all a house stands on. Of the stable, smithy and tavern of a city, decided by `addition(kind, add, k)`, where `townplan.js` found free ground beside or behind it (`place.add`; `house(place)` is where the house itself stands) |
| `stores.js` | What things are kept in. `cask(b, k, { holds })`: water, beer, wine, spirit, oil, fish, apples or meal, each of its own size and wear; `stillage` for a row of them with taps; `jar`; `woven(b, k, { form, holds })`: nine sorts of basket and crate with fruit, eggs, fish or nothing in them; `stock` fills a space with such things; `wagon`. `plain: true` where there are hundreds |
| `snowed.js` | No drawing. The nights when an inn is snowed in (`inn.snowed`): who within `REACH` comes in, what they tell (only what `trade.lives` says happened to them), cards, quarrels, who is put out, and who sleeps where. `w.storm` while it lasts, `w.snowed` afterwards |
| `under.js`, `cavern.js` | A space underground told as passages and halls over and under each other: where there is floor and roof, who fits, which way leads where. And how it looks: rock, dripstone, a stream, daylight as far as it comes in. `rooms.space(at, under, build)` lets people in by any number of doors; the walker stoops and crawls, the camera stays inside. `hinterland/js/caves/` is the example |
| `alehouse.js` | Brewing before somebody's own door: tun and pot, then a cloth over it, then casks, benches and a pole with a bush. `aleplace(house, k)` says where everything is and where people stand, `brewday(b, house, k, stage)` draws it; no two brewings are set up alike |
| `thatching.js` | Mending a thatched roof: what the thatcher does (`thatch`, `pin`), ladders, bundles of straw, what was pulled off. New straw itself: `roofOf(house).lay()` in `homes.js`, which knows how far the roof has sagged |
| `oldways.js` | A windmill and its sails, a watermill and its wheel (`WHEEL` says where the water goes), a charcoal burner's camp, oven, dovecote, haystack, scarecrow, stocks, signpost; trade signs (`sign(b, what)`), fountain, latrine, dyers' cloth, notice board, handcart |
| `rooms.js` | Caves and halls reached through a door in open ground. They are built when someone comes near. A room may also draw itself: give `group`, `solids`, `lamps` (they may move: `now.lit`) and `floor(x, z)`, and no far door |
| `flesh.js`, `glsl-flesh.js`, `creatures.js` | Heads, arms and legs of human proportions put together in any number, the skin they are drawn with, and what is made of them: `Climber` goes over any surface on many limbs, each set down once where the body will be, `Hands` run loose, scatter and gather again. Give them a surface, `{ at, wide, find }` |
| `moves.js`, `moves-data.js` | 84 free movements for people: see `moves.md`. Off until a game sets `stage.moves`. `fours.js`: somebody running on hands and feet, which nobody has recorded |
| `stride.js` | How a leg goes through a step, from heel to heel, walking and running: the traveller's own legs, and put under the recorded walks |
| `pictures.js` | Whoever is far off as a picture, two triangles each: the game takes them of its own people when they are first wanted, 16 sides, up to 10 moments of a movement and 4 heights, and keeps what is cloth, skin, hair or iron apart, so that everybody keeps their own colours and the light of the moment. `Throng` in `crowd.js` uses them as soon as a picture is as sharp as a body would be, and for 0.3 s draws both. Tens of thousands can be drawn: 0.01 ms each on a cloud processor |
| `coarser.js` | `coarser(shape, size)`: the same shape with a quarter of the triangles or less, for when it is far away. Animals (bodies.js) make theirs by themselves |
| `clothes.js` | What everybody wears, from their work, means, household, sex, age and the weather, and from their own number: no two alike, and the same person always the same. Off until a game sets `stage.clothes`, a function that says what else it knows of somebody. The pieces are in `crowd.js` (bones 50 to 59), the cloth, patches and seams in `glsl-folk.js` |
| `looks.js`, `fashion.js`, `finery.js` | From the neck up, and what is put on to be looked at: hair that goes grey or goes, beards, glasses; tastes of a court that spread by hope, fondness and fear, or are refused, and orders about them; crowns, sabres, badges, chains, sashes, ruffs, mantles, plumes, braid. `clothes.js` asks `looks.js` for everybody; fashions are off until a world has a `style`. |
| `anatomy.js` | Heads, hair, beards and hands with fingers. In a crowd only the ten nearest have the fine ones (`FEW`, `NEAR` in `crowd.js`); beyond `OFF`, and in every shadow, a shape with fewer corners |
| `stature.js` | How tall somebody stands, from their parents (`grows`), how hungry they grew up (`thin`) and their age; how far they bend under a low door |
| `acts.js`, `acting.js` | Whole-body movements from a few key poses, also for two at once: shoved, pushed over, falling, curled up, trodden on, getting up, riding, spear drill, banging on a door, searching; and for a crowd that something happens to: `stepsback`, `bumped` (while walking on), `gawks`, `kicks`, `stamps`, `bars` (stands in between) and the scene `pulloff`. `acts.js` has the keys, each saying only what matters at that moment; `acting.js` works out everything in between, who is where on the ground (`Actor`), and hands that are really on the other one (`Scene`). `Actor.bump` when a boot lands on somebody, `highstep` for whoever steps over them. A new movement is one entry in `acts.js`; then look at it with `tools/acts.mjs only=name` |
| `medleys.js`, `medley.js` | Many who do the same, and no two alike: the wounded on their back, face down, curled up or sitting, a cheering or a jeering crowd. `medleys.js` is a store of poses for each part of the body; `medley.js` gives everybody their own order, side and pace through it, turning to something else half-way, from their number, where they are hurt and how much life is left. Ask for it with `mixes: { kind, sore, weak, limp, round, moves, asks }` or `act: 'cheers'`; `some()` in `acting.js` makes rows of it for a `Throng`. `cut: 1` ends the right arm at the elbow, `-1` the left. Look: `tools/acts.mjs only=back,belly-on,back-gone,cheers pic=1000x560 look=2` |
| `haul.js`, `heaves.js` | Taking somebody away who cannot walk. `haul.js`: a limp body that hangs from the hands that hold it (`Limp`), by whatever they still have (`ways(lost)`): the shoulders, one arm or both, one leg or both, or between two people. Whoever lies face down is turned on their back first; `choose(l, to, id, two)` takes them by the end that points the way and `limp.steer(yaw)` keeps whoever pulls near the line of the body, so that nothing is wrung or folded over. `heaves.js`: how the living do it, `drags: { by, side, both }`, `lifts: { end }`, and `bears: { what }` for an arm, a leg, a head or a weapon in somebody's hands (`heldAt` says where that is). Everybody holds and walks differently. How to drive it: `haul()` in `hinterland/tests/haul.test.mjs`. Look: `tools/acts.mjs only=haul-arm,haul-lift,haul-one,haul-two` |
| `takes.js`, `vary.js` | The same movement in as many versions as there are people. `takes.js`: walking, running, hopping, standing about, talking, quarrelling, laughing, weeping and shivering, out of some 220 recordings reduced to key poses: everybody has a mix of their own from their number, and dials (old, drunk, sad, proud, scared, tired, limp, belly, clumsy ...) change it: `manner: { drunk: 0.6 }` on a person. `act: 'talks'`, `'argues'`, `'laughs'`, `'weeps'`, `'shivers'`, `'stands'`. `vary.js`: every stroke of a tool or a weapon a little different from the last, landing when it always did. More: `moves.md`. Look: `tools/acts.mjs only=walk-all,walk-drunk,talks` |
| `frail.js` | What an injury leaves behind, for as long as it lasts: `frail: { legL: 0.15 }` is a twisted ankle, 0.9 a broken leg; arms, belly, back and head the same; `lost: [{ what: 'arm', side: -1 }]`. All movements read it: a limp, an arm that lifts a shield less high, a hand that holds the belly shut, hopping. `lifts`, `quick` and `goes` tell the rules how much somebody can still do. Look: `tools/acts.mjs only=frail-legL,frail-armR,frail-belly,lost-leg` |
| `held.js`, `uses.js`, `grips.js`, `atwork.js` | Things that are really in people's hands. `held.js`: what there is and where its handles are; `uses.js`: what is done with it, as a few key poses of its working end (sweeping, hoeing, whittling, a sack on the shoulder); `grips.js` works out hands, arms and back; `atwork.js` does it for a crowd, `doer.js` for somebody close by. A new tool is an entry in each of the first two; then look at it with `tools/hands.mjs only=name`. Weapons say in `arms.js` where the second hand goes. Needs `stage.moves` |
| `seat.js` | Sitting on things, not in them. The player's figure takes `one.seat`; `SEATS`: how high each thing is to sit on and where its edge is; `seat: 'bench'` on one of a crowd or a `Doer` puts them on a bench right where they are, `seatOn('bench', { x, y, z, yaw }, along)` on one that stands somewhere. Hips rest on it, legs go over the edge, feet stand if they reach and hang if not. With nothing to sit on, use `act: 'sit-ground-idle'` |
| `ledger.js` | What a world never forgets: deeds, felled trees, buildings and whose they are |
| `trade.js` | Farms, towns and cities that feed each other, robbers, guards, bounties, rulers, wars. No drawing in it. `book(id)`: the numbers of a town, for a `World` that shows the same place (`share` in `world.js`, `book` in `realms.js`) |
| `court.js` | The court of a city in `trade.js`: great houses, six posts with one person each, how much each is really obeyed, theft, favours, accusations, and who comes next: backers with a price, regents for a child, coups; and what a ruler may do to their own people before somebody dares. No drawing in it |
| `dear.js`, `softly.js` | Beside `court.js`, the power of those who command nobody. How dear somebody is to the city (`court.dear`: `of`, `moved`, `fed`), and what follows when they die. Bread given away, who visits whom, a wish that goes from one to another until whoever rules hears it from every side, bread from the city's own store, and crowds when it stops (`court.soft`). No drawing in them |
| `lived.js` | What a life leaves in somebody, from plain events and nothing else: what they cannot stop thinking about, what frightens or draws them, when that is stirred, when it is too much, and what several who share it come to do. No list of fears or peoples. Try it: `node hinterland/tools/origins.mjs`. Not used by a world yet |
| `memory.js` | What happened to whom, for everybody who is somebody: `trade.lives`. Whatever befalls people is told to it once, `happened({ who, to, thing, did, danger, … })`, and both sides remember it; ask it `life`, `marks`, `wants`, `feels(id, about)`, `low`, and `night` for whether somebody sleeps or breaks. What somebody has learned to do is there too (`learns`, `knows`), and goes with them from place to place |
| `dwelt.js` | What a house remembers: who lived there, what happened to them, why they left. A plain book for each street or place, kept by whoever keeps the houses. `past(book, i, day)` says how little anybody wants to live there; `tells()` what those who do say about it; `lived(who, past)` puts it into the rooms (`household.js`) |
| `daily.js` | Somebody's day as a list of what they do and where: `Day` writes one, `stage(list, part, secs)` says which of it they are at, how far on the way, and since when |
| `easiest.js` | The easiest way from one place to others: `easiest(from, ends, { to, size, limit })`, one search for roads, village roads, passages in a cave, city streets, farm lanes and open ground; and `Heap`, where the cheapest comes out first |
| `net.js` | Ways people go as one net, also above and below each other: `new Net(ways, { open, bars, reach })`, where a point of a way may have a height. A street does not meet the bridge over it, but at a stair. `way(a, b, side)`, `near`, `stroll` |
| `camps.js`, `gaits.js` | Camps, clothes and ways of walking for peoples with a way of their own (behind stakes, in reed houses on stilts, by an old battlefield, among standing stones, round one fire). `style()` works out which from what they hold to, why they left and the land; `null` is the plain camp. `parts()` puts pieces of them together for a people that is like none of these, out of what `lived.js` found. Off until a camp is given a `style` |
| `camp.js`, `campday.js`, `camptools.js` | A camp of such people at work: where things stand, a whole day for everybody in it as a function of the day alone (hunt, kill carried home, skinning, hides, wood, water, watch, children), and what they have in their hands for it. Needs no picture |
| `bands.js`, `troubles.js`, `moon.js` | People of those towns who go to live in the wild, and what they make of it: whose skins they wear, whether they howl, when they gather, how they take a stranger. `troubles.js` is what befalls them that needs somebody else. Off until a game's net has `glades`. `moon.js`: where sun and moon stand on any day |
| `jobs.js` | What people of those towns do about their own troubles: they go after stolen goods, for bread, for medicine, or to ask for guards, with nobody's help. Off until a game's net says `jobs: true` |
| `needs.js`, `folk.js` | What every place is short of, with prices that follow it, and who asks a stranger for it; a few people in each, what they have at home, what they hide, who knows of it, and what they do when nobody is looking, by need, chance, risk and whose it is. A new good is one line in `GOODS`; `from(name, f)` adds what a game knows that a place makes. Off until a game's net says `needs: true` |
| `cases.js` | What was done to somebody in a city, who knows who did it, whom they believe it was, and what its judge makes of it (`trade.cases[city]`): `done({ by, to, what, worth, saw })`, then `night` and `sits`. The rules are `law.js`. The wrong one may be blamed |
| `unheard.js` | How far a step is heard (speed, ground, noise, walls, sleep), how plainly somebody is seen (where the other looks, darkness, how low they are), and how both add up until somebody knows: `steps`, `ears`, `sight`, `Wary` |
| `gatefolk.js` | Those who live before the gates of a city, one household at a time (`trade.gates[city]`): why they came, what they live off, who cheats and who helps, and what each does when the huts are torn down. Off unless the net has `gatefolk: true`. |
| `purses.js` | Coin that goes round (`trade.purses`): each place of `trade.js` has a purse, carts take their pay home, robbers get that too. `take(node, n)` and `put(node, n)` for a game that knows its people; `pay(from, to, n)`. No coin is made after the start. |
| `residents.js` | Real people in place of the few that `folk.js` makes up: `trade.residents.add(name, { at, of, pay, feed, goes, … })` for a game that knows who lives where. What they have is what their house has. Does nothing until something is added. `leaves` and `comes`: whoever leaves a place for good can arrive in another, with coin and memories. |
| `standing.js` | What great powers make of the player, and of the player's friends |
| `doer.js`, `homestead.js`, `splash.js` | Somebody watched from close by, with a face and things in the hand (`DOES`: what they can do); a cabin in stages, landing stage, garden, brewing, baskets, tools; rings and drops on water |
| `winding.js` | Roads that wind over the easiest ground (`wind`), somebody's bent walk from one place to another (`stroll`), and straying on a long march (`stray`) |
| `spans.js` | Small bridges of trunks, planks or slabs, and boards through wet ground, each different |
| `works.js` | Things built by hand, in stages: fire, cabin, a building of any outline, a place to brew, a shrine, farm, house, bridge; and camps, wrecks and stumps |
| `salvage.js`, `leftovers.js` | What becomes of things of wood or iron left lying, by how many live near and how busy the road is, as a rule without state: a good part of them stays for good and grows over (`staying`), the rest is fetched after so many days (`things.js` uses it when a game sets `passing`; off otherwise). Only kinds in `SORT` are ever touched, so nothing made for its own sake disappears. How such a thing looks picked over, overgrown, half in the sand, or with a birch up through it; a rubbish heap |
| `patches.js` | Repairs with the wrong thing: `patch(b, x, y, z, W, H, seed)` shuts a gap in a fence, `plate(...)` a hole in a wall, with a cart side, an old door, a drying rack, crates, a table top or a wheel (`ODD`). `fence()` in `handmade.js` does it by itself where a fence is old and its people poor (`odd`: how often), and so do houses |
| `tenure.js`, `belongings.js` | What stands round a house and why. `tenure(facts)` gives the households that had it one after the other and what they left, each thing with its `past` (`{ year, by, did, job, why }`): made for one job, used by somebody later for another, mended, or lying idle; `tell()` says it in words. New stuff goes in `STUFF` (what it is, how well it does which job), new needs in `JOBS`. `settle()` finds each its spot, `set()` draws them |
| `wells.js` | Wells, dug by hand and never a perfect circle. `dug(k, who)` decides from age, means, wood and who drinks there whether it has boards, stones or brick and a rope, beam, sweep or windlass; `drawWell(b, o, g)` draws it; `at` and `others` are where one stands. For a village: `strike(h, land)` finds where the water is (`h.well`), `wellOf(h)`, `villageWell(b, h, y)` |
| `fold.js` | A pen for animals that is never a circle: `grow(k, { free, y, to })` lets the ground and the neighbours decide its corners, and a second generation build on in its own manner; `build()` draws it, `room` is where a beast can stand |
| `plan.js` | The sums of a building's outline, however many corners it has: whether it can be built, what is inside, and the roof that fits it, sloping on all sides or with gables. No drawing in it |
| `shaped.js` | One building from a plan: `{ pts, trees, door, floor, roof, ends, hearth }`. Walls with a foot that reaches the ground, posts or living trees at the corners, straw or turf, hearth and chimney. The plan is all that is kept; the look is worked out from it. Optional: `inner`, walls that make several rooms (`inner(plan, k)` finds them, never across a door, window or hearth), and `fine`, a carved porch and painted shutters. `rooms(plan, h)` is for whoever furnishes them |
| `crag.js` | A stone hut for high up, with turf on its roof and what somebody who lives off wild goats leaves about, and `cairn`, a pile of stones that marks a way |
| `outhouse.js` | What stands behind a house in the wild: a hut that may lean, three sides of wattle, a rail over a ditch, or only a spot behind a bush, and the mounds where it stood before. `spots` finds places, `inUse` says which one it is after so many years |
| `ruin.js` | How a building nobody mends goes to ruin: one number from sound to fallen in, which piece is gone when, and what it costs to mend. `Works` draws cabins by it (`o.worn`, `o.burnt`) |
| `mended.js` | What a building keeps of every time it was mended (`o.past`): other stuff in the roof and walls, black logs left in, things nailed on, props, leftovers. `begin()` before the first wood goes in, `finish()` when it is sound; one that had fallen in is raised round what still stands, never as it was. `Past` is for whoever draws it. |
| `doors.js` | Doors that open and shut and are solid while shut, for whatever stands in `Homes` |
| `roofs.js` | Where rain and grass stay out: under every roof, whatever its outline; and no grass where a thing says `bare` (a camp, a fire). A roof too low to stand under says so with `Mason.cover` |
| `sketch.js` | The sheet on which a building is drawn with a thumb or a mouse. It knows no rules: the game says what is allowed (`judge`) and what it costs |
| `felling.js` | Cutting trees down; needs a `Grove` with `stands` |
| `rig.js`, `quadrupeds.js`, `menagerie.js`, `fourlegs.js`, `doings.js`, `paces.js` | The bodies of the four-legged ones under one skin that bends, how they go on feet that do not slide, what they do with themselves, how fast each kind is. Read [ANIMALS.md](ANIMALS.md). Look at any of them with `node base/tools/beasts.mjs` |
| `leaf.js` | A page of text over a paused game |
| `bodies.js` | How animals look and are put together: deer, wolves, cows, goats, sheep, donkeys, oxen, pigs, geese, dogs, cats, hens, chicks, mice, owls, bats, squirrels, bears, rabbits, frogs, lizards, dragonflies, flies, fish, crocodiles. A new kind is one entry in `KINDS`. Many at once, three draw calls for each kind |
| `farmyard.js`, `calls.js` | The animals people keep, near by: they graze, peck, are shut in at night, bark at strangers, follow on a rope or are carried; and their voices. A yard with a `pen` keeps them behind its fence, straight or, given a `line`, as crooked as a wall may run, with the shed in it to lie under at night and in rain. `asks` are functions that say which animal should come where, to be milked or fed. Off until a game makes a `Farmyard` |
| `herds.js` | Which house of a place in `world.js` keeps which animals, and what was taken, eaten, brought. A place with `keeps` has just those, and `world.keeper` says whose they are. Off until a game sets `herding.of` |
| `wild.js` | Animals of the woods, a few at a time near the walker: an owl on a bough that turns its head, blinks and glides off, or takes a mouse; bats after sunset, most near a fire; squirrels that keep the trunk between you and them; seldom a bear, which stands up to look, warns, and comes only for whoever stays too close or is near its cubs, mostly as a bluff that stops short; it lies up by day, and through the winter in a den if the land gives one (`asleep`; `sleeper(place)` says whether one is in there). For films: `put('owl' or 'bats' or 'squirrel' or 'bear', x, y, z, yaw)`, `send(owl, place)`, `pose(bear, { act, at, side, high })`. Off until a game makes a `Wild` |
| `company.js` | How kept animals deal with each other, with its sources: geese in a line behind a gander who faces strangers, cows that lick or push, pigs in a heap, goats that butt, sheep that bunch, a cock that calls his hens. It gives each a thing to do (`act`), and `farmyard.js` does it; only within 45 m |
| `flowers.js` | Nine flowers, plantain and grass in ear for `Cover` (plants.js): each kind has a shape of its own close by and four corners a head from there on, in the same places, and its own weeks. `beds(make, { kinds, want })` gives the covers, `bloom(year)` says what is in flower. |
| `atease.js` | What animals do while nothing is wrong: graze, look up, scratch, chew the cud, play, doze, each in an order, pace and length of its own, by numbers for each kind (`WAYS`). A new kind is one entry there. With `mum` a young one goes to her and drinks while she stands still. |
| `shore.js` | Places side by side at the edge of water where animals can drink, on a flat bank if there is one. |
| `beasts.js` | Deer in families: a leading hind, others and their calves; stags apart until autumn, when one keeps a family; new calves lie hidden in spring. Somebody always has its head up, and when one runs its nearest follow. Wolves keep level after dark, hunt deer as `pack.js` says and mostly fail. With `hunt` set, packs that dare (`brave`, a number or a function of the pack) come at the walker from all sides where no fire burns, the others watch a while and go, and deer can be killed for meat |
| `small.js` | Small life near the walker: rabbits that stay by their holes and drum a warning, frogs that jump in, lizards (the colour of sand where a place says `sand`) and dragonflies in the sun, flies, shoals of small fish that part round whoever wades in, a pike alone, and crocodiles in warm marshes, which take only whoever stands at the edge. For snares: `warrens()`, `caught()`, `snared()`. The game says where the places are (`places`). Off until a game makes a `Small` |
| `shoals.js` | Fish: shoals that keep together, part, bolt and gather again, each kind by its dials (`KINDS`), and lone hunters among them. Drawn by `glsl-fish.js`, after the water |
| `run.js` | Salmon going up a stream: they hold behind stones, sprint, and leap at a fall until they are over it (`WAYS`) |
| `butterflies.js` | Butterflies: patches of sun and who holds them, rivals that circle upwards, three ways of courting, pairs tail to tail, eggs on low leaves; when each kind flies (`KINDS`) |
| `swarm.js` | Bees by the hundred in one drawing, moved on the graphics card (`glsl-insects.js`): traffic before a nest, a swarm in the air or hanging |
| `beetools.js` | A straw hive to carry and a clay smoke pot, for `held.js` and `uses.js` |
| `bees.js` | Honey bees: on flowers near the walker, in and out of straw hives and hollow trunks, and after whoever breaks a nest open. Smoke, water, cold and forty metres help; a bee that stings is dead. Also how many jars a nest holds by the season. Off until a game makes a `Bees` |
| `people.js`, `world.custom` | A game can give villagers something of its own to do for part of a day: `world.custom = (p, day) => null or { at, look, act, carry, turns, seat, says }`, as `'there'` in `#spot` explains. Nothing unless a game sets it |
| `rounds.js` | What a villager does with a stretch of the day: a few steps on and the next plant, wood carried to a heap, sheaves to the store, and never home with empty hands. In use where people have uses (`stage.moves`). `track()` is a way through some places, for whoever goes along it |
| `games.js` | How children play: tag, hoops, hobby horses at a tilt, a ring, knucklebones, blind man, hide and seek. Everybody in a game goes by one clock: `GAMES.tag.play(o, seconds)` says where each of them is. Give it to people as `live` in a 'there' record (`people.js`) |
| `playthings.js` | What children have in their hands: hoop, hobby horse, a clapper against crows, a switch for geese and oxen. Entries for `held.js` and `uses.js` |
| `farmtools.js` | Tools and loads of the land for `held.js` and `uses.js`: sickle, flail, fan, fork, seedlip, yoke, sheaf, bundle of sticks, plough with its pole for two oxen, and what is done with them |
| `mealtools.js` | What people eat with and milk into, and how: bowl and spoon, a crust, a basket of dinner, pail and stool, the stick for the pot; `spread(b, k)` is a pot with bread and a jug on the ground |
| `athome.js` | People behind an open door: `new AtHome().update(now, dt, l)` puts each where the room of `household.js` has a place for what they are doing (`cook`, `table`, `hearth`, `sleep`) |
| `treads.js` | Paths nobody laid: they wear where feet go again and again, and grow over. Also ways and places that people who live there keep bare (`lay`). Off until a game asks it in its ground |
| `carts.js` | Who goes where when a cart is on the road: pulled by hand, or by a donkey with its driver beside it, untied and grazing by the camp at night. `people.donkeys = party => true` asks for one, and `Farmyard.update(…, team)` draws it; a donkey can also wear a pack saddle (`gear: 'pack'`) |
| `kin.js` | How animals keep together and how a fright spreads from one to the next, with the studies it follows: used by the two above |
| `pack.js` | How a pack hunts: round whoever they are after, ahead of whoever runs, one or two at a time in and out again. For anything with x, z and yaw. `people.js` uses it for folks whose `def` has `pack` |
| `breath.js` | How long anything can run: wind for a sprint, heat from a gallop, strength that wears out; figures and sources for deer, wolves and people |
| `trail.js` | Tracks: what a running animal leaves, how old and how tired, and which marks follow |
| `chase.js` | Wearing something out together: `relay` (who runs in front, who cuts the corner) and `course` (a whole chase known beforehand) |
| `drive.js` | Driving a herd into a net or over an edge: `Drive`, `crosses`, `edge` |
| `stock.js` | How many of a kind of game live in each square over the years, with wolves, winters and hunters |
| `talk.js` | What somebody says when you stop beside them, all of it true of that world |
| `fight.js` | Blows that turn to whoever they are meant for (where `people` has `marks`) and step up to them, being hurt, being knocked out and waking up later. Warding off with `guard(on)`, and, given `stops`, drawing a bow with `strike()` and letting go with `loose()`. `st.sword` is what is in the hand, by its number in `arms.js` |
| `arms.js`, `arrows.js` | Every weapon: what it does, its movements, its shape; and what flies from a bow |
| `stuck.js` | What has hit something and stays there, in people, shields, animals and the ground, with a firm limit for each, in two draw calls for each kind of thing. Made by `People` where there are bodies with poses |
| `shot.js` | Where an arrow goes into an animal with bones (`bodies.js`), what lies on its way, and what comes of it: dead on the spot, after seconds or minutes, or healed |
| `archery.js` | An archer who isn't the player: draws, aims ahead of whoever moves, holds fire when a friend is in the way, and looses through `people.onLoose` |
| `weave.js` | A crowd that finds its way through itself. Whoever moves people says where each is going; this draws them a little beside it while they pass somebody, a cart or whoever is playing, and lets them stray a little from side to side. Nothing of it is saved. `people.js` uses it by itself where a game gives `stage.others(people)`, and `stage.inWall(x, y, z)` for walls. `exact: true` on somebody leaves them just where they are said to be |
| `makeway.js` | What a street does when soldiers come: everybody leaves off, packs in along the sides or in whatever alley opens, or goes back the way they came, and catches up afterwards. Whoever is late is thrust aside, whoever falls is walked over. A game gives `stage.marches()`, the columns there are just now, and puts `march: true` on whoever is in one; `people.trodden` is told who has died. Only what is drawn changes |
| `stir.js` | What a crowd makes of a shove, a beating or somebody lying there: most walk on and are held up, some step back, gape, stand round it, join in, or drag them apart, by who they are; whoever is shoved shoves back, fights or goes. On where a game has `weave` and `brawls`; `world.bold(p)` and `world.bond(p, q)` say more of its people, `people.rough` is how often it begins by itself |
| `heaved.js` | A cart that soldiers push aside, tip over or fling away, its load in the road, until its owner has set it up again. `makeway.js` decides which and `homes.js` draws it |
| `late.js` | Somebody's own way, kept for a while, so that they can be late on it (`makeway.js`, `stir.js`) |
| `drill.js` | What soldiers do with a spear on the march: `act: 'march'` and `'display'` |
| `festoon.js` | A street decked out: cloths on the houses, strings of flags, petals thrown on whoever goes by. Two draw calls, all of it moved by the shaders |
| `standards.js` | What an army carries on poles: cloths with a device on them, long flags, and arms taken from those who lost. Two draw calls; whoever carries one has `act: 'bears'` |
| `track.js` | Where somebody is at any second of something worked out beforehand: places and times, looked up. For whatever has many people in it and an end that is known |
| `swing.js`, `wounds.js`, `pieces.js`, `tread.js` | Used by `brawl.js`. A blow made for the place it is aimed at; what is wrong with somebody afterwards (`people.wounds.now(p)`, and `people.lostBy` for what they lost long ago); what was cut off or struck out of a hand (`people.pieces`); who is trodden on. `people.onMaimed(o, off, by)` tells when an arm or leg is gone |
| `ends.js` | Which way somebody goes down, from the blow that did it: `wayDown`, and `Down`, who does it |
| `plated.js`, `shed.js` | One man in full plate against a battle's worth of others, planned a movement at a time; farm tools as weapons |
| `battle.js`, `battlefield.js`, `charge.js`, `commander.js` | Many against many, without drawing and so also in node; how it is seen; two lines that run into each other; and who decides how |
| `staging.js`, `staged.js` | Scenes that are worked out beforehand to the hundredth of a second, for films: `Keys` (key poses, feet that stay where they are put, a run in between), `Man` (both hands to a place, a blade to a direction, at a moment), `Shot` (an arrow, and how it glances off), `Fling` (a sword that is thrown and arrives point first); `Tumble` (an arm, a leg or a head on its way to where it comes to lie); `soften()` takes out whatever would jerk. `staged.js` draws it: people in a crowd's list with `plays: { made }`, what they lose and the raw end of it, and things a fight brings along itself (`q.shape`). `tools/staged.mjs` shows it on bare ground |
| `spray.js` | For such scenes: blood, splinters and snow that fly and stay lying (`Spray`), breath in the cold and snow thrown up (`Vapour`), any moment in any order, one draw call each; `spurt()` makes the drops |
| `suit.js` | Full plate for somebody: `suit(steel)` is one rigid piece for each part of the body, so nothing of it bends. `staged.js` puts it on (`dress: { him: { suit: suit() } }`) |
| `passage.js` | A vaulted corridor of cut stone with ribs, half pillars, torches and banners, an arch at one end and an oak door at the other: `passage(b, { long, bay, W, torches, dye, seed })` builds it with a `Mason` and says where the light comes from (`lightHall`) |
| `solid.js`, `brawl.js` | Only with `stage.moves`. `solid.js`: somebody's pose as something that can be hit (head, trunk, arms, legs, shield, blade), and a recorded blow as the way its weapon goes, so that what is met first decides what comes of it. `brawl.js`: people who fight: warding, stepping aside, waiting for an opening, taking turns, reeling, being knocked flat, limping, kneeling. `people.js` uses it by itself. Two poses are there for whoever films or writes a scene: `braced { high, far, give, at }` against something larger, `hurt { face, at }` on the ground, dragging themselves backwards |
| `burst.js` | Sparks or dust where a blow lands |
| `pad.js` | A game controller: buttons pressed once, the way through menus, a short shake. Every game's title, pause menu and sheets work with one |
| `flame.js` | A flame on something carried. It lights the land and the rooms about it in a game whose stage is made with `torch: true`. `bare`: only the flame, where a lamp of the room is the light |
| `graves.js` | Graves, a churchyard wall with its gate, a church to walk into (size, what it is for, how far it is built and how well it is kept are all handed over), a mound for many, and what lies about where people fought |
| `laid.js` | The dead who stay where they fell. Off unless a game sets `stage.laid = true` before it makes its `People`: then whoever has come to rest is copied out of the crowd once and costs almost nothing after that. `people.laid.fetch(o, l, to)` sends one or two of those about to take them away, by `land.route(a, b)` if there is one, and by a limb they still have (`haul.js`); `written(l)` and `read(o)` for the save; the game says how old each is (`l.age`) and when they are `bones` (then `skeleton` in `graves.js` draws them from `joints`) |
| `errands.js` | Somebody leaves their day, does something elsewhere and goes back to it: `people.errands.send(o, steps, { done, left })`, each step a place to go to, what they have with them on the way, and what they do there for how long. While they are at it nothing else moves them; struck at, they drop it. `around` finds a way round walls |
| `stains.js` | Blood on the ground: `new Stains(stage, { up })`, `add(x, z, r)`, `wash(q, k)`; one draw call, at most 160 patches, those that touch become one, and days and rain take them off. A game that gives `stage.stains` gets them from whoever is struck |
| `ages.js` | The ages of a city: which family ruled when and how each built (`ages`), and a new front over an old wall, with the holes where the old one shows (`bare`, `front`) |
| `towers.js` | Towers of five shapes from their outlines: walls, floors, the top with its teeth, a pointed roof; the stone of each quarry |
| `great-past.js` | The past of a great building as a record: who added which part in which year, fires, repairs, a change of faith, church to castle and back. `aim` turns a church so that the sun or moon stands in its altar windows at the hour its faith prays. Plain data, no drawing |
| `great.js` | Draws such a record: each part in the manner of whoever built it, with an inside to walk into, coloured glass, and where people sit (`pews`) |
| `light.js` | Coloured light through the windows of a hall: on the floor and as beams in the air, only from windows the sun or moon really stands in |
| `statues.js` | Statues with a plinth: rulers, gods, heroes. They weather, lose a nose or a head, get another head, are pulled down, have flowers |
| `wear.js` | What becomes of things nobody comes for: `wear('iron', days)` says how rusted, sunk and overgrown something is and when nothing is left; also wood, cloth, straw, bone and stone. Draws nothing |
| `worn.js` | Stairs hollowed on one side, chipped doorways, walls taken apart for their stone |
| `ways.js` | Packed ground and wheel ruts drawn in the sand |
| `plants.js`, `trees.js`, `climbers.js`, `glsl-green.js` | Undergrowth, trees, ivy and roots, and how living ground is drawn |
| `farwood.js` | The forest behind the last single tree, as far as 6.5 km: a stand of trees at a time, two triangles each, put together from the photographs of the trees and planted by the same rule. On with `beyond: true` for a `Grove`; `grove.beyond` |
| `ripples.js` | Rings, wakes and the white behind stones as real waves near the eye, which the current carries along: `stage.ripples = new Ripples(stage)`; `drop`, `body`, `rocks`. Switched off unless a game makes one. `stage.glass = 1` lets water show its real bed and banks |
| `water.js`, `air.js`, `birds.js` | Rivers and falls; shafts of sun, pollen, rain, and thunderstorms where a game asks (`storms: true` for `Skies`, and a `Thunder`); flocks in which each bird minds its seven nearest, and which can be sent elsewhere (`go`), to feed on the ground (`spots`, `pecks`), and `birds.stream()`, hundreds that pour out of one hole together, as bats do at dusk |
| `niche.js` | Which kind of tree stands at a place, out of rain, ground water, soil and warmth: `among(names, site, x, z, chance)`. A new kind is one line in `NEEDS` |
| `understorey.js` | What a wood drops and what lives on it, worked out from its trees and dead wood: boughs, bark and moss on fallen trunks, mushrooms in their season, ant hills with ants, a few butterflies. `near(x, z, r, shape)` says what there is. Needs `litter: true` in `greenery()` and the ground's shader through `littered()`; `weald/js/main.js` is the example |
| `quality.js` | Gives up plants, shadows and clouds bit by bit when a phone falls behind, and has them back within half a minute |
| `prints.js`, `scatter.js` | Footprints; stones and tufts around the walker |
| `marks.js` | What anybody leaves behind in snow and mud: feet, hooves, ruts. `go(id, x, z, 'cart')` wherever somebody is now; at most 1,500 steps and 900 pieces of rut, the oldest go first |
| `walker.js`, `hands.js` | Walking; keys, mouse and thumbs. `hands.held('Space', 'jump', 'pad0')` asks for a key, a button or a gamepad alike. `fixed: true` in `new Shell` keeps the walking stick in the corner on a touchscreen, lets the whole rest of the screen look, and makes the first of `acts` a big round button; `pad` says what a controller's buttons do. See the top of `shell.js`; `hinterland/js/game/menu.js` is the example |
| `shell.js`, `shell.css` | Title, pause menu, hints, saving. `buttons: [['jump', 'Jump']]` puts thumb buttons on a touchscreen. `aside(sheet)` opens something that fills the screen, `{ el, start(), stop() }`, and the game waits. What is kept has a number: give `version`, `steps` (how older games are brought up to it) and `sound` (can one go on with this?) |
| `keep.js` | The keeping itself, which `shell.js` does for every game: a game that can't be read is put aside instead of written over, and whoever plays is told when nothing is being kept |
| `sound.js`, `steps.js` | Wind, notes, thunder, `muffle(k)` for ears under water; footsteps on sand, gravel and stone |
| `nature.js`, `nature-data.js` | The open country, recorded: wind in gusts, leaves, brooks, rivers, falls, rain, insects, birds that sing from their trees, owls, frogs, wolves, fires, voices, hammers. Each is heard from where it is. Off unless a game makes a `Nature` and tells it what is about; `hinterland/js/game/hearing.js` is the example. `tools/make-nature.py` makes the recordings |
| `effects.js` | Short game sounds made on the spot: jump, coin, hit, won, lost |
| `bench.js` | The speed test: a game lists scenes, the test plays and times them |
| `net/` | Many players on one server: the page kept in step, others drawn smoothly, who is near, voices nearby. See below |
| `settings.js` | The page of settings and the sound switch: `settings: { sound, rows, begin }` in `new Shell()` |
| `tour.js` | The automatic test: one button plays through every place and effect, times it, looks for faults and sends what it found |
| `random.js` | Seeded noise and chance. A simulation that is saved uses `draw(s, 'weather')`: each kind of thing has a stream of its own, so that a change to one leaves the others alone |

For something held down (Jump, Throw) use `buttons`, on touchscreens only. Buttons of a game's own (Strike, Take) that are pressed once are `acts` in `new Shell({ acts })`; `shell.offer(id, label)` shows or hides one.

## The automatic test

One press on the title or in the pause menu, and nobody has to hold the phone. A game lists its stops in `js/tour.js`
(see `desert/js/tour.js`), makes a `Tour` of them and gives it to the shell with `test: () => tester`. A stop is
`{ name, set() }`, and if wanted `go` (`walk`, `jog`, `stay`), `seconds`, `each(dt)`, `end()`, `flash` (the light may jump there) and
`cover` (hide the picture, to keep a secret). At each stop it looks round, walks, and notes frame times, what was going on in each slow
frame, page errors, black or flickering pictures, and being stuck. The first stop is played again last, to see heat.

A published game sends its results if its page declares `{"db":{"rules":[{"path":"runs","read":"admin","write":"admin"}]},"assets":{},"ui":{"claims":"all"}}`.
The button offers the main places (`main(stop)`, else every fifth), every place, and to go on after the place where the page went away.
They are in the document `runs/<time it began>`: `device`, `rows` (one a stop), `faults`, `done`, `doing` (where it was, if the page closed half
way), `hidden` (when the page was not in front), `again` (where the page went away, and whether it was in front) and `sheet`, the id of an uploaded picture of every stop. Anywhere else there is a button that copies them.
`node base/tools/tour.mjs game [from to]` plays it here, with a stand-in for where results go.

Tools (most need Playwright): `tools/check.mjs` and `tools/release.mjs` as above; `tools/shot.mjs` takes stills of any game;
`tools/pack.mjs game out-folder` puts a game and the parts of the base it uses in one folder that can be shared.

Before and after any change to how things are drawn: `tools/look.mjs game out` pictures every scene, `tools/ab.mjs game old-root new-root` compares
the cost of a frame old against new, turn by turn, and `tools/bench.mjs game` times every scene. The cloud has no graphics card, so only
old against new means anything there. For real frame rates open the game with `?bench` on the device.

## Many players

`net/` holds what a game with a server needs and knows nothing of any game: `link.js` (the line, or the same thing inside the page),
`predict.js` (your own body moved at once and put right later, others drawn smoothly), `near.js` (who is told of whom), `voice.js` and
`mic.js` (voices nearby, passed through the server), and `host.js` (the server's side, for Node only). `turtle/` is the example.

- A game must start and be playable alone when no server answers. Put the rules in files that both the server and the page can run.
- Private claude.ai links block connections to other hosts, so there a game can only be played alone.
- Tested with two browsers on one server and with up to 300 simulated players. Not yet with real people or on real phones.

## Rooms away from the world

`stage.enter({ objects, ambient, lamps, fog, thick, sky })` draws only those objects, lit by up to three lamps, until `stage.enter(null)`. Use `stage.deepStone` for what is built there, `homes.deep` for things from `goods.js` and `furniture.js`, and `new Crowd(stage, { into: group })` for people, with `crowd.settle()` in `stage.deep.before`. `Mason.terrain()` lays ground in miniature. `desert/js/insides.js` is the example.

Give `enter` the `things` the walker bumps into as well, `[{ d: { x, y, z, yaw }, solids }]`, and the room's light is worked out in a
worker and comes up over half a second. It needs no change to how a room is built. Leave `things` out and rooms look as before.

## Wear

`new Stage(canvas, { ..., wear: [damp, rust, cracks, dust] })`, each 0 to 1, ages everything made of `PALE`, `DARK` or `IRON` blocks:
damp from the foot and leaks from the head of a wall, wet floors that catch the light, mould, rust, lost patches of surface, dust.
`[0.3, 0.25, 0.2, 0.4]` is old, `[0.8, 0.8, 0.8, 0.7]` is abandoned. `stage.wear.set(...)` changes it while playing. Left out, it is not even compiled.

## Learnt the hard way

- Never capture the mouse on a touchscreen: presses stop reaching the buttons.
- Draw everything once before play starts. Some graphics drivers only finish a program on first use, which can stop the game for a second.
- Move sounds a few times a second, not every frame, and keep echoes short: both cost a phone dearly.
- A save may be from an older version, half written or missing. "Is there a save" is not "is x more than nothing".
- Start helpers through `helper.js`, not `new Worker`: some pages refuse one started from a file.
- Speed in the cloud only compares old with new. It says nothing about a phone.
- The browser tells of the mouse being let go some time after it was asked. `hands.js` no longer takes a sheet opened and shut quickly for a wish to pause.

## Things that can be taken out of a room

Wrap what draws a thing in `draft.item('chair', () => ...)`. It is then listed in `items` with the space it fills. `draft.without([0, 3])`, before `finish`, draws
the room up without some of them; `stage.hide(cell, item.from[0], item.to[0])` stops showing one at once. `building/js/main.js`, `redo`, is the example.

## Several games on one map

`hinterland/` is made of four other games. It can be because their ground, buildings and people go through `where.js`: a game shifts
its own country by `origin()`, asks `fits()` before it puts anything down, and ends its `sample` with `laid()`. On its own nothing changes.
Do the same in a new game with endless land and it can join too, together with these:

- `stage.part()` is given to whatever is built in one part of the world in place of the stage. `part.show(false)` switches all of it off.
- `moss: 'mixed'` in `new Stage` grows moss only where the ground is not sand. Below 0, `out.hue` is sand; no plant grows there.
- `sky.air(haze)`, `stage.gain`, `stage.dust`, `grove.far` and a cover's `amount` and `quiet` can all be changed while playing.
- `new Grove(stage, { kinds })` takes any number of kinds of tree.
- A page that loads another game's files names its folder in the import map (`"valley/": "../valley/"`), and `uses` in its `game.json` lists
  them: `pack.mjs` then packs what is needed, and `release.mjs` knows that a change there is a change here.

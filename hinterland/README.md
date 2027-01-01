# Hinterland (working title)

Every land there is so far, joined into one map that can be walked across: the overgrown valley (Verdure), the endless forest (Weald),
the desert with towns (Ashlar) and the old empty desert (Erg). It is those four games' own code, not a copy: `desert/`, `ashlar/`,
`valley/` and `weald/` are imported, so whatever is made better in one of them is better here. Read `base/README.md` first.

## The map

The mountains and the valley are in the north. Its river runs out into a lake, and there the roads part: west into the forest,
south-east to the towns, north-east to where the old desert has covered the road. Beyond that the map goes on for ever in lands of
about 12.8 km, pulled out of shape by `bend()` in `js/lands.js`, each one of the three that have no end. Borders are about 700 m wide: the trees thin out, then the sand comes through.

The storm circle (`base/stormring.js`) stands east of the lake where the grass runs into the sand, at `RING` in `js/lands.js`; `level()` in
`js/map.js` makes the ground flat and bare for it. It is a part of its own, like the lands. `js/air.js` takes its wind, its darkness and its calm from it.

The forest is one kind of wood, old oak and beech; what lies and grows on its floor, where and why: [`FOREST-FLOOR.md`](FOREST-FLOOR.md).

## The sea

West of the forest the land ends (`js/coast.js`, sums only): beaches with dunes behind, cliffs with a shelf of rock and stacks before them, and a bay with a harbour
town, Saltwick. A lake is a level with a shore; the sea is these four things, and everything on the coast asks for them:

- **Tide.** `level(date)`: high water every 0.57 days, 1.9 m to either side of the mean at full and new moon, 0.7 m at half moon. `turn(date, high)` is the last or next high or low water.
- **Swell** (`g.sea.swell`, metres): rises for hours in wind and storm and takes a day to go down. `base/ocean.js` draws it, lets it break where the bed is a third deeper than it is high, and runs it up the sand; `height(x, z, bed)` is where the water is, for whatever floats.
- **What it leaves**: wet sand, a dark line at the last high water (in the ground's shader, `SHORED`), and what lies along it until a higher tide comes (`js/harbour/wrack.js`).
- **Its own day.** Boats can only leave and land while there is water over the mud, so the harbour lives by the tide and not by the sun. `js/harbour/fleet.js` works out from the date alone where each boat and each person is; `place.js` draws the harbour and says what they say; `gulls.js` are the birds. Nobody goes out when the swell is above 1.75 m.

The town itself is a place of the forest like any other (`port` in `weald/js/shire.js`, given by `where.more.weald.haven`). For animals: `sea.near('ledge' or 'bank', x, z, r)` of `coast.js` finds flat rocks above
high water and sand that is dry for a few hours.

## The people of the open hand

A people of the forest like the others (`cult` in `SORTS`, `weald/js/shire.js`): they farm, trade, marry and quarrel. Only their dark red
robes with a pale hand tell them apart, and that most of them walk to a hill in the wood at nightfall (`rite` in `base/world.js`, which any
people may have). `weald.cult` in `js/lands.js` says which shires have them; the game Weald on its own has none. Their hill is `hidden`: it
is never on the map and nothing says where it is.

- `js/hollow/cave.js` is what is under the hill, `cult.js` who may go down there and what comes of it, `chant.js` the singing (recorded
  choir, licence in `VOICES.txt`: keep the credit).
- What lives there spares them. `st.cult` says the player is one: by kneeling (Rest) in the hall for nine seconds, until they strike one.

## How it is put together

- `js/lands.js` says which land lies where and tells the four games, through `base/where.js`: where each begins (`at`), whether a place
  is theirs to build on (`fits`), how near their border it is (`inner`). It has to be loaded before any of them.
- `js/map.js` is the ground: each land's own height, mixed by its share, then the lake and the roads that join them. `out.hue` above 0 is
  how thick the wood is, below 0 is sand, beyond -1 is how red the sand is. `where.over` tells each land what the ground really is.
- `js/shade.js` draws it: the sand's shader and the turf's, breaking up into each other between the two.
- `js/air.js` is one sky: desert weather over sand, rain and mist over woods, thunderstorms (`wild`) over all of it, haze, dust and light somewhere between at a border.
- There is one weather, `base/climate.js`, worked out from the date and the number of the world: what falls on the traveller, how dry the villages have it, what every field and city gets from its land, the floods at the fords and what carters say of it are the same. Nothing rolls dice for its own rain, and nobody's deeds change it.
- There is one store of food in Birchholt and one in Ashcote: `lives/larder.js` says what could be sold there, `trade.stores` puts it before the carts and says what came and went. A raid, a cart that never arrives or a bad year is then felt at their tables; their households' own bread is never for sale.
- `js/snow.js` (`g.snow`) is snow over this land and the tracks in snow and mud: `at(x, z)` how much lies there, `soft(x, z)` whether a foot sinks in. None in the sand, no tracks on bridges and planks.
- `js/ice.js` (`g.ice`) is the ice on still water in the woods: `at(x, z)`, `holds(x, z)` whether one can walk on it, `open(x, z)` whether a duck can swim there. When it comes is `base/frost.js`.
- `js/old-desert.js` and `js/peoples.js` are what each game's own `main.js` does to keep its land going. Each is a `stage.part()`, switched
  off whole when nobody is near enough to see it.
- `js/atlas.js` is what the map (`base/chart.js`) shows and which names stand over places from the air. Hidden places are left out on purpose.
  Everything else is shown for now; later it is meant to be found by going there.
- `js/outskirts.js` is the country between the places: what lies about in every land (`LISTS`; the busier a road, the more lies beside it), what stands
  round each house (`js/yards.js`: who had it before and what they left, from `base/tenure.js`), and the houses and boats of those who live alone. `nobody.test` keeps it off ground where something else has its own things.
- `js/wall.js` works out the walls of a city from its plan: they follow the edge of it, up and down with the ground, are moved outwards at every road until a
  gatehouse fits square to it, and let the water through by a grating. It also keeps what became of each piece. A plan with `old: [{ line, gates, year }]` has older walls
  standing inside, which nobody mends and people carry off. `linesOf(site)` are all of them, the oldest first; `keeps()` is the ground of the steps up, which `js/fabric.js`
  leaves free. `js/rampart.js` draws them. Tried out with `node hinterland/tools/walls.mjs [world] [city]`, a minute each.
- `base/ages.js` says which family ruled a city when, and how it built: whose stone, which shape of tower (round ones are the habit of some, not of all), how
  its walls end. The same families are in the cathedral (`js/monuments.js`). `history()` in `js/wall.js` lets each of them build on what stood: a tower gets an upper
  part (`shaft`) or is put into another (`coat`), and whoever is new puts a front (`skin`, `front`) on the wall where people arrive, with holes where the old one looks
  out. The castle (`js/greats.js`) grows the same way, and rich people put fronts of stone before old houses (`faced` in `js/fabric.js`, `facade` in `js/raise.js`).
- `js/outside.js` works out what settles before a city's gates and along its roads: huts, a market, alebenches, washing places, fires, wagon ground. It grows one comer after
  another, so a smaller settlement is the beginning of a larger one; paths become streets and huts become houses. `js/outsideview.js` keeps the state of each and draws it
  with `base/shanty.js`. Nobody lives there yet.
- `js/fringe.js` says who stops at the edge of a village (pedlars, carters, by its roads) and what stands beside its huts; the huts are the village's own (`isHut` in `base/homes.js`). `js/outside.js` finds them their places.
- `js/caves/` is the valley's natural caves (`g.caves`): `plan.js` lays them out, `where.js` places them and cuts the ground at their mouths, `caves.js` builds them and
  says who could live there: `CAVES.md`.
- `js/habitats.js` is where animals could live, and why there: `HABITATS.md`. Marshes themselves are ground, `fenOf` in `weald/js/shire.js`.
- `js/oasis.js` is where water comes up in the desert, and how the ground lies there; `js/watering.js` is its water and who comes to it;
  `js/steppe.js` is the dry land round it: the gazelles' acacias and the old trap.
- Water: `stage.ripples` (`base/ripples.js`, made in `js/game/country.js`). Whoever is drawn by `Bodies` or falls in through a `ring()` stirs it by itself; stones that stand in brooks come from `habitats.near('stream')`.
- `js/overwater.js` is what stirs over still water: midges, dragonflies, rings where a fish came up. Worked woods are ground too, `copsesOf` beside `fenOf`.
- `js/lads.js` is Dag and Fenn, two friends on the south shore of the lake. What stands there follows from how many days they have been there
  (`after`), what they do from the hour; nothing of it is saved. `lads.direct` lets a film ask for a moment. Their film is `film/lads.js`, its music
  `film/lads_sound.py`; `tools/film.mjs` takes it.
- A fight for a film is worked out beforehand, moment by moment, and not played by the fighting: `film/duel_fight.js` lets the arrows fly first, puts the sword
  where one of them will be, and turns the throw so that the point arrives (`base/staging.js`); `film/duel.js` is where it is seen from and how slowly;
  `film/duel_sound.py` asks both when everything happens (what it is made of, for every fight: `film/fight_sound.py`). `tests/duel.test.mjs` measures that every
  blow arrives and that nobody jerks. `film/plate_fight.js`, `plate.js` and `plate_sound.py` are the same for The Man in Plate, whose corridor stands nowhere in
  the world but only while the film plays; `film/cup_fight.js`, `cup.js` and `cup_sound.py` those for The Cup, with an inn and its yard in the snow. On bare ground,
  quickly:
  `node base/tools/staged.mjs hinterland/film/duel_fight.js from=2.2 to=3.4 look=12 at=4,1.4,1 see=0,1,0.5`.
- `js/cinema.js` (`g.cinema`, `g.films`) plays films live in the game: `js/films.js` lists them, `film/<name>.js` holds the shots, `film/sound/` their finished
  sound (`tools/film-sound.mjs`). The sound leads and the picture follows. The game is set aside with `keep()` and comes back as it was; whoever was indoors
  stands at the door. `tools/films.mjs` plays them as somebody would and checks both. `tools/film.mjs name live=1 look=2 size=390x844` shows stills as a phone has them;
  a shot may have `tall: { ... }` for what is different upright. No video files are made any more (Reuben, 28 December 2026).
- `js/homesteads/days.js` is the working day of a whole homestead, worked out together: whoever comes to a well or an oven that is taken waits, bread needs wood
  first, the floor is used as long as there is a rick. `js/homesteads/spots.js` says where each thing stands and how one gets there round the houses,
  `js/homesteads/work.js` draws what they work with. `js/homesteads/stock.js` is what they do for their animals and with barn, shed and henhouse. `js/offland.js` does the same for those who live alone: water from the nearest bank, sticks from the wood,
  goods to the road. `js/paths.js` wears the ways all of them take, and the traveller's own, into the ground. To look: `tools/homesteads.mjs day`, `tools/offland.mjs`.
- `js/finds.js` is what there is to come across in the woods: the trails deer wear from their glade to the thicket and the brook (`haunts`), a deer the wolves
  killed in the night with crows on it, its bones for a week after, and the cold fire where a hunter halts. All of it follows from the square and the date.
- `js/crows.js` (`g.crows`) is the crows and magpies. They come to whatever has died (`carrion()`: deer, bears, farm animals with meat left, fresh battlefields),
  and to a camp nobody has been at for five minutes (`camps()`, `LEFT`): first into the trees, then down, and off with a piece each.
  a while after it did, go round high over it, so that it can be seen from afar, and sit down by it; magpies come last. By day they are on the fields, at dusk all of
  them, and others from further off, fly to one wood for the night (`roost`). None in the dry lands. Nobody else makes crows.
- `js/rovers.js` (`g.rovers`, on `base/rovers.js`) is the foxes and wild boar: which warrens have a fox (`earths`), where boar lie up (`sounders`), where they
  turn the ground over in the night after a given day (`feed(e, day)`, which follows from the day alone) and what is seen of it the next morning. A stolen hen goes through `g.yard.eaten()`.
- `js/ibex.js` (`g.ibex`, on `base/ibex.js`): wild goats in the mountains, one herd at most to a square of 620 m. `herdsNear(x, z, r)` gives their ledges and meadows, the same in every world.
- `js/seals.js` (`g.seals`, on `base/seals.js`): seals on some of the banks and ledges `sea.near` gives. They only look at things and are looked at: nothing is saved, and nobody else asks for them.
- `js/marmots.js` (`g.marmots`, on `base/marmots.js`): marmots on the mountain meadows, at the burrows `g.habitats.near('colony')` gives. One killed is missing from its family as a rabbit is from its warren.
- `js/nests.js` (`g.nests`, on `base/nests.js`): blackbirds' nests on the stools of a wood that was cut, at the places `g.habitats.near('nest')` gives; `brood(k, day)` says what lies in one on which day.
- `js/sandgrouse.js` (`g.grouse`): a flock on the ground somewhere in the dry lands (`feeds(i, j, day)`), which flies to the nearest oasis at sunrise and drinks on its bare shore (`beach` in `js/oasis.js`).
  Somebody lost in the sand sees them go over towards the water.
- `js/shoals.js` (`g.shoals`, on `base/shoals.js` and `base/run.js`) is every fish one can see: which kind lives in which water, and the salmon that go up the falls in autumn
  (`runs`, `leap`, `near`, `take`). A kind of fish is a line of dials in `KINDS`; the salmon's are in `WAYS`.
- `js/starlings.js` (`g.starlings`) is one flock of a thousand over a marsh or a wood before dark, from autumn to spring (`tonight(place, day)`).
- `js/herons.js` (`g.herons`, on `base/waders.js`): one heron to a stretch of shore; on the lake it stands where the shoals of `life/fish.js` are nearest to the bank.
- `js/waterfowl.js` (`g.fowl`, on `base/fowl.js`): where ducks and swans are: `waters()` gives the bays of the lake and the meres, marsh pools, slow pools in brooks, millponds.
- `js/beavers/` (`g.beavers`): the beavers' pond in the wood west of the lake. `pond.js`: a dam of sticks across the brook, and what is under water behind it on the land as it is
  (asked by `map.js`, so everybody who asks `water()` knows it); how high it is follows the day (`byDay`), or `g.beavers.built` for a film. `works.js`: how dam, lodge, stumps and
  felled trees look. `family.js`: six beavers from dusk to dawn, each choosing what to do next. `place.js`: all of it as one part of the game, `spots()` to look from, `drink()` for deer.
  Where the land beside the full pond is nearly flat it turns to marsh (`marshy()`), so reeds, lilies, frogs and dragonflies come by the rules in `js/habitats.js`; `schools()` tells
  `js/shoals.js` where fish live, `LIVE.beavers` there which kinds.
- `js/vultures.js` (`g.vultures`): over the dry lands by day, and down one after another to what has died there; a dozen of them eat the meat off it (`meat`). `aged(id, rest, day)` says
  where an old gazelle has died in the night.
- `js/lone.js` says where fishermen, hunters, charcoal burners and millers live, and clears the ground and treads the paths there. `js/loners.js` is who they are and
  what they do all day: `where(e, i, day)` follows from the hour alone. Whoever is killed stays dead (`killed alone` in the ledger), and somebody else moves in 45 days later.
- `js/meetings.js`: now and then somebody comes by one of them (a hermit, a pedlar, an old soldier), they stand together for a minute, and something changes
  hands. A new pair is one line in `MET`: the house, who comes, what each carries off, and what is said. To look: `tools/offland.mjs meet`.
- `js/millpond.js` finds the stretch of brook where a watermill can stand and shapes its ground: the bank, the pond, the way the water goes on.
  `edge(o, x, z)` says how far one is from the water, `rim` where one can walk beside it. `lone.pond` gives `water()` its height, `js/outskirts.js` lays the water
  and turns the wheel, and it turns while `loners.grinds(e, day)`: from soon after sunrise until dusk, as long as somebody lives there to lift the gate.
- The year: `season(g.date())` from `base/season.js`, a year of 96 days. Fields rotate through three courses, so in any week some strips are green, some
  gold or bare and some resting; `base/fieldwork.js` says who has what to do there. How much food a harvest gives is still `base/trade.js` and `base/world.js`, and does not ask the strips.
- `js/customs.js` (`g.edge.customs`) is what villagers do besides their work, each custom in a file of its own in `js/customs/`. `plan(v, date, free)` says who does what
  and when, `things` what stands about for it, `hands` what the traveller can do with it. It all follows from village, date and who lives there, so nothing is saved.
  `brewing.js`: a different house brews every week or so; in Birchholt and Ashcote that household then has `holds.ale`.
  `thatching.js`: from spring to autumn some roof is always being mended, and what was laid stays brighter for most of a year.
  `children.js`: the older ones lead the oxen, keep the geese or goats, scare crows, mind a small one or fetch wood; the rest play, and in the evening all do.
- `js/customs/water.js` is who fetches water from the village's well, morning and afternoon: somebody from each house, a child if one can carry it. `js/commons.js` draws the well.
- `js/customs/meals.js` is when and where a village eats while the year is warm: round a pot before the door, and at noon at the edge of the field, where somebody brings
  the basket. On the farms `js/homesteads/days.js` does it, with milking (`stock.js` says who gives milk and where the stool stands) and feeding the hens. Who is behind the
  door of a farmhouse or hut, and at what: `Days.inside` and `Loners`, seated by `base/athome.js`.
- `js/commons.js` (`g.commons`) is what a place has for everybody: oven, dovecote, stocks, pen (`base/fold.js`), hay, scarecrows, signposts where roads part, what
  the cities' notice boards say, and the bells at dusk (`DUSK`). `near(kind, x, z, r)` says where any of it stands; `'hives'` is room kept for some.
  `js/streets.js` puts signs, fountains, latrines, dyed cloth, carts and boards in a city's streets. The things themselves are in `base/oldways.js`.
- `js/main.js` puts the game together, and `js/game/` holds what the lands share: see "Who keeps what".

## Who keeps what

Everything shares one object, `g` (in the browser's console it is `game`). Each part in `js/game/` is a function that is given `g`, keeps what
is its own in plain variables nobody else can reach, and gives back what the others may use; `join.js` puts that on `g` and refuses
two parts that offer the same name. `g` is frozen once the game stands. What decides and why is in `DECISIONS.md`.

| What | Kept by | Everybody else |
| --- | --- | --- |
| The traveller: place, hour, what they carry, what is thought of them (`g.st`) | `state.js` says what there is and brings older saves up to it | may change it, but adds no field of their own |
| Which lands are awake, their people as one crowd, which day the dunes lie as (`landT`), each land's share here | `country.js`, asking every land the same through `js/part.js` | reads `g.share`, `g.landT`, `g.crowd` |
| The ground underfoot, what is in the way, the figure | `walking.js` | |
| Which weapon is in the hand, what is worn, buying and selling | `having.js`; what there is and what it costs, `js/wares.js`; what each weapon does, `base/arms.js` | gives a weapon with `arm(st, i)`, clothes with `dress(st, what, id)` |
| What is in reach, and the two buttons for it | `taking.js` | offers something in its `hands(st)` |
| Fighting, and waking up afterwards | `beaten.js`; whom a blow is meant for, `base/fight.js`, which asks `g.crowd.marks()` | |
| What everybody has on | `base/clothes.js`, asked by `base/people.js`; how warm it is where they live comes from `main.js` | whoever makes a body gives it `trade` or `job`, `rank` (0 to 1), `sex` and `house` if known |
| What is worn at a court, beards, crowns, orders about them, and how far a fashion has got in the streets | `base/fashion.js`, one `Fashion` for each `Court` (`trade.court(side).fashion`, saved in its `c.style`); hair, beards, glasses and finery themselves `base/looks.js` and `base/finery.js` | `js/court.js` hands `mode`, `own` and `set` to the city's `world.style`, and `base/people.js` dresses everybody by it; a ruler who is played orders through `decree`, `lifts` and `asks` |
| Who somebody is when they go from one part of the game into another: where they lived, whose they are | `base/residents.js` (`lets`, `leaves`, `enters`, `mourns`, `whose`), kept in `trade.lives.past` (`base/memory.js`) | never adds to or takes from `folk` of a place for somebody who has a name; a new kind of place gives `self(id)` and `takes(node, q)` |
| Whose a thing is, who has it, what was taken from whom, what somebody has promised | `base/owns.js` (`trade.owns`, saved in `trade.s.owns`); whoever keeps things registers them with `owns.add` | asks `owns.whose(key)`, `owns.trust(a, b)`; reports a theft with `owns.taken`; no second field for an owner or a debt |
| Farm animals that robbers have driven off | `base/driven.js` (`trade.driven`); which one is missing from its pen, `js/pens.js` | |
| What becomes of somebody who comes home, and who longs to | `base/homeagain.js` (`trade.homeagain`); a place gives `work`, `house`, `feels`, `felt`, `parted` | |
| What a deed sets off, and which deeds have been answered | `base/follows.js`, saved in `trade.s.follows`; what is somebody's own is in `OWN` and waits for them | adds a line there, never a listener of its own |
| How tall everybody is | `base/stature.js`, asked by `base/people.js`; from `grows` (their parents) and `thin` (hunger as a child), which are kept with the person | whoever brings somebody into the world gives them `grows: blood(id, parents)`; with neither, it follows from their id. A `tall` given with a body wins |
| What colour everybody's skin, hair and eyes are | `base/hues.js`, asked by `tone` of `base/people.js`; one number, `hues`, kept with the person. `sun` of a setting (0 the forest, 1 the desert) says what the people of a land look like | whoever brings somebody into the world gives them `hues: hues(id, parents' hues, { sun, folk, salt })`; who is sent on the road takes it along (`base/residents.js`); without it, it follows from their id and from where they are first met |
| What a blow meets, and how people fight | `base/solid.js`, `base/brawl.js`; `base/swing.js` (every cut and thrust is made for the place it is aimed at, and who aims well depends on training, on what the other always does, and on their own injuries) | |
| What is wrong with whose body: wounds, a twisted ankle, a lost arm | `base/wounds.js`, at `people.wounds`; the movements read it by `base/frail.js`. While the page is open. What was taken off for good is also in `trade.lives.maimed`, which is saved; so far only for those of a city | asks `wounds.now(p)` |
| Who sees to wounds, and who dies of them | `trade.s.bodies` (saved): the wounds of everybody who is somebody, by the names of `residents.js`; `js/surgeons.js` lets the days go by for them, the barber-surgeon of a street is `js/street/barber.js` | `g.surgeons.ails(id)`: how they are, or null; `wants(id)`: where they would go for it, or null; `tends(id, skill)` |
| Open wounds, blood on people, clothes and weapons, bandages | `base/gore.js`, at `people.gore`, cuts that go part of the way in `base/partway.js`; drawn by `base/glsl-gore.js`; not saved: what is still a wound is shown again from the book of wounds | `on(p, part, much)`, `flies(...)`, `washes(p)` |
| What was cut off or struck out of a hand and lies there | `base/pieces.js`, at `people.pieces`: `list`, `take`, `hold` | |
| What has hit something and stays there: arrows, bolts and throwing spears in people, shields, animals and the ground | `base/stuck.js`, one store for all lands at `stage.stuck` (and `people.stuck`); `MOST` is how many there can ever be; all of them are drawn together. While the page is open | `count(people, id)`, `pulls(people, id)`, `load`, `near`, `take` |
| Where an arrow goes into an animal, and whether it dies of it | `base/shot.js` (`Shots`, `ORGANS`), asked by `base/fight.js`. A deer that lives is remembered with its arrow for a season in `st.book.shafts` by `js/quarry.js` (24 at most) | |
| Throwing spears, and shields that get too heavy | who throws in a battle: `darts` given to `battle.add`, `hurls` in `base/charge.js`; a few people by themselves: `#hurls` in `base/brawl.js`, how many carry them: `People.throwers`; the player: `DARTS` in `base/arms.js`, `st.darts`. Who lets go of a shield: `laden` in `base/battle.js` and `base/people.js`, `burden` in `base/fight.js` | |
| Who is trodden on, and who smothers under it | `base/tread.js` | |
| The guards of a city: who has a bow and where, who is called, how much they have come to expect trouble (`care`, saved as `watch`) | `js/garrison.js`; how an archer aims and shoots, `base/archery.js`; how three or more stand round one foe, `#rings` in `base/brawl.js` | the city's `watch` |
| Lines that charge: speed, weight, who stands behind whom, the slope, arrows that really fly; and what is told of it afterwards | `base/charge.js` (`Line`, `Volleys`, `Tale`); the page and the field, `js/lines.js` | `battle.line(men, { form, pace })` |
| How a side fights | `base/commander.js`: whoever leads tries each order out in small battles by the same rules; the better they are, the more orders and the truer. What went other than hoped stays with them (`learns`) | `decide(who, us, them, hill, tries)` |
| Many people fighting: the shield wall, who loses heart and runs, who lies there hurt, crawls, or is carried off | `base/battle.js` (the rules, no drawing), `base/battlefield.js` (how it is seen: the nearest 64, 40 on a phone, have bodies and real blows, the others are drawn by a `Throng` and follow the same rules in simpler form) | started by `g.arena.start('uprising')` or `'army'`; anybody else makes a `Battle`, fills it with `add` and `wall`, or calls `uprising`, and hears of it by `onFell`, `onDies` and `onOver` |
| Armies: who is fetched for one, what it is told and when, what it does until then | `base/musters.js` (part of `base/trade.js`); how its camp looks at every hour, `js/bivouac.js`, drawn by `js/wayfarers.js` | reads `trade.s.parties` of the kinds `host`, `muster`, `levy`, `rider`, `fetchers`; asks `trade.musters.believes(p, side)` and not `trade.atWar` when soldiers in the open are meant |
| Two walls that wear each other down, who fetches the wounded out of it | `base/respite.js` (rules), `base/passes.js` (handed back through the rows), `base/rescues.js` (seen near by), `base/relief.js` (movements). "Watch two shield walls wear each other down" in "Try the fighting" |
| Whose door people run to, by which streets, and which window is over it | `js/hiding.js`; holding it shut, jumping and climbing: `base/refuge.js` |
| Bystanders who hang on to whoever keeps beating somebody | who steps in: `js/panic.js`, `js/city.js`; the holding: `base/piles.js` |
| Whoever is hurt on the road and cannot walk | `base/borne.js` (`trade.borne`, saved in the parties and in `trade.s.abed`); how they are lifted, carried and driven where it can be seen, `js/borne.js` with `base/pickup.js` | names nobody dead who has `m.down`; asks `able(p)` who can fight or work |
| Who has hold of whose weapon or shield | `base/grapple.js`; tests in `tests/grabs.test.mjs` |
| What an old wound is worth: skill, courage, how others hesitate | `tells()` in `base/wounds.js` |
| Who came back from a battle: who leads, medals, who rises to command the guard | `base/honours.js`: `trade.s.sides[id].roll`, and `chief` for a commander from the ranks. Written as `maimed`, `led to victory`, `honoured`, `fell in battle` (the person is `mind`, never `id`, which is the deed's own number) |
| What work does to people: mills, carts, scythes, barrels, beams | `js/mishaps.js`, once a day out of `js/surgeons.js`, as `accident`; the wound is in the one book. The hopeless who live after all: `wonder` in `tend()` of `base/wounds.js`, told as `came through` |
| The fighting pit of a city: who boxes, what is bet, who owes, passes, whoever is talked or dragged into it | `base/pit.js` (`trade.works[node].pit`, saved in `trade.s.nodes[id].pit`): goes on by itself every evening, as coin that changes hands. Written as `pit fight`, `pit recruit` (`what`: glory, coin, debt, pushed), `pit fighter hurt`, `pit debt`, `pit sold`, `pit death`, `pit champion` (`what`: new, kept). Every eleven days or so is a great night (`night.great`): no ropes, people are the ring, the best two box for the title (`champ`), and the house holds 760, most of whom only sway (`base/packed.js`). What one sees: `js/pit.js` (`city.pit`), its pages `js/game/booth.js`, the house `base/pithouse.js`, the boxing `base/boxing.js`. `node hinterland/tools/pit.mjs` looks at it and plays it. Fights without end, only to look at: `js/watch/bouts.js` (Watch menu, or "Watch fight after fight" in the pit), numbered so that the same number is the same fight in any world; `node hinterland/tools/bouts.mjs n=12 at=25` goes to a second of one | `pit.takes(id, why)`, `hurts(id, days, by)`, `stands(b, side, id)`; a fight that is sold has `b.throws`, whoever has something in the hand `b.hides`, a knife out of the crowd is `b.knife` |
| Life behind the pit: straw, bread, training, friends and those who come at night, and the king's child who wants to see two friends box until one is dead | `pit.back` (`base/pitlife.js`), `pit.order` (`base/order.js`); seen in `js/pitback.js`, pages `js/game/behind.js`. Somebody to play who lives there: `js/life/boxer.js`. `pit order`, `pit night`; what is owed for a death is in `pit.s.vows` | `pit.back.turns(a, b, by)`: a thinks otherwise of b now. `node hinterland/tools/life.mjs boxer`, `order` |
| Cocks and dogs between two bouts | `pit.beasts` (`base/beastring.js`), `pit.s.night.sport`: `pit beasts` (`what`: cocks, dogs; `how`: ran, yielded, dead); seen in `js/pitbeasts.js` | `pit.settle(sport)`; `node hinterland/tools/pit.mjs beasts` |
| A hit in the middle of any movement | `Broken` and `Jolts` in `base/moves.js`, `feel()` in `base/brawl.js`; tests in `tests/reacts.test.mjs`, also to be extended for any new movement |
| One man in full plate against many: cuts through several in one swing, boot, headbutt, lifts them by the throat; they hang on to him and look for the gaps | `base/plated.js` (`Plated`, `MOVES`, `alone`): each movement is made from key poses for who stands where, and hits whoever is really in the way; `battlefield.js` puts `base/suit.js` on him | `g.arena.start('plate')` (fifty) or `'plates'` (a hundred) |
| Staffs, hoes, forks, flails, clubs, rakes and spades as weapons | `base/shed.js` (`SHED`) | `gear` 8 to 14; `js/lines.js` `arms: 'shed'` |
| The order of one frame, how fast time goes, the hour the sky shows | `frame.js` | calls `jumped()` after changing the hour, `dazzle()` after a doorway |
| How a city buries its great ones, crowds in its streets (for a death or for bread), and the preacher on the market | who comes, in what and against whom: `base/dear.js` (`trade.court(side).dear`, saved with the city); where everybody walks: `base/funeral.js`, `base/backlash.js`; `js/funerals.js` picks the people and the streets; how grand it is, for everybody from a porter to a ruler: `base/pomp.js`; who comes in from the country: `js/comers.js`; cloth, windows, fires: `js/mourning.js`; what one hears: `js/keening.js`, `base/voices.js` | `city.funerals`: asked by `city.js` for whoever has a part in it (`spot`, `at`), everybody else keeps their day. Love for somebody is one number, `p.dear`, and nothing else keeps another |
| What is being watched | `js/watch.js` | `g.watch.on`; while it is true the traveller is wherever the camera's subject is, unseen, and nothing is saved |
| Whose life one is living (`st.life`), and choosing it | `js/life.js`; each kind of life in `js/life/` | asks `g.life.now`: null for nobody in particular, else `{ kind, name, home, side }` |
| Whoever of Birchholt or Ashcote is being played, and what is on their mind | `rest.you` in their own book: from then on it calls that person you. `js/life/villager.js`; the best beginnings and the thoughts are read by `js/life/stakes.js`, which changes nothing | whoever makes villagers act by themselves asks `L.movers()`, not `grown()`; what the player does to a neighbour goes through `begs`, `deals`, `calls`, `proposes`, `reaches`, `duns`, `ownsUp` in `lives/days.js`, by the same rules as everybody |
| Things in Birchholt and Ashcote that turn up elsewhere, what gives way and whom it reaches, who is not at home, and how small a matter is | `rest.slots`, `rest.ripples`, `rest.missing` in their own book: `lives/slots.js`, `ripples.js`, `missing.js`, begun by `lives/more.js` from `js/village.js` | a new thing, beast or cause is one line in their tables (`GOODS`, `OBJECTS`, `CAUSES`); how often, `OFTEN` in `more.js`; how grave a deed is, `more.grave` or `more.worth` on its event, asked with `L.grave(deed)`; its words go in `lives/words.js` |
| Strangers from far lands in Birchholt and Ashcote: who came, whether they were taken in, what their family still does their way, who teaches it, what the whole place does by now | `rest.afar` in their own book: `lives/afar.js`, begun by `lives/more.js`; the lands and their ways, `base/faraway.js`; what it puts into a room, `who.brought` in `base/habits.js`; clothes, `p.brought` in `base/clothes.js` | asks `g.village.L.afar`: `of(p)` (`{ from, has }`), `root(p)`, `rooms(h)`, `wears(p)`, `practice(p)`, `lines(p)`. A new way is one line in `ASKS`, a new calling one in `CALLS`, a new corner of the world one in `CORNERS`. Whoever leaves the villages takes `afar` along through `trade.residents.leaves` |
| Family tales and feuds, shares of what the dead leave, suitors, plans and held secrets in Birchholt and Ashcote | `rest.houses`, `rest.suits`, `rest.plots` in their own book: `lives/houses.js`, `suitors.js`, `plots.js`, begun by `lives/more.js` | what a family does not forget is one line in `GRIEF` or `GOOD` in `houses.js`; ask with `L.houses.between(p, q)`, `L.repute(p)`; its words go in `lives/words.js`; the villagers' talk of it is `blood` and `suit` in `js/village/said.js` |
| What is heard | `hearing.js`, which tells `base/nature.js` what there is round the traveller | a part offers `spots()`: where its water is heard from. Whoever hammers or chops (`act`) is heard by itself |
| When there is music, and which | `js/game/tunes.js` says where one is and how much music is welcome; `base/music.js` plays it | songs go into `music/` with `tools/songs.mjs`: see `music/README.md` |
| Being somewhere else at once: `visit`, `soar`, `sleep`, `pass` | `going.js` | |
| Title, menu, keys and buttons; the pages; news at the foot of the picture | `menu.js`, `pages.js`, `news.js` | `g.hint(line, seconds)`; whoever has something to say about how one feels pushes a function on `g.feels` |
| How it is played: the list, and what is told along the way | `ways.js`, `teach.js` | `g.teach(dt)` |
| Saving, beginning again, setting a game aside for a test | `saving.js`, with `base/keep.js` | offers `save()` and `load()` |
| When everything happens | `js/living.js`, one clock (`base/clock.js`) for the roads, the peoples of all lands, the two villages, the farms and the streets of the cities. They go by `g.date()`, and where the traveller stands makes no difference; `tools/parked.mjs` says if it does | whoever wants to know how things stand calls `g.living.advance(day)` first. Nothing in the simulation asks who is near |
| What follows from what | `base/follows.js`: one table, a deed on the left and what the others make of it on the right. Whoever changes something writes it down (`trade.note`) and stops there; each morning a place notices by itself who and what is missing | hears of deeds with `trade.ledger.on([kinds], f)`; asks `trade.quiet(node)` how much of life in the streets has stopped |
| Who lies ill | `base/sickness.js` (`trade.sickness`, saved in `trade.s.sick`): it walks with carts, guests and guards. The valley and the two villages keep their own book of it and are asked (`ails`, `catches` in `base/residents.js`) | `trade.sickness.of(node)`, `hands(node)`; `trade.dies(node, n, how)` when nobody here is to blame |
| The wood and the deer a town lives on | `js/quarry.js` (`living`), out of the felled trees and killed deer that are saved anyway | `trade.land.woods(node)`, `game(node)` |
| Who of them lives with whom, behind which door, and what each house is for | `js/lodgings.js`: households first, then a house for each. Follows from the numbers and the doors, nothing is saved | `city.lodging` (`beds`, `use`, `shops`), `js/indoors.js` furnishes the rooms from it |
| The thousand of a city who are nobody in particular | `js/thousand.js`: worked out from a number until something happens to one of them, then as real as anybody, and saved. Those who are only pictures run too: `js/panic.js` | `city.thousand`, `city.mind(p)` |
| Whoever lives in the towns of the valley, the desert and the forest | `js/countryfolk.js`: the people of `base/world.js` are those the roads know by name | through `trade.residents` |
| Who runs, hides, stares or steps in when somebody is beaten | `onlooker()` in `js/panic.js`, one rule from temper, ties and what they remember; `city.onlooks(o, who)` asks it | what a body then does is `base/brawl.js` |
| All the coin there is | `base/purses.js`, and `js/till.js` (`g.till`), which counts it every hour and finds a place for what the traveller pays to nobody or is given by nobody | moves coin with `take`, `put`, `pay`, `gives`; nobody makes any |
| Villagers and their quarrels, one `World` for each square of country | `base/world.js`, opened and put away by `base/realms.js` | changes it only through its methods (`strike`, `take`, `wrong`) |
| The sea: how high it stands, how high it runs, what is wet, and where the harbour's boats and people are at this moment | `js/coast.js` (sums), `js/sea.js` (`g.sea`), `js/harbour/`; how it looks, `base/ocean.js` and `base/ships.js`. Only the date and the weather decide, so nothing is saved | asks `level(date)`, `sea.y`, `shore(x, z)` (metres inland), `g.sea.ocean.height(x, z, bed)` |
| Who lives off the sea, in which boat, what they catch, owe and have salted, and which boats are lost | `base/ports.js` (`trade.ports.of('saltwick')`, saved in `trade.s.ports`); what is particular to Saltwick is `ports` in `js/roads.js` | `port.at(slot)`, `port.boats`, `port.stay`; the picture (`js/harbour/place.js`) and the words (`js/fromsea.js`) only look |
| What goes on carts beside grain, wood and iron; why a place is short of something | `base/carried.js` (`p.small`, `trade.carried`): any good with `goes` in `base/everyday.js` | `trade.carried.cause(node, good)` gives the deed it is dear because of |
| What is in the pot of an inn or a city's tavern | `base/kitchens.js` (`trade.kitchens.of(id)`), bought in the town it belongs to, out of its own coin | `pot()` in `js/fromsea.js` has the words |
| The people of Birchholt and Ashcote: who they are, family, wants, what they know and think of each other and of the traveller | `js/village.js`, with `lives/` and `record/` | asks `g.village`: `who`, `richest`, `sets`, `back`, `tell`, `owe`, `pay`, `keys`, `found`, `returns`, `robs`, `secrets` |
| Snares, box traps, fish traps and weirs, and what is whittled | rules in `base/traps.js`, how they look in `base/whittle.js`, whose they are and what one can do in `js/traps.js`. The traveller's are in the ledger (`made`); a hunter's or a fisherman's follow from the hut and the hour | asks `g.traps`: `line` (where those of a hut are), `round` (when they are looked at), `stands`, `haul`, `warren`, `pool`; `st.kit` is what one carries |
| Fish the traveller has caught, and how fresh they are | `js/angling.js` (`st.bag.fish`, `st.bag.fresh`); where fish swim is `g.shoals.near`, how they bite `js/life/fish.js`, the line on the water `js/life/water.js` | asks `g.angling`: `keep`, `fishes`, `spend`. Fish traps, the fire and whoever wants fish by the road use the same bag |
| An evening at one's own fire, and who came to it | `js/evening.js`; `st.book.evening`. Whoever comes is somebody who is about anyway: on the road (`trade.s.road`), on the way to a lone house (`meetings.js`), or a neighbour | asks `g.evening`: `who(x, z)`, `on` (the guest) |
| Whoever comes to that fire because of what is told of somebody on foot | `js/sent.js`: `sent(trade, x, z, day, seen)` out of what the places within two days tell (`base/tales.js`); `st.book.evening.sent` the deeds somebody has come for, `.note` and `.asked` where the traveller was asked to come | a new kind of caller is an entry in `SENT` (how they are seen, what they say, what they leave) and a line in `SORT`; nothing here knows the traveller, only what is told |
| A price on somebody's head: reading of it, giving them away, warning them, joining them, bringing them in on a rope | `js/bounties.js` (`st.book.bounties`); who is wanted, why and for how much, `base/trade.js` (`wanted`, `prices`) | plays in a browser: `node hinterland/tools/bounties.mjs` |
| Drawings of the traveller's | `js/journal.js`; `st.book.journal`: `pages`, and `given`, which hang on somebody's wall now. One is made like a photograph: what the eye sees, through `base/drawn.js`; the sheets are kept by `base/album.js` in the browser's own store | asks `g.journal`: `draw`, `keep` (one somebody gave), `read` (somebody else's pages), `hung(home)` |
| Who can draw, what they have drawn, and what hangs in the houses of the others | `js/artists.js`; `st.book.drawn`. Kept is only what it is of. `bought` says what hangs where nobody draws, worked out from the house, so nothing is saved for it | asks `g.artists`: `can`, `book`, `wall(home, who)`, `whose(…)` |
| What those drawings look like, and in whose hand | `js/gallery.js`. People are really sat on a chair for it and beasts stood on some grass (`base/studio.js`), in the game, at that moment; only places were taken in the land beforehand: `tools/drawings.mjs` takes them, `drawings/` holds them. Which places and beasts there are, and with what words: `js/views.js`. After a place has changed: `node hinterland/tools/drawings.mjs bridge`. What hangs with the rich was painted beforehand and is shared out: `js/ancestors.js`, `tools/ancestors.mjs`; so was one sheet of every view and beast for everybody else, and only a second house with the same picture gets one of its own. Painting is done while whoever plays stands still. On a wall the paper is part of the house, and the ink a film laid over it. How well somebody draws is `gifted(key)` and `handOf(key)`: children (`base/scribble.js`), most people, one in six who has it in them, and masters whom one pays (`WAYS.fine`, crossed lines), then oil. What children have left lying is `artists.scraps()`. `base/sitters.js` draws only what was never taken | asks `g.gallery`: `sheet(o, key)`, `lines(o, key)`, `known(x, z)` |
| What a court and a rich house have on their walls: themselves in oil, those before them, woven wool | `js/artists.js`: `reigning(city)` from `trade.court`, `wealthy(kin, …)`; painted by `gallery.js` (`o.kind` `'state'`, `'woven'`). How much a house makes of itself is `who.pomp`, 0 to 1, set in `js/indoors.js` from the court's `fashion.s.pomp` or from means | nobody is a painter by trade |
| Maps on paper, and who draws one for the traveller | `js/papermaps.js`; `st.book.maps`: a few numbers each. `base/scrawl.js` draws one from what `js/atlas.js` knows, wrong by as much as whoever drew it is | `g.papermaps.of(person, world, at)` gives the map somebody would draw |
| Hides and feathers: what an animal leaves besides its meat, how it is dried, who pays for it | `js/skins.js` (`st.bag.skins`, `st.bag.plumes`) | asks `g.skins`: `take`, `has`, `worth`, `sales`. The market, the evening fire and the pages use the same |
| The traveller's dog: where one comes from, what it smells, follows and growls at | `js/hound.js`; the dog itself is one of the animals of `js/keeping.js`, and walks where `b.job` sends it (`base/farmyard.js`) | asks `g.hound`: `dog`, `reach(b, p)`, `fed` |
| Horses: wild herds, whose each one is, those that ride from town to town, one that is tied or has lost its rider | `base/horses.js` (`trade.horses`, saved in `trade.s.horses`), a quarter of an hour at a time, whether anybody looks or not; where wild ones can live, `js/ranges.js`, worked out from the land; what people make of an empty saddle, `base/follows.js` | asks `trade.horses`: `where(h, day)`, `of(owner)`, `in(herd)`; does something through `catches`, `ties`, `leads`, `rides`, `drops`, `shuts`, `riderless` |
| Horses near by and under the traveller: the herd that looks up, the rope, the paddock, being thrown, riding, striking from the saddle, bags and tracks | `js/horses.js` (`st.book.ridden`, `.saddles`, `.knots`); bodies drawn by `g.yard`; how high a rider sits, `one.mount`, asked by `base/fight.js` and `base/traveller.js` | asks `g.horses`: `on`, `led`, `lift`, `seat(p)`. Look at all of it: `node hinterland/tools/horses.mjs` |
| Small things that come to one person: a goose that stays, somebody's ring, a certain cousin, a saying | `base/happens.js` (`trade.happens`): for each kind when it fits, what one can do about it and what goes on from there; the traveller's own are in `st.book.happens`. How the traveller meets them is `js/happens.js` (an errand kind, `g.happens`), what is said is `js/happenwords.js` | adds a kind to `KINDS`, an animal to `CREATURES`, a thing to `THINGS`, and its words; what the others make of a deed is a line in `AFTER` there |
| Small things that nobody has thought of | `base/oddly.js`, the kind `odd` of `base/happens.js`: `MATTERS` (what there is), `TURNS` (what can be the matter), `ANSWERS` (what one can do), `GOES` (what comes of how it was left). Read some hundred of them after a change: `node hinterland/tools/odd.mjs 2 1 2 3` | adds a line to one of the four, which asks what a thing is like and never which it is; its words stand beside it and are used by the book, by people and by the traveller's page |
| Meetings on the road: a plea that may be a trap, a warning with a deadline, old people who rob one, a letter on the dead | `base/encounters.js`: kinds of happening with `road: true`, each from a deed or a want that is so in the land; what comes of them is `AFTER_ROAD` there, how they are told `toldOf`. How they come up to the traveller is `js/encounters.js` (`g.encounters`), what is said `js/roadwords.js`, what they call out and say when they go `js/roadcries.js`. Read them: `node hinterland/tools/met.mjs 2 1 2 3`; meet them: `LOOK=folder node hinterland/tools/encounters.mjs [plea\|trap\|letter\|...]` | adds a kind to `ROAD`, its words to `ROADS` and its own first and last line to `CRIES`; a meeting needs a cause in the world, or it does not come |
| More of them, 26, each a situation of its own (a door without a house, a robber nobody will have, a wedding without the one it is for), and the six there is only one of in a land (a ruler in somebody else's coat, a soldier nobody told about the peace, three questions at a rope, somebody with your name, a dog by its master, three with a rope) | `base/wayside.js` and `base/specials.js` put theirs into `ROAD`; what is said is in `js/waysidewords.js` and `js/specialwords.js`. To the traveller no kind comes twice (`once` in `st.book.happens`, `H.mine.once`); when all have been there are no more | writes another one: `fits`, `ways`, `after`, `told` in one place, its words in the other. `call` says how they stand there: `waits`, `n`, `thing`, `act`, `lies`, `skin`, `child` |
| Meetings on the road that nobody has written, two of three the traveller has | `base/waymade.js` puts them together from the book of deeds and has their words beside it. Read them: `node hinterland/tools/waymade.mjs [how many] [seed] [days]` | adds a line to `FACTS` and people come because of that deed; a role, a want or a secret goes with all the others that fit it |
| Animals that walk with somebody on no rope, and the wolf that was brought up by hand | `js/beside.js` (`put`, `b.with`, `b.job`), drawn through `guests` of `base/farmyard.js` and `base/rovers.js`; `js/wolf.js`: `st.book.wolves` | asks `g.happens.wolves`: `grown`, `feared(place)` |
| How much people have taken from the land round where they live (trees, firewood, mushrooms, game): one rule for a farm, a village, the huts outside a gate and a city | `base/gathered.js`, worked out from who lives where, so nothing is saved; who lives where, `gathered` in `js/map.js`, and the huts, `js/outsideview.js` | `gathered.at(x, z)`, 0 where nobody goes to 1 where nothing is left: asked by the ground (`js/map.js`), trees and undergrowth (`js/grows.js`), what lies about (`js/game/country.js`), stumps (`js/outskirts.js`) and deer (`js/deer.js`) |
| The cathedral of Hartholm: who built which part and when, for which belief, at what hour they pray, and whom the statues before it show | `js/monuments.js`, worked out from the seed and from who has ruled since, so nothing is saved; drawing, who comes to pray and what can be read, `js/minster.js`; its ground, `CATHEDRAL` in `js/city.js`; how it looks, `base/great.js`, `great-past.js`, `light.js`, `statues.js` |
| Deer: where they live, how long they can run, who hunts them | figures and their sources in `base/breath.js`, tracks in `base/trail.js`, packs in `base/chase.js`, nets and edges in `base/drive.js`, numbers over the years in `base/stock.js`, what the deer do in `base/beasts.js`; `js/deer.js` (`herdAt`, `squares`), `js/quarry.js` (the traveller's hunt), `js/hunts.js` (somebody else's), `js/drives.js` (several people, and all nets). Only `st.book.deer` (killed), `st.book.drives` and the traveller's nets are saved | asks `g.quarry.state`, `g.hunts.start({ seed, kind: 'run', 'net' or 'cliff' })` and `g.hunts.on`, `g.drives.party` |
| Where Birchholt and Ashcote bury their dead, who visits whom, and the church: whose it is, how well it is kept | `lives/graves.js`; drawing, where people stand and what the traveller can do, `js/churchyard.js`; the ground, `js/lone.js` (`churchyards`, `hallowed`); how it looks, `base/graves.js` | asks `g.village.L.graves`: `yard(place)`, `of(place)`, `honours` |
| The four feast days of Birchholt and Ashcote: when, what is put by, how it goes and what is left of it | `lives/feasts.js`; tables, fire, who sits where and what the traveller can do, `js/feastday.js` | asks `g.village.L.feasts`: `coming(place)`, `today(place)`, `glad(place)` |
| Where people have fought, and what is left of it | `js/fields.js` (`st.book.fields`), from the deeds `fight` and `robbed` in the ledger; how it looks, `base/graves.js`; how fast it goes, `base/wear.js` | asks `g.fields`: `s.list`, `name(o)`, `marks` |
| Who has died where somebody saw it, who comes for them, and what is left of those nobody comes for | `js/fallen.js` (`worlds().fallen` in the save: `lying`, `graves`, `grounds`); how they are drawn and dragged, `base/laid.js`; when they are bones, `skeleton` in `base/graves.js` | nothing: whoever dies through `People.lie` is seen to. Asks `g.fallen`: `unburied(o, r)`, `holds(x, z)`, `fresh` |
| Blood on the ground, limbs and weapons that lie about, and who clears them away | `js/clearing.js` (`worlds().stains` in the save: the patches; what lies about is not kept); the patches, `base/stains.js`; the pieces, `people.pieces` in `base/pieces.js`; going there and back, `people.errands` in `base/errands.js` | `g.stage.stains.add(x, z, r)`: metres |
| Whoever lives in the wood and makes medicine: who it is, their stores, whom they treat | `lives/healer.js`; body, day, what grows and what the traveller can do, `js/healer.js`; the hut, `js/lone.js` and `healer` in `base/cabins.js` | asks `g.healing`: `id`, `mine` (what the traveller has picked and carries), `drink`; `g.village.L.healer`: `standing`, `becomes`, `treats` |
| What is known against whoever is playing, judgement, banishment and the way back | rules in `base/law.js`; Birchholt and Ashcote `lives/law.js`; what the traveller sees and says, and both cities (`st.book.law`), `js/law.js` | asks `g.law`: `banished`, `bars(city)`, `trial(side)`, `notes`; a judge at court is asked for with `trade.court?.(side)?.holder?.('judge')` |
| Those who were sent away, at their fires | who and why, `lives/law.js`; bodies, day and words, `js/outcasts.js` | asks `g.outcasts`: `camps`, `glade` (where a new fire may be) |
| The animals people keep: whose each one is, those that have got out, and those the traveller has | `js/keeping.js`; those in the pens of homesteads, in the walled pastures of hamlets and in city stables, `js/pens.js`; strays in the village pound, `#pound` there; for Birchholt and Ashcote `js/village/stock.js` with `lives/animals.js`, for everybody else `base/herds.js` | asks `g.yard`: `find`, `card`, `fate`, `take`, `lead`, `put`, `stray`, `home`, `mark`, `makes` |
| Donkeys and carts for the loads in the cities | `js/haulage.js`; what is sent where, `base/workshops.js` | anybody may add to `g.haulage.who`; `has(id)` says whether a donkey is with them. For the roads, `g.yard.teams` |
| How many live in each of the towns on the trade roads, their food, houses, hunger and whose they are | `s.nodes` in `base/trade.js`, always | near it, the same numbers are what `base/world.js` shows and changes (`book()` in trade.js, `share()` in world.js): whoever is killed, comes or goes in the street is written there, and there are as many people to meet as it says. Birchholt and Ashcote are counted by `js/village.js`, which writes them in |
| Carts, gangs, garrisons, rulers, wars | `base/trade.js`, one `Trade` for the whole map | the same (`hit`, `settle`, `plunder`, `fell`) |
| The court of each city: its great houses, who has which post, who is really obeyed, who comes next | `base/court.js`, one `Court` for each side (`trade.court(side)`, saved in `trade.s.sides[side].court`); their bodies, voices and what the traveller can do with them, `js/court.js` (`city.hall`) | asks `holder(post)`, `regent`, `ruler`, `power()`, `will(post)`, `c.reigns`; a new backer goes into `c.backers`; what a ruler does to their own people goes through `wronged()`, the only place where it becomes numbers, and `dares()` says whether anybody has had enough. `city.hunts()`: whether a city's guards go after whoever is playing |
| How loved somebody at a court is | `base/dear.js`, `court.dear.of(p)`, for whoever rules it is `c.trust`; changed only by `moved` and `fed` | nobody keeps a second number for it |
| Who is talked round and through whom, alms, the city's daily bread, crowds that are not about a death | `base/softly.js`, one `Softly` for each `Court` (`court.soft`, saved in its `c.soft`; a crowd in `c.riot`); its two bodies and what they say, `js/salon.js`, with `js/court.js` | asks `s.plea`, `chain()`, `giver`, `mate`; whoever plays the ruler decides with `yields()`, `denies()`, `gives()`, `stops()`, `calms(how)` (`js/life/king.js`); an outsider puts it into somebody's head with `starts(p, what)` |
| What happened to somebody, and what they fear, long for and are sorry about because of it | `base/memory.js` (`trade.lives`, saved in `trade.s.lives`); those in the wild, and in the cities whoever the traveller struck or who saw it; Birchholt and Ashcote are weighed from their own book by `lives/marked.js`, which `trade.lives` asks. What somebody has lost for good (a limb, an eye, a scar): `lost(id)`, written by `maimed`. What they have learned to do: `knows(id)` | `happened(…)`, once for each thing that happens; nobody keeps a list of feelings of their own |
| Who "somebody from there" is, when anything in the trade of the map needs one (who asks, who hides grain, who goes to live in the wild), and what is in their house | `base/residents.js` (`trade.residents`), told by `js/residents.js`: the two villages, the homesteads, the street of each city. It keeps nothing, it only looks. Elsewhere `base/folk.js` makes up a few |
| Who lives before the gates of a city | `base/gatefolk.js` (`trade.gates`): households by name, among those `outside(id)` in `base/trade.js` only counts. `js/gatefolk.js` gives them a hut and a day, `js/loners.js` draws them |
| Messenger birds | `base/pigeons.js` (`trade.lofts`) says which bird is where and what it carries; `js/pigeons.js` has the keeper of each city (one of the thousand, body `KEEPER`), the flock at the loft and the single birds in the sky. The loft is a gap between houses of the kind `loft` (`js/gaps.js`, `yard`) | shoot one through `g.pigeons`, like any other beast |
| Letters | `base/letters.js` (`trade.lofts[side].post`) says which letters there are, what they said before and say now, who pays or squeezes the keeper, and how it comes out; `js/letters.js` has their words, talking to the keeper and the work at the loft; `js/life/keeper.js` is a life that begins there | a new kind of letter: write it there, give it words in `spoken`, and what the place makes of it a line in `LETTERS`, `base/follows.js` |
| Who learns a trade | Streets: `js/street/apprentices.js`. Tavern and smithy: `base/pupils.js`. Villages: `lives/learning.js`. What somebody knows is in one place, `trade.lives.knows(id)`, and goes with them; the villages keep theirs in `rest.learning` and hand it over when somebody leaves | three ways to learn, one book of what is known |
| Tanners, and who waits at the gate for work | `base/gatefolk.js`: `h.pits`, `h.took`, `h.known`, `edge.asked` | the pits are drawn by `base/tannery.js`, placed by `js/outside.js` |
| Who goes from village to village on their own account | `base/pedlars.js` (`trade.pedlars`), a dozen lines of plain data for each | `js/wayfarers.js` draws them on the road and says what one can buy; `js/customs/strangers.js` has where they stand in a village, who comes to look, when, and what everybody says |
| What some of a city's thousand do at their own hours | `js/cityday.js` (`city.hours`): a list of stretches for each of them, by the clock and not by `SLOT` | `js/bearers.js`: water, morning and evening. `js/urchins.js`: the crier, and what children do for a coin. A new sort of either is a class with `has(m, date)` |
| Coin | `base/purses.js` (`trade.purses`) for a place, and each household for itself: homesteads and the city's street are paid out of the purse of the place and spend into it. The two villages keep a book of their own (`lives/`), in which coin only changes hands |
| Whoever has left one place for another | `trade.s.road` (`base/residents.js`), until somebody takes them in. Their memories go with them (`becomes()` in `base/memory.js`) |
| Who has been struck, and who saw it | `trade.lives`, told by `js/minds.js` for cities, homesteads, lone houses, the road, the wild, the people before the gates |
| Where somebody is at an hour of the day | Whoever writes their day as a list, and `base/daily.js` plays it: farms, lone houses, the healer, the lads, the people before the gates, outcasts. Camps in the wild (`base/campday.js`) and the crowd of a city (`where` in `js/city.js`), who go on without a break and make up for lost time, have their own |
| What somebody says to the traveller | `talk` in `js/minds.js` keeps the order, the same everywhere: what was done to them or before their eyes, what they know of whoever is played (`js/life.js`), then their own |
| People who live in the wild: which bands there are, what they have come to believe and do | `base/bands.js` (`trade.bands`, saved in `trade.s.bands`) | the same (`of`, `takeIn`, `leaves`) |
| Which way of living a band has come to, and so its camp, clothes and walk | `b.wet` in `base/bands.js` (they live by still water, `set.wet` in `js/roads.js`); `b.style` and `b.shore`, set once by `js/wild.js` from `style()` of `base/camps.js` | a new way of living needs a reason in the land or in what happened to them that `style()` can be given; then `base/works.js` draws the camp and `clad()` dresses them |
| What has happened to a band, and how it has settled what every group has to settle (who decides, whose things are whose, what is done to strangers, to the beaten, to whoever does wrong, how they eat, dress, bury, what is not said) | `base/folkways.js`, on the band as `b.folk`; what it values is `b.folk.admire`, whom it keeps `b.folk.kept`, what it goes to war for or looks for `b.seeks` and its own deeds | `tells(b)` for words, `F.says[question].is` for one answer. A new happening is a line in `HAPS`, a new answer one in `ASKS`, each with what speaks for it; never a new people. `hinterland/tools/peoples.mjs` runs many worlds and lists the bands that are least like the others |
| What a people is known by: the one thing all of them wear, the evening they keep, what they do for a village | `b.folk.badge` (kinds in `BADGES`), `b.ways.rite` with `b.ways.own`, `b.folk.known` (kinds in `SERVES`), all in `base/folkways.js`; `b.folk.rose` for those who were kept and freed themselves | worn: `attired()` in `base/camps.js` with a piece of `base/finery.js`; in the camp: `customs()` there; the evening: `rite()` in `js/gathering.js`. Any band that comes to it gets it, and one takes it from another when they meet |
| Whoever lives out there alone, whom they have with them, their children, who grew up there and what is handed on | `base/hermits.js`, on a band like any other in `trade.s.bands`: `b.first` { i, n, since, dead } says whom it began with, `with` on two people that they live together, `b.young`. Fewer than `SMALL` have `PLACES` of their own beside the bands | `joins`, `grown`, `dies` there; what one alone may settle is `ALONE` in `base/folkways.js`; what they do every day is the question `days`: done in `base/campday.js` (`P.habit`), drawn in `base/daymarks.js`, joined in through `HABITS` in `js/wild.js` |
| What stands at the camp of those who do something for a village | `base/services.js`, one entry for each of `SERVES` | `customs()` in `base/camps.js` draws it |
| What a band is going to do to somebody, and at which hour | `b.due` (`due()` and `done()` in `base/folkways.js`): settled one day, carried out the next whether or not anybody is there | `js/reckoning.js` plays it in front of whoever is at the camp and lets them take part; whoever changes how it ends calls `done(b, { spared, fled, by })` |
| The one who goes out alone at night with a claw of iron | `base/prowls.js` (`b.claw`); `js/prowling.js` for as long as somebody is near enough to see it | `strikes`, `glimpsed`, `caught` |
| What is thought about something nobody has seen properly | `base/legends.js` (`LOOKS`: what may grow out of what), as `looks` on a deed, and from there in `base/tales.js` | any deed may have `looks`; it needs no more to become a legend |
| What they do all day: who hunts, scouts, scrapes, sews, fetches and keeps watch, and what is carried from one to the next | `base/campday.js`, worked out anew each day; what comes of it (`racks`, `hides`, `wood`, `young`, a man's `made`) is on the band in `base/bands.js` | `g.wild.plan(b, day)`, then `at(P, id, u)` and `yardAt(P, b, u)` |
| Their fires as someone finds them, and living as one of them (`st.savage`) | `js/wild.js`; the course of a night in `js/gathering.js` | asks `g.wild`: `best`, `cards`, `direct` (for films); `g.village.wild()` may hand over cards of its own |
| Milk and cheese of a homestead, and its household work: washing days, the line, the dairy, churning, spinning | `js/homesteads/dairy.js` (numbers, in `h.milk` and `h.cheese`), `js/homesteads/chores.js` (who does it when, and how it looks at that hour) | `days.js` asks `morning` and `chore`; the farm people's milking should follow `milk(o, h, day)` |
| The homesteads: which families there are, their gardens, stores and coin, and a plot the traveller rents | `js/homesteads.js`, with `js/homesteads/life.js` | asks `g.farms`: `has`, `take`, `give`, `pens` |
| The households of the two streets in `LIVED` (Meridian inside the first gate, the middle of Hartholm's grown quarter): who they are, whose door it is, work, coin, debts, what is ordered, sold and thrown into the gutter | `js/street/rules.js`, for `js/city.js` | asks `g.cities[n].street`: `owner(i)` for a door's number, `street.houses`; changes it only through its methods (`struck`, `sell`, `give`, `takes`, `brings`) |
| What is told of a named person beyond the place where it happened | `js/wordof.js`: out of what the streets and the two villages write down for themselves into the one ledger (`kind: 'word of'`) | a line in `STREET` or `VILLAGE`, and one in `TALES` |
| What is told of a deed in a place, which need not be what happened; and the name a place has for somebody it does not know | `base/tales.js` in `trade.s.tales`: each place keeps a few, the weighty and the new, as the number of the deed and what it has wrong about it; a party takes two along and may get a name, a number or the place wrong; where two ways meet, the one more have heard stays; the seat of a side hears by bird how it was. The third deed done in the same way (`manner`) by nobody knows whom makes a deed `figure` with a name from `CALLED` | whoever lets somebody speak of what happened asks `trade.tales.around(x, z, test)` and not the ledger; `heardAs(t, name)` says where they have it from, `t.as` whose doing they say it was. A new way of doing things is a line in `WAYS`, `manner` and `CALLED`, and its words under `figure` in `js/told.js`. Only the ledger knows how it was |
| What was stolen on those streets, who saw it, who is thought to have done it, and what the city's judge decided | `trade.cases[city]` (`base/cases.js`); who is tempted, `js/street/thefts.js` | `done(…)`, for anybody who takes something in a city |
| Thieves on those streets who have found each other, if there are any: who, their box, their work, what they have to do with whoever is playing | the street's own state (`s.guild`, `s.did`), `js/street/guild.js`; how one meets them and what is said, `js/guild.js` | asks `street.guild`: `has(id)`, `on`, `held()`, `work()`. Something new to ask of whoever is playing is one kind in `work()`, and only what is really so |
| Creeping, and what whoever is playing takes from purses and rooms in a city | `js/thieving.js` (`st.book.thieving`); who hears and sees it, `base/unheard.js` | clothes that are quieter: `hush` in `js/wares.js`; a new place where things are kept: `CHESTS` |
| What goes on between the people of those streets: things that change hands, what gives way, who is not at home, who hears of it and thinks of the wrong one | `js/street/stories.js`, the rules of `lives/` with the street's own people, coin and judge; kept in the street's state (`s.stories`), with grudges and thanks in `trade.lives` | a new kind of happening goes into `lives/`; what the road hears of it, `STORIES` in `js/wordof.js` |
| The courthouse, the hall, the record house: who waits for the judge behind a door, what the doors of a street decide, which paper is false | `js/street/offices.js` (`s.offices`; only what is wrong with a paper is kept, the debts, doors and judgements are the papers); which doors these houses have, `js/lodgings.js` (`offices`); who works there, `js/desks.js` | what one meets and can do there, `js/offices.js` |
| Letters of people who are nobody in particular, and the coin in them | `base/mail.js` (`trade.mail`, saved in `trade.s.mail`): in the box, on a cart, or lost with it | `trade.mail.write(…)`; one carried by whoever is playing is in `st.book.mail` |
| Who learns what from whom on those streets | `p.learns` of a person of the street, in `js/street/apprentices.js`; how well they know it: `trade.lives.knows(id)` | a new trade that takes years to learn: `teaches(h)` in `js/street/rules.js` |
| The stores of a city's tavern, brewhouse, smithy and stable, and every load on its way to them; who owes whom at the dice | `base/workshops.js` and `base/tavern.js`, one `Works` for each city in `base/trade.js` (`trade.works`) | asks `city.places.works`: `wants`, `send`, `arrive`, `bring`, `buy`, `sell`; `own = true` if somebody else carries everything |
| Where those buildings stand, who is in them at what hour, the fights in the tavern | `js/places.js`, one `Places` for each city (`city.places`); the counter and the dice, `js/game/inn.js` | asks `city.places`: `inside`, `front`, `gossip`; and `g.stables.pens()` for every stall of both cities |
| The pub with three seats, and what is behind it of an evening | nobody saves it: `js/clubs.js`, one `Clubs` for each city (`city.clubs`), picks who belongs to it from the city's people and the world's seed; `base/backroom.js` builds it | `js/city.js` asks it where its people are, taking asks for its hands, `g.vale.rooms` keeps the room behind. Look: `node hinterland/tools/clubs.mjs` |
| The inns beside the road: where they stand | `js/crossings.js`, found once by `net()` in `js/roads.js`: from how many ways to a city pass each point of the net, fresh water, level ground, and which fisherman or hunter lives near (`gives`), by `base/worth.js`. How its houses stand is `plan`, from `base/innplan.js` | asks `swept`, `lodged` for the ground |
| What an inn has, owes and earns; the landlady, her guards; the beds of tonight | `base/inns.js` (`trade.inns`, saved in `trade.s.inns`) | asks `trade.inns.near(x, z, far)`, takes a bed with `inn.bed(kind, purse)` |
| Its houses, who is where at what hour, what can be bought and done there | `js/wayside.js` (`g.wayside`), a `Places` with four houses | `stay(p, day)` gives a party of the trade its place in the yard |
| What happens at an inn when it snows | `base/snowed.js`, in the inn's own `w.storm`; what happened to whom goes into `trade.lives` with `facts`, for telling | `js/yarns.js` turns one moment into a sentence and makes up nothing; `Lodge.spoken` is what the room hears |
| What the inside of a home looks like | nobody saves it: `base/household.js` arranges it from who lives there and the house's number, `base/chambers.js` divides it into rooms, `base/within.js` builds them when somebody opens the door; the castle's rooms are `js/palace.js` | `js/indoors.js` says which houses there are and who lives in them, and asks the cities, `g.village`, the homesteads and the ledger; walking and taking ask `g.indoors`. How alike homes are: `tools/alike.mjs`, `tests/alike.test.mjs` |
| How long ago the traveller ate and slept, how cold and wet they are, and who has had them in | `st.wants`; the rules are `base/wants.js`: how it runs down, what it does, how good a night was, who asks a stranger in | `js/wants.js` (`g.wants`): whatever feeds somebody calls `eats(n, hot)`, going to bed calls `sleeps`; the walk asks `legs`, the fight `arms` and `mends`, an innkeeper `seen`. Nothing else keeps a hunger of its own |
| What somebody has set down in their own cabin, what is in its chest, and who was at it | on what was built, in the ledger: `o.has` (pieces, where they stand, what a chest `holds`) and `o.lost` (who took what, whether it is known, asked for, brought back); the rules are `base/ownroom.js`: where a piece fits, how much a chest holds, who is tempted | `js/ownroom.js` makes, moves and uses the pieces (`hands`, `takes`, `sets`) and lives a cabin's day while nobody is there (`dawn`, called by `js/craft.js`); `js/indoors.js` asks `g.ownroom.plan` what stands in it. A new piece is one line in `PIECES` and what it is good for, one line in `hands` |
| What a house remembers, whoever lives in it now | `base/dwelt.js`; the book is in the street's `s.past`, in `rest.dwelt` of the two villages and in `s.at[id].past` of a homestead. A farmhouse outlives its family: `A.empty` in `js/homesteads/life.js`, two years until it has fallen in |
| How one gets from one place to another | `base/easiest.js` searches, for everybody. Along the roads `trade.route`; across country `js/lead.js`, which goes into a city through a gate and by its streets; in a city `site.net` (`base/net.js`) and `site.leave`; in a hamlet `way` in `js/homesteads/bounds.js`; in a cave `under.way` |
| What stands round a house, and who had it before | nobody saves it: `base/tenure.js` works it out from the house's age and who lives there now (`js/dweller.js`, the same answer the rooms get), `base/belongings.js` draws it | `js/yards.js` for a house, `hands` there to look at a thing; a past made elsewhere has the same form |
| Carts that were robbed, and what becomes of them | `js/wrecks.js`, run by the days of `base/trade.js`; who comes for one while the traveller looks, `js/salvage.js`; the rules of time, `base/salvage.js` | `g.roads.wrecks.leave(x, z)`; a story that needs one says so with `wreck()` |
| What lies about and is worth having | `base/lies.js` (`trade.lies`): what fell off a wagon, what the dead had on them, a cart without people, what the traveller puts down. How it looks and who is seen coming, `js/lying.js` | leaves something with `trade.lies.leave(x, z, { goods, coin, arms, cart, of, from })` and stops there; whose it is, when it is abandoned and when taking it is theft is decided in that one file |
| What a dead household of the city’s street leaves | `#ends`, `#opens` and `s.sealed` in `js/street/rules.js`: family, an apprentice, debts, six days under seal, the ruler | |
| What must never be forgotten | `base/ledger.js` (`st.book`) | `note()` |

`js/lands.js` has to be loaded before any of the four games: it is the first import in `main.js`.

## The living world

- Roads wind like old footpaths: `base/winding.js` finds the easiest way over the ground, round old trees, thick wood, ruins and water, and later roads join
  earlier ones. Only the kings' roads are fairly straight. Where one crosses a brook there is a small bridge, no two alike (`js/bridges.js`, drawn by `base/spans.js`), but for
  the two fords nearest Hartholm, which are the traveller's to bridge. `deck(x, z, y)` there gives the height of boards or a bridge over the ground. In some bends lies a small wet hollow
  (`bogOf` in `weald/js/shire.js`): carts go round it, people on foot go through on planks (`net().cuts`). Whoever walks over open ground goes by `stroll()` or `stray()`, never along a ruler.
- Whoever is seen walking steps round trunks and rocks: `base/aside.js`, which `People` in `base/people.js` asks for everybody near, in a fight too. What stands in the way
  is `stage.inWay` in `js/game/country.js`. A band with somewhere to be (`goal` in `base/trade.js`) takes the way `js/lead.js` finds, by the road where that is quicker: on one they make
  1.2 of their pace, in the wood 0.8. It is looked for only when somebody is near enough to see them.
- And they weave through each other: `base/weave.js`, only in how they are drawn, up to 1.5 m beside their place by the hour. `stage.others` in `js/game/country.js` says who else is about
  (the traveller, donkeys, carts, the people of other parts). The packed street under "Try the fighting" is `js/throngs.js`; `tools/weave.mjs` measures how straight everybody walks and how often
  through somebody. Whoever must be on their exact spot while they move has `exact: true`.
- A crowd that reacts (`base/stir.js`): Push (C), or bare fists, in any street; 'Walk in a packed street' under "Try the fighting" is the place to see it. Nothing of it is scripted: what comes of a shove follows
  from how bold those people are, who is fond of whom, and who stands near. `tests/stir.test.mjs`.
- Soldiers in a street: `js/column.js` says where each of a column is (closer together where it is narrow, fewer abreast where it is narrower), and whoever has one pushes it on `g.marches`,
  a function that gives `[column.march(metres)]`; everybody in every part then makes way by `base/makeway.js`. `most` is how many go abreast where there is room, and `bears` who carries a standard (`base/standards.js`). `cheer` and `hard` are its mood: a triumph, a show of force, a riot put down.
- A search from door to door is a plan (`js/search.js`), made once when it is ordered from a list of houses and how each will end: who is where at any second is looked up, and `passed(a, b)` says
  what has happened, for the world to remember. A house not yet reached can still be changed. `js/sweep.js` draws one, only where somebody is near. To see all this: the triumph, the show of force and
  the search under "Try the fighting" (`js/throngs.js`, `js/raided.js`); `tools/film.mjs soldiers live=1`; `tests/soldiers.test.mjs`.
- A city has its hours. Before sunrise is over and again towards evening some forty people with yokes carry water from the fountains, the wells and from outside the gates to the doors that can pay
  (`js/bearers.js`); twice a day a crier rings on the market and reads what really stands on the boards, and children who have listened run off and repeat it for tips (`js/urchins.js`). Others run errands,
  sweep, turn a spit, sell fruit or beg, and from late afternoon they play. `SAY=1 node hinterland/tests/hours.test.mjs` prints how many do what.
- Somebody comes through the villages now and then who belongs nowhere (`base/pedlars.js`, `js/customs/strangers.js`): about every fifth day a village has one. The painted wagon lets down its side as a
  stage three times a day. What is in the bottle is chalk, honey, ditchwater, lead or, with one or two of them, willow bark that really helps. `base/climate.js` says whether the prophet was right.
- `js/roads.js` turns the villages, farms, two cities and their roads into one net; `base/trade.js` runs everything on it, player or no player:
  carts, robbers, patrols, hunters, hunger, loyalty, armouries, rulers and commanders, wars. It is plain numbers and advances by days at once.
- `js/wayfarers.js` gives bodies to whoever of that is near, and hands back what is done to them. Also whoever hides in the deep forest.
- What a hamlet's ground looks like grows by itself, once, when somebody first comes near. `js/homesteads/bounds.js` (`grown(o)`): people walk from the green to
  their doors, fields and pastures the easiest way there is, then each family clears outwards until it meets a neighbour, a lane, an older track, water or ground too
  steep. `way(o, a, b)` there is how anybody gets about: through gates and along lanes, never over a wall. `yard.js` (`yards(o)`) says what kind of boundary stands where,
  which trees are its posts, and where barn, shed, bees, hens and dung heap have room; `farmyard.js` draws all that with `base/bounds.js` and `base/barns.js`.
  `spots.js` is the only one that whoever fills the day (`days.js`, `work.js`) has to ask. `g.farms.closes(r)` gives the pastures near by: line, gates, and what is in the way inside.
- What is left lying becomes part of the place, or of somebody's house. About a third of it near houses, and most of it where few people pass, stays for good: it sinks in,
  gets moss and ferns, and after a year and a half a cart has a birch growing up through it (in the sand it is half buried instead). The same one is always in the same place.
  The rest is fetched: near houses within days, along a busy road within weeks (`base/salvage.js`). A robbed cart is picked over once and then, about every third time, stays too
  (`stays` in the ledger; no two within 80 m, at most 60). Far away that is a sum, and the wood goes to the nearest place. Near the traveller nothing changes while it is in
  sight unless somebody walks up, chops it and carries it home (`js/salvage.js`). For some days after, more of that place's houses have a wagon's boards, a wheel or a bench made
  of a tailboard against the wall (`REUSED` in `base/leftovers.js`). What nobody has a use for lies on the rubbish heap at the edge of each village and homestead
  (`js/middens.js`), which grows through the year and is spread on the fields in spring. What somebody made with care is never fetched: only the kinds in `SORT` are.
- `js/homesteads.js` is every farm of that net: a green with a well, and round it up to seven families, each with a house, six garden beds and a pen, and a
  strip in the fields beyond. Five are a landlord's estate (`ESTATES` in `js/roads.js`): a hall, whole fields, cottages, and a coin a day. How many people
  there are, and their corn, is `base/trade.js`'s; `js/homesteads/life.js` gives the same number names, ages, houses, gardens, stores and coin, and says
  who comes, goes, is born or builds next door. A place with five houses gets a name. `steading.js` says where it all lies and how the ground is there
  (`settle` is called once, by `net()`), `days.js` where somebody is at any hour, `look.js` how it looks, `said.js` what they say.
  What the traveller grows or buys is in `st.bag.goods`, by the names in `base/garden.js`.
- `js/street/` is one street of Meridian, r 186 from the first gate to the next ramp: 27 doors and about 80 people instead of the numbers that lived there.
  One is `seat`, `key`, `tenant`, `hand` or `doorless` by whose door it is, never by birth, and it shows in clothes, at the door and in who steps aside.
  Each night everybody's next day is laid out as stretches of place and time, then it takes its course: the baker bakes what porters carried from
  the granary, hawkers sell what he baked, the raker rakes when the street's chest can pay. Every other day there is a market; on the day the
  wall-penny is counted no stall may stand before noon, and while the city musters or mourns none at all. Whoever is seven weeks behind with the rent sits
  by the gate, and says how it came to that. Pots are emptied from an upper window or the step, most in the morning and from the
  poorer houses, after a shout (`slops.js`: passers-by get clear, whoever plays may not); houses with money have a pit, which the raker carts away before dawn for a penny. `rules.js` is plain numbers, `pack.js` how they are saved, `said.js` words, `look.js` what is seen besides people, `street.js` the joints to the city.
  Whoever is behind with the rent though fit to work turns to other work once a week (`#work()`), or the household leaves; there is one raker, and the baker bakes
  what was sold the day before. So about one family in twenty is without a door, and each of them can say why.
  What they wear follows from trade, rank and household (`base/clothes.js`), and what they carry is held as `base/uses.js` says. Early in the morning porters with
  nothing to do take over loads for the tavern, the smithy and the stable from the city's own carriers (`places.wants()`), each with a donkey (`hauls()` in
  `street.js`, drawn by `js/haulage.js`); what they leave, the carriers bring as before. Where `fabric.open().squares` names little squares, the stalls stand there.
  Another street is one more line in `LIVED` in `js/city.js`. The second is the middle street of Hartholm's grown quarter with the alleys off it, some 75 to 100
  doors. There houses come and go: `moved()` tells the rules which, and whoever lost theirs is out on the street with the reason. The other way round
  `tells(i)` is what `quarter.owner` asks: too many heads get a floor more, a trade a shed, a rich owner pulls the house down for a better one, and a
  house nobody has lived in for twelve days is given up.
- Each city has a tavern, a smithy and a stable to walk into (`js/places.js`; the buildings are in `base/hall.js`). They work: grain becomes beer, iron and
  charcoal become tools and arms, hay is eaten. What runs low is sent for, and one of the city's carriers brings it. Without beer nobody drinks, without
  charcoal the forge is cold, and the smith sells only what has been made. Of an evening 24 regulars come and go; the dice are played for coin they
  have, whoever can't pay owes it, and a fight starts over a debt, a cheat, an old grudge or too much beer, with fists, until one is down. The bell
  at dusk shuts the tavern. People tell only what has happened. The city's people 700 to 728 are staff and regulars.
- A ruler who strikes their own people (`wronged`, `dares`) is not a criminal in their own city. Whoever is struck gives way, one in three fights back when it
  is their life, the others look on. The commander or the chamberlain finds an excuse, which is believed less each time; fear passes in days and what was done in a
  season; somebody who has had enough asks round first, which can be heard, and does it when enough of the court would stand with them. No number of blows is fixed.
- Each city has a court (`base/court.js`): commander, treasurer, keeper of the granary, chamberlain, judge and warden of the roads, one person each, out of a
  few great houses with children, ties, grudges and coin. Each post has something in its hands that is there anyway: the guard's pay, the tax, the bread,
  who is let in, the roads. Nobody is made a puppet: how much each is obeyed (`grip`) grows and shrinks with what they do, and who has most of it is
  counted. They favour their own, steal, keep back bread, and are found out or not. When a ruler dies the claimants are weighed by whoever has a say, each
  with a price, and a child gets a regent, who may not want to give it back. For whoever plays the king they advise, carry out, delay and lie.
- `js/village.js` is Birchholt, a market place 220 m from the fishermen's hut by the lake, and Ashcote, which sells to it: about 45 people in three
  generations (`js/village/found.js` makes them from the seed) who live by the rules of `lives/README.md` whether anybody looks or not: days that have
  gone by are lived when somebody next asks. `base/world.js` only gives them bodies there (`tended`, `abouts`) and says who was struck or killed.
  `js/village/said.js` puts what one of them knows into their own words. What the traveller does to one of them gets about like any other news.
  What they come to believe (`lives/faith.js`) can be heard on their page and seen at dawn or dusk, when they gather for it. In their drought no rain falls over the
  forest, and it rains the day the drought breaks. `g.village.wild()` says who of them has gone to live in the wood for it, and how they look.
  `js/creed.js` lets the traveller do the same: make up a rite, preach it to one of them or to the whole place, do it with whoever comes, and declare something they
  built a shrine, where followers then gather. Whether anybody believes them is `lives/faith.js` as for everybody else; it never makes it rain.
  The same page lets them foretell something, pay somebody to be on their side, join what others began and ask to lead it (`lives/omens.js`, `lives/company.js`).
  Beggars and orphans come to the two places (`lives/poor.js`); whoever is fed often enough can be asked along, and `js/following.js` has them walk where the traveller walked.
  How many they are and how many of them go hungry is written into the book of the roads (`#told`). What lies there for sale is the same on both sides (`lives/larder.js`); the coin of their
  households and what lies in their own stores is only in `lives/`.
- `js/nerve.js` has the year of the wild animals: who is heard when, and how few packs of wolves dare to come at people.
- `js/journeys.js` (`g.journeys`) is who travels: which lines of cranes and geese are in the air on a day and where (`passing`, a sum of the date, nothing saved), and the swallows of summer.
- `js/underwater.js` (`g.underwater`) is the weed on the bed of lakes, meres and ponds (`beds`, `stands`), and what the eye sees below the surface; a film stop with `dives: true` may take the camera there.
- `js/treetops.js` (`g.treetops`) is what is built in the trees: which hollow trees have a pair of owls and how far on their young are (`owlBrood`), the
  squirrels' dreys, the crows' nests in the wood where they sleep (`rookery`) and the herons' by their water (`heronry`). Same trees every time, nothing saved.
- `js/wilds.js` says where in the forest there are bears (one square of 900 m in four, far from houses and the lake, asleep in winter), and brings owls,
  bats and squirrels to wherever the traveller is (`base/wild.js`). A dead bear is remembered in `st.book.wild.bears`; another comes after two years.
  `g.smalls` there does the same for rabbits, frogs, lizards, fish and crocodiles (`base/small.js`): on the lake's edge, and wherever `g.habitats.near()`
  names a burrow, a sunny stone or a marsh, once that exists. Saved is only how many rabbits were caught in a warren (`st.book.wild.warrens`).
- `js/bees.js` puts wild bees into thick trunks here and there and straw hives behind a house in every third village (`base/bees.js`). Honey and wax are
  goods like eggs (`base/needs.js`), and a village with hives makes them. Saved is the day somebody last emptied a nest: `st.book.bees`. A jar costs what the village's larder says.
- `js/beekeeping.js` (`g.bees.care`) is what somebody can do with bees: in late spring a nest parts and the swarm hangs in a tree near by (`leaves(nest, year)`), an empty hive
  catches it, and one's own hives stand where they were set down (`st.book.bees.own`, empty and full ones in `st.kit.skep` and `st.kit.hive`). `js/customs/hives.js` has villagers do the same.
- `js/butterflies.js` (`g.butterflies`, on `base/butterflies.js`) says where butterflies may be and when; each kind is a line of dials in `KINDS`.
- Everybody who dies in the two places gets a grave with their own name, beside their family where there is room, and those who miss them come: often in the first
  weeks, then on the day of it each year (`lives/graves.js`). A stone costs a house six coins; the others get a board, which rots. Seven worn stones in each yard are from
  before the record. The church belongs to an old custom of the place (`keeps` in `lives/faith.js`), different in every world: what it is for, who began it, how many
  still come. If nobody comes the roof goes; a belief that has lasted takes over an empty church, or puts one up where there is none. It is never the sign of a real religion.
- The dead stay where they fell (`js/fallen.js`). In a city their own people come once nobody is hunted any more, family first, guards for guards, three at a time, alone by the shoulders, an arm or the legs, or two together who carry them, never by a limb they have lost, and take them out
  through a gate (which goes up for that) to where that city buries them: 48 plots, the oldest used again. In a village it is the churchyard, on the road a hole beside it. For a robber or
  a stranger often nobody comes: then somebody takes what was worth having, their clothes fade, after twelve days they are bones in rags, and after years nothing. What nobody watches
  is done by the time one looks again. At most 200 lie anywhere, and 60 lone graves are kept; the oldest go first.
- What else a fight leaves (`js/clearing.js`): in a city, once nobody lies there any more, somebody from about there fetches a bucket and a broom at the nearest door, throws the
  water over the blood, sweeps it from all sides and takes both back; two at a time in one city. Elsewhere rain and nine days do it. Arms, legs and heads are carried to where the dead
  of that place go, one at a time; weapons in a city to the armoury, three in a bundle, and elsewhere home with whoever found them. What nobody watches is done after a fifth of a day.
- Every fight on the roads in which somebody died leaves a grave (`js/fields.js`): up to three beside the road, forgotten after two years; more than that under one
  mound, with crows for five days, then rust and bones, then a stone and a name on the map. Twelve mounds are older than anybody's memory, and nobody can say who lies there.
- The healer is nobody's invention: one of the people of the two places who had reason enough to go and live in the wood (`reasons` in `lives/healer.js`: a death by
  illness in the family, being disliked, liking to be alone). Someone who is ill gets well sooner if the household sends for them, which depends on what it thinks of them.
  Flowers and mushrooms grow at ten places round the hut, in their seasons, and what the traveller picks there the healer goes without. "Witch" is only what somebody says who
  thinks badly of them. If they are killed, nobody knows until somebody comes to the door, and after 45 days another may go.
  Whoever has brought them enough is shown how it is done, sooner if they have been sent away themselves, and makes medicines at any fire from then on (`brews`). A cure counts
  towards being let home again (`KIND` in `lives/law.js`), and those who think badly of the traveller have the same word ready for them.
- `js/keeping.js` puts hens, goats, sheep, dogs, cats and here and there a cow round the houses of every village (`base/farmyard.js`). A colour on the
  back says which household owns it. A cow is dear and slow to breed: who has two is somebody. Now and then one gets out and stands a few minutes'
  walk away; most find home after a week, some never. The traveller can buy, milk, lead away, steal, sell and bring back. Whoever is seen stealing in
  Birchholt or Ashcote may be brought before the elder, and owes the fine. Places that lose many get less from their fields for a while.
- `base/jobs.js` (`trade.jobs`) is what people do about their own troubles: somebody gets up and goes, as one more party on the roads, and does it, fails,
  is beaten, killed, or keeps the lot. `js/doers.js` lets the player meet them on the way, help, take it over, stop them, or come too late. Where
  `g.village` knows who lives in a place, one of those goes (`jobs.ask`), hears how it went (`jobs.tell`), and is not at home meanwhile (`jobs.afoot()`).
- `base/bands.js` lets people walk off into the woods: the hungry, the robbed, the last of an emptied place. A few find each other round a fire. What happens to
  them there (wolves that touched nobody, a carcass found in time) becomes a custom or doesn't, so one band wears wolf skins and howls at the full moon, another
  paints itself and sits still at the new one, and most are only people round a fire. No band is written down anywhere, nor its name. `js/wild.js` shows them from
  nothing but a card of `ways` (listed at the top of `bands.js`): a new sign, rite or paint is one more value there, not a new faction. They growl before they bite.
  Food, and joining in twice, gets the traveller taken in; one who then becomes one of them runs on hands and feet, leaps, calls a pack, and can hold no tool.
- `base/troubles.js` is what befalls such a band and cannot be put right round its own fire: somebody does not come back, a child has strayed, they are hungry and there is a barn, their skins
  are gone, a village wants them away, somebody wants to join. Which it is, and what is behind it, follows from the season, their food, what they have stolen and how much
  they hold together; most of it ends as nothing much, with nobody there. `js/troubles.js` is both sides of it for whoever plays: the fire, the road outside the village
  (asks of the kind `wild` in `js/needs.js`), and somebody lying in the wood. A man with `out` set is not at the camp.
- `js/city.js` is Meridian and Hartholm. Where each of the thousand is follows from who they are and the hour, so nothing about them is saved but the dead.
- `js/quarter.js` is a part of Hartholm (everything between the market and the wall: four parts outside the terrace, four on it, each a `Fabric`) that was not laid out but grew. `js/fabric.js` holds its record and its rules, only
  sums: 320 years on the first day, then on a day at a time, three times as fast as the people age. Whoever builds takes the room they want and is cut back by each neighbour.
  `js/raise.js` draws a house from its record and from what is round it (`Fabric.near`), and decides nothing. A home's door may carry `via`: the corners on
  the way to it from its street. The streets stay clear for what `GROUND` in `js/fabric.js` says (two carts on the middle street, one on the others). A close (`closes()`) is a court 1.44 m up behind a passage and some steps: `lift(x, z)` says how high one stands there. `city.onDoors(added, gone)` is told when homes come or go.
- What lies between a city's houses gets built over (`#pack` in `js/fabric.js`): first a shed of wood in whatever shape the gap has (`odd()` in `js/infill.js`), later better walls
  and more floors, or it becomes a room of the house next door. Such houses are `work` (its own door), `wing` (`on`: whose room it is) and `loft` (a home over a workshop, up `flight(h)`).
  `use` is what is done there, counted from 1 in `USES`; `js/uses.js` draws what one sees of it from the street. Ways are as wide as the people who pass need (`tread` in `js/cities.js`,
  `half` on a way: ask `halfOf(way)`, never `HALF`). The ground before every door and up to the steps of the wall stays free (`#step`, `#foot`), and `about()` leads round a corner in
  between. Outside, huts have the city wall for their back (`leans` in `js/outside.js`) where the ruler keeps nobody away.
- How rich a city is shows (`riches()` in `js/opulence.js`: from its walls' years of money, its purses today and the seed, never from where anybody stands). `avenues()` are the ways from the ruler's door to the nearest gate, the market and
  the church, `noble()` how near them somewhere is. `js/paving.js` paints one picture for each city, a bit at a time: how far it is to a paved way, where it is trodden, mud, and how grand it is; `js/shade.js` draws the ground from it (`base/street-ground.js`).
  The same picture says how much dirt lies against the walls there (`FOOT` in `js/shade.js`).
  People wear lanes to mud where they really walk (`base/desire.js`, kept as `site.feet`). Only the way to the ruler, the market and the houses of the rich are paved, the more the richer.
- `js/splendour.js` is what money adds to the seat: better roofs, taller windows, a second tower, a court with statues of those who ruled before, clipped trees. In a rich city the ruler clears houses near the seat, and after a fire takes the ground, for great houses of
  stone (`#splendid`, `#cleared` in `js/fabric.js`, `palatial` in `js/raise.js`); who lived there moves. `js/clutter.js` hangs washing and puts things into corners along the lanes near whoever plays. It is only a picture: nothing is saved, and it leaves doors and paths free.
- `js/powers.js` (with `base/standing.js`) says who hates whom, and so who minds whom one is friendly with.
- `js/traps.js`: whoever has set a trap comes back to it later. Twice a day, at dusk and at first light, something may go in, and a fox or an otter may be there first; the
  same trap in the same place always has the same luck, watched or not. Hunters go round their snares every morning and fishermen lift a basket every afternoon. Emptying
  somebody else's is stealing: they find it so, say so, and mind if they saw it. Taking rabbits or fish leaves fewer, until they have bred again (`st.book.game`).
- `js/craft.js` is what hands can do: felling, fires, building, and what others then make of it. Where a drawn cabin may stand, and what it costs in wood and hours, is its `judge`; the outline is checked and roofed by `base/plan.js`, drawn by `base/shaped.js`. Whoever mends one leaves it to be seen for good, and never gets the old one back (`base/mended.js`). About one hunter in four lives in such a building too, with several rooms (`js/lodge.js`). Behind every lone house, and every cabin somebody has moved into, there is an outhouse of its own sort, moved when its pit is full (`js/privies.js`); the ledger keeps where a cabin's are (`pits`, `dug`). By the wild goats in the mountains stands a stone hut that nobody lives in yet (kind `crag` in `js/lone.js`, with the way up to it; its trail is `firm`, so the slope doesn't slide away underfoot). Cabins wear day by day (`#weather`, on `base/ruin.js`): faster in winter, slowly while the owner comes by, not at all where somebody lives. Robbers leave a mark first and burn days later; a war near by burns too. A cabin is never taken off the ledger for it: even a ruin can be raised again. `js/errands.js` is what people ask for. It holds several at once, each of its own kind: a new kind is a class with the parts listed at its top, and `js/bread.js` (on `js/story.js`, which has the people, their fires and what they say) is the one to copy. People may settle a mission before the player does: see `doer` in `js/caravan.js` and `js/bread.js`. `js/needs.js` is everything small that people by the road want, many at once; `js/sheds.js` the locked sheds, the keys to them, and who knows what is in them. What they are short of and what they do about it is `base/needs.js` and `base/folk.js`, and goes on without anybody there.
  An errand starts from something in the ledger that really happened, works on the one real thing there is (that load, that camp), and ends by itself when somebody else has settled it.
- `js/watch.js` (`g.watch`) is Watch on the title and the pause menu: it shows a scene after another, the camera following by itself. The game is set aside
  while it is on (`saved()`, `recall()`; `shell.ready` is false, so nothing is kept) and comes back as it was. `js/watch/scenes.js` holds the scenes, how one
  is written stands at the top of `js/watch.js`; one whose `if` says no, or whose `set` finds nobody, is passed over. Every line a scene says is read from the
  world as it is then. The films of `js/films.js` stand in the same list.
- Watch at speed: Normal, Fast (4 times) and Faster (10) let the whole world go faster, in steps of a tenth of a second; a telephone that can't keep up goes as fast as
  it can. It falls back to Normal when whoever is followed begins something new, or just before what a scene's `next` says is coming, which is also where Skip ahead
  goes. `next` judges from how things stand (how tired the deer is); nothing is played through beforehand.
- `js/watch/flow.js` is a film in one breath, for a scene with `flow` instead of beats: the camera glides about a place, rises, crosses the land while the days rush by, and
  comes down at the next. Nobody acts in it. A place says where, on which day of the year and at what hour, and what is said once it is to be seen; the traveller stands
  aside meanwhile, for animals are only there round the traveller. `stage.looks` holds the camera, `stage.eyes` how fast it gets used to the light. It is seen through `base/lens.js`:
  sharp where a shot looks, softer behind it the longer the lens (`wide`, or `soft` by itself), and drawn out by its own speed while it flies. The buttons fade after four
  seconds without a touch, for whoever records the screen. `js/watch/nature.js` is the film of the wild things, "A year by the water". To see one place of it: start it and
  call `game.watch.film.begin(i)`.
- `js/watch/found.js` holds stories that happened by themselves, each in a world of its own: a seed and a choice of events, no more. `js/watch/tales.js` plays one,
  day by day, in the words of the world's own record; an event that is not there ends it. `tools/seek-stories.mjs` finds them, by living through many worlds
  with nobody in them. After any change to the rules run `node hinterland/tools/seek-stories.mjs check`: other rules make other worlds. What the carts brought is
  kept with each story (`seek-stories.mjs carts` writes it down once, after a new one is added), so that only changes to `lives/`, `base/climate.js` and the villages undo them, not every
  change to trade, war or the court.
  The preacher’s funeral in the Watch menu is found the same way (the rulers’ are not: there whoever rules simply dies that day): `node hinterland/tools/seek-funerals.mjs check`.
- `js/hire.js` is one of those kinds: ask a farmer in the field for work, cut eight rows, and eat with them. The tent is in `js/craft.js`: `st.tent`
  is 1 while it is on the back, and it stands in the ledger like anything else that was built. `st.pack` says what `base/fight.js` draws there.
- `js/life.js` is who one is. A kind of life is a class with the parts listed at its top; `js/life/fisher.js` is the one to copy. Beginning one lives through up to 24 worlds
  (`js/life/seek.js`) and takes the one whose trade, robberies and hunger make the best story for it. A life uses what is really there: the driver, the cart, the store.
- `base/ledger.js` (`st.book`) is what never gets forgotten: deeds, felled trees, buildings, a summary of each square of country.
- Nothing is scripted to happen. If something ought to happen more often, change a rule, then run `tools/alone.mjs` over several worlds.

## Walking with friends

`js/friends.js`, with `server/`. Only a page given out by `server/server.mjs` has it; the private link stays a game for one.

    cd hinterland/server && npm install && ADMIN=... FRIEND=... npm start      # two different keys of 16 letters or more

The link is the address with `#k=` and a key on the end. FRIEND's lets somebody walk along; ADMIN's also gives going to anybody, bringing them, looking
round unseen, and the hour and the weather for all. Without a right key the page is a game for one. `KEPT` names a file for the seed, day and weather.

- Shared: the land, the hour, the weather, and where everybody is, what they hold and wear, and when they strike, guard or sit. Arrows are not. The server keeps the hour and the weather.
- NOT shared: people, animals, fights, what has been taken, felled or built, trade, who has died in the cities, desert storms. Each page works those out for itself, from the same seed.
- A page is believed about where its walker is. That is fine among friends; a game against strangers needs base/net/predict.js on both sides.
- Time hurries only when everybody rests. Whatever sets `st.T`, `st.night` or `skies` in the admin's page is noticed and passed on; in a friend's it is put back.
- Somebody else is a `Figure` (base/figure.js): a second `Traveller`, and a `Fight` only for what is in the hand.

## On a television

"Show on a TV", on the title and in the pause menu, only on a page given out by `server/server.mjs`. The television opens /tv and shows six numbers; typed in once, one press
is enough from then on. How it works: base/README.md, "Many players". Nobody can ask for a game's picture: the game sends it to the television whose numbers were typed.
Not tried yet: a real television, a real iPhone, a Chromecast. There is no relay, so where two devices cannot reach each other (different networks, some guest Wi-Fi) it says so and stops.

## Rules

- A new thing that belongs to one land goes in that land's own folder and shows up here by itself, unless it hangs on something in that
  game's `main.js`: then it has to be added to `old-desert.js` or `peoples.js` as well.
- `shares()` gives back the same array every time. Copy it before asking any of the lands for anything.
- Dunes only move for somebody within about a kilometre of the old desert. The ground is drawn for `landT`, not for the hour.
- What makes the old desert strange counts only time and distance spent in it.
- Speed: nothing of a land may be worked out while its part is off.
- Whenever what is saved changes its form, or the land does (other towns or roads): `VERSION` one up (`js/game/state.js`). Older games are put aside and a new one begins.
- Chance that matters comes from a named stream (`draw(s, 'weather')`), never from `Math.random()`.
- From higher than `LOW` no towns, people or woods are looked after, only the ground.

## Checks

`node --test hinterland/tests/*.test.mjs` runs the rules without a picture, in more than 10 minutes: the same seed lives the same life, a saved world goes on
as if it had not been saved, nobody and nothing gets lost, a broken save is put aside. Run all of it before a new version
goes on the link. While working, `node hinterland/tools/related.mjs` runs only the tests that load what was changed. A test should not hang on one seed's luck:
let it look for a world that fits, or count over several.
`node hinterland/tools/same.mjs old-folder` plays this copy and an older one side by side with the same luck and says where they first differ.
For a change that is meant to change nothing.

`node hinterland/tools/alone.mjs [years] [world] [file.md]` runs the world with nobody in it and says what became of it.

`node hinterland/tools/reach.mjs [worlds] [years] [place]` counts whose lives one place changes elsewhere, along the causes, beside the same world with that place cut off.

`node hinterland/tools/followed.mjs [cow,boat,apprentice] [worlds 1,2,3] [years]` sets up three stories in the real page (a stolen cow, a fisher who leaves a boat and a debt behind, an apprentice who comes back), causes only what happens first, and says step by step what the world made of it and where it breaks off. Every day it also looks at all that is somebody's: nothing twice, nothing nobody's, no debt gone without a deed, no deed answered twice. About two minutes for a world of three years.

`node hinterland/tools/wild.mjs [days] [still | walks | meat]` how often wolves and bears attack somebody without a fire, and how many deer are killed, by season. Run it after any change to wolves, bears or deer.
`node hinterland/tools/map.mjs [picture.ppm]` draws the map from above and checks that the four lands agree about every height.
`node hinterland/tools/walk.mjs [names]` walks every road and border, goes through the hidden rooms, waits for a fight, saves and loads.
`node hinterland/tools/cult.mjs [names]` goes under the hill as a stranger and as one of them, joins, leaves and saves.
`node hinterland/tools/quarter.mjs [world]` a day of everybody in the quarter that grew: nobody walks through a wall, doors can be reached, a hundred days go by, saving. Half a minute.
`node hinterland/tools/fly.mjs [names]` flies, lands in hard places, uses the map with a finger, and leaves in mid-air.
`node hinterland/tools/friends.mjs [walk|sky|admin|rooms|line]` two browsers on one server (npm install in `server/` first; each part takes a minute or two).
`node hinterland/tools/tv.mjs [folder]` a telephone and a television find each other, the picture and sound arrive, and it comes back after the line is lost (two minutes).
`node hinterland/tools/controls.mjs [blows] [arms] [contact] [trade] [thumbs] [desk] [pad]` whether blows and arrows reach whoever they are meant for, a shield helps, things can be bought and worn, and thumbs and a (pretended) game controller can play it.

`node hinterland/tools/fights.mjs [bout ...] [--n 8]` fights the bouts of `js/arena.js` (menu: Try the fighting) with the same luck each time, and counts how blows
end, how long it takes, and whether anybody stands about, stands inside somebody else or never gets to strike. Run it before and after a change to fighting.
`node hinterland/tools/street.mjs [walk] [day] [hands]` follows everybody of Meridian's street through eight days (nobody jumps or stands in a wall), buys bread, gives, carries a sack, and saves; `CITY=1` does it in Hartholm. `node hinterland/tools/film.mjs street look=1 raw=1 at=1` takes twelve moments of its day, `film.mjs quarter` the same in Hartholm.

`node hinterland/tools/life.mjs [title] [fisher] [debt] [king] [bandit] [merchant]` chooses a life on a phone, then lives it: rows, fishes, saves, sells, and loses the boat when it is not paid for; sits on the throne, goes out with guards, and rules forty days well and not at all; sits with a band, sends it to a real cart, goes along, and asks for a place to be spared; buys, walks to the next town with the cart, sells, and is robbed. `LOOK=folder` keeps pictures.
`node hinterland/tools/court.mjs [stand] [talk] [child]` finds every minister at their place and talks to them, gives, carries a letter, accuses, and puts a child on the seat; `CITY=1` does it in Hartholm. `LOOK=folder` keeps pictures.
`node hinterland/tools/traps.mjs` makes, sets, empties and robs traps in the game, whittles, and follows a hunter and a fisherman round theirs. `LOOK=folder` keeps pictures.

`node hinterland/tools/hunts.mjs 1-6 [run | net | cliff]` plays whole hunts and says how they end; `quarry.mjs` does it as the traveller; `deer.mjs` counts the herds over a hundred years.
`node hinterland/tools/hear.mjs folder [names] [seconds]` stands in seventeen places, records what is heard there and says how loud and how shrill it is. For any change to a sound.

`node hinterland/tools/homesteads.mjs [day] [work] [plot] [grow]` follows everybody on the homesteads through a day, talks, buys, works for pay, steals, rents a plot, sows, builds, picks and sells, and watches a new house go up. `LOOK=folder` keeps pictures.
`node hinterland/tools/clutter.mjs [count] [visit] [heaps]` counts what lies about after two years and six, against the same places if nobody ever came for any of it, and how much of it stays for good; watches
somebody come for a cart; and looks for a rubbish heap in every village, in nobody's way. `LOOK=folder` keeps pictures.

`node hinterland/tools/cabins.mjs [draw] [slope [triangle] [bent] [long] [round]] [plain] [camp] [old] [robbed] [mended] [privy] [rooms] [crag]` draws a cabin between trees with a thumb and builds it, tries its door, walls, floor and bed; builds other shapes on a slope and lights their hearths; leaves two cabins alone for years; raises a ruin again, lets robbers find it and somebody else mend it; mends two cabins four times over; looks behind the lone houses and behind a cabin somebody moved into (`privy`, half of it with `0` or `1`); goes through every room of a hunter's lodge and of a fine cabin (`rooms`); hurries up to the stone hut by the wild goats (`crag`). `LOOK=folder` keeps pictures.
`node hinterland/tools/caravan.mjs [world] [full]` lives through one lost caravan eight times, meeting somebody else first each time, and once with nobody there; the endings have to differ. `full` prints every word.
`node hinterland/tools/stories.mjs [doers|armoury|needs|wild|bread] [world] [full]` does the same for people on errands of their own, for The empty armoury and Bread for the enemy, and for everyday needs: something to bring, a hungry guard, a town short of grain, grain held back, a jealous neighbour, a lost key, and an animal that has got out, been taken in, been tied up for coin or been sold. `wild` lives the troubles of people in the wood. `''` for the world looks for one.

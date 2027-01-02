# What has been decided, and why

For whoever works on Hinterland next. Each point says how it is now, what was decided, and what waits until the finite world is built.
Written on 28 December 2026 with the tidying of the code, before the move to a repository of its own.

The test for every new system (Reuben): *if something happens in the world, can we explain who caused it, what changed, who noticed, and what happens because of it?*

## The three big questions

**One world or several?** One world, kept by separate systems. Each fact has one owner ("Who keeps what" in `README.md`), and the others ask it.
Villagers (`base/world.js`) and trade (`base/trade.js`) each knew what a village holds; since the tidy after 0.1 (below) they share one book.

**What is remembered for ever?** Deaths of named people, crimes, wars, who owned a place, and buildings. Everything else fades: quarrels between
strangers within a week, small things within half a year, talk within two years. A browser keeps about 5 MB for a page. A new game takes
about 220 KB (it was 430); trade and war with their whole history are at about 100 KB after six years.

**Individuals or numbers?** Three kinds of people:

1. *Somebody*: has an id, a name, a home and a history. Villagers, drivers, gang members, soldiers while they are out, rulers.
2. *A number*: the thousand in a city, a garrison at home, the people of a farm in the trade. Counted, never walked one by one.
3. *A figure in the crowd*: drawn from the number when somebody comes near. Where they are follows from who they are and the hour, so only their death is saved.

A number may turn into somebody (a soldier is sent out), and that is the only way in. Far places stay as cheap as they are: whole days at once, no walking, no bodies.

The generator (`history/`) is the exception, and no rule for the game: it is fast enough to live every one of its 4,000 to 18,000 people one by one, from birth to death. The game
still has the three kinds, so most people of a grown world become numbers when it is brought in. (Reuben, 28 December 2026.)

Turning a number into somebody never makes anybody new: ten soldiers out of a garrison of 100 leave 90, and whoever comes home and is let go of is counted again.
Each such step is written down, so that it can be said of anybody which number they were counted in before, and when they left it.

A world from the generator, where everybody has a name, is brought to these three kinds by `record/fold.js`. It keeps by name whoever is needed, with their
forebears and everybody who ever held a post, and makes numbers of all the others. In three worlds 2,649 to 4,677 living became 219 to 241 by name and
the rest in numbers, place by place, with nobody lost, at under half the size.

**Buildings of a city** (Reuben, 28 December 2026: "The town shouldn't just look as though it grew organically"). What a building is, its outline, age, stuff, plot and
state, is kept apart from how it looks, which is worked out from that record and from its neighbours each time it is drawn. Townscaper's principle is taken from there, not
its grid and its puzzle pieces: outlines are free, so there is nothing to fit together. The past and the days of play go by the same rules. The city is saved whole
(about 250 KB for all of Hartholm inside the walls), so that a change to the rules never changes a city somebody already lives in. Rich and poor districts are not
drawn on a map: they follow from what the ground is worth (near the market, on a street, away from the wall), and so do floors added on top of old houses. Courts
with a few doors round them come about when a yard is built up. Only the ways from the gates and the middle street are wide enough for two carts.

## Identity

Now: ids are unique within one simulation and never used twice, also not for the dead. `World.who(id)` finds the living and the gone.
Decided: in the new world an id is unique in the whole world and belongs to one record of a person: `{ id, name, born, dead, folk, home, kin }`. What a
simulation knows besides (a job, a place in a company) is kept by that simulation under the same id. Nobody is made twice because two systems both need them.

**A past on the first day** (Reuben, 28 December 2026). Everybody who is somebody has come from somewhere, has a reason to be where they are, and has relatives, in
the cities as in the villages: one is a guard, another a baker, and favours, quarrels and missions grow out of that. So `home` is joined by `from` (where they
came from, and the event that brought them) and `kin` crosses settlements and trades. The past is written as ordinary events with days before the first
one, by the same rules as everything later; it is not a text made up for a page. Today the first villagers begin grown up
and without parents, and nobody in a city has a family.

**What the record has to be able to say**, also where little is filled in at first (Reuben, the same day; the design is in "Hinterland: a world with a past"):

- A person keeps one id when they move to another settlement, and after death, with everything that ties them to others.
- A household is something of its own, not the same as a family: members, a home, shared stores, income, duties, who joined and who left.
- A house, a mill or a sword outlives its owner. Who owns, who lives there and who works there are three different facts.
- A debt outlives whoever owed it, or whom it was owed to.
- Who knows of an event is kept apart from the event: who, how they learned it, how sure they are. Nobody knows of something because it happened.
- Only things that matter have a history of owners: weapons, heirlooms, buildings, boats, papers. Bread and firewood are amounts.

## Events

Now: two books. `World.s.log` for one square, with causes; `Ledger.deeds` for the whole map.
Decided: one form, `{ id, day, kind, by, to, who, what, n, at, place, why: [ids], w }`; `what` (a thing's id, or the name of goods) and `n` (how much) only where they say something. An event is never changed after it is written; what follows from it is a new
event that names it in `why`. `w` says how long it is remembered (0 to 3, 3 for ever). Systems hear of each other through events and do not call into each other.
Joining the two books waits for the finite world. New code uses this form from now on.

Ids of events are unique in the whole world, as those of persons are. Three things are related and kept apart: the *event* (what happened), the *change* (grain goes
from one store to another, once, when it happens) and the *knowledge* (who knows of it). Reading events again never changes anything a second time.

An event is not enough by itself: whoever writes it down also changes what it changed. A theft leaves one store fuller and another emptier; a death leaves a
household without an income and a post without anybody in it.

## Time

One clock: `st.era + st.T`, in days, the hour as the fraction. In the new world day 0 is the first day of play, and everything before it is negative. Simulations count whole steps (an hour in `World`, a quarter of an hour in `Trade`), never
go back, never repeat a step, and give the same result whether days pass one by one or all at once. The picture runs between steps and may not change
the outcome. How long a real day lasts (`DAY`) is a matter for the game, not for the simulations.

## Chance

The same seed and the same deeds give the same history. Each kind of thing draws from a stream of its own (`draw(s, 'weather')` in `base/random.js`), so a new
rule for one leaves the others as they were. Whoever makes up somebody for a purpose of their own uses a stream of their own (`trade.name('errands')`).
`Math.random()` is only for what nobody could tell the difference of: sparks, birds, the pitch of a footstep.
Not reached yet, and to be put right in the new world:

- Whether an animal bolts, how a blow lands and what is taken from somebody who is knocked out still use `Math.random()`.
- Bands of wanderers are drawn a little towards the traveller, and a square of country begins 130 days before somebody first comes there. So its history
  depends on when it was visited. In a finite world every place begins on the same day.

The same seed, version of the generator and settings always give the same world. That is for experiments, not a script: other first people, arrivals, weather or
fortunes have to lead to truly different histories, and a check compares worlds for that too.

## State, history and changes to the world

Three things, kept apart:

1. *The land as it was made*: seed, version of the generator, and in the new world the finished data itself, so that a change to the generator never changes a world that was chosen.
2. *Changes to it*: by hand in the editor, then by play: felled trees, buildings, bridges. A list laid over the land, never written into it.
3. *How things stand today*, and beside it *what happened* (events). Today's state is not worked out from events; events are there to be told, and as reasons.

## Saving

A save has a number (`VERSION` in `js/game/state.js`). Old saves need not open (Reuben), so no steps from one number to the next are written or tested. What can't be read, or comes from another version, is put
aside and not written over. A state with a hole in it never replaces a good one. Whoever plays is told when nothing is being kept.

## How it works now, point by point

| Question | Answer |
| --- | --- |
| Coordinates | Metres on one flat map, x east, z south. Numbers are exact enough for any distance; the picture is drawn relative to the eye, so nothing shakes far out |
| Life of a villager | Made by a birth, by coming in, or at the beginning; dies or leaves; the next day only the name is kept, for as long as anybody still speaks of them |
| Borders between squares | Villagers never leave their square, wanderers go out at its edge. Trade knows no squares. In the finite world there are no squares |
| Economy | Two that do not touch: villages among each other, and farms, towns and cities. To be joined, see above |
| Farms | A farm of the trade net is a few families on ground of their own, or a landlord's estate. Trade keeps the number of people and the corn, the homesteads who they are and what grows in the gardens. Only two things go back to trade: somebody killed (`folk`), and vegetables sold in town (`stock.food`) |
| The ground of a farm | Grown, not laid out (Reuben, 28 December 2026: "natural looking, old time, not industrial, from the sky, bunch of rectangles"). Follows from the place alone, so nothing is saved. If a wall would come out across a way or a garden outside its own wall, it is grown again with another beginning, up to eight times |
| An inn beside the road | Where it stands and how its houses stand is grown from the place and follows from it alone, so nothing is saved (Reuben, 28 December 2026: "organic, built through necessity"; near the trade roads, fresh water and whoever has fish or deer to sell). Its people, coin and stores are `base/inns.js`. The fish on the table is bought at the market of the town it belongs to, and the pot changes when it is dear (`base/kitchens.js`); deer is still only said |
| The rooms of a house | Follow from who lives there, the house and the world, so nothing is saved. A room has one use. No two homes may be nearly the same: `tests/alike.test.mjs` |
| Cheese | Every wheel on a shelf is made of milk that the animals in that pen give, on the day somebody can be seen making it. In summer it is put by, in autumn it is ripe, in winter it is eaten and sold. Animals the traveller has stolen are not taken off the milk yet |
| Workshops in the cities | Their stores are filled out of what the city already uses up, so they cost the farms nothing more. Kept in the city's node as `works`, made when first needed, so older saves go on |
| A tavern's evening | Worked out whole when it opens, from the day's own stream of chance, so that it is the same whether anybody looks or not. If the traveller sees the fight, how it ended is what they saw |
| Inns beside the road | They stand only at forks that several ways to a city pass, far from any settlement, so that they live off passing trade and nothing else. Without it they shut, and one opens elsewhere when a fork gets busy. A bed belongs to the coming night from a while after sunrise on. No special arrows (22:10, 28 December 2026: "probably a bad idea") |
| Power at a court | Counted from what somebody does and never set or scripted (from what Reuben asked for on 28 December 2026: ministers who may be stronger than the king, kingmakers, regents). Most courts are ordinary. Kept with the side, made when first needed, so older saves go on |
| A king who strikes his own men | Reuben, 29 December 2026, after playing: “the king would get much more leeway than that”. A ruler is not hunted by their own city; the court puts up with it, for reasons it has anyway, until somebody dares. Beaten by one of their own they wake before the seat, not outside the gate |
| Bread in a city | A store above what a winter takes is used up faster, and hunger follows from how much of the day's bread is missing. Before, stores grew for ever and no city could go hungry |
| Inside of homes | Never saved: the same people in the same house give the same room, and when who lives there changes, so does the room, once the door is shut and nobody is inside. One house is open at a time. |
| Fights | The simulation decides when nobody is near. When somebody is, the picture plays it out blow by blow and reports back who fell. Never both for one fight |
| What a blow does | Follows from what it meets on its way, the same for the player and everybody else (Reuben, 28 December 2026). Recorded movement, bent towards the blow; no physics engine. A loose body only for the fall itself, a second or two (`base/tumble.js`; Reuben, 30 December 2026: "I just don't want them to remain a ragdoll"), then they move by themselves again or lie still. Whoever plays gets two kinds of help: a blow of theirs turns to somebody near, and what they hold up moves to the height of the blow by itself. It has to face it |
| New peoples | Come out of the simulation and vary; none is placed or named by hand (Reuben, 28 December 2026, about the Wolfmen). What is made by hand is the pieces: signs, skins, rites, calls |
| A day in a wild camp | Told, not simulated: a pure function of the band and the day (`base/campday.js`), so it costs nothing far away and is the same for a friend. Only what comes of it is kept: hides, wood, food, who has clothes. Which band does what follows from its `ways` |
| Clothes | Everybody's are made by hand and their own (Reuben, 28 December 2026). They follow from who somebody is and their number (`base/clothes.js`), so nothing is saved. A people's colour shows on its guards, and on hoods, hems and shawls of the rest |
| Suits and wigs | Hinterland is medieval and these are not (Reuben, 2 January 2027). They belong to certain people: three-piece suits to merchants, lenders and landlords in the two cities, the more coin goes round there the more of them; whoever is ruined goes on in the old one. Wig and robe belong to the office of the judge and the clerk, not to whoever holds it. Villages and the road have neither |
| Courts and fashions | Not every king is grand (Reuben, 29 December 2026). A crown, a mantle and a court in brocade follow from a full chest, years on the seat and a ruler who cares for it, and are sold again. A taste belongs to a person: from birth, upbringing and what happened to them. Others take up one thing at a time out of hope, fondness or fear, and those who cannot stand the ruler wear the opposite, so a court is alike and nobody the same. A strong opinion becomes an order about beards or a colour; some do not follow it. The period does not matter: glasses, sabres and medals are fine. |
| Finding the way | Roads as a net for carts and soldiers, and they wind (Reuben, 28 December 2026: nothing like a spider web; only the kings' roads fairly straight). The rest go across country with bends of their own, round lakes and cities. Nobody finds a way round a house on their own |
| Speed | A square of country: about 1.5 ms a day. All trade: under 3 ms a day. Six years pass in one and a half seconds |
| What is far away | Is drawn, but cheaply (Reuben, 28 December 2026). People beyond 46 m, and in a battle whoever has no body, are pictures of the game's own people (`base/pictures.js`); the forest goes on for 6.5 km as stands of trees (`base/farwood.js`). Neither has its own rule for who or what is there: the same people do the same things, and the same rule plants the trees |
| Triangles nobody sees | Are not worked out (Reuben, 29 December 2026: nothing may take up a huge amount of them for no apparent reason). A square of ground is left out for every plant whose own `grows` line gives nothing there (`asks` in `base/plants.js` reads it from the line, so a new plant needs nothing), corn only where a strip has corn, animals behind the walker only near enough for their shadow, far animals and stones in plainer shapes. Checked at seven places, four ways each: not one dot of the picture changed by leaving out plants. |
| When something breaks | A square or a valley that can't be read is grown again from its seed; a whole game that can't be read is put aside; the page says so |

## The tidy after 0.1 (Reuben, 28 December 2026: "Yes, towns first, then people")

Old saves need not open, and where two parts do one job the better one stays. What went, and where its idea lives now:

- **A town's people, food, houses and hunger were kept twice**, in `base/trade.js` for the roads and in `base/world.js` for the streets, and never agreed. The book is now the
  node in trade.js, because it goes on when nobody is near. In a town that has one, world.js no longer grows, eats, builds, starves, settles or empties by itself: it only says
  who the people are. Their work, families, illness, creeds, feuds and what they carry off go on, and are written into the book.
- **Villages taking each other in small wars** (world.js) stays for places that are on no trade road. Whose a town is, is settled between the crowns (trade.js), and towns of one crown, or of
  crowns at peace, do not raid each other. A banner on the pole shows whose it is; the one at the great house is still that of the people themselves.
- **Lamath is no trade town any more**: two or three old ones who want nothing from anybody were counted as fifty people making iron.
- **All villages were one layout**, because it was drawn from the length of their id. `plots()` in `base/homes.js` now lets each grow from where it lies.
- **Villages stood on the flattest spots**, whatever was there. Now the ways across a land come first, and people stay where it is good to: where ways meet, by a brook or a lake
  with fish, where a well needn't be dug deep, on level ground (`settle()` in `base/worth.js`, the same for forest and desert). How many houses a place has follows from the
  same reasons, from three to thirteen. Marshes are looked for afterwards and keep away. In the valley only the old bridge and the ford were there first; its five villages
  look for their spots along the banks and take their names from what those are like (`valley/js/settling.js`).
- **A village had its own way of placing houses** (`plots()`), beside the one the cities grow by. Forest and desert villages are now laid out by `base/townplan.js` too, joined to
  the land and the roads by `base/township.js`; the clearing in the forest and the trodden ground follow what stands there. `plots()` is left for the old machines' places in the desert, until they do the same.
- **Who found no roof simply vanished from a town.** Now they put up a hut at its edge, on one of the outer spots of its plan; a hut that has stood long enough in a place that can
  feed it becomes a house, so a town can outgrow what it was planned for. Whoever leaves a place goes to the next that has bread, or before the gates of its city. How many live there
  is in the city's book (`outside()` in `base/trade.js`), and whoever rules lets them be, takes them in or has the huts torn down, by what they are like and how things stand.
- **What stood round a house was drawn from a list by chance, and every village had the same round pen** (Reuben, 29 December 2026: "History to inform everything"). Now a house has had
  households before this one. Each made or took what it needed, used what lay there already even where it does the job badly, and left what was too heavy. The list, the round pound
  and the wheel, boards and barrel that turned up again from nowhere are gone.
- **Ten guards stood in a queue, and whoever kept swinging won; whoever lost came straight back to the same tired guards** (Reuben, 29 December 2026). Now those who know what
  they do stand round somebody and thrust at the same moment, so the way to live is to back off, use a bow, or not begin. A city remembers trouble for a few days: the guards who were
  hurt have been seen to by the time one wakes up, more are called and sooner, some with bows, on the wall and on the towers of the gates. Nobody is made up for it: who is called is
  missing where they were (`hinterland/js/garrison.js`). They keep the weapons, and it takes most of a day to be whole again. Right below a gate the archers can't see anybody.
- **Every town had two farm hamlets, each of seven homesteads in a ring in a round clearing, and the landlords' estates came from a list.** Now a town has as many as it takes to
  feed it and the land allows, each as large as its soil and water let it be; houses go where whoever comes likes it best of what is left, the clearing has the shape of what they
  use, and a landlord sits where there is much to own (`hinterland/js/roads.js`, `steading.js`). A farm brings in as much as its size (`size` in `base/trade.js`).
- **Village greens and wild camps were one constellation turned round.** Store, graves, well and the desert's fields each have a side and a distance of their own; shelters in a camp
  go up where there is room and stay there when more people come (`dens()` in `base/camp.js`). The yard where a camp works still lies the same in every camp.
- **The old prototypes are no longer checked** (Reuben, 29 December 2026: "completely silly"). `base/tools/check.mjs` plays Hinterland. They stay as they are; nothing is kept for them.
- **Farmhands bound sheaves in one field that had been cut in another**, and a farm could have a field 250 m away by its lanes. Both are gone.
- **A barrel or basket always says what it holds** (Reuben, 29 December 2026: barrels for pubs, oil, water, whiskey, wine; woven baskets for fruit). Nobody draws a plain "barrel" any more: `base/stores.js` asks what is in it, and size, hoops, stains and tap follow from that. Whoever puts one down says why it is there.
- **A house of work grows into free ground, never into a neighbour** (same day: a roof out the back of a stable for a wagon). The plan of a city looks for that ground last of all, when every great building has its place, so nothing else moves for it; houses and gaps come after and keep off it.
- **Stories at an inn are never written, only told** (Reuben, 29 December 2026: twenty people crammed in by a storm, each with something to tell). Whoever tells one had it happen to them:
  it is a moment in `trade.lives`, and `js/yarns.js` only finds the words. Nobody is invented to fill the room either. If few were on the road, it is a quiet night. They keep fewer moments than others do, so a save after six years is about 45 KB longer.
- **Coin came out of nothing and went into nothing.** What is in the land at the start is now all there is (`base/purses.js`). A cart brings home what the buyer could pay, a robbed cart loses
  that too, towns owe their city a share, and a sacked city loses two fifths of what it had. A town with hardly any left can't buy from the farms round it, and people move away. How much there is and how fast
  it goes round was set by looking at four years in two worlds: a homestead ends up with about 25 coins, a town with 50 to 500, a city with 1,000 to 4,000.
- **The huts before the gates stood empty.** Up to fourteen households of each city have names now, and each lives off something. Nobody is a cheat by nature: they begin when they are poor and bold, lose
  coin to the guards, and mostly stop. Nobody falls for the same one twice. When the huts are torn down each house answers for itself: put it up again, go elsewhere, or take to the wood together.
- **Nobody learned anything.** A trade was a word on a household. On the two streets a child of twelve or so now goes to live with a master (`js/street/apprentices.js`), from a house there,
  from a farm or from the road. What comes of it is asked of the one book, not drawn: a hard master in a bad week strikes, a master who was once struck goes on with it or has sworn never to, and only
  those who were beaten run away. It takes two to three years. Then they wait for an empty house, take over from a master who dies, or carry the trade to another city. Not yet: villages, the wild, taverns and smithies.
- **In the cities nobody ever stole anything, and the judge judged only the traveller.** The villages had a law; now the cities have it too, with the same rules (`base/law.js`) and one named judge, who has the
  post at court. Nobody is a thief by nature: hunger, no door, a grudge against whoever put them out, or having got away with it before. Whoever saw it tells, or likes the thief, or is afraid. If nobody
  tells, the one who was robbed thinks of somebody, and may be wrong. About one theft a season on a street, more after a bad year; some worlds hardly have any. A theft by the traveller in a city is not in it yet.
- **An eclipse is night for a minute** (Reuben, 2 January 2027: it "doesn't get really dark"). The eyes used to get used to it, so it looked like a dull evening. Now they don't, the stars come out, fires glow as at night, and
  there is an evening along the whole horizon. Before and after, while only part is covered, it dims slowly, as it really does.
- **Fog has reasons.** It comes before dawn after a wet day, more often from the harvest on, and the sun lifts it within some hours; low cloud goes before and after rain. Never over sand.
- **There were four weathers.** The sky over the traveller, the trade, the villages and the woods each threw dice of their own, so a village prayed for rain while it poured. Now there is one, `base/climate.js`,
  worked out from the date and the number of the world like the snow, and everybody asks it. Nothing of it is saved, and nothing anybody does changes it. About two years in ten are bad for the corn. A season in
  `base/world.js` still counts as a whole; the sand storms of the desert are still a matter of chance.
- **Birchholt's grain was counted twice, and one of the two grew without end**: 12,000 meals after four years that nobody ate or sold. What the carts find there is now what can really be spared until the harvest
  (`lives/larder.js`), and what they take, bring or lose to robbers is gone or there. What is left for more than a year the mice get. Coin is not joined yet: the villages count theirs in smaller money.
- **Nobody away from a village heard what became of anybody in it.** What happens to people with names on a street or in a village is told on the road like everything else (`js/wordof.js`):
  somebody has opened a shop, run from a master, stood before the judge, been sent away. Everybody on the road knows it at once; how far and how fast word travels is not worked out yet.
- **Everybody everywhere knew at once what had happened, and knew it right** (30 December 2026). Word now travels (`base/tales.js`): a deed is told where it was done, and goes on with
  whoever sets out. Whoever tells it on was not there, so a name becomes one they had heard before or is half heard, twelve dead become thirty, and it happened in the place where they
  heard it. Where the same deed arrives in two ways, the way more have heard stays. A city keeps nine tales, a town six, a farm four, and forgets the rest; a light matter is told for a
  season, a great one for decades. The seat of a side has birds and hears how it was. Carters, notice boards, strangers at the fire and the page of news tell what is told where one
  stands. There is no second book: a place keeps the number of a deed and what it has wrong about it, so what the ledger lets go nobody tells any more. Measured over 400 days: about
  one tale in ten is told wrongly somewhere, 4,000 characters in the saved game, nothing to speak of in time.
- **Whoever did things unseen was "somebody on foot" for ever** (30 December 2026). Somebody nobody knows by name is now known by how they do it (`manner` in `base/tales.js`): robbing and
  harming nobody, robbing by night, robbing and leaving the dead, killing and taking nothing, leaving bread. The third time in one place, the place gives whoever it is a name out of
  `CALLED`, as a deed `figure` that is told on like any other, and further off they call them something else. From then on whatever is done in that way there is theirs, whoever did it.
  Whoever leaves bread where the quiet thief robs may be taken for the same, and gets a third name. It is one row in the ledger and no record of a person: who it really was is nowhere
  but in the deeds themselves, while the ledger keeps them. Nobody yet connects a figure with a face.
- **The reed houses, the reed clothes and the stilts were drawn, and no people ever had them** (30 December 2026). `base/camps.js` had five ways of living for a people in the wild and
  nothing gave a band one. Now whoever leaves a town because there is nothing to eat goes to live at the rim of a fen, a bog or a mere, if one lies within 1,500 metres (`set.wet`, five
  such places; `b.wet` in `base/bands.js`): there are fish in it, a little more to eat in every season, and nobody else wants to live there. They do not take to a beast of the wood,
  move only along the water, and after a season are called after how they are seen to live: the Reed People, the Stilt Walkers, the Long Legs, the Mere Folk. `js/wild.js` asks
  `style()` what such a life makes of them (`reeds`), and they are dressed by `clad()`: plaited reeds, straw, blue faces, on stilts. In 40 lands about half have such a people, and
  the wolf people are as common as before (35 of 40 lands on arrival, with and without). The other four ways of camps.js still wait for a reason in the land (an old battlefield,
  standing stones), and those who leave the two villages over a belief still camp in glades only. Nothing is scripted about them: what they do all day is what every band does.
- **Those who lived in a cave lived there as anybody would in a glade** (30 December 2026). Whoever is sent away from the two villages and has lived in a dry cave for a season
  (`way` of a camp in `js/outcasts.js`) has come to live as the cave lets them: `style()` of `base/camps.js` is asked, with the fire they turn to and the cold that drove them in,
  and says `embers`. They are dressed by `clad()` in the colours of the fire, with clay on their faces, and walk as one who carries something that must not go out. They keep out of
  the sun: by day they sit at the fire, and go for wood when it is low. Nothing else about them is new, and they are still the people of the village's record, with their reasons.
  It is not kept: a camp's age says it. Known: a band of `base/bands.js` cannot live in a cave yet, so this people is only ever a few, and only in the northern valley.
- **Every way a band could change made it stranger or worse** (30 December 2026, Reuben 04:14: "forest hippies ... almost the complete opposite of the barbarians";
  and the peoples are archetypes that mix through beliefs and events, not strict groups). A band that has had more than it can eat for two weeks outside winter, and
  welcomes strangers (`ways.guests`), may carry food to the nearest place and leave it (`#plenty` in `base/bands.js`; deed `left food`; `ways.gives`, `b.to`). It makes
  them more welcoming and the next time comes sooner. With the third time they leave that place something to keep (`N.gift`: garlands, a painted post, a bench, a bed
  of flowers; deed `made a gift`), are called for it (the Flower People, the Garland Folk, the Barefoot Ones, the Givers) unless they wear a beast's skin, hang strings
  of flowers round their fire (`flowers` in `base/camps.js`) and dress in every dye at once (`clad('flowers')`). About a quarter of lands have such a band within three
  years. Whoever has eaten the dead never gives. A band is still one thing made of where it lives, what happened to it and what it holds to: reed people can give, and
  givers can have a terrible winter. Not there yet: the gift drawn in the village, what they say at their fire, what they ask of a stranger.
- **Armies came out of thin air** (Reuben's plan, 30 and 31 December 2026: "Let's start building what we've put in this plan."). They were there the morning a ruler wanted one, knew at once
  of the peace, and went on the minute they had won. Now (`base/musters.js`) the garrison needs a day or two to pack. If it will not do, sergeants fetch one in six from the towns, who are armed nine a day in
  a clearing; that takes about a week, their towns miss them and remember who did not come back. At the end of its road an army stands and sends a rider home, and goes on when one
  has come back. It can wait in vain and go home, or storm a town days after the peace. It does not leave before its water carriers are back, but it does not wait for ever either.
  In twelve years of two worlds five of 35 armies went home unasked. Nothing of it is scripted: a clearing full of half-armed people can be found by anybody, and those who
  dislike them enough fall upon them without a war (`fell upon`). It usually leads to one within weeks.
- **Those who have eaten their dead do not count the others.** Now and then they go out by day to raid (`went raiding`), and run at whatever comes in their way, a cart or a hundred soldiers
  (`charged`). They never break off. It is rare: most worlds never see it.
- **The hurt lie there as people** (Reuben, 31 December 2026, 10:02: not carbon copies; where and how they are hurt, how they lie, face down, face up, crawling away). `base/plight.js`
  chooses what comes next from what is so, for battles and for a fight in a street. An enemy who stands over them is answered by playing dead, begging or crawling off.
- **Nobody ever came for a taken farm** (30 December 2026, Reuben 04:17: "unless they're having a blood festival ... trick people to come in to rescue them and then
  shut the gates behind them"; he likes the thought of an army sent home without arms, not the sight of it being done). From the third day a band that holds a farm may
  feast (`blood feast`; the ring then stays up). Whoever rules the farm sends 10 to 21 men from its seat (`went to free`, a patrol with `rescue`). When they arrive
  (`arrives` in `base/bands.js`, asked by `base/trade.js`) the gate is shut behind them and they give themselves up (`gave themselves up`, weight 3): each has `maimed`
  ('arm', a few 'arms'), the party walks home with `maimed`, and at home they are people to feed, not soldiers (`came home maimed`, weight 3; `base/follows.js`: fear,
  unrest, weariness, less trust in the court). The band has a way `cruel` from then on and is gone within two days. None of it is fought out or drawn: it is told, and it
  travels as tales. Not there yet: the men seen on the road and in the city as they are, anybody taking revenge, the same for an army in a war.
- **The marked had nothing to show for it** (30 December 2026, Reuben 04:17: "build a wooden palisade around the town to take over it. And they only do this temporarily").
  A band that has eaten its dead (`ways.ate`), five or more of them and hungry, may walk into a farm and stay 6 to 14 days (`takes`, `gone` in `base/bands.js`; `b.holds`,
  `b.back`; deeds `took the place` weight 3 and `left the place`). They eat what is there. Round the houses stands a ring of pointed trunks taller than the eaves, with one
  gate towards the lane, open by day and shut from dusk, and poles with skulls beside it (`palisade` in `base/camps.js`, kind `ring` in `base/works.js`, placed by `#rings`
  in `js/wild.js`). The ring is kept (`s.rings`, three at most) and falls in over a year after they have gone. While they are there nobody of the farm is seen out of doors
  (`held` in `js/homesteads/life.js`); what happens to them is not decided and nothing of it is shown. From then on such a band lives behind stakes and is dressed for it:
  red on the face, teeth on a string, nobody unarmed (`clad(..., { grim })`). Farms only so far, not the towns: a town's 130 m would need a ring of 800 m. One land in forty
  over six years. Not there yet: the feast for which the ring stays, luring anybody in, the gate as a trap, and anything done to those who give up.
- **Hunger in the wood only ever sent people home** (30 December 2026). A band with nothing to eat for three days running in winter, and no barn it could take from that night,
  may live on the one who died (`#eats` in `base/bands.js`): a deed `ate the dead`, weight 2, so it is told and travels; a mark on each who was there (`m.ate`); a way they have from
  then on (`ways.ate`), which makes the next time come sooner; no more guests; and a name that does not wear off (the Eaters, the Winter People, the Hollow Bellies). The town they
  came from goes quiet and afraid (`base/follows.js`). Nothing of it is shown, only told. In 40 lands over four years it happened in two. This is the first piece of the savage
  people Reuben described on 29 December; what such a people then believes, builds and does to others is not there yet, and must each stand as a rule of its own.
- **Nothing the traveller did ever brought anybody to them** (30 December 2026). Where a place within two days' walk tells of something done by somebody on foot, one of those who live
  there may come to the traveller's fire in the evening (`js/sent.js`), before whoever merely happens by: somebody thankful with a loaf where bread was left, somebody hooded where carts
  were robbed and nobody harmed, somebody paid to look where there were dead, and from the seat of a side, once there is a name or four places tell it, somebody in good boots who has
  it by bird. They tell it as it is told where they live, wrong number and given name and all. Nobody comes twice for the same deed. Whoever shared their food finds something in the
  morning: the hooded one leaves a paper naming a place (`st.book.evening.note`), the one from court five coins and an invitation (`.asked`). Nothing reads those two yet. A quiet
  farmer, of whom nothing is told, is left alone.
- **People who left were gone, and those who came were made up.** They are the same people now, if somebody fits and is still on the road.
- **Nothing stands in an even ring that people did not measure out** (Reuben, 29 December 2026: "ring buildings, ring farms, all the rings of things that were really bad"). A hamlet begins with
  its well on low ground, then lanes that bend and follow the slope, then one house after another where whoever came liked it best (`layout()` in `js/steading.js`). Seats and stones round a fire come from
  `about()` in `base/random.js`. Left round on purpose: the storm circle and other old monuments, dances, millstones, ricks. A new village thing is drawn unevenly or it is a fault.

### Fighting, 29 December 2026

- No fixed set of blows. A recorded cut or thrust is bent so that it goes through a chosen point; the recorded movement stays, so nobody flails. The one record of injuries decides how well arm and leg do it.
- Limbs come off by an edge only, with enough speed and at an uncovered place, so they are uncommon: about 2 in 150 wounds.
- Nothing about a formation is written down as a bonus. Two lines are people with weight and speed; a wedge, a wall or a slope is good or bad because of who meets whom. In 36 to 50 a side, standing
  in a wall, a deep block and a wedge do better against a charging line; a quarter held back does worse, because the front is thinner.
- A commander does not look up what is good. They fight it out in their head, small, by the same rules. With equal numbers a good one beat a hothead 14 of 14; against 80 the same fifty won 1 of 10, against 120 none.
- In a battle nobody may gain by coming first in the list. Everybody is moved in turn, forwards one step and backwards the next; before that, two equal sides ended 28 to 68.
- Shields are chosen for each side. With all of them carrying one, fifty beat fifty with few in 16 of 20.
- The deaths of the planned fights are used everywhere, but only where a blow leads to them (`base/ends.js`): doubled over by one in the belly, spun by a heavy cut from the side, a leg gone from under them. About half
  still simply fall, so that none of it becomes a habit.
- Reuben, 10:31: "each limb kind of needs to be treated individually. We don't actually want to add that to gameplay". So nobody who plays is shown a list of limbs. Each limb has its own state underneath
  and shapes how somebody moves, how fast and how hard they strike; people who live here go and have it seen to.
- A shoulder splits only under an edge that comes down, with weight, on somebody without plates.
- Nothing is cut along seams made beforehand (Reuben, 29 December, 11:55: partly through an arm, a leg, a neck, between the fingers, at many angles, so that everything stays unique). A cut is a plane through the place where the
  blade came in, lying as the blade lay, that ends where the blow had no more behind it. Whoever has one is drawn once for each piece, up to three cuts; everybody else costs what they did.
- A blow with more than half of what takes a limb off goes that far through it (`hit.far`, from `severs`). What is beyond the cut turns by its own weight about what still holds it. Half a leg carries nobody, half an arm holds
  nothing, half a neck kills nine in ten at once. A barber can sew the first two, or take them off.
- Whether a wound festers is one sum for everybody: how dirty, how deep, where, who sees to it and how soon. Out of a hundred with a very deep wound and nobody to help, about half die of an arm and four
  in five of a belly; a barber on the next day saves nearly every arm and more than half of the bellies.
- The barber-surgeon is whoever on the street has the nerve for it, and gets better with every wound. The healer in the wood stays what they are.
- Not in it: those at court (their deaths belong to `base/court.js`).
- Injuries last and show (Reuben, 2 January 2027): a crutch for a leg that does not carry, a wooden leg for some who lost one while others keep the crutch, a hook, a fork or a wooden hand, burns, linen and bloody clothes.
  Which of them somebody has is never written down: it follows from the wounds and who they are, so nothing can disagree with the book.
- Whoever plays has no list of limbs (Reuben, the same day: lightweight, not the same as for the people). A bad leg or arm stays until somebody has seen to it, is told in words, and with a bad leg one cuts oneself a crutch or hobbles.
- A wound has the name of whoever has it, and goes along when that name changes (`renamed` in `base/owns.js`).
- Boots, knees and a sword turned out of a hand (`#closes`, `#wrests` in `base/brawl.js`) need their moment: somebody reeling or without a weapon at arm's length, somebody getting up, a much better swordsman. They
  are never done to whoever is playing, because nothing warns of them yet.
- The man in plate (Reuben: "basically indestructible") has no rule that he wins. A blow on plate is nearly always stopped, and it costs him breath; a gap is found more easily when several hang on to him or he
  is down on a knee. He beat fifty in 16 of 18, a hundred in 4 of 9, a hundred and fifty never, after some ninety of them.
- Arrows and spears stay where they hit (Reuben, 29 December 2026), and nobody may ever look like a hedgehog: four in a body, two in plate, five in a shield, three in an animal, 160 in people and 240 in the ground.
  One more still wounds and falls down. Three in four that meet iron slide off. Who lives pulls them out after the fight, the dead keep them. They are drawn all together, so their number costs next to nothing:
  a step of a battle with 50 archers took 9.2 ms before and after (`hinterland/tools/shafts.mjs`), with 280 of them in view.
- A throwing spear in a shield cannot be got out in a hurry. Three in four let go of such a shield within two and a half seconds, with two in it everybody; nobody picks it up until the spear is out.
  Throwing spears are worth a lot, and not everything: of fifty against fifty who all have shields, a side won 9 of 10 when all of them threw, and 6 of 10 when half of them did and only half had shields.
- **Bows are aimed by hand** (Reuben, 30 December 2026: no dice; near, it goes where one aims, further off the wind matters, then even the turning of the earth; a novice may make a very long shot once in
  a million, and no exact spot to aim at may make it certain). Until 31 December an arrow followed its mark and a miss was settled when it was let go of. Now it flies as it leaves the string
  (`base/flight.js`). Up to 30 m one's hand allows for its weight by itself, further off one holds over the mark and into the wind. The ring wanders with the hand; it is steadier the more arrows
  somebody has shot (`st.shots`). Gusts change while it flies, and no two arrows are the same, so the same aim does not give the same shot. To help thumbs, looking round is slower with a
  drawn bow; the arrow itself is never helped. Archers aim the same way and reckon with the wind as well as they can.
- An arrow in an animal is not a dice roll. What lies on its way decides: heart and lungs seconds, liver a minute or two, belly some minutes, haunch, leg and skin heal.
- **Houses did not know who had lived in them.** Now each door has an entry in one kind of book (`base/dwelt.js`), on city streets, in the two villages and on farms: who, for how
  long, why they left, and who was killed, starved or lay ill there. Nobody hurries into a house where that happened, and whoever does pays less for it. Those who live there tell
  of those before them, the children's heights stay beside the door, one tool of the old trade hangs on the wall. **A farmhouse went away with its family**; it now stands for two
  years and falls in slowly. Whoever comes in that time mends it, rather than begin with a peg and a string.
- **Seven parts each had a search of their own for the easiest way** (trade roads, village roads, caves, city streets, city plans, farm lanes, winding paths). There is one now, `base/easiest.js`,
  with the same answers. The net of a city's streets is `base/net.js` and knows heights, so that streets can cross above each other. Bands that went home to a city walked through its
  wall and houses, because the way across country ended in the middle of the city; now they go through a gate and by the streets, as citizens and guards do.
- **A hit breaks off whatever somebody is doing** (Reuben: "animations shouldn't just continue ticking by when new information's there"). The pose they are in is kept and blended from, the longer the further it has to go; the
  blow turns them and pushes them its own way. A mace on a raised shield can still floor them. No movement may lock anybody.
- **A long battle is slow.** Two equal walls press for half a minute, draw apart because neither has breath, change rows file by file and press again. It wears on everybody's courage after some minutes, most on the side that has
  lost more, and that ends it, after 3 to 9 minutes. Shield stops on shield; the fresher wall pushes the other back.
- **Nobody who is hurt is left on the road** (Reuben, 29 December 2026). A little more than half of those who go down there are alive. Whoever has won puts them on the cart, two at the most, or
  carries them between two at 1.23 m/s, where a walk is 1.32. Whoever had to run comes back when the others have gone. Whoever has nobody is found by the next who come by, or fetched by two out of the
  nearest town, once they are missed, five hours later. They are nursed there for days and may still die. Robbers mostly lie where they fell: hardly anybody looks for them.
- **The wounded are fetched only when nobody stands over them**, and whoever fetches them lets go when an enemy comes. They never go before their own front row or between the two walls (Reuben, 15:14).
- **Those in the rows hand the fallen back themselves**, one hand each and without leaving their place, and only while there is a gap: whoever leans out with swords over him ends up worse off (Reuben, 15:19). Somebody very bold
  does it anyway, twice in eight battles. The hand he uses is the one with the weapon, which is not drawn meanwhile. In eight battles 60 of 70 came through the rows and about one in five of the fallen was brought out.
- **Bystanders who step in use their fists**, unless whoever is playing has a weapon out. From the third on they hang on to the arms; that is thrown off by striking, not waited out.
- **Whoever runs away runs somewhere.** To a door, by the streets, never past whoever they flee from; they lean against it, and it takes more shoves the more they are and the longer they had. Then some jump from the window above or
  let themselves down by the hands, and from high up some land badly, which their leg remembers. The nimble climb a low roof or a wall if that is nearer. Guards do not hide.
- **An old wound teaches and shows.** Eyes, ears, fingers and scars are kept in the one book of a body. Whoever carries them fights a little better, keeps their heart longer, and is not picked first. One of today does neither yet.
- **A broken limb comes from weight, never from an edge**: a mace, a boot in plate. It is uncommon: two people in eighty in ordinary bouts.
- **Nobody is made a hero.** A medal, a name and a command come of having been in front when it went well, or of what was left there; whether a ruler thinks of it depends on the ruler. A commander from the ranks leads a war in person,
  and can fall in it. In three worlds one or two rose that far in twelve years; a world at peace has hardly any medals.
- **Work hurts people seldom, and nobody is meant for it.** A miller about once in seven years, a farmer or somebody of a street far less. Whoever it has happened to warns the next, and it happens to them less often.
- **A miracle is one throw, once, for somebody everybody has given up**, and better hands throw better: at most three in ten, and none with a torn shirt. It is told as a miracle because nobody could have known.
- **What the family binds still has to be looked at.** It used to count as seen to, so that nobody outside a street ever sent for a barber.

## Thieves (29 December 2026)

- **Nobody founds a guild.** Somebody on a street took something and got away with it, somebody else is hungry or saw it and said nothing, and with the third of them there is a box under a floor. In a first
  count three of eight streets had one within two to five years; others never do. It pays for bread, for a guard who looks away, and to have one of its own let go; it falls apart when the judge, the road or better times take its people.
  When whoever is playing takes things and is not caught, others think: so it can be done.
- **Nothing it asks for is made up.** Somebody really is to be judged, somebody really is blamed for what another did, the book of debts is the one the street is in, and burning it frees whoever is in it. If it settles itself first, the work is gone.
- **Whoever is playing is one of the people in the city's book of cases**, accused, believed or not, and may be blamed for what they did not do. They stand before the same judge, who asks them; the coin of a fine goes first to
  whoever lost something. A guard asks once, politely.
- **Creeping is a choice, not a skill that grows.** Speed, ground, noise, darkness and which way somebody looks decide. Purses are only offered to somebody who creeps, so that nobody robs anybody by mistake.
- People of the streets are now to be seen in their rooms when a door stands open, asleep at night.

## One way to spend a day and to speak (29 December 2026)

- **A day is a list, and one part plays it** (`base/daily.js`). Five places each had their own; everybody still stands where they stood before. The crowd of a city and the camps in the wild keep
- **Missing roles come out of what is missing** (Reuben asked for apprentices in almost every job and for messenger birds with a keeper, 28 December 2026). None of them is there to be looked at: a pupil makes the forge
  quicker, a bird makes hunters set out sooner, puts more men behind a fence or brings bread, leather is wares in the city's store, and the washers have a reason not to like the tanner.
- **A keeper of birds is honest until something happens to them** (Reuben, 29 December 2026: cages, somebody who ties the letters on, and who could read them, change them, be bribed or blackmailed, but as
  standard sends them out and lives their life). Nobody is born dishonest: who gives in follows from hunger, wrongs and what somebody else knows about them. The deed says only what arrived, because nobody in the world
  knows more until people compare what they were told. A bird that flies there and back is real: it is fed in one place and sleeps in the other. One bird has one letter, so a second one waits; an army is not kept
  waiting, somebody rides.
- **A bird only flies home.** So nobody can send one anywhere. It is out there because a cart took it along, and whoever shoots it has silenced it.
- **Work at the gate is a matter of being known.** How much is asked for follows the season and the weather; who gets it, mostly who had it before.
  theirs: they have no end of the day, and somebody who is late there walks faster.
- **Whoever was struck speaks of that first**, wherever they live, and not of the weather next. Before, a city, a farm and a lone house each had an order of their own, and on the road nobody remembered
  anything. How much of a blow it takes until somebody is afraid still depends on who they are.

## Those who command nobody (29 December 2026)

- **Reuben's wish**: hard power is force, authority and law; soft power is charity, which makes everybody love somebody, and talking other women into talking to their husbands. Princes, princesses and queens who are missed, with a riot at the least.
- **One rule for everybody, and a custom on top.** Whoever has no post gives bread, visits and persuades; whoever has one decides. That it is mostly women comes from how far a city gives posts to women (`open`), which moves with how those do who get one.
  A husband whose wife is judge does the same as a wife whose husband is.
- **Nobody is persuaded by a number.** A wish goes from one person to the next, by who is married, related or a guest at whose table, and each of them agrees or does not by what they are like. Who told whom is kept, so it can be told where it began. The ruler thinks that it was their own idea.
- **Bread given away is real bread**, or real coin of that house, and ends when it runs out. Love moves slowly back when nothing is done for it.
- **What was given and is taken away is worse than what was never given.** That is where crowds come from, in proportion to how long it was given, how many are poor and how loved the giver is. In 240 years of city life there were 33 crowds and one ruler talked out of the seat.
- **As the king one is asked, never decided for.** One after another comes up with the same thought. One can ask who began it.

## Funerals (29 December 2026)

- **Reuben's wish**: the king's coffin through the streets with the army and the court, and a speech; a religious leader who is martyred, a crowd in matching clothes who burn the body in the middle of the city and then the judge's house or the seat; a city that mourns a young prince or a queen who fed the poor, with "minor rioting at least".
- **Nothing is staged.** Whoever is dead was somebody of the court or the church, with years in which they gave bread or did not. How many come, how many put on the same cloth and whom they blame follows from how dear they were and how they died. Hardly anybody comes for a ruler nobody liked, and those who do may say so.
- **They are the city's own thousand.** Who carries, marches, weeps or throws has left their work for it, walks there and goes back to it. What the speaker says is out of the city's own book of events.
- **A coffin for those who rule, a pyre for a preacher whom people loved.** The guard carries the first and the faithful the second. The army does not come for somebody the ruler had killed.
- **Rage goes to somebody.** To the judge who signed, else to the seat. The house that burns is a real house of the city, which has a gap there afterwards; a ruler may lose the seat over it.
- **The preacher can be met.** Twice a day on the market; the dearer they are, the more people stand there. They speak against a ruler who lets the city starve, and whether that ruler dares to do something about it is up to what the ruler is like.
- **One scale for every burial** (Reuben, 12:45: "things expand depending on how powerful they were, how rich they were, how much money was spent on it"). `base/pomp.js` makes one number out of power, coin, taste and love, and everything follows from it: bearers, box, soldiers, standards, cloth, windows, guests, fires, the speech. Coin alone gets the richest merchant about half-way; soldiers and the roof of cloth belong to those who rule. It is really paid for, out of the city's chest or the house.
- **As many people as there is room for.** A great ruler brings 1,000 to 1,500 people in from the country, with names from the villages as long as there are any. They walk in through the gates, stand where the nearest free place is, and go home. The stalls are packed up for the day. No limit was found in the rules: 6,600 stood in Hartholm and the streets round its market; what gives up first is the machine, and the scene "How many people fit into one square?" shows when.
- **Only the soldiers do anything together.** Everybody else weeps, wails, stands or leans out of a window in their own way and at their own moment; those far off in one of fifteen ways, each at their own pace.
- **The speech is a voice and no words** (Reuben: "we don't have any words in it, so we could just do noises"). What is said is still written below for those who stand near.
- **Crowds without bread use the same streets and the same stones** as crowds after a funeral, only by day and without fire.

## A lone traveller's evening (29 December 2026)

Out of a comparison with Red Dead Redemption 2 (Reuben, 08:58 and 09:00): fishing for everybody, an evening at one's own fire, a journal one sketches in instead of taking photographs, and
villagers with a talent who draw what mattered to them. Not wanted for now: deer that smell whoever hunts them, hidden treasure all over the map, painters as a trade.

- **A rod is whittled, and fish only bite where they swim.** Nothing says where: one sees them, or tries. A catch keeps for two days.
- **Nobody is made up for the fire.** Whoever comes was on the way somewhere, and goes on there in the morning. If there is nobody near, nobody comes. What they tell has happened, what the traveller can tell has too, and
  a killing told by the fire makes the guest leave.
- **The journal is a camera that draws** (Reuben, 10:25). One looks, and what the eye sees is put on paper by one shader, for every view alike; nothing is recognised, scored or collected, and it can be saved as a picture. It has 24 leaves: then one has to be torn out, or given away.
  A drawing that was given to a neighbour hangs in their house.
- **About one in twelve can draw** (`artists.js`). What they draw follows from their own life: whoever they share a house with, looking as they do in the street, the nearest real bridge, mill or lake, the day the sun
  went dark, somebody they buried. No list of pictures that the world hands out. It hangs in their home, stays there when they are gone, and a neighbour may have been given one.
- **What people draw is taken from the game itself** (Reuben, 10:26): real people are sat on a chair, real beasts stand on some grass for it, in the game, at that moment (Reuben, 15:21: nothing made beforehand); only places are still taken beforehand, out of the same land, and the same shader draws them. Everybody has a hand of their own, so no two drawings
  of one bridge are alike. Hinterland has no pictures drawn by us.
- **Faces are drawn by pen, not taken from pictures.** Faces of invented people made by a computer were tried and laid over the heads: too detailed beside the rest (Reuben, 29 December, 13:12). A few strokes more than the plain head has, by age and person (`base/likeness.js`).
- **Things can be recognised, and it still looks drawn** (Reuben, 29 December, 13:38). The pen sees in the shade now: a wall that was all dark is drawn by its edges and what is on it. Artists differ in what they
  work with, not only in how steady they are: most with a pen, some with charcoal, some with a brush and water; what is bought off a tray is often a woodcut.
- **One sees how well somebody can draw** (Reuben, 29 December, 16:25 and 16:26). Where a child lives, drawings lie on the floor: their own family with the hats and beards they have, their own beasts, what happened to them,
  and nobody under four can be asked what it is. Most grown people draw plainly; one in six of those who draw is gifted, and masters are paid by houses that have a little over: a fine pen, crossed lines, shade on the face,
  in a frame. Above that there is only oil, for rulers and the rich.
- **Rulers and rich houses have themselves painted** (Reuben, 13:38): in their best, in a chair of state or beside it, with the family, velvet and a land behind them. It is the real person with the real clothes of that court; those who ruled
  before hang there too. Nobody is a painter by trade yet, that waits.
- **How a house shows what it has follows from one number**, `who.pomp`, from the court's own fashion or from means. A modest court has less of all of it. Tapestries, chandeliers, plate and beds of state stand only where it is high.
- **Something hangs in many houses**, also where nobody draws: bought, or done by somebody who came through for a meal. What it is follows from where the house stands, what it has and who lives there. It is worked out from the house, not saved.
- **Maps are paper** (Reuben, 10:27). Carters, innkeepers, hunters draw the land as they have it in their head: wrong by as much as they get about little. What is meant to be found is on none of them.
- **A hide is worth what the season makes of it**, and lasts five days unless it is scraped and dried by a fire. Feathers lie where large birds really stood.
- **The dog shows, the screen does not.** It smells what the wind brings, stops and points; it follows what was hit and stands by it. It never kills. Deer do not smell the traveller: Reuben was not sure of that.
- Kept is what a drawing is of, some 150 bytes. Of the traveller's own the sheet itself is kept in the browser's store, and its lines in the save, in case the store is emptied.

## Bounties (29 December 2026)

- **Nobody makes up a price.** A city wants a gang for what it did and for as long as it is angry, and pays out of its own purse; an empty purse pays late.
- **The same three facts serve every side**: who is wanted, where their fire is, who knows. So whoever has read a notice can hunt them, say where they are, warn them, or ask to be one of them, and each of these is found out.
- Where they are stands on no map. One has seen the fire, or asks.

## The city's hours, and those who live on the road (29 December 2026)

- **Reuben's wishes**: water carried about at a certain time of day and other things at others, always people coming and going with their tasks; children who repeat the crier and live off tips; pedlars, tinkers and
  knife grinders who go from village to village, not as a caravan, with news, snake oil and false prophets, and a showy wagon that gets people going.
- **The hours belong to the city, not to a scene.** Whoever carries water is one of the thousand and does something else the rest of the day. Nobody appears for it.
- **Repeating the crier for a coin is made up.** Criers in Paris were paid by the cry; that children lived off repeating them is not in any source we found.
- **Nobody is a quack by birth.** Bold and hungry people begin to sell chalk; somebody who brooded and lived through a robbery begins to hear what the sky will do; whoever was driven off often enough mends pots.
- **A robbed pedlar lives.** Somebody alone with a pack puts it down. Before that the road killed them all within a year.
- **The prophet knows nothing.** They look at the sky like anybody else and are right about half of the time. One who has been right often is paid better and forgiven less.

## One living world (29 December 2026)

Reuben asked for a review of how the simulations hang together, and then for the core before anything new.

- **Nothing lives only near the traveller.** Before, the streets of a city and the villages of the valley went on only while somebody was near, and caught up with less than the others had. Now everything goes by one clock, whether it is drawn or not.
- **Households, not beds.** A city keeps its thousand people in about 290 homes (Reuben, 30 December 2026): families, houses shared by several, bunkhouses, guards' quarters and one
  orphanage, which the city pays for as long as it has anything. The other houses are workshops and stores. What stands in a room follows from who really sleeps there, and who only
  sleeps under the same roof is no family.
- **One engine for stories, in the villages and in the cities** (Reuben, 30 December 2026). `js/street/stories.js` runs the rules of `lives/` over the people of a
  street and copies none of them. Wrongs go to the city's judge, whoever stands in the square is looked at by all who have time, and what comes out there is true for
  the judge as well. A street forgets what nobody knows any more, so what is saved stays below about 0.3 million characters a city.
- **There is one kind of person.** Whoever the roads speak of is somebody who lives there. For the thousand of a city this is only true from the moment something happens to them: until then who they are follows from a number, and costs nothing.
- **Systems do not reach into each other.** They write down what happened, and `base/follows.js` says what follows. A new link is a line there.
- **What nobody writes down is noticed anyway.** Each morning a place compares itself with yesterday. So a new way of dying does not need to know who mourns.
- **A fever is one share for each place, not a list of who has it.** Where people are known by name some of them are ill; deaths are always somebody's. It burns itself out, because whoever has had it is safe. Without that every town would be ill for ever.
- **Graves close the city for a few days, not for a season.** At the most nine of ten stay indoors, and trade goes on, or a fever would always be followed by a famine.
- **The first blow is between two people.** Who hits somebody again who does not hit back has the street on them, and whoever is first makes it easier for the next. Children never step in.
- **Nothing of worth stays lying where people come by.** It is somebody's while one of theirs is with it. In a city, before its gates and where a patrol passes, the guards take it in and keep it eight days for its owner's next cart; then it is the city's. Elsewhere it counts as abandoned after a day and a third. Whoever is hungry does not wait, robbers never do, and if somebody sees that, it is theft. What robbers lose is nobody's.
- **A dead shopkeeper without family.** An apprentice who knows the trade goes on. Else whoever is owed is paid, the door is sealed for six days, and then a relation has come from far away or the coin is the ruler's. Either way somebody opens the same shop again.
- **A gang carries off what its people can carry.** The rest stays on the road, and that is where most of what lies about comes from.
- **Nothing in the pit is decided by dice** (Reuben, 30 December 2026: not Kenshi's percentages; what blocks and what lands follows from skill, injury and stamina together). A blow takes so
  long, seeing it takes so long, moving takes so long, and an arm is in the way or is not. The five levels only change those times. Breath is ten bars, and a champion without any still
  beats most people; one who is badly hurt as well does not. Chance is left where people differ from one moment to the next: a few hundredths of a second, a hand's breadth, what they feel like trying.
  Unseen bouts are still reckoned (`chance()` in `base/pit.js`), fitted to these: after a change to `base/boxing.js` that changes who wins, fit it again.
- **A fight in the pit ends as it would have ended with nobody there.** Its winner is reckoned from what both are like. When somebody watches, a bout that really ends that way is looked for beforehand and shown, blow by blow. Only whoever climbs into the ring changes it.
- **In the pit anybody may cheat, and hardly anybody does** (Reuben, 30 December 2026). The same rules for whoever plays as for the others: it helps, and it may be seen.
- **Nobody is killed in the pit for the evening's sake, except once, by order** (Reuben, 30 December 2026: the best friend, and the king's son). Whoever will not do it dies too. What is owed for that is
  written down as a vow with real people in it, also where the game cannot follow it yet.
- **A cock or a dog fight that nobody sees is run to its end**, since that takes a few hundredths of a second; so there is nothing to look for beforehand, as there is with a bout. How likely each is to win (`chance()` in
  `base/beastfight.js`) is only for the slate: fit it again after a change to how they fight.
- **A great night is beside the ordinary evenings, not instead of them** (Reuben, 30 December 2026). People are the ropes: they shove a boxer back in and never knock him down. The hundreds who come from outside are nameless and pay out of the city's purse; most of them only sway, so that a full house costs about twice what an ordinary evening costs to draw.
- **Fights without end count for nothing.** They are there so that Reuben can judge the movements (30 December 2026). The world is set aside meanwhile. Footwork and limbs that go through each other are not touched before he has looked.
- **Nobody in the pit is asked twice.** People box for coin, for fame, because they owe, or because they were dragged there; the city does all of it by itself, and whoever plays may too. It is not punished by a rule, but it is remembered by those it was done to.
- **The first evening behind the pit is set, and everything after it is not** (Reuben, 1 January 2027: a slice of the pit that one can give to others to try, twenty to thirty minutes). A life that begins there
  begins with two names on the slate, a friend and somebody who is not one; who they are, who pays for a fall, who stands there at night and how the bout ends come out of who likes whom, who has
  coin and who boxes better. Whoever comes up to whoever plays has a reason that is so already (`base/pitcalls.js`), and says it out loud; there is no list of things to do.
- **The pit is somewhere one lives and works, not a career of fights** (Reuben, 2 January 2027: an ordinary person who makes a living in and around a fighting house). A day has things that can be done and none that must be.
  Whatever nobody does is done by somebody else, who remembers it, and the house pays out of its own purse. Training is done and not chosen from a list: what is learnt follows from what was in the blows, the stones, the rounds.
  The coin in it is the house's, or somebody's who sleeps there, or a guest's: none is made. Sent to the market with a debt over one's name, one can run; it is remembered, and costs twice as much.
  A bout in whose corner whoever plays stands is not decided beforehand, like one of their own: what is done there is worth something. A name is made by what was done before people, for
  everybody there, and fades; it is said in words and never shown as a number. Nobody takes the hand of somebody who had brass in theirs.
- **Judgement and paper** (Reuben, 30 December 2026: "Yes please", to step 3 of the plan for more buildings and jobs). Five houses that stood empty are the city's own: courthouse,
  hall, record house, scribe and post. They add no second record of anything. The debts, the doors and the judgements of a street *are* its papers, and only what is wrong with one is
  kept, with who paid for it; so a false deed really moves a house, and the copy really moves it back. Hands count only in a city that is ruled by many; elsewhere they are held up
  and somebody else decides. A letter is as quick as the cart that has it, and is lost with it, coin and all.
- **A feud is what two families tell, and nothing else.** No list says who is an enemy of whom. When nobody tells it any more, or the two families marry, it is over. Most families have none.
- **A plan can fail in every way a real one can.** Who is asked can say no, talk, or be let down afterwards. Nobody plans anything around whoever plays; being asked into one is for later.
- **Small things are forgotten.** What nobody remembers and nothing goes back to is let go of after a year, so that a saved game stays small.
- **No people is written down** (Reuben, 30 and 31 December 2026). What is written are things that can happen to a band and answers it can give, and what speaks for each answer: what it has been
  through, what it values, what lies in the ground there, what it has heard. A society is only what comes of that. The order in the wood is one too: a band that began a hundred years ago
  for its faith and has had a hundred years to settle things. Whoever wants a people that does not come up adds a cause, not the people.
- **What is brutal is shown, and can be joined** (Reuben, 30 December 2026). It has an hour, it is done in the open, and nothing is skipped: one can do it with one's own hands, speak against it or cut the
  ropes. If nobody is there it is done all the same. Two things stay hidden, at most implied and never playable: whatever happens to children, and sexual violence. So nobody under eighteen is ever the one it is done to, and the young are sent into the wood beforehand and stay there until later.
- **A legend is a wrong account of something that happened.** It begins with a wound or a glimpse, and each place makes more of it. That goes for a man with a claw and for anything else that is seldom seen, also when it is whoever plays.

## Horses (31 December 2026)

- **For whoever plays, first** (Reuben, 30 December 2026: catch one, keep it shut in, learn to ride it, later into battle; "first for the player, or one person on the map"). Seven people of
  the towns ride as well, because an empty saddle has to belong to somebody. Soldiers in columns still have horses that are only drawn.
- **One animal, wherever it is.** Herd, rope, paddock, stable, a stranger's stable: the same entry in one list, with its owner, its saddle and what is in the bags. Nothing makes a second one.
- **What a horse does without its rider is weighed, not diced**: how it was treated and how far away home and the wild ones are. What people make of it is for `follows.js`, as with every deed.
- **Trust and being broken in are two things.** Trust comes from water, hay and somebody who stands there; being ridden comes from staying on. War is a third: it has stood in blood and noise and
  somebody sat still on it.
- **Not built:** buying one, breeding by hand, blows that hurt the horse under a rider, fighting riders on the other side, a cart behind one's own horse, horses in friends' games.

## Small things that happen to one person (31 December 2026)

Reuben: "a bunch of little events that happen to the character that don't necessarily have much to do with anything", as in Crusader Kings 3, and the wolf that one brings up.

- **A kind of happening is a rule, not a scene.** It says when it can come to somebody, what one may do about it, and what goes on from day to day. Which animal, whose ring, which
  stranger and which good are looked up in the world as it is. What is found was lost by somebody in a deed that is in the book, and asking whose it was can bring a murder to light.
- **Most of them are in no list** (Reuben, the same day: "we should make sure that we are coming up with our own random events. And that these can also be generated automatically, like our
  quests and the way that groups of people are formed"). `base/oddly.js` has three lists that do not know each other: what there is in the world, what can be the matter with a thing, and what one
  can do about it. A line in one of them asks what a thing is like (alive, small, loud, worn, eaten), never which it is. A good or a beast that is added anywhere turns up by itself.
- **What comes of it is somebody else's beginning.** A bell thrown down the well comes up in the next one's bucket; what was hidden is found; what was stolen is missed by one and has to be
  explained by another; a sign is fulfilled by whatever really happens next there, and whoever saw it is asked about the next. No chain is written anywhere. The dozen kinds with a page of their own in `happens.js` stay.
- **A bet is really done.** The traveller walks there and back, or brings what was named; nothing is thrown for it.
- **It comes to everybody.** About one person in fifty places a day, and nobody has the same one twice. They make up their own mind after a few days, by what they are like;
  the traveller who comes by before that may say what they would do, and is remembered for how it turned out.
- **The traveller's own are kept apart** (`st.book.happens`, with chance of its own), so that the world stays the same wherever they stand, until something is done about it.
- **Nothing opens by itself.** There is an animal behind one, a thing in the grass, somebody by the road; a page opens only when one goes up to it. One undecided at a time, two days apart at least; what one has kept goes on beside it.
- **The wolf is not a pet with a story.** It eats, grows in 24 days, hunts, is feared, and has young: five rules in `js/wolf.js`. That one ends up living in the wood with it comes of those.

## Meetings on the road (1 January 2027)

Reuben: "add some more random encounters", look at Fallout: New Vegas "and kind of copy some of their random encounters, but make it in our style".

- **The situations are taken over, not the people or their words.** Somebody who begs you up a hill where a trap is; those a side has sent, who first give you three days; old people who rob
  you politely; two over one find; the one who was let go; a couple with a bad plan; the note on a dead person; somebody looking for somebody; somebody who runs after what you carry.
- **Without a cause nobody comes.** In New Vegas they wait at a spot on the map. Here each needs something that is so today (a robbery in the book, a band in the hills, an empty store, something
  taken, somebody who never came home), and names it in its deed. In quiet country there is little on the road, and after a robbery there is a good deal.
- **They come to everybody.** They are kinds of happening (`base/encounters.js`, `road: true`) by the same rules as the goose; the same trap takes a villager's coin and brings the law down on the band.
- **It may not be true, and asking shows it.** A way with `stays` decides nothing and makes one thing clearer: a false name said twice, the mark sewn on a sack, what is in the bag.
- **The traveller does it with their feet.** They follow, carry the letter to the door, get there first. Nobody throws dice for them. Whoever fights is fought with like anybody else, and a band that
  loses somebody in it has one fewer in the hills.
- **Nobody opens a page on one.** They walk up, stop, and wait for an answer; walking on is one. At least a third of a day lies between two of them, and never at anybody's door.

Later the same day he asked for special encounters, "like in Fallout New Vegas and other games", and, asked how often they should come: one in twenty minutes outside a village is fine "if we have
enough for a bunch of stuff not to repeat. [...] I don't know why run into the same random encounter 15 times, or even twice"; and that we should build upon the written ones rather than rely on the
system for variety.

- **To the traveller none of the written ones comes twice.** Once is once, whatever became of it. When all that fit have been, nobody comes; the small happenings and everything else go on. Villagers, of whom there are
  hundreds, may each have the same kind.
- **So there have to be many of those** (`base/wayside.js`, 26 of them beside the first nine). In three worlds 31 to 36 of the 41 found what they need within sixty days.
- **Six there is only one of in a land** (`base/specials.js`). They are not jokes from outside: each needs something that is seldom so, and never comes to two people out of the same thing. One dog.
- **Most of them nobody has written** (`base/waymade.js`; Reuben, 1 January 2027: made by the world, from what has already happened, as the quests are). A deed in the book brings somebody on to the road: the one it happened to, one of theirs, whoever saw it, did it, or is blamed for it. What they want and what they keep back follow from that, and can be seen on them and asked about. What one does is a deed too, so whoever was given bread is met again, and so is a place that waited in vain. The written ones stay among them, one in three, and when those are used up these go on.
- **A cause is still asked for,** and what is done is still done: the robber somebody knits socks for leaves the band, the one who gives up moves into the village, soldiers sent round the hill bring the food back.

## What kept odd peoples from forming (31 December 2026)

Reuben: "if there's just one rule sitting there that stops these things forming, then we should change it", more runs, and the Battle Folk and the Fire Folk fleshed out in things other
groups can share. 300 worlds over three years were counted before and after.

- **Nine rules were in the way.** There was room for five bands and all five places were always taken; bands never ended; nearly every band began over hunger; whoever ran away joined the
  nearest band, whatever they had run from; every animal at the fire was a wolf; a band with an animal never had a name of its own; what was settled only ever got surer; only bands with an animal
  gathered at night; and those who were kept almost never rose. All nine are changed in `base/bands.js` and `base/folkways.js`.
- **New causes, not new peoples:** weeks without a catch, a prophet and the day they turn out wrong, leaders thrown out, a village that sends for them, a wedding with a village, somebody who comes for
  what they found, an oath, being laughed at. Some fall out and go, and think the opposite from then on.
- **The Battle Folk and the Fire Folk are written nowhere.** What marks them is in parts: half a collar and the pole of cut collars belong to whoever was kept and freed themselves,
  the ring and the posts to whoever settles things with their fists, the pot of embers and the baskets of fire to whoever something happened to with fire, the bed of embers to whoever ran or climbed
  for their lives. A band gets each for its own reason, so there are Fire Folk who sit still and bone carriers who box.
- **Most have no badge like that.** A thing on a string and a board before the face come to a third of those who might have them, or half the wood would wear one.
- **One person is enough.** Reuben, the same day: "not all of these strange groups really need multiple members. These could be hermits or loners as well", and "individually, they could pass it down
  to their children and their spouse. So over time, a group could become big, but it's not guaranteed". A band may now begin with one person or shrink to one, and goes on. Few-person fires have
  places of their own, so that they neither fill up the wood nor are kept out of it by bands. An earlier rule of ours that sent small bands home is gone.
- **It is handed on, or not.** Somebody may come to live with them, bring children or have some; every one of these steps is chance and may not happen. Two have to agree on what one had settled. Whoever
  grows up there stays, goes to where people sleep in beds, or leaves and lives alone the other way round. When the first one dies the others hold to it all the more, or let it go. Some of the peoples who have
  been out there for a hundred years go back to one person.
- **Eighteen, not fourteen, before somebody counts as one of them**, because whoever is one of them can be punished, hunted and fought.

## The sea reaches inland (1 January 2027)

Reuben asked for links between what there is, not for more things, and judges each by: "Does this create new things that can happen between people who already exist?"
Saltwick is the first: it was a picture worked out from the clock, and is a place with people, coin and a cart now.

- Fish comes from where there is water, salt from the sea or the ground. Before, every town had some of everything. So fish is dear in the hills and that is meant.
- A lack is only spoken of ('gone dear') where it is known which deed it came of, and for 45 days after it. Nobody guesses, or every town would always complain.
- Saltwick has one cart. It is what makes a storm, a robbery or a bad week felt: with two, nothing was ever late.
- Somebody inland turns out to have known a drowned fisher only when the carter says the name there (`#says`). Kinships kept beforehand for everybody would be a great deal of saving for something that seldom matters.
- Whoever goes out into a storm does so for a reason in their own house or because fish is dear inland. That is the one way in which the inland reaches the sea, and it closes the circle.
- A boat is lost about once in a year or two. Where somebody lent for it and never saw the coin again, nobody there lends to the sea for a year.
- Whoever goes away for good leaves a house as one who dies does (`Street.without`): a learner goes on with it, or the door is sealed. No house stands with nobody in it.
- Two deeds may never have one name. 'held up' is a robbery; a cart in bad weather 'sat out the storm'. `base/tools/pack.mjs` refuses a word told twice.

## A room of one's own (1 January 2027)

Reuben: "it shouldn't just be a decoration system. Furniture should have purposes." So there is no piece that is only there to be looked at.

- A piece is carried before one and set down where one stands, in one's own eyes: from behind, one would stand in front of it. It finds the wall by itself, and never stands in a doorway.
- Nothing is a bar. On a floor one wakes half rested, in a bed wholly; a meal does more good sitting down, and more again beside a fire.
- A chest holds as much as 40 measures of grain. The pack still has no limit: that is for the piece about weight and wear.
- Who takes something out of it is a person from the nearest place, by name, and only if they are hungry, or poor and not very careful of others. The hungry take food and not the silver. They carry what two arms can, nobody else comes while that is still open, and it is theirs then: coin in their purse, grain in their house. Nothing appears or vanishes.
- Nothing asks whether the traveller is near. Only how long they have been gone counts, as with everything else about a cabin.
- One sees the lid up, the door open, and which way the feet went. The name one has to hear from somebody there: it gets known by being seen, or by new shoes. Then one can ask for it back, or let them keep it, and both are talked about.
- Some bring it back by themselves. Most of those who take something are not bad, and it weighs on them.

## Strangers from far lands (1 January 2027)

Reuben: "samurai comes, starts a family, gets a trade. Generations later, there's a slight Japanese twist to his family and their way of doing things." Many lands, and it may as well end badly.

- **No samurai is written anywhere.** A land is eight traits (sun, sea, high, dry, herds, crowd, order, war) and what its people do at the door, at table, at a grave follows from them. He is what
  comes out where order, war and sea are high. Lands have no names here: villagers say what they were told ("the islands where the sun comes up"). They are likenesses of places, not the places.
- **Nobody decides how it goes with them.** They get a house, a trade that few have there, some coin, and then live by the same rules as everybody. Some ask, some mock; after a year they belong there,
  or they go on, or are made to feel that they should.
- **What is handed on is done, not told.** A child does what is done at home, less of what the lane laughs at. Each family holds on to two or three things and the rest wears off. When a thing has
  become weak, whoever does it no longer knows why: that is the slight twist. Measured over eight worlds: of eleven ways about nine are left in the children, six or seven in the grandchildren, four after that, and
  of those one or two as they were once done. Everybody else has less than one.
- **It goes out of the house by two doors.** A friend takes up one thing; a school teaches what one does with the body, and may outlive its master. What four in ten do there, three in ten of them no kin,
  is the place's own, and is laughed at no longer.
- **Most games have none.** Reuben: "It's completely fine if a player doesn't see these things on their first playthrough"; guaranteeing it changes little on so large a map. One new game in six begins
  with such a family, and in as many again somebody comes within three years (60 worlds). Then one every 8 to 25 years: more often, and a stranger would be nothing strange.
- Only Birchholt and Ashcote, because only there families are kept whole. Cities get quarters of their own instead (`quarters`, in the trade's places), with the same ways.

### When one of them comes to rule

Reuben, the same day: one of them might become a leader or a king, and that "would greatly influence, like, top down everything"; or there is "a ruling class" that follows the leader's ways while "the lower class might also stay the same". "These are both possibilities."

- **Nobody is made king for being a stranger.** Somebody comes to a court every 10 to 30 years, with a calling and no family, and is taken into a great house. From then on they are one of the court: they get a post or not, marry, have children, and stand for the throne by the same rules as everybody (`base/court.js`). Being strange counts against them, less so where the city already does as they do.
- **Two steps, and each can fail.** Those up there copy whoever rules for the reasons for which they copy their clothes (`fashion.js`, `minds`): hope, fondness, fear. The city copies those up there only as far as it trusts whoever rules. So both of Reuben's endings are the same rule with another number in it: loved, and the whole city does it; not loved, and there is a ruling class that lives as in another country. That costs trust by itself, every day.
- **A hard ruler may order it.** Then it is done for as long as they rule, and disliked.
- **What was done long enough stays** when the ruler is dead. Of two answers to the same question the later one stays.
- **Few cities begin with one.** About one in twelve has a great house that goes back to somebody from long ago, and about one in forty is ruled by it (600 cities).
- **In Birchholt and Ashcote** whoever leads is looked at in the same way: who is fond of them, needs them or is dutiful takes up their ways, who cannot stand them drops them.
- **Counted** with `node hinterland/tools/farkings.mjs 1-12 30`, when they still came more than twice as often, to see how it goes once there is one: 24 cities over 30 years. In 10 of them somebody from far away or of their blood ruled, 18 reigns of 168. In 5 reigns the whole city took up something, in 5 only those up there did, and in 8 it came to nothing much before they were gone.
- Whoever went off and comes home again is still who they were, with all their ways (`lives/afar.js`).

## When those from the wood take the crown (Reuben, 2 January 2027)

Reuben: the barbarians or the Wolfmen, or any group that forms, could kidnap the king's son, kill the king, grow so big that they beat the army, and take over; the son could be a puppet, "king in title, but they
would be ruling in reality". And they kidnap clever people from everywhere, turn them into half barbarians and learn from them, mad as they are.

- **Nothing of it is a story somebody wrote.** A band that lives by force and has somebody worth following may call the others (`ambition`). After that every step can fail: nobody comes, they eat each other's
  bread and go home, the ruler pays, sits there, or rides out and falls, the walls hold. Most hordes come to nothing.
- **It is meant to be rare.** In sixteen worlds of eight years three had a horde, and two a city that fell, one of them with the ruler's child for a puppet; no world has two hordes within two years. Do not make
  it more frequent so that a player meets it.
- **What they know decides how far they get.** A smith gives them iron that holds, a builder ladders, a sergeant a line, a clerk the knowledge of who is who behind the walls: only a band that knows what a
  seat is for thinks of putting the child on it and standing behind it. They learn it properly and do it in a way nobody else would (`odd`). Whoever taught them long enough paints their own face.
- **What they impose is what they already do.** The answers their band has come to (`ASKS` in folkways.js: who eats first, what happens to whoever does wrong, what is done with the dead) become the law of the
  city one after another. Nobody has listed "barbarian laws", so no two such cities are alike, and some of it does people good.
- **It ends for reasons.** One of their own beats the chief; somebody of the court gets past the spears; the people rise, or the child does; another crown sacks the city; or nothing happens for so long
  that they are a family with odd table manners. What did the city good is kept.
- **What is shown.** Hides, paint and skulls on posts before the seat, a fire on the market. What happens to a child who is taken is not shown and not told beyond that they were there and came back; nobody
  under eighteen is killed or judged by any of it.

## The same person everywhere (1 January 2027)

Reuben: "A person should never become a population number simply because they move between simulation systems." Measured on six worlds of two years (`tools/longrun.mjs`, then
`tools/persons.mjs`): of those who left a place alive, 57 percent were still somebody afterwards, and nobody's family was written down.

- **Who leaves takes along who they are.** `base/residents.js` writes it in the book of what happened to whom (`lives.past`): where they lived, under which name, whose they are, how old.
  Not what every part of the game knew of them: only what somebody could ask for later. The book holds 500; whoever has had a place of their own again longest is dropped first.
- **One way out and one way in.** `residents.lets(p, to, why)` into the wild, to robbers or under arms (`KEPT` in `base/memory.js`), `leaves` by the road, `enters(id, node)` into a place, which makes them the one
  they were if they lived there before. Whoever builds another place or another way of living gives `self` and `takes` and is asked by both.
- **The place counts, and nobody else.** A town whose somebody went to the wild had lost two people, and a levy's dead were counted when they were taken and again when they fell.
- **One person is in one place.** Going out removes them where they were in the same step, and the name in the book is renamed everywhere, also in what others remember. `longrun.mjs` writes `t` if anybody is ever in two.
- **A couple is not put together again by force.** Who found somebody else in the meantime keeps them. In the two villages a marriage has no end but death (`lives/`), so there it still stands.
- **A village of `lives/` takes only its own home.** Strangers go on.
- **What a deed sets off is found by looking, not by a framework.** A reaction hears a deed once, when it is written (`base/follows.js`), and may write another. It ends because each asks for something that gets used up: a person, coin, a chance, some days.

## Whose it is, and what somebody owes (1 January 2027)

Reuben: "Make possessions, debts and promises persist across the same boundaries as people", with "a small shared ownership model, rather than separate ownership rules for every object".

- **Nobody's book is copied.** A horse still says itself whose it is, a boat too. `base/owns.js` only asks them all the same question (`add(kind, { all, gives, renamed })`), so there is one answer and
  nothing that can disagree with it. Registered: horses, boats, beasts that were driven off, what was built by hand, farmhouses, every named thing of the two villages.
- **Not everything is a thing.** Coin, grain and goods have no owner each, but what was taken of them has a case (`taken`) until it is settled. The tools and weapons of ordinary people are not things of their own, a town's
  cart is the town's, and the weapons of an army its side's.
- **Right and use are two people.** Whoever has the use of somebody's boat in good faith is no thief. They are asked for it once, a house and not a head of a house, and get back what they have put into it, or are left it, or refuse.
- **Who is away still owns and still owes.** The family has the boat and the debt with it. Only who is dead is inherited from: their house, or else the place.
- **No judge outside the cities.** The one robbed asks around, thinks of somebody (sometimes the wrong one), goes to the door. `cases.js` is the one book for it, also in the cities.
- **A promise is a debt with a day.** `words` holds who gave it, to whom and for what. `stood` counts what somebody has kept and broken, and whoever lends or gives work asks `trust`. It waits 384 days for who is away.
- **Robbers take beasts, not numbers** (`base/driven.js`). The beast is the one from the pen, the farm milks less, and it is known again by whoever had it where it is sold.
- **Robbers answer for it, if anybody knows it was them.** The owner was awake, follows the tracks while the beast is still in the camp, or hears it from whoever bought her. Nobody else tells them, and about four in ten
  never know. Then one thing happens, by who they are: nothing, the guards of the city (who put a price on the gang as for any other deed), or the neighbours go. Those are people of the farms round about, grown and with time,
  never children; whoever falls at the fire is dead at home. They may find ashes, an empty fire with her beside it, or the whole gang. A gang that lost her like that, and still exists, may come to that farm once more.

## Who comes home (1 January 2027)

Reuben: "not everyone should welcome somebody home".

- **No scene, but days.** `base/homeagain.js` lets each of them decide for themselves over some days: the one they were married to, the family, whoever has their work, whoever has their house, a neighbour. Each asks what they felt
  before, why that one left, what has happened since, and nothing is decided for all of them together.
- **Nobody is put out for somebody who returns** unless they let themselves be: the work is there if the place is empty, otherwise something else is found, or nothing.
- **There has to be a reason to come back.** Homesickness after a year elsewhere, a gang or band that is no more, the end of a war. Who never had anybody there stays away.

## A deed is answered once (1 January 2027)

A reaction used to hear a deed for two days and four kilometres, so nobody who was away ever heard what had happened to their own. Now each line of `base/follows.js` keeps which deeds it has answered. What is somebody's own (`OWN`) has
no limit of time or distance, and waits until they are home. What a whole place answers still has to be near and soon: nobody holds a funeral procession a year late.

## Households and shops that outlive their people (Reuben, 1 January 2027)

His order: no two thousand people simulated in full, but the household as what goes on, and succession before any new craft.

- **A household is a line in a book, not a mind.** Who is in it, who is married to whom, when they were born, what they work at, and the last things that happened to it. It is looked at once in eight days. Thirty years of one city take some ten seconds. Whoever something happens to is made real from there, as before, and is the same person, with the same people.
- **One name for life.** A place in the city (a bench, a bed in the barracks) is not a person any more. Whoever dies leaves it, and a grown child of the city has it next, or somebody from a road, and only then a stranger.
- **One rule for every shop.** The nearest who can do the work and wants it, with chance: partner, child, apprentice, widow or widower, family, buyer. Nobody has a shop who is a child or cannot do the work. Not every shop goes on, and after a while somebody begins there with whatever is missing. So a town's trades change.
- **What speaks against always letting it go on:** a town in which nothing ever closes has no news, and a young person who has learned something would never find a door.
- **An apprentice who takes over owes the family for it**, in `trade.owns`; a buyer pays at once. No coin is made.
- **Nobody of a city is counted twice.** A city grows by births here. There is no limit, but the more crowded it is, the later they marry and the more often they fall ill; otherwise one grew by 3% a year for ever.

## Tired, cold and hungry (1 January 2027)

Reuben: "Gentle needs", no bars, and social: people invite you to eat.

- One day without is nothing. After two one feels it, and a meal, a fire or a night's sleep puts it right at once. Nothing of it kills, and nobody is stopped from anything.
- Each does one thing one can feel with the hands: hunger takes the breath out of running, cold keeps small wounds open and slows the legs, and tiredness slows a blow.
- It is said in one sentence when it begins and one when it is bad; then it is silent. How one is stands at the top of "You".
- What a night is worth depends on where one lies: the roof, its holes, the rain, the fire, the bed. In the morning one hears what was wrong.
- Time that passed without the traveller (a jump, a prison, a long way by cart) never starves them: somebody gave them something.
- Who asks a stranger in is a person of that place. It hangs on how much they care for others, on what their people think of the traveller, and on whether they have eaten themselves. What is in the bowl comes out of their bread. With none in the house one still gets the fire. It can be given back, and both are talked about.
- Somebody who plays a king is fed, and somebody who has gone wild has ways of their own.

## The house with the red lantern (2 January 2027)

Reuben: "we're also missing the world's oldest profession. Obviously we're not going to animate that, we could just put two people underneath the covers", with the soliciting before it, and "old-timey, like fancy dresses".

- **Everybody is grown, and the rule itself asks.** Twenty years, for whoever keeps the house, lives in it, works there or goes in, each time and not once. Somebody younger behind that door shuts it the same day.
  `tests/bawdy.test.mjs` follows twelve worlds for three years. Whoever plays somebody younger is not offered anything there.
- **The door shuts.** Nothing is shown or told of what is behind it: an hour later, or two asleep under one cover up to the chin. The words are about money, boots and the neighbours.
- **A livelihood like the others.** Somebody with a door, little coin and the nerve for it begins; nobody is given the part. Rent, a landlord who is paid not to look, leave from the city, wine, a slate for guests. Who works there came because of something
  (`why` of the deed), keeps three fifths, can say no to a guest, and goes when there is enough put by. Nobody is held there by a debt, or otherwise.
- **The others have their own view.** A husband or wife hears of it through whoever was at a window; the church has its day on which it is dark; the hall can vote it down, and among those who vote are its guests and its landlord.
- **Only on the two full streets.** The thousand of a city are not people enough to have a reason for it.
- **The dress is one more piece of clothing** (`dress` in `base/looks.js`), for grown women, and for anybody at a court or a feast who is given one.

## Small lives in the two great cities (Reuben, 2 January 2027)

His wish: begging, shoe shiners, children who steal and run from the orphanage, tricks for pints, people who buddy up for a beer, tabs, things sold in the pub. In the cities only, because there nobody can find these people, "or they can".

- **Nobody is a street child by lot.** The house for those who have nobody is full, somebody ran from it, there was one too many at the table, or somebody came along the road alone. That reason goes with them, and is what they say when asked.
- **It ends, in more than one way:** home again, taken in by family or by whoever they stole from, a trade, a bed, a room one of them pays for, or grown up with nothing else learned.
- **Mostly nobody knows who it was.** Two of three who lose something have nobody in mind. The others think of somebody they have seen about, and that may be the wrong one. A child is never stood in the square or sent out of the gate: the judge has them put to a master or given a bed.
- **Brothers and sisters are not parted.**
- **No coin out of nothing.** A coin for a beggar is in that child's purse, a mug on the slate is out of the cask, and a comb bought in the tavern was really taken from somebody, who knows it again when they see it.
- **One is asked before one is judged.** Whoever catches a child with a hand in their purse can take it back, let it go, ask why, call the guard, or find them a bed or a master.
- What happens to children stays small and is never shown being cruel.

## Children who look and listen (Reuben, 2 January 2027)

His wish: bribe the street children to spy, find things out and steal; one child for one thing, or in time an army of them for something elaborate; somebody in the city who does this, as a spymaster would.

- **What they bring is so.** Who stole what, who takes from the treasury, what a letter said before it was changed: all of it stood in the books already, and can be used where it could be used before (at court, with the judge, with whoever did it). A child may come back with nothing, because it was afraid, or because somebody else pays it as well.
- **Coin is not trust.** A child one has never given anything does not go. One who has been treated well says less when it is caught, and tells one when another has been bought.
- **Many can do what one cannot:** empty a house in a night, sing a true thing about somebody at court until the judge has to hear it, be seen everywhere so that the guards look in the wrong place. Those with a bed in the orphanage come too, by the window.
- **It goes on while one is away,** for as long as they are paid.
- **The other one who pays is nobody invented.** It is somebody who slept behind the ovens as a child and has coin now, or whoever keeps the ruler's door. They want coin from those with something to hide, or to be somebody who knows. They play by the same rules, can find out what one has done oneself, and one can pay, join or show them.
- **Anybody with a purse can send a child** (`employs`), so that gangs and houses need no second set of spies.
- A caught child goes before the judge as any other child does: a master or a bed, nothing worse.

## Gangs in the two great cities, and what goes on underneath (Reuben, 2 January 2027)

His wish: gangs who have street fights and wear something by which one sees whose they are, who begin to hate each other because they ran into each other; who are paid by political enemies to burn
down houses, and to look like somebody else while they do it; who know the robbers on the road, take grain off a cart and sell it where there is none, and who pay for a feast and treat their own
quarter well, so that the quarter stands behind them.

- **A gang is not put there.** It is what happens where three people between fifteen and thirty-four of one quarter have no work, no wedding and not much else. In a good year there is one or none in
  a city, in a hungry one there are four or five. It ends when there is nothing to share, or with the guard.
- **Nothing they have is made up.** Coin comes from shops, from great houses and from the market; grain from a cart that was really robbed, out of the robbers' own hoard. What they give to the quarter is
  the same bread.
- **The quarter is their armour.** How well it thinks of them decides whether anybody has seen anything when the guard asks, and how many come out of their doors in a fight. So kindness and
  calculation look the same from outside, and that is meant.
- **One cloth, one colour, worn in one of four places**, no two gangs of a city in the same colour. Whoever is paid to be somebody else for a night wears theirs, and that can be seen. It may come out
  years later, because seven people were there.
- **A fight is a fight.** If somebody is there, it is fought with fists by the same rules as every other, and who is left standing has won. If nobody is there, it is reckoned at midnight. Whoever plays
  can hit one of them without the guard being called, as in a tavern, and then has all of them who stand there.
- **Children have no part in it.** Nobody under fifteen is in a gang, and nobody who is drawn as a child stands with them. A gang may pay children to listen, as anybody may (`js/smallears.js`), and no more.
- In the code they are *crews*, because *gangs* was taken by the robbers on the roads.

## Next

1. The move. The game, its saves, tests and speed stay as they are; no simulation is changed on the way.
2. The record of persons, households, ties, ownership and events, with a version from the start: [`record/`](../record/README.md). The generator ends with
   a finished world in that form; the editor begins with a list of changes laid over it.
3. A world that grows: land, a few groups of people, and some 150 years in which settlements, roads and trade come about for reasons. A small tool of its own that takes
   seconds, so that many worlds can be compared, with the years to look through. Nobody places a town by rule. Every person in it is
   somebody from birth, so nobody has to be made up afterwards. What it measures over many worlds is in [`history/README.md`](../history/README.md). Its time-lapse stays.
   Its checks: births, deaths, moves and people made out of numbers add up; every settlement has a traceable beginning; every settlement can get food, water and what it
   lives on; people, families, events and places agree about what happened; the same seed, version and settings give the same world.
4. A trial with about 60 people whose lives touch each other: three generations, shared households, moves between settlements, a few trades that need each other, inheritance,
   debts and favours, knowledge that spreads imperfectly, one abuse of power, and consequences that last. By a first estimate a person with ties, knowledge and past takes 8 KB, so 60 fit in a browser's 5 MB, and from about 500
   on a save may have to be compressed or forget sooner. Measure before deciding, also how much a phone's browser really gives.
   Done in `lives/`. What counts as good enough is in `lives/tools/judge.mjs`, and it passes; no more tuning without a new reason.
5. The simulations on that one world, with one person and one event as written here. Three jobs, not one (Reuben, 28 December 2026):
   a. every settlement has one economic state that everybody asks; b. the sixty are connected to those settlements; c. the old villages in squares and the
   doubled trade are retired. a and b are tried out beside the game first. c waits for the finite world, and nothing before it depends on it.

The chosen world is saved whole. The game never runs the generator, neither while somebody plays nor to open a save. Until 5 no new system is built on `Realms` or on the endless map, because the finite world replaces both.

## What years with nobody playing showed (1 January 2027)

- **`tools/longrun.mjs` plays many worlds for years, `tools/longread.mjs` reads what came of it.** Run them after any change to trade, coin, births or deaths; `alone.mjs` has only the roads.
- **A town on the roads buys with what is in its purse.** The countries of `base/world.js` let a town buy for 25 coins it did not have, and the debt was lost: a world grew by up to two thirds in four years. That had
  hidden something worse: the desert bought more from beyond the map than it sold there, and a place off the roads took coin and never spent it. Without the credit the towns were dry after six years.
- **Beyond the map there is only the coin that was spent there.** The more has gone out, the more they pay and ask (`World.#beyond`), so it comes back by itself. Only for countries counted together with the roads.

## A place learns from a death on the road (1 January 2027)

Proposed after 161 village deaths were looked at one by one: 91 of them were fights on the forest road, and nobody ever went out less for it. The coordinator said to build it while
Reuben was away. All of it is in `base/world.js`. The same evening Reuben asked for more: see the next part, which took the place of what was said here about merchants.

- Whoever comes home from a fight in which one of theirs fell brings it along (`c.fell`), and the place is careful of it for `WARY` = 30 days (`wary(id)`, 0 to 1: a half for one dead, less
  every day): fewer go out looking, more of them at once, not near to where it happened; a merchant goes far only for more gain, with a guard or two. What nobody came home to tell
  changes nothing.
- Whoever has a child younger than `SMALL` = 12 goes out to look about, trade, patrol or bring help only where there are not enough others. War and raids take whoever can fight, as before.
- Nothing forbids a fight or keeps anybody alive: a careful place can still lose everybody. To take it back, `WARY = 0.001` and `SMALL = 0`.

## A road that kills people, and what they do about it (Reuben, 1 January 2027)

"A failure of the world to respond to a repeated danger", not a question of how strong anybody is. "The game shouldn't just make the road safer after enough deaths. It should let people try to make it safer, with
varying degrees of success." And: tell a dangerous road from one where the game only keeps making people meet. It was mostly the second: seven parties of strangers in the wood at any time, each replaced as soon as it was
gone, and three of the ten places where they stop (halfway along a road, always the same tree) had two thirds of all fights: 93 fights to 100 journeys, three dead. All of it is in `base/perils.js`; its numbers are in `PERIL`.

- **There is no number for how dangerous a road is.** "Not a universal danger score that everybody knows, but a collection of local beliefs" (Reuben, the same evening). Each of them knows what they know (`s.people[id].fears`): they were
  there, or lost somebody there, or were told. It goes from mouth to mouth, in the house at once and in the village within weeks, and whoever tells it makes it more or less. Only what somebody came home to tell; where nobody does, those who
  wait for them know which road it was. It fades after a year and a half for who was told, after three for who was there, and never for who lost somebody. Who moves away takes it along.
- **Whoever has come and goes for years with nothing happening** (`walked`) thinks little of it, and says so in front of those who are afraid. If it goes wrong afterwards, that is what it is put down to. Who lost somebody there is talked out of
  it by nothing: they will not take that road, somebody else has to, and if there is nobody else the cart stays at home until there is need.
- **The same out in the land**, between the towns (`base/roadword.js`): one number for each road, which every cart knew at once, is gone. A town knows what befell its own carts once they are home, what was found near by, and what carts from
  elsewhere tell, who make it less. So one town goes round for weeks and the next drives straight into it. A driver who has come home often goes against what is said (`drove all the same`), and a driver says it once, not every week.
- **On the way** whoever comes in is told at the inn what has happened round there, by one who knows, and tells it at home; two who meet on the road do the same. Never at third hand.
- **A cart** goes by what its merchant thinks: round a dreaded road if there is another, with up to half as much on it, with guards or a second cart. Those at home who are afraid for them ask somebody by name to go along, who may say no.
  Or they are paid, and the cart has that much less to spend. Or it waits for company, five to ten days, and then goes all the same.
- **What a place does, a third of it pushes through**: those who are most afraid. Where only one or two know of it, nothing is done. Who knows too little to be afraid sets out as ever.
- **Guards** are asked of whoever is strongest near by and does not hate them, and paid if there is coin. The answer hangs on what they think of each other, how greedy the leader is, whether they know that road as bad too,
  and hunger. A no is remembered.
- **Their own watch** goes and lies there for some hours: guards, and whoever else has the heart. It may beat somebody, find nobody, come home fewer, or not at all. Often nobody will go. What they believe at home afterwards need not be so.
- **Nothing makes a road safer by itself.** Strangers know how they fared at each place (`s.folks[id].haunt`): where a robbery paid they come again, where they were beaten they keep off, and half of that is forgotten in 40 days.
  Those who were beaten all over come less often, and nobody is sent in their stead. On a road they stop anywhere along it.
- **Strangers come as they come** (`COME` in `base/world.js`, by season), and nobody is replaced: 0 to 9 parties, in the whole game about three, where there were always seven or more. That was the accident in it, and is no answer of anybody's.
  At 0.8 it is as before.
- Who fights whom, and how a fight ends, is as it was. Pedlars and pilgrims still fight by chance: that is Reuben's to decide.
- Look with `node hinterland/tools/roads.mjs <folder of longrun.mjs>`, which also says what became of a place after a watch had been there. `measures.mjs` says how many know what.

**What outlives the people it began with** (Reuben, the same evening: "institutional continuity") is counted once a year (`tools/institutions.mjs`, shown by `measures.mjs`): families with a third generation, shops that go on in other hands, trades
still followed, places lived in again, customs held to by people who were not there when they began, offices that stay in a family, and how long weighty things are known, at first hand or by hearsay.

**Wrongs that could be put right** (Reuben, 1 January 2027: "unresolved known contradictions") are counted in every long run since (`tools/wrongs.mjs`, shown by `measures.mjs`): somebody was punished for what another did, somebody alive
knows better, nobody has said so, and they are still thought guilty. It shows whether the world can correct itself. It need not always: the number is there to be looked at, not to be brought to nothing.

## Places that empty and are lived in again (Reuben, 1 January 2027)

- **A town may be given up, seldom and for a reason.** It takes a blow (hunger, fire, cold, fear) to a place that has already lost more than a third of its people. Only one at a time in the land, three years between two,
  and nine years' rest for a place that was settled again. In twelve worlds of eight years nine towns were given up, and none twice. "No town emptied" is no longer a test that passes; "one town emptied twice" is a fault.
- **It lies there for at least 150 days, mostly for two or three years.** Then a handful comes from somewhere real: a town too full or too hungry, the gates of a city, a band out of the wood, those who once left, now and then somebody from
  very far. They take houses side by side; later ones from elsewhere take others. Nobody moves when somebody else comes (`plotted`).
- **What had fallen in is mended the way it is done where they come from**, and never looks as it did. Houses are not taken down for it: there are ruins beside lived-in ones until somebody needs them.
- **A year is 56 hours of play**, so hardly anybody will see all of it happen. So some worlds (16 of 80) begin with one town it happened to long ago, and a few (2 of the first 16) with one where nobody has gone back yet.
- **The two cities cannot empty**: rulers, courts, guards and all streets hang on them. But a third of their houses stood empty after the great sickness, and now and then those who moved in came as a group from one place, and built as at
  home. Nothing about it is rolled with the dice of the city: its houses are the same ones as before. When the grown island has more cities, the rule in `base/again.js` can hold for them.
- **Several styles in one place are the exception, repairs are the rule** (Reuben, 1 January 2027). At first both cities always had such parts, a fifth of all houses, and 33 of 40 worlds began with a town of several styles. Now one city in
  eight has one (`MIXED` in `js/parts.js`), and one world in ten such a town; who follows the first settlers is mostly from where they were from. Patches, new daub and boards over old ones are on most ordinary houses, and stay.
- What they keep of home besides their houses (customs, food, words) is `ways` in a ward, in the form of `base/faraway.js` (strangers from far lands). It is still empty here.

## Villages that people leave (Reuben, 1 January 2027)

Reuben: not by raising birth rates. "The important thing is to make village survival emerge from ordinary life."

- **What was measured first.** (A first report said the villages grew old. That was a fault in the counting: whoever had left was still counted as there.) In the two villages together about one child a year turns 17, and about as many of 17 to 29 left for good. Three times as many people left as died,
  and most often they went to live in the wild with nothing wrong at all. Of those who left, one in five left a husband or wife behind, and nobody who was left behind ever married again.
- **It is people who leave, and not places.** The chance that somebody goes off to the wild used to be the same for a village of nine and a town of ninety (`base/bands.js`). Now it goes by how many live there.
- **Nobody walks out on a husband or a wife because of a story.** Hunger, grief or a war can still part two people; then whoever has nobody goes first.
- **Nobody waits for ever.** Whoever was left waits one and a half to five years, longer the more they love and the more they keep to what is right, and is free then
  (`lives/suitors.js`, 'nolonger'). Whoever comes back after that finds it so.
- Births are as they were. Look at it with `node hinterland/tools/lifecycle.mjs 1,2 6`: who is unmarried and what stands in the way.

## The first half hour (1 January 2027)

Reuben, 1 January 2027: press Begin, be put into somebody's shoes, and have twenty to thirty minutes of things to do, so that people can play it and say what they think.

- **Begin chooses for you.** While the title is being read, worlds are lived through in the background (`js/life/first.js`) until the morning of a feast in one of them, and the
  life with the most going on that morning is taken. "Choose a life yourself" is a small button beside it.
- **Why a feast.** It is the one day that has a beginning, an hour everybody waits for and an end, and on which the whole village sits together: whoever one has fallen out with included.
- **Nothing is staged for it.** Whoever walks up to the player has a reason that is in the village's book (`js/life/business.js`): a debt, a theft, a quarrel, something they know.
  Every answer goes back into the book. Whoever has no reason stays away, so a dull world is not chosen in the first place.
- **They come to you.** A beginner does not know whom to ask. At most one at a time, with a minute or two between them, in front of one and not from behind, and never while
  one is indoors, fishing, riding or sitting. After the first day a few a day, far apart.
- **No list of tasks.** What was agreed stands among one's own thoughts. Nobody checks up on it but the people concerned.
- **The feast waits for its hour.** It used to be over, in the book, the night before. Now what each house brings on the morning counts, and so does a vow spoken at table.
- **The player does nothing great by themselves:** no quarrel, present, peace or vow at table happens to them unless they choose it.
- **The morning after says what came of it,** in words, and then asks a few questions. The answers are sent nowhere: whoever gave them can copy or share them.

## Worlds with a past (Reuben, 1 January 2027)

"We should also pre-generate some worlds to use as templates or starting points."

- **A whole game is kept, not a seed.** A seed gives the same world only as long as no rule changes, and rules change every day; the found stories of the Watch menu were lost that way. A game that was put away goes on by whatever rules there are now.
- **It costs about 1.6 MB each** and is fetched only by whoever chooses it. A new `VERSION` leaves them behind: then they are looked for again, which takes an hour for twenty worlds.
- **Chosen for being unlike each other**, out of worlds that lived twelve years with nobody in them; the day can be picked (`longrun.mjs` with `AT`), for the same rules from the same beginning lead to the same day. Nothing in them was changed by hand.
- **What is said of each is out of its own book.** The page tells what anybody there could know, and not what will come: with the traveller in it, it may go another way.
- **Anybody can be lived there:** the same lives as in "Choose a life yourself", begun in this world and not in the one with the best story for them.

## Small creatures, caught and kept (Reuben, 2 January 2027)

Reuben: "We could have ant farms, collect butterflies, collect basically everything collectible, snakes, spiders, all that."

- **What one sees is what one catches.** No creature is made up for the net. The one that sat there is lifted out of the world, with its size and its colour, and its place stays empty for twelve days.
- **No dice.** The net comes down after a third of a second where the creature was. If it is still there, it is in it. Whoever walks up to it finds it gone; whoever creeps gets near.
- **A hand does for most of them.** Not for an adder or a scorpion: that hurts, and never kills. Without a net the button is only there for somebody who creeps, or it would be there at every pond.
- **No list of what is missing.** There is no album and no count. What a case holds is seen in the case. Where a kind lives is told by people who collect.
- **Dry ones keep, live ones have to be fed.** What is forgotten in the box gets out; it does not die in there. Ants dwindle to their queen and begin again.
- **Ants dig by themselves.** Their ways follow from the box, and how much of them there is from how long and how well they were fed, counted from what is written down, so it is the same however often one looks.
- **Other people do it too**, at most one or two in a place and out of its own people, without anybody playing: they find what lives round them at that time of year, swap, refuse one another, pay for what
  they have not got out of their own purse, and it goes to somebody after them, or out. That is where a collection is worth something; no shop buys a beetle.
- **The healer** takes adders and toads for what is in them, and lets them go.
- Left out: thieves who go for a collection; cases on the walls of those who collect, seen from inside; birds' eggs, fish and anything with fur, which have their own ways of being kept.

## Animals that are born with something (Reuben, 2 January 2027)

Reuben: raise a wolf puppy, breed it with a dog, and so on down to an eighth of a wolf or up to seven; the same with horses, cows and the rest; no two animals alike in
height, width, colour or patches; and "its trade-offs, because I would imagine if a cow produces more milk than another cow, it needs more calories to do that".

- Two strands, as with people (`hues.js`), not a mean of the parents: a black mare and a grey stallion have black foals and grey ones, about half and half, and what neither
  shows can come back in the grandchildren. Colours follow what is known of the real animals, shortened to a few places (`base/strain.js` says which and from where).
- An animal nobody has bred has its strands from its name, so nothing has to be saved for it, and the animals of one house are of one line and look it.
- Nothing is only good. More milk is thinner milk and a hungrier cow: what grows where she stands is enough for an ordinary one, and for the rest somebody cuts grass. A quick
  horse is out of breath sooner and is harder to hold. Brother and sister bring out what is wrong with the family (`weak`).
- Speeds are real ones, in metres a second, and have an end (Reuben, 2 January: "We need the ranges"). An ordinary horse does 48 km/h and the quickest ever measured 70; about ten generations of the quick put to
  the quick get there, and nobody gets past it. `base/paces.js` has both figures for every kind and `base/ANIMALS.md` where they are from. The page about an animal says them in km/h.
- How much of a wolf is a share, halved at every birth. Half and more is kept and drawn as a wolf (`wolf.js`): it takes to people sooner the less of a wolf it is, towns mind it
  later, and under six tenths it leaves hens alone. Less than half is a dog in the yard.
- Three ways to a father: one's own, one that is kept in the village for a few coins, or the ram or bull that goes round the farms. A dog lent out earns the best of the litter.
- Young ones are born and grow in days, not in the time it really takes (a year here has 96 days): dogs 6 and 18, cows 20 and 40, horses 24 and 48.
- Village cows give milk by what they were born with, and calves and wild foals take after both parents. On the mean nothing has changed for them.
- Breeds are families, not kinds (Reuben, 2 January: "multiple dog breeds ... crossbreed them and kind of morph between the animals"). A greyhound is a dog whose strands say
  nearly the same thing twice; legs, muzzle, ears, tail and chest are on the strands like everything else, so a cross stands between its parents, its own young are all sorts, and
  whoever breeds back to the look of a greyhound has one. The page says what an animal looks like, not who its fathers were. All are one skin with its bones drawn out (`base/shape.js`).
- What a breed is good for follows from what it was born with, never from its name (`js/hound.js`): whatever does more than 52 km/h runs after hares and has about half of them on open
  grass, whatever weighs more than 40 kg gives wolves second thoughts, up to three packs in four at 68 kg, and eats out of the bag as well. A nose smells game up to half as far again and
  stays on what was hit, but whoever has one mostly listens badly, goes further off and gives tongue. What reads sheep fetches anything that has strayed, without a rope, and never what
  somebody has put where it stands. What is no higher than 40 cm goes for rats and down after rabbits. So a cross can do a little of both, and nothing has to be written for it.
- Greyhound and mastiff came first, for Reuben to look at ("Looks good"). Now scent hound, sheepdog and terrier as well. How hairy a dog is is one more figure: the hair is on the one
  skin already, and folded away on whoever has none (`only` in `base/rig.js`). Hunters have such a pup one time in two; where a village keeps sheep its dog is mostly a sheepdog.
- Horses the same way: courser (fast, startles at everything, soon out of breath), warhorse (broad, pushes, eats for one and a third), palfrey (ambles: quicker than a trot, hardly shakes
  whoever sits on it, and does not bolt), cart horse (half as strong again, slow) and hill pony (small, eats three quarters). Who rides what follows from what they are
  (`#suits` in `base/horses.js`), soldiers on the march have warhorses, and every second wild herd are ponies. Most horses are still just horses.
- People had their height, looks and temper from their parents already. What somebody has a hand for now follows a parent in nearly half of them.
- Sizes: crabs, web spiders, scorpions, newts, shrews, partridges, pheasants, hedgehogs, crayfish, bees and butterflies were too big, some of them twice, and are as in life now.

## The house that keeps fighters (Reuben, 2 January 2027)

Reuben asked for a second style of fighting pit that can form by itself: a house where many train together, a trainer with a whip who is not free either, a balcony for
whoever owns them, a villa, and the same yard as the arena on other days.

- **The pit stays what it is.** Who boxes there goes home at night. Who fights here is kept. The one grows out of the other: a great house with coin sees the crowd in the pit
  and thinks of a better one, buys those who owe, and starts with six to fourteen of them. It can fail, for want of coin or of fighters, and begin again years later.
- **One yard for practice and for the crowd.** The places for the city lie on top of the rooms behind bars, round the same sand, so nobody builds twice. From below it is a
  prison, from above it is an arena.
- **Practice is real fighting, held back.** Two and two, two against two, and all of them in two lines with shields. The same rules of contact as everywhere (`mild`).
- **Whoever has the whip is one of them**, mostly who has lasted longest, and owes like the others. They say who fights whom, stop who goes too far, and may stand in the gate
  or open it when the others rise.
- **Three ways out:** what is owed is paid off by winning, somebody buys them free, or they break out. Those who get away go to the wood, as a band (`bands.breaksOut`).
- **Only grown people are kept there**, asked in the rule itself each time, and tested over several worlds. Nothing beyond fighting, hunger, the bars and the whip is shown or told.
- **Whoever plays** may look on from the stairs for nothing, pay two coin to go in, practise, buy somebody free, leave the small door unbarred, or ask to be on the bill. If they
  are called and do not come, they get nothing and are laughed at.
- The feel of it is Rome's. The words, the people and the look are Hinterland's own.

## What is on the screen

Reuben, 1 January 2027: the screen and the menus have been neglected.

- What is said on the screen is the main voice of the world, so it must not be lost: lines stand one under the other, stay as long as they take to read, go on after a pause,
  and the last thirty are kept in `st.heard`. What only answers a button (3 seconds or less) takes the place of the last answer and is not kept.
- Everything about oneself is in one book with five bookmarks (You, Things, People, Heard, Map). A new page about oneself gets a place in it and not a line in the pause menu.
- How one feels is words, never a bar: `g.feels`.
- How it is played is told one thing at a time when it is of use, once on a device (`teach.js`), and can be looked up line by line (`ways.js`). No paragraphs over the picture.
- Talking (`base/parley.js`; Reuben chose this part on 1 January 2027): what they say stands first, then what can be done at once, and every other part is only named and opens when
  it is chosen, so the page stays short. What must not be missed gets no `head`, or `open: true`. What they have heard is known to the traveller only once it has been asked about.
- Whatever changes hands does so on one kind of page (`base/exchange.js`): theirs on the left, yours on the right, prices in a column, and the coin always in sight. What costs
  something is opened before it is bought. What cannot be had is there all the same, pale, and says why. The shops, the merchant's cart and the chest at home use it; a new shop
  or chest should too.

## What happened, what points to it, what is believed, what is known (1 January 2027)

Reuben, 1 January 2027, after reading stories the world had made by itself: "Don't make Hinterland better at inventing stories. Make it better at remembering, misunderstanding,
discovering and responding to the stories that have already happened." And: the truth must not always come out. Sometimes it never does.

- **Somebody who dies is the one who went out.** A farm lost somebody, and the sentence took the first name of its list: so Alden died seven times and was seen in between. Whoever is met,
  written down and missed is one person from the first word to the last, by id.
- **Who was what stands in one table** (`base/roles.js`). `by`, `to` and `name` mean something else from one kind of deed to the next, and every reader used to guess.
- **A deed is never changed.** Not by a second blow on the same day either: that it became a beating is a deed of its own that names the first. What is found out later is a later deed.
- **Four things are kept apart** (`base/evidence.js`): the deeds, which nobody in the land can read; what somebody has seen or can count; what they believe, which may be wrong, and gets less sure
  with every mouth; and what they know. Nobody can pass on what has not reached them. Where only whoever did it knows, it nearly always stays as it is.
- **No detectives.** Somebody of the same house notices, or a neighbour stood near. They let it be, tell one other, say it to somebody's face, or stand up where it is believed and are not heard.
  One who was there is mostly not enough against a whole place, and less when somebody is dead of it. Most give up.
- **Whoever plays is one of them.** Somebody who knows asks them what to do, or tells them, and they may be disbelieved like anybody.

## Things that stay the same thing (1 January 2027)

- Most things are a number in a store, and stay one. A few have a past of their own: presents that lay on a step, something that was found, a sword with a name, and in the villages whatever is small
  and somebody's. Those keep every hand they went through, with the deed by which they went on.
- **To know it again is not to understand it.** Whoever sees it knows whose it was. How it came there they have to ask, and they hear what the other knows, which is often only "I paid for it".
- **What was left by somebody is not for sale,** until there is no bread. One thing for each of the dead is enough, and only where somebody was fond of them.
- A keepsake does not wear out. It may be lost, stolen or sold, and then that is a deed.

## A shop that outlives its people: what Reuben asked of it (1 January 2027)

- **Nothing comes or goes with the shop.** What a city has in store is the city's. What the one who has it owes stays with their house, and a buyer pays the family.
- **Too early is possible.** With nobody else left, somebody who was still learning takes it, gets less done and learns it by doing it. While the master lives they wait.
- **It shuts** for want of custom, for want of anybody, and where there is no wood or iron to work with.
- **Something else may begin there,** after weeks or after years, by somebody who knows it and finds too little of it in the city.
- **The name sticks.** Whoever had it for eight years is whose place it is in everybody's mouth, until somebody has had it for longer.

## Mice, and the cat somebody begs for (Reuben, 2 January 2027)

"If somebody has a rat problem or a mouse problem and then they get a cat, it should solve the issue."

- **The cat is what ends it, always.** With a cat in the house they become fewer every day until there are none, however the cat came there: given, bought, a stray, or brought along by
  somebody who moved in. Traps only keep them from becoming more. There is no roll of dice for whether it works.
- **They eat what is there.** What the mice take is out of the house's own grain and bread, so a full loft draws them and an empty one does not.
- **Who begs is somebody of the house,** a child or whoever one is married to, because of the mice or for no reason but wanting one. Yes, no, or traps; silence is a no.
  They ask again, and after enough of it a bold child simply comes home with one.
- **Nobody has a cat for show.** A cat a house gets is the same cat that lies in the yard, and a cat that is lost leaves the house open to mice again.
- In Birchholt and Ashcote it is lived day by day (`lives/pests.js`); everywhere else it is a small thing that comes to one person (`mice` and `begs` in `base/happens.js`), with the same end.

## The life history of every place (2 January 2027)

Reuben: "settlement continuity should be the next investigation, not yet the next implementation project", and first "a single account of how people, households and livelihoods move through the world", in which the
events are linked.

- **It records and decides nothing.** `base/annals.js` is asked nothing by the game and draws no chance. A world goes the same way to the last coin with it and without it (`SAME=1 node hinterland/tools/annals.mjs run …`).
- **It looks, nobody has to tell it.** Each morning it compares every household with the morning before. So who came, was born, died and went always adds up to who is there, and a new way of leaving cannot be forgotten.
  Only what nobody can see in the morning is told as it happens: who was called what, who is on the road and why, who died of what.
- **A household has one number for life** and keeps it on the road and in the next place, if they all went together. Whoever goes alone and begins a house somewhere else begins a new household, which knows which one it came from.
- **Every line says what it came of**: the lines before it, or in a word what the place's own book gives as the reason. What only happened before it is kept apart (`after`): it is not said to be the reason.
- **Of the crowds of the two cities** only households and shops have lines; births, deaths and who moves next door are counted by the year.
- **What an army was marching for when it burnt a farm** is the deed's `march`, not its `why`. Rules follow `why`: with it there, one world of three went another way from its nineteenth year.
- **An id is not enough to follow somebody through the book**: people are renamed when they come to live elsewhere. First name and day of birth are, or the lines themselves, each of which names the one before.
- **Why an empty farm stays empty** is asked of the rule itself every day (`untaken` in `base/trade.js`), and said once a year and when somebody comes.

## Work one can live by (2 January 2027)

Reuben: the jobs must not be half baked; no minigame for each trade but one foundation, and the player is not special.

- **One foundation.** Workplace, tools, material, production, customers, income, learning and who follows are the same rules for a farmer, a hunter, a guard, an innkeeper, a baker and a weaver. A trade says
  only what is different about it. One learns by doing it; there are no points.
- **The player is somebody who is there anyway.** Not a shop beside the shops: one of them, with its household, its apprentice, its competitors and its debts. Whoever leaves is followed by the rule for everybody.
- **Nobody works for the player unseen.** At an inn nobody brews, in a shop nobody makes anything, on a strip nobody weeds unless they do, or somebody who lives there and learns it.
- **A watch brings what is on the road.** Carts, people looking for a place, somebody with a price on their head: all of them are really there and go on from the gate to where they were going, or not.
- **Coin is always somebody's.** An inn at a busy fork took in forty coin a day where a guard has half a coin; the walls of the played one belong to somebody, and three of four coin go there until they are bought.
- **An empty till must not be the end of a shop.** Bakers and weavers who began in a poor week never bought anything again. So the granary lets them owe six coin, as it would.
- **Wool is shorn in spring** in the towns and comes with the carts. Before, each city made a cloth a day out of nothing.
- **A smith's customers are those whose tools are blunt.** Every carpenter, mason, butcher and so on of the city needs a new edge every 48 days and goes to a smith for it; where no smith has one they go on with the blunt one and get less done. Farms that need a plough buy it from a smith of their city who has one standing there. In a war the city wants spears. The iron is the same iron the city used before, not more on top.
- **Nobody loses a farm without a word.** Armies burn farms, also the one somebody plays on: in 3 of 40 worlds within a year, and always in a war. They say it once before they do it (`N.warned`, `base/trade.js`), it is told the moment it happens, and a farmer no longer begins where there is a war. `node hinterland/tools/farmlost.mjs 1 10` counts it.
- **A carpenter is sent for when something has happened.** A wedding in the city's thousand needs a chest, a birth a cradle and a death a coffin (`needs` in `js/shops.js`). They go the day after, so that whoever plays can be asked first, and after some days they do without. What farms save for now comes from somebody too: the plough from a smith, cart and loom from a carpenter, clothes from a weaver.
- **The crafts live off one another.** All thirteen have books now. A butcher's skins go to the cobblers, a spinner's yarn to the weavers, a mason puts ovens right, a cooper's barrels stand with everybody who keeps something wet, and cooks break bowls. Whoever can't get it goes on without and gets less done. Guards and carriers wear out shoes, and the wall buys arrows out of the ruler's chest.
- **What is bad by tomorrow is made by what went yesterday.** Bakers used to fill the shelf every night and throw half of it away. With butchers and cooks doing the same one city began to starve, so they all make a quarter more than was sold, and what has been ordered.
- **Merchants stop buying when the stores are full.** Before, they paid for goods that vanished.
- **One empty shop, one question.** It offers every craft, first those the city has too few of, and not a label for each.

## Ordinary days (Reuben, 2 January 2027)

Reuben: "every activity should have a reason", "don't make every day interesting", and one should be able to "follow one person for an entire day and never feel that they're waiting for the next event to happen".
What is done, what it waits for and what is left: the checklist in the document "Ordinary days in Hinterland".

- **One list for everybody** (`DOES` in `base/ordinary.js`): each thing somebody can be at, with the movement, what one sees them do, why, and what they say of it. No occupation has a timetable of its own. Streets, villages,
  farms and the clerk each decide when; the list says what it is. A new activity is a line there and one place that wants it.
- **What presses most is done** (`best`), among what there is still time for before the next thing that has an hour. How much it presses comes from what is there: dirt on the floor, washing, a cold oven, an ill child,
  an empty shelf, a friend not seen for a week. It is taken down only when it has really been done, so whoever is called away finds it there tomorrow, and somebody else does it when they are ill.
- **Each has a leaning** for some of it and against some, for life. So two neighbours with the same trade do not have the same day.
- **Nothing ordinary goes into the book of events.** That somebody swept is no story. What is kept is a few numbers with the household (`due`), and who somebody has lost.
- **A quarrel, a visit, a handshake change little**: a hair of liking, no more. Otherwise a hundred quiet days would outweigh one deed.
- **A whole day with the shutters down** is a day off for whoever keeps a shop, and not for the baker.
- **Nobody near is no reason.** All of it is laid out each morning whether or not anybody looks; only the movements are for who is there. In the years before the game it is left out: nobody will ask about those lunches.
- **What one hears first is what they are at and why**, before what they think of the world.
- **Guards are relieved.** Each of the hundred and four of a city has a quarter of the day off, another one every day, never more than every fourth at a gate. The unmarried eat and throw dice before the watch house, the others go home. Nobody
  goes while the city is in uproar. A guard of a street sleeps after a night with the lantern and stands at the gate afterwards; of more than two, whoever has slept longest goes out. Whoever is played has the hours of `js/life/`.
- **Nobody is inside anybody else** (Reuben, 2 January 2027: "people walking through other people or carts walking through people"). Walkers were already drawn round each other; those who stand were not, and 8 of 100 stood or sat in
  somebody. Now whoever comes last stands a step beside (`base/weave.js`), only as it is drawn: where somebody is for the simulation does not change. `tools/weave.mjs living` counts it on the real street.
- Nor midway through a table, a stall or a board (Reuben, 2 January 2027), nor inside a donkey or its cart: `stage.low` in `js/game/country.js` says where such things are, and `weave.js`
  takes whoever stands in one out of it and whoever walks round it. Only what is between a step and somebody's chest in height; walls were minded before. Whoever stands where a donkey
  comes through steps to the nearer side before it is there. Not never, but seldom: `tools/weave.mjs living beasts tables` counts all three. A page without pictures has no spare time,
  so such a tool has to move the streets on by hand (`keep()`): the first counts were of a street that stood still.
- **The other towns reckon their day when somebody comes near** (`js/towndays.js`), and keep nothing. There nobody has a purse or a household's book, so reasons come from what is known: who is kin to whom, who is ill,
  who has died or come lately, the store, the season. What would need a memory (when was it swept last?) is a round of days from the person's number. So a quarrel is there about bread and never about coin.
- **A chore lasts as long as the walk to it and then some.** A day in a village is cut into pieces of a minute, and whoever has something to do spends up to most of the first one walking: a chore done alone has two.
- **A dinner taken along is a thing** (`lunch`, `robs` in `js/street/ordinary.js`). Whoever stands at the gate carries it there, it stands beside them until noon, and one day in seventeen it is still on the table: whoever of the
  house is free brings it, or they go without. Whoever takes it while nobody looks leaves somebody hungry who says so. It is no case for the judge.
- **Washing goes to the well** where there is one within 45 metres and the day has three pieces left for it, and lies on the grass until evening.
- **What somebody leans to comes from the name of the activity** (`nth`), not from its place in the list: otherwise everybody became somebody else whenever something was added.
- **The crowd has reasons only when asked** (`js/crowdreasons.js`): out of what their household has, who is at home and whom they stand with. Nobody of the thousand has a plan for it, and nothing is kept.
- **The record house, the scribe, the hall and the post have a day like the clerk's** (`js/clerks.js`), made of what has come in: letters in the box and off the cart, judgements, the dead of the street,
  rain on the papers, what will be asked in the hall. The one with the spear at the court stands guard and stays there.
- **Men under arms in camp, and a trade in a village that waits for custom, say why** (`bivouac.js` `because`, `village.js` `#abouts`). The wild bands have a working day of their own (`base/campday.js`).
- **Those who already had a day of their own got words, not a second day**: water carriers, errands, trays, beggars, gangs and the pigeon keeper (`cityday.js`), and those who live alone (`offland.js`,
  reasons in `js/lonereasons.js`). People on the road say what they want already (`wayfarers.js`), so nothing was added there.
- **An activity has one name.** In `DOES` a second one of the same name silently takes the place of the first; `lonereasons.test.mjs` counts them.
- **The harbour's day stays the tide's.** It had what an ordinary day needs (when, what for, what comes of it: `harbour/fleet.js`, `base/ports.js`); `harbour/reasons.js` only lets them say it. The
  two of one boat now do the same work at the same time, so that one who talks has somebody who answers, and they no longer stand on the same stone.

## Sworn brothers (2 January 2027)

Reuben: "someone like the Knights Templars, a religious-based warrior caste that could be used for one of our religions that is generated inside the game", who protect the road, move money for a percentage, "do the same with
all trade goods", "work as a brotherhood and fight as a team", and whose places are "a single fortification, maybe some minor farms", with peasants who are "more like serfs".

- **It comes from the road and from a faith that is there.** Somebody of that faith has lost people on a road that is not safe, and takes a vow. About half of all worlds have one within four years; some have had one for
  a generation when the game begins. They have no colour of their own: the sign is that of the faith.
- **A letter, not a cart.** What is left at one house can be had at another, less what they keep, which is more where the road is worse. A letter cannot be robbed. A house that has too little pays in part.
- **Goods are set off before they are moved.** What one place has too much of is bought there, what another lacks is sold there, and only what is missing in the end goes on a wagon, from the nearest house that has it.
  Nothing is made from nothing: every sack is in a store, a chest or on a cart.
- **They fight as one.** Shoulder to shoulder, shields up, two on one, somebody over whoever has fallen, and nobody runs off after anybody. Contact decides, as everywhere.
- **Their own place is nobody's.** One seat to an order: a fort by itself on green land near a road, no town, under neither crown. A city can shut their house and take its chest; it cannot take the seat.
- **Those who work there gave themselves up** because they were hungry, burnt out or had nothing; whoever is born there belongs there. A larger part of what they grow is the order's. How much follows from who is at the
  head of it. They may not leave. Some run, some are fetched back before everybody, and after a year and a day nobody can.
- **Both are true.** The same order keeps people alive on the road and holds people who may not go. The game takes no side: villagers see both, each by what they were there for.
- **It can end.** Where it is too much for too many and most brothers are out, they rise, and either win or do not. A crown that owes an order too much may seize its houses instead of paying.
- **The traveller** may leave things with them, trade, pay so that one of the bound goes home, or show one the way out while no brother is near enough to see it. Killing one of them, or one of theirs, closes their doors for a year.

## Trebuchets, rams, oil and ladders (2 January 2027)

Reuben: "The effect of the giant boulder hitting them all side on, and that sideways hit would be devastating", and for castles rams, hot oil, ladders, people falling off and "setting people on fire when they come
up the ladders".

- **Nobody is told to fall.** The stone is a body of some ninety kilos with a speed. Whoever is in its way takes some of it, flies off with that, and knocks over whoever they fly into. How many it is depends on how the ranks
  stand when it comes.
- **A rank that has been torn open stands for two or three seconds** before anybody closes it. Without that the hole was gone before one had seen it. Then they run at the spears, for they will not wait for another.
- **A ladder can be pushed off only while there is little weight on it**, so it pays to climb quickly and close together, and that is when oil and fire do most harm.
- **Oil is kept until enough people stand under it.** A torch goes after it.
- **Storming is dear.** The numbers were set so that both ends happen: with 110 in iron before a gate and 60 behind it, it is seldom clear before the last minute who has won, and it costs the Order between twenty
  and eighty people.
- **An army waits four seconds for one of its own who has a tree before them, and then goes on.** It used to wait for ever.
- **The film goes where something happens.** A shot can say when there is something to see (`when`); the storming ends on top of the wall because the last of it is mostly fought there, once the gate is down and the
  Order comes up through the towers.
- **The gate is a real one**, of whichever city has the wall for it. The arena moves everybody indoors and the huts away; it changes nothing that is kept.

## Armies before a city (2 January 2027)

In twenty wars armies took one town after another and not one of them ever went for a city. Now they do, with all that Reuben asked for.

- **An army lies down before the gate first**, and builds what it has the people and the days for: ladders, a ram, something that throws, a trebuchet. Carts do not get in. Inside they eat what there is.
  It ends as it comes: they storm it, somebody opens because there is nothing left to eat, those inside come out at them, or they have had enough and go home.
- **How many it takes was counted, not thought up.** `tools/storms.mjs` lets real people storm a gate again and again: with ladders alone it is even at about 2.5 for each of those on the wall, with a ram at 1.8, with the gate
  broken beforehand at 1.6. `wall()` in `base/sieges.js` says the same numbers, for armies and for those from the wood, so it makes no difference whether anybody watches. `tests/besieged.test.mjs` holds the two together.
- **Where somebody is near, the bodies decide** (`js/besieged.js`), at the real gate and the real wall, and the trade is told who won and who was hurt.
- **The wood before the gate is gone for five years** after a siege. That is what the engines were made of.
- **Ladders go up where no wooden gallery hangs over the wall.** That is what such galleries were for.
- Not done: whoever is playing cannot give orders in a siege, or carry a ladder; they can only walk into it and fight.

## One fight instead of a battle (2 January 2027)

Reuben: "if two armies meet, they could possibly agree to a one-on-one fight between two people", "massively superior armies are much less likely to take that deal. Sometimes it would", and for how it looks the
spear in the shield, the shield dropped, the second spear that goes by the head, the leap, the sword drawn in the air.

- **Both have to want it.** Each side weighs how the battle would end against how the two would end, as it sees them, and what a battle would cost its own people. Just and tired rulers lean to it, hatred and numbers
  against it. Over twelve worlds armies that were alike agreed about one time in three, armies twice as strong one in five, and among forty meetings of anything stronger than that it happened three times.
- **A whole war hangs on it only when both are tired.** At first it did every time, and most wars were over in a week. Now one army goes home and the war goes on, until they have had enough.
- **A town that loses it opens its gates**: nothing burns, less is taken. A city pays, and the war is over.
- **Whoever could have won the battle may go back on it**, if they are strong and their ruler is not just. Every side thinks less of them for it.
- **The leap is not a film.** It comes of a spear that flies, a shield that is really in its way and a blade that really gets there. Somebody less good is hit by the second spear, or does not get to leap, and then it is
  a fight with swords.
- **Where somebody can see it, the bodies decide**, and the trade is told who stood at the end. Where nobody does, a curve fitted to such fights does.
- Not done: whoever is playing cannot step forward themselves yet.

## Somebody who comes along (Reuben, 2 January 2027)

Reuben, 06:56: "you can take them to the city, get them somewhere to sleep, a job"; or "sell them to the brothel", "just abandon them there and end up on the street", or "sell someone to the Holy Orders", who "might be looking for a
particularly type person"; 07:01: "combine these two concepts into a single system".

- **It is one door for all of them** (`base/belongs.js`). Breadfolk or bound, of an order, a great house or a village's lord: one pays for them or shows them the way out, and they walk with you under their own name.
- **They stay one person.** Whoever gets a bed and work is a neighbour there afterwards; whoever is left sits where the homeless sit and begs the next day; whoever is sold is on somebody's list. They remember who did it, and so do those who saw it.
- **An order wants somebody in particular**, for what it lacks: strong arms, a trade it has nobody for. It pays more for them, and little or nothing for anybody else. It pays nothing above the usual for its own who ran.
- **Whoever ran can be recognised.** A brother who comes near takes them back.
- **They may say no.** Somebody who was sold by you once does not come with you again.
- **The red lantern holds nobody** ("The house with the red lantern" says so, and that stands). The keeper pays, at most once a year, and whoever was brought walks out the same evening, with no roof, and does not forget who brought them.
- **Nobody under 20 is ever sold or left.** They can only be helped or sent home, and nobody leaves children behind who have nobody else. The rules ask this themselves; the page does not even offer it.

## People who belong to a house (Reuben, 2 January 2027)

Reuben: "a very strict class system there where lots of the jobs are kind of paid in food, essentially, food and housing", a ruling and a middle class of "small percent, 10, 20% of the population, everybody else,
plebs, who kind of live this servitude lifestyle, especially in the cities, but also maybe even in the rural areas, because the really high class people would probably own all that land".

- **No city is made like that; it becomes like that.** Everywhere a few families have given their hands to a great house for bread and a roof, and mostly work it off. Where the ruler and the great houses are greedy and not
  just, more are taken than let go, and the more there are the less anybody thinks of it (`#falls` and `#kept` in `base/bound.js`). From a third on somebody may have it cried that it is for good, and for the children.
  One city in eight has been like that for as long as anybody knows, so that one can come to one. In twenty years about one in five is or becomes so; most never do.
- **Three kinds of people:** the five great houses; about a fifth who are their own masters (who guards, counts, buys and sells for them); and four fifths who belong to somebody.
- **They are breadfolk or the bound,** never slaves. Each place has one of the two words (`base/bonds.js`).
- **They are a people of a kind, with something they believe** (Reuben, 2 January 2027, 07:01: "It makes them more like a type of person with a belief system and something that they're going along with, like a cultural thing"). For breadfolk bread is a promise:
  whoever has eaten at a door belongs behind it, and at noon nobody eats before the first piece lies on the step. The bound say that everybody is tied to somebody and only they know to whom; they wear a rope, and stand together in the evening when somebody ties the knot
  for another year. How many hold with it is `faith`: it grows slowly where they are kept well and have been for long, and is gone fast where they go hungry. Those who hold with it hardly run or rise, and when they are let go some of them stay. The others do the same and think their part.
- **One system for everybody who belongs to somebody** (Reuben, 2 January 2027, 07:01): cities, villages and the forts of the sworn brothers share the words, the clothes and the beliefs of `base/bonds.js`. Who belongs where stays in the list of whoever keeps them.
- **The mark is cloth, not iron:** undyed wool, and the forearms in the colour of their house. One sees from across the market whose somebody is, and how many of them there are.
- **They earn no coin.** What their work brings pays their bread, and the little that is over is the house's. So the great houses grow rich on it, slowly, and nothing is made out of nothing.
- **The land goes the same way.** A great house buys a farm under the family that works it, who stay and pay. Land that falls to the other side in a war is lost to them.
- **It can end four ways:** they work it off or are bought free, they run, whoever rules lets them all go, or they stand up at once and the guard will not strike, because by then half of the guard has family among them. Mostly the guard does strike.
- **Whoever plays the ruler decides for themselves,** and is asked. Children are never shown being hurt by it, and sexual violence is not in it.
- **The villages too, where a great house owns their land** (`lives/lords.js`). Birchholt and Ashcote are bought like a farm is, or have always belonged to somebody where the city has always been so. Every eighth day each house
  pays. Whoever fetches it is a neighbour, the steward, who pays nothing and keeps a tenth; nobody there ever sees the lord. So it is a person with friends and a temper: one lets somebody off, another does not, and the others hold it against them or do not.
- **A greedy house asks for a little more every season.** That, and nothing else, is what makes a village bound: at first everybody can pay, after two or three years more and more cannot, and after the third time the household gives its hands. In quick
  runs over 4 years a village under a greedy house with a law ends with about two houses in three bound; under one that is merely there, with a few or none.
- **They get bread when there is none left, and it is written down.** Without a law it goes on what they owe, so a hard house keeps them longer. What is left to them each time is enough to buy bread from each other, or the whole village stops trading.
- The steward's round and the bread at noon are only where people stand; nothing depends on anybody seeing it. Whoever runs turns up on the roads under their own name.
- Not there yet: the two full streets know nothing of it.

## Walls are in everybody's way (2 January 2027)

Reuben: "people can walk through walls, especially in a fight, and also when you're punching them, you can punch them into a wall and just phase right through it".

- **One place decides it** (`base/stops.js`), after everybody has been moved, whatever moved them. Until then only trunks and rocks were asked for in a fight.
- **A wall ends a shove.** Whoever is knocked against one is dazed a moment longer. It does them no further harm.
- **They go round it**, along the wall and always the same way, not by a planned route: a fight is short, and somebody angry does not think. In a yard with one way out they may take a while.
- **Whoever begins in the middle of something** (behind a stall, in a house nobody can look into) is left alone until they are out of it. Otherwise they would jump.
- **On top of a city wall people stand a shoulder's width behind the stones.** Storms with ladders alone became a little harder by it, and are still within what `wall()` in `base/sieges.js` reckons with.

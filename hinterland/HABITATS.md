# Where things live

What makes each kind of place, what grows there, and who belongs in it. `js/habitats.js` finds the places in the ground; the animals ask it with
`g.habitats.near(kind, x, z, r)`. The notes come from the pages at the foot; what is marked * is Claude's own knowledge or choice, not from them.

| Place | What makes it, in life and here | What grows or lies there | Who belongs | Ask for |
| --- | --- | --- | --- | --- |
| **Marsh** | Water comes down to a shallow basin and cannot drain. Here: level ground near a brook, never with one running through; at most one to a square of forest (`fenOf` in `weald/js/shire.js`) | Open pools, wet hollows, tussocks. Reeds in standing water, lilies where it is deeper*, trees that drowned* | Dragonflies and flies in great numbers, frogs*, warblers, water voles, harvest mice; herons* | `marsh`, `reeds`, `pad`, `bank` |
| **Warm marsh** | The same, near the desert (`warm`) | The same | Crocodiles: in the water at night, out to bask from mid-morning, back in the afternoon; on dull days they stay in longer. A male keeps some 60 m of shore, so one or two to a marsh | `marsh`, `bank`, `bask` with `water` |
| **Still lake** | A brook held up in a hollow | Lilies in drifts where it is 0.3 to 2 m deep* | Small fish in shoals, large ones alone, ducks*, dragonflies | `pad`, `bank` |
| **Brook** | Falling water leaves boulders, cobbles, gravel; it runs in riffles and pools | Rounded stones, bare where the water rolls them; moss only on the shaded side of the large ones; reeds at the lip | Trout, kingfishers, herons, mink; dippers and otters on the rocks* | `stream` |
| **Pool and fall** | A brook goes down by steps (`steps` in `weald/js/shire.js`): slow deep water, then a short drop. On the flat the step is long, and is a riffle | Nothing in the pool; boulders at the lip | Trout lie in the pool and face the current*, dippers under the fall* | `pool`, `fall` |
| **Eaten bank** | The outer side of a bend, where the pool is deepest, stands steep (`cut`) | The stool of an alder on its own washed roots | Otters under the roots*, kingfishers in the bare earth* | `roots` |
| **Log over the water** | A tree that came down across a brook narrow enough | | Everything that would rather not get wet; can be walked on | `log` |
| **Worked wood** | A third of it cut to the ground every few years (`copsesOf`, one near each village that people live in), inside a bank and ditch that keep cattle out | Stools with many poles, all of one age in each part; a few tall oaks; where it was cut last, windflowers, primroses and bluebells | Butterflies and nightingales*, dormice in the middle-aged part* | `copse` |
| **Pollards** | Trees cut again and again 2 to 3 m up, out of the reach of cattle: along lanes, round fields, on wood banks (`pollard` in `weald/js/grows.js`) | Thick short trunk, a head of poles | Owls and bats in the old ones* | the trees, kind `pollard` |
| **Stone in the sun** | Open sky, ground leaning to the midday sun, long grass and gaps to slip into | Bare stone with lichen, moss only round its foot | Lizards, the colour of sand in the desert*; adders* | `bask`, by `sun` |
| **Mountain meadow** | Deep earth on an open slope above the last trees, with a view all round | Short grass and flowers | Marmots, a family to a group of burrows; wild goats | `colony` |
| **Wood's edge** | Dry earth that is easy to dig, food on one side and cover on the other; never damp ground, never deep in fir | Grass, bushes | Rabbits: from a pair up to about 30 in a warren; a fox in every second one* | `burrow`, by `warren` |
| **Old wood** | A great tree dies standing and goes hollow | Dead trunk, stumps of boughs | Bats, owls*, squirrels*, dormice, beetles | `hollow` |
| **Clearing** | Where something came down and let the light in | Grass, flowers, cover all round | Deer; fawns lie hidden in the tall growth* | `glade`, `fallow` |
| **Oasis** | Water under the sand comes near the surface in a hollow. Here: in about half the squares of lived-in desert, off the road, clear of farms, ruins and gangs* (`oasisOf` in `js/oasis.js`) | Date palms, old ones with young round the foot*, as far out as their roots reach water*; reeds and grass, then sand again. One stretch of shore is bare* | Gazelles in family herds; sandgrouse at sunrise; birds that rest on their way; frogs, small fish* | `marsh`'s kinds, and `oasesNear` |

Over still water `js/overwater.js` puts midges when the sun is low, dragonflies when it is high and dry, rings where a fish has come up, and mist in the
hour round sunrise.

## Moss

Moss grows where stone stays wet, whichever way that faces: on flat tops, in the lowest half metre, under dripping boughs. Only on a steep face well above the
ground does the side matter, and then it is the one that is in shade in the middle of the day. In this world the midday sun stands over +z (`place()` in
`base/sky.js`), so that side is -z, which is north on the map. Rocks (`base/glsl-folk.js`) and trunks (`base/glsl-green.js`) both go by it, and it can be used to find the way.

## The gazelles

They get most of their water from what they eat and could do without, but drink readily where they find it. That a herd comes down early and late every day, in
single file and with one standing guard, is Claude's choice, so that there is something to wait for. When somebody comes too near they leap high with stiff legs, to show that they
have seen them, and then run.

Round each oasis stand umbrella acacias (`js/steppe.js`). In the morning and evening the herd eats from them, some up on their hind legs, since what hangs lowest has been
eaten; at noon it lies in their shade. Young acacias come up where it rests: grazing animals eat the pods and carry the seeds about. At many oases lies an old
trap, a "desert kite": two low walls that come together over a hundred metres, and a ring of stones with bones in it. Gazelles would sooner run along a low wall than leap it, so a herd that is walked towards the mouth runs down between them;
it stays in the ring as long as somebody stands before the gap. They are hunted like deer, for 3 of meat, and a herd needs 24 days* to make up for each one lost (`st.herds`).

## Foxes and wild boar

`js/rovers.js` says where they live, `base/rovers.js` how. A fox takes over rabbits' holes and makes them larger, so its earth is in a warren. It comes out in the last light,
stands still to hear a mouse under the grass, and comes down on it from above; it eats from what lies dead, and lies in wait for rabbits. It stalks a hen low and then rushes it. It takes
one a day* at most, only one that is out of doors, and none where a dog has seen it. Cubs play before the earth in late spring. That it lives in the earth all year is Claude's
choice: most of the time a real one lies up in the bushes.

About half the villages* have boar that live off their fields, and there are others deep in the wood. Sows and their young keep together, old boars are alone. They lie close together in thick wood by day and
go out in the dark: two nights in three* to a field, otherwise to the floor of the wood, and what they turned over can be seen there the next day. (It does the harvest no harm yet.) The young are striped until the middle
of summer. They keep out of people's way. That a sow with young stands and warns before she comes, and that one charge never kills anybody in good health, are Claude's choices*. A boar has 9 of meat, a fox 1; a sounder that has
been killed stays away for a year*, a fox's earth is empty for half a year* (`st.book.wild.rovers`).

## Herons and vultures

A heron stands motionless in the shallows or wades slowly, and stabs at fish and frogs; in flight its neck is bent and its legs trail. On the lake it goes to where the shoals are near the
bank*, so whoever fishes can go by it. It is up and away when somebody is within some 25 m*. At night it sits in a tree.

Vultures leave their rocks when the air rises from the warm ground, spread out and search; when one goes down, the others come too. Here a dozen* hang over the dry lands from an hour after sunrise until
well before sunset*, gather over a dead animal, come down one by one and leave only bones after some minutes*. An old gazelle dies about one night in five* at each oasis, without the herd growing smaller.
There are no crows where there are vultures*.

## Crows at a camp, and starlings

A camp or a yard that nobody has been near for five minutes draws one party of crows*. They sit in the nearest treetops and look; one comes down, then the others; each goes off to a
branch with its piece, and often another is after it. Whoever comes back sends them up. On something dead they carry off a piece of meat in a quarter of an hour*.
Starlings gather before dark from autumn to spring over a place where they will sleep, on three evenings in five*, close up when a hawk comes through, and pour down together.
Each bird minds the seven nearest to it and no others.

## Fish

Minnows and roach keep close and bolt all at once; bream are slow and stay deep; perch hang in small loose groups under cover; trout keep a place of their own against the stream; a
pike stands still and then does not. From the middle of autumn salmon go up the brooks and the river, more of them after rain, each by itself but all in the same days. They rest
in the pool under a fall and leap where the water comes up again; many fall back.

## Bees and butterflies

A nest sends some forty bees out and in at noon in summer*, so that is what one sees first. Half of all nests part in late spring* (days 12 to 34): the swarm hangs from a bough or a trunk for two days, and
stings nobody. A straw hive fills in half a year. Who takes all of it has no bees by winter, unless they were drummed over into another hive first. Honey
and wax are rare because few places have bees and everybody wants them; wax was worth more than honey, for churches burnt it.
Six kinds of butterfly each have their weeks. Speckled woods, blues and peacocks hold a patch of sun, and two males circle upwards until one leaves, nearly always the stranger; a female is followed and danced round,
by kind; a pair sits tail to tail for a long while, and then she lays one egg to a leaf, low down.

## Wild goats

They are ibex by their habits: cliffs of 30 degrees and more to be safe on, and open meadow near them. Mothers live with their kids in one herd, the males in another; two old males join the mothers' herd for
the first two thirds of winter. They graze early and late and lie on the ledges between; all night too, though real ones feed then as well*. They look out for danger from below, so somebody who comes down from above gets twice as
near*. The first to notice whistles, and all go up the rock by leaps. Males rear up and bring their horns together, mostly in winter. Kids are born late in spring and grown by winter*.

Meat: 6 from an old male, 4 from a mother, 1 from a kid*. One that is killed on steep rock comes down it, some tens of metres. A herd has 2 to 8 and needs half a year* to make up for each one lost, so
somebody who wants to live off them has to go round several herds. There are about fifty herds in the mountains*; wolves and bears leave them alone*.

## Marmots

They live in families on open meadows above the trees, in deep burrows, and sleep through the winter there, all together. They feed in the morning and late in the day, and one stands upright
on watch. When it sees somebody it whistles, and all go under; after a while one looks out before the rest come*. They hear whoever runs from further away than whoever creeps*. Here a family is up to about
seven*, with 2 meat in a grown one*; a killed one is replaced slowly, as with rabbits*.

## Sandgrouse

They eat dry seeds, so they have to drink, and fly tens of kilometres to water, many at once and at a fixed time, mostly soon after sunrise*. They like open shores, where nothing can hide, drink for some seconds and go.
Here a flock of twenty* feeds on the ground, where it is hard to see until it goes up, and flies to an oasis up to 2.6 km away*. Travellers in real deserts have followed them to water*, and so can the player.
They cannot be hunted yet.

## Ducks and swans

Ducks feed at the surface and tip over in water shallow enough to reach the ground, so they keep to the shallow bays of a lake, marsh pools, millponds and the slow pools of a brook. Only the mother has the
ducklings with her, in late spring and summer; in winter there are more ducks, from the north. They fly up when somebody is within some 9 m, sooner if in a hurry*, and swim away before that.

Swans live in pairs and are fierce about their water: one pair to a lake*. With young beside them the cob raises his wings, hisses and comes on. Here he never does more than that*, and they do not fly*.
The young are grey until winter*. Nobody can hunt either yet.

While they are small, up to three cygnets at a time climb on to a parent's back and ride there, in life to sleep and when passing other swans; here for half a minute to a minute and a half*, and all night*.

## Those that travel

Cranes and geese go over the land towards the south in autumn and come back when winter ends, in lines, by day. In life cranes leave from August to October, and are on the way back from February on; here most of them
pass from the middle of October to early November, and in late February and March*, a line or two of each kind a day at most*, and on the same roads every year*. They fly in a V because each finds the air lifted where the wingtip of the one before
has pushed it up, and beats in time with that. Here nobody is told to make a V: each goes by the one before it, and whoever leads falls back to the end after a minute or so*, in life far less often. They fly 45 to 150 m up*, lower than
most in life, so that they can be seen, and call to each other. They do not come down to rest yet.

Swallows come early in April and go in the last days of September. They hunt low over the lake, over meres and marsh pools and round the villages. After midsummer, when the young ones fly, there are more. Their nests in
barns are not built yet.

## Seals on the coast

Grey seals. Fifteen places along the coast have them, always the same ones and no two within 260 m of each other*: sand banks the tide leaves dry, and flat rocks a little above high water. Five to ten lie on a bank and two to four on a rock*;
in life there are often far more. Bulls are dark with pale blotches and heavier, cows pale with a lighter belly. They come up when the tide has left their places and go when it covers them. On land one does not walk: a bend runs forward along its
back, about twice a second, the hind end stays on the ground and is dragged along, and a grey seal goes 0.8 of its own length in a second. They doze, lie on one side, scratch, look round, and lift head and tail when the water touches them.

Harbour seals in Denmark noticed somebody on foot 200 to 425 m away and fled at 165 to 260 m, less readily while they had young. Here that is 62 m and 25 m*, or nobody would ever see one from near by. Elsewhere about half were back half an hour after a boat
had driven them off; here they come back after about a minute of quiet*. In the water they stay under most of the time and come up upright, only the head out; they look at whoever stands on the beach.

Pups are born in autumn, with a white coat, and first swim at about 18 days; the mother suckles for 20 days and then leaves. A day here is nearly four of life, so a pup is white for five days and gone after nine*. It lies above the reach of the
tide and does not flee; its mother goes later than the others and is back sooner. They are only there to be seen: nobody hunts them, and no town lives on them.

## Under the lake

Where the water is some half a metre to four metres deep, weed stands in drifts on the bed*: pondweed with leaves that clasp the stem, few of them low down where it is dark, and long ribbons. It is highest late in
summer and nearly gone in winter*. In life such weed is known to reach the surface in water of 1.7 m; here it stays a hand's breadth under it*, so that boats and swimmers keep the look of the water. Small
fish keep to the shallows and edges by day; some shoals of roach, perch and bream live out among the weed*. From below, all the sky fits into one round window, and past its edge the
water mirrors its own bed: that is how light goes from air into water, not a choice.

## Young ones and their mothers

A calf, kid or young gazelle goes to its mother every few minutes*, about every four hours in life, stands at her flank with its head to her tail and pushes for more. She stands still, turns her head to it, and ends it
by walking on. It drinks for 14 to 38 seconds*; water deer were timed at one to two minutes in their first weeks, and red deer go on into October or November. A deer calf lies hidden in the fern all spring*, and its mother comes to it.

## A nest

Where a wood was cut last, a pair of blackbirds builds on a stump*, one pair to 45 m*. The first eggs come late in April, three or four; she sits on them for about thirteen days, and two weeks later the young are
gone. Real ones raise two or three broods a year, these three*. Both parents bring worms, each about once a minute in the game*, to the chick that is hungriest*. Whoever comes within 5.5 m* is scolded, and nothing is brought until they have gone.

## Animals that meet

- **Fox and ducks.** In the hours when foxes are about, one with ducks on still water within 130 m* of its earth goes for them now and then: at a trot, then flat through the grass, then the last metres to the bank at a run. They have always gone up in time*, and it stands there and looks after them. Ducklings and their mother swim to the far side.
- **Boar and deer.** Before they go to feed, wild boar go to the water a little before sunset*, to the same flat banks where deer drink. Deer do not run from them; they walk off, and come back when the boar have gone. Roe deer were found to keep out of the way of wild boar and to come to feeding places at other hours the more boar there were; that they leave the water to them is Claude's reading*.
- **Crows and wolves.** Crows do not follow the wolves. Of 69 ravens watched for two and a half years only one ever followed a wolf for long; they fly straight to where wolves often kill. So parties of crows here look in at places where wolves had a deer in the last 40 days*, whether anything lies there or not.

## Homes in the trees

- **Tawny owls.** A pair keeps a hollow tree and the wood round it, here 190 m* of it. Two or three eggs late in March, thirty days on them; the young leave the hole before they can fly and climb about on the boughs, and one that falls goes up a trunk again with its claws. They are fed for months after that and call for it without end; in autumn the old ones send them off. By day one of the pair dozes in the hole and the other on a bough*. The hen comes over the head of whoever stands near her young at night, and touches nobody*. In some years nothing comes of a nest*.
- **Red squirrels.** Three quarters of their day in the trees. They sleep in dreys, balls of twigs some 30 cm across, six metres up and more against the trunk; here one tree in seventy* has one. Two or three young, once or twice a year, out of the nest at seven weeks; here two that play round the trunk early in summer or late*. Noisy chases round the trunks from December to March. In autumn they hide nuts one at a time. On the ground one sits up at a walker about 18 m off*, runs for a tree at 10 m* and up it, and scolds from above*. They leap 3.3 m* at most from bough to bough.
- **Crows.** Nine to fourteen* nests close together in the tops of the wood where they sleep. From the end of winter until the young are out they stay there by day too, one on the nest and one beside it. Young crows are not drawn, as nobody can see into a nest from below.
- **Herons.** Two to four* nests in tree tops by the water they fish in, the same ones every year. Eggs in the middle of March, 27 days, and then more than fifty days in the nest. The old one goes to and fro between water and nest, and the young stand up for what it brings.

## In rain, ice and high water

- **Heavy rain.** Deer shelter from it, and come out if it lasts; here under the thickest trunk within 90 m*, tails to the wind*, for up to seven minutes*. Feral goats use shelter more when it rains, so the wild goats go up to their rocks. Foxes stay below ground* and a blackbird covers her chicks*. Ducks don't mind. When it is over, whoever stood in it shakes itself. In light rain all goes on as before*.
- **Ice.** Every snowfall brings frost with it, which freezes the meres, the fens and the beavers' pond down to a height of its own and stays three days longer than the snow*. The shallows freeze first and running water stays open. Swans and ducks keep a patch of water for themselves, here by swimming in it*. Beavers stay under the ice, in and about the lodge, and live on the branches they sank there. Thick ice carries people*; when it breaks up it carries nobody.
- **High water.** After much rain, and in the first two weeks of spring*, the brook brings more than the beavers' dam lets through, and it runs over the top all along it. A dam holds water back only until its lowest places are overtopped.

## Wolves at home

Here and there*, far from houses and roads, wolves have dug out a warren. The pups come out about three weeks old and are there until autumn. One grown wolf stays with them; another comes home from the
hunt, is licked about the mouth, and brings up meat for them. In one study in which people walked up to wolves, these fled in 18 of 21 approaches and never attacked, though not in the months with small pups; here the pups go under and the others stand off some 75 m* away until whoever it was has gone.

## What grows where

One rule for all of it, in `base/niche.js`: rain against what the sun takes back, water in the ground, soil, and warmth. Each kind says what it bears of each, the
strongest mostly wins, and every kind has patches of its own, so woods change from one hillside to the next. There is no list for a land or a place: give the rule other
numbers and other trees come up by themselves. The numbers in it are Claude's reading of the pages below, set by eye*.

| Kind | Where, in life and here | What was wrong before |
| --- | --- | --- |
| **Oak** | Heavy, rich ground | It also stood on the banks of brooks |
| **Beech** | Light, well drained ground* | |
| **Scots pine**, with **heather** | Poor sand, where leafy trees do less well; an open wood. Heather flowers at the end of summer* | Dark firs stood there, in the lowland. In that part of Europe they are trees of the mountains |
| **Birch** | Wherever light has got in*, and on sand | It had the banks of the brooks |
| **Alder** and **willow** | High ground water: brooks, lakes, the rim of a marsh | There was no alder, and willow only in the valley |
| **Holm oak**, in **dry grass** | Between the forest and the sand, far apart*, never bare | Leafy wood simply grew thinner until the sand began |
| **Grey bushes** (wormwood, saltbush) | Dry grassland, further and further apart* | Nothing |
| **Tamarisk** | In the desert, only where water runs together: hollows and the foot of rocks. In the lived-in desert, not in the old one, whose dunes wander | Nothing grew in the sand outside an oasis |
| **Fir, larch, stone pine** | By height, see below | |

How much rain there is, is `where.rain(x, z)` in `js/lands.js`: 1 in the forest and less and less over the last kilometre before the sand. `js/dryland.js` has everything of the dry side.
Trees that were already planted by people, oases, worked woods and pollards are as they were.

## Up the mountains

What grows changes with height, as in the Alps, squeezed into a land whose highest peak is 1,719 m*. `belt(x, z)` in `valley/js/grows.js` says how far up a place is; slopes that face the sun are up to 70 m ahead*.

| Belt | From about | What stands there |
| --- | --- | --- |
| 0 to 1 | the valley floor | leafy wood |
| 1 to 2 | 240 m | dark firs |
| 2 to 3 | 470 m | larch and stone pine, smaller and further apart as one climbs; heath with alpine roses begins |
| 3 to 4 | 690 m | mountain pine lying low, heath, juniper; no trees |
| 4 to 5 | 830 m | short turf with drifts of blue, yellow, white and pink flowers |
| 5 and up | 1,020 m | stone and snow |

- Larches go gold in autumn and stand bare in winter; stone pines and mountain pines stay green. Bilberry goes red.
- Green alder has the gullies, where avalanches slide and break anything stiffer, and the banks of water.
- Cotton grass and kingcups stand on wet ground above 230 m, wherever `out.rock` is just below 0. There is none up there yet: it waits for the springs and streams of `weir/`.
- Mountain land that is counted to the forest follows the same rule from 300 m up. Before that, oaks stood in the snow there.

## The year

`base/foliage.js` says how far on the year is, and everything green is drawn by it. A year is 96 days.

- Leaves turn from the start of autumn and have come down by midwinter; the twigs stay, and the fallen leaves lie on the ground. Firs, ferns, palms and ivy keep theirs.
- Snow (`base/snow.js`): above about 900 m it lies all year, and in winter down to about 440 m. That is only the rim of the green valley; the rest of the land has no mountains. Lower down it falls three to five times a winter, on days that differ every year and in every world. Most falls whiten only the hills and the colder places, about one in four covers everything but the sand, and each melts within a few days. How cold a place is, is a choice, not measured from anything*.
- Grass and reeds go pale from late summer and stay so until spring*.
- Marshes stand some 14 cm higher at the end of winter and 22 cm lower when summer ends*. Lilies die back for the winter*, and most flowers with them.

## From

- Young ones: [water deer, with red deer compared](https://www.wildlifeonline.me.uk/animals/article/water-deer-reproduction-suckling-behaviour) · [cygnets](https://birdfact.com/articles/baby-swans)
- Blackbirds: [the numbers](https://bto.org/learn/about-birds/birdfacts/blackbird) · [nest and food](https://www.songbird-survival.org.uk/songbirds/blackbird)
- Meetings: [ravens and wolves](https://www.washington.edu/news/2026/03/12/instead-of-tracking-wolves-to-prey-ravens-remember-and-revisit-common-kill-sites) · [roe deer and wild boar](https://stud.epsilon.slu.se/19591/)
- Seals: [grey seal](https://www.wildlifeonline.me.uk/animals/species/grey-seal) · [how seals move on land](https://cob.silverchair.com/jeb/article-pdf/doi/10.1242/jeb.180117/1903428/jeb180117.pdf) · [how near they let people](https://tethys.pnnl.gov/publications/behavioural-responses-harbour-seals-human-induced-disturbances) · [when they come back](https://research-repository.st-andrews.ac.uk/handle/10023/20561)
- Travellers: [cranes](https://en.wikipedia.org/wiki/Common_crane) · [how a V works](https://www.nature.com/articles/nature12939) · [swallows](https://bto.org/understanding-birds/birdfacts/swallow)
- Under water: [weed that reaches the surface](https://pmc.ncbi.nlm.nih.gov/articles/PMC10907357) · [where small fish are by day](https://lup.lub.lu.se/record/941600)
- Weather: [deer](https://thedeerinitiative.co.uk/wp-content/uploads/2024/07/deer-behaviour.pdf) · [goats](https://stir.ac.uk/research/hub/publication/642895) · [swans and ice](https://theswansanctuary.org.uk/cause/swan-stuck-in-the-ice/) · [beavers in winter](https://www.nps.gov/gaar/learn/nature/beaver-natures-engineer.htm) · [water over beaver dams](https://pubs.aina.ucalgary.ca/arctic/Arctic43-3-223.pdf)
- Wolves: [families](https://www.wolf.org/wolf-info/wild-kids/wolf-families) · [what they do when people come](https://www.frontiersin.org/articles/10.3389/fevo.2022.792916/full)

[Alder](https://www.forestresearch.gov.uk/tools-and-resources/tree-species-database/common-or-black-alder-car/) ·
[Scots pine woods](https://eunis.eea.europa.eu/habitats/8210) ·
[Norway spruce](https://en.wikipedia.org/wiki/Picea_abies) ·
[Between the woods and the Sahara](https://en.wikipedia.org/wiki/Mediterranean_dry_woodlands_and_steppe) ·
[Holm oak woods](https://en.wikipedia.org/wiki/Mediterranean_woodlands_and_forests) ·
[Trees in dry river beds](https://www.mdpi.com/2571-8789/5/2/23/html) ·
[Tamarisk](https://en.wikipedia.org/wiki/Tamarix) ·
[Belts of the Alps and the last trees](https://microsite.geo.uzh.ch/alpecole/static/course/lessons/12/12b.htm) ·
[Green alder](https://ies-ows.jrc.ec.europa.eu/efdac/download/Atlas/pdf/Alnus_viridis.pdf) ·
[Moss](https://www.naturalnavigator.com/the-library/the-truth-about-moss/) ·
[Lowland fen](https://www.wildlifetrusts.org/node/3150) ·
[Steep cold streams](https://www.mass.gov/info-details/steep-cold-streams) ·
[Reptile rockery](https://www.discoverwildlife.com/garden-advice/how-to/make-things/how-to-make-a-reptile-rockery) ·
[European rabbit](https://mammal.org.uk/british-mammals/european-rabbit) ·
[Nile crocodile](https://ielc.libguides.com/sdzg/factsheets/nile_crocodile/behavior) ·
[Dorcas gazelle](https://en.wikipedia.org/wiki/Dorcas_gazelle) ·
[Oases](https://en.wikipedia.org/wiki/Oasis) ·
[Desert kites](https://en.wikipedia.org/wiki/Desert_kite) ·
[Umbrella thorn](https://en.wikipedia.org/wiki/Vachellia_tortilis) ·
[Acacia seeds carried by grazing animals](https://www.cambridge.org/core/journals/journal-of-tropical-ecology/article/dispersal-of-acacia-seeds-by-ungulates-and-ostriches-in-an-african-savanna/4941148A8BCBEB27B465A6B238EAD158) ·
[Red fox: earths](https://www.wildlifeonline.me.uk/animals/article/red-fox-dens-earths-resting-sites) ·
[Red fox: hunting](https://www.wildlifeonline.me.uk/animals/article/red-fox-diet-hunting-strategies-behaviour) ·
[Wild boar](https://www.wildlifeonline.me.uk/animals/species/wild-boar) ·
[Grey heron](https://www.countryfile.com/animal-facts/birds/heron-facts) ·
[Griffon vulture](https://www.ebsco.com/research-starters/zoology/griffon-vulture) ·
[Alpine ibex](https://en.wikipedia.org/wiki/Alpine_ibex) ·
[Ibex: habits](https://animaldiversity.org/accounts/Capra_ibex/) ·
[Chamois: how they flee](https://animaldiversity.org/accounts/Rupicapra_rupicapra) ·
[Alpine marmot](https://en.wikipedia.org/wiki/Alpine_marmot) ·
[Sandgrouse](https://en.wikipedia.org/wiki/Sandgrouse) ·
[Mallard](https://canalrivertrust.org.uk/things-to-do/canal-and-river-wildlife/a-spotters-guide-to-waterway-wildlife/duck/mallard) ·
[Mute swan](https://www.allaboutbirds.org/guide/Mute_Swan/life-history) ·
[Trees' small habitats](https://woodlandtrust.org.uk/trees-woods-and-wildlife/habitats/microhabitats/) ·
[Flocks and seven neighbours](https://arxiv.org/abs/0709.1916) ·
[Swarming](https://en.wikipedia.org/wiki/Swarming_(honey_bee)) ·
[Beekeeping in the Middle Ages](https://www.beekeepclub.com/medieval-beekeeping/) ·
[What wax was worth](https://kclpure.kcl.ac.uk/ws/files/88269533/) ·
[Tawny owl: eggs and young](https://www.bto.org/learn/about-birds/birdfacts/tawny-owl) ·
[Tawny owl: holes and boughs](https://hawkandowltrust.org/learn-and-discover/about-birds-of-prey/tawny-owl) ·
[Tawny owlets](https://sussexwildlifetrust.org.uk/news/tawny-owlets-branching-out) ·
[Red squirrel](https://mammal.org.uk/british-mammals/red-squirrel) ·
[Red squirrel: the year](https://www.discoverwildlife.com/animal-facts/mammals/facts-about-red-squirrels/) ·
[Rooks](https://www.bto.org/sites/default/files/shared_documents/gbw/associated_files/bird-table-75-rook-species-focus.pdf) ·
[Grey heron: eggs and young](https://bto.org/understanding-birds/birdfacts/grey-heron) ·
[Speckled woods and their sunspots](https://pmc.ncbi.nlm.nih.gov/articles/PMC1914333/)

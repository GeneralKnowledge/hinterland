# Weir

Water that really runs. Two pages, neither of which touches Hinterland:

- **The valley** (`index.html`): a brook one can dam, beavers that dam it by themselves, and wheels that turn only as the water lets them.
- **The land** (`land/index.html`): a whole land that its own rain carves, with streams that join and widen to the sea.

The rules draw nothing and run in Node; the drawing only looks at them.

| File | What it keeps |
| --- | --- |
| `js/flow.js` | The water: depth and flow on squares of 0.75 m |
| `js/land.js`, `js/valley.js` | The shape of the valley; springs, weathers, the mills' works as squares |
| `js/source.js` | Where the brook begins: the high ground its rain has cut, the wet soil, every small stream |
| `js/dams.js` | What stands in the way: how high it may be, how it wears, how it breaks |
| `js/beavers.js` | What beavers look for, fell, carry, build and mend |
| `js/wheels.js` | What a wheel gets out of the water; `site()` says whether one can stand somewhere |
| `land/carve.js` | Rain, cutting, lakes, the sea; `river(i)` says what a river is like and good for |
| `js/pools.js` | Where water is quiet, and who lives there because of it |
| `js/leaning.js` | Living trees that lean over the water, and how one walks on those that reach across |
| `js/skin.js`, `trickles.js`, `sticks.js`, `shoal.js`, `kinds.js`, `mills.js`, `felled.js`, `grows.js`, `main.js`, `land/atlas.js` | How it looks, and the controls |

Checks: `node --test weir/tests/*.test.mjs` (about a minute). A picture of the valley's water without a browser: `node weir/tools/plan.mjs out.ppm [seconds] [weather]`.

## How the water is worked out

Each square holds a depth. Water between two squares speeds up with the difference in level and is held back by the bed (the "local inertial" form of
the shallow-water equations: Bates, Horritt and Fewtrell 2010, smoothed after de Almeida and others 2012; Manning roughness 0.035). Over an edge it
runs as over a weir. No water is made or lost, and a test holds it to that. A pond, a flood wave after a break, less water below a new dam and
water going round a low end all follow from it; none of them is written down anywhere.

A dam is squares whose bed is higher. Logs and sticks also leak. Water running hard over the top carries some of it off, so a hole grows.

Left out: breaking and curling waves, eddies, water climbing the outside of a bend, and earth carried along (the bed never changes).

Cost, on one core of the cloud's computer: 2.5 to 4 ms for a second of water in fair weather, about 12 ms in a flood. "Faster" does twelve such seconds in one.

## Where the brook begins

No spring is placed anywhere. The top 150 m of the valley are a map of 2.5 m squares on which rain falls evenly, runs downhill and cuts, by the same rule
as in the land below, in 34 steps when the page loads (a quarter of a second). What comes of it:

- **Soaked ground** where much land drains through a place that is nearly level (the topographic wetness index of Beven and Kirkby, 1979): peat, moss, rushes.
- **Trickles** from where more than half a hundredth of all the water comes together, 25 cm wide. About a hundred streams, which join on their way.
- **Width, depth and speed** from the water and the fall (Manning). Each is cut deeper the more it carries, winds, and goes down in small steps.
- **Weather:** in a dry summer they begin further down, after rain higher up.

`source.at(x, z)` gives the nearest stream, `source.damp(x, z)` how wet the soil is, `source.mouths` what comes into the brook and where. `out.rock` from
-0.01 to -0.05 means wet soil without stones, below -0.1 a stream's own bed. From z = -168 down the brook is wide enough for the running water of `flow.js`;
above that the streams are drawn from these numbers and cannot be dammed.

Squeezed: in life a brook of 0.7 m³/s needs some tens of square kilometres of rain, not 150 m of hillside.

## Beavers

They look along the brook for the place that gives the most pond for the least wood near enough food, fell thin trees by the water first, strip and drag
them, build, and put up a lodge once the pond is deep enough to dive in. They mend by ear: where water is heard to run through, they bring sticks. They
hide from somebody who walks up. Distances from the USGS review SIR 2025-5039-A (most cutting within 30 m of the water, hardly any past 100 m).
A tree takes a minute here and a night or more in life.

A year is about three minutes once the dam holds and there is a lodge (`years(n)` leaps over them). Then young are born, last year's grow, and if there is
wood within reach the dam goes higher and longer, which widens the pond and brings more wood within reach. It ends at 2.7 m high, about 30 m long, with
three lodges and 21 beavers: because the wood is eaten or the valley has no more room. Beavers do build higher in life (over 4 m) and very much longer
(about 850 m in Canada). Trees the pond comes up round die standing. When a great dam goes, 60 m³/s come down a brook that carries 0.7.

## Quiet water

Nobody marks a pool. `pools()` finds, in the running water, every stretch deeper than 26 cm and slower than 24 cm a second: holes on the outside of sharp
bends, the old bend the brook has left, a mill's bank, a beavers' pond. Its size says how many ducks, swans, herons and fish live there. They come
by themselves, some at a time, and leave when it runs dry. Fish keep to the shade of leaning trees and away from herons and people. Deer come to drink.
The ducks, swans, heron and fish in `kinds.js` are stand-ins: a kind of the same name in `base/bodies.js` is used instead of them.

Leaning trees stand where the bank has been washed out: the trunk goes out over the water and bends up again towards the light. Three lie right across
and can be walked over. They are set with the land; a flood does not yet tip new ones.

## The land

Land rises, rain runs to the lowest neighbour, and running water cuts by the "stream power" rule, solved from the sea upwards (after Braun and Willett 2013).
Hollows fill and spill (after Barnes, Lehman and Mulla 2014). 90 steps of 40,000 years. The sea comes up 14 m at the end, which is what makes the wide
river mouths. Under two seconds for a land in the cloud. All of it is written here from the descriptions, no code was copied.

Left out: winding and moving river beds, mud laid down on the way, ice, waves, groundwater.

**What it says about a world 20 km across:** its rain makes rivers about 8 m wide when full, half a cubic metre a second on an average day. A 50 km land
gives about 20 m. A river wide enough to part two towns therefore has to bring water from beyond the edge of a 20 km world, or be a drowned mouth.

## Held to the Middle Ages

- People dam a brook: logs and stakes, up to 1.5 m high and 26 m to each side. A strong stream carries the logs off before they hold. Towns did shut
  large rivers, but low and with oak piles in years of work: the Bazacle at Toulouse, 400 m, first named in 1177.
- Wheels: under a brook 1.2 to 2.4 m across; in a river up to about 5 m, as the 12th-century tide mill at Greenwich; filled from above up to 4.5 m.
  On a dam, 1.2 to 3 m, filled at half their height through a notch in the crest: a drop of a metre drives a hammer. `Wheel.why` says in words why
  one stands still, and `wheelPlan()` what one would do here before it is built.
  Pushed from below they give a tenth to three horses, filled from above up to about six.
- What they drive, and from how much: a knocker 15 W, a hammer 350 W, fulling 500 W, a millstone 900 W, a saw 1,500 W.

Sources: Munro, "Industrial energy from water-mills in the European economy" (Toronto, 2002); Historic England, "Mills" (HEAG212); Current Archaeology
on Greenwich; Wikipedia on the Bazacle and on water wheels.

## What joining Hinterland needs

Nothing here changes Hinterland. In the order one would do it:

1. **Every brook needs to know how much water it has.** In `weald/js/shire.js` a brook runs wherever a noise (`line`) crosses nothing. It has a middle, a
   level and a width, but no spring, no direction it gathers from and no flow, and two of them never join. For the new finite world, take the rivers from
   `land/carve.js` before anything else is placed: lay its heights under the ground and its streams (`to`, `q`) where `brook()` is asked. In the world as
   it is, give each brook a flow from its width: q ≈ (wide / 3.4)² / 9.
2. **One answer for one place**, which towns, bridges and mills all ask: `{ q, wide, deep, slope, fast, flooded, frozen, wheel, watts, dam, cross }`.
   `carve.js`'s `river(i)` gives all but `fast`, `flooded` and `frozen`; those come from the weather and the season on the day.
3. **The running water itself only near somebody.** `Flow` is one box of squares; 120 by 336 m costs what is said above. So: one box at a time, about the
   nearest dam, mill or ford, filled from the brook's flow at its top. Elsewhere a dam is a few numbers: where, how high, how whole, the pond's size.
   When the box opens it is filled to those, and when it shuts they are written back.
4. **The ground must take a dam.** `sample()` in Hinterland is fixed by the seed. Dams, ponds and leats lie on top as changes, as buildings do.
   `hinterland/js/map.js`'s `water(x, z)` has to look at them, so that fish, boats, swimmers and grass know of the pond.
5. **Beavers** need birch, willow or aspen within 30 m of a brook of 0.05 to 2 m³/s with a gentle fall: a new place in `habitats.js`. Their body is in
   `base/bodies.js` already. Trees they fell have to be remembered with the other felled trees.
6. **Mills**: `hinterland/js/homesteads/` and the towns ask `site()` before a mill is put anywhere, and what it grinds follows from the watts and the season:
   less in a dry summer, nothing in ice or high flood. A new dam upstream is then a reason for a quarrel at law, and it was one.
7. **Bridges** have one record each (`spansNear` in `hinterland/js/bridges.js`, on the towns' branch). A dam or flood that changes the depth there shows in
   that record's `open`.
8. **Saves** get one list of dams (where, kind, height, how whole) and one of wheels. Old saves have neither and stay good.

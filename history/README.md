# World history generator

An experiment for Hinterland (Reuben, 28 December 2026): put a few families on an untouched piece of land, let 150 years pass, or more, and see
where towns, roads, castles and trade appear. Nobody tells it where a town goes. It stands alone: it uses nothing from `base/` or `hinterland/`,
and changes nothing there. It is a map, not a place to walk in.

    python3 -m http.server 8000   # in this folder, then open localhost:8000. #w4 at the end of the address opens world 4
    node tools/check.mjs 4        # does a world hold together (about 25 s a world; SIZE=large for a bigger one)
    node tools/compare.mjs 1 20   # 20 worlds side by side (SIZE=large or huge as well)
    node tools/inspect.mjs 1 24   # the questions below, measured over 24 worlds (about a minute)
    node tools/try.mjs large 4    # one world in more detail (YEARS=300 to go on longer)

| File | What it does |
| --- | --- |
| `sums.js` | Chance, one stream per kind of thing, and arithmetic that gives the same digits in every browser |
| `land.js` | 16, 32 or 45 km across in cells of 100 m: heights, sea, lakes, rivers, rain, soil, forest, iron, salt, stone, fish and game |
| `years.js` | The years. Draws nothing |
| `names.js` | Names, in five invented tongues. A place is named by what is there and who came |
| `tell.js`, `curious.js` | The record as sentences; what is strange about a world; the census |
| `keep.js` | A world as data, packed and unpacked. Opening one never runs the generator; `wake()` lets it go on from its last year. Also `forHinterland()` for events by day |
| `draw.js`, `app.js`, `index.html`, `grower.js` | The page |

## What stays

- **The time-lapse** (play, or drag along the years) is a permanent part of this tool (Reuben, 28 December 2026), not a demonstration. `film` in a world is
  what it is played from, so every finished and every kept world has it.
- **Every person here is simulated one by one**, from birth or arrival to death: the 4,000 to 18,000 people of a world at year 150 are records with parents, homes and
  marriages, not a number that stands for them. That is how this tool works, and asks nothing of the game: there people are somebody, a number, or a figure
  in the crowd (`hinterland/DECISIONS.md`). Whoever brings a world into the game may count most of its people as numbers and keep the records of a few.

## Farms, markets and silver (version 3, 28 December 2026)

Reuben asked for the way trade worked "back in the day": people in farmhouses outside the town who sell at its market, towns that send food on to cities, fish huts that do the
same, and money for ploughs, rods and clothes; and not so harsh that a bad day starves anybody or the economy falls to the floor.

- **Farmhouses and fish huts** (`why` is `farm` or `fishery`, both `STEAD`) hold about three families. Families of a town of 35 people or more go there when its own good fields run out, or for better water. Each sells
  what it doesn't need at one `market` and buys tools, clothes, pots and salt there. Its people look for husbands and wives there too, and those it has no room for move there.
- **Towns** pass food on to whoever needs it more. `sold` is what a place sent out in the last year: `[to, which goods, how much]`.
- **Silver** (`coin`) comes in with people from beyond the map, 10 a head, and is never made or lost: it only changes hands. Prices follow how much there is. Whoever lacks it barters for most of what is needed, so a
  shortage slows trade and doesn't stop it. Farms pay rent and market dues; without that, all silver ended up on the farms and towns shrank by a third.
- **Tools** wear out by trade (`KIT`). Without good ones fields, water and woods give up to a quarter less.
- **Hunger**: grain keeps better, everybody eats a little less in a lean year, half of a shortage is shared by all, dear bread means fewer births, and deaths begin only when a third or more is missing.

Worlds 1 to 24, 32 km across, year 150:

| | Before | Now |
| --- | --- | --- |
| People | 7,460 | 8,490 |
| Largest place | 446 | 669 |
| Worlds with a place above 550 at the end / at some time | 8 / 12 | 14 / 19 |
| Farmhouses and fish huts | none | 94 and 29, with 16% of everybody |
| Deaths from hunger, of all deaths | 12% | 3% |
| Towns of 200 or more short of a tenth of their food | 12% | 4% |
| Food that places of 60 or more get from their farms and fish huts | none | 26% |
| Largest fall in people over any 5 years, whole world | 9% | under 1% |

Single places still fail: 45% of those that ever stood 30 years are gone. A whole world going under has not been seen, so it may now be a little too safe. Worlds kept by version 2 open, and go on under these rules.

## What 24 worlds said before farms and markets (version 2, 28 December 2026, worlds 1 to 24, 32 km across, 150 years)

- **Where towns grow.** Of the 155 places with 200 people or more, 89% are by a large river and 99% have fresh water within 400 m. Of any land with water in reach, 10%
  and 44% are. Around them 82% of the ground is good soil, against 54%. Nothing tells them to; families look for those things.
- **Can they live?** Those towns grow or catch 82% of what they eat and buy 18%. 88% of them had enough, or nearly, in the last year, but 67% had at least one hungry spell in
  the last 20 years. They live close to the edge, and by year 220 (12 worlds) a third of them fall short by a tenth or more: the good land is full by then.
- **Roads.** 92% of road length still carries trade, 98% of trade goes by road, and 87% of places above 100 people hang together by worn ways.
- **Rise and fall.** Of places at least 30 years old, 28% are growing, 9% steady, 18% shrinking and 45% gone. All four happen in every world.
- **Immigration.** `closed` keeps everybody out after the first people. With later arrivals there are 7,460 people instead of 5,360, 3.2 wars instead of 1.8 and 5.5 risings
  instead of 1.7. The largest people is then 68% of everybody; about two peoples reach a tenth.
- **The same number, the same world.** Worlds 1, 8 and 12 come out the same to the last letter in Node and in Chrome. Both use the same engine; Safari has not been tried.

**Why only some worlds get a place above 550.** 8 of 24 have one at year 150, 12 had one at some time. One rule changed at a time over the same 24 worlds; the highest place
a world ever had is 561 people on average as it is:

| Changed | Highest place | Worlds that ever reach 550 |
| --- | --- | --- |
| nothing | 561 | 12 |
| fields can be worked further out (2.4 km, not 1.6, and the walk costs less) | 732 | 20 |
| fields give a fifth more | 726 | 18 |
| nobody founds a new place after year 90 | 720 | 17 |
| people care more for company | 719 | 17 |
| crowding makes nobody ill | 640 | 13 |
| no epidemics | 609 | 14 |
| grain is cheap to carry | 583 | 14 |

(Differences below about 80 can be chance.) So a town stops where its own fields within walking distance end, and those without land leave to found another place rather than stay. Cheap carrying
hardly helps, because villages have little grain to spare. Time does help: of worlds 1 to 12, six had reached 550 by year 150, eleven by year 220. No rule was changed.

## How it goes

A year: weather, arrivals, work, trade, eating, births and deaths, weddings, who stays and who goes, leaders, quarrels, bridges, regrowth.

- A household takes the work that would earn it most here, given its people's skills, what others already do and what things cost.
- Prices follow need and stock. Goods go to a neighbour when the difference pays for the way.
- Ways are found over the ground. Used ones are easier, so journeys gather on them. That is all a road is.
- Those who are hungry, poor, newly wed or on the losing side of a quarrel leave: for a neighbour with better prospects, or together for new ground.
- Fields tire, fish and game run out, felled woods upstream make floods likelier. People like company (`PULL`).
- A few households would rather live alone in the forest: after a death, or because their living is there. Two kinds of place are not villages (`SOLO`): `lone` and `camp`.
- Hungry, bold households may form a camp and live by robbing. A camp that grows strong enough takes a town and its leader rules it; a strong neighbour may break it up first.
- Being raided makes a place afraid (`fear`), which fades. Fear pays for guards and a wooden wall; a larger place with stone to buy replaces it with a stone one. Whoever rules builds a stronghold, then a castle.
- A place comes under a ruler by asking for protection, by being taken, or by being seized. It pays grain; the ruler's guards help it. Distance, hunger, a doubtful heir and too many other subjects wear loyalty down until it rises.
- Stone makes large places healthier and slower to burn, so they can grow further.
- From outside the map come only the weather, the arrivals and the reasons for them.

## The record (`version` 3)

Agreed with the thread that designs Hinterland's people. Index 0 of every list is empty: 0 means none or not known. Ids are never reused, the dead stay.

| List | One record |
| --- | --- |
| `people` | id, name, line (family name), folk, sex, born, died, of, father, mother, wed `[who, from, until, why]`, homes `[household, from]`, came (the event that brought them) |
| `houses` | id, line, folk, place, trade, wealth, from (household it split from), since, end, in (members), moves `[year, place, how, event]` |
| `places` | id, name, at (cell), folk, by, mother, since, end, event, and `rows`, one a year: people, births, deaths, arrivals, leavers, children, adults, old, households, main trade, trade, wall (0 to 2), keep (0 to 2), ruler, % built in stone, guards. Also `market`, `coin` and `sold` (above) |
| `things` | mill, smithy, inn, market, graves, bridge, fence, wall, hold, castle: place, cell, built, by, owner, holder, worker, end |
| `posts` | leader: place, who, from, until, event |
| `debts` | grain between places: by, to, n, year, paid, soured |
| `ties` | between places: v (-1 to 1) and the events that moved it |
| `rules` | who answers to whom: place, lord, from, until, how (swore, taken, seized), event, ended |
| `events` | id, year, kind, w (0 to 3), place, by, to, who, what, n, why `[ids]`. Never changed once written |
| `knows` | empty. Meant for: person, event, how they learned it, how sure they are |

Not there: personal debts, secrets, ambitions, belongings, wars between whole peoples, seasons. Everybody is a person from birth, so nobody is ever made out of a number.

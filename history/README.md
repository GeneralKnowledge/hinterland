# World history generator

An experiment for Hinterland (Reuben, 28 December 2026): put a few families on an untouched piece of land, let 150 years pass, or more, and see
where towns, roads, castles and trade appear. Nobody tells it where a town goes. It stands alone: it uses nothing from `base/` or `hinterland/`,
and changes nothing there. It is a map, not a place to walk in.

    python3 -m http.server 8000   # in this folder, then open localhost:8000. #w4 at the end of the address opens world 4
    node tools/check.mjs 4        # does a world hold together (about 25 s a world; SIZE=large for a bigger one)
    node tools/compare.mjs 1 20   # 20 worlds side by side (SIZE=large or huge as well)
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

## The record (`version` 2)

Agreed with the thread that designs Hinterland's people. Index 0 of every list is empty: 0 means none or not known. Ids are never reused, the dead stay.

| List | One record |
| --- | --- |
| `people` | id, name, line (family name), folk, sex, born, died, of, father, mother, wed `[who, from, until, why]`, homes `[household, from]`, came (the event that brought them) |
| `houses` | id, line, folk, place, trade, wealth, from (household it split from), since, end, in (members), moves `[year, place, how, event]` |
| `places` | id, name, at (cell), folk, by, mother, since, end, event, and `rows`, one a year: people, births, deaths, arrivals, leavers, children, adults, old, households, main trade, trade, wall (0 to 2), keep (0 to 2), ruler, % built in stone, guards |
| `things` | mill, smithy, inn, market, graves, bridge, fence, wall, hold, castle: place, cell, built, by, owner, holder, worker, end |
| `posts` | leader: place, who, from, until, event |
| `debts` | grain between places: by, to, n, year, paid, soured |
| `ties` | between places: v (-1 to 1) and the events that moved it |
| `rules` | who answers to whom: place, lord, from, until, how (swore, taken, seized), event, ended |
| `events` | id, year, kind, w (0 to 3), place, by, to, who, what, n, why `[ids]`. Never changed once written |
| `knows` | empty. Meant for: person, event, how they learned it, how sure they are |

Not there: personal debts, secrets, ambitions, belongings, wars between whole peoples, seasons. Everybody is a person from birth, so nobody is ever made out of a number.

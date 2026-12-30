# Grown

A whole land, 25, 60, 150 or 300 km across, out of a seed and a few dials (asked for by Reuben, 28 December 2026: "It should all become from like the seed and the
setup", with proper forests and deserts that come from the rules, and today's layout as the default). An experiment beside Hinterland: nothing of
Hinterland uses it, and it changes nothing there. It is a map, not a place to walk in.

Private page: https://claude.ai/artifact/DZ4tM1Af11nTinfLDrZZri. To renew it: `node base/tools/pack.mjs grown out`, then publish what it lists, without `tests/`.

It joins what was there already and adds the weather between the two:

| Step | Who does it |
| --- | --- |
| Rock is pushed up along a few lines, bays and hills from the seed | `js/ground.js` |
| Wind brings rain, mountains take it | `js/ground.js`, `weather()` |
| Rain carves, streams join, the sea comes up | `weir/land/carve.js`, as it is on claude/project-thread-ry9hhs |
| Ground sinks along cracks and swells, ice digs: new hollows | `js/ground.js`, `#stir()`, `#freeze()` |
| Hollows fill until they run over, or until the sun takes what runs in | `js/ground.js`, `route()`, `#pools()`, `#ends()` |
| What grows: forest, grass, steppe, desert, marsh, snow | `js/ground.js`, `settle()`; the list is `js/cover.js` |
| 150 years of families, roads and towns | `history/years.js`; `js/people.js` hands the land over |
| Drawing, the page | `js/paint.js`, `js/app.js`, `index.html` |

    node --test grown/tests/*.test.mjs              # 40 seconds
    node grown/tools/look.mjs out.ppm 5 '{"rain":0.9}'   # one land, without a browser
    node grown/tools/many.mjs 1 5                   # the same dials with other seeds
    node grown/tools/people.mjs 1 3 '{}' 60                # who lives where after 150 years
    node grown/tools/page.mjs out-folder            # the page in a browser, wide and as a phone

## Rule or dial

- **Dials** (`DIALS`): rain, warmth, wind, mountains, sea, and `lie`, the lines along which rock is pushed up. `PRESETS` are only positions of them:
  "All forest" and "All sand" switch no rule off.
- **By hand**: only the lines in `LIES.today`, two ranges with a valley between. With `lie: 'seed'` the seed draws those too.
- **From outside**: 6.5 degrees colder per kilometre up; drying 58.93 mm a year per degree (Holdridge); rain over drying below 0.2 is desert and above 0.65
  no longer dryland (UNEP); run-off after Turc and Pike.
- **Set by eye**: `PUSH`, `CUT`, `START`, `DRYING` at the foot of `ground.js`, how deep ice digs, and where within those limits trees thin out.

## Hinterland's island

`HINTERLAND` in `js/presets.js`, 60 km (decided by Reuben, 30 December 2026): forest, mountains and desert as in "Like today", with the sea all round (`lie: 'isle'`;
the other setups are cut off at the edge of the map). About 2,100 km² of land. `node grown/tools/choose.mjs 1 15 folder` tells how good a home each seed makes and paints it.

## Lakes

A hollow fills to its lowest edge and spills (that was always so, in weir/land/carve.js). But the river that spills cuts the edge down, and mud fills the
bed, so in millions of years every lake was gone. What keeps lakes in the world is that new hollows keep coming. So:

- `lively` (a dial): in the last 480,000 years ground sinks along a few cracks and all of it swells and sags a little. Strong rivers cut through, weak
  ones are held up.
- A lake silts up as fast as the land above it is large against the lake itself, and no river cuts below the face of the lake it runs into.
- What the sun takes off a lake is reckoned with. If all that runs in is gone before the hollow is full, it has no way out: a salt lake (`pool` 3), or a salt
  flat (2). Its rivers end there.
- Ground lower than the sea but shut off by hills is not sea (`ocean`).

## Wide lands

`growing(seed, dials, km)` hands over the land step by step. From 60 km on it starts in squares four times as wide and halves them twice (`finer()`).
Seed 5, "Like today", one at a time in the cloud, Node:

| Width | Land | 150 years | Memory | Widest river, full | Lakes over 0.5 km², largest | People |
| --- | --- | --- | --- | --- | --- | --- |
| 25 km | 4 s | 3 s | 166 MB | 9 m | 6, 4 km² | 5,362 in 44 places, largest 465 |
| 60 km | 8 s | 8 s | 292 MB | 20 m | 14, 21 km² | 12,929 in 175, largest 450 |
| 150 km | 24 s | 27 s | 577 MB | 58 m | 60, 316 km² | 28,722 in 439, largest 583 |
| 300 km | 24 s | none | 291 MB | 87 m | 210, 891 km² | none |

150 km counts in squares of 150 m, while history/ takes a square for 100 m, so people there walk further than they think. For 300 km nobody settles.

## What it says about today's layout

Forest west, mountains north, desert east is a rain shadow, with wind from the west. Dials as in "Like today", 25 km, seeds 1 to 15: forest 46 to 58% of the
land (today 51% of the same area), desert 19 to 29% and dry steppe 9 to 19% (today 42% sand). It came out on every seed. There is usually a
lake or two somewhere now, but not always where the river leaves the mountains, as today.

People, before there were lakes: 2,700 to 6,700 after 150 years on seeds 1 to 8, the largest place 200 to 730, nearly all within 400 m of fresh water. On most seeds some
settle in the desert, along the rivers that come down from the mountains.

## Limits

- Squares of 100 m. Brooks, dunes and cliffs that one could walk past have to be made inside a square, by rules that keep to what the square says.
- 25 km is small for a rain shadow. Air also moves round mountains in life, and here only a little.
- Left out: seasons, wandering river beds, moving sand, waves.
- `Math.exp` and `Math.sin` may differ in the last digit between browsers, so the same seed might not give the same land in two of them. `history/sums.js` has
  ways round that. Before a land is chosen for good it has to be saved as data anyway (`hinterland/DECISIONS.md`).

## Boats, and more years

`history/years.js` always let goods cross water. With `land.boats` (set in `js/people.js`, nowhere else) people also build landings where enough boats
cross, a loaded boat costs a fifth of walking from there on, and settlers prefer the shore of a large lake that has people round it (`land.lake`). Without
those two a world lives exactly as before. Measured on four lands of 60 km after 150 years, with boats against no boats at all: 3 to 37% more people on the
whole land, 24 to 63% more round the large lakes (`Low and wet`, seeds 5, 1, 2; `Like today`, seed 5), and 44 to 68% of all trade over water, sea included.

"150 more years" goes on with the same people for as long as one likes. Each stretch takes longer, since there are more people: seed 5, `Like today`, 60 km,
in the cloud: 10 s for the first 150 years, 40 s for the next 100, with 13,000, then 39,000 people. The page throws the film of past years away.

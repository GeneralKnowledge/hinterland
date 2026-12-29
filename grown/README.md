# Grown

A whole land, 25 km across, out of a seed and a few dials (asked for by Reuben, 28 December 2026: "It should all become from like the seed and the
setup", with proper forests and deserts that come from the rules, and today's layout as the default). An experiment beside Hinterland: nothing of
Hinterland uses it, and it changes nothing there. It is a map, not a place to walk in.

Private page: https://claude.ai/artifact/DZ4tM1Af11nTinfLDrZZri. To renew it: `node base/tools/pack.mjs grown out`, then publish what it lists, without `tests/`.

It joins what was there already and adds the weather between the two:

| Step | Who does it |
| --- | --- |
| Rock is pushed up along a few lines, bays and hills from the seed | `js/ground.js` |
| Wind brings rain, mountains take it | `js/ground.js`, `weather()` |
| Rain carves, streams join, the sea comes up | `weir/land/carve.js`, as it is on claude/project-thread-ry9hhs |
| Ice digs lakes; dry lakes turn to salt | `js/ground.js`, `#freeze()`, `settle()` |
| What grows: forest, grass, steppe, desert, marsh, snow | `js/ground.js`, `settle()`; the list is `js/cover.js` |
| 150 years of families, roads and towns | `history/years.js`; `js/people.js` hands the land over |
| Drawing, the page | `js/paint.js`, `js/app.js`, `index.html` |

    node --test grown/tests/*.test.mjs              # 20 seconds
    node grown/tools/look.mjs out.ppm 5 '{"rain":0.9}'   # one land, without a browser
    node grown/tools/many.mjs 1 5                   # the same dials with other seeds
    node grown/tools/people.mjs 1 3                 # who lives where after 150 years
    node grown/tools/page.mjs out-folder            # the page in a browser, wide and as a phone

## Rule or dial

- **Dials** (`DIALS`): rain, warmth, wind, mountains, sea, and `lie`, the lines along which rock is pushed up. `PRESETS` are only positions of them:
  "All forest" and "All sand" switch no rule off.
- **By hand**: only the lines in `LIES.today`, two ranges with a valley between. With `lie: 'seed'` the seed draws those too.
- **From outside**: 6.5 degrees colder per kilometre up; drying 58.93 mm a year per degree (Holdridge); rain over drying below 0.2 is desert and above 0.65
  no longer dryland (UNEP); run-off after Turc and Pike.
- **Set by eye**: `PUSH`, `CUT`, `START`, `DRYING` at the foot of `ground.js`, how deep ice digs, and where within those limits trees thin out.

## What it says about today's layout

Forest west, mountains north, desert east is a rain shadow, with wind from the west. Dials as in "Like today", seeds 1 to 15: forest 47 to 57% of the land
(today 51% of the same area), desert 18 to 28% and dry steppe 9 to 19% (today 42% sand). It came out on every seed. The lake where the
river leaves the mountains does not: at 18 degrees there is hardly any ice to dig it.

People: 2,700 to 6,700 after 150 years on seeds 1 to 8, the largest place 200 to 730, nearly all within 400 m of fresh water. On most seeds some
settle in the desert, along the rivers that come down from the mountains.

## Limits

- Squares of 100 m. Brooks, dunes and cliffs that one could walk past have to be made inside a square, by rules that keep to what the square says.
- 25 km is small for a rain shadow. Air also moves round mountains in life, and here only a little.
- Left out: seasons, wandering river beds, moving sand, waves.
- `Math.exp` and `Math.sin` may differ in the last digit between browsers, so the same seed might not give the same land in two of them. `history/sums.js` has
  ways round that. Before a land is chosen for good it has to be saved as data anyway (`hinterland/DECISIONS.md`).

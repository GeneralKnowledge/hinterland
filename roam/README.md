# The Big New Land

A walk through a whole grown land (`grown/`), 60 km across, made from its seed when the page opens. A test beside Hinterland: how such a land looks and feels
on foot, and whether a phone can hold it. It changes nothing in the game and its towns are only stand-ins.

| File | What it keeps |
| --- | --- |
| `js/land.js` | the ground between the map's squares of 100 m: height, river beds, dunes, worn ways, fields; `sample(x, z)`, `river(x, z)`, `townsNear` |
| `js/waters.js` | rivers as ribbons near the eye, lakes and sea as level sheets |
| `js/grows.js` | which tree stands where |
| `js/towns.js` | houses, as many as people live there |
| `js/map.js` | the map to tap on |
| `js/main.js` | loading, walking, flying, menu |

- Drawing the ground, plants, sky and figure: `base/`, `valley/js/grows.js`, `hinterland/js/shade.js`. Growing the land and its people: `grown/`, `history/`.
- A river's width and level come from the map (`q`, `flat`). Where two run close together their levels are blended, or a cliff would stand between them.
- `?seed=7` grows another land, `?km=25` a smaller one.
- Look at it: `node roam/tools/shots.mjs folder wide` (or `phone`); how much work a frame is: `node roam/tools/run.mjs`; press what a player presses:
  `node roam/tools/press.mjs folder`.

Not there yet: people, animals, boats, bridges (one wades, or swims with the head above water), waterfalls, real towns (`base/townplan.js`), and the rule
for kinds of trees in `base/niche.js` on another branch. The land is grown anew at every visit, since nothing keeps it: about 16 s in the cloud.

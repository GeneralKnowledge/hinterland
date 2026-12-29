# Two Towns

An experiment beside Hinterland: two towns on one river, 440 years, until they are one city. One can move through the years from above, walk the streets in any
of them, and watch the growth as a film that is played live.

| file | what it does |
| --- | --- |
| `js/land.js`, `edge.js` | the valley and how its land is parted into fields (cut by heirs, slope and river), and outlines: what a wall goes round, that it takes in whatever hill looks down on it (`heed`), and that a new one is the old one or stands well away from it (`apart`) |
| `js/grow.js` | everything that happens, a year at a time: homes, ways (narrow, widened when busy), what fills the gaps between houses (each with a use, hinterland/js/infill.js; `#gaps`, a shed that `#room` later takes into the house next door), shanty towns, walls, fires, armies, trades, places to meet, preachers, what whoever rules has built to be looked at once there is money (`#grand`: a court before the castle, wide streets of cut stone, in one piece from the court or from the last one, through the middle of gates and over bridges, a hole broken in any wall nobody needs (`#avenue`, `#grandly`); a road out into the country, some seventy metres a year (`#further`); great houses along them, on bought ground or where a fire was), laws from above and what is talked into being by those who cannot order it, the union |
| `js/trades.js` | six trades at four levels each, and the places where people meet |
| `js/kings.js` | who ruled, what can truly be said of them, and the speech at their grave |
| `tools/bake.mjs seed` | works out a world (20 s) and keeps it in `worlds/`; run it after every change to the files above |
| `tools/try.mjs seed years folder` | the same on paper: plans as pictures, and what happened |
| `js/past.js` | opens a kept world and answers what stood where, and when |
| `js/ground.js` | the ground of all years at once; a year is one number for the graphics card |
| `js/model.js` | every house of a year in one draw, for the air and for the far end of a street |
| `js/near.js`, `walls.js`, `yards.js`, `places.js` | the real houses, walls and premises near whoever walks, with Hinterland's own building code |
| `js/treads.js` | where people really walk: everybody from their door to market, church, water, work and gate by the shortest way. The ground wears by it, and what stands outside keeps out of it |
| `js/verge.js` | what stands along the paved roads outside the gates: rows of trees, milestones, the figures of rulers |
| `js/clutter.js` | what lies about between the houses: washing across the lane, things against the walls, something in every corner nobody passes through |
| `js/works.js` | great buildings go up over years, cut off where the masons are, in scaffolding |
| `js/rites.js`, `js/burial.js` | the way a funeral takes through the streets of its year; the people, the camera and the words of it, with `base/funeral.js`, `base/backlash.js` and `base/bier.js` |
| `js/film.js` | the camera: which moments to slow down for comes from what happened, not from a list |
| `js/years.js`, `years.css` | the line of the years, the pages, the fingers |

Tests: `node --test megacity/tests/*.test.mjs`. Nothing in the game itself uses this folder.

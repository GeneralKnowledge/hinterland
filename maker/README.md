# The Maker

An experiment beside Hinterland (Reuben, 29 December 2026): objects nobody wrote down. Nothing in the game uses it yet.

A need comes first ("keep 4 hens where no fox gets in, dry when it rains"). `needs.js` turns it into demands: how much room, how tight,
how high, how dry, how strong. `invent.js` puts together an idea from ways to hold something up, vessels and covers, using first what lies about.
`judge.js` then measures the finished pieces without knowing what they are meant for: what touches what, where the weight goes, what bends,
folds or tips, what grain, water or a fox gets through, where rain falls. A fault goes back to `invent.js`, which corrects the idea (up to five times).
Of the ideas that work one is chosen by the maker's means and habits.

`yard.js` makes the history first and the objects follow. Each year brings wants. Whoever has one looks round the yard: every idle thing is
turned over, stood on end, cut down or put on stones, and measured for the new job. Only when nothing will do is something made, out of old pieces
as far as they go. Things wear, get mended with what is there, are robbed for parts, burnt and left.

| File | Keeps |
| --- | --- |
| `matter.js` | materials, what they cost where, and the large old things that lie about |
| `form.js` | the kinds of piece and their boxes |
| `judge.js` | `Measured`: what a heap of pieces can do |
| `needs.js` | what people want; `ask` (demands), `meets` (does this do?), `tell` (in words) |
| `invent.js` | `invent(need, who)`: the ideas and their correction |
| `yard.js`, `pen.js` | households, years, reuse; pens from walls, boulders and whatever is at hand |
| `draw.js`, `scene.js` | how it looks, with the game's own textures |
| `app.js`, `index.html` | the page |

The past of a thing has the form agreed with `base/tenure.js`: `past: [{ year, by, did, job, why }]`, and `of` for what it was made from.

To try it: `node --test maker/tests/*.test.mjs` (10 s), `node maker/tools/try.mjs 60` (how many needs are met), `node maker/tools/live.mjs 0.35`
(one yard's story), `node maker/tools/page.mjs /tmp/p` (the page, with pictures).

## What it cannot do

- About one need in thirty (8 of 240) finds no answer, mostly heavy animals carried by hand, or two jobs at once.
- About a tenth of a second for each object and 2 to 5 seconds for a yard: to be worked out beforehand or in a helper, never between two pictures.
- No houses, clothes, moving machines, or carts that an animal pulls. No joints but lashing, nails and stacking.
- Nobody in the game can pick these things up or use them yet: `base/held.js` and `base/uses.js` would need to be told where a hand goes.

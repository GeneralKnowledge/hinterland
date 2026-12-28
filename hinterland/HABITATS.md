# Where things live

What makes each kind of place, what grows there, and who belongs in it. `js/habitats.js` finds the places in the ground; the animals ask it with
`g.habitats.near(kind, x, z, r)`. The notes come from the pages at the foot; what is marked * is Claude's own knowledge or choice, not from them.

| Place | What makes it, in life and here | What grows or lies there | Who belongs | Ask for |
| --- | --- | --- | --- | --- |
| **Marsh** | Water comes down to a shallow basin and cannot drain. Here: level ground near a brook, never with one running through; at most one to a square of forest (`fenOf` in `weald/js/shire.js`) | Open pools, wet hollows, tussocks. Reeds in standing water, lilies where it is deeper*, trees that drowned* | Dragonflies and flies in great numbers, frogs*, warblers, water voles, harvest mice; herons* | `marsh`, `reeds`, `pad`, `bank` |
| **Warm marsh** | The same, near the desert (`warm`) | The same | Crocodiles: in the water at night, out to bask from mid-morning, back in the afternoon; on dull days they stay in longer. A male keeps some 60 m of shore, so one or two to a marsh | `marsh`, `bank`, `bask` with `water` |
| **Still lake** | A brook held up in a hollow | Lilies in drifts where it is 0.3 to 2 m deep* | Small fish in shoals, large ones alone, ducks*, dragonflies | `pad`, `bank` |
| **Brook** | Falling water leaves boulders, cobbles, gravel; it runs in riffles and pools | Rounded stones, bare where the water rolls them; moss only on the shaded side of the large ones; reeds at the lip | Trout, kingfishers, herons, mink; dippers and otters on the rocks* | `stream` |
| **Stone in the sun** | Open sky, ground leaning to the midday sun, long grass and gaps to slip into | Bare stone with lichen, moss only round its foot | Lizards, adders* | `bask`, by `sun` |
| **Wood's edge** | Dry earth that is easy to dig, food on one side and cover on the other; never damp ground, never deep in fir | Grass, bushes | Rabbits: from a pair up to about 30 in a warren; foxes* | `burrow`, by `warren` |
| **Old wood** | A great tree dies standing and goes hollow | Dead trunk, stumps of boughs | Bats, owls*, squirrels*, dormice, beetles | `hollow` |
| **Clearing** | Where something came down and let the light in | Grass, flowers, cover all round | Deer; fawns lie hidden in the tall growth* | `glade`, `fallow` |

## Moss

Moss grows where stone stays wet, whichever way that faces: on flat tops, in the lowest half metre, under dripping boughs. Only on a steep face well above the
ground does the side matter, and then it is the one that is in shade in the middle of the day. In this world the midday sun stands over +z (`place()` in
`base/sky.js`), so that side is -z, which is north on the map. Rocks (`base/glsl-folk.js`) and trunks (`base/glsl-green.js`) both go by it, and it can be used to find the way.

## From

[Moss](https://www.naturalnavigator.com/the-library/the-truth-about-moss/) ·
[Lowland fen](https://www.wildlifetrusts.org/node/3150) ·
[Steep cold streams](https://www.mass.gov/info-details/steep-cold-streams) ·
[Reptile rockery](https://www.discoverwildlife.com/garden-advice/how-to/make-things/how-to-make-a-reptile-rockery) ·
[European rabbit](https://mammal.org.uk/british-mammals/european-rabbit) ·
[Nile crocodile](https://ielc.libguides.com/sdzg/factsheets/nile_crocodile/behavior) ·
[Trees' small habitats](https://woodlandtrust.org.uk/trees-woods-and-wildlife/habitats/microhabitats/)

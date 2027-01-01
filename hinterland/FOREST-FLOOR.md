# The forest floor

**One kind of forest: an old wood of oak and beech, in the lowlands of western Europe,** with birch where light has got in and pine on the sand (what stands where: `HABITATS.md`). Those trees were
already here, it is what grew over most of the land the game is modelled on, and it has two floors that look nothing alike a few hundred metres apart. No tropical
growth, no carpets of flowers all year, no mushroom in every view. What is marked * is Claude's own knowledge or choice, not from the pages at the foot.

Nothing is placed by hand. The ground says how thick the wood is, how damp and how steep; `patch()` in `weald/js/grows.js` says whether the soil suits oak, beech or pine;
each tree and each dead trunk is asked what lies about it (`base/understorey.js`).

| Layer | In life | Here |
| --- | --- | --- |
| **Canopy** | Oak lets some light through, beech casts a heavy shade | As it was |
| **Bushes** | Hazel, holly, bramble. Under beech hardly any, except where the canopy breaks; holly stands deep shade | Hazel in light oak wood, bramble thickets in gaps, holly in the dark |
| **Ferns** | Lady fern and others in damp shade. Bracken up to 2 m, on drained ground, never on marsh; rust-red in autumn | Single ferns thick within some 30 m of water, thin elsewhere; bracken in great stands where it is dry and lighter*, and it turns in autumn |
| **Low plants** | Wood sorrel, bluebells, mosses | Sorrel over moss |
| **Moss on the ground** | Leaves that lie for years bury it* | Cushions in every wood, fewer under beech, most where it is damp and under pine. More in spring and summer than once the new leaves are down* |
| **Leaves** | Beech leaves decay slowly and lie thick, and few plants come through | Oak leaves, beech leaves or needles, whichever tree stands there; brighter in autumn |
| **Dead wood** | 50 to 200 m³ on a hectare of old beech wood, three quarters of it lying | Boughs under one large tree in three, trunks with bark, moss and broken stubs. Less than in life, or nobody could walk* |
| **Roots** | Run out along the surface* | On every near tree, 4 to 8 |

**Greener than life.** Reuben found the first floor "maybe a little too brown" (28 December 2026). So the old leaves are greyer than they were, thin moss and seedlings
show between them, and grass and ferns stand in beech woods too, a few. Autumn is still the brown time.

## Mushrooms

| What | Where | When |
| --- | --- | --- |
| Fly agaric | By birch, pine and fir only | Late summer and autumn |
| Boletus, chanterelle | Under oak and beech* | Summer* to autumn |
| Small brown bonnets* | In the leaves | Autumn |
| Honey-brown tufts* | On dead trunks and at the foot of stumps | Autumn |
| Bracket fungus | On dead trunks and stumps | All year |

The year begins with spring. In spring there is only the bracket fungus. `FUNGI` in `base/understorey.js` holds all of it.

## Flowers

Since 29 December 2026 each kind has its own petals, leaves, height and weeks (`FLOWERS` in `base/flowers.js`). The year begins about 20 March and has 96 days.

| What | Where | In life | Days here* |
| --- | --- | --- | --- |
| Windflower | Woods, most where one was cut | March to May | 0 to 12 |
| Primrose | The same, and clearings | One of the first of spring | 0 to 12 |
| Bluebell | Woods, in great stands | April and May | 6 to 19 |
| Red campion | Where some light comes in | May to autumn* | 12 to 48 |
| Foxglove | Cut woods and gaps, up to 2 m in life, 1.2 m here* | June to August* | 19 to 40 |
| Oxeye daisy | Meadows | June to September | 15 to 48 |
| Buttercup, red clover | Meadows | May to summer's end* | 8 to 52 |
| Common knapweed | Meadows | High summer* | 23 to 52 |
| Ribwort plantain, bent grass in ear* | Meadows | Summer* | 10 to 60 |

A freshly cut wood has the most, because what waited in the ground gets light: first white and yellow, then blue, then red. Between the tall grass stands a fine turf, for
whoever kneels. From: [Woodland flowers](https://www.countryfile.com/how-to/food-recipes/foraging-food-recipes/wildlife/trees-plants/woodland-flowers) ·
[Hay meadow flowers](https://www.cumbriawildlifetrust.org.uk/sites/default/files/2018-05/identifying-hay-meadow-flowers-leaflet.pdf) ·
[Oxeye daisy](https://www.wildlifewatch.org.uk/wildlife-explorer/wildflowers/oxeye-daisy)

## Insects

- **Wood ants** heap a dome of needles and twigs, in life over a metre high, where the sun reaches it, with trails leading away. Here on the midday side (+z) of one pine, fir or oak in twenty,
  0.4 to 0.9 m high.
- **Butterflies** keep to glades, rides and spots of sun: brimstone and orange-tip in spring, speckled wood until autumn, fritillaries in summer. Now in `base/butterflies.js`, in meadows too: at most eighteen, by day, not in rain.
- Bees, flies and dragonflies are in `base/bees.js` and `base/small.js`.

## From

[Layers of a wood](https://conservationhandbooks.com/woodlands-introduction/woodland-flora-and-fauna/the-woodland-ecosystem/) ·
[Old oak woods](https://sac.jncc.gov.uk/habitat/H91A0) ·
[Beech wood](https://www.wildlifetrusts.org/node/3161) ·
[Dead wood in unmanaged forests](https://www.nw-fva.de/fileadmin/nwfva/publikationen/pdf/vandekerkhove_2009_when_nature_takes_over.pdf) ·
[Mushrooms](https://woodlandtrust.org.uk/blog/2017/08/types-of-mushroom/) ·
[Autumn fungi](https://www.lancswt.org.uk/node/3001) ·
[Ferns](https://www.countryfile.com/wildlife/trees-plants/guide-to-britains-ferns) ·
[Bracken](https://woodlandtrust.org.uk/trees-woods-and-wildlife/plants/ferns/bracken/) ·
[Wood ants](https://www.discoverwildlife.com/animal-facts/insects-invertebrates/wood-ants-facts) ·
[Woodland butterflies](https://www.forestryengland.uk/woodland-butterfly-guide)

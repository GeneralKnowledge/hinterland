# Caves

What makes a cave, what is in it, and what of that is here. Looks: `base/cavern.js`. Shape and ways: `base/under.js`. The valley's own: `js/caves/`.
The notes come from the pages at the foot; what is marked * is Claude's own knowledge or choice, not from them.

## How they come about, and what of it is here

- **Water makes them, in limestone.** Under the water table it widens a crack to a round tube; once the water runs with air over it, it cuts a slot down through the
  floor. The two together look like a keyhole. Where rivers cut their valley deeper, the water finds a lower way and leaves the old one dry, so levels lie over
  each other. Large rooms are where passages meet, or where a roof has fallen in.
- **The great cave** (`oldRiver` in `js/caves/plan.js`) is laid out like that. The stream falls into a hall, runs down a slot and goes under in a pool nobody can follow it
  into. Ten metres higher is the older, rounder way, dry. A cone of rubble joins them. Three mouths, a camp out of sight of all of them, a white room behind a
  crawl, and four side ways of 0.8 x 0.95 m that only gremlins get through. One of this size in the valley.
- **The small ones** stand where the ground has a level step at the foot of something steep: `tools/caves.mjs` finds 174 such places. 77 are only a shelf of hard rock
  over a softer bed, 41 a den, 32 a crack for the small, 24 a dry room or two. How many of each is a choice*.
- **Stone that water builds.** A drop leaves a little lime where it hangs and where it lands. Stalagmites grow by up to 0.7 mm a year, so a tall one is older than
  any city. They stand in lines because the drops come down along cracks*, and only where it drips: the old level is mostly bare.
- **Light.** Ferns at the mouth, then moss, then a green film, then nothing. How much day reaches each bit of rock is worked out once from what it sees of the doors.
  Past the second bend it is black, and a torch is the only light. Whoever plays lights one by themselves there, in the left hand, if what they hold leaves it free (`dark` in `base/fight.js`).
- **Air** is steady deep inside, cold in winter near a low mouth. Not in the game.
- No sea caves, because there is no sea yet, and no lava caves.

## Who belongs in them

| Place | Who, in life | Ask for |
| --- | --- | --- |
| Shelf of rock | Anybody caught by rain; herds, herdsmen* | `shelter` |
| Den: a mouth about 1.2 m each way, 4 to 5 m deep | A bear in winter, on leaves and earth it has carried in | `den` |
| Dry room | People: shelter, stores, hiding, retreat, burial | `camp` |
| Dark, still room with a high roof | Bats: in winter alone or in clusters of up to 10, rarely 100 | `cave` (its y is the roof) |
| Crack | Gremlins, foxes* | `nook` |
| Hole high in a wall of the great cave: two, over the hall and over the camp | Whoever is small, and wants to see who has come in | `lookout` |
| Stream in the dark | Blind white salamanders in life; nothing here yet | `water` |
| Before the mouth | Whoever is on watch, and signs of who lives there | `mouth` |

`g.caves.near(kind, x, z, r)` gives places, the nearest first: `{ id, kind, x, y, z, yaw, r, dry, wet, dark, hidden, taken, cave, mouth }`. `take(id, who)` says somebody lives there
(false if somebody else does), `leave(id)` that they are gone; neither is saved, so whoever takes one says so again after loading. Most are meant to stay empty.
Who does live there is in `js/caves/dwellers.js`: five dens in the whole valley have a bear, which is `g.vale.wild`'s from spring to autumn and lies curled up inside in winter; bats hang in every
`cave` room and leave it together at sunset (`#leave` in `caves.js`, `Birds.stream` in `base/birds.js`): some 600 from the great cave, about 100 from a small one, and a few stay about (`roost()`).
Those who are sent away (`js/outcasts.js`) may live in a dry cave: about one new fire in three. For `lives/law.js` that is a fire at one of `g.caves.camps()`, the level ground before it; `behind(x, z)` is the cave.
`js/caves/lodgers.js` has where their fire, beds, seats and things are (`quarters`), builds them (`furnish`) and draws them inside, with the people; from outside there is smoke at the mouth, and whoever comes and goes. Bones lie before a den that has a bear.
Nobody inside is seen from outside: the inside is drawn 400 m below. `space(place.cave).at` is where, while the traveller is in it, and otherwise null.

## Going about in one

`Under` answers in the cave's own metres: `floor`, `roof`, `open`, `fits(x, y, z, wide, tall)`, `way(from, to, wide, tall)`, `depth` (how far from the nearest door) and `doors`. The walker stoops
to 1 m; lower than that nobody but the small goes on. Doors are any number, and the cave lies straight under where it seems to be, so one comes out where one is.
Anything that answers the same questions can be walked in: a cellar, a sewer, a warren. The camera, the walker and `Rooms.space()` ask nothing else.

## From

[How caves form](https://environmental-geol.pressbooks.tru.ca/chapter/origin-and-genesis-of-caves/) ·
[What is in them](https://environmental-geol.pressbooks.tru.ca/chapter/karst-caves-cave-contents-and-subterranean-life/) ·
[Mendip caves](https://www2.bgs.ac.uk/mendips/caveskarst/caveform.htm) ·
[Kinds of caves](https://pubs.usgs.gov/gip/7000072/report.pdf) ·
[Climate](https://nckri.org/caves/cave-climates) ·
[Formations](https://www.nps.gov/grba/learn/nature/speleothems-cave-formations.htm) ·
[Rock shelters](https://en.wikipedia.org/wiki/Rock_shelter) ·
[Plants at the entrance](https://bcra.org.uk/cavelife/mendips/life_in_the_entrance.html) ·
[Bear dens](https://acta-zoologica-bulgarica.eu/2023/002717) ·
[Bats in winter](https://pmc.ncbi.nlm.nih.gov/articles/PMC7465407) ·
[People in medieval caves](https://www.perlego.com/book/3541704/caves-and-ritual-in-medieval-europe-ad-5001500-pdf) ·
[Olm](https://en.wikipedia.org/wiki/Olm)

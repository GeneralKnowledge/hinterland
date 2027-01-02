# Animals on four legs

How the bodies and movements of the 20 four-legged kinds are made, what they were measured by, and what was chosen by eye. Birds, fish, squirrels, crocodiles and
the small ones are still stiff parts in `bodies.js`.

| file | what |
| --- | --- |
| `quadrupeds.js` | where the joints of a hoofed, a pawed and a flat-footed animal are, how thick the legs, how a face is put together |
| `menagerie.js` | each kind by its own measures, in heights of its withers; faces in lengths of the head |
| `rig.js` | 30 bones and one closed skin over all the parts; the shader that bends it |
| `fourlegs.js` | how they go, each moment: feet, legs, back, neck, tail, and `manner`, how one differs from the next |
| `doings.js` | what they do with themselves: `doing`, `did`, `long`, `side` on an animal (`DOINGS` lists them) |
| `paces.js` | walk, trot, top speed, how fast they get there; `paceOf(kind, seed)`, `within` caps a mover's change of speed |
| `clods.js` | earth, grass and drops thrown up by each foot; a game switches it on with `stage.hooves` |
| `tools/beasts.mjs` | pictures and films of any kind doing anything; the head of the file says how |

A new kind is one entry in `menagerie.js`, one in `paces.js`, and one in `KINDS` (`bodies.js`: how tall and wide it counts as, from where it is not seen) with its coat.
`Bodies.bone(o, name)` and `Bodies.chin(o)` say where something on it is now: saddles, packs and halters hang on that.

## Rules
- A foot that is down stays where it is. The body goes past over it, and only the legs give. `hinterland/tests/fourlegs.test.mjs` holds every kind to it, on rough ground, up to a gallop.
- Speed decides the gait, through v²/(g · leg): a mouse and a horse change from walk to trot at the same number, not at the same speed.
- What looks like a backward knee behind is the heel (hock); the real knee is up at the belly and points forward. What looks like a knee in front is a wrist; the elbow is up at the chest and points back.
- Thigh and shank turn together, as the tendons of a real leg make them; a wrist folds only while the foot is in the air. That is what plain inverse kinematics leaves out.

- Nothing changes at once. What an animal was at, and how fast, dies away into the new thing (inertialisation); a body told to face another way swings round.
- Whoever drinks or grazes lowers its chest between bent, spread forelegs, one of them forward, for as much as its neck does not reach. A short thick neck (`goes.stiff`) folds less. A test holds
  that no head goes into its body and that the lips touch.

## What was measured, and by whom
| what | used as | source |
| --- | --- | --- |
| deer, gazelles and cats gallop in a circle (rotary), goats, sheep, pigs and horses crosswise (transverse); wolf, dog, fox and brown bear change from one to the other with speed | `goes.gallop` | Biancardi and Minetti 2012, J. Exp. Biol. 215 |
| length of a step 2.4 · Fr^0.34 legs, share of it on the ground 0.52 · Fr^-0.14 | `fourlegs.js` | Alexander's dynamic similarity |
| the change from trot to gallop comes at a speed that goes with mass^0.22, the rhythm with mass^-0.14 | checked against it | Heglund and Taylor 1988, J. Exp. Biol. 138 |
| a bear has no trot: walk under 2 m/s, a running walk to 3, then a canter; forepaws turned inwards, 31° at a walk | `SOLE`, `turnsIn` | Shine and others, grizzly bears |
| wolves and foxes set the hind foot into the print of the fore, all in one line | `goes.line` | wolf.org |
| which foot stands how: whole foot, toes, or tips of the toes | `SOLE`, `PAW`, `HOOF` | Animal Diversity Web |
| a wolf's skull is 239 mm long and 138 wide in males, wide 0.58 of its length; a goat's 187 long, 96 high, 89 wide | how wide and deep the heads are | Government of Nunavut, wolf morphology; Markhoz goats, PMC4052618 |
| a red fox's snout is just over half its skull | `FACE.fox` | PMC7843644 |
| top speeds | `paces.js` | Hirt and others 2017, Nature Ecol. Evol. 1; Garland 1983, J. Zool. 199 |
| greyhounds gain about 10 m/s each second, polo ponies 6; above some 5 m/s power is the limit | `paces.js`, `sped` | Williams and others 2009, Biol. Lett. 5 |
| hunters gain speed 37 % and lose it 72 % quicker than what they hunt | wolf against deer | Wilson and others 2018, Nature 554 |
| a spine shared out over joints, feet placed by speed, 0.3 s from trot to canter | `fourlegs.js` | Coros and others 2011, Locomotion Skills for Simulated Quadrupeds |
| hips and chest as two bouncing balls out of step, the head third | bob and pitch | gamedeveloper.com, Animating four-legged beasts |

## By eye
All proportions of bodies and faces were set by eye from general knowledge of anatomy, not traced from photographs: picture sites could not be reached. The horse alone was drawn over a real one: the outline that scikit-image ships as an example (`data/horse.png`), with lengths of the bones and breadths measured on living horses (share of the height at the withers: croup 1.0, breastbone .53 to .57 above the ground, head .39, neck .54; PMC4343030, table 1; Revista Brasileira de Zootecnia, scielo.br/j/rbz/a/5MSVSPt4fRhmrG7Mh9zsKKC). So were the acceleration of every kind but dog and horse,
how much one animal differs from the next (steps ± 9 %, top speed ± 12 %, one in 500 a fifth quicker), and all the poses in `doings.js`.
Deer and wolves sprint at 61 and 56 km/h (`breath.js`), for five or six seconds: the quicker the sprint, the shorter it had to be for the hunt to stay as it was. People wear a deer down as often as with the old
speeds (six hunts in ten, `base/chase.js`). Wolves kill 0.31 deer a day, by `node hinterland/tools/wild.mjs 24 walks`, and did 0.23 before; it is to stay under 0.4.

## How fast, and how fast by breeding
An ordinary one, the quickest ever measured of its kind, and where from. `paces.js` has both (`PACES`, `FASTEST`); how near one comes to the second is in its strands (`strain.js`). In km/h:

| | ordinary | at most | source |
| --- | --- | --- | --- |
| horse | 48 | 70 | riding horses about 30 mph flat out (horseracingsense.com); Winning Brew, 70.35 over 402 m (Guinness World Records) |
| dog | 41 | 68 | a 25 kg dog 67 (Garland 1983); trained greyhounds 19 m/s (Hudson and others 2012, J. Exp. Biol. 215) |
| wolf | 61 | 67 | 64 (Garland 1983) |
| camel | 40 | 65 | kept up, and in a sprint (scienceinsights.org) |
| donkey | 38 | 48 | 20 to 30 mph (animals.mom.com) |
| mule | 43 | 58 | by eye, between its parents |
| cow | 27 | 40 | 17 and 25 mph (countryfile.com); Pamplona's bulls 25 on the mean over 875 m (sanfermin.com) |
| cat | 40 | 48 | the most is the usual figure; the ordinary one by eye |
| goat | 34 | 45 | wild goats 45 (Garland 1983); the ordinary one by eye |
| sheep | 31 | 43 | bighorns 48 (Garland 1983); both by eye |
| hen | 12 | 14 | 9 mph (biologyinsights.com) |
| pig, ox, ferret, goose | 17, 23, 22, 12 | 27, 31, 27, 14 | pig 17 as often quoted, the rest by eye |

Greyhounds gain 10 m/s each second and polo ponies 6 (Williams and others 2009); bred horses and dogs come near that and ordinary ones stay under it. Speed is handed down weakly in real thoroughbreds (0.12 of what
differs, and 0.05 % a year: Sharman and Wilson 2023, Heredity); here ten generations do what took people centuries. Sprint and staying power go together a little in life (0.47) and against each other here, so that
somebody has to choose.

Slower than in life on purpose: whatever is kept in a yard only trots away from people there, a pack circles whoever it is after, and wild goats keep to 31 to 34 on their rocks.

A horse's mane, forelock and tail are locks of hair of their own (`lock` in `menagerie.js`), not part of its skin. The tail hangs from a thin root and swings like a chain of three weights (`goes.hangs` in `fourlegs.js`): late, a little too far, and now and then flung at a fly. By eye.

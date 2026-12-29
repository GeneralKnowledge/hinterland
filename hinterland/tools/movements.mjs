// What people did with their hands and bodies, and which movement of the game shows it. The list is made in three passes so that it does
// not depend on what somebody happens to think of:
//   1 `written`: what sources of the time name: the trades on the Paris tax roll of 1292, the labours of the months, the tasks of a manor.
//   2 `lives`: for every kind of thing that stands or lies in the game, its life: got, made, moved, used, mended, put away.
//   3 `body`: a person from waking to dying, whatever their trade.
// Behind each stands the movement: its name in base/uses.js, acts.js or crowd.js; with ~ in front a general one that stands in for it; nothing
// where there is none. `node hinterland/tools/movements.mjs` counts them and says when a name is wrong.
// Sources: bencrowder.net/blog/2015/occupations-in-1292-paris, en.wikipedia.org/wiki/Labours_of_the_Months,
// medievalists.net/2024/02/monthly-tasks-medieval-farms and /2024/05/organization-medieval-manor.
import '../tests/hooks.mjs';

export const written = {
  'Trades on the tax roll': `
shoemaker sews a shoe: sew
shoemaker or saddler taps leather on a last: ~tinker
furrier stretches and scrapes a pelt: scrape
maid makes a bed: makesbed
maid scrubs a floor on her knees: scrubs
tailor cuts cloth: snip
tailor sews: sew
barber shaves a man:
barber cuts hair: ~snip
jeweller taps and files small metal: ~tinker
cook turns a spit: turnspit
cook stirs a pot: stir
cook chops and cuts: chops
pastrycook kneads and rolls dough: ~press
old-clothes seller holds up wares: display
mason cuts a stone with mallet and chisel: carves
mason spreads mortar with a trowel: mortars
mason lifts a block and sets it: setsblock
labourer mixes mortar: ~stir
labourer carries a hod of bricks or mortar: hod
carpenter saws a plank: saw
carpenter hews a beam: hews
carpenter planes a board: planes
carpenter drives a peg or nail: hammer
carpenter bores a hole: bores
weaver throws the shuttle at a loom: weaves
chandler dips candles: dip
mercer measures cloth along his arm: measures
cooper drives hoops on a barrel: ~hammer
baker feeds the oven and draws loaves: bake
baker carries a board of loaves: tray
water carrier fills and bears pails: water
scabbard maker, purse maker, glover sew leather: sew
wine seller draws a jug from a cask: draw
wine seller pours: pour
hatter shapes felt over a block: ~rub
saddler stitches: sew
butcher cuts up meat: ~chops
butcher skins: skin
poulterer plucks a bird: plucks
laundress beats and rubs linen: beat
laundress wrings: wring
laundress hangs it up: hang
oil or wine presser turns the screw: press
porter carries a pack: pack
porter carries a sack on the shoulder: sack
porter carries a chest between two: litter
porter pushes a barrow: barrow
fish seller guts a fish: ~whittle
brewer stirs the mash: stir
brewer ladles: ladle
plasterer daubs a wall: daubs
spice seller weighs on scales: weighs
spice seller grinds in a mortar: pounds
smith hammers at the anvil: smith
smith works the bellows: bellows
smith heats iron in the fire: ember
painter paints: paint
doctor feels a pulse or binds a wound: ~tie
roofer thatches: thatch
roofer nails shingles: ~hammer
locksmith files: ~grind
bath keeper pours water over a bather: tossdown
ropemaker walks backwards twisting: ~spin
innkeeper brings mugs to a table: ~tray
tanner lifts hides from a pit: pelt
tanner scrapes: scrape
copyist writes at a desk: writes
sculptor carves: ~whittle
harness maker punches and stitches: sew
bleacher spreads cloth on the grass: ~hang
hay seller forks hay: pitch
cutler grinds a blade on a wheel: ~whet
wood seller splits logs: split
woodcarver whittles: whittle
usurer or trader counts coins: counts
`,
  'The year': `
feasting: munch
sitting by the fire: atrest
digging clay: shovel-dig
spreading muck: pitch
pruning a tree or vine: snip
cutting back a hedge: hedges
picking flowers: ~pick-up
grafting and planting trees: ~plants
flying a hawk:
rowing a boat: rows
haymaking, scythe: mow
haymaking, rake: rake
reaping with a sickle: reap
binding sheaves: bind
threshing: thresh
winnowing: winnow
picking grapes and fruit: apples
treading grapes: treads
ploughing: plough
harrowing: ~pull
sowing broadcast: sow
knocking down acorns for pigs: beat
killing a pig: skin
shearing a sheep: shears
`,
  'The manor': `
measuring land with a rod or rope:
digging a ditch: shovel-dig
clods broken with a mallet: hoe
building a hurdle or wattle: wattles
driving posts: ~stake
mending a cart: hammer
mending a plough: ~hammer
yoking oxen: ~straps
driving oxen: switch
currying a horse: brushes
feeding beasts by hand: scatter
filling a manger: pitch
loading a cart with sheaves: pitch
loading a cart with sacks: ~tossdown
unloading: ~pick-up
carting timber: ~pull
stacking a rick: pitch
milking: milk
making cheese: cheese
churning butter: churn
washing sheep: ~rub
branding or marking a beast:
delivering a calf or lamb:
collecting eggs: basket
keeping accounts with a tally: ~writes
reading out a judgement: crier
carrying a candle or lantern: lantern
dragging a stray beast on a rope: pull
`,
};

// thing: got / made / moved / used / mended / put away
export const lives = {
  sword: `forged at the anvil: smith | quenched in a trough: quenches | ground sharp on a wheel: ~whet | whetted by hand: whet | hilt wrapped with cord: tie | drawn and sheathed: ~weapon-draw | wiped clean: ~scrape | stuck upright in the ground and left: sticks | handed to somebody: ~gives-crate | laid on a grave or table: ~pick-up`,
  'bow and arrow': `stave shaped with a knife: whittle | string tied and strung: tie | arrow shafts planed and feathers bound on: ~tie | drawn and loosed: bow | arrows gathered: ~pick-up | quiver hung on: `,
  shield: `boards nailed: hammer | face painted: paint | strapped on: | carried on the back: ~pack | set down against a wall: `,
  armour: `mail rings closed with pliers: ~tinker | buckled on by another: straps | helmet put on and off: | polished: rub`,
  tools: `head forged: smith | handle shaped: whittle | head wedged on: ~hammer | ground sharp: ~whet | whetted: whet | carried over the shoulder: ~strides | leant on: strides | hung up: hang`,
  barrel: `staves shaved on a bench: shaves | hoops driven: ~hammer | rolled along the ground: rolls | rolled up a plank into a cart: ~rolls | set upright: | tapped with a mallet: ~hammer | jug filled from it: draw | rinsed out: ~swill | small one on the shoulder: ~sack`,
  'sack and grain': `filled with a scoop: ladle | tied: tie | carried: sack | tipped out: tossdown | thrown up to somebody: | measured: ~ladle | ground by hand: grind`,
  'basket, box and chest': `woven: ~wattles | carried on the hip: basket | carried in both arms: armful | carried on the head: onhead | opened and shut: | carried by two: litter | stacked on others: ~pick-up | sold from: display`,
  cart: `wheel spoked and felloes knocked on: ~hammer | tyre shrunk on: | body nailed together: hammer | axle greased: ~rub | beast hitched to it: straps | loaded: pitch | roped down: ~tie | driven: rides | pushed out of mud: bears | wheel changed: | tipped out: `,
  boat: `planked and tarred: ~paint | pushed off: ~bears | rowed: rows | poled: poles | sail hauled up: haul | net cast: toss | net hauled in: haul | net mended: mend | landed fish carried: fish | moored: ~tie`,
  house: `ground dug: shovel-dig | posts raised with ropes by several: hoists | pegged from a ladder: ~hammer | wattle woven: wattles | wall daubed: daubs | stones laid: setsblock | stone or timber hoisted by a wheel or crane: winds | thatched: thatch | whitewashed: paint | ladder carried and set up: | ladder climbed: climbs | door hung: ~hammer | floor swept: sweep | shutters opened: opensshutters | pulled down: hammering`,
  'fire and light': `wood felled: chop-tree | split: split | carried: faggot | fire struck with flint: strikes | blown on: blowsfire | ember brought: ember | poked: ~stir | torch lit: | candle snuffed: | ash carried out: ~buckets`,
  'pot and kitchen': `pot thrown on a wheel: throws | pot hung over the fire: | water poured in: tossdown | vegetables cut in: ~chops  | stirred: stir | tasted from the spoon: sup | ladled into bowls: ladle | bowls brought to a table and set down: dinner | drink poured: pour | bread broken: bread | eaten: munch | table wiped: ~rub | dishes washed: swill`,
  'cloth and clothes': `wool sheared: shears | carded: cards | spun: spin | woven: weaves | fulled by treading: treads | dyed in a vat: dip | cut: snip | sewn: sew | knitted: knit | washed: washing | hung out: hang | folded: | put on, taken off: ~dresses `,
  'crops and garden': `ground broken: hoe | furrow ploughed: plough | seed scattered: sow | seedling set in a hole and earth pressed round it: plants | beans poled: ~tie | weeded by hand: greens | watered: tossdown | roots pulled: ~greens | cut: reap | carried home: sheaf | fruit from a ladder: | stored in the loft: ~pitch`,
  'horse, ox and donkey': `caught and haltered: ~pull | saddled: straps | pack tied on: ~tie | hitched or yoked: straps | hoof lifted and shod: shoes | mounted: | ridden: rides | led: pull | brushed: brushes | watered: ~water | unharnessed: ~straps `,
  book: `ruled and written: writes | read at a desk: | carried: ~armful | bound: sew`,
  coffin: `planks nailed: hammer | the dead washed and wrapped: | body laid in: ~setsdown | lid nailed down: hammer | carried on six shoulders: ~litter | lowered on ropes: lowers | earth thrown in: shovel-dig`,
  'beds, benches and tables': `made: saw | carried by two: | bed made: makesbed | sat down on anywhere: atrest | table laid: ~dinner | trestles put away: `,
  'bell, drum and pipe': `bell rung: bell | drum beaten: drumming | pipe played: | fiddle or lute played: ~guitar-playing | danced to: ~dance-simple`,
  'game and hide': `snare set: cord | beast skinned: skin | meat hung: hang | smoked and salted: salt | hide scraped: scrape | hide worn as mask: mask`,
};

export const body = `
wakes and sits up in bed: ~getsup
stretches and yawns: yawns 
washes face and hands: ~scoop
combs hair: 
dresses: dresses 
relieves himself:
eats standing: munch
drinks: drink
greets with a raised hand: greeting
bows or kneels to a lord: pray
shakes hands on a bargain: shakeshands
hugs: hugs
kisses:
carries a child: carrieschild
rocks or feeds a baby: rocks
holds a child's hand:
talks with hands: talks
argues: argues
laughs: laughs
weeps: weeps
whispers in an ear: whispers
points the way: points 
begs: beg
counts and pays: ~interact
picks a pocket: ~interact
picks up something: pick-up
opens a door: ~interact
climbs over a fence: ~climbs
crawls: crawls
swims:
sits down and gets up: sits
sleeps: sleeping
snores or nods off at a table:
warms hands at a fire: warmshands
leans on a wall or stick: ~leans
prays: pray
crosses himself: crosses
dances: ~dance-simple
throws dice: throwsdice
arm-wrestles: armwrestles
fights with fists: cuffs
is sick: issick 
limps on a crutch: ~hurt
is washed and bandaged: ~tie
gives birth, helped by others:
dies: sinks
is carried: lifts
is mourned: weeps
shivers in the cold: shivers
shields the eyes from the sun: shadeseyes
runs with a load: ~armful
scratches, wipes the brow: scratches
`;

const { USES } = await import('base/uses.js'),
  { ACTS } = await import('base/acts.js'),
  { MEDLEYS } = await import('base/medleys.js'),
  { Moves } = await import('base/moves.js'),
  { KINDS } = await import('base/takes-data.js'),
  moves = new Moves(),
  OTHER = new Set([
    'bow',
    'drags',
    'lifts',
    'bears',
    'crawls',
    'sits',
    'hurt',
    'talks',
    'argues',
    'laughs',
    'weeps',
    'shivers',
    'talk',
  ]);
export const known = n =>
  n in USES || n in ACTS || n in MEDLEYS || n in KINDS || moves.has(n) || OTHER.has(n);
// Every line of the list: { pass, of, what, by: the movement or '', state: 'own' | 'general' | 'none' }.
export function all() {
  const l = [],
    add = (pass, of, text) => {
      const i = text.lastIndexOf(':'),
        what = text.slice(0, i).trim(),
        by = text.slice(i + 1).trim();
      l.push({
        pass,
        of,
        what,
        by: by.replace('~', ''),
        state: !by ? 'none' : by[0] === '~' ? 'general' : 'own',
      });
    },
    lines = s => s.split('\n').filter(x => x.trim());
  for (const [of, s] of Object.entries(written)) for (const x of lines(s)) add('written', of, x);
  for (const [of, s] of Object.entries(lives)) for (const x of s.split('|')) add('lives', of, x);
  for (const x of lines(body)) add('body', 'a person', x);
  return l;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const l = all(),
    wrong = l.filter(x => x.by && !known(x.by));
  for (const x of wrong) console.log(`no such movement: ${x.by} (${x.what})`);
  for (const pass of ['written', 'lives', 'body']) {
    const m = l.filter(x => x.pass === pass),
      n = s => m.filter(x => x.state === s).length;
    console.log(`${pass}: ${m.length}, own ${n('own')}, general ${n('general')}, none ${n('none')}`);
  }
  if (process.argv[2])
    for (const x of l.filter(x => x.state === process.argv[2]))
      console.log(`  ${x.of}: ${x.what}${x.by && ' ~' + x.by}`);
  process.exitCode = wrong.length ? 1 : 0;
}

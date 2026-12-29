// Writes the prompts of the big run, music/prompts/big-run.yaml, for JewGrass's kaggle/plan.py:  node hinterland/tools/prompts.mjs
// Every line below is one song: name | M or m, major or minor | how it goes (SHAPES) | what plays and what it is like.
// Key, tempo, metre and length are dealt out so that the songs of one place are spread over all of them. Only START and END are shared.
// Not in a prompt: words that made hiss in JewGrass's songs (rain, tape, radio, noise, texture, ambience, whistle), and tempo or key, which have fields of their own.
import fs from 'node:fs';

// Reuben on the twelve tests, 29 December 2026: too much like normal music, and it should be old-fashioned and folksy, and really gentle. So: old instruments,
// one or two players, old tunes, and no string pads, guitars or pianos.
const START = place =>
    place === 'desert'
      ? 'traditional medieval middle eastern folk instrumental'
      : place === 'city'
        ? 'old medieval and renaissance instrumental'
        : 'traditional medieval folk instrumental',
  END =
    'old modal melody, played plainly and very quietly on old handmade instruments, sparse, intimate, very soft dynamics, no drums, no percussion, warm blended mix';
const SHAPES = {
  arc: ['Intro - sparse', 'Main Theme - quiet', 'Variation - a little fuller', 'Main Theme - quiet', 'Outro - fading'], // prettier-ignore
  still: ['Intro - very quiet', 'Main Theme - long held notes', 'Outro - very quiet'],
  talk: ['Main Theme - first instrument alone', 'Main Theme - second instrument answers', 'Interlude - both together', 'Outro - first instrument alone'], // prettier-ignore
  song: [
    'Main Theme - simple tune',
    'Interlude - sparse',
    'Main Theme - simple tune',
    'Outro - gentle ending',
  ],
  drift: [
    'Intro - one note at a time',
    'Interlude - slowly changing',
    'Interlude - almost nothing',
    'Outro - fading',
  ],
};
const KEYS = {
    M: ['D major', 'F major', 'Bb major', 'G major', 'E major', 'Eb major', 'A major', 'C major', 'Ab major'],
    m: ['E minor', 'G minor', 'B minor', 'D minor', 'C minor', 'F# minor', 'A minor', 'F minor', 'C# minor'],
  },
  // metre and tempos that suit it; still and drifting songs take the slow end
  TIMES = { slow: [['4', 60], ['3', 63], ['4', 66], ['6', 69]], easy: [['3', 72], ['4', 78], ['6', 84], ['4', 70], ['3', 80], ['4', 86]] }, // prettier-ignore
  LONG = [180, 160, 200, 170, 220, 190, 150, 210];

const SONGS = {
  woods: `
harp-moss | M | drift | solo celtic harp, single notes left to ring, soft moss under old oaks, hushed and tender
flute-birches | M | song | wooden flute with a light harp beneath, simple folk tune, sun between birch trees, easy and glad
bassviol-roots | m | still | solo bass viol, low long notes, great roots and deep shade, grave but comforting
vielle-ferns | m | arc | solo vielle, medieval fiddle, over a faint fiddle drone, slow winding melody, ferns after a storm has gone, thoughtful
recorders-three | M | talk | three wooden recorders in slow harmony, close and round, a clearing at noon, innocent
lute-harp-dusk | m | talk | lute and harp answering each other, sparse and slow, trees at dusk, a little secretive
psaltery-frost | m | drift | bowed psaltery, thin silver notes far apart, frost on branches, cold and lovely
fiddles-canopy | M | still | small group of viols and fiddles, very long quiet chords, light high in the leaves, weightless
dulcimer-acorns | M | song | soft hammered dulcimer alone, small round tune, autumn leaves and acorns, playful but quiet
alto-flute-mist | m | drift | low alto flute alone, breathy long phrases with silences, mist between trunks, mysterious
fiddle-oldtune | m | song | one fiddle played very softly, an old lullaby without words, a lonely hut among trees, homesick
gittern-path | M | arc | plucked gittern, gentle turning pattern, a narrow path under leaves, relaxed
violas-winter | m | still | viola da gamba duo, slow plain chords, snow on a silent wood, austere and calm
harp-bassviol-spring | M | talk | harp and bass viol duet, a tune that opens slowly, first green leaves, hopeful
reedpipe-owl | m | song | low chalumeau reed pipe alone, dark round tone, slow night tune, an owl somewhere, dreamy
lyre-dew | M | arc | soft plucked lyre and faint viol drone, small falling patterns, dew at sunrise, curious
choir-pines | m | still | small wordless choir humming very softly, slow chords, tall pines like pillars, reverent
lute-hunter | m | song | solo lute, sober slow tune, footsteps on needles, patient and watchful
wireharp-fireflies | M | drift | plucked wire harp and harp, tiny notes far apart, fireflies at night, full of wonder
reed-stag | M | arc | gentle soft reed pipe over soft low viols, noble slow melody, a stag at the edge of the trees, proud and still`,
  village: `
lute-bread | M | song | renaissance lute, cheerful small tune played softly, bread in the oven, cosy
fiddle-harvest | M | arc | soft fiddle and gittern, slow harvest song, carts coming home, tired and happy
hurdygurdy-green | m | still | very soft hurdy-gurdy drone with a slow recorder tune, the green at evening, old as the hills
harp-cradle | M | song | solo harp lullaby, rocking and simple, a child falling asleep, loving
recorder-children | M | talk | two small wooden recorders chasing each other gently, children by the well, light and sweet
cittern-wash | M | arc | plucked cittern and low bass viol, lilting tune, washing on the line, breezy
bassviol-widow | m | song | solo bass viol, plain sorrowful tune, an empty chair by the hearth, dignified
dulcimer-snow | m | drift | hammered dulcimer, few slow notes, snow on thatched roofs, silent and snug
gittern-porch | M | song | gittern alone, unhurried and warm, sitting on a doorstep, content
flute-geese | M | arc | wooden flute over plucked strings, wandering little tune, geese on the pond, amused
psaltery-chapel | m | still | plucked psaltery and faint organ, slow chant-like tune, a small wooden chapel, humble
vielle-lantern | m | talk | vielle and lute taking turns, soft evening talk, one lantern in a window, intimate
accordion-old | M | arc | very soft small reed organ, slow old round dance, old couple dancing in a kitchen, fond
harp-lute-may | M | talk | harp and lute together, graceful dance played slowly, May blossom, shy and glad
reedpipe-smith | m | song | low chalumeau reed pipe and plucked bass viol, steady calm tune, the smithy after work, earthy
fiddles-hearth | M | still | small group of viols and fiddles with mutes, close slow chords, glowing embers, safe
fiddle-farewell | m | arc | solo fiddle, slow farewell tune, someone leaving at dawn, tender and sad
lyre-kitchen | M | drift | soft plucked lyre and harp, scattered little notes, herbs drying from the beams, dreamy
recorder-shepherd | m | song | solo alto recorder, shepherd tune with long rests, sheep on the hill above, solitary
gittern-bassviol-table | M | talk | gittern and bass viol in quiet conversation, supper at a long table, friendly`,
  river: `
harp-source | M | arc | flowing harp in small waves, a spring among stones, fresh and delicate
fiddles-lake | M | still | consort of viols, broad quiet chords, a wide lake without wind, serene
bassviol-ferry | m | song | bass viol over slow plucked lute, a ferryman's tune, crossing in fog, patient
flute-reeds | m | drift | low wooden flute, long notes and silences, reeds along the bank, lonely
gittern-current | M | arc | gittern in constant soft arpeggios, easy current in the sun, carefree
viols-tide | m | still | viola da gamba consort, chords that swell and sink like a tide, grey sea shore, solemn
harp-flute-otter | M | talk | harp and wooden flute, quick little turns kept very quiet, otters playing, merry
lyre-felt | M | drift | bowed lyre, single notes over still water, evening, intimate
lyre-pebbles | M | arc | plucked lyre and harp patterns, pebbles under clear shallow water, sparkling but soft
choir-sea | m | still | distant wordless women's choir, slow open chords, the sea at night, vast
vielle-bridge | M | song | solo vielle, medieval fiddle, simple singing tune, leaning on a stone bridge, at peace
dulcimer-mill | M | song | hammered dulcimer, turning round and round, a water mill in the distance, cheerful and drowsy
wireharp-ice | m | drift | wire harp and a high bowed lyre, thin ice at the edge of a pond, fragile
reed-heron | m | arc | solo soft reed pipe over a low string drone, a heron standing in the shallows, watchful
lute-angler | M | song | solo lute, lazy little tune, fishing all afternoon, unbothered
bassviol-harp-deep | m | talk | bass viol and harp, dark slow water under trees, deep and wistful
fiddles-dawn | M | arc | fiddles that enter one by one, first light on the water, quietly hopeful
reedpipe-boat | M | song | soft low chalumeau reed pipe and gittern, rocking boat tune, moored for the night, sleepy
psaltery-drops | m | drift | plucked psaltery, drops falling from oars, wide pauses, meditative
fiddle-shore | m | song | soft fiddle, slow sea song without words, nets drying on the shore, longing`,
  city: `
organ-morning | M | arc | small quiet pipe organ, simple warm chords, morning light through coloured glass, hopeful and calm
lute-courtyard | M | song | solo renaissance lute, elegant slow dance, a fountain in a courtyard, refined
viols-lament | m | arc | viola da gamba consort, slow lament, a royal tomb, noble grief
clavichord-study | m | song | very soft clavichord, small intimate piece, a scholar by candlelight, absorbed
choir-vespers | m | still | small choir without words, slow plainchant, evening in a cathedral, holy and distant
recorders-court | M | talk | recorder quartet, polite old dance played slowly, painted ceilings, courteous
harp-tower | M | drift | solo harp, few high notes, looking down from a tower at night, lonely and proud
bassviol-lanes | m | song | solo bass viol, slow walking tune, narrow lanes after the crowds have gone, weary
lute-viol-tavern | M | talk | lute and viol, soft friendly tune heard through a tavern wall, warm company
gittern-market | M | arc | gittern, light picked pattern, an early market being set up, busy but gentle
fiddles-snow | m | still | muted viols, long pale chords, snow falling on roofs and spires, hushed
dulcimer-clock | m | song | soft hammered dulcimer, small ticking pattern and slow tune, an old clockmaker, curious
organ-night | m | drift | faint organ, single held notes, an empty church at midnight, awed
fiddle-beggar | m | song | lone soft fiddle, a poor musician's tune, cold steps of a church, touching
harp-viols-wedding | M | arc | harp with viola da gamba, stately and tender, a wedding procession long ago, loving
reed-gardens | M | song | soft reed pipe and lute, graceful melody, walled gardens in bloom, sunny and polite
psaltery-monks | m | still | plucked psaltery and low humming men's voices, monks copying books, focused
recorder-roofs | M | drift | solo recorder, free slow phrases, swallows above the roofs, airy
vielle-letters | m | talk | vielle and lute, unspoken love, a letter read by a window, yearning
wireharp-toymaker | M | song | plucked wire harp like a small music box, slow old round dance, a toymaker's window, charming`,
  road: `
gittern-morning | M | arc | fingerplucked gittern, steady easy pattern, setting out at sunrise, light-hearted
fiddle-gittern-miles | M | talk | soft fiddle and gittern, open folk tune, long gentle hills, free
flute-larks | M | song | wooden flute and lute, rising little phrases, larks over a field, glad
lute-dust | m | song | solo lute, plain walking tune, dry dust and a long way still, steady
bassviol-crossroads | m | drift | solo bass viol, questioning phrases with pauses, an old stone at a crossroads, uncertain
cittern-pedlar | M | song | cittern and recorder, jaunty tune played very quietly, a pedlar with a pack, good-humoured
fiddles-horizon | M | still | soft bowed fiddles, slow open chords, plains to the horizon, spacious
vielle-gittern-late | m | talk | vielle and gittern, long shadows on the way home, reflective
harp-wayside | M | arc | harp with a faint fiddle drone, resting by a wayside shrine, thankful
recorder-pilgrim | m | song | alto recorder, chant-like walking melody, pilgrims far ahead, devout
dulcimer-wheels | M | arc | soft hammered dulcimer over bass viol, rolling pattern, cart wheels turning, drowsy
reedpipe-evening | m | song | low chalumeau reed pipe and lute, tune for the last mile, smoke from an inn, weary and warm
fiddle-moor | m | drift | lone fiddle, bare long notes, wind over a high moor, desolate but beautiful
gittern-stars | m | still | sparse gittern and low drone, sleeping under stars beside the way, quiet wonder
harp-flute-orchard | M | talk | harp and wooden flute, orchards in blossom on both sides, sweet
psaltery-milestones | M | song | plucked psaltery, simple repeating tune, counting milestones, patient and mild
viols-exile | m | arc | two viola da gamba, slow sad march-like tune without any beat, leaving home for ever, dignified
reed-valley | M | arc | soft reed pipe over a soft fiddle drone, melody that opens like a view, a valley from the pass, moved
lyre-puddles | M | drift | plucked lyre and soft gittern, puddles full of sky, idle and fresh
lute-fiddle-return | M | talk | lute and soft fiddle, familiar tune, seeing one's own chimney again, heartfelt`,
  desert: `
oud-well | m | song | solo oud, slow winding melody, an old well in the shade, ancient and calm
ney-dunes | m | drift | low reed flute, long bending notes with silences, endless dunes, solitary
qanun-stars | m | arc | plucked qanun, soft falling patterns, a sky full of stars, enchanted
fiddles-heat | m | still | low viols, one slowly shifting chord, heat at midday, motionless
oud-bassviol-caravan | m | talk | oud and bass viol, slow swaying tune, a caravan far away, stately
harp-oasis | M | arc | harp and faint reed flute, water and palm leaves, relief, gentle
santur-lamps | m | song | very soft santur, delicate tune, oil lamps in a courtyard, intimate
rebab-ruins | m | song | rebab, bowed and plaintive, broken pillars in the sand, forgotten kings
choir-temple | m | still | low wordless voices, slow bare chords, a buried temple, sacred
oud-market | M | song | oud and light plucked strings, easy friendly tune, spices and awnings, at leisure
ney-dawn | M | arc | reed flute over a soft fiddle drone, slow sunrise over sand, tender
qanun-harp-pool | M | drift | qanun and harp, scattered notes, moon in a still pool, dreamlike
bassviol-bones | m | drift | solo bass viol, very low and sparse, white bones by the way, bleak and quiet
oud-lullaby | m | song | solo oud lullaby, tents at night, a mother humming, close and warm
santur-ney-wind | m | talk | santur and reed flute, wind drawing lines in the sand, wandering
fiddles-dusk | M | still | soft bowed fiddles, sky turning violet, cool air at last, peaceful
rebab-oud-elders | m | talk | rebab and oud, slow old story told by a fire, wise
lyre-salt | M | drift | plucked lyre alone, few round notes, white salt flats, empty and strange
qanun-gardens | M | arc | qanun with low viols, a walled garden behind mud walls, delighted
bassviol-ney-farewell | m | arc | bass viol and reed flute, slow parting, tracks being covered by sand, resigned`,
};

const out = [
  '# Written by hinterland/tools/prompts.mjs: change it there. The big run of songs for Hinterland, for JewGrass kaggle/plan.py.',
  'tracks:',
];
let at = 0;
for (const [place, text] of Object.entries(SONGS)) {
  const next = { M: at, m: at, slow: at, easy: at }; // every place begins elsewhere in the lists
  for (const [i, line] of text.trim().split('\n').entries()) {
    const [name, mode, shape, what] = line.split('|').map(s => s.trim()),
      deal = (list, k) => list[next[k]++ % list.length],
      pace = shape === 'still' || shape === 'drift' ? 'slow' : 'easy',
      [metre, bpm] = deal(TIMES[pace], pace);
    out.push(
      `  - slug: hinterland-${place}-${name}`,
      `    title: ${JSON.stringify(what.split(',').at(-2).trim())}`,
      '    status: generate',
      `    seconds: ${LONG[(i * 3 + at) % LONG.length]}`,
      `    bpm: ${bpm}`,
      `    key: ${deal(KEYS[mode], mode)}`,
      `    timesig: "${metre}"`,
      `    caption: ${JSON.stringify(`${START(place)}, ${what}, ${END}`)}`,
      '    lyrics: |',
      '      [Instrumental]',
      ...SHAPES[shape].map(s => `      [${s}]`),
    );
  }
  at++;
}
fs.writeFileSync(new URL('../music/prompts/big-run.yaml', import.meta.url), out.join('\n') + '\n');

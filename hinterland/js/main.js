// Hinterland: every land there is so far, on one map that can be walked across. What every game shares is in base/. The lands are the
// four games' own (desert/, ashlar/, valley/, weald/). This file only puts the game together: each part in game/ is a function that is given
// `g`, the one object they all share, and adds to it what the others may use. README.md says which part keeps what.
// First of all: it tells the four games where each of them lies, before any of them is loaded.
import { shares, reach, ERG, ASHLAR, VERDURE, WEALD, CITIES } from './lands.js';
import { Vector2 } from 'base/vendor/three.module.min.js';
import { Stage } from 'base/stage.js';
import { Walker } from 'base/walker.js';
import { Prints } from 'base/prints.js';
import { Scatter } from 'base/scatter.js';
import { heaven } from 'base/climate.js';
import { living } from './living.js';
import { Countryfolk } from './countryfolk.js';
import { Sound } from 'base/sound.js';
import { Traveller } from 'base/traveller.js';
import { Follow } from 'base/follow.js';
import { WIND } from 'base/dunes.js';
import { Ways } from 'base/ways.js';
import { greenery } from 'base/plants.js';
import { Bench } from 'base/bench.js';
import { Tour } from 'base/tour.js';
import { Moves } from 'base/moves.js';
import { bearing } from 'base/world.js';
import { Standing } from 'base/standing.js';
import { Ledger } from 'base/ledger.js';
import { builtNear } from 'desert/js/world.js';
import { waysNear } from 'ashlar/js/land.js';
import { Ruts } from './ruts.js';
import { sample, out, water, linkWays, home } from './map.js';
import { cities } from './cities.js';
import { Paving } from './paving.js';
import { tidy } from './steading.js';
import { swept } from './crossings.js';
import { swept as walled } from './schoolplots.js';
import { ground as cover, FOOT } from './shade.js';
import { tell } from 'base/surely.js';
import { forest, growing, floorOf } from './grows.js';
import { loneNear, hallowed } from './lone.js';
import * as atlas from './atlas.js';
import { Air } from './air.js';
import { POWERS } from './powers.js';
import { OwnRoom } from './ownroom.js';
import { Wants } from './wants.js';
import { Craft } from './craft.js';
import { Traps } from './traps.js';
import { Angling } from './angling.js';
import { Skins } from './skins.js';
import { Hound } from './hound.js';
import { Breeding } from './breeding.js';
import { Riding } from './horses.js';
import { Evening } from './evening.js';
import { Journal } from './journal.js';
import { Artists } from './artists.js';
import { Gallery } from './gallery.js';
import { PaperMaps } from './papermaps.js';
import { Bounties } from './bounties.js';
import { Brothers } from './brothers.js';
import { Lying } from './lying.js';
import { Salvage } from './salvage.js';
import { Crows } from './crows.js';
import { Starlings } from './starlings.js';
import { Hawks } from './hawks.js';
import { CityPets } from './pets.js';
import { Shore } from './shore.js';
import { Roosts } from './roosts.js';
import { Songbirds } from './songbirds.js';
import { Pigeons } from './pigeons.js';
import { Offices } from './offices.js';
import { Letters } from './letters.js';
import { Till } from './till.js';
import { Journeys } from './journeys.js';
import { Herons } from './herons.js';
import { Colonies } from './marmots.js';
import { Shoreseals, lain } from './seals.js';
import { Blackbirds } from './nests.js';
import { Treetops } from './treetops.js';
import { Underwater } from './underwater.js';
import { Sandgrouse } from './sandgrouse.js';
import { Goats } from './ibex.js';
import { Vultures } from './vultures.js';
import { Waterfowl } from './waterfowl.js';
import { BeaverPlace } from './beavers/place.js';
import { Finds } from './finds.js';
import { Errands } from './errands.js';
import { Life } from './life.js';
import { Cult } from './hollow/cult.js';
import { Friends } from './friends.js';
import { Cinema } from './cinema.js';
import { START, stops, scenes, tour, anywhere } from './visit.js';
import { fresh } from './game/state.js';
import { join } from './game/join.js';
import { country, FAR } from './game/country.js';
import { Cabinet } from './cabinet.js';
import { Smalls } from './wilds.js';
import { Fishes } from './shoals.js';
import { Foragers } from './rovers.js';
import { Keeping } from './keeping.js';
import { indoors } from './indoors.js';
import { hiding } from './hiding.js';
import { Snow } from './snow.js';
import { Ice } from './ice.js';
import { Haulage } from './haulage.js';
import { Hives } from './bees.js';
import { butterfliesOf } from './butterflies.js';
import { Paths } from './paths.js';
import { Healing } from './healer.js';
import { Surgeons } from './surgeons.js';
import { Sores } from './sores.js';
import { Creed } from './creed.js';
import { Following } from './following.js';
import { Along } from './along.js';
import { Churchyard } from './churchyard.js';
import { FeastDay } from './feastday.js';
import { Fields } from './fields.js';
import { Fallen } from './fallen.js';
import { Clearing } from './clearing.js';
import { Wayside } from './wayside.js';
import { walking } from './game/walking.js';
import { taking } from './game/taking.js';
import { beaten } from './game/beaten.js';
import { frame } from './game/frame.js';
import { hearing } from './game/hearing.js';
import { tunes } from './game/tunes.js';
import { going } from './game/going.js';
import { having } from './game/having.js';
import { Quarry } from './quarry.js';
import { Hunts } from './hunts.js';
import { Drives } from './drives.js';
import { inn } from './game/inn.js';
import { Lantern } from './lantern.js';
import { menu } from './game/menu.js';
import { facing } from './game/facing.js';
import { pages } from './game/pages.js';
import { news } from './game/news.js';
import { Wild } from './wild.js';
import { Watch } from './watch.js';
import { Law } from './law.js';
import { Thieving } from './thieving.js';
import { Waifs } from './waifs.js';
import { Corners } from './corners.js';
import { Company } from './guild.js';
import { Outcasts } from './outcasts.js';
import { Teach } from './game/teach.js';
import { ARMS } from 'base/arms.js';
import { saving } from './game/saving.js';
import { Sea, uniforms as shored } from './sea.js';
import { fetched } from 'base/shapes.js';

// ------------------------------------------------------------------ the traveller, the ground and the sky
// The places of the short automatic test: one of each kind there is, and the heaviest.
const MAIN =
  /^(The lake, where|Through the trav|Running from the forest|The lads|A fisherman|A marsh|A worked wood|An oasis|The mountains, from the forest|Running into the storm|Meridian, (the market|the street|inside the tavern)|Hartholm, (before the gate|the market|before the ruler|the smithy|inside the cath)|A farm that|Somebody who has lost a key|People of the wild: one of them has not|Homesteads by|A garden behind|A landlord|Hartholm at night|The high fall|A cave where|Oxlow|Underbough|Deep in the forest|Birchholt|Ashcote|Roughstead|A lake in the forest|Above Hartholm|The healer|Where people have just|Zestor)/;

// Where the automatic test goes if the page has no list of its own (base/asked.js): what is to be found out as this version is made.
const ASKS = {
  id: '2026-12-29 houses, sound and jolts',
  say: 'How the cities run, where it jolts, and whether the sound holds.',
  stops: [
    { name: 'The lake, where the roads part', closely: true },
    { name: 'Running from the forest into the sand', closely: true },
    { name: 'Meridian, the street inside the gate', closely: true, seconds: 10 },
    { name: 'Meridian, the market', closely: true, seconds: 10 },
    { name: 'Hartholm, before the gate', closely: true, seconds: 10 },
    { name: 'Hartholm, the market', closely: true, seconds: 10 },
    { name: 'Homesteads by the road', closely: true },
    { name: 'The high fall', closely: true },
    { name: 'A marsh', closely: true },
  ],
};

const st = fresh();
// what the feet and the money of the cities have made of their ground
const paving = new Paving(
  CITIES.map(c => cities[c.id]),
  {
    of: i => {
      const c = window.game?.cities[i];
      return (
        c && {
          fabric: c.quarter?.fabric,
          ease: (c.trade?.node?.[CITIES[i].id] && c.trade.purses?.ease(c.trade.node[CITIES[i].id])) || 1,
        }
      );
    },
  },
);
const stage = new Stage(document.getElementById('view'), {
    sample,
    out,
    wind: WIND,
    land: cover,
    tall: 1500,
    torch: true,
    foot: FOOT,
    dust: [0.5, 0.55, 0.58],
    haze: 0.009,
    gain: 1.8,
    moss: 'mixed',
    uniforms: {
      uPave: { value: CITIES.map(() => new Vector2()) },
      tPave: { value: paving.picture },
      ...Ways.uniforms(),
      ...shored,
      ...greenery({ snow: 900, litter: true }),
    },
  }),
  { eye, U, sky } = stage;
U.uBreeze.value.set(WIND[0], WIND[1], 0.5, 0);
stage.before.push(() => CITIES.forEach((c, i) => U.uPave.value[i].set(c.x - eye.x, c.z - eye.z)));
if (!window.BASE_TEST) stage.onSure = said => setTimeout(() => tell(stage.renderer, said), 6000);
stage.before.push(() => paving.update(st.seed, window.BASE_TEST ? 1e9 : 3));
const sound = new Sound(),
  body = new Walker(st),
  prints = new Prints(stage),
  scatter = Object.assign(new Scatter(stage, sample, out), {
    bare: (x, z) =>
      CITIES.some(c => Math.hypot(c.x - x, c.z - z) < 345 && cities[c.id].outside(x - c.x, z - c.z) < 20) ||
      tidy(x, z) ||
      swept(x, z, 3) ||
      walled(x, z, 3) ||
      loneNear(x, z, 10).length > 0 ||
      hallowed(x, z) ||
      lain(x, z),
  }),
  plants = growing(stage),
  grove = forest(stage, FAR[0]),
  ways = new Ways(stage, (x, z, r) => {
    const w = shares(x, z),
      l = linkWays(x, z, r);
    return w[ERG] > 0.99 || w[VERDURE] > 0.99 ? l : w[ASHLAR] > 0 ? waysNear(x, z, r).concat(l) : l;
  });
stage.moves ??= new Moves();
// Everybody has clothes of their own (base/clothes.js), light ones where the sun is strong.
stage.clothes = (p, { x, z }) => {
  const w = shares(x, z);
  return { warm: w[ERG] + 0.7 * w[ASHLAR] - 0.35 * w[WEALD] };
};
const one = new Traveller(stage),
  camera = new Follow(eye);
stage.body = one.mesh;
stage.put(one.mesh, {
  get x() {
    return one.home.x;
  },
  get y() {
    return one.home.y;
  },
  get z() {
    return one.home.z;
  },
}); // higher than the ground, in a saddle
const air = new Air(stage, sound, body, {
  wind: WIND,
  // the tallest thing near by, for lightning
  tall: (x, z) =>
    g.old.on
      ? builtNear(eye.x, eye.z, 1800)
          .filter(b => ['needle', 'temple', 'ring', 'blades'].includes(b.type))
          .find(b => Math.hypot(b.x - x, b.z - z) < 700)
      : [...g.sands.ruined.values()].map(e => e.d).find(d => Math.hypot(d.x - x, d.z - z) < 500),
  // how much wood there is overhead
  under: (x, z) => {
    sample(x, z);
    return Math.abs(out.rock) < 0.2 ? Math.max(0, out.hue) * 0.85 : 0;
  },
});

const g = {
  st,
  stage,
  eye,
  U,
  sky,
  sound,
  body,
  one,
  camera,
  prints,
  scatter,
  plants,
  grove,
  ways,
  air,
  weather: air.weather,
  skies: air.skies,
  sample,
  out, // what the last sample() found there besides the height
  water,
  // How it is where the traveller is, each moving slowly to what it should be: inside a room, sitting, under trees; and how long since
  // somebody turned their head.
  look: { inside: 0, sit: 0, low: 0.78, shade: 0, since: 9 },
  standing: (bearing.of = new Standing(POWERS, st)),
  ledger: new Ledger(st.book),
  date: () => st.era + st.T,
  forested: (x, z) => shares(x, z)[WEALD] > 0.9,
  facing: () => (st.first ? st.yaw : one.yaw),
  hint: (line, s) => g.shell.hint(line, s),
  repave() {}, // whoever paints the streets sees by itself that a plan has changed (paving.js)
};

// ------------------------------------------------------------------ the parts, in the order they need each other
join(g, { countryfolk: new Countryfolk(g) }); // the people of the towns, as everybody else knows them
join(g, country(g));
join(g, { till: new Till(g) }); // what the traveller pays and is paid
join(g, { living: living(g) }); // the one clock of everything that lives
join(g, { sea: new Sea(g) }); // the tide, the swell and the shore in the west
join(g, { rovers: new Foragers(g) }); // foxes and wild boar
join(g, { ibex: new Goats(g) }); // wild goats on the ledges of the mountains
join(g, { marmots: new Colonies(g) }); // on the mountain meadows
join(g, { seals: new Shoreseals(g) }); // on the coast in the west
join(g, { nests: new Blackbirds(g) }); // on the stools of a wood that was cut
join(g, { treetops: new Treetops(g) }); // dreys, and owls in hollow trees
join(g, { smalls: new Smalls(g) }); // frogs, rabbits, fish and the like
join(g, { shoals: new Fishes(g) }); // fish one can see, and salmon in autumn
join(g, { underwater: new Underwater(g) }); // weed, and the eye that goes under
join(g, { herons: new Herons(g) }); // one to a stretch of shore, where the fish are
join(g, { fowl: new Waterfowl(g) }); // ducks and swans on still water
join(g, { beavers: new BeaverPlace(g) }); // in the wood west of the lake
join(g, { under: floorOf(g, g.woods.things) }); // what lies on the forest floor
join(g, { yard: new Keeping(g) }); // the animals people keep
join(g, { bees: new Hives(g) }); // wild nests, straw hives, honey
join(g, { butterflies: butterfliesOf(g) });
join(g, { paths: new Paths(g) }); // where feet have worn the ground
join(g, { ruts: new Ruts(g) }); // and wheels
join(g, { healing: new Healing(g) }); // whoever lives in the wood and makes medicine
join(g, { surgeons: new Surgeons(g) }); // everybody's wounds, and who sees to them
join(g, { following: new Following(g) }); // who goes with the traveller
join(g, { along: new Along(g) }); // and who does so because they have nowhere else to be
join(g, { creed: new Creed(g) }); // what the traveller preaches, if anything
join(g, { churchyard: new Churchyard(g) }); // where Birchholt and Ashcote bury their dead
join(g, { feastday: new FeastDay(g) }); // the tables on the green, four days a year
join(g, { fields: new Fields(g) }); // where people have fought
join(g, { fallen: new Fallen(g) }); // whoever has died, and who comes for them
join(g, { clearing: new Clearing(g) }); // blood, limbs and weapons, and who clears them away
join(g, { wayside: new Wayside(g) }); // the inns beside the road, far from any town
g.standing.mood = (a, b) => {
  const { trade } = g.roads,
    S = trade?.s.sides;
  return S?.[a] && S[b] ? (trade.atWar(a, b) ? -0.75 : Math.min(0, S[a].regard[b] * 0.4)) : 0;
};
join(g, { salvage: new Salvage(g) }); // whoever comes for what lies broken by the road
join(g, { lying: new Lying(g) }); // what was lost or put down, and who takes it
join(g, { craft: new Craft(g) });
join(g, { ownroom: new OwnRoom(g) }); // what stands in the traveller's own cabin, and who has been at it
join(g, { finds: new Finds(g) }); // deer trails, what the wolves left, cold fires
join(g, { crows: new Crows(g) }); // crows and magpies, and what they gather round
join(g, { journeys: new Journeys(g) }); // cranes, geese and swallows
join(g, { starlings: new Starlings(g) }); // hundreds of them before dark, from autumn to spring
join(g, { hawks: new Hawks(g) }); // a kestrel over the fields, a falcon over a city
join(g, { songbirds: new Songbirds(g) }); // small birds in the trees
join(g, { pets: new CityPets(g) }); // the cats and stray dogs of the cities
join(g, { shore: new Shore(g) }); // crabs, turtles, cormorants, dolphins, whales
join(g, { roosts: new Roosts(g) }); // moths, spiders' webs, storks
join(g, { pigeons: new Pigeons(g) }); // with letters, and those who stay at home
join(g, { letters: new Letters(g) }); // which those birds carry, and what one can do with them
join(g, { offices: new Offices(g) }); // the courthouse, the hall, the record house, and letters of people who are nobody in particular
join(g, { grouse: new Sandgrouse(g) }); // in the dry lands, and to water at sunrise
join(g, { vultures: new Vultures(g) }); // over the dry lands, and down to what has died there
join(g, { traps: new Traps(g) }); // snares and fish traps, and what is whittled by the fire
join(g, { angling: new Angling(g) }); // a rod and a line, for whoever has made one
join(g, { skins: new Skins(g) }); // hides, and what large birds leave behind
join(g, { hound: new Hound(g) }); // a dog that goes hunting with the traveller
join(g, { horses: new Riding(g) }); // wild ones, one's own, and everybody else's
join(g, { breeding: new Breeding(g) }); // which of them have young with which, and what comes of it
join(g, { journal: new Journal(g) }); // what one has drawn
join(g, { artists: new Artists(g) }); // and what others have
join(g, { papermaps: new PaperMaps(g) }); // what they draw of the way
join(g, { gallery: new Gallery(g) }); // what that looks like
join(g, { bounties: new Bounties(g) }); // who is wanted, and what to do about it
join(g, { brothers: new Brothers(g) }); // the houses of sworn brothers, and what one leaves with them
join(g, { evening: new Evening(g) }); // one's own fire, and whoever happens upon it
join(g, { quarry: new Quarry(g) }); // deer that are run down on foot, and their tracks
join(g, { drives: new Drives(g) }); // nets, and hunters who drive deer together
join(g, { hunts: new Hunts(g) }); // a hunter who does the same, to be watched
join(g, { errands: new Errands(g) });
// Whoever stands somewhere for a reason of their own speaks of that.
g.roads.keeper = (o, n) => g.salvage.says(o, n) ?? g.errands.says(o, n) ?? g.craft.says(o, n);
join(g, beaten(g));
join(g, { cult: new Cult(g) });
join(g, { indoors: indoors(g) }); // the houses one can go into
join(g, walking(g));
hiding(g); // where people run to
join(g, taking(g));
join(g, frame(g));
join(g, hearing(g));
join(g, tunes(g));
join(g, going(g));
join(g, { places: stops(g) });
join(g, menu(g));
join(g, having(g));
join(g, facing(g)); // whom one talks to is looked in the face
join(g, {
  inn: inn(g),
  lantern: new Lantern(g),
  stables: { pens: () => [...g.cities.flatMap(c => c.places.pens()), ...g.wayside.pens()] },
}); // the stalls are filled by whoever keeps the animals
join(g, { haulage: new Haulage(g) }); // donkeys and carts for the loads in the cities
join(g, pages(g));
join(g, { sores: new Sores(g) }); // a leg that drags after a fight, and who sees to it
join(g, { wants: new Wants(g) }); // how long ago they ate and slept, how cold they are, and who asks them in
join(g, { life: new Life(g) });
air.skies.course = () => heaven(g.date(), st.seed); // one weather for the sky, the fields, the villages and what people say of it (base/climate.js)
join(g, { snow: new Snow(g) }); // when it snows, and what everybody leaves behind in it
join(g, { ice: new Ice(g) }); // on still water in winter
join(g, { wild: new Wild(g) });
g.wild.troubles = g.needs.troubled;
join(g, { outcasts: new Outcasts(g) }); // those who were sent away, at their fires
join(g, { law: new Law(g) }); // what is known against the traveller, and what is done about it
join(g, { cabinet: new Cabinet(g) }); // small creatures caught and kept, and whoever else keeps them
join(g, { thieving: new Thieving(g) }); // creeping, purses, and other people's chests
join(g, { waifs: new Waifs(g) }); // the children of the streets, and a hand in one's own purse
join(g, { corners: new Corners(g) }); // those who stand at a corner with the same cloth on
join(g, { company: new Company(g) }); // the thieves of a city, if there are any
news(g);
join(g, saving(g));
// Others who are playing, where a server gave out this page (server/server.mjs); otherwise null.
join(g, { friends: Friends.wanted() ? new Friends(g) : null });

join(g, { watch: new Watch(g) }); // looking on, without playing

// ------------------------------------------------------------------ the tests that can be started from the menu
const { shell, inside, quality, keep } = g,
  bench = new Bench({ stage, update: g.update, draw: g.draw, keep, scenes: scenes(g) }),
  tester = new Tour({
    game: 'hinterland',
    shell,
    stage,
    bench,
    update: g.update,
    draw: g.draw,
    keep() {
      const { auto } = quality,
        back = keep();
      quality.auto = auto;
      return back;
    },
    at: () => [st.x, st.z],
    more: () => ({
      plants: +quality.now('plants').toFixed(2),
      shadows: +quality.now('shadows').toFixed(2),
      clouds: +quality.now('clouds').toFixed(2),
    }),
    stops: () => tour(g),
    main: s => MAIN.test(s.name),
    asks: ASKS,
    place: at => anywhere(g, at),
    wrong: () =>
      !Number.isFinite(st.x + st.y + st.z + st.yaw + st.pitch)
        ? 'where the traveller is has stopped being a number'
        : inside()
          ? st.y < (g.old.deep?.y ?? g.vale.rooms.ground.h(st.x, st.z)) - 1 &&
            'fell through the floor of a room'
          : !g.weather.held && st.y < sample(st.x, st.z) - 1.2 && 'under the ground',
  });
join(g, { bench, tester, cinema: new Cinema(g) });
join(g, { films: g.cinema });
// What is told along the way about how it is played. Not in a test, which looks at what is said.
const taught = new Teach({ hint: (...a) => shell.hint(...a), has: shell.settings.has, put: (k, v) => shell.settings.put(k, v) }); // prettier-ignore
join(g, {
  teach(dt) {
    if ((window.BASE_TEST && !window.TEACH) || shell.busy || g.watch.was || g.flight.on || g.arena.on) return;
    taught.update(dt, () => {
      const { hands } = shell,
        b = shell.acts.take;
      return {
        holds: shell.holds,
        walked: st.walked - (taught.from ??= st.walked),
        fast: Math.hypot(body.vx, body.vz) > 2.6,
        offered: b.hidden ? null : b.textContent,
        hunted: g.crowd.hunted > 0,
        bow: !!ARMS[st.sword].shot,
        dark: inside() ? 0 : g.craft.dark(),
        resting: hands.resting,
        still: !shell.said.length,
      };
    });
  },
});

// ------------------------------------------------------------------ beginning
const breath = () => new Promise(r => setTimeout(r));
async function begin() {
  const { friends } = g,
    shapes = fetched(); // the animals' skins
  await friends?.meet();
  const seed = () => friends?.seed ?? (window.BASE_TEST ? 5 : Math.floor(Math.random() * 1e6)),
    anew = () => g.afresh(seed(), window.BASE_TEST && !friends?.world ? 10 : undefined);
  const s = shell.load();
  let saved =
    !!s &&
    (friends?.seed === undefined || (s.seed === friends.seed && s.T < friends.world.T + 0.5)) &&
    s.played > 20;
  if (saved)
    try {
      g.recall(s);
    } catch (e) {
      console.error('The game that was kept could not be taken up.', e);
      shell.unread();
      saved = false;
    }
  // Friends walk in one world that is already there, and the tests want the same beginning every time.
  const choice = !friends && (!window.BASE_TEST || window.BASE_TEST === 'lives'); // or what they want to see is this very page
  if (!saved) {
    if (!choice) anew(); // else once somebody wants it: whoever is to be somebody gets another world
    Object.assign(st, START());
    st.y = sample(st.x, st.z);
  }
  friends?.settle(saved);
  g.view(st.first);
  eye.x = st.x;
  eye.z = st.z;
  const all = choice ? 'near' : true,
    programs = stage.compile();
  let there = null;
  // The world round the traveller. Nobody has to wait for it to see the title: it is made behind a picture, and if somebody first chooses who to be, not at
  // all, for then another world is made for them.
  const world = () =>
    (there ??= (async () => {
      if (choice && !saved && !g.life.now) {
        anew();
        Object.assign(st, START());
        st.y = sample(st.x, st.z);
        g.view(st.first);
        await breath();
      }
      await Promise.race([shapes, new Promise(r => setTimeout(r, 4000))]); // or they are worked out
      for (const _ of g.open(all)) await breath();
      quality.push();
      await programs;
      stage.mark('programs');
      stage.frame = 0;
      if (saved) g.settle(true, all);
      else g.visit(undefined, { again: true, all });
      stage.mark('first picture');
    })());
  if (!choice) {
    await world();
    shell.live();
  }
  if (choice && saved) setTimeout(world, 60);
  const choose = nobody => {
    const play = () => {
      shell.play();
    };
    g.life.choose({
      ready: programs.then(() => quality.push()),
      nobody: async () => {
        if (there) nobody();
        else {
          sound.start();
          g.life.moment('Nobody in particular', 'A moment, while the world wakes up.');
        }
        await world();
        play();
      },
      done: play,
      back: () => shell.title(),
    });
    return false;
  };
  // Whoever has never played is somebody at once, and has nothing to choose. how: 'begins' | 'pit' (life.js)
  const starts = (how = 'begins') => {
    sound.start();
    g.life[how]({ ready: programs.then(() => quality.push()), done: () => shell.play() });
    return false;
  };
  if (choice && !saved) setTimeout(() => g.life.looks(), 1500);
  stage.mark('title');
  shell.open({
    saved,
    ...(choice && { world, now: saved, touched: () => sound.start() }),
    told: saved && g.life.now ? `${g.life.now.name}, day ${Math.floor(st.T) + 1}` : '',
    go: choice ? 'Begin' : 'Walk',
    others: choice
      ? [
          ['A night in the fighting pit', () => void starts('pit')],
          ['A world with a past', () => (sound.start(), g.life.worlds({ ready: programs.then(() => quality.push()), done: () => shell.play(), back: () => shell.title() }))], // prettier-ignore
          [
            'Choose a life yourself',
            () =>
              choose(() => {
                if (!saved) return;
                anew();
                friends?.settle(false);
                g.visit();
              }),
          ],
        ]
      : [],
    home: 'Back to where you began',
    onGo: () => {
      if (choice && !saved) return starts();
      friends?.join();
      if (saved) taught.goesOn();
    },
    onAgain: () => {
      const nobody = () => {
        anew();
        friends?.settle(false);
        g.visit();
        friends?.join();
      };
      if (choice) return starts();
      nobody();
    },
    onHome: () => g.visit(g.life.now?.start()),
  });
  if (!window.BASE_TEST)
    stage.run(dt => {
      if (g.watch.on) {
        g.watch.frame(dt);
        return true;
      }
      if (!shell.paused && !document.getElementById('still')) {
        g.update(dt);
        g.draw(false);
      }
      return shell.playing;
    });
}
// For the tools, and for whoever is curious: the whole game, and a few things that only they need.
window.game = join(g, {
  atlas,
  home,
  shares,
  reach,
  set: o => {
    Object.assign(st, o);
    if (o.y === undefined) st.y = sample(st.x, st.z);
    one.yaw = st.yaw;
    g.settle();
  },
});
Object.freeze(g);
begin();

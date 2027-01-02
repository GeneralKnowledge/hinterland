// The title, the menu under it, and the buttons and keys.
import { Shell } from 'base/shell.js';
import { YEAR } from 'base/world.js';
import { WEAR } from 'base/crowd.js';
import { ARMS } from 'base/arms.js';
import { CLOTHES } from '../wares.js';
import { PACE } from 'base/gait.js';
import { Flight, Signs } from 'base/fly.js';
import { show } from 'base/bench.js';
import { vellum } from 'base/vellum.js';
import { legends } from 'legends/open.js';
import * as atlas from '../atlas.js';
import { sample, water } from '../map.js';
import { ERG } from '../lands.js';
import { BOUTS } from '../arena.js';
import { choices } from '../lines.js';
import { Leaf } from 'base/leaf.js';
import { Friends } from '../friends.js';
import { Screen } from 'base/net/screen.js';
import { PRESETS } from 'base/quality.js';
import { VERSION, sound as sane } from './state.js';
import { rows, chosen } from './tunes.js';
import { WAYS } from './ways.js';

export function menu(g) {
  const { stage, st, sound, weather, skies, air, look, old, quality, fight, places } = g,
    { visit, view, pass, up, nightWalk } = g;
  const list = l =>
      l.map(([n, f]) => [
        n,
        () =>
          shell.blink(() => {
            const p = f();
            if (p) visit(p);
          }),
      ]),
    clock1 = T => {
      st.T = Math.floor(st.T) + T + (T < st.T % 1 ? 1 : 0);
      st.night = null;
      stage.frame = 0;
      g.jumped();
    };
  const call = l =>
    l.map(([n, k]) => [
      n,
      () => {
        if (air.dry < 0.75) return shell.hint('That only comes where there is sand.', 5);
        weather.start(k, true);
      },
    ]);
  // Settings: how much is drawn. Everything together is kept under one name.
  const keep = () =>
      shell.settings.put('drawn', {
        name: quality.name,
        set: { ...quality.set },
        auto: quality.auto,
        people: quality.people,
      }),
    part = (words, k, least) => ({
      slide: [words, least, 1, () => quality.set[k], v => (quality.put(k, v), keep())],
    }),
    drawn = () => [
      { head: 'The view' },
      {
        pick: [
          'You see',
          [
            ['Yourself from behind', false],
            ['Through your own eyes', true],
          ],
          () => !!st.first,
          v => (view(v), shell.settings.leaf.start(true)),
        ],
      },
      ...(st.first
        ? []
        : [
            { slide: ['How far back', 3, 16, () => st.back, v => (st.back = v)] },
            { slide: ['How high', -2, 6, () => st.high, v => (st.high = v)] },
          ]),
      { head: 'Picture' },
      {
        pick: [
          'How much is drawn',
          [
            ['Less', 'low'],
            ['Middling', 'medium'],
            ['Everything', 'high'],
          ],
          () => quality.name,
          k => (quality.use(k), keep(), shell.settings.leaf.start(true)),
        ],
      },
      { text: '', small: 'Less is faster, and keeps a telephone cooler.' },
      {
        pick: [
          'Ease off by itself when it is slow',
          [
            ['Yes', true],
            ['No', false],
          ],
          () => quality.auto,
          v => {
            quality.auto = v;
            if (!v) quality.use(quality.name === 'own' ? 'high' : quality.name);
            keep();
            shell.settings.leaf.start(true);
          },
        ],
      },
      part('Sharpness', 'sharp', 0.45),
      part('Plants', 'plants', 0.1),
      part('Shadows', 'shadows', 0.3),
      part('Clouds and mist', 'clouds', 0),
      {
        slide: [
          'People in the cities',
          0.2,
          1,
          () => quality.people ?? 1,
          v => ((quality.people = v), keep()),
        ],
      },
    ],
    again = ({ drawn: d }) => {
      if (!d) return;
      quality.use(d.name in PRESETS ? d.name : 'high');
      if (d.name === 'own') for (const k in d.set) quality.put(k, d.set[k]);
      quality.auto = d.auto;
      quality.people = d.people;
    };
  const page = name => () => shell.aside(g[name]),
    book = vellum();
  // Two lines against each other: how, and what came of it the last time.
  // in the ring of a fighting pit the buttons are fists
  const boxes = () => {
    const club = g.vale.rooms.now?.club;
    return club?.boxing || club?.toil ? club : null; // or what else is done there with one's hands
  };
  const setup = new Leaf({
    title: 'Two lines',
    onShut: () => shell.play(),
    lines: () =>
      choices(g.arena.lines, () => shell.blink(() => (shell.play(), g.arena.start('lines'))), g.arena.tale),
  });
  let shelf = null; // the books of legends, for the world there is
  const legendary = () => {
    const { b } = g.village;
    if (!b) return (shell.play(), shell.hint('Nobody here has begun a book yet.', 5)); // the villages are still being lived into
    if (shelf?.b !== b) {
      shelf?.page.el.remove();
      shelf = {
        b,
        page: Object.assign(
          legends(b, () => shell.aside(g.shelf)),
          { back: () => shell.aside(g.shelf) },
        ),
      };
    }
    shell.aside(shelf.page);
  };
  const shell = new Shell({
    id: 'hinterland-1',
    version: VERSION,
    since: VERSION,
    sound: sane,
    title: 'Hinterland',
    line: 'Every road you have not taken starts here.',
    fixed: true,
    touchHow:
      'The stick on the left walks; push it past its edge to run, tap it twice to keep walking. Drag anywhere else to look. Hold Strike to draw a bow, let go to shoot. Hold Block to ward off a blow. Stop beside people and they may talk. Hold Rest and time passes.',
    padHow:
      'Left stick walks, right stick looks, the left trigger hurries. X or the right trigger strikes, or is held to draw a bow. The left shoulder blocks, the right one pushes whoever is in your way. Left and right on the cross change weapons, down shows what you have. A takes or does what is offered, Y builds. Hold B to rest. Press the right stick to change the view. In a city, press the left one to creep, and again to stand up. View is the map, Menu pauses, and up on the cross flies. On the map the right stick moves the land, and what is in the ring is chosen.',
    pad: {
      hurry: [6],
      toggle: 10,
      rest: 1,
      press: {
        8: () => shell.aside(g.chart),
        11: () => view(!st.first),
        12: () => (flight.on ? g.down() : up()),
        13: () => g.book.open(),
        14: () => g.ownroom.turn() || g.swap(-1),
        15: () => g.ownroom.turn() || g.swap(1),
      },
    },
    ways: WAYS,
    keysHow:
      'W A S D to walk, Shift to go faster, F to keep walking. The mouse looks, and its button or E strikes, or is held to draw a bow. The other button or Q blocks. C pushes whoever is in your way. X changes weapons and I shows what you have. T takes what lies at your feet. In a city Z makes you creep. V changes the view, M is the map, J your journal, and G flies. Hold R to rest while time passes. Escape pauses.',
    look: (dx, dy) => {
      look.since = 0;
      const k = g.fight?.fine ?? 1; // a drawn bow is held still
      st.yaw -= dx * k;
      st.pitch = Math.max(-1.5, Math.min(1.5, st.pitch - dy * k));
    },
    onPlay: () => {
      sound.vol = shell.prefs.vol;
      sound.start();
    },
    onPause: () => sound.mute(true),
    report: () => `Hinterland 0.1 alpha. ${stage.report()}`,
    settings: {
      sound,
      rows: () => [...rows(g, (k, v) => shell.settings.put(k, v)), ...drawn()],
      begin: has => (chosen(g, has), again(has)),
      listen: on => g.listen(on),
    },
    doors: [
      ...(Friends.wanted() ? [] : [['Watch', () => g.watch.choose()]]), // not among friends: their world does not stop for somebody who looks on
      ...(Screen.wanted() ? [['Show on a TV', () => screen.open()]] : []),
    ],
    pages: [
      ['Your book', () => g.book.open()],
      ['Your shelf', page('shelf')],
    ],
    aside: 'Trying things out',
    test: Friends.wanted() ? undefined : () => g.tester,
    acts: [
      {
        id: 'strike',
        label: 'Strike',
        icon: 'strike',
        key: 'KeyE',
        click: true,
        pad: [2, 7],
        press: () => boxes()?.strike() || g.life.strike() || g.angling.strike() || fight.strike(),
        release: () => fight.loose(),
      },
      {
        id: 'block',
        label: 'Block',
        icon: 'shield',
        key: 'KeyQ',
        alt: true,
        round: true,
        pad: [4],
        press: () => boxes()?.guard(true) || fight.guard(true),
        release: () => boxes()?.guard(false) || fight.guard(false),
      },
      {
        id: 'swap',
        label: 'Swap',
        icon: 'sword',
        key: 'KeyX',
        round: true,
        hidden: true,
        press: () => g.life.aboard || g.ownroom.turn() || g.swap(),
      },
      {
        id: 'push',
        label: 'Push',
        icon: 'hands',
        key: 'KeyC',
        round: true,
        pad: [5],
        hidden: true,
        press: () =>
          g.life.aboard ||
          g.flight.on ||
          g.ownroom.turn() ||
          boxes()?.push() ||
          g.horses.calm() ||
          fight.push(),
      },
      { id: 'take', label: 'Take', key: 'KeyT', pad: [0], hidden: true, press: g.pick },
      { id: 'make', label: 'Build', key: 'KeyB', pad: [3], hidden: true, press: g.make },
      {
        id: 'creep',
        label: 'Creep',
        key: 'KeyZ',
        pad: [10],
        hidden: true,
        press: () => g.ownroom.turn() || g.thieving.toggle(),
      },
    ],
    extras: [
      { label: 'Above the land', buttons: [['Fly', () => { if (!g.flight.on) up(); }, () => g.flight.on]] }, // prettier-ignore
      {
        label: 'Try the fighting',
        buttons: [
          ...Object.entries(BOUTS).map(([k, { name, lines }]) => [
            name,
            () => (lines ? (shell.aside(setup), 'stay') : shell.blink(() => g.arena.start(k))),
            () => g.arena.bout === k,
          ]),
          ['That is enough', () => g.arena.on && shell.blink(() => g.arena.stop())],
        ],
      },
      ...places.map(p => ({ label: `Go to: ${p.label}`, fold: true, buttons: list(p.list) })),
      {
        label: 'Go away, and come back here after',
        buttons: [
          ['A season', YEAR / 4],
          ['A year', YEAR],
          ['Five years', YEAR * 5],
        ].map(([n, d]) => [n, () => shell.blink(() => pass(d))]),
      },
      {
        label: 'The hour',
        buttons: [
          ...[
            ['Sunrise', 0.99],
            ['Morning', 0.1],
            ['Noon', 0.3],
            ['Sunset', 0.605],
            ['Night', 0.8],
          ].map(([n, T]) => [n, () => clock1(T)]),
          ['Always night', () => nightWalk(st.night === null), () => st.night !== null],
        ],
      },
      {
        label: 'The weather',
        buttons: [
          [
            'Left to itself',
            () => {
              skies.held = false;
            },
            () => !skies.held,
          ],
          ...[
            ['Clear', 'clear'],
            ['Fair', 'fair'],
            ['Broken cloud', 'broken'],
            ['Rain', 'rain'],
            ['Thunderstorm', 'storm'],
            ['Misty', 'misty'],
            ['Fog', 'fog'],
            ['Low cloud', 'low'],
            ['Snowfall', 'snow'],
            ['Clear, after snow', 'white'],
          ].map(([n, k]) => [
            n,
            () => {
              skies.set(k);
              skies.jump();
            },
            () => skies.held && skies.kind === k,
          ]),
          [
            'An eclipse',
            () => {
              if (!g.darkened && g.sky.sun.y < 0.3) clock1(0.3);
              g.darken();
            },
            () => g.darkened,
          ],
        ],
      },
      {
        label: 'Weather that belongs to the sand',
        buttons: [
          ...call([
            ['Dust storm', 'wall'],
            ['Tornado', 'tornado'],
            ['Lightning', 'thunder'],
            ['Dust devil', 'devil'],
            ['Something stranger', 'strange'],
          ]),
          ...[
            ['Something far off', 'strider', 'riser', 2400],
            ['Something that sits up', 'riser', 'strider', 3000],
          ].map(([n, a, b, d]) => [
            n,
            () => {
              if (g.share[ERG] < 0.9) return shell.hint('That only comes in the old desert.', 5);
              old[b].stop();
              old[a].start(st, d);
            },
          ]),
        ],
      },
      {
        label: 'In your hands',
        buttons: [
          ...ARMS.map(({ name }, i) => [
            name[0].toUpperCase() + name.slice(1),
            () => g.give(i),
            () => i > 0 && st.sword === i,
          ]).slice(1),
          [
            'A shield',
            () => {
              st.shield = +!st.shield;
            },
            () => !!st.shield,
          ],
          [
            'Helmet and armour',
            () => {
              st.wear = st.wear ? 0 : WEAR.helmet + WEAR.plates;
            },
            () => !!st.wear,
          ],
          [
            'Every kind of clothing',
            () => {
              for (const k in CLOTHES) st.closet[k] = Object.keys(CLOTHES[k]).filter(id => id !== 'none');
              shell.aside(g.gear);
              return 'stay';
            },
          ],
        ],
      },
      { label: 'How fast it runs here', buttons: [['Speed test, about three minutes', () => show(g.bench)]] },
    ],
  });
  const screen =
    Screen.wanted() &&
    new Screen({ shell, stage, sound, canvas: document.getElementById('view'), draw: () => g.draw(false) });
  const flight = new Flight({
    st,
    shell,
    ground: (x, z) => Math.max(sample(x, z), water(x, z)),
    where: () => atlas.about(st.x, st.z).toLowerCase(),
    onLand: () => g.down(),
  });
  const { hands } = shell;
  hands.runAt = PACE[0].runAt;
  hands.wheel = k => {
    if (!st.first) st.back = Math.max(3, Math.min(16, st.back * (k > 0 ? 1.1 : 0.91)));
  };
  shell.onVolume = v => sound.setVolume(v);
  for (const id of ['rest', 'pause']) document.getElementById(id).dataset.icon = id;
  // pages are seen by whatever light there is
  const aside = shell.aside.bind(shell),
    pause = shell.pause.bind(shell),
    light = () => book.hour(g.craft?.dark?.() ?? 0);
  shell.aside = o => (light(), aside(o));
  shell.pause = () => (light(), pause());
  for (const [id, words, f] of [
    ['map', 'Map', () => shell.aside(g.chart)],
    ['book', 'Your book', () => g.book.open()],
  ]) {
    const b = Object.assign(document.createElement('button'), { id, className: 'hud', textContent: words, onclick: f }); // prettier-ignore
    b.dataset.icon = id;
    document.body.append(b);
  }
  addEventListener('keydown', e => {
    if (!shell.playing || e.repeat) return;
    if (e.code === 'KeyI') shell.aside(g.gear);
    if (e.code === 'Tab') {
      e.preventDefault();
      g.book.open();
    }
    if (e.code === 'KeyM') shell.aside(g.chart);
    if (e.code === 'KeyJ') g.journal.open();
    if (e.code === 'KeyG' && !flight.on) up();
    if (e.code === 'KeyV') view(!st.first);
  });
  return { shell, screen, flight, signs: new Signs(stage), hands: () => hands, legends: legendary };
}

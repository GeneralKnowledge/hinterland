// The look of a handwritten book for everything on the screen: pages are leaves of vellum with a ragged edge, headings are red, whatever can be pressed has a
// red lozenge in the margin, and what is chosen has a hand pointing at it. No two pages are cut alike. A game turns it on, before it makes its Shell:
//   import { vellum } from 'base/vellum.js';  const book = vellum();
//   book.hour(k)     k: 0 by day to 1 at night, when the pages are seen by candlelight
//   book.leaf(el)    for a page that is not a Leaf: cuts its edge. Its class is `page`
// A button with data-icon has a drawing above its words (ICONS); shell.offer(id, label, icon) sets it, and an act or a button of the Shell may have `icon`.
// For pages of one's own there are --paper, --ink, --faint, --red, --blue, --text and --display (the two typefaces; licences in licences/).
import { rng } from './random.js';

const svg = (w, h, inner) =>
    `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'>${inner}</svg>`)}")`,
  line = d =>
    `<path d='${d}' fill='none' stroke='#000' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'/>`,
  full = d => `<path d='${d}'/>`;
// Drawn on 24 by 24.
export const ICONS = {
  hands: full(
    'M7 21c-2-3-3-5-3-8 0-2 2-2 2.500 0l.500 1V6c0-1.700 2.200-1.700 2.300 0l.300 4 .200-6c0-1.700 2.300-1.700 2.300 0l.200 6 .700-5c.200-1.600 2.300-1.400 2.200.200l-.300 6 .900-3c.500-1.400 2.200-.900 2 .600-.500 5-1 8-3 12z',
  ),
  sword:
    full('M20.500 2.500l-1 4.500L10 16.500 7.500 14 17 4.500z') + line('M5.500 12.500l6 6M8 16l-4.500 4.500'),
  dagger:
    full('M18 5l-.800 3.500-6.200 6.700-2.200-2.200 6.700-6.200z') +
    line('M6.800 11.600l5.600 5.600M9.300 14.700L5 19'),
  axe:
    line('M6 21.500L15.500 4') +
    full('M13 3.500c3-1.500 7.500.500 8.500 5.500-2.500-1-5-.500-6.700 1.500l-4-2.300z'),
  spear: line('M3 21L15.500 8.500') + full('M21.500 2.500l-2 6.500-4.500 0 0-4.500z'),
  mace:
    line('M4 20.500l8.500-8.500') +
    full(
      'M12 6.500l2-1 .500-2.500 2.500 1.200L19.500 3l1 2.500 2 1.500-1.300 2.300.300 2.700-2.700.200-2 1.800-2-1.700-2.600-.200.300-2.700z',
    ),
  bow: line('M6 3c9 1 14 6 15 15M6 3l15 15M3 21L14.500 9.500') + full('M17 7l-1 4-3-3z'),
  crossbow: line('M12 22V5M3 12c2-6 6-7 9-7s7 1 9 7M3 12l9 3 9-3') + full('M12 1.500l2 4h-4z'),
  shield:
    "<path fill-rule='evenodd' d='M12 2.200c3 1.600 5.800 2 8.700 2C21 12 18.500 18.500 12 22 5.500 18.500 3 12 3.300 4.200c2.900 0 5.700-.400 8.700-2zM11 6v5H6.500c.200 1 .400 1.800.700 2.600H11V19l2 0v-5.400h3.800c.300-.800.500-1.600.700-2.600H13V6z'/>",
  you:
    line('M12 3a4.200 4.200 0 1 0 .100 0z') +
    full('M3.500 21.500c0-6 3-9.500 8.500-9.500s8.500 3.500 8.500 9.500c-5 .700-12 .700-17 0z'),
  pack: line(
    'M5 9.500C5 4.500 7.500 3 12 3s7 1.500 7 6.500l.800 10.800c-5 .900-10.600.900-15.600 0zM5 11.500c4.500 1.500 9.500 1.500 14 0M9.500 12.800v3.700h5v-3.700',
  ),
  people: full(
    'M8 3.500a3.500 3.500 0 1 0 .100 0zM1.500 20c0-5.500 2-8.500 6.500-8.500 2 0 3.500.600 4.600 1.800-1.400 1.700-2 4-2.100 7-3 .400-6 .300-9-.300zM16.500 6a3.200 3.200 0 1 0 .100 0zM12 21c0-5 1.500-7.500 4.600-7.500s5 2.500 5 7.500c-3 .600-6.600.600-9.600 0z',
  ),
  heard: line(
    'M3 4c6-.900 12-.900 18 0 .500 4 .400 7.500 0 11-3 .500-6 .600-8.500.600L7 20.500l.300-5L3 15c-.500-4-.500-7.500 0-11zM7 8h10M7 11.700h7',
  ),
  book: line(
    'M12 6C9 4 6 3.700 2.500 4v14.500c3.500-.300 6.500 0 9.500 2 3-2 6-2.300 9.500-2V4C18 3.700 15 4 12 6zM12 6v14.500M5.500 8l3.500.700M5.500 12l3.500.700M18.500 8l-3.500.700M18.500 12l-3.500.700',
  ),
  helmet: full(
    'M12 2.500c5 0 8 3.700 8 8.700V19l-4 2.500-1-7.500h-2v-3.500h5.200M12 2.500c-5 0-8 3.700-8 8.700V19l4 2.500 1-7.500h2v-3.500H5.800z',
  ),
  plates: full(
    'M7.500 3l-4.500 2.500.500 5.500 2.500-.500.500 10.500h11l.500-10.500 2.500.500.500-5.500L16.500 3c-1 2.500-2.500 3.700-4.500 3.700S8.500 5.500 7.500 3z',
  ),
  tunic: line(
    'M8.500 3L3 6.500l1.500 5L7 10.500 6 21c4 .700 8 .700 12 0l-1-10.500 2.500 1L21 6.500 15.500 3c-.700 2-2 3-3.500 3S9.200 5 8.500 3zM6.600 15.500c3.500.700 7.300.700 10.800 0',
  ),
  cloak: full(
    'M12 2.500c2 0 3.300 1.300 4 3.500 2.300 4 3.800 9 4.500 15-2.500.800-4.500.800-7 .300L12 9l-1.500 12.300c-2.500.500-4.500.500-7-.300C4.200 15 5.700 10 8 6c.700-2.200 2-3.500 4-3.500z',
  ),
  hat: full(
    'M1.500 16.500c2-.300 4-.700 5-1.200.300-5 2-9.300 5.500-9.300s5.200 4.300 5.500 9.300c1 .500 3 .900 5 1.200-5.500 3.700-15.500 3.700-21 0z',
  ),
  tent: line('M12 4.500L2 20.500h20zM12 4.500V2.500M12 10l-4 10.500M12 10l4 10.500'),
  coin: line('M12 3a9 9 0 1 0 .100 0zM12 7.500v9M8 12h8M9.300 9.300l5.400 5.400M14.700 9.300l-5.400 5.400'),
  food:
    full(
      'M2.500 15.500C2 10 6.500 6.500 12 6.500s10 3.500 9.500 9c-.100 2-1.500 3-3.500 3H6c-2 0-3.400-1-3.500-3z',
    ) +
    "<path d='M7 10.500l2 3.500M11.500 9l1.500 4M16 10l1 3.500' fill='none' stroke='#fff' stroke-width='1.300'/>",
  wood: line(
    'M5.500 9.500a3.500 3.500 0 1 0 .100 0zM5.500 9.500L18 5.500a3.400 3.400 0 0 1 2.500 6.300L7 16.300M5.500 12.300v1.200M14 14l4.500 5M9.500 16l-3 4.500',
  ),
  hide: line(
    'M9 3c2 1.500 4 1.500 6 0l1 3.500 4.500-.500-1 4-2.500 1 .500 4 3 3-3.500 2.500-2.500-2c-1.500.800-3.500.800-5 0l-2.500 2L3.500 18l3-3 .500-4-2.500-1-1-4L8 6.500z',
  ),
  crop:
    line('M12 21.500V8') +
    full(
      'M12 2c1.700 1.700 1.700 4 0 6-1.700-2-1.700-4.300 0-6zM12.700 13c0-3 1.700-4.700 4.800-5 .300 3.300-1.500 5-4.800 5zM11.300 13c0-3-1.700-4.700-4.800-5-.300 3.300 1.500 5 4.800 5zM12.700 18.500c0-3 1.700-4.700 4.800-5 .300 3.300-1.500 5-4.800 5zM11.300 18.500c0-3-1.700-4.700-4.800-5-.300 3.300 1.500 5 4.800 5z',
    ),
  sack: full(
    'M9 2.500c2 .800 4 .800 6 0l-1 3.700c4 2 6.500 6 6.500 10 0 4-2.500 5.300-8.500 5.300s-8.500-1.300-8.500-5.300c0-4 2.500-8 6.500-10z',
  ),
  rest:
    line(
      'M6 2.500h12M6 21.500h12M7.500 3c0 5 3 6.500 4.500 9 1.500-2.500 4.500-4 4.500-9M7.500 21c0-5 3-6.500 4.500-9 1.500 2.500 4.500 4 4.500 9',
    ) + full('M9 20.500c.500-2 2-3 3-3.500 1 .500 2.500 1.500 3 3.500z'),
  map: line('M3 6.500l6-2.500 6 2.500 6-2.500v14l-6 2.500-6-2.500-6 2.500zM9 4.500v13M15 7v13'),
  pause: full(
    'M7 4c1.500-.500 3-.300 3.300 0 .300 5 .200 11-.100 16-1 .400-2.500.300-3.200 0-.300-5-.300-11 0-16zM14 4.200c1.200-.500 2.600-.400 3.200-.100.300 5 .200 11-.200 16-1 .400-2.300.200-3-.100-.300-5-.300-11 0-15.800z',
  ),
  build: line('M5 21L14 9.500') + full('M9 4.500l4-2.500 8.500 7-2.500 3-3-2-2 1.500z'),
  hook:
    line('M13 2.500v12.500a4.200 4.200 0 1 1-8.400-1M4.600 14l-1.600 3M4.600 14l3 1.800') +
    full('M11.200 2h3.600v3h-3.600z'),
  fisher:
    full('M2 12c4-6 11-7.500 16-2l4-3.500c-.800 3.500-.800 7.500 0 11L18 14c-5 5.500-12 4-16-2z') +
    "<path d='M6.600 10.300a1 1 0 1 0 .100 0zM11 8.500c1.300 2.200 1.300 4.800 0 7' fill='none' stroke='#fff' stroke-width='1.200'/>",
  farmer: line('M12 22.500V5') + full('M12 1.500c1.800 2 1.800 4 0 6-1.800-2-1.800-4 0-6zM13 11c.500-3 2.500-4.500 5.500-4.500 0 3-2 4.800-5.500 4.500zM11 11c-.500-3-2.500-4.500-5.500-4.500 0 3 2 4.800 5.500 4.500zM13 16.500c.500-3 2.500-4.500 5.500-4.500 0 3-2 4.800-5.500 4.500zM11 16.500c-.500-3-2.500-4.500-5.500-4.500 0 3 2 4.800 5.500 4.500z'),
  hunter: line('M8 2c10 3.500 10 16.500 0 20M8 2v20M2 12h16') + full('M23 12l-6-3v6z'),
  guard: full('M12 1.500l8.500 2.800c.500 7.500-1.500 13.500-8.500 18.200-7-4.700-9-10.700-8.500-18.200z'),
  innkeeper: full('M4 7.500h12V21.500H4z') + line('M16 10.500h4v7.500h-4M4 5c2-2.500 4-.500 6-1.500s4-1 6 1.500'),
  baker: full('M2 14c0-5.500 4-8.500 10-8.500S22 8.500 22 14v4.500H2z') + line('M7 2.500c-1 1-1 1.500 0 2M12 1.500c-1 1-1 1.500 0 2M17 2.500c-1 1-1 1.500 0 2'),
  weaver: line('M4 2v20M20 2v20M4 4.500h16M8 4.500V13M12 4.500V13M16 4.500V13') + full('M5 13h14v6H5z'),
  smith: full('M1.500 6.500H21.500c0 3.500-3 5.500-7 6v3.500l4 4h-12l3.500-4v-3.500c-4-.500-7.500-2.500-8.500-6z'),
  carpenter: full('M1.500 8l14-2.500v9l-2-1.500-2 2-2-2-2 2-2-2-2 2-2-2z') + line('M16 7.500h5.500v6H16'),
  cobbler: full('M5.500 2.500h7.500v9.500c3 1.800 8.500 1.800 9 6.500h-16.500zM5.500 19.700h16.500v2h-5.500v-.700H10v.700H5.500z'),
  cooper: line('M6 2.500h12c2.800 6 2.800 13 0 19H6c-2.800-6-2.800-13 0-19zM4.300 8h15.400M4.300 16h15.400M10 2.500c-.800 6-.800 13 0 19M14 2.500c.800 6 .800 13 0 19'),
  potter: full('M8 2h8l-1.500 4.500c5 3 5.500 9.500 1.500 15.500H8c-4-6-3.500-12.500 1.500-15.500z') + line('M15 4.500c5-.500 6 4 2.500 6'),
  butcher: full('M2 4.500h13.500v10H4.500c-2-2-2.500-5-2.500-10z') + line('M15.500 7H22'),
  cook: full('M3.500 9.500h17v7c0 3.500-3 5-8.500 5s-8.500-1.500-8.500-5z') + line('M1.500 9.500h21M9 6.500c-1.500-1.500 1-2.500 0-4.500M14.500 6.500c-1.500-1.500 1-2.500 0-4.500'),
  fletcher: line('M4 20L18 6') + full('M22 2l-2 7-5-5zM8.500 11l1.800 2.700-6 6-3.300-.700zM13 15.500l-2.700-1.800-6 6 .700 3.300z'),
  mason: full('M11 2.500l9.500 9.500-3.500 3.500-9.500-9.500z') + line('M12.500 11L3 20.500') + full('M14 20h8v2.500h-8z'),
  spinner: line('M12 1v22') + full('M12 3.500c5 4 5 9 0 13-5-4-5-9 0-13zM6.500 17.500h11v2.300h-11z'),
  mercer: line('M7.500 15.500L18 2M16.500 15.500L6 2M5.500 15.500a3 3 0 1 0 .100 0zM18.500 15.500a3 3 0 1 0 .100 0z'),
  merchant:
    full('M3 6.500l14-1 .500 7H3.500z') +
    line(
      'M1.500 13.500H20l2.500 2M8.500 13.200a4 4 0 1 0 .100 0zM8.500 13.500v8M4.600 17.300h8M17.500 13.500V16',
    ),
  bandit:
    full(
      'M12 1.500C6 4 4.500 10 5 16l-2.500 6h19L19 16c.500-6-1-12-7-14.500zM12 6.500c3 1.500 4 4.500 3.500 8-1.500 2.800-5.500 2.800-7 0C8 11 9 8 12 6.500z',
    ) + line('M10 11.500h1M13.200 11.500h1'),
  keeper:
    full('M2 13c4 1 6-1 7-4 1-3 4-5 7-4l3.500 1.500-3 1.500c0 5-3 9-8 9l-6 3.500c1-2.500 1-5-.500-7.500z') +
    line('M11 17.500l-.500 4M13 17l.500 4.500'),
  boxer:
    full(
      'M5 9.500c-1.500-4 1-6.500 3-5.500 1-2 3.500-2 4.200-.500 1.300-1.300 3.500-.800 3.800 1 2-.500 3.500 1 3.500 3v4.500c0 3-1.500 4.500-3.500 5H9c-2.500-.500-4-4-4-7.500z',
    ) + line('M8.500 19h8M8.700 21.500h7.700'),
  king: full(
    'M2.500 7.500l4.800 4.200L11.800 3l5 8.500 4.700-4.300-2 11.300-15.300.200zM4.300 20.200l15.200-.200v2l-15.200.200z',
  ),
  innkeeper:
    full('M4 7.500c4-.700 8-.700 12 0l-.700 13.800c-3.500.700-7 .700-10.600 0z') +
    line('M16 10c5-1.500 5.500 7.500-.500 7.500') +
    full('M3.500 6.500c-.700-3 2-4 3.500-3 1.500-2 4.500-2 5.500-.200 2.500-.800 4.700.900 4 3.200z'),
  weaver:
    line('M4 21.500V3M20 21.500V3M2 4.500h20M7.500 4.500v9M10.500 4.500v9M13.500 4.500v9M16.500 4.500v9') +
    full('M4.500 13.500c5 .500 10 .500 15 0v6c-5 .500-10 .500-15 0z'),
  // an anvil, and a hammer over it
  smith:
    full(
      'M1.500 11.500c3-.700 5-.700 7-1h12.500v3.200c-3 .300-5 1.800-5 4.300l3 1.500v2H6.500v-2l3-1.500c0-2.500-1.500-4-4-4.300-2-.300-3.500-1-4-2.200z',
    ) +
    line('M9 7.500l6-3') +
    full('M14 1.500l3.500 5.500 3-2L17 0z'),
  // a saw
  carpenter:
    full('M1.500 15.500L15 6.500l3.500 5L5 20.500l-.700-2-1 .300-.300-1.500-1.200.100z') +
    line('M15.500 6.500c1-3 4-4.500 6-2.500s.500 5-2.500 6.500'),
  nobody: full(
    'M11 2l2-.500.500 21-3 .300zM13.500 4l5.500-.500 3 2.500-2.800 2.800-5.700-.300zM10.500 9.500l-6 .200L2 12.500l2.800 2.500 5.700-.500z',
  ),
  strike: line('M4 20L16 8') + full('M21.500 2.500l-2 7-5-5z'),
};
Object.assign(ICONS, { farmer: ICONS.crop, hunter: ICONS.bow, guard: ICONS.helmet, baker: ICONS.food });
const HAND =
    "<path d='M1.500 6.500l8-1.500 1.500 14-9 1.500z' fill='#8f1d14' stroke='#24170e' stroke-width='1.200'/><path d='M10.500 7c3-2.500 6.500-2.800 9.500-1l17.500 2.300c2.600.500 2.600 3.700 0 3.900l-12.500.300c2.300.900 2.200 3.600-.200 3.800 1.300 1.600.200 3.500-2 3.300-3 1.900-8 1.700-11.300-.600z' fill='#ecdcb8' stroke='#24170e' stroke-width='1.500' stroke-linejoin='round'/><path d='M25 12.500l-5.500.300M24.800 16.300l-5.300 0M14 8.200c3-1 5 0 6 1.800' fill='none' stroke='#24170e' stroke-width='1.200' stroke-linecap='round'/>",
  STROKE = [
    'M1 4C40 2 90 5.500 150 3.500S260 2 299 4.500',
    'M1 3C60 5.500 120 2 180 4S270 5 299 2.500',
    'M1 4.500C50 3 100 3 160 4.500S250 2.500 299 3.500',
  ].map(d =>
    svg(
      300,
      7,
      `<path d='${d}' fill='none' stroke='#24170e' stroke-opacity='.38' stroke-width='1.300' stroke-linecap='round'/>`,
    ),
  ),
  RING = svg(
    100,
    50,
    "<path d='M22 5C50 0 88 3 96 19c5 14-16 26-48 27C18 47 2 38 3 24 4 11 24 3 62 4' fill='none' stroke='#8f1d14' stroke-width='2.200' stroke-linecap='round' vector-effect='non-scaling-stroke'/>",
  ),
  LOZENGE = c => svg(12, 14, `<path d='M6.500 .8L11.300 6.500 5.700 13.200 .8 7.300z' ${c}/>`);

// A sheet of skin: mottled, with a few darker places and the pores where hair once was.
function skin() {
  const w = 256,
    h = 384,
    r = rng(1388),
    c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
    x = c.getContext('2d'),
    im = x.createImageData(w, h),
    grid = n => Array.from({ length: n * n }, () => r()),
    layers = [
      [3, 0.6],
      [7, 0.4],
    ].map(([n, k]) => [n, k, grid(n)]), // it repeats without a seam
    at = ([n, , g], u, v) => {
      const X = u * n,
        Y = v * n,
        i = Math.floor(X),
        j = Math.floor(Y),
        s = t => t * t * (3 - 2 * t),
        a = s(X - i),
        b = s(Y - j),
        q = (i, j) => g[(j % n) * n + (i % n)];
      return (
        (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b
      );
    };
  for (let j = 0, o = 0; j < h; j++)
    for (let i = 0; i < w; i++, o += 4) {
      let v = 0;
      for (const l of layers) v += l[1] * at(l, i / w, j / h);
      const k = 0.955 + 0.07 * v + 0.03 * (r() - 0.5),
        warm = v - 0.5;
      im.data[o] = 229 * k;
      im.data[o + 1] = (211 + 5 * warm) * k;
      im.data[o + 2] = (170 + 16 * warm) * k;
      im.data[o + 3] = 255;
    }
  x.putImageData(im, 0, 0);
  for (let i = 0; i < 420; i++) {
    const a = r() * w,
      b = r() * h;
    if (at(layers[0], a / w, b / h) < 0.5) continue;
    x.fillStyle = `rgba(96,66,32,${0.06 + 0.12 * r()})`;
    x.fillRect(a, b, 1, 1);
  }
  return `url(${c.toDataURL('image/png')})`;
}
// The outline of a leaf cut with a knife, by hand. Wide: how far in from the edge it may go.
let cut = Math.floor(Math.random() * 1e6);
function edge(wide = 5) {
  const r = rng(++cut),
    p = [],
    n = [7, 11, 7, 11];
  let d = r();
  for (let s = 0; s < 4; s++)
    for (let i = 0; i < n[s]; i++) {
      d = Math.max(0, Math.min(1, d + (r() - 0.5) * 0.7));
      const a = ((i + 0.15 + 0.7 * r()) / n[s]) * 100,
        t = i ? a : 0.6,
        q = (d * wide).toFixed(1);
      p.push(
        [
          `${t}% ${q}px`,
          `calc(100% - ${q}px) ${t}%`,
          `${100 - t}% calc(100% - ${q}px)`,
          `${q}px ${100 - t}%`,
        ][s],
      );
    }
  return `polygon(${p.join(',')})`;
}

const UP = ':is(*,#_#_)', // outweighs what PAGE says
  PAGE = ':is(.leaf,#menu,#title,#chart-card,.sketch,.page)',
  CSS = `
.vellum{--paper:#dfcda4;--ink:#24170e;--faint:#5d4630;--red:#8f1d14;--blue:#27466b;--tint:#fff;--text:Grenze,'Palatino Linotype',Palatino,Georgia,serif;--display:'Grenze Gotisch',Grenze,Georgia,serif;
 font:19px/1.4 var(--text)}
.vellum.dusk{--red:#74130c;--faint:#49331f;--blue:#1c3350}
.vellum ${PAGE}{inset:max(8px,env(safe-area-inset-top)) 8px max(8px,env(safe-area-inset-bottom));margin:0 auto;max-width:640px;color:var(--ink);background:var(--skin) var(--at,0 0)/256px 384px local,var(--tint);background-blend-mode:multiply;
 clip-path:var(--cut);font:19px/1.4 var(--text);transition:none;text-shadow:none}
.vellum .leaf{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto 1fr;padding:22px 16px 40px 44px;scroll-padding:70px 0 40px;overscroll-behavior:contain}
.vellum .leaf[hidden]{display:none}
.vellum .leaf>div{grid-area:2/1/3/3;min-width:0}
.vellum .leaf>h2{grid-area:1/1;margin:0 8px 12px 0}
.vellum ${PAGE} h2{font:500 38px/.95 var(--display);letter-spacing:.005em;text-wrap:balance}
.vellum ${PAGE} h2::first-letter{color:var(--red)}
.vellum .leaf h3,.vellum #extras>div>p,.vellum .rubric{font:600 21px/1.2 var(--text);color:var(--red);margin:24px 0 4px;opacity:1}
.vellum .leaf p{margin:5px 0;max-width:33em}
.vellum .leaf small,.vellum ${PAGE} small{color:var(--faint);font-size:17px;line-height:1.3;margin:0 0 6px;display:block}
.vellum .leaf small:empty{display:none}

/* Pages with bookmarks (binder.js): ribbons that hang over the upper edge, the open one in red. */
.vellum .leaf.bound{grid-template-rows:auto auto 1fr;padding-top:0;scroll-padding-top:96px}
.vellum .leaf.bound>h2{grid-area:2/1/3/3;margin-top:12px}.vellum .leaf.bound>div{grid-area:3/1/4/3}
.vellum .leaf.bound>.shut${UP}{top:14px;margin-top:14px;align-self:start}
.vellum .leaf.bound>.marks{grid-area:1/1/2/3;position:sticky;top:0;margin:0 -16px 0 -44px;padding:0 74px 8px 12px;background:var(--skin) var(--at,0 0)/256px 384px,var(--tint);background-blend-mode:multiply;z-index:2}
.vellum .marks{display:flex;gap:4px}
.vellum :is(.leaf,#chart)>.marks>button${UP}{flex:1 1 0;min-width:0;max-width:92px;min-height:70px;padding:13px 2px 12px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;font:600 16px/1 var(--text);color:var(--faint);text-align:center;border-radius:0;box-shadow:none}
.vellum :is(.leaf,#chart)>.marks>button${UP}::before{display:none!important}
.vellum .marks>button::after{content:'';width:25px;height:25px;order:-1;background:currentColor;-webkit-mask:var(--icon) 50%/contain no-repeat;mask:var(--icon) 50%/contain no-repeat}
.vellum :is(.leaf,#chart)>.marks>button[aria-current]${UP}{color:#f8e9cc;background:var(--red);clip-path:polygon(0 0,100% 0,100% 100%,50% calc(100% - 9px),0 100%);padding-bottom:16px;margin-bottom:-4px}
.vellum .marks>button:focus-visible,.vellum.pad .marks>button:focus{outline:2px solid var(--ink)!important;outline-offset:-4px}
.vellum .marks>button[aria-current]:focus-visible,.vellum.pad .marks>button[aria-current]:focus{outline-color:#f8e9cc!important}
@media(hover:hover){.vellum:not(.pad) .marks>button:not([aria-current]):hover{color:var(--ink)}}
.vellum #chart>.marks{left:14px;top:0;padding-top:env(safe-area-inset-top);width:min(calc(100% - 92px),480px)}
.vellum #chart>.marks>button${UP}:not([aria-current]){color:#fff6e2;background:#1c130cb0}
.vellum #chart>.marks>button:focus-visible,.vellum.pad #chart>.marks>button:focus{outline-color:#fff6e2!important}
.vellum .leaf .have{display:flex;max-width:none;font-size:20px;margin:4px 0}.vellum .leaf .have b{font-weight:600;color:var(--ink)}
.vellum .leaf .does{grid-template-columns:118px 1fr;max-width:none}
.vellum .leaf kbd{font-weight:600;font-size:17px;line-height:1.25;color:var(--ink);background:#fff6;border:0;box-shadow:inset 0 0 0 1.5px #24170e70;border-radius:5px 7px 4px 6px}
.vellum .leaf:is(.bound,#how) .pick>span:empty{display:none}
.vellum .leaf.bound .way[data-icon]{min-height:70px}.vellum .leaf.bound .way[data-icon]::after{width:40px;height:40px;top:13px;right:8px;opacity:.8}

/* What can be pressed: words with a lozenge in the margin and a pen stroke under them. */
.vellum ${PAGE} button{position:relative;display:block;width:fit-content;max-width:100%;min-height:46px;margin:0;padding:9px 6px 11px 0;background:none;border:0;border-radius:0;box-shadow:none;color:var(--ink);font:600 20px/1.2 var(--text);text-align:left;text-wrap:pretty}
.vellum ${PAGE} button[hidden]{display:none}
.vellum ${PAGE} button::before{content:'';position:absolute;left:-23px;top:15px;width:11px;height:13px;background:${LOZENGE("fill='#8f1d14'")} 0 0/100% 100%}
.vellum ${PAGE} button.quiet{font-weight:400}
.vellum ${PAGE} button.quiet::before{background-image:${LOZENGE("fill='none' stroke='#8f1d14' stroke-width='1.300'")}}
.vellum ${PAGE} :is(button:focus-visible,button:active)::before,.vellum.pad ${PAGE} button:focus::before{left:-41px;top:10px;width:36px;height:22px;background-image:${svg(40, 24, HAND)}}
@media(hover:hover){.vellum:not(.pad) ${PAGE} button:not(.shut):hover::before{left:-41px;top:10px;width:36px;height:22px;background-image:${svg(40, 24, HAND)}}}
.vellum ${PAGE} button:focus{outline:none}
.vellum ${PAGE} button:disabled{opacity:.55}
.vellum .leaf .way{position:relative;margin:0;padding-bottom:7px;background:${STROKE[0]} 0 100%/100% 7px no-repeat}
.vellum .leaf .way:nth-child(3n+1){background-image:${STROKE[1]}}.vellum .leaf .way:nth-child(3n+2){background-image:${STROKE[2]}}
.vellum .leaf .way>button${UP}{position:static;margin:0;width:100%;padding-right:0}
.vellum .leaf .way>button${UP}::before{margin-top:0}
.vellum .leaf .way>button::after{content:'';position:absolute;inset:0 0 0 -44px}
.vellum .leaf .way>small${UP}{margin:-7px 0 5px}

/* A drawing beside it. */
.vellum .leaf .way[data-icon]{padding-right:70px;min-height:86px}
.vellum .leaf .way[data-icon]::after{position:absolute;right:4px;top:12px;width:54px;height:54px}
.vellum .leaf.low>div>p:first-child{font-size:23px;line-height:1.25}

/* Talking: what somebody says stands large, and the answers are counted for whoever has keys. */
.vellum .leaf .says{font-size:23px;line-height:1.25}
.vellum .leaf .chips{gap:2px 4px;margin:0 0 6px -10px}
.vellum .leaf .chips>button${UP},.vellum .leaf .sides>button${UP}{padding:8px 10px 10px;text-align:center;font-weight:400}
.vellum .leaf .chips>button${UP}:not([aria-pressed=true]){background:${STROKE[1]} 50% calc(100% - 7px)/calc(100% - 20px) 5px no-repeat}
.vellum .leaf :is(.chips,.sides)>button${UP}::before,.vellum .leaf :is(.chips,.sides)>button:is(:hover,:focus,:active)::before{display:none!important}
.vellum .leaf :is(.chips,.sides)>button[aria-pressed=true]${UP}{background:${RING} 0 0/100% 100%;font-weight:600}
.vellum .leaf :is(.chips,.sides)>button:focus-visible,.vellum.pad .leaf :is(.chips,.sides)>button:focus{outline:2px solid var(--ink);outline-offset:-3px}
@media(hover:hover){.vellum:not(.pad) .leaf :is(.chips,.sides)>button:hover{color:var(--red)}
.vellum:not(.pad,.thumbs) .leaf button[data-n]:not(:hover,:focus-visible)::before{content:attr(data-n);background:none;font:600 18px/1 var(--text);color:var(--red);top:12px}}

/* Buying, selling and a chest: theirs and yours, a line each. */
.vellum .leaf .purse{max-width:none;font-size:20px;padding:10px 78px 12px 44px;margin:0 -16px 6px -44px;background:${STROKE[2]} 44px 100%/calc(100% - 60px) 7px no-repeat,var(--skin) 0 0/256px 384px,var(--tint);background-blend-mode:normal,multiply}
.vellum .leaf .purse b::after{display:none!important}
.vellum .leaf .purse b{font-weight:600;color:var(--ink);display:flex;align-items:center;gap:7px}
.vellum .leaf .purse b::before{content:'';width:22px;height:22px;background:currentColor;-webkit-mask:var(--icon) 50%/contain no-repeat;mask:var(--icon) 50%/contain no-repeat}
.vellum .leaf .ware${UP}{display:flex;width:100%;min-height:52px;padding:8px 2px 10px 0;font-weight:400;background:${STROKE[0]} 0 100%/100% 7px no-repeat}
.vellum .leaf .ware${UP}::before{top:19px}
.vellum .leaf .ware[data-icon]::after{content:'';order:-1;flex:none;width:30px;height:30px;background:currentColor;-webkit-mask:var(--icon) 50%/contain no-repeat;mask:var(--icon) 50%/contain no-repeat}
.vellum .leaf .ware b,.vellum .leaf .ware span{color:inherit}
.vellum .leaf .ware span{font-weight:600}
.vellum .leaf .ware[aria-expanded=true] b{font-weight:600}
.vellum .leaf .ware.not :is(b,span),.vellum .leaf .ware.not::after{opacity:.55}
.vellum .leaf .offer-of{padding:4px 0 12px 40px}

/* The way out is a seal. */
.vellum :is(.leaf,.top)>.shut${UP},.vellum #chart-shut${UP}{grid-area:1/2/3/3;position:sticky;top:0;right:auto;z-index:2;justify-self:end;width:50px;min-width:0;height:50px;min-height:0;padding:0;overflow:hidden;font-size:0;color:#0000;background:radial-gradient(circle at 36% 30%,#c4483a,#8f1d14 46%,#64100a);border-radius:47% 53% 44% 56%/54% 45% 55% 46%;box-shadow:inset 0 0 0 5px #7c170f,inset 1px 2px 3px 5px #d4604f88,0 1px 3px #0006;text-align:center}
.vellum :is(.leaf,.top)>.shut${UP}[hidden]{display:none}
.vellum :is(.leaf,.top)>.shut${UP}${UP}::before,.vellum #chart-shut${UP}${UP}::before{content:'';position:absolute;left:14px!important;top:14px!important;width:22px!important;height:22px!important;background:${svg(24, 24, "<path d='M5 4.500C10 9 14 14 19.500 19.500M19 4C14 10 9 14 4.500 20' fill='none' stroke='#f3d9c4' stroke-width='3' stroke-linecap='round'/>")} 0 0/100% 100%!important}
.vellum :is(.leaf,.top)>.shut${UP}:focus-visible,.vellum.pad :is(.leaf,.top)>.shut${UP}:focus{outline:3px solid var(--ink);outline-offset:-1px}

/* Choosing one of a few: a ring drawn round it. */
.vellum .leaf .pick{gap:4px 6px;margin:12px 0 4px}
.vellum .leaf .pick>button${UP}{padding:8px 17px 10px;min-width:58px;text-align:center;font-weight:400}
.vellum .leaf .pick>button${UP}::before,.vellum .leaf .pick>button:is(:hover,:focus,:active)::before{display:none!important}
.vellum .leaf .pick>button[aria-pressed=true]${UP},.vellum #extras button[aria-pressed=true]${UP}{background:${RING} 0 0/100% 100%;font-weight:600}
.vellum .leaf .pick>button:focus-visible,.vellum.pad .leaf .pick>button:focus{outline:2px solid var(--ink);outline-offset:-3px}
.vellum input[type=range]{appearance:none;-webkit-appearance:none;background:${STROKE[1]} 0 50%/100% 9px no-repeat;height:44px;margin:0}
.vellum input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:30px;background:${LOZENGE("fill='#8f1d14'")} 0 0/100% 100%;border:0}
.vellum input[type=range]::-moz-range-thumb{width:26px;height:30px;background:${LOZENGE("fill='#8f1d14'")} 0 0/100% 100%;border:0;border-radius:0}
.vellum input[type=range]:focus-visible,.vellum.pad input[type=range]:focus{outline:2px solid var(--ink);outline-offset:0}
.vellum .leaf .bar{height:9px;margin:5px 0 4px;border-radius:0;background:${STROKE[2]} 0 50%/100% 7px no-repeat}
.vellum .leaf .bar::before{content:'';position:absolute;left:50%;top:-1px;width:1.5px;height:11px;background:var(--ink);opacity:.5}
.vellum .leaf .bar i{border-radius:2px 5px 3px 4px;top:2px;bottom:2px}

/* Title and pause. */
.vellum #title{top:auto;display:block;padding:20px 20px 16px 48px}
.vellum #title h1{font:500 clamp(68px,20vw,92px)/.8 var(--display);letter-spacing:-.005em;margin:0 0 12px -4px}
.vellum #title h1::first-letter{color:var(--red)}
.vellum #title>p{line-height:1.3}
.vellum #title .row,.vellum #menu .row{display:block;margin:8px 0 0}
.vellum #title[hidden],.vellum #menu[hidden]{display:none}
.vellum #go${UP}{font-size:25px}
.vellum #menu #test${UP}{display:none}
.vellum #title #test0:not([hidden])${UP}{font-size:17px;min-height:40px;padding:6px 0 8px;color:var(--faint)}
.vellum #menu{display:block;padding:22px 18px 30px 46px}
.vellum #menu>.row{margin:10px 0 0}
.vellum #back${UP}{font-size:25px}
.vellum #menu p{font-size:17px;color:var(--faint)}
.vellum #menu #keys{margin-top:18px}
.vellum #menu #keys::before{content:'How it is played';display:block;font:600 21px/1.2 var(--text);color:var(--red);margin-bottom:4px}
.vellum #title #test0${UP}{order:9}
.vellum #menu #report{font-size:15px;opacity:.8;margin-top:12px}
.vellum :is(#title,#menu) button>small{font-weight:400;margin:1px 0 0}
.vellum #extras .row{display:flex;flex-wrap:wrap;gap:0 52px;margin:0}
.vellum #extras button${UP}{font-size:19px}
.vellum #extras summary{box-shadow:none;padding:0;font:600 20px/1.2 var(--text)}
.vellum #extras summary:focus-visible,.vellum.pad summary:focus{outline:2px solid var(--ink)}
#veil{display:none}
.vellum #veil{display:block;position:fixed;inset:0;pointer-events:none;background:#120c07;opacity:0;transition:opacity .35s}
.vellum:has(.leaf:not([hidden],.low),#menu:not([hidden])) #veil{opacity:.55}
/* A page that leaves the world above it in sight, as when talking to somebody. */
.vellum .leaf.low${UP}{top:44%}

/* While playing. */
.vellum .hud{font:500 18px/1.1 var(--text);color:#f6ead0;background:#1c130ca8;opacity:1;box-shadow:inset 0 0 0 1.5px #f6ead042;border-radius:49% 51% 47% 53%/52% 48% 53% 47%;text-shadow:none}
.vellum .hud:active{background:#8f1d14cc}
.vellum.thumbs [data-icon]::after,.vellum .way[data-icon]::after,.vellum :is(#map,#book,#pause)::after{content:'';display:block;width:var(--i,26px);height:var(--i,26px);margin:0 auto;background:currentColor;-webkit-mask:var(--icon) 50%/contain no-repeat;mask:var(--icon) 50%/contain no-repeat}
.vellum.thumbs.play .hud[data-icon],.vellum.play:not(.held) :is(#map,#book,#pause){display:flex;flex-direction:column-reverse;align-items:center;justify-content:center;gap:1px}
.vellum .hud[data-icon][hidden]{display:none!important}
.vellum :is(#map,#book,#pause){width:52px;height:52px;padding:0;font-size:0;gap:0;top:max(14px,env(safe-area-inset-top))}
.vellum.thumbs :is(#rest,.offer.round)[data-icon]{font-size:14px;width:66px;height:66px}
.vellum.thumbs.play .offer.round[data-icon]:not([hidden]){display:flex}
.vellum .offer.main{--i:40px;font-size:17px}
.vellum .offer:not(.main,.round){border-radius:14px 9px 16px 10px/11px 15px 9px 14px;padding:8px 20px 10px;font-size:21px;background:#1c130cd0;text-align:left;text-wrap:balance}
.vellum #act-take{box-shadow:inset 0 0 0 2px #e0b98a}
.vellum #stick{box-shadow:inset 0 0 0 2px #f6ead05c;border-radius:49% 51% 48% 52%/51% 49% 52% 48%}
.vellum #stick.fast{box-shadow:inset 0 0 0 3px #d9583f}.vellum #stick.fast i{background:#d9583f}
.vellum #hint{font:500 21px/1.3 var(--text);color:#fbf1da;left:50%;right:auto;translate:-50% 0;width:max-content;max-width:min(560px,calc(100vw - 32px));padding:0;text-shadow:none}
.vellum:not(.thumbs) #hint{bottom:5%}
.vellum #hint p{width:fit-content;max-width:100%;padding:8px 18px 10px;text-wrap:balance;background:#1c130cc4;border-radius:15px 10px 17px 11px/12px 16px 10px 15px}
.vellum #hint p:not(:last-child){color:#e6d6b4;background:#1c130c94}
.vellum.pad .offer[data-pad]::before{background:#f6ead0}
.vellum.pad .offer[data-icon]::after{display:none}
.vellum.pad .offer.round[data-icon]{display:none!important}

/* Beside a held mouse: what can be done here, and the key for it. */
.vellum.play.held:not(.pad) .offer[data-key]:is(#act-take,#act-make,#act-creep):not([hidden]){display:block;opacity:1}
.vellum.held:not(.pad) .offer[data-key]::before{content:attr(data-key);display:inline-block;min-width:28px;margin-right:12px;border-radius:5px 7px 4px 6px;line-height:28px;font-size:18px;text-align:center;color:#24170e;background:#f6ead0}

@media(orientation:landscape){.vellum.thumbs #hint{max-width:min(560px,calc(100vw - 300px))}}
.vellum #book{left:calc(max(14px,env(safe-area-inset-left,0px)) + 62px)}

/* Over the thumb that walks, since that is what it changes. */
.vellum.thumbs:not(.pad) #act-creep{left:calc(max(24px,env(safe-area-inset-left,0px)));right:auto;bottom:calc(max(24px,env(safe-area-inset-bottom,0px)) + 146px)!important}
@media(orientation:portrait){.vellum.thumbs #hint{top:calc(max(14px,env(safe-area-inset-top)) + 66px);bottom:auto}}

/* The map. */
.vellum #chart{background:#cbb383}
.vellum #chart>canvas{filter:sepia(.42) saturate(.95) brightness(.97)}
.vellum #chart-told{left:16px;top:calc(env(safe-area-inset-top,0px) + 84px);font:600 20px/1.2 var(--text)}
.vellum #chart-key{left:14px;top:calc(env(safe-area-inset-top,0px) + 116px);font:17px/1.3 var(--text);gap:3px;padding:7px 14px 8px 10px;background:#1c130c9c;border-radius:10px 7px 12px 8px}
.vellum :is(#chart-told,#chart-key){color:#fff6e2;text-shadow:0 0 3px #1c130c,0 0 8px #1c130c,0 0 2px #1c130c}
.vellum #chart-shut${UP}{position:absolute;top:max(14px,env(safe-area-inset-top));right:14px}
.vellum #chart-tools button${UP}{width:52px;height:52px;font:600 21px/1 var(--text);color:#f6ead0;background:#1c130cd0;border-radius:49% 51% 47% 53%/52% 48% 53% 47%;box-shadow:inset 0 0 0 1.5px #f6ead042}
.vellum #chart-card{inset:auto 8px max(8px,env(safe-area-inset-bottom));padding:18px 20px 12px 48px}
.vellum #chart-card .row{display:block;margin:4px 0 0}
.vellum #chart-card p{font-size:19px}

/* Drawing a cabin. */
.vellum .sketch{padding:16px 16px 12px 40px;gap:8px;align-items:flex-start;scrollbar-width:none}
.vellum .sketch .top h2{font-size:34px}
.vellum .sketch canvas{width:min(100%,calc(100dvh - 420px));border-radius:3px 6px 4px 7px;box-shadow:0 0 0 1.5px var(--ink)}
.vellum .sketch .say b{color:var(--red);font-weight:600}
.vellum .sketch .say{min-height:2.7em}
.vellum .sketch .row{gap:0 50px}

/* Looking on. */
.vellum #watch{color:#f6ead0}
.vellum #watch h2{font:500 28px/1 var(--display);color:#f6ead0;margin-bottom:5px}
.vellum #watch p{font:19px/1.35 var(--text);text-shadow:0 0 5px #000,0 1px 2px #000}
.vellum #watch .soon{font:17px/1.3 var(--text);color:#e9b98a}
.vellum #watch .dark b{font:500 46px/1 var(--display)}.vellum #watch .dark span{font-size:20px}
.vellum #watch button{font:500 18px/1.1 var(--text);color:#f6ead0;background:#1c130cb0;border-radius:13px 9px 15px 10px/10px 14px 9px 13px;box-shadow:inset 0 0 0 1.5px #f6ead042}
.vellum #watch .row button[aria-pressed=true]{color:#24170e;background:#ead7ab}
.vellum #watch .row button:nth-child(even){border-radius:10px 14px 9px 13px/13px 9px 14px 10px}
.vellum #cinema{font-family:var(--text)}
.vellum input[type=text]{font:20px/1.2 var(--text);color:var(--ink);background:${STROKE[0]} 0 100%/100% 7px no-repeat;border:0;border-radius:0;padding:8px 2px}

/* On a wide screen the title and pause stand at the left, and the world beside them. */
@media(min-width:800px){
.vellum .leaf .does{grid-template-columns:168px 1fr}
.vellum #title{left:40px;right:auto;bottom:40px;width:440px;max-width:none;padding:30px 34px 26px 60px}
.vellum #menu{left:40px;right:auto;width:560px;max-width:none;padding:30px 34px 30px 60px}
.vellum .leaf{padding:30px 28px 50px 62px}
.vellum .leaf.low${UP}{top:max(8px,env(safe-area-inset-top));margin-right:40px;max-width:520px}
.vellum #chart-card{margin-left:32px;max-width:460px}
}
@media(max-height:480px){.vellum #title{top:8px;left:max(8px,env(safe-area-inset-left));right:auto;width:350px;padding-top:12px;overflow-y:auto}.vellum #title h1{font-size:56px;margin-bottom:4px}.vellum #title .row{margin:0}.vellum #title button${UP}{min-height:38px;padding:5px 0 6px}.vellum #title button${UP}::before{margin-top:-4px}.vellum .leaf.low${UP}{top:8px;margin-right:8px;max-width:56vw}.vellum #hint{font-size:18px;left:50%}}
.vellum.big :is(#hint,#menu>*,#title>*,.leaf>div,.leaf>h2){zoom:1.18}`;

export function vellum() {
  const { body, head } = document;
  for (const [name, url, weight] of [
    ['Grenze', new URL('./fonts/grenze.woff2', import.meta.url), '100 900'],
    ['Grenze Gotisch', new URL('./fonts/grenze-gotisch.woff2', import.meta.url), '100 900'],
  ]) {
    const f = new FontFace(name, `url(${url})`, { weight, display: 'swap' });
    document.fonts.add(f);
    f.load().catch(() => {}); // then the letters are plainer
  }
  const icons = Object.entries(ICONS).map(([k, d]) => `[data-icon=${k}]{--icon:${svg(24, 24, d)}}`);
  icons.unshift(`[data-icon]{--icon:${svg(24, 24, ICONS.nobody)}}`); // without one of its own it would be a black square
  head.append(
    Object.assign(document.createElement('style'), { id: 'vellum-style', textContent: CSS + icons.join('') }),
  );
  body.classList.add('vellum');
  body.style.setProperty('--skin', skin());
  body.append(Object.assign(document.createElement('div'), { id: 'veil' }));
  const leaf = el => {
      el.style.setProperty('--cut', edge());
      el.style.setProperty(
        '--at',
        `${-Math.floor(Math.random() * 256)}px ${-Math.floor(Math.random() * 384)}px`,
      );
    },
    seen = new WeakSet(),
    look = () => {
      for (const el of document.querySelectorAll(PAGE))
        if (!seen.has(el)) {
          seen.add(el);
          leaf(el);
        }
    };
  new MutationObserver(look).observe(body, { childList: true });
  look();
  return {
    leaf,
    hour(k) {
      const mix = (a, b) => Math.round(a + (b - a) * k);
      body.style.setProperty('--tint', `rgb(${mix(255, 232)} ${mix(255, 196)} ${mix(255, 146)})`);
      body.classList.toggle('dusk', k > 0.5);
    },
  };
}

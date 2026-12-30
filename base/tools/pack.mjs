// Puts one game and the base side by side in a folder that can be served or shared: node base/tools/pack.mjs game out-folder [page.html]
// page.html: another page of the same game than index.html, which is then the one that opens; what only it needs is named in its <meta name="needs">.
// Prints the files as the publishing tool wants them.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { join } from './join.mjs';
const root = path.resolve(import.meta.dirname, '../..'),
  LEAVE = ['tools', 'server', 'starter', 'bench', 'tests', 'prompts', 'game.json'],
  MOST = 512; // files a published page may have

// Which base this is: the last commit that touched it, and its day. "+" means it has changed since.
export function baseStamp() {
  if (process.env.BASE_STAMP) return process.env.BASE_STAMP;
  const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8' }).trim();
  try {
    return (
      git('log', '-1', '--format=%h, %cs', '--', 'base') +
      (git('status', '--porcelain', '--', 'base') ? '+' : '')
    );
  } catch {
    return 'unknown';
  }
}
// Other folders a game loads from: those its page's import map names, such as "valley/": "../valley/". The base is always one.
const others = game => [
  ...new Set([
    'base',
    ...[
      ...fs
        .readFileSync(path.join(root, game, 'index.html'), 'utf8')
        .matchAll(/"([\w-]+)\/":\s*"(?:\.\.\/)+\1\/"/g),
    ].map(m => m[1]),
  ]),
];
// The files of the base, and of any other folder, that a game loads, found by following its page and its imports; the licence goes with three.js.
function reach(game, page) {
  const seen = new Set(),
    base = path.join(root, 'base'),
    names = others(game),
    go = f => {
      if (seen.has(f) || !fs.statSync(f, { throwIfNoEntry: false })?.isFile()) return; // words in a text can look like an import, too
      seen.add(f);
      const s = fs.readFileSync(f, 'utf8');
      for (const m of s.matchAll(
        /(?:from\s*|import\s*\(?\s*|new URL\(\s*|(?:src|href)=)["']([^"'\n]+)["']/g,
      )) {
        const n = m[1];
        if (names.includes(n.split('/')[0]) && n.includes('/')) go(path.join(root, n));
        else if (!/^[a-z]+:|^#|^\//i.test(n)) go(path.resolve(path.dirname(f), n));
      }
    };
  go(path.join(root, game, page));
  seen.add(path.join(base, 'vendor/THREE-LICENSE.txt'));
  return seen;
}
export function pack(game, out, page = 'index.html') {
  const pages = fs.readdirSync(path.join(root, game)).filter(f => f.endsWith('.html')),
    needs = pages
      .filter(f => f !== page)
      .flatMap(
        f =>
          fs
            .readFileSync(path.join(root, game, f), 'utf8')
            .match(/<meta name="needs" content="([^"]+)"/)?.[1]
            .split(' ') ?? [],
      ),
    apart = new Set(
      [...pages.filter(f => f !== page && f !== 'index.html'), ...needs].map(f => path.join(root, game, f)),
    ),
    used = reach(game, page),
    copy = (from, to) => {
      for (const e of fs.readdirSync(from, { withFileTypes: true })) {
        const a = path.join(from, e.name);
        if (
          /^\./.test(e.name) ||
          apart.has(a) ||
          LEAVE.includes(e.name) ||
          e.name.endsWith('.md') ||
          // of a game's film/ only what it shows itself, not what trailers are shot with
          (!e.isDirectory() && a.startsWith(path.join(root, game, 'film') + path.sep) && !used.has(a)) ||
          (used &&
            !e.isDirectory() &&
            from !== path.join(root, game) &&
            !a.startsWith(path.join(root, game) + path.sep) &&
            !used.has(a))
        )
          continue;
        const b = path.join(to, e.name);
        if (e.isDirectory()) copy(a, b);
        else {
          fs.mkdirSync(to, { recursive: true });
          fs.copyFileSync(a, b);
        }
      }
    };
  copy(path.join(root, game), out);
  for (const o of others(game)) copy(path.join(root, o), path.join(out, o));
  // whatever was made by others goes with its licence, all of them in one file
  const from = path.join(root, 'base/licences'),
    to = path.join(out, 'base/licences.txt');
  fs.writeFileSync(
    to,
    fs
      .readdirSync(from)
      .sort()
      .map(f => `==== ${f}\n\n${fs.readFileSync(path.join(from, f), 'utf8').trim()}\n`)
      .join('\n'),
  );
  if (page !== 'index.html') fs.renameSync(path.join(out, page), path.join(out, 'index.html'));
  const i = path.join(out, 'index.html'),
    s = fs
      .readFileSync(i, 'utf8')
      .replace(new RegExp(`(\\.\\./)+(${others(game).join('|')})/`, 'g'), './$2/');
  fs.writeFileSync(
    i,
    s.replace(
      '</head>',
      () =>
        `<meta name="base" content="${baseStamp()}">\n<meta name="made" content="${new Date().toISOString()}">\n</head>`,
    ),
  );
  join(out, others(game));
  return fs
    .readdirSync(out, { recursive: true, withFileTypes: true })
    .filter(e => e.isFile())
    .map(e => path.join(e.parentPath, e.name))
    .map(f => ({ as: path.relative(out, f), path: path.resolve(f) }));
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [, , game, out, page] = process.argv;
  if (!game || !out || fs.existsSync(out)) {
    console.error('Give a game and a folder that does not exist yet');
    process.exit(1);
  }
  const l = pack(game, out, page);
  if (l.length > MOST) console.error(`${l.length} files, and only ${MOST} can be published`);
  console.log(JSON.stringify(l));
}

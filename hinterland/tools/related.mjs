// The tests that load what was changed, and no others: node hinterland/tools/related.mjs [since] [--list]
// since: a commit to compare with; without it, what is not yet committed. It follows the files each test imports or names, so it can miss what is put
// together while running. All the tests are still run before a new version goes on the link.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)),
  args = process.argv.slice(2),
  since = args.find(a => a !== '--list') ?? 'HEAD',
  git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean),
  changed = new Set([
    ...git('diff', '--name-only', '--no-renames', since),
    ...git('ls-files', '--others', '--exclude-standard'),
  ]),
  code = /\.(m?js|json)$/,
  seen = new Map();

// The files of this repository that one file names in quotes.
function names(file) {
  if (!seen.has(file)) {
    const l = [];
    seen.set(file, l);
    if (/\.m?js$/.test(file) && fs.existsSync(path.join(root, file)))
      for (const [, , s] of fs
        .readFileSync(path.join(root, file), 'utf8')
        .matchAll(/(['"`])([\w./-]+\.\w+)\1/g)) {
        const to = s.startsWith('.') ? path.posix.join(path.posix.dirname(file), s) : s;
        if (changed.has(to) || (code.test(to) && fs.existsSync(path.join(root, to)))) l.push(to);
      }
  }
  return seen.get(file);
}
function loads(test) {
  const todo = [test],
    all = new Set(todo);
  while (todo.length) for (const f of names(todo.pop())) if (!all.has(f)) (all.add(f), todo.push(f));
  return [...all].some(f => changed.has(f));
}
const all = fs.readdirSync(path.join(root, 'hinterland/tests')).filter(f => f.endsWith('.test.mjs')),
  tests = all.map(f => 'hinterland/tests/' + f).filter(loads);
console.log(`${changed.size} changed files, ${tests.length} of ${all.length} test files load them`);
if (args.includes('--list')) console.log(tests.join('\n'));
else if (tests.length)
  process.exitCode = spawnSync('node', ['--test', ...tests], { cwd: root, stdio: 'inherit' }).status ?? 1;

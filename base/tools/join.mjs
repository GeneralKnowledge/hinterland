// Joins the many files of a packed game into a few, so that it opens faster over the network and stays under the number of files a page may have.
// esbuild does the joining, fetched by npx the first time. What a game loads only when wanted (a film, the choir) keeps a file of its own.
// The words stay readable, so a fault reported from somebody's phone still names the function it happened in.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
const ESBUILD = 'esbuild@0.25.12';

// out: the packed folder, whose page starts js/main.js, or whichever script of js/ it names. names: the folders its import map names. Gives false, with nothing changed, if it could not be done.
export function join(out, names) {
  out = path.resolve(out);
  const page = path.join(out, 'index.html'),
    first =
      fs.readFileSync(page, 'utf8').match(/<script type="module" src="(js\/[^"]+)"/)?.[1] ?? 'js/main.js',
    name = path.basename(first),
    main = path.join(out, first);
  if (!fs.existsSync(main)) return false;
  const from = fs.mkdtempSync(path.join(path.dirname(out), '.join-')),
    meta = path.join(from, 'meta.json'),
    made = path.join(from, 'made'),
    src = path.join(from, 'src'),
    scripts = [];
  try {
    fs.cpSync(out, src, { recursive: true });
    const beside = new Set(); // files asked for by their address: they stay where they are
    for (const e of fs.readdirSync(src, { recursive: true })) {
      if (!e.endsWith('.js')) continue;
      scripts.push(e);
      const f = path.join(src, e),
        s = fs.readFileSync(f, 'utf8');
      for (const m of s.matchAll(/new URL\(\s*'([^']+)',\s*import\.meta\.url/g))
        beside.add(path.normalize(path.join(path.dirname(e), m[1])));
      // where a file lay before it was joined
      if (s.includes('import.meta.url'))
        fs.writeFileSync(
          f,
          s.replaceAll('import.meta.url', `new URL('${path.posix.relative('js', e)}', import.meta.url)`),
        );
    }
    execFileSync(
      'npx',
      [
        '--yes', ESBUILD, path.join(src, first), '--bundle', '--splitting', '--format=esm', '--charset=utf8', '--log-level=warning', '--log-override:duplicate-case=error', '--log-override:duplicate-object-key=error', '--log-override:duplicate-class-member=error',
        ...names.map(n => `--alias:${n}=${path.join(src, n)}`),
        `--outdir=${made}`, '--entry-names=[name]', '--chunk-names=part-[name]-[hash]', `--metafile=${meta}`,
      ],
      { cwd: from, stdio: ['ignore', 'ignore', 'inherit'] },
    ); // prettier-ignore
    for (const e of scripts) {
      if (beside.has(e)) continue;
      fs.rmSync(path.join(out, e));
      for (
        let d = path.dirname(path.join(out, e));
        d !== out && !fs.readdirSync(d).length;
        d = path.dirname(d)
      )
        fs.rmdirSync(d);
    }
    fs.cpSync(made, path.join(out, 'js'), { recursive: true });
    // the parts the game needs at once are asked for together with the first
    const parts = JSON.parse(fs.readFileSync(meta, 'utf8')).outputs,
      need = new Set(),
      go = k => {
        for (const i of parts[k].imports)
          if (i.kind === 'import-statement' && parts[i.path] && !need.has(i.path)) {
            need.add(i.path);
            go(i.path);
          }
      };
    go(Object.keys(parts).find(k => path.basename(k) === name));
    const links = [...need].map(k => `<link rel="modulepreload" href="js/${path.basename(k)}">\n`).join('');
    fs.writeFileSync(
      page,
      fs
        .readFileSync(page, 'utf8')
        .replace(/<script type="importmap">[\s\S]*?<\/script>\n?/, '')
        .replace(`src="${first}"`, `src="js/${name}"`)
        .replace('</head>', () => links + '</head>'),
    );
    return true;
  } catch (e) {
    console.error(`The files were not joined: ${String(e.message).trim().split('\n').slice(0, 4).join(' ')}`);
    return false;
  } finally {
    fs.rmSync(from, { recursive: true, force: true });
  }
}

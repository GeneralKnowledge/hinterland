// Stills of the war: node saga/tools/war-test.mjs out.jpg "[kind,seconds,[eye],[at],fov,T]" ... (kind: stand, fight, after; eye and at are metres right, up, ahead of him)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process'; import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright'), root = path.resolve(import.meta.dirname, '../..'), types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURI(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(d); }); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('pageerror', e => console.log('PAGE', e.stack)); p.on('console', m => console.log(m.text().slice(0, 1500)));
await p.goto(`http://localhost:${srv.address().port}/saga/tools/town-test.html?war`); await p.waitForFunction(() => window.warready, null, { timeout: 240000 });
const [, , out, ...l] = process.argv, dir = fs.mkdtempSync('/tmp/war-');
for (const [i, a] of l.entries()) { const [d, ms] = await p.evaluate(a => battle(...a), JSON.parse(a)); fs.writeFileSync(`${dir}/${i}.jpg`, Buffer.from(d, 'base64')); console.log(a, ms | 0, 'ms'); }
await b.close(); srv.close();
spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/%d.jpg`, '-vf', `tile=2x${Math.ceil(l.length / 2)}`, '-frames:v', '1', out], { stdio: 'inherit' });

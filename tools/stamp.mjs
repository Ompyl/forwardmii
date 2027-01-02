// node tools/stamp.mjs: run before every commit. Puts a content hash behind each script and style in index.html,
// so that browsers load changed files at once instead of using their cached copy. The modules of the editor name each other without
// a hash, for them the page gets a list (import map) that adds it.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
const root = new URL('..', import.meta.url), page = new URL('index.html', root), old = readFileSync(page, 'utf8'), stamped = f => `${f}?v=${createHash('sha1').update(readFileSync(new URL(f, root), 'utf8').replaceAll('\r\n', '\n')).digest('hex').slice(0, 8)}`;
const parts = readdirSync(new URL('js/editor/', root)).filter(f => f.endsWith('.js') && f !== 'main.js').sort().map(f => 'js/editor/' + f);
const now = old.replace(/<!-- editor -->[^]*<!-- \/editor -->/, `<!-- editor -->\n<script type="importmap">{ "imports": {\n${parts.map(f => `  "./${f}": "./${stamped(f)}"`).join(',\n')}\n} }</script>\n<script type="module" src="${stamped('js/editor/main.js')}"></script>\n<!-- /editor -->`)
  .replace(/(src|href)="((?:js\/)?[\w-]+\.(?:js|css))(?:\?v=\w+)?"/g, (_, a, f) => `${a}="${stamped(f)}"`);
if (now !== old) writeFileSync(page, now); console.log(now === old ? 'nothing changed' : 'index.html updated');

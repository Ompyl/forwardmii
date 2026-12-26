// node tools/stamp.mjs: run before every commit. Writes the modules with a hash of their contents into index.html (an import map),
// so that browsers load changed files at once instead of using their cached copy.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('..', import.meta.url),
  page = new URL('index.html', root),
  old = readFileSync(page, 'utf8'),
  stamped = f =>
    `${f}?v=${createHash('sha1')
      .update(readFileSync(new URL(f, root), 'utf8').replaceAll('\r\n', '\n'))
      .digest('hex')
      .slice(0, 8)}`;
const files = readdirSync(new URL('js/', root), { recursive: true })
    .map(f => 'js/' + f.replaceAll('\\', '/'))
    .filter(f => f.endsWith('.js') && f !== 'js/app.js')
    .sort(),
  map = files.map(f => `          "./${f}": "./${stamped(f)}"`).join(',\n');
const now = old.replace(/href="style\.css[^"]*"/, `href="${stamped('style.css')}"`).replace(
  /<!-- modules -->[^]*<!-- \/modules -->/,
  `<!-- modules -->
    <script type="importmap">
      {
        "imports": {
${map}
        }
      }
    </script>
    <script type="module" src="${stamped('js/app.js')}"></script>
    <!-- /modules -->`,
);
if (now !== old) writeFileSync(page, now);
console.log(now === old ? 'nothing changed' : 'index.html updated');

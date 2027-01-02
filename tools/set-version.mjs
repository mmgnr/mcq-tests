// Stamp a version on the shared files (js/app.js, style.css, config.js) in every page,
// so browsers fetch the new copy right after an update instead of an old cached one.
// Run before each push that changes one of those files:
//   node tools/set-version.mjs            (version = current date and time)
//   node tools/set-version.mjs 2027-01-02a
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const v = process.argv[2] || new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html'));
const patterns = [
  [/(href="style\.css)(\?v=[^"]*)?"/g, `$1?v=${v}"`],
  [/(src="config\.js)(\?v=[^"]*)?"/g, `$1?v=${v}"`],
  [/(from '\.\/js\/app\.js)(\?v=[^']*)?'/g, `$1?v=${v}'`]
];
let changed = 0;
for (const f of pages) {
  const file = path.join(root, f);
  const before = fs.readFileSync(file, 'utf8');
  let after = before;
  for (const [re, rep] of patterns) after = after.replace(re, rep);
  if (after !== before) { fs.writeFileSync(file, after); changed++; }
}
console.log(`version ${v} stamped in ${changed} page(s)`);

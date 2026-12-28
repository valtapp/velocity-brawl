// Assemble une copie de test locale (work_autododge_v51 uniquement) :
// base build/libflint_v50.js (prefixe avant le moteur de dodge) + engine_v51.js.
const fs = require('fs');
const path = require('path');
const here = __dirname;
const lib = fs.readFileSync(path.join(here, '..', 'work_autododge_v50', 'libflint_v50work.js'), 'utf8');
const mark = '// ===== Velocity Brawl v50 : moteur de dodge';
const i = lib.indexOf(mark);
if (i < 0) throw new Error('marqueur moteur v50 introuvable');
let eng = fs.readFileSync(path.join(here, 'engine_v51.js'), 'utf8').replace(/\r\n/g, '\n');
const eol = lib.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
eng = eng.replace(/\n/g, eol);
const out = lib.slice(0, i) + eng;
fs.writeFileSync(path.join(here, 'libflint_v51work.js'), out);
console.log('wrote work_autododge_v51/libflint_v51work.js', out.length);

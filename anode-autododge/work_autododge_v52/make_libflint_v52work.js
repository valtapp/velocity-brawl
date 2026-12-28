// Assemble une copie de test locale (work_autododge_v52 uniquement) :
// base build/libflint_v51.js (prefixe avant le moteur de dodge) + engine_v52.js.
const fs = require('fs');
const path = require('path');
const here = __dirname;
const lib = fs.readFileSync(path.join(here, '..', 'work_autododge_v51', 'libflint_v51work.js'), 'utf8');
const mark = '// ===== Velocity Brawl v51 : moteur de dodge';
const i = lib.indexOf(mark);
if (i < 0) throw new Error('marqueur moteur v51 introuvable');
let eng = fs.readFileSync(path.join(here, 'engine_v52.js'), 'utf8').replace(/\r\n/g, '\n');
const eol = lib.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
eng = eng.replace(/\n/g, eol);
const out = lib.slice(0, i) + eng;
fs.writeFileSync(path.join(here, 'libflint_v52work.js'), out);
console.log('wrote work_autododge_v52/libflint_v52work.js', out.length);

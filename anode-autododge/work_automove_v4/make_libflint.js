// Copie locale du bundle pour le bench (le bundle partage n'est JAMAIS modifie).
// Usage : node make_libflint.js
const fs = require('fs');
const brain = fs.readFileSync('brain_v4_dist.js', 'utf8');
const src = fs.readFileSync('../build/libflint_v50.js', 'utf8');
const marker = 'var __VB_BRAIN = (function () {';
const a = src.indexOf(marker);
const b = src.indexOf('globalThis.__VB_BRAIN = __VB_BRAIN;', a);
if (a < 0 || b < 0) throw new Error('bloc __VB_BRAIN introuvable dans build/libflint_v50.js');
const out = src.slice(0, a) + brain.replace(/\s*$/, '\n\n') + src.slice(b);
fs.writeFileSync('libflint_v50_am4.js', out);
console.log('ecrit libflint_v50_am4.js', out.length, 'octets');

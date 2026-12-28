// Assemble engine_v50_am4.js : copie locale de ../js/engine_v50.js avec le cerveau v4 (brain_v4_dist.js).
// Usage : node build_engine.js
// Le moteur partage ../js/engine_v50.js n'est JAMAIS modifie.
const fs = require('fs');
const brain = fs.readFileSync('brain_v4_dist.js', 'utf8');
const src = fs.readFileSync('../js/engine_v50.js', 'utf8');
const a = src.indexOf('var __VB_BRAIN = (function () {');
const b = src.indexOf('globalThis.__VB_BRAIN = __VB_BRAIN;', a);
if (a < 0 || b < 0) throw new Error('bloc __VB_BRAIN introuvable');
const out = src.slice(0, a) + brain.replace(/\s*$/, '\n\n') + src.slice(b);
fs.writeFileSync('engine_v50_am4.js', out);
console.log('ecrit engine_v50_am4.js', out.length, 'octets');

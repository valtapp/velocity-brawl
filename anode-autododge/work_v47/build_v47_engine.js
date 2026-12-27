// Assemble engine_v47.js : copie de js/engine_v46.js avec le bloc __VB_BRAIN remplace par le cerveau (brain v30/v31).
// Usage : node build_v47_engine.js <brain.js> <engine_in.js> <engine_out.js>
const fs = require('fs');
const [,, brainFile, inFile, outFile] = process.argv;
const brain = fs.readFileSync(brainFile, 'utf8');
let src = fs.readFileSync(inFile, 'utf8');
const a = src.indexOf('var __VB_BRAIN = (function () {');
const b = src.indexOf('globalThis.__VB_BRAIN = __VB_BRAIN;', a);
if (a < 0 || b < 0) throw new Error('bloc __VB_BRAIN introuvable dans ' + inFile);
src = src.slice(0, a) + brain.replace(/\s*$/, '\n\n') + src.slice(b);
fs.writeFileSync(outFile, src);
console.log('ecrit', outFile, src.length, 'octets');

// Assemble engine_v39_am3.js (et libflint_v39_am3.js) : remplace le bloc __VB_BRAIN par brain_v3_adapt.js.
// Usage : node build_engine.js
const fs = require('fs');
const brain = fs.readFileSync('brain_v3_adapt.js', 'utf8');
function patch(inFile, outFile) {
  let src = fs.readFileSync(inFile, 'utf8');
  const a = src.indexOf('var __VB_BRAIN = (function () {');
  const b = src.indexOf('globalThis.__VB_BRAIN = __VB_BRAIN;', a);
  if (a < 0 || b < 0) throw new Error('bloc __VB_BRAIN introuvable dans ' + inFile);
  src = src.slice(0, a) + brain.replace(/\s*$/, '\n\n') + src.slice(b);
  fs.writeFileSync(outFile, src);
  console.log('ecrit', outFile, src.length, 'octets');
}
const engineSrc = fs.readFileSync('engine_v39.js', 'utf8');
const a = engineSrc.indexOf('var __VB_BRAIN = (function () {');
const b = engineSrc.indexOf('globalThis.__VB_BRAIN = __VB_BRAIN;', a);
fs.writeFileSync('engine_v39_am3.js', engineSrc.slice(0, a) + brain.replace(/\s*$/, '\n\n') + engineSrc.slice(b));
console.log('ecrit engine_v39_am3.js');
// libflint copie locale (original partage non modifie)
const orig = fs.existsSync('../build/libflint_v39.js') ? '../build/libflint_v39.js' : 'libflint_v39_am3.js';
patch(orig, 'libflint_v39_am3.js');

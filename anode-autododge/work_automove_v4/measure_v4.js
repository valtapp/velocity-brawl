// Mesure avant/apres des distances visees (want) et des decisions.
// Usage : node measure_v4.js <engine.js>
const fs = require('fs');
const file = process.argv[2] || 'engine_v50_am4.js';
const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
let NOW = 1700000000000;
Date.now = () => NOW;
globalThis.__FILES = {}; globalThis.__READS = {};
globalThis.File = class { constructor(p) { this.p = p; this.t = ''; } readText() { return ''; } readBytes() { return ''; } write(t) { this.t = String(t) + this.t; } flush() {} close() { globalThis.__FILES[this.p] = this.t; } };
globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
globalThis.__VB_ENGINE = 'velocity';
const m = src.match(/\/\/ ===== Velocity Brawl v(2[7-9]|3[0-9]|4[0-9]|5[0-9]) : moteur de dodge/);
if (!m) throw new Error('bloc moteur introuvable');
new Function(src.slice(m.index) + '\n//# sourceURL=' + file)();
const BRAIN = globalThis.__VB_BRAIN;
const OWN = [1500, 1500], SPD = 800, RAD = 40, CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
const g = { __bounds: { w: 24, h: 24 } };
for (let x = 0; x < 24; x++) { g[x] = {}; for (let y = 0; y < 24; y++) g[x][y] = { _c3033: false }; }
function mk(props) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: g }, props || {}); }
function run(ownName, ownRange, enemies) {
  BRAIN.reset(); BRAIN.lessons.reset(); globalThis.__FILES['C:/test/save/vb_automove_lessons.json'] = ''; NOW += 1000;
  const p = BRAIN.plan(mk({ ownName, ownRange }), { enemies }, OWN, SPD, RAD, CFG);
  return { want: Math.round(p.dbgT.want), band: p.dbgT.band.map(Math.round), enemyReach: p.dbgT.enemyReach, enemyType: p.dbgT.enemyType, state: p.state, dx: p.decision.x, dy: p.decision.y, kind: p.decision.kind };
}
const cases = {
  'shelly1500_vs_piper2900_at900': () => run('shelly', 1500, [{ id: 'e', name: 'piper', x: 2400, y: 1500, hpFrac: 0.8, hp: 3000 }]),
  'shelly1500_vs_barley1900_at1300': () => run('shelly', 1500, [{ id: 'e', name: 'barley', x: 2800, y: 1500, hpFrac: 0.8, hp: 3000 }]),
  'colt1800_vs_piper2900_at1200': () => run('colt', 1800, [{ id: 'e', name: 'piper', x: 2700, y: 1500, hpFrac: 0.8, hp: 3000 }]),
  'colt2400_vs_piper2900_at1400': () => run('colt', 2400, [{ id: 'e', name: 'piper', x: 2900, y: 1500, hpFrac: 0.8, hp: 3000 }]),
  'piper2900_vs_piper2900_at1500': () => run('piper', 2900, [{ id: 'e', name: 'piper', x: 3000, y: 1500, hpFrac: 0.8, hp: 3000 }]),
  'piper2900_vs_frank700_at900': () => run('piper', 2900, [{ id: 'e', name: 'frank', x: 2400, y: 1500, hpFrac: 0.8, hp: 5600 }]),
  'piper2900_vs_colt2400_hp100_at1500': () => run('piper', 2900, [{ id: 'e', name: 'colt', x: 3000, y: 1500, hpFrac: 0.8, hp: 4000 }]),
  'piper2900_vs_colt2400_hp50_at1500': () => run('piper', 2900, [{ id: 'e', name: 'colt', x: 3000, y: 1500, hpFrac: 0.8, hp: 4000 }]),
  'colt1800_vs_frank700_at600': () => run('colt', 1800, [{ id: 'e', name: 'frank', x: 2100, y: 1500, hpFrac: 1, hp: 7000 }]),
  'shelly1500_vs_shelly1500_at900': () => run('shelly', 1500, [{ id: 'e', name: 'shelly', x: 2400, y: 1500, hpFrac: 0.8, hp: 3800 }]),
  'colt2400_multi_piper_frank_shelly': () => run('colt', 2400, [
    { id: 'p', name: 'piper', x: 3500, y: 1500, hpFrac: 0.8, hp: 3000 },
    { id: 'f', name: 'frank', x: 1500, y: 700, hpFrac: 1, hp: 7000 },
    { id: 's', name: 'shelly', x: 300, y: 1500, hpFrac: 0.9, hp: 3600 }
  ]),
  'colt2400_multi_frank_shelly': () => run('colt', 2400, [
    { id: 'f', name: 'frank', x: 1500, y: 700, hpFrac: 1, hp: 7000 },
    { id: 's', name: 'shelly', x: 300, y: 1500, hpFrac: 0.9, hp: 3600 }
  ])
};
const out = { file: file.split(/[\\/]/).pop(), cases: {} };
for (const k of Object.keys(cases)) out.cases[k] = cases[k]();
console.log(JSON.stringify(out, null, 1));

// Mesures avant/apres v50 -> v51 sur les cas Nani fin de rafale et Pam (eventail serre, ennemi en mouvement).
// Usage : node mesure_v51.js <engine_v50.js|engine_v51.js>
const fs = require('fs');
let NOW = 1700000000000; Date.now = () => NOW;
globalThis.__FILES = {}; globalThis.File = class { constructor(p) {} readText() { return ''; } readBytes() { return ''; } write() {} flush() {} close() {} };
globalThis.Config = { configPath: 'C:/test/save/configp.config' }; globalThis.__VB_AUTOMOVE = false; globalThis.__VB_AUTODODGE = true;
new Function(fs.readFileSync(process.argv[2], 'utf8'))();
const T = globalThis.__VB_TEST, E = T.ENG, P = T.PLAN;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
const OWN = [1500, 1500], RAD = 40, SPD = 800, STEP = SPD * E.TICK, D2R = Math.PI / 180;
function makeGrid(w, h) { const g = { __bounds: { w, h } }; for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; } return g; }
function proj(x, y, hd, speed, mr, o) { return Object.assign({ speed, maxRange: mr, owner: 'e1', _c3011: [x, y], _c2353: hd, _c2932: NOW, _c2047: 30, damage: 1000 }, o || {}); }
function mkState(p) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, Players: {}, _c1012: null, mapCenter: [1500, 1500] }, p || {}); }
function run(col, g, own) {
  const m = P.buildModel(col, RAD, own[0], own[1], STEP), flat = P.getFlat(g);
  const stay = P.simulate(m, flat, own[0], own[1], RAD, STEP, 0, null);
  const stayR = { hits: stay.hits, dmg: Math.round(stay.dmg), clear: Math.round(stay.clear) };
  const bd = P.bestDirs(col, g, own[0], own[1], RAD, STEP, 0, CFG, 32, null, undefined);
  const b = bd[0];
  return { angle: +b.a.toFixed(1), hits: b.e.hits, dmg: Math.round(b.e.dmg), clear: Math.round(b.e.clear),
    end: [Math.round(b.e.endX), Math.round(b.e.endY)], stay: stayR };
}
function nani() {
  NOW = 1700000000000; const g = makeGrid(20, 20);
  const convX = 1600, convY = 1500, originX = 400, ys = [1380, 1500, 1620], Pj = {};
  for (let i = 0; i < 3; i++) { const hd = Math.atan2(convY - ys[i], convX - originX) * 180 / Math.PI; Pj['n' + i] = proj(originX, ys[i], hd, 2000, 3000, { owner: 'nani', damage: 900, _c2047: 30 }); }
  const st = mkState({ _c1012: g, Projectiles: Pj, Players: { na: { id: 'na', name: 'nani', x: 400, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 2400 } } });
  const col = E.collectAll(st, null, OWN, RAD, CFG);
  const cz = col.zones.filter(z => z.kind === 'converge');
  const main = cz.reduce((a, b) => (b.dps > (a ? a.dps : -1) ? b : a), null);
  return { zones_converge: cz.length, main: main ? { x: Math.round(main.x), y: Math.round(main.y), r: Math.round(main.r), t0: main.t0, t1: main.t1, dps: Math.round(main.dps) } : null, ...run(col, g, OWN) };
}
function pam() {
  NOW = 1700000000000; const g = makeGrid(20, 20);
  const pamE = { id: 'pa', name: 'pam', x: 2100, y: 1500, hp: 4000, maxHp: 4000, team: 2, range: 1500 };
  const st = mkState({ _c1012: g, Players: { pa: pamE } });
  E.collectAll(st, null, OWN, RAD, CFG);
  NOW += 100; pamE.y += 40;
  const Pj = {};
  for (let i = 0; i < 9; i++) Pj['p' + i] = proj(2100, 1540, 180 + (i - 4) * 3, 1800, 1400, { owner: 'pam', damage: 300, _c2047: 26 });
  st.Projectiles = Pj;
  const col = E.collectAll(st, null, OWN, RAD, CFG);
  const f = col.fans && col.fans[0];
  // dmg in cone only vs stay: evalDir 0 (dans l'axe) et angle choisi
  return { fan: f ? { count: f.count, span: +f.span.toFixed(1), w: +(f.w || 0).toFixed(2), ticks: f.ticks || 0, evy: Math.round(f.evy || 0) } : null,
    enemy_evy: Math.round(col.enemies[0] ? col.enemies[0].evy || 0 : 0), ...run(col, g, OWN) };
}
console.log(JSON.stringify({ engine: process.argv[2].split(/[\/]/).pop(), nani: nani(), pam: pam() }, null, 2));

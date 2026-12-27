// Profil par phase de l'inondation (brain instrumente) : node prof_phase.js <engine_prof.js> [frames]
const fs = require('fs');
const file = process.argv[2];
const N = parseInt(process.argv[3] || '6000', 10);
const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
let NOW = 1700000000000; Date.now = () => NOW;
globalThis.__FILES = {}; globalThis.File = class { constructor(p) { this.p = p; } readText() { return ''; } readBytes() { return ''; } write() {} flush() {} close() {} };
globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
globalThis.Java = { available: true, scheduleOnMainThread: function (fn) { fn(); } };
globalThis.__CALLS = { setMap: 0, setBounds: 0, setOwn: 0, setThreats: 0, plan: 0 };
const fakePtr = { add: function () { return { writeU8: function () {}, writeU16: function () {}, writeByteArray: function () {} }; }, writeByteArray: function () {}, isNull: function () { return false; } };
globalThis.Process = { findModuleByName: function () { return { getExportByName: function (n) { return n; } }; }, enumerateModules: function () { return []; } };
globalThis.Memory = { allocUtf8String: function (s) { return s; }, alloc: function () { return fakePtr; } };
globalThis.NativeFunction = function (addr) {
  const name = String(addr);
  return function () {
    const C = globalThis.__CALLS;
    if (name === 'anode_engine_create') return { isNull: function () { return false; } };
    if (name === 'anode_engine_set_map') { C.setMap++; return 0; }
    if (name === 'anode_engine_set_bounds') { C.setBounds++; return undefined; }
    if (name === 'anode_engine_set_own') { C.setOwn++; return undefined; }
    if (name === 'anode_engine_set_threats') { C.setThreats++; return 0; }
    if (name === 'anode_engine_plan') { C.plan++; return 0; }
    if (name === 'anode_engine_has_result') return 1;
    if (name === 'anode_engine_result_x') return 1560;
    if (name === 'anode_engine_result_y') return 1520;
    if (name === 'dlopen') return { isNull: function () { return false; } };
    if (name === 'dlsym') return { isNull: function () { return false; }, toString: function () { return String(a1); } };
    return 0;
  };
};
const m = src.match(/\/\/ ===== Velocity Brawl v(2[5-9]|3[0-9]|4[0-7]) : moteur de dodge/);
new Function(src.slice(m.index))();
const T = globalThis.__VB_TEST, E = T.ENG, AIM = globalThis.__VB_AIM, BRAIN = globalThis.__VB_BRAIN;
const W = 30, H = 30; const grid = { __bounds: { w: W, h: H } };
for (let x = 0; x < W; x++) { grid[x] = {}; for (let y = 0; y < H; y++) grid[x][y] = { _c3033: false }; }
for (let y = 6; y < 16; y++) grid[9][y]._c3033 = true;
for (let x = 12; x < 20; x++) grid[x][14]._c3033 = true;
const Players = {};
for (let i = 0; i < 5; i++) Players['p' + i] = { id: 'e' + i, x: 1900 + i * 150, y: 1000 + i * 180, hp: 2600, maxHp: 4000, team: 2, range: 1200, name: 'Colt' };
const Projectiles = {};
for (let i = 0; i < 12; i++) Projectiles['b' + i] = { speed: 2400, maxRange: 1500, owner: i, _c3011: [1800 + (i % 4) * 100, 1000 + Math.floor(i / 4) * 220], _c2353: 180 + i * 6, _c2932: NOW, _c2047: 30, damage: 900 };
const st = { mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: Projectiles, Players: Players, _c1012: grid, mapCenter: [1500, 1500], _c2892: 'own', ownTeam: 1 };
const pos = [900, 900]; const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 }; const AIMCFG = { vision: 10 };
globalThis.__VB_AUTOMOVE = true;
const hrt = () => performance.now();
for (let f = 0; f < 500; f++) { NOW += 16; for (let i = 0; i < 5; i++) { const e = Players['p' + i]; e.x += (i % 2 ? 6 : -6); e.y += (i % 3 ? 4 : -5); } pos[0] += 9; if (pos[0] > 2400) pos[0] = 700; T.DODGE(st, null, null, pos, 800, 40, CFG); }
globalThis.__BFP = { sig: 0, reset: 0, wall: 0, dij: 0, n: 0, tiles: 0, terms: 0 };
const t0 = hrt();
for (let f = 0; f < N; f++) {
  NOW += 16;
  for (let i = 0; i < 5; i++) { const e = Players['p' + i]; e.x += (i % 2 ? 6 : -6); e.y += (i % 3 ? 4 : -5); }
  if (f % 31 === 0) { const k = 'n' + f; Projectiles[k] = { speed: 2400, maxRange: 1600, owner: k, _c3011: [1700, 1500], _c2353: 180 + (f % 360), _c2932: NOW, _c2047: 30, damage: 900 }; }
  if (f % 31 === 25) delete Projectiles['n' + (f - 25)];
  pos[0] += 9; if (pos[0] > 2400) pos[0] = 700; pos[1] += (f % 2 ? 2 : -2);
  const shot = AIM.learnShot(st, pos[0], pos[1], NOW);
  const col = E.collectShared(st, null, pos, 40, AIMCFG);
  AIM.solve(st, col.enemies || [], pos, NOW, grid, shot);
  T.DODGE(st, null, null, pos, 800, 40, CFG);
}
const total = hrt() - t0;
const P = globalThis.__BFP;
const ps = BRAIN.pathStats();
const r = (v) => +(v / 1000).toFixed(3); // ms total -> ms
console.log(JSON.stringify({ frames: N, msPerFrame: +(total / N).toFixed(4), floods: ps.fieldFlood, floodMsEach: +((P.sig + P.reset + P.wall + P.dij) / ps.fieldFlood).toFixed(4), sigMsTot: +P.sig.toFixed(2), resetMsTot: +P.reset.toFixed(2), wallMsTot: +P.wall.toFixed(2), dijMsTot: +P.dij.toFixed(2), tilesPerFlood: +(P.tiles / ps.fieldFlood).toFixed(1), termsPerFlood: +(P.terms / ps.fieldFlood).toFixed(1), planMsPerFrame: +(((P.sig + P.reset + P.wall + P.dij) / N)).toFixed(4), termSame: (P.ts||{}).same, termDiff: (P.ts||{}).diff }));

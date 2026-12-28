// bench_v34.js : image de jeu simulee (aimbot + X-Ray + esquive Anode+Velocity + Auto Move + veilleur) avant / apres.
// Usage : node bench_v34.js <libflint_v33.js|libflint_v34.js> [frames]
// Mesure : ms par image, temps GC total (pression memoire), scans, plans, A*, appels natifs, veilleur.
const fs = require('fs');
const { PerformanceObserver } = require('perf_hooks');
const file = process.argv[2];
const N = parseInt(process.argv[3] || '6000', 10);
const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
let NOW = 1700000000000;
Date.now = () => NOW;

// ---- mocks minimaux (fichiers, config, Java pour X-Ray, pont natif compte) ----
globalThis.__FILES = {};
globalThis.File = class { constructor(p, m) { this.p = p; } readText() { return ''; } readBytes() { return ''; } write() {} flush() {} close() {} };
globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
globalThis.Java = { available: true, scheduleOnMainThread: function (fn) { fn(); } };
globalThis.__CALLS = { setMap: 0, setBounds: 0, setOwn: 0, setThreats: 0, plan: 0 };
const fakePtr = { add: function () { return { writeU8: function () {}, writeU16: function () {}, writeByteArray: function () {} }; }, writeByteArray: function () {}, isNull: function () { return false; } };
globalThis.Process = { findModuleByName: function () { return { getExportByName: function (n) { return n; } }; }, enumerateModules: function () { return []; } };
globalThis.Memory = { allocUtf8String: function (s) { return s; }, alloc: function () { return fakePtr; } };
globalThis.NativeFunction = function (addr) {
  const name = String(addr);
  return function (a0, a1) {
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

const m = src.match(/\/\/ ===== Velocity Brawl v(2[5-9]|3[0-9]|4[0-9]|5[0-9]) : moteur de dodge/);
if (!m) throw new Error('moteur introuvable');
new Function(src.slice(m.index))();
const T = globalThis.__VB_TEST, E = T.ENG, AIM = globalThis.__VB_AIM, BRAIN = globalThis.__VB_BRAIN;

// ---- etat de jeu simule : carte 30x30 avec quelques murs, 5 ennemis, 12 tirs ----
const W = 30, H = 30;
const grid = { __bounds: { w: W, h: H } };
for (let x = 0; x < W; x++) { grid[x] = {}; for (let y = 0; y < H; y++) grid[x][y] = { _c3033: false }; }
for (let y = 6; y < 16; y++) grid[9][y]._c3033 = true;
for (let x = 12; x < 20; x++) grid[x][14]._c3033 = true;
const Players = {};
for (let i = 0; i < 5; i++) Players['p' + i] = { id: 'e' + i, x: 1900 + i * 150, y: 1000 + i * 180, hp: 2600, maxHp: 4000, team: 2, range: 1200, name: 'Colt' };
const Projectiles = {};
for (let i = 0; i < 12; i++) Projectiles['b' + i] = { speed: 2400, maxRange: 1500, owner: i, _c3011: [1800 + (i % 4) * 100, 1000 + Math.floor(i / 4) * 220], _c2353: 180 + i * 6, _c2932: NOW, _c2047: 30, damage: 900 };
const st = { mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: Projectiles, Players: Players, _c1012: grid, mapCenter: [1500, 1500], _c2892: 'own', ownTeam: 1 };
const pos = [900, 900];
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
const AIMCFG = { vision: 10 };
globalThis.__VB_AUTOMOVE = true;
try { AIM.mem.xrTried = true; AIM.mem.xrTv = { setText: function () {} }; AIM.mem.xrOk = true; } catch (_) {}

// veilleur d'interface (menu ferme) : on installe le tick pour compter ses appels
let tickCalls = 0;
const tick = globalThis.__VB_UI_TICK;

// ---- boucle : 1 image = 16 ms ----
const gcEvents = [];
const obs = new PerformanceObserver(function (list) { const es = list.getEntries(); for (let i = 0; i < es.length; i++) gcEvents.push(es[i].duration); });
obs.observe({ entryTypes: ['gc'] });
const hrt = () => Number(process.hrtime.bigint()) / 1e6;
let dirs = 0, solves = 0;
let allocBytes = 0, heapPrev = process.memoryUsage().heapUsed;
const t0 = hrt();
for (let f = 0; f < N; f++) {
  NOW += 16;
  // ennemis qui bougent, tirs qui avancent (temporel : nouveaux tirs toutes les 500 ms)
  for (let i = 0; i < 5; i++) { const e = Players['p' + i]; e.x += (i % 2 ? 6 : -6); e.y += (i % 3 ? 4 : -5); }
  if (f % 31 === 0) { const k = 'n' + f; Projectiles[k] = { speed: 2400, maxRange: 1600, owner: k, _c3011: [1700, 1500], _c2353: 180 + (f % 360), _c2932: NOW, _c2047: 30, damage: 900 }; }
  if (f % 31 === 25) { delete Projectiles['n' + (f - 25)]; }
  pos[0] += 9; if (pos[0] > 2400) pos[0] = 700; pos[1] += (f % 2 ? 2 : -2);
  // aimbot : sonde (appels 2 fois par image comme la visee + esquive)
  const shot = AIM.learnShot(st, pos[0], pos[1], NOW);
  const col = E.collectShared(st, null, pos, 40, AIMCFG);
  const r = AIM.solve(st, col.enemies || [], pos, NOW, grid, shot);
  if (r && r.ok) solves++;
  // esquive Anode + Velocity + Auto Move
  try { if (tick) { tick(); tickCalls++; } } catch (_) {}
  const a = T.DODGE(st, null, null, pos, 800, 40, CFG);
  if (typeof a === 'number') dirs++;
  const hNow = process.memoryUsage().heapUsed;
  if (hNow > heapPrev) allocBytes += hNow - heapPrev;
  heapPrev = hNow;
}
const ms = hrt() - t0;
obs.disconnect();
const ss = typeof E.scanStats === 'function' ? E.scanStats() : null;
const ps = BRAIN.pathStats ? BRAIN.pathStats() : null;
console.log(JSON.stringify({
  file: file.split(/[\\/]/).pop(), frames: N,
  msTotal: +ms.toFixed(1), msPerFrame: +(ms / N).toFixed(3),
  gcCount: gcEvents.length, gcMsTotal: +gcEvents.reduce(function (a, b) { return a + b; }, 0).toFixed(1),
  gcMsPerFrame: +(gcEvents.reduce(function (a, b) { return a + b; }, 0) / N).toFixed(4),
  allocKoPerFrame: +((allocBytes / N) / 1024).toFixed(1),
  dirs: dirs, solves: solves,
  scans: ss ? ss.scans : 'n/a', reuse: ss ? ss.reuse : 'n/a',
  plans: ps ? ps.plan : 'n/a', astar: ps ? ps.pathCalls : 'n/a', astarReuse: ps ? ps.pathReuse : 'n/a', cover: ps ? ps.coverSearch : 'n/a', peek: ps ? ps.peekSearch : 'n/a', lessonUpd: ps ? ps.lessonUpdates : 'n/a', lessonSave: ps ? ps.lessonSaves : 'n/a',
  native: globalThis.__CALLS,
  tickCalls: tickCalls
}));

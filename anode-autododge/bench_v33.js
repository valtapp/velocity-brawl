// bench_v33.js : mesure avant (v32) / apres (v33). Usage : node bench_v33.js <libflint_v32.js|libflint_v33.js>
// Mesure 3 choses sur 1 seul processus :
//  A. scan des ennemis : 2 lecteurs par image (aimbot + Auto Move) sur le meme etat ;
//  B. esquive Auto Move : 1 appel __VB_DODGE par image (16 ms), position qui avance ;
//  C. veilleur d'interface : 3000 images, menu ferme puis menu ouvert (syncAll / vr_188 / vr_210 mocks).
const fs = require('fs');
const file = process.argv[2];
const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
let NOW = 1700000000000;
Date.now = () => NOW;
globalThis.__FILES = {};
globalThis.File = class { constructor(p, m) { this.p = p; } readText() { return ''; } readBytes() { return ''; } write() {} flush() {} close() {} };
globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
const m = src.match(/\/\/ ===== Velocity Brawl v(2[5-9]|3[0-3]) : moteur de dodge/);
if (!m) throw new Error('moteur introuvable');
new Function(src.slice(m.index))();
const T = globalThis.__VB_TEST, E = T.ENG, BRAIN = globalThis.__VB_BRAIN;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
const OWN = [1500, 1500], SPD = 800, RAD = 40;
const W = 30, H = 30;
const grid = { __bounds: { w: W, h: H } };
for (let x = 0; x < W; x++) { grid[x] = {}; for (let y = 0; y < H; y++) grid[x][y] = { _c3033: false }; }
function mkState() {
  const Players = {};
  for (let i = 0; i < 10; i++) Players['p' + i] = { id: 'e' + i, x: 1800 + (i % 5) * 350, y: 900 + Math.floor(i / 5) * 900, hp: 3000, maxHp: 4000, team: 2, range: 1200 };
  const Projectiles = {};
  for (let i = 0; i < 20; i++) Projectiles['b' + i] = { _c2984: i * 18, x: 1200 + i * 60, y: 1000 + i * 40, _c3030: 2200, owner: 'p' + (i % 10) };
  return { mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: Projectiles, Players: Players, _c1012: grid, mapCenter: [1500, 1500] };
}
const res = { file: file.split(/[\\/]/).pop() };
const hrt = () => Number(process.hrtime.bigint()) / 1e6;

// A. scan (2 lecteurs / image)
{
  const N = 3000, st = mkState();
  const fn = (typeof E.collectShared === 'function') ? E.collectShared : E.collectAll;
  if (typeof E.scanReset === 'function') E.scanReset();
  const t0 = hrt();
  let n = 0;
  for (let i = 0; i < N; i++) {
    NOW += 16;
    if (fn === E.collectShared) { E.collectShared(st, null, OWN, RAD, CFG); const c = E.collectShared(st, null, OWN, RAD, CFG); n += c.items.length ? 1 : 0; }
    else { E.collectAll(st, null, OWN, RAD, CFG); const c = E.collectAll(st, null, OWN, RAD, CFG); n += c.items.length ? 1 : 0; }
  }
  res.scanMs = +(hrt() - t0).toFixed(1);
  res.scanPerFrameMs = +((hrt() - t0) / N).toFixed(3);
  const ss = typeof E.scanStats === 'function' ? E.scanStats() : null;
  res.scans = ss ? ss.scans : 2 * N;
  res.reuse = ss ? ss.reuse : 0;
  res.playersFound = n;
}
// B. esquive Auto Move (1 appel / image)
{
  const N = 3000, st = mkState();
  globalThis.__VB_AUTOMOVE = true;
  BRAIN.reset(); if (BRAIN.statsReset) BRAIN.statsReset();
  const pos = [600, 600];
  const t0 = hrt();
  let dirs = 0;
  for (let i = 0; i < N; i++) {
    NOW += 16;
    pos[0] += 13; pos[1] += (i % 2 ? 3 : -3);
    if (pos[0] > 2000) pos[0] = 600;
    const a = T.DODGE(st, null, null, pos, SPD, RAD, CFG);
    if (typeof a === 'number') dirs++;
  }
  res.dodgeMs = +(hrt() - t0).toFixed(1);
  res.dodgePerFrameMs = +((hrt() - t0) / N).toFixed(3);
  res.dirs = dirs;
  const ps = BRAIN.pathStats ? BRAIN.pathStats() : null;
  res.plan = ps ? ps.plan : N;
  res.pathCalls = ps ? ps.pathCalls : 'n/a (v32)';
  res.pathReuse = ps ? ps.pathReuse : 'n/a (v32)';
  res.planCallsWithoutAstar = (typeof BRAIN.statsReset !== 'function');
}
// C. veilleur d'interface
{
  let sync = 0, r188 = 0, r210 = 0, ad = 0;
  globalThis.vr_188 = function () { r188++; };
  globalThis.vr_210 = function () { r210++; };
  globalThis.__VB_AD_REFRESH = function () { ad++; };
  const mod = { _c2562: null, _c2566: null, __vbMenuV30: { syncAll: function () { sync++; } } };
  globalThis.ModMenuUI = { _c1339: mod };
  globalThis.FrameTicks = [];
  const a = src.indexOf('// ===== VB v');
  const wi = src.indexOf("veilleur d'interface", a) - 20;
  const start = src.lastIndexOf('// ===== VB v', wi + 20);
  let end = src.indexOf('\n})();', start) + '\n})();'.length;
  new Function(src.slice(start, end))();
  const tick = globalThis.__VB_UI_TICK;
  const t0 = hrt();
  for (let i = 0; i < 3000; i++) { NOW += 16; tick(); }
  const closedMs = hrt() - t0;
  res.tickClosedCalls = { sync: sync, vr188: r188, vr210: r210, ad: ad };
  mod._c2562 = { menu: 1 };
  const t1 = hrt();
  for (let i = 0; i < 3000; i++) { NOW += 16; tick(); }
  res.tickOpenMs = +(hrt() - t1).toFixed(1);
  res.tickClosedMs = +closedMs.toFixed(1);
  res.tickOpenCalls = { sync: sync, vr188: r188, vr210: r210, ad: ad };
  res.tickOpenSyncAll = sync;
}
console.log(JSON.stringify(res));

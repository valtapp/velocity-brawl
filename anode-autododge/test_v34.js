// Tests v34 : passe de performance (comportement inchange).
//  - carte : tileFlags / getFlat en cache ; modeles et simulate sans allocation ; bestDirs partage dans l'image ;
//  - pont Anode : setMap seulement si la carte change, setBounds une fois, setOwn a chaque appel ;
//  - esquive : plan Auto Move limite a 20 Hz (__VB_TUNE.moveMs), recalcule si etat/carte/mode changent ;
//  - mode leger : __VB_SET_LIGHT(true) -> moveMs 100, scanMs 33, xrayMs 500 ; retour normal ;
//  - aimbot : predict/track public inchanges, learnShot en cache, suivi interne reutilise ;
//  - journaux : toujours rien sans demande.
// Usage : node test_v34.js <libflint_v34.js>
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
let NOW = 1700000000000;
Date.now = () => NOW;
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

// ---------- 0. structure ----------
{
  ok(/\/\/ ===== Velocity Brawl v34 : moteur de dodge/.test(src), 'v34: en-tete moteur v34');
  ok(src.indexOf('var __VB_TUNE = { moveMs: 50, scanMs: 30, learnMs: 400, xrayMs: 250, light: false };') >= 0, 'v34: reglages de cadence __VB_TUNE');
  ok(src.indexOf('globalThis.__VB_SET_LIGHT = function (on)') >= 0, 'v34: mode leger __VB_SET_LIGHT');
  ok(src.indexOf('v34 : empreinte en cache par objet grille') >= 0, 'v34: tileFlags en cache');
  ok(src.indexOf('if (grid === flatGrid && mapCache.valid && nowF - flatT < 1000) return mapCache.flat;') >= 0, 'v34: getFlat en cache');
  ok(src.indexOf('v34 : modele en cache') >= 0, 'v34: modele en cache');
  ok(src.indexOf('v34 : resultat garde pour l\'image') >= 0, 'v34: bestDirs partage dans l\'image');
  ok(src.indexOf('v34 : carte envoyee au noyau seulement quand elle change') >= 0, 'v34: setMap seulement si la carte change');
  ok(src.indexOf('v34 : plan Auto Move recalcule au plus toutes les moveMs') >= 0, 'v34: plan Auto Move a 20 Hz');
  ok(src.indexOf('v34 : predict/track') < 0 && src.indexOf('function trackFast(enemies, now)') >= 0 && src.indexOf('function predictFast(') >= 0, 'v34: versions internes sans allocation');
  ok(src.indexOf('v34 : relu au plus toutes les learnMs') >= 0, 'v34: learnShot en cache');
  ok(src.indexOf('v34 : pas de slice/sort/closure') >= 0, 'v34: X-Ray sans tri');
  ok(src.indexOf('v34 : quad() ne cree plus de tableau') >= 0, 'v34: quad sans tableau');
  ok(src.indexOf('if (__vbDebugWanted()) dbgWrite(st, false);') >= 0, 'v34: journal seulement si demande');
}

// ---------- 1. moteur en memoire ----------
globalThis.__FILES = {};
globalThis.__READS = {};
globalThis.File = class {
  constructor(p, mode) { this.p = p; this.m = mode; this.t = ''; }
  readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
  readBytes() { return this.readText(); }
  write(t) { this.t = String(t) + this.t; }
  flush() {}
  close() { globalThis.__FILES[this.p] = this.t; }
};
globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
// --- pont natif simule (compte les appels) ---
globalThis.__CALLS = { setMap: 0, setBounds: 0, setOwn: 0, setThreats: 0, plan: 0, resX: 0 };
const fakePtr = { add: function () { return { writeU8: function () {}, writeU16: function () {}, writeByteArray: function () {} }; }, writeByteArray: function () {}, isNull: function () { return false; } };
globalThis.Process = { findModuleByName: function () { return { getExportByName: function (n) { return n; } }; }, enumerateModules: function () { return []; } };
globalThis.Memory = { allocUtf8String: function (s) { return s; }, alloc: function (n) { return fakePtr; } };
globalThis.NativeFunction = function (addr, ret, args) {
  const name = String(addr);
  return function (a0, a1) {
    const symName = a1;
    const C = globalThis.__CALLS;
    if (name === 'anode_engine_create') return { isNull: function () { return false; }, __e: 1 };
    if (name === 'anode_engine_set_map') { C.setMap++; return 0; }
    if (name === 'anode_engine_set_bounds') { C.setBounds++; return undefined; }
    if (name === 'anode_engine_set_own') { C.setOwn++; return undefined; }
    if (name === 'anode_engine_set_threats') { C.setThreats++; return 0; }
    if (name === 'anode_engine_plan') { C.plan++; return 0; }
    if (name === 'anode_engine_has_result') return 1;
    if (name === 'anode_engine_result_x') { C.resX++; return 1560; }
    if (name === 'anode_engine_result_y') return 1520;
    if (name === 'dlopen') return { isNull: function () { return false; } };
    if (name === 'dlsym') return { isNull: function () { return false; }, toString: function () { return String(symName); } }; // adresse = nom du symbole
    return 0;
  };
};
delete globalThis.__VB_ENGINE;
delete globalThis.__VB_DEBUG;
const m = src.match(/\/\/ ===== Velocity Brawl v34 : moteur de dodge/);
if (!m) throw new Error('bloc moteur v34 introuvable');
new Function(src.slice(m.index) + '\n//# sourceURL=engine_v34.js')();
const T = globalThis.__VB_TEST, E = T.ENG, BRAIN = globalThis.__VB_BRAIN, AIM = globalThis.__VB_AIM;
const OWN = [1500, 1500], SPD = 800, RAD = 40;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
function makeGrid(w, h, blocked) {
  const g = { __bounds: { w: w, h: h } };
  for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; }
  for (const t of blocked || []) g[t[0]][t[1]]._c3033 = true;
  return g;
}
function mkState(props) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: null, mapCenter: [1500, 1500] }, props || {}); }

// ---------- 2. carte en cache + simulateurs sans allocation ----------
{
  const g = makeGrid(30, 30, [[5, 5], [5, 6], [6, 5]]);
  const a = E.tileFlags(g), b = E.tileFlags(g);
  ok(a === b && a.length === 30 * 30 + 6, 'carte: tileFlags en cache (meme chaine, ' + a.length + ' car.)');
  ok(a.charAt(6 + 30 * 5 + 5) === '1' && a.charAt(6) === '0' && a.indexOf('30x30:') === 0, 'carte: tileFlags contient les bons murs');
  const f1 = T.PLAN.getFlat(g), f2 = T.PLAN.getFlat(g);
  ok(f1 === f2 && f1 instanceof Uint8Array && f1[5 * 30 + 5] === 1 && f1[0] === 0, 'carte: getFlat en cache (meme tableau)');
  // mur ajoute sur la meme grille : revalide apres 1 s
  g[7][7]._c3033 = true;
  NOW += 1500;
  const f3 = T.PLAN.getFlat(g);
  ok(f3[7 * 30 + 7] === 1, 'carte: contenu relu apres 1 s');
  // modele / simulation : memes resultats, objet reutilise
  const col = { items: [], zones: [], enemies: [], fans: [] };
  for (let i = 0; i < 5; i++) col.items.push({ x: 1900 + i * 20, y: 1500 + i * 10, vx: -2500, vy: 0, cx: -1, sy: 0, baseRad: 30, dmg: 1000, ttl: 10, pre: 0, arrival: 10, speedTick: 80, homing: false, speed: 2400, rem: 900, lifeTicks: 10, persistTicks: 0, tImpact: 4, margin: 20 });
  const md1 = T.PLAN.buildModel(col, 40, 1500, 1500, 27);
  const md2 = T.PLAN.buildModel(col, 40, 1500, 1500, 27);
  ok(md1 === md2, 'modele: en cache (meme objet)');
  const s1 = T.PLAN.simulate(md1, f3, 1500, 1500, 40, 27, 0.5, null);
  const w1 = s1.wall, h1 = s1.hits, d1 = s1.dmg;
  const s2 = T.PLAN.simulate(md2, f3, 1500, 1500, 40, 27, 0.5, null);
  ok(s2 === s1, 'simulate: objet reutilise');
  ok(s2.wall === w1 && s2.hits === h1 && s2.dmg === d1 && isFinite(s2.coneT) && isFinite(s2.clear), 'simulate: memes valeurs apres reutilisation');
  // bestDirs : partage dans l'image
  const bd1 = T.PLAN.bestDirs(col, g, 1500, 1500, 40, 27, 0, CFG, 32, null);
  const bd2 = T.PLAN.bestDirs(col, g, 1500, 1500, 40, 27, 0, CFG, 32, null);
  ok(bd1 === bd2 && bd1.length > 0 && typeof bd1[0].a === 'number' && bd1[0].e && isFinite(bd1[0].e.dmg), 'bestDirs: meme resultat partage dans l\'image (' + bd1.length + ' directions)');
  NOW += 30;
  const bd3 = T.PLAN.bestDirs(col, g, 1500, 1500, 40, 27, 0, CFG, 32, null);
  ok(bd3 !== bd1, 'bestDirs: recalcule apres 30 ms');
  ok(bd3.length === bd1.length && Math.abs(bd3[0].a - bd1[0].a) < 1e-9, 'bestDirs: meme meilleure direction apres recalcul');
}

// ---------- 3. esquive : plan Auto Move a 20 Hz, scan partage, mode leger ----------
{
  globalThis.__VB_AUTOMOVE = true;
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, Players: { p2: { id: 'e9', x: 2300, y: 1500, hp: 1000, maxHp: 4000, team: 2, range: 1200 } } });
  ok(globalThis.__VB_TUNE.moveMs === 50 && globalThis.__VB_TUNE.scanMs === 30 && globalThis.__VB_TUNE.xrayMs === 250, 'cadence: valeurs par defaut (50/30/250)');
  BRAIN.reset(); BRAIN.statsReset(); E.scanReset();
  globalThis.__VB_LAST_ERR = '';
  NOW += 1000;
  let a = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(typeof a === 'number' && BRAIN.pathStats().plan === 1, 'Auto Move: 1er appel -> plan calcule');
  NOW += 10;
  a = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  NOW += 10;
  a = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(BRAIN.pathStats().plan === 1, 'Auto Move: 3 images en 20 ms -> 1 seul plan (20 Hz) (' + BRAIN.pathStats().plan + ')');
  ok(typeof a === 'number' && globalThis.__VB_LAST.move && globalThis.__VB_LAST.move.brain === true, 'Auto Move: direction donnee aussi avec le plan en cache');
  NOW += 40;
  a = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(BRAIN.pathStats().plan === 2, 'Auto Move: apres 60 ms -> nouveau plan (' + BRAIN.pathStats().plan + ')');
  // changement de carte -> recalcul immediat
  const g2 = makeGrid(20, 20);
  st._c1012 = g2;
  NOW += 5;
  a = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(BRAIN.pathStats().plan === 3, 'Auto Move: carte changee -> recalcul immediat (' + BRAIN.pathStats().plan + ')');
  // changement de mode -> recalcul immediat
  st.mode = 'gemgrab';
  NOW += 5;
  a = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(BRAIN.pathStats().plan === 4, 'Auto Move: mode change -> recalcul immediat (' + BRAIN.pathStats().plan + ')');
  // scan partage : une seule lecture par image pour esquive + aimbot
  E.scanReset();
  NOW += 100;
  T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  E.collectShared(st, null, OWN, RAD, CFG);
  const ss = E.scanStats();
  ok(ss.scans === 1 && ss.reuse === 1, 'scan partage: esquive + aimbot meme image -> 1 scan (' + ss.scans + '/' + ss.reuse + ')');
  NOW += 40;
  T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(E.scanStats().scans === 2, 'scan partage: image suivante (40 ms) -> nouveau scan (' + E.scanStats().scans + ')');
  // mode leger
  ok(globalThis.__VB_SET_LIGHT(true) === true && globalThis.__VB_TUNE.moveMs === 100 && globalThis.__VB_TUNE.scanMs === 50 && globalThis.__VB_TUNE.xrayMs === 500, 'mode leger: cadences reduites (100/50/500)');
  BRAIN.statsReset();
  NOW += 1000;
  T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  NOW += 60;
  T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(BRAIN.pathStats().plan === 1, 'mode leger: 2 images a 60 ms -> 1 plan (100 ms) (' + BRAIN.pathStats().plan + ')');
  ok(globalThis.__VB_SET_LIGHT(false) === false && globalThis.__VB_TUNE.moveMs === 50 && globalThis.__VB_TUNE.scanMs === 30 && globalThis.__VB_TUNE.xrayMs === 250, 'mode leger: retour aux cadences normales');
  // Auto Move eteint : pas de plan du tout
  globalThis.__VB_AUTOMOVE = false;
  BRAIN.statsReset();
  NOW += 1000;
  const gNone = mkState({ mode: 'generic' });
  T.DODGE(gNone, null, null, OWN, SPD, RAD, CFG);
  ok(BRAIN.pathStats().plan === 0, 'Auto Move off: aucun plan calcule');
  // Auto Move rallume : plan recalcule tout de suite (pas de vieux plan)
  globalThis.__VB_AUTOMOVE = true;
  NOW += 5;
  T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(BRAIN.pathStats().plan >= 1 || globalThis.__VB_LAST.move, 'Auto Move rallume: plan present');
}

// ---------- 4. pont Anode : setMap une fois, setOwn a chaque appel ----------
{
  const calls = globalThis.__CALLS;
  calls.setMap = 0; calls.setBounds = 0; calls.setOwn = 0; calls.setThreats = 0; calls.plan = 0;
  const A = T.ANODE;
  ok(A.openLib() === true, 'pont: bibliotheque native chargee (simulee)');
  const g = makeGrid(12, 12);
  const st = mkState({ _c1012: g });
  const col = { items: [{ x: 1700, y: 1500, vx: -2000, vy: 0, cx: -1, sy: 0, baseRad: 30, dmg: 1000, ttl: 10, pre: 0, arrival: 10, speedTick: 80, homing: false, speed: 2400, rem: 300, lifeTicks: 10, persistTicks: 0, tImpact: 2, margin: 20 }],
    zones: [{ x: 1900, y: 1500, r: 100, t0: 1, t1: 10, dps: 500 }], enemies: [], fans: [] };
  const cfg2 = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  NOW += 1000;
  let r1 = A.pick(st, null, null, OWN, SPD, RAD, cfg2, col, null);
  NOW += 16;
  let r2 = A.pick(st, null, null, OWN, SPD, RAD, cfg2, col, null);
  NOW += 16;
  let r3 = A.pick(st, null, null, OWN, SPD, RAD, cfg2, col, null);
  ok(calls.setMap === 1 && calls.setBounds === 1, 'pont: setMap et setBounds une seule fois pour 3 images (' + calls.setMap + '/' + calls.setBounds + ')');
  ok(calls.setOwn === 3 && calls.setThreats === 3 && calls.plan === 3, 'pont: setOwn/setThreats/plan a chaque image (' + calls.setOwn + '/' + calls.setThreats + '/' + calls.plan + ')');
  ok(typeof r1 === 'number' || r1 === undefined, 'pont: resultat numerique ou undefined');
  // nouvelle carte -> setMap renvoye
  st._c1012 = makeGrid(12, 12);
  NOW += 16;
  A.pick(st, null, null, OWN, SPD, RAD, cfg2, col, null);
  ok(calls.setMap === 2 && calls.setBounds === 2, 'pont: nouvelle carte -> setMap renvoye (' + calls.setMap + ')');
}

// ---------- 5. aimbot : suivi interne reutilise, learnShot en cache, predict/track public inchanges ----------
{
  AIM.reset();
  const st = mkState({ _c1012: null, ownRange: 1800 });
  const en = [{ id: 'e1', x: 2000, y: 1500, hpFrac: 0.5 }];
  NOW += 1000;
  const r1 = AIM.solve(st, en, OWN, NOW, null, { speed: 2600, range: 1800 });
  const out1 = AIM.mem.out, firstRef = out1[0];
  ok(r1 && r1.ok === true && out1.length === 1 && firstRef.id === 'e1', 'aimbot: solve OK, suivi interne utilise');
  NOW += 16;
  const r2 = AIM.solve(st, en, OWN, NOW, null, { speed: 2600, range: 1800 });
  ok(AIM.mem.out === out1 && AIM.mem.out[0] === firstRef && r2 !== r1, 'aimbot: suivi reutilise (meme tableau, meme entree), resultat neuf');
  const p1 = AIM.predict(1200, 0, 0, 600, 0, 0, 1200);
  const p2 = AIM.predict(1200, 0, 0, 600, 0, 0, 3000);
  ok(p1 !== p2 && p1.t > p2.t, 'aimbot: predict public cree des objets distincts (' + p1.t + ' > ' + p2.t + ')');
  const t1 = AIM.track([{ id: 'z1', x: 1000, y: 1000 }], NOW);
  const t2 = AIM.track([{ id: 'z1', x: 1030, y: 1000 }], NOW + 33);
  ok(Array.isArray(t1) && Array.isArray(t2) && t1 !== t2 && Math.abs(t2[0].vx) > 100, 'aimbot: track public cree des tableaux distincts (' + t2[0].vx.toFixed(0) + ' px/s)');
  // learnShot : meme tir relu une seule fois par learnMs (meme objet), relu si l'etat change
  AIM.reset();
  const shotState = mkState({ Projectiles: { a: { speed: 2400, maxRange: 1800, owner: 1, _c3011: { x: 1500, y: 1500 }, _c2932: NOW } }, _c2892: 1 });
  const s1 = AIM.learnShot(shotState, 1500, 1500, NOW);
  ok(s1 && s1.speed === 2400 && s1.range === 1800, 'aimbot: learnShot lit le tir joue');
  shotState.Projectiles.a.speed = 9999;
  NOW += 50;
  const s2 = AIM.learnShot(shotState, 1500, 1500, NOW);
  ok(s2 === s1 && s2.speed === 2400, 'aimbot: learnShot en cache (< 400 ms)');
  NOW += 500;
  const s3 = AIM.learnShot(shotState, 1500, 1500, NOW);
  ok(s3.speed === 9999, 'aimbot: learnShot relu apres 500 ms (' + s3.speed + ')');
  AIM.reset();
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

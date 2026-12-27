// Fuzzing / stress Auto Move v49 (moteur js/engine_v50.js + libflint v49)
// Lecture seule sur le projet ; n'ecrit rien.
// Usage : node audit_v49/fuzz_v49.js [engine_v50.js|build/libflint_v49.js] [frames]
'use strict';
const fs = require('fs');
const file = process.argv[2] || 'js/engine_v50.js';
const N = parseInt(process.argv[3] || '5000', 10);
const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
let NOW = 1700000000000;
Date.now = () => NOW;

let seed = 0xC0FFEE;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
function pick(a) { return a[Math.floor(rnd() * a.length)]; }

globalThis.__FILES = {};
globalThis.__READS = {};
globalThis.File = class {
  constructor(p, mode) { this.p = p; this.m = mode; this.t = ''; }
  readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
  readBytes() { return this.readText(); }
  write(t) { this.t = String(t) + this.t; }
  flush() {}
  close() { globalThis.__FILES[this.p] = this.t; }
  exists() { return false; }
};
globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
globalThis.__VB_ENGINE = 'both';
const m = src.match(/\/\/ ===== Velocity Brawl v(?:2[7-9]|3[0-9]|4[0-9]|5[0-9]) : moteur de dodge/);
if (!m) throw new Error('bloc moteur introuvable dans ' + file);
new Function(src.slice(m.index) + '\n//# sourceURL=' + file)();
const T = globalThis.__VB_TEST;
const BRAIN = globalThis.__VB_BRAIN;
const E = globalThis.__VB_ENG;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };

let pass = 0, fail = 0;
const fails = [];
function ok(c, msg) { if (c) pass++; else { fail++; fails.push(msg); if (fails.length <= 40) console.log('FAIL: ' + msg); } }

function makeGrid(w, h, blocked, sparse) {
  const g = { __bounds: { w: w, h: h } };
  for (let x = 0; x < w; x++) {
    if (!sparse) g[x] = {};
    for (let y = 0; y < h; y++) {
      if (sparse) continue;
      g[x][y] = { _c3033: false };
    }
  }
  for (const t of blocked || []) { if (!g[t[0]]) g[t[0]] = {}; g[t[0]][t[1]] = { _c3033: true }; }
  return g;
}
function mkState(props) {
  return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: null }, props || {});
}
function finiteNum(v) { return typeof v === 'number' && isFinite(v); }
function checkPlan(p, tag, bad) {
  if (!p || typeof p !== 'object') { bad.push(tag + ': plan nul/objet absent'); return; }
  if (!finiteNum(p.ang)) bad.push(tag + ': ang non fini (' + p.ang + ')');
  if (!p.goal || !finiteNum(p.goal[0]) || !finiteNum(p.goal[1])) bad.push(tag + ': goal non fini (' + p.goal + ')');
  if (!p.navGoal || !finiteNum(p.navGoal[0]) || !finiteNum(p.navGoal[1])) bad.push(tag + ': navGoal non fini (' + p.navGoal + ')');
  if (p.decision && !finiteNum(p.decision.cost)) bad.push(tag + ': decision.cost non fini (' + p.decision.cost + ')');
  if (p.decision && (!finiteNum(p.decision.x) || !finiteNum(p.decision.y))) bad.push(tag + ': decision.x/y non fini');
  if (p.orng && !finiteNum(p.orng)) bad.push(tag + ': orng non fini');
  if (p.dbgT && p.dbgT.want != null && !finiteNum(p.dbgT.want)) bad.push(tag + ': dbgT.want non fini');
}

// ---------- A. variables globales ecrasees (comme i/t en v48) ----------
globalThis.i = 'SENTINEL_I'; globalThis.t = 'SENTINEL_T'; globalThis.x = 'SENTINEL_X'; globalThis.y = 'SENTINEL_Y';
globalThis.E = 'SENTINEL_E'; globalThis.L = 'SENTINEL_L'; globalThis.k = 'SENTINEL_K';
globalThis.a = 'SENTINEL_A'; globalThis.p = 'SENTINEL_P';
{
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, Players: { p0: { id: 'e', name: 'colt', x: 2200, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 1200 } } });
  BRAIN.reset();
  for (let f = 0; f < 50; f++) {
    NOW += 60;
    BRAIN.plan(st, { enemies: [{ x: 2200, y: 1500, hp: 3000, maxHp: 4000, name: 'colt', range: 1200, hpFrac: 0.75, visible: true, id: 'e' }], items: [{ x: 1800, y: 1500, vx: -100, vy: 0, ttl: 10, pre: 0, baseRad: 30 }], zones: [{ x: 1600, y: 1600, r: 100, t0: 0, t1: 10 }] }, [1500, 1500], 800, 40, CFG);
  }
  const sent = { i: 'SENTINEL_I', t: 'SENTINEL_T', x: 'SENTINEL_X', y: 'SENTINEL_Y', E: 'SENTINEL_E', L: 'SENTINEL_L', k: 'SENTINEL_K', a: 'SENTINEL_A', p: 'SENTINEL_P' };
  for (const kk of Object.keys(sent)) ok(globalThis[kk] === sent[kk], 'A. globale ' + kk + ' intacte apres 50 plans (valeur ' + globalThis[kk] + ')');
}

// ---------- B. plans BRAIN.plan sur cas extremes ----------
{
  const bad = [];
  let throws = 0, calls = 0;
  const brawlers = ['piper', 'colt', 'shelly', 'frank', 'barley', 'constructor', 'toString', '__proto__', 'inconnu', '', null, undefined, 'BaRRaY', 'larry & lawrie'];
  const modes = ['generic', 'gemgrab', 'brawlball', 'hotzone', 'heist', 'showdown', 'knockout', 'survival', 'inconnu', null];
  function one(tag, st, col, pos, spd, rad) {
    calls++;
    try {
      const p = BRAIN.plan(st, col, pos, spd, rad, CFG);
      checkPlan(p, tag, bad);
    } catch (e) { throws++; bad.push(tag + ': exception ' + (e && e.message)); }
  }
  // B1 : aucun ennemi, cartes diverses (vide, murs partout, sans grille)
  for (const [nm, g] of [['sans grille', null], ['carte vide', makeGrid(20, 20)], ['grille clairsemee', makeGrid(30, 18, [], true)],
    ['mur tout autour', makeGrid(12, 12, (function () { const b = []; for (let x = 0; x < 12; x++) { b.push([x, 0]); b.push([x, 11]); } for (let y = 0; y < 12; y++) { b.push([0, y]); b.push([11, y]); } return b; })())],
    ['carte 1x1', { __bounds: { w: 1, h: 1 }, 0: { 0: { _c3033: false } } }],
    ['tout bloque', (function () { const b = []; for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) b.push([x, y]); return makeGrid(8, 8, b); })()]]) {
    BRAIN.reset();
    for (let f = 0; f < 20; f++) {
      NOW += 60;
      one('B1 ' + nm + ' f' + f, mkState({ _c1012: g, mapCenter: [1500, 1500] }), { enemies: [], items: [], zones: [] }, [1500, 1500], 800, 40);
    }
  }
  // B2 : ennemis colles, positions NaN / enormes / infinies
  {
    const g = makeGrid(24, 24);
    BRAIN.reset();
    const weird = [
      { id: 'nan', name: 'colt', x: NaN, y: 1500, hpFrac: 0.8, hp: 3000, range: 1200, visible: true },
      { id: 'inf', name: 'piper', x: 1e7, y: -1e7, hpFrac: 1, hp: 4000, range: 2900, visible: true },
      { id: 'huge', name: 'frank', x: 1e7, y: -1e7, hpFrac: 0.5, hp: 5000, range: 700, visible: true },
      { id: 'zero', name: 'shelly', x: 1500, y: 1500, hpFrac: 1, hp: 3000, range: 1500, visible: true },
      { id: 'same1', name: 'colt', x: 1505, y: 1502, hpFrac: 0.2, hp: 500, range: 1200, visible: true },
      { id: 'same2', name: 'colt', x: 1506, y: 1503, hpFrac: 0.2, hp: 500, range: 1200, visible: true },
      { id: 'nanhp', name: 'colt', x: 2000, y: 1500, hpFrac: NaN, hp: NaN, range: NaN, visible: true },
      { id: 'hugehp', name: 'colt', x: 2000, y: 1600, hpFrac: 1e9, hp: 1e12, range: -5, visible: true }
    ];
    for (let f = 0; f < 60; f++) {
      NOW += 60;
      one('B2 ennemis extremes f' + f, mkState({ _c1012: g, ownName: pick(brawlers), mode: pick(modes) }), { enemies: weird, items: [], zones: [] }, [1500, 1500], 800, 40);
    }
    // position joueur NaN / enorme
    for (const pos of [[NaN, NaN], [1e7, 1500], [-1e7, 1e7], [0, 0]]) {
      BRAIN.reset(); NOW += 60;
      one('B2 pos joueur ' + pos, mkState({ _c1012: g, ownName: 'colt' }), { enemies: weird, items: [], zones: [] }, pos, 800, 40);
    }
    // vitesse / rayon 0, negatif, NaN
    for (const [spd, rad] of [[0, 40], [-800, 40], [NaN, 40], [800, 0], [800, -40], [800, NaN], [1e9, 40]]) {
      BRAIN.reset(); NOW += 60;
      one('B2 spd/rad ' + spd + '/' + rad, mkState({ _c1012: g, ownName: 'colt' }), { enemies: weird, items: [], zones: [] }, [1500, 1500], spd, rad);
    }
    // projectile a vitesse nulle, positions NaN, ttl/pre etranges
    const items = [
      { x: 1600, y: 1500, vx: 0, vy: 0, ttl: 10, pre: 0, baseRad: 30 },
      { x: 1550, y: 1500, vx: 0, vy: 0, ttl: 0, pre: 0, baseRad: 0 },
      { x: NaN, y: 1500, vx: -50, vy: 0, ttl: 10, pre: 0, baseRad: 30 },
      { x: 1600, y: NaN, vx: 0, vy: NaN, ttl: 10, pre: 0, baseRad: 30 },
      { x: 1600, y: 1500, vx: 1e12, vy: -1e12, ttl: 10, pre: 0, baseRad: 30 }
    ];
    const zones = [{ x: 1500, y: 1500, r: 200, t0: 0, t1: 10 }, { x: NaN, y: 1500, r: 100, t0: 0, t1: 10 }, { x: 1500, y: 1500, r: NaN, t0: 0, t1: 10 }];
    BRAIN.reset();
    for (let f = 0; f < 60; f++) {
      NOW += 60;
      one('B2 projectiles/zones extremes f' + f, mkState({ _c1012: g, ownName: 'colt' }), { enemies: [weird[0], weird[1], weird[3]], items: items, zones: zones }, [1500, 1500], 800, 40);
    }
  }
  // B3 : beaucoup d'ennemis / tirs / zones (limites de tableaux)
  {
    const g = makeGrid(30, 30);
    const many = [];
    for (let i = 0; i < 90; i++) many.push({ id: 'e' + i, name: pick(['colt', 'frank', 'piper', 'shelly']), x: 1500 + Math.cos(i) * (200 + i * 20), y: 1500 + Math.sin(i) * (200 + i * 20), hpFrac: (i % 10) / 10, hp: 2000, range: 1200, visible: i % 3 !== 0 });
    const manyItems = [];
    for (let i = 0; i < 100; i++) manyItems.push({ x: 1500 + Math.cos(i) * 150, y: 1500 + Math.sin(i) * 150, vx: Math.cos(i) * 80, vy: Math.sin(i) * 80, ttl: 10, pre: 0, baseRad: 20 });
    const manyZones = [];
    for (let i = 0; i < 60; i++) manyZones.push({ x: 1500 + Math.cos(i) * 120, y: 1500 + Math.sin(i) * 120, r: 60, t0: 0, t1: 10 });
    BRAIN.reset();
    for (let f = 0; f < 40; f++) {
      NOW += 60;
      one('B3 saturation f' + f, mkState({ _c1012: g, ownName: 'piper' }), { enemies: many, items: manyItems, zones: manyZones }, [1500, 1500], 800, 40);
    }
  }
  // B4 : gaz, dangers, butin, objectifs, coequipiers heterogenes
  {
    const g = makeGrid(24, 24);
    BRAIN.reset();
    const sts = [
      mkState({ _c1012: g, mode: 'showdown', gas: { x: 1500, y: 1500, r: 500 }, ownHp: 500 }),
      mkState({ _c1012: g, mode: 'gemgrab', gems: [{ x: 1700, y: 1700 }], gemCenter: [1800, 1800] }),
      mkState({ _c1012: g, mode: 'brawlball', ball: { x: 1700, y: 1500 }, enemyGoal: [2800, 1500], hasBall: true }),
      mkState({ _c1012: g, mode: 'hotzone', hotZone: { x: 2000, y: 2000, r: 400 } }),
      mkState({ _c1012: g, mode: 'heist', enemySafe: { x: 2500, y: 2500 } }),
      mkState({ _c1012: g, ownHp: 0, ownMaxHp: 4000, ownName: 'colt' }),
      mkState({ _c1012: g, ownHp: 100, ownMaxHp: 0, ownName: 'frank' }),
      mkState({ _c1012: g, loot: [{ x: 1600, y: 1600 }, { x: NaN, y: 1500 }], teammates: [{ x: 1550, y: 1500 }, { pos: [1600, 1600] }, null] }),
      mkState({ _c1012: g, ownReloading: true, ownAmmo: 0 })
    ];
    for (let i = 0; i < sts.length; i++) {
      for (let f = 0; f < 15; f++) { NOW += 60; one('B4 etat ' + i + ' f' + f, sts[i], { enemies: [{ id: 'e', name: 'frank', x: 1800, y: 1500, hpFrac: 0.8, hp: 4000, range: 700, visible: true }], items: [], zones: [] }, [1500, 1500], 800, 40); }
    }
    // dangers et decorations
    const stHz = mkState({
      _c1012: g,
      Dangers: [{ x: 1600, y: 1500, r: 200 }],
      Movables: [{ x: 1700, y: 1700, r: 100, speed: 300, from: [0, 0], to: [3000, 3000], name: 'train' }],
      teammates: [{ x: 1550, y: 1500 }]
    });
    for (let f = 0; f < 30; f++) { NOW += 60; one('B4 dangers f' + f, stHz, { enemies: [], items: [], zones: [] }, [1500, 1500], 800, 40); }
  }
  ok(throws === 0, 'B. aucune exception BRAIN.plan sur ' + calls + ' appels extremes (' + throws + ' exceptions)');
  ok(bad.length === 0, 'B. sorties finies sur ' + calls + ' appels extremes (' + bad.length + ' problemes' + (bad.length ? ' : ' + bad.slice(0, 5).join(' | ') : '') + ')');
}

// ---------- C. fuzzing aleatoire massif de BRAIN.plan ----------
{
  const bad = [];
  let throws = 0;
  const names = ['colt', 'piper', 'frank', 'shelly', 'belle', 'barley', 'constructor', 'toString', 'zzz', ''];
  for (let f = 0; f < N; f++) {
    NOW += 16 + ri(0, 60);
    const w = ri(1, 32), h = ri(1, 32);
    let g;
    if (rnd() < 0.08) g = null;
    else {
      g = { __bounds: { w: w, h: h } };
      const sparse = rnd() < 0.5;
      for (let x = 0; x < w; x++) {
        if (!sparse) g[x] = {};
        for (let y = 0; y < h; y++) {
          if (sparse) continue;
          g[x][y] = { _c3033: rnd() < 0.18, bush: rnd() < 0.1 };
        }
      }
      if (sparse) for (let k = 0; k < 200; k++) { const tx = ri(0, w - 1), ty = ri(0, h - 1); if (!g[tx]) g[tx] = {}; g[tx][ty] = { _c3033: rnd() < 0.5 }; }
    }
    const pos = [rnd() < 0.02 ? NaN : rnd() * w * 300, rnd() < 0.02 ? 1e7 : rnd() * h * 300];
    const spd = rnd() < 0.05 ? pick([0, -100, NaN, 1e6]) : 500 + rnd() * 500;
    const rad = rnd() < 0.05 ? pick([0, -10, NaN]) : 20 + rnd() * 50;
    const en = [];
    const ne = ri(0, 15);
    for (let i = 0; i < ne; i++) {
      const wr = rnd();
      en.push({
        id: 'e' + i, name: pick(names),
        x: wr < 0.03 ? NaN : (wr < 0.05 ? 1e7 : rnd() * w * 300 * 1.2 - 100),
        y: wr < 0.03 ? NaN : (wr < 0.05 ? -1e7 : rnd() * h * 300 * 1.2 - 100),
        hpFrac: rnd() < 0.1 ? -1 : rnd(), hp: rnd() * 5000,
        range: rnd() < 0.3 ? 0 : rnd() * 3200, visible: rnd() < 0.75,
        tank: rnd() < 0.15, melee: rnd() < 0.1
      });
    }
    const items = [];
    const ni = ri(0, 12);
    for (let i = 0; i < ni; i++) {
      const wr = rnd();
      items.push({
        x: wr < 0.04 ? NaN : rnd() * w * 300,
        y: wr < 0.04 ? 1e7 : rnd() * h * 300,
        vx: rnd() < 0.1 ? 0 : (rnd() * 2 - 1) * 1500,
        vy: rnd() < 0.1 ? 0 : (rnd() * 2 - 1) * 1500,
        ttl: rnd() < 0.1 ? 0 : 1 + rnd() * 15, pre: ri(0, 3), baseRad: rnd() * 80
      });
    }
    const zones = [];
    const nz = ri(0, 8);
    for (let i = 0; i < nz; i++) zones.push({ x: rnd() * w * 300, y: rnd() * h * 300, r: rnd() * 400, t0: ri(0, 4), t1: ri(0, 15), kind: rnd() < 0.2 ? 'enemy' : 'zone' });
    const st = mkState({
      _c1012: g, mode: pick(['generic', 'gemgrab', 'brawlball', 'hotzone', 'heist', 'showdown']),
      ownName: pick(names), ownHp: rnd() * 5000, ownMaxHp: 4000,
      mapCenter: [w * 150, h * 150],
      gas: rnd() < 0.1 ? { x: rnd() * w * 300, y: rnd() * h * 300, r: rnd() * 1500 } : null,
      loot: rnd() < 0.1 ? [{ x: rnd() * w * 300, y: rnd() * h * 300 }] : null,
      teammates: rnd() < 0.1 ? [{ x: rnd() * w * 300, y: rnd() * h * 300 }] : null
    });
    try {
      const p = BRAIN.plan(st, { enemies: en, items: items, zones: zones }, pos, spd, rad, CFG);
      checkPlan(p, 'C f' + f, bad);
    } catch (e) { throws++; if (throws <= 5) bad.push('C f' + f + ': exception ' + (e && e.message)); }
  }
  ok(throws === 0, 'C. fuzzing ' + N + ' plans aleatoires : aucune exception (' + throws + ')');
  ok(bad.length === 0, 'C. fuzzing ' + N + ' plans aleatoires : sorties finies (' + bad.length + ' problemes' + (bad.length ? ' : ' + bad.slice(0, 5).join(' | ') : '') + ')');
}

// ---------- D. __VB_DODGE chemin complet + bascules Auto Move / Auto Dodge en cours d'image ----------
{
  const bad = [];
  let throws = 0, finite = 0, undef = 0, nonFinie = 0, calls = 0, fallbacks = 0;
  globalThis.__VB_AUTOMOVE = true; globalThis.__VB_AUTODODGE = true;
  globalThis.__VB_BRAIN_FALLBACK = 0;
  const g = makeGrid(24, 24, [[5, 5], [5, 6], [5, 7], [10, 10]]);
  for (let f = 0; f < N; f++) {
    NOW += 33 + ri(0, 40);
    const st = mkState({
      _c1012: rnd() < 0.05 ? null : g,
      _c2892: 'own', ownTeam: 1,
      ownName: pick(['colt', 'piper', 'frank', 'shelly', 'constructor', '']),
      mode: pick(['generic', 'gemgrab', 'brawlball', 'showdown']),
      ownHp: rnd() < 0.1 ? 0 : rnd() * 4000, ownMaxHp: 4000,
      Players: {
        p0: { id: 'e0', name: pick(['colt', 'frank', 'piper']), x: rnd() < 0.05 ? NaN : rnd() * 7200, y: rnd() < 0.05 ? Infinity : rnd() * 7200, hp: rnd() * 3000, maxHp: 4000, team: 2, range: rnd() * 2500 },
        p1: { id: 'e1', name: 'shelly', x: rnd() * 7200, y: rnd() * 7200, hp: 1000, maxHp: 3000, team: 2, range: 1500 }
      },
      Projectiles: rnd() < 0.5 ? {
        b0: { speed: rnd() < 0.1 ? 0 : 1200 + rnd() * 2000, maxRange: 1500, owner: 0, _c3011: [rnd() * 7200, rnd() * 7200], _c2353: rnd() * 360, _c2932: NOW, _c2047: 30, damage: 900 }
      } : {}
    });
    // bascule des flags en pleine image (avant et apres l'appel)
    const sw = ri(0, 9);
    if (sw === 0) globalThis.__VB_AUTOMOVE = !globalThis.__VB_AUTOMOVE;
    if (sw === 1) globalThis.__VB_AUTODODGE = !globalThis.__VB_AUTODODGE;
    if (sw === 2) { globalThis.__VB_AUTOMOVE = true; globalThis.__VB_AUTODODGE = true; }
    const pos = [rnd() * 7200, rnd() * 7200];
    calls++;
    try {
      const a = T.DODGE(st, null, null, pos, rnd() < 0.05 ? 0 : 800, rnd() < 0.05 ? 0 : 40, CFG);
      if (a === undefined) undef++;
      else if (typeof a === 'number' && isFinite(a)) finite++;
      else { nonFinie++; bad.push('D f' + f + ': direction non finie ' + a); }
      if (globalThis.__VB_AUTOMOVE && globalThis.__VB_AUTODODGE === false && a !== undefined && !(typeof a === 'number' && isFinite(a))) bad.push('D f' + f + ': Auto Move seul non fini');
    } catch (e) { throws++; if (throws <= 5) bad.push('D f' + f + ': exception ' + (e && e.message)); }
    if (sw === 3) { globalThis.__VB_AUTODODGE = !globalThis.__VB_AUTODODGE; }
  }
  fallbacks = globalThis.__VB_BRAIN_FALLBACK || 0;
  ok(throws === 0, 'D. __VB_DODGE ' + calls + ' images aleatoires avec bascules : aucune exception (' + throws + ')');
  ok(nonFinie === 0 && bad.length === 0, 'D. __VB_DODGE : jamais de direction non finie (' + bad.length + ' problemes' + (bad.length ? ' : ' + bad.slice(0, 3).join(' | ') : '') + ')');
  ok(globalThis.__VB_AUTO_PATH && typeof globalThis.__VB_AUTO_PATH() === 'string', 'D. chemin save/vb_automove.txt toujours defini');
  globalThis.__VB_AUTOMOVE = true; globalThis.__VB_AUTODODGE = false;
  // E. Auto Move seul doit toujours bouger : direction finie et non nulle sur une carte vide
  {
    BRAIN.reset();
    const gE = makeGrid(24, 24);
    let moved = 0, distinct = {}, err = 0;
    for (let f = 0; f < 60; f++) {
      NOW += 60;
      const st = mkState({ _c1012: gE, _c2892: 'own', ownTeam: 1, ownRange: 1800, ownName: 'shelly' });
      try {
        const a = T.DODGE(st, null, null, [1500, 1500], 800, 40, CFG);
        if (typeof a === 'number' && isFinite(a)) { moved++; distinct[Math.round(a * 10) / 10] = 1; } else err++;
      } catch (e) { err++; }
    }
    ok(err === 0 && moved === 60 && Object.keys(distinct).length >= 3, 'E. Auto Move seul carte vide : 60/60 directions finies et variees (' + moved + ', ' + Object.keys(distinct).length + ' angles, err ' + err + ')');
  }
  // F. repli v29 quand v3 rend un plan non fini, avec donnees extremes
  {
    BRAIN.reset();
    const gF = makeGrid(24, 24);
    const stF = mkState({ _c1012: gF, _c2892: 'own', ownTeam: 1, ownName: 'colt', Players: { p0: { id: 'e', name: 'frank', x: 2100, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 700 } } });
    const saved = BRAIN.plan;
    globalThis.__VB_BRAIN_FALLBACK = 0;
    BRAIN.plan = function () { return { ang: NaN, goal: [NaN, NaN] }; };
    let aF = null, badF = 0;
    try { aF = T.DODGE(stF, null, null, [1500, 1500], 800, 40, CFG); } catch (e) { badF++; }
    BRAIN.plan = saved;
    ok(badF === 0 && typeof aF === 'number' && isFinite(aF) && globalThis.__VB_BRAIN_FALLBACK === 1, 'F. repli v29 sur plan NaN -> direction finie (' + aF + ', repli ' + globalThis.__VB_BRAIN_FALLBACK + ')');
  }
}

console.log('FUZZ ' + file + ' : pass=' + pass + ' fail=' + fail);
if (fail) { console.log('--- echecs ---'); for (const f of fails) console.log(' - ' + f); process.exitCode = 1; }

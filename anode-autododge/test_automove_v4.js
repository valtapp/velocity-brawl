// Tests Auto Move v4 (garde des distances contre les brawlers a distance) - work_automove_v4
// Usage : node test_automove_v4.js engine_v50_am4.js
// Cas : Valt brawler courte portee face a un sniper (reste au bord de sa portee, recule s'il est trop pres),
// Valt sniper face a un tank (non-regression), sniper vs sniper, on depasse la portee ennemie (plus de poussee
// a er + 50), lanceur, plusieurs ennemis meles (le plus dangereux impose la distance), valeurs v3 conservees.
const fs = require('fs');
const file = process.argv[2] || 'engine_v50_am4.js';
const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
let NOW = 1700000000000;
Date.now = () => NOW;
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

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
globalThis.__VB_ENGINE = 'velocity';
const m = src.match(/\/\/ ===== Velocity Brawl v(2[7-9]|3[0-9]|4[0-9]|5[0-9]) : moteur de dodge/);
if (!m) throw new Error('bloc moteur introuvable');
new Function(src.slice(m.index) + '\n//# sourceURL=' + file)();
const BRAIN = globalThis.__VB_BRAIN;
const OWN = [1500, 1500], SPD = 800, RAD = 40;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
const LESSON_FILE = 'C:/test/save/vb_automove_lessons.json';

function makeGrid(w, h) {
  const g = { __bounds: { w: w, h: h } };
  for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; }
  return g;
}
function mkState(props) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: null }, props || {}); }
function plan(state, col, pos, spd, rad) { return BRAIN.plan(state, col, pos || OWN, spd || SPD, rad || RAD, CFG); }
function resetAll() { BRAIN.reset(); BRAIN.lessons.reset(); globalThis.__FILES[LESSON_FILE] = ''; NOW += 1000; }
const G = makeGrid(24, 24);

// ---------- 0. options v4 presentes ----------
{
  ok(BRAIN.opts.safeMargin === 150 && BRAIN.opts.rangeEdge === 0.92,
    'options v4: safeMargin 150 / rangeEdge 0.92 (' + BRAIN.opts.safeMargin + ' / ' + BRAIN.opts.rangeEdge + ')');
}

// ---------- 1. Valt courte portee (shelly 1500) face a un sniper (piper 2900) ----------
{
  const piper = (d) => ({ enemies: [{ id: 's', name: 'piper', x: 1500 + d, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  // a 900 px (trop pres) : distance visee = bord de notre portee (0.92 x 1500 = 1380), pas 0.55 x 1500 = 825
  resetAll();
  const p = plan(mkState({ _c1012: G, ownName: 'shelly', ownRange: 1500 }), piper(900));
  ok(p.dbgT.enemyType === 'long' && p.dbgT.enemyReach === 2900, 'courte vs sniper: piper longue portee 2900 (' + p.dbgT.enemyType + '/' + p.dbgT.enemyReach + ')');
  ok(Math.abs(p.dbgT.want - 0.92 * 1500) < 1, 'courte vs sniper: want = bord de portee 1380 (avant 825) (' + Math.round(p.dbgT.want) + ')');
  ok(p.dbgT.want >= 900 + 300, 'courte vs sniper: on garde au moins 300 px de plus que l ancienne cible (' + Math.round(p.dbgT.want) + ' vs 825)');
  ok(p.state === 'FIGHT' && /trop pres/.test(p.why), 'courte vs sniper: a 900 px -> recul controle (' + p.state + ' / ' + p.why.split(' | ')[0] + ')');
  ok(p.decision.x <= 1500, 'courte vs sniper: la commande recule ou tient, n avance pas vers le sniper (' + p.decision.x + ',' + p.decision.y + ')');
  // le but de combat s'eloigne du sniper (bande haute 1520 + 40 = 1560 px du sniper)
  const dGoal = Math.hypot(p.goal[0] - 2400, p.goal[1] - 1500);
  ok(dGoal >= 0.92 * 1500, 'courte vs sniper: but de combat a au moins 1380 du sniper (' + Math.round(dGoal) + ')');
  // a 2000 px (hors de notre portee, dans la sienne) : on approche seulement jusqu'a 1380, jamais a 825
  resetAll();
  const p2 = plan(mkState({ _c1012: G, ownName: 'shelly', ownRange: 1500 }), piper(2000));
  ok(Math.abs(p2.dbgT.want - 0.92 * 1500) < 1 && p2.state === 'FIGHT', 'courte vs sniper: a 2000 px on vise 1380 (' + Math.round(p2.dbgT.want) + ' / ' + p2.state + ')');
  const dGoal2 = Math.hypot(p2.goal[0] - 3500, p2.goal[1] - 1500);
  ok(Math.abs(dGoal2 - 1380) < 30, 'courte vs sniper: but a 1380 du sniper (' + Math.round(dGoal2) + ')');
  // dans la bande [1240,1520] : on reste (pas d'approche)
  resetAll();
  const p3 = plan(mkState({ _c1012: G, ownName: 'shelly', ownRange: 1500 }), piper(1380));
  ok(p3.state === 'KEEP', 'courte vs sniper: a 1380 px dans la bande -> KEEP (' + p3.state + ')');
  // lanceur (barley 1900) face a shelly 1500 : meme garde, bord de portee
  resetAll();
  const p4 = plan(mkState({ _c1012: G, ownName: 'shelly', ownRange: 1500 }), { enemies: [{ id: 'b', name: 'barley', x: 2000, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p4.dbgT.enemyType === 'thrower' && Math.abs(p4.dbgT.want - 1380) < 1, 'courte vs lanceur: bord de portee 1380 (' + p4.dbgT.enemyType + '/' + Math.round(p4.dbgT.want) + ')');
  // tireur longue portee (colt, portee lue 1000) contre shelly : hors de sa portee (1000 + 150) borne au bord 1380
  resetAll();
  const p5 = plan(mkState({ _c1012: G, ownName: 'shelly', ownRange: 1500 }), { enemies: [{ id: 'c', name: 'colt', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p5.dbgT.enemyReach === 2400 && Math.abs(p5.dbgT.want - 1380) < 1, 'courte vs colt 2400: bord de portee 1380 (' + p5.dbgT.enemyReach + '/' + Math.round(p5.dbgT.want) + ')');
}

// ---------- 2. Valt sniper (piper 2900) face a un tank (frank 700) : non-regression ----------
{
  resetAll();
  const p = plan(mkState({ _c1012: G, ownName: 'piper', ownRange: 2900 }), { enemies: [{ id: 't', name: 'frank', x: 1500 + 900, y: 1500, hpFrac: 0.8, hp: 5600 }] });
  ok(p.ownCls === 'long' && Math.abs(p.orng - 2900) < 1, 'sniper vs tank: piper 2900 lue (' + p.orng + ' / ' + p.ownCls + ')');
  ok(Math.abs(p.dbgT.want - 0.85 * 2900) < 2, 'sniper vs tank: want = 85 % de 2900 = 2465, inchange (' + Math.round(p.dbgT.want) + ')');
  ok(p.dbgT.want >= 700 + 120, 'sniper vs tank: hors de la portee du tank (' + Math.round(p.dbgT.want) + ')');
  ok(p.state === 'FIGHT' && /trop pres/.test(p.why), 'sniper vs tank: tank a 900 px trop proche -> recul (' + p.state + ')');
  ok(p.decision.x <= 1500, 'sniper vs tank: recule du tank (' + p.decision.x + ',' + p.decision.y + ')');
  // tank a 2400 px : dans la bande [2325,2605] -> KEEP, pas d'approche
  resetAll();
  const p2 = plan(mkState({ _c1012: G, ownName: 'piper', ownRange: 2900 }), { enemies: [{ id: 't', name: 'frank', x: 1500 + 2400, y: 1500, hpFrac: 0.8, hp: 5600 }] });
  ok(p2.state === 'KEEP', 'sniper vs tank: a 2400 px -> KEEP (' + p2.state + ')');
  // shotgun (shelly 1500) : tank frank -> 0.85 x 1500 = 1275 (inchange)
  resetAll();
  const p3 = plan(mkState({ _c1012: G, ownName: 'shelly', ownRange: 1500 }), { enemies: [{ id: 't', name: 'frank', x: 1500 + 800, y: 1500, hpFrac: 0.8, hp: 5600 }] });
  ok(Math.abs(p3.dbgT.want - 0.85 * 1500) < 2, 'shelly vs tank: 85 % de 1500 = 1275, inchange (' + Math.round(p3.dbgT.want) + ')');
}

// ---------- 3. sniper vs sniper : bord de portee (avant 80 %) ----------
{
  resetAll();
  const p = plan(mkState({ _c1012: G, ownName: 'piper', ownRange: 2900 }), { enemies: [{ id: 's', name: 'belle', x: 1500 + 1500, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.dbgT.enemyType === 'long' && Math.abs(p.dbgT.want - 0.92 * 2900) < 1, 'sniper vs sniper: 92 % de 2900 = 2668 (avant 2320) (' + Math.round(p.dbgT.want) + ')');
  ok(p.dbgT.want >= p.dbgT.enemyReach - 2900 + 2668 - 1, 'sniper vs sniper: reste au bord de sa portee');
  ok(p.decision.x <= 1500, 'sniper vs sniper: a 1500 px trop proche -> recule (' + p.decision.x + ',' + p.decision.y + ')');
}

// ---------- 4. on depasse la portee ennemie : plus de poussee a er + 50, marge de securite gardee ----------
{
  // piper 2900 contre colt 2400, vie pleine : want = 2400 + 150 = 2550 (avant 2400 + 50 = 2450)
  resetAll();
  const p = plan(mkState({ _c1012: G, ownName: 'piper', ownRange: 2900 }), { enemies: [{ id: 'c', name: 'colt', x: 1500 + 1500, y: 1500, hpFrac: 0.8, hp: 4000 }] });
  ok(Math.abs(p.dbgT.want - 2550) < 1, 'depasse portee ennemie: colt 2400 -> 2550 (avant 2450) (' + Math.round(p.dbgT.want) + ')');
  ok(p.dbgT.want - p.dbgT.band[0] >= 140 - 1 && p.dbgT.band[0] >= 2400,
    'depasse portee ennemie: toute la bande [basse=' + Math.round(p.dbgT.band[0]) + '] reste hors de sa portee 2400');
  // place a 2350 (dans la portee du colt) : recul controle
  resetAll();
  const p2 = plan(mkState({ _c1012: G, ownName: 'piper', ownRange: 2900 }), { enemies: [{ id: 'c', name: 'colt', x: 1500 + 2350, y: 1500, hpFrac: 0.8, hp: 4000 }] });
  ok(p2.state === 'FIGHT' && /trop pres/.test(p2.why), 'depasse portee ennemie: a 2350 px trop pres -> recul (' + p2.state + ' / ' + p2.why.split(' | ')[0] + ')');
  ok(p2.decision.x <= 1500, 'depasse portee ennemie: recule du colt (' + p2.decision.x + ',' + p2.decision.y + ')');
  // mid Colt 2400 contre lanceur barley 1900 : 1900 + 150 = 2050
  resetAll();
  const p3 = plan(mkState({ _c1012: G, ownName: 'colt', ownRange: 2400 }), { enemies: [{ id: 'b', name: 'barley', x: 1500 + 1100, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(Math.abs(p3.dbgT.want - 2050) < 1, 'colt vs lanceur 1900: 2050 hors de sa portee (' + Math.round(p3.dbgT.want) + ')');
}

// ---------- 5. plusieurs ennemis meles ----------
{
  // colt 2400 : sniper piper a 2000, tank frank a 800, shotgun shelly a 1200
  const piper = { id: 'p', name: 'piper', x: 1500 + 2000, y: 1500, hpFrac: 0.8, hp: 3000 };
  const frank = { id: 'f', name: 'frank', x: 1500, y: 1500 - 800, hpFrac: 1, hp: 7000 };
  const shelly = { id: 's', name: 'shelly', x: 1500 - 1200, y: 1500, hpFrac: 0.9, hp: 3600 };
  resetAll();
  const pAll = plan(mkState({ _c1012: G, ownName: 'colt', ownRange: 2400 }), { enemies: [piper, frank, shelly] });
  resetAll();
  const pNoPiper = plan(mkState({ _c1012: G, ownName: 'colt', ownRange: 2400 }), { enemies: [frank, shelly] });
  resetAll();
  const pOnlyPiper = plan(mkState({ _c1012: G, ownName: 'colt', ownRange: 2400 }), { enemies: [piper] });
  resetAll();
  const pOnlyTank = plan(mkState({ _c1012: G, ownName: 'colt', ownRange: 2400 }), { enemies: [frank] });
  resetAll();
  const pOnlyShelly = plan(mkState({ _c1012: G, ownName: 'colt', ownRange: 2400 }), { enemies: [shelly] });
  ok(pAll.threats === 3, 'multi: trois ennemis comptes (' + pAll.threats + ')');
  ok(Math.abs(pAll.dbgT.want - 0.92 * 2400) < 1,
    'multi: le sniper impose le bord de portee 2208 (' + Math.round(pAll.dbgT.want) + ')');
  ok(Math.abs(pOnlyPiper.dbgT.want - 2208) < 1 && Math.abs(pAll.dbgT.want - pOnlyPiper.dbgT.want) < 1,
    'multi: avec le sniper, distance = celle du sniper seul (2208)');
  ok(pNoPiper.dbgT.want < pAll.dbgT.want - 100,
    'multi: sans le sniper, le tank impose 85 % (2040) < 2208 (' + Math.round(pNoPiper.dbgT.want) + ' < ' + Math.round(pAll.dbgT.want) + ')');
  ok(Math.abs(pOnlyTank.dbgT.want - 0.85 * 2400) < 2 && Math.abs(pOnlyShelly.dbgT.want - 0.72 * 2400) < 2,
    'multi: tank seul 2040, shotgun seul 1728 (' + Math.round(pOnlyTank.dbgT.want) + ' / ' + Math.round(pOnlyShelly.dbgT.want) + ')');
  ok(pAll.danger > pOnlyPiper.danger && pAll.danger > pNoPiper.danger, 'multi: danger cumule max (' + pAll.danger + ')');
  ok(pAll.decision.hits === 0 && isFinite(pAll.decision.cost), 'multi: decision chiffree sans coup');
  // multi avec cible faible (tirable) + sniper : le sniper eloigne
  resetAll();
  const pKill = plan(mkState({ _c1012: G, ownName: 'colt', ownRange: 2400 }), { enemies: [
    { id: 'k', name: 'colt', x: 1500 + 900, y: 1500, hpFrac: 0.15, hp: 500, range: 1000 },
    { id: 'p', name: 'piper', x: 1500 - 1400, y: 1500, hpFrac: 0.8, hp: 3000 }
  ] });
  ok(pKill.dbgT.id === 'k' && Math.abs(pKill.dbgT.want - 2208) < 1,
    'multi: cible faible gardee mais distance imposee par le sniper (id=' + pKill.dbgT.id + ', want=' + Math.round(pKill.dbgT.want) + ')');
}

// ---------- 6. valeurs v3 conservees (tireur moyen contre courte portee / tank) ----------
{
  resetAll();
  const p = plan(mkState({ _c1012: G, ownName: 'colt', ownRange: 1800 }), { enemies: [{ id: 't', name: 'frank', x: 1500 + 400, y: 1500, hpFrac: 1, hp: 7000 }] });
  ok(Math.abs(p.dbgT.want - 0.85 * 1800) < 2, 'v3 conserve: colt 1800 vs frank -> 1530 (' + Math.round(p.dbgT.want) + ')');
  resetAll();
  const p2 = plan(mkState({ _c1012: G, ownName: 'colt', ownRange: 1800 }), { enemies: [{ id: 's', name: 'shelly', x: 1500 + 500, y: 1500, hpFrac: 0.9, hp: 3800 }] });
  ok(Math.abs(p2.dbgT.want - 1650) < 2, 'v3 conserve: colt 1800 vs shelly -> 1650 (1500 + 150) (' + Math.round(p2.dbgT.want) + ')');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

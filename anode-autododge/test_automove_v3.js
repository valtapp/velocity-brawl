// Tests Auto Move v3 (adaptation par brawler + multi-ennemis) - work_automove_v3
// Usage : node test_automove_v3.js engine_v39_am3.js
// Couvre : profil du brawler joue (sniper vs tank), table ennemie + repli, distance de securite
// tank/shotgun, ennemi sniper (couvert / hors ligne), deux ennemis de types differents (le plus
// dangereux impose la distance), deux ennemis de part et d'autre (retraite pas au milieu), trois
// ennemis (cote le moins menace), ennemi connu hors vue (derniere position), esquive sans exposition
// a un troisieme ennemi, priorite de la portee lue dans le jeu sur la table.
const fs = require('fs');
const file = process.argv[2] || 'engine_v39_am3.js';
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

function makeGrid(w, h, blocked, bushes) {
  const g = { __bounds: { w: w, h: h } };
  for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; }
  for (const t of blocked || []) g[t[0]][t[1]]._c3033 = true;
  for (const t of bushes || []) g[t[0]][t[1]].bush = true;
  return g;
}
function mkState(props) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: null }, props || {}); }
function plan(state, col, pos, spd, rad) { return BRAIN.plan(state, col, pos || OWN, spd || SPD, rad || RAD, CFG); }
function resetAll() { BRAIN.reset(); BRAIN.lessons.reset(); globalThis.__FILES[LESSON_FILE] = ''; NOW += 1000; }

// ---------- 0. tables et repli ----------
{
  ok(BRAIN.profileOf('Piper') && BRAIN.profileOf('Piper').r === 2900 && BRAIN.profileOf('Piper').c === 'long', 'table: piper longue portee 2900');
  ok(BRAIN.profileOf('frank') && BRAIN.profileOf('frank').c === 'tank', 'table: frank tank');
  ok(BRAIN.enemyReachOf({ name: 'shelly' }) === 1500 && BRAIN.enemyTypeOf({ name: 'shelly' }) === 'short', 'table: shelly courte portee 1500');
  ok(BRAIN.enemyReachOf({ name: 'inconnu', range: 1100 }) === 1100 && BRAIN.enemyTypeOf({ name: 'inconnu', range: 1100 }) === 'short',
    'repli: brawler inconnu -> portee lue dans le jeu (1100) et type courte portee');
  ok(BRAIN.enemyReachOf({ name: 'inconnu2', tank: true }) === 800, 'repli: brawler inconnu tank -> estimation 800');
  ok(BRAIN.enemyReachOf({ name: 'inconnu3' }) === 0, 'repli: aucune info -> portee 0 (pas d invention)');
  // la portee lue dans le jeu reste prioritaire sur la table
  const g = makeGrid(24, 24);
  resetAll();
  const p = plan(mkState({ _c1012: g, ownName: 'piper', ownRange: 1200 }), { enemies: [] });
  ok(p.orng === 1200 && p.orngSrc === 'state.ownRange', 'priorite: portee lue (state) > table (' + p.orng + ' / ' + p.orngSrc + ')');
}

// ---------- 1. brawler joue : sniper vs tank, distances tenues differentes ----------
{
  const g = makeGrid(24, 24);
  const enemy = { id: 'e', name: 'frank', x: 1500 + 900, y: 1500, hpFrac: 0.8, hp: 5600, range: 700 };
  resetAll();
  const pSniper = plan(mkState({ _c1012: g, ownName: 'piper', ownRange: 0, ownHp: 4000 }), { enemies: [enemy] });
  resetAll();
  const pTank = plan(mkState({ _c1012: g, ownName: 'frank', ownRange: 0, ownHp: 4000 }), { enemies: [enemy] });
  ok(pSniper.ownCls === 'long' && pSniper.orngSrc === 'table brawler' && pSniper.orng === 2900, 'joueur: piper (table) longue portee 2900 (' + pSniper.orng + ' / ' + pSniper.orngSrc + ')');
  ok(pTank.ownCls === 'tank' && pTank.orng === 700, 'joueur: frank (table) tank 700 (' + pTank.orng + ' / ' + pTank.ownCls + ')');
  ok(pSniper.dbgT.want > 2000, 'joueur sniper: reste loin (' + Math.round(pSniper.dbgT.want) + ')');
  ok(pTank.dbgT.want < 900, 'joueur tank: colle (' + Math.round(pTank.dbgT.want) + ')');
  ok(pSniper.dbgT.want > pTank.dbgT.want + 1000, 'joueur: distances tenues differentes sniper (' + Math.round(pSniper.dbgT.want) + ') vs tank (' + Math.round(pTank.dbgT.want) + ')');
  // shotgun joue (shelly) : plus pres qu un tireur moyen (colt)
  resetAll();
  // v4 : portee ennemie declaree egale (1500) pour comparer les classes sans que l adversaire porte plus loin
  const pShot = plan(mkState({ _c1012: g, ownName: 'shelly', ownRange: 1500, ownHp: 4000 }), { enemies: [{ id: 'e2', name: 'colt', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000, range: 1500 }] });
  resetAll();
  const pMid = plan(mkState({ _c1012: g, ownName: 'colt', ownRange: 1500, ownHp: 4000 }), { enemies: [{ id: 'e2', name: 'colt', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000, range: 1500 }] });
  ok(pShot.ownCls === 'short' && pMid.ownCls === 'mid' && pShot.dbgT.want < pMid.dbgT.want,
    'joueur: shotgun colle plus qu un tireur moyen (' + Math.round(pShot.dbgT.want) + ' < ' + Math.round(pMid.dbgT.want) + ')');
  // propre vie basse : distance legerement plus grande
  resetAll();
  // v4 : ennemi shelly (1500) avec propre portee 2400 : la marge de vie basse n est plus ecretee par le bord de portee
  const pHpHigh = plan(mkState({ _c1012: g, ownName: 'colt', ownRange: 2400, ownHp: 4000, ownMaxHp: 4000 }), { enemies: [{ id: 'e3', name: 'shelly', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  resetAll();
  const pHpLow = plan(mkState({ _c1012: g, ownName: 'colt', ownRange: 2400, ownHp: 1200, ownMaxHp: 4000 }), { enemies: [{ id: 'e3', name: 'shelly', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(pHpLow.dbgT.want >= pHpHigh.dbgT.want + 100, 'joueur: vie basse -> un peu plus de distance (' + Math.round(pHpHigh.dbgT.want) + ' -> ' + Math.round(pHpLow.dbgT.want) + ')');
  // vitesse : plus rapide -> legerement plus pres
  resetAll();
  // v4 : ennemi de portee 1000 < propre portee 2400 : la distance de base (non ecretee) suit la vitesse
  const pSlow = plan(mkState({ _c1012: g, ownRange: 2400, ownHp: 4000 }), { enemies: [{ id: 'e4', name: 'colt', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000, range: 1000 }] }, OWN, 700, RAD);
  resetAll();
  const pFast = plan(mkState({ _c1012: g, ownRange: 2400, ownHp: 4000 }), { enemies: [{ id: 'e4', name: 'colt', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000, range: 1000 }] }, OWN, 900, RAD);
  ok(pFast.dbgT.want < pSlow.dbgT.want, 'joueur: vitesse prise en compte (' + Math.round(pSlow.dbgT.want) + ' lent vs ' + Math.round(pFast.dbgT.want) + ' rapide)');
}

// ---------- 2. ennemi tank proche : distance de securite respectee ----------
{
  const g = makeGrid(24, 24);
  resetAll();
  const st = mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 4000 });
  const p = plan(st, { enemies: [{ id: 't', name: 'frank', x: 1500 + 400, y: 1500, hpFrac: 1, hp: 7000 }] });
  ok(p.dbgT.enemyReach === 700 && p.dbgT.enemyType === 'tank', 'tank proche: portee 700 / type tank lus dans la table (' + p.dbgT.enemyReach + '/' + p.dbgT.enemyType + ')');
  ok(p.dbgT.want >= 0.85 * 1800 - 1 && p.dbgT.want >= 700 + 120, 'tank proche: distance de securite >= 85 % de notre portee et >= portee + 120 (' + Math.round(p.dbgT.want) + ')');
  // le deplacement retenu s'eloigne du tank (pas d'approche)
  ok(p.navGoal[0] < 1500, 'tank proche: recul / pas d approche (' + Math.round(p.navGoal[0]) + ',' + Math.round(p.navGoal[1]) + ')');
  // shotgun ennemi (shelly) : distance de securite hors de sa portee
  resetAll();
  const p2 = plan(mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 4000 }), { enemies: [{ id: 's', name: 'shelly', x: 1500 + 500, y: 1500, hpFrac: 0.9, hp: 3800 }] });
  ok(p2.dbgT.want >= 1500 + 150 - 1, 'shotgun proche: distance hors de sa portee 1500 + 150 (' + Math.round(p2.dbgT.want) + ')');
}

// ---------- 3. ennemi sniper : rester a couvert ou hors ligne ----------
{
  // mur en (6,5) : bloque la ligne entre le joueur et le sniper
  const g = makeGrid(24, 24, [[6, 5]]);
  resetAll();
  const st = mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 4000 });
  const sniper = { id: 'p', name: 'piper', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000 };
  const p = plan(st, { enemies: [sniper] });
  ok(p.dbgT.enemyType === 'long' && p.dbgT.enemyReach === 2900, 'sniper: table piper longue portee 2900 (' + p.dbgT.enemyReach + '/' + p.dbgT.enemyType + ')');
  ok(p.fire === false && p.state === 'FIGHT', 'sniper: mur entre nous -> pas de tir, combat (' + p.state + ')');
  ok(/peek|couvert/.test(p.cover), 'sniper: spot de couvert / peek utilise (' + p.cover + ')');
  const gp = p.goal;
  ok(BRAIN.losFree(g, gp[0], gp[1], sniper.x, sniper.y, 14) === true || !BRAIN.losFree(g, 1500, 1500, sniper.x, sniper.y, 14),
    'sniper: placement couvert / peek coherent');
  // plein air : contre un sniper qui porte plus loin, on reste a notre distance efficace (pas au contact)
  resetAll();
  const gO = makeGrid(24, 24);
  const p2 = plan(mkState({ _c1012: gO, ownName: 'colt', ownRange: 1800, ownHp: 4000 }), { enemies: [{ id: 'p', name: 'piper', x: 1500 + 1300, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p2.dbgT.want >= 0.55 * 1800 && p2.dbgT.want <= 0.92 * 1800, 'sniper: on ne colle pas, distance efficace tenue (' + Math.round(p2.dbgT.want) + ')');
}

// ---------- 4. deux ennemis de types differents : le plus dangereux impose la distance ----------
{
  const g = makeGrid(24, 24);
  // cible principale = colt bas en vie (tirable), tank frank sur le cote
  // v4 : cible faible de portee 1000 (portee lue) pour que le tank reste celui qui eloigne
  const col = { enemies: [
    { id: 'weak', name: 'colt', x: 1500 + 1000, y: 1500, hpFrac: 0.2, hp: 800, range: 1000 },
    { id: 'tank', name: 'frank', x: 1500, y: 1500 - 600, hpFrac: 1, hp: 7000 }
  ] };
  resetAll();
  const pBoth = plan(mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 4000 }), col);
  resetAll();
  const pOnly = plan(mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 4000 }), { enemies: [col.enemies[0]] });
  ok(pBoth.threats === 2, 'deux ennemis: les deux sont comptes (' + pBoth.threats + ')');
  ok(pBoth.dbgT.id === 'weak', 'deux ennemis: cible principale = colt bas en vie (' + pBoth.dbgT.id + ')');
  ok(pBoth.dbgT.want >= 0.85 * 1800 - 1, 'deux ennemis: le plus dangereux (tank) impose la distance >= 85 % (' + Math.round(pBoth.dbgT.want) + ')');
  ok(pBoth.dbgT.want > pOnly.dbgT.want + 100, 'deux ennemis: distance > cible faible seule (' + Math.round(pOnly.dbgT.want) + ' -> ' + Math.round(pBoth.dbgT.want) + ')');
  ok(pBoth.danger > pOnly.danger, 'deux ennemis: somme des dangers ponderee > un seul (' + pOnly.danger + ' -> ' + pBoth.danger + ', principal=' + pBoth.dangerTop + ')');
  // le plus dangereux = le plus proche a type egal (ponderation de proximite)
  resetAll();
  const pNear = plan(mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 4000 }), { enemies: [
    { id: 'far', name: 'colt', x: 1500 + 1400, y: 1500, hpFrac: 0.9, hp: 3600 },
    { id: 'near', name: 'colt', x: 1500 - 900, y: 1500, hpFrac: 0.9, hp: 3600 }
  ] });
  ok(pNear.dangerTop === 'near', 'deux ennemis: le plus proche pese plus (' + pNear.dangerTop + ')');
}

// ---------- 5. deux ennemis de part et d'autre : la retraite ne reste pas au milieu ----------
{
  const g = makeGrid(24, 24);
  resetAll();
  const st = mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 600, ownMaxHp: 4000, mapCenter: [1500, 1500] });
  const col = { enemies: [
    { id: 'A', name: 'frank', x: 900, y: 1500, hpFrac: 1, hp: 7000 },
    { id: 'B', name: 'piper', x: 2300, y: 1500, hpFrac: 0.8, hp: 3000 }
  ] };
  const p = plan(st, col);
  ok(p.state === 'RETREAT', 'part et d autre: etat RETREAT (' + p.state + ')');
  // barycentre pondere des menaces
  const wA = 1.6 * 1 / (1 + Math.pow(600 / 700, 2));
  const wB = 0.9 * 0.9 / (1 + Math.pow(800 / 700, 2));
  const bx = (wA * 900 + wB * 2300) / (wA + wB), by = 1500;
  const dOwn = Math.hypot(1500 - bx, 1500 - by);
  const dNav = Math.hypot(p.navGoal[0] - bx, p.navGoal[1] - by);
  ok(dNav > dOwn + 50, 'part et d autre: la retraite s eloigne du barycentre pondere (' + Math.round(dOwn) + ' -> ' + Math.round(dNav) + ')');
  const between = p.navGoal[0] > 900 && p.navGoal[0] < 2300 && Math.abs(p.navGoal[1] - 1500) < 150;
  ok(!between, 'part et d autre: la retraite ne reste pas entre les deux ennemis (' + Math.round(p.navGoal[0]) + ',' + Math.round(p.navGoal[1]) + ')');
}

// ---------- 6. trois ennemis : le cote le moins menace est choisi ----------
{
  const g = makeGrid(24, 24);
  resetAll();
  const st = mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 600, ownMaxHp: 4000, mapCenter: [1500, 1500] });
  const col = { enemies: [
    { id: 'W1', name: 'frank', x: 1100, y: 1500, hpFrac: 1, hp: 7000 },
    { id: 'W2', name: 'shelly', x: 1100, y: 1100, hpFrac: 1, hp: 3800 },
    { id: 'E1', name: 'colt', x: 2600, y: 1500, hpFrac: 0.15, hp: 500 }
  ] };
  const p = plan(st, col);
  ok(p.threats === 3, 'trois ennemis: les trois sont comptes (' + p.threats + ')');
  ok(p.state === 'RETREAT', 'trois ennemis: etat RETREAT (' + p.state + ')');
  ok(p.navGoal[0] > 1600, 'trois ennemis: cote est (le moins menace) choisi plutot que le groupe ouest (' + Math.round(p.navGoal[0]) + ',' + Math.round(p.navGoal[1]) + ')');
  // les poids : tank > shotgun > tireur affaibli
  ok(BRAIN.typeW.tank > BRAIN.typeW.short && BRAIN.typeW.short > BRAIN.typeW.mid && BRAIN.typeW.mid > BRAIN.typeW.long,
    'poids par type: tank > courte portee > moyenne > longue');
}

// ---------- 7. ennemi connu hors vue (derniere position, Gem Grab) ----------
{
  const g = makeGrid(24, 24);
  resetAll();
  const st = mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 4000, mode: 'gemgrab' });
  const colt = { id: 'c', name: 'colt', x: 1500 + 1000, y: 1500, hpFrac: 0.9, hp: 3600 };
  const frank = { id: 'f', name: 'frank', x: 1500 - 800, y: 1500, hpFrac: 1, hp: 7000 };
  plan(st, { enemies: [colt, frank] });
  NOW += 100;
  const p2 = plan(st, { enemies: [colt] }); // frank n'est plus visible : derniere position en memoire
  ok(p2.threats === 2, 'hors vue: ennemi connu (derniere position) toujours compte (' + p2.threats + ')');
  ok(p2.dbgT.enemyReach === 2400, 'hors vue: cible visible colt (table 2400) (' + p2.dbgT.enemyReach + ')');
  ok(p2.dbgT.want >= 0.85 * 1800 - 1, 'hors vue: le tank connu hors vue impose la distance de securite (' + Math.round(p2.dbgT.want) + ')');
  // comparaison : sans memoire du tank, la distance est plus courte
  resetAll();
  const pFresh = plan(mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 4000, mode: 'gemgrab' }), { enemies: [colt] });
  // v4 : le colt visible (2400 > 1800) impose deja le bord de portee (1656) dans les deux cas
  ok(pFresh.threats === 1 && pFresh.dbgT.want <= p2.dbgT.want + 1,
    'hors vue: le tank en memoire ne rapproche pas (' + Math.round(pFresh.dbgT.want) + ' <= ' + Math.round(p2.dbgT.want) + ')');
  // memoire expiree apres memMs
  NOW += 7000;
  const pExp = plan(st, { enemies: [colt] });
  ok(pExp.threats === 1, 'hors vue: memoire expiree apres memMs (' + pExp.threats + ')');
}

// ---------- 8. esquive : ne pas s'exposer a un troisieme ennemi ----------
{
  const g = makeGrid(24, 24);
  resetAll();
  const st = mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 4000 });
  // tir qui traverse le joueur (de droite vers la gauche) -> esquive perpendiculaire nord ou sud
  const col = {
    enemies: [
      { id: 'e', name: 'colt', x: 1500 + 1500, y: 1500, hpFrac: 0.9, hp: 3600 },
      { id: 't', name: 'frank', x: 1500, y: 1500 - 350, hpFrac: 1, hp: 7000 } // tank au nord
    ],
    items: [{ x: 1500 + 300, y: 1500, vx: -50, vy: 0, ttl: 10, pre: 0, baseRad: 40 }]
  };
  const p = plan(st, col);
  ok(p.decision.hits === 0, 'esquive: 0 coup predit (' + p.decision.hits + ')');
  ok(p.decision.kind === 'dodge' || p.decision.kind === 'goal' || p.decision.kind === 'move', 'esquive: commande de deplacement retenue (' + p.decision.kind + ')');
  ok(p.decision.y > 1550, 'esquive: cote sud choisi, loin du tank au nord (pas d exposition) (' + p.decision.x + ',' + p.decision.y + ')');
  // meme situation sans le tank au nord : le nord peut etre choisi (pas de blocage artificiel)
  resetAll();
  const pNo = plan(mkState({ _c1012: g, ownName: 'colt', ownRange: 1800, ownHp: 4000 }), { enemies: [col.enemies[0]], items: col.items });
  // v4 : le colt (table 2400 > 1800) porte plus loin -> on s eloigne de lui (x diminue) plutot que de strafer a distance fixe
  ok(pNo.decision.hits === 0 && pNo.decision.x < 1550, 'esquive: sans troisieme ennemi, recul propre ou esquive laterale (' + pNo.decision.x + ',' + pNo.decision.y + ')');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

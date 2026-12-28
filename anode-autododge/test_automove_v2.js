// Tests Auto Move v30 (modele de cout, Decision Layer) - work_automove_v2
// Usage : node test_automove_v2.js engine_v39_am2.js
// Couvre : structure/API, priorite des 8 etats, gaz, retraite, achever, espacement par brawler,
// danger accepte si echange favorable, loot ignore si detour trop cher, anti-oscillation,
// esquive prioritaire sur deplacement, determinisme, non-regression (marqueurs + aimbot/dodge).
const fs = require('fs');
const file = process.argv[2] || 'engine_v39_am2.js';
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

// ---------- 0. structure / API / non-regression ----------
{
  ok(!!BRAIN && typeof BRAIN.plan === 'function', 'structure: __VB_BRAIN.plan present');
  ok(JSON.stringify(BRAIN.stateOrder) === JSON.stringify(['GAS', 'RETREAT', 'KILL', 'FIGHT', 'LOOT', 'HUNT', 'SEARCH', 'ROAM']),
    'structure: ordre strict des 8 etats (' + JSON.stringify(BRAIN.stateOrder) + ')');
  ok(typeof globalThis.__VB_AIM !== 'undefined', 'non-regression: aimbot __VB_AIM toujours expose');
  ok(src.indexOf('__VB_ENGINE') >= 0 && src.indexOf('__VB_DODGE') >= 0, 'non-regression: dodge __VB_ENGINE / __VB_DODGE presents');
  ok(/closeTrade/.test(src) && /findCoverSpot/.test(src) && /findPeekSpot/.test(src) && /hasClearShot/.test(src) && /tileHasBush/.test(src) && /lessons/.test(src),
    'non-regression: marqueurs couvert/peek/buisson/lecons conserves');
  ok(/vb_automove_lessons\.json/.test(src), 'non-regression: fichier de lecons conserve');
  resetAll();
  const g = makeGrid(24, 24);
  const p = plan(mkState({ _c1012: g }), { enemies: [] });
  ok(!!p.decision, 'structure: decision renvoyee');
  ok(p.decision.state === 'ROAM' && p.decision.kind === 'goal' && p.decision.options >= 2,
    'structure: etat ROAM, candidat but, options chiffrees (' + p.decision.state + '/' + p.decision.kind + '/' + p.decision.options + ')');
  ok(typeof p.decision.cost === 'number' && isFinite(p.decision.cost) && p.decision.hits === 0 && p.decision.marginOk === true,
    'structure: decision chiffree sans coup');
  ok(p.stateOrder === BRAIN.stateOrder && p.weight === 0.15 && Array.isArray(p.cands) && p.cands.length >= 1,
    'structure: contrat de sortie compatible dodge (ang, cands, weight)');
}

// ---------- 1. priorite des etats : GAS > RETREAT > KILL > FIGHT ----------
{
  const g = makeGrid(24, 24);
  // GAS (hors zone sure) avec vie basse + ennemi bas en vie : GAS gagne
  resetAll();
  const st = mkState({ _c1012: g, ownHp: 1000, gas: { x: 1500, y: 1500, r: 800 } });
  const p = plan(st, { enemies: [{ id: 'e', name: 'colt', x: 2200, y: 1500, hpFrac: 0.1, hp: 500, range: 1000 }] }, [2500, 1500]);
  ok(p.decision.state === 'GAS', 'priorite: gaz hors zone sure -> GAS (' + p.decision.state + ')');
  ok(p.goal && Math.hypot(p.navGoal[0] - 1500, p.navGoal[1] - 1500) <= 800, 'gaz: but/navGoal revient dans la zone sure');
  // GAS (danger fixe du decor sous les pieds) : prioritaire sur tout
  resetAll();
  const g2 = makeGrid(24, 24);
  const st2 = mkState({ _c1012: g2, ownHp: 4000 });
  const p2 = plan(st2, { enemies: [{ id: 'e', name: 'colt', x: 1700, y: 1500, hpFrac: 0.4, hp: 1600, range: 1000 }], hazardsRaw: [{ x: 1520, y: 1500, r: 120, moving: false }] });
  ok(p2.decision.state === 'GAS', 'gaz: danger fixe sous le joueur -> GAS (' + p2.decision.state + ')');
  // RETREAT : vie basse + ennemi proche, meme si l'ennemi est achevable
  resetAll();
  const st3 = mkState({ _c1012: makeGrid(24, 24), ownHp: 1000 });
  const p3 = plan(st3, { enemies: [{ id: 'k', name: 'colt', x: 2050, y: 1500, hpFrac: 0.1, hp: 500, range: 1000 }] });
  ok(p3.decision.state === 'RETREAT', 'priorite: vie basse + cible achevable -> RETREAT avant KILL (' + p3.decision.state + ')');
  // KILL : ennemi a vie basse, joueur en vie
  resetAll();
  const st4 = mkState({ _c1012: makeGrid(24, 24), ownHp: 4000 });
  const p4 = plan(st4, { enemies: [{ id: 'k', name: 'colt', x: 2100, y: 1500, hpFrac: 0.2, hp: 800, range: 1000 }] });
  ok(p4.decision.state === 'KILL' && p4.targetType === 'kill', 'priorite: cible vie basse -> KILL (' + p4.decision.state + '/' + p4.targetType + ')');
  ok(p4.decision.hits === 0 && isFinite(p4.decision.cost), 'KILL: candidat chiffre sans coup');
}

// ---------- 2. retrait quand le combat est perdu ----------
{
  const g = makeGrid(24, 24);
  resetAll();
  const st = mkState({ _c1012: g, ownRange: 1200, ownHp: 1200, ownMaxHp: 4000, mapCenter: [1500, 1500] });
  const col = { enemies: [{ id: 't', name: 'frank', x: 2100, y: 1500, hpFrac: 1, hp: 7000, tank: true, range: 700 }] };
  const p = plan(st, col);
  ok(p.decision.state === 'RETREAT' && p.state === 'RETREAT', 'retraite: combat perdu -> RETREAT (' + p.state + ')');
  ok(p.decision.kind === 'goal' || p.decision.kind === 'move' || p.decision.kind === 'dodge', 'retraite: commande de deplacement chiffree (' + p.decision.kind + ')');
  // le bouton de retraite : le but s'eloigne de l'ennemi
  const dT0 = Math.hypot(OWN[0] - 2100, OWN[1] - 1500);
  const n0 = plan(st, col).navGoal;
  ok(Math.hypot(n0[0] - 2100, n0[1] - 1500) > dT0 || p.decision.kind === 'stay',
    'retraite: direction prise eloignee de l ennemi ou tenue de position');
  // hysteresis : vie remontee mais ennemi toujours colle -> recul maintenu
  NOW += 50; st.ownHp = 3200;
  const p2 = plan(st, col);
  ok(p2.decision.state === 'RETREAT', 'retraite: hysteresis maintient le recul (' + p2.decision.state + ')');
}

// ---------- 3. maintien de distance par brawler (terme d'espacement) ----------
{
  const g = makeGrid(24, 24);
  const eColt = (d) => ({ enemies: [{ id: 'e', name: 'colt', x: 1500 + d, y: 1500, hpFrac: 0.8, hp: 3000, range: 1000 }] });
  // longue portee vs portee moyenne : distance voulue differente (ennemi sans portee declaree)
  const eNoR = (d) => ({ enemies: [{ id: 'e', name: 'colt', x: 1500 + d, y: 1500, hpFrac: 0.8, hp: 3000, range: 0 }] });
  resetAll();
  let p = plan(mkState({ _c1012: g, ownRange: 2400, ownHp: 4000 }), eNoR(1300));
  const wantLong = p.dbgT.want;
  resetAll();
  p = plan(mkState({ _c1012: g, ownRange: 1200, ownHp: 4000 }), eNoR(900));
  const wantShort = p.dbgT.want;
  ok(Math.abs(wantLong - 0.80 * 2400) < 1 && wantLong <= 0.92 * 2400, 'espacement: longue portee garde ses distances (' + Math.round(wantLong) + ')');
  // v4 : face a un colt (2400) qui porte plus loin que nos 1200, on tient le bord de notre portee (92 %) au lieu de coller a 66 %
  ok(Math.abs(wantShort - 0.92 * 1200) < 1 && wantShort <= 0.92 * 1200, 'espacement: vs tireur plus long, bord de notre portee (' + Math.round(wantShort) + ')');
  ok(wantLong > wantShort, 'espacement: terme different par classe de brawler');
  // dans la bande : option Rester ici (cout negatif) gagne
  resetAll();
  const st = mkState({ _c1012: g, ownRange: 1800, ownHp: 4000 });
  // v4 : plus de poussee a portee ennemie + 50 : on garde notre distance de base (0.80 x 1800 = 1440), hors de sa portee 1000
  p = plan(st, eColt(1440));
  ok(p.dbgT && Math.abs(p.dbgT.want - 1440) < 1, 'espacement: distance voulue = notre base hors portee ennemie (' + (p.dbgT ? Math.round(p.dbgT.want) : -1) + ')');
  ok(p.decision.kind === 'stay' && p.decision.cost <= 0, 'espacement: bien place -> Rester ici, cout negatif (' + p.decision.kind + ' ' + p.decision.cost + ')');
  // hors bande (trop loin) : Rester ici perd contre approcher
  resetAll();
  p = plan(st, eColt(1800));
  ok(p.decision.kind !== 'stay', 'espacement: hors bande -> quitter la position (' + p.decision.kind + ')');
}

// ---------- 4. danger accepte quand l'echange est favorable ----------
{
  const g = makeGrid(24, 24);
  const mk = (eHp) => ({ enemies: [{ id: 'e', name: 'colt', x: 1500 + 850, y: 1500, hpFrac: eHp, hp: Math.round(3000 * eHp), range: 1200 }] });
  // position tenue dans la portee ennemie (distance 1188 dans portee 2400) : le danger pese moins si l'echange est favorable
  const mkIn = (eHp) => ({ enemies: [{ id: 'e', name: 'colt', x: 1500 + 1188, y: 1500, hpFrac: eHp, hp: Math.round(3000 * eHp), range: 2400 }] });
  resetAll();
  const stA = mkState({ _c1012: g, ownRange: 1800, ownHp: 4000, ownMaxHp: 4000 });
  let pA = plan(stA, mkIn(0.2));
  resetAll();
  const stB = mkState({ _c1012: g, ownRange: 1800, ownHp: 4000, ownMaxHp: 4000 });
  let pB = plan(stB, mkIn(0.9));
  ok(pA.decision.cost < pB.decision.cost - 0.3,
    'echange favorable: danger pondere (' + pA.decision.cost + ' < ' + pB.decision.cost + ', ' + pA.decision.kind + '/' + pB.decision.kind + ')');
}

// ---------- 5. loot : ignore si le detour coute trop cher ----------
{
  const g = makeGrid(30, 30);
  // butin proche (2 tuiles) : on y va
  resetAll();
  const st1 = mkState({ _c1012: g, loot: [{ x: 2100, y: 1500 }] });
  const p1 = plan(st1, { enemies: [] });
  ok(p1.decision.state === 'LOOT' && p1.decision.kind === 'loot', 'loot: proche et abordable -> LOOT (' + p1.decision.state + '/' + p1.decision.kind + ')');
  // butin loin (7,3 tuiles, dans lootRange 2400) : cout du trajet > valeur -> ignore
  resetAll();
  const st2 = mkState({ _c1012: g, loot: [{ x: 1500 + 2200, y: 1500 }] });
  const p2 = plan(st2, { enemies: [] });
  ok(p2.decision.state !== 'LOOT' && p2.decision.kind !== 'loot', 'loot: detour trop cher -> ignore (' + p2.decision.state + '/' + p2.decision.kind + ')');
  // butin derriere un long mur : detour > valeur -> ignore
  const blocked = [];
  for (let y = 0; y < 30; y++) blocked.push([6, y]);
  const g3 = makeGrid(30, 30, blocked);
  resetAll();
  const st3 = mkState({ _c1012: g3, loot: [{ x: 1500 + 750, y: 1500 }] }); // tuile 7, mur vertical complet en tuile 6 entre les deux
  const p3 = plan(st3, { enemies: [] }, [1700, 1500]);
  ok(p3.decision.state !== 'LOOT', 'loot: mur obligeant un grand detour -> ignore (' + p3.decision.state + '/' + p3.decision.kind + ')');
}

// ---------- 6. pas d'oscillation entre deux plans ----------
{
  const g = makeGrid(24, 24);
  resetAll();
  const st = mkState({ _c1012: g, ownRange: 1800, ownHp: 4000 });
  const col = { enemies: [{ id: 'e', name: 'colt', x: 1500 + 1450, y: 1500, hpFrac: 0.8, hp: 3000, range: 1000 }] };
  const kinds = [], changes = [], angs = [];
  for (let t = 0; t < 8; t++) {
    const p = plan(st, col);
    kinds.push(p.decision.kind + ':' + p.decision.state);
    changes.push(p.decision.planChanged);
    angs.push(p.ang);
    NOW += 50;
  }
  const uniq = kinds.filter((v, i, a) => a.indexOf(v) === i);
  ok(uniq.length === 1, 'anti-oscillation: meme plan sur 8 ticks (' + uniq.join(' | ') + ')');
  ok(changes.slice(1).every((c) => c === false), 'anti-oscillation: aucun changement de plan signale apres le 1er tick (' + changes.join(',') + ')');
  let maxD = 0;
  for (let i = 1; i < angs.length; i++) { let d = Math.abs(((angs[i] - angs[i - 1] + 540) % 360) - 180); if (d > maxD) maxD = d; }
  ok(maxD <= 22.5, 'anti-oscillation: direction stable (ecart max ' + maxD.toFixed(1) + ' deg)');
  // penalite de changement : un candidat qui change de code de plan paie planChange > 0
  ok(BRAIN.opts.planChange > 0 && BRAIN.opts.stayBonus > 0, 'anti-oscillation: poids planChange et stayBonus presents');
}

// ---------- 7. esquive prioritaire sur le deplacement ----------
{
  const g = makeGrid(24, 24);
  resetAll();
  const st = mkState({ _c1012: g, ownRange: 1800, ownHp: 4000 });
  // ennemi a droite : le deplacement naturel va vers +x ; projectile arrive de droite vers la gauche
  const col = {
    enemies: [{ id: 'e', name: 'colt', x: 1500 + 1500, y: 1500, hpFrac: 0.8, hp: 3000, range: 1000 }],
    items: [{ x: 1500 + 300, y: 1500, vx: -50, vy: 0, ttl: 10, pre: 0, baseRad: 40 }]
  };
  const p = plan(st, col);
  ok(p.decision.hits === 0, 'esquive: candidat retenu predit 0 coup (' + p.decision.hits + ')');
  const perp = Math.abs(p.decision.x - OWN[0]) < 60 && Math.abs(Math.abs(p.decision.y - OWN[1]) - 300) < 60;
  ok(perp, 'esquive: Esquiver (ecart perpendiculaire) bat avancer dans le tir (' + p.decision.x + ',' + p.decision.y + ' ' + p.decision.kind + ')');
  ok(p.decision.kind === 'dodge' || p.decision.marginOk === true, 'esquive: candidat d esquive dans le classement unique (' + p.decision.kind + ', margeOk=' + p.decision.marginOk + ')');
  // meme situation sans projectile : on avance vers l'ennemi (ou on tient la bande)
  resetAll();
  const p2 = plan(st, { enemies: col.enemies });
  ok(p2.decision.state !== 'GAS' && p2.decision.kind !== 'dodge' && p2.decision.hits === 0,
    'esquive: sans tir, deplacement normal (' + p2.decision.kind + ')');
  // zone au sol devant le joueur : le but qui la traverse prend un coup, un candidat hors zone est chiffre et retenu
  resetAll();
  const colZ = {
    enemies: [{ id: 'e', name: 'colt', x: 1500 + 1500, y: 1500, hpFrac: 0.8, hp: 3000, range: 1000 }],
    zones: [{ x: 1800, y: 1500, r: 160, t0: 1, t1: 10 }]
  };
  const pz = plan(mkState({ _c1012: g, ownRange: 1800, ownHp: 4000 }), colZ);
  ok(pz.decision.hits === 0 && !(Math.abs(pz.decision.x - 1950) < 5 && Math.abs(pz.decision.y - 1500) < 5),
    'esquive: zone au sol -> candidat hors zone retenu (' + pz.decision.x + ',' + pz.decision.y + ' ' + pz.decision.kind + ', coups ' + pz.decision.hits + ')');
  ok(pz.decision.options > p2.decision.options, 'esquive: candidat de fuite de zone ajoute au classement (' + pz.decision.options + ' > ' + p2.decision.options + ')');
}

// ---------- 8. determinisme : meme etat + meme NOW -> meme decision ----------
{
  const g = makeGrid(24, 24);
  const runOnce = () => {
    BRAIN.reset(); BRAIN.statsReset(); BRAIN.lessons.reset(); globalThis.__FILES[LESSON_FILE] = '';
    NOW = 1700000123000;
    const st = mkState({ _c1012: g, ownRange: 1800, ownHp: 2600, ownMaxHp: 4000, loot: [{ x: 1800, y: 1800 }] });
    const col = {
      enemies: [{ id: 'e1', name: 'colt', x: 2500, y: 1400, hpFrac: 0.3, hp: 900, range: 1000 }],
      items: [{ x: 1900, y: 1500, vx: -500, vy: 0, ttl: 12, pre: 0, baseRad: 40 }]
    };
    const p = plan(st, col);
    return JSON.stringify({ d: p.decision, ang: p.ang, goal: p.goal, navGoal: p.navGoal, state: p.state, why: p.why });
  };
  const a = runOnce(), b = runOnce();
  ok(a === b, 'determinisme: deux executions identiques donnent la meme decision');
  // un champ different (autre NOW) ne casse pas le determinisme de structure
  BRAIN.reset(); BRAIN.lessons.reset();
  NOW = 1700000123510;
  const p = plan(mkState({ _c1012: g, ownRange: 1800, ownHp: 2600, ownMaxHp: 4000 }), { enemies: [] });
  ok(p.decision && typeof p.decision.cost === 'number', 'determinisme: decision valide apres reset');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

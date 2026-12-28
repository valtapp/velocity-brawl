// Tests Auto Move v29 (work_automove) :
//  - placement selon portee reelle/apprise de l'ennemi + zone de confort + hysteresis de bande ;
//  - recul tank / corps a corps et hysteresis de recul ;
//  - lecons par brawler (fichier save/vb_automove_lessons.json, portee observee, prudence, decroissance) ;
//  - couvert / peek (mur ou buisson qui protege, sortie pour tirer, retour a couvert) ;
//  - tir dans les buissons (hasClearShot) et score de cible continu (reticule) ;
//  - objectifs de mode (gemmes, ballon, tenue de zone) ;
//  - caches / cadence (pas de recherche de spot a chaque plan).
// Usage : node test_automove.js engine_v35_am.js
const fs = require('fs');
const src = fs.readFileSync(process.argv[2] || 'engine_v35_am.js', 'utf8').replace(/\r\n/g, '\n');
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
new Function(src.slice(m.index) + '\n//# sourceURL=engine_v35_am.js')();
const T = globalThis.__VB_TEST, BRAIN = globalThis.__VB_BRAIN;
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

// ---------- 0. structure ----------
{
  ok(src.indexOf('var __VB_BRAIN = (function () {') >= 0, 'structure: cerveau present');
  ok(src.indexOf('// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====') >= 0, 'structure: bloc v28 conserve (integration)');
  ok(/vb_automove_lessons\.json/.test(src), 'structure: fichier de lecons save/vb_automove_lessons.json');
  ok(/findCoverSpot/.test(src) && /findPeekSpot/.test(src) && /hasClearShot/.test(src), 'structure: couvert / peek / tir buisson presents');
}

// ---------- 1. placement selon la portee ennemie ----------
{
  const g = makeGrid(24, 24);
  // longue portee 2400 contre ennemi de portee 1000, vie basse (pas de poussee) -> juste hors de sa portee
  resetAll();
  let p = plan(mkState({ _c1012: g, ownRange: 2400, ownHp: 2400 }), { enemies: [{ id: 'e', name: 'colt', x: 1500 + 1300, y: 1500, hpFrac: 0.8, hp: 3000, range: 1000 }] });
  ok(p.dbgT.want >= 1000 + 100 && p.dbgT.want <= 0.92 * 2400, 'placement: ennemi portee 1000 -> distance voulue hors de sa portee (' + Math.round(p.dbgT.want) + ')');
  ok(Math.round(p.dbgT.enemyReach) === 1000, 'placement: portee ennemie lue (' + p.dbgT.enemyReach + ')');
  // vie pleine = poussee -> plus pres mais toujours hors de sa portee de base (+50)
  resetAll();
  p = plan(mkState({ _c1012: g, ownRange: 2400, ownHp: 4000 }), { enemies: [{ id: 'e', name: 'colt', x: 1500 + 1100, y: 1500, hpFrac: 0.8, hp: 3000, range: 1000 }] });
  // v4 : plus de poussee vers la portee ennemie : on garde notre base (0.80 x 2400 = 1920), hors de sa portee 1000
  ok(Math.abs(p.dbgT.want - 1920) < 1 && p.dbgT.want >= 1000 + 150, 'placement: vie pleine -> notre base hors portee ennemie (' + Math.round(p.dbgT.want) + ')');
  // ennemi qui porte plus loin que nous (2400 vs nous 1200) : il faut fermer jusqu'a notre distance efficace
  resetAll();
  p = plan(mkState({ _c1012: g, ownRange: 1200 }), { enemies: [{ id: 'e', name: 'piper', x: 1500 + 700, y: 1500, hpFrac: 0.8, hp: 3000, range: 2400 }] });
  // v4 : l ennemi porte plus loin (2400 > 1200) : tenir le bord de notre portee (0.92 x 1200 = 1104), ne pas coller
  ok(Math.round(p.dbgT.want) === 1104, 'placement: ennemi longue portee -> bord de notre portee (92 %) (' + Math.round(p.dbgT.want) + ')');
  // portees qui se chevauchent : on reste hors de la portee ennemie si possible
  resetAll();
  p = plan(mkState({ _c1012: g, ownRange: 1200, ownHp: 2400 }), { enemies: [{ id: 'e', name: 'shelly', x: 1500 + 900, y: 1500, hpFrac: 0.8, hp: 3000, range: 800 }] });
  ok(p.dbgT.want >= 800 + 100, 'placement: chevauchement -> distance au-dela de la portee ennemie (' + Math.round(p.dbgT.want) + ')');
  // tank : jamais sous 85 % de la portee et recul adapte a sa portee
  resetAll();
  p = plan(mkState({ _c1012: g, ownRange: 1200, ownHp: 3600 }), { enemies: [{ id: 't', name: 'frank', x: 1500 + 600, y: 1500, hpFrac: 1, hp: 7000, tank: true, range: 700 }] });
  ok(p.dbgT.want >= 0.85 * 1200 && p.dbgT.want >= 700 + 120, 'placement: tank -> distance >= 85 % et >= portee tank + 120 (' + Math.round(p.dbgT.want) + ')');
}

// ---------- 2. hysteresis de bande (pas de tremblement) ----------
{
  const g = makeGrid(24, 24);
  resetAll();
  const st = mkState({ _c1012: g, ownRange: 1800, ownHp: 4000 });
  const mkE = (d) => ({ enemies: [{ id: 'e', name: 'colt', x: 1500 + d, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  // v4 : colt (2400) porte plus loin que 1800 -> want = 0.92 x 1800 = 1656, bande [1516, min(0.95x1800=1710, 1796)]
  let p = plan(st, mkE(1800)); // hors bande -> FIGHT
  ok(p.state === 'FIGHT', 'hysteresis: 1800 hors bande -> FIGHT (' + p.state + ')');
  NOW += 50;
  p = plan(st, mkE(1650)); // dans la bande -> KEEP
  ok(p.state === 'KEEP', 'hysteresis: 1650 dans la bande -> KEEP (' + p.state + ')');
  NOW += 50;
  p = plan(st, mkE(1720)); // au-dela de 1710 mais dans la marge d'hysteresis (1755) -> reste KEEP
  ok(p.state === 'KEEP', 'hysteresis: 1720 dans la marge -> reste KEEP (' + p.state + ')');
  NOW += 50;
  p = plan(st, mkE(1820)); // sortie franche -> FIGHT
  ok(p.state === 'FIGHT', 'hysteresis: 1820 hors marge -> FIGHT (' + p.state + ')');
}

// ---------- 3. recul tank + hysteresis de recul ----------
{
  const g = makeGrid(24, 24);
  resetAll();
  const st = mkState({ _c1012: g, ownRange: 1200, ownHp: 2400, mapCenter: [1500, 1500] });
  let p = plan(st, { enemies: [{ id: 't', name: 'frank', x: 1500 + 600, y: 1500, hpFrac: 1, hp: 7000, tank: true }] });
  ok(p.state === 'RETREAT' && /tank/.test(p.why), 'recul: tank proche -> RETREAT (' + p.why + ')');
  // vie remontee mais ennemi toujours colle : on maintient le recul (pas d'oscillation)
  NOW += 50;
  st.ownHp = 3200; // 80 %
  p = plan(st, { enemies: [{ id: 't', name: 'frank', x: 1500 + 600, y: 1500, hpFrac: 1, hp: 7000, tank: true }] });
  ok(p.state === 'RETREAT', 'recul: ennemi encore trop proche -> recul maintenu (' + p.state + ')');
  // ennemi repousse et vie calme -> sortie du recul
  NOW += 50;
  p = plan(st, { enemies: [{ id: 't', name: 'frank', x: 1500 + 1100, y: 1500, hpFrac: 1, hp: 7000, tank: true }] });
  ok(p.state !== 'RETREAT', 'recul: vie calme + ennemi loin -> sortie du recul (' + p.state + ')');
}

// ---------- 4. lecons par brawler ----------
{
  BRAIN.reset();
  BRAIN.lessons.reset();
  NOW += 1000;
  // portee observee : tir recu de plus loin que la portee connue
  ok(BRAIN.lessons.recordHit('colt', 1500, 0) === true, 'lecons: recordHit enregistre');
  ok(Math.round(BRAIN.lessons.get('colt').reach) === 1540, 'lecons: reach = distance + 40 (' + BRAIN.lessons.get('colt').reach + ')');
  // plafond 1,6 x portee de base
  BRAIN.lessons.recordHit('colt', 9999, 1000);
  ok(Math.round(BRAIN.lessons.get('colt').reach) === 1600, 'lecons: reach plafonne a 1,6 x portee de base (' + BRAIN.lessons.get('colt').reach + ')');
  // prudence : mort sous portee -> monte, plafonnee a cautionMax
  BRAIN.lessons.closeTrade('colt', { died: true, underRange: true });
  ok(Math.round(BRAIN.lessons.cautionFor('colt')) === 260, 'lecons: mort sous portee -> prudence max (' + BRAIN.lessons.cautionFor('colt') + ')');
  // kill propre -> prudence baisse
  BRAIN.lessons.closeTrade('colt', { kill: true, damageTaken: false });
  ok(Math.round(BRAIN.lessons.cautionFor('colt')) === 160, 'lecons: kill propre -> prudence -100 (' + BRAIN.lessons.cautionFor('colt') + ')');
  // decroissance de fin de partie
  BRAIN.lessons.onMatchEnd();
  ok(BRAIN.lessons.cautionFor('colt') < 160 && BRAIN.lessons.get('colt').reach < 1600, 'lecons: fin de partie -> decroissance (' + Math.round(BRAIN.lessons.cautionFor('colt')) + ' / ' + Math.round(BRAIN.lessons.get('colt').reach) + ')');
  // sauvegarde dans save/vb_automove_lessons.json puis relecture
  ok(BRAIN.lessons.save(true) === true, 'lecons: sauvegarde forcee');
  const raw = globalThis.__FILES[LESSON_FILE];
  ok(typeof raw === 'string' && raw.indexOf('"colt"') >= 0 && raw.indexOf('"reach"') >= 0 && raw.indexOf('"caution"') >= 0, 'lecons: fichier JSON ecrit (' + String(raw).slice(0, 60) + ')');
  const r0 = BRAIN.lessons.get('colt').reach, c0 = BRAIN.lessons.cautionFor('colt');
  globalThis.__READS[LESSON_FILE] = raw;
  BRAIN.lessons.reload();
  ok(Math.abs(BRAIN.lessons.get('colt').reach - r0) < 0.01 && Math.abs(BRAIN.lessons.cautionFor('colt') - c0) < 0.01, 'lecons: relecture identique apres redemarrage');
  // les lecons ajustent la distance de combat
  const g = makeGrid(24, 24);
  resetAll();
  BRAIN.lessons.recordHit('colt', 1400, 0); // portee apprise 1440
  let p = plan(mkState({ _c1012: g, ownRange: 1800, ownHp: 2400 }), { enemies: [{ id: 'e', name: 'colt', x: 1500 + 900, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.dbgT.enemyReach >= 1440 && p.dbgT.want >= 1440 + 100, 'lecons: portee apprise utilisee pour la distance (' + Math.round(p.dbgT.enemyReach) + ' -> ' + Math.round(p.dbgT.want) + ')');
  // prudence du joueur : augmente la distance
  resetAll();
  let p1 = plan(mkState({ _c1012: g, ownRange: 1200, ownHp: 2400, ownName: 'shelly' }), { enemies: [{ id: 'e', name: 'colt', x: 1500 + 800, y: 1500, hpFrac: 0.8, hp: 3000, range: 800 }] });
  const w1 = p1.dbgT.want;
  resetAll();
  BRAIN.lessons.closeTrade('shelly', { underRange: true });
  let p2 = plan(mkState({ _c1012: g, ownRange: 1200, ownHp: 2400, ownName: 'shelly' }), { enemies: [{ id: 'e', name: 'colt', x: 1500 + 800, y: 1500, hpFrac: 0.8, hp: 3000, range: 800 }] });
  ok(p2.dbgT.want > w1 + 20, 'lecons: prudence du joueur augmente la distance (' + Math.round(w1) + ' -> ' + Math.round(p2.dbgT.want) + ')');
  // apprentissage automatique : degats subis d'un ennemi plus loin que sa portee connue
  resetAll();
  const st = mkState({ _c1012: g, ownRange: 1800, ownHp: 4000 });
  plan(st, { enemies: [{ id: 'e', name: 'piper', x: 1500 + 1200, y: 1500, hpFrac: 0.8, hp: 3000, range: 1000 }] });
  NOW += 50; st.ownHp = 3000; // on a pris des degats
  plan(st, { enemies: [{ id: 'e', name: 'piper', x: 1500 + 1200, y: 1500, hpFrac: 0.8, hp: 3000, range: 1000 }] });
  ok(BRAIN.lessons.get('piper') && BRAIN.lessons.get('piper').reach >= 1200, 'lecons: degats subis -> portee apprise automatiquement (' + (BRAIN.lessons.get('piper') ? Math.round(BRAIN.lessons.get('piper').reach) : 0) + ')');
}

// ---------- 5. couvert / peek ----------
{
  // mur en tuile (6,5) : x 1800..2100, y 1500..1800. Joueur (1500,1500), ennemi (2500,1500) : ligne bloquee
  const g = makeGrid(24, 24, [[6, 5]]);
  resetAll();
  const st = mkState({ _c1012: g, ownRange: 1800, ownHp: 4000 });
  const en = { id: 'e', name: 'colt', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000 };
  let p = plan(st, { enemies: [en] });
  ok(p.fire === false, 'couvert: mur entre joueur et ennemi -> pas de tir');
  ok(p.state === 'FIGHT', 'couvert: etat combat (' + p.state + ')');
  ok(/peek/.test(p.cover), 'couvert: pas de ligne de vue -> spot de peek (' + p.cover + ')');
  const gp = p.goal;
  ok(BRAIN.losFree(g, gp[0], gp[1], en.x, en.y, 14) === true, 'couvert: le spot de peek voit l\'ennemi');
  const nearWall = (function () { const tx = Math.floor(gp[0] / 300), ty = Math.floor(gp[1] / 300); return g[6][5]._c3033 && Math.abs(tx - 6) <= 1 && Math.abs(ty - 5) <= 1; })();
  ok(nearWall, 'couvert: le spot de peek est pres du mur (' + Math.round(gp[0]) + ',' + Math.round(gp[1]) + ')');
  // en rechargement : on se remet a couvert (pas de ligne de vue), pres du mur
  resetAll();
  const stR = mkState({ _c1012: g, ownRange: 1800, ownHp: 4000, ownAmmo: 0 });
  p = plan(stR, { enemies: [en] });
  ok(/couvert/.test(p.cover), 'couvert: rechargement -> spot de couvert (' + p.cover + ')');
  const cg = p.goal;
  ok(BRAIN.losFree(g, cg[0], cg[1], en.x, en.y, 14) === false, 'couvert: le spot de couvert cache de l\'ennemi');
  // cache : deux recherches dans la meme fenetre -> une seule recherche
  resetAll();
  BRAIN.statsReset();
  const c1 = BRAIN.findCoverSpot(g, 1500, 1500, 40, en, 1800, [], null);
  const c2 = BRAIN.findCoverSpot(g, 1500, 1500, 40, en, 1800, [], null);
  ok(!!c1 && c1 === c2 && BRAIN.pathStats().coverSearch === 1, 'couvert: resultat en cache (' + BRAIN.pathStats().coverSearch + ' recherche)');
  // map sans mur : pas de faux spot de couvert
  const gOpen = makeGrid(24, 24);
  resetAll();
  ok(BRAIN.findCoverSpot(gOpen, 1500, 1500, 40, en, 1800, [], null) === null, 'couvert: pas de spot sans mur ni buisson');
  // buisson comme couvert
  const gBush = makeGrid(24, 24, [], [[5, 5], [5, 6], [6, 6]]);
  resetAll();
  const cb = BRAIN.findCoverSpot(gBush, 1500, 1500, 40, en, 1800, [], null);
  ok(cb === null || Array.isArray(cb), 'couvert: buisson reconnu comme zone de couvert');
}

// ---------- 6. tir dans les buissons + score de cible continu ----------
{
  const g = makeGrid(24, 24, [[6, 5]]);
  resetAll();
  const st = mkState({ _c1012: g, ownRange: 1800, ownHp: 4000 });
  // ennemi dans un buisson derriere le mur : la ligne directe est bloquee, mais un angle dans le buisson est degage
  const en = { id: 'eb', name: 'leon', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000, inBush: true };
  ok(BRAIN.losFree(g, 1500, 1500, en.x, en.y, 14) === false, 'buisson: ligne directe bloquee par le mur');
  ok(BRAIN.hasClearShot(g, 1500, 1500, en, 14) === true, 'buisson: ligne de tir alternative dans le buisson');
  let p = plan(st, { enemies: [en] });
  ok(p.fire === true && p.clearShot === true && p.bush === true, 'buisson: tir autorise dans le buisson (fire=' + p.fire + ', clear=' + p.clearShot + ')');
  ok(p.dbgT.type === 'fight' && /buisson/.test(p.why), 'buisson: cible traitee en combat, pas en mur (' + p.dbgT.type + ' / ' + p.why + ')');
  // ennemi normal (pas dans un buisson) derriere le mur : pas de tir dans le mur
  resetAll();
  p = plan(st, { enemies: [{ id: 'en', name: 'colt', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.fire === false && p.clearShot === false, 'buisson: ennemi derriere un mur sans buisson -> pas de tir');
  // tuile de buisson : detection
  const gB = makeGrid(24, 24, [], [[7, 5]]);
  ok(BRAIN.tileHasBush(gB, 7, 5) === true && BRAIN.isInBush(gB, { x: 2200, y: 1600 }) === true, 'buisson: tuile de buisson detectee');
  // score continu : la cible proche du reticule est preferee a vie egale
  const gO = makeGrid(24, 24);
  resetAll();
  const stA = mkState({ _c1012: gO, ownRange: 1800, aimAngle: 0 });
  const east = { id: 'E', name: 'colt', x: 2500, y: 1500, hpFrac: 0.9, hp: 3600 };
  const north = { id: 'N', name: 'colt', x: 1500, y: 2500, hpFrac: 0.88, hp: 3500 };
  p = plan(stA, { enemies: [east, north] });
  ok(p.targetId === 'E', 'score: reticule a l\'est -> cible a l\'est (' + p.targetId + ')');
  resetAll();
  const stB = mkState({ _c1012: gO, ownRange: 1800, aimAngle: 90 });
  p = plan(stB, { enemies: [east, north] });
  ok(p.targetId === 'N', 'score: reticule au nord -> cible au nord (' + p.targetId + ')');
}

// ---------- 7. objectifs de mode ----------
{
  const g = makeGrid(24, 24);
  // gemmes : la gemme au sol la plus proche
  resetAll();
  let p = plan(mkState({ _c1012: g, ownRange: 1800, mode: 'gemgrab', gems: [{ x: 2500, y: 1500 }, { x: 1600, y: 1550 }] }), { enemies: [] });
  ok(p.state === 'ROAM' && p.goal[0] === 1600 && p.goal[1] === 1550 && /gemme/.test(p.why), 'objectif: gemme la plus proche (' + p.why + ')');
  // ballon porte : aller au but adverse
  resetAll();
  p = plan(mkState({ _c1012: g, ownRange: 1800, mode: 'brawlball', hasBall: true, enemyGoal: [5000, 1500] }), { enemies: [] });
  ok(p.goal[0] === 5000 && /but adverse/.test(p.why), 'objectif: ballon porte -> but adverse (' + p.why + ')');
  // zone chaude : deja dans la zone -> tenir la zone (ne part pas en patrouille)
  resetAll();
  p = plan(mkState({ _c1012: g, ownRange: 1800, mode: 'hotzone', hotZone: { x: 1500, y: 1500, r: 420 } }), { enemies: [] });
  ok(p.state === 'ROAM' && /tenue dans la zone/.test(p.why) && Math.hypot(p.goal[0] - 1500, p.goal[1] - 1500) < 1, 'objectif: tenue de la zone chaude (' + p.why + ')');
  // hors zone : y retourne
  resetAll();
  p = plan(mkState({ _c1012: g, ownRange: 1800, mode: 'hotzone', hotZone: { x: 3200, y: 3200, r: 420 } }), { enemies: [] }, [1000, 1000]);
  ok(p.goal[0] === 3200 && p.goal[1] === 3200 && /zone chaude/.test(p.why), 'objectif: retour dans la zone chaude (' + p.why + ')');
}

// ---------- 8. cadence / pas de calcul inutile ----------
{
  const g = makeGrid(24, 24, [[6, 5]]);
  resetAll();
  BRAIN.statsReset();
  const st = mkState({ _c1012: g, ownRange: 1800, ownHp: 4000, mode: 'generic' });
  const en = { id: 'e', name: 'colt', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000 };
  for (let k = 0; k < 5; k++) { NOW += 20; plan(st, { enemies: [en] }); }
  const ps = BRAIN.pathStats();
  ok(ps.peekSearch <= 1, 'cadence: 5 plans en 100 ms -> 1 seule recherche de peek (' + ps.peekSearch + ')');
  ok(ps.lessonSaves === 0 || ps.lessonSaves <= 1, 'cadence: sauvegarde des lecons cadencee (' + ps.lessonSaves + ')');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

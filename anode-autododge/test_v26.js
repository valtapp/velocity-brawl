// Tests v26 : Auto Move BRF (__VB_BRAIN) remplace l'ancien Auto Move ; Auto Farm BRF (__VB_FARM) remplace
// l'ancienne Auto Farm de la base. Usage : node test_v26.js <libflint_v26.js>
const fs = require('fs');
let NOW = 1700000000000;
Date.now = () => NOW;
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const m = src.match(/\/\/ ===== Velocity Brawl v(2[6-9]|3[0-2]) : moteur de dodge/);
if (!m) throw new Error('bloc moteur v26 introuvable');
const engCode = src.slice(m.index);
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
new Function(engCode + '\n//# sourceURL=engine_v26.js')();
const T = globalThis.__VB_TEST;
const BRAIN = globalThis.__VB_BRAIN, FARM = globalThis.__VB_FARM;
const OWN = [1500, 1500], SPD = 800, RAD = 40;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };

let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

function makeGrid(w, h, blocked, codes) {
  const g = { __bounds: { w: w, h: h } };
  for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; }
  for (const t of blocked || []) g[t[0]][t[1]]._c3033 = true;
  for (const t of codes || []) g[t[0]][t[1]]._c3000 = t[2];
  return g;
}
function mkState(props) {
  return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: null }, props || {});
}
function plan(state, col, pos, spd, rad) {
  return BRAIN.plan(state, col, pos || OWN, spd || SPD, rad || RAD, CFG);
}

// ---------- 0. ancien code retire, nouveau en place ----------
{
  ok(src.indexOf('__VB_MOVE') < 0, 'retire: plus de reference a __VB_MOVE (ancien Auto Move)');
  ok(src.indexOf('js/move_v24') < 0 && src.indexOf('Auto Move (inchange v24)') < 0, 'retire: plus de mention de l\'ancien moteur move_v24');
  ok(src.indexOf('var __VB_AUTOMOVE = false;') >= 0 && src.indexOf('__VB_AUTOMOVE2') < 0, 'remplace: flag __VB_AUTOMOVE repris par le cerveau BRF (pas de doublon)');
  ok(typeof globalThis.__VB_SET_AUTOMOVE === 'function', 'remplace: __VB_SET_AUTOMOVE defini par brain_v26');
  ok(globalThis.__VB_AUTO_PATH() === 'C:/test/save/vb_automove.txt', 'remplace: fichier save/vb_automove.txt (' + globalThis.__VB_AUTO_PATH() + ')');
  ok(globalThis.__VB_AUTOMOVE === false, 'remplace: Auto Move off par defaut');
  globalThis.__VB_SET_AUTOMOVE(true);
  ok(globalThis.__VB_AUTOMOVE === true && globalThis.__FILES['C:/test/save/vb_automove.txt'] === 'on', 'remplace: activation -> vb_automove.txt = on');
  globalThis.__VB_SET_AUTOMOVE(false);
  ok(globalThis.__FILES['C:/test/save/vb_automove.txt'] === 'off', 'remplace: desactivation -> vb_automove.txt = off');
  ok(T.MOVE === undefined && T.BRAIN === BRAIN && T.FARM === FARM, 'remplace: __VB_TEST expose BRAIN/FARM, plus MOVE');
  ok(src.indexOf('r2 = [-78, "Auto Farm"]') < 0, 'retire: bouton "Auto Farm" de la base enleve du menu');
  ok(/function fn_b489f4d30\(a0\) \{\n\s+return;/.test(src), 'retire: ouverture de l\'ancienne page Auto Farm neutralisee');
  ok(src.indexOf('"Auto Move BRF"') >= 0 && src.indexOf('"Auto Farm BRF"') >= 0 && (src.indexOf('14 + 108 * 4') >= 0 || /\/\/ ===== VB v(29|30|32) : pages? Auto Dodge/.test(src)), 'menu: lignes Auto Move BRF + Auto Farm BRF (pas 108 px)');
  ok(src.indexOf('__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE)') >= 0 && src.indexOf('__VB_FARM.toggle()') >= 0, 'menu: interrupteurs branches sur les nouveaux modules');
  ok(src.indexOf('move = __VB_BRAIN.plan(') >= 0 && src.indexOf('&& !globalThis.__VB_AUTOMOVE)') >= 0, 'hook: dispatch sur __VB_BRAIN, sortie anticipee inchangee');
  ok(src.indexOf('__VB_FARM_TICK') >= 0, 'hook: tick Auto Farm branche dans __VB_DODGE');
}

// ---------- 1. score des cibles + ligne de vue (murs, marge 14 px) ----------
{
  const grid = makeGrid(20, 20, [[4, 4], [4, 5]]); // mur vertical x=1200..1500, y=1200..1800
  const list = [
    { id: 'loin', x: 1500 - 800, y: 1500, hpFrac: 1, hp: 4000 },       // derriere le mur, PV pleins
    { id: 'bas', x: 1500 - 800, y: 1600, hpFrac: 0.2, hp: 500 },       // derriere le mur, bas en vie
    { id: 'proche', x: 1500 + 600, y: 1500, hpFrac: 1, hp: 4000 },     // visible, 600 px
    { id: 'moyen', x: 1500 + 1500, y: 1500, hpFrac: 1, hp: 4000 },     // visible, 1500 px
    { id: 'tresloin', x: 1500 + 2500, y: 1500, hpFrac: 1, hp: 4000 },  // > 1.35 x 1800 : ignore
    { id: 'fragile', x: 2000, y: 1500 + 1200, hpFrac: 0.25, hp: 900 }  // visible, bas en vie
  ];
  const sc = BRAIN.scoreTargets(list, OWN[0], OWN[1], 1800, grid, 1, NOW);
  const by = {}; for (const t of sc) by[t.id] = t;
  ok(!by.tresloin, 'score: cible au-dela de 1.35 x portee ignoree');
  ok(by.proche && by.proche.type === 'fight' && by.proche.los === true, 'score: ennemi proche visible -> fight (' + (by.proche && by.proche.type) + ')');
  ok(by.moyen && by.moyen.type === 'hit', 'score: ennemi a portee visible -> hit (' + (by.moyen && by.moyen.type) + ')');
  ok(by.bas && by.bas.type === 'wallkill' && by.bas.los === false, 'score: ennemi bas en vie derriere un mur -> wallkill');
  ok(by.loin && by.loin.type === 'wallbreak' && by.loin.los === false, 'score: ennemi plein derriere un mur -> wallbreak');
  ok(by.fragile && by.fragile.type === 'kill', 'score: ennemi bas en vie visible -> kill');
  ok(sc.length === 5 && sc[0].type === 'kill' || sc[0].type === 'wallkill', 'score: tri par score, les kills en tete (' + sc[0].id + ' ' + sc[0].type + ' ' + sc[0].score.toFixed(1) + ')');
  // marge de 14 px : une ligne qui longe le mur a moins de 14 px est coupee
  const g2 = makeGrid(20, 20, [[4, 5]]); // mur tuile (4,5) = x 1200..1500, y 1500..1800
  ok(BRAIN.losFree(g2, 1100, 1506, 1600, 1506, 14) === false, 'ligne de vue: marge 14 px coupe une ligne a 6 px du mur');
  ok(BRAIN.losFree(g2, 1100, 1450, 1600, 1450, 14) === true, 'ligne de vue: ligne a 50 px du mur libre');
  ok(BRAIN.losFree(null, 0, 0, 5000, 0, 14) === true, 'ligne de vue: sans carte -> libre');
}

// ---------- 2. KillAura (etats d'attaque) ----------
{
  const grid = makeGrid(20, 20);
  const t = (d) => ({ d: d });
  ok(BRAIN.auraOf({}, t(500), 0, 1, true, false, grid) === 'NO RANGE', 'killaura: portee inconnue -> NO RANGE');
  ok(BRAIN.auraOf({}, null, 1800, 1, true, false, grid) === 'AIR', 'killaura: aucune cible -> AIR');
  ok(BRAIN.auraOf({}, t(2500), 1800, 1, true, false, grid) === 'FAR', 'killaura: cible trop loin -> FAR');
  ok(BRAIN.auraOf({}, t(900), 1800, 1, true, true, grid) === 'RELOAD', 'killaura: rechargement -> RELOAD');
  ok(BRAIN.auraOf({}, t(900), 1800, 1, false, false, grid) === 'WALL', 'killaura: mur -> WALL');
  ok(BRAIN.auraOf({}, t(1600), 1800, 0.2, true, false, grid) === 'REGEN', 'killaura: bas en vie et loin -> REGEN');
  ok(BRAIN.auraOf({}, t(1200), 1800, 1, true, false, grid) === 'FIRE', 'killaura: dans la portee -> FIRE');
  ok(BRAIN.auraOf({}, t(1900), 1800, 1, true, false, grid) === 'AMMO', 'killaura: un peu hors portee -> AMMO');
}

// ---------- 3. A* (murs, gaz, chemin lisse) ----------
{
  const blocked = [];
  for (let y = 0; y < 10; y++) if (y !== 8) blocked.push([5, y]); // mur vertical avec passage en y=8
  const grid = makeGrid(10, 10, blocked);
  const r = BRAIN.findPath(grid, 750, 1650, 2850, 1650, null);
  ok(r.path.length > 0 && r.nodes > 0, 'A*: chemin trouve par le passage (' + r.path.length + ' points, ' + r.nodes + ' noeuds)');
  let onWall = false, usesPassage = false;
  for (const p of r.path) {
    const tx = Math.floor(p[0] / 300), ty = Math.floor(p[1] / 300);
    if (tx === 5 && ty !== 8) onWall = true;
    if (tx === 5 && ty === 8) usesPassage = true;
  }
  ok(!onWall, 'A*: aucun point dans un mur');
  ok(usesPassage, 'A*: passe par l\'ouverture');
  // mur complet : pas de chemin
  const full = [];
  for (let y = 0; y < 10; y++) full.push([5, y]);
  const gWall = makeGrid(10, 10, full);
  const r2 = BRAIN.findPath(gWall, 750, 1650, 2850, 1650, null);
  ok(r2.path.length === 0, 'A*: mur complet -> aucun chemin');
  // zone sure (state.gas) : aucune tuile hors de la zone sure ; zone trop petite -> aucun chemin
  const r3a = BRAIN.findPath(makeGrid(10, 10), 150, 1650, 2850, 1650, { x: 1350, y: 1650, r: 300 });
  ok(r3a.path.length === 0, 'A*: aucune tuile hors de la zone sure -> pas de chemin (' + r3a.path.length + ' points)');
  const r3 = BRAIN.findPath(makeGrid(10, 10), 150, 1650, 2850, 1650, { x: 1350, y: 1650, r: 2000 });
  let outside = false, ok3 = r3.path.length > 0;
  for (const p of r3.path) if (Math.hypot(p[0] - 1350, p[1] - 1650) > 2000 * 0.9) outside = true;
  ok(ok3 && !outside, 'A*: chemin dans la zone sure (' + r3.path.length + ' points)');
  // chemin lisse : waypoint != premier point brute quand la ligne est libre
  const straight = BRAIN.findPath(makeGrid(10, 10), 150, 1650, 2850, 1650, null);
  const wp = BRAIN.smoothWaypoint(makeGrid(10, 10), 150, 1650, 40, straight.path);
  ok(wp && wp[0] > straight.path[0][0], 'chemin lisse: waypoint avance plus loin que le premier point (' + (wp && wp[0]) + ' > ' + straight.path[0][0] + ')');
}

// ---------- 4. machine d'etat + caps ----------
{
  const g = makeGrid(20, 20);
  // ROAM sans ennemi
  BRAIN.reset();
  let p = plan(mkState({ _c1012: g, mapCenter: [1500, 1500] }), { enemies: [] });
  ok(p.state === 'ROAM' && p.brain === true && isFinite(p.ang), 'etat: sans ennemi -> ROAM (' + p.state + ')');
  ok(p.orng === 1800 && p.targets.length === 0, 'plan: portee lue du state, aucune cible');
  // KILL : ennemi bas en vie visible
  BRAIN.reset();
  p = plan(mkState({ _c1012: g, mapCenter: [1500, 1500] }), { enemies: [{ id: 'e1', x: 1500 + 900, y: 1500, hpFrac: 0.2, hp: 800 }] });
  ok(p.state === 'KILL' && p.targetId === 'e1' && p.targetType === 'kill', 'etat: cible basse en vie -> KILL (' + p.state + '/' + p.targetType + ')');
  ok(p.aim && Math.hypot(p.aim.x - 2400, p.aim.y - 1500) < 1e-6, 'plan: point de visee anticipe expose (cible immobile = centre)');
  ok(p.aura === 'FIRE' && p.cls === 'long', 'plan: killaura FIRE et classe long (' + p.aura + '/' + p.cls + ')');
  // KEEP : ennemi plein a 0.8 x portee, vie pleine
  BRAIN.reset();
  p = plan(mkState({ _c1012: g, mapCenter: [1500, 1500] }), { enemies: [{ id: 'e2', x: 1500 + 1300, y: 1500, hpFrac: 1, hp: 4000 }] });
  ok((p.state === 'KEEP' || p.state === 'FIGHT') && p.aura === 'FIRE', 'etat: ennemi a distance de combat -> KEEP/FIGHT (' + p.state + ' aura ' + p.aura + ')');
  // HUNT : ennemi visible hors portee (1.2 x portee)
  BRAIN.reset();
  const gBig = makeGrid(20, 20);
  p = plan(mkState({ _c1012: gBig, mapCenter: [1500, 1500], ownRange: 1000 }), { enemies: [{ id: 'e3', x: 1500 + 1200, y: 1500, hpFrac: 1, hp: 4000 }] });
  ok((p.state === 'HUNT' || p.state === 'FIGHT') && p.targetType === 'group', 'etat: ennemi visible hors portee -> HUNT/FIGHT (' + p.state + '/' + p.targetType + ')');
  // RETREAT : vie tres basse, ennemi proche
  BRAIN.reset();
  p = plan(mkState({ _c1012: g, mapCenter: [1500, 1500], ownHp: 600 }), { enemies: [{ id: 'e4', x: 1500 + 500, y: 1500, hpFrac: 1, hp: 4000 }] });
  ok(p.state === 'RETREAT', 'etat: vie tres basse et ennemi proche -> RETREAT (' + p.state + ')');
  // GAS : hors de la zone sure
  BRAIN.reset();
  p = plan(mkState({ _c1012: g, mapCenter: [1500, 1500], gas: { x: 300, y: 300, r: 600 } }), { enemies: [] });
  ok(p.state === 'GAS' && Math.hypot(p.goal[0] - 300, p.goal[1] - 300) < 600, 'etat: hors zone sure -> GAS vers la zone (' + p.state + ' but ' + Math.round(p.goal[0]) + ',' + Math.round(p.goal[1]) + ')');
  // cible derriere un mur : type wallbreak / wallkill
  BRAIN.reset();
  const gW = makeGrid(20, 20, [[4, 4], [4, 5], [4, 6]]);
  p = plan(mkState({ _c1012: gW, mapCenter: [1500, 1500] }), { enemies: [{ id: 'e5', x: 700, y: 1500, hpFrac: 1, hp: 4000 }] });
  ok(p.targetType === 'wallbreak' && p.state === 'FIGHT', 'etat: ennemi derriere un mur -> wallbreak / FIGHT (' + p.targetType + '/' + p.state + ')');
  // memoire : ennemi disparu -> SEARCH vers sa derniere position
  BRAIN.reset();
  plan(mkState({ _c1012: g, mapCenter: [1500, 1500] }), { enemies: [{ id: 'e6', x: 1500 + 2500, y: 1500, hpFrac: 1, hp: 4000 }] });
  NOW += 400;
  p = plan(mkState({ _c1012: g, mapCenter: [1500, 1500] }), { enemies: [] });
  ok(p.state === 'SEARCH' && p.pathLen > 0, 'etat: ennemi memorise hors de vue -> SEARCH avec chemin (' + p.state + ', ' + p.pathLen + ' points)');
  // direction jamais nulle / NaN
  BRAIN.reset();
  let allOk = true;
  for (let k = 0; k < 30; k++) {
    NOW += 150;
    const q = plan(mkState({ _c1012: g, mapCenter: [1500, 1500] }), { enemies: [{ id: 'e1', x: 1500 + 100 * k, y: 1500 + 50 * k, hpFrac: 0.5, hp: 2000 }] });
    if (typeof q.ang !== 'number' || !isFinite(q.ang)) allOk = false;
  }
  ok(allOk, 'plan: direction toujours numerique (30 images)');
  ok(typeof BRAIN.normMode(mkState({ mode: 'Gem Grab' })) === 'string' && BRAIN.normMode({ mode: 'Gem Grab' }) === 'gemgrab' && BRAIN.normMode({ mode: 'Brawl Ball' }) === 'brawlball', 'mode: normalisation des modes');
}

// ---------- 5. dispatch : Auto Move actif -> cerveau BRF, plus l'ancien moteur ----------
{
  BRAIN.reset(); NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, mapCenter: [1500, 1500], Players: { p2: { id: 'e9', x: 2300, y: 1500, hp: 1000, maxHp: 4000, team: 2, range: 1200 } } });
  globalThis.__VB_AUTOMOVE = false;
  let aOff = T.DODGE(mkState({ mode: 'generic' }), null, null, OWN, SPD, RAD, CFG);
  ok(aOff === undefined, 'dispatch: Auto Move off -> pas de direction sans menace (inchange v25)');
  globalThis.__VB_AUTOMOVE = true;
  BRAIN.reset(); NOW += 50;
  for (const engine of ['velocity', 'anode', 'both']) {
    globalThis.__VB_ENGINE = engine;
    BRAIN.reset(); NOW += 100;
    const a = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
    ok(typeof a === 'number' && isFinite(a), 'dispatch: Auto Move on / ' + engine + ' -> direction (' + a + ')');
    ok(globalThis.__VB_LAST && globalThis.__VB_LAST.move && globalThis.__VB_LAST.move.brain === true, 'dispatch: plan BRF utilise (' + engine + ')');
    ok(globalThis.__VB_LAST.move.state === 'KILL', 'dispatch: etat KILL (cible basse en vie) (' + globalThis.__VB_LAST.move.state + ')');
  }
  globalThis.__VB_ENGINE = 'velocity';
  globalThis.__VB_AUTOMOVE = false;
  // journal Auto Move BRF
  const txt = T.DBG(st, OWN, SPD, RAD, 0, 0);
  ok(/Velocity Brawl v(2[6-9]|3[0-2]) - journal Auto Move BRF/.test(txt), 'journal: titre v26/v27 Auto Move BRF');
  globalThis.__VB_AUTOMOVE = true;
  T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  const txt2 = T.DBG(st, OWN, SPD, RAD, 0, 0);
  ok(/BRF: etat=KILL \| killaura=/.test(txt2), 'journal: etat BRF + killaura notes (' + ((txt2.match(/BRF: [^\n]*/) || [''])[0]) + ')');
  ok(globalThis.__FILES['C:/test/save/vb_automove_debug.txt'] === txt2, 'journal: ecrit dans save/vb_automove_debug.txt');
  globalThis.__VB_AUTOMOVE = false;
}

// ---------- 6. Auto Farm BRF : cycle, flags, limites, stats ----------
{
  NOW = 1700000000000;
  FARM.reset();
  FARM.setConfig('maxMatches', 0); FARM.setConfig('maxMinutes', 0); FARM.setConfig('targetTrophies', 0);
  globalThis.Config._c223 = false; globalThis.__VB_AUTOMOVE = false;
  ok(FARM.start() === true && FARM.st.running && !FARM.st.paused, 'farm: start -> en marche');
  ok(globalThis.Config._c223 === true && globalThis.__VB_AUTOMOVE === true, 'farm: flags actives (Auto Play Again + Auto Move)');
  // pause / reprise
  NOW += 10000;
  ok(FARM.pause() === true && FARM.st.paused && globalThis.Config._c223 === false, 'farm: pause -> Auto Play Again coupe');
  NOW += 20000;
  ok(FARM.resume() === true && !FARM.st.paused && globalThis.Config._c223 === true, 'farm: reprise -> Auto Play Again rallume');
  ok(Math.abs(FARM.elapsedMs(NOW) - 10000) < 1, 'farm: duree hors pause (' + FARM.elapsedMs(NOW) + ' ms)');
  // arret : restaure les flags du joueur
  ok(FARM.stop('MENU') === true && !FARM.st.running && FARM.st.stopReason === 'MENU', 'farm: stop -> arrete (raison MENU)');
  ok(globalThis.Config._c223 === false && globalThis.__VB_AUTOMOVE === false, 'farm: stop -> flags du joueur restaures');
  // toggle
  ok(FARM.toggle() === true && FARM.st.running, 'farm: toggle -> demarre');
  ok(FARM.toggle() === true && !FARM.st.running && FARM.st.stopReason === 'MENU', 'farm: toggle -> arrete (MENU)');
  // debut / fin de manche comptes
  FARM.reset(); globalThis.Config._c223 = false; globalThis.__VB_AUTOMOVE = false;
  FARM.setConfig('maxMatches', 0); FARM.setConfig('maxMinutes', 0);
  FARM.start();
  const g = makeGrid(10, 10);
  const inBattle = { _c1012: g, _c2920: true };
  FARM.onTick(inBattle, NOW);
  ok(FARM.st.matchesStarted === 1 && FARM.st.battleOn === true && FARM.st.matchesFinished === 0, 'farm: debut de manche compte (' + FARM.st.matchesStarted + ')');
  FARM.onTick({}, NOW + 500);
  ok(FARM.st.matchesFinished === 1 && FARM.st.battleOn === false, 'farm: fin de manche comptee (' + FARM.st.matchesFinished + ')');
  // limite de matchs
  FARM.reset(); globalThis.Config._c223 = false;
  FARM.setConfig('maxMatches', 1);
  FARM.start();
  FARM.onTick(inBattle, NOW);
  ok(FARM.st.matchesStarted === 1, 'farm: manche 1 comptee avant la limite');
  NOW += 1100;
  FARM.onTick(inBattle, NOW);
  ok(!FARM.st.running && FARM.st.stopReason === 'MATCHES', 'farm: limite de matchs -> stop MATCHES (' + FARM.st.stopReason + ')');
  // limite de minutes
  FARM.reset(); globalThis.Config._c223 = false;
  FARM.setConfig('maxMatches', 0); FARM.setConfig('maxMinutes', 1);
  FARM.start(); NOW += 61000; FARM.onTick(null, NOW);
  ok(!FARM.st.running && FARM.st.stopReason === 'TIME', 'farm: limite de minutes -> stop TIME (' + FARM.st.stopReason + ')');
  // objectif de trophees
  FARM.reset(); globalThis.Config._c223 = false;
  FARM.setConfig('maxMinutes', 0); FARM.setConfig('targetTrophies', 500);
  FARM.start(); NOW += 1100;
  FARM.onTick({ trophies: 499 }, NOW);
  ok(FARM.st.running === true, 'farm: trophees 499 < 500 -> continue');
  NOW += 1100;
  FARM.onTick({ trophies: 500 }, NOW);
  ok(!FARM.st.running && FARM.st.stopReason === 'TARGET', 'farm: trophees 500 >= 500 -> stop TARGET (' + FARM.st.stopReason + ')');
  FARM.setConfig('targetTrophies', 0);
  // stats + sauvegarde JSON
  FARM.reset(); globalThis.Config._c223 = false;
  FARM.setConfig('maxMatches', 5); FARM.setConfig('maxMinutes', 30);
  FARM.start();
  FARM.onTick(inBattle, NOW);
  FARM.onTick({}, NOW + 500);
  const raw = globalThis.__FILES['C:/test/save/vb_farm_v26.json'];
  let jo = null; try { jo = JSON.parse(raw); } catch (_) {}
  ok(jo && jo.v === 1 && jo.cfg.maxMatches === 5 && jo.cfg.maxMinutes === 30 && jo.stats.matchesStarted === 1 && jo.stats.matchesFinished === 1,
    'farm: etat JSON save/vb_farm_v26.json (cfg + stats)');
  FARM.stop('API');
  FARM.reset();
  ok(FARM.load() === true && FARM.cfg.maxMatches === 5 && FARM.st.matchesStarted === 1, 'farm: relecture JSON -> reglages et stats');
  FARM.setConfig('maxMatches', 0); FARM.setConfig('maxMinutes', 0);
  // journal
  const dbg = FARM.DBG({ _c1012: g });
  ok(globalThis.__FILES['C:/test/save/vb_farm_v26_debug.txt'] === dbg, 'farm: journal save/vb_farm_v26_debug.txt');
  ok(/etat=ARRETE/.test(dbg) && /limite matchs=/.test(dbg) && /Auto Move=OFF/.test(dbg) && /carte=10x10/.test(dbg), 'farm: journal etat, limites, flags, carte');
  ok(FARM.battleActive(inBattle) === true && FARM.battleActive({}) === false && FARM.battleActive(null) === false, 'farm: detection de manche');
}

// ---------- 7. Auto Farm BRF : archetype de carte ----------
{
  // 10x10 = 100 tuiles : 20 buissons (20 %), 15 murs (15 %), 5 eau (5 %), 10 bloquees sans code
  const codes = [];
  for (let i = 0; i < 10; i++) codes.push([i, 0, 70], [i, 1, 70]);          // 20 buissons
  for (let i = 0; i < 10; i++) codes.push([i, 2, 86], [i, 3, 86]);          // 20 murs ? 10+5 = 15 non : 20
  for (let i = 0; i < 5; i++) codes.push([i, 4, 73]);                       // 5 eau
  const g = makeGrid(10, 10, [], codes);
  const a = FARM.mapArchetype(g);
  ok(a.total === 100 && a.coded === 45, 'carte: total et tuiles codees (' + a.total + '/' + a.coded + ')');
  ok(a.bushPct === 20 && a.wallPct === 20 && a.waterPct === 5, 'carte: pourcentages buissons/murs/eau (' + a.bushPct + '/' + a.wallPct + '/' + a.waterPct + ')');
  ok(a.tags.indexOf('bushy') >= 0 && a.tags.indexOf('walls') >= 0 && a.tags.indexOf('wall-bounce') >= 0, 'carte: tags buissons + murs (' + a.tags.join(',') + ')');
  ok(a.mid === 'bushy', 'carte: archetype principal bushy (' + a.mid + ')');
  // carte ouverte : peu de murs -> open / snipers
  const g2 = makeGrid(10, 10, [[0, 0], [1, 0]]);
  const a2 = FARM.mapArchetype(g2);
  ok(a2.tags.indexOf('open') >= 0 && a2.tags.indexOf('snipers') >= 0, 'carte: peu de murs -> open/snipers (' + a2.tags.join(',') + ')');
  // sans carte
  const a3 = FARM.mapArchetype(null);
  ok(a3.tags.length === 1 && a3.tags[0] === 'mid-control', 'carte: sans grille -> mid-control');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

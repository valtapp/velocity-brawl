// ---------- 12. v49 : activation reelle de l Auto Move (fichier/menu -> __VB_AUTOMOVE -> tick du moteur) ----------
// Chemin du jeu : save/vb_automove.txt lu au demarrage, clic sur la carte Auto Move (__VB_SET_AUTOMOVE(!__VB_AUTOMOVE)),
// puis images de jeu avec ennemis et murs : __VB_DODGE doit rendre une direction finie (le crochet la traite comme
// un demi-tour si elle est nulle) et le personnage doit avancer vers son but. Le cerveau v3 doit rester utilise
// (aucun repli), et si v3 echoue (exception, plan nul, direction non finie) le moteur doit basculer sur le cerveau
// v29 de la v47 pour que l Auto Move continue de marcher.
{
  const HTM = { // murs : grille clairsemee comme le jeu (seules les tuiles bloquees existent)
    make: function (w, h) {
      const g = { __bounds: { w: w, h: h } };
      function wall(x, y) { if (!g[x]) g[x] = {}; g[x][y] = { position: [300 * x + 150, 300 * y + 150], _c3033: true }; }
      for (let x = 0; x < w; x++) { wall(x, 0); wall(x, h - 1); }
      for (let y = 0; y < h; y++) { wall(0, y); wall(w - 1, y); }
      for (let y = 3; y < 14; y++) wall(7, y);
      for (let y = 5; y < 12; y++) wall(15, y);
      for (let y = 2; y < 9; y++) wall(21, y);
      return g;
    }
  };
  function prep() {
    globalThis.__FILES = {}; globalThis.__READS = {};
    globalThis.File = class {
      constructor(p, mode) { this.p = p; this.m = mode; this.t = ''; }
      readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
      readBytes() { return this.readText(); }
      write(t) { this.t = String(t) + this.t; }
      flush() {}
      close() { globalThis.__FILES[this.p] = this.t; }
    };
    globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
    globalThis.__CALLS = { setMap: 0, setBounds: 0, setOwn: 0, setThreats: 0, plan: 0 };
    delete globalThis.__VB_ENGINE; delete globalThis.__VB_DEBUG;
    delete globalThis.__VB_LAST_ERR; globalThis.__VB_LAST = null;
    delete globalThis.__VB_BRAIN_FALLBACK;
  }
  function evalEngine49() {
    const m = src.match(/\/\/ ===== Velocity Brawl v(?:3[789]|4[0-9]) : moteur de dodge/);
    if (!m) throw new Error('moteur v49 introuvable');
    new Function(src.slice(m.index) + '\n//# sourceURL=engine_v49.js')();
  }
  // 12a. fichier save/vb_automove.txt relu au demarrage (comme le jeu)
  prep(); globalThis.__READS = { 'C:/test/save/vb_automove.txt': 'on' }; delete globalThis.__VB_AUTOMOVE; evalEngine49();
  ok(globalThis.__VB_AUTOMOVE === true && !globalThis.__VB_LAST_ERR, 'v49: fichier vb_automove.txt "on" -> Auto Move actif au demarrage');
  prep(); globalThis.__READS = { 'C:/test/save/vb_automove.txt': 'off' }; delete globalThis.__VB_AUTOMOVE; evalEngine49();
  ok(globalThis.__VB_AUTOMOVE === false, 'v49: fichier vb_automove.txt "off" -> Auto Move inactif');
  ok(globalThis.__VB_AUTO_PATH && globalThis.__VB_AUTO_PATH() === 'C:/test/save/vb_automove.txt', 'v49: chemin save/vb_automove.txt conserve');
  // 12b. clic sur la carte Auto Move du menu (meme corps que _c1131 dans le libflint)
  prep(); delete globalThis.__VB_AUTOMOVE; evalEngine49();
  ok(globalThis.__VB_AUTOMOVE === false, 'v49: sans fichier -> Auto Move inactif au demarrage');
  ok(src.indexOf('globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE)') >= 0, 'v49: carte Auto Move du menu branchee sur __VB_SET_AUTOMOVE(!__VB_AUTOMOVE)');
  const onRes = globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE);   // clic sur la carte
  ok(onRes === true && globalThis.__VB_AUTOMOVE === true && globalThis.__FILES['C:/test/save/vb_automove.txt'] === 'on', 'v49: clic carte Auto Move -> flag actif + fichier "on"');
  const offRes = globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE);  // second clic
  ok(offRes === false && globalThis.__VB_AUTOMOVE === false && globalThis.__FILES['C:/test/save/vb_automove.txt'] === 'off', 'v49: second clic -> flag inactif + fichier "off"');
  globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE);                 // on reactive pour les ticks
  ok(globalThis.__VB_AUTOMOVE === true, 'v49: Auto Move reactive pour la simulation de jeu');
  // 12c. images de jeu : ennemis qui bougent + murs, Auto Move actif (Auto Dodge actif puis eteint)
  const g = HTM.make(30, 18);
  const pos = [1350, 1350], SPD = 800, RAD = 40, CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  const Players = {
    p0: { id: 'e0', name: 'colt', x: 3600, y: 1500, hp: 2600, maxHp: 4000, team: 2, range: 1200 },
    p1: { id: 'e1', name: 'frank', x: 2400, y: 2700, hp: 2600, maxHp: 4000, team: 2, range: 700 }
  };
  const st = { mode: 'generic', Projectiles: {}, Players: Players, _c1012: g, _c2892: 'own', ownTeam: 1, ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, ownName: 'piper' };
  const T = globalThis.__VB_TEST, BRAIN = globalThis.__VB_BRAIN;
  ok(!!T && typeof T.DODGE === 'function' && !!BRAIN && typeof BRAIN.plan === 'function', 'v49: __VB_DODGE et cerveau v3 exposes');
  if (BRAIN && BRAIN.reset) BRAIN.reset();
  globalThis.__VB_AUTODODGE = true; globalThis.__VB_BRAIN_FALLBACK = 0; delete globalThis.__VB_LAST_ERR;
  NOW += 5000;
  let finiteAD = 0, v3Used = 0, errs = 0, angles = {};
  for (let f = 0; f < 30; f++) {
    NOW += 60;
    Players.p0.x = 3600 + 600 * Math.sin(f / 8); Players.p0.y = 1500 + 500 * Math.cos(f / 6);
    Players.p1.x = 2400 + 500 * Math.sin(f / 9 + 1); Players.p1.y = 2700 + 400 * Math.cos(f / 7);
    const a = T.DODGE(st, null, null, pos, SPD, RAD, CFG);
    if (typeof a === 'number' && isFinite(a)) finiteAD++;
    if (globalThis.__VB_LAST && globalThis.__VB_LAST.move && globalThis.__VB_LAST.move.decision) v3Used++;
    if (globalThis.__VB_LAST_ERR) errs++;
    if (typeof a === 'number' && isFinite(a)) angles[Math.round(a * 10) / 10] = 1;
  }
  ok(finiteAD === 30, 'v49: Auto Move + Auto Dodge actifs -> 30/30 images avec une direction finie (' + finiteAD + '/30)');
  ok(v3Used === 30 && globalThis.__VB_BRAIN_FALLBACK === 0, 'v49: cerveau v3 utilise sur les 30 images, aucun repli (' + v3Used + ', repli ' + globalThis.__VB_BRAIN_FALLBACK + ')');
  ok(errs === 0 && !globalThis.__VB_LAST_ERR, 'v49: aucune erreur JS au tick (' + (globalThis.__VB_LAST_ERR || 'aucune') + ')');
  ok(Object.keys(angles).length >= 1, 'v49: direction non nulle rendue avec Auto Dodge actif (' + Object.keys(angles).length + ' angle(s))');
  // Auto Dodge eteint : Auto Move seul rend exactement move.ang et fait avancer vers le but
  globalThis.__VB_AUTODODGE = false; if (BRAIN && BRAIN.reset) BRAIN.reset(); globalThis.__VB_BRAIN_FALLBACK = 0;
  let finiteOnly = 0, toward = 0, goalDist = 0, distinctPos = 0, px = pos[0], py = pos[1], sumDot = 0, angSet = {};
  for (let f = 0; f < 40; f++) {
    NOW += 60;
    Players.p0.x = 3600 + 400 * Math.sin(f / 10); Players.p0.y = 1500 + 300 * Math.cos(f / 8);
    const a = T.DODGE(st, null, null, [px, py], SPD, RAD, CFG);
    const mv = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
    if (typeof a === 'number' && isFinite(a) && mv && a === mv.ang) { finiteOnly++; angSet[Math.round(a * 10) / 10] = 1; }
    if (mv && mv.goal && isFinite(mv.goal[0]) && isFinite(mv.goal[1])) {
      const gx = mv.goal[0] - px, gy = mv.goal[1] - py, gd = Math.hypot(gx, gy);
      if (gd > goalDist) goalDist = gd;
      if (gd > 80 && typeof a === 'number' && isFinite(a)) {
        const dot = Math.cos(a * Math.PI / 180) * gx + Math.sin(a * Math.PI / 180) * gy;
        sumDot += dot;
        if (dot > 0) toward++;
        const nx = px + Math.cos(a * Math.PI / 180) * 24, ny = py + Math.sin(a * Math.PI / 180) * 24;
        // avance seulement si la tuile n est pas un mur (bord / mur interieur)
        const tx = Math.floor(nx / 300), ty = Math.floor(ny / 300), col = g[tx], tl = col && col[ty];
        const blk = !(tx >= 0 && ty >= 0 && tx < 30 && ty < 18) || !!(tl && tl._c3033);
        if (!blk) { px = nx; py = ny; distinctPos++; }
      }
    }
  }
  ok(finiteOnly === 40, 'v49: Auto Move seul -> direction finie = move.ang sur 40/40 images (' + finiteOnly + '/40)');
  ok(Object.keys(angSet).length >= 3, 'v49: Auto Move seul -> la direction evolue avec les ennemis (' + Object.keys(angSet).length + ' angles distincts)');
  ok(goalDist > 150 && distinctPos >= 10 && toward >= 20 && sumDot > 0, 'v49: commande non nulle -> le personnage avance vers son but (' + distinctPos + ' pas, ' + toward + ' images vers le but, but a ' + Math.round(goalDist) + ' px)');
  ok(globalThis.__VB_BRAIN_FALLBACK === 0, 'v49: toujours aucun repli sur Auto Move seul');
  globalThis.__VB_AUTODODGE = true;
  // 12d. cerveau v3 : jamais "Rester ici" en boucle ni cout infini (champ de cout, portee, tableaux)
  {
    const gO = HTM.make(24, 24);
    const posO = [1500, 1500];
    if (BRAIN && BRAIN.reset) BRAIN.reset();
    globalThis.__VB_AUTODODGE = false; NOW += 5000;
    // carte vide, aucun ennemi : but de patrouille + cout fini
    const stEmpty = { mode: 'generic', Projectiles: {}, _c1012: gO, _c2892: 'own', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, ownName: 'shelly' };
    T.DODGE(stEmpty, null, null, posO, SPD, RAD, CFG);
    let mv = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
    ok(!!mv && mv.decision && isFinite(mv.decision.cost) && mv.decision.cost < 1e6 && typeof mv.decision.kind === 'string', 'v49 v3: carte vide -> decision avec cout fini (' + (mv && mv.decision && mv.decision.cost) + ', ' + (mv && mv.decision && mv.decision.kind) + ')');
    ok(Array.isArray(mv.cands) && mv.cands.length >= 2 && Array.isArray(mv.stateOrder) && mv.stateOrder.length === 8 && mv.stateOrder[0] === 'GAS', 'v49 v3: candidats et ordre des etats presents');
    ok(mv.goal && isFinite(mv.goal[0]) && isFinite(mv.goal[1]) && Math.hypot(mv.goal[0] - posO[0], mv.goal[1] - posO[1]) > 100, 'v49 v3: but de patrouille fini et different de la position');
    // un ennemi proche : plusieurs images, decision variee, jamais toutes "stay", cout toujours fini
    const stNear = { mode: 'generic', Projectiles: {}, _c1012: gO, _c2892: 'own', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, ownName: 'piper',
      Players: { p0: { id: 'e0', name: 'colt', x: 2100, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 1200 } } };
    if (BRAIN && BRAIN.reset) BRAIN.reset();
    let kinds = {}, stayFrames = 0, badCost = 0, badGoal = 0, badAng = 0, states = {};
    for (let f = 0; f < 25; f++) {
      NOW += 60;
      const a = T.DODGE(stNear, null, null, posO, SPD, RAD, CFG);
      mv = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
      if (!mv || !mv.decision) { badCost++; continue; }
      if (!isFinite(a)) badAng++;
      if (!isFinite(mv.decision.cost) || Math.abs(mv.decision.cost) > 1e9) badCost++;
      if (!mv.goal || !isFinite(mv.goal[0]) || !isFinite(mv.goal[1])) badGoal++;
      kinds[mv.decision.kind] = 1; states[mv.decision.state] = 1;
      if (mv.decision.kind === 'stay') stayFrames++;
    }
    ok(badAng === 0 && badCost === 0 && badGoal === 0, 'v49 v3: 25 images combat -> direction, cout et but finis (ang ' + badAng + ', cout ' + badCost + ', but ' + badGoal + ')');
    ok(stayFrames < 25 && (25 - stayFrames) >= 20 && !!(kinds.move || kinds.goal || kinds.cover || kinds.dodge), 'v49 v3: pas de "Rester ici" systematique (' + JSON.stringify(kinds) + ', stay ' + stayFrames + '/25)');
    ok(!!states.FIGHT || !!states.KEEP, 'v49 v3: etat de combat choisi (' + Object.keys(states).join(',') + ')');
    ok(BRAIN.stats && (BRAIN.stats.fieldFlood + BRAIN.stats.fieldReuse) > 0, 'v49 v3: champ de cout calcule/Reutilise (' + BRAIN.stats.fieldFlood + '/' + BRAIN.stats.fieldReuse + ')');
  }
  // 12e. repli sans donnees brawler (ni nom, ni portee, ni drapeaux) : direction finie, aucune erreur
  {
    const gB = HTM.make(24, 24);
    if (BRAIN && BRAIN.reset) BRAIN.reset(); globalThis.__VB_AUTODODGE = false; NOW += 5000;
    const stB = { Projectiles: {}, _c1012: gB, _c2892: 'own',
      Players: { p0: { id: 'zz', x: 1600, y: 1500, hp: 1000, maxHp: 3000, team: 2 }, p1: { id: 'zy', x: 2200, y: 2400, hp: 700, maxHp: 2000, team: 2 } } };
    let okB = 0, angB = null;
    for (let f = 0; f < 8; f++) { NOW += 60; const a = T.DODGE(stB, null, null, [1500, 1500], SPD, RAD, CFG); if (typeof a === 'number' && isFinite(a)) { okB++; angB = a; } }
    const mvB = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
    ok(okB === 8 && !globalThis.__VB_LAST_ERR, 'v49: sans donnees brawler -> 8/8 directions finies, aucune erreur (' + okB + '/8)');
    ok(!!mvB && isFinite(mvB.orng) && mvB.brawler === '' && mvB.dbgT && isFinite(mvB.dbgT.enemyReach), 'v49: repli brawler -> portee par defaut ' + (mvB && mvB.orng) + ', portee ennemie ' + (mvB && mvB.dbgT && mvB.dbgT.enemyReach));
  }
  // 12f. repli cerveau v29 (v47) si le cerveau v3 echoue : Auto Move rend quand meme une direction finie
  {
    const gR = HTM.make(30, 18);
    const stR = { mode: 'generic', Projectiles: {}, _c1012: gR, _c2892: 'own', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, ownName: 'shelly',
      Players: { p0: { id: 'e0', name: 'colt', x: 2600, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 1200 } } };
    const T3 = globalThis.__VB_TEST, B3 = globalThis.__VB_BRAIN;
    globalThis.__VB_AUTODODGE = false; NOW += 5000;
    const savedPlan = B3.plan;
    globalThis.__VB_BRAIN_FALLBACK = 0; delete globalThis.__VB_LAST_ERR;
    B3.plan = function () { throw new Error('panne v3 simulee'); };
    const aEx = T3.DODGE(stR, null, null, [1500, 1500], SPD, RAD, CFG);
    ok(typeof aEx === 'number' && isFinite(aEx) && globalThis.__VB_BRAIN_FALLBACK === 1 && globalThis.__VB_LAST && globalThis.__VB_LAST.move && globalThis.__VB_LAST.move.ang === aEx && globalThis.__VB_LAST.err.indexOf('panne v3 simulee') >= 0, 'v49: cerveau v3 en exception -> repli cerveau v29, direction finie + erreur journalisee');
    NOW += 200;
    B3.plan = function () { return { ang: NaN, goal: [NaN, NaN] }; };
    const aNaN = T3.DODGE(stR, null, null, [1500, 1500], SPD, RAD, CFG);
    ok(typeof aNaN === 'number' && isFinite(aNaN) && globalThis.__VB_BRAIN_FALLBACK === 2, 'v49: plan v3 a direction non finie -> repli cerveau v29');
    NOW += 200;
    B3.plan = function () { return null; };
    const aNull = T3.DODGE(stR, null, null, [1500, 1500], SPD, RAD, CFG);
    ok(typeof aNull === 'number' && isFinite(aNull) && globalThis.__VB_BRAIN_FALLBACK === 3, 'v49: plan v3 nul -> repli cerveau v29');
    NOW += 200;
    B3.plan = savedPlan;
    if (B3.reset) B3.reset();
    const aBack = T3.DODGE(stR, null, null, [1500, 1500], SPD, RAD, CFG);
    const mvBack = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
    ok(typeof aBack === 'number' && isFinite(aBack) && globalThis.__VB_BRAIN_FALLBACK === 3 && !!mvBack && !!mvBack.decision, 'v49: cerveau v3 retabli -> repris sans repli supplementaire');
  }
  // 12g. structure v49 : cerveau v29 de secours present, validation du plan, correctifs v3
  ok(src.indexOf('var __VB_BRAIN_V29 = (function () {') >= 0 && src.indexOf('__VB_BRAIN_V29.plan(state') >= 0, 'v49: cerveau v29 de secours present dans le moteur');
  ok(src.indexOf('function __vbMoveOk(m)') >= 0 && src.indexOf('if (!__vbMoveOk(move)) move = v29Fallback();') >= 0 && src.indexOf('if (typeof r !== "number" || !isFinite(r)) r = __vbMoveOk(move) ? move.ang : undefined;') >= 0, 'v49: validation du plan (ang/goal finis) + repli dans __VB_DODGE');
  ok(src.indexOf('function collectThreats(ox, oy, items, zones, ownRad, step) {\n    var i, t;') >= 0, 'v49: collectThreats ne fuit plus de variable globale i/t');
  ok(src.indexOf('Object.prototype.hasOwnProperty.call(BRAWLS, k) ? BRAWLS[k] : null') >= 0 && src.indexOf('var inBox = fcValid && tix >= fc.bx0') >= 0, 'v49: profil brawler protege (prototype) + tableaux du champ bornes a la boite inondee');
  ok(src.indexOf('for (var i = 0; i < known.length && nE < 64; i++)') >= 0 || src.indexOf('var visF = k.visible ? 1 : opts.rememberWeight;') >= 0, 'v49: cerveau v3 (multi-ennemis, memoire hors vue) conserve');
  globalThis.__VB_AUTODODGE = true;
}

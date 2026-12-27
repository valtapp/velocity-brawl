// Tests v27 : Auto Move BRF corrige (le bot allait au centre et tournait dans le vide).
// - ROAM : patrouille qui change de point (plus d'orbite au centre) ; objectif de mode si connu ;
// - HUNT vers ennemi connu hors portee ; SEARCH vers la derniere position (meme proche) ;
// - ennemis lus sur l'etat global du mod (vr_405._c2915 / Players) : entrees {target, position, _c2916} ;
// - journal save/vb_automove_debug.txt : etat, raison, cible, position, vitesse, but, waypoint, direction.
// Usage : node test_v27.js <libflint_v27.js>
const fs = require('fs');
let NOW = 1700000000000;
Date.now = () => NOW;
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const m = src.match(/\/\/ ===== Velocity Brawl v(2[6-9]|3[0-9]|4[0123]) : moteur de dodge/);
if (!m) throw new Error('bloc moteur v27 introuvable');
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
new Function(engCode + '\n//# sourceURL=engine_v27.js')();
const T = globalThis.__VB_TEST;
const BRAIN = globalThis.__VB_BRAIN;
const OWN = [1500, 1500], SPD = 800, RAD = 40;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };

let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

function makeGrid(w, h, blocked) {
  const g = { __bounds: { w: w, h: h } };
  for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; }
  for (const t of blocked || []) g[t[0]][t[1]]._c3033 = true;
  return g;
}
function mkState(props) {
  return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: null }, props || {});
}
function plan(state, col, pos) { return BRAIN.plan(state, col, pos || OWN, SPD, RAD, CFG); }
function step(pos, ang, d) { const a = ang * Math.PI / 180; return [pos[0] + Math.cos(a) * d, pos[1] + Math.sin(a) * d]; }

// ---------- 0. structure ----------
{
  ok(/\/\/ ===== Velocity Brawl v(2[7-9]|3[0-9]|4[0123]) : Auto Move "BRF" \(__VB_BRAIN\) =====/.test(src), 'v27: cerveau v27/v28 en place');
  ok(src.indexOf('function collectEnemies') >= 0 && /addFrom\(AST\._c2915, APFX \+ "\._c2915", false\)/.test(src), 'v27: lecture de vr_405._c2915 ajoutee');
  ok(/Velocity Brawl v(2[7-9]|3[0-9]|4[0123]) - journal Auto Move/.test(src), 'v27: journal Auto Move BRF v27/v28');
  ok(src.indexOf('hasModRef') >= 0, 'v27: entrees du mod {target, position, _c2916} acceptees');
}

// ---------- 1. ROAM : patrouille, pas d'orbite au centre ----------
{
  const g = makeGrid(10, 10); // 3000 x 3000
  BRAIN.reset(); NOW = 1700000000000;
  let pos = [1500, 1500];
  let lastGoal = null, goalChanges = 0, dist = 0, centerRun = 0, maxCenterRun = 0, allRoam = true, whyPatrol = 0;
  for (let k = 0; k < 300; k++) { // 30 s, une image toutes les 100 ms (vitesse reelle 360 px/s)
    NOW += 100;
    const p = plan(mkState({ _c1012: g, mapCenter: [1500, 1500] }), { enemies: [] }, pos);
    if (p.state !== 'ROAM') allRoam = false;
    if (/patrouille/.test(p.why || '')) whyPatrol++;
    if (lastGoal && Math.hypot(p.goal[0] - lastGoal[0], p.goal[1] - lastGoal[1]) > 1) goalChanges++;
    lastGoal = p.goal.slice();
    const np = step(pos, p.ang, 36);
    dist += Math.hypot(np[0] - pos[0], np[1] - pos[1]);
    pos = np;
    if (Math.hypot(pos[0] - 1500, pos[1] - 1500) < 250) { centerRun++; if (centerRun > maxCenterRun) maxCenterRun = centerRun; } else centerRun = 0;
  }
  ok(allRoam, 'ROAM: etat ROAM sans ennemi (300 images)');
  ok(whyPatrol >= 280, 'ROAM: raison=patrouille notee (' + whyPatrol + '/300)');
  ok(goalChanges >= 2, 'ROAM: le point de patrouille change (' + goalChanges + ' changements en 30 s)');
  ok(maxCenterRun <= 20, 'ROAM: ne reste pas a tourner au centre (' + maxCenterRun + ' images dans 250 px du centre)');
  ok(dist > 2500, 'ROAM: le brawler parcourt la carte (' + Math.round(dist) + ' px en 30 s)');
  // vitesse de changement : apres arrivee au point (< 180 px), nouveau point
  BRAIN.reset(); NOW += 1000;
  let p1 = plan(mkState({ _c1012: g, mapCenter: [1500, 1500] }), { enemies: [] }, [1700, 1700]);
  const g1 = p1.goal.slice();
  const p2 = plan(mkState({ _c1012: g, mapCenter: [1500, 1500] }), { enemies: [] }, [g1[0], g1[1]]);
  ok(Math.hypot(p2.goal[0] - g1[0], p2.goal[1] - g1[1]) > 200, 'ROAM: a l\'arrivee, choisit un nouveau point (' + Math.round(Math.hypot(p2.goal[0] - g1[0], p2.goal[1] - g1[1])) + ' px)');
  // objectif de mode : gemmes
  BRAIN.reset(); NOW += 1000;
  const pg = plan(mkState({ _c1012: g, mapCenter: [1500, 1500], mode: 'gemgrab', gemCenter: [2500, 500] }), { enemies: [] });
  ok(pg.state === 'ROAM' && Math.hypot(pg.goal[0] - 2500, pg.goal[1] - 500) < 1 && /gemmes/.test(pg.why), 'ROAM: mode gemmes -> objectif gemmes (' + pg.why + ')');
  // objectif de mode : ballon
  BRAIN.reset(); NOW += 1000;
  const pb = plan(mkState({ _c1012: g, mapCenter: [1500, 1500], mode: 'brawlball', ball: [2000, 1500], enemyGoal: [2800, 1500] }), { enemies: [] });
  ok(pb.state === 'ROAM' && /ballon/.test(pb.why) && Math.hypot(pb.goal[0] - 2000, pb.goal[1] - 1500) < 1, 'ROAM: mode ballon -> va au ballon (' + pb.why + ')');
  // objectif de mode : zone chaude
  BRAIN.reset(); NOW += 1000;
  const pz = plan(mkState({ _c1012: g, mapCenter: [1500, 1500], mode: 'hotzone', zone: { x: 800, y: 800, r: 450 } }), { enemies: [] });
  ok(pz.state === 'ROAM' && /zone chaude/.test(pz.why) && Math.hypot(pz.goal[0] - 800, pz.goal[1] - 800) < 1, 'ROAM: mode zone chaude -> va a la zone (' + pz.why + ')');
}

// ---------- 2. HUNT : ennemi visible hors portee (au-dela de 1.35 x portee) ----------
{
  const g = makeGrid(20, 20);
  BRAIN.reset(); NOW += 1000;
  const st = mkState({ _c1012: g, mapCenter: [1500, 1500], ownRange: 1000 });
  const p = plan(st, { enemies: [{ id: 'eLoin', x: 1500 + 2600, y: 1500, hpFrac: 1, hp: 4000 }] });
  ok((p.state === 'HUNT' || p.state === 'FIGHT') && /poursuite|approche/.test(p.why) && p.targetId === 'eLoin', 'HUNT: ennemi visible a 2600 px (portee 1000) -> poursuite (' + p.state + ' / ' + p.why + ')');
  ok(p.goal[0] > 1500 && p.goal[0] <= 4100 && Math.hypot(p.goal[0] - 4100, p.goal[1] - 1500) < 720, 'HUNT: but vers l\'ennemi (' + Math.round(p.goal[0]) + ',' + Math.round(p.goal[1]) + ')');
  ok(p.targets.length === 0 && p.dbgT && p.dbgT.id === 'eLoin', 'HUNT: cible notee dans le journal (hors score de tir)');
}

// ---------- 3. SEARCH : ennemi memorise proche -> poursuite, plus de retour en ROAM ----------
{
  const g = makeGrid(20, 20);
  BRAIN.reset(); NOW += 1000;
  const st = mkState({ _c1012: g, mapCenter: [1500, 1500] });
  plan(st, { enemies: [{ id: 'eProche', x: 1500 + 600, y: 1500, hpFrac: 1, hp: 4000 }] });
  NOW += 300;
  const p = plan(st, { enemies: [] });
  ok(p.state !== 'ROAM' && p.state !== 'GAS', 'memoire: ennemi proche disparu -> pas de ROAM (' + p.state + ')');
  ok(p.state === 'SEARCH' && Math.hypot(p.goal[0] - 2100, p.goal[1] - 1500) < 1, 'memoire: SEARCH vers sa derniere position (' + p.state + ' but ' + Math.round(p.goal[0]) + ',' + Math.round(p.goal[1]) + ')');
  ok(/recherche/.test(p.why || ''), 'memoire: raison notee (' + p.why + ')');
  // ennemi memorise depuis trop longtemps (> 2,5 s) : plus de SEARCH, retour patrouille
  NOW += 3000;
  const p2 = plan(st, { enemies: [] });
  ok(p2.state === 'ROAM' && /patrouille/.test(p2.why), 'memoire: oublie apres 2,5 s -> patrouille (' + p2.state + '/' + p2.why + ')');
}

// ---------- 4. ennemis lus sur l'etat global du mod (vr_405._c2915 / Players) ----------
{
  const g = makeGrid(20, 20);
  const ownPtr = { equals: (x) => x === ownPtr };
  const allyPtr = { equals: (x) => x === allyPtr };
  const e1Ptr = { equals: (x) => x === e1Ptr };
  const e2Ptr = { equals: (x) => x === e2Ptr };
  globalThis.vr_405 = {
    _c2915: {
      p1: { target: e1Ptr, position: [2400, 1500], _c2916: 1 },   // ennemi a 900 px
      p2: { target: ownPtr, position: [1500, 1500], _c2916: 0 },  // joueur lui-meme : exclu
      p3: { target: allyPtr, position: [1200, 1500], _c2916: 0 }  // autre joueur present dans la liste
    },
    Players: {},
    Enemies: {},
    _c2990: {},
    Decor: { t0: { name: 'Train', x: 1800, y: 1500, r: 150 } },
    Trains: { t0: { name: 'Train', x: 1800, y: 1500, r: 150 } }
  };
  const st = mkState({ _c1012: g, mapCenter: [1500, 1500], _c2892: ownPtr }); // state du dodge : Players/_c2915 vides
  const col = T.ENG.collectAll(st, null, OWN, RAD, CFG);
  ok(col.enemies.length >= 1 && col.enemies.some(e => Math.hypot(e.x - 2400, e.y - 1500) < 1), 'ennemis: entree vr_405._c2915 {target, position, _c2916} lue (' + col.enemies.length + ' : ' + col.enemies.map(e => e.x + ',' + e.y).join(' ') + ')');
  ok(!col.enemies.some(e => Math.hypot(e.x - 1500, e.y - 1500) < 1), 'ennemis: le joueur lui-meme est exclu (target.equals)');
  ok(!col.enemies.some(e => /train/i.test(e.name || '')), 'ennemis: ni train ni decor');
  ok(/vr405\._c2915/.test(col.enemySrc || ''), 'ennemis: source notee (' + col.enemySrc + ')');
  // plan : ennemi detecte -> etat de combat (pas ROAM)
  BRAIN.reset(); NOW += 1000;
  const p = plan(st, col);
  ok(p.state !== 'ROAM' && p.state !== 'GAS' && /combat|poursuite|cible|recul|approche/.test(p.why || ''), 'plan: ennemi lu -> combat (' + p.state + ' / ' + p.why + ')');
  // dispatch complet Auto Move ON -> le plan est utilise
  globalThis.__VB_AUTOMOVE = true; globalThis.__VB_ENGINE = 'velocity';
  BRAIN.reset(); NOW += 100;
  const a = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(typeof a === 'number' && isFinite(a) && globalThis.__VB_LAST.move.state !== 'ROAM', 'dispatch: Auto Move ON avec ennemi vr_405 -> combat, direction ' + (typeof a === 'number' ? a.toFixed(1) : a));
  globalThis.__VB_AUTOMOVE = false;
  delete globalThis.vr_405;
}

// ---------- 5. journal : etat, cible, position, vitesse, direction, raison ----------
{
  const g = makeGrid(20, 20);
  BRAIN.reset(); NOW += 1000;
  const st = mkState({ _c1012: g, mapCenter: [1500, 1500] });
  const p = plan(st, { enemies: [{ id: 'eJ', x: 2400, y: 1500, hpFrac: 0.6, hp: 2400 }] });
  NOW += 100;
  const p2 = plan(st, { enemies: [{ id: 'eJ', x: 2400, y: 1560, hpFrac: 0.6, hp: 2400 }] });
  globalThis.__VB_LAST = { state: st, col: { enemies: [{ id: 'eJ', x: 2400, y: 1560, dist: 900, range: 0, rngSrc: 'aucune', src: 'Players.eJ', fields: 'x,y' }], enemySrc: 'Players:1' }, move: p2, ownPos: OWN, ownSpd: SPD, ownRad: RAD, hz: [], err: '' };
  globalThis.__VB_AUTOMOVE = true;
  const txt = T.DBG(st, OWN, SPD, RAD, 0, 0);
  ok(globalThis.__FILES['C:/test/save/vb_automove_debug.txt'] === txt, 'journal: ecrit dans save/vb_automove_debug.txt');
  ok(/Velocity Brawl v(2[7-9]|3[0-9]|4[0123]) - journal Auto Move/.test(txt), 'journal: titre v27/v28');
  ok(/BRF: etat=\w+ \| killaura=/.test(txt), 'journal: etat + killaura');
  ok(/choix: etat=\w+ \| raison=.+ \| cible=eJ/.test(txt), 'journal: raison du choix + cible (' + ((txt.match(/choix: [^\n]*/) || [''])[0]) + ')');
  ok(/direction=[\d.]+ \| but=\d+,\d+ \| waypoint=\d+,\d+/.test(txt), 'journal: direction, but, waypoint (' + ((txt.match(/direction=[^\n]*/) || [''])[0]) + ')');
  ok(/cible: eJ pos=2400,1560 vitesse=0,600 px\/s \| d=9\d\d \| vie=60% \| bande=\d+-\d+/.test(txt), 'journal: cible position + vitesse + vie + bande (' + ((txt.match(/cible: [^\n]*/) || [''])[0]) + ')');
  // sans ennemis : raison patrouille, cible aucune
  BRAIN.reset(); NOW += 5000;
  const p3 = plan(st, { enemies: [] });
  globalThis.__VB_LAST = { state: st, col: { enemies: [], enemySrc: 'aucun' }, move: p3, ownPos: OWN, ownSpd: SPD, ownRad: RAD, hz: [], err: '' };
  const txt3 = T.DBG(st, OWN, SPD, RAD, 0, 0);
  ok(/choix: etat=ROAM \| raison=patrouille.+ \| cible=aucune/.test(txt3), 'journal: sans ennemi -> raison patrouille, cible aucune (' + ((txt3.match(/choix: [^\n]*/) || [''])[0]) + ')');
  ok(/ennemis lus=0/.test(txt3), 'journal: ennemis lus=0 note');
  globalThis.__VB_AUTOMOVE = false;
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

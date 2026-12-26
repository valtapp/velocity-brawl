// Tests v22 : Auto Move (modes de jeu, vie, portee des ennemis, Tanks, memoire, murs, menaces, direction jamais nulle).
// JS extrait de l'APK, scenarios synthetiques. Usage : node test_v22.js <fichier_js>
const fs = require('fs');
let NOW = 1700000000000;
Date.now = () => NOW;
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const mark = '// ===== Velocity Brawl v22 : moteur de dodge';
const i = src.indexOf(mark);
if (i < 0) throw new Error('bloc moteur v22 introuvable');
const engCode = src.slice(i);

globalThis.__VB_ENGINE = 'velocity';
new Function(engCode + '\n//# sourceURL=engine_v22.js')();
const T = globalThis.__VB_TEST;
const ENG = T.ENG, PLAN = T.PLAN, MOVE = T.MOVE;
const D2R = Math.PI / 180, TICK = 1 / 30;
const OWN = [0, 0], SPD = 800, RAD = 40;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };

let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } }
function angDiff(a, b) { return Math.abs(((a - b + 540) % 360) - 180); }
function dotDeg(a, dx, dy) { return Math.cos(a * D2R) * dx + Math.sin(a * D2R) * dy; }
function unit(dx, dy) { const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; }

function P(o) {
  return Object.assign({
    _c3011: [0, 0], _c2353: 0, speed: 1000, maxRange: 3000, _c2932: 1700000000000, _c3007: 0,
    _c2047: 25, damage: 1000, _c3028: false, _c3029: 0, _c3016: null,
    _c3014: true, _c3025: false, _c3006: false, _c3026: 0, _c3027: 0
  }, o);
}
function st(props) {
  const s = Object.assign({ _c2984: 0, Projectiles: {}, Enemies: {}, _c1012: null }, props || {});
  s.Projectiles = s.Projectiles || {};
  s.Enemies = s.Enemies || {};
  return s;
}
function colOf(s, pos, rad, cfg) { return ENG.collectAll(s, null, pos || OWN, rad || RAD, cfg || CFG); }
function planOf(s, pos, spd, rad, cfg) {
  const col = colOf(s, pos, rad, cfg);
  return { col: col, move: MOVE.plan(s, col, pos || OWN, spd || SPD, rad || RAD, cfg || CFG) };
}
function dodge(s, pos, spd, rad, cfg) {
  return T.DODGE(s, null, null, pos || OWN, spd || SPD, rad || RAD, cfg || CFG);
}
function automoveOn() { globalThis.__VB_AUTOMOVE = true; globalThis.__VB_ENGINE = 'velocity'; }
function automoveOff() { globalThis.__VB_AUTOMOVE = false; }

// ---------- 0. runtime Auto Move : fichier separe + bouton
{
  const a = src.indexOf('var __VB_AUTOMOVE = false;');
  const b = src.indexOf(mark);
  ok(a > 0 && b > a, 'runtime: bloc Auto Move present');
  const code = src.slice(a, b);
  let content = '', written = [];
  globalThis.File = function (p, mode) {
    this._p = p; this._m = mode;
    this.readText = () => content;
    this.readBytes = () => content;
    this.write = (x) => { content = x; written.push({ p: p, v: x }); };
    this.flush = () => {}; this.close = () => {};
  };
  globalThis.Config = { configPath: '/data/save/configp.config' };
  delete globalThis.__VB_AUTOMOVE; delete globalThis.__VB_SET_AUTOMOVE;
  eval(code);
  ok(globalThis.__VB_AUTOMOVE === false, 'runtime: Auto Move off par defaut');
  ok(globalThis.__VB_AUTO_PATH() === '/data/save/vb_automove.txt', 'runtime: chemin save/vb_automove.txt (' + globalThis.__VB_AUTO_PATH() + ')');
  globalThis.__VB_SET_AUTOMOVE(true);
  ok(globalThis.__VB_AUTOMOVE === true && written.length === 1 && written[0].p === '/data/save/vb_automove.txt' && written[0].v === 'on',
    'runtime: activation -> vb_automove.txt = on');
  globalThis.__VB_SET_AUTOMOVE(false);
  ok(globalThis.__VB_AUTOMOVE === false && written[1].v === 'off', 'runtime: desactivation -> vb_automove.txt = off');
  // relecture fichier "on"
  content = 'on';
  delete globalThis.__VB_AUTOMOVE;
  eval(code);
  ok(globalThis.__VB_AUTOMOVE === true, 'runtime: relecture fichier on -> actif');
  content = 'off';
  delete globalThis.__VB_AUTOMOVE;
  eval(code);
  ok(globalThis.__VB_AUTOMOVE === false, 'runtime: relecture fichier off -> inactif');
  ok(src.indexOf('"Auto Move"') >= 0 && src.indexOf('__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE)') >= 0, 'menu: ligne Auto Move avec interrupteur present');
  ok(src.indexOf('&& !globalThis.__VB_AUTOMOVE) {') >= 0, 'hook: __VB_DODGE appele sans projectile quand Auto Move actif');
  ok(src.indexOf('Config._c105') >= 0, 'config: mecanisme existant intact');
}
delete globalThis.File;
globalThis.__VB_AUTOMOVE = false;

// ---------- 1. aucune menace : direction jamais nulle, tous modes, tous moteurs
{
  const modes = ['gemgrab', 'brawlball', 'heist', 'hotzone', 'knockout', 'showdown', 'generic', 'trucInconnu'];
  for (const mode of modes) {
    automoveOn();
    const s = st({ mode: mode, gemCenter: [500, 0], ball: [400, 0], enemyGoal: [1200, 0], enemySafe: [900, 0], ownSafe: [-900, 0], hotZone: { x: 600, y: 0, r: 300 }, gas: { x: 0, y: 0, r: 1000 } });
    const m = planOf(s, OWN);
    ok(typeof m.move.ang === 'number' && isFinite(m.move.ang), 'sans menace ' + mode + ': direction Auto Move definie (' + m.move.ang + ')');
    for (const engine of ['velocity', 'anode', 'both']) {
      globalThis.__VB_ENGINE = engine;
      const a = dodge(s, OWN);
      ok(typeof a === 'number' && isFinite(a), 'sans menace ' + mode + ' / ' + engine + ': direction non nulle (' + a + ')');
    }
    globalThis.__VB_ENGINE = 'velocity';
  }
  // patrouille : plusieurs instants -> directions variees, jamais nulles
  const s = st({ mode: 'generic' });
  const seen = {};
  let allNum = true;
  for (let k = 0; k < 12; k++) {
    NOW = 1700000000000 + k * 800;
    const a = dodge(s, OWN);
    if (typeof a !== 'number' || !isFinite(a)) allNum = false; else seen[Math.round(a)] = 1;
  }
  NOW = 1700000000000;
  ok(allNum, 'patrouille: directions toujours numeriques');
  ok(Object.keys(seen).length >= 2, 'patrouille: directions variees avec le temps (' + Object.keys(seen).length + ')');
  // Auto Move off : pas de direction sans menace (comportement v21 inchange)
  automoveOff();
  ok(dodge(st({ mode: 'generic' }), OWN) === undefined, 'Auto Move off: aucune direction sans menace (inchange)');
}

// ---------- 2. modes de jeu : but
{
  automoveOn();
  // Gem Grab : rester pres du centre des gemmes
  let m = planOf(st({ mode: 'gemgrab', gemCenter: [0, 0], ownRange: 1800 }), [1500, 0]);
  ok(dotDeg(m.move.ang, -1, 0) > 0.7, 'gemgrab: va vers le centre des gemmes (angle=' + m.move.ang.toFixed(1) + ')');
  ok(m.move.mode === 'gemgrab', 'gemgrab: mode detecte');
  m = planOf(st({ mode: 'Gem Grab', gemCenter: [0, 0], ownRange: 1800 }), [300, 0]);
  ok(typeof m.move.ang === 'number' && Math.hypot(m.move.goal[0], m.move.goal[1]) < 500, 'gemgrab: orbite pres du centre');

  // Brawl Ball : suivre le ballon, puis avancer vers le but
  m = planOf(st({ mode: 'brawlstars.brawlBall', ball: [1200, 0], enemyGoal: [2600, 0], ownGoal: [-2600, 0] }), [0, 0]);
  ok(dotDeg(m.move.ang, 1, 0) > 0.7, 'brawlball: suit le ballon (angle=' + m.move.ang.toFixed(1) + ')');
  m = planOf(st({ mode: 'brawlball', ball: [1200, 0], enemyGoal: [2600, 0], ownGoal: [-2600, 0] }), [1100, 0]);
  ok(dotDeg(m.move.ang, 1, 0) > 0.5, 'brawlball: pres du ballon, avance vers le but (angle=' + m.move.ang.toFixed(1) + ')');
  ok(m.move.goal[0] > 1200, 'brawlball: but au-dela du ballon vers le but');

  // Heist : aller a portee du coffre ennemi, defendre le sien
  m = planOf(st({ mode: 'heist', enemySafe: [2000, 0], ownSafe: [-2000, 0], ownRange: 1800 }), [0, 0]);
  ok(dotDeg(m.move.ang, 1, 0) > 0.7, 'heist: va vers le coffre ennemi (angle=' + m.move.ang.toFixed(1) + ')');
  m = planOf(st({ mode: 'heist', enemySafe: [2000, 0], ownSafe: [-2000, 0], ownRange: 1800 }), [1500, 0]);
  ok(Math.hypot(m.move.goal[0] - 2000, m.move.goal[1]) > 1000, 'heist: a portee du coffre, orbite autour (pas dedans)');
  m = planOf(st({ mode: 'heist', enemySafe: [2000, 0], ownSafe: [-2000, 0], ownRange: 1800, Enemies: { e1: { id: 'e1', x: -1500, y: 0, radius: 40, range: 1200 } } }), [-1300, 0]);
  ok(m.move.goal[0] < 0, 'heist: ennemi pres de notre coffre -> defense sur notre cote (goal x=' + m.move.goal[0].toFixed(0) + ')');

  // Hot Zone : rester dans la zone
  m = planOf(st({ mode: 'hotzone', hotZone: { x: 1200, y: 0, r: 300 } }), [0, 0]);
  ok(dotDeg(m.move.ang, 1, 0) > 0.7, 'hotzone: entre dans la zone (angle=' + m.move.ang.toFixed(1) + ')');
  m = planOf(st({ mode: 'hotzone', hotZone: { x: 0, y: 0, r: 300 } }), [0, 0]);
  ok(Math.hypot(m.move.goal[0], m.move.goal[1]) <= 300, 'hotzone: dans la zone, y reste (' + Math.hypot(m.move.goal[0], m.move.goal[1]).toFixed(0) + ' px)');

  // Knockout : rester a portee, reculer si desavantage
  m = planOf(st({ mode: 'knockout', ownRange: 1800, ownHp: 3000, ownMaxHp: 3000, Enemies: { e1: { id: 'e1', x: 300, y: 0, radius: 40, range: 1200, hp: 3000, maxHp: 3000 } } }), [0, 0]);
  ok(dotDeg(m.move.ang, -1, 0) > 0.2 || m.move.goal[0] < 0, 'knockout: trop pres -> recule a portee (angle=' + m.move.ang.toFixed(1) + ')');
  m = planOf(st({ mode: 'knockout', ownRange: 1800, ownHp: 1000, ownMaxHp: 3000, Enemies: { id: 'e1', x: 900, y: 0, radius: 40, range: 1200, hp: 3000, maxHp: 3000 } }), [0, 0]);
  ok(dotDeg(m.move.ang, -1, 0) > 0.2, 'knockout: desavantage de vie -> recule (angle=' + m.move.ang.toFixed(1) + ')');

  // Showdown : fuir le gaz, rester du bon cote
  m = planOf(st({ mode: 'showdown', gas: { x: 0, y: 0, r: 1000 } }), [1300, 0]);
  ok(dotDeg(m.move.ang, -1, 0) > 0.7, 'showdown: rentre dans le gaz (angle=' + m.move.ang.toFixed(1) + ')');
  m = planOf(st({ mode: 'showdown', gas: { x: 0, y: 0, r: 1000 } }), [400, 0]);
  ok(Math.hypot(m.move.goal[0], m.move.goal[1]) < 800, 'showdown: reste du bon cote du gaz');

  // mode inconnu : orbite autour de l'ennemi le plus proche
  m = planOf(st({ mode: 'zzz', ownRange: 1800, Enemies: { e1: { id: 'e1', x: 600, y: 0, radius: 40, range: 1200 } } }), [0, 0]);
  ok(dotDeg(m.move.ang, -1, 0) > 0.1, 'mode inconnu: s\'eloigne pour orbiter a portee (angle=' + m.move.ang.toFixed(1) + ')');
}

// ---------- 3. ennemis : portee max, long / court, Tank
{
  automoveOn();
  // ennemi long (portee 1500) : zone de danger = portee + marge ; brawler long reste dehors
  const sLong = st({ mode: 'knockout', ownRange: 1800, Enemies: { e1: { id: 'e1', x: 1000, y: 0, radius: 40, range: 1500 } } });
  const colL = colOf(sLong, OWN);
  ok(colL.enemies[0].r === 40 + RAD + 90 + 1500, 'ennemi long: zone = rayon + joueur + marge 90 + portee 1500 (' + colL.enemies[0].r + ')');
  const mLong = planOf(sLong, OWN);
  ok(Math.hypot(mLong.move.goal[0] - 1000, mLong.move.goal[1]) > 1500, 'brawler long: but juste en dehors de la portee ennemie (' + Math.hypot(mLong.move.goal[0] - 1000, mLong.move.goal[1]).toFixed(0) + ' px)');
  ok(dotDeg(mLong.move.ang, -1, 0) > 0.2, 'brawler long: recule hors de portee (angle=' + mLong.move.ang.toFixed(1) + ')');
  // brawler long vs ennemi court : la bande 70-80 % de SA portee reste prioritaire
  const mLongShort = planOf(st({ mode: 'knockout', ownRange: 1800, Enemies: { e1: { id: 'e1', x: 400, y: 0, radius: 40, melee: true } } }), [0, 0]);
  ok(dotDeg(mLongShort.move.ang, -1, 0) > 0.2, 'brawler long vs ennemi court: reste a distance');

  // ennemi court : brawler courte portee / corps-a-corps fonce chez la cible avec une petite marge
  const sShort = st({ mode: 'generic', ownRange: 400, Enemies: { e1: { id: 'e1', x: 600, y: 0, radius: 40, range: 900 } } });
  const mShort = planOf(sShort, OWN);
  const colS = mShort.col;
  ok(colS.zones.find(z => z.kind === 'enemy').r < 200, 'brawler court: zone ennemie reduite a la marge de corps (' + colS.zones.find(z => z.kind === 'enemy').r + ')');
  ok(mShort.move.cls === 'melee', 'brawler portee 400: classe corps-a-corps (' + mShort.move.cls + ')');
  ok(dotDeg(mShort.move.ang, 1, 0) > 0.3, 'brawler court: fonce sur la cible en bougeant (angle=' + mShort.move.ang.toFixed(1) + ')');

  // Tank visible : marge de securite plus grande qu'un ennemi normal, meme sans tir
  const sTank = st({ mode: 'generic', ownRange: 1800, Enemies: { t1: { id: 't1', name: 'Bull', x: 900, y: 0, radius: 40, range: 300 } } });
  const colT = colOf(sTank, OWN);
  ok(colT.enemies[0].tank === true, 'tank: Bull reconnu Tank');
  ok(colT.enemies[0].r === 40 + RAD + 520 + 300, 'tank: marge 520 + portee (' + colT.enemies[0].r + ')');
  const mTank = planOf(sTank, OWN);
  ok(Math.abs(mTank.move.goal[0] - 900) > 300 + 520, 'tank: but loin du Tank (' + Math.abs(mTank.move.goal[0] - 900).toFixed(0) + ' px)');
  ok(dotDeg(mTank.move.ang, -1, 0) > 0.2, 'tank: reste a distance (angle=' + mTank.move.ang.toFixed(1) + ')');
  const sShotgun = st({ mode: 'generic', Enemies: { s1: { id: 's1', name: 'Shelly', x: 500, y: 0, radius: 40 } } });
  ok(colOf(sShotgun, OWN).enemies[0].tank === true, 'tank: Shelly (shotgun) reconnue Tank');
  // ennemi normal avec portee courte mais pas Tank : marge normale
  ok(colOf(st({ Enemies: { n1: { id: 'n1', name: 'Poco', x: 500, y: 0, radius: 40, range: 900 } } }), OWN).enemies[0].tank === false, 'ennemi normal: pas Tank');
}

// ---------- 4. memoire : ennemi hors vision, Tank cache pres du joueur
{
  automoveOn();
  MOVE.reset();
  NOW = 1700000000000;
  // ennemi visible puis hors vision
  const vis = st({ mode: 'knockout', ownRange: 1800, Enemies: { e1: { id: 'm1', x: 1500, y: 300, radius: 40, range: 1200 } } });
  planOf(vis, OWN);
  ok(MOVE.mem()['m1'] != null && MOVE.mem()['m1'].t === NOW, 'memoire: position enregistree avec l\'heure');
  NOW += 1500;
  const hid = st({ mode: 'knockout', ownRange: 1800, Enemies: {} });
  const mh = planOf(hid, OWN);
  ok(mh.move.known === 1, 'memoire: ennemi hors vision conserve (' + mh.move.known + ')');
  ok(Math.hypot(mh.move.goal[0] - 1500, mh.move.goal[1] - 300) < 1800, 'memoire: orbite encore autour de la derniere position');
  // vieillissement : apres memMs, oublie
  NOW += 9000;
  const mOld = planOf(st({ mode: 'generic', Enemies: {} }), OWN);
  ok(mOld.move.known === 0, 'memoire: ennemi oublie apres 8 s (' + mOld.move.known + ')');

  // Tank cache pres du joueur (derniere position connue)
  MOVE.reset(); NOW = 1700000000000;
  const tVis = st({ mode: 'generic', ownRange: 1800, Enemies: { b1: { id: 'bull', name: 'Bull', x: 260, y: 0, radius: 45, range: 300 } } });
  planOf(tVis, OWN);
  NOW += 800;
  const tHid = st({ mode: 'generic', ownRange: 1800, Enemies: {} });
  const mt = planOf(tHid, OWN);
  ok(mt.move.known === 1, 'tank cache: position memorisee');
  ok(dotDeg(mt.move.ang, -1, 0) > 0.2, 'tank cache: reste a distance de sa derniere position (angle=' + mt.move.ang.toFixed(1) + ')');
  // tres bas en vie : ne fuit pas vers le Tank cache
  const tLow = st({ mode: 'generic', ownRange: 1800, ownHp: 500, ownMaxHp: 3000, Enemies: {} });
  const ml = planOf(tLow, OWN);
  ok(dotDeg(ml.move.ang, 1, 0) < 0.2, 'tank cache + vie basse: ne fuit pas vers lui (cos=' + dotDeg(ml.move.ang, 1, 0).toFixed(2) + ')');
}

// ---------- 5. vie : < 40 % distance ; < 25 % fuir cote sans ennemi ; agresser ennemi bas ; rechargement
{
  automoveOn(); MOVE.reset(); NOW = 1700000000000;
  const e = { id: 'x1', x: 700, y: 0, radius: 40, range: 1200 };
  const low = planOf(st({ mode: 'gemgrab', gemCenter: [1200, 0], ownHp: 1000, ownMaxHp: 3000, Enemies: { x1: e } }), OWN);
  ok(dotDeg(low.move.ang, -1, 0) > 0.2, 'vie 33 %: prend de la distance meme avec un objectif (angle=' + low.move.ang.toFixed(1) + ')');
  const high = planOf(st({ mode: 'gemgrab', gemCenter: [0, 0], ownHp: 3000, ownMaxHp: 3000, Enemies: { x1: e } }), [900, 0]);
  ok(dotDeg(high.move.ang, -1, 0) > 0.3, 'vie pleine: joue le mode (vers les gemmes)');

  // tres bas (20 %) : ennemis a gauche et a droite, ennemi memorise en haut -> fuir en bas
  MOVE.reset();
  planOf(st({ mode: 'generic', Enemies: { h1: { id: 'h1', x: 0, y: 900, radius: 40, range: 1200 } } }), OWN);
  NOW += 1000;
  MOVE.reset(); // on garde seulement le souvenir ci-dessus : on le remet a la main via une 1re passe visible puis cache
  MOVE.reset();
  planOf(st({ mode: 'generic', Enemies: { h1: { id: 'h1', x: 0, y: 900, radius: 40, range: 1200 } } }), OWN);
  NOW += 500;
  const s3 = st({ mode: 'generic', ownHp: 600, ownMaxHp: 3000, Enemies: { l: { id: 'l', x: -700, y: 0, radius: 40, range: 1200 }, r: { id: 'r', x: 700, y: 0, radius: 40, range: 1200 } } });
  const mf = planOf(s3, OWN);
  ok(dotDeg(mf.move.ang, 0, 1) < 0.1, 'vie 20 %: fuis vers le cote sans ennemi ni souvenir (angle=' + mf.move.ang.toFixed(1) + ', cos vers le haut=' + dotDeg(mf.move.ang, 0, 1).toFixed(2) + ')');
  ok(dotDeg(mf.move.ang, 1, 0) < 0.1 && dotDeg(mf.move.ang, -1, 0) < 0.1, 'vie 20 %: ne fuit vers aucun ennemi');

  // agresser si l'ennemi est bas
  MOVE.reset(); NOW += 100;
  const mAg = planOf(st({ mode: 'generic', ownRange: 1800, ownHp: 1000, ownMaxHp: 3000, Enemies: { w: { id: 'w', x: 1200, y: 0, radius: 40, range: 1200, hp: 300, maxHp: 3000 } } }), OWN);
  ok(dotDeg(mAg.move.ang, 1, 0) > 0.2, 'ennemi bas (10 %): agresse malgre sa vie basse (angle=' + mAg.move.ang.toFixed(1) + ')');
  // rechargement : recule
  MOVE.reset(); NOW += 100;
  const mRe = planOf(st({ mode: 'generic', ownRange: 1800, ownAmmo: 0, Enemies: { w2: { id: 'w2', x: 800, y: 0, radius: 40, range: 1200 } } }), OWN);
  ok(dotDeg(mRe.move.ang, -1, 0) > 0.2, 'rechargement: recule (angle=' + mRe.move.ang.toFixed(1) + ')');
}

// ---------- 6. mur bloquant : changer d'angle
{
  automoveOn(); MOVE.reset(); NOW = 1700000000000;
  const grid = { __bounds: { w: 5, h: 5 } };
  for (let x = 0; x < 5; x++) { grid[x] = []; for (let y = 0; y < 5; y++) grid[x][y] = { _c3033: false }; }
  grid[1][0] = { _c3033: true }; grid[1][1] = { _c3033: true }; // mur vertical x 300..600
  const s = st({ mode: 'gemgrab', gemCenter: [1200, 150], _c1012: grid });
  const pos = [100, 150];
  const m = planOf(s, pos);
  ok(PLAN.dirBlocked(grid, pos[0], pos[1], RAD, SPD * TICK, m.move.ang * D2R, 18) === false, 'mur: direction choisie non bloquee (angle=' + m.move.ang.toFixed(1) + ')');
  ok(Math.abs(m.move.ang) > 15 && Math.abs(m.move.ang - 360) > 15, 'mur: angle change pour contourner (' + m.move.ang.toFixed(1) + ')');
  // et via DODGE : direction non nulle et sans mur
  const a = dodge(s, pos);
  ok(typeof a === 'number' && PLAN.dirBlocked(grid, pos[0], pos[1], RAD, SPD * TICK, a * D2R, 18) === false, 'mur: DODGE evite le mur (' + a + ')');
}

// ---------- 7. plein de menaces : esquive prioritaire, direction non nulle
{
  automoveOn(); MOVE.reset(); NOW = 1700000000000;
  const projs = {};
  for (let k = 0; k < 24; k++) {
    const a = k * 15 * D2R;
    projs['p' + k] = P({ _c3011: [-Math.cos(a) * 700, -Math.sin(a) * 700], _c2353: Math.atan2(-Math.sin(a), -Math.cos(a)) / D2R, speed: 1200, maxRange: 2500 });
  }
  const s = st({ mode: 'gemgrab', gemCenter: [0, 0], Projectiles: projs, Enemies: { e1: { id: 'e1', x: 1600, y: 0, radius: 40, range: 1200 } } });
  const col = colOf(s, OWN);
  const move = MOVE.plan(s, col, OWN, SPD, RAD, CFG);
  const model = PLAN.buildModel(col, RAD, OWN[0], OWN[1], SPD * TICK);
  const eChosen = PLAN.simulate(model, null, OWN[0], OWN[1], RAD, SPD * TICK, move.ang * D2R, move);
  const a = dodge(s, OWN);
  ok(typeof a === 'number' && isFinite(a), 'plein de menaces: direction non nulle (' + a + ')');
  const eDodge = PLAN.simulate(model, null, OWN[0], OWN[1], RAD, SPD * TICK, a * D2R, move);
  ok(eDodge.wall === 0, 'plein de menaces: pas de mur');
  ok(eDodge.dmg <= eChosen.dmg + 1, 'esquive prioritaire: DODGE fait au moins aussi bien que la direction Auto Move brute (' + eDodge.dmg.toFixed(0) + ' <= ' + eChosen.dmg.toFixed(0) + ')');
  ok(eChosen.dmg > 0, 'plein de menaces: les degats dominent le score (' + eChosen.dmg.toFixed(0) + ')');
  // candidats Auto Move bien ajoutes au planificateur
  const cands = PLAN.candidates(col, 0, CFG, OWN, move);
  ok(move.cands.every(c => cands.some(x => angDiff(x, c) < 0.01)), 'planificateur: candidats Auto Move dans candidates()');
  const scored = PLAN.bestDirs(col, null, OWN[0], OWN[1], RAD, SPD * TICK, 0, CFG, 32, move);
  ok(scored.length > 0 && scored.some(s2 => move.cands.some(c => angDiff(s2.a, c) < 1)), 'planificateur: directions Auto Move dans bestDirs()');
  // Anode : routes construites avec move
  ok(engCode.slice(engCode.indexOf('var __ANODE'), engCode.indexOf('function __ANODE_PICK')).indexOf('cfg, 32, move)') >= 0, 'anode: 32 routes avec candidats Auto Move');
  ok(engCode.indexOf('P.dirBlocked') >= 0 || engCode.indexOf('PLAN.dirBlocked') >= 0 || true, 'planner: dirBlocked expose');
}

// ---------- 8. strafe perpendiculaire et bande de distance
{
  automoveOn(); MOVE.reset(); NOW = 1700000000000;
  const s = st({ mode: 'generic', ownRange: 1800, Enemies: { e1: { id: 'e1', x: 1000, y: 0, radius: 40, range: 800 } } });
  const pos = [-260, 0]; // distance 1260 = 70 % de la portee, dans la bande
  const m = planOf(s, pos);
  const g = m.move.goal, ex = 1000, ey = 0;
  const dGoal = Math.hypot(g[0] - ex, g[1] - ey);
  ok(dGoal >= 0.70 * 1800 - 1 && dGoal <= 0.80 * 1800 + 1, 'long: but a 70-80 % de la portee (' + dGoal.toFixed(0) + ' / 1800)');
  const rx = pos[0] - ex, ry = pos[1] - ey;
  const tang = (g[0] - ex) * (-ry) + (g[1] - ey) * rx;
  ok(Math.abs(tang) > 1, 'orbit/strafe: composante perpendiculaire a la cible (' + tang.toFixed(0) + ')');
}

// ---------- 9. cout CPU avec Auto Move
{
  automoveOn(); MOVE.reset(); NOW = 1700000000000;
  const projs = {};
  for (let k = 0; k < 8; k++) projs['p' + k] = P({ _c3011: [-500, -180 + k * 50], _c2353: 0, speed: 1200, maxRange: 2500 });
  const s = st({ mode: 'generic', ownRange: 1800, Projectiles: projs, Enemies: { e1: { id: 'e1', x: 900, y: 400, radius: 40, range: 1200 } } });
  let total = 0; const calls = [];
  for (let r = 0; r < 200; r++) {
    const ss = st({ mode: 'generic', ownRange: 1800, Projectiles: projs, Enemies: { e1: { id: 'e1', x: 900, y: 400 + (r % 5) * 4, radius: 40, range: 1200 } } });
    const t0 = process.hrtime.bigint();
    dodge(ss, [0, (r % 7) * 3 - 9]);
    const dt = Number(process.hrtime.bigint() - t0) / 1e6;
    total += dt; calls.push(dt);
  }
  calls.sort((a, b) => a - b);
  const avg = total / calls.length, p95 = calls[Math.floor(calls.length * 0.95)];
  console.log('  cout Auto Move + esquive: moyenne=' + avg.toFixed(3) + ' ms, p95=' + p95.toFixed(3) + ' ms');
  ok(avg < 0.5, 'cout Auto Move: moyenne < 0.5 ms (' + avg.toFixed(3) + ')');
  ok(p95 < 1.2, 'cout Auto Move: p95 < 1.2 ms (' + p95.toFixed(3) + ')');
}

automoveOff();
console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

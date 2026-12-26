// Tests v24 : journal de debug, Auto Move appele avec 0 projectile, direction finale non nulle,
// portees (joueur / ennemi / apprises des tirs), distance maintenue face a un ennemi qui avance.
// JS extrait de l'APK, scenarios synthetiques. Usage : node test_v24.js <fichier_js>
const fs = require('fs');
let NOW = 1700000000000;
Date.now = () => NOW;
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const mark = '// ===== Velocity Brawl v24 : moteur de dodge';
const i = src.indexOf(mark);
if (i < 0) throw new Error('bloc moteur v24 introuvable');
const engCode = src.slice(i);

// faux fichier (File du jeu) : enregistre le contenu ecrit
globalThis.__FILES = {};
globalThis.File = class { constructor(p, m) { this.p = p; this.m = m; this.t = ''; } write(t) { this.t = String(t) + this.t; } flush() {} close() { globalThis.__FILES[this.p] = this.t; } };
globalThis.__VB_AUTO_PATH = () => 'C:/test/save/vb_automove.txt';
globalThis.__VB_ENGINE = 'velocity';
globalThis.__VB_AUTOMOVE = true;
new Function(engCode + '\n//# sourceURL=engine_v24.js')();
const T = globalThis.__VB_TEST;
const ENG = T.ENG, PLAN = T.PLAN, MOVE = T.MOVE;
const D2R = Math.PI / 180, TICK = 1 / 30;
const OWN = [0, 0], SPD = 800, RAD = 40;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };

let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } }
function dotDeg(a, dx, dy) { return Math.cos(a * D2R) * dx + Math.sin(a * D2R) * dy; }
function st(props) {
  const s = Object.assign({ _c2984: 0, Projectiles: {}, _c1012: null }, props || {});
  s.Projectiles = s.Projectiles || {};
  return s;
}
function dodge(s, pos, spd, rad, cfg) { return T.DODGE(s, null, null, pos || OWN, spd || SPD, rad || RAD, cfg || CFG); }

// ---------- 1. journal de debug
{
  const s = st({ mode: 'gemgrab', ownRange: 1800, Players: { p2: { id: 'e9', x: 900, y: 0, hp: 3000, maxHp: 3000, team: 2, range: 1200 } } });
  MOVE.reset(); NOW = 1700000000000;
  const a = dodge(s, [0, 0]);
  globalThis.__VB_HOOKDBG = { calls: 77, pCnt: 0, ownOk: true, gate: true, picked: a, shouldDodge: true, applied: a };
  const txt = T.DBG(s, [0, 0], SPD, RAD, a, a);
  ok(/AutoMove=ON/.test(txt), 'journal: Auto Move actif note');
  ok(/moteur=velocity/.test(txt), 'journal: moteur note');
  ok(/hook: appels=77 projectiles=0 ownOk=true gate=true/.test(txt), 'journal: etat du hook note (appels, 0 projectile, ownOk, gate)');
  ok(/ennemis lus=1/.test(txt) && /sources=Players:1/.test(txt), 'journal: nombre d\'ennemis lus + source (' + (txt.match(/ennemis lus=[^\n]*/) || [''])[0] + ')');
  ok(/ - e9 pos=900,0 d=900 portee=1200 \(range\)/.test(txt), 'journal: ennemi (id, position, distance, portee, champ)');
  ok(/champs: [^\n]*hp/.test(txt), 'journal: noms des champs de l\'objet ennemi');
  ok(/mode=gemgrab/.test(txt) && /portee jouee=1800 \(state\.ownRange\)/.test(txt), 'journal: mode + portee du brawler joue');
  ok(/Auto Move: direction=/.test(txt), 'journal: direction Auto Move calculee');
  ok(/applique=/.test(txt), 'journal: direction appliquee');
  ok(/champs state \(\d+\): /.test(txt) && /Players/.test(txt), 'journal: noms des champs de state');
  ok(globalThis.__FILES['C:/test/save/vb_automove_debug.txt'] === txt, 'journal: ecrit dans save/vb_automove_debug.txt');
  ok(globalThis.__DEBUG_TEXT !== undefined || globalThis.__VB_DEBUG_TEXT === txt, 'journal: texte aussi en memoire (__VB_DEBUG_TEXT)');
  // aucune valeur secrete dans le journal (noms seulement)
  const sSec = st({ ownRange: 1800, Players: { p2: { x: 900, y: 0, hp: 100, team: 2 } }, secretField: { secretValue: 987654321, value: 'NE_PAS_ECRIRE' } });
  const txt2 = T.DBG(sSec, [0, 0], SPD, RAD, 0, 0);
  ok(!/987654321|NE_PAS_ECRIRE/.test(txt2), 'journal: noms de champs seulement (aucune valeur secrete)');
  // Auto Move off : journal ecrit quand meme
  globalThis.__VB_AUTOMOVE = false;
  const aOff = dodge(st({ ownRange: 1800, Enemies: { e1: { x: 900, y: 0, range: 600 } } }), [0, 0]);
  const txt3 = T.DBG(st({ ownRange: 1800 }), [0, 0], SPD, RAD, aOff, undefined);
  ok(/AutoMove=OFF/.test(txt3), 'journal: Auto Move inactif note');
  ok(/champs state/.test(txt3), 'journal: champs state presents meme Auto Move off');
  globalThis.__VB_AUTOMOVE = true;
  // aucun ennemi trouve : listes lues + champs state
  const s4z = st({ ownRange: 1800, Maden: { a: { x: 5, y: 5 } } });
  dodge(s4z, [0, 0]);
  const txt4 = T.DBG(s4z, [0, 0], SPD, RAD, 0, 0);
  ok(/ennemis lus=0/.test(txt4) && /champs state/.test(txt4) && /Maden/.test(txt4), 'journal: 0 ennemi -> champs state listes');
}

// ---------- 2. Auto Move appele avec 0 projectile (direction finale non nulle)
{
  for (const engine of ['velocity', 'anode', 'both']) {
    globalThis.__VB_ENGINE = engine;
    for (const props of [
      { mode: 'generic', ownRange: 1800 },
      { mode: 'generic', ownRange: 1800, Enemies: { e1: { x: 900, y: 0, range: 600 } } },
      { mode: 'gemgrab', ownRange: 1800, gemCenter: [1200, 0], Enemies: { e1: { x: 1300, y: 900, range: 600 } } }
    ]) {
      MOVE.reset(); NOW += 100;
      const s = st(props);
      ok(Object.keys(s.Projectiles).length === 0, '0 projectile: etat sans projectile');
      const a = dodge(s, [0, 0]);
      ok(typeof a === 'number' && isFinite(a), 'Auto Move appele avec 0 projectile / ' + engine + ' -> direction non nulle (' + a + ')');
    }
  }
  globalThis.__VB_ENGINE = 'velocity';
  // direction jamais nulle : ennemi sur le joueur, positions extremes, 50 angles
  let nan = 0, nuls = 0;
  for (let k = 0; k < 50; k++) {
    MOVE.reset(); NOW += 40;
    const ang = k * 7.3, d = k % 3 === 0 ? 0 : (k % 3 === 1 ? 80 : 4000);
    const s = st({ mode: 'generic', ownRange: 1800, Enemies: { e1: { x: Math.cos(ang) * d, y: Math.sin(ang) * d, range: k % 2 ? 900 : 0 } } });
    const a = dodge(s, [0, 0]);
    if (typeof a !== 'number' || !isFinite(a)) nan++;
    if (a === null || a === undefined) nuls++;
  }
  ok(nan === 0 && nuls === 0, 'direction finale toujours definie (50 cas : NaN=' + nan + ', nuls=' + nuls + ')');
}

// ---------- 3. distance maintenue face a un ennemi qui avance (grande portee)
{
  function chase(ownRange, eRange, eName, eSpeed, extra) {
    MOVE.reset(); NOW = 1700000000000;
    const enemy = { x: 2000, y: 0 };
    const px = [0, 0];
    let minD = 1e9, last = [];
    for (let step = 0; step < 120; step++) {
      NOW += 33;
      const e = Object.assign({ id: 'e1', x: enemy.x, y: enemy.y, radius: 40 }, eRange > 0 ? { range: eRange } : {}, eName ? { name: eName } : {});
      const s = st(Object.assign({ mode: 'generic', ownRange: ownRange, Enemies: { e1: e } }, extra || {}));
      const a = dodge(s, px, SPD, RAD, CFG);
      px[0] += Math.cos(a * D2R) * SPD * TICK; px[1] += Math.sin(a * D2R) * SPD * TICK;
      const dx = px[0] - enemy.x, dy = px[1] - enemy.y, dd = Math.hypot(dx, dy) || 1;
      if (dd > 60) { enemy.x += dx / dd * eSpeed * TICK; enemy.y += dy / dd * eSpeed * TICK; }
      const d = Math.hypot(px[0] - enemy.x, py0() - enemy.y);
      if (step >= 15 && d < minD) minD = d;
      if (step >= 90) last.push(d);
    }
    function py0() { return px[1]; }
    return { minD: minD, final: last.reduce((a, b) => a + b, 0) / last.length };
  }
  // portee connue : bande 70-82 % de la portee du joueur
  for (const er of [300, 600, 900, 1200]) {
    const q = chase(1800, er, null, 300);
    ok(q.minD >= 0.68 * 1800, 'distance: ennemi portee ' + er + ' qui approche -> jamais colle (min ' + q.minD.toFixed(0) + ')');
    ok(q.final >= 0.69 * 1800 && q.final <= 0.83 * 1800, 'distance: finale dans la bande 70-80 % (portee ' + er + ' -> ' + q.final.toFixed(0) + ' = ' + (q.final / 1800 * 100).toFixed(1) + ' %)');
  }
  // portee ennemie inconnue : marge de securite plus grande (88 %, bande 78-92 %)
  const qU = chase(1800, 0, null, 300);
  ok(qU.minD >= 0.75 * 1800, 'distance: ennemi a portee inconnue qui approche -> jamais sous 75 % (min ' + qU.minD.toFixed(0) + ')');
  ok(qU.final >= 0.78 * 1800 && qU.final <= 0.94 * 1800, 'distance: ennemi a portee inconnue -> bande de securite 78-92 % (' + qU.final.toFixed(0) + ' = ' + (qU.final / 1800 * 100).toFixed(1) + ' %)');
  // ennemi longue portee (2200 > notre portee 1800) : on recule hors de sa portee
  MOVE.reset(); NOW = 1700000000000;
  {
    const px = [0, 0], enemy = { x: 2300, y: 0 };
    let last = [];
    for (let step = 0; step < 100; step++) {
      NOW += 33;
      const s = st({ mode: 'generic', ownRange: 1800, Enemies: { e1: { id: 'e1', x: enemy.x, y: enemy.y, radius: 40, range: 2200 } } });
      const a = dodge(s, px);
      px[0] += Math.cos(a * D2R) * SPD * TICK; px[1] += Math.sin(a * D2R) * SPD * TICK;
      const dx = px[0] - enemy.x, dy = px[1] - enemy.y, dd = Math.hypot(dx, dy) || 1;
      enemy.x += dx / dd * 300 * TICK; enemy.y += dy / dd * 300 * TICK;
      if (step >= 80) last.push(Math.hypot(px[0] - enemy.x, px[1] - enemy.y));
    }
    const fin = last.reduce((a, b) => a + b, 0) / last.length;
    ok(fin > 2200, 'distance: ennemi de grande portee (2200) qui avance -> recule hors de sa portee (' + fin.toFixed(0) + ')');
  }
  // ennemi bas en vie : on n'avance pas vers lui pour attaquer
  {
    MOVE.reset(); NOW += 100;
    const s = st({ mode: 'generic', ownRange: 1800, Enemies: { e1: { id: 'e1', x: 1350, y: 0, radius: 40, range: 600, hp: 500, maxHp: 3000 } } });
    const a = dodge(s, [0, 0]);
    ok(typeof a === 'number' && dotDeg(a, 1, 0) <= 0.35, 'ennemi bas en vie a distance: ne pousse pas vers lui (cos=' + (typeof a === 'number' ? dotDeg(a, 1, 0).toFixed(2) : a) + ')');
    MOVE.reset(); NOW += 100;
    const s2 = st({ mode: 'generic', ownRange: 1800, Enemies: { e1: { id: 'e1', x: 500, y: 0, radius: 40, range: 600, hp: 500, maxHp: 3000 } } });
    const a2 = dodge(s2, [0, 0]);
    ok(typeof a2 === 'number' && dotDeg(a2, 1, 0) < -0.2, 'ennemi bas en vie trop proche: recule (cos=' + (typeof a2 === 'number' ? dotDeg(a2, 1, 0).toFixed(2) : a2) + ')');
  }
}

// ---------- 4. portees lues / apprises
{
  // portee du joueur deduite de son propre tir (maxRange)
  const proj = { _c3011: [0, 0], _c2353: 180 * D2R, speed: 2000, maxRange: 2000, _c2932: NOW, _c3007: 0, _c2047: 25, damage: 1000, _c3028: false, _c3029: 0, _c3016: null, _c3014: true, _c3025: false, _c3006: false, _c3026: 0, _c3027: 0, owner: 'me' };
  const s = st({ mode: 'generic', _c2892: 'me', Projectiles: { p1: proj }, Enemies: { e1: { id: 'e1', x: 1200, y: 900, radius: 40 } } });
  const col = ENG.collectAll(s, null, [0, 0], RAD, CFG);
  ok(s.__vbOwnRange === 2000, 'portee joueur: apprise du tir joueur (maxRange 2000) -> ' + s.__vbOwnRange);
  MOVE.reset(); NOW += 100;
  const plan = MOVE.plan(s, col, [0, 0], SPD, RAD, CFG);
  ok(plan.orng === 2000 && /tir/.test(plan.orngSrc), 'portee joueur: plan utilise 2000 (' + plan.orng + ', ' + plan.orngSrc + ')');
  ok(plan.dbgT && plan.dbgT.want >= 0.87 * 2000 && plan.dbgT.want <= 0.89 * 2000, 'portee ennemie inconnue: cible 88 % de 2000 (' + (plan.dbgT ? plan.dbgT.want : '?') + ')');
  // portee d'un ennemi apprise de son tir
  const eProj = Object.assign({}, proj, { owner: 'enn', _c3011: [1500, 0], _c2353: 180 * D2R });
  const s2 = st({ mode: 'generic', ownRange: 1800, _c2892: 'me', Projectiles: { q1: eProj }, Enemies: { e1: { id: 'e1', x: 1500, y: 0, radius: 40 } } });
  const col2 = ENG.collectAll(s2, null, [0, 0], RAD, CFG);
  ok(col2.enemies.length === 1 && col2.enemies[0].range === 2000 && /tir/.test(col2.enemies[0].rngSrc), 'portee ennemi: apprise de son tir (maxRange 2000) -> ' + (col2.enemies[0] ? col2.enemies[0].range + ' ' + col2.enemies[0].rngSrc : '?'));
  // portee ennemie lue dans un champ
  const col3 = ENG.collectAll(st({ mode: 'generic', ownRange: 1800, Enemies: { e1: { id: 'e1', x: 1500, y: 0, maxRange: 2400 } } }), null, [0, 0], RAD, CFG);
  ok(col3.enemies[0].range === 2400 && col3.enemies[0].rngSrc === 'maxRange', 'portee ennemi: champ maxRange lu');
  // ennemis trouves par scan generique (liste inconnue) + filtre equipe
  const s4 = st({ mode: 'generic', ownRange: 1800, ownTeam: 1, BattlePlayers: { a: { x: 900, y: 0, hp: 1000, maxHp: 3000, team: 1 }, b: { x: 1400, y: 0, hp: 1000, maxHp: 3000, team: 2 } } });
  const col4 = ENG.collectAll(s4, null, [0, 0], RAD, CFG);
  ok(col4.enemies.length === 1 && col4.enemies[0].x === 1400, 'ennemis: liste inconnue de state lue (scan generique) + equipe du joueur exclue (' + col4.enemies.map(e => e.x).join(',') + ')');
  ok(/state\.BattlePlayers:1/.test(col4.enemySrc), 'ennemis: source notee dans le journal (' + col4.enemySrc + ')');
  // les dangers du decor ne sont pas pris pour des ennemis
  const col5 = ENG.collectAll(st({ mode: 'generic', ownRange: 1800, Trains: { t0: { name: 'Train', x: 700, y: 0, r: 150 } }, Decor: { d0: { name: 'Cactus', x: 400, y: 0 } } }), null, [0, 0], RAD, CFG);
  ok(col5.enemies.length === 0, 'ennemis: aucun faux ennemi depuis Trains / Decor (' + col5.enemies.length + ')');
}

// ---------- 5. non-regression rapide : bande 70-80 % avec portee ennemie 1500
{
  MOVE.reset(); NOW = 1700000000000;
  const px = [0, 0], enemy = { x: 2200, y: 0 }; let last = [];
  for (let step = 0; step < 160; step++) {
    NOW += 33;
    const s = st({ mode: 'generic', ownRange: 1800, Enemies: { e1: { id: 'e1', x: enemy.x, y: enemy.y, radius: 40, range: 1500 } } });
    const a = dodge(s, px);
    px[0] += Math.cos(a * D2R) * SPD * TICK; px[1] += Math.sin(a * D2R) * SPD * TICK;
    if (step >= 140) last.push(Math.hypot(px[0] - enemy.x, px[1] - enemy.y));
  }
  const fin = last.reduce((a, b) => a + b, 0) / last.length;
  ok(fin > 1500, 'ennemi long (1500): reste hors de sa portee (' + fin.toFixed(0) + ')');
  // Gem Grab, ennemi sur les gemmes : ne se rapproche jamais
  MOVE.reset(); NOW = 1700000000000;
  const p2 = [0, 0]; let minD = 1e9,
    tail = [];
  for (let step = 0; step < 80; step++) {
    NOW += 33;
    const s = st({ mode: 'gemgrab', ownRange: 1800, gemCenter: [900, 0], Enemies: { e1: { id: 'e1', x: 900, y: 0, radius: 40, range: 600 } } });
    const a = dodge(s, p2);
    p2[0] += Math.cos(a * D2R) * SPD * TICK; p2[1] += Math.sin(a * D2R) * SPD * TICK;
    const d = Math.hypot(p2[0] - 900, p2[1]);
    if (d < minD) minD = d;
    if (step >= 70) tail.push(d);
  }
  ok(minD >= 890, 'gemgrab, ennemi sur les gemmes: ne se rapproche jamais (min ' + minD.toFixed(0) + ')');
  const fin2 = tail.reduce((a, b) => a + b, 0) / tail.length;
  ok(fin2 >= 0.70 * 1800 && fin2 <= 0.85 * 1800, 'gemgrab: garde la bande meme sur l\'objectif (' + fin2.toFixed(0) + ')');
}

// ---------- 6. cout CPU
{
  globalThis.__VB_AUTOMOVE = true; globalThis.__VB_ENGINE = 'velocity'; MOVE.reset(); NOW = 1700000000000;
  const projs = {};
  for (let k = 0; k < 8; k++) {
    projs['p' + k] = Object.assign({
      _c3011: [-500, -180 + k * 50], _c2353: 0, speed: 1200, maxRange: 2500, _c2932: 1700000000000, _c3007: 0,
      _c2047: 25, damage: 1000, _c3028: false, _c3029: 0, _c3016: null, _c3014: true, _c3025: false, _c3006: false, _c3026: 0, _c3027: 0
    });
  }
  let total = 0; const calls = [];
  for (let r = 0; r < 200; r++) {
    const ss = st({ mode: 'generic', ownRange: 1800, Projectiles: projs,
      Enemies: { e1: { id: 'e1', x: 900, y: 400 + (r % 5) * 4, radius: 40, range: 1200 } },
      Trains: [{ name: 'Train', x: 300, y: -600, r: 150, vx: 0, vy: 500 }] });
    const t0 = process.hrtime.bigint();
    dodge(ss, [0, (r % 7) * 3 - 9]);
    const dt = Number(process.hrtime.bigint() - t0) / 1e6;
    total += dt; calls.push(dt);
  }
  calls.sort((a, b) => a - b);
  const avg = total / calls.length, p95 = calls[Math.floor(calls.length * 0.95)];
  console.log('  cout Auto Move + esquive + train: moyenne=' + avg.toFixed(3) + ' ms, p95=' + p95.toFixed(3) + ' ms');
  ok(avg < 0.6, 'cout: moyenne < 0.6 ms (' + avg.toFixed(3) + ')');
  globalThis.__VB_AUTOMOVE = false;
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

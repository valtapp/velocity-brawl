// Tests Auto Dodge v37 (ameliorations d'esquive reprises de work_autododge/engine_v35.js dans js/engine_v37.js).
// Scenarios : roquettes Brock, spray du super de Brock, convergence Nani, rafales,
// couloir entre deux flux de balles, zone au sol persistante, mur (occlusion + explosion roquette),
// zone ennemie adoucie, hysteresis anti-tremblement, simulation sans allocation.
// Usage : node test_autododge_v37.js [js/engine_v37.js]
const fs = require('fs');
const path = require('path');
let NOW = 1700000000000;
Date.now = () => NOW;

// mocks minimaux pour charger le moteur seul
globalThis.__FILES = {};
globalThis.File = class { constructor(p) { this.p = p; } readText() { return ''; } readBytes() { return ''; } write() {} flush() {} close() {} };
globalThis.Config = { configPath: 'C:/test/save/configp.config' };
globalThis.__VB_AUTOMOVE = false;
globalThis.__VB_AUTODODGE = true;
const _epath = process.argv[2] || path.join(__dirname, 'js', 'engine_v37.js');
let _esrc = fs.readFileSync(_epath, 'utf8').replace(/\r\n/g, '\n');
const _em = _esrc.match(/\/\/ ===== Velocity Brawl v(?:3[789]|4[0-9]|5[0-9]) : moteur de dodge/);
if (_em && _em.index > 0) _esrc = _esrc.slice(_em.index); // JS assemble : on charge le bloc moteur
new Function(_esrc)();

const T = globalThis.__VB_TEST, E = T.ENG, P = T.PLAN;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
const OWN = [1500, 1500], RAD = 40, SPD = 800, STEP = SPD * E.TICK;
const D2R = Math.PI / 180;
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

function makeGrid(w, h, blocked) {
  const g = { __bounds: { w: w, h: h } };
  for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; }
  for (const t of blocked || []) g[t[0]][t[1]]._c3033 = true;
  return g;
}
function mkState(props) {
  return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, Players: {}, _c1012: null, mapCenter: [1500, 1500] }, props || {});
}
function proj(x, y, headingDeg, speed, maxRange, opts) {
  return Object.assign({
    speed: speed, maxRange: maxRange, owner: 'e1',
    _c3011: [x, y], _c2353: headingDeg, _c2932: NOW,
    _c2047: 30, damage: 1000
  }, opts || {});
}
function collect(state, own) { return E.collectAll(state, null, own || OWN, RAD, CFG); }
function evalDir(col, grid, own, angDeg, move) {
  const flat = grid ? P.getFlat(grid) : null;
  const model = P.buildModel(col, RAD, own[0], own[1], STEP);
  const s = P.simulate(model, flat, own[0], own[1], RAD, STEP, angDeg * D2R, move || null);
  return { wall: s.wall, hits: s.hits, clear: s.clear, dmg: s.dmg, coneT: s.coneT };
}
function best(col, grid, own, refAng, prevAng, move) {
  return P.bestDirs(col, grid || makeGrid(20, 20), own[0], own[1], RAD, STEP, refAng || 0, CFG, 32, move || null, prevAng);
}
function lateral(angDeg, axisDeg) {
  const d = ((angDeg - axisDeg) % 360 + 360) % 360;
  return Math.abs(Math.sin(d * D2R));
}
function angDiff(a, b) { return Math.abs(((a - b + 540) % 360) - 180); }

// ---------- 1. une roquette de Brock : zone d'explosion + esquive laterale ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // roquette qui part de (2400,1500) vers la gauche, passe sur le joueur
  const st = mkState({ _c1012: g, Projectiles: { r1: proj(2400, 1500, 180, 1800, 2400, { owner: 'brock', damage: 1400, _c2047: 30, _c3029: 180 }) } });
  const col = collect(st);
  ok(col.items.length === 1, 'Brock: roquette detectee');
  let hasBlast = false, hasImpact = false;
  for (const z of col.zones) {
    if (z.kind === 'blast' && Math.abs(z.x - 1500) < 30 && Math.abs(z.y - 1500) < 30) hasBlast = true;
    if (z.kind === 'impact') hasImpact = true;
  }
  ok(hasBlast, 'Brock: zone d explosion au point de passage pres du joueur');
  ok(hasImpact, 'Brock: zone d explosion en fin de trajectoire');
  const bd = best(col, g, OWN, 0);
  const bestE = bd[0].e;
  const stay = evalDir(col, g, OWN, 0);
  ok(stay.dmg > 0, 'Brock: rester dans l axe de la roquette coute des degats (' + stay.dmg.toFixed(0) + ')');
  ok(bestE.dmg < stay.dmg * 0.05 + 1, 'Brock: la direction choisie reduit fortement les degats (' + bestE.dmg.toFixed(0) + ' vs ' + stay.dmg.toFixed(0) + ')');
  ok(lateral(bd[0].a, 0) > 0.6, 'Brock: esquive laterale par rapport a l axe de la roquette (angle ' + bd[0].a.toFixed(1) + ')');
}

// ---------- 2. spray du super de Brock : plusieurs roquettes en eventail ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const Pj = {};
  // 7 roquettes du super, depart (400,y) vers la droite, couloir de y=1200 a 1800
  for (let i = 0; i < 7; i++) {
    Pj['spray' + i] = proj(400, 1200 + i * 100, 0, 2000, 2600, { owner: 'brock', damage: 1000, _c2047: 30, _c3029: 180 });
  }
  const st = mkState({ _c1012: g, Projectiles: Pj });
  const col = collect(st);
  ok(col.items.length === 7, 'Spray Brock: 7 roquettes detectees (' + col.items.length + ')');
  const bd = best(col, g, OWN, 0);
  const stay = evalDir(col, g, OWN, 0);
  const bestE = bd[0].e;
  ok(stay.dmg > 500, 'Spray Brock: rester dans le spray coute cher (' + stay.dmg.toFixed(0) + ')');
  ok(bestE.dmg < stay.dmg * 0.25, 'Spray Brock: sortie du spray (' + bestE.dmg.toFixed(0) + ' vs ' + stay.dmg.toFixed(0) + ')');
  ok(lateral(bd[0].a, 0) > 0.6, 'Spray Brock: sortie perpendiculaire au spray (angle ' + bd[0].a.toFixed(1) + ')');
}

// ---------- 3. convergence Nani (3 tirs qui convergent avant la portee max) ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const originX = 500, convX = 1400, convY = 1500;
  const Pj = {};
  const ys = [1380, 1500, 1620];
  for (let i = 0; i < 3; i++) {
    const y0 = ys[i];
    const hd = Math.atan2(convY - y0, convX - originX) * 180 / Math.PI;
    Pj['n' + i] = proj(originX, y0, hd, 2000, 3000, { owner: 'nani', damage: 900, _c2047: 24 });
  }
  const st = mkState({ _c1012: g, Projectiles: Pj });
  const col = collect(st);
  let conv = 0, convNear = null;
  for (const z of col.zones) {
    if (z.kind === 'converge') { conv++; convNear = z; }
  }
  ok(conv === 1, 'Nani: une seule zone de convergence (pas de doublon) (' + conv + ')');
  ok(!!convNear && Math.abs(convNear.x - convX) < 80 && Math.abs(convNear.y - convY) < 80,
    'Nani: zone de convergence au point d intersection, loin de la portee max (' + (convNear ? convNear.x.toFixed(0) + ',' + convNear.y.toFixed(0) : 'aucune') + ')');
  ok(!!convNear && convNear.r >= 70, 'Nani: rayon de convergence elargi (' + (convNear ? convNear.r : 0) + ')');
  // joueur juste a cote du point de convergence : fuir la zone coute moins que rester dedans
  const own = [1480, 1500];
  const col2 = collect(st, own);
  const dIn = evalDir(col2, g, own, 180);   // vers le point de convergence
  const dOut = evalDir(col2, g, own, 0);    // a l oppose
  const bd = best(col2, g, own, 180);
  const bestD = evalDir(col2, g, own, bd[0].a);
  ok(bestD.dmg <= Math.max(dIn.dmg, 1) && bestD.dmg < dOut.dmg * 1.5 + 1,
    'Nani: direction choisie prudente autour de la convergence (best ' + bestD.dmg.toFixed(0) + ', vers ' + dIn.dmg.toFixed(0) + ', oppose ' + dOut.dmg.toFixed(0) + ')');
}

// ---------- 4. rafale : balles paralleles et couloir entre deux flux ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // flux 1 : balle a x=1400 qui descend, flux 2 : balle a x=1600 qui descend
  const st = mkState({
    _c1012: g, Projectiles: {
      a: proj(1400, 1000, 90, 2000, 1500, { owner: 'pam', damage: 800, _c2047: 30 }),
      b: proj(1600, 1000, 90, 2000, 1500, { owner: 'pam', damage: 800, _c2047: 30 })
    }
  });
  const col = collect(st);
  ok(col.items.length === 2, 'Couloir: 2 flux detectes');
  // le joueur est exactement dans le couloir (x=1500) : rester dans l axe vertical est sur,
  // se deplacer vers un flux est dangereux.
  const dSide = evalDir(col, g, OWN, 0);
  const dGap = evalDir(col, g, OWN, 90);
  const bd = best(col, g, OWN, 0);
  const bestE = bd[0].e;
  ok(dSide.dmg > 0, 'Couloir: se deplacer dans un flux coute des degats (' + dSide.dmg.toFixed(0) + ')');
  ok(dGap.dmg < dSide.dmg, 'Couloir: rester dans le couloir est plus sur que traverser (' + dGap.dmg.toFixed(0) + ' vs ' + dSide.dmg.toFixed(0) + ')');
  ok(Math.abs(Math.cos(bd[0].a * D2R)) < 0.4, 'Couloir: direction choisie le long du couloir, pas dans une ligne de tir (angle ' + bd[0].a.toFixed(1) + ')');
  ok(bestE.dmg <= dSide.dmg, 'Couloir: la direction choisie n est pas pire que traverser');

  // rafale sur une meme ligne : 5 balles espacees, 1 seule direction laterale suffit
  const Pj = {};
  for (let i = 0; i < 5; i++) Pj['b' + i] = proj(2400 - i * 120, 1500, 180, 2400, 2000, { owner: 'colt', damage: 600, _c2047: 24 });
  const st2 = mkState({ _c1012: g, Projectiles: Pj });
  const col2 = collect(st2);
  ok(col2.items.length === 5, 'Rafale: 5 balles detectees');
  const stayR = evalDir(col2, g, OWN, 0);
  const bd2 = best(col2, g, OWN, 0);
  ok(stayR.hits > 1, 'Rafale: rester dans la ligne touche plusieurs fois (' + stayR.hits + ' ticks)');
  ok(bd2[0].e.dmg < stayR.dmg * 0.2, 'Rafale: une esquive laterale evite la rafale (' + bd2[0].e.dmg.toFixed(0) + ' vs ' + stayR.dmg.toFixed(0) + ')');
  ok(lateral(bd2[0].a, 180) > 0.6, 'Rafale: esquive laterale (angle ' + bd2[0].a.toFixed(1) + ')');
}

// ---------- 5. zone au sol persistante ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // zone au sol creee par un tir a zone persistant (ex. flaque / fumee)
  const st = mkState({
    _c1012: g, Projectiles: {
      z: proj(1500, 2400, 270, 1000, 1000, { owner: 'barley', damage: 1000, _c2047: 20, _c3029: 150, _c3016: 2.0 })
    }
  });
  const col = collect(st);
  let hasPersist = false;
  for (const z of col.zones) if (z.kind === 'persistent') hasPersist = true;
  ok(hasPersist, 'Zone persistante: zone au sol creee apres l impact');
  // test direct d une zone au sol sous les pieds, decalee vers l'est
  const colZ = { items: [], zones: [{ x: 1650, y: 1500, r: 200, t0: 1, t1: 40, kind: 'persistent', dps: 400 }], enemies: [], fans: [] };
  const dIn = evalDir(colZ, g, OWN, 0);      // vers le centre de la zone
  const dOut = evalDir(colZ, g, OWN, 180);   // a l oppose
  const bd = best(colZ, g, OWN, 0);
  ok(dOut.dmg < dIn.dmg, 'Zone au sol: sortir coute moins que rester dedans (' + dOut.dmg.toFixed(0) + ' vs ' + dIn.dmg.toFixed(0) + ')');
  ok(Math.cos(bd[0].a * D2R) < -0.2, 'Zone au sol: direction choisie vers l exterieur de la zone (angle ' + bd[0].a.toFixed(1) + ')');
}

// ---------- 6. murs : occlusion, direction bloquee, explosion de roquette sur le mur ----------
{
  NOW = 1700000000000;
  // mur vertical colonne x=6 (1800..2100)
  const blocked = [];
  for (let y = 0; y < 20; y++) blocked.push([6, y]);
  const gWall = makeGrid(20, 20, blocked);
  const stEmpty = mkState({ _c1012: makeGrid(20, 20), Projectiles: { b: proj(2700, 1500, 180, 1800, 1800, { damage: 1000 }) } });
  const stWall = mkState({ _c1012: gWall, Projectiles: { b: proj(2700, 1500, 180, 1800, 1800, { damage: 1000 }) } });
  const colEmpty = collect(stEmpty);
  const colWall = collect(stWall);
  ok(colWall.items.length === 1 && colEmpty.items.length === 1, 'Mur: projectile detecte des deux cotes');
  ok(colWall.items[0].rem < colEmpty.items[0].rem - 100, 'Mur: la trajectoire est arretee au mur (rem ' + colWall.items[0].rem.toFixed(0) + ' vs ' + colEmpty.items[0].rem.toFixed(0) + ')');
  const hitEmpty = evalDir(colEmpty, makeGrid(20, 20), OWN, 0);
  const hitWall = evalDir(colWall, gWall, OWN, 0);
  ok(hitEmpty.hits > 0, 'Mur: sans mur, la balle touche le joueur (' + hitEmpty.hits + ' ticks)');
  ok(hitWall.hits === 0, 'Mur: avec le mur, la balle derriere le mur ne touche pas (' + hitWall.hits + ' ticks)');

  // direction vers un mur penalisee (horizon long grace a une zone lointaine)
  const gAhead = makeGrid(20, 20, [[6, 5], [6, 4], [6, 6]]); // mur devant a l'est
  const colW = { items: [], zones: [{ x: 4500, y: 4500, r: 50, t0: 1, t1: 30, kind: 'persistent', dps: 0 }], enemies: [], fans: [] };
  const ownNearWall = [1550, 1600];
  const into = (function () { const m = P.buildModel(colW, RAD, ownNearWall[0], ownNearWall[1], STEP); const s = P.simulate(m, P.getFlat(gAhead), ownNearWall[0], ownNearWall[1], RAD, STEP, 0, null); return { wall: s.wall, dmg: s.dmg }; })();
  const bdW = P.bestDirs(colW, gAhead, ownNearWall[0], ownNearWall[1], RAD, STEP, 0, CFG, 32, null, undefined);
  ok(into.wall > 0 && into.dmg > 1e6, 'Mur: aller droit dans le mur est penalise (wall tick ' + into.wall + ')');
  ok(bdW[0].e.wall === 0, 'Mur: la direction choisie evite le mur');
  ok(angDiff(bdW[0].a, 0) > 30, 'Mur: pas de direction vers le mur (angle ' + bdW[0].a.toFixed(1) + ')');

  // roquette qui explose sur un mur pres du joueur -> zone d impact au mur
  NOW = 1700000000000;
  const blockedR = [[5, 5], [5, 4], [5, 6]];
  const gR = makeGrid(20, 20, blockedR);
  const ownR = [1450, 1600];
  const stR = mkState({ _c1012: gR, Projectiles: { r: proj(2300, 1600, 180, 1500, 1500, { owner: 'brock', damage: 1200, _c2047: 30, _c3029: 300 }) } });
  const colR = collect(stR, ownR);
  let wallBlast = null;
  for (const z of colR.zones) if (z.kind === 'impact' && z.x < 1800 && z.x > 1500 && Math.abs(z.y - 1600) < 30) wallBlast = z;
  ok(!!wallBlast, 'Mur + roquette: explosion creee sur le mur (' + (wallBlast ? wallBlast.x.toFixed(0) + ',' + wallBlast.y.toFixed(0) : 'aucune') + ')');
}

// ---------- 7. zone ennemie adoucie (distance aux ennemis) ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, Players: { p1: { id: 'e1', x: 2300, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 1200, name: 'Colt' } } });
  const col = collect(st);
  let ez = null;
  for (const z of col.zones) if (z.kind === 'enemy') ez = z;
  ok(!!ez && ez.dps > 0 && ez.dps <= 200, 'Ennemi: zone ennemie douce, plus 1e6 par tick (dps ' + (ez ? ez.dps : 0) + ')');
  const stTank = mkState({ _c1012: g, Players: { p1: { id: 'e1', x: 2300, y: 1500, hp: 6000, maxHp: 7000, team: 2, range: 900, name: 'Bull' } } });
  const colT = collect(stTank);
  let ezT = null;
  for (const z of colT.zones) if (z.kind === 'enemy') ezT = z;
  ok(!!ezT && ezT.dps > ez.dps, 'Ennemi: un tank garde une penalite plus forte (' + (ezT ? ezT.dps : 0) + ' > ' + (ez ? ez.dps : 0) + ')');
  // sans balle mais avec un ennemi : on s'eloigne quand meme un peu (penalite douce non nulle)
  const bdE = best(col, g, OWN, 0);
  ok(bdE.length > 0 && bdE[0].e.dmg >= 0, 'Ennemi: planificateur stable avec un ennemi seul');
}

// ---------- 8. hysteresis anti-tremblement ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // menace lointaine ne touchant pas le joueur : toutes les directions sont sures
  const colFar = { items: [], zones: [], enemies: [], fans: [] };
  const noPrev = best(colFar, g, OWN, 0);
  const keep = best(colFar, g, OWN, 0, 90);
  ok(angDiff(noPrev[0].a, 0) < 10, 'Hysteresis: sans direction precedente, on reste pres de la reference (' + noPrev[0].a.toFixed(1) + ')');
  ok(angDiff(keep[0].a, 90) < 2, 'Hysteresis: direction precedente gardee quand le gain est nul (' + keep[0].a.toFixed(1) + ')');
  // la direction precedente devient dangereuse -> on change
  const stBullet = mkState({ _c1012: g, Projectiles: { b: proj(2400, 1500, 180, 1800, 1200, { damage: 1000 }) } });
  const colB = collect(stBullet);
  const dEast = evalDir(colB, g, OWN, 0);
  ok(dEast.dmg > 0, 'Hysteresis: direction est dangereuse');
  const sw = best(colB, g, OWN, 0, 0);
  const swE = evalDir(colB, g, OWN, sw[0].a);
  ok(swE.dmg < dEast.dmg, 'Hysteresis: changement de direction quand la precedente prend des degats (' + swE.dmg.toFixed(0) + ' < ' + dEast.dmg.toFixed(0) + ')');
  ok(angDiff(sw[0].a, 0) > 20, 'Hysteresis: la nouvelle direction s ecarte de la mauvaise (' + sw[0].a.toFixed(1) + ')');
}

// ---------- 9. simulation sans allocation (tetes chercheuses + bestDirs repetes) ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const st = mkState({
    _c1012: g, Projectiles: {
      h1: proj(2100, 1500, 180, 1600, 1800, { owner: 'piper', damage: 1000, _c2047: 30, _c3028: true }),
      h2: proj(2000, 1700, 180, 1600, 1800, { owner: 'piper', damage: 1000, _c2047: 30, _c3028: true })
    }
  });
  const col = collect(st);
  const model = P.buildModel(col, RAD, 1500, 1500, STEP);
  const flat = P.getFlat(g);
  // warm-up
  for (let i = 0; i < 200; i++) P.simulate(model, flat, 1500, 1500, RAD, STEP, i * 0.01, null);
  if (globalThis.gc) globalThis.gc();
  const h0 = process.memoryUsage().heapUsed;
  for (let i = 0; i < 5000; i++) {
    const s = P.simulate(model, flat, 1500, 1500, RAD, STEP, i * 0.01, null);
    if (s) { /* lire */ }
  }
  if (globalThis.gc) globalThis.gc();
  const dh = process.memoryUsage().heapUsed - h0;
  ok(dh < 512 * 1024, 'Allocation: 5000 simulations avec tetes chercheuses sans fuite memoire (' + (dh / 1024).toFixed(1) + ' Ko)');
  // bestDirs recalcule a chaque image (Date.now avance de 10 ms pour contourner le cache)
  const box = [];
  const g2 = makeGrid(20, 20);
  const st2 = mkState({ _c1012: g2, Projectiles: { b: proj(2100, 1500, 180, 1800, 1500, { damage: 900 }) } });
  const col2 = collect(st2);
  for (let i = 0; i < 100; i++) { NOW += 10; P.bestDirs(col2, g2, 1500 + (i % 3), 1500, RAD, STEP, 0, CFG, 32, null, undefined); }
  if (globalThis.gc) globalThis.gc();
  const hb = process.memoryUsage().heapUsed;
  for (let i = 0; i < 2000; i++) {
    NOW += 10;
    const r = P.bestDirs(col2, g2, 1500 + (i % 3), 1500, RAD, STEP, 0, CFG, 32, null, undefined);
    box[0] = r.length;
  }
  if (globalThis.gc) globalThis.gc();
  const dhb = process.memoryUsage().heapUsed - hb;
  ok(dhb < 1024 * 1024, 'Allocation: 2000 bestDirs recalcules sans forte allocation (' + (dhb / 1024).toFixed(1) + ' Ko)');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

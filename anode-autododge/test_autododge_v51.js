// Tests Auto Dodge v51 (work_autododge_v51/engine_v51.js).
// Scenarios v50 : projectile unique + mur, deux projectiles croises, zone au sol qui avance,
// attaque a retardement, tir rebondissant, plusieurs sorties dont une seule sure, esquive
// qui ne va pas vers un tank, hysteresis sans tremblement, retour a la position de combat,
// coup inevitable (moins de degats / cote du but), ping (position predite), multi-menaces.
// Scenarios v51 : Nani fin de rafale (convergence), Pam eventail serre avec ennemi en mouvement,
// contrainte de non-rapprochement des ennemis.
// Usage : node test_autododge_v51.js [engine_v51.js]
const fs = require('fs');
const path = require('path');
let NOW = 1700000000000;
Date.now = () => NOW;

globalThis.__FILES = {};
globalThis.File = class { constructor(p) { this.p = p; } readText() { return ''; } readBytes() { return ''; } write() {} flush() {} close() {} };
globalThis.Config = { configPath: 'C:/test/save/configp.config' };
globalThis.__VB_AUTOMOVE = false;
globalThis.__VB_AUTODODGE = true;
const _eng = process.argv[2] || path.join(__dirname, 'engine_v51.js');
new Function(fs.readFileSync(_eng, 'utf8'))();

const T = globalThis.__VB_TEST, E = T.ENG, P = T.PLAN, V = T.VELOCITY;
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
  return { wall: s.wall, hits: s.hits, clear: s.clear, dmg: s.dmg, coneT: s.coneT, endX: s.endX, endY: s.endY, open: s.open };
}
function best(col, grid, own, refAng, prevAng, move) {
  return P.bestDirs(col, grid || makeGrid(20, 20), own[0], own[1], RAD, STEP, refAng || 0, CFG, 32, move || null, prevAng);
}
function lateral(angDeg, axisDeg) {
  const d = ((angDeg - axisDeg) % 360 + 360) % 360;
  return Math.abs(Math.sin(d * D2R));
}
function angDiff(a, b) { return Math.abs(((a - b + 540) % 360) - 180); }
function cosDiff(a, b) { return Math.cos((a - b) * D2R); }

// ---------- 1. projectile unique venant du cote oppose au mur ----------
{
  NOW = 1700000000000;
  // mur a l'ouest (tuiles x=3, x=900..1200) ; tir de Brock/Colt venant de l'est vers l'ouest
  const blocked = []; for (let y = 0; y < 20; y++) blocked.push([3, y]);
  const g = makeGrid(20, 20, blocked);
  const st = mkState({ _c1012: g, Projectiles: { b: proj(2400, 1500, 180, 2000, 1500, { owner: 'colt', damage: 900 }) } });
  const col = collect(st);
  ok(col.items.length === 1, 'mur/ouest: projectile detecte');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  const stay = evalDir(col, g, OWN, 0);
  ok(stay.dmg > 0, 'mur/ouest: rester dans l axe coute des degats (' + stay.dmg.toFixed(0) + ')');
  ok(be.dmg < stay.dmg * 0.15 + 1, 'mur/ouest: direction choisie evite le tir (' + be.dmg.toFixed(0) + ')');
  ok(be.wall === 0 || be.wall > 20, 'mur/ouest: ne va pas dans le mur (' + be.wall + ')');
  ok(lateral(bd[0].a, 180) > 0.6, 'mur/ouest: esquive laterale nord/sud (angle ' + bd[0].a.toFixed(1) + ')');
  const west = evalDir(col, g, OWN, 180);
  ok(west.wall > 0 && west.dmg > be.dmg, 'mur/ouest: la sortie vers le mur est penalisee (' + west.wall + ')');
}

// ---------- 2. deux projectiles croises ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // A : est -> ouest sur y=1500 ; B : sud -> nord sur x=1500, arrivent en meme temps
  const st = mkState({ _c1012: g, Projectiles: {
    a: proj(2400, 1500, 180, 2000, 1500, { owner: 'eA', damage: 900 }),
    b: proj(1500, 2400, 270, 2000, 1500, { owner: 'eB', damage: 900 })
  } });
  const col = collect(st);
  ok(col.items.length === 2, 'croises: 2 projectiles detectes');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  const stay = evalDir(col, g, OWN, 0);
  ok(stay.dmg > 1000, 'croises: rester au croisement coute cher (' + stay.dmg.toFixed(0) + ')');
  ok(be.dmg < stay.dmg * 0.15 + 1, 'croises: sortie sure des deux tirs (' + be.dmg.toFixed(0) + ')');
  ok(lateral(bd[0].a, 0) > 0.5 && lateral(bd[0].a, 270) > 0.5,
    'croises: direction diagonale, evite les deux axes (angle ' + bd[0].a.toFixed(1) + ')');
}

// ---------- 3. zone au sol qui avance ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, GroundZones: {
    wave: { x: 900, y: 1500, r: 150, vx: 1200, vy: 0, ttl: 2, dps: 200, kind: 'ground' }
  } });
  const col = collect(st);
  let gz = 0; for (const z of col.zones) if (z.kind === 'ground') gz++;
  ok(gz >= 2, 'zone au sol: zone qui avance decoupee en plusieurs tranches (' + gz + ')');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  const stay = evalDir(col, g, OWN, 0);
  ok(stay.dmg > 0, 'zone au sol: rester dedans coute des degats (' + stay.dmg.toFixed(0) + ')');
  ok(be.dmg < stay.dmg * 0.35 + 1, 'zone au sol: sortie de la zone choisie (' + be.dmg.toFixed(0) + ' vs ' + stay.dmg.toFixed(0) + ')');
  const z0 = col.zones.filter(z => z.kind === 'ground')[0];
  ok(!!z0 && z0.x >= 900 && (z0.vx === undefined || true), 'zone au sol: tranches positionnees sur le trajet');
  // ne repart pas vers l'ouest (dans la vague) et sort de la zone
  ok(cosDiff(bd[0].a, 180) < 0.2, 'zone au sol: ne rentre pas dans la vague (angle ' + bd[0].a.toFixed(1) + ')');
}

// ---------- 4. attaque a retardement (Pam / Nani) ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // delai de pose _c3007 = 350 ms, explosion a zone a l'arrivee
  const st = mkState({ _c1012: g, Projectiles: {
    d: proj(2100, 1500, 180, 2000, 1500, { owner: 'pam', damage: 1000, _c2047: 30, _c3007: 350, _c3029: 160, _c3016: 1.2 })
  } });
  const col = collect(st);
  ok(col.items.length === 1, 'retard: projectile detecte');
  ok(col.items[0].pre >= 8, 'retard: delai de pose pris en compte (pre=' + col.items[0].pre + ')');
  let hasZone = false; for (const z of col.zones) if (z.kind === 'impact' || z.kind === 'blast' || z.kind === 'persistent') hasZone = true;
  ok(hasZone, 'retard: zones d impact / persistante creees');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  const stay = evalDir(col, g, OWN, 0);
  ok(stay.dmg > 0, 'retard: rester sur place coute des degats (' + stay.dmg.toFixed(0) + ')');
  ok(be.dmg < stay.dmg * 0.15 + 1, 'retard: sortie sure avant l explosion (' + be.dmg.toFixed(0) + ')');
  ok(lateral(bd[0].a, 180) > 0.6, 'retard: esquive laterale (angle ' + bd[0].a.toFixed(1) + ')');
}

// ---------- 5. tir rebondissant (Rico) ----------
{
  NOW = 1700000000000;
  const blocked = []; for (let y = 0; y < 20; y++) blocked.push([9, y]); // mur a x=2700
  const g = makeGrid(20, 20, blocked);
  // tir parti vers l'est (away), rebondit sur le mur et revient sur le joueur
  const st = mkState({ _c1012: g, Projectiles: {
    r: proj(2100, 1500, 0, 2000, 2400, { owner: 'rico', damage: 900, _c3015: true })
  } });
  const col = collect(st);
  let bounced = 0; for (const it of col.items) if (it.bounced) bounced++;
  ok(col.items.length >= 2 && bounced >= 1, 'rebond: segment reflechi ajoute (' + col.items.length + ' segments)');
  const stay = evalDir(col, g, OWN, 0);
  ok(stay.dmg > 0, 'rebond: rester sur l axe du retour coute des degats (' + stay.dmg.toFixed(0) + ')');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  ok(be.dmg < stay.dmg * 0.15 + 1, 'rebond: esquive du tir revenu (' + be.dmg.toFixed(0) + ')');
  ok(lateral(bd[0].a, 180) > 0.6, 'rebond: esquive laterale du segment revenu (angle ' + bd[0].a.toFixed(1) + ')');
}

// ---------- 6. plusieurs sorties candidates dont une seule sure ----------
{
  NOW = 1700000000000;
  // couloir vertical : murs x=4 et x=6, joueur au centre de la tuile 5 ; tir du sud vers le nord
  const blocked = [];
  for (let y = 0; y < 20; y++) { blocked.push([4, y]); blocked.push([6, y]); }
  const g = makeGrid(20, 20, blocked);
  const own = [1650, 1500];
  const st = mkState({ _c1012: g, Projectiles: { b: proj(1650, 2400, 270, 2000, 1100, { owner: 'colt', damage: 900 }) } });
  const col = collect(st, own);
  const bd = best(col, g, own, 0);
  const be = bd[0].e;
  const stay = evalDir(col, g, own, 0);
  ok(stay.dmg > 0, 'un seul sur: rester dans le couloir coute des degats (' + stay.dmg.toFixed(0) + ')');
  ok(be.dmg < stay.dmg * 0.2 + 1, 'un seul sur: la sortie sure est choisie (' + be.dmg.toFixed(0) + ')');
  ok(Math.abs(angDiff(bd[0].a, 270)) < 35, 'un seul sur: seulement la sortie nord (angle ' + bd[0].a.toFixed(1) + ')');
  const east = evalDir(col, g, own, 0); // vers le mur est
  ok(east.wall > 0, 'un seul sur: les cotes sont des murs');
}

// ---------- 7. esquive qui ne doit pas aller vers un tank ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g,
    Players: { tk: { id: 'tk', name: 'frank', x: 1500, y: 1050, hp: 7000, maxHp: 7000, team: 2, range: 700 } },
    Projectiles: { b: proj(2400, 1500, 180, 2000, 1500, { owner: 'colt', damage: 900 }) } });
  const col = collect(st);
  ok(col.enemies.length === 1 && col.enemies[0].eclass === 'tank', 'tank: ennemi classe tank');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  const sinA = Math.sin(bd[0].a * D2R);
  ok(sinA > 0.2, 'tank: esquive du cote sud, oppose au tank au nord (angle ' + bd[0].a.toFixed(1) + ')');
  ok(be.endY > OWN[1] && Math.hypot(be.endX - 1500, be.endY - 1050) > Math.hypot(OWN[0] - 1500, OWN[1] - 1050),
    'tank: la sortie eloigne du tank (' + be.endY.toFixed(0) + ')');
  ok(be.dmg < 200, 'tank: degats limites (' + be.dmg.toFixed(0) + ')');
  // comparaison : sans tank, le cote sud n est pas impose
  const stNo = mkState({ _c1012: g, Projectiles: { b: proj(2400, 1500, 180, 2000, 1500, { owner: 'colt', damage: 900 }) } });
  const colNo = collect(stNo);
  const bdNo = best(colNo, g, OWN, 0);
  ok(Math.sin(bdNo[0].a * D2R) > 0.2, 'tank: sans tank, une esquive laterale reste choisie (' + bdNo[0].a.toFixed(1) + ')');
}

// ---------- 8. hysteresis anti-tremblement ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, Projectiles: { b: proj(2400, 1500, 180, 2000, 1500, { owner: 'colt', damage: 900 }) } });
  const col = collect(st);
  let prev = undefined, maxMove = 0, last = null, flips = 0;
  for (let f = 0; f < 12; f++) {
    NOW += 16;
    // position et menace legerement variables (bruit de position)
    const own = [1500 + (f % 3) * 2, 1500 + (f % 2) * 2];
    const r = best(col, g, own, 0, prev);
    const a = r[0].a;
    if (last !== null) { const d = angDiff(a, last); if (d > maxMove) maxMove = d; if (d > 30) flips++; }
    last = a; prev = a;
  }
  ok(flips === 0, 'hysteresis: aucun saut de direction (' + flips + ')');
  ok(maxMove < 20, 'hysteresis: direction stable (ecart max ' + maxMove.toFixed(1) + ' deg)');
  // la direction precedente reste gardee quand elle est sure
  const colFar = { items: [], zones: [], enemies: [], fans: [] };
  const keep = best(colFar, g, OWN, 0, 90);
  ok(angDiff(keep[0].a, 90) < 2, 'hysteresis: direction precedente gardee sans gain (' + keep[0].a.toFixed(1) + ')');
}

// ---------- 9. retour a la position de combat (collaboration Auto Move) ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // but au nord-est : l'esquive doit rester du cote du but puis y revenir
  const move = { ang: 270, goal: [1600, 1200], weight: 0.6, cands: [270, 315, 225] };
  const st = mkState({ _c1012: g, Projectiles: { b: proj(2400, 1500, 180, 2000, 1500, { owner: 'colt', damage: 900 }) } });
  const col = collect(st);
  const bd = best(col, g, OWN, 270, undefined, move);
  const be = bd[0].e;
  ok(be.dmg < 150, 'retour: esquive propre avec plan Auto Move (' + be.dmg.toFixed(0) + ')');
  ok(Math.sin(bd[0].a * D2R) < 0, 'retour: cote du but (nord) choisi plutot que le sud (angle ' + bd[0].a.toFixed(1) + ')');
  // sans menace : la direction du plan Auto Move est rendue telle quelle (pas d'esquive inutile)
  const stNone = mkState({ _c1012: g, Projectiles: {} });
  const aNone = V.pick(stNone, null, null, OWN, SPD, RAD, CFG, collect(stNone), move);
  ok(aNone === move.ang, 'retour: sans menace, direction du plan rendue (' + aNone + ')');
  // avec menace mais direction du plan sure : on suit le plan
  const stAway = mkState({ _c1012: g, Projectiles: { b: proj(2400, 900, 180, 2000, 600, { owner: 'colt', damage: 900 }) } });
  const aAway = V.pick(stAway, null, null, OWN, SPD, RAD, CFG, collect(stAway), move);
  ok(aAway === move.ang, 'retour: menace hors trajectoire -> plan conserve (' + aAway + ')');
  // penalite de changement de plan : angle du plan mieux note que l oppose
  const model = P.buildModel(col, RAD, OWN[0], OWN[1], STEP);
  const flat = P.getFlat(g);
  const sPlan = P.simulate(model, flat, OWN[0], OWN[1], RAD, STEP, move.ang * D2R, move);
  const dPlan = sPlan.dmg;
  const sOpp = P.simulate(model, flat, OWN[0], OWN[1], RAD, STEP, (move.ang + 120) * D2R, move);
  const dOpp = sOpp.dmg;
  ok(dOpp > dPlan + 1, 'retour: changement de plan penalise (' + dOpp.toFixed(1) + ' > ' + dPlan.toFixed(1) + ')');
}

// ---------- 10. coup inevitable : le moins de degats / le cote qui garde la position ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // zone de degats qui couvre tout : impossible d eviter ; le choix doit garder le cote du but
  const st = mkState({ _c1012: g, GroundZones: {
    whole: { x: 1500, y: 1500, r: 4000, ttl: 1, dps: 100, kind: 'ground' }
  } });
  const col = collect(st);
  const goal = [1800, 1200];
  const move = { ang: 315, goal: goal, weight: 0.8, cands: [315] };
  const bd = best(col, g, OWN, 315, undefined, move);
  const be = bd[0].e;
  ok(be.hits > 0, 'inevitable: tous les choix subissent des degats (hits=' + be.hits + ')');
  ok(cosDiff(bd[0].a, 315) > 0.7, 'inevitable: cote du but conserve (angle ' + bd[0].a.toFixed(1) + ', but 315)');
  ok(Math.hypot(be.endX - goal[0], be.endY - goal[1]) < Math.hypot(OWN[0] - (2 * OWN[0] - goal[0]), OWN[1] - (2 * OWN[1] - goal[1])),
    'inevitable: la sortie se rapproche du but/position de combat');
  // moins de coups d'abord : projectile large mais evitable en courant perpendiculairement/arriere
  const st2 = mkState({ _c1012: g, Projectiles: {
    big: proj(2300, 1500, 180, 1400, 2200, { owner: 'nani', damage: 1000, _c2047: 420 })
  } });
  const col2 = collect(st2);
  const bd2 = best(col2, g, OWN, 0);
  let minHits = 1e9;
  for (let a = 0; a < 360; a += 15) {
    const s = evalDir(col2, g, OWN, a, null);
    if (s.hits < minHits) minHits = s.hits;
  }
  ok(bd2[0].e.hits === minHits, 'inevitable: nombre de coups minimal parmi les sorties (' + bd2[0].e.hits + ' vs ' + minHits + ')');
}

// ---------- 11. ping : position predite du joueur ----------
{
  NOW = 1700000000000;
  const st = { ping: 100, ownVx: 800, ownVy: 0 };
  const p = E.predictOwn(st, [1500, 1500], NOW);
  ok(Math.abs(p[0] - (1500 + 48)) < 2 && Math.abs(p[1] - 1500) < 0.01, 'ping: position predite decalee de 48 px (' + p[0].toFixed(1) + ')');
  const st0 = { ping: 0 };
  const p0 = E.predictOwn(st0, [1500, 1500], NOW);
  ok(p0[0] === 1500 && p0[1] === 1500, 'ping: sans ping, position inchangee');
  // plafond de prediction (200 ms x 0.6 = 120 ms x 800 = 96 px -> plafonne a 90 px)
  const stBig = { ping: 500, ownVx: 800, ownVy: 0 };
  const pB = E.predictOwn(stBig, [1500, 1500], NOW);
  ok(Math.hypot(pB[0] - 1500, pB[1] - 1500) <= 90.01, 'ping: prediction plafonnee (' + (pB[0] - 1500).toFixed(1) + ')');
}

// ---------- 12. multi-menaces simultanees (projectile + zone + ennemi) ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g,
    Players: { tk: { id: 'tk', name: 'bull', x: 900, y: 1500, hp: 5000, maxHp: 5000, team: 2, range: 600 } },
    GroundZones: { gz: { x: 1500, y: 1500, r: 180, ttl: 2, dps: 180, kind: 'ground' } },
    Projectiles: { b: proj(2400, 1500, 180, 2000, 1500, { owner: 'colt', damage: 900 }) } });
  const col = collect(st);
  ok(col.items.length === 1 && col.zones.some(z => z.kind === 'ground') && col.enemies.length === 1, 'multi: tir + zone + ennemi collectes');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  const sEast = evalDir(col, g, OWN, 0);    // vers le tir
  const sWest = evalDir(col, g, OWN, 180);  // vers le tank
  ok(be.dmg < sEast.dmg && be.dmg < sWest.dmg, 'multi: sortie combinant toutes les menaces (' + be.dmg.toFixed(0) + ' < ' + sEast.dmg.toFixed(0) + ' / ' + sWest.dmg.toFixed(0) + ')');
  ok(Math.abs(Math.sin(bd[0].a * D2R)) > 0.3 && cosDiff(bd[0].a, 180) < 0.5, 'multi: sortie laterale (ni vers le tank ni vers le tir) (angle ' + bd[0].a.toFixed(1) + ')');
}

// ---------- 13. Nani : fin de rafale (projectiles qui se referment) ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // 3 orbes partent de l'ouest (x=400) et convergent vers (1600,1500), pres du joueur (1500,1500)
  const convX = 1600, convY = 1500, originX = 400;
  const ys = [1380, 1500, 1620];
  const Pj = {};
  for (let i = 0; i < 3; i++) {
    const y0 = ys[i];
    const hd = Math.atan2(convY - y0, convX - originX) * 180 / Math.PI;
    Pj['n' + i] = proj(originX, y0, hd, 2000, 3000, { owner: 'nani', damage: 900, _c2047: 30 });
  }
  const st = mkState({ _c1012: g, Projectiles: Pj,
    Players: { na: { id: 'na', name: 'nani', x: 400, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 2400 } } });
  const col = collect(st);
  const convZ = col.zones.filter(z => z.kind === 'converge');
  ok(convZ.length >= 1, 'Nani: zone de convergence detectee (' + convZ.length + ')');
  const mainZ = convZ.reduce((a, b) => ((b.dps > (a ? a.dps : -1)) ? b : a), null);
  ok(!!mainZ && mainZ.r >= 95, 'Nani: zone de convergence elargie (' + (mainZ ? mainZ.r.toFixed(0) : '?') + ')');
  ok(!!mainZ && mainZ.dps >= 0.4 * 900, 'Nani: convergence forte (' + (mainZ ? mainZ.dps.toFixed(0) : '?') + ')');
  ok(!!mainZ && mainZ.t0 <= 15, 'Nani: convergence active avant le point d arrivee (t0=' + (mainZ ? mainZ.t0 : '?') + ')');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  const stay = evalDir(col, g, OWN, 0);
  ok(stay.dmg > 0, 'Nani: rester dans la fermeture coute des degats (' + stay.dmg.toFixed(0) + ')');
  ok(be.dmg < stay.dmg * 0.25, 'Nani: sortie nette de la zone de convergence (' + be.dmg.toFixed(0) + ' vs ' + stay.dmg.toFixed(0) + ')');
  ok(be.hits < stay.hits, 'Nani: moins de ticks dangereux sur la fin de la rafale (' + be.hits + ' < ' + stay.hits + ')');
  ok(lateral(bd[0].a, 0) > 0.6, 'Nani: sortie laterale (angle ' + bd[0].a.toFixed(1) + ')');
  const dEnemy = Math.hypot(be.endX - 400, be.endY - 1500);
  ok(dEnemy >= Math.hypot(OWN[0] - 400, OWN[1] - 1500) - 5, 'Nani: ne se rapproche pas de Nani (' + dEnemy.toFixed(0) + ')');
  ok(Math.hypot(be.endX - convX, be.endY - convY) > mainZ.r + 10, 'Nani: destination hors de la zone de convergence');
}

// ---------- 14. Pam : eventail serre et continu, ennemi en mouvement ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const pam = { id: 'pa', name: 'pam', x: 2100, y: 1500, hp: 4000, maxHp: 4000, team: 2, range: 1500 };
  const st = mkState({ _c1012: g, Players: { pa: pam } });
  collect(st); // premier scan : reference de position
  NOW += 100;
  pam.y += 40; // Pam descend pendant la rafale (400 px/s)
  const Pj = {};
  for (let i = 0; i < 9; i++) {
    const hd = 180 + (i - 4) * 3; // eventail serre : 24 deg
    Pj['p' + i] = proj(2100, 1540, hd, 1800, 1400, { owner: 'pam', damage: 300, _c2047: 26 });
  }
  st.Projectiles = Pj;
  const col = collect(st);
  ok(col.enemies.length === 1, 'Pam: ennemie detectee');
  ok(Math.abs(col.enemies[0].evy) > 50, 'Pam: vitesse de l ennemi suivie (' + col.enemies[0].evy.toFixed(0) + ')');
  const fans = col.fans || [];
  ok(fans.length === 1 && fans[0].count === 9, 'Pam: eventail serre detecte (' + (fans.length ? fans[0].count : 0) + ' tirs, span ' + (fans.length ? fans[0].span.toFixed(1) : '?') + ')');
  ok(fans.length === 1 && fans[0].w > 0 && fans[0].ticks > 0, 'Pam: poids par tick et duree de rafale renseignes');
  ok(fans.length === 1 && Math.abs(fans[0].evy) > 50, 'Pam: eventail porte la vitesse de l ennemi');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  const stay = evalDir(col, g, OWN, 0);
  ok(stay.dmg > 0, 'Pam: rester dans l eventail coute des degats (' + stay.dmg.toFixed(0) + ')');
  ok(be.dmg < stay.dmg * 0.25 + 1, 'Pam: sortie nette de l eventail (' + be.dmg.toFixed(0) + ' vs ' + stay.dmg.toFixed(0) + ')');
  ok(Math.abs(angDiff(bd[0].a, 180)) > 20, 'Pam: sortie hors du cone (angle ' + bd[0].a.toFixed(1) + ')');
  const dPam = Math.hypot(be.endX - 2100, be.endY - 1540);
  ok(dPam >= Math.hypot(OWN[0] - 2100, OWN[1] - 1540) - 5, 'Pam: ne se rapproche pas de Pam (' + dPam.toFixed(0) + ')');
}

// ---------- 15. ne pas se rapprocher des ennemis en esquivant ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g,
    Players: { far: { id: 'far', name: 'colt', x: 1500, y: 600, hp: 3000, maxHp: 4000, team: 2, range: 2000 } } });
  const col = collect(st);
  // simulation pure : le nord se rapproche de l'ennemi lointain, le sud s'en eloigne
  const north = evalDir(col, g, OWN, 270);
  const south = evalDir(col, g, OWN, 90);
  ok(south.dmg < north.dmg, 'ennemi: direction qui s eloigne moins couteuse (' + south.dmg.toFixed(2) + ' < ' + north.dmg.toFixed(2) + ')');
  // avec un tir venant de l'est, l'esquive ne part ni vers le tir ni vers l'ennemi au nord-ouest
  const st2 = mkState({ _c1012: g,
    Players: { near: { id: 'near', name: 'colt', x: 1200, y: 1200, hp: 3000, maxHp: 4000, team: 2, range: 2000 } },
    Projectiles: { b: proj(2400, 1500, 180, 2000, 1500, { owner: 'e1', damage: 900 }) } });
  const col2 = collect(st2);
  const bd = best(col2, g, OWN, 0);
  const be = bd[0].e;
  const dNear = Math.hypot(be.endX - 1200, be.endY - 1200);
  ok(dNear >= Math.hypot(OWN[0] - 1200, OWN[1] - 1200) - 5, 'ennemi: la sortie choisie ne se rapproche pas (' + dNear.toFixed(0) + ' vs ' + Math.hypot(300, 300).toFixed(0) + ')');
  ok(be.dmg < 200, 'ennemi: esquive propre du tir (' + be.dmg.toFixed(0) + ')');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

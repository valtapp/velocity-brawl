// Tests Auto Dodge v52 (work_autododge_v52/engine_v52.js).
// Scenarios v50 : projectile unique + mur, deux projectiles croises, zone au sol qui avance,
// attaque a retardement, tir rebondissant, plusieurs sorties dont une seule sure, esquive
// qui ne va pas vers un tank, hysteresis sans tremblement, retour a la position de combat,
// coup inevitable (moins de degats / cote du but), ping (position predite), multi-menaces.
// Scenarios v51 : Nani fin de rafale (convergence), Pam eventail serre avec ennemi en mouvement,
// contrainte de non-rapprochement des ennemis.
// Scenarios v52 : lanceurs (Barley flaque, Grom croix, Dynamike plusieurs barils a retardement,
// Tick / Sprout par-dessus les murs) et esquive ferme avec position figee (sans mouvement).
// Usage : node test_autododge_v52.js [engine_v52.js]
const fs = require('fs');
const path = require('path');
let NOW = 1700000000000;
Date.now = () => NOW;

globalThis.__FILES = {};
globalThis.File = class { constructor(p) { this.p = p; } readText() { return ''; } readBytes() { return ''; } write() {} flush() {} close() {} };
globalThis.Config = { configPath: 'C:/test/save/configp.config' };
globalThis.__VB_AUTOMOVE = false;
globalThis.__VB_AUTODODGE = true;
const _eng = process.argv[2] || path.join(__dirname, 'engine_v52.js');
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
function stayDmg(col, grid, own) {
  // degats si le joueur ne bouge pas (pas = quasi nul) : lu tout de suite (_simOut est reutilise)
  const flat = grid ? P.getFlat(grid) : null;
  const model = P.buildModel(col, RAD, own[0], own[1], STEP);
  const s = P.simulate(model, flat, own[0], own[1], RAD, 0.0001, 0, null);
  return s.dmg;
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
  const cands = P.candidates(col2, 0, CFG, OWN, null);
  for (let ci = 0; ci < cands.length; ci++) {
    const s = evalDir(col2, g, OWN, cands[ci], null);
    if (s.hits < minHits) minHits = s.hits;
  }
  ok(bd2[0].e.hits <= minHits, 'inevitable: nombre de coups minimal parmi les sorties (' + bd2[0].e.hits + ' vs ' + minHits + ')');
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
  ok(be.dmg < stay.dmg * 0.35, 'Nani: sortie nette de la zone de convergence (' + be.dmg.toFixed(0) + ' vs ' + stay.dmg.toFixed(0) + ')');
  ok(be.dmg < stay.dmg * 0.35 && be.dmg > 0, 'Nani: la sortie paie la zone deja active au depart, bien moins que rester');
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

// ---------- 16. Barley : flaque au point d'arrivee, duree, sortie avant impact et hors zone ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // bouteille lancee de (800,1500) vers l'est, portee 850 -> arrivee (1650,1500) ; zone 160, flaque 3,0 s
  const st = mkState({ _c1012: g, Projectiles: {
    b: proj(800, 1500, 0, 1200, 850, { owner: 'barley', damage: 1000, _c2047: 30, _c3029: 160, _c3016: 3.0 })
  } });
  const col = collect(st);
  const thZ = col.zones.filter(z => z.kind === 'throw');
  const peZ = col.zones.filter(z => z.kind === 'persistent');
  ok(thZ.length === 1, 'Barley: zone d arrivee detectee (' + thZ.length + ')');
  ok(thZ.length === 1 && Math.abs(thZ[0].x - 1650) < 2 && Math.abs(thZ[0].y - 1500) < 2, 'Barley: zone au point d arrivee (x=' + (thZ[0] ? thZ[0].x.toFixed(0) : '?') + ')');
  ok(thZ.length === 1 && thZ[0].r >= 150, 'Barley: surface dangereuse large (' + (thZ[0] ? thZ[0].r : '?') + ')');
  ok(thZ.length === 1 && thZ[0].t0 >= 18 && thZ[0].t1 > thZ[0].t0, 'Barley: fenetre d explosion avant/autour de l impact (' + (thZ[0] ? thZ[0].t0 + '-' + thZ[0].t1 : '?') + ')');
  ok(peZ.length === 1, 'Barley: flaque persistante creee (' + peZ.length + ')');
  ok(peZ.length === 1 && peZ[0].t1 > thZ[0].t1, 'Barley: flaque plus longue que l explosion (' + (peZ[0] ? peZ[0].t1 : '?') + ')');
  const stay = stayDmg(col, g, OWN);
  ok(stay > 0, 'Barley: rester immobile dans la zone coute des degats (' + stay.toFixed(0) + ')');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  ok(be.dmg < stay * 0.25 + 1, 'Barley: sortie de la zone avant l explosion (' + be.dmg.toFixed(0) + ' vs ' + stay.toFixed(0) + ')');
  ok(lateral(bd[0].a, 0) > 0.5, 'Barley: sortie laterale hors de la trajectoire (angle ' + bd[0].a.toFixed(1) + ')');
  ok(Math.hypot(be.endX - 1650, be.endY - 1500) > (thZ[0] ? thZ[0].r : 150) + RAD - 10, 'Barley: destination hors de la flaque (' + Math.hypot(be.endX - 1650, be.endY - 1500).toFixed(0) + ')');
  ok(Math.abs(angDiff(bd[0].a, 0)) > 45, 'Barley: ne part pas vers la zone (angle ' + bd[0].a.toFixed(1) + ')');
}

// ---------- 17. Grom : explosion en croix (centre + 4 bras) ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // Grom lance de (800,1500) vers l'est, portee 850 -> arrivee (1650,1500), sans _c3029 (rayon par defaut)
  const st = mkState({ _c1012: g,
    Players: { gr: { id: 'gr', name: 'grom', x: 800, y: 1500, hp: 4000, maxHp: 4000, team: 2, range: 2100 } },
    Projectiles: { g: proj(800, 1500, 0, 1500, 850, { owner: 'gr', damage: 1000, _c2047: 26 }) } });
  const col = collect(st);
  const thZ = col.zones.filter(z => z.kind === 'throw');
  ok(thZ.length === 5, 'Grom: croix = centre + 4 bras (' + thZ.length + ' zones)');
  let center = null, eastArm = null, northArm = null;
  for (const z of thZ) {
    if (Math.abs(z.x - 1650) < 1 && Math.abs(z.y - 1500) < 1) center = z;
    if (Math.abs(z.x - 1800) < 1 && Math.abs(z.y - 1500) < 1) eastArm = z;
    if (Math.abs(z.x - 1650) < 1 && Math.abs(z.y - 1650) < 1) northArm = z;
  }
  ok(!!center && !!eastArm && !!northArm, 'Grom: bras sur les axes de la carte (est=' + !!eastArm + ', nord=' + !!northArm + ')');
  ok(thZ.every(z => z.r >= 130 && z.t0 <= 16 && z.t1 >= 18), 'Grom: bras actifs avant et autour de l impact');
  const stay = stayDmg(col, g, OWN);
  ok(stay > 0, 'Grom: rester dans la croix coute des degats (' + stay.toFixed(0) + ')');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  ok(be.dmg < stay * 0.25 + 1, 'Grom: sortie de la croix avant l explosion (' + be.dmg.toFixed(0) + ' vs ' + stay.toFixed(0) + ')');
  // la destination doit etre hors de toutes les zones de la croix (donc en diagonale)
  let inside = 0;
  for (const z of thZ) if (Math.hypot(be.endX - z.x, be.endY - z.y) < z.r + RAD - 10) inside++;
  ok(inside === 0, 'Grom: destination hors des 5 zones de la croix (' + inside + ' dans une zone)');
  ok(Math.abs(angDiff(bd[0].a, 0)) > 45, 'Grom: sortie en diagonale, pas sur un bras (angle ' + bd[0].a.toFixed(1) + ')');
  // sortir par le bras est est penalise
  const east = evalDir(col, g, OWN, 0);
  ok(east.dmg > be.dmg, 'Grom: longer un bras coute plus cher (' + east.dmg.toFixed(0) + ' > ' + be.dmg.toFixed(0) + ')');
}

// ---------- 18. Dynamike : plusieurs barils, zone a retardement ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  // deux barils de Dynamike avec delai de pose _c3007 = 400 ms ; arrivees autour du joueur
  const st = mkState({ _c1012: g, Projectiles: {
    d1: proj(900, 1500, 0, 1500, 720, { owner: 'dynamike', damage: 1000, _c2047: 28, _c3029: 140, _c3007: 400 }),
    d2: proj(900, 1700, 0, 1500, 900, { owner: 'dynamike', damage: 1000, _c2047: 28, _c3029: 140, _c3007: 400 })
  } });
  const col = collect(st);
  const thZ = col.zones.filter(z => z.kind === 'throw');
  ok(thZ.length === 2, 'Dynamike: une zone par baril (' + thZ.length + ')');
  ok(col.items.length === 2, 'Dynamike: les deux barils sont detectes');
  ok(thZ.every(z => z.t0 >= 20), 'Dynamike: zone a retardement (t0 >= 20, ' + thZ.map(z => z.t0).join(',') + ')');
  ok(thZ.every(z => z.t1 - z.t0 >= 8), 'Dynamike: duree d explosion prise en compte');
  const stay = stayDmg(col, g, OWN);
  ok(stay > 0, 'Dynamike: rester entre les barils coute des degats (' + stay.toFixed(0) + ')');
  const bd = best(col, g, OWN, 0);
  const be = bd[0].e;
  ok(be.dmg < stay * 0.25 + 1, 'Dynamike: sortie des deux zones avant explosion (' + be.dmg.toFixed(0) + ' vs ' + stay.toFixed(0) + ')');
  let inside = 0;
  for (const z of thZ) if (Math.hypot(be.endX - z.x, be.endY - z.y) < z.r + RAD - 10) inside++;
  ok(inside === 0, 'Dynamike: destination hors des deux zones (' + inside + ')');
  // la direction est choisie aussi quand les barils tombent juste devant le joueur
  ok(Math.hypot(be.endX - OWN[0], be.endY - OWN[1]) > STEP * 15, 'Dynamike: vrai deplacement de sortie (' + Math.hypot(be.endX - OWN[0], be.endY - OWN[1]).toFixed(0) + ' px)');
}

// ---------- 19. Tick et Sprout : cloche par-dessus les murs, zone a l arrivee ----------
{
  NOW = 1700000000000;
  const blocked = []; for (let y = 0; y < 20; y++) blocked.push([4, y]); // mur x=1200..1500
  const g = makeGrid(20, 20, blocked);
  const own = [1800, 1500];
  const st = mkState({ _c1012: g, Projectiles: {
    tk: proj(800, 1500, 0, 1300, 1040, { owner: 'tick', damage: 1000, _c2047: 26 }),
    sp: proj(800, 900, 0, 1200, 1040, { owner: 'sprout', damage: 900, _c2047: 26 })
  } });
  const col = collect(st, own);
  const thZ = col.zones.filter(z => z.kind === 'throw');
  ok(thZ.length === 2, 'Tick/Sprout: zones posees malgre le mur (' + thZ.length + ')');
  ok(thZ.some(z => Math.abs(z.x - 1840) < 2 && Math.abs(z.y - 1500) < 2), 'Tick: arrivee apres le mur (x=1840)');
  ok(thZ.some(z => Math.abs(z.x - 1840) < 2 && Math.abs(z.y - 900) < 2), 'Sprout: arrivee apres le mur');
  const colTick = collect(mkState({ _c1012: g, Projectiles: { tk: st.Projectiles.tk } }), own);
  const stay = stayDmg(colTick, g, own);
  ok(stay > 0, 'Tick: rester sur la zone coute des degats (' + stay.toFixed(0) + ')');
  const bd = best(colTick, g, own, 0);
  const be = bd[0].e;
  ok(be.dmg < stay * 0.25 + 1, 'Tick: sortie de la zone avant l explosion (' + be.dmg.toFixed(0) + ' vs ' + stay.toFixed(0) + ')');
}

// ---------- 20. Position figee (aucune entree de mouvement) : esquive ferme ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const own = [1500, 1500];
  // 20a : detection d immobilite (position figee -> true, deplacement -> false)
  const stT = mkState({ _c1012: g });
  ok(E.ownStill(stT, own, NOW) === true, 'fige: immobile au premier appel sans vitesse');
  NOW += 33; ok(E.ownStill(stT, own, NOW) === true, 'fige: immobile si la position ne change pas');
  NOW += 33; ok(E.ownStill(stT, [1560, 1500], NOW) === false, 'fige: detecte le deplacement (60 px en 33 ms)');
  // 20b : tir venant de l est, visee au nord (270) : la visee est sure mais le joueur immobile est touche
  NOW = 1700000000000;
  const st = mkState({ _c1012: g, _c2984: 270, Projectiles: {
    b: proj(2400, 1500, 180, 2000, 1500, { owner: 'e1', damage: 900 })
  } });
  const col = collect(st);
  const stay = stayDmg(col, g, own);
  ok(stay > 0, 'fige: rester immobile sur la trajectoire coute des degats (' + stay.toFixed(0) + ')');
  let picks = [], allFinite = true, maxTurn = 0, last = null;
  for (let f = 0; f < 8; f++) {
    const r = T.DODGE(st, null, null, own, SPD, RAD, CFG);
    if (typeof r !== 'number' || !isFinite(r)) allFinite = false;
    else {
      picks.push(r);
      if (last !== null) { const d = angDiff(r, last); if (d > maxTurn) maxTurn = d; }
      last = r;
    }
    NOW += 16;
  }
  ok(allFinite && picks.length === 8, 'fige: direction d esquive ferme a chaque image, jamais undefined (' + picks.length + '/8, ' + picks.map(x => x.toFixed(0)).join(',') + ')');
  ok(lateral(picks[0], 180) > 0.6, 'fige: sortie laterale de la trajectoire du tir (angle ' + (picks[0] != null ? picks[0].toFixed(1) : '?') + ')');
  ok(maxTurn < 20, 'fige: direction stable sans tremblement (ecart max ' + maxTurn.toFixed(1) + ' deg)');
  const moved = evalDir(col, g, own, picks[0]);
  ok(moved.dmg < stay * 0.25 + 1, 'fige: le deplacement choisi evite le tir (' + moved.dmg.toFixed(0) + ' vs ' + stay.toFixed(0) + ')');
  // 20c : visee dans l axe du tir : sortie laterale ferme
  NOW = 1700000000000;
  st._c2984 = 180;
  const rAim = T.DODGE(st, null, null, own, SPD, RAD, CFG);
  ok(typeof rAim === 'number' && isFinite(rAim), 'fige: visee dans l axe du tir -> direction ferme (' + rAim + ')');
  ok(lateral(rAim, 180) > 0.6, 'fige: sortie laterale meme visee vers le tir (angle ' + (isFinite(rAim) ? rAim.toFixed(1) : '?') + ')');
  // 20d : Velocity.pick avec un plan Auto Move : plan sur -> plan garde ; plan dangereux + fige -> esquive ferme
  const moveSafe = { ang: 270, goal: [1500, 1200], weight: 0.6, cands: [270, 315, 225] };
  const aSafe = V.pick(st, null, null, own, SPD, RAD, CFG, col, moveSafe);
  ok(aSafe === moveSafe.ang, 'fige: plan Auto Move sur -> direction du plan gardee (' + aSafe + ')');
  const moveBad = { ang: 0, goal: [1800, 1500], weight: 0.6, cands: [0, 45, 315] };
  const aBad = V.pick(st, null, null, own, SPD, RAD, CFG, col, moveBad);
  ok(typeof aBad === 'number' && isFinite(aBad), 'fige: plan dangereux -> direction ferme (' + aBad + ')');
  ok(angDiff(aBad, 0) > 20 && lateral(aBad, 0) > 0.35, 'fige: plan dangereux -> sortie laterale (angle ' + (isFinite(aBad) ? aBad.toFixed(1) : '?') + ')');
  const simBad = evalDir(col, g, own, aBad);
  ok(simBad.dmg < stayDmg(col, g, own) * 0.25 + 1, 'fige: plan dangereux -> le deplacement choisi evite le tir (' + simBad.dmg.toFixed(0) + ')');
  // 20e : projectile de lanceur sur un joueur immobile sans visee : direction ferme, sortie de la zone
  NOW = 1700000000000;
  const stB = mkState({ _c1012: g, _c2984: 0, Projectiles: {
    b: proj(900, 1500, 0, 1200, 720, { owner: 'barley', damage: 1000, _c2047: 30, _c3029: 150, _c3007: 200 })
  } });
  const rB = T.DODGE(stB, null, null, own, SPD, RAD, CFG);
  ok(typeof rB === 'number' && isFinite(rB), 'fige: flaque de Barley sur joueur immobile -> direction ferme (' + rB + ')');
  const colB = collect(stB);
  const stayB = stayDmg(colB, g, own);
  const movedB = evalDir(colB, g, own, rB);
  ok(movedB.dmg < stayB * 0.25 + 1, 'fige: la sortie du joueur immobile evite la flaque (' + movedB.dmg.toFixed(0) + ' vs ' + stayB.toFixed(0) + ')');
  // 20f : ne se rapproche pas de l ennemi en esquissant depuis une position figee
  NOW = 1700000000000;
  const stE = mkState({ _c1012: g, _c2984: 90,
    Players: { en: { id: 'en', name: 'colt', x: 1500, y: 900, hp: 3000, maxHp: 4000, team: 2, range: 2000 } },
    Projectiles: { b: proj(2400, 1500, 180, 2000, 1500, { owner: 'e1', damage: 900 }) } });
  const rE = T.DODGE(stE, null, null, own, SPD, RAD, CFG);
  const colE = collect(stE);
  const simE = evalDir(colE, g, own, rE);
  ok(typeof rE === 'number' && isFinite(rE), 'fige: ennemi au nord -> direction ferme (' + rE + ')');
  ok(Math.hypot(simE.endX - 1500, simE.endY - 900) >= Math.hypot(own[0] - 1500, own[1] - 900) - 5, 'fige: ne se rapproche pas de l ennemi (' + Math.hypot(simE.endX - 1500, simE.endY - 900).toFixed(0) + ')');
}

// ---------- 21. Nani : volee de 3 orbes groupee, zone des le debut, perpendiculaire, immobile ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const own = [1500, 1500];
  const NX = 800, NY = 800;            // Nani au nord-ouest ; axe Nani -> joueur = 45 deg
  const axisDeg = Math.atan2(own[1] - NY, own[0] - NX) * 180 / Math.PI;
  const Pj = {};
  for (let i = 0; i < 3; i++) {
    const sy = NY + [-120, 0, 120][i];
    const hd = Math.atan2(own[1] - sy, own[0] - NX) * 180 / Math.PI;
    Pj['n' + i] = proj(NX, sy, hd, 2000, 3000, { owner: 'nani', damage: 1600, _c2047: 30 });
  }
  const st = mkState({ _c1012: g, _c2984: 0, ownHp: 5400, ownMaxHp: 5400, Projectiles: Pj,
    Players: { na: { id: 'na', name: 'nani', x: NX, y: NY, hp: 5000, maxHp: 5000, team: 2, range: 2400 } } });
  const col = collect(st, own);
  const cz = col.zones.filter(z => z.kind === 'converge');
  ok(cz.length === 1, 'Nani g: une seule zone de convergence pour la volee de 3 (' + cz.length + ')');
  const z0 = cz[0];
  ok(!!z0 && z0.t0 <= 3, 'Nani g: zone active des le debut de la volee (t0=' + (z0 ? z0.t0 : '?') + ')');
  ok(!!z0 && z0.t1 >= 20, 'Nani g: zone gardee jusqu a l impact et apres (t1=' + (z0 ? z0.t1 : '?') + ')');
  ok(!!z0 && z0.r >= 120, 'Nani g: rayon de zone >= 120 px (' + (z0 ? z0.r : '?') + ')');
  ok(!!z0 && z0.dps >= 0.4 * 1600, 'Nani g: zone forte (' + (z0 ? z0.dps.toFixed(0) : '?') + ')');
  ok(!!z0 && typeof z0.sx === 'number' && Math.abs(z0.sx - NX) < 80, 'Nani g: origine de la volee (axe Nani -> joueur) renseignee');
  // immobile, Auto Move eteint : direction ferme des le tick 0
  const picks = [];
  let undef = 0;
  for (let k = 0; k < 12; k++) {
    NOW = 1700000000000 + k * 33;
    const r = T.DODGE(st, null, null, own, SPD, RAD, CFG);
    if (typeof r !== 'number' || !isFinite(r)) undef++; else picks.push(r);
  }
  ok(undef === 0 && picks.length === 12, 'Nani g: 0 image sans direction pendant la volee (' + undef + ' undefined)');
  ok(typeof T.DODGE(st, null, null, own, SPD, RAD, CFG) === 'number', 'Nani g: direction ferme au tick 0');
  const a0 = picks[0];
  // direction a >= 90 deg de l'axe Nani -> joueur (jamais vers Nani)
  const toward = Math.cos((a0 - axisDeg) * D2R);
  ok(toward <= 0.05, 'Nani g: sortie perpendiculaire a l axe Nani -> joueur (angle ' + a0.toFixed(1) + ', cos=' + toward.toFixed(2) + ')');
  // destination hors de la zone de convergence avant l'impact (tArr ~ 15 ticks)
  const far = [own[0] + Math.cos(a0 * D2R) * E.TICK * SPD * 14, own[1] + Math.sin(a0 * D2R) * E.TICK * SPD * 14];
  ok(Math.hypot(far[0] - z0.x, far[1] - z0.y) > 150, 'Nani g: destination a plus de 150 px du point de convergence (' + Math.hypot(far[0] - z0.x, far[1] - z0.y).toFixed(0) + ')');
  // chemin choisi : aucun coup d'orbe ; rester immobile : les 3 orbes touchent
  NOW = 1700000000000;
  const col2 = collect(st, own);
  const colOrbs = { items: col2.items, zones: col2.zones.filter(z => z.kind !== 'converge' && z.kind !== 'enemy'), enemies: [], fans: col2.fans };
  const orbHits = evalDir(colOrbs, g, own, a0).hits;
  const stay = stayDmg(col2, g, own);
  ok(orbHits === 0, 'Nani g: 0 impact d orbe sur le chemin choisi (' + orbHits + ')');
  const stayOrb = (() => {
    // rester immobile face aux orbes seuls : au moins 3 ticks d'impact (3 orbes)
    const m = P.buildModel(colOrbs, RAD, own[0], own[1], STEP), flat = P.getFlat(g);
    const s = P.simulate(m, flat, own[0], own[1], RAD, 0.0001, 0, null);
    return s.hits;
  })();
  ok(stayOrb >= 3, 'Nani g: 3 orbes touchent un joueur immobile (' + stayOrb + ' ticks)');
  ok(evalDir(col2, g, own, a0).dmg < stay * 0.4 + 1, 'Nani g: cout de la sortie tres inferieur a rester (' + evalDir(col2, g, own, a0).dmg.toFixed(0) + ' vs ' + stay.toFixed(0) + ')');
  // un seul orbe Nani visible : zone de repli sur la position du joueur
  const st1 = mkState({ _c1012: g, Projectiles: { n: proj(900, 1500, 0, 2000, 600, { owner: 'nani', damage: 1600 }) } });
  const col1 = collect(st1);
  const cz1 = col1.zones.filter(z => z.kind === 'converge');
  ok(cz1.length === 1 && Math.abs(cz1[0].x - 1500) < 2 && Math.abs(cz1[0].y - 1500) < 2, 'Nani g: une seule orbe visible -> zone sur la position du joueur');
  // groupe de 2 orbes non-Nani convergents : toujours une zone (non-regression)
  const stG = mkState({ _c1012: g, Projectiles: {
    a: proj(800, 1400, Math.atan2(100, 700) * 180 / Math.PI, 1500, 1000, { owner: 'e1', damage: 900 }),
    b: proj(800, 1600, Math.atan2(-100, 700) * 180 / Math.PI, 1500, 1000, { owner: 'e1', damage: 900 })
  } });
  const colG = collect(stG);
  const czG = colG.zones.filter(z => z.kind === 'converge');
  ok(czG.length === 1 && czG[0].t0 <= 3, 'convergent: groupe de 2 orbes -> une zone active tot (' + czG.length + ', t0=' + (czG[0] ? czG[0].t0 : '?') + ')');
}

// ---------- 22. Nani : orbes courbes (direction relue a chaque scan) ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const own = [1500, 1500];
  // 3 orbes partent en eventail large (ecartes de +-22 deg) puis se courbent vers le joueur a chaque scan
  const Pj = {};
  for (let i = 0; i < 3; i++) {
    Pj['c' + i] = { speed: 2000, maxRange: 3000, owner: 'nani', damage: 1600,
      _c3011: [700, 1300 + i * 100], _c2353: -15 + i * 15, _c2932: NOW, _c2047: 30 };
  }
  const st = mkState({ _c1012: g, _c2984: 0, ownHp: 5400, ownMaxHp: 5400, Projectiles: Pj });
  let curvedSeen = false, undef = 0, picks = [];
  for (let k = 0; k < 10; k++) {
    NOW = 1700000000000 + k * 33;
    // courber les orbes vers la position du joueur (la direction change entre deux scans)
    for (const key in Pj) {
      const p = Pj[key];
      const el = (NOW - p._c2932) * 0.001;
      const px = p._c3011[0] + Math.cos(p._c2353 * D2R) * p.speed * (k * 33 * 0.001);
      const py = p._c3011[1] + Math.sin(p._c2353 * D2R) * p.speed * (k * 33 * 0.001);
      const want = Math.atan2(own[1] - py, own[0] - px) * 180 / Math.PI;
      let d = ((want - p._c2353 + 540) % 360) - 180;
      p._c2353 += Math.max(-14, Math.min(14, d * 0.6));
      void el;
    }
    const col = collect(st, own);
    const cz = col.zones.filter(z => z.kind === 'converge');
    if (cz.length && cz[0].curved === 1 && Math.abs(cz[0].x - own[0]) < 2 && Math.abs(cz[0].y - own[1]) < 2) curvedSeen = true;
    const r = T.DODGE(st, null, null, own, SPD, RAD, CFG);
    if (typeof r !== 'number' || !isFinite(r)) undef++; else picks.push(r);
  }
  ok(curvedSeen, 'Nani courbes: volee detectee avec repli sur la position du joueur (curved)');
  ok(undef === 0 && picks.length === 10, 'Nani courbes: direction ferme a chaque scan (' + undef + ' undefined)');
  const axisC = Math.atan2(1500 - 1400, 1500 - 700) * 180 / Math.PI; // axe Nani (700,1400) -> joueur
  const cosA = Math.cos((picks[0] - axisC) * D2R);
  ok(cosA <= 0.35, 'Nani courbes: sortie laterale (angle ' + picks[0].toFixed(1) + ', cos axe=' + cosA.toFixed(2) + ')');
}

// ---------- 23. Nani : coup recu -> reaction immediate et sortie laterale ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const own = [1500, 1500];
  // volee 2 qui touche le joueur (immobile) a t = 16 ticks
  const hd = Math.atan2(own[1] - 800, own[0] - 800) * 180 / Math.PI;
  const st = mkState({ _c1012: g, _c2984: 0, ownHp: 5400, ownMaxHp: 5400,
    Players: { na: { id: 'na', name: 'nani', x: 800, y: 800, hp: 5000, maxHp: 5000, team: 2, range: 2400 } },
    Projectiles: {
      v1: proj(800, 800, hd, 2000, 990, { owner: 'nani', damage: 1600 }),
      v2: proj(800, 700, hd + 2, 2000, 985, { owner: 'nani', damage: 1600 }),
      v3: proj(800, 900, hd - 2, 2000, 985, { owner: 'nani', damage: 1600 })
    } });
  // premier scan : direction d'esquive
  const r0 = T.DODGE(st, null, null, own, SPD, RAD, CFG);
  ok(typeof r0 === 'number' && isFinite(r0), 'Nani coup: direction initiale ferme (' + r0 + ')');
  const prevAng = st.__vbPick ? st.__vbPick.ang : r0;
  // le joueur ne bouge pas (position figee) et prend 1600 degats : 5400 -> 3800
  NOW += 300;
  st.ownHp = 3800;
  const hitR = E.hitReact(st, own, NOW);
  ok(!!hitR && hitR.dmg === 1600, 'Nani coup: coup recu detecte (dmg=' + (hitR ? hitR.dmg : '?') + ')');
  const rHit = T.DODGE(st, null, null, own, SPD, RAD, CFG);
  ok(typeof rHit === 'number' && isFinite(rHit), 'Nani coup: direction ferme apres le coup recu (' + rHit + ')');
  const cosHit = Math.cos((rHit - 45) * D2R);
  ok(cosHit <= 0.2, 'Nani coup: sortie perpendiculaire a l axe Nani -> joueur (angle ' + (isFinite(rHit) ? rHit.toFixed(1) : '?') + ')');
  // nouvelle volee a t = 22 ticks (nouveaux orbes) : direction ferme des le premier scan de la volee
  NOW += 200;
  st.ownHp = 3780; // pas de nouveau coup (bruit de vie < seuil)
  const Pj2 = {};
  for (let i = 0; i < 3; i++) {
    const sy = 800 + [-100, 0, 100][i];
    Pj2['w' + i] = proj(800, sy, Math.atan2(own[1] - sy, own[0] - 800) * 180 / Math.PI, 2000, 3000, { owner: 'nani', damage: 1600 });
  }
  st.Projectiles = Pj2;
  const rNext = T.DODGE(st, null, null, own, SPD, RAD, CFG);
  ok(typeof rNext === 'number' && isFinite(rNext), 'Nani coup: direction ferme des la volee suivante (' + rNext + ')');
  const cosNext = Math.cos((rNext - 45) * D2R);
  ok(cosNext <= 0.15, 'Nani coup: sortie laterale a la volee suivante (angle ' + (isFinite(rNext) ? rNext.toFixed(1) : '?') + ')');
  // avec un plan Auto Move dans l'axe Nani (dangereux) : la volee Nani force une direction ferme hors du plan
  const moveBad = { ang: 45, goal: [1800, 1800], weight: 2.0, cands: [45] };
  const rPlan = V.pick(st, null, null, own, SPD, RAD, CFG, collect(st, own), moveBad);
  ok(typeof rPlan === 'number' && isFinite(rPlan), 'Nani coup: direction ferme meme avec Auto Move actif (' + rPlan + ')');
  ok(Math.cos((rPlan - 45) * D2R) <= 0.15, 'Nani coup: Auto Move actif -> sortie hors de l axe (' + (isFinite(rPlan) ? rPlan.toFixed(1) : '?') + ')');
  // plan Auto Move deja sur (perpendiculaire, hors zone) : garde
  const moveOk = { ang: 315, goal: [1900, 1100], weight: 0.4, cands: [315] };
  const rPlanOk = V.pick(st, null, null, own, SPD, RAD, CFG, collect(st, own), moveOk);
  ok(typeof rPlanOk === 'number' && isFinite(rPlanOk), 'Nani coup: plan Auto Move sur -> direction ferme (' + rPlanOk + ')');
  // coup recu sans aucune volee visible : sortie laterale ferme quand meme
  st.Projectiles = {};
  const stNo = mkState({ _c1012: g, ownHp: 4600, ownMaxHp: 5400, _c2984: 45,
    Players: { na: { id: 'na', name: 'nani', x: 800, y: 800, hp: 5000, maxHp: 5000, team: 2, range: 2400 } } });
  NOW += 100;
  E.hitReact(stNo, own, NOW - 50);
  stNo.ownHp = 3000; // coup recu entre deux scans
  const rNoVolley = T.DODGE(stNo, null, null, own, SPD, RAD, CFG);
  ok(typeof rNoVolley === 'number' && isFinite(rNoVolley) && Math.cos((rNoVolley - 45) * D2R) <= 0.2,
    'Nani coup: sans volee visible -> sortie laterale ferme (' + rNoVolley + ')');
}

// ---------- 24. Nani : latence du crochet et urgence ----------
{
  NOW = 1700000000000;
  const g = makeGrid(20, 20);
  const own = [1500, 1500];
  const Pj = {};
  for (let i = 0; i < 3; i++) {
    const sy = 800 + [-100, 0, 100][i];
    Pj['n' + i] = proj(800, sy, Math.atan2(own[1] - sy, own[0] - 800) * 180 / Math.PI, 2000, 3000, { owner: 'nani', damage: 1600 });
  }
  const st = mkState({ _c1012: g, _c2984: 0, ownHp: 5400, ownMaxHp: 5400, Projectiles: Pj });
  // latence du crochet : la meme sortie coute plus cher quand la latence augmente
  const col = collect(st, own);
  const prevLat = globalThis.__VB_DODGE_TUNE.hookLatMs;
  globalThis.__VB_DODGE_TUNE.hookLatMs = 0;
  const d0 = evalDir(col, g, own, 45).dmg, e0 = evalDir(col, g, own, 135).dmg;
  globalThis.__VB_DODGE_TUNE.hookLatMs = 120;
  const d1 = evalDir(col, g, own, 45).dmg, e1 = evalDir(col, g, own, 135).dmg;
  globalThis.__VB_DODGE_TUNE.hookLatMs = prevLat;
  ok(d1 > d0 && e1 > e0, 'Nani latence: hookLatMs pris en compte (plein axe ' + d0.toFixed(0) + ' -> ' + d1.toFixed(0) + ', sortie ' + e0.toFixed(0) + ' -> ' + e1.toFixed(0) + ')');
  // urgence : quand l'impact est proche (< 0.35 s), le moteur signale l'urgence pour le crochet
  let urgentSeen = false, urgentAng = null;
  for (let k = 0; k < 14; k++) {
    NOW = 1700000000000 + k * 33;
    T.DODGE(st, null, null, own, SPD, RAD, CFG);
    if (st.__vbUrgent) { urgentSeen = true; urgentAng = st.__vbUrgentAng; }
  }
  ok(urgentSeen && typeof urgentAng === 'number' && isFinite(urgentAng), 'Nani latence: urgence signalee (__vbUrgent) avec angle ferme quand l impact approche');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

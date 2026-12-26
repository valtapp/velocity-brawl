// Tests v19 : scénarios synthétiques sur le JS extrait de l'APK (bloc moteur).
// Usage : node test_v19.js <fichier_js>
const fs = require('fs');
// horloge figée : les scénarios ne dépendent pas du temps d'exécution
Date.now = () => 1700000000000;
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const mark = '// ===== Velocity Brawl v19 : moteur de dodge';
const i = src.indexOf(mark);
if (i < 0) throw new Error('bloc moteur v19 introuvable');
const engCode = src.slice(i);

// --- évaluation du bloc moteur dans un contexte isolé
globalThis.__VB_ENGINE = 'velocity';
const g = globalThis;
new Function(engCode + '\n//# sourceURL=engine_v19.js')();
const T = globalThis.__VB_TEST;
const ENG = T.ENG;
const pickV = (state, ownPos, ownSpd, ownRad, cfg) => T.VELOCITY.pick(state, null, null, ownPos, ownSpd, ownRad, cfg);
const D2R = Math.PI / 180;
const TICK = 1 / 30;
const H = 40;

let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } }

function P(o) {
  const now = Date.now();
  return Object.assign({
    _c3011: [0, 0], _c2353: 0, speed: 1000, maxRange: 3000, _c2932: now, _c3007: 0,
    _c2047: 25, damage: 1000, _c3028: false, _c3029: 0, _c3016: null,
    _c3014: true, _c3025: false, _c3006: false, _c3026: 0, _c3027: 0
  }, o);
}
function st(props) { return Object.assign({ _c2984: 0, Projectiles: {} }, props || {}); }

// --- vérificateur indépendant : le joueur suit dir (deg) pendant 40 ticks.
// Retourne { hit, wall, zoneHit, clear }.
function verify(state, ownPos, ownSpd, ownRad, dirDeg, cfg) {
  const col = ENG.collectAll(state, null, ownPos, ownRad, cfg || { vision: 10 });
  const step = ownSpd * TICK;
  const grid = state._c1012 || null;
  const items = col.items, zones = col.zones;
  const sim = items.map(it => ({ x: it.x, y: it.y }));
  const ux = Math.cos(dirDeg * D2R), uy = Math.sin(dirDeg * D2R);
  let px = ownPos[0], py = ownPos[1];
  let hit = 0, wall = 0, zoneHit = 0, minC = 1e9;
  for (let t = 1; t <= H; t++) {
    if (t > 1) { px += ux * step; py += uy * step; }
    if (grid && ENG.blockedAt(grid, px, py, ownRad) && !wall) wall = t;
    for (let j = 0; j < items.length; j++) {
      const L = items[j], s = sim[j];
      if (t < L.pre || t > L.arrival) continue;
      if (t > L.pre) {
        if (L.homing) {
          const ax = px - s.x, ay = py - s.y, al = Math.hypot(ax, ay) || 1;
          s.x += ax / al * L.speedTick; s.y += ay / al * L.speedTick;
        } else { s.x += L.vx; s.y += L.vy; }
      }
      const c = Math.hypot(px - s.x, py - s.y) - (ownRad + L.baseRad);
      if (c < minC) minC = c;
      if (c < 0 && !hit) hit = t;
    }
    for (let z = 0; z < zones.length; z++) {
      const Z = zones[z];
      if (t < Z.t0 || t > Z.t1) continue;
      const rr = Z.t1 > Z.t0 ? Z.r + (Z.r - Z.r) * ((t - Z.t0) / (Z.t1 - Z.t0)) : Z.r;
      const cz = Math.hypot(px - Z.x, py - Z.y) - rr - ownRad;
      if (cz < minC) minC = cz;
      if (cz < 0 && !zoneHit) zoneHit = t;
    }
  }
  return { hit, wall, zoneHit, clear: minC };
}
function dirChosen(a, ref) { return a === undefined ? ref : a; }

const OWN = [0, 0], SPD = 800, RAD = 40, CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };

// 1. tir simple : balle de face arrivant sur le joueur, direction de référence vers la balle (0 deg)
{
  const s = st({ Projectiles: { a: P({ _c3011: [-300, 0], _c2353: 0, speed: 1200 }) } });
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = dirChosen(a, 0);
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  ok(a !== undefined && a !== 0, 'simple: esquive (angle=' + a + ')');
  ok(v.hit === 0 && v.wall === 0 && v.zoneHit === 0, 'simple: trajectoire sure ' + JSON.stringify(v));
  ok(Math.abs(((d + 540) % 360) - 180) > 10, 'simple: direction non colinéaire à la balle (' + d + ')');
}

// 2. rafale Shelly : 3 projectiles en éventail
{
  const s = st({ Projectiles: {
    a: P({ _c3011: [-400, -40], _c2353: -5, speed: 1100 }),
    b: P({ _c3011: [-400, 0], _c2353: 0, speed: 1100 }),
    c: P({ _c3011: [-400, 40], _c2353: 5, speed: 1100 }) } });
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = dirChosen(a, 0);
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  ok(a !== undefined, 'shelly: esquive');
  ok(v.hit === 0, 'shelly: aucune touche ' + JSON.stringify(v));
}

// 3. rafale Colt : 2 balles successives sur la même ligne (la 2e plus tard)
{
  const now = Date.now();
  const s = st({ Projectiles: {
    a: P({ _c3011: [-300, 0], _c2353: 0, speed: 1600 }),
    b: P({ _c3011: [-900, 0], _c2353: 0, speed: 1600 }) } });
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = dirChosen(a, 0);
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  ok(a !== undefined, 'colt: esquive');
  ok(v.hit === 0, 'colt: aucune touche ' + JSON.stringify(v));
}

// 4. Nani : 3 projectiles convergent vers (120,0) puis s'arrêtent un peu derrière
{
  // rayons : depuis (-420,-210), (-420,210), (-520,0) vers P=(120,0)
  function aim(sx, sy, Px, Py) {
    const dx = Px - sx, dy = Py - sy;
    return Math.atan2(dy, dx) / D2R;
  }
  const Px = 400, Py = 0;
  const s1 = [-300, -260], s2 = [-300, 260], s3 = [-450, 0];
  const d1 = Math.hypot(Px - s1[0], Py - s1[1]), d2 = Math.hypot(Px - s2[0], Py - s2[1]), d3 = Math.hypot(Px - s3[0], Py - s3[1]);
  const s = st({ Projectiles: {
    a: P({ _c3011: s1, _c2353: aim(s1[0], s1[1], Px, Py), speed: 1500, maxRange: d1 + 50 }),
    b: P({ _c3011: s2, _c2353: aim(s2[0], s2[1], Px, Py), speed: 1500, maxRange: d2 + 50 }),
    c: P({ _c3011: s3, _c2353: aim(s3[0], s3[1], Px, Py), speed: 1500, maxRange: d3 + 50 }) }, _c2984: 0 });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  const conv = col.zones.filter(z => z.kind === 'converge');
  ok(conv.length >= 1, 'nani: zone de convergence détectée (' + conv.length + ')');
  ok(conv.length >= 1 && Math.hypot(conv[0].x - Px, conv[0].y - Py) < 25, 'nani: point de convergence ~(400,0) ' + (conv[0] && conv[0].x + ',' + conv[0].y));
  // direction de référence vers le point de convergence : le dodge ne doit pas y aller
  const refDeg = Math.atan2(Py - OWN[1], Px - OWN[0]) / D2R;
  s._c2984 = refDeg;
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = dirChosen(a, refDeg);
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  ok(a !== undefined && Math.abs(((a - refDeg + 540) % 360) - 180) > 20, 'nani: ne part pas vers la zone (angle=' + a + ', ref=' + refDeg + ')');
  ok(v.hit === 0 && v.zoneHit === 0, 'nani: aucune zone traversée ' + JSON.stringify(v));
}

// 5. lobé (Barley) : explosion à 300 px, rayon 120 ; portée max 2000 → la zone est au point d'impact réel
{
  // départ (-466.7,0), vol 840 px à 1800 px/s = 14 ticks, explosion à (373.3,0) r=120 ;
  // le joueur tout droit (0 deg) arrive dans la zone au tick 14.
  const s = st({ Projectiles: { a: P({ _c3011: [-466.7, 0], _c2353: 0, speed: 1800, maxRange: 840, _c3029: 120, _c2047: 20 }) }, _c2984: 0 });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  const imp = col.zones.filter(z => z.kind === 'impact');
  ok(imp.length === 1, 'lobé: une zone d\'impact');
  ok(imp.length === 1 && Math.abs(imp[0].x - 373.3) < 1 && Math.abs(imp[0].r - 120) < 1, 'lobé: zone réelle à (373.3,0) r=120 (pas 840) ' + (imp[0] && imp[0].x + ',' + imp[0].r));
  const vStraight = verify(s, OWN, SPD, RAD, 0, CFG);
  ok(vStraight.zoneHit > 0, 'lobé: tout droit entre dans la zone au tick ' + vStraight.zoneHit);
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = dirChosen(a, 0);
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  ok(v.hit === 0 && v.zoneHit === 0, 'lobé: trajectoire hors zone ' + JSON.stringify(v));
}

// 6. tête chercheuse
{
  // brawler regarde vers le projectile (180 deg) : tout droit = collision, esquive perpendiculaire = fuite
  const s = st({ Projectiles: { a: P({ _c3011: [-350, 0], _c2353: 0, speed: 600, maxRange: 3000, _c3028: true }) }, _c2984: 180 });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  ok(col.items.length === 1 && col.items[0].homing === true, 'homing: détecté comme tête chercheuse');
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = dirChosen(a, 180);
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  ok(a !== undefined, 'homing: esquive (angle=' + a + ')');
  ok(verify(s, OWN, SPD, RAD, 180, CFG).hit > 0, 'homing: tout droit est bien touché');
  ok(v.hit === 0, 'homing: aucune touche (re-axe simulé) ' + JSON.stringify(v));
}

// 7. zone persistante (nuage / flaque) : _c3016 long, rayon 90
{
  const s = st({ Projectiles: { a: P({ _c3011: [-250, 0], _c2353: 0, speed: 800, maxRange: 250, _c3029: 90, _c3016: 2.0 }) }, _c2984: 0 });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  const per = col.zones.filter(z => z.kind === 'persistent');
  const imp = col.zones.filter(z => z.kind === 'impact');
  ok(per.length === 1 && per[0].t1 > per[0].t0 + 10, 'zone persistante: zone longue durée (' + (per[0] && per[0].t0 + '..' + per[0].t1) + ')');
  ok(imp.length === 1 && Math.hypot(imp[0].x, imp[0].y) < 5, 'zone persistante: au point d\'impact (0,0)');
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = dirChosen(a, 0);
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  ok(v.zoneHit === 0, 'zone persistante: on sort de la zone sans la traverser ' + JSON.stringify(v));
}

// 8. ennemi collé (corps-à-corps) devant, direction de référence vers lui
{
  const s = st({ Enemies: [{ x: 300, y: 0, radius: 40, melee: true }], _c2984: 0 });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  ok(col.enemies.length === 1 && col.enemies[0].r === 40 + RAD + 130, 'ennemi: marge corps-à-corps 130 (' + (col.enemies[0] && col.enemies[0].r) + ')');
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = dirChosen(a, 0);
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  ok(a !== undefined && Math.abs(((a - 0 + 540) % 360) - 180) > 45, 'ennemi: direction opposée/écartée (angle=' + a + ')');
  ok(v.zoneHit === 0, 'ennemi: ne s\'approche pas ' + JSON.stringify(v));
}

// 9. mur à côté : la fuite ne doit pas pousser dans la tuile bloquée
{
  const grid = { __bounds: { w: 4, h: 4 } };
  for (let x = 0; x < 4; x++) { grid[x] = []; for (let y = 0; y < 4; y++) grid[x][y] = { _c3033: false }; }
  grid[1][0] = { _c3033: true }; // tuile x 300..600, y 0..300 (devant)
  grid[2][0] = { _c3033: true }; // tuile x 600..900, y 0..300 (devant)
  const s = st({ _c1012: grid, Projectiles: { a: P({ _c3011: [0, -400], _c2353: 90, speed: 1200 }) }, _c2984: 0 });
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = dirChosen(a, 0);
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  ok(a !== undefined, 'mur: esquive');
  ok(v.wall === 0 && v.hit === 0, 'mur: pas dans un mur, pas touché ' + JSON.stringify(v));
  // vérifie aussi que la direction "droite" (+) est bien jugée bloquante
  const vr = verify(s, OWN, SPD, RAD, 0, CFG);
  ok(vr.wall > 0, 'mur: la direction vers la tuile bloquée est bien détectée (' + vr.wall + ')');
}

// 10. tri par temps d'impact et limite à 64
{
  const now = Date.now();
  const projs = {};
  for (let k = 0; k < 80; k++) {
    // distance variée : de 200 à 4000 px ; les plus proches = plus urgents
    const dist = 200 + (79 - k) * 47;
    projs['p' + k] = P({ _c3011: [-dist, 0], _c2353: 0, speed: 1000, maxRange: 5000, _c2932: now });
  }
  const s = st({ Projectiles: projs });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  ok(col.items.length === 64, 'tri: 64 menaces gardées (' + col.items.length + ')');
  let sorted = true, urgents = true;
  for (let k = 1; k < col.items.length; k++) if (col.items[k].tImpact < col.items[k - 1].tImpact) sorted = false;
  for (let k = 0; k < col.items.length; k++) if (col.items[k].tImpact > 96) urgents = false; if (col.items[0].tImpact > 8) urgents = false;
  ok(sorted, 'tri: temps d\'impact croissant');
  ok(urgents, 'tri: les plus urgentes gardées (max tImpact=' + col.items[col.items.length - 1].tImpact.toFixed(1) + ')');
}

// 11. marge de sécurité proportionnelle à la vitesse du tir
{
  const s1 = st({ Projectiles: { a: P({ _c3011: [-300, 0], _c2353: 0, speed: 500 }) } });
  const s2 = st({ Projectiles: { a: P({ _c3011: [-300, 0], _c2353: 0, speed: 2500 }) } });
  const m1 = ENG.collectAll(s1, null, OWN, RAD, CFG).items[0].margin;
  const m2 = ENG.collectAll(s2, null, OWN, RAD, CFG).items[0].margin;
  ok(m1 >= 8 && m2 > m1 && m2 <= 70, 'marge: proportionnelle à la vitesse (lent=' + m1.toFixed(1) + ', rapide=' + m2.toFixed(1) + ')');
}

// 12. cache de carte : l'empreinte change si le contenu change (même objet)
{
  const g1 = { __bounds: { w: 2, h: 2 }, 0: [{ _c3033: false }, { _c3033: false }], 1: [{ _c3033: false }, { _c3033: false }] };
  const s1 = ENG.tileFlags(g1);
  g1[1][1]._c3033 = true;
  const s2 = ENG.tileFlags(g1);
  ok(s1 !== s2 && s2 !== s1 && s2.indexOf('1') >= 0, 'carte: empreinte modifiée quand la carte change');
}

// 13. repli Velocity en mode Anode (sans lib native en Node, Anode rend undefined → Velocity prend le relais)
{
  globalThis.__VB_ENGINE = 'anode';
  const s = st({ Projectiles: { a: P({ _c3011: [-300, 0], _c2353: 0, speed: 1200 }) } });
  const a = T.DODGE(s, null, null, OWN, SPD, RAD, CFG);
  ok(a !== undefined, 'repli: mode anode sans Anode natif → Velocity donne une direction (' + a + ')');
  globalThis.__VB_ENGINE = 'both';
  const b = T.DODGE(s, null, null, OWN, SPD, RAD, CFG);
  ok(b !== undefined, 'repli: mode both → Velocity donne une direction (' + b + ')');
  globalThis.__VB_ENGINE = 'velocity';
}

// 14. tête chercheuse : Anode reçoit bien les paramètres de virage (analyse du code du pont)
{
  const anodeBlock = engCode.slice(engCode.indexOf('var __ANODE'), engCode.indexOf('function __ANODE_PICK'));
  ok(anodeBlock.indexOf('L.homing ? L.ttl : 0') >= 0, 'anode: ticks de virage = ttl si tête chercheuse (in[10])');
  ok(anodeBlock.indexOf('L.homing ? TURN_COS : 1') >= 0, 'anode: cos virage max par tick (in[13])');
  ok(anodeBlock.indexOf('areaBuf, nz') >= 0 || anodeBlock.indexOf('areaBuf') >= 0, 'anode: zones passées au noyau (areas)');
  ok(anodeBlock.indexOf('SMALL_DEG = 2.5') >= 0 && anodeBlock.indexOf('SMALL_GAP = 6') >= 0, 'anode: seuil 2.5 deg + hysteresis 6 deg');
  ok(anodeBlock.indexOf('E.tileFlags(grid)') >= 0, 'anode: cache carte par empreinte');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

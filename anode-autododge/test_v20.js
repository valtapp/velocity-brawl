// Tests v20 : scénarios synthétiques sur le JS extrait de l'APK (bloc moteur).
// Pam et éventails : distance courte/moyenne/longue, centre/bord du cône, éventail serré,
// deux éventails croisés, affinage fin, coût CPU.
// Usage : node test_v20.js <fichier_js>
const fs = require('fs');
Date.now = () => 1700000000000; // horloge figée
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const mark = '// ===== Velocity Brawl v20 : moteur de dodge';
const i = src.indexOf(mark);
if (i < 0) throw new Error('bloc moteur v20 introuvable');
const engCode = src.slice(i);

globalThis.__VB_ENGINE = 'velocity';
new Function(engCode + '\n//# sourceURL=engine_v20.js')();
const T = globalThis.__VB_TEST;
const ENG = T.ENG, PLAN = T.PLAN;
const pickV = (state, ownPos, ownSpd, ownRad, cfg) => T.VELOCITY.pick(state, null, null, ownPos, ownSpd, ownRad, cfg);
const D2R = Math.PI / 180, TICK = 1 / 30, H = 40;

let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } }

function P(o) {
  const now = 1700000000000;
  return Object.assign({
    _c3011: [0, 0], _c2353: 0, speed: 1000, maxRange: 3000, _c2932: now, _c3007: 0,
    _c2047: 25, damage: 1000, _c3028: false, _c3029: 0, _c3016: null,
    _c3014: true, _c3025: false, _c3006: false, _c3026: 0, _c3027: 0
  }, o);
}
function st(props) { return Object.assign({ _c2984: 0, Projectiles: {} }, props || {}); }

// Éventail type Pam : n projectiles depuis apex, axe pointé vers (ax, ay) depuis l'apex, ouverture totale `span` deg.
function fan(prefix, owner, apex, aim, span, n, speed, range, rad, extra) {
  const base = Math.atan2(aim[1] - apex[1], aim[0] - apex[0]) / D2R;
  const out = {};
  for (let k = 0; k < n; k++) {
    const f = n === 1 ? 0.5 : k / (n - 1);
    const a = base - span / 2 + span * f;
    out[prefix + k] = P(Object.assign({
      _c3011: [apex[0], apex[1]], _c2353: a, speed: speed, maxRange: range,
      _c2047: rad, owner: owner, _c2932: 1700000000000 + (k % 2) // 0 ou 1 ms : même volée
    }, extra || {}));
  }
  return out;
}

// Vérificateur indépendant : le joueur suit dirDeg pendant 40 ticks.
// Retourne { hits (nombre de ticks-touches), first, clear }.
function verify(state, ownPos, ownSpd, ownRad, dirDeg, cfg) {
  const col = ENG.collectAll(state, null, ownPos, ownRad, cfg || { vision: 10 });
  const step = ownSpd * TICK;
  const items = col.items, zones = col.zones;
  const sim = items.map(it => ({ x: it.x, y: it.y }));
  const ux = Math.cos(dirDeg * D2R), uy = Math.sin(dirDeg * D2R);
  let px = ownPos[0], py = ownPos[1], hits = 0, first = 0, minC = 1e9;
  for (let t = 1; t <= H; t++) {
    if (t > 1) { px += ux * step; py += uy * step; }
    let hitT = 0;
    for (let j = 0; j < items.length; j++) {
      const L = items[j], s = sim[j];
      if (t < L.pre || t > L.arrival) continue;
      if (t > L.pre) {
        if (L.homing) { const ax = px - s.x, ay = py - s.y, al = Math.hypot(ax, ay) || 1; s.x += ax / al * L.speedTick; s.y += ay / al * L.speedTick; }
        else { s.x += L.vx; s.y += L.vy; }
      }
      const c = Math.hypot(px - s.x, py - s.y) - (ownRad + L.baseRad);
      if (c < minC) minC = c;
      if (c < 0) { hits++; hitT = 1; }
    }
    for (let z = 0; z < zones.length; z++) {
      const Z = zones[z];
      if (t < Z.t0 || t > Z.t1) continue;
      const cz = Math.hypot(px - Z.x, py - Z.y) - Z.r - ownRad;
      if (cz < minC) minC = cz;
      if (cz < 0) { hits++; hitT = 1; }
    }
    if (hitT && !first) first = t;
  }
  return { hits, first, clear: minC };
}

const OWN = [0, 0], SPD = 800, RAD = 40, CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
const PX = { rad: 18, speed: 2200 };

// ---------- 1. Détection d'une volée Pam
{
  const s = st({ Projectiles: fan('b', 7, [-500, 0], [0, 0], 70, 9, PX.speed, 2200, PX.rad) });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  ok(col.fans.length === 1, 'pam: une volée détectée (' + col.fans.length + ')');
  const F = col.fans[0];
  ok(F && F.count === 9, 'pam: 9 boulons groupés (' + (F && F.count) + ')');
  ok(F && Math.abs(F.axis) < 2 && Math.abs(F.span - 70) < 1, 'pam: axe ~0°, ouverture ~70° (axe=' + (F && F.axis.toFixed(1)) + ', span=' + (F && F.span.toFixed(1)) + ')');
}

// ---------- 2 à 7. Pam : distance courte / moyenne / longue, joueur au centre ou au bord
function pamCase(name, dist, side, maxHits) {
  const apex = [-dist, 0];
  const s = st({ Projectiles: fan('b', 7, apex, [0, 0], 70, 9, PX.speed, 2200, PX.rad), _c2984: 0 });
  // côté du joueur : 0 = centre du cône, +1 = vers le bord (décalage latéral) ; on garde le joueur dans le cône
  const halfW = dist * Math.tan(35 * D2R);
  const ownPos = [0, side * halfW * 0.8];
  s._c2984 = Math.atan2(-ownPos[1], -ownPos[0]) / D2R;
  const a = pickV(s, ownPos, SPD, RAD, CFG);
  const d = a === undefined ? s._c2984 : a;
  const v = verify(s, ownPos, SPD, RAD, d, CFG);
  // tout droit (référence) pour comparaison
  const vRef = verify(s, ownPos, SPD, RAD, s._c2984, CFG);
  console.log('  ' + name + ': angle=' + (a === undefined ? 'droit' : a.toFixed(1)) + ' hits=' + v.hits + ' (droit: ' + vRef.hits + ') clear=' + v.clear.toFixed(1));
  ok(a !== undefined, name + ': esquive décidée');
  ok(v.hits <= maxHits, name + ': au plus ' + maxHits + ' boulon(s), reçu ' + v.hits);
  ok(v.hits <= vRef.hits, name + ': ne fait pas pire que tout droit (' + v.hits + ' vs ' + vRef.hits + ')');
  return { a, d, v };
}
// distance courte : le temps de sortie est très court, 1 impact au bord est toléré
pamCase('pam courte centre', 260, 0, 2); // à 260 px au centre, 2 impacts est le minimum physique (vérifié par balayage)
pamCase('pam courte bord', 260, 1, 1);
pamCase('pam moyenne centre', 550, 0, 1);
pamCase('pam moyenne bord', 550, 1, 1);
pamCase('pam longue centre', 900, 0, 1);
pamCase('pam longue bord', 900, 1, 1);

// ---------- 8. Éventail serré (5 projectiles, ouverture 18°)
{
  const s = st({ Projectiles: fan('b', 3, [-500, 0], [0, 0], 18, 5, 1800, 1800, 16), _c2984: 0 });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  ok(col.fans.length === 1 && Math.abs(col.fans[0].span - 18) < 1, 'serré: éventail 18° détecté');
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = a === undefined ? 0 : a;
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  const vRef = verify(s, OWN, SPD, RAD, 0, CFG);
  console.log('  serré: angle=' + (a === undefined ? 'droit' : a.toFixed(1)) + ' hits=' + v.hits + ' (droit: ' + vRef.hits + ')');
  ok(a !== undefined && v.hits <= 1, 'serré: esquive <= 1 impact (' + v.hits + ')');
  ok(v.hits <= vRef.hits, 'serré: pas pire que tout droit');
  ok(Math.abs(((d + 540) % 360) - 180) > 30, 'serré: sortie latérale (' + d.toFixed(1) + ')');
}

// ---------- 9. Deux éventails croisés (deux tireurs, même instant)
{
  const proj = Object.assign({},
    fan('a', 1, [-520, -180], [0, 0], 60, 9, PX.speed, 2200, PX.rad),
    fan('b', 2, [-520, 180], [0, 0], 60, 9, PX.speed, 2200, PX.rad));
  const s = st({ Projectiles: proj, _c2984: 0 });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  ok(col.fans.length === 2, 'croisés: deux éventails détectés (' + col.fans.length + ')');
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = a === undefined ? 0 : a;
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  const vRef = verify(s, OWN, SPD, RAD, 0, CFG);
  // minimum physique : balayage exhaustif 360° au pas de 1°
  const modelC = PLAN.buildModel(col, RAD);
  let brute = 999;
  for (let ang = 0; ang < 360; ang += 1) {
    const e = PLAN.simulate(modelC, null, OWN[0], OWN[1], RAD, SPD * TICK, ang * D2R);
    if (e.hits < brute) brute = e.hits;
  }
  console.log('  croisés: angle=' + (a === undefined ? 'droit' : a.toFixed(1)) + ' hits=' + v.hits + ' (droit: ' + vRef.hits + ', minimum physique: ' + brute + ')');
  ok(v.hits <= brute, 'croisés: atteint le minimum physique (' + v.hits + ' vs ' + brute + ')');
  ok(v.hits <= 2, 'croisés: au plus 2 impacts (' + v.hits + ')');
  ok(v.hits <= vRef.hits, 'croisés: pas pire que tout droit');
}

// ---------- 10. Candidats : perpendiculaires à l'axe et sorties de cône présents
{
  const s = st({ Projectiles: fan('b', 7, [-500, 0], [0, 0], 70, 9, PX.speed, 2200, PX.rad), _c2984: 0 });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  const c = PLAN.candidates(col, 0, CFG, OWN);
  const has = (deg) => c.some(x => Math.abs(((x - deg + 540) % 360) - 180) < 1.5);
  ok(has(90) && has(270), 'candidats: perpendiculaires à l\'axe (90°, 270°)');
  ok(has(35 + 8) && has(-35 - 8), 'candidats: sorties par les bords du cône (±43°)');
  ok(c.length >= 26, 'candidats: ' + c.length + ' directions');
}

// ---------- 11. Affinage fin : une direction entre deux pas grossiers est trouvée
{
  // Pam moyenne : vérifie que la meilleure direction n'est pas toujours un multiple de 360/21 et que l'affinage aide
  const s = st({ Projectiles: fan('b', 7, [-550, 0], [0, 0], 70, 9, PX.speed, 2200, PX.rad), _c2984: 0 });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  const dirs = PLAN.bestDirs(col, null, OWN[0], OWN[1], RAD, SPD * TICK, 0, CFG, 32);
  ok(dirs.length >= 8 && dirs.length <= 32, 'affinage: ' + dirs.length + ' directions (max 32)');
  const nonGrid = dirs.some(x => Math.abs(x.a / (360 / 21) - Math.round(x.a / (360 / 21))) > 0.05);
  ok(nonGrid, 'affinage: directions hors pas grossier présentes');
}

// ---------- 12. Score : un frôlement sans impact vaut mieux qu'un impact
{
  const mk = (hits, coneT, clear) => ({ wall: 0, hits, coneT, clear });
  ok(PLAN.better(mk(0, 5, 1), mk(1, 0, 50)), 'score: 0 impact > 1 impact');
  ok(PLAN.better(mk(0, 2, 1), mk(0, 8, 50)), 'score: moins de temps dans le cône > marge');
  ok(PLAN.better(mk(0, 2, 30), mk(0, 2, 10)), 'score: à égalité, plus grande marge');
  ok(PLAN.better(mk(0, 2, -5), mk(1, 0, 1)), 'score: frôler sans toucher > toucher');
}

// ---------- 13. Coût CPU : < 0.3 ms par appel (Pam 9 boulons + 2e éventail, cas moyen)
{
  const proj = Object.assign({},
    fan('a', 1, [-520, -180], [0, 0], 60, 9, PX.speed, 2200, PX.rad),
    fan('b', 2, [-520, 180], [0, 0], 60, 9, PX.speed, 2200, PX.rad));
  const calls = [];
  let total = 0;
  for (let r = 0; r < 200; r++) {
    // le joueur et la direction changent un peu à chaque appel
    const own = [0, (r % 7) * 4 - 12];
    const s = st({ Projectiles: proj, _c2984: (r * 13) % 360 });
    const t0 = process.hrtime.bigint();
    T.VELOCITY.pick(s, null, null, own, SPD, RAD, CFG);
    const dt = Number(process.hrtime.bigint() - t0) / 1e6;
    total += dt; calls.push(dt);
  }
  calls.sort((a, b) => a - b);
  const avg = total / calls.length, p95 = calls[Math.floor(calls.length * 0.95)];
  console.log('  coût: moyenne=' + avg.toFixed(3) + ' ms, p95=' + p95.toFixed(3) + ' ms');
  ok(avg < 0.3, 'coût: moyenne < 0.3 ms (' + avg.toFixed(3) + ')');
  ok(p95 < 1.0, 'coût: p95 < 1 ms (' + p95.toFixed(3) + ')');
}

// ---------- 14. 3 moteurs : Anode (sans lib native → repli Velocity) et both passent par le planificateur v20
{
  const s = st({ Projectiles: fan('b', 7, [-500, 0], [0, 0], 70, 9, PX.speed, 2200, PX.rad), _c2984: 0 });
  globalThis.__VB_ENGINE = 'anode';
  const a = T.DODGE(s, null, null, OWN, SPD, RAD, CFG);
  ok(a !== undefined, 'repli anode: direction donnée (' + (a !== undefined && a.toFixed(1)) + ')');
  if (a !== undefined) ok(verify(s, OWN, SPD, RAD, a, CFG).hits <= 1, 'repli anode: <= 1 impact');
  globalThis.__VB_ENGINE = 'both';
  const b = T.DODGE(s, null, null, OWN, SPD, RAD, CFG);
  ok(b !== undefined, 'repli both: direction donnée');
  globalThis.__VB_ENGINE = 'velocity';
  const anodeBlock = engCode.slice(engCode.indexOf('var __ANODE'), engCode.indexOf('function __ANODE_PICK'));
  ok(anodeBlock.indexOf('__VB_PLAN.bestDirs') >= 0 && anodeBlock.indexOf('api.plan(eng, routeBuf, nc, 1)') >= 0,
    'anode: 32 routes candidates passées au noyau');
  ok(anodeBlock.indexOf('Memory.alloc(32 * 288)') >= 0, 'anode: tampon de 32 routes');
}

// ---------- 15. Collecte inchangée : les tests v19 (tir simple, Nani, lobé, etc.) restent valides
{
  const s = st({ Projectiles: { a: P({ _c3011: [-300, 0], _c2353: 0, speed: 1200 }) }, _c2984: 0 });
  const a = pickV(s, OWN, SPD, RAD, CFG);
  const d = a === undefined ? 0 : a;
  ok(a !== undefined && verify(s, OWN, SPD, RAD, d, CFG).hits === 0, 'tir simple: esquivé sans impact (angle=' + (a !== undefined && a.toFixed(1)) + ')');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

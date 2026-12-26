// Tests v21 : Brock (roquette directe + explosion, super pluie de roquettes), zones au sol,
// score par dégâts attendus. JS extrait de l'APK, scénarios synthétiques.
// Usage : node test_v21.js <fichier_js>
const fs = require('fs');
Date.now = () => 1700000000000; // horloge figée
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const mark = '// ===== Velocity Brawl v21 : moteur de dodge';
const i = src.indexOf(mark);
if (i < 0) throw new Error('bloc moteur v21 introuvable');
const engCode = src.slice(i);

globalThis.__VB_ENGINE = 'velocity';
new Function(engCode + '\n//# sourceURL=engine_v21.js')();
const T = globalThis.__VB_TEST;
const ENG = T.ENG, PLAN = T.PLAN;
const pickV = (state, ownPos, ownSpd, ownRad, cfg) => T.VELOCITY.pick(state, null, null, ownPos, ownSpd, ownRad, cfg);
const D2R = Math.PI / 180, TICK = 1 / 30, H = 40, NOW = 1700000000000;

let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } }

function P(o) {
  return Object.assign({
    _c3011: [0, 0], _c2353: 0, speed: 1000, maxRange: 3000, _c2932: NOW, _c3007: 0,
    _c2047: 25, damage: 1000, _c3028: false, _c3029: 0, _c3016: null,
    _c3014: true, _c3025: false, _c3006: false, _c3026: 0, _c3027: 0
  }, o);
}
function st(props) { return Object.assign({ _c2984: 0, Projectiles: {} }, props || {}); }
function aim(ax, ay, tx, ty) { return Math.atan2(ty - ay, tx - ax) / D2R; }
function dist(ax, ay, tx, ty) { return Math.hypot(tx - ax, ty - ay); }

// Roquette de Brock : projectile direct + explosion (rayon 140 > rayon tir 22)
function rocket(apex, target, opts) {
  const o = Object.assign({
    speed: 1700, maxRange: Math.max(dist(apex[0], apex[1], target[0], target[1]) + 6, 2500),
    _c2047: 22, _c3029: 140, damage: 1200, owner: 1,
    _c3011: [apex[0], apex[1]], _c2353: aim(apex[0], apex[1], target[0], target[1])
  }, opts || {});
  return P(o);
}

// Vérificateur indépendant : le joueur suit dirDeg pendant 40 ticks.
// Retourne { hits (ticks-contact projectile), zoneTicks, dmg (dégâts attendus), first }.
function verify(state, ownPos, ownSpd, ownRad, dirDeg, cfg) {
  const col = ENG.collectAll(state, null, ownPos, ownRad, cfg || { vision: 10 });
  const step = ownSpd * TICK;
  const items = col.items, zones = col.zones;
  const sim = items.map(it => ({ x: it.x, y: it.y }));
  const ux = Math.cos(dirDeg * D2R), uy = Math.sin(dirDeg * D2R);
  let px = ownPos[0], py = ownPos[1], hits = 0, zoneTicks = 0, dmg = 0, first = 0;
  for (let t = 1; t <= H; t++) {
    if (t > 1) { px += ux * step; py += uy * step; }
    for (let j = 0; j < items.length; j++) {
      const L = items[j], s = sim[j];
      if (t < L.pre || t > L.arrival) continue;
      if (t > L.pre) {
        if (L.homing) { const ax = px - s.x, ay = py - s.y, al = Math.hypot(ax, ay) || 1; s.x += ax / al * L.speedTick; s.y += ay / al * L.speedTick; }
        else { s.x += L.vx; s.y += L.vy; }
      }
      const c = Math.hypot(px - s.x, py - s.y) - (ownRad + L.baseRad);
      if (c < 0) {
        hits++; if (!first) first = t;
        dmg += L.dmg * (L.homing ? 1.3 : 1);
      }
    }
    for (let z = 0; z < zones.length; z++) {
      const Z = zones[z];
      if (t < Z.t0 || t > Z.t1) continue;
      if (Math.hypot(px - Z.x, py - Z.y) - Z.r - ownRad < 0) {
        zoneTicks++; if (!first) first = t;
        dmg += (Z.dps || 0);
      }
    }
  }
  return { hits, zoneTicks, dmg, first };
}

// Dégâts attendus minimaux par balayage 360° au pas de 1° (référence physique).
function bruteMin(state, ownPos, ownSpd, ownRad, cfg) {
  const col = ENG.collectAll(state, null, ownPos, ownRad, cfg || { vision: 10 });
  const model = PLAN.buildModel(col, ownRad, ownPos[0], ownPos[1], ownSpd * TICK);
  let m = Infinity, bestA = 0;
  for (let a = 0; a < 360; a += 1) {
    const e = PLAN.simulate(model, null, ownPos[0], ownPos[1], ownRad, ownSpd * TICK, a * D2R);
    if (e.dmg < m) { m = e.dmg; bestA = a; }
  }
  return { dmg: m, angle: bestA };
}

const OWN = [0, 0], SPD = 800, RAD = 40, CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };

// ---------- 1. Brock : roquette directe + explosion, courte / moyenne / longue
function brockCase(name, d, maxDirectHits) {
  const s = st({ Projectiles: { r: rocket([-d, 0], [0, 0]) }, _c2984: 0 });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  const blast = col.zones.filter(z => z.kind === 'blast');
  ok(blast.length === 1, name + ': zone d\'explosion au passage près du joueur (' + blast.length + ')');
  ok(blast.length === 1 && blast[0].r === 140 && blast[0].r > col.items[0].baseRad * 6,
    name + ': rayon explosion 140 > rayon tir 22 (' + (blast[0] && blast[0].r) + ')');
  ok(blast.length === 1 && blast[0].t1 - blast[0].t0 <= 8, name + ': explosion courte (' + (blast[0] && (blast[0].t1 - blast[0].t0)) + ' ticks)');
  const a = pickV(s, OWN, SPD, RAD, CFG);
  ok(a !== undefined, name + ': esquive décidée');
  const v = verify(s, OWN, SPD, RAD, a === undefined ? 0 : a, CFG);
  const v0 = verify(s, OWN, SPD, RAD, 0, CFG);
  const bm = bruteMin(s, OWN, SPD, RAD, CFG);
  console.log('  ' + name + ': angle=' + (a === undefined ? 'droit' : a.toFixed(1)) + ' dmg=' + v.dmg.toFixed(0) +
    ' (droit: ' + v0.dmg.toFixed(0) + ', min balayage: ' + bm.dmg.toFixed(0) + ' à ' + bm.angle + '°) direct=' + v.hits + ' zone=' + v.zoneTicks);
  ok(v.dmg <= bm.dmg + 1, name + ': dégâts attendus minimaux (' + v.dmg.toFixed(0) + ' <= ' + bm.dmg.toFixed(0) + ')');
  ok(v.dmg < v0.dmg, name + ': fait mieux que tout droit');
  ok(v.hits <= maxDirectHits, name + ': impacts directs <= ' + maxDirectHits + ' (' + v.hits + ')');
  if (maxDirectHits === 0) ok(v.zoneTicks === 0, name + ': pas dans l\'explosion (' + v.zoneTicks + ' ticks)');
}
brockCase('brock courte (250 px)', 250, 1);
brockCase('brock moyenne (500 px)', 500, 0);
brockCase('brock longue (800 px)', 800, 0);

// ---------- 2. Super de Brock : pluie de roquettes décalées dans le temps
function rainState() {
  // Super de Brock : 8 roquettes tombent dans une zone large devant le joueur (x 120..640, y -170..170),
  // arrivées décalées de 3 ticks ; le joueur tout droit (0°) traverse la zone.
  const targets = [[120, 0], [380, 0], [640, 0], [120, 170], [380, -170], [640, 170], [120, -170], [380, 170]];
  const projs = {};
  for (let k = 0; k < targets.length; k++) {
    const T0 = targets[k];
    const apex = [-800, T0[1] * 0.5];
    const d = dist(apex[0], apex[1], T0[0], T0[1]);
    projs['r' + k] = rocket(apex, T0, {
      speed: 2000, maxRange: d, _c3007: k * 3 * TICK * 1000, owner: 2, damage: 1000
    });
  }
  return projs;
}
function rainCase(name, ownPos, refDeg) {
  const s = st({ Projectiles: rainState(), _c2984: refDeg });
  const a = pickV(s, ownPos, SPD, RAD, CFG);
  ok(a !== undefined, name + ': esquive décidée');
  const d = a === undefined ? refDeg : a;
  const v = verify(s, ownPos, SPD, RAD, d, CFG);
  const vRef = verify(s, ownPos, SPD, RAD, refDeg, CFG);
  const bm = bruteMin(s, ownPos, SPD, RAD, CFG);
  console.log('  ' + name + ': angle=' + (a === undefined ? 'droit' : a.toFixed(1)) + ' dmg=' + v.dmg.toFixed(0) +
    ' (droit: ' + vRef.dmg.toFixed(0) + ', min balayage: ' + bm.dmg.toFixed(0) + ' à ' + bm.angle + '°) zone=' + v.zoneTicks + ' ticks');
  ok(v.dmg <= bm.dmg + 1, name + ': dégâts attendus minimaux (' + v.dmg.toFixed(0) + ' <= ' + bm.dmg.toFixed(0) + ')');
  ok(v.dmg < vRef.dmg, name + ': sort de la pluie (mieux que rester)');
  ok(v.zoneTicks <= 12, name + ': peu de ticks dans les explosions (' + v.zoneTicks + ')');
}
rainCase('pluie centre', [0, 0], 0);
rainCase('pluie bord', [0, 170], 0);

// ---------- 3. Zone au sol peu dangereuse vs roquette directe : traverser la zone
{
  // zone persistante (lave / flaque) : grosse zone centrée sur le joueur, dps faible (damage 100 -> 2/tick)
  const ground = P({
    _c3011: [-1000, 0], _c2353: 0, speed: 3000, maxRange: 1000, _c2047: 4, _c3029: 1500,
    _c3016: 2.0, damage: 100, owner: 3, _c2932: NOW
  });
  // roquette directe arrivant de face (+x) vers le joueur
  const rk = rocket([500, 0], [0, 0], { speed: 1500, owner: 4 });
  const s = st({ Projectiles: { g: ground, r: rk }, _c2984: 0 });
  const col = ENG.collectAll(s, null, OWN, RAD, CFG);
  const per = col.zones.filter(z => z.kind === 'persistent');
  ok(per.length === 1, 'zone vs roquette: zone persistante détectée');
  const a = pickV(s, OWN, SPD, RAD, CFG);
  ok(a !== undefined, 'zone vs roquette: esquive décidée');
  const d = a === undefined ? 0 : a;
  const v = verify(s, OWN, SPD, RAD, d, CFG);
  const v0 = verify(s, OWN, SPD, RAD, 0, CFG);
  const bm = bruteMin(s, OWN, SPD, RAD, CFG);
  console.log('  zone vs roquette: angle=' + (a === undefined ? 'droit' : a.toFixed(1)) + ' dmg=' + v.dmg.toFixed(1) +
    ' (droit: ' + v0.dmg.toFixed(1) + ', min balayage: ' + bm.dmg.toFixed(1) + ' à ' + bm.angle + '°) direct=' + v.hits + ' zone=' + v.zoneTicks + ' ticks');
  ok(v.hits === 0, 'zone vs roquette: aucun impact direct de roquette (' + v.hits + ')');
  ok(v.zoneTicks > 0, 'zone vs roquette: traverse la zone au sol (' + v.zoneTicks + ' ticks)');
  ok(v.dmg <= bm.dmg + 1, 'zone vs roquette: dégâts attendus minimaux (' + v.dmg.toFixed(1) + ' <= ' + bm.dmg.toFixed(1) + ')');
  ok(v.dmg < v0.dmg * 0.5, 'zone vs roquette: préfère la zone plutôt que la roquette (' + v.dmg.toFixed(1) + ' << ' + v0.dmg.toFixed(1) + ')');
  ok(Math.abs(((d + 540) % 360) - 180) > 10, 'zone vs roquette: ne va pas vers la roquette (' + d.toFixed(1) + ')');
}

// ---------- 4. Poids des dégâts : direct > 1 s dans une zone > marge ; tête chercheuse encore plus
{
  const mk = (dmg, coneT, clear) => ({ wall: 0, hits: 0, coneT: coneT, clear: clear, dmg: dmg });
  ok(PLAN.better(mk(100, 5, 1), mk(1200, 0, 50)), 'score: zone (100) préférée à roquette directe (1200)');
  ok(PLAN.better(mk(0, 9, 1), mk(100, 0, 50)), 'score: 0 dégât préféré à la zone');
  // tête chercheuse x1.3 : même contact, dégâts plus élevés
  const colH = ENG.collectAll(st({ Projectiles: { h: P({ _c3011: [200, 0], _c2353: 180, speed: 600, maxRange: 3000, _c3028: true, damage: 1000 }) } }), null, OWN, RAD, CFG);
  const colS = ENG.collectAll(st({ Projectiles: { b: P({ _c3011: [200, 0], _c2353: 180, speed: 600, maxRange: 3000, damage: 1000 }) } }), null, OWN, RAD, CFG);
  const mH = PLAN.buildModel(colH, RAD), mS = PLAN.buildModel(colS, RAD);
  const eH = PLAN.simulate(mH, null, 0, 0, RAD, SPD * TICK, 0);
  const eS = PLAN.simulate(mS, null, 0, 0, RAD, SPD * TICK, 0);
  ok(eH.dmg > eS.dmg, 'score: tête chercheuse pénalisée plus fort (' + eH.dmg.toFixed(0) + ' > ' + eS.dmg.toFixed(0) + ')');
  // 1 seconde dans une zone (30 ticks) < 1 impact direct : dps de zone = 0.025 x direct
  const zcol = colS; // zone dps vérifiée via les zones collectées
  const zone = ENG.collectAll(st({ Projectiles: { r: rocket([-500, 0], [0, 0]) } }), null, OWN, RAD, CFG).zones.find(z => z.kind === 'blast');
  ok(zone && zone.dps * 30 < 1200, 'score: 1 s dans l\'explosion (' + (zone.dps * 30).toFixed(0) + ') < 1 impact direct (1200)');
}

// ---------- 5. Coût CPU avec pluie + roquette (< 0.3 ms en moyenne)
{
  const s = st({ Projectiles: rainState(), _c2984: 0 });
  let total = 0;
  const calls = [];
  for (let r = 0; r < 200; r++) {
    const own = [0, (r % 7) * 4 - 12];
    const ss = st({ Projectiles: s.Projectiles, _c2984: (r * 13) % 360 });
    const t0 = process.hrtime.bigint();
    T.VELOCITY.pick(ss, null, null, own, SPD, RAD, CFG);
    const dt = Number(process.hrtime.bigint() - t0) / 1e6;
    total += dt; calls.push(dt);
  }
  calls.sort((a, b) => a - b);
  const avg = total / calls.length, p95 = calls[Math.floor(calls.length * 0.95)];
  console.log('  coût pluie: moyenne=' + avg.toFixed(3) + ' ms, p95=' + p95.toFixed(3) + ' ms');
  ok(avg < 0.3, 'coût: moyenne < 0.3 ms (' + avg.toFixed(3) + ')');
  ok(p95 < 1.0, 'coût: p95 < 1 ms (' + p95.toFixed(3) + ')');
}

// ---------- 6. 3 moteurs : repli Velocity en modes anode / both + 32 routes Anode
{
  const s = st({ Projectiles: { r: rocket([-500, 0], [0, 0]) }, _c2984: 0 });
  globalThis.__VB_ENGINE = 'anode';
  const a = T.DODGE(s, null, null, OWN, SPD, RAD, CFG);
  ok(a !== undefined, 'repli anode: direction donnée');
  if (a !== undefined) ok(verify(s, OWN, SPD, RAD, a, CFG).hits === 0, 'repli anode: pas d\'impact direct');
  globalThis.__VB_ENGINE = 'both';
  ok(T.DODGE(s, null, null, OWN, SPD, RAD, CFG) !== undefined, 'repli both: direction donnée');
  globalThis.__VB_ENGINE = 'velocity';
  const anodeBlock = engCode.slice(engCode.indexOf('var __ANODE'), engCode.indexOf('function __ANODE_PICK'));
  ok(anodeBlock.indexOf('__VB_PLAN.bestDirs') >= 0 && anodeBlock.indexOf('api.plan(eng, routeBuf, nc, 1)') >= 0,
    'anode: 32 routes issues du planificateur (score dégâts)');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

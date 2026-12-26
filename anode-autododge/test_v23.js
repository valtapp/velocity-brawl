// Tests v23 : dangers du decor (trains fixes / mobiles, tuiles, objets) + bande de distance corrigee.
// JS extrait de l'APK, scenarios synthetiques. Usage : node test_v23.js <fichier_js>
const fs = require('fs');
let NOW = 1700000000000;
Date.now = () => NOW;
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const mark = '// ===== Velocity Brawl v23 : moteur de dodge';
const i = src.indexOf(mark);
if (i < 0) throw new Error('bloc moteur v23 introuvable');
const engCode = src.slice(i);

globalThis.__VB_ENGINE = 'velocity';
globalThis.__VB_AUTOMOVE = true;
new Function(engCode + '\n//# sourceURL=engine_v23.js')();
const T = globalThis.__VB_TEST;
const ENG = T.ENG, PLAN = T.PLAN, MOVE = T.MOVE;
const D2R = Math.PI / 180, TICK = 1 / 30;
const OWN = [0, 0], SPD = 800, RAD = 40;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };

let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } }
function dotDeg(a, dx, dy) { return Math.cos(a * D2R) * dx + Math.sin(a * D2R) * dy; }
function norm360(a) { return ((a % 360) + 360) % 360; }

function st(props) {
  const s = Object.assign({ _c2984: 0, Projectiles: {}, Enemies: {}, _c1012: null }, props || {});
  s.Projectiles = s.Projectiles || {};
  s.Enemies = s.Enemies || {};
  return s;
}
function dodge(s, pos, spd, rad, cfg) { return T.DODGE(s, null, null, pos || OWN, spd || SPD, rad || RAD, cfg || CFG); }

// Fait bouger le joueur selon DODGE pendant n ticks (pas = vitesse x 1/30).
// opts.enemy(s) et opts.train(s) : fonctions qui deplacent les objets avant chaque tick.
function run(stateFn, pos, n, opts) {
  opts = opts || {};
  const px = [pos[0], pos[1]];
  const trace = [];
  let minEnemy = 1e9, minHaz = 1e9, angle0 = null;
  for (let step = 0; step < n; step++) {
    NOW += 33;
    const s = stateFn(px);
    if (opts.before) opts.before(s, step);
    const a = dodge(s, px, SPD, RAD, CFG);
    if (step === 0) angle0 = a;
    if (typeof a !== 'number' || !isFinite(a)) { trace.push({ bad: true }); continue; }
    const ux = Math.cos(a * D2R), uy = Math.sin(a * D2R);
    px[0] += ux * SPD * TICK; px[1] += uy * SPD * TICK;
    if (opts.after) opts.after(s, step);
    // distances apres deplacement
    const en = s.Enemies ? Object.values(s.Enemies) : [];
    for (const e of en) { const d = Math.hypot(px[0] - e.x, px[1] - e.y); if (d < minEnemy) minEnemy = d; trace.push(d); }
    const hz = ENG.collectHazards(s);
    for (const h of hz) {
      const ts = TICK; // l'etat a ete construit avant l'avance d'un tick
      const hx = h.x + h.vx * ts, hy = h.y + h.vy * ts;
      const d = Math.hypot(px[0] - hx, px[1] - hy) - h.r;
      if (d < minHaz) minHaz = d;
    }
  }
  return { px: px, trace: trace, minEnemy: minEnemy, minHaz: minHaz, angle0: angle0 };
}

// ---------- 1. dangers du decor : lecture des donnees (objets, tuiles, trains)
{
  // aucun danger : aucune zone "decor"
  const s0 = st({ mode: 'gemgrab', gemCenter: [1000, 0] });
  ok(ENG.collectHazards(s0).length === 0, 'decor: map sans danger -> 0 danger');
  const z0 = ENG.collectAll(s0, null, OWN, RAD, CFG).zones.filter(z => z.kind === 'decor');
  ok(z0.length === 0, 'decor: map sans danger -> aucune zone decor');

  // liste d'objets / dangers avec rayon
  const s1 = st({ Dangers: [{ x: 700, y: 0, r: 150 }] });
  const h1 = ENG.collectHazards(s1);
  ok(h1.length === 1 && h1[0].r === 150 && h1[0].moving === false, 'decor: objet Dangers lu (' + h1.length + ')');
  // train par nom sans rayon -> rayon par defaut 150
  const s2 = st({ Trains: { t0: { name: 'Train', x: 700, y: 0 } } });
  const h2 = ENG.collectHazards(s2);
  ok(h2.length === 1 && h2[0].r === 150, 'decor: train (nom) detecte, rayon par defaut 150');
  // objet sans nom ni marqueur de danger -> ignore
  const s3 = st({ MapObjects: [{ x: 700, y: 0, r: 100, name: 'rock' }] });
  ok(ENG.collectHazards(s3).length === 0, 'decor: objet ordinaire ignore');
  // tuile dangereuse
  const grid = { __bounds: { w: 5, h: 5 } };
  for (let x = 0; x < 5; x++) { grid[x] = []; for (let y = 0; y < 5; y++) grid[x][y] = { _c3033: false }; }
  grid[2][0] = { hazard: true, r: 140 };
  const s4 = st({ _c1012: grid });
  const h4 = ENG.collectHazards(s4);
  ok(h4.length === 1 && Math.abs(h4[0].x - 750) < 1 && h4[0].r === 140, 'decor: tuile dangereuse lue au centre de la tuile (' + (h4[0] && h4[0].x) + ')');
  // zones decor creees avec dps enorme
  const z4 = ENG.collectAll(s4, null, OWN, RAD, CFG).zones.filter(z => z.kind === 'decor');
  ok(z4.length === 1 && z4[0].dps >= 1e6, 'decor: zone d\'exclusion decor (dps ' + (z4[0] && z4[0].dps) + ')');
  // train mobile : vitesse exposee -> trajectoire prevue (plusieurs zones dans le temps)
  const s5 = st({ Trains: [{ name: 'Train', x: 700, y: -500, r: 150, vx: 0, vy: 600 }] });
  const h5 = ENG.collectHazards(s5);
  ok(h5.length === 1 && h5[0].moving === true && h5[0].vy === 600, 'decor: train mobile (vitesse lue)');
  const z5 = ENG.collectAll(s5, null, OWN, RAD, CFG).zones.filter(z => z.kind === 'decor');
  ok(z5.length >= 4, 'decor: trajectoire du train prevue (' + z5.length + ' zones le long du trajet)');
  ok(z5.some(z => z.y > 0), 'decor: trajectoire prevue passe devant le joueur (y > 0)');
  // vitesse par direction + vitesse
  const s6 = st({ Hazards: [{ x: 0, y: 500, kind: 'saw', r: 100, speed: 300, dir: 90 }] });
  const h6 = ENG.collectHazards(s6);
  ok(h6.length === 1 && Math.abs(h6[0].vx) < 1 && Math.abs(h6[0].vy - 300) < 1, 'decor: direction + vitesse -> vx, vy');
}

// ---------- 2. jamais marcher sur un danger fixe / ne pas s'y diriger
{
  // gemme de l'autre cote d'un objet dangereux fixe (700, 0, r 150)
  const sFn = (px) => st({ mode: 'gemgrab', gemCenter: [1400, 0], Dangers: [{ x: 700, y: 0, r: 150 }] });
  const r = run(sFn, [0, 0], 100);
  ok(r.angle0 !== null && Math.abs(r.angle0) > 10, 'decor fixe: la direction ne va pas droit dans le danger (angle=' + (r.angle0 && r.angle0.toFixed(1)) + ')');
  ok(r.minHaz >= RAD - 1, 'decor fixe: ne marche jamais dessus (marge mini ' + r.minHaz.toFixed(0) + ' px)');
  ok(Math.hypot(r.px[0] - 1400, r.px[1]) < 600, 'decor fixe: contourne et arrive pres des gemmes (d=' + Math.hypot(r.px[0] - 1400, r.px[1]).toFixed(0) + ')');
  // but exactement dans le danger -> but sorti de la zone
  const sGoal = st({ mode: 'gemgrab', gemCenter: [700, 0], Dangers: [{ x: 700, y: 0, r: 150 }] });
  const col = ENG.collectAll(sGoal, null, OWN, RAD, CFG);
  const mv = MOVE.plan(sGoal, col, OWN, SPD, RAD, CFG);
  ok(Math.hypot(mv.goal[0] - 700, mv.goal[1]) >= 150 + 100, 'decor fixe: but jamais dans le danger (d=' + Math.hypot(mv.goal[0] - 700, mv.goal[1]).toFixed(0) + ')');
  const r2 = run((px) => sGoal, [0, 0], 60);
  ok(r2.minHaz >= RAD - 1, 'decor fixe (but dedans): ne marche jamais dessus (' + r2.minHaz.toFixed(0) + ' px)');
  // tuile dangereuse sur la route
  const grid = { __bounds: { w: 6, h: 5 } };
  for (let x = 0; x < 6; x++) { grid[x] = []; for (let y = 0; y < 5; y++) grid[x][y] = { _c3033: false }; }
  grid[2][0] = { hazard: true, r: 150 };
  const rT = run((px) => st({ mode: 'gemgrab', gemCenter: [1500, 150], _c1012: grid }), [0, 150], 60);
  ok(rT.minHaz >= RAD - 1, 'tuile dangereuse: contournee sans marcher dessus (' + rT.minHaz.toFixed(0) + ' px)');
}

// ---------- 3. train mobile qui traverse la route
{
  let train = { x: 700, y: -400, r: 150, vx: 0, vy: 600 };
  const sFn = (px) => st({ mode: 'gemgrab', gemCenter: [1400, 0], Trains: [{ name: 'Train', x: train.x, y: train.y, r: train.r, vx: train.vx, vy: train.vy }] });
  const r = run(sFn, [0, 0], 80, {
    before: () => { train.y += train.vy * TICK; }
  });
  ok(r.minHaz >= RAD - 2, 'train mobile: ne se fait jamais renverser (marge mini ' + r.minHaz.toFixed(0) + ' px)');
  ok(r.px[0] > 1150, 'train mobile: traverse apres son passage (x=' + r.px[0].toFixed(0) + ')');
  // train qui approche le joueur (demarre a cote) -> s'ecarte
  let tr2 = { x: 320, y: 0, r: 140, vx: -500, vy: 0 };
  const sFn2 = (px) => st({ mode: 'generic', Trains: [{ name: 'Train', x: tr2.x, y: tr2.y, r: tr2.r, vx: tr2.vx, vy: tr2.vy }] });
  const r2 = run(sFn2, [0, 0], 25, { before: () => { tr2.x += tr2.vx * TICK; } });
  ok(r2.minHaz >= RAD - 2, 'train qui approche: le joueur s\'ecarte (marge mini ' + r2.minHaz.toFixed(0) + ' px)');
  ok(Math.abs(r2.angle0) > 30 && Math.abs(r2.angle0 - 360) > 30, 'train qui approche: ne va pas vers lui (angle=' + (r2.angle0 && r2.angle0.toFixed(1)) + ')');
}

// ---------- 4. bande de distance : ennemi de toutes portees qui approche
{
  // version avec ennemi qui poursuit reellement le joueur
  function chase(ownRange, eRange, eName, eSpeed) {
    MOVE.reset(); NOW = 1700000000000;
    const enemy = { x: 2000, y: 0 };
    const px = [0, 0];
    let minD = 1e9, last = [];
    for (let step = 0; step < 120; step++) {
      NOW += 33;
      const s = st({ mode: 'generic', ownRange: ownRange, Enemies: { e1: Object.assign({ id: 'e1', x: enemy.x, y: enemy.y, radius: 40, range: eRange }, eName ? { name: eName } : {}) } });
      const a = dodge(s, px, SPD, RAD, CFG);
      const ux = Math.cos(a * D2R), uy = Math.sin(a * D2R);
      px[0] += ux * SPD * TICK; px[1] += uy * SPD * TICK;
      const dx = px[0] - enemy.x, dy = px[1] - enemy.y, dd = Math.hypot(dx, dy) || 1;
      if (dd > 60) { enemy.x += dx / dd * eSpeed * TICK; enemy.y += dy / dd * eSpeed * TICK; }
      const d = Math.hypot(px[0] - enemy.x, px[1] - enemy.y);
      if (step >= 15 && d < minD) minD = d;
      if (step >= 90) last.push(d);
    }
    return { minD: minD, final: last.reduce((a, b) => a + b, 0) / last.length, last: last };
  }
  for (const er of [300, 600, 900, 1200]) {
    const q = chase(1800, er, null, 300);
    ok(q.minD >= 0.68 * 1800, 'bande 70-80 %: ennemi portee ' + er + ' qui approche -> jamais colle (min ' + q.minD.toFixed(0) + ' / bande ' + (0.70 * 1800) + '-' + (0.80 * 1800) + ')');
    ok(q.final >= 0.68 * 1800 && q.final <= 0.82 * 1800, 'bande 70-80 %: distance finale dans la bande avec ennemi portee ' + er + ' (' + q.final.toFixed(0) + ' = ' + (q.final / 1800 * 100).toFixed(1) + ' %)');
  }
  // ennemi long (portee 1500) : reste dehors
  const qL = chase(1800, 1500, null, 300);
  ok(qL.final > 1500, 'ennemi long (1500): reste hors de sa portee (' + qL.final.toFixed(0) + ')');
  // ennemi Tank nomme Bull qui approche
  const qT = chase(1800, 300, 'Bull', 300);
  ok(qT.final > 300 + 520, 'Tank qui approche: reste a distance (' + qT.final.toFixed(0) + ')');
  // brawler corps-a-corps : fonce mais ne se colle pas
  {
    MOVE.reset(); NOW = 1700000000000;
    const enemy = { x: 900, y: 0 };
    const px = [0, 0]; let minD = 1e9, last = [];
    for (let step = 0; step < 90; step++) {
      NOW += 33;
      const s = st({ mode: 'generic', ownRange: 400, Enemies: { e1: { id: 'e1', x: enemy.x, y: enemy.y, radius: 40, range: 900 } } });
      const a = dodge(s, px, SPD, RAD, CFG);
      px[0] += Math.cos(a * D2R) * SPD * TICK; px[1] += Math.sin(a * D2R) * SPD * TICK;
      const dx = px[0] - enemy.x, dy = px[1] - enemy.y, dd = Math.hypot(dx, dy) || 1;
      if (dd > 60) { enemy.x += dx / dd * 300 * TICK; enemy.y += dy / dd * 300 * TICK; }
      const d = Math.hypot(px[0] - enemy.x, px[1] - enemy.y);
      if (step >= 15 && d < minD) minD = d;
      if (step >= 70) last.push(d);
    }
    const fin = last.reduce((a, b) => a + b, 0) / last.length;
    ok(fin < 400, 'corps-a-corps: fonce sur la cible (distance finale ' + fin.toFixed(0) + ' px)');
    ok(minD >= 100, 'corps-a-corps: ne se colle pas (min ' + minD.toFixed(0) + ' px)');
  }
  // brawler portee courte (900) : reste dans sa zone de combat, pas colle
  const qS = chase(900, 1200, null, 300);
  ok(qS.final >= 450 && qS.final <= 700, 'portee courte (900): distance finale ' + qS.final.toFixed(0) + ' px (bande ~ 450-700)');
}

// ---------- 5. direction Auto Move jamais vers l'ennemi quand l'esquive ne donne rien
{
  globalThis.__VB_AUTOMOVE = true;
  for (const engine of ['velocity', 'anode', 'both']) {
    globalThis.__VB_ENGINE = engine;
    MOVE.reset(); NOW = 1700000000000;
    const s = st({ mode: 'generic', ownRange: 1800, Enemies: { e1: { id: 'e1', x: 1350, y: 0, radius: 40, range: 600 } } });
    const a = dodge(s, [0, 0]);
    ok(typeof a === 'number' && dotDeg(a, 1, 0) <= 0.35, 'sans esquive / ' + engine + ': ne pousse pas vers l\'ennemi a bonne distance (cos=' + (typeof a === 'number' ? dotDeg(a, 1, 0).toFixed(2) : a) + ')');
    // ennemi trop proche : recule
    MOVE.reset(); NOW += 100;
    const s2 = st({ mode: 'generic', ownRange: 1800, Enemies: { e1: { id: 'e1', x: 500, y: 0, radius: 40, range: 600 } } });
    const a2 = dodge(s2, [0, 0]);
    ok(typeof a2 === 'number' && dotDeg(a2, 1, 0) < -0.2, 'ennemi trop proche / ' + engine + ': recule (cos=' + (typeof a2 === 'number' ? dotDeg(a2, 1, 0).toFixed(2) : a2) + ')');
  }
  globalThis.__VB_ENGINE = 'velocity';
  // penalite de proximite dans tous les modes : gemme au meme endroit que l'ennemi
  MOVE.reset(); NOW = 1700000000000;
  const s3 = st({ mode: 'gemgrab', ownRange: 1800, gemCenter: [900, 0], Enemies: { e1: { id: 'e1', x: 900, y: 0, radius: 40, range: 600 } } });
  const r3 = run((px) => st({ mode: 'gemgrab', ownRange: 1800, gemCenter: [900, 0], Enemies: { e1: { id: 'e1', x: 900, y: 0, radius: 40, range: 600 } } }), [0, 0], 80);
  ok(r3.minEnemy >= 890, 'mode gemgrab, ennemi sur les gemmes: ne se rapproche jamais (min ' + r3.minEnemy.toFixed(0) + ' px, depart 900)');
  const lastD = r3.trace.slice(-10).reduce((a, b) => a + b, 0) / 10;
  ok(lastD >= 0.68 * 1800 && lastD <= 0.85 * 1800, 'mode gemgrab: garde la bande meme sur l\'objectif (' + lastD.toFixed(0) + ' px)');
  globalThis.__VB_AUTOMOVE = false;
}

// ---------- 6. cout CPU avec danger du decor + ennemi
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

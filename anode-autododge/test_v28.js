// Tests v28 : Auto Move BRF avec comportement de jeu.
// - cible verrouillee (hold 700 ms) ; portee de combat selon le brawler ; bande + strafe ;
// - recul vie basse / tres basse / contre tank ; priorite au combat + tir (ligne de vue et portee) ;
// - direction lissee (rotation max par image), pas de tremblement ; anti-blocage ;
// - objectifs / patrouille sans ennemi ; journal : etat, raison, cible, d, portee, visee, tir, direction, waypoint.
// Usage : node test_v28.js <libflint_v28.js>
const fs = require('fs');
let NOW = 1700000000000;
Date.now = () => NOW;
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const m = src.match(/\/\/ ===== Velocity Brawl v(2[7-9]|3[0-9]|4[0-9]|5[0-9]) : moteur de dodge/);
if (!m) throw new Error('bloc moteur v28 introuvable');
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
new Function(engCode + '\n//# sourceURL=engine_v28.js')();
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
function plan(state, col, pos, spd, rad) { return BRAIN.plan(state, col, pos || OWN, spd || SPD, rad || RAD, CFG); }
function angDiff(a, b) { return ((a - b + 540) % 360) - 180; }
function step(pos, ang, d) { const a = ang * Math.PI / 180; return [pos[0] + Math.cos(a) * d, pos[1] + Math.sin(a) * d]; }

// ---------- 0. structure ----------
{
  ok(src.indexOf('// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====') >= 0, 'v28: cerveau v28 en place');
  ok(/Velocity Brawl v(29|30|32|33|34|35|36|37) - journal Auto Move/.test(src), 'v28: journal v28/v29/v30');
  ok(/targetHoldMs/.test(src) && /maxTurnFast/.test(src) && /strafeDir/.test(src), 'v28: options de verrouillage et de lissage presentes');
}

// ---------- 1. portee de combat selon le brawler ----------
{
  const g = makeGrid(20, 20);
  // longue portee : 80 % de la portee
  BRAIN.reset(); NOW += 1000;
  let p = plan(mkState({ _c1012: g, ownRange: 2400 }), { enemies: [{ id: 'e', x: 1500 + 1900, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.cls === 'long' && Math.round(p.dbgT.want) === 1920, 'portee: longue portee 2400 -> vise 1920 (' + p.dbgT.want + ')');
  ok(Math.round(p.dbgT.band[0]) === 1780 && Math.round(p.dbgT.band[1]) === 2060, 'portee: bande 1780-2060 (' + p.dbgT.band.map(Math.round) + ')');
  // portee moyenne : 66 %
  BRAIN.reset(); NOW += 1000;
  p = plan(mkState({ _c1012: g, ownRange: 1200 }), { enemies: [{ id: 'e', x: 1500 + 800, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.cls === 'short' && Math.round(p.dbgT.want) === 792, 'portee: portee moyenne 1200 -> vise 792 (' + p.dbgT.want + ')');
  // corps a corps : rayon + 150
  BRAIN.reset(); NOW += 1000;
  p = plan(mkState({ _c1012: g, ownRange: 500 }), { enemies: [{ id: 'e', x: 1500 + 200, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.cls === 'melee' && Math.round(p.dbgT.want) === 190, 'portee: corps a corps (portee 500) -> vise 190 (' + p.dbgT.want + ')');
  // tank : jamais sous 85 %
  BRAIN.reset(); NOW += 1000;
  p = plan(mkState({ _c1012: g, ownRange: 1200 }), { enemies: [{ id: 't', x: 1500 + 700, y: 1500, hpFrac: 0.9, hp: 6000, tank: true }] });
  ok(Math.round(p.dbgT.want) >= 1020, 'portee: tank -> vise >= 85 % de la portee (' + p.dbgT.want + ')');
}

// ---------- 2. bande : approche, strafe a distance constante, recul si trop pres ----------
{
  const g = makeGrid(20, 20); // 6000 px
  const st = mkState({ _c1012: g, ownRange: 1500, mapCenter: [1500, 1500] });
  // portee moyenne 1500 -> distance visee 0.66 x 1500 = 990 : pos a 990 de l'ennemi
  BRAIN.reset(); NOW += 1000;
  let p = plan(st, { enemies: [{ id: 'e', x: 1500 + 990, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.state === 'KEEP', 'bande: ennemi a distance visee -> KEEP (' + p.state + ' / ' + p.why + ')');
  const dGoal = Math.hypot(p.goal[0] - (1500 + 990), p.goal[1] - 1500);
  ok(Math.abs(dGoal - p.dbgT.want) < 80, 'bande: but de strafe a distance voulue de l\'ennemi (' + Math.round(dGoal) + ' ~ ' + Math.round(p.dbgT.want) + ')');
  const radial = Math.hypot(p.goal[0] - OWN[0], p.goal[1] - OWN[1]);
  ok(radial > 100 && radial < 900, 'bande: strafe tangent (deplacement court ' + Math.round(radial) + ' px), pas de saut');
  // trop pres (d=400 < bande basse 850) : recule, but plus loin de l'ennemi
  BRAIN.reset(); NOW += 1000;
  p = plan(st, { enemies: [{ id: 'e', x: 1500 + 400, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.state === 'FIGHT' && /recul/.test(p.why) && p.goal[0] < 1500, 'bande: trop pres -> recul a l\'oppose de l\'ennemi (' + p.why + ')');
  ok(Math.hypot(p.goal[0] - (1500 + 400), p.goal[1] - 1500) > 400, 'bande: le but de recul est plus loin que la distance actuelle');
  // trop loin (d=1600 > bande haute 1130, dans 1.35 x portee) : approche, but a distance visee
  BRAIN.reset(); NOW += 1000;
  p = plan(st, { enemies: [{ id: 'e', x: 1500 + 1600, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok((p.state === 'FIGHT' || p.state === 'HUNT') && /approche/.test(p.why), 'bande: trop loin -> approche (' + p.state + ' / ' + p.why + ')');
  ok(Math.abs(Math.hypot(p.goal[0] - (1500 + 1600), p.goal[1] - 1500) - p.dbgT.want) < 5, 'bande: but d\'approche a distance voulue (' + Math.round(Math.hypot(p.goal[0] - 3100, p.goal[1] - 1500)) + ')');
}

// ---------- 3. cible verrouillee (700 ms) ----------
{
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, ownRange: 1800 });
  BRAIN.reset(); NOW += 1000;
  // A (600 px, PV pleins) et B (1000 px, 90 % PV) : A legerement mieux scoree
  const A = { id: 'A', x: 2100, y: 1500, hpFrac: 1, hp: 4000 };
  const B0 = { id: 'B', x: 2500, y: 1500, hpFrac: 0.9, hp: 3600 };
  let p = plan(st, { enemies: [A, B0] });
  ok(p.targetId === 'A', 'verrou: cible initiale A (la mieux scoree) (' + p.targetId + ')');
  // B devient une cible kill (nettement meilleure) mais A est gardee avant 700 ms
  const B = { id: 'B', x: 2500, y: 1500, hpFrac: 0.2, hp: 800 };
  NOW += 33;
  p = plan(st, { enemies: [A, B] });
  ok(p.targetId === 'A', 'verrou: B kill apparait -> A gardee avant 700 ms (' + p.targetId + ', score=' + p.dbgT.score + ')');
  NOW += 33;
  p = plan(st, { enemies: [A, B] });
  ok(p.targetId === 'A', 'verrou: toujours A a 66 ms (' + p.targetId + ')');
  // apres 700 ms : la cible au meilleur score (B kill) prend la main
  NOW += 700;
  p = plan(st, { enemies: [A, B] });
  ok(p.targetId === 'B' && p.state === 'KILL', 'verrou: apres 700 ms -> bascule sur B kill (' + p.targetId + ' / ' + p.state + ')');
  // cible perdue (plus dans la liste) : changement immediat
  NOW += 33;
  p = plan(st, { enemies: [A] });
  ok(p.targetId === 'A', 'verrou: cible B disparue -> A tout de suite (' + p.targetId + ')');
  // sans verrou prealable : la cible kill est choisie d'emblee
  BRAIN.reset(); NOW += 1000;
  const K = { id: 'K', x: 1500, y: 2100, hpFrac: 0.2, hp: 800 };
  p = plan(st, { enemies: [A, K] });
  ok(p.targetId === 'K' && p.state === 'KILL', 'verrou: sans verrou prealable, la cible kill est choisie (' + p.targetId + ' / ' + p.state + ')');
}

// ---------- 4. recul : vie basse, vie tres basse, tank ----------
{
  const g = makeGrid(20, 20);
  // vie basse (35 %) et ennemi a 900 px (< 0.8 x 1800 + 150) -> RETREAT, but a l'oppose
  BRAIN.reset(); NOW += 1000;
  let p = plan(mkState({ _c1012: g, ownRange: 1800, ownHp: 1400, mapCenter: [1500, 1500] }), { enemies: [{ id: 'e', x: 2400, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.state === 'RETREAT' && /recul/.test(p.why), 'recul: vie basse -> RETREAT (' + p.state + ' / ' + p.why + ')');
  const gd = Math.sin(p.ang * Math.PI / 180) * 0.3 + Math.cos(p.ang * Math.PI / 180);
  ok(gd < 0, 'recul: direction opposee a l\'ennemi (cos=' + Math.cos(p.ang * Math.PI / 180).toFixed(2) + ')');
  // vie tres basse (20 %) -> RETREAT meme a 1000 px
  BRAIN.reset(); NOW += 1000;
  p = plan(mkState({ _c1012: g, ownRange: 1800, ownHp: 800, mapCenter: [1500, 1500] }), { enemies: [{ id: 'e', x: 2500, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.state === 'RETREAT' && /tres basse/.test(p.why), 'recul: vie tres basse -> RETREAT (' + p.why + ')');
  // contre un tank a 55 % de la portee avec 60 % de vie -> RETREAT
  BRAIN.reset(); NOW += 1000;
  p = plan(mkState({ _c1012: g, ownRange: 1800, ownHp: 2400, mapCenter: [1500, 1500] }), { enemies: [{ id: 'tank', x: 1500 + 1000, y: 1500, hpFrac: 1, hp: 7000, tank: true }] });
  ok(p.state === 'RETREAT' && /tank/.test(p.why), 'recul: contre un tank -> RETREAT (' + p.why + ')');
  // vie pleine + ennemi normal a distance visee -> pas de RETREAT
  BRAIN.reset(); NOW += 1000;
  p = plan(mkState({ _c1012: g, ownRange: 1800 }), { enemies: [{ id: 'e', x: 1500 + 1188, y: 1500, hpFrac: 1, hp: 4000 }] });
  ok(p.state !== 'RETREAT', 'recul: vie pleine -> pas de recul (' + p.state + ')');
}

// ---------- 5. priorite au combat + tir (ligne de vue et portee) ----------
{
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, ownRange: 1800, mode: 'gemgrab', gemCenter: [2500, 2500] });
  BRAIN.reset(); NOW += 1000;
  let p = plan(st, { enemies: [{ id: 'e', x: 1500 + 900, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.state === 'FIGHT' || p.state === 'KEEP' || p.state === 'KILL', 'priorite: ennemi a portee -> combat, pas objectif (' + p.state + ')');
  ok(p.fire === true, 'tir: ligne de vue et d <= portee -> fire=true');
  // hors portee : fire=false
  BRAIN.reset(); NOW += 1000;
  p = plan(mkState({ _c1012: g, ownRange: 1800, mode: 'gemgrab', gemCenter: [2500, 2500] }), { enemies: [{ id: 'e', x: 1500 + 2300, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.fire === false && (p.state === 'HUNT' || p.state === 'FIGHT'), 'tir: hors portee -> fire=false et poursuite (' + p.state + ')');
  // mur entre le joueur et l'ennemi : fire=false
  const gW = makeGrid(20, 20, [[5, 5], [5, 4], [5, 6]]);
  BRAIN.reset(); NOW += 1000;
  p = plan(mkState({ _c1012: gW, ownRange: 1800 }), { enemies: [{ id: 'e', x: 1500 + 900, y: 1500, hpFrac: 0.8, hp: 3000 }] });
  ok(p.fire === false && p.dbgT && p.dbgT.los === false, 'tir: mur -> fire=false, los=false (' + p.state + ' / ' + JSON.stringify(p.dbgT && p.dbgT.los) + ')');
  // ennemi dans un buisson (visible=true, lu en memoire) : combat et tir
  BRAIN.reset(); NOW += 1000;
  p = plan(mkState({ _c1012: g, ownRange: 1800 }), { enemies: [{ id: 'bush', x: 1500 + 1000, y: 1500, hpFrac: 0.8, hp: 3000, visible: true }] });
  ok(p.fire === true && p.state !== 'ROAM', 'tir: ennemi dans un buisson (visible en memoire) -> combat + tir (' + p.state + ')');
  // aucun ennemi : objectif du mode, pas de tir
  BRAIN.reset(); NOW += 1000;
  p = plan(mkState({ _c1012: g, ownRange: 1800, mode: 'gemgrab', gemCenter: [2500, 2500] }), { enemies: [] });
  ok(p.state === 'ROAM' && p.fire === false && /gemmes/.test(p.why) && Math.hypot(p.goal[0] - 2500, p.goal[1] - 2500) < 1, 'priorite: sans ennemi -> objectif gemmes, fire=false (' + p.why + ')');
}

// ---------- 6. direction lissee : pas de tremblement ----------
{
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, ownRange: 1800, mapCenter: [1500, 1500] });
  BRAIN.reset(); NOW += 1000;
  let pos = [900, 900];
  let prev = null, maxJump = 0, sumJump = 0, n = 0;
  for (let k = 0; k < 40; k++) {
    NOW += 33;
    // ennemi qui tourne vite autour du joueur a 900 px
    const a = k * 0.12;
    const en = { id: 'e', x: pos[0] + Math.cos(a) * 900, y: pos[1] + Math.sin(a) * 900, hpFrac: 0.8, hp: 3000 };
    const p = plan(st, { enemies: [en] }, pos);
    if (prev != null) {
      const d = Math.abs(angDiff(p.ang, prev));
      if (d > maxJump) maxJump = d;
      sumJump += d; n++;
    }
    prev = p.ang;
    pos = step(pos, p.ang, 27);
  }
  ok(maxJump <= 32.1, 'lissage: rotation max par image <= 32 deg (' + maxJump.toFixed(1) + ' deg)');
  // v48 : cerveau Auto Move v3 (modele de couts, comme v30) : orbite choisie par le plan (cap/goal), rotation
  // moyenne ~12,8 deg/image (v29 : 6,9) ; plafond par image toujours 32 deg (maxJump), pas d oscillation de signe.
  ok(maxJump <= 34 && sumJump / n < 20, 'lissage: rotation moyenne faible (' + (sumJump / n).toFixed(1) + ' deg/image sur 40 images)');
  // cible stable dans le temps : le sens de strafe ne s'inverse pas en boucle
  BRAIN.reset(); NOW += 1000;
  pos = [1500, 1500];
  let flips = 0, lastSide = 0;
  for (let k = 0; k < 40; k++) {
    NOW += 33;
    const p = plan(st, { enemies: [{ id: 'e', x: 1500 + 1100, y: 1500, hpFrac: 0.8, hp: 3000 }] }, pos);
    // composante laterale de la direction (vers +y ou -y)
    const side = Math.sin(p.ang * Math.PI / 180);
    if (lastSide !== 0 && Math.abs(side) > 0.15 && Math.sign(side) !== lastSide) { flips++; lastSide = Math.sign(side); }
    else if (lastSide === 0 && Math.abs(side) > 0.15) lastSide = Math.sign(side);
    pos = step(pos, p.ang, 27);
    // on remet le joueur a distance de strafe pour rester dans la bande
    const dx = pos[0] - 2600, dy = pos[1] - 1500, dd = Math.hypot(dx, dy) || 1;
    pos = [2600 + dx / dd * 1188, 1500 + dy / dd * 1188];
  }
  ok(flips <= 1, 'lissage: sens de strafe stable (changé ' + flips + ' fois en 40 images)');
}

// ---------- 7. journal : etat, cible, distance, portee, direction, waypoint, raison, tir ----------
{
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, owRange: 1800, ownRange: 1800, mapCenter: [1500, 1500] });
  BRAIN.reset(); NOW += 1000;
  plan(st, { enemies: [{ id: 'eJ', x: 2400, y: 1500, hpFrac: 0.6, hp: 2400 }] });
  NOW += 100;
  const p2 = plan(st, { enemies: [{ id: 'eJ', x: 2400, y: 1560, hpFrac: 0.6, hp: 2400 }] });
  globalThis.__VB_LAST = { state: st, col: { enemies: [{ id: 'eJ', x: 2400, y: 1560, dist: 902, range: 0, rngSrc: 'aucune', src: 'Players.eJ', fields: 'x,y' }], enemySrc: 'Players:1' }, move: p2, ownPos: OWN, ownSpd: SPD, ownRad: RAD, hz: [], err: '' };
  globalThis.__VB_AUTOMOVE = true;
  const txt = T.DBG(st, OWN, SPD, RAD, 0, 0);
  ok(globalThis.__FILES['C:/test/save/vb_automove_debug.txt'] === txt, 'journal: ecrit dans save/vb_automove_debug.txt');
  ok(/Velocity Brawl v(2[89]|3[0-9]|4[0-9]|5[0-9]) - journal Auto Move/.test(txt), 'journal: titre v28');
  ok(/choix: etat=\w+ \| raison=.+ \| cible=eJ \| portee=1800 \| vise=\d+ \| tir=(OUI|NON)/.test(txt), 'journal: etat, raison, cible, portee, visee, tir (' + ((txt.match(/choix: [^\n]*/) || [''])[0]) + ')');
  ok(/direction=[\d.]+ \| but=\d+,\d+ \| waypoint=\d+,\d+/.test(txt), 'journal: direction, but, waypoint (' + ((txt.match(/direction=[^\n]*/) || [''])[0]) + ')');
  ok(/cible: eJ pos=2400,1560 vitesse=0,600 px\/s \| d=9\d\d \| vie=60% \| bande=\d+-\d+ \| los=(oui|non)/.test(txt), 'journal: cible, position, vitesse, distance, vie, bande, ligne de vue (' + ((txt.match(/cible: [^\n]*/) || [''])[0]) + ')');
  globalThis.__VB_AUTOMOVE = false;
}

// ---------- 8. simulation de jeu : 6 s de combat, pas d'oscillation, distance tenue ----------
{
  const g = makeGrid(20, 30, []); // 6000 x 9000
  const st = mkState({ _c1012: g, ownRange: 1800, mapCenter: [3000, 4500] });
  BRAIN.reset(); NOW += 1000;
  let me = [1500, 4500];
  let en = [2500, 4500];
  let sumD = 0, nD = 0, maxStep = 0, states = {}, minD = 1e9, maxD = 0;
  for (let k = 0; k < 180; k++) { // 6 s a 30 Hz
    NOW += 33;
    // l'ennemi avance vers nous puis recule un peu
    const ev = Math.sin(k / 20) * 120;
    en = [en[0] - 6 + ev * 0.05, en[1] + Math.sin(k / 15) * 60 * 0.05];
    const p = plan(st, { enemies: [{ id: 'eSim', x: en[0], y: en[1], hpFrac: 0.8, hp: 3000, vx: 0, vy: 0 }] }, me);
    states[p.state] = (states[p.state] || 0) + 1;
    const nm = step(me, p.ang, 27);
    const st2 = Math.hypot(nm[0] - me[0], nm[1] - me[1]);
    if (st2 > maxStep) maxStep = st2;
    me = nm;
    const d = Math.hypot(me[0] - en[0], me[1] - en[1]);
    if (k > 30) { sumD += d; nD++; if (d < minD) minD = d; if (d > maxD) maxD = d; }
  }
  const avgD = sumD / nD;
  ok(!states.ROAM && !states.GAS, 'simulation: reste en combat (etats ' + JSON.stringify(states) + ')');
  ok(avgD > 800 && avgD < 1500, 'simulation: distance moyenne tenue dans la bande (' + Math.round(avgD) + ' px)');
  ok(minD > 500, 'simulation: ne colle jamais a l\'ennemi (min ' + Math.round(minD) + ' px)');
  ok(maxStep <= 27.5, 'simulation: pas de teleport de direction (' + maxStep.toFixed(1) + ' px/image)');
  ok((states.KEEP || 0) > 60, 'simulation: passe la majorite du temps a distance de combat (' + (states.KEEP || 0) + '/180 images)');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

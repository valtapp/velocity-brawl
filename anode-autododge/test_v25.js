// Tests v25 : Aimbot (__VB_AIM) : prediction (vitesses ennemis et balles), portee, centre de cible, murs,
// journal save/vb_aimbot_debug.txt ; X-Ray : memes ennemis lus, sans faux positifs.
// JS extrait de l'APK. Usage : node test_v25.js <fichier_js>
const fs = require('fs');
let NOW = 1700000000000;
Date.now = () => NOW;
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const m = src.match(/\/\/ ===== Velocity Brawl v(2[5-9]|3[0-9]|4[0123]) : moteur de dodge/);
const i = m ? m.index : -1;
if (i < 0) throw new Error('bloc moteur v25/v26 introuvable');
const engCode = src.slice(i);

globalThis.__FILES = {};
globalThis.File = class { constructor(p, m) { this.p = p; this.m = m; this.t = ''; } write(t) { this.t = String(t) + this.t; } flush() {} close() { globalThis.__FILES[this.p] = this.t; } };
globalThis.__VB_AUTO_PATH = () => 'C:/test/save/vb_automove.txt';
globalThis.__VB_ENGINE = 'velocity';
globalThis.__VB_AUTOMOVE = false;
new Function(engCode + '\n//# sourceURL=engine_v25.js')();
const T = globalThis.__VB_TEST;
const AIM = globalThis.__VB_AIM;
const ENG = T.ENG;
const D2R = Math.PI / 180;

let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } }
function near(a, b, tol) { return Math.abs(a - b) <= tol; }
function angDiff(a, b) { return Math.abs(((a - b + 540) % 360) - 180); }
function makeGrid(wallTiles) {
  const g = { __bounds: { w: 80, h: 80 } };
  for (let x = 0; x < 80; x++) { g[x] = {}; for (let y = 0; y < 80; y++) g[x][y] = { _c3033: false }; }
  for (const t of wallTiles || []) for (let y = 0; y < 80; y++) g[t][y] = { _c3033: true };
  return g;
}

// ---------- 1. prediction : plusieurs vitesses d'ennemis et de balles
{
  AIM.reset();
  // cible immobile : point vise = centre exact de la cible
  let p = AIM.predict(1000, 500, 0, 0, 0, 0, 2400);
  ok(near(p.x, 1000, 1e-6) && near(p.y, 500, 1e-6) && near(p.t, Math.hypot(1000, 500) / 2400, 1e-6), 'prediction: cible immobile -> centre exact (' + p.x + ',' + p.y + ')');
  // cible qui traverse (perpendiculaire) : avance = distance / vitesse balle
  for (const bs of [1200, 2000, 2600, 3400]) {
    for (const ev of [200, 500, 800]) {
      AIM.reset();
      const ex = 1200, ey = 0, ox = 0, oy = 0;
      p = AIM.predict(ex, ey, 0, ev, ox, oy, bs);
      // verification analytique : |P - O| = bs * t et P = E + v*t
      const tf = p.t;
      ok(near(Math.hypot(p.x - ox, p.y - oy), bs * tf, 2) && near(p.x, ex, 1e-6) && near(p.y, ey + ev * tf, 2),
        'prediction: balle ' + bs + ' ennemi ' + ev + ' px/s -> avance ' + (tf * 1000).toFixed(0) + ' ms, point ' + Math.round(p.x) + ',' + Math.round(p.y));
    }
  }
  // balle plus rapide -> moins d'avance ; ennemi plus rapide -> plus d'avance
  const a1 = AIM.predict(1200, 0, 0, 600, 0, 0, 1200);
  const a2 = AIM.predict(1200, 0, 0, 600, 0, 0, 3000);
  ok(a1.t > a2.t && a1.y > a2.y, 'prediction: balle rapide = moins d\'avance (' + (a1.t * 1000).toFixed(0) + ' ms vs ' + (a2.t * 1000).toFixed(0) + ' ms)');
  const a3 = AIM.predict(1200, 0, 0, 300, 0, 0, 2400);
  const a4 = AIM.predict(1200, 0, 0, 900, 0, 0, 2400);
  ok(a4.y > a3.y, 'prediction: ennemi rapide = plus d\'avance (' + Math.round(a4.y) + ' > ' + Math.round(a3.y) + ')');
  // ennemi qui vient vers nous : point plus proche que la position actuelle
  const a5 = AIM.predict(1200, 0, -600, 0, 0, 0, 2400);
  ok(a5.x < 1200 && a5.x > 900, 'prediction: ennemi qui approche -> point vise plus pres (' + Math.round(a5.x) + ')');
  // diagonale
  const a6 = AIM.predict(1500, 0, -400, 300, 0, 0, 2000);
  ok(near(a6.x, 1500 - 400 * a6.t, 1e-6) && near(a6.y, 300 * a6.t, 1e-6) && near(Math.hypot(a6.x, a6.y), 2000 * a6.t, 2), 'prediction: diagonale coherente');
}

// ---------- 2. vitesse ennemie : lue du deplacement entre deux images
{
  AIM.reset();
  const e0 = [{ id: 'e1', x: 1000, y: 500 }];
  let l = AIM.track(e0, NOW);
  ok(l.length === 1 && l[0].vx === 0 && l[0].vy === 0, 'vitesse: premier passage -> 0');
  NOW += 33;
  l = AIM.track([{ id: 'e1', x: 980, y: 500 + 20 }], NOW); // -20 px, +20 px en 33 ms ~ (-606, +606) px/s
  ok(Math.abs(l[0].vx + 606) < 80 && Math.abs(l[0].vy - 606) < 80, 'vitesse: estimee du deplacement (' + l[0].vx.toFixed(0) + ',' + l[0].vy.toFixed(0) + ')');
  NOW += 33;
  l = AIM.track([{ id: 'e1', x: 960, y: 540 }], NOW);
  ok(l[0].vx < -300 && l[0].vy > 300, 'vitesse: lissage coherent (' + l[0].vx.toFixed(0) + ',' + l[0].vy.toFixed(0) + ')');
  // ennemi qui s'arrete
  NOW += 33;
  AIM.track([{ id: 'e1', x: 960, y: 540 }], NOW);
  NOW += 33;
  l = AIM.track([{ id: 'e1', x: 960, y: 540 }], NOW);
  ok(l[0].vx === 0 && l[0].vy === 0, 'vitesse: ennemi arrete -> 0,0 (' + l[0].vx.toFixed(0) + ',' + l[0].vy.toFixed(0) + ')');
  // changement de direction
  NOW += 33;
  l = AIM.track([{ id: 'e1', x: 1000, y: 540 }], NOW);
  ok(l[0].vx !== 0 || l[0].vy !== 0, 'vitesse: changement de direction detecte');
  // teleportation : rejetee (pas de vitesse absurde)
  NOW += 33;
  l = AIM.track([{ id: 'e1', x: 5000, y: 5000 }], NOW);
  ok(Math.hypot(l[0].vx, l[0].vy) <= 1600, 'vitesse: teleport rejete (' + Math.hypot(l[0].vx, l[0].vy).toFixed(0) + ')');
}

// ---------- 3. solve : portee, centre de cible, murs, cible
{
  const st = { ownRange: 1800, Projectiles: {} };
  const gNone = null;
  // hors portee : refus
  AIM.reset();
  let r = AIM.solve(st, [{ id: 'e1', x: 1900, y: 0 }], [0, 0], NOW, gNone, { speed: 2600, range: 1800 });
  ok(r.ok === false && /hors portee/.test(r.reason), 'portee: ennemi a 1900 > 1800 + marge -> refus (' + r.reason + ')');
  // dans la portee avec marge : accepte
  AIM.reset();
  r = AIM.solve(st, [{ id: 'e1', x: 1820, y: 0 }], [0, 0], NOW, gNone, { speed: 2600, range: 1800 });
  ok(r.ok === true, 'portee: ennemi a 1820 (< 1800 + 30) -> accepte');
  // ennemi immobile : point = centre de la hitbox, angle vers la cible
  AIM.reset();
  r = AIM.solve(st, [{ id: 'e1', x: 1000, y: 0 }], [0, 0], NOW, gNone, { speed: 2600, range: 1800 });
  ok(r.ok && r.x === 1000 && r.y === 0 && near(r.ang, 0, 1e-6), 'centre: cible immobile -> point = centre (1000,0), angle 0');
  AIM.reset();
  r = AIM.solve(st, [{ id: 'e1', x: 600, y: 800 }], [100, 200], NOW, gNone, { speed: 2000, range: 1800 });
  ok(r.ok && r.x === 600 && r.y === 800 && near(r.ang, Math.atan2(600, 500) / D2R, 1e-6), 'centre: cible immobile en diagonale -> centre exact, angle ' + r.ang.toFixed(1));
  // cible mobile : le point vise est en avance, l'angle suit ce point
  AIM.reset();
  AIM.track([{ id: 'e2', x: 1200, y: 100 }], NOW);
  NOW += 33;
  AIM.track([{ id: 'e2', x: 1200, y: 100 + 26.4 }], NOW); // ~800 px/s vers +y
  NOW += 1;
  r = AIM.solve(st, [{ id: 'e2', x: 1200, y: 100 + 26.4 }], [0, 0], NOW, gNone, { speed: 2400, range: 1800 });
  ok(r.ok && r.y > 140 && r.x === 1200, 'cible mobile: point vise en avance (' + Math.round(r.x) + ',' + Math.round(r.y) + '), avance ' + Math.round(r.lead * 1000) + ' ms');
  ok(near(r.ang, Math.atan2(r.y, r.x) / D2R, 1e-6), 'cible mobile: angle = direction du point vise');
  // mur entre le joueur et l'ennemi : refus
  AIM.reset();
  const wall = makeGrid([4]); // tuiles x=4 (1200-1500)
  r = AIM.solve(st, [{ id: 'e1', x: 1700, y: 0 }], [100, 0], NOW, wall, { speed: 2600, range: 1800 });
  ok(r.ok === false && /cible valide|mur/.test(r.reason), 'mur: ennemi derriere un mur -> refus (' + r.reason + ')');
  // deux ennemis : celui derriere le mur est ignore, l'autre est vise
  AIM.reset();
  r = AIM.solve(st, [{ id: 'courte', x: 900, y: 0 }, { id: 'loin', x: 200, y: 0 }], [0, 0], NOW, makeGrid([3]), { speed: 2600, range: 1800 });
  // 'loin' est devant le joueur (pas de mur), 'courte' derriere le mur x=3
  ok(r.ok && r.id === 'loin', 'mur: ennemi cache ignore, l\'ennemi visible est vise (' + r.id + ')');
  // portee apprise du tir joueur, avant le premier tir : vitesse balle par defaut 2200
  AIM.reset();
  r = AIM.solve(st, [{ id: 'e1', x: 900, y: 0 }], [0, 0], NOW, null, null);
  ok(r.speed === 2200 && /defaut/.test(r.speedSrc) && r.range === 1800, 'defaut: avant le premier tir -> balle 2200 px/s, portee 1800');
  // projection du point vise hors portee : refus
  AIM.reset();
  const st2 = { ownRange: 1000, Projectiles: {} };
  AIM.track([{ id: 'e3', x: 990, y: 0 }], NOW);
  NOW += 33;
  AIM.track([{ id: 'e3', x: 990, y: 45 }], NOW); // ~1360 px/s lateral -> prediction allonge
  NOW += 1;
  r = AIM.solve(st2, [{ id: 'e3', x: 990, y: 60 }], [0, 0], NOW, null, { speed: 800, range: 1000 });
  ok(r.ok === false && /prevue hors portee/.test(r.reason), 'portee: point prevu hors portee -> refus (' + r.reason + ')');
}

// ---------- 4. vitesse de balle / portee apprises du projectile du joueur
{
  const mkP = (o) => Object.assign({ _c3011: [0, 0], _c2353: 0, speed: 3100, maxRange: 2200, _c2932: NOW, _c3007: 0, _c2047: 25, damage: 1000, _c3028: false, _c3029: 0, _c3016: null, _c3014: true, _c3025: false, _c3006: false, _c3026: 0, _c3027: 0 }, o || {});
  const stA = { ownRange: 1800, _c2892: 'me', Projectiles: { a: mkP({ owner: 'me' }) } };
  AIM.reset();
  let shot = AIM.learnShot(stA, 0, 0, NOW);
  ok(shot && shot.speed === 3100 && shot.range === 2200, 'tir joueur: vitesse 3100 et portee 2200 apprises (owner)');
  const stB = { ownRange: 1800, Projectiles: { b: mkP({ speed: 1850, maxRange: 1500, _c3011: [10, 5] }), x: mkP({ owner: 'enn', speed: 4000, maxRange: 4000, _c3011: [1500, 900] }) } };
  AIM.reset();
  shot = AIM.learnShot(stB, 0, 0, NOW);
  ok(shot && shot.speed === 1850 && shot.range === 1500, 'tir joueur: projectile proche du joueur (sans owner), tir ennemi ignore');
  // le tir ennemi n'est jamais pris pour le notre
  const stC = { ownRange: 1800, Projectiles: { x: mkP({ owner: 'enn', speed: 4000, maxRange: 4000, _c3011: [1500, 900] }) } };
  AIM.reset();
  ok(AIM.learnShot(stC, 0, 0, NOW) === null, 'tir joueur: projectile ennemi lointain ignore');
  // solve utilise la vitesse apprise
  AIM.reset();
  AIM.learnShot(stA, 0, 0, NOW);
  const r = AIM.solve(stA, [{ id: 'e1', x: 1200, y: 0 }], [0, 0], NOW, null, AIM.mem.shot);
  ok(r.ok && r.speed === 3100 && r.range === 2200 && /tir joue/.test(r.speedSrc), 'solve: balle 3100 / portee 2200 utilisees (' + r.speedSrc + ', ' + r.rangeSrc + ')');
}

// ---------- 5. journal de debug aimbot (save/vb_aimbot_debug.txt)
{
  const st = { ownRange: 1800, Projectiles: {}, secretField: { password: 'NE_PAS_ECRIRE' }, Players: { p: { id: 'e7', name: 'PIper', x: 900, y: 0, hp: 2200, maxHp: 3000, team: 2, range: 1500 } } };
  AIM.reset();
  const col = ENG.collectAll(st, null, [0, 0], 40, { vision: 10 });
  const r = AIM.solve(st, col.enemies, [0, 0], NOW, null, { speed: 2600, range: 1800 });
  AIM.mem.last = r; AIM.mem.col = col;
  const txt = AIM.DBG(st);
  ok(globalThis.__FILES['C:/test/save/vb_aimbot_debug.txt'] === txt, 'journal aimbot: ecrit dans save/vb_aimbot_debug.txt');
  ok(/hook=/.test(txt) && /appels=/.test(txt), 'journal aimbot: etat du hook note');
  ok(/balle: vitesse=2600 px\/s \(tir joue \(speed\)\) \| portee=1800/.test(txt), 'journal aimbot: vitesse de balle + portee');
  ok(/cible: e7 pos=900,0 vitesse=0,0 px\/s \| distance=900/.test(txt), 'journal aimbot: cible, position, vitesse, distance');
  ok(/calcul: point vise=900,0 avance=346 ms \| angle=0/.test(txt), 'journal aimbot: point vise + angle calcule');
  ok(/applique: point=900,0 \| angle=0/.test(txt), 'journal aimbot: point/angle applique');
  ok(/ennemis lus=1/.test(txt) && /PIper/.test(txt) && /vie=73%/.test(txt), 'journal aimbot: liste X-Ray (nom, vie)');
  ok(!/NE_PAS_ECRIRE/.test(txt), 'journal aimbot: aucune valeur secrete');
  // journal d\'un refus
  AIM.reset();
  const r2 = AIM.solve(st, [{ id: 'e1', x: 3000, y: 0 }], [0, 0], NOW, null, { speed: 2600, range: 1800 });
  AIM.mem.last = r2; AIM.mem.col = null;
  const txt2 = AIM.DBG(st);
  ok(/tir: NON \(aucune cible valide/.test(txt2), 'journal aimbot: raison du non-tir notee (' + (txt2.match(/tir: [^\n]*/) || [''])[0] + ')');
}

// ---------- 6. X-Ray : memes ennemis que l'aimbot, sans faux positifs
{
  const st = {
    ownRange: 1800, Projectiles: {},
    Players: { a: { id: 'p1', name: 'Colt', x: 1000, y: 200, hp: 2800, maxHp: 2800, team: 2, range: 1800 }, b: { id: 'moi', x: 0, y: 0, hp: 3000, maxHp: 3000, team: 1 } },
    ownTeam: 1,
    Trains: { t0: { name: 'Train', x: 600, y: 0, r: 150 } },
    Decor: { d0: { name: 'Cactus', x: 300, y: 0 } },
    Dangers: [{ x: 500, y: 500, r: 150 }]
  };
  AIM.reset();
  const col = ENG.collectAll(st, null, [0, 0], 40, { vision: 10 });
  AIM.mem.col = col;
  const txt = AIM.DBG(st);
  ok(col.enemies.length === 1 && col.enemies[0].id === 'p1', 'xray: seuls les vrais ennemis sont lus (' + col.enemies.map(e => e.id).join(',') + ')');
  ok(/Colt/.test(txt) && /vie=100%/.test(txt) && / d=\d+/.test(txt), 'xray: nom, vie, distance affiches dans le journal');
  ok(!/Train|Cactus/.test((txt.split('ennemis lus')[1] || '').split('champs state')[0]), 'xray: ni train ni decor dans la liste ennemis');
}

// ---------- 7. cout CPU du calcul aimbot
{
  const st = { ownRange: 1800, Projectiles: {} };
  const wall = makeGrid([6]);
  const en = [{ id: 'e1', x: 900, y: 400, radius: 40 }, { id: 'e2', x: -1200, y: 300, radius: 40 }, { id: 'e3', x: 300, y: 1500, radius: 40 }];
  AIM.reset();
  let total = 0; const calls = [];
  for (let k = 0; k < 300; k++) {
    NOW += 33;
    const t0 = process.hrtime.bigint();
    AIM.solve(st, en, [0, (k % 5) - 2], NOW, wall, { speed: 2600, range: 1800 });
    const dt = Number(process.hrtime.bigint() - t0) / 1e6;
    total += dt; calls.push(dt);
  }
  calls.sort((a, b) => a - b);
  const avg = total / calls.length, p95 = calls[Math.floor(calls.length * 0.95)];
  console.log('  cout solve aimbot (3 ennemis + mur): moyenne=' + avg.toFixed(3) + ' ms, p95=' + p95.toFixed(3) + ' ms');
  ok(avg < 0.3, 'cout aimbot: moyenne < 0.3 ms (' + avg.toFixed(3) + ')');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

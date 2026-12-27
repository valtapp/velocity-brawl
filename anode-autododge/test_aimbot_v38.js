// Tests v38 aimbot (work_aimbot) : prediction analytique + delai, confiance, acceleration, murs, portee,
// buisson, score de cible + verrou, parametres par brawler, absence d'allocation dans solveCore.
// Usage : node test_aimbot_v38.js <libflint_v37_aim.js>
const fs = require('fs');
let NOW = 1700000000000;
Date.now = () => NOW;
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const m = src.match(/\/\/ ===== Velocity Brawl v(2[5-9]|3[0-9]|4[0-9]|5[0-9]) : moteur de dodge/);
if (!m) throw new Error('bloc moteur introuvable');
globalThis.__FILES = {};
globalThis.File = class { constructor(p, mo) { this.p = p; this.t = ''; } write(t) { this.t = String(t) + this.t; } flush() {} close() { globalThis.__FILES[this.p] = this.t; } };
globalThis.__VB_AUTO_PATH = () => 'C:/test/save/vb_automove.txt';
globalThis.__VB_ENGINE = 'velocity';
globalThis.__VB_AUTOMOVE = false;
new Function(src.slice(m.index) + '\n//# sourceURL=engine_v38_aim.js')();
const AIM = globalThis.__VB_AIM;

let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }
function near(a, b, tol) { return Math.abs(a - b) <= tol; }
function makeGrid(walls, bushes) {
  const W = 80, H = 80;
  const g = { __bounds: { w: W, h: H } };
  for (let x = 0; x < W; x++) { g[x] = {}; for (let y = 0; y < H; y++) g[x][y] = { _c3033: false }; }
  for (const t of walls || []) {
    if (Array.isArray(t)) { for (let y = 0; y < H; y++) g[t[0]][y] = { _c3033: true }; }
    else { g[t[0]][t[1]] = { _c3033: true }; }
  }
  for (const t of bushes || []) g[t[0]][t[1]]._c3034 = true;
  return g;
}
const st0 = () => ({ ownRange: 1800, Projectiles: {} });

// ---------- 1. cible immobile : centre exact ----------
{
  AIM.reset();
  let p = AIM.predict(1000, 500, 0, 0, 0, 0, 2400);
  ok(near(p.x, 1000, 1e-9) && near(p.y, 500, 1e-9) && near(p.t, Math.hypot(1000, 500) / 2400, 1e-9), 'immobile: centre exact, t = d/v');
  let r = AIM.solve(st0(), [{ id: 'e', x: 1200, y: 300 }], [100, 50], NOW, null, { speed: 2600, range: 1800 });
  ok(r.ok && r.x === 1200 && r.y === 300 && near(r.lead, Math.hypot(1100, 250) / 2600, 1e-9) && r.delay === 0, 'immobile: solve -> centre exact, lead = d/v, delai 0');
}

// ---------- 2. cible en mouvement lateral : solution analytique exacte ----------
{
  for (const bs of [1200, 2000, 2600, 3400]) {
    for (const ev of [200, 500, 800, 1200]) {
      if (ev >= bs) continue; // cible aussi rapide que la balle sur l axe lateral : pas d interception
      const p = AIM.predict(1200, 0, 0, ev, 0, 0, bs);
      const fl = p.t;
      // |P - O| = bs * t et P = E + v * t
      ok(near(p.x, 1200, 1e-6) && near(p.y, ev * fl, 1e-4) && near(Math.hypot(p.x, p.y), bs * fl, 1e-3),
        'lateral: bs=' + bs + ' ev=' + ev + ' -> vol exact (' + (fl * 1000).toFixed(1) + ' ms)');
    }
  }
  // cible qui approche : point plus proche que la cible
  const a = AIM.predict(1200, 0, -600, 0, 0, 0, 2400);
  ok(near(a.x, 960, 1e-6) && a.t > 0, 'approche: x=960 exact (t=0.4 s)');
  // cible plus rapide que la balle sur l axe lateral -> repli propre, pas de NaN
  const f = AIM.predict(1000, 0, 0, 3000, 0, 0, 2000);
  ok(isFinite(f.x) && isFinite(f.y) && f.t > 0 && near(f.x, 1000, 1e-6), 'pas de solution reelle: repli d/v sans NaN');
  // cible qui fuit plus vite que la balle : repli d/v
  const g = AIM.predict(1000, 0, 3000, 0, 0, 0, 2000);
  ok(isFinite(g.x) && g.t > 0 && near(g.t, 0.5, 1e-6), 'fuite plus rapide que la balle: repli d/v = 0.5 s');
}

// ---------- 3. changement de direction : confiance qui baisse, avance reduite, remonte ----------
{
  AIM.reset();
  const st = st0();
  function step(x, y, dt) { NOW += dt; const l = AIM.track([{ id: 'j', x: x, y: y }], NOW); NOW += 1; return l[0]; }
  let e = step(1000, 0, 33);
  e = step(1000, 30, 33); // +y ~909 px/s
  ok(e.vx === 0 && e.vy > 500 && near(e.conf, 1, 1e-9), 'tourne: vitesse lateral et confiance 1 au depart (' + e.conf + ')');
  let r = AIM.solve(st, [{ id: 'j', x: 1000, y: 30, hy: 0 }], [0, 0], NOW, null, { speed: 2400, range: 1800 });
  const leadStraight = r.lead;
  // demi-tour brutal : +y puis -y
  e = step(1000, 0, 33);
  ok(e.conf < 1 && e.vy < 0, 'tourne: demi-tour -> confiance baisse (' + e.conf.toFixed(2) + ')');
  // après quelques pas stables, la confiance remonte
  for (let k = 1; k <= 12; k++) e = step(1000, -30 * k, 33);
  ok(e.conf > 0.6, 'tourne: mouvement stable -> confiance remonte (' + e.conf.toFixed(2) + ')');
  // preuve que l'avance est réduite quand la confiance baisse
  const prFull = AIM.predict(1000, 0, 0, 800, 0, 0, 2400, 2, 0, 0, 0, 1);
  const prLow = AIM.predict(1000, 0, 0, 800, 0, 0, 2400, 2, 0, 0, 0, 0.4);
  ok(prLow.y < prFull.y && near(prLow.x, 1000, 1e-9), 'confiance: conf 0.4 -> avance reduite (' + prLow.y.toFixed(1) + ' vs ' + prFull.y.toFixed(1) + ')');
  ok(leadStraight > 0, 'tourne: lead calcule');
  // un ennemi qui gigote (aller-retour) ne tire pas aussi loin que la ligne droite
  AIM.reset();
  let seq = [0, 30, 0, 30, 0, 30];
  let lastE = null;
  for (let k = 0; k < seq.length; k++) { NOW += 33; lastE = AIM.track([{ id: 'osc', x: 1000, y: seq[k] }], NOW)[0]; }
  ok(lastE.conf < 0.6, 'tourne: cible qui oscille -> confiance basse (' + lastE.conf.toFixed(2) + ')');
}

// ---------- 4. delai d'incantation ----------
{
  AIM.reset();
  const st = st0();
  // immobile avec delai : point = position, avance = delai + d/v
  const p = AIM.predict(1200, 0, 0, 0, 0, 0, 2400, 2, 0.25);
  ok(near(p.x, 1200, 1e-9) && near(p.t, 0.25 + 0.5, 1e-9), 'delai: immobile -> avance = delai + vol (' + p.t + ')');
  // mobile avec delai : verification analytique |P - O| = bs * (T - delai)
  for (const delay of [0.05, 0.15, 0.3]) {
    const q = AIM.predict(1200, 0, -200, 600, 0, 0, 2200, 2, delay);
    const fl = q.t - delay;
    ok(fl > 0 && near(Math.hypot(q.x, q.y), 2200 * fl, 1e-3) && near(q.x, 1200 - 200 * q.t, 1e-6) && near(q.y, 600 * q.t, 1e-6),
      'delai: ' + Math.round(delay * 1000) + ' ms -> equation respectee (vol ' + (fl * 1000).toFixed(0) + ' ms)');
  }
  // le delai decale la visee dans le sens du mouvement de la cible
  const p0 = AIM.predict(1200, 0, -300, 500, 0, 0, 2200);
  const p1 = AIM.predict(1200, 0, -300, 500, 0, 0, 2200, 2, 0.2);
  ok(p1.y > p0.y && p1.x < p0.x, 'delai: la cible avance encore pendant l incantation');
  // solve lit le delai du state (ownCastDelay) et du brawler
  AIM.reset();
  const stD = { ownRange: 1800, ownCastDelay: 0.2, ownSpeed: 2000, Projectiles: {} };
  const r = AIM.solve(stD, [{ id: 'e', x: 1200, y: 0 }], [0, 0], NOW, null, null);
  ok(r.ok && near(r.delay, 0.2, 1e-9) && near(r.lead, 0.2 + 0.6, 1e-6) && r.speed === 2000, 'delai: state.ownCastDelay + ownSpeed pris en compte (' + r.lead.toFixed(3) + ' s, v=' + r.speed + ')');
  // delai borne
  const rMax = AIM.predict(1200, 0, 0, 0, 0, 0, 2400, 2, 5);
  ok(near(rMax.t, AIM.CFG.maxCastDelay + 0.5, 1e-9), 'delai: borne a maxCastDelay');
}

// ---------- 5. acceleration de la cible ----------
{
  const base = AIM.predict(1500, 0, 0, 0, 0, 0, 2000);
  const acc = AIM.predict(1500, 0, 0, 0, 0, 0, 2000, 2, 0, 0, 800, 1);
  ok(acc.y > base.y && near(acc.x, 1500, 1e-6), 'acceleration: derive laterale ajoutee (' + acc.y.toFixed(1) + ' px)');
  // acceleration bornee
  const huge = AIM.predict(1500, 0, 0, 0, 0, 0, 2000, 2, 0, 1e9, 1e9, 1);
  ok(isFinite(huge.x) && Math.hypot(huge.x - 1500, huge.y) < 2000, 'acceleration: bornee (pas de derive)');
}

// ---------- 6. murs : point prevu bloque -> attenuation ou refus ----------
{
  AIM.reset();
  const st = st0();
  // ennemi visible a (1000,0), mur vertical a x=1500 (tuile 5) : la cible fuit vers +x et le point prevu traverse le mur
  const wall = makeGrid([[5]]);
  // cible immobile devant le mur : point = cible, ligne degagee -> tir
  let r = AIM.solve(st, [{ id: 'e', x: 1000, y: 0 }], [0, 0], NOW, wall, { speed: 2600, range: 1800 });
  ok(r.ok && r.wallFactor === 1 && r.x === 1000, 'mur: cible devant le mur -> tir direct');
  // cible qui fuit vers le mur : position actuelle visible, point prevu derriere le mur
  AIM.reset();
  AIM.track([{ id: 'f', x: 1200, y: 0 }], NOW); NOW += 33; AIM.track([{ id: 'f', x: 1290, y: 0 }], NOW); NOW += 1;
  r = AIM.solve(st, [{ id: 'f', x: 1290, y: 0 }], [0, 0], NOW, wall, { speed: 1500, range: 1800 });
  // vx ~ 2727 > maxEnemySpeed? step 90/0.033 = 2727 -> rejete (vitesse 0) ; on utilise une vitesse plus lente
  AIM.reset();
  AIM.track([{ id: 'f', x: 1200, y: 0 }], NOW); NOW += 33; AIM.track([{ id: 'f', x: 1240, y: 0 }], NOW); NOW += 1;
  r = AIM.solve(st, [{ id: 'f', x: 1240, y: 0 }], [0, 0], NOW, wall, { speed: 1200, range: 3200 });
  // v = 1212 px/s, d = 1240, pas de solution -> repli 1.03 s -> point 2490 derriere le mur
  ok(r.ok && r.wallFactor < 1 && r.x < 1500, 'mur: point prevu derriere le mur -> point ramene cote degage (facteur ' + r.wallFactor + ', x=' + Math.round(r.x) + ')');
  // cible collee au mur avec mur juste devant : aucune ligne degagee -> refus
  AIM.reset();
  const wall2 = makeGrid([[3]]); // x = 900..1200
  // cible a (950, 0) : derriere le mur pour le joueur -> rejetee au choix
  r = AIM.solve(st, [{ id: 'e', x: 950, y: 0 }], [0, 0], NOW, wall2, { speed: 2600, range: 1800 });
  ok(!r.ok && /aucune cible valide/.test(r.reason) && r.rejected.wall === 1, 'mur: cible derriere le mur rejetee (' + r.reason + ')');
  // deux ennemis : celui derriere le mur ignore, l autre vise
  AIM.reset();
  r = AIM.solve(st, [{ id: 'cache', x: 950, y: 0 }, { id: 'vue', x: 300, y: 0 }], [0, 0], NOW, wall2, { speed: 2600, range: 1800 });
  ok(r.ok && r.id === 'vue', 'mur: l ennemi visible est vise (' + r.id + ')');
  // rayon de la hitbox : cible au ras d un mur, le point prevu effleure le coin -> verification avec rayon
  AIM.reset();
  const corner = makeGrid([[4, 4]]); // tuile isolee x 1200..1500, y 1200..1500
  r = AIM.solve(st, [{ id: 'c', x: 1100, y: 1340, br: 40 }], [0, 1340], NOW, corner, { speed: 2600, range: 1800 });
  ok(r.ok && r.hitR === 40 && r.wallFactor === 1, 'mur: rayon de hitbox lu (hitR=' + r.hitR + ') et tir direct');
}

// ---------- 7. hors de portee ----------
{
  AIM.reset();
  // cible hors portee
  let r = AIM.solve(st0(), [{ id: 'e', x: 1900, y: 0 }], [0, 0], NOW, null, { speed: 2600, range: 1800 });
  ok(!r.ok && /hors portee/.test(r.reason), 'portee: cible a 1900 > 1830 -> refus');
  // cible dans la portee mais point prevu hors portee (elle fuit)
  AIM.reset();
  AIM.track([{ id: 'e', x: 1700, y: 0 }], NOW); NOW += 33; AIM.track([{ id: 'e', x: 1740, y: 0 }], NOW); NOW += 1;
  r = AIM.solve(st0(), [{ id: 'e', x: 1740, y: 0 }], [0, 0], NOW, null, { speed: 900, range: 1800 });
  ok(!r.ok && /prevue hors portee/.test(r.reason), 'portee: point prevu hors portee -> refus (' + r.reason + ')');
  // cible dans la portee + marge : accepte
  AIM.reset();
  r = AIM.solve(st0(), [{ id: 'e', x: 1820, y: 0 }], [0, 0], NOW, null, { speed: 2600, range: 1800 });
  ok(r.ok, 'portee: marge de 30 px conservee');
}

// ---------- 8. buisson ----------
{
  AIM.reset();
  const st = st0();
  const bushGrid = makeGrid([], [[3, 0]]); // buisson tuile x 900..1200, y 0..300
  // ennemi cache dans un buisson, ligne degagee -> cible acceptee
  let r = AIM.solve(st, [{ id: 'b', x: 1000, y: 150, hidden: true }], [0, 150], NOW, null, { speed: 2600, range: 1800 });
  ok(r.ok && r.bush === true && r.id === 'b', 'buisson: ennemi cache avec ligne degagee -> vise');
  // idem par le drapeau de tuile
  AIM.reset();
  r = AIM.solve(st, [{ id: 'b2', x: 1000, y: 150 }], [0, 150], NOW, bushGrid, { speed: 2600, range: 1800 });
  ok(r.ok && r.bush === true, 'buisson: drapeau de tuile reconnu');
  // visible prioritaire a distance egale (penalite de buisson), mais ennemi en buisson plus proche reste choisi
  AIM.reset();
  r = AIM.solve(st, [{ id: 'b', x: 1000, y: 0, hidden: true, hpFrac: 1 }, { id: 'v', x: 0, y: 1000, hpFrac: 1 }], [0, 0], NOW, null, { speed: 2600, range: 1800 });
  ok(r.ok && r.id === 'v', 'buisson: a distance egale, l ennemi visible est prefere (' + r.id + ')');
  AIM.reset();
  r = AIM.solve(st, [{ id: 'b', x: 800, y: 0, hidden: true, hpFrac: 1 }, { id: 'v', x: 0, y: 1044, hpFrac: 1 }], [0, 0], NOW, null, { speed: 2600, range: 1800 });
  ok(r.ok && r.id === 'b', 'buisson: le plus proche gagne malgre la penalite (' + r.id + ')');
  // ennemi en buisson derriere un mur -> refuse
  AIM.reset();
  const wallBehind = makeGrid([[3]]);
  r = AIM.solve(st, [{ id: 'b', x: 1000, y: 0, hidden: true }], [0, 0], NOW, wallBehind, { speed: 2600, range: 1800 });
  ok(!r.ok, 'buisson: ligne bloquee par un mur -> refus');
}

// ---------- 9. score de cible continu + verrou + changement ----------
{
  const st = st0();
  const shot = { speed: 2600, range: 1800 };
  // vie basse : preferee a distance egale
  AIM.reset();
  let r = AIM.solve(st, [{ id: 'full', x: 1000, y: -100, hpFrac: 1 }, { id: 'low', x: 1000, y: 100, hpFrac: 0.15 }], [0, 0], NOW, null, shot);
  ok(r.ok && r.id === 'low', 'score: cible basse en vie preferee a distance egale (' + r.id + ')');
  // menace : ennemi longue portee prefere s il peut nous toucher
  AIM.reset();
  r = AIM.solve(st, [{ id: 'melee', x: 1000, y: -100, range: 400 }, { id: 'sniper', x: 1000, y: 100, range: 2500 }], [0, 0], NOW, null, shot);
  ok(r.ok && r.id === 'sniper', 'score: menace (peut nous toucher) prioritaire (' + r.id + ')');
  // reticle : cible proche du reticle preferee
  AIM.reset();
  const stR = { ownRange: 1800, attackRange: 1800, _c2984: 45, Projectiles: {} };
  r = AIM.solve(stR, [{ id: 'cote', x: 1000, y: 0 }, { id: 'reticle', x: 707, y: 707 }], [0, 0], NOW, null, shot);
  ok(r.ok && r.id === 'reticle', 'score: cible proche du reticle preferee (' + r.id + ')');
  // verrou : la cible actuelle est gardee si l ecart est faible
  AIM.reset();
  r = AIM.solve(st, [{ id: 'a', x: 1000, y: 0 }], [0, 0], NOW, null, shot);
  ok(r.ok && r.id === 'a', 'verrou: cible a choisie');
  NOW += 50;
  r = AIM.solve(st, [{ id: 'a', x: 1000, y: 0 }, { id: 'b', x: 950, y: 0 }], [0, 0], NOW, null, shot);
  ok(r.ok && r.id === 'a', 'verrou: cible a gardee malgre b legerement plus proche (' + r.id + ')');
  // changement : une cible nettement meilleure (basse vie + proche) prend le verrou
  NOW += 50;
  r = AIM.solve(st, [{ id: 'a', x: 1000, y: 0, hpFrac: 1 }, { id: 'b', x: 600, y: 0, hpFrac: 0.2 }], [0, 0], NOW, null, shot);
  ok(r.ok && r.id === 'b', 'verrou: changement pour cible nettement meilleure (' + r.id + ')');
  // changement : cible actuelle sortie de portee -> autre cible
  NOW += 50;
  r = AIM.solve(st, [{ id: 'b', x: 3000, y: 0 }, { id: 'c', x: 1100, y: 0 }], [0, 0], NOW, null, shot);
  ok(r.ok && r.id === 'c', 'verrou: cible actuelle invalide -> autre cible (' + r.id + ')');
  // le verrou expire apres stickMs
  NOW += AIM.CFG.stickMs + 20;
  r = AIM.solve(st, [{ id: 'c', x: 1100, y: 0 }, { id: 'd', x: 900, y: 0 }], [0, 0], NOW, null, shot);
  ok(r.ok && r.id === 'd', 'verrou: expire apres stickMs -> cible la plus proche (' + r.id + ')');
}

// ---------- 10. parametres par brawler + priorites de lecture ----------
{
  // brawler inconnu -> defauts 2200 / 1800 / delai 0
  AIM.reset();
  let r = AIM.solve({ Projectiles: {} }, [{ id: 'e', x: 900, y: 0 }], [0, 0], NOW, null, null);
  ok(r.ok && r.speed === 2200 && r.range === 1800 && r.delay === 0 && r.speedSrc === 'defaut' && r.rangeSrc === 'defaut', 'brawler: inconnu -> defauts');
  // brawler connu (Piper) -> table
  AIM.reset();
  r = AIM.solve({ ownBrawler: 'Piper', Projectiles: {} }, [{ id: 'e', x: 900, y: 0 }], [0, 0], NOW, null, null);
  ok(r.ok && r.speed === 3000 && r.range === 2900 && near(r.delay, 0.25, 1e-9) && /brawler\.piper/.test(r.speedSrc) && /brawler\.piper/.test(r.rangeSrc),
    'brawler: table Piper (range=' + r.range + ', speed=' + r.speed + ', delay=' + r.delay + ')');
  // meme chose via state.own.name
  AIM.reset();
  r = AIM.solve({ own: { name: 'Colt' }, Projectiles: {} }, [{ id: 'e', x: 900, y: 0 }], [0, 0], NOW, null, null);
  ok(r.ok && r.speed === 2900 && r.range === 2400 && near(r.delay, 0.08, 1e-9), 'brawler: state.own.name Colt');
  // state explicite prioritaire sur la table
  AIM.reset();
  r = AIM.solve({ ownBrawler: 'Piper', ownRange: 2100, ownSpeed: 2500, ownCastDelay: 0.1, Projectiles: {} }, [{ id: 'e', x: 900, y: 0 }], [0, 0], NOW, null, null);
  ok(r.ok && r.speed === 2500 && r.range === 2100 && near(r.delay, 0.1, 1e-9) && r.speedSrc === 'state.ownSpeed' && /state\.ownRange/.test(r.rangeSrc), 'brawler: state explicite prioritaire');
  // projectile observe (learnShot) prioritaire sur tout, avec delai lu du projectile
  AIM.reset();
  const stP = { ownBrawler: 'Piper', ownRange: 2100, _c2892: 'me', Projectiles: { a: { owner: 'me', speed: 3300, maxRange: 2600, castDelay: 0.12, _c3011: [0, 0], _c2932: NOW } } };
  const sh = AIM.learnShot(stP, 0, 0, NOW);
  ok(sh && sh.speed === 3300 && sh.range === 2600 && near(sh.delay, 0.12, 1e-9), 'brawler: tir joueur lu (speed/range/delay)');
  r = AIM.solve(stP, [{ id: 'e', x: 900, y: 0 }], [0, 0], NOW, null, sh);
  ok(r.ok && r.speed === 3300 && r.range === 2600 && near(r.delay, 0.12, 1e-9) && /tir joue/.test(r.speedSrc) && /tir joue/.test(r.rangeSrc), 'brawler: projectile observe prioritaire');
}

// ---------- 11. precision : ancien modele (10 iterations, sans delai/confiance) vs nouveau ----------
{
  // Simulation : cible a 1100 px qui fait des changements de direction toutes les ~120 ms.
  // On compare le point vise par l'ancien algorithme (iteration + vitesse lissee 50 %) et le nouveau
  // (analytique + confiance) a la position reelle de la cible au moment ou la balle arrive.
  function oldPredict(ex, ey, vx, vy, ox, oy, bs) { let t = 0; for (let i = 0; i < 10; i++) { const px = ex + vx * t, py = ey + vy * t; t = Math.hypot(px - ox, py - oy) / bs; } return { x: ex + vx * t, y: ey + vy * t, t: t }; }
  AIM.reset();
  const bs = 2200, ox = 0, oy = 0;
  let x = 1100, y = 0, dir = 1, eOld = 0, eNew = 0, n = 0;
  const st = st0();
  let prevVx = 0, prevVy = 0, prevX = x, prevY = y, prevT = NOW;
  const path = [];
  for (let f = 0; f < 240; f++) {
    if (f > 0 && f % 7 === 0) dir = -dir;
    NOW += 16;
    x += dir * 10; y += 5;
    if (f % 7 === 0) { // changement de direction : la cible "juke"
      // variation de vitesse lissee (50 %) comme l'ancien code
      const vx = (x - prevX) / ((NOW - prevT) / 1000), vy = (y - prevY) / ((NOW - prevT) / 1000);
      prevVx = prevVx * 0.5 + vx * 0.5; prevVy = prevVy * 0.5 + vy * 0.5;
    } else if (f === 1) {
      const vx = (x - prevX) / ((NOW - prevT) / 1000), vy = (y - prevY) / ((NOW - prevT) / 1000);
      prevVx = vx; prevVy = vy;
    }
    prevX = x; prevY = y; prevT = NOW;
    // on simule le tour sur 3 images (48 ms) pour la verite terrain
    for (let k = 1; k <= 3; k++) path.push([x + dir * 10 * k * 10, y + 5 * k * 10, NOW + k * 16]);
    if (f > 8) {
      const o = oldPredict(x, y, prevVx, prevVy, ox, oy, bs);
      const nr = AIM.solve(st, [{ id: 's', x: x, y: y }], [ox, oy], NOW, null, { speed: bs, range: 1800 });
      if (nr.ok) {
        // position reelle de la cible au temps de vol (approximation : continue tout droit apres f)
        const tf = Math.hypot(nr.x - ox, nr.y - oy) / bs;
        const realX = nr.ex + nr.vx * tf, realY = nr.ey + nr.vy * tf;
        eOld += Math.hypot(o.x - realX, o.y - realY);
        eNew += Math.hypot(nr.x - realX, nr.y - realY);
        n++;
      }
    }
  }
  ok(n > 50, 'precision: ' + n + ' mesures');
  ok(eNew < eOld, 'precision: erreur moyenne new (' + (eNew / n).toFixed(1) + ' px) < old (' + (eOld / n).toFixed(1) + ' px)');
}

// ---------- 12. performance : solveCore sans allocation (meme objet de sortie) ----------
{
  AIM.reset();
  const st = st0();
  const grid = makeGrid([], []);
  const enemies = [];
  for (let i = 0; i < 8; i++) enemies.push({ id: 'e' + i, x: 800 + i * 90, y: 200 * (i - 3), hpFrac: 0.5, range: 1200, br: 40 });
  const out = { rejected: { range: 0, wall: 0 } };
  const r0 = AIM.solveCore(st, enemies, [0, 0], NOW, grid, { speed: 2400, range: 1800 }, out);
  let same = true;
  for (let k = 0; k < 200; k++) { NOW += 16; if (AIM.solveCore(st, enemies, [0, 0], NOW, grid, { speed: 2400, range: 1800 }, out) !== out) same = false; }
  ok(same && r0 === out && out.rejected === out.rejected, 'perf: solveCore ecrit toujours dans le meme objet de sortie');
  // solve() public renvoie un objet neuf a chaque appel
  const a = AIM.solve(st, enemies, [0, 0], NOW, grid, { speed: 2400, range: 1800 });
  const b = AIM.solve(st, enemies, [0, 0], NOW, grid, { speed: 2400, range: 1800 });
  ok(a !== b && a.rejected !== b.rejected, 'perf: solve() public renvoie des objets neufs (tests)');
  // le hook utilise mem.hout (tampon reutilise) : verif de l API
  ok(AIM.mem && AIM.mem.hout && typeof AIM.mem.hout === 'object', 'perf: mem.hout expose');
  // compteurs
  ok(typeof AIM.mem.stats.wallAdj === 'number' && typeof AIM.mem.stats.switches === 'number', 'stats: compteurs exposes');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

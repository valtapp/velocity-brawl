// ===== Auto Move v24 : deplacement automatique (direction desiree + candidats pour l'esquive) =====
// Base v23 + correctifs Valt (retour jeu v23 "aucun changement, ne garde pas la distance") :
//  1. portees lues au plus juste : portee du brawler joue (donnees du jeu ou tir joueur observe), portee de
//     chaque ennemi (donnees de l'ennemi ou tir ennemi observe) ; portee ennemie inconnue -> marge de securite
//     plus grande (cible 88 % de notre portee, bande 78-92 %) au lieu de supposer 1200 px ;
//  2. jamais avancer vers l'ennemi pour attaquer : recul prioritaire des que l'ennemi est sous la bande
//     (y compris ennemi bas en vie), suppression de la regle "agresser l'ennemi bas" ;
//  3. direction toujours definie (jamais nulle / NaN) ; journal de debug (__VB_ENG.debugText).
var __VB_MOVE = (function () {
  var E = __VB_ENG, P = __VB_PLAN, D2R = E.D2R, R2D = E.R2D, TILE = 300;
  var DEFAULTS = {
    range: 1800,        // portee du brawler si les donnees du jeu manquent (px)
    longRange: 1200,    // >= : brawler longue portee
    meleeRange: 600,    // <= : corps-a-corps
    weight: 0.15,       // poids du rapprochement au but (px -> degats attendus)
    memMs: 8000,        // duree de memorisation d'un ennemi (ms)
    tankMargin: 520,    // marge de securite Tank / shotgun (px)
    meleeMargin: 130,
    rangeMargin: 90,
    lowHp: 0.40, veryLowHp: 0.25, lowEnemyHp: 0.35,
    bandLo: 0.70, bandHi: 0.80,
    safeHi: 0.88        // cible quand la portee de l'ennemi est inconnue (88 % de notre portee)
  };
  var opts = {};
  for (var dk in DEFAULTS) opts[dk] = DEFAULTS[dk];
  try {
    var uo = globalThis.__VB_MOVE_OPTS;
    if (uo) for (var uk in DEFAULTS) if (typeof uo[uk] === "number" && isFinite(uo[uk])) opts[uk] = uo[uk];
  } catch (_) {}
  var memory = {};
  var orbitDir = 1;

  function normName(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function norm360(a) { return ((a % 360) + 360) % 360; }
  function pt(v) {
    if (!v) return null;
    if (typeof v.x === "number" && typeof v.y === "number") return [v.x, v.y];
    if (typeof v[0] === "number" && typeof v[1] === "number") return [v[0], v[1]];
    if (v.pos) return pt(v.pos);
    if (v.position) return pt(v.position);
    return null;
  }

  // Mode de jeu lu dans les donnees du jeu (texte ou objet), repli "generic".
  function normMode(state) {
    var v = null;
    try {
      v = state.mode || state.gameMode || state.Mode || state.modeName || null;
      if (v == null && state._c2989) v = state._c2989.BattleMode || state._c2989.mode || state._c2989.gameMode || null;
      if (v == null) v = state.BattleMode || null;
      if (v == null && state.game && typeof state.game === "object") v = state.game.mode || state.game.name || null;
    } catch (_) {}
    if (v && typeof v === "object") v = v.name || v.id || v.type || v._c711 || null;
    if (typeof v === "number") v = null; // numero seul : non lisible
    var s = String(v == null ? "" : v).toLowerCase().replace(/[^a-z]/g, "");
    if (!s) return "generic";
    if (s.indexOf("gem") >= 0) return "gemgrab";
    if (s.indexOf("ball") >= 0) return "brawlball";
    if (s.indexOf("heist") >= 0 || s.indexOf("safe") >= 0) return "heist";
    if (s.indexOf("hot") >= 0) return "hotzone";
    if (s.indexOf("knock") >= 0 || s.indexOf("hors") >= 0 || s.indexOf("bounty") >= 0) return "knockout";
    if (s.indexOf("showdown") >= 0 || s.indexOf("survival") >= 0 || s.indexOf("solo") >= 0 || s.indexOf("duo") >= 0) return "showdown";
    return "generic";
  }

  // Portee du brawler joue : donnees du jeu si presentes, sinon valeur par defaut parametrable.
  function ownRangeOf(state) {
    var src = "defaut";
    var out = 0;
    try {
      // v24 : portee deduite de nos propres tirs (maxRange du projectile) : donnee reelle du brawler joue
      if (typeof state.__vbOwnRange === "number" && state.__vbOwnRange > 0 && isFinite(state.__vbOwnRange)) {
        out = state.__vbOwnRange; src = "tir joueur (maxRange)";
      }
      if (!out) {
        var names = ["ownRange", "attackRange", "brawlerRange", "rangeMax", "range"];
        var c = [state.ownRange, state.attackRange, state.brawlerRange, state.rangeMax, state.range];
        for (var i = 0; i < c.length; i++) if (typeof c[i] === "number" && c[i] > 0 && isFinite(c[i])) { out = c[i]; src = "state." + names[i]; break; }
      }
      if (!out) {
        var ow = state.own;
        if (ow && typeof ow === "object") {
          var ow2 = [ow.range, ow.attackRange, ow.rangeMax];
          for (var j = 0; j < ow2.length; j++) if (typeof ow2[j] === "number" && ow2[j] > 0 && isFinite(ow2[j])) { out = ow2[j]; src = "state.own"; break; }
        }
      }
    } catch (_) {}
    try { state.__vbOwnSrc = src; } catch (_) {}
    if (!out) out = opts.range;
    return out;
  }
  function hpFracOf(state) {
    try {
      var a = state.ownHp != null ? state.ownHp : (state.hp != null ? state.hp : null);
      var b = state.ownMaxHp != null ? state.ownMaxHp : (state.maxHp != null ? state.maxHp : null);
      if (a != null && b > 0) return Math.max(0, Math.min(1, a / b));
      var f = state.ownHpFrac != null ? state.ownHpFrac : state.hpFrac;
      if (typeof f === "number" && isFinite(f)) return Math.max(0, Math.min(1, f));
    } catch (_) {}
    return 1;
  }
  function mapCenterOf(state) {
    try {
      var mc = pt(state.mapCenter);
      if (mc) return mc;
      var ms = state.mapSize;
      if (ms && ms.w > 0 && ms.h > 0) return [ms.w / 2, ms.h / 2];
      if (ms && ms[0] > 0 && ms[1] > 0) return [ms[0] / 2, ms[1] / 2];
      var g = E.gridOf(state);
      if (g && g.__bounds && g.__bounds.w > 0 && g.__bounds.h > 0) return [g.__bounds.w * TILE / 2, g.__bounds.h * TILE / 2];
    } catch (_) {}
    return [0, 0];
  }
  function orbitPoint(cx, cy, radius, ox, oy, dir) {
    var a = Math.atan2(oy - cy, ox - cx) + dir * 0.6;
    return [cx + Math.cos(a) * radius, cy + Math.sin(a) * radius];
  }
  function wallFree(state, ox, oy, orad, step, ang, ticks) {
    var grid = E.gridOf(state);
    if (!grid) return true;
    try { return !P.dirBlocked(grid, ox, oy, orad, step, ang * D2R, ticks); } catch (_) { return true; }
  }
  // Vrai si la trajectoire ne rencontre aucun danger du decor (position actuelle ou prevue au tick t).
  function hazardFree(hz, ox, oy, orad, step, ang, ticks) {
    if (!hz || !hz.length) return true;
    var ux = Math.cos(ang * D2R), uy = Math.sin(ang * D2R);
    for (var t = 1; t <= ticks; t++) {
      var px = ox + ux * step * t, py = oy + uy * step * t;
      for (var i = 0; i < hz.length; i++) {
        var H = hz[i];
        var ts = t * E.TICK;
        if (H.ttl > 0 && ts > H.ttl) continue;
        var hx = H.x + H.vx * ts, hy = H.y + H.vy * ts;
        if (Math.hypot(px - hx, py - hy) < H.r + orad + 60) return false;
      }
    }
    return true;
  }
  function freeAngle(state, hz, ox, oy, orad, step, ang, ticks) {
    var offs = [0, 20, -20, 40, -40, 60, -60, 90, -90, 120, -120, 150, -150, 180];
    for (var i = 0; i < offs.length; i++) {
      var a = ang + offs[i];
      if (wallFree(state, ox, oy, orad, step, a, ticks) && hazardFree(hz, ox, oy, orad, step, a, ticks)) return a;
    }
    return ang + 180;
  }

  // Plan : {ang, goal, weight, cands, mode, cls, known}. col = resultat de collectAll (zones d'ennemis ajustees).
  function plan(state, col, ownPos, ownSpd, ownRad, cfg) {
    var now = Date.now();
    var ox = ownPos[0], oy = ownPos[1];
    var step = ownSpd * E.TICK;
    if (!(step > 0)) step = 27;
    var i, k, j;

    // ---- 0. portee du brawler joue (avant la mémoire ennemie : sert aux portees inconnues)
    var orng = ownRangeOf(state);
    // ---- 1. memoire des ennemis : position + heure + vitesse estimee (vieillit avec le temps)
    var seen = {};
    var vis = (col && col.enemies) || [];
    for (i = 0; i < vis.length; i++) {
      var e = vis[i];
      var id = e.id != null ? String(e.id) : ("e" + i);
      var prev = memory[id];
      var mvx = 0, mvy = 0;
      if (prev && now > prev.t) {
        var dt = (now - prev.t) / 1000;
        if (dt > 0.02 && dt < 2) { mvx = (e.x - prev.x) / dt; mvy = (e.y - prev.y) / dt; }
        else { mvx = prev.vx; mvy = prev.vy; }
      }
      memory[id] = { x: e.x, y: e.y, t: now, vx: mvx, vy: mvy, tank: !!e.tank, melee: !!e.melee,
        range: e.range > 0 ? e.range : 0, br: e.br > 0 ? e.br : 40, hpFrac: e.hpFrac };
      seen[id] = 1;
    }
    var known = [];
    for (var mid in memory) {
      var m = memory[mid];
      var age = now - m.t;
      if (age > opts.memMs) { delete memory[mid]; continue; }
      var visible = !!seen[mid];
      var px = m.x, py = m.y;
      if (!visible && age > 0) {
        // prevision douce : position probable selon la derniere vitesse connue
        var lead = Math.min(age / 1000, 1.5) * 0.6;
        px = m.x + m.vx * lead; py = m.y + m.vy * lead;
      }
      var margin = m.tank ? opts.tankMargin : (m.melee ? opts.meleeMargin : opts.rangeMargin);
      // v24 : portee ennemie inconnue -> on ne suppose plus 1200 px : marge de securite proportionnelle a NOTRE portee
      var unkR = m.melee ? 300 : (m.tank ? 700 : orng * opts.safeHi);
      var rng = (m.range > 0 ? m.range : unkR) + margin;
      known.push({ id: mid, x: px, y: py, lx: m.x, ly: m.y, age: age, visible: visible, tank: m.tank, melee: m.melee,
        range: m.range, rng: rng, br: m.br, an: age / opts.memMs, hpFrac: m.hpFrac, d: Math.hypot(px - ox, py - oy) });
    }
    known.sort(function (a, b) { return a.d - b.d; });
    var tgt = known.length ? known[0] : null;

    // ---- 2. brawler joue : classe, vie, rechargement, mode
    var cls = orng >= opts.longRange ? "long" : (orng <= opts.meleeRange ? "melee" : "short");
    var hp = hpFracOf(state);
    var lowEnemy = null, en;
    for (i = 0; i < known.length; i++) {
      en = known[i];
      if (en.hpFrac >= 0 && en.hpFrac < opts.lowEnemyHp && (en.visible || en.an < 0.5)) { lowEnemy = en; break; }
    }
    var reloading = false;
    try { reloading = state.ownReloading === true || state.reloading === true || state.ownAmmo === 0 || state.ammo === 0; } catch (_) {}
    var mode = normMode(state);
    var center = mapCenterOf(state);
    var hz = [];
    try { hz = E.collectHazards(state) || []; } catch (_) { hz = []; }

    // ---- 3. zones d'ennemis adaptees a la classe du brawler
    // long : reste hors de la portee ennemie ; court / corps-a-corps : peut entrer, marge de corps seulement ;
    // Tank : marge grande pour tous.
    if (col && col.zones) {
      for (i = 0; i < col.zones.length; i++) {
        var Z = col.zones[i];
        if (Z.kind !== "enemy") continue;
        var match = null;
        for (k = 0; k < vis.length; k++) if (Math.abs(vis[k].x - Z.x) < 0.01 && Math.abs(vis[k].y - Z.y) < 0.01) { match = vis[k]; break; }
        if (!match) continue;
        var mbr = match.br > 0 ? match.br : 40;
        var mrng = match.range > 0 ? match.range : (match.melee ? 300 : 1200);
        var mm = match.tank ? opts.tankMargin : (match.melee ? opts.meleeMargin : opts.rangeMargin);
        if (cls === "long") Z.r = mrng + mm + mbr;
        else if (match.tank) Z.r = mrng + opts.tankMargin + mbr;
        else Z.r = mbr + (match.melee ? opts.meleeMargin : 60);
      }
    }

    // ---- 4. bande de distance de combat et buts
    var bandLo, bandHi;
    if (cls === "long") { bandLo = opts.bandLo * orng; bandHi = opts.bandHi * orng; }
    else if (cls === "melee") { bandLo = ownRad + 80; bandHi = ownRad + 220; }
    else { bandLo = 0.45 * orng; bandHi = 0.65 * orng; }
    function wantDist(t) {
      var w;
      var known = t.range > 0;
      if (t.tank) {
        // Tank / shotgun : toujours tenu a distance, jamais sous 75 % de notre portee
        w = Math.max(t.rng + 100, 0.75 * orng);
      } else if (cls === "long") {
        // cible : 75 % de notre portee ; si l'ennemi porte plus loin (portee connue) : hors de sa portee + 100
        w = known ? Math.max(0.75 * orng, t.rng + 100) : opts.safeHi * orng;
      } else if (cls === "melee") w = Math.max(bandLo, t.br + ownRad + 60);
      else {
        // courte portee : zone 45-65 % ; portee ennemie inconnue -> haut de la zone
        w = known ? Math.max(bandLo, Math.min(bandHi, t.rng + 80)) : bandHi;
      }
      // v24 : plus de regle "agresser l'ennemi bas" (on n'avance jamais vers l'ennemi pour attaquer)
      return w;
    }
    // Bornes de la bande de combat autour de l'ennemi : [bLo, bHi].
    function bandOf(t, want) {
      if (t.tank) return [want - 30, want + 120];
      if (cls === "long") {
        if (t.range > 0) {
          if (want <= 0.78 * orng + 1) return [0.70 * orng, Math.max(0.80 * orng, want + 90)];
          return [want - 30, want + 120];
        }
        // portee ennemie inconnue : bande de securite 78-92 % de notre portee
        return [Math.max(0.70 * orng, want - 100), Math.max(want + 90, 0.92 * orng)];
      }
      if (cls === "melee") return [Math.max(ownRad + 40, want - 40), want + 80];
      if (t.range > 0) return [Math.max(bandLo - 40, want - 40), want + 80];
      return [want - 40, want + 60];
    }
    function combatGoal(t) {
      var want = wantDist(t);
      var bd = bandOf(t, want);
      var dx = ox - t.x, dy = oy - t.y, d = Math.hypot(dx, dy) || 1;
      // trop pres : recul franc (jamais vers l'ennemi)
      if (d < bd[0]) return [t.x + dx / d * (bd[1] + 120), t.y + dy / d * (bd[1] + 120)];
      // trop loin : approche jusqu'a la cible
      if (d > bd[1]) return [t.x + dx / d * want, t.y + dy / d * want];
      // dans la bande : orbite + strafe perpendiculaire, rayon 1.04 x cible (la corde ne coupe pas vers l'ennemi)
      var a = Math.atan2(dy, dx) + orbitDir * 0.45;
      return [t.x + Math.cos(a) * want * 1.04, t.y + Math.sin(a) * want * 1.04];
    }
    // v23 : penalite de proximite pour le planificateur (tous modes, visibles ou memorises)
    var near = [];
    for (i = 0; i < known.length; i++) {
      var NK = known[i];
      var nw = wantDist(NK);
      var nbd = bandOf(NK, nw);
      // barriere douce : R = borne basse de la bande + 100 px (le planificateur reste au-dessus)
      var nr = nbd[0] + 100;
      if (NK === lowEnemy) nr = nw + 60;
      near.push({ x: NK.x, y: NK.y, r: nr, pen: 500 });
    }
    function awayPoint(dist) {
      // direction ponderee a l'oppose des ennemis connus (visibles ou memorises)
      var ax = 0, ay = 0;
      for (var q = 0; q < known.length; q++) {
        var K = known[q];
        var dx = ox - K.x, dy = oy - K.y, dd = Math.hypot(dx, dy) || 1;
        var wgt = (1 / (dd * dd)) * (K.visible ? 1 : 0.8);
        ax += dx / dd * wgt; ay += dy / dd * wgt;
      }
      if (Math.hypot(ax, ay) < 1e-9) {
        ax = center[0] - ox; ay = center[1] - oy;
        if (Math.hypot(ax, ay) < 1) { ax = 1; ay = 0; }
      }
      var al = Math.hypot(ax, ay) || 1;
      return [ox + ax / al * dist, oy + ay / al * dist];
    }
    function fleeGoal() {
      // tres bas en vie : fuir vers le cote sans ennemi (ni ennemi memorise recent), sans mur
      var best = null, bestScore = -1e18;
      for (var s = 0; s < 24; s++) {
        var a = s * 15;
        var ux = Math.cos(a * D2R), uy = Math.sin(a * D2R);
        var nx = ox + ux * 700, ny = oy + uy * 700;
        var clear = 1e9;
        for (var q = 0; q < known.length; q++) {
          var K = known[q];
          var c = Math.hypot(nx - K.x, ny - K.y) - K.rng * (K.visible ? 1 : 0.9);
          if (c < clear) clear = c;
        }
        var score = Math.min(clear, 900);
        if (!wallFree(state, ox, oy, ownRad, step, a, 18)) score -= 100000;
        if (!wallFree(state, nx, ny, ownRad, step, a, 6)) score -= 1000;
        if (!hazardFree(hz, ox, oy, ownRad, step, a, 18)) score -= 200000;
        if (!hazardFree(hz, nx, ny, ownRad, step, a, 6)) score -= 2000;
        score -= 0.08 * Math.hypot(nx - center[0], ny - center[1]); // eviter les coins
        if (score > bestScore) { bestScore = score; best = [nx, ny]; }
      }
      return best || awayPoint(700);
    }

    var ball = pt(state.ball || state.Ball || state.ballPos || state.football);
    var enemyGoal = pt(state.enemyGoal || state.ballGoal || state.goal || state.enemyNet || state.targetGoal);
    var ownGoalPt = pt(state.ownGoal || state.ownNet || state.homeGoal);
    var enemySafe = pt(state.enemySafe || state.enemyHeist || state.enemyVault);
    var ownSafe = pt(state.ownSafe || state.ownHeist || state.ownVault);
    var zoneP = pt(state.hotZone || state.zone || state.captureZone || state.hotZoneCenter);
    var zoneR = 450, zoneObj = null;
    try { zoneObj = state.hotZone || state.zone || state.captureZone; if (zoneObj) zoneR = zoneObj.r || zoneObj.radius || zoneObj[2] || 450; } catch (_) { zoneR = 450; }
    var gas = pt(state.gas || state.gasCenter || state.poison || state.safeZone || state.showdownZone);
    var gasR = 0, gasObj = null;
    try { gasObj = state.gas || state.poison || state.safeZone || state.showdownZone; if (gasObj) gasR = gasObj.r || gasObj.radius || gasObj[2] || 0; } catch (_) { gasR = 0; }

    var inFight = !!(tgt && (tgt.visible || tgt.an < 0.6));
    var goal = null;
    if (hp > 0 && hp < opts.veryLowHp) {
      goal = fleeGoal();
    } else if (hp > 0 && hp < opts.lowHp && !lowEnemy) {
      goal = awayPoint(700);
    } else if (lowEnemy) {
      goal = combatGoal(lowEnemy);
    } else if (reloading && tgt && tgt.d < tgt.rng + 200) {
      goal = awayPoint(500);
    } else if (mode === "gemgrab") {
      var gc = pt(state.gemCenter || state.gems || state.gemZone || state.objective) || center;
      var gr = Math.min(orng * 0.45, 450);
      if (Math.hypot(ox - gc[0], oy - gc[1]) > gr + 80) goal = gc;
      else goal = orbitPoint(gc[0], gc[1], gr, ox, oy, orbitDir);
    } else if (mode === "brawlball") {
      if (ball) {
        var db = Math.hypot(ox - ball[0], oy - ball[1]);
        if (db > 300) goal = ball;
        else {
          var gg = enemyGoal;
          if (!gg) {
            var og = ownGoalPt || [center[0] * 2 - ball[0], center[1] * 2 - ball[1]];
            var bvx = ball[0] - og[0], bvy = ball[1] - og[1], bvl = Math.hypot(bvx, bvy) || 1;
            gg = [ball[0] + bvx / bvl * 600, ball[1] + bvy / bvl * 600];
            if (ownGoalPt) {
              // si le ballon est derriere notre but, viser le centre adverse
              if (Math.hypot(ball[0] - ownGoalPt[0], ball[1] - ownGoalPt[1]) < 200) gg = [center[0] * 2 - ownGoalPt[0], center[1] * 2 - ownGoalPt[1]];
            }
          }
          var gx = gg[0] - ball[0], gy = gg[1] - ball[1], gl = Math.hypot(gx, gy) || 1;
          goal = [ball[0] + gx / gl * 350, ball[1] + gy / gl * 350];
          if (tgt && tgt.d < tgt.rng + 100) goal = combatGoal(tgt);
        }
      } else if (inFight) goal = combatGoal(tgt);
    } else if (mode === "heist") {
      var def = false;
      if (ownSafe) {
        for (i = 0; i < known.length; i++) if (Math.hypot(known[i].x - ownSafe[0], known[i].y - ownSafe[1]) < 750) { def = true; break; }
      }
      if (def && tgt) {
        goal = combatGoal(tgt);
        if (ownSafe) {
          var uxs = ownSafe[0] - tgt.x, uys = ownSafe[1] - tgt.y, uls = Math.hypot(uxs, uys) || 1;
          goal = [tgt.x + uxs / uls * wantDist(tgt), tgt.y + uys / uls * wantDist(tgt)];
        }
      }
      else if (enemySafe) {
        var hr = 0.75 * orng;
        if (Math.hypot(ox - enemySafe[0], oy - enemySafe[1]) > hr + 80) goal = enemySafe;
        else goal = orbitPoint(enemySafe[0], enemySafe[1], hr, ox, oy, orbitDir);
        if (tgt && tgt.d < tgt.rng + 100) goal = combatGoal(tgt);
      } else if (inFight) goal = combatGoal(tgt);
    } else if (mode === "hotzone") {
      if (zoneP) {
        var dz = Math.hypot(ox - zoneP[0], oy - zoneP[1]);
        if (dz > zoneR * 0.6) goal = zoneP;
        else goal = orbitPoint(zoneP[0], zoneP[1], zoneR * 0.4, ox, oy, orbitDir);
        if (tgt && tgt.d < tgt.rng + 80) goal = combatGoal(tgt);
      } else if (inFight) goal = combatGoal(tgt);
    } else if (mode === "showdown") {
      if (gas && gasR > 0) {
        var dg = Math.hypot(ox - gas[0], oy - gas[1]) || 1;
        if (dg > gasR * 0.75) goal = [gas[0] + (ox - gas[0]) / dg * gasR * 0.45, gas[1] + (oy - gas[1]) / dg * gasR * 0.45];
        else goal = orbitPoint(gas[0], gas[1], gasR * 0.45, ox, oy, orbitDir);
        if (tgt && tgt.d < tgt.rng + 80) {
          var cg = combatGoal(tgt);
          // reste du bon cote du gaz
          if (Math.hypot(cg[0] - gas[0], cg[1] - gas[1]) < gasR * 0.85) goal = [(goal[0] + cg[0]) * 0.5, (goal[1] + cg[1]) * 0.5];
        }
      } else if (inFight) goal = combatGoal(tgt);
    } else if (mode === "knockout") {
      if (tgt) {
        // desavantage de vie : reculer ; sinon rester a portee (positions memorisees comprises)
        var kAdv = tgt.hpFrac >= 0 && hp < tgt.hpFrac * 0.6;
        if (kAdv && hp < 0.6) goal = awayPoint(600);
        else goal = combatGoal(tgt);
      }
    }
    // mode inconnu / autre, ou aucun but : orbite autour de l'ennemi le plus proche (ou memorise), sinon patrouille
    if (!goal) {
      if (tgt) goal = combatGoal(tgt);
      else {
        var pa = ((now / 1000) * 50) % 360;
        goal = [center[0] + Math.cos(pa * D2R) * 500, center[1] + Math.sin(pa * D2R) * 500];
        if (Math.hypot(goal[0] - ox, goal[1] - oy) < 60) goal = [center[0] + Math.cos((pa + 180) * D2R) * 500, center[1] + Math.sin((pa + 180) * D2R) * 500];
      }
    }

    // v24 : le repli s'applique a tous les ennemis (ennemi bas compris) des que l'ennemi est sous la borne basse :
    // on n'avance JAMAIS vers l'ennemi pour attaquer
    var lifeRule = (hp > 0 && hp < opts.veryLowHp) || (hp > 0 && hp < opts.lowHp && !lowEnemy);
    if (!lifeRule && tgt) {
      var tbd = bandOf(tgt, wantDist(tgt));
      var td = Math.hypot(ox - tgt.x, oy - tgt.y);
      if (td < tbd[0]) goal = combatGoal(tgt);
    }
    // ---- 4b. jamais de but dans un danger du decor (objet fixe) : on sort le but de la zone
    if (hz.length) {
      for (i = 0; i < hz.length; i++) {
        var HK = hz[i];
        if (HK.moving) continue;
        if (Math.hypot(goal[0] - HK.x, goal[1] - HK.y) < HK.r + 120) {
          var hax = ox - HK.x, hay = oy - HK.y, hal = Math.hypot(hax, hay) || 1;
          goal = [HK.x + hax / hal * (HK.r + 240), HK.y + hay / hal * (HK.r + 240)];
        }
      }
    }
    // ---- 5. direction vers le but, sans mur ni danger du decor ; bloqué dans un coin -> changement d'angle
    var ang = Math.atan2(goal[1] - oy, goal[0] - ox) * R2D;
    if (!isFinite(ang)) ang = tgt ? Math.atan2(oy - tgt.y, ox - tgt.x) * R2D : ((now / 100) % 360);
    if (!isFinite(ang)) ang = 0;
    // coin / blocage : tres peu de mouvement depuis > 300 ms -> tourner
    try {
      var lmv = state.__vbMvLast;
      if (lmv && now - lmv.t > 300 && now - lmv.t < 1200 && Math.hypot(ox - lmv.x, oy - lmv.y) < 6) {
        ang = norm360(ang + orbitDir * 70);
      }
      if (!lmv || Math.hypot(ox - lmv.x, oy - lmv.y) >= 6 || now - lmv.t > 1200) state.__vbMvLast = { x: ox, y: oy, t: now };
    } catch (_) {}
    ang = norm360(freeAngle(state, hz, ox, oy, ownRad, step, ang, 18));
    if (!isFinite(ang)) { ang = tgt ? norm360(Math.atan2(oy - tgt.y, ox - tgt.x) * R2D) : 0; }
    var cands = [ang];
    var offs2 = [15, -15, 35, -35, 60, -60];
    for (i = 0; i < offs2.length; i++) cands.push(norm360(ang + offs2[i]));
    var dbgT = tgt ? { id: tgt.id, d: tgt.d, range: tgt.range, want: wantDist(tgt), band: bandOf(tgt, wantDist(tgt)) } : null;
    return { ang: ang, goal: goal, weight: opts.weight, cands: cands, mode: mode, cls: cls, known: known.length,
      near: near, hazards: hz.length, orng: orng, orngSrc: state.__vbOwnSrc || "defaut", dbgT: dbgT };
  }

  return { plan: plan, opts: opts, normMode: normMode, normName: normName,
    mem: function () { return memory; }, reset: function () { memory = {}; } };
})();

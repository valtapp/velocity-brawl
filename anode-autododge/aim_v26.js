// ===== Velocity Brawl v38 : Aimbot (__VB_AIM) + X-Ray (meme lecture des ennemis) =====
// Remplace l'aimbot du mod (desactive au demarrage : Config._c136, _c140, _c4504, _c124 = false).
// Canal : meme fonction native que l'aimbot du mod (NativeAPI._c255._c1269._c2876) ; on remplace le point
// de visee renvoye par le point predit (x dans les 32 bits bas, y dans les 32 bits hauts).
// Ameliorations v38 (work_aimbot, voir work_aimbot/RAPPORT_AIMBOT.md) :
//  - prediction : solution analytique de l'interception |(P - O) + V cible x T| = v balle x (T - delai)
//    (equation du second degre, repli d / v balle) + delai d'incantation du brawler + terme d'acceleration
//    de la cible + gain de confiance (cible qui gigote / change de direction = moins d'avance) ;
//  - vitesse de balle et portee : lues du projectile joueur (learnShot), sinon du state, sinon table par
//    brawler (repli), sinon defauts 2200 px/s et 1800 px ; delai d'incantation lu du projectile / state /
//    table par brawler (defaut 0) ;
//  - correction de mur : la ligne de vue est verifiee sur le point prevu (avec le rayon de la hitbox);
//    si elle est bloquee, le point est ramene vers la cible (facteurs 0,65 / 0,35 / 0) jusqu'a une ligne
//    degagee, sinon pas de tir ;
//  - choix de cible : score continu (distance, vie basse, menace, proche du reticle, buisson) avec
//    verrou court (350 ms) et changement seulement si une autre cible est nettement meilleure ;
//    ennemis dans un buisson acceptes si la ligne de tir est degagee ;
//  - performance : aucun objet cree par image dans le chemin du hook (solveCore ecrit dans un tampon
//    reutilise), same budgets que la v34/v37 ; solve() public renvoie toujours un objet neuf (tests).
//  - journal : save/vb_aimbot_debug.txt (1 maj/s) + __VB_AUTO_DEBUG (__VB_TEST.AIM.DBG pour Node) ;
//  - X-Ray : panneau texte a l'ecran (TextView overlay Android) : nom / vie / distance des ennemis lus.
var __VB_AIM = (function () {
  var E = __VB_ENG, R2D = E.R2D;
  var CFG = {
    defaultSpeed: 2200, defaultRange: 1800, margin: 30, maxLeadT: 2.0, losStep: 30, maxEnemySpeed: 1600, holdIdMs: 400,
    // v38 : prediction / ciblage
    defaultCastDelay: 0, maxCastDelay: 0.6, accelMax: 3000, accelGain: 0.35,
    minConf: 0.18, jukeDrop: 0.4, turnDrop: 0.65, confRecover: 0.12, confTurnCos: 0.72, confStableCos: 0.86,
    wallFactors: [0.65, 0.35, 0], hitRadFrac: 0.4, hitRadMax: 20,
    stickMs: 350, stickBonus: 180, switchMargin: 90,
    hpWeight: 200, threatWeight: 90, closingWeight: 50, reticleWeight: 150, bushPenalty: 50
  };
  // v38 : parametres par brawler (repli quand le state et le projectile ne donnent rien).
  // range px, speed px/s, delay s (delai d'incantation du tir). Valeurs de reference, a ajuster en jeu ;
  // des que le projectile du joueur est observe (learnShot) ou que state.ownBrawler/ownRange existe,
  // ces valeurs sont remplacees par les valeurs reelles du jeu.
  var BRAWLERS = {
    piper: { range: 2900, speed: 3000, delay: 0.25 },
    colt: { range: 2400, speed: 2900, delay: 0.08 },
    brock: { range: 2400, speed: 2000, delay: 0.30 },
    rico: { range: 2200, speed: 2200, delay: 0.05 },
    jessie: { range: 2300, speed: 2400, delay: 0.10 },
    penny: { range: 2600, speed: 2300, delay: 0.15 },
    nani: { range: 2300, speed: 2500, delay: 0.12 },
    belle: { range: 2900, speed: 3200, delay: 0.10 },
    bo: { range: 2300, speed: 2400, delay: 0.12 },
    barley: { range: 1900, speed: 1900, delay: 0.20 },
    dynamike: { range: 1800, speed: 1700, delay: 0.22 },
    shelly: { range: 1500, speed: 2300, delay: 0.05 },
    bull: { range: 1300, speed: 2200, delay: 0.05 },
    emz: { range: 1700, speed: 2000, delay: 0.10 },
    gene: { range: 1900, speed: 2100, delay: 0.12 },
    tara: { range: 1700, speed: 2100, delay: 0.10 },
    spike: { range: 1900, speed: 2000, delay: 0.12 },
    crow: { range: 2000, speed: 2800, delay: 0.05 },
    leon: { range: 1700, speed: 2500, delay: 0.06 },
    poco: { range: 1900, speed: 1800, delay: 0.15 }
  };
  var mem = {
    hookCalls: 0, applied: 0, hooked: false, hookErr: "", grid: null, track: {}, tgt: null, tgtT: 0, shot: null, shotT: 0, shotState: null,
    last: null, col: null, err: "", dbgT: 0, dbgText: "", xrTried: false, xrTv: null, xrOk: false, xrErr: "", xrText: "", xrT: 0, battleOn: false,
    pos: [0, 0], out: [], seen: {}, posR: { x: 0, y: 0 }, pr: { x: 0, y: 0, t: 0, flight: 0, conf: 1 }, xrBuf: [],
    // v38 : tampons reutilises (aucune allocation par image dans le hook)
    hout: { ok: false, reason: "", enemies: 0, x: 0, y: 0, ang: 0, id: null, dist: 0, lead: 0, vx: 0, vy: 0, range: 0, speed: 0,
      rangeSrc: "", speedSrc: "", ex: 0, ey: 0, delay: 0, flight: 0, conf: 1, wallFactor: 1, hitR: 0, bush: false, score: 0,
      rejected: { range: 0, wall: 0 } },
    ch: { best: null, id: null, d: 0, score: 0, curScore: 0, hasCur: false },
    rej: { range: 0, wall: 0 },
    aimDeg: -1,
    stats: { wallAdj: 0, bushTargets: 0, switches: 0, jukes: 0, confLeads: 0 }
  };
  var AIM_CFG = { vision: 10 }; // v34 : objet cfg constant pour collectShared
  var RANGE_KEYS = ["ownRange", "attackRange", "brawlerRange", "rangeMax", "range"];
  var RANGE_KEYS2 = ["range", "attackRange", "rangeMax"];
  var SPEED_KEYS = ["ownSpeed", "projectileSpeed", "ownProjectileSpeed", "attackSpeed", "bulletSpeed"];
  var DELAY_KEYS = ["ownCastDelay", "castDelay", "castTime", "attackDelay"];
  function nowMs() { return Date.now(); }
  function pt(v) {
    if (!v) return null;
    if (typeof v.x === "number" && typeof v.y === "number") return [v.x, v.y];
    if (typeof v[0] === "number" && typeof v[1] === "number") return [v[0], v[1]];
    if (v.pos) return pt(v.pos);
    if (v.position) return pt(v.position);
    return null;
  }
  function norm360(a) { return ((a % 360) + 360) % 360; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function normName(s) { return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function brawlerNameOf(state) {
    if (!state) return "";
    try {
      var o = state.own;
      var n = state.ownBrawler || state.ownName || state.brawler || state.ownCharacter || state.character ||
        (o && (o.brawler || o.name || o.character)) || "";
      return normName(n);
    } catch (_) { return ""; }
  }
  function brawlerParams(state) {
    var n = brawlerNameOf(state);
    if (!n) return null;
    if (Object.prototype.hasOwnProperty.call(BRAWLERS, n)) return BRAWLERS[n];
    return null;
  }

  // --- prediction : solution analytique de l'interception ---
  // Cherche T (temps total = delai + temps de vol) tel que |(E + V x T) - O| = bs x (T - delai).
  // Developpe : (v2 - bs2) T2 + 2 (d.V + bs2 x delai) T + (d2 - bs2 x delai2) = 0 ; on garde la plus
  // petite racine T >= delai qui verifie reellement l'equation (pas la racine parasite du carre).
  // Repli si pas de solution reelle (cible plus rapide que la balle ou qui fuit) : T = delai + d / bs.
  function solveLead(dx, dy, vx, vy, bs, maxT, delay) {
    var a = vx * vx + vy * vy - bs * bs;
    var b = 2 * (dx * vx + dy * vy + bs * bs * delay);
    var c = dx * dx + dy * dy - bs * bs * delay * delay;
    var T = -1, d = 0;
    if (Math.abs(a) < 1e-6) {
      if (Math.abs(b) > 1e-6) { T = -c / b; if (T < delay) T = -1; }
    } else {
      var disc = b * b - 4 * a * c;
      if (disc >= 0) {
        var sq = Math.sqrt(disc);
        var q = -0.5 * (b + (b >= 0 ? sq : -sq));
        var r1 = q / a;
        var r2 = q !== 0 ? c / q : 0;
        var cand = -1;
        var t1 = r1 >= delay ? r1 : -1, t2 = r2 >= delay ? r2 : -1;
        if (t1 >= 0 && t2 >= 0) cand = t1 < t2 ? t1 : t2;
        else if (t1 >= 0) cand = t1;
        else if (t2 >= 0) cand = t2;
        // verification : ecarte la racine parasite (distance = bs x temps de vol)
        if (cand >= 0) {
          var fl = cand - delay;
          var px = dx + vx * cand, py = dy + vy * cand;
          var dist = Math.sqrt(px * px + py * py);
          if (Math.abs(dist - bs * fl) <= 1e-3 * Math.max(1, dist)) T = cand;
        }
      }
    }
    if (!(T > 0) || !isFinite(T)) { d = Math.sqrt(dx * dx + dy * dy); T = delay + d / bs; }
    if (delay > 0 && T < delay) T = delay;
    if (maxT > 0 && T > maxT) T = maxT;
    return T;
  }
  // predict(ex, ey, vx, vy, ox, oy, bs, maxT, delay, ax, ay, gain) : renvoie { x, y, t, flight, conf }
  // t = avance totale (delai + vol), flight = temps de vol effectif apres gain de confiance.
  function predictFull(ex, ey, vx, vy, ox, oy, bs, maxT, delay, ax, ay, gain, out) {
    if (!(bs > 0) || !isFinite(bs)) bs = CFG.defaultSpeed;
    delay = (delay > 0 && isFinite(delay)) ? delay : 0;
    if (delay > CFG.maxCastDelay) delay = CFG.maxCastDelay;
    if (gain != null && (!(gain > 0) || !isFinite(gain))) gain = 1;
    if (gain == null) gain = 1;
    if (gain > 1) gain = 1; if (gain < CFG.minConf) gain = CFG.minConf;
    var dx = ex - ox, dy = ey - oy;
    var T = solveLead(dx, dy, vx, vy, bs, maxT, delay);
    // gain de confiance : seule la partie vol est reduite (le delai d'incantation reste entier)
    var fl = T - delay;
    if (fl < 0) fl = 0;
    var flUsed = fl * gain;
    var Tused = delay + flUsed;
    var px = ex + vx * Tused, py = ey + vy * Tused;
    // terme d'acceleration (cible qui accelere), borne pour ne pas partir en vrille
    if (ax || ay) {
      if (!isFinite(ax)) ax = 0; if (!isFinite(ay)) ay = 0;
      var a2 = ax * ax + ay * ay;
      if (a2 > 1e-6) {
        var mag = Math.sqrt(a2);
        if (mag > CFG.accelMax) { ax = ax * CFG.accelMax / mag; ay = ay * CFG.accelMax / mag; }
        var k = 0.5 * CFG.accelGain * flUsed * flUsed;
        px += ax * k; py += ay * k;
      }
    }
    out.x = px; out.y = py; out.t = Tused; out.flight = flUsed; out.conf = gain;
    return out;
  }
  // --- prediction : position future du centre de la cible (API publique, objet neuf) ---
  function predict(ex, ey, vx, vy, ox, oy, bs, maxT, delay, ax, ay, gain) {
    var o = { x: 0, y: 0, t: 0, flight: 0, conf: 1 };
    predictFull(ex, ey, vx, vy, ox, oy, bs, maxT, delay, ax, ay, gain, o);
    return o;
  }
  // v34/v38 : version interne sans allocation (objet mem.pr reutilise), lue tout de suite par solveCore()
  function predictFast(ex, ey, vx, vy, ox, oy, bs, maxT, delay, ax, ay, gain) {
    return predictFull(ex, ey, vx, vy, ox, oy, bs, maxT, delay, ax, ay, gain, mem.pr);
  }
  // --- ligne de vue : vrai si aucun mur (tuile bloquee) entre (x0,y0) et (x1,y1) ---
  function los(grid, x0, y0, x1, y1, rad) {
    if (!grid) return true;
    var d = Math.hypot(x1 - x0, y1 - y0);
    if (!(d > 0)) return true;
    var n = Math.ceil(d / CFG.losStep);
    for (var i = 2; i < n; i++) {
      var f = i / n;
      if (E.blockedAt(grid, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, rad || 1)) return false;
    }
    return true;
  }
  // --- portee du joueur : champ du state, sinon table par brawler, sinon 1800 ---
  var _ownR = { range: 0, src: "" };
  function ownRange(state) {
    // v34 : plus de tableaux crees a chaque appel
    try {
      for (var i = 0; i < 5; i++) {
        var v = state[RANGE_KEYS[i]];
        if (typeof v === "number" && v > 0 && isFinite(v)) { _ownR.range = v; _ownR.src = "state." + RANGE_KEYS[i]; return _ownR; }
      }
      var ow = state.own;
      if (ow && typeof ow === "object") {
        for (var j = 0; j < 3; j++) {
          var v2 = ow[RANGE_KEYS2[j]];
          if (typeof v2 === "number" && v2 > 0 && isFinite(v2)) { _ownR.range = v2; _ownR.src = "state.own"; return _ownR; }
        }
      }
      var bp = brawlerParams(state);
      if (bp && bp.range > 0) { _ownR.range = bp.range; _ownR.src = "brawler." + brawlerNameOf(state); return _ownR; }
    } catch (_) {}
    _ownR.range = CFG.defaultRange; _ownR.src = "defaut";
    return _ownR;
  }
  // --- vitesse de balle / portee : lues du projectile du joueur (speed, maxRange) ---
  function readDelay(p) {
    if (!p) return 0;
    var ks = ["castDelay", "castTime", "delay", "attackDelay", "castMs"];
    for (var i = 0; i < ks.length; i++) {
      var v = p[ks[i]];
      if (typeof v === "number" && v >= 0 && isFinite(v)) {
        if (ks[i] === "castMs") v = v / 1000;
        if (v > CFG.maxCastDelay) v = CFG.maxCastDelay;
        return v;
      }
    }
    return 0;
  }
  function learnShot(state, ox, oy, now) {
    // v34 : relu au plus toutes les learnMs (400 ms par defaut) ; plus d'allocation par projectile
    if (state === mem.shotState && now - mem.shotT < __VB_TUNE.learnMs && mem.shot) return mem.shot;
    mem.shotT = now; mem.shotState = state;
    var got = false, bs = 0, br = 0, bt0 = -1, bd = 0;
    try {
      var ps = state.Projectiles, ownPtr = state._c2892;
      for (var k in ps) {
        var p = ps[k];
        if (!p || !(p.speed > 0) || !(p.maxRange > 0) || !isFinite(p.speed) || !isFinite(p.maxRange)) continue;
        var sp = p._c3011, own;
        if (ownPtr != null && p.owner != null) own = (p.owner === ownPtr);
        else if (sp) own = Math.hypot((sp.x != null ? sp.x : sp[0]) - ox, (sp.y != null ? sp.y : sp[1]) - oy) < 70;
        else own = false;
        if (!own) continue;
        if (!ownPtr && !sp) continue;
        var t0 = typeof p._c2932 === "number" ? p._c2932 : 0;
        if (!got || t0 >= bt0) { got = true; bs = p.speed; br = p.maxRange; bt0 = t0; bd = readDelay(p); }
      }
    } catch (_) {}
    if (got) {
      var sh = mem.shot;
      if (!sh || sh.speed !== bs || sh.range !== br || sh.delay !== bd) {
        sh = { speed: bs, range: br, t0: bt0, delay: bd };
        mem.shot = sh; if (state) { try { state.__vbShot = sh; } catch (_) {} }
      } else sh.t0 = bt0;
    } else if (state && state.__vbShot && state.__vbShot.speed > 0) {
      var sb = state.__vbShot;
      if (mem.shot !== sb) mem.shot = (mem.shot && mem.shot.speed === sb.speed && mem.shot.range === sb.range && mem.shot.delay === sb.delay) ? mem.shot : sb;
    }
    return mem.shot;
  }
  // --- vitesse des ennemis : lues du deplacement entre deux images ---
  // v34 : track() public cree des objets (tests) ; trackFast() reutilise suivi et sortie (boucle de jeu).
  // v38 : chaque suivi garde aussi la confiance (chute sur changement de direction, remonte si stable)
  //       et l'acceleration lissee (ax, ay).
  function updateTrack(prev, px, py, now) {
    var vx = 0, vy = 0, dt = 0, rvx = 0, rvy = 0;
    if (prev) {
      dt = (now - prev.t) / 1000;
      var dx = px - prev.x, dy = py - prev.y;
      if (dt > 0.004 && dt < 0.75) {
        var step = Math.hypot(dx, dy);
        if (step < 1.5) { vx = 0; vy = 0; }
        else if (step / dt > CFG.maxEnemySpeed) { vx = 0; vy = 0; } // teleport / saut
        else {
          rvx = dx / dt; rvy = dy / dt;
          if (prev.vx === 0 && prev.vy === 0) { vx = rvx; vy = rvy; }
          else { vx = prev.vx * 0.5 + rvx * 0.5; vy = prev.vy * 0.5 + rvy * 0.5; }
        }
      } else if (dt <= 0.004) { vx = prev.vx; vy = prev.vy; }
      // v38 : confiance + acceleration. La confiance compare le deplacement brut (rvx, rvy) a la
      // vitesse lissee precedente : un demi-tour est vu tout de suite (le lissage 50 % passerait par 0).
      var spd = Math.hypot(rvx, rvy), pspd = Math.hypot(prev.vx, prev.vy);
      if (spd < 50 || pspd < 50) {
        prev.conf = prev.conf == null ? 1 : Math.min(1, prev.conf + CFG.confRecover);
      } else {
        var cos = (rvx * prev.vx + rvy * prev.vy) / (spd * pspd);
        if (cos < CFG.confTurnCos) {
          var drop = cos < 0 ? CFG.jukeDrop : CFG.turnDrop;
          prev.conf = Math.max(CFG.minConf, (prev.conf == null ? 1 : prev.conf) * drop);
          if (cos < 0) prev.jukes = (prev.jukes || 0) + 1;
        } else if (cos >= CFG.confStableCos) {
          prev.conf = Math.min(1, (prev.conf == null ? 1 : prev.conf) + CFG.confRecover);
        }
      }
      if (dt > 0.004 && dt < 0.75) {
        var ax = (vx - prev.vx) / dt, ay = (vy - prev.vy) / dt;
        prev.ax = prev.ax * 0.5 + ax * 0.5; prev.ay = prev.ay * 0.5 + ay * 0.5;
      }
      prev.x = px; prev.y = py; prev.t = now; prev.vx = vx; prev.vy = vy;
    } else {
      prev = { x: px, y: py, t: now, vx: 0, vy: 0, o: null, conf: 1, ax: 0, ay: 0, jukes: 0 };
    }
    return prev;
  }
  function track(enemies, now) {
    var tr = mem.track, out = [], seen = {};
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      var px, py;
      if (typeof e.x === "number" && typeof e.y === "number") { px = e.x; py = e.y; } else { var pe = pt(e); if (!pe) continue; px = pe[0]; py = pe[1]; }
      var id = e.id != null ? String(e.id) : ("p" + Math.round(px / 60) + "_" + Math.round(py / 60));
      var prev = tr[id] || null;
      prev = tr[id] = updateTrack(prev, px, py, now);
      seen[id] = 1;
      out.push({ id: id, x: px, y: py, vx: prev.vx, vy: prev.vy, br: e.br || e.radius || 40, hpFrac: e.hpFrac, name: e.name || "", src: e.src || "", range: e.range || 0,
        conf: prev.conf, ax: prev.ax, ay: prev.ay, hidden: !!(e.hidden || e.inBush || e.bush || e.hiddenInBush || e.stealth) });
    }
    return trackFinish(tr, seen, now, out);
  }
  function trackFinish(tr, seen, now, out) {
    for (var k in tr) {
      if (seen[k]) continue;
      if (now - tr[k].t > CFG.holdIdMs) delete tr[k];
    }
    return out;
  }
  function trackFast(enemies, now) {
    var tr = mem.track, out = mem.out, seen = mem.seen;
    for (var k0 in seen) delete seen[k0];
    out.length = 0;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      var px, py;
      if (typeof e.x === "number" && typeof e.y === "number") { px = e.x; py = e.y; } else { var pe = pt(e); if (!pe) continue; px = pe[0]; py = pe[1]; }
      var id = e.id != null ? (typeof e.id === "string" ? e.id : String(e.id)) : ("p" + Math.round(px / 60) + "_" + Math.round(py / 60));
      var prev = tr[id] || null;
      prev = tr[id] = updateTrack(prev, px, py, now);
      seen[id] = 1;
      var eo = prev.o;
      if (!eo) eo = prev.o = { id: id, x: 0, y: 0, vx: 0, vy: 0, br: 40, hpFrac: -1, name: "", src: "", range: 0, conf: 1, ax: 0, ay: 0, hidden: false };
      eo.x = px; eo.y = py; eo.vx = prev.vx; eo.vy = prev.vy; eo.br = e.br || e.radius || 40; eo.hpFrac = e.hpFrac;
      eo.name = e.name || ""; eo.src = e.src || ""; eo.range = e.range || 0;
      eo.conf = prev.conf; eo.ax = prev.ax; eo.ay = prev.ay;
      eo.hidden = !!(e.hidden || e.inBush || e.bush || e.hiddenInBush || e.stealth);
      out.push(eo);
    }
    return trackFinish(tr, seen, now, out);
  }
  // --- buisson : drapeau de l'ennemi ou tuile de buisson ---
  function tileIsBush(grid, x, y) {
    if (!grid) return false;
    try {
      var col = grid[Math.floor(x / 300)];
      var t = col && col[Math.floor(y / 300)];
      return !!(t && (t._c3034 === true || t._c3035 === true || t.bush === true || t.inBush === true || t.bushTile === true));
    } catch (_) { return false; }
  }
  function enemyInBush(e, grid) {
    if (e.hidden || e.inBush || e.bush === true || e.hiddenInBush || e.stealth) return true;
    if (typeof e.fields === "string" && /(^|[ ,])(bush|inBush|hidden|hiddenInBush|stealth)([ ,]|$)/.test(e.fields)) return true;
    return tileIsBush(grid, e.x, e.y);
  }
  // --- choix de la cible : score continu + verrou court + virage seulement si nettement meilleur ---
  // Ecrit le resultat dans chOut (mem.ch) : best (entree ou null), d, score.
  function chooseCore(list, ox, oy, range, grid, chOut) {
    var rej = mem.rej;
    rej.range = 0; rej.wall = 0;
    chOut.best = null; chOut.id = null; chOut.d = 0; chOut.score = 0; chOut.curScore = 0; chOut.hasCur = false;
    var nowT = mem.nowT || 0, tg = mem.tgt, tgT = mem.tgtT || 0;
    var haveTg = !!(tg && tgT && nowT - tgT <= CFG.stickMs);
    var maxD = range + CFG.margin, k;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      var dx = e.x - ox, dy = e.y - oy;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > maxD) { rej.range++; continue; }
      if (!los(grid, ox, oy, e.x, e.y, 0)) { rej.wall++; continue; }
      var s = d;
      if (e.hpFrac >= 0) s -= (1 - e.hpFrac) * CFG.hpWeight;
      if (e.range > 0 && e.range + 120 >= d) s -= CFG.threatWeight;
      if (d > 1) {
        var closing = (e.vx * dx + e.vy * dy) / d; // negatif = la cible approche
        if (closing < -40) s -= CFG.closingWeight;
      }
      if (mem.aimDeg >= 0) {
        var ang = Math.atan2(dy, dx) * R2D;
        var diff = Math.abs(((ang - mem.aimDeg + 540) % 360) - 180);
        if (diff < 75) s -= (1 - diff / 75) * CFG.reticleWeight;
      }
      if (enemyInBush(e, grid)) s += CFG.bushPenalty;
      var isCur = haveTg && e.id === tg;
      if (isCur) { s -= CFG.stickBonus; chOut.curScore = s; chOut.hasCur = true; }
      if (!chOut.best || s < chOut.score) {
        chOut.best = e; chOut.id = e.id; chOut.d = d; chOut.score = s;
      }
    }
    // hysteresis : la cible actuelle est gardee tant qu'une autre n'est pas plus basse de switchMargin
    if (chOut.hasCur && (!chOut.best || chOut.id !== tg)) {
      if (chOut.best && chOut.score > chOut.curScore - CFG.switchMargin) {
        for (var j = 0; j < list.length; j++) {
          if (list[j].id === tg) { chOut.best = list[j]; chOut.id = tg; var ddx = list[j].x - ox, ddy = list[j].y - oy; chOut.d = Math.sqrt(ddx * ddx + ddy * ddy); chOut.score = chOut.curScore; break; }
        }
      }
    }
    return chOut;
  }
  function choose(list, ox, oy, range, grid) {
    var c = chooseCore(list, ox, oy, range, grid, mem.ch);
    var rej = { range: mem.rej.range, wall: mem.rej.wall };
    return { best: c.best ? { e: c.best, d: c.d, score: c.score } : null, rejected: rej };
  }
  // --- calcul complet : ecrit dans out (tampon reutilisable), renvoie out ---
  function solveCore(state, enemies, ownPos, now, grid, shot, out) {
    var ox = ownPos[0], oy = ownPos[1];
    mem.nowT = now;
    // v38 : reticle (angle de visee du joueur), lu s'il existe (state._c2984 = angle en degres)
    var ret = -1;
    try {
      var rv = state && state.aimAngle;
      if (typeof rv === "number" && isFinite(rv)) ret = norm360(rv);
      else if (state && typeof state._c2984 === "number" && isFinite(state._c2984)) ret = norm360(state._c2984);
      else if (state && typeof state.aimAngleDeg === "number" && isFinite(state.aimAngleDeg)) ret = norm360(state.aimAngleDeg);
    } catch (_) {}
    mem.aimDeg = ret;
    var rej = out.rejected || (out.rejected = { range: 0, wall: 0 });
    out.rejected = rej;
    out.ok = false; out.reason = ""; out.enemies = enemies.length; out.x = 0; out.y = 0; out.ang = 0; out.id = null; out.dist = 0;
    out.lead = 0; out.vx = 0; out.vy = 0; out.range = 0; out.speed = 0; out.ex = 0; out.ey = 0; out.delay = 0; out.flight = 0;
    out.conf = 1; out.wallFactor = 1; out.hitR = 0; out.bush = false; out.score = 0;
    var or = ownRange(state);
    var orng = or.range, orngSrc = or.src;
    if (shot && shot.range > 0) { out.range = shot.range; out.rangeSrc = "tir joue (maxRange)"; }
    else { out.range = orng; out.rangeSrc = orngSrc; }
    if (shot && shot.speed > 0) { out.speed = shot.speed; out.speedSrc = "tir joue (speed)"; }
    else {
      // v38 : vitesse explicite du state, sinon table par brawler, sinon defaut
      var spd = 0, ssrc = "defaut";
      try {
        for (var si = 0; si < SPEED_KEYS.length; si++) {
          var sv = state[SPEED_KEYS[si]];
          if (typeof sv === "number" && sv > 0 && isFinite(sv)) { spd = sv; ssrc = "state." + SPEED_KEYS[si]; break; }
        }
        if (!spd) { var bp = brawlerParams(state); if (bp && bp.speed > 0) { spd = bp.speed; ssrc = "brawler." + brawlerNameOf(state); } }
      } catch (_) {}
      out.speed = spd > 0 ? spd : CFG.defaultSpeed; out.speedSrc = spd > 0 ? ssrc : "defaut";
    }
    // v38 : delai d'incantation (projectile observe, sinon state, sinon table brawler, sinon 0)
    var del = 0;
    try {
      if (shot && shot.delay > 0 && isFinite(shot.delay)) del = shot.delay;
      else {
        for (var di = 0; di < DELAY_KEYS.length; di++) {
          var dv = state[DELAY_KEYS[di]];
          if (typeof dv === "number" && dv >= 0 && isFinite(dv)) { del = dv; break; }
        }
        if (!del) { var bp2 = brawlerParams(state); if (bp2 && bp2.delay > 0) del = bp2.delay; }
      }
    } catch (_) {}
    if (del > CFG.maxCastDelay) del = CFG.maxCastDelay;
    out.delay = del;
    var list = trackFast(enemies || [], now); // v34 : suivi sans allocation
    var ch = chooseCore(list, ox, oy, out.range, grid, mem.ch);
    var prevTgt = mem.tgt;
    rej.range = mem.rej.range; rej.wall = mem.rej.wall;
    if (!ch.best) {
      out.reason = (enemies && enemies.length) ? ("aucune cible valide (hors portee=" + rej.range + ", mur=" + rej.wall + ")") : "aucun ennemi";
      return out;
    }
    var e = ch.best;
    if (prevTgt && e.id !== prevTgt) mem.stats.switches++;
    out.id = e.id; out.dist = ch.d; out.vx = e.vx; out.vy = e.vy; out.ex = e.x; out.ey = e.y; out.score = ch.score;
    out.bush = enemyInBush(e, grid);
    out.hitR = e.br > 0 ? e.br : 0;
    // v38 : gain de confiance + acceleration seulement si la cible bouge et change de direction
    var conf = e.conf == null ? 1 : e.conf;
    var ax = 0, ay = 0;
    if (conf < 1) { mem.stats.confLeads++; }
    if (conf >= 0.5) { ax = e.ax || 0; ay = e.ay || 0; }
    var pr = predictFast(e.x, e.y, e.vx, e.vy, ox, oy, out.speed, CFG.maxLeadT, del, ax, ay, conf);
    var prX = pr.x, prY = pr.y, prT = pr.t, prFl = pr.flight;
    out.conf = conf;
    var dp = Math.hypot(prX - ox, prY - oy);
    if (dp > out.range + CFG.margin) { out.reason = "cible prevue hors portee (" + Math.round(dp) + " > " + Math.round(out.range + CFG.margin) + ")"; return out; }
    // v38 : correction de mur sur le point prevu. Rayon de verification = rayon de la hitbox (borne).
    var rad = out.hitR > 0 ? Math.min(CFG.hitRadMax, out.hitR * CFG.hitRadFrac) : 0;
    var fx = prX, fy = prY, wf = 1, clear = los(grid, ox, oy, prX, prY, rad);
    if (!clear) {
      var fs = CFG.wallFactors;
      for (var fi = 0; fi < fs.length; fi++) {
        var f = fs[fi];
        var qx = e.x + (prX - e.x) * f, qy = e.y + (prY - e.y) * f;
        if (los(grid, ox, oy, qx, qy, rad)) { fx = qx; fy = qy; wf = f; clear = true; mem.stats.wallAdj++; break; }
      }
      if (!clear) { out.reason = "mur sur le point prevu"; return out; }
    }
    if (out.bush) mem.stats.bushTargets++;
    out.x = fx; out.y = fy; out.lead = prT * wf; out.wallFactor = wf; out.flight = prFl * wf;
    out.ang = norm360(Math.atan2(fy - oy, fx - ox) * R2D);
    out.ok = true;
    // v38 : verrou court (le hook refait la meme affectation, sans effet de bord)
    mem.tgt = e.id; mem.tgtT = now;
    return out;
  }
  // --- calcul complet (pur : utilisable en test Node ; renvoie toujours un objet neuf) ---
  function solve(state, enemies, ownPos, now, grid, shot) {
    var d = solveCore(state, enemies, ownPos, now, grid, shot, {
      ok: false, reason: "", enemies: 0, x: 0, y: 0, ang: 0, id: null, dist: 0, lead: 0, vx: 0, vy: 0, range: 0, speed: 0,
      rangeSrc: "", speedSrc: "", ex: 0, ey: 0, delay: 0, flight: 0, conf: 1, wallFactor: 1, hitR: 0, bush: false, score: 0,
      rejected: { range: 0, wall: 0 }
    });
    return d;
  }

  // --- journal de debug aimbot ---
  function dbgPath() {
    try {
      if (typeof globalThis.__VB_AUTO_PATH === "function") {
        var p = globalThis.__VB_AUTO_PATH();
        if (typeof p === "string" && p) return p.replace(/vb_automove\.txt$/, "vb_aimbot_debug.txt");
      }
    } catch (_) {}
    return "/data/user/0/com.supercell.brawlstars/save/vb_aimbot_debug.txt";
  }
  function dbgText(st) {
    var T = nowMs(), L = [], hh = new Date(T), two = function (x) { return (x < 10 ? "0" : "") + x; };
    L.push("Velocity Brawl v38 - journal Aimbot + X-Ray (1 maj/s) " + two(hh.getHours()) + ":" + two(hh.getMinutes()) + ":" + two(hh.getSeconds()));
    L.push("hook=" + (mem.hooked ? "installe" : "NON installe") + (mem.hookErr ? " (" + mem.hookErr + ")" : "") + " | appels=" + mem.hookCalls + " | remplacements=" + mem.applied +
      " | xray=" + (mem.xrOk ? "ok" : (mem.xrErr ? "erreur (" + mem.xrErr + ")" : "non initialise")));
    var r = mem.last;
    if (r) {
      L.push("balle: vitesse=" + r1(r.speed) + " px/s (" + r.speedSrc + ") | portee=" + Math.round(r.range) + " (" + r.rangeSrc + ")");
      L.push("prediction: delai=" + Math.round((r.delay || 0) * 1000) + " ms | vol=" + Math.round((r.flight || 0) * 1000) + " ms | confiance=" + r1(r.conf != null ? r.conf : 1) + " | facteur mur=" + (r.wallFactor != null ? r.wallFactor : 1));
      if (r.ok) {
        L.push("cible: " + r.id + " pos=" + Math.round(r.ex) + "," + Math.round(r.ey) + " vitesse=" + r1(r.vx) + "," + r1(r.vy) + " px/s | distance=" + Math.round(r.dist));
        L.push("calcul: point vise=" + Math.round(r.x) + "," + Math.round(r.y) + " avance=" + Math.round(r.lead * 1000) + " ms | angle=" + r1(r.ang));
        L.push("applique: point=" + Math.round(r.x) + "," + Math.round(r.y) + " | angle=" + r1(r.ang));
      } else {
        L.push("tir: NON (" + r.reason + ")");
      }
    } else {
      L.push("tir: aucun calcul (pas encore en combat)");
    }
    var col = mem.col;
    if (col) {
      L.push("ennemis lus=" + col.enemies.length + " | sources=" + (col.enemySrc || "?"));
      for (var i = 0; i < col.enemies.length && i < 6; i++) {
        var e = col.enemies[i];
        L.push(" - " + (e.name || e.id) + " pos=" + Math.round(e.x) + "," + Math.round(e.y) + " vie=" + (e.hpFrac >= 0 ? Math.round(e.hpFrac * 100) + "%" : "?") + " d=" + Math.round(Math.hypot(e.x - (mem.last && mem.last.ox != null ? mem.last.ox : 0), e.y - (mem.last && mem.last.oy != null ? mem.last.oy : 0)) || e.dist || 0) + " | " + e.src + " | champs: " + e.fields);
      }
    }
    if (st) L.push("champs state: " + E.stateKeyNames(st, 50));
    if (mem.err) L.push("erreur: " + mem.err);
    return L.join("\n") + "\n";
  }
  function dbgWrite(st, force) {
    if (!force && !__vbDebugWanted()) return mem.dbgText;
    var T = nowMs();
    if (!force && mem.dbgT && T - mem.dbgT < 1000) return mem.dbgText;
    mem.dbgT = T;
    var txt = "";
    try { txt = dbgText(st); } catch (e) { txt = "journal: erreur " + String(e) + "\n"; }
    mem.dbgText = txt;
    try { globalThis.__VB_AIM_DEBUG = txt; } catch (_) {}
    try {
      var f = new File(dbgPath(), "w");
      f.write(txt);
      try { f.flush(); } catch (_) {}
      f.close();
    } catch (_) {}
    return txt;
  }

  // --- X-Ray : panneau texte a l'ecran (TextView overlay Android), ennemis lus en memoire ---
  function xrInit() {
    if (mem.xrTried) return;
    mem.xrTried = true;
    if (typeof Java === "undefined" || !Java.available) { mem.xrErr = "Java absent"; return; }
    try {
      Java.perform(function () {
        try {
          var ActivityThread = Java.use("android.app.ActivityThread");
          var app = ActivityThread.currentApplication();
          if (!app) { mem.xrErr = "pas d'application"; return; }
          var ctx = app.getApplicationContext();
          var Settings = Java.use("android.provider.Settings");
          if (!Settings.canDrawOverlays(ctx)) { mem.xrErr = "permission overlay refusee"; return; }
          Java.scheduleOnMainThread(function () {
            try {
              var TextView = Java.use("android.widget.TextView");
              var Color = Java.use("android.graphics.Color");
              var Typeface = Java.use("android.graphics.Typeface");
              var LayoutParams = Java.use("android.view.WindowManager$LayoutParams");
              var WindowManager = Java.use("android.view.WindowManager");
              var tv = TextView.$new(ctx);
              tv.setTextSize(11);
              tv.setTextColor(Color.parseColor("#FF66FF66"));
              tv.setBackgroundColor(Color.parseColor("#AA000000"));
              tv.setPadding(16, 8, 16, 8);
              tv.setTypeface(Typeface.MONOSPACE.value);
              tv.setText("X-RAY v25");
              var wm = Java.cast(ctx.getSystemService("window"), WindowManager);
              var lp = LayoutParams.$new(-2, -2, 2038, 536, -3);
              lp.gravity.value = 51;
              lp.x.value = 24; lp.y.value = 96;
              wm.addView(tv, lp);
              mem.xrTv = tv; mem.xrOk = true;
            } catch (e) { mem.xrErr = String(e).substr(0, 90); }
          });
        } catch (e) { mem.xrErr = String(e).substr(0, 90); }
      });
    } catch (e) { mem.xrErr = String(e).substr(0, 90); }
  }
  function xrUpdate(enemies, ownPos) {
    var T = nowMs();
    if (T - mem.xrT < __VB_TUNE.xrayMs) return;
    mem.xrT = T;
    var ox = ownPos[0], oy = ownPos[1], n = enemies.length;
    // v34 : pas de slice/sort/closure : les 8 plus proches choisis par balayage dans un tampon reutilise
    var buf = mem.xrBuf; buf.length = 0;
    var lim = n < 8 ? n : 8;
    var txt;
    if (!n) {
      txt = "X-RAY v25  ennemis=0\naucun";
    } else {
      for (var i = 0; i < n; i++) {
        var e = enemies[i];
        var d = Math.hypot(e.x - ox, e.y - oy);
        if (buf.length < lim) { buf.push({ e: e, d: d }); buf.sort(function (a, b) { return a.d - b.d; }); }
        else if (d < buf[lim - 1].d) { buf[lim - 1].e = e; buf[lim - 1].d = d; buf.sort(function (a, b) { return a.d - b.d; }); }
      }
      txt = "X-RAY v25  ennemis=" + n;
      for (var k = 0; k < buf.length; k++) {
        var ek = buf[k].e;
        txt += "\n" + (ek.name || ek.id) + (ek.hpFrac >= 0 ? " " + Math.round(ek.hpFrac * 100) + "%" : "") + "  " + Math.round(buf[k].d) + " px";
      }
    }
    if (!mem.xrTv) { if (!mem.xrTried) xrInit(); return; }
    if (txt === mem.xrText) return;
    mem.xrText = txt;
    try {
      Java.scheduleOnMainThread(function () { try { mem.xrTv.setText(mem.xrText); } catch (_) {} });
    } catch (_) {}
  }

  // --- hook du canal de visee (meme fonction native que l'aimbot du mod) ---
  function getState() {
    try { if (typeof vr_405 !== "undefined" && vr_405 && vr_405._c2983) return vr_405._c2983; } catch (_) {}
    try { if (globalThis.__VB_LAST && globalThis.__VB_LAST.state) return globalThis.__VB_LAST.state; } catch (_) {}
    return null;
  }
  function install() {
    if (mem.hooked) return true;
    try {
      if (typeof Interceptor === "undefined" || typeof NativeAPI === "undefined" || typeof Offsets === "undefined") { mem.hookErr = "Interceptor/NativeAPI absents"; return false; }
      var target = NativeAPI._c255 && NativeAPI._c255._c1269 && NativeAPI._c255._c1269._c2876;
      if (!target) { mem.hookErr = "fonction de visee introuvable"; return false; }
      Interceptor.attach(target, {
        onEnter: function (args) {
          mem.hookCalls++;
          this.__vbAimOn = false;
          try {
            var st = getState();
            var own = st && st._c2892;
            if (st && st._c2920 && own && args[0] && !args[0].isNull() && args[0].equals(own)) this.__vbAimOn = true;
          } catch (_) {}
        },
        onLeave: function (retval) {
          try {
            if (!this.__vbAimOn) return;
            var st = getState();
            if (!st || !st._c2920 || !st._c2947) return;
            // v34 : position lue dans un tableau reutilise (plus d'allocation)
            var rp = st._c2947, pos = mem.pos;
            if (typeof rp.x === "number" && typeof rp.y === "number") { pos[0] = rp.x; pos[1] = rp.y; }
            else if (typeof rp[0] === "number" && typeof rp[1] === "number") { pos[0] = rp[0]; pos[1] = rp[1]; }
            else { var pp = pt(rp); if (!pp) return; pos[0] = pp[0]; pos[1] = pp[1]; }
            var now = nowMs(), grid = st._c1012 || null;
            if (grid && mem.grid !== grid) { mem.grid = grid; mem.track = {}; mem.out = []; mem.tgt = null; mem.shot = null; mem.shotT = 0; }
            xrInit();
            var shot = learnShot(st, pos[0], pos[1], now);
            var col = E.collectShared(st, null, pos, 40, AIM_CFG);
            mem.col = col;
            // v38 : calcul dans un tampon reutilise (aucune allocation par image)
            var r = solveCore(st, col.enemies || [], pos, now, grid, shot, mem.hout);
            mem.last = r;
            if (r.ok) {
              var ix = Math.round(r.x), iy = Math.round(r.y);
              var packed = ptr(iy >>> 0).shl(32).or(ptr(ix >>> 0));
              retval.replace(packed);
              mem.applied++; mem.tgt = r.id; mem.tgtT = now;
            }
            xrUpdate(col.enemies || [], pos);
            if (__vbDebugWanted()) dbgWrite(st, false);
          } catch (e) { mem.err = String(e).substr(0, 120); }
        }
      });
      mem.hooked = true;
      mem.hookErr = "";
      return true;
    } catch (e) { mem.hookErr = String(e).substr(0, 120); return false; }
  }

  var api = { CFG: CFG, BRAWLERS: BRAWLERS, mem: mem, predict: predict, solveLead: solveLead, los: los, ownRange: ownRange, brawlerParams: brawlerParams,
    learnShot: learnShot, track: track, choose: choose, solve: solve, solveCore: solveCore, tileIsBush: tileIsBush, enemyInBush: enemyInBush,
    dbgText: dbgText, dbgWrite: dbgWrite, install: install,
    reset: function () { mem.grid = null; mem.track = {}; mem.out = []; mem.tgt = null; mem.tgtT = 0; mem.shot = null; mem.shotT = 0; mem.last = null; mem.col = null; mem.err = ""; mem.xrText = ""; mem.nowT = 0;
      mem.stats.wallAdj = 0; mem.stats.bushTargets = 0; mem.stats.switches = 0; mem.stats.jukes = 0; mem.stats.confLeads = 0; },
    DBG: function (st) { return dbgWrite(st, true); } };
  globalThis.__VB_AIM = api;
  // demarrage : tente le hook, journal initial
  try { install(); } catch (_) {}
  try { dbgWrite(null, false); } catch (_) {}
  return api;
})();

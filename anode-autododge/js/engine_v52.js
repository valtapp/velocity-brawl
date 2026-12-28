// ===== Velocity Brawl v52 : moteur de dodge (Anode + Velocity) + Auto Move + AIMBOT + X-RAY (moteur d'esquive work_autododge_v52 : base v51 + lanceurs Barley/Grom/Dynamike/Sprout/Tick et esquive ferme meme sans mouvement ; base v49/work_autododge_v36) =====
// ===== VB v34 : cadences (modifiables en jeu : globalThis.__VB_TUNE.moveMs = 50, etc.) =====
//   moveMs  : intervalle minimal entre deux plans Auto Move (ms)   - defaut 50 (20 Hz)
//   scanMs  : duree de validite d'un scan partage (ms)             - defaut 30 (30 Hz environ, 1 scan par tick d'esquive)
//   learnMs : intervalle minimal pour relire vitesse/portee du tir - defaut 400 (2,5 Hz)
//   xrayMs  : intervalle minimal entre deux mises a jour X-Ray     - defaut 250 (4 Hz)
//   light   : mode leger (moveMs 100, scanMs 50, xrayMs 500)
var __VB_TUNE = { moveMs: 50, scanMs: 30, learnMs: 400, xrayMs: 250, light: false };
var __VB_TUNE_NORMAL = { moveMs: 50, scanMs: 30, learnMs: 400, xrayMs: 250 };
globalThis.__VB_TUNE = __VB_TUNE;
globalThis.__VB_SET_LIGHT = function (on) {
  __VB_TUNE.light = !!on;
  if (on) { __VB_TUNE.moveMs = 100; __VB_TUNE.scanMs = 50; __VB_TUNE.xrayMs = 500; }
  else { __VB_TUNE.moveMs = __VB_TUNE_NORMAL.moveMs; __VB_TUNE.scanMs = __VB_TUNE_NORMAL.scanMs; __VB_TUNE.xrayMs = __VB_TUNE_NORMAL.xrayMs; }
  return __VB_TUNE.light;
};
// Base v27 inchangee (esquive, planificateur, aimbot, X-Ray, Auto Farm, menu, config, lecture des ennemis).
// Change en v28 : cerveau Auto Move (__VB_BRAIN, js/brain_v28.js) :
//  - cible verrouillee 700 ms (gardee tant qu'elle reste valide) ; portee de combat selon le brawler (80 % longue, 66 %
//    moyenne, corps a corps rayon+150, tank >= 85 %) ; bande +-140 px avec strafe a distance constante ;
//  - recul si vie basse / tres basse / contre tank ou corps a corps ; priorite au combat (tir si ligne de vue
//    et d <= portee) sinon objectif de mode (gemmes, ballon, zone, coffre, gaz) sinon patrouille ;
//  - direction lissee (rotation max 22 deg/image, 32 en combat/fuite), anti-blocage une fois par 0,9 s ;
//  - A* seulement pour les longs trajets, direction directe en combat.
//  - journal save/vb_automove_debug.txt : etat, raison, cible, d, portee, visee, bande, tir, direction, but, waypoint.
var __VB_ENG = (function () {
  var TICK = 1 / 30;
  var H = 40;
  var D2R = Math.PI / 180;
  var R2D = 180 / Math.PI;
  var MAXT = 64;
  var MAXZ = 32;
  var TILE = 300;
  var OWN_R = 40; // rayon du joueur par defaut pour les zones (si ownRad absent)
  var TURN_COS = 0.99452; // cos(6 deg) par tick : virage max d'une tete chercheuse
  // v36 : reglages de l'esquive (modifiables en jeu : globalThis.__VB_DODGE_TUNE)
  var DTUNE = {
    bufferPx: 30, bufferW: 0.25,        // marge douce autour des projectiles (penalite de frolement)
    urg: 1.5, urgK: 0.12,               // poids d'urgence : les impacts proches pesent plus
    enemyDps: 40, enemyDpsTank: 110, enemyDpsMelee: 70, // zone ennemie : penalite douce (avant : 1e6 par tick)
    switchGain: 0.15, switchMinDeg: 6, stickMs: 400, gapCands: 12, // hysteresis de direction + directions de couloir
    // v50 : sortie / disponibilite du terrain
    modelErrPx: 10, errClear: 900, marginBonus: 20, // marge > erreur du modele avant le cout
    deadEndPen: 120, wallHugPen: 35,   // cul-de-sac / bord de mur
    planChangePen: 45, planChangeMax: 90, // ne pas annuler le plan Auto Move sans raison
    // v50 : exposition a la sortie selon le type d'ennemi (poids x 900 x marge^2)
    enemyExpW: 0.08, tankExpW: 0.24, shortExpW: 0.14, assassinExpW: 0.16, sniperExpW: 0.05,
    tankSafe: 320, shortSafe: 240, assassinSafe: 260, enemySafe: 70,
    // v50 : rebonds, zones au sol, ping
    bounceMax: 2, groundMax: 12, pingComp: 0.6, pingMax: 200,
    // v51 : Nani fin de rafale, Pam eventail serre, ennemis en mouvement, non-rapprochement
    convergeMul: 0.45, convergeCloseMul: 0.3, fanW: 0.06, fanMarginDeg: 5, fanEscDeg: 22,
    approachW: 0.8, enemyVelTau: 0.6,
    // v52 : lanceurs (zones d'arrivee, duree, Grom en croix, Dynamike a retardement) + esquive ferme sans mouvement
    throwBlastMul: 0.04, throwPersistMul: 0.03, gromArmMul: 1.0, gromArmR: 0.9,
    stationarySpeed: 120, stillMs: 60,
    // v52b : Nani d'apres la video (volee groupee, zone des le tick 1, perpendiculaire, coup recu, latence crochet)
    convergeStart: 1, convergeRMin: 120, convergeRMax: 280, naniVolleyMs: 60,
    naniApproachW: 4.0, hitMinDmg: 100, hitReactMs: 1500, hookLatMs: 30, urgentTicks: 10, naniAsym: 1
  };
  try { if (!globalThis.__VB_DODGE_TUNE) globalThis.__VB_DODGE_TUNE = DTUNE; } catch (_) {}
  function dt(k, d) { try { var o = globalThis.__VB_DODGE_TUNE; if (o && typeof o[k] === "number" && isFinite(o[k])) return o[k]; } catch (_) {} return d; }
  // v22 : Tanks / shotguns a degats bruts de proximite (evites avec une marge de securite plus grande)
  var TANKS = { bull: 1, shelly: 1, primo: 1, elprimo: 1, jacky: 1, rosa: 1, darryl: 1, frank: 1, edgar: 1, mortis: 1,
    fang: 1, mico: 1, bibi: 1, kenji: 1, shade: 1, lily: 1, sam: 1, draco: 1, clancy: 1, hank: 1 };
  function normName(v) { return String(v == null ? "" : v).toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function isTankEnemy(e) {
    if (!e) return false;
    if (e.tank === true) return true;
    var n = normName(e.name || e.brawler || e.brawlerName || e.character || e.characterName || e.hero || e.brawlerId);
    return TANKS[n] === 1;
  }
  // v50 : assassins qui sautent / foncent et snipers (priorites par brawler)
  var ASSASSINS = { edgar: 1, mortis: 1, fang: 1, mico: 1, lily: 1, kenji: 1, shade: 1, buzz: 1, crow: 1, leon: 1, cordelius: 1, draco: 1, sam: 1 };
  var SNIPERS = { piper: 1, belle: 1, mandy: 1, angelo: 1, chuck: 1 };
  // v52 : lanceurs (tirs en cloche au-dessus des murs, zone dangereuse a l'arrivee).
  // r = rayon de zone par defaut (px), blast = duree de l'explosion (ticks), persist = duree au sol par defaut (ticks),
  // cross = explosion de Grom en croix (4 bras + centre).
  var THROWERS = {
    barley: { r: 150, blast: 6, persist: 60 },
    grom: { r: 150, blast: 6, cross: 1 },
    dynamike: { r: 140, blast: 10 },
    tick: { r: 140, blast: 16 },
    sprout: { r: 130, blast: 6 },
    willow: { r: 140, blast: 6, persist: 30 },
    larry: { r: 140, blast: 6, persist: 20 }, larrylawrie: { r: 140, blast: 6, persist: 20 },
    juju: { r: 140, blast: 6 }
  };
  function isThrowerName(n) { return !!THROWERS[normName(n)]; }
  // v52 : nom du lanceur d'un projectile (champ direct, pointeur owner, ou identifiant de joueur).
  // Sans allocation pour un projectile ordinaire : on teste les champs directs avant de construire une liste.
  function throwerHit(v) {
    if (typeof v !== "string" || !v) return null;
    var n = normName(v);
    return THROWERS[n] ? { key: n, def: THROWERS[n] } : null;
  }
  function throwerOf(p, state) {
    if (!p) return null;
    var hit = throwerHit(p.ownerName) || throwerHit(p.brawler) || throwerHit(p.brawlerName) || throwerHit(p.name) || throwerHit(p.kind);
    if (hit) return hit;
    var ow = p.owner;
    if (typeof ow === "string" && ow) {
      hit = throwerHit(ow);
      if (hit) return hit;
      // owner = identifiant de joueur : retrouver le nom du brawler dans les listes de l'etat
      try {
        if (state) {
          var olists = [state.Players, state.Enemies, state._c2915, state._c2990];
          for (var oli = 0; oli < olists.length; oli++) {
            var olst = olists[oli]; if (!olst || typeof olst !== "object") continue;
            var ocnt = 0;
            for (var ok2 in olst) {
              if (ocnt++ > 24) break;
              var oo = olst[ok2]; if (!oo || typeof oo !== "object") continue;
              if (oo.id != null && String(oo.id) === ow) {
                hit = throwerHit(oo.name) || throwerHit(oo.brawler) || throwerHit(oo.brawlerName);
                if (hit) return hit;
                break;
              }
            }
          }
        }
      } catch (_) {}
    } else if (ow && typeof ow === "object") {
      hit = throwerHit(ow.name) || throwerHit(ow.brawler) || throwerHit(ow.brawlerName);
      if (hit) return hit;
      try {
        if (state) {
          var lists = [state.Players, state.Enemies, state._c2915, state._c2990];
          for (var li = 0; li < lists.length; li++) {
            var lst = lists[li]; if (!lst || typeof lst !== "object") continue;
            var cnt = 0;
            for (var k in lst) {
              if (cnt++ > 24) break;
              var o = lst[k]; if (!o || typeof o !== "object") continue;
              var same = false;
              try { same = (o === ow || o.target === ow || o.player === ow || (o.target && typeof o.target.equals === "function" && typeof ow.equals === "function" && o.target.equals(ow))); } catch (_) { same = false; }
              if (same) {
                hit = throwerHit(o.name) || throwerHit(o.brawler) || throwerHit(o.brawlerName);
                if (hit) return hit;
                break;
              }
            }
          }
        }
      } catch (_) {}
    }
    if (p.lob === true || p.arc === true || p.thrower === true) return { key: "thrower", def: THROWERS.barley };
    return null;
  }
  // v52b : le proprietaire d'un projectile est Nani (texte, id de joueur ou ennemi pres du depart).
  function ownerIsNani(p, state) {
    if (!p) return false;
    var ow = p.owner;
    if (typeof ow === "string" && ow.toLowerCase().indexOf("nani") >= 0) return true;
    if (p.ownerName && String(p.ownerName).toLowerCase().indexOf("nani") >= 0) return true;
    if (p.name && String(p.name).toLowerCase().indexOf("nani") >= 0) return true;
    try {
      if (state) {
        var lists = [state.Players, state.Enemies, state._c2915, state._c2990];
        for (var li = 0; li < lists.length; li++) {
          var lst = lists[li]; if (!lst || typeof lst !== "object") continue;
          var cnt = 0;
          for (var k in lst) {
            if (cnt++ > 24) break;
            var o = lst[k]; if (!o || typeof o !== "object") continue;
            var same = false;
            if (typeof ow === "string") same = (o.id != null && String(o.id) === ow);
            else if (ow && typeof ow === "object") { try { same = (o === ow || o.target === ow || o.player === ow); } catch (_) { same = false; } }
            if (same) {
              var nm = String(o.name || o.brawler || o.brawlerName || "").toLowerCase();
              if (nm.indexOf("nani") >= 0) return true;
            }
          }
        }
        // ennemi Nani proche du point de depart du projectile
        if (p._c3011) {
          var ens = state.Enemies || state.Players || state._c2915 || null;
          if (ens) {
            var cn = 0;
            for (var k2 in ens) {
              if (cn++ > 24) break;
              var e2 = ens[k2]; if (!e2 || typeof e2 !== "object") continue;
              var nn = String(e2.name || e2.brawler || e2.brawlerName || "").toLowerCase();
              if (nn.indexOf("nani") < 0) continue;
              var ep = null;
              if (typeof e2.x === "number" && typeof e2.y === "number") ep = [e2.x, e2.y];
              else if (Array.isArray(e2.position)) ep = e2.position;
              if (ep && Math.hypot(ep[0] - p._c3011[0], ep[1] - p._c3011[1]) < 260) return true;
            }
          }
        }
      }
    } catch (_) {}
    return false;
  }
  // v52b : suivi de direction des orbes pour detecter une volee courbe (la direction change entre deux scans).
  function orbCurveMark(state, p, headingRad, now) {
    if (!state || !p) return false;
    try {
      var arr = state.__vbOrbHd || (state.__vbOrbHd = []);
      var i, rec = null;
      for (i = 0; i < arr.length; i++) { if (arr[i].p === p) { rec = arr[i]; break; } }
      if (!rec) {
        if (arr.length >= 64) {
          var old = 0; for (i = 1; i < arr.length; i++) if (arr[i].t < arr[old].t) old = i;
          rec = arr[old]; rec.p = p; rec.hd = headingRad; rec.t = now; rec.curved = false;
          return false;
        }
        rec = { p: p, hd: headingRad, t: now, curved: false }; arr.push(rec);
        return false;
      }
      if (now - rec.t >= 8) {
        var dh = Math.abs(Math.atan2(Math.sin(headingRad - rec.hd), Math.cos(headingRad - rec.hd))) * 180 / Math.PI;
        if (dh > 3) rec.curved = true;
        rec.hd = headingRad; rec.t = now;
      }
      return rec.curved;
    } catch (_) { return false; }
  }
  // v52b : le joueur vient de prendre un coup (baisse de vie entre deux scans) -> sortie laterale forcee.
  function hitReact(state, ownPos, now) {
    if (!state) return null;
    var tnow = now != null ? now : Date.now();
    var hp = numAny(state, ["ownHp", "ownHP", "ownHealth", "__vbOwnHp"]);
    var maxHp = numAny(state, ["ownMaxHp", "ownMaxHP", "ownMaxHealth"]);
    if (!(hp > 0)) hp = null;
    var tr = state.__vbHpTr;
    if (hp != null) {
      if (!tr) { tr = state.__vbHpTr = { hp: hp, max: maxHp > 0 ? maxHp : 0 }; }
      else {
        var thr = dt("hitMinDmg", 100);
        if (maxHp > 0 && maxHp * 0.03 > thr) thr = maxHp * 0.03;
        if (hp < tr.hp - thr) {
          var prevAng = (state.__vbPick && tnow - state.__vbPick.t <= 1000) ? state.__vbPick.ang : null;
          state.__vbHit = { t: tnow, dmg: tr.hp - hp, until: tnow + dt("hitReactMs", 1500), prevAng: prevAng };
          if (state.__vbPick) state.__vbPick.t = 0; // pas d'hysteresis : changer de direction tout de suite
        }
        if (hp !== tr.hp) { tr.hp = hp; if (maxHp > 0) tr.max = maxHp; }
      }
    }
    var h = state.__vbHit;
    if (h && tnow >= h.t && tnow <= h.until) return h;
    return null;
  }
  // v52b : vraie volee convergente Nani en cours (zone kind converge avec origine sx/sy).
  function hasVolley(col) {
    if (!col || !col.zones) return false;
    var zs = col.zones;
    for (var i = 0; i < zs.length; i++) if (zs[i] && zs[i].kind === "converge") return true;
    return false;
  }
  // v52 : le joueur est immobile (aucune entree de mouvement) : vitesse nulle ou position figee entre deux appels.
  function ownStill(state, ownPos, now) {
    if (!ownPos) return false;
    if (state) {
      var vx = num(state.ownVx, num(state.velX, num(state.vx, NaN)));
      var vy = num(state.ownVy, num(state.velY, num(state.vy, NaN)));
      if (isFinite(vx) && isFinite(vy)) return Math.hypot(vx, vy) < dt("stationarySpeed", 120);
    }
    var tnow = now != null ? now : Date.now();
    var tr = null;
    try { if (state) tr = state.__vbStill || (state.__vbStill = { x: ownPos[0], y: ownPos[1], t: tnow, still: true }); } catch (_) { tr = null; }
    if (!tr) return true;
    var dtm = tnow - tr.t;
    if (dtm <= 0) return tr.still;
    var dist = Math.hypot(ownPos[0] - tr.x, ownPos[1] - tr.y);
    var spd = dist / (dtm * 0.001);
    if (dtm > 250) { tr.still = spd < dt("stationarySpeed", 120); tr.x = ownPos[0]; tr.y = ownPos[1]; tr.t = tnow; return tr.still; }
    if (dist >= 0.5) { tr.x = ownPos[0]; tr.y = ownPos[1]; tr.t = tnow; }
    tr.still = spd < dt("stationarySpeed", 120);
    return tr.still;
  }
  function enemyClassOf(e) {
    if (!e) return "normal";
    var n = normName(e.name || e.brawler || e.brawlerName || e.character || e.characterName || e.hero || e.brawlerId || "");
    if (isTankEnemy(e)) return "tank";
    if (SNIPERS[n] === 1 || (e.range > 0 && e.range >= 2700)) return "sniper";
    if (ASSASSINS[n] === 1) return "assassin";
    if (e.melee === true || e.ranged === false) return "melee";
    return "normal";
  }

  function num(v, d) { return (typeof v === "number" && isFinite(v)) ? v : d; }
  function r2(x) { return Math.round(x * 100) / 100; }

  // ---------- carte ----------
  function gridOf(state) { try { return (state && state._c1012) || null; } catch (_) { return null; } }
  // v34 : empreinte en cache par objet grille (revalidee une fois par seconde).
  var tfGrid = null, tfSig = "", tfT = 0;
  function tileFlags(grid) {
    var now = Date.now();
    if (grid === tfGrid && now - tfT < 1000) return tfSig;
    var b = (grid && grid.__bounds) || {};
    var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
    if (tx > 80) tx = 80; if (ty > 80) ty = 80;
    var s = tx + "x" + ty + ":";
    try {
      for (var x = 0; x < tx; x++) {
        var col = grid[x];
        for (var y = 0; y < ty; y++) {
          var t = col ? col[y] : null;
          s += (t && t._c3033) ? "1" : "0";
        }
      }
    } catch (_) { return "err"; }
    tfGrid = grid; tfSig = s; tfT = now;
    return s;
  }
  function isBlocked(grid, tx, ty) {
    try { var c = grid[tx]; var t = c && c[ty]; return !!(t && t._c3033); } catch (_) { return false; }
  }
  // Vrai si le point (x,y) avec rayon rad touche une tuile bloquee.
  function blockedAt(grid, x, y, rad) {
    if (!grid) return false;
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    for (var ix = tx - 1; ix <= tx + 1; ix++) {
      for (var iy = ty - 1; iy <= ty + 1; iy++) {
        if (!isBlocked(grid, ix, iy)) continue;
        var cx = Math.max(ix * TILE, Math.min(x, (ix + 1) * TILE));
        var cy = Math.max(iy * TILE, Math.min(y, (iy + 1) * TILE));
        var dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy < rad * rad) return true;
      }
    }
    return false;
  }
  // v36 : distance (px) au premier mur le long d'un rayon, -1 si aucun avant maxDist.
  function wallDist(grid, x, y, cx, sy, maxDist) {
    if (!grid || !isFinite(x) || !isFinite(y) || !isFinite(cx) || !isFinite(sy) || !(maxDist > 0)) return -1;
    // v50 audit : borne la distance et le nombre d'iterations (max 256 pas de 60 px) contre un maxRange aberrant
    if (!isFinite(maxDist) || maxDist > 15360) maxDist = 15360;
    var step = 60, d = step, it = 0;
    while (d < maxDist && it++ < 256) {
      var px = x + cx * d, py = y + sy * d;
      var col = grid[Math.floor(px / TILE)];
      var tl = col && col[Math.floor(py / TILE)];
      if (tl && tl._c3033) return d;
      d += step;
    }
    var qx = x + cx * maxDist, qy = y + sy * maxDist;
    var qc = grid[Math.floor(qx / TILE)];
    var qt = qc && qc[Math.floor(qy / TILE)];
    if (qt && qt._c3033) return maxDist;
    return -1;
  }

  // ---------- v50 : rayon mural avec normale (rebonds), zones au sol, prediction du joueur (ping) ----------
  var _rayNx = 0, _rayNy = 0;
  function rayWallHit(grid, x, y, cx, sy, maxDist) {
    if (!grid || !isFinite(x) || !isFinite(y) || !isFinite(cx) || !isFinite(sy) || !(maxDist > 0)) return -1;
    if (!isFinite(maxDist) || maxDist > 20000) maxDist = 20000; // v50 audit : borne les iterations
    var step = 14, d = step, it = 0;
    var ptx = Math.floor(x / TILE), pty = Math.floor(y / TILE);
    while (d < maxDist && it++ < 1500) {
      var qx = x + cx * d, qy = y + sy * d;
      var tx = Math.floor(qx / TILE), ty = Math.floor(qy / TILE);
      if (tx !== ptx || ty !== pty) {
        var col = grid[tx], tl = col && col[ty];
        if (tl && tl._c3033) {
          if (tx !== ptx && ty !== pty) { _rayNx = cx > 0 ? -1 : 1; _rayNy = sy > 0 ? -1 : 1; }
          else if (tx !== ptx) { _rayNx = cx > 0 ? -1 : 1; _rayNy = 0; }
          else { _rayNx = 0; _rayNy = sy > 0 ? -1 : 1; }
          return d;
        }
        ptx = tx; pty = ty;
      }
      d += step;
    }
    return -1;
  }
  var GZ_KEYS = ["GroundZones", "ControlZones", "MapZones", "Zones", "AreaEffects", "GasClouds", "PoisonZones", "DangerAreas"];
  // Zones au sol posees par les lanceurs (Dynamike, Barley, Tick) ou de controle : {x,y,r,dps,ttl,vx,vy}.
  function collectGroundZones(state, ox, oy, orad, look) {
    var out = [];
    if (!state) return out;
    for (var ki = 0; ki < GZ_KEYS.length; ki++) {
      var list = state[GZ_KEYS[ki]];
      if (!list || typeof list !== "object") continue;
      var n = 0;
      for (var k in list) {
        if (n++ > 32) break;
        var o = list[k];
        if (!o || typeof o !== "object") continue;
        var px = o.x, py = o.y;
        if (typeof px !== "number" || typeof py !== "number") { var pp = ptOf(o); if (!pp) continue; px = pp[0]; py = pp[1]; }
        var r = hazRadius(o);
        if (!(r > 0)) continue;
        var dps = numAny(o, ["dps", "damage", "damagePerSec", "dmg"]);
        if (!(dps > 0)) dps = 80;
        var ttl = numAny(o, ["ttl", "duration", "life", "remain"]);
        var vx = numAny(o, ["vx", "velX", "speedX"]), vy = numAny(o, ["vy", "velY", "speedY"]);
        if (!vx && !vy) {
          var sp = numAny(o, ["speed", "moveSpeed"]), an = numAny(o, ["dir", "heading", "angle"]);
          if (sp > 0) { vx = Math.cos(an * D2R) * sp; vy = Math.sin(an * D2R) * sp; }
        }
        var t1 = ttl > 0 ? Math.ceil(ttl / TICK) : H;
        if (t1 > H) t1 = H;
        if (t1 < 1) t1 = 1;
        var kind = String(o.kind || o.type || "ground").toLowerCase();
        if (/gas|poison|toxic|smoke/.test(kind + " " + GZ_KEYS[ki].toLowerCase())) kind = "gas";
        else kind = "ground";
        if ((vx || vy) && t1 > 2) {
          var last = -99;
          for (var tk = 1; tk <= t1; tk++) {
            if (tk - last < 4 && tk !== t1) continue;
            last = tk;
            var zx = px + vx * TICK * tk, zy = py + vy * TICK * tk;
            if (Math.hypot(zx - ox, zy - oy) > look + r + orad + 200) continue;
            out.push({ x: zx, y: zy, r: r, t0: Math.max(1, tk - 2), t1: Math.min(H, tk + 2), dps: dps, kind: kind });
          }
        } else {
          if (Math.hypot(px - ox, py - oy) <= look + r + orad + 200) out.push({ x: px, y: py, r: r, t0: 1, t1: t1, dps: dps, kind: kind });
        }
      }
    }
    return out;
  }
  var _predOut = [0, 0];
  // v50 : position du joueur predite au moment ou l'action arrive (ping inclus, plafonne).
  // Sans ping, retourne ownPos (aucun changement de comportement).
  function predictOwn(state, ownPos, now) {
    if (!state || !ownPos) return ownPos;
    var ping = 0;
    try {
      var pv = state.ping != null ? state.ping : (state.pingMs != null ? state.pingMs : (state.__vbPing != null ? state.__vbPing : globalThis.__VB_PING));
      if (typeof pv === "number" && isFinite(pv) && pv > 0) ping = pv;
    } catch (_) { ping = 0; }
    if (!(ping > 0)) return ownPos;
    ping *= dt("pingComp", 0.6);
    var pm = dt("pingMax", 200);
    if (ping > pm) ping = pm;
    var vx = num(state.ownVx, num(state.velX, num(state.vx, NaN)));
    var vy = num(state.ownVy, num(state.velY, num(state.vy, NaN)));
    if (!(isFinite(vx) && isFinite(vy))) {
      var tr = state.__vbTrack;
      if (!tr) tr = state.__vbTrack = { x: 0, y: 0, t: 0, vx: 0, vy: 0 };
      if (tr.t > 0 && now > tr.t && now - tr.t <= 120 && now - tr.t >= 2) {
        var dts = (now - tr.t) * 0.001;
        var nvx = (ownPos[0] - tr.x) / dts, nvy = (ownPos[1] - tr.y) / dts;
        if (isFinite(nvx) && isFinite(nvy) && Math.hypot(nvx, nvy) < 2000) { tr.vx = nvx; tr.vy = nvy; }
      }
      tr.x = ownPos[0]; tr.y = ownPos[1]; tr.t = now;
      vx = tr.vx; vy = tr.vy;
    }
    var dx = vx * ping * 0.001, dy = vy * ping * 0.001;
    var dl = Math.hypot(dx, dy);
    if (dl > 90) { dx = dx / dl * 90; dy = dy / dl * 90; }
    _predOut[0] = ownPos[0] + dx; _predOut[1] = ownPos[1] + dy;
    return _predOut;
  }
  // ---------- v23 : dangers du decor (trains, objets a collision qui font des degats) ----------
  function ptOf(v) {
    if (!v) return null;
    if (typeof v.x === "number" && typeof v.y === "number") return [v.x, v.y];
    if (typeof v[0] === "number" && typeof v[1] === "number") return [v[0], v[1]];
    if (v.pos) return ptOf(v.pos);
    if (v.position) return ptOf(v.position);
    return null;
  }
  function numAny(o, names) {
    for (var i = 0; i < names.length; i++) { var v = o ? o[names[i]] : undefined; if (typeof v === "number" && isFinite(v)) return v; }
    return 0;
  }
  var HAZ_WORDS = /train|minecart|trolley|cart|laser|saw|spike|fire|flame|poison|toxic|gas|acid|fuse|barrel|bomb|danger|hazard|hurt|kill|damage/i;
  function hazRadius(o) { var r = numAny(o, ["r", "radius", "rad", "size", "zoneR"]); return r > 0 ? r : 150; }
  var hzTileGrid = null, hzTileVal = null; // cache : tuiles dangereuses d'une carte (scan 80x80 fait une fois)
  // Retourne [{x, y, r, vx, vy, moving, ttl}] : objets / tuiles / dangers de la carte qui font des degats.
  function collectHazards(state) {
    var out = [];
    if (!state) return out;
    function addHaz(x, y, r, o) {
      if (typeof x !== "number" || typeof y !== "number" || !isFinite(x) || !isFinite(y)) return;
      if (!(r > 0)) r = 150;
      var h = { x: x, y: y, r: r, vx: 0, vy: 0, moving: false, ttl: 0 };
      var ttl = numAny(o, ["ttl", "life", "remain", "duration"]);
      if (ttl > 0) h.ttl = ttl;
      var sp = numAny(o, ["speed", "vel", "moveSpeed"]);
      var ang = numAny(o, ["dir", "direction", "heading", "angle"]);
      var vx = numAny(o, ["vx", "velX", "speedX"]), vy = numAny(o, ["vy", "velY", "speedY"]);
      var p0 = ptOf(o && (o.from || o.start || o.p0 || o.src));
      var p1 = ptOf(o && (o.to || o.end || o.p1 || o.dst || o.target));
      var path = o && (o.path || o.route || o.points || o.waypoints);
      if (!vx && !vy && sp > 0) {
        if (p0 && p1) { var dx = p1[0] - p0[0], dy = p1[1] - p0[1], dl = Math.hypot(dx, dy) || 1; vx = dx / dl * sp; vy = dy / dl * sp; }
        else if (path && path.length >= 2) {
          var best = 0, bd = 1e18;
          for (var pi = 0; pi < path.length - 1; pi++) { var q = ptOf(path[pi]); if (!q) continue; var dq = Math.hypot(q[0] - x, q[1] - y); if (dq < bd) { bd = dq; best = pi; } }
          var q0 = ptOf(path[best]), q1 = ptOf(path[best + 1] || path[0]);
          if (q0 && q1) { var ex2 = q1[0] - q0[0], ey2 = q1[1] - q0[1], el = Math.hypot(ex2, ey2) || 1; vx = ex2 / el * sp; vy = ey2 / el * sp; }
        } else { var ar = ang * D2R; vx = Math.cos(ar) * sp; vy = Math.sin(ar) * sp; }
      } else if (!vx && !vy && p0 && p1) {
        // deplacement expose seulement par from / to : vitesse par defaut 600 px/s
        var dx2 = p1[0] - p0[0], dy2 = p1[1] - p0[1], dl2 = Math.hypot(dx2, dy2) || 1;
        vx = dx2 / dl2 * 600; vy = dy2 / dl2 * 600;
      }
      if (vx || vy) {
        h.vx = vx; h.vy = vy; h.moving = true;
        if (!h.ttl && p1) { var L = Math.hypot(p1[0] - x, p1[1] - y); if (L > 0) h.ttl = L / (Math.hypot(vx, vy) || 1); }
      }
      out.push(h);
    }
    function scanList(list, trusted) {
      if (!list || typeof list !== "object") return;
      var n = 0;
      for (var k in list) {
        if (n++ > 64) break;
        var o = list[k];
        if (!o || typeof o !== "object") continue;
        var p = ptOf(o);
        if (!p) continue;
        var nm = String(o.name || o.type || o.kind || o.kindName || "");
        var explicit = trusted || o.danger === true || o.hazard === true || o.hurt === true || o.damage > 0 || o.dps > 0 || HAZ_WORDS.test(nm);
        if (!explicit) continue;
        addHaz(p[0], p[1], hazRadius(o), o);
      }
    }
    // listes de dangers / trains : entrees acceptees directement ; objets generiques : marqueur requis
    var trustedKeys = ["Dangers", "Hazards", "MapDangers", "DecorDangers", "WorldDangers", "DangerZones", "Trains", "hazards", "dangers"];
    for (var ki = 0; ki < trustedKeys.length; ki++) { try { scanList(state[trustedKeys[ki]], true); } catch (_) {} }
    var keys = ["Movables", "MovingObjects", "MapObjects", "Decor", "mapObjects", "decor"];
    for (var kj = 0; kj < keys.length; kj++) { try { scanList(state[keys[kj]], false); } catch (_) {} }
    // tuiles de la carte marquees dangereuses (resultat mis en cache par objet grille)
    try {
      var grid = state._c1012;
      if (grid) {
        var tiles = null;
        if (hzTileGrid === grid && hzTileVal) tiles = hzTileVal;
        else {
          tiles = [];
          var b = grid.__bounds || {};
          var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
          if (tx > 80) tx = 80; if (ty > 80) ty = 80;
          for (var x = 0; x < tx; x++) {
            var col = grid[x]; if (!col) continue;
            for (var y = 0; y < ty; y++) {
              var t = col[y]; if (!t || typeof t !== "object") continue;
              var dg = t.hazard === true || t.danger === true || t.hurt === true || t.isDanger === true || t.deadly === true ||
                (typeof t.damage === "number" && t.damage > 0) || (typeof t.dps === "number" && t.dps > 0);
              if (!dg) continue;
              var tp = ptOf(t) || [x * TILE + 150, y * TILE + 150];
              tiles.push({ x: tp[0], y: tp[1], r: hazRadius(t), vx: 0, vy: 0, moving: false, ttl: 0 });
            }
          }
          hzTileGrid = grid; hzTileVal = tiles;
        }
        for (var ti = 0; ti < tiles.length; ti++) out.push(tiles[ti]);
      }
    } catch (_) {}
    return out;
  }

  // ---------- collecte des menaces, zones, ennemis ----------
  // Retourne { items, zones, enemies } ; items tries par temps d'impact, max 64.
  // ---------- v24 : decouverte des ennemis + journal de debug ----------
  function entityPt(o) {
    if (!o || typeof o !== "object") return null;
    try {
      if (typeof o.x === "number" && typeof o.y === "number" && isFinite(o.x) && isFinite(o.y)) return [o.x, o.y];
      if (typeof o[0] === "number" && typeof o[1] === "number" && isFinite(o[0]) && isFinite(o[1])) return [o[0], o[1]];
      var p = o.position || o.pos || o._c2947 || o.Position || null;
      if (p && p !== o) {
        // v50 audit : la branche imbriquee verifie aussi la finitude (position NaN refusee)
        if (typeof p.x === "number" && typeof p.y === "number" && isFinite(p.x) && isFinite(p.y)) return [p.x, p.y];
        if (typeof p[0] === "number" && typeof p[1] === "number" && isFinite(p[0]) && isFinite(p[1])) return [p[0], p[1]];
      }
    } catch (_) {}
    return null;
  }
  function entityKeys(o, max) {
    var out = [];
    try { var n = 0; for (var k in o) { if (typeof o[k] === "function") continue; out.push(k); if (++n >= (max || 10)) break; } } catch (_) {}
    return out.join(",");
  }
  function stateKeyNames(state, max) {
    var out = [];
    try { var n = 0; for (var k in state) { out.push(k); if (++n >= (max || 60)) break; } } catch (_) {}
    return out.join(",");
  }
  // Retourne { list: [ennemis], info: "Enemies:2 Players:0 ...", keys: "noms des champs de state" }.
  function collectEnemies(state, ox, oy, orad, look) {
    var out = [], info = {}, seen = [];
    var ownPtr = null, ownTeam = null;
    try { ownPtr = state._c2892 || null; } catch (_) {}
    try { ownTeam = state.ownTeam != null ? state.ownTeam : (state.team != null ? state.team : null); } catch (_) {}
    function addFrom(list, srcName, force) {
      if (!list || typeof list !== "object") { info[srcName] = 0; return; }
      var keys = [], n = 0;
      if (Array.isArray(list)) { for (var i = 0; i < list.length && i < 64; i++) keys.push(i); }
      else { for (var k in list) { if (n++ >= 64) break; keys.push(k); } }
      var valid = 0;
      for (var ki = 0; ki < keys.length; ki++) {
        var kk = keys[ki], o = list[kk];
        if (!o || typeof o !== "object") continue;
        var dup = false;
        for (var si = 0; si < seen.length; si++) if (seen[si] === o) { dup = true; break; }
        if (dup) continue;
        seen.push(o);
        if (ownPtr != null && o === ownPtr) continue;
        // v27 : entree du mod {target: pointeur, position: [x,y], _c2916} : sauter le joueur lui-meme
        try {
          if (ownPtr != null && o.target != null && typeof o.target.equals === "function" && typeof ownPtr.equals === "function" && o.target.equals(ownPtr)) continue;
          if (ownPtr != null && o.player === ownPtr) continue;
        } catch (_) {}
        if (o.isOwn === true || o.enemy === false || o.own === true) continue;
        var p = entityPt(o);
        if (!p || !isFinite(p[0]) || !isFinite(p[1])) continue;
        // marqueur d'entite : vie / equipe / pointeur de joueur
        var hasHp = typeof o.hp === "number" || typeof o.health === "number" || typeof o.maxHp === "number" || typeof o.maxHealth === "number";
        var hasTeam = typeof o.team === "number" || typeof o.teamId === "number";
        var hasPlayer = typeof o._c2851 === "function" || typeof o._c2977 === "function" || typeof o._c1147 === "function" || o.isPlayer === true;
        // v27 : entree joueur du mod (position + pointeur cible) acceptee meme sans champ hp/team nomme
        var hasModRef = !!(o.position && (o.target != null || o._c2916 != null));
        if (!force && !hasHp && !hasTeam && !hasPlayer && !hasModRef) continue;
        if (ownTeam != null && o.team != null && o.team === ownTeam && !force) continue;
        var d = Math.hypot(p[0] - ox, p[1] - oy);
        if (!isFinite(d) || !(d <= look + 150)) continue; // v50 audit : rejette aussi NaN
        valid++;
        var eid = o.id != null ? String(o.id) : (o.uid != null ? String(o.uid) : srcName + "." + kk);
        var er = num(o.radius, num(o.rad, 40));
        var melee = o.melee === true || o.ranged === false;
        var tank = isTankEnemy(o);
        var erng = 0, rngSrc = "aucune";
        var rnames = ["range", "maxRange", "attackRange", "rangeMax", "attackDistance"];
        for (var ri = 0; ri < rnames.length; ri++) { var rv = o[rnames[ri]]; if (typeof rv === "number" && rv > 0 && isFinite(rv)) { erng = rv; rngSrc = rnames[ri]; break; } }
        var ehp = num(o.hp, num(o.health, num(o.hpFrac, -1)));
        var emax = num(o.maxHp, num(o.maxHealth, -1));
        // v51 : vitesse de l'ennemi (champ explicite sinon suivi entre deux scans) pour Pam / rafales
        var evx = numAny(o, ["vx", "velX", "speedX"]), evy = numAny(o, ["vy", "velY", "speedY"]);
        if (!evx && !evy) {
          try {
            var etk = state.__vbETrack || (state.__vbETrack = {});
            var recE = etk[eid];
            var nowE = Date.now();
            if (!recE) recE = etk[eid] = { x: p[0], y: p[1], t: nowE, vx: 0, vy: 0 };
            else {
              var dtE = nowE - recE.t;
              if (dtE >= 8 && dtE <= 250) {
                var nvxE = (p[0] - recE.x) / (dtE * 0.001), nvyE = (p[1] - recE.y) / (dtE * 0.001);
                if (isFinite(nvxE) && isFinite(nvyE) && Math.hypot(nvxE, nvyE) < 2000) {
                  recE.vx = recE.vx * 0.4 + nvxE * 0.6; recE.vy = recE.vy * 0.4 + nvyE * 0.6;
                }
              } else if (dtE > 250) { recE.vx = 0; recE.vy = 0; }
              if (dtE >= 8) { recE.x = p[0]; recE.y = p[1]; recE.t = nowE; }
            }
            evx = recE.vx; evy = recE.vy;
          } catch (_) { evx = 0; evy = 0; }
        }
        out.push({ x: p[0], y: p[1], dist: d, melee: melee, tank: tank, br: er, range: erng, rngSrc: rngSrc,
          hpFrac: (ehp >= 0 && emax > 0) ? ehp / emax : -1, id: eid, name: o.name || o.brawler || "",
          evx: evx, evy: evy,
          src: srcName + "." + kk, fields: entityKeys(o, 10), zone: null });
      }
      info[srcName] = valid;
    }
    var used = { Projectiles: 1, _c1012: 1, _c2989: 1, Enemies: 1, _c2990: 1, Players: 1, _c2915: 1,
      Dangers: 1, Hazards: 1, Trains: 1, MapObjects: 1, Decor: 1, Movables: 1, MovingObjects: 1, MapDangers: 1, DecorDangers: 1, WorldDangers: 1, DangerZones: 1, hazards: 1, dangers: 1, mapObjects: 1, decor: 1 };
    addFrom(state.Enemies, "Enemies", true);
    addFrom(state._c2990, "_c2990", true);
    addFrom(state.Players, "Players", false);
    addFrom(state._c2915, "_c2915", false);
    // v27 : en jeu, le state de l'Auto Move (vr_430._c2983) garde Players/_c2915 vides : la liste des joueurs
    // est sur l'etat global du mod (vr_405._c2915, vr_405.Players). Memes filtres (ni soi, ni decor).
    try {
      var alts = [];
      if (typeof vr_405 !== "undefined" && vr_405 && vr_405 !== state) alts.push(["vr405", vr_405]);
      if (typeof vr_430 !== "undefined" && vr_430 && vr_430 !== state && (!vr_430._c2983 || vr_430._c2983 !== state)) alts.push(["vr430", vr_430]);
      for (var ai = 0; ai < alts.length; ai++) {
        var AST = alts[ai][1], APFX = alts[ai][0];
        addFrom(AST._c2915, APFX + "._c2915", false);
        addFrom(AST.Players, APFX + ".Players", false);
        addFrom(AST.Enemies, APFX + ".Enemies", false);
        addFrom(AST._c2990, APFX + "._c2990", false);
      }
    } catch (_) {}
    var scanned = 0;
    try {
      for (var sk in state) {
        if (used[sk] || scanned >= 28) continue;
        if (sk.indexOf("__") === 0) continue;
        var v = state[sk];
        if (!v || typeof v !== "object" || v === state) continue;
        if (Array.isArray(v) || Object.prototype.toString.call(v) === "[object Object]") { scanned++; addFrom(v, "state." + sk, false); }
      }
    } catch (_) {}
    var parts = [];
    for (var ik in info) if (info[ik] > 0) parts.push(ik + ":" + info[ik]);
    return { list: out, info: parts.join(" ") || "aucun", keys: stateKeyNames(state, 60) };
  }

  // v33 : scan partage par image entre aimbot, X-Ray et Auto Move (meme state, meme position, < 25 ms).
  var scanCache = { state: null, ox: 0, oy: 0, rad: 0, look: 0, t: 0, res: null, scans: 0, reuse: 0 };
  function collectShared(state, scanMod, ownPos, ownRad, cfg) {
    if (!state || !ownPos) return collectAll(state, scanMod, ownPos, ownRad, cfg);
    var now = Date.now();
    var ox = ownPos[0], oy = ownPos[1], orad = ownRad > 0 ? ownRad : OWN_R;
    var look = 300 * (cfg && cfg.vision > 0 ? cfg.vision : 10);
    var c = scanCache;
    // v34 : le scan est valable scanMs (30 ms ~ 30 Hz) meme si le joueur a avance (les trajectoires des tirs
    // sont en coordonnees monde) : un seul scan par tick d'esquive au lieu d'un par image.
    if (c.res && c.state === state && c.look === look && Math.abs(c.ox - ox) <= 60 && Math.abs(c.oy - oy) <= 60 && Math.abs(c.rad - orad) <= 2 && now - c.t <= __VB_TUNE.scanMs) {
      c.reuse++;
      return c.res;
    }
    var res = collectAll(state, scanMod, ownPos, ownRad, cfg);
    c.state = state; c.ox = ox; c.oy = oy; c.rad = orad; c.look = look; c.t = now; c.res = res; c.scans++;
    return res;
  }
  function scanStats() { return { scans: scanCache.scans, reuse: scanCache.reuse }; }
  function scanReset() { scanCache.res = null; scanCache.state = null; scanCache.scans = 0; scanCache.reuse = 0; }

  var _volSeenE = new Int32Array(MAXT), _volEpoch = 1, _volGrp = new Int32Array(MAXT);
  function collectAll(state, scanMod, ownPos, ownRad, cfg) {
    var now = Date.now();
    var out = { items: [], zones: [], enemies: [] };
    if (!ownPos) return out;
    var ox = ownPos[0], oy = ownPos[1], orad = ownRad > 0 ? ownRad : OWN_R;
    var vision = cfg && cfg.vision > 0 ? cfg.vision : 10;
    var look = 300 * vision;
    if (!isFinite(look) || look > 12000) look = 12000; // v50 audit : vision aberrante bornee
    var src = [];
    var gridW = null;
    try { gridW = state && state._c1012; } catch (_) {}
    var projs = null;
    try { projs = state && state.Projectiles; } catch (_) {}
    if (projs && typeof projs === "object") {
      for (var k in projs) { var pr = projs[k]; if (pr && pr._c3011) src.push(pr); }
    }
    if (!src.length && scanMod && typeof scanMod._c3021 === "function") {
      try {
        var sc = scanMod._c3021({ _c3022: ownPos, _c3023: orad, _c3024: look });
        var th = sc && sc._c3030;
        if (th && th.length) {
          // copie (le scan renvoie les objets du mod, on ne les modifie pas)
          for (var i = 0; i < th.length; i++) src.push(th[i]);
        }
      } catch (_) {}
    }
    var raw = [];
    for (var i2 = 0; i2 < src.length; i2++) {
      var p = src[i2];
      if (!p || !(p.speed > 0) || !p._c3011) continue;
      if (p._c3006) continue;
      if (p._c3025) continue;
      if (p._c3014 === false) continue;
      var mr = p.maxRange;
      if (!(mr > 0) || !isFinite(mr)) continue;
      if (p._c3026 != null && p._c3027 != null && now - p._c3026 < p._c3027) continue;
      var elapsedMs = now - num(p._c2932, now) - num(p._c3007, 0);
      if (elapsedMs < 0) elapsedMs = 0;
      var elS = elapsedMs * 0.001;
      var traveled = p.speed * elS;
      var rem = mr - traveled;
      var heading = num(p._c2353, 0) * D2R;
      var cx = Math.cos(heading), sy = Math.sin(heading);
      var x = p._c3011[0] + cx * traveled, y = p._c3011[1] + sy * traveled;
      var homing = !!p._c3028;
      var zoneR = p._c3029 > 0 ? p._c3029 : 0;
      var baseRad = p._c2047 > 0 ? p._c2047 : 30;
      // v52 : lanceur (Barley, Grom, Dynamike, Sprout, Tick...) : tir en cloche qui passe au-dessus des murs
      // et pose une zone dangereuse a son point d'arrivee.
      var thr = throwerOf(p, state);
      var lob = !!thr || p.lob === true || p.arc === true || p.thrower === true;
      if (lob && zoneR <= 0) zoneR = Math.max(baseRad * 1.5, (thr && thr.def ? thr.def.r : 140));
      // v50 : tir rebondissant (Rico et equivalents) : le mur ne consomme que le segment, le reste
      // de la portee continue apres reflexion (voir plus bas).
      var canBounce = !homing && !lob && gridW && (p.bounce === true || (p.bounces | 0) > 0 || (p.bounceCount | 0) > 0 || p._c3015 === true || /bounce|rebond|rico/i.test(String(p.name || p.kind || "")));
      var bounceRem = 0;
      // v36 : un tir est arrete par un mur (DDA grossier, pas de tir a travers un decor) ;
      // une roquette explose dessus (la zone d'impact est creee au point du mur).
      if (!isFinite(rem)) rem = 0;
      var maxUseful = Math.max(look + orad + 2400, 6000);
      if (maxUseful > 20000) maxUseful = 20000;
      if (rem > maxUseful) rem = maxUseful; // v50 audit : maxRange aberrant (1e12) plafonne
      if (!homing && !lob && rem > 0) {
        var wd = wallDist(gridW, x, y, cx, sy, rem);
        if (wd >= 0) { if (canBounce) bounceRem = rem - wd; rem = wd; }
      }
      var lifeS = rem / p.speed;
      var persistS = 0;
      if (p._c3016 != null && isFinite(p._c3016)) {
        var restS = p._c3016 - elS;
        if (restS < lifeS) lifeS = restS;
        else if (zoneR > 0) persistS = restS - rem / p.speed; // zone qui reste apres l'arrivee
      }
      if (!(lifeS > 0) && !(persistS > 0)) continue;
      // point d'impact reel : fin de trajectoire (pas au-dela de la portee)
      if (!homing && zoneR === 0 && rem <= 0) continue;
      var ix = x + cx * Math.max(0, rem), iy = y + sy * Math.max(0, rem);
      // passe-t-elle pres du joueur ? (ou sa zone d'impact ?)
      var relx = ox - x, rely = oy - y;
      var along = relx * cx + rely * sy;
      var tc = Math.max(0, Math.min(Math.max(0, rem), along));
      var dmin = Math.hypot(x + cx * tc - ox, y + sy * tc - oy);
      var reach = orad + look;
      var impactD = Math.hypot(ix - ox, iy - oy);
      if (dmin > reach + baseRad + zoneR && impactD > reach + zoneR + 200) continue;
      var preMs = num(p._c3007, 0) - (now - num(p._c2932, now));
      if (!(preMs > 0)) preMs = 0;
      var pre = Math.ceil(preMs * 0.001 / TICK);
      var speedTick = p.speed * TICK;
      var ttl = Math.ceil(Math.max(0, rem) / speedTick);
      if (ttl < 1) ttl = 1;
      if (ttl > H) ttl = H;
      // temps d'impact estime sur la trajectoire du joueur (tick)
      var tau = along > 0 ? along / speedTick : 0;
      var tImpact = pre + tau;
      // marge de securite proportionnelle a la vitesse du tir et au pas
      var margin = Math.max(8, Math.min(70, 0.03 * p.speed + 0.6 * speedTick));
      var dd = (p.damage > 0 && isFinite(p.damage)) ? p.damage : 1000; // degats d'un impact direct
      // v52b : orbe de type Nani (ni zone, ni cloche) : detecter un changement de direction (orbe courbe)
      var isNaniP = (!homing && !lob && zoneR === 0) ? ownerIsNani(p, state) : false;
      var curvedOrb = isNaniP ? orbCurveMark(state, p, heading, now) : false;
      raw.push({
        src: p, x: x, y: y, ix: ix, iy: iy, cx: cx, sy: sy, heading: heading,
        speed: p.speed, speedTick: speedTick, vx: cx * speedTick, vy: sy * speedTick,
        stepLen: speedTick, rem: Math.max(0, rem), homing: homing,
        zoneR: zoneR, baseRad: baseRad, pre: pre, ttl: ttl,
        lifeTicks: Math.max(1, Math.min(H, pre + Math.ceil((lifeS > 0 ? lifeS : 0) / TICK))),
        persistTicks: persistS > 0 ? Math.min(H, Math.ceil(persistS / TICK)) : 0,
        arrival: pre + ttl, tImpact: tImpact, margin: margin,
        owner: p.owner != null ? p.owner : null,
        spawn: num(p._c2932, 0), dmg: dd, lob: lob, thr: thr ? thr.key : null, thrDef: thr ? thr.def : null,
        curvedOrb: curvedOrb, sx0: p._c3011[0], sy0: p._c3011[1], isNani: isNaniP
      });
      // v50 : tir rebondissant (Rico et equivalents) : segments reflechis sur les murs, ajoutes
      // comme des projectiles successifs (pre decale, direction reflechie).
      if (canBounce && bounceRem > 10) {
        var maxB = dt("bounceMax", 2);
        var bX = x, bY = y, bH = heading, bPre = pre, bRem = bounceRem;
        for (var bi = 0; bi < maxB; bi++) {
          if (!(bRem > 10)) break;
          var bcx = Math.cos(bH), bsy = Math.sin(bH);
          var bwd = rayWallHit(gridW, bX, bY, bcx, bsy, bRem);
          if (bwd < 0) break;
          var rnx = _rayNx, rny = _rayNy;
          var hx = bX + bcx * bwd, hy = bY + bsy * bwd;
          var dotn = bcx * rnx + bsy * rny;
          var rcx = bcx - 2 * dotn * rnx, rcy = bsy - 2 * dotn * rny;
          var rl = Math.hypot(rcx, rcy) || 1; rcx /= rl; rcy /= rl;
          bPre += Math.ceil(bwd / speedTick) + 1;
          bRem -= bwd + 4;
          if (!(bRem > 10) || bPre >= H) break;
          var nH = Math.atan2(rcy, rcx);
          var nIx = hx + rcx * bRem, nIy = hy + rcy * bRem;
          var nAlong = (ox - hx) * rcx + (oy - hy) * rcy;
          var nTImpact = bPre + (nAlong > 0 ? nAlong / speedTick : 0);
          var nTtl = Math.ceil(bRem / speedTick); if (nTtl < 1) nTtl = 1; if (nTtl > H) nTtl = H;
          raw.push({
            src: p, x: hx, y: hy, ix: nIx, iy: nIy, cx: rcx, sy: rcy, heading: nH,
            speed: p.speed, speedTick: speedTick, vx: rcx * speedTick, vy: rcy * speedTick,
            stepLen: speedTick, rem: Math.max(0, bRem), homing: false,
            zoneR: zoneR, baseRad: baseRad, pre: bPre, ttl: nTtl,
            lifeTicks: Math.max(1, Math.min(H, bPre + Math.ceil((bRem / p.speed) / TICK))),
            persistTicks: 0, arrival: bPre + nTtl, tImpact: nTImpact, margin: margin,
            owner: p.owner != null ? p.owner : null, spawn: num(p._c2932, 0), dmg: dd, bounced: true
          });
          bX = hx + rcx * 4; bY = hy + rcy * 4; bH = nH;
        }
      }
    }
    // tri : temps d'impact croissant, on garde les 64 plus urgentes
    raw.sort(function (a, b) { return a.tImpact - b.tImpact; });
    var items = raw.slice(0, MAXT);

    // zones d'impact (reelles) pour les tirs a zone / lobes, tete chercheuse, persistantes
    function addZone(zx, zy, rr, t0, t1, kind, dps) {
      if (out.zones.length >= MAXZ) return;
      if (t0 < 1) t0 = 1;
      if (t1 >= H) t1 = H;
      if (t1 < t0) return;
      out.zones.push({ x: zx, y: zy, r: rr, t0: t0, t1: t1, kind: kind, dps: dps > 0 ? dps : 0 });
    }
    for (var q = 0; q < items.length; q++) {
      var L = items[q];
      if (L.lob) {
        // v52 : lanceur : zone d'arrivee (surface dangereuse), duree d'explosion, puis zone persistante
        var TD = L.thrDef || THROWERS.barley;
        var zrT = L.zoneR > 0 ? L.zoneR : TD.r;
        var blastT = TD.blast || 6;
        var zEnd = Math.min(H, L.arrival + blastT);
        addZone(L.ix, L.iy, zrT, Math.max(1, L.arrival - 1), zEnd, "throw", L.dmg * dt("throwBlastMul", 0.04));
        // Grom : explosion en croix (centre + 4 bras sur les axes de la carte)
        if (TD.cross) {
          var armD = zrT * dt("gromArmMul", 1.0), armR = zrT * dt("gromArmR", 0.9);
          addZone(L.ix + armD, L.iy, armR, Math.max(1, L.arrival - 1), zEnd, "throw", L.dmg * dt("throwBlastMul", 0.04));
          addZone(L.ix - armD, L.iy, armR, Math.max(1, L.arrival - 1), zEnd, "throw", L.dmg * dt("throwBlastMul", 0.04));
          addZone(L.ix, L.iy + armD, armR, Math.max(1, L.arrival - 1), zEnd, "throw", L.dmg * dt("throwBlastMul", 0.04));
          addZone(L.ix, L.iy - armD, armR, Math.max(1, L.arrival - 1), zEnd, "throw", L.dmg * dt("throwBlastMul", 0.04));
        }
        // zone persistante (flaque de Barley, etc.) : duree reelle _c3016 sinon duree par defaut du brawler
        var pTk = L.persistTicks > 0 ? L.persistTicks : (TD.persist || 0);
        if (pTk > 0) addZone(L.ix, L.iy, zrT, L.arrival, Math.min(H, L.arrival + pTk), "persistent", L.dmg * dt("throwPersistMul", 0.03));
        continue;
      }
      if (L.zoneR > 0 && !L.homing) {
        // lobe / roquette : explosion a la fin de la trajectoire, plus large que le projectile
        var zr = Math.max(L.zoneR, L.baseRad * 1.5);
        var zt1 = Math.min(H, L.arrival + 5 + L.persistTicks);
        addZone(L.ix, L.iy, zr, L.arrival - 1, zt1, "impact", L.dmg * 0.025);
      } else if (L.homing) {
        // tete chercheuse : zone au point d'arrivee (en plus de la poursuite simulee)
        addZone(L.ix, L.iy, L.baseRad + 10, L.arrival, L.arrival + 4, "homing", L.dmg * 0.03);
      }
      if (L.persistTicks > 0 && L.zoneR > 0) {
        addZone(L.ix, L.iy, Math.max(L.zoneR, L.baseRad), L.arrival, Math.min(H, L.arrival + L.persistTicks), "persistent", L.dmg * 0.02);
      }
      // roquette / tir explosif : explosion aussi au point de passage pres du joueur (impact sur lui ou a cote)
      if (L.zoneR > 0 && !L.homing && !L.lob && L.rem > 0) {
        var zrB = Math.max(L.zoneR, L.baseRad * 1.5);
        var rlx = ox - L.x, rly = oy - L.y;
        var alB = rlx * L.cx + rly * L.sy;
        if (alB < 0) alB = 0;
        if (alB > L.rem) alB = L.rem;
        var bx = L.x + L.cx * alB, by = L.y + L.sy * alB;
        if (Math.hypot(bx - ox, by - oy) <= zrB + orad) {
          var bt = L.pre + Math.ceil(alB / L.speedTick);
          // pas de doublon si l'explosion de fin de trajectoire est deja au meme endroit au meme moment
          if (Math.hypot(bx - L.ix, by - L.iy) > 5 || Math.abs(bt - L.arrival) > 1) {
            addZone(bx, by, zrB, bt - 1, Math.min(H, bt + 5), "blast", L.dmg * 0.025);
          }
        }
      }
    }
    // tirs convergents (Nani et equivalents) : v52b, detection par GROUPE D'ORBES d'une meme volee
    // (meme owner, meme spawn a +-naniVolleyMs, vitesse proche), pas par paires de droites.
    //  - point de convergence = intersection des trajectoires des orbes, sinon (orbe courbe, une seule
    //    orbe visible, Nani) la position du joueur (Nani vise la cible) ;
    //  - zone active des le debut de la volee (t0 = convergeStart, 1) jusqu'a tArr + 10 ;
    //  - l'origine (sx, sy) de la volee sert d'axe Nani -> joueur pour la sortie perpendiculaire.
    _volEpoch++;
    if (_volEpoch > 2000000000) { _volSeenE = new Int32Array(MAXT); _volEpoch = 1; }
    var grp = _volGrp;
    var volN = dt("naniVolleyMs", 60), convStart = dt("convergeStart", 1);
    if (convStart < 1) convStart = 1;
    for (var a = 0; a < items.length; a++) {
      if (_volSeenE[a] === _volEpoch) continue;
      var A0 = items[a];
      if (A0.homing || A0.lob || A0.zoneR > 0) continue;
      var gN = 0; grp[gN++] = a; _volSeenE[a] = _volEpoch;
      for (var b = a + 1; b < items.length; b++) {
        if (_volSeenE[b] === _volEpoch) continue;
        var B0 = items[b];
        if (B0.homing || B0.lob || B0.zoneR > 0) continue;
        if (A0.owner != null && B0.owner != null && A0.owner !== B0.owner) continue;
        if (A0.owner == null && B0.owner == null && A0.spawn && B0.spawn && Math.abs(A0.spawn - B0.spawn) > 120) continue;
        if (A0.spawn && B0.spawn && Math.abs(A0.spawn - B0.spawn) > volN) continue;
        if (Math.abs(A0.speed - B0.speed) > 0.1 * Math.max(A0.speed, B0.speed)) continue;
        if (gN >= 5) break; // une volee d'orbe a au plus 5 tirs (les eventails de 6+ restent des fans)
        grp[gN++] = b; _volSeenE[b] = _volEpoch;
      }
      var gIsNani = false, gCurved = false, gBaseR = 0, gDmg = 0;
      var gox = 0, goy = 0, minArr = H + 1;
      for (var gi0 = 0; gi0 < gN; gi0++) {
        var G0 = items[grp[gi0]];
        if (G0.isNani) gIsNani = true;
        if (G0.curvedOrb) gCurved = true;
        if (G0.baseRad > gBaseR) gBaseR = G0.baseRad;
        if (G0.dmg > gDmg) gDmg = G0.dmg;
        gox += G0.sx0; goy += G0.sy0;
        if (G0.arrival < minArr) minArr = G0.arrival;
      }
      gox /= gN; goy /= gN;
      if (gN < 2 && !gIsNani) continue; // une seule orbe non-Nani : pas une volee
      if (gN > 5) continue;
      // intersection des trajectoires (orbes droites qui convergent)
      var found = false, iPx = 0, iPy = 0, iArr = H, iBest = 1e9;
      if (!gCurved) {
        for (var ga = 0; ga < gN; ga++) {
          var A = items[grp[ga]];
          for (var gb = ga + 1; gb < gN; gb++) {
            var B = items[grp[gb]];
            var det = A.cx * B.sy - A.sy * B.cx;
            if (Math.abs(det) < 0.02) continue;
            var dxI = B.x - A.x, dyI = B.y - A.y;
            var taI = (dxI * B.sy - dyI * B.cx) / det;
            var tbI = (dxI * A.sy - dyI * A.cx) / det;
            if (taI <= 0 || tbI <= 0) continue;
            if (taI > A.rem + 20 || tbI > B.rem + 20) continue;
            var tAI = A.pre + Math.ceil(taI / A.speedTick), tBI = B.pre + Math.ceil(tbI / B.speedTick);
            if (Math.abs(tAI - tBI) > 6) continue;
            var PxI = A.x + A.cx * taI, PyI = A.y + A.sy * taI;
            var dOwn = Math.hypot(PxI - ox, PyI - oy);
            var scoreI = Math.abs(tAI - tBI) * 100 + dOwn;
            if (dOwn > 450) continue; // convergence loin du joueur : pas une volee qui le vise
            if (scoreI < iBest) { iBest = scoreI; found = true; iPx = PxI; iPy = PyI; iArr = tAI < tBI ? tAI : tBI; }
          }
        }
      }
      if (!found && !gIsNani && gN < 2) continue;
      if (!found && !gIsNani) {
        // groupe non-Nani sans intersection : ignorer (eventail ou tirs paralleles)
        continue;
      }
      var vPx, vPy, vArr;
      if (found) { vPx = iPx; vPy = iPy; vArr = iArr; }
      else { vPx = ox; vPy = oy; vArr = minArr; }
      if (gIsNani && gCurved) { vPx = ox; vPy = oy; } // orbes courbes : Nani vise la position du joueur
      if (vArr < 1) vArr = 1;
      if (vArr > H) vArr = H;
      // rayon = max(120, demi-ecart + rayon orbe + 30), borne a convergeRMax
      var halfSpread = 0;
      if (!found) {
        for (var ha = 0; ha < gN; ha++) for (var hb = ha + 1; hb < gN; hb++) {
          var HA = items[grp[ha]], HB = items[grp[hb]];
          var hd2 = Math.hypot(HA.x - HB.x, HA.y - HB.y) * 0.5;
          if (hd2 > halfSpread) halfSpread = hd2;
        }
      }
      var convR = Math.max(dt("convergeRMin", 120), gBaseR * 2 + 48, halfSpread + gBaseR + 30);
      var rMax = dt("convergeRMax", 280);
      if (convR > rMax) convR = rMax;
      var zBefore = out.zones.length;
      addZone(vPx, vPy, convR, convStart, Math.min(H, vArr + 10), "converge", gDmg * dt("convergeMul", 0.45));
      if (out.zones.length > zBefore) {
        var zV = out.zones[out.zones.length - 1];
        zV.sx = gox; zV.sy = goy; zV.volley = gN; zV.curved = gCurved ? 1 : 0; zV.arrival = vArr;
      }
      // v51 : zone de fermeture sur le segment entre les deux orbes extremes, 6 ticks avant la convergence
      if (found && !gCurved && vArr > 10 && gN >= 2) {
        var A2 = items[grp[0]], B2 = items[grp[gN - 1]];
        var kc = vArr - 6;
        var axc = A2.x + A2.cx * A2.speedTick * (kc - A2.pre), ayc = A2.y + A2.sy * A2.speedTick * (kc - A2.pre);
        var bxc = B2.x + B2.cx * B2.speedTick * (kc - B2.pre), byc = B2.y + B2.sy * B2.speedTick * (kc - B2.pre);
        var mxC = (axc + bxc) * 0.5, myC = (ayc + byc) * 0.5;
        var gapR = Math.hypot(axc - bxc, ayc - byc) * 0.5 + Math.max(A2.baseRad, B2.baseRad) + 10;
        if (gapR > 240) gapR = 240;
        if (gapR > convR * 0.9 && Math.hypot(mxC - vPx, myC - vPy) < 400 && Math.hypot(mxC - ox, myC - oy) < 500) {
          addZone(mxC, myC, gapR, Math.max(1, kc - 4), Math.min(H, vArr + 2), "converge", gDmg * dt("convergeCloseMul", 0.3));
          if (out.zones.length > zBefore + 1) {
            var zC2 = out.zones[out.zones.length - 1];
            zC2.sx = gox; zC2.sy = goy; zC2.volley = gN; zC2.curved = 0; zC2.arrival = vArr; zC2.close = 1;
          }
        }
      }
    }
    // v50 : zones au sol / de controle (lanceurs, fumee, poison) ajoutees aux zones simulees
    var gzs = collectGroundZones(state, ox, oy, orad, look);
    var gzLim = dt("groundMax", 12);
    for (var gzI = 0; gzI < gzs.length && gzI < gzLim; gzI++) {
      var GZ = gzs[gzI];
      addZone(GZ.x, GZ.y, GZ.r, GZ.t0, GZ.t1, GZ.kind, GZ.dps);
    }
    // v24 : ennemis (listes connues + scan generique de state), portee deduite des tirs
    var edisc = collectEnemies(state, ox, oy, orad, look);
    var eList = edisc.list;
    // v36 : la zone ennemie est une penalite douce (avant 1e6/tick, elle ecrasait l'esquive des tirs
    // et faisait simplement fuir l'ennemi au lieu de passer entre les projectiles).
    var eDpsN = dt("enemyDps", 40), eDpsTank = dt("enemyDpsTank", 110), eDpsMelee = dt("enemyDpsMelee", 70);
    for (var ei = 0; ei < eList.length; ei++) {
      var e = eList[ei];
      var ecl = enemyClassOf(e);
      e.eclass = ecl; e.assassin = ecl === "assassin"; e.sniper = ecl === "sniper";
      // v50 : la zone ennemie est un espace personnel (pas toute la portee de tir) ; les snipers
      // gardent une zone de couvert plus large. L'exposition a la sortie est chiffree dans simulate.
      var marginE = ecl === "tank" ? 320 : (ecl === "assassin" ? 260 : (ecl === "short" ? 240 : 70));
      var rangeE = ecl === "sniper" ? Math.min(e.range > 0 ? e.range : 2600, 1400) : 0;
      var rZone = e.br + orad + marginE + rangeE;
      e.r = rZone;
      out.enemies.push(e);
      if (out.zones.length < MAXZ) { var zz = { x: e.x, y: e.y, r: rZone, t0: 1, t1: H, kind: "enemy", dps: ecl === "tank" ? eDpsTank : ((e.melee || ecl === "assassin") ? eDpsMelee : eDpsN) }; out.zones.push(zz); e.zone = zz; }
    }
    out.enemySrc = edisc.info;
    out.stateKeys = edisc.keys;
    // portees apprises des tirs : maxRange du projectile (le notre -> portee jouee ; ceux des ennemis -> leur portee)
    try {
      var ownPtr = state ? state._c2892 : null;
      for (var li = 0; li < items.length; li++) {
        var L2 = items[li];
        var mr2 = L2.src && L2.src.maxRange > 0 && isFinite(L2.src.maxRange) ? L2.src.maxRange : 0;
        if (mr2 > 100000) mr2 = 0; // v50 audit : portee apprise ignorée si aberrante
        if (!(mr2 > 0)) continue;
        var ownShot = false;
        if (ownPtr != null && L2.owner != null) ownShot = (L2.owner === ownPtr);
        else if (ownPtr == null && L2.src && L2.src._c3011 && L2.src._c3011[0] != null) {
          ownShot = Math.hypot(L2.src._c3011[0] - ox, L2.src._c3011[1] - oy) < 90;
        }
        if (ownShot) {
          if (state && !(state.__vbOwnRange >= mr2)) state.__vbOwnRange = mr2;
          continue;
        }
        if (L2.src && L2.src._c3011) {
          var sx = L2.src._c3011[0], sy = L2.src._c3011[1];
          var bestE = null, bdE = 260;
          for (var ej = 0; ej < out.enemies.length; ej++) { var EE = out.enemies[ej]; var ddE = Math.hypot(EE.x - sx, EE.y - sy); if (ddE < bdE) { bdE = ddE; bestE = EE; } }
          if (bestE && !(bestE.range >= mr2)) {
            bestE.range = mr2; bestE.rngSrc = "tir (maxRange)";
            var nm = bestE.br + orad + (bestE.tank ? 520 : (bestE.melee ? 130 : 90)) + mr2;
            bestE.r = nm; if (bestE.zone) bestE.zone.r = nm;
          }
        }
      }
    } catch (_) {}
    // v23 : dangers du decor (trains, objets a collision qui font des degats) -> zones d'exclusion
    var D = collectHazards(state);
    out.hazardsRaw = D;
    for (var di = 0; di < D.length; di++) {
      var HZ = D[di];
      var hzR = HZ.r + orad + 60;
      if (HZ.moving) {
        // trajectoire prevue : une zone par tranche de 5 ticks le long du trajet
        if (Math.hypot(HZ.vx, HZ.vy) > 0) {
          for (var hk = 5; hk <= H; hk += 5) {
            if (HZ.ttl > 0 && hk * TICK > HZ.ttl) break;
            var hpx = HZ.x + HZ.vx * TICK * hk, hpy = HZ.y + HZ.vy * TICK * hk;
            addZone(hpx, hpy, hzR, Math.max(1, hk - 4), Math.min(H, hk + 4), "decor", 1e6);
          }
          continue;
        }
      }
      addZone(HZ.x, HZ.y, hzR, 1, H, "decor", 1e6);
    }
    // v20 : detection des volees en eventail
    out.fans = [];
    var usedF = {};
    for (var fa = 0; fa < items.length; fa++) {
      if (usedF[fa]) continue;
      var A0 = items[fa];
      if (A0.homing) continue;
      var grp = [fa];
      for (var fb = fa + 1; fb < items.length; fb++) {
        if (usedF[fb]) continue;
        var B0 = items[fb];
        if (B0.homing) continue;
        if (A0.owner != null && B0.owner != null && A0.owner !== B0.owner) continue;
        if (Math.abs(A0.speed - B0.speed) > 0.15 * Math.max(A0.speed, B0.speed)) continue;
        if (B0.spawn && A0.spawn && Math.abs(A0.spawn - B0.spawn) > 60) continue;
        grp.push(fb);
      }
      if (grp.length < 3) continue;
      var h0 = A0.heading, rmin = 1e9, rmax = -1e9, ss = 0, sc = 0;
      for (var gi = 0; gi < grp.length; gi++) {
        var G = items[grp[gi]];
        var rel = Math.atan2(Math.sin(G.heading - h0), Math.cos(G.heading - h0));
        if (rel < rmin) rmin = rel;
        if (rel > rmax) rmax = rel;
        ss += Math.sin(G.heading); sc += Math.cos(G.heading);
      }
      var span = (rmax - rmin) * R2D;
      if (span < 4 || span > 160) continue; // pas un eventail (v51 : seuil abaisse a 4 deg pour l'eventail serre de Pam)
      var axisRad = Math.atan2(ss, sc);
      var axp = A0.src && A0.src._c3011 ? A0.src._c3011 : [A0.x, A0.y];
      var rangeF = 0, ticksF = 1, maxDmgF = A0.dmg > 0 ? A0.dmg : 1000;
      for (var g2 = 0; g2 < grp.length; g2++) {
        var G2 = items[grp[g2]];
        usedF[grp[g2]] = 1;
        var rf = Math.hypot(G2.x - axp[0], G2.y - axp[1]) + G2.rem;
        if (rf > rangeF) rangeF = rf;
        if (G2.arrival > ticksF) ticksF = G2.arrival;
        if (G2.dmg > maxDmgF) maxDmgF = G2.dmg;
      }
      // v51 : vitesse de l'ennemi qui tire (Pam bouge pendant la rafale)
      var fevx = 0, fevy = 0, bestFE = 240;
      for (var feI = 0; feI < out.enemies.length; feI++) {
        var FE = out.enemies[feI];
        var fdE = Math.hypot(FE.x - axp[0], FE.y - axp[1]);
        if (fdE < bestFE) { bestFE = fdE; fevx = FE.evx || 0; fevy = FE.evy || 0; }
      }
      var fanCnt = grp.length < 9 ? grp.length : 9;
      var fanW = maxDmgF * dt("fanW", 0.06) * (0.6 + 0.4 * Math.min(2, fanCnt / 3));
      out.fans.push({
        axis: axisRad * R2D, cx: Math.cos(axisRad), cy: Math.sin(axisRad),
        half: (rmax - rmin) / 2 + dt("fanMarginDeg", 5) * D2R, ax: axp[0], ay: axp[1],
        range: rangeF, count: grp.length, span: span, ticks: ticksF,
        dmg: maxDmgF, w: fanW, evx: fevx, evy: fevy
      });
    }
    out.items = items;
    return out;
  }

    // v50 : vraie menace (tir, zone reelle, ou ennemi trop proche) ; une zone ennemie lointaine ne declenche pas d'esquive.
  function hasRealThreat(col, ox, oy, orad) {
    if (!col) return false;
    if (col.items && col.items.length) return true;
    var zs = col.zones || [];
    for (var i = 0; i < zs.length; i++) { var z = zs[i]; if (z && z.kind !== "enemy" && z.dps > 0) return true; }
    var en = col.enemies || [];
    for (var j = 0; j < en.length; j++) {
      var e = en[j];
      if (!e) continue;
      var ec = e.eclass || enemyClassOf(e);
      var sr = (e.br > 0 ? e.br : 40) + orad + (ec === "tank" ? dt("tankSafe", 320) : (ec === "short" ? dt("shortSafe", 240) : (ec === "assassin" ? dt("assassinSafe", 260) : dt("enemySafe", 70))));
      if (Math.hypot(e.x - ox, e.y - oy) < sr) return true;
    }
    return false;
  }

  return {
    TICK: TICK, H: H, D2R: D2R, R2D: R2D, MAXT: MAXT, TURN_COS: TURN_COS,
    collectAll: collectAll, collectShared: collectShared, scanStats: scanStats, scanReset: scanReset, stateKeyNames: stateKeyNames, gridOf: gridOf, tileFlags: tileFlags, isTankEnemy: isTankEnemy, normName: normName, collectHazards: collectHazards,
    enemyClassOf: enemyClassOf, predictOwn: predictOwn, rayWallHit: rayWallHit, collectGroundZones: collectGroundZones, hasRealThreat: hasRealThreat,
    blockedAt: blockedAt, isBlocked: isBlocked, num: num, r2: r2,
    ownStill: ownStill, throwerOf: throwerOf, THROWERS: THROWERS,
    hitReact: hitReact, hasVolley: hasVolley, ownerIsNani: ownerIsNani
  };
})();

// ===== VB v33 : journaux de debug sur demande seulement =====
// Rien n'est ecrit (et aucun texte n'est construit) tant que le debug n'est pas demande :
//   - globalThis.__VB_DEBUG = true, ou
//   - fichier save/vb_debug.on present.
// Les fonctions DBG explicites (tests) forcent l'ecriture.
var __VB_DEBUG_ON = null;
function __vbDebugWanted() {
  if (__VB_DEBUG_ON !== null) return __VB_DEBUG_ON;
  var on = false;
  try { on = globalThis.__VB_DEBUG === true; } catch (_) {}
  if (!on) { try { var d = new File("/data/user/0/com.supercell.brawlstars/save/vb_debug.on", "r"); on = !!d.exists(); } catch (_) { on = false; } }
  __VB_DEBUG_ON = on;
  return on;
}
function __vbDebugForce(fn) {
  var old = __VB_DEBUG_ON;
  __VB_DEBUG_ON = true;
  try { return fn(); } finally { __VB_DEBUG_ON = old; }
}
globalThis.__VB_DEBUG_RESET = function () { __VB_DEBUG_ON = null; };

// ===== Anode (natif) : pont vers libanode_autododge.so =====
var __ANODE = (function () {
  var api = null;
  var eng = null;
  var tried = false;
  var E = __VB_ENG;
  var TICK = E.TICK, H = E.H, D2R = E.D2R, MAXT = E.MAXT, TURN_COS = E.TURN_COS;
  var thrF64 = new Float64Array(MAXT * 14);
  var thrU8 = new Uint8Array(thrF64.buffer);
  var areaF64 = new Float64Array(32 * 9);
  var areaU8 = new Uint8Array(areaF64.buffer);
  var r64 = new Float64Array(36);
  var rU8 = new Uint8Array(r64.buffer);
  var thrBuf = null, areaBuf = null, routeBuf = null, flagsBuf = null, masksBuf = null;
  var cachedGrid = null, cachedSig = "", cachedTx = 0, cachedTy = 0, cachedT = 0;
  var mapSetGrid = null, mapSetTx = 0, mapSetTy = 0;
  var lastDec = { t: 0, ang: 0, diff: 0 };
  var SAFE_OPTS = { noApproach: true }; // v51 : verification du plan sans la penalite de rapprochement
  var SMALL_DEG = 2.5;   // v19 : correction minimale 2.5 deg (au lieu de 10)
  var SMALL_GAP = 6;     // ... ou 6 deg si la derniere decision etait une correction (> SMALL_GAP) il y a < 250 ms

  function findLibc() {
    try { var m = Process.findModuleByName("libc.so"); if (m) return m; } catch (_) {}
    try { if (typeof __fastFindModuleFromMaps === "function") return __fastFindModuleFromMaps("libc.so"); } catch (_) {}
    return null;
  }

  function openLib() {
    if (api) return true;
    if (tried) return false;
    tried = true;
    try {
      if (typeof dlopen === "undefined" && typeof NativeFunction === "undefined") return false;
      var libc = findLibc();
      if (!libc) return false;
      var dlopenFn = new NativeFunction(libc.getExportByName("dlopen"), "pointer", ["pointer", "int"]);
      var dlsymFn = new NativeFunction(libc.getExportByName("dlsym"), "pointer", ["pointer", "pointer"]);
      var h = dlopenFn(Memory.allocUtf8String("libanode_autododge.so"), 1);
      if (!h || h.isNull()) {
        try {
          var mods = Process.enumerateModules();
          for (var i = 0; i < mods.length; i++) {
            var p = mods[i].path || "";
            var ix = p.indexOf("/lib/arm64/");
            if (ix > 0) {
              h = dlopenFn(Memory.allocUtf8String(p.substring(0, ix) + "/lib/arm64/libanode_autododge.so"), 1);
              if (h && !h.isNull()) break;
            }
          }
        } catch (_) {}
      }
      if (!h || h.isNull()) return false;
      function sym(n) { var p = dlsymFn(h, Memory.allocUtf8String(n)); return (p && !p.isNull()) ? p : null; }
      var names = ["anode_engine_create", "anode_engine_destroy", "anode_engine_set_map", "anode_engine_set_own",
        "anode_engine_set_bounds", "anode_engine_set_threats", "anode_engine_plan", "anode_engine_has_result",
        "anode_engine_result_x", "anode_engine_result_y", "anode_engine_result_hit_tick", "anode_engine_result_mode"];
      var s = {};
      for (var j = 0; j < names.length; j++) { var pp = sym(names[j]); if (!pp) return false; s[names[j]] = pp; }
      api = {
        create: new NativeFunction(s.anode_engine_create, "pointer", []),
        destroy: new NativeFunction(s.anode_engine_destroy, "void", ["pointer"]),
        setMap: new NativeFunction(s.anode_engine_set_map, "int", ["pointer", "int", "int", "int", "int", "int", "int", "pointer", "pointer", "int", "int"]),
        setOwn: new NativeFunction(s.anode_engine_set_own, "void", ["pointer", "double", "double", "double", "double"]),
        setBounds: new NativeFunction(s.anode_engine_set_bounds, "void", ["pointer", "int", "double", "double", "double", "double"]),
        setThreats: new NativeFunction(s.anode_engine_set_threats, "int", ["pointer", "pointer", "int", "pointer", "int", "int"]),
        plan: new NativeFunction(s.anode_engine_plan, "int", ["pointer", "pointer", "int", "int"]),
        hasResult: new NativeFunction(s.anode_engine_has_result, "int", ["pointer"]),
        resX: new NativeFunction(s.anode_engine_result_x, "double", ["pointer"]),
        resY: new NativeFunction(s.anode_engine_result_y, "double", ["pointer"]),
        resHit: new NativeFunction(s.anode_engine_result_hit_tick, "double", ["pointer"]),
        resMode: new NativeFunction(s.anode_engine_result_mode, "int", ["pointer"])
      };
      eng = api.create();
      if (!eng || eng.isNull()) { api = null; return false; }
      thrBuf = Memory.alloc(MAXT * 112);
      areaBuf = Memory.alloc(32 * 72);
      routeBuf = Memory.alloc(32 * 288);
      flagsBuf = Memory.alloc(80 * 80);
      masksBuf = Memory.alloc(80 * 80 * 2);
      for (var k = 0; k < 80 * 80; k++) masksBuf.add(k * 2).writeU16(0xFFFF);
      return true;
    } catch (e) { try { globalThis.__VB_ANODE_ERR = String(e && e.stack || e); } catch (_) {} return false; }
  }

  // Recopie la carte bloquee. Reconstruit si l'empreinte du contenu change (meme objet ou non).
  function ensureMap(grid) {
    if (!grid || typeof grid !== "object") return false;
    var sig = E.tileFlags(grid);
    if (sig === "err") return false;
    if (grid === cachedGrid && sig === cachedSig && cachedTx > 0) return true;
    var b = grid.__bounds || {};
    var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
    if (tx > 80) tx = 80;
    if (ty > 80) ty = 80;
    if (tx < 1 || ty < 1) return false;
    for (var y = 0; y < ty; y++) {
      for (var x = 0; x < tx; x++) {
        var col = grid[x];
        var t = col ? col[y] : null;
        flagsBuf.add(y * tx + x).writeU8(t && t._c3033 ? 3 : 0);
      }
    }
    cachedGrid = grid; cachedSig = sig; cachedTx = tx; cachedTy = ty;
    mapSetGrid = null; // v34 : la carte devra etre renvoyee au noyau
    return true;
  }

  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, colIn, move) {
    try {
      if (!state || !ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var isHoldOrRecent = !!(state._c3050 || state._c3051 && Date.now() - state._c3051 < state._c3052);
      if (!cfg.alwaysDodge && !isHoldOrRecent) return undefined;
      var col = colIn || E.collectShared(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) {
        state.__vbA = null;
        if (state.__vbPick) state.__vbPick.t = 0;
        return move ? move.ang : undefined;
      }
      // v50 : si aucune vraie menace (juste un ennemi a portee), on laisse le plan Auto Move
      if (!E.hasRealThreat(col, ownPos[0], ownPos[1], ownRad)) {
        if (state.__vbPick) state.__vbPick.t = 0;
        return move ? move.ang : undefined;
      }
      if (!openLib() || !ensureMap(state._c1012)) return undefined;
      var speedTick = ownSpd * TICK;
      // v50 : avec Auto Move, si la direction du plan est deja sure, la suivre (pas d'esquive inutile)
      if (move && typeof move.ang === "number" && isFinite(move.ang)) {
        try {
          var stepM = speedTick;
          var modelM = __VB_PLAN.buildModel(col, ownRad, ownPos[0], ownPos[1], stepM);
          var mapM = __VB_PLAN.getFlat(state._c1012);
          var simM = __VB_PLAN.simulate(modelM, mapM, ownPos[0], ownPos[1], ownRad, stepM, move.ang * D2R, null, SAFE_OPTS);
          if (!simM.wall && simM.dmg <= 0) { if (state.__vbPick) state.__vbPick.t = 0; return move.ang; }
        } catch (_) {}
      }
      // v34 : carte envoyee au noyau seulement quand elle change ; bornes avec la carte
      if (mapSetGrid !== state._c1012 || mapSetTx !== cachedTx || mapSetTy !== cachedTy) {
        if (api.setMap(eng, cachedTx, cachedTy, 0, 0, cachedTx, cachedTy, flagsBuf, masksBuf, 1, 0) !== 0) return undefined;
        api.setBounds(eng, 0, 0, 0, 0, 0);
        mapSetGrid = state._c1012; mapSetTx = cachedTx; mapSetTy = cachedTy;
      }
      api.setOwn(eng, ownPos[0], ownPos[1], speedTick, ownRad);
      var now = Date.now(), n = 0;
      var items = col.items;
      for (var i = 0; i < items.length && n < MAXT; i++) {
        var L = items[i];
        var o = n * 14;
        thrF64[o] = L.x;
        thrF64[o + 1] = L.y;
        thrF64[o + 2] = L.vx;
        thrF64[o + 3] = L.vy;
        thrF64[o + 4] = L.baseRad;
        thrF64[o + 5] = 0;
        thrF64[o + 6] = 0;
        thrF64[o + 7] = L.dmg;
        thrF64[o + 8] = L.ttl;
        thrF64[o + 9] = 0;
        thrF64[o + 10] = L.homing ? L.ttl : 0;         // ticks de re-axe (tete chercheuse)
        thrF64[o + 11] = L.rem;                        // portee restante en px
        thrF64[o + 12] = 0;
        thrF64[o + 13] = L.homing ? TURN_COS : 1;      // cos du virage max par tick
        n++;
      }
      if (n === 0 && !col.zones.length) return undefined;
      thrBuf.writeByteArray(thrU8.subarray(0, n * 112));
      // zones : impact, convergence, persistantes, ennemis (rayon compense : noyau fait own_radius + r - 50)
      var nz = 0;
      var zones = col.zones;
      for (var z = 0; z < zones.length && nz < 32; z++) {
        var Z = zones[z];
        var ao = nz * 9;
        areaF64[ao] = Z.x;
        areaF64[ao + 1] = Z.y;
        areaF64[ao + 2] = Z.r + 50 - ownRad;
        areaF64[ao + 3] = Z.r + 50 - ownRad;
        areaF64[ao + 4] = Z.t0;
        areaF64[ao + 5] = Z.t1;
        areaF64[ao + 6] = 1;
        areaF64[ao + 7] = 0;
        areaF64[ao + 8] = 0;
        nz++;
      }
      if (nz > 0) areaBuf.writeByteArray(areaU8.subarray(0, nz * 72));
      if (api.setThreats(eng, thrBuf, n, nz > 0 ? areaBuf : null, nz, H) !== 0) return undefined;
      // v20 : 32 directions candidates (eventail, perpendiculaires, affinage fin)
      var refAng = state._c2984 != null ? state._c2984 : (state._c2991 != null ? state._c2991 : 0);
      // v36 : direction d'esquive precedente (hysteresis anti-tremblement)
      var pkA = state.__vbPick;
      var tcu = null; try { tcu = globalThis.__VB_DODGE_TUNE; } catch (_) {}
      var stickMsA = (tcu && tcu.stickMs > 0) ? tcu.stickMs : 400;
      var prevAngA = (pkA && now - pkA.t <= stickMsA && now >= pkA.t) ? pkA.ang : undefined;
      var scored = __VB_PLAN.bestDirs(col, state._c1012, ownPos[0], ownPos[1], ownRad, speedTick, refAng, cfg, 32, move, prevAngA);
      if (!scored.length) return undefined;
      var nc = 0;
      for (var di = 0; di < scored.length && nc < 32; di++) {
        var rr = scored[di].a * D2R, ux = Math.cos(rr), uy = Math.sin(rr);
        r64[0] = 0;
        r64[1] = ownPos[0] + ux * speedTick * H;
        r64[2] = ownPos[1] + uy * speedTick * H;
        r64[3] = 0;
        r64[4] = 1;
        r64[5] = ownPos[0];
        r64[6] = ownPos[1];
        r64[7] = ux * speedTick;
        r64[8] = uy * speedTick;
        r64[9] = H;
        for (var z2 = 10; z2 < 36; z2++) r64[z2] = 0;
        routeBuf.add(nc * 288).writeByteArray(rU8);
        nc++;
      }
      if (api.plan(eng, routeBuf, nc, 1) !== 0 || !api.hasResult(eng)) return undefined;
      var rx = api.resX(eng), ry = api.resY(eng);
      var dx = rx - ownPos[0], dy = ry - ownPos[1];
      if (!(Math.hypot(dx, dy) > 20)) return undefined;
      var ang = Math.atan2(dy, dx) / D2R;
      if (ang < 0) ang += 360;
      var diffRef = ((ang - refAng + 540) % 360) - 180;
      // seuil + hysteresis
      var prev = state.__vbA;
      var tol = SMALL_DEG;
      if (prev && now - prev.t < 250 && Math.abs(prev.diff) >= SMALL_GAP) tol = SMALL_GAP;
      // v34 : un seul objet reutilise par state (plus d'allocation a chaque changement)
      var va = state.__vbA;
      if (Math.abs(diffRef) < tol) {
        if (!va) va = state.__vbA = { t: 0, ang: 0, diff: 0 };
        va.t = now; va.ang = refAng; va.diff = 0;
        // v52 : direction d'esquive ferme (jamais undefined quand une menace reelle est la : un joueur
        // immobile ou sans plan Auto Move resterait sur place et serait touche)
        var pkT = state.__vbPick || (state.__vbPick = { ang: 0, t: 0 });
        pkT.ang = ang; pkT.t = now;
        return ang;
      }
      if (cfg.maxAngle < 360 && Math.abs(diffRef) > cfg.maxAngle) {
        state.__vbA = null;
        if (state.__vbPick) state.__vbPick.t = 0;
        return undefined;
      }
      if (!va) va = state.__vbA = { t: 0, ang: 0, diff: 0 };
      va.t = now; va.ang = ang; va.diff = diffRef;
      // v36 : memorise la direction choisie pour l'hysteresis des prochaines images
      var pkB = state.__vbPick || (state.__vbPick = { ang: 0, t: 0 });
      pkB.ang = ang; pkB.t = now;
      return ang;
    } catch (e) { return undefined; }
  }

  return { pick: pick, openLib: openLib, ensureMap: ensureMap };
})();

function __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move) {
  if (!cfg) return undefined;
  return __ANODE.pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
}

// ===== Planificateur commun v23 : score degats attendus + Auto Move (but, candidats, penalite de proximite) =====
// Base v22 inchangee : sans objet "move", le score et les candidats sont identiques a v22.
// Avec "move" :
//  - penalite de rapprochement au but : weight x (distance restante - distance actuelle), toujours < un impact ;
//  - v23 : penalite de proximite "near" ([{x,y,r,pen}]) : pour chaque ennemi connu, si l'arrivee est plus proche
//    que r, degats attendus += pen x (r - distance)^2 / r (barriere douce, pen 500) : le planificateur ne
//    colle jamais a l'ennemi, meme quand le but ou le mode pousse vers lui.
var __VB_PLAN = (function () {
  var E = __VB_ENG, TICK = E.TICK, H = E.H, D2R = E.D2R, R2D = E.R2D, TILE = 300;
  function dt(k, d) { try { var o = globalThis.__VB_DODGE_TUNE; if (o && typeof o[k] === "number" && isFinite(o[k])) return o[k]; } catch (_) {} return d; }
  function urgWeight(t, urg, urgK) {
    if (!(t > 0)) t = 1;
    return 1 + urg / (1 + urgK * t);
  }

  // ---------- carte : empreinte du contenu + table plate (reconstruite si la carte change)
  var mapCache = { sig: 0, tx: 0, ty: 0, flat: null, valid: false, hasWall: 0 };
  var flatGrid = null, flatT = 0;
  function getFlat(grid) {
    if (!grid) return null;
    var nowF = Date.now();
    if (grid === flatGrid && mapCache.valid && nowF - flatT < 1000) return mapCache.flat;
    var b = grid.__bounds || {};
    var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
    if (tx > 80) tx = 80;
    if (ty > 80) ty = 80;
    var h = (2166136261 ^ (tx * 7919 + ty)) | 0, x, y, col, row;
    for (x = 0; x < tx; x++) {
      col = grid[x];
      if (!col) continue;
      for (y = 0; y < ty; y++) {
        var t = col[y];
        if (t && t._c3033) h = Math.imul(h ^ (x * 131 + y * 17 + 1), 16777619) | 0;
      }
    }
    if (mapCache.valid && mapCache.sig === h && mapCache.tx === tx && mapCache.ty === ty) { flatGrid = grid; flatT = nowF; return mapCache.flat; }
    var flat = new Uint8Array(tx * ty);
    var hasWall = 0;
    for (x = 0; x < tx; x++) {
      col = grid[x];
      if (!col) continue;
      row = x * ty;
      for (y = 0; y < ty; y++) {
        var t2 = col[y];
        if (t2 && t2._c3033) { flat[row + y] = 1; hasWall = 1; }
      }
    }
    mapCache.sig = h; mapCache.tx = tx; mapCache.ty = ty; mapCache.flat = flat; mapCache.valid = true; mapCache.hasWall = hasWall;
    flatGrid = grid; flatT = nowF;
    return flat;
  }
  function wallAt(flat, tx, ty, x, y, r) {
    var ix = Math.floor(x / TILE), iy = Math.floor(y / TILE);
    if (ix < 0 || iy < 0 || ix >= tx || iy >= ty) return false;
    if (flat[ix * ty + iy]) return true;
    // 4 points autour (rayon joueur) pour approcher le bord de la tuile
    var ix2 = Math.floor((x + r) / TILE), iy2 = iy;
    if (ix2 >= 0 && ix2 < tx && flat[ix2 * ty + iy2]) return true;
    ix2 = Math.floor((x - r) / TILE);
    if (ix2 >= 0 && ix2 < tx && flat[ix2 * ty + iy]) return true;
    iy2 = Math.floor((y + r) / TILE);
    if (iy2 >= 0 && iy2 < ty && flat[ix * ty + iy2]) return true;
    iy2 = Math.floor((y - r) / TILE);
    if (iy2 >= 0 && iy2 < ty && flat[ix * ty + iy2]) return true;
    return false;
  }

  // ---------- modèle : menaces constantes (x, y, vx, vy, pre, last, rad²) + têtes chercheuses + zones + éventails
  // v34 : modele en cache (meme col, meme rayon, meme position, meme pas) : tableaux reutilises, zero allocation.
  var _mCol = null, _mRad = -1, _mOx = -1, _mOy = -1, _mStep = -1, _mLat = -1, _model = null;
  var _mSt = [], _mStD = [], _mHX = [], _mHY = [], _mHP = [], _mHL = [], _mHR = [], _mHS = [], _mHD = [], _mHN = [], _mZ = [], _mZD = [], _mF = [], _mFanPool = [];
  // v50 : ennemis pour l'exposition a la sortie (position, poids, rayon, type 0 normal / 1 tank / 2 short / 3 assassin / 4 sniper)
  var _mEX = [], _mEY = [], _mEW = [], _mER = [], _mET = [], _mEVX = [], _mEVY = [];
  // v52b : origine des volees convergentes (axe Nani -> joueur) pour l'esquive perpendiculaire
  var _mVX = [], _mVY = [];
  function buildModel(col, ownRad, ox, oy, step) {
    // 1 tick de base (le modele positionne deja le joueur a sa position de depart au tick 1) + latence crochet
    var latRaw = Math.round(dt("hookLatMs", 30) * 0.001 / TICK); if (latRaw < 0) latRaw = 0;
    var latB = 1 + latRaw;
    if (_model && col === _mCol && ownRad === _mRad && ox === _mOx && oy === _mOy && step === _mStep && latB === _mLat) return _model;
    var items = col.items, n = items.length > E.MAXT ? E.MAXT : items.length, maxT = 1, i;
    var bufPx = dt("bufferPx", 55);
    var urg = dt("urg", 1.5), urgK = dt("urgK", 0.12);
    var st = _mSt, stD = _mStD, hmX = _mHX, hmY = _mHY, hmP = _mHP, hmL = _mHL, hmR = _mHR, hmS = _mHS, hmD = _mHD, hmN = _mHN, zones = _mZ, zD = _mZD, fans = _mF;
    st.length = 0; stD.length = 0; hmX.length = 0; hmY.length = 0; hmP.length = 0; hmL.length = 0; hmR.length = 0; hmS.length = 0; hmD.length = 0; hmN.length = 0; zones.length = 0; zD.length = 0; fans.length = 0;
    _mEX.length = 0; _mEY.length = 0; _mEW.length = 0; _mER.length = 0; _mET.length = 0; _mEVX.length = 0; _mEVY.length = 0;
    _mVX.length = 0; _mVY.length = 0;
    for (i = 0; i < n; i++) {
      var L = items[i], last = L.arrival; if (last < 1) last = 1; if (last > H) last = H;
      var rad = ownRad + L.baseRad;
      if (ox != null && step > 0 && !L.homing && L.speedTick > step + 1) {
        var along = (ox - L.x) * L.cx + (oy - L.y) * L.sy;
        // v36 : le pire cas est un joueur qui court dans le meme sens que le tir :
        // on divise par la vitesse relative (speedTick - step), pas par speedTick.
        // Avant, une raquette/rafale vue de loin etait coupee trop tot (fausse esquive).
        var relSpd = L.speedTick - step;
        if (relSpd < 1) relSpd = 1;
        var tPass = L.pre + Math.max(0, along) / relSpd;
        var extra = Math.ceil((rad + 30) / relSpd) + 1;
        var cap = Math.ceil(tPass) + extra;
        if (cap < 4) cap = 4;
        if (cap < last) last = cap;
      }
      if (last > maxT) maxT = last;
      var dd = L.dmg > 0 ? L.dmg : 1000;
      // v36 : poids d'urgence (impact proche = plus grave) + seuil de marge douce
      var ti = (L.tImpact > L.pre) ? L.tImpact : L.arrival;
      var w = urgWeight(ti, urg, urgK);
      var nearLim = 2 * rad * bufPx + bufPx * bufPx;
      if (L.homing) {
        hmX.push(L.x); hmY.push(L.y); hmP.push(L.pre); hmL.push(last); hmR.push(rad * rad); hmS.push(L.speedTick);
        hmD.push(dd * 1.3 * w); hmN.push(nearLim);
      } else {
        st.push(L.x - L.vx * L.pre, L.y - L.vy * L.pre, L.vx, L.vy, L.pre, last, rad * rad, nearLim);
        stD.push(dd * w);
      }
    }
    var zs = col.zones;
    for (i = 0; i < zs.length; i++) {
      var Z = zs[i];
      zones.push(Z.x, Z.y, Z.t0, Z.t1, (Z.r + ownRad) * (Z.r + ownRad));
      // v52b : origine de la volee (NaN si la zone n'en a pas)
      _mVX.push(typeof Z.sx === "number" ? Z.sx : NaN);
      _mVY.push(typeof Z.sy === "number" ? Z.sy : NaN);
      var zdps = Z.dps > 0 ? Z.dps : 0;
      // v36 : urgence pour les tirs/zones reels, pas pour la zone ennemie (deja douce)
      if (zdps > 0 && Z.kind !== "enemy") zdps *= urgWeight(Z.t0, urg, urgK);
      zD.push(zdps);
      if (Z.t1 > maxT) maxT = Z.t1;
    }
    if (maxT > H) maxT = H;
    var fs = col.fans || [];
    for (i = 0; i < fs.length; i++) {
      var F = fs[i];
      var fo = _mFanPool[i] || (_mFanPool[i] = { ax: 0, ay: 0, cx: 0, cy: 0, ch: 0, sh: 0, lim: 0, w: 0, ticks: 0, evx: 0, evy: 0 });
      fo.ax = F.ax; fo.ay = F.ay; fo.cx = F.cx; fo.cy = F.cy; fo.ch = Math.cos(F.half); fo.sh = Math.sin(F.half); fo.lim = F.range + ownRad;
      // v51 : poids par tick dans le cone (eventail serre Pam) + duree de la rafale + vitesse de l'ennemi
      fo.w = F.w > 0 ? F.w : 0; fo.ticks = F.ticks > 0 ? Math.min(H, F.ticks) : H;
      fo.evx = F.evx || 0; fo.evy = F.evy || 0;
      if (fo.ticks > maxT) maxT = fo.ticks;
      fans.push(fo);
    }
    // v50 : ennemis (exposition de la sortie + priorite par brawler)
    var ens = col.enemies || [];
    for (i = 0; i < ens.length && i < 12; i++) {
      var EN = ens[i];
      if (!EN || typeof EN.x !== "number") continue;
      var ecl = EN.eclass || E.enemyClassOf(EN);
      var etp = ecl === "tank" ? 1 : (ecl === "short" ? 2 : (ecl === "assassin" ? 3 : (ecl === "sniper" ? 4 : 0)));
      var ew0 = etp === 1 ? dt("tankExpW", 0.24) : (etp === 2 ? dt("shortExpW", 0.14) : (etp === 3 ? dt("assassinExpW", 0.16) : (etp === 4 ? dt("sniperExpW", 0.05) : dt("enemyExpW", 0.08))));
      var ehpf = (EN.hpFrac != null && EN.hpFrac >= 0) ? EN.hpFrac : 1;
      _mEX.push(EN.x); _mEY.push(EN.y); _mEW.push(ew0 * (0.5 + 0.5 * ehpf)); _mER.push(EN.br > 0 ? EN.br : 40); _mET.push(etp);
      _mEVX.push(EN.evx || 0); _mEVY.push(EN.evy || 0);
    }
    var apex = null;
    if (fs.length) {
      var axs = 0, ays = 0;
      for (i = 0; i < fs.length; i++) { axs += fs[i].ax; ays += fs[i].ay; }
      apex = [axs / fs.length, ays / fs.length];
    }
    var errPx = dt("modelErrPx", 10);
    var errClear = 2 * ownRad * errPx + errPx * errPx;
    if (!_model) _model = { maxT: 0, latTicks: 1, st: st, stD: stD, hmX: hmX, hmY: hmY, hmP: hmP, hmL: hmL, hmR: hmR, hmS: hmS, hmD: hmD, zones: zones, zD: zD, volX: _mVX, volY: _mVY, fans: fans, apex: null, enX: _mEX, enY: _mEY, enW: _mEW, enR: _mER, enT: _mET, enVX: _mEVX, enVY: _mEVY, errClear: 0 };
    _model.maxT = maxT; _model.apex = apex; _model.errClear = errClear;
    _model.latTicks = latB;
    _mCol = col; _mRad = ownRad; _mOx = ox; _mOy = oy; _mStep = step; _mLat = latB;
    return _model;
  }

  // v34 : quad() ne cree plus de tableau : resultat dans _qHits / _qMin, retourne true si l'intervalle est valide.
  var _qHits = 0, _qMin = 0;
  function quad(a, b, c, t0, t1, R) {
    if (t0 > t1) return false;
    var hits = 0, minQ = 1e18;
    if (a < 1e-12) {
      if (c < 0) hits = t1 - t0 + 1;
      minQ = c;
    } else {
      var disc = b * b - 4 * a * c;
      if (disc > 0) {
        var sq = Math.sqrt(disc), r1 = (-b - sq) / (2 * a), r2 = (-b + sq) / (2 * a);
        var lo = Math.max(t0, Math.floor(r1) + 1);
        var hi = Math.min(t1, Math.ceil(r2) - 1);
        if (hi >= lo) hits = hi - lo + 1;
      }
      var tv = -b / (2 * a);
      if (tv < t0) tv = t0; else if (tv > t1) tv = t1;
      var tt = Math.floor(tv); if (tt < t0) tt = t0; else if (tt > t1) tt = t1;
      var q = (a * tt + b) * tt + c; if (q < minQ) minQ = q;
      tt = Math.ceil(tv); if (tt < t0) tt = t0; else if (tt > t1) tt = t1;
      q = (a * tt + b) * tt + c; if (q < minQ) minQ = q;
      tt = t0; q = (a * tt + b) * tt + c; if (q < minQ) minQ = q;
      tt = t1; q = (a * tt + b) * tt + c; if (q < minQ) minQ = q;
    }
    _qHits = hits; _qMin = minQ;
    return true;
  }

  // v50 : ligne de vue grossiere et ouverture du terrain a la destination (cul-de-sac / bord de mur)
  function mapBlockedLine(flat, tx, ty, x0, y0, x1, y1) {
    if (!flat) return false;
    var dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < 1) return false;
    var n = Math.ceil(len / 60); if (n > 12) n = 12;
    for (var i = 1; i < n; i++) {
      var t = i / n;
      var ix = Math.floor((x0 + dx * t) / TILE), iy = Math.floor((y0 + dy * t) / TILE);
      if (ix < 0 || iy < 0 || ix >= tx || iy >= ty) continue;
      if (flat[ix * ty + iy]) return true;
    }
    return false;
  }
  function openDirsAt(flat, tx, ty, x, y, r, stepD, limit) {
    if (!flat) return 8;
    var open = 0;
    for (var k = 0; k < 8; k++) {
      var a = k * 0.7853981633974483, c = Math.cos(a), s = Math.sin(a);
      var okD = false;
      for (var d = stepD; d <= limit; d += stepD) {
        if (wallAt(flat, tx, ty, x + c * d, y + s * d, r)) break;
        okD = true;
      }
      if (okD) open++;
    }
    return open;
  }

  // Simulation d'une direction : { wall, hits (ticks-impacts), coneT (ticks dans le cône), clear (marge²),
  //   dmg (dégâts attendus) }
  // v34 : ecrit dans un objet reutilise _simOut (lire les champs tout de suite, pas de conservation).
  // map = table plate (getFlat) ou null.
  var _simOut = { wall: 0, hits: 0, coneT: 0, clear: 0, dmg: 0, endX: 0, endY: 0, open: 8 };
  // v36 : tampons reutilises pour les tetes chercheuses (plus de slice/tableaux par appel)
  var _simHX = new Float64Array(E.MAXT), _simHY = new Float64Array(E.MAXT), _simHT = new Int32Array(E.MAXT), _simHN = new Float64Array(E.MAXT);
  function simulate(model, map, ownX, ownY, ownRad, step, dirRad, move, opts) {
    var ux = Math.cos(dirRad), uy = Math.sin(dirRad);
    var vx = ux * step, vy = uy * step;
    var maxT = model.maxT, hits = 0, coneT = 0, wall = 0, minM = 1e18, dmg = 0;
    var i, t;
    var bufW = dt("bufferW", 0.30);
    // v52b : latence du crochet (duree entre la direction calculee et le deplacement reel) :
    // le joueur reste sur sa position pendant lat ticks (controles plus bas), puis bouge avec
    // lat-1 ticks de retard sur les menaces (fenetres de temps decalees de +latAdj).
    var lat = model.latTicks;
    var latAdj = lat > 1 ? lat - 1 : 0;
    var st = model.st, nS = st.length / 8;
    var zs0 = model.zones, nZ0 = zs0.length / 5;
    if (latAdj > 0) {
      // phase immobile : t = 1..latAdj, le joueur est encore sur sa position de depart
      var eMax = latAdj < maxT ? latAdj : maxT;
      for (i = 0; i < nS; i++) {
        var oE = i * 8, t1E = st[oE + 5];
        if (t1E > eMax) t1E = eMax;
        for (var te = 1; te <= t1E; te++) {
          var exP = st[oE] + st[oE + 2] * te - ownX, eyP = st[oE + 1] + st[oE + 3] * te - ownY;
          if (exP * exP + eyP * eyP < st[oE + 6]) { hits++; dmg += model.stD[i]; }
        }
      }
      for (i = 0; i < nZ0; i++) {
        var oE2 = i * 5;
        var zex = ownX - zs0[oE2], zey = ownY - zs0[oE2 + 1];
        if (zex * zex + zey * zey <= zs0[oE2 + 4]) {
          var zLo = zs0[oE2 + 2], zHi = zs0[oE2 + 3];
          if (zLo < 1) zLo = 1;
          if (zHi > eMax) zHi = eMax;
          if (zHi >= zLo) { var zCnt = zHi - zLo + 1; hits += zCnt; dmg += model.zD[i] * zCnt; }
        }
      }
    }
    for (i = 0; i < nS; i++) {
      var o = i * 8;
      var t0 = st[o + 4] - latAdj, t1 = st[o + 5] - latAdj;
      if (t0 < 1) t0 = 1;
      if (t1 > maxT) t1 = maxT;
      if (t0 > t1) continue;
      var ax = ownX - vx - st[o], ay = ownY - vy - st[o + 1];
      var bx = vx - st[o + 2], by = vy - st[o + 3];
      var a = bx * bx + by * by;
      var b = 2 * (ax * bx + ay * by);
      var c = ax * ax + ay * ay - st[o + 6];
      if (quad(a, b, c, t0, t1, 0)) {
        if (_qHits > 0) { hits += _qHits; dmg += model.stD[i] * _qHits; }
        if (_qMin < minM) minM = _qMin;
        // v36 : frolement d'un projectile : penalite douce (marge de securite), favorise le passage au large
        if (_qMin > 0) {
          var nl = st[o + 7];
          if (nl > 0 && _qMin < nl) dmg += model.stD[i] * bufW * (nl - _qMin) / nl;
        }
      }
    }
    var zs = model.zones, nZ = zs.length / 5;
    for (i = 0; i < nZ; i++) {
      var zo = i * 5;
      var zt0 = zs[zo + 2] - latAdj, zt1 = zs[zo + 3] - latAdj;
      if (zt0 < 1) zt0 = 1;
      if (zt1 > maxT) zt1 = maxT;
      if (zt0 > zt1) continue;
      var zax = ownX - vx - zs[zo], zay = ownY - vy - zs[zo + 1];
      var za = step * step;
      var zb = 2 * (zax * vx + zay * vy);
      var zc = zax * zax + zay * zay - zs[zo + 4];
      if (quad(za, zb, zc, zt0, zt1, 0)) {
        if (_qHits > 0) { hits += _qHits; dmg += model.zD[i] * _qHits; }
        if (_qMin < minM) minM = _qMin;
      }
    }
    var nH = model.hmX.length, nF = model.fans.length;
    if (nH > E.MAXT) nH = E.MAXT;
    var hx = _simHX, hy = _simHY, hmT = _simHT, hmN = _simHN;
    for (i = 0; i < nH; i++) { hx[i] = model.hmX[i]; hy[i] = model.hmY[i]; hmT[i] = 0; hmN[i] = 1e18; }
    var px = ownX, py = ownY, tx = map ? mapCache.tx : 0, ty = map ? mapCache.ty : 0, flat = map;
    for (t = 1; t <= maxT; t++) {
      if (t > 1) { px += vx; py += vy; }
      if (!wall && flat && wallAt(flat, tx, ty, px, py, ownRad)) wall = t;
      var tl = t + latAdj;
      for (i = 0; i < nH; i++) {
        if (tl < model.hmP[i] || tl > model.hmL[i]) continue;
        if (tl > model.hmP[i]) {
          var ax2 = px - hx[i], ay2 = py - hy[i], al = Math.sqrt(ax2 * ax2 + ay2 * ay2) || 1;
          hx[i] += ax2 / al * model.hmS[i]; hy[i] += ay2 / al * model.hmS[i];
        }
        var ddx = px - hx[i], ddy = py - hy[i];
        var mm = ddx * ddx + ddy * ddy - model.hmR[i];
        if (mm < 0) { hits++; hmT[i]++; }
        if (mm < hmN[i]) hmN[i] = mm;
        if (mm < minM) minM = mm;
      }
      for (i = 0; i < nF; i++) {
        var F = model.fans[i];
        if (tl > F.ticks) continue;
        // v51 : l'eventail suit le deplacement de l'ennemi pendant la rafale (Pam)
        var fAx = F.ax + F.evx * TICK * tl, fAy = F.ay + F.evy * TICK * tl;
        var fx = px - fAx, fy = py - fAy;
        var fd2 = fx * fx + fy * fy;
        if (fd2 > F.lim * F.lim) continue;
        var fd = Math.sqrt(fd2) || 1e-6;
        if (fx * F.cx + fy * F.cy >= F.ch * fd - F.sh * ownRad) { coneT++; dmg += F.w; }
      }
    }
    if (nH) {
      for (i = 0; i < nH; i++) {
        if (hmT[i] > 0) dmg += model.hmD[i] * hmT[i];
        else if (hmN[i] > 0 && hmN[i] < model.hmN[i]) dmg += model.hmD[i] * bufW * (model.hmN[i] - hmN[i]) / model.hmN[i];
      }
    }
    if (wall) dmg += 1e6 + wall * 1000;
    var mvT = wall ? wall - 1 : maxT - 1;
    if (mvT < 1) mvT = 1;
    var ex = ownX + vx * mvT, ey = ownY + vy * mvT;
    // v50 : evaluation de la destination : place / cul-de-sac / bord de mur
    var openN = 8;
    if (map && !wall && mapCache.hasWall) {
      openN = openDirsAt(flat, tx, ty, ex, ey, ownRad, 45, 135);
      if (openN <= 2) dmg += dt("deadEndPen", 120) * (3 - openN) / 3;
      else if (openN <= 4) dmg += dt("deadEndPen", 120) * 0.25 * (5 - openN) / 3;
      for (var qd = 0; qd < 8; qd++) {
        var qa = qd * 0.7853981633974483;
        if (wallAt(flat, tx, ty, ex + Math.cos(qa) * (ownRad + 18), ey + Math.sin(qa) * (ownRad + 18), ownRad)) { dmg += dt("wallHugPen", 35); break; }
      }
    } else if (map && wall && wall <= 3) {
      openN = 0;
    }
    // v52b : ne pas esquiver vers Nani (origine de la volee convergente) : penalite de rapprochement
    var nVZ = model.zones.length / 5;
    var naniW = dt("naniApproachW", 4.0);
    for (i = 0; i < nVZ; i++) {
      var vox = model.volX[i];
      if (vox !== vox) continue; // NaN : pas une volee
      var voy = model.volY[i];
      var vCur = Math.hypot(ownX - vox, ownY - voy), vDest = Math.hypot(ex - vox, ey - voy);
      if (vDest < vCur) {
        // v52b : interdire la direction vers Nani quand une volee converge (sauf si tout rapproche)
        if (vDest < vCur - dt("naniApproachMin", 15)) dmg += dt("naniApproachHard", 5e6);
        else dmg += naniW * (vCur - vDest);
      }
    }
    // v50 : exposition a la sortie : ne pas esquiver vers un tank/shotgun/assassin ni a decouvert face a un sniper
    // v51 : ennemi predit a la fin de la simulation (deplacement pendant la rafale) + jamais se rapprocher
    var nEn = model.enX.length;
    if (nEn > 0) {
    var velTau = dt("enemyVelTau", 0.6) * TICK * maxT;
    var appW = dt("approachW", 0.8) * 10;
    var noApproach = !!(opts && opts.noApproach);
    for (i = 0; i < nEn; i++) {
      var enPx = model.enX[i] + model.enVX[i] * velTau, enPy = model.enY[i] + model.enVY[i] * velTau;
      var edx = ex - enPx, edy = ey - enPy;
      var ed2 = edx * edx + edy * edy;
      var etp = model.enT[i];
      // v51 : contrainte de non-rapprochement (une esquive ne doit pas coller a l'ennemi)
      if (!noApproach) {
        var cdx = ownX - enPx, cdy = ownY - enPy;
        var curD2 = cdx * cdx + cdy * cdy;
        if (ed2 < curD2) dmg += appW * (Math.sqrt(curD2) - Math.sqrt(ed2)) * model.enW[i];
      }
      if (etp === 4) {
        if (ed2 < 2900 * 2900) {
          var losB = map ? mapBlockedLine(flat, tx, ty, ex, ey, model.enX[i], model.enY[i]) : false;
          if (!losB) dmg += model.enW[i] * 500 * Math.max(0, 1 - Math.sqrt(ed2) / 2900);
        }
        continue;
      }
      var safeR = model.enR[i] + ownRad + (etp === 1 ? dt("tankSafe", 320) : (etp === 2 ? dt("shortSafe", 240) : (etp === 3 ? dt("assassinSafe", 260) : dt("enemySafe", 70))));
      if (ed2 < safeR * safeR) {
        var sfE = (safeR - Math.sqrt(ed2)) / safeR;
        dmg += model.enW[i] * 900 * sfE * sfE;
      }
    }
    }
    if (move) {
      if (move.goal) {
        var g0 = Math.hypot(ownX - move.goal[0], ownY - move.goal[1]);
        var g1 = Math.hypot(ex - move.goal[0], ey - move.goal[1]);
        var wgt = move.weight > 0 ? move.weight : 0.15;
        dmg += wgt * (g1 - g0);
      }
      if (move.near) {
        for (var ni = 0; ni < move.near.length; ni++) {
          var NR = move.near[ni];
          var dn = Math.hypot(ex - NR.x, ey - NR.y);
          if (dn < NR.r) { var sf = NR.r - dn; dmg += (NR.pen > 0 ? NR.pen : 500) * sf * sf / NR.r; }
        }
      }
      // v50 : penalite de changement de plan (ne pas annuler un bon placement sans necessite)
      if (move.ang != null && isFinite(move.ang) && move.noPlanPen !== true) {
        var dirDeg2 = dirRad * R2D;
        var pcd = Math.abs(((dirDeg2 - move.ang + 540) % 360) - 180);
        if (pcd > 8) {
          var pcp = dt("planChangePen", 45) * pcd / 180;
          var pcm = dt("planChangeMax", 90);
          if (pcp > pcm) pcp = pcm;
          dmg += pcp;
        }
      }
    }
    _simOut.wall = wall; _simOut.hits = hits; _simOut.coneT = coneT; _simOut.clear = minM; _simOut.dmg = dmg;
    _simOut.endX = ex; _simOut.endY = ey; _simOut.open = openN;
    return _simOut;
  }

  // Score unique (plus petit = meilleur). v50 : ordre de `candidateCompare`
  //  1. aucun coup > n'importe quel coup (hits x 1e6)
  //  2. sans issue : le moins de coups puis les degats
  //  3. marge au-dela de l'erreur du modele (bonus) puis cout (frolement, cone, trajet, plan, exposition)
  // Sans champ dmg (anciens tests v20), on retombe sur l'ordre v20 (mur, impacts, cone, marge).
  function scoreOf(a) {
    if (a.dmg != null) {
      var s = a.hits * 1000000 + a.dmg + a.coneT * 0.1;
      if (a.clear >= dt("errClear", 900)) s -= dt("marginBonus", 20);
      return s - a.clear * 1e-9;
    }
    return (a.wall ? 1e9 : 0) + a.hits * 1000 + a.coneT * 0.1 - a.clear * 1e-9;
  }
  function better(a, b) {
    return scoreOf(a) < scoreOf(b) - 1e-9;
  }

  // Directions candidates : grille 21, axe d'éventail, perpendiculaires, bords du cône, fuite.
  // v36 : candidates reutilises (pas de tableau/objet par appel) + directions de couloir entre projectiles.
  var _candSeen = new Int32Array(36002), _candEpoch = 1;
  function _candAdd(out, a, refAng, maxAng) {
    a = ((a % 360) + 360) % 360;
    var diff = ((a - refAng + 540) % 360) - 180;
    if (Math.abs(diff) > maxAng) return;
    var k = Math.round(a * 10);
    if (k < 0) k = 0; else if (k > 36000) k = 36000;
    if (_candSeen[k] === _candEpoch) return;
    _candSeen[k] = _candEpoch;
    out.push(a);
  }
  function fillCandidates(out, col, refAng, cfg, ox, oy, move, prevAng) {
    out.length = 0;
    _candEpoch++;
    if (_candEpoch > 2000000000) { _candSeen = new Int32Array(36002); _candEpoch = 1; }
    var maxAng = cfg && cfg.maxAngle != null ? cfg.maxAngle : 360;
    var hasPos = ox != null && oy != null;
    _candAdd(out, refAng, refAng, maxAng);
    for (var d = 0; d < 21; d++) _candAdd(out, d * 360 / 21, refAng, maxAng);
    var fans = col.fans || [], axs = 0, ays = 0;
    for (var fa = 0; fa < fans.length; fa++) { axs += fans[fa].ax; ays += fans[fa].ay; }
    for (var f = 0; f < fans.length; f++) {
      var F = fans[f], axis = F.axis, half = F.span / 2;
      _candAdd(out, axis + 90, refAng, maxAng); _candAdd(out, axis - 90, refAng, maxAng);
      _candAdd(out, axis + 180, refAng, maxAng); _candAdd(out, axis, refAng, maxAng);
      _candAdd(out, axis + half + 8, refAng, maxAng); _candAdd(out, axis - half - 8, refAng, maxAng);
      _candAdd(out, axis + half * 0.5 + 8, refAng, maxAng); _candAdd(out, axis - half * 0.5 - 8, refAng, maxAng);
      // v51 : sorties plus larges de l'eventail (marge de securite + arc de securite)
      var halfDeg = half + dt("fanMarginDeg", 5), escDeg = dt("fanEscDeg", 22);
      _candAdd(out, axis + halfDeg + escDeg, refAng, maxAng); _candAdd(out, axis - halfDeg - escDeg, refAng, maxAng);
      _candAdd(out, axis + halfDeg + escDeg * 2, refAng, maxAng); _candAdd(out, axis - halfDeg - escDeg * 2, refAng, maxAng);
      if (hasPos) {
        var toA = Math.atan2(F.ay - oy, F.ax - ox) * R2D;
        _candAdd(out, toA + 90, refAng, maxAng); _candAdd(out, toA - 90, refAng, maxAng);
        _candAdd(out, toA, refAng, maxAng);
      }
    }
    if (hasPos && fans.length) {
      // fuite : à l'opposé du centre des tireurs
      _candAdd(out, Math.atan2(oy - ays / fans.length, ox - axs / fans.length) * R2D, refAng, maxAng);
    }
    // v22 : directions candidates de l'Auto Move (direction desiree + ecarts)
    if (move && move.cands) {
      for (var mc = 0; mc < move.cands.length; mc++) _candAdd(out, move.cands[mc], refAng, maxAng);
    }
    // v36 : directions qui passent entre les projectiles (cote de chaque trajectoire + couloir median)
    var items = col.items || [];
    if (hasPos && items.length) {
      var gapN = 0, maxGap = dt("gapCands", 12);
      for (var ti2 = 0; ti2 < items.length && gapN < maxGap; ti2++) {
        var L2 = items[ti2];
        if (!L2 || L2.homing) continue;
        var hd = typeof L2.heading === "number" ? L2.heading * R2D : Math.atan2(L2.vy, L2.vx) * R2D;
        _candAdd(out, hd + 90, refAng, maxAng); _candAdd(out, hd - 90, refAng, maxAng); gapN += 2;
        if (L2.cx != null && L2.sy != null) {
          var prx = L2.x - ox, pry = L2.y - oy;
          var al2 = prx * L2.cx + pry * L2.sy;
          var cpx = L2.x + L2.cx * al2, cpy = L2.y + L2.sy * al2;
          if (Math.hypot(cpx - ox, cpy - oy) < 220) {
            _candAdd(out, Math.atan2(cpy - oy, cpx - ox) * R2D, refAng, maxAng); gapN++;
          }
        }
      }
      var lim = items.length < 6 ? items.length : 6;
      for (var ga = 0; ga < lim && gapN < maxGap; ga++) {
        var A2 = items[ga]; if (!A2 || A2.homing) continue;
        for (var gb = ga + 1; gb < lim && gapN < maxGap; gb++) {
          var B2 = items[gb]; if (!B2 || B2.homing) continue;
          var mdx = (A2.x + B2.x) * 0.5 - ox, mdy = (A2.y + B2.y) * 0.5 - oy;
          if (mdx * mdx + mdy * mdy < 160 * 160) continue;
          _candAdd(out, Math.atan2(mdy, mdx) * R2D, refAng, maxAng); gapN++;
        }
      }
    }
    // v50 : sorties par rapport aux ennemis (fuir un tank, strafer un assassin) et aux zones au sol
    if (hasPos) {
      var ensC = col.enemies || [];
      for (var eec = 0; eec < ensC.length && eec < 4; eec++) {
        var ENC = ensC[eec];
        if (!ENC || typeof ENC.x !== "number") continue;
        var aE = Math.atan2(oy - ENC.y, ox - ENC.x) * R2D;
        _candAdd(out, aE, refAng, maxAng);
        _candAdd(out, aE + 35, refAng, maxAng); _candAdd(out, aE - 35, refAng, maxAng);
        var eclC = ENC.eclass || E.enemyClassOf(ENC);
        if (eclC === "tank" || eclC === "short" || eclC === "assassin") {
          _candAdd(out, aE + 90, refAng, maxAng); _candAdd(out, aE - 90, refAng, maxAng);
          if (eclC === "assassin") { _candAdd(out, aE + 135, refAng, maxAng); _candAdd(out, aE - 135, refAng, maxAng); }
        }
      }
      var zsC = col.zones || [];
      for (var zc2 = 0; zc2 < zsC.length && zc2 < 12; zc2++) {
        var ZC = zsC[zc2];
        if (!ZC || ZC.kind === "enemy" || !(ZC.dps > 0)) continue;
        if (Math.hypot(ZC.x - ox, ZC.y - oy) > ZC.r + 260) continue;
        var aZ = Math.atan2(oy - ZC.y, ox - ZC.x) * R2D;
        _candAdd(out, aZ, refAng, maxAng);
        _candAdd(out, aZ + 50, refAng, maxAng); _candAdd(out, aZ - 50, refAng, maxAng);
        // v51 : Nani fin de rafale : sortir perpendiculairement a la zone de convergence
        // v52b : perpendiculaire a l'axe Nani -> joueur (origine de la volee), avec marges
        if (ZC.kind === "converge") {
          var axN = (typeof ZC.sx === "number" && typeof ZC.sy === "number") ? Math.atan2(oy - ZC.sy, ox - ZC.sx) * R2D : aZ;
          _candAdd(out, axN + 90, refAng, maxAng); _candAdd(out, axN - 90, refAng, maxAng);
          _candAdd(out, axN + 72, refAng, maxAng); _candAdd(out, axN - 72, refAng, maxAng);
          _candAdd(out, axN + 108, refAng, maxAng); _candAdd(out, axN - 108, refAng, maxAng);
        }
      }
      if (move && move.goal) _candAdd(out, Math.atan2(move.goal[1] - oy, move.goal[0] - ox) * R2D, refAng, maxAng);
    }
    if (prevAng != null) _candAdd(out, prevAng, refAng, maxAng);
    return out;
  }
  function candidates(col, refAng, cfg, ownPos, move) {
    return fillCandidates([], col, refAng, cfg, ownPos ? ownPos[0] : null, ownPos ? ownPos[1] : null, move, null);
  }

  // Meilleures directions : grossières, balayage fin, polissage. Retourne [{a, e, diff}] trié (meilleur d'abord).
  // v34 : resultat garde pour l'image (memes col, position, pas, angle de reference, move) : Anode et Velocity
  // partagent le meme calcul ; e est un instantane {wall, hits, coneT, clear, dmg}.
  var _bdCol = null, _bdOx = -1, _bdOy = -1, _bdRad = -1, _bdStep = -1, _bdRef = -1, _bdN = 0, _bdMax = -1, _bdMove = null, _bdCfg = -1, _bdPrev = null, _bdT = 0, _bdRes = null;
  var _bdSeen = new Int32Array(36001), _bdEpoch = 1;
  var _candOut = [], _eaPool = [], _eaN = 0, _resA = [], _resB = [], _resFlip = false;
  var _bCtx = { model: null, map: null, ox: 0, oy: 0, orad: 0, step: 0, refAng: 0, maxAng: 360, move: null };
  function _bdAddTest(a) {
    a = ((a % 360) + 360) % 360;
    var diffR = ((a - _bCtx.refAng + 540) % 360) - 180;
    if (Math.abs(diffR) > _bCtx.maxAng) return;
    var key = Math.round(a * 100);
    if (key < 0) key = 0; else if (key > 36000) key = 36000;
    if (_bdSeen[key] === _bdEpoch) return;
    _bdSeen[key] = _bdEpoch;
    var e = simulate(_bCtx.model, _bCtx.map, _bCtx.ox, _bCtx.oy, _bCtx.orad, _bCtx.step, a * D2R, _bCtx.move);
    var idx = _eaN++;
    var item = _eaPool[idx];
    if (!item) item = _eaPool[idx] = { a: 0, e: { wall: 0, hits: 0, coneT: 0, clear: 0, dmg: 0, endX: 0, endY: 0, open: 8 }, diff: 0 };
    item.a = a; item.diff = Math.abs(diffR);
    var ie = item.e; ie.wall = e.wall; ie.hits = e.hits; ie.coneT = e.coneT; ie.clear = e.clear; ie.dmg = e.dmg; ie.endX = e.endX; ie.endY = e.endY; ie.open = e.open;
  }
  function _bdItemBetter(p, q) {
    if (better(p.e, q.e)) return true;
    if (better(q.e, p.e)) return false;
    return p.diff < q.diff;
  }
  function _bdBest(skip) {
    var b = null;
    for (var k = 0; k < _eaN; k++) {
      var it = _eaPool[k];
      if (it === skip) continue;
      if (b === null || _bdItemBetter(it, b)) b = it;
    }
    return b;
  }
  function bestDirs(col, grid, ox, oy, orad, step, refAng, cfg, maxN, move, prevAng) {
    var nowB = Date.now(), maxAng = cfg && cfg.maxAngle != null ? cfg.maxAngle : 360;
    if (prevAng === undefined) prevAng = null;
    if (_bdRes && col === _bdCol && ox === _bdOx && oy === _bdOy && orad === _bdRad && step === _bdStep && refAng === _bdRef && maxN === _bdN && move === _bdMove && maxAng === _bdCfg && prevAng === _bdPrev && nowB - _bdT <= 8) return _bdRes;
    var model = buildModel(col, orad, ox, oy, step);
    var map = (grid && typeof Uint8Array !== "undefined" && grid instanceof Uint8Array) ? grid : getFlat(grid);
    fillCandidates(_candOut, col, refAng, cfg, ox, oy, move, prevAng);
    _bdEpoch++;
    if (_bdEpoch > 2000000000) { _bdSeen = new Int32Array(36001); _bdEpoch = 1; }
    _eaN = 0;
    _bCtx.model = model; _bCtx.map = map; _bCtx.ox = ox; _bCtx.oy = oy; _bCtx.orad = orad;
    _bCtx.step = step; _bCtx.refAng = refAng; _bCtx.maxAng = maxAng; _bCtx.move = move;
    var i, st;
    for (i = 0; i < _candOut.length; i++) _bdAddTest(_candOut[i]);
    var top1 = _bdBest(null), top2 = _bdBest(top1);
    if (top1) {
      for (st = -4; st <= 4; st++) if (st) _bdAddTest(top1.a + st * 2);
      if (top2 && Math.abs(((top2.a - top1.a + 540) % 360) - 180) > 4) {
        for (st = -2; st <= 2; st++) if (st) _bdAddTest(top2.a + st * 2);
      }
    }
    if (model.apex) {
      var fle = ((Math.atan2(oy - model.apex[1], ox - model.apex[0]) * 180 / Math.PI) % 360 + 360) % 360;
      for (st = -6; st <= 6; st++) if (st) _bdAddTest(fle + st * 2);
    }
    var bn = _bdBest(null);
    if (bn) { _bdAddTest(bn.a - 1.5); _bdAddTest(bn.a + 1.5); }
    // v36 : tri par insertion dans un tampon reutilise (double tampon pour l'API cache)
    _resFlip = !_resFlip;
    var res = _resFlip ? _resB : _resA;
    var lim = maxN > 0 ? maxN : 32;
    var cnt = 0;
    for (i = 0; i < _eaN; i++) {
      var it = _eaPool[i];
      var lo = 0, hi = cnt;
      while (lo < hi) {
        var mid = (lo + hi) >> 1;
        if (_bdItemBetter(it, res[mid])) hi = mid; else lo = mid + 1;
      }
      if (lo >= lim) continue;
      var end = cnt < lim ? cnt : lim - 1;
      for (var j = end; j > lo; j--) res[j] = res[j - 1];
      res[lo] = it;
      if (cnt < lim) cnt++;
    }
    res.length = cnt;
    // v36 : hysteresis de direction : on garde la direction precedente si le gain est < switchGain
    if (prevAng != null && cnt > 0) {
      var preItem = null;
      for (i = 0; i < cnt; i++) {
        var ad = Math.abs(((res[i].a - prevAng + 540) % 360) - 180);
        if (ad < 1.5) { preItem = res[i]; break; }
      }
      if (preItem && preItem !== res[0]) {
        var best0 = res[0];
        var sp = scoreOf(preItem.e), sb = scoreOf(best0.e);
        var angDiff = Math.abs(((best0.a - preItem.a + 540) % 360) - 180);
        var gain = dt("switchGain", 0.15), minDeg = dt("switchMinDeg", 6);
        var stay = false;
        if (angDiff < minDeg) stay = true;
        else if (preItem.e.wall && best0.e.wall) stay = true;
        else if (!preItem.e.wall) {
          if (sp <= 0.0001) stay = true;
          else if (sb > sp * (1 - gain) - 1e-6) stay = true;
        }
        if (stay) {
          var pi = -1;
          for (i = 1; i < cnt; i++) if (res[i] === preItem) { pi = i; break; }
          if (pi > 0) {
            for (i = pi; i > 0; i--) res[i] = res[i - 1];
            res[0] = preItem;
          }
        }
      }
    }
    _bdCol = col; _bdOx = ox; _bdOy = oy; _bdRad = orad; _bdStep = step; _bdRef = refAng; _bdN = maxN; _bdMax = maxAng; _bdMove = move; _bdCfg = maxAng; _bdPrev = prevAng; _bdT = nowB; _bdRes = res;
    return res;
  }

  // Vrai si la trajectoire partant de (ox,oy) dans angRad touche un mur avant ticks ticks (Auto Move).
  function dirBlocked(grid, ox, oy, orad, step, angRad, ticks) {
    var map = getFlat(grid);
    if (!map) return false;
    var ux = Math.cos(angRad), uy = Math.sin(angRad);
    for (var t = 1; t <= ticks; t++) {
      if (wallAt(map, mapCache.tx, mapCache.ty, ox + ux * step * t, oy + uy * step * t, orad)) return true;
    }
    return false;
  }

  return { buildModel: buildModel, simulate: simulate, better: better,
    candidates: candidates, bestDirs: bestDirs, getFlat: getFlat, dirBlocked: dirBlocked };
})();

// ===== Velocity (JS) : candidats v20 + affinage fin + Auto Move =====
var __VELOCITY = (function () {
  var E = __VB_ENG, TICK = E.TICK, H = E.H, D2R = E.D2R;
  var P = __VB_PLAN;
  var SAFE_OPTS = { noApproach: true }; // v51 : verification du plan sans la penalite de rapprochement

  // v52b : axe Nani -> joueur depuis l'origine de la volee convergente, sinon ennemi le plus proche.
  function volleyAxis(col, ox, oy) {
    var zs = col && col.zones;
    if (!zs) return null;
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i];
      if (z && z.kind === "converge" && typeof z.sx === "number" && typeof z.sy === "number") {
        return Math.atan2(oy - z.sy, ox - z.sx) * 180 / Math.PI;
      }
    }
    return null;
  }
  function nearestEnemyAxis(col, ox, oy) {
    var ens = col && col.enemies, best = null, bd = 1e18;
    if (ens) {
      for (var i = 0; i < ens.length; i++) {
        var e = ens[i]; if (!e || typeof e.x !== "number") continue;
        var d = Math.hypot(e.x - ox, e.y - oy); if (d < bd) { bd = d; best = e; }
      }
    }
    if (!best) return null;
    return Math.atan2(oy - best.y, ox - best.x) * 180 / Math.PI;
  }
  // perpendiculaire a l'axe (cote choisi a l'oppose de la direction precedente : changer de cote apres un coup)
  function lateralSide(state, axis, now, grid, ox, oy, step) {
    var a1 = axis + 90, a2 = axis - 90;
    var pk = (state && state.__vbPick && now - state.__vbPick.t <= 1000) ? state.__vbPick.ang : null;
    if (pk == null && state && state.__vbHit && state.__vbHit.prevAng != null) pk = state.__vbHit.prevAng;
    var pick = a1;
    if (pk != null) {
      var d1 = Math.abs(((a1 - pk + 540) % 360) - 180), d2 = Math.abs(((a2 - pk + 540) % 360) - 180);
      pick = d2 > d1 + 1 ? a2 : a1;
    }
    pick = ((pick % 360) + 360) % 360;
    if (grid) {
      var b1 = P.dirBlocked(grid, ox, oy, 40, step, pick * D2R, 5);
      if (b1) {
        var alt = (pick + 180) % 360;
        if (!P.dirBlocked(grid, ox, oy, 40, step, alt * D2R, 5)) pick = alt;
      }
    }
    return pick;
  }
  function markUrgent(state, now, ang, col) {
    if (!state) return;
    state.__vbUrgent = 0;
    var urgent = false;
    if (state.__vbHit && now >= state.__vbHit.t && now <= state.__vbHit.until && now - state.__vbHit.t < 100) urgent = true;
    var zs = col && col.zones;
    if (!urgent && zs) {
      var lim = 10; try { lim = globalThis.__VB_DODGE_TUNE && globalThis.__VB_DODGE_TUNE.urgentTicks || 10; } catch (_) {}
      for (var i = 0; i < zs.length; i++) {
        var z = zs[i];
        if (z && z.kind === "converge" && z.t0 <= lim) { urgent = true; break; }
      }
    }
    if (urgent) { state.__vbUrgent = now; state.__vbUrgentAng = ang; }
  }
  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, colIn, move) {
    try {
      if (!ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var col = colIn || E.collectShared(state, scanMod, ownPos, ownRad, cfg);
      var step = ownSpd * TICK;
      var nowV = Date.now();
      var grid = E.gridOf(state);
      var volley = E.hasVolley(col);
      var hitR = E.hitReact(state, ownPos, nowV);
      // axe de la volee : Nani -> joueur (origine de la volee) ; sinon ennemi le plus proche / dernier axe
      var volAx = volley ? volleyAxis(col, ownPos[0], ownPos[1]) : null;
      if (volAx != null) { if (state) { state.__vbVolAxis = volAx; state.__vbVolT = nowV; } }
      var hitAx = null;
      if (hitR) {
        hitAx = volAx;
        if (hitAx == null && state && typeof state.__vbVolAxis === "number" && nowV - (state.__vbVolT || 0) <= 2500) hitAx = state.__vbVolAxis;
        if (hitAx == null) hitAx = nearestEnemyAxis(col, ownPos[0], ownPos[1]);
      }
      // v52b : coup recu -> sortie laterale forcee tout de suite (meme sans nouvelle vollee visible)
      if (hitR && hitAx != null && !col.items.length && !col.zones.length) {
        var hitDir = lateralSide(state, hitAx, nowV, grid, ownPos[0], ownPos[1], step);
        if (state) {
          var pkH = state.__vbPick || (state.__vbPick = { ang: 0, t: 0 }); pkH.ang = hitDir; pkH.t = nowV;
          markUrgent(state, nowV, hitDir, col);
        }
        return hitDir;
      }
      if (!col.items.length && !col.zones.length) {
        if (state) state.__vbUrgent = 0;
        return move ? move.ang : undefined;
      }
      // v50 : pas de vraie menace -> laisser le plan Auto Move (sauf coup recu en cours)
      if (!E.hasRealThreat(col, ownPos[0], ownPos[1], ownRad)) {
        if (hitR && hitAx != null) {
          var hitDir2 = lateralSide(state, hitAx, nowV, grid, ownPos[0], ownPos[1], step);
          if (state) {
            var pkH2 = state.__vbPick || (state.__vbPick = { ang: 0, t: 0 }); pkH2.ang = hitDir2; pkH2.t = nowV;
            markUrgent(state, nowV, hitDir2, col);
          }
          return hitDir2;
        }
        if (state) state.__vbUrgent = 0;
        return move ? move.ang : undefined;
      }
      // v52 : joueur immobile ou sans plan Auto Move -> direction ferme ; v52b : aussi pour une volee Nani ou un coup recu
      var stillV = E.ownStill(state, ownPos, nowV);
      var firmV = !move || stillV || volley || !!hitR;
      // v50 : position predite du joueur (ping) pour l'anticipation
      var simPos = E.predictOwn(state, ownPos, nowV);
      var sx = simPos[0], sy = simPos[1];
      var refAim = state && state._c2984 != null ? state._c2984 : (state && state._c2991 != null ? state._c2991 : 0);
      // v50 : avec Auto Move, la reference devient la direction du plan (collaboration)
      var refAng = (move && typeof move.ang === "number" && isFinite(move.ang)) ? move.ang : refAim;
      // v52b : sans plan Auto Move, ne pas prendre la visee comme reference : perpendiculaire a l'axe Nani -> joueur
      if (!move && (volAx != null || (hitR && hitAx != null))) {
        var axR = volAx != null ? volAx : hitAx;
        refAng = lateralSide(state, axR, nowV, grid, ownPos[0], ownPos[1], step);
        if (hitR) state.__vbHitAxis = axR;
      }
      var map = P.getFlat(grid);
      var model = P.buildModel(col, ownRad, sx, sy, step);
      // direction de reference evaluee SANS la penalite de plan (vraie securite)
      var cur = P.simulate(model, map, sx, sy, ownRad, step, refAng * D2R, null, SAFE_OPTS);
      var curWall = cur.wall, curDmg = cur.dmg;
      if (!curWall && curDmg <= 0) {
        if (move && !hitR) {
          if (state && state.__vbPick) state.__vbPick.t = 0;
          if (state) markUrgent(state, nowV, move.ang, col);
          return move.ang;
        }
        // v52 : sans plan Auto Move, la direction de visee n'est pas une entree de mouvement :
        // on rend une direction d'esquive ferme pour sortir de la trajectoire.
        if (firmV) {
          var scoredF = P.bestDirs(col, map, sx, sy, ownRad, step, refAng, cfg, 32, null, undefined);
          if (scoredF.length) {
            if (state) {
              var pkF = state.__vbPick || (state.__vbPick = { ang: 0, t: 0 }); pkF.ang = scoredF[0].a; pkF.t = nowV;
              markUrgent(state, nowV, scoredF[0].a, col);
            }
            return scoredF[0].a;
          }
        }
        if (state && state.__vbPick) state.__vbPick.t = 0;
        return undefined; // direction actuelle sans degats attendus
      }
      // v36 : hysteresis avec la direction d'esquive precedente
      var pkV = state && state.__vbPick;
      var tcuV = null; try { tcuV = globalThis.__VB_DODGE_TUNE; } catch (_) {}
      var stickV = (tcuV && tcuV.stickMs > 0) ? tcuV.stickMs : 400;
      if (volley) { var stickL = tcuV && tcuV.naniStickMs > 0 ? tcuV.naniStickMs : 900; if (stickL > stickV) stickV = stickL; }
      // v52b : crochet lent sur impact imminent -> pas d'hysteresis (changement de cote immediat)
      if (hitR && hitR.t === nowV) stickV = 0;
      var prevAngV = (pkV && stickV > 0 && nowV - pkV.t <= stickV && nowV >= pkV.t) ? pkV.ang : undefined;
      var scored = P.bestDirs(col, map, sx, sy, ownRad, step, refAng, cfg, 32, move, prevAngV);
      if (!scored.length) return move ? move.ang : undefined;
      var best = scored[0];
      if (best.diff < 6) {
        // v52 : la direction de reference est dangereuse ou dans un mur -> sortie ferme
        if (curWall || curDmg > 0 || firmV) {
          if (state) {
            var pkB = state.__vbPick || (state.__vbPick = { ang: 0, t: 0 }); pkB.ang = best.a; pkB.t = nowV;
            markUrgent(state, nowV, best.a, col);
          }
          return best.a; // sortir d'un mur / d'une zone / petite correction
        }
        return move ? move.ang : undefined;
      }
      if (state) {
        var pkOut = state.__vbPick || (state.__vbPick = { ang: 0, t: 0 }); pkOut.ang = best.a; pkOut.t = nowV;
        markUrgent(state, nowV, best.a, col);
      }
      return best.a;
    } catch (e) { return undefined; }
  }

  return { pick: pick };
})();

function __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move) {
  if (!cfg) return undefined;
  return __VELOCITY.pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
}

// v26 : ancien Auto Move retire ; remplace par __VB_BRAIN (js/brain_v26.js).

// Dispatch : Anode d'abord ; Velocity prend le relais dans TOUS les modes si Anode ne donne rien.
// v26 : si l'Auto Move est actif (globalThis.__VB_AUTOMOVE), __VB_BRAIN.plan donne la direction et
// alimente l'esquive.
// v33 : Auto Farm retire ; moteur par defaut = "both" (Anode + Velocity) ; scan des ennemis partage.
// v34 : plan Auto Move a 20 Hz, scan partage aussi sans Auto Move, __VB_LAST reutilise.
// v49 : un plan Auto Move est utilisable si sa direction, son but et son but de navigation sont des nombres finis.
function __vbMoveOk(m) {
  if (!m || typeof m.ang !== "number" || !isFinite(m.ang)) return false;
  if (!m.goal || typeof m.goal[0] !== "number" || typeof m.goal[1] !== "number" || !isFinite(m.goal[0]) || !isFinite(m.goal[1])) return false;
  if (!m.navGoal || typeof m.navGoal[0] !== "number" || typeof m.navGoal[1] !== "number" || !isFinite(m.navGoal[0]) || !isFinite(m.navGoal[1])) return false;
  if (m.decision && typeof m.decision.cost === "number" && !isFinite(m.decision.cost)) return false;
  return true;
}
// v50 audit : motif lisible quand le plan v3 est inutilisable (journalise dans __VB_LAST_ERR)
function __vbBadPlanMsg(m) {
  if (!m) return "plan v3 nul";
  var bad = [];
  if (typeof m.ang !== "number" || !isFinite(m.ang)) bad.push("ang=" + m.ang);
  if (!m.goal || !isFinite(m.goal[0]) || !isFinite(m.goal[1])) bad.push("goal=" + m.goal);
  if (!m.navGoal || !isFinite(m.navGoal[0]) || !isFinite(m.navGoal[1])) bad.push("navGoal=" + m.navGoal);
  if (m.decision && typeof m.decision.cost === "number" && !isFinite(m.decision.cost)) bad.push("cost=" + m.decision.cost);
  return "plan v3 invalide (" + (bad.join(", ") || "inconnu") + ")";
}
var lastMove = null, lastMoveT = 0, lastMoveState = null, lastMoveGrid = null, lastMoveMode = null, lastGoodMove = null;
function __VB_DODGE(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  var e = "both";
  try { e = globalThis.__VB_ENGINE || "both"; } catch (_) {}
  var am = false, ad = true;
  try { am = !!globalThis.__VB_AUTOMOVE; } catch (_) {}
  try { ad = globalThis.__VB_AUTODODGE !== false; } catch (_) {}
  // v35 : Auto Dodge eteint -> pas d'esquive (l'Auto Move continue de guider le deplacement)
  if (!am) {
    if (!ad) return undefined;
    var a0;
    // v52b : coup recu -> le chemin JS (Velocity) force une sortie laterale immediate
    var hit0 = __VB_ENG.hitReact(state, ownPos, Date.now());
    if (hit0) a0 = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
    else if (e === "velocity") a0 = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
    else {
      a0 = __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
      if (a0 === undefined) a0 = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
    }
    // v50 audit : jamais de direction non finie (NaN / Infinity -> undefined)
    if (typeof a0 !== "number" || !isFinite(a0)) return undefined;
    return a0;
  }
  var col = null, move = null;
  // v49 : si le cerveau v3 echoue (exception, plan nul ou direction non finie), on reprend le cerveau v29 de la v47.
  function v29Fallback() {
    try { globalThis.__VB_BRAIN_FALLBACK = (globalThis.__VB_BRAIN_FALLBACK || 0) + 1; } catch (_) {}
    try {
      if (typeof __VB_BRAIN_V29 !== "undefined" && __VB_BRAIN_V29 && typeof __VB_BRAIN_V29.plan === "function") {
        var m29 = __VB_BRAIN_V29.plan(state, col || { items: [], zones: [], enemies: [] }, ownPos, ownSpd, ownRad, cfg);
        if (__vbMoveOk(m29)) return m29;
      }
    } catch (_) {}
    return null;
  }
  try {
    col = __VB_ENG.collectShared(state, scanMod, ownPos, ownRad, cfg);
    // v34 : plan Auto Move recalcule au plus toutes les moveMs (20 Hz par defaut) ; entre deux, dernier plan reutilise.
    // Recalcule immediat si l'etat, la carte ou le mode changent.
    var Tn = Date.now(), gcur = state ? (state._c1012 || null) : null;
    if (lastMove && lastMoveState === state && lastMoveGrid === gcur && lastMoveMode === state.mode && (Tn - lastMoveT) < __VB_TUNE.moveMs) {
      move = lastMove;
    } else {
      var planThrew = false;
      try { move = __VB_BRAIN.plan(state, col, ownPos, ownSpd, ownRad, cfg); }
      catch (e3) { planThrew = true; move = null; try { globalThis.__VB_LAST_ERR = String(e3 && e3.stack ? e3.stack : e3).substr(0, 200); } catch (_) {} }
      if (!planThrew && !__vbMoveOk(move)) { try { globalThis.__VB_LAST_ERR = __vbBadPlanMsg(move) + " (repli v29)"; } catch (_) {} }
      if (!__vbMoveOk(move)) move = v29Fallback();
      if (__vbMoveOk(move)) lastGoodMove = move;
      else if (lastGoodMove) move = lastGoodMove;
      lastMove = move; lastMoveT = Tn; lastMoveState = state; lastMoveGrid = gcur; lastMoveMode = state ? state.mode : null;
    }
  } catch (err) {
    move = null; lastMove = null;
    try { globalThis.__VB_LAST_ERR = String(err && err.stack ? err.stack : err).substr(0, 200); } catch (_) {}
    move = v29Fallback();
    if (__vbMoveOk(move)) lastGoodMove = move;
    else if (lastGoodMove) move = lastGoodMove;
    if (move) { lastMove = move; lastMoveT = Date.now(); lastMoveState = state; lastMoveGrid = state ? (state._c1012 || null) : null; lastMoveMode = state ? state.mode : null; }
  }
  try {
    var Lst = globalThis.__VB_LAST;
    if (!Lst || typeof Lst !== "object" || Lst.__vbOwn !== true) { Lst = { __vbOwn: true }; globalThis.__VB_LAST = Lst; }
    Lst.t = Date.now(); Lst.state = state; Lst.col = col; Lst.move = move; Lst.ownPos = ownPos; Lst.ownSpd = ownSpd; Lst.ownRad = ownRad;
    Lst.hz = (move && move.hzList) ? move.hzList : []; Lst.err = globalThis.__VB_LAST_ERR || "";
  } catch (_) {}
  if (!ad) return __vbMoveOk(move) ? move.ang : undefined;
  var r;
  // v52b : volee convergente ou coup recu -> direction ferme et perpendiculaire, meme avec Auto Move
  var hitNow = __VB_ENG.hitReact(state, ownPos, Date.now());
  var volleyNow = __VB_ENG.hasVolley(col);
  if (hitNow || e === "velocity") {
    r = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
  } else {
    r = __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
    if (r === undefined) r = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
  }
  if (r === undefined && move && !volleyNow && !hitNow) r = move.ang;
  // v49 : ne jamais rendre une direction non finie (le crochet la traite comme un demi-tour)
  if (typeof r !== "number" || !isFinite(r)) {
    if (volleyNow || hitNow) {
      var rF = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
      if (typeof rF === "number" && isFinite(rF)) r = rF;
      else r = __vbMoveOk(move) ? move.ang : undefined;
    } else r = __vbMoveOk(move) ? move.ang : undefined;
  }
  return r;
}

// v25 : aimbots du mod desactives (notre __VB_AIM utilise le meme canal natif)
try {
  if (typeof Config !== "undefined" && Config) {
    if ("_c136" in Config) Config._c136 = false;     // Aim Bot du mod
    if ("_c140" in Config) Config._c140 = false;     // Aim Lock du mod
    if ("_c4504" in Config) Config._c4504 = false;   // 2e module de visee du mod
    if ("_c124" in Config) Config._c124 = false;     // 1er module de visee du mod
  }
} catch (_) {}

// ===== v24 : journal de debug Auto Move (1 mise a jour par seconde) =====
var __VB_DBGM = { t: 0, text: "", n: 0 };
function __vbFmt(v) { return (typeof v === "number" && isFinite(v)) ? String(Math.round(v * 10) / 10) : String(v); }
function __vbDbgPath() {
  try {
    if (typeof globalThis.__VB_AUTO_PATH === "function") {
      var p = globalThis.__VB_AUTO_PATH();
      if (typeof p === "string" && p) return p.replace(/vb_automove\.txt$/, "vb_automove_debug.txt");
    }
  } catch (_) {}
  return "/data/user/0/com.supercell.brawlstars/save/vb_automove_debug.txt";
}
function __vbDbgText(state, ownPos, ownSpd, ownRad, picked, targetDir) {
  var T = Date.now(), eng = "anode", am = false, H = globalThis.__VB_HOOKDBG || {};
  try { eng = globalThis.__VB_ENGINE || "anode"; } catch (_) {}
  try { am = !!globalThis.__VB_AUTOMOVE; } catch (_) {}
  var L = [];
  var hh = new Date(T), two = function (x) { return (x < 10 ? "0" : "") + x; };
  L.push("Velocity Brawl v37 - journal Auto Move (1 maj/s) " + two(hh.getHours()) + ":" + two(hh.getMinutes()) + ":" + two(hh.getSeconds()));
  L.push("AutoMove=" + (am ? "ON" : "OFF") + " | moteur=" + eng + " | hook: appels=" + (H.calls || 0) + " projectiles=" + (H.pCnt == null ? "?" : H.pCnt) +
    " ownOk=" + H.ownOk + " gate=" + H.gate + " pic=" + __vbFmt(picked) + " cible=" + __vbFmt(targetDir) + " shouldDodge=" + H.shouldDodge + " applique=" + __vbFmt(H.applied));
  if (H.lastGate) L.push("hook: " + H.lastGate + (H.err ? " | erreur=" + H.err : ""));
  var last = globalThis.__VB_LAST || {};
  var st = last.state || state;
  var col = last.col, mv = last.move;
  if (ownPos) L.push("joueur: pos=" + Math.round(ownPos[0]) + "," + Math.round(ownPos[1]) + " vitesse=" + __vbFmt(ownSpd) + " rayon=" + __vbFmt(ownRad));
  if (mv) {
    L.push("mode=" + mv.mode + " | classe=" + mv.cls + " | portee jouee=" + __vbFmt(mv.orng) + " (" + mv.orngSrc + ") | but=" + Math.round(mv.goal[0]) + "," + Math.round(mv.goal[1]));
    var dt = mv.dbgT;
    L.push("Auto Move: direction=" + __vbFmt(mv.ang) + (dt ? " | cible=" + dt.id + " d=" + Math.round(dt.d) + " porteeCible=" + __vbFmt(dt.range) + " vise=" + Math.round(dt.want) + " bande=" + Math.round(dt.band[0]) + "-" + Math.round(dt.band[1]) : " | aucune cible"));
    if (mv.brain) L.push("BRF: etat=" + mv.state + " | killaura=" + mv.aura + " | chemin: noeuds=" + mv.nodes + " points=" + mv.pathLen + (dt ? " | score=" + __vbFmt(dt.score) + " type=" + dt.type : ""));
    if (mv.brain) {
      L.push("choix: etat=" + mv.state + " | raison=" + (mv.why || "?") + " | cible=" + (mv.targetId != null ? mv.targetId : "aucune") + " | portee=" + Math.round(mv.orng) + " | vise=" + (dt ? Math.round(dt.want) : 0) + " | tir=" + (mv.fire ? "OUI" : "NON"));
      L.push("direction=" + __vbFmt(mv.ang) + " | but=" + Math.round(mv.goal[0]) + "," + Math.round(mv.goal[1]) + " | waypoint=" + Math.round(mv.navGoal[0]) + "," + Math.round(mv.navGoal[1]));
      if (dt) L.push("cible: " + dt.id + " pos=" + Math.round(dt.x) + "," + Math.round(dt.y) + " vitesse=" + __vbFmt(dt.vx) + "," + __vbFmt(dt.vy) + " px/s | d=" + Math.round(dt.d) + " | vie=" + (dt.hpFrac >= 0 ? Math.round(dt.hpFrac * 100) + "%" : "?") + " | bande=" + Math.round(dt.band[0]) + "-" + Math.round(dt.band[1]) + " | los=" + (dt.los ? "oui" : "non") + (dt.visible === false ? " | position memorisee" : ""));
    }
  } else if (am) {
    L.push("Auto Move: aucun plan calcule (esquive sans plan ou erreur)" + (last.err ? " : " + last.err : ""));
  } else {
    L.push("Auto Move: OFF (plan non calcule)");
  }
  if (col) {
    L.push("ennemis lus=" + col.enemies.length + " | sources=" + col.enemySrc);
    for (var e = 0; e < col.enemies.length && e < 6; e++) {
      var E = col.enemies[e];
      L.push(" - " + E.id + " pos=" + Math.round(E.x) + "," + Math.round(E.y) + " d=" + Math.round(E.dist) + " portee=" + (E.range > 0 ? __vbFmt(E.range) + " (" + E.rngSrc + ")" : "inconnue") + " | " + E.src + " | champs: " + E.fields);
    }
  } else if (st) {
    L.push("ennemis: pas de collecte (Auto Move inactif)");
  }
  var hz = last.hz || [];
  var hzS = [];
  for (var h = 0; h < hz.length && h < 6; h++) hzS.push(Math.round(hz[h].x) + "," + Math.round(hz[h].y) + " r=" + Math.round(hz[h].r) + (hz[h].moving ? " mobile" : ""));
  L.push("dangers decor=" + hz.length + (hz.length ? " : " + hzS.join(" ; ") : ""));
  if (st) L.push("champs state (" + Object.keys(st).length + "): " + __VB_ENG.stateKeyNames(st, 60));
  if (last.err) L.push("erreur: " + last.err);
  return L.join("\n") + "\n";
}
globalThis.__VB_DEBUG_TEXT = "";
globalThis.__VB_DBG_FLUSH__ = function (state, ownPos, ownSpd, ownRad, picked, targetDir) {
  if (!__vbDebugWanted()) return "";
  var T = Date.now();
  if (__VB_DBGM.n > 0 && T - __VB_DBGM.t < 1000) return __VB_DBGM.text;
  __VB_DBGM.t = T; __VB_DBGM.n++;
  var txt = "";
  try { txt = __vbDbgText(state, ownPos, ownSpd, ownRad, picked, targetDir); } catch (err) { txt = "journal: erreur " + String(err) + "\n"; }
  __VB_DBGM.text = txt;
  globalThis.__VB_DEBUG_TEXT = txt;
  try {
    var f = new File(__vbDbgPath(), "w");
    f.write(txt);
    try { f.flush(); } catch (_) {}
    f.close();
  } catch (_) {}
  return txt;
};
try { globalThis.__VB_DBG_FLUSH__(null, null, 0, 0, undefined, undefined); } catch (_) {}

// Expose pour les tests Node
globalThis.__VB_COLLECT = function (state, scanMod, ownPos, ownRad, cfg) {
  return __VB_ENG.collectAll(state, scanMod, ownPos, ownRad, cfg || { vision: 10 });
};
globalThis.__VB_TEST = { ANODE: __ANODE, VELOCITY: __VELOCITY, ENG: __VB_ENG, PLAN: __VB_PLAN, DODGE: __VB_DODGE, DBG: function (s, pos, spd, rad, picked, targetDir) { return __vbDebugForce(function () { __VB_DBGM.t = 0; __VB_DBGM.n = 0; return globalThis.__VB_DBG_FLUSH__(s, pos, spd, rad, picked, targetDir); }); } };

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
    if (!isFinite(d)) return false; // v50 audit : NaN / Infinity = pas de ligne de vue fiable
    if (!(d > 0)) return true;
    var n = Math.ceil(d / CFG.losStep);
    if (!isFinite(n) || n > 512) n = 512;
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
// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====
// Base v27 + comportement de jeu apres test en jeu ("mouvements bizarres, pas d'intelligence de jeu") :
//  1. Cible verrouillee : la cible choisie est gardee targetHoldMs (700 ms) tant qu'elle reste valide
//     (visible et a portee) ; plus de changement de cible a chaque image.
//  2. Portee de combat selon le brawler : longue portee (>= 1600) = 80 % de la portee, moyenne = 66 %, corps a
//     corps = rayon + 150 ; contre un tank / corps a corps : au moins 85 %. Bande avec hysteresis (half 140 px,
//     ecart dans la bande = strafe a distance constante, jamais de va-et-vient sur la borne).
//  3. Direction lissee : rotation maximale par image (maxTurn 22 deg, 32 deg en combat/fuite) ; un changement
//     de but ne fait plus sauter la direction. Anti-blocage : inverse le sens de strafe au plus 1 fois / 0,9 s.
//  4. Recule si vie basse (< 40 % avec ennemi proche), vie tres basse (< 25 %), ou contre un tank / corps a
//     corps a moins de 60 % de la portee avec moins de 70 % de vie.
//  5. A* seulement pour les longs trajets (ROAM / HUNT / SEARCH / RETREAT / GAS > 320 px ou mur sur le trajet) ;
//     en combat, direction directe (pas de recalcul de chemin qui tremble).
//  6. Priorite au combat quand un ennemi est a portee et visible (fire=true si ligne de vue et d <= portee),
//     sinon objectif du mode (gemmes, ballon, zone, coffre, gaz), sinon patrouille.
//  7. Journal : etat, raison, cible, distance, portee du brawler, distance visee, bande, direction, but, waypoint.
//  Meme flag __VB_AUTOMOVE, meme fichier save/vb_automove.txt, meme API __VB_SET_AUTOMOVE.
var __VB_AUTOMOVE = false;
(function () {
  function amPath() {
    try {
      if (globalThis.Config && typeof Config.configPath === "string" && Config.configPath) {
        return Config.configPath.replace(/configp\.config$/, "vb_automove.txt");
      }
    } catch (_) {}
    return "/data/user/0/com.supercell.brawlstars/save/vb_automove.txt";
  }
  if (typeof globalThis.__VB_AUTO_PATH !== "function") globalThis.__VB_AUTO_PATH = amPath;
  try {
    var f = new File(amPath(), "r");
    var t = "";
    try { t = String(f.readText()); } catch (_) { try { t = String(f.readBytes(16)); } catch (_) { t = ""; } }
    try { f.close(); } catch (_) {}
    t = t.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    if (t === "on" || t === "true" || t === "1" || t === "actif") __VB_AUTOMOVE = true;
  } catch (_) {}
  globalThis.__VB_AUTOMOVE = __VB_AUTOMOVE;
  globalThis.__VB_SET_AUTOMOVE = function (on) {
    __VB_AUTOMOVE = !!on;
    globalThis.__VB_AUTOMOVE = __VB_AUTOMOVE;
    try {
      var f2 = new File(amPath(), "w");
      f2.write(__VB_AUTOMOVE ? "on" : "off");
      try { f2.flush(); } catch (_) {}
      f2.close();
    } catch (_) {}
    return __VB_AUTOMOVE;
  };
})();

// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====
var __VB_BRAIN = (function () {
  // v29 Auto Move (work_automove) : distance contre la portee ennemie + lecons par brawler + couvert/peek
  // + tir dans les buissons + score de cible continu + objectifs/retraite ameliores.
  var E = __VB_ENG, P = __VB_PLAN, D2R = E.D2R, R2D = E.R2D, TILE = 300;
  // ===== v3 : table des brawlers (portee px, vitesse px/s, classe) =====
  // Sources : table BRAWLERS de l'aimbot v26 (work_automove_v2, pour 20 brawlers) + valeurs de reference
  // Brawl Stars (1 tuile = 300 px) pour les autres. cls : tank (courte portee / shotgun), short (courte),
  // mid (tireur moyenne), long (sniper), thrower (lanceur avec zone). A confirmer en jeu.
  var BRAWLS = {
    piper: { r: 2900, s: 800, c: "long" }, belle: { r: 2900, s: 820, c: "long" }, mandy: { r: 2900, s: 770, c: "long" },
    angelo: { r: 2800, s: 820, c: "long" }, chuck: { r: 3000, s: 820, c: "long" },
    colt: { r: 2400, s: 820, c: "mid" }, brock: { r: 2400, s: 800, c: "mid" }, rico: { r: 2200, s: 820, c: "mid" },
    jessie: { r: 2300, s: 820, c: "mid" }, penny: { r: 2600, s: 820, c: "mid" }, nani: { r: 2300, s: 800, c: "mid" },
    bo: { r: 2300, s: 820, c: "mid" }, eightbit: { r: 2400, s: 640, c: "mid" }, ruffs: { r: 2300, s: 800, c: "mid" },
    byron: { r: 2400, s: 800, c: "mid" }, amber: { r: 2200, s: 820, c: "mid" }, crow: { r: 2000, s: 870, c: "mid" },
    leon: { r: 1700, s: 860, c: "mid" }, emz: { r: 1700, s: 800, c: "mid" }, gene: { r: 1900, s: 820, c: "mid" },
    tara: { r: 1700, s: 820, c: "mid" }, spike: { r: 1900, s: 820, c: "mid" }, poco: { r: 1900, s: 820, c: "mid" },
    surge: { r: 1900, s: 820, c: "mid" }, max: { r: 1800, s: 900, c: "mid" }, squeak: { r: 1900, s: 800, c: "mid" },
    lou: { r: 1800, s: 820, c: "mid" }, otis: { r: 1700, s: 820, c: "mid" }, carl: { r: 1700, s: 900, c: "mid" },
    stu: { r: 1700, s: 900, c: "short" }, maisie: { r: 1800, s: 820, c: "mid" }, meeple: { r: 1900, s: 800, c: "mid" },
    shelly: { r: 1500, s: 820, c: "short" }, nita: { r: 1100, s: 800, c: "short" }, gale: { r: 1200, s: 820, c: "short" },
    colette: { r: 1200, s: 820, c: "short" }, griff: { r: 1300, s: 820, c: "short" }, buzz: { r: 900, s: 860, c: "short" },
    cordelius: { r: 1200, s: 820, c: "short" }, buster: { r: 1300, s: 800, c: "short" },
    bull: { r: 1300, s: 770, c: "tank" }, primo: { r: 600, s: 770, c: "tank" }, elprimo: { r: 600, s: 770, c: "tank" },
    frank: { r: 700, s: 680, c: "tank" }, rosa: { r: 1100, s: 770, c: "tank" }, jacky: { r: 900, s: 770, c: "tank" },
    darryl: { r: 800, s: 770, c: "tank" }, edgar: { r: 600, s: 860, c: "tank" }, mortis: { r: 500, s: 920, c: "tank" },
    fang: { r: 1000, s: 860, c: "tank" }, mico: { r: 600, s: 860, c: "tank" }, bibi: { r: 900, s: 820, c: "tank" },
    kenji: { r: 800, s: 820, c: "tank" }, shade: { r: 700, s: 860, c: "tank" }, lily: { r: 900, s: 860, c: "tank" },
    sam: { r: 900, s: 800, c: "tank" }, draco: { r: 1000, s: 800, c: "tank" }, hank: { r: 1300, s: 680, c: "tank" },
    ash: { r: 1200, s: 770, c: "tank" }, clancy: { r: 1200, s: 770, c: "tank" },
    barley: { r: 1900, s: 770, c: "thrower" }, dynamike: { r: 1800, s: 800, c: "thrower" }, tick: { r: 1900, s: 800, c: "thrower" },
    grom: { r: 2100, s: 800, c: "thrower" }, sprout: { r: 1700, s: 770, c: "thrower" }, willow: { r: 1800, s: 800, c: "thrower" },
    larrylawrie: { r: 1900, s: 820, c: "thrower" }, larry: { r: 1900, s: 820, c: "thrower" }, juju: { r: 1800, s: 800, c: "thrower" }
  };
  // Poids de danger par type d'ennemi (le tank/shotgun courte portee pese le plus).
  var TYPE_W = { tank: 1.6, short: 1.25, thrower: 1.15, mid: 1.0, long: 0.9 };
  var DEFAULTS = {
    range: 1800,          // portee si les donnees du jeu manquent (px)
    lowHp: 0.40, veryLowHp: 0.25,
    lowEnemyHp: 0.35, lowEnemyAbs: 2200,
    memMs: 6000,          // memoire ennemie (ms)
    bulletSpeed: 2200,    // vitesse de balle supposee pour le point anticipe (px/s)
    maxLeadT: 1.2,        // avance max (s)
    losStep: 30,          // pas du controle de ligne de vue (px)
    losMargin: 14,        // marge laterale du controle de ligne de vue (px, comme BRF)
    holdBonus: 5,         // bonus cible en cours (comme BRF)
    searchNodes: 2500,    // limite A*
    gasMargin: 0.9,       // on est "hors zone" au-dela de 90 % du rayon sur
    targetHoldMs: 700,    // v28 : cible gardee au moins 700 ms tant qu'elle reste valide
    maxTurn: 22,          // v28 : rotation max par image (deg)
    maxTurnFast: 32,      // v28 : rotation max en combat / fuite (deg)
    bandHyst: 45,         // v29 : marge d'hysteresis de la bande de confort (px)
    comfortHalf: 140,     // v29 : demi-largeur de la zone de confort (px)
    retreatCalm: 0.72,    // v29 : on sort du recul au-dessus de cette vie
    lessonReachMax: 1.6,  // v29 : portee apprise plafonnee a 1,6 x portee de base
    cautionMax: 260,      // v29 : prudence max ajoutee a la distance (px)
    coverSearchMs: 250,   // v29 : cache des spots couvert / peek (ms)
    lessonSaveMs: 4000,   // v29 : sauvegarde des lecons au plus toutes les 4 s
    coverPeek: 1,         // v29 : placement couvert / peek actif
    // ---- v30 : modele de cout (Decision Layer) ----
    fieldMs: 100,         // v30 : cadence max de l'inondation Dijkstra (10 Hz) ; recalcule si tuile change
    fieldMaxTiles: 1000,  // v30 : limite de tuiles explorees par inondation
    fieldRadius: 10,      // v30 : rayon du champ autour du joueur (tuiles) ; au-dela repli A*
    pingMax: 250,         // v30 : ping pris en compte plafonne (ms)
    reactionMs: 120,      // v30 : delai de reaction ajoute a la prediction (ms)
    pingComp: 1,          // v30 : coefficient du ping (0 = ignore)
    wGas: 6.0,            // v30 : cout par tuile traversee dans le gaz (poison)
    wDanger: 3.0,         // v30 : exposition ennemie maximale par tuile
    tradeFactor: 0.35,    // v30 : danger reduit quand l'echange est favorable
    wHazard: 8.0,         // v30 : danger du decor (train, zone fixe) par tuile
    wSpacing: 0.9,        // v30 : ecart d'espacement (par tuile, au carre)
    killSpacing: 0.4,     // v30 : en ACHEVER, l'espacement vise plus pres
    wDeadEnd: 0.6,        // v30 : cul-de-sac (tuile avec <= 1 sortie)
    wTeammate: 0.5,       // v30 : coequipier proche
    teammateR: 180,       // v30 : rayon du terme coequipier (px)
    wBush: 0.3,           // v30 : bonus d'une destination dans un buisson
    stayBonus: 0.7,       // v30 : bonus negatif de l'option Rester ici quand on est bien place
    goalBonus: 1.5,       // v30 : interet du but de l'etat (hors bande)
    coverBonus: 12.0,     // v30 : bonus du spot couvert / peek de l'etat
    lootValue: 4.0,       // v30 : valeur d'un butin en tuiles de trajet
    lootRange: 2400,      // v30 : distance max pour considerer un butin (px)
    planChange: 0.8,      // v30 : penalite de changement de plan (anti-oscillation)
    wHit: 1000,           // v30 : cout d'un coup predit (domine le classement)
    dodgeMargin: 30,      // v30 : marge suffisante autour d'un projectile (px)
    dodgeHorizon: 8,      // v30 : horizon de simulation d'esquive (ticks)
    ringDirs: 8,          // v30 : nombre de directions de la couronne de deplacement (4 ou 8)
    dodgeCands: 4,        // v30 : nombre max de candidats d'esquive pour les projectiles
    // ---- v3 : adaptation par brawler + multi-ennemis ----
    enemyMid: 700,        // v3 : echelle de poids de proximite (px) : poids ~ 1 / (1 + (d/700)^2)
    wBetween: 1.8,        // v3 : penalite d'une tuile entre deux ennemis (anti-pince)
    wExpose: 0.9,         // v3 : exposition cumulee ajoutee aux candidats d'esquive
    rememberWeight: 0.55, // v3 : poids d'un ennemi connu hors vue (derniere position)
    dangerSpan: 1.35,     // v3 : portee x ce facteur = zone ou l'ennemi est "en face"
    ownSpeedRef: 800,     // v3 : vitesse de reference du joueur (px/s)
    hpPush: 0.80,         // v3 : vie au-dessus de laquelle on pousse
    hpCautious: 0.40,     // v3 : vie sous laquelle on ajoute de la distance
    hpCautiousPx: 120,    // v3 : distance ajoutee sous hpCautious (px)
    // ---- v4 : garde des distances contre les brawlers a distance ----
    safeMargin: 150,      // v4 : marge au-dela de la portee ennemie (px) pour rester hors de portee
    rangeEdge: 0.92       // v4 : bord de notre propre portee utile (fraction) quand l'ennemi porte plus loin
  };
  var opts = {};
  for (var dk in DEFAULTS) opts[dk] = DEFAULTS[dk];
  try {
    var uo = globalThis.__VB_BRAIN_OPTS;
    if (uo) for (var uk in DEFAULTS) if (typeof uo[uk] === "number" && isFinite(uo[uk])) opts[uk] = uo[uk];
  } catch (_) {}
  var memory = {}, lastTarget = null, lastT = 0, lastState = null;
  var patrol = { goal: null, idx: -1, t: 0 };
  var lastState2 = { ang: null }, strafeDir = 1;
  // v33 : mesure d'appels (tests / diagnostic)
  var stats = { plan: 0, pathCalls: 0, pathReuse: 0, coverSearch: 0, peekSearch: 0, lessonUpdates: 0, lessonSaves: 0, fieldFlood: 0, fieldReuse: 0 };
  // v30 : etat du plan precedent (identifiant de plan -> penalite de changement) et champ de cout
  var lastPlanCode = 0;
  // v33 : cache du dernier chemin A* (meme grille, memes tuiles de depart/arrivee, moins de 300 ms)
  var pathCache = { grid: null, sx: -1, sy: -1, gx: -1, gy: -1, t: 0, res: null };
  // v33 : tampons A* reutilises (80 x 80 tuiles max) : plus d'allocation de 4 tableaux par appel
  var _aN = 80 * 80;
  var _gScore = new Float32Array(_aN), _fScore = new Float32Array(_aN), _came = new Int32Array(_aN), _closed = new Uint8Array(_aN), _heap = new Int32Array(_aN + 8);
  // v29 : etat de combat (hysteresis de bande et de recul) + caches couvert / peek
  var retreating = false, bandHoldId = null, bandHold = false, lastHpFrac = -1, lastLessonGrid = null;
  // v37 : dernier hpFrac connu de chaque ennemi (detection propre des kills pour lessons.closeTrade)
  var lastEnemyHp = {};
  var coverCache = { grid: null, ptx: -1, pty: -1, etx: -1, ety: -1, t: 0, pos: null };
  var peekCache = { grid: null, ptx: -1, pty: -1, etx: -1, ety: -1, wb: -1, t: 0, pos: null };

  // ===== v29 : lecons par brawler (fichier save/vb_automove_lessons.json) =====
  // Chaque brawler retient : reach (portee efficace observee, px) et caution (prudence, px ajoutes a la distance).
  // Lecture une seule fois au demarrage ; ecriture cadencee (lessonSaveMs) et seulement si les donnees changent.
  var lessons = (function () {
    var data = { v: 1, brawlers: {} };
    var loaded = false, dirty = false, lastSave = 0;
    function filePath() {
      try {
        if (typeof globalThis.__VB_AUTO_PATH === "function") {
          var p = globalThis.__VB_AUTO_PATH();
          if (typeof p === "string" && p) return p.replace(/vb_automove\.txt$/, "vb_automove_lessons.json");
        }
      } catch (_) {}
      return "/data/user/0/com.supercell.brawlstars/save/vb_automove_lessons.json";
    }
    function load() {
      if (loaded) return;
      loaded = true;
      try {
        var f = new File(filePath(), "r");
        var t = "";
        try { t = String(f.readText()); } catch (_) { t = ""; }
        try { f.close(); } catch (_) {}
        if (!t) return;
        var d = JSON.parse(t);
        if (d && typeof d === "object" && d.brawlers && typeof d.brawlers === "object") {
          data = { v: 1, brawlers: {} };
          for (var k in d.brawlers) {
            if (!Object.prototype.hasOwnProperty.call(d.brawlers, k)) continue;
            var B = d.brawlers[k];
            if (!B || typeof B !== "object") continue;
            data.brawlers[k] = {
              reach: Math.max(0, Math.min(6000, Number(B.reach) || 0)),
              caution: Math.max(0, Math.min(opts.cautionMax, Number(B.caution) || 0)),
              trades: Math.max(0, Number(B.trades) || 0),
              kills: Math.max(0, Number(B.kills) || 0),
              deaths: Math.max(0, Number(B.deaths) || 0)
            };
          }
        }
      } catch (_) {}
    }
    function entry(k) {
      // v50 audit : cle du prototype (constructor, toString...) refusee comme brawler
      var e = Object.prototype.hasOwnProperty.call(data.brawlers, k) ? data.brawlers[k] : null;
      if (!e) e = data.brawlers[k] = { reach: 0, caution: 0, trades: 0, kills: 0, deaths: 0 };
      return e;
    }
    function get(k) { load(); return Object.prototype.hasOwnProperty.call(data.brawlers, k) ? (data.brawlers[k] || null) : null; }
    function reachFor(k) { var e = get(k); return e ? e.reach : 0; }
    function cautionFor(k) { var e = get(k); return e ? e.caution : 0; }
    // Tir recu hors de la portee connue : on agrandit la portee efficace observee de ce brawler.
    function recordHit(k, dist, baseRange) {
      if (!k || !(dist > 0) || !isFinite(dist)) return false;
      load();
      var e = entry(k);
      var maxR = (baseRange > 0 ? baseRange : opts.range) * opts.lessonReachMax;
      var r = Math.min(maxR, Math.max(e.reach, dist + 40));
      if (r > e.reach + 1) { e.reach = r; dirty = true; return true; }
      return false;
    }
    // Bilan d'un echange : meurt sous portee / trop pres -> plus prudent ; kill propre -> moins prudent.
    function closeTrade(k, r) {
      if (!k) return false;
      load();
      var e = entry(k); r = r || {};
      e.trades++;
      var c = e.caution;
      if (r.died) { e.deaths++; c += 140; if (r.underRange) c += 120; if (r.tooClose) c += 100; }
      else { e.kills++; if (r.kill) { if (!r.damageTaken) c -= 100; else c -= 50; } }
      if (r.underRange && !r.died) c += 150;
      if (r.tooClose && !r.died) c += 80;
      e.caution = Math.max(0, Math.min(opts.cautionMax, c));
      dirty = true;
      return true;
    }
    function onDeath(k, r) {
      if (!k) return;
      load();
      var e = entry(k);
      e.deaths++;
      e.caution = Math.max(0, Math.min(opts.cautionMax, e.caution + 60));
      dirty = true;
    }
    // Fin de partie : decroissance douce (la prudence s'efface, la portee observee persiste a 92 %).
    function onMatchEnd() {
      load();
      var changed = false;
      for (var k in data.brawlers) {
        var e = data.brawlers[k];
        if (e.caution > 0) { e.caution = Math.round(e.caution * 0.85); changed = true; }
        if (e.reach > 0) { e.reach = Math.round(e.reach * 0.92); changed = true; }
      }
      if (changed) dirty = true;
    }
    function save(force, now) {
      load();
      var t = now == null ? Date.now() : now;
      if (!force) {
        if (!dirty) return false;
        if (lastSave && t - lastSave < opts.lessonSaveMs) return false;
      }
      try {
        var f = new File(filePath(), "w");
        f.write(JSON.stringify({ v: 1, brawlers: data.brawlers }));
        try { f.flush(); } catch (_) {}
        f.close();
      } catch (_) { return false; }
      lastSave = t; dirty = false;
      stats.lessonSaves++;
      return true;
    }
    function reset() { data = { v: 1, brawlers: {} }; loaded = true; dirty = false; lastSave = 0; try { save(true, 0); } catch (_) {} }
    function reload() { loaded = false; data = { v: 1, brawlers: {} }; load(); }
    function all() { load(); return data.brawlers; }
    return { filePath: filePath, get: get, reachFor: reachFor, cautionFor: cautionFor, recordHit: recordHit, closeTrade: closeTrade, onDeath: onDeath, onMatchEnd: onMatchEnd, save: save, pending: function () { return dirty; }, reset: reset, reload: reload, all: all };
  })();
  try { globalThis.__VB_LESSONS_SHARED = lessons; } catch (_) {}
  function bkey(v) {
    if (v == null) return "";
    if (typeof v === "object") v = v.name || v.brawler || v.brawlerName || v.character || v.hero || "";
    return String(v).toLowerCase().replace(/[^a-z0-9]/g, "");
  }
  // ===== v3 : profils par brawler =====
  function profileOf(name) {
    var k = bkey(name);
    if (!k) return null;
    // v49 : protege contre les cles du prototype (constructor, toString...) : seul un vrai profil compte
    return Object.prototype.hasOwnProperty.call(BRAWLS, k) ? BRAWLS[k] : null;
  }
  // Type d'ennemi : table par brawler, sinon drapeaux du jeu, sinon portee lue. "" si aucune info.
  function enemyTypeOf(t) {
    if (!t) return "";
    var p = t.name ? profileOf(t.name) : null;
    if (p) return p.c;
    if (t.tank) return "tank";
    if (t.melee) return "short";
    var r = t.range > 0 ? t.range : 0;
    if (r > 0) return r <= 900 ? "tank" : (r <= 1300 ? "short" : (r >= 2200 ? "long" : "mid"));
    return "";
  }
  // Portee ennemie : lue dans le jeu si dispo, sinon apprise (lecons), sinon table, sinon estimation par type.
  function enemyReachOf(t) {
    if (!t) return 0;
    var r = t.range > 0 ? t.range : 0;
    var lr = t.name ? lessons.reachFor(bkey(t.name)) : 0;
    if (r > 0) return Math.max(r, lr);
    if (lr > 0) return lr;
    var p = t.name ? profileOf(t.name) : null;
    if (p && p.r > 0) return p.r;
    var ty = enemyTypeOf(t);
    if (ty === "tank") return 800;
    if (ty === "short") return 1200;
    if (ty === "thrower") return 1800;
    if (ty === "long") return 2600;
    if (ty === "mid") return 1600;
    return 0;
  }
  // --- tuiles : buisson (drapeaux optionnels) et proximite d'un mur / buisson ---
  function tileHasBush(grid, tx, ty) {
    try {
      var c = grid && grid[tx], t = c && c[ty];
      return !!(t && (t._c3034 === true || t._c3035 === true || t.bush === true || t.inBush === true || t.bushTile === true));
    } catch (_) { return false; }
  }
  function tileNearWallOrBush(grid, x, y) {
    if (!grid) return 0;
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    for (var ix = tx - 1; ix <= tx + 1; ix++) {
      for (var iy = ty - 1; iy <= ty + 1; iy++) {
        if (E.isBlocked(grid, ix, iy)) return 1;
        if (tileHasBush(grid, ix, iy)) return 2;
      }
    }
    return 0;
  }
  function isInBush(grid, e) {
    if (!e) return false;
    if (e.bush === true || e.bush === 1 || e.inBush === true || e.hidden === true || e.hiddenInBush === true || e.stealth === true) return true;
    if (!grid) return false;
    return tileHasBush(grid, Math.floor(e.x / TILE), Math.floor(e.y / TILE));
  }
  // Tir possible dans un ennemi cache dans un buisson : ligne directe, sinon 8 points autour de l'ennemi.
  function hasClearShot(grid, ox, oy, e, margin) {
    if (!grid) return true;
    if (losFree(grid, ox, oy, e.x, e.y, margin)) return true;
    if (!isInBush(grid, e)) return false;
    var r = 130;
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4;
      if (losFree(grid, ox, oy, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, margin)) return true;
    }
    return false;
  }
  function aimAngleOf(state) {
    try {
      var v;
      v = state.aimAngle; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.aimDir; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.ownAim; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.ownDir; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.aimAngleDeg; if (typeof v === "number" && isFinite(v)) return norm360(v);
      // v37 : champ reel de l etat de jeu (angle de visee du joueur lu par l esquive) ; absent -> repli sur la derniere direction
      v = state._c2984; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state._c2991; if (typeof v === "number" && isFinite(v)) return norm360(v);
    } catch (_) {}
    return (typeof lastState2.ang === "number" && isFinite(lastState2.ang)) ? lastState2.ang : null;
  }
  function pointHazardFree(hz, x, y, rad) {
    if (!hz || !hz.length) return true;
    for (var i = 0; i < hz.length; i++) {
      var H = hz[i];
      if (H.moving) continue;
      if (Math.hypot(x - H.x, y - H.y) < H.r + rad + 60) return false;
    }
    return true;
  }
  // Spot de couvert : cache de l'ennemi (pas de ligne de vue), proche d'un mur ou buisson, libre, pas dans un danger.
  function findCoverSpot(grid, ox, oy, ownRad, enemy, orng, hz, gas) {
    if (!grid) return null;
    var now = Date.now(), ex = enemy.x, ey = enemy.y;
    var ptx = Math.floor(ox / TILE), pty = Math.floor(oy / TILE), etx = Math.floor(ex / TILE), ety = Math.floor(ey / TILE);
    var c = coverCache;
    if (c.grid === grid && c.ptx === ptx && c.pty === pty && c.etx === etx && c.ety === ety && now - c.t < opts.coverSearchMs) return c.pos;
    stats.coverSearch++;
    var best = null, bestSc = -1e18;
    var rads = [180, 300, 440], nAng = 12;
    for (var ri = 0; ri < rads.length; ri++) {
      for (var ai = 0; ai < nAng; ai++) {
        var a = ai * (2 * Math.PI / nAng);
        var x = ox + Math.cos(a) * rads[ri], y = oy + Math.sin(a) * rads[ri];
        if (E.blockedAt(grid, x, y, ownRad)) continue;
        if (!pointHazardFree(hz, x, y, ownRad)) continue;
        if (gas && Math.hypot(x - gas.x, y - gas.y) > gas.r * opts.gasMargin) continue;
        var ck = tileNearWallOrBush(grid, x, y);
        if (!ck) continue;
        if (losFree(grid, x, y, ex, ey, opts.losMargin)) continue;
        var de = Math.hypot(x - ex, y - ey);
        if (de < 220) continue;
        var dOwn = Math.hypot(x - ox, y - oy);
        var sc = -dOwn + Math.min(de, 2200) * 0.22 + (ck === 1 ? 120 : 80);
        if (de > orng + 250) sc -= (de - orng - 250) * 0.5;
        if (sc > bestSc) { bestSc = sc; best = [x, y]; }
      }
    }
    c.grid = grid; c.ptx = ptx; c.pty = pty; c.etx = etx; c.ety = ety; c.t = now; c.pos = best;
    return best;
  }
  // Spot de peek : ligne de vue sur l'ennemi, pres d'un mur/buisson, a portee de combat, proche du joueur.
  function findPeekSpot(grid, ox, oy, ownRad, enemy, want, orng, hz, gas) {
    if (!grid) return null;
    var now = Date.now(), ex = enemy.x, ey = enemy.y;
    var ptx = Math.floor(ox / TILE), pty = Math.floor(oy / TILE), etx = Math.floor(ex / TILE), ety = Math.floor(ey / TILE);
    var wb = Math.round(want / 60);
    var c = peekCache;
    if (c.grid === grid && c.ptx === ptx && c.pty === pty && c.etx === etx && c.ety === ety && c.wb === wb && now - c.t < opts.coverSearchMs) return c.pos;
    stats.peekSearch++;
    var best = null, bestSc = -1e18;
    var rads = [150, 260, 400, 560, 740], nAng = 12;
    for (var ri = 0; ri < rads.length; ri++) {
      for (var ai = 0; ai < nAng; ai++) {
        var a = ai * (2 * Math.PI / nAng);
        var x = ox + Math.cos(a) * rads[ri], y = oy + Math.sin(a) * rads[ri];
        if (E.blockedAt(grid, x, y, ownRad)) continue;
        if (!pointHazardFree(hz, x, y, ownRad)) continue;
        if (gas && Math.hypot(x - gas.x, y - gas.y) > gas.r * opts.gasMargin) continue;
        var ck = tileNearWallOrBush(grid, x, y);
        if (!ck) continue;
        if (!losFree(grid, x, y, ex, ey, opts.losMargin)) continue;
        var de = Math.hypot(x - ex, y - ey);
        if (de > orng * 1.05) continue;
        var dOwn = Math.hypot(x - ox, y - oy);
        var sc = -dOwn - Math.abs(de - want) * 0.6 + (ck === 1 ? 60 : 40);
        if (sc > bestSc) { bestSc = sc; best = [x, y]; }
      }
    }
    c.grid = grid; c.ptx = ptx; c.pty = pty; c.etx = etx; c.ety = ety; c.wb = wb; c.t = now; c.pos = best;
    return best;
  }

  // ===== v30 : modele de cout unique (LIRE -> PREDIRE -> CHIFFRER -> CLASSER -> AGIR) =====
  // Ordre strict des 8 etats : le premier applicable prend la commande.
  var STATE_ORDER = ["GAS", "RETREAT", "KILL", "FIGHT", "LOOT", "HUNT", "SEARCH", "ROAM"];
  var KINDS = ["", "stay", "goal", "move", "dodge", "loot", "cover", "peek"];
  // champ de cout : tampons reutilises (80 x 80 tuiles max, aucune allocation par plan)
  var _fN = 80 * 80;
  var _fCost = new Float32Array(_fN), _fCame = new Int32Array(_fN), _fDone = new Uint8Array(_fN), _fPos = new Int32Array(_fN);
  var _fTerm = new Float32Array(_fN), _fWall = new Uint8Array(_fN), _fBush = new Uint8Array(_fN), _fTermSet = new Uint8Array(_fN);
  // ===== v3 : menaces multi-ennemis precalculees une fois par plan (aucune allocation) =====
  var _MAXTH = 12;
  var _thX = new Float32Array(_MAXTH), _thY = new Float32Array(_MAXTH), _thR = new Float32Array(_MAXTH);
  var _thW = new Float32Array(_MAXTH), _thTW = new Float32Array(_MAXTH), _thHP = new Float32Array(_MAXTH), _thVis = new Float32Array(_MAXTH), _thWant = new Float32Array(_MAXTH);
  var _thRef = new Array(_MAXTH);
  var _thN = 0, _thBX = 0, _thBY = 0, _thTotal = 0, _thMaxWant = 0, _thTopId = "", _thTopIdx = -1;
  var _thrIN = 0, _thrZN = 0;
  var _thrIObj = new Array(64), _thrZObj = new Array(32);
  var _tiPX = new Float32Array(64 * 31), _tiPY = new Float32Array(64 * 31), _tiR = new Float32Array(64);
  var _tzX = new Float32Array(32), _tzY = new Float32Array(32), _tzR = new Float32Array(32), _tz0 = new Float32Array(32), _tz1 = new Float32Array(32);
  var _simSamples = 4;
  var _fHeap = new Int32Array(_fN + 1), _fHeapK = new Float32Array(_fN + 1);
  var _fInf = 1e9;
  var fieldCache = { grid: null, sig: 0, t: 0, valid: false, tw: 0, th: 0, ownIdx: -1, ownTile: -1, bx0: 0, bx1: -1, by0: 0, by1: -1 };
  var _fg = { grid: null, tw: 0, th: 0, gas: null, ex: new Float32Array(64), ey: new Float32Array(64), er: new Float32Array(64), tr: new Uint8Array(64), ew: new Float32Array(64), nEn: 0, pX: new Float32Array(16), pY: new Float32Array(16), pR: new Float32Array(16), pW: new Float32Array(16), nP: 0, hzX: new Float32Array(32), hzY: new Float32Array(32), hzR: new Float32Array(32), nHz: 0, tmX: new Float32Array(16), tmY: new Float32Array(16), nTm: 0, hasTarget: false, tx: 0, ty: 0, want: 0, kill: false };
  var _routeInfo = { x: 0, y: 0, len: 0, ok: false };
  var _lootOut = { x: 0, y: 0, d: 0, cost: 0, found: false };
  var _simHitSeen = new Uint8Array(160);
  var _simHits = 0, _simMargin = 1e9;
  var _cands = [];
  for (var _ci0 = 0; _ci0 < 48; _ci0++) _cands.push({ kind: 0, planCode: 0, x: 0, y: 0, cost: 0, base: 0, hits: 0, margin: 0, marginOk: 1, ang: 0, order: _ci0 });
  var _candN = 0;
  var _cc = { ox: 0, oy: 0, step: 27, grid: null, goalX: 0, goalY: 0, dGoalTile: 0, items: null, zones: null, ownRad: 40 };
  var _DX = [1, -1, 0, 0, 1, 1, -1, -1], _DY = [0, 0, 1, -1, 1, -1, 1, -1], _DS = [1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142];

  function pingSecondsOf(state) {
    var p = 0;
    try {
      var v = state && (state.ping != null ? state.ping : (state.pingMs != null ? state.pingMs : state.__vbPing));
      if (typeof v !== "number" || !isFinite(v)) v = globalThis.__VB_PING;
      if (typeof v === "number" && isFinite(v) && v > 0) p = v;
    } catch (_) { p = 0; }
    if (p > opts.pingMax) p = opts.pingMax;
    return (p * opts.pingComp + opts.reactionMs) / 1000;
  }
  function reachOf(t) {
    return enemyReachOf(t);
  }
  function tileIdXY(grid, x, y) {
    var b = (grid && grid.__bounds) || {};
    var th = Math.min(80, (b.h | 0) || 80);
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0) tx = 0; else if (tx >= 80) tx = 79;
    if (ty < 0) ty = 0; else if (ty >= 80) ty = 79;
    return tx * th + ty;
  }
  // Terme de cout d'une tuile (tous positifs : Dijkstra valide).
  function tileTerm(tx, ty) {
    var g = _fg.grid, fg = _fg;
    var cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
    var term = 0, k, dx, dy;
    if (fg.gas) {
      dx = cx - fg.gas.x; dy = cy - fg.gas.y;
      if (dx * dx + dy * dy > fg.gas.r * fg.gas.r) term += opts.wGas;
    }
    for (k = 0; k < fg.nEn; k++) {
      var er = fg.er[k];
      if (!(er > 0)) continue;
      dx = cx - fg.ex[k]; dy = cy - fg.ey[k];
      var d2 = dx * dx + dy * dy;
      if (d2 < er * er) {
        var ex = 1 - Math.sqrt(d2) / er;
        // v3 : poids par type / vie / vue de l'ennemi (somme ponderee des dangers)
        term += opts.wDanger * ex * (fg.tr[k] ? opts.tradeFactor : 1) * fg.ew[k];
      }
    }
    // v3 : anti-pince : cout d'une tuile entre deux ennemis (milieu du segment)
    for (k = 0; k < fg.nP; k++) {
      dx = cx - fg.pX[k]; dy = cy - fg.pY[k];
      var pd2 = dx * dx + dy * dy, pr2 = fg.pR[k] * fg.pR[k];
      if (pd2 < pr2) term += fg.pW[k] * (1 - Math.sqrt(pd2) / fg.pR[k]);
    }
    for (k = 0; k < fg.nHz; k++) {
      dx = cx - fg.hzX[k]; dy = cy - fg.hzY[k];
      var hzr = fg.hzR[k] + TILE * 0.3;
      if (dx * dx + dy * dy < hzr * hzr) term += opts.wHazard;
    }
    if (fg.hasTarget) {
      dx = cx - fg.tx; dy = cy - fg.ty;
      var dw = (Math.sqrt(dx * dx + dy * dy) - fg.want) / TILE;
      term += opts.wSpacing * dw * dw * (fg.kill ? opts.killSpacing : 1);
    }
    if (g) {
      var th = fg.th;
      var free = 0;
      if (tx + 1 < fg.tw && !_fWall[(tx + 1) * th + ty]) free++;
      if (tx - 1 >= 0 && !_fWall[(tx - 1) * th + ty]) free++;
      if (ty + 1 < th && !_fWall[tx * th + ty + 1]) free++;
      if (ty - 1 >= 0 && !_fWall[tx * th + ty - 1]) free++;
      if (free <= 1) term += opts.wDeadEnd;
    }
    for (k = 0; k < fg.nTm; k++) {
      dx = cx - fg.tmX[k]; dy = cy - fg.tmY[k];
      if (dx * dx + dy * dy < opts.teammateR * opts.teammateR) term += opts.wTeammate;
    }
    return term;
  }
  function _fSwap(i, j) {
    var a = _fHeap[i]; _fHeap[i] = _fHeap[j]; _fHeap[j] = a;
    var k = _fHeapK[i]; _fHeapK[i] = _fHeapK[j]; _fHeapK[j] = k;
    _fPos[_fHeap[i]] = i; _fPos[_fHeap[j]] = j;
  }
  function _fUp(i) {
    while (i > 0) { var p = (i - 1) >> 1; if (_fHeapK[p] <= _fHeapK[i]) break; _fSwap(p, i); i = p; }
  }
  function _fDown(i, hn) {
    while (true) {
      var l = i * 2 + 1, r = l + 1, m = i;
      if (l < hn && _fHeapK[l] < _fHeapK[m]) m = l;
      if (r < hn && _fHeapK[r] < _fHeapK[m]) m = r;
      if (m === i) break;
      _fSwap(m, i); i = m;
    }
  }
  // Inondation Dijkstra depuis la tuile du joueur, cadencee (fieldMs) et invalidee si tuile/sig change.
  function ensureField(state, grid, ox, oy, orng, hp, reloading, known, best, gas, hz, tpx, tpy, wantF, killF, now, ownRad, hasTarget, step, ownSpd, pingS) {
    var b = (grid && grid.__bounds) || {};
    var tw = Math.min(80, (b.w | 0) || 80), th = Math.min(80, (b.h | 0) || 80);
    var stx = Math.floor(ox / TILE), sty = Math.floor(oy / TILE);
    if (stx < 0) stx = 0; else if (stx >= tw) stx = tw - 1;
    if (sty < 0) sty = 0; else if (sty >= th) sty = th - 1;
    // contexte des termes
    var fg = _fg;
    fg.grid = grid; fg.tw = tw; fg.th = th; fg.gas = gas; fg.hasTarget = !!hasTarget; fg.tx = tpx; fg.ty = tpy; fg.want = wantF; fg.kill = !!killF;
    var nE = 0;
    var tradeOwn = !reloading && hp > 0.55;
    for (var i = 0; i < known.length && nE < 64; i++) {
      var k = known[i];
      if (!k) continue;
      var r = reachOf(k);
      if (!(r > 0)) continue;
      // v3 : ennemis visibles et connus hors vue (derniere position, poids reduit)
      var visF = k.visible ? 1 : opts.rememberWeight;
      var ex = k.x + (k.vx || 0) * (pingS || 0);
      var ey2 = k.y + (k.vy || 0) * (pingS || 0);
      var trade = tradeOwn && k.hpFrac >= 0 && (hp > k.hpFrac + 0.15 || k.hpFrac < opts.lowEnemyHp);
      var kTy = enemyTypeOf(k); if (!kTy) kTy = "mid";
      var kTw = TYPE_W[kTy] || 1;
      var kHp = k.hpFrac >= 0 ? Math.max(0, Math.min(1, k.hpFrac)) : 1;
      fg.ex[nE] = ex; fg.ey[nE] = ey2; fg.er[nE] = k.visible ? r : r * 0.85; fg.tr[nE] = trade ? 1 : 0;
      fg.ew[nE] = kTw * (0.5 + 0.5 * kHp) * visF; nE++;
    }
    fg.nEn = nE;
    // v3 : paires d'ennemis (anti-pince) precalculees une fois par inondation
    var nP = 0;
    for (var pa = 0; pa < nE && nP < 16; pa++) {
      for (var pb = pa + 1; pb < nE && nP < 16; pb++) {
        var pdx = fg.ex[pa] - fg.ex[pb], pdy = fg.ey[pa] - fg.ey[pb];
        var sep2 = pdx * pdx + pdy * pdy;
        if (sep2 < 122500 || sep2 > 5290000) continue; // 350 .. 2300 px
        var sep = Math.sqrt(sep2);
        var pr = sep * 0.33; if (pr < 160) pr = 160; else if (pr > 480) pr = 480;
        fg.pX[nP] = (fg.ex[pa] + fg.ex[pb]) * 0.5; fg.pY[nP] = (fg.ey[pa] + fg.ey[pb]) * 0.5;
        fg.pR[nP] = pr; fg.pW[nP] = (fg.ew[pa] + fg.ew[pb]) * 0.5 * opts.wBetween;
        nP++;
      }
    }
    fg.nP = nP;
    var nH = 0;
    if (hz) for (var j = 0; j < hz.length && nH < 32; j++) { var H0 = hz[j]; if (!H0 || H0.moving) continue; fg.hzX[nH] = H0.x; fg.hzY[nH] = H0.y; fg.hzR[nH] = H0.r || 0; nH++; }
    fg.nHz = nH;
    var nT = 0;
    try {
      var tms = state && (state.teammates || state.allies || state.teamPlayers);
      if (tms && tms.length) for (var q = 0; q < tms.length && nT < 16; q++) { var tp = pt(tms[q]); if (!tp) continue; fg.tmX[nT] = tp[0]; fg.tmY[nT] = tp[1]; nT++; }
    } catch (_) { nT = 0; }
    fg.nTm = nT;
    // signature : memes entrees -> meme champ (reutilise) ; calcul inline (pas de closure)
    var sig = 17;
    sig = (sig * 31 + (stx | 0)) | 0; sig = (sig * 31 + (sty | 0)) | 0;
    sig = (sig * 31 + (hasTarget ? 1 : 0)) | 0; sig = (sig * 31 + (killF ? 1 : 0)) | 0; sig = (sig * 31 + (reloading ? 1 : 0)) | 0;
    sig = (sig * 31 + Math.round(tpx / TILE)) | 0; sig = (sig * 31 + Math.round(tpy / TILE)) | 0;
    sig = (sig * 31 + Math.round(wantF / 120)) | 0; sig = (sig * 31 + Math.round(hp * 10)) | 0;
    if (gas) { sig = (sig * 31 + Math.round(gas.x / TILE)) | 0; sig = (sig * 31 + Math.round(gas.y / TILE)) | 0; sig = (sig * 31 + Math.round(gas.r / TILE)) | 0; }
    for (i = 0; i < nE; i++) {
      sig = (sig * 31 + Math.round(fg.ex[i] / TILE)) | 0; sig = (sig * 31 + Math.round(fg.ey[i] / TILE)) | 0;
      sig = (sig * 31 + Math.round(fg.er[i] / 120)) | 0; sig = (sig * 31 + fg.tr[i]) | 0;
      sig = (sig * 31 + Math.round(fg.ew[i] * 4)) | 0;
    }
    sig = (sig * 31 + nH) | 0;
    for (i = 0; i < nH; i++) { sig = (sig * 31 + Math.round(fg.hzX[i] / 120)) | 0; sig = (sig * 31 + Math.round(fg.hzY[i] / 120)) | 0; sig = (sig * 31 + Math.round(fg.hzR[i] / 120)) | 0; }
    sig = (sig * 31 + nT) | 0;
    var fc = fieldCache;
    if (fc.valid && fc.grid === grid && fc.tw === tw && fc.th === th) {
      // memes entrees -> meme champ : on reutilise sans recalcul
      if (fc.sig === sig) { stats.fieldReuse++; return fc; }
      // changement mineur (ennemis, cible) : on garde le champ jusqu'a fieldMs ;
      // un changement de tuile du joueur force le recalcul.
      if (fc.ownTile === stx * th + sty && (now - fc.t) < opts.fieldMs) { stats.fieldReuse++; return fc; }
    }
    stats.fieldFlood++;
    // inondation limitee a une boite autour du joueur : sur une grande carte (80x80), on ne remet a zero
    // et on ne balaye que ~(2*rayon+5)^2 tuiles au lieu de tw*th.
    var R = (fc.R && fc.grid === grid && fc.tw === tw && fc.th === th) ? fc.R : Math.min(78, Math.ceil((opts.fieldRadius > 0 ? opts.fieldRadius : 80)) + 2);
    var bx0 = stx - R; if (bx0 < 0) bx0 = 0;
    var bx1 = stx + R; if (bx1 >= tw) bx1 = tw - 1;
    var by0 = sty - R; if (by0 < 0) by0 = 0;
    var by1 = sty + R; if (by1 >= th) by1 = th - 1;
    fc.grid = grid; fc.sig = sig; fc.t = now; fc.tw = tw; fc.th = th; fc.valid = true; fc.ownTile = stx * th + sty;
    fc.bx0 = bx0; fc.bx1 = bx1; fc.by0 = by0; fc.by1 = by1; fc.R = R;
    var wtx, wty, wIdx, rows;
    for (wtx = bx0; wtx <= bx1; wtx++) {
      wIdx = wtx * th + by0; rows = by1 - by0 + 1;
      _fCost.fill(_fInf, wIdx, wIdx + rows); _fCame.fill(-1, wIdx, wIdx + rows); _fDone.fill(0, wIdx, wIdx + rows);
      _fPos.fill(-1, wIdx, wIdx + rows); _fTermSet.fill(0, wIdx, wIdx + rows);
    }
    // murs et buissons : balayage de la boite + 1 tuile de marge (voisins du terme cul-de-sac)
    var wx0 = bx0 > 0 ? bx0 - 1 : 0, wx1 = bx1 < tw - 1 ? bx1 + 1 : tw - 1;
    var wy0 = by0 > 0 ? by0 - 1 : 0, wy1 = by1 < th - 1 ? by1 + 1 : th - 1;
    for (wtx = wx0; wtx <= wx1; wtx++) {
      var gcol = grid ? grid[wtx] : null;
      for (wty = wy0; wty <= wy1; wty++) {
        wIdx = wtx * th + wty;
        var gtile = gcol ? gcol[wty] : null;
        _fWall[wIdx] = (gtile && gtile._c3033) ? 1 : 0;
        _fBush[wIdx] = (gtile && (gtile._c3034 === true || gtile._c3035 === true || gtile.bush === true || gtile.inBush === true || gtile.bushTile === true)) ? 1 : 0;
      }
    }
    var sIdxX = stx, sIdxY = sty;
    if (_fWall[sIdxX * th + sIdxY]) {
      var nf = nearestFreeTile(grid, sIdxX, sIdxY, tw, th, 3);
      if (nf) { sIdxX = nf[0]; sIdxY = nf[1]; } else { fc.valid = false; return fc; }
    }
    var sIdx = sIdxX * th + sIdxY;
    fc.ownIdx = sIdx;
    _fTerm[sIdx] = _fWall[sIdx] ? 0 : tileTerm(sIdxX, sIdxY); _fTermSet[sIdx] = 1;
    _fCost[sIdx] = 0; _fCame[sIdx] = -1;
    var hn = 0;
    _fHeap[0] = sIdx; _fHeapK[0] = 0; _fPos[sIdx] = 0; hn = 1;
    var expanded = 0, maxTiles = opts.fieldMaxTiles | 0, maxK = opts.fieldRadius > 0 ? opts.fieldRadius : 1e9;
    while (hn > 0 && expanded < maxTiles) {
      var cur = _fHeap[0]; var curK = _fHeapK[0];
      if (curK > maxK) break;
      hn--;
      if (hn > 0) { _fHeap[0] = _fHeap[hn]; _fHeapK[0] = _fHeapK[hn]; _fPos[_fHeap[0]] = 0; _fDown(0, hn); }
      _fPos[cur] = -1;
      if (_fDone[cur]) continue;
      _fDone[cur] = 1; expanded++;
      var cx = (cur / th) | 0, cy = cur % th;
      for (var k2 = 0; k2 < 8; k2++) {
        var nx = cx + _DX[k2], ny = cy + _DY[k2];
        if (nx < bx0 || ny < by0 || nx > bx1 || ny > by1) continue;
        var ni = nx * th + ny;
        if (_fDone[ni]) continue;
        if (_fWall[ni]) continue;
        if (_DX[k2] && _DY[k2]) {
          if (_fWall[(cx + _DX[k2]) * th + cy] || _fWall[cx * th + (cy + _DY[k2])]) continue;
        }
        if (!_fTermSet[ni]) { _fTerm[ni] = tileTerm(nx, ny); _fTermSet[ni] = 1; }
        var ng = curK + _DS[k2] + _fTerm[ni];
        if (ng < _fCost[ni]) {
          _fCost[ni] = ng; _fCame[ni] = cur;
          var p = _fPos[ni];
          if (p < 0) { p = hn; hn++; _fPos[ni] = p; }
          _fHeap[p] = ni; _fHeapK[p] = ng; _fUp(p);
        }
      }
    }
    return fc;
  }
  function fieldCostAt(x, y) {
    var fc = fieldCache;
    if (!fc.valid) return -1;
    var tw = fc.tw, th = fc.th;
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= tw || ty >= th) return Math.hypot(x - _cc.ox, y - _cc.oy) / TILE;
    if (tx < fc.bx0 || tx > fc.bx1 || ty < fc.by0 || ty > fc.by1) return -1;
    var idx = tx * th + ty;
    if (idx === fc.ownIdx) return 0;
    if (_fDone[idx] !== 1 || _fCost[idx] >= _fInf * 0.5) return -1;
    return _fCost[idx];
  }
  // Premier pas du chemin (arbre de l'inondation) vers (gx, gy).
  function routeFirst(grid, ox, oy, gx, gy) {
    _routeInfo.ok = false; _routeInfo.x = gx; _routeInfo.y = gy; _routeInfo.len = 0;
    var fc = fieldCache;
    if (!fc.valid || !grid || fc.grid !== grid) return false;
    var tw = fc.tw, th = fc.th;
    var gtx = Math.floor(gx / TILE), gty = Math.floor(gy / TILE);
    if (gtx < -2 || gty < -2 || gtx > tw + 1 || gty > th + 1) return false;
    if (gtx < 0) gtx = 0; else if (gtx >= tw) gtx = tw - 1;
    if (gty < 0) gty = 0; else if (gty >= th) gty = th - 1;
    if (gtx < fc.bx0 || gtx > fc.bx1 || gty < fc.by0 || gty > fc.by1) return false;
    var gidx = gtx * th + gty;
    if (_fDone[gidx] !== 1 || (grid && E.isBlocked(grid, gtx, gty))) {
      var nf = nearestFreeTile(grid, gtx, gty, tw, th, 2);
      if (!nf) return false;
      if (nf[0] < fc.bx0 || nf[0] > fc.bx1 || nf[1] < fc.by0 || nf[1] > fc.by1) return false;
      gidx = nf[0] * th + nf[1];
      if (_fDone[gidx] !== 1) return false;
    }
    var sidx = fc.ownIdx;
    if (gidx === sidx) { _routeInfo.x = gx; _routeInfo.y = gy; _routeInfo.ok = true; return true; }
    var cur = gidx, prev = -1, len = 0, guard = 0;
    while (cur !== sidx && guard++ < 7000) {
      prev = cur;
      var par = _fCame[cur];
      if (par < 0) return false;
      cur = par; len++;
    }
    if (cur !== sidx || prev < 0) return false;
    _routeInfo.x = ((prev / th) | 0) * TILE + TILE / 2;
    _routeInfo.y = (prev % th) * TILE + TILE / 2;
    _routeInfo.len = len; _routeInfo.ok = true;
    return true;
  }
  // Simulation courte d'une destination candidate (projectiles + zones) : coups possibles et marge.
  // Les positions des menaces par tick sont precalculees une fois par plan (_tiPX/_tiPY, _tz*).
  function simulatePath(ox, oy, ux, uy, stepLen, ownRad) {
    var nI = _thrIN, nZ = _thrZN;
    if (nI === 0 && nZ === 0) { _simHits = 0; _simMargin = 1e9; return; }
    var i, j, s, ns = _simSamples;
    for (i = 0; i < nI; i++) _simHitSeen[i] = 0;
    for (j = 0; j < nZ; j++) _simHitSeen[64 + j] = 0;
    var hits = 0, minM = 1e9, ownR = ownRad;
    var pad = opts.dodgeMargin + 12; if (pad < 40) pad = 40;
    for (s = 1; s <= ns; s++) {
      var t2 = s;
      var px = ox + ux * stepLen * s, py = oy + uy * stepLen * s;
      for (i = 0; i < nI; i++) {
        var idx = i * 31 + s;
        var ddx = px - _tiPX[idx];
        if (ddx > 1e8 || ddx < -1e8) continue;
        var ddy = py - _tiPY[idx];
        var d2 = ddx * ddx + ddy * ddy;
        var rr = _tiR[i];
        var lim = rr + pad;
        if (d2 < lim * lim) {
          var mm = Math.sqrt(d2) - rr;
          if (mm < minM) minM = mm;
          if (d2 < rr * rr && !_simHitSeen[i]) { _simHitSeen[i] = 1; hits++; }
        }
      }
      for (j = 0; j < nZ; j++) {
        if (t2 < _tz0[j] || t2 > _tz1[j]) continue;
        var zx = px - _tzX[j], zy = py - _tzY[j];
        var zr = _tzR[j] + ownR;
        if (zx * zx + zy * zy < zr * zr) {
          if (!_simHitSeen[64 + j]) { _simHitSeen[64 + j] = 1; hits++; }
          if (minM > 0) minM = 0;
        }
      }
    }
    _simHits = hits; _simMargin = minM;
  }
  function resetCands() { _candN = 0; }
  function addCandidate(kind, x, y, bonus, planCode, angDeg) {
    if (_candN >= 48) return;
    if (!isFinite(x) || !isFinite(y)) return; // v50 audit : candidat toujours fini
    var g = _cc.grid, ownRad = _cc.ownRad;
    var fc = fieldCache;
    var fcValid = !!(fc.valid && fc.tw > 0 && fc.th > 0);
    var tw = fcValid ? fc.tw : 80, th = fcValid ? fc.th : 80;
    var tix = Math.floor(x / TILE), tiy = Math.floor(y / TILE);
    if (tix < 0) tix = 0; else if (tix >= tw) tix = tw - 1;
    if (tiy < 0) tiy = 0; else if (tiy >= th) tiy = th - 1;
    var tid = tix * th + tiy;
    // v49 : tableaux du champ (_fWall/_fBush/_fTerm/_fTermSet) valides seulement dans la boite inondee
    var inBox = fcValid && tix >= fc.bx0 && tix <= fc.bx1 && tiy >= fc.by0 && tiy <= fc.by1;
    if (inBox) { if (_fWall[tid]) return; }
    else if (g && E.blockedAt(g, x, y, ownRad)) return;
    var base = fieldCostAt(x, y);
    if (base < 0) {
      // hors du rayon du champ : estimation en ligne droite (le chemin sera trace par A*)
      if (!fcValid) return;
      var ddx0 = x - _cc.ox, ddy0 = y - _cc.oy;
      base = Math.sqrt(ddx0 * ddx0 + ddy0 * ddy0) / TILE;
    }
    if (kind === 1) base = (inBox && _fTermSet[tid]) ? _fTerm[tid] : tileTerm(tix, tiy);
    var dx = x - _cc.ox, dy = y - _cc.oy;
    var dl = Math.sqrt(dx * dx + dy * dy);
    var ux = dl > 1e-6 ? dx / dl : 0, uy = dl > 1e-6 ? dy / dl : 0;
    simulatePath(_cc.ox, _cc.oy, ux, uy, _cc.step, ownRad);
    var hits = _simHits, margin = _simMargin;
    var mOk = margin >= opts.dodgeMargin ? 1 : 0;
    var gdx = x - _cc.goalX, gdy = y - _cc.goalY;
    var prog = (Math.sqrt(gdx * gdx + gdy * gdy) - _cc.dGoalTile) / TILE;
    var bush = 0;
    if (kind !== 1 && inBox && _fBush[tid]) bush = -opts.wBush;
    var pc = (lastPlanCode && planCode !== lastPlanCode) ? opts.planChange : 0;
    var risk = hits * opts.wHit + (mOk ? 0 : Math.max(0, opts.dodgeMargin - margin) * 0.2);
    // v3 : un candidat d'esquive ne doit pas exposer a un troisieme ennemi (somme ponderee au point vise)
    var expo = 0;
    if (kind === 4 && _thN > 0) {
      for (var ti2 = 0; ti2 < _thN; ti2++) {
        var tdx = x - _thX[ti2], tdy = y - _thY[ti2];
        expo += _thTW[ti2] * _thHP[ti2] * _thVis[ti2] / (1 + (tdx * tdx + tdy * tdy) / 490000);
      }
      expo *= opts.wExpose;
    }
    var c = _cands[_candN];
    c.kind = kind; c.planCode = planCode; c.x = x; c.y = y; c.hits = hits; c.margin = (margin > 1e8 ? 1e8 : margin); c.marginOk = mOk; c.ang = angDeg;
    c.base = base; c.order = _candN + 1;
    c.cost = base + prog + bonus + bush + pc + risk + expo;
    _candN++;
  }
  // Candidats d'esquive : perpendiculaires aux projectiles proches, fuite des zones et dangers du decor.
  function addDodgeCandidates(ox, oy, ownRad, hz, grid) {
    var added = 0, lim = opts.dodgeCands > 0 ? opts.dodgeCands : 4;
    var i, k, L, Z, ddx, ddy, a, x, y;
    for (i = 0; i < _thrIN && added < lim; i++) {
      L = _thrIObj[i]; if (!L) continue;
      var hd = Math.atan2(L.vy || 0, L.vx || 0) * R2D;
      for (var s = -1; s <= 1; s += 2) {
        a = norm360(hd + 90 * s);
        x = ox + Math.cos(a * D2R) * TILE; y = oy + Math.sin(a * D2R) * TILE;
        addCandidate(4, x, y, 0, 5e6 + tileIdXY(grid, x, y), a);
        added++;
        if (added >= lim) break;
      }
    }
    for (k = 0; k < _thrZN && added < lim + 2; k++) {
      Z = _thrZObj[k]; if (!Z) continue;
      ddx = ox - Z.x; ddy = oy - Z.y;
      if (ddx * ddx + ddy * ddy > TILE * TILE * 4) continue;
      a = Math.atan2(ddy, ddx) * R2D;
      x = ox + Math.cos(a * D2R) * TILE; y = oy + Math.sin(a * D2R) * TILE;
      addCandidate(4, x, y, 0, 5e6 + tileIdXY(grid, x, y), a);
      added++;
    }
    if (hz) {
      for (k = 0; k < hz.length && added < lim + 4; k++) {
        var H = hz[k]; if (!H || H.moving) continue;
        ddx = ox - H.x; ddy = oy - H.y;
        var hr = H.r + TILE * 2;
        if (ddx * ddx + ddy * ddy > hr * hr) continue;
        a = Math.atan2(ddy, ddx) * R2D;
        x = ox + Math.cos(a * D2R) * TILE; y = oy + Math.sin(a * D2R) * TILE;
        addCandidate(4, x, y, 0, 5e6 + tileIdXY(grid, x, y), a);
        added++;
      }
    }
  }
  // Prefiltre + precalcul : seuls les tirs et zones proches comptent ; positions par tick precalculees.
  function collectThreats(ox, oy, items, zones, ownRad, step) {
    var i, t;
    _thrIN = 0; _thrZN = 0;
    var ticks = opts.dodgeHorizon | 0; if (ticks < 1) ticks = 1; if (ticks > 30) ticks = 30;
    _simSamples = ticks; // un point par tick : un tir rapide ne passe pas entre deux echantillons
    var pad = opts.dodgeMargin + 12; if (pad < 40) pad = 40;
    // un candidat bouge au plus de step * ticks px : seules les menaces plus proches peuvent le toucher
    var reach = pad + (step > 0 ? step : 27) * ticks; if (reach < 120) reach = 120;
    if (items) {
      for (i = 0; i < items.length && _thrIN < 64; i++) {
        var L = items[i]; if (!L) continue;
        if (L.ttl && L.ttl < 1) continue;
        var vx = L.vx || 0, vy = L.vy || 0, lx = L.x, ly = L.y, pre = L.pre || 0, ttl = L.ttl || 0;
        var dx = lx - ox, dy = ly - oy;
        var rr0 = (L.baseRad || 30) + ownRad;
        if (dx * dx + dy * dy > 820 * 820) continue;
        // distance minimale de la trajectoire du tir au joueur sur l'horizon (filtre fort)
        var sp2 = vx * vx + vy * vy;
        var ts = 0;
        if (sp2 > 1e-6) { ts = -(dx * vx + dy * vy) / sp2; if (ts < 0) ts = 0; else if (ts > ticks) ts = ticks; }
        var dmin2 = (dx + vx * ts) * (dx + vx * ts) + (dy + vy * ts) * (dy + vy * ts);
        var limT = rr0 + reach;
        if (dmin2 > limT * limT) continue;
        var k = _thrIN++;
        _thrIObj[k] = L;
        _tiR[k] = rr0;
        for (t = 1; t <= ticks; t++) {
          var tt = t;
          var idx = k * 31 + t;
          if ((pre && tt <= pre) || (ttl && tt > ttl)) { _tiPX[idx] = 1e9; _tiPY[idx] = 1e9; }
          else { _tiPX[idx] = lx + vx * tt; _tiPY[idx] = ly + vy * tt; }
        }
      }
    }
    if (zones) {
      for (i = 0; i < zones.length && _thrZN < 32; i++) {
        var Z = zones[i]; if (!Z || Z.kind === "enemy") continue;
        if (Z.t1 != null && Z.t1 < 1) continue;
        var zdx = Z.x - ox, zdy = Z.y - oy, lim = Z.r + reach;
        if (zdx * zdx + zdy * zdy > lim * lim) continue;
        var j = _thrZN++;
        _thrZObj[j] = Z;
        _tzX[j] = Z.x; _tzY[j] = Z.y; _tzR[j] = Z.r; _tz0[j] = Z.t0 != null ? Z.t0 : 1; _tz1[j] = Z.t1 != null ? Z.t1 : ticks;
      }
    }
  }
  // Ordre unique : aucun coup > moins de coups > marge suffisante > cout (puis departage strict).
  function candBetter(a, b) {
    if (a.hits !== b.hits) return a.hits < b.hits;
    if (a.marginOk !== b.marginOk) return a.marginOk > b.marginOk;
    if (a.cost < b.cost - 1e-9) return true;
    if (a.cost > b.cost + 1e-9) return false;
    return a.order < b.order;
  }
  // Butin : liste optionnelle dans l'etat (state.loot / pickups / powerCubes / items / boxes).
  function findLoot(state, ox, oy) {
    _lootOut.found = false; _lootOut.x = 0; _lootOut.y = 0; _lootOut.d = 0; _lootOut.cost = 0;
    var lists = null;
    try {
      var a = state.loot || state.lootItems || state.pickups || state.powerCubes || state.powerCubesList || state.items || state.boxes;
      if (Array.isArray(a) && a.length) lists = a;
    } catch (_) { lists = null; }
    if (!lists) return _lootOut;
    var bestD = opts.lootRange, bx = 0, by = 0, found = false;
    for (var i = 0; i < lists.length; i++) {
      var p = pt(lists[i]); if (!p) continue;
      var d = Math.hypot(p[0] - ox, p[1] - oy);
      if (d <= bestD) { bestD = d; bx = p[0]; by = p[1]; found = true; }
    }
    if (found) { _lootOut.found = true; _lootOut.x = bx; _lootOut.y = by; _lootOut.d = bestD; }
    return _lootOut;
  }

  function norm360(a) { return ((a % 360) + 360) % 360; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function pt(v) {
    if (!v) return null;
    if (typeof v.x === "number" && typeof v.y === "number") return [v.x, v.y];
    if (typeof v[0] === "number" && typeof v[1] === "number") return [v[0], v[1]];
    if (v.pos) return pt(v.pos);
    if (v.position) return pt(v.position);
    return null;
  }
  function normMode(state) {
    var v = null;
    try {
      v = state.mode || state.gameMode || state.Mode || state.modeName || null;
      if (v == null && state._c2989) v = state._c2989.BattleMode || state._c2989.mode || state._c2989.gameMode || null;
      if (v == null) v = state.BattleMode || null;
      if (v == null && state.game && typeof state.game === "object") v = state.game.mode || state.game.name || null;
    } catch (_) {}
    if (v && typeof v === "object") v = v.name || v.id || v.type || null;
    if (typeof v === "number") v = null;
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
  function ownRangeOf(state) {
    var out = 0, src = "defaut";
    try {
      if (typeof state.__vbOwnRange === "number" && state.__vbOwnRange > 0 && isFinite(state.__vbOwnRange)) { out = state.__vbOwnRange; src = "tir joueur (maxRange)"; }
      if (!out) {
        var c = [state.ownRange, state.attackRange, state.brawlerRange, state.rangeMax, state.range];
        var nm = ["ownRange", "attackRange", "brawlerRange", "rangeMax", "range"];
        for (var i = 0; i < c.length; i++) if (typeof c[i] === "number" && c[i] > 0 && isFinite(c[i])) { out = c[i]; src = "state." + nm[i]; break; }
      }
      if (!out) {
        var ow = state.own;
        if (ow && typeof ow === "object") {
          var c2 = [ow.range, ow.attackRange, ow.rangeMax];
          for (var j = 0; j < c2.length; j++) if (typeof c2[j] === "number" && c2[j] > 0 && isFinite(c2[j])) { out = c2[j]; src = "state.own"; break; }
        }
      }
    } catch (_) {}
    // v3 : la table par brawler remplace seulement la valeur par defaut (la lecture du jeu reste prioritaire)
    if (!out || src === "defaut") {
      try {
        var ob = state.ownName || state.brawler || state.brawlerName || state.ownBrawler || state.hero || (state.own && (state.own.name || state.own.brawler)) || "";
        var op = ob ? profileOf(ob) : null;
        if (op && op.r > 0) { out = op.r; src = "table brawler"; }
      } catch (_) {}
    }
    if (!out) out = opts.range;
    try { state.__vbOwnSrc = src; } catch (_) {}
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
  function reloadingOf(state) {
    try { return state.ownReloading === true || state.reloading === true || state.ownAmmo === 0 || state.ammo === 0; } catch (_) { return false; }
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
  function wallFree(state, ox, oy, orad, step, ang, ticks) {
    var grid = E.gridOf(state);
    if (!grid) return true;
    try { return !P.dirBlocked(grid, ox, oy, orad, step, ang * D2R, ticks); } catch (_) { return true; }
  }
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
  function tileBlocked(grid, x, y) { return E.isBlocked(grid, Math.floor(x / TILE), Math.floor(y / TILE)); }
  // Ligne de vue : aucun mur entre (x0,y0) et (x1,y1), avec marge laterale (comme BRF, 14 px).
  function losFree(grid, x0, y0, x1, y1, margin) {
    if (!grid) return true;
    var dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
    if (!isFinite(d)) return false; // v50 audit : NaN / Infinity = pas de ligne de vue fiable
    if (!(d > 0)) return true;
    var m = margin == null ? opts.losMargin : margin;
    var ux = dx / d, uy = dy / d, px = -uy * m, py = ux * m;
    var n = Math.ceil(d / opts.losStep);
    if (!isFinite(n) || n > 512) n = 512; // v50 audit : iterations bornees
    for (var i = 2; i < n; i++) {
      var f = i / n, x = x0 + dx * f, y = y0 + dy * f;
      if (tileBlocked(grid, x, y)) return false;
      if (m > 0 && (tileBlocked(grid, x + px, y + py) || tileBlocked(grid, x - px, y - py))) return false;
    }
    return true;
  }
  // ---------- grille : A* (8 directions) avec evasion du gaz ----------
  function tileOf(grid, x, y) {
    var b = (grid && grid.__bounds) || {};
    var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
    if (tx > 80) tx = 80; if (ty > 80) ty = 80;
    var ix = Math.floor(x / TILE), iy = Math.floor(y / TILE);
    return [Math.max(0, Math.min(tx - 1, ix)), Math.max(0, Math.min(ty - 1, iy)), tx, ty];
  }
  function nearestFreeTile(grid, ix, iy, tx, ty, maxR) {
    if (ix < 0 || iy < 0 || ix >= tx || iy >= ty) return null;
    if (!E.isBlocked(grid, ix, iy)) return [ix, iy];
    for (var r = 1; r <= (maxR || 6); r++) {
      for (var dx = -r; dx <= r; dx++) {
        for (var dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          var nx = ix + dx, ny = iy + dy;
          if (nx < 0 || ny < 0 || nx >= tx || ny >= ty) continue;
          if (!E.isBlocked(grid, nx, ny)) return [nx, ny];
        }
      }
    }
    return null;
  }
  // Retourne { path: [[x,y],...], nodes } ; path vide si pas de chemin.
  function findPath(grid, sx, sy, gx, gy, gas) {
    if (!grid) return { path: [], nodes: 0 };
    var s = tileOf(grid, sx, sy), g = tileOf(grid, gx, gy);
    var tx = s[2], ty = s[3];
    var st = nearestFreeTile(grid, s[0], s[1], tx, ty, 3);
    var gl = nearestFreeTile(grid, g[0], g[1], tx, ty, 6);
    if (!st || !gl) return { path: [], nodes: 0 };
    var N = tx * ty;
    if (N > _aN) return { path: [], nodes: 0 };
    stats.pathCalls++;
    var gScore = _gScore, fScore = _fScore, came = _came, closed = _closed;
    gScore.fill(1e9, 0, N); fScore.fill(1e9, 0, N); came.fill(-1, 0, N); closed.fill(0, 0, N);
    function openOut(ix, iy) {
      if (!gas || !(gas.r > 0)) return false;
      return Math.hypot(ix * TILE + TILE / 2 - gas.x, iy * TILE + TILE / 2 - gas.y) > gas.r * opts.gasMargin;
    }
    // tas binaire simple (indices de tuiles, priorite f) : tampon reutilise
    var heap = _heap, hn = 0;
    function push(idx) { heap[hn] = idx; var i = hn++; while (i > 0) { var p = (i - 1) >> 1; if (fScore[heap[p]] <= fScore[heap[i]]) break; var tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp; i = p; } }
    function pop() {
      var top = heap[0]; hn--; if (hn > 0) { heap[0] = heap[hn]; var i = 0; while (true) { var l = i * 2 + 1, rr = l + 1, m = i; if (l < hn && fScore[heap[l]] < fScore[heap[m]]) m = l; if (rr < hn && fScore[heap[rr]] < fScore[heap[m]]) m = rr; if (m === i) break; var tmp = heap[m]; heap[m] = heap[i]; heap[i] = tmp; i = m; } } return top;
    }
    var sIdx = st[0] * ty + st[1], gIdx = gl[0] * ty + gl[1];
    gScore[sIdx] = 0; fScore[sIdx] = Math.hypot(st[0] - gl[0], st[1] - gl[1]);
    push(sIdx);
    var nodes = 0, found = false;
    var DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
    while (hn > 0 && nodes < opts.searchNodes) {
      var cur = pop();
      if (closed[cur]) continue;
      closed[cur] = 1; nodes++;
      if (cur === gIdx) { found = true; break; }
      var cx = (cur / ty) | 0, cy = cur % ty;
      for (var k = 0; k < 8; k++) {
        var nx = cx + DIRS[k][0], ny = cy + DIRS[k][1];
        if (nx < 0 || ny < 0 || nx >= tx || ny >= ty) continue;
        var ni = nx * ty + ny;
        if (closed[ni]) continue;
        if (E.isBlocked(grid, nx, ny)) continue;
        if (openOut(nx, ny)) continue; // tuile dans le gaz : interdite
        if (DIRS[k][0] && DIRS[k][1]) {
          // pas de coupe de coin en diagonale
          if (E.isBlocked(grid, cx + DIRS[k][0], cy) || E.isBlocked(grid, cx, cy + DIRS[k][1])) continue;
        }
        var ng = gScore[cur] + DIRS[k][2];
        if (ng < gScore[ni]) {
          came[ni] = cur; gScore[ni] = ng;
          fScore[ni] = ng + Math.hypot(nx - gl[0], ny - gl[1]);
          push(ni);
        }
      }
    }
    if (!found) return { path: [], nodes: nodes };
    var rev = [], ci = gIdx, guard = 0;
    while (ci >= 0 && guard++ < 5000) { rev.push([(ci / ty) | 0, ci % ty]); if (ci === sIdx) break; ci = came[ci]; }
    rev.reverse();
    var path = [];
    for (var p = 1; p < rev.length; p++) path.push([rev[p][0] * TILE + TILE / 2, rev[p][1] * TILE + TILE / 2]);
    return { path: path, nodes: nodes };
  }
  // Chemin lisse : point le plus loin du chemin visible sans mur depuis la position.
  function smoothWaypoint(grid, ox, oy, orad, path) {
    if (!path || !path.length) return null;
    var pick = path[0];
    for (var i = 1; i < path.length && i < 4; i++) {
      if (!losFree(grid, ox, oy, path[i][0], path[i][1], orad * 0.6)) break;
      pick = path[i];
    }
    return pick;
  }

  // ---------- KillAura (etat d'attaque, comme BRF) ----------
  function auraOf(state, tgt, orng, hp, losOk, reloading, grid) {
    if (!(orng > 0)) return "NO RANGE";
    if (!tgt) return "AIR";
    var d = tgt.d;
    if (d > orng * 1.35) return "FAR";
    if (reloading) return "RELOAD";
    if (!losOk) return "WALL";
    if (hp > 0 && hp < 0.35 && d > 1500) return "REGEN";
    if (d <= orng) return "FIRE";
    return "AMMO";
  }
  // ---------- score des cibles (comme BRF 0x90c) ; v28 : bonus de verrouillage plus fort, cible conservee ----------
  var BASE_SCORE = { kill: 230, wallkill: 230, wallbreak: 210, fight: 210, hit: 150, group: 150 };
  function scoreTargets(list, ox, oy, orng, grid, hp, now, aimAng) {
    var out = [], BASE = BASE_SCORE;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.visible === false) continue; // ennemi non visible = position memorisee -> SEARCH, pas de combat fantome
      var d = Math.hypot(e.x - ox, e.y - oy);
      if (!isFinite(d) || d > orng * 1.35) continue; // v50 audit : rejette NaN / Infinity
      var losOk = losFree(grid, ox, oy, e.x, e.y, opts.losMargin);
      var bush = isInBush(grid, e);
      var clearShot = losOk ? true : (bush ? hasClearShot(grid, ox, oy, e, opts.losMargin) : false);
      var low = e.hpFrac >= 0 && (e.hpFrac <= opts.lowEnemyHp || (e.hp > 0 && e.hp <= opts.lowEnemyAbs));
      var seen = losOk || clearShot;
      var type;
      if (seen) type = low ? "kill" : (d <= orng * 0.7 ? "fight" : (d <= orng ? "hit" : "group"));
      else type = low ? "wallkill" : "wallbreak";
      var hitBonus = seen ? 20 : 0;
      var sc = BASE[type] + hitBonus - (e.hpFrac >= 0 ? e.hpFrac * 10 : 0) - (d / orng) * 5;
      // v29 : score continu - plus proche du reticule, plus dangereuse (portee), tirable dans un buisson
      if (aimAng != null) {
        var angE = Math.atan2(e.y - oy, e.x - ox) * R2D;
        var da = ((angE - aimAng + 540) % 360) - 180;
        sc += Math.cos(da * D2R) * 9;
      }
      if (e.range > 0 && e.range + 120 >= d) sc += 6;
      if (low && seen) sc += 4;
      if (bush && seen) sc += 3;
      if (lastTarget != null && e.id === lastTarget && now - lastT < opts.targetHoldMs) sc += opts.holdBonus;
      out.push({ id: e.id, name: e.name || "", x: e.x, y: e.y, vx: e.vx || 0, vy: e.vy || 0, d: d, hpFrac: e.hpFrac, low: low, los: losOk, clearShot: clearShot, bush: bush, type: type, score: sc, visible: e.visible !== false,
        range: e.range > 0 ? e.range : 0, br: e.br > 0 ? e.br : 40, tank: !!e.tank, melee: !!e.melee });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return out;
  }
  function predictAim(state, t, orng) {
    var bs = opts.bulletSpeed;
    try { if (state && state.__vbShot && state.__vbShot.speed > 0) bs = state.__vbShot.speed; } catch (_) {}
    if (!(bs > 0)) bs = opts.bulletSpeed;
    var ox = lastState ? lastState.ox : 0, oy = lastState ? lastState.oy : 0;
    var t0 = 0, px = t.x, py = t.y;
    for (var i = 0; i < 10; i++) {
      px = t.x + t.vx * t0; py = t.y + t.vy * t0;
      var nt = Math.hypot(px - ox, py - oy) / bs;
      if (!isFinite(nt) || nt < 0) nt = 0;
      if (nt > opts.maxLeadT) nt = opts.maxLeadT;
      t0 = nt;
    }
    return { x: t.x + t.vx * t0, y: t.y + t.vy * t0, t: t0 };
  }

  function plan(state, col, ownPos, ownSpd, ownRad, cfg) {
    var now = Date.now();
    stats.plan++;
    var ox = ownPos ? ownPos[0] : 0, oy = ownPos ? ownPos[1] : 0, i;
    if (typeof ox !== "number" || !isFinite(ox)) ox = 0; // v50 audit : position joueur assainie
    if (typeof oy !== "number" || !isFinite(oy)) oy = 0;
    if (typeof ownRad !== "number" || !(ownRad > 0) || !isFinite(ownRad)) ownRad = 40; // v50 audit : rayon joueur assaini
    var grid = E.gridOf(state);
    var step = ownSpd * E.TICK; if (!(step > 0)) step = 27;
    var orng = ownRangeOf(state);
    var hp = hpFracOf(state);
    var mode = normMode(state);
    var center = mapCenterOf(state);
    var hz = [];
    try { hz = (col && col.hazardsRaw) || E.collectHazards(state) || []; } catch (_) { hz = []; }
    var reloading = reloadingOf(state);

    // ---- 1. ennemis : memoire + vitesse ----
    var vis = (col && col.enemies) || [];
    var seen = {};
    for (i = 0; i < vis.length; i++) {
      var e = vis[i];
      if (!e || typeof e.x !== "number" || typeof e.y !== "number" || !isFinite(e.x) || !isFinite(e.y)) continue; // v50 audit : ennemi non fini ignore
      var id = e.id != null ? String(e.id) : ("e" + i);
      var prev = memory[id], vx = 0, vy = 0;
      if (prev && now > prev.t) {
        var dt = (now - prev.t) / 1000;
        if (dt > 0.02 && dt < 2) { vx = (e.x - prev.x) / dt; vy = (e.y - prev.y) / dt; }
        else { vx = prev.vx; vy = prev.vy; }
      }
      // v34 : entree memoire reutilisee (plus d'objet par ennemi et par plan)
      var mm2 = memory[id];
      if (!mm2) { mm2 = memory[id] = { x: 0, y: 0, t: 0, vx: 0, vy: 0, hpFrac: -1, hp: 0, tank: false, melee: false, range: 0, br: 40, name: "", bush: 0 }; }
      mm2.x = e.x; mm2.y = e.y; mm2.t = now; mm2.vx = vx; mm2.vy = vy; mm2.hpFrac = e.hpFrac; mm2.hp = e.hp || 0;
      mm2.tank = !!e.tank; mm2.melee = !!e.melee; mm2.range = e.range > 0 ? e.range : 0; mm2.br = e.br > 0 ? e.br : 40;
      mm2.name = e.name || e.brawler || "";
      mm2.bush = (e.bush === true || e.inBush === true || e.hidden === true || e.hiddenInBush === true || e.stealth === true) ? 1 : 0;
      seen[id] = 1;
    }
    var known = [];
    for (var mid in memory) {
      var m = memory[mid];
      var age = now - m.t;
      if (age > opts.memMs) { delete memory[mid]; continue; }
      var visible = !!seen[mid];
      var ageS = age / 1000;
      var px = m.x + (visible ? 0 : m.vx * Math.min(ageS, 1.5) * 0.6);
      var py = m.y + (visible ? 0 : m.vy * Math.min(ageS, 1.5) * 0.6);
      known.push({ id: mid, name: m.name || "", bush: m.bush || 0, x: px, y: py, vx: visible ? m.vx : 0, vy: visible ? m.vy : 0, hpFrac: m.hpFrac, hp: m.hp,
        range: m.range || 0, br: m.br || 40, tank: !!m.tank, melee: !!m.melee,
        visible: visible, age: age, d: Math.hypot(px - ox, py - oy) });
    }
    known.sort(function (a, b) { return a.d - b.d; });
    var tgt = known.length ? known[0] : null;

    // ---- 2. gaz (mode showdown / zone) ----
    var gasP = pt(state.gas || state.gasCenter || state.poison || state.safeZone || state.showdownZone);
    var gasR = 0;
    try {
      var go = state.gas || state.poison || state.safeZone || state.showdownZone;
      if (go) gasR = go.r || go.radius || go[2] || 0;
    } catch (_) { gasR = 0; }
    var gas = (gasP && gasR > 0) ? { x: gasP[0], y: gasP[1], r: gasR } : null;
    var dGas = gas ? Math.hypot(ox - gas.x, oy - gas.y) : 0;
    var outOfGas = !!(gas && dGas > gas.r * opts.gasMargin);

    // ---- 3. cibles scorees + verrouillage (v28 : la cible choisie est gardee targetHoldMs) ----
    var ownName = "";
    try {
      ownName = bkey(state.ownName || state.brawler || state.brawlerName || state.ownBrawler || state.hero || (state.own && (state.own.name || state.own.brawler)) || "");
    } catch (_) {}
    // v3 : profil du brawler joue (table ou lecture du jeu) : classe, vitesse, sante
    var ownProf = ownName ? profileOf(ownName) : null;
    if (ownProf && !ownProf.c) ownProf = null;
    var ownCls = ownProf ? ownProf.c : (orng <= 600 ? "melee" : (orng >= 1600 ? "long" : "mid"));
    if (ownCls === "thrower") ownCls = "mid";
    var ownSpdEff = ownSpd > 0 ? ownSpd : (ownProf && ownProf.s > 0 ? ownProf.s : opts.ownSpeedRef);
    if (!(ownSpdEff > 0) || !isFinite(ownSpdEff)) ownSpdEff = opts.ownSpeedRef;
    var ownSpdFactor = 1 - (ownSpdEff - opts.ownSpeedRef) / 8000;
    if (!(ownSpdFactor >= 0.94)) ownSpdFactor = 0.94; else if (ownSpdFactor > 1.06) ownSpdFactor = 1.06;
    var aimAng = aimAngleOf(state);
    var scored = scoreTargets(known, ox, oy, orng, grid, hp, now, aimAng);
    var best = null;
    if (scored.length) {
      best = scored[0];
      // verrou : la cible en cours est gardee targetHoldMs tant qu'elle reste valide (elle ne disparait pas du score)
      if (lastTarget != null && now - lastT < opts.targetHoldMs && best.id !== lastTarget) {
        for (i = 0; i < scored.length; i++) {
          if (scored[i].id === lastTarget) { best = scored[i]; break; }
        }
      }
    }
    var farTgt = null;
    if (!best) for (i = 0; i < known.length; i++) { if (known[i].visible && known[i].d > orng * 1.35) { farTgt = known[i]; break; } }
    var tgtRef = best || farTgt || tgt;
    var losOk = tgtRef ? losFree(grid, ox, oy, tgtRef.x, tgtRef.y, opts.losMargin) : false;
    var aura = auraOf(state, tgtRef, orng, hp, losOk, reloading, grid);
    lastState = { ox: ox, oy: oy };

    // ---- 3a2. v3 : menaces multi-ennemis (somme ponderee, barycentre, plus dangereux) ----
    _thN = 0; _thBX = 0; _thBY = 0; _thTotal = 0; _thMaxWant = 0; _thTopId = ""; _thTopIdx = -1;
    for (i = 0; i < known.length && _thN < _MAXTH; i++) {
      var TK = known[i];
      if (!TK) continue;
      var tR = enemyReachOf(TK);
      var tTy = enemyTypeOf(TK); if (!tTy) tTy = "mid";
      var tTw = TYPE_W[tTy] || 1;
      var tHp = TK.hpFrac >= 0 ? Math.max(0, Math.min(1, TK.hpFrac)) : 1;
      var tHw = 0.5 + 0.5 * tHp;
      var tVis = TK.visible ? 1 : opts.rememberWeight;
      var tD = TK.d > 1 ? TK.d : 1;
      var tSc = tTw * tHw * tVis / (1 + (tD * tD) / (opts.enemyMid * opts.enemyMid));
      var ti = _thN++;
      _thX[ti] = TK.x; _thY[ti] = TK.y; _thR[ti] = tR; _thW[ti] = tSc; _thTW[ti] = tTw; _thHP[ti] = tHw; _thVis[ti] = tVis; _thRef[ti] = TK;
      _thBX += tSc * TK.x; _thBY += tSc * TK.y; _thTotal += tSc;
      if (_thTopIdx < 0 || tSc > _thW[_thTopIdx]) { _thTopIdx = ti; _thTopId = TK.id; }
    }
    if (_thTotal > 0) { _thBX /= _thTotal; _thBY /= _thTotal; }
    for (i = 0; i < _thN; i++) { var tw0 = wantDist(_thRef[i]); _thWant[i] = tw0; if (tw0 > _thMaxWant) _thMaxWant = tw0; }

    // ---- 3b. v30 : LIRE + PREDIRE (ping inclus) + etat de recul + champ de cout ----
    var pingS = pingSecondsOf(state);
    var nearestV = null;
    for (i = 0; i < known.length; i++) { if (known[i].visible) { nearestV = known[i]; break; } }
    var lowHp = hp > 0 && hp < opts.lowHp && best && best.d < 0.8 * orng + 150;
    var veryLow = hp > 0 && hp < opts.veryLowHp && nearestV && nearestV.d < 1150;
    var vsTank = best && (best.tank || best.melee) && hp < 0.7 && best.d < 0.6 * orng;
    // hysteresis de recul : on entre sous le seuil, on ne sort qu'au-dessus de retreatCalm
    if (!retreating) retreating = !!(veryLow || lowHp || vsTank);
    else if (hp >= opts.retreatCalm && (!nearestV || nearestV.d > 0.6 * orng)) retreating = false;
    var inFixedHazard = false;
    if (hz && hz.length) {
      for (i = 0; i < hz.length; i++) {
        var HZ0 = hz[i]; if (!HZ0 || HZ0.moving) continue;
        if (Math.hypot(ox - HZ0.x, oy - HZ0.y) < HZ0.r + ownRad) { inFixedHazard = true; break; }
      }
    }
    var preGas = outOfGas || inFixedHazard;
    var fieldTgt = (!preGas && !retreating && best) ? best : null;
    var targetPredX = fieldTgt ? fieldTgt.x + (fieldTgt.vx || 0) * pingS : 0;
    var targetPredY = fieldTgt ? fieldTgt.y + (fieldTgt.vy || 0) * pingS : 0;
    var wantField = fieldTgt ? wantDistMulti(fieldTgt) : 0;
    var killField = !!(fieldTgt && (fieldTgt.type === "kill" || fieldTgt.type === "wallkill"));
    ensureField(state, grid, ox, oy, orng, hp, reloading, known, best, gas, hz, targetPredX, targetPredY, wantField, killField, now, ownRad, !!fieldTgt, step, ownSpd, pingS);
    var lootSpot = null, lootWorth = false;
    if (!preGas && !retreating) {
      lootSpot = findLoot(state, ox, oy);
      if (lootSpot.found) {
        var lc = fieldCostAt(lootSpot.x, lootSpot.y);
        lootSpot.cost = lc;
        lootWorth = lc >= 0 && lc <= opts.lootValue;
      }
    }

    // ---- 4. buts utilitaires ----
    function awayPoint(dist) {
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
      var bestG = null, bestScore = -1e18;
      var bgx = ox - _thBX, bgy = oy - _thBY, bgl = Math.hypot(bgx, bgy) || 1;
      var mid2 = opts.enemyMid * opts.enemyMid;
      for (var s = 0; s < 24; s++) {
        var a = s * 15;
        var ux = Math.cos(a * D2R), uy = Math.sin(a * D2R);
        var nx = ox + ux * 700, ny = oy + uy * 700;
        var clear = 1e9, cum = 0;
        for (var q = 0; q < _thN; q++) {
          var ddx = nx - _thX[q], ddy = ny - _thY[q];
          var d2 = ddx * ddx + ddy * ddy;
          // v3 : somme des dangers ponderes (le plus proche / le plus dangereux pese plus)
          cum += _thTW[q] * _thHP[q] * _thVis[q] / (1 + d2 / mid2);
          var c = Math.sqrt(d2) - (_thR[q] > 0 ? _thR[q] : orng * 0.88);
          if (c < clear) clear = c;
        }
        // v3 : s'eloigner du barycentre pondere des menaces (ne pas rester entre deux)
        var align = (ux * bgx + uy * bgy) / bgl;
        var score = -cum * 900 + Math.min(clear, 900) * 0.35 + align * 180;
        if (!wallFree(state, ox, oy, ownRad, step, a, 18)) score -= 100000;
        if (hz.length && !hazardFree(hz, ox, oy, ownRad, step, a, 18)) score -= 200000;
        if (gas && Math.hypot(nx - gas.x, ny - gas.y) < gas.r * 0.6) score -= 50000;
        score -= 0.08 * Math.hypot(nx - center[0], ny - center[1]);
        // v29 : preferer une fuite qui longe un mur / buisson
        if (grid && tileNearWallOrBush(grid, nx, ny) === 1) score += 60;
        if (score > bestScore) { bestScore = score; bestG = [nx, ny]; }
      }
      return bestG || awayPoint(700);
    }
    // Distance de combat visee : classe du brawler JOUE, portee/vitesse/vie, portee ENNEMIE lue ou table,
    // type de l'ennemi (tank / courte portee / moyenne / longue / lanceur) et lecons.
    function ownBaseWant() {
      if (ownCls === "melee") return ownRad + 150;
      if (ownCls === "tank") return Math.max(ownRad + 150, 0.32 * orng);
      if (ownCls === "short") return 0.55 * orng;
      if (ownCls === "long") return 0.80 * orng;
      return 0.66 * orng;
    }
    function wantDist(t) {
      var base = ownBaseWant() * ownSpdFactor;
      var want = base;
      var er = enemyReachOf(t);
      var eTy = enemyTypeOf(t);
      var ownC = ownName ? lessons.cautionFor(ownName) : 0;
      var enC = (t && t.name) ? lessons.cautionFor(bkey(t.name)) : 0;
      var caution = Math.min(opts.cautionMax, ownC * 0.5 + enC);
      var edge = opts.rangeEdge * orng; // bord de notre propre portee utile
      if (er > 0) {
        // v4 : distance de securite = hors de la portee ennemie (+ marge + prudence)
        var safe = er + opts.safeMargin + caution;
        // v4 : ennemi "a distance" = sniper (long), lanceur (thrower) ou tireur qui porte PLUS LOIN que nous
        var longShooter = (eTy === "long" || eTy === "thrower" || er > orng);
        if (longShooter) {
          // si on peut rester hors de sa portee tout en tirant : on s'y tient ;
          // sinon (il porte plus loin que nous) : on tient la limite de NOTRE portee, sans avancer
          want = safe <= edge ? Math.max(base, safe) : edge;
        } else if (er >= orng) {
          // meme portee ou presque (tireur moyen contre nous) : regle v3 conservee
          if (caution > 0) want = Math.min(edge, base + caution * 0.5);
        } else if (safe <= edge) {
          // on depasse la portee ennemie : rester hors de sa portee avec la marge de securite
          // (v4 : plus de poussee a er + 50 a vie haute, on garde la marge)
          want = Math.max(base, safe);
        } else if (er >= base - 50) {
          // portees qui se chevauchent : viser le bord de notre portee, jamais au-dela de la securite
          want = edge;
        } else if (safe < base) {
          want = safe;
        }
      } else if (caution > 0) {
        want = Math.min(want + caution * 0.5, edge);
      }
      // tank / courte portee : distance de securite hors de leur portee
      if (t && (t.tank || eTy === "tank")) {
        want = Math.max(want, 0.85 * orng);
        if (er > 0) want = Math.max(want, er + 120 + caution);
      } else if (eTy === "short") {
        want = Math.max(want, 0.72 * orng);
        if (er > 0) want = Math.max(want, er + 150 + caution);
      } else if (eTy === "thrower") {
        if (er > 0) want = Math.max(want, Math.min(0.88 * orng, er + 80 + caution));
      }
      // propre vie basse : garder un peu plus de distance
      if (hp > 0 && hp < opts.hpCautious && ownCls !== "tank" && ownCls !== "melee") {
        want = Math.min(edge, want + opts.hpCautiousPx);
      }
      want = Math.max(want, ownRad + 120);
      want = Math.min(want, edge);
      if (!isFinite(want)) want = Math.max(ownRad + 120, Math.min(0.66 * orng, 1800)); // v50 audit : distance toujours finie
      return want;
    }
    // v3 : distance multi-ennemis : cible principale + le plus dangereux (tous ennemis peses)
    function wantDistMulti(t) {
      var w = wantDist(t);
      if (_thN > 1 && _thMaxWant > w) w = _thMaxWant;
      var cap = opts.rangeEdge * orng;
      if (w > cap) w = cap;
      return w;
    }
    function bandOf(t, want) {
      var half = orng <= 600 ? 60 : opts.comfortHalf;
      return [Math.max(ownRad + 60, want - half), Math.min(0.95 * orng, want + half)];
    }
    function combatGoal(t) {
      if (!t || !isFinite(t.x) || !isFinite(t.y)) return [ox, oy]; // v50 audit : but toujours fini
      var want = wantDist(t), bd = bandOf(t, want);
      var dx = ox - t.x, dy = oy - t.y, d = Math.hypot(dx, dy) || 1;
      var tlos = losFree(grid, ox, oy, t.x, t.y, opts.losMargin);
      if (d < bd[0]) {
        // trop pres : reculer droit a l'oppose de l'ennemi (jamais vers lui)
        return [t.x + dx / d * (bd[1] + 40), t.y + dy / d * (bd[1] + 40)];
      }
      if (d > bd[1]) {
        // trop loin : approcher jusqu'a la distance visee
        return [t.x + dx / d * want, t.y + dy / d * want];
      }
      // dans la bande : strafe autour de l'ennemi a distance constante (sens garde, change rarement)
      if (!tlos) {
        // mur entre nous et la cible : chercher un cote qui voit la cible et est libre
        for (var s = 1; s <= 6; s++) {
          for (var sign = -1; sign <= 1; sign += 2) {
            var a = Math.atan2(dy, dx) + sign * strafeDir * (0.35 * s);
            var cx = t.x + Math.cos(a) * want, cy = t.y + Math.sin(a) * want;
            if (losFree(grid, cx, cy, t.x, t.y, opts.losMargin) && !E.blockedAt(grid, cx, cy, ownRad)) return [cx, cy];
          }
        }
        return [t.x, t.y];
      }
      var a2 = Math.atan2(dy, dx) + strafeDir * 0.32;
      return [t.x + Math.cos(a2) * want, t.y + Math.sin(a2) * want];
    }

    // ---- 5. machine d'etat (v28 : priorite au combat, sinon objectif / patrouille) ----
    var st = "ROAM", goal = null, why = "", fire = false, coverUsed = "";
    var wantV = best ? wantDistMulti(best) : (nearTgtWant(farTgt || tgt));
    function nearTgtWant(t) { return t ? wantDist(t) : 0; }
    // machine a 8 etats, ordre strict : GAS > RETREAT > KILL > FIGHT > LOOT > HUNT > SEARCH > ROAM
    if (outOfGas || inFixedHazard) {
      st = "GAS";
      if (outOfGas) {
        var gd = Math.hypot(ox - gas.x, oy - gas.y) || 1;
        goal = [gas.x + (ox - gas.x) / gd * gas.r * 0.55, gas.y + (oy - gas.y) / gd * gas.r * 0.55];
        why = "hors zone sure (d=" + Math.round(dGas) + " > " + Math.round(gas.r * opts.gasMargin) + "): retour dans le gaz";
      } else {
        var hzCur = null;
        for (i = 0; i < hz.length; i++) { var HZC = hz[i]; if (!HZC || HZC.moving) continue; if (Math.hypot(ox - HZC.x, oy - HZC.y) < HZC.r + ownRad) { hzCur = HZC; break; } }
        if (hzCur) {
          var hdx = ox - hzCur.x, hdy = oy - hzCur.y, hdl = Math.hypot(hdx, hdy) || 1;
          goal = [hzCur.x + hdx / hdl * (hzCur.r + 240), hzCur.y + hdy / hdl * (hzCur.r + 240)];
        } else goal = [ox, oy];
        why = "dans un danger du decor: sortie en priorite";
      }
    } else if (best && (best.los || best.clearShot) && best.d <= orng * 1.02) {
      fire = true;
    }
    if (!goal) {
      if (retreating) {
        st = "RETREAT"; goal = fleeGoal();
        why = "recul: " + (veryLow ? "vie tres basse " : (lowHp ? "vie basse " : "contre tank/corps a corps ")) + Math.round(hp * 100) + "%, ennemi a " + Math.round(best ? best.d : (nearestV ? nearestV.d : 0)) + " px";
      } else if (best && (best.type === "kill" || best.type === "wallkill")) {
        st = "KILL"; goal = combatGoal(best);
        why = "combat " + best.id + " (bas en vie): d=" + Math.round(best.d) + ", vise " + Math.round(wantV) + ", portee " + Math.round(orng) + ", " + (best.los ? "ligne de vue OK" : "contourne le mur");
      } else if (best) {
        var w0 = wantV, bd0 = bandOf(best, w0);
        // hysteresis de bande : une fois dans la bande, on y reste avec une marge de bandHyst
        var loE = bd0[0], hiE = bd0[1], sameT = bandHoldId === best.id;
        if (sameT && bandHold) { loE -= opts.bandHyst; hiE += opts.bandHyst; }
        else if (sameT) { loE += 15; hiE -= 15; }
        var inBand = best.d >= loE && best.d <= hiE && best.los;
        bandHold = inBand; bandHoldId = best.id;
        st = inBand ? "KEEP" : "FIGHT";
        // v29 : couvert / peek quand on ne tire pas (rechargement ou pas de ligne de vue)
        if (opts.coverPeek && grid && best.d <= orng * 1.05) {
          if (reloading) {
            var cs = findCoverSpot(grid, ox, oy, ownRad, best, orng, hz, gas);
            if (cs) { goal = cs; coverUsed = " | couvert (rechargement)"; }
          } else if (!best.los && !best.clearShot) {
            var ps = findPeekSpot(grid, ox, oy, ownRad, best, w0, orng, hz, gas);
            if (ps) { goal = ps; coverUsed = " | peek: sortie de couvert pour tirer"; }
            else {
              var cs2 = findCoverSpot(grid, ox, oy, ownRad, best, orng, hz, gas);
              if (cs2) { goal = cs2; coverUsed = " | couvert (sans ligne de vue)"; }
            }
          }
        }
        if (!goal) goal = combatGoal(best);
        why = (st === "KEEP" ? "combat a distance " : (best.d < bd0[0] ? "trop pres: recul controle " : "approche: ")) + best.id + ", d=" + Math.round(best.d) + ", bande " + Math.round(bd0[0]) + "-" + Math.round(bd0[1]) + ", portee " + Math.round(orng) + ", killaura=" + aura + (best.los ? "" : ", sans ligne de vue") + (best.clearShot && !best.los ? ", tir dans le buisson" : "") + coverUsed;
      } else if (lootSpot && lootSpot.found && lootWorth) {
        st = "LOOT";
        goal = [lootSpot.x, lootSpot.y];
        why = "butin a " + Math.round(lootSpot.d) + " px: trajet " + r1(lootSpot.cost) + " <= valeur " + r1(opts.lootValue);
      } else if (farTgt) {
        st = "HUNT";
        goal = [farTgt.x, farTgt.y];
        why = "approche " + farTgt.id + ": d=" + Math.round(farTgt.d) + " > portee " + Math.round(orng);
      } else if (tgt && tgt.age < 2500) {
        st = "SEARCH";
        goal = [tgt.x, tgt.y];
        why = "recherche " + tgt.id + ": vu il y a " + Math.round(tgt.age) + " ms, d=" + Math.round(tgt.d);
      }
    }
    if (!goal) {
      // ROAM : objectif de mode si connu, sinon patrouille sur la carte
      var gc = null, objName = "", holdZone = false, zoneR = 0;
      try {
        if (mode === "gemgrab") {
          // v29 : prendre la gemme au sol la plus proche si la liste est fournie
          var gemList = null;
          if (Array.isArray(state.gems)) gemList = state.gems; else if (Array.isArray(state.gemList)) gemList = state.gemList;
          if (gemList && gemList.length) {
            var gp = null, gd2 = 1e18;
            for (var gi = 0; gi < gemList.length; gi++) {
              var gp2 = pt(gemList[gi]); if (!gp2) continue;
              var dg2 = Math.hypot(gp2[0] - ox, gp2[1] - oy);
              if (dg2 < gd2) { gd2 = dg2; gp = gp2; }
            }
            if (gp) { gc = gp; objName = "gemme la plus proche"; }
          }
          if (!gc) { gc = pt(state.gemCenter || state.gems || state.gemZone || state.objective); objName = "gemmes"; }
        }
        else if (mode === "brawlball") {
          var ball = pt(state.ball || state.Ball || state.ballPos || state.football);
          var eg = pt(state.enemyGoal || state.ballGoal || state.goal || state.enemyNet || state.targetGoal);
          var ownBall = state.hasBall === true || state.ownBall === true || state.ballOwned === true || state.ballOwner === "own" || state.ballOwner === "team";
          if (ownBall && eg) { gc = eg; objName = "ballon vers le but adverse (porte)"; }
          else if (ball) {
            gc = ball; objName = "ballon";
            if (eg && Math.hypot(ox - ball[0], oy - ball[1]) < 350) {
              var bx = eg[0] - ball[0], by = eg[1] - ball[1], bl = Math.hypot(bx, by) || 1;
              gc = [ball[0] + bx / bl * 350, ball[1] + by / bl * 350]; objName = "ballon vers le but adverse";
            }
          } else if (eg) { gc = eg; objName = "but adverse"; }
        }
        else if (mode === "hotzone") {
          gc = pt(state.hotZone || state.zone || state.captureZone || state.hotZoneCenter); objName = "zone chaude";
          var ho = state.hotZone || state.zone || state.captureZone;
          zoneR = (ho && (ho.r || ho.radius)) || (typeof state.hotZoneR === "number" && state.hotZoneR > 0 ? state.hotZoneR : 0) || 420;
          holdZone = true;
        }
        else if (mode === "heist") {
          gc = pt(state.enemySafe || state.enemyHeist || state.enemyVault); objName = "coffre ennemi";
          if (!gc) { gc = pt(state.enemyObjective || state.enemyBase); if (gc) objName = "objectif ennemi"; }
        }
        else if (gas) { gc = [gas.x, gas.y]; objName = "centre de la zone sure"; }
        else if (state.objective) { gc = pt(state.objective); objName = "objectif"; }
      } catch (_) { gc = null; }
      var distObj = gc ? Math.hypot(ox - gc[0], oy - gc[1]) : 1e9;
      var objArrive = (mode === "gemgrab" && /gemme/.test(objName)) ? 90 : 200;
      var needObj = !!gc && (holdZone ? distObj > zoneR * 0.55 : distObj > objArrive);
      if (gc && holdZone && !needObj) {
        // v29 : deja bien place dans la zone -> on tient la zone au lieu de partir en patrouille
        goal = gc; st = "ROAM";
        why = "objectif " + objName + ": tenue dans la zone (d=" + Math.round(distObj) + ", rayon " + Math.round(zoneR) + ")";
      } else if (needObj) {
        goal = gc; st = "ROAM";
        why = "objectif " + objName + ": d=" + Math.round(distObj);
      } else {
        // PATROUILLE : point de carte eloigne et libre ; change a l'arrivee (180 px) ou apres 2,8 s
        var pb = { w: 80, h: 80 };
        try { var gb = grid && grid.__bounds; if (gb && gb.w > 0 && gb.h > 0) pb = gb; } catch (_) {}
        var PW = pb.w * TILE, PH = pb.h * TILE;
        var patrolPts = [[0.5, 0.5], [0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7], [0.5, 0.25], [0.5, 0.75], [0.25, 0.5], [0.75, 0.5]];
        var patrolPt = function (p) {
          var x = p[0] * PW, y = p[1] * PH;
          if (grid && E.blockedAt(grid, x, y, 60)) return null;
          return [x, y];
        };
        var needNew = !patrol.goal || now - patrol.t > 2800 || Math.hypot(ox - patrol.goal[0], oy - patrol.goal[1]) < 180;
        if (needNew) {
          var pickP = null, pickI = -1, pickSc = -1e18;
          for (var pi = 0; pi < patrolPts.length; pi++) {
            if (pi === patrol.idx) continue;
            var fp = patrolPt(patrolPts[pi]);
            if (!fp) continue;
            var pd = Math.hypot(fp[0] - ox, fp[1] - oy);
            if (pd < 300) continue;
            var sc3 = Math.min(pd, 2500) - Math.abs(pd - 1100) * 0.25;
            if (sc3 > pickSc) { pickSc = sc3; pickP = fp; pickI = pi; }
          }
          if (!pickP) { pickP = patrolPt([0.5, 0.5]) || [PW / 2, PH / 2]; pickI = 0; }
          patrol.goal = pickP; patrol.idx = pickI; patrol.t = now;
        }
        goal = patrol.goal; st = "ROAM";
        why = "patrouille: point " + patrol.idx + "/" + patrolPts.length + ", d=" + Math.round(Math.hypot(goal[0] - ox, goal[1] - oy));
      }
    }

    // ---- 6. v30 : candidats chiffres + classement unique (esquive et deplacement ensemble) ----
    var items = null, zones = null;
    try { items = col && col.items ? col.items : null; zones = col && col.zones ? col.zones : null; } catch (_) { items = null; zones = null; }
    var dGoalCur = Math.hypot(goal[0] - ox, goal[1] - oy) / TILE;
    _cc.ox = ox; _cc.oy = oy; _cc.step = step; _cc.grid = grid; _cc.goalX = goal[0]; _cc.goalY = goal[1]; _cc.dGoalTile = dGoalCur * TILE; _cc.items = items; _cc.zones = zones; _cc.ownRad = ownRad;
    // menaces proches (precalculees une fois par plan) AVANT tout candidat : "Rester ici" et le but sont simules comme les autres
    collectThreats(ox, oy, items, zones, ownRad, step);
    var nearThreat = (_thrIN > 0 || _thrZN > 0);
    resetCands();
    // option "Rester ici" : cout negatif (bonus) quand on est bien place
    var stayBonus = 0, inBandNow = false;
    if (best) {
      var bdS = bandOf(best, wantV);
      inBandNow = best.d >= bdS[0] && best.d <= bdS[1] && best.los;
      if (!preGas && !retreating && inBandNow) stayBonus -= opts.stayBonus;
    } else if (!preGas && !retreating) stayBonus -= opts.stayBonus * 0.6;
    addCandidate(1, ox, oy, stayBonus, 1e6, 0);
    // but de l'etat courant
    var goalBonus = 0;
    if (coverUsed) goalBonus -= opts.coverBonus;
    else if (st !== "KEEP") goalBonus -= opts.goalBonus;
    var gKind = /couvert/.test(coverUsed) ? 6 : (/peek/.test(coverUsed) ? 7 : 2);
    addCandidate(gKind, goal[0], goal[1], goalBonus, 2e6 + tileIdXY(grid, goal[0], goal[1]), 0);
    // butin concurrent (etat LOOT, patrouille, recherche, chasse)
    if (lootSpot && lootSpot.found && lootWorth && (st === "LOOT" || st === "ROAM" || st === "SEARCH" || st === "HUNT")) {
      addCandidate(5, lootSpot.x, lootSpot.y, -opts.lootValue, 3e6 + tileIdXY(grid, lootSpot.x, lootSpot.y), 0);
    }
    // enjeu proche = couronne utile (detour / esquive)
    var wantRing = nearThreat || dGoalCur <= 4 || st === "FIGHT" || st === "KEEP" || st === "KILL" || st === "RETREAT";
    if (wantRing) {
      var nRing = opts.ringDirs === 4 ? 4 : 8;
      var ringStep = 360 / nRing;
      for (var ri2 = 0; ri2 < nRing; ri2++) {
        var ra = ri2 * ringStep;
        var rx2 = ox + Math.cos(ra * D2R) * TILE, ry2 = oy + Math.sin(ra * D2R) * TILE;
        addCandidate(3, rx2, ry2, 0, 4e6 + tileIdXY(grid, rx2, ry2), ra);
      }
    }
    // candidats d'esquive dans le meme classement que le deplacement
    if (nearThreat) addDodgeCandidates(ox, oy, ownRad, hz, grid);
    // classement unique et deterministe
    var chosen = _cands[0];
    for (i = 1; i < _candN; i++) { if (candBetter(_cands[i], chosen)) chosen = _cands[i]; }
    var changedPlan = !!(lastPlanCode && chosen.planCode !== lastPlanCode);
    lastPlanCode = chosen.planCode;
    // navigation vers la destination retenue : premier pas de l'inondation, repli A*
    var navGoal = [chosen.x, chosen.y];
    var pathLen = 0, pathNodes = 0;
    if (chosen.kind !== 1 && grid) {
      if (routeFirst(grid, ox, oy, chosen.x, chosen.y)) {
        navGoal = [_routeInfo.x, _routeInfo.y];
        pathLen = _routeInfo.len;
      } else if (chosen.kind === 2 || chosen.kind === 5 || chosen.kind === 6 || chosen.kind === 7) {
        // repli A* (but hors du rayon du champ), avec le meme cache que v33
        var pc = pathCache;
        var gtx = Math.floor(chosen.x / TILE), gty = Math.floor(chosen.y / TILE);
        var stx = Math.floor(ox / TILE), sty = Math.floor(oy / TILE);
        var pathRes;
        if (pc.res && pc.grid === grid && pc.gx === gtx && pc.gy === gty && pc.sx === stx && pc.sy === sty && (now - pc.t) < 300 && pc.res.path.length > 0) {
          pathRes = pc.res; stats.pathReuse++;
        } else {
          try { pathRes = findPath(grid, ox, oy, chosen.x, chosen.y, gas); } catch (_) { pathRes = { path: [], nodes: 0 }; }
          if (pathRes.path.length > 0 || !pc.res) { pc.grid = grid; pc.sx = stx; pc.sy = sty; pc.gx = gtx; pc.gy = gty; pc.t = now; pc.res = pathRes; }
        }
        pathLen = pathRes.path.length; pathNodes = pathRes.nodes;
        var wp = smoothWaypoint(grid, ox, oy, ownRad, pathRes.path);
        if (wp) navGoal = wp;
      }
    } else if (chosen.kind === 1) {
      // Rester ici : la direction reste celle du but (tenue de distance / strafe) ; le cout de rester gagne.
      navGoal = [goal[0], goal[1]];
      if (grid && st !== "FIGHT" && st !== "KEEP") {
        if (routeFirst(grid, ox, oy, goal[0], goal[1])) navGoal = [_routeInfo.x, _routeInfo.y];
      }
    }
    // but dans un danger fixe du decor : on le sort
    if (hz.length) {
      for (i = 0; i < hz.length; i++) {
        var HK = hz[i];
        if (HK.moving) continue;
        if (Math.hypot(navGoal[0] - HK.x, navGoal[1] - HK.y) < HK.r + 120) {
          var hax = ox - HK.x, hay = oy - HK.y, hal = Math.hypot(hax, hay) || 1;
          navGoal = [HK.x + hax / hal * (HK.r + 240), HK.y + hay / hal * (HK.r + 240)];
        }
      }
    }

    // ---- 7. direction : lissage (pas de tremblement) + anti-blocage ----
    var wantAng = Math.atan2(navGoal[1] - oy, navGoal[0] - ox) * R2D;
    if (!isFinite(wantAng)) wantAng = tgtRef ? Math.atan2(tgtRef.y - oy, tgtRef.x - ox) * R2D : ((now / 100) % 360);
    if (!isFinite(wantAng)) wantAng = 0;
    wantAng = norm360(wantAng);
    // anti-blocage : peu de mouvement pendant > 450 ms alors qu'un but existe -> changer de sens de strafe, une fois
    try {
      var lm = state.__vbBrLast;
      if (lm && now - lm.t > 450 && now - lm.t < 1100 && Math.hypot(ox - lm.x, oy - lm.y) < 22) {
        if (!state.__vbUnstickT || now - state.__vbUnstickT > 900) {
          state.__vbUnstickT = now;
          strafeDir = -strafeDir;
          why += " | deblocage: sens de strafe inverse";
        }
      }
      if (!lm || Math.hypot(ox - lm.x, oy - lm.y) >= 22 || now - lm.t > 1100) state.__vbBrLast = { x: ox, y: oy, t: now };
    } catch (_) {}
    var lastAng = lastState2.ang, ang = wantAng;
    if (typeof lastAng === "number" && isFinite(lastAng)) {
      var dA = ((wantAng - lastAng + 540) % 360) - 180;
      var maxTurn = st === "RETREAT" || st === "FIGHT" ? opts.maxTurnFast : opts.maxTurn;
      if (dA > maxTurn) dA = maxTurn; else if (dA < -maxTurn) dA = -maxTurn;
      ang = norm360(lastAng + dA);
    }
    // mur / danger sur la direction lissee : petit ecart autour, sinon freeAngle complet
    if (!(wallFree(state, ox, oy, ownRad, step, ang, 12) && hazardFree(hz, ox, oy, ownRad, step, ang, 12))) {
      var offs2 = [12, -12, 25, -25, 40, -40, 60, -60];
      var foundA = null;
      for (i = 0; i < offs2.length; i++) {
        var ca = norm360(ang + offs2[i]);
        if (wallFree(state, ox, oy, ownRad, step, ca, 12) && hazardFree(hz, ox, oy, ownRad, step, ca, 12)) { foundA = ca; break; }
      }
      if (foundA == null) foundA = norm360(freeAngle(state, hz, ox, oy, ownRad, step, ang, 18));
      ang = foundA;
    }
    lastState2.ang = ang;
    var cands = [ang];
    var offs3 = [15, -15, 35, -35, 60, -60];
    for (i = 0; i < offs3.length; i++) cands.push(norm360(ang + offs3[i]));
    why += " | decision: " + KINDS[chosen.kind] + " cout " + r1(chosen.cost) + (chosen.hits ? " coups " + chosen.hits : "");
    var decision = { state: st, kind: KINDS[chosen.kind], cost: r1(chosen.cost), hits: chosen.hits, margin: chosen.margin > 1e8 ? 999 : Math.round(chosen.margin), marginOk: !!chosen.marginOk, x: Math.round(chosen.x), y: Math.round(chosen.y), options: _candN, planChanged: changedPlan, fieldFlood: stats.fieldFlood, fieldReuse: stats.fieldReuse };
    // penalite de proximite (planificateur) : barriere douce autour des ennemis proches
    var near = [];
    for (i = 0; i < known.length; i++) {
      var NK = known[i];
      var bw = bandOf(NK, wantDist(NK));
      near.push({ x: NK.x, y: NK.y, r: bw[0] + 100, pen: 500 });
    }
    // point de visee anticipe pour la meilleure cible
    var aim = null, targetId = null;
    if (best) {
      aim = predictAim(state, best, orng);
      targetId = best.id; lastTarget = best.id; lastT = now;
    }
    var dtSrc = best || farTgt || null;
    var dbgWant = dtSrc ? wantDistMulti(dtSrc) : 0;
    var dbgT = dtSrc ? { id: dtSrc.id, name: dtSrc.name || "", type: best ? best.type : "hunt", score: best ? r1(best.score) : 0, d: dtSrc.d, want: dbgWant, band: bandOf(dtSrc, dbgWant),
      range: dtSrc.range || 0, enemyReach: enemyReachOf(dtSrc), enemyType: enemyTypeOf(dtSrc) || "mid", x: dtSrc.x, y: dtSrc.y, vx: dtSrc.vx || 0, vy: dtSrc.vy || 0, hpFrac: dtSrc.hpFrac, visible: dtSrc.visible !== false, los: !!losOk,
      clearShot: best ? !!best.clearShot : false, bush: best ? !!best.bush : false } : null;
    if (dbgT && targetId == null) targetId = dbgT.id;

    // ---- 8. lecons par brawler : mises a jour rares, au rythme du plan (pas par image) ----
    try {
      if (lastHpFrac >= 0 && hp < lastHpFrac - 0.02 && nearestV && nearestV.name) {
        if (lessons.recordHit(bkey(nearestV.name), nearestV.d, nearestV.range > 0 ? nearestV.range : 0)) stats.lessonUpdates++;
      }
      // v37 : kills detectes proprement (hpFrac d un ennemi visible passe de > 0 a <= 0 entre deux plans) -> bilan d echange
      var tookDmg = lastHpFrac >= 0 && hp < lastHpFrac - 0.02;
      for (i = 0; i < vis.length; i++) {
        var ek = vis[i];
        if (!ek) continue;
        var ekId = ek.id != null ? String(ek.id) : ("e" + i);
        var ekHp = ek.hpFrac, ekPrev = lastEnemyHp[ekId];
        if (typeof ekHp === "number" && ekHp >= 0) {
          var ekName = ek.name || ek.brawler || (ekPrev && ekPrev.name) || "";
          var ekDist = Math.hypot(ek.x - ox, ek.y - oy);
          var ekRange = ek.range > 0 ? ek.range : ((ekPrev && ekPrev.range) || 0);
          if (ekPrev && ekPrev.hpFrac > 0 && ekHp <= 0 && ekName) {
            lessons.closeTrade(bkey(ekName), { kill: true, died: false,
              underRange: ekRange > 0 && ekDist <= ekRange + 120,
              tooClose: ekDist < 320 || (ekRange > 0 && ekDist < ekRange * 0.5),
              damageTaken: tookDmg });
            stats.lessonUpdates++;
            delete lastEnemyHp[ekId];
            continue;
          }
          lastEnemyHp[ekId] = { hpFrac: ekHp, name: ekName, range: ekRange, t: now };
        }
      }
      for (var ekKey in lastEnemyHp) { if (now - lastEnemyHp[ekKey].t > 12000) delete lastEnemyHp[ekKey]; }
      // v37 : propre mort -> bilan de l echange avec l ennemi le plus proche, puis memoire de deces du brawler joue
      if (lastHpFrac > 0.02 && hp <= 0.001) {
        if (nearestV && nearestV.name) {
          var nRange = nearestV.range > 0 ? nearestV.range : 0;
          lessons.closeTrade(bkey(nearestV.name), { kill: false, died: true,
            underRange: nRange > 0 && nearestV.d <= nRange + 120,
            tooClose: nearestV.d < 320 || (nRange > 0 && nearestV.d < nRange * 0.5),
            damageTaken: true });
          stats.lessonUpdates++;
        }
        if (ownName) lessons.onDeath(ownName);
        lastEnemyHp = {};
      }
    } catch (_) {}
    lastHpFrac = hp;
    if (lastLessonGrid && lastLessonGrid !== grid) { try { lessons.onMatchEnd(); } catch (_) {} }
    lastLessonGrid = grid;
    if (lessons.pending()) { try { lessons.save(false, now); } catch (_) {} }

    return { ang: ang, goal: [goal[0], goal[1]], navGoal: [navGoal[0], navGoal[1]], weight: 0.15, cands: cands, mode: mode,
      cls: orng >= 1600 ? "long" : (orng <= 600 ? "melee" : "short"), known: known.length, near: near, hazards: hz.length,
      orng: orng, orngSrc: state.__vbOwnSrc || "defaut", dbgT: dbgT, brain: true, state: st, aura: aura, why: why, fire: fire,
      ownCls: ownCls, ownSpeed: Math.round(ownSpdEff), brawler: ownName, danger: r1(_thTotal), dangerTop: _thTopId, threats: _thN,
      cover: coverUsed, bush: best ? !!best.bush : false, clearShot: best ? !!best.clearShot : false,
      targetId: targetId, aim: aim, targetType: best ? best.type : (farTgt ? "hunt" : null), pathLen: pathLen, nodes: pathNodes, targets: scored, hzList: hz, decision: decision, stateOrder: STATE_ORDER };
  }

  return { plan: plan, opts: opts, CFG: DEFAULTS, auraOf: auraOf, scoreTargets: scoreTargets, losFree: losFree,
    findPath: findPath, smoothWaypoint: smoothWaypoint, normMode: normMode, norm360: norm360,
    brawlers: BRAWLS, typeW: TYPE_W, enemyReachOf: enemyReachOf, enemyTypeOf: enemyTypeOf, profileOf: profileOf,
    lessons: lessons, findCoverSpot: findCoverSpot, findPeekSpot: findPeekSpot, hasClearShot: hasClearShot, isInBush: isInBush, tileHasBush: tileHasBush, bkey: bkey,
    stats: stats, stateOrder: STATE_ORDER, kinds: KINDS, pingSecondsOf: pingSecondsOf,
    pathStats: function () { return { plan: stats.plan, pathCalls: stats.pathCalls, pathReuse: stats.pathReuse, coverSearch: stats.coverSearch, peekSearch: stats.peekSearch, lessonUpdates: stats.lessonUpdates, lessonSaves: stats.lessonSaves, fieldFlood: stats.fieldFlood, fieldReuse: stats.fieldReuse }; },
    statsReset: function () { stats.plan = 0; stats.pathCalls = 0; stats.pathReuse = 0; stats.coverSearch = 0; stats.peekSearch = 0; stats.lessonUpdates = 0; stats.lessonSaves = 0; stats.fieldFlood = 0; stats.fieldReuse = 0; pathCache.res = null; pathCache.grid = null; fieldCache.valid = false; fieldCache.grid = null; fieldCache.sig = 0; },
    reset: function () {
      memory = {}; lastTarget = null; lastT = 0; lastState = null; patrol = { goal: null, idx: -1, t: 0 }; lastState2 = { ang: null };
      strafeDir = 1; pathCache.res = null; pathCache.grid = null;
      retreating = false; bandHoldId = null; bandHold = false; lastHpFrac = -1; lastLessonGrid = null; lastEnemyHp = {};
      coverCache.grid = null; coverCache.pos = null; coverCache.t = 0; peekCache.grid = null; peekCache.pos = null; peekCache.t = 0;
      lastPlanCode = 0; _candN = 0; fieldCache.valid = false; fieldCache.grid = null; fieldCache.sig = 0; fieldCache.t = 0; fieldCache.ownIdx = -1; fieldCache.ownTile = -1;
      _thN = 0; _thTotal = 0; _thTopIdx = -1; _thMaxWant = 0; _thTopId = ""; _fg.nP = 0;
    },
    patrol: function () { return patrol; } };
})();

globalThis.__VB_BRAIN = __VB_BRAIN;

// ===== v49 : cerveau Auto Move v29 (celui de la v47) garde en secours, utilise seulement si le cerveau v3 echoue =====
var __VB_BRAIN_V29 = (function () {
  // v29 Auto Move (work_automove) : distance contre la portee ennemie + lecons par brawler + couvert/peek
  // + tir dans les buissons + score de cible continu + objectifs/retraite ameliores.
  var E = __VB_ENG, P = __VB_PLAN, D2R = E.D2R, R2D = E.R2D, TILE = 300;
  var DEFAULTS = {
    range: 1800,          // portee si les donnees du jeu manquent (px)
    lowHp: 0.40, veryLowHp: 0.25,
    lowEnemyHp: 0.35, lowEnemyAbs: 2200,
    memMs: 6000,          // memoire ennemie (ms)
    bulletSpeed: 2200,    // vitesse de balle supposee pour le point anticipe (px/s)
    maxLeadT: 1.2,        // avance max (s)
    losStep: 30,          // pas du controle de ligne de vue (px)
    losMargin: 14,        // marge laterale du controle de ligne de vue (px, comme BRF)
    holdBonus: 5,         // bonus cible en cours (comme BRF)
    searchNodes: 2500,    // limite A*
    gasMargin: 0.9,       // on est "hors zone" au-dela de 90 % du rayon sur
    targetHoldMs: 700,    // v28 : cible gardee au moins 700 ms tant qu'elle reste valide
    maxTurn: 22,          // v28 : rotation max par image (deg)
    maxTurnFast: 32,      // v28 : rotation max en combat / fuite (deg)
    bandHyst: 45,         // v29 : marge d'hysteresis de la bande de confort (px)
    comfortHalf: 140,     // v29 : demi-largeur de la zone de confort (px)
    retreatCalm: 0.72,    // v29 : on sort du recul au-dessus de cette vie
    lessonReachMax: 1.6,  // v29 : portee apprise plafonnee a 1,6 x portee de base
    cautionMax: 260,      // v29 : prudence max ajoutee a la distance (px)
    coverSearchMs: 250,   // v29 : cache des spots couvert / peek (ms)
    lessonSaveMs: 4000,   // v29 : sauvegarde des lecons au plus toutes les 4 s
    coverPeek: 1          // v29 : placement couvert / peek actif
  };
  var opts = {};
  for (var dk in DEFAULTS) opts[dk] = DEFAULTS[dk];
  try {
    var uo = globalThis.__VB_BRAIN_OPTS;
    if (uo) for (var uk in DEFAULTS) if (typeof uo[uk] === "number" && isFinite(uo[uk])) opts[uk] = uo[uk];
  } catch (_) {}
  var memory = {}, lastTarget = null, lastT = 0, lastState = null;
  var patrol = { goal: null, idx: -1, t: 0 };
  var lastState2 = { ang: null }, strafeDir = 1;
  // v33 : mesure d'appels (tests / diagnostic)
  var stats = { plan: 0, pathCalls: 0, pathReuse: 0, coverSearch: 0, peekSearch: 0, lessonUpdates: 0, lessonSaves: 0 };
  // v33 : cache du dernier chemin A* (meme grille, memes tuiles de depart/arrivee, moins de 300 ms)
  var pathCache = { grid: null, sx: -1, sy: -1, gx: -1, gy: -1, t: 0, res: null };
  // v33 : tampons A* reutilises (80 x 80 tuiles max) : plus d'allocation de 4 tableaux par appel
  var _aN = 80 * 80;
  var _gScore = new Float32Array(_aN), _fScore = new Float32Array(_aN), _came = new Int32Array(_aN), _closed = new Uint8Array(_aN), _heap = new Int32Array(_aN + 8);
  // v29 : etat de combat (hysteresis de bande et de recul) + caches couvert / peek
  var retreating = false, bandHoldId = null, bandHold = false, lastHpFrac = -1, lastLessonGrid = null;
  // v37 : dernier hpFrac connu de chaque ennemi (detection propre des kills pour lessons.closeTrade)
  var lastEnemyHp = {};
  var coverCache = { grid: null, ptx: -1, pty: -1, etx: -1, ety: -1, t: 0, pos: null };
  var peekCache = { grid: null, ptx: -1, pty: -1, etx: -1, ety: -1, wb: -1, t: 0, pos: null };

  // ===== v29 : lecons par brawler (fichier save/vb_automove_lessons.json) =====
  // Chaque brawler retient : reach (portee efficace observee, px) et caution (prudence, px ajoutes a la distance).
  // Lecture une seule fois au demarrage ; ecriture cadencee (lessonSaveMs) et seulement si les donnees changent.
  var lessons = (function () {
    // v50 audit : un seul cache de lecons partage entre cerveau v3 et repli v29
    try { if (globalThis.__VB_LESSONS_SHARED && typeof globalThis.__VB_LESSONS_SHARED.reachFor === "function") return globalThis.__VB_LESSONS_SHARED; } catch (_) {}
    var data = { v: 1, brawlers: {} };
    var loaded = false, dirty = false, lastSave = 0;
    function filePath() {
      try {
        if (typeof globalThis.__VB_AUTO_PATH === "function") {
          var p = globalThis.__VB_AUTO_PATH();
          if (typeof p === "string" && p) return p.replace(/vb_automove\.txt$/, "vb_automove_lessons.json");
        }
      } catch (_) {}
      return "/data/user/0/com.supercell.brawlstars/save/vb_automove_lessons.json";
    }
    function load() {
      if (loaded) return;
      loaded = true;
      try {
        var f = new File(filePath(), "r");
        var t = "";
        try { t = String(f.readText()); } catch (_) { t = ""; }
        try { f.close(); } catch (_) {}
        if (!t) return;
        var d = JSON.parse(t);
        if (d && typeof d === "object" && d.brawlers && typeof d.brawlers === "object") {
          data = { v: 1, brawlers: {} };
          for (var k in d.brawlers) {
            if (!Object.prototype.hasOwnProperty.call(d.brawlers, k)) continue;
            var B = d.brawlers[k];
            if (!B || typeof B !== "object") continue;
            data.brawlers[k] = {
              reach: Math.max(0, Math.min(6000, Number(B.reach) || 0)),
              caution: Math.max(0, Math.min(opts.cautionMax, Number(B.caution) || 0)),
              trades: Math.max(0, Number(B.trades) || 0),
              kills: Math.max(0, Number(B.kills) || 0),
              deaths: Math.max(0, Number(B.deaths) || 0)
            };
          }
        }
      } catch (_) {}
    }
    function entry(k) {
      // v50 audit : cle du prototype (constructor, toString...) refusee comme brawler
      var e = Object.prototype.hasOwnProperty.call(data.brawlers, k) ? data.brawlers[k] : null;
      if (!e) e = data.brawlers[k] = { reach: 0, caution: 0, trades: 0, kills: 0, deaths: 0 };
      return e;
    }
    function get(k) { load(); return Object.prototype.hasOwnProperty.call(data.brawlers, k) ? (data.brawlers[k] || null) : null; }
    function reachFor(k) { var e = get(k); return e ? e.reach : 0; }
    function cautionFor(k) { var e = get(k); return e ? e.caution : 0; }
    // Tir recu hors de la portee connue : on agrandit la portee efficace observee de ce brawler.
    function recordHit(k, dist, baseRange) {
      if (!k || !(dist > 0) || !isFinite(dist)) return false;
      load();
      var e = entry(k);
      var maxR = (baseRange > 0 ? baseRange : opts.range) * opts.lessonReachMax;
      var r = Math.min(maxR, Math.max(e.reach, dist + 40));
      if (r > e.reach + 1) { e.reach = r; dirty = true; return true; }
      return false;
    }
    // Bilan d'un echange : meurt sous portee / trop pres -> plus prudent ; kill propre -> moins prudent.
    function closeTrade(k, r) {
      if (!k) return false;
      load();
      var e = entry(k); r = r || {};
      e.trades++;
      var c = e.caution;
      if (r.died) { e.deaths++; c += 140; if (r.underRange) c += 120; if (r.tooClose) c += 100; }
      else { e.kills++; if (r.kill) { if (!r.damageTaken) c -= 100; else c -= 50; } }
      if (r.underRange && !r.died) c += 150;
      if (r.tooClose && !r.died) c += 80;
      e.caution = Math.max(0, Math.min(opts.cautionMax, c));
      dirty = true;
      return true;
    }
    function onDeath(k, r) {
      if (!k) return;
      load();
      var e = entry(k);
      e.deaths++;
      e.caution = Math.max(0, Math.min(opts.cautionMax, e.caution + 60));
      dirty = true;
    }
    // Fin de partie : decroissance douce (la prudence s'efface, la portee observee persiste a 92 %).
    function onMatchEnd() {
      load();
      var changed = false;
      for (var k in data.brawlers) {
        var e = data.brawlers[k];
        if (e.caution > 0) { e.caution = Math.round(e.caution * 0.85); changed = true; }
        if (e.reach > 0) { e.reach = Math.round(e.reach * 0.92); changed = true; }
      }
      if (changed) dirty = true;
    }
    function save(force, now) {
      load();
      var t = now == null ? Date.now() : now;
      if (!force) {
        if (!dirty) return false;
        if (lastSave && t - lastSave < opts.lessonSaveMs) return false;
      }
      try {
        var f = new File(filePath(), "w");
        f.write(JSON.stringify({ v: 1, brawlers: data.brawlers }));
        try { f.flush(); } catch (_) {}
        f.close();
      } catch (_) { return false; }
      lastSave = t; dirty = false;
      stats.lessonSaves++;
      return true;
    }
    function reset() { data = { v: 1, brawlers: {} }; loaded = true; dirty = false; lastSave = 0; try { save(true, 0); } catch (_) {} }
    function reload() { loaded = false; data = { v: 1, brawlers: {} }; load(); }
    function all() { load(); return data.brawlers; }
    return { filePath: filePath, get: get, reachFor: reachFor, cautionFor: cautionFor, recordHit: recordHit, closeTrade: closeTrade, onDeath: onDeath, onMatchEnd: onMatchEnd, save: save, pending: function () { return dirty; }, reset: reset, reload: reload, all: all };
  })();
  try { globalThis.__VB_LESSONS_SHARED = lessons; } catch (_) {}
  function bkey(v) {
    if (v == null) return "";
    if (typeof v === "object") v = v.name || v.brawler || v.brawlerName || v.character || v.hero || "";
    return String(v).toLowerCase().replace(/[^a-z0-9]/g, "");
  }
  // --- tuiles : buisson (drapeaux optionnels) et proximite d'un mur / buisson ---
  function tileHasBush(grid, tx, ty) {
    try {
      var c = grid && grid[tx], t = c && c[ty];
      return !!(t && (t._c3034 === true || t._c3035 === true || t.bush === true || t.inBush === true || t.bushTile === true));
    } catch (_) { return false; }
  }
  function tileNearWallOrBush(grid, x, y) {
    if (!grid) return 0;
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    for (var ix = tx - 1; ix <= tx + 1; ix++) {
      for (var iy = ty - 1; iy <= ty + 1; iy++) {
        if (E.isBlocked(grid, ix, iy)) return 1;
        if (tileHasBush(grid, ix, iy)) return 2;
      }
    }
    return 0;
  }
  function isInBush(grid, e) {
    if (!e) return false;
    if (e.bush === true || e.bush === 1 || e.inBush === true || e.hidden === true || e.hiddenInBush === true || e.stealth === true) return true;
    if (!grid) return false;
    return tileHasBush(grid, Math.floor(e.x / TILE), Math.floor(e.y / TILE));
  }
  // Tir possible dans un ennemi cache dans un buisson : ligne directe, sinon 8 points autour de l'ennemi.
  function hasClearShot(grid, ox, oy, e, margin) {
    if (!grid) return true;
    if (losFree(grid, ox, oy, e.x, e.y, margin)) return true;
    if (!isInBush(grid, e)) return false;
    var r = 130;
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4;
      if (losFree(grid, ox, oy, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, margin)) return true;
    }
    return false;
  }
  function aimAngleOf(state) {
    try {
      var v;
      v = state.aimAngle; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.aimDir; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.ownAim; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.ownDir; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.aimAngleDeg; if (typeof v === "number" && isFinite(v)) return norm360(v);
      // v37 : champ reel de l etat de jeu (angle de visee du joueur lu par l esquive) ; absent -> repli sur la derniere direction
      v = state._c2984; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state._c2991; if (typeof v === "number" && isFinite(v)) return norm360(v);
    } catch (_) {}
    return (typeof lastState2.ang === "number" && isFinite(lastState2.ang)) ? lastState2.ang : null;
  }
  function pointHazardFree(hz, x, y, rad) {
    if (!hz || !hz.length) return true;
    for (var i = 0; i < hz.length; i++) {
      var H = hz[i];
      if (H.moving) continue;
      if (Math.hypot(x - H.x, y - H.y) < H.r + rad + 60) return false;
    }
    return true;
  }
  // Spot de couvert : cache de l'ennemi (pas de ligne de vue), proche d'un mur ou buisson, libre, pas dans un danger.
  function findCoverSpot(grid, ox, oy, ownRad, enemy, orng, hz, gas) {
    if (!grid) return null;
    var now = Date.now(), ex = enemy.x, ey = enemy.y;
    var ptx = Math.floor(ox / TILE), pty = Math.floor(oy / TILE), etx = Math.floor(ex / TILE), ety = Math.floor(ey / TILE);
    var c = coverCache;
    if (c.grid === grid && c.ptx === ptx && c.pty === pty && c.etx === etx && c.ety === ety && now - c.t < opts.coverSearchMs) return c.pos;
    stats.coverSearch++;
    var best = null, bestSc = -1e18;
    var rads = [180, 300, 440], nAng = 12;
    for (var ri = 0; ri < rads.length; ri++) {
      for (var ai = 0; ai < nAng; ai++) {
        var a = ai * (2 * Math.PI / nAng);
        var x = ox + Math.cos(a) * rads[ri], y = oy + Math.sin(a) * rads[ri];
        if (E.blockedAt(grid, x, y, ownRad)) continue;
        if (!pointHazardFree(hz, x, y, ownRad)) continue;
        if (gas && Math.hypot(x - gas.x, y - gas.y) > gas.r * opts.gasMargin) continue;
        var ck = tileNearWallOrBush(grid, x, y);
        if (!ck) continue;
        if (losFree(grid, x, y, ex, ey, opts.losMargin)) continue;
        var de = Math.hypot(x - ex, y - ey);
        if (de < 220) continue;
        var dOwn = Math.hypot(x - ox, y - oy);
        var sc = -dOwn + Math.min(de, 2200) * 0.22 + (ck === 1 ? 120 : 80);
        if (de > orng + 250) sc -= (de - orng - 250) * 0.5;
        if (sc > bestSc) { bestSc = sc; best = [x, y]; }
      }
    }
    c.grid = grid; c.ptx = ptx; c.pty = pty; c.etx = etx; c.ety = ety; c.t = now; c.pos = best;
    return best;
  }
  // Spot de peek : ligne de vue sur l'ennemi, pres d'un mur/buisson, a portee de combat, proche du joueur.
  function findPeekSpot(grid, ox, oy, ownRad, enemy, want, orng, hz, gas) {
    if (!grid) return null;
    var now = Date.now(), ex = enemy.x, ey = enemy.y;
    var ptx = Math.floor(ox / TILE), pty = Math.floor(oy / TILE), etx = Math.floor(ex / TILE), ety = Math.floor(ey / TILE);
    var wb = Math.round(want / 60);
    var c = peekCache;
    if (c.grid === grid && c.ptx === ptx && c.pty === pty && c.etx === etx && c.ety === ety && c.wb === wb && now - c.t < opts.coverSearchMs) return c.pos;
    stats.peekSearch++;
    var best = null, bestSc = -1e18;
    var rads = [150, 260, 400, 560, 740], nAng = 12;
    for (var ri = 0; ri < rads.length; ri++) {
      for (var ai = 0; ai < nAng; ai++) {
        var a = ai * (2 * Math.PI / nAng);
        var x = ox + Math.cos(a) * rads[ri], y = oy + Math.sin(a) * rads[ri];
        if (E.blockedAt(grid, x, y, ownRad)) continue;
        if (!pointHazardFree(hz, x, y, ownRad)) continue;
        if (gas && Math.hypot(x - gas.x, y - gas.y) > gas.r * opts.gasMargin) continue;
        var ck = tileNearWallOrBush(grid, x, y);
        if (!ck) continue;
        if (!losFree(grid, x, y, ex, ey, opts.losMargin)) continue;
        var de = Math.hypot(x - ex, y - ey);
        if (de > orng * 1.05) continue;
        var dOwn = Math.hypot(x - ox, y - oy);
        var sc = -dOwn - Math.abs(de - want) * 0.6 + (ck === 1 ? 60 : 40);
        if (sc > bestSc) { bestSc = sc; best = [x, y]; }
      }
    }
    c.grid = grid; c.ptx = ptx; c.pty = pty; c.etx = etx; c.ety = ety; c.wb = wb; c.t = now; c.pos = best;
    return best;
  }

  function norm360(a) { return ((a % 360) + 360) % 360; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function pt(v) {
    if (!v) return null;
    if (typeof v.x === "number" && typeof v.y === "number") return [v.x, v.y];
    if (typeof v[0] === "number" && typeof v[1] === "number") return [v[0], v[1]];
    if (v.pos) return pt(v.pos);
    if (v.position) return pt(v.position);
    return null;
  }
  function normMode(state) {
    var v = null;
    try {
      v = state.mode || state.gameMode || state.Mode || state.modeName || null;
      if (v == null && state._c2989) v = state._c2989.BattleMode || state._c2989.mode || state._c2989.gameMode || null;
      if (v == null) v = state.BattleMode || null;
      if (v == null && state.game && typeof state.game === "object") v = state.game.mode || state.game.name || null;
    } catch (_) {}
    if (v && typeof v === "object") v = v.name || v.id || v.type || null;
    if (typeof v === "number") v = null;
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
  function ownRangeOf(state) {
    var out = 0, src = "defaut";
    try {
      if (typeof state.__vbOwnRange === "number" && state.__vbOwnRange > 0 && isFinite(state.__vbOwnRange)) { out = state.__vbOwnRange; src = "tir joueur (maxRange)"; }
      if (!out) {
        var c = [state.ownRange, state.attackRange, state.brawlerRange, state.rangeMax, state.range];
        var nm = ["ownRange", "attackRange", "brawlerRange", "rangeMax", "range"];
        for (var i = 0; i < c.length; i++) if (typeof c[i] === "number" && c[i] > 0 && isFinite(c[i])) { out = c[i]; src = "state." + nm[i]; break; }
      }
      if (!out) {
        var ow = state.own;
        if (ow && typeof ow === "object") {
          var c2 = [ow.range, ow.attackRange, ow.rangeMax];
          for (var j = 0; j < c2.length; j++) if (typeof c2[j] === "number" && c2[j] > 0 && isFinite(c2[j])) { out = c2[j]; src = "state.own"; break; }
        }
      }
    } catch (_) {}
    if (!out) out = opts.range;
    try { state.__vbOwnSrc = src; } catch (_) {}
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
  function reloadingOf(state) {
    try { return state.ownReloading === true || state.reloading === true || state.ownAmmo === 0 || state.ammo === 0; } catch (_) { return false; }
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
  function wallFree(state, ox, oy, orad, step, ang, ticks) {
    var grid = E.gridOf(state);
    if (!grid) return true;
    try { return !P.dirBlocked(grid, ox, oy, orad, step, ang * D2R, ticks); } catch (_) { return true; }
  }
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
  function tileBlocked(grid, x, y) { return E.isBlocked(grid, Math.floor(x / TILE), Math.floor(y / TILE)); }
  // Ligne de vue : aucun mur entre (x0,y0) et (x1,y1), avec marge laterale (comme BRF, 14 px).
  function losFree(grid, x0, y0, x1, y1, margin) {
    if (!grid) return true;
    var dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
    if (!isFinite(d)) return false; // v50 audit : NaN / Infinity = pas de ligne de vue fiable
    if (!(d > 0)) return true;
    var m = margin == null ? opts.losMargin : margin;
    var ux = dx / d, uy = dy / d, px = -uy * m, py = ux * m;
    var n = Math.ceil(d / opts.losStep);
    if (!isFinite(n) || n > 512) n = 512; // v50 audit : iterations bornees
    for (var i = 2; i < n; i++) {
      var f = i / n, x = x0 + dx * f, y = y0 + dy * f;
      if (tileBlocked(grid, x, y)) return false;
      if (m > 0 && (tileBlocked(grid, x + px, y + py) || tileBlocked(grid, x - px, y - py))) return false;
    }
    return true;
  }
  // ---------- grille : A* (8 directions) avec evasion du gaz ----------
  function tileOf(grid, x, y) {
    var b = (grid && grid.__bounds) || {};
    var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
    if (tx > 80) tx = 80; if (ty > 80) ty = 80;
    var ix = Math.floor(x / TILE), iy = Math.floor(y / TILE);
    return [Math.max(0, Math.min(tx - 1, ix)), Math.max(0, Math.min(ty - 1, iy)), tx, ty];
  }
  function nearestFreeTile(grid, ix, iy, tx, ty, maxR) {
    if (ix < 0 || iy < 0 || ix >= tx || iy >= ty) return null;
    if (!E.isBlocked(grid, ix, iy)) return [ix, iy];
    for (var r = 1; r <= (maxR || 6); r++) {
      for (var dx = -r; dx <= r; dx++) {
        for (var dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          var nx = ix + dx, ny = iy + dy;
          if (nx < 0 || ny < 0 || nx >= tx || ny >= ty) continue;
          if (!E.isBlocked(grid, nx, ny)) return [nx, ny];
        }
      }
    }
    return null;
  }
  // Retourne { path: [[x,y],...], nodes } ; path vide si pas de chemin.
  function findPath(grid, sx, sy, gx, gy, gas) {
    if (!grid) return { path: [], nodes: 0 };
    var s = tileOf(grid, sx, sy), g = tileOf(grid, gx, gy);
    var tx = s[2], ty = s[3];
    var st = nearestFreeTile(grid, s[0], s[1], tx, ty, 3);
    var gl = nearestFreeTile(grid, g[0], g[1], tx, ty, 6);
    if (!st || !gl) return { path: [], nodes: 0 };
    var N = tx * ty;
    if (N > _aN) return { path: [], nodes: 0 };
    stats.pathCalls++;
    var gScore = _gScore, fScore = _fScore, came = _came, closed = _closed;
    gScore.fill(1e9, 0, N); fScore.fill(1e9, 0, N); came.fill(-1, 0, N); closed.fill(0, 0, N);
    function openOut(ix, iy) {
      if (!gas || !(gas.r > 0)) return false;
      return Math.hypot(ix * TILE + TILE / 2 - gas.x, iy * TILE + TILE / 2 - gas.y) > gas.r * opts.gasMargin;
    }
    // tas binaire simple (indices de tuiles, priorite f) : tampon reutilise
    var heap = _heap, hn = 0;
    function push(idx) { heap[hn] = idx; var i = hn++; while (i > 0) { var p = (i - 1) >> 1; if (fScore[heap[p]] <= fScore[heap[i]]) break; var tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp; i = p; } }
    function pop() {
      var top = heap[0]; hn--; if (hn > 0) { heap[0] = heap[hn]; var i = 0; while (true) { var l = i * 2 + 1, rr = l + 1, m = i; if (l < hn && fScore[heap[l]] < fScore[heap[m]]) m = l; if (rr < hn && fScore[heap[rr]] < fScore[heap[m]]) m = rr; if (m === i) break; var tmp = heap[m]; heap[m] = heap[i]; heap[i] = tmp; i = m; } } return top;
    }
    var sIdx = st[0] * ty + st[1], gIdx = gl[0] * ty + gl[1];
    gScore[sIdx] = 0; fScore[sIdx] = Math.hypot(st[0] - gl[0], st[1] - gl[1]);
    push(sIdx);
    var nodes = 0, found = false;
    var DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
    while (hn > 0 && nodes < opts.searchNodes) {
      var cur = pop();
      if (closed[cur]) continue;
      closed[cur] = 1; nodes++;
      if (cur === gIdx) { found = true; break; }
      var cx = (cur / ty) | 0, cy = cur % ty;
      for (var k = 0; k < 8; k++) {
        var nx = cx + DIRS[k][0], ny = cy + DIRS[k][1];
        if (nx < 0 || ny < 0 || nx >= tx || ny >= ty) continue;
        var ni = nx * ty + ny;
        if (closed[ni]) continue;
        if (E.isBlocked(grid, nx, ny)) continue;
        if (openOut(nx, ny)) continue; // tuile dans le gaz : interdite
        if (DIRS[k][0] && DIRS[k][1]) {
          // pas de coupe de coin en diagonale
          if (E.isBlocked(grid, cx + DIRS[k][0], cy) || E.isBlocked(grid, cx, cy + DIRS[k][1])) continue;
        }
        var ng = gScore[cur] + DIRS[k][2];
        if (ng < gScore[ni]) {
          came[ni] = cur; gScore[ni] = ng;
          fScore[ni] = ng + Math.hypot(nx - gl[0], ny - gl[1]);
          push(ni);
        }
      }
    }
    if (!found) return { path: [], nodes: nodes };
    var rev = [], ci = gIdx, guard = 0;
    while (ci >= 0 && guard++ < 5000) { rev.push([(ci / ty) | 0, ci % ty]); if (ci === sIdx) break; ci = came[ci]; }
    rev.reverse();
    var path = [];
    for (var p = 1; p < rev.length; p++) path.push([rev[p][0] * TILE + TILE / 2, rev[p][1] * TILE + TILE / 2]);
    return { path: path, nodes: nodes };
  }
  // Chemin lisse : point le plus loin du chemin visible sans mur depuis la position.
  function smoothWaypoint(grid, ox, oy, orad, path) {
    if (!path || !path.length) return null;
    var pick = path[0];
    for (var i = 1; i < path.length && i < 4; i++) {
      if (!losFree(grid, ox, oy, path[i][0], path[i][1], orad * 0.6)) break;
      pick = path[i];
    }
    return pick;
  }

  // ---------- KillAura (etat d'attaque, comme BRF) ----------
  function auraOf(state, tgt, orng, hp, losOk, reloading, grid) {
    if (!(orng > 0)) return "NO RANGE";
    if (!tgt) return "AIR";
    var d = tgt.d;
    if (d > orng * 1.35) return "FAR";
    if (reloading) return "RELOAD";
    if (!losOk) return "WALL";
    if (hp > 0 && hp < 0.35 && d > 1500) return "REGEN";
    if (d <= orng) return "FIRE";
    return "AMMO";
  }
  // ---------- score des cibles (comme BRF 0x90c) ; v28 : bonus de verrouillage plus fort, cible conservee ----------
  var BASE_SCORE = { kill: 230, wallkill: 230, wallbreak: 210, fight: 210, hit: 150, group: 150 };
  function scoreTargets(list, ox, oy, orng, grid, hp, now, aimAng) {
    var out = [], BASE = BASE_SCORE;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.visible === false) continue; // ennemi non visible = position memorisee -> SEARCH, pas de combat fantome
      var d = Math.hypot(e.x - ox, e.y - oy);
      if (!isFinite(d) || d > orng * 1.35) continue; // v50 audit : rejette NaN / Infinity
      var losOk = losFree(grid, ox, oy, e.x, e.y, opts.losMargin);
      var bush = isInBush(grid, e);
      var clearShot = losOk ? true : (bush ? hasClearShot(grid, ox, oy, e, opts.losMargin) : false);
      var low = e.hpFrac >= 0 && (e.hpFrac <= opts.lowEnemyHp || (e.hp > 0 && e.hp <= opts.lowEnemyAbs));
      var seen = losOk || clearShot;
      var type;
      if (seen) type = low ? "kill" : (d <= orng * 0.7 ? "fight" : (d <= orng ? "hit" : "group"));
      else type = low ? "wallkill" : "wallbreak";
      var hitBonus = seen ? 20 : 0;
      var sc = BASE[type] + hitBonus - (e.hpFrac >= 0 ? e.hpFrac * 10 : 0) - (d / orng) * 5;
      // v29 : score continu - plus proche du reticule, plus dangereuse (portee), tirable dans un buisson
      if (aimAng != null) {
        var angE = Math.atan2(e.y - oy, e.x - ox) * R2D;
        var da = ((angE - aimAng + 540) % 360) - 180;
        sc += Math.cos(da * D2R) * 9;
      }
      if (e.range > 0 && e.range + 120 >= d) sc += 6;
      if (low && seen) sc += 4;
      if (bush && seen) sc += 3;
      if (lastTarget != null && e.id === lastTarget && now - lastT < opts.targetHoldMs) sc += opts.holdBonus;
      out.push({ id: e.id, name: e.name || "", x: e.x, y: e.y, vx: e.vx || 0, vy: e.vy || 0, d: d, hpFrac: e.hpFrac, low: low, los: losOk, clearShot: clearShot, bush: bush, type: type, score: sc, visible: e.visible !== false,
        range: e.range > 0 ? e.range : 0, br: e.br > 0 ? e.br : 40, tank: !!e.tank, melee: !!e.melee });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return out;
  }
  function predictAim(state, t, orng) {
    var bs = opts.bulletSpeed;
    try { if (state && state.__vbShot && state.__vbShot.speed > 0) bs = state.__vbShot.speed; } catch (_) {}
    if (!(bs > 0)) bs = opts.bulletSpeed;
    var ox = lastState ? lastState.ox : 0, oy = lastState ? lastState.oy : 0;
    var t0 = 0, px = t.x, py = t.y;
    for (var i = 0; i < 10; i++) {
      px = t.x + t.vx * t0; py = t.y + t.vy * t0;
      var nt = Math.hypot(px - ox, py - oy) / bs;
      if (!isFinite(nt) || nt < 0) nt = 0;
      if (nt > opts.maxLeadT) nt = opts.maxLeadT;
      t0 = nt;
    }
    return { x: t.x + t.vx * t0, y: t.y + t.vy * t0, t: t0 };
  }

  function plan(state, col, ownPos, ownSpd, ownRad, cfg) {
    var now = Date.now();
    stats.plan++;
    var ox = ownPos ? ownPos[0] : 0, oy = ownPos ? ownPos[1] : 0, i;
    if (typeof ox !== "number" || !isFinite(ox)) ox = 0; // v50 audit : position joueur assainie
    if (typeof oy !== "number" || !isFinite(oy)) oy = 0;
    if (typeof ownRad !== "number" || !(ownRad > 0) || !isFinite(ownRad)) ownRad = 40; // v50 audit : rayon joueur assaini
    var grid = E.gridOf(state);
    var step = ownSpd * E.TICK; if (!(step > 0)) step = 27;
    var orng = ownRangeOf(state);
    var hp = hpFracOf(state);
    var mode = normMode(state);
    var center = mapCenterOf(state);
    var hz = [];
    try { hz = (col && col.hazardsRaw) || E.collectHazards(state) || []; } catch (_) { hz = []; }
    var reloading = reloadingOf(state);

    // ---- 1. ennemis : memoire + vitesse ----
    var vis = (col && col.enemies) || [];
    var seen = {};
    for (i = 0; i < vis.length; i++) {
      var e = vis[i];
      if (!e || typeof e.x !== "number" || typeof e.y !== "number" || !isFinite(e.x) || !isFinite(e.y)) continue; // v50 audit : ennemi non fini ignore
      var id = e.id != null ? String(e.id) : ("e" + i);
      var prev = memory[id], vx = 0, vy = 0;
      if (prev && now > prev.t) {
        var dt = (now - prev.t) / 1000;
        if (dt > 0.02 && dt < 2) { vx = (e.x - prev.x) / dt; vy = (e.y - prev.y) / dt; }
        else { vx = prev.vx; vy = prev.vy; }
      }
      // v34 : entree memoire reutilisee (plus d'objet par ennemi et par plan)
      var mm2 = memory[id];
      if (!mm2) { mm2 = memory[id] = { x: 0, y: 0, t: 0, vx: 0, vy: 0, hpFrac: -1, hp: 0, tank: false, melee: false, range: 0, br: 40, name: "", bush: 0 }; }
      mm2.x = e.x; mm2.y = e.y; mm2.t = now; mm2.vx = vx; mm2.vy = vy; mm2.hpFrac = e.hpFrac; mm2.hp = e.hp || 0;
      mm2.tank = !!e.tank; mm2.melee = !!e.melee; mm2.range = e.range > 0 ? e.range : 0; mm2.br = e.br > 0 ? e.br : 40;
      mm2.name = e.name || e.brawler || "";
      mm2.bush = (e.bush === true || e.inBush === true || e.hidden === true || e.hiddenInBush === true || e.stealth === true) ? 1 : 0;
      seen[id] = 1;
    }
    var known = [];
    for (var mid in memory) {
      var m = memory[mid];
      var age = now - m.t;
      if (age > opts.memMs) { delete memory[mid]; continue; }
      var visible = !!seen[mid];
      var ageS = age / 1000;
      var px = m.x + (visible ? 0 : m.vx * Math.min(ageS, 1.5) * 0.6);
      var py = m.y + (visible ? 0 : m.vy * Math.min(ageS, 1.5) * 0.6);
      known.push({ id: mid, name: m.name || "", bush: m.bush || 0, x: px, y: py, vx: visible ? m.vx : 0, vy: visible ? m.vy : 0, hpFrac: m.hpFrac, hp: m.hp,
        range: m.range || 0, br: m.br || 40, tank: !!m.tank, melee: !!m.melee,
        visible: visible, age: age, d: Math.hypot(px - ox, py - oy) });
    }
    known.sort(function (a, b) { return a.d - b.d; });
    var tgt = known.length ? known[0] : null;

    // ---- 2. gaz (mode showdown / zone) ----
    var gasP = pt(state.gas || state.gasCenter || state.poison || state.safeZone || state.showdownZone);
    var gasR = 0;
    try {
      var go = state.gas || state.poison || state.safeZone || state.showdownZone;
      if (go) gasR = go.r || go.radius || go[2] || 0;
    } catch (_) { gasR = 0; }
    var gas = (gasP && gasR > 0) ? { x: gasP[0], y: gasP[1], r: gasR } : null;
    var dGas = gas ? Math.hypot(ox - gas.x, oy - gas.y) : 0;
    var outOfGas = !!(gas && dGas > gas.r * opts.gasMargin);

    // ---- 3. cibles scorees + verrouillage (v28 : la cible choisie est gardee targetHoldMs) ----
    var ownName = "";
    try {
      ownName = bkey(state.ownName || state.brawler || state.brawlerName || state.ownBrawler || state.hero || (state.own && (state.own.name || state.own.brawler)) || "");
    } catch (_) {}
    var aimAng = aimAngleOf(state);
    var scored = scoreTargets(known, ox, oy, orng, grid, hp, now, aimAng);
    var best = null;
    if (scored.length) {
      best = scored[0];
      // verrou : la cible en cours est gardee targetHoldMs tant qu'elle reste valide (elle ne disparait pas du score)
      if (lastTarget != null && now - lastT < opts.targetHoldMs && best.id !== lastTarget) {
        for (i = 0; i < scored.length; i++) {
          if (scored[i].id === lastTarget) { best = scored[i]; break; }
        }
      }
    }
    var farTgt = null;
    if (!best) for (i = 0; i < known.length; i++) { if (known[i].visible && known[i].d > orng * 1.35) { farTgt = known[i]; break; } }
    var tgtRef = best || farTgt || tgt;
    var losOk = tgtRef ? losFree(grid, ox, oy, tgtRef.x, tgtRef.y, opts.losMargin) : false;
    var aura = auraOf(state, tgtRef, orng, hp, losOk, reloading, grid);
    lastState = { ox: ox, oy: oy };

    // ---- 4. buts utilitaires ----
    function awayPoint(dist) {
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
      var bestG = null, bestScore = -1e18;
      for (var s = 0; s < 24; s++) {
        var a = s * 15;
        var ux = Math.cos(a * D2R), uy = Math.sin(a * D2R);
        var nx = ox + ux * 700, ny = oy + uy * 700;
        var clear = 1e9;
        for (var q = 0; q < known.length; q++) {
          var K = known[q];
          var c = Math.hypot(nx - K.x, ny - K.y) - (K.range > 0 ? K.range : orng * 0.88);
          if (c < clear) clear = c;
        }
        var score = Math.min(clear, 900);
        if (!wallFree(state, ox, oy, ownRad, step, a, 18)) score -= 100000;
        if (hz.length && !hazardFree(hz, ox, oy, ownRad, step, a, 18)) score -= 200000;
        if (gas && Math.hypot(nx - gas.x, ny - gas.y) < gas.r * 0.6) score -= 50000;
        score -= 0.08 * Math.hypot(nx - center[0], ny - center[1]);
        // v29 : preferer une fuite qui longe un mur / buisson
        if (grid && tileNearWallOrBush(grid, nx, ny) === 1) score += 60;
        if (score > bestScore) { bestScore = score; bestG = [nx, ny]; }
      }
      return bestG || awayPoint(700);
    }
    // v29 : portee ennemie reelle ou apprise (lecons par brawler)
    function enemyReachOf(t) {
      if (!t) return 0;
      var r = t.range > 0 ? t.range : 0;
      var lr = t.name ? lessons.reachFor(bkey(t.name)) : 0;
      return Math.max(r, lr);
    }
    // Distance de combat visee selon la classe du brawler, la portee ENNEMIE et les lecons.
    function wantDist(t) {
      var melee = orng <= 600;
      var want;
      if (melee) want = ownRad + 150;
      else if (orng >= 1600) want = 0.80 * orng;        // longue portee : rester vers 80 % de la portee
      else want = 0.66 * orng;                          // portee moyenne : rester vers 66 %
      var er = enemyReachOf(t);
      var ownC = ownName ? lessons.cautionFor(ownName) : 0;
      var enC = (t && t.name) ? lessons.cautionFor(bkey(t.name)) : 0;
      var caution = Math.min(opts.cautionMax, ownC * 0.5 + enC);
      if (er > 0) {
        var pressing = hp >= 0.80; // pousse si on a l'avantage de vie
        if (want >= er + 100) {
          // on depasse la portee ennemie : se tenir juste au-dela (+ prudence)
          want = pressing ? er + 50 + caution : er + 150 + caution;
          var loC = ownRad + 120; if (want < loC) want = loC;
        } else if (er >= orng) {
          // l'ennemi porte plus loin : il faut fermer jusqu'a notre distance efficace
          if (caution > 0) want = Math.min(0.92 * orng, want + caution * 0.5);
        } else {
          // portees qui se chevauchent : rester hors de sa portee si la zone de confort le permet
          var w2 = er + 150 + caution;
          if (er >= want - 50) want = Math.min(0.92 * orng, w2);
          else if (w2 < want) want = w2;
          if (want < 0.55 * orng) want = 0.55 * orng;
        }
      } else if (caution > 0) {
        want = Math.min(want + caution * 0.5, 0.92 * orng);
      }
      // tank / ennemi au corps a corps : ne jamais coller (recul adapte)
      if (t && (t.tank || t.melee)) {
        want = Math.max(want, 0.85 * orng);
        if (er > 0) want = Math.max(want, er + 120 + caution);
      }
      want = Math.max(want, ownRad + 120);
      want = Math.min(want, 0.92 * orng);
      if (!isFinite(want)) want = Math.max(ownRad + 120, Math.min(0.66 * orng, 1800)); // v50 audit : distance toujours finie
      return want;
    }
    function bandOf(t, want) {
      var half = orng <= 600 ? 60 : opts.comfortHalf;
      return [Math.max(ownRad + 60, want - half), Math.min(0.95 * orng, want + half)];
    }
    function combatGoal(t) {
      if (!t || !isFinite(t.x) || !isFinite(t.y)) return [ox, oy]; // v50 audit : but toujours fini
      var want = wantDist(t), bd = bandOf(t, want);
      var dx = ox - t.x, dy = oy - t.y, d = Math.hypot(dx, dy) || 1;
      var tlos = losFree(grid, ox, oy, t.x, t.y, opts.losMargin);
      if (d < bd[0]) {
        // trop pres : reculer droit a l'oppose de l'ennemi (jamais vers lui)
        return [t.x + dx / d * (bd[1] + 40), t.y + dy / d * (bd[1] + 40)];
      }
      if (d > bd[1]) {
        // trop loin : approcher jusqu'a la distance visee
        return [t.x + dx / d * want, t.y + dy / d * want];
      }
      // dans la bande : strafe autour de l'ennemi a distance constante (sens garde, change rarement)
      if (!tlos) {
        // mur entre nous et la cible : chercher un cote qui voit la cible et est libre
        for (var s = 1; s <= 6; s++) {
          for (var sign = -1; sign <= 1; sign += 2) {
            var a = Math.atan2(dy, dx) + sign * strafeDir * (0.35 * s);
            var cx = t.x + Math.cos(a) * want, cy = t.y + Math.sin(a) * want;
            if (losFree(grid, cx, cy, t.x, t.y, opts.losMargin) && !E.blockedAt(grid, cx, cy, ownRad)) return [cx, cy];
          }
        }
        return [t.x, t.y];
      }
      var a2 = Math.atan2(dy, dx) + strafeDir * 0.32;
      return [t.x + Math.cos(a2) * want, t.y + Math.sin(a2) * want];
    }

    // ---- 5. machine d'etat (v28 : priorite au combat, sinon objectif / patrouille) ----
    var st = "ROAM", goal = null, why = "", fire = false, coverUsed = "";
    var nearestV = null;
    for (i = 0; i < known.length; i++) { if (known[i].visible) { nearestV = known[i]; break; } }
    var wantV = best ? wantDist(best) : (nearTgtWant(farTgt || tgt));
    function nearTgtWant(t) { return t ? wantDist(t) : 0; }
    if (outOfGas) {
      st = "GAS";
      var gd = Math.hypot(ox - gas.x, oy - gas.y) || 1;
      goal = [gas.x + (ox - gas.x) / gd * gas.r * 0.55, gas.y + (oy - gas.y) / gd * gas.r * 0.55];
      why = "hors zone sure (d=" + Math.round(dGas) + " > " + Math.round(gas.r * opts.gasMargin) + "): retour dans le gaz";
    } else if (best && (best.los || best.clearShot) && best.d <= orng * 1.02) {
      fire = true;
    }
    if (!goal) {
      var lowHp = hp > 0 && hp < opts.lowHp && best && best.d < 0.8 * orng + 150;
      var veryLow = hp > 0 && hp < opts.veryLowHp && nearestV && nearestV.d < 1150;
      var vsTank = best && (best.tank || best.melee) && hp < 0.7 && best.d < 0.6 * orng;
      // v29 : hysteresis de recul - on entre sous le seuil, on ne sort qu'au-dessus de retreatCalm
      if (!retreating) retreating = !!(veryLow || lowHp || vsTank);
      else if (hp >= opts.retreatCalm && (!nearestV || nearestV.d > 0.6 * orng)) retreating = false;
      if (retreating) {
        st = "RETREAT"; goal = fleeGoal();
        why = "recul: " + (veryLow ? "vie tres basse " : (lowHp ? "vie basse " : "contre tank/corps a corps ")) + Math.round(hp * 100) + "%, ennemi a " + Math.round(best ? best.d : (nearestV ? nearestV.d : 0)) + " px";
      } else if (best && (best.type === "kill" || best.type === "wallkill")) {
        st = "KILL"; goal = combatGoal(best);
        why = "combat " + best.id + " (bas en vie): d=" + Math.round(best.d) + ", vise " + Math.round(wantV) + ", portee " + Math.round(orng) + ", " + (best.los ? "ligne de vue OK" : "contourne le mur");
      } else if (best) {
        var w0 = wantV, bd0 = bandOf(best, w0);
        // hysteresis de bande : une fois dans la bande, on y reste avec une marge de bandHyst
        var loE = bd0[0], hiE = bd0[1], sameT = bandHoldId === best.id;
        if (sameT && bandHold) { loE -= opts.bandHyst; hiE += opts.bandHyst; }
        else if (sameT) { loE += 15; hiE -= 15; }
        var inBand = best.d >= loE && best.d <= hiE && best.los;
        bandHold = inBand; bandHoldId = best.id;
        st = inBand ? "KEEP" : "FIGHT";
        // v29 : couvert / peek quand on ne tire pas (rechargement ou pas de ligne de vue)
        if (opts.coverPeek && grid && best.d <= orng * 1.05) {
          if (reloading) {
            var cs = findCoverSpot(grid, ox, oy, ownRad, best, orng, hz, gas);
            if (cs) { goal = cs; coverUsed = " | couvert (rechargement)"; }
          } else if (!best.los && !best.clearShot) {
            var ps = findPeekSpot(grid, ox, oy, ownRad, best, w0, orng, hz, gas);
            if (ps) { goal = ps; coverUsed = " | peek: sortie de couvert pour tirer"; }
            else {
              var cs2 = findCoverSpot(grid, ox, oy, ownRad, best, orng, hz, gas);
              if (cs2) { goal = cs2; coverUsed = " | couvert (sans ligne de vue)"; }
            }
          }
        }
        if (!goal) goal = combatGoal(best);
        why = (st === "KEEP" ? "combat a distance " : (best.d < bd0[0] ? "trop pres: recul controle " : "approche: ")) + best.id + ", d=" + Math.round(best.d) + ", bande " + Math.round(bd0[0]) + "-" + Math.round(bd0[1]) + ", portee " + Math.round(orng) + ", killaura=" + aura + (best.los ? "" : ", sans ligne de vue") + (best.clearShot && !best.los ? ", tir dans le buisson" : "") + coverUsed;
      } else if (farTgt) {
        st = "HUNT";
        goal = [farTgt.x, farTgt.y];
        why = "approche " + farTgt.id + ": d=" + Math.round(farTgt.d) + " > portee " + Math.round(orng);
      } else if (tgt && tgt.age < 2500) {
        st = "SEARCH";
        goal = [tgt.x, tgt.y];
        why = "recherche " + tgt.id + ": vu il y a " + Math.round(tgt.age) + " ms, d=" + Math.round(tgt.d);
      }
    }
    if (!goal) {
      // ROAM : objectif de mode si connu, sinon patrouille sur la carte
      var gc = null, objName = "", holdZone = false, zoneR = 0;
      try {
        if (mode === "gemgrab") {
          // v29 : prendre la gemme au sol la plus proche si la liste est fournie
          var gemList = null;
          if (Array.isArray(state.gems)) gemList = state.gems; else if (Array.isArray(state.gemList)) gemList = state.gemList;
          if (gemList && gemList.length) {
            var gp = null, gd2 = 1e18;
            for (var gi = 0; gi < gemList.length; gi++) {
              var gp2 = pt(gemList[gi]); if (!gp2) continue;
              var dg2 = Math.hypot(gp2[0] - ox, gp2[1] - oy);
              if (dg2 < gd2) { gd2 = dg2; gp = gp2; }
            }
            if (gp) { gc = gp; objName = "gemme la plus proche"; }
          }
          if (!gc) { gc = pt(state.gemCenter || state.gems || state.gemZone || state.objective); objName = "gemmes"; }
        }
        else if (mode === "brawlball") {
          var ball = pt(state.ball || state.Ball || state.ballPos || state.football);
          var eg = pt(state.enemyGoal || state.ballGoal || state.goal || state.enemyNet || state.targetGoal);
          var ownBall = state.hasBall === true || state.ownBall === true || state.ballOwned === true || state.ballOwner === "own" || state.ballOwner === "team";
          if (ownBall && eg) { gc = eg; objName = "ballon vers le but adverse (porte)"; }
          else if (ball) {
            gc = ball; objName = "ballon";
            if (eg && Math.hypot(ox - ball[0], oy - ball[1]) < 350) {
              var bx = eg[0] - ball[0], by = eg[1] - ball[1], bl = Math.hypot(bx, by) || 1;
              gc = [ball[0] + bx / bl * 350, ball[1] + by / bl * 350]; objName = "ballon vers le but adverse";
            }
          } else if (eg) { gc = eg; objName = "but adverse"; }
        }
        else if (mode === "hotzone") {
          gc = pt(state.hotZone || state.zone || state.captureZone || state.hotZoneCenter); objName = "zone chaude";
          var ho = state.hotZone || state.zone || state.captureZone;
          zoneR = (ho && (ho.r || ho.radius)) || (typeof state.hotZoneR === "number" && state.hotZoneR > 0 ? state.hotZoneR : 0) || 420;
          holdZone = true;
        }
        else if (mode === "heist") {
          gc = pt(state.enemySafe || state.enemyHeist || state.enemyVault); objName = "coffre ennemi";
          if (!gc) { gc = pt(state.enemyObjective || state.enemyBase); if (gc) objName = "objectif ennemi"; }
        }
        else if (gas) { gc = [gas.x, gas.y]; objName = "centre de la zone sure"; }
        else if (state.objective) { gc = pt(state.objective); objName = "objectif"; }
      } catch (_) { gc = null; }
      var distObj = gc ? Math.hypot(ox - gc[0], oy - gc[1]) : 1e9;
      var objArrive = (mode === "gemgrab" && /gemme/.test(objName)) ? 90 : 200;
      var needObj = !!gc && (holdZone ? distObj > zoneR * 0.55 : distObj > objArrive);
      if (gc && holdZone && !needObj) {
        // v29 : deja bien place dans la zone -> on tient la zone au lieu de partir en patrouille
        goal = gc; st = "ROAM";
        why = "objectif " + objName + ": tenue dans la zone (d=" + Math.round(distObj) + ", rayon " + Math.round(zoneR) + ")";
      } else if (needObj) {
        goal = gc; st = "ROAM";
        why = "objectif " + objName + ": d=" + Math.round(distObj);
      } else {
        // PATROUILLE : point de carte eloigne et libre ; change a l'arrivee (180 px) ou apres 2,8 s
        var pb = { w: 80, h: 80 };
        try { var gb = grid && grid.__bounds; if (gb && gb.w > 0 && gb.h > 0) pb = gb; } catch (_) {}
        var PW = pb.w * TILE, PH = pb.h * TILE;
        var patrolPts = [[0.5, 0.5], [0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7], [0.5, 0.25], [0.5, 0.75], [0.25, 0.5], [0.75, 0.5]];
        var patrolPt = function (p) {
          var x = p[0] * PW, y = p[1] * PH;
          if (grid && E.blockedAt(grid, x, y, 60)) return null;
          return [x, y];
        };
        var needNew = !patrol.goal || now - patrol.t > 2800 || Math.hypot(ox - patrol.goal[0], oy - patrol.goal[1]) < 180;
        if (needNew) {
          var pickP = null, pickI = -1, pickSc = -1e18;
          for (var pi = 0; pi < patrolPts.length; pi++) {
            if (pi === patrol.idx) continue;
            var fp = patrolPt(patrolPts[pi]);
            if (!fp) continue;
            var pd = Math.hypot(fp[0] - ox, fp[1] - oy);
            if (pd < 300) continue;
            var sc3 = Math.min(pd, 2500) - Math.abs(pd - 1100) * 0.25;
            if (sc3 > pickSc) { pickSc = sc3; pickP = fp; pickI = pi; }
          }
          if (!pickP) { pickP = patrolPt([0.5, 0.5]) || [PW / 2, PH / 2]; pickI = 0; }
          patrol.goal = pickP; patrol.idx = pickI; patrol.t = now;
        }
        goal = patrol.goal; st = "ROAM";
        why = "patrouille: point " + patrol.idx + "/" + patrolPts.length + ", d=" + Math.round(Math.hypot(goal[0] - ox, goal[1] - oy));
      }
    }

    // ---- 6. chemin : A* seulement pour les longs trajets (ROAM, HUNT, SEARCH, RETREAT) ; combat = direct ----
    var pathRes = { path: [], nodes: 0 }, waypoint = null;
    var dGoal = Math.hypot(goal[0] - ox, goal[1] - oy);
    var needPath = !!grid && ((st === "ROAM" || st === "HUNT" || st === "SEARCH" || st === "RETREAT" || st === "GAS") ? dGoal > 320 : !wallFree(state, ox, oy, ownRad, step, Math.atan2(goal[1] - oy, goal[0] - ox) * R2D, 12));
    if (needPath) {
      // v33 : A* recalcule seulement si la grille, la tuile de depart ou la tuile d'arrivee change (ou apres 300 ms)
      var pc = pathCache;
      var gtx = Math.floor(goal[0] / TILE), gty = Math.floor(goal[1] / TILE);
      var stx = Math.floor(ox / TILE), sty = Math.floor(oy / TILE);
      if (pc.res && pc.grid === grid && pc.gx === gtx && pc.gy === gty && pc.sx === stx && pc.sy === sty && (now - pc.t) < 300 && pc.res.path.length > 0) {
        pathRes = { path: pc.res.path, nodes: 0 };
        stats.pathReuse++;
      } else {
        try { pathRes = findPath(grid, ox, oy, goal[0], goal[1], gas); } catch (_) { pathRes = { path: [], nodes: 0 }; }
        if (pathRes.path.length > 0 || !pc.res) { pc.grid = grid; pc.sx = stx; pc.sy = sty; pc.gx = gtx; pc.gy = gty; pc.t = now; pc.res = pathRes; }
      }
      waypoint = smoothWaypoint(grid, ox, oy, ownRad, pathRes.path);
    }
    var navGoal = waypoint ? waypoint : goal;
    // but dans un danger fixe du decor : on le sort
    if (hz.length) {
      for (i = 0; i < hz.length; i++) {
        var HK = hz[i];
        if (HK.moving) continue;
        if (Math.hypot(navGoal[0] - HK.x, navGoal[1] - HK.y) < HK.r + 120) {
          var hax = ox - HK.x, hay = oy - HK.y, hal = Math.hypot(hax, hay) || 1;
          navGoal = [HK.x + hax / hal * (HK.r + 240), HK.y + hay / hal * (HK.r + 240)];
        }
      }
    }

    // ---- 7. direction : lissage (pas de tremblement) + anti-blocage ----
    var wantAng = Math.atan2(navGoal[1] - oy, navGoal[0] - ox) * R2D;
    if (!isFinite(wantAng)) wantAng = tgtRef ? Math.atan2(tgtRef.y - oy, tgtRef.x - ox) * R2D : ((now / 100) % 360);
    if (!isFinite(wantAng)) wantAng = 0;
    wantAng = norm360(wantAng);
    // anti-blocage : peu de mouvement pendant > 450 ms alors qu'un but existe -> changer de sens de strafe, une fois
    try {
      var lm = state.__vbBrLast;
      if (lm && now - lm.t > 450 && now - lm.t < 1100 && Math.hypot(ox - lm.x, oy - lm.y) < 22) {
        if (!state.__vbUnstickT || now - state.__vbUnstickT > 900) {
          state.__vbUnstickT = now;
          strafeDir = -strafeDir;
          why += " | deblocage: sens de strafe inverse";
        }
      }
      if (!lm || Math.hypot(ox - lm.x, oy - lm.y) >= 22 || now - lm.t > 1100) state.__vbBrLast = { x: ox, y: oy, t: now };
    } catch (_) {}
    var lastAng = lastState2.ang, ang = wantAng;
    if (typeof lastAng === "number" && isFinite(lastAng)) {
      var dA = ((wantAng - lastAng + 540) % 360) - 180;
      var maxTurn = st === "RETREAT" || st === "FIGHT" ? opts.maxTurnFast : opts.maxTurn;
      if (dA > maxTurn) dA = maxTurn; else if (dA < -maxTurn) dA = -maxTurn;
      ang = norm360(lastAng + dA);
    }
    // mur / danger sur la direction lissee : petit ecart autour, sinon freeAngle complet
    if (!(wallFree(state, ox, oy, ownRad, step, ang, 12) && hazardFree(hz, ox, oy, ownRad, step, ang, 12))) {
      var offs2 = [12, -12, 25, -25, 40, -40, 60, -60];
      var foundA = null;
      for (i = 0; i < offs2.length; i++) {
        var ca = norm360(ang + offs2[i]);
        if (wallFree(state, ox, oy, ownRad, step, ca, 12) && hazardFree(hz, ox, oy, ownRad, step, ca, 12)) { foundA = ca; break; }
      }
      if (foundA == null) foundA = norm360(freeAngle(state, hz, ox, oy, ownRad, step, ang, 18));
      ang = foundA;
    }
    lastState2.ang = ang;
    var cands = [ang];
    var offs3 = [15, -15, 35, -35, 60, -60];
    for (i = 0; i < offs3.length; i++) cands.push(norm360(ang + offs3[i]));
    // penalite de proximite (planificateur) : barriere douce autour des ennemis proches
    var near = [];
    for (i = 0; i < known.length; i++) {
      var NK = known[i];
      var bw = bandOf(NK, wantDist(NK));
      near.push({ x: NK.x, y: NK.y, r: bw[0] + 100, pen: 500 });
    }
    // point de visee anticipe pour la meilleure cible
    var aim = null, targetId = null;
    if (best) {
      aim = predictAim(state, best, orng);
      targetId = best.id; lastTarget = best.id; lastT = now;
    }
    var dtSrc = best || farTgt || null;
    var dbgT = dtSrc ? { id: dtSrc.id, name: dtSrc.name || "", type: best ? best.type : "hunt", score: best ? r1(best.score) : 0, d: dtSrc.d, want: wantDist(dtSrc), band: bandOf(dtSrc, wantDist(dtSrc)),
      range: dtSrc.range || 0, enemyReach: enemyReachOf(dtSrc), x: dtSrc.x, y: dtSrc.y, vx: dtSrc.vx || 0, vy: dtSrc.vy || 0, hpFrac: dtSrc.hpFrac, visible: dtSrc.visible !== false, los: !!losOk,
      clearShot: best ? !!best.clearShot : false, bush: best ? !!best.bush : false } : null;
    if (dbgT && targetId == null) targetId = dbgT.id;

    // ---- 8. lecons par brawler : mises a jour rares, au rythme du plan (pas par image) ----
    try {
      if (lastHpFrac >= 0 && hp < lastHpFrac - 0.02 && nearestV && nearestV.name) {
        if (lessons.recordHit(bkey(nearestV.name), nearestV.d, nearestV.range > 0 ? nearestV.range : 0)) stats.lessonUpdates++;
      }
      // v37 : kills detectes proprement (hpFrac d un ennemi visible passe de > 0 a <= 0 entre deux plans) -> bilan d echange
      var tookDmg = lastHpFrac >= 0 && hp < lastHpFrac - 0.02;
      for (i = 0; i < vis.length; i++) {
        var ek = vis[i];
        if (!ek) continue;
        var ekId = ek.id != null ? String(ek.id) : ("e" + i);
        var ekHp = ek.hpFrac, ekPrev = lastEnemyHp[ekId];
        if (typeof ekHp === "number" && ekHp >= 0) {
          var ekName = ek.name || ek.brawler || (ekPrev && ekPrev.name) || "";
          var ekDist = Math.hypot(ek.x - ox, ek.y - oy);
          var ekRange = ek.range > 0 ? ek.range : ((ekPrev && ekPrev.range) || 0);
          if (ekPrev && ekPrev.hpFrac > 0 && ekHp <= 0 && ekName) {
            lessons.closeTrade(bkey(ekName), { kill: true, died: false,
              underRange: ekRange > 0 && ekDist <= ekRange + 120,
              tooClose: ekDist < 320 || (ekRange > 0 && ekDist < ekRange * 0.5),
              damageTaken: tookDmg });
            stats.lessonUpdates++;
            delete lastEnemyHp[ekId];
            continue;
          }
          lastEnemyHp[ekId] = { hpFrac: ekHp, name: ekName, range: ekRange, t: now };
        }
      }
      for (var ekKey in lastEnemyHp) { if (now - lastEnemyHp[ekKey].t > 12000) delete lastEnemyHp[ekKey]; }
      // v37 : propre mort -> bilan de l echange avec l ennemi le plus proche, puis memoire de deces du brawler joue
      if (lastHpFrac > 0.02 && hp <= 0.001) {
        if (nearestV && nearestV.name) {
          var nRange = nearestV.range > 0 ? nearestV.range : 0;
          lessons.closeTrade(bkey(nearestV.name), { kill: false, died: true,
            underRange: nRange > 0 && nearestV.d <= nRange + 120,
            tooClose: nearestV.d < 320 || (nRange > 0 && nearestV.d < nRange * 0.5),
            damageTaken: true });
          stats.lessonUpdates++;
        }
        if (ownName) lessons.onDeath(ownName);
        lastEnemyHp = {};
      }
    } catch (_) {}
    lastHpFrac = hp;
    if (lastLessonGrid && lastLessonGrid !== grid) { try { lessons.onMatchEnd(); } catch (_) {} }
    lastLessonGrid = grid;
    if (lessons.pending()) { try { lessons.save(false, now); } catch (_) {} }

    return { ang: ang, goal: [goal[0], goal[1]], navGoal: [navGoal[0], navGoal[1]], weight: 0.15, cands: cands, mode: mode,
      cls: orng >= 1600 ? "long" : (orng <= 600 ? "melee" : "short"), known: known.length, near: near, hazards: hz.length,
      orng: orng, orngSrc: state.__vbOwnSrc || "defaut", dbgT: dbgT, brain: true, state: st, aura: aura, why: why, fire: fire,
      cover: coverUsed, bush: best ? !!best.bush : false, clearShot: best ? !!best.clearShot : false,
      targetId: targetId, aim: aim, targetType: best ? best.type : (farTgt ? "hunt" : null), pathLen: pathRes.path.length, nodes: pathRes.nodes, targets: scored, hzList: hz };
  }

  return { plan: plan, opts: opts, CFG: DEFAULTS, auraOf: auraOf, scoreTargets: scoreTargets, losFree: losFree,
    findPath: findPath, smoothWaypoint: smoothWaypoint, normMode: normMode, norm360: norm360,
    lessons: lessons, findCoverSpot: findCoverSpot, findPeekSpot: findPeekSpot, hasClearShot: hasClearShot, isInBush: isInBush, tileHasBush: tileHasBush, bkey: bkey,
    stats: stats, pathStats: function () { return { plan: stats.plan, pathCalls: stats.pathCalls, pathReuse: stats.pathReuse, coverSearch: stats.coverSearch, peekSearch: stats.peekSearch, lessonUpdates: stats.lessonUpdates, lessonSaves: stats.lessonSaves }; },
    statsReset: function () { stats.plan = 0; stats.pathCalls = 0; stats.pathReuse = 0; stats.coverSearch = 0; stats.peekSearch = 0; stats.lessonUpdates = 0; stats.lessonSaves = 0; pathCache.res = null; pathCache.grid = null; },
    reset: function () {
      memory = {}; lastTarget = null; lastT = 0; lastState = null; patrol = { goal: null, idx: -1, t: 0 }; lastState2 = { ang: null };
      strafeDir = 1; pathCache.res = null; pathCache.grid = null;
      retreating = false; bandHoldId = null; bandHold = false; lastHpFrac = -1; lastLessonGrid = null; lastEnemyHp = {};
      coverCache.grid = null; coverCache.pos = null; coverCache.t = 0; peekCache.grid = null; peekCache.pos = null; peekCache.t = 0;
    },
    patrol: function () { return patrol; } };
})();
try { globalThis.__VB_TEST.BRAIN = __VB_BRAIN; } catch (_) {}

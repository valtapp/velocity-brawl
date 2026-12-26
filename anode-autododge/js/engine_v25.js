// ===== Velocity Brawl v25 : moteur de dodge + Auto Move (inchange v24) + AIMBOT + X-RAY + journaux =====
// Base v24 inchangee (menu, 3 moteurs, config, Auto Move en arriere-plan, journal Auto Move).
// Nouveau v25 :
//  - AIMBOT (__VB_AIM, js/aim_v25.js) : remplace l'aimbot du mod (desactive au demarrage : Config._c136,
//    _c140, _c4504, _c124 = false). Meme canal natif que l'aimbot du mod (NativeAPI._c255._c1269._c2876,
//    onLeave : point de visee remplace). Prediction par vitesse reelle de l'ennemi (deplacement entre deux
//    images) et vitesse de balle du brawler (projectile du joueur, defaut 2200 px/s). Refus de tir hors
//    portee reelle ou derriere un mur. Vise le centre de la hitbox.
//  - X-RAY : panneau texte a l'ecran (overlay Android) avec les ennemis lus en memoire (buissons,
//    invisibilite), vie, nom, distance ; memes lectures que l'aimbot ; trains et decor exclus.
//  - JOURNAL save/vb_aimbot_debug.txt (1 maj/s) : cible, position, vitesse, vitesse de balle, portee, angle
//    calcule, point applique, raison si pas de tir, erreurs.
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

  function num(v, d) { return (typeof v === "number" && isFinite(v)) ? v : d; }
  function r2(x) { return Math.round(x * 100) / 100; }

  // ---------- carte ----------
  function gridOf(state) { try { return (state && state._c1012) || null; } catch (_) { return null; } }
  function tileFlags(grid) {
    var cols = [], b = (grid && grid.__bounds) || {};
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
        if (typeof p.x === "number" && typeof p.y === "number") return [p.x, p.y];
        if (typeof p[0] === "number" && typeof p[1] === "number") return [p[0], p[1]];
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
        if (o.isOwn === true || o.enemy === false || o.own === true) continue;
        var p = entityPt(o);
        if (!p) continue;
        // marqueur d'entite : vie / equipe / pointeur de joueur
        var hasHp = typeof o.hp === "number" || typeof o.health === "number" || typeof o.maxHp === "number" || typeof o.maxHealth === "number";
        var hasTeam = typeof o.team === "number" || typeof o.teamId === "number";
        var hasPlayer = typeof o._c2851 === "function" || typeof o._c2977 === "function" || typeof o._c1147 === "function" || o.isPlayer === true;
        if (!force && !hasHp && !hasTeam && !hasPlayer) continue;
        if (ownTeam != null && o.team != null && o.team === ownTeam && !force) continue;
        var d = Math.hypot(p[0] - ox, p[1] - oy);
        valid++;
        if (d > look + 150) continue;
        var eid = o.id != null ? String(o.id) : (o.uid != null ? String(o.uid) : srcName + "." + kk);
        var er = num(o.radius, num(o.rad, 40));
        var melee = o.melee === true || o.ranged === false;
        var tank = isTankEnemy(o);
        var erng = 0, rngSrc = "aucune";
        var rnames = ["range", "maxRange", "attackRange", "rangeMax", "attackDistance"];
        for (var ri = 0; ri < rnames.length; ri++) { var rv = o[rnames[ri]]; if (typeof rv === "number" && rv > 0 && isFinite(rv)) { erng = rv; rngSrc = rnames[ri]; break; } }
        var ehp = num(o.hp, num(o.health, num(o.hpFrac, -1)));
        var emax = num(o.maxHp, num(o.maxHealth, -1));
        out.push({ x: p[0], y: p[1], dist: d, melee: melee, tank: tank, br: er, range: erng, rngSrc: rngSrc,
          hpFrac: (ehp >= 0 && emax > 0) ? ehp / emax : -1, id: eid, name: o.name || o.brawler || "",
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

  function collectAll(state, scanMod, ownPos, ownRad, cfg) {
    var now = Date.now();
    var out = { items: [], zones: [], enemies: [] };
    if (!ownPos) return out;
    var ox = ownPos[0], oy = ownPos[1], orad = ownRad > 0 ? ownRad : OWN_R;
    var vision = cfg && cfg.vision > 0 ? cfg.vision : 10;
    var look = 300 * vision;
    var src = [];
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
      raw.push({
        src: p, x: x, y: y, ix: ix, iy: iy, cx: cx, sy: sy, heading: heading,
        speed: p.speed, speedTick: speedTick, vx: cx * speedTick, vy: sy * speedTick,
        stepLen: speedTick, rem: Math.max(0, rem), homing: homing,
        zoneR: zoneR, baseRad: baseRad, pre: pre, ttl: ttl,
        lifeTicks: Math.max(1, Math.min(H, pre + Math.ceil((lifeS > 0 ? lifeS : 0) / TICK))),
        persistTicks: persistS > 0 ? Math.min(H, Math.ceil(persistS / TICK)) : 0,
        arrival: pre + ttl, tImpact: tImpact, margin: margin,
        owner: p.owner != null ? p.owner : null,
        spawn: num(p._c2932, 0), dmg: dd
      });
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
      if (L.zoneR > 0 && !L.homing && L.rem > 0) {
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
    // tirs convergents (Nani et equivalents) : intersection des trajectoires
    for (var a = 0; a < items.length; a++) {
      for (var b = a + 1; b < items.length; b++) {
        var A = items[a], B = items[b];
        if (A.homing || B.homing) continue;
        if (A.zoneR > 0 || B.zoneR > 0) continue;
        if (A.owner != null && B.owner != null && A.owner !== B.owner) continue;
        if (A.owner == null && B.owner == null && A.spawn && B.spawn && Math.abs(A.spawn - B.spawn) > 120) continue;
        if (Math.abs(A.speed - B.speed) > 0.1 * Math.max(A.speed, B.speed)) continue;
        var det = A.cx * B.sy - A.sy * B.cx;
        if (Math.abs(det) < 0.05) continue; // trajectoires paralleles
        var dx = B.x - A.x, dy = B.y - A.y;
        var ta = (dx * B.sy - dy * B.cx) / det;
        var tb = (dx * A.sy - dy * A.cx) / det;
        if (ta <= 0 || tb <= 0) continue;
        if (ta > A.rem + 20 || tb > B.rem + 20) continue;
        var Px = A.x + A.cx * ta, Py = A.y + A.sy * ta;
        if (Math.abs(ta - A.rem) > 150 && Math.abs(tb - B.rem) > 150) continue;
        var tArr = Math.min(A.pre + Math.ceil(ta / A.speedTick), B.pre + Math.ceil(tb / B.speedTick));
        var convR = Math.max(50, Math.min(120, A.baseRad + B.baseRad + 14));
        addZone(Px, Py, convR, tArr, tArr + 8, "converge", A.dmg * 0.15);
      }
    }
    // v24 : ennemis (listes connues + scan generique de state), portee deduite des tirs
    var edisc = collectEnemies(state, ox, oy, orad, look);
    var eList = edisc.list;
    for (var ei = 0; ei < eList.length; ei++) {
      var e = eList[ei];
      var marginE = e.tank ? 520 : (e.melee ? 130 : 90);
      var rZone = e.br + orad + marginE + (e.range > 0 ? e.range : 0);
      e.r = rZone;
      out.enemies.push(e);
      if (out.zones.length < MAXZ) { var zz = { x: e.x, y: e.y, r: rZone, t0: 1, t1: H, kind: "enemy", dps: 1e6 }; out.zones.push(zz); e.zone = zz; }
    }
    out.enemySrc = edisc.info;
    out.stateKeys = edisc.keys;
    // portees apprises des tirs : maxRange du projectile (le notre -> portee jouee ; ceux des ennemis -> leur portee)
    try {
      var ownPtr = state ? state._c2892 : null;
      for (var li = 0; li < items.length; li++) {
        var L2 = items[li];
        var mr2 = L2.src && L2.src.maxRange > 0 && isFinite(L2.src.maxRange) ? L2.src.maxRange : 0;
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
      if (span < 8 || span > 160) continue; // pas un eventail
      var axisRad = Math.atan2(ss, sc);
      var axp = A0.src && A0.src._c3011 ? A0.src._c3011 : [A0.x, A0.y];
      var rangeF = 0;
      for (var g2 = 0; g2 < grp.length; g2++) {
        var G2 = items[grp[g2]];
        usedF[grp[g2]] = 1;
        var rf = Math.hypot(G2.x - axp[0], G2.y - axp[1]) + G2.rem;
        if (rf > rangeF) rangeF = rf;
      }
      out.fans.push({
        axis: axisRad * R2D, cx: Math.cos(axisRad), cy: Math.sin(axisRad),
        half: (rmax - rmin) / 2 + 2.5 * D2R, ax: axp[0], ay: axp[1],
        range: rangeF, count: grp.length, span: span
      });
    }
    out.items = items;
    return out;
  }

  return {
    TICK: TICK, H: H, D2R: D2R, R2D: R2D, MAXT: MAXT, TURN_COS: TURN_COS,
    collectAll: collectAll, stateKeyNames: stateKeyNames, gridOf: gridOf, tileFlags: tileFlags, isTankEnemy: isTankEnemy, normName: normName, collectHazards: collectHazards,
    blockedAt: blockedAt, isBlocked: isBlocked, num: num, r2: r2
  };
})();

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
  var cachedGrid = null, cachedSig = "", cachedTx = 0, cachedTy = 0;
  var lastDec = { t: 0, ang: 0, diff: 0 };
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
    } catch (e) { return false; }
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
    return true;
  }

  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, colIn, move) {
    try {
      if (!state || !ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var isHoldOrRecent = !!(state._c3050 || state._c3051 && Date.now() - state._c3051 < state._c3052);
      if (!cfg.alwaysDodge && !isHoldOrRecent) return undefined;
      var col = colIn || E.collectAll(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) {
        state.__vbA = null;
        return move ? move.ang : undefined;
      }
      if (!openLib() || !ensureMap(state._c1012)) return undefined;
      var speedTick = ownSpd * TICK;
      if (api.setMap(eng, cachedTx, cachedTy, 0, 0, cachedTx, cachedTy, flagsBuf, masksBuf, 1, 0) !== 0) return undefined;
      api.setOwn(eng, ownPos[0], ownPos[1], speedTick, ownRad);
      api.setBounds(eng, 0, 0, 0, 0, 0);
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
      var scored = __VB_PLAN.bestDirs(col, state._c1012, ownPos[0], ownPos[1], ownRad, speedTick, refAng, cfg, 32, move);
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
      if (Math.abs(diffRef) < tol) {
        state.__vbA = { t: now, ang: refAng, diff: 0 };
        return undefined;
      }
      if (cfg.maxAngle < 360 && Math.abs(diffRef) > cfg.maxAngle) {
        state.__vbA = null;
        return undefined;
      }
      state.__vbA = { t: now, ang: ang, diff: diffRef };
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
  var E = __VB_ENG, TICK = E.TICK, H = E.H, D2R = E.D2R, TILE = 300;

  // ---------- carte : empreinte du contenu + table plate (reconstruite si la carte change)
  var mapCache = { sig: 0, tx: 0, ty: 0, flat: null, valid: false };
  function getFlat(grid) {
    if (!grid) return null;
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
    if (mapCache.valid && mapCache.sig === h && mapCache.tx === tx && mapCache.ty === ty) return mapCache.flat;
    var flat = new Uint8Array(tx * ty);
    for (x = 0; x < tx; x++) {
      col = grid[x];
      if (!col) continue;
      row = x * ty;
      for (y = 0; y < ty; y++) {
        var t2 = col[y];
        if (t2 && t2._c3033) flat[row + y] = 1;
      }
    }
    mapCache.sig = h; mapCache.tx = tx; mapCache.ty = ty; mapCache.flat = flat; mapCache.valid = true;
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
  function buildModel(col, ownRad, ox, oy, step) {
    var items = col.items, n = items.length > E.MAXT ? E.MAXT : items.length, maxT = 1, i;
    var st = [], stD = [];
    var hmX = [], hmY = [], hmP = [], hmL = [], hmR = [], hmS = [], hmD = [];
    for (i = 0; i < n; i++) {
      var L = items[i], last = L.arrival; if (last < 1) last = 1; if (last > H) last = H;
      var rad = ownRad + L.baseRad;
      // cap : un projectile droit ne peut plus toucher apres son passage pres du joueur
      if (ox != null && step > 0 && !L.homing && L.speedTick > step + 1) {
        var along = (ox - L.x) * L.cx + (oy - L.y) * L.sy;
        var tPass = L.pre + Math.max(0, along) / L.speedTick;
        var extra = Math.ceil((rad + 30) / (L.speedTick - step)) + 1;
        var cap = Math.ceil(tPass) + extra;
        if (cap < 4) cap = 4;
        if (cap < last) last = cap;
      }
      if (last > maxT) maxT = last;
      var dd = L.dmg > 0 ? L.dmg : 1000;
      if (L.homing) {
        hmX.push(L.x); hmY.push(L.y); hmP.push(L.pre); hmL.push(last); hmR.push(rad * rad); hmS.push(L.speedTick);
        hmD.push(dd * 1.3); // tete chercheuse : penalisee encore plus
      } else {
        // S(t) = x + vx*(t - pre) = S0 + v*t ; S0 = x - v*pre
        st.push(L.x - L.vx * L.pre, L.y - L.vy * L.pre, L.vx, L.vy, L.pre, last, rad * rad);
        stD.push(dd);
      }
    }
    var zones = [], zD = [], zs = col.zones;
    for (i = 0; i < zs.length; i++) {
      var Z = zs[i];
      zones.push(Z.x, Z.y, Z.t0, Z.t1, (Z.r + ownRad) * (Z.r + ownRad));
      zD.push(Z.dps > 0 ? Z.dps : 0);
      if (Z.t1 > maxT) maxT = Z.t1;
    }
    if (maxT > H) maxT = H;
    var fans = [], fs = col.fans || [];
    for (i = 0; i < fs.length; i++) {
      var F = fs[i];
      fans.push({ ax: F.ax, ay: F.ay, cx: F.cx, cy: F.cy, ch: Math.cos(F.half), sh: Math.sin(F.half), lim: F.range + ownRad });
    }
    // centre des sommets des éventails (pour la fuite à l'opposé)
    var apex = null;
    if (fs.length) {
      var axs = 0, ays = 0;
      for (i = 0; i < fs.length; i++) { axs += fs[i].ax; ays += fs[i].ay; }
      apex = [axs / fs.length, ays / fs.length];
    }
    return { maxT: maxT, st: st, stD: stD, hmX: hmX, hmY: hmY, hmP: hmP, hmL: hmL, hmR: hmR, hmS: hmS, hmD: hmD,
      zones: zones, zD: zD, fans: fans, apex: apex };
  }

  // Nombre de ticks entiers t dans [t0,t1] où a t² + b t + c < 0, et minimum de cette valeur.
  function quad(a, b, c, t0, t1, R) {
    var hits = 0, minQ = 1e18, tv, i;
    if (t0 > t1) return null;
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
      tv = -b / (2 * a);
      if (tv < t0) tv = t0; else if (tv > t1) tv = t1;
      var ticks = [t0, t1, Math.floor(tv), Math.ceil(tv)];
      for (i = 0; i < 4; i++) {
        var tt = ticks[i];
        if (tt < t0) tt = t0; else if (tt > t1) tt = t1;
        var q = (a * tt + b) * tt + c;
        if (q < minQ) minQ = q;
      }
    }
    return [hits, minQ];
  }

  // Simulation d'une direction : { wall, hits (ticks-impacts), coneT (ticks dans le cône), clear (marge²),
  //   dmg (dégâts attendus : impact direct = dmg, tick de zone = dps, tête chercheuse x1.3, mur = énorme) }
  // map = table plate (getFlat) ou null.
  function simulate(model, map, ownX, ownY, ownRad, step, dirRad, move) {
    var ux = Math.cos(dirRad), uy = Math.sin(dirRad);
    var vx = ux * step, vy = uy * step;
    var maxT = model.maxT, hits = 0, coneT = 0, wall = 0, minM = 1e18, dmg = 0;
    var i, t, res;
    // projectiles constants : D(t) = P(t) - S(t) = (own - V - S0) + (V - v) t, P(t) = own + V (t-1)
    var st = model.st, nS = st.length / 7;
    for (i = 0; i < nS; i++) {
      var o = i * 7;
      var t0 = st[o + 4], t1 = st[o + 5];
      if (t0 < 1) t0 = 1;
      if (t1 > maxT) t1 = maxT;
      if (t0 > t1) continue;
      var ax = ownX - vx - st[o], ay = ownY - vy - st[o + 1];
      var bx = vx - st[o + 2], by = vy - st[o + 3];
      var a = bx * bx + by * by;
      var b = 2 * (ax * bx + ay * by);
      var c = ax * ax + ay * ay - st[o + 6];
      res = quad(a, b, c, t0, t1, 0);
      if (res) {
        if (res[0] > 0) { hits += res[0]; dmg += model.stD[i] * res[0]; }
        if (res[1] < minM) minM = res[1];
      }
    }
    // zones (immobiles) : D(t) = (own - V - centre) + V t
    var zs = model.zones, nZ = zs.length / 5;
    for (i = 0; i < nZ; i++) {
      var zo = i * 5;
      var zt0 = zs[zo + 2], zt1 = zs[zo + 3];
      if (zt0 < 1) zt0 = 1;
      if (zt1 > maxT) zt1 = maxT;
      if (zt0 > zt1) continue;
      var zax = ownX - vx - zs[zo], zay = ownY - vy - zs[zo + 1];
      var za = step * step;
      var zb = 2 * (zax * vx + zay * vy);
      var zc = zax * zax + zay * zay - zs[zo + 4];
      res = quad(za, zb, zc, zt0, zt1, 0);
      if (res) {
        if (res[0] > 0) { hits += res[0]; dmg += model.zD[i] * res[0]; }
        if (res[1] < minM) minM = res[1];
      }
    }
    // ticks : murs + têtes chercheuses + cônes d'éventail
    var nH = model.hmX.length, nF = model.fans.length;
    var hx = null, hy = null, hmT = null;
    if (nH) { hx = model.hmX.slice(); hy = model.hmY.slice(); hmT = new Array(nH); for (i = 0; i < nH; i++) hmT[i] = 0; }
    var px = ownX, py = ownY, tx = map ? mapCache.tx : 0, ty = map ? mapCache.ty : 0, flat = map;
    for (t = 1; t <= maxT; t++) {
      if (t > 1) { px += vx; py += vy; }
      if (!wall && flat && wallAt(flat, tx, ty, px, py, ownRad)) wall = t;
      for (i = 0; i < nH; i++) {
        if (t < model.hmP[i] || t > model.hmL[i]) continue;
        if (t > model.hmP[i]) {
          var ax2 = px - hx[i], ay2 = py - hy[i], al = Math.sqrt(ax2 * ax2 + ay2 * ay2) || 1;
          hx[i] += ax2 / al * model.hmS[i]; hy[i] += ay2 / al * model.hmS[i];
        }
        var ddx = px - hx[i], ddy = py - hy[i];
        var mm = ddx * ddx + ddy * ddy - model.hmR[i];
        if (mm < 0) { hits++; hmT[i]++; }
        if (mm < minM) minM = mm;
      }
      for (i = 0; i < nF; i++) {
        var F = model.fans[i], fx = px - F.ax, fy = py - F.ay;
        var fd2 = fx * fx + fy * fy;
        if (fd2 > F.lim * F.lim) continue;
        var fd = Math.sqrt(fd2) || 1e-6;
        if (fx * F.cx + fy * F.cy >= F.ch * fd - F.sh * ownRad) coneT++;
      }
    }
    if (nH) {
      for (i = 0; i < nH; i++) if (hmT[i] > 0) dmg += model.hmD[i] * hmT[i];
    }
    if (wall) dmg += 1e6 + wall * 1000; // mur : a eviter avant tout
    // v22 : Auto Move, penalite = progresser vers le but (petit poids, l'esquive reste prioritaire)
    if (move) {
      var mvT = wall ? wall - 1 : maxT - 1;
      if (mvT < 0) mvT = 0;
      var ex = ownX + vx * mvT, ey = ownY + vy * mvT;
      if (move.goal) {
        var g0 = Math.hypot(ownX - move.goal[0], ownY - move.goal[1]);
        var g1 = Math.hypot(ex - move.goal[0], ey - move.goal[1]);
        var wgt = move.weight > 0 ? move.weight : 0.15;
        dmg += wgt * (g1 - g0);
      }
      // v23 : penalite de proximite (bande de distance) appliquee dans tous les cas
      if (move.near) {
        for (var ni = 0; ni < move.near.length; ni++) {
          var NR = move.near[ni];
          var dn = Math.hypot(ex - NR.x, ey - NR.y);
          if (dn < NR.r) { var sf = NR.r - dn; dmg += (NR.pen > 0 ? NR.pen : 500) * sf * sf / NR.r; }
        }
      }
    }
    return { wall: wall, hits: hits, coneT: coneT, clear: minM, dmg: dmg };
  }

  // Score unique (plus petit = meilleur) : degats attendus d'abord, puis duree dans le cone, puis marge.
  // Sans champ dmg (anciens tests v20), on retombe sur l'ordre v20 (mur, impacts, cone, marge).
  function scoreOf(a) {
    if (a.dmg != null) return a.dmg + a.coneT * 0.1 - a.clear * 1e-9;
    return (a.wall ? 1e9 : 0) + a.hits * 1000 + a.coneT * 0.1 - a.clear * 1e-9;
  }
  function better(a, b) {
    return scoreOf(a) < scoreOf(b) - 1e-9;
  }

  // Directions candidates : grille 21, axe d'éventail, perpendiculaires, bords du cône, fuite.
  function candidates(col, refAng, cfg, ownPos, move) {
    var out = [], seen = {}, maxAng = cfg && cfg.maxAngle != null ? cfg.maxAngle : 360;
    function add(a) {
      a = ((a % 360) + 360) % 360;
      var diff = ((a - refAng + 540) % 360) - 180;
      if (Math.abs(diff) > maxAng) return;
      var k = Math.round(a * 10);
      if (seen[k]) return;
      seen[k] = 1; out.push(a);
    }
    add(refAng);
    for (var d = 0; d < 21; d++) add(d * 360 / 21);
    var fans = col.fans || [], axs = 0, ays = 0;
    for (var fa = 0; fa < fans.length; fa++) { axs += fans[fa].ax; ays += fans[fa].ay; }
    for (var f = 0; f < fans.length; f++) {
      var F = fans[f], axis = F.axis, half = F.span / 2;
      add(axis + 90); add(axis - 90);            // sortie perpendiculaire à l'axe
      add(axis + 180); add(axis);
      add(axis + half + 8); add(axis - half - 8); // sortie par les bords du cône
      add(axis + half * 0.5 + 8); add(axis - half * 0.5 - 8);
      if (ownPos) {
        var toA = Math.atan2(F.ay - ownPos[1], F.ax - ownPos[0]) * 180 / Math.PI;
        add(toA + 90); add(toA - 90);
        add(toA);
      }
    }
    if (ownPos && fans.length) {
      // fuite : à l'opposé du centre des tireurs
      add(Math.atan2(ownPos[1] - ays / fans.length, ownPos[0] - axs / fans.length) * 180 / Math.PI);
    }
    // v22 : directions candidates de l'Auto Move (direction desiree + ecarts)
    if (move && move.cands) {
      for (var mc = 0; mc < move.cands.length; mc++) add(move.cands[mc]);
    }
    return out;
  }

  // Meilleures directions : grossières, balayage fin (pas 2°, ±8° autour du top 2, ±12° autour de la fuite),
  // puis polissage à 1.5°. Retourne [{a, e, diff}] trié (meilleur d'abord).
  function bestDirs(col, grid, ox, oy, orad, step, refAng, cfg, maxN, move) {
    var model = buildModel(col, orad, ox, oy, step);
    var map = (grid && typeof Uint8Array !== "undefined" && grid instanceof Uint8Array) ? grid : getFlat(grid);
    var cands = candidates(col, refAng, cfg, [ox, oy], move);
    var maxAng = cfg && cfg.maxAngle != null ? cfg.maxAngle : 360;
    var seen = {}, all = [];
    function test(a) {
      a = ((a % 360) + 360) % 360;
      var diffR = ((a - refAng + 540) % 360) - 180;
      if (Math.abs(diffR) > maxAng) return;
      var key = Math.round(a * 100);
      if (seen[key]) return;
      seen[key] = 1;
      var e = simulate(model, map, ox, oy, orad, step, a * D2R, move);
      all.push({ a: a, e: e, diff: Math.abs(diffR) });
    }
    function sortAll() {
      all.sort(function (p, q) {
        if (better(p.e, q.e)) return -1;
        if (better(q.e, p.e)) return 1;
        return p.diff - q.diff;
      });
    }
    var i, st;
    function betterItem(p, q) {
      if (better(p.e, q.e)) return true;
      if (better(q.e, p.e)) return false;
      return p.diff < q.diff;
    }
    function bestOf(list, skip) {
      var b = null;
      for (var k = 0; k < list.length; k++) {
        if (list[k] === skip) continue;
        if (b === null || betterItem(list[k], b)) b = list[k];
      }
      return b;
    }
    for (i = 0; i < cands.length; i++) test(cands[i]);
    var top1 = bestOf(all, null), top2 = bestOf(all, top1);
    // balayage fin autour des 2 meilleures grossières
    if (top1) {
      for (st = -4; st <= 4; st++) if (st) test(top1.a + st * 2);
      if (top2 && Math.abs(((top2.a - top1.a + 540) % 360) - 180) > 4) {
        for (st = -2; st <= 2; st++) if (st) test(top2.a + st * 2);
      }
    }
    // balayage fin autour de la direction de fuite (opposé au centre des tireurs)
    if (model.apex) {
      var fle = ((Math.atan2(oy - model.apex[1], ox - model.apex[0]) * 180 / Math.PI) % 360 + 360) % 360;
      for (st = -6; st <= 6; st++) if (st) test(fle + st * 2);
    }
    // polissage à 1.5° autour de la meilleure courante
    var bn = bestOf(all, null);
    if (bn) { test(bn.a - 1.5); test(bn.a + 1.5); }
    // un seul tri final
    all.sort(function (p, q) {
      if (better(p.e, q.e)) return -1;
      if (better(q.e, p.e)) return 1;
      return p.diff - q.diff;
    });
    return all.slice(0, maxN || 32);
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

// ===== Velocity (JS) : candidats v20 + affinage fin =====
var __VELOCITY = (function () {
  var E = __VB_ENG, TICK = E.TICK, H = E.H, D2R = E.D2R;
  var P = __VB_PLAN;

  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
    try {
      if (!ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var col = E.collectAll(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) return undefined;
      var step = ownSpd * TICK;
      var refAng = state && state._c2984 != null ? state._c2984 : (state && state._c2991 != null ? state._c2991 : 0);
      var map = P.getFlat(E.gridOf(state));
      var model = P.buildModel(col, ownRad);
      var cur = P.simulate(model, map, ownPos[0], ownPos[1], ownRad, step, refAng * D2R);
      if (!cur.wall && cur.dmg <= 0) return undefined; // direction actuelle sans dégâts attendus
      var scored = P.bestDirs(col, map, ownPos[0], ownPos[1], ownRad, step, refAng, cfg, 32);
      if (!scored.length) return undefined;
      var best = scored[0];
      if (best.diff < 6) {
        if (cur.wall || cur.dmg > 0) return refAng; // sortir d'un mur / d'une zone
        return undefined;
      }
      return best.a;
    } catch (e) { return undefined; }
  }

  return { pick: pick };
})();

function __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  if (!cfg) return undefined;
  return __VELOCITY.pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
}


// ===== Velocity (JS) : candidats v20 + affinage fin + Auto Move =====
var __VELOCITY = (function () {
  var E = __VB_ENG, TICK = E.TICK, H = E.H, D2R = E.D2R;
  var P = __VB_PLAN;

  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, colIn, move) {
    try {
      if (!ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var col = colIn || E.collectAll(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) return move ? move.ang : undefined;
      var step = ownSpd * TICK;
      var refAng = state && state._c2984 != null ? state._c2984 : (state && state._c2991 != null ? state._c2991 : 0);
      var map = P.getFlat(E.gridOf(state));
      var model = P.buildModel(col, ownRad);
      var cur = P.simulate(model, map, ownPos[0], ownPos[1], ownRad, step, refAng * D2R, move);
      if (!move && !cur.wall && cur.dmg <= 0) return undefined; // direction actuelle sans dégâts attendus
      var scored = P.bestDirs(col, map, ownPos[0], ownPos[1], ownRad, step, refAng, cfg, 32, move);
      if (!scored.length) return move ? move.ang : undefined;
      var best = scored[0];
      if (best.diff < 6) {
        if (cur.wall || cur.dmg > 0 || move) return refAng; // sortir d'un mur / d'une zone, ou continuer
        return undefined;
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

// ===== Auto Move v23 : deplacement automatique (direction desiree + candidats pour l'esquive) =====
// Base v22 + correctifs Valt :
//  1. dangers du decor (trains fixes ou mobiles, objets a collision qui font des degats) : lus dans les donnees
//     de la carte / du monde (__VB_ENG.collectHazards), trajectoire prevue si vitesse / trajet exposes ;
//     jamais s'y diriger (freeAngle evite leurs zones), but jamais dans un danger, ecartement si proche ;
//  2. distance de combat : bande 70-80 % de la portee (cible 75 %), orbite a rayon 1.04 x cible (ne coupe pas
//     vers l'ennemi), recul franc sous la bande, approche au-dessus, penalite de proximite "near" dans le
//     planificateur (tous modes), pour ne jamais finir colle a un ennemi qui approche.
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

// Dispatch : Anode d'abord ; Velocity prend le relais dans TOUS les modes si Anode ne donne rien.
// v22 : si l'Auto Move est actif (globalThis.__VB_AUTOMOVE), la direction Auto Move complete une esquive absente.
function __VB_DODGE(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  var e = "anode";
  try { e = globalThis.__VB_ENGINE || "anode"; } catch (_) {}
  var am = false;
  try { am = !!globalThis.__VB_AUTOMOVE; } catch (_) {}
  if (!am) {
    if (e === "velocity") return __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
    var a0 = __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
    if (a0 === undefined) a0 = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
    return a0;
  }
  var col = null, move = null;
  try {
    col = __VB_ENG.collectAll(state, scanMod, ownPos, ownRad, cfg);
    move = __VB_MOVE.plan(state, col, ownPos, ownSpd, ownRad, cfg);
  } catch (err) {
    move = null;
    try { globalThis.__VB_LAST_ERR = String(err && err.stack ? err.stack : err).substr(0, 200); } catch (_) {}
  }
  try {
    globalThis.__VB_LAST = { t: Date.now(), state: state, col: col, move: move, ownPos: ownPos, ownSpd: ownSpd, ownRad: ownRad,
      hz: col ? __VB_ENG.collectHazards(state) : [], err: globalThis.__VB_LAST_ERR || "" };
  } catch (_) {}
  var r;
  if (e === "velocity") {
    r = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
  } else {
    r = __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
    if (r === undefined) r = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
  }
  if (r === undefined && move) r = move.ang;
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
  L.push("Velocity Brawl v24 - journal Auto Move (1 maj/s) " + two(hh.getHours()) + ":" + two(hh.getMinutes()) + ":" + two(hh.getSeconds()));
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
globalThis.__VB_TEST = { ANODE: __ANODE, VELOCITY: __VELOCITY, ENG: __VB_ENG, PLAN: __VB_PLAN, MOVE: __VB_MOVE, DODGE: __VB_DODGE, DBG: function (s, pos, spd, rad, picked, targetDir) { __VB_DBGM.t = 0; return globalThis.__VB_DBG_FLUSH__(s, pos, spd, rad, picked, targetDir); } };

// ===== Velocity Brawl v25 : Aimbot (__VB_AIM) + X-Ray (meme lecture des ennemis) =====
// Remplace l'aimbot du mod (desactive au demarrage : Config._c136, _c140, _c4504, _c124 = false).
// Canal : meme fonction native que l'aimbot du mod (NativeAPI._c255._c1269._c2876) ; on remplace le point
// de visee renvoye par le point predit (x dans les 32 bits bas, y dans les 32 bits hauts).
//  - cible : ennemi dans la portee reelle (tir joueur observe, sinon champ du joueur, sinon 1800 px) + marge 30 px,
//    ligne de vue sans mur (tuiles bloquees _c3033) ; centre de la hitbox ;
//  - vitesse ennemie : lue du deplacement entre deux images (lissage 50 %, 0 si l'ennemi s'arrete, rejet si teleport) ;
//  - vitesse de balle : lue du projectile du joueur (speed, maxRange) ; defaut 2200 px/s avant le premier tir ;
//  - prediction : position future = position + vitesse x temps de vol, 10 iterations ;
//  - journal : save/vb_aimbot_debug.txt (1 maj/s) + __VB_AUTO_DEBUG (__VB_TEST.AIM.DBG pour Node) ;
//  - X-Ray : panneau texte a l'ecran (TextView overlay Android) : nom / vie / distance des ennemis lus
//    (buissons et invisibilite compris car lus en memoire), sans les trains ni le decor.
var __VB_AIM = (function () {
  var E = __VB_ENG, R2D = E.R2D;
  var CFG = { defaultSpeed: 2200, defaultRange: 1800, margin: 30, maxLeadT: 2.0, losStep: 30, maxEnemySpeed: 1600, holdIdMs: 400 };
  var mem = {
    hookCalls: 0, applied: 0, hooked: false, hookErr: "", grid: null, track: {}, tgt: null, tgtT: 0, shot: null,
    last: null, col: null, err: "", dbgT: 0, dbgText: "", xrTried: false, xrTv: null, xrOk: false, xrErr: "", xrText: "", xrT: 0, battleOn: false
  };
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

  // --- prediction : position future du centre de la cible (10 iterations) ---
  function predict(ex, ey, vx, vy, ox, oy, bs, maxT) {
    var t = 0, px = ex, py = ey;
    if (!(bs > 0) || !isFinite(bs)) bs = CFG.defaultSpeed;
    for (var i = 0; i < 10; i++) {
      px = ex + vx * t; py = ey + vy * t;
      var d = Math.hypot(px - ox, py - oy);
      var nt = d / bs;
      if (!isFinite(nt) || nt < 0) nt = 0;
      if (maxT > 0 && nt > maxT) nt = maxT;
      t = nt;
    }
    px = ex + vx * t; py = ey + vy * t;
    return { x: px, y: py, t: t };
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
  // --- portee du joueur : champ du state ou 1800 ---
  function ownRange(state) {
    try {
      var c = [state.ownRange, state.attackRange, state.brawlerRange, state.rangeMax, state.range];
      var nm = ["ownRange", "attackRange", "brawlerRange", "rangeMax", "range"];
      for (var i = 0; i < c.length; i++) if (typeof c[i] === "number" && c[i] > 0 && isFinite(c[i])) return { range: c[i], src: "state." + nm[i] };
      var ow = state.own;
      if (ow && typeof ow === "object") {
        var c2 = [ow.range, ow.attackRange, ow.rangeMax];
        for (var j = 0; j < c2.length; j++) if (typeof c2[j] === "number" && c2[j] > 0 && isFinite(c2[j])) return { range: c2[j], src: "state.own" };
      }
    } catch (_) {}
    return { range: CFG.defaultRange, src: "defaut" };
  }
  // --- vitesse de balle / portee : lues du projectile du joueur (speed, maxRange) ---
  function learnShot(state, ox, oy, now) {
    var bs = null;
    try {
      var ps = state.Projectiles, ownPtr = state._c2892;
      for (var k in ps) {
        var p = ps[k];
        if (!p || !(p.speed > 0) || !(p.maxRange > 0) || !isFinite(p.speed) || !isFinite(p.maxRange)) continue;
        var spawn = pt(p._c3011);
        var own;
        if (ownPtr != null && p.owner != null) own = (p.owner === ownPtr);
        else own = !!(spawn && Math.hypot(spawn[0] - ox, spawn[1] - oy) < 70);
        if (!own) continue;
        if (!ownPtr && !spawn) continue;
        var t0 = typeof p._c2932 === "number" ? p._c2932 : 0;
        if (!bs || t0 >= bs.t0) bs = { speed: p.speed, range: p.maxRange, t0: t0 };
      }
    } catch (_) {}
    if (bs) { mem.shot = bs; if (state) try { state.__vbShot = bs; } catch (_) {} }
    else if (state && state.__vbShot && state.__vbShot.speed > 0) mem.shot = { speed: state.__vbShot.speed, range: state.__vbShot.range, t0: state.__vbShot.t0 || 0 };
    return mem.shot;
  }
  // --- vitesses des ennemis : lues du deplacement entre deux images ---
  function track(enemies, now) {
    var tr = mem.track, out = [], seen = {};
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      var p = pt(e);
      if (!p) continue;
      var id = e.id != null ? String(e.id) : ("p" + Math.round(p[0] / 60) + "_" + Math.round(p[1] / 60));
      var prev = tr[id], vx = 0, vy = 0;
      if (prev) {
        var dt = (now - prev.t) / 1000;
        var dx = p[0] - prev.x, dy = p[1] - prev.y;
        if (dt > 0.004 && dt < 0.75) {
          var step = Math.hypot(dx, dy);
          if (step < 1.5) { vx = 0; vy = 0; } // ennemi arrete
          else if (step / dt > CFG.maxEnemySpeed) { vx = 0; vy = 0; } // teleport / saut
          else if (prev.vx === 0 && prev.vy === 0) { vx = dx / dt; vy = dy / dt; }
          else { vx = prev.vx * 0.5 + (dx / dt) * 0.5; vy = prev.vy * 0.5 + (dy / dt) * 0.5; }
        } else if (dt <= 0.004) { vx = prev.vx; vy = prev.vy; }
      }
      tr[id] = { x: p[0], y: p[1], t: now, vx: vx, vy: vy };
      seen[id] = 1;
      out.push({ id: id, x: p[0], y: p[1], vx: vx, vy: vy, br: e.br || e.radius || 40, hpFrac: e.hpFrac, name: e.name || "", src: e.src || "", range: e.range || 0 });
    }
    // oublie des ennemis disparus (apres 0,4 s)
    for (var k in tr) {
      if (seen[k]) continue;
      if (now - tr[k].t > CFG.holdIdMs) delete tr[k];
    }
    return out;
  }
  // --- choix de la cible : dans la portee (+ marge) et sans mur ; garde la cible actuelle si encore valide ---
  function choose(list, ox, oy, range, grid) {
    var best = null, rejected = { range: 0, wall: 0 };
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      var d = Math.hypot(e.x - ox, e.y - oy);
      if (d > range + CFG.margin) { rejected.range++; continue; }
      if (!los(grid, ox, oy, e.x, e.y, 0)) { rejected.wall++; continue; }
      var score = d;
      if (mem.tgt && e.id === mem.tgt && mem.tgtT && (mem.nowT || 0) - mem.tgtT < 1500) score -= 250;
      if (!best || score < best.score) best = { e: e, d: d, score: score };
    }
    return { best: best, rejected: rejected };
  }
  // --- calcul complet (pur : utilisable en test Node) ---
  function solve(state, enemies, ownPos, now, grid, shot) {
    var ox = ownPos[0], oy = ownPos[1];
    mem.nowT = now;
    var out = { ok: false, reason: "", enemies: enemies.length, x: 0, y: 0, ang: 0, id: null, dist: 0, lead: 0, vx: 0, vy: 0, range: 0, speed: 0 };
    var or = ownRange(state);
    if (shot && shot.range > 0) { out.range = shot.range; out.rangeSrc = "tir joue (maxRange)"; }
    else { out.range = or.range; out.rangeSrc = or.src; }
    if (shot && shot.speed > 0) { out.speed = shot.speed; out.speedSrc = "tir joue (speed)"; }
    else { out.speed = CFG.defaultSpeed; out.speedSrc = "defaut"; }
    var list = track(enemies || [], now);
    var ch = choose(list, ox, oy, out.range, grid);
    out.rejected = ch.rejected;
    if (!ch.best) {
      out.reason = (enemies && enemies.length) ? ("aucune cible valide (hors portee=" + ch.rejected.range + ", mur=" + ch.rejected.wall + ")") : "aucun ennemi";
      return out;
    }
    var e = ch.best.e;
    out.id = e.id; out.dist = ch.best.d; out.vx = e.vx; out.vy = e.vy; out.ex = e.x; out.ey = e.y;
    var pr = predict(e.x, e.y, e.vx, e.vy, ox, oy, out.speed, CFG.maxLeadT);
    var dp = Math.hypot(pr.x - ox, pr.y - oy);
    if (dp > out.range + CFG.margin) { out.reason = "cible prevue hors portee (" + Math.round(dp) + " > " + Math.round(out.range + CFG.margin) + ")"; return out; }
    if (!los(grid, ox, oy, pr.x, pr.y, 0)) { out.reason = "mur sur le point prevu"; return out; }
    out.x = pr.x; out.y = pr.y; out.lead = pr.t;
    out.ang = norm360(Math.atan2(pr.y - oy, pr.x - ox) * R2D);
    out.ok = true;
    return out;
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
    L.push("Velocity Brawl v25 - journal Aimbot + X-Ray (1 maj/s) " + two(hh.getHours()) + ":" + two(hh.getMinutes()) + ":" + two(hh.getSeconds()));
    L.push("hook=" + (mem.hooked ? "installe" : "NON installe") + (mem.hookErr ? " (" + mem.hookErr + ")" : "") + " | appels=" + mem.hookCalls + " | remplacements=" + mem.applied +
      " | xray=" + (mem.xrOk ? "ok" : (mem.xrErr ? "erreur (" + mem.xrErr + ")" : "non initialise")));
    var r = mem.last;
    if (r) {
      L.push("balle: vitesse=" + r1(r.speed) + " px/s (" + r.speedSrc + ") | portee=" + Math.round(r.range) + " (" + r.rangeSrc + ")");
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
    if (T - mem.xrT < 150) return;
    mem.xrT = T;
    var lines = ["X-RAY v25  ennemis=" + enemies.length];
    var arr = enemies.slice(0).sort(function (a, b) { return Math.hypot(a.x - ownPos[0], a.y - ownPos[1]) - Math.hypot(b.x - ownPos[0], b.y - ownPos[1]); });
    for (var i = 0; i < arr.length && i < 8; i++) {
      var e = arr[i];
      var hp = e.hpFrac >= 0 ? " " + Math.round(e.hpFrac * 100) + "%" : "";
      lines.push((e.name || e.id) + hp + "  " + Math.round(Math.hypot(e.x - ownPos[0], e.y - ownPos[1])) + " px");
    }
    if (!arr.length) lines.push("aucun");
    var txt = lines.join("\n");
    if (!mem.xrTv) { if (!mem.xrTried) xrInit(); return; }
    if (txt === mem.xrText) return;
    mem.xrText = txt;
    try {
      Java.scheduleOnMainThread(function () { try { mem.xrTv.setText(txt); } catch (_) {} });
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
            var pos = pt(st._c2947);
            if (!pos) return;
            var now = nowMs(), grid = st._c1012 || null;
            if (grid && mem.grid !== grid) { mem.grid = grid; mem.track = {}; mem.tgt = null; mem.shot = null; }
            xrInit();
            var shot = learnShot(st, pos[0], pos[1], now);
            var col = E.collectAll(st, null, pos, 40, { vision: 10 });
            mem.col = col;
            var r = solve(st, col.enemies || [], pos, now, grid, shot);
            mem.last = r;
            if (r.ok) {
              var ix = Math.round(r.x), iy = Math.round(r.y);
              var packed = ptr(iy >>> 0).shl(32).or(ptr(ix >>> 0));
              retval.replace(packed);
              mem.applied++; mem.tgt = r.id; mem.tgtT = now;
            }
            xrUpdate(col.enemies || [], pos);
            dbgWrite(st, false);
          } catch (e) { mem.err = String(e).substr(0, 120); }
        }
      });
      mem.hooked = true;
      mem.hookErr = "";
      return true;
    } catch (e) { mem.hookErr = String(e).substr(0, 120); return false; }
  }

  var api = { CFG: CFG, mem: mem, predict: predict, los: los, ownRange: ownRange, learnShot: learnShot, track: track, choose: choose, solve: solve,
    dbgText: dbgText, dbgWrite: dbgWrite, install: install, reset: function () { mem.grid = null; mem.track = {}; mem.tgt = null; mem.tgtT = 0; mem.shot = null; mem.last = null; mem.col = null; mem.err = ""; },
    DBG: function (st) { return dbgWrite(st, true); } };
  globalThis.__VB_AIM = api;
  // demarrage : tente le hook, journal initial
  try { install(); } catch (_) {}
  try { dbgWrite(null, true); } catch (_) {}
  return api;
})();

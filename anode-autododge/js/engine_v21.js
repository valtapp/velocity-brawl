// ===== Velocity Brawl v21 : moteur de dodge (Anode natif + Velocity JS) =====
// Base v20 + score par degats attendus :
//  1. roquette de Brock : projectile direct (menace principale) + zone d'explosion plus large au point de chute (duree courte) ;
//  2. super pluie de roquettes : chaque roquette arrive a son tick, les degats attendus s'additionnent (sortir de la zone, ne pas entrer dans la suivante) ;
//  3. zones au sol : dps faible par tick (1 s dans une zone < 1 impact direct), tete chercheuse x1.3, mur = enorme ;
//  4. choix de direction = degats attendus minimaux (Velocity + tri des 32 routes Anode), reste v20 inchange.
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

  // ---------- collecte des menaces, zones, ennemis ----------
  // Retourne { items, zones, enemies } ; items tries par temps d'impact, max 64.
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
    // ennemis : position + marge (plus large pour les corps-a-corps)
    var eSrc = null;
    try {
      if (state) {
        if (state.Enemies) eSrc = state.Enemies;
        else if (state._c2990) eSrc = state._c2990;
        else if (state.Players) eSrc = state.Players;
      }
    } catch (_) {}
    if (eSrc && typeof eSrc === "object") {
      var ownTeam = state && state.ownTeam != null ? state.ownTeam : null;
      for (var ek in eSrc) {
        var e = eSrc[ek];
        if (!e || e.isOwn) continue;
        if (e.enemy === false) continue;
        if (ownTeam != null && e.team != null && e.team === ownTeam) continue;
        var ex = e.x, ey = e.y;
        if ((ex == null || ey == null) && e.pos) { ex = e.pos[0]; ey = e.pos[1]; }
        if (!(typeof ex === "number") || !(typeof ey === "number")) continue;
        var distE = Math.hypot(ex - ox, ey - oy);
        if (distE > look + 150) continue;
        var er = num(e.radius, num(e.rad, 40));
        var melee = e.melee === true || e.ranged === false;
        var marginE = melee ? 130 : 90;
        var en = { x: ex, y: ey, r: er + orad + marginE, dist: distE, melee: melee };
        out.enemies.push(en);
        addZone(ex, ey, en.r, 1, H, "enemy", 1e6);
      }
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
    collectAll: collectAll, gridOf: gridOf, tileFlags: tileFlags,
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

  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
    try {
      if (!state || !ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var isHoldOrRecent = !!(state._c3050 || state._c3051 && Date.now() - state._c3051 < state._c3052);
      if (!cfg.alwaysDodge && !isHoldOrRecent) return undefined;
      var col = E.collectAll(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) {
        state.__vbA = null;
        return undefined;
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
      var scored = __VB_PLAN.bestDirs(col, state._c1012, ownPos[0], ownPos[1], ownRad, speedTick, refAng, cfg, 32);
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

function __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  if (!cfg) return undefined;
  return __ANODE.pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
}

// ===== Planificateur commun v21 : score par degats attendus (roquettes, zones, tetes chercheuses) =====
// Base v20 : memes candidats, affinage, volées, murs, ennemis ; le choix se fait par degats attendus.
// Simulation analytique des projectiles droits (équation du second degré sur la distance),
// boucle tick par tick seulement pour les têtes chercheuses, les cônes d'éventail et les murs.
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
  function simulate(model, map, ownX, ownY, ownRad, step, dirRad) {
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
  function candidates(col, refAng, cfg, ownPos) {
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
    return out;
  }

  // Meilleures directions : grossières, balayage fin (pas 2°, ±8° autour du top 2, ±12° autour de la fuite),
  // puis polissage à 1.5°. Retourne [{a, e, diff}] trié (meilleur d'abord).
  function bestDirs(col, grid, ox, oy, orad, step, refAng, cfg, maxN) {
    var model = buildModel(col, orad, ox, oy, step);
    var map = (grid && typeof Uint8Array !== "undefined" && grid instanceof Uint8Array) ? grid : getFlat(grid);
    var cands = candidates(col, refAng, cfg, [ox, oy]);
    var maxAng = cfg && cfg.maxAngle != null ? cfg.maxAngle : 360;
    var seen = {}, all = [];
    function test(a) {
      a = ((a % 360) + 360) % 360;
      var diffR = ((a - refAng + 540) % 360) - 180;
      if (Math.abs(diffR) > maxAng) return;
      var key = Math.round(a * 100);
      if (seen[key]) return;
      seen[key] = 1;
      var e = simulate(model, map, ox, oy, orad, step, a * D2R);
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

  return { buildModel: buildModel, simulate: simulate, better: better,
    candidates: candidates, bestDirs: bestDirs, getFlat: getFlat };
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

// Dispatch : Anode d'abord ; Velocity prend le relais dans TOUS les modes si Anode ne donne rien.
function __VB_DODGE(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  var e = "anode";
  try { e = globalThis.__VB_ENGINE || "anode"; } catch (_) {}
  if (e === "velocity") return __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
  var a = __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
  if (a === undefined) a = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
  return a;
}

// Expose pour les tests Node
globalThis.__VB_COLLECT = function (state, scanMod, ownPos, ownRad, cfg) {
  return __VB_ENG.collectAll(state, scanMod, ownPos, ownRad, cfg || { vision: 10 });
};
globalThis.__VB_TEST = { ANODE: __ANODE, VELOCITY: __VELOCITY, ENG: __VB_ENG, PLAN: __VB_PLAN, DODGE: __VB_DODGE };

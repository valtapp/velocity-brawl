// ===== Velocity Brawl v19 : moteur de dodge (Anode natif + Velocity JS) =====
// Ameliorations v19 :
//  1. zones d'impact reelles (fin de trajectoire), lobes, tirs convergents (Nani) et zones persistantes ;
//  2. tete chercheuse : Anode simule le re-axe tick par tick (in[10]=ticks de virage, in[13]=cos virage max)
//     + zone au point d'arrivee ;
//  3. ennemis : zones d'interdiction autour d'eux (marge plus grande pour les corps-a-corps) ;
//  4. tri des menaces par temps d'impact, on garde les 64 plus urgentes ;
//  5. Anode : seuil de correction 2.5 deg + hysteresis (au lieu de 10 deg secs) ;
//  6. Velocity : murs de la carte ;
//  7. Velocity en repli dans tous les modes (anode, both, velocity) ;
//  8. Velocity : marge de securite proportionnelle a la vitesse du tir et au pas ;
//  9. Anode : cache de carte par empreinte du contenu (reconstruit si la carte change).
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
      raw.push({
        src: p, x: x, y: y, ix: ix, iy: iy, cx: cx, sy: sy, heading: heading,
        speed: p.speed, speedTick: speedTick, vx: cx * speedTick, vy: sy * speedTick,
        stepLen: speedTick, rem: Math.max(0, rem), homing: homing,
        zoneR: zoneR, baseRad: baseRad, pre: pre, ttl: ttl,
        lifeTicks: Math.max(1, Math.min(H, pre + Math.ceil((lifeS > 0 ? lifeS : 0) / TICK))),
        persistTicks: persistS > 0 ? Math.min(H, Math.ceil(persistS / TICK)) : 0,
        arrival: pre + ttl, tImpact: tImpact, margin: margin,
        owner: p.owner != null ? p.owner : null,
        spawn: num(p._c2932, 0), dmg: p.damage > 0 ? p.damage : 1000
      });
    }
    // tri : temps d'impact croissant, on garde les 64 plus urgentes
    raw.sort(function (a, b) { return a.tImpact - b.tImpact; });
    var items = raw.slice(0, MAXT);

    // zones d'impact (reelles) pour les tirs a zone / lobes, tete chercheuse, persistantes
    function addZone(zx, zy, rr, t0, t1, kind) {
      if (out.zones.length >= MAXZ) return;
      if (t0 < 1) t0 = 1;
      if (t1 >= H) t1 = H;
      if (t1 < t0) return;
      out.zones.push({ x: zx, y: zy, r: rr, t0: t0, t1: t1, kind: kind });
    }
    for (var q = 0; q < items.length; q++) {
      var L = items[q];
      if (L.zoneR > 0 && !L.homing) {
        // lobe / tir explosif : vraie zone a la fin de la trajectoire
        var zr = Math.max(L.zoneR, L.baseRad);
        var zt1 = Math.min(H, L.arrival + 5 + L.persistTicks);
        addZone(L.ix, L.iy, zr, L.arrival - 1, zt1, "impact");
      } else if (L.homing) {
        // tete chercheuse : zone au point d'arrivee (en plus de la poursuite simulee)
        addZone(L.ix, L.iy, L.baseRad + 10, L.arrival, L.arrival + 4, "homing");
      }
      if (L.persistTicks > 0 && L.zoneR > 0) {
        addZone(L.ix, L.iy, Math.max(L.zoneR, L.baseRad), L.arrival, Math.min(H, L.arrival + L.persistTicks), "persistent");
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
        addZone(Px, Py, convR, tArr, tArr + 8, "converge");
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
        addZone(ex, ey, en.r, 1, H, "enemy");
      }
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
      routeBuf = Memory.alloc(288);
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
      // Route candidate : tout droit dans la direction de reference.
      var refAng = state._c2984 != null ? state._c2984 : (state._c2991 != null ? state._c2991 : 0);
      var rr = refAng * D2R, ux = Math.cos(rr), uy = Math.sin(rr);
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
      routeBuf.writeByteArray(rU8);
      if (api.plan(eng, routeBuf, 1, 1) !== 0 || !api.hasResult(eng)) return undefined;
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

// ===== Velocity (JS) : 21 directions, simulation tick par tick, murs, zones, ennemis =====
var __VELOCITY = (function () {
  var E = __VB_ENG;
  var TICK = E.TICK, H = E.H, D2R = E.D2R, DIRS = 21;
  var SIM_ITEMS = [], SIM_ZONES = [];

  function evalDir(list, zones, grid, ownX, ownY, ownRad, step, dirRad) {
    var ux = Math.cos(dirRad), uy = Math.sin(dirRad);
    var px = ownX, py = ownY, j, t;
    var nL = list.length, nZ = zones.length;
    for (j = 0; j < nL; j++) { if (!SIM_ITEMS[j]) SIM_ITEMS[j] = { x: 0, y: 0 }; SIM_ITEMS[j].x = list[j].x; SIM_ITEMS[j].y = list[j].y; }
    var minC = 1e9, hit = 0, safeMetric = 1e9, wallHit = 0;
    for (t = 1; t <= H; t++) {
      if (t > 1) { px += ux * step; py += uy * step; }
      if (grid && E.blockedAt(grid, px, py, ownRad)) {
        if (!wallHit) wallHit = t;
      }
      for (j = 0; j < nL; j++) {
        var L = list[j];
        if (t < L.pre || t > L.last && !L.zone) continue;
        var s = SIM_ITEMS[j];
        if (!L.zone && t > L.pre) {
          if (L.homing) {
            var ax = px - s.x, ay = py - s.y;
            var al = Math.sqrt(ax * ax + ay * ay) || 1;
            s.x += ax / al * L.stepLen; s.y += ay / al * L.stepLen;
          } else { s.x += L.vx; s.y += L.vy; }
        }
        var dx = px - s.x, dy = py - s.y;
        var c = Math.sqrt(dx * dx + dy * dy) - L.rad;
        if (c < minC) minC = c;
        var sm = c - L.margin;
        if (sm < safeMetric) safeMetric = sm;
        if (c < 0 && hit === 0 && t >= L.pre) hit = t;
      }
      for (j = 0; j < nZ; j++) {
        var Z = zones[j];
        if (t < Z.t0 || t > Z.t1) continue;
        var rr = Z.r0;
        if (Z.t1 > Z.t0) { var k = (t - Z.t0) / (Z.t1 - Z.t0); rr = Z.r0 + (Z.r1 - Z.r0) * k; }
        var zx = px - Z.x, zy = py - Z.y;
        var cz = Math.sqrt(zx * zx + zy * zy) - rr - ownRad;
        if (cz < minC) minC = cz;
        if (cz < safeMetric) safeMetric = cz;
        if (cz < 0 && hit === 0) hit = t;
      }
    }
    if (wallHit && (hit === 0 || wallHit < hit)) hit = wallHit;
    if (wallHit) minC = Math.min(minC, -1000 - wallHit); // mur : tres mauvais
    return { hit: hit, clear: minC, safe: !wallHit && hit === 0 && safeMetric >= 0 };
  }

  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
    try {
      if (!ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var col = E.collectAll(state, scanMod, ownPos, ownRad, cfg);
      var now = Date.now(), step = ownSpd * TICK;
      var list = [];
      var items = col.items;
      for (var i = 0; i < items.length && list.length < E.MAXT; i++) {
        var L = items[i];
        var item = {
          x: L.x, y: L.y, vx: L.vx, vy: L.vy, stepLen: L.speedTick, homing: L.homing,
          zone: false, rad: ownRad + L.baseRad, margin: L.margin,
          pre: L.pre, last: L.arrival
        };
        if (item.last < 1) item.last = 1;
        if (item.last > H) item.last = H;
        list.push(item);
      }
      var zones = [];
      for (var z = 0; z < col.zones.length; z++) {
        var Z = col.zones[z];
        zones.push({ x: Z.x, y: Z.y, r0: Z.r, r1: Z.r, t0: Z.t0, t1: Z.t1 });
      }
      if (!list.length && !zones.length) return undefined;
      var grid = E.gridOf(state);
      var refAng = state && state._c2984 != null ? state._c2984 : (state && state._c2991 != null ? state._c2991 : 0);
      var maxAng = cfg && cfg.maxAngle != null ? cfg.maxAngle : 360;
      var cur = evalDir(list, zones, grid, ownPos[0], ownPos[1], ownRad, step, refAng * D2R);
      if (cur.safe) return undefined; // direction actuelle sure avec marge
      function score(e) { return (e.hit === 0 ? (H + 1) * 10000 + e.clear : e.hit * 10000 + e.clear); }
      var curS = score(cur), bestS = curS, bestA = refAng, bestDiff = 180, bestHit = cur.hit, bestClear = cur.clear;
      var stepA = 360 / DIRS;
      for (var d = 0; d < DIRS; d++) {
        var ang = d * stepA;
        var diff = ((ang - refAng + 540) % 360) - 180;
        var ad = Math.abs(diff);
        if (ad > maxAng) continue;
        var e = evalDir(list, zones, grid, ownPos[0], ownPos[1], ownRad, step, ang * D2R);
        var sc = score(e);
        if (sc > bestS + 50 || (Math.abs(sc - bestS) <= 50 && ad < bestDiff)) {
          bestS = sc; bestA = ang; bestDiff = ad; bestHit = e.hit; bestClear = e.clear;
        }
      }
      if (bestA === refAng || bestDiff < 10) {
        if (cur.hit > 0) return refAng; // sortir d'une zone / d'un mur : continuer a avancer
        return undefined;
      }
      return bestA;
    } catch (e) { return undefined; }
  }

  return { pick: pick, evalDir: evalDir };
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
globalThis.__VB_TEST = { ANODE: __ANODE, VELOCITY: __VELOCITY, ENG: __VB_ENG, DODGE: __VB_DODGE };

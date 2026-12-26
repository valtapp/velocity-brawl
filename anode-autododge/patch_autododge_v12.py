#!/usr/bin/env python3
# patch_autododge_v12.py : Velocity Brawl v12 "trois moteurs de dodge".
# S'applique sur libflint_v8.js. Usage : patch_autododge_v12.py SRC DST
#   - Base v10/v11 qui marche en jeu : AUCUNE modif de Config (defauts, schema,
#     Config._c3816.v5 intacts).
#   - Menu Auto Dodge : case d'activation + 3 boutons "Anode" / "Velocity" /
#     "Anode + Velocity". Choix garde dans globalThis.__VB_ENGINE + save/vb_engine.txt
#     (defaut : "anode").
#   - Anode    : pont vers libanode_autododge.so (TICK 1/30 s), comme v11.
#   - Velocity : portage du dodge de auto_dodge.js (21 directions, clearance
#                geometrique) sur les menaces du mod (vraies balles lues par le scan).
#   - Both     : Anode planifie ; si Anode ne donne pas de direction, Velocity prend
#                le relais (et seulement si la direction actuelle est dangereuse).
import sys
SRC = sys.argv[1] if len(sys.argv) > 1 else r"build\libflint_v8.js"
DST = sys.argv[2] if len(sys.argv) > 2 else r"build\libflint_v12.js"
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(s): return s.replace("\r\n", "\n").replace("\n", EOL)
def rep(old, new, label):
    global js
    o, n = norm(old), norm(new)
    c = js.count(o)
    if c != 1: raise SystemExit("ANCHOR %s: %d fois" % (label, c))
    js = js.replace(o, n); print("OK", label)

# 1. menu Auto Dodge : on ne garde que la case d'activation
rep("""          s4 = ["alwaysDodge", s5];
          s0 = [s0, s1, s2, s3, s4];
          s1 = s0.forEach;""", """          s4 = ["alwaysDodge", s5];
          s0 = [s0];
          s1 = s0.forEach;""", "menu : cases reglages")
rep("""          s1 = Object.entries;
          s0 = s1.call(s0, vr_169);""", """          s1 = Object.entries;
          s0 = [];""", "menu : profils")
rep("""          s0 = [s0, s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11, s12, s13, s14, s15];
          l17 = s0;""", """          s0 = [];
          l17 = s0;""", "menu : curseurs")

# 2. trois boutons "Anode" / "Velocity" / "Anode + Velocity"
rep("""            s0 = s0(s1, s2, s3, s4, s5, s6, s7, s8, 20);
            return
          });
          s0 = l18;
          s1 = vr_178;
          s2 = l0;
          s3 = _c1119;
          s3 = new s3(744, 64, 1);""", """            s0 = s0(s1, s2, s3, s4, s5, s6, s7, s8, 20);
            return
          });
          try {
            if (typeof vr_183 === "function") {
              vr_183(l0, l4, 191, 154 * 5 - 107, { _c1081: "Anode", color: [210, 210, 210] }, function() {
                try { globalThis.__VB_SET_ENG("anode"); } catch (_) {}
              });
              vr_183(l0, l4, 191, 154 * 6 - 107, { _c1081: "Velocity", color: [210, 210, 210] }, function() {
                try { globalThis.__VB_SET_ENG("velocity"); } catch (_) {}
              });
              vr_183(l0, l4, 191, 154 * 7 - 107, { _c1081: "Anode + Velocity", color: [210, 210, 210] }, function() {
                try { globalThis.__VB_SET_ENG("both"); } catch (_) {}
              });
            }
          } catch (_) {}
          s0 = l18;
          s1 = vr_178;
          s2 = l0;
          s3 = _c1119;
          s3 = new s3(744, 64, 1);""", "boutons Anode/Velocity/Both")

# 3. plus de dodge maison : dispatch vers le moteur choisi
rep("""              picked = l_1_25._c3049(ownPos, ownSpd, ownRad);""",
"""              picked = undefined;
              try {
                if (typeof __VB_DODGE === "function") picked = __VB_DODGE(l_1_20, l_1_22, l_1_24, ownPos, ownSpd, ownRad, cfg);
              } catch (_) {}""", "branche __VB_DODGE")

# 4. Anode actif des que la case Auto Dodge est cochee (ignore requireHold sauvegarde)
rep("""          const holdActive = !cfg.requireHold || !!l_1_20._c3050 || !!(l_1_20._c3051 && now - l_1_20._c3051 < l_1_20._c3052);""",
"""          const holdActive = true; // v12 : pas de condition requireHold""", "holdActive")

# 5. etat du moteur + ponts Anode / Velocity
RUNTIME = r'''

// ===== Velocity Brawl v12 : choix du moteur (fichier texte, sans toucher a Config) =====
var __VB_ENGINE = "anode";
(function () {
  function engPath() {
    try {
      if (globalThis.Config && typeof Config.configPath === "string" && Config.configPath) {
        return Config.configPath.replace(/configp\.config$/, "vb_engine.txt");
      }
    } catch (_) {}
    return "/data/user/0/com.supercell.brawlstars/save/vb_engine.txt";
  }
  globalThis.__VB_ENG_PATH = engPath;
  try {
    var f = new File(engPath(), "r");
    var t = "";
    try { t = String(f.readText()); } catch (_) { try { t = String(f.readBytes(16)); } catch (_) { t = ""; } }
    try { f.close(); } catch (_) {}
    t = t.replace(/[^a-z]/g, "");
    if (t.indexOf("both") >= 0) __VB_ENGINE = "both";
    else if (t.indexOf("velocity") >= 0) __VB_ENGINE = "velocity";
    else if (t.indexOf("anode") >= 0) __VB_ENGINE = "anode";
  } catch (_) {}
  globalThis.__VB_SET_ENG = function (which) {
    if (which !== "anode" && which !== "velocity" && which !== "both") return;
    __VB_ENGINE = which;
    globalThis.__VB_ENGINE = which;
    try {
      var f = new File(engPath(), "w");
      f.write(which);
      try { f.flush(); } catch (_) {}
      f.close();
    } catch (_) {}
  };
})();

// ===== Anode autododge engine bridge (Velocity Brawl, v12) =====
// Le noyau Anode (natif, libanode_autododge.so) planifie la route sur la carte
// (murs compris). TICK = 1/30 s.
var __ANODE = (function () {
  var api = null;
  var eng = null;
  var tried = false;
  var thrF64 = new Float64Array(64 * 14);
  var thrU8 = new Uint8Array(thrF64.buffer);
  var r64 = new Float64Array(36);
  var rU8 = new Uint8Array(r64.buffer);
  var thrBuf = null, routeBuf = null, flagsBuf = null, masksBuf = null;
  var cachedGrid = null, cachedTx = 0, cachedTy = 0;
  var TICK = 1 / 30;
  var HORIZON = 40;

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
      thrBuf = Memory.alloc(64 * 112);
      routeBuf = Memory.alloc(288);
      flagsBuf = Memory.alloc(80 * 80);
      masksBuf = Memory.alloc(80 * 80 * 2);
      for (var k = 0; k < 80 * 80; k++) masksBuf.add(k * 2).writeU16(0xFFFF);
      return true;
    } catch (e) { return false; }
  }

  function ensureMap(grid) {
    if (!grid || typeof grid !== "object") return false;
    if (grid === cachedGrid) return cachedTx > 0;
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
    cachedGrid = grid; cachedTx = tx; cachedTy = ty;
    return true;
  }

  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
    try {
      if (!state || !ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var scan = scanMod._c3021({ _c3022: ownPos, _c3023: ownRad, _c3024: 300 * cfg.vision });
      var threats = scan && scan._c3030;
      if (!threats || !threats.length) return undefined;
      if (!openLib() || !ensureMap(state._c1012)) return undefined;
      var speedTick = ownSpd * TICK;
      if (api.setMap(eng, cachedTx, cachedTy, 0, 0, cachedTx, cachedTy, flagsBuf, masksBuf, 1, 0) !== 0) return undefined;
      api.setOwn(eng, ownPos[0], ownPos[1], speedTick, ownRad);
      api.setBounds(eng, 0, 0, 0, 0, 0);
      var now = Date.now(), n = 0, D2R = Math.PI / 180;
      for (var i = 0; i < threats.length && n < 64; i++) {
        var p = threats[i];
        if (!p || !(p.speed > 0) || !p._c3011) continue;
        var rad = p._c2353 * D2R, cx = Math.cos(rad), sy = Math.sin(rad);
        var elapsed = Math.max(0, now - p._c2932 - p._c3007) * 0.001;
        var traveled = p.speed * elapsed;
        var remRange = p.maxRange - traveled;
        if (!(remRange > 0)) continue;
        var sx = p._c3011[0] + cx * traveled, syp = p._c3011[1] + sy * traveled;
        var isArea = !!(p._c3028 || p._c3029);
        var o = n * 14;
        var dmg = p.damage > 0 ? p.damage : 1000;
        var radius = p._c2047 > 0 ? p._c2047 : 30;
        if (isArea) {
          thrF64[o] = sx + cx * remRange;
          thrF64[o + 1] = syp + sy * remRange;
          thrF64[o + 2] = 0;
          thrF64[o + 3] = 0;
          thrF64[o + 4] = radius + (p._c3029 || 0);
          thrF64[o + 5] = 0;
          thrF64[o + 6] = 0;
          thrF64[o + 7] = dmg;
          thrF64[o + 8] = HORIZON;
          thrF64[o + 9] = 0;
          thrF64[o + 10] = 0;
          thrF64[o + 11] = 0;
          thrF64[o + 12] = 0;
          thrF64[o + 13] = 1;
        } else {
          var ttl = Math.ceil(remRange / speedTick);
          if (ttl > HORIZON) ttl = HORIZON;
          if (ttl < 1) ttl = 1;
          thrF64[o] = sx;
          thrF64[o + 1] = syp;
          thrF64[o + 2] = cx * speedTick;
          thrF64[o + 3] = sy * speedTick;
          thrF64[o + 4] = radius;
          thrF64[o + 5] = 0;
          thrF64[o + 6] = 0;
          thrF64[o + 7] = dmg;
          thrF64[o + 8] = ttl;
          thrF64[o + 9] = 0;
          thrF64[o + 10] = 0;
          thrF64[o + 11] = remRange;
          thrF64[o + 12] = 0;
          thrF64[o + 13] = 1;
        }
        n++;
      }
      if (n === 0) return undefined;
      thrBuf.writeByteArray(thrU8.subarray(0, n * 112));
      if (api.setThreats(eng, thrBuf, n, NULL, 0, HORIZON) !== 0) return undefined;
      var refAng = state._c2984 != null ? state._c2984 : (state._c2991 != null ? state._c2991 : 0);
      var rr = refAng * D2R, ux = Math.cos(rr), uy = Math.sin(rr);
      r64[0] = 0;
      r64[1] = ownPos[0] + ux * speedTick * HORIZON;
      r64[2] = ownPos[1] + uy * speedTick * HORIZON;
      r64[3] = 0;
      r64[4] = 1;
      r64[5] = ownPos[0];
      r64[6] = ownPos[1];
      r64[7] = ux * speedTick;
      r64[8] = uy * speedTick;
      r64[9] = HORIZON;
      for (var z2 = 10; z2 < 36; z2++) r64[z2] = 0;
      routeBuf.writeByteArray(rU8);
      if (api.plan(eng, routeBuf, 1, 1) !== 0 || !api.hasResult(eng)) return undefined;
      var rx = api.resX(eng), ry = api.resY(eng);
      var dx = rx - ownPos[0], dy = ry - ownPos[1];
      if (!(Math.hypot(dx, dy) > 20)) return undefined;
      var ang = Math.atan2(dy, dx) / D2R;
      if (ang < 0) ang += 360;
      var diffRef = ((ang - refAng + 540) % 360) - 180;
      if (Math.abs(diffRef) < 10) return undefined;
      if (cfg.maxAngle < 360 && Math.abs(diffRef) > cfg.maxAngle) return undefined;
      return ang;
    } catch (e) { return undefined; }
  }

  return { pick: pick, openLib: openLib };
})();

// ===== Velocity : portage du dodge de auto_dodge.js dans le mod =====
// Idee de auto_dodge.js : a chaque tick, tester DIRS directions reparties sur 360 deg
// et garder celle qui donne la plus grande distance minimale aux projectiles
// (clearance). Ici les menaces viennent du scan du mod (vraies balles, vitesse,
// rayon, portee) ; la simulation avance au tick du jeu (1/30 s), gere les tirs a
// tete chercheuse (re-axe vers le joueur) et les zones. Pas de murs (comme
// auto_dodge.js) : c'est Anode qui voit les murs.
var __VELOCITY = (function () {
  var TICK = 1 / 30;
  var H = 40;
  var DIRS = 21;
  var D2R = Math.PI / 180;
  var RAD2D = 180 / Math.PI;
  var SAFE_CLEAR = 20; // si la direction actuelle garde >= 20 unites, on ne bouge pas
  var SIM = [];

  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
    try {
      if (!ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var vision = cfg && cfg.vision > 0 ? cfg.vision : 10;
      var scan = scanMod._c3021({ _c3022: ownPos, _c3023: ownRad, _c3024: 300 * vision });
      var threats = scan && scan._c3030;
      if (!threats || !threats.length) return undefined;
      var now = Date.now(), step = ownSpd * TICK;
      var list = [];
      for (var i = 0; i < threats.length && list.length < 64; i++) {
        var p = threats[i];
        if (!p || !(p.speed > 0) || !p._c3011) continue;
        var elapsedMs = now - p._c2932;
        var preMs = p._c3007 - elapsedMs;
        if (!(preMs > 0)) preMs = 0;
        var elS = Math.max(0, elapsedMs - p._c3007) * 0.001;
        var traveled = p.speed * elS;
        var rem = p.maxRange - traveled;
        if (!(rem > 0)) continue;
        var heading = p._c2353 * D2R;
        var cx = Math.cos(heading), sy = Math.sin(heading);
        var x = p._c3011[0] + cx * traveled, y = p._c3011[1] + sy * traveled;
        var homing = !!p._c3028;
        var zoneRad = p._c3029 > 0 ? Math.max(p._c2047 || 0, p._c3029) : 0;
        var baseRad = p._c2047 > 0 ? p._c2047 : 30;
        var rad = ownRad + (zoneRad > 0 ? zoneRad : baseRad);
        var lifeS = rem / p.speed;
        if (p._c3016 != null && isFinite(p._c3016)) lifeS = Math.min(lifeS, Math.max(0, p._c3016 - elS));
        if (!(lifeS > 0)) continue;
        if (!homing && zoneRad === 0) {
          // balle deja passee : elle s'eloigne
          var rx = ownPos[0] - x, ry = ownPos[1] - y;
          if (cx * rx + sy * ry < -40) continue;
        }
        var pre = Math.ceil(preMs * 0.001 / TICK);
        var item = {
          x: x, y: y,
          stepLen: p.speed * TICK,
          vx: cx * p.speed * TICK, vy: sy * p.speed * TICK,
          homing: homing,
          zone: zoneRad > 0 && !homing,
          rad: rad,
          pre: pre,
          last: pre + Math.floor(lifeS / TICK)
        };
        if (item.zone) {
          // zone : centre de l'explosion = point d'arrivee du tir
          item.x = p._c3011[0] + cx * p.maxRange;
          item.y = p._c3011[1] + sy * p.maxRange;
        }
        if (item.last < 1) continue;
        if (item.last > H) item.last = H;
        list.push(item);
      }
      if (!list.length) return undefined;
      var refAng = state && state._c2984 != null ? state._c2984 : (state && state._c2991 != null ? state._c2991 : 0);
      var maxAng = cfg && cfg.maxAngle != null ? cfg.maxAngle : 360;
      var SIMN = list.length;

      function evalDir(dirRad) {
        var ux = Math.cos(dirRad), uy = Math.sin(dirRad);
        var px = ownPos[0], py = ownPos[1];
        var j;
        for (j = 0; j < SIMN; j++) {
          if (!SIM[j]) SIM[j] = { x: 0, y: 0 };
          SIM[j].x = list[j].x; SIM[j].y = list[j].y;
        }
        var minC = 1e9;
        var hit = 0;
        for (var t = 1; t <= H; t++) {
          if (t > 1) { px += ux * step; py += uy * step; }
          for (j = 0; j < SIMN; j++) {
            var L = list[j];
            if (t > L.last) continue;
            var s = SIM[j];
            if (t > L.pre && !L.zone) {
              if (L.homing) {
                var ax = px - s.x, ay = py - s.y;
                var al = Math.sqrt(ax * ax + ay * ay) || 1;
                s.x += ax / al * L.stepLen;
                s.y += ay / al * L.stepLen;
              } else {
                s.x += L.vx;
                s.y += L.vy;
              }
            }
            var dx = px - s.x, dy = py - s.y;
            var c = Math.sqrt(dx * dx + dy * dy) - L.rad;
            if (c < minC) minC = c;
            if (c < 0 && hit === 0) hit = t;
          }
        }
        return { hit: hit, clear: minC };
      }
      // Score : ne pas etre touche d'abord (touch tick max), puis clearance max.
      function score(e) {
        return (e.hit === 0 ? (H + 1) * 10000 + e.clear : e.hit * 10000 + e.clear);
      }

      var cur = evalDir(refAng * D2R);
      if (cur.hit === 0 && cur.clear >= SAFE_CLEAR) return undefined;
      var curS = score(cur);
      var bestS = curS, bestA = refAng, bestDiff = 180;
      var stepA = 360 / DIRS;
      for (var d = 0; d < DIRS; d++) {
        var ang = d * stepA;
        var diff = ((ang - refAng + 540) % 360) - 180;
        var ad = Math.abs(diff);
        if (ad > maxAng) continue;
        var sc = score(evalDir(ang * D2R));
        if (sc > bestS + 50 || (Math.abs(sc - bestS) <= 50 && ad < bestDiff)) {
          bestS = sc; bestA = ang; bestDiff = ad;
        }
      }
      if (bestA === refAng || bestDiff < 10) {
        // Rien de mieux : si la direction actuelle est dangereuse, on continue
        // a avancer (utile pour sortir d'une zone centree sur nous).
        if (cur.hit > 0) return refAng;
        return undefined;
      }
      return bestA;
    } catch (e) { return undefined; }
  }

  return { pick: pick };
})();

function __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  if (!cfg) return undefined;
  return __ANODE.pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
}

function __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  if (!cfg) return undefined;
  return __VELOCITY.pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
}

// Dispatch selon le moteur choisi ("anode" | "velocity" | "both").
// both : Anode planifie (murs, route complete) ; si Anode ne donne pas de direction,
// Velocity prend le relais (et seulement si la direction actuelle est dangereuse).
function __VB_DODGE(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  var e = "anode";
  try { e = globalThis.__VB_ENGINE || "anode"; } catch (_) {}
  var a;
  if (e === "velocity") return __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
  a = __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
  if (e === "both" && a === undefined) a = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
  return a;
}
'''
js = js + norm(RUNTIME)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(js)
print("OK ->", DST, len(js), "chars")

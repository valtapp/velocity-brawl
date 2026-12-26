#!/usr/bin/env python3
# patch_autododge_v9.py : ajoute le choix du moteur d'esquive (boutons "Dodge: Anode" /
# "Dodge: Velocity") + cle de config dodgeEngine + pont JS vers libanode_autododge.so corrige.
# S'applique sur libflint_v8.js. Usage : patch_autododge_v9.py SRC DST [default_engine]
#   default_engine = "velocity" (APK dodge maison) ou "anode" (APK dodge Anode).
import sys
SRC = sys.argv[1] if len(sys.argv) > 1 else r"build\libflint_v8.js"
DST = sys.argv[2] if len(sys.argv) > 2 else r"build\libflint_v9.js"
DEF = sys.argv[3] if len(sys.argv) > 3 else "velocity"
assert DEF in ("velocity", "anode")
MODE = sys.argv[4] if len(sys.argv) > 4 else "full"  # full = tous les reglages ; minimal = mode Anode (bouton seul)
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(s): return s.replace("\r\n", "\n").replace("\n", EOL).replace("__ENG_DEF__", DEF)
def rep(old, new, label):
    global js
    o, n = norm(old), norm(new)
    c = js.count(o)
    if c != 1: raise SystemExit("ANCHOR %s: %d fois" % (label, c))
    js = js.replace(o, n); print("OK", label)

# 1. valeurs par defaut
rep("""    r2.cooldown = 0;
    r2.returnDelay = 0;
    r2.changeDelay = 0;
    r3 = JSON;""", """    r2.cooldown = 0;
    r2.returnDelay = 0;
    r2.changeDelay = 0;
    r2.dodgeEngine = "__ENG_DEF__";
    r3 = JSON;""", "defaut JSON 1")

rep("""              r3.cooldown = 0;
              r3.returnDelay = 0;
              r3.changeDelay = 0;
              r4 = JSON;""", """              r3.cooldown = 0;
              r3.returnDelay = 0;
              r3.changeDelay = 0;
              r3.dodgeEngine = "__ENG_DEF__";
              r4 = JSON;""", "defaut JSON 2")

rep("""  _obj_1210.changeDelay = 0;
  _obj_1211.push(10, 10);""", """  _obj_1210.changeDelay = 0;
  _obj_1210.dodgeEngine = "__ENG_DEF__";
  _obj_1211.push(10, 10);""", "defaut _obj_1210")

rep("""  _obj_3266.changeDelay = 0;
  _obj_3267.enabled = false;""", """  _obj_3266.changeDelay = 0;
  _obj_3266.dodgeEngine = "__ENG_DEF__";
  _obj_3267.enabled = false;""", "defaut _obj_3266")

# 2. schema JSON : propriete dodgeEngine (pas dans "required" pour ne pas invalider les configs sauvegardees)
rep("""  _obj_3782.changeDelay = _obj_3806;""", """  _obj_3782.changeDelay = _obj_3806;
  _obj_3782.dodgeEngine = { type: "string", "enum": ["velocity", "anode"] };""", "schema dodgeEngine")

# 3. deux boutons "Dodge: Anode" / "Dodge: Velocity" dans l'ecran Auto Dodge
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
            var __engCur = function() {
              try {
                var e = (Config._c3816 && Config._c3816.v5) ? Config._c3816.v5.dodgeEngine : undefined;
                return (e === "anode" || e === "velocity") ? e : "__ENG_DEF__";
              } catch (_) { return "__ENG_DEF__"; }
            };
            var __engSet = function(which) {
              try {
                if (!Config._c3816) Config._c3816 = {};
                if (!Config._c3816.v5) Config._c3816.v5 = {};
                Config._c3816.v5.dodgeEngine = which;
                try { vr_189("dodgeEngine"); } catch (_) {}
                try { Config.save(); } catch (_) {}
              } catch (_) {}
            };
            if (typeof vr_183 === "function") {
              vr_183(l0, l4, 191, 154 * 5 - 107, { _c1081: "Dodge: Anode", color: [210, 210, 210] }, function() { __engSet("anode"); });
              vr_183(l0, l4, 191, 154 * 6 - 107, { _c1081: "Dodge: Velocity", color: [210, 210, 210] }, function() { __engSet("velocity"); });
            }
          } catch (_) {}
          s0 = l18;
          s1 = vr_178;
          s2 = l0;
          s3 = _c1119;
          s3 = new s3(744, 64, 1);""", "boutons Dodge Anode/Velocity")

# 3b. mode minimal (version Anode) : on retire les reglages de l'auto-dodge du menu
if MODE == "minimal":
    rep("""          s4 = ["alwaysDodge", s5];
          s0 = [s0, s1, s2, s3, s4];
          s1 = s0.forEach;""", """          s4 = ["alwaysDodge", s5];
          s0 = [s0];
          s1 = s0.forEach;""", "menu minimal : cases reglages")
    rep("""          s1 = Object.entries;
          s0 = s1.call(s0, vr_169);""", """          s1 = Object.entries;
          s0 = [];""", "menu minimal : curseurs")

# 4. branche Anode dans le calcul de direction (repli sur le dodge maison si Anode ne repond pas)
rep("""              picked = l_1_25._c3049(ownPos, ownSpd, ownRad);""",
"""              picked = undefined;
              try {
                var __eng = (cfg && (cfg.dodgeEngine || "__ENG_DEF__")) === "anode";
                if (__eng && typeof __ANODE_PICK === "function") picked = __ANODE_PICK(l_1_20, l_1_22, l_1_24, ownPos, ownSpd, ownRad, cfg);
              } catch (_) {}
              if (picked === undefined) picked = l_1_25._c3049(ownPos, ownSpd, ownRad);""", "branche Anode")

# 5. pont JS vers libanode_autododge.so (TICK = 1/30 s comme le jeu / le portage JS)
RUNTIME = r'''

// ===== Anode autododge engine bridge (Velocity Brawl, v9) =====
// Actif seulement si dodgeEngine === "anode". Le noyau Anode (natif) planifie la route ;
// le deplacement reste applique par la boucle auto-dodge existante.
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
  var TICK = 1 / 30; // duree d'un tick de jeu (secondes), comme le portage JS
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

  // Recopie la carte du mod (tuiles bloquees) : flags[y * largeur + x] (0 = libre, 3 = bloque).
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
      var isHoldOrRecent = !!(state._c3050 || state._c3051 && Date.now() - state._c3051 < state._c3052);
      if (!cfg.alwaysDodge && !isHoldOrRecent) return undefined;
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
      // Route candidate : tout droit dans la direction de deplacement courante.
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

function __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  if (!cfg || (cfg.dodgeEngine || "__ENG_DEF__") !== "anode") return undefined;
  return __ANODE.pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
}
'''
js = js + norm(RUNTIME)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(js)
print("OK ->", DST, len(js), "chars, defaut =", DEF, "mode =", MODE)

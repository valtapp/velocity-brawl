#!/usr/bin/env python3
# patch_autododge_v22.py : Velocity Brawl v22 (base v21 : menu, choix des 3 moteurs, config intacts).
# Ajoute : bouton Auto Move dans l'ecran Auto Dodge + etat save/vb_automove.txt (fichier separe),
# appelle __VB_DODGE meme sans projectile quand l'Auto Move est actif, puis remplace le bloc moteur
# par js/engine_v22.js (esquive inchangee + Auto Move).
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v21.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v22.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v22.js")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
mark = "// ===== Velocity Brawl v21 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v21 introuvable")
head = js[:i]
def norm(s): return s.replace("\r\n", "\n").replace("\n", EOL)
def rep(old, new, label):
    global head
    o, n = norm(old), norm(new)
    c = head.count(o)
    if c != 1: raise SystemExit("ANCHOR %s: %d fois" % (label, c))
    head = head.replace(o, n); print("OK", label)

# 1. bouton Auto Move (4e ligne de l'ecran Auto Dodge) + rafraichissement
rep("""              try {
                if (vbH.__vbRefreshOld) { var oi = vbH._c1975.indexOf(vbH.__vbRefreshOld); if (oi >= 0) vbH._c1975.splice(oi, 1); }
                vbH.__vbRefreshOld = vbRefresh;
                vbH._c1975.push(vbRefresh);
                vbRefresh();
              } catch (_) {}
            })(l0, l4, l18);""",
"""              // v22 : ligne Auto Move (interrupteur, fichier separe save/vb_automove.txt)
              var vbMvSw = null;
              var vbMvRefresh = function () {
                try { if (vbMvSw) vbMvSw._c1094.call(vbMvSw, globalThis.__VB_AUTOMOVE ? 0 : 1); } catch (_) {}
              };
              (function (ry) {
                try { vr_181(vbC, vbX, 28, ry, 144, "Auto Move", 20); } catch (_) {}
                try { vr_181(vbC, vbX, 350, ry, 440, "déplacement automatique (esquive prioritaire)", 16); } catch (_) {}
                try {
                  var w = Reflect.construct(_c1105, [vbX, 191, ry - 107, "", _c1107._c1111, 0, null, function (val) {
                    try {
                      if (vbC._c1075) return;
                      if (typeof globalThis.__VB_SET_AUTOMOVE === "function") globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE);
                      vbMvRefresh();
                      if (typeof vr_188 === "function") vr_188();
                    } catch (_) {}
                  }], _c1105);
                  w = vr_178(vbC, w);
                  w._c1090.call(w, .94, .94);
                  vbC._c1185.push(w);
                  vbMvSw = w;
                } catch (_) {}
              })(14 + 154 * 3);
              var vbRefreshAll = function () { vbRefresh(); vbMvRefresh(); };
              try {
                if (vbH.__vbRefreshOld) { var oi = vbH._c1975.indexOf(vbH.__vbRefreshOld); if (oi >= 0) vbH._c1975.splice(oi, 1); }
                vbH.__vbRefreshOld = vbRefreshAll;
                vbH._c1975.push(vbRefreshAll);
                vbRefreshAll();
              } catch (_) {}
            })(l0, l4, l18);""", "ligne Auto Move")

# 2. le hook appelle __VB_DODGE meme sans projectile quand l'Auto Move est actif
rep("""          if (_pCnt === 0 && !l_1_20._c999 && l_1_20._c3062 == null && !l_1_20._c3070 && !l_1_20._c3066) {""",
"""          if (_pCnt === 0 && !l_1_20._c999 && l_1_20._c3062 == null && !l_1_20._c3070 && !l_1_20._c3066 && !globalThis.__VB_AUTOMOVE) {""",
"hook sans projectile")

# 3. etat Auto Move (fichier separe, sans toucher a Config ni a vb_engine.txt)
state = """
// ===== Velocity Brawl v22 : Auto Move (fichier separe save/vb_automove.txt, sans toucher a Config) =====
var __VB_AUTOMOVE = false;
(function () {
  function mvPath() {
    try {
      if (globalThis.Config && typeof Config.configPath === "string" && Config.configPath) {
        return Config.configPath.replace(/configp\\.config$/, "vb_automove.txt");
      }
    } catch (_) {}
    return "/data/user/0/com.supercell.brawlstars/save/vb_automove.txt";
  }
  globalThis.__VB_AUTO_PATH = mvPath;
  try {
    var f = new File(mvPath(), "r");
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
      var f = new File(mvPath(), "w");
      f.write(__VB_AUTOMOVE ? "on" : "off");
      try { f.flush(); } catch (_) {}
      f.close();
    } catch (_) {}
    return __VB_AUTOMOVE;
  };
})();
"""
head = head + norm(state)
eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(head + eng)
print("OK ->", DST, len(head + eng), "chars")

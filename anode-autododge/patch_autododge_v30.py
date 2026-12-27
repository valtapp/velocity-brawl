#!/usr/bin/env python3
# patch_autododge_v30.py : Velocity Brawl v30.
# Base v29 (build/libflint_v29.js) : moteur, config, flags inchanges.
#  - page Auto Dodge : chaque interrupteur est force sur le vrai flag (toute ecriture d'etat venue du code
#    compile est remplacee par l'etat reel), texte ACTIF / EN PAUSE relu a chaque image ;
#  - veilleur global __VB_UI_TICK (FrameTicks) : a chaque image, rafraichit les pages de reglage (vr_188, vr_210),
#    la page Auto Dodge (__VB_AD_REFRESH) et les cartes de la grille ;
#  - grille : alias __vbMenuV30 (utilise par le veilleur).
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v29.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v30.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v30.js")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(t): return t.replace("\r\n", "\n").replace("\n", EOL)
def rep(a, b, n=1):
    global js
    a2, b2 = norm(a), norm(b)
    assert js.count(a2) == n, ("ANCHOR", js.count(a2), a[:90])
    js = js.replace(a2, b2)

# ---------- 1. page Auto Dodge v30 ----------
new_page = r'''              // ===== VB v30 : page Auto Dodge (5 lignes, etat relu dans les vrais flags a chaque image) =====
              (function (vbC, vbX, vbH) {
                if (typeof vr_181 !== "function" || typeof vr_178 !== "function" || typeof _c1105 === "undefined" || typeof _c1107 === "undefined") return;
                var vbCur = function () { var e = globalThis.__VB_ENGINE; return (e === "velocity" || e === "both") ? e : "anode"; };
                var vbFarmState = function () {
                  try {
                    var st = globalThis.__VB_FARM && globalThis.__VB_FARM.st;
                    if (!st || !st.running) return 0;
                    return st.paused ? 2 : 1;
                  } catch (_) { return 0; }
                };
                var vbRows = [
                  { key: "both", name: "Anode + Velocity", ns: 20, desc: "les deux moteurs d'esquive", kind: "eng" },
                  { key: "anode", name: "Anode", ns: 20, desc: "esquive qui planifie avec les murs", kind: "eng" },
                  { key: "velocity", name: "Velocity", ns: 20, desc: "esquive rapide auto_dodge.js", kind: "eng" },
                  { key: "move", name: "Auto Move BRF", ns: 20, desc: "deplacement auto : ciblage, portee, recul", kind: "move" },
                  { key: "farm", name: "Auto Farm BRF", ns: 20, desc: "farm auto : limites, reprise, stats", kind: "farm" }
                ];
                var vbSw = [];
                var vbReal = function (r) {
                  if (r.kind === "eng") return r.key === vbCur();
                  if (r.kind === "move") return !!globalThis.__VB_AUTOMOVE;
                  return vbFarmState() === 1;
                };
                var vbRefresh = function () {
                  var fs = vbFarmState();
                  for (var i = 0; i < vbSw.length; i++) {
                    var r = vbSw[i];
                    var on = vbReal(r);
                    try { r.orig.call(r.sw, on ? 0 : 1); } catch (_) {}
                    try {
                      var suffix = "";
                      if (r.kind === "farm") suffix = fs === 2 ? "  -  EN PAUSE" : (on ? "  -  ACTIF" : "");
                      else suffix = on ? "  -  ACTIF" : "";
                      r.descTxt(r.desc + suffix);
                    } catch (_) {}
                  }
                };
                for (var i = 0; i < vbRows.length; i++) {
                  (function (row, idx) {
                    var ry = 12 + 116 * idx;
                    try { vr_181(vbC, vbX, 34, ry, 160, row.name, row.ns); } catch (_) {}
                    var dTxt = null;
                    try { dTxt = vr_181(vbC, vbX, 366, ry, 380, row.desc, 16); } catch (_) {}
                    try {
                      var w = Reflect.construct(_c1105, [vbX, 202, ry - 107, "", _c1107._c1111, 0, null, function (val) {
                        try {
                          if (vbC._c1075) return;
                          if (row.kind === "eng") {
                            if (typeof globalThis.__VB_SET_ENG === "function") globalThis.__VB_SET_ENG(row.key);
                          } else if (row.kind === "move") {
                            if (typeof globalThis.__VB_SET_AUTOMOVE === "function") globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE);
                          } else {
                            if (globalThis.__VB_FARM && typeof globalThis.__VB_FARM.toggle === "function") globalThis.__VB_FARM.toggle();
                          }
                          vbRefresh();
                          if (typeof vr_188 === "function") vr_188();
                        } catch (_) {}
                      }], _c1105);
                      w = vr_178(vbC, w);
                      w._c1090.call(w, .94, .94);
                      vbC._c1185.push(w);
                      var rec = { kind: row.kind, key: row.key, sw: w, desc: row.desc, descTxt: dTxt || function () {}, orig: w._c1094 };
                      // v30 : toute ecriture d'etat du widget (meme par du code compile) est remplacee par l'etat reel
                      w._c1094 = function (v) {
                        try { rec.orig.call(rec.sw, vbReal(rec) ? 0 : 1); } catch (_) {}
                      };
                      vbSw.push(rec);
                    } catch (_) {}
                  })(vbRows[i], i);
                }
                try {
                  if (vbH.__vbRefreshOld) { var oi = vbH._c1975.indexOf(vbH.__vbRefreshOld); if (oi >= 0) vbH._c1975.splice(oi, 1); }
                  vbH.__vbRefreshOld = vbRefresh;
                  vbH._c1975.push(vbRefresh);
                  vbH.__vbRefresh = vbRefresh;
                  globalThis.__VB_AD_REFRESH = vbRefresh;
                  vbRefresh();
                } catch (_) {}
              })(l0, l4, l18);'''
start = js.index(norm("// ===== VB v29 : page Auto Dodge"))
endmark = norm("})(l0, l4, l18);")
end = js.index(endmark, start) + len(endmark)
js = js[:start] + norm(new_page) + js[end:]

# ---------- 2. grille : alias v30 ----------
rep("""    self.__vbMenuV29 = {
      entries: entries,
      tabs: categoryTabs,
      syncAll: syncAllCards,
      applySearch: applySearchQuery,
      selectCategory: selectCategory,
      gridSync: typeof FrameTicks !== "undefined" ? FrameTicks[FrameTicks.length - 1] : null
    };""",
"""    self.__vbMenuV29 = {
      entries: entries,
      tabs: categoryTabs,
      syncAll: syncAllCards,
      applySearch: applySearchQuery,
      selectCategory: selectCategory,
      gridSync: typeof FrameTicks !== "undefined" ? FrameTicks[FrameTicks.length - 1] : null
    };
    self.__vbMenuV30 = self.__vbMenuV29;""")

# ---------- 3. veilleur global : etat de l'interface relu a chaque image ----------
watchdog = norm(r'''
// ===== VB v30 : veilleur d'interface (etat relu dans les vrais flags a chaque image) =====
(function () {
  var vbUiTick = function () {
    try { if (typeof vr_188 === "function") vr_188(); } catch (_) {}
    try { if (typeof vr_210 === "function") vr_210(); } catch (_) {}
    try { if (typeof globalThis.__VB_AD_REFRESH === "function") globalThis.__VB_AD_REFRESH(); } catch (_) {}
    try {
      if (typeof ModMenuUI !== "undefined" && ModMenuUI && ModMenuUI._c1339) {
        var g = ModMenuUI._c1339.__vbMenuV30;
        if (g && typeof g.syncAll === "function") g.syncAll();
      }
    } catch (_) {}
  };
  globalThis.__VB_UI_TICK = vbUiTick;
  try {
    if (typeof FrameTicks !== "undefined" && FrameTicks.indexOf(vbUiTick) < 0) FrameTicks.push(vbUiTick);
  } catch (_) {}
})();

''')
mark = "// ===== Velocity Brawl v29 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v29 introuvable")
head = js[:i] + watchdog
eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(head + eng)
print("OK ->", DST, len(head + eng), "chars")

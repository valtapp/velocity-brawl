#!/usr/bin/env python3
# patch_autododge_v29.py : Velocity Brawl v29.
# Base v28 (build/libflint_v28.js) : moteur, config, flags inchanges.
#  - grille du menu (fn_createModMenuCategories) refaite : etat des cartes relu a chaque image et au retour
#    d'une page de reglage, nouvelles cartes Auto Move BRF / Auto Farm BRF, carte Auto Farm morte retiree ;
#  - page Auto Dodge refaite : 5 lignes (3 moteurs + Auto Move BRF + Auto Farm BRF), colonnes alignees,
#    etat (ACTIF / EN PAUSE) relu dans les vrais flags a chaque image et a chaque ouverture ;
#  - items ModMenuItems ranges par categorie ;
#  - bloc moteur remplace par js/engine_v29.js.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v28.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v29.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v29.js")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(t): return t.replace("\r\n", "\n").replace("\n", EOL)
def rep(a, b, n=1):
    global js
    a2, b2 = norm(a), norm(b)
    assert js.count(a2) == n, ("ANCHOR", js.count(a2), a[:90])
    js = js.replace(a2, b2)

# ---------- 1. grille du menu : etat relu en direct + cartes BRF ----------
rep("""    const langSuffix = self._c2603();
""",
"""    const langSuffix = self._c2603();

    // ===== VB v29 : relire l'etat reel de chaque fonction et redessiner les cartes =====
    const syncAllCards = function() {
      for (let i = 0; i < self._c2601.length; i++) {
        try { self._c2601[i](); } catch (_) {}
      }
    };
""")
rep("""        try {
          if (onToggle) onToggle(btnArg)
        } catch (_) {}
        self._c1357()
      });""",
"""        try {
          if (onToggle) onToggle(btnArg)
        } catch (_) {}
        self._c1357();
        syncAllCards();
        try { if (typeof vr_188 === "function") vr_188(); } catch (_) {}
      });""")
rep("""    selectCategory("All Mods", true, true)
  }
""",
"""    selectCategory("All Mods", true, true);
    // VB v29 : a chaque image, tant que la grille est ouverte, l'etat des cartes suit les vrais flags
    if (typeof FrameTicks !== "undefined") {
      const vbGridSync = function() {
        if (self._c2561 !== a0 || self._c2562 !== scrollView || !scrollView.ptr || scrollView.ptr.isNull()) {
          const ri = FrameTicks.indexOf(vbGridSync);
          if (ri !== -1) FrameTicks.splice(ri, 1);
          return;
        }
        if (!self._c2566) syncAllCards();
      };
      FrameTicks.push(vbGridSync);
    }
    // VB v29 : API exposee pour les tests (etat relu apres sortie / retour)
    self.__vbMenuV29 = {
      entries: entries,
      tabs: categoryTabs,
      syncAll: syncAllCards,
      applySearch: applySearchQuery,
      selectCategory: selectCategory,
      gridSync: typeof FrameTicks !== "undefined" ? FrameTicks[FrameTicks.length - 1] : null
    };
  }
""")

# ---------- 2. cartes du menu : Auto Move BRF / Auto Farm BRF, Auto Farm morte retiree, categories ----------
rep("  _obj_3087.push(_obj_3088, _obj_3089, _obj_3092, _obj_3095, ",
    "  _obj_3087.push(_obj_3088, _obj_3089, _obj_3092, ")
i = js.index(norm("  _obj_3087.push(_obj_3088, _obj_3089, _obj_3092, "))
j = js.index(";", i) + 1
cards = norm("""
  // ===== VB v29 : cartes Velocity Brawl (etat relu dans les vrais flags) =====
  _obj_3087.push({
    name: "Auto Move BRF", category: "Combat", plus: false,
    description: "deplacement auto : ciblage, portee, recul, esquive",
    _c1131: function() { try { if (typeof globalThis.__VB_SET_AUTOMOVE === "function") globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE); } catch (_) {} },
    _c1201: function() { try { return !!globalThis.__VB_AUTOMOVE; } catch (_) { return false; } }
  }, {
    name: "Auto Farm BRF", category: "Combat", plus: false,
    description: "farm auto : relance, limites, stats",
    _c1131: function() { try { if (globalThis.__VB_FARM && typeof globalThis.__VB_FARM.toggle === "function") globalThis.__VB_FARM.toggle(); } catch (_) {} },
    _c1201: function() { try { return !!(globalThis.__VB_FARM && globalThis.__VB_FARM.st && globalThis.__VB_FARM.st.running && !globalThis.__VB_FARM.st.paused); } catch (_) { return false; } }
  });""")
js = js[:j] + cards + js[j:]
for obj, cat in [("_obj_3100", "Lobby"), ("_obj_3103", "Battle"), ("_obj_3108", "Battle"), ("_obj_3117", "Battle")]:
    rep('  %s.category = "Combat";' % obj, '  %s.category = "%s";' % (obj, cat))

# ---------- 3. page Auto Dodge : 5 lignes propres, etat relu a chaque image ----------
new_page = r'''              // ===== VB v29 : page Auto Dodge (5 lignes, etat relu a chaque image) =====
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
                  { key: "both", name: "Anode + Velocity", ns: 18, desc: "les deux moteurs d'esquive", kind: "eng" },
                  { key: "anode", name: "Anode", ns: 18, desc: "esquive qui planifie avec les murs", kind: "eng" },
                  { key: "velocity", name: "Velocity", ns: 18, desc: "esquive rapide auto_dodge.js", kind: "eng" },
                  { key: "move", name: "Auto Move BRF", ns: 18, desc: "deplacement auto : ciblage, portee, recul", kind: "move" },
                  { key: "farm", name: "Auto Farm BRF", ns: 18, desc: "farm auto : limites, reprise, stats", kind: "farm" }
                ];
                var vbSw = [];
                var vbRefresh = function () {
                  var c = vbCur();
                  var fs = vbFarmState();
                  for (var i = 0; i < vbSw.length; i++) {
                    var r = vbSw[i];
                    var on = r.kind === "eng" ? (r.key === c) : r.kind === "move" ? !!globalThis.__VB_AUTOMOVE : (fs === 1);
                    try { r.sw._c1094.call(r.sw, on ? 0 : 1); } catch (_) {}
                    try {
                      var suffix = "";
                      if (r.kind === "eng") suffix = on ? "  -  ACTIF" : "";
                      else if (r.kind === "move") suffix = on ? "  -  ACTIF" : "";
                      else suffix = fs === 2 ? "  -  EN PAUSE" : (on ? "  -  ACTIF" : "");
                      r.descTxt(r.desc + suffix);
                    } catch (_) {}
                  }
                };
                for (var i = 0; i < vbRows.length; i++) {
                  (function (row, idx) {
                    var ry = 12 + 112 * idx;
                    try { vr_181(vbC, vbX, 34, ry, 150, row.name, row.ns); } catch (_) {}
                    var dTxt = null;
                    try { dTxt = vr_181(vbC, vbX, 360, ry, 380, row.desc, 15); } catch (_) {}
                    try {
                      var w = Reflect.construct(_c1105, [vbX, 198, ry - 107, "", _c1107._c1111, 0, null, function (val) {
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
                      vbSw.push({ kind: row.kind, key: row.key, sw: w, desc: row.desc, descTxt: dTxt || function () {} });
                    } catch (_) {}
                  })(vbRows[i], i);
                }
                try {
                  if (vbH.__vbRefreshOld) { var oi = vbH._c1975.indexOf(vbH.__vbRefreshOld); if (oi >= 0) vbH._c1975.splice(oi, 1); }
                  vbH.__vbRefreshOld = vbRefresh;
                  vbH._c1975.push(vbRefresh);
                  vbH.__vbRefresh = vbRefresh;
                  vbRefresh();
                } catch (_) {}
              })(l0, l4, l18);'''
start = js.index(norm("(function (vbC, vbX, vbH) {\n              if (typeof vr_181 !== \"function\""))
endmark = norm("})(l0, l4, l18);")
end = js.index(endmark, start) + len(endmark)
assert js.count(norm("// v26 : ligne Auto Farm BRF")) == 1
js = js[:start] + norm(new_page) + js[end:]

# ---------- 4. moteur v29 ----------
mark = "// ===== Velocity Brawl v28 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v28 introuvable")
head = js[:i]
eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(head + eng)
print("OK ->", DST, len(head + eng), "chars")

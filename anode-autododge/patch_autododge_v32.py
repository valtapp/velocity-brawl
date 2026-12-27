#!/usr/bin/env python3
# patch_autododge_v32.py : Velocity Brawl v32.
# Base v30 (build/libflint_v30.js) : grille du menu v30 NON modifiee (visuel qui marchait : cartes _c1564,
# 6 onglets images d'origine, recherche), moteur, config, flags inchanges.
#  - page Auto Dodge : 3 moteurs seulement (Anode + Velocity, Anode, Velocity), memes widgets que v30
#    (vr_181 + interrupteur _c1105 force sur le vrai flag, texte ACTIF / EN PAUSE relu a chaque image) ;
#  - nouvelles pages Auto Move BRF et Auto Farm BRF (meme style v30, sans image), ouvertes par les cartes
#    Auto Move BRF / Auto Farm BRF de la grille ;
#  - titre de page dynamique (__VB_V32_TITLE) ;
#  - aucune image ajoutee : APK = base v30 + libflint.js.so seulement (build rapide).
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v30.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v32.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v32.js")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(t): return t.replace("\r\n", "\n").replace("\n", EOL)
def rep(a, b, n=1):
    global js
    a2, b2 = norm(a), norm(b)
    assert js.count(a2) == n, ("ANCHOR", js.count(a2), a[:90])
    js = js.replace(a2, b2)

# ---------- 1. titre de page dynamique ----------
rep('''          s6 = translateName("Auto Dodge");
          s0 = s0(s1, s2, -355, -222, 430, s6, 28);''',
    '''          s6 = (typeof globalThis.__VB_V32_TITLE === "string" && globalThis.__VB_V32_TITLE) ? globalThis.__VB_V32_TITLE : translateName("Auto Dodge");
          s0 = s0(s1, s2, -355, -222, 430, s6, 28);''')

# ---------- 2. pages v32 : Auto Dodge (3 moteurs) / Auto Move BRF / Auto Farm BRF ----------
# memes widgets que la page v30 : vr_181 (nom + description avec suffixe d'etat) + interrupteur _c1105.
new_page = r'''              // ===== VB v32 : pages Auto Dodge / Auto Move BRF / Auto Farm BRF (etat relu dans les vrais flags a chaque image) =====
              (function (vbC, vbX, vbH) {
                if (typeof vr_181 !== "function" || typeof vr_178 !== "function" || typeof _c1105 === "undefined" || typeof _c1107 === "undefined") return;
                var kind = globalThis.__VB_V32_KIND || "dodge";
                var vbCur = function () { var e = globalThis.__VB_ENGINE; return (e === "velocity" || e === "both") ? e : "anode"; };
                var vbFarmState = function () {
                  try {
                    var st = globalThis.__VB_FARM && globalThis.__VB_FARM.st;
                    if (!st || !st.running) return 0;
                    return st.paused ? 2 : 1;
                  } catch (_) { return 0; }
                };
                var vbRows = [];
                var vbInfos = [];
                if (kind === "move") {
                  vbRows.push({ key: "move", name: "Auto Move BRF", ns: 20, desc: "deplacement auto : ciblage, portee, recul", kind: "move" });
                  vbInfos = [
                    "Cible verrouillee 700 ms tant qu'elle reste valide",
                    "Portee selon le brawler : 80 % en longue portee, sinon 66 %",
                    "Tire si ligne de vue et cible a portee",
                    "Recule quand un ennemi est trop proche"
                  ];
                } else if (kind === "farm") {
                  vbRows.push({ key: "farm", name: "Auto Farm BRF", ns: 20, desc: "farm auto : relance, limites, stats", kind: "farm" });
                  vbInfos = [
                    "Relance automatique apres chaque partie",
                    "Se met en pause tout seul : EN PAUSE",
                    "Le meme interrupteur arrete et relance le farm"
                  ];
                } else {
                  vbRows.push({ key: "both", name: "Anode + Velocity", ns: 20, desc: "les deux moteurs d'esquive", kind: "eng" });
                  vbRows.push({ key: "anode", name: "Anode", ns: 20, desc: "esquive qui planifie avec les murs", kind: "eng" });
                  vbRows.push({ key: "velocity", name: "Velocity", ns: 20, desc: "esquive rapide auto_dodge.js", kind: "eng" });
                  vbInfos = [
                    "Un seul moteur actif a la fois",
                    "Auto Move et Auto Farm ont leur propre page"
                  ];
                }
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
                      // v30/v32 : toute ecriture d'etat du widget (meme par du code compile) est remplacee par l'etat reel
                      w._c1094 = function (v) {
                        try { rec.orig.call(rec.sw, vbReal(rec) ? 0 : 1); } catch (_) {}
                      };
                      vbSw.push(rec);
                    } catch (_) {}
                  })(vbRows[i], i);
                }
                var infoY = 12 + 116 * vbRows.length + 24;
                for (var k = 0; k < vbInfos.length; k++) {
                  try { vr_181(vbC, vbX, 34, infoY + 32 * k, 640, "-  " + vbInfos[k], 15); } catch (_) {}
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
start = js.index(norm("// ===== VB v30 : page Auto Dodge"))
endmark = norm("})(l0, l4, l18);")
end = js.index(endmark, start) + len(endmark)
js = js[:start] + norm(new_page) + js[end:]

# ---------- 3. sous-pages : Auto Move BRF + Auto Farm BRF (cartes de la grille) ----------
rep('''  _obj_2724._c1745 = fn_b47356520;''',
    '''  _obj_2724._c1745 = function () {
    var vbMap = fn_b47356520.call(this);
    try {
      if (typeof globalThis.__VB_V32_OPEN === "function") {
        vbMap["Auto Move BRF"] = function () { return globalThis.__VB_V32_OPEN("move", "Auto Move BRF"); };
        vbMap["Auto Farm BRF"] = function () { return globalThis.__VB_V32_OPEN("farm", "Auto Farm BRF"); };
      }
    } catch (_) {}
    return vbMap;
  };''')

# ---------- 4. moteur v32 + ouverture de page ----------
open_helper = norm(r'''
// ===== VB v32 : ouverture de page (Auto Move BRF / Auto Farm BRF) =====
(function () {
  globalThis.__VB_V32_OPEN = function (kind, title) {
    try {
      var mod = (typeof ModMenuUI !== "undefined" && ModMenuUI && ModMenuUI._c1339) ? ModMenuUI._c1339 : null;
      if (!mod || typeof vr_193 === "undefined" || !vr_193 || typeof vr_193._c1947 !== "function") return null;
      globalThis.__VB_V32_KIND = kind;
      globalThis.__VB_V32_TITLE = title;
      try {
        return vr_193._c1947(mod._c2561, function () { return mod._c2574(); });
      } finally {
        globalThis.__VB_V32_KIND = null;
        globalThis.__VB_V32_TITLE = null;
      }
    } catch (_) { return null; }
  };
})();

''')
mark = "// ===== Velocity Brawl v30 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v30 introuvable")
head = js[:i] + open_helper
eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(head + eng)
print("OK ->", DST, len(head + eng), "chars")

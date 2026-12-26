#!/usr/bin/env python3
# patch_autododge_v18.py : Velocity Brawl v18.
# Demande Valt :
#  - supprime la ligne "Enabled" (aucune case a cocher) ; auto-dodge actif des qu'un moteur est choisi ;
#  - 3 lignes espacees de 154 px (mecanisme original : libelle vr_181 a (28, y), interrupteur
#    _c1105 type _c1107._c1111 a (191, y-107), x positifs), description a droite sur la meme ligne :
#      y = 14 + 154*i : i=0 "Anode + Velocity", i=1 "Anode", i=2 "Velocity"
#      etat visuel : _c1094(0) = ON, _c1094(1) = OFF
#  - bouton "Add" des profils : neutralise le vrai (case 47 : vr_183(l0, l6, 0, 32, Locale._c480)) ;
#  - choix radio unique -> save/vb_engine.txt, relu a l'ouverture.
# Correctif v18 : (a) closure de boucle : chaque ligne dans sa propre IIFE (v17 : "var row" partage,
# tous les clics ecrivaient le dernier moteur "velocity") ; (b) _c1094(0) = ON et _c1094(1) = OFF (convention inversee du widget, comme la liste
# d'origine : _c1094(get() ? 0 : 1)). v17 utilisait l'inverse -> mauvais interrupteur allume.
# (c) globalThis.__VB_ENGINE initialise des le chargement ; (d) garde anti-doublon vbRefresh dans _c1975.
# Base : libflint_v10_anode.js (config non modifiee sur disque).
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v10_anode.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v18.js")
V12 = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "build", "libflint_v12.js")

js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(s): return s.replace("\r\n", "\n").replace("\n", EOL)
def rep(old, new, label):
    global js
    o, n = norm(old), norm(new)
    c = js.count(o)
    if c != 1: raise SystemExit("ANCHOR %s: %d fois" % (label, c))
    js = js.replace(o, n); print("OK", label)

# 1. supprime la ligne "Enabled" (liste de cases vide)
rep("""          s4 = ["alwaysDodge", s5];
          s0 = [s0];
          s1 = s0.forEach;""", """          s4 = ["alwaysDodge", s5];
          s0 = [];
          s1 = s0.forEach;""", "suppression ligne Enabled")

# 2. 3 lignes : libelle (28, y) + interrupteur (191, y-107) + description (350, y), y = 14 + 154*i
rep("""          try {
            if (typeof vr_183 === "function") {
              vr_183(l0, l4, 191, 154 * 5 - 107, { _c1081: "Dodge: Anode", color: [210, 210, 210] }, function() {
                try { globalThis.__VB_SET_ENG("anode"); } catch (_) {}
              });
              vr_183(l0, l4, 191, 154 * 6 - 107, { _c1081: "Dodge: Velocity", color: [210, 210, 210] }, function() {
                try { globalThis.__VB_SET_ENG("velocity"); } catch (_) {}
              });
            }
          } catch (_) {}""", """          try {
            (function (vbC, vbX, vbH) {
              if (typeof vr_181 !== "function" || typeof vr_178 !== "function" || typeof _c1105 === "undefined" || typeof _c1107 === "undefined") return;
              var vbRows = [
                { key: "both", name: "Anode + Velocity", ns: 15, desc: "les deux combinés" },
                { key: "anode", name: "Anode", ns: 20, desc: "planifie avec les murs" },
                { key: "velocity", name: "Velocity", ns: 20, desc: "esquive rapide auto_dodge.js" }
              ];
              var vbSw = [];
              var vbCur = function () { var e = globalThis.__VB_ENGINE; return (e === "velocity" || e === "both") ? e : "anode"; };
              var vbRefresh = function () {
                var c = vbCur();
                for (var i = 0; i < vbSw.length; i++) {
                  try { vbSw[i].sw._c1094.call(vbSw[i].sw, vbSw[i].key === c ? 0 : 1); } catch (_) {}
                }
              };
              for (var i = 0; i < vbRows.length; i++) {
                (function (row, ry) {
                  try { vr_181(vbC, vbX, 28, ry, 144, row.name, row.ns); } catch (_) {}
                  try { vr_181(vbC, vbX, 350, ry, 440, row.desc, 16); } catch (_) {}
                  try {
                    var w = Reflect.construct(_c1105, [vbX, 191, ry - 107, "", _c1107._c1111, 0, null, function (val) {
                      try {
                        if (vbC._c1075) return;
                        if (typeof globalThis.__VB_SET_ENG === "function") globalThis.__VB_SET_ENG(row.key);
                        vbRefresh();
                        if (typeof vr_188 === "function") vr_188();
                      } catch (_) {}
                    }], _c1105);
                    w = vr_178(vbC, w);
                    w._c1090.call(w, .94, .94);
                    vbC._c1185.push(w);
                    vbSw.push({ key: row.key, sw: w });
                  } catch (_) {}
                })(vbRows[i], 14 + 154 * i);
              }
              try {
                if (vbH.__vbRefreshOld) { var oi = vbH._c1975.indexOf(vbH.__vbRefreshOld); if (oi >= 0) vbH._c1975.splice(oi, 1); }
                vbH.__vbRefreshOld = vbRefresh;
                vbH._c1975.push(vbRefresh);
                vbRefresh();
              } catch (_) {}
            })(l0, l4, l18);
          } catch (_) {}""", "3 lignes libelle + interrupteur + description")

# 3. vrai bouton "Add" des profils : case 47, vr_183(l0, l6, 0, 32, Locale._c480) -> retire
rep("""        case 47: {
          __iterClose(s0);
          s0 = l8;
          s1 = l8.push;
          s2 = vr_183;
          s3 = l0;
          s4 = l6;
          s7 = {};
          s8 = Locale._c480;
          s7._c1081 = s8;
          s8 = [210, 210, 210];
          s7.color = s8;
          s2 = s2(s3, s4, 0, 32, s7, function() {
            let r0, r1;
            r0 = l18;
            r1 = l18._c2000;
            r0 = r1.call(r0);
            return r0
          });
          s0 = s1.call(s0, s2);
          l13 = 0;""", """        case 47: {
          __iterClose(s0);
          l13 = 0;""", "suppression vrai bouton Add des profils")

# 4. etat du moteur : defaut anode, valeurs anode / velocity / both
rep("""var __VB_ENGINE = "velocity";""", """var __VB_ENGINE = "anode";""", "defaut __VB_ENGINE")
rep("""    if (t.indexOf("anode") >= 0) __VB_ENGINE = "anode";""",
"""    if (t.indexOf("both") >= 0) __VB_ENGINE = "both";
    else if (t.indexOf("velocity") >= 0) __VB_ENGINE = "velocity";
    else if (t.indexOf("anode") >= 0) __VB_ENGINE = "anode";""", "lecture fichier 3 valeurs")
rep("""    if (which !== "anode" && which !== "velocity") return;""",
"""    if (which !== "anode" && which !== "velocity" && which !== "both") return;""", "ecriture fichier 3 valeurs")

# 5. auto-dodge toujours actif (equivalent case Enabled cochee) : Config._c105 = true, _c55 = false
rep("""  globalThis.__VB_SET_ENG = function (which) {""",
"""  try {
    if (globalThis.Config) {
      Config._c105 = true;
      Config._c55 = false;
    }
  } catch (_) {}
  globalThis.__VB_ENGINE = __VB_ENGINE;
  globalThis.__VB_SET_ENG = function (which) {""", "auto-dodge toujours actif (Config._c105 / _c55)")

# 6. branche : dispatch __VB_DODGE, plus de dodge maison
rep("""                if (globalThis.__VB_ENGINE === "anode" && typeof __ANODE_PICK === "function") picked = __ANODE_PICK(l_1_20, l_1_22, l_1_24, ownPos, ownSpd, ownRad, cfg);
              } catch (_) {}
              if (picked === undefined) picked = l_1_25._c3049(ownPos, ownSpd, ownRad);""",
"""                if (typeof __VB_DODGE === "function") picked = __VB_DODGE(l_1_20, l_1_22, l_1_24, ownPos, ownSpd, ownRad, cfg);
              } catch (_) {}""", "branche __VB_DODGE")

# 7. holdActive = true ; shouldDodge sans cfg.enabled
rep("""          const holdActive = !cfg.requireHold || !!l_1_20._c3050 || !!(l_1_20._c3051 && now - l_1_20._c3051 < l_1_20._c3052);""",
"""          const holdActive = true; // v17 : pas de condition requireHold""", "holdActive")
rep("""          const shouldDodge = !!(cfg.enabled && holdActive && (l_1_20._c3064 || inReturnDelay));""",
"""          const shouldDodge = !!(holdActive && (l_1_20._c3064 || inReturnDelay)); // v17 : sans cfg.enabled""", "shouldDodge sans cfg.enabled")

# 8. ajoute le moteur Velocity + dispatch (repris de v12, sans le doublon __ANODE_PICK)
v12 = open(V12, "r", encoding="utf-8", errors="surrogateescape", newline="").read().replace("\r\n", "\n")
mark = "// ===== Velocity : portage du dodge de auto_dodge.js dans le mod ====="
i = v12.find(mark)
if i < 0: raise SystemExit("marqueur Velocity introuvable dans v12")
tail = v12[i:]
j = tail.find("function __ANODE_PICK")
k = tail.find("function __VELOCITY_PICK", j)
if j < 0 or k < 0: raise SystemExit("bloc __ANODE_PICK introuvable")
tail = tail[:j] + tail[k:]
js = js + norm("\n" + tail)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(js)
print("OK ->", DST, len(js), "chars")

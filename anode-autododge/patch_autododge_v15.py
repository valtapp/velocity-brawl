#!/usr/bin/env python3
# patch_autododge_v15.py : Velocity Brawl v15.
# Correctif v15 : vr_183 cree un bouton "Add" (petit bouton gris) et non un bouton texte lisible.
# On reprend le mecanisme de la ligne "Enabled" (label vr_181 + interrupteur _c1105 type
# _c1107._c1111), qui s'affiche et se clique correctement :
#   "Dodge: Anode"            label (20, 60)  interrupteur (250, -47)
#   "Dodge: Velocity"         label (20, 105) interrupteur (250, -2)
#   "Dodge: Anode + Velocity" label (20, 150) interrupteur (250, 43)
# Cases a cocher en radio : un seul moteur actif (anode | velocity | both), choix ecrit
# dans save/vb_engine.txt via __VB_SET_ENG. La case Enabled existante reste en haut.
# Base : libflint_v10_anode.js (config intacte).
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v10_anode.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v15.js")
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

# 1. remplace les 2 boutons vr_183 (v10) par les 3 lignes label + interrupteur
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
                { key: "anode", label: "Dodge: Anode", y: 60, sz: 18 },
                { key: "velocity", label: "Dodge: Velocity", y: 105, sz: 18 },
                { key: "both", label: "Dodge: Anode + Velocity", y: 150, sz: 16 }
              ];
              var vbSw = [];
              var vbCur = function () { var e = globalThis.__VB_ENGINE; return (e === "velocity" || e === "both") ? e : "anode"; };
              var vbRefresh = function () {
                var c = vbCur();
                for (var i = 0; i < vbSw.length; i++) {
                  try { vbSw[i].sw._c1094.call(vbSw[i].sw, vbSw[i].key === c ? 1 : 0); } catch (_) {}
                }
              };
              for (var i = 0; i < vbRows.length; i++) {
                (function (row) {
                  try { vr_181(vbC, vbX, 20, row.y, 225, row.label, row.sz); } catch (_) {}
                  try {
                    var w = Reflect.construct(_c1105, [vbX, 250, row.y - 107, "", _c1107._c1111, 0, null, function (val) {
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
                })(vbRows[i]);
              }
              try { vbH._c1975.push(vbRefresh); vbRefresh(); } catch (_) {}
            })(l0, l4, l18);
          } catch (_) {}""", "3 lignes label + interrupteur (mecanisme Enabled)")

# 2. etat du moteur : defaut anode, valeurs anode / velocity / both
rep("""var __VB_ENGINE = "velocity";""", """var __VB_ENGINE = "anode";""", "defaut __VB_ENGINE")
rep("""    if (t.indexOf("anode") >= 0) __VB_ENGINE = "anode";""",
"""    if (t.indexOf("both") >= 0) __VB_ENGINE = "both";
    else if (t.indexOf("velocity") >= 0) __VB_ENGINE = "velocity";
    else if (t.indexOf("anode") >= 0) __VB_ENGINE = "anode";""", "lecture fichier 3 valeurs")
rep("""    if (which !== "anode" && which !== "velocity") return;""",
"""    if (which !== "anode" && which !== "velocity" && which !== "both") return;""", "ecriture fichier 3 valeurs")

# 3. branche : dispatch __VB_DODGE, plus de dodge maison
rep("""                if (globalThis.__VB_ENGINE === "anode" && typeof __ANODE_PICK === "function") picked = __ANODE_PICK(l_1_20, l_1_22, l_1_24, ownPos, ownSpd, ownRad, cfg);
              } catch (_) {}
              if (picked === undefined) picked = l_1_25._c3049(ownPos, ownSpd, ownRad);""",
"""                if (typeof __VB_DODGE === "function") picked = __VB_DODGE(l_1_20, l_1_22, l_1_24, ownPos, ownSpd, ownRad, cfg);
              } catch (_) {}""", "branche __VB_DODGE")

# 4. Anode actif des que la case Auto Dodge est cochee
rep("""          const holdActive = !cfg.requireHold || !!l_1_20._c3050 || !!(l_1_20._c3051 && now - l_1_20._c3051 < l_1_20._c3052);""",
"""          const holdActive = true; // v15 : pas de condition requireHold""", "holdActive")

# 5. ajoute le moteur Velocity + dispatch (repris de v12, sans le doublon __ANODE_PICK)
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

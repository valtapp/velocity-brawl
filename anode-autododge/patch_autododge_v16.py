#!/usr/bin/env python3
# patch_autododge_v16.py : Velocity Brawl v16.
# Correctif v16 (retour v15 : empilement vertical de 45 px, interrupteurs ~70-90 px de haut
# qui se chevauchent, bouton "Add" des profils toujours visible) :
# 1. une seule rangee de 3 colonnes espacees de 190 px dans le panneau (x -380..+380) :
#    libelles courts "Anode", "Velocity", "Anode + Velocity" a y=60, x=-300,-110,80 ;
#    3 interrupteurs (_c1105 type _c1107._c1111) a la meme hauteur y=-40, memes x.
# 2. le bouton "Add" des profils (vr_182 en case 67) n'est plus cree.
# 3. mecanisme radio inchange : __VB_SET_ENG -> save/vb_engine.txt, vbRefresh a l'ouverture
#    et apres chaque clic.
# Base : libflint_v10_anode.js (config intacte).
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v10_anode.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v16.js")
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

# 1. rangee de 3 colonnes : libelles y=60, interrupteurs y=-40, x=-300 / -110 / 80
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
                { key: "anode", label: "Anode", x: -300, sz: 18 },
                { key: "velocity", label: "Velocity", x: -110, sz: 18 },
                { key: "both", label: "Anode + Velocity", x: 80, sz: 17 }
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
                  try { vr_181(vbC, vbX, row.x, 60, 170, row.label, row.sz); } catch (_) {}
                  try {
                    var w = Reflect.construct(_c1105, [vbX, row.x, -40, "", _c1107._c1111, 0, null, function (val) {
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
          } catch (_) {}""", "rangee de 3 colonnes (libelles y=60, interrupteurs y=-40)")

# 2. supprime le bouton "Add" des profils (vr_182 en case 67) : on neutralise l'appel
rep("""        case 67: {
          s0 = vr_182;
          s1 = l4;
          s2 = l5;
          s3 = 0;
          s4 = 175;
          s5 = .65;""", """        case 67: {
          s0 = function () { return null; };
          s1 = l4;
          s2 = l5;
          s3 = 0;
          s4 = 175;
          s5 = .65;""", "suppression bouton Add des profils")

# 3. etat du moteur : defaut anode, valeurs anode / velocity / both
rep("""var __VB_ENGINE = "velocity";""", """var __VB_ENGINE = "anode";""", "defaut __VB_ENGINE")
rep("""    if (t.indexOf("anode") >= 0) __VB_ENGINE = "anode";""",
"""    if (t.indexOf("both") >= 0) __VB_ENGINE = "both";
    else if (t.indexOf("velocity") >= 0) __VB_ENGINE = "velocity";
    else if (t.indexOf("anode") >= 0) __VB_ENGINE = "anode";""", "lecture fichier 3 valeurs")
rep("""    if (which !== "anode" && which !== "velocity") return;""",
"""    if (which !== "anode" && which !== "velocity" && which !== "both") return;""", "ecriture fichier 3 valeurs")

# 4. branche : dispatch __VB_DODGE, plus de dodge maison
rep("""                if (globalThis.__VB_ENGINE === "anode" && typeof __ANODE_PICK === "function") picked = __ANODE_PICK(l_1_20, l_1_22, l_1_24, ownPos, ownSpd, ownRad, cfg);
              } catch (_) {}
              if (picked === undefined) picked = l_1_25._c3049(ownPos, ownSpd, ownRad);""",
"""                if (typeof __VB_DODGE === "function") picked = __VB_DODGE(l_1_20, l_1_22, l_1_24, ownPos, ownSpd, ownRad, cfg);
              } catch (_) {}""", "branche __VB_DODGE")

# 5. Anode actif des que la case Auto Dodge est cochee
rep("""          const holdActive = !cfg.requireHold || !!l_1_20._c3050 || !!(l_1_20._c3051 && now - l_1_20._c3051 < l_1_20._c3052);""",
"""          const holdActive = true; // v16 : pas de condition requireHold""", "holdActive")

# 6. ajoute le moteur Velocity + dispatch (repris de v12, sans le doublon __ANODE_PICK)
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

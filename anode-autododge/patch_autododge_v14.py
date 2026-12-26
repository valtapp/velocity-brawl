#!/usr/bin/env python3
# patch_autododge_v14.py : Velocity Brawl v14.
# Base : libflint_v10_anode.js (base v10 validee en jeu, config intacte).
# Correctif v14 : les boutons v10/v13 etaient a y=663 / 817, hors du panneau Auto Dodge
# (panneau l3 = 800x358 place a (-400,-166) : zone visible x -380..+380, y -150..+180).
# Les 3 boutons sont maintenant DANS la zone visible :
#   "Dodge: Anode"            (-190, 30)
#   "Dodge: Velocity"         (0, 30)
#   "Dodge: Anode + Velocity" (-190, 110)
# Memes appels vr_183(l0, l4, x, y, ...) et meme conteneur l4 que la case enabled.
# Runtime : __VB_ENGINE / save/vb_engine.txt gere "anode" | "velocity" | "both",
# dispatch __VB_DODGE, plus d'appel au dodge maison _c3049, holdActive = true.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v10_anode.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v14.js")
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

# 1. trois boutons dans la zone visible du panneau (remplace les 2 boutons v10 a y=663/817)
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
            if (typeof vr_183 === "function") {
              vr_183(l0, l4, -190, 30, { _c1081: "Dodge: Anode", color: [210, 210, 210] }, function() {
                try { globalThis.__VB_SET_ENG("anode"); } catch (_) {}
              });
              vr_183(l0, l4, 0, 30, { _c1081: "Dodge: Velocity", color: [210, 210, 210] }, function() {
                try { globalThis.__VB_SET_ENG("velocity"); } catch (_) {}
              });
              vr_183(l0, l4, -190, 110, { _c1081: "Dodge: Anode + Velocity", color: [210, 210, 210] }, function() {
                try { globalThis.__VB_SET_ENG("both"); } catch (_) {}
              });
            }
          } catch (_) {}""", "3 boutons (zone visible du panneau)")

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
"""          const holdActive = true; // v14 : pas de condition requireHold""", "holdActive")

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

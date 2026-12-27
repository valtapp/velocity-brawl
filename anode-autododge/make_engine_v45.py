#!/usr/bin/env python3
# make_engine_v45.py : assemble js/engine_v45.js
#  - base : js/engine_v44.js (moteur identique : esquive work_autododge/engine_v35 + cerveau Auto Move v29 +
#    aimbot work_aimbot/aim_v26.js), aucun changement de comportement.
#  - seul l'en-tete du moteur de dodge passe de v44 a v45.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, "js", "engine_v44.js")
DST = os.path.join(HERE, "js", "engine_v45.js")

src = open(BASE, "r", encoding="utf-8").read().replace("\r\n", "\n")
old_hdr = "// ===== Velocity Brawl v44 : moteur de dodge"
new_hdr = "// ===== Velocity Brawl v45 : moteur de dodge"
assert src.startswith(old_hdr), src[:80]
out = new_hdr + src[len(old_hdr):]
for need in ["solveLead", "BRAWLERS", "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared", "ownCastDelay", "stickMs", "switchMargin"]:
    assert need in out, ("marqueur aimbot manquant", need)
open(DST, "w", encoding="utf-8", newline="\n").write(out)
print("OK ->", DST, len(out), "chars")

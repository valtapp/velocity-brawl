#!/usr/bin/env python3
# make_engine_v47.py : assemble js/engine_v47.js
#  - base : js/engine_v46.js (identique : images/taille v46 + cerveau Auto Move v29 + moteur de dodge v37 +
#    aimbot v26). Le cerveau a modele de couts (work_automove_v2) n est PAS integre en v47 : mesure +0,023 a
#    +0,027 ms/plan (~+10 % par image) malgre l optimisation, au-dessus de la cible de 2 % -> reporte.
#  - seul l'en-tete du moteur de dodge passe de v46 a v47.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, "js", "engine_v46.js")
DST = os.path.join(HERE, "js", "engine_v47.js")

src = open(BASE, "r", encoding="utf-8").read().replace("\r\n", "\n")
old_hdr = "// ===== Velocity Brawl v46 : moteur de dodge"
new_hdr = "// ===== Velocity Brawl v47 : moteur de dodge"
assert src.startswith(old_hdr), src[:80]
out = new_hdr + src[len(old_hdr):]
for need in ["solveLead", "BRAWLERS", "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared", "ownCastDelay", "stickMs", "switchMargin"]:
    assert need in out, ("marqueur aimbot manquant", need)
for need in ["__VB_BRAIN", "__VB_AIM", "__VB_ENGINE", "__VB_DODGE", "__VB_AUTOMOVE", "__VB_AUTO_PATH", "closeTrade", "lastEnemyHp", "findCoverSpot", "findPeekSpot", "hasClearShot", "tileHasBush", "lessons"]:
    assert need in out, ("marqueur cerveau manquant", need)
open(DST, "w", encoding="utf-8", newline="\n").write(out)
print("OK ->", DST, len(out), "chars")

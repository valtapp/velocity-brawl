#!/usr/bin/env python3
# make_engine_v48.py : assemble js/engine_v48.js
#  - base : js/engine_v47.js (moteur de dodge v47, aimbot v26, Auto Dodge, flags/marqueurs) ;
#  - cerveau Auto Move : bloc var __VB_BRAIN remplace par work_automove_v3/brain_v3_adapt.js
#    (portees par brawler joue et par brawler ennemi, multi-ennemis, repli sur sans les champs brawler) ;
#  - en-tete du moteur de dodge : v47 -> v48.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, "js", "engine_v47.js")
BRAIN = os.path.join(HERE, "work_automove_v3", "brain_v3_adapt.js")
DST = os.path.join(HERE, "js", "engine_v48.js")

src = open(BASE, "r", encoding="utf-8").read().replace("\r\n", "\n")
brain = open(BRAIN, "r", encoding="utf-8").read().replace("\r\n", "\n")

old_hdr = "// ===== Velocity Brawl v47 : moteur de dodge"
new_hdr = "// ===== Velocity Brawl v48 : moteur de dodge"
assert src.startswith(old_hdr), src[:80]
out = new_hdr + src[len(old_hdr):]

a = out.index("var __VB_BRAIN = (function () {")
b = out.index("globalThis.__VB_BRAIN = __VB_BRAIN;", a)
assert brain.startswith("var __VB_BRAIN = (function () {")
assert brain.rstrip().endswith("})();")
assert "globalThis.__VB_BRAIN = " not in brain
out = out[:a] + brain.rstrip() + "\n\n" + out[b:]

for need in ["solveLead", "BRAWLERS", "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared", "ownCastDelay", "stickMs", "switchMargin"]:
    assert need in out, ("marqueur aimbot manquant", need)
for need in ["__VB_BRAIN", "__VB_AIM", "__VB_ENGINE", "__VB_DODGE", "__VB_AUTOMOVE", "__VB_AUTO_PATH", "closeTrade", "lastEnemyHp", "findCoverSpot", "findPeekSpot", "hasClearShot", "tileHasBush", "lessons"]:
    assert need in out, ("marqueur cerveau manquant", need)
for need in ["BRAWLS", "TYPE_W", "ownRangeOf", "enemyReachOf", "enemyTypeOf", "__vbOwnRange", "reachFor", "opts.range"]:
    assert need in out, ("marqueur cerveau v3 manquant", need)
assert "globalThis.__VB_BRAIN = __VB_BRAIN;" in out
open(DST, "w", encoding="utf-8", newline="\n").write(out)
print("OK ->", DST, len(out), "chars")

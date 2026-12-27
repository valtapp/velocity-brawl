#!/usr/bin/env python3
# make_engine_v50.py : assemble js/engine_v50.js a partir de work_autododge_v50/engine_v50.js.
# Le moteur v50 est un bloc complet et autonome (base v49 : cerveau Auto Move v3 + repli v29,
# aimbot v26, Auto Dodge v50 : rebonds, zones au sol, zones mobiles, retards Pam/Nani, eventails,
# evaluation chiffree des sorties, priorites par brawler, ping, collaboration Auto Move).
# Les corrections de l'audit v49 sont deja dans la source (work_autododge_v50/engine_v50.js) ;
# ce script verifie leur presence, verifie l'absence du code mort et ecrit js/engine_v50.js.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "work_autododge_v50", "engine_v50.js")
DST = os.path.join(HERE, "js", "engine_v50.js")

src = open(SRC, "r", encoding="utf-8").read().replace("\r\n", "\n")
hdr = "// ===== Velocity Brawl v50 : moteur de dodge"
assert src.startswith(hdr), src[:80]

# marqueurs v28/v37/v39/v49/v50
for need in ["__VB_BRAIN", "__VB_BRAIN_V29", "__vbMoveOk", "__VB_AIM", "__VB_ENGINE", "__VB_DODGE",
             "__VB_AUTOMOVE", "__VB_AUTO_PATH", "closeTrade", "lastEnemyHp", "findCoverSpot",
             "findPeekSpot", "hasClearShot", "tileHasBush", "lessons", "solveLead", "BRAWLERS",
             "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared",
             "var __VB_BRAIN = (function () {", "globalThis.__VB_BRAIN = __VB_BRAIN;"]:
    assert need in src, ("marqueur manquant", need)
# marqueurs Auto Dodge v50
for need in ["function rayWallHit(", "GZ_KEYS", "predictOwn", "hasRealThreat", "scoreOf",
             "__VB_DODGE_TUNE", "modelErrPx", "planChangePen", "bounceMax", "groundMax",
             "enemyClassOf", "__VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move)"]:
    assert need in src, ("marqueur v50 manquant", need)
# marqueurs corrections audit v49
for need in ["v50 audit : borne la distance", "while (d < maxDist && it++ < 256)", "while (d < maxDist && it++ < 1500)",
             "v50 audit : la branche imbriquee verifie aussi la finitude", "if (!p || !isFinite(p[0]) || !isFinite(p[1])) continue;",
             "if (!isFinite(d) || !(d <= look + 150)) continue;", "v50 audit : vision aberrante bornee",
             "v50 audit : maxRange aberrant (1e12) plafonne", "v50 audit : portee apprise ignor",
             "if (!isFinite(d)) return false; // v50 audit : NaN / Infinity = pas de ligne de vue fiable",
             "if (!isFinite(n) || n > 512) n = 512;", "if (!isFinite(d) || d > orng * 1.35) continue;",
             "if (!t || !isFinite(t.x) || !isFinite(t.y)) return [ox, oy];", "v50 audit : candidat toujours fini",
             "v50 audit : position joueur assainie", "v50 audit : ennemi non fini ignore",
             "function __vbBadPlanMsg(m)", "__VB_LAST_ERR = __vbBadPlanMsg(move)", "planThrew",
             "__VB_LESSONS_SHARED", "lastGoodMove = null;", "else if (lastGoodMove) move = lastGoodMove;",
             "if (typeof a0 !== \"number\" || !isFinite(a0)) return undefined;"]:
    assert need in src, ("marqueur audit manquant", need)
# code mort retire
for gone in ["_simTicks", "lastMapSig", "holdMs", "itemCount", "zoneCount", "orbitDir",
             "function __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {"]:
    assert gone not in src, ("code mort restant", gone)
assert src.count("var __VELOCITY = (function () {") == 1
assert src.count("function __VELOCITY_PICK(") == 1
assert src.count("__VB_LESSONS_SHARED") == 5
assert src.count("globalThis.__VB_BRAIN = __VB_BRAIN;") == 1
assert "globalThis.__VB_BRAIN_V29" not in src

open(DST, "w", encoding="utf-8", newline="\n").write(src)
print("OK ->", DST, len(src), "chars")

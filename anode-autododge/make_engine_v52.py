#!/usr/bin/env python3
# make_engine_v52.py : assemble js/engine_v52.js.
# Base : work_autododge_v52/engine_v52.js (Auto Dodge v52 : base v51 + lanceurs Barley, Grom,
# Dynamike, Tick, Sprout, Willow, Larry, Juju + esquive meme sans mouvement (ownStill) + correction
# Nani), avec le cerveau Auto Move v4 (work_automove_v4/brain_v4_dist.js) a la place du cerveau v3.
# Les deux sources ne sont pas modifiees ; ce script verifie les marqueurs et ecrit js/engine_v52.js.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
DODGE = os.path.join(HERE, "work_autododge_v52", "engine_v52.js")
BRAIN = os.path.join(HERE, "work_automove_v4", "brain_v4_dist.js")
BASE_BRAIN = os.path.join(HERE, "work_automove_v4", "brain_v3_v50_base.js")
DST = os.path.join(HERE, "js", "engine_v52.js")

src = open(DODGE, "r", encoding="utf-8").read().replace("\r\n", "\n")
hdr = "// ===== Velocity Brawl v52 : moteur de dodge"
assert src.startswith(hdr), src[:80]

# marqueurs v28/v37/v39/v49/v50/v51/v52 (Auto Dodge)
for need in ["__VB_BRAIN", "__VB_BRAIN_V29", "__vbMoveOk", "__VB_AIM", "__VB_ENGINE", "__VB_DODGE",
             "__VB_AUTOMOVE", "__VB_AUTO_PATH", "closeTrade", "lastEnemyHp", "findCoverSpot",
             "findPeekSpot", "hasClearShot", "tileHasBush", "lessons", "solveLead", "BRAWLERS",
             "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared",
             "function rayWallHit(", "GZ_KEYS", "predictOwn", "hasRealThreat", "scoreOf",
             "__VB_DODGE_TUNE", "modelErrPx", "planChangePen", "bounceMax", "groundMax",
             "enemyClassOf", "__VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move)"]:
    assert need in src, ("marqueur manquant", need)
# marqueurs Auto Dodge v51 (Nani, Pam, non-rapprochement)
for need in ["convergeCloseMul", "fanMarginDeg", "fanW", "__vbETrack", "approachW", "noApproach"]:
    assert need in src, ("marqueur v51 manquant", need)
# marqueurs Auto Dodge v52 (lanceurs, esquive sans mouvement)
for need in ["var THROWERS = {", "function ownStill(", "throwBlastMul", "throwPersistMul",
             "gromArmMul", "gromArmR", "stationarySpeed", "function throwerOf(", "function isThrowerName("]:
    assert need in src, ("marqueur v52 manquant", need)
# marqueurs corrections audit v49 conservees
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
# code mort retire (audit v49)
for gone in ["_simTicks", "lastMapSig", "holdMs", "itemCount", "zoneCount", "orbitDir",
             "function __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {"]:
    assert gone not in src, ("code mort restant", gone)
assert src.count("var __VELOCITY = (function () {") == 1
assert src.count("function __VELOCITY_PICK(") == 1
assert src.count("__VB_LESSONS_SHARED") == 5
assert src.count("globalThis.__VB_BRAIN = __VB_BRAIN;") == 1
assert "globalThis.__VB_BRAIN_V29" not in src

# cerveau Auto Move v4 : remplace le bloc __VB_BRAIN (v3) par brain_v4_dist.js
brain = open(BRAIN, "r", encoding="utf-8").read().replace("\r\n", "\n")
base_brain = open(BASE_BRAIN, "r", encoding="utf-8").read().replace("\r\n", "\n")
a = src.index("var __VB_BRAIN = (function () {")
b = src.index("globalThis.__VB_BRAIN = __VB_BRAIN;", a)
assert src[a:b].rstrip() == base_brain.rstrip(), "le bloc __VB_BRAIN de engine_v52.js n'est pas le cerveau v3 attendu"
assert brain.startswith("var __VB_BRAIN = (function () {"), brain[:80]
assert "globalThis.__VB_BRAIN = __VB_BRAIN;" not in brain
# marqueurs Auto Move v4 (garde des distances)
for need in ["safeMargin: 150", "rangeEdge: 0.92", "var edge = opts.rangeEdge * orng;",
             "var safe = er + opts.safeMargin + caution;", "var cap = opts.rangeEdge * orng;",
             "v4 : distance de securite = hors de la portee ennemie", "v50 audit : distance toujours finie"]:
    assert need in brain, ("marqueur v4 manquant", need)
assert brain.count("var __VB_BRAIN = (function () {") == 1
out = src[:a] + brain.rstrip("\n") + "\n\n" + src[b:]
assert out.count("var __VB_BRAIN = (function () {") == 1
assert out.count("globalThis.__VB_BRAIN = __VB_BRAIN;") == 1
assert out.count("function wantDist(t)") == 2  # cerveau v4 + repli v29
open(DST, "w", encoding="utf-8", newline="\n").write(out)
print("OK ->", DST, len(out), "chars")

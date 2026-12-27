#!/usr/bin/env python3
# make_engine_v39.py : assemble js/engine_v39.js
#  - base : js/engine_v37.js (= moteur de la v38 : esquive work_autododge/engine_v35 + cerveau Auto Move v29, inchange)
#  - aimbot : bloc "Velocity Brawl v25 : Aimbot (__VB_AIM) + X-Ray" remplace par aim_v26.js
#    (work_aimbot : prediction analytique par equation du second degre + delai d'incantation, confiance de cible,
#    terme d'acceleration, table de 20 brawlers, correction de mur 0,65/0,35/0 puis refus, score continu + verrou
#    350 ms, tir dans les buissons si ligne degagee, solveCore sans allocation par image, scan d'ennemis partage).
#  - en-tete du moteur de dodge : v37 -> v39 (le marqueur "moteur de dodge" reste en tete de fichier).
#  - journal Auto Move : titre inchange (v37).
import os
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, "js", "engine_v37.js")
AIM = os.path.join(HERE, "aim_v26.js")
DST = os.path.join(HERE, "js", "engine_v39.js")
A = '// ===== Velocity Brawl v25 : Aimbot (__VB_AIM) + X-Ray'
B = '// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) ====='

def rd(p):
    return open(p, "r", encoding="utf-8").read().replace("\r\n", "\n")

eng = rd(BASE)
aim = rd(AIM)
ai = eng.find(A)
bi = eng.find(B)
assert ai > 0 and bi > ai, ("bornes du bloc aimbot introuvables", ai, bi)
assert aim.startswith('// ===== Velocity Brawl v38 : Aimbot (__VB_AIM) + X-Ray'), aim[:80]
out = eng[:ai] + aim.rstrip("\n") + "\n" + eng[bi:]

old_hdr = "// ===== Velocity Brawl v37 : moteur de dodge"
new_hdr = "// ===== Velocity Brawl v39 : moteur de dodge"
assert out.startswith(old_hdr), out[:80]
out = new_hdr + out[len(old_hdr):]

for need in ["solveLead", "BRAWLERS", "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared", "ownCastDelay", "stickMs", "switchMargin"]:
    assert need in out, ("marqueur aimbot manquant", need)
open(DST, "w", encoding="utf-8", newline="\n").write(out)
print("OK ->", DST, len(out), "chars")

#!/usr/bin/env python3
# Genere patch_autododge_v39.py a partir de patch_autododge_v38.py (une seule fois).
# v39 : base v38 inchangee (onglets en cartes, Auto Dodge, Auto Move, cartes, perf) + moteur avec l'aimbot ameliore
#       (work_aimbot/aim_v26.js -> js/engine_v39.js).
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v38.py"), "r", encoding="utf-8").read()

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)

rep("# patch_autododge_v38.py : Velocity Brawl v38 (base v37).\n",
    "# patch_autododge_v39.py : Velocity Brawl v39 (base v38).\n"
    "# v39 : seul le moteur change (js/engine_v39.js : bloc aimbot remplace par work_aimbot/aim_v26.js : prediction\n"
    "#   analytique + delai d'incantation, confiance de cible, acceleration, table de 20 brawlers, correction de mur,\n"
    "#   score continu + verrou 350 ms, buissons, solveCore sans allocation, scan d'ennemis partage).\n"
    "#   Tout le reste de la v38 est conserve a l identique : onglets categories en cartes (_c1564), Auto Dodge\n"
    "#   ameliore, Auto Move ameliore, cartes, veilleur, perf v34.\n")
rep('DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v38.js")',
    'DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v39.js")')
rep('ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v37.js")',
    'ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v39.js")')
rep("// ===== Velocity Brawl v37 : moteur d'esquive fige sur la fusion Anode + Velocity =====",
    "// ===== Velocity Brawl v39 : moteur d'esquive fige sur la fusion Anode + Velocity =====")
rep('"VB38_TAB_SCALE", "VB38_TAB_ACTIVE", "_vbCard"]:',
    '"VB38_TAB_SCALE", "VB38_TAB_ACTIVE", "_vbCard", "solveLead", "BRAWLERS", "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared"]:')

open(os.path.join(HERE, "patch_autododge_v39.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK patch_autododge_v39.py", len(s))

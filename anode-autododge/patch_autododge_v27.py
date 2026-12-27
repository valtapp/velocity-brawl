#!/usr/bin/env python3
# patch_autododge_v27.py : Velocity Brawl v27 (base v26 : menu, config, Auto Move BRF, Auto Farm BRF, aimbot, X-Ray).
# Remplace le bloc moteur v26 par js/engine_v27.js (collecte des ennemis etendue a l'etat global du mod,
# cerveau Auto Move corrige, journal enrichi).
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v26.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v27.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v27.js")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
mark = "// ===== Velocity Brawl v26 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v26 introuvable")
head = js[:i]
eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(head + eng)
print("OK ->", DST, len(head + eng), "chars")

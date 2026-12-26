#!/usr/bin/env python3
# patch_autododge_v20.py : Velocity Brawl v20 (base v19 : menu, choix des 3 moteurs, config intacts).
# Remplace uniquement le bloc moteur (pont Anode + Velocity + dispatch) par js/engine_v20.js.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v19.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v20.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v20.js")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
mark = "// ===== Velocity Brawl v19 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v19 introuvable")
head = js[:i]
eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(head + eng)
print("OK ->", DST, len(head + eng), "chars")

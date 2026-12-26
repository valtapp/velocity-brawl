#!/usr/bin/env python3
# patch_autododge_v19.py : Velocity Brawl v19 (base v18 : menu, choix des 3 moteurs, config intacts).
# Remplace uniquement le bloc moteur (pont Anode + Velocity + dispatch) par js/engine_v19.js.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v18.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v19.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v19.js")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
mark = "// ===== Anode autododge engine bridge (Velocity Brawl, v10) ====="
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur introuvable")
head = js[:i]
eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(head + eng)
print("OK ->", DST, len(head + eng), "chars")

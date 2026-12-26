#!/usr/bin/env python3
# patch_autododge_v23.py : Velocity Brawl v23 (base v22 : menu, bouton Auto Move, 3 moteurs, config intacts).
# Remplace uniquement le bloc moteur (esquive + Auto Move) par js/engine_v23.js :
# dangers du decor (trains fixes / mobiles, objets a collision) + bande de distance corrigee.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v22.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v23.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v23.js")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
mark = "// ===== Velocity Brawl v22 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v22 introuvable")
head = js[:i]
def norm(s): return s.replace("\r\n", "\n").replace("\n", EOL)
def rep(old, new, label):
    global head
    o, n = norm(old), norm(new)
    c = head.count(o)
    if c != 1: raise SystemExit("ANCHOR %s: %d fois" % (label, c))
    head = head.replace(o, n); print("OK", label)

eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(head + eng)
print("OK ->", DST, len(head + eng), "chars")

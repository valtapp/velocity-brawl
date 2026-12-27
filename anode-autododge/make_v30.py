# -*- coding: utf-8 -*-
# make_v30.py : js/engine_v29.js -> js/engine_v30.js
# v30 : interface du menu : etat relu dans les vrais flags en permanence (widgets forces sur le vrai etat).
# Moteur inchange par rapport a v28/v29.
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
s = io.open(os.path.join(HERE, "js", "engine_v29.js"), encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCHOR", s.count(a), a[:90])
    s = s.replace(a, b)

rep("// ===== Velocity Brawl v29 : moteur de dodge + Auto Move BRF + Auto Farm BRF + AIMBOT + X-RAY + journaux (moteur v28 inchange, interface refaite) =====",
    "// ===== Velocity Brawl v30 : moteur de dodge + Auto Move BRF + Auto Farm BRF + AIMBOT + X-RAY + journaux (moteur v28 inchange, interface v30 : etat relu dans les vrais flags) =====")
rep('L.push("Velocity Brawl v29 - journal Auto Move BRF (1 maj/s) "',
    'L.push("Velocity Brawl v30 - journal Auto Move BRF (1 maj/s) "')

DST = os.path.join(HERE, "js", "engine_v30.js")
io.open(DST, "w", encoding="utf-8", newline="\n").write(s)
print("OK ->", DST, len(s), "chars")

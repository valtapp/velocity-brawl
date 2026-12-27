# -*- coding: utf-8 -*-
# make_v31.py : js/engine_v30.js -> js/engine_v31.js
# v31 : interface du menu refaite (icones, categories, pages Auto Move / Auto Farm separees).
# Moteur inchange par rapport a v28/v30.
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
s = io.open(os.path.join(HERE, "js", "engine_v30.js"), encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCHOR", s.count(a), a[:90])
    s = s.replace(a, b)

rep("// ===== Velocity Brawl v30 : moteur de dodge + Auto Move BRF + Auto Farm BRF + AIMBOT + X-RAY + journaux (moteur v28 inchange, interface v30 : etat relu dans les vrais flags) =====",
    "// ===== Velocity Brawl v31 : moteur de dodge + Auto Move BRF + Auto Farm BRF + AIMBOT + X-RAY + journaux (moteur v28 inchange, interface v31 : icones, categories, Auto Move et Auto Farm separes) =====")
rep('L.push("Velocity Brawl v30 - journal Auto Move BRF (1 maj/s) "',
    'L.push("Velocity Brawl v31 - journal Auto Move BRF (1 maj/s) "')

DST = os.path.join(HERE, "js", "engine_v31.js")
io.open(DST, "w", encoding="utf-8", newline="\n").write(s)
print("OK ->", DST, len(s), "chars")

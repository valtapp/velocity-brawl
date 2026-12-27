# -*- coding: utf-8 -*-
# make_v29.py : js/engine_v28.js -> js/engine_v29.js
# v29 : refonte de l'interface du menu (grille, page Auto Dodge, cartes BRF, etat relu en direct).
# Moteur inchange par rapport a v28 (esquive, Auto Move BRF, Auto Farm BRF, aimbot, X-Ray, journaux).
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
s = io.open(os.path.join(HERE, "js", "engine_v28.js"), encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCHOR", s.count(a), a[:90])
    s = s.replace(a, b)

rep("// ===== Velocity Brawl v28 : moteur de dodge + Auto Move BRF (comportement de jeu) + Auto Farm BRF + AIMBOT + X-RAY + journaux =====",
    "// ===== Velocity Brawl v29 : moteur de dodge + Auto Move BRF + Auto Farm BRF + AIMBOT + X-RAY + journaux (moteur v28 inchange, interface refaite) =====")
rep('L.push("Velocity Brawl v28 - journal Auto Move BRF (1 maj/s) "',
    'L.push("Velocity Brawl v29 - journal Auto Move BRF (1 maj/s) "')

DST = os.path.join(HERE, "js", "engine_v29.js")
io.open(DST, "w", encoding="utf-8", newline="\n").write(s)
print("OK ->", DST, len(s), "chars")

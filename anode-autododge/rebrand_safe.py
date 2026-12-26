#!/usr/bin/env python3
# rebrand_safe.py : applique le renommage Velocity Brawl sur le script d'origine du mod.
# (le script d'origine a ete remis par erreur dans l'APK de 20h06 ; on repart de lui,
#  sans aucune autre modification, pour retrouver l'APK qui fonctionnait a 18h25)
import re
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\Valentin\Downloads\talecrackea-mod.js"
DST = sys.argv[2] if len(sys.argv) > 2 else r"build\libflint_rebranded.js"

with open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="") as f:
    js = f.read()

def rep(old, new):
    global js
    n = js.count(old)
    js = js.replace(old, new)
    print("%-22s -> %-16s x%d" % (old, new, n))

rep("TaleCoin", "VelocityCoin")
rep("TalePay", "VelocityPay")
rep("TALE CRACKEA", "VELOCITY BRAWL")
rep("t.me/talecrackea", "t.me/velocitybrawl")
n = len(re.findall(r"\bTale\b", js))
js = re.sub(r"\bTale\b", "Velocity Brawl", js)
print("%-22s -> %-16s x%d" % ("Tale (mot seul)", "Velocity Brawl", n))

left = sorted(set(re.findall(r"Tale\w*", js)))
print("identifiants restants:", left)
print("Velocity Brawl:", js.count("Velocity Brawl"), "| t.me/velocitybrawl:", js.count("t.me/velocitybrawl"))

with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(js)
print("OK ->", DST, len(js), "chars")

#!/usr/bin/env python3
# Genere patch_autododge_v52.py a partir de patch_autododge_v51.py (une seule fois).
# v52 = menu v51 inchange (menu v50) + moteur v52 (work_autododge_v52/engine_v52.js : Auto Dodge v52
# + Auto Move v4 work_automove_v4/brain_v4_dist.js + aimbot v26). Le bloc base64 (PNG) n'est pas renomme.
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v51.py"), "r", encoding="utf-8").read()

_a = s.index("  var B64 = {\n")
_b = s.index("\n  };\n", _a)


def _ren(t):
    for old, new in (("VB51", "VB52"), ("V51", "V52"), ("vb51", "vb52"), ("v51", "v52"),
                     ("rep51", "rep52"), ("ANCHOR51", "ANCHOR52")):
        t = t.replace(old, new)
    return t


s = _ren(s[:_a]) + s[_a:_b] + _ren(s[_b:])
for _tok in ("VB51", "V51", "vb51", "v51", "rep51", "ANCHOR51"):
    assert _tok not in s[:_a] and _tok not in s[_b:], _tok

# en-tete : v52 (menu v51 inchange + Auto Dodge v52 + Auto Move v4 + aimbot v26)
lines = s.split("\n")
assert lines[1].startswith("# patch_autododge_v52.py : Velocity Brawl v52"), lines[1]
assert lines[8].startswith("#   en-tete a y = -180."), lines[8]
lines[1:9] = [
    "# patch_autododge_v52.py : Velocity Brawl v52 (base v41).",
    "# v52 : menu v51 inchange (menu v50 : onglets 54x20, loupe/Recherche, fleche/Retour, en-tete) ;",
    "#   moteur v52 = Auto Dodge v52 (work_autododge_v52/engine_v52.js : lanceurs Barley, Grom, Dynamike,",
    "#   Tick, Sprout, Willow, Larry, Juju ; esquive meme sans mouvement ownStill ; correction Nani)",
    "#   + Auto Move v4 (work_automove_v4/brain_v4_dist.js : garde des distances contre les brawlers a",
    "#   distance) + aimbot v26 ; corrections de l'audit v49 conservees.",
    "# v51 : Nani fin de rafale, Pam eventail serre et continu, ennemis en mouvement, non-rapprochement.",
    "# v50 : retouche menu sur la v47 : plus de libelles sous les onglets, onglets 54x20 espaces de 112",
    "#   (x = -325, -213, -101, 11, 123, 235, y = -208), loupe/Recherche et fleche/Retour a y = -202,",
    "#   en-tete a y = -180.",
]
s = "\n".join(lines)

assert "tale_extract_done_v52" in s and "libflint_v52.js" in s and "engine_v52.js" in s
assert "VB52_TAB_W = 54, VB52_TAB_H = 20" in s and "rep52" in s and "__VB_V52_WRITE" in s
assert "work_autododge_v51" not in s and "work_automove_v3" not in s
open(os.path.join(HERE, "patch_autododge_v52.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v52.py", len(s), "chars")

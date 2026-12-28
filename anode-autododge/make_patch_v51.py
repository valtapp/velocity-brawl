#!/usr/bin/env python3
# Genere patch_autododge_v51.py a partir de patch_autododge_v50.py (une seule fois).
# v51 = menu v50 inchange + moteur v51 (work_autododge_v51/engine_v51.js : Auto Dodge v51
# + Auto Move v4 work_automove_v4/brain_v4_dist.js). Le bloc base64 (PNG) n'est pas renomme.
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v50.py"), "r", encoding="utf-8").read()

_a = s.index("  var B64 = {\n")
_b = s.index("\n  };\n", _a)


def _ren(t):
    for old, new in (("VB50", "VB51"), ("V50", "V51"), ("vb50", "vb51"), ("v50", "v51"),
                     ("rep50", "rep51"), ("ANCHOR50", "ANCHOR51")):
        t = t.replace(old, new)
    return t


s = _ren(s[:_a]) + s[_a:_b] + _ren(s[_b:])
for _tok in ("VB50", "V50", "vb50", "v50", "rep50", "ANCHOR50"):
    assert _tok not in s[:_a] and _tok not in s[_b:], _tok

# en-tete : v51 (menu v50 inchange + Auto Dodge v51 + Auto Move v4)
lines = s.split("\n")
assert lines[1].startswith("# patch_autododge_v51.py : Velocity Brawl v51"), lines[1]
assert "en-tete a y = -180" in lines[7] and "Auto Move v3" in lines[7], lines[7]
lines[1:8] = [
    "# patch_autododge_v51.py : Velocity Brawl v51 (base v41).",
    "# v51 : menu v50 inchange ; moteur v51 = Auto Dodge v51 (work_autododge_v51/engine_v51.js :",
    "#   Nani fin de rafale, Pam eventail serre et continu, ennemis en mouvement, contrainte de",
    "#   non-rapprochement) + Auto Move v4 (work_automove_v4/brain_v4_dist.js : garde des distances",
    "#   contre les brawlers a distance) ; corrections de l'audit v49 conservees.",
    "# v50 : retouche menu sur la v47 : plus de libelles sous les onglets, onglets 54x20 espaces de 112",
    "#   (x = -325, -213, -101, 11, 123, 235, y = -208), loupe/Recherche et fleche/Retour a y = -202,",
    "#   en-tete a y = -180.",
]
s = "\n".join(lines)

assert "tale_extract_done_v51" in s and "libflint_v51.js" in s and "engine_v51.js" in s
assert "VB51_TAB_W = 54, VB51_TAB_H = 20" in s and "rep51" in s
assert "work_autododge_v50" not in s and "work_automove_v3" not in s
open(os.path.join(HERE, "patch_autododge_v51.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v51.py", len(s), "chars")

#!/usr/bin/env python3
# Genere patch_autododge_v49.py a partir de patch_autododge_v48.py (une seule fois).
# v49 = v48 (menu identique) + moteur v49 (cerveau Auto Move v3 repare + cerveau v29 de secours dans __VB_DODGE).
# Le bloc base64 (PNG) n'est pas renomme.
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v48.py"), "r", encoding="utf-8").read()


def _ren(t):
    return t.replace("VB48", "VB49").replace("V48", "V49").replace("v48", "v49").replace("vb48", "vb49")


_a = s.index("  var B64 = {\n")
_b = s.index("\n  };\n", _a)
s = _ren(s[:_a]) + s[_a:_b] + _ren(s[_b:])
for _tok in ("VB48", "V48", "v48", "vb48"):
    assert _tok not in s[:_a] and _tok not in s[_b:], _tok
s = s.replace("rep48", "rep49").replace("ANCHOR48", "ANCHOR49")
assert "tale_extract_done_v49" in s and "libflint_v49.js" in s and "engine_v49.js" in s
assert "VB49_TAB_W = 54, VB49_TAB_H = 20" in s and "rep49" in s

s = s.replace("# patch_autododge_v49.py : Velocity Brawl v49 (base v41).\n",
              "# patch_autododge_v49.py : Velocity Brawl v49 (base v41).\n"
              "# v49 : menu v48 inchange ; moteur v49 = cerveau Auto Move v3 repare + cerveau v29 de secours\n"
              "#   (work_automove_v3/brain_v29_fallback.js, __VB_BRAIN_V29) si le cerveau v3 echoue.\n", 1)
open(os.path.join(HERE, "patch_autododge_v49.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v49.py", len(s), "chars")

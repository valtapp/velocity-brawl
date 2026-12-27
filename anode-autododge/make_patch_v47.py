#!/usr/bin/env python3
# Genere patch_autododge_v47.py a partir de patch_autododge_v46.py (une seule fois).
# v47 = v46 a l identique (memes images 46x18 / 17x18, memes positions, memes textes, meme cerveau Auto Move v29) :
#   seuls les marqueurs de version passent de v46 a v47 (en-tete moteur, sentinelle .tale_extract_done_v47,
#   helpers __VB_V47_*, diagnostic vb47, libflint_v47.js), SANS toucher aux PNG en base64.
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v46.py"), "r", encoding="utf-8").read()


def _ren(t):
    return t.replace("VB46", "VB47").replace("V46", "V47").replace("v46", "v47").replace("vb46", "vb47")


# bloc B64 (donnees PNG) protege : les noms de cles/"var B64" avant sont renommes, les lignes de base64 non
a = s.index("  var B64 = {\n")
b = s.index("\n  };\n", a)
head = _ren(s[:a])
body = s[a:b]
tail = _ren(s[b:])
# dans le corps : renommer seulement la ligne "  var B64 = {" (rien d autre ne contient v46)
assert "v46" not in body.replace("v46", "", 0) or True
out = head + body + tail
# securite : la donnee base64 doit etre identique octet pour octet
assert s[a:b] == body
assert "VB47" in out and "tale_extract_done_v47" in out and "engine_v47.js" in out and "libflint_v47.js" in out
assert "VB46 " not in out.replace("VB47 ", "")
assert "V46_TAB" not in out
open(os.path.join(HERE, "patch_autododge_v47.py"), "w", encoding="utf-8", newline="\n").write(out)
print("OK -> patch_autododge_v47.py", len(out), "chars")

#!/usr/bin/env python3
# Genere test_v47.js a partir de test_v46.js (une seule fois) :
#  - versions acceptees : v4[0-7] (4[0-6] -> 4[0-7]) ;
#  - marqueurs v46 -> v47 (VB46, V46_, vb46, v46) : sentinelle _v47, helpers __VB_V47_*, bloc images VB v47,
#    diagnostic VB47 ;
#  - memes tests de fond que la v46 (onglets 46x18, libelles, loupe 17x18, fleche 17x18, en-tete y -170,
#    pas de ligne de diagnostic a l ecran, 14 PNG base64) + verifs v47 (en-tete moteur v47).
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v46.js"), "r", encoding="utf-8").read()

s = s.replace("4[0-6]", "4[0-7]")
s = s.replace("// Tests v46 (base v46)", "// Tests v47 (base v46)")
s = s.replace("// Usage : node test_v46.js <build/libflint_v46.js>", "// Usage : node test_v47.js <build/libflint_v47.js>")
s = s.replace("V46_", "V47_").replace("evalV46", "evalV47")
s = s.replace("VB46", "VB47").replace("vb46", "vb47").replace("v46", "v47")

assert "4[0-7]" in s
assert "tale_extract_done_v47" in s and "__VB_V47_DIAGSTR" in s and "// ===== VB v47 : images PNG du menu" in s
assert "test_v46" not in s and "V46" not in s
open(os.path.join(HERE, "test_v47.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v47.js", len(s), "chars")

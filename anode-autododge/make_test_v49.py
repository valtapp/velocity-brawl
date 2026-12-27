#!/usr/bin/env python3
# Genere test_v49.js a partir de test_v48.js (une seule fois) :
#  - versions acceptees : v4[0-9] (4[0-8] -> 4[0-9]) ;
#  - marqueurs v48 -> v49 (VB48, V48_, vb48, v48) ;
#  - ajoute la section 12 (test_v49_am_section.js) : activation reelle de l Auto Move (fichier + carte du menu),
#    ticks du moteur avec ennemis et murs -> direction finie non nulle, cerveau v3 jamais bloque, repli sans
#    donnees brawler, repli cerveau v29 quand v3 echoue.
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v48.js"), "r", encoding="utf-8").read()
sec = open(os.path.join(HERE, "test_v49_am_section.js"), "r", encoding="utf-8").read()

s = s.replace("4[0-8]", "4[0-9]")
s = s.replace("// Tests v48 (base v48 + menu v48 + Auto Move v3)", "// Tests v49 (base v48 + menu v48 + Auto Move v3 repare + repli v29)")
s = s.replace("// Usage : node test_v48.js <build/libflint_v48.js>", "// Usage : node test_v49.js <build/libflint_v49.js>")
s = s.replace("V48_", "V49_").replace("evalV48", "evalV49")
s = s.replace("VB48", "VB49").replace("vb48", "vb49").replace("v48", "v49")

tail = "console.log('pass=' + pass + ' fail=' + fail);\nprocess.exit(fail ? 1 : 0);\n"
assert s.count(tail) == 1
s = s.replace(tail, sec.rstrip() + "\n\n" + tail, 1)

for need in ["4[0-9]", "evalV49", "v49 : activation reelle", "v49: clic carte Auto Move", "v49: cerveau v3 en exception", "v49: sans donnees brawler"]:
    assert need in s, need
assert "4[0-8]" not in s and "evalV48" not in s
open(os.path.join(HERE, "test_v49.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v49.js", len(s), "chars")

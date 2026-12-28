#!/usr/bin/env python3
# Genere test_v51.js a partir de test_v50.js :
#  - marqueurs v50 -> v51 (menu/sentinelle/helpers v51, evalEngine50 -> evalEngine51) ;
#  - conserve les marqueurs de commentaires "v50 audit" du moteur (audit v49) ;
#  - ajoute la section 14 (test_v51_section.js) : Auto Dodge v51 + Auto Move v4.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v50.js"), "r", encoding="utf-8").read()
sec = open(os.path.join(HERE, "test_v51_section.js"), "r", encoding="utf-8").read()

s = s.replace("// Tests v50 (base v50 + menu v50 + Auto Dodge v50 + Auto Move v3 repare + repli v29 + audit v50)",
              "// Tests v51 (base v51 + menu v50 inchange + Auto Dodge v51 + Auto Move v4 + repli v29 + audit v50)")
s = s.replace("// Usage : node test_v50.js <build/libflint_v50.js>", "// Usage : node test_v51.js <build/libflint_v51.js>")
s = s.replace("evalEngine50", "evalEngine51")
s = s.replace("V50_", "V51_").replace("VB50", "VB51").replace("vb50", "vb51")
s = s.replace("v50", "v51")
# le moteur v51 garde les commentaires "v50 audit : ..." (corrections de l'audit v49)
assert s.count("v51 audit : NaN") == 1, "marqueur losFree audit introuvable"
s = s.replace("v51 audit : NaN", "v50 audit : NaN")

tail = "console.log('pass=' + pass + ' fail=' + fail);\nprocess.exit(fail ? 1 : 0);\n"
assert s.count(tail) == 1
s = s.replace(tail, sec.rstrip() + "\n\n" + tail, 1)

for need in ["evalEngine51", "v51 : Auto Dodge v51", "v51: en-tete moteur v51", "v50 audit : NaN", "convergeCloseMul", "safeMargin: 150", "tale_extract_done_v51"]:
    assert need in s, need
assert "4[0-9]|5[0-9]" in s and "|| true" not in s and "evalEngine50" not in s
open(os.path.join(HERE, "test_v51.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v51.js", len(s), "chars")

#!/usr/bin/env python3
# Genere test_v50.js a partir de test_v49.js (une seule fois) :
#  - marqueurs v49 -> v50 (VB49, V49_, vb49, v49, evalEngine49 -> evalEngine50) ;
#  - ajoute la section 13 (test_v50_audit_section.js) : corrections de l'audit v49.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v49.js"), "r", encoding="utf-8").read()
sec = open(os.path.join(HERE, "test_v50_audit_section.js"), "r", encoding="utf-8").read()

s = s.replace("// Tests v49 (base v49 + menu v49 + Auto Move v3 repare + repli v29)",
              "// Tests v50 (base v49 + menu v49 + Auto Dodge v50 + Auto Move v3 repare + repli v29 + audit v49)")
s = s.replace("// Usage : node test_v49.js <build/libflint_v49.js>", "// Usage : node test_v50.js <build/libflint_v50.js>")
s = s.replace("V49_", "V50_").replace("VB49", "VB50").replace("vb49", "vb50")
s = s.replace("evalEngine49", "evalEngine50")
s = s.replace("v49", "v50")

tail = "console.log('pass=' + pass + ' fail=' + fail);\nprocess.exit(fail ? 1 : 0);\n"
assert s.count(tail) == 1
s = s.replace(tail, sec.rstrip() + "\n\n" + tail, 1)

for need in ["evalEngine50", "v50 : corrections de l'audit v49", "v50 audit: ennemi position NaN", "v50 audit: projectile maxRange 1e12", "v50 audit: wallDist/rayWallHit bornes"]:
    assert need in s, need
assert "4[0-9]|5[0-9]" in s and "|| true" not in s and "evalEngine49" not in s
open(os.path.join(HERE, "test_v50.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v50.js", len(s), "chars")

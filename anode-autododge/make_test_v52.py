#!/usr/bin/env python3
# Genere test_v52.js a partir de test_v51.js :
#  - marqueurs v51 -> v52 (menu/sentinelle/helpers v52, evalEngine51 -> evalEngine52) ;
#  - conserve les marqueurs de commentaires "v50 audit" du moteur (audit v49) ;
#  - adapte la verification de finitude de __VB_DODGE (v52 : volee convergente ou coup recu) ;
#  - ajoute la section 15 (test_v52_section.js) : Auto Dodge v52 (lanceurs, ownStill, Nani) + Auto Move v4.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v51.js"), "r", encoding="utf-8").read()
sec = open(os.path.join(HERE, "test_v52_section.js"), "r", encoding="utf-8").read()

s = s.replace("// Tests v51 (base v51 + menu v51 inchange + Auto Dodge v51 + Auto Move v4 + repli v29 + audit v51)",
              "// Tests v52 (base v52 + menu v51 inchange + Auto Dodge v52 + Auto Move v4 + repli v29 + audit v52)")
s = s.replace("evalEngine51", "evalEngine52")
s = s.replace("engine_v51", "engine_v52").replace("libflint_v51", "libflint_v52").replace("test_v51", "test_v52")
s = s.replace("VB51", "VB52")
s = s.replace("V51", "V52")
s = s.replace("vb51", "vb52")
s = s.replace("v51", "v52")
assert s.count("v50 audit : NaN") == 1, "marqueur losFree audit introuvable"

# v52 : la verification de finitude de __VB_DODGE change (volee convergente ou coup recu -> direction ferme)
_old = """!isFinite(r)) r = __vbMoveOk(move) ? move.ang : undefined;"""
_new = """!isFinite(r)) {') >= 0 && src.indexOf('if (typeof rF === "number" && isFinite(rF)) r = rF;') >= 0 && src.indexOf('} else r = __vbMoveOk(move) ? move.ang : undefined;"""
assert s.count(_old) == 2, ("ancienne verification __VB_DODGE introuvable", s.count(_old))
s = s.replace(_old, _new)

tail = "console.log('pass=' + pass + ' fail=' + fail);\nprocess.exit(fail ? 1 : 0);\n"
assert s.count(tail) == 1
s = s.replace(tail, sec.rstrip() + "\n\n" + tail, 1)

for need in ["evalEngine52", "v52 : Auto Dodge v52", "v52: en-tete moteur v52", "v50 audit : NaN", "convergeCloseMul", "safeMargin: 150", "tale_extract_done_v52", "THROWERS", "ownStill"]:
    assert need in s, need
assert "4[0-9]|5[0-9]" in s and "|| true" not in s and "evalEngine51" not in s
open(os.path.join(HERE, "test_v52.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v52.js", len(s), "chars")

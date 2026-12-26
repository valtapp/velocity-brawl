#!/usr/bin/env python3
# patch_v3.py : reglages Auto Farm + interaction avec l'auto-dodge v2.
#   1) valeurs par defaut Auto Farm : useSuper, useGadget, useHypercharge = true,
#      followTarget = "both" (au lieu de "ally").
#   2) auto-dodge : quand Auto Farm conduit le personnage, ne plus relacher le joystick
#      entre deux esquives (evite les temps morts a l'arret).
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else r"build\libflint_autododge2.js"
DST = sys.argv[2] if len(sys.argv) > 2 else r"build\libflint_v3.js"

with open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="") as f:
    js = f.read()

EOL = "\r\n" if "\r\n" in js else "\n"


def norm(s):
    return s.replace("\r\n", "\n").replace("\n", EOL)


def rep(old, new, label):
    global js
    o = norm(old)
    n = norm(new)
    c = js.count(o)
    if c != 1:
        raise SystemExit("ANCHOR %s: %d fois (attendu 1)" % (label, c))
    js = js.replace(o, n)
    print("OK", label)


# --- 1. defauts Auto Farm (_obj_1216) ---
rep(
"""  _obj_1216.attackEnemies = true;
  _obj_1216.recoverHealth = true;
  _obj_1216.useSuper = false;
  _obj_1216.useGadget = false;
  _obj_1216.useHypercharge = false;
  _obj_1216.queue = _obj_1217;
  _obj_1216.limits = _obj_1219;
  _obj_1216.powerSaving = false;
  _obj_1216.showStats = true;
  _obj_1216.followTarget = "ally";
  _obj_1216.autoSwitch = _obj_1220;""",
"""  _obj_1216.attackEnemies = true;
  _obj_1216.recoverHealth = true;
  _obj_1216.useSuper = true;
  _obj_1216.useGadget = true;
  _obj_1216.useHypercharge = true;
  _obj_1216.queue = _obj_1217;
  _obj_1216.limits = _obj_1219;
  _obj_1216.powerSaving = false;
  _obj_1216.showStats = true;
  _obj_1216.followTarget = "both";
  _obj_1216.autoSwitch = _obj_1220;""",
"defauts Auto Farm")

# --- 2. pas de relachement du joystick quand Auto Farm est actif ---
rep(
"""              const needRelease = l_1_20._c3070 && l_1_20._c999 || l_1_20._c3066 && !l_1_20._c3050 || cfg.requireHold && !l_1_20._c3050 && l_1_20._c999;""",
"""              let __farmActive = false;
              try { __farmActive = !!(typeof BattleMods !== "undefined" && BattleMods && BattleMods._c1229 && BattleMods._c1229._c1294) } catch (_) {}
              const needRelease = !__farmActive && (l_1_20._c3070 && l_1_20._c999 || l_1_20._c3066 && !l_1_20._c3050 || cfg.requireHold && !l_1_20._c3050 && l_1_20._c999);""",
"joystick Auto Farm")

with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(js)
print("OK ->", DST, len(js), "chars")

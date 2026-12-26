#!/usr/bin/env python3
# patch_autododge_v24.py : Velocity Brawl v24 (base v22 : menu, bouton Auto Move, 3 moteurs, config intacts).
# Remplace le bloc moteur par js/engine_v24.js et instrumente le hook Auto Dodge :
#  - compte les appels du hook, note ownOk (_c3060), gate (_c3055 / Config._c55), picked, shouldDodge, direction appliquee ;
#  - appelle globalThis.__VB_DBG_FLUSH__ (journal save/vb_automove_debug.txt, 1 maj/s) ;
#  - force le passage Auto Move : la direction Auto Move est evaluee meme si l'esquive du mod est desactivee.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v22.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v24.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v24.js")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
mark = "// ===== Velocity Brawl v22 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v22 introuvable")
head = js[:i]
def norm(s): return s.replace("\r\n", "\n").replace("\n", EOL)
def rep(old, new, label):
    global head
    o, n = norm(old), norm(new)
    c = head.count(o)
    if c != 1: raise SystemExit("ANCHOR %s: %d fois" % (label, c))
    head = head.replace(o, n); print("OK", label)

# 1. compteur d'appels du hook
rep("""        l_1_25._c3071 = function() {
          const __projs = l_1_20.Projectiles;""",
"""        l_1_25._c3071 = function() {
          globalThis.__VB_HOOKDBG = globalThis.__VB_HOOKDBG || { calls: 0 };
          globalThis.__VB_HOOKDBG.calls = (globalThis.__VB_HOOKDBG.calls || 0) + 1;
          globalThis.__VB_HOOKDBG.applied = null;
          const __projs = l_1_20.Projectiles;""", "hook_calls")

# 1b. journal meme quand le hook sort tot (Auto Move off, 0 projectile)
rep("""          if (_pCnt === 0 && !l_1_20._c999 && l_1_20._c3062 == null && !l_1_20._c3070 && !l_1_20._c3066 && !globalThis.__VB_AUTOMOVE) {
            l_1_20.__lastPCnt = 0;
            l_1_20.__lastPHash = 0;
            l_1_20.__lastPick = undefined;
            return
          }""",
"""          if (_pCnt === 0 && !l_1_20._c999 && l_1_20._c3062 == null && !l_1_20._c3070 && !l_1_20._c3066 && !globalThis.__VB_AUTOMOVE) {
            l_1_20.__lastPCnt = 0;
            l_1_20.__lastPHash = 0;
            l_1_20.__lastPick = undefined;
            if (typeof globalThis.__VB_DBG_FLUSH__ === "function") {
              try { globalThis.__VB_DBG_FLUSH__(l_1_20, null, 0, 0, undefined, undefined); } catch (_) {}
            }
            return
          }""", "flush_early")

# 2. ownOk (_c3060)
rep("""          if (!l_1_25._c3060(ownWrap, dataWrap)) {
            l_1_25._c2987();
            return
          }""",
"""          const __vbOwnOk = l_1_25._c3060(ownWrap, dataWrap);
          if (globalThis.__VB_HOOKDBG) globalThis.__VB_HOOKDBG.ownOk = __vbOwnOk;
          if (!__vbOwnOk) {
            if (typeof globalThis.__VB_DBG_FLUSH__ === "function") {
              try { globalThis.__VB_DBG_FLUSH__(l_1_20, ownPos, ownSpd, ownRad, globalThis.__VB_HOOKDBG ? globalThis.__VB_HOOKDBG.picked : undefined, undefined); } catch (_) {}
            }
            l_1_25._c2987();
            return
          }""", "ownOk")

# 3. gate : _c3055() ou Config._c55 ; note la valeur et le resultat
rep("""          if (l_1_25._c3055() || Config._c55) {""",
"""          const __vbGate = l_1_25._c3055() || Config._c55;
          if (globalThis.__VB_HOOKDBG) globalThis.__VB_HOOKDBG.gate = __vbGate;
          if (__vbGate) {""", "gate")

# 4. picked
rep("""            if (picked != l_1_20._c3062) {
              angleChangedTo = picked;""",
"""            if (globalThis.__VB_HOOKDBG) { globalThis.__VB_HOOKDBG.pCnt = _pCnt; globalThis.__VB_HOOKDBG.picked = picked; }
            if (picked != l_1_20._c3062) {
              angleChangedTo = picked;""", "picked")

# 5. journal : after shouldDodge / targetDir
rep("""          const shouldDodge = !!(holdActive && (l_1_20._c3064 || inReturnDelay)); // v17 : sans cfg.enabled
          const targetDir = shouldDodge ? inReturnDelay ? l_1_20._c3063 : l_1_20._c3062 : undefined;""",
"""          const shouldDodge = !!(holdActive && (l_1_20._c3064 || inReturnDelay)); // v17 : sans cfg.enabled
          const targetDir = shouldDodge ? inReturnDelay ? l_1_20._c3063 : l_1_20._c3062 : undefined;
          if (globalThis.__VB_HOOKDBG) { globalThis.__VB_HOOKDBG.shouldDodge = shouldDodge; globalThis.__VB_HOOKDBG.targetDir = targetDir; }
          if (typeof globalThis.__VB_DBG_FLUSH__ === "function") {
            try { globalThis.__VB_DBG_FLUSH__(l_1_20, ownPos, ownSpd, ownRad, globalThis.__VB_HOOKDBG ? globalThis.__VB_HOOKDBG.picked : undefined, targetDir); } catch (_) {}
          }""", "flush")

# 6. direction appliquee
rep("""            l_1_20._c3059 = now;
            l_1_20._c2984 = moveDeg;
            const slide = l_1_25._c960(moveDeg, ownPos);""",
"""            l_1_20._c3059 = now;
            l_1_20._c2984 = moveDeg;
            if (globalThis.__VB_HOOKDBG) globalThis.__VB_HOOKDBG.applied = moveDeg;
            const slide = l_1_25._c960(moveDeg, ownPos);""", "applied")

eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(head + eng)
print("OK ->", DST, len(head + eng), "chars")

#!/usr/bin/env python3
# fix_audit_v50.py : corrections d'audit appliquees une seule fois a engine_v50.js.
# - supprime la premiere definition morte de __VELOCITY / __VELOCITY_PICK (la seconde, 9 arguments, reste) ;
# - partage un seul cache de lecons entre v3 et v29 (globalThis.__VB_LESSONS_SHARED) : plus d'ecrasement.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(HERE, "engine_v50.js")
s = open(P, "r", encoding="utf-8").read().replace("\r\n", "\n")

# 1. premiere definition morte de __VELOCITY
m1 = "// ===== Velocity (JS) : candidats v20 + affinage fin =====\n"
m2 = "// ===== Velocity (JS) : candidats v20 + affinage fin + Auto Move =====\n"
a = s.find(m1)
b = s.find(m2)
assert a >= 0 and b > a and s.count(m1) == 1 and s.count(m2) == 1
s = s[:a] + s[b:]

# 2. lecons partagees : export apres le module v3, reutilisation dans le module v29
anchor = "    return { filePath: filePath, get: get, reachFor: reachFor, cautionFor: cautionFor, recordHit: recordHit, closeTrade: closeTrade, onDeath: onDeath, onMatchEnd: onMatchEnd, save: save, pending: function () { return dirty; }, reset: reset, reload: reload, all: all };\n  })();\n"
assert s.count(anchor) == 2, s.count(anchor)
i1 = s.find(anchor)
i2 = s.find(anchor, i1 + 1)
shared = "  try { globalThis.__VB_LESSONS_SHARED = lessons; } catch (_) {}\n"
s = s[:i2 + len(anchor)] + shared + s[i2 + len(anchor):]
s = s[:i1 + len(anchor)] + shared + s[i1 + len(anchor):]
j = s.find("  var lessons = (function () {\n")
assert j >= 0 and s.count("  var lessons = (function () {\n") == 2
j = s.find("  var lessons = (function () {\n", j + 1)
inject = "  var lessons = (function () {\n    // v50 audit : un seul cache de lecons partage entre cerveau v3 et repli v29\n    try { if (globalThis.__VB_LESSONS_SHARED && typeof globalThis.__VB_LESSONS_SHARED.reachFor === \"function\") return globalThis.__VB_LESSONS_SHARED; } catch (_) {}\n"
s = s[:j] + inject + s[j + len("  var lessons = (function () {\n"):]

for tok in ["var __VELOCITY = (function () {"]:
    assert s.count(tok) == 1, (tok, s.count(tok))
for tok in ["function __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {"]:
    assert tok not in s, tok
assert s.count("__VB_LESSONS_SHARED") == 5, s.count("__VB_LESSONS_SHARED")
open(P, "w", encoding="utf-8", newline="\n").write(s)
print("OK fix_audit_v50", len(s), "chars")

#!/usr/bin/env python3
# make_engine_v49.py : assemble js/engine_v49.js
#  - base : js/engine_v48.js (moteur de dodge v48, aimbot v26, Auto Dodge, flags/marqueurs) ;
#  - cerveau Auto Move : bloc var __VB_BRAIN remplace par work_automove_v3/brain_v3_adapt.js (v3 repare) ;
#  - v49 : cerveau v29 de la v47 garde en secours (work_automove_v3/brain_v29_fallback.js, var __VB_BRAIN_V29) ;
#    __VB_DODGE valide le plan v3 (ang/goal finis) et bascule sur le cerveau v29 s'il echoue (exception, null ou
#    direction non finie) ; la direction rendue est toujours un nombre fini ou undefined ;
#  - en-tete du moteur de dodge : v48 -> v49.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, "js", "engine_v48.js")
BRAIN = os.path.join(HERE, "work_automove_v3", "brain_v3_adapt.js")
FALLBACK = os.path.join(HERE, "work_automove_v3", "brain_v29_fallback.js")
DST = os.path.join(HERE, "js", "engine_v49.js")

src = open(BASE, "r", encoding="utf-8").read().replace("\r\n", "\n")
brain = open(BRAIN, "r", encoding="utf-8").read().replace("\r\n", "\n")
fallback = open(FALLBACK, "r", encoding="utf-8").read().replace("\r\n", "\n")

old_hdr = "// ===== Velocity Brawl v48 : moteur de dodge"
new_hdr = "// ===== Velocity Brawl v49 : moteur de dodge"
assert src.startswith(old_hdr), src[:80]
out = new_hdr + src[len(old_hdr):]

# 1. cerveau v3 repare
a = out.index("var __VB_BRAIN = (function () {")
b = out.index("globalThis.__VB_BRAIN = __VB_BRAIN;", a)
assert brain.startswith("var __VB_BRAIN = (function () {")
assert brain.rstrip().endswith("})();")
assert "globalThis.__VB_BRAIN = " not in brain
out = out[:a] + brain.rstrip() + "\n\n" + out[b:]

# 2. cerveau v29 de secours, juste apres globalThis.__VB_BRAIN
anchor = "globalThis.__VB_BRAIN = __VB_BRAIN;"
assert out.count(anchor) == 1
assert fallback.startswith("// ===== v49 : cerveau Auto Move v29")
assert fallback.rstrip().endswith("})();")
assert "var __VB_BRAIN_V29 = (function () {" in fallback
assert "globalThis.__VB_BRAIN = " not in fallback
out = out.replace(anchor, anchor + "\n\n" + fallback.rstrip(), 1)

# 3. __VB_DODGE : validation du plan + repli cerveau v29
old_anchor = "var lastMove = null, lastMoveT = 0, lastMoveState = null, lastMoveGrid = null, lastMoveMode = null;\nfunction __VB_DODGE("
assert out.count(old_anchor) == 1
new_anchor = """// v49 : un plan Auto Move est utilisable si sa direction et son but sont des nombres finis.
function __vbMoveOk(m) {
  return !!(m && typeof m.ang === "number" && isFinite(m.ang) && m.goal && typeof m.goal[0] === "number" && typeof m.goal[1] === "number" && isFinite(m.goal[0]) && isFinite(m.goal[1]));
}
var lastMove = null, lastMoveT = 0, lastMoveState = null, lastMoveGrid = null, lastMoveMode = null;
function __VB_DODGE("""
out = out.replace(old_anchor, new_anchor, 1)

old_blk = """  var col = null, move = null;
  try {
    col = __VB_ENG.collectShared(state, scanMod, ownPos, ownRad, cfg);
    // v34 : plan Auto Move recalcule au plus toutes les moveMs (20 Hz par defaut) ; entre deux, dernier plan reutilise.
    // Recalcule immediat si l'etat, la carte ou le mode changent.
    var Tn = Date.now(), gcur = state ? (state._c1012 || null) : null;
    if (lastMove && lastMoveState === state && lastMoveGrid === gcur && lastMoveMode === state.mode && (Tn - lastMoveT) < __VB_TUNE.moveMs) {
      move = lastMove;
    } else {
      move = __VB_BRAIN.plan(state, col, ownPos, ownSpd, ownRad, cfg);
      lastMove = move; lastMoveT = Tn; lastMoveState = state; lastMoveGrid = gcur; lastMoveMode = state ? state.mode : null;
    }
  } catch (err) {
    move = null; lastMove = null;
    try { globalThis.__VB_LAST_ERR = String(err && err.stack ? err.stack : err).substr(0, 200); } catch (_) {}
  }
"""
assert out.count(old_blk) == 1, out.count(old_blk)
new_blk = """  var col = null, move = null;
  // v49 : si le cerveau v3 echoue (exception, plan nul ou direction non finie), on reprend le cerveau v29 de la v47.
  function v29Fallback() {
    try { globalThis.__VB_BRAIN_FALLBACK = (globalThis.__VB_BRAIN_FALLBACK || 0) + 1; } catch (_) {}
    try {
      if (typeof __VB_BRAIN_V29 !== "undefined" && __VB_BRAIN_V29 && typeof __VB_BRAIN_V29.plan === "function") {
        var m29 = __VB_BRAIN_V29.plan(state, col || { items: [], zones: [], enemies: [] }, ownPos, ownSpd, ownRad, cfg);
        if (__vbMoveOk(m29)) return m29;
      }
    } catch (_) {}
    return null;
  }
  try {
    col = __VB_ENG.collectShared(state, scanMod, ownPos, ownRad, cfg);
    // v34 : plan Auto Move recalcule au plus toutes les moveMs (20 Hz par defaut) ; entre deux, dernier plan reutilise.
    // Recalcule immediat si l'etat, la carte ou le mode changent.
    var Tn = Date.now(), gcur = state ? (state._c1012 || null) : null;
    if (lastMove && lastMoveState === state && lastMoveGrid === gcur && lastMoveMode === state.mode && (Tn - lastMoveT) < __VB_TUNE.moveMs) {
      move = lastMove;
    } else {
      try { move = __VB_BRAIN.plan(state, col, ownPos, ownSpd, ownRad, cfg); }
      catch (e3) { move = null; try { globalThis.__VB_LAST_ERR = String(e3 && e3.stack ? e3.stack : e3).substr(0, 200); } catch (_) {} }
      if (!__vbMoveOk(move)) move = v29Fallback();
      lastMove = move; lastMoveT = Tn; lastMoveState = state; lastMoveGrid = gcur; lastMoveMode = state ? state.mode : null;
    }
  } catch (err) {
    move = null; lastMove = null;
    try { globalThis.__VB_LAST_ERR = String(err && err.stack ? err.stack : err).substr(0, 200); } catch (_) {}
    move = v29Fallback();
    if (move) { lastMove = move; lastMoveT = Date.now(); lastMoveState = state; lastMoveGrid = state ? (state._c1012 || null) : null; lastMoveMode = state ? state.mode : null; }
  }
"""
out = out.replace(old_blk, new_blk, 1)

old_ret = """  if (!ad) return move ? move.ang : undefined;
  var r;
  if (e === "velocity") {
    r = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
  } else {
    r = __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
    if (r === undefined) r = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
  }
  if (r === undefined && move) r = move.ang;
  return r;
}"""
assert out.count(old_ret) == 1, out.count(old_ret)
new_ret = """  if (!ad) return __vbMoveOk(move) ? move.ang : undefined;
  var r;
  if (e === "velocity") {
    r = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
  } else {
    r = __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
    if (r === undefined) r = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
  }
  if (r === undefined && move) r = move.ang;
  // v49 : ne jamais rendre une direction non finie (le crochet la traite comme un demi-tour)
  if (typeof r !== "number" || !isFinite(r)) r = __vbMoveOk(move) ? move.ang : undefined;
  return r;
}"""
out = out.replace(old_ret, new_ret, 1)

for need in ["solveLead", "BRAWLERS", "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared", "ownCastDelay", "stickMs", "switchMargin"]:
    assert need in out, ("marqueur aimbot manquant", need)
for need in ["__VB_BRAIN", "__VB_BRAIN_V29", "__vbMoveOk", "__VB_AIM", "__VB_ENGINE", "__VB_DODGE", "__VB_AUTOMOVE", "__VB_AUTO_PATH", "closeTrade", "lastEnemyHp", "findCoverSpot", "findPeekSpot", "hasClearShot", "tileHasBush", "lessons"]:
    assert need in out, ("marqueur cerveau manquant", need)
for need in ["BRAWLS", "TYPE_W", "ownRangeOf", "enemyReachOf", "enemyTypeOf", "__vbOwnRange", "reachFor", "opts.range"]:
    assert need in out, ("marqueur cerveau v3 manquant", need)
for need in ["var i, t;\n    _thrIN = 0", "hasOwnProperty.call(BRAWLS, k)", "var inBox = fcValid", "move = v29Fallback();", "if (!__vbMoveOk(move)) move = v29Fallback();"]:
    assert need in out, ("marqueur v49 manquant", need)
assert out.count("globalThis.__VB_BRAIN = __VB_BRAIN;") == 1
assert "globalThis.__VB_BRAIN_V29" not in out
open(DST, "w", encoding="utf-8", newline="\n").write(out)
print("OK ->", DST, len(out), "chars")

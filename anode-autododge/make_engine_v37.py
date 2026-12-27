#!/usr/bin/env python3
# make_engine_v37.py : assemble js/engine_v37.js
#  - moteur d'esquive : work_autododge/engine_v35.js (moteur ameliore : murs, explosion murale, convergence Nani,
#    zone ennemie adoucie, urgence par temps d'impact, candidats de couloir, hysteresis, simulation sans allocation)
#  - cerveau Auto Move : work_automove/brain_v29_automove.js (remplace le bloc var __VB_BRAIN)
#  - mappings v37 : aimAngle lu aussi dans state._c2984 / state._c2991 (champs reels de l'etat de jeu) ;
#    closeTrade appele aux kills (hpFrac ennemi > 0 -> <= 0) et a la mort du joueur ; drapeaux de buisson
#    absents de l'etat -> tileHasBush reste faux (repli sur le comportement actuel, aucun calcul faux).
import os, re
HERE = os.path.dirname(os.path.abspath(__file__))
DODGE = os.path.join(HERE, "work_autododge", "engine_v35.js")
BRAIN = os.path.join(HERE, "work_automove", "brain_v29_automove.js")
DST = os.path.join(HERE, "js", "engine_v37.js")

def rd(p):
    return open(p, "r", encoding="utf-8").read().replace("\r\n", "\n")

eng = rd(DODGE)
brain = rd(BRAIN)

# 1. en-tete v37
old_hdr = "// ===== Velocity Brawl v35 : moteur de dodge (Anode + Velocity) + Auto Move + AIMBOT + X-RAY (moteur v28 ; passe performance v34 conservee ; v35 : Auto Dodge activable / desactivable par sa carte) ====="
assert eng.startswith(old_hdr), eng[:120]
new_hdr = ("// ===== Velocity Brawl v37 : moteur de dodge (Anode + Velocity) + Auto Move + AIMBOT + X-RAY"
           " (moteur d'esquive work_autododge/engine_v35 : murs, explosion murale, convergence Nani, couloirs,"
           " hysteresis, simulation sans allocation ; cerveau Auto Move work_automove/brain_v29_automove ;"
           " v37 : closeTrade aux kills/morts, aimAngle mappe sur state._c2984) =====")
eng = new_hdr + eng[len(old_hdr):]

# 2. journal : titre v37
old_j = 'L.push("Velocity Brawl v34 - journal Auto Move (1 maj/s) "'
assert eng.count(old_j) == 1
eng = eng.replace(old_j, 'L.push("Velocity Brawl v37 - journal Auto Move (1 maj/s) "')

# 3. cerveau v29 : petites adaptations v37
def rep1(txt, a, b):
    assert txt.count(a) == 1, ("ANCRE", txt.count(a), a[:80])
    return txt.replace(a, b)

# 3a. etat des kills detectes
brain = rep1(brain,
    "  var retreating = false, bandHoldId = null, bandHold = false, lastHpFrac = -1, lastLessonGrid = null;\n",
    "  var retreating = false, bandHoldId = null, bandHold = false, lastHpFrac = -1, lastLessonGrid = null;\n"
    "  // v37 : dernier hpFrac connu de chaque ennemi (detection propre des kills pour lessons.closeTrade)\n"
    "  var lastEnemyHp = {};\n")

# 3b. aimAngle : champs reels de l'etat de jeu (meme angle de visee que l'esquive : _c2984 / _c2991)
brain = rep1(brain,
    '      v = state.aimAngleDeg; if (typeof v === "number" && isFinite(v)) return norm360(v);\n'
    '    } catch (_) {}\n',
    '      v = state.aimAngleDeg; if (typeof v === "number" && isFinite(v)) return norm360(v);\n'
    '      // v37 : champ reel de l etat de jeu (angle de visee du joueur lu par l esquive) ; absent -> repli sur la derniere direction\n'
    '      v = state._c2984; if (typeof v === "number" && isFinite(v)) return norm360(v);\n'
    '      v = state._c2991; if (typeof v === "number" && isFinite(v)) return norm360(v);\n'
    '    } catch (_) {}\n')

# 3c. lecons : kills (hpFrac > 0 -> <= 0) et mort du joueur -> lessons.closeTrade
old_lessons = '''    // ---- 8. lecons par brawler : mises a jour rares, au rythme du plan (pas par image) ----
    try {
      if (lastHpFrac >= 0 && hp < lastHpFrac - 0.02 && nearestV && nearestV.name) {
        if (lessons.recordHit(bkey(nearestV.name), nearestV.d, nearestV.range > 0 ? nearestV.range : 0)) stats.lessonUpdates++;
      }
      if (lastHpFrac > 0.02 && hp <= 0.001 && ownName) lessons.onDeath(ownName);
    } catch (_) {}
'''
new_lessons = '''    // ---- 8. lecons par brawler : mises a jour rares, au rythme du plan (pas par image) ----
    try {
      if (lastHpFrac >= 0 && hp < lastHpFrac - 0.02 && nearestV && nearestV.name) {
        if (lessons.recordHit(bkey(nearestV.name), nearestV.d, nearestV.range > 0 ? nearestV.range : 0)) stats.lessonUpdates++;
      }
      // v37 : kills detectes proprement (hpFrac d un ennemi visible passe de > 0 a <= 0 entre deux plans) -> bilan d echange
      var tookDmg = lastHpFrac >= 0 && hp < lastHpFrac - 0.02;
      for (i = 0; i < vis.length; i++) {
        var ek = vis[i];
        if (!ek) continue;
        var ekId = ek.id != null ? String(ek.id) : ("e" + i);
        var ekHp = ek.hpFrac, ekPrev = lastEnemyHp[ekId];
        if (typeof ekHp === "number" && ekHp >= 0) {
          var ekName = ek.name || ek.brawler || (ekPrev && ekPrev.name) || "";
          var ekDist = Math.hypot(ek.x - ox, ek.y - oy);
          var ekRange = ek.range > 0 ? ek.range : ((ekPrev && ekPrev.range) || 0);
          if (ekPrev && ekPrev.hpFrac > 0 && ekHp <= 0 && ekName) {
            lessons.closeTrade(bkey(ekName), { kill: true, died: false,
              underRange: ekRange > 0 && ekDist <= ekRange + 120,
              tooClose: ekDist < 320 || (ekRange > 0 && ekDist < ekRange * 0.5),
              damageTaken: tookDmg });
            stats.lessonUpdates++;
            delete lastEnemyHp[ekId];
            continue;
          }
          lastEnemyHp[ekId] = { hpFrac: ekHp, name: ekName, range: ekRange, t: now };
        }
      }
      for (var ekKey in lastEnemyHp) { if (now - lastEnemyHp[ekKey].t > 12000) delete lastEnemyHp[ekKey]; }
      // v37 : propre mort -> bilan de l echange avec l ennemi le plus proche, puis memoire de deces du brawler joue
      if (lastHpFrac > 0.02 && hp <= 0.001) {
        if (nearestV && nearestV.name) {
          var nRange = nearestV.range > 0 ? nearestV.range : 0;
          lessons.closeTrade(bkey(nearestV.name), { kill: false, died: true,
            underRange: nRange > 0 && nearestV.d <= nRange + 120,
            tooClose: nearestV.d < 320 || (nRange > 0 && nearestV.d < nRange * 0.5),
            damageTaken: true });
          stats.lessonUpdates++;
        }
        if (ownName) lessons.onDeath(ownName);
        lastEnemyHp = {};
      }
    } catch (_) {}
'''
brain = rep1(brain, old_lessons, new_lessons)

# 3d. reset : vide aussi lastEnemyHp
brain = rep1(brain,
    "      retreating = false; bandHoldId = null; bandHold = false; lastHpFrac = -1; lastLessonGrid = null;\n",
    "      retreating = false; bandHoldId = null; bandHold = false; lastHpFrac = -1; lastLessonGrid = null; lastEnemyHp = {};\n")

# 4. remplacement du bloc cerveau (du var __VB_BRAIN jusqu'a la fin du fichier)
marker = "var __VB_BRAIN = (function () {"
assert eng.count(marker) == 1
i = eng.index(marker)
tail = '''globalThis.__VB_BRAIN = __VB_BRAIN;
try { globalThis.__VB_TEST.BRAIN = __VB_BRAIN; } catch (_) {}
'''
assert brain.rstrip("\n").endswith("})();")
out = eng[:i] + "// ===== Velocity Brawl v28 : Auto Move \"BRF\" (__VB_BRAIN) =====\n" + brain.rstrip("\n") + "\n\n" + tail
assert "closeTrade" in out and "lastEnemyHp" in out and "findCoverSpot" in out and "vb_automove_lessons.json" in out
assert out.count("var __VB_BRAIN = (function () {") == 1
assert "lastEnemyHp = {};" in out
open(DST, "w", encoding="utf-8", newline="\n").write(out)
print("OK ->", DST, len(out), "chars", out.count("\n"), "lignes")

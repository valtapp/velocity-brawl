# -*- coding: utf-8 -*-
# mk_move24.py : js/move_v23.js -> js/move_v24.js
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
s = io.open(os.path.join(HERE, "..", "js", "move_v23.js"), encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCHOR", s.count(a), a[:70])
    s = s.replace(a, b)

# a. en-tete
i = s.index("var __VB_MOVE = (function () {")
s = """// ===== Auto Move v24 : deplacement automatique (direction desiree + candidats pour l'esquive) =====
// Base v23 + correctifs Valt (retour jeu v23 "aucun changement, ne garde pas la distance") :
//  1. portees lues au plus juste : portee du brawler joue (donnees du jeu ou tir joueur observe), portee de
//     chaque ennemi (donnees de l'ennemi ou tir ennemi observe) ; portee ennemie inconnue -> marge de securite
//     plus grande (cible 88 % de notre portee, bande 78-92 %) au lieu de supposer 1200 px ;
//  2. jamais avancer vers l'ennemi pour attaquer : recul prioritaire des que l'ennemi est sous la bande
//     (y compris ennemi bas en vie), suppression de la regle "agresser l'ennemi bas" ;
//  3. direction toujours definie (jamais nulle / NaN) ; journal de debug (__VB_ENG.debugText).
""" + s[i:]

# b. DEFAULTS
rep("""    bandLo: 0.70, bandHi: 0.80
  };""", """    bandLo: 0.70, bandHi: 0.80,
    safeHi: 0.88        // cible quand la portee de l'ennemi est inconnue (88 % de notre portee)
  };""")

# c. ownRangeOf : tir joueur observe avant les champs "own"
old = s[s.index("  function ownRangeOf(state) {"):s.index("  function hpFracOf(state) {")]
new = """  function ownRangeOf(state) {
    var src = "defaut";
    var out = 0;
    try {
      // v24 : portee deduite de nos propres tirs (maxRange du projectile) : donnee reelle du brawler joue
      if (typeof state.__vbOwnRange === "number" && state.__vbOwnRange > 0 && isFinite(state.__vbOwnRange)) {
        out = state.__vbOwnRange; src = "tir joueur (maxRange)";
      }
      if (!out) {
        var names = ["ownRange", "attackRange", "brawlerRange", "rangeMax", "range"];
        var c = [state.ownRange, state.attackRange, state.brawlerRange, state.rangeMax, state.range];
        for (var i = 0; i < c.length; i++) if (typeof c[i] === "number" && c[i] > 0 && isFinite(c[i])) { out = c[i]; src = "state." + names[i]; break; }
      }
      if (!out) {
        var ow = state.own;
        if (ow && typeof ow === "object") {
          var ow2 = [ow.range, ow.attackRange, ow.rangeMax];
          for (var j = 0; j < ow2.length; j++) if (typeof ow2[j] === "number" && ow2[j] > 0 && isFinite(ow2[j])) { out = ow2[j]; src = "state.own"; break; }
        }
      }
    } catch (_) {}
    try { state.__vbOwnSrc = src; } catch (_) {}
    if (!out) out = opts.range;
    return out;
  }
"""
s = s.replace(old, new, 1)

# d. calcul de orng avant known + portee inconnue plus prudente
rep("""    // ---- 1. memoire des ennemis : position + heure + vitesse estimee (vieillit avec le temps)
    var seen = {};""", """    // ---- 0. portee du brawler joue (avant la mémoire ennemie : sert aux portees inconnues)
    var orng = ownRangeOf(state);
    // ---- 1. memoire des ennemis : position + heure + vitesse estimee (vieillit avec le temps)
    var seen = {};""")

rep("""      var margin = m.tank ? opts.tankMargin : (m.melee ? opts.meleeMargin : opts.rangeMargin);
      var rng = (m.range > 0 ? m.range : (m.melee ? 300 : 1200)) + margin;""",
"""      var margin = m.tank ? opts.tankMargin : (m.melee ? opts.meleeMargin : opts.rangeMargin);
      // v24 : portee ennemie inconnue -> on ne suppose plus 1200 px : marge de securite proportionnelle a NOTRE portee
      var unkR = m.melee ? 300 : (m.tank ? 700 : orng * opts.safeHi);
      var rng = (m.range > 0 ? m.range : unkR) + margin;""")

rep("""    // ---- 2. brawler joue : portee, classe, vie, rechargement, mode
    var orng = ownRangeOf(state);
    var cls = """, """    // ---- 2. brawler joue : classe, vie, rechargement, mode
    var cls = """)

# e. wantDist / bandOf
old = s[s.index("    function wantDist(t) {"):s.index("    function combatGoal(t) {")]
new = """    function wantDist(t) {
      var w;
      var known = t.range > 0;
      if (t.tank) {
        // Tank / shotgun : toujours tenu a distance, jamais sous 75 % de notre portee
        w = Math.max(t.rng + 100, 0.75 * orng);
      } else if (cls === "long") {
        // cible : 75 % de notre portee ; si l'ennemi porte plus loin (portee connue) : hors de sa portee + 100
        w = known ? Math.max(0.75 * orng, t.rng + 100) : opts.safeHi * orng;
      } else if (cls === "melee") w = Math.max(bandLo, t.br + ownRad + 60);
      else {
        // courte portee : zone 45-65 % ; portee ennemie inconnue -> haut de la zone
        w = known ? Math.max(bandLo, Math.min(bandHi, t.rng + 80)) : bandHi;
      }
      // v24 : plus de regle "agresser l'ennemi bas" (on n'avance jamais vers l'ennemi pour attaquer)
      return w;
    }
    // Bornes de la bande de combat autour de l'ennemi : [bLo, bHi].
    function bandOf(t, want) {
      if (t.tank) return [want - 30, want + 120];
      if (cls === "long") {
        if (t.range > 0) {
          if (want <= 0.78 * orng + 1) return [0.70 * orng, Math.max(0.80 * orng, want + 90)];
          return [want - 30, want + 120];
        }
        // portee ennemie inconnue : bande de securite 78-92 % de notre portee
        return [Math.max(0.70 * orng, want - 100), Math.max(want + 90, 0.92 * orng)];
      }
      if (cls === "melee") return [Math.max(ownRad + 40, want - 40), want + 80];
      if (t.range > 0) return [Math.max(bandLo - 40, want - 40), want + 80];
      return [want - 40, want + 60];
    }
"""
s = s.replace(old, new, 1)

# f. recul prioritaire : aussi pour l'ennemi bas ; lifeRule sans lowEnemy
rep("""    // v23 : le repli s'applique dans tous les cas (sauf regle de vie deja prioritaire) :
    // ennemi connu plus proche que la borne basse -> reculer
    var lifeRule = (hp > 0 && hp < opts.veryLowHp) || (hp > 0 && hp < opts.lowHp && !lowEnemy) || !!lowEnemy;
    if (!lifeRule && tgt && tgt !== lowEnemy) {
      var tbd = bandOf(tgt, wantDist(tgt));
      var td = Math.hypot(ox - tgt.x, oy - tgt.y);
      if (td < tbd[0]) goal = combatGoal(tgt);
    }""",
"""    // v24 : le repli s'applique a tous les ennemis (ennemi bas compris) des que l'ennemi est sous la borne basse :
    // on n'avance JAMAIS vers l'ennemi pour attaquer
    var lifeRule = (hp > 0 && hp < opts.veryLowHp) || (hp > 0 && hp < opts.lowHp && !lowEnemy);
    if (!lifeRule && tgt) {
      var tbd = bandOf(tgt, wantDist(tgt));
      var td = Math.hypot(ox - tgt.x, oy - tgt.y);
      if (td < tbd[0]) goal = combatGoal(tgt);
    }""")

# g. direction jamais nulle
rep("""    var ang = Math.atan2(goal[1] - oy, goal[0] - ox) * R2D;
    // coin / blocage""", """    var ang = Math.atan2(goal[1] - oy, goal[0] - ox) * R2D;
    if (!isFinite(ang)) ang = tgt ? Math.atan2(oy - tgt.y, ox - tgt.x) * R2D : ((now / 100) % 360);
    if (!isFinite(ang)) ang = 0;
    // coin / blocage""")

rep("""    ang = norm360(freeAngle(state, hz, ox, oy, ownRad, step, ang, 18));""",
"""    ang = norm360(freeAngle(state, hz, ox, oy, ownRad, step, ang, 18));
    if (!isFinite(ang)) { ang = tgt ? norm360(Math.atan2(oy - tgt.y, ox - tgt.x) * R2D) : 0; }""")

# h. retour du plan : details pour le journal de debug
rep("""    return { ang: ang, goal: goal, weight: opts.weight, cands: cands, mode: mode, cls: cls, known: known.length,
      near: near, hazards: hz.length };""",
"""    var dbgT = tgt ? { id: tgt.id, d: tgt.d, range: tgt.range, want: wantDist(tgt), band: bandOf(tgt, wantDist(tgt)) } : null;
    return { ang: ang, goal: goal, weight: opts.weight, cands: cands, mode: mode, cls: cls, known: known.length,
      near: near, hazards: hz.length, orng: orng, orngSrc: state.__vbOwnSrc || "defaut", dbgT: dbgT };""")

DST = os.path.join(HERE, "..", "js", "move_v24.js")
io.open(DST, "w", encoding="utf-8", newline="\n").write(s)
print("OK ->", DST, len(s), "chars")

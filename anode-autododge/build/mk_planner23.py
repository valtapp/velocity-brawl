# -*- coding: utf-8 -*-
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(HERE, "..", "js", "planner_v22.js")
dst = os.path.join(HERE, "..", "js", "planner_v23.js")
s = io.open(src, encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert a in s, "introuvable: " + a[:80]
    s = s.replace(a, b, n)

# a. en-tete
old_head = s[:s.index("var __VB_PLAN = (function () {")]
new_head = u"""// ===== Planificateur commun v23 : score degats attendus + Auto Move (but, candidats, penalite de proximite) =====
// Base v22 inchangee : sans objet "move", le score et les candidats sont identiques a v22.
// Avec "move" :
//  - penalite de rapprochement au but : weight x (distance restante - distance actuelle), toujours < un impact ;
//  - v23 : penalite de proximite "near" ([{x,y,r,pen}]) : pour chaque ennemi connu, si l'arrivee est plus proche
//    que r, degats attendus += pen x (r - distance)^2 / r (barriere douce, pen 500) : le planificateur ne
//    colle jamais a l'ennemi, meme quand le but ou le mode pousse vers lui.
"""
s = new_head + s[len(old_head):]

# b. simulate : penalite de proximite (near) avec le meme point d'arrivee que le but
rep("""    if (move && move.goal) {
      var mvT = wall ? wall - 1 : maxT - 1;
      if (mvT < 0) mvT = 0;
      var ex = ownX + vx * mvT, ey = ownY + vy * mvT;
      var g0 = Math.hypot(ownX - move.goal[0], ownY - move.goal[1]);
      var g1 = Math.hypot(ex - move.goal[0], ey - move.goal[1]);
      var wgt = move.weight > 0 ? move.weight : 0.15;
      dmg += wgt * (g1 - g0);
    }""",
"""    if (move) {
      var mvT = wall ? wall - 1 : maxT - 1;
      if (mvT < 0) mvT = 0;
      var ex = ownX + vx * mvT, ey = ownY + vy * mvT;
      if (move.goal) {
        var g0 = Math.hypot(ownX - move.goal[0], ownY - move.goal[1]);
        var g1 = Math.hypot(ex - move.goal[0], ey - move.goal[1]);
        var wgt = move.weight > 0 ? move.weight : 0.15;
        dmg += wgt * (g1 - g0);
      }
      // v23 : penalite de proximite (bande de distance) appliquee dans tous les cas
      if (move.near) {
        for (var ni = 0; ni < move.near.length; ni++) {
          var NR = move.near[ni];
          var dn = Math.hypot(ex - NR.x, ey - NR.y);
          if (dn < NR.r) { var sf = NR.r - dn; dmg += (NR.pen > 0 ? NR.pen : 500) * sf * sf / NR.r; }
        }
      }
    }""")

io.open(dst, "w", encoding="utf-8", newline="\n").write(s)
print("planner_v23.js:", len(s), "chars")

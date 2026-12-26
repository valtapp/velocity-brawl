# -*- coding: utf-8 -*-
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(HERE, "..", "js", "move_v22.js")
dst = os.path.join(HERE, "..", "js", "move_v23.js")
s = io.open(src, encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert a in s, "introuvable: " + a[:90]
    s = s.replace(a, b, n)

# a. en-tete
old_head = s[:s.index("var __VB_MOVE = (function () {")]
new_head = u"""// ===== Auto Move v23 : deplacement automatique (direction desiree + candidats pour l'esquive) =====
// Base v22 + correctifs Valt :
//  1. dangers du decor (trains fixes ou mobiles, objets a collision qui font des degats) : lus dans les donnees
//     de la carte / du monde (__VB_ENG.collectHazards), trajectoire prevue si vitesse / trajet exposes ;
//     jamais s'y diriger (freeAngle evite leurs zones), but jamais dans un danger, ecartement si proche ;
//  2. distance de combat : bande 70-80 % de la portee (cible 75 %), orbite a rayon 1.04 x cible (ne coupe pas
//     vers l'ennemi), recul franc sous la bande, approche au-dessus, penalite de proximite "near" dans le
//     planificateur (tous modes), pour ne jamais finir colle a un ennemi qui approche.
"""
s = new_head + s[len(old_head):]

# b. freeAngle : verification des dangers du decor (position prevue tick par tick)
rep("""  function freeAngle(state, ox, oy, orad, step, ang, ticks) {
    var offs = [0, 20, -20, 40, -40, 60, -60, 90, -90, 120, -120, 150, -150, 180];
    for (var i = 0; i < offs.length; i++) {
      var a = ang + offs[i];
      if (wallFree(state, ox, oy, orad, step, a, ticks)) return a;
    }
    return ang + 180;
  }""",
"""  // Vrai si la trajectoire ne rencontre aucun danger du decor (position actuelle ou prevue au tick t).
  function hazardFree(hz, ox, oy, orad, step, ang, ticks) {
    if (!hz || !hz.length) return true;
    var ux = Math.cos(ang * D2R), uy = Math.sin(ang * D2R);
    for (var t = 1; t <= ticks; t++) {
      var px = ox + ux * step * t, py = oy + uy * step * t;
      for (var i = 0; i < hz.length; i++) {
        var H = hz[i];
        var ts = t * E.TICK;
        if (H.ttl > 0 && ts > H.ttl) continue;
        var hx = H.x + H.vx * ts, hy = H.y + H.vy * ts;
        if (Math.hypot(px - hx, py - hy) < H.r + orad + 60) return false;
      }
    }
    return true;
  }
  function freeAngle(state, hz, ox, oy, orad, step, ang, ticks) {
    var offs = [0, 20, -20, 40, -40, 60, -60, 90, -90, 120, -120, 150, -150, 180];
    for (var i = 0; i < offs.length; i++) {
      var a = ang + offs[i];
      if (wallFree(state, ox, oy, orad, step, a, ticks) && hazardFree(hz, ox, oy, orad, step, a, ticks)) return a;
    }
    return ang + 180;
  }""")

# c. dangers du decor lus une fois par plan
rep("""    var mode = normMode(state);
    var center = mapCenterOf(state);""",
"""    var mode = normMode(state);
    var center = mapCenterOf(state);
    var hz = [];
    try { hz = E.collectHazards(state) || []; } catch (_) { hz = []; }""")

# d. bande de distance : wantDist + combatGoal (retrait franc, orbite sans couper, approche)
rep("""    function wantDist(t) {
      var w;
      if (t.tank) w = t.rng + 100; // Tank / shotgun : toujours tenu a distance, meme sans tir
      else if (cls === "long") w = Math.max(bandLo, t.rng + 80);
      else if (cls === "melee") w = Math.max(bandLo, t.br + ownRad + 60);
      else w = Math.max(bandLo, Math.min(bandHi, t.rng + 80));
      // ennemi bas : agresser (se rapprocher pour finir)
      if (t === lowEnemy) w = Math.max(ownRad + 100, Math.min(w, orng * 0.5, t.rng + 80));
      return w;
    }
    function combatGoal(t) {
      var want = wantDist(t);
      var dx = ox - t.x, dy = oy - t.y, d = Math.hypot(dx, dy) || 1;
      // hors de la bande : approche ou recul droit ; dans la bande : orbite + strafe perpendiculaire
      if (d > want * 1.08 || d < want * 0.92) return [t.x + dx / d * want, t.y + dy / d * want];
      var a = Math.atan2(dy, dx) + orbitDir * 0.55;
      return [t.x + Math.cos(a) * want, t.y + Math.sin(a) * want];
    }""",
"""    function wantDist(t) {
      var w;
      if (t.tank) w = t.rng + 100; // Tank / shotgun : toujours tenu a distance, meme sans tir
      else if (cls === "long") w = Math.max(0.75 * orng, t.rng + 100); // cible : milieu de la bande 70-80 %
      else if (cls === "melee") w = Math.max(bandLo, t.br + ownRad + 60);
      else w = Math.max(bandLo, Math.min(bandHi, t.rng + 80));
      // ennemi bas : agresser (se rapprocher pour finir)
      if (t === lowEnemy) w = Math.max(ownRad + 100, Math.min(w, orng * 0.5, t.rng + 80));
      return w;
    }
    // Bornes de la bande de combat autour de l'ennemi : [bLo, bHi].
    function bandOf(t, want) {
      if (t === lowEnemy) return [Math.max(ownRad + 60, want - 40), want + 80];
      if (t.tank) return [want - 30, want + 120];
      if (cls === "long") {
        if (want <= 0.78 * orng + 1) return [0.70 * orng, Math.max(0.78 * orng, want + 90)];
        return [want - 30, want + 120];
      }
      if (cls === "melee") return [Math.max(ownRad + 40, want - 40), want + 80];
      return [Math.max(bandLo - 40, want - 40), want + 80];
    }
    function combatGoal(t) {
      var want = wantDist(t);
      var bd = bandOf(t, want);
      var dx = ox - t.x, dy = oy - t.y, d = Math.hypot(dx, dy) || 1;
      // trop pres : recul franc (jamais vers l'ennemi)
      if (d < bd[0]) return [t.x + dx / d * (bd[1] + 120), t.y + dy / d * (bd[1] + 120)];
      // trop loin : approche jusqu'a la cible
      if (d > bd[1]) return [t.x + dx / d * want, t.y + dy / d * want];
      // dans la bande : orbite + strafe perpendiculaire, rayon 1.04 x cible (la corde ne coupe pas vers l'ennemi)
      var a = Math.atan2(dy, dx) + orbitDir * 0.45;
      return [t.x + Math.cos(a) * want * 1.04, t.y + Math.sin(a) * want * 1.04];
    }""")

# e. liste "near" (penalite de proximite) apres combatGoal
rep("""    function awayPoint(dist) {""",
"""    // v23 : penalite de proximite pour le planificateur (tous modes, visibles ou memorises)
    var near = [];
    for (i = 0; i < known.length; i++) {
      var NK = known[i];
      var nw = wantDist(NK);
      var nbd = bandOf(NK, nw);
      // barriere douce : R = borne basse de la bande + 100 px (le planificateur reste au-dessus)
      var nr = nbd[0] + 100;
      if (NK === lowEnemy) nr = nw + 60;
      near.push({ x: NK.x, y: NK.y, r: nr, pen: 500 });
    }
    function awayPoint(dist) {""")

# f. fuite : eviter aussi les dangers du decor
rep("""        if (!wallFree(state, ox, oy, ownRad, step, a, 18)) score -= 100000;
        if (!wallFree(state, nx, ny, ownRad, step, a, 6)) score -= 1000;""",
"""        if (!wallFree(state, ox, oy, ownRad, step, a, 18)) score -= 100000;
        if (!wallFree(state, nx, ny, ownRad, step, a, 6)) score -= 1000;
        if (!hazardFree(hz, ox, oy, ownRad, step, a, 18)) score -= 200000;
        if (!hazardFree(hz, nx, ny, ownRad, step, a, 6)) score -= 2000;""")

# f2. heist : defense du cote de notre coffre (a distance de l'ennemi qui approche)
rep("""      if (def && tgt) goal = combatGoal(tgt);""",
"""      if (def && tgt) {
        goal = combatGoal(tgt);
        if (ownSafe) {
          var uxs = ownSafe[0] - tgt.x, uys = ownSafe[1] - tgt.y, uls = Math.hypot(uxs, uys) || 1;
          goal = [tgt.x + uxs / uls * wantDist(tgt), tgt.y + uys / uls * wantDist(tgt)];
        }
      }""")

# g. but jamais dans un danger du decor + direction avec dangers
rep("""    // ---- 5. direction vers le but, sans mur ; bloqué dans un coin -> changement d'angle
    var ang = Math.atan2(goal[1] - oy, goal[0] - ox) * R2D;""",
"""    // ---- 4b. jamais de but dans un danger du decor (objet fixe) : on sort le but de la zone
    if (hz.length) {
      for (i = 0; i < hz.length; i++) {
        var HK = hz[i];
        if (HK.moving) continue;
        if (Math.hypot(goal[0] - HK.x, goal[1] - HK.y) < HK.r + 120) {
          var hax = ox - HK.x, hay = oy - HK.y, hal = Math.hypot(hax, hay) || 1;
          goal = [HK.x + hax / hal * (HK.r + 240), HK.y + hay / hal * (HK.r + 240)];
        }
      }
    }
    // ---- 5. direction vers le but, sans mur ni danger du decor ; bloqué dans un coin -> changement d'angle
    var ang = Math.atan2(goal[1] - oy, goal[0] - ox) * R2D;""")
rep("""    ang = norm360(freeAngle(state, ox, oy, ownRad, step, ang, 18));""",
    """    ang = norm360(freeAngle(state, hz, ox, oy, ownRad, step, ang, 18));""")

# f3. recul prioritaire : ennemi connu plus proche que la borne basse de la bande (tous modes)
rep("""    // ---- 4b. jamais de but dans un danger du decor (objet fixe) : on sort le but de la zone""",
"""    // v23 : le repli s'applique dans tous les cas (sauf regle de vie deja prioritaire) :
    // ennemi connu plus proche que la borne basse -> reculer
    var lifeRule = (hp > 0 && hp < opts.veryLowHp) || (hp > 0 && hp < opts.lowHp && !lowEnemy) || !!lowEnemy;
    if (!lifeRule && tgt && tgt !== lowEnemy) {
      var tbd = bandOf(tgt, wantDist(tgt));
      var td = Math.hypot(ox - tgt.x, oy - tgt.y);
      if (td < tbd[0]) goal = combatGoal(tgt);
    }
    // ---- 4b. jamais de but dans un danger du decor (objet fixe) : on sort le but de la zone""")

# h. objet move : penalite de proximite + nombre de dangers
rep("""    return { ang: ang, goal: goal, weight: opts.weight, cands: cands, mode: mode, cls: cls, known: known.length };""",
    """    return { ang: ang, goal: goal, weight: opts.weight, cands: cands, mode: mode, cls: cls, known: known.length,
      near: near, hazards: hz.length };""")

io.open(dst, "w", encoding="utf-8", newline="\n").write(s)
print("move_v23.js:", len(s), "chars")

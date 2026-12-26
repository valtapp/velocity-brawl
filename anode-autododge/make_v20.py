import os
HERE = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(HERE, "js", "engine_v19.js")
dst = os.path.join(HERE, "js", "engine_v20.js")
planner = os.path.join(HERE, "js", "planner_v20.js")
s = open(src, encoding="utf-8").read().replace("\r\n", "\n")
P = open(planner, encoding="utf-8").read().replace("\r\n", "\n")

# A. en-tete
old_head = s[:s.index("var __VB_ENG = (function () {")]
new_head = """// ===== Velocity Brawl v20 : moteur de dodge (Anode natif + Velocity JS) =====
// Base v19 + precision sur les volees en eventail (Pam et equivalents) :
//  1. detection des volees : meme tireur, spawn ~60 ms, vitesses proches, eventail -> axe + ouverture ;
//  2. directions candidates ajoutees : perpendiculaires a l'axe, sorties par les bords, passage entre les projectiles, fuite ;
//  3. affinage fin a 1.5/2 deg autour des meilleures directions, avec rayon joueur + rayon projectile ;
//  4. score : zero impact d'abord, puis nombre d'impacts, duree dans le cone, marge ;
//  5. cout mesure : budget < 0.3 ms par appel (trajectoires pre-calculees, duree limitee a la fin des menaces) ;
//  6. memes menaces qu'en v19 (collectAll inchange), profite a Anode (32 routes candidates), Velocity et les deux.
"""
s = new_head + s[len(old_head):]

# B. detection des volees dans collectAll
anchor = "    out.items = items;\n    return out;\n  }"
assert anchor in s
fans_code = """    // v20 : detection des volees en eventail
    out.fans = [];
    var usedF = {};
    for (var fa = 0; fa < items.length; fa++) {
      if (usedF[fa]) continue;
      var A0 = items[fa];
      if (A0.homing) continue;
      var grp = [fa];
      for (var fb = fa + 1; fb < items.length; fb++) {
        if (usedF[fb]) continue;
        var B0 = items[fb];
        if (B0.homing) continue;
        if (A0.owner != null && B0.owner != null && A0.owner !== B0.owner) continue;
        if (Math.abs(A0.speed - B0.speed) > 0.15 * Math.max(A0.speed, B0.speed)) continue;
        if (B0.spawn && A0.spawn && Math.abs(A0.spawn - B0.spawn) > 60) continue;
        grp.push(fb);
      }
      if (grp.length < 3) continue;
      var h0 = A0.heading, rmin = 1e9, rmax = -1e9, ss = 0, sc = 0;
      for (var gi = 0; gi < grp.length; gi++) {
        var G = items[grp[gi]];
        var rel = Math.atan2(Math.sin(G.heading - h0), Math.cos(G.heading - h0));
        if (rel < rmin) rmin = rel;
        if (rel > rmax) rmax = rel;
        ss += Math.sin(G.heading); sc += Math.cos(G.heading);
      }
      var span = (rmax - rmin) * R2D;
      if (span < 8 || span > 160) continue; // pas un eventail
      var axisRad = Math.atan2(ss, sc);
      var axp = A0.src && A0.src._c3011 ? A0.src._c3011 : [A0.x, A0.y];
      var rangeF = 0;
      for (var g2 = 0; g2 < grp.length; g2++) {
        var G2 = items[grp[g2]];
        usedF[grp[g2]] = 1;
        var rf = Math.hypot(G2.x - axp[0], G2.y - axp[1]) + G2.rem;
        if (rf > rangeF) rangeF = rf;
      }
      out.fans.push({
        axis: axisRad * R2D, cx: Math.cos(axisRad), cy: Math.sin(axisRad),
        half: (rmax - rmin) / 2 + 2.5 * D2R, ax: axp[0], ay: axp[1],
        range: rangeF, count: grp.length, span: span
      });
    }
    out.items = items;
    return out;
  }"""
s = s.replace(anchor, fans_code, 1)

# D. tampon des routes Anode (32 x 288)
s = s.replace("routeBuf = Memory.alloc(288);", "routeBuf = Memory.alloc(32 * 288);", 1)

# C. Anode : 32 routes candidates
a1 = "      // Route candidate : tout droit dans la direction de reference.\n"
a2 = "      var rx = api.resX(eng), ry = api.resY(eng);\n"
i1 = s.index(a1); i2 = s.index(a2)
anode_routes = """      // v20 : 32 directions candidates (eventail, perpendiculaires, affinage fin)
      var refAng = state._c2984 != null ? state._c2984 : (state._c2991 != null ? state._c2991 : 0);
      var scored = __VB_PLAN.bestDirs(col, state._c1012, ownPos[0], ownPos[1], ownRad, speedTick, refAng, cfg, 32);
      if (!scored.length) return undefined;
      var nc = 0;
      for (var di = 0; di < scored.length && nc < 32; di++) {
        var rr = scored[di].a * D2R, ux = Math.cos(rr), uy = Math.sin(rr);
        r64[0] = 0;
        r64[1] = ownPos[0] + ux * speedTick * H;
        r64[2] = ownPos[1] + uy * speedTick * H;
        r64[3] = 0;
        r64[4] = 1;
        r64[5] = ownPos[0];
        r64[6] = ownPos[1];
        r64[7] = ux * speedTick;
        r64[8] = uy * speedTick;
        r64[9] = H;
        for (var z2 = 10; z2 < 36; z2++) r64[z2] = 0;
        routeBuf.add(nc * 288).writeByteArray(rU8);
        nc++;
      }
      if (api.plan(eng, routeBuf, nc, 1) !== 0 || !api.hasResult(eng)) return undefined;
"""
s = s[:i1] + anode_routes + s[i2:]

# E. Velocity v20 : remplace l'ancien bloc Velocity par planificateur + Velocity
b1 = "// ===== Velocity (JS) : 21 directions, simulation tick par tick, murs, zones, ennemis =====\n"
b2 = "// Dispatch : Anode d'abord ; Velocity prend le relais dans TOUS les modes si Anode ne donne rien.\n"
i1 = s.index(b1); i2 = s.index(b2)
s = s[:i1] + P + s[i2:]

# F. test hooks
s = s.replace("globalThis.__VB_TEST = { ANODE: __ANODE, VELOCITY: __VELOCITY, ENG: __VB_ENG, DODGE: __VB_DODGE };",
              "globalThis.__VB_TEST = { ANODE: __ANODE, VELOCITY: __VELOCITY, ENG: __VB_ENG, PLAN: __VB_PLAN, DODGE: __VB_DODGE };", 1)

open(dst, "w", encoding="utf-8", newline="\n").write(s)
print("engine_v20.js:", len(s), "chars")

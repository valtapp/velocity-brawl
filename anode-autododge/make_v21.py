import os
HERE = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(HERE, "js", "engine_v20.js")
dst = os.path.join(HERE, "js", "engine_v21.js")
planner = os.path.join(HERE, "js", "planner_v21.js")
s = open(src, encoding="utf-8").read().replace("\r\n", "\n")
P = open(planner, encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert a in s, "introuvable: " + a[:70]
    s = s.replace(a, b, n)

# A. en-tete
old_head = s[:s.index("var __VB_ENG = (function () {")]
new_head = """// ===== Velocity Brawl v21 : moteur de dodge (Anode natif + Velocity JS) =====
// Base v20 + score par degats attendus :
//  1. roquette de Brock : projectile direct (menace principale) + zone d'explosion plus large au point de chute (duree courte) ;
//  2. super pluie de roquettes : chaque roquette arrive a son tick, les degats attendus s'additionnent (sortir de la zone, ne pas entrer dans la suivante) ;
//  3. zones au sol : dps faible par tick (1 s dans une zone < 1 impact direct), tete chercheuse x1.3, mur = enorme ;
//  4. choix de direction = degats attendus minimaux (Velocity + tri des 32 routes Anode), reste v20 inchange.
"""
s = new_head + s[len(old_head):]

# 1. degats du projectile
rep("""      // marge de securite proportionnelle a la vitesse du tir et au pas
      var margin = Math.max(8, Math.min(70, 0.03 * p.speed + 0.6 * speedTick));
      raw.push({""",
"""      // marge de securite proportionnelle a la vitesse du tir et au pas
      var margin = Math.max(8, Math.min(70, 0.03 * p.speed + 0.6 * speedTick));
      var dd = (p.damage > 0 && isFinite(p.damage)) ? p.damage : 1000; // degats d'un impact direct
      raw.push({""")
rep("spawn: num(p._c2932, 0), dmg: p.damage > 0 ? p.damage : 1000",
    "spawn: num(p._c2932, 0), dmg: dd")

# 2. zones : dps (degats par tick)
rep("""    function addZone(zx, zy, rr, t0, t1, kind) {
      if (out.zones.length >= MAXZ) return;
      if (t0 < 1) t0 = 1;
      if (t1 >= H) t1 = H;
      if (t1 < t0) return;
      out.zones.push({ x: zx, y: zy, r: rr, t0: t0, t1: t1, kind: kind });
    }""",
"""    function addZone(zx, zy, rr, t0, t1, kind, dps) {
      if (out.zones.length >= MAXZ) return;
      if (t0 < 1) t0 = 1;
      if (t1 >= H) t1 = H;
      if (t1 < t0) return;
      out.zones.push({ x: zx, y: zy, r: rr, t0: t0, t1: t1, kind: kind, dps: dps > 0 ? dps : 0 });
    }""")
rep("""        // lobe / tir explosif : vraie zone a la fin de la trajectoire
        var zr = Math.max(L.zoneR, L.baseRad);
        var zt1 = Math.min(H, L.arrival + 5 + L.persistTicks);
        addZone(L.ix, L.iy, zr, L.arrival - 1, zt1, "impact");""",
"""        // lobe / roquette : explosion a la fin de la trajectoire, plus large que le projectile
        var zr = Math.max(L.zoneR, L.baseRad * 1.5);
        var zt1 = Math.min(H, L.arrival + 5 + L.persistTicks);
        addZone(L.ix, L.iy, zr, L.arrival - 1, zt1, "impact", L.dmg * 0.025);""")
rep("""        addZone(L.ix, L.iy, L.baseRad + 10, L.arrival, L.arrival + 4, "homing");""",
"""        addZone(L.ix, L.iy, L.baseRad + 10, L.arrival, L.arrival + 4, "homing", L.dmg * 0.03);""")
rep("""        addZone(L.ix, L.iy, Math.max(L.zoneR, L.baseRad), L.arrival, Math.min(H, L.arrival + L.persistTicks), "persistent");""",
"""        addZone(L.ix, L.iy, Math.max(L.zoneR, L.baseRad), L.arrival, Math.min(H, L.arrival + L.persistTicks), "persistent", L.dmg * 0.02);""")
# 2b. zone d'explosion "blast" au passage pres du joueur (roquette directe de Brock)
rep("""      if (L.persistTicks > 0 && L.zoneR > 0) {
        addZone(L.ix, L.iy, Math.max(L.zoneR, L.baseRad), L.arrival, Math.min(H, L.arrival + L.persistTicks), "persistent", L.dmg * 0.02);
      }
    }""",
"""      if (L.persistTicks > 0 && L.zoneR > 0) {
        addZone(L.ix, L.iy, Math.max(L.zoneR, L.baseRad), L.arrival, Math.min(H, L.arrival + L.persistTicks), "persistent", L.dmg * 0.02);
      }
      // roquette / tir explosif : explosion aussi au point de passage pres du joueur (impact sur lui ou a cote)
      if (L.zoneR > 0 && !L.homing && L.rem > 0) {
        var zrB = Math.max(L.zoneR, L.baseRad * 1.5);
        var rlx = ox - L.x, rly = oy - L.y;
        var alB = rlx * L.cx + rly * L.sy;
        if (alB < 0) alB = 0;
        if (alB > L.rem) alB = L.rem;
        var bx = L.x + L.cx * alB, by = L.y + L.sy * alB;
        if (Math.hypot(bx - ox, by - oy) <= zrB + orad) {
          var bt = L.pre + Math.ceil(alB / L.speedTick);
          // pas de doublon si l'explosion de fin de trajectoire est deja au meme endroit au meme moment
          if (Math.hypot(bx - L.ix, by - L.iy) > 5 || Math.abs(bt - L.arrival) > 1) {
            addZone(bx, by, zrB, bt - 1, Math.min(H, bt + 5), "blast", L.dmg * 0.025);
          }
        }
      }
    }""")

rep("""        addZone(Px, Py, convR, tArr, tArr + 8, "converge");""",
"""        addZone(Px, Py, convR, tArr, tArr + 8, "converge", A.dmg * 0.15);""")
rep("""        addZone(ex, ey, en.r, 1, H, "enemy");""",
"""        addZone(ex, ey, en.r, 1, H, "enemy", 1e6);""")

# 3. remplace le planificateur + Velocity par la version v21
b1 = "// ===== Planificateur commun v20 : score (impact, cone, marge) + candidats + affinage =====\n"
b2 = "// Dispatch : Anode d'abord ; Velocity prend le relais dans TOUS les modes si Anode ne donne rien.\n"
i1 = s.index(b1); i2 = s.index(b2)
s = s[:i1] + P + s[i2:]

open(dst, "w", encoding="utf-8", newline="\n").write(s)
print("engine_v21.js:", len(s), "chars")

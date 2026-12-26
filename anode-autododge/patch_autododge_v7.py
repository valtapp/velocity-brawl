#!/usr/bin/env python3
# patch_autododge_v7.py : adaptation par brawler + reglages (s'applique sur libflint_v6.js).
# S'appuie sur la table BRAWLERS du script de reference autododge_v24_fixed_v3.js
# (nom, vitesse du tir, rayon, plombs/spread, cone, indirect, dash, melee).
# Comme le mod ne donne pas le nom de l'ennemi, le profil est deduit du projectile :
#   - correspondance vitesse + rayon avec la table BRAWLERS ;
#   - ou detection d'une volee (plusieurs projectiles lances au meme moment) => multi-plombs.
# Chaque profil regle la marge de securite ajoutee au rayon (rayon perso + rayon balle + marge) :
#   multi-plombs (spread >= 4) : 18 ; multi 2-3 : 12 ; indirect (lanceur) : 18 ;
#   sniper rapide (>= 3900) : 12 ; connu normal : 10 ; inconnu : 10.
# Autres changements :
#   - classement : a securite egale (marge >= 30), la plus grande marge passe avant la
#     longueur de route (evite les routes qui s'arretent contre un mur) ;
#   - decision plus rapide : _c3073 = 20 ms (au lieu de 35), _c3074 = 35 ms (au lieu de 55).
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else r"build\libflint_v6.js"
DST = sys.argv[2] if len(sys.argv) > 2 else r"build\libflint_v7.js"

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


# --- 1. Table des profils brawler + fonction de choix, inserees avant __v6Build ---
PROFILES = r'''        const __v7Brawlers = [
          ["SHELLY", 3100, 30, 5, 1],
          ["NITA", 2718, 40, 0, 0],
          ["COLT", 4000, 18, 6, 0],
          ["BULL", 2853, 36, 5, 0],
          ["BROCK", 2700, 60, 0, 0],
          ["EL PRIMO", 3261, 40, 0, 0],
          ["BARLEY", 1750, 60, 0, 1],
          ["POCO", 2500, 44, 3, 0],
          ["ROSA", 5000, 40, 0, 0],
          ["JESSIE", 2870, 28, 0, 0],
          ["DYNAMIKE", 1900, 56, 0, 1],
          ["TICK", 3200, 58, 0, 1],
          ["8-BIT", 4500, 20, 6, 0],
          ["RICO", 3478, 18, 5, 0],
          ["DARRYL", 4000, 30, 5, 0],
          ["PENNY", 3400, 24, 0, 0],
          ["CARL", 3000, 32, 0, 0],
          ["JACKY", 5000, 36, 0, 0],
          ["GUS", 3600, 28, 0, 0],
          ["BO", 2800, 36, 3, 0],
          ["EMZ", 2200, 58, 0, 0],
          ["STU", 3300, 28, 0, 0],
          ["PIPER", 4000, 34, 0, 0],
          ["PAM", 4130, 26, 9, 0],
          ["FRANK", 5000, 36, 0, 0],
          ["BIBI", 5000, 42, 0, 0],
          ["BEA", 3255, 30, 0, 0],
          ["NANI", 4000, 28, 3, 0],
          ["EDGAR", 3500, 32, 0, 0],
          ["GRIFF", 4000, 20, 9, 0],
          ["GROM", 1750, 60, 0, 1],
          ["BONNIE", 3800, 28, 3, 0],
          ["GALE", 3000, 30, 5, 0],
          ["COLETTE", 4000, 26, 0, 0],
          ["BELLE", 4000, 36, 0, 0],
          ["ASH", 5000, 42, 0, 0],
          ["LOLA", 4000, 28, 0, 0],
          ["SAM", 3800, 36, 0, 0],
          ["MANDY", 4200, 38, 0, 0],
          ["MAISIE", 1750, 56, 0, 0],
          ["HANK", 3000, 48, 0, 0],
          ["PEARL", 4200, 36, 0, 0],
          ["LARRY & LAWRIE", 3500, 26, 2, 0],
          ["ANGELO", 4500, 32, 0, 0],
          ["BERRY", 3500, 30, 0, 0],
          ["SHADE", 3500, 34, 0, 0],
          ["MEEPLE", 3500, 28, 0, 0],
          ["TRUNK", 3800, 36, 0, 0],
          ["BOLT", 1800, 44, 0, 1],
          ["MORTIS", 3261, 32, 0, 0],
          ["TARA", 3152, 32, 3, 0],
          ["GENE", 3200, 30, 3, 0],
          ["MAX", 4000, 22, 4, 0],
          ["MR. P", 3000, 36, 0, 0],
          ["SPROUT", 1700, 58, 0, 1],
          ["BYRON", 4000, 34, 0, 0],
          ["SQUEAK", 4000, 52, 0, 1],
          ["LOU", 4000, 30, 0, 0],
          ["RUFFS", 3800, 36, 0, 0],
          ["BUZZ", 4000, 32, 0, 0],
          ["FANG", 4500, 32, 0, 0],
          ["EVE", 3400, 32, 0, 0],
          ["JANET", 3500, 32, 0, 0],
          ["OTIS", 3650, 30, 0, 0],
          ["BUSTER", 5000, 38, 0, 0],
          ["GRAY", 3300, 32, 0, 0],
          ["R-T", 3804, 32, 0, 0],
          ["WILLOW", 3800, 30, 0, 0],
          ["DOUG", 4000, 38, 0, 0],
          ["CHUCK", 3500, 32, 0, 0],
          ["CHARLIE", 3300, 30, 0, 0],
          ["MICO", 4200, 32, 0, 0],
          ["MELODIE", 3800, 28, 0, 0],
          ["LILY", 4200, 30, 0, 0],
          ["CLANCY", 3000, 32, 0, 0],
          ["MOE", 3500, 32, 0, 0],
          ["JUJU", 3500, 32, 0, 0],
          ["OLLIE", 3000, 32, 0, 0],
          ["LUMI", 3500, 32, 0, 0],
          ["FINX", 3800, 32, 0, 0],
          ["JAE-YONG", 4000, 32, 0, 0],
          ["ALLI", 3800, 30, 0, 0],
          ["MINA", 2800, 35, 3, 0],
          ["ZIGGY", 3500, 30, 0, 0],
          ["GIGI", 3700, 30, 0, 0],
          ["GLOWY", 3500, 30, 0, 0],
          ["NAJIA", 3500, 30, 0, 0],
          ["DAMIAN", 3500, 34, 0, 0],
          ["STARR NOVA", 3500, 30, 0, 0],
          ["WENDY", 3500, 30, 0, 0],
          ["COSMO", 3500, 30, 0, 0],
          ["VINCE", 3500, 30, 0, 0],
          ["SPIKE", 2174, 52, 0, 1],
          ["CROW", 3261, 42, 0, 0],
          ["LEON", 3500, 28, 4, 0],
          ["SANDY", 3500, 36, 3, 0],
          ["AMBER", 3500, 28, 0, 0],
          ["MEG", 3100, 38, 3, 0],
          ["SURGE", 3500, 30, 0, 0],
          ["CHESTER", 4000, 32, 0, 0],
          ["CORDELIUS", 3800, 32, 0, 0],
          ["KIT", 3800, 30, 0, 0],
          ["DRACO", 3800, 36, 0, 0],
          ["KENJI", 2800, 40, 0, 0],
          ["PIERCE", 4500, 32, 0, 0],
          ["NORI", 3500, 30, 0, 0],
          ["KAZE", 4000, 32, 0, 0],
          ["SIRIUS", 4000, 32, 0, 0],
          ["BUZZ LIGHTYEAR", 4000, 32, 0, 0],
          ["BILLIE", 3500, 34, 0, 0],
          ["GLOWBERT", 3500, 30, 0, 0],
          ["MOTH", 3500, 30, 0, 0],
          ["CLEO", 3500, 30, 0, 0],
          ["ARLO", 3500, 30, 0, 0],
          ["SPECTRA", 3500, 30, 0, 0]
        ];

        function __v7Profile(speed, rad, multi) {
          let best = null,
            bestErr = 1e9;
          for (let i = 0; i < __v7Brawlers.length; i++) {
            const b = __v7Brawlers[i];
            const ds = Math.abs(speed - b[1]) / b[1];
            const dr = Math.abs(rad - b[2]);
            if (ds > .12 || dr > 12) continue;
            const err = ds + dr / 12;
            if (err < bestErr) {
              bestErr = err;
              best = b
            }
          }
          let name = "?",
            spread = 0,
            indirect = 0;
          if (best) {
            name = best[0];
            spread = best[3];
            indirect = best[4]
          }
          let margin = 0;
          if (multi && spread >= 4) margin = 8;
          else if (multi && spread >= 2) margin = 6;
          else if (multi) margin = 6;
          else if (indirect) margin = 6;
          else if (speed >= 3900) margin = 4;
          return {
            name: name,
            margin: margin,
            multi: multi,
            spread: spread,
            indirect: indirect
          }
        }
'''
rep("""        function __v6WallDist(pos, dx, dy, maxD) {""",
    PROFILES + """
        function __v6WallDist(pos, dx, dy, maxD) {""", "table profils brawler")

# --- 2. __v6Build : detecter une volee (multi-plombs) et appliquer la marge du profil ---
rep("""          list.sort(function(a, b) {
            return a.tti - b.tti
          });
          if (list.length > 12) list.length = 12;
          return list
        }""",
"""          for (let i = 0; i < list.length; i++) {
            const a = list[i];
            let multi = false;
            for (let j = 0; j < list.length; j++) {
              const b = list[j];
              if (i === j) continue;
              if (Math.abs(a.spawnMs - b.spawnMs) < 160 && Math.abs(a.spd - b.spd) <= .1 * Math.max(a.spd, b.spd)) {
                multi = true;
                break
              }
            }
            const prof = __v7Profile(a.spd, a.rad0, multi);
            a.r += prof.margin;
            a.profile = prof
          }
          list.sort(function(a, b) {
            return a.tti - b.tti
          });
          if (list.length > 12) list.length = 12;
          return list
        }""", "volee + marge profil")

# champs supplementaires dans les entrees de menace
rep("""            list.push({
              sx: sx,
              sy: sy,
              ex: ex,
              ey: ey,
              r: r,
              lastTick: lastTick,
              tti: preTicks + Math.max(0, d - r) / Math.max(1, p.speed) / DT
            })""",
"""            list.push({
              sx: sx,
              sy: sy,
              ex: ex,
              ey: ey,
              r: r,
              lastTick: lastTick,
              tti: preTicks + Math.max(0, d - r) / Math.max(1, p.speed) / DT,
              spd: p.speed,
              rad0: p._c2047 || 0,
              spawnMs: p._c2932 || 0
            })""", "champs menace")

# marge aussi dans __v6Eval ? non : r est deja majore. Le test "d <= 0" utilise r.
# --- 3. Classement : securite, puis marge, puis longueur (au lieu de longueur avant marge) ---
rep("""            if (safeA !== safeB) return safeA;
            if (safeA && a.len !== b.len) return a.len < b.len;
            if (a.minClear !== b.minClear) return a.minClear > b.minClear;
            if (a.distinct !== b.distinct) return a.distinct < b.distinct;
            return a.dmgTicks < b.dmgTicks
          }""",
"""            if (safeA !== safeB) return safeA;
            if (a.minClear !== b.minClear) return a.minClear > b.minClear;
            if (safeA && a.len !== b.len) return a.len < b.len;
            if (a.distinct !== b.distinct) return a.distinct < b.distinct;
            return a.dmgTicks < b.dmgTicks
          }""", "classement marge avant longueur")

# --- 4. Info de debug sur le dernier choix (profil + marge) ---
rep("""          if (best1.firstHit === __v6NO_HIT) {
            __v6State.sig = null;""",
"""          __v6State.last = {
            profile: list[0].profile ? list[0].profile.name : "?",
            margin: list[0].profile ? list[0].profile.margin : 0,
            multi: list[0].profile ? list[0].profile.multi : false
          };
          if (best1.firstHit === __v6NO_HIT) {
            __v6State.sig = null;""", "debug profil")

# --- 5. Temps de reaction ---
rep("""          l_1_20._c3073 = 35;
          l_1_20._c3074 = Math.min(55, 231 / Math.max(1, ownSpd) * 1e3);""",
"""          l_1_20._c3073 = 20;
          l_1_20._c3074 = Math.min(35, 231 / Math.max(1, ownSpd) * 1e3);""", "temps de reaction")

with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(js)
print("OK ->", DST, len(js), "chars")

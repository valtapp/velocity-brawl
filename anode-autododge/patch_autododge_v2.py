#!/usr/bin/env python3
# patch_autododge_v2.py : ameliore le choix de direction de l'auto-dodge (sans toucher au menu).
#   1) evalue toujours les 36 directions (pas de 10 deg) en plus des directions de base,
#      et ajoute +-10 deg autour des angles d'evitement des projectiles "PreciseDodge".
#   2) verifie les murs et les bords de la carte sur plusieurs points du trajet
#      (au lieu de 2 points) et penalise une direction qui fonce dans un mur.
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else r"build\libflint_rebranded.js"
DST = sys.argv[2] if len(sys.argv) > 2 else r"build\libflint_autododge2.js"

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


OLD_WALL = """        function __isAngleWallBlocked(pos, cosA, sinA) {
          const grid = l_1_20._c1012;
          if (!grid) return false;
          const tx1 = Math.floor((pos[0] + cosA * 170) / 300);
          const ty1 = Math.floor((pos[1] + sinA * 170) / 300);
          const c1 = grid[tx1];
          if (c1 && c1[ty1] && c1[ty1]._c3033) return true;
          const tx2 = Math.floor((pos[0] + cosA * 290) / 300);
          const ty2 = Math.floor((pos[1] + sinA * 290) / 300);
          const c2 = grid[tx2];
          return !!(c2 && c2[ty2] && c2[ty2]._c3033)
        }"""

NEW_WALL = """        function __isAngleWallBlocked(pos, cosA, sinA) {
          const grid = l_1_20._c1012;
          if (!grid) return false;
          const b = grid.__bounds;
          const maxX = ((b && b.w ? b.w : 80) * 300) - 30;
          const maxY = ((b && b.h ? b.h : 80) * 300) - 30;
          for (let d = 100; d <= 520; d += 60) {
            const x = pos[0] + cosA * d;
            const y = pos[1] + sinA * d;
            if (x < 30 || y < 30 || x > maxX || y > maxY) return true;
            const tx = Math.floor(x / 300);
            const ty = Math.floor(y / 300);
            const c = grid[tx];
            if (c && c[ty] && c[ty]._c3033) return true;
          }
          return false
        }"""

OLD_HEAD = """          let maxDmg = Math.max(dmgRange[0], dmgRange[1]);
          if (maxDmg === 1e4) maxDmg = Infinity;
          let preciseList = null;
          for (let i = 0; i < threats.length; i++) {
            const t = threats[i];
            if (t && t._c3043 && t._c3043.PreciseDodge) {
              if (!preciseList) preciseList = [];
              preciseList.push(t)
            }
          }
          let angles = extraAngles;
          let hasFull36 = false;
          if (!preciseList) {
            hasFull36 = true
          } else {
            const set = new Set(extraAngles);
            for (let i = 0; i < preciseList.length; i++) {
              const pr = preciseList[i];
              const off = 180 * Math.acos(Math.min(1, Math.max(0, ownSpd / pr.speed))) / Math.PI;
              set.add((pr._c2353 + off) % 360);
              set.add((pr._c2353 - off + 360) % 360)
            }
            angles = [...set]
          }
          const probe = __probeReusable;
          probe._c3022 = curPos;
          probe._c3023 = ownRad;
          probe._c3036 = ownSpd;
          probe._c3039 = accel;
          let bestAngle = null,
            bestDmg = Infinity,
            bestWall = true,
            bestDiff = Infinity;
          const len = hasFull36 ? angles.length + 36 : angles.length;
          for (let i = 0; i < len; i++) {
            let ang, c, s, tAng;
            if (i < angles.length) {
              ang = angles[i];
              const rad = ang * __DEG2RAD;
              c = Math.cos(rad);
              s = Math.sin(rad);
              tAng = Math.atan2(s, c)
            } else {
              const k = i - angles.length;
              ang = __ANGLES_36[k];
              c = __COS_36[k];
              s = __SIN_36[k];
              tAng = __ATAN2_36[k]
            }
            if (l_1_23._c2888(ang, l_1_20._c2991) > maxAng) continue;
            probe._c3037 = c;
            probe._c3038 = s;
            const rawDmg = l_1_25._c3044(probe, threats);
            const effDmg = rawDmg - 1;
            if (effDmg < minDmg || effDmg > maxDmg) continue;
            const wallHit = __isAngleWallBlocked(curPos, c, s);
            const diff = l_1_23._c2888(ang, refAngle);
            if (rawDmg < bestDmg || rawDmg === bestDmg && wallHit !== bestWall && !wallHit || rawDmg === bestDmg && wallHit === bestWall && diff < bestDiff) {
              bestAngle = ang;
              bestDmg = rawDmg;
              bestWall = wallHit;
              bestDiff = diff
            }
          }
          return bestAngle !== null ? {
            "_c2353": bestAngle,
            damage: bestDmg
          } : undefined"""

NEW_HEAD = """          let maxDmg = Math.max(dmgRange[0], dmgRange[1]);
          if (maxDmg === 1e4) maxDmg = Infinity;
          // Candidats : directions de base + 36 directions (pas de 10 deg) + voisins
          // (+-10 deg) des angles d'evitement des projectiles "PreciseDodge".
          const cand = [];
          const seen = new Set();
          const addAng = function(a) {
            a = ((a % 360) + 360) % 360;
            const key = Math.round(a) % 360;
            if (seen.has(key)) return;
            seen.add(key);
            cand.push(a)
          };
          if (Array.isArray(extraAngles)) {
            for (let i = 0; i < extraAngles.length; i++) addAng(extraAngles[i])
          }
          for (let k = 0; k < 36; k++) addAng(__ANGLES_36[k]);
          const fineOff = threats.length <= 6;
          for (let i = 0; i < threats.length; i++) {
            const pr = threats[i];
            if (!pr || !pr._c3043 || !pr._c3043.PreciseDodge || !(pr.speed > 0)) continue;
            const off = 180 * Math.acos(Math.min(1, Math.max(0, ownSpd / pr.speed))) / Math.PI;
            addAng(pr._c2353 + off);
            addAng(pr._c2353 - off);
            if (fineOff) {
              addAng(pr._c2353 + off + 10);
              addAng(pr._c2353 + off - 10);
              addAng(pr._c2353 - off + 10);
              addAng(pr._c2353 - off - 10)
            }
          }
          const probe = __probeReusable;
          probe._c3022 = curPos;
          probe._c3023 = ownRad;
          probe._c3036 = ownSpd;
          probe._c3039 = accel;
          const WALL_COST = 200;
          let bestAngle = null,
            bestDmg = Infinity,
            bestScore = Infinity,
            bestWall = true,
            bestDiff = Infinity;
          for (let i = 0; i < cand.length; i++) {
            const ang = cand[i];
            const rad = ang * __DEG2RAD;
            const c = Math.cos(rad);
            const s = Math.sin(rad);
            if (l_1_23._c2888(ang, l_1_20._c2991) > maxAng) continue;
            probe._c3037 = c;
            probe._c3038 = s;
            const rawDmg = l_1_25._c3044(probe, threats);
            const effDmg = rawDmg - 1;
            if (effDmg < minDmg || effDmg > maxDmg) continue;
            const wallHit = __isAngleWallBlocked(curPos, c, s);
            const score = rawDmg + (wallHit ? WALL_COST : 0);
            const diff = l_1_23._c2888(ang, refAngle);
            if (score < bestScore ||
              Math.abs(score - bestScore) < 1e-9 && (wallHit !== bestWall && !wallHit || wallHit === bestWall && diff < bestDiff)) {
              bestAngle = ang;
              bestDmg = rawDmg;
              bestScore = score;
              bestWall = wallHit;
              bestDiff = diff
            }
          }
          return bestAngle !== null ? {
            "_c2353": bestAngle,
            damage: bestDmg
          } : undefined"""

rep(OLD_WALL, NEW_WALL, "verif murs")
rep(OLD_HEAD, NEW_HEAD, "choix direction _c3046")

with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(js)
print("OK ->", DST, len(js), "chars")

#!/usr/bin/env python3
# patch_autododge_v4.py : auto-dodge plus fin (s'applique sur libflint_v3.js).
#   1) grille de 72 directions (pas de 5 deg) + +-5 deg autour des directions de base,
#      + angles perpendiculaires aux tirs (+-90 deg) + angles PreciseDodge (+-5/+-10).
#   2) balayage fin (+-2.5 deg) autour des 8 meilleures directions en degats.
#   3) marge de securite : simulation fine (pas d'environ 12 unites) du trajet de chaque
#      projectile et du personnage, avec le vrai rayon (rayon perso + rayon balle).
#   4) entre deux directions qui prennent les memes degats, on choisit la plus grande
#      marge, puis le mouvement le plus perpendiculaire au tir, puis le plus proche
#      de la direction de reference. Les murs restent penalises.
#   5) on esquive aussi quand les degats prevus sont egaux a l'arret mais que la marge
#      de securite est meilleure (sortie de rafale / tir serre).
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else r"build\libflint_v3.js"
DST = sys.argv[2] if len(sys.argv) > 2 else r"build\libflint_v4.js"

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


NEW_FUNCS = r'''        function __isBetterDir(a, b) {
          if (a.dmg !== b.dmg) return a.dmg < b.dmg;
          if (a.wall !== b.wall) return !a.wall;
          if (Math.abs(a.clear - b.clear) > 2) return a.clear > b.clear;
          if (Math.abs(a.perp - b.perp) > .08) return a.perp > b.perp;
          return a.diff < b.diff
        }
        l_1_25._c3080 = function(req, threats, nowTs) {
          const arr = Array.isArray(threats) ? threats : Object.values(threats || {});
          const ownRad = req._c3023 || 0;
          const ownSpd = req._c3036 || 0;
          const cCos = req._c3037,
            cSin = req._c3038,
            accel = req._c3039;
          const addedMs = req.addedMs !== undefined ? req.addedMs : 0;
          const now = (nowTs !== undefined ? nowTs : Date.now()) + addedMs;
          const hasMove = ownSpd > 0 && cCos != null && cSin != null && Number.isFinite(cCos) && Number.isFinite(cSin);
          const maxRotDeg = accel != null && accel !== 10 ? l_1_25._c3040(accel) : 0;
          const maxRotRad = maxRotDeg * __DEG2RAD;
          const targetAng = hasMove ? Math.atan2(cSin, cCos) : 0;
          const startAngle = (l_1_20._c2984 != null ? l_1_20._c2984 : 0) * __DEG2RAD;
          const horizon = hasMove ? Math.min(1.4, 650 / ownSpd) : .8;
          let minClear = 999;
          for (let i = 0; i < arr.length; i++) {
            const p = arr[i];
            if (!p || !(p.speed > 0)) continue;
            const pElapsedMs = now - p._c2932;
            let preSec = (p._c3007 - pElapsedMs) * .001;
            if (!(preSec > 0)) preSec = 0;
            const pElapsedS = Math.max(0, pElapsedMs - p._c3007) * .001;
            const pDist = p.speed * pElapsedS;
            const remRange = p.maxRange - pDist;
            if (!(remRange > 0)) continue;
            const hitRad = ownRad + (p._c2047 || 0);
            const pRad = p._c2353 * __DEG2RAD;
            const pdx = Math.cos(pRad),
              pdy = Math.sin(pRad);
            const px0 = p._c3011[0] + pdx * pDist;
            const py0 = p._c3011[1] + pdy * pDist;
            let flyT = remRange / p.speed;
            if (p._c3016 != null && Number.isFinite(p._c3016)) flyT = Math.min(flyT, Math.max(0, p._c3016 - pElapsedS));
            const T = Math.min(horizon, preSec + flyT);
            if (!(T > 0)) continue;
            const dt = Math.max(.004, Math.min(.03, 12 / (p.speed + ownSpd)));
            let ox = req._c3022[0],
              oy = req._c3022[1];
            let curAng = startAngle;
            let steps = Math.ceil(T / dt);
            if (steps > 260) steps = 260;
            const sdt = T / steps;
            for (let s = 0; s <= steps; s++) {
              const t = s * sdt;
              const projT = t - preSec;
              const px = projT > 0 ? px0 + pdx * p.speed * projT : px0;
              const py = projT > 0 ? py0 + pdy * p.speed * projT : py0;
              const dx = px - ox,
                dy = py - oy;
              const clr = Math.sqrt(dx * dx + dy * dy) - hitRad;
              if (clr < minClear) minClear = clr;
              if (s === steps) break;
              if (hasMove) {
                if (maxRotRad > 0 && curAng !== targetAng) {
                  let diff = targetAng - curAng;
                  while (diff > Math.PI) diff -= __TWO_PI;
                  while (diff < -Math.PI) diff += __TWO_PI;
                  const stepRot = maxRotRad * sdt;
                  if (Math.abs(diff) <= stepRot) curAng = targetAng;
                  else curAng += diff > 0 ? stepRot : -stepRot
                }
                ox += Math.cos(curAng) * ownSpd * sdt;
                oy += Math.sin(curAng) * ownSpd * sdt
              }
            }
          }
          return minClear
        };
        l_1_25._c3046 = function(req, threats, extraAngles, refAngle) {
          const curPos = req._c3022;
          const ownRad = req._c3023;
          const ownSpd = req._c3036;
          const accel = req._c3039;
          const maxAng = l_1_22._c3002.maxAngle;
          const dmgRange = l_1_22._c3002.damage;
          const minDmg = Math.min(dmgRange[0], dmgRange[1]);
          let maxDmg = Math.max(dmgRange[0], dmgRange[1]);
          if (maxDmg === 1e4) maxDmg = Infinity;
          const arr = Array.isArray(threats) ? threats : Object.values(threats || {});
          const cand = [];
          const seen = new Set();
          const addAng = function(a) {
            a = ((a % 360) + 360) % 360;
            const key = Math.round(a * 2) % 720;
            if (seen.has(key)) return;
            seen.add(key);
            cand.push(a)
          };
          const baseDirs = Array.isArray(extraAngles) ? extraAngles : [];
          for (let i = 0; i < baseDirs.length; i++) addAng(baseDirs[i]);
          for (let k = 0; k < 72; k++) addAng(k * 5);
          for (let i = 0; i < baseDirs.length; i++) {
            addAng(baseDirs[i] + 5);
            addAng(baseDirs[i] - 5)
          }
          const nhi = Math.min(arr.length, 10);
          const fineOff = arr.length <= 8;
          for (let i = 0; i < nhi; i++) {
            const pr = arr[i];
            if (!pr || !(pr.speed > 0)) continue;
            addAng(pr._c2353 + 90);
            addAng(pr._c2353 - 90);
            if (pr._c3043 && pr._c3043.PreciseDodge) {
              const off = 180 * Math.acos(Math.min(1, Math.max(0, ownSpd / pr.speed))) / Math.PI;
              addAng(pr._c2353 + off);
              addAng(pr._c2353 - off);
              if (fineOff) {
                addAng(pr._c2353 + off + 5);
                addAng(pr._c2353 + off - 5);
                addAng(pr._c2353 - off + 5);
                addAng(pr._c2353 - off - 5);
                addAng(pr._c2353 + off + 10);
                addAng(pr._c2353 + off - 10);
                addAng(pr._c2353 - off + 10);
                addAng(pr._c2353 - off - 10)
              }
            }
          }
          const probe = __probeReusable;
          probe._c3022 = curPos;
          probe._c3023 = ownRad;
          probe._c3036 = ownSpd;
          probe._c3039 = accel;
          const now = Date.now();
          const stage1 = [];
          for (let i = 0; i < cand.length; i++) {
            const ang = cand[i];
            if (l_1_23._c2888(ang, l_1_20._c2991) > maxAng) continue;
            const rad = ang * __DEG2RAD;
            const c = Math.cos(rad),
              s = Math.sin(rad);
            probe._c3037 = c;
            probe._c3038 = s;
            const rawDmg = l_1_25._c3044(probe, arr);
            const effDmg = rawDmg - 1;
            if (effDmg < minDmg || effDmg > maxDmg) continue;
            stage1.push({
              ang: ang,
              c: c,
              s: s,
              rad: rad,
              dmg: rawDmg,
              diff: l_1_23._c2888(ang, refAngle)
            })
          }
          if (stage1.length === 0) return undefined;
          stage1.sort(function(a, b) {
            return a.dmg - b.dmg || a.diff - b.diff
          });
          const top = stage1.slice(0, 8);
          const fineSeen = new Set();
          for (let i = 0; i < top.length; i++) fineSeen.add(Math.round(top[i].ang * 2) % 720);
          const fine = [];
          for (let i = 0; i < top.length; i++) {
            const t = top[i];
            for (let sgn = -1; sgn <= 1; sgn += 2) {
              const a = ((t.ang + sgn * 2.5) % 360 + 360) % 360;
              const key = Math.round(a * 2) % 720;
              if (fineSeen.has(key)) continue;
              fineSeen.add(key);
              if (l_1_23._c2888(a, l_1_20._c2991) > maxAng) continue;
              const rad = a * __DEG2RAD;
              const c = Math.cos(rad),
                s = Math.sin(rad);
              probe._c3037 = c;
              probe._c3038 = s;
              const rawDmg = l_1_25._c3044(probe, arr);
              const effDmg = rawDmg - 1;
              if (effDmg < minDmg || effDmg > maxDmg) continue;
              fine.push({
                ang: a,
                c: c,
                s: s,
                rad: rad,
                dmg: rawDmg,
                diff: l_1_23._c2888(a, refAngle)
              })
            }
          }
          const finals = top.concat(fine);
          let best = null;
          for (let i = 0; i < finals.length; i++) {
            const f = finals[i];
            probe._c3037 = f.c;
            probe._c3038 = f.s;
            const clear = l_1_25._c3080(probe, arr, now);
            let perp = 0;
            for (let j = 0; j < nhi; j++) {
              const pr = arr[j];
              if (!pr || !(pr.speed > 0)) continue;
              const pp = Math.abs(Math.sin(f.rad - pr._c2353 * __DEG2RAD));
              if (pp > perp) perp = pp
            }
            const wallHit = __isAngleWallBlocked(curPos, f.c, f.s);
            const obj = {
              ang: f.ang,
              dmg: f.dmg,
              clear: clear,
              perp: perp,
              wall: wallHit,
              diff: f.diff
            };
            if (!best || __isBetterDir(obj, best)) best = obj
          }
          return best ? {
            "_c2353": best.ang,
            damage: best.dmg,
            clearance: best.clear
          } : undefined
        };'''

# --- remplacement complet de _c3046 (version v2) et ajout de _c3080 + __isBetterDir ---
start_marker = norm("l_1_25._c3046 = function(req, threats, extraAngles, refAngle) {")
end_marker = norm("""return bestAngle !== null ? {
            "_c2353": bestAngle,
            damage: bestDmg
          } : undefined
        };""")
i = js.find(start_marker)
if i < 0:
    raise SystemExit("ANCHOR _c3046 introuvable")
j = js.find(end_marker, i)
if j < 0:
    raise SystemExit("ANCHOR fin _c3046 introuvable")
if js.count(start_marker) != 1:
    raise SystemExit("ANCHOR _c3046: %d fois" % js.count(start_marker))
js = js[:i] + norm(NEW_FUNCS) + js[j + len(end_marker):]
print("OK choix direction _c3046 + marge _c3080")

# --- decision _c3049 : esquiver aussi a degats egaux si la marge est meilleure ---
rep(
"""            if (pick && pick.damage < standDmg) return pick._c2353""",
"""            if (pick) {
              if (pick.damage < standDmg) return pick._c2353;
              if (pick.damage === standDmg) {
                const standClear = l_1_25._c3080({
                  "_c3022": ownPos,
                  "_c3023": ownRad,
                  "_c3036": 0
                }, threats);
                if (pick.clearance > standClear + 12) return pick._c2353
              }
            }""",
"decision a l'arret")

rep(
"""              if (pick && pick.damage < moveDmg) return pick._c2353""",
"""              if (pick) {
                if (pick.damage < moveDmg) return pick._c2353;
                if (pick.damage === moveDmg) {
                  const moveProbe = {
                    "_c3022": ownPos,
                    "_c3023": lookRad,
                    "_c3036": ownSpd,
                    "_c3037": Math.cos(stepAng),
                    "_c3038": Math.sin(stepAng),
                    "_c3039": l_1_20._c3054
                  };
                  const moveClear = l_1_25._c3080(moveProbe, threats);
                  if (pick.clearance > moveClear + 12) return pick._c2353
                }
              }""",
"decision en mouvement")

with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(js)
print("OK ->", DST, len(js), "chars")

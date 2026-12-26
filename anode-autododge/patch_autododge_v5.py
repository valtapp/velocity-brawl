#!/usr/bin/env python3
# patch_autododge_v5.py : auto-dodge v5 (s'applique sur libflint_v4.js).
# Reprend les idees du script de reference autododge_v24_fixed_v3.js :
#   - marge de securite (10 unites) + terme de tunnel (vitesse balle * dt * 0.55)
#   - liste de projectiles filtree (portee, balle qui s'eloigne), triee par temps d'impact
#   - horizon adaptatif : temps d'impact le plus court + 0.35 s (borne 0.50 a 1.0 s)
#   - trajets des balles precalcules par pas fins (~25 unites relatives par pas)
#   - score : 0 balle d'abord, puis 0 balle dans la marge, puis marge maximale ;
#     sinon moins de balles, impact le plus tardif possible, marge
#   - directions : perpendiculaire critique (sortie de tir), perpendiculaire a chaque
#     balle, grille 72 directions (5 deg), PreciseDodge, puis balayage fin +-8 deg
#     par pas de 2 deg autour des 3 meilleures
#   - decision plus rapide : _c3073 35 ms (au lieu de 50), _c3074 55 ms (au lieu de 110)
#   - _c3049 : esquive des que la direction est meilleure que l'arret (degats egaux
#     mais marge ou marge de securite meilleure)
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else r"build\libflint_v4.js"
DST = sys.argv[2] if len(sys.argv) > 2 else r"build\libflint_v5.js"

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


NEW_BLOCK = r'''        const __v5MARGIN = 10;
        const __v5DEG2RAD = Math.PI / 180;

        function __v5WallDist(pos, dx, dy, maxD) {
          const grid = l_1_20._c1012;
          if (!grid) return maxD;
          const b = grid.__bounds;
          const maxX = ((b && b.w ? b.w : 80) * 300) - 25;
          const maxY = ((b && b.h ? b.h : 80) * 300) - 25;
          for (let d = 30; d < maxD; d += 30) {
            const x = pos[0] + dx * d,
              y = pos[1] + dy * d;
            if (x < 25 || y < 25 || x > maxX || y > maxY) return Math.max(0, d - 30);
            const tx = Math.floor(x / 300),
              ty = Math.floor(y / 300);
            const c = grid[tx];
            if (c && c[ty] && c[ty]._c3033) return Math.max(0, d - 30)
          }
          return maxD
        }

        function __v5Threats(pos, ownRad, arr, horizon, ownSpd) {
          const now = Date.now();
          const reach = ownSpd * horizon + 700;
          const out = [];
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
            const pRad = p._c2353 * __v5DEG2RAD;
            const dx = Math.cos(pRad),
              dy = Math.sin(pRad);
            const x = p._c3011[0] + dx * pDist,
              y = p._c3011[1] + dy * pDist;
            const rx = pos[0] - x,
              ry = pos[1] - y;
            const d = Math.sqrt(rx * rx + ry * ry);
            if (d > reach) continue;
            const chasing = !!(p._c3028 || p._c3029);
            if (dx * rx + dy * ry < -40 && !chasing) continue;
            const rad = p._c2047 || 0;
            const hitReal = ownRad + rad;
            let flyT = remRange / p.speed;
            if (p._c3016 != null && Number.isFinite(p._c3016)) flyT = Math.min(flyT, Math.max(0, p._c3016 - pElapsedS));
            const Tmax = Math.min(horizon, preSec + flyT);
            if (!(Tmax > 0)) continue;
            out.push({
              x: x,
              y: y,
              dx: dx,
              dy: dy,
              speed: p.speed,
              preSec: preSec,
              flyT: flyT,
              hitReal: hitReal,
              rad: rad,
              weight: Math.pow(Math.max(10, rad), 1.9) * (1 + p.speed / 4000),
              tti: Math.max(0, d - hitReal) / p.speed + preSec,
              d: d
            })
          }
          out.sort(function(a, b) {
            return a.tti - b.tti
          });
          if (out.length > 10) out.length = 10;
          return out
        }

        function __v5Traj(list, T, steps) {
          const dt = T / steps;
          const arr = [];
          for (let j = 0; j < list.length; j++) {
            const q = list[j];
            const xs = new Float64Array(steps + 1),
              ys = new Float64Array(steps + 1);
            for (let s = 0; s <= steps; s++) {
              const t = s * dt - q.preSec;
              if (t < 0) {
                xs[s] = q.x;
                ys[s] = q.y
              } else {
                const dist = Math.min(t, q.flyT) * q.speed;
                xs[s] = q.x + q.dx * dist;
                ys[s] = q.y + q.dy * dist
              }
            }
            const tun = q.speed * dt * .55;
            arr.push({
              xs: xs,
              ys: ys,
              rReal: q.hitReal,
              rEff: q.hitReal + __v5MARGIN + tun,
              sEnd: Math.min(steps, Math.ceil((q.preSec + q.flyT) / dt)),
              weight: q.weight,
              crit: q.tti < .32
            })
          }
          return {
            dt: dt,
            steps: steps,
            arr: arr,
            T: T
          }
        }

        function __v5Score(pos, c, s, startAng, ownSpd, maxRotRad, tr, travelLimit) {
          const steps = tr.steps,
            dt = tr.dt,
            arr = tr.arr,
            n = arr.length;
          let ox = pos[0],
            oy = pos[1];
          const target = Math.atan2(s, c);
          const canTurn = maxRotRad > 0;
          let curAng = canTurn ? startAng : target;
          const stepD = ownSpd * dt;
          let realHits = 0,
            softHits = 0,
            minClear = 999,
            firstHitT = 1e9,
            wsum = 0,
            moved = 0;
          for (let st = 1; st <= steps; st++) {
            if (ownSpd > 0 && moved < travelLimit) {
              if (canTurn) {
                let diff = target - curAng;
                while (diff > Math.PI) diff -= __TWO_PI;
                while (diff < -Math.PI) diff += __TWO_PI;
                const rot = maxRotRad * dt;
                if (Math.abs(diff) <= rot) curAng = target;
                else curAng += diff > 0 ? rot : -rot
              }
              ox += Math.cos(curAng) * stepD;
              oy += Math.sin(curAng) * stepD;
              moved += stepD
            }
            const t = st * dt;
            const isCheck = st === steps || st % 6 === 0;
            for (let j = 0; j < n; j++) {
              const q = arr[j];
              if (st > q.sEnd) continue;
              if (!q.crit && !isCheck) continue;
              const dx = ox - q.xs[st],
                dy = oy - q.ys[st];
              const d = Math.sqrt(dx * dx + dy * dy);
              const cl = d - q.rReal;
              if (cl < minClear) minClear = cl;
              if (d < q.rEff) {
                if (d < q.rReal) {
                  realHits++;
                  wsum += q.weight;
                  if (t < firstHitT) firstHitT = t
                } else softHits++
              }
            }
            if (realHits >= 3) break
          }
          return {
            realHits: realHits,
            softHits: softHits,
            minClear: minClear,
            firstHitT: firstHitT,
            wsum: wsum
          }
        }

        function __v5Rank(r, wallBroken, cosToCur) {
          let score;
          if (r.realHits === 0) score = 1e13 - r.softHits * 1e11 + Math.min(r.minClear, 400) * 1e8;
          else score = -r.realHits * 1e12 - r.softHits * 1e10 - r.firstHitT * 1e10 + Math.min(r.minClear, 400) * 1e6 - r.wsum * 10;
          if (wallBroken) score -= 5e11;
          return score + cosToCur * 2e6
        }

        function __v5Horizon(list) {
          return Math.max(.5, Math.min(1, list[0].tti + .35))
        }

        function __v5Steps(H, list, ownSpd) {
          let maxSpd = 0;
          for (let j = 0; j < list.length; j++) if (list[j].speed > maxSpd) maxSpd = list[j].speed;
          let steps = Math.ceil(H * (maxSpd + ownSpd) / 35);
          if (steps < 10) steps = 10;
          if (steps > 56) steps = 56;
          return steps
        }

        l_1_25._c3080 = function(req, threats) {
          const arr = Array.isArray(threats) ? threats : Object.values(threats || {});
          const ownRad = req._c3023 || 0;
          const ownSpd = req._c3036 || 0;
          const list0 = __v5Threats(req._c3022, ownRad, arr, 1, ownSpd);
          if (list0.length === 0) return null;
          const H = __v5Horizon(list0);
          const list = __v5Threats(req._c3022, ownRad, arr, H, ownSpd);
          if (list.length === 0) return null;
          const steps = __v5Steps(H, list, ownSpd);
          const tr = __v5Traj(list, H, steps);
          const r = __v5Score(req._c3022, 0, 0, 0, 0, 0, tr, 0);
          return {
            damage: r.realHits,
            clearance: r.minClear,
            soft: r.softHits,
            firstHitT: r.firstHitT,
            score: __v5Rank(r, false, 0)
          }
        };

        l_1_25._c3046 = function(req, threats, extraAngles, refAngle) {
          const cfg = l_1_22._c3002;
          const curPos = req._c3022;
          const ownRad = req._c3023 || 0;
          const ownSpd = req._c3036 || 0;
          const accel = req._c3039;
          const arr = Array.isArray(threats) ? threats : Object.values(threats || {});
          if (arr.length === 0) return undefined;
          const maxAng = cfg.maxAngle;
          const dmgRange = cfg.damage || [0, 1e4];
          const minDmg = Math.min(dmgRange[0], dmgRange[1]);
          const maxDmg = Math.max(dmgRange[0], dmgRange[1]);
          const list0 = __v5Threats(curPos, ownRad, arr, 1, ownSpd);
          if (list0.length === 0) return undefined;
          const H = __v5Horizon(list0);
          const list = __v5Threats(curPos, ownRad, arr, H, ownSpd);
          if (list.length === 0) return undefined;
          const steps = __v5Steps(H, list, ownSpd);
          const tr = __v5Traj(list, H, steps);
          const maxRotDeg = accel != null && accel !== 10 ? l_1_25._c3040(accel) : 0;
          const maxRotRad = maxRotDeg * __v5DEG2RAD;
          const curDeg = l_1_20._c2984 != null ? l_1_20._c2984 : refAngle != null ? refAngle : 0;
          const startAng = curDeg * __v5DEG2RAD;
          const curAngRad = (refAngle != null ? refAngle : curDeg) * __v5DEG2RAD;
          const maxTravel = ownSpd * H;
          const cand = [];
          const seen = new Set();
          const addAng = function(a) {
            a = ((a % 360) + 360) % 360;
            const key = Math.round(a * 10) % 3600;
            if (seen.has(key)) return;
            seen.add(key);
            if (l_1_23._c2888(a, l_1_20._c2991) > maxAng) return;
            cand.push(a)
          };
          const baseDirs = Array.isArray(extraAngles) ? extraAngles : [];
          for (let i = 0; i < baseDirs.length; i++) addAng(baseDirs[i]);
          const fast = list[0];
          const shotAng = Math.atan2(fast.dy, fast.dx) / __v5DEG2RAD;
          const perpOffs = [0, 10, 20, 32, 46, 62, 78];
          for (let k = 0; k < perpOffs.length; k++) {
            addAng(shotAng + 90 + perpOffs[k]);
            addAng(shotAng - 90 - perpOffs[k])
          }
          const nPerp = Math.min(list.length, 6);
          for (let j = 0; j < nPerp; j++) {
            const a = Math.atan2(list[j].dy, list[j].dx) / __v5DEG2RAD;
            addAng(a + 90);
            addAng(a - 90)
          }
          for (let k = 0; k < 72; k++) addAng(k * 5);
          for (let i = 0; i < arr.length; i++) {
            const pr = arr[i];
            if (!pr || !(pr.speed > 0) || !pr._c3043 || !pr._c3043.PreciseDodge) continue;
            const off = 180 * Math.acos(Math.min(1, Math.max(0, ownSpd / pr.speed))) / Math.PI;
            addAng(pr._c2353 + off);
            addAng(pr._c2353 - off);
            addAng(pr._c2353 + off + 5);
            addAng(pr._c2353 + off - 5);
            addAng(pr._c2353 - off + 5);
            addAng(pr._c2353 - off - 5)
          }
          const rank = function(a, useFilter) {
            const rad = a * __v5DEG2RAD;
            const c = Math.cos(rad),
              s = Math.sin(rad);
            const wallDist = __v5WallDist(curPos, c, s, maxTravel);
            const r = __v5Score(curPos, c, s, startAng, ownSpd, maxRotRad, tr, wallDist);
            if (useFilter && (r.realHits < minDmg || r.realHits > maxDmg)) return null;
            const wallBroken = wallDist < maxTravel - 30;
            return {
              ang: a,
              score: __v5Rank(r, wallBroken, Math.cos(rad - curAngRad)),
              damage: r.realHits,
              clearance: r.minClear,
              soft: r.softHits,
              firstHitT: r.firstHitT
            }
          };
          let scored = [];
          for (let i = 0; i < cand.length; i++) {
            const o = rank(cand[i], true);
            if (o) scored.push(o)
          }
          if (scored.length === 0) {
            for (let i = 0; i < cand.length; i++) {
              const o = rank(cand[i], false);
              if (o) scored.push(o)
            }
          }
          if (scored.length === 0) return undefined;
          scored.sort(function(a, b) {
            return b.score - a.score
          });
          const fineSeen = new Set();
          for (let i = 0; i < scored.length; i++) fineSeen.add(Math.round(scored[i].ang * 10) % 3600);
          const top = scored.slice(0, 2);
          const fineOffs = [-6, -3, 3, 6];
          for (let i = 0; i < top.length; i++) {
            for (let fi = 0; fi < fineOffs.length; fi++) {
              const o = fineOffs[fi];
              const a = ((top[i].ang + o) % 360 + 360) % 360;
              const key = Math.round(a * 10) % 3600;
              if (fineSeen.has(key)) continue;
              fineSeen.add(key);
              if (l_1_23._c2888(a, l_1_20._c2991) > maxAng) continue;
              const r = rank(a, false);
              if (r) scored.push(r)
            }
          }
          let best = scored[0];
          for (let i = 1; i < scored.length; i++) if (scored[i].score > best.score) best = scored[i];
          return {
            "_c2353": best.ang,
            damage: best.damage,
            clearance: best.clearance,
            soft: best.soft,
            critical: best.damage === 0 && best.firstHitT < .35
          }
        };'''

# --- 1. Remplacer le bloc v4 (__isBetterDir + _c3080 + _c3046) par le bloc v5 ---
start_marker = norm("        function __isBetterDir(a, b) {")
end_marker = norm("""          return best ? {
            "_c2353": best.ang,
            damage: best.dmg,
            clearance: best.clear
          } : undefined
        };""")
i = js.find(start_marker)
if i < 0:
    raise SystemExit("ANCHOR debut bloc v4 introuvable")
j = js.find(end_marker, i)
if j < 0:
    raise SystemExit("ANCHOR fin _c3046 v4 introuvable")
js = js[:i] + norm(NEW_BLOCK) + js[j + len(end_marker):]
print("OK bloc v5 (marge, score, _c3080, _c3046)")

# --- 2. Remplacer _c3049 (toute la fonction) ---
NEW_3049 = r'''l_1_25._c3049 = function(ownPos, ownSpd, ownRad) {
          try {
            const cfg = l_1_22._c3002;
            const scan = l_1_24._c3021({
              "_c3022": ownPos,
              "_c3023": ownRad,
              "_c3024": 300 * cfg.vision
            });
            const threats = scan._c3030;
            if (!threats || threats.length === 0) return;
            const baseDirs = scan._c3031;
            const isHoldOrRecent = !!(l_1_20._c3050 || l_1_20._c3051 && Date.now() - l_1_20._c3051 < l_1_20._c3052);
            if (!cfg.alwaysDodge && !isHoldOrRecent) return;
            const refAng = cfg.continuous && l_1_20._c2984 != null ? l_1_20._c2984 : l_1_20._c3050 ? l_1_20._c2991 : l_1_20._c2984 != null ? l_1_20._c2984 : l_1_20._c2991;
            const pick = l_1_25._c3046({
              "_c3022": ownPos,
              "_c3023": ownRad,
              "_c3036": ownSpd,
              "_c3039": l_1_20._c3053
            }, threats, baseDirs, refAng);
            if (!pick) return;
            const stand = l_1_25._c3080({
              "_c3022": ownPos,
              "_c3023": ownRad,
              "_c3036": 0
            }, threats);
            if (!stand) return pick._c2353;
            if (pick.damage < stand.damage) return pick._c2353;
            if (pick.damage === stand.damage) {
              if (pick.clearance > stand.clearance + 2) return pick._c2353;
              if (pick.soft < stand.soft && pick.clearance >= stand.clearance - 2) return pick._c2353;
              if (pick.critical && pick.clearance >= 0) return pick._c2353
            }
            return
          } catch (e) {
            return
          }
        };'''

s3049 = norm("l_1_25._c3049 = function(ownPos, ownSpd, ownRad) {")
i = js.find(s3049)
if i < 0:
    raise SystemExit("ANCHOR _c3049 introuvable")
tail_marker = norm("        r0 = l_1_25;")
j = js.find(tail_marker, i)
if j < 0:
    raise SystemExit("ANCHOR fin _c3049 introuvable")
# js[i:j] doit finir par "};\n        "
seg = js[i:j]
if not seg.rstrip().endswith("};"):
    raise SystemExit("ANCHOR fin _c3049 inattendue: ...%r" % seg[-60:])
js = js[:i] + norm(NEW_3049) + js[j:]
print("OK _c3049 v5")

# --- 3. Temps de reaction : 30 ms au lieu de 50, 50 ms au lieu de 110 ---
rep(
"""          l_1_20._c3073 = 50;
          l_1_20._c3074 = Math.min(110, 231 / Math.max(1, ownSpd) * 1e3);""",
"""          l_1_20._c3073 = 35;
          l_1_20._c3074 = Math.min(55, 231 / Math.max(1, ownSpd) * 1e3);""",
"temps de reaction")

with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(js)
print("OK ->", DST, len(js), "chars")

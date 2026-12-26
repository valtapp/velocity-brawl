#!/usr/bin/env python3
# patch_autododge_v6.py : auto-dodge v6, porte depuis le noyau Anode (anode_autododge_kernel.c).
# S'applique sur libflint_v5.js. Remplace le bloc __v5* et _c3049 par une version Anode :
#   - temps discret en ticks (1 tick = 1/30 s), horizon 40 ticks (1,33 s)
#   - chaque menace est une suite de segments (position balle au tick t -> tick t+1),
#     rayon = rayon perso + rayon balle ; collision point/segment (balayage complet,
#     pas de trou entre deux ticks)
#   - une route = segments de vitesse du joueur ; evaluation tick par tick : premier tick
#     de touche, marge minimale, ticks de degats, menaces touchees, longueur parcourue
#   - classement Anode : pas de touche > touche plus tard ; a egalite : marge >= 30,
#     puis route la plus courte, puis plus grande marge, puis moins de menaces touchees,
#     puis moins de ticks de degats
#   - planificateur : etape 1 routes droites (direction actuelle, directions de base du
#     scan, anneau 24 + 16 directions) ; si une route droite est sans touche, on la garde.
#     Sinon etape 2 : pour les meilleures directions de base, "continuer N ticks (4..36)
#     puis tourner vers une des 16 directions" avec verification des murs (rayon 8 ticks,
#     repli a 4 ticks si mur) ; on garde la meilleure route (max 120 routes).
#   - la route choisie est suivie: on applique sa premiere direction, et si elle tourne
#     plus tard, on bascule sur la direction d'echappement a l'echeance (sauf nouvelle balle).
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else r"build\libflint_v5.js"
DST = sys.argv[2] if len(sys.argv) > 2 else r"build\libflint_v6.js"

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


V6_BLOCK = r'''        const __v6DT = 1 / 30;
        const __v6H = 40;
        const __v6NO_HIT = 1e9;
        const __v6SAFE_CLEAR = 30;
        const __v6NEAR_CLEAR = -30;
        const __v6FAN_DIRS = 16;
        const __v6FAN_STEP = 4;
        const __v6FAN_MAX_OFF = 36;
        const __v6FAN_TICKS = 8;
        const __v6MAX_ROUTES = 120;
        const __v6RAD = Math.PI / 180;
        const __v6TX = new Float64Array(__v6H + 1);
        const __v6TY = new Float64Array(__v6H + 1);
        const __v6State = { sig: null, angle: null, until: 0, next: null };

        function __v6WallDist(pos, dx, dy, maxD) {
          const grid = l_1_20._c1012;
          if (!grid) return maxD;
          const b = grid.__bounds;
          const maxX = ((b && b.w ? b.w : 80) * 300) - 25;
          const maxY = ((b && b.h ? b.h : 80) * 300) - 25;
          let d = 0;
          while (d < maxD) {
            let nd = d + 25;
            if (nd > maxD) nd = maxD;
            const x = pos[0] + dx * nd,
              y = pos[1] + dy * nd;
            if (x < 25 || y < 25 || x > maxX || y > maxY) return d;
            const tx = Math.floor(x / 300),
              ty = Math.floor(y / 300);
            const c = grid[tx];
            if (c && c[ty] && c[ty]._c3033) return d;
            d = nd
          }
          return maxD
        }

        function __v6Build(ownPos, ownRad, ownSpd, arr) {
          const now = Date.now();
          const DT = __v6DT,
            H = __v6H;
          const reach = ownSpd * H * DT + 900;
          const list = [];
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
            const pRad = p._c2353 * __v6RAD;
            const dx = Math.cos(pRad),
              dy = Math.sin(pRad);
            const x = p._c3011[0] + dx * pDist,
              y = p._c3011[1] + dy * pDist;
            const rx = ownPos[0] - x,
              ry = ownPos[1] - y;
            const d = Math.sqrt(rx * rx + ry * ry);
            if (d > reach) continue;
            const chasing = !!(p._c3028 || p._c3029);
            if (dx * rx + dy * ry < -40 && !chasing) continue;
            let flyT = remRange / p.speed;
            if (p._c3016 != null && Number.isFinite(p._c3016)) flyT = Math.min(flyT, Math.max(0, p._c3016 - pElapsedS));
            if (!(flyT > 0)) continue;
            const preTicks = Math.min(H - 1, Math.ceil(preSec / DT));
            const maxLast = Math.min(H - 1, preTicks + Math.floor(flyT / DT));
            if (maxLast < 0) continue;
            const r = ownRad + (p._c2047 || 0);
            const sx = new Float64Array(H),
              sy = new Float64Array(H),
              ex = new Float64Array(H),
              ey = new Float64Array(H);
            let lastTick = -1;
            for (let t = 0; t <= maxLast; t++) {
              if (t < preTicks) {
                sx[t] = x;
                sy[t] = y;
                ex[t] = x;
                ey[t] = y;
                lastTick = t;
                continue
              }
              const a0 = (t - preTicks) * p.speed * DT;
              if (a0 >= remRange) break;
              let a1 = (t + 1 - preTicks) * p.speed * DT;
              if (a1 > remRange) a1 = remRange;
              sx[t] = x + dx * a0;
              sy[t] = y + dy * a0;
              ex[t] = x + dx * a1;
              ey[t] = y + dy * a1;
              lastTick = t
            }
            if (lastTick < 0) continue;
            list.push({
              sx: sx,
              sy: sy,
              ex: ex,
              ey: ey,
              r: r,
              lastTick: lastTick,
              tti: preTicks + Math.max(0, d - r) / Math.max(1, p.speed) / DT
            })
          }
          list.sort(function(a, b) {
            return a.tti - b.tti
          });
          if (list.length > 12) list.length = 12;
          return list
        }

        function __v6Eval(ownPos, segs, list) {
          const H = __v6H;
          const tx = __v6TX,
            ty = __v6TY;
          let x = ownPos[0],
            y = ownPos[1];
          let si = 0,
            used = 0;
          let len = 0;
          tx[0] = x;
          ty[0] = y;
          for (let t = 1; t <= H; t++) {
            let rem = 1;
            while (rem > 0 && si < segs.length) {
              const s = segs[si];
              const avail = s.n - used;
              if (avail <= 0) {
                si++;
                used = 0;
                continue
              }
              const take = avail < rem ? avail : rem;
              x += s.dx * take;
              y += s.dy * take;
              used += take;
              rem -= take;
              len += Math.sqrt(s.dx * s.dx + s.dy * s.dy) * take
            }
            tx[t] = x;
            ty[t] = y
          }
          let firstHit = __v6NO_HIT,
            minClear = 1e9,
            dmgTicks = 0,
            distinct = 0;
          const n = list.length;
          for (let j = 0; j < n; j++) {
            const th = list[j];
            const lt = th.lastTick >= H ? H - 1 : th.lastTick;
            let hit = false;
            const sx = th.sx,
              sy = th.sy,
              ex = th.ex,
              ey = th.ey;
            for (let t = 0; t <= lt; t++) {
              const px = tx[t + 1],
                py = ty[t + 1];
              const ax = sx[t],
                ay = sy[t];
              const abx = ex[t] - ax,
                aby = ey[t] - ay;
              const l2 = abx * abx + aby * aby;
              let ddx, ddy;
              if (l2 <= 0) {
                ddx = px - ax;
                ddy = py - ay
              } else {
                let u = ((px - ax) * abx + (py - ay) * aby) / l2;
                if (u < 0) u = 0;
                else if (u > 1) u = 1;
                ddx = px - (ax + abx * u);
                ddy = py - (ay + aby * u)
              }
              const dist = Math.sqrt(ddx * ddx + ddy * ddy) - th.r;
              if (dist <= 0) {
                if (t + 1 < firstHit) firstHit = t + 1;
                dmgTicks++;
                hit = true
              }
              if (dist < minClear) minClear = dist
            }
            if (hit) distinct++
          }
          return {
            firstHit: firstHit,
            minClear: minClear,
            dmgTicks: dmgTicks,
            distinct: distinct,
            len: len
          }
        }

        function __v6Better(a, b) {
          const NH = __v6NO_HIT;
          if (a.firstHit !== b.firstHit) {
            if (a.firstHit === NH) return true;
            if (b.firstHit === NH) return false;
            return a.firstHit > b.firstHit
          }
          if (a.firstHit === NH) {
            const safeA = a.minClear >= __v6SAFE_CLEAR,
              safeB = b.minClear >= __v6SAFE_CLEAR;
            if (safeA !== safeB) return safeA;
            if (safeA && a.len !== b.len) return a.len < b.len;
            if (a.minClear !== b.minClear) return a.minClear > b.minClear;
            if (a.distinct !== b.distinct) return a.distinct < b.distinct;
            return a.dmgTicks < b.dmgTicks
          }
          const nearA = a.minClear >= __v6NEAR_CLEAR,
            nearB = b.minClear >= __v6NEAR_CLEAR;
          if (nearA !== nearB) return nearA;
          if (a.len !== b.len) return a.len < b.len;
          if (a.minClear !== b.minClear) return a.minClear > b.minClear;
          if (a.distinct !== b.distinct) return a.distinct < b.distinct;
          return a.dmgTicks < b.dmgTicks
        }

        function __v6Sig(arr) {
          let s = arr.length + ":";
          for (let i = 0; i < arr.length && i < 24; i++) {
            const p = arr[i];
            s += (p && p._c2705 != null ? p._c2705 : i) + ","
          }
          return s
        }

        l_1_25._c3080 = function(req, threats) {
          const arr = Array.isArray(threats) ? threats : Object.values(threats || {});
          const ownRad = req._c3023 || 0;
          if (arr.length === 0) return null;
          const list = __v6Build(req._c3022, ownRad, 0, arr);
          if (list.length === 0) return null;
          const r = __v6Eval(req._c3022, [], list);
          return {
            damage: r.distinct,
            clearance: r.minClear,
            soft: 0,
            firstHitT: r.firstHit === __v6NO_HIT ? Infinity : r.firstHit * __v6DT,
            score: 0
          }
        };

        l_1_25._c3046 = function(req, threats, extraAngles, refAngle) {
          const cfg = l_1_22._c3002;
          const curPos = req._c3022;
          const ownRad = req._c3023 || 0;
          const ownSpd = req._c3036 || 0;
          const arr = Array.isArray(threats) ? threats : Object.values(threats || {});
          if (arr.length === 0 || !(ownSpd > 0)) return undefined;
          const DT = __v6DT,
            H = __v6H;
          const stepPerTick = ownSpd * DT;
          const maxTravel = stepPerTick * H;
          const maxAng = cfg.maxAngle;
          const allow = function(a) {
            if (maxAng == null) return true;
            return l_1_23._c2888(a, l_1_20._c2991) <= maxAng
          };
          const curDeg = l_1_20._c2984 != null ? l_1_20._c2984 : refAngle != null ? refAngle : 0;
          const refDeg = refAngle != null ? refAngle : curDeg;
          const now = Date.now();
          const sig = __v6Sig(arr);
          if (__v6State.sig === sig && __v6State.angle != null && now < __v6State.until) {
            return {
              "_c2353": __v6State.angle,
              damage: 0,
              clearance: 0,
              committed: true
            }
          }
          const list = __v6Build(curPos, ownRad, ownSpd, arr);
          if (list.length === 0) return undefined;
          const dmgRange = cfg.damage || [0, 1e4];
          const minDmg = Math.min(dmgRange[0], dmgRange[1]);
          const maxDmg = Math.max(dmgRange[0], dmgRange[1]);

          const straightSegs = function(a) {
            const rad = a * __v6RAD;
            const dx = Math.cos(rad),
              dy = Math.sin(rad);
            const wd = __v6WallDist(curPos, dx, dy, maxTravel);
            let ticks = stepPerTick > 0 ? Math.floor(wd / stepPerTick) : 0;
            if (ticks > H) ticks = H;
            if (ticks < 0) ticks = 0;
            return [{
              dx: dx * stepPerTick,
              dy: dy * stepPerTick,
              n: ticks
            }]
          };
          const evalRoute = function(segs, useFilter) {
            const r = __v6Eval(curPos, segs, list);
            if (useFilter && r.firstHit !== __v6NO_HIT) {
              if (r.distinct < minDmg || r.distinct > maxDmg) return null
            }
            return r
          };

          const baseAngles = [];
          const seenBase = new Set();
          const addBase = function(a) {
            a = ((a % 360) + 360) % 360;
            const k = Math.round(a * 10) % 3600;
            if (seenBase.has(k)) return;
            seenBase.add(k);
            if (!allow(a)) return;
            baseAngles.push(a)
          };
          addBase(refDeg);
          addBase(curDeg);
          const extra = Array.isArray(extraAngles) ? extraAngles : [];
          for (let i = 0; i < extra.length; i++) addBase(extra[i]);
          for (let k = 0; k < 24; k++) addBase(k * 15);
          for (let k = 0; k < __v6FAN_DIRS; k++) addBase(k * (360 / __v6FAN_DIRS));

          let stage1 = [];
          for (let i = 0; i < baseAngles.length; i++) {
            const a = baseAngles[i];
            const segs = straightSegs(a);
            const r = evalRoute(segs, true);
            if (!r) continue;
            r.angle = a;
            stage1.push(r)
          }
          if (stage1.length === 0) {
            for (let i = 0; i < baseAngles.length; i++) {
              const a = baseAngles[i];
              const segs = straightSegs(a);
              const r = evalRoute(segs, false);
              if (!r) continue;
              r.angle = a;
              stage1.push(r)
            }
          }
          if (stage1.length === 0) return undefined;
          stage1.sort(function(a, b) {
            return __v6Better(a, b) ? -1 : 1
          });
          const best1 = stage1[0];
          if (best1.firstHit === __v6NO_HIT) {
            __v6State.sig = null;
            __v6State.angle = null;
            __v6State.until = 0;
            return {
              "_c2353": best1.angle,
              damage: best1.distinct,
              clearance: best1.minClear,
              firstHitTick: best1.firstHit,
              route: "direct"
            }
          }

          const fanBase = [];
          const seenFan = new Set();
          const addFanBase = function(a) {
            const k = Math.round(a * 10) % 3600;
            if (seenFan.has(k)) return;
            seenFan.add(k);
            fanBase.push(a)
          };
          addFanBase(best1.angle);
          for (let i = 1; i < stage1.length && fanBase.length < 3; i++) addFanBase(stage1[i].angle);
          addFanBase(refDeg);

          let best2 = null;
          let count = 0;
          const rayTicks = __v6FAN_TICKS;
          const fanAngleStep = 360 / __v6FAN_DIRS;
          for (let b = 0; b < fanBase.length && count < __v6MAX_ROUTES; b++) {
            const ba = fanBase[b];
            const brad = ba * __v6RAD;
            const bdx = Math.cos(brad),
              bdy = Math.sin(brad);
            const wd = __v6WallDist(curPos, bdx, bdy, maxTravel);
            let maxBaseTicks = stepPerTick > 0 ? Math.floor(wd / stepPerTick) : 0;
            if (maxBaseTicks > __v6FAN_MAX_OFF) maxBaseTicks = __v6FAN_MAX_OFF;
            if (maxBaseTicks < __v6FAN_STEP) continue;
            const baseSeg = {
              dx: bdx * stepPerTick,
              dy: bdy * stepPerTick,
              n: maxBaseTicks
            };
            for (let tOff = __v6FAN_STEP; tOff <= maxBaseTicks && count < __v6MAX_ROUTES; tOff += __v6FAN_STEP) {
              const px = curPos[0] + bdx * stepPerTick * tOff;
              const py = curPos[1] + bdy * stepPerTick * tOff;
              for (let d = 0; d < __v6FAN_DIRS && count < __v6MAX_ROUTES; d++) {
                const fa = d * fanAngleStep;
                if (!allow(fa)) continue;
                const frad = fa * __v6RAD;
                const fdx = Math.cos(frad),
                  fdy = Math.sin(frad);
                const rayDist = stepPerTick * rayTicks;
                let fd = __v6WallDist([px, py], fdx, fdy, rayDist);
                let useTicks = rayTicks;
                if (fd < rayDist) {
                  const half = rayDist * .5;
                  fd = __v6WallDist([px, py], fdx, fdy, half);
                  if (fd >= half) useTicks = Math.floor(rayTicks / 2);
                  else continue
                }
                const segs = [baseSeg, {
                  dx: fdx * stepPerTick,
                  dy: fdy * stepPerTick,
                  n: useTicks
                }];
                count++;
                const r = evalRoute(segs, true);
                if (!r) continue;
                r.angle = ba;
                r.nextAngle = fa;
                r.tOff = tOff;
                if (!best2 || __v6Better(r, best2)) best2 = r
              }
            }
          }
          if (best2 && best2.firstHit === __v6NO_HIT) {
            __v6State.sig = sig;
            __v6State.angle = best2.angle;
            __v6State.next = best2.nextAngle;
            __v6State.until = now + best2.tOff * DT * 1000;
            return {
              "_c2353": best2.angle,
              damage: best2.distinct,
              clearance: best2.minClear,
              firstHitTick: best2.firstHit,
              next: best2.nextAngle,
              tOff: best2.tOff,
              route: "fan"
            }
          }
          __v6State.sig = null;
          __v6State.angle = null;
          __v6State.until = 0;
          const pick = best2 || best1;
          return {
            "_c2353": pick.angle,
            damage: pick.distinct,
            clearance: pick.minClear,
            firstHitTick: pick.firstHit,
            route: best2 ? "fan" : "direct"
          }
        };'''

# --- 1. Remplacer tout le bloc v5 (de __v5MARGIN jusqu'a la fin de _c3046) par le bloc v6 ---
start_marker = norm("        const __v5MARGIN = 10;")
end_marker = norm("""            critical: best.damage === 0 && best.firstHitT < .35
          }
        };""")
i = js.find(start_marker)
if i < 0:
    raise SystemExit("ANCHOR debut bloc v5 introuvable")
j = js.find(end_marker, i)
if j < 0:
    raise SystemExit("ANCHOR fin _c3046 v5 introuvable")
js = js[:i] + norm(V6_BLOCK) + js[j + len(end_marker):]
print("OK bloc v6 (Anode) + _c3046")

# --- 2. Remplacer _c3049 : decision Anode (esquive des qu'il y a des menaces) ---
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
            return pick._c2353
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
seg = js[i:j]
if not seg.rstrip().endswith("};"):
    raise SystemExit("ANCHOR fin _c3049 inattendue: ...%r" % seg[-60:])
js = js[:i] + norm(NEW_3049) + js[j:]
print("OK _c3049 v6")

with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(js)
print("OK ->", DST, len(js), "chars")

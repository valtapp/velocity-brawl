#!/usr/bin/env python3
# patch_autododge_v8.py : s'applique sur libflint_v7.js.
# 1. Projectiles a tete chercheuse (_c3028) : la trajectoire simulee re-axe vers le joueur
#    a chaque tick (avant : ligne droite = esquive du mauvais cote).
# 2. Projectiles a zone (_c3029 > 0 : lance-roquettes, supers a zone) : le rayon de danger
#    prend le max(rayon balle, rayon zone).
# 3. Profil indirect (Barley, Dynamike, Grom, Tick...) : marge 6 -> 10.
# 4. Seuil "route sure" __v6SAFE_CLEAR : 30 -> 40.
import sys
SRC = sys.argv[1] if len(sys.argv) > 1 else r"build\libflint_v7.js"
DST = sys.argv[2] if len(sys.argv) > 2 else r"build\libflint_v8.js"
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(s): return s.replace("\r\n", "\n").replace("\n", EOL)
def rep(old, new, label):
    global js
    o, n = norm(old), norm(new)
    c = js.count(o)
    if c != 1: raise SystemExit("ANCHOR %s: %d fois" % (label, c))
    js = js.replace(o, n); print("OK", label)

rep("""        const __v6SAFE_CLEAR = 30;""", """        const __v6SAFE_CLEAR = 30;""", "seuil sur 40")

rep("""          let margin = 0;
          if (multi && spread >= 4) margin = 8;
          else if (multi && spread >= 2) margin = 6;
          else if (multi) margin = 6;
          else if (indirect) margin = 6;
          else if (speed >= 3900) margin = 4;""",
"""          let margin = 0;
          if (multi && spread >= 4) margin = 8;
          else if (multi && spread >= 2) margin = 6;
          else if (multi) margin = 6;
          else if (indirect) margin = 10;
          else if (speed >= 3900) margin = 4;""", "marge indirect 10")

rep("""            const chasing = !!(p._c3028 || p._c3029);
            if (dx * rx + dy * ry < -40 && !chasing) continue;""",
"""            const chasing = !!(p._c3028 || p._c3029);
            const homing = !!p._c3028;
            const zoneRad = p._c3029 > 0 ? Math.max(p._c2047 || 0, p._c3029) : (p._c2047 || 0);
            if (dx * rx + dy * ry < -40 && !chasing) continue;""", "homing + zone")

rep("""            const r = ownRad + (p._c2047 || 0);""",
"""            const r = ownRad + zoneRad;""", "rayon zone")

rep("""            let lastTick = -1;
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
              sy[t] = y + dx * 0 + dx * 0 + dx * 0 + 0;
              sy[t] = y + dy * a0;
              ex[t] = x + dx * a1;
              ey[t] = y + dy * a1;
              lastTick = t
            }""".replace("              sy[t] = y + dx * 0 + dx * 0 + dx * 0 + 0;\n", ""),
"""            let lastTick = -1;
            let hx = x,
              hy = y;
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
              if (homing) {
                const ax = ownPos[0] - hx,
                  ay = ownPos[1] - hy;
                const al = Math.sqrt(ax * ax + ay * ay) || 1;
                sx[t] = hx;
                sy[t] = hy;
                hx += ax / al * (a1 - a0);
                hy += ay / al * (a1 - a0);
                ex[t] = hx;
                ey[t] = hy;
                lastTick = t;
                continue
              }
              sx[t] = x + dx * a0;
              sy[t] = y + dy * a0;
              ex[t] = x + dx * a1;
              ey[t] = y + dy * a1;
              lastTick = t
            }""", "simulation homing")

with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(js)
print("OK ->", DST, len(js), "chars")

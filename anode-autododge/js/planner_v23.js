// ===== Planificateur commun v23 : score degats attendus + Auto Move (but, candidats, penalite de proximite) =====
// Base v22 inchangee : sans objet "move", le score et les candidats sont identiques a v22.
// Avec "move" :
//  - penalite de rapprochement au but : weight x (distance restante - distance actuelle), toujours < un impact ;
//  - v23 : penalite de proximite "near" ([{x,y,r,pen}]) : pour chaque ennemi connu, si l'arrivee est plus proche
//    que r, degats attendus += pen x (r - distance)^2 / r (barriere douce, pen 500) : le planificateur ne
//    colle jamais a l'ennemi, meme quand le but ou le mode pousse vers lui.
var __VB_PLAN = (function () {
  var E = __VB_ENG, TICK = E.TICK, H = E.H, D2R = E.D2R, TILE = 300;

  // ---------- carte : empreinte du contenu + table plate (reconstruite si la carte change)
  var mapCache = { sig: 0, tx: 0, ty: 0, flat: null, valid: false };
  function getFlat(grid) {
    if (!grid) return null;
    var b = grid.__bounds || {};
    var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
    if (tx > 80) tx = 80;
    if (ty > 80) ty = 80;
    var h = (2166136261 ^ (tx * 7919 + ty)) | 0, x, y, col, row;
    for (x = 0; x < tx; x++) {
      col = grid[x];
      if (!col) continue;
      for (y = 0; y < ty; y++) {
        var t = col[y];
        if (t && t._c3033) h = Math.imul(h ^ (x * 131 + y * 17 + 1), 16777619) | 0;
      }
    }
    if (mapCache.valid && mapCache.sig === h && mapCache.tx === tx && mapCache.ty === ty) return mapCache.flat;
    var flat = new Uint8Array(tx * ty);
    for (x = 0; x < tx; x++) {
      col = grid[x];
      if (!col) continue;
      row = x * ty;
      for (y = 0; y < ty; y++) {
        var t2 = col[y];
        if (t2 && t2._c3033) flat[row + y] = 1;
      }
    }
    mapCache.sig = h; mapCache.tx = tx; mapCache.ty = ty; mapCache.flat = flat; mapCache.valid = true;
    return flat;
  }
  function wallAt(flat, tx, ty, x, y, r) {
    var ix = Math.floor(x / TILE), iy = Math.floor(y / TILE);
    if (ix < 0 || iy < 0 || ix >= tx || iy >= ty) return false;
    if (flat[ix * ty + iy]) return true;
    // 4 points autour (rayon joueur) pour approcher le bord de la tuile
    var ix2 = Math.floor((x + r) / TILE), iy2 = iy;
    if (ix2 >= 0 && ix2 < tx && flat[ix2 * ty + iy2]) return true;
    ix2 = Math.floor((x - r) / TILE);
    if (ix2 >= 0 && ix2 < tx && flat[ix2 * ty + iy]) return true;
    iy2 = Math.floor((y + r) / TILE);
    if (iy2 >= 0 && iy2 < ty && flat[ix * ty + iy2]) return true;
    iy2 = Math.floor((y - r) / TILE);
    if (iy2 >= 0 && iy2 < ty && flat[ix * ty + iy2]) return true;
    return false;
  }

  // ---------- modèle : menaces constantes (x, y, vx, vy, pre, last, rad²) + têtes chercheuses + zones + éventails
  function buildModel(col, ownRad, ox, oy, step) {
    var items = col.items, n = items.length > E.MAXT ? E.MAXT : items.length, maxT = 1, i;
    var st = [], stD = [];
    var hmX = [], hmY = [], hmP = [], hmL = [], hmR = [], hmS = [], hmD = [];
    for (i = 0; i < n; i++) {
      var L = items[i], last = L.arrival; if (last < 1) last = 1; if (last > H) last = H;
      var rad = ownRad + L.baseRad;
      // cap : un projectile droit ne peut plus toucher apres son passage pres du joueur
      if (ox != null && step > 0 && !L.homing && L.speedTick > step + 1) {
        var along = (ox - L.x) * L.cx + (oy - L.y) * L.sy;
        var tPass = L.pre + Math.max(0, along) / L.speedTick;
        var extra = Math.ceil((rad + 30) / (L.speedTick - step)) + 1;
        var cap = Math.ceil(tPass) + extra;
        if (cap < 4) cap = 4;
        if (cap < last) last = cap;
      }
      if (last > maxT) maxT = last;
      var dd = L.dmg > 0 ? L.dmg : 1000;
      if (L.homing) {
        hmX.push(L.x); hmY.push(L.y); hmP.push(L.pre); hmL.push(last); hmR.push(rad * rad); hmS.push(L.speedTick);
        hmD.push(dd * 1.3); // tete chercheuse : penalisee encore plus
      } else {
        // S(t) = x + vx*(t - pre) = S0 + v*t ; S0 = x - v*pre
        st.push(L.x - L.vx * L.pre, L.y - L.vy * L.pre, L.vx, L.vy, L.pre, last, rad * rad);
        stD.push(dd);
      }
    }
    var zones = [], zD = [], zs = col.zones;
    for (i = 0; i < zs.length; i++) {
      var Z = zs[i];
      zones.push(Z.x, Z.y, Z.t0, Z.t1, (Z.r + ownRad) * (Z.r + ownRad));
      zD.push(Z.dps > 0 ? Z.dps : 0);
      if (Z.t1 > maxT) maxT = Z.t1;
    }
    if (maxT > H) maxT = H;
    var fans = [], fs = col.fans || [];
    for (i = 0; i < fs.length; i++) {
      var F = fs[i];
      fans.push({ ax: F.ax, ay: F.ay, cx: F.cx, cy: F.cy, ch: Math.cos(F.half), sh: Math.sin(F.half), lim: F.range + ownRad });
    }
    // centre des sommets des éventails (pour la fuite à l'opposé)
    var apex = null;
    if (fs.length) {
      var axs = 0, ays = 0;
      for (i = 0; i < fs.length; i++) { axs += fs[i].ax; ays += fs[i].ay; }
      apex = [axs / fs.length, ays / fs.length];
    }
    return { maxT: maxT, st: st, stD: stD, hmX: hmX, hmY: hmY, hmP: hmP, hmL: hmL, hmR: hmR, hmS: hmS, hmD: hmD,
      zones: zones, zD: zD, fans: fans, apex: apex };
  }

  // Nombre de ticks entiers t dans [t0,t1] où a t² + b t + c < 0, et minimum de cette valeur.
  function quad(a, b, c, t0, t1, R) {
    var hits = 0, minQ = 1e18, tv, i;
    if (t0 > t1) return null;
    if (a < 1e-12) {
      if (c < 0) hits = t1 - t0 + 1;
      minQ = c;
    } else {
      var disc = b * b - 4 * a * c;
      if (disc > 0) {
        var sq = Math.sqrt(disc), r1 = (-b - sq) / (2 * a), r2 = (-b + sq) / (2 * a);
        var lo = Math.max(t0, Math.floor(r1) + 1);
        var hi = Math.min(t1, Math.ceil(r2) - 1);
        if (hi >= lo) hits = hi - lo + 1;
      }
      tv = -b / (2 * a);
      if (tv < t0) tv = t0; else if (tv > t1) tv = t1;
      var ticks = [t0, t1, Math.floor(tv), Math.ceil(tv)];
      for (i = 0; i < 4; i++) {
        var tt = ticks[i];
        if (tt < t0) tt = t0; else if (tt > t1) tt = t1;
        var q = (a * tt + b) * tt + c;
        if (q < minQ) minQ = q;
      }
    }
    return [hits, minQ];
  }

  // Simulation d'une direction : { wall, hits (ticks-impacts), coneT (ticks dans le cône), clear (marge²),
  //   dmg (dégâts attendus : impact direct = dmg, tick de zone = dps, tête chercheuse x1.3, mur = énorme) }
  // map = table plate (getFlat) ou null.
  function simulate(model, map, ownX, ownY, ownRad, step, dirRad, move) {
    var ux = Math.cos(dirRad), uy = Math.sin(dirRad);
    var vx = ux * step, vy = uy * step;
    var maxT = model.maxT, hits = 0, coneT = 0, wall = 0, minM = 1e18, dmg = 0;
    var i, t, res;
    // projectiles constants : D(t) = P(t) - S(t) = (own - V - S0) + (V - v) t, P(t) = own + V (t-1)
    var st = model.st, nS = st.length / 7;
    for (i = 0; i < nS; i++) {
      var o = i * 7;
      var t0 = st[o + 4], t1 = st[o + 5];
      if (t0 < 1) t0 = 1;
      if (t1 > maxT) t1 = maxT;
      if (t0 > t1) continue;
      var ax = ownX - vx - st[o], ay = ownY - vy - st[o + 1];
      var bx = vx - st[o + 2], by = vy - st[o + 3];
      var a = bx * bx + by * by;
      var b = 2 * (ax * bx + ay * by);
      var c = ax * ax + ay * ay - st[o + 6];
      res = quad(a, b, c, t0, t1, 0);
      if (res) {
        if (res[0] > 0) { hits += res[0]; dmg += model.stD[i] * res[0]; }
        if (res[1] < minM) minM = res[1];
      }
    }
    // zones (immobiles) : D(t) = (own - V - centre) + V t
    var zs = model.zones, nZ = zs.length / 5;
    for (i = 0; i < nZ; i++) {
      var zo = i * 5;
      var zt0 = zs[zo + 2], zt1 = zs[zo + 3];
      if (zt0 < 1) zt0 = 1;
      if (zt1 > maxT) zt1 = maxT;
      if (zt0 > zt1) continue;
      var zax = ownX - vx - zs[zo], zay = ownY - vy - zs[zo + 1];
      var za = step * step;
      var zb = 2 * (zax * vx + zay * vy);
      var zc = zax * zax + zay * zay - zs[zo + 4];
      res = quad(za, zb, zc, zt0, zt1, 0);
      if (res) {
        if (res[0] > 0) { hits += res[0]; dmg += model.zD[i] * res[0]; }
        if (res[1] < minM) minM = res[1];
      }
    }
    // ticks : murs + têtes chercheuses + cônes d'éventail
    var nH = model.hmX.length, nF = model.fans.length;
    var hx = null, hy = null, hmT = null;
    if (nH) { hx = model.hmX.slice(); hy = model.hmY.slice(); hmT = new Array(nH); for (i = 0; i < nH; i++) hmT[i] = 0; }
    var px = ownX, py = ownY, tx = map ? mapCache.tx : 0, ty = map ? mapCache.ty : 0, flat = map;
    for (t = 1; t <= maxT; t++) {
      if (t > 1) { px += vx; py += vy; }
      if (!wall && flat && wallAt(flat, tx, ty, px, py, ownRad)) wall = t;
      for (i = 0; i < nH; i++) {
        if (t < model.hmP[i] || t > model.hmL[i]) continue;
        if (t > model.hmP[i]) {
          var ax2 = px - hx[i], ay2 = py - hy[i], al = Math.sqrt(ax2 * ax2 + ay2 * ay2) || 1;
          hx[i] += ax2 / al * model.hmS[i]; hy[i] += ay2 / al * model.hmS[i];
        }
        var ddx = px - hx[i], ddy = py - hy[i];
        var mm = ddx * ddx + ddy * ddy - model.hmR[i];
        if (mm < 0) { hits++; hmT[i]++; }
        if (mm < minM) minM = mm;
      }
      for (i = 0; i < nF; i++) {
        var F = model.fans[i], fx = px - F.ax, fy = py - F.ay;
        var fd2 = fx * fx + fy * fy;
        if (fd2 > F.lim * F.lim) continue;
        var fd = Math.sqrt(fd2) || 1e-6;
        if (fx * F.cx + fy * F.cy >= F.ch * fd - F.sh * ownRad) coneT++;
      }
    }
    if (nH) {
      for (i = 0; i < nH; i++) if (hmT[i] > 0) dmg += model.hmD[i] * hmT[i];
    }
    if (wall) dmg += 1e6 + wall * 1000; // mur : a eviter avant tout
    // v22 : Auto Move, penalite = progresser vers le but (petit poids, l'esquive reste prioritaire)
    if (move) {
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
    }
    return { wall: wall, hits: hits, coneT: coneT, clear: minM, dmg: dmg };
  }

  // Score unique (plus petit = meilleur) : degats attendus d'abord, puis duree dans le cone, puis marge.
  // Sans champ dmg (anciens tests v20), on retombe sur l'ordre v20 (mur, impacts, cone, marge).
  function scoreOf(a) {
    if (a.dmg != null) return a.dmg + a.coneT * 0.1 - a.clear * 1e-9;
    return (a.wall ? 1e9 : 0) + a.hits * 1000 + a.coneT * 0.1 - a.clear * 1e-9;
  }
  function better(a, b) {
    return scoreOf(a) < scoreOf(b) - 1e-9;
  }

  // Directions candidates : grille 21, axe d'éventail, perpendiculaires, bords du cône, fuite.
  function candidates(col, refAng, cfg, ownPos, move) {
    var out = [], seen = {}, maxAng = cfg && cfg.maxAngle != null ? cfg.maxAngle : 360;
    function add(a) {
      a = ((a % 360) + 360) % 360;
      var diff = ((a - refAng + 540) % 360) - 180;
      if (Math.abs(diff) > maxAng) return;
      var k = Math.round(a * 10);
      if (seen[k]) return;
      seen[k] = 1; out.push(a);
    }
    add(refAng);
    for (var d = 0; d < 21; d++) add(d * 360 / 21);
    var fans = col.fans || [], axs = 0, ays = 0;
    for (var fa = 0; fa < fans.length; fa++) { axs += fans[fa].ax; ays += fans[fa].ay; }
    for (var f = 0; f < fans.length; f++) {
      var F = fans[f], axis = F.axis, half = F.span / 2;
      add(axis + 90); add(axis - 90);            // sortie perpendiculaire à l'axe
      add(axis + 180); add(axis);
      add(axis + half + 8); add(axis - half - 8); // sortie par les bords du cône
      add(axis + half * 0.5 + 8); add(axis - half * 0.5 - 8);
      if (ownPos) {
        var toA = Math.atan2(F.ay - ownPos[1], F.ax - ownPos[0]) * 180 / Math.PI;
        add(toA + 90); add(toA - 90);
        add(toA);
      }
    }
    if (ownPos && fans.length) {
      // fuite : à l'opposé du centre des tireurs
      add(Math.atan2(ownPos[1] - ays / fans.length, ownPos[0] - axs / fans.length) * 180 / Math.PI);
    }
    // v22 : directions candidates de l'Auto Move (direction desiree + ecarts)
    if (move && move.cands) {
      for (var mc = 0; mc < move.cands.length; mc++) add(move.cands[mc]);
    }
    return out;
  }

  // Meilleures directions : grossières, balayage fin (pas 2°, ±8° autour du top 2, ±12° autour de la fuite),
  // puis polissage à 1.5°. Retourne [{a, e, diff}] trié (meilleur d'abord).
  function bestDirs(col, grid, ox, oy, orad, step, refAng, cfg, maxN, move) {
    var model = buildModel(col, orad, ox, oy, step);
    var map = (grid && typeof Uint8Array !== "undefined" && grid instanceof Uint8Array) ? grid : getFlat(grid);
    var cands = candidates(col, refAng, cfg, [ox, oy], move);
    var maxAng = cfg && cfg.maxAngle != null ? cfg.maxAngle : 360;
    var seen = {}, all = [];
    function test(a) {
      a = ((a % 360) + 360) % 360;
      var diffR = ((a - refAng + 540) % 360) - 180;
      if (Math.abs(diffR) > maxAng) return;
      var key = Math.round(a * 100);
      if (seen[key]) return;
      seen[key] = 1;
      var e = simulate(model, map, ox, oy, orad, step, a * D2R, move);
      all.push({ a: a, e: e, diff: Math.abs(diffR) });
    }
    function sortAll() {
      all.sort(function (p, q) {
        if (better(p.e, q.e)) return -1;
        if (better(q.e, p.e)) return 1;
        return p.diff - q.diff;
      });
    }
    var i, st;
    function betterItem(p, q) {
      if (better(p.e, q.e)) return true;
      if (better(q.e, p.e)) return false;
      return p.diff < q.diff;
    }
    function bestOf(list, skip) {
      var b = null;
      for (var k = 0; k < list.length; k++) {
        if (list[k] === skip) continue;
        if (b === null || betterItem(list[k], b)) b = list[k];
      }
      return b;
    }
    for (i = 0; i < cands.length; i++) test(cands[i]);
    var top1 = bestOf(all, null), top2 = bestOf(all, top1);
    // balayage fin autour des 2 meilleures grossières
    if (top1) {
      for (st = -4; st <= 4; st++) if (st) test(top1.a + st * 2);
      if (top2 && Math.abs(((top2.a - top1.a + 540) % 360) - 180) > 4) {
        for (st = -2; st <= 2; st++) if (st) test(top2.a + st * 2);
      }
    }
    // balayage fin autour de la direction de fuite (opposé au centre des tireurs)
    if (model.apex) {
      var fle = ((Math.atan2(oy - model.apex[1], ox - model.apex[0]) * 180 / Math.PI) % 360 + 360) % 360;
      for (st = -6; st <= 6; st++) if (st) test(fle + st * 2);
    }
    // polissage à 1.5° autour de la meilleure courante
    var bn = bestOf(all, null);
    if (bn) { test(bn.a - 1.5); test(bn.a + 1.5); }
    // un seul tri final
    all.sort(function (p, q) {
      if (better(p.e, q.e)) return -1;
      if (better(q.e, p.e)) return 1;
      return p.diff - q.diff;
    });
    return all.slice(0, maxN || 32);
  }

  // Vrai si la trajectoire partant de (ox,oy) dans angRad touche un mur avant ticks ticks (Auto Move).
  function dirBlocked(grid, ox, oy, orad, step, angRad, ticks) {
    var map = getFlat(grid);
    if (!map) return false;
    var ux = Math.cos(angRad), uy = Math.sin(angRad);
    for (var t = 1; t <= ticks; t++) {
      if (wallAt(map, mapCache.tx, mapCache.ty, ox + ux * step * t, oy + uy * step * t, orad)) return true;
    }
    return false;
  }

  return { buildModel: buildModel, simulate: simulate, better: better,
    candidates: candidates, bestDirs: bestDirs, getFlat: getFlat, dirBlocked: dirBlocked };
})();

// ===== Velocity (JS) : candidats v20 + affinage fin =====
var __VELOCITY = (function () {
  var E = __VB_ENG, TICK = E.TICK, H = E.H, D2R = E.D2R;
  var P = __VB_PLAN;

  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
    try {
      if (!ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var col = E.collectAll(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) return undefined;
      var step = ownSpd * TICK;
      var refAng = state && state._c2984 != null ? state._c2984 : (state && state._c2991 != null ? state._c2991 : 0);
      var map = P.getFlat(E.gridOf(state));
      var model = P.buildModel(col, ownRad);
      var cur = P.simulate(model, map, ownPos[0], ownPos[1], ownRad, step, refAng * D2R);
      if (!cur.wall && cur.dmg <= 0) return undefined; // direction actuelle sans dégâts attendus
      var scored = P.bestDirs(col, map, ownPos[0], ownPos[1], ownRad, step, refAng, cfg, 32);
      if (!scored.length) return undefined;
      var best = scored[0];
      if (best.diff < 6) {
        if (cur.wall || cur.dmg > 0) return refAng; // sortir d'un mur / d'une zone
        return undefined;
      }
      return best.a;
    } catch (e) { return undefined; }
  }

  return { pick: pick };
})();

function __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  if (!cfg) return undefined;
  return __VELOCITY.pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
}


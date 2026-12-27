#!/usr/bin/env python3
# Genere test_v39.js : copie de test_v38.js adaptee aux versions v39 + section 10 (aimbot ameliore integre).
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v38.js"), "r", encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:100])
    s = s.replace(a, b)

old_head = s[:s.index("const fs = require('fs');")]
new_head = """// Tests v39 (base v38) : aimbot ameliore (work_aimbot/aim_v26.js) integre dans le moteur, tout le reste de la v38
// conserve (onglets categories en cartes _c1564 rattachees au panneau, Auto Dodge ameliore, Auto Move ameliore,
// cerveau v29, cartes, perf v34).
// Section 10 : structure du bloc aimbot v26 (prediction analytique, table 20 brawlers, correction de mur, score
// continu + verrou 350 ms, buissons, solveCore sans allocation, scan d'ennemis partage) + repli sur sans les champs
// optionnels (ownCastDelay, aimAngle, drapeaux de buisson).
// Usage : node test_v39.js <libflint_v39.js>
"""
s = new_head + s[len(old_head):]

# --- versions acceptees : v37, v38, v39 ---
rep("v3[78]", "v3[789]", s.count("v3[78]"))

SECTION10 = r'''
// ---------- 10. v39 : aimbot ameliore integre dans la base v38 ----------
{
  ok(/\/\/ ===== Velocity Brawl v39 : moteur de dodge/.test(src), 'v39: en-tete moteur v39');
  ok(src.indexOf("// ===== Velocity Brawl v39 : moteur d'esquive fige sur la fusion Anode + Velocity =====") >= 0, 'v39: en-tete moteur d esquive fige v39');
  const A = src.indexOf('// ===== Velocity Brawl v38 : Aimbot (__VB_AIM) + X-Ray');
  const B = src.indexOf('// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====', A);
  ok(A > 0 && B > A, 'v39: bornes du bloc aimbot');
  const aimSrc = src.slice(A, B);
  for (const mk of ['var BRAWLERS = {', 'function solveLead(dx, dy, vx, vy, bs, maxT, delay)', 'function chooseCore(list, ox, oy, range, grid, chOut)', 'function solveCore(state, enemies, ownPos, now, grid, shot, out)', 'function tileIsBush(grid, x, y)', 'function enemyInBush(e, grid)', 'stickMs: 350, stickBonus: 180, switchMargin: 90', 'maxCastDelay: 0.6', 'wallFactor', 'prediction: delai=', 'ownCastDelay', 'mem.hout', 'hout: {', 'mem.rej', 'E.collectShared(st, null, pos, 40, AIM_CFG)', 'solveCore(st, col.enemies || [], pos, now, grid, shot, mem.hout)']) {
    ok(aimSrc.indexOf(mk) >= 0, 'v39: aimbot -> ' + mk);
  }
  ok((aimSrc.match(/: \{ range: \d+, speed: \d+, delay: /g) || []).length === 20, 'v39: table de 20 brawlers');
  ok(aimSrc.indexOf('10 iterations') < 0 && aimSrc.indexOf('score -= 250') < 0 && aimSrc.indexOf('for (var i = 0; i < 10; i++)') < 0 && aimSrc.indexOf('score -= 90') < 0, 'v39: ancien aimbot (10 iterations, verrou 1,5 s / 250) retire');
  // base v38 conservee : onglets en cartes + cerveau Auto Move v29
  ok(src.indexOf('const VB38_TAB_SCALE = 0.46, VB38_TAB_Y = -206;') >= 0 && src.indexOf('"_vbCard": card') >= 0, 'v39: onglets en cartes v38 conserves');
  ok(src.indexOf('closeTrade') >= 0 && src.indexOf('lastEnemyHp') >= 0 && src.indexOf('findCoverSpot') >= 0, 'v39: cerveau Auto Move v29 (v37) conserve');
  // API aimbot : solveCore + table 20 brawlers + repli sur sans champs optionnels
  const AIM = globalThis.__VB_AIM;
  ok(!!AIM && typeof AIM.solveCore === 'function' && !!AIM.BRAWLERS && Object.keys(AIM.BRAWLERS).length === 20, 'v39: __VB_AIM.solveCore + table 20 brawlers exportes');
  if (AIM && typeof AIM.solveCore === 'function') {
    const g = { __bounds: { w: 40, h: 40 } }; for (let x = 0; x < 40; x++) { g[x] = {}; for (let y = 0; y < 40; y++) g[x][y] = { _c3033: false }; }
    const st = { mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, _c1012: g, mapCenter: [1500, 1500] }; // pas de ownCastDelay, pas de aimAngle, pas de buisson
    const en = [{ id: 'e1', x: 2200, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 900 }];
    const out = AIM.mem.hout;
    let r = null, err = null;
    try { r = AIM.solveCore(st, en, [1500, 1500], 1000, g, null, out); } catch (e) { err = e; }
    ok(err === null && r === out && r.ok === true && isFinite(r.x) && isFinite(r.y) && r.conf >= 0 && r.conf <= 1 && r.delay === 0, 'v39: solveCore sans ownCastDelay / aimAngle / buisson -> repli sur (delai 0, pas de bonus reticule) (' + (err && err.message) + ')');
    const st2 = Object.assign({}, st, { ownBrawler: 'piper', ownCastDelay: 0.25, _c2984: 0 });
    const out2 = { rejected: { range: 0, wall: 0 } };
    let r2 = null, err2 = null;
    try { r2 = AIM.solveCore(st2, en, [1500, 1500], 2000, g, null, out2); } catch (e) { err2 = e; }
    ok(err2 === null && !!r2 && r2.ok === true && r2.delay === 0.25 && r2.speed === 3000, 'v39: solveCore avec ownCastDelay + ownBrawler (piper) -> delai 0,25 s, vitesse 3000 (' + (err2 && err2.message) + ' / ' + (r2 && (r2.delay + '/' + r2.speed)) + ')');
    // meme tampon de sortie a chaque appel (pas d allocation par image)
    let same = true;
    for (let i = 0; i < 50; i++) {
      const rr = AIM.solveCore(st, en, [1500, 1500], 3000 + i * 50, g, null, out);
      if (rr !== out || rr.rejected !== out.rejected) same = false;
    }
    ok(same, 'v39: solveCore reutilise mem.hout et mem.hout.rejected (aucune allocation par image)');
  }
}

'''
anchor = "console.log('pass=' + pass + ' fail=' + fail);"
assert s.count(anchor) == 1
s = s.replace(anchor, SECTION10 + anchor)
open(os.path.join(HERE, "test_v39.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK test_v39.js", len(s))

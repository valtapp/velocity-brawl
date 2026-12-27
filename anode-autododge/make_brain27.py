# -*- coding: utf-8 -*-
# make_brain27.py : js/brain_v26.js -> js/brain_v27.js
# v27 : ROAM patrouille (plus d'orbite au centre), HUNT vers ennemi connu hors portee, SEARCH corrige,
# combatGoal avec sa propre ligne de vue, raison du choix (why) pour le journal.
import io
s = io.open("js/brain_v26.js", encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:90])
    s = s.replace(a, b)

rep('''// ===== Velocity Brawl v26 : Auto Move "BRF" (__VB_BRAIN) =====
// Reecriture en JS Velocity de la logique de l'AutoMove de BRF (fichier decompile AutoMove.full.ts).
// Remplace l'ancien Auto Move (retire en v26) : meme flag __VB_AUTOMOVE,
// meme fichier save/vb_automove.txt, meme API __VB_SET_AUTOMOVE.''',
'''// ===== Velocity Brawl v27 : Auto Move "BRF" (__VB_BRAIN) =====
// Base v26 + corrections apres test en jeu (le bot allait au centre et tournait dans le vide) :
//  1. ROAM : plus d'orbite sans fin autour du centre. Objectif de mode (gemmes, ballon, zone, coffre, gaz)
//     si connu, sinon PATROUILLE : points de carte eloignes et libres, changes a l'arrivee ou apres 3,5 s.
//  2. Ennemi hors de portee mais connu (visible ou memorise) : HUNT vers lui (avant : ignore, donc ROAM).
//  3. Ennemi memorise proche : SEARCH vers sa derniere position (avant : renvoyait en ROAM et abandonnait).
//  4. combatGoal calcule sa propre ligne de vue (avant : utilisait celle d'une autre cible).
//  5. Chaque choix porte une raison (why) : etat, cible, but, waypoint, direction -> journal.
//  Meme flag __VB_AUTOMOVE, meme fichier save/vb_automove.txt, meme API __VB_SET_AUTOMOVE.''')

rep('  var memory = {}, lastTarget = null, lastT = 0, orbitDir = 1, lastState = null, lastMapSig = "";',
    '  var memory = {}, lastTarget = null, lastT = 0, orbitDir = 1, lastState = null, lastMapSig = "";\n  var patrol = { goal: null, idx: -1, t: 0 };')

rep('''      memory[id] = { x: e.x, y: e.y, t: now, vx: vx, vy: vy, hpFrac: e.hpFrac, hp: e.hp || 0 };''',
'''      memory[id] = { x: e.x, y: e.y, t: now, vx: vx, vy: vy, hpFrac: e.hpFrac, hp: e.hp || 0,
        tank: !!e.tank, melee: !!e.melee, range: e.range > 0 ? e.range : 0, br: e.br > 0 ? e.br : 40 };''')

rep('''      known.push({ id: mid, x: px, y: py, vx: visible ? m.vx : 0, vy: visible ? m.vy : 0, hpFrac: m.hpFrac, hp: m.hp,
        visible: visible, age: age, d: Math.hypot(px - ox, py - oy) });''',
'''      known.push({ id: mid, x: px, y: py, vx: visible ? m.vx : 0, vy: visible ? m.vy : 0, hpFrac: m.hpFrac, hp: m.hp,
        range: m.range || 0, br: m.br || 40, tank: !!m.tank, melee: !!m.melee,
        visible: visible, age: age, d: Math.hypot(px - ox, py - oy) });''')

rep('''      out.push({ id: e.id, x: e.x, y: e.y, vx: e.vx || 0, vy: e.vy || 0, d: d, hpFrac: e.hpFrac, low: low, los: losOk, type: type, score: sc, visible: e.visible !== false });''',
'''      out.push({ id: e.id, x: e.x, y: e.y, vx: e.vx || 0, vy: e.vy || 0, d: d, hpFrac: e.hpFrac, low: low, los: losOk, type: type, score: sc, visible: e.visible !== false,
        range: e.range > 0 ? e.range : 0, br: e.br > 0 ? e.br : 40, tank: !!e.tank, melee: !!e.melee });''')

rep('''    function combatGoal(t) {
      var want = wantDist(t), bd = bandOf(t, want);
      var dx = ox - t.x, dy = oy - t.y, d = Math.hypot(dx, dy) || 1;
      var inB = d >= bd[0] && d <= bd[1];
      if (d < bd[0]) return [t.x + dx / d * (bd[1] + 80), t.y + dy / d * (bd[1] + 80)];
      if (d > bd[1]) {
        // trop loin : approcher, mais s'arreter a la bande
        return [t.x + dx / d * want, t.y + dy / d * want];
      }
      // dans la bande : orbite / strafe. Sans ligne de vue, chercher un angle qui voit la cible.
      if (!losOk) {''',
'''    function combatGoal(t) {
      var want = wantDist(t), bd = bandOf(t, want);
      var dx = ox - t.x, dy = oy - t.y, d = Math.hypot(dx, dy) || 1;
      var tlos = losFree(grid, ox, oy, t.x, t.y, opts.losMargin);
      if (d < bd[0]) return [t.x + dx / d * (bd[1] + 80), t.y + dy / d * (bd[1] + 80)];
      if (d > bd[1]) {
        // trop loin : approcher, mais s'arreter a la bande
        return [t.x + dx / d * want, t.y + dy / d * want];
      }
      // dans la bande : orbite / strafe. Sans ligne de vue, chercher un angle qui voit la cible.
      if (!tlos) {''')

rep('''    var best = scored.length ? scored[0] : null;
    var tgtRef = best || tgt;''',
'''    var best = scored.length ? scored[0] : null;
    // v27 : aucun ennemi a portee mais un ennemi connu plus loin (connus tries par distance)
    var farTgt = null;
    if (!best) for (i = 0; i < known.length; i++) { if (known[i].visible && known[i].d > orng * 1.35) { farTgt = known[i]; break; } }
    var tgtRef = best || farTgt || tgt;''')

i0 = s.index("    // ---- 5. machine d'etat ----")
i1 = s.index("    // ---- 6. A* :", i0)
new_machine = io.open("js/machine_v27.txt", encoding="utf-8").read().replace("\r\n", "\n")
s = s[:i0] + new_machine + s[i1:]

rep('''    var dbgT = best ? { id: best.id, type: best.type, score: r1(best.score), d: best.d, want: wantDist(best), band: bandOf(best, wantDist(best)) } : null;
    return { ang: ang, goal: [goal[0], goal[1]], navGoal: [navGoal[0], navGoal[1]], weight: 0.15, cands: cands, mode: mode,
      cls: orng >= 1200 ? "long" : (orng <= 600 ? "melee" : "short"), known: known.length, near: near, hazards: hz.length,
      orng: orng, orngSrc: state.__vbOwnSrc || "defaut", dbgT: dbgT, brain: true, state: st, aura: aura,
      targetId: targetId, aim: aim, targetType: best ? best.type : null, pathLen: pathRes.path.length, nodes: pathRes.nodes, targets: scored };''',
'''    var dtSrc = best || farTgt || null;
    var dbgT = dtSrc ? { id: dtSrc.id, type: best ? best.type : "hunt", score: best ? r1(best.score) : 0, d: dtSrc.d, want: wantDist(dtSrc), band: bandOf(dtSrc, wantDist(dtSrc)),
      range: dtSrc.range || 0, x: dtSrc.x, y: dtSrc.y, vx: dtSrc.vx || 0, vy: dtSrc.vy || 0, hpFrac: dtSrc.hpFrac, visible: dtSrc.visible !== false } : null;
    if (dbgT && targetId == null) targetId = dbgT.id;
    return { ang: ang, goal: [goal[0], goal[1]], navGoal: [navGoal[0], navGoal[1]], weight: 0.15, cands: cands, mode: mode,
      cls: orng >= 1200 ? "long" : (orng <= 600 ? "melee" : "short"), known: known.length, near: near, hazards: hz.length,
      orng: orng, orngSrc: state.__vbOwnSrc || "defaut", dbgT: dbgT, brain: true, state: st, aura: aura, why: why,
      targetId: targetId, aim: aim, targetType: best ? best.type : (farTgt ? "hunt" : null), pathLen: pathRes.path.length, nodes: pathRes.nodes, targets: scored };''')

rep("""    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      var d = Math.hypot(e.x - ox, e.y - oy);
      if (d > orng * 1.35) continue;""",
"""    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.visible === false) continue; // v27 : ennemi non visible = position memorisee -> SEARCH, pas de combat fantome
      var d = Math.hypot(e.x - ox, e.y - oy);
      if (d > orng * 1.35) continue;""")

rep('''    reset: function () { memory = {}; lastTarget = null; lastT = 0; lastState = null; } };''',
'''    reset: function () { memory = {}; lastTarget = null; lastT = 0; lastState = null; patrol = { goal: null, idx: -1, t: 0 }; },
    patrol: function () { return patrol; } };''')

io.open("js/brain_v27.js", "w", encoding="utf-8", newline="\n").write(s)
print("brain_v27 written", len(s))

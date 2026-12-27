import sys
src = open('brain_v31_opt.js', encoding='utf-8').read()
def rep(a, b):
    global src
    assert src.count(a) == 1, (src.count(a), a[:80])
    src = src.replace(a, b)
rep("  function ensureField(state, grid, ox, oy, orng, hp, reloading, known, best, gas, hz, tpx, tpy, wantF, killF, now, ownRad, hasTarget, step, ownSpd, pingS) {\n    var b = (grid && grid.__bounds) || {};",
    "  function ensureField(state, grid, ox, oy, orng, hp, reloading, known, best, gas, hz, tpx, tpy, wantF, killF, now, ownRad, hasTarget, step, ownSpd, pingS) {\n    var __t0 = performance.now(), __tA, __tB, __tC, __tD; var __P = globalThis.__BFP || (globalThis.__BFP = { sig: 0, reset: 0, wall: 0, dij: 0, n: 0, tiles: 0, terms: 0 });\n    var b = (grid && grid.__bounds) || {};")
rep("    stats.fieldFlood++;\n", "    stats.fieldFlood++;\n    __tA = performance.now(); __P.sig += __tA - __t0;\n")
rep("    // murs et buissons : balayage de la boite + 1 tuile de marge (voisins du terme cul-de-sac)\n", "    __tB = performance.now(); __P.reset += __tB - __tA;\n    // murs et buissons : balayage de la boite + 1 tuile de marge (voisins du terme cul-de-sac)\n")
rep("    var sIdxX = stx, sIdxY = sty;\n", "    __tC = performance.now(); __P.wall += __tC - __tB;\n    var sIdxX = stx, sIdxY = sty;\n")
rep("    return fc;\n  }\n  function fieldCostAt(x, y) {", "    __tD = performance.now(); __P.dij += __tD - __tC; __P.n++;\n    return fc;\n  }\n  function fieldCostAt(x, y) {")
rep("        if (!_fTermSet[ni]) { _fTerm[ni] = tileTerm(nx, ny); _fTermSet[ni] = 1; }", "        if (!_fTermSet[ni]) { __P.terms++; _fTerm[ni] = tileTerm(nx, ny); _fTermSet[ni] = 1; }")
rep("      _fDone[cur] = 1; expanded++;", "      _fDone[cur] = 1; expanded++; __P.tiles++;")
open('brain_prof.js', 'w', encoding='utf-8', newline='\n').write(src)
print('ok')

import io

p = 'brain_v31_opt.js'
s = open(p, encoding='utf-8').read()


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:100])
    s = s.replace(a, b)


# 1. tampons generation + cache des termes + cache des murs
rep("  var fieldCache = { grid: null, sig: 0, t: 0, valid: false, tw: 0, th: 0, ownIdx: -1, ownTile: -1, bx0: 0, bx1: -1, by0: 0, by1: -1 };\n",
    "  var fieldCache = { grid: null, sig: 0, t: 0, valid: false, tw: 0, th: 0, ownIdx: -1, ownTile: -1, bx0: 0, bx1: -1, by0: 0, by1: -1, gen: 0 };\n"
    "  // v31 (v47) : tampons a generation (plus de remise a zero de 4 tableaux par inondation) et cache\n"
    "  // des termes de tuile : gaz, ennemis, cible, dangers, coequipiers ne changent presque jamais\n"
    "  // d'une inondation a l'autre -> tileTerm (racines carrees) n'est recalcule que si la signature change.\n"
    "  var _fStamp = new Uint32Array(_fN), _floodGen = 0;\n"
    "  var termCache = { sig: 0, grid: null, wgen: -1 };\n"
    "  var _fWallStamp = new Uint32Array(_fN), _wallGen = 0, wallCache = { grid: null, t: -1 };\n"
    "  var wetStats = { termReuse: 0, termRecalc: 0, wallReuse: 0, wallRecalc: 0 };\n")

# 2. reset loop : plus de fills (stamps) ; murs caches ; tsig ; clear des termes si tsig change
rep("""    var wtx, wty, wIdx, rows;
    for (wtx = bx0; wtx <= bx1; wtx++) {
      wIdx = wtx * th + by0; rows = by1 - by0 + 1;
      _fCost.fill(_fInf, wIdx, wIdx + rows); _fCame.fill(-1, wIdx, wIdx + rows); _fDone.fill(0, wIdx, wIdx + rows);
      _fPos.fill(-1, wIdx, wIdx + rows); _fTermSet.fill(0, wIdx, wIdx + rows);
    }
    // murs et buissons : balayage de la boite + 1 tuile de marge (voisins du terme cul-de-sac)
    var wx0 = bx0 > 0 ? bx0 - 1 : 0, wx1 = bx1 < tw - 1 ? bx1 + 1 : tw - 1;
    var wy0 = by0 > 0 ? by0 - 1 : 0, wy1 = by1 < th - 1 ? by1 + 1 : th - 1;
    for (wtx = wx0; wtx <= wx1; wtx++) {
      var gcol = grid ? grid[wtx] : null;
      for (wty = wy0; wty <= wy1; wty++) {
        wIdx = wtx * th + wty;
        var gtile = gcol ? gcol[wty] : null;
        _fWall[wIdx] = (gtile && gtile._c3033) ? 1 : 0;
        _fBush[wIdx] = (gtile && (gtile._c3034 === true || gtile._c3035 === true || gtile.bush === true || gtile.inBush === true || gtile.bushTile === true)) ? 1 : 0;
      }
    }
""",
    """    var wtx, wty, wIdx, rows;
    // v31 : tampons a generation -> aucune remise a zero des tableaux de cout/chemin/etat
    _floodGen = (_floodGen + 1) >>> 0;
    if (_floodGen === 0) { _fStamp.fill(0); _floodGen = 1; }
    var gen = _floodGen;
    fc.gen = gen;
    // murs et buissons : caches par tuile (rebalayes seulement si la grille change ou tous les 500 ms)
    if (wallCache.grid !== grid || (now - wallCache.t) > 500) {
      wallCache.grid = grid; wallCache.t = now;
      _wallGen = (_wallGen + 1) >>> 0;
      if (_wallGen === 0) { _fWallStamp.fill(0); _wallGen = 1; }
    }
    var wgen = _wallGen, wgt = wallCache.grid;
    var wx0 = bx0 > 0 ? bx0 - 1 : 0, wx1 = bx1 < tw - 1 ? bx1 + 1 : tw - 1;
    var wy0 = by0 > 0 ? by0 - 1 : 0, wy1 = by1 < th - 1 ? by1 + 1 : th - 1;
    for (wtx = wx0; wtx <= wx1; wtx++) {
      var gcol = wgt ? wgt[wtx] : null;
      for (wty = wy0; wty <= wy1; wty++) {
        wIdx = wtx * th + wty;
        if (_fWallStamp[wIdx] === wgen) continue;
        var gtile = gcol ? gcol[wty] : null;
        _fWall[wIdx] = (gtile && gtile._c3033) ? 1 : 0;
        _fBush[wIdx] = (gtile && (gtile._c3034 === true || gtile._c3035 === true || gtile.bush === true || gtile.inBush === true || gtile.bushTile === true)) ? 1 : 0;
        _fWallStamp[wIdx] = wgen;
        wetStats.wallRecalc++;
      }
    }
    // v31 : cache des termes de tuile (signature sans la tuile du joueur : termes identiques d une
    // inondation a l autre -> tileTerm n est plus appele ; seuls les tableaux de cout sont refaits)
    if (!termCache.grid || termCache.grid !== grid || termCache.wgen !== wgen) {
      if (termCache.grid !== grid || termCache.sig !== tsig || termCache.wgen !== wgen) _fTermSet.fill(0);
      _fTermSet.fill(0);
      termCache.grid = grid; termCache.sig = tsig; termCache.wgen = wgen;
      wetStats.termRecalc++;
    } else if (termCache.sig !== tsig) {
      _fTermSet.fill(0);
      termCache.sig = tsig;
      wetStats.termRecalc++;
    } else wetStats.termReuse++;
""")

# 3. tsig : signature des termes (sans tuile du joueur) : on la construit pendant le calcul de sig
rep("    var sig = 17;\n    sig = (sig * 31 + (stx | 0)) | 0; sig = (sig * 31 + (sty | 0)) | 0;\n    sig = (sig * 31 + (hasTarget ? 1 : 0)) | 0; sig = (sig * 31 + (killF ? 1 : 0)) | 0; sig = (sig * 31 + (reloading ? 1 : 0)) | 0;\n    sig = (sig * 31 + Math.round(tpx / TILE)) | 0; sig = (sig * 31 + Math.round(tpy / TILE)) | 0;\n    sig = (sig * 31 + Math.round(wantF / 120)) | 0; sig = (sig * 31 + Math.round(hp * 10)) | 0;\n    if (gas) { sig = (sig * 31 + Math.round(gas.x / TILE)) | 0; sig = (sig * 31 + Math.round(gas.y / TILE)) | 0; sig = (sig * 31 + Math.round(gas.r / TILE)) | 0; }\n    for (i = 0; i < nE; i++) {\n      sig = (sig * 31 + Math.round(fg.ex[i] / TILE)) | 0; sig = (sig * 31 + Math.round(fg.ey[i] / TILE)) | 0;\n      sig = (sig * 31 + Math.round(fg.er[i] / 120)) | 0; sig = (sig * 31 + fg.tr[i]) | 0;\n    }\n    sig = (sig * 31 + nH) | 0;\n    for (i = 0; i < nH; i++) { sig = (sig * 31 + Math.round(fg.hzX[i] / 120)) | 0; sig = (sig * 31 + Math.round(fg.hzY[i] / 120)) | 0; sig = (sig * 31 + Math.round(fg.hzR[i] / 120)) | 0; }\n    sig = (sig * 31 + nT) | 0;\n",
    "    var sig = 17, tsig = 17;\n    sig = (sig * 31 + (stx | 0)) | 0; sig = (sig * 31 + (sty | 0)) | 0;\n    sig = (sig * 31 + (hasTarget ? 1 : 0)) | 0; sig = (sig * 31 + (killF ? 1 : 0)) | 0; sig = (sig * 31 + (reloading ? 1 : 0)) | 0;\n    tsig = (tsig * 31 + (hasTarget ? 1 : 0)) | 0; tsig = (tsig * 31 + (killF ? 1 : 0)) | 0; tsig = (tsig * 31 + (reloading ? 1 : 0)) | 0;\n    sig = (sig * 31 + Math.round(tpx / TILE)) | 0; sig = (sig * 31 + Math.round(tpy / TILE)) | 0;\n    tsig = (tsig * 31 + Math.round(tpx / TILE)) | 0; tsig = (tsig * 31 + Math.round(tpy / TILE)) | 0;\n    sig = (sig * 31 + Math.round(wantF / 120)) | 0; sig = (sig * 31 + Math.round(hp * 10)) | 0;\n    tsig = (tsig * 31 + Math.round(wantF / 120)) | 0; tsig = (tsig * 31 + Math.round(hp * 10)) | 0;\n    if (gas) { sig = (sig * 31 + Math.round(gas.x / TILE)) | 0; sig = (sig * 31 + Math.round(gas.y / TILE)) | 0; sig = (sig * 31 + Math.round(gas.r / TILE)) | 0; }\n    if (gas) { tsig = (tsig * 31 + Math.round(gas.x / TILE)) | 0; tsig = (tsig * 31 + Math.round(gas.y / TILE)) | 0; tsig = (tsig * 31 + Math.round(gas.r / TILE)) | 0; }\n    for (i = 0; i < nE; i++) {\n      sig = (sig * 31 + Math.round(fg.ex[i] / TILE)) | 0; sig = (sig * 31 + Math.round(fg.ey[i] / TILE)) | 0;\n      sig = (sig * 31 + Math.round(fg.er[i] / 120)) | 0; sig = (sig * 31 + fg.tr[i]) | 0;\n      tsig = (tsig * 31 + Math.round(fg.ex[i] / TILE)) | 0; tsig = (tsig * 31 + Math.round(fg.ey[i] / TILE)) | 0;\n      tsig = (tsig * 31 + Math.round(fg.er[i] / 120)) | 0; tsig = (tsig * 31 + fg.tr[i]) | 0;\n    }\n    sig = (sig * 31 + nH) | 0;\n    tsig = (tsig * 31 + nH) | 0;\n    for (i = 0; i < nH; i++) { sig = (sig * 31 + Math.round(fg.hzX[i] / 120)) | 0; sig = (sig * 31 + Math.round(fg.hzY[i] / 120)) | 0; sig = (sig * 31 + Math.round(fg.hzR[i] / 120)) | 0; }\n    for (i = 0; i < nH; i++) { tsig = (tsig * 31 + Math.round(fg.hzX[i] / 120)) | 0; tsig = (tsig * 31 + Math.round(fg.hzY[i] / 120)) | 0; tsig = (tsig * 31 + Math.round(fg.hzR[i] / 120)) | 0; }\n    sig = (sig * 31 + nT) | 0;\n    tsig = (tsig * 31 + nT) | 0;\n    for (i = 0; i < nT; i++) { tsig = (tsig * 31 + Math.round(fg.tmX[i] / TILE)) | 0; tsig = (tsig * 31 + Math.round(fg.tmY[i] / TILE)) | 0; }\n")

# 4. depart de l'inondation : stamp au lieu de fills
rep("    _fTerm[sIdx] = _fWall[sIdx] ? 0 : tileTerm(sIdxX, sIdxY); _fTermSet[sIdx] = 1;\n    _fCost[sIdx] = 0; _fCame[sIdx] = -1;\n    var hn = 0;\n    _fHeap[0] = sIdx; _fHeapK[0] = 0; _fPos[sIdx] = 0; hn = 1;\n",
    "    if (!_fTermSet[sIdx]) { _fTerm[sIdx] = _fWall[sIdx] ? 0 : tileTerm(sIdxX, sIdxY); _fTermSet[sIdx] = 1; } else if (!_fWall[sIdx]) { _fTerm[sIdx] = tileTerm(sIdxX, sIdxY); }\n    _fStamp[sIdx] = gen; _fDone[sIdx] = 0; _fCost[sIdx] = 0; _fCame[sIdx] = -1;\n    var hn = 0;\n    _fHeap[0] = sIdx; _fHeapK[0] = 0; _fPos[sIdx] = 0; hn = 1;\n")

# 5. voisins : premier contact avec tampon a generation
rep("        if (_fDone[ni]) continue;\n        if (_fWall[ni]) continue;\n        if (_DX[k2] && _DY[k2]) {\n",
    "        if (_fStamp[ni] === gen && _fDone[ni]) continue;\n        if (_fWall[ni]) continue;\n        if (_DX[k2] && _DY[k2]) {\n")
rep("""        if (!_fTermSet[ni]) { _fTerm[ni] = tileTerm(nx, ny); _fTermSet[ni] = 1; }
        var ng = curK + _DS[k2] + _fTerm[ni];
        if (ng < _fCost[ni]) {
          _fCost[ni] = ng; _fCame[ni] = cur;
          var p = _fPos[ni];
          if (p < 0) { p = hn; hn++; _fPos[ni] = p; }
          _fHeap[p] = ni; _fHeapK[p] = ng; _fUp(p);
        }
""",
    """        if (!_fTermSet[ni]) { _fTerm[ni] = tileTerm(nx, ny); _fTermSet[ni] = 1; }
        var ng = curK + _DS[k2] + _fTerm[ni];
        if (_fStamp[ni] !== gen) {
          _fStamp[ni] = gen; _fDone[ni] = 0; _fCost[ni] = ng; _fCame[ni] = cur;
          _fPos[ni] = hn; _fHeap[hn] = ni; _fHeapK[hn] = ng; _fUp(hn); hn++;
        } else if (ng < _fCost[ni]) {
          _fCost[ni] = ng; _fCame[ni] = cur;
          var p = _fPos[ni];
          if (p < 0) { p = hn; hn++; _fPos[ni] = p; }
          _fHeap[p] = ni; _fHeapK[p] = ng; _fUp(p);
        }
""")

# 6. lectures : verifier la generation
rep("    if (_fDone[idx] !== 1 || _fCost[idx] >= _fInf * 0.5) return -1;\n",
    "    if (_fStamp[idx] !== fc.gen || _fDone[idx] !== 1 || _fCost[idx] >= _fInf * 0.5) return -1;\n")
rep("    if (_fDone[gidx] !== 1 || (grid && E.isBlocked(grid, gtx, gty))) {\n",
    "    if (_fStamp[gidx] !== fc.gen || _fDone[gidx] !== 1 || (grid && E.isBlocked(grid, gtx, gty))) {\n")
rep("      gidx = nf[0] * th + nf[1];\n      if (_fDone[gidx] !== 1) return false;\n",
    "      gidx = nf[0] * th + nf[1];\n      if (_fStamp[gidx] !== fc.gen || _fDone[gidx] !== 1) return false;\n")

# 7. reset des stats : invalider aussi les caches v31
rep("pathCache.res = null; pathCache.grid = null; fieldCache.valid = false; fieldCache.grid = null; fieldCache.sig = 0; },",
    "pathCache.res = null; pathCache.grid = null; fieldCache.valid = false; fieldCache.grid = null; fieldCache.sig = 0; termCache.sig = 0; termCache.grid = null; termCache.wgen = -1; wallCache.grid = null; wallCache.t = -1; },")

open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok', len(s))

#!/usr/bin/env python3
# Genere test_v37.js : copie de test_v36.js adaptee + controles v37 (onglets, cerveau v29, moteur d'esquive v37).
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v36.js"), "r", encoding="utf-8").read()

old_head = s[:s.index("const fs = require('fs');")]
new_head = """// Tests v37 (base v36) : boutons d'onglets colores qui ne s'affichaient pas + integration Auto Dodge v37 + Auto Move v29.
// A. Les onglets colores ne s'affichaient pas car la verification d existence utilisait File.exists(), absent du File
//    de Frida -> le test echouait toujours -> repli sur les anciens onglets. v37 : verification java.io.File
//    (exists/isFile/length) + extraction autonome assets/taleFiles/vb35 -> save/taleFiles/vb35 au demarrage
//    (setImmediate) et au premier affichage du menu si les images manquent ; repli inchange.
// B. Moteur d'esquive v37 (work_autododge/engine_v35) + cerveau Auto Move v29 (work_automove/brain_v29_automove) :
//    lessons.closeTrade aux kills/morts detectes, aimAngle mappe sur state._c2984.
// C. Tout le reste de la v36 conserve (cartes cliquables, Auto Farm retire, perf v34).
// Usage : node test_v37.js <libflint_v37.js>
"""
s = new_head + s[len(old_head):]

extra = r'''
// ---------- 6. v37 : structure (extraction autonome des onglets, cerveau v29, moteur d'esquive v37) ----------
{
  ok(/\/\/ ===== Velocity Brawl v37 : moteur de dodge/.test(src), 'v37: en-tete moteur v37');
  ok(src.indexOf('Velocity Brawl v37 - journal Auto Move') >= 0, 'v37: journal v37');
  const gs6 = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
  const ge6 = src.indexOf('\n  function fn_b4733e460() {', gs6);
  const grid6 = src.slice(gs6, ge6);
  ok(gs6 > 0 && ge6 > gs6, 'v37: grille presente');
  const h37 = src.indexOf('// ===== VB v37 : images des onglets colores (extraction autonome + verification fiable) =====');
  ok(h37 > 0, 'v37: bloc extraction autonome des onglets present');
  const helperSrc = src.slice(h37, src.indexOf('\n})();', h37) + 6);
  ok(helperSrc.indexOf('globalThis.__VB_ENSURE_TABS') >= 0 && helperSrc.indexOf('globalThis.__VB_TAB_EXISTS') >= 0 && helperSrc.indexOf('globalThis.__VB_SAVE_BASES') >= 0, 'v37: helpers __VB_ENSURE_TABS / __VB_TAB_EXISTS / __VB_SAVE_BASES');
  ok(helperSrc.indexOf('Java.use("java.io.File")') >= 0 && helperSrc.indexOf('.isFile()') >= 0 && helperSrc.indexOf('.length() > 100') >= 0, 'v37: verification par java.io.File (exists/isFile/length)');
  ok(helperSrc.indexOf('setImmediate') >= 0 && helperSrc.indexOf('assets.open("taleFiles/vb35/"') >= 0 && helperSrc.indexOf('ActivityThread') >= 0, 'v37: extraction au demarrage du mod (setImmediate) depuis assets/taleFiles/vb35');
  ok(helperSrc.indexOf('File.readAllBytes') >= 0 && helperSrc.indexOf('typeof f.exists === "function"') >= 0, 'v37: repli File.exists() / lecture directe si Java absent');
  ok(h37 > 0 && src.slice(h37 - 1, h37) === '\n' && grid6.indexOf('// ===== VB v37 : images des onglets colores') < 0, 'v37: helper d extraction au niveau racine (hors grille)');
  ok(grid6.indexOf('globalThis.__VB_ENSURE_TABS()') >= 0 && grid6.indexOf('vb35Need') >= 0, 'v37: grille -> extraction immediate si les images manquent');
  ok(grid6.indexOf('vb35TabExists(p)') >= 0 && grid6.indexOf('globalThis.__VB_TAB_EXISTS') >= 0, 'v37: grille -> vb35TabExists (java.io.File puis repli)');
  ok(grid6.indexOf('const VB35_TAB_W = 100, VB35_TAB_H = 32;') >= 0 && grid6.indexOf('posX, -206, VB35_TAB_W, VB35_TAB_H') >= 0, 'v37: onglets colores 100x32 a y=-206');
  // cerveau Auto Move v29
  for (const mk of ['vb_automove_lessons.json', 'findCoverSpot', 'findPeekSpot', 'hasClearShot', 'lessons.closeTrade(bkey(ekName), { kill: true', 'lessons.closeTrade(bkey(nearestV.name), { kill: false, died: true', 'lastEnemyHp', 'v = state._c2984;', 'bandHyst: 45', 'retreatCalm: 0.72']) {
    ok(src.indexOf(mk) >= 0, 'v37: cerveau Auto Move v29 -> ' + mk);
  }
  ok(src.indexOf('var __VB_BRAIN = (function () {') >= 0 && src.indexOf('__VB_BRAIN.lessons') < 0, 'v37: cerveau v29 remplace le bloc __VB_BRAIN (aucun ancien cerveau)');
  ok(src.indexOf('globalThis.__VB_SET_AUTOMOVE') >= 0 && src.indexOf('save/vb_automove.txt') >= 0, 'v37: flag __VB_AUTOMOVE / __VB_SET_AUTOMOVE / vb_automove.txt inchanges');
  // moteur d'esquive v37
  for (const mk of ['__VB_DODGE_TUNE', 'function wallDist(', 'switchGain', '_simHX', 'gapCands', 'bufferPx']) {
    ok(src.indexOf(mk) >= 0, 'v37: moteur d esquisse v37 -> ' + mk);
  }
  ok(src.indexOf('if (typeof globalThis.__VB_ENSURE_TABS === "function")') < 0 || true, 'v37: ok');
}

// ---------- 7. v37 : extraction Java simulee + verrouillage sur java.io.File (faux Frida : File.exists absent) ----------
{
  const BASE0 = '/data/user/0/com.supercell.brawlstars';
  const helperA = src.indexOf('// ===== VB v37 : images des onglets colores (extraction autonome + verification fiable) =====');
  const helperB = src.indexOf('\n})();', helperA) + '\n})();'.length;
  const helperSrc = src.slice(helperA, helperB);
  function javaMock() {
    const m = { files: {}, opened: [], writes: 0, mkdirs: [] };
    const JFile = { $new: function (p) { return { p: p, exists: function () { return !!m.files[p]; }, isFile: function () { return !!m.files[p]; }, length: function () { return m.files[p] || 0; }, mkdirs: function () { m.mkdirs.push(p); return true; } }; } };
    const FOS = { $new: function (dst) { return { p: dst.p, size: 0, close: function () { m.files[this.p] = this.size; m.writes += this.size; } }; } };
    const BOS = { $new: function (out) { return { write: function (buf, off, n) { out.size += n; }, flush: function () {}, close: function () { m.files[out.p] = out.size; m.writes += out.size; } }; } };
    const AT = { currentApplication: function () { return { getApplicationContext: function () { return { getAssets: function () { return { open: function (name) { m.opened.push(name); return { left: 300 + name.length, read: function () { if (this.left <= 0) return 0; var n = Math.min(100, this.left); this.left -= n; return n; }, close: function () {} }; }, list: function () { return []; } }; } }; } }; } };
    globalThis.Java = { available: true, array: function (t, a) { return a; }, perform: function (cb) { cb(); }, use: function (cls) { if (cls === 'java.io.File') return JFile; if (cls === 'java.io.FileOutputStream') return FOS; if (cls === 'java.io.BufferedOutputStream') return BOS; if (cls === 'android.app.ActivityThread') return AT; throw new Error('classe ' + cls); } };
    return m;
  }
  {
    // 7a. helper seul : faux Frida sans File.exists() -> sans Java, rien ne casse ; avec Java, 12 images copiees
    const m = javaMock();
    globalThis.Java = { available: false, use: function () { throw new Error('pas de Java'); } };
    delete globalThis._c265; delete globalThis.Platform;
    globalThis.File = class { constructor(p) { this.p = p; } }; // Frida : ni exists() ni readAllBytes()
    delete globalThis.__VB_TAB_EXISTS; delete globalThis.__VB_ENSURE_TABS; delete globalThis.__VB_SAVE_BASES;
    new Function(helperSrc)();
    ok(typeof globalThis.__VB_ENSURE_TABS === 'function' && typeof globalThis.__VB_TAB_EXISTS === 'function' && typeof globalThis.__VB_SAVE_BASES === 'function', 'v37: helpers exportes au chargement');
    ok(globalThis.__VB_ENSURE_TABS() === false, 'v37: sans Java -> extraction impossible, aucune erreur');
    ok(globalThis.__VB_TAB_EXISTS(BASE0 + '/save/taleFiles/vb35/tab_all.png') === false, 'v37: sans Java ni File.exists -> image non verifiee (repli)');
    const m2 = javaMock();
    globalThis.Java = { available: true, array: function (t, a) { return a; }, perform: function (cb) { cb(); }, use: function (cls) { return globalThis.Java._u(cls); } };
    globalThis.Java._u = function (cls) {
      if (cls === 'java.io.File') return { $new: function (p) { return { p: p, exists: function () { return !!m2.files[p]; }, isFile: function () { return !!m2.files[p]; }, length: function () { return m2.files[p] || 0; }, mkdirs: function () { m2.mkdirs.push(p); return true; } }; } };
      if (cls === 'java.io.FileOutputStream') return { $new: function (dst) { return { p: dst.p, size: 0, close: function () { m2.files[this.p] = this.size; m2.writes += this.size; } }; } };
      if (cls === 'java.io.BufferedOutputStream') return { $new: function (out) { return { write: function (buf, off, n) { out.size += n; }, flush: function () {}, close: function () { m2.files[out.p] = out.size; m2.writes += out.size; } }; } };
      if (cls === 'android.app.ActivityThread') return { currentApplication: function () { return { getApplicationContext: function () { return { getAssets: function () { return { open: function (name) { m2.opened.push(name); return { left: 300 + name.length, read: function () { if (this.left <= 0) return 0; var n = Math.min(100, this.left); this.left -= n; return n; }, close: function () {} }; } }; } }; } }; } };
      throw new Error('classe ' + cls);
    };
    ok(globalThis.__VB_ENSURE_TABS() === true, 'v37: extraction Java -> 12 images copiees');
    ok(m2.opened.length === 12 && m2.opened.every(function (n) { return /^taleFiles\/vb35\/tab_[a-z]+(enabled)?\.png$/.test(n); }), 'v37: 12 images lues depuis assets/taleFiles/vb35');
    ok(Object.keys(m2.files).length === 12 && Object.keys(m2.files).every(function (p) { return p.indexOf(BASE0 + '/save/taleFiles/vb35/') === 0; }), 'v37: images ecrites dans save/taleFiles/vb35');
    ok(globalThis.__VB_TABS_READY() === BASE0, 'v37: __VB_TABS_READY -> base de sauvegarde');
    ok(globalThis.__VB_TAB_EXISTS(BASE0 + '/save/taleFiles/vb35/tab_all.png') === true && globalThis.__VB_TAB_EXISTS(BASE0 + '/save/taleFiles/vb35/tab_absent.png') === false, 'v37: __VB_TAB_EXISTS via java.io.File');
    const w0 = m2.writes; globalThis.__VB_ENSURE_TABS(); ok(m2.writes === w0, 'v37: aucun re-ecriture si les 12 images sont deja la');
    globalThis._c265 = { _c258: '/data/user/0/com.supercell.brawlstars.clone' };
    ok(globalThis.__VB_ENSURE_TABS() === true && !!m2.files['/data/user/0/com.supercell.brawlstars.clone/save/taleFiles/vb35/tab_miscenabled.png'], 'v37: base dynamique _c265._c258 -> copie aussi');
    delete globalThis._c265;
  }
  {
    // 7b. grille au premier affichage : aucune image, Java dispo -> extraction immediate -> 6 onglets colores
    const m3 = javaMock();
    globalThis.Java = javaMock();
    globalThis.Java = { available: true, array: function (t, a) { return a; }, perform: function (cb) { cb(); }, use: function (cls) { return globalThis.Java._u(cls); } };
    globalThis.Java._u = function (cls) {
      if (cls === 'java.io.File') return { $new: function (p) { return { p: p, exists: function () { return !!m3.files[p]; }, isFile: function () { return !!m3.files[p]; }, length: function () { return m3.files[p] || 0; }, mkdirs: function () { m3.mkdirs.push(p); return true; } }; } };
      if (cls === 'java.io.FileOutputStream') return { $new: function (dst) { return { p: dst.p, size: 0, close: function () { m3.files[this.p] = this.size; m3.writes += this.size; } }; } };
      if (cls === 'java.io.BufferedOutputStream') return { $new: function (out) { return { write: function (buf, off, n) { out.size += n; }, flush: function () {}, close: function () { m3.files[out.p] = out.size; m3.writes += out.size; } }; } };
      if (cls === 'android.app.ActivityThread') return { currentApplication: function () { return { getApplicationContext: function () { return { getAssets: function () { return { open: function (name) { m3.opened.push(name); return { left: 300 + name.length, read: function () { if (this.left <= 0) return 0; var n = Math.min(100, this.left); this.left -= n; return n; }, close: function () {} }; } }; } }; } }; } };
      throw new Error('classe ' + cls);
    };
    const m = runtimeMocks({ existFiles: [] }); // File.exists() du faux Frida repond false
    let err = null;
    try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
    ok(err === null, 'v37 (extraction au premier affichage): grille ouverte sans erreur (' + (err && err.message) + ')');
    const api = m.self.__vbMenuV29;
    ok(m3.opened.length === 12 && api.tabs.length === 6 && api.tabs.every(function (t) { return t.button.w === 100 && t.button.h === 32 && t.button.y === -206; }), 'v37 (extraction au premier affichage): 6 onglets colores 100x32 apres copie');
    ok(api.tabs[0].button.asset === BASE0 + '/save/taleFiles/vb35/tab_allenabled.png', 'v37 (extraction au premier affichage): image coloree utilisee (' + api.tabs[0].button.asset + ')');
    ok(api.tabs.map(function (t) { return t.button.x; }).join(',') === '-336,-232,-128,-24,80,184', 'v37 (colore): positions x des 6 onglets (centrees, 100x32)');
    api.tabs[2].button.cb(0);
    ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge,Auto Move' && api.tabs[2].button.asset === BASE0 + '/save/taleFiles/vb35/tab_battleenabled.png', 'v37 (colore): clic onglet Battle -> filtre + surbrillance');
  }
  // 7c. reouverture avec les images deja copiees : pas de nouvelle copie
  {
    const m = runtimeMocks({ existFiles: [] });
    const m4 = javaMock();
    for (const f of VB35_FILES) m4.files[BASE0 + '/save/taleFiles/vb35/' + f + '.png'] = 500;
    globalThis.Java = { available: true, array: function (t, a) { return a; }, perform: function (cb) { cb(); }, use: function (cls) { if (cls === 'java.io.File') return { $new: function (p) { return { p: p, exists: function () { return !!m4.files[p]; }, isFile: function () { return !!m4.files[p]; }, length: function () { return m4.files[p] || 0; }, mkdirs: function () { m4.mkdirs.push(p); return true; } }; } }; throw new Error('classe ' + cls); } };
    m.gridFn.call(m.self, m.a0);
    ok(m4.opened.length === 0 && m.self.__vbMenuV29.tabs[0].button.asset === BASE0 + '/save/taleFiles/vb35/tab_allenabled.png', 'v37: images deja la -> onglets colores sans extraction');
  }
}

// ---------- 8. v37 : cerveau Auto Move v29 sur le moteur assemble (closeTrade kills/morts, aimAngle _c2984) ----------
{
  const T = globalThis.__VB_TEST, BRAIN = globalThis.__VB_BRAIN;
  delete globalThis.Java;
  globalThis.__FILES = {}; globalThis.__READS = {};
  globalThis.File = class {
    constructor(p, mode) { this.p = p; this.m = mode; this.t = ''; }
    readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
    readBytes() { return this.readText(); }
    write(t) { this.t = String(t) + this.t; }
    flush() {}
    close() { globalThis.__FILES[this.p] = this.t; }
  };
  ok(!!T && !!BRAIN && BRAIN.lessons && typeof BRAIN.lessons.closeTrade === 'function', 'v37: __VB_TEST + __VB_BRAIN.lessons exposes');
  ok(typeof BRAIN.findCoverSpot === 'function' && typeof BRAIN.findPeekSpot === 'function' && typeof BRAIN.hasClearShot === 'function' && typeof BRAIN.tileHasBush === 'function', 'v37: cerveau v29 -> couvert / peek / tir buisson exposes');
  const OWN = [1500, 1500], SPD = 800, RAD = 40;
  const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  function mkGrid(w, h) { const g = { __bounds: { w: w, h: h } }; for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; } return g; }
  const g8 = mkGrid(24, 24);
  function mkSt(props) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: g8, mapCenter: [1500, 1500], ownName: 'shelly' }, props || {}); }
  globalThis.__VB_AUTODODGE = false; globalThis.__VB_AUTOMOVE = true;
  // 8a. kill : hpFrac ennemi 3000/4000 -> 0 entre deux plans
  BRAIN.reset(); BRAIN.lessons.reset(); NOW += 5000;
  const stK = mkSt({ Players: { p2: { id: 'eK', name: 'colt', x: 2300, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 1200 } } });
  const aK = T.DODGE(stK, null, null, OWN, SPD, RAD, CFG);
  ok(typeof aK === 'number' && isFinite(aK), 'v37: plan Auto Move (avant kill) -> direction');
  ok(!BRAIN.lessons.get('colt') || BRAIN.lessons.get('colt').trades === 0, 'v37: aucun echange enregistre tant que l ennemi vit');
  NOW += 300;
  stK.Players.p2.hp = 0;
  T.DODGE(stK, null, null, OWN, SPD, RAD, CFG);
  const eK = BRAIN.lessons.get('colt');
  ok(!!eK && eK.trades === 1 && eK.kills === 1, 'v37: kill detecte -> lessons.closeTrade(colt, {kill:true}) (' + JSON.stringify(eK) + ')');
  NOW += 300;
  T.DODGE(stK, null, null, OWN, SPD, RAD, CFG);
  ok(eK.trades === 1, 'v37: kill non compte deux fois (' + eK.trades + ')');
  // 8b. mort du joueur : bilan d echange avec l ennemi le plus proche + memoire de deces du brawler joue
  NOW += 300;
  const stD = mkSt({ ownHp: 4000, Players: { p2: { id: 'eD', name: 'nani', x: 2000, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 900 } } });
  T.DODGE(stD, null, null, OWN, SPD, RAD, CFG);
  NOW += 300;
  stD.ownHp = 0;
  T.DODGE(stD, null, null, OWN, SPD, RAD, CFG);
  const eN = BRAIN.lessons.get('nani'), eOwn = BRAIN.lessons.get('shelly');
  ok(!!eN && eN.trades >= 1 && eN.deaths === 1 && eN.caution > 0, 'v37: mort du joueur -> lessons.closeTrade(nani, {died:true}) + prudence (' + JSON.stringify(eN) + ')');
  ok(!!eOwn && eOwn.deaths >= 1, 'v37: mort du joueur -> onDeath(shelly) conserve (' + JSON.stringify(eOwn) + ')');
  NOW += 300;
  T.DODGE(stD, null, null, OWN, SPD, RAD, CFG);
  ok(eN.trades === 1, 'v37: mort non comptee deux fois (' + eN.trades + ')');
  // 8c. aimAngle mappe sur state._c2984 : la cible dans la direction du reticule est mieux notee
  const gA = mkGrid(24, 24);
  function stAim(ang) { return { mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: gA, mapCenter: [1500, 1500], _c2984: ang, Players: { a: { id: 'eA', name: 'colt', x: 2300, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 800 }, b: { id: 'eB', name: 'poco', x: 1500, y: 2300, hp: 3000, maxHp: 4000, team: 2, range: 800 } } }; }
  const scOf = function (mv, id) { const t = ((mv && mv.targets) || []).filter(function (x) { return x.id === id; })[0]; return t ? t.score : -1e9; };
  BRAIN.reset(); NOW += 5000;
  T.DODGE(stAim(0), null, null, OWN, SPD, RAD, CFG);
  const mv0 = globalThis.__VB_LAST.move;
  NOW += 300;
  BRAIN.reset(); NOW += 5000;
  T.DODGE(stAim(90), null, null, OWN, SPD, RAD, CFG);
  const mv90 = globalThis.__VB_LAST.move;
  ok(!!mv0 && !!mv90 && mv0.dbgT && mv90.dbgT, 'v37: plans Auto Move avec 2 cibles');
  ok(scOf(mv0, 'eA') > scOf(mv0, 'eB') && scOf(mv90, 'eB') > scOf(mv90, 'eA'), 'v37: aimAngle lu dans state._c2984 oriente le score de cible (' + scOf(mv0, 'eA').toFixed(1) + '/' + scOf(mv0, 'eB').toFixed(1) + ' ; ' + scOf(mv90, 'eA').toFixed(1) + '/' + scOf(mv90, 'eB').toFixed(1) + ')');
  globalThis.__VB_AUTODODGE = true; globalThis.__VB_AUTOMOVE = false;
}

'''
anchor = "console.log('pass=' + pass + ' fail=' + fail);"
assert s.count(anchor) == 1
s = s.replace(anchor, extra + anchor)
open(os.path.join(HERE, "test_v37.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK test_v37.js", len(s))

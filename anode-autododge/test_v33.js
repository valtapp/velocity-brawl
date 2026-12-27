// Tests v34 : Auto Move au clic simple (carte "Auto Move", sans page), Auto Farm BRF supprime,
// Auto Dodge supprime (page + entree) et moteur fige sur Anode + Velocity (save/vb_engine.txt = both),
// veilleur d'interface allege (menu ouvert seulement, 10 Hz), moteur allege (scan partage, A* cache, journal sur demande).
// Usage : node test_v34.js <libflint_v34.js>
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
let NOW = 1700000000000;
Date.now = () => NOW;
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

// ---------- 0. structure du JS ----------
{
  ok(/\/\/ ===== Velocity Brawl v34 : moteur de dodge/.test(src), 'v34: en-tete moteur v34/v34');
  ok(/Velocity Brawl v34 - journal Auto Move \(1 maj\/s\)/.test(src), 'v34: journal Auto Move (sans BRF)');
  ok(src.indexOf('__VB_FARM') < 0, 'v34: plus aucune reference a __VB_FARM');
  ok(src.indexOf('vb_farm') < 0 && src.indexOf('farm_v26') < 0 && src.indexOf('__VB_FARM_TICK') < 0, 'v34: plus de fichier ni de tick Auto Farm');
  ok(src.indexOf('"Auto Move BRF"') < 0 && src.indexOf('"Auto Farm BRF"') < 0, 'v34: plus de carte "Auto Move BRF" ni "Auto Farm BRF"');
  ok(src.indexOf('// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====') >= 0, 'v34: cerveau v28 conserve');
  ok(src.indexOf('// ===== VB v29 : relire l\'etat reel de chaque fonction') >= 0, 'v34: synchro des cartes en place');
  // cartes
  const ci = src.indexOf('// ===== VB v29/v34 : carte Auto Move');
  ok(ci > 0, 'v34: bloc carte Auto Move present');
  const seg = src.slice(ci, ci + 800);
  ok(seg.indexOf('name: "Auto Move", category: "Combat"') >= 0, 'v34: carte "Auto Move" (Combat)');
  ok(seg.indexOf('globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE)') >= 0, 'v34: carte Auto Move -> bascule directe du flag');
  ok(seg.indexOf('return !!globalThis.__VB_AUTOMOVE') >= 0, 'v34: carte Auto Move -> etat relu dans le vrai flag');
  ok(/_obj_3087\.push\(\{\n\s+name: "Auto Move"[\s\S]{0,400}\}\);/.test(src), 'v34: la carte Auto Move est la seule carte Velocity ajoutee');
  // Auto Dodge retire
  ok(src.indexOf('_obj_3087.push(_obj_3088, _obj_3089, _obj_3100,') >= 0, 'v34: Auto Dodge retire de la liste du menu');
  ok(src.indexOf('r0["Auto Dodge"] = r1;') < 0, 'v34: plus aucune page Auto Dodge dans la table des sous-pages');
  ok(src.indexOf('// ===== VB v30 : page Auto Dodge') < 0 && src.indexOf('// ===== VB v32 : pages Auto Dodge') < 0, 'v34: page Auto Dodge retiree');
  ok(src.indexOf('__VB_AD_REFRESH') < 0 && src.indexOf('__VB_V32') < 0, 'v34: plus de pages v32 ni de rappel __VB_AD_REFRESH');
  ok(src.indexOf('// VB v34 : page Auto Dodge supprimee') >= 0, 'v34: marqueur de suppression de la page');
  // moteur fige
  ok(src.indexOf('// ===== Velocity Brawl v34 : moteur d\'esquive fige sur la fusion Anode + Velocity =====') >= 0, 'v34: bloc moteur fige present');
  // veilleur
  ok(src.indexOf('// ===== VB v34 : veilleur d\'interface allege') >= 0, 'v34: veilleur allege present');
  ok(src.indexOf("// ===== VB v30 : veilleur d'interface") < 0, 'v34: ancien veilleur retire');
  // grille v30 : regression v31 (_c2607) et methode CONFIGURATION
  const gs0 = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
  const ge0 = src.indexOf('\n  function fn_b4733e460() {', gs0);
  const grid0 = src.slice(gs0, ge0);
  ok(grid0.indexOf('self._c2607') < 0, 'v34: la grille n ecrase pas _c2607');
  ok(src.indexOf('  _obj_2724._c2607 = fn_b47346a10;') >= 0, 'v34: methode _c2607 de CONFIGURATION intacte');
}

// ---------- 1. moteur d'esquive fige sur "both" + save/vb_engine.txt force ----------
{
  globalThis.__FILES = {};
  globalThis.__READS = { 'C:/test/save/vb_engine.txt': 'anode' }; // ancien choix sauvegarde
  globalThis.File = class {
    constructor(p, mode) { this.p = p; this.m = mode; this.t = ''; }
    readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
    readBytes() { return this.readText(); }
    write(t) { this.t = String(t) + this.t; }
    flush() {}
    close() { globalThis.__FILES[this.p] = this.t; }
  };
  globalThis.Config = { configPath: 'C:/test/save/configp.config' };
  delete globalThis.__VB_ENGINE;
  globalThis.__VB_SET_ENG = null;
  const a = src.indexOf("// ===== Velocity Brawl v34 : moteur d'esquive fige sur la fusion Anode + Velocity =====");
  const b = src.indexOf('\n})();', a) + '\n})();'.length;
  new Function(src.slice(a, b))();
  ok(globalThis.__VB_ENGINE === 'both', 'moteur: "both" (Anode + Velocity) au demarrage');
  ok(globalThis.__FILES['C:/test/save/vb_engine.txt'] === 'both', 'moteur: save/vb_engine.txt force sur "both" (ancien choix "anode" ecrase)');
  ok(globalThis.__VB_SET_ENG('anode') === 'both' && globalThis.__VB_ENGINE === 'both', 'moteur: __VB_SET_ENG("anode") ramene a "both"');
  ok(globalThis.__FILES['C:/test/save/vb_engine.txt'] === 'both', 'moteur: fichier reste "both" apres demande "anode"');
  ok(globalThis.__VB_SET_ENG('velocity') === 'both' && globalThis.__VB_ENGINE === 'both', 'moteur: __VB_SET_ENG("velocity") ramene a "both"');
  ok(globalThis.__VB_ENG_PATH() === 'C:/test/save/vb_engine.txt', 'moteur: chemin save/vb_engine.txt');
}

// ---------- 2. veilleur d'interface : menu ferme = rien, menu ouvert = 10 Hz au plus ----------
{
  let sync = 0, r188 = 0, r210 = 0;
  globalThis.vr_188 = function () { r188++; };
  globalThis.vr_210 = function () { r210++; };
  globalThis.FrameTicks = [];
  const mod = { _c2562: null, _c2566: null, __vbMenuV30: { syncAll: function () { sync++; } } };
  globalThis.ModMenuUI = { _c1339: mod };
  const a = src.indexOf("// ===== VB v34 : veilleur d'interface allege");
  const b = src.indexOf('\n})();', a) + '\n})();'.length;
  new Function(src.slice(a, b))();
  const tick = globalThis.__VB_UI_TICK;
  ok(typeof tick === 'function' && FrameTicks.indexOf(tick) >= 0 && FrameTicks.filter(function (f) { return f === tick; }).length === 1, 'veilleur: pousse une seule fois dans FrameTicks');
  NOW = 1000;
  for (let i = 0; i < 50; i++) { NOW += 16; tick(); }
  ok(sync === 0 && r188 === 0 && r210 === 0, 'veilleur: menu ferme -> aucun rafraichissement (' + sync + '/' + r188 + '/' + r210 + ')');
  mod._c2562 = { menu: 1 }; // menu ouvert (grille)
  NOW = 10000; tick();
  ok(sync === 1 && r188 === 0 && r210 === 0, 'veilleur: menu ouvert -> cartes relues (1)');
  NOW = 10050; tick();
  ok(sync === 1, 'veilleur: moins de 100 ms -> pas de nouveau rafraichissement');
  NOW = 10099; tick();
  ok(sync === 1, 'veilleur: 99 ms -> pas de nouveau rafraichissement');
  NOW = 10100; tick();
  ok(sync === 2, 'veilleur: 100 ms -> rafraichissement (10 Hz)');
  let n = 0;
  for (let i = 0; i < 100; i++) { NOW += 5; tick(); n++; } // 500 ms
  ok(sync === 2 + 5, 'veilleur: 500 ms a 1 appel par image -> 5 rafraichissements au plus (' + (sync - 2) + ')');
  mod._c2566 = ['X-Ray']; // page de reglage ouverte
  NOW = 20000; tick();
  ok(r188 === 1 && r210 === 1 && sync === 7, 'veilleur: page ouverte -> pages de reglage relues, cartes non touchees');
  mod._c2562 = null;
  NOW = 30000; tick();
  ok(r188 === 1 && sync === 7, 'veilleur: menu referme -> plus rien');
  ok(src.indexOf('vr_188()') >= 0 && src.indexOf('__VB_AD_REFRESH') < 0, 'veilleur: plus de rappel des pages v32');
}

// ---------- 3. grille du menu (v30) : Auto Move au clic simple, 5 cartes, plus d Auto Dodge ----------
{
  const gs = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
  const ge = src.indexOf('\n  function fn_b4733e460() {', gs);
  const gridSrc = src.slice(gs, ge);
  globalThis.__X = false; globalThis.__AIM = false; globalThis.__VB_AUTOMOVE = false;
  const items = [
    { name: 'X-Ray', category: 'Combat', plus: false, description: 'voit les ennemis', _c1201: function () { return !!globalThis.__X; }, _c1131: function () { globalThis.__X = !globalThis.__X; } },
    { name: 'Aim Bot', category: 'Combat', plus: false, description: 'vise', _c1201: function () { return !!globalThis.__AIM; }, _c1131: function () { globalThis.__AIM = !globalThis.__AIM; } },
    { name: 'Auto Move', category: 'Combat', plus: false, description: 'deplacement auto', _c1201: function () { return !!globalThis.__VB_AUTOMOVE; }, _c1131: function () { globalThis.__VB_AUTOMOVE = !globalThis.__VB_AUTOMOVE; } },
    { name: 'Font', category: 'Visual', plus: false, description: 'police', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Theme', category: 'Visual', plus: false, description: 'theme', _c1201: function () { return false; }, _c1131: function () {} }
  ];
  globalThis.ModMenuItems = items;
  globalThis.translateName = function (s) { return s; };
  globalThis.translateDesc = function (s) { return s; };
  globalThis.Locale = { search: 'Rechercher' };
  globalThis.TaleAssets = { _c1391: function (k) { return 'asset:' + k; } };
  globalThis.FrameTicks = [];
  globalThis.NativeAPI = { _c255: { _c1060: { _c1062: function () {} } } };
  function Scroll(w, h, n) { this.ptr = { add: function () { return { writeU8: function () {} }; }, isNull: function () { return false; } }; this._c1453 = function () {}; this._c1059 = function (x, y) { this.x = x; this.y = y; }; this._c1121 = function () {}; }
  globalThis._c1119 = Scroll;
  function Text(parent, x, y, txt, size) { this.x = x; }
  globalThis.Text = Text;
  function Btn(parent, asset, x, y, w, h, cb) {
    this.asset = asset; this.x = x; this.y = y; this.w = w; this.h = h; this.cb = cb; this.button = this;
    this.ptr = { add: function () { return { writeU8: function () {} }; } };
    this._c1563 = function (a) { this.asset = a; };
  }
  globalThis._c1561 = Btn;
  function SearchBar(parent, x, y, ph, size, a, cb) { this.ptr = { add: function () { return { writeU8: function () {} }; } }; this._c1319 = function () {}; }
  globalThis._c1560 = SearchBar;
  let cardSeq = 0;
  function Card(parent, x, y, title, desc, icon, cb) {
    this.parent = parent; this.title = title; this.desc = desc; this.onClick = cb; this.state = 'disabled'; this.x = x; this.y = y;
    this.id = ++cardSeq;
    this.ptr = { add: function () { return { writeU8: function () {} }; } };
    this._c1090 = function () {};
    this._c1059 = function (x, y) { this.x = x; this.y = y; };
    this._c1581 = function () { this.state = 'enabled'; };
    this._c1576 = function () { this.state = 'disabled'; };
    this._c1585 = function (s) { this.state = s; };
  }
  globalThis._c1564 = Card;
  const self = {
    _c1975: [], _c2601: null, _c2600: null, _c2561: null, _c2562: null, _c2563: null, _c2564: null, _c2565: null, _c2566: null,
    _c2603: function () { return ''; },
    _c1745: function () { return {}; }, // table des sous-pages : aucune pour "Auto Move"
    _c1744: function () {},
    opened: 0,
    _c2576: function () { this.opened++; return 1; }, // ouverture de page (ne doit pas etre appelee par Auto Move)
    _c1357: function () { const l = this._c2601 || []; for (let i = 0; i < l.length; i++) { try { l[i](); } catch (_) {} } }
  };
  const a0 = { fake: 'target' };
  const gridFn = new Function('a0', gridSrc + '\nreturn fn_createModMenuCategories_0x701b4735ba90.call(this, a0);');
  gridFn.call(self, a0);
  const api = self.__vbMenuV29;
  ok(!!api && api.entries.length === 5, 'grille: 5 cartes (X-Ray, Aim Bot, Auto Move, Font, Theme) (' + (api ? api.entries.length : '?') + ')');
  ok(api.entries.map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot,Auto Move,Font,Theme', 'grille: plus d Auto Dodge ni Auto Farm dans le catalogue (' + api.entries.map(function (e) { return e.title; }).join(',') + ')');
  ok(api.tabs.length === 6 && api.tabs[0]._c1081 === 'All Mods', 'grille v30: 6 onglets de categorie');
  ok(self.__vbMenuV30 === api, 'grille: alias v30 expose au veilleur');
  const runTicks = function () { const ts = FrameTicks.slice(); for (let i = 0; i < ts.length; i++) ts[i](); };
  runTicks();
  const cardOf = function (name) { return api.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  ok(cardOf('Auto Move').state === 'disabled', 'grille: Auto Move eteint au depart');
  // clic simple : bascule directe, pas de page
  cardOf('Auto Move').onClick(0);
  ok(globalThis.__VB_AUTOMOVE === true && cardOf('Auto Move').state === 'enabled', 'Auto Move: clic simple -> actif, carte verte');
  ok(self.opened === 0, 'Auto Move: aucune page ouverte');
  cardOf('Auto Move').onClick(0);
  ok(globalThis.__VB_AUTOMOVE === false && cardOf('Auto Move').state === 'disabled', 'Auto Move: second clic -> eteint, carte eteinte');
  cardOf('Auto Move').onClick(0);
  ok(globalThis.__VB_AUTOMOVE === true && cardOf('Auto Move').state === 'enabled', 'Auto Move: troisieme clic -> actif');
  // etat reel redessine
  globalThis.__VB_AUTOMOVE = false; api.gridSync();
  ok(cardOf('Auto Move').state === 'disabled', 'Auto Move: changement externe -> carte eteinte');
  globalThis.__VB_AUTOMOVE = true; api.gridSync();
  ok(cardOf('Auto Move').state === 'enabled', 'Auto Move: changement externe -> carte verte');
  // page de reglage ouverte : cartes non touchees
  self._c2566 = ['X-Ray']; globalThis.__VB_AUTOMOVE = false; api.gridSync();
  ok(cardOf('Auto Move').state === 'enabled', 'grille: pendant qu une page est ouverte, les cartes ne sont pas touchees');
  self._c2566 = null; api.gridSync();
  ok(cardOf('Auto Move').state === 'disabled', 'grille: retour au menu -> etat reel redessine');
  // categories et recherche
  api.selectCategory('Combat', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 3, 'grille: onglet Combat -> 3 cartes');
  api.applySearch('auto');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Move', 'grille: recherche "auto" -> Auto Move seulement');
  api.selectCategory('All Mods', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 5, 'grille: retour a Tous -> 5 cartes');
  api.selectCategory('Visual', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 2 && api.tabs[3].button.asset.indexOf('enabled') >= 0, 'grille: onglet Visual -> 2 cartes, onglet en surbrillance');
  // reouverture
  globalThis.__VB_AUTOMOVE = true;
  FrameTicks.length = 0;
  gridFn.call(self, a0);
  const api2 = self.__vbMenuV29;
  const c2 = function (name) { return api2.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  ok(c2('Auto Move').state === 'enabled' && c2('Font').state === 'disabled', 'grille: reouverture -> etat reel relu');
  runTicks(); gridFn.call(self, a0);
  ok(FrameTicks.length === 2 && FrameTicks[1] === self.__vbMenuV29.gridSync, 'grille: tick de synchro ajoute a chaque ouverture (' + FrameTicks.length + ')');
  runTicks();
  ok(FrameTicks.length === 1, 'grille: ancien tick retire quand la grille change (' + FrameTicks.length + ')');
}

// ---------- 4. moteur v34 : fusion par defaut, scan partage, dangers reutilises, A* en cache, journal sur demande ----------
{
  globalThis.__FILES = {};
  globalThis.__READS = {};
  const filesWritten = [];
  globalThis.File = class {
    constructor(p, mode) { this.p = p; this.m = mode; this.t = ''; }
    readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
    readBytes() { return this.readText(); }
    write(t) { this.t = String(t) + this.t; }
    flush() {}
    close() { globalThis.__FILES[this.p] = this.t; filesWritten.push(this.p); }
  };
  globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
  delete globalThis.__VB_ENGINE;
  delete globalThis.__VB_DEBUG;
  const m = src.match(/\/\/ ===== Velocity Brawl v34 : moteur de dodge/);
  if (!m) throw new Error('bloc moteur v34 introuvable');
  new Function(src.slice(m.index) + '\n//# sourceURL=engine_v34.js')();
  const T = globalThis.__VB_TEST;
  const BRAIN = globalThis.__VB_BRAIN;
  const OWN = [450, 450], SPD = 800, RAD = 40;
  const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  function makeGrid(w, h) { const g = { __bounds: { w: w, h: h } }; for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; } return g; }
  function mkState(props) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: null, mapCenter: [1500, 1500] }, props || {}); }
  const fileCount = function () { return filesWritten.length; };

  ok(T.FARM === undefined && globalThis.__VB_FARM === undefined && globalThis.__VB_FARM_TICK === undefined, 'moteur: Auto Farm absent (__VB_FARM, tick, test)');
  ok(typeof T.ENG.collectShared === 'function' && typeof T.ENG.scanStats === 'function', 'moteur: scan partage expose');

  // journal : rien tant que le debug n est pas demande
  const grid = makeGrid(10, 10);
  const st = mkState({ _c1012: grid, Players: { p2: { id: 'e1', x: 1500, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 1200 } } });
  NOW = 1700000000000;
  const nFiles0 = fileCount();
  const r0 = globalThis.__VB_DBG_FLUSH__(st, OWN, SPD, RAD, 0, 0);
  ok(r0 === '' && fileCount() === nFiles0, 'journal: debug non demande -> aucune ecriture, aucun texte');
  ok(filesWritten.indexOf('C:/test/save/vb_automove_debug.txt') < 0, 'journal: vb_automove_debug.txt non ecrit sans demande');
  // DBG explicite (tests) force l ecriture
  const txt = T.DBG(st, OWN, SPD, RAD, 0, 0);
  ok(/Velocity Brawl v34 - journal Auto Move \(1 maj\/s\)/.test(txt), 'journal: DBG force -> titre v34 Auto Move');
  ok(globalThis.__FILES['C:/test/save/vb_automove_debug.txt'] === txt, 'journal: DBG force -> fichier ecrit');
  // debug demande par flag global : 1 mise a jour par seconde au plus
  NOW += 2000;
  const txtA = globalThis.__VB_DBG_FLUSH__(st, OWN, SPD, RAD, 0, 0);
  ok(txtA === '', 'journal: toujours rien sans demande (meme apres 1 s)');
  globalThis.__VB_DEBUG = true; globalThis.__VB_DEBUG_RESET();
  const txtB = globalThis.__VB_DBG_FLUSH__(st, OWN, SPD, RAD, 0, 0);
  ok(typeof txtB === 'string' && txtB.indexOf('Velocity Brawl v34 - journal Auto Move') >= 0, 'journal: __VB_DEBUG=true -> journal ecrit');
  NOW += 300;
  const txtC = globalThis.__VB_DBG_FLUSH__(st, OWN, SPD, RAD, 0, 0);
  ok(txtC === txtB, 'journal: moins de 1 s -> pas de nouvelle ecriture (texte en cache)');
  delete globalThis.__VB_DEBUG; globalThis.__VB_DEBUG_RESET();

  // Auto Move actif, moteur non defini -> fusion "both" par defaut, direction donnee
  globalThis.__VB_AUTOMOVE = true;
  BRAIN.reset(); BRAIN.statsReset();
  NOW += 5000;
  globalThis.__VB_LAST = null;
  const a1 = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(typeof a1 === 'number' && isFinite(a1), 'fusion: moteur non defini -> "both" par defaut, direction (' + a1 + ')');
  ok(globalThis.__VB_LAST && globalThis.__VB_LAST.move && globalThis.__VB_LAST.move.brain === true, 'fusion: plan Auto Move utilise');
  ok(globalThis.__VB_LAST && globalThis.__VB_LAST.hz === globalThis.__VB_LAST.move.hzList, 'dangers: liste du decor reutilisee (pas de 2e lecture)');

  // scan partage : 2 appels dans la meme image -> 1 seul scan
  T.ENG.scanReset();
  NOW += 100;
  T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  let ss = T.ENG.scanStats();
  ok(ss.scans === 1 && ss.reuse === 1, 'scan partage: 2 lectures meme image -> 1 scan, 1 reutilisation (' + ss.scans + '/' + ss.reuse + ')');
  NOW += 40;
  T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ss = T.ENG.scanStats();
  ok(ss.scans === 2, 'scan partage: apres 40 ms -> nouveau scan (' + ss.scans + ')');
  // position differente -> nouveau scan
  NOW += 5;
  T.DODGE(st, null, null, [452, 451], SPD, RAD, CFG);
  ss = T.ENG.scanStats();
  ok(ss.scans === 2, 'scan partage: position a moins de 2 px -> meme scan (' + ss.scans + ')');

  // A* : cache (meme grille, memes tuiles, < 300 ms)
  const g2 = makeGrid(30, 30);
  const st2 = mkState({ _c1012: g2, mode: 'generic' });
  BRAIN.reset(); BRAIN.statsReset();
  NOW += 1000;
  globalThis.__VB_AUTOMOVE = true;
  T.DODGE(st2, null, null, [1500, 1500], SPD, RAD, CFG);
  const p1 = BRAIN.pathStats();
  NOW += 60; // v34 : plan Auto Move a 20 Hz (50 ms), chemin A* encore en cache (< 300 ms)
  T.DODGE(st2, null, null, [1500, 1500], SPD, RAD, CFG);
  const p2 = BRAIN.pathStats();
  ok(p2.plan === 2, 'A*: 2 plans appeles (' + p2.plan + ')');
  if (p1.pathCalls > 0) {
    ok(p2.pathCalls === p1.pathCalls && p2.pathReuse === 1, 'A*: 2e plan meme image -> chemin en cache, pas de nouveau A* (' + p1.pathCalls + ' -> ' + p2.pathCalls + ', reutilisations ' + p2.pathReuse + ')');
  } else {
    ok(true, 'A*: trajet court (pas de A*)');
  }
  NOW += 400;
  T.DODGE(st2, null, null, [1500, 1500], SPD, RAD, CFG);
  const p3 = BRAIN.pathStats();
  ok(p3.pathCalls === p2.pathCalls || p3.pathCalls === p2.pathCalls + 1, 'A*: apres 300 ms le chemin peut etre recalcule (' + p2.pathCalls + ' -> ' + p3.pathCalls + ')');

  // tampons A* reutilises : findPath reste correct apres plusieurs appels
  const blocked = [];
  for (let y = 0; y < 10; y++) if (y !== 8) blocked.push([5, y]);
  const gw = makeGrid(10, 10);
  for (const t of blocked) gw[t[0]][t[1]]._c3033 = true;
  const ra = BRAIN.findPath(gw, 750, 1650, 2850, 1650, null);
  const rb = BRAIN.findPath(gw, 2850, 1650, 750, 1650, null);
  const rc = BRAIN.findPath(gw, 750, 1650, 2850, 1650, null);
  ok(ra.path.length > 0 && rb.path.length > 0 && rc.path.length === ra.path.length, 'A*: tampons reutilises -> resultats identiques (' + ra.path.length + '/' + rb.path.length + '/' + rc.path.length + ')');
  globalThis.__VB_AUTOMOVE = false;
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

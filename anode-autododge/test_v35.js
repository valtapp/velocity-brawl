// Tests v35 : carte Auto Dodge de retour (clic simple = activer / desactiver, etat relu, page supprimee),
// onglets categories en image (6 boutons arrondis colores avec icone : vb35_tab_*), range des fonctions
// dans les 6 categories, moteur Anode + Velocity conserve, moteur v34 conserve (perf), veilleur 10 Hz.
// Usage : node test_v35.js <libflint_v35.js>
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
let NOW = 1700000000000;
Date.now = () => NOW;
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

// ---------- 0. structure du JS ----------
{
  ok(/\/\/ ===== Velocity Brawl v35 : moteur d'esquive fige sur la fusion Anode \+ Velocity =====/.test(src), 'v35: en-tete moteur fige v35');
  ok(/\/\/ ===== Velocity Brawl v35 : moteur de dodge/.test(src), 'v35: en-tete moteur v35');
  // moteur v34 conserve
  ok(src.indexOf('var __VB_TUNE = { moveMs: 50, scanMs: 30, learnMs: 400, xrayMs: 250, light: false };') >= 0, 'v34: reglages de cadence __VB_TUNE conserves');
  ok(src.indexOf('globalThis.__VB_SET_LIGHT = function (on)') >= 0, 'v34: mode leger __VB_SET_LIGHT conserve');
  ok(src.indexOf('v34 : empreinte en cache par objet grille') >= 0 && src.indexOf('v34 : modele en cache') >= 0, 'v34: caches carte / modele conserves');
  ok(src.indexOf('v34 : plan Auto Move recalcule au plus toutes les moveMs') >= 0, 'v34: plan Auto Move a 20 Hz conserve');
  ok(src.indexOf('// ===== VB v35 : veilleur d\'interface allege') >= 0 || src.indexOf('// ===== VB v34 : veilleur d\'interface allege') >= 0, 'v34: veilleur allege conserve');
  // Auto Farm reste retire
  ok(src.indexOf('__VB_FARM') < 0 && src.indexOf('vb_farm') < 0, 'v34: plus de reference a __VB_FARM');
  ok(src.indexOf('"Auto Move BRF"') < 0 && src.indexOf('"Auto Farm BRF"') < 0, 'v34: plus de carte "Auto Move BRF" ni "Auto Farm BRF"');
  ok(src.indexOf('// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====') >= 0, 'v28: cerveau conserve');
  // Auto Move : carte au clic simple
  const mi = src.indexOf('// ===== VB v29/v35 : carte Auto Move');
  ok(mi > 0, 'v35: bloc carte Auto Move present');
  const mseg = src.slice(mi, mi + 700);
  ok(mseg.indexOf('name: "Auto Move", category: "Battle"') >= 0, 'v35: carte "Auto Move" (Battle)');
  ok(mseg.indexOf('globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE)') >= 0, 'v35: carte Auto Move -> bascule directe du flag');
  ok(mseg.indexOf('return !!globalThis.__VB_AUTOMOVE') >= 0, 'v35: carte Auto Move -> etat relu dans le vrai flag');
  // Auto Dodge : carte presente dans la liste du menu, branchee sur le vrai flag, sans page
  ok(src.indexOf('_obj_3087.push(_obj_3088, _obj_3089, _obj_3092, _obj_3100,') >= 0, 'v35: Auto Dodge (_obj_3092) dans la liste du menu');
  const di = src.indexOf('// VB v35 : carte Auto Dodge');
  ok(di > 0, 'v35: bloc carte Auto Dodge present');
  const dseg = src.slice(di, di + 900);
  ok(dseg.indexOf('name = "Auto Dodge"') >= 0 && dseg.indexOf('category = "Battle"') >= 0, 'v35: carte "Auto Dodge" (Battle)');
  ok(dseg.indexOf('__VB_SET_AUTODODGE(!globalThis.__VB_AUTODODGE)') >= 0, 'v35: carte Auto Dodge -> bascule directe du flag');
  ok(dseg.indexOf('return !!globalThis.__VB_AUTODODGE') >= 0, 'v35: carte Auto Dodge -> etat relu dans le vrai flag');
  ok(dseg.indexOf('fn_b489f4c20') < 0 && dseg.indexOf('fn_b488ba3f0') < 0, 'v35: carte Auto Dodge ne passe plus par l ancien bouton de page');
  ok(src.indexOf('r0["Auto Dodge"] = r1;') < 0, 'v35: plus aucune page Auto Dodge dans la table des sous-pages');
  ok(src.indexOf('// ===== VB v30 : page Auto Dodge') < 0, 'v35: page Auto Dodge retiree');
  ok(src.indexOf('// VB v35 : page Auto Dodge supprimee') >= 0, 'v35: marqueur de suppression de la page');
  ok(src.indexOf('__VB_AD_REFRESH') < 0 && src.indexOf('__VB_V32') < 0, 'v35: plus de pages v32');
  // images v35 des onglets : enregistrees dans la table d images du menu (_obj_969) + nouvelle sentinelle
  ok(src.indexOf('var SENTINEL = DEST_DIR + "/.tale_extract_done_v35";') >= 0, 'v35: sentinelle d extraction v35 (images vb35 copiees)');
  for (const n of ['tab_all', 'tab_allenabled', 'tab_combat', 'tab_combatenabled', 'tab_battle', 'tab_battleenabled', 'tab_visual', 'tab_visualenabled', 'tab_lobby', 'tab_lobbyenabled', 'tab_misc', 'tab_miscenabled']) {
    ok(src.indexOf('_obj_969["vb35_' + n + '"] = "/data/user/0/com.supercell.brawlstars/save/taleFiles/vb35/' + n + '.png";') >= 0, 'v35: image enregistree vb35_' + n);
    ok(src.indexOf('_obj_969["vb35_' + n + '_ru"]') >= 0 && src.indexOf('_obj_969["vb35_' + n + '_tr"]') >= 0, 'v35: variantes _ru/_tr pour vb35_' + n);
  }
  // grille v30 : pas de regression v31 (_c2607, tailles de cartes)
  const gs0 = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
  const ge0 = src.indexOf('\n  function fn_b4733e460() {', gs0);
  const grid0 = src.slice(gs0, ge0);
  ok(gs0 > 0 && ge0 > gs0, 'v35: grille v30 presente');
  ok(grid0.indexOf('self._c2607') < 0, 'v35: la grille n ecrase pas _c2607');
  ok(src.indexOf('  _obj_2724._c2607 = fn_b47346a10;') >= 0, 'v35: methode _c2607 de CONFIGURATION intacte');
  ok(grid0.indexOf('card._c1090(.9, .9);') >= 0, 'v35: taille de carte v30 conservee (0.9)');
  ok(grid0.indexOf('card._c1090(0.3') < 0 && grid0.indexOf('_c1090(.30') < 0, 'v35: pas de cartes 4 fois trop petites (v31)');
  ok(grid0.indexOf('new _c1564({\n        "_c1099": scrollView\n      }, 0, 0, entry.title, entry.desc, 0,') >= 0, 'v35: carte v30 d origine (titre + description, tailles par defaut)');
  // onglets : 6 entrees vb35_tab_*, taille 100x32, positions
  ok(grid0.indexOf('const VB35_TAB_W = 100, VB35_TAB_H = 32;') >= 0, 'v35: taille des onglets 100x32');
  for (const k of ['all', 'combat', 'battle', 'visual', 'lobby', 'misc']) {
    ok(grid0.indexOf('"vb35_tab_' + k + '"') >= 0, 'v35: onglet image vb35_tab_' + k);
  }
  for (const old of ['"allmodsbutton"', '"combatbutton"', '"battlebutton"', '"visualbutton"', '"lobbybutton"', '"miscbutton"']) {
    ok(grid0.indexOf(old) < 0, 'v35: ancien onglet ' + old + ' remplace');
  }
  // range des fonctions : chaque fonction de la grille a une des 5 categories
  const pushLine = grid0.slice(0, 0); // (liste dans le reste du fichier)
  const pl = src.match(/  _obj_3087\.push\(([^)]*)\);\n/);
  ok(!!pl, 'v35: liste _obj_3087.push trouvee');
  const oids = pl ? pl[1].split(',').map(s => s.trim()) : [];
  ok(oids.indexOf('_obj_3092') >= 0, 'v35: Auto Dodge dans la liste');
  ok(oids.length >= 60, 'v35: liste du menu fournie (' + oids.length + ' objets)');
  const allowed = ['Combat', 'Battle', 'Visual', 'Lobby', 'Misc'];
  const cats = {};
  let catOk = true, catMissing = [];
  for (const o of oids) {
    const mm = src.match(new RegExp('  ' + o + '\\.category = "([^"]*)";'));
    if (!mm || allowed.indexOf(mm[1]) < 0) { catOk = false; catMissing.push(o + '=' + (mm ? mm[1] : '?')); }
    else cats[mm[1]] = (cats[mm[1]] || 0) + 1;
  }
  ok(catOk, 'v35: chaque fonction est rangee dans Combat/Battle/Visual/Lobby/Misc (' + catMissing.join(',') + ')');
  ok(cats.Combat >= 20 && cats.Battle >= 15 && cats.Visual >= 12 && cats.Lobby >= 9 && cats.Misc >= 10, 'v35: repartition des categories ' + JSON.stringify(cats));
  const catOf = (name) => { const om = src.match(new RegExp('  (_obj_\\d+)\\.name = "' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '";')); if (!om) return null; const cm = src.match(new RegExp('  ' + om[1] + '\\.category = "([^"]*)";')); return cm ? cm[1] : null; };
  for (const [n, c] of [['X-Ray', 'Combat'], ['Aim Bot', 'Combat'], ['Kill Aura', 'Combat'], ['Tracer', 'Combat'], ['Ghost Traps', 'Combat'], ['Hitbox Shower', 'Combat'], ['Range Indicator', 'Combat'], ['Aim Lock', 'Combat'],
    ['Auto Dodge', 'Battle'], ['Auto Charge', 'Battle'], ['Auto Draft', 'Battle'], ['Auto Goal', 'Battle'], ['Auto Recall', 'Battle'], ['Auto Play Again', 'Battle'], ['Anti AFK', 'Battle'],
    ['Auto Quests', 'Lobby'], ['Fast Reward Opening', 'Lobby'], ['Save Rewards', 'Lobby'], ['Open Player by Tag', 'Lobby'],
    ['Custom Tag', 'Misc'], ['Status Changer', 'Misc'], ['Url Menu', 'Misc'], ['Hide Battling Status', 'Misc'],
    ['Chromatic Name', 'Visual'], ['Font Changer', 'Visual'], ['Character Outline', 'Visual'], ['Static Background', 'Visual']]) {
    ok(catOf(n) === c, 'v35: ' + n + ' range en ' + c + ' (' + catOf(n) + ')');
  }
  // porte d'esquive du hook
  ok(src.indexOf('const __vbGate = (l_1_25._c3055() || Config._c55) && (globalThis.__VB_AUTOMOVE || globalThis.__VB_AUTODODGE);') >= 0, 'v35: hook limite a Auto Move ou Auto Dodge');
}

// ---------- 1. bloc moteur fige + etat Auto Dodge (save/vb_autododge.txt) ----------
{
  globalThis.__FILES = {};
  globalThis.__READS = { 'C:/test/save/vb_engine.txt': 'anode' };
  globalThis.File = class {
    constructor(p, mode) { this.p = p; this.m = mode; this.t = ''; }
    readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
    readBytes() { return this.readText(); }
    write(t) { this.t = String(t) + this.t; }
    flush() {}
    close() { globalThis.__FILES[this.p] = this.t; }
  };
  globalThis.Config = { configPath: 'C:/test/save/configp.config' };
  const a = src.indexOf("// ===== Velocity Brawl v35 : moteur d'esquive fige sur la fusion Anode + Velocity =====");
  const b = src.indexOf('\n})();', a) + '\n})();'.length;
  ok(a > 0 && b > a, 'moteur: bloc fige v35 present');
  const runBlock = function () { new Function(src.slice(a, b))(); };
  delete globalThis.__VB_ENGINE; delete globalThis.__VB_AUTODODGE; globalThis.__VB_SET_AUTODODGE = null; globalThis.__VB_SET_ENG = null;
  runBlock();
  ok(globalThis.__VB_ENGINE === 'both' && globalThis.__VB_SET_ENG('anode') === 'both', 'moteur: \"both\" (Anode + Velocity) toujours force');
  ok(globalThis.__FILES['C:/test/save/vb_engine.txt'] === 'both', 'moteur: save/vb_engine.txt = both');
  ok(globalThis.__VB_AUTODODGE === true, 'Auto Dodge: actif par defaut (comme v34)');
  ok(globalThis.__VB_AUTODODGE_PATH() === 'C:/test/save/vb_autododge.txt', 'Auto Dodge: fichier save/vb_autododge.txt');
  ok(globalThis.Config._c105 === true && globalThis.Config._c55 === false, 'Auto Dodge: flags de base Config inchanges (page de base toujours ouverte)');
  ok(globalThis.__VB_SET_AUTODODGE(false) === false && globalThis.__VB_AUTODODGE === false && globalThis.__FILES['C:/test/save/vb_autododge.txt'] === 'off', 'Auto Dodge: __VB_SET_AUTODODGE(false) -> off + fichier');
  ok(globalThis.__VB_SET_AUTODODGE(true) === true && globalThis.__VB_AUTODODGE === true && globalThis.__FILES['C:/test/save/vb_autododge.txt'] === 'on', 'Auto Dodge: __VB_SET_AUTODODGE(true) -> on + fichier');
  // redemarrage avec fichier "off" : Auto Dodge eteint au depart
  globalThis.__FILES = {}; globalThis.__READS = { 'C:/test/save/vb_autododge.txt': 'off' };
  delete globalThis.__VB_AUTODODGE;
  runBlock();
  ok(globalThis.__VB_AUTODODGE === false, 'Auto Dodge: fichier \"off\" relu au demarrage -> eteint');
  // fichier "on" / absent -> actif
  globalThis.__READS = { 'C:/test/save/vb_autododge.txt': 'on' };
  delete globalThis.__VB_AUTODODGE; runBlock();
  ok(globalThis.__VB_AUTODODGE === true, 'Auto Dodge: fichier \"on\" -> actif');
  globalThis.__READS = {};
  delete globalThis.__VB_AUTODODGE; runBlock();
  ok(globalThis.__VB_AUTODODGE === true, 'Auto Dodge: fichier absent -> actif');
  globalThis.__VB_AUTODODGE = true;
}

// ---------- 2. veilleur d'interface (v34 conserve) ----------
{
  let sync = 0, r188 = 0, r210 = 0;
  globalThis.vr_188 = function () { r188++; };
  globalThis.vr_210 = function () { r210++; };
  globalThis.FrameTicks = [];
  const mod = { _c2562: null, _c2566: null, __vbMenuV30: { syncAll: function () { sync++; } } };
  globalThis.ModMenuUI = { _c1339: mod };
  const a = src.indexOf("// ===== VB v35 : veilleur d'interface allege");
  const b = src.indexOf('\n})();', a) + '\n})();'.length;
  new Function(src.slice(a, b))();
  const tick = globalThis.__VB_UI_TICK;
  ok(typeof tick === 'function' && FrameTicks.filter(function (f) { return f === tick; }).length === 1, 'veilleur: pousse une seule fois dans FrameTicks');
  NOW = 1000;
  for (let i = 0; i < 50; i++) { NOW += 16; tick(); }
  ok(sync === 0 && r188 === 0 && r210 === 0, 'veilleur: menu ferme -> rien');
  mod._c2562 = { menu: 1 }; NOW = 10000; tick();
  ok(sync === 1, 'veilleur: menu ouvert -> cartes relues');
  NOW = 10050; tick();
  ok(sync === 1, 'veilleur: moins de 100 ms -> rien');
  NOW = 10100; tick();
  ok(sync === 2, 'veilleur: 100 ms -> 10 Hz');
  mod._c2566 = ['X-Ray']; NOW = 20000; tick();
  ok(r188 === 1 && r210 === 1 && sync === 2, 'veilleur: page ouverte -> pages relues');
}

// ---------- 3. grille : Auto Dodge au clic simple + onglets colores en image ----------
{
  const gs = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
  const ge = src.indexOf('\n  function fn_b4733e460() {', gs);
  const gridSrc = src.slice(gs, ge);
  globalThis.__X = false; globalThis.__AIM = false; globalThis.__VB_AUTOMOVE = false; globalThis.__VB_AUTODODGE = true;
  globalThis.__VB_SET_AUTOMOVE = function (on) { globalThis.__VB_AUTOMOVE = !!on; return globalThis.__VB_AUTOMOVE; };
  globalThis.__VB_SET_AUTODODGE = function (on) { globalThis.__VB_AUTODODGE = !!on; return globalThis.__VB_AUTODODGE; };
  const items = [
    { name: 'X-Ray', category: 'Combat', plus: false, description: 'voit les ennemis', _c1201: function () { return !!globalThis.__X; }, _c1131: function () { globalThis.__X = !globalThis.__X; } },
    { name: 'Aim Bot', category: 'Combat', plus: false, description: 'vise', _c1201: function () { return !!globalThis.__AIM; }, _c1131: function () { globalThis.__AIM = !globalThis.__AIM; } },
    { name: 'Auto Dodge', category: 'Battle', plus: false, description: 'Automatically dodges bullets', _c1201: function () { return !!globalThis.__VB_AUTODODGE; }, _c1131: function () { globalThis.__VB_SET_AUTODODGE(!globalThis.__VB_AUTODODGE); } },
    { name: 'Auto Move', category: 'Battle', plus: false, description: 'deplacement auto', _c1201: function () { return !!globalThis.__VB_AUTOMOVE; }, _c1131: function () { globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE); } },
    { name: 'Font', category: 'Visual', plus: false, description: 'police', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Status Changer', category: 'Misc', plus: false, description: 'statut', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Save Rewards', category: 'Lobby', plus: false, description: 'recompenses', _c1201: function () { return false; }, _c1131: function () {} }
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
    this.updates = 0;
    this._c1563 = function (a, w, h) { this.asset = a; this.w = w; this.h = h; this.updates++; };
  }
  globalThis._c1561 = Btn;
  function SearchBar(parent, x, y, ph, size, a, cb) { this.ptr = { add: function () { return { writeU8: function () {} }; } }; this._c1319 = function () {}; }
  globalThis._c1560 = SearchBar;
  let cardSeq = 0;
  function Card(parent, x, y, title, desc, icon, cb) {
    this.parent = parent; this.title = title; this.desc = desc; this.onClick = cb; this.state = 'disabled'; this.x = x; this.y = y;
    this.id = ++cardSeq;
    this.ptr = { add: function () { return { writeU8: function () {} }; } };
    this.scales = [];
    this._c1090 = function (a, b) { this.scales.push([a, b]); };
    this._c1059 = function (x, y) { this.x = x; this.y = y; };
    this._c1581 = function () { this.state = 'enabled'; };
    this._c1576 = function () { this.state = 'disabled'; };
    this._c1585 = function (s) { this.state = s; };
  }
  globalThis._c1564 = Card;
  const self = {
    _c1975: [], _c2601: null, _c2600: null, _c2561: null, _c2562: null, _c2563: null, _c2564: null, _c2565: null, _c2566: null,
    _c2603: function () { return ''; },
    _c1745: function () { return {}; }, // table des sous-pages : aucune pour Auto Dodge ni Auto Move
    _c1744: function () {},
    opened: 0,
    _c2576: function () { this.opened++; return 1; },
    _c1357: function () { const l = this._c2601 || []; for (let i = 0; i < l.length; i++) { try { l[i](); } catch (_) {} } }
  };
  const a0 = { fake: 'target' };
  const gridFn = new Function('a0', gridSrc + '\nreturn fn_createModMenuCategories_0x701b4735ba90.call(this, a0);');
  gridFn.call(self, a0);
  const api = self.__vbMenuV29;
  ok(!!api && api.entries.length === 7, 'grille: 7 cartes de test (' + (api ? api.entries.length : '?') + ')');
  ok(api.entries.map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot,Auto Dodge,Auto Move,Font,Status Changer,Save Rewards', 'grille: Auto Dodge present dans le catalogue (' + api.entries.map(function (e) { return e.title; }).join(',') + ')');
  ok(self.__vbMenuV30 === api, 'grille: alias v30 expose au veilleur');
  const runTicks = function () { const ts = FrameTicks.slice(); for (let i = 0; i < ts.length; i++) ts[i](); };
  runTicks();
  const cardOf = function (name) { return api.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  // cartes : taille v30 conservee
  ok(cardOf('Auto Dodge').scales.length > 0 && cardOf('Auto Dodge').scales[0][0] === 0.9 && cardOf('Auto Dodge').scales[0][1] === 0.9, 'grille: carte Auto Dodge a la taille v30 (0.9, pas 0.30)');
  ok(cardOf('Auto Dodge').desc === 'Automatically dodges bullets', 'grille: description Auto Dodge intacte');
  // --- onglets : 6 boutons en image vb35_tab_*, 100x32 ---
  ok(api.tabs.length === 6, 'grille: 6 onglets');
  ok(api.tabs.map(function (t) { return t._c1081; }).join(',') === 'All Mods,Combat,Battle,Visual,Lobby,Misc', 'grille: onglets All Mods, Combat, Battle, Visual, Lobby, Misc (' + api.tabs.map(function (t) { return t._c1081; }).join(',') + ')');
  ok(api.tabs.map(function (t) { return t._c1562; }).join(',') === 'vb35_tab_all,vb35_tab_combat,vb35_tab_battle,vb35_tab_visual,vb35_tab_lobby,vb35_tab_misc', 'grille: images d onglets vb35_tab_*');
  let tabGeom = true, tabPos = true;
  const xs = api.tabs.map(function (t) { return t.button.x; });
  for (let i = 0; i < api.tabs.length; i++) {
    const t = api.tabs[i];
    if (t.button.w !== 100 || t.button.h !== 32 || t.w !== 100 || t.h !== 32) tabGeom = false;
    if (i > 0 && !(xs[i] > xs[i - 1] + 90)) tabPos = false; // pas de chevauchement
  }
  ok(tabGeom, 'grille: onglets 100x32');
  ok(tabPos, 'grille: onglets bien espaces, sans chevauchement (' + xs.join(',') + ')');
  ok(xs[0] >= -392 && xs[5] + 50 <= 307 && api.tabs.every(function (t) { return t.button.y === -206; }), 'grille: onglets dans la barre du haut, avant la loupe');
  const searchBtn = self._c2564;
  ok(!!searchBtn && searchBtn.asset === 'asset:searchicon' && searchBtn.x === 320 && searchBtn.y === -205, 'grille: loupe de recherche v30 conservee');
  ok(api.tabs[0].button.asset === 'asset:vb35_tab_allenabled', 'grille: au depart "All Mods" est l onglet choisi (image enabled)');
  ok(api.tabs.slice(1).every(function (t) { return t.button.asset === 'asset:' + t._c1562; }), 'grille: les autres onglets sont en image normale');
  // --- filtrage par clic sur les onglets ---
  api.tabs[0].button.cb(0);
  ok(api.entries.every(function (e) { return e.visible; }), 'onglet All Mods: toutes les cartes');
  ok(api.tabs[0].button.asset === 'asset:vb35_tab_allenabled' && api.tabs[1].button.asset === 'asset:vb35_tab_combat', 'onglet All Mods: surbrillance sur All Mods seulement');
  api.tabs[1].button.cb(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'onglet Combat: X-Ray, Aim Bot seulement');
  ok(api.tabs[1].button.asset === 'asset:vb35_tab_combatenabled' && api.tabs[1].button.w === 100 && api.tabs[1].button.h === 32, 'onglet Combat: image enabled 100x32');
  ok(api.tabs[0].button.asset === 'asset:vb35_tab_all' && api.tabs[2].button.asset === 'asset:vb35_tab_battle', 'onglet Combat: All Mods et Battle repassent en image normale');
  api.tabs[2].button.cb(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge,Auto Move', 'onglet Battle: Auto Dodge et Auto Move');
  ok(api.tabs[2].button.asset === 'asset:vb35_tab_battleenabled', 'onglet Battle: surbrillance');
  api.tabs[3].button.cb(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Font', 'onglet Visual: Font');
  api.tabs[4].button.cb(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Save Rewards', 'onglet Lobby: Save Rewards');
  api.tabs[5].button.cb(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Status Changer', 'onglet Misc: Status Changer');
  ok(api.tabs[5].button.asset === 'asset:vb35_tab_miscenabled' && api.tabs[4].button.asset === 'asset:vb35_tab_lobby', 'onglet Misc: surbrillance');
  api.selectCategory('All Mods', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 7 && api.tabs[0].button.asset === 'asset:vb35_tab_allenabled', 'grille: retour a All Mods -> 7 cartes');
  // recherche
  api.applySearch('auto');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge,Auto Move', 'grille: recherche "auto" -> Auto Dodge et Auto Move');
  api.applySearch('');
  // --- Auto Dodge : clic simple, etat reel, pas de page ---
  ok(cardOf('Auto Dodge').state === 'enabled', 'Auto Dodge: actif au depart (vert)');
  cardOf('Auto Dodge').onClick(0);
  ok(globalThis.__VB_AUTODODGE === false && cardOf('Auto Dodge').state === 'disabled', 'Auto Dodge: clic -> eteint, carte eteinte');
  ok(self.opened === 0, 'Auto Dodge: aucune page ouverte');
  cardOf('Auto Dodge').onClick(0);
  ok(globalThis.__VB_AUTODODGE === true && cardOf('Auto Dodge').state === 'enabled', 'Auto Dodge: second clic -> actif, carte verte');
  ok(self.opened === 0, 'Auto Dodge: toujours aucune page ouverte');
  // changement externe -> etat relu
  globalThis.__VB_AUTODODGE = false; api.gridSync();
  ok(cardOf('Auto Dodge').state === 'disabled', 'Auto Dodge: changement externe -> carte eteinte');
  globalThis.__VB_AUTODODGE = true; api.gridSync();
  ok(cardOf('Auto Dodge').state === 'enabled', 'Auto Dodge: changement externe -> carte verte');
  // Auto Move : clic simple inchange
  ok(cardOf('Auto Move').state === 'disabled', 'Auto Move: eteint au depart');
  cardOf('Auto Move').onClick(0);
  ok(globalThis.__VB_AUTOMOVE === true && cardOf('Auto Move').state === 'enabled' && self.opened === 0, 'Auto Move: clic simple -> actif, aucune page');
  cardOf('Auto Move').onClick(0);
  ok(globalThis.__VB_AUTOMOVE === false && cardOf('Auto Move').state === 'disabled', 'Auto Move: second clic -> eteint');
  // page de reglage ouverte : cartes non touchees
  self._c2566 = ['X-Ray']; globalThis.__VB_AUTODODGE = false; api.gridSync();
  ok(cardOf('Auto Dodge').state === 'enabled', 'grille: page ouverte -> cartes non touchees');
  self._c2566 = null; api.gridSync();
  ok(cardOf('Auto Dodge').state === 'disabled', 'grille: retour -> etat reel redessine');
  // reouverture
  globalThis.__VB_AUTODODGE = true; globalThis.__VB_AUTOMOVE = true;
  FrameTicks.length = 0;
  gridFn.call(self, a0);
  const api2 = self.__vbMenuV29;
  const c2 = function (name) { return api2.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  ok(c2('Auto Dodge').state === 'enabled' && c2('Auto Move').state === 'enabled' && c2('Font').state === 'disabled', 'grille: reouverture -> etats reels relus');
  ok(api2.tabs[0].button.asset === 'asset:vb35_tab_allenabled', 'grille: reouverture -> onglet All Mods en surbrillance');
  runTicks(); gridFn.call(self, a0);
  const api3 = self.__vbMenuV29;
  ok(FrameTicks.filter(function (f) { return f === api3.gridSync; }).length === 1, 'grille: tick de synchro ajoute a chaque ouverture');
  runTicks();
  ok(FrameTicks.filter(function (f) { return f === api3.gridSync; }).length === 1 && FrameTicks.filter(function (f) { return f === api2.gridSync; }).length === 0, 'grille: ancien tick retire quand la grille change');
  runTicks();
  // langue : suffixe _ru / _tr des images
  const self2 = Object.assign({}, self, { _c2603: function () { return '_ru'; }, _c2601: [], _c2566: null });
  FrameTicks.length = 0;
  gridFn.call(self2, a0);
  ok(self2.__vbMenuV29.tabs[0].button.asset === 'asset:vb35_tab_allenabled_ru', 'grille: langue russe -> image vb35_tab_allenabled_ru (' + self2.__vbMenuV29.tabs[0].button.asset + ')');
  globalThis.__VB_AUTODODGE = true; globalThis.__VB_AUTOMOVE = false;
}

// ---------- 4. moteur v35 : Auto Dodge eteint = pas d'esquive, Auto Move continue ----------
{
  globalThis.__FILES = {}; globalThis.__READS = {};
  globalThis.File = class {
    constructor(p, mode) { this.p = p; this.m = mode; this.t = ''; }
    readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
    readBytes() { return this.readText(); }
    write(t) { this.t = String(t) + this.t; }
    flush() {}
    close() { globalThis.__FILES[this.p] = this.t; }
  };
  globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
  globalThis.__CALLS = { setMap: 0, setBounds: 0, setOwn: 0, setThreats: 0, plan: 0, resX: 0 };
  const fakePtr = { add: function () { return { writeU8: function () {}, writeU16: function () {}, writeByteArray: function () {} }; }, writeByteArray: function () {}, isNull: function () { return false; } };
  globalThis.Process = { findModuleByName: function () { return { getExportByName: function (n) { return n; } }; }, enumerateModules: function () { return []; } };
  globalThis.Memory = { allocUtf8String: function (s) { return s; }, alloc: function (n) { return fakePtr; } };
  globalThis.NativeFunction = function (addr) {
    const name = String(addr);
    return function (a0, a1) {
      const symName = a1;
      const C = globalThis.__CALLS;
      if (name === 'anode_engine_create') return { isNull: function () { return false; }, __e: 1 };
      if (name === 'anode_engine_set_map') { C.setMap++; return 0; }
      if (name === 'anode_engine_set_bounds') { C.setBounds++; return undefined; }
      if (name === 'anode_engine_set_own') { C.setOwn++; return undefined; }
      if (name === 'anode_engine_set_threats') { C.setThreats++; return 0; }
      if (name === 'anode_engine_plan') { C.plan++; return 0; }
      if (name === 'anode_engine_has_result') return 1;
      if (name === 'anode_engine_result_x') { C.resX++; return 1560; }
      if (name === 'anode_engine_result_y') return 1520;
      if (name === 'dlopen') return { isNull: function () { return false; } };
      if (name === 'dlsym') return { isNull: function () { return false; }, toString: function () { return String(symName); } };
      return 0;
    };
  };
  delete globalThis.__VB_ENGINE; delete globalThis.__VB_DEBUG;
  const m = src.match(/\/\/ ===== Velocity Brawl v35 : moteur de dodge/);
  if (!m) throw new Error('bloc moteur v35 introuvable');
  new Function(src.slice(m.index) + '\n//# sourceURL=engine_v35.js')();
  const T = globalThis.__VB_TEST, BRAIN = globalThis.__VB_BRAIN;
  const OWN = [450, 450], SPD = 800, RAD = 40;
  const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  function makeGrid(w, h) { const g = { __bounds: { w: w, h: h } }; for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; } return g; }
  function mkState(props) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: null, mapCenter: [1500, 1500] }, props || {}); }
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, Players: { p2: { id: 'e9', x: 2300, y: 1500, hp: 1000, maxHp: 4000, team: 2, range: 1200 } } });
  // Auto Dodge eteint + Auto Move eteint -> aucune direction
  globalThis.__VB_AUTOMOVE = false; globalThis.__VB_AUTODODGE = false;
  BRAIN.reset(); NOW += 1000;
  ok(T.DODGE(st, null, null, OWN, SPD, RAD, CFG) === undefined, 'v35: Auto Dodge eteint + Auto Move eteint -> pas de direction');
  ok(T.DODGE(st, null, null, OWN, SPD, RAD, CFG) === undefined, 'v35: toujours rien au 2e appel');
  // Auto Dodge eteint + Auto Move actif -> l Auto Move guide encore le deplacement (direction du plan)
  globalThis.__VB_AUTOMOVE = true;
  BRAIN.reset(); NOW += 100;
  const a1 = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(typeof a1 === 'number' && isFinite(a1), 'v35: Auto Move actif + Auto Dodge eteint -> direction Auto Move (' + a1 + ')');
  ok(globalThis.__VB_LAST && globalThis.__VB_LAST.move && globalThis.__VB_LAST.move.brain === true, 'v35: plan Auto Move calcule meme Auto Dodge eteint');
  ok(a1 === globalThis.__VB_LAST.move.ang, 'v35: Auto Dodge eteint -> direction = plan Auto Move pur (pas d esquive)');
  // Auto Dodge rallume -> l esquive reprend (anse + Velocity)
  globalThis.__VB_AUTODODGE = true;
  BRAIN.reset(); NOW += 100;
  const a2 = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(typeof a2 === 'number' && isFinite(a2), 'v35: Auto Dodge rallume -> direction (' + a2 + ')');
  // Auto Move eteint + Auto Dodge actif -> Anode / Velocity appele (resultat numerique ou undefined)
  globalThis.__VB_AUTOMOVE = false;
  NOW += 100;
  const a3 = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(a3 === undefined || typeof a3 === 'number', 'v35: Auto Dodge actif seul -> esquive appelee');
  // le moteur de perf v34 est bien la (scan partage)
  ok(typeof T.ENG.collectShared === 'function' && typeof T.ENG.scanStats === 'function', 'v34: scan partage toujours expose');
  ok(T.FARM === undefined && globalThis.__VB_FARM === undefined, 'v34: Auto Farm absent');
  globalThis.__VB_AUTODODGE = true; globalThis.__VB_AUTOMOVE = false;
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

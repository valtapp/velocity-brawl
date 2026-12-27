// Tests v32 : visuel v30 (grille, cartes, onglets, recherche) + pages Auto Dodge (3 moteurs),
// Auto Move BRF et Auto Farm BRF separees, etat relu dans les vrais flags a chaque image.
// Usage : node test_v32.js <libflint_v32.js>
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

// ---------- 0. structure de l'APK JS ----------
{
  ok(/\/\/ ===== Velocity Brawl v(30|32) : moteur de dodge/.test(src), 'v32: en-tete moteur v30/v32');
  ok(/Velocity Brawl v(30|32) - journal Auto Move BRF/.test(src), 'v32: journal Auto Move v30/v32');
  ok(src.indexOf('// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====') >= 0, 'v32: cerveau v28 conserve');
  ok(src.indexOf('// ===== VB v29 : relire l\'etat reel de chaque fonction') >= 0, 'v32: synchro des cartes en place');
  ok(src.indexOf('// ===== VB v32 : pages Auto Dodge / Auto Move BRF / Auto Farm BRF (etat relu dans les vrais flags a chaque image) =====') >= 0, 'v32: pages Auto Dodge / Auto Move / Auto Farm en place');
  ok(src.indexOf('// ===== VB v30 : page Auto Dodge') < 0, 'v32: ancienne page v30 (5 lignes) remplacee');
  ok(src.indexOf('// v26 : ligne Auto Move BRF') < 0 && src.indexOf('// v26 : ligne Auto Farm BRF') < 0, 'v32: ancienne page v26 retiree');
  // cartes Velocity : presentes dans ModMenuItems, avec getter/setter sur les vrais flags
  const ci = src.indexOf('// ===== VB v29 : cartes Velocity Brawl');
  ok(ci > 0, 'v32: cartes Velocity ajoutees');
  const seg = src.slice(ci, ci + 1600);
  ok(seg.indexOf('name: "Auto Move BRF", category: "Combat"') >= 0, 'v32: carte Auto Move BRF (Combat)');
  ok(seg.indexOf('name: "Auto Farm BRF", category: "Combat"') >= 0, 'v32: carte Auto Farm BRF (Combat)');
  ok(seg.indexOf('globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE)') >= 0, 'v32: carte Auto Move -> flag __VB_AUTOMOVE');
  ok(seg.indexOf('__VB_FARM.toggle()') >= 0 && seg.indexOf('__VB_FARM.st.running && !globalThis.__VB_FARM.st.paused') >= 0, 'v32: carte Auto Farm -> __VB_FARM (etat reel)');
  // categorie : la carte Auto Farm morte (base) est retiree
  ok(src.indexOf('_obj_3087.push(_obj_3088, _obj_3089, _obj_3092, _obj_3095,') < 0, 'v32: carte Auto Farm morte retiree de la grille');
  ok(src.indexOf('_obj_3100.category = "Lobby";') >= 0 && src.indexOf('_obj_3103.category = "Battle";') >= 0 && src.indexOf('_obj_3108.category = "Battle";') >= 0 && src.indexOf('_obj_3117.category = "Battle";') >= 0, 'v32: items ranges par categorie');
  // v30 : veilleur global + interrupteurs forces sur le vrai etat
  ok(src.indexOf("// ===== VB v30 : veilleur d'interface") >= 0, 'v32: veilleur global en place');
  ok(src.indexOf('globalThis.__VB_UI_TICK = vbUiTick;') >= 0 && src.indexOf('FrameTicks.indexOf(vbUiTick) < 0') >= 0, 'v32: veilleur pousse dans FrameTicks (une fois)');
  {
    const wi = src.indexOf("// ===== VB v30 : veilleur d'interface");
    const wseg = src.slice(wi, wi + 900);
    ok(wseg.indexOf('vr_188()') >= 0 && wseg.indexOf('vr_210()') >= 0 && wseg.indexOf('__VB_AD_REFRESH') >= 0 && wseg.indexOf('ModMenuUI._c1339.__vbMenuV30') >= 0, 'v32: veilleur -> pages de reglage, pages brawler, Auto Dodge, cartes');
  }
  ok(src.indexOf('// v30/v32 : toute ecriture') >= 0, 'v32: interrupteurs des pages forces sur le vrai etat');
  // les 5 lignes de l'ecran Auto Dodge
  const pi = src.indexOf('// ===== VB v32 : pages Auto Dodge');
  const pe = src.indexOf('})(l0, l4, l18);', pi);
  const pageSeg = src.slice(pi, pe);
  ok(pi > 0 && pe > pi, 'v32: bloc pages delimite');
  for (const nm of ['"Anode + Velocity"', '"Anode"', '"Velocity"']) {
    ok(pageSeg.indexOf(nm) >= 0, 'v32: moteur sur la page Auto Dodge ' + nm);
  }
  ok(pageSeg.indexOf('"Auto Move BRF"') >= 0 && pageSeg.indexOf('"Auto Farm BRF"') >= 0, 'v32: pages Auto Move BRF et Auto Farm BRF dans le bloc');
  // regression v31 : la grille ne doit pas ecraser une methode du menu (CONFIGURATION casse par _c2607)
  const gs0 = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
  const ge0 = src.indexOf('\\n  function fn_b4733e460() {', gs0);
  const grid0 = src.slice(gs0, ge0);
  ok(grid0.indexOf('self._c2607') < 0, 'v32: la grille n ecrase plus _c2607 (page CONFIGURATION intacte)');
  ok(src.indexOf('  _obj_2724._c2607 = fn_b47346a10;') >= 0, 'v32: methode _c2607 de CONFIGURATION intacte');
}

// ---------- 1. pages v32 : Auto Dodge (3 moteurs) / Auto Move BRF / Auto Farm BRF ----------
{
  const pageC = { _c1185: [], _c1075: false };
  const pageX = {};
  const pageH = { _c1975: [] };
  const texts = {};
  let nextId = 0;
  globalThis.vr_181 = function (c, x, x0, y, w, text, size) {
    const id = ++nextId;
    texts[id] = text;
    const fn = function (t) { texts[id] = t; };
    fn.id = id; fn.x = x0; fn.y = y; fn.w = w; fn.size = size;
    return fn;
  };
  globalThis.vr_178 = function (c, o) { return o; };
  globalThis._c1105 = function Sw(target, x, y, txt, col, a6, a7, cb) {
    this.x = x; this.y = y; this.state = -1; this.onClick = cb;
    this._c1094 = function (v) { this.state = v; };
    this._c1090 = function () {};
  };
  globalThis._c1107 = { _c1111: 123 };
  let rendered = 0;
  globalThis.vr_188 = function () { rendered++; };
  globalThis.__VB_AUTOMOVE = false;
  globalThis.__VB_FARM = { st: { running: false, paused: false }, toggle: function () { if (this.st.running) { this.st.running = false; } else { this.st.running = true; this.st.paused = false; } } };
  let eng = 'anode';
  globalThis.__VB_SET_ENG = function (k) { eng = k; globalThis.__VB_ENGINE = k; };
  globalThis.__VB_ENGINE = 'anode';
  globalThis.__VB_SET_AUTOMOVE = function (on) { globalThis.__VB_AUTOMOVE = !!on; };

  const block = src.slice(src.indexOf('// ===== VB v32 : pages Auto Dodge'), src.indexOf('})(l0, l4, l18);', src.indexOf('// ===== VB v32 : pages Auto Dodge')) + '})(l0, l4, l18);'.length);
  const loadPage = function (kind) {
    pageC._c1185 = []; pageH._c1975 = []; pageH.__vbRefresh = null; pageH.__vbRefreshOld = null;
    nextId = 0; for (const k in texts) delete texts[k];
    globalThis.__VB_V32_KIND = kind || null;
    new Function('l0', 'l4', 'l18', block)(pageC, pageX, pageH);
    return pageC._c1185;
  };
  const rowText = function (row) { return texts[2 * row + 2]; };
  const infoText = function (row, k) { return texts[2 * row + 2 + 1 + k] || texts[2 * row + 2 + k]; };

  // --- Auto Dodge : 3 moteurs seulement ---
  let sw = loadPage('dodge');
  ok(sw.length === 3, 'page dodge: 3 interrupteurs seulement (3 moteurs) (' + sw.length + ')');
  ok(pageH._c1975.indexOf(pageH.__vbRefresh) >= 0 && pageH.__vbRefreshOld === pageH.__vbRefresh, 'page dodge: rafraichissement pousse dans la liste de la page (1 seule entree)');
  ok(sw[1].state === 0 && sw[0].state === 1 && sw[2].state === 1, 'page dodge: moteur Anode coche au depart');
  ok(/ACTIF/.test(rowText(1)) && !/ACTIF/.test(rowText(0)) && !/ACTIF/.test(rowText(2)), 'page dodge: texte ACTIF sur la ligne du moteur actif seulement');
  ok(sw[0].x === 202 && sw[1].x === 202 && sw[2].x === 202 && sw[1].y - sw[0].y === 116 && sw[2].y - sw[1].y === 116, 'page dodge: interrupteurs alignes (x=202, pas 116)');
  sw[2].onClick(0);
  ok(globalThis.__VB_ENGINE === 'velocity' && sw[2].state === 0 && sw[1].state === 1 && sw[0].state === 1, 'page dodge: clic Velocity -> seul Velocity reste coche');
  ok(/ACTIF/.test(rowText(2)) && !/ACTIF/.test(rowText(1)), 'page dodge: texte ACTIF deplace sur Velocity');
  ok(rendered >= 1, 'page: rendu demande apres clic (vr_188)');
  // a chaque image : changement externe redessine
  globalThis.__VB_ENGINE = 'both';
  pageH._c1975.forEach(function (f) { f(); });
  ok(sw[0].state === 0 && sw[2].state === 1 && sw[1].state === 1 && /ACTIF/.test(rowText(0)), 'page dodge: changement externe -> Anode + Velocity coche');
  // ecriture etrangere (code compile) ignoree
  sw[1]._c1094(0); sw[0]._c1094(1);
  ok(sw[0].state === 0 && sw[1].state === 1, 'page dodge: ecriture d etat etrangere ignoree -> interrupteurs restent sur le vrai etat');
  // --- Auto Move BRF : page separee ---
  globalThis.__VB_AUTOMOVE = true;
  sw = loadPage('move');
  ok(sw.length === 1, 'page move: 1 interrupteur');
  ok(sw[0].state === 0 && /ACTIF/.test(rowText(0)), 'page move: ON relu a l ouverture');
  ok(texts[1] === 'Auto Move BRF' && /deplacement auto/.test(texts[2]), 'page move: nom et description');
  let infoCount = 0; for (const k in texts) { if (/^-\s/.test(texts[k])) infoCount++; }
  ok(infoCount === 4, 'page move: 4 lignes d info (' + infoCount + ')');
  sw[0].onClick(0);
  ok(globalThis.__VB_AUTOMOVE === false && sw[0].state === 1 && !/ACTIF/.test(rowText(0)), 'page move: clic -> Auto Move eteint, interrupteur OFF');
  sw[0]._c1094(0);
  ok(sw[0].state === 1, 'page move: ecriture etrangere ignoree');
  globalThis.__VB_AUTOMOVE = true;
  globalThis.__VB_AD_REFRESH();
  ok(sw[0].state === 0 && /ACTIF/.test(rowText(0)), 'page move: changement externe -> interrupteur ON, ACTIF');
  // --- Auto Farm BRF : page separee ---
  globalThis.__VB_FARM.st.running = true; globalThis.__VB_FARM.st.paused = true;
  sw = loadPage('farm');
  ok(sw.length === 1, 'page farm: 1 interrupteur');
  ok(sw[0].state === 1 && /EN PAUSE/.test(rowText(0)), 'page farm: en pause -> interrupteur OFF, texte EN PAUSE');
  globalThis.__VB_FARM.st.paused = false;
  globalThis.__VB_AD_REFRESH();
  ok(sw[0].state === 0 && /ACTIF/.test(rowText(0)), 'page farm: relance -> interrupteur ON, texte ACTIF');
  globalThis.__VB_FARM.st.running = false; globalThis.__VB_FARM.st.paused = false;
  sw[0].onClick(0);
  ok(globalThis.__VB_FARM.st.running === true && sw[0].state === 0 && /ACTIF/.test(rowText(0)), 'page farm: clic -> farm demarre, interrupteur ON, ACTIF');
  sw[0]._c1094(1);
  ok(sw[0].state === 0, 'page farm: ecriture etrangere ignoree');
  globalThis.__VB_FARM.st.paused = true;
  globalThis.__VB_AD_REFRESH();
  ok(sw[0].state === 1 && /EN PAUSE/.test(rowText(0)), 'page farm: pause -> interrupteur OFF, EN PAUSE');
  globalThis.__VB_FARM.st.running = false; globalThis.__VB_FARM.st.paused = false;
  // sortie puis retour : etat reel relu
  sw = loadPage('farm');
  ok(sw[0].state === 1 && !/ACTIF|PAUSE/.test(rowText(0)), 'page farm: reouverture -> etat reel relu (arrete)');
  // un seul rappel par ouverture
  pageH._c1975.push(function () {});
  ok(pageH._c1975.indexOf(pageH.__vbRefresh) === 0, 'page: un seul rappel de la page dans la liste');
  globalThis.__VB_V32_KIND = null;
}

// ---------- 1b. ouverture des pages Auto Move BRF / Auto Farm BRF depuis la grille ----------
{
  ok(src.indexOf('vbMap["Auto Move BRF"] = function () { return globalThis.__VB_V32_OPEN("move", "Auto Move BRF"); };') >= 0, 'v32: carte Auto Move BRF -> page Auto Move BRF');
  ok(src.indexOf('vbMap["Auto Farm BRF"] = function () { return globalThis.__VB_V32_OPEN("farm", "Auto Farm BRF"); };') >= 0, 'v32: carte Auto Farm BRF -> page Auto Farm BRF');
  ok(src.indexOf('globalThis.__VB_V32_OPEN = function (kind, title)') >= 0 && src.indexOf('vr_193._c1947(mod._c2561, function () { return mod._c2574(); })') >= 0, 'v32: ouverture de page par le meme mecanisme que Auto Dodge');
  ok(src.indexOf('globalThis.__VB_V32_TITLE') >= 0 && src.indexOf('translateName("Auto Dodge")') >= 0, 'v32: titre de page dynamique (Auto Dodge par defaut)');
  ok(src.indexOf('ri_both') < 0 && src.indexOf('taleFiles/vb31') < 0 && src.indexOf('__VB_V31') < 0, 'v32: plus aucune image v31 (visuel v30 seulement)');
  globalThis.ModMenuUI = { _c1339: { _c2561: { menu: 1 }, _c2574: function () { return { opened: true }; } } };
  let gotCb = null;
  globalThis.vr_193 = { _c1947: function (a, cb) { gotCb = cb; return { page: 1 }; } };
  new Function(src.slice(src.indexOf('// ===== VB v32 : ouverture de page'), src.indexOf('// ===== VB v32 : ouverture de page') + 1200))();
  const p = globalThis.__VB_V32_OPEN('move', 'Auto Move BRF');
  ok(p && p.page === 1 && gotCb() && gotCb().opened === true, 'v32: __VB_V32_OPEN ouvre la page (vr_193._c1947)');
  ok(globalThis.__VB_V32_KIND === null && globalThis.__VB_V32_TITLE === null, 'v32: kind et titre remis a zero apres ouverture');
}

// ---------- 2. grille du menu : etat des cartes relu en direct + au retour ----------
{
  const gs = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
  const ge = src.indexOf('\n  function fn_b4733e460() {', gs);
  const gridSrc = src.slice(gs, ge);

  globalThis.__X = false; globalThis.__AIM = false; globalThis.__VB_AUTOMOVE = false;
  globalThis.__VB_FARM = { st: { running: false, paused: false }, toggle: function () { if (this.st.running) this.st.running = false; else { this.st.running = true; this.st.paused = false; } } };
  const items = [
    { name: 'X-Ray', category: 'Combat', plus: false, description: 'voit les ennemis', _c1201: function () { return !!globalThis.__X; }, _c1131: function () { globalThis.__X = !globalThis.__X; } },
    { name: 'Aim Bot', category: 'Combat', plus: false, description: 'vise', _c1201: function () { return !!globalThis.__AIM; }, _c1131: function () { globalThis.__AIM = !globalThis.__AIM; } },
    { name: 'Auto Move BRF', category: 'Combat', plus: false, description: 'deplacement auto', _c1201: function () { return !!globalThis.__VB_AUTOMOVE; }, _c1131: function () { globalThis.__VB_AUTOMOVE = !globalThis.__VB_AUTOMOVE; } },
    { name: 'Auto Farm BRF', category: 'Combat', plus: false, description: 'farm auto', _c1201: function () { return !!(globalThis.__VB_FARM.st.running && !globalThis.__VB_FARM.st.paused); }, _c1131: function () { globalThis.__VB_FARM.toggle(); } },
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
    _c1745: function () { return {}; },
    _c1744: function () {},
    _c1357: function () { const l = this._c2601 || []; for (let i = 0; i < l.length; i++) { try { l[i](); } catch (_) {} } }
  };
  const a0 = { fake: 'target' };
  const gridFn = new Function('a0', gridSrc + '\nreturn fn_createModMenuCategories_0x701b4735ba90.call(this, a0);');
  gridFn.call(self, a0);
  const api = self.__vbMenuV29;
  ok(!!api && api.entries.length === 6, 'grille: 6 cartes creees (' + (api ? api.entries.length : '?') + ')');
  ok(api.tabs.length === 6 && api.tabs[0]._c1081 === 'All Mods', 'grille: 6 onglets de categorie, meme panneau');
  ok(self.__vbMenuV30 === api, 'grille: alias v30 expose au veilleur (v32)');
  ok(api.tabs.every(function (t) { return t.button.asset.indexOf('asset:') === 0; }), 'grille: onglets en image comme avant');
  const runTicks = function () { const ts = FrameTicks.slice(); for (let i = 0; i < ts.length; i++) { ts[i](); } };
  runTicks();
  ok(api.entries.every(function (e) { return !!e._c2602; }), 'grille: toutes les cartes sont materialisees');
  ok(api.gridSync === FrameTicks[FrameTicks.length - 1] && FrameTicks.length === 1, 'grille: un seul tick de synchro par frame apres le chargement');
  const cardOf = function (name) { return api.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  ok(cardOf('X-Ray').state === 'disabled' && cardOf('Auto Move BRF').state === 'disabled', 'grille: cartes eteintes au depart');
  // clic sur une carte : la fonction s'active et la carte passe en actif tout de suite
  cardOf('X-Ray').onClick(0);
  ok(globalThis.__X === true && cardOf('X-Ray').state === 'enabled', 'grille: clic X-Ray -> actif, carte verte');
  cardOf('Aim Bot').onClick(0);
  ok(globalThis.__AIM === true && cardOf('Aim Bot').state === 'enabled', 'grille: clic Aim Bot -> actif');
  cardOf('Auto Move BRF').onClick(0);
  ok(globalThis.__VB_AUTOMOVE === true && cardOf('Auto Move BRF').state === 'enabled', 'grille: clic Auto Move BRF -> flag ON, carte active');
  cardOf('Auto Farm BRF').onClick(0);
  ok(globalThis.__VB_FARM.st.running === true && cardOf('Auto Farm BRF').state === 'enabled', 'grille: clic Auto Farm BRF -> farm demarre, carte active');
  // bug signale : une fonction activee dans une page de reglage doit reste visible ON au retour
  self._c2566 = ['X-Ray']; // page de reglage ouverte : le tick ne touche pas aux cartes
  globalThis.__AIM = false; // la page de reglage eteint Aim Bot
  api.gridSync();
  ok(cardOf('Aim Bot').state === 'enabled', 'grille: pendant qu\'une page est ouverte, les cartes ne sont pas touchees');
  self._c2566 = null; // retour au menu
  api.gridSync();
  ok(cardOf('Aim Bot').state === 'disabled', 'grille: retour au menu -> Aim Bot eteint redessine');
  globalThis.__VB_AUTOMOVE = true; globalThis.__X = true; // etats reels changes ailleurs
  api.gridSync();
  ok(cardOf('Auto Move BRF').state === 'enabled' && cardOf('X-Ray').state === 'enabled' && cardOf('Auto Farm BRF').state === 'enabled', 'grille: a chaque image, l\'etat reel des flags est redessine');
  globalThis.__VB_FARM.st.paused = true;
  api.gridSync();
  ok(cardOf('Auto Farm BRF').state === 'disabled', 'grille: farm en pause -> carte eteinte');
  globalThis.__VB_FARM.st.running = false; globalThis.__VB_FARM.st.paused = false;
  // categories et recherche
  api.selectCategory('Visual', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 2 && api.entries[0].visible === false, 'grille: onglet Visual -> 2 cartes visibles');
  ok(api.tabs[3]._c1081 === 'Visual' && api.tabs[3].button.asset.indexOf('enabled') >= 0, 'grille: onglet actif en surbrillance');
  api.selectCategory('Combat', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 4, 'grille: onglet Combat -> 4 cartes visibles');
  api.applySearch('auto');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Move BRF,Auto Farm BRF', 'grille: recherche "auto" -> les 2 cartes BRF');
  api.selectCategory('All Mods', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 6, 'grille: retour a Tous -> 6 cartes');
  // sortie puis retour : nouvelle grille, etat relu
  globalThis.__X = true; globalThis.__AIM = true; globalThis.__VB_AUTOMOVE = true;
  FrameTicks.length = 0;
  gridFn.call(self, a0);
  const api2 = self.__vbMenuV29;
  const c2 = function (name) { return api2.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  ok(c2('X-Ray').state === 'enabled' && c2('Aim Bot').state === 'enabled' && c2('Auto Move BRF').state === 'enabled' && c2('Font').state === 'disabled', 'grille: reouverture -> etat reel relu pour chaque carte');
  // tick orphelin retire quand la grille est remplacee
  runTicks();
  gridFn.call(self, a0);
  ok(FrameTicks.length === 3, 'grille: tick de synchro ajoute a chaque ouverture (' + FrameTicks.length + ')');
  runTicks();
  ok(FrameTicks.length === 1, 'grille: ancien tick retire quand la grille change (' + FrameTicks.length + ')');
}

console.log('pass=' + pass + ' fail=' + fail);

// Tests v52 (base v52 + menu v52 inchange + Auto Dodge v52 + Auto Move v4 + repli v29 + audit v52) : PNG de Valt en base64 ecrits par FsUtil (sans Java) + menu v52 :
// onglets PNG 54x20 espaces de 112 (x = -325, -213, -101, 11, 123, 235, y = -208) sans libelle texte (label null),
// loupe PNG 17x18 a (348, -202) + libelle Recherche .34 a (278, -202), fleche retour PNG 17x18 a (-390, -202) + libelle Retour .34 a (-344, -202),
// en-tete a y -180, plus de ligne de diagnostic a l ecran, repli cartes v40
// conserve (onglets categories en cartes _c1564 rattachees au panneau, Auto Dodge ameliore, Auto Move ameliore,
// cerveau v29, cartes, perf v34).
// Section 10 : structure du bloc aimbot v26 (prediction analytique, table 20 brawlers, correction de mur, score
// continu + verrou 350 ms, buissons, solveCore sans allocation, scan d'ennemis partage) + repli sur sans les champs
// optionnels (ownCastDelay, aimAngle, drapeaux de buisson).
// Usage : node test_v52.js <build/libflint_v52.js>
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
let NOW = 1700000000000;
Date.now = () => NOW;
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

// ---------- 0. structure du JS ----------
{
  ok(/\/\/ ===== Velocity Brawl v(?:3[789]|4[0-9]|5[0-9]) : moteur d'esquive fige sur la fusion Anode \+ Velocity =====/.test(src), 'v36: en-tete moteur fige v36/v37');
  ok(/\/\/ ===== Velocity Brawl v(?:3[789]|4[0-9]|5[0-9]) : moteur de dodge/.test(src), 'v36: en-tete moteur v36/v37');
  ok(src.indexOf('var __VB_TUNE = { moveMs: 50, scanMs: 30, learnMs: 400, xrayMs: 250, light: false };') >= 0, 'v34: cadences __VB_TUNE conservees');
  ok(src.indexOf('v34 : plan Auto Move recalcule au plus toutes les moveMs') >= 0 && src.indexOf('v34 : empreinte en cache par objet grille') >= 0, 'v34: perf conservee');
  ok(src.indexOf('// ===== VB v36 : veilleur d\'interface allege') >= 0, 'v34: veilleur allege conserve');
  ok(src.indexOf('__VB_FARM') < 0 && src.indexOf('"Auto Move BRF"') < 0 && src.indexOf('"Auto Farm BRF"') < 0, 'v34: Auto Farm / BRF retires');
  ok(src.indexOf('// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====') >= 0, 'v28: cerveau conserve');
  // cartes
  const mi = src.indexOf('// ===== VB v29/v36 : carte Auto Move');
  ok(mi > 0, 'v36: bloc carte Auto Move present');
  const mseg = src.slice(mi, mi + 700);
  ok(mseg.indexOf('name: "Auto Move", category: "Battle"') >= 0 && mseg.indexOf('__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE)') >= 0, 'v36: carte Auto Move (Battle, clic simple)');
  ok(src.indexOf('_obj_3087.push(_obj_3088, _obj_3089, _obj_3092, _obj_3100,') >= 0, 'v36: Auto Dodge dans la liste du menu');
  const di = src.indexOf('// VB v36 : carte Auto Dodge');
  ok(di > 0, 'v36: bloc carte Auto Dodge present');
  const dseg = src.slice(di, di + 900);
  ok(dseg.indexOf('name = "Auto Dodge"') >= 0 && dseg.indexOf('category = "Battle"') >= 0, 'v36: carte Auto Dodge (Battle)');
  ok(dseg.indexOf('__VB_SET_AUTODODGE(!globalThis.__VB_AUTODODGE)') >= 0 && dseg.indexOf('return !!globalThis.__VB_AUTODODGE') >= 0, 'v36: carte Auto Dodge branchee sur le vrai flag');
  ok(dseg.indexOf('fn_b489f4c20') < 0 && dseg.indexOf('fn_b488ba3f0') < 0, 'v36: carte Auto Dodge sans l ancien bouton de page');
  ok(src.indexOf('r0["Auto Dodge"] = r1;') < 0 && src.indexOf('// ===== VB v30 : page Auto Dodge') < 0, 'v36: page Auto Dodge supprimee');
  ok(src.indexOf('// VB v36 : page Auto Dodge supprimee') >= 0, 'v36: marqueur page supprimee');
  // images vb35 : plus de cles dans la table d images du mod (TaleAssets ne les connait pas au runtime)
  ok(src.indexOf('_obj_969["vb35_') < 0 && src.indexOf('_obj_969.vb35_') < 0, 'v36: plus aucune cle vb35 dans _obj_969 / TaleAssets');
  ok(src.indexOf('var SENTINEL = DEST_DIR + "/.tale_extract_done_v52";') >= 0, 'v52: sentinelle d extraction _v52');
  // grille : repli sur + chemins directs
  const gs0 = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
  const ge0 = src.indexOf('\n  function fn_b4733e460() {', gs0);
  const grid0 = src.slice(gs0, ge0);
  ok(gs0 > 0 && ge0 > gs0, 'v36: grille v30 presente');
  ok(grid0.indexOf('self._c2607') < 0 && src.indexOf('  _obj_2724._c2607 = fn_b47346a10;') >= 0, 'v36: _c2607 (CONFIGURATION) intact');
  ok(grid0.indexOf('card._c1090(.9, .9);') >= 0 && grid0.indexOf('new _c1564({\n        "_c1099": scrollView\n      }, 0, 0, entry.title, entry.desc, 0,') >= 0, 'v36: cartes v30 d origine (taille 0.9, titre + description)');
  ok(grid0.indexOf('vb35TabPath') >= 0 && grid0.indexOf('vb35SaveBases') >= 0, 'v36: chemins directs des images vb35');
  ok(grid0.indexOf('function vb35TabPath(name)') >= 0 && grid0.indexOf('bases[i] + "/save/taleFiles/vb35/" + name + ".png"') >= 0, 'v36: vb35TabPath lit save/taleFiles/vb35/<nom>.png');
  ok(grid0.indexOf('vb35TabExists(p)') >= 0 && grid0.indexOf('__VB_TAB_EXISTS') >= 0, 'v36/v37: image verifiee avant usage (vb35TabExists / __VB_TAB_EXISTS)');
  ok(grid0.indexOf('const legacyDefs = [') >= 0 && grid0.indexOf('["All Mods", -352, "allmodsbutton"]') >= 0, 'v36: repli anciens onglets v30 (allmodsbutton...) present');
  ok(grid0.indexOf('TaleAssets._c1391(initAsset)') >= 0 && grid0.indexOf('TaleAssets._c1391(assetKey)') >= 0, 'v36: TaleAssets utilise seulement pour les onglets de repli et la loupe');
  ok(grid0.indexOf('tab.button._c1563(assetPath || TaleAssets._c1391(assetKey), tab.w || 60, tab.h || 25)') >= 0, 'v36: selectCategory utilise le chemin direct pour les onglets colores');
  ok(grid0.indexOf('new _c1564({\n          "_c1101": a0\n        }, 0, 0, vb38TabDefs[i][2] + " " + catName, "", 0, function()') >= 0, 'v38: onglets en cartes _c1564 rattachees au panneau (_c1101: a0)');
  ok(grid0.indexOf('const VB38_TAB_SCALE = 0.46, VB38_TAB_Y = -206;') >= 0 && grid0.indexOf('card._c1090(VB38_TAB_SCALE, VB38_TAB_SCALE)') >= 0 && grid0.indexOf('card._c1059(posX, VB38_TAB_Y)') >= 0, 'v38: cartes onglets positionnees et dimensionnees');
  ok(grid0.indexOf('const VB38_TAB_ACTIVE =') >= 0 && grid0.indexOf('card.title._c1084(colOff)') >= 0 && grid0.indexOf('tab._vbCard.title._c1084(isOn ? VB38_TAB_ACTIVE : tab._vbColor)') >= 0, 'v38: titre colore par categorie + vert actif');
  ok(grid0.indexOf('"_vbCard": card') >= 0 && grid0.indexOf('if (tab._vbCard) {') >= 0, 'v38: selectCategory gere les onglets cartes');
  ok(grid0.indexOf('["All Mods", -336, "∞",') >= 0 && grid0.indexOf('["Misc", 184, "▼",') >= 0, 'v38: 6 definitions d onglets (categorie, x, icone, couleur)');
  ok(grid0.indexOf('if (vb35TabsMode === "none") {') >= 0 && grid0.indexOf('categoryTabs.length = 0') >= 0, 'v36: repli si les onglets colores echouent');
  for (const k of ['tab_all', 'tab_combat', 'tab_battle', 'tab_visual', 'tab_lobby', 'tab_misc']) {
    ok(grid0.indexOf('"' + k + '"') >= 0, 'v36: onglet colore ' + k);
  }
  // range des fonctions
  const pl = src.match(/  _obj_3087\.push\(([^)]*)\);\n/);
  const oids = pl ? pl[1].split(',').map(s => s.trim()) : [];
  ok(oids.length >= 60 && oids.indexOf('_obj_3092') >= 0, 'v36: liste du menu (' + oids.length + ' objets)');
  const allowed = ['Combat', 'Battle', 'Visual', 'Lobby', 'Misc'];
  const cats = {};
  let catOk = true, catBad = [];
  for (const o of oids) {
    const mm = src.match(new RegExp('  ' + o + '\\.category = "([^"]*)";'));
    if (!mm || allowed.indexOf(mm[1]) < 0) { catOk = false; catBad.push(o); } else cats[mm[1]] = (cats[mm[1]] || 0) + 1;
  }
  ok(catOk, 'v36: chaque fonction rangee dans Combat/Battle/Visual/Lobby/Misc (' + catBad.join(',') + ')');
  ok(cats.Combat >= 20 && cats.Battle >= 15 && cats.Visual >= 12 && cats.Lobby >= 9 && cats.Misc >= 10, 'v36: repartition ' + JSON.stringify(cats));
  const catOf = (name) => { const om = src.match(new RegExp('  (_obj_\\d+)\\.name = "' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '";')); if (!om) return null; const cm = src.match(new RegExp('  ' + om[1] + '\\.category = "([^"]*)";')); return cm ? cm[1] : null; };
  for (const [n, c] of [['X-Ray', 'Combat'], ['Aim Bot', 'Combat'], ['Ghost Traps', 'Combat'], ['Auto Dodge', 'Battle'], ['Auto Charge', 'Battle'], ['Anti AFK', 'Battle'], ['Auto Quests', 'Lobby'], ['Custom Tag', 'Misc'], ['Url Menu', 'Misc'], ['Chromatic Name', 'Visual'], ['Static Background', 'Visual']]) {
    ok(catOf(n) === c, 'v36: ' + n + ' en ' + c + ' (' + catOf(n) + ')');
  }
  ok(src.indexOf('const __vbGate = (l_1_25._c3055() || Config._c55) && (globalThis.__VB_AUTOMOVE || globalThis.__VB_AUTODODGE);') >= 0, 'v36: hook limite a Auto Move ou Auto Dodge');
}

// ---------- 1. bloc moteur fige + etat Auto Dodge ----------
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
  const a = src.search(/\/\/ ===== Velocity Brawl v(?:3[789]|4[0-9]|5[0-9]) : moteur d'esquive fige sur la fusion Anode \+ Velocity =====/);
  const b = src.indexOf('\n})();', a) + '\n})();'.length;
  ok(a > 0 && b > a, 'moteur: bloc fige v36 present');
  const runBlock = function () { new Function(src.slice(a, b))(); };
  delete globalThis.__VB_ENGINE; delete globalThis.__VB_AUTODODGE; globalThis.__VB_SET_AUTODODGE = null; globalThis.__VB_SET_ENG = null;
  runBlock();
  ok(globalThis.__VB_ENGINE === 'both' && globalThis.__VB_SET_ENG('anode') === 'both', 'moteur: "both" force');
  ok(globalThis.__VB_AUTODODGE === true && globalThis.__VB_AUTODODGE_PATH() === 'C:/test/save/vb_autododge.txt', 'Auto Dodge: actif par defaut, fichier vb_autododge.txt');
  ok(globalThis.__VB_SET_AUTODODGE(false) === false && globalThis.__FILES['C:/test/save/vb_autododge.txt'] === 'off', 'Auto Dodge: off + fichier');
  ok(globalThis.__VB_SET_AUTODODGE(true) === true && globalThis.__FILES['C:/test/save/vb_autododge.txt'] === 'on', 'Auto Dodge: on + fichier');
  globalThis.__FILES = {}; globalThis.__READS = { 'C:/test/save/vb_autododge.txt': 'off' };
  delete globalThis.__VB_AUTODODGE; runBlock();
  ok(globalThis.__VB_AUTODODGE === false, 'Auto Dodge: fichier "off" relu au demarrage');
  globalThis.__READS = {}; delete globalThis.__VB_AUTODODGE; runBlock();
  ok(globalThis.__VB_AUTODODGE === true, 'Auto Dodge: fichier absent -> actif');
  globalThis.__VB_AUTODODGE = true;
}

// ---------- 2. veilleur d'interface ----------
{
  let sync = 0, r188 = 0, r210 = 0;
  globalThis.vr_188 = function () { r188++; };
  globalThis.vr_210 = function () { r210++; };
  globalThis.FrameTicks = [];
  const mod = { _c2562: null, _c2566: null, __vbMenuV30: { syncAll: function () { sync++; } } };
  globalThis.ModMenuUI = { _c1339: mod };
  const a = src.indexOf("// ===== VB v36 : veilleur d'interface allege");
  const b = src.indexOf('\n})();', a) + '\n})();'.length;
  new Function(src.slice(a, b))();
  const tick = globalThis.__VB_UI_TICK;
  ok(typeof tick === 'function' && FrameTicks.filter(function (f) { return f === tick; }).length === 1, 'veilleur: pousse une seule fois');
  NOW = 1000;
  for (let i = 0; i < 50; i++) { NOW += 16; tick(); }
  ok(sync === 0, 'veilleur: menu ferme -> rien');
  mod._c2562 = { menu: 1 }; NOW = 10000; tick();
  ok(sync === 1, 'veilleur: menu ouvert -> cartes relues');
  NOW = 10050; tick();
  ok(sync === 1, 'veilleur: < 100 ms -> rien');
  NOW = 10100; tick();
  ok(sync === 2, 'veilleur: 100 ms -> 10 Hz');
  mod._c2566 = ['X-Ray']; NOW = 20000; tick();
  ok(r188 === 1 && r210 === 1 && sync === 2, 'veilleur: page ouverte -> pages relues');
}

// ---------- 3. grille : runtime reel (TaleAssets sans les cles vb35) + repli ----------
const gs = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
const ge = src.indexOf('\n  function fn_b4733e460() {', gs);
const gridSrc = src.slice(gs, ge);
const BASE_ASSETS = {
  allmodsbutton: 'base:allmodsbutton', allmodsbuttonenabled: 'base:allmodsbuttonenabled',
  allmodsbutton_ru: 'base:allmodsbutton_ru', allmodsbutton_tr: 'base:allmodsbutton_tr',
  allmodsbuttonenabled_ru: 'base:allmodsbuttonenabled_ru', allmodsbuttonenabled_tr: 'base:allmodsbuttonenabled_tr',
  combatbutton: 'base:combatbutton', combatbuttonenabled: 'base:combatbuttonenabled',
  battlebutton: 'base:battlebutton', battlebuttonenabled: 'base:battlebuttonenabled',
  visualbutton: 'base:visualbutton', visualbuttonenabled: 'base:visualbuttonenabled',
  lobbybutton: 'base:lobbybutton', lobbybuttonenabled: 'base:lobbybuttonenabled',
  miscbutton: 'base:miscbutton', miscbuttonenabled: 'base:miscbuttonenabled',
  combatbutton_ru: 'base:combatbutton_ru', combatbuttonenabled_ru: 'base:combatbuttonenabled_ru',
  battlebutton_ru: 'base:battlebutton_ru', battlebuttonenabled_ru: 'base:battlebuttonenabled_ru',
  visualbutton_ru: 'base:visualbutton_ru', visualbuttonenabled_ru: 'base:visualbuttonenabled_ru',
  lobbybutton_ru: 'base:lobbybutton_ru', lobbybuttonenabled_ru: 'base:lobbybuttonenabled_ru',
  miscbutton_ru: 'base:miscbutton_ru', miscbuttonenabled_ru: 'base:miscbuttonenabled_ru',
  searchicon: 'base:searchicon', backbutton: 'base:backbutton'
};
const VB35_FILES = ['tab_all', 'tab_allenabled', 'tab_combat', 'tab_combatenabled', 'tab_battle', 'tab_battleenabled', 'tab_visual', 'tab_visualenabled', 'tab_lobby', 'tab_lobbyenabled', 'tab_misc', 'tab_miscenabled'];
const V52_HASH = {
  'allmodsbutton': '20ec6fc4cc01ff64',
  'allmodsbuttonenabled': 'b2e590260bac6ac9',
  'backbutton': 'ddc064e826d7b67c',
  'battlebutton': '6f20905e18c0be60',
  'battlebuttonenabled': '5962a34474e82357',
  'combatbutton': 'af6b668db32289df',
  'combatbuttonenabled': '86db5707503953f7',
  'lobbybutton': '158d9c6d309b47c9',
  'lobbybuttonenabled': 'c4d2bed6648396a6',
  'miscbutton': 'b889d9de180e68f3',
  'miscbuttonenabled': '5708b33f4fb5535f',
  'searchicon': 'e4839fc18cb54638',
  'visualbutton': 'c005a452380e8722',
  'visualbuttonenabled': '5065a30c0a8da31e'
};
const V52_FILES = Object.keys(V52_HASH).map(function (k) { return '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V52_HASH[k] + '.png'; });
const V52_SIZE = {
  '20ec6fc4cc01ff64': 16974, 'b2e590260bac6ac9': 15770, 'af6b668db32289df': 19652, '86db5707503953f7': 19879,
  '6f20905e18c0be60': 13747, '5962a34474e82357': 13294, 'c005a452380e8722': 16152, '5065a30c0a8da31e': 15383,
  '158d9c6d309b47c9': 16893, 'c4d2bed6648396a6': 17917, 'b889d9de180e68f3': 16048, '5708b33f4fb5535f': 16980,
  'e4839fc18cb54638': 6614, 'ddc064e826d7b67c': 5783
};
function evalV49() {
  const a = src.indexOf('// ===== VB v52 : images PNG du menu');
  const b = src.indexOf('\n})();', a) + '\n})();'.length;
  new Function(src.slice(a, b))();
}
function runtimeMocks(opts) {
  opts = opts || {};
  const st = { thrown: null, tabsAssets: [], c1391Calls: [], legacyCalls: [], cards: [], tabColors: [], labels: [], fields: [], scrolls: [], mkdirs: [], btnThrowsAt: opts.btnThrowsAt || 0, btnCount: 0 };
  globalThis.__ST = st;
  globalThis.__EXIST = {};
  for (const f of (opts.existFiles || [])) globalThis.__EXIST[f] = true;
  const _realExists = globalThis.__VB_TAB_EXISTS;
  globalThis.__VB_TAB_EXISTS = function (p) {
    if (typeof p !== 'string') return false;
    if (p.indexOf('base:') === 0) {
      const h = V52_HASH[p.slice(5)];
      if (!h) return false;
      p = '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + h + '.png';
    }
    if (globalThis.__EXIST[p]) return true;
    if (typeof _realExists === 'function') { try { return !!_realExists(p); } catch (_) {} }
    return false;
  };
  const _fkey = function (p) {
    // marqueur de test 'base:<cle>' -> fichier hache reel
    if (typeof p === 'string' && p.indexOf('base:') === 0) {
      const h = V52_HASH[p.slice(5)];
      if (!h) return null;
      return '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + h + '.png';
    }
    return p;
  };
  globalThis.File = class {
    constructor(p, mode) {
      this.p = p;
      const key = _fkey(p);
      if (!key || !globalThis.__EXIST[key]) throw new Error('ENOENT ' + p);
    }
    exists() { return true; }
  };
  // Frida : File.readAllBytes(path) synchrone, renvoie un ArrayBuffer ou leve une erreur
  globalThis.File.readAllBytes = function (p) {
    const key = _fkey(p);
    if (!key || !globalThis.__EXIST[key]) throw new Error('ENOENT ' + p);
    const h = (String(key).match(/\/([0-9a-f]{16})\.png$/) || [])[1];
    return { byteLength: (h && V52_SIZE[h]) || 16974 };
  };
  // FsUtil de la base (module JS pur) : ecriture simulee -> le fichier existe ensuite (+ cache __WRITES)
  globalThis.__WRITES = [];
  if (opts.fsUtil) {
    globalThis.FsUtil = {
      _c1056: {
        _c1055: function (d) { st.mkdirs.push(d); },
        _c1053: function (d) { return true; },
        list: function () { return []; }
      },
      File: {
        _c1053: function (p) { const key = _fkey(p); return !!(key && globalThis.__EXIST[key]); },
        read: function (p) { const key = _fkey(p); if (!key || !globalThis.__EXIST[key]) throw new Error('ENOENT ' + p); return { byteLength: 16974 }; },
        write: function (p, buf, mode) {
          globalThis.__WRITES.push({ p: p, n: buf && (buf.byteLength || buf.length || 0), mode: mode });
          if (opts.fsWriteThrows) throw new Error('EACCES disque');
          const key = _fkey(p);
          if (key) globalThis.__EXIST[key] = true;
        },
        'delete': function () {}
      }
    };
  } else delete globalThis.FsUtil;
  // telephone : Java est absent du moteur JS (sauf opts.java pour tester le diagnostic)
  if (opts.java) globalThis.Java = opts.java; else if (opts.noJava) delete globalThis.Java;
  if (opts.c265Base) globalThis._c265 = { _c258: opts.c265Base }; else delete globalThis._c265;
  if (opts.platformBase) globalThis.Platform = { _c258: opts.platformBase }; else delete globalThis.Platform;
  // TaleAssets realiste : table reconstruite avec les seules images de base ; toute cle inconnue -> null
  globalThis.TaleAssets = {
    _c2748: [], _c2749: null,
    _c2750: function () {
      if (!this._c2749) { this._c2749 = {}; for (const k of this._c2748) this._c2749[k] = BASE_ASSETS[k] || null; }
      return this._c2749;
    },
    _c1391: function (k) {
      st.c1391Calls.push(k);
      if (opts.taleThrows) throw new Error('TaleAssets KO');
      if (opts.realPaths) return V52_HASH[k] ? '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V52_HASH[k] + '.png' : null;
      return BASE_ASSETS[k] || null;
    }
  };
  globalThis.__X = false; globalThis.__AIM = false; globalThis.__VB_AUTOMOVE = false; globalThis.__VB_AUTODODGE = true;
  globalThis.__VB_SET_AUTOMOVE = function (on) { globalThis.__VB_AUTOMOVE = !!on; return globalThis.__VB_AUTOMOVE; };
  globalThis.__VB_SET_AUTODODGE = function (on) { globalThis.__VB_AUTODODGE = !!on; return globalThis.__VB_AUTODODGE; };
  globalThis.ModMenuItems = [
    { name: 'X-Ray', category: 'Combat', plus: false, description: 'voit les ennemis', _c1201: function () { return !!globalThis.__X; }, _c1131: function () { globalThis.__X = !globalThis.__X; } },
    { name: 'Aim Bot', category: 'Combat', plus: false, description: 'vise', _c1201: function () { return !!globalThis.__AIM; }, _c1131: function () { globalThis.__AIM = !globalThis.__AIM; } },
    { name: 'Auto Dodge', category: 'Battle', plus: false, description: 'Automatically dodges bullets', _c1201: function () { return !!globalThis.__VB_AUTODODGE; }, _c1131: function () { globalThis.__VB_SET_AUTODODGE(!globalThis.__VB_AUTODODGE); } },
    { name: 'Auto Move', category: 'Battle', plus: false, description: 'deplacement auto', _c1201: function () { return !!globalThis.__VB_AUTOMOVE; }, _c1131: function () { globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE); } },
    { name: 'Font', category: 'Visual', plus: false, description: 'police', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Status Changer', category: 'Misc', plus: false, description: 'statut', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Save Rewards', category: 'Lobby', plus: false, description: 'recompenses', _c1201: function () { return false; }, _c1131: function () {} }
  ];
  globalThis.translateName = function (s) { return s; };
  globalThis.translateDesc = function (s) { return s; };
  globalThis.Locale = { search: 'Rechercher' };
  globalThis.FrameTicks = [];
  globalThis.NativeAPI = { _c255: { _c1060: { _c1062: function () {} } } };
  globalThis._c1119 = function Scroll(w, h, n) { const self = this; this.vis = 1; this.ptr = { add: function () { return { writeU8: function (v) { self.vis = v; } }; }, isNull: function () { return false; } }; this._c1453 = function () {}; this._c1059 = function (x, y) { this.x = x; this.y = y; }; this._c1121 = function () {}; st.scrolls.push(this); };
  globalThis.Text = function Text(parent, x, y, txt, size) { this.x = x; };
  // widget image + bouton realiste : un chemin nul / vide leve une erreur (comme ScString._c281(null))
  globalThis._c1561 = function Btn(parent, asset, x, y, w, h, cb) {
    st.btnCount++;
    if (opts.btnThrowsAt && st.btnCount === opts.btnThrowsAt) throw new TypeError('Cannot read properties of null (reading length)');
    if (asset === null || asset === undefined || asset === '') throw new TypeError('Cannot read properties of null (reading length)');
    this.asset = asset; this.x = x; this.y = y; this.w = w; this.h = h; this.cb = cb; this.button = this; this.parent = parent;
    const selfBtn = this; this.vis = 1;
    this.ptr = { add: function () { return { writeU8: function (v) { selfBtn.vis = v; } }; } };
    this.assetLog = [asset];
    this._c1563 = function (a, w, h) { this.asset = a; this.w = w; this.h = h; this.assetLog.push(a); };
    if (!/^base:|^\/.*save\/taleFiles\//.test(asset)) throw new Error('chemin image invalide: ' + asset);
  };
  globalThis._c1560 = function SearchBar(parent, x, y, ph, size, a, cb) { const self = this; this.vis = 1; this.cb = cb; this.x = x; this.y = y; this.closed = 0; this.ptr = { add: function () { return { writeU8: function (v) { self.vis = v; } }; } }; this._c1319 = function () { self.closed++; }; st.fields.push(this); };
  globalThis._c1082 = function Label(parent, x, y, text, scale) { this.parent = parent; this.x = x; this.y = y; this.text = text; this.scale = scale; this.color = 0xFFFFFFFF; this.vis = 1; const selfL = this; this.ptr = { add: function () { return { writeU8: function (v) { selfL.vis = v; } }; } }; this._c1084 = function (c) { this.color = c >>> 0; }; this._c1086 = function (t) { this.text = String(t); }; st.labels.push(this); };
  let cardSeq = 0;
  globalThis._c1564 = function Card(parent, x, y, title, desc, icon, cb) {
    if (opts.tabCardsThrow && parent && parent._c1101 !== undefined && desc === '') throw new Error('carte onglet en erreur');
    this.parent = parent; this.title = new String(title); this.desc = desc; this.onClick = cb; this.state = 'disabled'; this.x = x; this.y = y;
    this.title._c1084 = function (c) { this.color = c; st.tabColors.push(c); };
    this.title._c1086 = function (t) { this.text = String(t); };
    this.title._c1059 = function (x, y) { this.x = x; this.y = y; };
    this.id = ++cardSeq; this.scales = [];
    const selfCard = this; this.vis = 1;
    this.ptr = { add: function () { return { writeU8: function (v) { selfCard.vis = v; } }; } };
    this._c1090 = function (a, b) { this.scales.push([a, b]); };
    this._c1059 = function (x, y) { this.x = x; this.y = y; };
    this._c1581 = function () { this.state = 'enabled'; };
    this._c1576 = function () { this.state = 'disabled'; };
    this._c1585 = function (s) { this.state = s; };
    st.cards.push(this);
  };
  const self = {
    _c1975: [], _c2601: null, _c2600: null, _c2561: null, _c2562: null, _c2563: null, _c2564: null, _c2565: null, _c2566: null,
    _c2603: function () { return opts.langSuffix || ''; },
    _c1745: function () { return {}; },
    _c1744: function () {},
    opened: 0,
    _c2576: function () { this.opened++; return 1; },
    _c1357: function () { const l = this._c2601 || []; for (let i = 0; i < l.length; i++) { try { l[i](); } catch (_) {} } }
  };
  const a0 = { fake: 'target' };
  const gridFn = new Function('a0', gridSrc + '\nreturn fn_createModMenuCategories_0x701b4735ba90.call(this, a0);');
  return { st: st, self: self, a0: a0, gridFn: gridFn };
}

// --- 3a. reproduction du bug v35 : TaleAssets renvoie null pour vb35 -> ancien code = erreur ---
{
  const m = runtimeMocks({});
  const st = m.st;
  let v35Boom = false;
  try {
    globalThis.__ST = st;
    const bad = new globalThis._c1561({}, globalThis.TaleAssets._c1391('vb35_tab_all'), -336, -206, 100, 32, function () {});
  } catch (e) { v35Boom = true; }
  ok(v35Boom, 'bug v35 reproduit: TaleAssets._c1391("vb35_tab_all") = null -> le widget image leve une erreur');
  ok(st.c1391Calls.indexOf('vb35_tab_all') >= 0 && globalThis.TaleAssets._c1391('vb35_tab_all') === null, 'bug v35 reproduit: la table reconstruite ne connait pas les cles vb35');
  st.c1391Calls.length = 0;
  // v38 avec images absentes : onglets en cartes (visibles sans aucune image)
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v38 (sans images): la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  ok(!!api && api.entries.length === 7 && api.tabs.length === 6, 'v38 (sans images): 7 cartes + 6 onglets cartes');
  ok(api.tabs.every(function (t) { return !!t._vbCard && t.button === t._vbCard; }), 'v38 (sans images): onglets = cartes _c1564');
  ok(api.tabs.map(function (t) { return t._c1081; }).join(',') === 'All Mods,Combat,Battle,Visual,Lobby,Misc', 'v38: ordre des 6 onglets');
  ok(st.c1391Calls.every(function (k) { return !/vb35/.test(k); }), 'v38: TaleAssets n est jamais appele avec une cle vb35 (' + st.c1391Calls.join(',') + ')');
  ok(m.st.cards.filter(function (c) { return String(c.title) === 'Auto Dodge'; }).length === 1, 'v38: carte Auto Dodge presente');
  const card = function (n) { return api.entries.filter(function (e) { return e.title === n; })[0]._c2602; };
  card('Auto Dodge').onClick(0);
  ok(globalThis.__VB_AUTODODGE === false && card('Auto Dodge').state === 'disabled' && m.self.opened === 0, 'v38: Auto Dodge clic simple -> eteint, aucune page');
  card('Auto Dodge').onClick(0);
  ok(globalThis.__VB_AUTODODGE === true && card('Auto Dodge').state === 'enabled', 'v38: Auto Dodge second clic -> actif');
  api.tabs[2].button.onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge,Auto Move', 'v38: onglet Battle filtre la grille');
  api.tabs[0].button.onClick(0);
  ok(api.entries.every(function (e) { return e.visible; }), 'v38: All Mods remontre tout');
  ok(globalThis.__VB_AUTODODGE === true && globalThis.__VB_AUTOMOVE === false, 'v38: etats intacts apres filtrage');
  // cartes onglets en erreur + images absentes -> repli anciens onglets v30 (allmodsbutton...)
  const mf = runtimeMocks({ existFiles: [], tabCardsThrow: true });
  mf.gridFn.call(mf.self, mf.a0);
  const apif = mf.self.__vbMenuV29;
  ok(!!apif && apif.entries.length === 7 && apif.tabs.length === 6, 'v38 (cartes onglet en erreur, sans images): 7 cartes + 6 onglets de repli');
  ok(apif.tabs.map(function (t) { return t._c1562; }).join(',') === 'allmodsbutton,combatbutton,battlebutton,visualbutton,lobbybutton,miscbutton', 'v38 (repli): anciens onglets v30 (allmodsbutton...)');
  ok(apif.tabs.every(function (t) { return t.button.w === 60 && t.button.h === 25 && t.button.y === -205; }), 'v38 (repli): onglets 60x25 a la position v30');
  ok(apif.tabs[0].button.asset === 'base:allmodsbuttonenabled', 'v38 (repli): All Mods en surbrillance (' + apif.tabs[0].button.asset + ')');
  apif.tabs[1].button.cb(0);
  ok(apif.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot' && apif.tabs[1].button.asset === 'base:combatbuttonenabled' && apif.tabs[0].button.asset === 'base:allmodsbutton', 'v38 (repli): onglet Combat filtre et surbrillance');
  apif.tabs[0].button.cb(0);
  ok(apif.entries.length === 7 && apif.entries.every(function (e) { return e.visible; }), 'v38 (repli): All Mods remontre tout');
}

// --- 3b. images presentes + cartes onglets en erreur -> onglets colores en image (repli) ---
{
  const base = '/data/user/0/com.supercell.brawlstars';
  const exist = VB35_FILES.map(function (f) { return base + '/save/taleFiles/vb35/' + f + '.png'; });
  const m = runtimeMocks({ existFiles: exist, tabCardsThrow: true });
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v36 (images presentes): grille ouverte sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  ok(api.tabs.length === 6 && api.tabs.every(function (t) { return t.button.w === 100 && t.button.h === 32 && t.button.y === -206; }), 'v36 (colore): 6 onglets 100x32');
  ok(api.tabs.map(function (t) { return t._c1081; }).join(',') === 'All Mods,Combat,Battle,Visual,Lobby,Misc', 'v36 (colore): ordre All Mods, Combat, Battle, Visual, Lobby, Misc');
  ok(api.tabs[0].button.asset === base + '/save/taleFiles/vb35/tab_allenabled.png', 'v36 (colore): All Mods -> image tab_allenabled.png en chemin direct (' + api.tabs[0].button.asset + ')');
  ok(api.tabs[1].button.asset === base + '/save/taleFiles/vb35/tab_combat.png', 'v36 (colore): Combat -> image tab_combat.png en chemin direct');
  ok(m.st.c1391Calls.indexOf('vb35_tab_all') < 0 && m.st.c1391Calls.every(function (k) { return !/vb35/.test(k); }), 'v36 (colore): aucune cle vb35 demandee a TaleAssets');
  api.tabs[1].button.cb(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v36 (colore): onglet Combat filtre');
  ok(api.tabs[1].button.asset === base + '/save/taleFiles/vb35/tab_combatenabled.png' && api.tabs[0].button.asset === base + '/save/taleFiles/vb35/tab_all.png', 'v36 (colore): surbrillance via image enabled');
  for (const [i, f] of [[2, 'battle'], [3, 'visual'], [4, 'lobby'], [5, 'misc']]) {
    api.tabs[i].button.cb(0);
    ok(api.tabs[i].button.asset === base + '/save/taleFiles/vb35/tab_' + f + 'enabled.png', 'v36 (colore): onglet ' + f + ' -> image enabled');
  }
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Status Changer', 'v36 (colore): onglet Misc filtre');
  api.tabs[0].button.cb(0);
  ok(api.entries.length === 7 && api.entries.every(function (e) { return e.visible; }), 'v36 (colore): All Mods remontre tout');
  // reouverture
  globalThis.FrameTicks.length = 0;
  m.gridFn.call(m.self, m.a0);
  ok(m.self.__vbMenuV29.tabs[0].button.asset === base + '/save/taleFiles/vb35/tab_allenabled.png', 'v36 (colore): reouverture -> All Mods en surbrillance');
}

// --- 3c. base de sauvegarde dynamique (_c265._c258) + langue _ru ---
{
  const base = '/data/user/0/com.supercell.brawlstars.clone';
  const exist = VB35_FILES.map(function (f) { return base + '/save/taleFiles/vb35/' + f + '.png'; });
  const m = runtimeMocks({ existFiles: exist, c265Base: base, langSuffix: '_ru', tabCardsThrow: true });
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null && m.self.__vbMenuV29.tabs[0].button.asset === base + '/save/taleFiles/vb35/tab_allenabled.png', 'v36: chemin dynamique _c265._c258 utilise (' + (m.self.__vbMenuV29 && m.self.__vbMenuV29.tabs[0].button.asset) + ')');
  ok(m.self.__vbMenuV29.tabs.length === 6 && m.self.__vbMenuV29.tabs[0]._c1562 === null, 'v36: langue _ru -> onglets colores sans suffixe de langue');
  // meme chose avec des images absentes et _ru : repli avec suffixe _ru
  const m2 = runtimeMocks({ existFiles: [], langSuffix: '_ru', tabCardsThrow: true });
  m2.gridFn.call(m2.self, m2.a0);
  ok(m2.self.__vbMenuV29.tabs.length === 6 && m2.self.__vbMenuV29.tabs[0].button.asset === 'base:allmodsbuttonenabled_ru', 'v36: repli _ru -> anciens onglets avec suffixe de langue (' + (m2.self.__vbMenuV29 && m2.self.__vbMenuV29.tabs[0] ? m2.self.__vbMenuV29.tabs[0].button.asset : '?') + ')');
  // onglets cartes : aucun suffixe de langue
  const m3 = runtimeMocks({ existFiles: [], c265Base: base, langSuffix: '_ru' });
  m3.gridFn.call(m3.self, m3.a0);
  ok(m3.self.__vbMenuV29.tabs.length === 6 && !!m3.self.__vbMenuV29.tabs[0]._vbCard && m3.self.__vbMenuV29.tabs[0].w === 0.46, 'v38: langue _ru -> onglets cartes (sans suffixe de langue)');
}

// --- 3d. cartes onglets en erreur + onglet image en erreur au 3e widget -> repli anciens onglets, pas de plantage ---
{
  const base = '/data/user/0/com.supercell.brawlstars';
  const exist = VB35_FILES.map(function (f) { return base + '/save/taleFiles/vb35/' + f + '.png'; });
  const m = runtimeMocks({ existFiles: exist, btnThrowsAt: 3, tabCardsThrow: true });
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v38 (widget image en erreur): la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  ok(!!api && api.entries.length === 7 && api.tabs.length === 6 && api.tabs.every(function (t) { return t._c1562 && !t._vbCard; }), 'v38 (widget image en erreur): repli anciens onglets, pas de double barre (' + (api && api.tabs.length) + ')');
  ok(m.self._c2562 && m.st.cards.length >= 5, 'v36 (widget en erreur): panneau et cartes crees');
  api.selectCategory('Battle', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge,Auto Move', 'v36 (widget en erreur): filtrage par categorie fonctionne quand meme');
  const c = api.entries.filter(function (e) { return e.title === 'Auto Dodge'; })[0]._c2602;
  c.onClick(0);
  ok(globalThis.__VB_AUTODODGE === false && c.state === 'disabled', 'v36 (widget en erreur): carte Auto Dodge cliquable');
  c.onClick(0);
}

// --- 3e. tout echoue (images absentes + TaleAssets en erreur) -> grille sans onglets, menu ouvert ---
{
  const m = runtimeMocks({ existFiles: [], taleThrows: true, tabCardsThrow: true });
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v38 (repli impossible): la grille s ouvre sans erreur (' + (err && err.message) + ')');
  ok(m.self.__vbMenuV29.entries.length === 7 && m.self.__vbMenuV29.tabs.length === 0, 'v38 (repli impossible): cartes presentes, grille sans onglets');
}

// ---------- 4. parcours complet : clic sur le bouton flottant -> ouverture du panneau -> grille ----------
{
  // vrai code d ouverture du menu d'origine (fn_b47358f00), avec ses collaborateurs simules
  const os = src.indexOf('  function fn_b47358f00() {');
  const oe = src.indexOf('\n  }\n', os);
  const openSrc = src.slice(os, oe + 5);
  ok(os > 0 && openSrc.indexOf('l1._c2589') >= 0 && openSrc.indexOf('l1._c2588') >= 0, 'ouverture: code d origine fn_b47358f00 extrait (panneaux + rappel grille _c2589)');
  function runOpen(opts, label) {
    const base = '/data/user/0/com.supercell.brawlstars';
    const exist = opts.exist ? VB35_FILES.map(function (f) { return base + '/save/taleFiles/vb35/' + f + '.png'; }) : [];
    const m = runtimeMocks(Object.assign({ existFiles: exist }, opts.mocks || {}));
    const self = m.self;
    const openLog = { frame: 0, panes: 0, gridCalls: 0, p0: 0, p1: 0, p2: 0, tabBar: 0, motion: 0, layout: 0 };
    self._c1175 = { ptr: {} };
    self._c2587 = function () { openLog.frame++; };
    // _c2588(cb) : cree un panneau et garde le rappel ; la mise en page appelle le rappel (comme _c2558/_c2650)
    self._c2588 = function (cb) { openLog.panes++; openLog.layout++; return cb({ pane: openLog.panes }); };
    self._c2589 = function (a0) { openLog.gridCalls++; openLog.gridA0 = a0; return m.gridFn.call(self, a0); };
    self._c2590 = function () { openLog.p0++; };
    self._c2591 = function () { openLog.p1++; };
    self._c2592 = function () { openLog.p2++; };
    self._c2593 = function () { openLog.tabBar++; };
    self._c2594 = function () {};
    self._c2171 = function () {};
    self._c1626 = function () {};
    globalThis._c1647 = function Panel(p, a, b) { this.ptr = { add: function () { return { writeFloat: function () {}, writeU8: function () {} }; } }; this._c1626 = function () {}; openLog.panel = this; };
    globalThis.vr_260 = { _c642: function () {}, _c765: function () { openLog.motion++; } };
    globalThis.Locale = { _c558: '', _c559: '', _c560: '', _c561: '', search: 'Rechercher' };
    // clic sur le bouton flottant : fn_b47358f00 sur ModMenuUI
    let err = null;
    try { new Function(openSrc + '\nreturn fn_b47358f00.call(this);').call(self); } catch (e) { err = e; }
    ok(err === null, 'ouverture (' + label + '): clic bouton flottant -> aucune erreur (' + (err && (err.message || err)) + ')');
    ok(openLog.frame === 1 && openLog.panes === 4 && openLog.gridCalls === 1 && openLog.p0 === 1 && openLog.p1 === 1 && openLog.p2 === 1, 'ouverture (' + label + '): panneau cadre + 4 panneaux, rappel grille appele');
    ok(!!openLog.panel && self._c2143 === openLog.panel, 'ouverture (' + label + '): panneau principal du menu cree');
    const api = self.__vbMenuV29;
    ok(!!api && api.entries.length === 7 && self._c2562 && self._c2562.ptr, 'ouverture (' + label + '): grille creee (7 cartes, zone de defilement)');
    return { self: self, api: api, log: openLog, st: m.st, a0: openLog.gridA0 };
  }
  // A. parcours reel du telephone : images vb35 presentes -> onglets colores
  const A = runOpen({ exist: true }, 'images presentes');
  ok(A.api.tabs.length === 6 && A.api.tabs.every(function (t) { return !!t._vbCard && t._vbCard.parent._c1101 === A.a0 && t._vbCard.y === -206 && t._vbCard.scales[0][0] === 0.46; }), 'ouverture (images presentes): 6 onglets cartes rattaches au panneau');
  A.api.tabs[2].button.onClick(0);
  ok(A.api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge,Auto Move', 'ouverture (images presentes): clic onglet Battle -> filtre');
  const cA = A.api.entries.filter(function (e) { return e.title === 'Auto Dodge'; })[0]._c2602;
  cA.onClick(0);
  ok(globalThis.__VB_AUTODODGE === false && cA.state === 'disabled' && A.self.opened === 0, 'ouverture (images presentes): clic carte Auto Dodge -> eteint, aucune page');
  cA.onClick(0);
  ok(globalThis.__VB_AUTODODGE === true && cA.state === 'enabled', 'ouverture (images presentes): re-clic -> actif');
  // B. images absentes (extraction pas encore finie) -> le menu s ouvre avec les anciens onglets
  const B = runOpen({ exist: false }, 'images absentes');
  ok(B.api.tabs.length === 6 && B.api.tabs.every(function (t) { return !!t._vbCard && t._vbCard.parent._c1101 === B.a0; }), 'ouverture (images absentes): onglets cartes (visibles sans image)');
  B.api.tabs[1].button.onClick(0);
  ok(B.api.entries.filter(function (e) { return e.visible; }).length === 2, 'ouverture (images absentes): onglet Combat filtre');
  // C. widget image en erreur -> le menu s ouvre quand meme, sans onglets
  const C = runOpen({ exist: true, mocks: { tabCardsThrow: true, btnThrowsAt: 1, taleThrows: true } }, 'widget en erreur');
  ok(C.api.entries.length === 7 && C.api.tabs.length === 0 && C.st.cards.length >= 5, 'ouverture (widget en erreur): menu ouvert avec les cartes, sans onglets');
}

// ---------- 5. moteur v36 : Auto Dodge eteint = pas d'esquive, Auto Move continue ----------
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
  const m = src.match(/\/\/ ===== Velocity Brawl v(?:3[789]|4[0-9]|5[0-9]) : moteur de dodge/);
  if (!m) throw new Error('bloc moteur v36/v37 introuvable');
  new Function(src.slice(m.index) + '\n//# sourceURL=engine_v36.js')();
  const T = globalThis.__VB_TEST, BRAIN = globalThis.__VB_BRAIN;
  const OWN = [450, 450], SPD = 800, RAD = 40;
  const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  function makeGrid(w, h) { const g = { __bounds: { w: w, h: h } }; for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; } return g; }
  function mkState(props) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: null, mapCenter: [1500, 1500] }, props || {}); }
  const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, Players: { p2: { id: 'e9', x: 2300, y: 1500, hp: 1000, maxHp: 4000, team: 2, range: 1200 } } });
  globalThis.__VB_AUTOMOVE = false; globalThis.__VB_AUTODODGE = false;
  BRAIN.reset(); NOW += 1000;
  ok(T.DODGE(st, null, null, OWN, SPD, RAD, CFG) === undefined, 'v36: Auto Dodge eteint + Auto Move eteint -> pas de direction');
  globalThis.__VB_AUTOMOVE = true;
  BRAIN.reset(); NOW += 100;
  const a1 = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(typeof a1 === 'number' && isFinite(a1) && globalThis.__VB_LAST && globalThis.__VB_LAST.move && globalThis.__VB_LAST.move.brain === true && a1 === globalThis.__VB_LAST.move.ang, 'v36: Auto Move actif + Auto Dodge eteint -> direction Auto Move pure');
  globalThis.__VB_AUTODODGE = true;
  BRAIN.reset(); NOW += 100;
  const a2 = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
  ok(typeof a2 === 'number' && isFinite(a2), 'v36: Auto Dodge rallume -> direction');
  ok(typeof T.ENG.collectShared === 'function' && typeof T.ENG.scanStats === 'function' && T.FARM === undefined, 'v34: perf + Auto Farm retire conserves');
  globalThis.__VB_AUTODODGE = true; globalThis.__VB_AUTOMOVE = false;
}


// ---------- 6. v37 : structure (extraction autonome des onglets, cerveau v29, moteur d'esquive v37) ----------
{
  ok(/\/\/ ===== Velocity Brawl v(?:3[789]|4[0-9]|5[0-9]) : moteur de dodge/.test(src), 'v37: en-tete moteur v37');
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
  ok(src.indexOf('if (vb35Need && typeof globalThis.__VB_ENSURE_TABS === "function")') >= 0 && src.indexOf('globalThis.__VB_ENSURE_TABS = function () {') >= 0, 'v37: veilleur branche sur __VB_ENSURE_TABS (fonction definie + appelee)');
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
    const m = runtimeMocks({ existFiles: [], tabCardsThrow: true }); // File.exists() du faux Frida repond false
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
    const m = runtimeMocks({ existFiles: [], tabCardsThrow: true });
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


// ---------- 9. v38 : chaque onglet a un visuel visible rattache au panneau ----------
{
  const m = runtimeMocks({ existFiles: [] });
  m.gridFn.call(m.self, m.a0);
  const api = m.self.__vbMenuV29;
  const DEFS = [
    ['All Mods', -336, 0xFF7CFF4D], ['Combat', -232, 0xFF5CC8FF], ['Battle', -128, 0xFFFF5C5C],
    ['Visual', -24, 0xFF5C9BFF], ['Lobby', 80, 0xFFC98BFF], ['Misc', 184, 0xFFFFB24D]
  ];
  const ACTIVE = 0xFF00FF00;
  ok(api.tabs.length === 6, 'v38: 6 onglets');
  const seenColors = [];
  for (let i = 0; i < DEFS.length; i++) {
    const t = api.tabs[i], c = t._vbCard;
    const p = DEFS[i];
    ok(!!c && c === t.button && t._c1081 === p[0], 'v38: onglet ' + p[0] + ' = carte _c1564 rattachee');
    ok(!!c && !!c.parent && c.parent._c1101 === m.a0 && c.parent._c1099 === undefined, 'v38: onglet ' + p[0] + ' ajoute au panneau (parent _c1101 = panneau, pas la grille defilante)');
    ok(!!c && !!c.ptr && typeof c.ptr.add === 'function' && typeof c.ptr.add(8).writeU8 === 'function', 'v38: onglet ' + p[0] + ' widget natif present (ptr + drapeau de visibilite)');
    ok(!!c && c.scales.length === 1 && c.scales[0][0] === 0.46 && c.scales[0][1] === 0.46, 'v38: onglet ' + p[0] + ' echelle non nulle 0.46 (' + JSON.stringify(c.scales) + ')');
    ok(!!c && c.x === p[1] && c.y === -206, 'v38: onglet ' + p[0] + ' positionne (' + (c && c.x) + ', ' + (c && c.y) + ')');
    ok(!!c && typeof String(c.title) === 'string' && String(c.title).indexOf(p[0]) >= 0 && /^[^\x00-\x7F] /.test(String(c.title)), 'v38: onglet ' + p[0] + ' titre non vide avec icone + libelle (' + String(c.title) + ')');
    const col = c.title.color >>> 0;
    ok((col >>> 24) === 0xFF, 'v38: onglet ' + p[0] + ' couleur de titre opaque (alpha 0xFF) : 0x' + col.toString(16));
    ok(typeof c.onClick === 'function', 'v38: onglet ' + p[0] + ' clic branche');
    ok((i === 0 ? col === ACTIVE : col === (p[2] >>> 0)), 'v38: onglet ' + p[0] + ' couleur ' + (i === 0 ? 'verte active' : 'de sa categorie'));
    seenColors.push(col);
  }
  ok(new Set(seenColors.slice(1)).size === 5, 'v38: les 5 categories ont 5 couleurs distinctes');
  // clic sur Combat : surbrillance verte + filtrage
  api.tabs[1].button.onClick(0);
  ok((api.tabs[1]._vbCard.title.color >>> 0) === ACTIVE && (api.tabs[0]._vbCard.title.color >>> 0) === (DEFS[0][2] >>> 0) && (api.tabs[2]._vbCard.title.color >>> 0) === (DEFS[2][2] >>> 0), 'v38: clic Combat -> titre vert, All Mods reprend sa couleur');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v38: clic Combat -> grille filtree');
  api.tabs[0].button.onClick(0);
  ok((api.tabs[0]._vbCard.title.color >>> 0) === ACTIVE && (api.tabs[1]._vbCard.title.color >>> 0) === (DEFS[1][2] >>> 0) && api.entries.every(function (e) { return e.visible; }), 'v38: retour All Mods -> vert actif, tout visible');
  ok(m.st.tabColors.length >= 6, 'v38: couleurs de titres appliquees (' + m.st.tabColors.length + ')');
  ok(api.tabs.every(function (t) { return t._c1562 === null; }), 'v38: onglets cartes independants des PNG vb35');
}


// ---------- 10. v39 : aimbot ameliore integre dans la base v38 ----------
{
  ok(/\/\/ ===== Velocity Brawl v(?:4[0-9]|5[0-9]) : moteur de dodge/.test(src), 'v52: en-tete moteur v4x');
  ok(/\/\/ ===== Velocity Brawl v(?:4[0-9]|5[0-9]) : moteur d'esquive fige sur la fusion Anode \+ Velocity =====/.test(src), 'v41: en-tete moteur d esquive fige v4x');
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

// ---------- 11. v40 : recherche visible (loupe, pave, champ du jeu, etiquette, filtre combine) + en-tete ----------
{
  ok(src.indexOf('self._c2564 = new _c1564(') >= 0 && src.indexOf('TaleAssets._c1391("searchicon")') < 0, 'v40: bouton loupe = carte _c1564 (plus de PNG searchicon)');
  ok(src.indexOf('const VB40_SEARCH_SCALE = 0.42;') >= 0 && src.indexOf('const VB40_KEY_SCALE = 0.42;') >= 0, 'v40: constantes de taille loupe / pave');
  const m = runtimeMocks({ existFiles: V52_FILES });
  evalV49();
  const st = m.st;
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v40: la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  const S = m.self._c2564;
  let padRef = null;
  const clickSearch = function () { if (typeof S.onClick === 'function') clickSearch(); else S.cb(0); };
  const clickBack = function () { const pb = padRef.back; if (typeof pb.onClick === 'function') pb.onClick(0); else pb.cb(0); };
  const clickTab = function (i) { const b = api.tabs[i].button; if (typeof b.onClick === 'function') b.onClick(0); else b.cb(0); };
  ok(!!S && typeof S.cb === 'function' && S._vbPng === true, 'v41: bouton Rechercher = bouton image PNG cliquable');
  ok(S.parent && S.parent._c1101 === m.a0, 'v41: bouton Rechercher rattache au panneau');
  ok(S.w === 17 && S.h === 18 && S.x === 348 && S.y === -202, 'v52: loupe PNG 17x18 a (348, -206)');
  ok(S.asset === 'base:searchicon', 'v42: bouton Rechercher -> image PNG loupe de base searchicon (' + S.asset + ')');
  ok(st.labels.filter(function (l) { return l.scale === 0.26; }).length === 0 && st.labels.filter(function (l) { return l.x === 278 && l.y === -202; })[0].text === 'Recherche' && (st.labels.filter(function (l) { return l.x === 278 && l.y === -202; })[0].color >>> 0) === 0xFF5CC8FF, 'v41: libelle "Recherche" a cote de la loupe (' + (st.labels.filter(function (l) { return l.x === 278 && l.y === -202; })[0] && st.labels.filter(function (l) { return l.x === 278 && l.y === -202; })[0].text) + ')');
  ok(st.labels.filter(function (l) { return l.x === 278 && l.y === -202; })[0].scale === 0.34 && api.searchState().isPng === true, 'v52: libelle Recherche .34 a (278, -206) + mode PNG actif');
  ok(st.labels.length >= 1 && st.labels.filter(function (l) { return l.y === -180; })[0].text.indexOf('Velocity Brawl') >= 0 && st.labels.filter(function (l) { return l.y === -180; })[0].text.indexOf('7 mods') >= 0, 'v41: en-tete titre + nombre de mods (' + st.labels.filter(function (l) { return l.y === -180; })[0].text + ')');
  ok(st.labels.filter(function (l) { return l.y === -180; })[0].scale > 0 && (st.labels.filter(function (l) { return l.y === -180; })[0].color >>> 0) === 0xFFFFE14D, 'v40: en-tete visible (echelle > 0, couleur or)');
  ok(st.scrolls.length === 1 && st.scrolls[0].vis === 1, 'v40: grille visible au depart');
  // --- ouvrir la recherche : pave + champ + onglets masques + grille masquee
  clickSearch();
  let s = api.searchState();
  ok(s.mode === 'edit' && !!s.pad, 'v40: clic Rechercher -> pave de saisie ouvert');
  const pad = s.pad;
  ok(pad.keys.length === 29, 'v40: pave -> 26 lettres + Retour arriere + Effacer + OK (' + pad.keys.length + ')');
  const key = function (t) { return pad.keys.filter(function (k) { return String(k.title) === t; })[0]; };
  ok('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').every(function (L) { return !!key(L); }), 'v40: pave -> 26 touches A-Z');
  ok(!!key('⌫') && !!key('Effacer') && !!key('OK'), 'v40: pave -> touches ⌫, Effacer, OK');
  ok(pad.keys.every(function (k) { return k.scales.length === 1 && k.scales[0][0] > 0 && k.parent && k.parent._c1101 === m.a0; }), 'v40: touches rattachees au panneau, echelle non nulle');
  ok(pad.keys.every(function (k) { return k.vis === 1; }), 'v40: touches visibles quand le pave est ouvert');
  padRef = pad;
  ok(!!pad.back && pad.back._vbPng === true && pad.back.asset === 'base:backbutton' && pad.back.vis === 1, 'v42: bouton retour = image PNG fleche de base backbutton, visible (' + (pad.back && pad.back.asset) + ')');
  ok(pad.back.w === 17 && pad.back.h === 18 && pad.back.x === -390 && pad.back.y === -202 && pad.back.parent && pad.back.parent._c1101 === m.a0, 'v52: fleche retour 17x18 rattachee au panneau, en haut a gauche (-390, -206)');
  ok(!!pad.backLabel && pad.backLabel.text === 'Retour' && (pad.backLabel.color >>> 0) === 0xFFFFB24D && pad.backLabel.scale === 0.34 && pad.backLabel.x === -344 && pad.backLabel.y === -202, 'v52: libelle "Retour" .34 a (-344, -206) a cote de la fleche (' + (pad.backLabel && pad.backLabel.text) + ')');
  ok(!!pad.field && pad.field.vis === 1 && typeof pad.field.cb === 'function', 'v40: champ de saisie du jeu affiche (vraie saisie clavier)');
  ok(pad.label && pad.label.text.indexOf('...') >= 0 && pad.label.scale > 0, 'v40: etiquette de recherche affichee a vide (' + (pad.label && pad.label.text) + ')');
  ok(api.tabs.every(function (t) { return t.button.vis === 0; }), 'v40: onglets masques pendant la saisie');
  ok(st.scrolls[0].vis === 0, 'v40: grille masquee pendant la saisie (le pave prend la place)');
  ok(st.labels.filter(function (l) { return l.y === -180; })[0].text === '', 'v40: en-tete masque pendant la saisie (place au pave)');
  // --- taper A I M avec le pave
  key('A').onClick(0); key('I').onClick(0); key('M').onClick(0);
  s = api.searchState();
  ok(s.query === 'AIM', 'v40: lettres tapees -> texte cherche = AIM (' + s.query + ')');
  ok(pad.label.text.indexOf('AIM') >= 0 && pad.label.text.indexOf('1 mod') >= 0, 'v40: etiquette -> texte cherche visible + 1 mod (' + pad.label.text + ')');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot', 'v40: filtre en direct -> Aim Bot seul');
  // --- OK : applique la recherche
  key('OK').onClick(0);
  s = api.searchState();
  ok(s.mode === 'active' && pad.keys.every(function (k) { return k.vis === 0; }) && pad.field.vis === 0, 'v40: OK -> pave referme, filtre applique');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot', 'v40: grille filtree -> Aim Bot');
  ok(st.scrolls[0].vis === 1 && api.tabs.every(function (t) { return t.button.vis === 0; }), 'v40: grille remontree, onglets masques en recherche active');
  ok(st.labels.filter(function (l) { return l.x === 278 && l.y === -202; })[0].text === 'Recherche' && (st.labels.filter(function (l) { return l.x === 278 && l.y === -202; })[0].color >>> 0) === 0xFF7CFF4D, 'v41: libelle Recherche vert en recherche active');
  ok(pad.label.text.indexOf('AIM') >= 0 && pad.label.text.indexOf('1 mod') >= 0 && pad.label.vis !== 0, 'v40: etiquette en recherche active (' + pad.label.text + ')');
  ok(st.labels.filter(function (l) { return l.y === -180; })[0].text.indexOf('Velocity Brawl') >= 0 && st.labels.filter(function (l) { return l.y === -180; })[0].text.indexOf('1 mod') >= 0, 'v40: en-tete -> 1 mod affiche (' + st.labels.filter(function (l) { return l.y === -180; })[0].text + ')');
  // --- re-clic Rechercher : rouvre le pave avec la requete ; Retour arriere ; Effacer
  clickSearch();
  ok(api.searchState().mode === 'edit' && api.searchState().query === 'AIM', 'v40: re-clic Rechercher en mode actif -> pave rouvert avec la requete');
  key('⌫').onClick(0);
  ok(api.searchState().query === 'AI', 'v40: Retour arriere -> AI (' + api.searchState().query + ')');
  ok(api.entries.every(function (e) { return !e.visible || e.title === 'Aim Bot'; }), 'v40: "AI" -> Aim Bot toujours seul');
  key('Effacer').onClick(0);
  ok(api.searchState().query === '' && pad.label.text.indexOf('...') >= 0, 'v40: Effacer -> texte cherche vide');
  ok(api.entries.every(function (e) { return e.visible; }), 'v40: texte vide -> toute la categorie visible');
  // --- OK avec texte vide -> quitte la recherche
  key('OK').onClick(0);
  ok(api.searchState().mode === 'off' && api.tabs.every(function (t) { return t.button.vis === 1; }) && pad.keys.every(function (k) { return k.vis === 0; }), 'v40: OK a vide -> retour a la grille + onglets');
  ok(st.labels.filter(function (l) { return l.y === -180; })[0].text.indexOf('Velocity Brawl') >= 0 && st.labels.filter(function (l) { return l.y === -180; })[0].text.indexOf('7 mods') >= 0, 'v40: en-tete -> 7 mods (' + st.labels.filter(function (l) { return l.y === -180; })[0].text + ')');
  ok((st.labels.filter(function (l) { return l.x === 278 && l.y === -202; })[0].color >>> 0) === 0xFF5CC8FF, 'v41: libelle Recherche redevient bleu');
  // --- combinaison categorie + recherche : onglet Combat puis "AIM"
  clickTab(1);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v40: onglet Combat -> X-Ray, Aim Bot');
  clickSearch();
  key('A').onClick(0); key('I').onClick(0); key('M').onClick(0);
  ok(pad.label.text.indexOf('1 mod') >= 0, 'v40: Combat + AIM -> compteur 1 mod pendant la saisie (' + pad.label.text + ')');
  key('OK').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot', 'v40: Combat + "AIM" -> Aim Bot seul');
  ok(api.searchState().headerText.indexOf('1 mod') >= 0, 'v40: en-tete -> 1 mod avec Combat + AIM');
  // --- Effacer pendant la recherche combinée : garde la categorie Combat
  clickSearch(); key('Effacer').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v40: Effacer garde la categorie Combat -> X-Ray, Aim Bot');
  // --- Bouton retour (fleche) : quitte la recherche, remet onglets + grille, garde la categorie
  key('M').onClick(0);
  clickBack();
  ok(api.searchState().mode === 'off' && api.searchState().query === '' && api.tabs.every(function (t) { return t.button.vis === 1; }), 'v40: Retour -> recherche fermee, onglets visibles');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v40: Retour -> categorie Combat conservee');
  ok(pad.keys.every(function (k) { return k.vis === 0; }) && pad.back.vis === 0 && pad.field.vis === 0 && pad.field.closed >= 1 && pad.backLabel.text === '', 'v41: Retour -> pave, fleche, libelle et champ masques');
  ok(st.scrolls[0].vis === 1 && (st.labels.filter(function (l) { return l.x === 278 && l.y === -202; })[0].color >>> 0) === 0xFF5CC8FF && st.labels.filter(function (l) { return l.x === 278 && l.y === -202; })[0].text === 'Recherche', 'v41: Retour -> grille visible, libelle Recherche bleu');
  ok(st.labels.filter(function (l) { return l.y === -180; })[0].text.indexOf('Velocity Brawl') >= 0 && st.labels.filter(function (l) { return l.y === -180; })[0].text.indexOf('2 mods') >= 0, 'v40: Retour -> en-tete 2 mods (categorie Combat conservee) (' + st.labels.filter(function (l) { return l.y === -180; })[0].text + ')');
  clickTab(0);
  // --- recherche multi-mods : "AUTO" -> Auto Dodge, Auto Move
  clickSearch();
  key('A').onClick(0); key('U').onClick(0); key('T').onClick(0); key('O').onClick(0); key('OK').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge,Auto Move', 'v40: "AUTO" -> Auto Dodge, Auto Move');
  ok(api.searchState().labelText.indexOf('2 mods') >= 0 && api.searchState().headerText.indexOf('2 mods') >= 0, 'v40: etiquette et en-tete -> 2 mods (' + api.searchState().labelText + ')');
  ok(typeof pad.back.cb === 'function' && pad.back.vis === 1 && pad.backLabel.text === 'Retour', 'v41: bouton retour + libelle visibles en recherche active');
  clickBack();
  // --- vraie saisie clavier (champ du jeu) : filtre en direct
  clickSearch();
  pad.field.cb('font');
  ok(api.searchState().query === 'font' && api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Font', 'v40: saisie clavier du jeu -> filtre Font');
  ok(pad.label.text.indexOf('font') >= 0, 'v40: texte saisi au clavier affiche dans l etiquette (' + pad.label.text + ')');
  pad.field.cb('');
  ok(api.entries.every(function (e) { return e.visible; }) && api.searchState().mode === 'edit', 'v40: champ vide -> toute la liste, pave toujours ouvert');
  pad.field.cb('dodge');
  key('OK').onClick(0);
  ok(api.searchState().mode === 'active' && api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge', 'v40: saisie clavier "dodge" + OK -> Auto Dodge');
  ok(pad.field.vis === 0, 'v40: champ du jeu masque en recherche active');
  clickBack();
  // --- API applySearch : combine aussi avec la categorie active
  clickTab(2);
  api.applySearch('dodge');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge', 'v40: applySearch + categorie Battle -> Auto Dodge');
  api.applySearch('');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge,Auto Move', 'v40: applySearch vide -> categorie Battle seule');
  clickTab(0);
  ok(api.entries.every(function (e) { return e.visible; }) && st.labels.filter(function (l) { return l.y === -180; })[0].text.indexOf('7 mods') >= 0, 'v40: All Mods -> tout visible + en-tete 7 mods');
  // --- recherche inconnue : 0 mod, pas d erreur
  clickSearch();
  key('Z').onClick(0); key('Z').onClick(0); key('OK').onClick(0);
  ok(api.searchState().mode === 'active' && api.entries.every(function (e) { return !e.visible; }) && pad.label.text.indexOf('0 mod') >= 0, 'v40: recherche sans resultat -> 0 mod (' + pad.label.text + ')');
  clickBack();
  ok(api.entries.every(function (e) { return e.visible; }), 'v40: Retour -> tout revient');
  // --- aucune reference interdite
  ok(src.indexOf('__VB_FARM') < 0 && src.indexOf('vb_farm') < 0, 'v40: aucune reference Auto Farm');
}

// ---------- 12. v52 : PNG de Valt en base64 + ecrits par FsUtil (sans Java) dans save/taleFiles ----------
{
  ok(src.indexOf('// ===== VB v52 : images PNG du menu') >= 0, 'v52: bloc images PNG present');
  ok(src.indexOf('var SENTINEL = DEST_DIR + "/.tale_extract_done_v52";') >= 0, 'v52: sentinelle de l extracteur _v52');
  ok(/if \(dst\.exists\(\) && dst\.length\(\) > 0\) \{\s*skipped\+\+/.test(src) === false, 'v52: l extracteur de la base ne saute plus les fichiers deja presents');
  const hs = src.indexOf('// ===== VB v52 : images PNG du menu');
  const he = src.indexOf('\n})();', hs);
  const head45 = hs >= 0 && he > hs ? src.slice(hs, he) : '';
  ok(head45.length > 1000, 'v52: bloc head v52 present');
  ok(head45.replace(/\/\/[^\n]*/g, '').indexOf('Java.perform') < 0 && head45.replace(/\/\/[^\n]*/g, '').indexOf('__taleRead(') < 0, 'v52: ecriture des PNG sans Java.perform ni __taleRead');
  ok(head45.indexOf('FsUtil') >= 0 && head45.indexOf('fu.File.write(path, buf, "wb")') >= 0, 'v52: ecriture par FsUtil.File.write (meme module que la base)');
  ok(head45.indexOf('Promise.resolve().then') >= 0, 'v52: ecriture tentee des le chargement du script (micro-tache)');
  ok(head45.indexOf('function vb52JavaState') >= 0 && head45.indexOf('typeof Java === "undefined"') >= 0, 'v52: diagnostic avec la raison exacte de Java indisponible');
  ok(src.indexOf('__VB_V52_PREP()') >= 0, 'v52: PREP appele avant la creation des onglets');
  ok(head45.indexOf('__VB_V52_PATHS') >= 0 && head45.indexOf('__VB_V52_PATH') >= 0 && head45.indexOf('__VB_V52_PATH0') >= 0 && head45.indexOf('__VB_V52_WRITE') >= 0 && head45.indexOf('__VB_V52_DIAGSTR') >= 0, 'v52: helpers PNG (chemins de la base, WRITE, diagnostic)');
  ok(src.indexOf('vbDiagLabel') < 0 && src.indexOf('__VB_V52_DIAGSTR') >= 0, 'v52: ligne de diagnostic a l ecran retiree (helper __VB_V52_DIAGSTR conserve)');
  ok(src.indexOf('"__VB_V52_KICK"') < 0 && src.indexOf('__VB_V44_') < 0 && src.indexOf('__VB_V43_') < 0 && src.indexOf('__VB_V42_') < 0, 'v52: plus aucune globale v42/v43/v44');
  ok(src.indexOf('"_vbPng": true') >= 0, 'v52: onglets/loupe/fleche -> boutons _c1561 image (_vbPng)');
  ok(src.indexOf('ta._c2748') < 0 && src.indexOf('va._c2748') < 0, 'v52: aucune modification de la table TaleAssets au runtime (chemins de la base uniquement)');
  const crypto = require('crypto');
  // --- table INFO + PNG integres en base64
  const hm = head45.match(/var INFO = \{([\s\S]*?)\n  \};/);
  ok(!!hm, 'v52: table INFO cle -> [hash, taille]');
  const info = {};
  if (hm) { for (const mm of hm[1].matchAll(/"([^"]+)":\s*\["([0-9a-f]{16})",\s*(\d+)\]/g)) info[mm[1]] = { hash: mm[2], size: +mm[3] }; }
  const ikeys = Object.keys(info);
  ok(ikeys.length === 14, 'v52: 14 images (6 onglets x2 + loupe + fleche) (' + ikeys.length + ')');
  const BASE_KEYS = ['allmodsbutton', 'allmodsbuttonenabled', 'combatbutton', 'combatbuttonenabled', 'battlebutton', 'battlebuttonenabled', 'visualbutton', 'visualbuttonenabled', 'lobbybutton', 'lobbybuttonenabled', 'miscbutton', 'miscbuttonenabled', 'searchicon', 'backbutton'];
  ok(BASE_KEYS.every(function (k) { return !!info[k]; }), 'v52: les 14 cles sont celles des images de la base (allmodsbutton, ..., searchicon, backbutton)');
  ok(ikeys.every(function (k) { return crypto.createHash('sha256').update(k, 'utf8').digest('hex').slice(0, 16) === info[k].hash; }), 'v52: nom de fichier = sha256(cle)[:16] (meme regle que la base)');
  ok(BASE_KEYS.every(function (k) { return src.indexOf('_obj_969.' + k + ' = ') >= 0; }), 'v52: les 14 cles sont dans la table _obj_969 de la base (donc dans TaleAssets)');
  ok(BASE_KEYS.every(function (k) { return src.indexOf('"SOUS:' + k + '"') < 0 && src.indexOf('"' + k + '"') >= 0; }), 'v52: les 14 cles sont dans la liste _obj_2601 de la base');
  const bm = head45.match(/var B64 = \{([\s\S]*?)\n  \};/);
  ok(!!bm, 'v52: table B64 (PNG de Valt en base64) presente');
  const b64 = {};
  if (bm) { for (const mm of bm[1].matchAll(/"([^"]+)":\s*"([A-Za-z0-9+/=]+)"/g)) b64[mm[1]] = mm[2]; }
  ok(ikeys.every(function (k) { return typeof b64[k] === 'string' && b64[k].length > 100; }), 'v52: 14 PNG en base64 (' + Object.keys(b64).length + ')');
  const MAP45 = [['allmodsbutton', 'tab_all'], ['allmodsbuttonenabled', 'tab_all_on'], ['combatbutton', 'tab_combat'], ['combatbuttonenabled', 'tab_combat_on'], ['battlebutton', 'tab_battle'], ['battlebuttonenabled', 'tab_battle_on'], ['visualbutton', 'tab_visual'], ['visualbuttonenabled', 'tab_visual_on'], ['lobbybutton', 'tab_lobby'], ['lobbybuttonenabled', 'tab_lobby_on'], ['miscbutton', 'tab_misc'], ['miscbuttonenabled', 'tab_misc_on'], ['searchicon', 'search'], ['backbutton', 'back']];
  for (const [k, clean] of MAP45) {
    const real = fs.readFileSync('v42_assets/' + info[k].hash + '.png');
    ok(real.length === info[k].size && real[0] === 0x89 && real[1] === 0x50 && real[2] === 0x4e && real[3] === 0x47, 'v52: PNG de Valt valide v42_assets/' + info[k].hash + '.png (' + real.length + ' o)');
    ok(real.indexOf(Buffer.from('sRGB')) > 0 && real.indexOf(Buffer.from('pHYs')) > 0, 'v52: chunks sRGB + pHYs comme les images de base : ' + clean);
    const emb = Buffer.from(b64[k] || '', 'base64');
    ok(emb.length === real.length && emb.equals(real), 'v52: base64 integre = exactement le PNG de Valt ' + clean + ' (' + emb.length + ' o)');
    const srcPng = fs.existsSync('assets/vb42/' + clean + '.png') ? fs.readFileSync('assets/vb42/' + clean + '.png') : null;
    ok(!!srcPng && srcPng.equals(real), 'v52: v42_assets = assets/vb42/' + clean + '.png');
  }
  // --- runtime : Java absent (comme sur le telephone), FsUtil present, aucun fichier au depart
  const m = runtimeMocks({ fsUtil: true, noJava: true, realPaths: true });
  evalV49();
  ok(Object.keys(globalThis.__EXIST).length === 0, 'v52: avant le menu, aucun PNG dans save/taleFiles');
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v52: la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  const st = m.st;
  const w0 = globalThis.__WRITES.filter(function (w) { return w.mode === 'wb' && w.p.indexOf('vb52_diag.txt') < 0; });
  ok(w0.length === 14, 'v52: 14 PNG ecrits par FsUtil.File.write ("wb") avant les onglets (' + w0.length + ')');
  ok(BASE_KEYS.every(function (k) { return w0.some(function (w) { return w.p === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + info[k].hash + '.png' && w.n === info[k].size; }); }), 'v52: chaque PNG ecrit au chemin de TaleAssets._c1391(cle) (save/taleFiles/<hash>.png) avec sa taille exacte');
  ok(V52_FILES.every(function (f) { return globalThis.__EXIST[f]; }), 'v52: les 14 fichiers existent apres l ecriture');
  ok(st.mkdirs.length >= 1, 'v52: dossier save/taleFiles cree avant ecriture (FsUtil._c1056._c1055)');
  ok(globalThis.Java === undefined, 'v52: test execute sans Java (comme le moteur JS du telephone)');
  ok(api.tabs.length === 6 && api.tabs.every(function (t) { return t._vbPng === true && t.button && typeof t.button.cb === 'function'; }), 'v52: 6 onglets = boutons image PNG cliquables');
  ok(api.tabs.every(function (t) { return t.button.w === 54 && t.button.h === 20 && t.button.y === -208; }), 'v52: onglets 54x20 a y -208');
  ok(api.tabs.map(function (t) { return t.button.x; }).join(',') === '-325,-213,-101,11,123,235', 'v52: positions des 6 onglets (espaces de 112)');
  ok(api.tabs.every(function (t) { return t.button.parent && t.button.parent._c1101 === m.a0; }), 'v52: onglets rattaches au panneau');
  ok(api.tabs.map(function (t) { return t.button.asset; }).join(',') === [V52_HASH.allmodsbuttonenabled, V52_HASH.combatbutton, V52_HASH.battlebutton, V52_HASH.visualbutton, V52_HASH.lobbybutton, V52_HASH.miscbutton].map(function (h) { return '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + h + '.png'; }).join(','), 'v52: image de chaque onglet = PNG de Valt via le chemin de la base (All Mods actif au depart) : ' + api.tabs.map(function (t) { return t.button.asset; }).join(','));
  ok(api.tabs.every(function (t) { return t._c1562 === null; }), 'v52: onglets PNG independants des anciens PNG vb35');
  ok(st.labels.filter(function (l) { return String(l.text).indexOf('VB52 ') === 0; }).length === 0, 'v52: plus de ligne de diagnostic a l ecran');
  const dstr = typeof globalThis.__VB_V52_DIAGSTR === 'function' ? String(globalThis.__VB_V52_DIAGSTR()) : '';
  ok(dstr.indexOf('VB52 Fs1 Fl1 W14/14 S16974 K1 Jundef ') === 0 && dstr.indexOf(' E:') < 0 && dstr.slice(-12) === 'cc01ff64.png', 'v52: diagnostic (rappel) = 14/14 ecrits, taille 16974 relue, chemin bon (K1), Java absent (undef) (' + dstr + ')');
  // --- v52 : libelles des onglets sous les images, couleurs actif/inactif, en-tete deplace
  ok(api.tabs.every(function (t) { return t.label === null; }), 'v52: plus de libelle texte sous les onglets (label null)');
  ok(st.labels.filter(function (l) { return l.y === -186; }).length === 0, 'v52: aucun texte a y -186 sous les onglets');
  ok(api.tabs.map(function (t) { return t._c1081; }).join(',') === 'All Mods,Combat,Battle,Visual,Lobby,Misc', 'v52: les 6 onglets gardent leur nom');
  const hdr0 = st.labels.filter(function (l) { return l.y === -180; })[0];
  ok(!!hdr0 && hdr0.scale === 0.55, 'v52: en-tete remonte a y -180 (place d origine au-dessus de la grille)');
  api.tabs[1].button.cb(0);
  ok(api.tabs[1].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V52_HASH.combatbuttonenabled + '.png' && api.tabs[0].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V52_HASH.allmodsbutton + '.png', 'v45: clic Combat -> image active combatbuttonenabled, All Mods reprend allmodsbutton');
  ok(api.tabs.every(function (t) { return t.label === null; }), 'v52: toujours aucun libelle apres changement d onglet');
  ok(api.tabs[1].button.w === 54 && api.tabs[1].button.h === 20 && api.tabs[1].button.x === -213 && api.tabs[1].button.y === -208, 'v52: taille 54x20 et position conservees apres changement d image');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v52: clic Combat -> grille filtree (inchange)');
  ok(st.c1391Calls.indexOf('combatbuttonenabled') >= 0 && st.c1391Calls.indexOf('allmodsbuttonenabled') >= 0, 'v52: images demandees via TaleAssets._c1391 (cles de base)');
  api.tabs[0].button.cb(0);
  ok(api.tabs[0].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V52_HASH.allmodsbuttonenabled + '.png' && api.tabs[1].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V52_HASH.combatbutton + '.png' && api.entries.every(function (e) { return e.visible; }), 'v52: retour All Mods -> image active + tout visible');
  const S = m.self._c2564;
  ok(S._vbPng === true && S.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V52_HASH.searchicon + '.png', 'v52: bouton Recherche = loupe PNG searchicon (' + S.asset + ')');
  S.cb(0);
  const pad = api.searchState().pad;
  ok(!!pad && pad.back._vbPng === true && pad.back.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V52_HASH.backbutton + '.png' && pad.backLabel.text === 'Retour', 'v52: bouton retour = fleche PNG backbutton + libelle Retour (' + (pad && pad.back.asset) + ')');
  ok(api.tabs.every(function (t) { return t.button.vis === 0; }) && pad.back.vis === 1, 'v45: onglets PNG masques pendant la recherche, fleche visible');
  ok(api.tabs.every(function (t) { return t.label === null; }), 'v52: aucun libelle d onglet a masquer pendant la recherche');
  ok(pad.back.w === 17 && pad.back.h === 18 && pad.back.x === -390 && pad.backLabel.x === -344 && pad.backLabel.scale === 0.34, 'v52: fleche retour 17x18 + libelle Retour .34 a (-344, -206)');
  const key = function (t) { return pad.keys.filter(function (k) { return String(k.title) === t; })[0]; };
  key('A').onClick(0); key('I').onClick(0); key('M').onClick(0); key('OK').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot' && api.searchState().isPng === true, 'v52: recherche AIM -> Aim Bot seul, mode PNG conserve');
  pad.back.cb(0);
  ok(api.searchState().mode === 'off' && api.tabs.every(function (t) { return t.button.vis === 1; }) && api.entries.every(function (e) { return e.visible; }), 'v45: fleche Retour -> onglets PNG et grille reviennent');
  ok(api.tabs.every(function (t) { return t.label === null; }), 'v52: aucun libelle d onglet apres Retour (onglets seuls)');
  // --- diagnostic de Java : present mais unavailable=false / erreur de use / ok
  const mj = runtimeMocks({ fsUtil: true, noJava: true, java: { available: false } });
  mj.gridFn.call(mj.self, mj.a0);
  const dlj = String(globalThis.__VB_V52_DIAGSTR());
  ok(dlj.indexOf(' Joff ') > 0, 'v52: Java present mais disponibles=false -> diagnostic Joff (' + dlj + ')');
  const mj2 = runtimeMocks({ fsUtil: true, noJava: true, java: { available: true, use: function () { throw new Error('pas de pont Java'); } } });
  mj2.gridFn.call(mj2.self, mj2.a0);
  const dlj2 = String(globalThis.__VB_V52_DIAGSTR());
  ok(dlj2.indexOf(' Jerr:pas de pont Java') > 0, 'v52: erreur Java.use -> diagnostic Jerr avec le message exact (' + dlj2 + ')');
  const mj3 = runtimeMocks({ fsUtil: true, noJava: true, java: { available: true, use: function () { return {}; } } });
  mj3.gridFn.call(mj3.self, mj3.a0);
  const dlj3 = String(globalThis.__VB_V52_DIAGSTR());
  ok(dlj3.indexOf(' Jok ') > 0, 'v52: Java utilisable -> diagnostic Jok (' + dlj3 + ')');
  // --- repli : ni FsUtil ni fichier -> cartes v40, jamais de bouton invisible
  const mf = runtimeMocks({ noJava: true });
  mf.gridFn.call(mf.self, mf.a0);
  const apif = mf.self.__vbMenuV29;
  ok(apif.tabs.length === 6 && apif.tabs.every(function (t) { return !!t._vbCard && t.button === t._vbCard; }), 'v52 (repli sans FsUtil): onglets en cartes _c1564 v40');
  ok(!!mf.self._c2564 && mf.self._c2564._vbPng === undefined && String(mf.self._c2564.title).indexOf('Recherche') >= 0, 'v52 (repli): bouton Recherche en carte v40');
  const dlf = String(globalThis.__VB_V52_DIAGSTR());
  ok(dlf.indexOf('VB52 Fs0 Fl1 W0/14 S-1 K') === 0 && dlf.indexOf(' E:') > 0, 'v52 (repli): diagnostic Fs0, W0/14, S-1, erreur exacte (' + dlf + ')');
  // --- repli : FsUtil.File.write en erreur -> cartes v40 + diagnostic avec l erreur
  const mw = runtimeMocks({ fsUtil: true, noJava: true, fsWriteThrows: true });
  mw.gridFn.call(mw.self, mw.a0);
  ok(mw.self.__vbMenuV29.tabs.every(function (t) { return !!t._vbCard; }), 'v52 (ecriture en erreur): cartes v40');
  const dlw = String(globalThis.__VB_V52_DIAGSTR());
  ok(dlw.indexOf(' W0/14 ') > 0 && dlw.indexOf(' E:EACCES disque') > 0, 'v52 (ecriture en erreur): diagnostic W0/14 + EACCES (' + dlw + ')');
  // --- repli : boutons PNG en erreur -> cartes v40 (filet de securite)
  evalV49();
  const me = runtimeMocks({ fsUtil: true, noJava: true, btnThrowsAt: 1 });
  let err2 = null;
  try { me.gridFn.call(me.self, me.a0); } catch (e) { err2 = e; }
  ok(err2 === null && me.self.__vbMenuV29.tabs.length === 6 && me.self.__vbMenuV29.tabs.every(function (t) { return !!t._vbCard; }), 'v52 (bouton PNG en erreur): repli sur les cartes v40 sans plantage');
}

// ---------- 12. v52 : activation reelle de l Auto Move (fichier/menu -> __VB_AUTOMOVE -> tick du moteur) ----------
// Chemin du jeu : save/vb_automove.txt lu au demarrage, clic sur la carte Auto Move (__VB_SET_AUTOMOVE(!__VB_AUTOMOVE)),
// puis images de jeu avec ennemis et murs : __VB_DODGE doit rendre une direction finie (le crochet la traite comme
// un demi-tour si elle est nulle) et le personnage doit avancer vers son but. Le cerveau v3 doit rester utilise
// (aucun repli), et si v3 echoue (exception, plan nul, direction non finie) le moteur doit basculer sur le cerveau
// v29 de la v47 pour que l Auto Move continue de marcher.
{
  const HTM = { // murs : grille clairsemee comme le jeu (seules les tuiles bloquees existent)
    make: function (w, h) {
      const g = { __bounds: { w: w, h: h } };
      function wall(x, y) { if (!g[x]) g[x] = {}; g[x][y] = { position: [300 * x + 150, 300 * y + 150], _c3033: true }; }
      for (let x = 0; x < w; x++) { wall(x, 0); wall(x, h - 1); }
      for (let y = 0; y < h; y++) { wall(0, y); wall(w - 1, y); }
      for (let y = 3; y < 14; y++) wall(7, y);
      for (let y = 5; y < 12; y++) wall(15, y);
      for (let y = 2; y < 9; y++) wall(21, y);
      return g;
    }
  };
  function prep() {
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
    globalThis.__CALLS = { setMap: 0, setBounds: 0, setOwn: 0, setThreats: 0, plan: 0 };
    delete globalThis.__VB_ENGINE; delete globalThis.__VB_DEBUG;
    delete globalThis.__VB_LAST_ERR; globalThis.__VB_LAST = null;
    delete globalThis.__VB_BRAIN_FALLBACK;
  }
  function evalEngine52() {
    const m = src.match(/\/\/ ===== Velocity Brawl v(?:3[789]|4[0-9]|5[0-9]) : moteur de dodge/);
    if (!m) throw new Error('moteur v52 introuvable');
    new Function(src.slice(m.index) + '\n//# sourceURL=engine_v52.js')();
  }
  // 12a. fichier save/vb_automove.txt relu au demarrage (comme le jeu)
  prep(); globalThis.__READS = { 'C:/test/save/vb_automove.txt': 'on' }; delete globalThis.__VB_AUTOMOVE; evalEngine52();
  ok(globalThis.__VB_AUTOMOVE === true && !globalThis.__VB_LAST_ERR, 'v52: fichier vb_automove.txt "on" -> Auto Move actif au demarrage');
  prep(); globalThis.__READS = { 'C:/test/save/vb_automove.txt': 'off' }; delete globalThis.__VB_AUTOMOVE; evalEngine52();
  ok(globalThis.__VB_AUTOMOVE === false, 'v52: fichier vb_automove.txt "off" -> Auto Move inactif');
  ok(globalThis.__VB_AUTO_PATH && globalThis.__VB_AUTO_PATH() === 'C:/test/save/vb_automove.txt', 'v52: chemin save/vb_automove.txt conserve');
  // 12b. clic sur la carte Auto Move du menu (meme corps que _c1131 dans le libflint)
  prep(); delete globalThis.__VB_AUTOMOVE; evalEngine52();
  ok(globalThis.__VB_AUTOMOVE === false, 'v52: sans fichier -> Auto Move inactif au demarrage');
  ok(src.indexOf('globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE)') >= 0, 'v52: carte Auto Move du menu branchee sur __VB_SET_AUTOMOVE(!__VB_AUTOMOVE)');
  const onRes = globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE);   // clic sur la carte
  ok(onRes === true && globalThis.__VB_AUTOMOVE === true && globalThis.__FILES['C:/test/save/vb_automove.txt'] === 'on', 'v52: clic carte Auto Move -> flag actif + fichier "on"');
  const offRes = globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE);  // second clic
  ok(offRes === false && globalThis.__VB_AUTOMOVE === false && globalThis.__FILES['C:/test/save/vb_automove.txt'] === 'off', 'v52: second clic -> flag inactif + fichier "off"');
  globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE);                 // on reactive pour les ticks
  ok(globalThis.__VB_AUTOMOVE === true, 'v52: Auto Move reactive pour la simulation de jeu');
  // 12c. images de jeu : ennemis qui bougent + murs, Auto Move actif (Auto Dodge actif puis eteint)
  const g = HTM.make(30, 18);
  const pos = [1350, 1350], SPD = 800, RAD = 40, CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  const Players = {
    p0: { id: 'e0', name: 'colt', x: 3600, y: 1500, hp: 2600, maxHp: 4000, team: 2, range: 1200 },
    p1: { id: 'e1', name: 'frank', x: 2400, y: 2700, hp: 2600, maxHp: 4000, team: 2, range: 700 }
  };
  const st = { mode: 'generic', Projectiles: {}, Players: Players, _c1012: g, _c2892: 'own', ownTeam: 1, ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, ownName: 'piper' };
  const T = globalThis.__VB_TEST, BRAIN = globalThis.__VB_BRAIN;
  ok(!!T && typeof T.DODGE === 'function' && !!BRAIN && typeof BRAIN.plan === 'function', 'v52: __VB_DODGE et cerveau v3 exposes');
  if (BRAIN && BRAIN.reset) BRAIN.reset();
  globalThis.__VB_AUTODODGE = true; globalThis.__VB_BRAIN_FALLBACK = 0; delete globalThis.__VB_LAST_ERR;
  NOW += 5000;
  let finiteAD = 0, v3Used = 0, errs = 0, angles = {};
  for (let f = 0; f < 30; f++) {
    NOW += 60;
    Players.p0.x = 3600 + 600 * Math.sin(f / 8); Players.p0.y = 1500 + 500 * Math.cos(f / 6);
    Players.p1.x = 2400 + 500 * Math.sin(f / 9 + 1); Players.p1.y = 2700 + 400 * Math.cos(f / 7);
    const a = T.DODGE(st, null, null, pos, SPD, RAD, CFG);
    if (typeof a === 'number' && isFinite(a)) finiteAD++;
    if (globalThis.__VB_LAST && globalThis.__VB_LAST.move && globalThis.__VB_LAST.move.decision) v3Used++;
    if (globalThis.__VB_LAST_ERR) errs++;
    if (typeof a === 'number' && isFinite(a)) angles[Math.round(a * 10) / 10] = 1;
  }
  ok(finiteAD === 30, 'v52: Auto Move + Auto Dodge actifs -> 30/30 images avec une direction finie (' + finiteAD + '/30)');
  ok(v3Used === 30 && globalThis.__VB_BRAIN_FALLBACK === 0, 'v52: cerveau v3 utilise sur les 30 images, aucun repli (' + v3Used + ', repli ' + globalThis.__VB_BRAIN_FALLBACK + ')');
  ok(errs === 0 && !globalThis.__VB_LAST_ERR, 'v52: aucune erreur JS au tick (' + (globalThis.__VB_LAST_ERR || 'aucune') + ')');
  ok(Object.keys(angles).length >= 1, 'v52: direction non nulle rendue avec Auto Dodge actif (' + Object.keys(angles).length + ' angle(s))');
  // Auto Dodge eteint : Auto Move seul rend exactement move.ang et fait avancer vers le but
  globalThis.__VB_AUTODODGE = false; if (BRAIN && BRAIN.reset) BRAIN.reset(); globalThis.__VB_BRAIN_FALLBACK = 0;
  let finiteOnly = 0, toward = 0, goalDist = 0, distinctPos = 0, px = pos[0], py = pos[1], sumDot = 0, angSet = {};
  for (let f = 0; f < 40; f++) {
    NOW += 60;
    Players.p0.x = 3600 + 400 * Math.sin(f / 10); Players.p0.y = 1500 + 300 * Math.cos(f / 8);
    const a = T.DODGE(st, null, null, [px, py], SPD, RAD, CFG);
    const mv = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
    if (typeof a === 'number' && isFinite(a) && mv && a === mv.ang) { finiteOnly++; angSet[Math.round(a * 10) / 10] = 1; }
    if (mv && mv.goal && isFinite(mv.goal[0]) && isFinite(mv.goal[1])) {
      const gx = mv.goal[0] - px, gy = mv.goal[1] - py, gd = Math.hypot(gx, gy);
      if (gd > goalDist) goalDist = gd;
      if (gd > 80 && typeof a === 'number' && isFinite(a)) {
        const dot = Math.cos(a * Math.PI / 180) * gx + Math.sin(a * Math.PI / 180) * gy;
        sumDot += dot;
        if (dot > 0) toward++;
        const nx = px + Math.cos(a * Math.PI / 180) * 24, ny = py + Math.sin(a * Math.PI / 180) * 24;
        // avance seulement si la tuile n est pas un mur (bord / mur interieur)
        const tx = Math.floor(nx / 300), ty = Math.floor(ny / 300), col = g[tx], tl = col && col[ty];
        const blk = !(tx >= 0 && ty >= 0 && tx < 30 && ty < 18) || !!(tl && tl._c3033);
        if (!blk) { px = nx; py = ny; distinctPos++; }
      }
    }
  }
  ok(finiteOnly === 40, 'v52: Auto Move seul -> direction finie = move.ang sur 40/40 images (' + finiteOnly + '/40)');
  ok(Object.keys(angSet).length >= 3, 'v52: Auto Move seul -> la direction evolue avec les ennemis (' + Object.keys(angSet).length + ' angles distincts)');
  ok(goalDist > 150 && distinctPos >= 10 && toward >= 20 && sumDot > 0, 'v52: commande non nulle -> le personnage avance vers son but (' + distinctPos + ' pas, ' + toward + ' images vers le but, but a ' + Math.round(goalDist) + ' px)');
  ok(globalThis.__VB_BRAIN_FALLBACK === 0, 'v52: toujours aucun repli sur Auto Move seul');
  globalThis.__VB_AUTODODGE = true;
  // 12d. cerveau v3 : jamais "Rester ici" en boucle ni cout infini (champ de cout, portee, tableaux)
  {
    const gO = HTM.make(24, 24);
    const posO = [1500, 1500];
    if (BRAIN && BRAIN.reset) BRAIN.reset();
    globalThis.__VB_AUTODODGE = false; NOW += 5000;
    // carte vide, aucun ennemi : but de patrouille + cout fini
    const stEmpty = { mode: 'generic', Projectiles: {}, _c1012: gO, _c2892: 'own', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, ownName: 'shelly' };
    T.DODGE(stEmpty, null, null, posO, SPD, RAD, CFG);
    let mv = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
    ok(!!mv && mv.decision && isFinite(mv.decision.cost) && mv.decision.cost < 1e6 && typeof mv.decision.kind === 'string', 'v52 v3: carte vide -> decision avec cout fini (' + (mv && mv.decision && mv.decision.cost) + ', ' + (mv && mv.decision && mv.decision.kind) + ')');
    ok(Array.isArray(mv.cands) && mv.cands.length >= 2 && Array.isArray(mv.stateOrder) && mv.stateOrder.length === 8 && mv.stateOrder[0] === 'GAS', 'v52 v3: candidats et ordre des etats presents');
    ok(mv.goal && isFinite(mv.goal[0]) && isFinite(mv.goal[1]) && Math.hypot(mv.goal[0] - posO[0], mv.goal[1] - posO[1]) > 100, 'v52 v3: but de patrouille fini et different de la position');
    // un ennemi proche : plusieurs images, decision variee, jamais toutes "stay", cout toujours fini
    const stNear = { mode: 'generic', Projectiles: {}, _c1012: gO, _c2892: 'own', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, ownName: 'piper',
      Players: { p0: { id: 'e0', name: 'colt', x: 2100, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 1200 } } };
    if (BRAIN && BRAIN.reset) BRAIN.reset();
    let kinds = {}, stayFrames = 0, badCost = 0, badGoal = 0, badAng = 0, states = {};
    for (let f = 0; f < 25; f++) {
      NOW += 60;
      const a = T.DODGE(stNear, null, null, posO, SPD, RAD, CFG);
      mv = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
      if (!mv || !mv.decision) { badCost++; continue; }
      if (!isFinite(a)) badAng++;
      if (!isFinite(mv.decision.cost) || Math.abs(mv.decision.cost) > 1e9) badCost++;
      if (!mv.goal || !isFinite(mv.goal[0]) || !isFinite(mv.goal[1])) badGoal++;
      kinds[mv.decision.kind] = 1; states[mv.decision.state] = 1;
      if (mv.decision.kind === 'stay') stayFrames++;
    }
    ok(badAng === 0 && badCost === 0 && badGoal === 0, 'v52 v3: 25 images combat -> direction, cout et but finis (ang ' + badAng + ', cout ' + badCost + ', but ' + badGoal + ')');
    ok(stayFrames < 25 && (25 - stayFrames) >= 20 && !!(kinds.move || kinds.goal || kinds.cover || kinds.dodge), 'v52 v3: pas de "Rester ici" systematique (' + JSON.stringify(kinds) + ', stay ' + stayFrames + '/25)');
    ok(!!states.FIGHT || !!states.KEEP, 'v52 v3: etat de combat choisi (' + Object.keys(states).join(',') + ')');
    ok(BRAIN.stats && (BRAIN.stats.fieldFlood + BRAIN.stats.fieldReuse) > 0, 'v52 v3: champ de cout calcule/Reutilise (' + BRAIN.stats.fieldFlood + '/' + BRAIN.stats.fieldReuse + ')');
  }
  // 12e. repli sans donnees brawler (ni nom, ni portee, ni drapeaux) : direction finie, aucune erreur
  {
    const gB = HTM.make(24, 24);
    if (BRAIN && BRAIN.reset) BRAIN.reset(); globalThis.__VB_AUTODODGE = false; NOW += 5000;
    const stB = { Projectiles: {}, _c1012: gB, _c2892: 'own',
      Players: { p0: { id: 'zz', x: 1600, y: 1500, hp: 1000, maxHp: 3000, team: 2 }, p1: { id: 'zy', x: 2200, y: 2400, hp: 700, maxHp: 2000, team: 2 } } };
    let okB = 0, angB = null;
    for (let f = 0; f < 8; f++) { NOW += 60; const a = T.DODGE(stB, null, null, [1500, 1500], SPD, RAD, CFG); if (typeof a === 'number' && isFinite(a)) { okB++; angB = a; } }
    const mvB = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
    ok(okB === 8 && !globalThis.__VB_LAST_ERR, 'v52: sans donnees brawler -> 8/8 directions finies, aucune erreur (' + okB + '/8)');
    ok(!!mvB && isFinite(mvB.orng) && mvB.brawler === '' && mvB.dbgT && isFinite(mvB.dbgT.enemyReach), 'v52: repli brawler -> portee par defaut ' + (mvB && mvB.orng) + ', portee ennemie ' + (mvB && mvB.dbgT && mvB.dbgT.enemyReach));
  }
  // 12f. repli cerveau v29 (v47) si le cerveau v3 echoue : Auto Move rend quand meme une direction finie
  {
    const gR = HTM.make(30, 18);
    const stR = { mode: 'generic', Projectiles: {}, _c1012: gR, _c2892: 'own', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, ownName: 'shelly',
      Players: { p0: { id: 'e0', name: 'colt', x: 2600, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 1200 } } };
    const T3 = globalThis.__VB_TEST, B3 = globalThis.__VB_BRAIN;
    globalThis.__VB_AUTODODGE = false; NOW += 5000;
    const savedPlan = B3.plan;
    globalThis.__VB_BRAIN_FALLBACK = 0; delete globalThis.__VB_LAST_ERR;
    B3.plan = function () { throw new Error('panne v3 simulee'); };
    const aEx = T3.DODGE(stR, null, null, [1500, 1500], SPD, RAD, CFG);
    ok(typeof aEx === 'number' && isFinite(aEx) && globalThis.__VB_BRAIN_FALLBACK === 1 && globalThis.__VB_LAST && globalThis.__VB_LAST.move && globalThis.__VB_LAST.move.ang === aEx && globalThis.__VB_LAST.err.indexOf('panne v3 simulee') >= 0, 'v52: cerveau v3 en exception -> repli cerveau v29, direction finie + erreur journalisee');
    NOW += 200;
    B3.plan = function () { return { ang: NaN, goal: [NaN, NaN] }; };
    const aNaN = T3.DODGE(stR, null, null, [1500, 1500], SPD, RAD, CFG);
    ok(typeof aNaN === 'number' && isFinite(aNaN) && globalThis.__VB_BRAIN_FALLBACK === 2, 'v52: plan v3 a direction non finie -> repli cerveau v29');
    NOW += 200;
    B3.plan = function () { return null; };
    const aNull = T3.DODGE(stR, null, null, [1500, 1500], SPD, RAD, CFG);
    ok(typeof aNull === 'number' && isFinite(aNull) && globalThis.__VB_BRAIN_FALLBACK === 3, 'v52: plan v3 nul -> repli cerveau v29');
    NOW += 200;
    B3.plan = savedPlan;
    if (B3.reset) B3.reset();
    const aBack = T3.DODGE(stR, null, null, [1500, 1500], SPD, RAD, CFG);
    const mvBack = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
    ok(typeof aBack === 'number' && isFinite(aBack) && globalThis.__VB_BRAIN_FALLBACK === 3 && !!mvBack && !!mvBack.decision, 'v52: cerveau v3 retabli -> repris sans repli supplementaire');
  }
  // 12g. structure v52 : cerveau v29 de secours present, validation du plan, correctifs v3
  ok(src.indexOf('var __VB_BRAIN_V29 = (function () {') >= 0 && src.indexOf('__VB_BRAIN_V29.plan(state') >= 0, 'v52: cerveau v29 de secours present dans le moteur');
  ok(src.indexOf('function __vbMoveOk(m)') >= 0 && src.indexOf('if (!__vbMoveOk(move)) move = v29Fallback();') >= 0 && src.indexOf('if (typeof r !== "number" || !isFinite(r)) {') >= 0 && src.indexOf('if (typeof rF === "number" && isFinite(rF)) r = rF;') >= 0 && src.indexOf('} else r = __vbMoveOk(move) ? move.ang : undefined;') >= 0, 'v52: validation du plan (ang/goal finis) + repli dans __VB_DODGE');
  ok(src.indexOf('function collectThreats(ox, oy, items, zones, ownRad, step) {\n    var i, t;') >= 0, 'v52: collectThreats ne fuit plus de variable globale i/t');
  ok(src.indexOf('Object.prototype.hasOwnProperty.call(BRAWLS, k) ? BRAWLS[k] : null') >= 0 && src.indexOf('var inBox = fcValid && tix >= fc.bx0') >= 0, 'v52: profil brawler protege (prototype) + tableaux du champ bornes a la boite inondee');
  ok(src.indexOf('for (var i = 0; i < known.length && nE < 64; i++)') >= 0 || src.indexOf('var visF = k.visible ? 1 : opts.rememberWeight;') >= 0, 'v52: cerveau v3 (multi-ennemis, memoire hors vue) conserve');
  globalThis.__VB_AUTODODGE = true;
}

// ---------- 13. v52 : corrections de l'audit v49 (ennemi NaN, maxRange 1e12, los infini, code mort, lecons) ----------
{
  // mocks minimaux (comme audit_v49) : le moteur est recharge pour un etat propre.
  const hrs = () => Number(process.hrtime.bigint()) / 1e6;
  globalThis.__FILES = globalThis.__FILES || {};
  globalThis.__READS = globalThis.__READS || {};
  globalThis.File = class {
    constructor(p, m) { this.p = p; this.t = ''; }
    readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
    readBytes() { return this.readText(); }
    write(t) { this.t = String(t) + this.t; }
    flush() {}
    close() { globalThis.__FILES[this.p] = this.t; }
    exists() { return false; }
  };
  globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
  globalThis.__VB_ENGINE = 'both';
  const m = src.match(/\/\/ ===== Velocity Brawl v(?:3[789]|4[0-9]|5[0-9]) : moteur de dodge/);
  ok(!!m, 'v52: bloc moteur trouve pour la section audit');
  new Function(src.slice(m.index) + '\n//# sourceURL=engine_v52.js')();
  const T = globalThis.__VB_TEST, BRAIN = globalThis.__VB_BRAIN;
  const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  const g = { __bounds: { w: 24, h: 24 } };
  for (let x = 0; x < 24; x++) { g[x] = {}; for (let y = 0; y < 24; y++) g[x][y] = { _c3033: false }; }
  const mkState = (extra) => Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, _c2892: 'own', ownTeam: 1, ownName: 'colt', _c1012: g, Projectiles: {} }, extra || {});
  const fin = (v) => typeof v === 'number' && isFinite(v);
  const planFin = (p) => !!(p && fin(p.ang) && p.goal && fin(p.goal[0]) && fin(p.goal[1]) && p.navGoal && fin(p.navGoal[0]) && fin(p.navGoal[1]) && (!p.decision || fin(p.decision.cost)));

  // 13a. ennemi avec position imbriquee NaN : v3 filtre (plan fini) et Auto Move seul bouge encore
  {
    BRAIN.reset();
    globalThis.__VB_AUTODODGE = false; globalThis.__VB_AUTOMOVE = true;
    globalThis.__VB_BRAIN_FALLBACK = 0;
    const st = mkState({ Players: {
      p0: { id: 'e', name: 'colt', position: { x: NaN, y: 1500 }, hp: 3000, maxHp: 4000, team: 2, range: 1200 },
      p1: { id: 'e2', name: 'frank', pos: { x: Infinity, y: -Infinity }, hp: 3000, maxHp: 4000, team: 2, range: 700 },
      p2: { id: 'e3', name: 'piper', x: 2200, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 2900 }
    } });
    const a = T.DODGE(st, null, null, [1500, 1500], 800, 40, CFG);
    ok(fin(a), 'v52 audit: ennemi position NaN -> Auto Move rend une direction finie (' + a + ')');
    const mv = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
    ok(planFin(mv) && globalThis.__VB_BRAIN_FALLBACK === 0, 'v52 audit: plan v3 fini (ang/goal/navGoal/cost) sans repli, ennemi NaN ignore');
    // appel direct au cerveau avec col contenant un ennemi NaN
    BRAIN.reset();
    const p = BRAIN.plan(mkState({}), { enemies: [{ id: 'nan', name: 'colt', x: NaN, y: 1500, hpFrac: 0.8, hp: 3000, range: 1200, visible: true },
      { id: 'inf', name: 'piper', x: Infinity, y: 1500, hpFrac: 1, hp: 4000, range: 2900, visible: true }], items: [], zones: [] }, [1500, 1500], 800, 40, CFG);
    ok(planFin(p), 'v52 audit: BRAIN.plan avec ennemis NaN/Infinity -> sortie finie');
    // position joueur NaN : sortie finie aussi
    BRAIN.reset();
    const p2 = BRAIN.plan(mkState({}), { enemies: [], items: [], zones: [] }, [NaN, NaN], 800, 40, CFG);
    ok(planFin(p2), 'v52 audit: position joueur NaN -> sortie finie');
  }

  // 13b. projectile a maxRange enorme (1e12) : reponse rapide, direction finie (pas de gel wallDist)
  {
    BRAIN.reset();
    globalThis.__VB_AUTOMOVE = true; globalThis.__VB_AUTODODGE = true;
    const st = mkState({ Projectiles: { b0: { speed: 1500, maxRange: 1e12, owner: 9, _c3011: [1600, 1500], _c2353: 0, _c2932: Date.now() - 10, _c2047: 1e12, damage: 900 } } });
    const t0 = hrs();
    const a = T.DODGE(st, null, null, [1500, 1500], 800, 40, CFG);
    const dt = hrs() - t0;
    ok(fin(a) && dt < 1000, 'v52 audit: projectile maxRange 1e12 -> direction finie en ' + dt.toFixed(1) + ' ms (< 1000)');
  }

  // 13c. cible tres lointaine / infinie : BRAIN.plan rapide et fini (pas de gel losFree)
  {
    for (const y of [1e12, Infinity, -Infinity]) {
      BRAIN.reset();
      const t0 = hrs();
      const p = BRAIN.plan(mkState({}), { enemies: [{ id: 'e', name: 'colt', x: 1500, y: y, hpFrac: 0.8, hp: 3000, range: 1200, visible: true }], items: [], zones: [] }, [1500, 1500], 800, 40, CFG);
      const dt = hrs() - t0;
      ok(planFin(p) && dt < 1000, 'v52 audit: plan avec ennemi a y=' + y + ' fini en ' + dt.toFixed(1) + ' ms');
    }
    BRAIN.reset();
    const t1 = hrs();
    const p = BRAIN.plan(mkState({}), { enemies: [{ id: 'e', name: 'colt', x: 1500 + 1e12, y: 1500 + 1e12, hpFrac: 0.8, hp: 3000, range: 1200, visible: true }], items: [], zones: [] }, [1500, 1500], 800, 40, CFG);
    ok(planFin(p) && (hrs() - t1) < 1000, 'v52 audit: plan avec ennemi a (1e12, 1e12) fini sans gel');
  }

  // 13d. mini-fuzz : 120 plans avec ennemis/tirs/zones extremes -> aucune exception, sorties finies
  {
    let seed = 0xC0FFEE;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    let bad = 0, thr = 0;
    for (let f = 0; f < 120; f++) {
      const en = [];
      for (let i = 0; i < 6; i++) {
        const wr = rnd();
        en.push({ id: 'e' + i, name: ['colt', 'piper', 'frank', 'constructor', ''][i % 5], x: wr < 0.15 ? NaN : (wr < 0.25 ? Infinity : rnd() * 3000), y: wr < 0.15 ? 1500 : (wr < 0.25 ? -1e12 : rnd() * 3000), hpFrac: rnd(), hp: rnd() * 4000, range: rnd() * 3000, visible: true });
      }
      const items = [];
      for (let i = 0; i < 5; i++) items.push({ x: rnd() < 0.2 ? NaN : rnd() * 3000, y: rnd() * 3000, vx: (rnd() * 2 - 1) * 1500, vy: (rnd() * 2 - 1) * 1500, ttl: 1 + rnd() * 10, pre: 0, baseRad: 30 });
      const zones = [{ x: rnd() * 3000, y: rnd() * 3000, r: rnd() * 300, t0: 0, t1: 10 }];
      try {
        const p = BRAIN.plan(mkState({}), { enemies: en, items: items, zones: zones }, [rnd() < 0.05 ? NaN : 1500, 1500], 800, 40, CFG);
        if (!planFin(p)) bad++;
      } catch (e) { thr++; }
    }
    ok(thr === 0 && bad === 0, 'v52 audit: mini-fuzz 120 plans extremes -> 0 exception, 0 sortie non finie (' + thr + ', ' + bad + ')');
  }

  // 13e. __VB_LAST_ERR renseigne quand le plan v3 est nul ou invalide (pas seulement en exception)
  {
    BRAIN.reset();
    globalThis.__VB_AUTOMOVE = true; globalThis.__VB_AUTODODGE = false;
    const mkSt = () => mkState({ Players: { p0: { id: 'e', name: 'frank', x: 2100, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 700 } } });
    const st = mkSt();
    const saved = BRAIN.plan;
    globalThis.__VB_BRAIN_FALLBACK = 0; delete globalThis.__VB_LAST_ERR;
    BRAIN.plan = function () { return { ang: NaN, goal: [NaN, NaN], navGoal: [NaN, NaN], decision: { cost: NaN } }; };
    const aBad = T.DODGE(st, null, null, [1500, 1500], 800, 40, CFG);
    ok(fin(aBad) && /plan v3 invalide/.test(String(globalThis.__VB_LAST_ERR)) && /navGoal/.test(String(globalThis.__VB_LAST_ERR)), 'v52 audit: plan v3 invalide -> __VB_LAST_ERR renseigne (' + String(globalThis.__VB_LAST_ERR).substr(0, 80) + ')');
    globalThis.__VB_BRAIN_FALLBACK = 0; delete globalThis.__VB_LAST_ERR;
    BRAIN.plan = function () { return null; };
    const aNull = T.DODGE(mkSt(), null, null, [1500, 1500], 800, 40, CFG);
    ok(fin(aNull) && /plan v3 nul/.test(String(globalThis.__VB_LAST_ERR)) && globalThis.__VB_BRAIN_FALLBACK === 1, 'v52 audit: plan v3 nul -> __VB_LAST_ERR renseigne + repli v29');
    BRAIN.plan = saved; if (BRAIN.reset) BRAIN.reset();
  }

  // 13f. structure v52 : bornes, assainissement, code mort retire, lecons partagees
  ok(src.indexOf('while (d < maxDist && it++ < 256)') >= 0 && src.indexOf('while (d < maxDist && it++ < 1500)') >= 0 && src.indexOf('maxRange aberrant (1e12) plafonne') >= 0, 'v52 audit: wallDist/rayWallHit bornes + rem plafonne');
  const losBound = (src.match(/if \(!isFinite\(n\) \|\| n > 512\) n = 512;/g) || []).length;
  ok(losBound === 3, 'v52 audit: lignes de vue bornees (2 cerveaux + aimbot) (' + losBound + ' copies)');
  ok((src.match(/if \(!isFinite\(d\)\) return false; \/\/ v50 audit : NaN \/ Infinity = pas de ligne de vue fiable/g) || []).length === 3, 'v52 audit: losFree (v3, v29) et los aimbot refusent NaN/Infinity (3 copies)');
  ok(src.indexOf('var __VELOCITY = (function () {') >= 0 && (src.match(/var __VELOCITY = \(function \(\) \{/g) || []).length === 1 && src.indexOf('function __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {') < 0, 'v52 audit: definition morte de __VELOCITY / __VELOCITY_PICK retiree');
  ok(src.indexOf('_simTicks') < 0 && src.indexOf('lastMapSig') < 0 && src.indexOf('holdMs') < 0 && src.indexOf('itemCount') < 0 && src.indexOf('zoneCount') < 0 && src.indexOf('orbitDir') < 0, 'v52 audit: variables mortes retirees (_simTicks, lastMapSig, holdMs, itemCount, zoneCount, orbitDir)');
  ok(src.indexOf('let lbl41') < 0 && src.indexOf('label: lbl41') < 0, 'v52 audit: code mort lbl41 retire du menu genere');
  const sh = (src.match(/__VB_LESSONS_SHARED/g) || []).length;
  ok(sh >= 3, 'v52 audit: cache de lecons partage entre v3 et v29 (' + sh + ' references)');
  ok(src.indexOf('function __vbBadPlanMsg(m)') >= 0 && src.indexOf('if (!__vbMoveOk(move)) move = v29Fallback();') >= 0, 'v52 audit: motif de plan invalide + repli v29 conserves');
  ok(src.indexOf('if (!__vbMoveOk(move)) move = v29Fallback();') >= 0 && src.indexOf('if (typeof r !== "number" || !isFinite(r)) {') >= 0 && src.indexOf('if (typeof rF === "number" && isFinite(rF)) r = rF;') >= 0 && src.indexOf('} else r = __vbMoveOk(move) ? move.ang : undefined;') >= 0, 'v52: __VB_DODGE rend toujours une direction finie ou undefined');
  globalThis.__VB_AUTODODGE = true;
}

// ---------- 14. v52 : Auto Dodge v52 (Nani fin de rafale, Pam, non-rapprochement) + Auto Move v4 (garde des distances) ----------
{
  // structure du bundle v52
  ok(/\/\/ ===== Velocity Brawl v52 : moteur de dodge/.test(src), 'v52: en-tete moteur v52');
  ok((src.match(/var __VB_BRAIN = \(function \(\) \{/g) || []).length === 1 && (src.match(/globalThis\.__VB_BRAIN = __VB_BRAIN;/g) || []).length === 1, 'v52: un seul cerveau Auto Move (__VB_BRAIN)');
  for (const mk of ['convergeCloseMul', 'fanMarginDeg', 'fanW', '__vbETrack', 'approachW', 'noApproach', 'evx', 'evy']) {
    ok(src.indexOf(mk) >= 0, 'v52: Auto Dodge v52 -> ' + mk);
  }
  for (const mk of ['safeMargin: 150', 'rangeEdge: 0.92', 'var edge = opts.rangeEdge * orng;', 'var safe = er + opts.safeMargin + caution;', 'var cap = opts.rangeEdge * orng;', 'v4 : distance de securite = hors de la portee ennemie']) {
    ok(src.indexOf(mk) >= 0, 'v52: Auto Move v4 -> ' + mk);
  }
  const bA = src.indexOf('var __VB_BRAIN = (function () {'), bB = src.indexOf('globalThis.__VB_BRAIN = __VB_BRAIN;', bA);
  const v4blk = src.slice(bA, bB);
  ok(v4blk.indexOf('floorW = ownCls === "tank" ? 0.35 * orng : 0.55 * orng;') < 0 && v4blk.indexOf("// l'ennemi porte plus loin : il faut fermer jusqu'a notre distance efficace") < 0 && v4blk.indexOf('safeMargin: 150') >= 0, 'v52: ancienne fermeture a 55-66 % retiree du cerveau v4 (repli v29 inchange)');
  ok(src.indexOf('tale_extract_done_v52') >= 0 && src.indexOf('VB52_TAB_W = 54, VB52_TAB_H = 20') >= 0 && src.indexOf('vb52:init') >= 0, 'v52: menu v50 conserve (marqueurs v52, onglets 54x20)');

  // comportement Auto Move v4 sur le moteur du bundle
  globalThis.__FILES = {}; globalThis.__READS = {};
  globalThis.File = class {
    constructor(p) { this.p = p; }
    readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
    readBytes() { return this.readText(); }
    write(t) { globalThis.__FILES[this.p] = String(t); }
    flush() {} close() {}
  };
  globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
  globalThis.__VB_ENGINE = 'velocity';
  const m = src.match(/\/\/ ===== Velocity Brawl v52 : moteur de dodge/);
  ok(!!m, 'v52: bloc moteur trouve');
  new Function(src.slice(m.index) + '\n//# sourceURL=engine_v52.js')();
  const BR = globalThis.__VB_BRAIN;
  const OWN = [1500, 1500], SPD = 800, RAD = 40, CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  const g = { __bounds: { w: 24, h: 24 } };
  for (let x = 0; x < 24; x++) { g[x] = {}; for (let y = 0; y < 24; y++) g[x][y] = { _c3033: false }; }
  function mkB(props) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: g }, props || {}); }
  function runB(ownName, ownRange, enemies) {
    BR.reset(); BR.lessons.reset(); globalThis.__FILES['C:/test/save/vb_automove_lessons.json'] = ''; NOW += 1000;
    const p = BR.plan(mkB({ ownName: ownName, ownRange: ownRange }), { enemies: enemies }, OWN, SPD, RAD, CFG);
    return { want: Math.round(p.dbgT.want), kind: p.decision && p.decision.kind };
  }
  let r = runB('shelly', 1500, [{ id: 'e', name: 'piper', x: 2400, y: 1500, hpFrac: 0.8, hp: 3000 }]);
  ok(r.want === 1380 && r.kind !== 'stay', 'v52 v4: Shelly 1500 vs Piper 2900 a 900 px -> distance 1380 + recul (' + r.want + ', ' + r.kind + ')');
  r = runB('colt', 1800, [{ id: 'e', name: 'piper', x: 2700, y: 1500, hpFrac: 0.8, hp: 3000 }]);
  ok(r.want === 1656, 'v52 v4: Colt 1800 vs Piper a 1200 px -> 1656 (' + r.want + ')');
  r = runB('colt', 1800, [{ id: 'e', name: 'frank', x: 2100, y: 1500, hpFrac: 1, hp: 7000 }]);
  ok(r.want === 1530, 'v52 v4: Colt 1800 vs Frank tank a 600 px -> 1530 inchange (' + r.want + ')');
  r = runB('colt', 2400, [{ id: 'p', name: 'piper', x: 3500, y: 1500, hpFrac: 0.8, hp: 3000 }, { id: 'f', name: 'frank', x: 1500, y: 700, hpFrac: 1, hp: 7000 }, { id: 's', name: 'shelly', x: 300, y: 1500, hpFrac: 0.9, hp: 3600 }]);
  ok(r.want === 2208, 'v52 v4: multi-ennemis avec sniper -> 2208 (' + r.want + ')');
}

// ---------- 15. v52 : Auto Dodge v52 (lanceurs, esquive sans mouvement, Nani) + Auto Move v4 ----------
{
  // structure du bundle v52
  ok(/\/\/ ===== Velocity Brawl v52 : moteur de dodge/.test(src), 'v52: en-tete moteur v52');
  ok((src.match(/var __VB_BRAIN = \(function \(\) \{/g) || []).length === 1 && (src.match(/globalThis\.__VB_BRAIN = __VB_BRAIN;/g) || []).length === 1, 'v52: un seul cerveau Auto Move (__VB_BRAIN)');
  for (const mk of ['var THROWERS = {', 'function throwerOf(', 'function isThrowerName(', 'function ownStill(', 'throwBlastMul', 'throwPersistMul', 'gromArmMul', 'gromArmR', 'stationarySpeed', 'hitReact', 'hasVolley']) {
    ok(src.indexOf(mk) >= 0, 'v52: Auto Dodge v52 -> ' + mk);
  }
  for (const mk of ['convergeCloseMul', 'fanMarginDeg', 'fanW', '__vbETrack', 'approachW', 'noApproach']) {
    ok(src.indexOf(mk) >= 0, 'v52: Auto Dodge v51 conserve -> ' + mk);
  }
  for (const mk of ['safeMargin: 150', 'rangeEdge: 0.92', 'var edge = opts.rangeEdge * orng;', 'var safe = er + opts.safeMargin + caution;', 'var cap = opts.rangeEdge * orng;', 'v4 : distance de securite = hors de la portee ennemie']) {
    ok(src.indexOf(mk) >= 0, 'v52: Auto Move v4 -> ' + mk);
  }
  const bA = src.indexOf('var __VB_BRAIN = (function () {'), bB = src.indexOf('globalThis.__VB_BRAIN = __VB_BRAIN;', bA);
  const v4blk = src.slice(bA, bB);
  ok(v4blk.indexOf('floorW = ownCls === "tank" ? 0.35 * orng : 0.55 * orng;') < 0 && v4blk.indexOf("// l'ennemi porte plus loin : il faut fermer jusqu'a notre distance efficace") < 0 && v4blk.indexOf('safeMargin: 150') >= 0, 'v52: ancienne fermeture a 55-66 % retiree du cerveau v4 (repli v29 inchange)');
  ok(src.indexOf('tale_extract_done_v52') >= 0 && src.indexOf('VB52_TAB_W = 54, VB52_TAB_H = 20') >= 0 && src.indexOf('vb52:init') >= 0, 'v52: menu v51 (menu v50) conserve (marqueurs v52, onglets 54x20)');

  // comportement Auto Move v4 sur le moteur du bundle
  globalThis.__FILES = {}; globalThis.__READS = {};
  globalThis.File = class {
    constructor(p) { this.p = p; }
    readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
    readBytes() { return this.readText(); }
    write(t) { globalThis.__FILES[this.p] = String(t); }
    flush() {} close() {}
  };
  globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
  globalThis.__VB_ENGINE = 'velocity';
  const m = src.match(/\/\/ ===== Velocity Brawl v52 : moteur de dodge/);
  ok(!!m, 'v52: bloc moteur trouve');
  new Function(src.slice(m.index) + '\n//# sourceURL=engine_v52.js')();
  const BR = globalThis.__VB_BRAIN;
  const OWN = [1500, 1500], SPD = 800, RAD = 40, CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  const g = { __bounds: { w: 24, h: 24 } };
  for (let x = 0; x < 24; x++) { g[x] = {}; for (let y = 0; y < 24; y++) g[x][y] = { _c3033: false }; }
  function mkB(props) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: g }, props || {}); }
  function runB(ownName, ownRange, enemies) {
    BR.reset(); BR.lessons.reset(); globalThis.__FILES['C:/test/save/vb_automove_lessons.json'] = ''; NOW += 1000;
    const p = BR.plan(mkB({ ownName: ownName, ownRange: ownRange }), { enemies: enemies }, OWN, SPD, RAD, CFG);
    return { want: Math.round(p.dbgT.want), kind: p.decision && p.decision.kind };
  }
  let r = runB('shelly', 1500, [{ id: 'e', name: 'piper', x: 2400, y: 1500, hpFrac: 0.8, hp: 3000 }]);
  ok(r.want === 1380 && r.kind !== 'stay', 'v52 v4: Shelly 1500 vs Piper 2900 a 900 px -> distance 1380 + recul (' + r.want + ', ' + r.kind + ')');
  r = runB('colt', 1800, [{ id: 'e', name: 'piper', x: 2700, y: 1500, hpFrac: 0.8, hp: 3000 }]);
  ok(r.want === 1656, 'v52 v4: Colt 1800 vs Piper a 1200 px -> 1656 (' + r.want + ')');
  r = runB('colt', 1800, [{ id: 'e', name: 'frank', x: 2100, y: 1500, hpFrac: 1, hp: 7000 }]);
  ok(r.want === 1530, 'v52 v4: Colt 1800 vs Frank tank a 600 px -> 1530 inchange (' + r.want + ')');
  r = runB('colt', 2400, [{ id: 'p', name: 'piper', x: 3500, y: 1500, hpFrac: 0.8, hp: 3000 }, { id: 'f', name: 'frank', x: 1500, y: 700, hpFrac: 1, hp: 7000 }, { id: 's', name: 'shelly', x: 300, y: 1500, hpFrac: 0.9, hp: 3600 }]);
  ok(r.want === 2208, 'v52 v4: multi-ennemis avec sniper -> 2208 (' + r.want + ')');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);

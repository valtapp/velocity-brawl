#!/usr/bin/env python3
# Genere test_v45.js a partir de test_v44.js (une seule fois) :
#  - versions acceptees : v4[0-5]
#  - runtimeMocks : mock FsUtil optionnel (opts.fsUtil) : FsUtil.File.write marque le fichier present et
#    enregistre la liste __WRITES ; Java supprime par defaut (comme sur le telephone : Java absent) ;
#  - section 12 reecrite pour v45 : PNG de Valt integres en base64 (memes octets que v42_assets/<hash>.png),
#    ecrits par FsUtil.File.write sans Java dans save/taleFiles/<hash>.png avant les onglets, ligne de
#    diagnostic VB45 a l'ecran (etat Java compris), replis cartes v40.
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v44.js"), "r", encoding="utf-8").read()


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)


# ---------- en-tete + versions ----------
rep("// Tests v44 (base v44) : les PNG de Valt remplacent les images de BASE (allmodsbutton / ... / searchicon /\n// backbutton) : extracteur de la base qui re-ecrit save/taleFiles, PREP synchrone au menu, ligne de diagnostic\n// a l'ecran (VB44 ...), repli cartes v40",
    "// Tests v45 (base v44) : les PNG de Valt remplacent les images de BASE (allmodsbutton / ... / searchicon /\n// backbutton) : Java absent du moteur JS -> PNG integres en base64 dans le script et ecrits par FsUtil\n// (sans Java) dans save/taleFiles avant les onglets, ligne de diagnostic a l'ecran (VB45 ...), repli cartes v40")
s = s.replace("4[0-4]", "4[0-5]")

# ---------- renommage v44 -> v45 ----------
s = s.replace("V44_", "V45_").replace("evalV44", "evalV45")
s = s.replace("VB44", "VB45").replace("v44", "v45").replace("VB v45", "VB v45")

# ---------- tailles des 14 PNG (pour le mock File.readAllBytes) ----------
rep("const V45_FILES = Object.keys(V45_HASH).map(function (k) { return '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V45_HASH[k] + '.png'; });",
    "const V45_FILES = Object.keys(V45_HASH).map(function (k) { return '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V45_HASH[k] + '.png'; });\nconst V45_SIZE = {\n  '20ec6fc4cc01ff64': 16974, 'b2e590260bac6ac9': 15770, 'af6b668db32289df': 19652, '86db5707503953f7': 19879,\n  '6f20905e18c0be60': 13747, '5962a34474e82357': 13294, 'c005a452380e8722': 16152, '5065a30c0a8da31e': 15383,\n  '158d9c6d309b47c9': 16893, 'c4d2bed6648396a6': 17917, 'b889d9de180e68f3': 16048, '5708b33f4fb5535f': 16980,\n  'e4839fc18cb54638': 6614, 'ddc064e826d7b67c': 5783\n};")

# ---------- runtimeMocks : Java absent sur demande (noJava) + mock FsUtil ----------
rep("""  globalThis.File.readAllBytes = function (p) {
    const key = _fkey(p);
    if (!key || !globalThis.__EXIST[key]) throw new Error('ENOENT ' + p);
    return { byteLength: 16974 };
  };""",
"""  globalThis.File.readAllBytes = function (p) {
    const key = _fkey(p);
    if (!key || !globalThis.__EXIST[key]) throw new Error('ENOENT ' + p);
    const h = (String(key).match(/\\/([0-9a-f]{16})\\.png$/) || [])[1];
    return { byteLength: (h && V45_SIZE[h]) || 16974 };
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
  if (opts.java) globalThis.Java = opts.java; else if (opts.noJava) delete globalThis.Java;""")

rep("""    _c1391: function (k) {
      st.c1391Calls.push(k);
      if (opts.taleThrows) throw new Error('TaleAssets KO');
      return BASE_ASSETS[k] || null;
    }""", """    _c1391: function (k) {
      st.c1391Calls.push(k);
      if (opts.taleThrows) throw new Error('TaleAssets KO');
      if (opts.realPaths) return V45_HASH[k] ? '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V45_HASH[k] + '.png' : null;
      return BASE_ASSETS[k] || null;
    }""")

rep("const st = { thrown: null, tabsAssets: [], c1391Calls: [], legacyCalls: [], cards: [], tabColors: [], labels: [], fields: [], scrolls: [], btnThrowsAt: opts.btnThrowsAt || 0, btnCount: 0 };",
    "const st = { thrown: null, tabsAssets: [], c1391Calls: [], legacyCalls: [], cards: [], tabColors: [], labels: [], fields: [], scrolls: [], mkdirs: [], btnThrowsAt: opts.btnThrowsAt || 0, btnCount: 0 };")

# ---------- section 12 reecrite pour v45 ----------
i12 = s.index("// ---------- 12. v45 : onglets / loupe / retour = PNG de Valt a la place des images de BASE")
iend = s.index("\nconsole.log('pass=' + pass + ' fail=' + fail);")
SEC = r"""// ---------- 12. v45 : PNG de Valt en base64 + ecrits par FsUtil (sans Java) dans save/taleFiles ----------
{
  ok(src.indexOf('// ===== VB v45 : images PNG du menu') >= 0, 'v45: bloc images PNG present');
  ok(src.indexOf('var SENTINEL = DEST_DIR + "/.tale_extract_done_v45";') >= 0, 'v45: sentinelle de l extracteur _v45');
  ok(/if \(dst\.exists\(\) && dst\.length\(\) > 0\) \{\s*skipped\+\+/.test(src) === false, 'v45: l extracteur de la base ne saute plus les fichiers deja presents');
  const hs = src.indexOf('// ===== VB v45 : images PNG du menu');
  const he = src.indexOf('\n})();', hs);
  const head45 = hs >= 0 && he > hs ? src.slice(hs, he) : '';
  ok(head45.length > 1000, 'v45: bloc head v45 present');
  ok(head45.replace(/\/\/[^\n]*/g, '').indexOf('Java.perform') < 0 && head45.replace(/\/\/[^\n]*/g, '').indexOf('__taleRead(') < 0, 'v45: ecriture des PNG sans Java.perform ni __taleRead');
  ok(head45.indexOf('FsUtil') >= 0 && head45.indexOf('fu.File.write(path, buf, "wb")') >= 0, 'v45: ecriture par FsUtil.File.write (meme module que la base)');
  ok(head45.indexOf('Promise.resolve().then') >= 0, 'v45: ecriture tentee des le chargement du script (micro-tache)');
  ok(head45.indexOf('function vb45JavaState') >= 0 && head45.indexOf('typeof Java === "undefined"') >= 0, 'v45: diagnostic avec la raison exacte de Java indisponible');
  ok(src.indexOf('__VB_V45_PREP()') >= 0, 'v45: PREP appele avant la creation des onglets');
  ok(head45.indexOf('__VB_V45_PATHS') >= 0 && head45.indexOf('__VB_V45_PATH') >= 0 && head45.indexOf('__VB_V45_PATH0') >= 0 && head45.indexOf('__VB_V45_WRITE') >= 0 && head45.indexOf('__VB_V45_DIAGSTR') >= 0, 'v45: helpers PNG (chemins de la base, WRITE, diagnostic)');
  ok(src.indexOf('__VB_V45_PATHS') >= 0 && /vbDiagLabel = new _c1082\(\{[\s\S]{0,80}__VB_V45_DIAGSTR\(\)/.test(src), 'v45: ligne de diagnostic a l ecran (label _c1082 sous l en-tete)');
  ok(src.indexOf('"__VB_V45_KICK"') < 0 && src.indexOf('__VB_V44_') < 0 && src.indexOf('__VB_V43_') < 0 && src.indexOf('__VB_V42_') < 0, 'v45: plus aucune globale v42/v43/v44');
  ok(src.indexOf('"_vbPng": true') >= 0, 'v45: onglets/loupe/fleche -> boutons _c1561 image (_vbPng)');
  ok(src.indexOf('ta._c2748') < 0 && src.indexOf('va._c2748') < 0, 'v45: aucune modification de la table TaleAssets au runtime (chemins de la base uniquement)');
  const crypto = require('crypto');
  // --- table INFO + PNG integres en base64
  const hm = head45.match(/var INFO = \{([\s\S]*?)\n  \};/);
  ok(!!hm, 'v45: table INFO cle -> [hash, taille]');
  const info = {};
  if (hm) { for (const mm of hm[1].matchAll(/"([^"]+)":\s*\["([0-9a-f]{16})",\s*(\d+)\]/g)) info[mm[1]] = { hash: mm[2], size: +mm[3] }; }
  const ikeys = Object.keys(info);
  ok(ikeys.length === 14, 'v45: 14 images (6 onglets x2 + loupe + fleche) (' + ikeys.length + ')');
  const BASE_KEYS = ['allmodsbutton', 'allmodsbuttonenabled', 'combatbutton', 'combatbuttonenabled', 'battlebutton', 'battlebuttonenabled', 'visualbutton', 'visualbuttonenabled', 'lobbybutton', 'lobbybuttonenabled', 'miscbutton', 'miscbuttonenabled', 'searchicon', 'backbutton'];
  ok(BASE_KEYS.every(function (k) { return !!info[k]; }), 'v45: les 14 cles sont celles des images de la base (allmodsbutton, ..., searchicon, backbutton)');
  ok(ikeys.every(function (k) { return crypto.createHash('sha256').update(k, 'utf8').digest('hex').slice(0, 16) === info[k].hash; }), 'v45: nom de fichier = sha256(cle)[:16] (meme regle que la base)');
  ok(BASE_KEYS.every(function (k) { return src.indexOf('_obj_969.' + k + ' = ') >= 0; }), 'v45: les 14 cles sont dans la table _obj_969 de la base (donc dans TaleAssets)');
  ok(BASE_KEYS.every(function (k) { return src.indexOf('"SOUS:' + k + '"') < 0 && src.indexOf('"' + k + '"') >= 0; }), 'v45: les 14 cles sont dans la liste _obj_2601 de la base');
  const bm = head45.match(/var B64 = \{([\s\S]*?)\n  \};/);
  ok(!!bm, 'v45: table B64 (PNG de Valt en base64) presente');
  const b64 = {};
  if (bm) { for (const mm of bm[1].matchAll(/"([^"]+)":\s*"([A-Za-z0-9+/=]+)"/g)) b64[mm[1]] = mm[2]; }
  ok(ikeys.every(function (k) { return typeof b64[k] === 'string' && b64[k].length > 100; }), 'v45: 14 PNG en base64 (' + Object.keys(b64).length + ')');
  const MAP45 = [['allmodsbutton', 'tab_all'], ['allmodsbuttonenabled', 'tab_all_on'], ['combatbutton', 'tab_combat'], ['combatbuttonenabled', 'tab_combat_on'], ['battlebutton', 'tab_battle'], ['battlebuttonenabled', 'tab_battle_on'], ['visualbutton', 'tab_visual'], ['visualbuttonenabled', 'tab_visual_on'], ['lobbybutton', 'tab_lobby'], ['lobbybuttonenabled', 'tab_lobby_on'], ['miscbutton', 'tab_misc'], ['miscbuttonenabled', 'tab_misc_on'], ['searchicon', 'search'], ['backbutton', 'back']];
  for (const [k, clean] of MAP45) {
    const real = fs.readFileSync('v42_assets/' + info[k].hash + '.png');
    ok(real.length === info[k].size && real[0] === 0x89 && real[1] === 0x50 && real[2] === 0x4e && real[3] === 0x47, 'v45: PNG de Valt valide v42_assets/' + info[k].hash + '.png (' + real.length + ' o)');
    ok(real.indexOf(Buffer.from('sRGB')) > 0 && real.indexOf(Buffer.from('pHYs')) > 0, 'v45: chunks sRGB + pHYs comme les images de base : ' + clean);
    const emb = Buffer.from(b64[k] || '', 'base64');
    ok(emb.length === real.length && emb.equals(real), 'v45: base64 integre = exactement le PNG de Valt ' + clean + ' (' + emb.length + ' o)');
    const srcPng = fs.existsSync('assets/vb42/' + clean + '.png') ? fs.readFileSync('assets/vb42/' + clean + '.png') : null;
    ok(!!srcPng && srcPng.equals(real), 'v45: v42_assets = assets/vb42/' + clean + '.png');
  }
  // --- runtime : Java absent (comme sur le telephone), FsUtil present, aucun fichier au depart
  const m = runtimeMocks({ fsUtil: true, noJava: true, realPaths: true });
  evalV45();
  ok(Object.keys(globalThis.__EXIST).length === 0, 'v45: avant le menu, aucun PNG dans save/taleFiles');
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v45: la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  const st = m.st;
  const w0 = globalThis.__WRITES.filter(function (w) { return w.mode === 'wb' && w.p.indexOf('vb45_diag.txt') < 0; });
  ok(w0.length === 14, 'v45: 14 PNG ecrits par FsUtil.File.write ("wb") avant les onglets (' + w0.length + ')');
  ok(BASE_KEYS.every(function (k) { return w0.some(function (w) { return w.p === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + info[k].hash + '.png' && w.n === info[k].size; }); }), 'v45: chaque PNG ecrit au chemin de TaleAssets._c1391(cle) (save/taleFiles/<hash>.png) avec sa taille exacte');
  ok(V45_FILES.every(function (f) { return globalThis.__EXIST[f]; }), 'v45: les 14 fichiers existent apres l ecriture');
  ok(st.mkdirs.length >= 1, 'v45: dossier save/taleFiles cree avant ecriture (FsUtil._c1056._c1055)');
  ok(globalThis.Java === undefined, 'v45: test execute sans Java (comme le moteur JS du telephone)');
  ok(api.tabs.length === 6 && api.tabs.every(function (t) { return t._vbPng === true && t.button && typeof t.button.cb === 'function'; }), 'v45: 6 onglets = boutons image PNG cliquables');
  ok(api.tabs.every(function (t) { return t.button.w === 100 && t.button.h === 40 && t.button.y === -206; }), 'v45: onglets 100x40 a y -206');
  ok(api.tabs.map(function (t) { return t.button.x; }).join(',') === '-336,-232,-128,-24,80,184', 'v45: positions des 6 onglets');
  ok(api.tabs.every(function (t) { return t.button.parent && t.button.parent._c1101 === m.a0; }), 'v45: onglets rattaches au panneau');
  ok(api.tabs.map(function (t) { return t.button.asset; }).join(',') === [V45_HASH.allmodsbuttonenabled, V45_HASH.combatbutton, V45_HASH.battlebutton, V45_HASH.visualbutton, V45_HASH.lobbybutton, V45_HASH.miscbutton].map(function (h) { return '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + h + '.png'; }).join(','), 'v45: image de chaque onglet = PNG de Valt via le chemin de la base (All Mods actif au depart) : ' + api.tabs.map(function (t) { return t.button.asset; }).join(','));
  ok(api.tabs.every(function (t) { return t._c1562 === null; }), 'v45: onglets PNG independants des anciens PNG vb35');
  const dl = st.labels.filter(function (l) { return String(l.text).indexOf('VB45 ') === 0; })[0];
  ok(!!dl && dl.scale > 0 && dl.y === -166, 'v45: ligne de diagnostic a l ecran sous l en-tete (' + (dl && dl.text) + ')');
  ok(!!dl && String(dl.text).indexOf('VB45 Fs1 Fl1 W14/14 S16974 K1 Jundef ') === 0 && String(dl.text).indexOf(' E:') < 0 && String(dl.text).slice(-12) === 'cc01ff64.png', 'v45: diagnostic = 14/14 ecrits, taille 16974 relue, chemin bon (K1), Java absent (undef) (' + (dl && dl.text) + ')');
  api.tabs[1].button.cb(0);
  ok(api.tabs[1].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V45_HASH.combatbuttonenabled + '.png' && api.tabs[0].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V45_HASH.allmodsbutton + '.png', 'v45: clic Combat -> image active combatbuttonenabled, All Mods reprend allmodsbutton');
  ok(api.tabs[1].button.w === 100 && api.tabs[1].button.h === 40, 'v45: taille conservee apres changement d image');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v45: clic Combat -> grille filtree (inchange)');
  ok(st.c1391Calls.indexOf('combatbuttonenabled') >= 0 && st.c1391Calls.indexOf('allmodsbuttonenabled') >= 0, 'v45: images demandees via TaleAssets._c1391 (cles de base)');
  api.tabs[0].button.cb(0);
  ok(api.tabs[0].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V45_HASH.allmodsbuttonenabled + '.png' && api.tabs[1].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V45_HASH.combatbutton + '.png' && api.entries.every(function (e) { return e.visible; }), 'v45: retour All Mods -> image active + tout visible');
  const S = m.self._c2564;
  ok(S._vbPng === true && S.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V45_HASH.searchicon + '.png', 'v45: bouton Recherche = loupe PNG searchicon (' + S.asset + ')');
  S.cb(0);
  const pad = api.searchState().pad;
  ok(!!pad && pad.back._vbPng === true && pad.back.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V45_HASH.backbutton + '.png' && pad.backLabel.text === 'Retour', 'v45: bouton retour = fleche PNG backbutton + libelle Retour (' + (pad && pad.back.asset) + ')');
  ok(api.tabs.every(function (t) { return t.button.vis === 0; }) && pad.back.vis === 1, 'v45: onglets PNG masques pendant la recherche, fleche visible');
  const key = function (t) { return pad.keys.filter(function (k) { return String(k.title) === t; })[0]; };
  key('A').onClick(0); key('I').onClick(0); key('M').onClick(0); key('OK').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot' && api.searchState().isPng === true, 'v45: recherche AIM -> Aim Bot seul, mode PNG conserve');
  pad.back.cb(0);
  ok(api.searchState().mode === 'off' && api.tabs.every(function (t) { return t.button.vis === 1; }) && api.entries.every(function (e) { return e.visible; }), 'v45: fleche Retour -> onglets PNG et grille reviennent');
  // --- diagnostic de Java : present mais unavailable=false / erreur de use / ok
  const mj = runtimeMocks({ fsUtil: true, noJava: true, java: { available: false } });
  mj.gridFn.call(mj.self, mj.a0);
  const dlj = mj.st.labels.filter(function (l) { return String(l.text).indexOf('VB45 ') === 0; })[0];
  ok(!!dlj && String(dlj.text).indexOf(' Joff ') > 0, 'v45: Java present mais disponibles=false -> diagnostic Joff (' + (dlj && dlj.text) + ')');
  const mj2 = runtimeMocks({ fsUtil: true, noJava: true, java: { available: true, use: function () { throw new Error('pas de pont Java'); } } });
  mj2.gridFn.call(mj2.self, mj2.a0);
  const dlj2 = mj2.st.labels.filter(function (l) { return String(l.text).indexOf('VB45 ') === 0; })[0];
  ok(!!dlj2 && String(dlj2.text).indexOf(' Jerr:pas de pont Java') > 0, 'v45: erreur Java.use -> diagnostic Jerr avec le message exact (' + (dlj2 && dlj2.text) + ')');
  const mj3 = runtimeMocks({ fsUtil: true, noJava: true, java: { available: true, use: function () { return {}; } } });
  mj3.gridFn.call(mj3.self, mj3.a0);
  const dlj3 = mj3.st.labels.filter(function (l) { return String(l.text).indexOf('VB45 ') === 0; })[0];
  ok(!!dlj3 && String(dlj3.text).indexOf(' Jok ') > 0, 'v45: Java utilisable -> diagnostic Jok (' + (dlj3 && dlj3.text) + ')');
  // --- repli : ni FsUtil ni fichier -> cartes v40, jamais de bouton invisible
  const mf = runtimeMocks({ noJava: true });
  mf.gridFn.call(mf.self, mf.a0);
  const apif = mf.self.__vbMenuV29;
  ok(apif.tabs.length === 6 && apif.tabs.every(function (t) { return !!t._vbCard && t.button === t._vbCard; }), 'v45 (repli sans FsUtil): onglets en cartes _c1564 v40');
  ok(!!mf.self._c2564 && mf.self._c2564._vbPng === undefined && String(mf.self._c2564.title).indexOf('Recherche') >= 0, 'v45 (repli): bouton Recherche en carte v40');
  const dlf = mf.st.labels.filter(function (l) { return String(l.text).indexOf('VB45 ') === 0; })[0];
  ok(!!dlf && String(dlf.text).indexOf('VB45 Fs0 Fl1 W0/14 S-1 K') === 0 && String(dlf.text).indexOf(' E:') > 0, 'v45 (repli): diagnostic Fs0, W0/14, S-1, erreur exacte (' + (dlf && dlf.text) + ')');
  // --- repli : FsUtil.File.write en erreur -> cartes v40 + diagnostic avec l erreur
  const mw = runtimeMocks({ fsUtil: true, noJava: true, fsWriteThrows: true });
  mw.gridFn.call(mw.self, mw.a0);
  ok(mw.self.__vbMenuV29.tabs.every(function (t) { return !!t._vbCard; }), 'v45 (ecriture en erreur): cartes v40');
  const dlw = mw.st.labels.filter(function (l) { return String(l.text).indexOf('VB45 ') === 0; })[0];
  ok(!!dlw && String(dlw.text).indexOf(' W0/14 ') > 0 && String(dlw.text).indexOf(' E:EACCES disque') > 0, 'v45 (ecriture en erreur): diagnostic W0/14 + EACCES (' + (dlw && dlw.text) + ')');
  // --- repli : boutons PNG en erreur -> cartes v40 (filet de securite)
  evalV45();
  const me = runtimeMocks({ fsUtil: true, noJava: true, btnThrowsAt: 1 });
  let err2 = null;
  try { me.gridFn.call(me.self, me.a0); } catch (e) { err2 = e; }
  ok(err2 === null && me.self.__vbMenuV29.tabs.length === 6 && me.self.__vbMenuV29.tabs.every(function (t) { return !!t._vbCard; }), 'v45 (bouton PNG en erreur): repli sur les cartes v40 sans plantage');
}
"""
s = s[:i12] + SEC + s[iend:]
open(os.path.join(HERE, "test_v45.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v45.js", len(s), "chars")

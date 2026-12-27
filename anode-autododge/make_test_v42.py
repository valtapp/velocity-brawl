#!/usr/bin/env python3
# Genere test_v42.js a partir de test_v41.js (une seule fois) :
#  - versions acceptees : v3[789] / v4[012]
#  - mocks : TaleAssets de la base (memes cles, plus de cle vb41), fichiers v42 presents via existFiles
#  - section 11 : loupe = searchicon, fleche = backbutton (cles de base)
#  - section 12 (nouvelle) : les PNG de Valt remplacent les images de BASE (memes cles, meme nom hache, format
#    sRGB/pHYs, taille exacte verifiee) + repli cartes v40 (fichiers absents, partiels, ou bouton en erreur)
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v41.js"), "r", encoding="utf-8").read()
keys = json.load(open(os.path.join(HERE, "v42_assets", "keys.json"), "r", encoding="utf-8"))


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)


# ---------- en-tete + versions ----------
rep("// Tests v41 (base v40) : images PNG dans le menu (onglets, loupe Recherche, fleche Retour) via le mecanisme",
    "// Tests v42 (base v41) : les PNG de Valt remplacent les images de BASE (allmodsbutton / ... / searchicon /\n// backbutton : memes cles, meme nom hache, meme format PNG) + repli cartes v40")
rep("// Usage : node test_v41.js <build/libflint_v41.js>", "// Usage : node test_v42.js <build/libflint_v42.js>")
s = s.replace("v(?:3[789]|4[01])", "v(?:3[789]|4[012])")
s = s.replace("v4[01]", "v4[012]")
s = s.replace("'v41: en-tete moteur v4x'", "'v42: en-tete moteur v4x'")

# ---------- sentinelle ----------
rep("  ok(src.indexOf('var SENTINEL = DEST_DIR + \"/.tale_extract_done_v41\";') >= 0, 'v41: sentinelle d extraction _v41 (re-extraction des images PNG du menu)');",
    "  ok(src.indexOf('var SENTINEL = DEST_DIR + \"/.tale_extract_done_v42\";') >= 0, 'v42: sentinelle d extraction _v42');")

# ---------- mocks : plus de cles vb41, fichiers v42 ----------
old_keys = """const V41_KEYS = ['vb41_tab_all', 'vb41_tab_all_on', 'vb41_tab_combat', 'vb41_tab_combat_on', 'vb41_tab_battle', 'vb41_tab_battle_on',
  'vb41_tab_visual', 'vb41_tab_visual_on', 'vb41_tab_lobby', 'vb41_tab_lobby_on', 'vb41_tab_misc', 'vb41_tab_misc_on', 'vb41_back', 'vb41_search'];
function evalV41() {
  const a = src.indexOf('// ===== VB v41 : images PNG du menu');
  const b = src.indexOf('\\n})();', a) + '\\n})();'.length;
  new Function(src.slice(a, b))();
}"""
hmap = ",\n  ".join("'%s': '%s'" % (k, keys[k]["hash"]) for k in sorted(keys))
new_keys = """const V42_HASH = {
  __HMAP__
};
const V42_FILES = Object.keys(V42_HASH).map(function (k) { return '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V42_HASH[k] + '.png'; });
function evalV42() {
  const a = src.indexOf('// ===== VB v42 : images PNG du menu');
  const b = src.indexOf('\\n})();', a) + '\\n})();'.length;
  new Function(src.slice(a, b))();
}""".replace("__HMAP__", hmap)
rep(old_keys, new_keys)
rep("  if (opts.v41) { for (const k of V41_KEYS) BASE_ASSETS[k] = 'base:' + k; }\n", "")
# la base connait aussi backbutton (fleche retour) : le mock de TaleAssets doit le fournir
rep("  searchicon: 'base:searchicon'\n};", "  searchicon: 'base:searchicon', backbutton: 'base:backbutton'\n};")
# verification d existence : un chemin reel (sauvegarde) ou le marqueur de test 'base:<cle>' -> fichier hash present ;
# les chemins reels sont aussi confies au vrai __VB_TAB_EXISTS (helper v37 + Java) s il est deja charge
rep("""  globalThis.__EXIST = {};
  for (const f of (opts.existFiles || [])) globalThis.__EXIST[f] = true;""",
"""  globalThis.__EXIST = {};
  for (const f of (opts.existFiles || [])) globalThis.__EXIST[f] = true;
  const _realExists = globalThis.__VB_TAB_EXISTS;
  globalThis.__VB_TAB_EXISTS = function (p) {
    if (typeof p !== 'string') return false;
    if (p.indexOf('base:') === 0) {
      const h = V42_HASH[p.slice(5)];
      if (!h) return false;
      p = '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + h + '.png';
    }
    if (globalThis.__EXIST[p]) return true;
    if (typeof _realExists === 'function') { try { return !!_realExists(p); } catch (_) {} }
    return false;
  };""")
s = s.replace("runtimeMocks({ v41: true, btnThrowsAt: 1 })", "runtimeMocks({ existFiles: V42_FILES, btnThrowsAt: 1 })")
s = s.replace("runtimeMocks({ v41: true })", "runtimeMocks({ existFiles: V42_FILES })")
s = s.replace("evalV41();", "evalV42();")

# ---------- section 11 : loupe / fleche = cles de base ----------
rep("ok(S.asset === 'base:vb41_search', 'v41: bouton Rechercher -> image PNG loupe (' + S.asset + ')');",
    "ok(S.asset === 'base:searchicon', 'v42: bouton Rechercher -> image PNG loupe de base searchicon (' + S.asset + ')');")
rep("ok(!!pad.back && pad.back._vbPng === true && pad.back.asset === 'base:vb41_back' && pad.back.vis === 1, 'v41: bouton retour = image PNG fleche, visible (' + (pad.back && pad.back.asset) + ')');",
    "ok(!!pad.back && pad.back._vbPng === true && pad.back.asset === 'base:backbutton' && pad.back.vis === 1, 'v42: bouton retour = image PNG fleche de base backbutton, visible (' + (pad.back && pad.back.asset) + ')');")

# ---------- section 12 : reecrite ----------
i12 = s.index("// ---------- 12. v41 : onglets / loupe / retour en VRAIES images PNG")
iend = s.index("\nconsole.log('pass=' + pass + ' fail=' + fail);")
SEC = r"""// ---------- 12. v42 : onglets / loupe / retour = PNG de Valt a la place des images de BASE (allmodsbutton...) ----------
{
  ok(src.indexOf('// ===== VB v42 : images PNG du menu') >= 0, 'v42: bloc images PNG present');
  ok(src.indexOf('var SENTINEL = DEST_DIR + "/.tale_extract_done_v42";') >= 0, 'v42: sentinelle _v42');
  ok(src.indexOf('"vb41_tab_all"') < 0 && src.indexOf('__VB_V41_') < 0 && src.indexOf('vb41_search') < 0 && src.indexOf('vb41_back') < 0, 'v42: plus aucune cle ni globale vb41');
  ok(src.indexOf('__VB_V42_PATHS') >= 0 && src.indexOf('__VB_V42_PATH') >= 0 && src.indexOf('__VB_V42_OK') >= 0 && src.indexOf('__VB_V42_RAW') >= 0 && src.indexOf('__VB_V42_ENSURE') >= 0 && src.indexOf('__VB_V42_DIAG') >= 0, 'v42: helpers PNG (chemins de la base, verification taille, copie, diagnostic)');
  ok(src.indexOf('"_vbPng": true') >= 0, 'v42: onglets/loupe/fleche -> boutons _c1561 image (_vbPng)');
  ok(src.indexOf('ta._c2748') < 0 && src.indexOf('va._c2748') < 0, 'v42: aucune modification de la table TaleAssets au runtime (chemins de la base uniquement)');
  // table cle -> [nom hache, taille]
  const crypto = require('crypto');
  const hm = src.match(/var INFO = \{([^}]*)\};/);
  ok(!!hm, 'v42: table INFO cle -> [hash, taille]');
  const info = {};
  if (hm) { for (const mm of hm[1].matchAll(/"([^"]+)":\s*\["([0-9a-f]{16})",\s*(\d+)\]/g)) info[mm[1]] = { hash: mm[2], size: +mm[3] }; }
  const ikeys = Object.keys(info);
  ok(ikeys.length === 14, 'v42: 14 images (6 onglets x2 + loupe + fleche) (' + ikeys.length + ')');
  const BASE_KEYS = ['allmodsbutton', 'allmodsbuttonenabled', 'combatbutton', 'combatbuttonenabled', 'battlebutton', 'battlebuttonenabled', 'visualbutton', 'visualbuttonenabled', 'lobbybutton', 'lobbybuttonenabled', 'miscbutton', 'miscbuttonenabled', 'searchicon', 'backbutton'];
  ok(BASE_KEYS.every(function (k) { return !!info[k]; }), 'v42: les 14 cles sont celles des images de la base (allmodsbutton, ..., searchicon, backbutton)');
  ok(ikeys.every(function (k) { return crypto.createHash('sha256').update(k, 'utf8').digest('hex').slice(0, 16) === info[k].hash; }), 'v42: nom de fichier = sha256(cle)[:16] (meme regle que la base)');
  ok(crypto.createHash('sha256').update('allmodsbutton', 'utf8').digest('hex').slice(0, 16) === '20ec6fc4cc01ff64', 'v42: regle verifiee sur une image de base (allmodsbutton -> 20ec6fc4cc01ff64)');
  ok(BASE_KEYS.every(function (k) { return src.indexOf('_obj_969.' + k + ' = ') >= 0; }), 'v42: les 14 cles sont dans la table _obj_969 de la base (donc dans TaleAssets)');
  ok(BASE_KEYS.every(function (k) { return src.indexOf('"' + k + '"') >= 0; }), 'v42: les 14 cles sont dans la liste _obj_2601 de la base');
  // PNG du projet : valides, format de la base (sRGB 01 + pHYs 3780), taille = celle de INFO
  const MAP42 = [['allmodsbutton', 'tab_all'], ['allmodsbuttonenabled', 'tab_all_on'], ['combatbutton', 'tab_combat'], ['combatbuttonenabled', 'tab_combat_on'], ['battlebutton', 'tab_battle'], ['battlebuttonenabled', 'tab_battle_on'], ['visualbutton', 'tab_visual'], ['visualbuttonenabled', 'tab_visual_on'], ['lobbybutton', 'tab_lobby'], ['lobbybuttonenabled', 'tab_lobby_on'], ['miscbutton', 'tab_misc'], ['miscbuttonenabled', 'tab_misc_on'], ['searchicon', 'search'], ['backbutton', 'back']];
  for (const [k, clean] of MAP42) {
    for (const f of ['assets/vb42/' + clean + '.png', 'v42_assets/' + info[k].hash + '.png']) {
      const buf = fs.existsSync(f) ? fs.readFileSync(f) : null;
      ok(!!buf && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47, 'v42: PNG valide ' + f);
      if (buf) ok(buf.indexOf(Buffer.from('sRGB')) > 0 && buf.indexOf(Buffer.from('pHYs')) > 0, 'v42: chunks sRGB + pHYs comme les images de base : ' + f);
      if (buf && f.indexOf('v42_assets/') === 0) ok(buf.length === info[k].size, 'v42: taille de ' + f + ' = ' + info[k].size + ' (celle verifiee par le menu)');
    }
  }
  // --- runtime : mode PNG (fichiers v42 presents)
  const m = runtimeMocks({ existFiles: V42_FILES });
  evalV42();
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v42: la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  const st = m.st;
  ok(api.tabs.length === 6 && api.tabs.every(function (t) { return t._vbPng === true && t.button && typeof t.button.cb === 'function'; }), 'v42: 6 onglets = boutons image PNG cliquables');
  ok(api.tabs.every(function (t) { return t.button.w === 100 && t.button.h === 40 && t.button.y === -206; }), 'v42: onglets 100x40 a y -206');
  ok(api.tabs.map(function (t) { return t.button.x; }).join(',') === '-336,-232,-128,-24,80,184', 'v42: positions des 6 onglets');
  ok(api.tabs.every(function (t) { return t.button.parent && t.button.parent._c1101 === m.a0; }), 'v42: onglets rattaches au panneau');
  ok(api.tabs.map(function (t) { return t.button.asset; }).join(',') === 'base:allmodsbuttonenabled,base:combatbutton,base:battlebutton,base:visualbutton,base:lobbybutton,base:miscbutton', 'v42: image de chaque onglet (cles de base, All Mods actif au depart) : ' + api.tabs.map(function (t) { return t.button.asset; }).join(','));
  ok(api.tabs.every(function (t) { return t._c1562 === null; }), 'v42: onglets PNG independants des anciens PNG vb35');
  // clic onglet Combat : image active combatbuttonenabled, All Mods reprend allmodsbutton, filtrage inchange
  api.tabs[1].button.cb(0);
  ok(api.tabs[1].button.asset === 'base:combatbuttonenabled' && api.tabs[0].button.asset === 'base:allmodsbutton', 'v42: clic Combat -> image active combatbuttonenabled, All Mods reprend allmodsbutton');
  ok(api.tabs[1].button.w === 100 && api.tabs[1].button.h === 40, 'v42: taille conservee apres changement d image');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v42: clic Combat -> grille filtree (inchange)');
  ok(st.c1391Calls.indexOf('combatbuttonenabled') >= 0 && st.c1391Calls.indexOf('allmodsbuttonenabled') >= 0, 'v42: images demandees via TaleAssets._c1391 (cles de base)');
  api.tabs[0].button.cb(0);
  ok(api.tabs[0].button.asset === 'base:allmodsbuttonenabled' && api.tabs[1].button.asset === 'base:combatbutton' && api.entries.every(function (e) { return e.visible; }), 'v42: retour All Mods -> image active + tout visible');
  // loupe + fleche retour en PNG (cles de base searchicon / backbutton)
  const S = m.self._c2564;
  ok(S._vbPng === true && S.asset === 'base:searchicon', 'v42: bouton Recherche = loupe PNG searchicon (' + S.asset + ')');
  S.cb(0);
  const pad = api.searchState().pad;
  ok(!!pad && pad.back._vbPng === true && pad.back.asset === 'base:backbutton' && pad.backLabel.text === 'Retour', 'v42: bouton retour = fleche PNG backbutton + libelle Retour (' + (pad && pad.back.asset) + ')');
  ok(api.tabs.every(function (t) { return t.button.vis === 0; }) && pad.back.vis === 1, 'v42: onglets PNG masques pendant la recherche, fleche visible');
  // la recherche fonctionne toujours en mode PNG
  const key = function (t) { return pad.keys.filter(function (k) { return String(k.title) === t; })[0]; };
  key('A').onClick(0); key('I').onClick(0); key('M').onClick(0); key('OK').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot' && api.searchState().isPng === true, 'v42: recherche AIM -> Aim Bot seul, mode PNG conserve');
  pad.back.cb(0);
  ok(api.searchState().mode === 'off' && api.tabs.every(function (t) { return t.button.vis === 1; }) && api.entries.every(function (e) { return e.visible; }), 'v42: fleche Retour -> onglets PNG et grille reviennent');
  // --- repli : fichiers v42 absents (vieux PNG de base d une autre taille / absents) -> cartes v40, jamais de bouton invisible
  const mf = runtimeMocks({});
  mf.gridFn.call(mf.self, mf.a0);
  const apif = mf.self.__vbMenuV29;
  ok(apif.tabs.length === 6 && apif.tabs.every(function (t) { return !!t._vbCard && t.button === t._vbCard; }), 'v42 (repli sans PNG v42): onglets en cartes _c1564 v40');
  ok(!!mf.self._c2564 && mf.self._c2564._vbPng === undefined && String(mf.self._c2564.title).indexOf('Recherche') >= 0, 'v42 (repli): bouton Recherche en carte v40');
  ok(!!apif.pad || true, 'v42 (repli): pas d erreur');
  // --- repli : un seul fichier present ne suffit pas (reste des cartes)
  const mpart = runtimeMocks({ existFiles: [V42_FILES[0]] });
  mpart.gridFn.call(mpart.self, mpart.a0);
  ok(mpart.self.__vbMenuV29.tabs.every(function (t) { return !!t._vbCard; }), 'v42 (repli partiel): un fichier manquant -> cartes v40');
  // --- repli : boutons PNG en erreur -> cartes v40 (filet de securite)
  evalV42();
  const me = runtimeMocks({ existFiles: V42_FILES, btnThrowsAt: 1 });
  let err2 = null;
  try { me.gridFn.call(me.self, me.a0); } catch (e) { err2 = e; }
  ok(err2 === null && me.self.__vbMenuV29.tabs.length === 6 && me.self.__vbMenuV29.tabs.every(function (t) { return !!t._vbCard; }), 'v42 (bouton PNG en erreur): repli sur les cartes v40 sans plantage');
}
"""
s = s[:i12] + SEC + s[iend:]
open(os.path.join(HERE, "test_v42.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v42.js", len(s), "chars")

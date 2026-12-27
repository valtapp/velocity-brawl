#!/usr/bin/env python3
# Genere test_v43.js a partir de test_v42.js (une seule fois) :
#  - versions acceptees : v3[789] / v4[0123]
#  - section 12 reecrite pour la v43 : l'extracteur de la base re-ecrit les fichiers deja presents (plus de skip),
#    sentinelle _v43, extraction declenchee au chargement (__taleRead), chemins lus par TaleAssets._c1391 sans
#    controle Java bloquant, verification d'existence File (Frida) -> repli cartes v40 si un fichier manque ;
#  - mock File : new File(p, "r") echoue si le fichier n'existe pas (comme Frida) ; 'base:<cle>' -> fichier hache.
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v42.js"), "r", encoding="utf-8").read()
keys = json.load(open(os.path.join(HERE, "v42_assets", "keys.json"), "r", encoding="utf-8"))


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)


# ---------- en-tete + versions ----------
rep("// Tests v42 (base v41) : les PNG de Valt remplacent les images de BASE (allmodsbutton / ... / searchicon /\n// backbutton : memes cles, meme nom hache, meme format PNG) + repli cartes v40",
    "// Tests v43 (base v42) : les PNG de Valt remplacent les images de BASE (allmodsbutton / ... / searchicon /\n// backbutton) par le chemin des images de settings : l'extracteur de la base re-ecrit save/taleFiles + repli cartes")
rep("// Usage : node test_v42.js <build/libflint_v42.js>", "// Usage : node test_v43.js <build/libflint_v43.js>")
s = s.replace("4[012]", "4[0123]")
s = s.replace("'v42: en-tete moteur v4x'", "'v43: en-tete moteur v4x'")

# ---------- sentinelle ----------
rep("  ok(src.indexOf('var SENTINEL = DEST_DIR + \"/.tale_extract_done_v42\";') >= 0, 'v42: sentinelle d extraction _v42');",
    "  ok(src.indexOf('var SENTINEL = DEST_DIR + \"/.tale_extract_done_v43\";') >= 0, 'v43: sentinelle d extraction _v43');")

# ---------- noms des globales de test v42 -> v43 ----------
s = s.replace("V42_", "V43_").replace("evalV42", "evalV43")
s = s.replace("const a = src.indexOf('// ===== VB v42 : images PNG du menu');", "const a = src.indexOf('// ===== VB v43 : images PNG du menu');")
s = s.replace("evalV42();", "evalV43();")

# ---------- mock File : new File(p, "r") echoue si absent (comme Frida) ----------
rep("  globalThis.File = class { constructor(p) { this.p = p; } exists() { return !!globalThis.__EXIST[this.p]; } };",
    "  globalThis.File = class {\n    constructor(p, mode) {\n      this.p = p;\n      // Frida : new File(p, \"r\") echoue si le fichier n'existe pas ; marqueur 'base:<cle>' -> fichier hache reel\n      let key = p;\n      if (typeof p === 'string' && p.indexOf('base:') === 0) {\n        const h = V43_HASH[p.slice(5)];\n        if (!h) throw new Error('ENOENT ' + p);\n        key = '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + h + '.png';\n      }\n      if (!globalThis.__EXIST[key]) throw new Error('ENOENT ' + p);\n    }\n    exists() { return true; }\n  };")

# ---------- section 12 : reecrite pour v43 ----------
i12 = s.index("// ---------- 12. v42 : onglets / loupe / retour = PNG de Valt a la place des images de BASE")
iend = s.index("\nconsole.log('pass=' + pass + ' fail=' + fail);")
SEC = r"""// ---------- 12. v43 : onglets / loupe / retour = PNG de Valt a la place des images de BASE (allmodsbutton...) ----------
{
  ok(src.indexOf('// ===== VB v43 : images PNG du menu') >= 0, 'v43: bloc images PNG present');
  ok(src.indexOf('var SENTINEL = DEST_DIR + "/.tale_extract_done_v43";') >= 0, 'v43: sentinelle de l extracteur _v43');
  ok(/if \(dst\.exists\(\) && dst\.length\(\) > 0\) \{\s*skipped\+\+/.test(src) === false, 'v43: l extracteur de la base ne saute plus les fichiers deja presents (il re-ecrit les PNG)');
  ok(src.indexOf('// VB v43 : re-ecrit toujours') >= 0, 'v43: surcharge du skip de l extracteur de la base presente');
  ok(src.indexOf('globalThis.__taleRead("taleFiles/")') >= 0 && src.indexOf('__VB_V43_KICK') >= 0, 'v43: extraction declenchee au chargement (__taleRead) + diagnostic');
  ok(src.indexOf('__VB_V42_') < 0 && src.indexOf('__VB_V41_') < 0 && src.indexOf('"vb41_tab_all"') < 0 && src.indexOf('"vb42_tab_all"') < 0, 'v43: plus aucune globale/cle v41 ou v42');
  ok(src.indexOf('__VB_V43_PATHS') >= 0 && src.indexOf('__VB_V43_PATH') >= 0 && src.indexOf('__VB_V43_RAW') >= 0 && src.indexOf('__VB_V43_EXISTS') >= 0 && src.indexOf('__VB_V43_STATE') >= 0 && src.indexOf('__VB_V43_DIAG') >= 0, 'v43: helpers PNG (chemins de la base, existence, diagnostic)');
  ok(src.indexOf('__VB_V43_OK') < 0 && src.indexOf('__VB_V43_ENSURE') < 0, 'v43: plus de controle/copie Java bloquants avant affichage (cause du repli v42)');
  ok(src.indexOf('"_vbPng": true') >= 0, 'v43: onglets/loupe/fleche -> boutons _c1561 image (_vbPng)');
  ok(src.indexOf('ta._c2748') < 0 && src.indexOf('va._c2748') < 0, 'v43: aucune modification de la table TaleAssets au runtime (chemins de la base uniquement)');
  // table cle -> [nom hache, taille]
  const crypto = require('crypto');
  const hm = src.match(/var INFO = \{([^}]*)\};/);
  ok(!!hm, 'v43: table INFO cle -> [hash, taille]');
  const info = {};
  if (hm) { for (const mm of hm[1].matchAll(/"([^"]+)":\s*\["([0-9a-f]{16})",\s*(\d+)\]/g)) info[mm[1]] = { hash: mm[2], size: +mm[3] }; }
  const ikeys = Object.keys(info);
  ok(ikeys.length === 14, 'v43: 14 images (6 onglets x2 + loupe + fleche) (' + ikeys.length + ')');
  const BASE_KEYS = ['allmodsbutton', 'allmodsbuttonenabled', 'combatbutton', 'combatbuttonenabled', 'battlebutton', 'battlebuttonenabled', 'visualbutton', 'visualbuttonenabled', 'lobbybutton', 'lobbybuttonenabled', 'miscbutton', 'miscbuttonenabled', 'searchicon', 'backbutton'];
  ok(BASE_KEYS.every(function (k) { return !!info[k]; }), 'v43: les 14 cles sont celles des images de la base (allmodsbutton, ..., searchicon, backbutton)');
  ok(ikeys.every(function (k) { return crypto.createHash('sha256').update(k, 'utf8').digest('hex').slice(0, 16) === info[k].hash; }), 'v43: nom de fichier = sha256(cle)[:16] (meme regle que la base)');
  ok(BASE_KEYS.every(function (k) { return src.indexOf('_obj_969.' + k + ' = ') >= 0; }), 'v43: les 14 cles sont dans la table _obj_969 de la base (donc dans TaleAssets)');
  ok(BASE_KEYS.every(function (k) { return src.indexOf('"' + k + '"') >= 0; }), 'v43: les 14 cles sont dans la liste _obj_2601 de la base');
  // PNG du projet : valides, format de la base (sRGB 01 + pHYs 3780), taille = celle de INFO
  const MAP43 = [['allmodsbutton', 'tab_all'], ['allmodsbuttonenabled', 'tab_all_on'], ['combatbutton', 'tab_combat'], ['combatbuttonenabled', 'tab_combat_on'], ['battlebutton', 'tab_battle'], ['battlebuttonenabled', 'tab_battle_on'], ['visualbutton', 'tab_visual'], ['visualbuttonenabled', 'tab_visual_on'], ['lobbybutton', 'tab_lobby'], ['lobbybuttonenabled', 'tab_lobby_on'], ['miscbutton', 'tab_misc'], ['miscbuttonenabled', 'tab_misc_on'], ['searchicon', 'search'], ['backbutton', 'back']];
  for (const [k, clean] of MAP43) {
    for (const f of ['assets/vb42/' + clean + '.png', 'v42_assets/' + info[k].hash + '.png']) {
      const buf = fs.existsSync(f) ? fs.readFileSync(f) : null;
      ok(!!buf && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47, 'v43: PNG valide ' + f);
      if (buf) ok(buf.indexOf(Buffer.from('sRGB')) > 0 && buf.indexOf(Buffer.from('pHYs')) > 0, 'v43: chunks sRGB + pHYs comme les images de base : ' + f);
      if (buf && f.indexOf('v42_assets/') === 0) ok(buf.length === info[k].size, 'v43: taille de ' + f + ' = ' + info[k].size + ' (celle attendue)');
    }
  }
  // --- runtime : mode PNG (fichiers presents dans save/taleFiles, comme apres l'extraction re-ecrite)
  const m = runtimeMocks({ existFiles: V43_FILES });
  evalV43();
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v43: la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  const st = m.st;
  ok(api.tabs.length === 6 && api.tabs.every(function (t) { return t._vbPng === true && t.button && typeof t.button.cb === 'function'; }), 'v43: 6 onglets = boutons image PNG cliquables');
  ok(api.tabs.every(function (t) { return t.button.w === 100 && t.button.h === 40 && t.button.y === -206; }), 'v43: onglets 100x40 a y -206');
  ok(api.tabs.map(function (t) { return t.button.x; }).join(',') === '-336,-232,-128,-24,80,184', 'v43: positions des 6 onglets');
  ok(api.tabs.every(function (t) { return t.button.parent && t.button.parent._c1101 === m.a0; }), 'v43: onglets rattaches au panneau');
  ok(api.tabs.map(function (t) { return t.button.asset; }).join(',') === 'base:allmodsbuttonenabled,base:combatbutton,base:battlebutton,base:visualbutton,base:lobbybutton,base:miscbutton', 'v43: image de chaque onglet (cles de base, All Mods actif au depart) : ' + api.tabs.map(function (t) { return t.button.asset; }).join(','));
  ok(api.tabs.every(function (t) { return t._c1562 === null; }), 'v43: onglets PNG independants des anciens PNG vb35');
  api.tabs[1].button.cb(0);
  ok(api.tabs[1].button.asset === 'base:combatbuttonenabled' && api.tabs[0].button.asset === 'base:allmodsbutton', 'v43: clic Combat -> image active combatbuttonenabled, All Mods reprend allmodsbutton');
  ok(api.tabs[1].button.w === 100 && api.tabs[1].button.h === 40, 'v43: taille conservee apres changement d image');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v43: clic Combat -> grille filtree (inchange)');
  ok(st.c1391Calls.indexOf('combatbuttonenabled') >= 0 && st.c1391Calls.indexOf('allmodsbuttonenabled') >= 0, 'v43: images demandees via TaleAssets._c1391 (cles de base)');
  api.tabs[0].button.cb(0);
  ok(api.tabs[0].button.asset === 'base:allmodsbuttonenabled' && api.tabs[1].button.asset === 'base:combatbutton' && api.entries.every(function (e) { return e.visible; }), 'v43: retour All Mods -> image active + tout visible');
  const S = m.self._c2564;
  ok(S._vbPng === true && S.asset === 'base:searchicon', 'v43: bouton Recherche = loupe PNG searchicon (' + S.asset + ')');
  S.cb(0);
  const pad = api.searchState().pad;
  ok(!!pad && pad.back._vbPng === true && pad.back.asset === 'base:backbutton' && pad.backLabel.text === 'Retour', 'v43: bouton retour = fleche PNG backbutton + libelle Retour (' + (pad && pad.back.asset) + ')');
  ok(api.tabs.every(function (t) { return t.button.vis === 0; }) && pad.back.vis === 1, 'v43: onglets PNG masques pendant la recherche, fleche visible');
  const key = function (t) { return pad.keys.filter(function (k) { return String(k.title) === t; })[0]; };
  key('A').onClick(0); key('I').onClick(0); key('M').onClick(0); key('OK').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot' && api.searchState().isPng === true, 'v43: recherche AIM -> Aim Bot seul, mode PNG conserve');
  pad.back.cb(0);
  ok(api.searchState().mode === 'off' && api.tabs.every(function (t) { return t.button.vis === 1; }) && api.entries.every(function (e) { return e.visible; }), 'v43: fleche Retour -> onglets PNG et grille reviennent');
  // --- repli : fichiers absents (extraction pas encore faite) -> cartes v40, jamais de bouton invisible
  const mf = runtimeMocks({});
  mf.gridFn.call(mf.self, mf.a0);
  const apif = mf.self.__vbMenuV29;
  ok(apif.tabs.length === 6 && apif.tabs.every(function (t) { return !!t._vbCard && t.button === t._vbCard; }), 'v43 (repli sans PNG): onglets en cartes _c1564 v40');
  ok(!!mf.self._c2564 && mf.self._c2564._vbPng === undefined && String(mf.self._c2564.title).indexOf('Recherche') >= 0, 'v43 (repli): bouton Recherche en carte v40');
  // --- repli : un seul fichier present ne suffit pas (reste des cartes)
  const mpart = runtimeMocks({ existFiles: [V43_FILES[0]] });
  mpart.gridFn.call(mpart.self, mpart.a0);
  ok(mpart.self.__vbMenuV29.tabs.every(function (t) { return !!t._vbCard; }), 'v43 (repli partiel): un fichier manquant -> cartes v40');
  // --- repli : boutons PNG en erreur -> cartes v40 (filet de securite)
  evalV43();
  const me = runtimeMocks({ existFiles: V43_FILES, btnThrowsAt: 1 });
  let err2 = null;
  try { me.gridFn.call(me.self, me.a0); } catch (e) { err2 = e; }
  ok(err2 === null && me.self.__vbMenuV29.tabs.length === 6 && me.self.__vbMenuV29.tabs.every(function (t) { return !!t._vbCard; }), 'v43 (bouton PNG en erreur): repli sur les cartes v40 sans plantage');
}
"""
s = s[:i12] + SEC + s[iend:]
open(os.path.join(HERE, "test_v43.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v43.js", len(s), "chars")

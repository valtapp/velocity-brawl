#!/usr/bin/env python3
# Genere test_v44.js a partir de test_v43.js (une seule fois) :
#  - versions acceptees : v4[0-4]
#  - section 12 reecrite pour v44 : PREP synchrone (chemin _c1391, taille lue par Frida File.readAllBytes et par
#    java.io.File, copie directe si besoin), plus de test new File(p,"r"), ligne de diagnostic a l'ecran
#    (label VB44 ...), repli cartes v40 si un fichier manque ;
#  - mock File : constructor qui echoue si absent + File.readAllBytes statique (comme Frida), 'base:<cle>' -> hache.
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v43.js"), "r", encoding="utf-8").read()


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)


# ---------- en-tete + versions ----------
rep("// Tests v43 (base v42) : les PNG de Valt remplacent les images de BASE (allmodsbutton / ... / searchicon /\n// backbutton) par le chemin des images de settings : l'extracteur de la base re-ecrit save/taleFiles + repli cartes",
    "// Tests v44 (base v43) : les PNG de Valt remplacent les images de BASE (allmodsbutton / ... / searchicon /\n// backbutton) : extracteur de la base qui re-ecrit save/taleFiles, PREP synchrone au menu, ligne de diagnostic\n// a l'ecran (VB44 ...), repli cartes v40")
s = s.replace("4[0123]", "4[0-4]")

# ---------- renommage v43 -> v44 ----------
s = s.replace("V43_", "V44_").replace("evalV43", "evalV44")
s = s.replace("v43", "v44").replace("VB v43", "VB v44")

# ---------- mock File : constructor qui echoue si absent + File.readAllBytes (comme Frida) ----------
rep("""  globalThis.File = class {
    constructor(p, mode) {
      this.p = p;
      // Frida : new File(p, "r") echoue si le fichier n'existe pas ; marqueur 'base:<cle>' -> fichier hache reel
      let key = p;
      if (typeof p === 'string' && p.indexOf('base:') === 0) {
        const h = V44_HASH[p.slice(5)];
        if (!h) throw new Error('ENOENT ' + p);
        key = '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + h + '.png';
      }
      if (!globalThis.__EXIST[key]) throw new Error('ENOENT ' + p);
    }
    exists() { return true; }
  };""",
"""  const _fkey = function (p) {
    // marqueur de test 'base:<cle>' -> fichier hache reel
    if (typeof p === 'string' && p.indexOf('base:') === 0) {
      const h = V44_HASH[p.slice(5)];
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
    return { byteLength: 16974 };
  };""")

# ---------- section 11 : 2 -> 3 labels (ligne de diagnostic) ----------
rep("ok(st.labels.length === 2 && st.labels[1].text === 'Recherche'",
    "ok(st.labels.length === 3 && st.labels[1].text === 'Recherche'")

# ---------- section 12 : reecrite pour v44 ----------
i12 = s.index("// ---------- 12. v44 : onglets / loupe / retour = PNG de Valt a la place des images de BASE")
iend = s.index("\nconsole.log('pass=' + pass + ' fail=' + fail);")
SEC = r"""// ---------- 12. v44 : onglets / loupe / retour = PNG de Valt a la place des images de BASE (allmodsbutton...) ----------
{
  ok(src.indexOf('// ===== VB v44 : images PNG du menu') >= 0, 'v44: bloc images PNG present');
  ok(src.indexOf('var SENTINEL = DEST_DIR + "/.tale_extract_done_v44";') >= 0, 'v44: sentinelle de l extracteur _v44');
  ok(/if \(dst\.exists\(\) && dst\.length\(\) > 0\) \{\s*skipped\+\+/.test(src) === false, 'v44: l extracteur de la base ne saute plus les fichiers deja presents (il re-ecrit les PNG)');
  ok(src.indexOf('// VB v44 : re-ecrit toujours') >= 0, 'v44: surcharge du skip de l extracteur de la base presente');
  ok(src.indexOf('globalThis.__taleRead("taleFiles/")') >= 0 && src.indexOf('__VB_V44_KICK') >= 0, 'v44: extraction declenchee au chargement (__taleRead) + diagnostic');
  ok(src.indexOf('__VB_V43_') < 0 && src.indexOf('__VB_V42_') < 0 && src.indexOf('__VB_V41_') < 0, 'v44: plus aucune globale v41/v42/v43');
  ok(src.indexOf('__VB_V44_PATHS') >= 0 && src.indexOf('__VB_V44_PATH') >= 0 && src.indexOf('__VB_V44_PATH0') >= 0 && src.indexOf('__VB_V44_RAW') >= 0 && src.indexOf('__VB_V44_PREP') >= 0 && src.indexOf('__VB_V44_DIAGSTR') >= 0 && src.indexOf('__VB_V44_REPORT') >= 0, 'v44: helpers PNG (chemins de la base, PREP, diagnostic)');
  ok(src.indexOf('__VB_V44_OK') < 0 && src.indexOf('__VB_V44_ENSURE') < 0 && src.indexOf('__VB_V44_EXISTS') < 0, 'v44: plus de controle/copie Java bloquants ni de test new File(p,"r")');
  ok(src.indexOf('globalThis.__VB_V44_PREP()') >= 0, 'v44: PREP appele avant la creation des onglets');
  ok(src.indexOf('new _c1082({\n          "_c1101": a0\n        }, 0, -166, globalThis.__VB_V44_DIAGSTR(), .3)') >= 0 || /vbDiagLabel = new _c1082\(\{[\s\S]{0,80}__VB_V44_DIAGSTR\(\)/.test(src), 'v44: ligne de diagnostic a l ecran (label _c1082 sous l en-tete)');
  ok(src.indexOf('"_vbPng": true') >= 0, 'v44: onglets/loupe/fleche -> boutons _c1561 image (_vbPng)');
  ok(src.indexOf('ta._c2748') < 0 && src.indexOf('va._c2748') < 0, 'v44: aucune modification de la table TaleAssets au runtime (chemins de la base uniquement)');
  const crypto = require('crypto');
  const hm = src.match(/var INFO = \{([^}]*)\};/);
  ok(!!hm, 'v44: table INFO cle -> [hash, taille]');
  const info = {};
  if (hm) { for (const mm of hm[1].matchAll(/"([^"]+)":\s*\["([0-9a-f]{16})",\s*(\d+)\]/g)) info[mm[1]] = { hash: mm[2], size: +mm[3] }; }
  const ikeys = Object.keys(info);
  ok(ikeys.length === 14, 'v44: 14 images (6 onglets x2 + loupe + fleche) (' + ikeys.length + ')');
  const BASE_KEYS = ['allmodsbutton', 'allmodsbuttonenabled', 'combatbutton', 'combatbuttonenabled', 'battlebutton', 'battlebuttonenabled', 'visualbutton', 'visualbuttonenabled', 'lobbybutton', 'lobbybuttonenabled', 'miscbutton', 'miscbuttonenabled', 'searchicon', 'backbutton'];
  ok(BASE_KEYS.every(function (k) { return !!info[k]; }), 'v44: les 14 cles sont celles des images de la base (allmodsbutton, ..., searchicon, backbutton)');
  ok(ikeys.every(function (k) { return crypto.createHash('sha256').update(k, 'utf8').digest('hex').slice(0, 16) === info[k].hash; }), 'v44: nom de fichier = sha256(cle)[:16] (meme regle que la base)');
  ok(BASE_KEYS.every(function (k) { return src.indexOf('_obj_969.' + k + ' = ') >= 0; }), 'v44: les 14 cles sont dans la table _obj_969 de la base (donc dans TaleAssets)');
  ok(BASE_KEYS.every(function (k) { return src.indexOf('"' + k + '"') >= 0; }), 'v44: les 14 cles sont dans la liste _obj_2601 de la base');
  const MAP44 = [['allmodsbutton', 'tab_all'], ['allmodsbuttonenabled', 'tab_all_on'], ['combatbutton', 'tab_combat'], ['combatbuttonenabled', 'tab_combat_on'], ['battlebutton', 'tab_battle'], ['battlebuttonenabled', 'tab_battle_on'], ['visualbutton', 'tab_visual'], ['visualbuttonenabled', 'tab_visual_on'], ['lobbybutton', 'tab_lobby'], ['lobbybuttonenabled', 'tab_lobby_on'], ['miscbutton', 'tab_misc'], ['miscbuttonenabled', 'tab_misc_on'], ['searchicon', 'search'], ['backbutton', 'back']];
  for (const [k, clean] of MAP44) {
    for (const f of ['assets/vb42/' + clean + '.png', 'v42_assets/' + info[k].hash + '.png']) {
      const buf = fs.existsSync(f) ? fs.readFileSync(f) : null;
      ok(!!buf && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47, 'v44: PNG valide ' + f);
      if (buf) ok(buf.indexOf(Buffer.from('sRGB')) > 0 && buf.indexOf(Buffer.from('pHYs')) > 0, 'v44: chunks sRGB + pHYs comme les images de base : ' + f);
      if (buf && f.indexOf('v42_assets/') === 0) ok(buf.length === info[k].size, 'v44: taille de ' + f + ' = ' + info[k].size + ' (celle attendue)');
    }
  }
  // --- runtime : mode PNG (fichiers presents dans save/taleFiles, comme apres l'extraction re-ecrite)
  const m = runtimeMocks({ existFiles: V44_FILES });
  evalV44();
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v44: la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  const st = m.st;
  ok(api.tabs.length === 6 && api.tabs.every(function (t) { return t._vbPng === true && t.button && typeof t.button.cb === 'function'; }), 'v44: 6 onglets = boutons image PNG cliquables');
  ok(api.tabs.every(function (t) { return t.button.w === 100 && t.button.h === 40 && t.button.y === -206; }), 'v44: onglets 100x40 a y -206');
  ok(api.tabs.map(function (t) { return t.button.x; }).join(',') === '-336,-232,-128,-24,80,184', 'v44: positions des 6 onglets');
  ok(api.tabs.every(function (t) { return t.button.parent && t.button.parent._c1101 === m.a0; }), 'v44: onglets rattaches au panneau');
  ok(api.tabs.map(function (t) { return t.button.asset; }).join(',') === 'base:allmodsbuttonenabled,base:combatbutton,base:battlebutton,base:visualbutton,base:lobbybutton,base:miscbutton', 'v44: image de chaque onglet (cles de base, All Mods actif au depart) : ' + api.tabs.map(function (t) { return t.button.asset; }).join(','));
  ok(api.tabs.every(function (t) { return t._c1562 === null; }), 'v44: onglets PNG independants des anciens PNG vb35');
  // ligne de diagnostic a l'ecran
  const dl = st.labels.filter(function (l) { return String(l.text).indexOf('VB44 ') === 0; })[0];
  ok(!!dl && dl.scale > 0 && dl.y === -166 && String(dl.text).indexOf('VB44 J') === 0 && String(dl.text).indexOf(' F16974 ') > 0 && String(dl.text).indexOf(' e16974') > 0 && String(dl.text).indexOf(' Fapi1 ') > 0, 'v44: ligne de diagnostic a l ecran sous l en-tete (' + (dl && dl.text) + ')');
  api.tabs[1].button.cb(0);
  ok(api.tabs[1].button.asset === 'base:combatbuttonenabled' && api.tabs[0].button.asset === 'base:allmodsbutton', 'v44: clic Combat -> image active combatbuttonenabled, All Mods reprend allmodsbutton');
  ok(api.tabs[1].button.w === 100 && api.tabs[1].button.h === 40, 'v44: taille conservee apres changement d image');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v44: clic Combat -> grille filtree (inchange)');
  ok(st.c1391Calls.indexOf('combatbuttonenabled') >= 0 && st.c1391Calls.indexOf('allmodsbuttonenabled') >= 0, 'v44: images demandees via TaleAssets._c1391 (cles de base)');
  api.tabs[0].button.cb(0);
  ok(api.tabs[0].button.asset === 'base:allmodsbuttonenabled' && api.tabs[1].button.asset === 'base:combatbutton' && api.entries.every(function (e) { return e.visible; }), 'v44: retour All Mods -> image active + tout visible');
  const S = m.self._c2564;
  ok(S._vbPng === true && S.asset === 'base:searchicon', 'v44: bouton Recherche = loupe PNG searchicon (' + S.asset + ')');
  S.cb(0);
  const pad = api.searchState().pad;
  ok(!!pad && pad.back._vbPng === true && pad.back.asset === 'base:backbutton' && pad.backLabel.text === 'Retour', 'v44: bouton retour = fleche PNG backbutton + libelle Retour (' + (pad && pad.back.asset) + ')');
  ok(api.tabs.every(function (t) { return t.button.vis === 0; }) && pad.back.vis === 1, 'v44: onglets PNG masques pendant la recherche, fleche visible');
  const key = function (t) { return pad.keys.filter(function (k) { return String(k.title) === t; })[0]; };
  key('A').onClick(0); key('I').onClick(0); key('M').onClick(0); key('OK').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot' && api.searchState().isPng === true, 'v44: recherche AIM -> Aim Bot seul, mode PNG conserve');
  pad.back.cb(0);
  ok(api.searchState().mode === 'off' && api.tabs.every(function (t) { return t.button.vis === 1; }) && api.entries.every(function (e) { return e.visible; }), 'v44: fleche Retour -> onglets PNG et grille reviennent');
  // --- repli : fichiers absents -> cartes v40, jamais de bouton invisible
  const mf = runtimeMocks({});
  mf.gridFn.call(mf.self, mf.a0);
  const apif = mf.self.__vbMenuV29;
  ok(apif.tabs.length === 6 && apif.tabs.every(function (t) { return !!t._vbCard && t.button === t._vbCard; }), 'v44 (repli sans PNG): onglets en cartes _c1564 v40');
  ok(!!mf.self._c2564 && mf.self._c2564._vbPng === undefined && String(mf.self._c2564.title).indexOf('Recherche') >= 0, 'v44 (repli): bouton Recherche en carte v40');
  const dlf = mf.st.labels.filter(function (l) { return String(l.text).indexOf('VB44 ') === 0; })[0];
  ok(!!dlf && String(dlf.text).indexOf(' F-1 ') > 0, 'v44 (repli): diagnostic affiche F-1 (fichier absent) (' + (dlf && dlf.text) + ')');
  // --- repli : un seul fichier present ne suffit pas (reste des cartes)
  const mpart = runtimeMocks({ existFiles: [V44_FILES[0]] });
  mpart.gridFn.call(mpart.self, mpart.a0);
  ok(mpart.self.__vbMenuV29.tabs.every(function (t) { return !!t._vbCard; }), 'v44 (repli partiel): un fichier manquant -> cartes v40');
  // --- repli : boutons PNG en erreur -> cartes v40 (filet de securite)
  evalV44();
  const me = runtimeMocks({ existFiles: V44_FILES, btnThrowsAt: 1 });
  let err2 = null;
  try { me.gridFn.call(me.self, me.a0); } catch (e) { err2 = e; }
  ok(err2 === null && me.self.__vbMenuV29.tabs.length === 6 && me.self.__vbMenuV29.tabs.every(function (t) { return !!t._vbCard; }), 'v44 (bouton PNG en erreur): repli sur les cartes v40 sans plantage');
}
"""
s = s[:i12] + SEC + s[iend:]
open(os.path.join(HERE, "test_v44.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v44.js", len(s), "chars")

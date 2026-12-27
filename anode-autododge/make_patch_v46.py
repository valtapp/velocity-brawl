#!/usr/bin/env python3
# Genere patch_autododge_v46.py a partir de patch_autododge_v45.py (une seule fois).
# v46 : retouche visuelle seule (les PNG de Valt s'affichent depuis la v45, mais trop grands).
#   - le widget image dessine l image ~1,8 fois plus grand que la taille demandee (v45 : 100x40 ->
#     ~180x72 unites pour un espacement de 104 -> chevauchement) : onglets 46x18 espaces de 100
#     (x = -360, -260, -160, -60, 40, 140, y = -208), soit ~83x32 unites -> 6 onglets cote a cote ;
#   - libelle texte sous chaque onglet (nom complet, vert si actif, clair sinon), masque avec les onglets
#     pendant la recherche ;
#   - loupe 17x18 a (348, -206) + libelle "Recherche" .34 a (278, -206) : plus de recouvrement ;
#   - fleche retour 17x18 a (-390, -206) + libelle "Retour" .34 a (-344, -206) ;
#   - en-tete deplace de -180 a -170 pour laisser la place aux libelles sous les onglets ;
#   - ligne de diagnostic a l ecran retiree (le mecanisme fonctionne : Valt l a confirme) ;
#     les helpers __VB_V46_DIAGSTR / __VB_V46_REPORT restent disponibles.
# Tout le reste de la v45 est conserve (ecriture des PNG par FsUtil, repli cartes v40, recherche, pave,
# en-tete, aimbot, Auto Dodge, Auto Move, perf).
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v45.py"), "r", encoding="utf-8").read()

# renommage v45 -> v46 SANS toucher aux PNG en base64 (sinon des "v45"/"V45" au hasard dans le base64
# seraient remplaces et corrompraient les images)
import re


def _ren(t):
    return t.replace("VB45", "VB46").replace("V45", "V46").replace("v45", "v46").replace("vb45", "vb46")


_b = s.index("  var B64 = {")
_e = s.index("\n  };", _b)
s = _ren(s[:_b]) + s[_b:_e] + _ren(s[_e:])


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:120])
    s = s.replace(a, b)


# ---------- en-tete du patch ----------
a = s.index("# patch_autododge_v46.py : Velocity Brawl v46 (base v41).")
b = s.index("# v40 : recherche visible (bouton loupe en carte")
s = s[:a] + ("# patch_autododge_v46.py : Velocity Brawl v46 (base v41).\n"
             "# v46 : retouche visuelle seule des PNG de la v45 (qui s affichent mais trop grands) :\n"
             "#   - onglets PNG 46x18 (au lieu de 100x40), x = -360, -260, -160, -60, 40, 140, y = -208 ;\n"
             "#     le widget image dessine ~1,8x la taille demandee -> ~83x32 unites par onglet, espaces de 100 ;\n"
             "#   - libelle texte sous chaque onglet (nom complet, vert si actif, clair sinon) ;\n"
             "#   - loupe PNG 17x18 a (348, -206) + libelle \"Recherche\" .34 a (278, -206) ;\n"
             "#   - fleche retour PNG 17x18 a (-390, -206) + libelle \"Retour\" .34 a (-344, -206) ;\n"
             "#   - en-tete a y = -170 (place pour les libelles sous les onglets) ;\n"
             "#   - ligne de diagnostic a l ecran retiree (helpers __VB_V46_DIAGSTR / __VB_V46_REPORT conserves) ;\n"
             "#   - tout le reste de la v45 est conserve (PNG ecrits par FsUtil sans Java, repli cartes v40, recherche...).\n") + s[b:]

# ---------- sentinelle de l extracteur : deja renommee en _v46 par le remplacement v45 -> v46 ----------
rep("'var SENTINEL = DEST_DIR + \"/.tale_extract_done_v46\";'", "'var SENTINEL = DEST_DIR + \"/.tale_extract_done_v46\";'")

# ---------- 1. onglets PNG : taille, position, libelle texte ----------
rep(r'''    const VB41_TAB_W = 100, VB41_TAB_H = 40;\n    const vb41TabDefs = [\n      ["All Mods", -336, "allmodsbutton"],\n      ["Combat", -232, "combatbutton"],\n      ["Battle", -128, "battlebutton"],\n      ["Visual", -24, "visualbutton"],\n      ["Lobby", 80, "lobbybutton"],\n      ["Misc", 184, "miscbutton"]\n    ];\n''',
    r'''    // VB v46 : le widget image dessine l image ~1,8x la taille demandee (v45 : 100x40 -> ~180x72 unites\n    // pour un espacement de 104 -> chevauchement). 46x18 -> ~83x32 unites, espacees de 100 unites.\n    const VB46_TAB_W = 46, VB46_TAB_H = 18, VB46_TAB_Y = -208, VB46_TAB_LABEL_Y = -186;\n    const vb41TabDefs = [\n      ["All Mods", -360, "allmodsbutton"],\n      ["Combat", -260, "combatbutton"],\n      ["Battle", -160, "battlebutton"],\n      ["Visual", -60, "visualbutton"],\n      ["Lobby", 40, "lobbybutton"],\n      ["Misc", 140, "miscbutton"]\n    ];\n''')

rep(r'''            }, p41[i][0], posX, -206, VB41_TAB_W, VB41_TAB_H, function() {\n              return selectCategory(catName, false, true)\n            });\n            categoryTabs.push({\n              button: btn,\n              "_c1081": catName,\n              "_c1562": null,\n              "_c2604": "vb46:init",\n              "_vbOn": p41[i][1],\n              "_vbOff": p41[i][0],\n              "_vbPng": true,\n              w: VB41_TAB_W,\n              h: VB41_TAB_H\n            })\n''',
    r'''            }, p41[i][0], posX, VB46_TAB_Y, VB46_TAB_W, VB46_TAB_H, function() {\n              return selectCategory(catName, false, true)\n            });\n            // VB v46 : libelle texte sous l image (nom complet, lisible meme si l image est petite)\n            let lbl41 = null;\n            try {\n              lbl41 = new _c1082({\n                "_c1101": a0\n              }, posX, VB46_TAB_LABEL_Y, catName, .26);\n              try { lbl41._c1084(0xFFE8EEFF) } catch (_) {}\n            } catch (_) { lbl41 = null }\n            categoryTabs.push({\n              button: btn,\n              label: lbl41,\n              "_c1081": catName,\n              "_c1562": null,\n              "_c2604": "vb46:init",\n              "_vbOn": p41[i][1],\n              "_vbOff": p41[i][0],\n              "_vbPng": true,\n              w: VB46_TAB_W,\n              h: VB46_TAB_H\n            })\n''')

# ---------- 2. selectCategory : taille de changement d image + couleur du libelle ----------
rep(r'''            try { tab.button._c1563(isOn ? tab._vbOn : tab._vbOff, tab.w || 100, tab.h || 40) } catch (_) {}\n          }\n          continue\n        }\n        if (tab._vbCard) {''',
    r'''            try { tab.button._c1563(isOn ? tab._vbOn : tab._vbOff, tab.w || 46, tab.h || 18) } catch (_) {}\n          }\n          // VB v46 : libelle sous l onglet -> vert quand l onglet est actif, clair sinon\n          if (tab.label) {\n            try { if (typeof tab.label._c1084 === "function") tab.label._c1084(isOn ? 0xFF7CFF4D : 0xFFE8EEFF) } catch (_) {}\n          }\n          continue\n        }\n        if (tab._vbCard) {''')

# ---------- 3. setTabsVisible : les libelles des onglets suivent la visibilite ----------
rep(r'''rep('    function openSearchBar() {''',
    r'''rep('    function setTabsVisible(vis) {\n      for (let i = 0; i < categoryTabs.length; i++) {\n        try {\n          categoryTabs[i].button.ptr.add(8).writeU8(vis ? 1 : 0)\n        } catch (_) {}\n      }\n    }', '    function setTabsVisible(vis) {\n      for (let i = 0; i < categoryTabs.length; i++) {\n        try {\n          categoryTabs[i].button.ptr.add(8).writeU8(vis ? 1 : 0)\n        } catch (_) {}\n        // VB v46 : le libelle de l onglet suit la visibilite de l image (masque pendant la recherche)\n        try {\n          if (categoryTabs[i].label && categoryTabs[i].label.ptr && typeof categoryTabs[i].label.ptr.add === "function") categoryTabs[i].label.ptr.add(8).writeU8(vis ? 1 : 0)\n        } catch (_) {}\n      }\n    }')\nrep('    function openSearchBar() {''')

# ---------- 4. loupe + libelle Recherche + en-tete ----------
rep(r'''    const VB41_SEARCH_X = 322, VB41_SEARCH_Y = -206, VB41_SEARCH_W = 42, VB41_SEARCH_H = 44;\n    var vbHeader = null;\n    try {\n      vbHeader = new _c1082({\n        "_c1101": a0\n      }, 0, -180, "Velocity Brawl", .55);''',
    r'''    // VB v46 : loupe 17x18 (~31x32 unites) a x = 348 ; libelle "Recherche" .34 centre a x = 278\n    // (v45 : loupe 42x44 -> ~75x79 unites, recouvrait le texte) ; en-tete a y = -170 (place pour les libelles)\n    const VB41_SEARCH_X = 348, VB41_SEARCH_Y = -206, VB41_SEARCH_W = 17, VB41_SEARCH_H = 18;\n    var vbHeader = null;\n    try {\n      vbHeader = new _c1082({\n        "_c1101": a0\n      }, 0, -170, "Velocity Brawl", .55);''')

rep(r'''        }, 266, -206, "Recherche", .44);''',
    r'''        }, 278, -206, "Recherche", .34);''')

# ---------- 5. fleche retour + libelle Retour ----------
rep(r'''          }, backPath, -358, -206, 38, 40, function() {\n            return vbSearchExit()\n          });\n          pad.back._vbPng = true;\n          pad.backLabel = new _c1082({\n            "_c1101": a0\n          }, -300, -206, "", .44);''',
    r'''          }, backPath, -390, -206, 17, 18, function() {\n            return vbSearchExit()\n          });\n          pad.back._vbPng = true;\n          pad.backLabel = new _c1082({\n            "_c1101": a0\n          }, -344, -206, "", .34);''')

# ---------- 6. retrait de la ligne de diagnostic a l ecran ----------
rep(r'''rep('    } catch (_) { self._c2564 = null; }\n    selectCategory("All Mods", true, true);',
    '    } catch (_) { self._c2564 = null; }\n    // ===== VB v46 : ligne de diagnostic a l ecran (visible sur capture, sous l en-tete) =====\n    var vbDiagLabel = null;\n    try {\n      if (typeof globalThis.__VB_V46_DIAGSTR === "function") {\n        vbDiagLabel = new _c1082({\n          "_c1101": a0\n        }, 0, -166, globalThis.__VB_V46_DIAGSTR(), .3);\n        try { vbDiagLabel._c1084(0xFFAAF0FF) } catch (_) {}\n      }\n    } catch (_) { vbDiagLabel = null }\n    selectCategory("All Mods", true, true);')''',
    r'''# VB v46 : plus de ligne de diagnostic a l ecran (les helpers __VB_V46_DIAGSTR / __VB_V46_REPORT restent)
assert "vbDiagLabel" in s or "VB v46 : ligne de diagnostic" in s''')

# le rep setTabsVisible insere doit etre sur sa propre ligne (vraie fin de ligne)
BSC = chr(92)
bad = "}')" + BSC + "nrep('    function openSearchBar() {"
good = "}')" + chr(10) + "rep('    function openSearchBar() {"
s = s.replace(bad, good, 1)

# verifier qu'il ne reste plus de creation de label de diagnostic dans le patch
assert "vbDiagLabel = new _c1082" not in s, "ligne de diagnostic encore presente"
s = s.replace('assert "vbDiagLabel" in s or "VB v46 : ligne de diagnostic" in s', '')
# marqueur final du patch : la ligne de diagnostic a l ecran est remplacee par le libelle d onglet v46
assert s.count('"vbDiagLabel"') == 1, s.count('"vbDiagLabel"')
s = s.replace('"vbDiagLabel"', '"VB46_TAB_LABEL_Y"')

open(os.path.join(HERE, "patch_autododge_v46.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v46.py", len(s), "chars")

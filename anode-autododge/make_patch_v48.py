#!/usr/bin/env python3
# Genere patch_autododge_v48.py a partir de patch_autododge_v47.py (une seule fois).
# v48 = v47 + retouche menu demandee par Valt :
#   - plus de libelle texte sous les 6 onglets PNG ;
#   - onglets agrandis 54x20 (au lieu de 46x18 ; widget image ~1,8x -> ~97x36 unites), espaces de 112
#     (x = -325, -213, -101, 11, 123, 235, y = -208) : plus grands, sans chevauchement, petit ecart ;
#   - loupe + "Recherche" et fleche + "Retour" remontes de 4 unites (y -206 -> -202), meme echelle ;
#   - en-tete "Velocity Brawl · N mods" remonte a sa place d origine (y -180 au lieu de -170).
# Le reste (PNG FsUtil, recherche, pave, aimbot v26, Auto Dodge, perf) est inchange.
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v47.py"), "r", encoding="utf-8").read()


def _ren(t):
    return t.replace("VB47", "VB48").replace("V47", "V48").replace("v47", "v48").replace("vb47", "vb48")


# bloc B64 (donnees PNG) protege : le renommage ne doit pas toucher aux lignes de base64
_a = s.index("  var B64 = {\n")
_b = s.index("\n  };\n", _a)
s = _ren(s[:_a]) + s[_a:_b] + _ren(s[_b:])
for _tok in ("VB47", "V47", "v47", "vb47"):
    assert _tok not in s[:_a] and _tok not in s[_b:], _tok
assert "tale_extract_done_v48" in s and "libflint_v48.js" in s and "engine_v48.js" in s

# en-tete du script
s = s.replace("# patch_autododge_v48.py : Velocity Brawl v48 (base v41).\n",
              "# patch_autododge_v48.py : Velocity Brawl v48 (base v41).\n"
              "# v48 : retouche menu sur la v47 : plus de libelles sous les onglets, onglets 54x20 espaces de 112\n"
              "#   (x = -325, -213, -101, 11, 123, 235, y = -208), loupe/Recherche et fleche/Retour a y = -202,\n"
              "#   en-tete a y = -180. Cerveau Auto Move v3 (work_automove_v3/brain_v3_adapt.js) dans le moteur.\n", 1)

# bloc de retouche v48 insere dans le script genere, juste avant le collage du moteur
anchor = 'out = head + eng\n'
assert s.count(anchor) == 1
menu48 = r"""
# ---------- 8c. v48 : retouche menu (libelles retires, onglets agrandis, loupe/fleche remontees, en-tete) ----------
def rep48(a, b, n=1):
    global out
    a2, b2 = norm(a), norm(b)
    assert out.count(a2) == n, ("ANCHOR48", out.count(a2), a[:90])
    out = out.replace(a2, b2)

rep48("    const VB48_TAB_W = 46, VB48_TAB_H = 18, VB48_TAB_Y = -208, VB48_TAB_LABEL_Y = -186;",
      "    // VB v48 : onglets 54x20 (widget ~1,8x -> ~97x36 unites) espaces de 112 -> petit ecart, plus de libelles\n    const VB48_TAB_W = 54, VB48_TAB_H = 20, VB48_TAB_Y = -208;")
rep48('''      ["All Mods", -360, "allmodsbutton"],
      ["Combat", -260, "combatbutton"],
      ["Battle", -160, "battlebutton"],
      ["Visual", -60, "visualbutton"],
      ["Lobby", 40, "lobbybutton"],
      ["Misc", 140, "miscbutton"]''',
      '''      ["All Mods", -325, "allmodsbutton"],
      ["Combat", -213, "combatbutton"],
      ["Battle", -101, "battlebutton"],
      ["Visual", 11, "visualbutton"],
      ["Lobby", 123, "lobbybutton"],
      ["Misc", 235, "miscbutton"]''')
rep48('''            // VB v48 : libelle texte sous l image (nom complet, lisible meme si l image est petite)
            let lbl41 = null;
            try {
              lbl41 = new _c1082({
                "_c1101": a0
              }, posX, VB48_TAB_LABEL_Y, catName, .26);
              try { lbl41._c1084(0xFFE8EEFF) } catch (_) {}
            } catch (_) { lbl41 = null }''',
      '''            // VB v48 : plus de libelle texte sous l image (demande de Valt)\n            let lbl41 = null;''')
rep48("tab.button._c1563(isOn ? tab._vbOn : tab._vbOff, tab.w || 46, tab.h || 18)",
      "tab.button._c1563(isOn ? tab._vbOn : tab._vbOff, tab.w || 54, tab.h || 20)")
rep48('      }, 0, -170, "Velocity Brawl", .55);', '      }, 0, -180, "Velocity Brawl", .55);')
rep48("const VB41_SEARCH_X = 348, VB41_SEARCH_Y = -206, VB41_SEARCH_W = 17, VB41_SEARCH_H = 18;",
      "const VB41_SEARCH_X = 348, VB41_SEARCH_Y = -202, VB41_SEARCH_W = 17, VB41_SEARCH_H = 18;")
rep48('        }, 278, -206, "Recherche", .34);', '        }, 278, -202, "Recherche", .34);')
rep48('          }, backPath, -390, -206, 17, 18, function() {', '          }, backPath, -390, -202, 17, 18, function() {')
rep48('          }, -344, -206, "", .34);', '          }, -344, -202, "", .34);')

"""
s = s.replace(anchor, anchor + menu48, 1)

# marqueurs attendus en plus dans le JS genere
old_need = 'for need in ["__VB_SET_AUTODODGE"'
assert s.count(old_need) == 1
s = s.replace(old_need, 'for need in ["VB48_TAB_W = 54, VB48_TAB_H = 20", "-325, \\"allmodsbutton\\"", "235, \\"miscbutton\\"", "VB41_SEARCH_Y = -202", "backPath, -390, -202, 17, 18", "__VB_SET_AUTODODGE"', 1)
assert '"VB48_TAB_LABEL_Y"]' in s
s = s.replace('", "VB48_TAB_LABEL_Y"]', '"]')
for need in ["VB48_TAB_W = 54, VB48_TAB_H = 20", "VB41_SEARCH_Y = -202", "backPath, -390, -202, 17, 18"]:
    assert need in s
open(os.path.join(HERE, "patch_autododge_v48.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v48.py", len(s), "chars")

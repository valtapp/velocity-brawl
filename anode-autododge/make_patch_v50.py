#!/usr/bin/env python3
# Genere patch_autododge_v50.py a partir de patch_autododge_v49.py (une seule fois).
# v50 = menu v49 inchange + moteur v50 (work_autododge_v50/engine_v50.js : Auto Dodge v50 + corrections audit).
# Le bloc base64 (PNG) n'est pas renomme.
# Corrige aussi : en-tete de patch obsolete (anciennes valeurs v45), variable morte lbl41.
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v49.py"), "r", encoding="utf-8").read()


def _ren(t):
    return t.replace("VB49", "VB50").replace("V49", "V50").replace("v49", "v50").replace("vb49", "vb50")


_a = s.index("  var B64 = {\n")
_b = s.index("\n  };\n", _a)
s = _ren(s[:_a]) + s[_a:_b] + _ren(s[_b:])
for _tok in ("VB49", "V49", "v49", "vb49"):
    assert _tok not in s[:_a] and _tok not in s[_b:], _tok
s = s.replace("rep49", "rep50").replace("ANCHOR49", "ANCHOR50")

# en-tete : retire les anciennes valeurs (v45) obsoletes, garde les valeurs reelles v50
old_hdr = """# v50 : retouche visuelle seule des PNG de la v45 (qui s affichent mais trop grands) :
#   - onglets PNG 46x18 (au lieu de 100x40), x = -360, -260, -160, -60, 40, 140, y = -208 ;
#     le widget image dessine ~1,8x la taille demandee -> ~83x32 unites par onglet, espaces de 100 ;
#   - libelle texte sous chaque onglet (nom complet, vert si actif, clair sinon) ;
#   - loupe PNG 17x18 a (348, -206) + libelle "Recherche" .34 a (278, -206) ;
#   - fleche retour PNG 17x18 a (-390, -206) + libelle "Retour" .34 a (-344, -206) ;
#   - en-tete a y = -170 (place pour les libelles sous les onglets) ;
#   - ligne de diagnostic a l ecran retiree (helpers __VB_V50_DIAGSTR / __VB_V50_REPORT conserves) ;
#   - tout le reste de la v45 est conserve (PNG ecrits par FsUtil sans Java, repli cartes v40, recherche...).
"""
if old_hdr in s:
    s = s.replace(old_hdr, "", 1)  # deja retire de patch_autododge_v49.py
old_v50_hdr = ("# v50 : menu v48 inchange ; moteur v50 = cerveau Auto Move v3 repare + cerveau v29 de secours\n"
               "#   (work_automove_v3/brain_v29_fallback.js, __VB_BRAIN_V29) si le cerveau v3 echoue.\n")
assert old_v50_hdr in s, "en-tete v50 introuvable"
s = s.replace(old_v50_hdr,
              "# v50 : menu v49 inchange ; moteur v50 = Auto Dodge v50 (work_autododge_v50/engine_v50.js :\n"
              "#   rebonds, zones au sol/mobiles, retards Pam/Nani, eventails, sorties chiffrees, priorites\n"
              "#   par brawler, ping, collaboration Auto Move) + corrections de l'audit v49.\n", 1)

# code mort : plus de let lbl41 = null (label: null directement)
old_rep = ("'''            // VB v50 : plus de libelle texte sous l image (demande de Valt)\\n"
           "            let lbl41 = null;''')")
new_rep = ("'''            // VB v50 : plus de libelle texte sous l image (demande de Valt)\\n"
           "            // v50 : label null (variable lbl41 morte retiree)''')")
assert old_rep in s, "replacement lbl41 introuvable"
s = s.replace(old_rep, new_rep, 1)
anchor = 'rep50("tab.button._c1563('
assert anchor in s
s = s.replace(anchor,
              'rep50("              label: lbl41,", "              label: null,")\n' + anchor, 1)
assert s.count("let lbl41 = null;") == 2 and s.count("label: lbl41,") == 2, (s.count("let lbl41 = null;"), s.count("label: lbl41,"))
assert "// v50 : label null (variable lbl41 morte retiree)" in s

assert "tale_extract_done_v50" in s and "libflint_v50.js" in s and "engine_v50.js" in s
assert "VB50_TAB_W = 54, VB50_TAB_H = 20" in s and "rep50" in s
open(os.path.join(HERE, "patch_autododge_v50.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v50.py", len(s), "chars")

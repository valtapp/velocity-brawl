#!/usr/bin/env python3
# Genere patch_autododge_v38.py a partir de patch_autododge_v37.py (une seule fois).
# v38 : onglets categories colores en cartes (_c1564, widget des cartes de la grille, rattache au panneau)
#       au lieu des images PNG (widget image _c1390 du bouton _c1561) qui ne s affichaient pas.
#       Repli inchange : onglets images vb35 puis anciens onglets v30.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v37.py"), "r", encoding="utf-8").read()

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)

# --- en-tete ---
rep("# patch_autododge_v37.py : Velocity Brawl v37 (base v36).\n"
    "# Base v30 (build/libflint_v30.js) : grille et style v30 conserves, moteur d'esquive v37 (work_autododge/engine_v35)\n"
    "# et cerveau Auto Move v29 (work_automove/brain_v29_automove) integres.\n",
    "# patch_autododge_v38.py : Velocity Brawl v38 (base v37).\n"
    "# Base v30 (build/libflint_v30.js) : grille et style v30 conserves, moteur d'esquive v37 (work_autododge/engine_v35)\n"
    "# et cerveau Auto Move v29 (work_automove/brain_v29_automove) integres (inchanges en v38).\n"
    "# v38 : les 6 onglets categories ne s affichaient pas (bouton cliquable mais rien de dessine : le widget image\n"
    "#   _c1390 du bouton _c1561 ne dessinait pas les PNG vb35). Les onglets sont maintenant des cartes _c1564\n"
    "#   (meme widget que les cartes de la grille : bouton colore + titre colore _c1082) rattachees au panneau,\n"
    "#   avec une icone et une couleur par categorie, titre vert pour l onglet actif. Repli : onglets images vb35\n"
    "#   puis anciens onglets v30 (allmodsbutton...).\n")
rep('DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v37.js")',
    'DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v38.js")')

# --- selectCategory : branche onglets cartes (couleur du titre) ---
rep("""        let assetKey, assetPath = null;
        if (tab._c1562) {""",
    """        let assetKey, assetPath = null;
        if (tab._vbCard) {
          // VB v38 : onglets colores en cartes (_c1564) -> couleur du titre (vert = actif)
          assetKey = "vb38:" + (isOn ? "on" : "off") + ":" + i;
          if (tab._c2604 != assetKey) {
            tab._c2604 = assetKey;
            try { tab._vbCard.title._c1084(isOn ? VB38_TAB_ACTIVE : tab._vbColor) } catch (_) {}
          }
          continue
        }
        if (tab._c1562) {""")

# --- grille : onglets en cartes inseres avant les onglets images (repli) ---
rep("""    let vb35TabsMode = "none";
    let vb35ColoredStarted = false;
    try {
      // VB v37 : images absentes -> extraction immediate (une fois) depuis assets/taleFiles/vb35, puis nouvelle verification""",
    """    // ===== VB v38 : onglets categories colores en cartes (_c1564), rattaches au panneau =====
    // Pourquoi : les images PNG des onglets (widget image _c1390 du bouton _c1561) ne s affichaient pas :
    // le bouton restait cliquable mais aucun pixel n etait dessine. Les cartes de la grille (_c1564 : bouton
    // _c1105 colore + titre colore _c1082) sont visibles a coup sur -> les onglets reutilisent ce widget.
    const VB38_TAB_SCALE = 0.46, VB38_TAB_Y = -206;
    const VB38_TAB_ACTIVE = 4278255360; // 0xFF00FF00 : vert "actif" des cartes
    const vb38TabDefs = [
      // [categorie, x, icone, couleur ARGB inactive, image de repli]
      ["All Mods", -336, "\\u221e", 0xFF7CFF4D, "tab_all"],
      ["Combat", -232, "\\u2261", 0xFF5CC8FF, "tab_combat"],
      ["Battle", -128, "\\u25b2", 0xFFFF5C5C, "tab_battle"],
      ["Visual", -24, "\\u2191", 0xFF5C9BFF, "tab_visual"],
      ["Lobby", 80, "\\u2192", 0xFFC98BFF, "tab_lobby"],
      ["Misc", 184, "\\u25bc", 0xFFFFB24D, "tab_misc"]
    ];
    let vb35TabsMode = "none";
    let vb35ColoredStarted = false;
    try {
      // VB v38 : onglets colores en cartes (widget des cartes de la grille, toujours visible)
      for (let i = 0; i < vb38TabDefs.length; i++) {
        const catName = vb38TabDefs[i][0];
        const posX = vb38TabDefs[i][1];
        const colOff = vb38TabDefs[i][3];
        const card = new _c1564({
          "_c1101": a0
        }, 0, 0, vb38TabDefs[i][2] + " " + catName, "", 0, function() {
          return selectCategory(catName, false, true)
        });
        card._c1090(VB38_TAB_SCALE, VB38_TAB_SCALE);
        card._c1059(posX, VB38_TAB_Y);
        try {
          if (card.title && typeof card.title._c1084 === "function") card.title._c1084(colOff)
        } catch (_) {}
        categoryTabs.push({
          card: card,
          button: card,
          "_c1081": catName,
          "_c1562": null,
          "_c2604": "vb38:init",
          "_vbCard": card,
          "_vbColor": colOff,
          w: VB38_TAB_SCALE,
          h: VB38_TAB_SCALE
        })
      }
      if (categoryTabs.length === 6) vb35TabsMode = "cards"
    } catch (_) {
      vb35TabsMode = "none";
      categoryTabs.length = 0
    }
    if (vb35TabsMode === "none") try {
      // VB v37 : images absentes -> extraction immediate (une fois) depuis assets/taleFiles/vb35, puis nouvelle verification""")

rep("""    } catch (_) {
      // un onglet colore a echoue : on n insiste pas (pas de double barre d onglets)
      vb35TabsMode = "failed";
      categoryTabs.length = 0
    }""",
    """    } catch (_) {
      // un onglet image a echoue : on passe aux anciens onglets (pas de double barre d onglets)
      vb35TabsMode = "none";
      categoryTabs.length = 0
    }""")

# --- marqueurs attendus ---
rep('for need in ["__VB_SET_AUTODODGE", "__VB_AUTODODGE_PATH", "vb35TabPath", "legacyDefs", "tale_extract_done_v35", '
    '"__VB_ENSURE_TABS", "__VB_TAB_EXISTS", "__VB_SAVE_BASES", "closeTrade", "lastEnemyHp", "findCoverSpot", "vb_automove_lessons.json"]:',
    'for need in ["__VB_SET_AUTODODGE", "__VB_AUTODODGE_PATH", "vb35TabPath", "legacyDefs", "tale_extract_done_v35", '
    '"__VB_ENSURE_TABS", "__VB_TAB_EXISTS", "__VB_SAVE_BASES", "closeTrade", "lastEnemyHp", "findCoverSpot", "vb_automove_lessons.json", '
    '"VB38_TAB_SCALE", "VB38_TAB_ACTIVE", "_vbCard"]:')

open(os.path.join(HERE, "patch_autododge_v38.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK patch_autododge_v38.py", len(s))

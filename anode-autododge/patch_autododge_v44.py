#!/usr/bin/env python3
# patch_autododge_v44.py : Velocity Brawl v44 (base v41).
# v44 : PNG de Valt a la place des images de BASE par le chemin des images de settings :
#   - extracteur de la base qui re-ecrit tout (skip retire, sentinelle .tale_extract_done_v44) et
#     declenchement au chargement (__taleRead) ;
#   - PREP synchrone a l'ouverture du menu : chemin TaleAssets._c1391(cle), taille lue par Frida
#     (File.readAllBytes) et par java.io.File, copie directe si la taille n'est pas la bonne ;
#   - plus de test `new File(p,"r")` (v43) : existence lue par readAllBytes / java.io.File ;
#   - LIGNE DE DIAGNOSTIC A L'ECRAN dans le menu (label sous l'en-tete) + Toast + vb44_diag.txt ;
#   - repli cartes v40 si un fichier manque ou si un bouton image echoue.
#   Recherche, pave, en-tete, moteur v39 (aimbot v26), Auto Dodge, Auto Move, perf : inchanges.
# v40 : recherche visible (bouton loupe en carte _c1564, pave de lettres A-Z + Retour/Effacer/OK, champ de saisie
# v40 : recherche visible (bouton loupe en carte _c1564, pave de lettres A-Z + Retour/Effacer/OK, champ de saisie
#   du jeu _c1560 pour la vraie saisie clavier, etiquette du texte cherche + nombre de mods, filtre combine avec
#   la categorie active) et en-tete propre (titre "Velocity Brawl" + nombre de mods affiches).
#   Moteur v39 (aimbot v26), onglets en cartes, Auto Dodge, Auto Move, veilleur et perf conserves.
# v39 :
#   seul le moteur change (js/engine_v39.js : bloc aimbot remplace par work_aimbot/aim_v26.js : prediction
#   analytique + delai d'incantation, confiance de cible, acceleration, table de 20 brawlers, correction de mur,
#   score continu + verrou 350 ms, buissons, solveCore sans allocation, scan d'ennemis partage).
#   Tout le reste de la v38 est conserve a l identique : onglets categories en cartes (_c1564), Auto Dodge
#   ameliore, Auto Move ameliore, cartes, veilleur, perf v34.
# Base v30 (build/libflint_v30.js) : grille et style v30 conserves, moteur d'esquive v37 (work_autododge/engine_v35)
# et cerveau Auto Move v29 (work_automove/brain_v29_automove) integres (inchanges en v38).
# v38 : les 6 onglets categories ne s affichaient pas (bouton cliquable mais rien de dessine : le widget image
#   _c1390 du bouton _c1561 ne dessinait pas les PNG vb35). Les onglets sont maintenant des cartes _c1564
#   (meme widget que les cartes de la grille : bouton colore + titre colore _c1082) rattachees au panneau,
#   avec une icone et une couleur par categorie, titre vert pour l onglet actif. Repli : onglets images vb35
#   puis anciens onglets v30 (allmodsbutton...).
# v37 A : les images des onglets colores ne sont plus verifiees avec File.exists() (absent du File de Frida ->
#   le test echouait toujours et le menu retombait sur les anciens onglets). Verification via java.io.File
#   (exists/isFile/length), extraction autonome assets/taleFiles/vb35 -> save/taleFiles/vb35 au demarrage
#   du mod (setImmediate) et a nouveau au premier affichage du menu si les images manquent ; repli inchange.
#  - corrige le plantage d'ouverture du menu de la v35 : les images des onglets vb35 ne passent plus par
#    TaleAssets._c1391 (la table d'images du mod est reinitialisee au demarrage et reconstruite sans les cles
#    vb35 -> _c1391 renvoyait null -> erreur dans le widget image -> le panneau ne s'affichait pas).
#    Les onglets colores lisent maintenant directement save/taleFiles/vb35/<nom>.png (verifie avec File.exists()).
#  - repli sur : si une image manque ou si un onglet colore leve une erreur, le menu s'ouvre quand meme avec
#    les anciens onglets v30/v34 (allmodsbutton... 60x25) ; si ceux-la echouent aussi, la grille s'ouvre sans onglets.
#  - Auto Move : carte "Auto Move" (sans BRF), clic simple (pas de page) ;
#  - Auto Dodge : carte "Auto Dodge", clic simple = activer / desactiver l'esquive (flag __VB_AUTODODGE,
#    save/vb_autododge.txt, actif par defaut), page Auto Dodge supprimee, moteur Anode + Velocity fige ;
#  - 6 onglets categories en image (All Mods vert, Combat bleu clair, Battle rouge, Visual bleu, Lobby violet,
#    Misc orange) + range des 72 fonctions dans ces categories ; Auto Farm BRF retire ; veilleur v34 inchange.
import sys, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v30.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v44.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v44.js")
ASSETS = os.path.join(HERE, "v35_assets")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(t): return t.replace("\r\n", "\n").replace("\n", EOL)
def rep(a, b, n=1):
    global js
    a2, b2 = norm(a), norm(b)
    assert js.count(a2) == n, ("ANCHOR", js.count(a2), a[:90])
    js = js.replace(a2, b2)

# ---------- 0. categories v35/v36 ----------
CAT35 = {}
def add(cat, names):
    for n in names.split(", "):
        assert n not in CAT35, ("doublon categorie", n)
        CAT35[n] = cat
add("Combat", "X-Ray, Aim Bot, Aim Lock, Kill Aura, Hold To Shoot, Hide Ulti Aiming, Hide Gadget, Cancel Gadget, "
             "Hank Mod, Kaze Mod, Shade Mod, Gray Mod, Nani Ulti Mod, Auto Chain Mortis, Brawl Ball Indicator, "
             "Leon Clone Highlight, Show Enemy Ammo, Tracer, Ghost Traps, Hitbox Shower, Range Indicator")
add("Battle", "Auto Dodge, Auto Move, Auto Charge, Auto Draft, Auto Goal, Auto Recall, Auto Play Again, Assist Dodge, "
              "Anti Autoshoot, Anti Auto Super, Anti AFK, Empty Pin, Gadget Timer, Doug Revive Timer, "
              "Battle Loadout Inspector, Always Show Chat")
add("Visual", "Animation Changer, No Camera Shake, Battle Card Mod, Name Changer, Static Background, Character Outline, "
              "Chromatic Name, Font Changer, Unlock All Skins, Custom Background, Custom Music, Visual Brawltv, "
              "Lobby Particles")
add("Lobby", "Auto Quests, Fast Reward Opening, Save Rewards, Unlock Skin Pins, See Selected Brawlers, "
             "Open Player by Tag, Invite By Tag, Chat Spam, Theme Changer, Show Future Events")
add("Misc", "Streamer Mode, Custom Tag, Status Changer, Url Menu, Hide Battling Status, Set FPS, Show Ping, "
            "Show Battle Server IP, Battle Server Changer, Spectate With Tag, Spectate As Brawltv, Vsync Bypass")

obj_of = {}
for m in re.finditer(r'  (_obj_\d+)\.name = "([^"]+)";\r?\n', js):
    obj_of.setdefault(m.group(2), m.group(1))
push_line = re.search(r'  _obj_3087\.push\(([^)]*)\);\r?\n', js)
assert push_line, "liste _obj_3087.push introuvable"
oids = [o.strip() for o in push_line.group(1).split(",")]
oid_name = {o: n for n, o in obj_of.items()}
menu_names = [oid_name[o] for o in oids]
assert len(menu_names) >= 60, ("items du menu", len(menu_names))
for n in menu_names:
    assert n in CAT35, ("fonction sans categorie", n)
assert "Auto Move" in CAT35 and "Auto Dodge" in CAT35
assert "Auto Dodge" in menu_names, "Auto Dodge doit rester dans la liste du menu (carte)"
for o in oids:
    nm = oid_name[o]
    old = re.search(r'  %s\.category = "([^"]*)";' % o, js)
    assert old, ("categorie d'origine introuvable", o, nm)
    rep('  %s.category = "%s";' % (o, old.group(1)), '  %s.category = "%s";' % (o, CAT35[nm]))
for nm in CAT35:
    assert nm in menu_names or nm == "Auto Move", ("categorie pour un item absent", nm)
used = set(menu_names) | {"Auto Move"}
assert used == set(CAT35), ("items sans categorie", sorted(used - set(CAT35)), sorted(set(CAT35) - used))

# ---------- 1. cartes du menu : Auto Move (sans BRF) + Auto Dodge, clic simple, etat relu ----------
rep('''  // ===== VB v29 : cartes Velocity Brawl (etat relu dans les vrais flags) =====
  _obj_3087.push({
    name: "Auto Move BRF", category: "Combat", plus: false,
    description: "deplacement auto : ciblage, portee, recul, esquive",
    _c1131: function() { try { if (typeof globalThis.__VB_SET_AUTOMOVE === "function") globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE); } catch (_) {} },
    _c1201: function() { try { return !!globalThis.__VB_AUTOMOVE; } catch (_) { return false; } }
  }, {
    name: "Auto Farm BRF", category: "Combat", plus: false,
    description: "farm auto : relance, limites, stats",
    _c1131: function() { try { if (globalThis.__VB_FARM && typeof globalThis.__VB_FARM.toggle === "function") globalThis.__VB_FARM.toggle(); } catch (_) {} },
    _c1201: function() { try { return !!(globalThis.__VB_FARM && globalThis.__VB_FARM.st && globalThis.__VB_FARM.st.running && !globalThis.__VB_FARM.st.paused); } catch (_) { return false; } }
  });''',
'''  // ===== VB v29/v36 : carte Auto Move (etat relu dans le vrai flag ; clic simple = activer / desactiver) =====
  _obj_3087.push({
    name: "Auto Move", category: "Battle", plus: false,
    description: "deplacement auto : ciblage, portee, recul, esquive",
    _c1131: function() { try { if (typeof globalThis.__VB_SET_AUTOMOVE === "function") globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE); } catch (_) {} },
    _c1201: function() { try { return !!globalThis.__VB_AUTOMOVE; } catch (_) { return false; } }
  });''')

# ---------- 2. Auto Dodge : carte de retour, branchee sur le vrai flag ----------
rep('''  _obj_3092.name = "Auto Dodge";
  _obj_3092.category = "Battle";
  _obj_3092.plus = false;
  _obj_3092.description = "Automatically dodges bullets";
  _obj_3092._c1131 = fn_b489f4c20;
  _obj_3092._c1201 = fn_b488ba3f0;''',
'''  // VB v36 : carte Auto Dodge (clic simple = activer / desactiver l'esquive ; etat relu dans le vrai flag)
  _obj_3092.name = "Auto Dodge";
  _obj_3092.category = "Battle";
  _obj_3092.plus = false;
  _obj_3092.description = "Automatically dodges bullets";
  _obj_3092._c1131 = function() { try { if (typeof globalThis.__VB_SET_AUTODODGE === "function") globalThis.__VB_SET_AUTODODGE(!globalThis.__VB_AUTODODGE); } catch (_) {} };
  _obj_3092._c1201 = function() { try { return !!globalThis.__VB_AUTODODGE; } catch (_) { return false; } };''')

# ---------- 3. Auto Dodge : retire de la table des sous-pages (la page reste supprimee) ----------
rep('''    r1 = function() {
      let r0, r1;
      r0 = l0;
      r1 = l0._c2576;
      r0 = r1.call(r0);
      return r0
    };
    Object.defineProperty(r1, "name", {
      value: "Auto Dodge",
      configurable: true
    });
    r0["Auto Dodge"] = r1;
''', '''    // VB v36 : plus de page Auto Dodge (la carte bascule directement l'esquive)
''')

# ---------- 4. page Auto Dodge : contenu retire ----------
a = js.index(norm("// ===== VB v30 : page Auto Dodge"))
endmark = norm("})(l0, l4, l18);")
b = js.index(endmark, a) + len(endmark)
js = js[:a] + norm("// VB v36 : page Auto Dodge supprimee (la carte Auto Dodge bascule directement l'esquive)") + js[b:]

# ---------- 5. moteur d'esquive fige sur Anode + Velocity + etat Auto Dodge ----------
a = js.index(norm("// ===== Velocity Brawl v10 : choix du moteur (fichier texte, sans toucher a Config) ====="))
b = js.index(norm("\n\n// v26 : bloc de flag Auto Move deplace"), a)
new_eng = r'''// ===== Velocity Brawl v44 : moteur d'esquive fige sur la fusion Anode + Velocity =====
var __VB_ENGINE = "both";
var __VB_AUTODODGE = true;
(function () {
  function engPath() {
    try {
      if (globalThis.Config && typeof Config.configPath === "string" && Config.configPath) {
        return Config.configPath.replace(/configp\.config$/, "vb_engine.txt");
      }
    } catch (_) {}
    return "/data/user/0/com.supercell.brawlstars/save/vb_engine.txt";
  }
  globalThis.__VB_ENG_PATH = engPath;
  function autoDodgePath() {
    try {
      if (globalThis.Config && typeof Config.configPath === "string" && Config.configPath) {
        return Config.configPath.replace(/configp\.config$/, "vb_autododge.txt");
      }
    } catch (_) {}
    return "/data/user/0/com.supercell.brawlstars/save/vb_autododge.txt";
  }
  globalThis.__VB_AUTODODGE_PATH = autoDodgePath;
  // v36 : etat Auto Dodge sauvegarde dans save/vb_autododge.txt ; actif par defaut (comme en v34)
  try {
    var fad = new File(autoDodgePath(), "r");
    var tad = "";
    try { tad = String(fad.readText()); } catch (_) { try { tad = String(fad.readBytes(16)); } catch (_) { tad = ""; } }
    try { fad.close(); } catch (_) {}
    tad = tad.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    if (tad === "off" || tad === "false" || tad === "0" || tad === "inactif") __VB_AUTODODGE = false;
  } catch (_) {}
  globalThis.__VB_AUTODODGE = __VB_AUTODODGE;
  globalThis.__VB_SET_AUTODODGE = function (on) {
    __VB_AUTODODGE = !!on;
    globalThis.__VB_AUTODODGE = __VB_AUTODODGE;
    try {
      var f2 = new File(autoDodgePath(), "w");
      f2.write(__VB_AUTODODGE ? "on" : "off");
      try { f2.flush(); } catch (_) {}
      f2.close();
    } catch (_) {}
    return __VB_AUTODODGE;
  };
  // v36 : plus de choix manuel : save/vb_engine.txt est force sur "both" au demarrage
  try {
    var f = new File(engPath(), "w");
    f.write("both");
    try { f.flush(); } catch (_) {}
    f.close();
  } catch (_) {}
  try {
    if (globalThis.Config) {
      Config._c105 = true;
      Config._c55 = false;
    }
  } catch (_) {}
  globalThis.__VB_ENGINE = "both";
  globalThis.__VB_SET_ENG = function (which) {
    // v36 : la fusion Anode + Velocity est le seul moteur : toute demande est ramenee a "both"
    __VB_ENGINE = "both";
    globalThis.__VB_ENGINE = "both";
    try {
      var f2 = new File(engPath(), "w");
      f2.write("both");
      try { f2.flush(); } catch (_) {}
      f2.close();
    } catch (_) {}
    return "both";
  };
})();'''
js = js[:a] + norm(new_eng) + js[b:]

# ---------- 5b. porte d'esquive du hook : Auto Move OU Auto Dodge ----------
rep("          const __vbGate = l_1_25._c3055() || Config._c55;",
    "          // VB v36 : le hook tourne si l'Auto Move ou l'Auto Dodge est actif (l'etat Auto Dodge est lu dans le moteur)\n"
    "          const __vbGate = (l_1_25._c3055() || Config._c55) && (globalThis.__VB_AUTOMOVE || globalThis.__VB_AUTODODGE);")

# ---------- 5c. extraction des images vb35 : nouvelle sentinelle ----------
asset_names = sorted(f[:-4] for f in os.listdir(ASSETS) if f.lower().endswith(".png"))
for need in ("tab_all", "tab_allenabled", "tab_combat", "tab_combatenabled", "tab_battle", "tab_battleenabled",
             "tab_visual", "tab_visualenabled", "tab_lobby", "tab_lobbyenabled", "tab_misc", "tab_miscenabled"):
    assert need in asset_names, ("image manquante", need)
assert len(asset_names) == 12, ("images inattendues", asset_names)
rep('var SENTINEL = DEST_DIR + "/.tale_extract_done";',
    'var SENTINEL = DEST_DIR + "/.tale_extract_done_v35";')

# ---------- 6. grille : onglets categories en image + repli sur les onglets d'origine ----------
rep('''      for (let i = 0; i < categoryTabs.length; i++) {
        const tab = categoryTabs[i];
        const assetKey = tab._c1562 + (tab._c1081 == catName ? "enabled" : "") + langSuffix;
        if (tab._c2604 != assetKey) {
          tab._c2604 = assetKey;
          try {
            tab.button._c1563(TaleAssets._c1391(assetKey), 60, 25)
          } catch (_) {}
        }
      }''',
'''      for (let i = 0; i < categoryTabs.length; i++) {
        const tab = categoryTabs[i];
        const isOn = tab._c1081 == catName;
        let assetKey, assetPath = null;
        if (tab._vbCard) {
          // VB v38 : onglets colores en cartes (_c1564) -> couleur du titre (vert = actif)
          assetKey = "vb38:" + (isOn ? "on" : "off") + ":" + i;
          if (tab._c2604 != assetKey) {
            tab._c2604 = assetKey;
            try { tab._vbCard.title._c1084(isOn ? VB38_TAB_ACTIVE : tab._vbColor) } catch (_) {}
          }
          continue
        }
        if (tab._c1562) {
          // onglets d'origine v30/v34 (repli) : images de base par TaleAssets
          assetKey = tab._c1562 + (isOn ? "enabled" : "") + langSuffix
        } else {
          // VB v36 : onglets colores -> chemin direct save/taleFiles/vb35 (ne passe plus par TaleAssets)
          assetKey = "vb35:" + (isOn ? "on" : "off") + ":" + i;
          assetPath = isOn ? tab._vbOn : tab._vbOff
        }
        if (tab._c2604 != assetKey) {
          tab._c2604 = assetKey;
          try {
            tab.button._c1563(assetPath || TaleAssets._c1391(assetKey), tab.w || 60, tab.h || 25)
          } catch (_) {}
        }
      }''')

rep('''    const tabDefs = [
      ["All Mods", -352, "allmodsbutton"],
      ["Combat", -236, "combatbutton"],
      ["Battle", -120, "battlebutton"],
      ["Visual", -4, "visualbutton"],
      ["Lobby", 112, "lobbybutton"],
      ["Misc", 228, "miscbutton"]
    ];
    for (let i = 0; i < tabDefs.length; i++) {
      const [catName, posX, baseAsset] = tabDefs[i];
      const initAsset = baseAsset + langSuffix;
      const btn = new _c1561({
        "_c1101": a0
      }, TaleAssets._c1391(initAsset), posX, -205, 60, 25, function() {
        return selectCategory(catName, false, true)
      });
      categoryTabs.push({
        button: btn,
        "_c1081": catName,
        "_c1562": baseAsset,
        "_c2604": initAsset
      })
    }
    self._c2563 = categoryTabs;''',
'''    // ===== VB v36 : onglets categories en image (boutons arrondis colores avec icone, style Brawl Stars) =====
    // Les images sont lues directement dans save/taleFiles/vb35/ (TaleAssets._c1391 ne connait pas les cles vb35 :
    // sa table est reinitialisee au demarrage et reconstruite uniquement avec les images d'origine).
    const VB35_TAB_W = 100, VB35_TAB_H = 32;
    function vb35SaveBases() {
      // VB v37 : memes bases que l extraction autonome (globalThis.__VB_SAVE_BASES)
      try { if (typeof globalThis.__VB_SAVE_BASES === "function") return globalThis.__VB_SAVE_BASES(); } catch (_) {}
      const out = [];
      try {
        if (globalThis._c265 && typeof globalThis._c265._c258 === "string" && globalThis._c265._c258) out.push(globalThis._c265._c258);
      } catch (_) {}
      try {
        if (typeof Platform !== "undefined" && Platform && typeof Platform._c258 === "string" && Platform._c258 && out.indexOf(Platform._c258) < 0) out.push(Platform._c258);
      } catch (_) {}
      if (out.indexOf("/data/user/0/com.supercell.brawlstars") < 0) out.push("/data/user/0/com.supercell.brawlstars");
      return out
    }
    function vb35TabExists(p) {
      // VB v37 : verification fiable au runtime : java.io.File d'abord (File.exists() du runtime Frida n'existe pas),
      // puis File.exists() si le runtime le fournit, puis lecture directe (globalThis.__VB_TAB_EXISTS).
      try { if (typeof globalThis.__VB_TAB_EXISTS === "function") return !!globalThis.__VB_TAB_EXISTS(p); } catch (_) {}
      try {
        if (typeof File === "undefined") return false;
        const f = new File(p, "r");
        if (f && typeof f.exists === "function" && f.exists()) return true
      } catch (_) {}
      return false
    }
    function vb35TabPath(name) {
      let bases;
      try { bases = vb35SaveBases(); } catch (_) { return null; }
      for (let i = 0; i < bases.length; i++) {
        const p = bases[i] + "/save/taleFiles/vb35/" + name + ".png";
        try { if (vb35TabExists(p)) return p; } catch (_) {}
      }
      return null
    }
    const tabDefs = [
      ["All Mods", -336, "tab_all"],
      ["Combat", -232, "tab_combat"],
      ["Battle", -128, "tab_battle"],
      ["Visual", -24, "tab_visual"],
      ["Lobby", 80, "tab_lobby"],
      ["Misc", 184, "tab_misc"]
    ];
    // ===== VB v38 : onglets categories colores en cartes (_c1564), rattaches au panneau =====
    // Pourquoi : les images PNG des onglets (widget image _c1390 du bouton _c1561) ne s affichaient pas :
    // le bouton restait cliquable mais aucun pixel n etait dessine. Les cartes de la grille (_c1564 : bouton
    // _c1105 colore + titre colore _c1082) sont visibles a coup sur -> les onglets reutilisent ce widget.
    const VB38_TAB_SCALE = 0.46, VB38_TAB_Y = -206;
    const VB38_TAB_ACTIVE = 4278255360; // 0xFF00FF00 : vert "actif" des cartes
    const vb38TabDefs = [
      // [categorie, x, icone, couleur ARGB inactive, image de repli]
      ["All Mods", -336, "\u221e", 0xFF7CFF4D, "tab_all"],
      ["Combat", -232, "\u2261", 0xFF5CC8FF, "tab_combat"],
      ["Battle", -128, "\u25b2", 0xFFFF5C5C, "tab_battle"],
      ["Visual", -24, "\u2191", 0xFF5C9BFF, "tab_visual"],
      ["Lobby", 80, "\u2192", 0xFFC98BFF, "tab_lobby"],
      ["Misc", 184, "\u25bc", 0xFFFFB24D, "tab_misc"]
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
      // VB v37 : images absentes -> extraction immediate (une fois) depuis assets/taleFiles/vb35, puis nouvelle verification
      let vb35Need = false;
      for (let i = 0; i < tabDefs.length; i++) {
        if (!vb35TabPath(tabDefs[i][2]) || !vb35TabPath(tabDefs[i][2] + "enabled")) { vb35Need = true; break; }
      }
      if (vb35Need && typeof globalThis.__VB_ENSURE_TABS === "function") {
        try { globalThis.__VB_ENSURE_TABS(); } catch (_) {}
      }
      const vb35Paths = [];
      let vb35PathsOk = true;
      for (let i = 0; i < tabDefs.length; i++) {
        const pOff = vb35TabPath(tabDefs[i][2]);
        const pOn = vb35TabPath(tabDefs[i][2] + "enabled");
        if (!pOff || !pOn) { vb35PathsOk = false; break; }
        vb35Paths.push([pOff, pOn])
      }
      if (vb35PathsOk) {
        vb35ColoredStarted = true;
        for (let i = 0; i < tabDefs.length; i++) {
          const catName = tabDefs[i][0];
          const posX = tabDefs[i][1];
          const btn = new _c1561({
            "_c1101": a0
          }, vb35Paths[i][0], posX, -206, VB35_TAB_W, VB35_TAB_H, function() {
            return selectCategory(catName, false, true)
          });
          categoryTabs.push({
            button: btn,
            "_c1081": catName,
            "_c1562": null,
            "_c2604": "vb35:init",
            "_vbOn": vb35Paths[i][1],
            "_vbOff": vb35Paths[i][0],
            w: VB35_TAB_W,
            h: VB35_TAB_H
          })
        }
        vb35TabsMode = "colored"
      }
    } catch (_) {
      // un onglet image a echoue : on passe aux anciens onglets (pas de double barre d onglets)
      vb35TabsMode = "none";
      categoryTabs.length = 0
    }
    if (vb35TabsMode === "none") {
      // repli sur : images v35 absentes -> anciens onglets v30/v34 (images de base, 60x25)
      try {
        const legacyDefs = [
          ["All Mods", -352, "allmodsbutton"],
          ["Combat", -236, "combatbutton"],
          ["Battle", -120, "battlebutton"],
          ["Visual", -4, "visualbutton"],
          ["Lobby", 112, "lobbybutton"],
          ["Misc", 228, "miscbutton"]
        ];
        for (let i = 0; i < legacyDefs.length; i++) {
          const catName = legacyDefs[i][0];
          const posX = legacyDefs[i][1];
          const baseAsset = legacyDefs[i][2];
          const initAsset = baseAsset + langSuffix;
          let assetPath = null;
          try { assetPath = TaleAssets._c1391(initAsset); } catch (_) { assetPath = null; }
          if (!assetPath) { categoryTabs.length = 0; break; }
          const btn = new _c1561({
            "_c1101": a0
          }, assetPath, posX, -205, 60, 25, function() {
            return selectCategory(catName, false, true)
          });
          categoryTabs.push({
            button: btn,
            "_c1081": catName,
            "_c1562": baseAsset,
            "_c2604": initAsset,
            w: 60,
            h: 25
          })
        }
        if (categoryTabs.length === 6) vb35TabsMode = "legacy"
      } catch (_) {
        categoryTabs.length = 0;
        vb35TabsMode = "none"
      }
    }
    self._c2563 = categoryTabs;''')

# ---------- 6b. loupe de recherche : creation protegee (le menu s'ouvre meme si le widget echoue) ----------
rep('''    self._c2565 = closeSearchBar;
    self._c2564 = new _c1561({
      "_c1101": a0
    }, TaleAssets._c1391("searchicon"), 320, -205, 25, 25, function() {
      if (!self._c2600) openSearchBar();
      else closeSearchBar()
    });
    selectCategory("All Mods", true, true);''',
'''    self._c2565 = closeSearchBar;
    // ===== VB v40 : bouton de recherche visible + en-tete (titre + nombre de mods) =====
    // Icones dessinees avec les cartes _c1564 et des glyphes de texte : les PNG custom ne s affichent pas avec
    // le widget image _c1390 (constate en v36/v37). Loupe = glyphe, retour = fleche.
    const VB40_SEARCH_SCALE = 0.42;
    var vbHeader = null;
    try {
      vbHeader = new _c1082({
        "_c1101": a0
      }, 0, -180, "Velocity Brawl", .55);
      try { vbHeader._c1084(0xFFFFE14D) } catch (_) {}
    } catch (_) { vbHeader = null }
    try {
      self._c2564 = new _c1564({
        "_c1101": a0
      }, 0, 0, "⌕ Recherche", "", 0, function() {
        return vbSearchCardClick()
      });
      self._c2564._c1090(VB40_SEARCH_SCALE, VB40_SEARCH_SCALE);
      self._c2564._c1059(300, -206);
      try { self._c2564.title._c1084(0xFF5CC8FF) } catch (_) {}
    } catch (_) { self._c2564 = null; }
    selectCategory("All Mods", true, true);''')

rep('    function selectCategory(catName, skipScrollReset, allowDeferred) {\n      activeCategory = catName;\n      applyFilter(function(entry) {\n        return catName === "All Mods" || entry.category === catName\n      }, skipScrollReset, !!allowDeferred);', '    function selectCategory(catName, skipScrollReset, allowDeferred) {\n      activeCategory = catName;\n      // VB v40 : filtre combine (categorie active + recherche en cours)\n      vbRefreshFilter(skipScrollReset, allowDeferred);')
rep('    function applySearchQuery(query) {\n      const q = (query ? String(query) : "").trim().toLowerCase();\n      applyFilter(function(entry) {\n        if (!q) return true;\n        return entry.titleLower.includes(q) || entry.descLower.includes(q)\n      }, false, true)\n    }', '    // ===== VB v40 : recherche combinee avec la categorie active =====\n    var vbSearchQuery = "";\n    function vbNormQuery(s) {\n      return (s == null ? "" : String(s)).trim().toLowerCase()\n    }\n    function vbEntryMatches(entry, q) {\n      if (!q) return true;\n      return entry.titleLower.indexOf(q) >= 0 || entry.descLower.indexOf(q) >= 0\n    }\n    function vbCountMatches() {\n      const q = vbNormQuery(vbSearchQuery);\n      const cat = activeCategory;\n      let n = 0;\n      for (let i = 0; i < entries.length; i++) {\n        const en = entries[i];\n        if (cat !== "All Mods" && en.category !== cat) continue;\n        if (vbEntryMatches(en, q)) n++\n      }\n      return n\n    }\n    function vbRefreshFilter(skipScrollReset, allowDeferred) {\n      const q = vbNormQuery(vbSearchQuery);\n      const cat = activeCategory;\n      applyFilter(function(entry) {\n        if (cat !== "All Mods" && entry.category !== cat) return false;\n        return vbEntryMatches(entry, q)\n      }, skipScrollReset, !!allowDeferred);\n      vbUpdateSearchLabel()\n    }\n    function applySearchQuery(query) {\n      vbSearchQuery = (query == null ? "" : String(query));\n      vbRefreshFilter(false, true)\n    }')
rep('    function openSearchBar() {\n      setTabsVisible(false);\n      self._c2600 = new _c1560({\n        "_c1101": a0\n      }, 0, -210, "⌕  " + Locale.search, 24, -.3, function(q) {\n        return applySearchQuery(q)\n      });\n      applySearchQuery("")\n    }\n\n    function closeSearchBar() {\n      if (self._c2600) {\n        try {\n          self._c2600._c1319()\n        } catch (_) {}\n        try {\n          self._c2600.ptr.add(8).writeU8(0)\n        } catch (_) {}\n        self._c2600 = null\n      }\n      setTabsVisible(true);\n      selectCategory(activeCategory, false, true)\n    }', '    // ===== VB v40 : recherche visible (etats : off / edit = pave ouvert / active = filtre applique) =====\n    // - bouton loupe (carte _c1564 a cote des onglets) : ouvre le pave, valide, ou rouvre pour modifier\n    // - pave : A-Z, Retour arriere, Effacer, OK (cartes _c1564, glyphes de texte)\n    // - champ de saisie du jeu (_c1560) : vraie saisie clavier, filtre en direct\n    // - carte "← Retour" : quitte la recherche et remet onglets + grille\n    // - etiquette : "⌕ texte cherche · N mods" ; en-tete : "Velocity Brawl · N mods"\n    var vbSearchMode = "off";\n    var vbSearchPad = null;\n    const VB40_KEY_SCALE = 0.42;\n\n    function vbSetVis(w, vis) {\n      try {\n        if (w && w.ptr && typeof w.ptr.add === "function") {\n          w.ptr.add(8).writeU8(vis ? 1 : 0);\n          return true\n        }\n      } catch (_) {}\n      return false\n    }\n\n    function vbSearchLabelText() {\n      var mode = vbSearchMode || "off";\n      var q = vbNormQuery(vbSearchQuery);\n      var n = vbCountMatches();\n      var plural = n > 1 ? " mods" : " mod";\n      if (mode === "off") return "";\n      if (mode === "edit") return "⌕ " + (q ? vbSearchQuery : "...") + "  ·  " + n + plural;\n      return "⌕ " + vbSearchQuery + "  ·  " + n + plural\n    }\n\n    function vbHeaderText() {\n      var n = vbCountMatches();\n      return "Velocity Brawl  ·  " + n + (n > 1 ? " mods" : " mod")\n    }\n\n    function vbUpdateSearchLabel() {\n      var mode = vbSearchMode || "off";\n      try {\n        if (vbHeader && typeof vbHeader._c1086 === "function") vbHeader._c1086(mode === "edit" ? "" : vbHeaderText())\n      } catch (_) {}\n      try {\n        if (vbSearchPad && vbSearchPad.label && typeof vbSearchPad.label._c1086 === "function") vbSearchPad.label._c1086(vbSearchLabelText())\n      } catch (_) {}\n    }\n\n    function vbSetSearchCard(txt, col) {\n      try {\n        if (!self._c2564) return;\n        if (self._c2564.title && typeof self._c2564.title._c1086 === "function") self._c2564.title._c1086(txt);\n        if (self._c2564.title && typeof self._c2564.title._c1084 === "function") self._c2564.title._c1084(col)\n      } catch (_) {}\n    }\n\n    function vbEnsureSearchPad() {\n      if (vbSearchPad) return vbSearchPad;\n      var pad = { keys: [], label: null, field: null, back: null };\n      try {\n        pad.label = new _c1082({\n          "_c1101": a0\n        }, 0, -206, "", .62);\n        try { pad.label._c1084(0xFFE8EEFF) } catch (_) {}\n      } catch (_) { pad.label = null }\n      try {\n        pad.field = new _c1560({\n          "_c1101": a0\n        }, 0, -166, "⌕  " + Locale.search, 24, -.3, function(q) {\n          // vraie saisie clavier du jeu : filtre en direct\n          vbSearchQuery = (q == null ? "" : String(q));\n          vbRefreshFilter(false, true)\n        });\n        vbSetVis(pad.field, false)\n      } catch (_) { pad.field = null }\n      try {\n        pad.back = new _c1564({\n          "_c1101": a0\n        }, 0, 0, "← Retour", "", 0, function() {\n          return vbSearchExit()\n        });\n        pad.back._c1090(VB40_SEARCH_SCALE, VB40_SEARCH_SCALE);\n        pad.back._c1059(-336, -206);\n        try { pad.back.title._c1084(0xFFFFB24D) } catch (_) {}\n        vbSetVis(pad.back, false)\n      } catch (_) { pad.back = null }\n      var rows = ["ABCDEFGH", "IJKLMNOP", "QRSTUVWX", "YZ"];\n      for (var r = 0; r < 4; r++) {\n        for (var c = 0; c < 8; c++) {\n          var txt = c < rows[r].length ? rows[r].charAt(c) : "";\n          var col = 0xFFE8EEFF, act = "char";\n          if (r === 3) {\n            if (c === 2) { txt = "⌫"; col = 0xFFFFB24D; act = "back" }\n            else if (c === 3) { txt = "Effacer"; col = 0xFFFF5C5C; act = "clear" }\n            else if (c === 4) { txt = "OK"; col = 0xFF7CFF4D; act = "ok" }\n          }\n          if (!txt) continue;\n          try {\n            var key = new _c1564({\n              "_c1101": a0\n            }, 0, 0, txt, "", 0, (function(t, a) {\n              return function() { return vbSearchKey(t, a) }\n            })(txt, act));\n            key._c1090(VB40_KEY_SCALE, VB40_KEY_SCALE);\n            key._c1059(-259 + 74 * c, -112 + 58 * r);\n            try { key.title._c1084(col) } catch (_) {}\n            vbSetVis(key, false);\n            pad.keys.push(key)\n          } catch (_) {}\n        }\n      }\n      vbSearchPad = pad;\n      return pad\n    }\n\n    function vbSearchKey(t, act) {\n      var q = vbSearchQuery || "";\n      if (act === "char") {\n        if (q.length < 24) vbSearchQuery = q + t\n      } else if (act === "back") {\n        vbSearchQuery = q.slice(0, -1)\n      } else if (act === "clear") {\n        vbSearchQuery = ""\n      } else if (act === "ok") {\n        vbSearchApply();\n        return\n      }\n      vbRefreshFilter(false, true)\n    }\n\n    function vbSearchCardClick() {\n      if ((vbSearchMode || "off") === "off") return vbSearchEnter();\n      if (vbSearchMode === "edit") return vbSearchApply();\n      return vbSearchEnter()\n    }\n\n    function vbSearchEnter() {\n      var pad = vbEnsureSearchPad();\n      vbSearchMode = "edit";\n      setTabsVisible(false);\n      vbSetVis(scrollView, false);\n      if (pad.back) vbSetVis(pad.back, true);\n      if (pad.field) vbSetVis(pad.field, true);\n      for (var i = 0; i < pad.keys.length; i++) vbSetVis(pad.keys[i], true);\n      vbSetSearchCard("⌕ OK", 0xFF7CFF4D);\n      vbRefreshFilter(false, true)\n    }\n\n    function vbSearchApply() {\n      if (!vbNormQuery(vbSearchQuery)) { vbSearchExit(); return }\n      vbSearchMode = "active";\n      if (vbSearchPad) {\n        for (var i = 0; i < vbSearchPad.keys.length; i++) vbSetVis(vbSearchPad.keys[i], false);\n        if (vbSearchPad.field) vbSetVis(vbSearchPad.field, false)\n      }\n      vbSetVis(scrollView, true);\n      setTabsVisible(false);\n      vbSetSearchCard("⌕ Recherche", 0xFF7CFF4D);\n      vbRefreshFilter(false, true)\n    }\n\n    function vbSearchExit() {\n      vbSearchMode = "off";\n      vbSearchQuery = "";\n      if (vbSearchPad) {\n        for (var i = 0; i < vbSearchPad.keys.length; i++) vbSetVis(vbSearchPad.keys[i], false);\n        if (vbSearchPad.field) {\n          try { if (typeof vbSearchPad.field._c1319 === "function") vbSearchPad.field._c1319() } catch (_) {}\n          vbSetVis(vbSearchPad.field, false)\n        }\n        if (vbSearchPad.back) vbSetVis(vbSearchPad.back, false)\n      }\n      vbSetVis(scrollView, true);\n      setTabsVisible(true);\n      vbSetSearchCard("⌕ Recherche", 0xFF5CC8FF);\n      applySearchQuery("")\n    }\n\n    function openSearchBar() {\n      vbSearchEnter()\n    }\n\n    function closeSearchBar() {\n      vbSearchExit()\n    }')
rep('    self.__vbMenuV29 = {\n      entries: entries,\n      tabs: categoryTabs,\n      syncAll: syncAllCards,\n      applySearch: applySearchQuery,\n      selectCategory: selectCategory,\n      gridSync: typeof FrameTicks !== "undefined" ? FrameTicks[FrameTicks.length - 1] : null\n    };', '    self.__vbMenuV29 = {\n      entries: entries,\n      tabs: categoryTabs,\n      syncAll: syncAllCards,\n      applySearch: applySearchQuery,\n      selectCategory: selectCategory,\n      gridSync: typeof FrameTicks !== "undefined" ? FrameTicks[FrameTicks.length - 1] : null,\n      // VB v40 : API de la recherche visible (tests + etat relu)\n      searchOpen: function() { return vbSearchEnter() },\n      searchApply: function() { return vbSearchApply() },\n      searchExit: function() { return vbSearchExit() },\n      searchKey: function(t, a) { return vbSearchKey(t, a) },\n      searchCardClick: function() { return vbSearchCardClick() },\n      searchState: function() {\n        return {\n          mode: vbSearchMode || "off",\n          query: vbSearchQuery || "",\n          card: self._c2564,\n          pad: vbSearchPad,\n          header: vbHeader,\n          labelText: vbSearchLabelText(),\n          headerText: vbHeaderText()\n        }\n      },\n      _vbSearch: {\n        enter: vbSearchEnter,\n        apply: vbSearchApply,\n        exit: vbSearchExit,\n        key: vbSearchKey,\n        card: function() { return self._c2564 },\n        pad: function() { return vbSearchPad },\n        header: function() { return vbHeader }\n      }\n    };')

# ---------- 7. veilleur d'interface allege (menu ouvert seulement, 10 Hz) ----------
a = js.index(norm("// ===== VB v30 : veilleur d'interface (etat relu dans les vrais flags a chaque image) ====="))
b = js.index(norm("\n})();"), a) + len(norm("\n})();"))
new_wd = r'''// ===== VB v36 : veilleur d'interface allege (menu ouvert seulement, 10 rafraichissements par seconde au plus) =====
(function () {
  var vbUiLast = 0;
  var vbUiTick = function () {
    try {
      var mod = (typeof ModMenuUI !== "undefined" && ModMenuUI && ModMenuUI._c1339) ? ModMenuUI._c1339 : null;
      if (!mod || !mod._c2562) return; // menu ferme : rien a rafraichir
      var T = Date.now();
      if (T - vbUiLast < 100) return; // au plus 10 fois par seconde
      vbUiLast = T;
      if (mod._c2566) {
        // page de reglage compilee ouverte : etat relu
        try { if (typeof vr_188 === "function") vr_188(); } catch (_) {}
        try { if (typeof vr_210 === "function") vr_210(); } catch (_) {}
      } else {
        // grille visible : etat des cartes relu
        var g = mod.__vbMenuV30;
        if (g && typeof g.syncAll === "function") g.syncAll();
      }
    } catch (_) {}
  };
  globalThis.__VB_UI_TICK = vbUiTick;
  try {
    if (typeof FrameTicks !== "undefined" && FrameTicks.indexOf(vbUiTick) < 0) FrameTicks.push(vbUiTick);
  } catch (_) {}
})();'''
js = js[:a] + norm(new_wd) + js[b:]

# ---------- 7b. commentaire de l'ancienne Auto Farm de la base ----------
rep("    return; // v26 : ancienne Auto Farm retiree (remplacee par __VB_FARM, js/farm_v26.js)",
    "    return; // v26/v36 : ancienne Auto Farm retiree")

# ---------- v44 : l extracteur de la base re-ecrit les fichiers deja presents ----------
# (sinon les anciennes images de base deja dans save/taleFiles restent et masquent les PNG de l APK)
rep('                  var dst = File.$new(subOut);\n                  if (dst.exists() && dst.length() > 0) {\n                    skipped++;\n                    continue;\n                  }',
    '                  var dst = File.$new(subOut);\n                  // VB v44 : re-ecrit toujours (pas de skip si le fichier existe deja) : save/taleFiles\n                  // doit recevoir les PNG de Valt depuis assets/taleFiles/ comme les images de base\n')

# ---------- 8. v41/v44 : images PNG (onglets, loupe, fleche retour) ----------
rep('var SENTINEL = DEST_DIR + "/.tale_extract_done_v35";', 'var SENTINEL = DEST_DIR + "/.tale_extract_done_v44";')

rep('    let vb35TabsMode = "none";\n    let vb35ColoredStarted = false;\n    try {\n      // VB v38 : onglets colores en cartes (widget des cartes de la grille, toujours visible)', '    let vb35TabsMode = "none";\n    let vb35ColoredStarted = false;\n    // ===== VB v44 : onglets en VRAIES images PNG (memes cles que les images de base : allmodsbutton...) =====\n    const VB41_TAB_W = 100, VB41_TAB_H = 40;\n    const vb41TabDefs = [\n      ["All Mods", -336, "allmodsbutton"],\n      ["Combat", -232, "combatbutton"],\n      ["Battle", -128, "battlebutton"],\n      ["Visual", -24, "visualbutton"],\n      ["Lobby", 80, "lobbybutton"],\n      ["Misc", 184, "miscbutton"]\n    ];\n    let vb41PngMode = false;\n    try {\n      if (typeof globalThis.__VB_V44_PATHS === "function") {\n        const p41 = globalThis.__VB_V44_PATHS();\n        if (p41 && p41.length === 6) {\n          let ok41 = true;\n          for (let i = 0; i < vb41TabDefs.length; i++) {\n            const catName = vb41TabDefs[i][0];\n            const posX = vb41TabDefs[i][1];\n            if (!p41[i] || !p41[i][0] || !p41[i][1]) { ok41 = false; break; }\n            const btn = new _c1561({\n              "_c1101": a0\n            }, p41[i][0], posX, -206, VB41_TAB_W, VB41_TAB_H, function() {\n              return selectCategory(catName, false, true)\n            });\n            categoryTabs.push({\n              button: btn,\n              "_c1081": catName,\n              "_c1562": null,\n              "_c2604": "vb44:init",\n              "_vbOn": p41[i][1],\n              "_vbOff": p41[i][0],\n              "_vbPng": true,\n              w: VB41_TAB_W,\n              h: VB41_TAB_H\n            })\n          }\n          if (ok41 && categoryTabs.length === 6) { vb41PngMode = true; vb35TabsMode = "png" } else categoryTabs.length = 0\n        }\n      }\n    } catch (_) {\n      vb41PngMode = false;\n      categoryTabs.length = 0\n    }\n    if (!vb41PngMode) try {\n      // VB v38 (repli si les PNG v44 manquent) : onglets colores en cartes (widget des cartes de la grille)')

rep('        const isOn = tab._c1081 == catName;\n        let assetKey, assetPath = null;\n        if (tab._vbCard) {', '        const isOn = tab._c1081 == catName;\n        let assetKey, assetPath = null;\n        if (tab._vbPng) {\n          // VB v44 : onglet en image PNG -> image "_on" (plus claire + contour dore) quand il est actif\n          assetKey = "vb44:" + (isOn ? "on" : "off") + ":" + i;\n          if (tab._c2604 != assetKey) {\n            tab._c2604 = assetKey;\n            try { tab.button._c1563(isOn ? tab._vbOn : tab._vbOff, tab.w || 100, tab.h || 40) } catch (_) {}\n          }\n          continue\n        }\n        if (tab._vbCard) {')

rep('    const VB40_SEARCH_SCALE = 0.42;\n    var vbHeader = null;\n    try {\n      vbHeader = new _c1082({\n        "_c1101": a0\n      }, 0, -180, "Velocity Brawl", .55);\n      try { vbHeader._c1084(0xFFFFE14D) } catch (_) {}\n    } catch (_) { vbHeader = null }\n    try {\n      self._c2564 = new _c1564({\n        "_c1101": a0\n      }, 0, 0, "⌕ Recherche", "", 0, function() {\n        return vbSearchCardClick()\n      });\n      self._c2564._c1090(VB40_SEARCH_SCALE, VB40_SEARCH_SCALE);\n      self._c2564._c1059(300, -206);\n      try { self._c2564.title._c1084(0xFF5CC8FF) } catch (_) {}\n    } catch (_) { self._c2564 = null; }\n    selectCategory("All Mods", true, true);', '    const VB40_SEARCH_SCALE = 0.42;\n    const VB41_SEARCH_X = 322, VB41_SEARCH_Y = -206, VB41_SEARCH_W = 42, VB41_SEARCH_H = 44;\n    var vbHeader = null;\n    try {\n      vbHeader = new _c1082({\n        "_c1101": a0\n      }, 0, -180, "Velocity Brawl", .55);\n      try { vbHeader._c1084(0xFFFFE14D) } catch (_) {}\n    } catch (_) { vbHeader = null }\n    // ===== VB v44 : bouton Recherche = image PNG loupe (cle de base searchicon) + libelle "Recherche" a cote =====\n    var vbSearchIsPng = false;\n    var vbSearchTitle = null;\n    try {\n      let loupePath = null;\n      try { if (typeof globalThis.__VB_V44_PATH === "function") loupePath = globalThis.__VB_V44_PATH("searchicon") } catch (_) {}\n      if (loupePath) {\n        vbSearchTitle = new _c1082({\n          "_c1101": a0\n        }, 266, -206, "Recherche", .44);\n        try { vbSearchTitle._c1084(0xFF5CC8FF) } catch (_) {}\n        self._c2564 = new _c1561({\n          "_c1101": a0\n        }, loupePath, VB41_SEARCH_X, VB41_SEARCH_Y, VB41_SEARCH_W, VB41_SEARCH_H, function() {\n          return vbSearchCardClick()\n        });\n        self._c2564._vbPng = true;\n        vbSearchIsPng = true\n      } else {\n        self._c2564 = new _c1564({\n          "_c1101": a0\n        }, 0, 0, "⌕ Recherche", "", 0, function() {\n          return vbSearchCardClick()\n        });\n        self._c2564._c1090(VB40_SEARCH_SCALE, VB40_SEARCH_SCALE);\n        self._c2564._c1059(300, -206);\n        try { self._c2564.title._c1084(0xFF5CC8FF) } catch (_) {}\n      }\n    } catch (_) { self._c2564 = null; }\n    selectCategory("All Mods", true, true);')

rep('    function vbSetSearchCard(txt, col) {\n      try {\n        if (!self._c2564) return;\n        if (self._c2564.title && typeof self._c2564.title._c1086 === "function") self._c2564.title._c1086(txt);\n        if (self._c2564.title && typeof self._c2564.title._c1084 === "function") self._c2564.title._c1084(col)\n      } catch (_) {}\n    }', '    function vbSetSearchCard(txt, col) {\n      try {\n        // VB v44 : bouton loupe PNG -> le libelle "Recherche" a cote change (bleu hors recherche, vert pendant)\n        if (vbSearchIsPng) {\n          if (vbSearchTitle && typeof vbSearchTitle._c1086 === "function") vbSearchTitle._c1086(String(txt).replace("⌕ ", "").replace("⌕", ""));\n          if (vbSearchTitle && typeof vbSearchTitle._c1084 === "function") vbSearchTitle._c1084(col);\n          return\n        }\n        if (!self._c2564) return;\n        if (self._c2564.title && typeof self._c2564.title._c1086 === "function") self._c2564.title._c1086(txt);\n        if (self._c2564.title && typeof self._c2564.title._c1084 === "function") self._c2564.title._c1084(col)\n      } catch (_) {}\n    }')

rep('      var pad = { keys: [], label: null, field: null, back: null };', '      var pad = { keys: [], label: null, field: null, back: null, backLabel: null };')

rep('      try {\n        pad.back = new _c1564({\n          "_c1101": a0\n        }, 0, 0, "← Retour", "", 0, function() {\n          return vbSearchExit()\n        });\n        pad.back._c1090(VB40_SEARCH_SCALE, VB40_SEARCH_SCALE);\n        pad.back._c1059(-336, -206);\n        try { pad.back.title._c1084(0xFFFFB24D) } catch (_) {}\n        vbSetVis(pad.back, false)\n      } catch (_) { pad.back = null }', '      try {\n        let backPath = null;\n        try { if (typeof globalThis.__VB_V44_PATH === "function") backPath = globalThis.__VB_V44_PATH("backbutton") } catch (_) {}\n        if (backPath) {\n          // VB v44 : bouton retour = image PNG fleche (cle de base backbutton) + libelle "Retour"\n          pad.back = new _c1561({\n            "_c1101": a0\n          }, backPath, -358, -206, 38, 40, function() {\n            return vbSearchExit()\n          });\n          pad.back._vbPng = true;\n          pad.backLabel = new _c1082({\n            "_c1101": a0\n          }, -300, -206, "", .44);\n          try { pad.backLabel._c1084(0xFFFFB24D) } catch (_) {}\n        } else {\n          pad.back = new _c1564({\n            "_c1101": a0\n          }, 0, 0, "← Retour", "", 0, function() {\n            return vbSearchExit()\n          });\n          pad.back._c1090(VB40_SEARCH_SCALE, VB40_SEARCH_SCALE);\n          pad.back._c1059(-336, -206);\n          try { pad.back.title._c1084(0xFFFFB24D) } catch (_) {}\n        }\n        vbSetVis(pad.back, false)\n      } catch (_) { pad.back = null }')

rep('      if (pad.back) vbSetVis(pad.back, true);\n      if (pad.field) vbSetVis(pad.field, true);', '      if (pad.back) vbSetVis(pad.back, true);\n      if (pad.backLabel) { try { pad.backLabel._c1086("Retour") } catch (_) {} }\n      if (pad.field) vbSetVis(pad.field, true);')

rep('        if (vbSearchPad.back) vbSetVis(vbSearchPad.back, false)\n      }', '        if (vbSearchPad.back) vbSetVis(vbSearchPad.back, false);\n        if (vbSearchPad.backLabel) { try { vbSearchPad.backLabel._c1086("") } catch (_) {} }\n      }')

rep('          card: self._c2564,\n          pad: vbSearchPad,\n          header: vbHeader,\n          labelText: vbSearchLabelText(),\n          headerText: vbHeaderText()', '          card: self._c2564,\n          pad: vbSearchPad,\n          header: vbHeader,\n          isPng: !!vbSearchIsPng,\n          title: vbSearchTitle,\n          titleText: vbSearchTitle ? String(vbSearchTitle.text || "") : "",\n          backLabel: vbSearchPad ? vbSearchPad.backLabel : null,\n          backLabelText: (vbSearchPad && vbSearchPad.backLabel) ? String(vbSearchPad.backLabel.text || "") : "",\n          labelText: vbSearchLabelText(),\n          headerText: vbHeaderText()')


# ---------- 8a. v44 : PREP avant les onglets + ligne de diagnostic a l ecran ----------
rep('    let vb41PngMode = false;\n    try {\n      if (typeof globalThis.__VB_V44_PATHS === "function") {',
    '    let vb41PngMode = false;\n    try { if (typeof globalThis.__VB_V44_PREP === "function") globalThis.__VB_V44_PREP() } catch (_) {}\n    try {\n      if (typeof globalThis.__VB_V44_PATHS === "function") {')
rep('    } catch (_) { self._c2564 = null; }\n    selectCategory("All Mods", true, true);',
    '    } catch (_) { self._c2564 = null; }\n    // ===== VB v44 : ligne de diagnostic a l ecran (visible sur capture, sous l en-tete) =====\n    var vbDiagLabel = null;\n    try {\n      if (typeof globalThis.__VB_V44_DIAGSTR === "function") {\n        vbDiagLabel = new _c1082({\n          "_c1101": a0\n        }, 0, -166, globalThis.__VB_V44_DIAGSTR(), .3);\n        try { vbDiagLabel._c1084(0xFFAAF0FF) } catch (_) {}\n      }\n    } catch (_) { vbDiagLabel = null }\n    selectCategory("All Mods", true, true);')

# ---------- 8b. moteur v36 ----------
mark = "// ===== Velocity Brawl v30 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v30 introuvable")
head = js[:i] + norm(r"""// ===== VB v37 : images des onglets colores (extraction autonome + verification fiable) =====
(function () {
  var TAB_FILES = ["tab_all", "tab_allenabled", "tab_combat", "tab_combatenabled", "tab_battle", "tab_battleenabled",
    "tab_visual", "tab_visualenabled", "tab_lobby", "tab_lobbyenabled", "tab_misc", "tab_miscenabled"];
  globalThis.__VB_TAB_FILES = TAB_FILES;
  globalThis.__VB_SAVE_BASES = function () {
    var out = [];
    try {
      if (globalThis._c265 && typeof globalThis._c265._c258 === "string" && globalThis._c265._c258) out.push(globalThis._c265._c258);
    } catch (_) {}
    try {
      if (typeof Platform !== "undefined" && Platform && typeof Platform._c258 === "string" && Platform._c258 && out.indexOf(Platform._c258) < 0) out.push(Platform._c258);
    } catch (_) {}
    if (out.indexOf("/data/user/0/com.supercell.brawlstars") < 0) out.push("/data/user/0/com.supercell.brawlstars");
    return out;
  };
  // java.io.File = seule verification d existence fiable au runtime (File.exists() du runtime Frida n existe pas)
  globalThis.__VB_TAB_EXISTS = function (p) {
    try {
      if (typeof Java !== "undefined" && Java && Java.available) {
        var jf = Java.use("java.io.File").$new(p);
        if (jf.exists() && jf.isFile() && jf.length() > 100) return true;
      }
    } catch (_) {}
    try {
      if (typeof File !== "undefined" && typeof File === "function") {
        var f = new File(p, "r");
        if (f && typeof f.exists === "function") { var ok = !!f.exists(); try { f.close(); } catch (_) {} return ok; }
        try { f.close(); } catch (_) {}
      }
    } catch (_) {}
    try {
      if (typeof File !== "undefined" && typeof File.readAllBytes === "function") {
        var b = File.readAllBytes(p);
        if (b && b.byteLength > 100) return true;
      }
    } catch (_) {}
    return false;
  };
  globalThis.__VB_TABS_READY = function (base) {
    try {
      var bases = base ? [base] : globalThis.__VB_SAVE_BASES();
      for (var bi = 0; bi < bases.length; bi++) {
        var ok = true;
        for (var i = 0; i < TAB_FILES.length; i++) {
          if (!globalThis.__VB_TAB_EXISTS(bases[bi] + "/save/taleFiles/vb35/" + TAB_FILES[i] + ".png")) { ok = false; break; }
        }
        if (ok) return bases[bi];
      }
    } catch (_) {}
    return null;
  };
  // Copie assets/taleFiles/vb35/** -> <base>/save/taleFiles/vb35/** (meme methode Java que l extraction __taleBoot)
  globalThis.__VB_ENSURE_TABS = function () {
    try {
      var bases = globalThis.__VB_SAVE_BASES();
      var pending = [];
      for (var bi = 0; bi < bases.length; bi++) if (!globalThis.__VB_TABS_READY(bases[bi])) pending.push(bases[bi]);
      if (!pending.length) return true;
      if (typeof Java === "undefined" || !Java || !Java.available) return false;
      Java.perform(function () {
        try {
          var ctx = Java.use("android.app.ActivityThread").currentApplication().getApplicationContext();
          if (!ctx) return;
          var assets = ctx.getAssets();
          var JFile = Java.use("java.io.File");
          var FOS = Java.use("java.io.FileOutputStream");
          var BOS = Java.use("java.io.BufferedOutputStream");
          var buf = Java.array("byte", new Array(16384).fill(0));
          for (var pi = 0; pi < pending.length; pi++) {
            var dirPath = pending[pi] + "/save/taleFiles/vb35";
            var dir = JFile.$new(dirPath);
            if (!dir.exists()) dir.mkdirs();
            for (var i = 0; i < TAB_FILES.length; i++) {
              var dst = JFile.$new(dirPath + "/" + TAB_FILES[i] + ".png");
              if (dst.exists() && dst.length() > 100) continue;
              var ain = null, out = null, bout = null;
              try {
                ain = assets.open("taleFiles/vb35/" + TAB_FILES[i] + ".png");
                out = FOS.$new(dst);
                bout = BOS.$new(out, 16384);
                var n;
                while ((n = ain.read(buf)) > 0) bout.write(buf, 0, n);
                bout.flush(); bout.close(); ain.close();
              } catch (_) {
                try { if (bout) bout.close(); } catch (_) {}
                try { if (out) out.close(); } catch (_) {}
                try { if (ain) ain.close(); } catch (_) {}
              }
            }
          }
        } catch (_) {}
      });
      return !!globalThis.__VB_TABS_READY();
    } catch (_) { return false; }
  };
  // des le demarrage du mod (avant l ouverture du menu)
  try {
    if (typeof setImmediate === "function") setImmediate(function () { try { globalThis.__VB_ENSURE_TABS(); } catch (_) {} });
    else if (typeof setTimeout === "function") setTimeout(function () { try { globalThis.__VB_ENSURE_TABS(); } catch (_) {} }, 0);
  } catch (_) {}
})();
""")
head = head + norm(r"""// ===== VB v44 : images PNG du menu = images de BASE (allmodsbutton..., searchicon, backbutton) =====
// Constat v43 (telephone) : toujours les cartes -> le test d existence `new File(p, "r")` de la v43 a echoue
// (ou renvoye faux) pour les fichiers, donc repli. Le diagnostic v43 n etait lisible nulle part.
// v44 :
//   - garde l extracteur de la base qui re-ecrit tout au premier lancement (skip retire, sentinelle
//     .tale_extract_done_v44) et son declenchement au chargement (__taleRead) ;
//   - PREP synchrone juste avant de creer les onglets : pour chaque cle, chemin lu par TaleAssets._c1391(cle),
//     taille lue par Frida (File.readAllBytes, sans Java) et etat java.io.File (existe + taille), puis copie
//     directe synchrone assets/taleFiles/<hash>.png -> save/taleFiles/<hash>.png si la taille n est pas la bonne ;
//   - plus de test `new File(p,"r")` : un chemin est garde si le fichier est lisible (readAllBytes > 0 ou
//     java.io.File existe + taille > 0), sinon repli cartes v40 ;
//   - LIGNE DE DIAGNOSTIC A L ECRAN sous l en-tete : "VB44 J1 R1 K1 F16974 L16974 W0/0 Fapi1 e16974 <fin chemin>"
//     J=Java R=__taleRead K=cle lue F=taille Frida L=taille Java W=copies reussies/tentees Fapi=readAllBytes
//     e=taille attendue ; + Toast + vb44_diag.txt.
(function () {
  var INFO = {
    "allmodsbutton": ["20ec6fc4cc01ff64", 16974],
    "allmodsbuttonenabled": ["b2e590260bac6ac9", 15770],
    "backbutton": ["ddc064e826d7b67c", 5783],
    "battlebutton": ["6f20905e18c0be60", 13747],
    "battlebuttonenabled": ["5962a34474e82357", 13294],
    "combatbutton": ["af6b668db32289df", 19652],
    "combatbuttonenabled": ["86db5707503953f7", 19879],
    "lobbybutton": ["158d9c6d309b47c9", 16893],
    "lobbybuttonenabled": ["c4d2bed6648396a6", 17917],
    "miscbutton": ["b889d9de180e68f3", 16048],
    "miscbuttonenabled": ["5708b33f4fb5535f", 16980],
    "searchicon": ["e4839fc18cb54638", 6614],
    "visualbutton": ["c005a452380e8722", 16152],
    "visualbuttonenabled": ["5065a30c0a8da31e", 15383]
  };
  globalThis.__VB_V44_INFO = INFO;
  globalThis.__VB_V44_KEYS = Object.keys(INFO);
  var vb44PrepDone = false, vb44Wrote = 0, vb44Tried = 0;
  globalThis.__VB_V44_BASES = function () {
    try { if (typeof globalThis.__VB_SAVE_BASES === "function") return globalThis.__VB_SAVE_BASES(); } catch (_) {}
    return ["/data/user/0/com.supercell.brawlstars"]
  };
  // chemin officiel : table TaleAssets de la base (comme pour allmodsbutton / searchicon) ; repli : chemin fixe
  globalThis.__VB_V44_RAW = function (key) {
    try {
      var ta = globalThis.TaleAssets;
      if (ta && typeof ta._c1391 === "function") {
        var p = ta._c1391(key);
        if (typeof p === "string" && p) return p
      }
    } catch (_) {}
    return null
  };
  // chemin sans verification : table de la base, sinon chemin fixe (dossier ecrit par l extracteur de la base)
  globalThis.__VB_V44_PATH0 = function (key) {
    try {
      var info = INFO[key];
      if (!info) return null;
      var p = globalThis.__VB_V44_RAW(key);
      if (typeof p === "string" && p) return p;
      try { return globalThis.__VB_V44_BASES()[0] + "/save/taleFiles/" + info[0] + ".png" } catch (_) {}
      return null
    } catch (_) { return null }
  };
  function vb44Java() {
    try { if (typeof Java !== "undefined" && Java && Java.available) return Java } catch (_) {}
    return null
  }
  function vb44HasFileApi() {
    try { return (typeof File !== "undefined" && typeof File.readAllBytes === "function") } catch (_) {}
    return false
  }
  // taille lue par Frida (File.readAllBytes, synchrone, sans Java) ; -1 si absent ou erreur
  function vb44Fsize(p) {
    try {
      if (typeof File !== "undefined" && typeof File.readAllBytes === "function") {
        var b = File.readAllBytes(p);
        if (b) return b.byteLength
      }
    } catch (_) {}
    return -1
  }
  // etat java.io.File (existe + taille)
  function vb44Jinfo(p, J) {
    var r = { ex: false, len: -1 };
    try {
      var jf = J.use("java.io.File").$new(p);
      r.ex = !!jf.exists();
      if (r.ex) r.len = jf.length()
    } catch (_) {}
    return r
  }
  // copie synchrone directe assets/taleFiles/<hash>.png -> <chemin> (ecrase) ; -1 si echec
  function vb44Copy(key, path, J) {
    var ain = null, bout = null;
    try {
      var ctx = J.use("android.app.ActivityThread").currentApplication().getApplicationContext();
      if (!ctx) return -1;
      var assets = ctx.getAssets();
      ain = assets.open("taleFiles/" + INFO[key][0] + ".png");
      var FOS = J.use("java.io.FileOutputStream");
      bout = FOS.$new(J.use("java.io.File").$new(path));
      var buf = J.array("byte", new Array(16384).fill(0));
      var n = 0, total = 0;
      while ((n = ain.read(buf)) > 0) { bout.write(buf, 0, n); total += n }
      bout.flush(); bout.close(); ain.close();
      vb44Wrote++;
      return total
    } catch (_) {
      try { if (bout) bout.close() } catch (_) {}
      try { if (ain) ain.close() } catch (_) {}
      return -1
    }
  }
  // PREP : verifie les 14 fichiers (taille attendue) et les ecrit depuis l APK si besoin ; puis rapport
  globalThis.__VB_V44_PREP = function () {
    if (vb44PrepDone) return;
    vb44PrepDone = true;
    var J = vb44Java();
    try {
      var ks = globalThis.__VB_V44_KEYS;
      for (var i = 0; i < ks.length; i++) {
        var k = ks[i], info = INFO[k];
        var p = globalThis.__VB_V44_PATH0(k);
        if (!p) continue;
        var sz = vb44Fsize(p);
        var ji = J ? vb44Jinfo(p, J) : { ex: false, len: -1 };
        var good = (sz === info[1]) || (ji.ex && ji.len === info[1]);
        if (!good && J) {
          vb44Tried++;
          var w = vb44Copy(k, p, J);
          if (w > 0) vb44Wrote++
        }
      }
    } catch (_) {}
    try { globalThis.__VB_V44_REPORT("prep") } catch (_) {}
  };
  // chemin utilisable pour un bouton image : fichier lisible (taille exacte ou ancienne image), sinon null -> cartes
  globalThis.__VB_V44_PATH = function (key) {
    try {
      var info = INFO[key];
      if (!info) return null;
      var p = globalThis.__VB_V44_PATH0(key);
      if (!p) return null;
      if (vb44HasFileApi()) {
        var sz = vb44Fsize(p);
        if (sz > 0) return p;
        var J = vb44Java();
        if (J) {
          var ji = vb44Jinfo(p, J);
          if (ji.ex && ji.len > 0) return p
        }
        return null
      }
      // File.readAllBytes indisponible : on ne peut pas verifier -> on tente le chemin (widget dans try/catch)
      return p
    } catch (_) { return null }
  };
  globalThis.__VB_V44_PATHS = function () {
    try {
      var defs = [
        ["allmodsbutton", "allmodsbuttonenabled"],
        ["combatbutton", "combatbuttonenabled"],
        ["battlebutton", "battlebuttonenabled"],
        ["visualbutton", "visualbuttonenabled"],
        ["lobbybutton", "lobbybuttonenabled"],
        ["miscbutton", "miscbuttonenabled"]
      ];
      var out = [];
      for (var i = 0; i < defs.length; i++) {
        var off = globalThis.__VB_V44_PATH(defs[i][0]);
        var on = globalThis.__VB_V44_PATH(defs[i][1]);
        if (!off || !on) return null;
        out.push([off, on])
      }
      return out
    } catch (_) { return null }
  };
  // diagnostic court affiche dans le menu (ligne sous l en-tete)
  globalThis.__VB_V44_DIAGSTR = function () {
    try {
      var k = "allmodsbutton", info = INFO[k], p = globalThis.__VB_V44_PATH0(k);
      var J = vb44Java();
      var sz = vb44Fsize(p);
      var ji = J ? vb44Jinfo(p, J) : { ex: false, len: -1 };
      var okPath = (typeof p === "string" && p.slice(-20) === info[0] + ".png") ? 1 : 0;
      var tail = (typeof p === "string") ? p.slice(-12) : "null";
      return "VB44 J" + (J ? 1 : 0) + " R" + (typeof globalThis.__taleRead === "function" ? 1 : 0) + " K" + okPath +
        " F" + sz + " L" + (ji.ex ? ji.len : "x") + " W" + vb44Wrote + "/" + vb44Tried +
        " Fapi" + (vb44HasFileApi() ? 1 : 0) + " e" + info[1] + " " + tail
    } catch (_) { return "VB44 err" }
  };
  // rapport complet : vb44_diag.txt (dossier externe + Download) et Toast avec la ligne courte
  globalThis.__VB_V44_REPORT = function (tag) {
    try {
      var J = vb44Java();
      if (!J) return false;
      var ctx = J.use("android.app.ActivityThread").currentApplication().getApplicationContext();
      if (!ctx) return false;
      var ks = globalThis.__VB_V44_KEYS, lines = [], i;
      lines.push("vb44 " + (tag || "") + " t=" + Date.now());
      lines.push(globalThis.__VB_V44_DIAGSTR());
      lines.push("bases=" + globalThis.__VB_V44_BASES().join(",") + " taleRead=" + (typeof globalThis.__taleRead === "function"));
      for (i = 0; i < ks.length; i++) {
        var k = ks[i], info = INFO[k], p = null, sz = -1, ji = { ex: false, len: -1 };
        try { p = globalThis.__VB_V44_PATH0(k) } catch (_) {}
        try { sz = vb44Fsize(p) } catch (_) {}
        try { ji = vb44Jinfo(p, J) } catch (_) {}
        lines.push(k + " " + (p || "null") + " F=" + sz + " ex=" + ji.ex + " L=" + ji.len + " want=" + info[1])
      }
      var txt = lines.join("\n") + "\n";
      var bytes = null, extDir = null;
      try { bytes = J.use("java.lang.String").$new(txt).getBytes("UTF-8") } catch (_) {}
      try { var ext0 = ctx.getExternalFilesDir(null); if (ext0) extDir = ext0.getAbsolutePath() } catch (_) {}
      var targets = [];
      if (extDir) targets.push(extDir + "/vb44_diag.txt");
      targets.push("/sdcard/Download/vb44_diag.txt");
      targets.push("/storage/emulated/0/Download/vb44_diag.txt");
      for (i = 0; i < targets.length && bytes; i++) {
        try {
          var fos = J.use("java.io.FileOutputStream").$new(J.use("java.io.File").$new(targets[i]));
          fos.write(bytes); fos.flush(); fos.close()
        } catch (_) {}
      }
      try {
        var msg = globalThis.__VB_V44_DIAGSTR();
        var Toast = J.use("android.widget.Toast");
        var JStr = J.use("java.lang.String");
        J.scheduleOnMainThread(function () {
          try { Toast.makeText(ctx, JStr.$new(msg), 1).show() } catch (_) {}
        })
      } catch (_) {}
      return true
    } catch (_) { return false }
  };
  // declenche l extraction de la base (reecrit tous les assets, sentinelle .tale_extract_done_v44) ; rapport apres
  globalThis.__VB_V44_KICK = function () {
    var boot = function () { try { globalThis.__VB_V44_PREP() } catch (_) {} };
    try {
      if (typeof globalThis.__taleRead === "function") {
        Promise.resolve(globalThis.__taleRead("taleFiles/")).then(boot, boot);
        return
      }
    } catch (_) {}
    boot()
  };
  try { globalThis.__VB_V44_KICK() } catch (_) {}
})();""")
eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
out = head + eng
for bad in ["__VB_FARM", "vb_farm", "Auto Farm BRF", "Auto Move BRF"]:
    if bad in out:
        raise SystemExit("reference interdite restante: " + bad)
for bad in ['_obj_969["vb35_', "_obj_969.vb35_"]:
    if bad in out:
        raise SystemExit("cle vb35 encore enregistree dans TaleAssets: " + bad)
for need in ["__VB_SET_AUTODODGE", "__VB_AUTODODGE_PATH", "vb35TabPath", "legacyDefs", "tale_extract_done_v44", "__VB_ENSURE_TABS", "__VB_TAB_EXISTS", "__VB_SAVE_BASES", "closeTrade", "lastEnemyHp", "findCoverSpot", "vb_automove_lessons.json", "VB38_TAB_SCALE", "VB38_TAB_ACTIVE", "_vbCard", "solveLead", "BRAWLERS", "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared", "VB40_SEARCH_SCALE", "vbSearchEnter", "vbSearchExit", "vbSearchApply", "vbSearchCardClick", "vbRefreshFilter", "vbEnsureSearchPad", "vbHeader", "_vbSearch", "__VB_V44_PATHS", "__VB_V44_PATH", "__VB_V44_PATH0", "__VB_V44_RAW", "__VB_V44_PREP", "__VB_V44_DIAGSTR", "__VB_V44_REPORT", "__VB_V44_KICK", "_vbPng", "vb44:init", "searchicon", "backbutton", "tale_extract_done_v44", ".tale_extract_done_v44", "vbDiagLabel"]:
    assert need in out, ("marqueur v36 manquant", need)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(out)
print("OK ->", DST, len(out), "chars ; items:", len(menu_names) + 1, "; categories:", {c: list(CAT35.values()).count(c) for c in ("Combat", "Battle", "Visual", "Lobby", "Misc")}, "; assets:", len(asset_names))

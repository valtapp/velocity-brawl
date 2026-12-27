#!/usr/bin/env python3
# patch_autododge_v31.py : Velocity Brawl v31.
# Base v30 (build/libflint_v30.js) : moteur, config, flags inchanges.
#  - nouvelle grille du menu : en-tete "VELOCITY BRAWL v31", 9 onglets images (style Brawl Stars),
#    cartes image degradees (bleu = eteint, vert = actif) + pastille icone + titre + description ;
#  - categories : All Mods, Combat, Aim, Dodge, Move, Farm, Battle, Visual, Settings ;
#  - page Auto Dodge : 3 moteurs seulement (Anode + Velocity, Anode, Velocity) ;
#  - nouvelles pages Auto Move BRF (Move) et Auto Farm BRF (Farm), chacune avec son interrupteur,
#    son etat ACTIF / EN PAUSE / DESACTIVE et ses infos ;
#  - etat relu dans les vrais flags a chaque image (veilleur v30 conserve) ;
#  - images v31 ajoutees dans l'APK sous assets/taleFiles/vb31/ (extraites au 1er lancement).
import sys, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v30.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v31.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v31.js")
ASSETS = os.path.join(HERE, "v31_assets")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(t): return t.replace("\r\n", "\n").replace("\n", EOL)
def rep(a, b, n=1):
    global js
    a2, b2 = norm(a), norm(b)
    assert js.count(a2) == n, ("ANCHOR", js.count(a2), a[:90])
    js = js.replace(a2, b2)

# ---------- 0. categories et icones des fonctions ----------
CATEGORY = {
    # Combat
    "X-Ray": "Combat", "Kill Aura": "Combat", "Hold To Shoot": "Combat", "Hide Ulti Aiming": "Combat",
    "Hide Gadget": "Combat", "Cancel Gadget": "Combat", "Hank Mod": "Combat", "Kaze Mod": "Combat",
    "Shade Mod": "Combat", "Gray Mod": "Combat", "Nani Ulti Mod": "Combat", "Auto Chain Mortis": "Combat",
    "Brawl Ball Indicator": "Combat", "Leon Clone Highlight": "Combat", "Show Enemy Ammo": "Combat",
    # Aim
    "Aim Bot": "Aim", "Aim Lock": "Aim", "Auto Charge": "Aim", "Range Indicator": "Aim", "Tracer": "Aim",
    "Hitbox Shower": "Aim",
    # Dodge
    "Auto Dodge": "Dodge", "Assist Dodge": "Dodge",
    # Move
    "Auto Move BRF": "Move",
    # Farm
    "Auto Farm BRF": "Farm", "Auto Quests": "Farm",
    # Battle
    "Auto Draft": "Battle", "Auto Goal": "Battle", "Auto Recall": "Battle", "Ghost Traps": "Battle",
    "Battle Loadout Inspector": "Battle", "Gadget Timer": "Battle", "Doug Revive Timer": "Battle",
    "Empty Pin": "Battle", "Anti Autoshoot": "Battle", "Anti Auto Super": "Battle", "Anti AFK": "Battle",
    "Always Show Chat": "Battle",
    # Visual
    "Unlock All Skins": "Visual", "Custom Background": "Visual", "Custom Music": "Visual", "Visual Brawltv": "Visual",
    "Animation Changer": "Visual", "No Camera Shake": "Visual", "Battle Card Mod": "Visual", "Name Changer": "Visual",
    "Static Background": "Visual", "Character Outline": "Visual", "Chromatic Name": "Visual", "Font Changer": "Visual",
    "Lobby Particles": "Visual", "Theme Changer": "Visual", "Show Future Events": "Visual", "Unlock Skin Pins": "Visual",
    "See Selected Brawlers": "Visual",
    # Settings
    "Streamer Mode": "Settings", "Custom Tag": "Settings", "Vsync Bypass": "Settings", "Spectate With Tag": "Settings",
    "Spectate As Brawltv": "Settings", "Show Battle Server IP": "Settings", "Show Ping": "Settings",
    "Battle Server Changer": "Settings", "Auto Play Again": "Settings", "Url Menu": "Settings", "Set FPS": "Settings",
    "Hide Battling Status": "Settings", "Open Player by Tag": "Settings", "Chat Spam": "Settings",
    "Invite By Tag": "Settings", "Status Changer": "Settings", "Save Rewards": "Settings", "Fast Reward Opening": "Settings",
}
ICON_OF = {
    "X-Ray": "eye", "Aim Bot": "crosshair", "Auto Dodge": "dodge", "Auto Quests": "list", "Auto Draft": "cards",
    "Streamer Mode": "eyeslash", "Auto Goal": "ball", "Custom Tag": "tag", "Auto Charge": "bolt", "Auto Recall": "loop",
    "Tracer": "wind", "Ghost Traps": "ghost", "Hitbox Shower": "box", "Kill Aura": "skull", "Hold To Shoot": "bullet",
    "Assist Dodge": "shield", "Battle Loadout Inspector": "list", "Range Indicator": "gauge", "Unlock Skin Pins": "pin",
    "Auto Chain Mortis": "hat", "Save Rewards": "gift", "Brawl Ball Indicator": "ball", "Unlock All Skins": "shirt",
    "Custom Background": "image", "Lobby Particles": "star", "Theme Changer": "calendar", "Custom Music": "note",
    "Vsync Bypass": "gauge", "Spectate With Tag": "search", "Gadget Timer": "clock", "Show Enemy Ammo": "bullet",
    "Hank Mod": "balloon", "Aim Lock": "crosshair", "Kaze Mod": "wind", "Shade Mod": "ghost", "Gray Mod": "loop",
    "Show Future Events": "calendar", "Doug Revive Timer": "clock", "Hide Ulti Aiming": "eyeslash", "Hide Gadget": "eyeslash",
    "Cancel Gadget": "slash", "Empty Pin": "pin", "See Selected Brawlers": "eye", "Leon Clone Highlight": "cards",
    "Spectate As Brawltv": "tv", "Show Battle Server IP": "server", "Show Ping": "signal", "Open Player by Tag": "search",
    "Visual Brawltv": "tv", "Animation Changer": "film", "No Camera Shake": "camera", "Battle Server Changer": "server",
    "Battle Card Mod": "cards", "Name Changer": "pencil", "Anti Autoshoot": "slash", "Anti Auto Super": "slash",
    "Chat Spam": "chat", "Anti AFK": "clock", "Invite By Tag": "tag", "Static Background": "image",
    "Fast Reward Opening": "gift", "Auto Play Again": "loop", "Url Menu": "globe", "Nani Ulti Mod": "star",
    "Set FPS": "gauge", "Character Outline": "frame", "Chromatic Name": "rainbow", "Hide Battling Status": "eyeslash",
    "Always Show Chat": "chat", "Font Changer": "font", "Status Changer": "chat",
    "Auto Move BRF": "boot", "Auto Farm BRF": "coin",
}
asset_names = sorted(f[:-4] for f in os.listdir(ASSETS) if f.lower().endswith(".png"))
assert any(n.startswith("tab_all") for n in asset_names) and "header" in asset_names, "assets v31 manquants"

# ---------- 1. recategorisation des fonctions (ModMenuItems) ----------
name_obj = {}
items = {}
for m in re.finditer(r'^  (_obj_\d+)\.(name|category) = "([^"]*)";[ \t]*$', js, re.M):
    items.setdefault(m.group(1), {})[m.group(2)] = m.group(3)
i0 = js.index(norm("  _obj_3087.push("))
i1 = js.index(";", i0)
push_ids = re.findall(r"_obj_\d+", js[i0:i1])
base_names = []
for oid in push_ids:
    d = items.get(oid, {})
    if "name" in d and "category" in d:
        base_names.append(d["name"])
        assert d["name"] in CATEGORY, ("item sans categorie v31", d["name"])
        rep('  %s.category = "%s";' % (oid, d["category"]), '  %s.category = "%s";' % (oid, CATEGORY[d["name"]]))
assert len(base_names) >= 60, ("items trouves", len(base_names))
rep('    name: "Auto Move BRF", category: "Combat",', '    name: "Auto Move BRF", category: "Move",')
rep('    name: "Auto Farm BRF", category: "Combat",', '    name: "Auto Farm BRF", category: "Farm",')
for nm in CATEGORY:
    assert nm in base_names or nm in ("Auto Move BRF", "Auto Farm BRF"), ("categorie pour un item absent", nm)

# ---------- 2. extraction des assets : nouveau sentinelle (les images vb31 seront copiees) ----------
rep('var SENTINEL = DEST_DIR + "/.tale_extract_done";',
    'var SENTINEL = DEST_DIR + "/.tale_extract_done_v31";')

# ---------- 3. helpers v31 + nouvelle grille ----------
v31_js = r'''  // ===== VB v31 : icones, categories et habillage de l'interface =====
  (function () {
    var DIR = "/data/user/0/com.supercell.brawlstars/save/taleFiles/vb31/";
    var img = function (name) {
      try {
        if (typeof Platform !== "undefined" && Platform && Platform._c258) return Platform._c258 + "/save/taleFiles/vb31/" + name + ".png";
      } catch (_) {}
      return DIR + name + ".png";
    };
    var ASSETS = __VB31_ASSETS__;
    try {
      if (typeof _obj_969 !== "undefined" && _obj_969) {
        for (var i = 0; i < ASSETS.length; i++) _obj_969["vb31_" + ASSETS[i]] = img(ASSETS[i]);
      }
    } catch (_) {}
    var CATS = ["All Mods", "Combat", "Aim", "Dodge", "Move", "Farm", "Battle", "Visual", "Settings"];
    var TABKEY = { "All Mods": "all", "Combat": "combat", "Aim": "aim", "Dodge": "dodge", "Move": "move", "Farm": "farm", "Battle": "battle", "Visual": "visual", "Settings": "settings" };
    var CATICON = { "All Mods": "triple", "Combat": "sword", "Aim": "crosshair", "Dodge": "dodge", "Move": "boot", "Farm": "coin", "Battle": "shield", "Visual": "eye", "Settings": "gear" };
    var ICONOF = __VB31_ICONS__;
    var wrap = function (s, n) {
      var words = String(s == null ? "" : s).split(/\s+/);
      var lines = [], cur = "";
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (!w) continue;
        if (!cur) cur = w;
        else if ((cur + " " + w).length <= n) cur += " " + w;
        else { lines.push(cur); cur = w; }
      }
      if (cur) lines.push(cur);
      if (lines.length > 2) {
        lines = lines.slice(0, 2);
        if (lines[1].length > n - 3) lines[1] = lines[1].slice(0, Math.max(1, n - 3));
        lines[1] = lines[1] + "...";
      }
      return lines.join("\n");
    };
    var openPage = function (kind, title, mod) {
      mod = mod || (typeof ModMenuUI !== "undefined" && ModMenuUI && ModMenuUI._c1339);
      if (!mod || typeof vr_193 === "undefined") return null;
      globalThis.__VB_V31_KIND = kind;
      globalThis.__VB_V31_TITLE = title;
      try {
        return vr_193._c1947(mod._c2561, function () { return mod._c2574(); });
      } finally {
        globalThis.__VB_V31_KIND = null;
        globalThis.__VB_V31_TITLE = null;
      }
    };
    globalThis.__VB_V31 = { dir: DIR, img: img, assets: ASSETS, cats: CATS, tabKey: TABKEY, catIcon: CATICON, iconOf: ICONOF, wrap: wrap };
    globalThis.__VB_V31_OPEN = openPage;
  })();

  function fn_createModMenuCategories_0x701b4735ba90(a0) {
    const self = this;
    const V31 = globalThis.__VB_V31 || {};
    const vbImg = V31.img || function (n) { return "/data/user/0/com.supercell.brawlstars/save/taleFiles/vb31/" + n + ".png"; };
    const vbWrap = V31.wrap || function (s) { return String(s == null ? "" : s); };
    const vbTabKey = V31.tabKey || { "All Mods": "all", "Combat": "combat", "Aim": "aim", "Dodge": "dodge", "Move": "move", "Farm": "farm", "Battle": "battle", "Visual": "visual", "Settings": "settings" };
    const vbCatIcon = V31.catIcon || {};
    const vbIconOf = V31.iconOf || {};
    if (self._c2600) {
      try {
        self._c2600._c1319()
      } catch (_) {}
      self._c2600 = null
    }
    self._c2566 = null;
    self._c2561 = a0;
    const scrollView = new _c1119(800, 370, 1);
    scrollView._c1453(4);
    scrollView._c1059(-420, -174);
    NativeAPI._c255._c1060._c1062(a0, scrollView.ptr);
    self._c2562 = scrollView;
    // VB v31 : grille de cartes image (150 x 70), 5 colonnes, pas de 78 px
    const colX = [9, 167, 325, 483, 641];
    const CARD_W = 150;
    const CARD_H = 70;
    const ROW_STEP = 78;
    const TOP_Y = 10;
    self._c2601 = [];

    // VB v31 : bandeau d'en-tete + bouton recherche
    try {
      const headerBtn = new _c1561({
        "_c1101": a0
      }, vbImg("header"), -358, -242, 680, 30, function() {});
      self._c2607 = headerBtn;
      self._c2601.push(function() {});
    } catch (_) {}

    function vbRealState(itemDef) {
      let active = false;
      try {
        if (itemDef._c1201) active = !!itemDef._c1201()
      } catch (_) {}
      return active;
    }

    function materializeCard(entry) {
      if (entry._c2602) return entry._c2602;
      const itemDef = entry.itemDef;
      const getEnabled = itemDef._c1201;
      const onToggle = itemDef._c1131;
      const iconName = vbIconOf[itemDef.name] || vbCatIcon[entry.category] || "star";
      const bgOff = vbImg("card_" + entry.catKey + "_off");
      const bgOn = vbImg("card_" + entry.catKey + "_on");
      const activate = function(btnArg) {
        const subPage = self._c1745()[itemDef.name];
        if (subPage) {
          self._c1744(subPage);
          return
        }
        try {
          if (onToggle) onToggle(btnArg)
        } catch (_) {}
        self._c1357();
        syncAllCards();
        try { if (typeof vr_188 === "function") vr_188(); } catch (_) {}
      };
      // VB v31 : carte = bouton image (fond degrade bleu/vert) + titre + description + pastille icone
      let card = null;
      let titleTxt = null;
      let descTxt = null;
      let iconBtn = null;
      let lastState = null;
      try {
        card = new _c1561({ "_c1099": scrollView }, bgOff, colX[0], TOP_Y, CARD_W, CARD_H, activate);
        try { if (card._c1059) card._c1059(colX[0], TOP_Y); } catch (_) {}
        try { titleTxt = new _c1082({ "_c1101": card.button.ptr }, -64, -22, vbWrap(entry.title, 13), 0.30); } catch (_) {}
        try { descTxt = new Text({ "_c1101": card.button.ptr }, -64, 2, vbWrap(entry.desc, 23), 0.205); } catch (_) {}
        try { iconBtn = new _c1561({ "_c1101": card.button.ptr }, vbImg("ic_" + iconName), 33, -32, 34, 34, activate); } catch (_) {}
      } catch (_) {}
      const syncState = function() {
        if (!card) return;
        const active = vbRealState(itemDef);
        const st = active ? "on" : "off";
        if (st !== lastState) {
          lastState = st;
          try { card._c1563(active ? bgOn : bgOff, CARD_W, CARD_H); } catch (_) {}
        }
      };
      if (card) {
        syncState();
        self._c2601.push(syncState);
      }
      entry._c2602 = card;
      entry._c2609 = iconBtn;
      entry._c2610 = titleTxt;
      entry._c2611 = descTxt;
      return card
    }
    const INITIAL_VISIBLE_CARDS = 5;
    const entries = ModMenuItems.map(function(itemDef, idx) {
      const title = translateName(itemDef.name);
      const desc = translateDesc(itemDef.description);
      const category = itemDef.category;
      const entry = {
        itemDef: itemDef,
        category: category,
        catKey: vbTabKey[category] || "all",
        icon: vbIconOf[itemDef.name] || vbCatIcon[category] || "star",
        title: title,
        desc: desc,
        titleLower: (title || "").toLowerCase(),
        descLower: (desc || "").toLowerCase(),
        gridIndex: -1,
        visible: false,
        "_c2602": null
      };
      if (idx < INITIAL_VISIBLE_CARDS) {
        materializeCard(entry)
      }
      return entry
    });
    const bottomSpacer = new Text({
      "_c1099": scrollView
    }, colX[0], 45, " ", .5);
    const categoryTabs = [];
    let activeCategory = "All Mods";
    let activePredicate = function() {
      return true
    };
    const langSuffix = self._c2603();

    // ===== VB v29 : relire l'etat reel de chaque fonction et redessiner les cartes =====
    const syncAllCards = function() {
      for (let i = 0; i < self._c2601.length; i++) {
        try { self._c2601[i](); } catch (_) {}
      }
    };

    function applyFilter(predicate, skipScrollReset, allowDeferred) {
      activePredicate = predicate;
      let visCount = 0;
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        let matched = false;
        try {
          matched = !!predicate(entry)
        } catch (_) {}
        entry.visible = matched;
        if (matched) {
          entry.gridIndex = visCount;
          if (!allowDeferred && !entry._c2602) {
            materializeCard(entry)
          }
          if (entry._c2602) {
            try {
              entry._c2602.ptr.add(8).writeU8(1)
            } catch (_) {}
            entry._c2602._c1059(colX[visCount % 5], TOP_Y + ROW_STEP * Math.floor(visCount / 5))
          }
          visCount++
        } else {
          entry.gridIndex = -1;
          if (entry._c2602) {
            try {
              entry._c2602.ptr.add(8).writeU8(0)
            } catch (_) {}
            entry._c2602._c1059(colX[0], TOP_Y)
          }
        }
      }
      try {
        bottomSpacer._c1059(colX[0], TOP_Y + ROW_STEP * Math.ceil(visCount / 5))
      } catch (_) {}
      if (!skipScrollReset) {
        try {
          scrollView._c1121()
        } catch (_) {}
      }
    }
    let nextStreamIdx = INITIAL_VISIBLE_CARDS;
    if (nextStreamIdx < entries.length && typeof FrameTicks !== "undefined") {
      const streamRemainingCards = function() {
        if (self._c2561 !== a0 || self._c2562 !== scrollView || !scrollView.ptr || scrollView.ptr.isNull()) {
          const rm = FrameTicks.indexOf(streamRemainingCards);
          if (rm !== -1) FrameTicks.splice(rm, 1);
          return
        }
        const endIdx = Math.min(entries.length, nextStreamIdx + 2);
        for (; nextStreamIdx < endIdx; nextStreamIdx++) {
          const entry = entries[nextStreamIdx];
          if (!entry._c2602) {
            const card = materializeCard(entry);
            try {
              if (card) card.ptr.add(8).writeU8(entry.visible ? 1 : 0)
            } catch (_) {}
            if (entry.visible && entry.gridIndex >= 0) {
              try { card._c1059(colX[entry.gridIndex % 5], TOP_Y + ROW_STEP * Math.floor(entry.gridIndex / 5)); } catch (_) {}
            } else {
              try { card._c1059(colX[0], TOP_Y); } catch (_) {}
            }
          }
        }
        if (nextStreamIdx >= entries.length) {
          const rm = FrameTicks.indexOf(streamRemainingCards);
          if (rm !== -1) FrameTicks.splice(rm, 1)
        }
      };
      FrameTicks.push(streamRemainingCards)
    }

    function selectCategory(catName, skipScrollReset, allowDeferred) {
      activeCategory = catName;
      applyFilter(function(entry) {
        return catName === "All Mods" || entry.category === catName
      }, skipScrollReset, !!allowDeferred);
      for (let i = 0; i < categoryTabs.length; i++) {
        const tab = categoryTabs[i];
        const isOn = tab._c1081 == catName;
        const assetKey = "tab_" + tab._c1562 + (isOn ? "_on" : "");
        if (tab._c2604 != assetKey) {
          tab._c2604 = assetKey;
          try {
            tab.button._c1563(vbImg(assetKey), 74, 24)
          } catch (_) {}
        }
      }
    }

    function applySearchQuery(query) {
      const q = (query ? String(query) : "").trim().toLowerCase();
      applyFilter(function(entry) {
        if (!q) return true;
        return entry.titleLower.includes(q) || entry.descLower.includes(q)
      }, false, true)
    }
    // VB v31 : 9 onglets images (categorie + icone + libelle)
    const tabDefs = [
      ["All Mods", "all"],
      ["Combat", "combat"],
      ["Aim", "aim"],
      ["Dodge", "dodge"],
      ["Move", "move"],
      ["Farm", "farm"],
      ["Battle", "battle"],
      ["Visual", "visual"],
      ["Settings", "settings"]
    ];
    for (let i = 0; i < tabDefs.length; i++) {
      const [catName, key] = tabDefs[i];
      const posX = -358 + 80 * i;
      const btn = new _c1561({
        "_c1101": a0
      }, vbImg("tab_" + key + (catName === "All Mods" ? "_on" : "")), posX, -206, 74, 24, function() {
        return selectCategory(catName, false, true)
      });
      categoryTabs.push({
        button: btn,
        "_c1081": catName,
        "_c1562": key,
        "_c2604": "tab_" + key + (catName === "All Mods" ? "_on" : "")
      })
    }
    self._c2563 = categoryTabs;

    function setTabsVisible(vis) {
      for (let i = 0; i < categoryTabs.length; i++) {
        try {
          categoryTabs[i].button.ptr.add(8).writeU8(vis ? 1 : 0)
        } catch (_) {}
      }
    }

    function openSearchBar() {
      setTabsVisible(false);
      self._c2600 = new _c1560({
        "_c1101": a0
      }, 0, -210, "⌕  " + Locale.search, 24, -.3, function(q) {
        return applySearchQuery(q)
      });
      applySearchQuery("")
    }

    function closeSearchBar() {
      if (self._c2600) {
        try {
          self._c2600._c1319()
        } catch (_) {}
        try {
          self._c2600.ptr.add(8).writeU8(0)
        } catch (_) {}
        self._c2600 = null
      }
      setTabsVisible(true);
      selectCategory(activeCategory, false, true)
    }
    self._c2565 = closeSearchBar;
    self._c2564 = new _c1561({
      "_c1101": a0
    }, TaleAssets._c1391("searchicon"), 331, -240, 24, 24, function() {
      if (!self._c2600) openSearchBar();
      else closeSearchBar()
    });
    selectCategory("All Mods", true, true);
    // VB v29 : a chaque image, tant que la grille est ouverte, l'etat des cartes suit les vrais flags
    if (typeof FrameTicks !== "undefined") {
      const vbGridSync = function() {
        if (self._c2561 !== a0 || self._c2562 !== scrollView || !scrollView.ptr || scrollView.ptr.isNull()) {
          const ri = FrameTicks.indexOf(vbGridSync);
          if (ri !== -1) FrameTicks.splice(ri, 1);
          return;
        }
        if (!self._c2566) syncAllCards();
      };
      FrameTicks.push(vbGridSync);
    }
    // VB v29/v30/v31 : API exposee pour les tests (etat relu apres sortie / retour)
    self.__vbMenuV29 = {
      entries: entries,
      tabs: categoryTabs,
      syncAll: syncAllCards,
      applySearch: applySearchQuery,
      selectCategory: selectCategory,
      gridSync: typeof FrameTicks !== "undefined" ? FrameTicks[FrameTicks.length - 1] : null
    };
    self.__vbMenuV30 = self.__vbMenuV29;
    self.__vbMenuV31 = self.__vbMenuV29;
  }

'''
v31_js = v31_js.replace("__VB31_ASSETS__", "[" + ", ".join('"%s"' % n for n in asset_names) + "]")
v31_js = v31_js.replace("__VB31_ICONS__", "{ " + ", ".join('"%s": "%s"' % (k, v) for k, v in sorted(ICON_OF.items())) + " }")
gs = js.index(norm("  function fn_createModMenuCategories_0x701b4735ba90(a0) {"))
ge = js.index(norm("\n  function fn_b4733e460() {"), gs)
js = js[:gs] + norm(v31_js) + js[ge + len(EOL):]

# ---------- 4. titre de page dynamique (Auto Dodge / Auto Move BRF / Auto Farm BRF) ----------
rep('''          s6 = translateName("Auto Dodge");
          s0 = s0(s1, s2, -355, -222, 430, s6, 28);''',
    '''          s6 = (typeof globalThis.__VB_V31_TITLE === "string" && globalThis.__VB_V31_TITLE) ? globalThis.__VB_V31_TITLE : translateName("Auto Dodge");
          s0 = s0(s1, s2, -355, -222, 430, s6, 28);''')

# ---------- 5. pages v31 : Auto Dodge (3 moteurs) + Auto Move BRF + Auto Farm BRF ----------
new_page = r'''              // ===== VB v31 : pages Auto Dodge / Auto Move BRF / Auto Farm BRF (etat relu dans les vrais flags a chaque image) =====
              (function (vbC, vbX, vbH) {
                if (typeof vr_181 !== "function" || typeof vr_178 !== "function" || typeof _c1105 === "undefined" || typeof _c1107 === "undefined") return;
                var V = globalThis.__VB_V31 || {};
                var vbImg = V.img || function (n) { return "/data/user/0/com.supercell.brawlstars/save/taleFiles/vb31/" + n + ".png"; };
                var vbWrap = V.wrap || function (s) { return String(s == null ? "" : s); };
                var kind = globalThis.__VB_V31_KIND || "dodge";
                var vbCur = function () { var e = globalThis.__VB_ENGINE; return (e === "velocity" || e === "both") ? e : "anode"; };
                var vbFarmState = function () {
                  try {
                    var st = globalThis.__VB_FARM && globalThis.__VB_FARM.st;
                    if (!st || !st.running) return 0;
                    return st.paused ? 2 : 1;
                  } catch (_) { return 0; }
                };
                var C_OK = 0xFF5CE65C, C_WAIT = 0xFFFFB300, C_OFF = 0xFF9AA7BD, C_INFO = 0xFFB8C7E0;
                // texte colore (objet _c1082) : change de texte et de couleur a chaque rafraichissement
                var vbText = function (txt, x, y, size, color) {
                  try {
                    var t = vr_178(vbC, new _c1082(vbX, x, y, "", size / 50));
                    try { if (t._c1083) t._c1083(50); } catch (_) {}
                    try { if (t._c1084) t._c1084(color); } catch (_) {}
                    try { if (t._c1085) t._c1085(false); } catch (_) {}
                    try { if (t._c1086) t._c1086(String(txt)); } catch (_) {}
                    return function (nt, nc) {
                      try { if (t._c1086) t._c1086(String(nt)); } catch (_) {}
                      try { if (nc !== undefined && t._c1084) t._c1084(nc); } catch (_) {}
                    };
                  } catch (_) { return function () {}; }
                };
                var vbReal = function (r) {
                  if (r.kind === "eng") return r.key === vbCur();
                  if (r.kind === "move") return !!globalThis.__VB_AUTOMOVE;
                  return vbFarmState() === 1;
                };
                var vbStatus = function (r) {
                  if (r.kind === "farm") {
                    var fs = vbFarmState();
                    if (fs === 2) return { t: "EN PAUSE", c: C_WAIT };
                    if (fs === 1) return { t: "ACTIF", c: C_OK };
                    return { t: "DESACTIVE", c: C_OFF };
                  }
                  return vbReal(r) ? { t: "ACTIF", c: C_OK } : { t: "DESACTIVE", c: C_OFF };
                };
                var vbRows = [];
                var vbInfos = [];
                if (kind === "move") {
                  vbRows.push({ kind: "move", key: "move", icon: "ri_move", name: "Auto Move BRF", desc: "deplacement auto : ciblage, portee, recul" });
                  vbInfos = [
                    "Cible verrouillee 700 ms tant qu'elle reste valide",
                    "Portee selon le brawler : 80 % en longue portee, sinon 66 %",
                    "Tire si ligne de vue et cible a portee",
                    "Recule quand un ennemi est trop proche"
                  ];
                } else if (kind === "farm") {
                  vbRows.push({ kind: "farm", key: "farm", icon: "ri_farm", name: "Auto Farm BRF", desc: "farm auto : relance, limites, stats" });
                  vbInfos = [
                    "Relance automatique apres chaque partie",
                    "Se met en pause tout seul (EN PAUSE)",
                    "Le meme interrupteur arrete et relance le farm"
                  ];
                } else {
                  vbRows.push({ key: "both", icon: "ri_both", name: "Anode + Velocity", desc: "les deux moteurs d'esquive", kind: "eng" });
                  vbRows.push({ key: "anode", icon: "ri_anode", name: "Anode", desc: "esquive qui planifie avec les murs", kind: "eng" });
                  vbRows.push({ key: "velocity", icon: "ri_velocity", name: "Velocity", desc: "esquive rapide auto_dodge.js", kind: "eng" });
                  vbInfos = [
                    "Un seul moteur actif a la fois",
                    "Auto Move et Auto Farm ont leur propre page"
                  ];
                }
                var vbSw = [];
                var vbRefresh = function () {
                  for (var i = 0; i < vbSw.length; i++) {
                    var r = vbSw[i];
                    var on = vbReal(r);
                    try { r.orig.call(r.sw, on ? 0 : 1); } catch (_) {}
                    try {
                      var st = vbStatus(r);
                      r.stTxt(st.t, st.c);
                    } catch (_) {}
                  }
                };
                var step = (vbRows.length > 1) ? 108 : 84;
                for (var i = 0; i < vbRows.length; i++) {
                  (function (row, idx) {
                    var ry = 12 + step * idx;
                    try {
                      var ib = new _c1561(vbX, vbImg(row.icon), 26, ry - 6, 40, 40, function () {});
                      vr_178(vbC, ib);
                    } catch (_) {}
                    try { vr_181(vbC, vbX, 78, ry, 190, row.name, 22); } catch (_) {}
                    var stTxt = vbText("", 78, ry + 28, 15, C_OFF);
                    var dTxt = null;
                    try { dTxt = vr_181(vbC, vbX, 432, ry + 4, 340, vbWrap(row.desc, 34), 16); } catch (_) {}
                    try {
                      var w = Reflect.construct(_c1105, [vbX, 276, ry - 107, "", _c1107._c1111, 0, null, function (val) {
                        try {
                          if (vbC._c1075) return;
                          if (row.kind === "eng") {
                            if (typeof globalThis.__VB_SET_ENG === "function") globalThis.__VB_SET_ENG(row.key);
                          } else if (row.kind === "move") {
                            if (typeof globalThis.__VB_SET_AUTOMOVE === "function") globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE);
                          } else {
                            if (globalThis.__VB_FARM && typeof globalThis.__VB_FARM.toggle === "function") globalThis.__VB_FARM.toggle();
                          }
                          vbRefresh();
                          if (typeof vr_188 === "function") vr_188();
                        } catch (_) {}
                      }], _c1105);
                      w = vr_178(vbC, w);
                      try { if (w._c1090) w._c1090.call(w, .94, .94); } catch (_) {}
                      vbC._c1185.push(w);
                      var rec = { kind: row.kind, key: row.key, sw: w, stTxt: stTxt, orig: w._c1094 };
                      // v30/v31 : toute ecriture d'etat du widget (meme par du code compile) est remplacee par l'etat reel
                      w._c1094 = function (v) {
                        try { rec.orig.call(rec.sw, vbReal(rec) ? 0 : 1); } catch (_) {}
                      };
                      vbSw.push(rec);
                    } catch (_) {}
                  })(vbRows[i], i);
                }
                var infoY = 12 + step * vbRows.length + 10;
                for (var k = 0; k < vbInfos.length; k++) {
                  try { vr_181(vbC, vbX, 78, infoY + 30 * k, 640, "-  " + vbInfos[k], 15, false, C_INFO); } catch (_) {}
                }
                try {
                  if (vbH.__vbRefreshOld) { var oi = vbH._c1975.indexOf(vbH.__vbRefreshOld); if (oi >= 0) vbH._c1975.splice(oi, 1); }
                  vbH.__vbRefreshOld = vbRefresh;
                  vbH._c1975.push(vbRefresh);
                  vbH.__vbRefresh = vbRefresh;
                  globalThis.__VB_AD_REFRESH = vbRefresh;
                  vbRefresh();
                } catch (_) {}
              })(l0, l4, l18);'''
start = js.index(norm("// ===== VB v30 : page Auto Dodge"))
endmark = norm("})(l0, l4, l18);")
end = js.index(endmark, start) + len(endmark)
js = js[:start] + norm(new_page) + js[end:]

# ---------- 6. sous-pages : Auto Move BRF (Move) + Auto Farm BRF (Farm) ----------
rep('''  _obj_2724._c1745 = fn_b47356520;''',
    '''  _obj_2724._c1745 = function () {
    var vbMap = fn_b47356520.call(this);
    try {
      if (typeof globalThis.__VB_V31_OPEN === "function") {
        vbMap["Auto Move BRF"] = function () { return globalThis.__VB_V31_OPEN("move", "Auto Move BRF"); };
        vbMap["Auto Farm BRF"] = function () { return globalThis.__VB_V31_OPEN("farm", "Auto Farm BRF"); };
      }
    } catch (_) {}
    return vbMap;
  };''')

# ---------- 7. moteur v31 ----------
mark = "// ===== Velocity Brawl v30 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v30 introuvable")
head = js[:i]
eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(head + eng)
print("OK ->", DST, len(head + eng), "chars ; items:", len(base_names), "; assets:", len(asset_names))

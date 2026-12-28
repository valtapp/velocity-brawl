var __VB_BRAIN = (function () {
  // v29 Auto Move (work_automove) : distance contre la portee ennemie + lecons par brawler + couvert/peek
  // + tir dans les buissons + score de cible continu + objectifs/retraite ameliores.
  var E = __VB_ENG, P = __VB_PLAN, D2R = E.D2R, R2D = E.R2D, TILE = 300;
  // ===== v3 : table des brawlers (portee px, vitesse px/s, classe) =====
  // Sources : table BRAWLERS de l'aimbot v26 (work_automove_v2, pour 20 brawlers) + valeurs de reference
  // Brawl Stars (1 tuile = 300 px) pour les autres. cls : tank (courte portee / shotgun), short (courte),
  // mid (tireur moyenne), long (sniper), thrower (lanceur avec zone). A confirmer en jeu.
  var BRAWLS = {
    piper: { r: 2900, s: 800, c: "long" }, belle: { r: 2900, s: 820, c: "long" }, mandy: { r: 2900, s: 770, c: "long" },
    angelo: { r: 2800, s: 820, c: "long" }, chuck: { r: 3000, s: 820, c: "long" },
    colt: { r: 2400, s: 820, c: "mid" }, brock: { r: 2400, s: 800, c: "mid" }, rico: { r: 2200, s: 820, c: "mid" },
    jessie: { r: 2300, s: 820, c: "mid" }, penny: { r: 2600, s: 820, c: "mid" }, nani: { r: 2300, s: 800, c: "mid" },
    bo: { r: 2300, s: 820, c: "mid" }, eightbit: { r: 2400, s: 640, c: "mid" }, ruffs: { r: 2300, s: 800, c: "mid" },
    byron: { r: 2400, s: 800, c: "mid" }, amber: { r: 2200, s: 820, c: "mid" }, crow: { r: 2000, s: 870, c: "mid" },
    leon: { r: 1700, s: 860, c: "mid" }, emz: { r: 1700, s: 800, c: "mid" }, gene: { r: 1900, s: 820, c: "mid" },
    tara: { r: 1700, s: 820, c: "mid" }, spike: { r: 1900, s: 820, c: "mid" }, poco: { r: 1900, s: 820, c: "mid" },
    surge: { r: 1900, s: 820, c: "mid" }, max: { r: 1800, s: 900, c: "mid" }, squeak: { r: 1900, s: 800, c: "mid" },
    lou: { r: 1800, s: 820, c: "mid" }, otis: { r: 1700, s: 820, c: "mid" }, carl: { r: 1700, s: 900, c: "mid" },
    stu: { r: 1700, s: 900, c: "short" }, maisie: { r: 1800, s: 820, c: "mid" }, meeple: { r: 1900, s: 800, c: "mid" },
    shelly: { r: 1500, s: 820, c: "short" }, nita: { r: 1100, s: 800, c: "short" }, gale: { r: 1200, s: 820, c: "short" },
    colette: { r: 1200, s: 820, c: "short" }, griff: { r: 1300, s: 820, c: "short" }, buzz: { r: 900, s: 860, c: "short" },
    cordelius: { r: 1200, s: 820, c: "short" }, buster: { r: 1300, s: 800, c: "short" },
    bull: { r: 1300, s: 770, c: "tank" }, primo: { r: 600, s: 770, c: "tank" }, elprimo: { r: 600, s: 770, c: "tank" },
    frank: { r: 700, s: 680, c: "tank" }, rosa: { r: 1100, s: 770, c: "tank" }, jacky: { r: 900, s: 770, c: "tank" },
    darryl: { r: 800, s: 770, c: "tank" }, edgar: { r: 600, s: 860, c: "tank" }, mortis: { r: 500, s: 920, c: "tank" },
    fang: { r: 1000, s: 860, c: "tank" }, mico: { r: 600, s: 860, c: "tank" }, bibi: { r: 900, s: 820, c: "tank" },
    kenji: { r: 800, s: 820, c: "tank" }, shade: { r: 700, s: 860, c: "tank" }, lily: { r: 900, s: 860, c: "tank" },
    sam: { r: 900, s: 800, c: "tank" }, draco: { r: 1000, s: 800, c: "tank" }, hank: { r: 1300, s: 680, c: "tank" },
    ash: { r: 1200, s: 770, c: "tank" }, clancy: { r: 1200, s: 770, c: "tank" },
    barley: { r: 1900, s: 770, c: "thrower" }, dynamike: { r: 1800, s: 800, c: "thrower" }, tick: { r: 1900, s: 800, c: "thrower" },
    grom: { r: 2100, s: 800, c: "thrower" }, sprout: { r: 1700, s: 770, c: "thrower" }, willow: { r: 1800, s: 800, c: "thrower" },
    larrylawrie: { r: 1900, s: 820, c: "thrower" }, larry: { r: 1900, s: 820, c: "thrower" }, juju: { r: 1800, s: 800, c: "thrower" }
  };
  // Poids de danger par type d'ennemi (le tank/shotgun courte portee pese le plus).
  var TYPE_W = { tank: 1.6, short: 1.25, thrower: 1.15, mid: 1.0, long: 0.9 };
  var DEFAULTS = {
    range: 1800,          // portee si les donnees du jeu manquent (px)
    lowHp: 0.40, veryLowHp: 0.25,
    lowEnemyHp: 0.35, lowEnemyAbs: 2200,
    memMs: 6000,          // memoire ennemie (ms)
    bulletSpeed: 2200,    // vitesse de balle supposee pour le point anticipe (px/s)
    maxLeadT: 1.2,        // avance max (s)
    losStep: 30,          // pas du controle de ligne de vue (px)
    losMargin: 14,        // marge laterale du controle de ligne de vue (px, comme BRF)
    holdBonus: 5,         // bonus cible en cours (comme BRF)
    searchNodes: 2500,    // limite A*
    gasMargin: 0.9,       // on est "hors zone" au-dela de 90 % du rayon sur
    targetHoldMs: 700,    // v28 : cible gardee au moins 700 ms tant qu'elle reste valide
    maxTurn: 22,          // v28 : rotation max par image (deg)
    maxTurnFast: 32,      // v28 : rotation max en combat / fuite (deg)
    bandHyst: 45,         // v29 : marge d'hysteresis de la bande de confort (px)
    comfortHalf: 140,     // v29 : demi-largeur de la zone de confort (px)
    retreatCalm: 0.72,    // v29 : on sort du recul au-dessus de cette vie
    lessonReachMax: 1.6,  // v29 : portee apprise plafonnee a 1,6 x portee de base
    cautionMax: 260,      // v29 : prudence max ajoutee a la distance (px)
    coverSearchMs: 250,   // v29 : cache des spots couvert / peek (ms)
    lessonSaveMs: 4000,   // v29 : sauvegarde des lecons au plus toutes les 4 s
    coverPeek: 1,         // v29 : placement couvert / peek actif
    // ---- v30 : modele de cout (Decision Layer) ----
    fieldMs: 100,         // v30 : cadence max de l'inondation Dijkstra (10 Hz) ; recalcule si tuile change
    fieldMaxTiles: 1000,  // v30 : limite de tuiles explorees par inondation
    fieldRadius: 10,      // v30 : rayon du champ autour du joueur (tuiles) ; au-dela repli A*
    pingMax: 250,         // v30 : ping pris en compte plafonne (ms)
    reactionMs: 120,      // v30 : delai de reaction ajoute a la prediction (ms)
    pingComp: 1,          // v30 : coefficient du ping (0 = ignore)
    wGas: 6.0,            // v30 : cout par tuile traversee dans le gaz (poison)
    wDanger: 3.0,         // v30 : exposition ennemie maximale par tuile
    tradeFactor: 0.35,    // v30 : danger reduit quand l'echange est favorable
    wHazard: 8.0,         // v30 : danger du decor (train, zone fixe) par tuile
    wSpacing: 0.9,        // v30 : ecart d'espacement (par tuile, au carre)
    killSpacing: 0.4,     // v30 : en ACHEVER, l'espacement vise plus pres
    wDeadEnd: 0.6,        // v30 : cul-de-sac (tuile avec <= 1 sortie)
    wTeammate: 0.5,       // v30 : coequipier proche
    teammateR: 180,       // v30 : rayon du terme coequipier (px)
    wBush: 0.3,           // v30 : bonus d'une destination dans un buisson
    stayBonus: 0.7,       // v30 : bonus negatif de l'option Rester ici quand on est bien place
    goalBonus: 1.5,       // v30 : interet du but de l'etat (hors bande)
    coverBonus: 12.0,     // v30 : bonus du spot couvert / peek de l'etat
    lootValue: 4.0,       // v30 : valeur d'un butin en tuiles de trajet
    lootRange: 2400,      // v30 : distance max pour considerer un butin (px)
    planChange: 0.8,      // v30 : penalite de changement de plan (anti-oscillation)
    wHit: 1000,           // v30 : cout d'un coup predit (domine le classement)
    dodgeMargin: 30,      // v30 : marge suffisante autour d'un projectile (px)
    dodgeHorizon: 8,      // v30 : horizon de simulation d'esquive (ticks)
    ringDirs: 8,          // v30 : nombre de directions de la couronne de deplacement (4 ou 8)
    dodgeCands: 4,        // v30 : nombre max de candidats d'esquive pour les projectiles
    // ---- v3 : adaptation par brawler + multi-ennemis ----
    enemyMid: 700,        // v3 : echelle de poids de proximite (px) : poids ~ 1 / (1 + (d/700)^2)
    wBetween: 1.8,        // v3 : penalite d'une tuile entre deux ennemis (anti-pince)
    wExpose: 0.9,         // v3 : exposition cumulee ajoutee aux candidats d'esquive
    rememberWeight: 0.55, // v3 : poids d'un ennemi connu hors vue (derniere position)
    dangerSpan: 1.35,     // v3 : portee x ce facteur = zone ou l'ennemi est "en face"
    ownSpeedRef: 800,     // v3 : vitesse de reference du joueur (px/s)
    hpPush: 0.80,         // v3 : vie au-dessus de laquelle on pousse
    hpCautious: 0.40,     // v3 : vie sous laquelle on ajoute de la distance
    hpCautiousPx: 120,    // v3 : distance ajoutee sous hpCautious (px)
    // ---- v4 : garde des distances contre les brawlers a distance ----
    safeMargin: 150,      // v4 : marge au-dela de la portee ennemie (px) pour rester hors de portee
    rangeEdge: 0.92       // v4 : bord de notre propre portee utile (fraction) quand l'ennemi porte plus loin
  };
  var opts = {};
  for (var dk in DEFAULTS) opts[dk] = DEFAULTS[dk];
  try {
    var uo = globalThis.__VB_BRAIN_OPTS;
    if (uo) for (var uk in DEFAULTS) if (typeof uo[uk] === "number" && isFinite(uo[uk])) opts[uk] = uo[uk];
  } catch (_) {}
  var memory = {}, lastTarget = null, lastT = 0, lastState = null;
  var patrol = { goal: null, idx: -1, t: 0 };
  var lastState2 = { ang: null }, strafeDir = 1;
  // v33 : mesure d'appels (tests / diagnostic)
  var stats = { plan: 0, pathCalls: 0, pathReuse: 0, coverSearch: 0, peekSearch: 0, lessonUpdates: 0, lessonSaves: 0, fieldFlood: 0, fieldReuse: 0 };
  // v30 : etat du plan precedent (identifiant de plan -> penalite de changement) et champ de cout
  var lastPlanCode = 0;
  // v33 : cache du dernier chemin A* (meme grille, memes tuiles de depart/arrivee, moins de 300 ms)
  var pathCache = { grid: null, sx: -1, sy: -1, gx: -1, gy: -1, t: 0, res: null };
  // v33 : tampons A* reutilises (80 x 80 tuiles max) : plus d'allocation de 4 tableaux par appel
  var _aN = 80 * 80;
  var _gScore = new Float32Array(_aN), _fScore = new Float32Array(_aN), _came = new Int32Array(_aN), _closed = new Uint8Array(_aN), _heap = new Int32Array(_aN + 8);
  // v29 : etat de combat (hysteresis de bande et de recul) + caches couvert / peek
  var retreating = false, bandHoldId = null, bandHold = false, lastHpFrac = -1, lastLessonGrid = null;
  // v37 : dernier hpFrac connu de chaque ennemi (detection propre des kills pour lessons.closeTrade)
  var lastEnemyHp = {};
  var coverCache = { grid: null, ptx: -1, pty: -1, etx: -1, ety: -1, t: 0, pos: null };
  var peekCache = { grid: null, ptx: -1, pty: -1, etx: -1, ety: -1, wb: -1, t: 0, pos: null };

  // ===== v29 : lecons par brawler (fichier save/vb_automove_lessons.json) =====
  // Chaque brawler retient : reach (portee efficace observee, px) et caution (prudence, px ajoutes a la distance).
  // Lecture une seule fois au demarrage ; ecriture cadencee (lessonSaveMs) et seulement si les donnees changent.
  var lessons = (function () {
    var data = { v: 1, brawlers: {} };
    var loaded = false, dirty = false, lastSave = 0;
    function filePath() {
      try {
        if (typeof globalThis.__VB_AUTO_PATH === "function") {
          var p = globalThis.__VB_AUTO_PATH();
          if (typeof p === "string" && p) return p.replace(/vb_automove\.txt$/, "vb_automove_lessons.json");
        }
      } catch (_) {}
      return "/data/user/0/com.supercell.brawlstars/save/vb_automove_lessons.json";
    }
    function load() {
      if (loaded) return;
      loaded = true;
      try {
        var f = new File(filePath(), "r");
        var t = "";
        try { t = String(f.readText()); } catch (_) { t = ""; }
        try { f.close(); } catch (_) {}
        if (!t) return;
        var d = JSON.parse(t);
        if (d && typeof d === "object" && d.brawlers && typeof d.brawlers === "object") {
          data = { v: 1, brawlers: {} };
          for (var k in d.brawlers) {
            if (!Object.prototype.hasOwnProperty.call(d.brawlers, k)) continue;
            var B = d.brawlers[k];
            if (!B || typeof B !== "object") continue;
            data.brawlers[k] = {
              reach: Math.max(0, Math.min(6000, Number(B.reach) || 0)),
              caution: Math.max(0, Math.min(opts.cautionMax, Number(B.caution) || 0)),
              trades: Math.max(0, Number(B.trades) || 0),
              kills: Math.max(0, Number(B.kills) || 0),
              deaths: Math.max(0, Number(B.deaths) || 0)
            };
          }
        }
      } catch (_) {}
    }
    function entry(k) {
      // v50 audit : cle du prototype (constructor, toString...) refusee comme brawler
      var e = Object.prototype.hasOwnProperty.call(data.brawlers, k) ? data.brawlers[k] : null;
      if (!e) e = data.brawlers[k] = { reach: 0, caution: 0, trades: 0, kills: 0, deaths: 0 };
      return e;
    }
    function get(k) { load(); return Object.prototype.hasOwnProperty.call(data.brawlers, k) ? (data.brawlers[k] || null) : null; }
    function reachFor(k) { var e = get(k); return e ? e.reach : 0; }
    function cautionFor(k) { var e = get(k); return e ? e.caution : 0; }
    // Tir recu hors de la portee connue : on agrandit la portee efficace observee de ce brawler.
    function recordHit(k, dist, baseRange) {
      if (!k || !(dist > 0) || !isFinite(dist)) return false;
      load();
      var e = entry(k);
      var maxR = (baseRange > 0 ? baseRange : opts.range) * opts.lessonReachMax;
      var r = Math.min(maxR, Math.max(e.reach, dist + 40));
      if (r > e.reach + 1) { e.reach = r; dirty = true; return true; }
      return false;
    }
    // Bilan d'un echange : meurt sous portee / trop pres -> plus prudent ; kill propre -> moins prudent.
    function closeTrade(k, r) {
      if (!k) return false;
      load();
      var e = entry(k); r = r || {};
      e.trades++;
      var c = e.caution;
      if (r.died) { e.deaths++; c += 140; if (r.underRange) c += 120; if (r.tooClose) c += 100; }
      else { e.kills++; if (r.kill) { if (!r.damageTaken) c -= 100; else c -= 50; } }
      if (r.underRange && !r.died) c += 150;
      if (r.tooClose && !r.died) c += 80;
      e.caution = Math.max(0, Math.min(opts.cautionMax, c));
      dirty = true;
      return true;
    }
    function onDeath(k, r) {
      if (!k) return;
      load();
      var e = entry(k);
      e.deaths++;
      e.caution = Math.max(0, Math.min(opts.cautionMax, e.caution + 60));
      dirty = true;
    }
    // Fin de partie : decroissance douce (la prudence s'efface, la portee observee persiste a 92 %).
    function onMatchEnd() {
      load();
      var changed = false;
      for (var k in data.brawlers) {
        var e = data.brawlers[k];
        if (e.caution > 0) { e.caution = Math.round(e.caution * 0.85); changed = true; }
        if (e.reach > 0) { e.reach = Math.round(e.reach * 0.92); changed = true; }
      }
      if (changed) dirty = true;
    }
    function save(force, now) {
      load();
      var t = now == null ? Date.now() : now;
      if (!force) {
        if (!dirty) return false;
        if (lastSave && t - lastSave < opts.lessonSaveMs) return false;
      }
      try {
        var f = new File(filePath(), "w");
        f.write(JSON.stringify({ v: 1, brawlers: data.brawlers }));
        try { f.flush(); } catch (_) {}
        f.close();
      } catch (_) { return false; }
      lastSave = t; dirty = false;
      stats.lessonSaves++;
      return true;
    }
    function reset() { data = { v: 1, brawlers: {} }; loaded = true; dirty = false; lastSave = 0; try { save(true, 0); } catch (_) {} }
    function reload() { loaded = false; data = { v: 1, brawlers: {} }; load(); }
    function all() { load(); return data.brawlers; }
    return { filePath: filePath, get: get, reachFor: reachFor, cautionFor: cautionFor, recordHit: recordHit, closeTrade: closeTrade, onDeath: onDeath, onMatchEnd: onMatchEnd, save: save, pending: function () { return dirty; }, reset: reset, reload: reload, all: all };
  })();
  try { globalThis.__VB_LESSONS_SHARED = lessons; } catch (_) {}
  function bkey(v) {
    if (v == null) return "";
    if (typeof v === "object") v = v.name || v.brawler || v.brawlerName || v.character || v.hero || "";
    return String(v).toLowerCase().replace(/[^a-z0-9]/g, "");
  }
  // ===== v3 : profils par brawler =====
  function profileOf(name) {
    var k = bkey(name);
    if (!k) return null;
    // v49 : protege contre les cles du prototype (constructor, toString...) : seul un vrai profil compte
    return Object.prototype.hasOwnProperty.call(BRAWLS, k) ? BRAWLS[k] : null;
  }
  // Type d'ennemi : table par brawler, sinon drapeaux du jeu, sinon portee lue. "" si aucune info.
  function enemyTypeOf(t) {
    if (!t) return "";
    var p = t.name ? profileOf(t.name) : null;
    if (p) return p.c;
    if (t.tank) return "tank";
    if (t.melee) return "short";
    var r = t.range > 0 ? t.range : 0;
    if (r > 0) return r <= 900 ? "tank" : (r <= 1300 ? "short" : (r >= 2200 ? "long" : "mid"));
    return "";
  }
  // Portee ennemie : lue dans le jeu si dispo, sinon apprise (lecons), sinon table, sinon estimation par type.
  function enemyReachOf(t) {
    if (!t) return 0;
    var r = t.range > 0 ? t.range : 0;
    var lr = t.name ? lessons.reachFor(bkey(t.name)) : 0;
    if (r > 0) return Math.max(r, lr);
    if (lr > 0) return lr;
    var p = t.name ? profileOf(t.name) : null;
    if (p && p.r > 0) return p.r;
    var ty = enemyTypeOf(t);
    if (ty === "tank") return 800;
    if (ty === "short") return 1200;
    if (ty === "thrower") return 1800;
    if (ty === "long") return 2600;
    if (ty === "mid") return 1600;
    return 0;
  }
  // --- tuiles : buisson (drapeaux optionnels) et proximite d'un mur / buisson ---
  function tileHasBush(grid, tx, ty) {
    try {
      var c = grid && grid[tx], t = c && c[ty];
      return !!(t && (t._c3034 === true || t._c3035 === true || t.bush === true || t.inBush === true || t.bushTile === true));
    } catch (_) { return false; }
  }
  function tileNearWallOrBush(grid, x, y) {
    if (!grid) return 0;
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    for (var ix = tx - 1; ix <= tx + 1; ix++) {
      for (var iy = ty - 1; iy <= ty + 1; iy++) {
        if (E.isBlocked(grid, ix, iy)) return 1;
        if (tileHasBush(grid, ix, iy)) return 2;
      }
    }
    return 0;
  }
  function isInBush(grid, e) {
    if (!e) return false;
    if (e.bush === true || e.bush === 1 || e.inBush === true || e.hidden === true || e.hiddenInBush === true || e.stealth === true) return true;
    if (!grid) return false;
    return tileHasBush(grid, Math.floor(e.x / TILE), Math.floor(e.y / TILE));
  }
  // Tir possible dans un ennemi cache dans un buisson : ligne directe, sinon 8 points autour de l'ennemi.
  function hasClearShot(grid, ox, oy, e, margin) {
    if (!grid) return true;
    if (losFree(grid, ox, oy, e.x, e.y, margin)) return true;
    if (!isInBush(grid, e)) return false;
    var r = 130;
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4;
      if (losFree(grid, ox, oy, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, margin)) return true;
    }
    return false;
  }
  function aimAngleOf(state) {
    try {
      var v;
      v = state.aimAngle; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.aimDir; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.ownAim; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.ownDir; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.aimAngleDeg; if (typeof v === "number" && isFinite(v)) return norm360(v);
      // v37 : champ reel de l etat de jeu (angle de visee du joueur lu par l esquive) ; absent -> repli sur la derniere direction
      v = state._c2984; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state._c2991; if (typeof v === "number" && isFinite(v)) return norm360(v);
    } catch (_) {}
    return (typeof lastState2.ang === "number" && isFinite(lastState2.ang)) ? lastState2.ang : null;
  }
  function pointHazardFree(hz, x, y, rad) {
    if (!hz || !hz.length) return true;
    for (var i = 0; i < hz.length; i++) {
      var H = hz[i];
      if (H.moving) continue;
      if (Math.hypot(x - H.x, y - H.y) < H.r + rad + 60) return false;
    }
    return true;
  }
  // Spot de couvert : cache de l'ennemi (pas de ligne de vue), proche d'un mur ou buisson, libre, pas dans un danger.
  function findCoverSpot(grid, ox, oy, ownRad, enemy, orng, hz, gas) {
    if (!grid) return null;
    var now = Date.now(), ex = enemy.x, ey = enemy.y;
    var ptx = Math.floor(ox / TILE), pty = Math.floor(oy / TILE), etx = Math.floor(ex / TILE), ety = Math.floor(ey / TILE);
    var c = coverCache;
    if (c.grid === grid && c.ptx === ptx && c.pty === pty && c.etx === etx && c.ety === ety && now - c.t < opts.coverSearchMs) return c.pos;
    stats.coverSearch++;
    var best = null, bestSc = -1e18;
    var rads = [180, 300, 440], nAng = 12;
    for (var ri = 0; ri < rads.length; ri++) {
      for (var ai = 0; ai < nAng; ai++) {
        var a = ai * (2 * Math.PI / nAng);
        var x = ox + Math.cos(a) * rads[ri], y = oy + Math.sin(a) * rads[ri];
        if (E.blockedAt(grid, x, y, ownRad)) continue;
        if (!pointHazardFree(hz, x, y, ownRad)) continue;
        if (gas && Math.hypot(x - gas.x, y - gas.y) > gas.r * opts.gasMargin) continue;
        var ck = tileNearWallOrBush(grid, x, y);
        if (!ck) continue;
        if (losFree(grid, x, y, ex, ey, opts.losMargin)) continue;
        var de = Math.hypot(x - ex, y - ey);
        if (de < 220) continue;
        var dOwn = Math.hypot(x - ox, y - oy);
        var sc = -dOwn + Math.min(de, 2200) * 0.22 + (ck === 1 ? 120 : 80);
        if (de > orng + 250) sc -= (de - orng - 250) * 0.5;
        if (sc > bestSc) { bestSc = sc; best = [x, y]; }
      }
    }
    c.grid = grid; c.ptx = ptx; c.pty = pty; c.etx = etx; c.ety = ety; c.t = now; c.pos = best;
    return best;
  }
  // Spot de peek : ligne de vue sur l'ennemi, pres d'un mur/buisson, a portee de combat, proche du joueur.
  function findPeekSpot(grid, ox, oy, ownRad, enemy, want, orng, hz, gas) {
    if (!grid) return null;
    var now = Date.now(), ex = enemy.x, ey = enemy.y;
    var ptx = Math.floor(ox / TILE), pty = Math.floor(oy / TILE), etx = Math.floor(ex / TILE), ety = Math.floor(ey / TILE);
    var wb = Math.round(want / 60);
    var c = peekCache;
    if (c.grid === grid && c.ptx === ptx && c.pty === pty && c.etx === etx && c.ety === ety && c.wb === wb && now - c.t < opts.coverSearchMs) return c.pos;
    stats.peekSearch++;
    var best = null, bestSc = -1e18;
    var rads = [150, 260, 400, 560, 740], nAng = 12;
    for (var ri = 0; ri < rads.length; ri++) {
      for (var ai = 0; ai < nAng; ai++) {
        var a = ai * (2 * Math.PI / nAng);
        var x = ox + Math.cos(a) * rads[ri], y = oy + Math.sin(a) * rads[ri];
        if (E.blockedAt(grid, x, y, ownRad)) continue;
        if (!pointHazardFree(hz, x, y, ownRad)) continue;
        if (gas && Math.hypot(x - gas.x, y - gas.y) > gas.r * opts.gasMargin) continue;
        var ck = tileNearWallOrBush(grid, x, y);
        if (!ck) continue;
        if (!losFree(grid, x, y, ex, ey, opts.losMargin)) continue;
        var de = Math.hypot(x - ex, y - ey);
        if (de > orng * 1.05) continue;
        var dOwn = Math.hypot(x - ox, y - oy);
        var sc = -dOwn - Math.abs(de - want) * 0.6 + (ck === 1 ? 60 : 40);
        if (sc > bestSc) { bestSc = sc; best = [x, y]; }
      }
    }
    c.grid = grid; c.ptx = ptx; c.pty = pty; c.etx = etx; c.ety = ety; c.wb = wb; c.t = now; c.pos = best;
    return best;
  }

  // ===== v30 : modele de cout unique (LIRE -> PREDIRE -> CHIFFRER -> CLASSER -> AGIR) =====
  // Ordre strict des 8 etats : le premier applicable prend la commande.
  var STATE_ORDER = ["GAS", "RETREAT", "KILL", "FIGHT", "LOOT", "HUNT", "SEARCH", "ROAM"];
  var KINDS = ["", "stay", "goal", "move", "dodge", "loot", "cover", "peek"];
  // champ de cout : tampons reutilises (80 x 80 tuiles max, aucune allocation par plan)
  var _fN = 80 * 80;
  var _fCost = new Float32Array(_fN), _fCame = new Int32Array(_fN), _fDone = new Uint8Array(_fN), _fPos = new Int32Array(_fN);
  var _fTerm = new Float32Array(_fN), _fWall = new Uint8Array(_fN), _fBush = new Uint8Array(_fN), _fTermSet = new Uint8Array(_fN);
  // ===== v3 : menaces multi-ennemis precalculees une fois par plan (aucune allocation) =====
  var _MAXTH = 12;
  var _thX = new Float32Array(_MAXTH), _thY = new Float32Array(_MAXTH), _thR = new Float32Array(_MAXTH);
  var _thW = new Float32Array(_MAXTH), _thTW = new Float32Array(_MAXTH), _thHP = new Float32Array(_MAXTH), _thVis = new Float32Array(_MAXTH), _thWant = new Float32Array(_MAXTH);
  var _thRef = new Array(_MAXTH);
  var _thN = 0, _thBX = 0, _thBY = 0, _thTotal = 0, _thMaxWant = 0, _thTopId = "", _thTopIdx = -1;
  var _thrIN = 0, _thrZN = 0;
  var _thrIObj = new Array(64), _thrZObj = new Array(32);
  var _tiPX = new Float32Array(64 * 31), _tiPY = new Float32Array(64 * 31), _tiR = new Float32Array(64);
  var _tzX = new Float32Array(32), _tzY = new Float32Array(32), _tzR = new Float32Array(32), _tz0 = new Float32Array(32), _tz1 = new Float32Array(32);
  var _simSamples = 4;
  var _fHeap = new Int32Array(_fN + 1), _fHeapK = new Float32Array(_fN + 1);
  var _fInf = 1e9;
  var fieldCache = { grid: null, sig: 0, t: 0, valid: false, tw: 0, th: 0, ownIdx: -1, ownTile: -1, bx0: 0, bx1: -1, by0: 0, by1: -1 };
  var _fg = { grid: null, tw: 0, th: 0, gas: null, ex: new Float32Array(64), ey: new Float32Array(64), er: new Float32Array(64), tr: new Uint8Array(64), ew: new Float32Array(64), nEn: 0, pX: new Float32Array(16), pY: new Float32Array(16), pR: new Float32Array(16), pW: new Float32Array(16), nP: 0, hzX: new Float32Array(32), hzY: new Float32Array(32), hzR: new Float32Array(32), nHz: 0, tmX: new Float32Array(16), tmY: new Float32Array(16), nTm: 0, hasTarget: false, tx: 0, ty: 0, want: 0, kill: false };
  var _routeInfo = { x: 0, y: 0, len: 0, ok: false };
  var _lootOut = { x: 0, y: 0, d: 0, cost: 0, found: false };
  var _simHitSeen = new Uint8Array(160);
  var _simHits = 0, _simMargin = 1e9;
  var _cands = [];
  for (var _ci0 = 0; _ci0 < 48; _ci0++) _cands.push({ kind: 0, planCode: 0, x: 0, y: 0, cost: 0, base: 0, hits: 0, margin: 0, marginOk: 1, ang: 0, order: _ci0 });
  var _candN = 0;
  var _cc = { ox: 0, oy: 0, step: 27, grid: null, goalX: 0, goalY: 0, dGoalTile: 0, items: null, zones: null, ownRad: 40 };
  var _DX = [1, -1, 0, 0, 1, 1, -1, -1], _DY = [0, 0, 1, -1, 1, -1, 1, -1], _DS = [1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142];

  function pingSecondsOf(state) {
    var p = 0;
    try {
      var v = state && (state.ping != null ? state.ping : (state.pingMs != null ? state.pingMs : state.__vbPing));
      if (typeof v !== "number" || !isFinite(v)) v = globalThis.__VB_PING;
      if (typeof v === "number" && isFinite(v) && v > 0) p = v;
    } catch (_) { p = 0; }
    if (p > opts.pingMax) p = opts.pingMax;
    return (p * opts.pingComp + opts.reactionMs) / 1000;
  }
  function reachOf(t) {
    return enemyReachOf(t);
  }
  function tileIdXY(grid, x, y) {
    var b = (grid && grid.__bounds) || {};
    var th = Math.min(80, (b.h | 0) || 80);
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0) tx = 0; else if (tx >= 80) tx = 79;
    if (ty < 0) ty = 0; else if (ty >= 80) ty = 79;
    return tx * th + ty;
  }
  // Terme de cout d'une tuile (tous positifs : Dijkstra valide).
  function tileTerm(tx, ty) {
    var g = _fg.grid, fg = _fg;
    var cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
    var term = 0, k, dx, dy;
    if (fg.gas) {
      dx = cx - fg.gas.x; dy = cy - fg.gas.y;
      if (dx * dx + dy * dy > fg.gas.r * fg.gas.r) term += opts.wGas;
    }
    for (k = 0; k < fg.nEn; k++) {
      var er = fg.er[k];
      if (!(er > 0)) continue;
      dx = cx - fg.ex[k]; dy = cy - fg.ey[k];
      var d2 = dx * dx + dy * dy;
      if (d2 < er * er) {
        var ex = 1 - Math.sqrt(d2) / er;
        // v3 : poids par type / vie / vue de l'ennemi (somme ponderee des dangers)
        term += opts.wDanger * ex * (fg.tr[k] ? opts.tradeFactor : 1) * fg.ew[k];
      }
    }
    // v3 : anti-pince : cout d'une tuile entre deux ennemis (milieu du segment)
    for (k = 0; k < fg.nP; k++) {
      dx = cx - fg.pX[k]; dy = cy - fg.pY[k];
      var pd2 = dx * dx + dy * dy, pr2 = fg.pR[k] * fg.pR[k];
      if (pd2 < pr2) term += fg.pW[k] * (1 - Math.sqrt(pd2) / fg.pR[k]);
    }
    for (k = 0; k < fg.nHz; k++) {
      dx = cx - fg.hzX[k]; dy = cy - fg.hzY[k];
      var hzr = fg.hzR[k] + TILE * 0.3;
      if (dx * dx + dy * dy < hzr * hzr) term += opts.wHazard;
    }
    if (fg.hasTarget) {
      dx = cx - fg.tx; dy = cy - fg.ty;
      var dw = (Math.sqrt(dx * dx + dy * dy) - fg.want) / TILE;
      term += opts.wSpacing * dw * dw * (fg.kill ? opts.killSpacing : 1);
    }
    if (g) {
      var th = fg.th;
      var free = 0;
      if (tx + 1 < fg.tw && !_fWall[(tx + 1) * th + ty]) free++;
      if (tx - 1 >= 0 && !_fWall[(tx - 1) * th + ty]) free++;
      if (ty + 1 < th && !_fWall[tx * th + ty + 1]) free++;
      if (ty - 1 >= 0 && !_fWall[tx * th + ty - 1]) free++;
      if (free <= 1) term += opts.wDeadEnd;
    }
    for (k = 0; k < fg.nTm; k++) {
      dx = cx - fg.tmX[k]; dy = cy - fg.tmY[k];
      if (dx * dx + dy * dy < opts.teammateR * opts.teammateR) term += opts.wTeammate;
    }
    return term;
  }
  function _fSwap(i, j) {
    var a = _fHeap[i]; _fHeap[i] = _fHeap[j]; _fHeap[j] = a;
    var k = _fHeapK[i]; _fHeapK[i] = _fHeapK[j]; _fHeapK[j] = k;
    _fPos[_fHeap[i]] = i; _fPos[_fHeap[j]] = j;
  }
  function _fUp(i) {
    while (i > 0) { var p = (i - 1) >> 1; if (_fHeapK[p] <= _fHeapK[i]) break; _fSwap(p, i); i = p; }
  }
  function _fDown(i, hn) {
    while (true) {
      var l = i * 2 + 1, r = l + 1, m = i;
      if (l < hn && _fHeapK[l] < _fHeapK[m]) m = l;
      if (r < hn && _fHeapK[r] < _fHeapK[m]) m = r;
      if (m === i) break;
      _fSwap(m, i); i = m;
    }
  }
  // Inondation Dijkstra depuis la tuile du joueur, cadencee (fieldMs) et invalidee si tuile/sig change.
  function ensureField(state, grid, ox, oy, orng, hp, reloading, known, best, gas, hz, tpx, tpy, wantF, killF, now, ownRad, hasTarget, step, ownSpd, pingS) {
    var b = (grid && grid.__bounds) || {};
    var tw = Math.min(80, (b.w | 0) || 80), th = Math.min(80, (b.h | 0) || 80);
    var stx = Math.floor(ox / TILE), sty = Math.floor(oy / TILE);
    if (stx < 0) stx = 0; else if (stx >= tw) stx = tw - 1;
    if (sty < 0) sty = 0; else if (sty >= th) sty = th - 1;
    // contexte des termes
    var fg = _fg;
    fg.grid = grid; fg.tw = tw; fg.th = th; fg.gas = gas; fg.hasTarget = !!hasTarget; fg.tx = tpx; fg.ty = tpy; fg.want = wantF; fg.kill = !!killF;
    var nE = 0;
    var tradeOwn = !reloading && hp > 0.55;
    for (var i = 0; i < known.length && nE < 64; i++) {
      var k = known[i];
      if (!k) continue;
      var r = reachOf(k);
      if (!(r > 0)) continue;
      // v3 : ennemis visibles et connus hors vue (derniere position, poids reduit)
      var visF = k.visible ? 1 : opts.rememberWeight;
      var ex = k.x + (k.vx || 0) * (pingS || 0);
      var ey2 = k.y + (k.vy || 0) * (pingS || 0);
      var trade = tradeOwn && k.hpFrac >= 0 && (hp > k.hpFrac + 0.15 || k.hpFrac < opts.lowEnemyHp);
      var kTy = enemyTypeOf(k); if (!kTy) kTy = "mid";
      var kTw = TYPE_W[kTy] || 1;
      var kHp = k.hpFrac >= 0 ? Math.max(0, Math.min(1, k.hpFrac)) : 1;
      fg.ex[nE] = ex; fg.ey[nE] = ey2; fg.er[nE] = k.visible ? r : r * 0.85; fg.tr[nE] = trade ? 1 : 0;
      fg.ew[nE] = kTw * (0.5 + 0.5 * kHp) * visF; nE++;
    }
    fg.nEn = nE;
    // v3 : paires d'ennemis (anti-pince) precalculees une fois par inondation
    var nP = 0;
    for (var pa = 0; pa < nE && nP < 16; pa++) {
      for (var pb = pa + 1; pb < nE && nP < 16; pb++) {
        var pdx = fg.ex[pa] - fg.ex[pb], pdy = fg.ey[pa] - fg.ey[pb];
        var sep2 = pdx * pdx + pdy * pdy;
        if (sep2 < 122500 || sep2 > 5290000) continue; // 350 .. 2300 px
        var sep = Math.sqrt(sep2);
        var pr = sep * 0.33; if (pr < 160) pr = 160; else if (pr > 480) pr = 480;
        fg.pX[nP] = (fg.ex[pa] + fg.ex[pb]) * 0.5; fg.pY[nP] = (fg.ey[pa] + fg.ey[pb]) * 0.5;
        fg.pR[nP] = pr; fg.pW[nP] = (fg.ew[pa] + fg.ew[pb]) * 0.5 * opts.wBetween;
        nP++;
      }
    }
    fg.nP = nP;
    var nH = 0;
    if (hz) for (var j = 0; j < hz.length && nH < 32; j++) { var H0 = hz[j]; if (!H0 || H0.moving) continue; fg.hzX[nH] = H0.x; fg.hzY[nH] = H0.y; fg.hzR[nH] = H0.r || 0; nH++; }
    fg.nHz = nH;
    var nT = 0;
    try {
      var tms = state && (state.teammates || state.allies || state.teamPlayers);
      if (tms && tms.length) for (var q = 0; q < tms.length && nT < 16; q++) { var tp = pt(tms[q]); if (!tp) continue; fg.tmX[nT] = tp[0]; fg.tmY[nT] = tp[1]; nT++; }
    } catch (_) { nT = 0; }
    fg.nTm = nT;
    // signature : memes entrees -> meme champ (reutilise) ; calcul inline (pas de closure)
    var sig = 17;
    sig = (sig * 31 + (stx | 0)) | 0; sig = (sig * 31 + (sty | 0)) | 0;
    sig = (sig * 31 + (hasTarget ? 1 : 0)) | 0; sig = (sig * 31 + (killF ? 1 : 0)) | 0; sig = (sig * 31 + (reloading ? 1 : 0)) | 0;
    sig = (sig * 31 + Math.round(tpx / TILE)) | 0; sig = (sig * 31 + Math.round(tpy / TILE)) | 0;
    sig = (sig * 31 + Math.round(wantF / 120)) | 0; sig = (sig * 31 + Math.round(hp * 10)) | 0;
    if (gas) { sig = (sig * 31 + Math.round(gas.x / TILE)) | 0; sig = (sig * 31 + Math.round(gas.y / TILE)) | 0; sig = (sig * 31 + Math.round(gas.r / TILE)) | 0; }
    for (i = 0; i < nE; i++) {
      sig = (sig * 31 + Math.round(fg.ex[i] / TILE)) | 0; sig = (sig * 31 + Math.round(fg.ey[i] / TILE)) | 0;
      sig = (sig * 31 + Math.round(fg.er[i] / 120)) | 0; sig = (sig * 31 + fg.tr[i]) | 0;
      sig = (sig * 31 + Math.round(fg.ew[i] * 4)) | 0;
    }
    sig = (sig * 31 + nH) | 0;
    for (i = 0; i < nH; i++) { sig = (sig * 31 + Math.round(fg.hzX[i] / 120)) | 0; sig = (sig * 31 + Math.round(fg.hzY[i] / 120)) | 0; sig = (sig * 31 + Math.round(fg.hzR[i] / 120)) | 0; }
    sig = (sig * 31 + nT) | 0;
    var fc = fieldCache;
    if (fc.valid && fc.grid === grid && fc.tw === tw && fc.th === th) {
      // memes entrees -> meme champ : on reutilise sans recalcul
      if (fc.sig === sig) { stats.fieldReuse++; return fc; }
      // changement mineur (ennemis, cible) : on garde le champ jusqu'a fieldMs ;
      // un changement de tuile du joueur force le recalcul.
      if (fc.ownTile === stx * th + sty && (now - fc.t) < opts.fieldMs) { stats.fieldReuse++; return fc; }
    }
    stats.fieldFlood++;
    // inondation limitee a une boite autour du joueur : sur une grande carte (80x80), on ne remet a zero
    // et on ne balaye que ~(2*rayon+5)^2 tuiles au lieu de tw*th.
    var R = (fc.R && fc.grid === grid && fc.tw === tw && fc.th === th) ? fc.R : Math.min(78, Math.ceil((opts.fieldRadius > 0 ? opts.fieldRadius : 80)) + 2);
    var bx0 = stx - R; if (bx0 < 0) bx0 = 0;
    var bx1 = stx + R; if (bx1 >= tw) bx1 = tw - 1;
    var by0 = sty - R; if (by0 < 0) by0 = 0;
    var by1 = sty + R; if (by1 >= th) by1 = th - 1;
    fc.grid = grid; fc.sig = sig; fc.t = now; fc.tw = tw; fc.th = th; fc.valid = true; fc.ownTile = stx * th + sty;
    fc.bx0 = bx0; fc.bx1 = bx1; fc.by0 = by0; fc.by1 = by1; fc.R = R;
    var wtx, wty, wIdx, rows;
    for (wtx = bx0; wtx <= bx1; wtx++) {
      wIdx = wtx * th + by0; rows = by1 - by0 + 1;
      _fCost.fill(_fInf, wIdx, wIdx + rows); _fCame.fill(-1, wIdx, wIdx + rows); _fDone.fill(0, wIdx, wIdx + rows);
      _fPos.fill(-1, wIdx, wIdx + rows); _fTermSet.fill(0, wIdx, wIdx + rows);
    }
    // murs et buissons : balayage de la boite + 1 tuile de marge (voisins du terme cul-de-sac)
    var wx0 = bx0 > 0 ? bx0 - 1 : 0, wx1 = bx1 < tw - 1 ? bx1 + 1 : tw - 1;
    var wy0 = by0 > 0 ? by0 - 1 : 0, wy1 = by1 < th - 1 ? by1 + 1 : th - 1;
    for (wtx = wx0; wtx <= wx1; wtx++) {
      var gcol = grid ? grid[wtx] : null;
      for (wty = wy0; wty <= wy1; wty++) {
        wIdx = wtx * th + wty;
        var gtile = gcol ? gcol[wty] : null;
        _fWall[wIdx] = (gtile && gtile._c3033) ? 1 : 0;
        _fBush[wIdx] = (gtile && (gtile._c3034 === true || gtile._c3035 === true || gtile.bush === true || gtile.inBush === true || gtile.bushTile === true)) ? 1 : 0;
      }
    }
    var sIdxX = stx, sIdxY = sty;
    if (_fWall[sIdxX * th + sIdxY]) {
      var nf = nearestFreeTile(grid, sIdxX, sIdxY, tw, th, 3);
      if (nf) { sIdxX = nf[0]; sIdxY = nf[1]; } else { fc.valid = false; return fc; }
    }
    var sIdx = sIdxX * th + sIdxY;
    fc.ownIdx = sIdx;
    _fTerm[sIdx] = _fWall[sIdx] ? 0 : tileTerm(sIdxX, sIdxY); _fTermSet[sIdx] = 1;
    _fCost[sIdx] = 0; _fCame[sIdx] = -1;
    var hn = 0;
    _fHeap[0] = sIdx; _fHeapK[0] = 0; _fPos[sIdx] = 0; hn = 1;
    var expanded = 0, maxTiles = opts.fieldMaxTiles | 0, maxK = opts.fieldRadius > 0 ? opts.fieldRadius : 1e9;
    while (hn > 0 && expanded < maxTiles) {
      var cur = _fHeap[0]; var curK = _fHeapK[0];
      if (curK > maxK) break;
      hn--;
      if (hn > 0) { _fHeap[0] = _fHeap[hn]; _fHeapK[0] = _fHeapK[hn]; _fPos[_fHeap[0]] = 0; _fDown(0, hn); }
      _fPos[cur] = -1;
      if (_fDone[cur]) continue;
      _fDone[cur] = 1; expanded++;
      var cx = (cur / th) | 0, cy = cur % th;
      for (var k2 = 0; k2 < 8; k2++) {
        var nx = cx + _DX[k2], ny = cy + _DY[k2];
        if (nx < bx0 || ny < by0 || nx > bx1 || ny > by1) continue;
        var ni = nx * th + ny;
        if (_fDone[ni]) continue;
        if (_fWall[ni]) continue;
        if (_DX[k2] && _DY[k2]) {
          if (_fWall[(cx + _DX[k2]) * th + cy] || _fWall[cx * th + (cy + _DY[k2])]) continue;
        }
        if (!_fTermSet[ni]) { _fTerm[ni] = tileTerm(nx, ny); _fTermSet[ni] = 1; }
        var ng = curK + _DS[k2] + _fTerm[ni];
        if (ng < _fCost[ni]) {
          _fCost[ni] = ng; _fCame[ni] = cur;
          var p = _fPos[ni];
          if (p < 0) { p = hn; hn++; _fPos[ni] = p; }
          _fHeap[p] = ni; _fHeapK[p] = ng; _fUp(p);
        }
      }
    }
    return fc;
  }
  function fieldCostAt(x, y) {
    var fc = fieldCache;
    if (!fc.valid) return -1;
    var tw = fc.tw, th = fc.th;
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= tw || ty >= th) return Math.hypot(x - _cc.ox, y - _cc.oy) / TILE;
    if (tx < fc.bx0 || tx > fc.bx1 || ty < fc.by0 || ty > fc.by1) return -1;
    var idx = tx * th + ty;
    if (idx === fc.ownIdx) return 0;
    if (_fDone[idx] !== 1 || _fCost[idx] >= _fInf * 0.5) return -1;
    return _fCost[idx];
  }
  // Premier pas du chemin (arbre de l'inondation) vers (gx, gy).
  function routeFirst(grid, ox, oy, gx, gy) {
    _routeInfo.ok = false; _routeInfo.x = gx; _routeInfo.y = gy; _routeInfo.len = 0;
    var fc = fieldCache;
    if (!fc.valid || !grid || fc.grid !== grid) return false;
    var tw = fc.tw, th = fc.th;
    var gtx = Math.floor(gx / TILE), gty = Math.floor(gy / TILE);
    if (gtx < -2 || gty < -2 || gtx > tw + 1 || gty > th + 1) return false;
    if (gtx < 0) gtx = 0; else if (gtx >= tw) gtx = tw - 1;
    if (gty < 0) gty = 0; else if (gty >= th) gty = th - 1;
    if (gtx < fc.bx0 || gtx > fc.bx1 || gty < fc.by0 || gty > fc.by1) return false;
    var gidx = gtx * th + gty;
    if (_fDone[gidx] !== 1 || (grid && E.isBlocked(grid, gtx, gty))) {
      var nf = nearestFreeTile(grid, gtx, gty, tw, th, 2);
      if (!nf) return false;
      if (nf[0] < fc.bx0 || nf[0] > fc.bx1 || nf[1] < fc.by0 || nf[1] > fc.by1) return false;
      gidx = nf[0] * th + nf[1];
      if (_fDone[gidx] !== 1) return false;
    }
    var sidx = fc.ownIdx;
    if (gidx === sidx) { _routeInfo.x = gx; _routeInfo.y = gy; _routeInfo.ok = true; return true; }
    var cur = gidx, prev = -1, len = 0, guard = 0;
    while (cur !== sidx && guard++ < 7000) {
      prev = cur;
      var par = _fCame[cur];
      if (par < 0) return false;
      cur = par; len++;
    }
    if (cur !== sidx || prev < 0) return false;
    _routeInfo.x = ((prev / th) | 0) * TILE + TILE / 2;
    _routeInfo.y = (prev % th) * TILE + TILE / 2;
    _routeInfo.len = len; _routeInfo.ok = true;
    return true;
  }
  // Simulation courte d'une destination candidate (projectiles + zones) : coups possibles et marge.
  // Les positions des menaces par tick sont precalculees une fois par plan (_tiPX/_tiPY, _tz*).
  function simulatePath(ox, oy, ux, uy, stepLen, ownRad) {
    var nI = _thrIN, nZ = _thrZN;
    if (nI === 0 && nZ === 0) { _simHits = 0; _simMargin = 1e9; return; }
    var i, j, s, ns = _simSamples;
    for (i = 0; i < nI; i++) _simHitSeen[i] = 0;
    for (j = 0; j < nZ; j++) _simHitSeen[64 + j] = 0;
    var hits = 0, minM = 1e9, ownR = ownRad;
    var pad = opts.dodgeMargin + 12; if (pad < 40) pad = 40;
    for (s = 1; s <= ns; s++) {
      var t2 = s;
      var px = ox + ux * stepLen * s, py = oy + uy * stepLen * s;
      for (i = 0; i < nI; i++) {
        var idx = i * 31 + s;
        var ddx = px - _tiPX[idx];
        if (ddx > 1e8 || ddx < -1e8) continue;
        var ddy = py - _tiPY[idx];
        var d2 = ddx * ddx + ddy * ddy;
        var rr = _tiR[i];
        var lim = rr + pad;
        if (d2 < lim * lim) {
          var mm = Math.sqrt(d2) - rr;
          if (mm < minM) minM = mm;
          if (d2 < rr * rr && !_simHitSeen[i]) { _simHitSeen[i] = 1; hits++; }
        }
      }
      for (j = 0; j < nZ; j++) {
        if (t2 < _tz0[j] || t2 > _tz1[j]) continue;
        var zx = px - _tzX[j], zy = py - _tzY[j];
        var zr = _tzR[j] + ownR;
        if (zx * zx + zy * zy < zr * zr) {
          if (!_simHitSeen[64 + j]) { _simHitSeen[64 + j] = 1; hits++; }
          if (minM > 0) minM = 0;
        }
      }
    }
    _simHits = hits; _simMargin = minM;
  }
  function resetCands() { _candN = 0; }
  function addCandidate(kind, x, y, bonus, planCode, angDeg) {
    if (_candN >= 48) return;
    if (!isFinite(x) || !isFinite(y)) return; // v50 audit : candidat toujours fini
    var g = _cc.grid, ownRad = _cc.ownRad;
    var fc = fieldCache;
    var fcValid = !!(fc.valid && fc.tw > 0 && fc.th > 0);
    var tw = fcValid ? fc.tw : 80, th = fcValid ? fc.th : 80;
    var tix = Math.floor(x / TILE), tiy = Math.floor(y / TILE);
    if (tix < 0) tix = 0; else if (tix >= tw) tix = tw - 1;
    if (tiy < 0) tiy = 0; else if (tiy >= th) tiy = th - 1;
    var tid = tix * th + tiy;
    // v49 : tableaux du champ (_fWall/_fBush/_fTerm/_fTermSet) valides seulement dans la boite inondee
    var inBox = fcValid && tix >= fc.bx0 && tix <= fc.bx1 && tiy >= fc.by0 && tiy <= fc.by1;
    if (inBox) { if (_fWall[tid]) return; }
    else if (g && E.blockedAt(g, x, y, ownRad)) return;
    var base = fieldCostAt(x, y);
    if (base < 0) {
      // hors du rayon du champ : estimation en ligne droite (le chemin sera trace par A*)
      if (!fcValid) return;
      var ddx0 = x - _cc.ox, ddy0 = y - _cc.oy;
      base = Math.sqrt(ddx0 * ddx0 + ddy0 * ddy0) / TILE;
    }
    if (kind === 1) base = (inBox && _fTermSet[tid]) ? _fTerm[tid] : tileTerm(tix, tiy);
    var dx = x - _cc.ox, dy = y - _cc.oy;
    var dl = Math.sqrt(dx * dx + dy * dy);
    var ux = dl > 1e-6 ? dx / dl : 0, uy = dl > 1e-6 ? dy / dl : 0;
    simulatePath(_cc.ox, _cc.oy, ux, uy, _cc.step, ownRad);
    var hits = _simHits, margin = _simMargin;
    var mOk = margin >= opts.dodgeMargin ? 1 : 0;
    var gdx = x - _cc.goalX, gdy = y - _cc.goalY;
    var prog = (Math.sqrt(gdx * gdx + gdy * gdy) - _cc.dGoalTile) / TILE;
    var bush = 0;
    if (kind !== 1 && inBox && _fBush[tid]) bush = -opts.wBush;
    var pc = (lastPlanCode && planCode !== lastPlanCode) ? opts.planChange : 0;
    var risk = hits * opts.wHit + (mOk ? 0 : Math.max(0, opts.dodgeMargin - margin) * 0.2);
    // v3 : un candidat d'esquive ne doit pas exposer a un troisieme ennemi (somme ponderee au point vise)
    var expo = 0;
    if (kind === 4 && _thN > 0) {
      for (var ti2 = 0; ti2 < _thN; ti2++) {
        var tdx = x - _thX[ti2], tdy = y - _thY[ti2];
        expo += _thTW[ti2] * _thHP[ti2] * _thVis[ti2] / (1 + (tdx * tdx + tdy * tdy) / 490000);
      }
      expo *= opts.wExpose;
    }
    var c = _cands[_candN];
    c.kind = kind; c.planCode = planCode; c.x = x; c.y = y; c.hits = hits; c.margin = (margin > 1e8 ? 1e8 : margin); c.marginOk = mOk; c.ang = angDeg;
    c.base = base; c.order = _candN + 1;
    c.cost = base + prog + bonus + bush + pc + risk + expo;
    _candN++;
  }
  // Candidats d'esquive : perpendiculaires aux projectiles proches, fuite des zones et dangers du decor.
  function addDodgeCandidates(ox, oy, ownRad, hz, grid) {
    var added = 0, lim = opts.dodgeCands > 0 ? opts.dodgeCands : 4;
    var i, k, L, Z, ddx, ddy, a, x, y;
    for (i = 0; i < _thrIN && added < lim; i++) {
      L = _thrIObj[i]; if (!L) continue;
      var hd = Math.atan2(L.vy || 0, L.vx || 0) * R2D;
      for (var s = -1; s <= 1; s += 2) {
        a = norm360(hd + 90 * s);
        x = ox + Math.cos(a * D2R) * TILE; y = oy + Math.sin(a * D2R) * TILE;
        addCandidate(4, x, y, 0, 5e6 + tileIdXY(grid, x, y), a);
        added++;
        if (added >= lim) break;
      }
    }
    for (k = 0; k < _thrZN && added < lim + 2; k++) {
      Z = _thrZObj[k]; if (!Z) continue;
      ddx = ox - Z.x; ddy = oy - Z.y;
      if (ddx * ddx + ddy * ddy > TILE * TILE * 4) continue;
      a = Math.atan2(ddy, ddx) * R2D;
      x = ox + Math.cos(a * D2R) * TILE; y = oy + Math.sin(a * D2R) * TILE;
      addCandidate(4, x, y, 0, 5e6 + tileIdXY(grid, x, y), a);
      added++;
    }
    if (hz) {
      for (k = 0; k < hz.length && added < lim + 4; k++) {
        var H = hz[k]; if (!H || H.moving) continue;
        ddx = ox - H.x; ddy = oy - H.y;
        var hr = H.r + TILE * 2;
        if (ddx * ddx + ddy * ddy > hr * hr) continue;
        a = Math.atan2(ddy, ddx) * R2D;
        x = ox + Math.cos(a * D2R) * TILE; y = oy + Math.sin(a * D2R) * TILE;
        addCandidate(4, x, y, 0, 5e6 + tileIdXY(grid, x, y), a);
        added++;
      }
    }
  }
  // Prefiltre + precalcul : seuls les tirs et zones proches comptent ; positions par tick precalculees.
  function collectThreats(ox, oy, items, zones, ownRad, step) {
    var i, t;
    _thrIN = 0; _thrZN = 0;
    var ticks = opts.dodgeHorizon | 0; if (ticks < 1) ticks = 1; if (ticks > 30) ticks = 30;
    _simSamples = ticks; // un point par tick : un tir rapide ne passe pas entre deux echantillons
    var pad = opts.dodgeMargin + 12; if (pad < 40) pad = 40;
    // un candidat bouge au plus de step * ticks px : seules les menaces plus proches peuvent le toucher
    var reach = pad + (step > 0 ? step : 27) * ticks; if (reach < 120) reach = 120;
    if (items) {
      for (i = 0; i < items.length && _thrIN < 64; i++) {
        var L = items[i]; if (!L) continue;
        if (L.ttl && L.ttl < 1) continue;
        var vx = L.vx || 0, vy = L.vy || 0, lx = L.x, ly = L.y, pre = L.pre || 0, ttl = L.ttl || 0;
        var dx = lx - ox, dy = ly - oy;
        var rr0 = (L.baseRad || 30) + ownRad;
        if (dx * dx + dy * dy > 820 * 820) continue;
        // distance minimale de la trajectoire du tir au joueur sur l'horizon (filtre fort)
        var sp2 = vx * vx + vy * vy;
        var ts = 0;
        if (sp2 > 1e-6) { ts = -(dx * vx + dy * vy) / sp2; if (ts < 0) ts = 0; else if (ts > ticks) ts = ticks; }
        var dmin2 = (dx + vx * ts) * (dx + vx * ts) + (dy + vy * ts) * (dy + vy * ts);
        var limT = rr0 + reach;
        if (dmin2 > limT * limT) continue;
        var k = _thrIN++;
        _thrIObj[k] = L;
        _tiR[k] = rr0;
        for (t = 1; t <= ticks; t++) {
          var tt = t;
          var idx = k * 31 + t;
          if ((pre && tt <= pre) || (ttl && tt > ttl)) { _tiPX[idx] = 1e9; _tiPY[idx] = 1e9; }
          else { _tiPX[idx] = lx + vx * tt; _tiPY[idx] = ly + vy * tt; }
        }
      }
    }
    if (zones) {
      for (i = 0; i < zones.length && _thrZN < 32; i++) {
        var Z = zones[i]; if (!Z || Z.kind === "enemy") continue;
        if (Z.t1 != null && Z.t1 < 1) continue;
        var zdx = Z.x - ox, zdy = Z.y - oy, lim = Z.r + reach;
        if (zdx * zdx + zdy * zdy > lim * lim) continue;
        var j = _thrZN++;
        _thrZObj[j] = Z;
        _tzX[j] = Z.x; _tzY[j] = Z.y; _tzR[j] = Z.r; _tz0[j] = Z.t0 != null ? Z.t0 : 1; _tz1[j] = Z.t1 != null ? Z.t1 : ticks;
      }
    }
  }
  // Ordre unique : aucun coup > moins de coups > marge suffisante > cout (puis departage strict).
  function candBetter(a, b) {
    if (a.hits !== b.hits) return a.hits < b.hits;
    if (a.marginOk !== b.marginOk) return a.marginOk > b.marginOk;
    if (a.cost < b.cost - 1e-9) return true;
    if (a.cost > b.cost + 1e-9) return false;
    return a.order < b.order;
  }
  // Butin : liste optionnelle dans l'etat (state.loot / pickups / powerCubes / items / boxes).
  function findLoot(state, ox, oy) {
    _lootOut.found = false; _lootOut.x = 0; _lootOut.y = 0; _lootOut.d = 0; _lootOut.cost = 0;
    var lists = null;
    try {
      var a = state.loot || state.lootItems || state.pickups || state.powerCubes || state.powerCubesList || state.items || state.boxes;
      if (Array.isArray(a) && a.length) lists = a;
    } catch (_) { lists = null; }
    if (!lists) return _lootOut;
    var bestD = opts.lootRange, bx = 0, by = 0, found = false;
    for (var i = 0; i < lists.length; i++) {
      var p = pt(lists[i]); if (!p) continue;
      var d = Math.hypot(p[0] - ox, p[1] - oy);
      if (d <= bestD) { bestD = d; bx = p[0]; by = p[1]; found = true; }
    }
    if (found) { _lootOut.found = true; _lootOut.x = bx; _lootOut.y = by; _lootOut.d = bestD; }
    return _lootOut;
  }

  function norm360(a) { return ((a % 360) + 360) % 360; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function pt(v) {
    if (!v) return null;
    if (typeof v.x === "number" && typeof v.y === "number") return [v.x, v.y];
    if (typeof v[0] === "number" && typeof v[1] === "number") return [v[0], v[1]];
    if (v.pos) return pt(v.pos);
    if (v.position) return pt(v.position);
    return null;
  }
  function normMode(state) {
    var v = null;
    try {
      v = state.mode || state.gameMode || state.Mode || state.modeName || null;
      if (v == null && state._c2989) v = state._c2989.BattleMode || state._c2989.mode || state._c2989.gameMode || null;
      if (v == null) v = state.BattleMode || null;
      if (v == null && state.game && typeof state.game === "object") v = state.game.mode || state.game.name || null;
    } catch (_) {}
    if (v && typeof v === "object") v = v.name || v.id || v.type || null;
    if (typeof v === "number") v = null;
    var s = String(v == null ? "" : v).toLowerCase().replace(/[^a-z]/g, "");
    if (!s) return "generic";
    if (s.indexOf("gem") >= 0) return "gemgrab";
    if (s.indexOf("ball") >= 0) return "brawlball";
    if (s.indexOf("heist") >= 0 || s.indexOf("safe") >= 0) return "heist";
    if (s.indexOf("hot") >= 0) return "hotzone";
    if (s.indexOf("knock") >= 0 || s.indexOf("hors") >= 0 || s.indexOf("bounty") >= 0) return "knockout";
    if (s.indexOf("showdown") >= 0 || s.indexOf("survival") >= 0 || s.indexOf("solo") >= 0 || s.indexOf("duo") >= 0) return "showdown";
    return "generic";
  }
  function ownRangeOf(state) {
    var out = 0, src = "defaut";
    try {
      if (typeof state.__vbOwnRange === "number" && state.__vbOwnRange > 0 && isFinite(state.__vbOwnRange)) { out = state.__vbOwnRange; src = "tir joueur (maxRange)"; }
      if (!out) {
        var c = [state.ownRange, state.attackRange, state.brawlerRange, state.rangeMax, state.range];
        var nm = ["ownRange", "attackRange", "brawlerRange", "rangeMax", "range"];
        for (var i = 0; i < c.length; i++) if (typeof c[i] === "number" && c[i] > 0 && isFinite(c[i])) { out = c[i]; src = "state." + nm[i]; break; }
      }
      if (!out) {
        var ow = state.own;
        if (ow && typeof ow === "object") {
          var c2 = [ow.range, ow.attackRange, ow.rangeMax];
          for (var j = 0; j < c2.length; j++) if (typeof c2[j] === "number" && c2[j] > 0 && isFinite(c2[j])) { out = c2[j]; src = "state.own"; break; }
        }
      }
    } catch (_) {}
    // v3 : la table par brawler remplace seulement la valeur par defaut (la lecture du jeu reste prioritaire)
    if (!out || src === "defaut") {
      try {
        var ob = state.ownName || state.brawler || state.brawlerName || state.ownBrawler || state.hero || (state.own && (state.own.name || state.own.brawler)) || "";
        var op = ob ? profileOf(ob) : null;
        if (op && op.r > 0) { out = op.r; src = "table brawler"; }
      } catch (_) {}
    }
    if (!out) out = opts.range;
    try { state.__vbOwnSrc = src; } catch (_) {}
    return out;
  }
  function hpFracOf(state) {
    try {
      var a = state.ownHp != null ? state.ownHp : (state.hp != null ? state.hp : null);
      var b = state.ownMaxHp != null ? state.ownMaxHp : (state.maxHp != null ? state.maxHp : null);
      if (a != null && b > 0) return Math.max(0, Math.min(1, a / b));
      var f = state.ownHpFrac != null ? state.ownHpFrac : state.hpFrac;
      if (typeof f === "number" && isFinite(f)) return Math.max(0, Math.min(1, f));
    } catch (_) {}
    return 1;
  }
  function reloadingOf(state) {
    try { return state.ownReloading === true || state.reloading === true || state.ownAmmo === 0 || state.ammo === 0; } catch (_) { return false; }
  }
  function mapCenterOf(state) {
    try {
      var mc = pt(state.mapCenter);
      if (mc) return mc;
      var ms = state.mapSize;
      if (ms && ms.w > 0 && ms.h > 0) return [ms.w / 2, ms.h / 2];
      if (ms && ms[0] > 0 && ms[1] > 0) return [ms[0] / 2, ms[1] / 2];
      var g = E.gridOf(state);
      if (g && g.__bounds && g.__bounds.w > 0 && g.__bounds.h > 0) return [g.__bounds.w * TILE / 2, g.__bounds.h * TILE / 2];
    } catch (_) {}
    return [0, 0];
  }
  function wallFree(state, ox, oy, orad, step, ang, ticks) {
    var grid = E.gridOf(state);
    if (!grid) return true;
    try { return !P.dirBlocked(grid, ox, oy, orad, step, ang * D2R, ticks); } catch (_) { return true; }
  }
  function hazardFree(hz, ox, oy, orad, step, ang, ticks) {
    if (!hz || !hz.length) return true;
    var ux = Math.cos(ang * D2R), uy = Math.sin(ang * D2R);
    for (var t = 1; t <= ticks; t++) {
      var px = ox + ux * step * t, py = oy + uy * step * t;
      for (var i = 0; i < hz.length; i++) {
        var H = hz[i];
        var ts = t * E.TICK;
        if (H.ttl > 0 && ts > H.ttl) continue;
        var hx = H.x + H.vx * ts, hy = H.y + H.vy * ts;
        if (Math.hypot(px - hx, py - hy) < H.r + orad + 60) return false;
      }
    }
    return true;
  }
  function freeAngle(state, hz, ox, oy, orad, step, ang, ticks) {
    var offs = [0, 20, -20, 40, -40, 60, -60, 90, -90, 120, -120, 150, -150, 180];
    for (var i = 0; i < offs.length; i++) {
      var a = ang + offs[i];
      if (wallFree(state, ox, oy, orad, step, a, ticks) && hazardFree(hz, ox, oy, orad, step, a, ticks)) return a;
    }
    return ang + 180;
  }
  function tileBlocked(grid, x, y) { return E.isBlocked(grid, Math.floor(x / TILE), Math.floor(y / TILE)); }
  // Ligne de vue : aucun mur entre (x0,y0) et (x1,y1), avec marge laterale (comme BRF, 14 px).
  function losFree(grid, x0, y0, x1, y1, margin) {
    if (!grid) return true;
    var dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
    if (!isFinite(d)) return false; // v50 audit : NaN / Infinity = pas de ligne de vue fiable
    if (!(d > 0)) return true;
    var m = margin == null ? opts.losMargin : margin;
    var ux = dx / d, uy = dy / d, px = -uy * m, py = ux * m;
    var n = Math.ceil(d / opts.losStep);
    if (!isFinite(n) || n > 512) n = 512; // v50 audit : iterations bornees
    for (var i = 2; i < n; i++) {
      var f = i / n, x = x0 + dx * f, y = y0 + dy * f;
      if (tileBlocked(grid, x, y)) return false;
      if (m > 0 && (tileBlocked(grid, x + px, y + py) || tileBlocked(grid, x - px, y - py))) return false;
    }
    return true;
  }
  // ---------- grille : A* (8 directions) avec evasion du gaz ----------
  function tileOf(grid, x, y) {
    var b = (grid && grid.__bounds) || {};
    var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
    if (tx > 80) tx = 80; if (ty > 80) ty = 80;
    var ix = Math.floor(x / TILE), iy = Math.floor(y / TILE);
    return [Math.max(0, Math.min(tx - 1, ix)), Math.max(0, Math.min(ty - 1, iy)), tx, ty];
  }
  function nearestFreeTile(grid, ix, iy, tx, ty, maxR) {
    if (ix < 0 || iy < 0 || ix >= tx || iy >= ty) return null;
    if (!E.isBlocked(grid, ix, iy)) return [ix, iy];
    for (var r = 1; r <= (maxR || 6); r++) {
      for (var dx = -r; dx <= r; dx++) {
        for (var dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          var nx = ix + dx, ny = iy + dy;
          if (nx < 0 || ny < 0 || nx >= tx || ny >= ty) continue;
          if (!E.isBlocked(grid, nx, ny)) return [nx, ny];
        }
      }
    }
    return null;
  }
  // Retourne { path: [[x,y],...], nodes } ; path vide si pas de chemin.
  function findPath(grid, sx, sy, gx, gy, gas) {
    if (!grid) return { path: [], nodes: 0 };
    var s = tileOf(grid, sx, sy), g = tileOf(grid, gx, gy);
    var tx = s[2], ty = s[3];
    var st = nearestFreeTile(grid, s[0], s[1], tx, ty, 3);
    var gl = nearestFreeTile(grid, g[0], g[1], tx, ty, 6);
    if (!st || !gl) return { path: [], nodes: 0 };
    var N = tx * ty;
    if (N > _aN) return { path: [], nodes: 0 };
    stats.pathCalls++;
    var gScore = _gScore, fScore = _fScore, came = _came, closed = _closed;
    gScore.fill(1e9, 0, N); fScore.fill(1e9, 0, N); came.fill(-1, 0, N); closed.fill(0, 0, N);
    function openOut(ix, iy) {
      if (!gas || !(gas.r > 0)) return false;
      return Math.hypot(ix * TILE + TILE / 2 - gas.x, iy * TILE + TILE / 2 - gas.y) > gas.r * opts.gasMargin;
    }
    // tas binaire simple (indices de tuiles, priorite f) : tampon reutilise
    var heap = _heap, hn = 0;
    function push(idx) { heap[hn] = idx; var i = hn++; while (i > 0) { var p = (i - 1) >> 1; if (fScore[heap[p]] <= fScore[heap[i]]) break; var tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp; i = p; } }
    function pop() {
      var top = heap[0]; hn--; if (hn > 0) { heap[0] = heap[hn]; var i = 0; while (true) { var l = i * 2 + 1, rr = l + 1, m = i; if (l < hn && fScore[heap[l]] < fScore[heap[m]]) m = l; if (rr < hn && fScore[heap[rr]] < fScore[heap[m]]) m = rr; if (m === i) break; var tmp = heap[m]; heap[m] = heap[i]; heap[i] = tmp; i = m; } } return top;
    }
    var sIdx = st[0] * ty + st[1], gIdx = gl[0] * ty + gl[1];
    gScore[sIdx] = 0; fScore[sIdx] = Math.hypot(st[0] - gl[0], st[1] - gl[1]);
    push(sIdx);
    var nodes = 0, found = false;
    var DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
    while (hn > 0 && nodes < opts.searchNodes) {
      var cur = pop();
      if (closed[cur]) continue;
      closed[cur] = 1; nodes++;
      if (cur === gIdx) { found = true; break; }
      var cx = (cur / ty) | 0, cy = cur % ty;
      for (var k = 0; k < 8; k++) {
        var nx = cx + DIRS[k][0], ny = cy + DIRS[k][1];
        if (nx < 0 || ny < 0 || nx >= tx || ny >= ty) continue;
        var ni = nx * ty + ny;
        if (closed[ni]) continue;
        if (E.isBlocked(grid, nx, ny)) continue;
        if (openOut(nx, ny)) continue; // tuile dans le gaz : interdite
        if (DIRS[k][0] && DIRS[k][1]) {
          // pas de coupe de coin en diagonale
          if (E.isBlocked(grid, cx + DIRS[k][0], cy) || E.isBlocked(grid, cx, cy + DIRS[k][1])) continue;
        }
        var ng = gScore[cur] + DIRS[k][2];
        if (ng < gScore[ni]) {
          came[ni] = cur; gScore[ni] = ng;
          fScore[ni] = ng + Math.hypot(nx - gl[0], ny - gl[1]);
          push(ni);
        }
      }
    }
    if (!found) return { path: [], nodes: nodes };
    var rev = [], ci = gIdx, guard = 0;
    while (ci >= 0 && guard++ < 5000) { rev.push([(ci / ty) | 0, ci % ty]); if (ci === sIdx) break; ci = came[ci]; }
    rev.reverse();
    var path = [];
    for (var p = 1; p < rev.length; p++) path.push([rev[p][0] * TILE + TILE / 2, rev[p][1] * TILE + TILE / 2]);
    return { path: path, nodes: nodes };
  }
  // Chemin lisse : point le plus loin du chemin visible sans mur depuis la position.
  function smoothWaypoint(grid, ox, oy, orad, path) {
    if (!path || !path.length) return null;
    var pick = path[0];
    for (var i = 1; i < path.length && i < 4; i++) {
      if (!losFree(grid, ox, oy, path[i][0], path[i][1], orad * 0.6)) break;
      pick = path[i];
    }
    return pick;
  }

  // ---------- KillAura (etat d'attaque, comme BRF) ----------
  function auraOf(state, tgt, orng, hp, losOk, reloading, grid) {
    if (!(orng > 0)) return "NO RANGE";
    if (!tgt) return "AIR";
    var d = tgt.d;
    if (d > orng * 1.35) return "FAR";
    if (reloading) return "RELOAD";
    if (!losOk) return "WALL";
    if (hp > 0 && hp < 0.35 && d > 1500) return "REGEN";
    if (d <= orng) return "FIRE";
    return "AMMO";
  }
  // ---------- score des cibles (comme BRF 0x90c) ; v28 : bonus de verrouillage plus fort, cible conservee ----------
  var BASE_SCORE = { kill: 230, wallkill: 230, wallbreak: 210, fight: 210, hit: 150, group: 150 };
  function scoreTargets(list, ox, oy, orng, grid, hp, now, aimAng) {
    var out = [], BASE = BASE_SCORE;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.visible === false) continue; // ennemi non visible = position memorisee -> SEARCH, pas de combat fantome
      var d = Math.hypot(e.x - ox, e.y - oy);
      if (!isFinite(d) || d > orng * 1.35) continue; // v50 audit : rejette NaN / Infinity
      var losOk = losFree(grid, ox, oy, e.x, e.y, opts.losMargin);
      var bush = isInBush(grid, e);
      var clearShot = losOk ? true : (bush ? hasClearShot(grid, ox, oy, e, opts.losMargin) : false);
      var low = e.hpFrac >= 0 && (e.hpFrac <= opts.lowEnemyHp || (e.hp > 0 && e.hp <= opts.lowEnemyAbs));
      var seen = losOk || clearShot;
      var type;
      if (seen) type = low ? "kill" : (d <= orng * 0.7 ? "fight" : (d <= orng ? "hit" : "group"));
      else type = low ? "wallkill" : "wallbreak";
      var hitBonus = seen ? 20 : 0;
      var sc = BASE[type] + hitBonus - (e.hpFrac >= 0 ? e.hpFrac * 10 : 0) - (d / orng) * 5;
      // v29 : score continu - plus proche du reticule, plus dangereuse (portee), tirable dans un buisson
      if (aimAng != null) {
        var angE = Math.atan2(e.y - oy, e.x - ox) * R2D;
        var da = ((angE - aimAng + 540) % 360) - 180;
        sc += Math.cos(da * D2R) * 9;
      }
      if (e.range > 0 && e.range + 120 >= d) sc += 6;
      if (low && seen) sc += 4;
      if (bush && seen) sc += 3;
      if (lastTarget != null && e.id === lastTarget && now - lastT < opts.targetHoldMs) sc += opts.holdBonus;
      out.push({ id: e.id, name: e.name || "", x: e.x, y: e.y, vx: e.vx || 0, vy: e.vy || 0, d: d, hpFrac: e.hpFrac, low: low, los: losOk, clearShot: clearShot, bush: bush, type: type, score: sc, visible: e.visible !== false,
        range: e.range > 0 ? e.range : 0, br: e.br > 0 ? e.br : 40, tank: !!e.tank, melee: !!e.melee });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return out;
  }
  function predictAim(state, t, orng) {
    var bs = opts.bulletSpeed;
    try { if (state && state.__vbShot && state.__vbShot.speed > 0) bs = state.__vbShot.speed; } catch (_) {}
    if (!(bs > 0)) bs = opts.bulletSpeed;
    var ox = lastState ? lastState.ox : 0, oy = lastState ? lastState.oy : 0;
    var t0 = 0, px = t.x, py = t.y;
    for (var i = 0; i < 10; i++) {
      px = t.x + t.vx * t0; py = t.y + t.vy * t0;
      var nt = Math.hypot(px - ox, py - oy) / bs;
      if (!isFinite(nt) || nt < 0) nt = 0;
      if (nt > opts.maxLeadT) nt = opts.maxLeadT;
      t0 = nt;
    }
    return { x: t.x + t.vx * t0, y: t.y + t.vy * t0, t: t0 };
  }

  function plan(state, col, ownPos, ownSpd, ownRad, cfg) {
    var now = Date.now();
    stats.plan++;
    var ox = ownPos ? ownPos[0] : 0, oy = ownPos ? ownPos[1] : 0, i;
    if (typeof ox !== "number" || !isFinite(ox)) ox = 0; // v50 audit : position joueur assainie
    if (typeof oy !== "number" || !isFinite(oy)) oy = 0;
    if (typeof ownRad !== "number" || !(ownRad > 0) || !isFinite(ownRad)) ownRad = 40; // v50 audit : rayon joueur assaini
    var grid = E.gridOf(state);
    var step = ownSpd * E.TICK; if (!(step > 0)) step = 27;
    var orng = ownRangeOf(state);
    var hp = hpFracOf(state);
    var mode = normMode(state);
    var center = mapCenterOf(state);
    var hz = [];
    try { hz = (col && col.hazardsRaw) || E.collectHazards(state) || []; } catch (_) { hz = []; }
    var reloading = reloadingOf(state);

    // ---- 1. ennemis : memoire + vitesse ----
    var vis = (col && col.enemies) || [];
    var seen = {};
    for (i = 0; i < vis.length; i++) {
      var e = vis[i];
      if (!e || typeof e.x !== "number" || typeof e.y !== "number" || !isFinite(e.x) || !isFinite(e.y)) continue; // v50 audit : ennemi non fini ignore
      var id = e.id != null ? String(e.id) : ("e" + i);
      var prev = memory[id], vx = 0, vy = 0;
      if (prev && now > prev.t) {
        var dt = (now - prev.t) / 1000;
        if (dt > 0.02 && dt < 2) { vx = (e.x - prev.x) / dt; vy = (e.y - prev.y) / dt; }
        else { vx = prev.vx; vy = prev.vy; }
      }
      // v34 : entree memoire reutilisee (plus d'objet par ennemi et par plan)
      var mm2 = memory[id];
      if (!mm2) { mm2 = memory[id] = { x: 0, y: 0, t: 0, vx: 0, vy: 0, hpFrac: -1, hp: 0, tank: false, melee: false, range: 0, br: 40, name: "", bush: 0 }; }
      mm2.x = e.x; mm2.y = e.y; mm2.t = now; mm2.vx = vx; mm2.vy = vy; mm2.hpFrac = e.hpFrac; mm2.hp = e.hp || 0;
      mm2.tank = !!e.tank; mm2.melee = !!e.melee; mm2.range = e.range > 0 ? e.range : 0; mm2.br = e.br > 0 ? e.br : 40;
      mm2.name = e.name || e.brawler || "";
      mm2.bush = (e.bush === true || e.inBush === true || e.hidden === true || e.hiddenInBush === true || e.stealth === true) ? 1 : 0;
      seen[id] = 1;
    }
    var known = [];
    for (var mid in memory) {
      var m = memory[mid];
      var age = now - m.t;
      if (age > opts.memMs) { delete memory[mid]; continue; }
      var visible = !!seen[mid];
      var ageS = age / 1000;
      var px = m.x + (visible ? 0 : m.vx * Math.min(ageS, 1.5) * 0.6);
      var py = m.y + (visible ? 0 : m.vy * Math.min(ageS, 1.5) * 0.6);
      known.push({ id: mid, name: m.name || "", bush: m.bush || 0, x: px, y: py, vx: visible ? m.vx : 0, vy: visible ? m.vy : 0, hpFrac: m.hpFrac, hp: m.hp,
        range: m.range || 0, br: m.br || 40, tank: !!m.tank, melee: !!m.melee,
        visible: visible, age: age, d: Math.hypot(px - ox, py - oy) });
    }
    known.sort(function (a, b) { return a.d - b.d; });
    var tgt = known.length ? known[0] : null;

    // ---- 2. gaz (mode showdown / zone) ----
    var gasP = pt(state.gas || state.gasCenter || state.poison || state.safeZone || state.showdownZone);
    var gasR = 0;
    try {
      var go = state.gas || state.poison || state.safeZone || state.showdownZone;
      if (go) gasR = go.r || go.radius || go[2] || 0;
    } catch (_) { gasR = 0; }
    var gas = (gasP && gasR > 0) ? { x: gasP[0], y: gasP[1], r: gasR } : null;
    var dGas = gas ? Math.hypot(ox - gas.x, oy - gas.y) : 0;
    var outOfGas = !!(gas && dGas > gas.r * opts.gasMargin);

    // ---- 3. cibles scorees + verrouillage (v28 : la cible choisie est gardee targetHoldMs) ----
    var ownName = "";
    try {
      ownName = bkey(state.ownName || state.brawler || state.brawlerName || state.ownBrawler || state.hero || (state.own && (state.own.name || state.own.brawler)) || "");
    } catch (_) {}
    // v3 : profil du brawler joue (table ou lecture du jeu) : classe, vitesse, sante
    var ownProf = ownName ? profileOf(ownName) : null;
    if (ownProf && !ownProf.c) ownProf = null;
    var ownCls = ownProf ? ownProf.c : (orng <= 600 ? "melee" : (orng >= 1600 ? "long" : "mid"));
    if (ownCls === "thrower") ownCls = "mid";
    var ownSpdEff = ownSpd > 0 ? ownSpd : (ownProf && ownProf.s > 0 ? ownProf.s : opts.ownSpeedRef);
    if (!(ownSpdEff > 0) || !isFinite(ownSpdEff)) ownSpdEff = opts.ownSpeedRef;
    var ownSpdFactor = 1 - (ownSpdEff - opts.ownSpeedRef) / 8000;
    if (!(ownSpdFactor >= 0.94)) ownSpdFactor = 0.94; else if (ownSpdFactor > 1.06) ownSpdFactor = 1.06;
    var aimAng = aimAngleOf(state);
    var scored = scoreTargets(known, ox, oy, orng, grid, hp, now, aimAng);
    var best = null;
    if (scored.length) {
      best = scored[0];
      // verrou : la cible en cours est gardee targetHoldMs tant qu'elle reste valide (elle ne disparait pas du score)
      if (lastTarget != null && now - lastT < opts.targetHoldMs && best.id !== lastTarget) {
        for (i = 0; i < scored.length; i++) {
          if (scored[i].id === lastTarget) { best = scored[i]; break; }
        }
      }
    }
    var farTgt = null;
    if (!best) for (i = 0; i < known.length; i++) { if (known[i].visible && known[i].d > orng * 1.35) { farTgt = known[i]; break; } }
    var tgtRef = best || farTgt || tgt;
    var losOk = tgtRef ? losFree(grid, ox, oy, tgtRef.x, tgtRef.y, opts.losMargin) : false;
    var aura = auraOf(state, tgtRef, orng, hp, losOk, reloading, grid);
    lastState = { ox: ox, oy: oy };

    // ---- 3a2. v3 : menaces multi-ennemis (somme ponderee, barycentre, plus dangereux) ----
    _thN = 0; _thBX = 0; _thBY = 0; _thTotal = 0; _thMaxWant = 0; _thTopId = ""; _thTopIdx = -1;
    for (i = 0; i < known.length && _thN < _MAXTH; i++) {
      var TK = known[i];
      if (!TK) continue;
      var tR = enemyReachOf(TK);
      var tTy = enemyTypeOf(TK); if (!tTy) tTy = "mid";
      var tTw = TYPE_W[tTy] || 1;
      var tHp = TK.hpFrac >= 0 ? Math.max(0, Math.min(1, TK.hpFrac)) : 1;
      var tHw = 0.5 + 0.5 * tHp;
      var tVis = TK.visible ? 1 : opts.rememberWeight;
      var tD = TK.d > 1 ? TK.d : 1;
      var tSc = tTw * tHw * tVis / (1 + (tD * tD) / (opts.enemyMid * opts.enemyMid));
      var ti = _thN++;
      _thX[ti] = TK.x; _thY[ti] = TK.y; _thR[ti] = tR; _thW[ti] = tSc; _thTW[ti] = tTw; _thHP[ti] = tHw; _thVis[ti] = tVis; _thRef[ti] = TK;
      _thBX += tSc * TK.x; _thBY += tSc * TK.y; _thTotal += tSc;
      if (_thTopIdx < 0 || tSc > _thW[_thTopIdx]) { _thTopIdx = ti; _thTopId = TK.id; }
    }
    if (_thTotal > 0) { _thBX /= _thTotal; _thBY /= _thTotal; }
    for (i = 0; i < _thN; i++) { var tw0 = wantDist(_thRef[i]); _thWant[i] = tw0; if (tw0 > _thMaxWant) _thMaxWant = tw0; }

    // ---- 3b. v30 : LIRE + PREDIRE (ping inclus) + etat de recul + champ de cout ----
    var pingS = pingSecondsOf(state);
    var nearestV = null;
    for (i = 0; i < known.length; i++) { if (known[i].visible) { nearestV = known[i]; break; } }
    var lowHp = hp > 0 && hp < opts.lowHp && best && best.d < 0.8 * orng + 150;
    var veryLow = hp > 0 && hp < opts.veryLowHp && nearestV && nearestV.d < 1150;
    var vsTank = best && (best.tank || best.melee) && hp < 0.7 && best.d < 0.6 * orng;
    // hysteresis de recul : on entre sous le seuil, on ne sort qu'au-dessus de retreatCalm
    if (!retreating) retreating = !!(veryLow || lowHp || vsTank);
    else if (hp >= opts.retreatCalm && (!nearestV || nearestV.d > 0.6 * orng)) retreating = false;
    var inFixedHazard = false;
    if (hz && hz.length) {
      for (i = 0; i < hz.length; i++) {
        var HZ0 = hz[i]; if (!HZ0 || HZ0.moving) continue;
        if (Math.hypot(ox - HZ0.x, oy - HZ0.y) < HZ0.r + ownRad) { inFixedHazard = true; break; }
      }
    }
    var preGas = outOfGas || inFixedHazard;
    var fieldTgt = (!preGas && !retreating && best) ? best : null;
    var targetPredX = fieldTgt ? fieldTgt.x + (fieldTgt.vx || 0) * pingS : 0;
    var targetPredY = fieldTgt ? fieldTgt.y + (fieldTgt.vy || 0) * pingS : 0;
    var wantField = fieldTgt ? wantDistMulti(fieldTgt) : 0;
    var killField = !!(fieldTgt && (fieldTgt.type === "kill" || fieldTgt.type === "wallkill"));
    ensureField(state, grid, ox, oy, orng, hp, reloading, known, best, gas, hz, targetPredX, targetPredY, wantField, killField, now, ownRad, !!fieldTgt, step, ownSpd, pingS);
    var lootSpot = null, lootWorth = false;
    if (!preGas && !retreating) {
      lootSpot = findLoot(state, ox, oy);
      if (lootSpot.found) {
        var lc = fieldCostAt(lootSpot.x, lootSpot.y);
        lootSpot.cost = lc;
        lootWorth = lc >= 0 && lc <= opts.lootValue;
      }
    }

    // ---- 4. buts utilitaires ----
    function awayPoint(dist) {
      var ax = 0, ay = 0;
      for (var q = 0; q < known.length; q++) {
        var K = known[q];
        var dx = ox - K.x, dy = oy - K.y, dd = Math.hypot(dx, dy) || 1;
        var wgt = (1 / (dd * dd)) * (K.visible ? 1 : 0.8);
        ax += dx / dd * wgt; ay += dy / dd * wgt;
      }
      if (Math.hypot(ax, ay) < 1e-9) {
        ax = center[0] - ox; ay = center[1] - oy;
        if (Math.hypot(ax, ay) < 1) { ax = 1; ay = 0; }
      }
      var al = Math.hypot(ax, ay) || 1;
      return [ox + ax / al * dist, oy + ay / al * dist];
    }
    function fleeGoal() {
      var bestG = null, bestScore = -1e18;
      var bgx = ox - _thBX, bgy = oy - _thBY, bgl = Math.hypot(bgx, bgy) || 1;
      var mid2 = opts.enemyMid * opts.enemyMid;
      for (var s = 0; s < 24; s++) {
        var a = s * 15;
        var ux = Math.cos(a * D2R), uy = Math.sin(a * D2R);
        var nx = ox + ux * 700, ny = oy + uy * 700;
        var clear = 1e9, cum = 0;
        for (var q = 0; q < _thN; q++) {
          var ddx = nx - _thX[q], ddy = ny - _thY[q];
          var d2 = ddx * ddx + ddy * ddy;
          // v3 : somme des dangers ponderes (le plus proche / le plus dangereux pese plus)
          cum += _thTW[q] * _thHP[q] * _thVis[q] / (1 + d2 / mid2);
          var c = Math.sqrt(d2) - (_thR[q] > 0 ? _thR[q] : orng * 0.88);
          if (c < clear) clear = c;
        }
        // v3 : s'eloigner du barycentre pondere des menaces (ne pas rester entre deux)
        var align = (ux * bgx + uy * bgy) / bgl;
        var score = -cum * 900 + Math.min(clear, 900) * 0.35 + align * 180;
        if (!wallFree(state, ox, oy, ownRad, step, a, 18)) score -= 100000;
        if (hz.length && !hazardFree(hz, ox, oy, ownRad, step, a, 18)) score -= 200000;
        if (gas && Math.hypot(nx - gas.x, ny - gas.y) < gas.r * 0.6) score -= 50000;
        score -= 0.08 * Math.hypot(nx - center[0], ny - center[1]);
        // v29 : preferer une fuite qui longe un mur / buisson
        if (grid && tileNearWallOrBush(grid, nx, ny) === 1) score += 60;
        if (score > bestScore) { bestScore = score; bestG = [nx, ny]; }
      }
      return bestG || awayPoint(700);
    }
    // Distance de combat visee : classe du brawler JOUE, portee/vitesse/vie, portee ENNEMIE lue ou table,
    // type de l'ennemi (tank / courte portee / moyenne / longue / lanceur) et lecons.
    function ownBaseWant() {
      if (ownCls === "melee") return ownRad + 150;
      if (ownCls === "tank") return Math.max(ownRad + 150, 0.32 * orng);
      if (ownCls === "short") return 0.55 * orng;
      if (ownCls === "long") return 0.80 * orng;
      return 0.66 * orng;
    }
    function wantDist(t) {
      var base = ownBaseWant() * ownSpdFactor;
      var want = base;
      var er = enemyReachOf(t);
      var eTy = enemyTypeOf(t);
      var ownC = ownName ? lessons.cautionFor(ownName) : 0;
      var enC = (t && t.name) ? lessons.cautionFor(bkey(t.name)) : 0;
      var caution = Math.min(opts.cautionMax, ownC * 0.5 + enC);
      var edge = opts.rangeEdge * orng; // bord de notre propre portee utile
      if (er > 0) {
        // v4 : distance de securite = hors de la portee ennemie (+ marge + prudence)
        var safe = er + opts.safeMargin + caution;
        // v4 : ennemi "a distance" = sniper (long), lanceur (thrower) ou tireur qui porte PLUS LOIN que nous
        var longShooter = (eTy === "long" || eTy === "thrower" || er > orng);
        if (longShooter) {
          // si on peut rester hors de sa portee tout en tirant : on s'y tient ;
          // sinon (il porte plus loin que nous) : on tient la limite de NOTRE portee, sans avancer
          want = safe <= edge ? Math.max(base, safe) : edge;
        } else if (er >= orng) {
          // meme portee ou presque (tireur moyen contre nous) : regle v3 conservee
          if (caution > 0) want = Math.min(edge, base + caution * 0.5);
        } else if (safe <= edge) {
          // on depasse la portee ennemie : rester hors de sa portee avec la marge de securite
          // (v4 : plus de poussee a er + 50 a vie haute, on garde la marge)
          want = Math.max(base, safe);
        } else if (er >= base - 50) {
          // portees qui se chevauchent : viser le bord de notre portee, jamais au-dela de la securite
          want = edge;
        } else if (safe < base) {
          want = safe;
        }
      } else if (caution > 0) {
        want = Math.min(want + caution * 0.5, edge);
      }
      // tank / courte portee : distance de securite hors de leur portee
      if (t && (t.tank || eTy === "tank")) {
        want = Math.max(want, 0.85 * orng);
        if (er > 0) want = Math.max(want, er + 120 + caution);
      } else if (eTy === "short") {
        want = Math.max(want, 0.72 * orng);
        if (er > 0) want = Math.max(want, er + 150 + caution);
      } else if (eTy === "thrower") {
        if (er > 0) want = Math.max(want, Math.min(0.88 * orng, er + 80 + caution));
      }
      // propre vie basse : garder un peu plus de distance
      if (hp > 0 && hp < opts.hpCautious && ownCls !== "tank" && ownCls !== "melee") {
        want = Math.min(edge, want + opts.hpCautiousPx);
      }
      want = Math.max(want, ownRad + 120);
      want = Math.min(want, edge);
      if (!isFinite(want)) want = Math.max(ownRad + 120, Math.min(0.66 * orng, 1800)); // v50 audit : distance toujours finie
      return want;
    }
    // v3 : distance multi-ennemis : cible principale + le plus dangereux (tous ennemis peses)
    function wantDistMulti(t) {
      var w = wantDist(t);
      if (_thN > 1 && _thMaxWant > w) w = _thMaxWant;
      var cap = opts.rangeEdge * orng;
      if (w > cap) w = cap;
      return w;
    }
    function bandOf(t, want) {
      var half = orng <= 600 ? 60 : opts.comfortHalf;
      return [Math.max(ownRad + 60, want - half), Math.min(0.95 * orng, want + half)];
    }
    function combatGoal(t) {
      if (!t || !isFinite(t.x) || !isFinite(t.y)) return [ox, oy]; // v50 audit : but toujours fini
      var want = wantDist(t), bd = bandOf(t, want);
      var dx = ox - t.x, dy = oy - t.y, d = Math.hypot(dx, dy) || 1;
      var tlos = losFree(grid, ox, oy, t.x, t.y, opts.losMargin);
      if (d < bd[0]) {
        // trop pres : reculer droit a l'oppose de l'ennemi (jamais vers lui)
        return [t.x + dx / d * (bd[1] + 40), t.y + dy / d * (bd[1] + 40)];
      }
      if (d > bd[1]) {
        // trop loin : approcher jusqu'a la distance visee
        return [t.x + dx / d * want, t.y + dy / d * want];
      }
      // dans la bande : strafe autour de l'ennemi a distance constante (sens garde, change rarement)
      if (!tlos) {
        // mur entre nous et la cible : chercher un cote qui voit la cible et est libre
        for (var s = 1; s <= 6; s++) {
          for (var sign = -1; sign <= 1; sign += 2) {
            var a = Math.atan2(dy, dx) + sign * strafeDir * (0.35 * s);
            var cx = t.x + Math.cos(a) * want, cy = t.y + Math.sin(a) * want;
            if (losFree(grid, cx, cy, t.x, t.y, opts.losMargin) && !E.blockedAt(grid, cx, cy, ownRad)) return [cx, cy];
          }
        }
        return [t.x, t.y];
      }
      var a2 = Math.atan2(dy, dx) + strafeDir * 0.32;
      return [t.x + Math.cos(a2) * want, t.y + Math.sin(a2) * want];
    }

    // ---- 5. machine d'etat (v28 : priorite au combat, sinon objectif / patrouille) ----
    var st = "ROAM", goal = null, why = "", fire = false, coverUsed = "";
    var wantV = best ? wantDistMulti(best) : (nearTgtWant(farTgt || tgt));
    function nearTgtWant(t) { return t ? wantDist(t) : 0; }
    // machine a 8 etats, ordre strict : GAS > RETREAT > KILL > FIGHT > LOOT > HUNT > SEARCH > ROAM
    if (outOfGas || inFixedHazard) {
      st = "GAS";
      if (outOfGas) {
        var gd = Math.hypot(ox - gas.x, oy - gas.y) || 1;
        goal = [gas.x + (ox - gas.x) / gd * gas.r * 0.55, gas.y + (oy - gas.y) / gd * gas.r * 0.55];
        why = "hors zone sure (d=" + Math.round(dGas) + " > " + Math.round(gas.r * opts.gasMargin) + "): retour dans le gaz";
      } else {
        var hzCur = null;
        for (i = 0; i < hz.length; i++) { var HZC = hz[i]; if (!HZC || HZC.moving) continue; if (Math.hypot(ox - HZC.x, oy - HZC.y) < HZC.r + ownRad) { hzCur = HZC; break; } }
        if (hzCur) {
          var hdx = ox - hzCur.x, hdy = oy - hzCur.y, hdl = Math.hypot(hdx, hdy) || 1;
          goal = [hzCur.x + hdx / hdl * (hzCur.r + 240), hzCur.y + hdy / hdl * (hzCur.r + 240)];
        } else goal = [ox, oy];
        why = "dans un danger du decor: sortie en priorite";
      }
    } else if (best && (best.los || best.clearShot) && best.d <= orng * 1.02) {
      fire = true;
    }
    if (!goal) {
      if (retreating) {
        st = "RETREAT"; goal = fleeGoal();
        why = "recul: " + (veryLow ? "vie tres basse " : (lowHp ? "vie basse " : "contre tank/corps a corps ")) + Math.round(hp * 100) + "%, ennemi a " + Math.round(best ? best.d : (nearestV ? nearestV.d : 0)) + " px";
      } else if (best && (best.type === "kill" || best.type === "wallkill")) {
        st = "KILL"; goal = combatGoal(best);
        why = "combat " + best.id + " (bas en vie): d=" + Math.round(best.d) + ", vise " + Math.round(wantV) + ", portee " + Math.round(orng) + ", " + (best.los ? "ligne de vue OK" : "contourne le mur");
      } else if (best) {
        var w0 = wantV, bd0 = bandOf(best, w0);
        // hysteresis de bande : une fois dans la bande, on y reste avec une marge de bandHyst
        var loE = bd0[0], hiE = bd0[1], sameT = bandHoldId === best.id;
        if (sameT && bandHold) { loE -= opts.bandHyst; hiE += opts.bandHyst; }
        else if (sameT) { loE += 15; hiE -= 15; }
        var inBand = best.d >= loE && best.d <= hiE && best.los;
        bandHold = inBand; bandHoldId = best.id;
        st = inBand ? "KEEP" : "FIGHT";
        // v29 : couvert / peek quand on ne tire pas (rechargement ou pas de ligne de vue)
        if (opts.coverPeek && grid && best.d <= orng * 1.05) {
          if (reloading) {
            var cs = findCoverSpot(grid, ox, oy, ownRad, best, orng, hz, gas);
            if (cs) { goal = cs; coverUsed = " | couvert (rechargement)"; }
          } else if (!best.los && !best.clearShot) {
            var ps = findPeekSpot(grid, ox, oy, ownRad, best, w0, orng, hz, gas);
            if (ps) { goal = ps; coverUsed = " | peek: sortie de couvert pour tirer"; }
            else {
              var cs2 = findCoverSpot(grid, ox, oy, ownRad, best, orng, hz, gas);
              if (cs2) { goal = cs2; coverUsed = " | couvert (sans ligne de vue)"; }
            }
          }
        }
        if (!goal) goal = combatGoal(best);
        why = (st === "KEEP" ? "combat a distance " : (best.d < bd0[0] ? "trop pres: recul controle " : "approche: ")) + best.id + ", d=" + Math.round(best.d) + ", bande " + Math.round(bd0[0]) + "-" + Math.round(bd0[1]) + ", portee " + Math.round(orng) + ", killaura=" + aura + (best.los ? "" : ", sans ligne de vue") + (best.clearShot && !best.los ? ", tir dans le buisson" : "") + coverUsed;
      } else if (lootSpot && lootSpot.found && lootWorth) {
        st = "LOOT";
        goal = [lootSpot.x, lootSpot.y];
        why = "butin a " + Math.round(lootSpot.d) + " px: trajet " + r1(lootSpot.cost) + " <= valeur " + r1(opts.lootValue);
      } else if (farTgt) {
        st = "HUNT";
        goal = [farTgt.x, farTgt.y];
        why = "approche " + farTgt.id + ": d=" + Math.round(farTgt.d) + " > portee " + Math.round(orng);
      } else if (tgt && tgt.age < 2500) {
        st = "SEARCH";
        goal = [tgt.x, tgt.y];
        why = "recherche " + tgt.id + ": vu il y a " + Math.round(tgt.age) + " ms, d=" + Math.round(tgt.d);
      }
    }
    if (!goal) {
      // ROAM : objectif de mode si connu, sinon patrouille sur la carte
      var gc = null, objName = "", holdZone = false, zoneR = 0;
      try {
        if (mode === "gemgrab") {
          // v29 : prendre la gemme au sol la plus proche si la liste est fournie
          var gemList = null;
          if (Array.isArray(state.gems)) gemList = state.gems; else if (Array.isArray(state.gemList)) gemList = state.gemList;
          if (gemList && gemList.length) {
            var gp = null, gd2 = 1e18;
            for (var gi = 0; gi < gemList.length; gi++) {
              var gp2 = pt(gemList[gi]); if (!gp2) continue;
              var dg2 = Math.hypot(gp2[0] - ox, gp2[1] - oy);
              if (dg2 < gd2) { gd2 = dg2; gp = gp2; }
            }
            if (gp) { gc = gp; objName = "gemme la plus proche"; }
          }
          if (!gc) { gc = pt(state.gemCenter || state.gems || state.gemZone || state.objective); objName = "gemmes"; }
        }
        else if (mode === "brawlball") {
          var ball = pt(state.ball || state.Ball || state.ballPos || state.football);
          var eg = pt(state.enemyGoal || state.ballGoal || state.goal || state.enemyNet || state.targetGoal);
          var ownBall = state.hasBall === true || state.ownBall === true || state.ballOwned === true || state.ballOwner === "own" || state.ballOwner === "team";
          if (ownBall && eg) { gc = eg; objName = "ballon vers le but adverse (porte)"; }
          else if (ball) {
            gc = ball; objName = "ballon";
            if (eg && Math.hypot(ox - ball[0], oy - ball[1]) < 350) {
              var bx = eg[0] - ball[0], by = eg[1] - ball[1], bl = Math.hypot(bx, by) || 1;
              gc = [ball[0] + bx / bl * 350, ball[1] + by / bl * 350]; objName = "ballon vers le but adverse";
            }
          } else if (eg) { gc = eg; objName = "but adverse"; }
        }
        else if (mode === "hotzone") {
          gc = pt(state.hotZone || state.zone || state.captureZone || state.hotZoneCenter); objName = "zone chaude";
          var ho = state.hotZone || state.zone || state.captureZone;
          zoneR = (ho && (ho.r || ho.radius)) || (typeof state.hotZoneR === "number" && state.hotZoneR > 0 ? state.hotZoneR : 0) || 420;
          holdZone = true;
        }
        else if (mode === "heist") {
          gc = pt(state.enemySafe || state.enemyHeist || state.enemyVault); objName = "coffre ennemi";
          if (!gc) { gc = pt(state.enemyObjective || state.enemyBase); if (gc) objName = "objectif ennemi"; }
        }
        else if (gas) { gc = [gas.x, gas.y]; objName = "centre de la zone sure"; }
        else if (state.objective) { gc = pt(state.objective); objName = "objectif"; }
      } catch (_) { gc = null; }
      var distObj = gc ? Math.hypot(ox - gc[0], oy - gc[1]) : 1e9;
      var objArrive = (mode === "gemgrab" && /gemme/.test(objName)) ? 90 : 200;
      var needObj = !!gc && (holdZone ? distObj > zoneR * 0.55 : distObj > objArrive);
      if (gc && holdZone && !needObj) {
        // v29 : deja bien place dans la zone -> on tient la zone au lieu de partir en patrouille
        goal = gc; st = "ROAM";
        why = "objectif " + objName + ": tenue dans la zone (d=" + Math.round(distObj) + ", rayon " + Math.round(zoneR) + ")";
      } else if (needObj) {
        goal = gc; st = "ROAM";
        why = "objectif " + objName + ": d=" + Math.round(distObj);
      } else {
        // PATROUILLE : point de carte eloigne et libre ; change a l'arrivee (180 px) ou apres 2,8 s
        var pb = { w: 80, h: 80 };
        try { var gb = grid && grid.__bounds; if (gb && gb.w > 0 && gb.h > 0) pb = gb; } catch (_) {}
        var PW = pb.w * TILE, PH = pb.h * TILE;
        var patrolPts = [[0.5, 0.5], [0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7], [0.5, 0.25], [0.5, 0.75], [0.25, 0.5], [0.75, 0.5]];
        var patrolPt = function (p) {
          var x = p[0] * PW, y = p[1] * PH;
          if (grid && E.blockedAt(grid, x, y, 60)) return null;
          return [x, y];
        };
        var needNew = !patrol.goal || now - patrol.t > 2800 || Math.hypot(ox - patrol.goal[0], oy - patrol.goal[1]) < 180;
        if (needNew) {
          var pickP = null, pickI = -1, pickSc = -1e18;
          for (var pi = 0; pi < patrolPts.length; pi++) {
            if (pi === patrol.idx) continue;
            var fp = patrolPt(patrolPts[pi]);
            if (!fp) continue;
            var pd = Math.hypot(fp[0] - ox, fp[1] - oy);
            if (pd < 300) continue;
            var sc3 = Math.min(pd, 2500) - Math.abs(pd - 1100) * 0.25;
            if (sc3 > pickSc) { pickSc = sc3; pickP = fp; pickI = pi; }
          }
          if (!pickP) { pickP = patrolPt([0.5, 0.5]) || [PW / 2, PH / 2]; pickI = 0; }
          patrol.goal = pickP; patrol.idx = pickI; patrol.t = now;
        }
        goal = patrol.goal; st = "ROAM";
        why = "patrouille: point " + patrol.idx + "/" + patrolPts.length + ", d=" + Math.round(Math.hypot(goal[0] - ox, goal[1] - oy));
      }
    }

    // ---- 6. v30 : candidats chiffres + classement unique (esquive et deplacement ensemble) ----
    var items = null, zones = null;
    try { items = col && col.items ? col.items : null; zones = col && col.zones ? col.zones : null; } catch (_) { items = null; zones = null; }
    var dGoalCur = Math.hypot(goal[0] - ox, goal[1] - oy) / TILE;
    _cc.ox = ox; _cc.oy = oy; _cc.step = step; _cc.grid = grid; _cc.goalX = goal[0]; _cc.goalY = goal[1]; _cc.dGoalTile = dGoalCur * TILE; _cc.items = items; _cc.zones = zones; _cc.ownRad = ownRad;
    // menaces proches (precalculees une fois par plan) AVANT tout candidat : "Rester ici" et le but sont simules comme les autres
    collectThreats(ox, oy, items, zones, ownRad, step);
    var nearThreat = (_thrIN > 0 || _thrZN > 0);
    resetCands();
    // option "Rester ici" : cout negatif (bonus) quand on est bien place
    var stayBonus = 0, inBandNow = false;
    if (best) {
      var bdS = bandOf(best, wantV);
      inBandNow = best.d >= bdS[0] && best.d <= bdS[1] && best.los;
      if (!preGas && !retreating && inBandNow) stayBonus -= opts.stayBonus;
    } else if (!preGas && !retreating) stayBonus -= opts.stayBonus * 0.6;
    addCandidate(1, ox, oy, stayBonus, 1e6, 0);
    // but de l'etat courant
    var goalBonus = 0;
    if (coverUsed) goalBonus -= opts.coverBonus;
    else if (st !== "KEEP") goalBonus -= opts.goalBonus;
    var gKind = /couvert/.test(coverUsed) ? 6 : (/peek/.test(coverUsed) ? 7 : 2);
    addCandidate(gKind, goal[0], goal[1], goalBonus, 2e6 + tileIdXY(grid, goal[0], goal[1]), 0);
    // butin concurrent (etat LOOT, patrouille, recherche, chasse)
    if (lootSpot && lootSpot.found && lootWorth && (st === "LOOT" || st === "ROAM" || st === "SEARCH" || st === "HUNT")) {
      addCandidate(5, lootSpot.x, lootSpot.y, -opts.lootValue, 3e6 + tileIdXY(grid, lootSpot.x, lootSpot.y), 0);
    }
    // enjeu proche = couronne utile (detour / esquive)
    var wantRing = nearThreat || dGoalCur <= 4 || st === "FIGHT" || st === "KEEP" || st === "KILL" || st === "RETREAT";
    if (wantRing) {
      var nRing = opts.ringDirs === 4 ? 4 : 8;
      var ringStep = 360 / nRing;
      for (var ri2 = 0; ri2 < nRing; ri2++) {
        var ra = ri2 * ringStep;
        var rx2 = ox + Math.cos(ra * D2R) * TILE, ry2 = oy + Math.sin(ra * D2R) * TILE;
        addCandidate(3, rx2, ry2, 0, 4e6 + tileIdXY(grid, rx2, ry2), ra);
      }
    }
    // candidats d'esquive dans le meme classement que le deplacement
    if (nearThreat) addDodgeCandidates(ox, oy, ownRad, hz, grid);
    // classement unique et deterministe
    var chosen = _cands[0];
    for (i = 1; i < _candN; i++) { if (candBetter(_cands[i], chosen)) chosen = _cands[i]; }
    var changedPlan = !!(lastPlanCode && chosen.planCode !== lastPlanCode);
    lastPlanCode = chosen.planCode;
    // navigation vers la destination retenue : premier pas de l'inondation, repli A*
    var navGoal = [chosen.x, chosen.y];
    var pathLen = 0, pathNodes = 0;
    if (chosen.kind !== 1 && grid) {
      if (routeFirst(grid, ox, oy, chosen.x, chosen.y)) {
        navGoal = [_routeInfo.x, _routeInfo.y];
        pathLen = _routeInfo.len;
      } else if (chosen.kind === 2 || chosen.kind === 5 || chosen.kind === 6 || chosen.kind === 7) {
        // repli A* (but hors du rayon du champ), avec le meme cache que v33
        var pc = pathCache;
        var gtx = Math.floor(chosen.x / TILE), gty = Math.floor(chosen.y / TILE);
        var stx = Math.floor(ox / TILE), sty = Math.floor(oy / TILE);
        var pathRes;
        if (pc.res && pc.grid === grid && pc.gx === gtx && pc.gy === gty && pc.sx === stx && pc.sy === sty && (now - pc.t) < 300 && pc.res.path.length > 0) {
          pathRes = pc.res; stats.pathReuse++;
        } else {
          try { pathRes = findPath(grid, ox, oy, chosen.x, chosen.y, gas); } catch (_) { pathRes = { path: [], nodes: 0 }; }
          if (pathRes.path.length > 0 || !pc.res) { pc.grid = grid; pc.sx = stx; pc.sy = sty; pc.gx = gtx; pc.gy = gty; pc.t = now; pc.res = pathRes; }
        }
        pathLen = pathRes.path.length; pathNodes = pathRes.nodes;
        var wp = smoothWaypoint(grid, ox, oy, ownRad, pathRes.path);
        if (wp) navGoal = wp;
      }
    } else if (chosen.kind === 1) {
      // Rester ici : la direction reste celle du but (tenue de distance / strafe) ; le cout de rester gagne.
      navGoal = [goal[0], goal[1]];
      if (grid && st !== "FIGHT" && st !== "KEEP") {
        if (routeFirst(grid, ox, oy, goal[0], goal[1])) navGoal = [_routeInfo.x, _routeInfo.y];
      }
    }
    // but dans un danger fixe du decor : on le sort
    if (hz.length) {
      for (i = 0; i < hz.length; i++) {
        var HK = hz[i];
        if (HK.moving) continue;
        if (Math.hypot(navGoal[0] - HK.x, navGoal[1] - HK.y) < HK.r + 120) {
          var hax = ox - HK.x, hay = oy - HK.y, hal = Math.hypot(hax, hay) || 1;
          navGoal = [HK.x + hax / hal * (HK.r + 240), HK.y + hay / hal * (HK.r + 240)];
        }
      }
    }

    // ---- 7. direction : lissage (pas de tremblement) + anti-blocage ----
    var wantAng = Math.atan2(navGoal[1] - oy, navGoal[0] - ox) * R2D;
    if (!isFinite(wantAng)) wantAng = tgtRef ? Math.atan2(tgtRef.y - oy, tgtRef.x - ox) * R2D : ((now / 100) % 360);
    if (!isFinite(wantAng)) wantAng = 0;
    wantAng = norm360(wantAng);
    // anti-blocage : peu de mouvement pendant > 450 ms alors qu'un but existe -> changer de sens de strafe, une fois
    try {
      var lm = state.__vbBrLast;
      if (lm && now - lm.t > 450 && now - lm.t < 1100 && Math.hypot(ox - lm.x, oy - lm.y) < 22) {
        if (!state.__vbUnstickT || now - state.__vbUnstickT > 900) {
          state.__vbUnstickT = now;
          strafeDir = -strafeDir;
          why += " | deblocage: sens de strafe inverse";
        }
      }
      if (!lm || Math.hypot(ox - lm.x, oy - lm.y) >= 22 || now - lm.t > 1100) state.__vbBrLast = { x: ox, y: oy, t: now };
    } catch (_) {}
    var lastAng = lastState2.ang, ang = wantAng;
    if (typeof lastAng === "number" && isFinite(lastAng)) {
      var dA = ((wantAng - lastAng + 540) % 360) - 180;
      var maxTurn = st === "RETREAT" || st === "FIGHT" ? opts.maxTurnFast : opts.maxTurn;
      if (dA > maxTurn) dA = maxTurn; else if (dA < -maxTurn) dA = -maxTurn;
      ang = norm360(lastAng + dA);
    }
    // mur / danger sur la direction lissee : petit ecart autour, sinon freeAngle complet
    if (!(wallFree(state, ox, oy, ownRad, step, ang, 12) && hazardFree(hz, ox, oy, ownRad, step, ang, 12))) {
      var offs2 = [12, -12, 25, -25, 40, -40, 60, -60];
      var foundA = null;
      for (i = 0; i < offs2.length; i++) {
        var ca = norm360(ang + offs2[i]);
        if (wallFree(state, ox, oy, ownRad, step, ca, 12) && hazardFree(hz, ox, oy, ownRad, step, ca, 12)) { foundA = ca; break; }
      }
      if (foundA == null) foundA = norm360(freeAngle(state, hz, ox, oy, ownRad, step, ang, 18));
      ang = foundA;
    }
    lastState2.ang = ang;
    var cands = [ang];
    var offs3 = [15, -15, 35, -35, 60, -60];
    for (i = 0; i < offs3.length; i++) cands.push(norm360(ang + offs3[i]));
    why += " | decision: " + KINDS[chosen.kind] + " cout " + r1(chosen.cost) + (chosen.hits ? " coups " + chosen.hits : "");
    var decision = { state: st, kind: KINDS[chosen.kind], cost: r1(chosen.cost), hits: chosen.hits, margin: chosen.margin > 1e8 ? 999 : Math.round(chosen.margin), marginOk: !!chosen.marginOk, x: Math.round(chosen.x), y: Math.round(chosen.y), options: _candN, planChanged: changedPlan, fieldFlood: stats.fieldFlood, fieldReuse: stats.fieldReuse };
    // penalite de proximite (planificateur) : barriere douce autour des ennemis proches
    var near = [];
    for (i = 0; i < known.length; i++) {
      var NK = known[i];
      var bw = bandOf(NK, wantDist(NK));
      near.push({ x: NK.x, y: NK.y, r: bw[0] + 100, pen: 500 });
    }
    // point de visee anticipe pour la meilleure cible
    var aim = null, targetId = null;
    if (best) {
      aim = predictAim(state, best, orng);
      targetId = best.id; lastTarget = best.id; lastT = now;
    }
    var dtSrc = best || farTgt || null;
    var dbgWant = dtSrc ? wantDistMulti(dtSrc) : 0;
    var dbgT = dtSrc ? { id: dtSrc.id, name: dtSrc.name || "", type: best ? best.type : "hunt", score: best ? r1(best.score) : 0, d: dtSrc.d, want: dbgWant, band: bandOf(dtSrc, dbgWant),
      range: dtSrc.range || 0, enemyReach: enemyReachOf(dtSrc), enemyType: enemyTypeOf(dtSrc) || "mid", x: dtSrc.x, y: dtSrc.y, vx: dtSrc.vx || 0, vy: dtSrc.vy || 0, hpFrac: dtSrc.hpFrac, visible: dtSrc.visible !== false, los: !!losOk,
      clearShot: best ? !!best.clearShot : false, bush: best ? !!best.bush : false } : null;
    if (dbgT && targetId == null) targetId = dbgT.id;

    // ---- 8. lecons par brawler : mises a jour rares, au rythme du plan (pas par image) ----
    try {
      if (lastHpFrac >= 0 && hp < lastHpFrac - 0.02 && nearestV && nearestV.name) {
        if (lessons.recordHit(bkey(nearestV.name), nearestV.d, nearestV.range > 0 ? nearestV.range : 0)) stats.lessonUpdates++;
      }
      // v37 : kills detectes proprement (hpFrac d un ennemi visible passe de > 0 a <= 0 entre deux plans) -> bilan d echange
      var tookDmg = lastHpFrac >= 0 && hp < lastHpFrac - 0.02;
      for (i = 0; i < vis.length; i++) {
        var ek = vis[i];
        if (!ek) continue;
        var ekId = ek.id != null ? String(ek.id) : ("e" + i);
        var ekHp = ek.hpFrac, ekPrev = lastEnemyHp[ekId];
        if (typeof ekHp === "number" && ekHp >= 0) {
          var ekName = ek.name || ek.brawler || (ekPrev && ekPrev.name) || "";
          var ekDist = Math.hypot(ek.x - ox, ek.y - oy);
          var ekRange = ek.range > 0 ? ek.range : ((ekPrev && ekPrev.range) || 0);
          if (ekPrev && ekPrev.hpFrac > 0 && ekHp <= 0 && ekName) {
            lessons.closeTrade(bkey(ekName), { kill: true, died: false,
              underRange: ekRange > 0 && ekDist <= ekRange + 120,
              tooClose: ekDist < 320 || (ekRange > 0 && ekDist < ekRange * 0.5),
              damageTaken: tookDmg });
            stats.lessonUpdates++;
            delete lastEnemyHp[ekId];
            continue;
          }
          lastEnemyHp[ekId] = { hpFrac: ekHp, name: ekName, range: ekRange, t: now };
        }
      }
      for (var ekKey in lastEnemyHp) { if (now - lastEnemyHp[ekKey].t > 12000) delete lastEnemyHp[ekKey]; }
      // v37 : propre mort -> bilan de l echange avec l ennemi le plus proche, puis memoire de deces du brawler joue
      if (lastHpFrac > 0.02 && hp <= 0.001) {
        if (nearestV && nearestV.name) {
          var nRange = nearestV.range > 0 ? nearestV.range : 0;
          lessons.closeTrade(bkey(nearestV.name), { kill: false, died: true,
            underRange: nRange > 0 && nearestV.d <= nRange + 120,
            tooClose: nearestV.d < 320 || (nRange > 0 && nearestV.d < nRange * 0.5),
            damageTaken: true });
          stats.lessonUpdates++;
        }
        if (ownName) lessons.onDeath(ownName);
        lastEnemyHp = {};
      }
    } catch (_) {}
    lastHpFrac = hp;
    if (lastLessonGrid && lastLessonGrid !== grid) { try { lessons.onMatchEnd(); } catch (_) {} }
    lastLessonGrid = grid;
    if (lessons.pending()) { try { lessons.save(false, now); } catch (_) {} }

    return { ang: ang, goal: [goal[0], goal[1]], navGoal: [navGoal[0], navGoal[1]], weight: 0.15, cands: cands, mode: mode,
      cls: orng >= 1600 ? "long" : (orng <= 600 ? "melee" : "short"), known: known.length, near: near, hazards: hz.length,
      orng: orng, orngSrc: state.__vbOwnSrc || "defaut", dbgT: dbgT, brain: true, state: st, aura: aura, why: why, fire: fire,
      ownCls: ownCls, ownSpeed: Math.round(ownSpdEff), brawler: ownName, danger: r1(_thTotal), dangerTop: _thTopId, threats: _thN,
      cover: coverUsed, bush: best ? !!best.bush : false, clearShot: best ? !!best.clearShot : false,
      targetId: targetId, aim: aim, targetType: best ? best.type : (farTgt ? "hunt" : null), pathLen: pathLen, nodes: pathNodes, targets: scored, hzList: hz, decision: decision, stateOrder: STATE_ORDER };
  }

  return { plan: plan, opts: opts, CFG: DEFAULTS, auraOf: auraOf, scoreTargets: scoreTargets, losFree: losFree,
    findPath: findPath, smoothWaypoint: smoothWaypoint, normMode: normMode, norm360: norm360,
    brawlers: BRAWLS, typeW: TYPE_W, enemyReachOf: enemyReachOf, enemyTypeOf: enemyTypeOf, profileOf: profileOf,
    lessons: lessons, findCoverSpot: findCoverSpot, findPeekSpot: findPeekSpot, hasClearShot: hasClearShot, isInBush: isInBush, tileHasBush: tileHasBush, bkey: bkey,
    stats: stats, stateOrder: STATE_ORDER, kinds: KINDS, pingSecondsOf: pingSecondsOf,
    pathStats: function () { return { plan: stats.plan, pathCalls: stats.pathCalls, pathReuse: stats.pathReuse, coverSearch: stats.coverSearch, peekSearch: stats.peekSearch, lessonUpdates: stats.lessonUpdates, lessonSaves: stats.lessonSaves, fieldFlood: stats.fieldFlood, fieldReuse: stats.fieldReuse }; },
    statsReset: function () { stats.plan = 0; stats.pathCalls = 0; stats.pathReuse = 0; stats.coverSearch = 0; stats.peekSearch = 0; stats.lessonUpdates = 0; stats.lessonSaves = 0; stats.fieldFlood = 0; stats.fieldReuse = 0; pathCache.res = null; pathCache.grid = null; fieldCache.valid = false; fieldCache.grid = null; fieldCache.sig = 0; },
    reset: function () {
      memory = {}; lastTarget = null; lastT = 0; lastState = null; patrol = { goal: null, idx: -1, t: 0 }; lastState2 = { ang: null };
      strafeDir = 1; pathCache.res = null; pathCache.grid = null;
      retreating = false; bandHoldId = null; bandHold = false; lastHpFrac = -1; lastLessonGrid = null; lastEnemyHp = {};
      coverCache.grid = null; coverCache.pos = null; coverCache.t = 0; peekCache.grid = null; peekCache.pos = null; peekCache.t = 0;
      lastPlanCode = 0; _candN = 0; fieldCache.valid = false; fieldCache.grid = null; fieldCache.sig = 0; fieldCache.t = 0; fieldCache.ownIdx = -1; fieldCache.ownTile = -1;
      _thN = 0; _thTotal = 0; _thTopIdx = -1; _thMaxWant = 0; _thTopId = ""; _fg.nP = 0;
    },
    patrol: function () { return patrol; } };
})();


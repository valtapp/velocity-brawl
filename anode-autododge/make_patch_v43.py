#!/usr/bin/env python3
# Genere patch_autododge_v43.py a partir de patch_autododge_v42.py (une seule fois).
# v43 : meme chemin que les images qui s'affichent deja (settings / onglets d'origine) :
#   - l'extracteur de la base (__taleBoot) RE-ECRIT tous les assets a la premiere ouverture (la condition
#     "skip si le fichier existe deja" est retiree, sentinelle .tale_extract_done_v43) -> save/taleFiles recoit
#     les 14 PNG de Valt depuis assets/taleFiles/ (memes cles, memes noms haches que les images de base) ;
#   - l'extraction est declenchee au chargement du mod (__taleRead) ;
#   - le menu lit le chemin par TaleAssets._c1391(cle) (comme les onglets d'origine), sans controle Java bloquant ;
#     verification d'existence par File (Frida) quand dispo ; toute erreur -> repli cartes v40 ;
#   - diagnostic : fichier vb43_diag.txt (+ Toast "VB43 images x/14" a l'ecran au premier lancement).
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v42.py"), "r", encoding="utf-8").read()
keys = json.load(open(os.path.join(HERE, "v42_assets", "keys.json"), "r", encoding="utf-8"))

# ---------- renommage global v42 -> v43 (patch + globales + fichiers) ----------
s = s.replace("V42", "V43").replace("v42", "v43").replace("vb42", "vb43")


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:110])
    s = s.replace(a, b)


# ---------- en-tete du patch ----------
a = s.index("# patch_autododge_v43.py : Velocity Brawl v43 (base v41).")
b = s.index("#   Recherche, pave, en-tete, moteur v39 (aimbot v26)")
s = s[:a] + ("# patch_autododge_v43.py : Velocity Brawl v43 (base v41).\n"
             "# v43 : les PNG de Valt remplacent les images de BASE (allmodsbutton / ... / searchicon / backbutton)\n"
             "#   PAR LE CHEMIN DES IMAGES QUI S'AFFICHENT DEJA (settings) :\n"
             "#   - l'extracteur de la base (__taleBoot) re-ecrit tous les assets au premier lancement\n"
             "#     (plus de 'skip si le fichier existe deja', sentinelle .tale_extract_done_v43) : save/taleFiles\n"
             "#     recoit les 14 PNG depuis assets/taleFiles/ ;\n"
             "#   - extraction declenchee des le chargement (__taleRead), donc finie avant l'ouverture du menu ;\n"
             "#   - menu : chemin TaleAssets._c1391(cle) comme les onglets d'origine (pas de controle Java bloquant),\n"
             "#     verification d'existence File (Frida) si dispo, repli cartes v40 sur toute erreur ;\n"
             "#   - diagnostic : vb43_diag.txt + Toast \"VB43 images x/14\" au premier lancement.\n") + s[b:]

# ---------- listes de marqueurs ----------
rep('"__VB_V43_PATHS", "__VB_V43_PATH", "__VB_V43_OK", "__VB_V43_RAW", "__VB_V43_ENSURE", "__VB_V43_DIAG", "_vbPng", "vb43:init", "searchicon", "backbutton", "tale_extract_done_v43", ".tale_extract_done_v43"]:',
    '"__VB_V43_PATHS", "__VB_V43_PATH", "__VB_V43_RAW", "__VB_V43_STATE", "__VB_V43_EXISTS", "__VB_V43_KICK", "__VB_V43_DIAG", "_vbPng", "vb43:init", "searchicon", "backbutton", "tale_extract_done_v43", ".tale_extract_done_v43"]:')

# ---------- extracteur de la base : ne plus sauter les fichiers deja presents ----------
rep('# ---------- 8. v41 : images PNG (onglets, loupe, fleche retour) ----------\nrep(\'var SENTINEL = DEST_DIR + "/.tale_extract_done_v35";\',',
    '# ---------- v43 : l extracteur de la base re-ecrit les fichiers deja presents ----------\n'
    '# (sinon les anciennes images de base deja dans save/taleFiles restent et masquent les PNG de l APK)\n'
    'rep(\'                  var dst = File.$new(subOut);\\n'
    '                  if (dst.exists() && dst.length() > 0) {\\n'
    '                    skipped++;\\n'
    '                    continue;\\n'
    '                  }\',\n'
    '    \'                  var dst = File.$new(subOut);\\n'
    '                  // VB v43 : re-ecrit toujours (pas de skip si le fichier existe deja) : save/taleFiles\\n'
    '                  // doit recevoir les PNG de Valt depuis assets/taleFiles/ comme les images de base\\n\')\n\n'
    '# ---------- 8. v41/v43 : images PNG (onglets, loupe, fleche retour) ----------\nrep(\'var SENTINEL = DEST_DIR + "/.tale_extract_done_v35";\',')

# ---------- nouveau bloc head ----------
hinfo = ",\n    ".join('"%s": ["%s", %d]' % (k, keys[k]["hash"], keys[k]["size"]) for k in sorted(keys))
V43_HEAD = r'''// ===== VB v43 : images PNG du menu = images de BASE (allmodsbutton..., searchicon, backbutton) =====
// Constat v42 (telephone) : repli cartes -> les PNG de Valt ne s affichaient toujours pas. Causes :
//   - l extracteur de la base (__taleBoot) SAUTE les fichiers deja presents dans save/taleFiles
//     (`if (dst.exists() && dst.length() > 0) continue`), donc les anciennes images de base restaient en place
//     meme si l APK contenait les nouveaux PNG ;
//   - la copie/verification Java de la v42 n aboutissait pas avant l affichage (Java.perform est asynchrone,
//     le controle synchrone lisait encore l ancien fichier) -> repli cartes.
// v43 = le chemin exact des images qui s affichent deja (settings, onglets d origine de la base) :
//   - l extracteur de la base RE-ECRIT tous les assets au premier lancement (skip retire, sentinelle
//     .tale_extract_done_v43) : save/taleFiles recoit les 14 PNG depuis assets/taleFiles/ (memes cles, memes
//     noms haches sha256(cle)[:16].png, meme format PNG sRGB/pHYs que les images de base) ;
//   - l extraction est declenchee au chargement du mod (__taleRead) pour etre finie avant l ouverture du menu ;
//   - le menu lit le chemin par TaleAssets._c1391(cle), comme les onglets d origine (aucun controle Java bloquant) ;
//     verification d existence par File (Frida) si dispo ; toute erreur du widget -> repli cartes v40 ;
//   - diagnostic : vb43_diag.txt (dossier externe de l appli + /sdcard/Download) et Toast "VB43 images x/14"
//     a l ecran au premier lancement.
(function () {
  var INFO = {
    __HINFO__
  };
  globalThis.__VB_V43_INFO = INFO;
  globalThis.__VB_V43_KEYS = Object.keys(INFO);
  globalThis.__VB_V43_BASES = function () {
    try { if (typeof globalThis.__VB_SAVE_BASES === "function") return globalThis.__VB_SAVE_BASES(); } catch (_) {}
    return ["/data/user/0/com.supercell.brawlstars"]
  };
  // chemin officiel : table TaleAssets de la base (comme pour allmodsbutton / searchicon) ; repli : chemin fixe
  globalThis.__VB_V43_RAW = function (key) {
    try {
      var ta = globalThis.TaleAssets;
      if (ta && typeof ta._c1391 === "function") {
        var p = ta._c1391(key);
        if (typeof p === "string" && p) return p
      }
    } catch (_) {}
    return null
  };
  // existence du fichier : File de Frida (new File(p,"r") echoue si absent) ; null si File indisponible (inconnu)
  globalThis.__VB_V43_EXISTS = function (p) {
    try {
      if (!p) return false
    } catch (_) { return false }
    var hasFile = false;
    try { hasFile = (typeof File !== "undefined" && typeof File === "function") } catch (_) {}
    if (!hasFile) return null;
    try {
      var f = new File(p, "r");
      try { if (f && typeof f.close === "function") f.close() } catch (_) {}
      return true
    } catch (e0) {
      try {
        if (typeof File.readAllBytes === "function") {
          var b = File.readAllBytes(p);
          if (b && b.byteLength > 0) return true
        }
      } catch (_) {}
      return false
    }
  };
  // chemin pret a l affichage : table de la base, sinon chemin fixe ; null si le fichier manque (-> cartes)
  globalThis.__VB_V43_PATH = function (key) {
    try {
      var info = INFO[key];
      if (!info) return null;
      var p = globalThis.__VB_V43_RAW(key);
      if (typeof p !== "string" || !p) {
        try { p = globalThis.__VB_V43_BASES()[0] + "/save/taleFiles/" + info[0] + ".png" } catch (_) { p = null }
      }
      if (typeof p !== "string" || !p) return null;
      if (globalThis.__VB_V43_EXISTS(p) !== false) return p;
      // repli : dossier ecrit par l extracteur de la base (DEST_DIR fixe de __taleBoot)
      try {
        var alt = "/data/user/0/com.supercell.brawlstars/save/taleFiles/" + info[0] + ".png";
        if (alt !== p && globalThis.__VB_V43_EXISTS(alt) !== false) return alt
      } catch (_) {}
      return null
    } catch (_) { return null }
  };
  // 6 onglets : [[image normale, image active], ...] ; null si une image manque -> repli cartes
  globalThis.__VB_V43_PATHS = function () {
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
        var off = globalThis.__VB_V43_PATH(defs[i][0]);
        var on = globalThis.__VB_V43_PATH(defs[i][1]);
        if (!off || !on) return null;
        out.push([off, on])
      }
      return out
    } catch (_) { return null }
  };
  // etat des 14 fichiers (existe + taille attendue), Java uniquement pour le diagnostic
  globalThis.__VB_V43_STATE = function () {
    var res = { java: false, ok: 0, total: 0, detail: [] };
    try {
      res.total = globalThis.__VB_V43_KEYS.length;
      if (typeof Java === "undefined" || !Java || !Java.available) return res;
      res.java = true;
      var JFile = Java.use("java.io.File");
      for (var i = 0; i < res.total; i++) {
        var k = globalThis.__VB_V43_KEYS[i], info = INFO[k], p = null;
        try { p = globalThis.__VB_V43_RAW(k) } catch (_) {}
        if (!p) { try { p = "/data/user/0/com.supercell.brawlstars/save/taleFiles/" + info[0] + ".png" } catch (_) {} }
        var ex = false, len = -1;
        try { var jf = JFile.$new(p); ex = jf.exists(); len = jf.length() } catch (_) {}
        res.detail.push(k + " " + (p || "null") + " exists=" + ex + " len=" + len + " want=" + info[1]);
        if (ex && len === info[1]) res.ok++
      }
    } catch (_) {}
    return res
  };
  // diagnostic : vb43_diag.txt + Toast "VB43 images x/14" (une fois par installation)
  globalThis.__VB_V43_DIAG = function (tag) {
    try {
      if (typeof Java === "undefined" || !Java || !Java.available) return false;
      Java.perform(function () {
        try {
          var ctx = Java.use("android.app.ActivityThread").currentApplication().getApplicationContext();
          var JFile = Java.use("java.io.File");
          var st = globalThis.__VB_V43_STATE();
          var lines = ["vb43 " + (tag || "") + " t=" + Date.now(), "java=" + st.java + " ok=" + st.ok + "/" + st.total];
          for (var i = 0; i < st.detail.length; i++) lines.push(st.detail[i]);
          var txt = lines.join("\n") + "\n";
          var bytes = null, extDir = null;
          if (ctx) {
            try { bytes = Java.use("java.lang.String").$new(txt).getBytes("UTF-8") } catch (_) {}
            try { var ext0 = ctx.getExternalFilesDir(null); if (ext0) extDir = ext0.getAbsolutePath() } catch (_) {}
          }
          var targets = [];
          if (extDir) targets.push(extDir + "/vb43_diag.txt");
          targets.push("/storage/emulated/0/Download/vb43_diag.txt");
          targets.push("/sdcard/Download/vb43_diag.txt");
          for (var t = 0; t < targets.length && bytes; t++) {
            try {
              var fos = Java.use("java.io.FileOutputStream").$new(JFile.$new(targets[t]));
              fos.write(bytes); fos.flush(); fos.close()
            } catch (_) {}
          }
          if (ctx) {
            var showToast = true;
            try {
              if (extDir) {
                var tf = JFile.$new(extDir + "/vb43_toast");
                showToast = !tf.exists();
                if (showToast) { try { tf.createNewFile() } catch (_) {} }
              }
            } catch (_) {}
            if (showToast) {
              try {
                var Toast = Java.use("android.widget.Toast");
                var JStr = Java.use("java.lang.String");
                var msg = "VB43 images " + st.ok + "/" + st.total;
                Java.scheduleOnMainThread(function () {
                  try { Toast.makeText(ctx, JStr.$new(msg), 1).show() } catch (_) {}
                })
              } catch (_) {}
            }
          }
        } catch (_) {}
      });
      return true
    } catch (_) { return false }
  };
  // declenche l extraction de la base (qui re-ecrit tous les assets, sentinelle .tale_extract_done_v43) puis diagnostic
  globalThis.__VB_V43_KICK = function () {
    var boot = function () { try { globalThis.__VB_V43_DIAG("boot") } catch (_) {} };
    try {
      if (typeof globalThis.__taleRead === "function") {
        Promise.resolve(globalThis.__taleRead("taleFiles/")).then(boot, boot);
        return
      }
    } catch (_) {}
    boot()
  };
  try {
    globalThis.__VB_V43_KICK()
  } catch (_) {}
})();'''.replace("__HINFO__", hinfo)

a = s.index('head = head + norm(r"""// ===== VB v43 : images PNG du menu')
b = s.index('""")\n', a) + len('""")\n')
s = s[:a] + 'head = head + norm(r"""' + V43_HEAD + '""")\n' + s[b:]

open(os.path.join(HERE, "patch_autododge_v43.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v43.py", len(s), "chars")

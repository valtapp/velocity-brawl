#!/usr/bin/env python3
# Genere patch_autododge_v44.py a partir de patch_autododge_v43.py (une seule fois).
# v44 :
#   - garde l'extracteur de la base qui re-ecrit tout (sentinelle _v44) + declenchement au chargement (__taleRead) ;
#   - PREP synchrone a l'ouverture du menu : pour chaque cle, chemin TaleAssets._c1391, taille lue par Frida
#     (File.readAllBytes, sans Java) et par java.io.File (existe + taille) ; si la taille n'est pas celle de
#     l'image v44, copie directe synchrone assets/taleFiles/<hash>.png -> save/taleFiles/<hash>.png ;
#   - plus de test `new File(p,"r")` (soupconne en v43) : l'existence est lue par readAllBytes / java.io.File ;
#   - LIGNE DE DIAGNOSTIC A L'ECRAN dans le menu (label _c1082 sous l'en-tete) : "VB44 J1 R1 K1 F16974 L16974 W0/0 Fapi1 e16974 <fin du chemin>"
#     + Toast + vb44_diag.txt.
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v43.py"), "r", encoding="utf-8").read()
keys = json.load(open(os.path.join(HERE, "v42_assets", "keys.json"), "r", encoding="utf-8"))

s = s.replace("V43", "V44").replace("v43", "v44").replace("vb43", "vb44")


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:110])
    s = s.replace(a, b)


# ---------- en-tete du patch ----------
a = s.index("# patch_autododge_v44.py : Velocity Brawl v44 (base v41).")
b = s.index("#   Recherche, pave, en-tete, moteur v39 (aimbot v26)")
s = s[:a] + ("# patch_autododge_v44.py : Velocity Brawl v44 (base v41).\n"
             "# v44 : PNG de Valt a la place des images de BASE par le chemin des images de settings :\n"
             "#   - extracteur de la base qui re-ecrit tout (skip retire, sentinelle .tale_extract_done_v44) et\n"
             "#     declenchement au chargement (__taleRead) ;\n"
             "#   - PREP synchrone a l'ouverture du menu : chemin TaleAssets._c1391(cle), taille lue par Frida\n"
             "#     (File.readAllBytes) et par java.io.File, copie directe si la taille n'est pas la bonne ;\n"
             "#   - plus de test `new File(p,\"r\")` (v43) : existence lue par readAllBytes / java.io.File ;\n"
             "#   - LIGNE DE DIAGNOSTIC A L'ECRAN dans le menu (label sous l'en-tete) + Toast + vb44_diag.txt ;\n"
             "#   - repli cartes v40 si un fichier manque ou si un bouton image echoue.\n") + s[b:]

# ---------- liste de marqueurs ----------
rep('"__VB_V44_PATHS", "__VB_V44_PATH", "__VB_V44_RAW", "__VB_V44_STATE", "__VB_V44_EXISTS", "__VB_V44_KICK", "__VB_V44_DIAG", "_vbPng", "vb44:init", "searchicon", "backbutton", "tale_extract_done_v44", ".tale_extract_done_v44"]:',
    '"__VB_V44_PATHS", "__VB_V44_PATH", "__VB_V44_PATH0", "__VB_V44_RAW", "__VB_V44_PREP", "__VB_V44_DIAGSTR", "__VB_V44_REPORT", "__VB_V44_KICK", "_vbPng", "vb44:init", "searchicon", "backbutton", "tale_extract_done_v44", ".tale_extract_done_v44", "vbDiagLabel"]:')

# ---------- reps supplementaires (PREP avant les onglets + ligne de diagnostic a l ecran) ----------
INSERT = r'''
# ---------- 8a. v44 : PREP avant les onglets + ligne de diagnostic a l ecran ----------
rep('    let vb41PngMode = false;\n    try {\n      if (typeof globalThis.__VB_V44_PATHS === "function") {',
    '    let vb41PngMode = false;\n    try { if (typeof globalThis.__VB_V44_PREP === "function") globalThis.__VB_V44_PREP() } catch (_) {}\n    try {\n      if (typeof globalThis.__VB_V44_PATHS === "function") {')
rep('    } catch (_) { self._c2564 = null; }\n    selectCategory("All Mods", true, true);',
    '    } catch (_) { self._c2564 = null; }\n    // ===== VB v44 : ligne de diagnostic a l ecran (visible sur capture, sous l en-tete) =====\n    var vbDiagLabel = null;\n    try {\n      if (typeof globalThis.__VB_V44_DIAGSTR === "function") {\n        vbDiagLabel = new _c1082({\n          "_c1101": a0\n        }, 0, -166, globalThis.__VB_V44_DIAGSTR(), .3);\n        try { vbDiagLabel._c1084(0xFFAAF0FF) } catch (_) {}\n      }\n    } catch (_) { vbDiagLabel = null }\n    selectCategory("All Mods", true, true);')
'''
mark = "\n# ---------- 8b. moteur v36 ----------"
assert s.count(mark) == 1
s = s.replace(mark, "\n" + INSERT + mark)

# ---------- nouveau bloc head ----------
hinfo = ",\n    ".join('"%s": ["%s", %d]' % (k, keys[k]["hash"], keys[k]["size"]) for k in sorted(keys))
V44_HEAD = r'''// ===== VB v44 : images PNG du menu = images de BASE (allmodsbutton..., searchicon, backbutton) =====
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
    __HINFO__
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
})();'''.replace("__HINFO__", hinfo)

a = s.index('head = head + norm(r"""// ===== VB v44 : images PNG du menu')
b = s.index('""")\n', a) + len('""")\n')
s = s[:a] + 'head = head + norm(r"""' + V44_HEAD + '""")\n' + s[b:]

open(os.path.join(HERE, "patch_autododge_v44.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v44.py", len(s), "chars")

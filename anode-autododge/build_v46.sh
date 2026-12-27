#!/usr/bin/env bash
# Velocity Brawl v46 : base v45 + retouche visuelle des PNG de Valt (memes PNG, ecrits par FsUtil sans Java) :
#   - onglets 46x18 espaces de 100 (x = -360..140, y = -208 -> ~83x32 unites -> 6 onglets cote a cote) ;
#   - libelle texte sous chaque onglet (nom complet, vert si actif) ;
#   - loupe 17x18 a (348, -206) + libelle "Recherche" .34 a (278, -206) ;
#   - fleche retour 17x18 a (-390, -206) + libelle "Retour" .34 a (-344, -206) ;
#   - en-tete a y = -170, ligne de diagnostic a l ecran retiree.
# Build rapide : base v30 deja alignee et signee, seul libflint.js.so est remplace (+ images PNG qui remplacent
# les entrees existantes de assets/taleFiles/), puis re-signature.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v46.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-v30-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v46-signed.apk"
echo "start $(date)"
python make_engine_v46.py
node --check js/engine_v46.js
python make_patch_v46.py
python patch_autododge_v46.py build/libflint_v30.js build/libflint_v46.js js/engine_v46.js
node --check build/libflint_v46.js
echo "node check=$?"
node test_v46.js build/libflint_v46.js
echo "test v46=$?"
node test_v42.js build/libflint_v42.js
echo "test v42=$?"
node test_v41.js build/libflint_v41.js
echo "test v41=$?"
node test_v40.js build/libflint_v40.js
echo "test v40=$?"
node test_v39.js build/libflint_v46.js
echo "test v39=$?"
node test_aimbot_v38.js build/libflint_v46.js
echo "test aimbot=$?"
node test_v28.js build/libflint_v46.js
echo "test v28=$?"
node test_autododge_v37.js build/libflint_v46.js
echo "test autododge=$?"
node test_automove.js build/libflint_v46.js
echo "test automove=$?"
node bench_v34.js build/libflint_v46.js
echo "bench=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v46-unsigned.apk build/v46-aligned.apk "$OUT" "$OUT.idsig"
T0=$(date +%s%3N)
EXTRA_ASSETS="$ROOT/v42_assets" EXTRA_PREFIX="assets/taleFiles" python fast_build.py "$IN" build/libflint_v46.js build/v46-unsigned.apk
T1=$(date +%s%3N)
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v46-unsigned.apk
echo "sign=$?"
T2=$(date +%s%3N)
rm -f build/v46-unsigned.apk
echo "temps: assemblage=$((T1 - T0)) ms ; signature=$((T2 - T1)) ms ; total=$((T2 - T0)) ms"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v46.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v46.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
sha256sum "$OUT"
echo "BUILD V46 DONE $(date)"

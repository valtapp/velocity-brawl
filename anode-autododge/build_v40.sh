#!/usr/bin/env bash
# Velocity Brawl v40 : base v39 (moteur aimbot v26, onglets en cartes, Auto Dodge, Auto Move, cartes, perf) +
# recherche visible (bouton loupe en carte, pave de lettres, champ de saisie du jeu, etiquette, filtre combine
# avec la categorie active) + en-tete (titre + nombre de mods).
# Build rapide : base v30 deja alignee et signee, seul libflint.js.so est remplace (+ images vb35), puis re-signature.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v40.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-v30-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v40-signed.apk"
echo "start $(date)"
python gen_v35_assets.py
python make_engine_v40.py
node --check js/engine_v40.js
python patch_autododge_v40.py build/libflint_v30.js build/libflint_v40.js js/engine_v40.js
node --check build/libflint_v40.js
echo "node check=$?"
node test_v40.js build/libflint_v40.js
echo "test v40=$?"
node test_aimbot_v38.js build/libflint_v40.js
echo "test aimbot=$?"
node test_v25.js build/libflint_v40.js
echo "test v25=$?"
node test_v28.js build/libflint_v40.js
echo "test v28=$?"
node test_v27.js build/libflint_v40.js
echo "test v27=$?"
node test_v26.js build/libflint_v40.js
echo "test v26=$?"
node test_autododge_v37.js build/libflint_v40.js
echo "test autododge=$?"
node test_automove.js build/libflint_v40.js
echo "test automove=$?"
node bench_v34.js build/libflint_v40.js
echo "bench=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v40-unsigned.apk build/v40-aligned.apk "$OUT" "$OUT.idsig"
T0=$(date +%s%3N)
EXTRA_ASSETS="$ROOT/v35_assets" EXTRA_PREFIX="assets/taleFiles/vb35" python fast_build.py "$IN" build/libflint_v40.js build/v40-unsigned.apk
T1=$(date +%s%3N)
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v40-unsigned.apk
echo "sign=$?"
T2=$(date +%s%3N)
rm -f build/v40-unsigned.apk
echo "temps: assemblage=$((T1 - T0)) ms ; signature=$((T2 - T1)) ms ; total=$((T2 - T0)) ms"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v40.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v40.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
sha256sum "$OUT"
echo "BUILD V39 DONE $(date)"

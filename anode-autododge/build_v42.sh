#!/usr/bin/env bash
# Velocity Brawl v42 : base v41 + les PNG de Valt remplacent les IMAGES DE BASE du menu (memes cles : allmodsbutton,
# ..., searchicon, backbutton ; meme nom hache sha256(cle)[:16].png ; meme dossier assets/taleFiles/ et save/taleFiles/ ;
# meme format PNG sRGB/pHYs) -> l APK remplace les 14 entrees existantes (pas de doublon) ; repli cartes v40.
# Build rapide : base v30 deja alignee et signee, seul libflint.js.so est remplace (+ images PNG v42), puis re-signature.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v42.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-v30-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v42-signed.apk"
echo "start $(date)"
python gen_v42_assets.py
python make_engine_v42.py
node --check js/engine_v42.js
python make_patch_v42.py
python patch_autododge_v42.py build/libflint_v30.js build/libflint_v42.js js/engine_v42.js
node --check build/libflint_v42.js
echo "node check=$?"
node test_v42.js build/libflint_v42.js
echo "test v42=$?"
node test_v41.js build/libflint_v41.js
echo "test v41=$?"
node test_v40.js build/libflint_v40.js
echo "test v40=$?"
node test_v39.js build/libflint_v42.js
echo "test v39=$?"
node test_aimbot_v38.js build/libflint_v42.js
echo "test aimbot=$?"
node test_v28.js build/libflint_v42.js
echo "test v28=$?"
node test_autododge_v37.js build/libflint_v42.js
echo "test autododge=$?"
node test_automove.js build/libflint_v42.js
echo "test automove=$?"
node bench_v34.js build/libflint_v42.js
echo "bench=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v42-unsigned.apk build/v42-aligned.apk "$OUT" "$OUT.idsig"
T0=$(date +%s%3N)
EXTRA_ASSETS="$ROOT/v42_assets" EXTRA_PREFIX="assets/taleFiles" python fast_build.py "$IN" build/libflint_v42.js build/v42-unsigned.apk
T1=$(date +%s%3N)
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v42-unsigned.apk
echo "sign=$?"
T2=$(date +%s%3N)
rm -f build/v42-unsigned.apk
echo "temps: assemblage=$((T1 - T0)) ms ; signature=$((T2 - T1)) ms ; total=$((T2 - T0)) ms"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v42.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v42.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
sha256sum "$OUT"
echo "BUILD V42 DONE $(date)"

#!/usr/bin/env bash
# build.sh — construit le moteur Anode pour Android arm64 (et le test PC).
# Pre-requis pour Android : NDK (clang arm64) ou zig (`python -m ziglang`).
# Note : sur Android (bionic), la libm est dans libc : pas de -lm.
set -e
cd "$(dirname "$0")"
mkdir -p build

if [ "$1" = "android" ]; then
  # NDK : ANDROID_NDK_HOME doit pointer vers le NDK (r26 ou plus).
  CC="${ANDROID_NDK_HOME:?definis ANDROID_NDK_HOME}/toolchains/llvm/prebuilt/windows-x86_64/bin/aarch64-linux-android24-clang.cmd"
  "$CC" -O2 -fPIC -shared -Iinclude \
    src/anode_engine.c original/anode_autododge_kernel.c \
    -o build/libanode_autododge.so
  echo "OK -> build/libanode_autododge.so"
elif [ "$1" = "zig-android" ]; then
  python -m ziglang cc -target aarch64-linux-android24 -O2 -fPIC -shared -Iinclude \
    src/anode_engine.c original/anode_autododge_kernel.c \
    -o build/libanode_autododge.so
  echo "OK -> build/libanode_autododge.so"
else
  python -m ziglang cc -O2 -Iinclude src/anode_engine.c original/anode_autododge_kernel.c tests/test_engine.c \
    -lm -o build/test_engine.exe
  ./build/test_engine.exe
fi

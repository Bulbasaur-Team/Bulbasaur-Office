#!/bin/sh
set -eu
mkdir -p .build
export ZIG_GLOBAL_CACHE_DIR="$PWD/.build/cache" ZIG_LOCAL_CACHE_DIR="$PWD/.build/local"
"${ZIG:-zig}" c++ -target wasm32-freestanding -O3 -Wl,--strip-all -ffp-contract=off -fno-exceptions -fno-rtti -nostdlib -Wl,--no-entry -Wl,--export=reset -Wl,--export=marks -Wl,--export=pack -Wl,--export=pivot Arcade.cpp wasm.cpp -o .build/arcade.wasm
node -e 'const fs=require("node:fs"),b=fs.readFileSync(".build/arcade.wasm");new WebAssembly.Instance(new WebAssembly.Module(b),{env:{random01:Math.random,sine:Math.sin,cosine:Math.cos}});fs.writeFileSync("arcade.wasm.b64",b.toString("base64")+"\n")'

#!/bin/sh
set -eu
mkdir -p .build
export ZIG_GLOBAL_CACHE_DIR="$PWD/.build/cache"
export ZIG_LOCAL_CACHE_DIR="$PWD/.build/local"
node generate-balance.cjs
"${ZIG:-zig}" c++ -target wasm32-freestanding -O3 -Wl,--strip-all -ffp-contract=off -fno-exceptions -fno-rtti -nostdlib -Wl,--no-entry -Wl,--export=reset -Wl,--export=advance -Wl,--export=helicopter -Wl,--export=afterRender -Wl,--export=snapshot Jump.cpp wasm.cpp -o .build/jump.wasm
node -e 'const fs=require("node:fs");fs.writeFileSync("jump.wasm.b64",fs.readFileSync(".build/jump.wasm").toString("base64")+"\n")'

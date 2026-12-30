import { BulbaJump } from "./BulbaJump";
import { BulbaJump as LegacyJump } from "./BulbaJumpLegacy";
import { Engine } from "../../jump-core/Engine";
import encoded from "../../jump-core/jump.wasm.b64?raw";

export type OfficeJump = BulbaJump | LegacyJump;

// Vite embeds the small WASM module. WorldScene.create stays synchronous.
let compiled: WebAssembly.Module | undefined;
export function createOfficeJump(): OfficeJump {
  if (new URLSearchParams(location.search).get("engine") === "ts")
    return new LegacyJump();
  try {
    if (!compiled) {
      const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
      compiled = new WebAssembly.Module(bytes);
    }
    return new BulbaJump(new Engine(compiled));
  } catch (error) {
    console.error("Bulba Jump: не удалось запустить WASM, включена исходная версия", error);
    return new LegacyJump();
  }
}

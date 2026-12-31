import encoded from "./arcade.wasm.b64?raw";

interface Api {
  memory: WebAssembly.Memory;
  reset(): void;
  pivot(dt: number, dir: number, clock: number): number;
  pack(dt: number, dir: number): number;
  marks(guess: number, target: number): number;
}
let moduleCache: WebAssembly.Module | undefined;
export function arcade() {
  try {
    moduleCache ??= new WebAssembly.Module(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));
    const api = new WebAssembly.Instance(moduleCache, {env: {
      random01: Math.random, sine: Math.sin, cosine: Math.cos,
    }}).exports as unknown as Api;
    api.reset();
    return api;
  } catch (error) {
    console.warn("Arcade WASM недоступен, используется TypeScript", error);
    return null;
  }
}

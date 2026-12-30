const types = ["normal","belt","fragile","safety","mover"] as const;
const powers = [null,"heli","jet","rocket","insurance","wings"] as const;
interface Exports {
  memory: WebAssembly.Memory;
  reset(): void;
  advance(dt: number, left: number, right: number): void;
  afterRender(): number;
  helicopter(): number;
  snapshot(): number;
}

export class Engine {
  readonly api: Exports;
  private values: Float64Array;

  constructor(module: WebAssembly.Module, random = Math.random) {
    const instance = new WebAssembly.Instance(module, {env: {jsSin: Math.sin, jsRandom: random}});
    this.api = instance.exports as unknown as Exports;
    this.values = new Float64Array(this.api.memory.buffer, this.api.snapshot());
  }

  // wasm.cpp owns the snapshot buffer. No allocation of platform objects per frame.
  read() {
    this.api.snapshot();
    return this.values;
  }

  platforms(target: Array<ReturnType<typeof platform>>) {
    const s = this.values;
    target.length = s[15];
    for (let i = 0; i < target.length; i++) {
      const o = 16 + 12*i;
      const p = target[i] ??= platform();
      p.x = s[o]; p.y = s[o+1]; p.w = s[o+2]; p.type = types[s[o+3]];
      p.vx = s[o+4]; p.spring = !!s[o+5]; p.powerUp = powers[s[o+6]] as typeof p.powerUp;
      p.hits = s[o+7]; p.falling = !!s[o+8]; p.fallVy = s[o+9];
      p.anchorY = s[o+10]; p.movePhase = s[o+11];
    }
  }
}

function platform() {
  return {x:0,y:0,w:0,type:"normal" as typeof types[number],vx:0,spring:false,
    powerUp:null as Exclude<typeof powers[number],"wings">,hits:0,falling:false,
    fallVy:0,anchorY:0,movePhase:0};
}

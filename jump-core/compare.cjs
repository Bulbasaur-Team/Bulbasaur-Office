// Run the real TS loop without a DOM. Compare every frame against the WASM ABI.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const {transformSync} = require("esbuild");
const source = fs.readFileSync("../src/ui/BulbaJumpLegacy.ts","utf8").replace(/^import .*$/gm,"");
const compile = s => transformSync(s,{loader:"ts",format:"cjs",target:"es2022"}).code;
let now = 0;
const clock = {now:()=>now};
const rng = seed => () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const math = Object.create(Math);
const original = {};
new Function("module","performance","Math","requestAnimationFrame","cancelAnimationFrame",
  compile(source.replace("private loop = (): void =>", "private loop(): void")))(original,clock,math,()=>0,()=>{});
const adapter = {};
new Function("module",compile(fs.readFileSync("Engine.ts","utf8")))(adapter);
const wasm = new WebAssembly.Module(Buffer.from(fs.readFileSync("jump.wasm.b64","utf8"),"base64"));
const powers = [null,"heli","jet","rocket","insurance","wings"];
const kinds = ["normal","belt","fragile","safety","mover"];
const seen = new Set();
let frames=0, ends=0;
const expected=[];
const noop = ()=>{};
for(let seed=1;seed<=250;seed++){
  now=0;
  math.random=rng(seed);
  const ts=Object.assign(Object.create(original.exports.BulbaJump.prototype),{
    isOpen:true,recordMarkers:[],releaseTouches:noop,updateStatus:noop,syncHeliBtn:noop,
    render(){ if(!this.over && this.insuranceLeft>0 && this.py>690) this.beginWingRescue(); }
  });
  const engine=new adapter.exports.Engine(wasm,rng(seed));
  const api=engine.api;
  ts.reset(); api.reset();
  let last=0;
  const inputs=rng(seed+1000);
  for(let f=0;f<30000;f++){
    if(f===2 && seed%2===0){ts.useFreeHeli();api.helicopter();}
    const dt=[8,16,17,34,120][Math.floor(inputs()*5)];
    now+=dt;
    ts.keyLeft=inputs()<.35; ts.keyRight=inputs()<.35;
    ts.loop(); api.advance(dt,+ts.keyLeft,+ts.keyRight);
    if(ts.lastRenderT!==last){api.afterRender();last=ts.lastRenderT;}
    const v=engine.read();
    const check=(i,value)=>{
      if(v[i]!==Number(value)) throw Error(JSON.stringify({seed,f,i,expected:value,actual:v[i]}));
    };
    [ts.px,ts.py,ts.vx,ts.vy,ts.faceRight,ts.score,ts.speedMark,ts.insuranceLeft,
     powers.indexOf(ts.boost?.kind??null),ts.boost?.startScore??v[9],ts.over,ts.freeHeliUsed,
     ts.topY,ts.topIsMover,ts.acc,ts.platforms.length].forEach((value,i)=>check(i,value));
    if(ts.boost) seen.add(ts.boost.kind);
    if(ts.insuranceLeft) seen.add("insurance");
    ts.platforms.forEach((p,j)=>{
      seen.add(p.type);
      if(p.falling) seen.add("broken");
      [p.x,p.y,p.w,kinds.indexOf(p.type),p.vx,p.spring,powers.indexOf(p.powerUp),p.hits,
       p.falling,p.fallVy,p.anchorY,p.movePhase].forEach((value,i)=>check(16+12*j+i,value));
    });
    frames++;
    if(ts.over){ends++;break;}
  }
  expected.push([seed,Number(ts.over),ts.score,ts.px,ts.py].join(" "));
}
fs.writeFileSync(".build/expected.txt",expected.join("\n"));
console.log({frames,ends,seen:[...seen]});
assert.ok(ends>0);
for(const tag of [...kinds,...powers.slice(1),"broken"]) assert.ok(seen.has(tag),tag);

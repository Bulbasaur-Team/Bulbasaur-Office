// Exercise the actual browser adapters against the TypeScript fallback with identical input.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),ts=require(path.join(root,"node_modules/typescript"));
const read=f=>fs.readFileSync(path.join(root,f),"utf8");
const mod=new WebAssembly.Module(Buffer.from(read("arcade-core/arcade.wasm.b64"),"base64"));
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
function load(name,seed,native){
  const random=rng(seed);
  const api=new WebAssembly.Instance(mod,{env:{random01:random,sine:Math.sin,cosine:Math.cos}}).exports;
  const exports={};
  const source=read("src/ui/Bulba"+name+".ts")+(name==="Wordle"?"\nexport {evaluate};":"");
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  const math=Object.create(Math);math.random=random;
  new Function("exports","require","Math",js)(exports,()=>({arcade:()=>native?api:null}),math);
  if(name==="Wordle")return exports.evaluate;
  const game=Object.create(exports["Bulba"+name].prototype);
  Object.assign(game,{core:native?api:null,isOpen:true,items:[1,2,3,4,5,6],leftKey:false,rightKey:false,
    touchLeft:0,touchRight:0,clock:0,updateStatus(){},finish(){},pushTrail(){},die(){this.dead=true;},
    updateMotes(){},loop(){},root:{},trail:[],particles:[],obstacles:[],passedCircles:[]});
  if(name==="Packer"){game.boxX=192;game.falling=[];game.score=game.elapsed=0;game.spawnTimer=950;game.over=false;api.reset();}
  else game.startRun();
  return game;
}
const old=load("Wordle",1,false),core=load("Wordle",1,true);
const words=read("public/assets/bulbawordle/words.txt").trim().replace(/ё/g,"е").split(/\s+/);
for(let i=0;i<words.length;i++)for(let j of [0,1,2,67,357,451,1000,1331]){
 const a=words[i],b=words[(i+j)%words.length];assert.deepEqual(old(a,b),core(a,b));
}
console.log("Wordle",words.length*8,"pairs");
for(const name of ["Packer","Pivvot"]){
 const a=load(name,1,false), b=load(name,1,true);
 let frames=0;
 for(let run=0;run<100;run++){
  if(name==="Pivvot"){a.startRun();b.startRun();a.dead=b.dead=false;}
  else for(const g of [a,b]){g.core?.reset();g.boxX=192;g.falling=[];g.score=g.elapsed=0;g.spawnTimer=950;g.over=false;}
  const rnd=rng(run);
  for(let f=0;f<4500;f++){
    const dt=10+rnd()*23,dir=Math.sin(f*.035+run);
    for(const g of [a,b]){
      g.left=g.leftKey=dir<-.3;g.right=g.rightKey=dir>.3;
      if(name==="Packer")g.step(dt);else g.update(dt);
    }
    frames++;
    if(name==="Packer"){
      assert.equal(a.over,b.over);assert.equal(a.score,b.score);assert.equal(a.boxX,b.boxX);
      if(a.over)break;
      assert.deepEqual(a.falling,b.falling);
    }else{
      assert.equal(a.dead,b.dead);
      if(a.dead)break;
      for(const field of ["elapsed","traveled","angle","loopT"])assert.equal(a[field],b[field]);
      assert.deepEqual(a.obstacles,b.obstacles);
      assert.deepEqual(a.loopCircle,b.loopCircle);
      assert.deepEqual(a.passedCircles,b.passedCircles);
    }
  }
 }
 console.log(name,frames,"frames");
}

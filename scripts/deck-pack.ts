import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import { BODY_FILE, BODY_NO_EARS_FILE, WARDROBE_ITEMS } from "../src/data/wardrobe";
import type { Plugin } from "vite";

function pack() {
  const load = (file: string) => PNG.sync.read(readFileSync("public/assets/" + file));
  const body = load(BODY_FILE);
  let x0=body.width, y0=body.height, x1=0, y1=0;
  for (let y=0;y<body.height;y++) for(let x=0;x<body.width;x++) {
    if (!body.data[(y*body.width+x)*4+3]) continue;
    x0=Math.min(x,x0); y0=Math.min(y,y0); x1=Math.max(x+1,x1); y1=Math.max(y+1,y1);
  }
  const chunks=[Buffer.from("BDA1")];
  const codes=new Set<string>();
  for (const {code,file} of [{code:"body",file:BODY_FILE},{code:"body_no_ears",file:BODY_NO_EARS_FILE},...WARDROBE_ITEMS]) {
    const name=Buffer.from(code);
    if (!name.length || name.length>255 || codes.has(code)) throw Error(code);
    codes.add(code);
    const img=load(file);
    const layer=Buffer.alloc(1530);
    // Area averaging with premultiplied alpha, in the same body crop for all layers.
    for(let i=0;i<720;i++) {
      const col=i%24,row=Math.floor(i/24);
      const left=x0+Math.round(col*(x1-x0)/24), right=x0+Math.round((col+1)*(x1-x0)/24);
      const top=y0+Math.round(row*(y1-y0)/30), bottom=y0+Math.round((row+1)*(y1-y0)/30);
      let r=0,g=0,b=0,a=0;
      for(let y=top;y<bottom && y<img.height;y++) for(let x=left;x<right && x<img.width;x++) {
        const k=(y*img.width+x)*4, alpha=img.data[k+3];
        r+=img.data[k]*alpha; g+=img.data[k+1]*alpha; b+=img.data[k+2]*alpha; a+=alpha;
      }
      if (!a || a<128*(right-left)*(bottom-top)) continue;
      layer.writeUInt16LE(((r/a>>3)<<11)|((g/a>>2)<<5)|(b/a>>3),2*i);
      layer[1440+(i>>3)] |= 128>>(i%8);
    }
    chunks.push(Buffer.from([name.length]),name,layer);
  }
  return Buffer.concat(chunks);
}

export function deckPack(): Plugin {
  return {
    name:"deck-wardrobe",
    generateBundle(){ this.emitFile({type:"asset",fileName:"deck.bin",source:pack()}); },
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        if(req.url!=="/Bulbasaur-Office/deck.bin") return next();
        res.setHeader("Content-Type","application/octet-stream");
        res.end(pack());
      });
    }
  };
}

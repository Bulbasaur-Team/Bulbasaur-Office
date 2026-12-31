import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import { BODY_FILE, BODY_NO_EARS_FILE, WARDROBE_ITEMS } from "../src/data/wardrobe";
import type { Plugin } from "vite";

function pack(hd = false) {
  const load = (file: string) => PNG.sync.read(readFileSync("public/assets/" + file));
  const body = load(BODY_FILE);
  let x0=body.width, y0=body.height, x1=0, y1=0;
  for (let y=0;y<body.height;y++) for(let x=0;x<body.width;x++) {
    if (!body.data[(y*body.width+x)*4+3]) continue;
    x0=Math.min(x,x0); y0=Math.min(y,y0); x1=Math.max(x+1,x1); y1=Math.max(y+1,y1);
  }
  const chunks=[Buffer.from(hd ? "BDA2" : "BDA1")];
  const codes=new Set<string>();
  for (const {code,file} of [{code:"body",file:BODY_FILE},{code:"body_no_ears",file:BODY_NO_EARS_FILE},...WARDROBE_ITEMS]) {
    const name=Buffer.from(code);
    if (!name.length || name.length>255 || codes.has(code)) throw Error(code);
    codes.add(code);
    const img=load(file);
    chunks.push(Buffer.from([name.length]),name);
    for(const [width,height] of hd ? [[24,30],[72,90]] : [[24,30]]) {
      const pixels=width*height;
      const layer=Buffer.alloc(pixels*2+pixels/8);
      // Area averaging with premultiplied alpha, in the same body crop for all layers.
      for(let i=0;i<pixels;i++) {
        const col=i%width,row=Math.floor(i/width);
        const left=x0+Math.round(col*(x1-x0)/width), right=x0+Math.round((col+1)*(x1-x0)/width);
        const top=y0+Math.round(row*(y1-y0)/height), bottom=y0+Math.round((row+1)*(y1-y0)/height);
        let r=0,g=0,b=0,a=0;
        for(let y=top;y<bottom && y<img.height;y++) for(let x=left;x<right && x<img.width;x++) {
          const k=(y*img.width+x)*4, alpha=img.data[k+3];
          r+=img.data[k]*alpha; g+=img.data[k+1]*alpha; b+=img.data[k+2]*alpha; a+=alpha;
        }
        if (!a || a<128*(right-left)*(bottom-top)) continue;
        layer.writeUInt16LE(((r/a>>3)<<11)|((g/a>>2)<<5)|(b/a>>3),2*i);
        layer[pixels*2+(i>>3)] |= 128>>(i%8);
      }
      chunks.push(layer);
    }
  }
  return Buffer.concat(chunks);
}

export function deckPack(): Plugin {
  return {
    name:"deck-wardrobe",
    generateBundle(){
      this.emitFile({type:"asset",fileName:"deck.bin",source:pack()});
      this.emitFile({type:"asset",fileName:"deck-hd.bin",source:pack(true)});
    },
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const hd=req.url==="/Bulbasaur-Office/deck-hd.bin";
        if(!hd && req.url!=="/Bulbasaur-Office/deck.bin") return next();
        res.setHeader("Content-Type","application/octet-stream");
        res.end(pack(hd));
      });
    }
  };
}

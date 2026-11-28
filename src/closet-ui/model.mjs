process.env.ORT_DISABLE_TELEMETRY = '1';

import { fileURLToPath } from 'node:url';

export const labels = ['Short-sleeve top','Long-sleeve top','Short-sleeve jacket','Jacket','Vest','Camisole','Shorts','Trousers','Skirt','Short-sleeve dress','Long-sleeve dress','Sleeveless dress','Slip dress'];
const size = 416;
let sessionPromise;

function inputTensor(ort, image, left, width) {
  const scale = Math.min(size/width, size/image.h);
  const scaledW = Math.round(width*scale), scaledH = Math.round(image.h*scale);
  const padX = Math.floor((size-scaledW)/2), padY = Math.floor((size-scaledH)/2);
  const plane = size*size;
  const data = new Float32Array(3*plane).fill(114/255);
  for (let y=0;y<scaledH;y++) {
    const sy=Math.min(image.h-1,Math.floor((y+.5)/scale));
    for(let x=0;x<scaledW;x++) {
      const sx=left+Math.min(width-1,Math.floor((x+.5)/scale));
      const src=(sy*image.w+sx)*3, dst=(y+padY)*size+x+padX;
      for(let c=0;c<3;c++) data[c*plane+dst]=image.rgb[src+c]/255;
    }
  }
  return {tensor:new ort.Tensor('float32',data,[1,3,size,size]),scale,padX,padY};
}

export function overlap(a,b) {
  const width=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x));
  const height=Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  const area=width*height;
  return area/(a.w*a.h+b.w*b.h-area);
}

export async function detectGarments(image) {
  const ort = await import('onnxruntime-node');
  sessionPromise ??= ort.InferenceSession.create(fileURLToPath(new URL('./models/garments.onnx',import.meta.url)),{intraOpNumThreads:2}).catch(error => {
    sessionPromise = undefined;
    throw error;
  });
  const session=await sessionPromise;
  const windows=[[0,image.w]];
  if(image.w>image.h*1.35 && image.w>=300) {
    const width=Math.ceil(image.w*.6);
    windows.push([0,width],[image.w-width,width]);
  }
  const found=[];
  for(const [left,width] of windows) {
    const {tensor,scale,padX,padY}=inputTensor(ort,image,left,width);
    const {output0}=await session.run({images:tensor}, ['output0']);
    const stride=output0.dims[2], data=output0.data;
    for(let i=0;i<data.length;i+=stride) {
      const score=data[i+4],label=labels[data[i+5]];
      if(score<.18 || !label) continue;
      const x=Math.max(0,Math.round((data[i]-padX)/scale));
      const y=Math.max(0,Math.round((data[i+1]-padY)/scale));
      const right=Math.min(width,Math.round((data[i+2]-padX)/scale));
      const bottom=Math.min(image.h,Math.round((data[i+3]-padY)/scale));
      if(right-x<4 || bottom-y<4) continue;
      if(width!==image.w && ((left>0 && x<3) || (left+width<image.w && right>width-3))) continue;
      found.push({x:left+x,y,w:right-x,h:bottom-y,label,score});
    }
    output0.dispose(); tensor.dispose();
  }
  const unique=[];
  for(const b of found.sort((a,b)=>b.score-a.score)) {
    if(!unique.some(old=>overlap(b,old)>.58)) unique.push(b);
    if(unique.length===40) break;
  }
  return unique;
}

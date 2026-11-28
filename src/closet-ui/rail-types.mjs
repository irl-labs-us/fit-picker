import { readFileSync } from 'node:fs';

// These Fashion-MNIST prototypes depict front views. Compare normalized garment
// shapes in a small grid and expose multiple possible types for occluded views.
const labels = new Map([[0,'T-shirt'], [2,'sweater'], [3,'dress'], [4,'coat'], [6,'shirt']]);
const side = 14;
const bank = readFileSync(new URL('./models/fashion-mnist/references.bin',import.meta.url));
const gallery = [];
function descriptor(width,height,foreground) {
  const grid = new Float32Array(side*side);
  const counts = new Uint32Array(grid.length);
  const step = Math.max(1,Math.floor(Math.min(width,height)/56));
  for (let y=0; y<height; y+=step) {
    for (let x=0; x<width; x+=step) {
      const i = Math.floor(y*side/height)*side + Math.floor(x*side/width);
      grid[i] += foreground(x,y) ? 1 : 0;
      counts[i]++;
    }
  }
  return grid.map((value,i)=>value/Math.max(1,counts[i]));
}
for (let offset=0;offset<bank.length;offset+=785) {
  const label=labels.get(bank[offset]);
  if (!label) continue;
  const pixels=bank.subarray(offset+1,offset+785);
  let left=28,top=28,right=-1,bottom=-1;
  for(let y=0;y<28;y++) for(let x=0;x<28;x++) {
    if (pixels[y*28+x]<=15) continue;
    left=Math.min(left,x); right=Math.max(right,x);
    top=Math.min(top,y); bottom=Math.max(bottom,y);
  }
  if(right>=left && bottom>=top) gallery.push({label,grid:descriptor(right-left+1,bottom-top+1,(x,y)=>pixels[(y+top)*28+x+left]>15)});
}
export function guessRailTypes(image,box,centerColor) {
  const grid=descriptor(box.w,box.h,(x,y)=>{
    const pos=3*((box.y+y)*image.w+box.x+x);
    return centerColor.every((channel,c)=>Math.abs(channel-image.rgb[pos+c])<50);
  });
  const scores=new Map([...labels.values()].map(label=>[label,[]]));
  for (const ref of gallery) {
    let distance=0;
    for(let i=0;i<grid.length;i++) distance+=(ref.grid[i]-grid[i])**2;
    scores.get(ref.label).push(distance);
  }
  return [...scores].map(([label,distances])=>({
    label,score:distances.sort((a,b)=>a-b).slice(0,3).reduce((a,b)=>a+b,0)
  })).sort((a,b)=>a.score-b.score).map(r=>r.label);
}

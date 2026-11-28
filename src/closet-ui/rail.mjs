import { guessRailTypes } from './rail-types.mjs';

function railSeams(image,box,limit) {
  const {x,y,w,h}=box;
  // Score persistent color boundaries along the hanging bodies, allowing angled
  // seams. Short texture edges and the horizontal rail contribute little.
  const gap=Math.max(4,Math.round(image.w*.034));
  if(w<gap*2 || h<8) return [];
  const span=Math.max(1,Math.round(image.w*.005));
  const mid=y+h*.55, candidates=[];
  const step=Math.max(1,Math.floor(h/100));
  for(let col=x+gap;col<x+w-gap;col+=Math.max(1,Math.floor(span/2))) {
    let best;
    for(const slope of [-.4,-.3,-.2,-.1,0,.1,.2,.3,.4]) {
      let strong=0,total=0,sum=0;
      for(let row=Math.floor(y+h*.27);row<y+h*.83;row+=step) {
        const cx=Math.round(col+(row-mid)*slope);
        if(cx-span<x || cx+span>=x+w) continue;
        const l=(row*image.w+cx-span)*3, r=l+span*6;
        const delta=Math.max(Math.abs(image.rgb[l]-image.rgb[r]),Math.abs(image.rgb[l+1]-image.rgb[r+1]),Math.abs(image.rgb[l+2]-image.rgb[r+2]));
        if(delta>14) strong++;
        sum+=Math.min(90,delta); total++;
      }
      if(total<h*.4/step || strong<total*.52) continue;
      const score=sum/total;
      if(score>18 && (!best || score>best.score)) best={col,slope,score};
    }
    if(best) candidates.push(best);
  }
  const cuts=[];
  for(const e of candidates.sort((a,b)=>b.score-a.score)) {
    if(cuts.every(c=>Math.abs(c.col-e.col)>=gap &&
      (c.col-e.col)*(c.col-e.col+(c.slope-e.slope)*h*.28)>0 &&
      (c.col-e.col)*(c.col-e.col-(c.slope-e.slope)*h*.28)>0)) cuts.push(e);
  }
  return cuts.slice(0,limit).sort((a,b)=>a.col-b.col);
}

// Name partial views conservatively. A strong color signal is often more useful
// for identifying the reviewed piece than a precise cut hidden behind a hanger.
function garmentColor(image, box) {
  const channels = [[], [], []];
  for (let i=0; i<9; i++) {
    for (let j=0; j<9; j++) {
      const x = Math.floor(box.x + box.w * (.25 + i / 16));
      const y = Math.floor(box.y + box.h * (.28 + j / 18));
      const pos = 3 * (y * image.w + x);
      channels.forEach((values, c) => values.push(image.rgb[pos+c]));
    }
  }
  return channels.map(values => values.sort((a,b)=>a-b)[40]);
}

function colorName([r,g,b]) {
  const max = Math.max(r,g,b), min = Math.min(r,g,b);
  if (max < 55) return 'Black';
  if (max-min < Math.max(18,max*.12)) return min>213 ? 'White' : 'Gray';
  const d = max-min;
  const hue = ((max===r ? (g-b)/d : max===g ? 2+(b-r)/d : 4+(r-g)/d)*60+360)%360;
  if (hue<15 || hue>=345) return 'Red';
  if (hue<46) return max<175 ? 'Brown' : min>125 ? 'Beige' : 'Orange';
  if (hue<68) return 'Yellow';
  if (hue<170) return 'Green';
  if (hue<255) return max<100 ? 'Navy' : 'Blue';
  return hue<300 ? 'Purple' : 'Pink';
}

export function regionColor(image, box) {
  return colorName(garmentColor(image, box));
}

export function railSuggestions(image, limit, count) {
  // Try the central garment bodies at two heights. Choose one coherent row so
  // the same sleeve is never returned twice by overlapping scan windows.
  let best = [];
  let band;
  for (const [top, bottom] of [[.08,.96],[.22,.82],[.04,.62],[.38,.98]]) {
    const row = {x:0, y:Math.floor(image.h*top), w:image.w, h:Math.floor(image.h*(bottom-top))};
    const seams = railSeams(image,row,(count ?? limit)-1);
    if (seams.length>=(count ? 1 : 2) && seams.reduce((n,e)=>n+e.score,0) > best.reduce((n,e)=>n+e.score,0)) {
      best=seams;
      band=row;
    }
  }
  if (!band && !count) return [];
  band ??= {x:0,y:0,w:image.w,h:image.h};
  const edges = [0,...best.map(e=>e.col),image.w];
  // When the wearer gives a count, split the widest remaining span where
  // similar fabrics have no visible seam. These crops remain editable guesses.
  while (count && edges.length <= count) {
    let widest = 0;
    for (let i=1;i<edges.length-1;i++) {
      if (edges[i+1]-edges[i]>edges[widest+1]-edges[widest]) widest=i;
    }
    edges.splice(widest+1,0,Math.floor((edges[widest]+edges[widest+1])/2));
  }
  return edges.slice(1).flatMap((right,i)=>{
    const left=edges[i], width=right-left;
    // A broad empty wall at either end is common in closet photos.
    if ((!count && width>image.w*.38) || width<1) return [];
    const box={x:left,y:band.y,w:width,h:band.h};
    const rgb=garmentColor(image,box);
    const color=colorName(rgb);
    const types=guessRailTypes(image,box,rgb);
    const alternatives=[...new Set([types[1], 'shirt', 'sweater'])].filter(t=>t!==types[0]);
    return [{...box,label:color+' '+types[0],alternatives:alternatives.map(t=>color+' '+t),uncertain:true}];
  });
}

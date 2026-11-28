const wardrobe = [
  ['Sage floral midi + flat sandals','The flat sandals are easy on grass or gravel. Carry the ivory wrap for a breezy ceremony.','Sage floral midi dress, ivory wrap and tan flat sandals'],
  ['Plum jumpsuit + cropped jacket','The tailored jumpsuit gives you trousers for a dressy occasion. Take off the taupe jacket when you head inside.','Plum jumpsuit, taupe jacket and tan block heels'],
  ['Rose silk blouse + navy satin skirt','The silk and satin dress up a simple silhouette. Black ballet flats keep it comfortable for standing or dancing.','Rose blouse, navy satin midi skirt and black ballet flats'],
  ['Blue Oxford + charcoal trousers','The crisp collar and tailored trousers work for a meeting, and the black loafers keep the outfit walkable.','Pale blue shirt, charcoal trousers and black loafers'],
  ['Navy blazer + dark jeans','The blazer sharpens the cream tee for work. Leave it on for a meeting or take it off for a casual afternoon.','Navy blazer, cream tee, dark jeans and brown loafers'],
  ['Camel cardigan + green midi skirt','A soft office layer with more movement than trousers. The ankle boots carry the look through to dinner.','Camel cardigan, forest green midi skirt and black ankle boots'],
  ['Oat knit + indigo jeans','The raincoat layers over the knit, and waterproof boots make this a practical option for a wet walk.','Oat knit, indigo jeans, olive raincoat and black boots'],
  ['Striped tee + navy cardigan','Two light layers let you adjust between a cool commute and a warm room.','Striped tee, navy cardigan, jeans and black ankle boots'],
  ['Ink dress + oat knit','Wear the knit over the dress during the day and lift it off for dinner.','Ink midi dress, oat knit and black boots']
];
function renderLooks(plan) {
  const words=plan.map(part=>part.activity).join(' ').toLowerCase();
  const outdoors=plan.some(part=>part.setting==='Outdoors') || /\b(outdoor\w*|garden|grass|beach|park|breez\w*)\b/.test(words);
  const formal=/\b(wedding|ceremony|reception|gala|cocktail|formal|dressy)\b/.test(words);
  const work=/\b(work|office|business|client|meeting|interview|conference|presentation)\b/.test(words);
  const dinner=/\b(dinner|date|restaurant|theat(?:er|re))\b/.test(words);
  let order=[7,6,8,4,5];
  let context='For an everyday outfit';
  if(formal){
    order=outdoors?[0,1,2,3,5]:[2,1,0,3,5];
    context=outdoors?'For an outdoor celebration':'For a dressy occasion';
  }else if(work){
    order=dinner?[5,4,3,7,8]:[3,4,5,7,8];
    context=dinner?'For work and dinner':'For work';
  }else if(dinner){order=[8,2,5,4,1];context='For going out';}
  else if(outdoors || /\b(rain\w*|wet|hike|walking)\b/.test(words)){order=[6,7,4,5,3];context='For time outside';}
  const avoidDress=/\b(?:no|without|avoid)\s+(?:a\s+)?(?:dress(?:es)?|skirts?)\b|\b(?:prefer|want|wear)\s+(?:pants|trousers)\b/.test(words);
  if(avoidDress)order=[...new Set([...order,1,3,4,6,7])].filter(i=>![0,2,5,8].includes(i));
  const host=el('looks');host.replaceChildren(node('h2','Your primary fit'));
  order.slice(0,3).forEach((id,index)=>{
    if(index===1)host.append(node('h2','Two alternatives'));
    const [title,reason,alt]=wardrobe[id];
    const card=node('article','',index?'alt':'box');
    const picture=document.createElement('img');
    picture.src=id<6?'look-'+id+'.webp':'casual-'+(id-6)+'.webp';
    picture.alt=alt;picture.style.cssText='display:block;width:min(100%,350px);max-height:410px;object-fit:contain;background:#f3ede3;border-radius:6px;margin:12px 0';
    if(index===0)card.append(node('small',context));
    card.append(node('h3',title),picture,node('p',reason));
    if(index===0){
      const layers=['ivory wrap','taupe jacket',null,null,'navy blazer','camel cardigan','olive raincoat','navy cardigan','oat knit'];
      plan.forEach((part,slot)=>{
        if(!part.activity.trim()||part.setting==='Unspecified')return;
        const layer=layers[id];
        const advice=part.setting==='Indoors'?(layer?'Remove the '+layer+' if the room feels warm.':'Wear the outfit as shown indoors.'):part.setting==='Door-to-door ride'?(layer?'Carry the '+layer+' for the short trip between doors.':'Pack an outer layer for the trip between doors.'):(layer?'Bring the '+layer+' for time outside.':'Bring a separate outer layer if it turns cool.');
        const detail=node('p','');detail.append(node('b',plan.length===1?'Setting':periods[slot]),' · '+advice);card.append(detail);
      });
    }
    host.append(card);
  });
}

(() => {
 const keys=FLIPStore.keys;
 function validateSnapshot(payload){
  if(!payload||Array.isArray(payload)||typeof payload!=='object')throw Error('Ungültiger Speicherstand.');
  for(const [key,value] of Object.entries(payload)){if(!keys.includes(key)||typeof value!=='string')throw Error('Ungültiger Speicherstand.')}
  if(payload.flip_neon_boxes){
   const boxes=JSON.parse(payload.flip_neon_boxes);
   if(!Array.isArray(boxes)||boxes.some(b=>!b||typeof b.name!=='string'||!Array.isArray(b.words)||b.words.some(w=>!Array.isArray(w)||typeof w[0]!=='string'||typeof w[1]!=='string')))throw Error('Ungültige Karten.');
  }
  if(payload.flip_wallet){const wallet=JSON.parse(payload.flip_wallet);if(!wallet||!Number.isSafeInteger(wallet.coins)||wallet.coins<0)throw Error('Ungültiger Münzstand.')}
  for(const key of keys.filter(k=>k!=='flip_latin_draft'))if(payload[key])JSON.parse(payload[key]);
  return payload;
 }
 function mergeCards(cloud,guest){
  validateSnapshot(cloud);validateSnapshot(guest);
  const result={...cloud};const remote=JSON.parse(cloud.flip_neon_boxes||'[]');const local=JSON.parse(guest.flip_neon_boxes||'[]');
  const normalized=s=>s.trim().normalize('NFKC').toLocaleLowerCase('de');
  const wordKey=w=>JSON.stringify([normalized(w[0]),normalized(w[1])]);
  for(const box of local){
   if(box.deletedAt){
    if(!remote.some(b=>b.trashId&&b.trashId===box.trashId))remote.push({...box});
    continue;
   }
   const existing=new Set(remote.filter(b=>!b.deletedAt&&(normalized(b.name)===normalized(box.name)||normalized(b.name)===normalized(box.name+' (Import)'))).flatMap(b=>b.words.map(wordKey)));
   const indices=box.words.map((_,i)=>i).filter(i=>{const key=wordKey(box.words[i]);if(existing.has(key))return false;existing.add(key);return true});
   if(!indices.length)continue;
   const imported={...box,name:remote.some(b=>!b.deletedAt&&normalized(b.name)===normalized(box.name))?box.name+' (Import)':box.name,words:indices.map(i=>box.words[i])};
   if(Array.isArray(box.levels))imported.levels=indices.map(i=>box.levels[i]??0);
   remote.push(imported);
  }
  result.flip_neon_boxes=JSON.stringify(remote);return result;
 }
 window.FLIPAccountCore={validateSnapshot,mergeCards};
})();

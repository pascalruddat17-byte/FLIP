(function(root){
 'use strict';
 function change(boxes,index,deleted,persist,now=Date.now()){
  const box=boxes[index];
  if(!box||Boolean(box.deletedAt)===deleted)throw Error('Box nicht verfügbar.');
  const next=boxes.slice(),updated={...box};
  if(deleted){updated.deletedAt=now;updated.trashId=root.crypto.randomUUID()}
  else{delete updated.deletedAt;delete updated.trashId}
  next[index]=updated;
  // Persist the complete snapshot before replacing any live state.
  persist(JSON.stringify(next));return next;
 }
 const api={change};if(typeof module==='object'&&module.exports)module.exports=api;else root.FLIPBoxTrash=api;
})(typeof window==='object'?window:globalThis);

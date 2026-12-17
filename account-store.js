// Separate guest and account caches. Auth tokens and admin device credentials are never synced.
(() => {
 const keys=['flip_neon_boxes','flip_wallet','flip_learning_streak','flip_progress_settings','flip_practice_reminder','flip_answer_keys','flip_latin_draft'];
 const active=sessionStorage.getItem('flip_active_user');
 const prefix=active ? `flip_user:${active}:` : '';
 let ready=false;
 window.FLIPStore={
  keys, user:active,
  getItem:key=>localStorage.getItem(prefix+key),
  setItem(key,value){
   if(!keys.includes(key))throw Error('Unknown storage key');
   localStorage.setItem(prefix+key,value);
   if(ready&&active){localStorage.setItem(prefix+'dirty','1');window.dispatchEvent(new Event('flip-data-changed'))}
  },
  removeItem(key){localStorage.removeItem(prefix+key);if(ready&&active){localStorage.setItem(prefix+'dirty','1');window.dispatchEvent(new Event('flip-data-changed'))}},
  snapshot(user=active){const p=user?`flip_user:${user}:`:'';return Object.fromEntries(keys.map(k=>[k,localStorage.getItem(p+k)]).filter(([,v])=>v!==null))},
  install(user,payload){const p=`flip_user:${user}:`;for(const k of keys){if(typeof payload[k]==='string')localStorage.setItem(p+k,payload[k]);else localStorage.removeItem(p+k)}},
  revision(user=active){return Number(localStorage.getItem(`flip_user:${user}:revision`)||0)},
  synced(user,revision){localStorage.setItem(`flip_user:${user}:revision`,String(revision));localStorage.removeItem(`flip_user:${user}:dirty`)},
  isDirty(user=active){return localStorage.getItem(`flip_user:${user}:dirty`)==='1'},
  ready(){ready=true}
 };
})();

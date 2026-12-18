'use strict';
(()=>{
 const $=id=>document.getElementById(id);let version=0;
 function clear(){version++;$('questRankRows').replaceChildren();$('questRankMe').textContent='';$('questRankStatus').textContent=''}
 async function load(){
  const request=++version,user=window.FLIPAccount?.bannerState();$('questRankRows').replaceChildren();$('questRankMe').textContent='';
  if(!user?.ready){$('questRankStatus').textContent='Für die Rangliste bitte online anmelden.';return}
  $('questRankStatus').textContent='Rangliste laden …';
  try{
   const data=await window.FLIPAccount.questRanking();if(request!==version||window.FLIPAccount.bannerState().userId!==user.userId||!window.FLIPAccount.bannerState().ready)return;
   if(!data||!Array.isArray(data.rows))throw Error('INVALID_DATA');
   for(const entry of data.rows){
    const row=document.createElement('li');row.className='quest-rank-row'+(entry.me?' mine':'');
    const rank=document.createElement('span');rank.className='quest-rank-position';rank.textContent='#'+entry.position;
    const name=document.createElement('strong');name.textContent=entry.username+(entry.me?' · Du':'');const score=document.createElement('span');score.textContent=entry.score+' / 3';row.append(rank,name,score);$('questRankRows').append(row);
   }
   $('questRankMe').textContent=data.me?'Dein Platz: #'+data.me.position+' · '+data.me.score+' / 3 Quests':'Du nimmst aktuell nicht teil.';
   $('questRankStatus').textContent=data.rows.length?'Top 50 · '+data.total+' Teilnehmende · '+data.day:'Noch niemand dabei. Sei der Erste!';
  }catch(error){if(request!==version)return;$('questRankStatus').textContent=error.message==='SYNC_REQUIRED'?'Speichere zuerst deinen Cloud-Stand im Accountmenü.':'Rangliste gerade nicht erreichbar. Bitte online erneut versuchen.'}
 }
 $('questRankRefresh').onclick=load;
 window.addEventListener('flip-account-state',()=>{if(!window.FLIPAccount?.bannerState().ready)clear()});
 window.FLIPQuestRanking={load};
})();

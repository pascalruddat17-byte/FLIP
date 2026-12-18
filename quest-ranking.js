'use strict';
(()=>{
 const $=id=>document.getElementById(id);let version=0,claiming=false;
 function clear(){version++;$('questRankRows').replaceChildren();$('questPodium').replaceChildren();$('questRankMe').textContent='';$('questRankCountdown').textContent='';$('questWeekPrize').hidden=true;$('questRankStatus').textContent=''}
 function podium(rows){
  $('questPodium').replaceChildren();
  for(const place of [2,1,3]){
   const entry=rows.find(e=>e.position===place),tile=document.createElement('article');tile.className='podium-player place-'+place+(entry?.me?' mine':'');
   const avatar=document.createElement('div');avatar.className='podium-avatar';avatar.textContent=entry?entry.username.slice(0,2).toLocaleUpperCase('de'):'–';
   const name=document.createElement('strong');name.textContent=entry?entry.username+(entry.me?' · Du':''):'Noch frei';const points=document.createElement('small');points.textContent=entry?entry.score+' Punkte':'0 Punkte';
   const step=document.createElement('div');step.className='podium-step';const rank=document.createElement('b');rank.textContent=place;const prize=document.createElement('span');prize.textContent=({1:150,2:100,3:50})[place]+' Münzen';step.append(rank,prize);tile.append(avatar,name,points,step);$('questPodium').append(tile);
  }
 }
 async function load(){
  const request=++version,user=window.FLIPAccount?.bannerState();$('questRankRows').replaceChildren();$('questRankMe').textContent='';$('questWeekPrize').hidden=true;
  if(!user?.ready){clear();$('questRankStatus').textContent='Für die Rangliste bitte online anmelden.';return}
  $('questRankStatus').textContent='Wochenliga laden …';
  try{
   const data=await window.FLIPAccount.questRanking();if(request!==version||window.FLIPAccount.bannerState().userId!==user.userId||!window.FLIPAccount.bannerState().ready)return;
   if(!data||!Array.isArray(data.rows)||!data.ends_at)throw Error('INVALID_DATA');
   podium(data.rows);
   for(const entry of data.rows){
    const row=document.createElement('li');row.className='quest-rank-row'+(entry.me?' mine':'');
    const rank=document.createElement('span');rank.className='quest-rank-position';rank.textContent='#'+entry.position;
    const name=document.createElement('strong');name.textContent=entry.username+(entry.me?' · Du':'');const score=document.createElement('span');score.textContent=entry.score+' Punkte';row.append(rank,name,score);$('questRankRows').append(row);
   }
   $('questRankCountdown').textContent='Reset: '+new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',weekday:'long',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(data.ends_at));
   $('questRankMe').textContent=data.me?'Dein Platz: #'+data.me.position+' · '+data.me.score+' Punkte':'Du nimmst aktuell nicht teil.';
   $('questRankStatus').textContent=data.rows.length?'Top 50 · '+data.total+' Teilnehmende · Woche ab '+data.week:'Noch niemand dabei. Sei der Erste!';
   const rewards=Array.isArray(data.rewards)?data.rewards:[],bonus=rewards.reduce((sum,r)=>sum+r.coins,0);
   if(bonus>0){$('questWeekPrize').hidden=false;$('questPrizeSummary').textContent='Deine Wochenbelohnung: '+bonus+' Münzen · '+rewards.map(r=>'Platz '+r.position+' (Woche ab '+r.week+')').join(', ')}
  }catch(error){if(request!==version)return;$('questPodium').replaceChildren();$('questRankStatus').textContent=error.message==='SYNC_REQUIRED'?'Speichere zuerst deinen Cloud-Stand im Accountmenü.':'Rangliste gerade nicht erreichbar. Bitte online erneut versuchen.'}
 }
 $('questRankRefresh').onclick=load;
 $('questPrizeClaim').onclick=async()=>{if(claiming)return;claiming=true;$('questPrizeClaim').disabled=true;try{await window.FLIPAccount.claimQuestPrizes()}catch{$('questRankStatus').textContent='Belohnung nicht abgeholt. Bitte synchronisieren und erneut versuchen.'}finally{claiming=false;$('questPrizeClaim').disabled=false}};
 window.addEventListener('flip-account-state',()=>{if(!window.FLIPAccount?.bannerState().ready)clear()});
 setInterval(()=>{if(document.body.dataset.flipView==='quests'&&!$('questLeaguePanel').hidden&&!document.hidden&&!claiming)load()},60000);
 window.FLIPQuestRanking={load};
})();

(function(root){
 'use strict';
 const quests=[{id:'words',title:'20 Wörter meistern',detail:'20 verschiedene Wörter einmal richtig beantworten.',goal:20,reward:10,points:10},{id:'first',title:'Direkt gewusst',detail:'10 verschiedene Wörter beim ersten Versuch richtig.',goal:10,reward:10,points:15},{id:'rounds',title:'Eine volle Runde',detail:'Eine Runde mit 20 Wörtern abschließen.',goal:1,reward:15,points:25}];
 const day=(now=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 const normalize=s=>String(s).normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('de');
 const expected=solution=>String(solution).split(',')[0].trim();
 const matches=(input,solution)=>!!normalize(input)&&normalize(input)===normalize(expected(solution));
 function state(value,today=day()){
  if(!value||value.day!==today)return {day:today,words:[],first:[],rounds:0,claimed:[]};
  return {day:today,words:Array.isArray(value.words)?[...new Set(value.words.filter(x=>typeof x==='string'))]:[],first:Array.isArray(value.first)?[...new Set(value.first.filter(x=>typeof x==='string'))]:[],rounds:Number.isSafeInteger(value.rounds)&&value.rounds>0?value.rounds:0,claimed:Array.isArray(value.claimed)?value.claimed.filter(x=>quests.some(q=>q.id===x)):[]};
 }
 function record(value,event,today=day()){
  const next=state(value,today);
  if(event.kind==='word'){
   if(!next.words.includes(event.key))next.words.push(event.key);
   if(event.first&&!next.first.includes(event.key))next.first.push(event.key);
  }else if(event.kind==='round'&&event.total>=20)next.rounds++;
  return next;
 }
 const progress=(value,quest)=>quest.id==='rounds'?value.rounds:value[quest.id].length;
 function claim(wallet,id,today=day()){
  const q=quests.find(q=>q.id===id),s=state(wallet.quests,today);
  if(!q||s.claimed.includes(id)||progress(s,q)<q.goal)return null;
  s.claimed.push(id);return {...wallet,coins:wallet.coins+q.reward,quests:s};
 }
 const api={quests,day,expected,matches,state,record,progress,claim};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.FLIPLearning=api;
})(typeof window==='object'?window:globalThis);

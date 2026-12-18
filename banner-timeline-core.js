((root,factory)=>{if(typeof module==='object'&&module.exports)module.exports=factory();else root.FLIPBannerTimelineCore=factory()})(typeof window==='object'?window:globalThis,()=>{
 'use strict';
 function normalizeTimeline(data){
  if(!['24h','7d','30d','90d'].includes(data?.period)||!Array.isArray(data.points)||!data.points.length||data.points.length>90)throw Error('Ungültiger Zeitverlauf.');
  let previous=-Infinity;
  const points=data.points.map(point=>{
   const at=Date.parse(point.at),until=Date.parse(point.until),views=point.views;
   if(!Number.isFinite(at)||!Number.isFinite(until)||until<=at||at<=previous||!(views===null||Number.isSafeInteger(views)&&views>=0))throw Error('Ungültiger Zeitverlauf.');
   previous=at;return {at,until,views,partial:point.partial===true};
  });
  return {period:data.period,granularity:data.granularity==='hour'?'hour':'day',coverage:Date.parse(data.coverage_start),generated:Date.parse(data.generated_at),points,total:points.reduce((sum,p)=>sum+(p.views||0),0)};
 }
 function scale(maximum){
  if(!Number.isFinite(maximum)||maximum<0)throw Error('Ungültige Aufrufzahl.');
  if(maximum===0)return {ceiling:1,ticks:[0,1]};
  const rough=maximum/4,power=10**Math.floor(Math.log10(rough)),fraction=rough/power;
  const step=Math.max(1,(fraction<=1?1:fraction<=2?2:fraction<=5?5:10)*power),ceiling=Math.ceil(maximum/step)*step;
  const ticks=[];for(let i=0;i<=Math.round(ceiling/step);i++)ticks.push(i*step);
  return {ceiling,ticks};
 }
 return Object.freeze({normalizeTimeline,scale});
});

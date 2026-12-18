(() => {
 'use strict';
 const $=id=>document.getElementById(id),C=window.FLIPBannerTimelineCore,api=()=>window.FLIPAccount;
 let period='24h',filters={},version=0,lastKey='',lastTime=0;
 const fmt=value=>new Intl.NumberFormat('de-DE').format(value);
 const date=(at,options={})=>new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',...options}).format(new Date(at));
 const stamp=at=>date(at,{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'shortOffset'});
 const allowed=()=>api()?.bannerState?.().admin&&api()?.bannerState?.().ready;
 function svgNode(tag,attrs={},text){const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value]of Object.entries(attrs))node.setAttribute(key,String(value));if(text!==undefined)node.textContent=text;return node}
 function render(data){
  const host=$('bannerTimelineChart');host.replaceChildren();$('bannerTimelineData').replaceChildren();
  const W=900,H=280,left=58,right=18,top=20,bottom=48,plotW=W-left-right,plotH=H-top-bottom;
  const {ceiling,ticks}=C.scale(Math.max(...data.points.map(p=>p.views||0)));
  const svg=svgNode('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':'Sichtbare Banneraufrufe im Zeitverlauf'});
  svg.append(svgNode('title',{},'Banneraufrufe nach Zeit'),svgNode('desc',{},'Die Höhe jedes Balkens zeigt die Aufrufe im Zeitraum. Graue Spalten haben keine verlässlichen Zeitdaten. Werte stehen auch in der Tabelle darunter.'));
  for(const value of ticks){const y=top+plotH*(1-value/ceiling);svg.append(svgNode('line',{x1:left,y1:y,x2:W-right,y2:y,class:'timeline-grid'}),svgNode('text',{x:left-10,y:y+4,'text-anchor':'end',class:'timeline-axis'},fmt(value)))}
  svg.append(svgNode('text',{x:left,y:12,class:'timeline-axis'},'Aufrufe'));
  const slot=plotW/data.points.length,labelEvery=Math.max(1,Math.ceil(data.points.length/7));
  data.points.forEach((point,index)=>{
   const x=left+index*slot,barWidth=Math.max(2,slot*.68),barHeight=point.views===null?plotH:plotH*point.views/ceiling;
   const description=stamp(point.at)+' · '+(point.views===null?'Keine Zeitdaten':fmt(point.views)+' Aufrufe'+(point.partial?' · teilweise erfasst / Zeitraum läuft':''));
   const group=svgNode('g',{class:'timeline-point','data-index':index});
   const bar=svgNode('rect',{x:x+(slot-barWidth)/2,y:point.views===null?top:top+plotH-barHeight,width:barWidth,height:point.views===null?plotH:Math.max(1,barHeight),rx:Math.min(4,barWidth/3),class:point.views===null?'timeline-unknown':point.partial?'timeline-bar timeline-partial':'timeline-bar'});
   const hit=svgNode('rect',{x,y:top,width:slot,height:plotH,fill:'transparent',tabindex:'0',role:'button','aria-label':description});hit.append(svgNode('title',{},description));
   const select=()=>{for(const node of svg.querySelectorAll('.is-selected'))node.classList.remove('is-selected');group.classList.add('is-selected');$('bannerTimelineTooltip').textContent=description};
   hit.addEventListener('pointerenter',select);hit.addEventListener('focus',select);hit.addEventListener('click',select);hit.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select()}});group.append(bar,hit);svg.append(group);
   if(index%labelEvery===0||index===data.points.length-1){const label=data.granularity==='hour'?date(point.at,{hour:'2-digit',minute:'2-digit'}):date(point.at,{day:'2-digit',month:'2-digit'});svg.append(svgNode('text',{x:x+slot/2,y:H-24,'text-anchor':'middle',class:'timeline-axis'},label))}
   const row=document.createElement('tr');for(const text of [stamp(point.at),point.views===null?'Keine Zeitdaten':fmt(point.views),point.views===null?'Nicht erfasst':point.partial?'Teilweise / läuft':'Erfasst']){const cell=document.createElement('td');cell.textContent=text;row.append(cell)}$('bannerTimelineData').append(row);
  });
  svg.append(svgNode('text',{x:W-right,y:H-3,'text-anchor':'end',class:'timeline-axis'},'Zeit · Berlin'));host.append(svg);
  $('bannerTimelineTotal').textContent=fmt(data.total);$('bannerTimelineUnit').textContent=data.granularity==='hour'?'Aufrufe pro Stunde':'Aufrufe pro Tag';
  const missing=data.points.some(p=>p.views===null||p.partial&&p.at<data.coverage);
  $('bannerTimelineStatus').textContent=(missing?'Zeitdaten verfügbar ab '+stamp(data.coverage)+'. Frühere Bereiche bleiben leer. ':'')+'Aktueller Zeitraum noch nicht abgeschlossen. Die Tabelle darunter zeigt weiterhin den gesamten gespeicherten Zeitraum.';
  $('bannerTimelineTooltip').textContent='Balken berühren oder mit der Tastatur auswählen, um den Wert zu sehen.';
 }
 async function load(next=filters,force=false){
  filters={...next};if(!allowed())return;
  const requestFilters={p_banner:filters.p_banner||null,p_search:filters.p_search||'',p_placement:filters.p_placement||'',p_period:period};
  const key=JSON.stringify(requestFilters);if(!force&&key===lastKey&&Date.now()-lastTime<10000)return;
  const current=++version,user=api().bannerState().userId;$('bannerTimelineStatus').textContent='Zeitverlauf wird geladen …';$('bannerTimelineChart').setAttribute('aria-busy','true');
  try{
   const result=await api().bannerRpc('flip_banner_timeline',requestFilters);
   if(current!==version||!allowed()||api().bannerState().userId!==user)return;
   render(C.normalizeTimeline(result));lastKey=key;lastTime=Date.now();
  }catch(error){if(current===version){$('bannerTimelineChart').replaceChildren();$('bannerTimelineData').replaceChildren();$('bannerTimelineTotal').textContent='—';$('bannerTimelineTooltip').textContent='';$('bannerTimelineStatus').textContent='Zeitverlauf konnte nicht geladen werden. Bitte aktualisieren.';lastKey=''}}
  finally{if(current===version)$('bannerTimelineChart').setAttribute('aria-busy','false')}
 }
 for(const button of document.querySelectorAll('[data-banner-period]'))button.onclick=()=>{period=button.dataset.bannerPeriod;for(const choice of document.querySelectorAll('[data-banner-period]'))choice.setAttribute('aria-pressed',String(choice===button));load(filters,true)};
 $('bannerTimelineRefresh').onclick=()=>load(filters,true);
 window.addEventListener('flip-account-state',()=>{if(!allowed()){++version;lastKey='';$('bannerTimelineChart').replaceChildren();$('bannerTimelineData').replaceChildren();$('bannerTimelineTotal').textContent='—';$('bannerTimelineTooltip').textContent='';$('bannerTimelineStatus').textContent=''}});
 window.FLIPBannerTimeline={load,refresh:()=>load(filters,true)};
})();

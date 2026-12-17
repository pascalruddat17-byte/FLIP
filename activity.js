(() => {
 function createReporter({send,isEligible,doc=document,win=window,now=()=>Date.now(),schedule=setTimeout,cancel=clearTimeout,every=setInterval,clearEvery=clearInterval,idleMs=60000,intervalMs=30000}){
  let running=false,lastInput=0,lastSent=false,chain=Promise.resolve(),timer=null,idle=null;
  const active=()=>running&&isEligible()&&!doc.hidden&&(!doc.hasFocus||doc.hasFocus())&&now()-lastInput<idleMs;
  function report(forceInactive=false){
   chain=chain.catch(()=>{}).then(async()=>{
    const next=!forceInactive&&active();
    if(!isEligible()){lastSent=false;return}
    if(next||lastSent){await send(next);lastSent=next}
   });
   return chain;
  }
  function touched(){
   if(!running)return;
   lastInput=now();cancel(idle);idle=schedule(()=>report().catch(()=>{}),idleMs);
   if(!lastSent)report().catch(()=>{});
  }
  const changed=()=>report().catch(()=>{}),hide=()=>report(true).catch(()=>{});
  for(const name of ['pointerdown','keydown','input','wheel','touchstart'])doc.addEventListener(name,touched,{passive:true});
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)touched();else changed()});
  win.addEventListener('focus',touched);win.addEventListener('blur',hide);win.addEventListener('pagehide',hide);
  return {
   start(){if(running)return;running=true;lastInput=now();touched();timer=every(changed,intervalMs)},
   async stop(){running=false;cancel(idle);clearEvery(timer);await report(true)},
   report,touched,
  };
 }
 function formatDuration(seconds){
  const value=Math.max(0,Number(seconds)||0);if(value===0)return '0 Min.';if(value<60)return '< 1 Min.';
  const minutes=Math.floor(value/60);return minutes<60?`${minutes} Min.`:`${Math.floor(minutes/60)} Std. ${minutes%60} Min.`;
 }
 window.FLIPActivity={createReporter,formatDuration};
})();

(() => {
 'use strict';
 const C=window.FLIPBannerCore,$=id=>document.getElementById(id),api=()=>window.FLIPAccount;
 const rpc=(name,args={})=>api().bannerRpc(name,args);const scope=window.FLIP_ACCOUNT_CONFIG.url;
 let feed=null,feedKey='',feedLoading=null,view=document.body.dataset.flipView||'home',currentUser='',ready=false,lastFeed=0,visit=new Map();
 const signed=new Map(),observed=new Map();
 function slotNodes(){return Array.from(document.querySelectorAll('[data-flip-banner-slot]'))}
 function stopCards(){for(const [card,state] of observed){clearTimeout(state.timer);state.media.pause?.();observer?.unobserve(card)}observed.clear();for(const host of slotNodes()){host.replaceChildren();host.hidden=true}}
 function accountState(){return api()?.bannerState?.()||{ready:false,admin:false,userId:null}}
 async function mediaUrl(path){const saved=signed.get(path);if(saved&&saved.until>Date.now())return saved.url;const response=await api().bannerStorage('object/sign/flip-banners/'+path.split('/').map(encodeURIComponent).join('/'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expiresIn:900})});const data=await response.json();if(!response.ok)throw Error(data.message||'Medium nicht erreichbar.');const raw=data.signedURL||data.signedUrl;if(typeof raw!=='string')throw Error('Medium nicht erreichbar.');const url=new URL(raw.startsWith('/object/')?scope+'/storage/v1'+raw:raw,scope);if(url.protocol!=='https:'||![new URL(scope).hostname,new URL(scope).hostname.replace(/\.supabase\.co$/,'.storage.supabase.co')].includes(url.hostname))throw Error('Ungültige Medienadresse.');signed.set(path,{url:url.href,until:Date.now()+12*60*1000});return url.href}
 function mediaNode(item,preview=false){
  const video=item.mime.startsWith('video/'),media=document.createElement(video?'video':'img');
  media.className='flip-banner-media';media.style.objectFit=item.fit==='cover'?'cover':'contain';
  function sizeToContent(){
   const width=video?media.videoWidth:media.naturalWidth,height=video?media.videoHeight:media.naturalHeight;
   if(!(width>0&&height>0&&Number.isFinite(width)&&Number.isFinite(height)))return;
   const parent=media.parentElement;if(!parent)return;
   parent.style.setProperty('--banner-ratio',String(width/height));
  }
  media.addEventListener(video?'loadedmetadata':'load',sizeToContent);
  if(video){media.addEventListener('resize',sizeToContent);media.muted=true;media.loop=!preview;media.playsInline=true;media.controls=preview;media.autoplay=!preview;media.preload='metadata';if(!preview){media.tabIndex=-1;media.disablePictureInPicture=true;media.disableRemotePlayback=true;media.setAttribute('controlslist','nodownload nofullscreen noremoteplayback');media.setAttribute('aria-label',item.name||'Werbevideo');media.addEventListener('contextmenu',event=>event.preventDefault())}}
  else{media.alt=item.name||'Banner';media.loading='lazy'}
  return media;
 }
 function unobscuredRatio(card,state){
  if(state.isVisible===false)return 0;
  if(typeof document.elementsFromPoint!=='function')return state.ratio;
  const r=card.getBoundingClientRect(),clip=state.intersection||r;
  const left=Math.max(r.left,clip.left,0),top=Math.max(r.top,clip.top,0),right=Math.min(r.right,clip.right,innerWidth),bottom=Math.min(r.bottom,clip.bottom,innerHeight);
  if(right<=left||bottom<=top)return 0;
  let clear=0;
  for(let x=0;x<3;x++)for(let y=0;y<3;y++){
   const front=document.elementsFromPoint(left+(x+.5)*(right-left)/3,top+(y+.5)*(bottom-top)/3)[0];
   if(front&&(front===card||card.contains(front)))clear++;
  }
  return state.ratio*clear/9;
 }
 function canShow(card,state){
  const video=state.media.tagName==='VIDEO',now=performance.now();
  if(video&&state.media.currentTime!==state.lastTime){state.lastTime=state.media.currentTime;state.progressAt=now;state.playing=!state.media.paused&&!state.media.seeking&&state.media.readyState>=3}
  const rect=card.getBoundingClientRect();
  if(!ready||document.hidden||!document.hasFocus()||state.ratio<C.requiredRatio({video,area:rect.width*rect.height})||!$('accountGate').hidden||document.querySelector('dialog[open]'))return false;
  return C.viewable({ratio:unobscuredRatio(card,state),area:rect.width*rect.height,loaded:video?state.media.readyState>=3:state.media.complete&&state.media.naturalWidth>0,video,playing:!state.media.paused&&state.playing&&now-state.progressAt<750,visible:!document.hidden,focused:document.hasFocus(),blocked:!$('accountGate').hidden||!!document.querySelector('dialog[open]'),online:ready&&navigator.onLine!==false})&&card.isConnected&&!card.closest('[hidden],.hidden');
 }
 function autoplay(state){
  if(state.media.tagName!=='VIDEO')return;
  const eligible=ready&&state.ratio>=.5&&!document.hidden&&document.hasFocus()&&$('accountGate').hidden&&!document.querySelector('dialog[open]');
  if(!eligible){state.media.pause();return}
  if(!state.media.paused||state.playAttempt||Date.now()-(state.lastPlayAttempt||0)<1500)return;
  state.playAttempt=true;state.lastPlayAttempt=Date.now();Promise.resolve(state.media.play()).catch(()=>{}).finally(()=>{state.playAttempt=false});
 }
 function qualify(card){
  const state=observed.get(card);if(!state)return;
  if(visit.get(state.visitKey)?.counted){clearTimeout(state.timer);state.timer=null;return}
  if(!canShow(card,state)){clearTimeout(state.timer);state.timer=null;return}
  if(state.timer||visit.get(state.visitKey)?.counted)return;
  state.timer=setTimeout(async()=>{
   state.timer=null;if(!canShow(card,state))return;
   const entry=visit.get(state.visitKey);if(!entry||entry.counted)return;entry.counted=true;
   for(let attempt=0;attempt<3;attempt++){if(!ready)break;try{await rpc('flip_banner_impression',{p_id:entry.id,p_banner:state.banner.id,p_placement:state.slot});return}catch{if(attempt<2)await new Promise(r=>setTimeout(r,2000*(attempt+1)))}}
  },C.requiredDuration(state.media.tagName==='VIDEO'));
 }
 if(typeof MutationObserver==='function')new MutationObserver(()=>{for(const [card,state] of observed){autoplay(state);qualify(card)}}).observe(document.body,{attributes:true,attributeFilter:['open'],subtree:true});
 let observer=null;
 if(typeof IntersectionObserver==='function'){
  const callback=entries=>{for(const entry of entries){const state=observed.get(entry.target);if(!state)continue;state.ratio=entry.intersectionRatio;state.intersection=entry.intersectionRect;state.isVisible=entry.isVisible;autoplay(state);qualify(entry.target)}};
  try{observer=new IntersectionObserver(callback,{threshold:[0,.3,.5,1],trackVisibility:true,delay:100})}catch{observer=new IntersectionObserver(callback,{threshold:[0,.3,.5,1]})}
 }
 let renderVersion=0;
 async function render(){const version=++renderVersion;stopCards();if(!ready||!feed||!observer)return;for(const host of slotNodes()){const slot=host.dataset.flipBannerSlot;if(C.slots[slot]?.view!==view)continue;const selected=C.selectBanners(feed,slot);if(!selected.length)continue;host.hidden=false;host.style.setProperty('--banner-count',String(selected.length));for(const banner of selected){const card=document.createElement('figure');card.className='flip-banner-view';const label=document.createElement('figcaption');label.textContent='Anzeige';const media=mediaNode(banner);card.append(label,media);host.append(card);const key=slot+':'+banner.id;if(!visit.has(key))visit.set(key,{id:crypto.randomUUID(),counted:false});const state={banner,slot,media,ratio:0,timer:null,visitKey:key,playing:false,lastTime:0,progressAt:0};observed.set(card,state);media.addEventListener('load',()=>qualify(card));media.addEventListener('loadeddata',()=>qualify(card));media.addEventListener('playing',()=>{state.playing=true;state.progressAt=performance.now();state.lastTime=media.currentTime;qualify(card)});for(const event of ['pause','waiting','stalled','seeking','emptied'])media.addEventListener(event,()=>{state.playing=false;qualify(card)});media.addEventListener('error',()=>{clearTimeout(state.timer);card.remove();observed.delete(card);if(!host.children.length)host.hidden=true});try{const url=await mediaUrl(banner.path);if(version!==renderVersion)return;media.src=url;observer.observe(card)}catch{card.remove();observed.delete(card);if(!host.children.length)host.hidden=true}}}}
 async function refresh(force=false){if(!ready)return;if(feedLoading)return feedLoading;if(!force&&Date.now()-lastFeed<45000)return;feedLoading=(async()=>{try{const requestedUser=currentUser;const data=await rpc('flip_banner_feed');if(!ready||currentUser!==requestedUser)return;const next=JSON.stringify({revision:data.revision,user:currentUser});const expired=Array.from(signed.values()).some(entry=>entry.until<=Date.now());feed=data;lastFeed=Date.now();if(force||next!==feedKey||expired){feedKey=next;await render()}}catch{stopCards()}finally{feedLoading=null}})();return feedLoading}
 function syncAccount(){const state=accountState(),next=state.ready&&state.userId||'';if(next===currentUser&&!!next===ready)return;ready=!!next;currentUser=next;feed=null;feedKey='';visit.clear();signed.clear();stopCards();if(ready)refresh(true)}
 window.addEventListener('flip-account-state',syncAccount);window.addEventListener('flip-view-change',event=>{const next=event.detail.view;if(next===view)return;view=next;visit.clear();render()});
 function updateVisibility(){for(const [card,state] of observed){autoplay(state);qualify(card)}if(!document.hidden){syncAccount();refresh()}}
 document.addEventListener('visibilitychange',updateVisibility);window.addEventListener('focus',updateVisibility);window.addEventListener('blur',updateVisibility);
 setInterval(()=>{syncAccount();if(!document.hidden)refresh();for(const [card,state] of observed){autoplay(state);qualify(card)}},250);
 window.FLIPBanners={refresh:()=>refresh(true),mediaUrl,mediaNode,openAdmin:()=>window.FLIPBannerAdmin?.open()};syncAccount();
})();

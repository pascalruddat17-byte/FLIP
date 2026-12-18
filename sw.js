'use strict';
const CACHE='flip-shell-quest-design-1';
const FILES=['./','./index.html','./accounts.js?v=weekly-1','./accounts.css?v=admin-tools-1','./account-config.js','./account-store.js','./account-core.js?v=trash-1','./box-trash.js?v=1','./learning-core.js?v=2','./quest-ranking.js?v=3','./activity.js','./banners-core.js?v=2','./banners.js?v=3','./banners-admin.js?v=4','./banner-timeline-core.js?v=1','./banner-timeline.js?v=1','./banners.css?v=4','./learn-layout.css?v=5','./quests.css?v=1','./learn-layout.js?v=2','./install.js','./manifest.webmanifest','./flip-icon-32.png','./flip-icon-180.png','./flip-icon-192.png','./flip-icon-512.png'];
const STATIC=new Set(FILES.map(file=>new URL(file,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES);await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('flip-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 // Cache only the public app shell. Supabase/API responses, sessions and user data never enter this cache.
 const request=event.request,url=new URL(request.url),scope=new URL(self.registration.scope);
 if(request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 const navigation=request.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===scope.pathname+'index.html');
 if(!navigation&&!STATIC.has(url.href))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{const response=await fetch(request);if(response.ok)await cache.put(navigation?new URL('./',scope).href:request,response.clone());return response}
  catch(error){const cached=await cache.match(navigation?new URL('./',scope).href:request);if(cached)return cached;throw error}
 })());
});

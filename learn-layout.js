'use strict';
(() => {
 const card=document.getElementById('flash'),title=document.getElementById('learnTitle');
 if(!card||!title)return;
 let frame=0;
 function fit(){
  frame=0;
  if(!document.body.classList.contains('learning')||card.classList.contains('hidden'))return;
  title.title=title.textContent;
  for(const word of card.querySelectorAll('.study-word')){
   word.style.removeProperty('font-size');
   if(!word.clientWidth||!word.clientHeight)continue;
   const preferred=parseFloat(getComputedStyle(word).fontSize);
   let low=12,high=preferred;
   if(word.scrollHeight<=word.clientHeight+1&&word.scrollWidth<=word.clientWidth+1)continue;
   // Long translations must fit too, including the currently hidden reverse side.
   for(let n=0;n<8;n++){
    const size=(low+high)/2;word.style.fontSize=size+'px';
    if(word.scrollHeight>word.clientHeight+1||word.scrollWidth>word.clientWidth+1)high=size;else low=size;
   }
   word.style.fontSize=low+'px';
  }
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(fit)}
 new ResizeObserver(schedule).observe(card);
 new MutationObserver(schedule).observe(card,{subtree:true,characterData:true,childList:true});
 window.addEventListener('flip-view-change',schedule);
 window.addEventListener('resize',schedule);
 window.visualViewport?.addEventListener('resize',schedule);
 document.fonts?.ready.then(schedule);
})();

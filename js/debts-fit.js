(function(){
 function fit(){const b=document.getElementById('debtsOwedTotal');if(!b)return;const w=b.parentNode.clientWidth;if(!w)return;b.style.fontSize='';let fs=parseFloat(getComputedStyle(b).fontSize),n=0;while(b.scrollWidth>w-2&&fs>20&&n++<50){fs-=2;b.style.fontSize=fs+'px'}}
 const b=document.getElementById('debtsOwedTotal');
 if(b){new MutationObserver(fit).observe(b,{childList:true,characterData:true,subtree:true});if(window.ResizeObserver)new ResizeObserver(fit).observe(b.parentNode)}
 window.addEventListener('resize',fit);
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);
 fit();
})();

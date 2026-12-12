(function(){
 const BACK_MS=2000;
 const timers=new WeakMap();
 function setFlip(b,on){
  clearTimeout(timers.get(b));
  b.classList.toggle('is-flipped',on);
  b.setAttribute('aria-pressed',String(on));
  if(on)timers.set(b,setTimeout(()=>setFlip(b,false),BACK_MS));
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-flip]');
  if(!b)return;
  setFlip(b,!b.classList.contains('is-flipped'));
 });
})();

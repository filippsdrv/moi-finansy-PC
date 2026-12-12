(function(){
 document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-flip]');
  if(!b)return;
  const on=!b.classList.contains('is-flipped');
  b.classList.toggle('is-flipped',on);
  b.setAttribute('aria-pressed',String(on));
 });
})();

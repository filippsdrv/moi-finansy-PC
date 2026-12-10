(function(){
 function prog(){
  let t=0;try{t=Math.max(0,Number(currentVersion().params.rentTarget)||0)}catch(e){}
  const v=Number((state.balances||{}).rent)||0,bar=$('dashRentBar'),tx=$('dashRentProg');if(!bar||!tx)return;
  bar.style.width=(t>0?Math.min(100,Math.round(v/t*100)):0)+'%';
  tx.className=t>0&&v>=t?'ok':'';tx.textContent=t>0?(v>=t?'накоплена ✓':fmt(v)+' из '+fmt(t)):'';
 }
 const orig=window.renderDashboard;
 window.renderDashboard=function(){const r=orig.apply(this,arguments);prog();return r};
 document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.go)));
 prog();
})();

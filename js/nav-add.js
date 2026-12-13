(function(){
  const m=document.getElementById('addMenu'),dm=document.getElementById('addDebtMenu'),open=()=>{m.hidden=false},close=()=>{m.hidden=true;dm.hidden=true};
  document.getElementById('navAdd').addEventListener('click',()=>{try{const l=state.shiftLive,S=document.getElementById('amShiftS');if(S){S.hidden=!l}}catch(e){}open()});
  m.addEventListener('click',e=>{if(e.target===m){close();return}const b=e.target.closest('[data-do],[data-act]');if(!b)return;if(b.dataset.act==='debt'){m.hidden=true;dm.hidden=false;return}close();if(b.dataset.act==='shift'){setTimeout(()=>{if(window.openShiftSheet)window.openShiftSheet()},0);return}const t=document.getElementById(b.dataset.do);if(t)setTimeout(()=>t.click(),0)});
  dm.addEventListener('click',e=>{if(e.target===dm){close();return}const b=e.target.closest('[data-do]');if(!b)return;close();showPage('debts');const t=document.getElementById(b.dataset.do);if(t)setTimeout(()=>t.click(),0)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(!m.hidden||!dm.hidden))close()});
})();

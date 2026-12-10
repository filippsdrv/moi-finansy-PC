(function(){
 const m=document.getElementById('addMenu'),open=()=>{m.hidden=false},close=()=>{m.hidden=true};
 document.getElementById('navAdd').addEventListener('click',()=>{try{const l=state.shiftLive,T=document.getElementById('amShiftT'),S=document.getElementById('amShiftS');if(T){T.textContent=l?'Смена идёт':'Смена';S.textContent=l?'Отметить приезд, отъезд или возвращение':'Учёт рабочего времени'}}catch(e){}open()});
 m.addEventListener('click',e=>{if(e.target===m){close();return}const b=e.target.closest('[data-do],[data-act]');if(!b)return;close();if(b.dataset.act==='shift'){setTimeout(()=>{if(window.openShiftSheet)window.openShiftSheet()},0);return}if(b.dataset.act==='debt'){setTimeout(()=>{try{showPage('debts');if(typeof showDebtSubpage==='function'&&document.getElementById('debtsLanding'))try{document.querySelectorAll('.debt-subpage').forEach(function(x){x.hidden=true});document.getElementById('debtsLanding').hidden=false}catch(e){}}catch(e){}},0);return}const t=document.getElementById(b.dataset.do);if(t)setTimeout(()=>t.click(),0)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!m.hidden)close()});
})();

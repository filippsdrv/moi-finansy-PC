(function(){
 const $=id=>document.getElementById(id);
 const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const day=v=>{v=String(v||'');return /^\d{4}-\d{2}-\d{2}/.test(v)?v.slice(0,10):''};
 function firstDate(){let m='';const add=v=>{v=day(v);if(v&&(!m||v<m))m=v};
  ['records','incomes','expenses','debtPayments','transfers'].forEach(k=>(state[k]||[]).forEach(x=>add(x.date)));
  (state.debts||[]).forEach(d=>add(d.createdAt));return m}
 function limits(){const t=iso(new Date()),f=firstDate()||t;return {min:f>t?t:f,max:t}}
 const clamp=(v,l)=>!v?v:(v<l.min?l.min:v>l.max?l.max:v);
 function refresh(init){const f=$('csvFrom'),t=$('csvTo');if(!f||!t)return;const l=limits();
  f.min=t.min=l.min;f.max=t.max=l.max;
  if(init||!f.value)f.value=l.min;if(init||!t.value)t.value=l.max;
  f.value=clamp(f.value,l);t.value=clamp(t.value,l);
  $('csvRangeHint').textContent='История доступна с '+l.min.split('-').reverse().join('.')+' по '+l.max.split('-').reverse().join('.')}
 function exportRange(){const l=limits();let f=clamp($('csvFrom').value,l),t=clamp($('csvTo').value,l);
  if(!f||!t){showToast('Укажи даты «С» и «По»');return}
  if(f>t){const x=f;f=t;t=x;$('csvFrom').value=f;$('csvTo').value=t}
  const inR=d=>{d=day(d);return d&&d>=f&&d<=t},bak={};
  const keys=['records','incomes','expenses','debtPayments','debts','balances','customAccounts','paramsVersions'];
  keys.forEach(k=>bak[k]=state[k]);
  try{
   state.records=(bak.records||[]).filter(x=>inR(x.date));state.incomes=(bak.incomes||[]).filter(x=>inR(x.date));
   state.expenses=(bak.expenses||[]).filter(x=>inR(x.date));state.debtPayments=(bak.debtPayments||[]).filter(x=>inR(x.date));
   state.debts=(bak.debts||[]).filter(x=>inR(x.createdAt));state.balances={};state.customAccounts=[];state.paramsVersions=[];
   const n=state.records.length+state.incomes.length+state.expenses.length+state.debtPayments.length+state.debts.length;
   if(!n){showToast('За этот период операций нет');return}
   window.__csvName='moi-finansy-'+f+'_'+t+'.csv';exportPlan();showToast('CSV за период сохранён: '+n+' записей')
  }finally{keys.forEach(k=>state[k]=bak[k]);window.__csvName=null}}
 const wire=()=>{const b=$('csvExportRange');if(!b||b.dataset.w)return;b.dataset.w='1';b.onclick=exportRange;
  ['csvFrom','csvTo'].forEach(id=>{const e=$(id);['focus','click','change'].forEach(n=>e.addEventListener(n,()=>refresh(false)))});refresh(true)};
 wire();setInterval(()=>{wire();const f=$('csvFrom');if(f&&f.offsetParent)refresh(false)},1500);
})();

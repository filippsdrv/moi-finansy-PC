(function(){
 const $=id=>document.getElementById(id),dt=d=>{const x=String(d.date||d.createdAt||'').slice(0,10);return x?x.split('-').reverse().join('.'):'без даты'};
 const ord=a=>a.slice().sort((x,y)=>String(x.date||x.createdAt||'')<String(y.date||y.createdAt||'')?-1:1);
 window.__debtPick=function(opts,dir){
  opts=ord(opts);const tot=opts.reduce((a,d)=>a+(Number(d.remaining)||0),0),owed=dir==='owed';
  let m=$('debtPick');if(!m){m=document.createElement('div');m.id='debtPick';m.className='an3-modal';m.hidden=true;document.body.appendChild(m);
   m.addEventListener('click',e=>{if(e.target===m){m.hidden=true;return}const b=e.target.closest&&e.target.closest('[data-pk]');if(!b)return;m.hidden=true;const k=b.dataset.pk;if(k==='x')return;if(k==='all')window.__debtPayAll(m._o);else openDebtPayment(k)})}
  m._o=opts;
  m.innerHTML='<div class="sh"><small>'+(owed?'Вернуть долг':'Получить возврат')+'</small><h3>Что закрываем?</h3><p>Можно закрыть весь долг сразу или выбрать отдельную запись.</p>'
   +'<button type="button" class="dpk-opt all" data-pk="all"><div><b>Весь долг целиком</b><em>'+opts.length+' '+(opts.length<5?'записи':'записей')+', закроются от старых к новым</em></div><span>'+fmt(tot)+'</span></button>'
   +opts.map(d=>'<button type="button" class="dpk-opt" data-pk="'+String(d.id).replace(/"/g,'')+'"><div><b>Запись от '+dt(d)+'</b><em>'+(d.amount&&Number(d.amount)!==Number(d.remaining)?'из '+fmt(d.amount):'выдана полностью')+'</em></div><span>'+fmt(d.remaining)+'</span></button>').join('')
   +'<button type="button" class="dpk-cancel" data-pk="x">Отмена</button></div>';
  m.hidden=false};
 window.__debtPayAll=function(opts){
  openDebtPayment(opts[0].id);window.__payAll=ord(opts).map(d=>d.id);
  const tot=opts.reduce((a,d)=>a+(Number(d.remaining)||0),0),d0=opts[0];
  $('debtPaymentTitle').textContent=d0.direction==='owed'?'Погасить весь долг':'Получить весь возврат';
  $('debtPaymentSubtitle').textContent=d0.name+' · общий остаток '+fmt(tot)+' · '+opts.length+' записей';
  $('debtPaymentAmount').value=tot};
 window.__payAllSave=function(A){
  const ds=window.__payAll.map(id=>(state.debts||[]).find(x=>x.id===id)).filter(Boolean),st=t=>{$('debtPaymentStatus').textContent=t;$('debtPaymentStatus').classList.add('show')};
  if(!ds.length)return;
  const tot=ds.reduce((a,d)=>a+(Number(d.remaining)||0),0),amount=Number($('debtPaymentAmount').value),key=$('debtPaymentAccount').value,date=$('debtPaymentDate').value,comment=$('debtPaymentComment').value.trim(),owed=ds[0].direction==='owed';
  if(!Number.isFinite(amount)||amount<=0)return st('Введи сумму больше нуля.');
  if(amount>tot+0.0001)return st('Сумма больше общего остатка '+fmt(tot)+'.');
  try{
   let cur=state,left=amount;
   ds.forEach(d=>{if(left<=0.0001)return;const p=Math.min(Number(d.remaining)||0,left);if(p<=0)return;cur=A.createPayment(cur,{debtId:d.id,type:owed?'repay':'receive',amount:p,accountKey:key,date,comment}).state;left=Math.round((left-p)*100)/100});
   state=cur;persist();renderDebts();renderDashboard();renderHistory();refreshOpeningForm();closeDebtPayment();showPage('debts');showToast(owed?'Долг погашен: '+fmt(amount):'Возврат зачислен: '+fmt(amount));
  }catch(err){st(err&&err.message?err.message:'Не удалось записать платёж.')}};
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#debtPayFull');if(!b)return;const v=window.__payAll?window.__payAll.reduce((a,id)=>a+((state.debts||[]).find(x=>x.id===id)||{}).remaining||0,0):((state.debts||[]).find(x=>x.id===activeDebtId)||{}).remaining||0;$('debtPaymentAmount').value=v});
})();

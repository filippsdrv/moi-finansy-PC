(function(){
 const list=()=>{if(!Array.isArray(state.voluntaryDebts))state.voluntaryDebts=[];return state.voluntaryDebts};
 const round=n=>Math.round((Number(n)||0)*100)/100;
 const uid=p=>p+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
 const paidOf=d=>round((d.payments||[]).reduce((n,p)=>n+(Number(p.amount)||0),0));
 const remOf=d=>Math.max(0,round((Number(d.amount)||0)-paidOf(d)));
 const find=id=>list().find(d=>String(d.id)===String(id));
 const dlabel=v=>typeof debtDateLabel==='function'?debtDateLabel(v):v;
 let activeId=null,editingId=null,from='landing';
 const status=(el,msg)=>{el.textContent=msg;el.classList.add('show')};

 function rowMarkup(d){const rem=remOf(d),paid=paidOf(d),pct=d.amount>0?Math.min(100,paid/d.amount*100):0;
  return '<button type="button" class="vd-row'+(rem<=0?' done':'')+'" data-vd="'+escapeHtml(d.id)+'"><span class="vd-name">'+escapeHtml(d.name)+'</span><b>'+(rem>0?fmt(rem):'Возвращено')+'</b><small>'+(d.date?'с '+escapeHtml(dlabel(d.date))+' · ':'')+'возвращено '+fmt(paid)+' из '+fmt(d.amount)+'</small><span class="vd-bar"><i style="width:'+pct.toFixed(1)+'%"></i></span></button>'}
 const sorted=()=>[...list()].sort((a,b)=>(remOf(a)>0?0:1)-(remOf(b)>0?0:1)||String(b.date||'').localeCompare(String(a.date||'')));
 function render(){
  const total=list().reduce((n,d)=>n+remOf(d),0),note=$('vdLandingNote');
  if(note){note.hidden=!list().some(d=>remOf(d)>0);$('vdLandingTotal').textContent=fmt(total)}
  if($('vdSummaryTotal'))$('vdSummaryTotal').textContent=fmt(total);
  const pl=$('vdPageList');if(pl)pl.innerHTML=list().length?sorted().map(rowMarkup).join(''):'<div class="empty">Пока ничего нет. Нажми «Добавить», чтобы записать долг, который тебе простили.</div>';
  const pb=$('vdPeopleBlock');if(pb){const active=sorted().filter(d=>remOf(d)>0);pb.innerHTML=active.length?'<div class="vd-block-title"><span>Добровольные возвраты</span><small>не входят в сумму · '+fmt(total)+'</small></div>'+active.map(rowMarkup).join(''):''}
  document.querySelectorAll('[data-vd]').forEach(r=>r.onclick=()=>openDetail(r.dataset.vd));
 }
 window.renderVoluntaryDebts=render;

 /* navigation */
 const origShow=window.showDebtSubpage;
 window.showDebtSubpage=function(id){origShow(id);$('debtVoluntaryPage').hidden=id!=='debtVoluntaryPage';if(id==='debtVoluntaryPage')render();const m=document.querySelector('main');if(m)m.scrollTop=0};
 function openPage(f){from=f;window.showDebtSubpage('debtVoluntaryPage')}
  $('vdLandingNote').onclick=()=>openPage('landing');
 $('openVoluntaryPage').onclick=()=>openPage('list');
 $('vdBack').onclick=()=>{if(from==='list')window.showDebtSubpage('debtListPage');else{$('debtVoluntaryPage').hidden=true;$('debtsLanding').hidden=false;const m=document.querySelector('main');if(m)m.scrollTop=0}};
 const origBackList=$('backFromDebtList').onclick;
 const origRender=window.renderDebts;
 window.renderDebts=function(){origRender.apply(this,arguments);render()};
 const origShowPage=window.showPage;
 window.showPage=function(id){if(id==='debts'){$('debtVoluntaryPage').hidden=true;['debtListPage','debtPeoplePage','debtHistoryPage','debtChartPage'].forEach(x=>$(x).hidden=true);$('debtsLanding').hidden=false}return origShowPage.apply(this,arguments)};

 /* form */
 function fillNames(){const names=new Set();(state.debtContacts||[]).forEach(c=>c.name&&names.add(c.name));list().forEach(d=>d.name&&names.add(d.name));$('vdNames').innerHTML=[...names].map(n=>'<option value="'+escapeHtml(n)+'"></option>').join('')}
 function openForm(id){editingId=id||null;const d=id?find(id):null;fillNames();$('vdFormStatus').classList.remove('show');$('vdFormTitle').textContent=d?'Изменить добровольный долг':'Добровольный возврат';$('vdFormSave').textContent=d?'Сохранить изменения':'Добавить';$('vdFormDelete').hidden=!d;$('vdName').value=d?d.name:'';$('vdAmount').value=d?d.amount:'';$('vdDate').value=d?d.date||'':localToday();$('vdNote').value=d?d.note||'':'';$('vdFormModal').hidden=false;setTimeout(()=>$(d?'vdAmount':'vdName').focus(),0)}
 const closeForm=()=>{$('vdFormModal').hidden=true;editingId=null};
 $('vdAddBtn').onclick=()=>window.openDebtEntry('voluntary');
 $('vdFormClose').onclick=closeForm;$('vdFormCancel').onclick=closeForm;
 $('vdFormSave').onclick=()=>{
  const name=$('vdName').value.trim(),amount=round($('vdAmount').value),date=$('vdDate').value||localToday(),note=$('vdNote').value.trim();
  if(!name||!(amount>0))return status($('vdFormStatus'),'Укажи имя и сумму больше нуля.');
  if(editingId){const d=find(editingId);if(!d)return closeForm();if(amount+0.001<paidOf(d))return status($('vdFormStatus'),'Сумма не может быть меньше уже возвращённой ('+fmt(paidOf(d))+').');d.name=name;d.amount=amount;d.date=date;d.note=note;showToast('Изменения сохранены')}
  else{list().push({id:uid('vd'),name,amount,date,note,createdAt:new Date().toISOString(),payments:[]});showToast('Добровольный долг добавлен')}
  persist();closeForm();render();if(activeId&&!$('vdDetailModal').hidden)openDetail(activeId);if(window.renderHistory)renderHistory();
 };
 $('vdFormDelete').onclick=()=>{const d=find(editingId);if(!d)return;const has=(d.payments||[]).length;openOperationConfirm(has?'Удалить добровольный долг «'+d.name+'»? Все его возвраты будут отменены, деньги вернутся на счета.':'Удалить добровольный долг «'+d.name+'»?',()=>{const cur=find(d.id);if(!cur)return;for(const p of cur.payments||[])if(!restoreMoney(p))return;state.voluntaryDebts=list().filter(x=>x.id!==cur.id);persist();closeForm();$('vdDetailModal').hidden=true;activeId=null;render();renderDashboard();if(window.renderHistory)renderHistory();showToast('Добровольный долг удалён')})};

 /* detail */
 function openDetail(id){const d=find(id);if(!d)return;activeId=id;const rem=remOf(d);$('vdDetailName').textContent=d.name;$('vdDetailSub').textContent=[d.date?'с '+dlabel(d.date):'','сумма '+fmt(d.amount),d.note].filter(Boolean).join(' · ');$('vdDetailRemaining').textContent=fmt(rem);
  $('vdDetailRows').innerHTML=(d.payments||[]).length?[...d.payments].reverse().map(p=>'<div class="vd-pay-row"><div><span>'+escapeHtml(dlabel(p.date)||'Без даты')+'</span><small>'+escapeHtml(p.accountName||'')+(p.comment?' · '+escapeHtml(p.comment):'')+'</small></div><b>'+fmt(p.amount)+'</b><button type="button" class="secondary" data-vd-cancel="'+escapeHtml(p.id)+'">Отменить</button></div>').join(''):'<div class="vd-pay-empty">Возвратов пока нет.</div>';
  $('vdDetailPay').disabled=rem<=0;$('vdDetailModal').hidden=false;
  $('vdDetailRows').querySelectorAll('[data-vd-cancel]').forEach(b=>b.onclick=()=>cancelPayment(d.id,b.dataset.vdCancel));
 }
 const closeDetail=()=>{$('vdDetailModal').hidden=true;activeId=null};
 $('vdDetailClose').onclick=closeDetail;
 $('vdDetailEdit').onclick=()=>{const id=activeId;closeDetail();openForm(id)};
 $('vdDetailPay').onclick=()=>openPay(activeId);
 window.openVoluntaryDebtDetail=openDetail;

 /* payment */
 function restoreMoney(p){const key=p.accountKey;if(String(key).startsWith('custom:')&&!(state.customAccounts||[]).some(a=>a.id===String(key).slice(7))){showToast('Счёт «'+(p.accountName||key)+'» удалён, вернуть деньги нельзя');return false}setAccountBalance(key,accountBalance(key)+(Number(p.amount)||0));return true}
 function cancelPayment(debtId,payId){const d=find(debtId),p=d&&(d.payments||[]).find(x=>String(x.id)===String(payId));if(!p)return;openOperationConfirm('Отменить возврат '+fmt(p.amount)+'? Деньги вернутся на счёт «'+(p.accountName||p.accountKey)+'».',()=>{const dd=find(debtId),pp=dd&&(dd.payments||[]).find(x=>String(x.id)===String(payId));if(!pp||!restoreMoney(pp))return;dd.payments=dd.payments.filter(x=>String(x.id)!==String(payId));persist();render();renderDashboard();if(window.renderHistory)renderHistory();openDetail(debtId);showToast('Возврат отменён')})}
 function openPay(id){const d=find(id);if(!d)return;const rem=remOf(d);$('vdPaySub').textContent=d.name+' · осталось '+fmt(rem);$('vdPayAccount').innerHTML=accountOptions().map(([n,k])=>'<option value="'+escapeHtml(k)+'">'+escapeHtml(n)+' · '+fmt(accountBalance(k))+'</option>').join('');$('vdPayAmount').value='';$('vdPayAmount').max=rem;$('vdPayDate').value=localToday();$('vdPayComment').value='';$('vdPayStatus').classList.remove('show');$('vdPayModal').hidden=false;setTimeout(()=>$('vdPayAmount').focus(),0)}
 const closePay=()=>{$('vdPayModal').hidden=true};
 $('vdPayClose').onclick=closePay;$('vdPayCancel').onclick=closePay;
 $('vdPaySave').onclick=()=>{const d=find(activeId);if(!d)return closePay();const amount=round($('vdPayAmount').value),key=$('vdPayAccount').value,date=$('vdPayDate').value||localToday(),rem=remOf(d);
  if(!(amount>0))return status($('vdPayStatus'),'Введи сумму больше нуля.');
  if(amount>rem+0.001)return status($('vdPayStatus'),'Сумма больше остатка ('+fmt(rem)+').');
  if(amount>accountBalance(key)+0.001)return status($('vdPayStatus'),'На выбранном счёте недостаточно денег.');
  const acc=accountOptions().find(a=>a[1]===key);
  setAccountBalance(key,accountBalance(key)-amount);
  d.payments=d.payments||[];d.payments.push({id:uid('vdp'),amount,date,accountKey:key,accountName:acc?acc[0]:key,comment:$('vdPayComment').value.trim(),createdAt:new Date().toISOString()});
  persist();closePay();render();renderDashboard();if(window.renderHistory)renderHistory();openDetail(d.id);showToast(remOf(d)<=0?'Долг возвращён полностью':'Возврат записан')};
 ['vdFormModal','vdDetailModal','vdPayModal'].forEach(id=>$(id).addEventListener('click',e=>{if(e.target===$(id))$(id).hidden=true}));

 /* history integration */
 const origOps=window.getUnifiedOperations;
 window.getUnifiedOperations=function(){const ops=origOps.apply(this,arguments);list().forEach(d=>(d.payments||[]).forEach(p=>ops.push({id:'vd_'+p.id,type:'debtPayment',date:p.date||'',createdAt:p.createdAt||'',amount:Number(p.amount)||0,title:'Добровольный возврат · '+d.name,detail:(p.accountName||'')+(p.comment?' · '+p.comment:''),recordId:p.id,debtId:d.id,voluntary:true,accountKey:p.accountKey||'',accountName:p.accountName||'',categoryName:''})));return ops};
 const origTappable=window.operationTappable;
 window.operationTappable=function(o){return o&&o.voluntary?true:origTappable.apply(this,arguments)};
 const hl=$('unifiedHistoryList');
 const voluntaryRow=e=>{const row=e.target.closest('.operation-row[data-tap]');if(!row||row.dataset.opType!=='debtPayment')return null;for(const d of list())if((d.payments||[]).some(p=>String(p.id)===row.dataset.opId))return d;return null};
 hl.addEventListener('click',e=>{const d=voluntaryRow(e);if(d){e.stopPropagation();openDetail(d.id)}},true);
 hl.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const d=voluntaryRow(e);if(d){e.preventDefault();e.stopPropagation();openDetail(d.id)}},true);
 render();
})();

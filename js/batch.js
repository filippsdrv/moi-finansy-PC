(function(){
 const round=n=>Math.round((Number(n)||0)*100)/100;
 const uid=p=>p+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

 /* ---------- расширенный режим ---------- */
 const isAdv=()=>{const v=state.settings&&state.settings.advanced;return v===undefined?Number(state.balances&&state.balances.reserveDebt)>0:!!v};
 window.applyAdvancedMode=function(){document.body.classList.toggle('adv-off',!isAdv());const c=$('advancedMode');if(c)c.checked=isAdv()};
 const sp=window.showPage;
 window.showPage=function(id){const r=sp.apply(this,arguments);window.applyAdvancedMode();return r};
 window.applyAdvancedMode();

 /* ---------- запоминание последнего расхода ---------- */
 const oe=window.openExpenseModal;
 window.openExpenseModal=function(){
  oe.apply(this,arguments);
  const list=(state.expenses||[]).filter(e=>e.categoryId&&e.accountKey);if(!list.length)return;
  const last=list.reduce((a,b)=>String(b.createdAt||b.date||'')>=String(a.createdAt||a.date||'')?b:a);
  const c=$('expenseCategory'),a=$('expenseAccount');
  if(c&&[...c.options].some(o=>o.value===last.categoryId))c.value=last.categoryId;
  if(a&&[...a.options].some(o=>o.value===last.accountKey))a.value=last.accountKey;
 };

 /* ---------- сверка остатка ---------- */
 const adjList=()=>{if(!Array.isArray(state.adjustments))state.adjustments=[];return state.adjustments};
 const accKey=()=>editingCustomAccountId!==null?'custom:'+editingCustomAccountId:editingBuiltInAccountKey;
 const diffBox=document.createElement('div');diffBox.id='editAccountDiff';
 $('editAccountBalance').after(diffBox);
 let prevBalance=0;
 function updateDiff(){if($('editAccountModal').dataset.mode==='create'){diffBox.textContent='';diffBox.className='';return}const raw=$('editAccountBalance').value.trim(),n=Number(raw);if(raw===''||!Number.isFinite(n)){diffBox.textContent='';diffBox.className='';return}const d=round(n-prevBalance);diffBox.className=d>0?'up':d<0?'down':'';diffBox.textContent=d===0?'Остаток совпадает с учётным.':'Разница '+(d>0?'+':'−')+fmt(Math.abs(d))+' — запишется в историю как корректировка.'}
 const oo=window.openEditAccountModal;
 window.openEditAccountModal=function(o){
  oo.apply(this,arguments);
  prevBalance=Number(o.balance)||0;
  const custom=o.customId!==null&&o.customId!==undefined;
  if(o&&o.create){$('editAccountTitle').textContent='Новый счёт';const createHint=document.querySelector('#editAccountModal .expense-head .hint');if(createHint)createHint.textContent='Название, остаток и раздел на странице «Счета».';const createLab=document.querySelector('label[for="editAccountBalance"]');if(createLab)createLab.textContent='Текущий остаток, ₽';diffBox.textContent='';diffBox.className='';return}
  $('editAccountTitle').textContent=(custom?'Счёт «':'Сверка счёта «')+o.label+'»';
  const hint=document.querySelector('#editAccountModal .expense-head .hint');if(hint)hint.textContent='Введи фактический остаток. Разница запишется в историю как корректировка.';
  const lab=document.querySelector('label[for="editAccountBalance"]');if(lab)lab.textContent='Реальный остаток, ₽';
  updateDiff();
 };
 $('editAccountBalance').addEventListener('input',updateDiff);
 let snap=null;
 $('editAccountSave').addEventListener('click',()=>{const key=accKey();snap=key?{key,prev:accountBalance(key),name:editingCustomAccountId!==null?((state.customAccounts||[]).find(a=>String(a.id)===String(editingCustomAccountId))||{}).name:null}:null},true);
 $('editAccountSave').addEventListener('click',()=>{
  if(!snap)return;const cur=accountBalance(snap.key),delta=round(cur-snap.prev);
  if(Math.abs(delta)>=0.01){
   const opt=(typeof accountOptions==='function'?accountOptions():[]).find(a=>a[1]===snap.key);
   adjList().push({id:uid('adj'),date:localToday(),createdAt:new Date().toISOString(),accountKey:snap.key,accountName:(opt&&opt[0])||snap.name||snap.key,delta,comment:'Сверка остатка'});
   persist();if(window.renderHistory)renderHistory();
  }
  snap=null;
 });
 const og=window.getUnifiedOperations;
 window.getUnifiedOperations=function(){const ops=og.apply(this,arguments);adjList().forEach(a=>ops.push({id:'adj_'+a.id,type:'adjustment',date:a.date||'',createdAt:a.createdAt||'',amount:Math.abs(Number(a.delta)||0),delta:Number(a.delta)||0,title:'Корректировка · '+a.accountName,detail:a.comment||'',recordId:a.id,accountKey:a.accountKey,accountName:a.accountName,categoryName:''}));return ops};
 const ot=window.operationTappable;
 window.operationTappable=function(o){return o&&o.type==='adjustment'?true:ot.apply(this,arguments)};
 function cancelAdjustment(id){const a=adjList().find(x=>String(x.id)===String(id));if(!a)return;
  openOperationConfirm('Отменить корректировку '+(a.delta>0?'+':'−')+fmt(Math.abs(a.delta))+' по счёту «'+a.accountName+'»? Остаток вернётся к прежнему значению.',()=>{
   const cur=adjList().find(x=>String(x.id)===String(id));if(!cur)return;
   if(String(cur.accountKey).startsWith('custom:')&&!(state.customAccounts||[]).some(c=>c.id===String(cur.accountKey).slice(7))){showToast('Счёт удалён, отменить корректировку нельзя');return}
   const next=round(accountBalance(cur.accountKey)-cur.delta);
   if(next<0){showToast('Нельзя отменить: остаток счёта станет отрицательным');return}
   setAccountBalance(cur.accountKey,next);state.adjustments=adjList().filter(x=>String(x.id)!==String(id));persist();renderDashboard();if(window.renderHistory)renderHistory();try{renderCustomAccountsSettings()}catch(e){}showToast('Корректировка отменена')},'Отменить корректировку?');}
 const hl=$('unifiedHistoryList');
 const adjRow=e=>{const r=e.target.closest('.operation-row[data-tap]');return r&&r.dataset.opType==='adjustment'?r:null};
 hl.addEventListener('click',e=>{const r=adjRow(e);if(r){e.stopPropagation();cancelAdjustment(r.dataset.opId)}},true);
 hl.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const r=adjRow(e);if(r){e.preventDefault();e.stopPropagation();cancelAdjustment(r.dataset.opId)}},true);

 /* ---------- единая форма долга ---------- */
 const panel=$('debtFormPanel'),form=panel.querySelector('.debt-form'),sel=$('debtEntryMode'),seg=$('debtModeSeg'),paidRow=$('debtPaidRow'),paid=$('debtPaidCheck');
 const hideVol=el=>el&&el.classList.add('df-hide-vol');
 hideVol($('debtAccountField'));hideVol($('debtContactSelect').closest('.field'));hideVol($('debtDirectionField'));hideVol($('debtDue').closest('.field'));
 const amountGrid=$('debtAmount').closest('.grid');
 const sync0=window.syncDebtEntryMode;
 window.syncDebtEntryMode=function(){
  const mode=sel.value,vol=mode==='voluntary';
  sync0.apply(this,arguments);
  form.classList.toggle('mode-vol',vol);
  $('debtDirectionField').hidden=mode!=='legacy';
  seg.querySelectorAll('button').forEach(b=>{const on=b.dataset.m===(mode==='paid'?'legacy':mode);b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on))});
  paidRow.hidden=!(mode==='legacy'||mode==='paid');paid.checked=mode==='paid';
  $('debtName').setAttribute('list',vol?'vdNames':'');
  if(vol){
   const names=new Set();(state.debtContacts||[]).forEach(c=>c.name&&names.add(c.name));(state.voluntaryDebts||[]).forEach(d=>d.name&&names.add(d.name));$('vdNames').innerHTML=[...names].map(n=>'<option value="'+escapeHtml(n)+'"></option>').join('');
   $('debtFormTitle').textContent='Добровольный возврат';
   $('debtFormHint').textContent='Долг, который тебе простили. Не входит в общую сумму долгов, счета не меняются.';
   $('debtAddBtn').textContent='Добавить';
  }
 };
 seg.querySelectorAll('button').forEach(b=>b.onclick=()=>{const m=b.dataset.m;sel.value=(m==='legacy'&&paid.checked)?'paid':m;window.syncDebtEntryMode()});
 paid.onchange=()=>{sel.value=paid.checked?'paid':'legacy';window.syncDebtEntryMode()};
 panel.addEventListener('click',e=>{
  if(!e.target.closest('#debtAddBtn')||sel.value!=='voluntary')return;
  e.stopPropagation();e.preventDefault();
  const name=$('debtName').value.trim(),amount=round($('debtAmount').value),date=$('debtOperationDate').value||localToday(),note=$('debtNote').value.trim(),st=$('debtFormStatus');
  if(!name||!(amount>0)){st.textContent='Укажи имя и сумму больше нуля.';st.classList.add('show');return}
  state.voluntaryDebts=state.voluntaryDebts||[];
  state.voluntaryDebts.push({id:uid('vd'),name,amount,date,note,createdAt:new Date().toISOString(),payments:[]});
  persist();closeDebtEntry();if(window.renderVoluntaryDebts)window.renderVoluntaryDebts();showToast('Добровольный долг добавлен');
 },true);
 $('openDebtForm').onclick=()=>openDebtEntry('legacy');
})();

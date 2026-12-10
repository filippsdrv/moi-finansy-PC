/* Debt UI bridge: routes debt UI mutations through DebtCompatibilityAdapter. */
(function installDebtCompatibilityUI(){
  const A = window.DebtCompatibilityAdapter;
  if (!A) { console.error('Debt UI bridge: adapter missing'); return; }
  const commit = (next, message) => {
    state = next;
    persist();
    renderDebts(); renderDashboard(); renderHistory(); refreshOpeningForm();
    if (typeof renderDebtViews === 'function') renderDebtViews();
    if (message) showToast(message);
  };
  const showError = (err, target) => {
    const msg = err && err.message ? err.message : String(err);
    if (target) { target.textContent = msg; target.classList.add('show'); }
    else alert(msg);
  };
  window.addDebt = function addDebtViaAdapter(){
    const name=$('debtName').value.trim(), direction=$('debtDirection').value, type=$('debtType').value, contactId=$('debtContactSelect')?.value||'';
    const amount=Number($('debtAmount').value), mode=$('debtEntryMode')?.value||'legacy';
    const accountKey=$('debtAccount')?.value, date=$('debtOperationDate').value||localToday();
    if(!name||!Number.isFinite(amount)||amount<=0){$('debtFormStatus').textContent='Укажи имя или название и сумму больше нуля.';$('debtFormStatus').classList.add('show');return;}
    try {
      const r=A.createDebt(state,{name,direction,type,amount,mode,accountKey,date,due:$('debtDue').value,note:$('debtNote').value.trim(),contactId});
      state=r.state; persist();
      $('debtContactSelect').value='';$('debtName').value='';$('debtName').readOnly=false;$('debtAmount').value='';$('debtDue').value='';$('debtOperationDate').value='';$('debtNote').value='';
      $('debtFormStatus').textContent=mode==='legacy'?'Старый долг добавлен без изменения счетов.':mode==='borrowed'?'Займ добавлен, деньги зачислены на выбранный счёт.':'Долг сохранён как исторически погашенный без повторного списания денег.';
      $('debtFormStatus').classList.add('show');
      debtFormPanel.hidden=true;renderDebts();renderDashboard();refreshOpeningForm();renderHistory();showPage('debts');showToast('Долг добавлен');
    } catch(err){showError(err,$('debtFormStatus'));}
  };
  $('debtAddBtn').onclick=window.addDebt;

  window.saveDebtPayment = function saveDebtPaymentViaAdapter(){
    if(window.__payAll)return window.__payAllSave(A);
    const d=(state.debts||[]).find(x=>String(x.id)===String(activeDebtId));if(!d)return;
    const amount=Number($('debtPaymentAmount').value),accountKey=$('debtPaymentAccount').value,date=$('debtPaymentDate').value,comment=$('debtPaymentComment').value.trim();
    if(!Number.isFinite(amount)||amount<=0){$('debtPaymentStatus').textContent='Введи сумму больше нуля.';$('debtPaymentStatus').classList.add('show');return;}
    try { const r=A.createPayment(state,{debtId:d.id,type:d.direction==='owed'?'repay':'receive',amount,accountKey,date,comment});
      state=r.state;persist();renderDebts();renderDashboard();renderHistory();refreshOpeningForm();closeDebtPayment();showPage('debts');showToast(d.direction==='owed'?'Погашение записано':'Возврат долга зачислен на счёт');
    } catch(err){showError(err,$('debtPaymentStatus'));}
  };
  $('debtPaymentSave').onclick=window.saveDebtPayment;

  window.editDebt = function editDebtViaAdapter(id){
    const d=(state.debts||[]).find(x=>String(x.id)===String(id));if(!d)return;
    const name=prompt('Имя / название',d.name);if(name===null)return;if(!name.trim())return alert('Название не может быть пустым.');
    const due=prompt('Срок (ГГГГ-ММ-ДД, можно оставить пустым)',d.due||'');if(due===null)return;
    const note=prompt('Комментарий',d.note||'');if(note===null)return;
    try { const r=A.editDebtMetadata(state,d.id,{name:name.trim(),due,note});commit(r.state,'Данные долга обновлены'); }
    catch(err){showError(err);}
  };
  window.editDebtRemaining = function editDebtRemaining(id){
    const d=(state.debts||[]).find(x=>String(x.id)===String(id));if(!d)return;
    const raw=prompt('Новый остаток долга, ₽',String(Math.round(Number(d.remaining)||0)));if(raw===null)return;
    const desired=Number(String(raw).trim().replace(',','.'));
    if(!Number.isInteger(desired)||desired<0)return alert('Укажи целое число от нуля и выше.');
    const current=Math.round(Number(d.remaining)||0),adjustment=Math.round(Number(d.balanceAdjustment)||0),contactKey=String(d.contactId||'legacy:'+d.id)+'|'+d.direction;
    if(desired===current)return;
    const previous={balanceAdjustment:d.balanceAdjustment,balanceAdjustments:d.balanceAdjustments,remaining:d.remaining,status:d.balanceCalculationStatus};
    d.balanceAdjustment=adjustment+(desired-current);d.balanceAdjustments=[...(d.balanceAdjustments||[]),{id:'adj_'+Date.now(),from:current,to:desired,delta:desired-current,createdAt:new Date().toISOString()}];
    try { A.syncDebt(state,d.id); if(Math.round(Number(d.remaining)||0)!==desired)throw new Error('Не удалось установить указанный остаток.'); commit(state,'Остаток долга обновлён'); if(!document.getElementById('debtContactModal').hidden)openDebtContactModal(contactKey); }
    catch(err){Object.assign(d,previous);showError(err);}
  };  window.deleteDebt = function archiveDebtViaAdapter(id){
    const d=(state.debts||[]).find(x=>String(x.id)===String(id));if(!d)return;
    if(!__ask('Архивировать «'+d.name+'»? История сохранится, балансы не изменятся.',archiveDebtViaAdapter,arguments))return;
    try {const r=A.archiveDebt(state,d.id);commit(r.state,'Долг архивирован');}catch(err){showError(err);}
  };
  window.editDebtPayment = function editDebtPaymentViaAdapter(id){
    const p=(state.debtPayments||[]).find(x=>String(x.id)===String(id));if(!p)return;
    const amountRaw=prompt('Новая сумма платежа, ₽',String(p.amount));if(amountRaw===null)return;
    const amount=Number(amountRaw.replace(',','.'));if(!Number.isFinite(amount)||amount<=0)return alert('Сумма должна быть больше нуля.');
    const date=prompt('Дата (ГГГГ-ММ-ДД)',p.date||localToday());if(date===null||!/^(\d{4})-(\d{2})-(\d{2})$/.test(date))return alert('Неверная дата.');
    const comment=prompt('Комментарий',p.comment||'');if(comment===null)return;
    try {const r=A.editPayment(state,p.id,{amount,date,comment});commit(r.state,'Платёж обновлён');}catch(err){showError(err);}
  };
  window.deleteDebtPayment = function cancelDebtPaymentViaAdapter(id){
    const p=(state.debtPayments||[]).find(x=>String(x.id)===String(id));if(!p)return;
    if(p.status==='cancelled'||p.cancelledAt){showToast('Операция уже отменена');return;}
    if(!__ask('Отменить платёж? Запись останется в истории, а финансовые эффекты будут обращены.',cancelDebtPaymentViaAdapter,arguments))return;
    try {const r=A.cancelPayment(state,p.id);commit(r.state,'Платёж отменён');}catch(err){showError(err);}
  };

  window.recordBorrowing = function recordBorrowingViaAdapter(){
    const name=prompt('Кто кредитор?');if(name===null||!name.trim())return;
    const raw=prompt('Сумма займа, ₽');if(raw===null)return;const amount=Number(raw.replace(',','.'));if(!Number.isFinite(amount)||amount<=0)return alert('Укажи сумму больше нуля.');
    const typeRaw=prompt('Тип кредитора:\n1 — Человек\n2 — Банк\n3 — Организация\n4 — Другое','1');if(typeRaw===null)return;
    const type=({'1':'person','2':'bank','3':'organization','4':'other'})[typeRaw.trim()]||'person';const account=chooseAccount('На какой счёт зачислить деньги?');if(!account)return;
    const date=prompt('Дата получения (ГГГГ-ММ-ДД)',localToday());if(date===null||!/^(\d{4})-(\d{2})-(\d{2})$/.test(date))return alert('Неверная дата.');
    try{const r=A.createDebt(state,{name:name.trim(),direction:'owed',type,amount,mode:'borrowed',accountKey:account[1],date,note:'Займ зачислен на '+account[0]});commit(r.state,'Займ добавлен, деньги зачислены');}
    catch(err){showError(err);}
  };
  window.recordMoneySent = function recordMoneySentViaAdapter(){
    const owed=(state.debts||[]).filter(d=>d.direction==='owed'&&Number(d.remaining)>0&&d.status!=='archived');
    if(!owed.length)return alert('Нет активных долгов кредиторам. Сначала добавь долг в разделе «Долги».');
    const menu=owed.map((d,i)=>(i+1)+'. '+d.name+' — осталось '+fmt(d.remaining)).join('\n');const raw=prompt('Выбери кредитора по номеру:\n'+menu);if(raw===null)return;
    const d=owed[Number(raw)-1];if(!d)return alert('Кредитор не найден.');const account=chooseAccount('С какого счёта отправлены деньги?');if(!account)return;
    const v=prompt('Сумма платежа, ₽');if(v===null)return;const amount=Number(v.replace(',','.'));if(!Number.isFinite(amount)||amount<=0)return alert('Сумма должна быть больше нуля.');
    const date=prompt('Дата отправки (ГГГГ-ММ-ДД)',localToday());if(date===null||!/^(\d{4})-(\d{2})-(\d{2})$/.test(date))return alert('Неверная дата.');
    try{const r=A.createPayment(state,{debtId:d.id,type:'repay',amount,accountKey:account[1],date,comment:'Отправлено кредитору'});commit(r.state,'Платёж записан: '+fmt(amount));}
    catch(err){showError(err);}
  };

  const originalUndo=window.undoMoneyMovement;
  window.undoMoneyMovement=function undoDebtMovementViaAdapter(id){
    const t=(state.transfers||[]).find(x=>String(x.id)===String(id));if(!t||t.reversedAt)return;
    if(t.debtId && (t.operationId||t.paymentId)){
      const p=(state.debtPayments||[]).find(x=>String(x.id)===String(t.paymentId));
      if(p && (state.debtOperations||[]).some(op=>String(op.legacyPaymentId||op.paymentId||'')===String(p.id))){
        if(!__ask('Отменить долговую операцию? Запись останется в истории, деньги и остаток долга будут восстановлены.',undoDebtMovementViaAdapter,arguments))return;
        try{const r=A.cancelPayment(state,p.id);commit(r.state,'Долговая операция отменена');}catch(err){showError(err);}return;
      }
    }
    if(typeof originalUndo==='function')originalUndo(id);
  };
  window.__debtUIBridgeStatus={installed:true,storageKey:STORE,handlers:['addDebt','saveDebtPayment','editDebt','deleteDebt','editDebtPayment','deleteDebtPayment','recordBorrowing','recordMoneySent','undoMoneyMovement']};
})();

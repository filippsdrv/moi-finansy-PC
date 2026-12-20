(function(){
 function openDebtOperationMenu(type,recordId){const o=getUnifiedOperations().find(x=>x.type===type&&String(x.recordId)===String(recordId)),pid=o&&debtOpPaymentId(o);if(!pid)return;$('opActionTitle').textContent=o.title;$('opActionDetail').textContent=[o.date,o.detail].filter(Boolean).join(' · ');$('opActionAmount').textContent=operationTypeLabel(o.type)+': '+fmt(o.amount);const close=()=>{$('operationActionModal').hidden=true};$('opActionEdit').onclick=()=>{close();window.editDebtPayment(pid)};$('opActionDelete').onclick=()=>{close();window.deleteDebtPayment(pid)};$('opActionClose').onclick=close;$('operationActionModal').hidden=false}
 function openHistoryOperation(row){const type=row.dataset.opType,id=row.dataset.opId;if(type==='income')return row.dataset.opSimple==='1'?editSimpleIncome(id):editOperation('income',id);if(type==='expense'||type==='transfer'||type==='expenseRefund')return editOperation(type,id);openDebtOperationMenu(type,id)}
 const list=$('unifiedHistoryList');
 list.addEventListener('click',e=>{const row=e.target.closest('.operation-row[data-tap]');if(row)openHistoryOperation(row)});
 list.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const row=e.target.closest('.operation-row[data-tap]');if(row){e.preventDefault();openHistoryOperation(row)}});
 const dist=$('historyList');
 const openRecord=row=>{if(row)editOperation('income',row.dataset.recordId)};
 dist.addEventListener('click',e=>openRecord(e.target.closest('.history-record')));
 dist.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const row=e.target.closest('.history-record');if(row){e.preventDefault();openRecord(row)}}});
 $('operationActionModal').addEventListener('click',e=>{if(e.target===$('operationActionModal'))$('operationActionModal').hidden=true});
 $('expenseDelete').onclick=()=>{if(editingExpenseId)deleteExpense(editingExpenseId)};
 $('transferDelete').onclick=()=>{if(editingTransferId)deleteUnifiedOperation('transfer',editingTransferId)};
 $('incomeDelete').onclick=()=>{const simple=!!editingIncomeId&&!editingDistributionId,id=simple?editingIncomeId:editingDistributionId;if(!id)return;deleteUnifiedOperation('income',id,simple?'simple':'');const still=simple?(state.incomes||[]).some(i=>String(i.id)===String(id)):(state.records||[]).some(r=>String(r.id)===String(id));if(!still)closeIncomeModal()};
})();

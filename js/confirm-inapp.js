(function(){
 /* Стандартные confirm/alert молча блокируются во встроенных окнах просмотра. Заменяем их окнами приложения. */
 let passed=false;
 window.__ask=function(msg,fn,args){
  if(passed){passed=false;return true}
  openOperationConfirm(String(msg),function(){
   passed=true;
   try{fn.apply(null,Array.prototype.slice.call(args))}finally{passed=false}
   try{
    if(!$('incomeModal').hidden){
     const simple=!!editingIncomeId&&!editingDistributionId;
     const gone=simple?!(state.incomes||[]).some(i=>String(i.id)===String(editingIncomeId)):editingDistributionId?!(state.records||[]).some(r=>String(r.id)===String(editingDistributionId)):false;
     if(gone)closeIncomeModal();
    }
   }catch(e){}
  },'Подтверди действие');
  return false;
 };
 const nativeAlert=window.alert;
 window.alert=function(m){try{showToast(String(m))}catch(e){nativeAlert(m)}};
})();

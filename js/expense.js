(function(){
 const plus=$('expenseTagPlus'),addRow=$('expenseTagAdd'),input=$('newExpenseTag'),info=$('expenseReserveInfo'),txt=$('expenseReserveText');
 plus.onclick=()=>{addRow.hidden=!addRow.hidden;if(!addRow.hidden)input.focus()};
 info.onclick=()=>{txt.hidden=!txt.hidden;info.setAttribute('aria-expanded',String(!txt.hidden))};
 const add=()=>{const before=[...$('expenseTagChoices').querySelectorAll('input:checked')].map(x=>x.value),n=input.value.trim().replace(/^#/,'');const had=(state.expenseTags||[]).length;addExpenseTag();if((state.expenseTags||[]).length>had){$('expenseTagChoices').querySelectorAll('input').forEach(x=>{if(before.includes(x.value)||x.value===n)x.checked=true});addRow.hidden=true}};
 $('addExpenseTag').onclick=add;
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add()}});
 const open=window.openExpenseModal;
 window.openExpenseModal=function(){open.apply(this,arguments);addRow.hidden=true;txt.hidden=true;info.setAttribute('aria-expanded','false')};
})();

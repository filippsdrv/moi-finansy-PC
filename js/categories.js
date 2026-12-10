(function(){
 let cur=null;
 function el(){let m=document.getElementById('catSheet');if(m)return m;m=document.createElement('div');m.id='catSheet';m.hidden=true;m.innerHTML='<div class="sh"><small>КАТЕГОРИЯ</small><input id="catName" type="text" maxlength="30" autocomplete="off"><button type="button" class="save" id="catSave">Сохранить</button><div class="row2"><button type="button" class="lnk" id="catArch"></button><button type="button" class="lnk del" id="catDel">Удалить</button></div></div>';document.body.appendChild(m);
  m.addEventListener('click',e=>{const t=e.target;if(t===m){m.hidden=true;return}
   if(t.id==='catSave'){const c=state.expenseCategories.find(x=>x.id===cur);const name=document.getElementById('catName').value.trim();if(!c)return;if(!name)return;if(state.expenseCategories.some(x=>x.id!==cur&&x.name.toLowerCase()===name.toLowerCase())){alert('Такая категория уже есть.');return}c.name=name;persist();m.hidden=true;renderExpenseCategories()}
   if(t.id==='catArch'){const c=state.expenseCategories.find(x=>x.id===cur);m.hidden=true;if(c&&c.active===false)restoreExpenseCategory(cur);else archiveExpenseCategory(cur)}
   if(t.id==='catDel'){m.hidden=true;deleteExpenseCategory(cur)}});
  return m}
 window.openCatSheet=function(id){const c=(state.expenseCategories||[]).find(x=>x.id===id);if(!c)return;cur=id;const m=el();document.getElementById('catName').value=c.name;document.getElementById('catArch').textContent=c.active===false?'Вернуть':'Скрыть';m.hidden=false};
 function addTag(){const i=document.getElementById('newTagSettings'),name=i.value.trim().replace(/^#/,'');if(!name)return;state.expenseTags=state.expenseTags||[];if(state.expenseTags.some(t=>t.toLowerCase()===name.toLowerCase())){alert('Такой тег уже есть.');return}state.expenseTags.push(name);i.value='';persist();renderExpenseTags()}
 document.getElementById('addTagSettings').onclick=addTag;
 document.getElementById('newTagSettings').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addTag()}});
 document.getElementById('newExpenseCategory').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addExpenseCategory()}});
 try{renderExpenseCategories();renderExpenseTags()}catch(e){}
})();

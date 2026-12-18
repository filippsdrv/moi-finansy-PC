/* «Категории и теги»: счётчик, форма категории, теги (переименование/архив), лист #catSheet */
(function(){
 const $=id=>document.getElementById(id);
 const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function plural(n,one,few,many){const a=Math.abs(n)%100,b=a%10;if(a>10&&a<20)return many;if(b>1&&b<5)return few;if(b===1)return one;return many}
 const norm=v=>String(v==null?'':v).trim().replace(/^#/,'');
 function activeTags(){return (state.expenseTags||[]).filter(t=>typeof t==='string')}
 function archivedTags(){return (state.archivedExpenseTags||[]).filter(t=>typeof t==='string')}
 function ensureArchived(){if(!Array.isArray(state.archivedExpenseTags))state.archivedExpenseTags=[]}
 function updateSummary(){
  const cats=state.expenseCategories||[],tags=state.expenseTags||[],arch=archivedTags(),el=$('setCatSummary');
  if(el){let txt=cats.length+' '+plural(cats.length,'категория','категории','категорий')+' · '+tags.length+' '+plural(tags.length,'тег','тега','тегов');if(arch.length)txt+=' · '+arch.length+' в архиве';el.textContent=txt}
 }
 /* --- Категории: сумма и число расходов в строке --- */
 const origCats=window.renderExpenseCategories;
 if(typeof origCats==='function')window.renderExpenseCategories=function(){
  const r=origCats.apply(this,arguments);
  const root=$('expenseCategoriesSettings');
  if(root){
   const rows=root.querySelectorAll('.cat-row');
   (state.expenseCategories||[]).forEach((c,i)=>{
    const btn=rows[i];if(!btn)return;
    const list=(state.expenses||[]).filter(e=>e.categoryId===c.id);
    const total=list.reduce((n,e)=>n+(Number(e.amount)||0),0);
    const span=btn.querySelector('span');if(!span)return;
    let txt='';
    if(list.length)txt=(total>0?fmt(total):'0 ₽')+' · '+list.length+' '+plural(list.length,'расход','расхода','расходов');
    else txt='нет расходов';
    if(c.active===false)txt+=' · скрыта';
    span.textContent=txt;
   });
  }
  updateSummary();return r;
 };
 /* --- Теги: активные + архивные --- */
 function renderTagSettings(){
  const root=$('expenseTagsSettings');if(!root)return;
  const active=activeTags(),arch=archivedTags();
  const chip=(name,off)=>'<span class="set-tag'+(off?' off':'')+'">'+
   '<button type="button" class="set-tag-name" data-tag-act="rename" data-tag-off="'+(off?1:0)+'" title="Переименовать">#'+esc(name)+'</button>'+
   '<button type="button" class="set-tag-arch" data-tag-act="archive" data-tag-off="'+(off?1:0)+'" aria-label="'+(off?'Вернуть тег':'Архивировать тег')+'" title="'+(off?'Вернуть тег':'Архивировать тег')+'">'+(off?'↺':'⊘')+'</button>'+
   '<button type="button" class="set-tag-del" data-tag-act="delete" data-tag-off="'+(off?1:0)+'" aria-label="Удалить тег" title="Удалить тег">×</button>'+
  '</span>';
  let html=active.map(n=>chip(n,false)).join('');
  if(arch.length)html+='<div class="set-tag-arch-title">Архив</div>'+arch.map(n=>chip(n,true)).join('');
  root.innerHTML=html;
 }
 function renderTagChoices(){
  const choices=$('expenseTagChoices');if(!choices)return;
  choices.innerHTML=activeTags().map(t=>'<label class="tag-choice"><input type="checkbox" value="'+esc(t)+'"> #'+esc(t)+'</label>').join('')||'<div class="hint">Создай первый тег.</div>';
 }
 window.renderExpenseTags=function(){renderTagSettings();renderTagChoices();updateSummary();};
 function rerender(){persist();window.renderExpenseTags();}
 /* переименование (активный или архивный) */
 window.renameExpenseTag=function(name){
  const cur=norm(name);if(!cur)return;
  const inActive=activeTags().indexOf(cur)>=0,inArch=archivedTags().indexOf(cur)>=0;
  if(!inActive&&!inArch)return;
  const raw=window.prompt('Новое название тега',cur);if(raw===null)return;
  const next=norm(raw);if(!next)return alert('Название не может быть пустым.');
  if(activeTags().some(t=>t!==cur&&t.toLowerCase()===next.toLowerCase())||archivedTags().some(t=>t!==cur&&t.toLowerCase()===next.toLowerCase()))return alert('Такой тег уже есть.');
  if(inActive)state.expenseTags=activeTags().map(t=>t===cur?next:t);
  if(inArch){ensureArchived();state.archivedExpenseTags=archivedTags().map(t=>t===cur?next:t)}
  if(Array.isArray(state.expenses))state.expenses.forEach(e=>{if(Array.isArray(e.tags))e.tags=e.tags.map(t=>t===cur?next:t)});
  rerender();
 };
 /* архивировать / вернуть */
 window.archiveExpenseTag=function(name){
  const cur=norm(name);if(!cur)return;
  const inActive=activeTags().indexOf(cur)>=0,inArch=archivedTags().indexOf(cur)>=0;
  if(!inActive&&!inArch)return;
  const msg=inActive?'Архивировать тег? Он исчезнет из выбора, но останется в уже сохранённых расходах.':'Вернуть тег в выбор? Он снова появится в форме расхода.';
  const apply=()=>{
   ensureArchived();
   if(inActive){state.expenseTags=activeTags().filter(t=>t!==cur);state.archivedExpenseTags=archivedTags().concat([cur])}
   else{state.archivedExpenseTags=archivedTags().filter(t=>t!==cur);if(activeTags().indexOf(cur)<0)state.expenseTags=activeTags().concat([cur])}
   rerender();
  };
  if(typeof window.__ask==='function')window.__ask(msg,apply,[]);else if(window.confirm(msg))apply();
 };
 /* удалить окончательно */
 window.deleteExpenseTag=function(name){
  const cur=norm(name);if(!cur)return;
  const msg='Удалить тег из списка без возможности вернуть? В уже сохранённых расходах он останется.';
  const apply=()=>{
   state.expenseTags=activeTags().filter(t=>t!==cur);
   ensureArchived();state.archivedExpenseTags=archivedTags().filter(t=>t!==cur);
   rerender();
  };
  if(typeof window.__ask==='function')window.__ask(msg,apply,[]);else if(window.confirm(msg))apply();
 };
 const tagsRoot=$('expenseTagsSettings');
 if(tagsRoot)tagsRoot.addEventListener('click',e=>{
  const act=e.target.closest('[data-tag-act]');if(!act)return;
  const chip=act.closest('.set-tag');if(!chip)return;
  const nameEl=chip.querySelector('.set-tag-name');if(!nameEl)return;
  const name=nameEl.textContent.replace(/^#/,'');
  if(act.dataset.tagAct==='rename')window.renameExpenseTag(name);
  else if(act.dataset.tagAct==='archive')window.archiveExpenseTag(name);
  else if(act.dataset.tagAct==='delete')window.deleteExpenseTag(name);
 });
 /* при добавлении тега, который лежит в архиве, возвращаем его */
 function reviveIfArchived(input){
  const name=norm(input&&input.value);if(!name)return false;
  ensureArchived();
  if(activeTags().some(t=>t.toLowerCase()===name.toLowerCase()))return false;
  const hit=archivedTags().find(t=>t.toLowerCase()===name.toLowerCase());
  if(!hit)return false;
  state.archivedExpenseTags=archivedTags().filter(t=>t!==hit);
  state.expenseTags=activeTags().concat([hit]);
  input.value='';persist();window.renderExpenseTags();return true;
 }
 const tagBtn=$('addTagSettings'),tagInput=$('newTagSettings');
 if(tagBtn)tagBtn.addEventListener('click',()=>{reviveIfArchived(tagInput)},true);
 if(tagInput)tagInput.addEventListener('keydown',e=>{if(e.key==='Enter'&&reviveIfArchived(tagInput)){e.preventDefault();e.stopImmediatePropagation()}},true);
 /* addExpenseTag в app.js объявлена как function declaration — оборачиваем через window */
 const origAddTag=window.addExpenseTag;
 if(typeof origAddTag==='function')window.addExpenseTag=function(){
  const inp=$('newExpenseTag');
  if(reviveIfArchived(inp))return;
  return origAddTag.apply(this,arguments);
 };
 /* --- Категории: кнопка добавления --- */
 const btn=$('setCatAddBtn'),form=$('setCatAddForm'),input=$('newExpenseCategory'),addBtn=$('addExpenseCategory');
 let hadText='';
 function setOpen(open){if(!btn||!form)return;form.hidden=!open;btn.classList.toggle('open',open);btn.setAttribute('aria-expanded',String(open));if(open&&input)input.focus()}
 if(btn&&form){btn.addEventListener('click',()=>setOpen(form.hidden));form.addEventListener('keydown',e=>{if(e.key==='Escape'){setOpen(false);btn.focus()}})}
 if(input&&form&&addBtn){
  input.addEventListener('input',()=>{hadText=input.value.trim()});
  /* обработчик app.js уже очистил поле при успехе — закрываем форму */
  addBtn.addEventListener('click',()=>{const before=hadText;setTimeout(()=>{if(before&&!input.value.trim()){hadText='';setOpen(false)}},0)});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){const before=hadText;setTimeout(()=>{if(before&&!input.value.trim()){hadText='';setOpen(false)}},0)}});
 }
 /* --- #catSheet: «Скрыть» и «Удалить» визуально разделены --- */
 function initSheetSeparation(){
  const sheet=$('catSheet');if(!sheet)return;
  const arch=$('catArch'),del=$('catDel');if(!arch||!del)return;
  const box=arch.parentElement;
  if(!box||!box.classList.contains('row2')||box.dataset.sep)return;
  box.dataset.sep='1';box.classList.add('sheet-actions');
  arch.classList.add('sheet-act','sheet-act-arch');
  del.classList.add('sheet-act','sheet-act-del');
 }
 const origOpen=window.openCatSheet;
 if(typeof origOpen==='function')window.openCatSheet=function(){
  initSheetSeparation();
  const r=origOpen.apply(this,arguments);
  initSheetSeparation();
  return r;
 };
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){const s=$('catSheet');if(s&&!s.hidden)s.hidden=true}});
 document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('.cat-row[onclick*="openCatSheet"]'))setTimeout(initSheetSeparation,0)},true);
 try{window.renderExpenseTags();updateSummary();initSheetSeparation()}catch(e){}
})();

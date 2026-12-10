(function(){
 const $=id=>document.getElementById(id);
 const cat=id=>(state.expenseCategories||[]).find(c=>c.id===id);
 window.fillExpenseSubs=function(sel){const c=cat(($('expenseCategory')||{}).value),subs=(c&&c.subs)||[],w=$('expenseSubWrap'),s=$('expenseSub');if(!w||!s)return;w.hidden=!subs.length;s.innerHTML='<option value="">Без подкатегории</option>'+subs.map(x=>'<option value="'+x.id+'">'+String(x.name).replace(/</g,'&lt;')+'</option>').join('');s.value=sel&&subs.some(x=>x.id===sel)?sel:''};
 window.__subSel=function(catId){const c=cat(catId),v=($('expenseSub')||{}).value,x=c&&(c.subs||[]).find(y=>y.id===v);return x?{id:x.id,name:x.name}:{id:'',name:''}};
 const ec=$('expenseCategory');if(ec)ec.addEventListener('change',()=>window.fillExpenseSubs());
 /* окно категории: подкатегории */
 let cur=null;
 const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
 function ensure(){const m=$('catSheet');if(!m)return null;if(m.dataset.subs)return m;m.dataset.subs='1';
  const sh=m.querySelector('.sh'),save=$('catSave');
  const box=document.createElement('div');box.innerHTML='<small class="l2">ПОДКАТЕГОРИИ</small><div class="subs" id="catSubs"></div><div class="subadd"><input id="catSubNew" type="text" maxlength="30" placeholder="Новая подкатегория" autocomplete="off"><button type="button" id="catSubAdd" aria-label="Добавить подкатегорию">+</button></div>';
  sh.insertBefore(box,save);
  const add=()=>{const i=$('catSubNew'),name=i.value.trim(),c=cat(window.__catCur);if(!c||!name)return;c.subs=c.subs||[];if(c.subs.some(x=>x.name.toLowerCase()===name.toLowerCase())){alert('Такая подкатегория уже есть.');return}c.subs.push({id:'sub_'+Date.now()+Math.floor(Math.random()*1000),name});i.value='';persist();draw()};
  $('catSubAdd').onclick=add;$('catSubNew').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add()}});
  $('catSubs').addEventListener('click',e=>{const c=cat(window.__catCur);if(!c)return;const chip=e.target.closest('.sc');if(!chip)return;const id=chip.dataset.id,sub=(c.subs||[]).find(x=>x.id===id);if(!sub)return;
   if(e.target.closest('u')){if(!confirm('Удалить подкатегорию «'+sub.name+'»? В старых расходах название сохранится.'))return;c.subs=c.subs.filter(x=>x.id!==id);persist();draw();return}
   const nn=prompt('Название подкатегории',sub.name);if(nn===null)return;const name=nn.trim();if(!name)return;if(c.subs.some(x=>x.id!==id&&x.name.toLowerCase()===name.toLowerCase())){alert('Такая подкатегория уже есть.');return}sub.name=name;(state.expenses||[]).forEach(x=>{if(x.categoryId===c.id&&x.subId===id)x.subName=name});persist();draw()});
  return m}
 function draw(){const c=cat(window.__catCur),r=$('catSubs');if(!r||!c)return;r.innerHTML=(c.subs||[]).map(x=>'<span class="sc" data-id="'+x.id+'">'+esc(x.name)+'<u aria-label="Удалить">×</u></span>').join('')}
 const open=window.openCatSheet;
 window.openCatSheet=function(id){open(id);window.__catCur=id;ensure();draw();const i=$('catSubNew');if(i)i.value=''};
 /* показывать число подкатегорий в списке */
 const rr=window.renderExpenseCategories;
})();

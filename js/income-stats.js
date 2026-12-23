(function(){
 'use strict';

 const MONTHS=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
 const SHORT=['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
 const NOW_YEAR=new Date().getFullYear();
 const MIN_YEAR=2000;
 let viewYear=NOW_YEAR;
 let expanded=false;
 let currentYm=null;
 let modalMode='total';
 let modalItems=[];
 let modalBuilt=false;

 const pad=n=>String(n).padStart(2,'0');
 const monthKey=(y,m)=>y+'-'+pad(m+1);
 const newItemId=()=>'imi_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
 function monthDateBounds(ym){
  const p=parseYm(ym);
  const last=new Date(p.y,p.m+1,0).getDate();
  return {min:ym+'-01',max:ym+'-'+pad(last)};
 }
 const WEEKDAYS=['вс','пн','вт','ср','чт','пт','сб'];
 const MONTHS_GEN=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
 function dayLabel(iso){
  const s=String(iso||'').slice(0,10);
  if(!s)return 'Без даты';
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if(!m)return s;
  const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]),12);
  if(isNaN(d.getTime()))return s;
  return WEEKDAYS[d.getDay()]+', '+d.getDate()+' '+MONTHS_GEN[d.getMonth()];
 }
 function syncLinkedShifts(){
  if(typeof window.syncIncomeLinkedShifts==='function'){
   try{window.syncIncomeLinkedShifts({rerender:true})}catch(e){}
  }
 }

 function appState(){
  try{return state}catch(e){return window.state}
 }
 function money(n){
  if(typeof fmt==='function')return fmt(n);
  return Math.round(Number(n)||0).toLocaleString('ru-RU')+' ₽';
 }
 function esc(v){
  if(typeof escapeHtml==='function')return escapeHtml(String(v==null?'':v));
  return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 }
 function plural(n,one,few,many){
  const n10=n%10,n100=n%100;
  if(n10===1&&n100!==11)return one;
  if(n10>=2&&n10<=4&&(n100<12||n100>14))return few;
  return many;
 }
 function parseYm(ym){
  const p=String(ym||'').split('-');
  return {y:Number(p[0])||NOW_YEAR,m:Math.max(0,Math.min(11,(Number(p[1])||1)-1))};
 }
 function monthLabel(ym){
  const p=parseYm(ym);
  return MONTHS[p.m]+' '+p.y;
 }
 function allMonths(){
  const s=appState();
  if(!s||!s.incomeMonthly||typeof s.incomeMonthly!=='object'||Array.isArray(s.incomeMonthly))return {};
  return s.incomeMonthly;
 }
 function ensureMonths(){
  const s=appState();
  if(!s.incomeMonthly||typeof s.incomeMonthly!=='object'||Array.isArray(s.incomeMonthly))s.incomeMonthly={};
  return s.incomeMonthly;
 }
 function totalOf(entry){
  if(!entry)return 0;
  if(Array.isArray(entry.items)&&entry.items.length){
   return entry.items.reduce((sum,it)=>sum+Math.max(0,Number(it.amount)||0),0);
  }
  return Math.max(0,Number(entry.total)||0);
 }
 function realMonthData(y){
  const totals=Array(12).fill(0),counts=Array(12).fill(0);
  let ops=[];
  try{
   if(typeof getUnifiedOperations==='function')ops=getUnifiedOperations()||[];
  }catch(e){ops=[]}
  const prefix=String(y)+'-';
  ops.forEach(o=>{
   if(!o||o.cancelled||o.status==='cancelled'||o.type!=='income'||!o.date)return;
   const ds=String(o.date);
   if(ds.slice(0,prefix.length)!==prefix)return;
   const mi=Number(ds.slice(5,7))-1;
   const amount=Number(o.amount)||0;
   if(mi>=0&&mi<12&&amount>0){
    totals[mi]+=amount;
    counts[mi]++;
   }
  });
  return {totals,counts};
 }
 function statsFor(y){
  const map=allMonths();
  const real=realMonthData(y);
  const months=[];
  const vals=[];
  let total=0,count=0,manualCount=0,autoCount=0,best=-1,bestV=0;
  for(let m=0;m<12;m++){
   const ym=monthKey(y,m),entry=map[ym],manual=!!entry;
   const manualTotal=totalOf(entry);
   const appTotal=real.totals[m]||0;
   const appCount=real.counts[m]||0;
   const value=manual?manualTotal:appTotal;
   const source=manual?'manual':(appTotal>0?'app':'none');
   months.push({ym,index:m,manual,manualTotal,appTotal,appCount,value,source});
   vals.push(value);
   total+=value;
   if(value>0){
    count++;
    if(source==='manual')manualCount++;else autoCount++;
    if(value>bestV){bestV=value;best=m}
   }
  }
  return {months,vals,total,count,manualCount,autoCount,average:count?total/count:0,best,bestV};
 }

 function blockHtml(){
  const s=statsFor(viewYear);
  const map=allMonths();
  const has=s.count>0;
  const maxV=Math.max(1,s.bestV);
  const prevDisabled=viewYear<=MIN_YEAR?' disabled':'';
  const nextDisabled=viewYear>=NOW_YEAR?' disabled':'';

  const bars=SHORT.map((short,i)=>{
   const md=s.months[i],ym=md.ym,v=md.value;
   const h=v>0?Math.max(4,Math.round(v/maxV*100)):0;
   const cls='im-bar-btn'+(v>0?' has':'')+(md.source==='app'?' auto':'')+(i===s.best?' best':'');
   const src=md.source==='app'?' · из доходов приложения':(md.source==='manual'?' · ручной итог':'');
   const label=MONTHS[i]+' '+viewYear+': '+(v>0?money(v)+src:'нет данных');
   return '<button type="button" class="'+cls+'" data-im-edit="'+ym+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'
    +'<span class="im-bar-track"><i style="height:'+h+'%"></i></span>'
    +'<span class="im-bar-lbl">'+short+'</span>'
    +'</button>';
  }).join('');

  const rows=MONTHS.map((name,i)=>{
   const md=s.months[i],ym=md.ym,entry=map[ym],v=md.value;
   const items=entry&&Array.isArray(entry.items)?entry.items:[];
   let sub='';
   if(v>0){
    if(md.source==='manual'){
     sub=items.length
      ? '<small>'+items.length+' '+plural(items.length,'строка','строки','строк')+'</small>'
      : '<small>ручной итог</small>';
    }else{
     sub='<small>'+md.appCount+' '+plural(md.appCount,'операция','операции','операций')+' приложения</small>';
    }
   }
   const cls='im-mrow'+(v>0?' has':'')+(md.source==='app'?' auto':'');
   return '<button type="button" class="'+cls+'" data-im-edit="'+ym+'">'
    +'<span class="im-mname"><b>'+name+'</b>'+sub+'</span>'
    +'<span class="im-mval">'+(v>0?money(v):'<em>—</em>')+'</span>'
    +'<span class="im-medit" aria-hidden="true">'+(v>0?'✎':'＋')+'</span>'
    +'</button>';
  }).join('');

  const parts=[];
  if(s.manualCount)parts.push(s.manualCount+' вручную');
  if(s.autoCount)parts.push(s.autoCount+' из приложения');
  const breakdown=parts.length?' ('+parts.join(', ')+')':'';
  const heroSub=has
   ? 'Среднее в месяц: <strong>'+money(s.average)+'</strong> · учтено '+s.count+' '+plural(s.count,'месяц','месяца','месяцев')+' из 12'+breakdown
   : 'Добавьте итог за месяц или внесите доход в приложении — статистика посчитается сама.';

  const avgKpi='<div class="an3-k"><span>Среднее в месяц</span><b>'+(has?money(s.average):'—')+'</b><em class="an3-d">'
   +(has?'за '+s.count+' '+plural(s.count,'месяц','месяца','месяцев')+' с данными':'нет данных')+'</em></div>';
  const bestKpi='<div class="an3-k"><span>Лучший месяц</span><b>'+(has?money(s.bestV):'—')+'</b><em class="an3-d">'
   +(has?MONTHS[s.best]+' '+viewYear:'нет данных')+'</em></div>';

  return '<div class="an3-card im-card">'
   +'<div class="im-top">'
   +'<div class="im-heading"><b>Доходы по месяцам</b><small>Ручной учёт и доходы приложения. Не меняет балансы и историю операций.</small></div>'
   +'<div class="im-yearsel" role="group" aria-label="Выбор года">'
   +'<button type="button" data-im-year="-1" aria-label="Предыдущий год"'+prevDisabled+'>‹</button>'
   +'<b>'+viewYear+'</b>'
   +'<button type="button" data-im-year="1" aria-label="Следующий год"'+nextDisabled+'>›</button>'
   +'</div></div>'
   +'<div class="im-summary" id="imSummary" data-im-toggle role="button" tabindex="0" aria-expanded="'+expanded+'" aria-controls="imDetails" aria-label="'+(expanded?'Свернуть подробности доходов по месяцам':'Развернуть подробности доходов по месяцам')+'">'
   +'<div class="im-hero"><small>ЗАРАБОТАНО ЗА ГОД</small><b>'+(has?money(s.total):'0 ₽')+'</b><p>'+heroSub+'</p></div>'
   +'<div class="an3-kg im-kg">'+avgKpi+bestKpi+'</div>'
   +(expanded?'<span class="im-collapse-hint">Свернуть <i aria-hidden="true">▲</i></span>':'')
   +'</div>'
   +'<div class="im-details" id="imDetails"'+(expanded?'':' hidden')+'>'
   +'<div class="im-sec"><div class="im-sec-h"><b>По месяцам</b><small>нажмите на столбец, чтобы изменить</small></div>'
   +'<div class="im-chart">'+bars+'</div></div>'
   +'<div class="im-sec"><div class="im-sec-h"><b>Список месяцев</b><small>итог или расшифровка по строкам</small></div>'
   +'<div class="im-months">'+rows+'</div></div>'
   +'<button type="button" class="an3-btn ghost im-add-btn" data-im-add>＋ '+(has?'Добавить месяц':'Добавить первый месяц')+'</button>'
   +'</div>'
   +'</div>';
 }

 function ensureTab(){
  const tabs=document.getElementById('an3Tabs');
  if(!tabs)return;
  if(!tabs.querySelector('[data-an3-s="im"]')){
   const btn=document.createElement('button');
   btn.type='button';
   btn.dataset.an3S='im';
   btn.textContent='Ручной учёт';
   tabs.appendChild(btn);
  }
 }
 function syncBlock(){
  const body=document.getElementById('an3Body');
  if(!body)return;
  ensureTab();
  const wrap=document.getElementById('an3Wrap');
  const old=document.getElementById('incomeMonthlyBlock');
  const active=document.querySelector('#an3Tabs button.active');
  const isIm=!!(active&&active.dataset.an3S==='im');
  if(wrap)wrap.classList.toggle('im-view',isIm);
  if(!isIm){
   if(old)old.remove();
   return;
  }
  const holder=document.createElement('div');
  holder.id='incomeMonthlyBlock';
  holder.innerHTML=blockHtml();
  if(old){
   old.replaceWith(holder);
  }else{
   body.innerHTML='';
   body.appendChild(holder);
  }
 }

 function modalHtml(){
  return '<div class="expense-sheet exp-compact im-sheet" role="dialog" aria-modal="true" aria-labelledby="imModalTitle">'
   +'<div class="expense-head"><h2 id="imModalTitle">Доход за месяц</h2><button type="button" class="expense-close" id="imClose" aria-label="Закрыть">×</button></div>'
   +'<div class="expense-form im-form">'
   +'<label class="im-label" for="imMonthSelect">Месяц</label>'
   +'<select id="imMonthSelect"></select>'
   +'<div class="im-app-note" id="imAppNote" hidden></div>'
   +'<div class="im-seg" id="imSeg" role="tablist">'
   +'<button type="button" data-im-mode="total" role="tab">Общий итог</button>'
   +'<button type="button" data-im-mode="items" role="tab">По строкам</button>'
   +'</div>'
   +'<div class="im-hint" id="imHint"></div>'
   +'<div id="imTotalPane" class="im-pane">'
   +'<div class="exp-amount"><input id="imTotalAmount" type="number" min="0" step="1" inputmode="numeric" placeholder="0" aria-label="Сумма за месяц"><span>₽</span></div>'
   +'</div>'
   +'<div id="imItemsPane" class="im-pane" hidden>'
   +'<div id="imItems" class="im-items"></div>'
   +'<button type="button" class="im-add-row" id="imAddRow">＋ Добавить строку</button>'
   +'<div class="im-items-total">Итого по строкам: <b id="imItemsTotal">0 ₽</b></div>'
   +'</div>'
   +'<datalist id="imSourceList"></datalist>'
   +'<datalist id="imTagList"></datalist>'
   +'<div class="status" id="imStatus"></div>'
   +'<div class="actions exp-actions im-actions">'
   +'<button type="button" class="secondary danger-btn" id="imDelete" hidden>Удалить</button>'
   +'<button type="button" class="secondary" id="imCancel">Отмена</button>'
   +'<button type="button" class="primary" id="imSave">Сохранить</button>'
   +'</div></div></div>';
 }

 function ensureModal(){
  if(modalBuilt&&document.getElementById('imModal'))return;
  let modal=document.getElementById('imModal');
  if(!modal){
   modal=document.createElement('div');
   modal.id='imModal';
   modal.className='expense-modal';
   modal.hidden=true;
   modal.innerHTML=modalHtml();
   document.body.appendChild(modal);
  }
  modal.addEventListener('click',e=>{
   if(e.target===modal){closeModal();return}
   const t=e.target;
   if(!t||!t.closest)return;
   if(t.closest('#imClose')||t.closest('#imCancel')){closeModal();return}
   const modeBtn=t.closest('#imSeg [data-im-mode]');
   if(modeBtn){switchMode(modeBtn.dataset.imMode);return}
   if(t.closest('#imAddRow')){addItem();return}
   const toggleRow=t.closest('[data-im-toggle-row]');
   if(toggleRow){toggleItem(Number(toggleRow.dataset.imToggleRow));return}
   const del=t.closest('[data-im-del]');
   if(del){modalItems.splice(Number(del.dataset.imDel),1);renderItems();return}
   if(t.closest('#imSave')){saveModal();return}
   if(t.closest('#imDelete')){askDelete();return}
  });
  modal.addEventListener('input',e=>{
   const row=e.target.closest&&e.target.closest('[data-im-row]');
   if(!row)return;
   const i=Number(row.dataset.imRow),it=modalItems[i];
   if(!it)return;
   if(e.target.classList.contains('im-item-title'))it.title=e.target.value;
   else if(e.target.classList.contains('im-item-date'))it.date=e.target.value;
   else if(e.target.classList.contains('im-item-tag'))it.tag=e.target.value;
   else if(e.target.classList.contains('im-item-comment'))it.comment=e.target.value;
   else if(e.target.classList.contains('im-item-amount'))it.amount=e.target.value;
   updateItemsTotal();
   updateDayTotals();
  });
  modal.addEventListener('change',e=>{
   if(e.target&&e.target.id==='imMonthSelect')loadMonth(e.target.value);
   else if(e.target&&e.target.classList&&e.target.classList.contains('im-item-date')){
    const row=e.target.closest('[data-im-row]');
    if(row){
     modalItems=readItemsFromDom();
     const i=Number(row.dataset.imRow),it=modalItems[i];
     if(it){
      it.date=e.target.value;
      updateDayTotals();
     }
    }
   }
  });
  modalBuilt=true;
 }

 function fillMonthOptions(selectedYm){
  const sel=document.getElementById('imMonthSelect');
  if(!sel)return;
  sel.innerHTML=MONTHS.map((name,i)=>'<option value="'+monthKey(viewYear,i)+'">'+name+' '+viewYear+'</option>').join('');
  sel.value=selectedYm;
 }
 function setStatus(msg){
  const el=document.getElementById('imStatus');
  if(!el)return;
  el.textContent=msg||'';
  el.classList.toggle('show',!!msg);
 }
 function updateItemsTotal(){
  const el=document.getElementById('imItemsTotal');
  if(!el)return;
  const sum=modalItems.reduce((s,it)=>s+Math.max(0,Number(it.amount)||0),0);
  el.textContent=money(sum);
 }
 function updateDayTotals(){
  const groups=document.querySelectorAll('#imItems .im-day-group');
  if(!groups.length)return;
  groups.forEach(group=>{
   let sum=0;
   group.querySelectorAll('[data-im-row]').forEach(row=>{
    const it=modalItems[Number(row.dataset.imRow)];
    if(it)sum+=Math.max(0,Number(it.amount)||0);
   });
   const el=group.querySelector('.im-day-sum');
   if(el)el.textContent=money(sum);
  });
 }
 function collectSuggestions(base,field){
  const out=[],seen={};
  const add=v=>{
   const s=String(v==null?'':v).trim();
   if(!s)return;
   const k=s.toLocaleLowerCase();
   if(seen[k])return;
   seen[k]=1;
   out.push(s);
  };
  (Array.isArray(base)?base:[]).forEach(add);
  const map=allMonths();
  Object.keys(map).forEach(ym=>{
   const items=map[ym]&&Array.isArray(map[ym].items)?map[ym].items:[];
   items.forEach(it=>{if(it)add(it[field])});
  });
  return out;
 }
 function refreshDatalists(){
  const s=appState()||{};
  const src=document.getElementById('imSourceList');
  if(src)src.innerHTML=collectSuggestions(s.incomeSources,'title').map(v=>'<option value="'+esc(v)+'"></option>').join('');
  const tag=document.getElementById('imTagList');
  if(tag)tag.innerHTML=collectSuggestions(s.incomeTags,'tag').map(v=>'<option value="'+esc(v)+'"></option>').join('');
 }
 function itemRowHtml(it,i){
  const amount=it.amount===''||it.amount==null?'':String(it.amount);
  const amountNum=Number(it.amount)||0;
  const bounds=monthDateBounds(currentYm||monthKey(viewYear,new Date().getMonth()));
  const dateValue=it.date||'';
  const collapsed=!!it.collapsed;
  const metaParts=[];
  const tagText=String(it.tag||'').trim();
  const commentText=String(it.comment||'').trim();
  if(tagText)metaParts.push(tagText);
  if(commentText)metaParts.push(commentText);
  const metaText=metaParts.join(' · ');
  const titleText=String(it.title||'').trim();
  return '<div class="im-item-row'+(collapsed?' is-collapsed':'')+'" data-im-row="'+i+'" data-im-id="'+esc(it.id||'')+'">'
   +'<button type="button" class="im-item-summary" data-im-toggle-row="'+i+'" aria-expanded="false" aria-label="Развернуть строку: '+esc(titleText||'Без источника')+'">'
   +'<span class="im-item-s-main"><b>'+esc(titleText||'Без источника')+'</b>'+(metaText?'<small>'+esc(metaText)+'</small>':'')+'</span>'
   +'<span class="im-item-s-right"><span class="im-item-s-amt">'+(amountNum>0?money(amountNum):'—')+'</span><span class="im-item-s-edit" aria-hidden="true">✎</span></span>'
   +'</button>'
   +'<div class="im-item-fields"'+(collapsed?' hidden':'')+'>'
   +'<button type="button" class="im-item-collapse" data-im-toggle-row="'+i+'" aria-label="Свернуть строку">Свернуть ▲</button>'
   +'<div class="im-item-main">'
   +'<label class="im-item-field im-item-f-source"><span>Источник</span><input type="text" class="im-item-title" list="imSourceList" placeholder="Подработка, бонус…" maxlength="60" value="'+esc(it.title||'')+'" autocomplete="off"></label>'
   +'<label class="im-item-field im-item-f-amt"><span>Сумма</span><div class="im-item-amt"><input type="number" class="im-item-amount" inputmode="numeric" min="0" step="1" placeholder="0" value="'+esc(amount)+'" aria-label="Сумма"><span>₽</span></div></label>'
   +'<button type="button" class="im-item-del" data-im-del="'+i+'" aria-label="Удалить строку">×</button>'
   +'</div>'
   +'<div class="im-item-sub">'
   +'<label class="im-item-field im-item-f-date"><span>Дата</span><input type="date" class="im-item-date" min="'+bounds.min+'" max="'+bounds.max+'" value="'+esc(dateValue)+'"></label>'
   +'<label class="im-item-field im-item-f-tag"><span>Тег</span><input type="text" class="im-item-tag" list="imTagList" placeholder="Леонид, Денис…" maxlength="60" value="'+esc(it.tag||'')+'" autocomplete="off"></label>'
   +'<label class="im-item-field im-item-f-comment"><span>Комментарий</span><input type="text" class="im-item-comment" placeholder="Комментарий" maxlength="120" value="'+esc(it.comment||'')+'" autocomplete="off"></label>'
   +'</div>'
   +'</div>'
   +'</div>';
 }
 function toggleItem(i){
  modalItems=readItemsFromDom();
  const it=modalItems[i];
  if(!it)return;
  it.collapsed=!it.collapsed;
  renderItems();
  if(!it.collapsed){
   const row=document.querySelector('#imItems [data-im-row="'+i+'"]');
   const input=row&&row.querySelector('.im-item-title');
   if(input)input.focus();
  }
 }
 function renderItems(){
  const wrap=document.getElementById('imItems');
  if(!wrap)return;
  refreshDatalists();
  if(!modalItems.length){
   wrap.innerHTML='<div class="im-items-empty">Строк пока нет — добавьте источник, дату, тег, комментарий и сумму.</div>';
   updateItemsTotal();
   return;
  }
  const groups={},order=[];
  modalItems.forEach((it,i)=>{
   const key=String(it&&it.date||'').slice(0,10);
   if(!groups[key]){groups[key]=[];order.push(key);}
   groups[key].push({it,i});
  });
  order.sort((a,b)=>{
   if(!a)return 1;
   if(!b)return -1;
   return b.localeCompare(a);
  });
  wrap.innerHTML=order.map(key=>{
   const list=groups[key];
   const daySum=list.reduce((s,x)=>s+Math.max(0,Number(x.it&&x.it.amount)||0),0);
   return '<div class="im-day-group" data-im-day="'+esc(key)+'">'
    +'<div class="im-day-head"><b class="im-day-name">'+esc(dayLabel(key))+'</b><span class="im-day-sum">'+money(daySum)+'</span></div>'
    +'<div class="im-day-rows">'+list.map(x=>itemRowHtml(x.it,x.i)).join('')+'</div>'
    +'</div>';
  }).join('');
  updateItemsTotal();
 }
 function syncModeUi(){
  const isItems=modalMode==='items';
  document.querySelectorAll('#imSeg [data-im-mode]').forEach(b=>{
   const on=b.dataset.imMode===modalMode;
   b.classList.toggle('active',on);
   b.setAttribute('aria-selected',String(on));
  });
  const totalPane=document.getElementById('imTotalPane');
  const itemsPane=document.getElementById('imItemsPane');
  if(totalPane)totalPane.hidden=isItems;
  if(itemsPane)itemsPane.hidden=!isItems;
  const hint=document.getElementById('imHint');
  if(hint)hint.textContent=isItems
   ? 'Итог месяца считается как сумма строк. Укажите источник, дату, тег, комментарий и сумму.'
   : 'Одна сумма за весь месяц.';
 }
 function readItemsFromDom(){
  const rows=document.querySelectorAll('#imItems [data-im-row]');
  if(!rows.length)return modalItems;
  const out=new Array(modalItems.length);
  rows.forEach(row=>{
   const idx=Number(row.dataset.imRow);
   if(!Number.isInteger(idx)||idx<0)return;
   const titleEl=row.querySelector('.im-item-title');
   const dateEl=row.querySelector('.im-item-date');
   const tagEl=row.querySelector('.im-item-tag');
   const commentEl=row.querySelector('.im-item-comment');
   const amountEl=row.querySelector('.im-item-amount');
   out[idx]={
    id:row.dataset.imId||'',
    title:titleEl?titleEl.value:'',
    date:dateEl?dateEl.value:'',
    tag:tagEl?tagEl.value:'',
    comment:commentEl?commentEl.value:'',
    amount:amountEl?amountEl.value:'',
    collapsed:row.classList.contains('is-collapsed')
   };
  });
  const filled=out.filter(Boolean);
  return filled.length?filled:modalItems;
 }
 function switchMode(mode){
  if(mode===modalMode)return;
  const totalInput=document.getElementById('imTotalAmount');
  if(modalMode==='items'){
   modalItems=readItemsFromDom();
   if(mode==='total'){
    const sum=modalItems.reduce((s,it)=>s+Math.max(0,Number(it.amount)||0),0);
    if(sum>0&&totalInput)totalInput.value=String(Math.round(sum));
   }
  }else if(mode==='items'&&modalItems.length===0){
   const tv=totalInput?Number(totalInput.value)||0:0;
   modalItems=[{id:'',title:'',date:'',tag:'',comment:'',amount:tv>0?tv:'',collapsed:false}];
  }
  modalMode=mode;
  syncModeUi();
  if(mode==='items')renderItems();
 }
 function loadMonth(ym){
  currentYm=ym;
  const entry=allMonths()[ym];
  const p=parseYm(ym);
  const real=realMonthData(p.y);
  const appTotal=real.totals[p.m]||0;
  const items=entry&&Array.isArray(entry.items)
   ? entry.items.map(it=>({
      id:String(it.id||''),
      title:String(it.title||it.source||''),
      date:String(it.date||''),
      tag:String(it.tag||''),
      comment:String(it.comment||''),
      amount:Number(it.amount)||'',
      collapsed:true
     }))
   : [];
  modalMode=items.length?'items':'total';
  modalItems=items;
  const sel=document.getElementById('imMonthSelect');
  if(sel)sel.value=ym;
  const totalInput=document.getElementById('imTotalAmount');
  if(totalInput){
   let value='';
   if(!items.length){
    if(entry&&Number(entry.total)>0)value=String(Math.round(Number(entry.total)));
    else if(!entry&&appTotal>0)value=String(Math.round(appTotal));
   }
   totalInput.value=value;
  }
  const title=document.getElementById('imModalTitle');
  if(title)title.textContent=entry?'Доход за месяц':'Добавить доход за месяц';
  const del=document.getElementById('imDelete');
  if(del)del.hidden=!entry;
  const note=document.getElementById('imAppNote');
  if(note){
   if(entry){
    if(appTotal>0){
     note.hidden=false;
     note.innerHTML='В приложении за этот месяц есть доходы на <b>'+money(appTotal)+'</b>. Они не учитываются, пока действует ручной итог.';
    }else{
     note.hidden=true;
     note.innerHTML='';
    }
   }else if(appTotal>0){
    note.hidden=false;
    note.innerHTML='Доходы из приложения за этот месяц: <b>'+money(appTotal)+'</b>. Если сохранить ручной итог, он заменит эту сумму в статистике.';
   }else{
    note.hidden=true;
    note.innerHTML='';
   }
  }
  setStatus('');
  syncModeUi();
  renderItems();
 }
 function defaultMonth(){
  const map=allMonths();
  if(viewYear===NOW_YEAR){
   const cur=new Date().getMonth();
   if(!map[monthKey(viewYear,cur)])return cur;
  }
  for(let m=0;m<12;m++){
   if(!map[monthKey(viewYear,m)])return m;
  }
  return viewYear===NOW_YEAR?new Date().getMonth():11;
 }
 function openModal(ym){
  ensureModal();
  const modal=document.getElementById('imModal');
  if(!modal)return;
  const p=parseYm(ym);
  viewYear=p.y;
  fillMonthOptions(ym);
  loadMonth(ym);
  modal.hidden=false;
  requestAnimationFrame(()=>{
   const target=modalMode==='items'
    ? (document.querySelector('#imItems .im-item-row:not(.is-collapsed) .im-item-title')||document.querySelector('#imItems .im-item-summary'))
    : document.getElementById('imTotalAmount');
   if(target)target.focus();
  });
 }
 function openAddModal(){
  openModal(monthKey(viewYear,defaultMonth()));
 }
 function closeModal(){
  const modal=document.getElementById('imModal');
  if(modal)modal.hidden=true;
  currentYm=null;
  setStatus('');
 }
 function addItem(){
  modalItems=readItemsFromDom();
  modalItems.forEach(it=>{it.collapsed=true});
  const newIndex=modalItems.length;
  modalItems.push({id:'',title:'',date:'',tag:'',comment:'',amount:'',collapsed:false});
  renderItems();
  const row=document.querySelector('#imItems [data-im-row="'+newIndex+'"]');
  if(row){
   const input=row.querySelector('.im-item-title');
   if(input)input.focus();
  }
 }
 function saveModal(){
  if(!currentYm)return;
  const ym=currentYm;
  const store=allMonths();
  const existed=!!store[ym];
  let entry=null;
  if(modalMode==='total'){
   const input=document.getElementById('imTotalAmount');
   const amount=Number(input&&input.value);
   if(!Number.isFinite(amount)||amount<=0){
    setStatus('Укажи сумму больше нуля.');
    if(input)input.focus();
    return;
   }
   entry={total:Math.round(amount),items:[],updatedAt:new Date().toISOString()};
  }else{
   modalItems=readItemsFromDom();
   const cleaned=[];
   for(const it of modalItems){
    const title=String(it.title||'').trim();
    const date=String(it.date||'').trim();
    const tag=String(it.tag||'').trim().replace(/^#+/,'').trim();
    const comment=String(it.comment||'').trim();
    const amount=Number(it.amount)||0;
    if(!title&&!date&&!tag&&!comment&&amount<=0)continue;
    if(!title){setStatus('Укажи название источника в каждой заполненной строке.');return}
    if(date&&date.slice(0,7)!==ym){setStatus('Дата строки «'+title+'» должна быть в выбранном месяце.');return}
    if(!(amount>0)){setStatus('Укажи сумму больше нуля в строке «'+title+'».');return}
    const item={id:String(it.id||'').trim()||newItemId(),title,amount:Math.round(amount)};
    if(date)item.date=date;
    if(tag)item.tag=tag;
    if(comment)item.comment=comment;
    cleaned.push(item);
   }
   if(!cleaned.length){setStatus('Добавь хотя бы одну строку с названием и суммой.');return}
   entry={total:cleaned.reduce((s,it)=>s+it.amount,0),items:cleaned,updatedAt:new Date().toISOString()};
  }
  ensureMonths()[ym]=entry;
  if(typeof persist==='function')persist();
  closeModal();
  syncLinkedShifts();
  syncBlock();
  if(typeof showToast==='function')showToast(existed?'Доход за месяц обновлён':'Ручной итог сохранён');
 }
 function askDelete(){
  if(!currentYm)return;
  const ym=currentYm;
  if(!allMonths()[ym])return;
  const label=monthLabel(ym);
  const p=parseYm(ym);
  const real=realMonthData(p.y);
  const appTotal=real.totals[p.m]||0;
  let msg='Удалить ручной итог за '+label+'?';
  msg+=appTotal>0
   ? ' В статистике за этот месяц останутся доходы приложения на '+money(appTotal)+'.'
   : ' Месяц станет пустым.';
  const doDelete=()=>{
   const map=ensureMonths();
   if(map[ym]){
    delete map[ym];
    if(typeof persist==='function')persist();
   }
   closeModal();
   syncLinkedShifts();
   syncBlock();
   if(typeof showToast==='function')showToast(appTotal>0?'Ручной итог удалён — учитываются доходы приложения':'Доход за месяц удалён');
  };
  if(typeof openOperationConfirm==='function'){
   openOperationConfirm(msg,doDelete);
  }else if(window.confirm(msg)){
   doDelete();
  }
 }

 function toggleExpanded(){
  expanded=!expanded;
  syncBlock();
 }
 function onDocumentClick(e){
  const t=e.target;
  if(!t||!t.closest)return;
  const yearBtn=t.closest('#incomeMonthlyBlock [data-im-year]');
  if(yearBtn){
   if(yearBtn.disabled)return;
   const delta=Number(yearBtn.dataset.imYear)||0;
   const next=viewYear+delta;
   if(next<MIN_YEAR||next>NOW_YEAR)return;
   viewYear=next;
   syncBlock();
   return;
  }
  if(t.closest('#incomeMonthlyBlock [data-im-toggle]')){
   toggleExpanded();
   return;
  }
  if(t.closest('#incomeMonthlyBlock [data-im-add]')){
   openAddModal();
   return;
  }
  const editBtn=t.closest('#incomeMonthlyBlock [data-im-edit]');
  if(editBtn){
   openModal(editBtn.dataset.imEdit);
  }
 }

 function init(){
  ensureModal();
  ensureTab();
  document.addEventListener('click',onDocumentClick);
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'){
    const modal=document.getElementById('imModal');
    if(modal&&!modal.hidden)closeModal();
    return;
   }
   if(e.key!=='Enter'&&e.key!==' ')return;
   const toggle=e.target&&e.target.closest&&e.target.closest('#incomeMonthlyBlock [data-im-toggle]');
   if(!toggle)return;
   e.preventDefault();
   toggleExpanded();
   const fresh=document.getElementById('imSummary');
   if(fresh)fresh.focus();
  });
  const orig=window.renderAnalytics;
  if(typeof orig==='function'&&!orig.__imIncomeMonthlyWrapped){
   const wrapped=function(){
    const result=orig.apply(this,arguments);
    try{syncBlock()}catch(err){if(window.console)console.error('income-stats:',err)}
    return result;
   };
   wrapped.__imIncomeMonthlyWrapped=true;
   window.renderAnalytics=wrapped;
  }
  try{syncBlock()}catch(err){if(window.console)console.error('income-stats:',err)}
 }

 if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',init);
 }else{
  init();
 }
})();

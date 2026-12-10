(function(){
 const pad=n=>String(n).padStart(2,'0'),ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const PERIOD={all:'Всё время',month:'Этот месяц',prev:'Прошлый месяц',quarter:'Последние 3 месяца',year:'Этот год'};
 const TYPE={income:'Доходы',expense:'Расходы',transfer:'Переводы',borrowing:'Получение займа',debtPayment:'Погашение долга',lending:'Выдача займа',debtReceived:'Получение возврата',allocation:'Распределения',adjustment:'Корректировки'};
 const YML=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'],ymLab=v=>{const a=String(v).slice(3).split('-');return (YML[Number(a[1])-1]||'')+' '+a[0]};
 function range(v){const n=new Date(),y=n.getFullYear(),m=n.getMonth();if(/^ym:/.test(v)){const a=v.slice(3).split('-').map(Number);return [ymd(new Date(a[0],a[1]-1,1)),ymd(new Date(a[0],a[1],0))]}if(v==='month')return [ymd(new Date(y,m,1)),ymd(new Date(y,m+1,0))];if(v==='prev')return [ymd(new Date(y,m-1,1)),ymd(new Date(y,m,0))];if(v==='quarter')return [ymd(new Date(y,m-2,1)),ymd(new Date(y,m+1,0))];if(v==='year')return [ymd(new Date(y,0,1)),ymd(new Date(y,11,31))];return null}
 window.__inHistoryPeriod=function(date){const sel=$('operationPeriodFilter'),r=range(sel?sel.value:'all');if(!r)return true;return !!date&&date>=r[0]&&date<=r[1]};
 const val=id=>($(id)||{}).value;
 function chips(){const box=$('historyActiveFilters');if(!box)return;const items=[];
  if(val('operationTypeFilter')&&val('operationTypeFilter')!=='all')items.push(['operationTypeFilter',TYPE[val('operationTypeFilter')]||val('operationTypeFilter'),'all']);
  if(val('operationPeriodFilter')&&val('operationPeriodFilter')!=='all')items.push(['operationPeriodFilter',PERIOD[val('operationPeriodFilter')]||ymLab(val('operationPeriodFilter')),'all']);
  if(val('operationCategoryFilter')&&val('operationCategoryFilter')!=='all')items.push(['operationCategoryFilter',val('operationCategoryFilter'),'all']);
  const acc=$('operationAccountFilter');if(acc&&acc.value!=='all')items.push(['operationAccountFilter',acc.options[acc.selectedIndex]?acc.options[acc.selectedIndex].textContent:acc.value,'all']);
  if(val('operationDateFilter'))items.push(['operationDateFilter',new Date(val('operationDateFilter')+'T12:00:00').toLocaleDateString('ru-RU'),'']);
  box.hidden=!items.length;box.innerHTML=items.map((x,i)=>'<button type="button" class="hist-chip" data-i="'+i+'">'+escapeHtml(x[1])+'<i aria-hidden="true">×</i></button>').join('');
  box.querySelectorAll('.hist-chip').forEach(b=>b.onclick=()=>{const it=items[Number(b.dataset.i)];$(it[0]).value=it[2];window.renderUnifiedOperations()})}
 const orig=window.renderUnifiedOperations;
 window.renderUnifiedOperations=function(){const r=orig.apply(this,arguments);chips();return r};
 /* open the single history list with a ready filter */
 window.openHistoryWith=function(f){f=f||{};
  ['operationTypeFilter','operationAccountFilter','operationCategoryFilter','operationPeriodFilter'].forEach(id=>{if($(id))$(id).value=id==='operationPeriodFilter'?'all':'all'});
  if($('operationDateFilter'))$('operationDateFilter').value='';if($('operationSearch'))$('operationSearch').value='';
  window.showPage('history');window.renderUnifiedOperations();   // fills option lists
  if(f.type&&$('operationTypeFilter'))$('operationTypeFilter').value=f.type;
  if(f.period&&$('operationPeriodFilter')){const sl=$('operationPeriodFilter');if(/^ym:/.test(f.period)&&![...sl.options].some(o=>o.value===f.period)){const o=document.createElement('option');o.value=f.period;o.textContent=ymLab(f.period);sl.appendChild(o)}sl.value=f.period}
  if(f.category&&$('operationCategoryFilter'))$('operationCategoryFilter').value=f.category;
  if(f.search&&$('operationSearch'))$('operationSearch').value=f.search;
  window.renderUnifiedOperations();const m=document.querySelector('main');if(m)m.scrollTop=0};
 const sel=$('operationPeriodFilter');if(sel)sel.addEventListener('change',()=>window.renderUnifiedOperations());
 const reset=$('resetOperationFilters');if(reset)reset.addEventListener('click',()=>{if(sel)sel.value='all';window.renderUnifiedOperations()});
 /* home tiles: no separate month window any more */
 const go=kind=>()=>window.openHistoryWith({type:kind,period:'month'});
 [['dashMonthIncomeTile','income'],['dashMonthExpenseTile','expense']].forEach(([id,kind])=>{const el=$(id);if(!el)return;el.onclick=go(kind);el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go(kind)()}};el.removeAttribute('aria-haspopup');el.setAttribute('aria-label',kind==='income'?'Открыть доходы за месяц в истории':'Открыть расходы за месяц в истории')});
 /* analytics rows -> history */
 const AN_PERIOD={month:'month',quarter:'quarter',year:'year',all:'all'};
 const anPeriod=()=>window.__anHistPeriod?window.__anHistPeriod():(()=>{const b=document.querySelector('[data-an-period].active');return AN_PERIOD[b&&b.dataset.anPeriod]||'all'})();
 const open=row=>{const kind=row.dataset.anKind,name=row.dataset.anName;window.openHistoryWith(kind==='expense'?{type:'expense',period:anPeriod(),category:name}:{type:'income',period:anPeriod(),search:name})};
 const an=$('analytics');
 an.addEventListener('click',e=>{const r=e.target.closest('.an-tap');if(r)open(r)});
 an.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const r=e.target.closest('.an-tap');if(r){e.preventDefault();open(r)}});
 /* summary chips on analytics */
 const sum=$('analyticsSummary');
 sum.addEventListener('click',e=>{const c=e.target.closest('.chip');if(!c)return;const t=c.textContent.trim();if(t.startsWith('Доходы'))window.openHistoryWith({type:'income',period:anPeriod()});else if(t.startsWith('Расходы'))window.openHistoryWith({type:'expense',period:anPeriod()})});
})();

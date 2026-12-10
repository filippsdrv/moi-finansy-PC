(function(){
 let period='month',mo=0;
 const pad=n=>String(n).padStart(2,'0'),ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),MONTHS=['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'],MFULL=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
 const LABELS={month:'Выбранный месяц',quarter:'Последние 3 месяца',year:'Текущий год',all:'Всё время'};
 const viewDate=()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth()+mo,1)};
 function rng(){const n=new Date(),y=n.getFullYear(),m=n.getMonth();
  if(period==='month'){const d=viewDate();return [ymd(d),ymd(new Date(d.getFullYear(),d.getMonth()+1,0))]}
  if(period==='quarter')return [ymd(new Date(y,m-2,1)),'9999'];
  if(period==='year')return [ymd(new Date(y,0,1)),'9999'];
  return ['','9999']}
 const incomes=()=>(state.records||[]).map(r=>({date:r.date||'',amount:Number(r.income)||0,group:r.source||'Доход'})).concat((state.incomes||[]).map(r=>({date:r.date||'',amount:Number(r.amount)||0,group:r.source||'Доход'})));
 const expenses=()=>(state.expenses||[]).map(e=>({date:e.date||'',amount:Number(e.amount)||0,group:e.categoryName||((state.expenseCategories||[]).find(c=>c.id===e.categoryId)||{}).name||'Без категории'}));
 const inRange=(list,r)=>list.filter(x=>x.date&&(!r[0]||x.date>=r[0])&&x.date<=r[1]||(!r[0]&&!x.date));
 const sum=l=>l.reduce((a,x)=>a+x.amount,0);
 function groups(list){const m=new Map();list.forEach(x=>m.set(x.group,(m.get(x.group)||0)+x.amount));return [...m].sort((a,b)=>b[1]-a[1])}
 function rows(list,total,kind){if(!list.length||total<=0)return '<div class="empty">Нет данных за выбранный период.</div>';return groups(list).map(([name,amount])=>{const p=amount/total*100;return '<div class="an-row an-tap" role="button" tabindex="0" data-an-kind="'+kind+'" data-an-name="'+escapeHtml(name)+'"><div class="an-row-top"><span>'+escapeHtml(name)+'</span><b>'+fmt(amount)+'</b></div><div class="an-row-sub">'+Math.round(p)+'% · '+list.filter(x=>x.group===name).length+' опер.</div><div class="bar"><div style="width:'+Math.max(2,p).toFixed(1)+'%"></div></div></div>'}).join('')}
 const signed=n=>(n<0?'−':'+')+fmt(Math.abs(n));
 /* ---- distribution of income across accounts ---- */
 const GROUPS=[['buffer','Буфер','#0297de'],['rent','Аренда','#fc734d'],['cushion','Подушка','#5fc8f5'],['wants','Хотелки','#ffa88f'],['duty','Обязательства','#2a6fb8'],['invest','Инвестиции','#c4472a'],['charity','Благотворительность','#a9c4e6'],['other','Другие','#8a98ad']];
 const KEYG={buffer:'buffer',rent:'rent',cushion:'cushion',wantsLarge:'wants',wantsSmall:'wants',alimony:'duty',people:'duty',banks:'duty',investments:'invest',charity:'charity'};
 const keyGroup=k=>KEYG[k]||'other';
 const ITEMG={'Буфер':'buffer','Аренда':'rent','Подушка':'cushion','Инвестиции':'invest','Благотворительность':'charity'};
 const CHILDG={'Крупные хотелки':'wants','Мелкие хотелки':'wants','Алименты':'duty','Долги людям':'duty','Долги банкам':'duty'};
 function distribution(r){
  const t={};GROUPS.forEach(g=>t[g[0]]=0);const add=(g,v)=>{v=Number(v)||0;if(v)t[g]+=v};
  const ok=d=>d&&(!r[0]||d>=r[0])&&d<=r[1];
  (state.records||[]).filter(x=>ok(x.date)).forEach(rec=>{
   const items=rec.items||[];let hasB=false,hasR=false;
   items.forEach(it=>{
    if(it.name==='Буфер')hasB=true;if(it.name==='Аренда')hasR=true;
    if(it.name==='Возврат в резервы'){const al=rec.reserveAllocation;if(al&&Object.keys(al).length)Object.entries(al).forEach(([k,v])=>add(keyGroup(k),v));else add('other',it.amount);return}
    if(it.children&&it.children.length&&(it.name==='Хотелки'||it.name==='Обязательства')){it.children.forEach(c=>add(CHILDG[c[0]]||'other',c[1]));return}
    add(ITEMG[it.name]||'other',it.amount)});
   if(!hasB)add('buffer',rec.bufferPart);if(!hasR)add('rent',rec.rent)});
  (state.incomes||[]).filter(x=>ok(x.date)&&x.accountKey).forEach(x=>add(keyGroup(x.accountKey),x.amount));
  (state.transfers||[]).filter(x=>x.type==='transfer'&&!x.reversedAt&&ok(x.date)).forEach(x=>{const a=Number(x.amount)||0;add(keyGroup(x.fromKey),-a);add(keyGroup(x.toKey),a)});
  return GROUPS.map(g=>({id:g[0],name:g[1],color:g[2],net:Math.round(t[g[0]])})).filter(x=>x.net!==0).sort((a,b)=>b.net-a.net)}
 function distHtml(list,kind,lab){
  if(!list.length)return '<div class="empty">Нет движений по счетам за выбранный период.</div>';
  const pos=list.filter(x=>x.net>0),pt=pos.reduce((a,x)=>a+x.net,0),total=list.reduce((a,x)=>a+x.net,0);
  let acc=0,circles='<circle cx="21" cy="21" r="15.9155" stroke="#ffffff14"/>';
  if(pt>0)pos.forEach(x=>{const l=x.net/pt*100;circles+='<circle cx="21" cy="21" r="15.9155" stroke="'+x.color+'" stroke-dasharray="'+Math.max(0,l-(pos.length>1?0.6:0)).toFixed(2)+' '+(100-Math.max(0,l-(pos.length>1?0.6:0))).toFixed(2)+'" stroke-dashoffset="'+(-acc).toFixed(2)+'"/>';acc+=l});
  const leg=list.map(x=>'<div class="an-leg-row'+(kind?' an-tap':'')+'"'+(kind?' role="button" tabindex="0" data-an-kind="'+kind+'" data-an-name="'+escapeHtml(x.name)+'"':'')+'><i style="background:'+x.color+'"></i><span>'+escapeHtml(x.name)+'</span><em>'+(x.net>0&&pt>0?Math.round(x.net/pt*100)+'%':'')+'</em><b class="'+(x.net<0?'neg':'')+'">'+(x.net<0?'−':'')+fmt(Math.abs(x.net))+'</b></div>').join('');
  return '<div class="an-dist"><div class="an-donut"><svg viewBox="0 0 42 42">'+circles+'</svg><div class="an-donut-c"><small>'+(lab||'Итого')+'</small><b>'+fmt(total)+'</b></div></div><div class="an-leg">'+leg+'</div></div>'}

 /* ---- debts ---- */
 function debtStats(r){
  const tr=(state.transfers||[]).filter(x=>x&&!x.reversedAt&&x.date),A=x=>Number(x.amount)||0;
  const ok=d=>(!r[0]||d>=r[0])&&d<=r[1];
  const took=tr.filter(x=>x.type==='borrowing'&&ok(x.date)),paid=tr.filter(x=>x.type==='debtPayment'&&ok(x.date));
  const allPaid=tr.filter(x=>x.type==='debtPayment'),now=(state.debts||[]).filter(d=>d.direction==='owed'&&d.status!=='archived'&&!d.archivedAt).reduce((a,d)=>a+Math.max(0,Number(d.remaining)||0),0);
  const at=(end)=>now-tr.filter(x=>x.type==='borrowing'&&x.date>end).reduce((a,x)=>a+A(x),0)+tr.filter(x=>x.type==='debtPayment'&&x.date>end).reduce((a,x)=>a+A(x),0);
  return {took:took.reduce((a,x)=>a+A(x),0),paid:paid.reduce((a,x)=>a+A(x),0),allPaid:allPaid.reduce((a,x)=>a+A(x),0),now,at,hasAny:tr.some(x=>x.type==='borrowing'||x.type==='debtPayment')||now>0}}
 function debtHtml(r,base){
  const d=debtStats(r);if(!d.hasAny)return '<div class="empty">Долгов пока нет.</div>';
  const delta=d.took-d.paid,months=[];
  for(let i=5;i>=0;i--){const m=new Date(base.getFullYear(),base.getMonth()-i,1),end=ymd(new Date(m.getFullYear(),m.getMonth()+1,0));months.push({label:MONTHS[m.getMonth()],v:Math.max(0,d.at(end))})}
  const mx=Math.max(1,...months.map(m=>m.v));
  const dl=delta<0?'<b class="an-pos">−'+fmt(-delta)+'</b>':delta>0?'<b class="an-neg">+'+fmt(delta)+'</b>':'<b>0 ₽</b>';
  return '<div class="an-debt-now"><div><small>Долг сейчас</small><div><b>'+fmt(d.now)+'</b></div></div><div style="text-align:right"><small>Отдано за всё время</small><div><b class="an-pos" style="font-size:18px">'+fmt(d.allPaid)+'</b></div></div></div>'
   +'<div class="an-debt-chips"><div class="chip"><span>Взял</span><b class="an-neg">'+fmt(d.took)+'</b></div><div class="chip"><span>Погасил</span><b class="an-pos">'+fmt(d.paid)+'</b></div><div class="chip"><span>Долг '+(delta<=0?'сократился':'вырос')+'</span>'+dl+'</div></div>'
   +'<div class="an-dh">Остаток долга на конец месяца</div>'
   +months.map(m=>'<div class="an-dm"><span>'+m.label+'</span><div class="t"><div style="width:'+(m.v/mx*100).toFixed(1)+'%"></div></div><b>'+fmt(m.v)+'</b></div>').join('')}
 /* ---- paging ---- */
 function minMo(){let min='';[].concat(state.records||[],state.incomes||[],state.expenses||[],state.transfers||[]).forEach(x=>{if(x&&x.date&&(!min||x.date<min))min=x.date});if(!min)return 0;const n=new Date();return Math.min(0,(Number(min.slice(0,4))-n.getFullYear())*12+Number(min.slice(5,7))-1-n.getMonth())}
 let dir='';
 function go(d){if(period!=='month')return;const nm=mo+d;if(nm>0||nm<minMo())return;mo=nm;dir=d>0?'l':'r';window.renderAnalytics()}
 window.__anHistPeriod=()=>{if(period!=='month')return period;if(mo===0)return 'month';if(mo===-1)return 'prev';const d=viewDate();return 'ym:'+d.getFullYear()+'-'+pad(d.getMonth()+1)};
 window.renderAnalytics=function(){
  const r=rng(),inc=inRange(incomes(),r),exp=inRange(expenses(),r),ti=sum(inc),te=sum(exp),net=ti-te;
  document.querySelectorAll('[data-an-period]').forEach(b=>b.classList.toggle('active',b.dataset.anPeriod===period));
  const vd=viewDate(),mname=MFULL[vd.getMonth()]+' '+vd.getFullYear();
  $('analyticsPeriodLabel').textContent=period==='month'?mname:LABELS[period];
  const pg=$('analyticsPager');pg.hidden=period!=='month';$('anMonthName').textContent=mname;$('anPrev').disabled=mo<=minMo();$('anNext').disabled=mo>=0;
  $('analyticsSummary').innerHTML='<div class="chip"><span>Доходы</span><b class="an-pos">'+fmt(ti)+'</b></div><div class="chip"><span>Расходы</span><b class="an-neg">'+fmt(te)+'</b></div><div class="chip"><span>Итог периода</span><b class="'+(net<0?'an-neg':'an-pos')+'">'+signed(net)+'</b></div><div class="chip"><span>Доля сбережений</span><b>'+(ti>0?Math.round(net/ti*100)+'%':'—')+'</b></div>';
  $('analyticsDist').innerHTML=distHtml(distribution(r));
  $('analyticsDebts').innerHTML=debtHtml(r,period==='month'?vd:new Date());
  const base=period==='month'?vd:new Date(),allInc=incomes(),allExp=expenses(),months=[];
  for(let i=5;i>=0;i--){const d=new Date(base.getFullYear(),base.getMonth()-i,1),key=d.getFullYear()+'-'+pad(d.getMonth()+1);months.push({label:MONTHS[d.getMonth()],inc:sum(allInc.filter(x=>x.date.slice(0,7)===key)),exp:sum(allExp.filter(x=>x.date.slice(0,7)===key))})}
  const max=Math.max(1,...months.map(m=>Math.max(m.inc,m.exp)));
  $('analyticsMonths').innerHTML=months.map(m=>'<div class="an-month"><span class="an-m-label">'+m.label+'</span><div class="an-m-bars"><div class="an-bar inc" style="width:'+(m.inc/max*100).toFixed(1)+'%"></div><div class="an-bar exp" style="width:'+(m.exp/max*100).toFixed(1)+'%"></div></div><div class="an-m-vals"><div class="i">+'+fmt(m.inc)+'</div><div class="e">−'+fmt(m.exp)+'</div></div></div>').join('');
  const PAL=['#0297de','#fc734d','#5fc8f5','#ffa88f','#2a6fb8','#c4472a','#a9c4e6','#e8a28f','#1b4f86','#8a98ad'];
  const asList=l=>groups(l).map(([name,amount],i)=>({name,net:Math.round(amount),color:PAL[i%PAL.length]}));
  $('analyticsCategories').innerHTML=te>0?distHtml(asList(exp),'expense','Расходы'):'<div class="empty">Нет данных за выбранный период.</div>';
  $('analyticsSources').innerHTML=ti>0?distHtml(asList(inc),'income','Доходы'):'<div class="empty">Нет данных за выбранный период.</div>';
  if(dir){const cls='an-slide-'+dir;dir='';document.querySelectorAll('#analytics .card:not(:first-child), #analyticsSummary, #analyticsPager b').forEach(el=>{el.classList.remove('an-slide-l','an-slide-r');void el.offsetWidth;el.classList.add(cls)})}
 };
 document.querySelectorAll('[data-an-period]').forEach(b=>b.addEventListener('click',()=>{period=b.dataset.anPeriod;window.renderAnalytics()}));
 $('anPrev').addEventListener('click',()=>go(-1));$('anNext').addEventListener('click',()=>go(1));
 
})();

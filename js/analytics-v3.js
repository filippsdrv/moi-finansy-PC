(function(){
 let period='month',mo=0,sec='sum',acc='all',cat='all';
 const pad=n=>String(n).padStart(2,'0'),ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const MS=['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'],MF=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
 const MG=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
 const ST=()=>ymd(new Date());
 const rub=n=>(n<0?'−':'')+fmt(Math.abs(Math.round(n)));
 const sg=n=>(n<0?'−':'+')+fmt(Math.abs(Math.round(n)));
 const esc=x=>escapeHtml(String(x==null?'':x)),enc=encodeURIComponent;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const kfmt=n=>{n=Math.abs(n);return n>=1e6?(Math.round(n/1e5)/10+'').replace('.',',')+'м':n>=1000?(Math.round(n/100)/10+'').replace('.',',')+'к':String(Math.round(n))};
 const lastDay=(y,m)=>new Date(y,m+1,0).getDate();
 function shift(s,k){const a=s.split('-').map(Number),t=new Date(a[0],a[1]-1+k,1);return ymd(new Date(t.getFullYear(),t.getMonth(),Math.min(a[2],lastDay(t.getFullYear(),t.getMonth()))))}
 function manualIncomeData(){
  let map={};
  try{const s=typeof state!=='undefined'&&state?state:(window.state||{});map=s&&s.incomeMonthly&&typeof s.incomeMonthly==='object'&&!Array.isArray(s.incomeMonthly)?s.incomeMonthly:{};}catch(e){map={}}
  const ops=[],months=new Set();
  Object.keys(map).forEach(ym=>{
   const entry=map[ym];
   if(!entry||typeof entry!=='object')return;
   months.add(String(ym));
   const items=Array.isArray(entry.items)?entry.items:[];
   items.forEach((it,i)=>{
    if(!it||typeof it!=='object')return;
    const date=String(it.date||'').slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    const d=new Date(date+'T12:00:00');
    if(isNaN(d.getTime())||ymd(d)!==date)return;
    const amount=Number(it.amount)||0;
    if(!(amount>0))return;
    const itemId=String(it.id||'').trim()||String(i);
    const rawTag=String(it.tag||'').trim().replace(/^#+/,'');
    const tags=rawTag?rawTag.split(/\s*[,;]\s*/).map(t=>t.trim().replace(/^#+/,'')).filter(Boolean):[];
    ops.push({
     id:'manualincome_'+ym+'_'+itemId,
     type:'income',
     date,
     createdAt:'',
     amount,
     title:String(it.title||it.source||'').trim()||'Доход',
     detail:String(it.comment||'').trim(),
     recordId:itemId,
     manualIncome:true,
     manualKey:'manual:'+ym+':'+itemId,
     manualMonth:String(ym),
     tags,
     accountKey:'',
     accountName:'',
     categoryName:''
    });
   });
  });
  return {ops,months};
 }
 window.__manualIncomeAnalytics=manualIncomeData;
 const ops=()=>{
  const manual=manualIncomeData();
  const base=getUnifiedOperations().filter(o=>!o.cancelled&&o.date).map(o=>o.type==='expenseRefund'?Object.assign({},o,{type:'expense',refund:true,originalType:'expenseRefund',amount:-Math.abs(Number(o.amount)||0)}):o);
  const kept=manual.months.size?base.filter(o=>!(o.type==='income'&&manual.months.has(String(o.date||'').slice(0,7)))):base;
  return kept.concat(manual.ops);
 };
 let ALL=[];
 function range(){const n=new Date(),T=ymd(n);
  if(period==='month'){const d=new Date(n.getFullYear(),n.getMonth()+mo,1),e=ymd(new Date(d.getFullYear(),d.getMonth()+1,0));return {from:ymd(d),to:e>T?T:e,k:1,full:e<=T,vd:d}}
  if(period==='quarter')return {from:ymd(new Date(n.getFullYear(),n.getMonth()-2,1)),to:T,k:3};
  if(period==='year')return {from:n.getFullYear()+'-01-01',to:T,k:12};
  let mn=T;ALL.forEach(o=>{if(o.date<mn)mn=o.date});return {from:mn.slice(0,8)+'01',to:T,k:0}}
 function prevRange(r){if(!r.k)return null;const from=shift(r.from,-r.k);let to=shift(r.to,-r.k);if(period==='month'&&r.full)to=ymd(new Date(Number(from.slice(0,4)),Number(from.slice(5,7)),0));return {from,to}}
 const inR=(o,r)=>o.date>=r.from&&o.date<=r.to;
 const accOk=o=>acc==='all'||o.accountKey===acc;
 const catOk=o=>cat==='all'||o.categoryName===cat;
 const T_IN=['income','borrowing','debtReceived'],T_OUT=['expense','debtPayment','lending'];
 const pick=(types,r,withCat)=>ALL.filter(o=>types.includes(o.type)&&inR(o,r)&&accOk(o)&&(!withCat||catOk(o)));
 const sum=l=>l.reduce((a,o)=>a+(Number(o.amount)||0),0);
 const days=r=>Math.max(1,Math.round((new Date(r.to+'T12:00:00')-new Date(r.from+'T12:00:00'))/864e5)+1);
 const hp=()=>period==='month'?(mo===0?'month':mo===-1?'prev':'ym:'+ymd(range().vd).slice(0,7)):period;
 window.__anHistPeriod=hp;
 /* deltas */
 function dl(cur,prv,up,cnt){if(prv===null)return '<em class="an3-d">—</em>';const a=cur-prv;if(Math.round(a*100)===0)return '<em class="an3-d">без изменений</em>';const good=(a>0)===up,p=prv>0?Math.round(a/prv*100):null;return '<em class="an3-d '+(good?'pos':'neg')+'">'+(a>0?'▲ ':'▼ ')+(cnt?(a>0?'+':'−')+Math.abs(Math.round(a)):sg(a))+(p!==null?' · '+(p>0?'+':'−')+Math.abs(p)+'%':'')+'</em>'}
 const dAbs=(cur,prv,up)=>{if(prv===null||Math.round(cur-prv)===0)return '<span class="an3-n">—</span>';const a=cur-prv;return '<span class="'+((a>0)===up?'pos':'neg')+'">'+sg(a)+'</span>'};
 const dPct=(cur,prv,up)=>{if(prv===null||!(prv>0)||Math.round(cur-prv)===0)return '<span class="an3-n">—</span>';const a=cur-prv,p=Math.round(a/prv*100);return '<span class="'+((a>0)===up?'pos':'neg')+'">'+(p>0?'+':'−')+Math.abs(p)+'%</span>'};
 const tap=(o)=>' role="button" tabindex="0" data-type="'+(o.type||'')+'" data-period="'+(o.period||'')+'" data-cat="'+(o.cat?enc(o.cat):'')+'" data-search="'+(o.search?enc(o.search):'')+'" data-date="'+(o.date||'')+'" data-acc="'+(o.acc?enc(o.acc):'')+'" data-go="'+(o.go||'')+'"';
 const kpi=(label,val,delta,t)=>'<div class="an3-k'+(t?' an3-tap':'')+'"'+(t?tap(t):'')+'><span>'+label+'</span><b>'+val+'</b>'+(delta||'')+'</div>';
 /* buckets */
 function buckets(r){const out=[];
  if(period==='month'){let d=new Date(r.from+'T12:00:00'),s=r.from;while(s<=r.to){out.push({from:s,to:s,label:String(Number(s.slice(8))),date:s});d.setDate(d.getDate()+1);s=ymd(d)}}
  else{let y=Number(r.from.slice(0,4)),m=Number(r.from.slice(5,7))-1;const ey=Number(r.to.slice(0,4)),em=Number(r.to.slice(5,7))-1;
   while(y<ey||(y===ey&&m<=em)){const f=y+'-'+pad(m+1)+'-01';out.push({from:f,to:y+'-'+pad(m+1)+'-'+pad(lastDay(y,m)),label:MS[m],period:'ym:'+y+'-'+pad(m+1),yy:y,m});m++;if(m>11){m=0;y++}}
   if(out.length>24)out.splice(0,out.length-24)}
  return out}
 function chart(bk,series){ /* series: [{cls,vals}] */
  const mx=Math.max(1,...series.flatMap(s=>s.vals.map(v=>Math.max(0,Number(v)||0)))),n=bk.length,single=series.length===1;
  const avg=single?series[0].vals.reduce((a,b)=>a+(Number(b)||0),0)/Math.max(1,n):0;
  const showV=n<=12,every=n>16?5:1;
  let h='<div class="an3-chart"><div class="an3-plot"><div class="an3-area">';
  [1,.75,.5,.25].forEach(f=>{h+='<div class="an3-grid" style="bottom:'+(f*100)+'%"><s>'+(mx*f>=1000?(mx*f/1000).toFixed(1).replace('.',',').replace(',0','')+'к':Math.round(mx*f))+'</s></div>'});
  if(single&&avg>0)h+='<div class="an3-avg" style="bottom:'+(avg/mx*100).toFixed(1)+'%"><u>среднее '+kfmt(avg)+'</u></div>';
  bk.forEach((b,i)=>{const t=b.date?{date:b.date,period:'all'}:{period:b.period};
   h+='<button type="button" class="an3-col an3-tap"'+tap({type:series.type||'',period:t.period,date:t.date})+' aria-label="'+esc(b.label)+'">';
   h+='<span class="bars">'+series.map(s=>{const v=Math.max(0,Number(s.vals[i])||0);return '<i class="'+s.cls+'" style="height:'+(v/mx*100).toFixed(1)+'%'+(v>0?';min-height:2px':'')+'">'+((showV&&single&&v>0)?'<em class="v">'+kfmt(v)+'</em>':'')+'</i>'}).join('')+'</span></button>'});
  h+='</div></div><div class="an3-axis">'+bk.map((b,i)=>'<span>'+((i%every===0)?b.label:'')+'</span>').join('')+'</div></div>';
  return h}
 /* shared pieces */
 const secHead=(t,s)=>'<div class="an3-h"><b>'+t+'</b>'+(s?'<small>'+s+'</small>':'')+'</div>';
 function groupsOf(list,keyf){const m=new Map();list.forEach(o=>{const k=keyf(o);m.set(k,(m.get(k)||0)+(Number(o.amount)||0))});return m}
 function catTable(cur,prev,hasPrev,type,up,searchMode){
  const gc=groupsOf(cur,o=>searchMode?o.title:o.categoryName),gp=groupsOf(prev,o=>searchMode?o.title:o.categoryName),tot=sum(cur);
  const names=[...gc.keys()].sort((a,b)=>gc.get(b)-gc.get(a));
  if(!names.length)return '<div class="an3-empty">Нет данных за выбранный период.</div>';
  return '<div class="an3-tbl"><div class="th"><span>'+(searchMode?'Источник':'Категория')+'</span><span>Сумма</span><span>Δ ₽</span><span>Δ %</span></div>'+names.map(nm=>{const v=gc.get(nm),p=hasPrev?(gp.get(nm)||0):null,sh=tot>0&&v>0?Math.max(0,Math.min(100,v/tot*100)):0;
   let subH='';if(type==='expense'&&!searchMode){const cc=cur.filter(o=>o.categoryName===nm),sc=groupsOf(cc,o=>o.subName||''),sp=groupsOf(prev.filter(o=>o.categoryName===nm),o=>o.subName||'');
    if([...sc.keys()].some(k=>k)){subH=[...sc.keys()].sort((a,b)=>(a===''?1:b===''?-1:0)||sc.get(b)-sc.get(a)).map(k=>{const sv=sc.get(k),spv=hasPrev?(sp.get(k)||0):null;return '<div class="tr sub an3-tap"'+tap({type,period:hp(),cat:nm,search:''})+'><span class="nm"><b>'+esc(k||'Без подкатегории')+'</b><small>'+Math.round(v>0&&sv>0?Math.max(0,Math.min(100,sv/v*100)):0)+'% категории</small></span><span class="am">'+rub(sv)+'</span><span>'+dAbs(sv,spv,up)+'</span><span>'+dPct(sv,spv,up)+'</span></div>'}).join('')}}
   return '<div class="tr an3-tap"'+tap({type,period:hp(),cat:searchMode?'':nm,search:searchMode?nm:''})+'><span class="nm"><b>'+esc(nm)+'</b><i style="--w:'+sh.toFixed(1)+'%"></i><small>'+Math.round(sh)+'% от всего</small></span><span class="am">'+rub(v)+'</span><span>'+dAbs(v,p,up)+'</span><span>'+dPct(v,p,up)+'</span></div>'+subH}).join('')+'</div>'}
 /* ---------- score / streak ---------- */
 function streaks(){const set=new Set(ALL.filter(o=>o.type==='income'||o.type==='expense').map(o=>o.date)),T=ST();
  let cur=0,d=new Date(T+'T12:00:00');if(!set.has(T))d.setDate(d.getDate()-1);
  while(set.has(ymd(d))){cur++;d.setDate(d.getDate()-1)}
  const arr=[...set].sort();let best=0,run=0,prev='';arr.forEach(x=>{if(prev&&ymd(new Date(new Date(prev+'T12:00:00').getTime()+864e5))===x)run++;else run=1;best=Math.max(best,run);prev=x});
  const last=arr.length?arr[arr.length-1]:'';return {cur,best,last,has:set,alive:set.has(T)||set.has(ymd(new Date(Date.now()-864e5)))}}
 function score(r,pr,ti,te,pe){
  const T=ST(),rr={from:r.from,to:r.to>T?T:r.to},P=[];
  const sr=ti>0?(ti-te)/ti:null,a=ti>0?clamp(sr/0.2,0,1)*100:0;
  P.push({k:'sav',n:'Сбережения',w:.30,v:a,d:'Какая часть дохода осталась после расходов. 100 баллов — когда ты откладываешь 20% дохода и больше.',t:ti>0?'Норма сбережений сейчас '+Math.round(sr*100)+'%.':'Доходов за период нет.'});
  let b=67,done=false,bt='Пока истории расходов мало, сравнение идёт с прошлым периодом.';
  try{const no=o=>!/аренд/i.test(o.categoryName||''),dd=days(rr);
   const f0=new Date(r.from+'T12:00:00'),bf=new Date(f0.getTime()-90*864e5),hist=pick(['expense'],{from:ymd(bf),to:ymd(new Date(f0.getTime()-864e5))},false).filter(no);
   const ex=ALL.filter(o=>o.type==='expense').map(o=>o.date).sort()[0],span=ex?Math.min(90,Math.round((f0-new Date(ex+'T12:00:00'))/864e5)):0;
   if(span>=14&&dd>0){const base=sum(hist)/span*dd,cur=sum(pick(['expense'],rr,false).filter(no));if(base>0){const d=cur/base-1;b=d<=0?100:100-clamp(d/0.5,0,1)*100;done=true;bt='Расходы без аренды: '+rub(cur)+' при обычной норме '+rub(base)+'.'}}}catch(e){}
  if(!done&&pr&&pe>0){const d=te/pe-1;b=d<=0?100:100-clamp(d/0.5,0,1)*100;bt='Расходы '+(d<=0?'не выше':'выше')+' прошлого периода.'}
  P.push({k:'exp',n:'Траты',w:.20,v:b,d:'Сравнение расходов с твоей обычной нормой: среднее за последние 3 месяца в пересчёте на дни периода, без аренды. 100 баллов — если не превысил норму, превышение на 50% и больше даёт 0.',t:bt});
  try{const D=distCalc(rr.from,rr.to);if(D&&D.has&&D.adh!=null)P.push({k:'plan',n:'План',w:.15,v:clamp(D.adh,0,1)*100,d:'Насколько фактическое распределение доходов совпало с запланированным по режиму. 100 баллов — полное совпадение (тот же показатель, что «следование плану» в разделе «План/факт»).',t:'Следование плану '+Math.round(D.adh*100)+'%.'})}catch(e){}
  try{const m=met(rr),sc=stbScore(m);if(sc&&sc.t!=null)P.push({k:'stb',n:'Устойчивость',w:.20,v:clamp(sc.t,0,100),d:'Общий балл раздела «Устойчивость»: размер подушки в месяцах расходов, долговая нагрузка и запас на случай падения дохода.',t:'Балл устойчивости '+sc.t+', подушка '+(Math.round(m.resM*10)/10+'').replace('.',',')+' мес.'})}catch(e){}
  try{const owed=Number(debtNow('owed'))||0,debt=owed;
   const pay=ALL.filter(o=>o.type==='debtPayment'&&inR(o,rr)).reduce((t,o)=>t+(Number(o.amount)||0),0)
   const plan=(state.records||[]).filter(x=>x.date>=rr.from&&x.date<=rr.to&&!x.cancelled&&x.status!=='cancelled').reduce((t,x)=>{const isDebtPlan=x.planStage?x.planStage==='debt':x.rentAccumulated;if(isDebtPlan&&(Number(x.debt)||0)>0){const q=currentVersion().params||{};return t+Math.round((Number(x.income)||0)*(1-(Number(q.bufferAfterRent)||0)/100)*((Number(q.obligations)||0)/100))}const it=(x.items||[]).find(y=>y.name==='Обязательства');return t+(it?Number(it.amount)||0:0)},0);
   if(debt+pay>0)P.push({k:'debt',n:'Долги',w:.15,v:plan>0?clamp(pay/plan,0,1)*100:(pay>0?100:0),d:'Сколько ты погасил долгов перед другими людьми и организациями по сравнению с тем, сколько на «Обязательства» откладывает твой обычный режим. 100 баллов — когда платежи не меньше этой суммы. Долг резервам цель не занижает: пока ты возвращаешь долг себе, приложение всё равно считает цель по обычной доле обязательств (около 21% дохода в режиме «Безопасность»). В периоды накопления аренды берётся фактическое отчисление режима. Сам долг резервам сюда не входит: это долг себе, его возврат виден в показателе «План». Если внешних долгов нет вообще, показатель в оценку не входит.',t:'Погашено '+rub(pay)+(plan>0?' при плане '+rub(plan)+' на обязательства':' (за период нет отчислений на обязательства)')+', общий долг '+rub(debt)+'.'})}catch(e){}
  const W=P.reduce((t,x)=>t+x.w,0),total=Math.round(P.reduce((t,x)=>t+x.v*x.w,0)/(W||1));
  P.forEach(x=>{x.v=Math.round(x.v);x.share=Math.round(x.w/W*100)});
  window.__scoreParts={total:total,parts:P};
  return {total,parts:P,sr}}

 function scoreTrend(r,pr){
  const T=ST(),end=r.to>T?T:r.to;if(end<r.from)return null;
  const dts=[];{const d=new Date(end+'T12:00:00');for(let i=0;i<31&&ymd(d)>=r.from;i++){dts.unshift(ymd(d));d.setDate(d.getDate()-1)}}
  if(dts.length<2)return null;
  const pdays=pr?days(pr):0,pe0=pr?sum(pick(['expense'],pr,false)):0;
  const rows=dts.map(d=>{const rr={from:r.from,to:d},ti=sum(pick(['income'],rr)),te=sum(pick(['expense'],rr,false)),pe=pdays>0?pe0*days(rr)/pdays:0,s=score(rr,pr,ti,te,pe);
   const dd={from:d,to:d},di=sum(pick(['income'],dd)),de=sum(pick(['expense'],dd,false)),dp=ALL.filter(o=>o.type==='debtPayment'&&inR(o,dd)).reduce((t,o)=>t+(Number(o.amount)||0),0);
   return {d,total:s.total,parts:s.parts,di,de,dp}});
  const fm=d=>d.slice(8)+'.'+d.slice(5,7),sg2=v=>(v>0?'+':v<0?'−':'')+Math.abs(v);
  const changes=[];
  for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i],dl=b.total-a.total;if(!dl)continue;
   const ch=[];b.parts.forEach(p=>{const q=a.parts.find(x=>x.k===p.k),pv=q?q.v:null;if(pv===null){ch.push({w:p.share,n:p.n,txt:p.n+': показатель появился ('+p.v+'/100). '+p.t});return}const dv=p.v-pv;if(dv)ch.push({w:Math.abs(dv)*p.share,n:p.n,txt:p.n+': '+pv+' → '+p.v+'. '+p.t+(p.k==='exp'&&dv>0&&!b.de?' День без трат: норма за период растёт, а расходы нет.':'')})});
   a.parts.forEach(q=>{if(!b.parts.find(x=>x.k===q.k))ch.push({w:q.v*q.share,n:q.n,txt:q.n+': показатель вышел из оценки, так как данных больше нет.'})});
   ch.sort((x,y)=>y.w-x.w);
   const ev=[];if(b.di>0)ev.push('доход '+rub(b.di));if(b.de>0)ev.push('расходы '+rub(b.de));if(b.dp>0)ev.push('платёж по долгам '+rub(b.dp));
   changes.push({d:b.d,lab:fm(b.d),from:a.total,to:b.total,dl,ev:ev.length?ev.join(', '):'операций за день не было',why:ch.slice(0,3).map(x=>x.txt)})}
  return {rows:rows.map(x=>({d:x.d,lab:fm(x.d),v:x.total})),changes:changes.reverse(),limited:r.from<dts[0]}}
 const grade=s=>s>=80?['Отлично','#37b6f5']:s>=60?['Хорошо','#5fc8f5']:s>=40?['Есть над чем поработать','#ffa88f']:['Нужно внимание','#FC734D'];
 /* ---------- SUMMARY ---------- */
 function secSum(r,pr){
  const inc=pick(['income'],r),exp=pick(['expense'],r,false),pinc=pr?pick(['income'],pr):[],pexp=pr?pick(['expense'],pr,false):[];
  const ti=sum(inc),te=sum(exp),net=ti-te,pi=pr?sum(pinc):null,pe=pr?sum(pexp):null,pnet=pr?pi-pe:null;
  const st=streaks(),dTot=days(r);let dWith=0;{let d=new Date(r.from+'T12:00:00');for(let i=0;i<dTot;i++){if(st.has.has(ymd(d)))dWith++;d.setDate(d.getDate()+1)}}
  if(!inc.length&&!exp.length)return '<div class="an3-card"><div class="an3-empty">Нет данных за выбранный период. Вносите доходы и расходы — аналитика начнёт вас вести.</div></div>';
  const sc=score(r,pr,ti,te,pe||0),g=grade(sc.total),circ=2*Math.PI*44;
  window.__scoreTrend=null;{const sp=window.__scoreParts;try{window.__scoreTrend=scoreTrend(r,pr)}catch(e){}window.__scoreParts=sp}
  const ins=[];
  /* insights */
  if(pr&&pe>0&&te>pe*1.1){const gc=groupsOf(exp,o=>o.categoryName),gp=groupsOf(pexp,o=>o.categoryName);let best=null;gc.forEach((v,k)=>{const d=v-(gp.get(k)||0);if(!best||d>best.d)best={k,d,v,p:gp.get(k)||0}});if(best&&best.d>0)ins.push({t:'bad',h:'Расходы выросли на '+rub(te-pe),s:'Главный источник роста — «'+best.k+'»: '+sg(best.d)+(best.p>0?' ('+(best.d>=best.p?'+':'+')+Math.round(best.d/best.p*100)+'%)':'')+'. Начните с неё.',a:{type:'expense',period:hp(),cat:best.k}})}
  if(ti>0&&net<0)ins.push({t:'bad',h:'Период в минусе: −'+fmt(-net),s:'Расходы превышают доходы. Сократите траты или увеличьте приток — иначе уйдёте в запас.',a:{type:'expense',period:hp()}});
  else if(ti>0&&sc.sr<0.2){const need=Math.max(0,ti*0.2-net);ins.push({t:'warn',h:'Норма сбережений '+Math.round(sc.sr*100)+'% — цель 20%',s:'Чтобы дойти до цели, нужно сэкономить ещё '+rub(need)+'.',a:{type:'expense',period:hp()}})}
  else if(ti>0)ins.push({t:'good',h:'Норма сбережений '+Math.round(sc.sr*100)+'% — цель выполнена',s:'Вы откладываете больше пятой части дохода. Это сильный результат.'});
  if(period==='month'&&mo===0&&te>0){const n=new Date(),el=n.getDate(),tot=lastDay(n.getFullYear(),n.getMonth()),fc=te/el*tot;ins.push({t:fc>ti&&ti>0?'warn':'info',h:'Прогноз расходов на месяц: '+rub(fc),s:'При текущем темпе ('+rub(te/el)+' в день)'+(ti>0?(fc>ti?' расходы превысят доходы этого месяца.':' вы укладываетесь в доход месяца.'):'.')})}
  if(pr&&pe>0&&te<pe*0.95)ins.push({t:'good',h:'Расходы ниже прошлого периода на '+rub(pe-te),s:'Так держать — вы тратите меньше, чем раньше.'});
  if(te>0){const gc=groupsOf(exp,o=>o.categoryName);let tk='',tv=0;gc.forEach((v,k)=>{if(v>tv){tv=v;tk=k}});if(tv/te>0.4)ins.push({t:'info',h:'«'+tk+'» — '+Math.round(tv/te*100)+'% всех расходов',s:'Одна категория занимает почти половину трат. Здесь самый большой потенциал экономии.',a:{type:'expense',period:hp(),cat:tk}})}
  budIns(r,pr).reverse().forEach(x=>ins.unshift(x));
  const top=ins.slice(0,4);
  const first=top[0];
  const hero=sumHero(r,pr,ti,te,pi,pe);
  let h='<div class="an3-card an3-score" data-scinfo="1" role="button" tabindex="0"><div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="bg"/><circle cx="50" cy="50" r="44" class="fg" stroke="'+g[1]+'" stroke-dasharray="'+(circ*sc.total/100).toFixed(1)+' '+circ.toFixed(1)+'" transform="rotate(-90 50 50)"/></svg><div class="rt"><b>'+sc.total+'</b><small>из 100</small></div></div>'
   +'<div class="sc-r"><small>ОЦЕНКА ПЕРИОДА <u class="sc-i">ⓘ</u></small><b style="color:'+g[1]+'">'+g[0]+'</b>'
   +sc.parts.map(x=>'<div class="sc-l"><span>'+x.n+'</span><i style="--w:'+x.v+'%"></i><em>'+x.v+'</em></div>').join('')+'</div></div>';
  h+=hero;
  h+=actionsCards(crossActions(r,pr,ins));
  h+='<div class="an3-kg">'+''
   +kpi('Итог периода',(net<0?'−':'+')+fmt(Math.abs(net)),dl(net,pnet,true))+kpi('Норма сбережений',ti>0?Math.round(sc.sr*100)+'%':'—','<em class="an3-d">цель 20%</em>')+'</div>';
  h+='<div class="an3-card an3-bd-foot"><button type="button" class="an3-btn ghost" data-rpshare="1">Поделиться итогами периода</button></div>';
  return h}
/* ---------- INCOME ---------- */
 const WD=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],wdOf=d=>(new Date(d+'T12:00:00').getDay()+6)%7;
 function incGoalModal(){return modalShell('an3Inc','<small>ЦЕЛЬ ПО ДОХОДУ</small><h3>Сколько хотите зарабатывать в месяц</h3><label>Сумма в месяц, ₽<input id="iGoal" type="number" inputmode="numeric" min="0" step="1000" placeholder="0"></label><div class="ac"><button type="button" class="an3-btn" data-a="save">Сохранить</button><button type="button" class="an3-btn ghost" data-a="del">Убрать цель</button><button type="button" class="an3-btn ghost" data-a="x">Отмена</button></div>',(e,m)=>{const a=e.target.dataset.a;if(!a)return;if(a==='x'){m.hidden=true;return}an().incomeGoal=a==='del'?0:Math.max(0,Math.round(Number($('iGoal').value)||0));persist();m.hidden=true;window.renderAnalytics();showToast(a==='del'?'Цель убрана':'Цель сохранена')})}
 function openIncGoal(){const m=incGoalModal();$('iGoal').value=an().incomeGoal||'';m.hidden=false;setTimeout(()=>$('iGoal').focus(),50)}
 function avg30Card(k){const A=window.__avg30();return '<div class="an3-card">'+secHead('Последние 30 дней','как на главной')+'<div class="an3-kg">'+(k==='exp'?kpi('Расход в день',rub(A.exp),'<em class="an3-d">всего '+rub(A.te)+' за 30 дней</em>')+kpi('Дней с расходами',A.ed+' из 30','')
  :kpi('Заработок за рабочий день',rub(A.inc),'<em class="an3-d">всего '+rub(A.ti)+' за 30 дней</em>')+kpi('Рабочих дней',A.wd+' из 30',''))+'</div></div>'}
const smPl=n=>n%10===1&&n%100!==11?'смена':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'смены':'смен';
 const dPl=n=>n%10===1&&n%100!==11?'доход':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'дохода':'доходов';
 const incomeTagsOf=(o,inc,rec)=>{if(o&&o.manualIncome){const t=Array.isArray(o.tags)?o.tags.map(x=>String(x||'').trim()).filter(Boolean):[];return t.length?t:null}const t=(o.simpleIncome?inc:rec).get(String(o.recordId))||[];return t.length?t:null};
 const incomeOpKey=o=>o&&o.manualIncome?String(o.manualKey||''):((o.simpleIncome?'inc:':'rec:')+String(o.recordId));
 const shiftIncomeKeys=sh=>{
  const keys=[];
  const add=k=>{if(k&&keys.indexOf(String(k))<0)keys.push(String(k))};
  ((sh&&sh.incomes)||[]).forEach(add);
  const addRef=ref=>{
   if(!ref)return;
   if(ref.type==='manual')add('manual:'+String(ref.ym||'')+':'+String(ref.itemId||''));
   else if(ref.type==='app'&&ref.key)add(String(ref.key));
  };
  const ref=sh&&sh.incomeRef;
  addRef(ref);
  ((sh&&sh.bonusRefs)||[]).forEach(addRef);
  return keys;
 };
 function peopleAgg(r,filt){
   const inc=new Map((state.incomes||[]).map(x=>[String(x.id),x.tags||[]])),rec=new Map((state.records||[]).map(x=>[String(x.id),x.tags||[]]));
   const tg=o=>incomeTagsOf(o,inc,rec);
   const base=ALL.filter(o=>o.type==='income'&&(!filt||(accOk(o)&&(cat==='all'||(o.title||'Доход')===cat))));
   const byKey=new Map(base.map(o=>[incomeOpKey(o),o]));
   const SA=window.__shf,m=new Map(),linked=new Set();
   const get=n=>{let e=m.get(n);if(!e){e={n,s:0,c:0,x:0,xs:0,d:new Set()};m.set(n,e)}return e};
   if(SA){
    SA.list().forEach(sh=>shiftIncomeKeys(sh).forEach(k=>linked.add(k)));
    SA.inRange(r.from,r.to).forEach(sh=>{
     const ops=shiftIncomeKeys(sh).map(k=>byKey.get(k)).filter(Boolean);if(!ops.length)return;
     const pay=ops.reduce((a,o)=>a+o.amount,0),tags=[];
     ops.forEach(o=>(tg(o)||[]).forEach(t=>{if(tags.indexOf(t)<0)tags.push(t)}));
     (tags.length?tags:['Без тега']).forEach(n=>{const e=get(n);e.s+=pay;e.c++;e.d.add(sh.date)})})}
   base.forEach(o=>{if(!inR(o,r)||linked.has(incomeOpKey(o)))return;
    (tg(o)||['Без тега']).forEach(n=>{const e=get(n);e.s+=o.amount;e.x++;e.xs+=o.amount;e.d.add(o.date)})});
   return [...m.values()]}
 function peopleCard(r,pr){
  const inc=new Map((state.incomes||[]).map(x=>[String(x.id),x.tags||[]])),rec=new Map((state.records||[]).map(x=>[String(x.id),x.tags||[]]));
  const tg=o=>incomeTagsOf(o,inc,rec);
  const base=ALL.filter(o=>o.type==='income'&&accOk(o)&&(cat==='all'||(o.title||'Доход')===cat));
  const agg=l=>{const m=new Map();l.forEach(o=>{const t=tg(o)||['Без тега'];t.forEach(n=>{const e=m.get(n)||{n,s:0,c:0,d:new Set()};e.s+=o.amount;e.c++;e.d.add(o.date);m.set(n,e)})});return m};
  const list=peopleAgg(r,true).sort((a,b)=>(a.n==='Без тега')-(b.n==='Без тега')||b.s-a.s);
  const real=list.filter(e=>e.n!=='Без тега');
  if(!real.length)return '<div class="an3-card">'+secHead('С кем работал','по тегам дохода')+'<div class="an3-empty">За период нет доходов с тегами. Добавьте тег (например, имя) при внесении дохода.</div></div>';
  const tot=list.reduce((a,e)=>a+e.s,0),mx=Math.max(...real.map(e=>e.s)),nt=list.find(e=>e.n==='Без тега');
  let h='<div class="an3-card">'+secHead('С кем работал','за период, по тегам')+real.map(e=>'<div class="ppl-r"><div class="ppl-t"><b>#'+esc(e.n)+'</b><em>'+rub(e.s)+'</em></div><i style="--w:'+(e.s/mx*100).toFixed(0)+'%"></i><small>'+e.c+' '+smPl(e.c)+' · '+e.d.size+' дн. · в среднем '+(e.c?rub(e.s/e.c):'—')+' за смену · '+Math.round(e.s/Math.max(1,tot)*100)+'% дохода'+(e.x?' · <span title="Доход с этим тегом не привязан ни к одной смене: например, услуга или смена без отметки">'+e.x+' '+dPl(e.x)+' вне смен · '+rub(e.xs)+'</span>':'')+'</small></div>').join('')+(nt?'<div class="an3-note">Без имени (без тега): '+rub(nt.s)+' · '+Math.round(nt.s/Math.max(1,tot)*100)+'% дохода. Это кэшбэк, бонусы, находки и другие доходы без тега. Они входят в общий доход.</div>':'')+'<div class="an3-note">Если у дохода несколько тегов, он учитывается у каждого.</div></div>';
  /* last 6 months */
  const end=new Date(r.to+'T12:00:00'),ms=[];for(let i=5;i>=0;i--){const d=new Date(end.getFullYear(),end.getMonth()-i,1);ms.push(d.getFullYear()+'-'+pad(d.getMonth()+1))}
  const per=ms.map(ym=>({ym,m:agg(base.filter(o=>o.date.slice(0,7)===ym))}));
  const names=[...new Set(per.flatMap(x=>[...x.m.keys()]))].filter(n=>n!=='Без тега');
  names.sort((a,b)=>per.reduce((t,x)=>t+((x.m.get(b)||{}).s||0),0)-per.reduce((t,x)=>t+((x.m.get(a)||{}).s||0),0));
  const MS3=['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
  const top=names.slice(0,6);
  h+='<div class="an3-card">'+secHead('По месяцам','сумма и число раз')+'<div class="ppl-w"><table class="ppl-t2"><thead><tr><th></th>'+top.map(n=>'<th>#'+esc(n)+'</th>').join('')+'</tr></thead><tbody>'+per.slice().reverse().map(x=>'<tr><td>'+MS3[Number(x.ym.slice(5))-1]+' '+x.ym.slice(2,4)+'</td>'+top.map(n=>{const e=x.m.get(n);return '<td>'+(e?'<b>'+kfmt(e.s)+'</b><small>'+e.c+' р.</small>':'<span>—</span>')+'</td>'}).join('')+'</tr>').join('')+'</tbody></table></div></div>';
  /* insights */
  const ins=[],bySum=real.slice(),byCnt=real.slice().sort((a,b)=>b.c-a.c),byAvg=real.filter(e=>e.c>=2).sort((a,b)=>b.s/b.c-a.s/a.c);
  if(real.length){ins.push({t:'info',h:'Больше всего заработано с «'+bySum[0].n+'»',s:rub(bySum[0].s)+' · '+bySum[0].c+' '+smPl(bySum[0].c)+'.'});
   if(byCnt[0].n!==bySum[0].n)ins.push({t:'info',h:'Чаще всего работали с «'+byCnt[0].n+'»',s:byCnt[0].c+' '+smPl(byCnt[0].c)+', но суммарно меньше, чем с «'+bySum[0].n+'».'});
   if(byAvg.length>1)ins.push({t:'good',h:'Выгоднее за раз: «'+byAvg[0].n+'»',s:'В среднем '+rub(byAvg[0].s/byAvg[0].c)+' за смену; у «'+byAvg[byAvg.length-1].n+'» — '+rub(byAvg[byAvg.length-1].s/byAvg[byAvg.length-1].c)+'.'});
   if(tot>0&&bySum[0].s/tot>.6&&real.length>1)ins.push({t:'warn',h:'«'+bySum[0].n+'» даёт '+Math.round(bySum[0].s/tot*100)+'% дохода',s:'Если он исчезнет, доход сильно просядет, держите запасных партнёров.'})}
  h+='<div class="an3-card">'+secHead('Что показывают цифры')+ins.map(i=>'<div class="an3-ins '+i.t+'"><i></i><div><b>'+esc(i.h)+'</b><small>'+esc(i.s)+'</small></div></div>').join('')+'</div>';
  return h}
 function secInc(r,pr){
  const src=o=>o.title||'Доход',f=rg=>ALL.filter(o=>o.type==='income'&&inR(o,rg)&&accOk(o)&&(cat==='all'||src(o)===cat));
  const cur=f(r),prev=pr?f(pr):[],ti=sum(cur),pi=pr?sum(prev):null,T=ST();
  const dset=l=>[...new Set(l.map(o=>o.date))].sort(),cds=dset(cur),pds=dset(prev),cd=window.__wdSet?window.__wdSet(cur).size:cds.length,pd=pr?(window.__wdSet?window.__wdSet(prev).size:pds.length):null,dn=days(r);
  const av=cd?ti/cd:0,pav=pr?(pd?pi/pd:0):null;
  const gaps=(ds,rg)=>{if(!ds.length)return days(rg);const t=x=>Math.round(new Date(x+'T12:00:00')/864e5);let m=t(ds[0])-t(rg.from);for(let i=1;i<ds.length;i++)m=Math.max(m,t(ds[i])-t(ds[i-1])-1);m=Math.max(m,t(rg.to)-t(ds[ds.length-1]));return m};
  const gap=gaps(cds,r),pgap=pr?gaps(pds,pr):null;
  const byDay=new Map();cur.forEach(o=>byDay.set(o.date,(byDay.get(o.date)||0)+o.amount));
  let bestD='',bestV=0;byDay.forEach((v,k)=>{if(v>bestV){bestV=v;bestD=k}});
  const live=liveM(),el=days(r),dim=period==='month'?lastDay(r.vd.getFullYear(),r.vd.getMonth()):0,mult=monthsIn(r);
  const goal=(an().incomeGoal||0)*mult,showPlan=goal>0&&cat==='all'&&acc==='all';
  /* stability over last 6 months */
  const ms=[];{const e=new Date(r.to+'T12:00:00');for(let i=5;i>=0;i--){const d=new Date(e.getFullYear(),e.getMonth()-i,1),ym=d.getFullYear()+'-'+pad(d.getMonth()+1);ms.push(ALL.filter(o=>o.type==='income'&&o.date.slice(0,7)===ym&&accOk(o)&&(cat==='all'||src(o)===cat)).reduce((a,o)=>a+o.amount,0))}}
  const first=ALL.reduce((a,o)=>!a||o.date<a?o.date:a,''),fm=first?Math.max(0,5-Math.max(0,((new Date(r.to+'T12:00:00').getFullYear()-Number(first.slice(0,4)))*12+new Date(r.to+'T12:00:00').getMonth()-(Number(first.slice(5,7))-1)))):0;
  const mv=ms.slice(fm,live?5:6).length>=2?ms.slice(fm,live?5:6):ms.slice(fm),mean=mv.reduce((a,b)=>a+b,0)/Math.max(1,mv.length),sd=Math.sqrt(mv.reduce((a,b)=>a+(b-mean)*(b-mean),0)/Math.max(1,mv.length)),cv=mean>0?sd/mean:null;
  const stab=cv===null?'—':cv<.25?'Высокая':cv<.5?'Средняя':'Низкая';
  /* hero */
  const tone=showPlan?(ti>=goal?'good':(live&&ti/el*dim<goal*.8?'warn':'good')):'good';
  let plan='';
  if(showPlan){const pct=Math.round(ti/goal*100),left=goal-ti,ld=live?Math.max(1,dim-el):0;
   plan='<div class="bar"><i class="fill" style="width:'+Math.min(100,pct)+'%"></i>'+(live?'<u style="left:'+(el/dim*100).toFixed(1)+'%"></u>':'')+'</div><div class="row">цель '+rub(goal)+' · выполнено '+pct+'%</div><p>'+(left<=0?'Цель по доходу выполнена 🎉':(live?'Осталось <b>'+rub(left)+'</b>: нужно в среднем '+rub(left/ld)+' в день до конца месяца.':'До цели не хватило '+rub(left)+'.'))+'</p>'}
  let h='<div class="an3-card an3-bhero '+tone+'"><small>ДОХОД ЗА ПЕРИОД'+(cat!=='all'?' · '+esc(cat).toUpperCase():'')+'</small><b>'+rub(ti)+'</b><p>К прошлому периоду: '+dl(ti,pi,true)+'</p>'+plan+(cat==='all'&&acc==='all'?'<button type="button" class="an3-btn ghost" id="an3IncGoal">'+(goal>0?'Изменить цель по доходу':'Поставить цель по доходу')+'</button>':'')+'</div>';
  h+='<div class="an3-kg">'+kpi('Дней с доходом',cd+' из '+dn,dl(cd,pd,true,true))+kpi('За день с доходом',rub(av),dl(av,pav,true))+kpi('Лучший день',bestV?rub(bestV):'—','<em class="an3-d">'+(bestD?bestD.split('-').reverse().slice(0,2).join('.'):'нет данных')+'</em>',bestD?{type:'income',period:'all',date:bestD}:null)+kpi('Пауза без дохода',gap+' дн.',dl(gap,pgap,false,true))+kpi('Операций',String(cur.length),dl(cur.length,pr?prev.length:null,true,true))+kpi('Стабильность',stab,'<em class="an3-d">'+(cv===null?'мало данных':'разброс по месяцам '+Math.round(cv*100)+'%')+'</em>')+'</div>';
  h+=avg30Card('inc');
  const bk=buckets(r),vals=bk.map(b=>sum(cur.filter(o=>o.date>=b.from&&o.date<=b.to)));
  h+='<div class="an3-card">'+secHead('Динамика',period==='month'?'по дням':'по месяцам')+(ti>0?chart(bk,Object.assign([{cls:'inc',vals}],{type:'income'})):'<div class="an3-empty">Нет доходов за период.</div>')+'</div>';
  if(period==='month'){
   const y=r.vd.getFullYear(),m=r.vd.getMonth(),off=(new Date(y,m,1).getDay()+6)%7,mx=Math.max(1,...byDay.values());
   let cells=WD.map(d=>'<i class="h">'+d+'</i>').join('')+'<i></i>'.repeat(off);
   for(let d=1;d<=dim;d++){const ds=y+'-'+pad(m+1)+'-'+pad(d),v=byDay.get(ds)||0,fut=ds>T;cells+='<button type="button" class="c an3-tap'+(fut?' fut':'')+(v?' on':'')+'"'+tap({type:'income',period:'all',date:ds})+' style="--a:'+(v/mx).toFixed(2)+'"><b>'+d+'</b>'+(v?'<small>'+kfmt(v)+'</small>':'')+'</button>'}
   h+='<div class="an3-card">'+secHead('Календарь доходов','нажмите день — операции')+'<div class="an3-cal">'+cells+'</div><div class="an3-note">Чем ярче день, тем больше заработано. Пустые дни — без дохода.</div></div>'}
  /* sources */
  const gc=groupsOf(cur,src),names=[...gc.keys()].sort((a,b)=>gc.get(b)-gc.get(a));
  if(names.length>1){const top=names.slice(0,5),rest=ti-top.reduce((a,k)=>a+gc.get(k),0);
   h+='<div class="an3-card">'+secHead('Структура источников')+'<div class="an3-stack">'+top.map((k,i)=>'<i style="flex:'+gc.get(k)+';background:'+PAL[i]+'"></i>').join('')+(rest>0?'<i style="flex:'+rest+';background:'+PAL[7]+'"></i>':'')+'</div><div class="an3-lg">'+top.map((k,i)=>'<span><i style="background:'+PAL[i]+'"></i>'+esc(k)+' '+Math.round(gc.get(k)/ti*100)+'%</span>').join('')+(rest>0?'<span><i style="background:'+PAL[7]+'"></i>Прочее '+Math.round(rest/ti*100)+'%</span>':'')+'</div></div>'}
  h+='<div class="an3-card">'+secHead('Источники','нажмите — операции')+catTable(cur,prev,!!pr,'income',true,true)+'</div>';
  h+=peopleCard(r,pr);
  if(period!=='month'){const mb=bk.map(b=>({...b,v:sum(cur.filter(o=>o.date>=b.from&&o.date<=b.to))}));
   h+='<div class="an3-card">'+secHead('По месяцам','изменение к предыдущему месяцу')+'<div class="an3-tbl"><div class="th"><span>Месяц</span><span>Доход</span><span>Δ ₽</span><span>Δ %</span></div>'+mb.slice().reverse().map((b,i,arr)=>{const p=i<arr.length-1?arr[i+1].v:null;return '<div class="tr an3-tap"'+tap({type:'income',period:b.period})+'><span class="nm"><b>'+MS[b.m]+(b.yy?' '+String(b.yy).slice(2):'')+'</b></span><span class="am">'+rub(b.v)+'</span><span>'+dAbs(b.v,p,true)+'</span><span>'+dPct(b.v,p,true)+'</span></div>'}).join('')+'</div></div>'}
  const big=cur.slice().sort((a,b)=>b.amount-a.amount).slice(0,3);
  if(big.length)h+='<div class="an3-card">'+secHead('Крупнейшие поступления')+big.map(o=>'<div class="an3-op an3-tap"'+tap({type:'income',period:'all',date:o.date})+'><span><b>'+esc(o.title)+'</b><small>'+o.date.split('-').reverse().join('.')+'</small></span><em class="pos">+'+fmt(o.amount)+'</em></div>').join('')+'</div>';
  return h}
  /* ---------- EXPENSE ---------- */
 const PAL=['#0297de','#FC734D','#5fc8f5','#ffa88f','#2a6fb8','#c4472a','#a9c4e6','#8a98ad'];
 function secExp(r,pr){
  const cur=pick(['expense'],r,true),prev=pr?pick(['expense'],pr,true):[],te=sum(cur),pe=pr?sum(prev):null,dn=days(r);
  const purchases=cur.filter(o=>!o.refund&&o.amount>0),prevPurch=prev.filter(o=>!o.refund&&o.amount>0);
  const bk=buckets(r),vals=bk.map(b=>sum(cur.filter(o=>o.date>=b.from&&o.date<=b.to)));
  let h='<div class="an3-kg">'+kpi('Всего',rub(te),dl(te,pe,false),{type:'expense',period:hp(),cat:cat==='all'?'':cat})+kpi('В день в среднем',rub(te/dn),dl(te/dn,pr?pe/Math.max(1,days(pr)):null,false))+kpi('Операций',String(purchases.length),dl(purchases.length,pr?prevPurch.length:null,false,true))+kpi('Средний чек',rub(purchases.length?te/purchases.length:0),dl(purchases.length?te/purchases.length:0,pr&&prevPurch.length?pe/prevPurch.length:null,false))+'</div>';
  h+='<div class="an3-card">'+secHead('Динамика',period==='month'?'по дням':'по месяцам')+(purchases.length||te>0?chart(bk,Object.assign([{cls:'exp',vals}],{type:'expense'})):'<div class="an3-empty">Нет расходов за период.</div>')+'</div>';
  h+=avg30Card('exp');
  const gc=groupsOf(cur,o=>o.categoryName),names=[...gc.keys()].filter(k=>gc.get(k)>0).sort((a,b)=>gc.get(b)-gc.get(a));
  if(names.length){const top=names.slice(0,5),rest=te-top.reduce((a,k)=>a+gc.get(k),0);
   h+='<div class="an3-card">'+secHead('Структура расходов')+'<div class="an3-stack">'+top.map((k,i)=>'<i style="flex:'+gc.get(k)+';background:'+PAL[i]+'"></i>').join('')+(rest>0?'<i style="flex:'+rest+';background:'+PAL[7]+'"></i>':'')+'</div><div class="an3-lg">'+top.map((k,i)=>'<span><i style="background:'+PAL[i]+'"></i>'+esc(k)+' '+Math.round(te>0?gc.get(k)/te*100:0)+'%</span>').join('')+(rest>0?'<span><i style="background:'+PAL[7]+'"></i>Прочее '+Math.round(te>0?rest/te*100:0)+'%</span>':'')+'</div></div>'}
  h+='<div class="an3-card">'+secHead('Категории','нажмите — операции')+catTable(cur,prev,!!pr,'expense',false,false)+'</div>';
  const big=purchases.slice().sort((a,b)=>b.amount-a.amount).slice(0,3);
  if(big.length)h+='<div class="an3-card">'+secHead('Крупные покупки')+big.map(o=>'<div class="an3-op an3-tap"'+tap({type:'expense',period:'all',cat:o.categoryName,date:o.date})+'><span><b>'+esc(o.categoryName)+'</b><small>'+o.date.split('-').reverse().join('.')+(o.detail?' · '+esc(String(o.detail).split(' · ').slice(1).join(' · ')||String(o.detail).split(' · ')[0]):'')+'</small></span><em class="neg">−'+fmt(o.amount)+'</em></div>').join('')+'</div>';
  return h}
 /* ---------- CASH FLOW ---------- */
 function secCf(r,pr){
  const ci=pick(T_IN,r),co=pick(T_OUT,r),pci=pr?pick(T_IN,pr):[],pco=pr?pick(T_OUT,pr):[],tin=sum(ci),tout=sum(co),net=tin-tout,pin=pr?sum(pci):null,pout=pr?sum(pco):null;
  const now=parseFloat(String(($('accountsPageTotal')||{}).textContent||'').replace(/[−–]/g,'-').replace(/[^\d.-]/g,''));
  const flat=ALL.filter(o=>T_IN.includes(o.type)||T_OUT.includes(o.type)),sgn=o=>T_IN.includes(o.type)?o.amount:-o.amount;
  const balAt=e=>isFinite(now)?now-flat.filter(o=>o.date>e).reduce((a,o)=>a+sgn(o),0):null;
  const useBal=acc==='all'&&isFinite(now);
  const bk=buckets(r).map(b=>({...b,i:sum(ci.filter(o=>o.date>=b.from&&o.date<=b.to)),o:sum(co.filter(o=>o.date>=b.from&&o.date<=b.to))}));
  const endBal=useBal?balAt(r.to):null,startBal=useBal?balAt(ymd(new Date(new Date(r.from+'T12:00:00').getTime()-864e5))):null;
  let h='<div class="an3-kg">'+kpi('Поступления',rub(tin),dl(tin,pin,true))+kpi('Списания',rub(tout),dl(tout,pout,false))+kpi('Итог периода',(net<0?'−':'+')+fmt(Math.abs(net)),dl(net,pr?pin-pout:null,true))+kpi('Остаток на конец',useBal?'≈ '+rub(endBal):'—',useBal&&startBal!==null?'<em class="an3-d">на начало ≈ '+rub(startBal)+'</em>':'<em class="an3-d">выберите «Все счета»</em>')+'</div>';
  h+='<div class="an3-card">'+secHead('Поступления и списания',period==='month'?'по дням':'по месяцам')+((tin+tout)>0?chart(bk,Object.assign([{cls:'inc',vals:bk.map(b=>b.i)},{cls:'exp',vals:bk.map(b=>b.o)}],{type:''})):'<div class="an3-empty">Нет движений за период.</div>')+'<div class="an3-lg"><span><i style="background:#0297de"></i>Поступления</span><span><i style="background:#FC734D"></i>Списания</span></div></div>';
  const rows=bk.slice().reverse().filter(b=>b.i||b.o);
  if(rows.length)h+='<div class="an3-card">'+secHead('По '+(period==='month'?'дням':'месяцам'),useBal?'остаток ≈ расчётный':'')+'<div class="an3-tbl cf"><div class="th"><span>'+(period==='month'?'День':'Месяц')+'</span><span>Пост.</span><span>Спис.</span><span>Итог</span>'+(useBal?'<span>Остаток</span>':'')+'</div>'+rows.map(b=>{const nn=b.i-b.o;return '<div class="tr an3-tap'+(useBal?' b5':'')+'"'+tap(b.date?{period:'all',date:b.date}:{period:b.period})+'><span class="nm"><b>'+(b.date?Number(b.date.slice(8))+' '+MG[Number(b.date.slice(5,7))-1]:MS[b.m]+(b.yy?' '+String(b.yy).slice(2):''))+'</b></span><span class="pos">'+kfmt(b.i)+'</span><span class="'+(b.o<0?'pos':'neg')+'">'+(b.o<0?'+':'')+kfmt(b.o)+'</span><span class="'+(nn<0?'neg':'pos')+'">'+(nn<0?'−':'+')+kfmt(nn)+'</span>'+(useBal?'<span>'+kfmt(balAt(b.to))+'</span>':'')+'</div>'}).join('')+'</div></div>';
  return h}

 /* ---------- BUDGET ---------- */
 const budItems=()=>{window.fmBudgetMigrate();return (state.expenseCategories||[]).filter(c=>c.active!==false).map(c=>({id:c.id,name:c.name}))};
 const limOf=id=>Math.max(0,Number((state.monthlyBudget||{})[id])||0);
 const monthsIn=r=>(Number(r.to.slice(0,4))-Number(r.from.slice(0,4)))*12+Number(r.to.slice(5,7))-Number(r.from.slice(5,7))+1;
 const liveM=()=>period==='month'&&mo===0;
 function budRows(r,pr){
  const mult=monthsIn(r),cur=pick(['expense'],r,false),prev=pr?pick(['expense'],pr,false):[];
  const gc=groupsOf(cur,o=>o.categoryName),gp=groupsOf(prev,o=>o.categoryName),items=budItems(),names=new Set(items.map(i=>i.name));
  const rows=items.map(i=>({id:i.id,name:i.name,lim:limOf(i.id)*mult,fact:gc.get(i.name)||0,prev:pr?(gp.get(i.name)||0):null}));
  [...gc.keys()].filter(k=>!names.has(k)).forEach(k=>rows.push({id:'',name:k,lim:0,fact:gc.get(k),prev:pr?(gp.get(k)||0):null}));
  return {mult,rows}}
 function rowState(x,el,tot){if(x.lim<=0)return 'none';if(x.fact>x.lim)return 'over';const fc=tot?x.fact/Math.max(1,el)*tot:x.fact;return (fc>x.lim||x.fact>=x.lim*.8)?'warn':'ok'}
 function budIns(r,pr){
  if(!budItems().some(i=>limOf(i.id)>0))return [];
  const B=budRows(r,pr),live=liveM(),el=days(r),tot=live?lastDay(r.vd.getFullYear(),r.vd.getMonth()):0,out=[];
  const over=B.rows.filter(x=>x.lim>0&&x.fact>x.lim).sort((a,b)=>(b.fact-b.lim)-(a.fact-a.lim));
  over.slice(0,2).forEach(x=>out.push({t:'bad',h:'Превышен лимит «'+x.name+'» на '+rub(x.fact-x.lim),s:'Лимит '+rub(x.lim)+', потрачено '+rub(x.fact)+' ('+Math.round(x.fact/x.lim*100)+'%). Остановите траты в этой категории.',a:{type:'expense',period:hp(),cat:x.name}}));
  if(live)B.rows.filter(x=>x.lim>0&&x.fact<=x.lim&&x.fact/Math.max(1,el)*tot>x.lim).sort((a,b)=>b.fact/b.lim-a.fact/a.lim).slice(0,2).forEach(x=>{const left=Math.max(1,tot-el);out.push({t:'warn',h:'«'+x.name+'» идёт к превышению',s:'При текущем темпе выйдете на '+rub(x.fact/el*tot)+' при лимите '+rub(x.lim)+'. Чтобы уложиться, тратьте не больше '+rub((x.lim-x.fact)/left)+' в день.',a:{type:'expense',period:hp(),cat:x.name}})});
  return out}
 function secBud(r,pr){
  const B=budRows(r,pr),rows=B.rows,limited=rows.filter(x=>x.lim>0),lim=limited.reduce((a,x)=>a+x.lim,0);
  if(!lim)return '<div class="an3-card an3-bd-empty"><b>Задайте лимиты — и аналитика начнёт вас вести</b><p>Лимит на месяц по каждой категории показывает, сколько можно потратить, сколько осталось и когда вы идёте к превышению.</p><button type="button" class="an3-btn" id="an3Auto">Предложить лимиты по моим тратам</button><small>Лимиты можно менять и в Настройках → Месячный бюджет — это одни и те же данные.</small></div>'+(rows.some(x=>x.fact>0)?'<div class="an3-card">'+secHead('Категории без лимита','нажмите — задать')+bdTable(rows,B.mult,r,false)+'</div>':'');
  const live=liveM(),el=days(r),dim=period==='month'?lastDay(r.vd.getFullYear(),r.vd.getMonth()):0,tot=live?dim:0;
  const lf=limited.reduce((a,x)=>a+x.fact,0),pl=pr?limited.reduce((a,x)=>a+(x.prev||0),0):null,left=lim-lf,pct=Math.round(lf/lim*100);
  const fc=live?lf/Math.max(1,el)*dim:null,leftDays=live?Math.max(1,dim-el):0;
  const tone=left<0?'bad':(fc&&fc>lim)||pct>=80?'warn':'good';
  let h='<div class="an3-card an3-bhero '+tone+'"><small>'+(left<0?'ПЕРЕРАСХОД':'ОСТАЛОСЬ В БЮДЖЕТЕ')+'</small><b>'+rub(Math.abs(left))+'</b>'
   +'<div class="bar"><i class="fill" style="width:'+Math.min(100,pct)+'%"></i>'+(live?'<u style="left:'+(el/dim*100).toFixed(1)+'%" title="где вы должны быть по дням"></u>':'')+'</div>'
   +'<div class="row"><span>потрачено '+pct+'% · '+rub(lf)+' из '+rub(lim)+'</span></div>'
   +(live?'<p>'+(left<0?'Лимит исчерпан. До конца месяца лучше не тратить в этих категориях.':'Можно тратить около <b>'+rub(left/leftDays)+'</b> в день ещё '+leftDays+' '+(leftDays%10===1&&leftDays%100!==11?'день':'дн.')+'. Прогноз на конец месяца: <b>'+rub(fc)+'</b> '+(fc>lim?'— перерасход '+rub(fc-lim)+'.':'— вы укладываетесь.')+'</p>'):'<p>'+(left<0?'Лимиты за период превышены на '+rub(-left)+'.':'Вы уложились в лимиты, запас '+rub(left)+'.')+'</p>')+'</div>';
  h+='<div class="an3-kg">'+kpi('Лимит',rub(lim),'<em class="an3-d">'+(B.mult>1?B.mult+' мес. × лимит':'на месяц')+'</em>')+kpi('Потрачено',rub(lf),dl(lf,pl,false),{type:'expense',period:hp()})+kpi(left<0?'Перерасход':'Остаток',rub(Math.abs(left)),'<em class="an3-d">'+(left<0?'сверх лимита':'до лимита')+'</em>')+kpi('Использовано',pct+'%','<em class="an3-d">'+(live&&fc?'прогноз '+Math.round(fc/lim*100)+'%':limited.filter(x=>x.fact>x.lim).length+' из '+limited.length+' выше лимита')+'</em>')+'</div>';
  h+='<div class="an3-card">'+secHead(period==='month'?'Траты нарастающим итогом':'Траты по месяцам','лимитные категории')+budChart(r,limited,lim,fc,dim)+'</div>';
  h+='<div class="an3-card">'+secHead('План-факт по категориям','нажмите на лимит — изменить')+bdTable(limited,B.mult,r,true,el,tot)+'</div>';
  const nol=rows.filter(x=>x.lim<=0&&x.fact>0).sort((a,b)=>b.fact-a.fact);
  if(nol.length)h+='<div class="an3-card">'+secHead('Категории без лимита','вне бюджета')+bdTable(nol,B.mult,r,false)+'</div>';
  h+='<div class="an3-card an3-bd-foot"><button type="button" class="an3-btn ghost" id="an3Auto">Заполнить недостающие лимиты по средним тратам</button></div>';
  return h}
 function bdTable(list,mult,r,withState,el,tot){
  if(!list.length)return '<div class="an3-empty">Нет данных.</div>';
  const mx=Math.max(1,...list.map(x=>Math.max(x.fact,x.lim)));
  return '<div class="an3-tbl bud"><div class="th"><span>Категория</span><span>Факт</span><span>Лимит</span><span>'+(withState?'Остаток':'')+'</span></div>'+list.slice().sort((a,b)=>(b.lim?b.fact/b.lim:-1)-(a.lim?a.fact/a.lim:-1)||b.fact-a.fact).map(x=>{
   const st=withState?rowState(x,el||1,tot||0):'none',u=Math.max(0,Math.min(100,x.lim>0?x.fact/x.lim*100:x.fact/mx*100)),rest=x.lim-x.fact;
   const sm=(x.lim>0?Math.round(x.fact/x.lim*100)+'% лимита':'без лимита')+(x.prev!==null?' · было '+kfmt(x.prev):'');
   return '<div class="tr an3-tap" '+tap({type:'expense',period:hp(),cat:x.name}).trim()+'><span class="nm"><b>'+esc(x.name)+'</b><i class="bd '+st+'" style="--w:'+u.toFixed(1)+'%"></i><small>'+sm+'</small></span><span class="am">'+rub(x.fact)+'</span><span class="am">'+(x.id?'<button type="button" class="bd-lim" data-an3-lim="'+esc(x.id)+'" data-name="'+esc(x.name)+'">'+(x.lim>0?kfmt(x.lim):'＋')+'</button>':'—')+'</span><span class="'+(withState?(rest<0?'neg':'pos'):'')+'">'+(withState?(rest<0?'−':'')+kfmt(Math.abs(rest)):'')+'</span></div>'}).join('')+'</div>'}
 function budChart(r,limited,lim,fc,dim){
  if(period==='month'){
   const n=days(r),names=new Set(limited.map(x=>x.name)),ex=pick(['expense'],r,false).filter(o=>names.has(o.categoryName));
   let cum=0;const pts=[0];for(let d=1;d<=n;d++){const ds=r.from.slice(0,8)+pad(d);cum+=sum(ex.filter(o=>o.date===ds));pts.push(cum)}
   const mx=Math.max(1,lim,cum,fc||0)*1.08,X=d=>(d/dim*300).toFixed(1),Y=v=>(112-v/mx*104).toFixed(1);
   const path=pts.map((v,i)=>(i?'L':'M')+X(i)+' '+Y(v)).join(' '),over=cum>lim;
   return '<div class="an3-bdc"><svg viewBox="0 0 300 120" preserveAspectRatio="none"><defs><linearGradient id="bdA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+(over?'#FC734D':'#0297DE')+'" stop-opacity=".35"/><stop offset="1" stop-color="'+(over?'#FC734D':'#0297DE')+'" stop-opacity="0"/></linearGradient></defs>'
    +'<line x1="0" y1="'+Y(lim)+'" x2="300" y2="'+Y(lim)+'" stroke="#FC734D" stroke-width="1.2" stroke-dasharray="4 3"/>'
    +'<line x1="0" y1="'+Y(0)+'" x2="300" y2="'+Y(lim)+'" stroke="#8ea0bd" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/>'
    +(fc!==null&&liveM()?'<path d="M'+X(n)+' '+Y(cum)+' L300 '+Y(fc)+'" stroke="#37b6f5" stroke-width="1.4" stroke-dasharray="3 3" fill="none" opacity=".8"/>':'')
    +'<path d="'+path+' L'+X(n)+' 112 L0 112 Z" fill="url(#bdA)"/><path d="'+path+'" stroke="'+(over?'#FC734D':'#37b6f5')+'" stroke-width="2.2" fill="none" stroke-linejoin="round"/></svg></div>'
    +'<div class="an3-lg"><span><i style="background:#37b6f5"></i>Факт</span><span><i style="background:#8ea0bd"></i>Равномерный темп</span><span><i style="background:#FC734D"></i>Лимит '+kfmt(lim)+'</span></div>'}
  const lm=lim/Math.max(1,monthsIn(r)),names=new Set(limited.map(x=>x.name)),ex=pick(['expense'],r,false).filter(o=>names.has(o.categoryName));
  const bk=buckets(r),vals=bk.map(b=>sum(ex.filter(o=>o.date>=b.from&&o.date<=b.to))),mx=Math.max(1,lm,...vals.map(v=>Math.max(0,Number(v)||0)))*1.1,every=bk.length>16?5:1;
  return '<div class="an3-chart"><div class="an3-plot"><div class="an3-area"><div class="an3-avg bdl" style="bottom:'+(lm/mx*100).toFixed(1)+'%"><u>лимит '+kfmt(lm)+'</u></div>'+bk.map((b,i)=>{const v=Math.max(0,Number(vals[i])||0);return '<button type="button" class="an3-col an3-tap"'+tap({type:'expense',period:b.period})+' aria-label="'+esc(b.label)+'"><span class="bars"><i class="'+(vals[i]>lm?'exp':'inc')+'" style="height:'+(v/mx*100).toFixed(1)+'%'+(v>0?';min-height:2px':'')+'">'+(bk.length<=12&&v>0?'<em class="v">'+kfmt(v)+'</em>':'')+'</i></span></button>'}).join('')+'</div></div><div class="an3-axis">'+bk.map((b,i)=>'<span>'+((i%every===0)?b.label:'')+'</span>').join('')+'</div></div>'}
 /* limit editing */
 function applyBudget(){state.monthlyBudget=state.monthlyBudget||{};
  const total=budItems().reduce((a,i)=>a+limOf(i.id),0);if(total>0)state.monthlyExpenses=Math.max(1,Math.round(total));
  persist();
  try{document.querySelectorAll('[data-bud]').forEach(inp=>{const v=limOf(inp.dataset.bud);inp.value=v>0?v:''});const t=$('fmBudgetTotal');if(t)t.textContent=fmt(total)}catch(e){}
  try{if(typeof calculate==='function')calculate();if(typeof window.renderHomeFinancialModeStatus==='function')window.renderHomeFinancialModeStatus()}catch(e){}
  window.renderAnalytics()}
 let limId='';
 function limEl(){let m=$('an3Lim');if(m)return m;m=document.createElement('div');m.id='an3Lim';m.hidden=true;m.innerHTML='<div class="sh"><small>ЛИМИТ НА МЕСЯЦ</small><h3 id="an3LimName"></h3><input id="an3LimVal" type="number" inputmode="numeric" min="0" step="100" placeholder="0"><div class="ac"><button type="button" class="an3-btn" id="an3LimSave">Сохранить</button><button type="button" class="an3-btn ghost" id="an3LimDel">Убрать лимит</button><button type="button" class="an3-btn ghost" id="an3LimCancel">Отмена</button></div></div>';document.body.appendChild(m);
   m.addEventListener('click',e=>{if(e.target===m||e.target.id==='an3LimCancel'){m.hidden=true;return}
    if(e.target.id==='an3LimSave'||e.target.id==='an3LimDel'){const v=e.target.id==='an3LimDel'?0:Math.max(0,Math.round(Number($('an3LimVal').value)||0));state.monthlyBudget[limId]=v;m.hidden=true;applyBudget();showToast(v?'Лимит сохранён':'Лимит убран')}});return m}
 function openLim(id,name){state.monthlyBudget=state.monthlyBudget||{};limId=id;const m=limEl();$('an3LimName').textContent=name;$('an3LimVal').value=limOf(id)||'';m.hidden=false;setTimeout(()=>$('an3LimVal').focus(),50)}
 function autoLimits(){
  state.monthlyBudget=state.monthlyBudget||{};const n=new Date(),ms=[1,2,3].map(k=>{const d=new Date(n.getFullYear(),n.getMonth()-k,1);return d.getFullYear()+'-'+pad(d.getMonth()+1)});
  let cnt=0;const first=ALL.filter(o=>o.type==='expense').reduce((a,o)=>!a||o.date<a?o.date:a,'');
  const use=ms.filter(m=>m+'-31'>=first.slice(0,7)+'-00');
  const set=[];budItems().forEach(i=>{if(limOf(i.id)>0)return;const tot=ALL.filter(o=>o.type==='expense'&&o.categoryName===i.name&&use.includes(o.date.slice(0,7))).reduce((a,o)=>a+o.amount,0);if(tot>0&&use.length){set.push([i,Math.max(100,Math.round(tot/use.length/100)*100)])}});
  if(!set.length){showToast('Недостаточно данных за прошлые месяцы');return}
  if(!window.confirm('Задать лимиты по среднему за прошлые месяцы для '+set.length+' категорий?'))return;
  set.forEach(([i,v])=>{state.monthlyBudget[i.id]=v;cnt++});applyBudget();showToast('Лимитов задано: '+cnt)}
 /* achievements */
 function badgesCard(){
  const m=new Map();ALL.filter(o=>o.type==='income'||o.type==='expense').forEach(o=>{const k=o.date.slice(0,7),x=m.get(k)||{i:0,e:0};if(o.type==='income')x.i+=o.amount;else x.e+=o.amount;m.set(k,x)});
  const cy=ST().slice(0,7),full=[...m.keys()].filter(k=>k<cy).sort(),st=streaks();
  const sav=full.some(k=>{const x=m.get(k);return x.i>0&&(x.i-x.e)/x.i>=0.2});
  let run=0,b3=0;full.forEach(k=>{const x=m.get(k);if(x.i-x.e>0){run++;b3=Math.max(b3,run)}else run=0});
  let dec=false;for(let i=1;i<full.length;i++){const a=m.get(full[i-1]).e,b=m.get(full[i]).e;if(a>0&&b<=a*0.9)dec=true}
  const it=budItems().filter(i=>limOf(i.id)>0);
  const inB=it.length>0&&full.some(k=>it.every(i=>ALL.filter(o=>o.type==='expense'&&o.date.slice(0,7)===k&&o.categoryName===i.name).reduce((a,o)=>a+o.amount,0)<=limOf(i.id)));
  const B=[['🚀','Первая запись','внесите операцию',ALL.length>0,''],['🔥','Неделя подряд','7 дней серии',st.best>=7,Math.min(st.best,7)+'/7'],['🏆','Месяц дисциплины','30 дней серии',st.best>=30,Math.min(st.best,30)+'/30'],['💰','Копилка 20%','месяц с нормой сбережений 20%+',sav,''],['📈','Три месяца в плюсе','3 месяца подряд доход > расхода',b3>=3,Math.min(b3,3)+'/3'],['📉','Расходы вниз','месяц дешевле прошлого на 10%+',dec,''],['🎯','Строго по бюджету','месяц без превышения лимитов',inB,it.length?'':'задайте лимиты']];
  const got=B.filter(x=>x[3]).length;
  return '<div class="an3-card">'+secHead('Достижения',got+' из '+B.length)+'<div class="an3-bdg">'+B.map(x=>'<div class="'+(x[3]?'on':'')+'"><span>'+(x[3]?x[0]:'🔒')+'</span><b>'+x[1]+'</b><small>'+(x[3]?'получено':(x[4]||x[2]))+'</small></div>').join('')+'</div></div>'}
 /* ================= HISTORY ENGINE ================= */
 let EV=[];
 const prevDay=s=>ymd(new Date(new Date(s+'T12:00:00').getTime()-864e5));
 const NOWTOT=()=>parseFloat(String(($('accountsPageTotal')||{}).textContent||'').replace(/[−–]/g,'-').replace(/[^\d.-]/g,''))||0;
 const ivs=()=>state.invest||{ops:[],value:0,locked:0,opening:0};
 const an=()=>(state.analytics=state.analytics||{});
 function evs(){const E=[];
  ALL.forEach(o=>{const a=Number(o.amount)||0,d=o.date,k=o.accountKey||'';
   if(o.type==='income'){if(o.noAccount)return;E.push({d,k:k||'buffer',v:a,t:a})}
   else if(o.type==='allocation'){E.push({d,k,v:a,t:0});E.push({d,k:'buffer',v:-a,t:0})}
   else if(o.type==='expense'||o.type==='debtPayment'||o.type==='lending')E.push({d,k,v:-a,t:-a});
   else if(o.type==='borrowing'||o.type==='debtReceived')E.push({d,k,v:a,t:a});
   else if(o.type==='transfer'){const p=k.split('|');if(p[0])E.push({d,k:p[0],v:-a,t:0});if(p[1])E.push({d,k:p[1],v:a,t:0})}
   else if(o.type==='adjustment'){const dl_=Number(o.delta)||0;E.push({d,k,v:dl_,t:dl_})}});
  ((ivs().ops)||[]).filter(o=>o.type==='contrib').forEach(o=>E.push({d:o.date,k:o.accountKey,v:-(Number(o.amount)||0),t:-(Number(o.amount)||0)}));
  return E}
 const accAt=(k,e)=>accountBalance(k)-EV.filter(x=>x.k===k&&x.d>e).reduce((a,x)=>a+x.v,0);
 const totAt=e=>NOWTOT()-EV.filter(x=>x.d>e).reduce((a,x)=>a+x.t,0);
 function ivAt(e,g){const v=ivs(),gg=o=>o.group==='locked'?'locked':o.group==='avail'?'avail':'trade',cur=g==='locked'?(Number(v.locked)||0):g==='avail'?(Number(v.avail)||0):(Number(v.value)||0),
   ev=(v.ops||[]).map(o=>{if(o.type==='move'){if(o.from===g)return {d:o.date,a:Number(o.fromAfter)||0,b:(Number(o.fromAfter)||0)+(Number(o.amount)||0)};if(o.to===g)return {d:o.date,a:Number(o.toAfter)||0,b:(Number(o.toAfter)||0)-(Number(o.amount)||0)};return null}
    if((o.type==='value'||o.type==='contrib')&&gg(o)===g){const a=Number(o.valueAfter!==undefined?o.valueAfter:o.amount)||0;return {d:o.date,a,b:o.type==='contrib'?a-(Number(o.amount)||0):a}}return null}).filter(Boolean);
  if(!ev.length)return cur;
  const so=ev.slice().sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:0);let last=null;so.forEach(o=>{if(o.d<=e)last=o});
  return last?last.a:Math.max(0,so[0].b)}
 const invAt=e=>ivAt(e,'trade')+ivAt(e,'locked')+ivAt(e,'avail');

 const debtNow=dir=>(state.debts||[]).filter(d=>d.direction===dir&&d.status!=='archived'&&!d.archivedAt).reduce((a,d)=>a+Math.max(0,Number(d.remaining)||0),0);
 const recAt=e=>debtNow('receivable')-ALL.filter(o=>o.type==='lending'&&o.date>e).reduce((a,o)=>a+o.amount,0)+ALL.filter(o=>o.type==='debtReceived'&&o.date>e).reduce((a,o)=>a+o.amount,0);
 const owAt=e=>Math.max(0,debtNow('owed')-ALL.filter(o=>o.type==='borrowing'&&o.date>e).reduce((a,o)=>a+o.amount,0)+ALL.filter(o=>o.type==='debtPayment'&&o.date>e).reduce((a,o)=>a+o.amount,0));
 function capParts(e){const tot=totAt(e),inv=ivAt(e,'trade')+ivAt(e,'avail'),lk=ivAt(e,'locked'),rec=recAt(e),ow=owAt(e),A=tot+inv+lk+rec;return {tot,inv,lk,rec,ow,A,C:A-ow}}
 const visAccs=()=>accountOptions().filter(x=>x&&x[1]&&!(state.accountVisibility&&state.accountVisibility[x[1]]===false));
 const accName=k=>k==='__invest'?'Инвестиционный портфель':((accountOptions().find(x=>x[1]===k)||[])[0]||k);
 const mfmt=n=>(Math.round(n*10)/10+'').replace('.',','),pfmt=n=>(Math.round(n*1000)/10+'').replace('.',',')+'%';
 const dd=(cur,prv,up,f)=>{if(prv===null||prv===undefined)return '<em class="an3-d">—</em>';const a=cur-prv;if(Math.abs(a)<1e-9)return '<em class="an3-d">без изменений</em>';const good=(a>0)===up,p=prv!==0?Math.round(a/Math.abs(prv)*100):null;return '<em class="an3-d '+(good?'pos':'neg')+'">'+(a>0?'▲ +':'▼ −')+f(Math.abs(a))+(p!==null?' · '+(p>0?'+':'−')+Math.abs(p)+'%':'')+'</em>'};
 const levels=(fn,bk,r)=>bk.map(b=>fn(b.to>r.to?r.to:b.to));
 let lcN=0;
 function lineChart(bk,vals,col,ref,vf){vf=vf||rub;
  const n=vals.length;if(!n)return '<div class="an3-empty">Нет данных.</div>';lcN++;
  let mn=Math.min(...vals),mx=Math.max(...vals);if(ref!=null){mn=Math.min(mn,ref);mx=Math.max(mx,ref)}if(mn===mx){mx+=1;mn-=1}const pd=(mx-mn)*.14;mn-=pd;mx+=pd;
  const X=i=>n===1?150:(i+.5)/n*300,Y=v=>8+(1-(v-mn)/(mx-mn))*100,id='lc'+lcN;
  const path='M'+vals.map((v,i)=>X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(' L'),area=path+' L'+X(n-1).toFixed(1)+' 116 L'+X(0).toFixed(1)+' 116 Z';
  const zero=(mn<0&&mx>0)?'<line x1="0" x2="300" y1="'+Y(0).toFixed(1)+'" y2="'+Y(0).toFixed(1)+'" stroke="#8ea0bd" stroke-width=".8" stroke-dasharray="2 3"/>':'';
  const rl=ref!=null?'<line x1="0" x2="300" y1="'+Y(ref).toFixed(1)+'" y2="'+Y(ref).toFixed(1)+'" stroke="#FC734D" stroke-width="1.1" stroke-dasharray="4 3"/>':'';
  const every=n>16?5:(n>8?2:1);
  return '<div class="an3-lc"><svg viewBox="0 0 300 120" preserveAspectRatio="none"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+col+'" stop-opacity=".35"/><stop offset="1" stop-color="'+col+'" stop-opacity="0"/></linearGradient></defs>'+zero+rl+'<path d="'+area+'" fill="url(#'+id+')"/><path d="'+path+'" fill="none" stroke="'+col+'" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>'
   +'<i class="dot" style="left:'+(X(n-1)/300*100).toFixed(2)+'%;top:'+(Y(vals[n-1])/120*100).toFixed(2)+'%;--c:'+col+'"></i><div class="hit">'+bk.map(b=>'<button type="button" class="an3-tap"'+tap({type:'',period:b.date?'all':b.period,date:b.date})+' aria-label="'+esc(b.label)+'"></button>').join('')+'</div></div>'
   +'<div class="an3-axis">'+bk.map((b,i)=>'<span>'+((i%every===0)?b.label:'')+'</span>').join('')+'</div>'
   +'<div class="an3-lcv"><span>'+(bk.length?'начало: <b>'+vf(vals[0])+'</b>':'')+'</span><span>конец: <b>'+vf(vals[n-1])+'</b></span></div>'}
 function sbars(bk,vals,o){o=o||{};
  const mxP=Math.max(0,...vals,o.ref||0),mxN=Math.max(0,...vals.map(v=>-v)),tot=((mxP+mxN)*1.18)||1,Zb=mxN/tot*100,f=o.f||(v=>Math.round(v)+(o.unit||'')),every=bk.length>16?5:1;
  const cols=bk.map((b,i)=>{const v=vals[i],h=Math.abs(v)/tot*100,neg=v<0,bad=o.bad?o.bad(v):neg,t=o.tp?o.tp(b):{type:'',period:b.date?'all':b.period,date:b.date};
   return '<button type="button" class="col'+(o.notap?'':' an3-tap')+'"'+(o.notap?'':tap(t))+' aria-label="'+esc(b.label)+'"><i class="'+(bad?'neg':'pos')+'" style="bottom:'+(neg?(Zb-h):Zb).toFixed(1)+'%;height:'+(v?Math.max(h,1.5):0).toFixed(1)+'%"></i>'+(bk.length<=12&&v?'<em class="v" style="bottom:calc('+(neg?(Zb-h):(Zb+h)).toFixed(1)+'% '+(neg?'- 13px':'+ 2px')+')">'+f(v)+'</em>':'')+'</button>'}).join('');
  const rl=o.ref!=null?'<div class="rl" style="bottom:'+(Zb+o.ref/tot*100).toFixed(1)+'%"><u>'+(o.refLabel||'цель')+'</u></div>':'';
  return '<div class="an3-sb"><div class="area"><div class="zl" style="bottom:'+Zb.toFixed(1)+'%"></div>'+rl+cols+'</div></div><div class="an3-axis">'+bk.map((b,i)=>'<span>'+((i%every===0)?b.label:'')+'</span>').join('')+'</div>'}
 const tblRow=(n,v,p,t,sub)=>'<div class="tr an3-tap"'+tap(t)+'><span class="nm"><b>'+esc(n)+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><span class="am">'+rub(v)+'</span><span>'+dAbs(v,p,true)+'</span><span>'+(p!==null&&Math.abs(p)>=1?dPctS(v,p):'<span class="an3-n">—</span>')+'</span></div>';
 const dPctS=(cur,prv)=>{if(prv===null||Math.round(cur-prv)===0)return '<span class="an3-n">—</span>';const a=cur-prv,p=Math.round(a/Math.abs(prv)*100);return '<span class="'+(a>0?'pos':'neg')+'">'+(p>0?'+':'−')+Math.abs(p)+'%</span>'};
 const tblHead=(a)=>'<div class="th"><span>'+a+'</span><span>Сейчас</span><span>Δ ₽</span><span>Δ %</span></div>';
 /* ================= CAPITAL ================= */
 function secCap(r,pr){
  const e0=prevDay(r.from),e1=r.to,single=acc!=='all';
  const f=single?(e=>{const v=accAt(acc,e);return {tot:v,inv:0,lk:0,rec:0,ow:0,A:v,C:v}}):capParts;
  const P1=f(e1),P0=f(e0),P2=pr?f(pr.to):null,P3=pr?f(prevDay(pr.from)):null;
  const chg=P1.C-P0.C,chgP=pr?P2.C-P3.C:null,tone=chg>=0?'good':'bad';
  const bk=buckets(r),vals=levels(e=>f(e).C,bk,r);
  let h='<div class="an3-card an3-bhero '+tone+'"><small>'+(single?'БАЛАНС СЧЁТА · '+esc(accName(acc)).toUpperCase():'ЧИСТЫЙ КАПИТАЛ')+'</small><b>'+rub(P1.C)+'</b>'
   +'<p>За период: '+dl(P1.C,P0.C,true)+(chgP!==null?'<span class="pp">Прошлый период: '+sg(chgP)+'</span>':'')+'</p></div>';
  if(single)h+='<div class="an3-kg">'+kpi('Сейчас',rub(P1.C),dl(P1.C,P0.C,true))+kpi('Изменение',sg(chg),dl(chg,chgP,true))+'</div>';
  else h+='<div class="an3-kg">'+kpi('Активы',rub(P1.A),dl(P1.A,P0.A,true))+kpi('Обязательства',rub(P1.ow),dl(P1.ow,P0.ow,false),{go:'debts'})+kpi('Прирост капитала',sg(chg),dl(chg,chgP,true))+kpi('Свободные деньги',rub(P1.tot),dl(P1.tot,P0.tot,true))+'</div>';
  h+='<div class="an3-card">'+secHead(single?'Динамика остатка':'Динамика капитала',period==='month'?'по дням · нажмите — операции':'по месяцам · нажмите — операции')+lineChart(bk,vals,chg>=0?'#37b6f5':'#FC734D')+'<div class="an3-note">Историческая динамика — расчётная: от текущих остатков назад по операциям.</div></div>';
  const rows=[];
  if(!single){
   visAccs().forEach(x=>{const a1=accAt(x[1],e1),a0=accAt(x[1],e0);if(Math.abs(a1)>=1||Math.abs(a0)>=1)rows.push({n:x[0],v:a1,p:a0,t:{type:'',period:'all',acc:x[1]}})});
   const d1=P1.tot-rows.reduce((a,x)=>a+x.v,0),d0=P0.tot-rows.reduce((a,x)=>a+x.p,0);if(Math.abs(d1)>.5||Math.abs(d0)>.5)rows.push({n:'Долг резервов (учтён в счетах)',v:d1,p:d0,t:{go:'accounts'}});
   const assets=rows.slice();
   const stack=[['Счета',P1.tot],['Торгуемые активы',P1.inv],['Заблокированные',P1.lk],['Мне должны',P1.rec]].filter(x=>x[1]>0),sa=stack.reduce((a,x)=>a+x[1],0);
   if(sa>0)h+='<div class="an3-card">'+secHead('Структура активов',rub(P1.A))+'<div class="an3-stack">'+stack.map((x,i)=>'<i style="flex:'+x[1]+';background:'+PAL[i]+'"></i>').join('')+'</div><div class="an3-lg">'+stack.map((x,i)=>'<span><i style="background:'+PAL[i]+'"></i>'+x[0]+' '+Math.round(x[1]/sa*100)+'%</span>').join('')+'</div></div>';
   h+='<div class="an3-card">'+secHead('Активы','нажмите — операции')+'<div class="an3-tbl">'+tblHead('Статья')
    +assets.map(x=>tblRow(x.n,x.v,x.p,x.t)).join('')
    +tblRow('Торгуемые',P1.inv,P0.inv,{go:'invest'},'инвестиции')+tblRow('Заблокированные',P1.lk,P0.lk,{go:'invest'},'инвестиции')+tblRow('Мне должны',P1.rec,P0.rec,{go:'debts'})
    +'</div></div>';
   h+='<div class="an3-card">'+secHead('Обязательства')+'<div class="an3-tbl">'+tblHead('Статья')+tblRow('Мои долги',P1.ow,P0.ow,{go:'debts'},'уменьшение — это хорошо')+'</div></div>';
   h=h.replace(/(<div class="an3-card">[^]*?Обязательства[^]*?)<span>Δ ₽<\/span>/,'$1<span>Δ ₽</span>');
  }else{
   h+='<div class="an3-card">'+secHead('Счёт')+'<div class="an3-tbl">'+tblHead('Счёт')+tblRow(accName(acc),P1.C,P0.C,{type:'',period:'all',acc:acc})+'</div></div>';
  }
  return h}
 /* ================= SAVINGS ================= */
 const DEFSAV=['cushion','wantsLarge','investments','__invest'];
 function savKeys(){const all=accountOptions().map(x=>x[1]),a=an().savKeys||DEFSAV;return a.filter(k=>k==='__invest'||all.includes(k))}
 const lvl=(k,e)=>k==='__invest'?invAt(e):accAt(k,e);
 const goals=()=>(an().goals=an().goals||[]);
 /* правило трат из инвестиций: доля ПРИБЫЛИ доступных активов + бонусы за ступени вложенного капитала */
 const INV_STEPS=[50000,100000,250000,500000,1000000];
 function invRule(){const r=an().invRule||{};if(r.v!==2)return {v:2,pct:30,bonus:20,open:50000,steps:INV_STEPS.slice(),claimed:{}};
  const st=(Array.isArray(r.steps)?r.steps:INV_STEPS).map(Number).filter(x=>x>0).sort((a,b)=>a-b);
  return {v:2,pct:Math.max(0,Math.min(100,Number(r.pct)||0)),bonus:Math.max(0,Math.min(100,Number(r.bonus)||0)),open:Math.max(0,Number(r.open)||0),steps:st,claimed:r.claimed||{}}}
 function invState(e){e=e||ST();const R=invRule(),v=ivs(),val=ivAt(e,'avail'),cA=window.__ivCost?window.__ivCost('avail',e):0,inv=window.__ivCost?['locked','trade','avail'].reduce((a,g)=>a+window.__ivCost(g,e),0):0,profit=Math.max(0,val-cA),opened=R.open<=0||inv>=R.open,
   reached=R.steps.filter(x=>inv>=x),unclaimed=reached.filter(x=>!(R.claimed[x]&&R.claimed[x]<=e)),frac=opened?Math.min(100,R.pct+R.bonus*unclaimed.length):0;
  return {R,val,inv,cA,tr:ivAt(e,'trade'),profit,opened,reached,unclaimed,frac,avail:profit*frac/100,next:R.steps.find(x=>inv<x)}}
 function availInv(e){return invState(e).avail}
 window.__invAvail=()=>invState(ST()).avail;
 function availAt(k,e){return k==='__invest'?availInv(e):lvl(k,e)}
 function modalShell(id,html,onclick){let m=$(id);if(m)return m;m=document.createElement('div');m.id=id;m.className='an3-modal';m.hidden=true;m.innerHTML='<div class="sh">'+html+'</div>';document.body.appendChild(m);m.addEventListener('click',e=>{if(e.target===m){m.hidden=true;return}onclick(e,m)});return m}
 function savModal(){const m=modalShell('an3Sav','<small>НАСТРОЙКА</small><h3>Что считать накоплениями</h3><div id="an3SavList"></div><div class="inv-rule"><b>Инвестиции на цели и мечты</b><small>Капитал должен работать, поэтому на цели идёт только часть прибыли раздела «Доступные». Торгуемые и заблокированные активы входят в накопления, но на цели не тратятся, пока их не переведут в «Доступные». Ступени считаются по всему вложенному капиталу.</small><label>Доля прибыли, которую можно тратить, %<input id="an3InvPct" type="number" inputmode="decimal" min="0" max="100" step="1"></label><label>Бонус за каждую достигнутую ступень, % прибыли<input id="an3InvBonus" type="number" inputmode="decimal" min="0" max="100" step="1"></label><label>Открыть, когда вложено не меньше, ₽ (0 — всегда)<input id="an3InvOpen" type="text" inputmode="numeric" placeholder="0"></label><label>Ступени вложенного капитала, ₽ (через запятую)<input id="an3InvSteps" type="text" placeholder="50000, 100000, 250000"></label></div><div class="ac"><button type="button" class="an3-btn" data-a="ok">Готово</button></div>',(e,m)=>{if(e.target.dataset.a==='ok'){m.hidden=true;window.renderAnalytics()}});return m}
 function openSav(){const m=savModal(),cur=savKeys(),opts=accountOptions().filter(x=>x&&x[1]).map(x=>[x[0],x[1]]);opts.push(['Инвестиционный портфель','__invest']);
  $('an3SavList').innerHTML=opts.map(x=>'<label class="chk"><input type="checkbox" data-k="'+esc(x[1])+'"'+(cur.includes(x[1])?' checked':'')+'><span>'+esc(x[0])+'</span></label>').join('');
  $('an3SavList').onchange=e=>{const ks=[...$('an3SavList').querySelectorAll('input:checked')].map(i=>i.dataset.k);an().savKeys=ks;persist()};
  const R0=invRule();$('an3InvPct').value=R0.pct;$('an3InvBonus').value=R0.bonus;$('an3InvOpen').value=R0.open||'';$('an3InvSteps').value=R0.steps.join(', ');
  const num=id=>Number(String($(id).value).replace(/\s/g,'').replace(',','.'));
  const sv=()=>{const R=invRule(),p=num('an3InvPct'),b=num('an3InvBonus'),o=num('an3InvOpen'),st=String($('an3InvSteps').value).split(/[;,\s]+/).map(x=>Number(x)).filter(x=>x>0);an().invRule={v:2,pct:isFinite(p)?Math.max(0,Math.min(100,p)):30,bonus:isFinite(b)?Math.max(0,Math.min(100,b)):20,open:isFinite(o)?Math.max(0,Math.round(o)):0,steps:st,claimed:R.claimed};persist()};
  ['an3InvPct','an3InvBonus','an3InvOpen','an3InvSteps'].forEach(id=>{$(id).oninput=sv});m.hidden=false}
 function goalModal(){return modalShell('an3Goal','<small>ЦЕЛЬ НАКОПЛЕНИЙ</small><h3 id="gTitle">Новая цель</h3><label>Название<input id="gName" type="text" maxlength="40" placeholder="Например: Подушка на 6 месяцев"></label><label>Размер в месяцах расходов (необязательно)<input id="gMonths" type="number" inputmode="decimal" min="0" step="0.5" placeholder="например, 3"></label><div class="st" id="gMonHint" style="margin:-4px 0 8px;min-height:0"></div><label>Сколько нужно накопить, ₽<input id="gTarget" type="number" inputmode="numeric" min="1" placeholder="0"></label><label>Как считать прогресс<select id="gSrc"></select></label><label id="gSavedL">Уже накоплено, ₽<input id="gSaved" type="number" inputmode="numeric" min="0" placeholder="0"></label><label>Срок (необязательно)<input id="gDate" type="date"></label><div class="st" id="gSt"></div><div class="ac"><button type="button" class="an3-btn" data-a="save">Сохранить</button><button type="button" class="an3-btn ghost" data-a="del" id="gDel">Удалить цель</button><button type="button" class="an3-btn ghost" data-a="x">Отмена</button></div>',(e,m)=>{
   const a=e.target.dataset.a;if(!a)return;if(a==='x'){m.hidden=true;return}
   if(a==='del'){an().goals=goals().filter(g=>g.id!==goalId);persist();m.hidden=true;window.renderAnalytics();showToast('Цель удалена');return}
   if(a==='save'){const name=$('gName').value.trim(),months=Math.max(0,Number(String($('gMonths').value).replace(',','.'))||0),target=months>0?Math.round(months*(Number(state.monthlyExpenses)||0)):Math.round(Number($('gTarget').value)||0),src=$('gSrc').value;
    if(!name){$('gSt').textContent='Введите название цели.';return}if(target<=0){$('gSt').textContent='Укажите сумму цели больше нуля.';return}
    const g={id:goalId||('g'+Date.now()),name,target,months,src,saved:Math.max(0,Math.round(Number($('gSaved').value)||0)),deadline:$('gDate').value||''};
    const i=goals().findIndex(x=>x.id===g.id);if(i>=0)goals()[i]=g;else goals().push(g);persist();m.hidden=true;window.renderAnalytics();showToast('Цель сохранена')}})}
 let goalId='';
 function openGoal(id){const m=goalModal(),g=goals().find(x=>x.id===id)||null;goalId=g?g.id:'';
  const opts=[['__all','Все накопления (деньги + доступная доля инвестиций)'],...savKeys().map(k=>[k,accName(k)]),['manual','Вручную (сам вношу сумму)']];
  $('gSrc').innerHTML=opts.map(o=>'<option value="'+esc(o[0])+'">'+esc(o[1])+'</option>').join('');
  $('gTitle').textContent=g?'Изменить цель':'Новая цель';$('gName').value=g?g.name:'';$('gMonths').value=g&&g.months>0?g.months:'';$('gTarget').value=g?gTgt(g):'';$('gSrc').value=g?g.src:'__all';$('gSaved').value=g&&g.saved?g.saved:'';$('gDate').value=g?g.deadline||'':'';$('gSt').textContent='';$('gDel').style.display=g?'':'none';
  const sync=()=>{$('gSavedL').style.display=$('gSrc').value==='manual'?'':'none'};$('gSrc').onchange=sync;sync();
  const me=Number(state.monthlyExpenses)||0,mh=()=>{const mo=Math.max(0,Number(String($('gMonths').value).replace(',','.'))||0);$('gTarget').disabled=mo>0;if(mo>0)$('gTarget').value=Math.round(mo*me);$('gMonHint').textContent='Расходы в месяц из настроек режимов: '+rub(me)+(mo>0?'. Цель пересчитывается сама, когда они меняются.':'. Укажите месяцы, и сумма цели подтянется сама.')};$('gMonths').oninput=mh;mh();m.hidden=false}
 const gTgt=g=>g.months>0?Math.max(1,Math.round(g.months*(Number(state.monthlyExpenses)||0))):g.target;
 function goalVal(g,e){if(g.src==='manual')return Number(g.saved)||0;if(g.src==='__all')return savKeys().reduce((a,k)=>a+availAt(k,e),0);return availAt(g.src,e)}
 function goalCard(g){
  const T=ST(),tg=gTgt(g),cur=goalVal(g,T),left=tg-cur,pct=Math.max(0,Math.min(100,cur/tg*100));
  let pace=null;if(g.src!=='manual'){const e=ymd(new Date(Date.now()-90*864e5));pace=(cur-goalVal(g,e))/(90/30.4)}
  let line='',tone='';
  if(left<=0){line='Цель достигнута 🎉';tone='good'}
  else{const parts=[];
   if(pace!==null){if(pace>0){const mo=left/pace,d=new Date(Date.now()+mo*30.4*864e5);parts.push('При текущем темпе '+sg(pace)+'/мес цель — '+MF[d.getMonth()].toLowerCase()+' '+d.getFullYear());}else parts.push('Темп накопления сейчас '+(pace<0?sg(pace):'нулевой')+' — цель не приближается')}
   else parts.push('Пополняйте цель вручную');
   if(g.deadline){const dm=Math.max(.3,(new Date(g.deadline+'T12:00:00')-new Date(T+'T12:00:00'))/864e5/30.4);const need=left/dm;
    if(new Date(g.deadline+'T12:00:00')<new Date(T+'T12:00:00')){parts.push('срок прошёл');tone='bad'}
    else if(pace!==null){tone=pace>=need?'good':'warn';parts.push('к '+g.deadline.split('-').reverse().join('.')+' нужно '+rub(need)+'/мес'+(pace>=need?' — вы в графике':' — отстаёте'))}
    else parts.push('к '+g.deadline.split('-').reverse().join('.')+' нужно '+rub(need)+'/мес')}
   line=parts.map(x=>x.charAt(0).toUpperCase()+x.slice(1)).join('. ')+'.'}
  return '<div class="an3-goal '+tone+'" role="button" tabindex="0" data-an3-goal="'+esc(g.id)+'"><div class="gh"><b>'+esc(g.name)+'</b><em>'+Math.round(pct)+'%</em></div><div class="bar"><i style="width:'+pct.toFixed(1)+'%"></i></div><div class="gs"><span>'+rub(Math.max(0,cur))+' из '+rub(tg)+(g.months>0?' ('+(String(g.months).replace('.',','))+' мес. расходов)':'')+'</span><span>'+(left>0?'осталось '+rub(left):'')+'</span></div><small>'+esc(line)+'</small></div>'}

 /* ===== МЕЧТЫ ===== */
 const dreams=()=>(an().dreams=an().dreams||[]);
 const HEAT=['❄️','🔥','🔥🔥','🔥🔥🔥'],HEATN=['Когда-нибудь','Присматриваюсь','Хочу','Горит'];
 const drPl=(n,a,b,c)=>{const m=n%100,k=n%10;return m>10&&m<20?c:k===1?a:k>1&&k<5?b:c};
 const drDate=d=>String(d||'').split('-').reverse().join('.');
 function drBal(p,e){e=e||ST();return(!p||p==='__all')?savKeys().reduce((a,k)=>a+availAt(k,e),0):availAt(p,e)}
 function drPoolName(p){return(!p||p==='__all')?'Все накопления':accName(p)}
 function drPace(p){const e=ymd(new Date(Date.now()-90*864e5));return(drBal(p,ST())-drBal(p,e))/(90/30.4)}
 function drRate(){try{const A=window.__shf;if(!A)return null;const from=ymd(new Date(Date.now()-90*864e5));let l=A.list().map(x=>({s:x,c:A.calc(x)})).filter(x=>x.c&&x.c.perWork!=null);const l2=l.filter(x=>x.s.date>=from);if(l2.length>=2)l=l2;if(!l.length)return null;let p=0,w=0;l.forEach(x=>{p+=x.c.payout;w+=x.c.work/60});return w>0?{hr:p/w,shift:p/l.length,n:l.length}:null}catch(e){return null}}
 function drShifts(price,R){if(!R||!(price>0))return '';const sh=price/R.shift;if(sh<.5)return 'меньше смены';const n=Math.round(sh*2)/2,str=Number.isInteger(n)?String(n):String(n).replace('.',',');return str+' '+(Number.isInteger(n)?drPl(n,'смена','смены','смен'):'смены')}
 function drHours(price,R){if(!R||!(price>0))return '';const h=price/R.hr;return(h<10?h.toFixed(1).replace('.',','):String(Math.round(h)))+' ч работы'}
 function drWork(price,R){const a=drShifts(price,R),b=drHours(price,R);return a?'≈ '+a+' · '+b:''}
 function drMoney(v){return Math.round(Number(String(v==null?'':v).replace(/\s/g,'').replace(',','.'))||0)}
 function drEta(left,pace){if(!(pace>0))return '';const mo=left/pace;if(mo>120)return 'больше 10 лет';const d=new Date(Date.now()+mo*30.4*864e5);return MF[d.getMonth()].toLowerCase()+' '+d.getFullYear()}
 function drCard(d,R){
  const bal=drBal(d.pool),price=Number(d.price)||0,can=price>0&&bal>=price,pct=price>0?Math.max(0,Math.min(100,bal/price*100)):0,heat=d.heat==null?1:d.heat,ex=d.ex||[],last=ex[ex.length-1];
  let line;
  if(!price)line='Цена не указана: уточни её, и появится прогресс.';
  else if(can)line='Денег хватает уже. После покупки в копилке останется '+rub(bal-price)+'.';
  else{const eta=drEta(price-bal,drPace(d.pool));line='Не хватает '+rub(price-bal)+(eta?'. Если копить только на это: ≈ '+eta+'.':'. За последние 3 месяца копилка не росла.')}
  let tag='';if(last){const two=ex.length>=2&&!last.y&&!ex[ex.length-2].y;tag='<span class="tg '+(last.y?'y':'n')+'">'+(two?'обмен: нет, дважды':last.y?'обмен: да':'обмен: нет')+'</span>'}
  return '<div class="dr-card'+(can?' can':'')+(heat===0?' cold':'')+'" data-dr="'+esc(d.id)+'">'+(can?'<i class="bd">МОЖНО СЕЙЧАС</i>':'')
   +'<div class="dh"><b>'+esc(d.name)+'</b><span class="fl" data-dr-heat="'+esc(d.id)+'" title="Накал желания">'+HEAT[heat]+'</span></div>'
   +'<div class="dp">'+(price?rub(price):'без цены')+(price&&R?' <em>'+esc(drWork(price,R))+'</em>':'')+'</div>'
   +(price?'<div class="bar"><i style="width:'+pct.toFixed(1)+'%"></i></div>':'')
   +'<div class="dl">'+esc(line)+'</div>'
   +'<div class="dm"><span class="pc">'+esc(drPoolName(d.pool))+'</span>'+tag+(d.note?'<span class="nt">'+esc(d.note)+'</span>':'')+'</div>'
   +'<div class="da"><button type="button" class="dr-b" data-dr-a="ex" data-id="'+esc(d.id)+'">Проверить обменом</button><button type="button" class="dr-b go" data-dr-a="done" data-id="'+esc(d.id)+'">Сделал!</button></div></div>'}
 function secDr(){
  const R=drRate(),all=dreams(),open=all.filter(d=>d.status!=='done'),done=all.filter(d=>d.status==='done').sort((a,b)=>String(b.doneDate).localeCompare(String(a.doneDate)));
  const can=open.filter(d=>d.price>0&&drBal(d.pool)>=d.price);
  open.sort((a,b)=>{const ha=a.heat==null?1:a.heat,hb=b.heat==null?1:b.heat;if(ha!==hb)return hb-ha;const pa=a.price>0?Math.min(1,drBal(a.pool)/a.price):0,pb=b.price>0?Math.min(1,drBal(b.pool)/b.price):0;return pb-pa});
  let h='<div class="an3-card dr-hero"><small>МЕЧТЫ</small><b>'+(!open.length?'Запиши первую':can.length?'Уже можно: '+can.length:open.length+' в списке')+'</b><p>'+(!open.length?'Записывай всё, что хочется, даже без цены. Потом выберешь то, что горит сильнее всего.':can.length?can.map(d=>esc(d.name)).join(', ')+'. Решай, чего хочется больше именно сейчас.':'Копилка растёт вместе с доходом. Ниже видно, что ближе и сколько это в рабочих часах.')+'</p><div class="dr-act"><button type="button" class="an3-btn" id="an3DrNew">+ Новая мечта</button>'+(open.some(d=>d.price>0)?'<button type="button" class="an3-btn ghost" id="an3DrChk">Проверить желания</button>':'')+'</div></div>';
  const pools=[...new Set(open.map(d=>d.pool||'__all'))];
  if(pools.length){h+='<div class="an3-card">'+secHead('Копилки','откуда берутся деньги на мечты')+pools.map(p=>{const bal=drBal(p),pc=drPace(p),af=open.filter(d=>(d.pool||'__all')===p&&d.price>0&&bal>=d.price),sum=af.reduce((a,d)=>a+d.price,0);
    return '<div class="dr-pool"><div class="pr"><b>'+esc(drPoolName(p))+'</b><span>'+rub(bal)+'</span></div><small>'+(pc!==0?'За 3 месяца: '+sg(pc)+' в месяц':'Без изменений за 3 месяца')+'</small>'+(af.length>1&&sum>bal?'<small class="wr">Хватает на любую из '+af.length+' по отдельности, но не на все сразу (нужно '+rub(sum)+'). Выбирай ту, которой хочется сильнее.</small>':'')+'</div>'}).join('')+'</div>'}
  if(R)h+='<div class="dr-rate">Твой час: '+rub(R.hr)+'/ч · смена: '+rub(R.shift)+' (по '+R.n+' '+drPl(R.n,'смене','сменам','сменам')+' с доходом). По ним считается цена мечты в труде.</div>';
  else h+='<div class="dr-rate">Когда у тебя появятся смены с привязанным доходом, рядом с ценой покажу, сколько смен и рабочих часов она стоит.</div>';
  h+=open.length?open.map(d=>drCard(d,R)).join(''):'<div class="an3-card"><div class="an3-empty">Пока пусто. Нажми «Новая мечта»: макбук, парашют, дрифт, всё, что приходит в голову.</div></div>';
  if(done.length){const tc=done.reduce((a,d)=>a+(Number(d.doneCost)||0),0),th=done.reduce((a,d)=>a+(Number(d.doneHours)||0),0);
   h+='<div class="an3-card">'+secHead('Зал славы','исполнено '+done.length+' на '+rub(tc)+(th>0?' · ≈ '+Math.round(th)+' ч работы':''))+done.map(d=>'<div class="dr-hall"><div class="hh"><b>'+esc(d.name)+'</b><span>'+esc(drDate(d.doneDate))+'</span></div><small>'+rub(d.doneCost||0)+(d.doneHours>0?' · ≈ '+Math.round(d.doneHours)+' ч работы':'')+'</small>'+(d.doneNote?'<p>«'+esc(d.doneNote)+'»</p>':'')+'<button type="button" class="dr-b" data-dr-a="undone" data-id="'+esc(d.id)+'">Вернуть в список</button></div>').join('')+'</div>'}
  return h}
 /* редактирование */
 let drId='',drHeatV=1;
 function drModal(){return modalShell('an3Dr','<small>МЕЧТА</small><h3 id="drTitle">Новая мечта</h3><label>Что хочется<input id="drName" type="text" maxlength="60" placeholder="Например: прыжок с парашютом"></label><label>Цена, ₽ (можно без цены)<input id="drPrice" type="text" inputmode="numeric" placeholder="0"></label><label>Из какой копилки<select id="drPool"></select></label><label>Накал желания</label><div class="dr-heat" id="drHeat"></div><label>Заметка (необязательно)<input id="drNote" type="text" maxlength="80" placeholder="Где, с кем, почему хочется"></label><div class="st" id="drSt"></div><div class="ac"><button type="button" class="an3-btn" data-a="save">Сохранить</button><button type="button" class="an3-btn ghost" data-a="more" id="drMore">Сохранить и добавить ещё</button><button type="button" class="an3-btn ghost" data-a="del" id="drDel">Удалить</button><button type="button" class="an3-btn ghost" data-a="x">Отмена</button></div>',(e,m)=>{
   const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
   if(a==='x'){m.hidden=true;return}
   if(a==='heat'){drHeatV=+b.dataset.h;drHeatPaint();return}
   if(a==='del'){an().dreams=dreams().filter(x=>x.id!==drId);persist();m.hidden=true;window.renderAnalytics();showToast('Мечта удалена');return}
   if(a==='save'||a==='more'){const name=$('drName').value.trim();if(!name){$('drSt').textContent='Напиши, чего хочется.';return}
    const o=dreams().find(x=>x.id===drId),d=o||{id:'d'+Date.now()+Math.floor(Math.random()*99),created:ST(),status:'open',ex:[]};
    d.name=name;d.price=Math.max(0,drMoney($('drPrice').value));d.pool=$('drPool').value||'__all';d.heat=drHeatV;d.note=$('drNote').value.trim();
    if(!o)dreams().push(d);persist();window.renderAnalytics();
    if(a==='more'&&!o){showToast('Записано. Давай следующую');openDr('',d.pool,d.heat);return}
    m.hidden=true;showToast('Мечта сохранена')}})}
 function drHeatPaint(){$('drHeat').innerHTML=HEAT.map((x,i)=>'<button type="button" data-a="heat" data-h="'+i+'" class="'+(i===drHeatV?'on':'')+'"><span>'+x+'</span><em>'+HEATN[i]+'</em></button>').join('')}
 function openDr(id,pool,heat){const m=drModal(),d=dreams().find(x=>x.id===id)||null;drId=d?d.id:'';
  $('drPool').innerHTML=[['__all','Все накопления (деньги + доступная доля инвестиций)'],...savKeys().map(k=>[k,accName(k)])].map(o=>'<option value="'+esc(o[0])+'">'+esc(o[1])+'</option>').join('');
  $('drTitle').textContent=d?'Изменить мечту':'Новая мечта';$('drName').value=d?d.name:'';$('drPrice').value=d&&d.price?d.price:'';$('drPool').value=d?(d.pool||'__all'):(pool||'__all');$('drNote').value=d?d.note||'':'';drHeatV=d?(d.heat==null?1:d.heat):(heat==null?1:heat);drHeatPaint();
  $('drSt').textContent='';$('drDel').style.display=d?'':'none';$('drMore').style.display=d?'none':'';m.hidden=false;setTimeout(()=>{try{$('drName').focus()}catch(e){}},50)}
 /* проверка обменом */
 let exQ=[],exI=0;
 function exModal(){return modalShell('an3DrEx','<small>ПРОВЕРКА ОБМЕНОМ</small><h3 id="exName"></h3><div class="dr-q" id="exTxt"></div><div class="ac" id="exAc"></div>',(e,m)=>{
   const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,d=dreams().find(x=>x.id===exQ[exI]);
   if(a==='x'){m.hidden=true;window.renderAnalytics();return}
   if(a==='edit'){m.hidden=true;openDr(exQ[exI]);return}
   if(a==='next'){exI++;exShow();return}
   if(!d)return;
   if(a==='yes'||a==='no'){(d.ex=d.ex||[]).push({d:ST(),y:a==='yes'});persist();
    $('exTxt').innerHTML=a==='yes'?'<b>Берёшь.</b> Значит, желание настоящее: оно стоит этого труда.':'<b>Жалко отдавать смены.</b> Возможно, это не так нужно, как казалось. Можно остудить мечту и вернуться к ней позже.';
    $('exAc').innerHTML=(a==='no'?'<button type="button" class="an3-btn ghost" data-a="cool">Остудить («когда-нибудь»)</button>':'')+(exI<exQ.length-1?'<button type="button" class="an3-btn" data-a="next">Следующая мечта</button>':'<button type="button" class="an3-btn" data-a="x">Готово</button>');return}
   if(a==='cool'){d.heat=0;persist();showToast('Мечта в «когда-нибудь»');b.style.display='none'}})}
 function exShow(){const m=exModal(),d=dreams().find(x=>x.id===exQ[exI]);if(!d){m.hidden=true;return}const R=drRate(),p=Number(d.price)||0;
  $('exName').textContent=d.name+(exQ.length>1?' ('+(exI+1)+' из '+exQ.length+')':'');
  if(!(p>0)){$('exTxt').innerHTML='Не указана цена, проверка без неё нечестная.';$('exAc').innerHTML='<button type="button" class="an3-btn" data-a="edit">Указать цену</button><button type="button" class="an3-btn ghost" data-a="x">Закрыть</button>'}
  else{const w=drShifts(p,R),h=drHours(p,R);$('exTxt').innerHTML='Представь: вместо '+(w?'<b>'+esc(w)+'</b> работы ('+esc(h)+', то есть '+rub(p)+' заработка)':'заработка в <b>'+rub(p)+'</b>')+' тебе дают не деньги, а это: <b>'+esc(d.name)+'</b>.<br>Согласен обменять?';$('exAc').innerHTML='<button type="button" class="an3-btn" data-a="yes">Да, стоит того</button><button type="button" class="an3-btn ghost" data-a="no">Нет, не очень</button>'}
  m.hidden=false}
 function startEx(id){const lim=ymd(new Date(Date.now()-30*864e5));
  exQ=id?[id]:dreams().filter(d=>d.status!=='done'&&d.price>0&&!((d.ex||[]).length&&d.ex[d.ex.length-1].d>=lim)).sort((a,b)=>(b.heat==null?1:b.heat)-(a.heat==null?1:a.heat)).map(d=>d.id);
  if(!exQ.length){showToast('Все желания проверены за последние 30 дней');return}exI=0;exShow()}
 /* исполнено */
 let dnId='';
 function dnModal(){return modalShell('an3DrDn','<small>МЕЧТА ИСПОЛНЕНА</small><h3 id="dnName"></h3><label>Сколько потратил, ₽<input id="dnCost" type="text" inputmode="numeric" placeholder="0"></label><label>Дата<input id="dnDate" type="date"></label><label>Что почувствовал (необязательно)<input id="dnNote" type="text" maxlength="100" placeholder="Одно предложение для себя"></label><div class="st" id="dnSt"></div><div class="ac"><button type="button" class="an3-btn" data-a="save">Исполнено</button><button type="button" class="an3-btn ghost" data-a="x">Отмена</button></div>',(e,m)=>{
   const a=e.target.dataset.a;if(!a)return;if(a==='x'){m.hidden=true;return}
   if(a==='save'){const d=dreams().find(x=>x.id===dnId);if(!d)return;const c=Math.max(0,drMoney($('dnCost').value)),R=drRate();
    d.status='done';d.doneDate=$('dnDate').value||ST();d.doneCost=c;d.doneNote=$('dnNote').value.trim();d.doneHours=R&&c>0?c/R.hr:null;persist();m.hidden=true;window.renderAnalytics();
    showToast('Мечта исполнена 🎉'+(d.pool&&d.pool!=='__all'?' Внеси расход со счёта «'+accName(d.pool)+'»':''))}})}
 function openDn(id){const m=dnModal(),d=dreams().find(x=>x.id===id);if(!d)return;dnId=id;$('dnName').textContent=d.name;$('dnCost').value=d.price||'';$('dnDate').value=ST();$('dnNote').value='';$('dnSt').textContent='';m.hidden=false}
 document.addEventListener('click',e=>{const t=e.target;if(!t||!t.closest)return;
  const h=t.closest('[data-dr-heat]');if(h){const d=dreams().find(x=>x.id===h.dataset.drHeat);if(d){const v=d.heat==null?1:d.heat;d.heat=v===0?1:v===3?0:v+1;persist();window.renderAnalytics()}return}
  const a=t.closest('[data-dr-a]');if(a){const id=a.dataset.id,d=dreams().find(x=>x.id===id);if(a.dataset.drA==='ex')startEx(id);else if(a.dataset.drA==='done')openDn(id);else if(a.dataset.drA==='undone'&&d){d.status='open';persist();window.renderAnalytics()}return}
  if(t.closest('#an3DrNew')){openDr('');return}if(t.closest('#an3DrChk')){startEx();return}
  const c=t.closest('[data-dr]');if(c)openDr(c.dataset.dr)});

 /* ===== ПОДСКАЗКИ ДНЯ: кандидаты ===== */
 window.__dailyTips=function(){
  const out=[],push=(id,prio,icon,title,text,go)=>out.push({id,prio,icon,title,text,go});
  try{ALL=ops();EV=evs()}catch(e){}
  const T=ST(),d30=ymd(new Date(Date.now()-30*864e5));
  try{const A=window.__avg30&&window.__avg30();if(A&&A.days&&A.days.length>2){const y=A.days[A.days.length-2],avg=A.exp;
   if(A.te>0&&y){push('spend_y',6,'💸','Вчерашние расходы','Вчера ушло '+rub(y.exp)+', обычно '+rub(avg)+' в день за 30 дней.'+(y.exp>avg*1.3?' Вчера дороже обычного: посмотри, на что.':y.exp<avg*.7?' Вчера вышло экономнее обычного.':''),'analytics:exp')}
   if(A.wd>0)push('earn_day',5,'💼','Заработок за рабочий день','В среднем '+rub(A.inc)+' за рабочий день за последние 30 дней. Рабочих дней: '+A.wd+'.','analytics:inc')}}catch(e){}
  try{const S=window.__shf;if(S){const l=S.list().map(x=>({s:x,c:S.calc(x)})).filter(x=>x.c),lk=l.filter(x=>x.c.perWork!=null&&x.s.date>=d30);
   if(lk.length>=2){let p=0,w=0,e=0,t=0;lk.forEach(x=>{p+=x.c.payout;w+=x.c.work/60;e+=x.c.exp;t+=x.c.total/60});if(w>0)push('rate',8,'⏱️','Твой рабочий час','За 30 дней доход за рабочий час '+rub(p/w)+', эффективный час '+rub(t>0?(p-e)/t:0)+'. Смен с доходом: '+lk.length+'.','analytics:shf')}
   const un=l.filter(x=>!x.c.linked&&x.s.date<ymd(new Date(Date.now()-864e5)));if(un.length)push('unlinked',9,'🔗',un.length+' '+(un.length===1?'смена':'смен')+' без дохода','К сменам не привязан доход, поэтому они не попадают в расчёт часа. Привяжи его: Аналитика → Смены.','analytics:shf')}}catch(e){}
  try{const open=dreams().filter(d=>d.status!=='done'),R=drRate(),can=open.filter(d=>d.price>0&&drBal(d.pool)>=d.price);
   if(!dreams().length)push('dr_none',7,'🌟','Запиши мечту','Список мечт пуст. Запиши, чего хочется: макбук, прыжок, дрифт. Потом выберешь то, что горит сильнее.','analytics:dr');
   if(can.length)push('dr_can',10,'🔥','Уже можно позволить','Денег хватает на: '+can.slice(0,3).map(d=>d.name).join(', ')+'. Какая мечта горит сильнее именно сейчас?','analytics:dr');
   const near=open.filter(d=>d.price>0&&drBal(d.pool)<d.price).map(d=>({d,p:drBal(d.pool)/d.price})).sort((a,b)=>b.p-a.p)[0];
   if(near&&near.p>=.4)push('dr_near',8,'🎯','Мечта близко','До «'+near.d.name+'» осталось '+rub(near.d.price-drBal(near.d.pool))+' ('+Math.round(near.p*100)+'% накоплено).','analytics:dr');
   const lim=ymd(new Date(Date.now()-30*864e5)),ut=open.filter(d=>d.price>0&&!((d.ex||[]).length&&d.ex[d.ex.length-1].d>=lim));
   if(ut.length)push('dr_test',6,'⚖️','Проверка обменом','«'+ut[0].name+'» стоит '+(R?'≈ '+drShifts(ut[0].price,R)+' работы':rub(ut[0].price))+'. Отдал бы столько смен за это?','analytics:dr')}catch(e){}
  try{const keys=savKeys(),S2=e=>keys.reduce((a,k)=>a+lvl(k,e),0),g=S2(T)-S2(d30);
   if(keys.length&&Math.abs(g)>0)push('sav',7,g>0?'🏦':'📉','Накопления за 30 дней',g>0?'Накопления выросли на '+rub(g)+' за 30 дней. Сейчас всего '+rub(S2(T))+'.':'Накопления за 30 дней уменьшились на '+rub(-g)+'. Сейчас всего '+rub(S2(T))+'.','analytics:sav');
   if(keys.includes('__invest')){const I=invState(T);if(I.opened&&I.unclaimed.length)push('inv_bonus',9,'🎁','Бонус с инвестиций','Достигнута ступень вложенного капитала: доступен бонус +'+I.R.bonus+'% прибыли. Сейчас на цели можно '+rub(I.avail)+'.','analytics:sav');
    else if(I.next)push('inv_next',5,'🌱','Следующая ступень капитала','До ступени '+rub(I.next)+' осталось вложить '+rub(I.next-I.inv)+'. Прибыль сейчас '+rub(I.profit)+'.','analytics:sav')}}catch(e){}
  try{const ow=debtNow('owed');if(ow>0){const p30=ALL.filter(o=>o.type==='debtPayment'&&o.date>d30).reduce((a,o)=>a+o.amount,0);push('debt',7,'🧾','Долги','Общий долг '+rub(ow)+'. За 30 дней отдано '+rub(p30)+(p30>0?'. Так держать.':': платежей не было.'),'debts')}}catch(e){}
  try{const me=Number(state.monthlyExpenses)||0,cu=accAt('cushion',T);if(me>0&&cu>0)push('cushion',6,'🛟','Подушка безопасности','Подушки хватит примерно на '+(cu/me).toFixed(1).replace('.',',')+' мес. обычных расходов. Цель — 3–6 месяцев.','analytics:stb')}catch(e){}
  /* бюджет и оценка периода: считаем по текущему месяцу */
  try{const sv=[period,mo,acc,cat,ALL,EV];try{period='month';mo=0;acc='all';cat='all';ALL=ops();EV=evs();
   const r=range(),pr=prevRange(r);
   budIns(r,pr).forEach(x=>{const bad=x.t==='bad',nm=(x.h.match(/«([^»]+)»/)||[])[1]||'';push((bad?'bud_over:':'bud_warn:')+nm,bad?10:9,bad?'🚨':'⚠️',x.h,x.s,'analytics:bud')});
   const B=budRows(r,pr),lim=B.rows.filter(x=>x.lim>0),L=lim.reduce((a,x)=>a+x.lim,0),live=liveM(),el=days(r),dim=lastDay(r.vd.getFullYear(),r.vd.getMonth());
   if(!L)push('bud_none',8,'🧮','Бюджет без лимитов','Лимиты не заданы, поэтому бюджет ничего не подсказывает. Задай их по средним тратам: Аналитика → Бюджет → «Предложить лимиты».','analytics:bud');
   else if(live&&el>=5){const lf=lim.reduce((a,x)=>a+x.fact,0),fc=lf/el*dim;if(fc>L)push('bud_fc',9,'📈','Прогноз бюджета','При текущем темпе к концу месяца выйдет '+rub(fc)+' при лимите '+rub(L)+'. Перерасход ≈ '+rub(fc-L)+'. Ещё есть время скорректировать.','analytics:bud');else if(fc<L*.9)push('bud_ok',4,'✅','Бюджет в порядке','Идёшь с запасом: прогноз '+rub(fc)+' при лимите '+rub(L)+'.','analytics:bud')}
   const nol=B.rows.filter(x=>x.lim<=0&&x.fact>0).sort((a,b)=>b.fact-a.fact)[0];if(L&&nol&&nol.fact>=1500)push('bud_nolim',5,'🧩','Трата вне бюджета','«'+nol.name+'» ('+rub(nol.fact)+' за месяц) не входит в лимиты. Задай лимит или оставь без него осознанно.','analytics:bud');
   if(live&&el>=7)B.rows.filter(x=>x.prev>0&&x.fact>x.prev*el/dim*1.4&&x.fact>=2000).sort((a,b)=>b.fact-a.fact).slice(0,1).forEach(x=>push('bud_up:'+x.name,6,'🔺','Категория растёт','«'+x.name+'»: '+rub(x.fact)+' за '+el+' дн., на '+Math.round((x.fact/(x.prev*el/dim)-1)*100)+'% выше прошлого месяца за тот же срок.','analytics:bud'));
   secSum(r,pr);const P=window.__scoreParts;
   if(P&&P.parts&&P.parts.length){const ps=P.parts.slice().sort((a,b)=>a.v-b.v),w=ps[0],bst=ps[ps.length-1];
    if(w.v<70)push('score_weak',9,'📊','Что подтянуть: '+w.n,'Показатель «'+w.n+'» сейчас '+w.v+' из 100. '+w.t,'analytics:sum');
    if(bst.v>=85&&bst!==w)push('score_best',3,'🏆','Сильная сторона: '+bst.n,'«'+bst.n+'» — '+bst.v+' из 100. Так держать.','analytics:sum');
    push('score_tot',4,'🎯','Оценка периода','Оценка текущего месяца: '+P.total+' из 100. Слабее всего «'+w.n+'», сильнее всего «'+bst.n+'».','analytics:sum')}
  }finally{[period,mo,acc,cat,ALL,EV]=sv}}catch(e){}
  /* смены: на что можно повлиять */
  try{const S=window.__shf;if(S){const l=S.list().map(x=>({s:x,c:S.calc(x)})).filter(x=>x.c),r30=l.filter(x=>x.s.date>=d30);
   if(r30.length>=2){const W=r30.reduce((a,x)=>a+x.c.wait,0),RD=r30.reduce((a,x)=>a+x.c.road,0),TT=r30.reduce((a,x)=>a+x.c.total,0),WK=r30.reduce((a,x)=>a+x.c.work,0),lk=r30.filter(x=>x.c.perWork!=null);
    if(W>=90)push('shf_wait',8,'⏳','Ожидание съедает время','За 30 дней ожидание — '+(Math.round(W/6)/10).toString().replace('.',',')+' ч без оплаты. Уточняй готовность объекта до выезда, это время можно сократить.','analytics:shf');
    if(TT>0&&RD/TT>.35)push('shf_road',7,'🚗','Дорога занимает много','Дорога — '+Math.round(RD/TT*100)+'% времени смен за 30 дней. Когда есть выбор, объединяй объекты по районам.','analytics:shf');
    if(TT>0&&WK/TT<.5)push('shf_share',7,'🕒','Полезное время смены','Рабочее время — только '+Math.round(WK/TT*100)+'% смены. Чем выше доля, тем ближе эффективный час к доходу за рабочий час.','analytics:shf');
    const PY=lk.reduce((a,x)=>a+x.c.payout,0),EX=lk.reduce((a,x)=>a+x.c.exp,0);if(PY>0&&EX/PY>.12)push('shf_exp',7,'🧾','Расходы на работу','Они составляют '+Math.round(EX/PY*100)+'% выплат за 30 дней. Посмотри, что можно оптимизировать: топливо, еда, парковка.','analytics:shf');
    const g=new Map();lk.forEach(x=>{S.tagsOf(x.s).forEach(t=>{const o=g.get(t)||{p:0,w:0,n:0};o.p+=x.c.payout;o.w+=x.c.work/60;o.n++;g.set(t,o)})});
    const ts=[...g].filter(([k,o])=>o.n>=2&&o.w>0).map(([k,o])=>({k,per:o.p/o.w})).sort((a,b)=>b.per-a.per);
    if(ts.length>=2&&ts[0].per>ts[ts.length-1].per*1.25)push('shf_tag',8,'🤝','Где выгоднее работать','С «'+ts[0].k+'» доход за рабочий час '+rub(ts[0].per)+', с «'+ts[ts.length-1].k+'» — '+rub(ts[ts.length-1].per)+'. Бери больше работы, где час стоит дороже.','analytics:shf')}
   const d60=ymd(new Date(Date.now()-60*864e5)),a1=l.filter(x=>x.c.perWork!=null&&x.s.date>=d30),a0=l.filter(x=>x.c.perWork!=null&&x.s.date>=d60&&x.s.date<d30),ag=a=>{const p=a.reduce((t,x)=>t+x.c.payout,0),w=a.reduce((t,x)=>t+x.c.work/60,0);return w>0?p/w:null},c1=ag(a1),c0=ag(a0);
   if(a1.length>=2&&a0.length>=2&&c0>0&&Math.abs(c1/c0-1)>=.1)push('shf_trend',7,c1>c0?'📈':'📉','Час подорожал или подешевел','Доход за рабочий час '+(c1>c0?'вырос':'снизился')+' на '+Math.round(Math.abs(c1/c0-1)*100)+'% к предыдущим 30 дням ('+rub(c0)+' → '+rub(c1)+').','analytics:shf');
   const last=l.map(x=>x.s.date).sort().pop();if(last){const dd=Math.floor((Date.now()-new Date(last+'T12:00:00').getTime())/864e5);if(dd>=4)push('shf_gap',6,'📅',dd+' дн. без смен','Последняя смена была '+dd+' дн. назад. Если это отдых, хорошо; если нет заказов, самое время написать постоянным заказчикам.','analytics:shf')}}}catch(e){}
  /* поведение: накопления, теги, пауза, неделя, структура трат */
  try{const inc30=ALL.filter(o=>o.type==='income'&&o.date>d30),I30=inc30.reduce((a,o)=>a+o.amount,0),keys=savKeys(),S2=e=>keys.reduce((a,k)=>a+lvl(k,e),0),g=S2(T)-S2(d30);
   if(I30>0&&keys.length){const rate=g/I30;if(rate<.1)push('sav_low',8,'🐖','Откладываешь мало','За 30 дней отложено '+Math.round(Math.max(0,rate)*100)+'% дохода. Хотя бы 10–20% с каждого поступления делают накопления заметными.','analytics:sav');else if(rate>=.25)push('sav_high',4,'💪','Отличный темп накоплений','За 30 дней отложено '+Math.round(rate*100)+'% дохода. Так капитал и мечты приближаются быстрее.','analytics:sav')}
   const notag=(state.incomes||[]).filter(i=>i.date>d30&&!(i.tags&&i.tags.length)).length+(state.records||[]).filter(i=>i.date>d30&&!(i.tags&&i.tags.length)).length;
   if(notag>=3)push('tags',6,'🏷️',notag+' доходов без тега','Теги — это люди, с кем ты работал. Без них таблица «С кем работал» не покажет, где выгоднее. Добавляй тег при внесении дохода.','analytics:shf');
   const li=ALL.filter(o=>o.type==='income').map(o=>o.date).sort().pop();if(li){const dd=Math.floor((Date.now()-new Date(li+'T12:00:00').getTime())/864e5);if(dd>=5)push('inc_gap',6,'⏸️',dd+' дн. без дохода','Последний доход был '+dd+' дн. назад. Если это пауза, держись плана расходов и бюджета.','analytics:inc')}
   const d7=ymd(new Date(Date.now()-7*864e5)),d14=ymd(new Date(Date.now()-14*864e5)),ex=ALL.filter(o=>o.type==='expense'),e7=ex.filter(o=>o.date>d7).reduce((a,o)=>a+o.amount,0),p7=ex.filter(o=>o.date>d14&&o.date<=d7).reduce((a,o)=>a+o.amount,0);
   if(p7>0&&e7>p7*1.3&&e7-p7>1500)push('spend_week',7,'🧯','Расходы за неделю выросли','Эта неделя: '+rub(e7)+', прошлая: '+rub(p7)+'. Посмотри, что изменилось.','analytics:exp');
   const gc=groupsOf(ex.filter(o=>o.date>d30),o=>o.categoryName||'Без категории'),tot=[...gc.values()].reduce((a,b)=>a+b,0),top=[...gc].sort((a,b)=>b[1]-a[1])[0];
   if(top&&tot>5000&&top[1]/tot>=.35)push('top_cat',6,'🔍','Главная статья расходов','«'+top[0]+'» — '+Math.round(top[1]/tot*100)+'% всех трат за 30 дней ('+rub(top[1])+'). Это самое выгодное место, где можно сократить.','analytics:exp')}catch(e){}
  const V=state.visits||{},FEAT=[['an:dr','Мечты','Записывай желания и проверяй их обменом на смены.','analytics:dr'],['an:shf','Смены','Доход за рабочий час и эффективный час по сменам.','analytics:shf'],['an:stb','Устойчивость','Сколько месяцев ты проживёшь на подушке.','analytics:stb'],['an:dist','План/факт','Совпадает ли фактическое распределение дохода с планом.','analytics:dist'],['an:bud','Бюджет','Лимиты по категориям и среднее за 3 месяца.','analytics:bud'],['an:cap','Капитал','Чистый капитал и его состав.','analytics:cap'],['an:sav','Накопления','Что можно тратить на цели и мечты.','analytics:sav'],['an:cf','Cash Flow','Откуда пришли деньги и куда ушли.','analytics:cf'],['debts','Долги','Быстрые операции по долгам и история платежей.','debts']];
  try{const st=FEAT.map(f=>{const v=V[f[0]],days=v?Math.floor((Date.now()-new Date(v+'T12:00:00').getTime())/864e5):999;return {f,days}}).filter(x=>x.days>=10).sort((a,b)=>b.days-a.days)[0];
   if(st)push('forgot',st.days>=30?9:7,'🧭',st.days>=999?'Ты ещё не открывал «'+st.f[1]+'»':'«'+st.f[1]+'»: давно не заходил',(st.days>=999?'':'Последний раз '+st.days+' дн. назад. ')+st.f[2],st.f[3])}catch(e){}
  [['motiv1','Каждая запись — это контроль. Ты уже делаешь то, чего большинство не делает: знаешь, куда уходят деньги.'],['motiv2','Нерегулярный доход не мешает копить: откладывай долю с каждого поступления, а не сумму в месяц.'],['motiv3','Капитал работает, пока ты его не трогаешь. Трать прибыль, а вложенное оставляй расти.'],['motiv4','Мечта, которую ты проверил обменом на смены, ценнее мечты, купленной на эмоциях.'],['motiv5','Маленький шаг сегодня весит больше, чем идеальный план на потом.']].forEach(m=>push(m[0],1,'✨','Мысль дня',m[1],''));
  return out};
 function availCard(e,keys){
  const hasInv=keys.includes('__invest'),cash=keys.filter(k=>k!=='__invest').reduce((a,k)=>a+lvl(k,e),0),lk=hasInv?ivAt(e,'locked'):0,I=hasInv?invState(e):null,av=I?I.avail:0,row=(n,v,sub,cls)=>'<div class="av-row'+(cls?' '+cls:'')+'"><div><b>'+n+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</div><span>'+rub(v)+'</span></div>';
  let h='<div class="an3-card">'+secHead('Состав и доступность','что можно тратить на цели')+row('Деньги на счетах',cash,'накопительные счета');
  if(hasInv)h+=row('Инвестиции: доступные',I.val,'вложено '+rub(I.cA)+' · прибыль '+rub(I.profit))+row('Инвестиции: торгуемые',I.tr,'вывод закрыт, на цели не идут')+row('Инвестиции: заблокированные',lk,'нельзя вывести, на цели не идут');
  h+=row('Доступно на цели и мечты',cash+av,hasInv?(I.opened?('деньги + '+Math.round(I.frac)+'% прибыли'+(av>0?' ('+rub(av)+')':'')):'деньги; инвестиции пока копятся'):'деньги на накопительных счетах','tot');
  if(hasInv){const R=I.R;
   h+='<p class="av-note">'+(I.opened?'Базовая доля: '+R.pct+'% прибыли'+(I.unclaimed.length?' и бонус +'+R.bonus*I.unclaimed.length+'% за достигнутые ступени':'')+'. ':'Доля прибыли откроется, когда вложено '+rub(R.open)+' (осталось '+rub(Math.max(0,R.open-I.inv))+'). ')+'Тратится только прибыль, вложенный капитал продолжает работать.</p>';
   if(R.steps.length){h+='<div class="av-steps">'+R.steps.map(x=>{const got=I.inv>=x,cl=R.claimed[x],st=cl?'<em class="ok">бонус получен</em>':got?'<button type="button" class="dr-b go" data-inv-claim="'+x+'">Забрал бонус +'+R.bonus+'%</button>':'<em>ещё '+rub(x-I.inv)+'</em>';return '<div class="st'+(got?' got':'')+(cl?' cl':'')+'"><span>'+(got?'🎁':'🔒')+' '+rub(x)+'</span>'+st+'</div>'}).join('')+'</div>'}}
  return h+'<button type="button" class="an3-btn ghost" id="an3InvRule">Настроить правило</button></div>'}
 document.addEventListener('click',e=>{const t=e.target;if(!t||!t.closest)return;if(t.closest('#an3InvRule')){openSav();return}
  const c=t.closest('[data-inv-claim]');if(c){const R=invRule();an().invRule=Object.assign({},R,{claimed:Object.assign({},R.claimed,{[c.dataset.invClaim]:ST()})});persist();window.renderAnalytics();showToast('Бонус отмечен как использованный');return}
  const u=t.closest('.av-steps .st.cl');if(u){const x=(u.querySelector('span').textContent.replace(/[^\d]/g,''));const R=invRule(),cl=Object.assign({},R.claimed);delete cl[x];an().invRule=Object.assign({},R,{claimed:cl});persist();window.renderAnalytics()}});
 /* ---------- возврат к плану ---------- */
 const RET_ORDER=['alimony','banks','people','cushion','rent','investments','charity','wantsLarge','wantsSmall'];
 function retPlan(from,to){const D=distCalc(from,to),acc=accountOptions().map(o=>o[1]),need=D.rows.filter(x=>x.k!=='buffer'&&x.p-x.f>=1&&acc.includes(x.k)).map(x=>({k:x.k,n:x.n,need:x.p-x.f,debt:Math.max(0,Number((state.reserveDebtByAccount||{})[x.k])||0)}));
  need.sort((a,b)=>{const ia=RET_ORDER.indexOf(a.k),ib=RET_ORDER.indexOf(b.k);return (ia<0?99:ia)-(ib<0?99:ib)});return need}
 function retFill(need,cap){let left=cap;need.forEach(x=>{const v=Math.max(0,Math.min(x.need,left));x.give=Math.floor(v);left-=x.give});return need}
 function retHtml(m){const need=m._need,buf=accountBalance('buffer'),tot=need.reduce((a,x)=>a+x.need,0);
  return '<small>ВОЗВРАТ К ПЛАНУ</small><h3>Перевод из Буфера</h3><p style="margin:2px 0 10px;font-size:12px;line-height:1.4;color:#8ea0bd">В Буфере сейчас <b style="color:#fff">'+rub(buf)+'</b>. Недофинансировано всего '+rub(tot)+'. Если скоро будет доход, переведи столько, сколько не нужно на ближайшие траты.</p>'
  +'<label class="ret-l">Сколько перевести из Буфера, ₽<input id="retCap" type="number" inputmode="numeric" min="0" step="1" value="'+Math.min(buf,tot)+'"></label>'
  +'<div id="retRows">'+need.map((x,i)=>'<div class="ret-r"><div><b>'+esc(x.n)+'</b><em>не хватает '+rub(x.need)+(x.debt>0?' · долг резерву '+rub(x.debt):'')+'</em></div><input type="number" inputmode="numeric" min="0" step="1" data-ri="'+i+'" value="'+x.give+'"></div>').join('')+'</div>'
  +'<div class="ret-t" id="retTot"></div><div class="status" id="retSt" style="min-height:16px;color:#ffb199;font-size:12px"></div>'
  +'<button type="button" class="an3-btn" id="retGo">Перевести</button><button type="button" class="an3-btn ghost" id="retNo">Отмена</button>'}
 function retSum(m){let t=0;m.querySelectorAll('[data-ri]').forEach(i=>{t+=Math.max(0,Number(i.value)||0)});m.querySelector('#retTot').innerHTML='К переводу: <b>'+rub(t)+'</b> · останется в Буфере <b>'+rub(accountBalance('buffer')-t)+'</b>';return t}
 function openRet(from,to){
  let m=document.getElementById('an3Ret');if(m)m.remove();
  m=modalShell('an3Ret','',(e,mm)=>{const t=e.target;if(!t.closest)return;
   if(t.closest('#retNo')){mm.hidden=true;return}
   if(t.closest('#retGo')){
    const rows=[...mm.querySelectorAll('[data-ri]')].map(i=>({x:mm._need[Number(i.dataset.ri)],v:Math.max(0,Math.round(Number(i.value)||0))})).filter(o=>o.v>0),tot=rows.reduce((a,o)=>a+o.v,0),st=mm.querySelector('#retSt');
    if(!tot){st.textContent='Укажи сумму больше нуля.';return}
    if(tot>accountBalance('buffer')+0.0001){st.textContent='В Буфере только '+fmt(accountBalance('buffer'))+'. Счёт не может уйти в минус.';return}
    const nm=accountOptions().find(a=>a[1]==='buffer'),date=new Date().toLocaleDateString('en-CA');state.transfers=state.transfers||[];let n=0;
    rows.forEach(o=>{const k=o.x.k,to2=accountOptions().find(a=>a[1]===k),debt=Math.max(0,Number((state.reserveDebtByAccount||{})[k])||0),rep=Math.min(debt,o.v);
     setAccountBalance('buffer',accountBalance('buffer')-o.v);setAccountBalance(k,accountBalance(k)+o.v);if(rep>0)adjustReserveDebtForAccount(k,-rep);
     state.transfers.push({id:'tr_'+Date.now()+'_'+(n++),type:'transfer',fromKey:'buffer',fromName:nm?nm[0]:'Буфер',toKey:k,toName:to2?to2[0]:k,amount:o.v,date,comment:'Возврат к плану',reserveDebtDelta:0,reserveDebtRepaid:rep,debtAccountKey:'buffer',debtAccountRecorded:true,createdAt:new Date().toISOString()})});
    persist();mm.hidden=true;renderDashboard();renderDebts();refreshOpeningForm();renderHistory();renderReserveDebtBreakdown();window.renderAnalytics();showToast('Возвращено к плану: '+fmt(tot))}});
  m._need=retPlan(from,to);const buf=accountBalance('buffer'),tot=m._need.reduce((a,x)=>a+x.need,0);retFill(m._need,Math.min(buf,tot));
  m.querySelector('.sh').innerHTML=retHtml(m);retSum(m);m.hidden=false;
  m.addEventListener('input',e=>{const t=e.target;if(t.id==='retCap'){retFill(m._need,Math.max(0,Number(t.value)||0));m.querySelectorAll('[data-ri]').forEach(i=>{i.value=m._need[Number(i.dataset.ri)].give})}retSum(m)})}
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#an3Return');if(b)openRet(b.dataset.from,b.dataset.to)});
 /* ---------- наставник: сигналы из аналитики ---------- */
window.__coachForecast=function(){try{ALL=ops();const n=new Date(),D=distCalc(ymd(new Date(n.getTime()-90*864e5)),ymd(n)),r=D.rows.find(x=>x.k==='cushion')||{p:0,f:0};return {inc:D.inc,p:r.p,f:r.f}}catch(e){return null}};
 window.__coachSignals=function(){
  const out=[];
  try{ALL=ops();EV=evs();const n=new Date(),from=ymd(new Date(n.getFullYear(),n.getMonth(),1)),to=ymd(n),D=distCalc(from,to),buf=accountBalance('buffer'),ACC=accountOptions().map(o=>o[1]);
   const un=D.rows.filter(x=>x.k!=='buffer'&&ACC.includes(x.k)&&x.p-x.f>=1),OB=['alimony','people','banks'],ob=un.filter(x=>OB.includes(x.k)),ot=un.filter(x=>!OB.includes(x.k));
   if(ob.length){const t=ob.reduce((a,x)=>a+x.p-x.f,0);out.push({id:'under_oblig',urg:82,tag:'debt',icon:'⚠️',title:'Верни обязательствам '+rub(t),text:ob.map(x=>x.n+' −'+rub(x.p-x.f)).join(', ')+'. '+(buf>0?'В Буфере сейчас '+rub(buf)+': можно вернуть часть переводом.':'Буфер пуст, поэтому вернёшь из ближайшего дохода.'),go:'analytics:dist',btn:'Вернуть к плану'})}
   if(ot.length&&buf>0){const t=ot.reduce((a,x)=>a+x.p-x.f,0);out.push({id:'under_other',urg:40,tag:'control',icon:'↩️',title:'Недофинансировано '+rub(t),text:ot.slice(0,3).map(x=>x.n+' −'+rub(x.p-x.f)).join(', ')+'. Если в Буфере есть лишнее, верни к плану.',go:'analytics:dist',btn:'Открыть'})}
  }catch(e){}
  try{const W={unlinked:[62,'income','Привязать доход'],inv_bonus:[55,'invest','Открыть'],dr_can:[58,'dreams','Открыть'],dr_none:[45,'dreams','Записать'],bud_none:[50,'control','Задать лимиты'],bud_fc:[68,'control','Открыть'],sav_low:[52,'cushion','Открыть'],debt:[40,'debt','Открыть'],cushion:[38,'cushion','Открыть'],score_weak:[48,'control','Открыть'],spend_week:[44,'control','Открыть'],bud_nolim:[42,'control','Открыть']};
   (window.__dailyTips?window.__dailyTips():[]).forEach(t=>{const w=W[t.id];if(w)out.push({id:t.id,urg:w[0],tag:w[1],icon:t.icon,title:t.title,text:t.text,go:t.go,btn:w[2]})})}catch(e){}
  return out};
 function secSav(r,pr){
  let keys=savKeys();if(acc!=='all')keys=keys.includes(acc)?[acc]:[];
  const cfg='<button type="button" class="an3-btn ghost" id="an3SavCfg">Настроить накопительные счета</button>';
  let gl='<div class="an3-card">'+secHead('Цели','нажмите — изменить')+(goals().length?goals().map(goalCard).join(''):'<div class="an3-empty">Целей пока нет. Задайте первую — аналитика покажет прогресс и дату достижения.</div>')+'<button type="button" class="an3-btn" id="an3GoalNew">Новая цель</button></div>';
  if(!keys.length)return '<div class="an3-card"><div class="an3-empty">'+(acc==='all'?'Не выбраны накопительные счета.':'Выбранный счёт не входит в накопления.')+'</div>'+(acc==='all'?cfg:'')+'</div>'+gl;
  const e0=prevDay(r.from),e1=r.to,S=e=>keys.reduce((a,k)=>a+lvl(k,e),0),s1=S(e1),s0=S(e0),g=s1-s0;
  const gp=pr?S(pr.to)-S(prevDay(pr.from)):null,mo=Math.max(.1,days(r)/30.4),pace=g/mo,pacep=pr?gp/Math.max(.1,days(pr)/30.4):null;
  const inc=ALL.filter(o=>o.type==='income'&&inR(o,r)).reduce((a,o)=>a+o.amount,0),rate=inc>0?g/inc:null;
  const bk=buckets(r),lv=levels(S,bk,r),inc_=lv.map((v,i)=>v-(i?lv[i-1]:s0));
  let h='<div class="an3-card an3-bhero '+(g>=0?'good':'bad')+'"><small>'+(acc==='all'?'ВСЕГО НАКОПЛЕНО':'НАКОПЛЕНО · '+esc(accName(acc)).toUpperCase())+'</small><b>'+rub(s1)+'</b><p>За период: '+dl(s1,s0,true)+'<span class="pp">Темп: <b>'+sg(pace)+'</b> в месяц'+(pacep!==null?' · раньше '+sg(pacep):'')+'</span></p></div>';
  h+='<div class="an3-kg">'+kpi('Прирост за период',sg(g),dl(g,gp,true))+kpi('Темп в месяц',sg(pace),dd(pace,pacep,true,x=>rub(x)))+kpi('Отложено с дохода',rate===null?'—':pfmt(rate),'<em class="an3-d">доход '+rub(inc)+'</em>')+kpi('Доля в активах',(()=>{const c=capParts(e1).A;return c>0?Math.round(Math.min(1,s1/c)*100)+'%':'—'})(),'<em class="an3-d">от всех активов</em>')+'</div>';
  if(acc==='all')h+=availCard(e1,keys);
  h+='<div class="an3-card">'+secHead('Рост накоплений',period==='month'?'по дням':'по месяцам')+lineChart(bk,lv,'#37b6f5')+'</div>';
  h+='<div class="an3-card">'+secHead('Прирост по '+(period==='month'?'дням':'месяцам'),'нажмите — операции')+sbars(bk,inc_,{f:v=>(v<0?'−':'+')+kfmt(v)})+'</div>';
  h+=gl;
  h+='<div class="an3-card">'+secHead('По счетам','нажмите — операции')+'<div class="an3-tbl">'+tblHead('Счёт')+keys.map(k=>tblRow(accName(k),lvl(k,e1),lvl(k,e0),k==='__invest'?{go:'invest'}:{type:'',period:'all',acc:k},s1>0?Math.round(lvl(k,e1)/s1*100)+'% накоплений':'')).join('')+'</div>'+(acc==='all'?cfg:'')+'</div>';
  return h}
 /* ================= STABILITY ================= */
 function baseExp(to){const from=shift(to,-3),l=ALL.filter(o=>o.type==='expense'&&o.date>from&&o.date<=to),first=ALL.reduce((a,o)=>!a||o.date<a?o.date:a,''),span=first?Math.max(1,Math.min(3,((new Date(to+'T12:00:00')-new Date(first+'T12:00:00'))/864e5)/30.4)):3,v=sum(l)/span;return v>0?v:(Number(state.monthlyExpenses)||0)}
 function met(rg){
  const fl=t=>ALL.filter(o=>o.type===t&&inR(o,rg)&&accOk(o)),inc=sum(fl('income')),exp=sum(fl('expense')),pay=sum(fl('debtPayment')),base=baseExp(rg.to),cush=accAt('cushion',rg.to),liq=totAt(rg.to),ow=owAt(rg.to);
  return {inc,exp,pay,base,cush,liq,ow,rate:inc>0?(inc-exp)/inc:null,dti:inc>0?pay/inc:null,resM:base>0?cush/base:0,liqM:base>0?liq/base:0,ann:inc>0?ow/(inc*365/days(rg)):null}}
 function stbScore(m){const a=Math.min(Math.max(m.resM,0)/6,1)*40,b=m.rate===null?0:Math.min(Math.max(m.rate,0)/.2,1)*30,c=m.dti===null?(m.pay>0?0:30):(m.dti<=.1?30:m.dti>=.4?0:30*(1-(m.dti-.1)/.3));return {a:Math.round(a),b:Math.round(b),c:Math.round(c),t:Math.round(a)+Math.round(b)+Math.round(c)}}
 function monthList(r){const end=new Date(r.to+'T12:00:00'),n=(period==='year'||period==='all')?12:6,first=ALL.reduce((a,o)=>!a||o.date<a?o.date:a,''),out=[];
  for(let i=n-1;i>=0;i--){const d=new Date(end.getFullYear(),end.getMonth()-i,1),ym=d.getFullYear()+'-'+pad(d.getMonth()+1);if(first&&ym<first.slice(0,7))continue;out.push({ym,from:ym+'-01',to:ymd(new Date(d.getFullYear(),d.getMonth()+1,0)),label:MS[d.getMonth()],period:'ym:'+ym})}
  return out.length?out:[{ym:r.to.slice(0,7),from:r.to.slice(0,8)+'01',to:r.to,label:MS[Number(r.to.slice(5,7))-1],period:'ym:'+r.to.slice(0,7)}]}
 function secStb(r,pr){
  const m=met(r),pm=pr?met(pr):null,sc=stbScore(m),ps=pm?stbScore(pm):null,g=sc.t>=80?['Отлично','#37b6f5']:sc.t>=60?['Хорошо','#5fc8f5']:sc.t>=40?['Есть над чем поработать','#ffa88f']:['Нужно внимание','#FC734D'],circ=2*Math.PI*44;
  const f0=x=>rub(x);
  /* advice */
  const need=[[sc.a/40,'cush'],[sc.b/30,'save'],[sc.c/30,'debt']].sort((a,b)=>a[0]-b[0])[0];let adv='';
  if(need[1]==='cush'){const tm=m.resM<3?3:6,gap=Math.max(0,m.base*tm-m.cush);adv='Подушка покрывает '+mfmt(m.resM)+' мес. расходов. Чтобы дойти до '+tm+' мес., нужно ещё '+rub(gap)+'.'}
  else if(need[1]==='save'){const gap=m.inc>0?Math.max(0,m.inc*.2-(m.inc-m.exp)):0;adv=m.rate===null?'Нет доходов за период — норму сбережений посчитать нельзя.':'Норма сбережений '+pfmt(m.rate)+' при цели 20%. Нужно откладывать ещё '+rub(gap)+' за период.'}
  else adv='Платежи по долгам — '+(m.dti===null?'—':pfmt(m.dti))+' дохода при норме до 30%. Закрытие самого дорогого долга быстрее всего снизит нагрузку.';
  let h='<div class="an3-card an3-score"><div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="bg"/><circle cx="50" cy="50" r="44" class="fg" stroke="'+g[1]+'" stroke-dasharray="'+(circ*sc.t/100).toFixed(1)+' '+circ.toFixed(1)+'" transform="rotate(-90 50 50)"/></svg><div class="rt"><b>'+sc.t+'</b><small>из 100</small></div></div><div class="sc-r"><small>ФИНАНСОВАЯ УСТОЙЧИВОСТЬ</small><b style="color:'+g[1]+'">'+g[0]+'</b>'
   +'<div class="sc-l"><span>Подушка</span><i style="--w:'+Math.round(sc.a/40*100)+'%"></i><em>'+sc.a+'/40</em></div><div class="sc-l"><span>Сбережения</span><i style="--w:'+Math.round(sc.b/30*100)+'%"></i><em>'+sc.b+'/30</em></div><div class="sc-l"><span>Долги</span><i style="--w:'+Math.round(sc.c/30*100)+'%"></i><em>'+sc.c+'/30</em></div></div></div>';
  h+='<div class="an3-card an3-next"><small>ВАШ СЛЕДУЮЩИЙ ШАГ'+(ps?' · балл '+(sc.t>=ps.t?'вырос':'снизился')+' на '+Math.abs(sc.t-ps.t):'')+'</small><p>'+esc(adv)+'</p></div>';
  /* metric cards */
  const mc=(t,big,sub,pctBar,tone,delta,tp)=>'<div class="an3-card an3-mc '+tone+' an3-tap"'+tap(tp)+'><div class="mh"><span>'+t+'</span>'+delta+'</div><b>'+big+'</b><div class="bar"><i style="width:'+Math.max(0,Math.min(100,pctBar)).toFixed(1)+'%"></i></div><small>'+sub+'</small></div>';
  h+=mc('Подушка безопасности',mfmt(m.resM)+' мес.','Подушка '+rub(m.cush)+' · расходы ≈ '+rub(m.base)+'/мес · цель 6 мес. · все счета ≈ '+mfmt(m.liqM)+' мес.',m.resM/6*100,m.resM>=6?'good':m.resM>=3?'warn':'bad',dd(m.resM,pm?pm.resM:null,true,x=>mfmt(x)+' мес.'),{type:'',period:'all',acc:'cushion'});
  h+=mc('Долговая нагрузка',m.dti===null?'—':pfmt(m.dti),'Платежи '+rub(m.pay)+' за период · норма до 30% дохода · долги '+rub(m.ow)+(m.ann!==null?' ('+mfmt(m.ann)+' годовых доходов)':''),m.dti===null?0:m.dti/.4*100,m.dti===null||m.dti<=.3?'good':m.dti<=.4?'warn':'bad',dd(m.dti||0,pm?(pm.dti||0):null,false,x=>pfmt(x)),{type:'debtPayment',period:hp()});
  h+=mc('Норма сбережений',m.rate===null?'—':pfmt(m.rate),'Доход '+rub(m.inc)+' · расход '+rub(m.exp)+' · цель 20%',m.rate===null?0:Math.max(0,m.rate)/.2*100,m.rate===null?'warn':m.rate>=.2?'good':m.rate>=.1?'warn':'bad',dd(m.rate||0,pm?(pm.rate||0):null,true,x=>pfmt(x)),{type:'',period:hp()});
  /* charts */
  const ml=monthList(r),mm=ml.map(b=>{const fl=t=>ALL.filter(o=>o.type===t&&inR(o,b)&&accOk(o)),inc=sum(fl('income')),exp=sum(fl('expense')),pay=sum(fl('debtPayment')),base=baseExp(b.to>ST()?ST():b.to),cu=accAt('cushion',b.to>ST()?ST():b.to);return {inc,exp,pay,rate:inc>0?(inc-exp)/inc:null,dti:inc>0?pay/inc:null,res:base>0?cu/base:0}});
  h+='<div class="an3-card">'+secHead('Норма сбережений','по месяцам · цель 20%')+sbars(ml,mm.map(x=>(x.rate||0)*100),{unit:'%',ref:20,refLabel:'цель 20%',bad:v=>v<10})+'</div>';
  h+='<div class="an3-card">'+secHead('Долговая нагрузка','по месяцам · норма до 30%')+sbars(ml,mm.map(x=>(x.dti||0)*100),{unit:'%',ref:30,refLabel:'норма 30%',bad:v=>v>30})+'</div>';
  h+='<div class="an3-card">'+secHead('Запас подушки','в месяцах расходов')+lineChart(ml,mm.map(x=>x.res),'#37b6f5',6,x=>mfmt(x)+' мес.')+'<div class="an3-note">Красная линия — цель 6 месяцев.</div></div>';
  /* tables */
  h+='<div class="an3-card">'+secHead('По месяцам','нажмите — операции')+'<div class="an3-tbl stb"><div class="th"><span>Месяц</span><span>Сбереж.</span><span>Долги</span><span>Подушка</span></div>'+ml.slice().reverse().map((b,i)=>{const x=mm[ml.length-1-i];return '<div class="tr an3-tap"'+tap({type:'',period:b.period})+'><span class="nm"><b>'+MS[Number(b.ym.slice(5,7))-1]+' '+b.ym.slice(2,4)+'</b></span><span class="'+(x.rate===null?'':x.rate>=.2?'pos':x.rate<.1?'neg':'')+'">'+(x.rate===null?'—':pfmt(x.rate))+'</span><span class="'+(x.dti!==null&&x.dti>.3?'neg':'')+'">'+(x.dti===null?'—':pfmt(x.dti))+'</span><span>'+mfmt(x.res)+' мес.</span></div>'}).join('')+'</div></div>';
  const cmp=[['Доходы',m.inc,pm?pm.inc:null,true,f0],['Расходы',m.exp,pm?pm.exp:null,false,f0],['Норма сбережений',m.rate||0,pm?(pm.rate||0):null,true,pfmt],['Платежи по долгам',m.pay,pm?pm.pay:null,false,f0],['Долговая нагрузка',m.dti||0,pm?(pm.dti||0):null,false,pfmt],['Подушка, мес.',m.resM,pm?pm.resM:null,true,mfmt],['Балл устойчивости',sc.t,ps?ps.t:null,true,x=>String(Math.round(x))]];
  h+='<div class="an3-card">'+secHead('Сравнение периодов')+'<div class="an3-tbl"><div class="th"><span>Показатель</span><span>Сейчас</span><span>Было</span><span>Δ</span></div>'+cmp.map(c=>'<div class="tr"><span class="nm"><b>'+c[0]+'</b></span><span class="am">'+c[4](c[1])+'</span><span class="am">'+(c[2]===null?'—':c[4](c[2]))+'</span><span>'+(c[2]===null?'<span class="an3-n">—</span>':(()=>{const a=c[1]-c[2];if(Math.abs(a)<1e-9)return '<span class="an3-n">0</span>';const p=c[2]!==0?' '+(a>0?'+':'−')+Math.abs(Math.round(a/Math.abs(c[2])*100))+'%':'';return '<span class="'+((a>0)===c[3]?'pos':'neg')+'">'+(a>0?'+':'−')+c[4](Math.abs(a))+p+'</span>'})())+'</span></div>').join('')+'</div></div>';
  return h}
 /* ================= DEBTS ================= */
 let debDir='owed';
 const DEBT={owed:{pay:'debtPayment',nw:'borrowing',hero:'ОСТАТОК ДОЛГА',pl:'Платежи',nwl:'Новые займы',paid:'погашено'},receivable:{pay:'debtReceived',nw:'lending',hero:'МНЕ ДОЛЖНЫ',pl:'Возвраты',nwl:'Выдано в долг',paid:'возвращено'}};
 const opName=o=>String(o.title||'').split(' · ').slice(1).join(' · ');
 const debActive=()=>(state.debts||[]).filter(d=>d.direction===debDir&&d.status!=='archived'&&!d.archivedAt);
 const fdate=s=>s?String(s).slice(0,10).split('-').reverse().join('.'):'';
 function secDeb(r,pr){
  const C=DEBT[debDir],sel=cat,list=debActive().filter(d=>sel==='all'||d.name===sel),nowRem=list.reduce((a,d)=>a+Math.max(0,Number(d.remaining)||0),0);
  const flt=o=>sel==='all'||opName(o)===sel,T=ST();
  const seg='<div class="an3-seg2"><button type="button" data-an3-dd="owed" class="'+(debDir==='owed'?'active':'')+'">Я должен</button><button type="button" data-an3-dd="receivable" class="'+(debDir==='receivable'?'active':'')+'">Мне должны</button></div>';
  if(!list.length&&!ALL.some(o=>(o.type===C.pay||o.type===C.nw)))return seg+'<div class="an3-card"><div class="an3-empty">'+(debDir==='owed'?'Долгов пока нет.':'Вам пока никто не должен.')+' Добавьте долг на вкладке «Долги» — здесь появятся остаток, платежи и темп погашения.</div></div>';
  const after=(t,e)=>ALL.filter(o=>o.type===t&&flt(o)&&o.date>e).reduce((a,o)=>a+o.amount,0);
  const remAt=e=>Math.max(0,nowRem+after(C.pay,e)-after(C.nw,e));
  const e0=prevDay(r.from),e1=r.to,R1=remAt(e1),R0=remAt(e0),pe0=pr?prevDay(pr.from):null,R3=pr?remAt(pe0):null,R2=pr?remAt(pr.to):null;
  const fl=(t,rg)=>ALL.filter(o=>o.type===t&&inR(o,rg)&&accOk(o)&&flt(o));
  const pay=fl(C.pay,r),ppay=pr?fl(C.pay,pr):[],nw=fl(C.nw,r),tp=sum(pay),tpp=pr?sum(ppay):null,tn=sum(nw);
  const mo=Math.max(.1,days(r)/30.4),net=R0-R1,pace=net/mo,pacep=pr?(R3-R2)/Math.max(.1,days(pr)/30.4):null;
  const paidAll=ALL.filter(o=>o.type===C.pay&&flt(o)).reduce((a,o)=>a+o.amount,0),share=paidAll+nowRem>0?paidAll/(paidAll+nowRem):0;
  const over=list.filter(d=>d.due&&String(d.due).slice(0,10)<T&&(Number(d.remaining)||0)>0),overSum=over.reduce((a,d)=>a+(Number(d.remaining)||0),0);
  const nxt=list.filter(d=>d.due&&String(d.due).slice(0,10)>=T&&(Number(d.remaining)||0)>0).sort((a,b)=>String(a.due).localeCompare(String(b.due)))[0];
  let eta='';if(nowRem<=0)eta=debDir==='owed'?'Долгов нет 🎉':'Всё возвращено 🎉';else if(pace>0){const m=nowRem/pace,d=new Date(Date.now()+m*30.4*864e5);eta='При текущем темпе '+(debDir==='owed'?'долг закроется':'долг вернут')+' в '+MS[d.getMonth()]+' '+d.getFullYear()+' (≈ '+Math.ceil(m)+' мес.)'}else eta=debDir==='owed'?'Долг за период не уменьшился — темп погашения нулевой.':'Возвраты за период не превысили новые выдачи.';
  const tone=over.length&&debDir==='owed'?'bad':(pace>0||nowRem<=0)?'good':'warn';
  let h=seg+'<div class="an3-card an3-bhero '+tone+'"><small>'+C.hero+(sel!=='all'?' · '+esc(sel).toUpperCase():'')+'</small><b>'+rub(nowRem)+'</b><p>За период: '+dl(R1,R0,debDir==='receivable')+'<span class="pp">'+esc(eta)+'</span></p></div>';
  if(over.length)h+='<div class="an3-card an3-next"><small>ПРОСРОЧЕНО · '+over.length+'</small><p>'+(debDir==='owed'?'Просрочены платежи на ':'Просрочены возвраты на ')+'<em class="hl">'+rub(overSum)+'</em>: '+over.slice(0,3).map(d=>esc(d.name)+' (до '+fdate(d.due)+')').join(', ')+'.</p></div>';
  else if(nxt)h+='<div class="an3-card an3-next ok"><small>БЛИЖАЙШИЙ СРОК</small><p>'+esc(nxt.name)+' — до <em class="hl">'+fdate(nxt.due)+'</em>, остаток '+rub(Number(nxt.remaining)||0)+'.</p></div>';
  h+='<div class="an3-kg">'+kpi(C.pl,rub(tp),dl(tp,tpp,true),{type:C.pay,period:hp()})+kpi(pace>=0?(debDir==='owed'?'Погашаю в месяц':'Возвращают в месяц'):'Долг растёт в месяц',rub(Math.abs(pace)),dd(pace,pacep,true,x=>rub(x)))+kpi(C.nwl,rub(tn),'<em class="an3-d">'+nw.length+' оп.</em>',{type:C.nw,period:hp()})+kpi(C.paid[0].toUpperCase()+C.paid.slice(1)+' всего',Math.round(share*100)+'%','<em class="an3-d">'+rub(paidAll)+' по операциям</em>')+'</div>';
  const bk=buckets(r);
  h+='<div class="an3-card">'+secHead('Остаток во времени',period==='month'?'по дням · нажмите — операции':'по месяцам · нажмите — операции')+lineChart(bk,levels(remAt,bk,r),debDir==='owed'?'#FC734D':'#37b6f5')+'<div class="an3-note">Историческая динамика — расчётная: от текущего остатка назад по платежам и займам.</div></div>';
  const vals=bk.map(b=>sum(pay.filter(o=>o.date>=b.from&&o.date<=b.to)));
  h+='<div class="an3-card">'+secHead(C.pl,period==='month'?'по дням':'по месяцам')+(tp>0?chart(bk,Object.assign([{cls:'inc',vals}],{type:C.pay})):'<div class="an3-empty">Нет операций за период.</div>')+'</div>';
  const rows=list.slice().sort((a,b)=>(Number(b.remaining)||0)-(Number(a.remaining)||0));
  h+='<div class="an3-card">'+secHead(debDir==='owed'?'Мои долги':'Мне должны','нажмите — операции')+'<div class="an3-tbl deb"><div class="th"><span>Долг</span><span>Остаток</span><span>'+C.pl+'</span><span>Δ ₽</span></div>'+(rows.length?rows.map(d=>{const a=ALL.filter(o=>o.type===C.pay&&opName(o)===d.name&&inR(o,r)&&accOk(o)).reduce((x,o)=>x+o.amount,0),b=pr?ALL.filter(o=>o.type===C.pay&&opName(o)===d.name&&inR(o,pr)&&accOk(o)).reduce((x,o)=>x+o.amount,0):null,od=d.due&&String(d.due).slice(0,10)<T&&(Number(d.remaining)||0)>0;
   return '<div class="tr an3-tap"'+tap({type:C.pay,period:hp(),search:d.name})+'><span class="nm"><b>'+esc(d.name)+'</b><small class="'+(od?'neg':'')+'">'+(d.due?(od?'просрочен · ':'срок ')+fdate(d.due):'без срока')+'</small></span><span class="am">'+rub(Number(d.remaining)||0)+'</span><span class="am">'+rub(a)+'</span><span>'+dAbs(a,b,true)+'</span></div>'}).join(''):'<div class="an3-empty">Нет активных записей.</div>')+'</div></div>';
  const brows=bk.map(b=>({...b,p:sum(pay.filter(o=>o.date>=b.from&&o.date<=b.to)),n:sum(nw.filter(o=>o.date>=b.from&&o.date<=b.to)),rm:remAt(b.to>r.to?r.to:b.to)})).filter(b=>b.p||b.n).reverse();
  if(brows.length)h+='<div class="an3-card">'+secHead('По '+(period==='month'?'дням':'месяцам'))+'<div class="an3-tbl deb"><div class="th"><span>'+(period==='month'?'День':'Месяц')+'</span><span>'+C.pl+'</span><span>Займы</span><span>Остаток</span></div>'+brows.map(b=>'<div class="tr an3-tap"'+tap(b.date?{period:'all',date:b.date}:{period:b.period})+'><span class="nm"><b>'+(b.date?Number(b.date.slice(8))+' '+MG[Number(b.date.slice(5,7))-1]:MS[b.m]+(b.yy?' '+String(b.yy).slice(2):''))+'</b></span><span class="pos">'+kfmt(b.p)+'</span><span>'+(b.n?kfmt(b.n):'—')+'</span><span class="am">'+kfmt(b.rm)+'</span></div>').join('')+'</div></div>';
  return h}
 /* ================= CROSS-SECTION SUMMARY ================= */
 function sumHero(r,pr,ti,te,pi,pe){
  const e0=prevDay(r.from),e1=r.to,T=ST(),tiles=[];
  let h='';
  if(acc==='all'){const P1=capParts(e1),P0=capParts(e0);h+='<button type="button" class="an3-card an3-bhero '+(P1.C>=P0.C?'good':'bad')+' an3-hbtn" data-an3-goto="cap"><small>ЧИСТЫЙ КАПИТАЛ</small><b>'+rub(P1.C)+'</b><p>За период: '+dl(P1.C,P0.C,true)+'<span class="pp">Активы '+rub(P1.A)+' · обязательства '+rub(P1.ow)+'</span></p></button>'}
  const goal=(an().incomeGoal||0)*monthsIn(r),inc=['Доходы',rub(ti),dl(ti,pi,true),pi>0&&ti<pi*.85?'warn':'good','inc'];
  if(goal>0&&acc==='all')inc[2]='<em class="an3-d">цель: '+Math.round(ti/goal*100)+'%</em>';
  tiles.push(inc);
  tiles.push(['Расходы',rub(te),dl(te,pe,false),pe>0&&te>pe*1.1?'bad':'good','exp']);
  const B=budRows(r,pr),lim=B.rows.filter(x=>x.lim>0),lt=lim.reduce((a,x)=>a+x.lim,0),lf=lim.reduce((a,x)=>a+x.fact,0),ov=lim.filter(x=>x.fact>x.lim).length;
  tiles.push(lt>0?['Бюджет',lf>lt?'−'+fmt(lf-lt):rub(lt-lf),'<em class="an3-d">'+(lf>lt?'перерасход':'осталось')+' · выше лимита: '+ov+'</em>',lf>lt?'bad':ov||lf>lt*.8?'warn':'good','bud']:['Бюджет','Не задан','<em class="an3-d">нажмите — задать лимиты</em>','warn','bud']);
  const keys=savKeys(),S=e=>keys.reduce((a,k)=>a+lvl(k,e),0),s1=S(e1),s0=S(e0);
  tiles.push(['Накопления',rub(s1),dl(s1,s0,true),s1>=s0?'good':'bad','sav']);
  const m=met(r),sc=stbScore(m);tiles.push(['Устойчивость',sc.t+' / 100','<em class="an3-d">'+(sc.t>=80?'отлично':sc.t>=60?'хорошо':sc.t>=40?'есть над чем поработать':'нужно внимание')+'</em>',sc.t>=60?'good':sc.t>=40?'warn':'bad','stb']);
  const owed=(state.debts||[]).filter(d=>d.direction==='owed'&&d.status!=='archived'&&!d.archivedAt),od=owed.filter(d=>d.due&&String(d.due).slice(0,10)<T&&(Number(d.remaining)||0)>0);
  const dsum=t=>ALL.filter(o=>o.type===t&&inR(o,r)).reduce((x,o)=>x+(Number(o.amount)||0),0),dPaid=dsum('debtPayment'),dTook=dsum('borrowing');
  const dTxt=(od.length?'просрочено: '+od.length:(owed.length?'просрочек нет':(dPaid>0?'всё погашено':'долгов нет')))+(dPaid>0?' · погашено '+rub(dPaid):'')+(dTook>0?' · взято '+rub(dTook):'');
  tiles.push(['Долги',rub(debtNow('owed')),'<em class="an3-d">'+dTxt+'</em>',od.length?'bad':'good','deb']);
  try{const D=distCalc(r.from,r.to);if(D.has&&D.adh!=null){const a=Math.round(D.adh*100);tiles.push(['План/факт',a+'%','<em class="an3-d">'+(D.moved>=1?'мимо плана: '+rub(D.moved):'всё по режиму')+'</em>',a>=90?'good':a>=70?'warn':'bad','dist'])}}catch(e){}
  try{const SA=window.__shf;if(SA&&SA.list().length){const c=shfAgg(SA.inRange(r.from,r.to)),pv=pr?shfAgg(SA.inRange(pr.from,pr.to)):null;
   if(c.n){const down=pv&&pv.per>0&&c.per!=null&&c.per<pv.per*0.9;tiles.push(['Смены',c.per!=null?rub(c.per)+'/ч':'—','<em class="an3-d">'+c.n+' '+(c.n%10===1&&c.n%100!==11?'смена':c.n%10>=2&&c.n%10<=4&&(c.n%100<10||c.n%100>=20)?'смены':'смен')+' · эфф. '+(c.eff!=null?rub(c.eff)+'/ч':'—')+'</em>',c.per==null||down?'warn':'good','shf'])}
   else tiles.push(['Смены','—','<em class="an3-d">нет смен за период</em>','good','shf'])}}catch(e){}
  h+='<div class="an3-tiles">'+tiles.map(t=>'<button type="button" class="an3-tile '+t[3]+'" data-an3-goto="'+t[4]+'"><span>'+t[0]+'</span><b>'+t[1]+'</b>'+t[2]+'</button>').join('')+'</div>';
  return h}
 function crossActions(r,pr,ins){
  const A=[],T=ST(),live=liveM();
  ins.forEach(i=>{const g=/лимит|превышен|идёт к превышению/i.test(i.h)?'bud':/в минусе/.test(i.h)?'cf':/сбережений/.test(i.h)?'stb':/Серия/.test(i.h)?'':'exp';A.push({p:i.t==='bad'?85:i.t==='warn'?65:i.t==='info'?30:10,t:i.t,h:i.h,s:i.s,go:g})});
  (state.debts||[]).filter(d=>d.direction==='owed'&&d.status!=='archived'&&!d.archivedAt&&d.due&&String(d.due).slice(0,10)<T&&(Number(d.remaining)||0)>0).slice(0,2).forEach(d=>A.push({p:95,t:'bad',h:'Просрочен долг «'+d.name+'»',s:'Остаток '+rub(Number(d.remaining)||0)+', срок был '+fdate(d.due)+'. Внесите платёж или договоритесь о новом сроке.',go:'deb'}));
  try{const D=distCalc(r.from,r.to);if(D.has&&D.adh!=null&&D.adh<0.7)A.push({p:55,t:'warn',h:'Распределение ушло от плана',s:'Следование плану '+Math.round(D.adh*100)+'%: '+rub(D.moved)+' пошло не на те счета, что предусмотрены режимом.',go:'dist'});
   const SA=window.__shf;if(SA){const u=SA.inRange(r.from,r.to).filter(x=>SA.calc(x)&&!SA.calc(x).linked).length;if(u>0)A.push({p:45,t:'info',h:'Смены без дохода: '+u,s:'К ним не привязан доход, поэтому они не попали в расчёт эффективности.',go:'shf'})}}catch(e){}
  const goal=an().incomeGoal||0;
  if(goal>0&&live&&acc==='all'){const el=days(r),dim=lastDay(r.vd.getFullYear(),r.vd.getMonth()),ti=sum(pick(['income'],r));if(ti<goal&&ti/goal<el/dim*.8)A.push({p:60,t:'warn',h:'Доход отстаёт от цели',s:'Выполнено '+Math.round(ti/goal*100)+'% при '+Math.round(el/dim*100)+'% месяца. Нужно '+rub((goal-ti)/Math.max(1,dim-el))+' в день.',go:'inc'})}
  else if(!goal&&acc==='all')A.push({p:25,t:'info',h:'Поставьте цель по доходу',s:'С целью аналитика покажет, сколько нужно зарабатывать в день.',go:'inc'});
  const lim=budItems().some(i=>limOf(i.id)>0);if(!lim)A.push({p:40,t:'info',h:'Задайте лимиты по категориям',s:'Без лимитов нельзя понять, укладываетесь ли вы. Приложение предложит значения по вашим тратам.',go:'bud'});
  if(!goals().length)A.push({p:35,t:'info',h:'Поставьте цель накоплений',s:'Цель покажет прогресс и дату достижения при вашем темпе.',go:'sav'});
  else goals().forEach(g=>{const cur=goalVal(g,T),left=gTgt(g)-cur;if(left<=0||g.src==='manual'||!g.deadline)return;const e=ymd(new Date(Date.now()-90*864e5)),pace=(cur-goalVal(g,e))/(90/30.4),dm=Math.max(.3,(new Date(g.deadline+'T12:00:00')-new Date(T+'T12:00:00'))/864e5/30.4),need=left/dm;if(pace<need)A.push({p:62,t:'warn',h:'Цель «'+g.name+'» отстаёт от графика',s:'Нужно '+rub(need)+' в месяц, сейчас '+rub(Math.max(0,pace))+'.',go:'sav'})});
  const m=met(r),sc=stbScore(m),w=[[sc.a/40,'cush'],[sc.b/30,'save'],[sc.c/30,'debt']].sort((a,b)=>a[0]-b[0])[0];
  if(w[0]<.85){const tx=w[1]==='cush'?['Подушка безопасности: '+mfmt(m.resM)+' мес.','Цель — 6 месяцев расходов (≈ '+rub(m.base*6)+'). Пока накоплено '+rub(m.cush)+'.']:w[1]==='save'?['Низкая норма сбережений',m.rate===null?'Нет доходов за период.':'Сейчас '+pfmt(m.rate)+', цель — 20%.']:['Высокая долговая нагрузка',m.dti===null?'—':'Платежи по долгам — '+pfmt(m.dti)+' дохода, норма до 30%.'];A.push({p:Math.round((1-w[0])*70),t:w[0]<.4?'bad':'warn',h:tx[0],s:tx[1],go:'stb'})}
  A.sort((a,b)=>b.p-a.p);const seen=new Set();return A.filter(x=>{if(seen.has(x.h))return false;seen.add(x.h);return true}).slice(0,5)}
 function actionsCards(list){
  if(!list.length)return '<div class="an3-card an3-next ok"><small>ВАШ СЛЕДУЮЩИЙ ШАГ</small><b>Всё в порядке</b><p>По всем разделам нет проблем. Продолжайте вносить операции каждый день.</p></div>';
  const f=list[0];
  let h='<div class="an3-card an3-next'+(f.t==='good'||f.t==='info'?' ok':'')+'"><small>ВАШ СЛЕДУЮЩИЙ ШАГ</small><b>'+esc(f.h)+'</b><p>'+esc(f.s)+'</p>'+(f.go?'<button type="button" class="an3-btn ghost" data-an3-goto="'+f.go+'">Открыть раздел</button>':'')+'</div>';
  if(list.length>1)h+='<div class="an3-card">'+secHead('Что ещё важно','нажмите — открыть раздел')+list.slice(1).map(i=>'<div class="an3-ins '+i.t+(i.go?' an3-gt':'')+'"'+(i.go?' data-an3-goto="'+i.go+'" role="button" tabindex="0"':'')+'><i></i><div><b>'+esc(i.h)+'</b><small>'+esc(i.s)+'</small></div></div>').join('')+'</div>';
  return h}
 /* ---------- shell ---------- */
 function fillFilters(){
  const c=$('an3Cat'),box=c&&c.closest?c.closest('.an3-filters'):null;
  acc='all';
  const showCat=h=>{c.hidden=h;if(box)box.hidden=h};
  if(sec==='inc'){const ns=[...new Set(ALL.filter(o=>o.type==='income').map(o=>o.title||'Доход'))].sort((x,y)=>x.localeCompare(y,'ru'));c.innerHTML='<option value="all">Все источники</option>'+ns.map(n=>'<option value="'+esc(n)+'">'+esc(n)+'</option>').join('');if(ns.includes(cat))c.value=cat;else cat='all';showCat(false);return}
  if(sec==='deb'){const ns=[...new Set((state.debts||[]).filter(d=>d.direction===debDir&&d.status!=='archived'&&!d.archivedAt).map(d=>d.name))];c.innerHTML='<option value="all">Все долги</option>'+ns.map(n=>'<option value="'+esc(n)+'">'+esc(n)+'</option>').join('');if(ns.includes(cat))c.value=cat;else cat='all';showCat(false);return}
  const cats=[...new Set(ALL.filter(o=>o.type==='expense').map(o=>o.categoryName))].sort((x,y)=>x.localeCompare(y,'ru'));
  c.innerHTML='<option value="all">Все категории</option>'+cats.map(n=>'<option value="'+esc(n)+'">'+esc(n)+'</option>').join('');if(cats.includes(cat))c.value=cat;else cat='all';
  showCat(sec!=='exp')}
 function minMo(){let mn='';ALL.forEach(o=>{if(!mn||o.date<mn)mn=o.date});if(!mn)return 0;const n=new Date();return Math.min(0,(Number(mn.slice(0,4))-n.getFullYear())*12+Number(mn.slice(5,7))-1-n.getMonth())}
 /* ---- план / факт распределения по счетам ---- */
 const P_LIFE=['cushion','obligations','wants','investments','charity','Залог'];
 const validStage=v=>v==='rent'||v==='debt'||v==='clear';
 function pWeights(total,weights){total=Math.max(0,Math.round(Number(total)||0));const sum=(weights||[]).reduce((a,b)=>a+(Number(b)||0),0);if(!sum)return (weights||[]).map(()=>0);const exact=weights.map(w=>total*Math.max(0,Number(w)||0)/sum),out=exact.map(Math.floor);let left=total-out.reduce((a,b)=>a+b,0);exact.map((x,i)=>[i,x-out[i]]).sort((a,b)=>b[1]-a[1]).slice(0,left).forEach(([i])=>{out[i]++});return out}
 function planCtx(date,asOfEventSeq){
  const cur=()=>{let mode=null;try{const h=window.getHomeFinancialModeData&&window.getHomeFinancialModeData();mode=h&&h.mode}catch(e){}
   if(!mode&&state.financialModes)mode=state.financialModes[1]||Object.values(state.financialModes)[0]||null;
   const override=window.getPlanStageOverride?window.getPlanStageOverride():'auto';
   return {mode,buffer:Number(state.balances&&state.balances.buffer)||0,reserveDebt:Number(state.balances&&state.balances.reserveDebt)||0,reserveDebtByAccount:state.reserveDebtByAccount||{},rentSaved:Number(state.balances&&state.balances.rent)||0,stageOverride:override}};
  const opDate=(function(){const s=String(date||'DATE');const p=s.split('-').map(Number);if(p.length===3){const d=new Date(p[0],p[1]-1,p[2]);if(d.getFullYear()===p[0]&&d.getMonth()===p[1]-1&&d.getDate()===p[2])return s}return ST()})();
  const finish=ctx=>{
   let fallbackTarget=0;try{const p=currentVersion().params;fallbackTarget=Number(p.rentTarget)||0}catch(e){}
   const rt=Math.max(0,Number(ctx.mode&&ctx.mode.rent)||fallbackTarget);
   ctx.rentCovered=rt<=0||(Number(ctx.rentSaved)||0)>=rt;
   const fallback=!ctx.rentCovered?'rent':((Number(ctx.reserveDebt)||0)>0?'debt':'clear');
   ctx.planStage=validStage(ctx.planStage)?ctx.planStage:(validStage(ctx.stageOverride)&&ctx.stageOverride!=='auto'?ctx.stageOverride:fallback);
   return ctx;
  };
  if(!date||opDate>=ST())return finish(cur(),true);
  let rec=null,recIdx=-1;
  (state.records||[]).forEach((r,i)=>{if(!r||r.cancelled||r.status==='cancelled'||!r.date||r.date>opDate)return;const m=r.scenarioParams&&r.scenarioParams.stages?r.scenarioParams:null;if(!m)return;if(!rec||r.date>rec.date||(r.date===rec.date&&i>recIdx)){rec=r;recIdx=i}});
  if(!rec){const ctx=cur();ctx.rentSaved=0;ctx.stageOverride='auto';return finish(ctx,false)}
  const after=rec.balanceAfter&&rec.balanceAfter.balances;
  if(rec.date<opDate&&after)return finish({mode:rec.scenarioParams,buffer:Number(after.buffer)||0,reserveDebt:Number(after.reserveDebt)||0,reserveDebtByAccount:(rec.balanceAfter&&rec.balanceAfter.reserveDebtByAccount)||state.reserveDebtByAccount||{},rentSaved:Number(after.rent)||0,planStage:rec.planStage},false);
  return finish({mode:rec.scenarioParams,buffer:Number(rec.buffer)||0,reserveDebt:Number(rec.debt)||0,reserveDebtByAccount:(rec.balanceBefore&&rec.balanceBefore.reserveDebtByAccount)||state.reserveDebtByAccount||{},rentSaved:Number(rec.rentSaved)||0,planStage:rec.planStage},false)
 }
 function reserveSplit(amount,map){
  const norm={};Object.keys(map||{}).forEach(k=>{if(!k||k==='buffer'||k==='reserveDebt'||(Number(map[k])||0)<=0)return;const key=k==='other'?'buffer':k;norm[key]=(norm[key]||0)+(Number(map[k])||0)});
  const keys=Object.keys(norm);
  if(!keys.length)return [['cushion',Math.round(Number(amount)||0)]].filter(([,v])=>v>0);
  const parts=pWeights(amount,keys.map(k=>norm[k]));
  return keys.map((k,i)=>[k,parts[i]]).filter(([,v])=>v>0);
 }
 function planSplitLegacy(a,ctx){
  const p=currentVersion().params,pc=k=>(Number(p[k])||0)/100,out=[],rd=Math.round;
  const split=(base,keys)=>{let used=0;return keys.map((k,i)=>{const v=i===keys.length-1?base-used:rd(base*pc(k));used+=v;return v})};
  const rentDone=!!(ctx&&ctx.rentCovered);
  if(!rentDone){const [rt,bf]=split(a,['rentShare','lifeShare']);out.push(['rent',rt],['buffer',bf]);return out}
  const buf=rd(a*pc('bufferAfterRent')),rest=a-buf;out.push(['buffer',buf]);
  const [w,o,iv,cu,ch]=split(rest,['wants','obligations','investments','cushion','charity']);
  const [lg,sm]=split(w,['large','small']),[al,pe,bk]=split(o,['alimony','people','banks']);
  out.push(['wantsLarge',lg],['wantsSmall',sm],['alimony',al],['people',pe],['banks',bk],['investments',iv],['cushion',cu],['charity',ch]);return out}
 function planSplit(a,ctx){
  const m=ctx&&ctx.mode;
  if(!m||!m.stages||typeof m.stages!=='object')return planSplitLegacy(a,ctx);
  a=Math.max(0,Number(a)||0);if(a<=0)return [];
  const out=new Map(),add=(k,v)=>{if(v>0)out.set(k,(out.get(k)||0)+v)},rd=Math.round;
  const bufferStart=Math.max(0,Number(ctx.buffer)||0),bufferTarget=Math.max(0,Number(m.buffer)||0);
  const reserveDebt=Math.max(0,Number(ctx.reserveDebt)||0),rentTarget=Math.max(0,Number(m.rent)||0);
  const rentSaved=Math.min(rentTarget,Math.max(0,Number(ctx.rentSaved)||0));
  let remaining=a,bufferPart=0,rent=0,reservePay=0,lifeAmount=0;
  const fillBuffer=want=>{const amount=Math.min(Math.max(0,rd(want)),Math.max(0,bufferTarget-bufferStart-bufferPart));bufferPart+=amount;return amount};
  const stageKey=ctx&&validStage(ctx.planStage)?ctx.planStage:(rentTarget<=0||(ctx&&ctx.rentCovered)?(reserveDebt>0?'debt':'clear'):'rent');
  const applyAfterRent=afterKey=>{const stage=afterKey==='debt'?m.stages.debt:m.stages.clear;if(!stage)return;const base=remaining,bufferBudget=rd(base*(Number(stage[0])||0)/100),bufferAdded=fillBuffer(bufferBudget),overflow=Math.max(0,bufferBudget-bufferAdded);remaining-=bufferAdded;const debtBudget=afterKey==='debt'?rd(base*(Number(stage[2])||0)/100)+overflow:0;reservePay=Math.min(reserveDebt,debtBudget,remaining);remaining-=reservePay;lifeAmount+=remaining;remaining=0};
  if(stageKey!=='rent')applyAfterRent(stageKey);
  else{const stage=m.stages.rent||[0,100,0,0],bufferBudget=rd(a*(Number(stage[0])||0)/100),bufferAdded=fillBuffer(bufferBudget),overflow=Math.max(0,bufferBudget-bufferAdded);remaining-=bufferAdded;const rentBudget=rd(a*(Number(stage[1])||0)/100)+overflow;rent=Math.min(Math.max(0,rentTarget-rentSaved),rentBudget,remaining);remaining-=rent;if(rentSaved+rent>=rentTarget&&remaining>0)applyAfterRent(reserveDebt>0?'debt':'clear')}
  if(remaining>0){lifeAmount+=remaining;remaining=0}
  add('buffer',bufferPart);add('rent',rent);reserveSplit(reservePay,ctx.reserveDebtByAccount).forEach(([k,v])=>add(k,v));
  if(lifeAmount>0){
   const lw=Array.isArray(m.life&&m.life.before)?m.life.before:[41,40,15,2,2,0],lp=pWeights(lifeAmount,lw),part=Object.fromEntries(P_LIFE.map((k,j)=>[k,lp[j]||0]));
   const sub=Array.isArray(m.sub)?m.sub:[60,40,0,70,30];
   add('cushion',part.cushion);add('investments',part.investments);add('charity',part.charity);add('Залог',part['Залог']);
   const ob=pWeights(part.obligations,sub.slice(0,3));add('alimony',ob[0]);add('people',ob[1]);add('banks',ob[2]);
   const ws=pWeights(part.wants,sub.slice(3,5));add('wantsLarge',ws[0]);add('wantsSmall',ws[1]);
  }
  return [...out.entries()]}

 function distCalc(from,to){
  const R={from,to},names={};accountOptions().forEach(([n,k])=>names[k]=n);names['Залог']='Залог';
  const fact={},plan={},add=(m,k,v)=>{if(!k||k==='reserveDebt')return;if(k==='Возврат в резервы')k='cushion';m[k]=(m[k]||0)+v};let inc=0,simple=0;
  const reserveRec=o=>{const m=/^allocation_([^_]+)_(\d+)_/.exec(String(o.id||''));if(!m)return null;const rec=(state.records||[]).find(r=>String(r.id)===String(m[1]));const it=rec&&Array.isArray(rec.items)?rec.items[Number(m[2])]:null;return it&&it.name==='Возврат в резервы'?rec:null};
  ALL.forEach(o=>{if(!inR(o,R))return;
   if(o.type==='allocation'){if(o.title==='Возврат в резервы'||o.accountKey==='Возврат в резервы'){const rec=reserveRec(o);reserveSplit(o.amount,rec&&rec.reserveAllocation).forEach(([k,v])=>{add(fact,k,v);add(plan,k,v)})}else{add(fact,o.accountKey,o.amount);add(plan,o.accountKey,o.amount)}}
   else if(o.type==='income'){if(o.noAccount)return;inc+=o.amount;if(o.simpleIncome){simple+=o.amount;add(fact,o.accountKey,o.amount);planSplit(o.amount,planCtx(o.date,o.eventSeq!=null?o.eventSeq:null)).forEach(([k,v])=>add(plan,k,v))}}});
  const flows=new Map();
  (state.transfers||[]).forEach(x=>{if(x.type!=='transfer'||x.reversedAt||x.cancelledAt||!x.date||x.date<from||x.date>to)return;const a=Number(x.amount)||0;add(fact,x.fromKey,-a);add(fact,x.toKey,a);const k=x.fromKey+'>'+x.toKey;flows.set(k,(flows.get(k)||0)+a)});
  const keys=[...accountOptions().map(o=>o[1]),...Object.keys(plan),...Object.keys(fact)].filter((k,i,a)=>a.indexOf(k)===i).filter(k=>k!=='reserveDebt').filter(k=>Math.abs(plan[k]||0)>=1||Math.abs(fact[k]||0)>=1);
  const rows=keys.map(k=>({k,n:names[k]||k,p:Math.round(plan[k]||0),f:Math.round(fact[k]||0)}));
  const moved=rows.reduce((a,x)=>a+Math.abs(x.f-x.p),0)/2;
  return {rows,inc,simple,moved,flows,names,adh:inc>0?Math.max(0,1-moved/inc):null,has:rows.length>0&&(inc>0||Object.keys(fact).length>0)}}
 const DG={rent:'Аренда',buffer:'Буфер',wantsLarge:'Хотелки',wantsSmall:'Хотелки',alimony:'Обязательства',people:'Обязательства',banks:'Обязательства',cushion:'Подушка',investments:'Инвестиции',charity:'Благотворительность','Залог':'Залог'};
 const DGC={'Аренда':'#2a6fb8','Буфер':'#5fc8f5','Хотелки':'#FC734D','Обязательства':'#ffa88f','Подушка':'#0297DE','Инвестиции':'#a9c4e6','Благотворительность':'#c4472a','Залог':'#8a97ab','Прочее':'#8a98ad'};
 function secDist(r){
  const D=distCalc(r.from,r.to);
  if(!D.has)return '<div class="an3-card"><div class="an3-empty">Нет доходов за выбранный период.</div></div>';
  const rows=D.rows,ACC=accountOptions().map(o=>o[1]),inc=D.inc,pc=v=>Math.round(v*100),mx=Math.max(1,...rows.map(x=>Math.max(Math.abs(x.p),Math.abs(x.f))));
  const top=rows.slice().sort((a,b)=>Math.abs(b.f-b.p)-Math.abs(a.f-a.p));
  /* --- выводы --- */
  const ins=[],push=(t,h,s2)=>ins.push({t,h,s:s2});
  if(D.adh!=null){const a=pc(D.adh);
   if(a>=90)push('good','Распределение почти по плану: '+a+'%','Вы отправили на счета практически столько, сколько предусмотрено режимом.');
   else if(a>=70)push('tip','Следование плану — '+a+'%','Около '+rub(D.moved)+' ушло не туда, куда предусмотрено режимом. Смотрите, какие счета отличаются больше всего.');
   else push('warn','Следование плану — всего '+a+'%','Заметная часть денег ('+rub(D.moved)+') пошла мимо плана. Проверьте переводы между счетами и доходы, внесённые без распределения.')}
  const over=rows.filter(x=>x.f-x.p>=1).sort((a,b)=>(b.f-b.p)-(a.f-a.p)),under=rows.filter(x=>x.p-x.f>=1).sort((a,b)=>(b.p-b.f)-(a.p-a.f));
  const OB=['alimony','people','banks'],WS=['wantsLarge','wantsSmall'];
  const ob=rows.filter(x=>OB.includes(x.k)&&x.p-x.f>=1);if(ob.length){const t=ob.reduce((a,x)=>a+x.p-x.f,0);push('warn','Обязательства недофинансированы на '+rub(t),ob.map(x=>x.n+' −'+rub(x.p-x.f)).join(', ')+'. Это приоритетные счета: верните им недостающее в первую очередь.')}
  const ws=rows.filter(x=>WS.includes(x.k)),wsP=ws.reduce((a,x)=>a+x.p,0),wsF=ws.reduce((a,x)=>a+x.f,0);
  if(wsP>0&&wsF<wsP*0.8)push('tip','На хотелки отправлено на '+rub(wsP-wsF)+' меньше плана','Эти деньги остались в других счетах'+(over.length?' — прежде всего в «'+over[0].n+'» (+'+rub(over[0].f-over[0].p)+')':'')+'.');
  if(over.length&&under.length){const o=over.find(x=>ACC.includes(x.k)),u=under.find(x=>ACC.includes(x.k)),sum=o&&u?Math.min(o.f-o.p,u.p-u.f,Math.max(0,accountBalance(o.k))):0;
   if(o&&u&&sum>=500)push('tip','Как выровнять: '+rub(sum)+' из «'+o.n+'» в «'+u.n+'»','«'+o.n+'» получил на '+rub(o.f-o.p)+' больше плана, а «'+u.n+'» на '+rub(u.p-u.f)+' меньше. Один перевод вернёт баланс к режиму.')}
  const bp=currentVersion().params,bm=(function(){try{return (window.getHomeFinancialModeData&&window.getHomeFinancialModeData().mode)||{}}catch(e){return {}}})(),bb=accountBalance('buffer'),bt=Number(bm.buffer)||Number(bp.bufferTarget)||0;
  if(bt>0&&bb>bt*1.5)push('tip','Буфер выше цели: '+rub(bb)+' при цели '+rub(bt),'Излишек можно направить на цели из режима: подушку, обязательства или хотелки.');
  const rentRow=rows.find(x=>x.k==='rent'),rt=Number(bm.rent)||Number(bp.rentTarget)||0;
  if(rt>0){const rb=accountBalance('rent'),covered=rb>=rt;
   if(rentRow||rb>0||covered){const q=pc(covered?1:Math.min(1,Math.max(0,rb/rt)));if(q<100)push(q<50?'warn':'tip','Аренда накоплена на '+q+'%','Сейчас '+rub(rb)+' из '+rub(rt)+'. Пока аренда не собрана, режим направляет в неё основную часть дохода.')}}
  const tr=[...D.flows].sort((a,b)=>b[1]-a[1]),trSum=tr.reduce((a,x)=>a+x[1],0);
  if(tr.length){const[f,t]=tr[0][0].split('>');push('tip','Крупнее всего перевод «'+(D.names[f]||f)+'» → «'+(D.names[t]||t)+'»: '+rub(tr[0][1]),'Всего за период переведено '+rub(trSum)+(tr.length>1?' по '+tr.length+' направлениям':'')+'. Именно переводы чаще всего уводят распределение от плана.')}
  if(inc>0&&D.simple/inc>=0.3)push('tip',pc(D.simple/inc)+'% дохода внесено без распределения','Для них план считается по процентам режима условно. Чтобы деньги сразу шли по счетам, вносите доход через «+» → «Доход → Рассчитать и распределить».');
  const od={warn:0,tip:1,good:2};ins.sort((a,b)=>od[a.t]-od[b.t]);
  /* --- шапка KPI --- */
  const dir=D.rows.reduce((a,x)=>a+Math.max(0,x.f-x.p),0);
  let h='<div class="an3-kpis" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">'+kpi('Доходы',rub(inc))+kpi('Следование плану',D.adh!=null?pc(D.adh)+'%':'—')+kpi('Отклонение',rub(D.moved))+kpi('Больше всего',top[0]&&Math.abs(top[0].f-top[0].p)>=1?esc(top[0].n):'—')+'</div>';
  if(ins.length)h+='<div class="an3-card">'+secHead('Выводы и рекомендации')+ins.slice(0,7).map(x=>'<div class="shf-ins '+x.t+'"><b>'+esc(x.h)+'</b><p>'+esc(x.s)+'</p></div>').join('')+'</div>';
  /* --- структура план/факт по группам --- */
  const G=new Map();rows.forEach(x=>{const g=DG[x.k]||(x.k==='rent'?'Аренда':'Прочее');const o=G.get(g)||{p:0,f:0};o.p+=Math.max(0,x.p);o.f+=Math.max(0,x.f);G.set(g,o)});
  const gl=[...G].sort((a,b)=>Math.max(b[1].p,b[1].f)-Math.max(a[1].p,a[1].f)),tp=gl.reduce((a,x)=>a+x[1].p,0)||1,tf=gl.reduce((a,x)=>a+x[1].f,0)||1;
  const stack=(key,tot)=>'<div class="shf-bar" style="height:16px">'+gl.map(([g,o])=>'<i style="width:'+(o[key]/tot*100).toFixed(2)+'%;background:'+(DGC[g]||'#8a98ad')+'"></i>').join('')+'</div>';
  h+='<div class="an3-card">'+secHead('Структура распределения','доли по группам счетов')+'<div class="shf-sum" style="margin:2px 0 0">План</div>'+stack('p',tp)+'<div class="shf-sum" style="margin:6px 0 0">Факт</div>'+stack('f',tf)
   +'<div class="shf-leg" style="margin-top:8px">'+gl.map(([g,o])=>'<span><i style="background:'+(DGC[g]||'#8a98ad')+'"></i>'+g+' '+pc(o.p/tp)+'% → '+pc(o.f/tf)+'%</span>').join('')+'</div></div>';
  /* --- отклонение по счетам (расходящиеся столбцы) --- */
  const dv=rows.map(x=>({n:x.n,d:x.f-x.p})).filter(x=>Math.abs(x.d)>=1).sort((a,b)=>b.d-a.d),dm=Math.max(1,...dv.map(x=>Math.abs(x.d)));
  if(dv.length)h+='<div class="an3-card">'+secHead('Отклонение от плана','факт минус план')+dv.map(x=>'<div class="pf-div"><span class="n">'+esc(x.n)+'</span><div class="bx"><i class="'+(x.d>0?'up':'dn')+'" style="width:'+(Math.abs(x.d)/dm*50).toFixed(1)+'%;'+(x.d>0?'left:50%':'right:50%')+'"></i></div><b class="'+(x.d>0?'up':'dn')+'">'+sg(x.d)+'</b></div>').join('')+'</div>';
  /* --- следование плану по месяцам --- */
  const end=new Date(r.to+'T12:00:00'),ms=[];
  for(let k=5;k>=0;k--){const d=new Date(end.getFullYear(),end.getMonth()-k,1),f=ymd(d),t=ymd(new Date(d.getFullYear(),d.getMonth()+1,0)),c=distCalc(f,t);ms.push({lab:MS[d.getMonth()],v:c.adh!=null?c.adh*100:0,top:c.adh!=null?pc(c.adh)+'%':'',ok:c.adh!=null})}
  if(ms.filter(x=>x.ok).length>=2)h+='<div class="an3-card">'+secHead('Следование плану по месяцам','100% — всё по режиму')+shfBars(ms.map(x=>({v:x.v,lab:x.lab,top:x.top})),{})+'</div>';
  /* --- таблица план / факт --- */
  const underN=rows.filter(x=>x.k!=='buffer'&&ACC.includes(x.k)&&x.p-x.f>=1).length;
  if(underN&&acc==='all')h+='<div class="an3-card"><div class="shf-ins tip"><b>Недофинансировано счетов: '+underN+'</b><p>Можно вернуть недостающее переводом из Буфера. Приоритет: алименты, долги, подушка, потом остальное. Больше, чем есть в Буфере, перевести нельзя.</p></div><button type="button" class="an3-btn" id="an3Return" data-from="'+r.from+'" data-to="'+r.to+'">Вернуть к плану</button></div>';
  h+='<div class="an3-card pf">'+secHead('Куда ушли деньги','план и факт')+'<div class="pf-leg"><span><i class="pl"></i>план</span><span><i class="fa"></i>факт</span></div>';
  h+=rows.map(x=>{const d=x.f-x.p,pw=Math.max(0,x.p)/mx*100,fw=Math.max(0,x.f)/mx*100;
   return '<div class="pf-row"><div class="pf-top"><b>'+esc(x.n)+'</b><em class="'+(Math.abs(d)<1?'':d>0?'up':'dn')+'">'+(Math.abs(d)<1?'по плану':sg(d))+'</em></div>'
    +'<div class="pf-bar"><i class="pl" style="width:'+pw.toFixed(1)+'%"></i></div><div class="pf-bar"><i class="fa'+(x.f<0?' neg':'')+'" style="width:'+fw.toFixed(1)+'%"></i></div>'
    +'<div class="pf-n"><span>'+rub(x.p)+'</span><span>'+rub(x.f)+'</span></div></div>'}).join('')+'</div>';
  /* --- переводы --- */
  if(tr.length)h+='<div class="an3-card">'+secHead('Переводы между счетами',tr.length+' направл.')+tr.slice(0,6).map(([k,v])=>{const[f,t]=k.split('>');return '<div class="shf-row" style="cursor:default"><div><b>'+esc(D.names[f]||f)+' → '+esc(D.names[t]||t)+'</b></div><em>'+rub(v)+'</em></div>'}).join('')+'</div>';
  return h}
 function shfAgg(list){const A=window.__shf,rows=list.map(s=>({s,c:A.calc(s)})).filter(x=>x.c),lk=rows.filter(x=>x.c.linked);
  const sm=(a,k)=>a.reduce((t,x)=>t+(Number(x.c[k])||0),0),pay=sm(lk,'payout'),ex=sm(lk,'exp'),wL=sm(lk,'work')/60,tL=sm(lk,'total')/60,tot=sm(rows,'total');
  return {rows,lk,n:rows.length,nl:lk.length,tot,work:sm(rows,'work'),out:sm(rows,'road')+sm(rows,'unpaid'),pay,ex,wL,tL,
   bonus:sm(lk,'bonus'),bonusCount:sm(lk,'bonusCount'),
   eff:tL>0?(pay-ex)/tL:null,net:wL>0?(pay-ex)/wL:null,per:wL>0?pay/wL:null,share:tot>0?sm(rows,'work')/tot:0}}
 function shfBars(items,opt){ /* items:[{v,lab,top}] */
  const mx=Math.max(1,...items.map(x=>x.v||0)),n=items.length,avg=opt&&opt.avg;
  let h='<div class="shf-vb">'+(avg>0?'<div class="avg" style="bottom:'+(avg/mx*100).toFixed(1)+'px"><u>среднее '+kfmt(avg)+'</u></div>':'');
  items.forEach(x=>{h+='<div class="c">'+(n<=14&&x.top?'<em>'+x.top+'</em>':'')+(x.v?'<i style="height:'+Math.max(2,x.v/mx*100).toFixed(1)+'px"></i>':'<i class="no" style="height:3px"></i>')+'</div>'});
  h+='</div><div class="shf-ax">'+items.map((x,k)=>'<span>'+(n>14&&k%2?'':x.lab)+'</span>').join('')+'</div>';return h}
  window.__shfChart={};
  function shfChart(r){
   const A=window.__shf,rows=A.inRange('0000-01-01',r.to).map(s=>({s,c:A.calc(s)})).filter(x=>x.c&&x.c.perWork!=null).slice(0,30).reverse();
   if(rows.length<2)return '<div class="an3-card an3-hcol">'+secHead('Доход за рабочий час по сменам','последние 30 смен')+'<div class="an3-empty">Нужно хотя бы две смены с привязанным доходом.</div></div>';
   const n=rows.length,W=340,H=210,L=40,R=46,T=12,B=22,pw=W-L-R,ph=H-T-B,bw=pw/Math.max(n,8);
   let cp=0,cw=0;rows.forEach(x=>{cp+=x.c.payout;cw+=x.c.work/60;x.avg=cw>0?cp/cw:0});
   const avg=rows[n-1].avg;
   let mx=Math.max(1,...rows.map(x=>x.c.perWork),...rows.map(x=>x.c.eff||0));
   const mag=Math.pow(10,Math.floor(Math.log10(mx))),step=[1,2,2.5,5,10].map(k=>k*mag).find(q=>mx/q<=4)||mag*10;mx=Math.ceil(mx/step)*step;
   const y=v=>T+ph-(Math.max(0,v)/mx)*ph,num=v=>v>=1000?(v/1000).toFixed(1).replace('.0','')+'к':String(Math.round(v));
   let g='<defs><linearGradient id="shfg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#37b6f5"/><stop offset="1" stop-color="#0297DE" stop-opacity=".75"/></linearGradient></defs>';
   for(let v=0;v<=mx+1e-9;v+=step)g+='<line class="gl" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(L-5)+'" y="'+(y(v)+3)+'" text-anchor="end">'+num(v)+'</text>';
   rows.forEach((x,i)=>{const h=Math.max(x.c.perWork>0?2:0,ph*Math.max(0,x.c.perWork)/mx),bx=L+i*bw;g+='<rect x="'+(bx+bw*.16)+'" y="'+(T+ph-h)+'" width="'+bw*.68+'" height="'+h+'" rx="2" fill="url(#shfg)"/><rect class="b" data-shfc="'+i+'" x="'+bx+'" y="'+T+'" width="'+bw+'" height="'+ph+'" fill="transparent"/>'});
   g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(avg)+'" y2="'+y(avg)+'" stroke="#9bd6f2" stroke-width="1.4" stroke-dasharray="5 4"/><text x="'+(W-R+3)+'" y="'+(y(avg)+3)+'" style="fill:#9bd6f2;font-size:9.5px;font-weight:700">'+kfmt(avg)+'</text>';
   const ep=rows.map((x,i)=>x.c.eff==null?null:[(L+i*bw+bw/2).toFixed(1),y(x.c.eff).toFixed(1)]).filter(Boolean);
   g+='<path d="M'+ep.map(p=>p.join(' ')).join(' L')+'" fill="none" stroke="#FC734D" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'+ep.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="2.6" fill="#FC734D"/>').join('');
   const dm=d=>d.slice(8,10)+'.'+d.slice(5,7);
   g+='<text x="'+L+'" y="'+(H-6)+'">'+dm(rows[0].s.date)+'</text><text x="'+(W-R)+'" y="'+(H-6)+'" text-anchor="end">'+dm(rows[n-1].s.date)+'</text>';
   window.__shfChart={rows};
   const effAvg=(()=>{let p=0,e=0,t=0;rows.forEach(x=>{p+=x.c.payout;e+=x.c.exp;t+=x.c.total/60});return t>0?(p-e)/t:null})();
   return '<div class="an3-card an3-hcol">'+secHead('Доход за рабочий час по сменам','последние '+n+' смен')+'<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:11px;color:#8fa6c4;margin:2px 0 8px"><span><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:#0297DE;margin-right:5px"></i>доход за рабочий час</span><span><i style="display:inline-block;width:14px;height:2px;background:#FC734D;margin:0 5px 3px 0"></i>эффективный час</span><span><i style="display:inline-block;width:14px;border-top:2px dashed #9bd6f2;margin:0 5px 3px 0"></i>среднее рабочего</span></div><div class="st-chart"><svg viewBox="0 0 '+W+' '+H+'">'+g+'</svg></div><div class="st-read" id="shfcRead">Среднее за '+n+' смен: рабочий час <b style="color:#fff">'+rub(avg)+'/ч</b>'+(effAvg!=null?', эффективный <b style="color:#ffb199">'+rub(effAvg)+'/ч</b>':'')+'. Нажми на столбик, чтобы увидеть смену.</div></div>'}
  document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-shfc]');if(!t)return;const x=(window.__shfChart.rows||[])[+t.dataset.shfc],el=document.getElementById('shfcRead');if(!x||!el)return;el.innerHTML='<b style="color:#fff">'+x.s.date.slice(8,10)+'.'+x.s.date.slice(5,7)+'</b> · рабочий час <b style="color:#7fd0ff">'+rub(x.c.perWork)+'/ч</b> · эффективный <b style="color:#ffb199">'+rub(x.c.eff)+'/ч</b> · выплата '+rub(x.c.payout)+' · '+window.__shf.dur(x.c.total)});
 function secShf(r,pr){
  const A=window.__shf,cur=shfAgg(A.inRange(r.from,r.to)),prv=pr?shfAgg(A.inRange(pr.from,pr.to)):null;
  const per=v=>v==null||!isFinite(v)?'—':rub(v)+'/ч',pc=v=>Math.round(v*100),ah=v=>v==null||!isFinite(v)?'—':(Math.round(v*10)/10).toString().replace('.',',')+' ч';
  if(!cur.n)return '<div class="an3-card"><div class="an3-empty">Смен за период нет. Отмечай выход, приезд, отъезд и возвращение — приложение посчитает, сколько стоит твой час.</div></div>';
  const hasPrev=prv&&prv.nl>0;
  let h='<div class="shf-hero"><small>ДОХОД ЗА РАБОЧИЙ ЧАС</small><b>'+per(cur.per)+'</b>'+(hasPrev&&cur.per!=null&&prv.per!=null?'<span>'+dl(cur.per,prv.per,true)+'</span>':'')+'</div>'
   +'<div class="an3-kpis" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">'
   +kpi('Эффективный час',per(cur.eff),hasPrev&&cur.eff!=null&&prv.eff!=null?dl(cur.eff,prv.eff,true):'')
   +kpi('Полезное время',pc(cur.share)+'%',prv&&prv.n?dl(pc(cur.share),pc(prv.share),true,true).replace(/ ₽/g,' п.п.'):'')+'</div>';
  /* выводы */
  const ins=[],push=(t,hh,ss)=>ins.push({t,h:hh,s:ss});
  const unl=cur.n-cur.nl;
  if(unl>0)push('tip','У '+unl+' '+(unl%10===1&&unl%100!==11?'смены':'смен')+' нет привязанного дохода','Они не попали в расчёт эффективности. Нажми на смену в списке ниже и привяжи доход.');
  if(cur.n<3)push('tip','Пока мало данных','После 5–7 смен выводы станут точнее: появятся лучшие дни недели и устойчивые тренды.');
  if(cur.nl){
   const avgOut=cur.out/60/cur.n;
   if(cur.share<0.5)push('warn','Работа занимает только '+pc(cur.share)+'% времени смены','В среднем '+A.dur(cur.out/cur.n)+' за смену уходит вне объекта. Это главный резерв: любая экономия на дороге и сборах сразу повышает час.');
   else if(cur.share>=0.7)push('good','Время используется эффективно','На работу уходит '+pc(cur.share)+'% смены. Дорога и сборы занимают немного.');
   else push('tip','Работа — '+pc(cur.share)+'% времени смены','Остальное — дорога и дела вне объекта (в среднем '+A.dur(cur.out/cur.n)+' за смену).');
   if(cur.per>0&&cur.eff!=null&&cur.eff<cur.per){const g=Math.round((1-cur.eff/cur.per)*100);if(g>=5)push(g>=40?'warn':'tip','Время вне работы «съедает» '+g+'% твоего часа','За рабочий час ты получаешь '+rub(cur.per)+', а за час занятости — '+rub(cur.eff)+'. Вот реальная цена одного часа, который ты отдаёшь смене.')}
   const avgTot=cur.tL/cur.nl,avgNet=(cur.pay-cur.ex)/cur.nl;
   if(avgTot>1.5&&avgNet>0){const ne=avgNet/(avgTot-0.5),d=ne-cur.eff;if(d>=1)push('tip','Полчаса экономии за смену = +'+rub(d)+'/ч','Если сократить дорогу или сборы на 30 минут, эффективный час вырастет с '+rub(cur.eff)+' до '+rub(ne)+'.')}
   if(cur.pay>0){const q=cur.ex/cur.pay;if(q>=0.15)push('warn','Расходы на работу — '+pc(q)+' выплаты','Проезд, еда и прочее забирают '+rub(cur.ex)+' из '+rub(cur.pay)+'. Проверь, что из этого можно сократить.');else if(cur.ex>0)push('good','Расходы на работу небольшие','Всего '+pc(q)+' выплаты ('+rub(cur.ex)+'), чистый доход почти не страдает.')}
   if(hasPrev&&prv.per!=null&&prv.per>0&&cur.per!=null){const d=(cur.per-prv.per)/prv.per;if(Math.abs(d)>=0.05)push(d>0?'good':'warn','Доход за рабочий час '+(d>0?'вырос':'снизился')+' на '+Math.abs(Math.round(d*100))+'%','Было '+rub(prv.per)+', стало '+rub(cur.per)+' по сравнению с прошлым периодом.')}
   if(hasPrev&&prv.eff!=null&&prv.eff>0&&cur.eff!=null){const d=(cur.eff-prv.eff)/prv.eff;if(Math.abs(d)>=0.05)push(d>0?'good':'warn','Эффективный час '+(d>0?'вырос':'снизился')+' на '+Math.abs(Math.round(d*100))+'%','Было '+rub(prv.eff)+', стало '+rub(cur.eff)+' по сравнению с прошлым периодом.')}
   const ef=cur.lk.filter(x=>x.c.perWork!=null).sort((a,b)=>b.c.perWork-a.c.perWork);
   if(ef.length>=3){const b=ef[0],w=ef[ef.length-1];if(b.c.perWork>w.c.perWork*1.3)push('tip','Большой разброс между сменами','Лучшая — '+A.dlab(b.s.date)+' ('+per(b.c.perWork)+'), слабее всего — '+A.dlab(w.s.date)+' ('+per(w.c.perWork)+') за рабочий час. Сравни, что отличало их: объект, заказчик, время выезда.')}
  }
  const grp=keyf=>{const g=new Map();cur.lk.forEach(x=>{keyf(x).forEach(k=>{const o=g.get(k)||{p:0,e:0,t:0,w:0,n:0};o.p+=x.c.payout;o.e+=x.c.exp;o.t+=x.c.total/60;o.w+=x.c.work/60;o.n++;g.set(k,o)})});return [...g].map(([k,o])=>({k,n:o.n,avgWk:o.n?o.w/o.n:null,per:o.w>0?o.p/o.w:null,eff:o.t>0?(o.p-o.e)/o.t:null})).sort((a,b)=>(b.per||0)-(a.per||0))};
  const srcKey=x=>{const s=A.srcOf(x.s);return [s||((x.c&&x.c.bonusCount>0)?'Без основного источника':'Без источника')]};
  const gRows=grp(srcKey),pRows=grp(x=>{const t=A.tagsOf(x.s);return t.length?t:['Без тега']});
  const bonusTotal=cur.bonus||0;
  const trk=pRows.filter(x=>x.k!=='Без тега'&&x.avgWk!=null&&x.n>=2).sort((a,b)=>b.avgWk-a.avgWk);
  if(trk.length>=2&&trk[0].avgWk>trk[trk.length-1].avgWk*1.15)push('tip','Смена с «'+trk[0].k+'» длиннее','На объекте в среднем '+A.dur(trk[0].avgWk*60)+' против '+A.dur(trk[trk.length-1].avgWk*60)+' с «'+trk[trk.length-1].k+'». Это чистое время работы, без дороги и ожидания.');
  if(gRows.length>1&&gRows[0].per>gRows[gRows.length-1].per*1.2)push('tip','«'+gRows[0].k+'» выгоднее по часу','Доход за рабочий час '+per(gRows[0].per)+' против '+per(gRows[gRows.length-1].per)+' у «'+gRows[gRows.length-1].k+'».');
  const order={warn:0,tip:1,good:2};ins.sort((a,b)=>order[a.t]-order[b.t]);
  if(ins.length)h+='<details class="an3-card an3-fold'+(ins.some(x=>x.t==='warn')?' has-warn':'')+'"><summary class="an3-fold-h"><b>Выводы и подсказки</b><span class="an3-fold-side"><em class="an3-fold-cnt">'+ins.length+'</em><i class="an3-fold-chev" aria-hidden="true"></i></span></summary><div class="an3-fold-b">'+ins.slice(0,7).map(x=>'<div class="shf-ins '+x.t+'"><b>'+esc(x.h)+'</b><p>'+esc(x.s)+'</p></div>').join('')+'</div></details>';
 h+=shfChart(r);
  /* график 1: эффективный час по сменам */
  const chrono=cur.rows.slice().sort((a,b)=>a.s.out<b.s.out?-1:1).slice(-20);
  const lab=x=>String(Number(x.s.date.slice(8)));
  /* график 2: время каждой смены */
  const mxT=Math.max(1,...chrono.map(x=>x.c.total));
  h+='<div class="an3-card">'+secHead('Из чего состоит смена','часы: работа и вне работы')
   +(function(){const n=chrono.length,full=n<=4,bw=n<=4?58:n<=8?38:n<=14?26:20,inner=n<=8,tot=n<=14;
     const fm=m=>{m=Math.round(m);const hh=Math.floor(m/60),mm=m%60;return full?hh+'ч'+String(mm).padStart(2,'0')+'м':hh+':'+String(mm).padStart(2,'0')};
     const seg=(cls,min,px)=>'<i class="'+cls+'" style="height:'+px.toFixed(1)+'px">'+(inner&&px>=13&&min>0?'<b>'+fm(min)+'</b>':'')+'</i>';
     return '<div class="shf-vb" style="--bw:'+bw+'px">'+chrono.map(x=>{const rd=x.c.road+x.c.unpaid,hw=x.c.work/mxT*100,ho=rd/mxT*100;return '<div class="c">'+(tot?'<em>'+fm(x.c.total)+'</em>':'')+'<div class="stk">'+seg('o',rd,ho)+seg('w',x.c.work,hw)+'</div></div>'}).join('')+'</div>'})()
   +'<div class="shf-ax">'+chrono.map((x,k)=>'<span>'+(chrono.length>14&&k%2?'':lab(x))+'</span>').join('')+'</div>'
   +'<div class="shf-leg" style="margin-top:8px"><span><i style="background:#0297DE"></i>работа '+A.dur(cur.work)+'</span><span><i style="background:#5c6f91"></i>вне работы '+A.dur(cur.out)+'</span></div>'
   +'<div class="shf-sum">Среднее за смену: работа '+A.dur(cur.work/cur.n)+', вне работы '+A.dur(cur.out/cur.n)+', всего '+A.dur(cur.tot/cur.n)+'</div></div>';
  /* график 3: рабочий час против часа занятости */
  if(cur.per>0&&cur.eff!=null)h+='<div class="an3-card">'+secHead('Цена часа','что остаётся после дороги и расходов')
   +[['Доход за рабочий час',cur.per],['Эффективный час занятости',cur.eff]].map(([t,v])=>'<div class="pf-row" style="padding:8px 0"><div class="pf-top"><b style="font-size:13px">'+t+'</b><em style="color:#fff">'+per(v)+'</em></div><div class="pf-bar"><i class="fa" style="width:'+Math.max(2,Math.max(0,v)/cur.per*100).toFixed(1)+'%"></i></div></div>').join('')+'</div>';
  const tbl=(hd,hint,first,rows,note)=>'<div class="an3-card">'+secHead(hd,hint)+'<div class="shf-tb"><div class="th"><span>'+first+'</span><span>Смен</span><span>Работа</span><span>Рабочий</span><span>Эфф.</span></div>'+rows.map(o=>'<div class="tr"><span class="nm">'+esc(o.k)+'</span><span>'+o.n+'</span><span>'+ah(o.avgWk)+'</span><b>'+per(o.per)+'</b><span>'+per(o.eff)+'</span></div>').join('')+'</div>'+(note?'<div class="an3-note shf-bonus-note">'+note+'</div>':'')+'</div>';
  h+=tbl('С кем работал','по тегам дохода · средняя смена, рабочий и эффективный час','Кто',pRows);
  if(gRows.length>1||bonusTotal>0)h+=tbl('По источникам','средняя смена, рабочий и эффективный час','Источник',gRows,'Бонусы не показываются отдельным источником: они входят в выплату и ставки основного источника своей смены. Если у смены только бонусы, она попадает в «Без основного источника».');
  {const MN=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'],bm=new Map(),bmb=new Map(),allSh=A.inRange('0000-01-01','9999-12-31');allSh.forEach(sx=>{const k=sx.date.slice(0,7);(bm.get(k)||bm.set(k,[]).get(k)).push(sx);const c=A.calc(sx);if(c&&c.bonus>0){const o=bmb.get(k)||{month:k,count:0,total:0};o.count+=Number(c.bonusCount)||0;o.total+=Number(c.bonus)||0;bmb.set(k,o)}});
   const mr=[...bm.keys()].sort().reverse().slice(0,6).map(k=>{const a=shfAgg(bm.get(k));return {k:MN[+k.slice(5,7)-1]+' '+k.slice(0,4),n:a.n,avgWk:a.n?a.work/60/a.n:null,per:a.per,eff:a.eff}});
   if(mr.length)h+=tbl('Итоги по месяцам','средняя смена, рабочий и эффективный час','Месяц',mr);
   const bonusMonths=[...bmb.values()].sort((a,b)=>b.month.localeCompare(a.month));
   if(bonusMonths.length)h+='<div class="an3-card shf-bonus-months">'+secHead('Бонусы к сменам','по месяцам: количество и сумма')+'<div class="shf-bm-list">'+bonusMonths.map(o=>'<div class="shf-bm-row"><b>'+esc(MN[+o.month.slice(5,7)-1]+' '+o.month.slice(0,4))+'</b><span>'+o.count+' шт. · '+rub(o.total)+'</span></div>').join('')+'</div><div class="an3-note shf-bonus-note">Учитываются только бонусы, привязанные к сменам. Свободный доход с источником «Бонус» остаётся в доходах и здесь не показывается.</div></div>'}
  h+='<details class="an3-card an3-fold"><summary class="an3-fold-h"><b>Все смены</b><span class="an3-fold-side"><small>нажми — расходы и доход</small><i class="an3-fold-chev" aria-hidden="true"></i></span></summary><div class="an3-fold-b">'+cur.rows.map(x=>{const c=x.c;return '<button type="button" class="shf-row" data-shf="'+esc(x.s.id)+'"><div><b>'+esc(A.dlab(x.s.date))+'</b>'+(A.cmOf(x.s)?'<small class="shf-cm">'+esc(A.cmOf(x.s))+'</small>':'')+'<small>'+A.dur(c.total)+' · работа '+A.dur(c.work)+' · вне работы '+A.dur(c.road+c.unpaid)+'</small>'+(c.bonus>0?'<small class="shf-bonus-row-info">в том числе бонус '+rub(c.bonus)+(c.bonusCount>1?' · '+c.bonusCount+' шт.':'')+'</small>':'')+'</div>'+(c.perWork!=null?'<em>'+per(c.perWork)+'</em>':'<em class="no">привязать доход</em>')+'</button>'}).join('')+'</div></details>';
  return h}

 let wkOff=0;window.__weekHtml=function(){ALL=ops();return secWk()};
 function wkRange(off){const n=new Date(),dow=(n.getDay()+6)%7,m=new Date(n.getFullYear(),n.getMonth(),n.getDate()-dow+off*7),e=new Date(m.getFullYear(),m.getMonth(),m.getDate()+6),f=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return {from:f(m),to:f(e),m,e}}
 function wkData(R){
  const MSx=['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
  const days=[];for(let i=0;i<7;i++){const d=new Date(R.m.getFullYear(),R.m.getMonth(),R.m.getDate()+i);days.push({date:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),inc:0,exp:0})}
  const ix={};days.forEach((d,i)=>ix[d.date]=i);const cats=new Map();let big=null,ti=0,te=0,ni=0,ne=0;
  ALL.forEach(o=>{const i=ix[o.date];if(i==null)return;
   if(o.type==='income'){days[i].inc+=o.amount;ti+=o.amount;ni++}
   else if(o.type==='expense'){days[i].exp+=o.amount;te+=o.amount;if(!o.refund&&o.amount>0){ne++;const k=o.categoryName||'Без категории';cats.set(k,(cats.get(k)||0)+o.amount);if(!big||o.amount>big.amount)big=o}}});
  const wd=window.__wdSet?window.__wdSet(ALL.filter(o=>o.type==='income'&&ix[o.date]!=null)).size:days.filter(d=>d.inc>0).length,SA=window.__shf;let sh={n:0,h:0,eff:null,per:null};
  try{const l=SA.inRange(R.from,R.to),c=l.map(x=>SA.calc(x)).filter(Boolean);sh.n=l.length;sh.h=c.reduce((a,x)=>a+(x.total||0),0)/60;const lk=c.filter(x=>x.linked&&x.eff!=null);if(lk.length){const p=lk.reduce((a,x)=>a+x.payout-x.exp,0),hh=lk.reduce((a,x)=>a+x.total/60,0);sh.eff=hh>0?p/hh:null;const wl=lk.reduce((a,x)=>a+x.work/60,0),pw=lk.reduce((a,x)=>a+x.payout,0);sh.per=wl>0?pw/wl:null}}catch(e){}
  return {days,ti,te,ni,ne,wd,avg:wd?ti/wd:0,cats,ppl:peopleAgg(R,false).filter(e=>e.n!=='Без тега').sort((a,b)=>b.s-a.s),big,sh,
   lab:Number(R.from.slice(8))+(R.from.slice(5,7)===R.to.slice(5,7)?'':' '+MSx[Number(R.from.slice(5,7))-1])+' – '+Number(R.to.slice(8))+' '+MSx[Number(R.to.slice(5,7))-1]}}
 function wkText(D,P,R){
  const L=[];L.push('Неделя '+D.lab);L.push('Доход: '+rub(D.ti)+' ('+D.wd+' раб. дн., '+rub(D.avg)+' за день)');L.push('Расходы: '+rub(D.te));L.push('Остаток: '+(D.ti-D.te>=0?'+':'−')+rub(Math.abs(D.ti-D.te)));
  if(D.sh.n)L.push('Смены: '+D.sh.n+', '+D.sh.h.toFixed(1).replace('.',',')+' ч'+(D.sh.per!=null?', рабочий час '+rub(D.sh.per):'')+(D.sh.eff!=null?', эффективный '+rub(D.sh.eff):''));
  const top=[...D.cats.entries()].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,3);if(top.length)L.push('Больше всего потрачено: '+top.map(x=>x[0]+' '+rub(x[1])).join(', '));
  if(D.ppl.length)L.push('С кем работал: '+D.ppl.map(x=>x.n+' '+rub(x.s)+' ('+x.c+')').join(', '));
  L.push('К прошлой неделе: доход '+(D.ti>=P.ti?'+':'−')+rub(Math.abs(D.ti-P.ti))+', расходы '+(D.te>=P.te?'+':'−')+rub(Math.abs(D.te-P.te)));return L.join('\n')}
 function secWk(){
  const R=wkRange(wkOff),RP=wkRange(wkOff-1),D=wkData(R),P=wkData(RP),WN=['пн','вт','ср','чт','пт','сб','вс'],net=D.ti-D.te;
  window.__wkText=wkText(D,P,R);
  const nav='<div class="an3-card" style="display:flex;align-items:center;justify-content:space-between;gap:8px"><button type="button" class="wk-ar" data-wk="-1" aria-label="Предыдущая неделя">‹</button><div style="text-align:center"><b style="font-size:16px">'+D.lab+'</b><small style="display:block;color:#7f93b3;font-size:11px">'+(wkOff===0?'текущая неделя, ещё идёт':wkOff===-1?'прошлая неделя':'неделя '+(wkOff)+'')+'</small></div><button type="button" class="wk-ar" data-wk="1" aria-label="Следующая неделя"'+(wkOff>=0?' disabled':'')+'>›</button></div>';
  if(!D.ni&&!D.ne)return nav+'<div class="an3-card"><div class="an3-empty">За эту неделю операций нет.</div></div>';
  const dd=(c,p,up)=>dl(c,P.ti||P.te||P.sh.n?p:null,up);
  let h=nav+'<div class="an3-kg">'+kpi('Доход',rub(D.ti),dd(D.ti,P.ti,true))+kpi('Расходы',rub(D.te),dd(D.te,P.te,false))+kpi('Остаток недели',(net<0?'−':'')+rub(Math.abs(net)),'<em class="an3-d">доход − расходы</em>')+kpi('За рабочий день',D.wd?rub(D.avg):'—','<em class="an3-d">'+D.wd+' раб. '+(D.wd%10===1&&D.wd!==11?'день':D.wd%10>=2&&D.wd%10<=4&&(D.wd<10||D.wd>20)?'дня':'дней')+'</em>')+'</div>';
  /* chart by days */
  const W=340,H=170,L=34,R2=8,T=10,B=22,pw=W-L-R2,ph=H-T-B,bw=pw/7;let mx=Math.max(1,...D.days.map(d=>Math.max(d.inc,d.exp)));const mag=Math.pow(10,Math.floor(Math.log10(mx))),st=[1,2,2.5,5,10].map(k=>k*mag).find(q=>mx/q<=4)||mag*10;mx=Math.ceil(mx/st)*st;
  const y=v=>T+ph-(v/mx)*ph;let g='';for(let v=0;v<=mx+1e-9;v+=st)g+='<line class="gl" x1="'+L+'" x2="'+(W-R2)+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(L-5)+'" y="'+(y(v)+3)+'" text-anchor="end">'+kfmt(v)+'</text>';
  D.days.forEach((d,i)=>{const bx=L+i*bw,w=bw*.34;if(d.inc>0)g+='<rect x="'+(bx+bw*.12)+'" y="'+y(d.inc)+'" width="'+w+'" height="'+(T+ph-y(d.inc))+'" rx="2" fill="#0297DE"/>';if(d.exp>0)g+='<rect x="'+(bx+bw*.12+w+2)+'" y="'+y(d.exp)+'" width="'+w+'" height="'+(T+ph-y(d.exp))+'" rx="2" fill="#FC734D"/>';g+='<text x="'+(bx+bw/2)+'" y="'+(H-6)+'" text-anchor="middle">'+WN[i]+'</text>'});
  h+='<div class="an3-card">'+secHead('По дням','доходы и расходы')+'<div style="display:flex;gap:14px;font-size:11px;color:#8fa6c4;margin:2px 0 8px"><span><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:#0297DE;margin-right:5px"></i>доход</span><span><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:#FC734D;margin-right:5px"></i>расход</span></div><div class="st-chart"><svg viewBox="0 0 '+W+' '+H+'">'+g+'</svg></div></div>';
  /* categories */
  const top=[...D.cats.entries()].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,5);
  if(top.length)h+='<div class="an3-card">'+secHead('На что ушло','топ категорий')+top.map(([k,v])=>{const pv=P.cats.get(k)||0,df=v-pv;return '<div class="ppl-r"><div class="ppl-t"><b>'+esc(k)+'</b><em>'+rub(v)+'</em></div><i style="--w:'+(v/top[0][1]*100).toFixed(0)+'%"></i><small>'+Math.round(v/Math.max(1,D.te)*100)+'% расходов · '+(P.te?(df>=0?'▲ +':'▼ −')+rub(Math.abs(df))+' к прошлой':'прошлая неделя без расходов')+'</small></div>'}).join('')+'</div>';
  /* people */
  if(D.ppl.length)h+='<div class="an3-card">'+secHead('С кем работал','за неделю')+D.ppl.map(x=>'<div class="ppl-r"><div class="ppl-t"><b>#'+esc(x.n)+'</b><em>'+rub(x.s)+'</em></div><small>'+x.c+' '+smPl(x.c)+' · в среднем '+(x.c?rub(x.s/x.c):'—')+' за смену'+(x.x?' · <span title="Доход с этим тегом не привязан ни к одной смене: например, услуга или смена без отметки">'+x.x+' '+dPl(x.x)+' вне смен · '+rub(x.xs)+'</span>':'')+'</small></div>').join('')+'</div>';
  /* shifts */
  if(D.sh.n)h+='<div class="an3-card">'+secHead('Смены','за неделю')+'<div class="an3-kg">'+kpi('Смен',String(D.sh.n),P.sh.n?dl(D.sh.n,P.sh.n,true,true):'')+kpi('Часов занятости',D.sh.h.toFixed(1).replace('.',','),'<em class="an3-d">дом → дом</em>')+(D.sh.per!=null?kpi('Доход за рабочий час',rub(D.sh.per)+'/ч',P.sh.per!=null?dl(D.sh.per,P.sh.per,true):''):'')+(D.sh.eff!=null?kpi('Эффективный час',rub(D.sh.eff)+'/ч',P.sh.eff!=null?dl(D.sh.eff,P.sh.eff,true):''):'')+'</div></div>';
  /* observations */
  const ins=[],bi=D.days.reduce((a,d)=>!a||d.inc>a.inc?d:a,null),dn=['понедельник','вторник','среду','четверг','пятницу','субботу','воскресенье'];
  if(P.ti>0&&D.ti>0){const p=Math.round((D.ti-P.ti)/P.ti*100);if(Math.abs(p)>=10)ins.push({t:p>0?'good':'warn',h:'Доход '+(p>0?'выше':'ниже')+' прошлой недели на '+Math.abs(p)+'%',s:(P.wd!==D.wd?'Рабочих дней '+D.wd+' против '+P.wd+'. ':'')+'За рабочий день '+rub(D.avg)+' против '+rub(P.avg)+'.'})}
  if(bi&&bi.inc>0&&D.wd>1)ins.push({t:'info',h:'Лучший день: '+dn[D.days.indexOf(bi)],s:rub(bi.inc)+', это '+Math.round(bi.inc/D.ti*100)+'% дохода недели.'});
  if(top.length&&D.te>0){const t0=top[0];ins.push({t:'info',h:'Больше всего ушло на «'+t0[0]+'»',s:rub(t0[1])+' ('+Math.round(t0[1]/D.te*100)+'% расходов).'})}
  if(P.te>0&&D.te>0){const p=Math.round((D.te-P.te)/P.te*100);if(Math.abs(p)>=20){const grow=[...D.cats.entries()].map(([k,v])=>[k,v-(P.cats.get(k)||0)]).sort((a,b)=>p>0?b[1]-a[1]:a[1]-b[1])[0];ins.push({t:p>0?'warn':'good',h:'Расходы '+(p>0?'выросли':'снизились')+' на '+Math.abs(p)+'%',s:grow?'Сильнее всего изменилась категория «'+grow[0]+'»: '+(grow[1]>=0?'+':'−')+rub(Math.abs(grow[1]))+'.':''})}}
  if(D.big&&D.big.amount>=Math.max(1000,D.te*.3))ins.push({t:'info',h:'Самая крупная трата: '+rub(D.big.amount),s:(D.big.categoryName||'')+(D.big.detail?' · '+D.big.detail:'')});
  if(net<0)ins.push({t:'warn',h:'Расходы больше дохода на '+rub(-net),s:'Покрыто из накоплений или буфера; в другой неделе может уравновеситься.'});
  if(ins.length)h+='<div class="an3-card">'+secHead('Что заметно')+ins.map(i=>'<div class="an3-ins '+i.t+'"><i></i><div><b>'+esc(i.h)+'</b><small>'+esc(i.s)+'</small></div></div>').join('')+'</div>';
  h+='<div class="an3-card"><button type="button" class="shf-btn2" id="wkCopy" style="margin-top:0">Скопировать отчёт текстом</button></div>';
  return h}
 document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-wk]');if(a&&!a.disabled){wkOff=Math.min(0,wkOff+Number(a.dataset.wk));(window.__wkPaint||window.renderAnalytics)();return}
  if(e.target.closest&&e.target.closest('#wkCopy')){const t=window.__wkText||'';const done=()=>{if(window.showToast)showToast('Отчёт скопирован')};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,()=>{});else{const ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');done()}catch(_){}ta.remove()}}});
 let dir='';

 window.__curRange=function(){ALL=ops();const r=range();return {r:r,pr:prevRange(r),lab:($('an3Label')||{}).textContent||'',period:period}};
 window.__repData=function(P,mult){
  const sv=[period,mo,acc,cat,ALL,EV],d={ti:0,te:0,ni:0,ne:0,wd:0,cats:[],bud:null,sav:null,stb:null,dist:null,deb:null,sh:{n:0,h:0,eff:null,per:null,src:[]}};
  try{
   period='all';acc='all';cat='all';ALL=ops();EV=evs();
   const T=ST(),r={from:P.from,to:P.to>T?T:P.to};
   const inc=pick(['income'],r),exp=pick(['expense'],r);
   d.ti=sum(inc);d.te=sum(exp);d.ni=inc.length;d.ne=exp.length;d.wd=window.__wdSet?window.__wdSet(inc).size:new Set(inc.map(o=>o.date)).size;
   const gc=groupsOf(exp,o=>o.categoryName||'Без категории');d.cats=[...gc.entries()].sort((a,b)=>b[1]-a[1]);
   try{const rows=budItems().map(i=>({name:i.name,lim:limOf(i.id)*mult,fact:gc.get(i.name)||0})).filter(x=>x.lim>0);
    if(rows.length)d.bud={lim:rows.reduce((a,x)=>a+x.lim,0),fact:rows.reduce((a,x)=>a+x.fact,0),over:rows.filter(x=>x.fact>x.lim).sort((a,b)=>(b.fact-b.lim)-(a.fact-a.lim))}}catch(e){}
   try{const keys=savKeys();if(keys.length){const S=e=>keys.reduce((a,k)=>a+lvl(k,e),0);d.sav={now:S(r.to),g:S(r.to)-S(prevDay(r.from))}}}catch(e){}
   try{const m=met(r),sc=stbScore(m);d.stb={t:sc.t,resM:m.resM,dti:m.dti,rate:m.rate}}catch(e){}
   try{const D=distCalc(r.from,r.to);d.dist={has:!!D.has,adh:D.adh,moved:D.moved}}catch(e){}
   try{const s2=t=>ALL.filter(o=>o.type===t&&inR(o,r)).reduce((a,o)=>a+(Number(o.amount)||0),0);
    d.deb={owed:debtNow('owed'),rec:debtNow('receivable'),paid:s2('debtPayment'),took:s2('borrowing'),lent:s2('lending'),ret:s2('debtReceived'),reserve:Math.max(0,Number(state.balances&&state.balances.reserveDebt)||0)}}catch(e){}
   try{const A=window.__shf,l=A.inRange(r.from,r.to),c=l.map(x=>({x,c:A.calc(x)})).filter(y=>y.c);d.sh.n=l.length;d.sh.h=c.reduce((t,y)=>t+(y.c.total||0),0)/60;
    const lk=c.filter(y=>y.c.linked&&y.c.eff!=null);if(lk.length){const pp=lk.reduce((t,y)=>t+y.c.payout-y.c.exp,0),hh=lk.reduce((t,y)=>t+y.c.total/60,0);d.sh.eff=hh>0?pp/hh:null;const wl=lk.reduce((t,y)=>t+y.c.work/60,0),pw=lk.reduce((t,y)=>t+y.c.payout,0);d.sh.per=wl>0?pw/wl:null}
    const g=new Map();c.forEach(y=>{const s=A.srcOf(y.x),k=s||((y.c&&y.c.bonusCount>0)?'Без основного источника':'Без источника');g.set(k,(g.get(k)||0)+1)});d.sh.src=[...g.entries()].sort((a,b)=>b[1]-a[1])}catch(e){}
  }catch(e){console.error(e)}
  period=sv[0];mo=sv[1];acc=sv[2];cat=sv[3];ALL=sv[4];EV=sv[5];return d};

 window.__budAvg=function(apply){
  const sv=[period,mo,acc,cat,ALL];let out={rows:[],totCur:0,totAvg:0};
  try{period='all';acc='all';cat='all';ALL=ops();
   const n=new Date(),ms=[1,2,3].map(k=>{const d=new Date(n.getFullYear(),n.getMonth()-k,1);return d.getFullYear()+'-'+pad(d.getMonth()+1)});
   const first=ALL.filter(o=>o.type==='expense').reduce((a,o)=>!a||o.date<a?o.date:a,''),use=ms.filter(m=>m+'-31'>=first.slice(0,7)+'-00');
   state.monthlyBudget=state.monthlyBudget||{};
   budItems().forEach(i=>{const tot=ALL.filter(o=>o.type==='expense'&&o.categoryName===i.name&&use.includes(o.date.slice(0,7))).reduce((a,o)=>a+o.amount,0),avg=tot>0&&use.length?Math.max(100,Math.round(tot/use.length/100)*100):0,cur=limOf(i.id);
    if(avg>0||cur>0){out.rows.push({id:i.id,name:i.name,cur:cur,avg:avg});out.totCur+=cur;out.totAvg+=avg}});
   out.months=use.length;
   if(apply){out.rows.forEach(r=>{if(r.avg>0)state.monthlyBudget[r.id]=r.avg});applyBudget()}
  }catch(e){console.error(e)}
  period=sv[0];mo=sv[1];acc=sv[2];cat=sv[3];ALL=sv[4];return out};
 window.renderAnalytics=function(){
  if(!$('an3Body'))return;
  ALL=ops();
  const r=range(),pr=prevRange(r);
  document.querySelectorAll('[data-an3-p]').forEach(b=>b.classList.toggle('active',b.dataset.an3P===period));
  document.querySelectorAll('[data-an3-s]').forEach(b=>b.classList.toggle('active',b.dataset.an3S===sec));
  (function(){const tb=$('an3Tabs'),ab=tb&&tb.querySelector('button.active');if(!tb||!ab)return;const tr=tb.getBoundingClientRect(),ar=ab.getBoundingClientRect();if(ar.left<tr.left||ar.right>tr.right)tb.scrollLeft+=(ar.left-tr.left)-(tr.width-ar.width)/2})();
  const lab=period==='month'?MF[r.vd.getMonth()]+' '+r.vd.getFullYear():period==='quarter'?'Последние 3 месяца':period==='year'?'Текущий год':'Всё время';
  $('an3Label').textContent=lab;$('an3Pager').classList.toggle('is-paged',period==='month');$('an3Prev').disabled=mo<=minMo();$('an3Next').disabled=mo>=0;
  fillFilters();
  $('an3Wrap').classList.toggle('an3-wk',sec==='wk'||sec==='dr');
  const fmtD=s=>Number(s.slice(8))+' '+MS[Number(s.slice(5,7))-1];
  $('an3Cmp').textContent=pr?'Сравнение с '+fmtD(pr.from)+' — '+fmtD(pr.to)+(pr.from.slice(0,4)!==pr.to.slice(0,4)?'':''):'Сравнение недоступно для «Всё время»';
  if(sec==='sum'||sec==='cap'||sec==='sav'||sec==='stb'||sec==='dr')EV=evs();
  const body=$('an3Body');
  body.innerHTML=sec==='inc'?secInc(r,pr):sec==='exp'?secExp(r,pr):sec==='cf'?secCf(r,pr):sec==='bud'?secBud(r,pr):sec==='cap'?secCap(r,pr):sec==='sav'?secSav(r,pr):sec==='dr'?secDr():sec==='stb'?secStb(r,pr):sec==='deb'?secDeb(r,pr):sec==='dist'?secDist(r,pr):sec==='shf'?secShf(r,pr):sec==='wk'?secWk():secSum(r,pr);
  if(dir){body.classList.remove('an3-sl','an3-sr');void body.offsetWidth;body.classList.add('an3-s'+dir);dir=''}
  try{const tb=$('an3Tabs'),act=tb&&tb.querySelector('button.active');window.__centerTab=()=>{const t=$('an3Tabs'),ac=t&&t.querySelector('button.active');if(!ac||!t.clientWidth)return;const tr=t.getBoundingClientRect(),ar=ac.getBoundingClientRect();t.scrollLeft+=(ar.left+ar.width/2)-(tr.left+tr.width/2)};window.__centerTab();setTimeout(window.__centerTab,120);setTimeout(window.__centerTab,500);requestAnimationFrame(()=>{if(!tb)return;tb.style.transform='translateZ(0)';tb.style.webkitTransform='translateZ(0)';tb.querySelectorAll('button').forEach(b=>{b.style.display='none'});void tb.offsetHeight;tb.querySelectorAll('button').forEach(b=>{b.style.display=''})})}catch(e){}
 };
 const root=()=>$('analytics');
 function init(){
  const an=root();if(!an)return;
  an.addEventListener('click',e=>{
   if(e.target.closest('#an3IncGoal')){openIncGoal();return}
   const dd_=e.target.closest('[data-an3-dd]');if(dd_){debDir=dd_.dataset.an3Dd;cat='all';window.renderAnalytics();return}
   const gt=e.target.closest('[data-an3-goto]');if(gt){sec=gt.dataset.an3Goto;window.renderAnalytics();const m=document.querySelector('main');if(m)m.scrollTop=0;return}
   const gg=e.target.closest('[data-an3-goal]');if(gg){openGoal(gg.dataset.an3Goal);return}
   if(e.target.closest('#an3GoalNew')){openGoal('');return}
   if(e.target.closest('#an3SavCfg')){openSav();return}
   const lb=e.target.closest('[data-an3-lim]');if(lb){openLim(lb.dataset.an3Lim,lb.dataset.name);return}
   if(e.target.closest('#an3Auto')){autoLimits();return}
   const p=e.target.closest('[data-an3-p]');if(p){period=p.dataset.an3P;window.renderAnalytics();return}
   const s=e.target.closest('[data-an3-s]');if(s){sec=s.dataset.an3S;window.renderAnalytics();const m=document.querySelector('main');if(m)m.scrollTop=0;return}
   if(e.target.closest('#an3Prev')){if(mo>minMo()){mo--;dir='r';window.renderAnalytics()}return}
   if(e.target.closest('#an3Next')){if(mo<0){mo++;dir='l';window.renderAnalytics()}return}
   const t=e.target.closest('.an3-tap');if(!t)return;
   if(t.dataset.go){showPage(t.dataset.go);return}
   const d=t.dataset,f={};if(d.type)f.type=d.type;f.period=d.period||hp();if(d.cat)f.category=decodeURIComponent(d.cat);if(d.search)f.search=decodeURIComponent(d.search);
   window.openHistoryWith(f);
   if(acc!=='all'&&$('operationAccountFilter'))$('operationAccountFilter').value=acc;
   if(d.acc&&$('operationAccountFilter'))$('operationAccountFilter').value=decodeURIComponent(d.acc);
   if(d.date&&$('operationDateFilter'))$('operationDateFilter').value=d.date;
   window.renderUnifiedOperations()});
  an.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.closest('.an3-tap')&&e.target.tagName!=='BUTTON'){e.preventDefault();e.target.closest('.an3-tap').click()}});
  an.addEventListener('change',e=>{if(e.target.id==='an3Cat'){cat=e.target.value;window.renderAnalytics()}});

  try{window.renderAnalytics()}catch(e){}
 }
 init();
})();

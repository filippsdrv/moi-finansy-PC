(function(){
 const $=id=>document.getElementById(id),ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()+'').padStart(2,'0'),today=()=>ymd(new Date());
 const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const GOALS=[['debt','Выбраться из долгов'],['cushion','Накопить подушку безопасности'],['dreams','Копить на мечты'],['invest','Растить инвестиции'],['control','Держать расходы под контролем'],['income','Зарабатывать эффективнее']];
 const HARD=[['forget','Забываю вносить траты'],['overspend','Трачу больше, чем планировал'],['irregular','Нестабильный доход'],['plan','Не следую распределению'],['debt','Долги давят']];
 const TONE=[['soft','Мягко · только реальная просрочка'],['normal','Обычно · подсказки и вопросы'],['strict','Строго · всё и сразу']];
 const TGT=[[1,'1 мес. расходов'],[3,'3 мес.'],[6,'6 мес.']];
 const DS=[['snow','Снежный ком · сначала маленький долг'],['aval','Лавина · сначала дорогой по процентам']];
 const GTIP={debt:'Открой «Долги» и выбери, какой закрыть первым. Начни с самого маленького или самого дорогого по процентам.',cushion:'Подушка растёт от каждого дохода. После следующего поступления проверь, дошла ли до неё положенная доля.',dreams:'Открой «Мечты» и посмотри, какая горит сильнее всего. Приоритет можно менять в любой момент.',invest:'Обнови стоимость активов и проверь, не пора ли перевести часть в «Доступные».',control:'Загляни в бюджет: лимиты на ключевые категории помогают держать траты в рамках.',income:'Привяжи доход к сменам и посмотри, где час выходит дороже.'};
 const addDays=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return ymd(x)};
 const diffDays=(a,b)=>Math.max(0,Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5));
 const weekday=d=>['вс','пн','вт','ср','чт','пт','сб'][new Date(d+'T12:00:00').getDay()];
 const C=()=>{const c=state.coach=state.coach||{};if(!c.snooze)c.snooze={};if(!Array.isArray(c.hard))c.hard=[];if(!Array.isArray(c.checkins))c.checkins=[];if(!Array.isArray(c.promises))c.promises=[];if(!c.review)c.review={};return c};
 const owedTotal=()=>(state.debts||[]).filter(d=>d.direction==='owed'&&!d.archived&&d.status!=='archived').reduce((a,d)=>a+(Number(d.remaining)||0),0);
 const tgtDef=()=>{try{const m=window.getHomeFinancialModeData();return m&&m.next?m.next.lowMonths:6}catch(e){return 3}};
 const gname=k=>(GOALS.find(g=>g[0]===k)||[])[1]||'';
 const monthExp=()=>Math.max(1,Number(state.monthlyExpenses)||1);
 function fmStage(){let m=null;try{m=window.getHomeFinancialModeData&&window.getHomeFinancialModeData()}catch(e){}
  const mode=m&&m.mode;let rentTarget=mode&&Number(mode.rent)>0?Number(mode.rent):0;
  if(!(rentTarget>0)){try{rentTarget=Number(currentVersion().params.rentTarget)||0}catch(e){}}
  let rentSaved=Math.min(rentTarget,Math.max(0,Number(state.balances&&state.balances.rent)||0)),rentDone=rentTarget<=0||rentSaved>=rentTarget;
  if(!rentDone&&rentTarget>0){try{const cov=window.RentPayments&&window.RentPayments.currentCoverage?window.RentPayments.currentCoverage(rentTarget,rentSaved):null;if(cov&&cov.covered){rentDone=true;rentSaved=rentTarget}}catch(e){}}
  const reserveDebt=Math.max(0,Math.round(Number(state.balances&&state.balances.reserveDebt)||0));
  const stage=!rentDone?'rent':reserveDebt>0?'debt':'clear';
  const cfg=mode&&mode.stages&&mode.stages[stage],reserveShare=stage==='debt'&&cfg?Number(cfg[2])||0:0;
  return {stage,rentTarget,rentSaved,rentLeft:Math.max(0,rentTarget-rentSaved),reserveDebt,reserveShare}}

 function nextDebt(){const c=C(),list=(state.debts||[]).filter(d=>d.direction==='owed'&&!d.archived&&d.status!=='archived'&&Number(d.remaining)>0);
  if(!list.length)return null;const by=c.debtStrategy==='aval'?((a,b)=>(Number(b.rate)||0)-(Number(a.rate)||0)||Number(a.remaining)-Number(b.remaining)):((a,b)=>Number(a.remaining)-Number(b.remaining)||String(a.due||'9999').localeCompare(String(b.due||'9999')));
  return list.slice().sort(by)[0]}
 function incomeAvg(){let F=null;try{F=window.__coachForecast&&window.__coachForecast()}catch(e){}return F&&F.inc>0?F.inc/3:0}
 function monthPay(){const inc=incomeAvg(),rem=owedTotal();if(!inc||!rem)return Math.min(12000,Math.max(1000,Math.round(rem/6)));return Math.max(1000,Math.round(inc*.2))}
 function cushionPlan(){const c=C(),need=(c.target||3)*monthExp(),have=Math.max(0,Number(state.balances.cushion)||0),left=Math.max(0,need-have),inc=incomeAvg();
  const plan=Math.max(1000,Math.round((inc||monthExp()*2)*.15));return {need,have,left,plan,months:left>0?Math.ceil(left/Math.max(1,plan)):0,pct:Math.min(100,have/need*100)}}
 function streak(){const c=C(),days=new Set(c.checkins.map(x=>x.date));let cur=today(),n=0;if(!days.has(cur))return 0;while(days.has(cur)){n++;cur=addDays(cur,-1)}return n}
 function monthDone(){const c=C(),m=today().slice(0,7);return c.checkins.filter(x=>String(x.date||'').slice(0,7)===m&&x.answer==='yes').length}
 function activePromise(){const c=C(),t=today();return c.promises.filter(x=>x.date<=t&&!x.done).sort((a,b)=>a.date.localeCompare(b.date))[0]||null}

 function debtSignals(){const out=[],t=today(),soon=addDays(t,3);
  (state.debts||[]).forEach(d=>{const rem=Number(d.remaining)||0;if(rem<=0||d.archived||d.status==='archived'||!d.due)return;const due=String(d.due).slice(0,10),owed=d.direction==='owed',nm=d.name||'';
   const k='debt_'+(owed?'o':'l')+'_'+(d.contactId||d.name);if(out.some(x=>x.id===k))return;
   if(due<t)out.push({id:k,urg:owed?92:58,tag:'debt',icon:owed?'🚨':'⏰',title:owed?'Просрочен долг: '+nm:nm+' просрочил возврат',text:(owed?'Ты должен ':'Тебе должны ')+fmt(rem)+', срок был '+due.split('-').reverse().join('.')+'.'+(owed?' Верни сегодня или договорись о переносе.':' Напомни о возврате.'),go:'debts',btn:owed?'Вернуть долг':'Открыть долги'});
   else if(due<=soon)out.push({id:k,urg:owed?72:46,tag:'debt',icon:'📅',title:(owed?'Скоро срок долга: ':'Скоро вернут: ')+nm,text:fmt(rem)+', срок '+due.split('-').reverse().join('.')+'.',go:'debts',btn:'Открыть долги'})});
  return out}
 function stateSignals(){const out=[],t=today();
  try{const ex=(state.expenses||[]).map(e=>e.date).filter(Boolean).sort(),last=ex[ex.length-1],y=addDays(t,-1);
   if(ex.length>5&&last<y){const gap=diffDays(last,t);out.push({id:'no_log',urg:58,tag:'control',icon:'✍️',title:'Внеси траты',text:'Последняя трата записана '+gap+' дн. назад. Если что-то покупал, внеси сейчас, пока помнишь.',go:'quick',btn:'Добавить'})}}catch(e){}
  try{const v=state.invest||{},vo=(v.ops||[]).filter(o=>o.type==='value').map(o=>o.date).sort(),dd=Number(v.remindDays===undefined?7:v.remindDays)||0,tot=(Number(v.value)||0)+(Number(v.locked)||0)+(Number(v.avail)||0);
   if(dd>0&&tot>0&&vo.length){const days=diffDays(vo[vo.length-1],t);if(days>=dd)out.push({id:'invest_stale',urg:40,tag:'invest',icon:'📈',title:'Обнови стоимость активов',text:'Последний раз ты обновлял '+days+' дн. назад. Без свежих цифр прибыль и доступная сумма на мечты считаются неточно.',go:'invest',btn:'Обновить'})}}catch(e){}
  return out}
 function goalSignals(){const c=C(),out=[],t=today();
  try{if(c.setAt&&diffDays(c.setAt,t)>=30&&diffDays(c.review.last||c.setAt,t)>=30)out.push({id:'coach_review',urg:60,tag:'x',icon:'🧭',title:'Пора пересмотреть приоритеты',text:'С последней настройки прошёл месяц. Цель та же или изменилась? Это займёт полминуты.',go:'survey',btn:'Настроить'})}catch(e){}
  try{if(c.goal==='cushion'){const p=cushionPlan();if(p.have>=p.need)out.push({id:'coach_reached',urg:95,tag:'x',icon:'🎉',title:'Цель достигнута: подушка '+(c.target||3)+' мес.',text:'В подушке '+fmt(p.have)+'. Выбери следующую цель: наставник перестроится под неё.',go:'survey',btn:'Выбрать цель'})}
   else if(c.goal==='debt'&&c.base&&c.base.debt>0&&owedTotal()<=0&&fmStage().stage==='clear')out.push({id:'coach_reached',urg:95,tag:'x',icon:'🎉',title:'Долги закрыты',text:'Ты полностью рассчитался. Выбери следующую цель.',go:'survey',btn:'Выбрать цель'})}catch(e){}
  return out}
 function boost(x){const c=C(),h=c.hard;let b=0;if(x.tag===c.goal)b+=25;
  if(h.includes('forget')&&x.id==='no_log')b+=20;if(h.includes('overspend')&&x.tag==='control')b+=10;if(h.includes('irregular')&&x.tag==='cushion')b+=10;
  if(h.includes('plan')&&x.id.indexOf('under_')===0)b+=15;if(h.includes('debt')&&x.tag==='debt')b+=12;return b}
 function allSignals(){const c=C(),t=today(),st=fmStage().stage;let a=[];try{a=a.concat(window.__coachSignals?window.__coachSignals():[])}catch(e){}a=a.concat(debtSignals(),stateSignals(),c.done?goalSignals():[]);
  if(st!=='clear'){const hide=['under_oblig','under_other','sav_low','debt','cushion'];a=a.filter(x=>hide.indexOf(x.id)<0)}
  const p=activePromise();if(p&&p.date<t)a.push({id:'promise_'+p.id,urg:82,tag:'control',icon:'🤝',title:'Ты обещал',text:'Обещание от '+p.date.split('-').reverse().join('.')+': '+esc(p.text)+'. Отметь выполнение или скажи, что сорвалось.',go:'promise',btn:'Ответить'});
  return a.map(x=>({x,s:x.urg+boost(x)})).sort((p,q)=>q.s-p.s).map(o=>{o.x.score=o.s;o.x.snoozed=c.snooze[o.x.id]===t;return o.x})}
 const isHot=x=>x.urg>=70||x.score>=85;

 function question(){const c=C(),t=today(),q=c.checkins.find(x=>x.date===t);
  if(q)return {id:'q_'+t,answered:true,answer:q.answer,title:'Спасибо, услышал',text:q.answer==='yes'?'Отлично. Обещание записано, вечером проверю результат.':q.answer==='part'?'Частично — тоже шаг. Учту это в плане на следующий доход.':'Бывает. Завтра предложу более спокойную сумму.'};
  const st=fmStage();
  if((c.goal==='cushion'||c.goal==='debt')&&st.stage==='rent')return {id:'q_'+t,title:'Сначала накопить аренду?',text:'Собрано '+fmt(st.rentSaved)+' из '+fmt(st.rentTarget)+', осталось '+fmt(st.rentLeft)+'. Пока аренда не накоплена, по режиму подушка и долги не финансируются из дохода.'};
  if((c.goal==='cushion'||c.goal==='debt')&&st.stage==='debt')return {id:'q_'+t,title:'Вернуть долг резервам?',text:'Аренда накоплена. Долг резервам — '+fmt(st.reserveDebt)+'. По режиму на возврат идёт '+st.reserveShare+'% дохода. Подушка и внешние долги — после возврата.'};
  if(c.goal==='cushion'){const p=cushionPlan();return {id:'q_'+t,title:'Отложить '+fmt(p.plan)+' на подушку?',text:'План: '+fmt(p.have)+' из '+fmt(p.need)+'. Осталось '+p.months+' мес. при текущем темпе. Ответ запомню и проверю вечером.'}}
  if(c.goal==='debt'){const d=nextDebt(),pay=monthPay();return {id:'q_'+t,title:d?'Готов закрыть «'+(d.name||'долг')+'» первым?':'Готов составить план без долгов?',text:d?'Направим '+fmt(Math.min(pay,Number(d.remaining)||pay))+' в месяц. Это ускорит закрытие и освободит деньги.':'Отлично. Теперь выберем новую цель.'}}
  if(c.goal==='control')return {id:'q_'+t,title:'Держим расходы сегодня?',text:'Поставь лимит на ключевые категории и вечером отметь, получилось ли уложиться.'};
  return {id:'q_'+t,title:'Что сделал сегодня для цели: '+gname(c.goal)+'?',text:'Один маленький шаг записать проще, чем потом вспоминать.'}}

 function planCard(){const c=C(),st=fmStage();
  if((c.goal==='cushion'||c.goal==='debt')&&st.stage==='rent'){const w=st.rentTarget>0?Math.min(100,st.rentSaved/st.rentTarget*100):100;return '<div class="plans"><div class="plan"><small>СЕЙЧАС · АРЕНДА</small><b>Осталось накопить '+fmt(st.rentLeft)+'</b><p>Собрано '+fmt(st.rentSaved)+' из '+fmt(st.rentTarget)+'. По режиму сначала закрывается аренда, остальное — после неё.</p><div class="pbar"><u style="width:'+w.toFixed(1)+'%"></u></div></div></div>'}
  if((c.goal==='cushion'||c.goal==='debt')&&st.stage==='debt')return '<div class="plans"><div class="plan alert"><small>СЕЙЧАС · ДОЛГ РЕЗЕРВАМ</small><b>Вернуть резервам '+fmt(st.reserveDebt)+'</b><p>Аренда накоплена. По режиму '+st.reserveShare+'% дохода идёт на возврат долгов резервам. Подушка и внешние долги — после этого.</p></div></div>';
  if(c.goal==='cushion'){const p=cushionPlan(),d=nextDebt();return '<div class="plans"><div class="plan"><small>ПОДУШКА · ПЛАН</small><b>'+fmt(p.plan)+' в месяц</b><p>'+fmt(p.have)+' / '+fmt(p.need)+' · осталось '+(p.months||0)+' мес.</p><div class="pbar"><u style="width:'+p.pct.toFixed(1)+'%"></u></div></div>'
   +(d?'<div class="plan alert"><small>СЛЕДУЮЩИЙ ДОЛГ · '+(c.debtStrategy==='aval'?'ЛАВИНА':'СНЕЖНЫЙ КОМ')+'</small><b>'+esc(d.name||'Долг')+' · '+fmt(Number(d.remaining)||0)+'</b><p>Платёж '+fmt(Math.min(monthPay(),Number(d.remaining)||monthPay()))+'/мес.'+(d.due?' · срок '+String(d.due).slice(0,10).split('-').reverse().join('.'):'')+'</p></div>':'')+'</div>'}
  if(c.goal==='debt'){const d=nextDebt(),pay=monthPay();return '<div class="plans">'+(d?'<div class="plan alert"><small>СЛЕДУЮЩИЙ ДОЛГ · '+(c.debtStrategy==='aval'?'ЛАВИНА':'СНЕЖНЫЙ КОМ')+'</small><b>'+esc(d.name||'Долг')+' · '+fmt(Number(d.remaining)||0)+'</b><p>Платим '+fmt(Math.min(pay,Number(d.remaining)||pay))+' в месяц</p><div class="pbar"><u style="width:'+Math.min(100,(pay/(Number(d.remaining)||pay)*100)).toFixed(1)+'%"></u></div></div>':'<div class="plan"><small>ДОЛГИ</small><b>Всё закрыто</b><p>Самое время выбрать новую цель.</p></div>')+'</div>'}
  return ''}
 function forecast(){const c=C();if(c.goal!=='cushion'||fmStage().stage!=='clear')return '';
  const p=cushionPlan();let F=null;try{F=window.__coachForecast&&window.__coachForecast()}catch(e){}
  let ln='';if(F&&F.inc>0){const pm=F.p/3,fm=F.f/3,share=F.f/F.inc*100,plan=F.p/F.inc*100,left=p.need-p.have;
   ln='<p>За 3 месяца в подушку приходило в среднем <b>'+fmt(Math.round(fm))+'</b> в месяц ('+share.toFixed(0)+'% дохода). По режиму должно было <b>'+fmt(Math.round(pm))+'</b> ('+plan.toFixed(0)+'%).</p>'
    +(left<=0?'':'<p>'+(fm>0?'При таком темпе до цели примерно <b>'+Math.ceil(left/fm)+' мес.</b>':'Подушка за этот период не росла.')+(pm>fm+500?' Разница с планом уходит на переводы из подушки: верни её или не трогай.':'')+'</p>')}
  else ln='<p>Пока мало данных по доходам, чтобы сделать прогноз.</p>';
  return '<div class="fc"><div class="fh"><b>Подушка → '+c.target+' мес. расходов</b><span>'+fmt(p.have)+' из '+fmt(p.need)+'</span></div><div class="fb"><u style="width:'+p.pct.toFixed(1)+'%"></u></div>'+ln+'</div>'}
 function card(x){return '<div class="ca'+(isHot(x)?' hot':'')+'"><div class="ci">'+(x.icon||'💡')+'</div><div class="cb"><h4>'+esc(x.title)+'</h4><p>'+esc(x.text)+'</p><div class="cr"><button type="button" class="go" data-c="go" data-id="'+esc(x.id)+'">'+esc(x.btn||'Открыть')+'</button>'+(x.snoozed?'<button type="button" class="lt" data-c="back" data-id="'+esc(x.id)+'">Вернуть</button>':'<button type="button" class="lt" data-c="later" data-id="'+esc(x.id)+'">Позже</button>')+'</div></div></div>'}
 function questionCard(q,answered){return '<div class="qday'+(answered?' done':'')+'"><div class="qh"><small>ВОПРОС ДНЯ · '+today().split('-').reverse().join('.')+'</small><span class="qstreak">🔥 '+streak()+' · ✅ '+monthDone()+'</span></div><h3>'+esc(q.title)+'</h3><p>'+esc(q.text)+'</p>'
  +(answered?'<div class="qans">Ответ сохранён · '+esc(q.answer||'')+'</div>':'<div class="qa"><button type="button" data-c="answer" data-v="yes">Да, сделаю</button><button type="button" data-c="answer" data-v="part">Частично</button><button type="button" data-c="answer" data-v="no">Не получилось</button></div>')+'</div>'}
 function weekly(){const c=C(),t=today(),last=c.review.last;const due=!last||diffDays(last,t)>=7;
  if(!due)return '<div class="weekly muted"><small>НЕДЕЛЬНЫЙ РАЗБОР</small><p>Следующий разбор — '+addDays(last,7).split('-').reverse().join('.')+'. Пока отвечай на вопросы дня.</p></div>';
  const good=monthDone(),p=activePromise();return '<div class="weekly"><small>НЕДЕЛЬНЫЙ РАЗБОР · '+weekday(t)+'</small><h3>Что получилось, а что нет</h3><p>За месяц выполнено '+good+' обещаний. '+(p?'Есть неотмеченное обещание от '+p.date.split('-').reverse().join('.')+'.':'Незакрытых обещаний нет.')+'</p><div class="qa"><button type="button" data-c="review" data-v="ok">Всё ок, продолжим</button><button type="button" data-c="review" data-v="hard">Было сложно</button><button type="button" data-c="review" data-v="goal">Сменить цель</button></div></div>'}
 function render(){const c=C(),all=c.done?allSignals():[],act=all.filter(x=>!x.snoozed),hot=act.filter(isHot),o=$('coachOrb');
  if(o){const mode=!c.done?'new':hot.length?'hot':(act.length&&c.tone!=='soft')?'tip':'calm';o.className='coach-orb '+mode;const b=$('coachBadge'),n=!c.done?'!':hot.length?String(hot.length):(act.length&&c.tone==='strict')?String(act.length):'';b.textContent=n;b.hidden=!n}
  const root=$('coachBody');if(!root)return;root._list=all;
  if(!c.done){root.innerHTML='<div class="setup"><b>Наставник включает контроль</b>Пять коротких вопросов: к чему идёшь, что даётся тяжелее всего, как считать долги, как часто спрашивать и как строго напоминать. Дальше приложение само предложит первый шаг, запомнит ответ и будет проверять его.<br><button type="button" data-c="survey">Начать</button></div>';return}
  const q=question(),rest=act.filter(x=>!isHot(x)),sn=all.filter(x=>x.snoozed),stg=fmStage();
  const okTip=(stg.stage!=='clear'&&(c.goal==='cushion'||c.goal==='debt'))?(stg.stage==='rent'?'Сейчас по режиму копится аренда. Подушка и долги — после неё.':'Аренда накоплена: сейчас по режиму возвращается долг резервам. Подушка и внешние долги — после этого.'):(GTIP[c.goal]||'Продолжай в том же духе.');
  root.innerHTML=questionCard(q,!!q.answered)+planCard()+weekly()+forecast()
   +'<p class="cm">Цель: <b>'+esc(gname(c.goal))+'</b>. '+(hot.length?'Сначала срочное, потом остальное.':act.length?'Срочного нет, но есть что подтянуть.':'Сейчас всё в порядке.')+'</p>'
   +(hot.length?'<div class="cs hotk">СРОЧНО</div>'+hot.map(card).join(''):'')
   +(rest.length?'<div class="cs">СТОИТ СДЕЛАТЬ · '+Math.min(2,rest.length)+' из '+rest.length+'</div>'+rest.slice(0,2).map(card).join(''):'')
   +(!act.length?'<div class="ok"><b>Срочного нет 👍</b>'+esc(okTip)+'</div>':'')
   +(sn.length?'<div class="cs">ОТЛОЖЕНО ДО ЗАВТРА</div>'+sn.map(card).join(''):'')
   +'<button type="button" class="cset" data-c="survey">Настроить цель, план и тон</button>'}
 function go(x){if(!x||!x.go)return;if(x.go==='survey'){survey();return}if(x.go==='quick'){const b=$('navAdd');if(b)b.click();return}if(x.go==='promise'){const p=activePromise();if(p&&p.id===x.id.replace('promise_','')){answer('yes');return}}const g=x.go.split(':');try{showPage(g[0]);if(g[1])setTimeout(()=>{const t=document.querySelector('#an3Tabs [data-an3-s="'+g[1]+'"]');if(t)t.click()},260)}catch(e){}}
 function answer(v){const c=C(),t=today();if(c.checkins.some(x=>x.date===t))return;const q=question(),st=fmStage(),goalStage=(c.goal==='cushion'||c.goal==='debt')&&st.stage!=='clear';const yesText=goalStage?(st.stage==='rent'?'Накопить на аренду':'Вернуть долг резервам'):(c.goal==='cushion'?'Отложить '+fmt(cushionPlan().plan)+' на подушку':c.goal==='debt'?'Сделать платёж по долгу':'Сделать шаг к цели');const text=v==='yes'?yesText:v==='part'?'Частичный шаг':'Отложено без шага';
  c.checkins.push({date:t,question:q.title,answer:v,text});if(v==='yes')c.promises.push({id:'p_'+Date.now(),date:t,text,done:false});else if(v==='part')c.promises.push({id:'p_'+Date.now(),date:t,text:'Частично: '+text,done:false});persist();render();showToast(v==='yes'?'Обещание записано · вечером проверю':v==='part'?'Учту частичный шаг':'Без шага — завтра предложу меньше')}
 function review(v){const c=C(),t=today();c.review.last=t;if(v==='goal'){survey();render();return}if(v==='hard'){c.target=Math.max(1,(Number(c.target)||3)-1);showToast('План смягчён: цель уменьшена')}else showToast('Неделя зафиксирована');persist();render()}
 function survey(){let m=$('coachSurvey');if(m)m.remove();const c=C(),sel={goal:c.goal||'',hard:c.hard.slice(),tone:c.tone||'normal',target:String(c.target||tgtDef()),debtStrategy:c.debtStrategy||'snow'};
  m=document.createElement('div');m.id='coachSurvey';m.className='an3-modal';
  const chips=(k,arr,multi)=>'<div class="ch2" data-k="'+k+'">'+arr.map(([v,t])=>'<button type="button" data-v="'+v+'" class="'+((multi?sel.hard.includes(v):sel[k]===v)?'on':'')+'">'+t+'</button>').join('')+'</div>';
  m.innerHTML='<div class="sh"><small>НАСТАВНИК</small><h3>К чему идём?</h3><div class="q">Главная цель сейчас</div>'+chips('goal',GOALS)+'<div class="q">Что даётся тяжелее всего? <i>можно несколько</i></div>'+chips('hard',HARD,true)+'<div class="q">Порядок закрытия долгов</div>'+chips('debtStrategy',DS)+'<div class="q">Если цель — подушка: до какого запаса <i>дойдём — предложу новую цель</i></div>'+chips('target',TGT.map(([v,t])=>[String(v),t]))+'<div class="q">Как напоминать <i>вопросы дня все равно приходят</i></div>'+chips('tone',TONE)+'<button type="button" class="sv" data-s="save">Готово</button></div>';
  document.body.appendChild(m);
  m.addEventListener('click',e=>{if(e.target===m){m.remove();return}const b=e.target.closest('button');if(!b)return;
   if(b.dataset.s==='save'){if(!sel.goal){sel.goal='control'}const c2=C();c2.goal=sel.goal;c2.hard=sel.hard;c2.tone=sel.tone;c2.target=Number(sel.target)||3;c2.debtStrategy=sel.debtStrategy;c2.done=true;c2.setAt=today();c2.base={debt:owedTotal()};c2.review=c2.review||{};persist();m.remove();render();showToast('Наставник настроен');return}
   const g=b.parentNode.dataset.k,v=b.dataset.v;if(!g)return;if(g==='hard'){const i=sel.hard.indexOf(v);if(i<0)sel.hard.push(v);else sel.hard.splice(i,1);b.classList.toggle('on')}else{sel[g]=v;b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))}});
  m.hidden=false}
 document.addEventListener('click',e=>{const t=e.target;if(!t.closest)return;
  if(t.closest('#coachOrb')){showPage('coach');return}
  if(t.closest('#coachBack')){showPage('home');return}
  const a=t.closest('#coach [data-c="answer"]');if(a){answer(a.dataset.v);return}
  const r=t.closest('#coach [data-c="review"]');if(r){review(r.dataset.v);return}
  const done=t.closest('#coach [data-c="promiseDone"]');if(done){const c=C(),p=c.promises.find(x=>String(x.id)===done.dataset.id);if(p){p.done=true;persist();render();showToast('Обещание закрыто')}return}
  const b=t.closest('#coach [data-c]');if(!b)return;const k=b.dataset.c,root=$('coachBody');
  if(k==='survey')survey();else if(k==='later'){C().snooze[b.dataset.id]=today();persist();render()}
  else if(k==='back'){delete C().snooze[b.dataset.id];persist();render()}
  else if(k==='go')go((root._list||[]).find(x=>x.id===b.dataset.id))});
 try{const sp=window.showPage;if(typeof sp==='function'){window.showPage=function(id){const r=sp.apply(this,arguments);if(id==='coach'){try{$('headerSubtitle').textContent='Наставник спросит, запомнит и проверит.';render();window.scrollTo(0,0)}catch(e){}}return r}}}catch(e){}
 try{const rd=window.renderDashboard;if(typeof rd==='function'){window.renderDashboard=function(){const r=rd.apply(this,arguments);try{render()}catch(e){}return r}}}catch(e){}
 window.__coachRender=render;setTimeout(()=>{try{render()}catch(e){}},400);
})();

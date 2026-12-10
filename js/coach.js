(function(){
 const $=id=>document.getElementById(id),ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),today=()=>ymd(new Date());
 const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const GOALS=[['debt','Выбраться из долгов'],['cushion','Накопить подушку безопасности'],['dreams','Копить на мечты'],['invest','Растить инвестиции'],['control','Держать расходы под контролем'],['income','Зарабатывать эффективнее']];
 const HARD=[['forget','Забываю вносить траты'],['overspend','Трачу больше, чем планировал'],['irregular','Нестабильный доход'],['plan','Не следую распределению'],['debt','Долги давят']];
 const TONE=[['soft','Мягко · мигать только при срочном'],['normal','Обычно · и при обычных подсказках'],['strict','Строго · всё и сразу']];
 const TGT=[[1,'1 мес. расходов'],[3,'3 мес.'],[6,'6 мес.']];
 const GTIP={debt:'Открой «Долги» и выбери, какой закрыть первым. Начни с самого маленького или самого дорогого по процентам.',cushion:'Подушка растёт от каждого дохода. После следующего поступления проверь, дошла ли до неё положенная доля.',dreams:'Открой «Мечты» и посмотри, какая горит сильнее всего. Приоритет можно менять в любой момент.',invest:'Обнови стоимость активов и проверь, не пора ли перевести часть в «Доступные».',control:'Загляни в бюджет: лимиты на ключевые категории помогают держать траты в рамках.',income:'Привяжи доход к сменам и посмотри, где час выходит дороже.'};
 const C=()=>{const c=state.coach=state.coach||{};if(!c.snooze)c.snooze={};if(!Array.isArray(c.hard))c.hard=[];return c};
 const owedTotal=()=>(state.debts||[]).filter(d=>d.direction==='owed'&&!d.archived&&d.status!=='archived').reduce((a,d)=>a+(Number(d.remaining)||0),0);
 const tgtDef=()=>{try{const m=window.getHomeFinancialModeData();return m&&m.next?m.next.lowMonths:6}catch(e){return 3}};
 const gname=k=>(GOALS.find(g=>g[0]===k)||[])[1]||'';
 function debtSignals(){const out=[],t=today(),soon=ymd(new Date(Date.now()+3*864e5));
  (state.debts||[]).forEach(d=>{const rem=Number(d.remaining)||0;if(rem<=0||d.archived||d.status==='archived'||!d.due)return;const due=String(d.due).slice(0,10),owed=d.direction==='owed',nm=d.name||'';
   const k='debt_'+(owed?'o':'l')+'_'+(d.contactId||d.name);if(out.some(x=>x.id===k))return;
   if(due<t)out.push({id:k,urg:owed?92:58,tag:'debt',icon:owed?'🚨':'⏰',title:owed?'Просрочен долг: '+nm:nm+' просрочил возврат',text:(owed?'Ты должен ':'Тебе должны ')+fmt(rem)+', срок был '+due.split('-').reverse().join('.')+'.'+(owed?' Верни сегодня или договорись о переносе.':' Напомни о возврате.'),go:'debts',btn:owed?'Вернуть долг':'Открыть долги'});
   else if(due<=soon)out.push({id:k,urg:owed?72:46,tag:'debt',icon:'📅',title:(owed?'Скоро срок долга: ':'Скоро вернут: ')+nm,text:fmt(rem)+', срок '+due.split('-').reverse().join('.')+'.',go:'debts',btn:'Открыть долги'})});
  return out}
 function stateSignals(){const out=[],t=today();
  try{const ex=(state.expenses||[]).map(e=>e.date).filter(Boolean).sort(),last=ex[ex.length-1],y=ymd(new Date(Date.now()-864e5));
   if(ex.length>5&&last<y){const gap=Math.round((new Date(t)-new Date(last))/864e5);out.push({id:'no_log',urg:58,tag:'control',icon:'✍️',title:'Внеси траты',text:'Последняя трата записана '+gap+' дн. назад. Если что-то покупал, внеси сейчас, пока помнишь.',go:'quick',btn:'Добавить'})}}catch(e){}
  try{const v=state.invest||{},vo=(v.ops||[]).filter(o=>o.type==='value').map(o=>o.date).sort(),dd=Number(v.remindDays===undefined?7:v.remindDays)||0,tot=(Number(v.value)||0)+(Number(v.locked)||0)+(Number(v.avail)||0);
   if(dd>0&&tot>0&&vo.length){const days=Math.round((new Date(t)-new Date(vo[vo.length-1]))/864e5);if(days>=dd)out.push({id:'invest_stale',urg:40,tag:'invest',icon:'📈',title:'Обнови стоимость активов',text:'Последний раз ты обновлял '+days+' дн. назад. Без свежих цифр прибыль и доступная сумма на мечты считаются неточно.',go:'invest',btn:'Обновить'})}}catch(e){}
  return out}
function goalSignals(){const c=C(),out=[],t=today();
  try{if(c.setAt&&Math.round((new Date(t)-new Date(c.setAt))/864e5)>=30)out.push({id:'coach_review',urg:60,tag:'x',icon:'🧭',title:'Пора пересмотреть приоритеты',text:'С последней настройки прошёл месяц. Цель та же или изменилась? Это займёт полминуты.',go:'survey',btn:'Настроить'})}catch(e){}
  try{if(c.goal==='cushion'){const need=(c.target||3)*Math.max(1,Number(state.monthlyExpenses)||1),have=Math.max(0,Number(state.balances.cushion)||0);if(have>=need)out.push({id:'coach_reached',urg:95,tag:'x',icon:'🎉',title:'Цель достигнута: подушка '+(c.target||3)+' мес.',text:'В подушке '+fmt(have)+'. Выбери следующую цель: наставник перестроится под неё.',go:'survey',btn:'Выбрать цель'})}
   else if(c.goal==='debt'&&c.base&&c.base.debt>0&&owedTotal()<=0)out.push({id:'coach_reached',urg:95,tag:'x',icon:'🎉',title:'Долги закрыты',text:'Ты полностью рассчитался. Выбери следующую цель.',go:'survey',btn:'Выбрать цель'})}catch(e){}
  return out}
 function boost(x){const c=C(),h=c.hard;let b=0;if(x.tag===c.goal)b+=25;
  if(h.includes('forget')&&x.id==='no_log')b+=20;if(h.includes('overspend')&&x.tag==='control')b+=10;if(h.includes('irregular')&&x.tag==='cushion')b+=10;
  if(h.includes('plan')&&x.id.indexOf('under_')===0)b+=15;if(h.includes('debt')&&x.tag==='debt')b+=12;return b}
 function list(){const c=C(),t=today();let a=[];try{a=a.concat(window.__coachSignals?window.__coachSignals():[])}catch(e){}a=a.concat(debtSignals(),stateSignals(),c.done?goalSignals():[]);
  a=a.map(x=>({x,s:x.urg+boost(x)})).sort((p,q)=>q.s-p.s);return a.map(o=>{o.x.score=o.s;o.x.snoozed=c.snooze[o.x.id]===t;return o.x})}
 const isHot=x=>x.urg>=70||x.score>=85;
 function forecast(){const c=C();if(c.goal!=='cushion')return '';
  const mExp=Math.max(1,Number(state.monthlyExpenses)||1),tg=c.target||3,need=tg*mExp,have=Math.max(0,Number(state.balances.cushion)||0),pct=Math.min(100,have/need*100);
  let F=null;try{F=window.__coachForecast&&window.__coachForecast()}catch(e){}
  let ln='';if(F&&F.inc>0){const pm=F.p/3,fm=F.f/3,share=F.f/F.inc*100,plan=F.p/F.inc*100,left=need-have;
   ln='<p>За 3 месяца в подушку приходило в среднем <b>'+fmt(Math.round(fm))+'</b> в месяц ('+share.toFixed(0)+'% дохода). По режиму должно было <b>'+fmt(Math.round(pm))+'</b> ('+plan.toFixed(0)+'%).</p>'
    +(left<=0?'':'<p>'+(fm>0?'При таком темпе до цели примерно <b>'+Math.ceil(left/fm)+' мес.</b>':'Подушка за этот период не росла.')+(pm>fm+500?' Разница с планом уходит на переводы из подушки: верни её или не трогай.':'')+'</p>')}
  else ln='<p>Пока мало данных по доходам, чтобы сделать прогноз.</p>';
  return '<div class="fc"><div class="fh"><b>Подушка → '+tg+' мес. расходов</b><span>'+fmt(have)+' из '+fmt(need)+'</span></div><div class="fb"><u style="width:'+pct.toFixed(1)+'%"></u></div>'+ln+'</div>'}
 function card(x){return '<div class="ca'+(isHot(x)?' hot':'')+'"><div class="ci">'+(x.icon||'💡')+'</div><div class="cb"><h4>'+esc(x.title)+'</h4><p>'+esc(x.text)+'</p><div class="cr"><button type="button" class="go" data-c="go" data-id="'+esc(x.id)+'">'+esc(x.btn||'Открыть')+'</button>'+(x.snoozed?'<button type="button" class="lt" data-c="back" data-id="'+esc(x.id)+'">Вернуть</button>':'<button type="button" class="lt" data-c="later" data-id="'+esc(x.id)+'">Позже</button>')+'</div></div></div>'}
 function render(){const c=C(),all=c.done?list():[],act=all.filter(x=>!x.snoozed),hot=act.filter(isHot),o=$('coachOrb');
  if(o){const mode=!c.done?'new':hot.length?'hot':(act.length&&c.tone!=='soft')?'tip':'calm';o.className='coach-orb '+mode;const b=$('coachBadge'),n=!c.done?'!':hot.length?String(hot.length):(act.length&&c.tone==='strict')?String(act.length):'';b.textContent=n;b.hidden=!n}
  const root=$('coachBody');if(!root)return;root._list=all;
  if(!c.done){root.innerHTML='<div class="setup"><b>Настрой наставника</b>Три коротких вопроса: к чему идёшь, что даётся тяжелее всего и как строго напоминать. Дальше приложение само подскажет, что сделать сейчас.<br><button type="button" data-c="survey">Начать</button></div>';return}
  const rest=act.filter(x=>!isHot(x)),sn=all.filter(x=>x.snoozed);
  root.innerHTML=forecast()+'<p class="cm">Цель: <b>'+esc(gname(c.goal))+'</b>. '+(hot.length?'Сначала срочное, потом остальное.':act.length?'Срочного нет, но есть что подтянуть.':'Сейчас всё в порядке.')+'</p>'
   +(hot.length?'<div class="cs hotk">СРОЧНО</div>'+hot.map(card).join(''):'')
   +(rest.length?'<div class="cs">СТОИТ СДЕЛАТЬ</div>'+rest.map(card).join(''):'')
   +(!act.length?'<div class="ok"><b>Срочного нет 👍</b>'+esc(GTIP[c.goal]||'Продолжай в том же духе.')+'</div>':'')
   +(sn.length?'<div class="cs">ОТЛОЖЕНО ДО ЗАВТРА</div>'+sn.map(card).join(''):'')
   +'<button type="button" class="cset" data-c="survey">Изменить цель и настройки</button>'}
 function go(x){if(!x||!x.go)return;if(x.go==='survey'){survey();return}if(x.go==='quick'){const b=$('navAdd');if(b)b.click();return}const g=x.go.split(':');try{showPage(g[0]);if(g[1])setTimeout(()=>{const t=document.querySelector('#an3Tabs [data-an3-s="'+g[1]+'"]');if(t)t.click()},260)}catch(e){}}
 function survey(){let m=$('coachSurvey');if(m)m.remove();const c=C(),sel={goal:c.goal||'',hard:c.hard.slice(),tone:c.tone||'normal',target:String(c.target||tgtDef())};
  m=document.createElement('div');m.id='coachSurvey';m.className='an3-modal';
  const chips=(k,arr,multi)=>'<div class="ch2" data-k="'+k+'">'+arr.map(([v,t])=>'<button type="button" data-v="'+v+'" class="'+((multi?sel.hard.includes(v):sel[k]===v)?'on':'')+'">'+t+'</button>').join('')+'</div>';
  m.innerHTML='<div class="sh"><small>НАСТАВНИК</small><h3>К чему идём?</h3><div class="q">Главная цель сейчас</div>'+chips('goal',GOALS)+'<div class="q">Что даётся тяжелее всего? <i>можно несколько</i></div>'+chips('hard',HARD,true)+'<div class="q">Если цель — подушка: до какого запаса <i>дойдём — предложу новую цель</i></div>'+chips('target',TGT.map(([v,t])=>[String(v),t]))+'<div class="q">Как напоминать <i>наставник мигает на главной</i></div>'+chips('tone',TONE)+'<button type="button" class="sv" data-s="save">Готово</button></div>';
  document.body.appendChild(m);
  m.addEventListener('click',e=>{if(e.target===m){m.remove();return}const b=e.target.closest('button');if(!b)return;
   if(b.dataset.s==='save'){if(!sel.goal){sel.goal='control'}const c2=C();c2.goal=sel.goal;c2.hard=sel.hard;c2.tone=sel.tone;c2.target=Number(sel.target)||3;c2.done=true;c2.setAt=today();c2.base={debt:owedTotal()};persist();m.remove();render();showToast('Наставник настроен');return}
   const g=b.parentNode.dataset.k,v=b.dataset.v;if(!g)return;if(g==='hard'){const i=sel.hard.indexOf(v);if(i<0)sel.hard.push(v);else sel.hard.splice(i,1);b.classList.toggle('on')}else{sel[g]=v;b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))}});
  m.hidden=false}
 document.addEventListener('click',e=>{const t=e.target;if(!t.closest)return;
  if(t.closest('#coachOrb')){showPage('coach');return}
  if(t.closest('#coachBack')){showPage('home');return}
  const b=t.closest('#coach [data-c]');if(!b)return;const k=b.dataset.c,root=$('coachBody');
  if(k==='survey')survey();else if(k==='later'){C().snooze[b.dataset.id]=today();persist();render()}
  else if(k==='back'){delete C().snooze[b.dataset.id];persist();render()}
  else if(k==='go')go((root._list||[]).find(x=>x.id===b.dataset.id))});
 try{const sp=window.showPage;if(typeof sp==='function'){window.showPage=function(id){const r=sp.apply(this,arguments);if(id==='coach'){try{$('headerSubtitle').textContent='Подсказки и приоритеты на сейчас.';render();window.scrollTo(0,0)}catch(e){}}return r}}}catch(e){}
 try{const rd=window.renderDashboard;if(typeof rd==='function'){window.renderDashboard=function(){const r=rd.apply(this,arguments);try{render()}catch(e){}return r}}}catch(e){}
 window.__coachRender=render;setTimeout(()=>{try{render()}catch(e){}},400);
})();

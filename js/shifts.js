(function(){
 const $=id=>document.getElementById(id),esc=x=>escapeHtml(String(x==null?'':x));
 const pad=n=>String(n).padStart(2,'0');
 const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const tstr=d=>dstr(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
 const ms=s=>new Date(s).getTime();
 const addDays=(s,k)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+k);return dstr(d)};
 const hm=s=>s.slice(11,16);
 const dur=m=>{m=Math.max(0,Math.round(m));const h=Math.floor(m/60),x=m%60;return h?h+' ч'+(x?' '+x+' м':''):x+' м'};
 const clock=m=>{m=Math.max(0,Math.round(m));return Math.floor(m/60)+':'+pad(m%60)};
 const rub=n=>(n<0?'−':'')+fmt(Math.abs(Math.round(n)));
 const shifts=()=>{if(!Array.isArray(state.shifts))state.shifts=[];return state.shifts};
 const TIME_FROM='2026-11-11';
 const MS=['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'],WD=['вс','пн','вт','ср','чт','пт','сб'];
 const dlab=s=>{const d=new Date(s+'T12:00:00');return WD[d.getDay()]+', '+d.getDate()+' '+MS[d.getMonth()]};
 /* ---------- расчёт ---------- */
 const BONUS_RE=/^(бонус|бонусы)$/i;
 const isBonusSource=s=>BONUS_RE.test(String(s==null?'':s).trim());
 function incList(){const a=[];(state.incomes||[]).forEach(r=>a.push({key:'inc:'+r.id,date:r.date,amount:Number(r.amount)||0,label:r.source||'Доход',tags:r.tags||[],comment:String(r.comment||'').trim()}));(state.records||[]).forEach(r=>a.push({key:'rec:'+r.id,date:r.date,amount:Number(r.income)||0,label:r.source||'Доход',tags:r.tags||[],comment:String(r.comment||'').trim()}));a.forEach(x=>{x.bonus=isBonusSource(x.label)});return a}
 const incBy=k=>incList().find(x=>x.key===k);
 const isBonusInc=i=>!!(i&&isBonusSource(i.label));
 function calc(sh){
  if(!sh||!sh.out||!sh.home)return null;
  const total=(ms(sh.home)-ms(sh.out))/60000;if(!(total>0))return null;
  const site=(sh.stops||[]).reduce((a,s)=>a+(s.a&&s.l?(ms(s.l)-ms(s.a))/60000:0),0);
  const wait=Number(sh.waitMin)||0,load=Number(sh.loadMin)||0;
  const work=Math.max(0,site-wait),road=Math.max(0,total-site-load),unpaid=load+wait;
  const items=(sh.incomes||[]).map(incBy).filter(Boolean);
  const payout=items.reduce((a,i)=>a+i.amount,0);
  const bonusItems=items.filter(isBonusInc);
  const bonus=bonusItems.reduce((a,i)=>a+i.amount,0),bonusCount=bonusItems.length;
  const exp=(sh.exps||[]).reduce((a,e)=>a+(Number(e.amount)||0),0);
  const linked=items.length>0;
  const hw=work/60,ht=total/60;
  return {total,site,work,road,unpaid,wait,load,payout,exp,linked,bonus,bonusCount,
   perWork:linked&&hw>0?payout/hw:null,net:linked&&hw>0?(payout-exp)/hw:null,eff:linked&&ht>0?(payout-exp)/ht:null,share:total>0?work/total:0}}
 function inRange(from,to){return shifts().filter(s=>s.date>=from&&s.date<=to).sort((a,b)=>a.out<b.out?1:-1)}
 function cmOf(sh){return (sh.incomes||[]).map(incBy).filter(i=>i&&!isBonusInc(i)).map(i=>i.comment).filter(Boolean).join(' · ')}
 function srcOf(sh){const items=(sh.incomes||[]).map(incBy).filter(Boolean);const i=items.find(x=>!isBonusInc(x));return i?i.label:''}
 function tagsOf(sh){const t=[];(sh.incomes||[]).map(incBy).filter(Boolean).forEach(i=>(i.tags||[]).forEach(n=>{if(n&&t.indexOf(n)<0)t.push(n)}));return t}
 window.__shf={calc,inRange,srcOf,cmOf,tagsOf,dlab,dur,isBonusSource,list:()=>shifts()};
 /* рабочий день дохода = дата смены, к которой доход привязан; иначе дата получения */
 window.__incMap=function(){const m=new Map();shifts().forEach(sh=>(sh.incomes||[]).forEach(k=>{const l=m.get(k)||[];if(l.indexOf(sh.date)<0)l.push(sh.date);m.set(k,l)}));return m};
 window.__workDates=function(o,m){if(o&&o.manualIncome)return [String(o.date||'').slice(0,10)];const k=(o.simpleIncome?'inc:':'rec:')+o.recordId,l=m&&m.get(k);if(l&&l.length)return l;const d=String(o.date).slice(0,10);if(d>=TIME_FROM)return [d];const src=o.simpleIncome?state.incomes:state.records,x=(src||[]).find(r=>String(r.id)===String(o.recordId));return x&&(x.tags||[]).length?[d]:[]};
 window.__wdSet=function(list){const m=window.__incMap(),r=new Set();(list||[]).forEach(o=>{if(o.type==='income')window.__workDates(o,m).forEach(d=>r.add(d))});return r};
 /* ---------- живая смена ---------- */
 const live=()=>state.shiftLive||null;
 function saveLive(v){state.shiftLive=v;if(!v)delete state.shiftLive;persist();paintHome()}
 function elapsed(){const l=live();return l?(Date.now()-ms(l.out))/60000:0}
 function paintHome(){
  let b=$('shfBtn');
  if(!b){b=document.createElement('button');b.type='button';b.id='shfBtn';b.setAttribute('aria-label','Идёт смена');b.innerHTML='<i class="dot" aria-hidden="true"></i><b>REC</b><span></span>';b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openMain()})}
  if(!b.isConnected){const card=document.querySelector('.hm-card');if(card)card.appendChild(b)}
  let d=$('shfDot');
  if(!d){d=document.createElement('span');d.id='shfDot';d.setAttribute('role','button');d.setAttribute('tabindex','0');d.setAttribute('aria-label','Идёт смена');d.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openMain()});d.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openMain()}})}
  if(!d.isConnected){const br=document.querySelector('.pf-brand');if(br)br.appendChild(d)}
  const l=live(),t=b.querySelector('span');
  b.hidden=!l;d.hidden=!l;if(l)t.textContent=clock(elapsed())}
 function sheet(id){let m=$(id);if(m)return m;m=document.createElement('div');m.id=id;m.className='mSheet';m.hidden=true;m.innerHTML='<div class="sh"></div>';document.body.appendChild(m);m.addEventListener('mousedown',e=>{if(e.target===m)m.hidden=true});m.addEventListener('click',e=>{if(e.target===m)m.hidden=true});return m}
 const body=id=>sheet(id).querySelector('.sh');
 function openMain(){const m=sheet('shfSheet');paintMain();m.hidden=false}
 function paintMain(){
  const l=live(),sh=body('shfSheet');let h='<div class="shf-t">Смена</div>';
  if(!l){
   h+='<div class="shf-h">Начать смену</div><button type="button" class="shf-big" data-a="out">Вышел из дома</button><button type="button" class="shf-lnk" data-a="manual">Ввести вручную</button>';
  }else{
   const st=l.stops||[],last=st[st.length-1],onSite=last&&last.a&&!last.l;
   h+='<div class="shf-h">'+(onSite?'На объекте':last?'В дороге':'В пути на объект')+' · '+clock(elapsed())+'</div><ul class="shf-log"><li><span>Вышел из дома</span><b>'+hm(l.out)+'</b></li>';
   st.forEach((s,i)=>{h+='<li><span>Объект'+(st.length>1?' '+(i+1):'')+': приехал</span><b>'+hm(s.a)+'</b></li>'+(s.l?'<li><span>Уехал с объекта</span><b>'+hm(s.l)+'</b></li>':'')});
   h+='</ul>';
   {
    if(onSite&&l.waitMin)h=h.replace('</ul>','<li><span>Ожидание</span><b>'+l.waitMin+' мин</b></li></ul>');
    if(onSite&&l.pause)h=h.replace('</ul>','<li><span>Идёт ожидание с</span><b>'+hm(tstr(new Date(l.pause.t)))+'</b></li></ul>');
    h+=onSite?'<button type="button" class="shf-big" data-a="leave">Уехал с объекта</button>':'<button type="button" class="shf-big" data-a="arrive">'+(last?'Приехал на следующий объект':'Приехал на объект')+'</button>';
    if(onSite)h+=l.pause?'<button type="button" class="shf-big blue" style="margin-top:10px" data-a="pend">Закончил ждать</button>':'<button type="button" class="shf-big blue" style="margin-top:10px" data-a="pwait">Ожидание (если ждал)</button>';
    if(last&&!onSite)h+='<button type="button" class="shf-big blue" style="margin-top:10px" data-a="home">Я дома</button>';
   }
   h+='<button type="button" class="shf-lnk del" data-a="cancel">Отменить смену</button>';
  }
  sh.innerHTML=h}
 document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('#shfSheet [data-a]');if(!b)return;
  const a=b.dataset.a,l=live(),now=tstr(new Date());
  if(a==='manual'){$('shfSheet').hidden=true;openManual(null);return}
  if(a==='out'){saveLive({out:now,stops:[],loadMin:0,waitMin:0,pause:null});paintMain();return}
  if(!l)return;
  if(a==='arrive'){l.stops=(l.stops||[]).concat([{a:now,l:''}]);saveLive(l);paintMain();return}
  if(a==='leave'){const s=l.stops[l.stops.length-1];if(s)s.l=now;if(l.pause){l.waitMin=(l.waitMin||0)+Math.max(1,Math.round((Date.now()-l.pause.t)/60000));l.pause=null}saveLive(l);paintMain();return}
  if(a==='pload'||a==='pwait'){l.pause={type:a==='pload'?'load':'wait',t:Date.now()};saveLive(l);paintMain();return}
  if(a==='pend'&&l.pause){const m=Math.max(1,Math.round((Date.now()-l.pause.t)/60000));if(l.pause.type==='load')l.loadMin=(l.loadMin||0)+m;else l.waitMin=(l.waitMin||0)+m;l.pause=null;saveLive(l);paintMain();return}
  if(a==='cancel'){if(confirm('Отменить текущую смену? Отметки будут удалены.')){saveLive(null);$('shfSheet').hidden=true}return}
  if(a==='home'){const sh={id:'sh_'+Date.now(),date:l.out.slice(0,10),out:l.out,stops:(l.stops||[]).filter(s=>s.a&&s.l),home:now,loadMin:l.loadMin||0,waitMin:l.waitMin||0,incomes:[],exps:[],createdAt:new Date().toISOString()};
   if(!sh.stops.length){alert('Нет ни одного завершённого объекта. Отметь «Приехал» и «Уехал».');return}
   shifts().push(sh);saveLive(null);$('shfSheet').hidden=true;openLink(sh.id,true)}
 });
 /* ---------- ручной ввод ---------- */
 let manId=null,manStops=1;
 function openManual(id){
  manId=id;const sh=id?shifts().find(x=>x.id===id):null,m=sheet('shfMan'),p=m.querySelector('.sh');
  const stops=sh?sh.stops:[{a:'',l:''}];manStops=Math.max(1,stops.length);
  const dv=sh?sh.date:dstr(new Date());
  const cell=(lab,attr,v)=>'<div class="shf-f"><label>'+lab+'</label><input type="time" '+attr+' value="'+(v?hm(v):'')+'"></div>';
  const row=(i,s)=>'<div class="shf-g">'+cell('Объект '+(i+1)+': приехал','data-ma="'+i+'"',s&&s.a)+cell('Уехал','data-ml="'+i+'"',s&&s.l)+'</div>';
  p.innerHTML='<div class="shf-t">Смена</div><div class="shf-h">'+(sh?'Изменить время':'Ввести вручную')+'</div><div class="shf-f"><label>Дата выхода</label><input type="date" id="manDate" value="'+dv+'"></div>'
   +'<div id="manStops"><div class="shf-g">'+cell('Вышел из дома','id="manOut"',sh&&sh.out)+cell('Приехал','data-ma="0"',stops[0]&&stops[0].a)+cell('Уехал','data-ml="0"',stops[0]&&stops[0].l)+cell('Я дома','id="manHome"',sh&&sh.home)+'</div>'+stops.slice(1).map((s,k)=>row(k+1,s)).join('')+'</div><button type="button" class="shf-lnk" id="manAdd">+ ещё объект</button>'
   +'<div class="shf-status" id="manErr" style="color:#ff8a8a;font-size:13px;min-height:18px;margin-top:8px"></div><button type="button" class="shf-big" id="manSave">Сохранить</button>';
  m.hidden=false}
 document.addEventListener('click',e=>{
  if(e.target.id==='manAdd'){const w=$('manStops'),i=w.querySelectorAll('[data-ma]').length;w.insertAdjacentHTML('beforeend','<div class="shf-g"><div class="shf-f"><label>Объект '+(i+1)+': приехал</label><input type="time" data-ma="'+i+'"></div><div class="shf-f"><label>Уехал</label><input type="time" data-ml="'+i+'"></div></div>');return}
  if(e.target.id!=='manSave')return;
  const err=t=>{$('manErr').textContent=t};
  const d=$('manDate').value,o=$('manOut').value,hh=$('manHome').value;if(!d||!o||!hh)return err('Укажи дату, время выхода и возвращения.');
  let base=d,prev=o,cur=d+'T'+o;const seq=[cur];
  const next=t=>{if(t<prev){base=addDays(base,1)}prev=t;const v=base+'T'+t;seq.push(v);return v};
  const stops=[];const as=[...$('manStops').querySelectorAll('[data-ma]')],ls=[...$('manStops').querySelectorAll('[data-ml]')];
  for(let i=0;i<as.length;i++){const a=as[i].value,l=ls[i].value;if(!a&&!l)continue;if(!a||!l)return err('У объекта нужны оба времени: приехал и уехал.');stops.push({a:next(a),l:next(l)})}
  if(!stops.length)return err('Добавь хотя бы один объект.');
  const home=next(hh);const old=manId?shifts().find(x=>x.id===manId):null;const sh={date:d,out:cur,stops,home,loadMin:0,waitMin:old?Number(old.waitMin)||0:0};
  const c=calc(Object.assign({},sh));if(!c)return err('Проверь время.');
  if(c.site>c.total+0.5)return err('Время на объекте не помещается в смену.');
  if(manId){Object.assign(shifts().find(x=>x.id===manId),sh)}else{shifts().push(Object.assign({id:'sh_'+Date.now(),incomes:[],exps:[],createdAt:new Date().toISOString()},sh));manId=shifts()[shifts().length-1].id}
  persist();$('shfMan').hidden=true;openLink(manId,!shifts().find(x=>x.id===manId).incomes.length)});
 /* ---------- привязка дохода и расходов ---------- */
 let dr=null;
 function openLink(id,first){
  const sh=shifts().find(x=>x.id===id);if(!sh)return;
  dr={id,wait:Number(sh.waitMin)||0,inc:new Set(sh.incomes||[]),exp:new Map((sh.exps||[]).map(e=>[e.id,Number(e.amount)||0]))};
  paintLink(first);sheet('shfLink').hidden=false}
 function paintLink(first){
  const sh=shifts().find(x=>x.id===dr.id),p=body('shfLink'),d1=sh.date,d2=sh.home.slice(0,10);
  const taken=new Set();shifts().forEach(s=>{if(s.id!==sh.id){(s.incomes||[]).forEach(k=>taken.add(k));if(s.history){if(s.incomeRef&&s.incomeRef.type==='app')taken.add(s.incomeRef.key);(s.bonusRefs||[]).forEach(r=>{if(r&&r.type==='app')taken.add(r.key)})}}});
  const all=incList();
  const inWindow=x=>(x.date>=addDays(d1,-1)&&x.date<=addDays(d2,60)&&!taken.has(x.key))||dr.inc.has(x.key);
  const incs=all.filter(x=>!x.bonus&&inWindow(x)).sort((a,b)=>a.date<b.date?1:-1);
  const bonusCands=all.filter(x=>x.bonus&&inWindow(x)).sort((a,b)=>a.date<b.date?1:-1);
  const exps=(state.expenses||[]).filter(x=>x.date>=d1&&x.date<=d2);
  let h='<div class="shf-t">Смена · '+esc(dlab(d1))+'</div><div class="shf-h">'+(first?'Привяжи доход и расходы':'Итоги смены')+'</div>'+(()=>{const c=[...dr.inc].map(incBy).filter(i=>i&&!isBonusInc(i)).map(i=>i.comment).filter(Boolean).join(' · ');return c?'<div class="shf-where"><small>ГДЕ РАБОТАЛ</small>'+esc(c)+'</div>':''})();
  h+='<div class="shf-sub">Доход за смену</div>';
  h+=incs.length?incs.map(x=>'<label class="shf-pick"><input type="checkbox" data-inc="'+esc(x.key)+'"'+(dr.inc.has(x.key)?' checked':'')+'><div><b>'+esc(x.label)+'</b><small>'+esc(dlab(x.date))+'</small>'+(x.comment?'<small class="shf-cm">'+esc(x.comment)+'</small>':'')+'</div><em>'+rub(x.amount)+'</em></label>').join(''):'<div class="shf-bonus-empty">Подходящих доходов пока нет. Когда деньги придут, внеси доход с датой поступления и привяжи его: Аналитика → Смены → нажми на смену.</div>';
  h+='<div class="shf-sub-row"><div class="shf-sub">Бонусы к смене</div><button type="button" class="shf-bonus-add" id="shfBonusAdd">＋ Бонус</button></div>';
  h+=bonusCands.length?bonusCands.map(x=>'<label class="shf-pick shf-pick-bonus"><input type="checkbox" data-inc="'+esc(x.key)+'"'+(dr.inc.has(x.key)?' checked':'')+'><div><b>'+esc(x.label)+'</b><small>'+esc(dlab(x.date))+'</small>'+(x.comment?'<small class="shf-cm">'+esc(x.comment)+'</small>':'')+'</div><em>+'+rub(x.amount)+'</em></label>').join(''):'<div class="shf-bonus-empty">Бонусов пока нет. Нажми «＋ Бонус» — доход создастся с источником «Бонус», привяжется к смене и не зачислится на счёт; дату выплаты можно изменить.</div>';
  h+='<div class="shf-sub">Расходы за день · что относится к работе</div>';
  h+=exps.length?exps.map(x=>{const on=dr.exp.has(x.id),am=on?dr.exp.get(x.id):Number(x.amount)||0;return '<label class="shf-pick"><input type="checkbox" data-exp="'+esc(x.id)+'"'+(on?' checked':'')+'><div><b>'+esc(x.categoryName||'Расход')+(x.subName?' · '+esc(x.subName):'')+'</b><small>'+esc(x.comment||x.accountName||'')+' · всего '+rub(x.amount)+'</small></div>'+(on?'<input class="am" type="number" inputmode="numeric" data-expam="'+esc(x.id)+'" value="'+Math.round(am)+'">':'<em>'+rub(x.amount)+'</em>')+'</label>'}).join(''):'<div class="shf-bonus-empty">За эти даты расходов нет.</div>';
  h+='<div class="shf-sub">Ожидание на объекте · необязательно</div><div class="shf-wait"><input id="shfWait" type="number" inputmode="numeric" min="0" step="5" placeholder="0" value="'+(dr.wait||'')+'"><span>мин ждал (не считается работой)</span></div>';
  h+='<div class="shf-res" id="shfRes"></div><button type="button" class="shf-big" id="shfOk">Сохранить</button><div class="shf-2"><button type="button" id="shfEdT">Изменить время</button><button type="button" id="shfDel" style="color:#ff8a8a">Удалить</button></div>';
  p.innerHTML=h;paintRes()}
 function tmp(){const sh=shifts().find(x=>x.id===dr.id);return Object.assign({},sh,{waitMin:dr.wait,incomes:[...dr.inc],exps:[...dr.exp].map(([id,amount])=>({id,amount}))})}
 function paintRes(){const t=tmp(),c=calc(t),r=$('shfRes');if(!c)return;
  const per=v=>v==null?'—':rub(v)+'/ч';
  r.innerHTML='<div><span>Всего в смене</span><b>'+dur(c.total)+'</b></div><div><span>Работа</span><b>'+dur(c.work)+'</b></div><div><span>Вне работы</span><b>'+dur(c.road+c.unpaid)+'</b></div>'+(c.wait?'<div><span>из них ожидание</span><b>'+dur(c.wait)+'</b></div>':'')+'<div><span>Выплата</span><b>'+rub(c.payout)+'</b></div>'+(c.bonus>0?'<div class="shf-bonus-line"><span>в том числе бонус'+(c.bonusCount>1?' · '+c.bonusCount+' шт.':'')+'</span><b>'+rub(c.bonus)+'</b></div>':'')+'<div><span>Расходы на работу</span><b>'+rub(c.exp)+'</b></div><div class="m"><span>Доход за рабочий час</span><b>'+per(c.perWork)+'</b></div><div><span>Эффективный час занятости</span><b>'+per(c.eff)+'</b></div>'}
 let bonusFlow=null;
 function openShiftBonusForm(date,onSaved,onCancel){
  if(typeof window.openIncomeModal!=='function')return;
  const prevPage=document.querySelector('.page.active');
  const prevPageId=prevPage&&prevPage.id?prevPage.id:'';
  const restorePage=function(){try{if(prevPageId&&typeof window.showPage==='function'){const cur=document.querySelector('.page.active');if(!cur||cur.id!==prevPageId)window.showPage(prevPageId)}}catch(err){}};
  openIncomeModal();
  if(typeof window.setIncomeNoAccount==='function')window.setIncomeNoAccount(true);else window.__incomeNoAccount=true;
  if(typeof refreshIncomeSourceSelect==='function')refreshIncomeSourceSelect('Бонус');
  const src=$('incomeModalSource');if(src)src.value='Бонус';
  const dt=$('incomeModalDate');if(dt)dt.value=date||localToday();
  const amt=$('incomeModalAmount');if(amt)amt.value='';
  const tg=$('incomeModalTags');if(tg)tg.value='';
  const cm=$('incomeModalComment');if(cm)cm.value='';
  const title=$('incomeModalTitle');if(title)title.textContent='＋ Бонус к смене';
  setTimeout(()=>{const a=$('incomeModalAmount');if(a&&$('incomeModal')&&!$('incomeModal').hidden)a.focus()},50);
  if(bonusFlow&&bonusFlow.obs)bonusFlow.obs.disconnect();
  const modal=$('incomeModal');
  const dist=$('incomeModalDistribute');
  const prevDist=dist?dist.style.display:'';
  if(dist)dist.style.display='none';
  const restoreUi=function(){if(dist)dist.style.display=prevDist};
  const flow={saved:false,modal,obs:null};
  window.__incomeModalAfterSave=function(inc){
   flow.saved=true;if(flow.obs)flow.obs.disconnect();bonusFlow=null;
   restoreUi();restorePage();
   try{if(onSaved)onSaved(inc)}catch(err){console.error(err)}
  };
  const obs=new MutationObserver(()=>{
   if(modal&&modal.hidden&&!flow.saved){
    flow.saved=true;if(flow.obs)flow.obs.disconnect();bonusFlow=null;
    window.__incomeModalAfterSave=null;
    restoreUi();restorePage();
    try{if(onCancel)onCancel()}catch(err){console.error(err)}
   }
  });
  if(modal)obs.observe(modal,{attributes:true,attributeFilter:['hidden']});
  flow.obs=obs;bonusFlow=flow;
 }
 window.__openShiftBonusIncome=openShiftBonusForm;
 document.addEventListener('change',e=>{
  if(!dr||!$('shfLink')||$('shfLink').hidden)return;const t=e.target;
  if(t.dataset.inc){t.checked?dr.inc.add(t.dataset.inc):dr.inc.delete(t.dataset.inc);paintRes()}
  else if(t.dataset.exp){const x=(state.expenses||[]).find(q=>String(q.id)===t.dataset.exp);if(t.checked)dr.exp.set(t.dataset.exp,Number(x&&x.amount)||0);else dr.exp.delete(t.dataset.exp);paintLink(false)}});
 document.addEventListener('input',e=>{if(dr&&e.target.id==='shfWait'){const sh=shifts().find(x=>x.id===dr.id),c=calc(Object.assign({},sh,{waitMin:0}));dr.wait=Math.max(0,Math.min(Math.round(Number(e.target.value)||0),c?Math.round(c.site):9999));paintRes();return}if(dr&&e.target.dataset&&e.target.dataset.expam){dr.exp.set(e.target.dataset.expam,Math.max(0,Number(e.target.value)||0));paintRes()}});
 document.addEventListener('click',e=>{
  if(!dr)return;const id=e.target.id;
  if(id==='shfBonusAdd'){
   const sh=shifts().find(x=>x.id===dr.id);if(!sh)return;
   $('shfLink').hidden=true;
   openShiftBonusForm(sh.date,function(inc){
    if(!isBonusSource(inc&&inc.source)){$('shfLink').hidden=false;if(typeof showToast==='function')showToast('Источник не «Бонус» — доход не привязан к смене');return}
    const cur=shifts().find(x=>x.id===dr.id);if(!cur)return;
    const key='inc:'+inc.id;
    cur.incomes=Array.isArray(cur.incomes)?cur.incomes:[];
    if(cur.incomes.indexOf(key)<0)cur.incomes.push(key);
    dr.inc.add(key);persist();
    $('shfLink').hidden=false;paintLink(false);
    if(typeof window.renderAnalytics==='function')window.renderAnalytics();
    if(typeof showToast==='function')showToast('Бонус привязан к смене');
   },function(){$('shfLink').hidden=false});
   return;
  }
  if(id==='shfOk'){const sh=shifts().find(x=>x.id===dr.id);sh.waitMin=dr.wait;sh.incomes=[...dr.inc];sh.exps=[...dr.exp].map(([i,a])=>({id:i,amount:a}));persist();$('shfLink').hidden=true;const c=calc(sh);showToast(c&&c.perWork!=null?'Рабочий час: '+rub(c.perWork)+'/ч · эффективный: '+rub(c.eff)+'/ч':'Смена сохранена');if(typeof window.renderAnalytics==='function')window.renderAnalytics()}
  if(id==='shfEdT'){$('shfLink').hidden=true;openManual(dr.id)}
  if(id==='shfDel'){if(confirm('Удалить смену? Доход и расходы не изменятся.')){state.shifts=shifts().filter(x=>x.id!==dr.id);persist();$('shfLink').hidden=true;if(typeof window.renderAnalytics==='function')window.renderAnalytics()}}});
 /* из аналитики */
 document.addEventListener('click',e=>{const r=e.target.closest&&e.target.closest('[data-shf]');if(r){openLink(r.dataset.shf,false);return}if(e.target.closest&&e.target.closest('#shfNew'))openMain()});
 window.openShiftSheet=openMain;
 paintHome();setInterval(()=>{paintHome();const m=$('shfSheet');if(m&&!m.hidden)paintMain()},30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)paintHome()});
})();

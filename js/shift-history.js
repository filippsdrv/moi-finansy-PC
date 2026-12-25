(function(){
 'use strict';

 const MS=['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
 const FULLMONTHS=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
 let editingId=null;
 let modalBuilt=false;
 let expanded=false;
 let pendingRef=null;
 let pendingBonuses=[];
 let pickEntries={};

 const pad=n=>String(n).padStart(2,'0');
 const esc=v=>{
  if(typeof escapeHtml==='function')return escapeHtml(String(v==null?'':v));
  return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 };
 const money=n=>{
  if(typeof fmt==='function')return fmt(n);
  return Math.round(Number(n)||0).toLocaleString('ru-RU')+' ₽';
 };
 const plural=(n,one,few,many)=>{
  const n10=n%10,n100=n%100;
  if(n10===1&&n100!==11)return one;
  if(n10>=2&&n10<=4&&(n100<12||n100>14))return few;
  return many;
 };
 const appState=()=>{
  try{return state}catch(e){return window.state}
 };
 const shifts=()=>{
  const s=appState();
  return s&&Array.isArray(s.shifts)?s.shifts:[];
 };
 const ensureShifts=()=>{
  const s=appState();
  if(!s)return [];
  if(!Array.isArray(s.shifts))s.shifts=[];
  return s.shifts;
 };
 const findShift=id=>shifts().find(s=>s&&String(s.id)===String(id));
 const round2=n=>Math.round((Number(n)||0)*100)/100;
 const todayStr=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
 const addDays=(s,k)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+k);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
 const isoLocal=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
 const hm=s=>s&&s.length>=16?s.slice(11,16):'';
 const truncate=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
 const dateLabel=s=>{
  if(!s)return '';
  const d=new Date(String(s).slice(0,10)+'T12:00:00');
  if(isNaN(d.getTime()))return String(s);
  return d.getDate()+' '+MS[d.getMonth()]+' '+d.getFullYear();
 };
 const hoursText=h=>String(round2(h)).replace('.',',')+' ч';
 const rateText=(pay,hours)=>hours>0?money(Number(pay)/Number(hours))+'/ч':'—';
 const timeRange=sh=>sh&&sh.hasTimes&&sh.out&&sh.home?hm(sh.out)+'–'+hm(sh.home):'';
 const minutesBetween=(from,to)=>{
  const a=String(from||'').split(':').map(Number),b=String(to||'').split(':').map(Number);
  if(a.length<2||b.length<2||a.some(isNaN)||b.some(isNaN))return 0;
  let m=(b[0]*60+b[1])-(a[0]*60+a[1]);
  if(m<0)m+=24*60;
  return m;
 };

 /* ---------- доходы, связанные со сменами ---------- */
 function newIncomeItemId(){
  return 'imi_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
 }
 function ensureManualIncomeIds(){
  const s=appState();
  const map=s&&s.incomeMonthly&&typeof s.incomeMonthly==='object'&&!Array.isArray(s.incomeMonthly)?s.incomeMonthly:null;
  if(!map)return false;
  let changed=false;
  Object.keys(map).forEach(ym=>{
   const entry=map[ym];
   const items=entry&&Array.isArray(entry.items)?entry.items:[];
   items.forEach(it=>{
    if(it&&!String(it.id||'').trim()){it.id=newIncomeItemId();changed=true}
   });
  });
  if(changed&&typeof persist==='function')persist();
  return changed;
 }
 function manualIncomeCandidates(){
  const s=appState();
  const map=s&&s.incomeMonthly&&typeof s.incomeMonthly==='object'&&!Array.isArray(s.incomeMonthly)?s.incomeMonthly:{};
  const out=[];
  Object.keys(map).forEach(ym=>{
   const entry=map[ym];
   const items=entry&&Array.isArray(entry.items)?entry.items:[];
   items.forEach(it=>{
    if(!it||!String(it.id||'').trim())return;
    const amount=Number(it.amount)||0;
    if(!(amount>0))return;
    out.push({
     ref:{type:'manual',ym:String(ym),itemId:String(it.id)},
     kind:'manual',
     date:String(it.date||'').slice(0,10),
     month:String(ym),
     source:String(it.title||it.source||'').trim()||'Доход',
     person:String(it.tag||'').trim(),
     comment:String(it.comment||'').trim(),
     amount
    });
   });
  });
  return out;
 }
 function appIncomeCandidates(){
  const s=appState()||{};
  const out=[];
  const push=(refKey,raw,amountField)=>{
   if(!raw||raw.id==null)return;
   const amount=amountField==='income'?Number(raw.income!=null?raw.income:raw.amount)||0:Number(raw.amount)||0;
   if(!(amount>0))return;
   const tags=Array.isArray(raw.tags)?raw.tags.map(x=>String(x).trim()).filter(Boolean):[];
   out.push({
    ref:{type:'app',key:refKey+raw.id},
    kind:'app',
    date:String(raw.date||'').slice(0,10),
    source:String(raw.source||'').trim()||'Доход',
    person:tags.join(', '),
    comment:String(raw.comment||'').trim(),
    amount
   });
  };
  (s.incomes||[]).forEach(r=>push('inc:',r,'amount'));
  (s.records||[]).forEach(r=>push('rec:',r,'income'));
  return out;
 }
 function resolveIncomeRef(ref){
  if(!ref||typeof ref!=='object')return null;
  if(ref.type==='manual'){
   const s=appState();
   const map=s&&s.incomeMonthly;
   const entry=map&&map[ref.ym];
   const items=entry&&Array.isArray(entry.items)?entry.items:[];
   const it=items.find(x=>x&&String(x.id)===String(ref.itemId));
   if(!it)return null;
   return {
    ref:{type:'manual',ym:String(ref.ym),itemId:String(ref.itemId)},
    kind:'manual',
    date:String(it.date||'').slice(0,10),
    month:String(ref.ym),
    source:String(it.title||it.source||'').trim()||'Доход',
    person:String(it.tag||'').trim(),
    comment:String(it.comment||'').trim(),
    amount:Number(it.amount)||0
   };
  }
  if(ref.type==='app'){
   const key=String(ref.key||'');
   const m=/^(inc|rec):(.+)$/.exec(key);
   if(!m)return null;
   const s=appState()||{};
   const id=m[2];
   const raw=m[1]==='inc'
    ? (s.incomes||[]).find(x=>x&&String(x.id)===id)
    : (s.records||[]).find(x=>x&&String(x.id)===id);
   if(!raw)return null;
   const tags=Array.isArray(raw.tags)?raw.tags.map(x=>String(x).trim()).filter(Boolean):[];
   return {
    ref:{type:'app',key},
    kind:'app',
    date:String(raw.date||'').slice(0,10),
    source:String(raw.source||'').trim()||'Доход',
    person:tags.join(', '),
    comment:String(raw.comment||'').trim(),
    amount:m[1]==='inc'?Number(raw.amount)||0:Number(raw.income!=null?raw.income:raw.amount)||0
   };
  }
  return null;
 }
 function refToken(ref){
  if(!ref)return '';
  return ref.type==='manual'?'im|'+String(ref.ym||'')+'|'+String(ref.itemId||''):'app|'+String(ref.key||'');
 }
 function sameRef(a,b){
  return !!a&&!!b&&refToken(a)===refToken(b);
 }
 const BONUS_RE=/^(бонус|бонусы)$/i;
 const isBonusSource=s=>BONUS_RE.test(String(s==null?'':s).trim());
 const isBonusEntry=e=>!!(e&&isBonusSource(e.source));
 const cloneRef=ref=>!ref?null:(ref.type==='manual'?{type:'manual',ym:String(ref.ym||''),itemId:String(ref.itemId||'')}:{type:'app',key:String(ref.key||'')});
 const bonusRefsOf=sh=>Array.isArray(sh&&sh.bonusRefs)?sh.bonusRefs.filter(Boolean):[];
 function bonusEntries(refs){
  const out=[];
  (refs||[]).forEach(ref=>{
   const e=resolveIncomeRef(ref);
   if(e&&isBonusEntry(e))out.push(e);
  });
  return out;
 }
 function bonusSummaryRefs(refs){
  const list=bonusEntries(refs);
  return {list,sum:round2(list.reduce((a,e)=>a+(Number(e.amount)||0),0)),count:list.length};
 }
 function incomeLabel(e){
  const d=e.date?dateLabel(e.date):(e.month?(FULLMONTHS[Number(e.month.slice(5,7))-1]||'')+' '+e.month.slice(0,4):'');
  const parts=[d,e.source];
  if(e.person)parts.push(e.person);
  if(e.comment)parts.push(truncate(e.comment,32));
  parts.push(money(e.amount));
  return parts.filter(Boolean).join(' · ');
 }
 function normalizeHistoryShift(sh){
  if(!sh||!sh.history)return false;
  let changed=false;
  const pushBonus=ref=>{
   const r=cloneRef(ref);
   if(!r)return;
   const list=Array.isArray(sh.bonusRefs)?sh.bonusRefs:[];
   if(!list.some(x=>sameRef(x,r))){list.push(r);changed=true}
   if(!Array.isArray(sh.bonusRefs)||sh.bonusRefs.length!==list.length)sh.bonusRefs=list;
  };
  if(sh.incomeRef){
   const inc=resolveIncomeRef(sh.incomeRef);
   if(!inc){delete sh.incomeRef;changed=true}
   else if(isBonusEntry(inc)){
    const pay=round2(inc.amount);
    if(Number(sh.pay)===pay){sh.pay=0;changed=true}
    if(String(sh.source||'')===inc.source){sh.source='';changed=true}
    if(String(sh.person||'')===inc.person){sh.person='';changed=true}
    if(String(sh.comment||'')===inc.comment){sh.comment='';changed=true}
    pushBonus(sh.incomeRef);
    delete sh.incomeRef;changed=true;
   }else{
    const pay=round2(inc.amount);
    if(Number(sh.pay)!==pay){sh.pay=pay;changed=true}
    if(String(sh.person||'')!==inc.person){sh.person=inc.person;changed=true}
    if(String(sh.source||'')!==inc.source){sh.source=inc.source;changed=true}
    if(String(sh.comment||'')!==inc.comment){sh.comment=inc.comment;changed=true}
   }
  }
  if(Array.isArray(sh.bonusRefs)){
   const refs=sh.bonusRefs;
   const kept=[],seen={};
   refs.forEach(ref=>{
    if(!ref)return;
    const token=refToken(ref);
    if(seen[token]){changed=true;return}
    const inc=resolveIncomeRef(ref);
    if(!inc){changed=true;return}
    if(!isBonusEntry(inc)){
     changed=true;
     if(!sh.incomeRef&&!(Number(sh.pay)>0)){
      sh.incomeRef=cloneRef(ref);
      const pay=round2(inc.amount);
      if(Number(sh.pay)!==pay){sh.pay=pay;changed=true}
      if(String(sh.person||'')!==inc.person){sh.person=inc.person;changed=true}
      if(String(sh.source||'')!==inc.source){sh.source=inc.source;changed=true}
      if(String(sh.comment||'')!==inc.comment){sh.comment=inc.comment;changed=true}
     }
     return;
    }
    seen[token]=1;kept.push(cloneRef(ref));
   });
   if(kept.length!==refs.length){changed=true;sh.bonusRefs=kept}
   if(Array.isArray(sh.bonusRefs)&&!sh.bonusRefs.length){delete sh.bonusRefs;changed=true}
  }
  return changed;
 }
 function syncLinkedShifts(opts){
  const list=shifts();
  let changed=false;
  list.forEach(sh=>{
   if(!sh||!sh.history)return;
   if(normalizeHistoryShift(sh))changed=true;
  });
  if(changed&&typeof persist==='function')persist();
  if(opts&&opts.rerender){
   try{syncBlock()}catch(e){}
  }
  return changed;
 }

 /* ---------- расчёт прошлой смены ---------- */
 function histCalc(sh){
  const h=Number(sh&&sh.hours)||0;
  const minutes=Math.max(0,Math.round(h*60));
  const base=Math.max(0,Number(sh&&sh.pay)||0);
  const bs=bonusSummaryRefs(sh&&sh.bonusRefs);
  const pay=round2(base+bs.sum);
  const exp=(sh&&Array.isArray(sh.exps)?sh.exps:[]).reduce((a,e)=>a+(Number(e.amount)||0),0);
  return {
   total:minutes,site:minutes,work:minutes,road:0,unpaid:0,wait:0,load:0,
   payout:pay,bonus:bs.sum,bonusCount:bs.count,exp,linked:true,history:true,
   perWork:minutes>0?pay/(minutes/60):null,
   net:minutes>0?(pay-exp)/(minutes/60):null,
   eff:minutes>0?(pay-exp)/(minutes/60):null,
   share:minutes>0?1:0
  };
 }

 function extendShf(){
  const A=window.__shf;
  if(!A||A.__shhExtended)return;
  const origCalc=A.calc,origInRange=A.inRange,origCm=A.cmOf,origTags=A.tagsOf,origSrc=A.srcOf;
  A.inRange=function(from,to){
   let f=from;
   try{
    const activeP=document.querySelector('.an3-seg [data-an3-p].active');
    if(activeP&&activeP.dataset.an3P==='all'){
     historyList().forEach(sh=>{if(sh.date&&sh.date<f)f=sh.date});
    }
   }catch(e){}
   return origInRange.call(this,f,to);
  };
  A.calc=function(sh){
   if(sh&&sh.history)return histCalc(sh);
   return origCalc.apply(this,arguments);
  };
  A.cmOf=function(sh){
   if(sh&&sh.history){
    const parts=['Прошлая смена'];
    if(sh.source)parts.push(sh.source);
    if(sh.place&&sh.place!==sh.source)parts.push(sh.place);
    if(sh.comment)parts.push(sh.comment);
    return parts.join(' · ');
   }
   return origCm.apply(this,arguments);
  };
  A.tagsOf=function(sh){
   if(sh&&sh.history)return sh.person?[sh.person]:[];
   return origTags.apply(this,arguments);
  };
  A.srcOf=function(sh){
   if(sh&&sh.history){
    const main=sh.incomeRef?resolveIncomeRef(sh.incomeRef):null;
    const hasMain=!!(main&&!isBonusEntry(main));
    const legacyBonus=!!(main&&isBonusEntry(main));
    if(!hasMain&&(legacyBonus||bonusSummaryRefs(sh.bonusRefs).count>0))return '';
    return 'Прошлые смены';
   }
   return origSrc.apply(this,arguments);
  };
  A.__shhExtended=true;
 }

 /* ---------- блок прошлых смен ---------- */
 function historyList(){
  return shifts().filter(s=>s&&s.history).slice().sort((a,b)=>{
   const ka=(a.date||'')+(a.out||''),kb=(b.date||'')+(b.out||'');
   return ka<kb?1:ka>kb?-1:0;
  });
 }
 function blockHtml(){
  syncLinkedShifts();
  const rows=historyList();
  const hours=rows.reduce((a,s)=>a+(Number(s.hours)||0),0);
  const pay=rows.reduce((a,s)=>{const c=histCalc(s);return a+(c?c.payout:Number(s.pay)||0)},0);
  const has=rows.length>0;
  const heroSub=has
   ? rows.length+' '+plural(rows.length,'смена','смены','смен')+' · '+hoursText(hours)
   : 'Добавьте прошлые смены — они будут учитываться в аналитике.';
  const list=rows.length
   ? '<div class="shh-list">'+rows.map(sh=>{
      const parts=[];
      if(sh.person)parts.push(sh.person);
      if(sh.source)parts.push(sh.source);
      if(sh.place&&sh.place!==sh.source)parts.push(sh.place);
      if(!sh.place&&!sh.source)parts.push('Без места');
      const tr=timeRange(sh);
      if(tr)parts.push(tr);
      const c=histCalc(sh),total=c?c.payout:Number(sh.pay)||0;
      const inc=sh.incomeRef?resolveIncomeRef(sh.incomeRef):null;
      const warn=inc&&inc.date&&sh.date&&inc.date!==sh.date
       ? '<span class="shh-warn"> · дата дохода: '+esc(dateLabel(inc.date))+'</span>'
       : '';
      return '<button type="button" class="shh-row" data-shh-edit="'+esc(sh.id)+'">'
       +'<span class="shh-main"><b>'+esc(dateLabel(sh.date))+'</b><small>'+esc(parts.join(' · '))+warn+'</small></span>'
       +'<span class="shh-metrics"><span class="shh-pay">'+money(total)+'</span>'+(c&&c.bonus>0?'<span class="shh-bonus">в том числе бонус '+money(c.bonus)+(c.bonusCount>1?' · '+c.bonusCount+' шт.':'')+'</span>':'')+'<span class="shh-rate">'+hoursText(Number(sh.hours)||0)+' · '+rateText(total,Number(sh.hours)||0)+'</span></span>'
       +'</button>';
     }).join('')+'</div>'
   : '<div class="shh-empty">Пока пусто. Внесите старые смены вручную — они будут учитываться в аналитике и не затронут балансы и историю доходов.</div>';
  return '<div class="an3-card shh-card">'
   +'<div class="shh-top">'
   +'<div class="shh-heading"><b>Прошлые смены</b><small>Ручной архив · не меняет балансы и историю доходов</small></div>'
   +'<button type="button" class="shh-add" data-shh-add>＋ Добавить</button>'
   +'</div>'
   +'<div class="shh-summary" id="shhSummary" data-shh-toggle role="button" tabindex="0" aria-expanded="'+expanded+'" aria-controls="shhDetails" aria-label="'+(expanded?'Свернуть список прошлых смен':'Развернуть список прошлых смен')+'">'
   +'<div class="shh-hero"><small>ЗАРАБОТАНО ЗА СМЕНЫ</small><b>'+(has?money(pay):'0 ₽')+'</b><p>'+heroSub+'</p></div>'
   +'<div class="an3-kg shh-kg">'
   +'<div class="an3-k"><span>Отработано</span><b>'+(has?hoursText(hours):'—')+'</b><em class="an3-d">'+(has?'по всем сменам':'нет данных')+'</em></div>'
   +'<div class="an3-k"><span>Средний час</span><b>'+(has?rateText(pay,hours):'—')+'</b><em class="an3-d">'+(has?'по выплатам':'нет данных')+'</em></div>'
   +'</div>'
   +'<span class="shh-toggle-hint">'+(expanded?'Свернуть <i aria-hidden="true">▲</i>':'Развернуть список <i aria-hidden="true">▼</i>')+'</span>'
   +'</div>'
   +'<div class="shh-details" id="shhDetails"'+(expanded?'':' hidden')+'>'+list+'</div>'
   +'</div>';
 }
 function syncBlock(){
  const body=document.getElementById('an3Body');
  if(!body)return;
  const old=document.getElementById('shhBlock');
  const active=document.querySelector('#an3Tabs button.active');
  const isIm=!!(active&&active.dataset.an3S==='im');
  if(!isIm){
   if(old)old.remove();
   return;
  }
  const holder=document.createElement('div');
  holder.id='shhBlock';
  holder.innerHTML=blockHtml();
  if(old){
   old.replaceWith(holder);
   return;
  }
  const im=document.getElementById('incomeMonthlyBlock');
  if(im&&im.parentNode===body){
   im.insertAdjacentElement('afterend',holder);
  }else{
   body.appendChild(holder);
  }
 }

 /* ---------- окно прошлой смены ---------- */
 function modalHtml(){
  return '<div class="expense-sheet exp-compact shh-sheet" role="dialog" aria-modal="true" aria-labelledby="shhModalTitle">'
   +'<div class="expense-head"><h2 id="shhModalTitle">Прошлая смена</h2><button type="button" class="expense-close" id="shhClose" aria-label="Закрыть">×</button></div>'
   +'<div class="expense-form shh-form">'
   +'<div class="shh-pick-wrap" id="shhPickWrap"><label for="shhIncomePick">Взять из доходов</label><select id="shhIncomePick"></select></div>'
   +'<div class="shh-link-box" id="shhLinkBox" hidden></div>'
   +'<div class="shh-bonus-box" id="shhBonusBox"></div>'
   +'<div class="shh-f"><label for="shhDate">Дата</label><input id="shhDate" type="date"></div>'
   +'<div class="shh-f"><label for="shhPerson">С кем работал</label><input id="shhPerson" type="text" maxlength="60" placeholder="Например, Леонид" autocomplete="off"></div>'
   +'<div class="shh-f"><label for="shhPlace">Место</label><input id="shhPlace" type="text" maxlength="80" placeholder="Например, Тинькофф" autocomplete="off"></div>'
   +'<div class="shh-grid">'
   +'<div class="shh-f"><label for="shhHours">Часов</label><input id="shhHours" type="number" inputmode="decimal" min="0" max="24" step="0.25" placeholder="8"></div>'
   +'<div class="shh-f"><label for="shhPay">Оплата, ₽</label><input id="shhPay" type="number" inputmode="numeric" min="0" step="1" placeholder="5000"></div>'
   +'</div>'
   +'<div class="shh-grid">'
   +'<div class="shh-f"><label for="shhFrom">Со скольки</label><input id="shhFrom" type="time"></div>'
   +'<div class="shh-f"><label for="shhTo">До скольки</label><input id="shhTo" type="time"></div>'
   +'</div>'
   +'<div class="shh-calc"><span>₽/час</span><b id="shhCalc">—</b></div>'
   +'<div class="shh-bonus-break" id="shhBonusBreak"></div>'
   +'<div class="shh-hint">Время можно не указывать — достаточно часов. Если «до» меньше «со», смена перейдёт через полночь.</div>'
   +'<div class="status" id="shhStatus"></div>'
   +'<div class="actions exp-actions shh-actions">'
   +'<button type="button" class="secondary danger-btn" id="shhDelete" hidden>Удалить</button>'
   +'<button type="button" class="secondary" id="shhCancel">Отмена</button>'
   +'<button type="button" class="primary" id="shhSave">Сохранить</button>'
   +'</div></div></div>';
 }
 function ensureModal(){
  if(modalBuilt&&document.getElementById('shhModal'))return;
  let modal=document.getElementById('shhModal');
  if(!modal){
   modal=document.createElement('div');
   modal.id='shhModal';
   modal.className='expense-modal';
   modal.hidden=true;
   modal.innerHTML=modalHtml();
   document.body.appendChild(modal);
  }
  modal.addEventListener('click',e=>{
   if(e.target===modal){closeModal();return}
   const t=e.target;
   if(!t||!t.closest)return;
   if(t.closest('#shhClose')||t.closest('#shhCancel')){closeModal();return}
   if(t.closest('#shhUnlink')){pendingRef=null;const sel=document.getElementById('shhIncomePick');if(sel)sel.value='';renderLinkBox();return}
   if(t.closest('#shhBonusAdd')){openShiftBonusForHistory();return}
   const rmBonus=t.closest('[data-shh-remove-bonus]');
   if(rmBonus){removePendingBonus(rmBonus.dataset.shhRemoveBonus);return}
   if(t.closest('#shhUseIncDate')){useIncomeDate();return}
   if(t.closest('#shhSave')){saveModal();return}
   if(t.closest('#shhDelete')){askDelete();return}
  });
  modal.addEventListener('input',e=>{
   if(!e.target||!e.target.id)return;
   if(e.target.id==='shhHours')e.target.dataset.auto='0';
   if(e.target.id==='shhDate')renderLinkBox();
   if(e.target.id==='shhHours'||e.target.id==='shhPay'||e.target.id==='shhFrom'||e.target.id==='shhTo')updatePreview();
  });
  modal.addEventListener('change',e=>{
   if(!e.target||!e.target.id)return;
   if(e.target.id==='shhIncomePick'){onIncomePick(e.target.value);return}
   if(e.target.id==='shhDate'){renderLinkBox();return}
   if(e.target.id!=='shhFrom'&&e.target.id!=='shhTo')return;
   const from=document.getElementById('shhFrom'),to=document.getElementById('shhTo'),hours=document.getElementById('shhHours');
   if(from&&to&&hours&&from.value&&to.value){
    const h=minutesBetween(from.value,to.value)/60;
    if(h>0&&(!hours.value||hours.dataset.auto==='1')){
     hours.value=String(round2(h));
     hours.dataset.auto='1';
    }
   }
   updatePreview();
  });
  modalBuilt=true;
 }
 function activeLinkedEntry(){
  const inc=pendingRef?resolveIncomeRef(pendingRef):null;
  return inc&&!isBonusEntry(inc)?inc:null;
 }
 function setLinkedFieldsLock(on){
  const person=document.getElementById('shhPerson'),pay=document.getElementById('shhPay');
  [person,pay].forEach(el=>{
   if(!el)return;
   el.readOnly=!!on;
   el.classList.toggle('shh-readonly',!!on);
  });
 }
 function renderLinkBox(){
  const box=document.getElementById('shhLinkBox');
  const pickWrap=document.getElementById('shhPickWrap');
  const inc=activeLinkedEntry();
  const dateEl=document.getElementById('shhDate');
  if(!inc){
   if(box){box.hidden=true;box.innerHTML='';}
   if(pickWrap)pickWrap.hidden=false;
   setLinkedFieldsLock(false);
   return;
  }
  if(pickWrap)pickWrap.hidden=true;
  setLinkedFieldsLock(true);
  const curDate=dateEl?String(dateEl.value||''):'';
  const mismatch=!!(inc.date&&curDate&&inc.date!==curDate);
  let html='<div class="shh-link-head"><span class="shh-link-title">Связано с доходом</span><button type="button" class="shh-unlink" id="shhUnlink">Отвязать</button></div>'
   +'<div class="shh-link-row"><span>Источник:</span> <b>'+esc(inc.source)+'</b> · <b>'+money(inc.amount)+'</b></div>'
   +(inc.person?'<div class="shh-link-row"><span>Тег:</span> <b>'+esc(inc.person)+'</b></div>':'')
   +(inc.comment?'<div class="shh-link-row"><span>Комментарий:</span> <b>'+esc(inc.comment)+'</b></div>':'')
   +(inc.date?'<div class="shh-link-row"><span>Дата дохода:</span> <b>'+esc(dateLabel(inc.date))+'</b></div>':'')
   +(!inc.date?'<div class="shh-link-note">В доходе не указана дата — выберите дату смены в поле ниже.</div>':'');
  if(mismatch){
   html+='<div class="shh-date-offer"><span>В доходе дата <b>'+esc(dateLabel(inc.date))+'</b>, в смене <b>'+esc(dateLabel(curDate))+'</b>.</span><button type="button" id="shhUseIncDate">Обновить дату</button></div>';
  }
  if(box){box.hidden=false;box.innerHTML=html}
 }
 function fillIncomeIntoForm(inc){
  if(!inc)return;
  pendingRef={type:inc.ref.type,key:inc.ref.key,ym:inc.ref.ym,itemId:inc.ref.itemId};
  const date=document.getElementById('shhDate'),person=document.getElementById('shhPerson'),pay=document.getElementById('shhPay');
  if(date)date.value=inc.date||'';
  if(person)person.value=inc.person||'';
  if(pay)pay.value=inc.amount>0?String(round2(inc.amount)):'';
  renderLinkBox();
  updatePreview();
 }
 function onIncomePick(token){
  if(!token){pendingRef=null;renderLinkBox();return}
  const entry=pickEntries[token]?resolveIncomeRef(pickEntries[token].ref):null;
  if(!entry){pendingRef=null;renderLinkBox();setStatus('Доход не найден — возможно, он уже удалён.');return}
  if(isBonusEntry(entry)){
   if(!pendingBonuses.some(r=>sameRef(r,entry.ref)))pendingBonuses.push(cloneRef(entry.ref));
   setStatus('');
   const sel=document.getElementById('shhIncomePick');if(sel)sel.value='';
   renderBonusBox();populateIncomePicker();updatePreview();
   return;
  }
  setStatus('');
  fillIncomeIntoForm(entry);
 }
 function removePendingBonus(token){
  const idx=pendingBonuses.findIndex(r=>refToken(r)===String(token||''));
  if(idx>=0)pendingBonuses.splice(idx,1);
  renderBonusBox();populateIncomePicker();updatePreview();
 }
 function renderBonusBox(){
  const box=document.getElementById('shhBonusBox');
  if(!box)return;
  const entries=bonusEntries(pendingBonuses);
  let html='<div class="shh-bonus-head"><span class="shh-link-title">Бонусы к смене</span><button type="button" class="shh-bonus-add" id="shhBonusAdd">＋ Бонус</button></div>';
  if(entries.length){
   html+='<div class="shh-bonus-list">'+entries.map(e=>{
    const token=refToken(e.ref);
    const meta=[e.source,e.date?dateLabel(e.date):'',e.person,e.comment].filter(Boolean).join(' · ');
    return '<div class="shh-bonus-row"><div class="shh-bonus-info"><b>+'+money(e.amount)+'</b><small>'+esc(meta)+'</small></div><button type="button" class="shh-bonus-remove" data-shh-remove-bonus="'+esc(token)+'">Убрать</button></div>';
   }).join('')+'</div>';
  }else{
   html+='<div class="shh-bonus-empty">Бонусов пока нет. «＋ Бонус» создаст доход с источником «Бонус», привяжет его к смене и не зачислит на счёт — дату выплаты можно изменить.</div>';
  }
  box.innerHTML=html;
 }
 function openShiftBonusForHistory(){
  const modal=document.getElementById('shhModal');
  const dateEl=document.getElementById('shhDate');
  const date=(dateEl&&dateEl.value)||todayStr();
  if(modal)modal.hidden=true;
  if(typeof window.__openShiftBonusIncome!=='function'){if(modal)modal.hidden=false;return}
  window.__openShiftBonusIncome(date,function(inc){
   if(!isBonusSource(inc&&inc.source)){
    if(modal)modal.hidden=false;
    if(typeof showToast==='function')showToast('Источник не «Бонус» — доход не привязан к смене');
    return;
   }
   const ref={type:'app',key:'inc:'+inc.id};
   if(!pendingBonuses.some(r=>sameRef(r,ref)))pendingBonuses.push(ref);
   if(editingId){
    const sh=findShift(editingId);
    if(sh&&sh.history){
     const list=Array.isArray(sh.bonusRefs)?sh.bonusRefs:[];
     if(!list.some(r=>sameRef(r,ref)))list.push(cloneRef(ref));
     sh.bonusRefs=list;
     if(typeof persist==='function')persist();
    }
   }
   if(modal)modal.hidden=false;
   renderBonusBox();populateIncomePicker();updatePreview();
   if(typeof window.renderAnalytics==='function')window.renderAnalytics();
  },function(){
   if(modal)modal.hidden=false;
   renderBonusBox();updatePreview();
  });
 }
 function useIncomeDate(){
  const inc=activeLinkedEntry();
  const date=document.getElementById('shhDate');
  if(!inc||!inc.date||!date)return;
  date.value=inc.date;
  renderLinkBox();
  updatePreview();
 }
 function populateIncomePicker(){
  ensureManualIncomeIds();
  pickEntries={};
  const sel=document.getElementById('shhIncomePick');
  if(!sel)return;
  const currentId=editingId;
  const takenManual={},takenApp={};
  const markRef=ref=>{
   if(!ref)return;
   if(ref.type==='manual')takenManual[String(ref.ym)+'|'+String(ref.itemId)]=1;
   else if(ref.type==='app')takenApp[String(ref.key||'')]=1;
  };
  shifts().forEach(sh=>{
   if(!sh||String(sh.id)===String(currentId))return;
   if(sh.incomeRef)markRef(sh.incomeRef);
   bonusRefsOf(sh).forEach(markRef);
   (sh.incomes||[]).forEach(k=>{takenApp[String(k)]=1});
  });
  const manualAll=manualIncomeCandidates().sort((a,b)=>String(b.date||b.month||'').localeCompare(String(a.date||a.month||'')));
  const appAll=appIncomeCandidates().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  const manual=manualAll.filter(e=>!isBonusEntry(e));
  const app=appAll.filter(e=>!isBonusEntry(e));
  const bonusAll=manualAll.concat(appAll).filter(e=>isBonusEntry(e)).sort((a,b)=>String(b.date||b.month||'').localeCompare(String(a.date||a.month||'')));
  const renderGroup=(label,items,forBonus)=>{
   if(!items.length)return '';
   return '<optgroup label="'+label+'">'+items.map(e=>{
    const token=refToken(e.ref);
    pickEntries[token]=e;
    const taken=e.kind==='manual'
     ? !!takenManual[String(e.ref.ym)+'|'+String(e.ref.itemId)]
     : !!takenApp[String(e.ref.key)];
    const added=forBonus&&pendingBonuses.some(r=>sameRef(r,e.ref));
    return '<option value="'+esc(token)+'"'+((taken||added)?' disabled':'')+'>'+esc(incomeLabel(e)+(taken?' · уже в смене':(added?' · уже добавлен':'')))+'</option>';
   }).join('')+'</optgroup>';
  };
  const groups=renderGroup('Доходы по месяцам',manual,false)+renderGroup('Доходы приложения',app,false)+renderGroup('Бонусы к смене',bonusAll,true);
  sel.innerHTML='<option value="">— Ввести вручную —</option>'+groups;
  sel.value='';
 }
 function readHours(){
  const hours=document.getElementById('shhHours');
  const from=document.getElementById('shhFrom');
  const to=document.getElementById('shhTo');
  let h=Number(String(hours&&hours.value||'').replace(',','.'));
  if(!(h>0)&&from&&to&&from.value&&to.value){
   const m=minutesBetween(from.value,to.value);
   if(m>0)h=m/60;
  }
  return h>0?h:0;
 }
 function updatePreview(){
  const el=document.getElementById('shhCalc');
  if(!el)return;
  const payEl=document.getElementById('shhPay');
  const linked=activeLinkedEntry();
  const inputPay=Number(String(payEl&&payEl.value||'').replace(',','.'));
  const base=linked?(Number(linked.amount)||0):(Number.isFinite(inputPay)?Math.max(0,inputPay):0);
  const bs=bonusSummaryRefs(pendingBonuses);
  const total=round2(base+bs.sum);
  const h=readHours();
  el.textContent=h>0&&total>0?money(total/h)+'/ч':'—';
  const br=document.getElementById('shhBonusBreak');
  if(br)br.innerHTML=bs.sum>0?'Выплата '+money(total)+' · в том числе бонус '+money(bs.sum)+(bs.count>1?' · '+bs.count+' шт.':''):'';
 }
 function setStatus(msg){
  const el=document.getElementById('shhStatus');
  if(!el)return;
  el.textContent=msg||'';
  el.classList.toggle('show',!!msg);
 }
 function openModal(id){
  ensureModal();
  const modal=document.getElementById('shhModal');
  if(!modal)return;
  const sh=id?findShift(id):null;
  if(id&&(!sh||!sh.history))return;
  if(sh&&normalizeHistoryShift(sh)&&typeof persist==='function')persist();
  editingId=sh?sh.id:null;
  const date=document.getElementById('shhDate');
  const person=document.getElementById('shhPerson');
  const place=document.getElementById('shhPlace');
  const hours=document.getElementById('shhHours');
  const pay=document.getElementById('shhPay');
  const from=document.getElementById('shhFrom');
  const to=document.getElementById('shhTo');
  const title=document.getElementById('shhModalTitle');
  const del=document.getElementById('shhDelete');
  if(date)date.value=sh?sh.date:todayStr();
  if(person)person.value=sh?String(sh.person||''):'';
  if(place)place.value=sh?String(sh.place||''):'';
  if(hours){
   hours.value=sh&&Number(sh.hours)>0?String(round2(sh.hours)):'';
   hours.dataset.auto='0';
  }
  if(pay)pay.value=sh&&Number(sh.pay)>0?String(round2(sh.pay)):'';
  if(from)from.value=sh&&sh.hasTimes?hm(sh.out):'';
  if(to)to.value=sh&&sh.hasTimes?hm(sh.home):'';
  if(title)title.textContent=sh?'Прошлая смена':'Добавить прошлую смену';
  if(del)del.hidden=!sh;
  pendingRef=sh&&sh.incomeRef?{type:sh.incomeRef.type,key:sh.incomeRef.key,ym:sh.incomeRef.ym,itemId:sh.incomeRef.itemId}:null;
  pendingBonuses=sh?bonusRefsOf(sh).map(cloneRef).filter(Boolean):[];
  populateIncomePicker();
  renderBonusBox();
  renderLinkBox();
  setStatus('');
  updatePreview();
  modal.hidden=false;
  requestAnimationFrame(()=>{
   const target=document.getElementById('shhPerson')||document.getElementById('shhDate');
   if(target)target.focus();
  });
 }
 function closeModal(){
  const modal=document.getElementById('shhModal');
  if(modal)modal.hidden=true;
  editingId=null;
  pendingRef=null;
  pendingBonuses=[];
  setStatus('');
 }
 function buildTiming(date,hours,from,to){
  if(from&&to){
   const out=date+'T'+from;
   const home=(to<from?addDays(date,1):date)+'T'+to;
   return {out,home,stops:[{a:out,l:home}],hasTimes:true};
  }
  const out=date+'T00:00';
  const d=new Date(out);
  d.setMinutes(d.getMinutes()+Math.round(hours*60));
  const home=isoLocal(d);
  return {out,home,stops:[{a:out,l:home}],hasTimes:false};
 }
 function saveModal(){
  const dateEl=document.getElementById('shhDate');
  const personEl=document.getElementById('shhPerson');
  const placeEl=document.getElementById('shhPlace');
  const hoursEl=document.getElementById('shhHours');
  const payEl=document.getElementById('shhPay');
  const fromEl=document.getElementById('shhFrom');
  const toEl=document.getElementById('shhTo');
  const date=dateEl?String(dateEl.value||'').trim():'';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){setStatus('Укажите дату смены.');if(dateEl)dateEl.focus();return}
  const from=fromEl?String(fromEl.value||''):'';
  const to=toEl?String(toEl.value||''):'';
  if(!!from!==!!to){setStatus('Укажите оба времени — «со скольки» и «до скольки» — или оставьте оба пустыми.');return}
  let hours=Number(String(hoursEl&&hoursEl.value||'').replace(',','.'));
  if(!(hours>0)&&from&&to){
   const m=minutesBetween(from,to);
   if(m>0)hours=m/60;
  }
  if(!Number.isFinite(hours)||hours<=0){setStatus('Укажите количество часов больше нуля.');if(hoursEl)hoursEl.focus();return}
  if(hours>24){setStatus('Количество часов не может быть больше 24.');if(hoursEl)hoursEl.focus();return}
  const linked=activeLinkedEntry();
  if(pendingRef&&!linked)pendingRef=null;
  const cleanBonuses=[];
  pendingBonuses.forEach(ref=>{
   const e=resolveIncomeRef(ref);
   if(e&&isBonusEntry(e)&&!cleanBonuses.some(x=>sameRef(x,ref)))cleanBonuses.push(cloneRef(ref));
  });
  pendingBonuses=cleanBonuses;
  const baseInput=Number(String(payEl&&payEl.value||'').replace(',','.'));
  const basePay=linked?(Number(linked.amount)||0):(Number.isFinite(baseInput)?Math.max(0,baseInput):0);
  const bonusSum=bonusSummaryRefs(pendingBonuses).sum;
  const existing=editingId?findShift(editingId):null;
  const hadOnlyBonus=!!(existing&&Array.isArray(existing.bonusRefs)&&existing.bonusRefs.length&&!(Number(existing.pay)>0)&&!existing.incomeRef);
  if(!linked&&!(basePay>0)&&!(bonusSum>0)&&!hadOnlyBonus){setStatus('Укажите оплату больше нуля.');if(payEl)payEl.focus();return}
  const timing=buildTiming(date,round2(hours),from,to);
  const patch={
   history:true,
   date:date,
   person:linked?linked.person:(personEl?String(personEl.value||'').trim():''),
   place:placeEl?String(placeEl.value||'').trim():'',
   source:linked?linked.source:'',
   comment:linked?linked.comment:'',
   hours:round2(hours),
   pay:round2(basePay),
   out:timing.out,
   home:timing.home,
   stops:timing.stops,
   hasTimes:timing.hasTimes,
   loadMin:0,
   waitMin:0
  };
  if(existing){
   Object.assign(existing,patch);
   if(pendingRef)existing.incomeRef={type:pendingRef.type,key:pendingRef.key,ym:pendingRef.ym,itemId:pendingRef.itemId};
   else delete existing.incomeRef;
   if(cleanBonuses.length)existing.bonusRefs=cleanBonuses.map(cloneRef);
   else delete existing.bonusRefs;
  }else{
   const list=ensureShifts();
   const rec=Object.assign({
    id:'shh_'+Date.now()+'_'+Math.floor(Math.random()*1000),
    incomes:[],
    exps:[],
    createdAt:new Date().toISOString()
   },patch);
   if(pendingRef)rec.incomeRef={type:pendingRef.type,key:pendingRef.key,ym:pendingRef.ym,itemId:pendingRef.itemId};
   if(cleanBonuses.length)rec.bonusRefs=cleanBonuses.map(cloneRef);
   list.push(rec);
  }
  if(typeof persist==='function')persist();
  closeModal();
  if(typeof window.renderAnalytics==='function')window.renderAnalytics();
  if(typeof showToast==='function')showToast(existing?'Прошлая смена обновлена':'Прошлая смена добавлена');
 }
 function askDelete(){
  const sh=editingId?findShift(editingId):null;
  if(!sh||!sh.history)return;
  const label=dateLabel(sh.date)+(sh.person?' · '+sh.person:'');
  const doDelete=()=>{
   const st=appState();
   if(st&&Array.isArray(st.shifts)){
    st.shifts=st.shifts.filter(x=>String(x.id)!==String(sh.id));
    if(typeof persist==='function')persist();
   }
   closeModal();
   if(typeof window.renderAnalytics==='function')window.renderAnalytics();
   if(typeof showToast==='function')showToast('Прошлая смена удалена');
  };
  const msg='Удалить прошлую смену за '+label+'?';
  if(typeof openOperationConfirm==='function'){
   openOperationConfirm(msg,doDelete);
  }else if(window.confirm(msg)){
   doDelete();
  }
 }

 /* ---------- обработчики ---------- */
 function toggleSummary(){
  expanded=!expanded;
  syncBlock();
  const fresh=document.getElementById('shhSummary');
  if(fresh)fresh.focus();
 }
 function onDocumentClick(e){
  const t=e.target;
  if(!t||!t.closest)return;
  if(t.closest('#shhBlock [data-shh-add]')){
   openModal(null);
   return;
  }
  const edit=t.closest('#shhBlock [data-shh-edit]');
  if(edit){
   openModal(edit.dataset.shhEdit);
   return;
  }
  if(t.closest('#shhBlock [data-shh-toggle]')){
   toggleSummary();
  }
 }
 function onCaptureClick(e){
  const t=e.target;
  if(!t||!t.closest)return;
  const row=t.closest('[data-shf]');
  if(!row)return;
  const sh=findShift(row.dataset.shf);
  if(!sh||!sh.history)return;
  e.preventDefault();
  e.stopPropagation();
  openModal(sh.id);
 }

 function init(){
  extendShf();
  ensureModal();
  document.addEventListener('click',onDocumentClick);
  document.addEventListener('click',onCaptureClick,true);
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'){
    const modal=document.getElementById('shhModal');
    if(modal&&!modal.hidden)closeModal();
    return;
   }
   if(e.key!=='Enter'&&e.key!==' ')return;
   const toggle=e.target&&e.target.closest&&e.target.closest('#shhBlock [data-shh-toggle]');
   if(!toggle)return;
   e.preventDefault();
   toggleSummary();
  });
  const orig=window.renderAnalytics;
  if(typeof orig==='function'&&!orig.__shhWrapped){
   const wrapped=function(){
    try{syncLinkedShifts()}catch(err){}
    const result=orig.apply(this,arguments);
    try{syncBlock()}catch(err){if(window.console)console.error('shift-history:',err)}
    return result;
   };
   wrapped.__shhWrapped=true;
   window.renderAnalytics=wrapped;
  }
  window.syncIncomeLinkedShifts=function(opts){
   const changed=syncLinkedShifts(opts);
   if(changed&&opts&&opts.rerender){
    try{syncBlock()}catch(err){}
   }
   return changed;
  };
  try{syncLinkedShifts()}catch(err){}
  try{syncBlock()}catch(err){if(window.console)console.error('shift-history:',err)}
 }

 if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',init);
 }else{
  init();
 }
})();

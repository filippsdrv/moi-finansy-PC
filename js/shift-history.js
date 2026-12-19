(function(){
 'use strict';

 const MS=['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
 let editingId=null;
 let modalBuilt=false;
 let expanded=false;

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

 /* ---------- расчёт прошлой смены ---------- */
 function histCalc(sh){
  const h=Number(sh&&sh.hours)||0;
  const minutes=Math.max(0,Math.round(h*60));
  const pay=Math.max(0,Number(sh&&sh.pay)||0);
  const exp=(sh&&Array.isArray(sh.exps)?sh.exps:[]).reduce((a,e)=>a+(Number(e.amount)||0),0);
  return {
   total:minutes,site:minutes,work:minutes,road:0,unpaid:0,wait:0,load:0,
   payout:pay,exp,linked:true,history:true,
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
   if(sh&&sh.history)return 'Прошлая смена'+(sh.place?' · '+sh.place:'');
   return origCm.apply(this,arguments);
  };
  A.tagsOf=function(sh){
   if(sh&&sh.history)return sh.person?[sh.person]:[];
   return origTags.apply(this,arguments);
  };
  A.srcOf=function(sh){
   if(sh&&sh.history)return 'Прошлые смены';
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
  const rows=historyList();
  const hours=rows.reduce((a,s)=>a+(Number(s.hours)||0),0);
  const pay=rows.reduce((a,s)=>a+(Number(s.pay)||0),0);
  const has=rows.length>0;
  const heroSub=has
   ? rows.length+' '+plural(rows.length,'смена','смены','смен')+' · '+hoursText(hours)
   : 'Добавьте прошлые смены — они будут учитываться в аналитике.';
  const list=rows.length
   ? '<div class="shh-list">'+rows.map(sh=>{
      const parts=[];
      if(sh.person)parts.push(sh.person);
      parts.push(sh.place||'Без места');
      const tr=timeRange(sh);
      if(tr)parts.push(tr);
      return '<button type="button" class="shh-row" data-shh-edit="'+esc(sh.id)+'">'
       +'<span class="shh-main"><b>'+esc(dateLabel(sh.date))+'</b><small>'+esc(parts.join(' · '))+'</small></span>'
       +'<span class="shh-metrics"><span class="shh-pay">'+money(sh.pay)+'</span><span class="shh-rate">'+hoursText(Number(sh.hours)||0)+' · '+rateText(sh.pay,Number(sh.hours)||0)+'</span></span>'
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
   if(t.closest('#shhSave')){saveModal();return}
   if(t.closest('#shhDelete')){askDelete();return}
  });
  modal.addEventListener('input',e=>{
   if(!e.target||!e.target.id)return;
   if(e.target.id==='shhHours')e.target.dataset.auto='0';
   if(e.target.id==='shhHours'||e.target.id==='shhPay'||e.target.id==='shhFrom'||e.target.id==='shhTo')updatePreview();
  });
  modal.addEventListener('change',e=>{
   if(!e.target||(e.target.id!=='shhFrom'&&e.target.id!=='shhTo'))return;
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
  const pay=Number(String(payEl&&payEl.value||'').replace(',','.'));
  const h=readHours();
  el.textContent=h>0&&pay>0?money(pay/h)+'/ч':'—';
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
  const pay=Number(String(payEl&&payEl.value||'').replace(',','.'));
  if(!Number.isFinite(pay)||pay<=0){setStatus('Укажите оплату больше нуля.');if(payEl)payEl.focus();return}
  const timing=buildTiming(date,round2(hours),from,to);
  const patch={
   history:true,
   date:date,
   person:personEl?String(personEl.value||'').trim():'',
   place:placeEl?String(placeEl.value||'').trim():'',
   hours:round2(hours),
   pay:round2(pay),
   out:timing.out,
   home:timing.home,
   stops:timing.stops,
   hasTimes:timing.hasTimes,
   loadMin:0,
   waitMin:0
  };
  const existing=editingId?findShift(editingId):null;
  if(existing){
   Object.assign(existing,patch);
  }else{
   const list=ensureShifts();
   list.push(Object.assign({
    id:'shh_'+Date.now()+'_'+Math.floor(Math.random()*1000),
    incomes:[],
    exps:[],
    createdAt:new Date().toISOString()
   },patch));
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
    const result=orig.apply(this,arguments);
    try{syncBlock()}catch(err){if(window.console)console.error('shift-history:',err)}
    return result;
   };
   wrapped.__shhWrapped=true;
   window.renderAnalytics=wrapped;
  }
  try{syncBlock()}catch(err){if(window.console)console.error('shift-history:',err)}
 }

 if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',init);
 }else{
  init();
 }
})();

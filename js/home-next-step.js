(function(){
 const $=id=>document.getElementById(id);
 const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let currentSignal=null,lastFocus=null;
 const modal=$('homeNextModal'),sheet=$('homeNextSheet'),card=$('homeNextCard');
 function rentTarget(){
  try{const d=window.getHomeFinancialModeData&&window.getHomeFinancialModeData();if(d&&d.mode&&Number(d.mode.rent)>0)return Number(d.mode.rent)}catch(e){}
  try{const p=typeof currentVersion==='function'?currentVersion().params:null;if(p&&Number(p.rentTarget)>0)return Number(p.rentTarget)}catch(e){}
  return 0;
 }
 function ensureRentSegs(meter){
  let segs=meter.querySelector('.hm-rent-segs');
  if(segs)return segs;
  segs=document.createElement('span');
  segs.className='hm-rent-segs';
  segs.setAttribute('aria-hidden','true');
  for(let i=0;i<10;i++){const b=document.createElement('i');b.style.setProperty('--i',String(i));segs.appendChild(b)}
  const spray=document.createElement('span');
  spray.className='hm-rent-spray';
  spray.id='dashRentSpray';
  spray.setAttribute('aria-hidden','true');
  for(let i=0;i<6;i++)spray.appendChild(document.createElement('i'));
  segs.appendChild(spray);
  meter.appendChild(segs);
  return segs;
 }
 function renderRent(){
  const tile=$('homeRentTile'),pctEl=$('dashRentPct'),meter=$('dashRentMeter');
  if(!tile||!pctEl||!meter)return;
  const balance=Math.max(0,Number((state.balances||{}).rent)||0);
  const target=rentTarget();
  const ratio=target>0?Math.max(0,Math.min(1,balance/target)):0;
  const pct=Math.round(ratio*100);
  const full=target>0&&ratio>=1;
  pctEl.textContent=pct+'%';
  const segs=ensureRentSegs(meter);
  const blocks=[...segs.children].filter(el=>el.tagName==='I');
  const spray=segs.querySelector('.hm-rent-spray');
  const lit=ratio<=0?0:full?blocks.length:Math.min(blocks.length-1,Math.max(1,Math.floor(ratio*blocks.length)));
  blocks.forEach((b,i)=>{b.classList.toggle('on',i<lit);b.classList.toggle('lead',i===lit-1&&lit>0)});
  if(spray){
   let x=ratio*100;
   const lead=blocks[lit-1];
   if(lead&&segs.offsetWidth)x=Math.min(100,((lead.offsetLeft+lead.offsetWidth)/segs.offsetWidth)*100);
   spray.style.left=x.toFixed(1)+'%';
  }
  meter.setAttribute('aria-valuenow',String(pct));
  tile.classList.toggle('has-fill',lit>0);
  tile.classList.toggle('is-full',full);
  tile.setAttribute('aria-label',full?'Аренда накоплена. Открыть счета':'Аренда: накоплено '+pct+'%. Открыть счета');
 }
 function renderNext(){
  const box=$('homeNextStep'),pair=$('homeHmPair');
  if(!box||!pair)return;
  let sig=null;
  try{sig=typeof window.__coachTopSignal==='function'?window.__coachTopSignal():null}catch(e){sig=null}
  currentSignal=sig||null;
  if(!sig){
   if(modal&&!modal.hidden)closeNextModal(false);
   box.hidden=true;box.innerHTML='';pair.classList.add('no-next');return
  }
  pair.classList.remove('no-next');
  box.hidden=false;
  const hot=(Number(sig.urg)||0)>=70||(Number(sig.score)||0)>=85;
  box.classList.toggle('hot',hot);
  box.dataset.signalId=String(sig.id||'');
  box.innerHTML='<span class="hm-next-top"><span class="hm-next-kick">Следующий шаг</span><i class="hm-next-chev" aria-hidden="true">›</i></span>'
   +'<span class="hm-next-main"><span class="hm-next-ico" aria-hidden="true">'+esc(sig.icon||'💡')+'</span><span class="hm-next-txt"><b>'+esc(sig.title||'')+'</b>'+(sig.text?'<small>'+esc(sig.text)+'</small>':'')+'</span></span>';
  box.setAttribute('aria-label','Следующий шаг: '+(sig.title||'')+'. Открыть подробности');
  if(modal&&!modal.hidden)paintModal(sig);
 }
 function paintModal(sig){
  if(!modal||!sheet||!card)return;
  const hot=(Number(sig.urg)||0)>=70||(Number(sig.score)||0)>=85;
  sheet.classList.toggle('hot',hot);
  card.classList.toggle('hot',hot);
  const st=$('homeNextStatus'),ico=$('homeNextIco'),title=$('homeNextModalTitle'),text=$('homeNextModalText'),go=$('homeNextGo');
  if(st)st.textContent=hot?'Срочно':'Следующий шаг';
  if(ico)ico.textContent=sig.icon||'💡';
  if(title)title.textContent=sig.title||'';
  if(text)text.textContent=sig.text||'';
  if(go)go.textContent=sig.btn||'Открыть';
 }
 function openNextModal(){
  if(!currentSignal||!modal)return;
  paintModal(currentSignal);
  lastFocus=document.activeElement;
  modal.hidden=false;
  modal.setAttribute('aria-hidden','false');
  const go=$('homeNextGo');
  if(go)setTimeout(()=>{try{go.focus({preventScroll:true})}catch(e){}},30);
 }
 function closeNextModal(restoreFocus){
  if(!modal||modal.hidden)return;
  modal.hidden=true;
  modal.setAttribute('aria-hidden','true');
  if(restoreFocus&&lastFocus&&document.contains(lastFocus)){try{lastFocus.focus({preventScroll:true})}catch(e){}}
 }
 function render(){renderRent();renderNext()}
 const box=$('homeNextStep');
 if(box)box.addEventListener('click',()=>{if(currentSignal)openNextModal()});
 if(modal){
  modal.addEventListener('click',e=>{if(e.target===modal)closeNextModal(true)});
  const x=$('homeNextClose');if(x)x.addEventListener('click',()=>closeNextModal(true));
  const goBtn=$('homeNextGo');if(goBtn)goBtn.addEventListener('click',()=>{
   const s=currentSignal;
   closeNextModal(false);
   if(s&&typeof window.__coachGoSignal==='function')window.__coachGoSignal(s);
  });
  const laterBtn=$('homeNextLater');if(laterBtn)laterBtn.addEventListener('click',()=>{
   const s=currentSignal;
   closeNextModal(true);
   if(!s)return;
   if(typeof window.__coachSnoozeSignal==='function')window.__coachSnoozeSignal(s);
   else renderNext();
  });
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!modal.hidden){e.preventDefault();closeNextModal(true)}
  });
 }
 if(typeof window.renderDashboard==='function'){
  const orig=window.renderDashboard;
  window.renderDashboard=function(){const r=orig.apply(this,arguments);try{render()}catch(e){}return r};
 }
 window.renderHomeNextStep=render;
 render();
})();

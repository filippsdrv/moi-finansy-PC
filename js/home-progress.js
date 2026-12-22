(function(){
 const $=id=>document.getElementById(id);
 function modeData(){try{return window.getHomeFinancialModeData?window.getHomeFinancialModeData():null}catch(e){return null}}
 function rentTarget(){
  const d=modeData();
  if(d&&d.mode&&Number(d.mode.rent)>0)return Number(d.mode.rent);
  try{const p=typeof currentVersion==='function'?currentVersion().params:null;if(p&&Number(p.rentTarget)>0)return Number(p.rentTarget)}catch(e){}
  return 0;
 }
 function cushionTarget(){
  const d=modeData();
  let expenses=Number(d&&d.expenses)||0;
  if(!(expenses>0))expenses=Number(state.monthlyExpenses)||0;
  let months=0;
  try{const c=state.coach;if(c&&Number(c.target)>0)months=Number(c.target)}catch(e){}
  if(!(months>0)&&d&&d.next&&Number(d.next.lowMonths)>0)months=Number(d.next.lowMonths);
  if(!(months>0))months=6;
  return expenses>0?expenses*months:0;
 }
 function ensureRentSegs(meter,sprayId){
  let segs=meter.querySelector('.hm-rent-segs');
  if(segs)return segs;
  segs=document.createElement('span');
  segs.className='hm-rent-segs';
  segs.setAttribute('aria-hidden','true');
  for(let i=0;i<10;i++){const b=document.createElement('i');b.style.setProperty('--i',String(i));segs.appendChild(b)}
  const spray=document.createElement('span');
  spray.className='hm-rent-spray';
  spray.id=sprayId;
  spray.setAttribute('aria-hidden','true');
  for(let i=0;i<6;i++)spray.appendChild(document.createElement('i'));
  segs.appendChild(spray);
  meter.appendChild(segs);
  return segs;
 }
 function paintTile(cfg){
  const tile=$(cfg.tileId),pctEl=$(cfg.pctId),meter=$(cfg.meterId),statusEl=cfg.statusId?$(cfg.statusId):null;
  if(!tile||!pctEl||!meter)return;
  let balance=Math.max(0,Number((state.balances||{})[cfg.key])||0);
  const target=cfg.target();
  let covered=false,coverageSource=null,coverageMonth='';
  if(cfg.key==='rent'&&target>0){
   try{const cov=window.RentPayments&&window.RentPayments.currentCoverage?window.RentPayments.currentCoverage(target,balance):null;if(cov){covered=!!cov.covered;coverageSource=cov.source||null;coverageMonth=cov.month||'';if(cov.covered&&cov.source==='payment')balance=Math.max(balance,target)}}catch(e){}
   if(!coverageMonth&&window.RentPayments&&window.RentPayments.monthAfter){try{coverageMonth=window.RentPayments.monthAfter(window.RentPayments.today?window.RentPayments.today():'')}catch(e){}}
  }
  const ratio=target>0?Math.max(0,Math.min(1,balance/target)):0;
  const pct=Math.round(ratio*100);
  const full=target>0&&ratio>=1;
  pctEl.textContent=pct+'%';
  if(cfg.key==='rent'&&statusEl){
   if(target>0){
    const monthSuffix=coverageMonth&&window.RentPayments&&window.RentPayments.monthShortLabel?' · '+window.RentPayments.monthShortLabel(coverageMonth):'';
    statusEl.textContent=(covered?(coverageSource==='payment'?'оплачена':'накоплена'):'не оплачена')+monthSuffix;
    statusEl.hidden=false;
    statusEl.classList.toggle('is-paid',covered&&coverageSource==='payment');
    statusEl.classList.toggle('is-accumulated',covered&&coverageSource!=='payment');
   }else{
    statusEl.textContent='';
    statusEl.hidden=true;
    statusEl.classList.remove('is-paid','is-accumulated');
   }
  }
  const segs=ensureRentSegs(meter,cfg.sprayId);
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
  if(cfg.key==='rent'){
   const monthFull=coverageMonth&&window.RentPayments&&window.RentPayments.monthLabel?window.RentPayments.monthLabel(coverageMonth):'';
   const monthPart=monthFull?' за '+monthFull:'';
   const aria=target>0?(covered?(coverageSource==='payment'?'Аренда'+monthPart+' оплачена. Открыть счета':'Аренда'+monthPart+' накоплена. Открыть счета'):'Аренда'+monthPart+': накоплено '+pct+'%. Не оплачена. Открыть счета'):'Аренда: цель не задана. Открыть счета';
   tile.setAttribute('aria-label',aria);
  }else{
   tile.setAttribute('aria-label',full?cfg.label+' накоплена. Открыть счета':cfg.label+': накоплено '+pct+'%. Открыть счета');
  }
 }
 function render(){
  paintTile({tileId:'homeRentTile',pctId:'dashRentPct',statusId:'dashRentStatus',meterId:'dashRentMeter',sprayId:'dashRentSpray',key:'rent',label:'Аренда',target:rentTarget});
  paintTile({tileId:'homeCushionTile',pctId:'dashCushionPct',meterId:'dashCushionMeter',sprayId:'dashCushionSpray',key:'cushion',label:'Подушка',target:cushionTarget});
 }
 if(typeof window.renderDashboard==='function'){
  const orig=window.renderDashboard;
  window.renderDashboard=function(){const r=orig.apply(this,arguments);try{render()}catch(e){}return r};
 }
 window.renderHomeProgress=render;
 render();
})();

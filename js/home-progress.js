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
  const tile=$(cfg.tileId),pctEl=$(cfg.pctId),meter=$(cfg.meterId);
  if(!tile||!pctEl||!meter)return;
  let balance=Math.max(0,Number((state.balances||{})[cfg.key])||0);
  const target=cfg.target();
  let covered=false;
  if(cfg.key==='rent'&&target>0){try{const cov=window.RentPayments&&window.RentPayments.currentCoverage?window.RentPayments.currentCoverage(target,balance):null;if(cov&&cov.covered){covered=true;if(cov.source==='payment')balance=Math.max(balance,target)}}catch(e){}}
  const ratio=target>0?Math.max(0,Math.min(1,balance/target)):0;
  const pct=Math.round(ratio*100);
  const full=target>0&&ratio>=1;
  pctEl.textContent=pct+'%';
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
  tile.setAttribute('aria-label',full?(cfg.key==='rent'&&covered?'Аренда оплачена. Открыть счета':cfg.label+' накоплена. Открыть счета'):cfg.label+': накоплено '+pct+'%. Открыть счета');
 }
 function render(){
  paintTile({tileId:'homeRentTile',pctId:'dashRentPct',meterId:'dashRentMeter',sprayId:'dashRentSpray',key:'rent',label:'Аренда',target:rentTarget});
  paintTile({tileId:'homeCushionTile',pctId:'dashCushionPct',meterId:'dashCushionMeter',sprayId:'dashCushionSpray',key:'cushion',label:'Подушка',target:cushionTarget});
 }
 if(typeof window.renderDashboard==='function'){
  const orig=window.renderDashboard;
  window.renderDashboard=function(){const r=orig.apply(this,arguments);try{render()}catch(e){}return r};
 }
 window.renderHomeProgress=render;
 render();
})();

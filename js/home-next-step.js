(function(){
 const $=id=>document.getElementById(id);
 const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let currentSignal=null;
 function rentTarget(){
  try{const d=window.getHomeFinancialModeData&&window.getHomeFinancialModeData();if(d&&d.mode&&Number(d.mode.rent)>0)return Number(d.mode.rent)}catch(e){}
  try{const p=typeof currentVersion==='function'?currentVersion().params:null;if(p&&Number(p.rentTarget)>0)return Number(p.rentTarget)}catch(e){}
  return 0;
 }
 function renderRent(){
  const tile=$('homeRentTile'),pctEl=$('dashRentPct'),bar=$('dashRentBar'),meter=$('dashRentMeter');
  if(!tile||!pctEl||!bar)return;
  const balance=Math.max(0,Number((state.balances||{}).rent)||0);
  const target=rentTarget();
  const ratio=target>0?Math.max(0,Math.min(1,balance/target)):0;
  const pct=Math.round(ratio*100);
  const full=target>0&&ratio>=1;
  pctEl.textContent=pct+'%';
  bar.style.width=(ratio*100).toFixed(1)+'%';
  if(meter)meter.setAttribute('aria-valuenow',String(pct));
  tile.classList.toggle('is-full',full);
  tile.setAttribute('aria-label',full?'Аренда накоплена. Открыть счета':'Аренда: накоплено '+pct+'%. Открыть счета');
 }
 function renderNext(){
  const box=$('homeNextStep'),pair=$('homeHmPair');
  if(!box||!pair)return;
  let sig=null;
  try{sig=typeof window.__coachTopSignal==='function'?window.__coachTopSignal():null}catch(e){sig=null}
  currentSignal=sig||null;
  if(!sig){box.hidden=true;box.innerHTML='';pair.classList.add('no-next');return}
  pair.classList.remove('no-next');
  box.hidden=false;
  const hot=(Number(sig.urg)||0)>=70||(Number(sig.score)||0)>=85;
  box.classList.toggle('hot',hot);
  box.dataset.signalId=String(sig.id||'');
  box.innerHTML='<span class="hm-next-top"><span class="hm-next-kick">Следующий шаг</span><i class="hm-next-chev" aria-hidden="true">›</i></span>'
   +'<span class="hm-next-main"><span class="hm-next-ico" aria-hidden="true">'+esc(sig.icon||'💡')+'</span><span class="hm-next-txt"><b>'+esc(sig.title||'')+'</b>'+(sig.text?'<small>'+esc(sig.text)+'</small>':'')+'</span></span>';
  box.setAttribute('aria-label','Следующий шаг: '+(sig.title||'')+'. '+(sig.btn||'Открыть'));
 }
 function render(){renderRent();renderNext()}
 const box=$('homeNextStep');
 if(box)box.addEventListener('click',()=>{
  if(!currentSignal)return;
  if(typeof window.__coachGoSignal==='function')window.__coachGoSignal(currentSignal);
 });
 if(typeof window.renderDashboard==='function'){
  const orig=window.renderDashboard;
  window.renderDashboard=function(){const r=orig.apply(this,arguments);try{render()}catch(e){}return r};
 }
 window.renderHomeNextStep=render;
 render();
})();

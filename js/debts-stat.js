(function(){
 const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const rub=n=>(n<0?'−':'')+fmt(Math.abs(Math.round(n)));
 const num=n=>Math.round(n).toLocaleString('ru-RU');
 const ds=x=>String(x||'').slice(0,10);
 /* ---- debts landing ---- */
 function dvUpd(){
  if(!$('dvVd'))return;
  const debts=(state.debts||[]).filter(d=>d.status!=='archived'&&!d.archivedAt);
  const vd=$('vdLandingTotal');$('dvVd').textContent=(vd&&vd.textContent.trim())||fmt(0);
  const ppl=new Set(debts.filter(d=>(Number(d.remaining)||0)>0).map(d=>(d.contactId||d.name||d.id)+'|'+d.direction)).size;
  const m10=ppl%10,m100=ppl%100;$('dvCount').textContent=ppl?ppl+(m10===1&&m100!==11?' контакт':(m10>=2&&m10<=4&&(m100<10||m100>=20)?' контакта':' контактов')):'';
 }
 const o=window.renderDebts;if(o)window.renderDebts=function(){const r=o.apply(this,arguments);try{dvUpd()}catch(e){console.error(e)}return r};
 const vt=$('vdLandingTotal');if(vt)new MutationObserver(()=>{try{dvUpd()}catch(e){}}).observe(vt,{childList:true,characterData:true,subtree:true});
 document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('#dvTileRec,#dvTileVd');if(!t)return;
  const id=t.id==='dvTileVd'?'openVoluntaryPage':'openDebtorsPage';
  if(t.id==='dvTileVd'){const l=$('openDebtorsPage');if(l)l.click();setTimeout(()=>{const v=$('openVoluntaryPage');if(v)v.click()},60)}else{const l=$(id);if(l)l.click()}
 });
 try{dvUpd()}catch(e){}
 /* ---- stat modal ---- */
 function series(kind){
  const days=window.__avg30().days.map(d=>({date:d.date,v:kind==='exp'?d.exp:d.inc,has:(kind==='exp'?d.exp:d.inc)>0}));
  let cum=0,wd=0;days.forEach((d,i)=>{cum+=d.v;if(d.has)wd++;d.avg=kind==='exp'?cum/(i+1):(wd?cum/wd:0)});
  return days;
 }
 const dm=s=>{const a=s.split('-');return a[2]+'.'+a[1]};
 function open(kind){
  const days=series(kind),exp=kind==='exp',total=days.reduce((a,d)=>a+d.v,0),wd=days.filter(d=>d.has).length;
  const avg=exp?total/30:(wd?total/wd:0);
  $('statTitle').textContent=exp?'Расход в день · 30 дней':'Заработок в рабочий день · 30 дней';
  $('stBig').textContent=rub(avg);$('stCap').textContent=exp?'СРЕДНИЙ РАСХОД В ДЕНЬ':'СРЕДНИЙ ЗАРАБОТОК ЗА РАБОЧИЙ ДЕНЬ';
  document.querySelector('#statModal .st-big').classList.toggle('inc',!exp);document.querySelector('#statModal .st-legend').classList.toggle('inc',!exp);
  $('stLegBar').textContent=exp?'расход за день':'доход за день';
  $('stMax').textContent=rub(Math.max(0,...days.map(d=>d.v)));
  $('stDays').textContent=exp?String(days.filter(d=>d.has).length):String(wd);$('stDaysCap').textContent=exp?'Дней с расходами':'Рабочих дней';
  $('stTotal').textContent=rub(total);
  // chart
  const W=340,H=210,L=40,R=8,T=12,B=22,pw=W-L-R,ph=H-T-B;
  let mx=Math.max(1,...days.map(d=>d.v),...days.map(d=>d.avg));
  const mag=Math.pow(10,Math.floor(Math.log10(mx))),step=[1,2,2.5,5,10].map(k=>k*mag).find(s=>mx/s<=4)||mag*10;mx=Math.ceil(mx/step)*step;
  const y=v=>T+ph-(v/mx)*ph,bw=pw/30,col=exp?['#ff9b6e','#FC734D']:['#37b6f5','#0297DE'];
  let g='<defs><linearGradient id="stg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+col[0]+'"/><stop offset="1" stop-color="'+col[1]+'" stop-opacity=".75"/></linearGradient></defs>';
  for(let v=0;v<=mx+1e-9;v+=step){g+='<line class="gl" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(L-5)+'" y="'+(y(v)+3)+'" text-anchor="end">'+num(v)+'</text>'}
  days.forEach((d,i)=>{const h=Math.max(d.v>0?2:0,ph*d.v/mx);g+='<rect class="b" data-i="'+i+'" x="'+(L+i*bw+bw*.16)+'" y="'+(T+ph-h)+'" width="'+bw*.68+'" height="'+h+'" rx="2" fill="url(#stg)"/><rect class="b" data-i="'+i+'" x="'+(L+i*bw)+'" y="'+T+'" width="'+bw+'" height="'+ph+'" fill="transparent"/>'});
  const pts=days.map((d,i)=>(L+i*bw+bw/2).toFixed(1)+' '+y(d.avg).toFixed(1));
  g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(avg)+'" y2="'+y(avg)+'" stroke="rgba(255,255,255,.65)" stroke-width="1.2" stroke-dasharray="5 4"/>';
  g+='<path d="M'+pts.join(' L')+'" fill="none" stroke="#9bd6f2" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 4px rgba(155,214,242,.7))"/>';
  g+='<text x="'+L+'" y="'+(H-6)+'">'+dm(days[0].date)+'</text><text x="'+(W-R)+'" y="'+(H-6)+'" text-anchor="end">'+dm(days[29].date)+'</text><text x="'+(L+pw/2)+'" y="'+(H-6)+'" text-anchor="middle">'+dm(days[15].date)+'</text>';
  $('stChart').innerHTML='<svg viewBox="0 0 '+W+' '+H+'">'+g+'</svg>';
  $('stChart').onclick=ev=>{const r=ev.target.closest&&ev.target.closest('[data-i]');if(!r)return;const d=days[+r.dataset.i];$('stRead').innerHTML='<b style="color:#fff">'+dm(d.date)+'</b> · '+(d.v?rub(d.v):'нет '+(exp?'расходов':'поступлений'))+' · среднее на этот день '+rub(d.avg)};
  $('stRead').textContent='Нажмите на столбик, чтобы увидеть день';
  $('statModal').hidden=false;
 }
 document.addEventListener('click',e=>{
  const c=e.target.closest&&e.target.closest('.hm-stats>div');
  if(c){const b=c.querySelector('b');if(b&&b.id==='hmAvgExp')open('exp');else if(b&&b.id==='hmAvgInc')open('inc');return}
  if(e.target.id==='statClose'||e.target.id==='statModal')$('statModal').hidden=true;
 });
})();

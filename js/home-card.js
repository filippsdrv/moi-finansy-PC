(function(){
 window.__avg30=function(){
  const now=new Date(),iso=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'),days=[],idx={};
  for(let i=29;i>=0;i--){const d=iso(new Date(now.getFullYear(),now.getMonth(),now.getDate()-i));idx[d]=days.length;days.push({date:d,exp:0,inc:0})}
  const WM=window.__incMap?window.__incMap():new Map();
  const MA=typeof window.__manualIncomeAnalytics==='function'?window.__manualIncomeAnalytics():null;
  const manualMonths=MA&&MA.months?MA.months:new Set();
  const base=(getUnifiedOperations()||[]).filter(o=>!(o&&o.type==='income'&&manualMonths.has(String(o.date||'').slice(0,7))));
  const ops=(MA&&Array.isArray(MA.ops)?base.concat(MA.ops):base);
  ops.forEach(o=>{if(o.cancelled)return;const a=Number(o.amount)||0;if(o.type==='expense'){const i=idx[String(o.date).slice(0,10)];if(i!=null)days[i].exp+=a}else if(o.type==='expenseRefund'){const i=idx[String(o.date).slice(0,10)];if(i!=null)days[i].exp-=a}else if(o.type==='income'&&a>0){const ds=window.__workDates?window.__workDates(o,WM):[String(o.date).slice(0,10)];ds.forEach(dd=>{const j=idx[dd];if(j!=null)days[j].inc+=a/ds.length})}});
  const te=days.reduce((a,d)=>a+d.exp,0),ti=days.reduce((a,d)=>a+d.inc,0),wd=days.filter(d=>d.inc>0).length;
  return {days,te,ti,wd,ed:days.filter(d=>d.exp>0).length,exp:te/30,inc:wd?ti/wd:0}};
 const MN=['ЯНВАРЬ','ФЕВРАЛЬ','МАРТ','АПРЕЛЬ','МАЙ','ИЮНЬ','ИЮЛЬ','АВГУСТ','СЕНТЯБРЬ','ОКТЯБРЬ','НОЯБРЬ','ДЕКАБРЬ'];
 function txt(t){return Number(String(t||'').replace(/[^\d,.-]/g,'').replace(',','.'))||0}
 function fit(){const b=$('dashBuffer');if(!b)return;b.style.fontSize='';const w=b.parentNode.clientWidth;let fs=parseFloat(getComputedStyle(b).fontSize),n=0;while(b.scrollWidth>w+1&&fs>22&&n++<40){fs-=2;b.style.fontSize=fs+'px'}}
 function upd(){
  const d=new Date(),m=MN[d.getMonth()];
  const w=$('hmWm');if(w)w.textContent=d.getMonth()+1;const k=$('hmMonth');if(k)k.textContent=m;
  const now=new Date(),iso=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
  fit();
 }
 const orig=window.renderDashboard;
 window.renderDashboard=function(){const r=orig.apply(this,arguments);upd();return r};
 window.addEventListener('resize',fit);
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(upd);
 upd();
})();

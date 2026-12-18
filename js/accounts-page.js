(function(){
 const COLOR={buffer:'#5bbcf0',rent:'#79bce0',cushion:'#6fa8c7',wantsSmall:'#f07b4d',wantsLarge:'#e59f8a',alimony:'#4fa3d1',people:'#c79af0',banks:'#e09e8a',investments:'#8acaec',charity:'#e8a88f'};
 const NAMES={buffer:'Буфер',rent:'Аренда',wantsLarge:'Крупные хотелки',wantsSmall:'Мелкие хотелки',alimony:'Алименты',people:'Долги людям',banks:'Долги банкам',cushion:'Подушка',investments:'Инвестиции',charity:'Благотворительность'};
 const SUB={buffer:'можно тратить сейчас',rent:'жильё на следующий месяц',cushion:'запас на чёрный день'};
 const GROUPS=[
  {id:'main',title:'Главное',keys:['buffer','rent','cushion']},
  {id:'wants',title:'Хотелки',keys:['wantsLarge','wantsSmall']},
  {id:'obligations',title:'Обязательства',hint:'отложено на возврат долгов',keys:['alimony','people','banks']},
  {id:'little',title:'Понемногу',keys:['investments','charity']},
  {id:'other',title:'Другие счета',keys:[]}
 ];
 function acc(key,name,balance){const debt=Math.max(0,Number((state.reserveDebtByAccount||{})[key])||0);return{key,name,balance,debt,excluded:(state.accountVisibility||{})[key]===false}}
 function paramTarget(key){try{return Math.max(0,Number(currentVersion().params[key])||0)}catch(e){return 0}}
 function ymdLocal(d){const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())}
 function shiftMonths(dateStr,k){const a=dateStr.split('-').map(Number),d=new Date(a[0],a[1]-1+k,1),y=d.getFullYear(),m=d.getMonth(),last=new Date(y,m+1,0).getDate();return ymdLocal(new Date(y,m,Math.min(a[2],last)))}
 function cushionTarget(){try{
  const ops=getUnifiedOperations().filter(o=>!o.cancelled&&o.date),to=ymdLocal(new Date()),from=shiftMonths(to,-3);
  let sum=0,first='';
  ops.forEach(o=>{if(!first||o.date<first)first=o.date;if(o.type==='expense'&&o.date>from&&o.date<=to)sum+=Number(o.amount)||0});
  let span=3;if(first){const days=(new Date(to+'T12:00:00')-new Date(first+'T12:00:00'))/864e5;span=Math.max(1,Math.min(3,days/30.4))}
  const v=sum/span;return v>0?v:(Number(state.monthlyExpenses)||0);
 }catch(e){return Number(state.monthlyExpenses)||0}}
 function progressBlock(a,target,kind){if(!(target>0))return '';
  const ratio=Math.max(0,Math.min(1,a.balance/target)),pct=Math.round(ratio*100),full=ratio>=1;
  const color=full?'#3dff9a':'hsl('+Math.round(205-ratio*60)+' 82% 60%)';
  let segs='';for(let i=0;i<10;i++){const f=Math.max(0,Math.min(1,ratio*10-i));segs+='<i class="acc-seg"><b style="width:'+Math.round(f*100)+'%"></b></i>'}
  const splash=full&&kind==='rent'?'<span class="acc-splash" aria-hidden="true"><i style="--x:8%;--d:0s"></i><i style="--x:24%;--d:.35s"></i><i style="--x:43%;--d:.15s"></i><i style="--x:62%;--d:.5s"></i><i style="--x:81%;--d:.25s"></i><i style="--x:94%;--d:.6s"></i></span>':'';
  const text=full?(kind==='rent'?'накоплена ✓':kind==='buffer'?'потолок достигнут ✓':'минимум есть ✓'):fmt(a.balance)+' из '+fmt(target);
  return '<span class="acc-progress'+(full?' is-full':'')+(full&&kind==='rent'?' is-rent':'')+'" style="--pc:'+color+'" role="progressbar" aria-label="Прогресс: '+escapeHtml(a.name)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'">'+segs+splash+'</span><span class="acc-prog'+(full?' ok':'')+'">'+text+'</span>';
 }
 function details(a){let extra='';
  if(SUB[a.key])extra+='<span class="acc-sub">'+SUB[a.key]+'</span>';
  if(a.key==='rent')extra+=progressBlock(a,paramTarget('rentTarget'),'rent');
  if(a.key==='buffer')extra+=progressBlock(a,paramTarget('bufferTarget'),'buffer');
  if(a.key==='cushion')extra+=progressBlock(a,cushionTarget(),'cushion');
  if(a.excluded)extra+='<span class="acc-note">не в общем балансе</span>';
  if(a.debt>0)extra+='<span class="acc-debt">долг резервам '+fmt(a.debt)+'</span>';
  return extra;
 }
 function item(a,main){const c=COLOR[a.key]||'#5bbcf0';
  return '<button type="button" class="acc-item'+(main?' main':'')+(a.balance===0?' zero':'')+(a.excluded?' excluded':'')+'" style="--c:'+c+'" data-acc="'+escapeHtml(a.key)+'" aria-label="Сверить остаток: '+escapeHtml(a.name)+'">'
   +'<span class="acc-dot" aria-hidden="true"></span>'
   +'<span class="acc-info"><span class="acc-name">'+escapeHtml(a.name)+'</span>'+details(a)+'</span>'
   +'<span class="acc-right"><span class="acc-sum">'+fmt(a.balance)+'</span><span class="acc-chev" aria-hidden="true">›</span></span>'
   +'</button>';
 }
 function render(){
  const root=$('accountsEnvelopes');if(!root)return;
  const b=state.balances||{},built={};Object.keys(NAMES).forEach(k=>built[k]=acc(k,NAMES[k],Number(b[k])||0));
  const custom=(state.customAccounts||[]).map(c=>Object.assign(acc('custom:'+c.id,c.name,Number(c.balance)||0),{group:GROUPS.some(g=>g.id===c.group)?c.group:'other'}));
  let html='';
  GROUPS.forEach(g=>{
   const items=g.keys.map(k=>built[k]).concat(custom.filter(c=>c.group===g.id));
   if(!items.length)return;
   const main=g.id==='main';
   html+='<div class="acc-group acc-group-'+g.id+'"><div class="acc-group-label">'+g.title+'</div>'+(g.hint?'<div class="acc-group-hint">'+g.hint+'</div>':'')+'<div class="acc-rows'+(main?' main':'')+'">'+items.map(a=>item(a,main)).join('')+'</div></div>';
  });
  root.innerHTML=html;
  const n=Object.keys(NAMES).length+custom.length;$('accountsPageCount').textContent=n+' '+(n===1?'счёт':n<5?'счёта':'счетов');
 }
 const orig=window.renderDashboard;
 window.renderDashboard=function(){const r=orig.apply(this,arguments);render();return r};
 $('accountsEnvelopes').addEventListener('click',e=>{const t=e.target.closest('[data-acc]');if(!t)return;const key=t.dataset.acc;if(key.startsWith('custom:'))editCustomAccount(key.slice(7));else editBalance(key,NAMES[key]||key)});
 render();
})();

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
 function rentTarget(){try{return Math.max(0,Number(currentVersion().params.rentTarget)||0)}catch(e){return 0}}
 function details(a){let extra='';
  if(SUB[a.key])extra+='<span class="acc-sub">'+SUB[a.key]+'</span>';
  if(a.key==='rent'){const t=rentTarget();if(t>0){const pct=Math.min(100,Math.round(a.balance/t*100));extra+='<span class="acc-bar"><i style="width:'+pct+'%"></i></span><span class="acc-prog'+(a.balance>=t?' ok':'')+'">'+(a.balance>=t?'накоплена ✓':fmt(a.balance)+' из '+fmt(t))+'</span>'}}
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

(function(){
 const iso=()=>localToday();
 const rub=n=>(n<0?'−':'')+fmt(Math.abs(Math.round(n)));
 const dm=d=>String(d||'').slice(0,10).split('-').reverse().join('.');
  function iv(){const v=state.invest=state.invest||{};v.ops=v.ops||[];v.value=Number(v.value)||0;v.locked=Number(v.locked)||0;v.avail=Number(v.avail)||0;if(v.remindDays===undefined)v.remindDays=7;v.remindDays=Number(v.remindDays)||0;v.opening=Number(v.opening)||0;v.openingL=Number(v.openingL)||0;v.openingA=Number(v.openingA)||0;return v}
  const GR=['locked','trade','avail'],GN={locked:'Заблокированные',trade:'Торгуемые',avail:'Доступные'};
  const gOf=o=>o.group==='locked'?'locked':o.group==='avail'?'avail':'trade';
  const gv=g=>{const v=iv();return g==='locked'?v.locked:g==='avail'?v.avail:v.value};
  const setgv=(g,x)=>{const v=iv();if(g==='locked')v.locked=x;else if(g==='avail')v.avail=x;else v.value=x};
  const opn=g=>{const v=iv();return g==='locked'?v.openingL:g==='avail'?v.openingA:v.opening};
  const setopn=(g,x)=>{const v=iv();if(g==='locked')v.openingL=x;else if(g==='avail')v.openingA=x;else v.opening=x};
  function costOf(g,e){const v=iv();let c=opn(g);v.ops.forEach(o=>{if(e&&o.date>e)return;if(o.type==='contrib'&&gOf(o)===g)c+=Number(o.amount)||0;else if(o.type==='move'){const k=Number(o.cost)||0;if(o.to===g)c+=k;if(o.from===g)c-=k}});return Math.max(0,c)}
  window.__ivCost=costOf;
  function invested(){return GR.reduce((a,g)=>a+costOf(g),0)}
 function spark(ops,v){
  const cur={locked:0,trade:0,avail:0};const pts=ops.map(o=>{if(o.type==='move'){cur[o.from]=Number(o.fromAfter)||0;cur[o.to]=Number(o.toAfter)||0}else cur[gOf(o)]=Number(o.valueAfter!==undefined?o.valueAfter:o.amount)||0;return {d:o.date,v:cur.locked+cur.trade+cur.avail}}).slice(-60);if(!pts.length)return '';
  const t=x=>new Date(x).getTime(),t0=t(pts[0].d),span=Math.max(1,t(pts[pts.length-1].d)-t0);
  let mn=Math.min(...pts.map(p=>p.v)),mx=Math.max(...pts.map(p=>p.v));if(mx===mn){mx+=1;mn-=1}
  let xy=pts.map(p=>[pts.length===1?0:(t(p.d)-t0)/span*100,4+(1-(p.v-mn)/(mx-mn))*32]);if(pts.length===1)xy=[[0,20],[100,20]];
  const d='M'+xy.map(q=>q[0].toFixed(2)+' '+q[1].toFixed(2)).join(' L');
  const last=xy[xy.length-1];
  return '<svg viewBox="0 0 100 40" preserveAspectRatio="none"><defs><linearGradient id="ivL" x1="0" x2="1"><stop offset="0" stop-color="#0297DE"/><stop offset=".6" stop-color="#7fd0ff"/><stop offset="1" stop-color="#FC734D"/></linearGradient><linearGradient id="ivA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0297DE" stop-opacity=".28"/><stop offset="1" stop-color="#0297DE" stop-opacity="0"/></linearGradient></defs><path d="'+d+' L'+last[0]+' 40 L'+xy[0][0]+' 40 Z" fill="url(#ivA)"/><path d="'+d+'" fill="none" stroke="url(#ivL)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="filter:drop-shadow(0 0 5px rgba(2,151,222,.7))"/></svg><i class="dot" style="left:'+last[0]+'%;top:'+(last[1]/40*100)+'%"></i>';
 }
 function fit(){const b=$('ivValue');if(!b)return;const w=b.parentNode.clientWidth;if(!w)return;b.style.fontSize='';let fs=parseFloat(getComputedStyle(b).fontSize),n=0;while(b.scrollWidth>w-2&&fs>20&&n++<50){fs-=2;b.style.fontSize=fs+'px'}}
 const esc=x=>escapeHtml(String(x));
  const CH={trade:{l1:'#0297DE',l2:'#7fd0ff',area:'#0297DE',dot:'#37b6f5',glow:'rgba(2,151,222,.7)'},avail:{l1:'#1fb377',l2:'#7ff0bd',area:'#2fbf87',dot:'#4fd69c',glow:'rgba(79,214,156,.65)'},locked:{l1:'#FC734D',l2:'#ffb08f',area:'#FC734D',dot:'#FC734D',glow:'rgba(252,115,77,.65)'}};
  function groupSeries(g){
   const v=iv(),pts=[];let cur=0,i=0;
   v.ops.forEach(o=>{
    let hit=false;
    if(o.type==='move'){
     if(o.from===g){cur=Number(o.fromAfter)||0;hit=true}else if(o.to===g){cur=Number(o.toAfter)||0;hit=true}
    }else if(gOf(o)===g){cur=Number(o.valueAfter!==undefined?o.valueAfter:o.amount)||0;hit=true}
    if(hit&&o.date)pts.push({d:String(o.date).slice(0,10),v:cur,i:i++});
   });
   pts.sort((a,b)=>a.d===b.d?a.i-b.i:a.d.localeCompare(b.d));
   const out=[];pts.forEach(p=>{if(out.length&&out[out.length-1].d===p.d)out[out.length-1]=p;else out.push(p)});
   return out;
  }
  function chart(g,id){
   const el=$(id);if(!el)return;
   const pts=groupSeries(g),c=CH[g];
   if(!pts.length){el.innerHTML='<div class="iv-chart-empty">Пока нет истории изменений стоимости</div>';el.setAttribute('aria-label','Динамика стоимости: '+(GN[g]||'').toLowerCase()+', данных пока нет');return}
   const W=300,H=76,top=8,bot=62;
   const t=d=>new Date(d+'T12:00:00').getTime();
   let mn=Math.min(...pts.map(p=>p.v)),mx=Math.max(...pts.map(p=>p.v));
   if(mx===mn){const pad=Math.max(1,Math.abs(mn)*.04);mx+=pad;mn-=pad}
   const t0=t(pts[0].d),t1=t(pts[pts.length-1].d),span=Math.max(1,t1-t0);
   if(pts.length===1){
    el.setAttribute('aria-label','График стоимости «'+GN[g]+'»: '+fmt(pts[0].v)+', '+dm(pts[0].d));
    el.innerHTML='<div class="iv-chart-plot"><i class="iv-cdot last" style="left:50%;top:50%;--c:'+c.dot+'"></i></div>'
     +'<div class="iv-chart-axis one"><span>'+esc(dm(pts[0].d))+'</span></div>';
    return;
   }
   el.setAttribute('aria-label','График стоимости «'+GN[g]+'»: '+fmt(pts[0].v)+' → '+fmt(pts[pts.length-1].v)+', '+dm(pts[0].d)+' – '+dm(pts[pts.length-1].d));
   const xy=pts.map(p=>[4+((t(p.d)-t0)/span)*(W-8),top+(1-(p.v-mn)/(mx-mn))*(bot-top)]);
   const line='M'+xy.map(q=>q[0].toFixed(2)+' '+q[1].toFixed(2)).join(' L');
   const first=xy[0],last=xy[xy.length-1];
   const gid='ivCh'+g;
   const delta=pts[pts.length-1].v-pts[0].v;
   const base=pts[0].v;
   const changeTxt=!delta?'0%':base>0?((delta>0?'+':'−')+Math.abs(delta/base*100).toFixed(1).replace('.',',')+'%'):((delta>0?'+':'−')+fmt(Math.abs(Math.round(delta))));
   const dots=pts.length<=24?xy.map(q=>'<i class="iv-cdot" style="left:'+(q[0]/W*100).toFixed(2)+'%;top:'+(q[1]/H*100).toFixed(2)+'%;--c:'+c.dot+'"></i>').join(''):'';
   el.innerHTML='<div class="iv-chart-plot"><svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="'+gid+'L" x1="0" x2="1"><stop offset="0" stop-color="'+c.l1+'"/><stop offset="1" stop-color="'+c.l2+'"/></linearGradient><linearGradient id="'+gid+'A" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+c.area+'" stop-opacity=".26"/><stop offset="1" stop-color="'+c.area+'" stop-opacity="0"/></linearGradient></defs>'
    +'<path d="'+line+' L'+last[0].toFixed(2)+' '+H+' L'+first[0].toFixed(2)+' '+H+' Z" fill="url(#'+gid+'A)"/>'
    +'<path d="'+line+'" fill="none" stroke="url(#'+gid+'L)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="filter:drop-shadow(0 0 4px '+c.glow+')"/></svg>'
    +dots+'<i class="iv-cdot last" style="left:'+(last[0]/W*100).toFixed(2)+'%;top:'+(last[1]/H*100).toFixed(2)+'%;--c:'+c.dot+'"></i></div>'
    +'<div class="iv-chart-axis"><span>'+esc(dm(pts[0].d))+'</span><em class="'+(delta>0?'up':delta<0?'down':'')+'">'+esc(changeTxt)+'</em><span>'+esc(dm(pts[pts.length-1].d))+'</span></div>';
  }
  function setStats(g,ids){const c=costOf(g),val=gv(g),p=c>0?val-c:0;$(ids[0]).textContent=rub(c);const pe=$(ids[1]);pe.textContent=c>0?((p>0?'+':'')+rub(p)):'—';pe.className=p>0?'pos':p<0?'neg':'';const pc=$(ids[2]);pc.textContent=c>0?((p>=0?'+':'−')+Math.abs(p/c*100).toFixed(1).replace('.',',')+'%'):'—';pc.className=p>0?'pos':p<0?'neg':''}
  function render(){
   const v=iv(),tot=v.value+v.locked+v.avail;
   if($('ivEntryVal'))$('ivEntryVal').textContent=rub(tot);
   if(!$('ivValue'))return;
   $('ivValue').textContent=rub(tot);$('ivTrade').textContent=rub(v.value);$('ivLocked').textContent=rub(v.locked);$('ivAvail').textContent=rub(v.avail);
   $('ivFree').textContent=rub(v.avail);
   let sp='—';try{if(window.__invAvail)sp=rub(window.__invAvail())}catch(e){}$('ivPos').textContent=sp;
   const days=d=>Math.floor((new Date(iso()+'T00:00:00')-new Date(String(d).slice(0,10)+'T00:00:00'))/864e5);
   const lastOf=g=>v.ops.filter(o=>o.type==='value'&&gOf(o)===g).map(o=>o.date).sort().pop();
   const rm=[];
   if(v.remindDays>0){GR.forEach(g=>{const val=gv(g),l=lastOf(g);if(val>0&&l){const d=days(l);if(d>=v.remindDays)rm.push(GN[g]+' — '+d+' '+(d%10===1&&d%100!==11?'день':(d%10>=2&&d%10<=4&&(d%100<10||d%100>=20))?'дня':'дней')+' без обновления')}})}
   const rb=$('ivRemind');rb.hidden=!rm.length;rb.innerHTML=rm.length?'<b>Пора обновить стоимость</b><small>'+rm.join(' · ')+'</small>':'';
   const sm=document.querySelector('#ivOpen .iv-entry-tx small');if(sm)sm.textContent=rm.length?'Пора обновить стоимость':'Заблокированные, торгуемые и доступные активы';
   if($('ivDays'))$('ivDays').value=String(v.remindDays);
   setStats('trade',['ivInvested','ivProfit','ivPct']);setStats('avail',['ivInvestedA','ivProfitA','ivPctA']);setStats('locked',['ivInvestedL','ivProfitL','ivPctL']);
   $('ivSpark').innerHTML=spark(v.ops,v);
   chart('locked','ivChartLocked');chart('trade','ivChartTrade');chart('avail','ivChartAvail');
   const hc=$('ivHistCount');if(hc){const n=v.ops.length;hc.textContent=n?n+' '+(n%10===1&&n%100!==11?'запись':(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?'записи':'записей'):'пока пусто'}
   const L=$('ivList');
   L.innerHTML=v.ops.length?v.ops.slice().reverse().map(o=>o.type==='contrib'
    ?'<div class="iv-row"><span class="ic">↗</span><span class="tx"><b>Пополнение → '+GN[gOf(o)]+'</b><small>Со счёта «'+esc(o.accountName||'')+'» · '+dm(o.date)+(o.comment?' · '+esc(o.comment):'')+'</small></span><span class="am">+'+fmt(o.amount)+'</span><button class="x" type="button" data-ivdel="'+esc(o.id)+'" aria-label="Удалить">×</button></div>'
    :o.type==='move'
    ?'<div class="iv-row val"><span class="ic">⇄</span><span class="tx"><b>Перевод между разделами</b><small>Из «'+GN[o.from]+'» в «'+GN[o.to]+'» · '+dm(o.date)+(o.comment?' · '+esc(o.comment):'')+'</small></span><span class="am">'+fmt(o.amount)+'</span><button class="x" type="button" data-ivdel="'+esc(o.id)+'" aria-label="Удалить">×</button></div>'
    :'<div class="iv-row val"><span class="ic">≈</span><span class="tx"><b>Обновлена стоимость</b><small>'+GN[gOf(o)]+' · '+dm(o.date)+(o.comment?' · '+esc(o.comment):'')+'</small></span><span class="am">'+fmt(o.amount)+'</span><button class="x" type="button" data-ivdel="'+esc(o.id)+'" aria-label="Удалить">×</button></div>').join(''):'<div class="iv-empty">Пока нет записей. Нажмите «Обновить стоимость», чтобы внести текущую стоимость активов.</div>';
   fit();
  }
  /* modals */
  function show(id,on){$(id).hidden=!on}
  function status(id,msg){const e=$(id);e.textContent=msg||'';e.classList.toggle('show',!!msg)}
  function openAdd(g){
   const sel=$('investFrom');sel.innerHTML=accountOptions().map(a=>'<option value="'+esc(a[1])+'">'+esc(a[0])+' · '+fmt(accountBalance(a[1]))+'</option>').join('');
   sel.value=accountOptions().some(a=>a[1]==='investments')?'investments':sel.options[0].value;
   $('investGroup').value=(typeof g==='string'&&GN[g])?g:'trade';
   $('investAmount').value='';$('investComment').value='';$('investDate').value=iso();status('investStatus','');hint();show('investModal',true);setTimeout(()=>$('investAmount').focus(),50)}
  function hint(){const k=$('investFrom').value;$('investHint').textContent=k?'Доступно на счёте: '+fmt(accountBalance(k)):''}
  function saveAdd(){
   const amount=Number($('investAmount').value),key=$('investFrom').value,date=$('investDate').value,g=$('investGroup').value;
   if(!Number.isFinite(amount)||amount<=0)return status('investStatus','Укажи сумму больше нуля.');
   if(!date)return status('investStatus','Выбери дату.');
   if(accountBalance(key)+0.0001<amount)return status('investStatus','Недостаточно денег на счёте. Ни один счёт не может уйти в минус.');
   const acc=accountOptions().find(a=>a[1]===key),v=iv();
   setAccountBalance(key,accountBalance(key)-amount);setgv(g,gv(g)+amount);
   v.ops.push({id:'iv'+Date.now(),type:'contrib',group:g,date,amount,accountKey:key,accountName:acc?acc[0]:'',comment:$('investComment').value.trim(),valueAfter:gv(g),createdAt:new Date().toISOString()});
   persist();show('investModal',false);renderDashboard();render();showToast('Вложено: '+GN[g].toLowerCase())}
  let grp='trade';
  function openUpd(g){grp=GN[g]?g:'trade';$('investValueTitle').textContent=GN[grp]+' активы';$('investOpening').closest('.exp-f').style.display='';$('investValueAmount').value=gv(grp)||'';$('investOpening').value=costOf(grp)||'';$('investValueComment').value='';$('investValueDate').value=iso();status('investValueStatus','');show('investValueModal',true);setTimeout(()=>$('investValueAmount').focus(),50)}
  function saveUpd(){
   const val=Number($('investValueAmount').value),open=$('investOpening').value===''?null:Number($('investOpening').value),date=$('investValueDate').value;
   if(!Number.isFinite(val)||val<0||$('investValueAmount').value==='')return status('investValueStatus','Укажи текущую стоимость.');
   if(open!==null&&(!Number.isFinite(open)||open<0))return status('investValueStatus','Сумма вложений указана неверно.');
   if(!date)return status('investValueStatus','Выбери дату.');
   const v=iv();
   if(open!==null){const base=costOf(grp)-opn(grp);setopn(grp,Math.max(0,open-base))}
   setgv(grp,val);v.ops.push({id:'iv'+Date.now(),type:'value',group:grp,date,amount:val,comment:$('investValueComment').value.trim(),valueAfter:val,createdAt:new Date().toISOString()});
   persist();show('investValueModal',false);render();showToast('Стоимость обновлена')}
  function moveHint(){const f=$('investMoveFrom').value;$('investMoveHint').textContent='В разделе «'+GN[f]+'»: '+fmt(gv(f))}
  function openMove(){$('investMoveFrom').value='trade';$('investMoveTo').value='avail';$('investMoveAmount').value='';$('investMoveComment').value='';$('investMoveDate').value=iso();status('investMoveStatus','');moveHint();show('investMoveModal',true);setTimeout(()=>$('investMoveAmount').focus(),50)}
  function saveMove(){
   const amount=Number($('investMoveAmount').value),f=$('investMoveFrom').value,t=$('investMoveTo').value,date=$('investMoveDate').value;
   if(f===t)return status('investMoveStatus','Выбери разные разделы.');
   if(!Number.isFinite(amount)||amount<=0)return status('investMoveStatus','Укажи сумму больше нуля.');
   if(!date)return status('investMoveStatus','Выбери дату.');
   if(gv(f)+0.0001<amount)return status('investMoveStatus','В разделе «'+GN[f]+'» только '+fmt(gv(f))+'.');
   const v=iv(),c=costOf(f),val=gv(f),k=val>0&&c>0?Math.round(c*Math.min(1,amount/val)*100)/100:0;
   setgv(f,Math.max(0,val-amount));setgv(t,gv(t)+amount);
   v.ops.push({id:'iv'+Date.now(),type:'move',date,from:f,to:t,amount,cost:k,fromAfter:gv(f),toAfter:gv(t),comment:$('investMoveComment').value.trim(),createdAt:new Date().toISOString()});
   persist();show('investMoveModal',false);renderDashboard();render();showToast('Переведено: '+GN[f].toLowerCase()+' → '+GN[t].toLowerCase())}
  function shift(g,i,d){const v=iv();let k=i+1;for(;k<v.ops.length;k++){const x=v.ops[k];if(x.type==='value'&&gOf(x)===g)break;if(x.type==='contrib'&&gOf(x)===g)x.valueAfter=(Number(x.valueAfter)||0)+d;else if(x.type==='move'){if(x.from===g)x.fromAfter=(Number(x.fromAfter)||0)+d;else if(x.to===g)x.toAfter=(Number(x.toAfter)||0)+d}}if(k>=v.ops.length)setgv(g,Math.max(0,gv(g)+d))}
  function lastAfter(g){const v=iv();for(let k=v.ops.length-1;k>=0;k--){const x=v.ops[k];if(x.type==='move'){if(x.from===g)return Number(x.fromAfter)||0;if(x.to===g)return Number(x.toAfter)||0}else if(gOf(x)===g)return Number(x.valueAfter!==undefined?x.valueAfter:x.amount)||0}return 0}
  function del(id){
   const v=iv(),i=v.ops.findIndex(o=>String(o.id)===String(id));if(i<0)return;const o=v.ops[i];
   const msg=o.type==='contrib'?'Удалить пополнение? Деньги вернутся на счёт «'+(o.accountName||'')+'».':o.type==='move'?'Удалить перевод между разделами? Суммы вернутся обратно.':'Удалить запись об обновлении стоимости?';
   const go=()=>{
    if(o.type==='contrib'){
     if(o.accountKey&&accountOptions().some(a=>a[1]===o.accountKey))setAccountBalance(o.accountKey,accountBalance(o.accountKey)+o.amount);
     shift(gOf(o),i,-o.amount);v.ops.splice(i,1);
    }else if(o.type==='move'){shift(o.from,i,o.amount);shift(o.to,i,-o.amount);v.ops.splice(i,1)}
    else{v.ops.splice(i,1);const g=gOf(o);setgv(g,lastAfter(g))}
    persist();renderDashboard();render();showToast('Удалено')};
   if(window.confirm(msg))go();
  }
  document.addEventListener('click',e=>{
   const t=e.target;if(!t.closest)return;
   if(t.closest('#ivOpen')){showPage('invest');return}
   if(t.closest('#ivBack')){showPage('home');return}
   if(t.closest('#ivAddA')){openAdd('avail');return}
   if(t.closest('#ivAdd')){openAdd('trade');return}
   if(t.closest('#ivMove')){openMove();return}
   if(t.closest('#ivUpdL')){openUpd('locked');return}
   if(t.closest('#ivUpdA')){openUpd('avail');return}
   if(t.closest('#ivUpd')){openUpd('trade');return}
   if(t.id==='investClose'||t.id==='investCancel'||t.id==='investModal'){show('investModal',false);return}
   if(t.id==='investValueClose'||t.id==='investValueCancel'||t.id==='investValueModal'){show('investValueModal',false);return}
   if(t.id==='investMoveClose'||t.id==='investMoveCancel'||t.id==='investMoveModal'){show('investMoveModal',false);return}
   if(t.id==='investSave'){saveAdd();return}
   if(t.id==='investValueSave'){saveUpd();return}
   if(t.id==='investMoveSave'){saveMove();return}
   const d=t.closest('[data-ivdel]');if(d){del(d.dataset.ivdel);return}
   const m=t.closest('.am-btn[data-act="invest"]');if(m){setTimeout(()=>openAdd('trade'),0)}
  });
  document.addEventListener('change',e=>{if(e.target.id==='investFrom')hint();if(e.target.id==='investMoveFrom')moveHint();if(e.target.id==='ivDays'){iv().remindDays=Number(e.target.value)||0;persist();render()}});
 const sp=window.showPage;window.showPage=function(id){const r=sp.apply(this,arguments);if(id==='invest'){document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.page==='home'));$('headerSubtitle').textContent='';render()}return r};
 const rd=window.renderDashboard;window.renderDashboard=function(){const r=rd.apply(this,arguments);try{render()}catch(e){}return r};
 window.addEventListener('resize',fit);
 try{render()}catch(e){}
})();

(function(){
 let cur=-1;
 function el(){let m=document.getElementById('srcSheet');if(m)return m;m=document.createElement('div');m.id='srcSheet';m.hidden=true;m.innerHTML='<div class="sh"><small>ИСТОЧНИК ДОХОДА</small><input id="srcName" type="text" maxlength="30" autocomplete="off"><button type="button" class="save" id="srcSave">Сохранить</button><div class="row2"><button type="button" class="lnk" id="srcDel">Удалить</button></div></div>';document.body.appendChild(m);
  m.addEventListener('click',e=>{const t=e.target;if(t===m){m.hidden=true;return}
   if(t.id==='srcSave'){const list=state.incomeSources,old=list[cur],name=document.getElementById('srcName').value.trim();if(old==null||!name)return;
    if(list.some((x,i)=>i!==cur&&x.toLowerCase()===name.toLowerCase())){alert('Такой источник уже есть.');return}
    if(name!==old){list[cur]=name;(state.incomes||[]).forEach(r=>{if(r.source===old)r.source=name});(state.records||[]).forEach(r=>{if(r.source===old)r.source=name});persist();try{renderDashboard();renderHistory()}catch(_){}}
    m.hidden=true;renderIncomeSources();refreshIncomeSourceSelect();syncDistributionSources();showToast('Сохранено')}
   if(t.id==='srcDel'){m.hidden=true;removeIncomeSource(cur)}});
  return m}
 document.addEventListener('click',e=>{const r=e.target.closest&&e.target.closest('#incomeSourcesSettings .cat-row');if(!r)return;cur=Number(r.dataset.src);const m=el();document.getElementById('srcName').value=state.incomeSources[cur]||'';m.hidden=false});
 const inp=document.getElementById('newIncomeSource');if(inp)inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addIncomeSource()}});
 try{renderIncomeSources()}catch(e){}
})();

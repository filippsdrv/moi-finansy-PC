(function(){
 const sheet=$('incomeSheet'),modal=$('incomeModal'),seg=$('incomeModeSeg'),hint=$('incomeModeHint'),add=$('incomeModalAdd'),tagsInput=$('incomeModalTags');
 let mode='single',selected=[],pendingMode=null;
 const editing=()=>!!(editingIncomeId||editingDistributionId);
 const readTags=()=>String(tagsInput.value||'').split(',').map(t=>t.trim().replace(/^#/,'')).filter(Boolean);
 const syncTags=()=>{tagsInput.value=selected.join(', ')};
 function renderChips(){const list=[...new Set([...(state.incomeTags||[]),...selected])];$('incomeTagChoices').innerHTML=list.map(t=>'<button type="button" class="inc-chip'+(selected.includes(t)?' on':'')+'" data-t="'+escapeHtml(t)+'">#'+escapeHtml(t)+'</button>').join('');$('incomeTagChoices').querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const t=b.dataset.t;selected=selected.includes(t)?selected.filter(x=>x!==t):[...selected,t];syncTags();renderChips()})}
 function setMode(m){mode=m;const dist=m==='dist';sheet.classList.toggle('mode-dist',dist);$('incomeModeSingle').classList.toggle('active',!dist);$('incomeModeDist').classList.toggle('active',dist);$('incomeModeSingle').setAttribute('aria-selected',String(!dist));$('incomeModeDist').setAttribute('aria-selected',String(dist));add.textContent=dist?'Далее →':'Добавить';hint.textContent=dist?'Сумма разделится по правилам финансового режима. На следующем шаге увидишь расчёт и подтвердишь.':'Деньги целиком зачислятся на выбранный счёт без распределения по правилам.'}
 function onShow(){const edit=editing();seg.hidden=edit;hint.hidden=edit;if(edit){mode='single';sheet.classList.remove('mode-dist')}else setMode(pendingMode||'single');pendingMode=null;selected=readTags();syncTags();renderChips();$('incomeTagAdd').hidden=true}
 new MutationObserver(()=>{if(!modal.hidden)onShow()}).observe(modal,{attributes:true,attributeFilter:['hidden']});
 $('incomeModeSingle').onclick=()=>setMode('single');
 $('incomeModeDist').onclick=()=>setMode('dist');
 $('incomeTagPlus').onclick=()=>{$('incomeTagAdd').hidden=!$('incomeTagAdd').hidden;if(!$('incomeTagAdd').hidden)$('incomeNewTag').focus()};
 const addTag=()=>{const raw=$('incomeNewTag').value.trim().replace(/^#/,'');if(!raw)return;state.incomeTags=state.incomeTags||[];const tag=state.incomeTags.find(x=>x.toLocaleLowerCase()===raw.toLocaleLowerCase())||raw;if(!state.incomeTags.includes(tag))state.incomeTags.push(tag);if(!selected.includes(tag))selected.push(tag);$('incomeNewTag').value='';$('incomeTagAdd').hidden=true;persist();syncTags();renderChips()};
 $('incomeTagOk').onclick=addTag;
 $('incomeNewTag').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addTag()}});
 window.resetIncomeModalMode=function(){pendingMode=null;mode='single';setMode('single')};
 window.openIncomePlanModal=function(data){
  const d=data||{},tags=Array.isArray(d.tags)?d.tags.slice():[];
  openIncomeModal();
  pendingMode='dist';
  if(d.amount!=null)$('incomeModalAmount').value=String(d.amount);
  if(d.date)$('incomeModalDate').value=d.date;
  refreshIncomeSourceSelect(d.source||'');
  if(d.source)$('incomeModalSource').value=d.source;
  $('incomeModalComment').value=d.comment||'';
  selected=tags.slice();
  syncTags();
  renderChips();
  setMode('dist');
  $('incomeModalStatus').classList.remove('show');
  $('incomeModal').hidden=false;
 };
 add.onclick=()=>{
  if(mode==='dist'&&!editing()){
   const amount=Number($('incomeModalAmount').value);
   if(!Number.isFinite(amount)||amount<=0||!$('incomeModalDate').value){$('incomeModalStatus').textContent='Укажи сумму больше нуля и дату.';$('incomeModalStatus').classList.add('show');return}
   const tags=[...selected];distributeIncomeModal();selectedPlanTags=tags;renderPlanTags();previewPlan();
  }else saveIncomeModal();
 };
 /* plan page is reached only from the income form now */
 $('planHome').onclick=()=>showPage('home');
 const origShowPage=window.showPage;
 window.showPage=function(id){const r=origShowPage.apply(this,arguments);if(id==='distribution')document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.page==='home'));return r};
})();

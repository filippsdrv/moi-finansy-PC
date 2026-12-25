(function(){
 const sheet=$('incomeSheet'),modal=$('incomeModal'),seg=$('incomeModeSeg'),hint=$('incomeModeHint'),add=$('incomeModalAdd'),tagsInput=$('incomeModalTags');
 const accountField=sheet?sheet.querySelector('.inc-account'):null;
 const HINT_SINGLE='Деньги целиком зачислятся на выбранный счёт без распределения по правилам.';
 const HINT_DIST='Сумма разделится по правилам финансового режима. На следующем шаге увидишь расчёт и подтвердишь.';
 const HINT_NOACC='Бонус к смене не зачисляется на счёт и не меняет остатки — он учитывается в выплате смены.';
 let mode='single',selected=[],pendingMode=null;
 const editing=()=>!!(editingIncomeId||editingDistributionId);
 const noAccountMode=()=>!!window.__incomeNoAccount;
 const readTags=()=>String(tagsInput.value||'').split(',').map(t=>t.trim().replace(/^#/,'')).filter(Boolean);
 const syncTags=()=>{tagsInput.value=selected.join(', ')};
 function renderChips(){const list=[...new Set([...(state.incomeTags||[]),...selected])];$('incomeTagChoices').innerHTML=list.map(t=>'<button type="button" class="inc-chip'+(selected.includes(t)?' on':'')+'" data-t="'+escapeHtml(t)+'">#'+escapeHtml(t)+'</button>').join('');$('incomeTagChoices').querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const t=b.dataset.t;selected=selected.includes(t)?selected.filter(x=>x!==t):[...selected,t];syncTags();renderChips()})}
 function setMode(m){mode=m;const dist=m==='dist'&&!editing()&&!noAccountMode();sheet.classList.toggle('mode-dist',dist);$('incomeModeSingle').classList.toggle('active',!dist);$('incomeModeDist').classList.toggle('active',dist);$('incomeModeSingle').setAttribute('aria-selected',String(!dist));$('incomeModeDist').setAttribute('aria-selected',String(dist));add.textContent=editing()?'Сохранить изменения':(dist?'Далее →':'Добавить');hint.textContent=noAccountMode()?HINT_NOACC:(dist?HINT_DIST:HINT_SINGLE)}
 function applyIncomeModeUi(){const na=noAccountMode(),edit=editing();sheet.classList.toggle('mode-noaccount',na);if(accountField)accountField.hidden=na;seg.hidden=edit||na;hint.hidden=na?false:edit;if(na){$('incomeModeSingle').classList.add('active');$('incomeModeDist').classList.remove('active');$('incomeModeSingle').setAttribute('aria-selected','true');$('incomeModeDist').setAttribute('aria-selected','false');sheet.classList.remove('mode-dist');add.textContent=edit?'Сохранить изменения':'Добавить';hint.textContent=HINT_NOACC}else if(edit){add.textContent='Сохранить изменения'}else{add.textContent=mode==='dist'?'Далее →':'Добавить';hint.textContent=mode==='dist'?HINT_DIST:HINT_SINGLE}}
 function onShow(){const edit=editing(),na=noAccountMode();if(edit||na){mode='single';sheet.classList.remove('mode-dist');pendingMode=null}else setMode(pendingMode||'single');pendingMode=null;applyIncomeModeUi();selected=readTags();syncTags();renderChips();$('incomeTagAdd').hidden=true}
 new MutationObserver(()=>{if(!modal.hidden)onShow()}).observe(modal,{attributes:true,attributeFilter:['hidden']});
 $('incomeModeSingle').onclick=()=>setMode('single');
 $('incomeModeDist').onclick=()=>setMode('dist');
 $('incomeTagPlus').onclick=()=>{$('incomeTagAdd').hidden=!$('incomeTagAdd').hidden;if(!$('incomeTagAdd').hidden)$('incomeNewTag').focus()};
 const addTag=()=>{const raw=$('incomeNewTag').value.trim().replace(/^#/,'');if(!raw)return;state.incomeTags=state.incomeTags||[];const tag=state.incomeTags.find(x=>x.toLocaleLowerCase()===raw.toLocaleLowerCase())||raw;if(!state.incomeTags.includes(tag))state.incomeTags.push(tag);if(!selected.includes(tag))selected.push(tag);$('incomeNewTag').value='';$('incomeTagAdd').hidden=true;persist();syncTags();renderChips()};
 $('incomeTagOk').onclick=addTag;
 $('incomeNewTag').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addTag()}});
 window.setIncomeNoAccount=function(on){window.__incomeNoAccount=!!on;if(on){mode='single';pendingMode=null;sheet.classList.remove('mode-dist')}setMode(mode);applyIncomeModeUi()};
 window.resetIncomeModalMode=function(){pendingMode=null;mode='single';setMode('single');applyIncomeModeUi()};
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

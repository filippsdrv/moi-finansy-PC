(function(){
 const $=id=>document.getElementById(id),esc=x=>String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
 const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8 7.5h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01"/></svg>';
 /* ---------- вычисление ---------- */
 function evalExpr(s){
  s=String(s).replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/,/g,'.').replace(/\s+/g,'');
  s=s.replace(/[+\-*/.]+$/,'');if(!s)return null;
  const t=s.match(/\d+\.?\d*|\.\d+|[+\-*/]/g);if(!t||t.join('')!==s)return null;
  const out=[],ops=[],pr={'+':1,'-':1,'*':2,'/':2};let prev=null;
  for(const x of t){
   if(/^[\d.]/.test(x)){out.push(parseFloat(x));prev='n'}
   else{if(prev!=='n'){if(x==='-'){out.push(0)}else return null}
    while(ops.length&&pr[ops[ops.length-1]]>=pr[x])out.push(ops.pop());ops.push(x);prev='o'}}
  while(ops.length)out.push(ops.pop());
  const st=[];for(const x of out){if(typeof x==='number')st.push(x);else{const b=st.pop(),a=st.pop();if(a==null||b==null)return null;st.push(x==='+'?a+b:x==='-'?a-b:x==='*'?a*b:b===0?NaN:a/b)}}
  const r=st.pop();return Number.isFinite(r)?Math.round(r*100)/100:null}
 window.__evalExpr=evalExpr;
 /* ---------- окно калькулятора ---------- */
 let target=null,ex='';
 function build(){let m=$('calcSheet');if(m)return m;m=document.createElement('div');m.id='calcSheet';m.hidden=true;
  const keys=['C','⌫','÷','×','7','8','9','−','4','5','6','+','1','2','3','=','0',',','OK'];
  m.innerHTML='<div class="sh"><div class="scr"><div class="ex" id="calcEx"></div><div class="rs" id="calcRs">0</div></div><div class="pad">'
   +keys.map(k=>k==='OK'?'<button type="button" class="ok" data-k="OK">Подставить сумму</button>':'<button type="button" class="'+(k==='C'||k==='⌫'?'fn':'÷×−+='.includes(k)?'op':'')+'" data-k="'+k+'">'+k+'</button>').join('')+'</div></div>';
  document.body.appendChild(m);
  m.addEventListener('click',e=>{if(e.target===m){m.hidden=true;return}const b=e.target.closest('[data-k]');if(!b)return;press(b.dataset.k)});
  return m}
 function paint(){const r=evalExpr(ex);$('calcEx').textContent=ex||'';$('calcRs').textContent=r==null?(ex?'…':'0'):r.toLocaleString('ru-RU')}
 function press(k){
  if(k==='C')ex='';
  else if(k==='⌫')ex=ex.slice(0,-1);
  else if(k==='='){const r=evalExpr(ex);if(r!=null)ex=String(r).replace('.',',')}
  else if(k==='OK'){const r=evalExpr(ex);if(r==null||r<=0){return}if(target){target.value=String(r);target.dispatchEvent(new Event('input',{bubbles:true}));target.dispatchEvent(new Event('change',{bubbles:true}))}$('calcSheet').hidden=true;return}
  else if('+−×÷'.includes(k)){if(!ex)return;if(/[+−×÷]$/.test(ex))ex=ex.slice(0,-1)+k;else ex+=k}
  else if(k===','){const last=ex.split(/[+−×÷]/).pop();if(last.includes(','))return;ex+=last===''?'0,':','}
  else{ex+=k}
  if(ex.length>40)ex=ex.slice(0,40);paint()}
 function openCalc(input){target=input;const v=Number(input.value);ex=v>0?String(v).replace('.',','):'';build().hidden=false;paint()}
 ['expenseAmount','incomeModalAmount','transferAmount'].forEach(id=>{const inp=$(id);if(!inp||!inp.parentElement)return;const b=document.createElement('button');b.type='button';b.className='exp-calc';b.setAttribute('aria-label','Калькулятор');b.innerHTML=ICON;b.addEventListener('click',()=>openCalc(inp));inp.parentElement.appendChild(b)});
 /* ---------- разделение чека ---------- */
 const form=()=>$('expenseModal');
 let on=false;
 const catOpts=()=>$('expenseCategory').innerHTML;
 function subsOf(id){const c=(state.expenseCategories||[]).find(x=>x.id===id);return (c&&c.subs)||[]}
 function rowHtml(){return '<div class="rw"><select class="cat">'+catOpts()+'</select><input class="am" type="number" inputmode="decimal" placeholder="сумма"><button type="button" class="rm" aria-label="Убрать">×</button><select class="sub" hidden></select></div>'}
 function ensureUi(){let btn=$('expSplitBtn');if(btn)return;const amt=$('expenseAmount').parentElement;
  btn=document.createElement('button');btn.type='button';btn.id='expSplitBtn';btn.className='exp-splitbtn';btn.textContent='Разделить чек по категориям';
  const box=document.createElement('div');box.id='expSplit';box.hidden=true;box.innerHTML='<div id="spRows"></div><div class="ft"><button type="button" id="spAdd">+ ещё категория</button><span>Осталось: <span class="left" id="spLeft">0 ₽</span></span></div>';
  amt.after(btn);btn.after(box);
  btn.addEventListener('click',()=>setSplit(!on));
  box.addEventListener('click',e=>{if(e.target.id==='spAdd'){addRow();return}const rm=e.target.closest('.rm');if(rm){const rows=box.querySelectorAll('.rw');if(rows.length>2){rm.parentElement.remove();calcLeft()}}});
  box.addEventListener('input',calcLeft);
  box.addEventListener('change',e=>{if(e.target.classList.contains('cat')){const rw=e.target.parentElement,sub=rw.querySelector('.sub'),subs=subsOf(e.target.value);sub.hidden=!subs.length;sub.innerHTML='<option value="">Без подкатегории</option>'+subs.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('')}calcLeft()});
  $('expenseAmount').addEventListener('input',calcLeft)}
 function addRow(){$('spRows').insertAdjacentHTML('beforeend',rowHtml());const rw=$('spRows').lastElementChild;rw.querySelector('.cat').dispatchEvent(new Event('change',{bubbles:true}))}
 function setSplit(v){on=v;ensureUi();$('expSplit').hidden=!v;$('expSplitBtn').textContent=v?'Не делить, одна категория':'Разделить чек по категориям';
  const cf=$('expenseCategory').closest('.exp-f');if(cf)cf.style.display=v?'none':'';
  if(v){$('expenseSubWrap').style.display='none';$('spRows').innerHTML='';addRow();addRow();const first=$('spRows').querySelector('.cat'),cur=$('expenseCategory').value;if(cur){first.value=cur;first.dispatchEvent(new Event('change',{bubbles:true}))}}
  else{$('expenseSubWrap').style.display=''}
  calcLeft()}
 function parts(){return [...$('spRows').querySelectorAll('.rw')].map(rw=>({cat:rw.querySelector('.cat').value,sub:rw.querySelector('.sub').value,raw:rw.querySelector('.am').value.trim(),el:rw}))}
 function calcLeft(){if(!on||!$('spLeft'))return;const total=Number($('expenseAmount').value)||0,ps=parts();let sum=0,blank=0;ps.forEach(p=>{const v=Number(p.raw);if(p.raw===''||!(v>0))blank++;else sum+=v});
  const left=Math.round((total-sum)*100)/100;ps.forEach(p=>{p.el.querySelector('.am').placeholder=blank===1&&left>0&&(p.raw===''||!(Number(p.raw)>0))?String(left):'сумма'});
  const L=$('spLeft');if(!total&&blank){L.textContent='укажи общую сумму';L.className='left bad';return}
  const ok=blank===1?left>0:Math.abs(left)<0.005;L.textContent=(blank===1&&left>0?0:left).toLocaleString('ru-RU')+' ₽';L.className='left'+(ok?'':' bad')}
 const orig=window.saveExpense;
 window.saveExpense=function(){
  if(!on||(form()&&$('expenseDelete')&&!$('expenseDelete').hidden))return orig();
  const status=$('expenseStatus'),fail=m=>{status.textContent=m;status.classList.add('show')};
  const ps=parts(),key=$('expenseAccount').value;let total=Number($('expenseAmount').value)||0;
  const blank=ps.filter(p=>p.raw===''||!(Number(p.raw)>0));
  if(blank.length>1)return fail('Укажи сумму для каждой категории.');
  const filled=ps.filter(p=>!blank.includes(p)).reduce((a,p)=>a+Number(p.raw),0);
  if(!total&&!blank.length){total=Math.round(filled*100)/100;$('expenseAmount').value=total}
  if(!(total>0))return fail('Введи общую сумму чека.');
  if(blank.length===1){const rest=Math.round((total-filled)*100)/100;if(!(rest>0))return fail('Суммы категорий уже больше общей суммы.');blank[0].raw=String(rest)}
  const sum=ps.reduce((a,p)=>a+Number(p.raw),0);if(Math.abs(sum-total)>0.005)return fail('Сумма категорий ('+sum+') не равна сумме чека ('+total+').');
  if(ps.some(p=>!p.cat))return fail('Выбери категорию в каждой строке.');
  const base=virtualBalanceBeforeExpense(key,null);if(total>base+0.0001)return fail('На выбранном счёте не хватает '+fmt(Math.round((total-base)*100)/100)+'. Для разделённого чека выбери счёт, где хватает денег, или сначала сделай перевод.');
  const keep={cat:$('expenseCategory').value,amt:$('expenseAmount').value},sid='rcp_'+Date.now(),before=(state.expenses||[]).length;
  for(let i=0;i<ps.length;i++){const p=ps[i],n0=state.expenses.length;
   $('expenseCategory').value=p.cat;window.fillExpenseSubs(p.sub);$('expenseAmount').value=p.raw;
   orig();
   if(state.expenses.length===n0+1){const e=state.expenses[state.expenses.length-1];e.receiptId=sid;e.receiptParts=ps.length}
   else{$('expenseCategory').value=keep.cat;$('expenseAmount').value=keep.amt;if(state.expenses.length>before){persist();if(typeof showToast==='function')showToast('Сохранена только часть чека ('+(state.expenses.length-before)+' из '+ps.length+')')}return}}
  persist();on=false;if(typeof showToast==='function')showToast('Чек разделён на '+ps.length+' расхода')};
 const oOpen=window.openExpenseModal;
 window.openExpenseModal=function(){const r=oOpen.apply(this,arguments);ensureUi();setSplit(false);$('expSplitBtn').hidden=false;return r};
 const oEdit=window.editExpense;
 if(oEdit)window.editExpense=function(){const r=oEdit.apply(this,arguments);ensureUi();setSplit(false);$('expSplitBtn').hidden=true;return r};
 ensureUi();
})();

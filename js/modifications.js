(function(){
 const $=id=>document.getElementById(id),pad2=n=>String(n).padStart(2,'0');
 const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
 const ymd=d=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
 const rid=()=>'r_'+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);
 /* ========== быстрый ввод в форме расхода ========== */
 function quick(){
  let q=$('expQuick');const grid=document.querySelector('#expenseModal .exp-grid');if(!grid)return;
  if(!q){q=document.createElement('div');q.id='expQuick';grid.insertAdjacentElement('beforebegin',q);
   q.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
    if(d.cat){$('expenseCategory').value=d.cat;if(window.fillExpenseSubs)window.fillExpenseSubs(d.sub||'')}
    if(d.acc&&[...$('expenseAccount').options].some(o=>o.value===d.acc))$('expenseAccount').value=d.acc;
    if(d.amt)$('expenseAmount').value=d.amt;
    if(!d.amt)try{$('expenseAmount').focus()}catch(x){}})}
  const cats=state.expenseCategories||[],act=c=>cats.find(x=>x.id===c&&x.active!==false);
  const list=(state.expenses||[]).filter(e=>act(e.categoryId)).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  const seen=new Set(),rep=[];
  for(const e of list){const k=[e.categoryId,e.subId||'',e.amount].join('|');if(seen.has(k))continue;seen.add(k);rep.push(e);if(rep.length>=3)break}
  const since=ymd(new Date(Date.now()-90*864e5)),cnt={};
  list.forEach(e=>{if(String(e.date)>=since)cnt[e.categoryId]=(cnt[e.categoryId]||0)+1});
  const top=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).slice(0,4);
  let h='';
  rep.forEach(e=>{h+='<button type="button" class="rp" data-cat="'+esc(e.categoryId)+'" data-sub="'+esc(e.subId||'')+'" data-acc="'+esc(e.accountKey||'')+'" data-amt="'+e.amount+'">↻ '+esc(e.subName||e.categoryName)+' · '+fmt(e.amount)+'</button>'});
  top.forEach(id=>{h+='<button type="button" data-cat="'+esc(id)+'">'+esc(act(id).name)+'</button>'});
  q.innerHTML=h;q.hidden=!h}
 const oOpen=window.openExpenseModal;window.openExpenseModal=function(){const r=oOpen.apply(this,arguments);try{quick()}catch(e){}return r};
 const oEdit=window.editExpense;window.editExpense=function(){const r=oEdit.apply(this,arguments);const q=$('expQuick');if(q)q.hidden=true;return r};

 /* ========== повторяющиеся платежи ========== */
 const recs=()=>{state.recurring=state.recurring||[];return state.recurring};
 const DOW=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
 function pkey(r,d){if(r.freq==='weekly'){const t=new Date(d.getFullYear(),d.getMonth(),d.getDate());t.setDate(t.getDate()-((t.getDay()+6)%7));return ymd(t)}return d.getFullYear()+'-'+pad2(d.getMonth()+1)}
 function isDue(r,d){if(r.active===false)return false;if(r.lastKey===pkey(r,d))return false;
  if(r.freq==='weekly')return ((d.getDay()+6)%7)>=Number(r.day||0);
  const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();return d.getDate()>=Math.min(Number(r.day)||1,last)}
 const dueList=()=>{const d=new Date();return recs().filter(r=>isDue(r,d))};
 const when=r=>r.freq==='weekly'?'по '+DOW[Number(r.day)||0].toLowerCase()+'.':(r.day||1)+' числа';
 function renderRec(){const el=$('recList');if(!el)return;const a=recs();
  el.innerHTML=a.map(r=>'<button type="button" class="cat-row'+(r.active===false?' off':'')+'" data-id="'+r.id+'"><b>'+esc(r.name)+'</b><span>'+fmt(r.amount)+' · '+when(r)+(r.active===false?' · пауза':'')+'</span><i aria-hidden="true">›</i></button>').join('')}
 function sheet(id,html){let m=$(id);if(!m){m=document.createElement('div');m.id=id;m.className='mSheet';m.hidden=true;document.body.appendChild(m);m.addEventListener('click',e=>{if(e.target===m)m.hidden=true})}m.innerHTML='<div class="sh">'+html+'</div>';return m}
 function editRec(id){
  const r=id?recs().find(x=>x.id===id):null,cats=(state.expenseCategories||[]).filter(c=>c.active!==false),accs=(typeof accountOptions==='function'?accountOptions():[]);
  const m=sheet('recSheet','<h3>'+(r?'Платёж':'Новый платёж')+'</h3><small class="k">НАЗВАНИЕ</small><input id="rcName" maxlength="40" autocomplete="off" placeholder="Например, Аренда"><div class="g2"><div><small class="k">СУММА</small><input id="rcAmt" type="number" inputmode="decimal" min="0" placeholder="0"></div><div><small class="k">ПЕРИОД</small><select id="rcFreq"><option value="monthly">Каждый месяц</option><option value="weekly">Каждую неделю</option></select></div></div><div class="g2"><div><small class="k">КАТЕГОРИЯ</small><select id="rcCat">'+cats.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select></div><div><small class="k" id="rcDayL">ЧИСЛО МЕСЯЦА</small><input id="rcDay" type="number" min="1" max="31" inputmode="numeric"><select id="rcDow" hidden>'+DOW.map((d,i)=>'<option value="'+i+'">'+d+'</option>').join('')+'</select></div></div><div id="rcSubW"><small class="k">ПОДКАТЕГОРИЯ</small><select id="rcSub"></select></div><small class="k">СО СЧЁТА</small><select id="rcAcc">'+accs.map(a=>'<option value="'+esc(a[1])+'">'+esc(a[0])+'</option>').join('')+'</select><button type="button" class="save" id="rcSave">Сохранить</button><div class="row2"><button type="button" class="lnk" id="rcPause">'+(r&&r.active===false?'Возобновить':'Пауза')+'</button>'+(r?'<button type="button" class="lnk del" id="rcDel">Удалить</button>':'<span></span>')+'</div>');
  const fillSub=sel=>{const c=cats.find(x=>x.id===$('rcCat').value),s=(c&&c.subs)||[];$('rcSubW').hidden=!s.length;$('rcSub').innerHTML='<option value="">Без подкатегории</option>'+s.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('');$('rcSub').value=sel||''};
  const freq=()=>{const w=$('rcFreq').value==='weekly';$('rcDay').hidden=w;$('rcDow').hidden=!w;$('rcDayL').textContent=w?'ДЕНЬ НЕДЕЛИ':'ЧИСЛО МЕСЯЦА'};
  $('rcCat').onchange=()=>fillSub('');$('rcFreq').onchange=freq;
  if(r){$('rcName').value=r.name;$('rcAmt').value=r.amount;$('rcFreq').value=r.freq||'monthly';if(cats.some(c=>c.id===r.categoryId))$('rcCat').value=r.categoryId;if([...$('rcAcc').options].some(o=>o.value===r.accountKey))$('rcAcc').value=r.accountKey;$('rcDay').value=r.freq==='weekly'?'':r.day;$('rcDow').value=r.freq==='weekly'?r.day:0}else{$('rcDay').value=Math.min(28,new Date().getDate())}
  fillSub(r&&r.subId);freq();m.hidden=false;
  $('rcSave').onclick=()=>{const name=$('rcName').value.trim(),amt=Number($('rcAmt').value),w=$('rcFreq').value==='weekly',day=w?Number($('rcDow').value):Math.max(1,Math.min(31,Number($('rcDay').value)||1));
   if(!name||!(amt>0)){alert('Укажите название и сумму.');return}
   if(!$('rcCat').value){alert('Сначала создайте категорию расходов.');return}
   const o=r||{id:rid(),active:true,lastKey:''};Object.assign(o,{name,amount:amt,freq:w?'weekly':'monthly',day,categoryId:$('rcCat').value,subId:$('rcSub').value||'',accountKey:$('rcAcc').value});
   if(!r){recs().push(o);const d=new Date();if(isDue(o,d)&&!(w?((d.getDay()+6)%7)===day:d.getDate()===day))o.lastKey=pkey(o,d)}
   persist();m.hidden=true;renderRec();checkDue()};
  $('rcPause').onclick=()=>{if(!r){m.hidden=true;return}r.active=r.active===false;persist();m.hidden=true;renderRec();checkDue()};
  if(r)$('rcDel').onclick=()=>{if(!confirm('Удалить платёж «'+r.name+'»? Уже внесённые расходы останутся.'))return;state.recurring=recs().filter(x=>x.id!==r.id);persist();m.hidden=true;renderRec();checkDue()}}
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#recList .cat-row');if(b){editRec(b.dataset.id);return}if(e.target.closest&&e.target.closest('#recAdd'))editRec(null)});
 function payNow(r){
  const m=$('dueSheet');if(m)m.hidden=true;window.openExpenseModal();
  const c=(state.expenseCategories||[]).find(x=>x.id===r.categoryId&&x.active!==false);
  if(c){$('expenseCategory').value=c.id;if(window.fillExpenseSubs)window.fillExpenseSubs(r.subId)}
  if([...$('expenseAccount').options].some(o=>o.value===r.accountKey))$('expenseAccount').value=r.accountKey;
  $('expenseAmount').value=r.amount;$('expenseComment').value=r.name;const n=(state.expenses||[]).length,key=pkey(r,new Date()),q=$('expQuick');if(q)q.hidden=true;
  const t=setInterval(()=>{if($('expenseModal').hidden){clearInterval(t);if((state.expenses||[]).length>n){r.lastKey=key;persist();renderRec();checkDue()}}},400)}
 function openDue(){const l=dueList();if(!l.length)return;
  const m=sheet('dueSheet','<h3>Пора внести</h3>'+l.map(r=>'<div class="due" data-id="'+r.id+'"><b>'+esc(r.name)+'<span>'+fmt(r.amount)+' · '+when(r)+'</span></b><button type="button" class="sk">Пропустить</button><button type="button" class="ok">Внести</button></div>').join(''));
  m.hidden=false;m.querySelector('.sh').addEventListener('click',e=>{const row=e.target.closest('.due');if(!row)return;const r=recs().find(x=>x.id===row.dataset.id);if(!r)return;
   if(e.target.classList.contains('ok'))payNow(r);else if(e.target.classList.contains('sk')){r.lastKey=pkey(r,new Date());persist();m.hidden=true;checkDue();if(dueList().length)openDue()}})}
 function checkDue(){const home=$('home');if(!home)return;let b=$('recBanner');if(!b){b=document.createElement('div');b.id='recBanner';b.className='rec-banner';b.hidden=true;b.innerHTML='<div><b></b><small></small></div><i aria-hidden="true">›</i>';if(home.firstElementChild)home.firstElementChild.after(b);else home.appendChild(b);b.style.marginTop='12px';b.addEventListener('click',openDue)}
  const l=dueList();b.hidden=!l.length;if(l.length){b.querySelector('b').textContent='Пора внести: '+l[0].name+' '+fmt(l[0].amount);b.querySelector('small').textContent=l.length>1?'и ещё '+(l.length-1)+' · нажмите, чтобы внести':'Нажмите, чтобы внести или пропустить'}}
 window.__recCheck=checkDue;window.__recDue=dueList;
 renderRec();setTimeout(checkDue,600);setInterval(checkDue,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDue()});

 /* ========== Face ID и код ========== */
 const LK='moi-finansy-lock-v1';
 const lget=()=>{try{return JSON.parse(localStorage.getItem(LK)||'null')}catch(e){return null}};
 const lset=o=>{try{localStorage.setItem(LK,JSON.stringify(o))}catch(e){}};
 const lon=()=>{const l=lget();return !!(l&&l.on&&l.hash)};
 const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const unb64=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
 const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
 async function hash(pin,salt){const data=new TextEncoder().encode(salt+':'+pin);if(window.crypto&&crypto.subtle){return b64(await crypto.subtle.digest('SHA-256',data))}let h=2166136261;for(const c of data){h^=c;h=Math.imul(h,16777619)}return String(h>>>0)}
 async function faceCreate(){if(!window.PublicKeyCredential||!navigator.credentials)throw new Error('Face ID недоступен в этом браузере.');
  if(PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable&&!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()))throw new Error('На устройстве не настроен Face ID.');
  const c=await navigator.credentials.create({publicKey:{challenge:rnd(32),rp:{name:'Мои финансы'},user:{id:rnd(16),name:'owner',displayName:'Владелец'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'},timeout:60000,attestation:'none'}});
  return b64(c.rawId)}
 async function faceCheck(id){await navigator.credentials.get({publicKey:{challenge:rnd(32),allowCredentials:[{type:'public-key',id:unb64(id),transports:['internal']}],userVerification:'required',timeout:60000}})}
 /* клавиатура: askPin(заголовок,{verify,face,cancel}) -> код | true (Face ID) | null */
 function askPin(title,o){o=o||{};return new Promise(resolve=>{
  let scr=$('lockScr');if(!scr){scr=document.createElement('div');scr.id='lockScr';document.body.appendChild(scr)}
  let buf='',busy=false,fails=0,until=0;
  scr.hidden=false;
  scr.innerHTML='<div class="lg">₽</div><h2>'+esc(title)+'</h2><div class="dots" id="lkD"><i></i><i></i><i></i><i></i></div><div class="msg" id="lkM"></div><div class="kp">'+[1,2,3,4,5,6,7,8,9].map(n=>'<button type="button" data-k="'+n+'">'+n+'</button>').join('')+(o.face?'<button type="button" class="f" data-k="face">Face ID</button>':'<button type="button" class="e"></button>')+'<button type="button" data-k="0">0</button><button type="button" data-k="del">⌫</button></div>'+(o.cancel?'<button type="button" class="lk" data-k="cancel">Отмена</button>':'')+(o.forgot?'<button type="button" class="lk" data-k="forgot">Забыли код?</button>':'');
  const dots=()=>scr.querySelectorAll('#lkD i').forEach((d,i)=>d.classList.toggle('on',i<buf.length));
  const msg=t=>{const m=scr.querySelector('#lkM');if(m)m.textContent=t||''};
  const done=v=>{scr.hidden=true;scr.innerHTML='';resolve(v)};
  async function face(){try{await o.face();done(true)}catch(e){msg('Не удалось распознать. Введите код.')}}
  async function full(){busy=true;const pin=buf;if(!o.verify){done(pin);return}
   if(Date.now()<until){busy=false;buf='';dots();msg('Подождите немного…');return}
   const ok=await o.verify(pin);if(ok){done(pin);return}
   fails++;buf='';dots();const d=scr.querySelector('#lkD');d.classList.remove('shake');void d.offsetWidth;d.classList.add('shake');msg('Неверный код');if(fails>=5){until=Date.now()+30000;fails=0;msg('Слишком много попыток. Подождите 30 секунд.')}busy=false}
  scr.onclick=e=>{const b=e.target.closest('[data-k]');if(!b||busy)return;const k=b.dataset.k;
   if(k==='del'){buf=buf.slice(0,-1);dots()}else if(k==='cancel')done(null);else if(k==='face')face();
   else if(k==='forgot'){if(confirm('Код нельзя восстановить. Можно сбросить защиту, но данные приложения на этом телефоне будут стёрты. Потом их можно вернуть из резервной копии (Настройки → Восстановление из копии). Сбросить?')&&confirm('Точно стереть данные на этом телефоне?')){try{localStorage.removeItem(LK);localStorage.removeItem(STORE)}catch(x){}location.reload()}}
   else if(buf.length<4){buf+=k;dots();msg('');if(buf.length===4)full()}};
  if(o.face&&o.auto)setTimeout(face,350)})}
 let unlocking=false,hiddenAt=0;
 async function unlock(){if(unlocking||!lon())return;unlocking=true;document.documentElement.classList.add('locked');const l=lget();
  await askPin('Введите код',{face:l.cred?()=>faceCheck(l.cred):null,auto:!!l.cred,forgot:true,verify:async p=>(await hash(p,l.salt))===l.hash});
  document.documentElement.classList.remove('locked');unlocking=false;hiddenAt=0}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){hiddenAt=Date.now()}else if(lon()&&hiddenAt){const l=lget(),s=Number(l.after);if(Date.now()-hiddenAt>=(isNaN(s)?60:s)*1000)unlock();else hiddenAt=0}});
 if(lon())unlock();else document.documentElement.classList.remove('locked');
 /* настройки */
 function renderSec(){const el=$('secBox');if(!el)return;const l=lget();
  if(!lon()){el.innerHTML='<button type="button" class="cat-row" data-s="on"><b>Включить защиту входа</b><span>Код и Face ID</span><i aria-hidden="true">›</i></button>';return}
  const af=Number(l.after);
  el.innerHTML='<button type="button" class="cat-row" data-s="pin"><b>Изменить код</b><span></span><i aria-hidden="true">›</i></button><button type="button" class="cat-row" data-s="face"><b>Face ID</b><span>'+(l.cred?'включён':'выключен')+'</span><i aria-hidden="true">›</i></button><label class="cat-row"><b>Блокировать</b><select id="secAfter"><option value="0">сразу</option><option value="60">через 1 мин</option><option value="300">через 5 мин</option></select></label><button type="button" class="cat-row danger" data-s="off"><b>Отключить защиту</b><span></span><i aria-hidden="true">›</i></button>';
  const s=$('secAfter');s.value=String(isNaN(af)?60:af);s.onchange=()=>{const x=lget();x.after=Number(s.value);lset(x)}}
 async function setPin(){const a=await askPin('Придумайте код',{cancel:true});if(a===null||a===true)return false;
  const b=await askPin('Повторите код',{cancel:true});if(b===null||b===true)return false;
  if(a!==b){alert('Коды не совпали. Попробуйте ещё раз.');return false}
  const salt=b64(rnd(12)),old=lget()||{};lset({on:true,salt,hash:await hash(a,salt),cred:old.cred||'',after:isNaN(Number(old.after))||old.after===undefined?60:old.after});return true}
 async function enableFace(){try{const id=await faceCreate();const l=lget();l.cred=id;lset(l);alert('Face ID включён.')}catch(e){alert((e&&e.message)||'Не удалось включить Face ID.')}}
 document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('#secBox [data-s]');if(!b)return;const k=b.dataset.s;
  if(k==='on'){if(await setPin()){renderSec();if(confirm('Включить вход по Face ID? Код останется запасным.')){await enableFace();renderSec()}}}
  else if(k==='pin'){const l=lget();const ok=await askPin('Текущий код',{cancel:true,verify:async p=>(await hash(p,l.salt))===l.hash});if(ok===null)return;if(await setPin())alert('Код изменён.');renderSec()}
  else if(k==='face'){const l=lget();if(l.cred){if(confirm('Отключить Face ID? Вход останется по коду.')){l.cred='';lset(l);renderSec()}}else{await enableFace();renderSec()}}
  else if(k==='off'){const l=lget();const ok=await askPin('Введите код',{cancel:true,verify:async p=>(await hash(p,l.salt))===l.hash});if(ok===null)return;localStorage.removeItem(LK);renderSec();alert('Защита отключена.')}});
 renderSec();
 window.__lock={on:lon,unlock,renderSec};

 /* ========== восстановление ========== */
 const gId=()=>String((($('driveClientId')||{}).value)||localStorage.getItem('moi-finansy-drive-client-id-v1')||'').trim();
 const GR='moi-finansy-drive-granted-v1';
 function gToken(interactive){return new Promise(res=>{if(window.driveAccessToken)return res(true);const id=gId();if(!id){if(interactive)alert('Сначала вставьте Google OAuth Client ID в разделе «Резервные копии».');return res(false)}
  if(!(window.google&&google.accounts&&google.accounts.oauth2)){if(interactive)alert('Модуль Google ещё загружается или нет интернета. Попробуйте через несколько секунд.');return res(false)}
  try{const tc=google.accounts.oauth2.initTokenClient({client_id:id,scope:'https://www.googleapis.com/auth/drive.file',callback:r=>{if(r.error)return res(false);driveAccessToken=r.access_token;localStorage.setItem(GR,'1');res(true)},error_callback:()=>res(false)});tc.requestAccessToken({prompt:localStorage.getItem(GR)?'':'consent'})}catch(e){res(false)}})}
 async function listDrive(){const q=encodeURIComponent("name contains 'moi-finansy-backup' and trashed=false");const r=await driveApi('https://www.googleapis.com/drive/v3/files?q='+q+'&orderBy='+encodeURIComponent('modifiedTime desc')+'&pageSize=30&fields='+encodeURIComponent('files(id,name,modifiedTime)')+'&spaces=drive');return (r&&r.files)||[]}
 async function restoreDrive(){if(!(await gToken(true)))return;let files;try{files=await listDrive()}catch(e){alert('Не удалось получить список копий: '+e.message);return}
  const m=sheet('driveSheet','<h3>Копии на Google Drive</h3>'+(files.length?files.map(f=>'<div class="due" data-id="'+f.id+'"><b>'+esc(f.name)+'<span>'+new Date(f.modifiedTime).toLocaleString('ru-RU')+'</span></b><button type="button" class="ok">Вернуть</button></div>').join(''):'<p style="color:#9fb4d1;font-size:13px">Копий, созданных приложением, не найдено. Если ваш JSON лежит на Диске сам по себе, выберите «Из файла» и найдите его в Google Drive.</p>'));
  m.hidden=false;m.querySelector('.sh').addEventListener('click',async e=>{const row=e.target.closest('.due');if(!row||!e.target.classList.contains('ok'))return;
   try{const resp=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(row.dataset.id)+'?alt=media',{headers:{Authorization:'Bearer '+driveAccessToken}});if(!resp.ok)throw new Error('код '+resp.status);const txt=await resp.text();m.hidden=true;importJSONFile(new File([txt],'backup.json',{type:'application/json'}))}catch(x){alert('Не удалось скачать копию: '+x.message)}})}
 document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('#restFile,#restDrive');if(!t)return;if(t.id==='restFile')$('restInput').click();else restoreDrive()});
 const ri=$('restInput');if(ri)ri.addEventListener('change',()=>{const f=ri.files&&ri.files[0];ri.value='';if(f)importJSONFile(f)});
 /* тихое переподключение Drive */
 let lastTry=0;
 function reconnect(){if(window.driveAccessToken||!localStorage.getItem(GR)||!gId())return;if(Date.now()-lastTry<60000)return;lastTry=Date.now();gToken(false).then(ok=>{if(ok&&typeof uploadDriveBackup==='function')uploadDriveBackup(false)})}
 
})();

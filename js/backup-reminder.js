(function(){
 const LAST_EXPORT='moi-finansy-last-json-export-v1',LAST_DRIVE='moi-finansy-drive-last-backup-v1',SNOOZE='moi-finansy-backup-snooze-v1',INTERVAL='moi-finansy-backup-interval-v1',DAY=86400000;
 const interval=()=>{const v=localStorage.getItem(INTERVAL);return v==null?1:Number(v)};
 const lastBackup=()=>Math.max(Number(localStorage.getItem(LAST_EXPORT))||0,Number(localStorage.getItem(LAST_DRIVE))||0);
 const hasData=()=>['records','expenses','incomes','debts','transfers'].some(k=>(state[k]||[]).length);
 const box=document.createElement('div');box.className='backup-reminder';box.hidden=true;box.setAttribute('role','alert');
 box.innerHTML='<b>Пора сделать резервную копию</b><p id="backupReminderText"></p><div class="backup-reminder-actions"><button type="button" class="primary" id="backupRemJson">Скачать JSON</button><button type="button" class="secondary" id="backupRemDrive" hidden>В Google Drive</button><button type="button" class="secondary" id="backupRemLater">Позже</button></div>';
 document.body.appendChild(box);
 const hide=()=>{box.hidden=true};
 function describe(){const t=lastBackup();if(!t)return 'Резервная копия ещё ни разу не делалась. Данные хранятся только в этом браузере.';const days=Math.floor((Date.now()-t)/DAY);return 'Последняя копия: '+new Date(t).toLocaleDateString('ru-RU')+(days>0?' ('+days+' дн. назад)':'')+'. Данные хранятся только в этом браузере.'}
 function due(){const n=interval();if(!n||!hasData())return false;if(Date.now()<(Number(localStorage.getItem(SNOOZE))||0))return false;const t=lastBackup();return !t||Date.now()-t>=n*DAY-3600000}
 function busy(){const rp=document.getElementById('rpBanner'),bd=document.getElementById('bdBanner'),dt=document.getElementById('dayTip');return !!((rp&&!rp.hidden&&rp.getClientRects().length)||(bd&&!bd.hidden&&bd.getClientRects().length)||(dt&&!dt.hidden&&dt.getClientRects().length))}
 function check(){if(!document.getElementById('backupReminderText'))return;if(due()&&busy()){if(!window.__brDefer)window.__brDefer=setTimeout(function(){window.__brDefer=0;check()},2500);return}if(due()){$('backupReminderText').textContent=describe();$('backupRemDrive').hidden=!(typeof driveClientId==='function'&&driveClientId());box.hidden=false}else hide();const info=$('backupLastInfo');if(info)info.textContent=lastBackup()?describe().replace(' Данные хранятся только в этом браузере.',''):'Резервная копия ещё не делалась. Напоминание появляется при открытии приложения.'}
 $('backupRemJson').onclick=()=>{exportJSON();hide();showToast('JSON-копия скачана')};
 $('backupRemDrive').onclick=()=>{hide();if(driveAccessToken)uploadDriveBackup(true);else connectGoogleDrive(true)};
 $('backupRemLater').onclick=()=>{localStorage.setItem(SNOOZE,String(Date.now()+6*3600000));hide()};
 const sel=$('backupReminderInterval');if(sel){sel.value=String(interval());sel.addEventListener('change',()=>{localStorage.setItem(INTERVAL,sel.value);localStorage.removeItem(SNOOZE);check()})}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
 setInterval(check,30000);setTimeout(check,1500);
})();

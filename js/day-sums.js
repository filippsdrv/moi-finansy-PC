(function(){
 const on=()=>!!(state.settings&&state.settings.daySums);
 const apply=()=>{document.body.classList.toggle('day-sums-on',on());const c=document.getElementById('daySumsSwitch');if(c)c.checked=on()};
 apply();
 setInterval(()=>{const menu=document.getElementById('settingsMenu');if(!menu||menu.querySelector('.day-sums-item'))return;
  const l=document.createElement('label');l.className='settings-menu-item settings-switch day-sums-item';
  const ic=(window.SETTINGS_ICONS&&window.SETTINGS_ICONS.sum)||'Σ';
  l.innerHTML='<span class="settings-menu-icon" aria-hidden="true">'+ic+'</span><span class="settings-menu-copy"><b>Итоги дня в истории</b><small>Показывать суммы справа в заголовке дня</small></span><input type="checkbox" id="daySumsSwitch" aria-label="Итоги дня в истории">';
  const adv=menu.querySelector('.settings-switch');adv&&adv.nextSibling?menu.insertBefore(l,adv.nextSibling):menu.appendChild(l);
  l.querySelector('input').onchange=e=>{state.settings=state.settings||{};state.settings.daySums=e.target.checked;persist();apply()};apply()},600);
})();

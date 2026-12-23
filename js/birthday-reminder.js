(function(){
 function $(i){return document.getElementById(i)}
 function rub(n){return Math.round(n).toLocaleString('ru-RU').replace(/\u00a0|\u202f/g,' ')+' ₽'}
 function mk(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)}
 var MI=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
 function st(){state.budRemind=state.budRemind||{};return state.budRemind}
 function seen(){st().seen=mk();try{persist()}catch(e){}}
 function sheet(){var m=$('bdSheet');if(!m){m=document.createElement('div');m.id='bdSheet';m.className='mSheet';m.hidden=true;m.innerHTML='<div class="sh bdx"></div>';document.body.appendChild(m);m.addEventListener('click',function(e){var a=e.target.closest('[data-bd]');if(e.target===m){m.hidden=true;return}if(!a)return;var k=a.dataset.bd;
   if(k==='x'){m.hidden=true}
   else if(k==='go'){m.hidden=true;try{showPage('analytics')}catch(_){}setTimeout(function(){var t=document.querySelector('#an3Tabs [data-an3-s="bud"]');if(t)t.click()},250)}
   else if(k==='apply'){var r=window.__budAvg(true);m.hidden=true;if(window.showToast)showToast('Лимиты обновлены: '+r.rows.filter(function(x){return x.avg>0}).length+' категорий');try{window.renderAnalytics()}catch(_){}}})}return m}
 window.openBudgetRecalc=function(){var r=window.__budAvg(false),m=sheet(),h='<h3>Пересчёт бюджета</h3>';
  if(!r.rows.length||!r.months){h+='<div class="sub">Пока недостаточно данных за прошлые месяцы, чтобы посчитать среднее. Лимиты можно поправить вручную в разделе «Бюджет».</div><button type="button" class="btn g" data-bd="go">Открыть бюджет</button><button type="button" class="btn g" data-bd="x">Закрыть</button>'}
  else{h+='<div class="sub">Новый месяц. Среднее за последние '+r.months+' '+(r.months===1?'месяц':'месяца')+' по категориям сравнивается с твоими лимитами. «Обновить» заменит лимиты средними значениями (округление до 100 ₽); нулевые категории не трогаем. От суммы лимитов считаются и ежемесячные расходы для режимов.</div><table><tr><th>Категория</th><th>Лимит сейчас</th><th>Среднее</th></tr>'+r.rows.map(function(x){return '<tr><td>'+x.name+'</td><td>'+(x.cur?rub(x.cur):'—')+'</td><td><b>'+(x.avg?rub(x.avg):'—')+'</b></td></tr>'}).join('')+'<tr class="tot"><td>Итого в месяц</td><td>'+rub(r.totCur)+'</td><td>'+rub(r.totAvg)+'</td></tr></table><button type="button" class="btn" data-bd="apply">Обновить лимиты по среднему</button><button type="button" class="btn g" data-bd="go">Открыть бюджет и поправить вручную</button><button type="button" class="btn g" data-bd="x">Закрыть</button>'}
  m.querySelector('.sh').innerHTML=h;m.hidden=false}
 function banner(tries){if(st().seen===mk())return;var rp=$('rpBanner'),bk=document.querySelector('.backup-reminder');if((rp&&!rp.hidden&&rp.getClientRects().length)||(bk&&!bk.hidden&&bk.getClientRects().length)){(tries||0)<60?setTimeout(function(){banner((tries||0)+1)},2000):0;return}
  var b=$('bdBanner');if(!b){b=document.createElement('div');b.id='bdBanner';document.body.appendChild(b)}
  var n=new Date();b.innerHTML='<div style="flex:1"><b>Новый месяц — пересчитайте бюджет</b><small>Лимиты на '+MI[n.getMonth()]+' и ежемесячные расходы для режимов</small></div><button type="button" id="bdOpen">Открыть</button><button type="button" class="x" id="bdX" aria-label="Закрыть">×</button>';b.hidden=false;
  $('bdOpen').onclick=function(){b.hidden=true;seen();window.openBudgetRecalc()};
  $('bdX').onclick=function(){b.hidden=true;seen()}}
 setTimeout(function(){try{banner(0)}catch(e){console.error(e)}},2600);
})();

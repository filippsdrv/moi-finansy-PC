(function(){
 var KINDS=[['week','Неделя'],['half','Полмесяца'],['month','Месяц']],PRI=['month','half','week'];
 var MN=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'],MI=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
 var TT={week:'Отчёт за неделю',half:'Отчёт за полмесяца',month:'Отчёт за месяц',custom:'Итоги периода'};
 function iso(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
 function rub(n){var r=Math.round(Math.abs(n));return (n<0&&r>0?'−':'')+r.toLocaleString('ru-RU').replace(/ | /g,' ')+' ₽'}
 function sg(n){return (n<0?'−':'+')+rub(Math.abs(n))}
 function hrs(h){var m=Math.round(h*60);return Math.floor(m/60)+' ч '+('0'+m%60).slice(-2)+' м'}
 function last(kind,ref){var y=ref.getFullYear(),m=ref.getMonth(),d=ref.getDate(),a,b,lab,mult=1;
  if(kind==='week'){var dow=(ref.getDay()+6)%7;b=new Date(y,m,d-dow-1);a=new Date(b.getFullYear(),b.getMonth(),b.getDate()-6);lab=a.getDate()+' '+(a.getMonth()===b.getMonth()?'':MN[a.getMonth()]+' ')+'– '+b.getDate()+' '+MN[b.getMonth()];mult=7/30.4}
  else if(kind==='half'){if(d>=16){a=new Date(y,m,1);b=new Date(y,m,15);lab='1–15 '+MN[m]}else{a=new Date(y,m-1,16);b=new Date(y,m,0);lab='16–'+b.getDate()+' '+MN[b.getMonth()]}mult=.5}
  else{a=new Date(y,m-1,1);b=new Date(y,m,0);lab=MI[a.getMonth()]+' '+a.getFullYear()}
  return {kind:kind,from:iso(a),to:iso(b),lab:lab,key:iso(b),a:a,mult:mult,title:TT[kind]}}
 function prevOf(P){return last(P.kind,P.a)}
 function pct(c,p){return p>0?(c>=p?'+':'−')+Math.abs(Math.round((c-p)/p*100))+'%':''}
 function text(P,Q){
  var A=window.__repData(P,P.mult),B=Q?window.__repData(Q,Q.mult):null,L=[],C=[];
  L.push(P.title+', '+P.lab);L.push('');
  if(!A.ni&&!A.ne&&!A.sh.n)return L.concat(['Операций за период нет.']).join('\n');
  var sr=A.ti>0?Math.round((A.ti-A.te)/A.ti*100):null;
  L.push('ИТОГ');
  L.push('Доходы: '+rub(A.ti)+(B&&B.ti>0?' ('+pct(A.ti,B.ti)+' к прошлому периоду)':''));
  L.push('Расходы: '+rub(A.te)+(B&&B.te>0?' ('+pct(A.te,B.te)+')':''));
  L.push('Остаток: '+sg(A.ti-A.te)+(sr!==null?' · норма сбережений '+sr+'%':''));
  var top=A.cats.slice(0,3);
  if(top.length){L.push('Больше всего потрачено: '+top.map(function(x){return x[0]+' '+rub(x[1])+' ('+Math.round(x[1]/Math.max(1,A.te)*100)+'%)'}).join(', '))}
  if(A.wd||A.sh.n){L.push('');L.push('РАБОТА');
   if(A.wd)L.push('Рабочих дней: '+A.wd+(A.ti>0?', за рабочий день '+rub(A.ti/A.wd):''));
   if(A.sh.n){L.push('Смен: '+A.sh.n+' ('+hrs(A.sh.h)+')'+(A.sh.per!=null?', рабочий час '+rub(A.sh.per):'')+(A.sh.eff!=null?', эффективный '+rub(A.sh.eff):''));
    if(A.sh.src.length)L.push('По источникам: '+A.sh.src.map(function(x){return x[0]+' — '+x[1]}).join(', '))}}
  if(A.bud||(A.dist&&A.dist.has)){L.push('');L.push('БЮДЖЕТ И ПЛАН');
   if(A.bud){L.push('Лимиты: потрачено '+rub(A.bud.fact)+' из '+rub(A.bud.lim)+' ('+Math.round(A.bud.fact/A.bud.lim*100)+'%)'+(A.bud.over.length?'. Превышены: '+A.bud.over.slice(0,3).map(function(x){return x.name+' +'+rub(x.fact-x.lim)}).join(', '):', превышений нет'))}
   if(A.dist&&A.dist.has&&A.dist.adh!=null)L.push('План/факт по режиму: следование плану '+Math.round(A.dist.adh*100)+'%'+(A.dist.moved>=1?', отклонение '+rub(A.dist.moved):''))}
  if((A.sav&&(A.sav.now>0||A.sav.g))||A.stb){L.push('');L.push('НАКОПЛЕНИЯ И УСТОЙЧИВОСТЬ');
   if(A.sav&&(A.sav.now>0||A.sav.g))L.push('Накоплено всего: '+rub(A.sav.now)+' ('+sg(A.sav.g)+' за период)');
   if(A.stb){var pm=A.stb.resM;L.push('Устойчивость: '+A.stb.t+'/100'+(B&&B.stb?' (было '+B.stb.t+')':'')+', подушка '+(Math.round(pm*10)/10+'').replace('.',',')+' мес. расходов'+(A.stb.dti!=null?', долговая нагрузка '+Math.round(A.stb.dti*100)+'%':''))}}
  var D=A.deb;
  if(D&&(D.owed||D.rec||D.paid||D.took||D.lent||D.ret||D.reserve)){L.push('');L.push('ДОЛГИ');
   if(D.owed||D.paid||D.took)L.push('Я должен: '+rub(D.owed)+(D.paid?', погашено '+rub(D.paid):'')+(D.took?', взято '+rub(D.took):''));
   if(D.rec||D.lent||D.ret)L.push('Мне должны: '+rub(D.rec)+(D.ret?', вернули '+rub(D.ret):'')+(D.lent?', выдано '+rub(D.lent):''));
   if(D.reserve>0)L.push('Долг резервам: '+rub(D.reserve))}
  /* комментарии */
  if(B&&B.ti>0){var di=(A.ti-B.ti)/B.ti;if(di<=-.15)C.push('Доход ниже прошлого периода на '+Math.abs(Math.round(di*100))+'% ('+rub(B.ti-A.ti)+').');else if(di>=.15)C.push('Доход вырос на '+Math.round(di*100)+'% по сравнению с прошлым периодом.')}
  if(B&&B.te>0&&(A.te-B.te)/B.te>=.15){var pc=new Map(B.cats),bd=null;A.cats.forEach(function(x){var df=x[1]-(pc.get(x[0])||0);if(!bd||df>bd.df)bd={n:x[0],df:df}});C.push('Расходы выросли на '+Math.round((A.te-B.te)/B.te*100)+'%'+(bd&&bd.df>0?', больше всего из-за «'+bd.n+'» ('+sg(bd.df)+')':'')+'.')}
  if(A.ti>0&&A.te>A.ti)C.push('Расходы превысили доходы на '+rub(A.te-A.ti)+'.');
  if(A.te>0&&A.cats.length&&A.cats[0][1]/A.te>=.4)C.push('Категория «'+A.cats[0][0]+'» — '+Math.round(A.cats[0][1]/A.te*100)+'% всех расходов.');
  if(A.bud&&A.bud.over.length)C.push('Превышен лимит «'+A.bud.over[0].name+'» на '+rub(A.bud.over[0].fact-A.bud.over[0].lim)+'.');
  if(A.dist&&A.dist.has&&A.dist.adh!=null&&A.dist.adh<.7)C.push('Доходы распределены не по режиму: следование плану '+Math.round(A.dist.adh*100)+'%.');
  if(A.stb){if(B&&B.stb&&A.stb.t<=B.stb.t-5)C.push('Балл устойчивости снизился с '+B.stb.t+' до '+A.stb.t+'.');if(A.stb.resM<1)C.push('Подушка покрывает меньше месяца расходов.');else if(A.stb.resM<3)C.push('Подушка покрывает меньше 3 месяцев расходов.')}
  if(D&&D.reserve>0)C.push('Есть долг резервам: '+rub(D.reserve)+'. Возвращайте его с новых доходов.');
  if(A.sh.per!=null&&B&&B.sh.per!=null&&B.sh.per>0){var dp=(A.sh.per-B.sh.per)/B.sh.per;if(dp<=-.15)C.push('Доход за рабочий час упал на '+Math.abs(Math.round(dp*100))+'% ('+rub(A.sh.per)+' против '+rub(B.sh.per)+').');else if(dp>=.15)C.push('Доход за рабочий час вырос на '+Math.round(dp*100)+'% ('+rub(A.sh.per)+').')}
  if(A.sh.eff!=null&&B&&B.sh.eff!=null&&B.sh.eff>0){var de=(A.sh.eff-B.sh.eff)/B.sh.eff;if(de<=-.15)C.push('Эффективный час упал на '+Math.abs(Math.round(de*100))+'% ('+rub(A.sh.eff)+' против '+rub(B.sh.eff)+').');else if(de>=.15)C.push('Эффективный час вырос на '+Math.round(de*100)+'% ('+rub(A.sh.eff)+').')}
  L.push('');L.push('НА ЧТО ОБРАТИТЬ ВНИМАНИЕ');
  if(C.length)C.slice(0,5).forEach(function(x){L.push('• '+x)});else L.push('• Заметных отклонений нет.');
  return L.join('\n')}
 function st(){state.reports=state.reports||{seen:{}};state.reports.seen=state.reports.seen||{};return state.reports}
 function $(i){return document.getElementById(i)}
 function ensure(){if($('rpModal'))return;var m=document.createElement('div');m.id='rpModal';m.hidden=true;m.innerHTML='<div class="sheet"><h3>Отчёт</h3><div class="chips" id="rpChips"></div><div class="txt" id="rpTxt"></div><button type="button" class="btn" id="rpShare">Отправить в Telegram</button><button type="button" class="btn g" id="rpCopy">Скопировать текст</button><button type="button" class="btn g" id="rpClose">Закрыть</button></div>';document.body.appendChild(m);
  m.addEventListener('click',function(e){if(e.target===m)m.hidden=true});
  $('rpClose').onclick=function(){m.hidden=true};
  $('rpCopy').onclick=function(){var t=$('rpTxt').textContent;if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){if(window.showToast)showToast('Отчёт скопирован')},function(){});else{var ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');if(window.showToast)showToast('Отчёт скопирован')}catch(_){}ta.remove()}};
  $('rpShare').onclick=function(){var t=$('rpTxt').textContent;if(navigator.share){navigator.share({text:t}).catch(function(){})}else{window.open('https://t.me/share/url?url=%20&text='+encodeURIComponent(t),'_blank')}};
  $('rpChips').onclick=function(e){var b=e.target.closest('button[data-k]');if(b)show(b.dataset.k)}}
 function paint(P,Q,kind){ensure();$('rpChips').innerHTML=kind?KINDS.map(function(k){return '<button type="button" data-k="'+k[0]+'"'+(k[0]===kind?' class="on"':'')+'>'+k[1]+'</button>'}).join(''):'';var t;try{t=text(P,Q)}catch(e){console.error(e);t='Не удалось построить отчёт'}$('rpTxt').textContent=t;$('rpModal').hidden=false}
 function show(kind){var P=last(kind,new Date());paint(P,prevOf(P),kind);var r=st();r.seen[kind]=P.key;try{persist()}catch(e){}}
 window.openReport=show;
 window.openReportRange=function(){var c=window.__curRange();if(!c||!c.r)return;var days=Math.round((new Date(c.r.to+'T12:00:00')-new Date(c.r.from+'T12:00:00'))/864e5)+1,P={kind:'custom',from:c.r.from,to:c.r.to,lab:c.lab||(c.r.from+' – '+c.r.to),title:TT.custom,mult:(days>=28&&days<=31)?1:days/30.4};
  paint(P,c.pr?{from:c.pr.from,to:c.pr.to,mult:P.mult}:null,null)};
 function pending(){var r=st(),out=[];if(!r.intro){r.intro=1;r.seen.week='';}KINDS.forEach(function(k){var P=last(k[0],new Date());if(r.seen[k[0]]===undefined){r.seen[k[0]]=P.key}else if(r.seen[k[0]]!==P.key)out.push(P)});return out}
 function banner(tries){var pe=pending();try{persist()}catch(e){}if(!pe.length)return;var bk=document.querySelector('.backup-reminder');if(bk&&!bk.hidden&&bk.getClientRects().length){(tries||0)<60?setTimeout(function(){banner((tries||0)+1)},2000):0;return}pe.sort(function(a,b){return PRI.indexOf(a.kind)-PRI.indexOf(b.kind)});var P=pe[0],nm={week:'неделю',half:'полмесяца',month:'месяц'}[P.kind];
  var b=$('rpBanner');if(!b){b=document.createElement('div');b.id='rpBanner';document.body.appendChild(b)}
  b.innerHTML='<div style="flex:1"><b>Готов отчёт за '+nm+'</b><small>'+P.lab+'</small></div><button type="button" id="rpOpenB">Открыть</button><button type="button" class="x" id="rpX" aria-label="Закрыть">×</button>';b.hidden=false;
  $('rpOpenB').onclick=function(){b.hidden=true;pe.forEach(function(q){st().seen[q.kind]=q.key});show(P.kind)};
  $('rpX').onclick=function(){b.hidden=true;pe.forEach(function(q){st().seen[q.kind]=q.key});try{persist()}catch(e){}}}
 document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-rpshare]');if(t){window.openReportRange()}});
 setTimeout(function(){try{banner()}catch(e){console.error(e)}},1800);
})();

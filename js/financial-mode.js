(function(){
  const RING=2*Math.PI*38;
  let expanded=false;
  const fmtMonths=n=>Number(n).toLocaleString('ru-RU',{minimumFractionDigits:0,maximumFractionDigits:1});
  const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01';
  function monthlyPace(){
    const now=new Date(),from=ymd(new Date(now.getFullYear(),now.getMonth()-2,1));
    let sum=0;
    (state.records||[]).forEach(r=>{
      if((r.date||'')<from)return;
      (r.items||[]).forEach(i=>{if(i.name==='Подушка')sum+=Number(i.amount)||0});
      sum+=Number(r.reserveAllocation&&r.reserveAllocation.cushion)||0;
    });
    return sum/3;
  }
  function eta(months){
    if(months<1)return '≈ '+Math.max(1,Math.ceil(months*4.33))+' нед.';
    return '≈ '+fmtMonths(months)+' мес.';
  }
  function openCushionTopUp(){
    if(typeof window.openTransferModal!=='function')return;
    window.openTransferModal();
    const from=document.getElementById('transferFrom'),to=document.getElementById('transferTo');
    if(!from||!to)return;
    let best=null,bestVal=-1;
    [...from.options].forEach(o=>{
      if(!o.value||o.value==='cushion')return;
      const v=typeof accountBalance==='function'?Number(accountBalance(o.value))||0:0;
      if(v>bestVal){bestVal=v;best=o.value}
    });
    if(best)from.value=best;
    if([...to.options].some(o=>o.value==='cushion'))to.value='cushion';
    if(typeof updateTransferHint==='function')updateTransferHint();
    setTimeout(()=>{const a=document.getElementById('transferAmount');if(a)a.focus()},80);
  }
  function renderHomeFinancialModeStatus(){
    const root=document.getElementById('homeFinancialModeStatus');
    if(!root||typeof window.getHomeFinancialModeData!=='function')return;
    if(!root.dataset.bound){
      root.dataset.bound='1';
      root.addEventListener('click',e=>{
        if(e.target.closest('[data-fm-toggle]')){expanded=!expanded;renderHomeFinancialModeStatus();return}
        const stageChoice=e.target.closest('[data-fm-stage-choice]');
        if(stageChoice){
          const key=stageChoice.getAttribute('data-fm-stage-choice');
          if(['rent','debt','clear'].includes(key)){
            if(window.setPlanStageOverride)window.setPlanStageOverride(key);
            else{state.planStageOverride=key;try{persist()}catch(err){}}
            if(typeof window.calculate==='function')window.calculate();
            renderHomeFinancialModeStatus();
            if(typeof showToast==='function'){const short=window.FM_STAGE_SHORT||{};showToast('Этап: '+(short[key]||key)+' · вручную')}
          }
          return;
        }
        if(e.target.closest('[data-fm-stage-auto]')){
          if(window.setPlanStageOverride)window.setPlanStageOverride('auto');
          else{state.planStageOverride='auto';try{persist()}catch(err){}}
          if(typeof window.calculate==='function')window.calculate();
          renderHomeFinancialModeStatus();
          if(typeof showToast==='function')showToast('Этап: авто (по конверту)');
          return;
        }
        if(e.target.closest('[data-fm-topup]')){openCushionTopUp();return}
        if(e.target.closest('[data-fm-compare]')&&window.openModeCompare)window.openModeCompare();
      });
    }
    const data=window.getHomeFinancialModeData();
    const expenses=data.expenses,cushion=data.cushion,months=cushion/expenses;
    const next=data.next,nextMonths=next?Math.max(0,Number(next.lowMonths)||0):0;
    const progress=next&&nextMonths>0?Math.max(0,Math.min(100,months/nextMonths*100)):100;
    const need=next?Math.max(0,nextMonths*expenses-cushion):0;
    const pace=monthlyPace();
    const modeName=escapeHtml(String(data.mode&&data.mode.name||'Безопасность'));
    const nextName=next?escapeHtml(String(next.name||'')):'';
    let key,title,sub,hint,forecast;
    if(!next){
      key='max';title='Все режимы открыты';sub='подушка '+fmtMonths(months)+' мес. расходов';
      hint='Все режимы открыты. Подушка держит '+fmtMonths(months)+' мес. расходов.';
      forecast=pace>0?'Пополнения ~'+fmt(pace)+'/мес · подушка растёт':'Взносов в подушку за 3 мес. не было';
    }else if(cushion<=0){
      key='start';title='Не хватает '+fmt(need);sub='до режима «'+nextName+'» · 0 из '+fmtMonths(nextMonths)+' мес.';
      hint='Начни с первого взноса. Даже небольшая сумма сдвинет прогресс.';
      forecast=pace>0?'При темпе '+fmt(pace)+'/мес — '+eta(need/pace):'Взносов в подушку за 3 мес. не было';
    }else{
      key='progress';title='Не хватает '+fmt(need);sub='до режима «'+nextName+'» · '+fmtMonths(months)+' из '+fmtMonths(nextMonths)+' мес.';
      hint=pace>0
        ? 'При темпе ~<b>'+fmt(pace)+'</b> в месяц переход через <b>'+eta(need/pace)+'</b>.'
        : 'За последние 3 мес. в подушку ничего не попадало. Добавь регулярный взнос, и появится прогноз.';
      forecast=pace>0?'При темпе '+fmt(pace)+'/мес — '+eta(need/pace):'Взносов в подушку за 3 мес. не было';
    }
    const steps=(data.modes||[]).map((m,idx)=>{const n=idx+1;return '<div class="fm-step'+(n<data.current?' done':n===data.current?' cur':'')+'"></div>'}).join('');
    const labels=(data.modes||[]).map((m,idx)=>{const n=idx+1;return '<span class="'+(n<data.current?'done':n===data.current?'cur':'')+'">'+escapeHtml(String(m.name))+'</span>'}).join('');
    let stage={key:'rent',title:'Копим аренду',fullTitle:'Пока ближайшая аренда не накоплена',manual:false};
    try{if(typeof window.getRentStageInfo==='function')stage=window.getRentStageInfo({rentTarget:Number(data.mode&&data.mode.rent)||0,rentSaved:Number(state.balances&&state.balances.rent)||0,reserveDebt:Number(state.balances&&state.balances.reserveDebt)||0})}catch(e){}
    const STAGE_KEYS=['rent','debt','clear'];
    const stageShort=window.FM_STAGE_SHORT||{rent:'Копим аренду',debt:'Гасим долги',clear:'Долгов нет'};
    const stageIdx=Math.max(0,STAGE_KEYS.indexOf(stage.key));
    const stageSteps=STAGE_KEYS.map((k,i)=>'<i class="fm-stage-step s-'+k+(i<stageIdx?' done':i===stageIdx?' cur':'')+'"></i>').join('');
    const stageManual=!!stage.manual;
    const stageChoices=STAGE_KEYS.map((k,i)=>{
      const label=escapeHtml(String(stageShort[k]||k));
      const selected=stageManual&&k===stage.key;
      const isActive=i===stageIdx;
      const cls='fm-stage-choice s-'+k+(i<stageIdx?' done':'')+(isActive?' cur':'')+(selected?' manual':'');
      const tag=isActive?(stageManual?'<button type="button" class="fm-stage-tag is-manual" data-fm-stage-auto title="Вернуть автоматический выбор">ручное</button>':'<span class="fm-stage-tag is-auto" title="Этап выбирается автоматически по конверту">авто</span>'):'';
      return '<span class="fm-stage-slot'+(isActive?' is-active':'')+'"><button type="button" class="'+cls+'" data-fm-stage-choice="'+k+'" aria-pressed="'+(selected?'true':'false')+'" title="Выбрать этап «'+label+'» вручную">'+label+'</button>'+tag+'</span>';
    }).join('');
    const stageFull=String(stage.fullTitle||stage.title||'');
    const stageTitle=stageManual?'Выбран вручную: '+stageFull:stageFull+' · нажми этап, чтобы выбрать вручную';
    const stageBlock='<div class="fm-stage-block is-'+stage.key+'" data-fm-stage="'+stage.key+'" data-manual="'+(stageManual?'1':'0')+'" aria-label="Этап аренды: '+escapeHtml(stageTitle)+'" title="'+escapeHtml(stageTitle)+'"><div class="fm-stage-steps">'+stageSteps+'</div><div class="fm-stage-lbls">'+stageChoices+'</div></div>';
    const more=next?'<div class="fm-row"><span>Цель «'+nextName+'»</span><b>'+fmt(nextMonths*expenses)+'</b></div><div class="fm-row"><span>Не хватает</span><b>'+fmt(need)+'</b></div>':'';
    const pctShow=Math.round(progress);
    root.innerHTML='<div class="fm-wrap"><div class="fm-card fm-'+key+'">'
      +'<div class="fm-head"><span class="fm-kicker">Финансовый режим</span><button type="button" class="fm-toggle" data-fm-toggle aria-expanded="'+expanded+'" aria-label="'+(expanded?'Свернуть подробности':'Развернуть подробности')+'">'+(expanded?'▴':'▾')+'</button></div>'
      +'<div class="fm-steps">'+steps+'</div><div class="fm-steps-lbl">'+labels+'</div>'
      +stageBlock
      +'<div class="fm-more"'+(expanded?'':' hidden')+'>'
      +'<div class="fm-body"><div class="fm-ring"><svg viewBox="0 0 92 92" width="56" height="56" aria-hidden="true"><defs><linearGradient id="fmRingGrad"><stop offset="0" stop-color="#ff7f58"/><stop offset=".5" stop-color="#b97ef3"/><stop offset="1" stop-color="#249fe2"/></linearGradient></defs><circle class="fm-ring-bg" cx="46" cy="46" r="38"/><circle class="fm-ring-fg" cx="46" cy="46" r="38" stroke-dasharray="'+(progress/100*RING).toFixed(2)+' '+RING.toFixed(2)+'"'+(progress>0?'':' stroke-opacity="0"')+'/></svg><div class="fm-ring-val"><b class="fm-pct">'+pctShow+'%</b></div></div>'
      +'<div class="fm-info"><div class="fm-title">'+title+'</div><div class="fm-sub">'+sub+'</div></div></div>'
      +'<div class="fm-pace">'+forecast+'</div>'
      +'<div class="fm-hint">'+hint+'</div>'
      +'<div class="fm-row"><span>Подушка сейчас</span><b>'+fmt(cushion)+'</b></div><div class="fm-row"><span>Расходы в месяц</span><b>'+fmt(expenses)+'</b></div>'+more+'<div class="fm-row"><span>Темп за 3 мес.</span><b>'+(pace>0?fmt(pace)+' / мес.':'нет взносов')+'</b></div>'
      +'<div class="fm-actions">'+(next?'<button type="button" class="fm-topup" data-fm-topup>+ Пополнить</button>':'')+'<button type="button" class="fm-compare" data-fm-compare>Сравнить режимы →</button></div>'
      +'</div>'
      +'</div></div>';
  }
  window.renderHomeFinancialModeStatus=renderHomeFinancialModeStatus;
  if(typeof window.renderDashboard==='function'){
    const previousDashboard=window.renderDashboard;
    window.renderDashboard=function(){const result=previousDashboard.apply(this,arguments);renderHomeFinancialModeStatus();return result};
  }
  renderHomeFinancialModeStatus();
})();

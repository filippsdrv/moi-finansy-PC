(function(){
  function renderHomeFinancialModeStatus(){
    const root=document.getElementById('homeFinancialModeStatus');
    if(!root||typeof window.getHomeFinancialModeData!=='function')return;
    const data=window.getHomeFinancialModeData();
    const months=data.cushion/data.expenses;
    const nextMonths=data.next?Math.max(0,Number(data.next.lowMonths)||0):null;
    const remaining=data.next?Math.max(0,nextMonths-months):0;
    const progress=data.next&&nextMonths>0?Math.max(0,Math.min(100,months/nextMonths*100)):100;
    const fmtMonths=n=>Number(n).toLocaleString('ru-RU',{minimumFractionDigits:0,maximumFractionDigits:1});
    const modeName=String(data.mode&&data.mode.name||'Безопасность');
    const detail=data.next
      ? `<span>Подушка: ${fmtMonths(months)} мес. расходов</span><span>Следующий: ${escapeHtml(String(data.next.name||''))} · ${fmtMonths(remaining)} мес.</span>`
      : `<span>Подушка: ${fmtMonths(months)} мес. расходов</span><span>Максимальный режим</span>`;
    root.innerHTML=`<span class="home-financial-mode-label">Финансовый режим</span><strong class="home-financial-mode-name">${escapeHtml(modeName)}</strong><div class="home-financial-mode-detail">${detail}</div><div class="home-financial-mode-track" role="progressbar" aria-label="Прогресс до следующего финансового режима" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress)}"><div class="home-financial-mode-progress" style="width:${progress}%"></div></div>`;
  }
  window.renderHomeFinancialModeStatus=renderHomeFinancialModeStatus;
  if(typeof window.renderDashboard==='function'){
    const previousDashboard=window.renderDashboard;
    window.renderDashboard=function(){const result=previousDashboard.apply(this,arguments);renderHomeFinancialModeStatus();return result};
  }
  renderHomeFinancialModeStatus();
})();

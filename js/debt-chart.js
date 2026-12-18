(function(){
  'use strict';
  const pad2 = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

  const fnum = v => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(Math.round(Number(v) || 0));
  const fmtMoney = v => fmt(Math.round(Number(v) || 0));

  function shortMoney(v){
    v = Math.round(Number(v) || 0);
    if (v >= 1000000) return (v / 1000000).toFixed(v % 1000000 === 0 ? 0 : 1).replace('.', ',') + ' млн';
    if (v >= 10000) return (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1).replace('.', ',') + 'к';
    if (v >= 1000) return (v / 1000).toFixed(1).replace('.', ',') + 'к';
    return String(v);
  }

  function activeDebts(){ return (state.debts || []).filter(d => d.status !== 'archived' && !d.archivedAt); }
  function activePayments(){ return (state.debtPayments || []).filter(p => p.status !== 'cancelled' && !p.cancelledAt); }

  /* Восстанавливаем остаток долга на дату: берём текущий remaining и
     «откатываем» все платежи, которые были позже этой даты. */
  function balancesAt(asOf){
    const debts = activeDebts(), pays = activePayments();
    let owed = 0, rec = 0;
    debts.forEach(d => {
      const created = String(d.date || (d.createdAt || '')).slice(0, 10);
      if (created && created > asOf) return;
      let rem = Math.max(0, Number(d.remaining) || 0);
      pays.forEach(p => {
        if (String(p.debtId) !== String(d.id)) return;
        const pdate = String(p.date || (p.createdAt || '')).slice(0, 10);
        if (pdate <= asOf) return;
        const amt = Number(p.amount) || 0;
        if (p.direction === 'owed' || p.direction === 'receivable') rem += amt;
        else if (p.direction === 'borrowing' || p.direction === 'lending') rem -= amt;
      });
      rem = Math.max(0, rem);
      if (d.direction === 'owed') owed += rem;
      else if (d.direction === 'receivable') rec += rem;
    });
    return { owed, rec, net: owed - rec };
  }

  function buildMonths(count){
    const now = new Date(), pts = [];
    for (let k = count - 1; k >= 0; k--) {
      const last = new Date(now.getFullYear(), now.getMonth() - k + 1, 0);
      const isCur = k === 0;
      const b = balancesAt(isCur ? ymd(now) : ymd(last));
      const mon = last.getMonth(), yr = last.getFullYear();
      pts.push({
        label: MONTHS[mon],
        full: MONTHS[mon] + ' ' + yr,
        short: MONTHS[mon] + (yr !== now.getFullYear() ? ' ’' + String(yr).slice(2) : ''),
        owed: b.owed,
        rec: b.rec,
        net: b.net
      });
    }
    return pts;
  }

  function niceMax(v){
    if (v <= 0) return 1;
    const pow = Math.pow(10, Math.floor(Math.log10(v)));
    const step = pow / 2;
    return Math.ceil(v / step) * step;
  }

  function svgChart(pts){
    const W = 360, H = 190, padL = 40, padR = 10, padT = 14, padB = 24;
    const iw = W - padL - padR, ih = H - padT - padB;
    const maxV = niceMax(Math.max(1, ...pts.flatMap(p => [p.owed, p.rec])));
    const n = pts.length;
    const x = i => padL + (n === 1 ? iw / 2 : i * iw / (n - 1));
    const y = v => padT + ih - (Math.max(0, v) / maxV) * ih;
    let g = '';
    [0, .25, .5, .75, 1].forEach(f => {
      const yy = padT + ih - f * ih;
      g += '<line x1="' + padL + '" y1="' + yy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + yy.toFixed(1) + '" class="dc-grid"/>';
      if (f === 1 || f === .5 || f === 0) {
        g += '<text x="' + (padL - 6) + '" y="' + (yy + 3).toFixed(1) + '" text-anchor="end" class="dc-axis">' + shortMoney(maxV * f) + '</text>';
      }
    });
    pts.forEach((p, i) => {
      g += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="dc-axis">' + p.short + '</text>';
    });
    const line = key => pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[key]).toFixed(1)).join(' ');
    if (pts.some(p => p.owed > 0)) {
      g += '<path d="' + line('owed') + '" class="dc-line owed"/>';
      pts.forEach((p, i) => {
        g += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.owed).toFixed(1) + '" r="2.6" class="dc-dot owed"><title>' + p.full + ': должен ' + fmtMoney(p.owed) + '</title></circle>';
      });
    }
    if (pts.some(p => p.rec > 0)) {
      g += '<path d="' + line('rec') + '" class="dc-line rec"/>';
      pts.forEach((p, i) => {
        g += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.rec).toFixed(1) + '" r="2.6" class="dc-dot rec"><title>' + p.full + ': должны мне ' + fmtMoney(p.rec) + '</title></circle>';
      });
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="dc-svg" role="img" aria-label="График изменения общего долга по месяцам">' + g + '</svg>';
  }

  function tile(label, value, sub, tone){
    return '<div class="dc-tile' + (tone ? ' ' + tone : '') + '"><span>' + label + '</span><b>' + value + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  }

  function render(){
    const box = document.getElementById('debtChartBody');
    if (!box) return;

    const pts = buildMonths(6);
    const last = pts[pts.length - 1], first = pts[0];
    const now = balancesAt(ymd(new Date()));
    const past30 = balancesAt(ymd(new Date(Date.now() - 30 * 864e5)));
    const delta30 = now.owed - past30.owed;
    const delta6 = last.owed - first.owed;
    const peak = pts.reduce((a, b) => b.owed > a.owed ? b : a, pts[0]);

    let html = '';
    html += '<div class="dc-tiles">'
      + tile('Я должен', fmtMoney(now.owed), 'сейчас', 'owed')
      + tile('Мне должны', fmtMoney(now.rec), 'сейчас', 'rec')
      + tile('Чистый долг', fmtMoney(now.net), 'долг минус receivable', 'net')
      + tile('За 30 дней', (delta30 > 0 ? '+' : '') + fmtMoney(delta30), delta30 > 0 ? 'долг растёт' : delta30 < 0 ? 'долг снижается' : 'без изменений', delta30 > 0 ? 'bad' : delta30 < 0 ? 'good' : '')
      + '</div>';

    html += '<div class="dc-card"><div class="dc-head"><b>Динамика за 6 месяцев</b><small>по месяцам</small></div>'
      + '<div class="dc-legend"><span><i class="owed"></i>Я должен</span><span><i class="rec"></i>Мне должны</span></div>'
      + svgChart(pts) + '</div>';

    const rows = pts.slice().reverse();
    html += '<div class="dc-card"><div class="dc-head"><b>По месяцам</b><small>остаток на конец месяца, ₽</small></div>'
      + '<div class="dc-table"><div class="dc-tr dc-th"><span>Месяц</span><span>Я должен</span><span>Мне должны</span><span>Δ</span></div>'
      + rows.map((p, idx) => {
          const prev = rows[idx + 1];
          let ch = '<span class="dc-flat">—</span>';
          if (prev) {
            const d = p.owed - prev.owed;
            if (Math.abs(d) >= 1) ch = '<span class="' + (d > 0 ? 'dc-up' : 'dc-down') + '">' + (d > 0 ? '+' : '−') + fnum(Math.abs(d)) + '</span>';
          }
          return '<div class="dc-tr"><span>' + p.full + '</span><b>' + fnum(p.owed) + '</b><span>' + fnum(p.rec) + '</span>' + ch + '</div>';
        }).join('')
      + '</div></div>';

    const ins = [];
    if (Math.abs(delta6) < 1) ins.push('За 6 месяцев общий долг почти не изменился.');
    else if (delta6 > 0) ins.push('За 6 месяцев общий долг вырос на ' + fmtMoney(delta6) + ' (с ' + fmtMoney(first.owed) + ' до ' + fmtMoney(last.owed) + ').');
    else ins.push('За 6 месяцев общий долг снизился на ' + fmtMoney(-delta6) + ' (с ' + fmtMoney(first.owed) + ' до ' + fmtMoney(last.owed) + ').');
    if (peak.owed > 0) ins.push('Максимум долга был в ' + peak.full + ': ' + fmtMoney(peak.owed) + '.');
    if (Math.abs(delta30) >= 1) ins.push('За последние 30 дней: ' + (delta30 > 0 ? '+' : '−') + fmtMoney(Math.abs(delta30)) + (delta30 > 0 ? ' к долгу.' : ' с долга.'));
    const growth = first.owed > 0 ? Math.round((last.owed / first.owed - 1) * 100) : 0;
    if (first.owed > 0 && Math.abs(growth) >= 1) ins.push('Относительное изменение за 6 месяцев: ' + (growth > 0 ? '+' : '−') + Math.abs(growth) + '%.');
    html += '<div class="dc-card dc-ins"><div class="dc-head"><b>Что видно из графика</b></div><ul>' + ins.map(x => '<li>' + x + '</li>').join('') + '</ul></div>';

    box.innerHTML = html;
  }

  window.renderDebtChart = render;

  const openBtn = document.getElementById('openDebtChartPage');
  if (openBtn) openBtn.onclick = () => window.showDebtSubpage('debtChartPage');
  const backBtn = document.getElementById('backFromDebtChart');
  if (backBtn) backBtn.onclick = () => window.showDebtSubpage('debtListPage');

  const origRenderDebts = window.renderDebts;
  if (typeof origRenderDebts === 'function') {
    window.renderDebts = function(){
      const r = origRenderDebts.apply(this, arguments);
      const page = document.getElementById('debtChartPage');
      if (page && !page.hidden) render();
      return r;
    };
  }
})();

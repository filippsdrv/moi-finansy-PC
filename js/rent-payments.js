/* Аренда: отдельный учёт оплат, возвратов и исторического покрытия. */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const pad2 = n => String(n).padStart(2, '0');
  const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

  function dateStr(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function today() {
    return dateStr(new Date());
  }

  function validDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
    const p = String(s).split('-').map(Number);
    const d = new Date(p[0], p[1] - 1, p[2]);
    return d.getFullYear() === p[0] && d.getMonth() === p[1] - 1 && d.getDate() === p[2];
  }

  function monthAfter(date) {
    const m = /^(\d{4})-(\d{2})/.exec(String(date || ''));
    let y = m ? Number(m[1]) : 0;
    let mo = m ? Number(m[2]) : 0;
    if (!y || !mo || mo < 1 || mo > 12) {
      const d = new Date();
      y = d.getFullYear();
      mo = d.getMonth() + 1;
    }
    mo += 1;
    if (mo > 12) {
      mo = 1;
      y += 1;
    }
    return y + '-' + pad2(mo);
  }

  function monthLabel(month) {
    const m = /^(\d{4})-(\d{2})/.exec(String(month || ''));
    if (!m) return String(month || '');
    return (MONTHS[Number(m[2]) - 1] || m[2]) + ' ' + m[1];
  }

  function maxExistingEventSeq(s) {
    let max = 0;
    const bump = v => {
      const n = Math.round(Number(v));
      if (Number.isFinite(n) && n > max) max = n;
    };
    bump(s && s.eventSeq);
    ((s && s.records) || []).forEach(r => bump(r && r.eventSeq));
    ((s && s.rentPayments) || []).forEach(p => {
      if (!p) return;
      bump(p.paidEventSeq);
      bump(p.refundEventSeq);
    });
    return max;
  }

  function normalizeState(s) {
    if (!s || typeof s !== 'object') return s;
    if (!Array.isArray(s.rentPayments)) s.rentPayments = [];
    s.rentPayments = s.rentPayments.filter(p => p && typeof p === 'object').map((p, index) => {
      const out = Object.assign({}, p);
      out.id = String(out.id || ('rentpay_legacy_' + index));
      out.paidDate = String(out.paidDate || (out.createdAt ? String(out.createdAt).slice(0, 10) : today())).slice(0, 10);
      if (!validDate(out.paidDate)) out.paidDate = today();
      out.month = /^\d{4}-\d{2}$/.test(String(out.month || '')) ? String(out.month) : monthAfter(out.paidDate);
      const rawAmount = Number(out.amount);
      out.amount = Number.isFinite(rawAmount) ? Math.max(0, Math.round(rawAmount)) : 0;
      out.paidEventSeq = Math.max(0, Math.round(Number(out.paidEventSeq) || 0));
      out.comment = String(out.comment || '');
      out.expenseId = out.expenseId ? String(out.expenseId) : '';
      out.createdAt = out.createdAt || (out.paidDate + 'T12:00:00.000Z');
      const cancelled = out.status === 'cancelled' || (!out.status && !!out.cancelledAt);
      if (cancelled) {
        out.status = 'cancelled';
        out.cancelledAt = String(out.cancelledAt || out.paidDate || today()).slice(0, 10);
        if (!validDate(out.cancelledAt)) out.cancelledAt = out.paidDate;
        out.refundEventSeq = Math.max(0, Math.round(Number(out.refundEventSeq) || 0));
        out.refundCreatedAt = out.refundCreatedAt || null;
        out.cancelReason = String(out.cancelReason || '');
      } else {
        out.status = 'paid';
        out.cancelledAt = null;
        out.refundEventSeq = null;
        out.refundCreatedAt = null;
        out.cancelReason = '';
        out.refundBalanceBefore = null;
        out.refundBalanceAfter = null;
      }
      return out;
    });
    s.eventSeq = maxExistingEventSeq(s);
    return s;
  }

  function nextEventSeq(s) {
    let max = maxExistingEventSeq(s);
    if (!Number.isFinite(Number(s.eventSeq))) s.eventSeq = 0;
    s.eventSeq = Math.max(Math.round(Number(s.eventSeq)) || 0, max) + 1;
    return s.eventSeq;
  }

  function paymentActiveAt(p, operationDate, asOfEventSeq) {
    const d = String(operationDate || '');
    const paidDate = String(p && p.paidDate || '');
    if (!paidDate || paidDate > d) return false;
    const asOf = asOfEventSeq != null && Number.isFinite(Number(asOfEventSeq)) ? Math.round(Number(asOfEventSeq)) : null;
    if (asOf != null && paidDate === d && Number(p.paidEventSeq) > 0 && asOf < Number(p.paidEventSeq)) return false;
    if (p.status === 'cancelled') {
      const cancelledAt = String(p.cancelledAt || '');
      if (!cancelledAt) return false;
      if (d < cancelledAt) return true;
      if (d > cancelledAt) return false;
      if (asOf != null && Number(p.refundEventSeq) > 0) return asOf < Number(p.refundEventSeq);
      return false;
    }
    return true;
  }

  function coverageAt(options) {
    const o = options || {};
    const month = String(o.month || '');
    const operationDate = validDate(o.operationDate) ? String(o.operationDate) : today();
    const asOf = o.asOfEventSeq != null && Number.isFinite(Number(o.asOfEventSeq)) ? Math.round(Number(o.asOfEventSeq)) : null;
    let chosen = null;
    ((state && state.rentPayments) || []).forEach(p => {
      if (!p || String(p.month) !== month) return;
      if (!paymentActiveAt(p, operationDate, asOf)) return;
      if (!chosen) {
        chosen = p;
        return;
      }
      const pe = Number(p.paidEventSeq) || 0;
      const ce = Number(chosen.paidEventSeq) || 0;
      if (pe > ce || (pe === ce && String(p.paidDate || '').localeCompare(String(chosen.paidDate || '')) > 0)) chosen = p;
    });
    if (chosen) {
      return {
        covered: true,
        source: 'payment',
        paymentId: chosen.id,
        eventSeq: Number(chosen.paidEventSeq) || null,
        month,
        operationDate
      };
    }
    if (o.allowBalanceProof === true) {
      const target = Math.max(0, Number(o.rentTarget) || 0);
      const saved = Math.max(0, Number(o.rentSaved) || 0);
      if (target > 0 && saved >= target) {
        return { covered: true, source: 'balance', paymentId: null, eventSeq: asOf, month, operationDate };
      }
    }
    return { covered: false, source: null, paymentId: null, eventSeq: asOf, month, operationDate };
  }

  function currentCoverage(rentTarget, rentSaved) {
    const d = today();
    return coverageAt({
      month: monthAfter(d),
      operationDate: d,
      asOfEventSeq: state && state.eventSeq != null ? state.eventSeq : null,
      rentSaved,
      rentTarget,
      allowBalanceProof: true
    });
  }

  function persistState() {
    if (typeof persist === 'function') persist();
  }

  function refreshApp() {
    try { if (typeof calculate === 'function') calculate(); } catch (e) { console.error(e); }
    try { if (typeof renderHistory === 'function') renderHistory(); } catch (e) { console.error(e); }
    try { if (typeof renderDashboard === 'function') renderDashboard(); } catch (e) { console.error(e); }
    try { if (typeof renderExpenseAnalytics === 'function') renderExpenseAnalytics(); } catch (e) { console.error(e); }
    try { if (typeof refreshOpeningForm === 'function') refreshOpeningForm(); } catch (e) { console.error(e); }
    try {
      const analytics = $('analytics');
      if (analytics && analytics.classList.contains('active') && typeof window.renderAnalytics === 'function') window.renderAnalytics();
    } catch (e) { console.error(e); }
    try { renderPanel(); } catch (e) { console.error(e); }
  }

  function rentTarget() {
    try {
      const d = window.getHomeFinancialModeData && window.getHomeFinancialModeData();
      if (d && d.mode && Number(d.mode.rent) > 0) return Math.max(0, Math.round(Number(d.mode.rent)));
    } catch (e) {}
    try {
      const p = typeof currentVersion === 'function' && currentVersion() && currentVersion().params;
      if (p && Number(p.rentTarget) > 0) return Math.max(0, Math.round(Number(p.rentTarget)));
    } catch (e) {}
    return 0;
  }

  function recordPayment(options) {
    const opts = options || {};
    normalizeState(state);
    if (!state.balances) state.balances = {};
    if (!Array.isArray(state.expenses)) state.expenses = [];
    const paidDate = String(opts.paidDate || today()).slice(0, 10);
    if (!validDate(paidDate)) throw new Error('Укажи корректную дату оплаты.');
    const month = /^\d{4}-\d{2}$/.test(String(opts.month || '')) ? String(opts.month) : monthAfter(paidDate);
    const rawAmount = opts.amount != null && opts.amount !== '' ? Number(opts.amount) : rentTarget();
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) throw new Error('Сумма оплаты аренды должна быть больше нуля.');
    const amount = Math.round(rawAmount);
    if (amount <= 0) throw new Error('Сумма оплаты аренды должна быть больше нуля.');
    const duplicate = (state.rentPayments || []).find(p => p && String(p.month) === month && p.status !== 'cancelled');
    if (duplicate) throw new Error('Оплата аренды за ' + monthLabel(month) + ' уже отмечена. Повторное списание запрещено.');
    const balanceBefore = Math.round(Number(state.balances.rent) || 0);
    if (balanceBefore < amount) {
      throw new Error('На конверте «Аренда» недостаточно средств: доступно ' + (typeof fmt === 'function' ? fmt(balanceBefore) : balanceBefore + ' ₽') + ', нужно ' + (typeof fmt === 'function' ? fmt(amount) : amount + ' ₽') + '.');
    }
    const seq = nextEventSeq(state);
    const nowIso = new Date().toISOString();
    const suffix = Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    const paymentId = 'rentpay_' + suffix;
    const expenseId = 'rentexp_' + suffix;
    const balanceAfter = balanceBefore - amount;
    state.balances.rent = balanceAfter;
    const expense = {
      id: expenseId,
      kind: 'rentPayment',
      rentPaymentId: paymentId,
      rentMonth: month,
      date: paidDate,
      createdAt: nowIso,
      amount,
      accountKey: 'rent',
      accountName: 'Аренда',
      comment: String(opts.comment || '').trim() || ('Оплата аренды за ' + monthLabel(month)),
      categoryId: 'rent',
      categoryName: 'Аренда',
      subId: '',
      subName: '',
      tags: [],
      restoreReserve: false,
      debtIncrease: 0,
      debtAccountKey: 'rent',
      debtAccountRecorded: false,
      balanceBefore,
      balanceAfter
    };
    const payment = {
      id: paymentId,
      month,
      amount,
      paidDate,
      paidEventSeq: seq,
      status: 'paid',
      expenseId,
      createdAt: nowIso,
      comment: String(opts.comment || '').trim(),
      cancelledAt: null,
      refundEventSeq: null,
      refundCreatedAt: null,
      cancelReason: '',
      refundBalanceBefore: null,
      refundBalanceAfter: null,
      paidBalanceBefore: balanceBefore,
      paidBalanceAfter: balanceAfter
    };
    state.expenses.push(expense);
    state.rentPayments.push(payment);
    persistState();
    return payment;
  }

  function cancelPayment(id, options) {
    const opts = options || {};
    normalizeState(state);
    const payment = (state.rentPayments || []).find(p => String(p.id) === String(id));
    if (!payment) throw new Error('Оплата аренды не найдена.');
    if (payment.status === 'cancelled') throw new Error('Оплата уже отменена. Повторный возврат денег запрещён.');
    const cancelledAt = String(opts.cancelledAt || opts.refundDate || today()).slice(0, 10);
    if (!validDate(cancelledAt)) throw new Error('Укажи корректную дату возврата.');
    if (cancelledAt < payment.paidDate) throw new Error('Дата возврата не может быть раньше даты оплаты.');
    if (!state.balances) state.balances = {};
    const seq = nextEventSeq(state);
    const before = Math.round(Number(state.balances.rent) || 0);
    const amount = Math.round(Number(payment.amount) || 0);
    const after = before + amount;
    state.balances.rent = after;
    payment.status = 'cancelled';
    payment.cancelledAt = cancelledAt;
    payment.refundEventSeq = seq;
    payment.refundCreatedAt = new Date().toISOString();
    payment.cancelReason = String(opts.reason || opts.cancelReason || '').trim();
    payment.refundBalanceBefore = before;
    payment.refundBalanceAfter = after;
    persistState();
    return payment;
  }

  function activePaymentForMonth(month) {
    normalizeState(state);
    return ((state && state.rentPayments) || []).find(p => p && String(p.month) === String(month) && p.status !== 'cancelled') || null;
  }

  function listPayments() {
    normalizeState(state);
    return ((state && state.rentPayments) || []).slice().sort((a, b) => {
      const d = String(b.paidDate || '').localeCompare(String(a.paidDate || ''));
      if (d) return d;
      return (Number(b.paidEventSeq) || 0) - (Number(a.paidEventSeq) || 0);
    });
  }

  /* ---------- UI ---------- */

  let pendingCancelId = null;

  function esc(v) {
    if (typeof escapeHtml === 'function') return escapeHtml(v);
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function money(v) {
    if (typeof fmt === 'function') return fmt(v);
    return String(Math.round(Number(v) || 0)) + ' ₽';
  }

  function toast(text) {
    if (typeof showToast === 'function') showToast(text);
  }

  function setModalStatus(id, text) {
    const el = $(id);
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('show', !!text);
  }

  function renderPanel() {
    const statusEl = $('rentPayStatus');
    const listEl = $('rentPayHistory');
    if (!statusEl && !listEl) return;
    const target = rentTarget();
    const balance = Math.max(0, Math.round(Number(state.balances && state.balances.rent) || 0));
    const targetMonth = monthAfter(today());
    const cov = currentCoverage(target, balance);
    if (statusEl) {
      if (cov.covered && cov.source === 'payment') {
        const p = ((state.rentPayments || []).find(x => String(x.id) === String(cov.paymentId))) || {};
        statusEl.textContent = 'Аренда за ' + monthLabel(targetMonth) + ' оплачена ' + (p.paidDate || '') + (p.amount ? ' · ' + money(p.amount) : '');
      } else if (cov.covered) {
        statusEl.textContent = 'Аренда за ' + monthLabel(targetMonth) + ' накоплена на конверте · ' + money(balance) + (target ? ' из ' + money(target) : '');
      } else {
        statusEl.textContent = 'Аренда за ' + monthLabel(targetMonth) + ' не оплачена · на конверте ' + money(balance) + (target ? ' из ' + money(target) : '');
      }
    }
    if (listEl) {
      const rows = listPayments();
      listEl.innerHTML = rows.length ? rows.map(p => {
        const cancelled = p.status === 'cancelled';
        const badge = cancelled
          ? '<em class="rent-pay-badge cancelled">Отменено</em>'
          : '<em class="rent-pay-badge paid">Оплачено</em>';
        const details = [
          monthLabel(p.month),
          'оплата ' + (p.paidDate || ''),
          money(p.amount),
          p.comment ? esc(p.comment) : ''
        ].filter(Boolean).join(' · ');
        const refund = cancelled
          ? '<small>Возврат ' + esc(p.cancelledAt || '') + ' · ' + money(p.amount) + ' вернулось на конверт' + (p.cancelReason ? ' · ' + esc(p.cancelReason) : '') + '</small>'
          : '<small>Исходный расход сохранён в истории · запись №' + esc(p.expenseId || '') + '</small>';
        return '<div class="rent-pay-row' + (cancelled ? ' cancelled' : '') + '" data-rent-payment="' + esc(p.id) + '">' +
          '<div class="rent-pay-main"><strong>' + esc(monthLabel(p.month)) + ' ' + badge + '</strong>' +
          '<span>' + details + '</span>' + refund + '</div>' +
          (cancelled ? '' : '<button type="button" class="secondary" data-rent-cancel="' + esc(p.id) + '">Отменить / вернуть</button>') +
          '</div>';
      }).join('') : '<div class="empty">Оплат аренды пока нет. Отметь оплату, когда передашь деньги за следующий месяц.</div>';
    }
  }

  function openPaymentModal() {
    const modal = $('rentPaymentModal');
    if (!modal) return;
    const d = today();
    const monthInput = $('rentPayMonth');
    if (monthInput) monthInput.value = monthAfter(d);
    const amountInput = $('rentPayAmount');
    if (amountInput) amountInput.value = String(rentTarget() || '');
    const dateInput = $('rentPayDate');
    if (dateInput) dateInput.value = d;
    const commentInput = $('rentPayComment');
    if (commentInput) commentInput.value = '';
    setModalStatus('rentPayModalStatus', '');
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
  }

  function closePaymentModal() {
    const modal = $('rentPaymentModal');
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    setModalStatus('rentPayModalStatus', '');
  }

  function submitPayment() {
    try {
      const month = $('rentPayMonth') ? $('rentPayMonth').value : '';
      const amount = $('rentPayAmount') ? $('rentPayAmount').value : '';
      const paidDate = $('rentPayDate') ? $('rentPayDate').value : today();
      const comment = $('rentPayComment') ? $('rentPayComment').value : '';
      recordPayment({ month, amount, paidDate, comment });
      closePaymentModal();
      refreshApp();
      toast('Оплата аренды отмечена');
    } catch (e) {
      setModalStatus('rentPayModalStatus', e && e.message ? e.message : 'Не удалось отметить оплату.');
    }
  }

  function openCancelModal(paymentId) {
    const modal = $('rentCancelModal');
    if (!modal) return;
    const p = ((state.rentPayments || []).find(x => String(x.id) === String(paymentId)));
    if (!p || p.status === 'cancelled') {
      toast('Оплата не найдена или уже отменена');
      renderPanel();
      return;
    }
    pendingCancelId = p.id;
    if ($('rentCancelSummary')) $('rentCancelSummary').textContent = monthLabel(p.month) + ' · ' + money(p.amount) + ' · оплата ' + (p.paidDate || '');
    if ($('rentCancelDate')) $('rentCancelDate').value = today() < p.paidDate ? p.paidDate : today();
    if ($('rentCancelReason')) $('rentCancelReason').value = '';
    setModalStatus('rentCancelModalStatus', '');
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
  }

  function closeCancelModal() {
    const modal = $('rentCancelModal');
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    pendingCancelId = null;
    setModalStatus('rentCancelModalStatus', '');
  }

  function submitCancel() {
    if (!pendingCancelId) return;
    try {
      const cancelledAt = $('rentCancelDate') ? $('rentCancelDate').value : today();
      const reason = $('rentCancelReason') ? $('rentCancelReason').value : '';
      cancelPayment(pendingCancelId, { cancelledAt, reason });
      closeCancelModal();
      refreshApp();
      toast('Оплата отменена, деньги возвращены на конверт «Аренда»');
    } catch (e) {
      setModalStatus('rentCancelModalStatus', e && e.message ? e.message : 'Не удалось отменить оплату.');
    }
  }

  function installStyles() {
    if ($('rentPaymentsStyles')) return;
    const style = document.createElement('style');
    style.id = 'rentPaymentsStyles';
    style.textContent = '.rent-payments-card{margin:12px 0 0;padding:12px;border:1px solid #2c4260;border-radius:14px;background:#101d30}' +
      '.rent-pay-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}' +
      '.rent-pay-head h3{margin:0 0 3px;font-size:15px}.rent-pay-head small{display:block;color:#a9b8cc;font-size:11px;line-height:1.4}' +
      '.rent-pay-history{display:grid;gap:8px}.rent-pay-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid #29384f}' +
      '.rent-pay-main{min-width:0;display:flex;flex-direction:column;gap:2px}.rent-pay-main strong{font-size:12px;color:#eef5ff}.rent-pay-main span{font-size:11px;color:#b7c5dc}.rent-pay-main small{font-size:10px;color:#8ea3c0;line-height:1.35}' +
      '.rent-pay-row.cancelled .rent-pay-main strong{color:#ffb29d}.rent-pay-badge{display:inline-block;margin-left:5px;padding:1px 6px;border-radius:999px;font-size:9px;font-weight:700;vertical-align:1px}' +
      '.rent-pay-badge.paid{background:#123d2e;color:#6dffb1}.rent-pay-badge.cancelled{background:#4b2020;color:#ffa18b}' +
      '.rent-pay-row button{flex:0 0 auto;padding:8px 10px!important;font-size:11px!important}';
    document.head.appendChild(style);
  }

  function wireUI() {
    installStyles();
    const openBtn = $('rentPayOpen');
    if (openBtn) {
      openBtn.addEventListener('click', openPaymentModal);
    }
    const submitBtn = $('rentPaySubmit');
    if (submitBtn) submitBtn.addEventListener('click', submitPayment);
    const cancelBtn = $('rentPayCancel');
    if (cancelBtn) cancelBtn.addEventListener('click', closePaymentModal);
    const closeBtn = $('rentPayClose');
    if (closeBtn) closeBtn.addEventListener('click', closePaymentModal);
    const paymentModal = $('rentPaymentModal');
    if (paymentModal) paymentModal.addEventListener('click', e => { if (e.target === paymentModal) closePaymentModal(); });
    const history = $('rentPayHistory');
    if (history) history.addEventListener('click', e => {
      const btn = e.target.closest && e.target.closest('[data-rent-cancel]');
      if (btn) openCancelModal(btn.dataset.rentCancel);
    });
    const cancelConfirm = $('rentCancelConfirm');
    if (cancelConfirm) cancelConfirm.addEventListener('click', submitCancel);
    const cancelDismiss = $('rentCancelDismiss');
    if (cancelDismiss) cancelDismiss.addEventListener('click', closeCancelModal);
    const cancelClose = $('rentCancelClose');
    if (cancelClose) cancelClose.addEventListener('click', closeCancelModal);
    const cancelModal = $('rentCancelModal');
    if (cancelModal) cancelModal.addEventListener('click', e => { if (e.target === cancelModal) closeCancelModal(); });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (paymentModal && !paymentModal.hidden) closePaymentModal();
      if (cancelModal && !cancelModal.hidden) closeCancelModal();
    });
  }

  normalizeState(state);
  wireUI();
  renderPanel();

  const origRenderDashboard = window.renderDashboard;
  if (typeof origRenderDashboard === 'function') {
    window.renderDashboard = function () {
      const result = origRenderDashboard.apply(this, arguments);
      try { renderPanel(); } catch (e) { console.error(e); }
      return result;
    };
  }
  const origShowPage = window.showPage;
  if (typeof origShowPage === 'function') {
    window.showPage = function (id) {
      const result = origShowPage.apply(this, arguments);
      try { renderPanel(); } catch (e) { console.error(e); }
      return result;
    };
  }

  window.RentPayments = {
    today,
    monthAfter,
    monthLabel,
    dateStr,
    normalizeState,
    nextEventSeq,
    maxExistingEventSeq,
    paymentActiveAt,
    coverageAt,
    currentCoverage,
    activePaymentForMonth,
    listPayments,
    recordPayment,
    cancelPayment,
    renderPanel,
    refresh: refreshApp
  };
})();

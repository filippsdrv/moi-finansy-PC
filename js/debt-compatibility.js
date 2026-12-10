/*
 * Compatibility adapter between the legacy debt UI model and the new debtOperations model.
 * Pure state transformations. No localStorage or DOM access.
 * Financial effects are applied exactly once by DebtOperationLifecycle; legacy arrays are shadows.
 */
(function (root, factory) {
  const lifecycle = typeof module === 'object' && module.exports
    ? require('./debt-operation-lifecycle-v2.js')
    : root.DebtOperationLifecycle;
  const api = factory(lifecycle);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DebtCompatibilityAdapter = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Lifecycle) {
  'use strict';
  if (!Lifecycle) throw new Error('DebtOperationLifecycle должен быть загружен до адаптера.');
  const clone = value => typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
  const arr = value => Array.isArray(value) ? value : [];
  const round = value => Math.round(Number(value));
  const now = () => new Date().toISOString();
  const id = prefix => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const typeForDirection = direction => direction === 'owed' ? 'borrow' : 'lend';
  const paymentDirection = type => ({ borrow: 'borrowing', lend: 'lending', repay: 'owed', receive: 'receivable' })[type];
  const operationDirection = type => (type === 'borrow' || type === 'repay') ? 'owed' : 'receivable';

  function ensureState(state) {
    if (!state || typeof state !== 'object') throw new TypeError('Не передано состояние приложения.');
    state.debts = arr(state.debts);
    state.debtPayments = arr(state.debtPayments);
    state.transfers = arr(state.transfers);
    state.debtOperations = arr(state.debtOperations);
    state.debtContacts = arr(state.debtContacts);
    return state;
  }
  function findDebt(state, debtId) {
    const d = state.debts.find(x => x && String(x.id) === String(debtId));
    if (!d) throw new Error(`Долг ${debtId} не найден.`);
    return d;
  }
  function findOperationForPayment(state, paymentId) {
    return state.debtOperations.find(op => op && String(op.legacyPaymentId || op.paymentId || '') === String(paymentId));
  }
  function syncDebt(state, debtId) {
    const debt = findDebt(state, debtId);
    const result = Lifecycle.calculateDebtRemaining(debt, state.debtOperations);
    debt.remaining = result.remaining;
    debt.balanceCalculationStatus = result.status;
    return debt;
  }
  function makeLegacyPayment(operation, debt, extra = {}) {
    return {
      id: extra.id || id('pay'), debtId: debt.id,
      direction: paymentDirection(operation.type), amount: round(operation.amount),
      date: operation.date || (operation.createdAt || now()).slice(0, 10),
      comment: operation.comment || '', accountKey: operation.accountKey,
      createdAt: operation.createdAt || now(), compatibilityOperationId: operation.id,
      ...extra
    };
  }
  function makeTransfer(operation, debt, payment) {
    const common = { id: id('debttr'), debtId: debt.id, paymentId: payment.id, operationId: operation.id,
      amount: round(operation.amount), date: payment.date, comment: payment.comment || '', createdAt: operation.createdAt || now() };
    if (operation.type === 'borrow') return { ...common, type: 'borrowing', creditor: debt.name, toKey: operation.accountKey, toName: operation.accountKey };
    if (operation.type === 'lend') return { ...common, type: 'lending', debtor: debt.name, fromKey: operation.accountKey, fromName: operation.accountKey };
    if (operation.type === 'repay') return { ...common, type: 'debtPayment', fromKey: operation.accountKey, fromName: operation.accountKey };
    return { ...common, type: 'debtReceived', toKey: operation.accountKey, toName: operation.accountKey };
  }
  function runOperation(state, input, options = {}) {
    const result = Lifecycle.createDebtOperation(state, { ...input, id: input.id || id('op'), createdAt: input.createdAt || now() });
    const next = ensureState(result.state);
    const debt = findDebt(next, input.debtId);
    const operation = result.operation;
    const payment = makeLegacyPayment(operation, debt, { ...(options.payment || {}), compatibilityOperationId: operation.id });
    next.debtPayments.push(payment);
    const transfer = makeTransfer(operation, debt, payment);
    next.transfers.push(transfer);
    operation.legacyPaymentId = payment.id;
    operation.legacyTransferId = transfer.id;
    syncDebt(next, debt.id);
    return { state: next, operation, payment, transfer, debt: findDebt(next, debt.id) };
  }

  function createDebt(inputState, input) {
    const state = ensureState(clone(inputState));
    const amount = round(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('Сумма долга должна быть больше нуля.');
    if (!input.name || !String(input.name).trim()) throw new Error('Укажи имя или название.');
    const mode = input.mode || 'legacy';
    const direction = input.direction || 'owed';
    if (mode === 'borrowed' && direction !== 'owed') throw new Error('Получение займа относится к долгу, который ты должен.');
    if (mode === 'paid' && direction !== 'owed') throw new Error('Ранее отданный долг должен иметь направление «Я должен».');
    const contactId = input.contactId ? String(input.contactId) : id('contact');
    let contact = state.debtContacts.find(c => String(c.id) === contactId);
    if (input.contactId && !contact) throw new Error('Выбранный должник не найден. Обнови список и попробуй снова.');
    const existingContactDebt = contact && state.debts.find(d => String(d.contactId || '') === contactId);
    const contactDirection = contact && (contact.direction || (existingContactDebt && existingContactDebt.direction));
    if (contactDirection && contactDirection !== direction) throw new Error('У выбранного должника другое направление долга. Выбери должника с таким же направлением.');
    if (contact) {
      contact.direction = contactDirection || direction;
      contact.type = input.type || contact.type || 'person';
      contact.name = String(input.name).trim();
    } else {
      contact = { id: contactId, name: String(input.name).trim(), type: input.type || 'person', direction, createdAt: now(), sourceDebtIds: [] };
      state.debtContacts.push(contact);
    }
    const debt = {
      id: input.id || id('debt'), contactId, name: contact.name, direction,
      type: contact.type || input.type || 'person', original: amount,
      openingBalance: mode === 'borrowed' ? 0 : (mode === 'paid' ? 0 : amount),
      initialRemaining: mode === 'borrowed' ? 0 : (mode === 'paid' ? 0 : amount),
      remaining: mode === 'borrowed' ? 0 : (mode === 'paid' ? 0 : amount),
      due: input.due || '', note: input.note || '', date: input.date || now().slice(0, 10), createdAt: input.createdAt || now(),
      balanceCalculationStatus: mode === 'legacy' ? 'legacy_baseline_frozen' : 'calculated'
    };
    state.debts.push(debt);
    if (mode === 'legacy') return { state, debt, operation: null, payment: null, transfer: null };
    if (!input.accountKey) throw new Error('Для операции необходимо выбрать счёт.');
    if (mode === 'paid') {
      // Preserve the old convention: this records a previously settled debt, without replaying money.
      const payment = { id: id('pay'), debtId: debt.id, direction: 'owed', amount, date: input.date || now().slice(0, 10),
        comment: input.comment || 'Старый долг уже отдан', accountKey: input.accountKey, createdAt: now(),
        status: 'legacy', legacyReadOnly: true, auditOnly: true, affectsBalance: false, affectsDebtBalance: false };
      state.debtPayments.push(payment);
      state.debtOperations.push({ id: id('legacyop'), debtId: debt.id, type: 'repay', amount, date: payment.date,
        comment: payment.comment, accountKey: input.accountKey, createdAt: payment.createdAt, status: 'legacy',
        legacyPaymentId: payment.id, legacyReadOnly: true, auditOnly: true, affectsBalance: false, affectsDebtBalance: false });
      return { state, debt, operation: null, payment, transfer: null };
    }
    const type = mode === 'borrowed' ? 'borrow' : (direction === 'owed' ? 'borrow' : 'lend');
    const result = runOperation(state, { debtId: debt.id, type, amount, accountKey: input.accountKey,
      date: input.date, comment: input.comment || (mode === 'borrowed' ? 'Получен заём' : ''), createdAt: now() });
    result.debt.original = amount;
    result.debt.openingBalance = 0;
    result.debt.initialRemaining = 0;
    result.debt.remaining = amount;
    return result;
  }

  function createPayment(inputState, input) {
    const state = ensureState(clone(inputState));
    const debt = findDebt(state, input.debtId);
    const type = input.type || (debt.direction === 'owed' ? 'repay' : 'receive');
    if (type !== 'repay' && type !== 'receive') throw new Error('Для существующего долга платёж должен быть repay или receive.');
    return runOperation(state, { ...input, type, id: input.operationId || id('op'), createdAt: input.createdAt || now() }, { payment: input.payment || {} });
  }

  function editPayment(inputState, paymentId, changes) {
    const state = ensureState(clone(inputState));
    const payment = state.debtPayments.find(p => p && String(p.id) === String(paymentId));
    if (!payment) throw new Error(`Платёж ${paymentId} не найден.`);
    const operation = findOperationForPayment(state, paymentId);
    if (!operation || operation.legacyReadOnly || operation.auditOnly || operation.status === 'legacy') {
      throw new Error('Эту историческую запись нельзя автоматически пересчитать: денежный эффект не подтверждён.');
    }
    const result = Lifecycle.editDebtOperation(state, operation.id, {
      amount: changes.amount == null ? operation.amount : changes.amount,
      date: changes.date == null ? operation.date : changes.date,
      comment: changes.comment == null ? operation.comment : changes.comment,
      accountKey: changes.accountKey == null ? operation.accountKey : changes.accountKey,
      type: changes.type == null ? operation.type : changes.type
    }, changes.updatedAt || now());
    const next = ensureState(result.state);
    const op = next.debtOperations.find(x => String(x.id) === String(operation.id));
    const p = next.debtPayments.find(x => String(x.id) === String(paymentId));
    Object.assign(p, { amount: round(op.amount), date: op.date, comment: op.comment || '', accountKey: op.accountKey, updatedAt: op.updatedAt });
    const transfer = next.transfers.find(t => String(t.operationId || '') === String(op.id) || String(t.paymentId || '') === String(p.id));
    if (transfer) Object.assign(transfer, { amount: round(op.amount), date: op.date, comment: op.comment || '', updatedAt: op.updatedAt });
    syncDebt(next, op.debtId);
    return { state: next, operation: op, payment: p, debt: findDebt(next, op.debtId) };
  }

  function cancelPayment(inputState, paymentId, cancelledAt) {
    const state = ensureState(clone(inputState));
    const payment = state.debtPayments.find(p => p && String(p.id) === String(paymentId));
    if (!payment) throw new Error(`Платёж ${paymentId} не найден.`);
    const operation = findOperationForPayment(state, paymentId);
    if (!operation || operation.legacyReadOnly || operation.auditOnly || operation.status === 'legacy') {
      throw new Error('Эту историческую запись нельзя отменить автоматически: денежный эффект не подтверждён.');
    }
    const result = Lifecycle.cancelDebtOperation(state, operation.id, cancelledAt || now());
    const next = ensureState(result.state);
    const op = next.debtOperations.find(x => String(x.id) === String(operation.id));
    const p = next.debtPayments.find(x => String(x.id) === String(paymentId));
    p.status = 'cancelled'; p.cancelledAt = op.cancelledAt;
    const transfer = next.transfers.find(t => String(t.operationId || '') === String(op.id) || String(t.paymentId || '') === String(p.id));
    if (transfer) { transfer.status = 'cancelled'; transfer.reversedAt = op.cancelledAt; }
    syncDebt(next, op.debtId);
    return { state: next, operation: op, payment: p, debt: findDebt(next, op.debtId) };
  }

  function editDebtMetadata(inputState, debtId, changes) {
    const state = ensureState(clone(inputState));
    const debt = findDebt(state, debtId);
    if (changes.name != null) {
      const name = String(changes.name).trim();
      if (!name) throw new Error('Название не может быть пустым.');
      debt.name = name;
      const contact = state.debtContacts.find(c => String(c.id) === String(debt.contactId || ''));
      if (contact) { contact.name = name; state.debts.filter(d => String(d.contactId || '') === String(contact.id)).forEach(d => { d.name = name; }); }
    }
    if (changes.type != null) { debt.type = changes.type; const contact = state.debtContacts.find(c => String(c.id) === String(debt.contactId || '')); if (contact) { contact.type = changes.type; state.debts.filter(d => String(d.contactId || '') === String(contact.id)).forEach(d => { d.type = changes.type; }); } }
    if (changes.due != null) debt.due = changes.due;
    if (changes.note != null) debt.note = changes.note;
    if (changes.direction != null && changes.direction !== debt.direction) {
      if (state.debtOperations.some(op => String(op.debtId) === String(debtId) && op.status !== 'cancelled')) {
        throw new Error('Нельзя менять направление долга после появления операций. Создай отдельную запись.');
      }
      debt.direction = changes.direction;
    }
    // The legacy edit dialog used to directly overwrite remaining. That is unsafe once an operation ledger exists.
    if (changes.remaining != null && round(changes.remaining) !== round(debt.remaining)) {
      throw new Error('Остаток нельзя редактировать вручную: он рассчитывается из начального остатка и журнала операций.');
    }
    return { state, debt };
  }

  function archiveDebt(inputState, debtId, archivedAt) {
    const state = ensureState(clone(inputState));
    const debt = findDebt(state, debtId);
    debt.archivedAt = archivedAt || now();
    debt.status = 'archived';
    // Keep all linked payments, operations and transfers as audit history.
    return { state, debt };
  }

  return { createDebt, createPayment, editPayment, cancelPayment, editDebtMetadata, archiveDebt, syncDebt, ensureState };
});

/*
 * Debt operation lifecycle for moi-finansy.
 * Pure state transformations: clone input, validate, return new state.
 * Never writes localStorage or touches the DOM.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DebtOperationLifecycle = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CENT = 1;
  const roundMoney = value => Math.round((Number(value) + Number.EPSILON) * CENT) / CENT;
  const money = value => {
    const n = Number(value);
    if (!Number.isFinite(n)) throw new TypeError('Сумма должна быть числом.');
    return roundMoney(n);
  };
  const clone = value => typeof structuredClone === 'function'
    ? structuredClone(value) : JSON.parse(JSON.stringify(value));
  const array = value => Array.isArray(value) ? value : [];
  const VALID_TYPES = new Set(['borrow', 'lend', 'repay', 'receive']);

  function getDebt(state, debtId) {
    const debt = array(state.debts).find(d => d && String(d.id) === String(debtId));
    if (!debt) throw new Error(`Долг ${debtId} не найден.`);
    return debt;
  }

  function resolveAccount(state, accountKey) {
    if (!accountKey || typeof accountKey !== 'string') {
      throw new Error('Для операции необходимо выбрать счёт.');
    }
    if (accountKey.startsWith('custom:')) {
      const account = array(state.customAccounts).find(a => a && String(a.id) === accountKey.slice(7));
      if (!account) throw new Error(`Пользовательский счёт ${accountKey} не найден.`);
      return { object: account, field: 'balance', key: accountKey };
    }
    if (!state.balances || !Object.prototype.hasOwnProperty.call(state.balances, accountKey)) {
      throw new Error(`Счёт ${accountKey} не найден.`);
    }
    return { object: state.balances, field: accountKey, key: accountKey };
  }

  function deltaForDebt(type, amount) {
    if (type === 'borrow' || type === 'lend') return amount;
    return -amount;
  }

  function deltaForAccount(type, amount) {
    if (type === 'borrow' || type === 'receive') return amount;
    return -amount;
  }

  function expectedDirection(type) {
    return (type === 'borrow' || type === 'repay') ? 'owed' : 'receivable';
  }

  function assertCompatible(debt, type) {
    if (!VALID_TYPES.has(type)) throw new Error(`Неизвестный тип операции: ${type}.`);
    if (debt.direction !== expectedDirection(type)) {
      throw new Error(`Операция ${type} несовместима с направлением долга ${debt.direction}.`);
    }
  }

  function applyEffects(state, operation, sign) {
    const debt = getDebt(state, operation.debtId);
    const amount = money(operation.amount);
    assertCompatible(debt, operation.type);
    if (amount <= 0) throw new Error('Сумма операции должна быть больше нуля.');

    const debtDelta = deltaForDebt(operation.type, amount) * sign;
    const currentRemaining = money(debt.remaining);
    const nextRemaining = roundMoney(currentRemaining + debtDelta);
    if (nextRemaining < -0.009) {
      throw new Error('Операция превышает остаток долга.');
    }
    debt.remaining = Math.max(0, nextRemaining);

    if (operation.affectsBalance !== false) {
      const account = resolveAccount(state, operation.accountKey);
      const currentBalance = money(account.object[account.field] || 0);
      const accountDelta = deltaForAccount(operation.type, amount) * sign;
      const nextBalance = roundMoney(currentBalance + accountDelta);
      if (nextBalance < -0.009) {
        throw new Error('На выбранном счёте недостаточно денег. Изменения не сохранены.');
      }
      account.object[account.field] = Math.max(0, nextBalance);
    }
  }

  function validateOperationInput(state, input) {
    if (!input || typeof input !== 'object') throw new TypeError('Не передана операция.');
    const debt = getDebt(state, input.debtId);
    assertCompatible(debt, input.type);
    const amount = money(input.amount);
    if (amount <= 0) throw new Error('Сумма операции должна быть больше нуля.');
    if (input.affectsBalance !== false) resolveAccount(state, input.accountKey);
    return { ...clone(input), amount, status: 'active', affectsBalance: input.affectsBalance !== false };
  }

  function createDebtOperation(inputState, inputOperation) {
    const state = clone(inputState);
    if (!Array.isArray(state.debtOperations)) state.debtOperations = [];
    const operation = validateOperationInput(state, inputOperation);
    if (!operation.id) operation.id = `op_${Date.now()}_${state.debtOperations.length + 1}`;
    if (state.debtOperations.some(op => String(op.id) === String(operation.id))) {
      throw new Error(`ID операции уже существует: ${operation.id}.`);
    }
    applyEffects(state, operation, 1);
    state.debtOperations.push({
      ...operation,
      createdAt: operation.createdAt || new Date().toISOString(),
      updatedAt: null,
      cancelledAt: null
    });
    return { state, operation: state.debtOperations[state.debtOperations.length - 1] };
  }

  function cancelDebtOperation(inputState, operationId, cancelledAt) {
    const state = clone(inputState);
    const operation = array(state.debtOperations).find(op => op && String(op.id) === String(operationId));
    if (!operation) throw new Error(`Операция ${operationId} не найдена.`);
    if (operation.legacyReadOnly || operation.auditOnly || operation.status === 'legacy') {
      throw new Error('Историческую legacy-операцию нельзя отменять автоматически: её денежный эффект не подтверждён.');
    }
    if (operation.status === 'cancelled' || operation.cancelledAt) {
      return { state, alreadyCancelled: true, operation };
    }
    applyEffects(state, operation, -1);
    operation.status = 'cancelled';
    operation.cancelledAt = cancelledAt || new Date().toISOString();
    operation.updatedAt = operation.cancelledAt;
    return { state, alreadyCancelled: false, operation };
  }

  function editDebtOperation(inputState, operationId, changes, updatedAt) {
    const state = clone(inputState);
    const operation = array(state.debtOperations).find(op => op && String(op.id) === String(operationId));
    if (!operation) throw new Error(`Операция ${operationId} не найдена.`);
    if (operation.legacyReadOnly || operation.auditOnly || operation.status === 'legacy') {
      throw new Error('Историческую legacy-операцию нельзя редактировать автоматически: её денежный эффект не подтверждён.');
    }
    if (operation.status === 'cancelled' || operation.cancelledAt) {
      throw new Error('Отменённую операцию нельзя редактировать. Создай новую операцию.');
    }

    // Work only on a clone. Any failure throws away the clone and leaves caller state untouched.
    applyEffects(state, operation, -1);
    const replacement = validateOperationInput(state, { ...operation, ...clone(changes), id: operation.id });
    applyEffects(state, replacement, 1);
    Object.assign(operation, replacement, {
      createdAt: operation.createdAt || null,
      updatedAt: updatedAt || new Date().toISOString(),
      cancelledAt: null
    });
    return { state, operation };
  }

  function calculateDebtRemaining(debt, operations) {
    if (!debt || !Array.isArray(operations)) throw new TypeError('Нужны долг и массив операций.');
    let remaining = Math.round(money(debt.openingBalance != null ? debt.openingBalance : debt.remaining) + money(debt.balanceAdjustment || 0));
    const relevant = operations.filter(op => op && String(op.debtId) === String(debt.id)
      && op.status !== 'cancelled' && !op.cancelledAt && op.affectsDebtBalance !== false);
    for (const operation of relevant) {
      assertCompatible(debt, operation.type);
      const amount = money(operation.amount);
      if (amount <= 0) continue;
      remaining = roundMoney(remaining + deltaForDebt(operation.type, amount));
    }
    if (remaining < -0.009) return { remaining: 0, status: 'overpaid' };
    return { remaining: Math.max(0, remaining), status: 'calculated' };
  }

  return { createDebtOperation, editDebtOperation, cancelDebtOperation, calculateDebtRemaining };
});

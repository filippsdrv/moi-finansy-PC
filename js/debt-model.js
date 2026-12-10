/*
 * Debt model migration prototype for moi-finansy.
 * Pure functions only: no localStorage, DOM, network, or balance mutation.
 * This module intentionally preserves legacy arrays as-is and never posts money.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DebtModelMigration = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MIGRATION_VERSION = 1;
  const CENT = 1;
  const roundMoney = value => Math.round((Number(value) + Number.EPSILON) * CENT) / CENT;
  const finiteMoney = value => Number.isFinite(Number(value)) ? roundMoney(Number(value)) : 0;
  const norm = value => String(value == null ? '' : value).trim().toLocaleLowerCase('ru-RU').replace(/\s+/g, ' ');
  const stablePart = value => encodeURIComponent(String(value == null ? '' : value)).replace(/%/g, '_');
  const arr = value => Array.isArray(value) ? value : [];

  function clone(value) {
    if (typeof structuredClone === 'function') return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  function contactSuggestionKey(debt) {
    return `${norm(debt && debt.type) || 'unknown'}::${norm(debt && debt.name)}`;
  }

  function operationTypeForPayment(payment, debt) {
    const direction = payment && payment.direction;
    if (direction === 'borrowing') return 'borrow';
    if (direction === 'receivable') return 'receive';
    if (direction === 'owed') return 'repay';
    if (direction === 'lend') return 'lend';
    if (debt && debt.direction === 'receivable') return 'receive';
    if (debt && debt.direction === 'owed') return 'repay';
    return 'unknown';
  }

  function transferTypeForLegacy(transfer) {
    if (transfer && transfer.type === 'borrowing') return 'borrow';
    if (transfer && transfer.type === 'debtPayment') return 'repay';
    return null;
  }

  function isReversed(record) {
    return Boolean(record && (record.reversedAt || record.cancelledAt || record.canceledAt || record.status === 'cancelled' || record.status === 'canceled'));
  }

  function operationFromPayment(payment, debtById) {
    const debt = debtById.get(String(payment.debtId));
    const type = operationTypeForPayment(payment, debt);
    const amount = finiteMoney(payment.amount);
    const accountKey = payment.accountKey || null;
    // Legacy debtPayments entries from saveDebtPayment affect the account balance.
    // Entries without accountKey cannot be proven to have a reversible account effect.
    const affectsBalance = Boolean(accountKey) && amount > 0;
    return {
      id: `op_payment_${stablePart(payment.id)}`,
      legacyPaymentId: payment.id,
      legacyTransferId: null,
      debtId: payment.debtId || null,
      type,
      amount,
      accountKey,
      date: payment.date || null,
      comment: payment.comment || '',
      status: isReversed(payment) ? 'cancelled' : 'active',
      affectsBalance,
      balanceEffectConfidence: affectsBalance ? 'inferred_from_accountKey' : 'unknown',
      createdAt: payment.createdAt || null,
      updatedAt: payment.updatedAt || null,
      source: 'debtPayments'
    };
  }

  function paymentMatchesTransfer(payment, transfer) {
    if (!payment || !transfer) return false;
    if (transfer.paymentId != null && String(transfer.paymentId) === String(payment.id)) return true;
    if (String(payment.debtId || '') !== String(transfer.debtId || '')) return false;
    const expectedTransferType = payment.direction === 'borrowing' ? 'borrowing'
      : (payment.direction === 'owed' ? 'debtPayment' : null);
    if (!expectedTransferType || transfer.type !== expectedTransferType) return false;
    if (Math.abs(finiteMoney(payment.amount) - finiteMoney(transfer.amount)) > 0.009) return false;
    if (payment.date && transfer.date && String(payment.date) !== String(transfer.date)) return false;
    const transferAccount = transfer.toKey || transfer.fromKey || null;
    return !payment.accountKey || !transferAccount || String(payment.accountKey) === String(transferAccount);
  }

  function operationFromTransfer(transfer, debtById) {
    const type = transferTypeForLegacy(transfer);
    const amount = finiteMoney(transfer.amount);
    const accountKey = type === 'borrow' ? (transfer.toKey || null) : (transfer.fromKey || null);
    return {
      id: `op_transfer_${stablePart(transfer.id)}`,
      legacyPaymentId: null,
      legacyTransferId: transfer.id,
      debtId: transfer.debtId || null,
      type: type || 'unknown',
      amount,
      accountKey,
      date: transfer.date || null,
      comment: transfer.comment || '',
      status: isReversed(transfer) ? 'cancelled' : 'active',
      affectsBalance: Boolean(accountKey) && amount > 0,
      balanceEffectConfidence: accountKey && amount > 0 ? 'inferred_from_transfer_type' : 'unknown',
      createdAt: transfer.createdAt || null,
      updatedAt: transfer.updatedAt || null,
      source: 'transfers',
      orphanDebt: !debtById.has(String(transfer.debtId))
    };
  }

  function migrateDebtState(inputState) {
    if (!inputState || typeof inputState !== 'object' || Array.isArray(inputState)) {
      throw new TypeError('Ожидается объект состояния приложения.');
    }
    const state = clone(inputState);
    const existingVersion = Number(state.debtModelMigrationVersion || 0);
    if (existingVersion >= MIGRATION_VERSION && Array.isArray(state.debtContacts) && Array.isArray(state.debtOperations)) {
      return { state, report: { alreadyMigrated: true, version: existingVersion, errors: [], warnings: [], counts: countState(state) } };
    }

    const debts = arr(state.debts);
    const payments = arr(state.debtPayments);
    const transfers = arr(state.transfers);
    const errors = [];
    const warnings = [];
    const debtById = new Map();
    const debtContacts = [];
    const newDebts = [];
    const seenDebtIds = new Set();
    const contactSuggestionCounts = new Map();

    for (const debt of debts) {
      if (!debt || debt.id == null || String(debt.id).trim() === '') {
        errors.push({ code: 'debt_missing_id', message: 'Долг без ID не перенесён в новую модель.', debt });
        continue;
      }
      const id = String(debt.id);
      if (seenDebtIds.has(id)) {
        errors.push({ code: 'duplicate_debt_id', id, message: 'Обнаружен повторяющийся ID долга; миграция требует ручной проверки.' });
        continue;
      }
      seenDebtIds.add(id);
      debtById.set(id, debt);
      const contactId = `contact_legacy_${stablePart(id)}`;
      const suggestionKey = contactSuggestionKey(debt);
      contactSuggestionCounts.set(suggestionKey, (contactSuggestionCounts.get(suggestionKey) || 0) + 1);
      debtContacts.push({
        id: contactId,
        name: String(debt.name || 'Без названия'),
        type: debt.type || 'other',
        direction: debt.direction || 'owed',
        sourceDebtIds: [id],
        matchSuggestionKey: suggestionKey,
        needsContactMergeReview: false,
        createdAt: debt.createdAt || null,
        migrationSource: 'legacy_debt'
      });
      newDebts.push({
        ...clone(debt),
        id,
        contactId,
        initialRemaining: finiteMoney(debt.remaining),
        legacyOriginal: finiteMoney(debt.original),
        remaining: finiteMoney(debt.remaining),
        balanceCalculationStatus: 'legacy_remaining_preserved',
        migrationSource: 'legacy_debt'
      });
      if (!['owed', 'receivable'].includes(debt.direction)) {
        warnings.push({ code: 'unknown_debt_direction', debtId: id, value: debt.direction || null });
      }
      if (finiteMoney(debt.remaining) < 0 || finiteMoney(debt.original) < 0) {
        warnings.push({ code: 'negative_debt_amount', debtId: id, original: debt.original, remaining: debt.remaining });
      }
    }

    for (const [key, count] of contactSuggestionCounts) {
      if (count > 1 && key !== 'other::') {
        const affected = debtContacts.filter(c => c.matchSuggestionKey === key);
        affected.forEach(c => { c.needsContactMergeReview = true; });
        warnings.push({ code: 'possible_duplicate_contact', matchSuggestionKey: key, contactIds: affected.map(c => c.id), message: 'Совпадение имени и категории — только подсказка, контакты автоматически не объединялись.' });
      }
    }

    const debtIdToContactId = new Map(newDebts.map(d => [String(d.id), d.contactId]));
    const debtOperations = [];
    const matchedTransferIds = new Set();
    const paymentIds = new Set();

    for (const payment of payments) {
      if (!payment || payment.id == null) {
        errors.push({ code: 'payment_missing_id', message: 'Платёж без ID сохранён в legacy-массиве, но не перенесён в операции.', payment });
        continue;
      }
      const pid = String(payment.id);
      if (paymentIds.has(pid)) {
        errors.push({ code: 'duplicate_payment_id', id: pid, message: 'Повторяющийся ID платежа требует ручной проверки.' });
        continue;
      }
      paymentIds.add(pid);
      const operation = operationFromPayment(payment, debtById);
      if (operation.debtId && !debtIdToContactId.has(String(operation.debtId))) {
        operation.orphanDebt = true;
        warnings.push({ code: 'payment_orphan_debt', paymentId: pid, debtId: operation.debtId });
      }
      const transferCandidates = transfers.filter(t => t && t.id != null && !matchedTransferIds.has(String(t.id)) && paymentMatchesTransfer(payment, t));
      // Only auto-link a transfer when the relationship is unambiguous. Matching by
      // debt + amount + date + account can collide when identical payments exist.
      const linkedTransfer = transferCandidates.length === 1 ? transferCandidates[0] : null;
      if (linkedTransfer) {
        operation.legacyTransferId = linkedTransfer.id;
        operation.status = isReversed(payment) || isReversed(linkedTransfer) ? 'cancelled' : 'active';
        matchedTransferIds.add(String(linkedTransfer.id));
      } else if (transferCandidates.length > 1) {
        warnings.push({ code: 'ambiguous_payment_transfer_match', paymentId: pid, candidateTransferIds: transferCandidates.map(t => t.id), message: 'Найдено несколько подходящих движений; связь не назначена автоматически.' });
      }
      debtOperations.push(operation);
      if (!operation.affectsBalance) {
        warnings.push({ code: 'operation_balance_effect_unknown', operationId: operation.id, message: 'Не подтверждено, что у операции есть обратимое движение по счёту.' });
      }
    }

    const transferIds = new Set();
    for (const transfer of transfers) {
      if (!transfer || !['borrowing', 'debtPayment'].includes(transfer.type)) continue;
      if (transfer.id == null) {
        errors.push({ code: 'transfer_missing_id', message: 'Связанное движение без ID сохранено в legacy-массиве, но не перенесено.' });
        continue;
      }
      const tid = String(transfer.id);
      if (transferIds.has(tid)) {
        errors.push({ code: 'duplicate_transfer_id', id: tid, message: 'Повторяющийся ID движения требует ручной проверки.' });
        continue;
      }
      transferIds.add(tid);
      if (matchedTransferIds.has(tid)) continue;
      const operation = operationFromTransfer(transfer, debtById);
      if (operation.orphanDebt) warnings.push({ code: 'transfer_orphan_debt', transferId: tid, debtId: operation.debtId });
      warnings.push({ code: 'transfer_without_matched_payment', transferId: tid, debtId: operation.debtId, message: 'Движение перенесено отдельно, так как соответствующий платёж не найден.' });
      debtOperations.push(operation);
    }

    // No balances are read-modified-written. Keep all old arrays byte-for-byte equivalent in value.
    state.debtContacts = debtContacts;
    state.debts = newDebts;
    state.debtOperations = debtOperations;
    state.debtModelMigrationVersion = MIGRATION_VERSION;

    const report = {
      alreadyMigrated: false,
      version: MIGRATION_VERSION,
      counts: countState(state),
      sourceCounts: { debts: debts.length, debtPayments: payments.length, transfers: transfers.length },
      warnings,
      errors,
      moneyMutationPerformed: false,
      legacyArraysPreservedAsData: ['debtPayments', 'transfers'],
      note: 'Счета и денежные балансы не менялись. Сопоставление контактов не объединяет записи автоматически.'
    };
    return { state, report };
  }

  function countState(state) {
    return {
      debts: arr(state.debts).length,
      debtContacts: arr(state.debtContacts).length,
      debtPayments: arr(state.debtPayments).length,
      debtOperations: arr(state.debtOperations).length,
      transfers: arr(state.transfers).length
    };
  }

  function calculateDebtRemaining(debt, operations) {
    if (!debt || !Array.isArray(operations)) throw new TypeError('Нужны долг и массив операций.');
    const initial = finiteMoney(debt.original);
    let remaining = initial;
    const relevant = operations.filter(op => String(op.debtId) === String(debt.id) && op.status !== 'cancelled');
    for (const op of relevant) {
      const amount = finiteMoney(op.amount);
      if (amount <= 0) continue;
      if (op.type === 'repay' && debt.direction === 'owed') remaining -= amount;
      else if (op.type === 'receive' && debt.direction === 'receivable') remaining -= amount;
      else if (op.type === 'borrow' && debt.direction === 'owed') {
        // For an explicitly recorded initial loan, it may already be included in original.
        // This operation must not be blindly applied to a legacy debt without a baseline policy.
        return { remaining: null, status: 'needs_baseline_policy', reason: 'Операция borrow может быть уже включена в исходную сумму долга.' };
      } else if (op.type === 'lend' && debt.direction === 'receivable') {
        return { remaining: null, status: 'needs_baseline_policy', reason: 'Операция lend может быть уже включена в исходную сумму долга.' };
      }
    }
    return { remaining: Math.max(0, roundMoney(remaining)), status: remaining < -0.009 ? 'overpaid' : 'calculated' };
  }

  function validateMigratedState(originalState, migratedState) {
    const errors = [];
    const originalBalances = JSON.stringify(originalState.balances || {});
    const migratedBalances = JSON.stringify(migratedState.balances || {});
    const originalCustom = JSON.stringify(originalState.customAccounts || []);
    const migratedCustom = JSON.stringify(migratedState.customAccounts || []);
    if (originalBalances !== migratedBalances) errors.push('Изменились balances.');
    if (originalCustom !== migratedCustom) errors.push('Изменились customAccounts и/или их балансы.');
    if (arr(originalState.debts).length !== arr(migratedState.debts).length) errors.push('Изменилось количество долгов.');
    if (arr(originalState.debtPayments).length !== arr(migratedState.debtPayments).length) errors.push('Изменилось количество legacy-платежей.');
    if (arr(originalState.transfers).length !== arr(migratedState.transfers).length) errors.push('Изменилось количество legacy-движений.');
    if (!Array.isArray(migratedState.debtContacts)) errors.push('Нет debtContacts.');
    if (!Array.isArray(migratedState.debtOperations)) errors.push('Нет debtOperations.');
    return { ok: errors.length === 0, errors };
  }

  return { MIGRATION_VERSION, migrateDebtState, calculateDebtRemaining, validateMigratedState, countState };
});

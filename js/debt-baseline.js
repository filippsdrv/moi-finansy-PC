/*
 * Legacy debt baseline policy.
 * Marks imported legacy operations as audit-only, so their effects are never
 * replayed against debt balances or account balances. The saved legacy
 * remaining amount becomes the opening balance for the new operation ledger.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DebtLegacyBaselinePolicy = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const clone = value => typeof structuredClone === 'function'
    ? structuredClone(value) : JSON.parse(JSON.stringify(value));
  const arr = value => Array.isArray(value) ? value : [];
  const cents = value => Math.round(Number(value || 0));

  function applyLegacyBaselinePolicy(inputState) {
    if (!inputState || typeof inputState !== 'object' || Array.isArray(inputState)) {
      throw new TypeError('Ожидается объект состояния.');
    }
    const state = clone(inputState);
    const warnings = [];
    const debtIds = new Set(arr(state.debts).map(d => String(d.id)));
    for (const debt of arr(state.debts)) {
      if (!debt || debt.id == null) continue;
      // A legacy saved remainder is the baseline snapshot. Do not reconstruct
      // it by replaying old payments whose relation to the stored remainder
      // cannot be proven.
      const baseline = cents(debt.initialRemaining != null ? debt.initialRemaining : debt.remaining);
      debt.openingBalance = baseline;
      debt.initialRemaining = baseline;
      debt.remaining = baseline;
      debt.balanceCalculationStatus = 'legacy_baseline_frozen';
    }
    for (const operation of arr(state.debtOperations)) {
      if (!operation || operation.legacyPaymentId == null && operation.legacyTransferId == null) continue;
      operation.legacyReadOnly = true;
      operation.affectsDebtBalance = false;
      operation.affectsBalance = false;
      operation.balanceEffectConfidence = 'not_replayed_legacy_audit';
      operation.status = operation.status === 'cancelled' ? 'cancelled' : 'legacy';
      operation.auditOnly = true;
      if (operation.debtId != null && !debtIds.has(String(operation.debtId))) {
        operation.orphanDebt = true;
        warnings.push({
          code: 'legacy_operation_orphan_debt',
          operationId: operation.id,
          debtId: operation.debtId,
          message: 'Старая операция сохранена для аудита, но не привязана к существующему долгу.'
        });
      }
    }
    state.debtBaselinePolicyVersion = 1;
    return {
      state,
      report: {
        version: 1,
        balancesChanged: false,
        debtRemainingChangedByPolicy: false,
        legacyOperationsMadeAuditOnly: arr(state.debtOperations).filter(op => op && op.auditOnly).length,
        baselineDebts: arr(state.debts).length,
        warnings
      }
    };
  }

  return { applyLegacyBaselinePolicy };
});

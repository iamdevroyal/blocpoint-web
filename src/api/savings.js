import apiClient from './axios'
import { USE_MOCK_API } from '../services/mockAuth'
import { mockSavingsApi } from '../services/mockModules'

function withIdempotency(config = {}) {
  let key
  try {
    key = crypto.randomUUID()
  } catch {
    key = Date.now().toString() + Math.random().toString(36).substring(2, 10)
  }

  return {
    ...config,
    headers: {
      ...(config.headers || {}),
      'Idempotency-Key': key,
    },
  }
}

export default {
  getOverview: () => (USE_MOCK_API ? mockSavingsApi.getOverview() : apiClient.get('/savings/overview')),
  getProducts: () => (USE_MOCK_API ? mockSavingsApi.getProducts() : apiClient.get('/savings/products')),
  getBlocFlexVault: () => (USE_MOCK_API ? mockSavingsApi.getBlocFlexVault() : apiClient.get('/savings/blocflex')),
  getTransactions: (params = {}) => (USE_MOCK_API ? mockSavingsApi.getTransactions(params) : apiClient.get('/savings/transactions', { params })),
  getVaults: () => (USE_MOCK_API ? mockSavingsApi.getVaults() : apiClient.get('/savings/vaults')),
  fundBlocFlex: (amount) => (USE_MOCK_API ? mockSavingsApi.fundBlocFlex(amount) : apiClient.post('/savings/blocflex/fund', { amount }, withIdempotency())),
  withdrawBlocFlex: (amount) => (USE_MOCK_API ? mockSavingsApi.withdrawBlocFlex(amount) : apiClient.post('/savings/blocflex/withdraw', { amount }, withIdempotency())),
  getBlocFlexHistory: (params = {}) => (USE_MOCK_API ? mockSavingsApi.getBlocFlexHistory(params) : apiClient.get('/savings/blocflex/history', { params })),
  getBlocLockPlans: () => (USE_MOCK_API ? mockSavingsApi.getBlocLockPlans() : apiClient.get('/savings/bloclock/plans')),
  getBlocLockPlan: (planRef) => (USE_MOCK_API ? mockSavingsApi.getBlocLockPlan(planRef) : apiClient.get(`/savings/bloclock/${planRef}`)),
  createBlocLock: (data) => (USE_MOCK_API ? mockSavingsApi.createBlocLock(data) : apiClient.post('/savings/bloclock/create', data, withIdempotency())),
  breakBlocLock: (planRef) => (USE_MOCK_API ? mockSavingsApi.breakBlocLock(planRef) : apiClient.post('/savings/bloclock/break', { plan_ref: planRef }, withIdempotency())),
  getBlocGoalPlans: () => (USE_MOCK_API ? mockSavingsApi.getBlocGoalPlans() : apiClient.get('/savings/blocgoal/plans')),
  getBlocGoalPlan: (goalRef) => (USE_MOCK_API ? mockSavingsApi.getBlocGoalPlan(goalRef) : apiClient.get(`/savings/blocgoal/${goalRef}`)),
  createBlocGoal: (data) => (USE_MOCK_API ? mockSavingsApi.createBlocGoal(data) : apiClient.post('/savings/blocgoal/create', data, withIdempotency())),
  fundBlocGoal: (goalRef, amount) => (USE_MOCK_API ? mockSavingsApi.fundBlocGoal(goalRef, amount) : apiClient.post('/savings/blocgoal/fund', { goal_ref: goalRef, amount }, withIdempotency())),
  withdrawBlocGoal: (goalRef, amount) => (USE_MOCK_API ? mockSavingsApi.withdrawBlocGoal(goalRef, amount) : apiClient.post('/savings/blocgoal/withdraw', { goal_ref: goalRef, amount }, withIdempotency())),
  toggleAutoSave: (goalRef, autoSaveRule = null) => {
    if (USE_MOCK_API) return mockSavingsApi.toggleAutoSave(goalRef, autoSaveRule)
    const payload = { goal_ref: goalRef }
    if (autoSaveRule) payload.auto_save_rule = autoSaveRule
    return apiClient.post('/savings/blocgoal/toggle-autosave', payload, withIdempotency())
  },
  extendBlocGoal: (goalRef, targetDate = null, targetAmount = null) => {
    if (USE_MOCK_API) return mockSavingsApi.extendBlocGoal(goalRef, targetDate, targetAmount)
    const payload = { goal_ref: goalRef }
    if (targetDate) payload.target_date = targetDate
    if (targetAmount) payload.target_amount = targetAmount
    return apiClient.post('/savings/blocgoal/extend', payload, withIdempotency())
  },
  getBlocRoundRule: () => (USE_MOCK_API ? mockSavingsApi.getBlocRoundRule() : apiClient.get('/savings/blocround/rules')),
  createBlocRoundRule: (data) => (USE_MOCK_API ? mockSavingsApi.createBlocRoundRule(data) : apiClient.post('/savings/blocround/rules', data, withIdempotency())),
  updateBlocRoundRule: (data) => (USE_MOCK_API ? mockSavingsApi.updateBlocRoundRule(data) : apiClient.put('/savings/blocround/rules', data)),
  toggleRoundRule: () => (USE_MOCK_API ? mockSavingsApi.toggleRoundRule() : apiClient.post('/savings/blocround/toggle', {}, withIdempotency())),
  toggleBlocRoundTrigger: (triggerType) => (USE_MOCK_API ? mockSavingsApi.toggleBlocRoundTrigger(triggerType) : apiClient.post('/savings/blocround/toggle-trigger', { trigger_type: triggerType }, withIdempotency())),
  getBlocRoundHistory: (params = {}) => (USE_MOCK_API ? mockSavingsApi.getBlocRoundHistory(params) : apiClient.get('/savings/blocround/history', { params })),
}

/**
 * Mock Services for Savings, Virtual Cards, Tax, Profile & Settings
 * (Serverless Cloudflare Workers / Neon PostgreSQL Contract)
 *
 * Uses exact BigInt minor-unit math for monetary mutations.
 */

const SAVINGS_KEY = 'bp_mock_savings_v1'
const CARDS_KEY = 'bp_mock_cards_v1'
const CARDHOLDER_KEY = 'bp_mock_cardholder_v1'
const TAX_SETTINGS_KEY = 'bp_mock_tax_settings_v1'
const SETTINGS_KEY = 'bp_mock_settings_v1'
const PROFILE_KEY = 'bp_mock_profile_v1'

function wrap(payload) {
  return { data: { data: payload } }
}

function delay(ms = 220) {
  return new Promise((r) => setTimeout(r, ms))
}

function toMinor(val) {
  const s = String(val ?? '0').replace(/[^\d.]/g, '')
  if (!s) return BigInt(0)
  const [w = '0', f = ''] = s.split('.')
  return BigInt(w.replace(/^0+/, '') || '0') * BigInt(100) + BigInt((f + '00').slice(0, 2))
}

function fromMinor(m) {
  return Number(m) / 100
}

// ─── Savings ──────────────────────────────────────────────────────────────────

function loadSavings() {
  const raw = localStorage.getItem(SAVINGS_KEY)
  if (raw) {
    try {
      return JSON.parse(raw)
    } catch {
      // fall through
    }
  }
  const initial = {
    products: [
      { code: 'blocflex', name: 'BlocFlex', interest_rate: 0.12, min_amount: 100 },
      { code: 'bloclock', name: 'BlocLock', interest_rate: 0.18, min_amount: 1000 },
      { code: 'blocgoal', name: 'BlocGoal', interest_rate: 0.15, min_amount: 500 },
      { code: 'blocround', name: 'BlocRound', interest_rate: 0.10, min_amount: 50 },
    ],
    flexVault: {
      id: 'vault-flex-1',
      available_balance: 125000,
      accrued_interest: 4125,
      interest_rate: 0.12,
    },
    lockPlans: [
      {
        plan_ref: 'LOCK-88412',
        title: 'Q1 Liquidity Reserve',
        principal: 200000,
        interest_rate: 0.18,
        tenure_days: 90,
        maturity_date: '2027-03-23',
        status: 'active',
        accrued_interest: 8900,
      },
    ],
    goalPlans: [
      {
        goal_ref: 'GOAL-33019',
        goal_name: 'Emergency Reserve',
        target_amount: 150000,
        current_balance: 65000,
        target_date: '2027-06-30',
        status: 'active',
        auto_save_enabled: false,
      },
    ],
    roundRule: {
      is_enabled: true,
      rounding_mode: 'nearest',
      rounding_value: 100,
      total_saved: 18500,
      triggers: {
        transfer_out: true,
        bill_payment: true,
        card_spend: false,
        inflow: false,
      },
    },
    transactions: [
      {
        id: 'stx-1',
        product: 'blocflex',
        type: 'deposit',
        amount: 25000,
        reference: 'SAV-100291',
        created_at: new Date(Date.now() - 86400_000).toISOString(),
      },
    ],
  }
  localStorage.setItem(SAVINGS_KEY, JSON.stringify(initial))
  return initial
}

function saveSavings(s) {
  localStorage.setItem(SAVINGS_KEY, JSON.stringify(s))
}

export const mockSavingsApi = {
  async getOverview() {
    await delay()
    const s = loadSavings()
    const lockTotal = s.lockPlans.reduce((a, b) => a + Number(b.principal || 0), 0)
    const goalTotal = s.goalPlans.reduce((a, b) => a + Number(b.current_balance || 0), 0)
    const total = Number(s.flexVault.available_balance) + lockTotal + goalTotal + Number(s.roundRule.total_saved || 0)
    return wrap({
      total_balance: total,
      total_interest_earned: s.flexVault.accrued_interest,
      total_accrued: s.lockPlans.reduce((a, b) => a + Number(b.accrued_interest || 0), 0),
      vault_count: 1 + s.lockPlans.length + s.goalPlans.length,
    })
  },
  async getProducts() {
    await delay(150)
    return wrap(loadSavings().products)
  },
  async getBlocFlexVault() {
    await delay(150)
    return wrap(loadSavings().flexVault)
  },
  async getTransactions() {
    await delay(150)
    return wrap(loadSavings().transactions)
  },
  async getVaults() {
    await delay(150)
    const s = loadSavings()
    return wrap([s.flexVault, ...s.lockPlans, ...s.goalPlans])
  },
  async fundBlocFlex(amount) {
    await delay(300)
    const s = loadSavings()
    const next = fromMinor(toMinor(s.flexVault.available_balance) + toMinor(amount))
    s.flexVault.available_balance = next
    s.transactions.unshift({
      id: `stx-${Date.now()}`,
      product: 'blocflex',
      type: 'deposit',
      amount: Number(amount),
      reference: `SAV-${Math.floor(100000 + Math.random() * 900000)}`,
      created_at: new Date().toISOString(),
    })
    saveSavings(s)
    return wrap(s.flexVault)
  },
  async withdrawBlocFlex(amount) {
    await delay(300)
    const s = loadSavings()
    const cur = toMinor(s.flexVault.available_balance)
    const req = toMinor(amount)
    if (req > cur) throw Object.assign(new Error('Insufficient BlocFlex balance.'), { response: { status: 422, data: { message: 'Insufficient BlocFlex balance.' } } })
    s.flexVault.available_balance = fromMinor(cur - req)
    saveSavings(s)
    return wrap(s.flexVault)
  },
  async getBlocFlexHistory() {
    await delay(150)
    return wrap(loadSavings().transactions.filter((t) => t.product === 'blocflex'))
  },
  async getBlocLockPlans() {
    await delay(150)
    return wrap(loadSavings().lockPlans)
  },
  async getBlocLockPlan(planRef) {
    await delay(150)
    return wrap(loadSavings().lockPlans.find((p) => p.plan_ref === planRef) ?? null)
  },
  async createBlocLock(data) {
    await delay(300)
    const s = loadSavings()
    const plan = {
      plan_ref: `LOCK-${Math.floor(10000 + Math.random() * 90000)}`,
      title: data.title || `${data.tenure_days}-Day Lock`,
      principal: Number(data.amount),
      interest_rate: 0.18,
      tenure_days: Number(data.tenure_days || 90),
      maturity_date: new Date(Date.now() + Number(data.tenure_days || 90) * 86400_000).toISOString().split('T')[0],
      status: 'active',
      accrued_interest: 0,
    }
    s.lockPlans.unshift(plan)
    saveSavings(s)
    return wrap(plan)
  },
  async breakBlocLock(planRef) {
    await delay(300)
    const s = loadSavings()
    s.lockPlans = s.lockPlans.filter((p) => p.plan_ref !== planRef)
    saveSavings(s)
    return wrap({ broken: true })
  },
  async getBlocGoalPlans() {
    await delay(150)
    return wrap(loadSavings().goalPlans)
  },
  async getBlocGoalPlan(goalRef) {
    await delay(150)
    return wrap(loadSavings().goalPlans.find((g) => g.goal_ref === goalRef) ?? null)
  },
  async createBlocGoal(data) {
    await delay(300)
    const s = loadSavings()
    const goal = {
      goal_ref: `GOAL-${Math.floor(10000 + Math.random() * 90000)}`,
      goal_name: data.goal_name,
      target_amount: Number(data.target_amount),
      current_balance: 0,
      target_date: data.target_date || null,
      status: 'active',
      auto_save_enabled: Boolean(data.auto_save_rule),
    }
    s.goalPlans.unshift(goal)
    saveSavings(s)
    return wrap(goal)
  },
  async fundBlocGoal(goalRef, amount) {
    await delay(300)
    const s = loadSavings()
    const g = s.goalPlans.find((x) => x.goal_ref === goalRef)
    if (g) g.current_balance = fromMinor(toMinor(g.current_balance) + toMinor(amount))
    saveSavings(s)
    return wrap(g)
  },
  async withdrawBlocGoal(goalRef, amount) {
    await delay(300)
    const s = loadSavings()
    const g = s.goalPlans.find((x) => x.goal_ref === goalRef)
    if (g) g.current_balance = Math.max(0, fromMinor(toMinor(g.current_balance) - toMinor(amount)))
    saveSavings(s)
    return wrap(g)
  },
  async toggleAutoSave(goalRef) {
    await delay(200)
    const s = loadSavings()
    const g = s.goalPlans.find((x) => x.goal_ref === goalRef)
    if (g) g.auto_save_enabled = !g.auto_save_enabled
    saveSavings(s)
    return wrap(g)
  },
  async extendBlocGoal(goalRef, targetDate, targetAmount) {
    await delay(200)
    const s = loadSavings()
    const g = s.goalPlans.find((x) => x.goal_ref === goalRef)
    if (g) {
      if (targetDate) g.target_date = targetDate
      if (targetAmount) g.target_amount = Number(targetAmount)
      g.status = 'active'
    }
    saveSavings(s)
    return wrap(g)
  },
  async getBlocRoundRule() {
    await delay(150)
    return wrap(loadSavings().roundRule)
  },
  async createBlocRoundRule(data) {
    await delay(200)
    const s = loadSavings()
    s.roundRule = { ...s.roundRule, ...data, is_enabled: true }
    saveSavings(s)
    return wrap(s.roundRule)
  },
  async updateBlocRoundRule(data) {
    await delay(200)
    const s = loadSavings()
    s.roundRule = { ...s.roundRule, ...data }
    saveSavings(s)
    return wrap(s.roundRule)
  },
  async toggleRoundRule() {
    await delay(200)
    const s = loadSavings()
    s.roundRule.is_enabled = !s.roundRule.is_enabled
    saveSavings(s)
    return wrap(s.roundRule)
  },
  async toggleBlocRoundTrigger(triggerType) {
    await delay(200)
    const s = loadSavings()
    s.roundRule.triggers[triggerType] = !s.roundRule.triggers[triggerType]
    saveSavings(s)
    return wrap(s.roundRule)
  },
  async getBlocRoundHistory() {
    await delay(150)
    return wrap([])
  },
}

// ─── Virtual Cards ────────────────────────────────────────────────────────────

function loadCards() {
  const raw = localStorage.getItem(CARDS_KEY)
  if (raw) {
    try {
      return JSON.parse(raw)
    } catch {
      // fall through
    }
  }
  const initial = [
    {
      id: 'card-001',
      card_name: 'BlocPoint USD Virtual',
      brand: 'Mastercard',
      currency: 'USD',
      last4: '6789',
      masked_pan: '5399 •••• •••• 6789',
      expiry_month: '11',
      expiry_year: '2028',
      balance_usd: 250.0,
      status: 'active',
      is_frozen: false,
      card_limit: 5000,
    },
  ]
  localStorage.setItem(CARDS_KEY, JSON.stringify(initial))
  return initial
}

function saveCards(cards) {
  localStorage.setItem(CARDS_KEY, JSON.stringify(cards))
}

export const mockCardsApi = {
  async registerCardholder(data) {
    await delay(400)
    const ch = { id: 'ch-001', status: 'verified', ...data }
    localStorage.setItem(CARDHOLDER_KEY, JSON.stringify(ch))
    return wrap(ch)
  },
  async getCardholder() {
    await delay(150)
    const raw = localStorage.getItem(CARDHOLDER_KEY)
    return wrap(raw ? JSON.parse(raw) : { id: 'ch-001', status: 'verified' })
  },
  async getCards() {
    await delay(200)
    return wrap(loadCards())
  },
  async getCardDetails(cardId) {
    await delay(150)
    return wrap(loadCards().find((c) => c.id === cardId) ?? loadCards()[0])
  },
  async createCard(data) {
    await delay(350)
    const cards = loadCards()
    const created = {
      id: `card-${Date.now()}`,
      card_name: 'BlocPoint USD Virtual',
      brand: 'Mastercard',
      currency: 'USD',
      last4: String(Math.floor(1000 + Math.random() * 9000)),
      masked_pan: '5399 •••• •••• 4412',
      expiry_month: '12',
      expiry_year: '2029',
      balance_usd: Number(data.funding_amount_ngn || 0) / 1620,
      status: 'active',
      is_frozen: false,
      card_limit: Number(data.card_limit || 5000),
    }
    cards.push(created)
    saveCards(cards)
    return wrap(created)
  },
  async generateCardToken() {
    await delay(150)
    return wrap({ token: `mock_card_token_${Date.now()}` })
  },
  async fundCard(cardId, amountNgn) {
    await delay(300)
    const cards = loadCards()
    const c = cards.find((x) => x.id === cardId)
    if (c) c.balance_usd = Number((Number(c.balance_usd) + Number(amountNgn) / 1620).toFixed(2))
    saveCards(cards)
    return wrap(c)
  },
  async unloadCard(cardId, amountCents) {
    await delay(300)
    const cards = loadCards()
    const c = cards.find((x) => x.id === cardId)
    if (c) c.balance_usd = Math.max(0, Number((Number(c.balance_usd) - Number(amountCents) / 100).toFixed(2)))
    saveCards(cards)
    return wrap(c)
  },
  async freezeCard(cardId) {
    await delay(200)
    const cards = loadCards()
    const c = cards.find((x) => x.id === cardId)
    if (c) { c.is_frozen = true; c.status = 'frozen' }
    saveCards(cards)
    return wrap(c)
  },
  async unfreezeCard(cardId) {
    await delay(200)
    const cards = loadCards()
    const c = cards.find((x) => x.id === cardId)
    if (c) { c.is_frozen = false; c.status = 'active' }
    saveCards(cards)
    return wrap(c)
  },
  async deleteCard(cardId) {
    await delay(200)
    saveCards(loadCards().filter((x) => x.id !== cardId))
    return wrap({ deleted: true })
  },
  async getCardTransactions() {
    await delay(150)
    return wrap({ data: [], current_page: 1, last_page: 1 })
  },
  async getFxRate() {
    await delay(150)
    return wrap({ rate: 1620, currency_pair: 'USD/NGN' })
  },
  async revealCardDetails() {
    await delay(200)
    return {
      card_number: '5399 4412 8820 6789',
      cvv: '482',
      expiry_month: '11',
      expiry_year: '2028',
    }
  },
}

// ─── Tax ──────────────────────────────────────────────────────────────────────

export const mockTaxApi = {
  async getTaxDashboard() {
    await delay(200)
    return wrap({
      current_month_income: 2480000,
      estimated_tax: 3015,
      tax_by_type: { vat: 2565, emtl: 450 },
      period: '2026-12',
    })
  },
  async getTaxRecords() {
    await delay(200)
    return wrap({
      data: [
        { id: 'tax-1', income_type: 'transfer_fee', amount: 2500, tax_amount: 187.5, period: '2026-12', created_at: new Date().toISOString() },
      ],
      meta: { current_page: 1, last_page: 1, total: 1 },
    })
  },
  async getTaxSummary(period) {
    await delay(150)
    return wrap({ period, total_income: 2480000, total_tax: 3015, status: 'pending' })
  },
  async getTaxReports() {
    await delay(150)
    return wrap([{ period: '2026-12', total_income: 2480000, total_tax: 3015, status: 'open' }])
  },
  async getTaxSettings() {
    await delay(150)
    const raw = localStorage.getItem(TAX_SETTINGS_KEY)
    return wrap(raw ? JSON.parse(raw) : { tin: '10482910-0001', filing_frequency: 'monthly', auto_remittance: false })
  },
  async updateTaxSettings(data) {
    await delay(200)
    localStorage.setItem(TAX_SETTINGS_KEY, JSON.stringify(data))
    return wrap(data)
  },
  async getTaxSubmissions() {
    await delay(150)
    return wrap([])
  },
  async downloadTaxReceipt() {
    await delay(200)
    return { data: new Blob(['BlocPoint Tax Receipt'], { type: 'application/pdf' }) }
  },
  async remitTax(data) {
    await delay(300)
    return wrap({ id: `firs-${Date.now()}`, ...data, status: 'submitted' })
  },
  async exportTaxReport() {
    await delay(200)
    return { data: new Blob(['Period,Income,Tax\n2026-12,2480000,3015'], { type: 'text/csv' }) }
  },
  async evaluateTax(data) {
    await delay(100)
    const fee = Number(data.fee || 0)
    const vat = Number((fee * 0.075).toFixed(2))
    const emtl = Number(data.principal || 0) >= 10000 ? 50 : 0
    return wrap({ vat, emtl, total_tax: vat + emtl, total_debit: Number(data.principal || 0) + fee + vat + emtl, event_ids: [] })
  },
  async reserveTaxEvents() {
    return wrap({ ok: true })
  },
}

// ─── Profile, Settings & Referrals ────────────────────────────────────────────

export const mockProfileSettingsService = {
  async getProfile() {
    await delay(150)
    const cached = localStorage.getItem(PROFILE_KEY)
    if (cached) return JSON.parse(cached)
    const user = JSON.parse(localStorage.getItem('bp_user') || 'null') || {}
    return {
      id: user.id || 'usr-001',
      phone: user.phone || '+2348012345678',
      created_at: '2026-01-15T10:00:00Z',
      tier: user.tier || { level: 2, name: 'Tier 2' },
      profile: {
        first_name: user.first_name || 'Alexandar',
        last_name: user.last_name || 'Wilson',
        full_name: user.full_name || 'Alexandar Wilson',
        email: user.email || 'wilson@09gmail.com',
        business_name: 'BlocPoint User',
        location: { address: 'Victoria Island', state: 'Lagos', lga: 'Eti-Osa' },
      },
    }
  },

  async updateProfile(form) {
    await delay(250)
    const current = await this.getProfile()
    const updated = {
      ...current,
      profile: {
        ...current.profile,
        first_name: form.first_name || current.profile.first_name,
        last_name: form.last_name || current.profile.last_name,
        full_name: `${form.first_name || current.profile.first_name} ${form.last_name || current.profile.last_name}`.trim(),
        email: form.email || current.profile.email,
        business_name: form.business_name || current.profile.business_name,
        location: {
          address: form.address || current.profile.location.address,
          state: form.state || current.profile.location.state,
          lga: form.lga || current.profile.location.lga,
        },
      },
    }
    localStorage.setItem(PROFILE_KEY, JSON.stringify(updated))
    return updated
  },

  async getSettings() {
    await delay(150)
    const raw = localStorage.getItem(SETTINGS_KEY)
    return raw
      ? JSON.parse(raw)
      : {
          notifications: { push: true, email: false, sms: true, marketing: false },
          security: { biometric_login: false, biometric_txn: true },
          tax: { tin: null, auto_remittance: false },
          pos_pin_configured: false,
        }
  },

  async saveSettings(next) {
    await delay(150)
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
    return next
  },

  async getReferrals() {
    await delay(150)
    return {
      referral_code: 'BLOC-ALEX-2026',
      total_referrals: 14,
      total_earned: 7000,
      referrals: [],
    }
  },
}

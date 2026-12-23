/**
 * Mock Wallet, Dashboard & Transactions Service
 * (Serverless Cloudflare Workers / Neon PostgreSQL Contract)
 *
 * Uses exact integer minor-unit math (BigInt) for all balance mutations,
 * matching SERVERLESS_FINTECH_INFRASTRUCTURE_BLUEPRINT.md.
 */

const WALLETS_KEY = 'bp_mock_wallets_v1'
const TXNS_KEY = 'bp_mock_txns_v1'
const NOTIFS_KEY = 'bp_mock_notifs_v1'

const FX_RATES_USD = {
  USD: 1,
  USDT: 1,
  USDC: 1,
  NGN: 1620,
  KES: 129,
  GHC: 15.5,
}

const ALL_CURRENCIES = [
  { currency_code: 'NGN', name: 'Nigerian Naira', symbol: '₦' },
  { currency_code: 'USD', name: 'US Dollar', symbol: '$' },
  { currency_code: 'USDT', name: 'Tether (USDT)', symbol: '$' },
  { currency_code: 'USDC', name: 'USD Coin (USDC)', symbol: '$' },
  { currency_code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh' },
  { currency_code: 'GHC', name: 'Ghanaian Cedi', symbol: 'GH₵' },
]

function toMinor(amount) {
  const str = String(amount ?? '0').replace(/[^\d.]/g, '')
  if (!str) return BigInt(0)
  const [whole = '0', frac = ''] = str.split('.')
  const w = whole.replace(/^0+/, '') || '0'
  const f = (frac + '00').slice(0, 2)
  return BigInt(w) * BigInt(100) + BigInt(f)
}

function fromMinorNumber(minor) {
  const n = typeof minor === 'bigint' ? minor : BigInt(minor || 0)
  return Number(n) / 100
}

function delay(ms = 250) {
  return new Promise((r) => setTimeout(r, ms))
}

function makeHttpError(status, message) {
  const err = new Error(message)
  err.response = { status, data: { message } }
  return err
}

function seedWallets() {
  const raw = localStorage.getItem(WALLETS_KEY)
  if (raw) {
    try {
      return JSON.parse(raw)
    } catch {
      // fall through
    }
  }
  const initial = [
    {
      id: 'wal-ngn-001',
      currency: 'NGN',
      wallet_tag: 'BLP-ALEX-NGN',
      available_balance: 485250.0,
      pending_balance: 0,
      total_holds: 0,
      status: 'active',
    },
    {
      id: 'wal-usd-001',
      currency: 'USD',
      wallet_tag: 'BLP-ALEX-USD',
      available_balance: 12345.0,
      pending_balance: 0,
      total_holds: 0,
      status: 'active',
    },
    {
      id: 'wal-usdt-001',
      currency: 'USDT',
      wallet_tag: 'BLP-ALEX-USDT',
      available_balance: 3400.0,
      pending_balance: 0,
      total_holds: 0,
      status: 'active',
    },
  ]
  localStorage.setItem(WALLETS_KEY, JSON.stringify(initial))
  return initial
}

function saveWallets(wallets) {
  localStorage.setItem(WALLETS_KEY, JSON.stringify(wallets))
}

function seedTransactions() {
  const raw = localStorage.getItem(TXNS_KEY)
  if (raw) {
    try {
      return JSON.parse(raw)
    } catch {
      // fall through
    }
  }
  const now = Date.now()
  const initial = [
    {
      id: 'txn-101',
      reference: 'BP-TXN-902184',
      type: 'transfer',
      direction: 'debit',
      currency: 'NGN',
      wallet_currency: 'NGN',
      amount: 25000,
      fee: 25,
      status: 'completed',
      recipient_label: 'Chidi Okafor • GTBank',
      narration: 'Vendor settlement',
      created_at: new Date(now - 2 * 3600_000).toISOString(),
    },
    {
      id: 'txn-102',
      reference: 'BP-TXN-902183',
      type: 'cash_in',
      direction: 'credit',
      currency: 'NGN',
      wallet_currency: 'NGN',
      amount: 150000,
      fee: 0,
      status: 'completed',
      recipient_label: 'Wema Virtual Account',
      narration: 'Wallet funding',
      created_at: new Date(now - 8 * 3600_000).toISOString(),
    },
    {
      id: 'txn-103',
      reference: 'BP-TXN-902182',
      type: 'internal_transfer',
      direction: 'debit',
      currency: 'NGN',
      wallet_currency: 'NGN',
      amount: 12500,
      fee: 0,
      status: 'completed',
      recipient_label: 'BLP-JENNY-NGN',
      narration: 'Lunch split',
      created_at: new Date(now - 26 * 3600_000).toISOString(),
    },
    {
      id: 'txn-104',
      reference: 'BP-TXN-902181',
      type: 'payment',
      direction: 'debit',
      currency: 'USD',
      wallet_currency: 'USD',
      amount: 53.24,
      fee: 0,
      status: 'completed',
      recipient_label: 'Apple Services',
      narration: 'Apple Music',
      created_at: new Date(now - 48 * 3600_000).toISOString(),
    },
    {
      id: 'txn-105',
      reference: 'BP-TXN-902180',
      type: 'conversion',
      direction: 'credit',
      currency: 'USDT',
      wallet_currency: 'USDT',
      amount: 1000,
      fee: 0,
      status: 'completed',
      recipient_label: 'NGN → USDT Swap',
      narration: 'FX Conversion',
      created_at: new Date(now - 72 * 3600_000).toISOString(),
    },
  ]
  localStorage.setItem(TXNS_KEY, JSON.stringify(initial))
  return initial
}

function saveTransactions(txns) {
  localStorage.setItem(TXNS_KEY, JSON.stringify(txns))
}

function seedNotifications() {
  const raw = localStorage.getItem(NOTIFS_KEY)
  if (raw) {
    try {
      return JSON.parse(raw)
    } catch {
      // fall through
    }
  }
  const initial = [
    {
      id: 'notif-1',
      title: 'Wallet Funded',
      body: 'Your NGN wallet was credited with ₦150,000.00 via Bank Transfer.',
      is_read: false,
      created_at: new Date(Date.now() - 8 * 3600_000).toISOString(),
    },
    {
      id: 'notif-2',
      title: 'New Sign-In Detected',
      body: 'Your BlocPoint account was unlocked on this device.',
      is_read: false,
      created_at: new Date(Date.now() - 3600_000).toISOString(),
    },
  ]
  localStorage.setItem(NOTIFS_KEY, JSON.stringify(initial))
  return initial
}

export const mockWalletService = {
  async getWallets() {
    await delay(200)
    return seedWallets()
  },

  async getBalance(currency) {
    await delay(150)
    const wallets = seedWallets()
    const w = wallets.find((item) => item.currency.toUpperCase() === currency.toUpperCase())
    if (!w) throw makeHttpError(404, `Wallet ${currency} not found.`)
    return {
      currency: w.currency,
      available_balance: w.available_balance,
      pending_balance: w.pending_balance,
      total_holds: w.total_holds,
    }
  },

  async getAvailableCurrencies() {
    await delay(150)
    const wallets = seedWallets()
    const owned = new Set(wallets.map((w) => w.currency.toUpperCase()))
    return ALL_CURRENCIES.filter((c) => !owned.has(c.currency_code))
  },

  async createWallet(currency) {
    await delay(300)
    const code = currency.toUpperCase()
    const wallets = seedWallets()
    const existing = wallets.find((w) => w.currency === code)
    if (existing) return existing

    const created = {
      id: `wal-${code.toLowerCase()}-${Date.now()}`,
      currency: code,
      wallet_tag: `BLP-ALEX-${code}`,
      available_balance: 0,
      pending_balance: 0,
      total_holds: 0,
      status: 'active',
    }
    wallets.push(created)
    saveWallets(wallets)
    return created
  },

  async resolveTag(tag) {
    await delay(250)
    const clean = (tag || '').trim().toUpperCase()
    if (clean.length < 4) {
      throw makeHttpError(404, 'Wallet tag not found.')
    }
    return {
      wallet_tag: clean,
      currency: 'NGN',
      recipient_name: clean.includes('JENNY') ? 'Jenny Wilson' : 'BlocPoint User',
    }
  },

  async sendP2P({ wallet_tag, source_currency, amount, narration }) {
    await delay(350)
    const cur = (source_currency || 'NGN').toUpperCase()
    const wallets = seedWallets()
    const idx = wallets.findIndex((w) => w.currency === cur)
    if (idx === -1) throw makeHttpError(404, 'Source wallet not found.')

    const amountMinor = toMinor(amount)
    const currentMinor = toMinor(wallets[idx].available_balance)
    if (amountMinor <= BigInt(0)) throw makeHttpError(422, 'Amount must be greater than zero.')
    if (currentMinor < amountMinor) throw makeHttpError(422, 'Insufficient wallet balance.')

    wallets[idx].available_balance = fromMinorNumber(currentMinor - amountMinor)
    saveWallets(wallets)

    const tx = {
      id: `txn-${Date.now()}`,
      reference: `BP-TXN-${Math.floor(100000 + Math.random() * 900000)}`,
      type: 'internal_transfer',
      direction: 'debit',
      currency: cur,
      wallet_currency: cur,
      amount: fromMinorNumber(amountMinor),
      fee: 0,
      status: 'completed',
      recipient_label: wallet_tag,
      narration: narration || 'BlocPoint P2P Transfer',
      created_at: new Date().toISOString(),
    }
    const txns = seedTransactions()
    txns.unshift(tx)
    saveTransactions(txns)
    return tx
  },

  async getConversionQuote(from, to, amount) {
    await delay(200)
    const fromCode = from.toUpperCase()
    const toCode = to.toUpperCase()
    const rate = (FX_RATES_USD[toCode] || 1) / (FX_RATES_USD[fromCode] || 1)
    const num = Number(amount) || 0
    return {
      from: fromCode,
      to: toCode,
      rate: Number(rate.toFixed(6)),
      amount: num,
      converted_amount: Number((num * rate).toFixed(2)),
      fee: 0,
    }
  },

  async executeConversion({ from_currency, to_currency, amount }) {
    await delay(350)
    const fromCode = from_currency.toUpperCase()
    const toCode = to_currency.toUpperCase()
    const wallets = seedWallets()
    const fromIdx = wallets.findIndex((w) => w.currency === fromCode)
    const toIdx = wallets.findIndex((w) => w.currency === toCode)
    if (fromIdx === -1 || toIdx === -1) throw makeHttpError(404, 'Wallet not found.')

    const debitMinor = toMinor(amount)
    const fromBalMinor = toMinor(wallets[fromIdx].available_balance)
    if (debitMinor <= BigInt(0)) throw makeHttpError(422, 'Invalid amount.')
    if (fromBalMinor < debitMinor) throw makeHttpError(422, 'Insufficient balance.')

    const rate = (FX_RATES_USD[toCode] || 1) / (FX_RATES_USD[fromCode] || 1)
    const creditMinor = toMinor((Number(amount) * rate).toFixed(2))
    const toBalMinor = toMinor(wallets[toIdx].available_balance)

    wallets[fromIdx].available_balance = fromMinorNumber(fromBalMinor - debitMinor)
    wallets[toIdx].available_balance = fromMinorNumber(toBalMinor + creditMinor)
    saveWallets(wallets)

    const nowIso = new Date().toISOString()
    const txns = seedTransactions()
    const refBase = Math.floor(100000 + Math.random() * 900000)
    txns.unshift(
      {
        id: `txn-${Date.now()}-c`,
        reference: `BP-CNV-${refBase}C`,
        type: 'conversion',
        direction: 'credit',
        currency: toCode,
        wallet_currency: toCode,
        amount: fromMinorNumber(creditMinor),
        fee: 0,
        status: 'completed',
        recipient_label: `${fromCode} → ${toCode} Swap`,
        narration: 'FX Conversion',
        created_at: nowIso,
      },
      {
        id: `txn-${Date.now()}-d`,
        reference: `BP-CNV-${refBase}D`,
        type: 'conversion',
        direction: 'debit',
        currency: fromCode,
        wallet_currency: fromCode,
        amount: fromMinorNumber(debitMinor),
        fee: 0,
        status: 'completed',
        recipient_label: `${fromCode} → ${toCode} Swap`,
        narration: 'FX Conversion',
        created_at: nowIso,
      }
    )
    saveTransactions(txns)
    return { reference: `BP-CNV-${refBase}`, status: 'completed' }
  },

  async getTransactions(params = {}) {
    await delay(200)
    let list = seedTransactions()

    if (params.wallet_currency) {
      const cur = params.wallet_currency.toUpperCase()
      list = list.filter((t) => (t.wallet_currency || t.currency).toUpperCase() === cur)
    }
    if (params.type) {
      list = list.filter((t) => t.type === params.type)
    }
    if (params.direction) {
      list = list.filter((t) => t.direction === params.direction)
    }
    if (params.date_from) {
      const fromTs = new Date(params.date_from).getTime()
      list = list.filter((t) => new Date(t.created_at).getTime() >= fromTs)
    }
    if (params.date_to) {
      const toTs = new Date(params.date_to).getTime() + 86400_000
      list = list.filter((t) => new Date(t.created_at).getTime() <= toTs)
    }

    const perPage = Number(params.per_page || 20)
    const page = Number(params.page || 1)
    const total = list.length
    const lastPage = Math.max(1, Math.ceil(total / perPage))
    const start = (page - 1) * perPage
    const rows = list.slice(start, start + perPage)

    return {
      data: rows,
      current_page: page,
      per_page: perPage,
      total,
      last_page: lastPage,
    }
  },

  async exportTransactionsCsv(params = {}) {
    const res = await this.getTransactions({ ...params, per_page: 500, page: 1 })
    const header = 'Reference,Type,Direction,Currency,Amount,Fee,Status,Recipient,Date\n'
    const rows = res.data
      .map((t) =>
        [
          t.reference,
          t.type,
          t.direction,
          t.currency,
          t.amount,
          t.fee,
          t.status,
          `"${(t.recipient_label || '').replace(/"/g, '""')}"`,
          t.created_at,
        ].join(',')
      )
      .join('\n')
    return new Blob([header + rows], { type: 'text/csv;charset=utf-8;' })
  },

  async getNotifications() {
    await delay(150)
    return seedNotifications()
  },

  async markNotificationRead(id) {
    const list = seedNotifications().map((n) => (n.id === id ? { ...n, is_read: true } : n))
    localStorage.setItem(NOTIFS_KEY, JSON.stringify(list))
    return { ok: true }
  },
}

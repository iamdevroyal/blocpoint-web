/**
 * Mock Auth Service (Serverless Cloudflare Workers / Neon PostgreSQL Contract)
 *
 * Simulates /api/v1/auth/* endpoints locally while the Cloudflare Workers
 * backend (workers-api) is being built.
 *
 * Toggle via VITE_USE_MOCK_API=false in .env when ready to connect to live Workers.
 */

export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API !== 'false'
export const USE_MOCK_AUTH = USE_MOCK_API && import.meta.env.VITE_AUTH_LIVE !== 'true'
export const USE_MOCK_WALLET = USE_MOCK_API && import.meta.env.VITE_WALLET_LIVE !== 'true'

const ACCOUNTS_KEY = 'bp_mock_accounts_v1'
const OTP_KEY = 'bp_mock_otp_v1'

function randomHex(byteLength = 20) {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

async function hashPin(pin) {
  try {
    const data = new TextEncoder().encode(pin)
    const digest = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  } catch {
    return btoa(`${pin}_fallback`)
  }
}

function makeHttpError(status, message, errors = null) {
  const err = new Error(message)
  err.response = {
    status,
    data: {
      message,
      ...(errors ? { errors } : {}),
    },
  }
  return err
}

function delay(ms = 350) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function getAccounts() {
  const raw = localStorage.getItem(ACCOUNTS_KEY)
  if (raw) {
    try {
      return JSON.parse(raw)
    } catch {
      // fall through to seed
    }
  }

  const defaultHash = await hashPin('1234')
  const seeded = [
    {
      id: 'usr-001',
      first_name: 'Alexandar',
      last_name: 'Wilson',
      full_name: 'Alexandar Wilson',
      email: 'wilson@09gmail.com',
      phone: '+2348012345678',
      tag: '@alexandar',
      status: 'active',
      tier: { level: 2, name: 'Tier 2', daily_limit: 5000000 },
      pin_hash: defaultHash,
      device_ids: [],
    },
  ]
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(seeded))
  return seeded
}

function saveAccounts(accounts) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts))
}

function publicUser(account) {
  const { pin_hash, device_ids, ...safe } = account
  return safe
}

export const mockAuthService = {
  async requestOtp(phone, purpose = 'register') {
    await delay(300)
    if (!phone || phone.length < 10) {
      throw makeHttpError(422, 'Please enter a valid phone number.', {
        phone: ['Please enter a valid phone number.'],
      })
    }

    const code = '123456'
    sessionStorage.setItem(
      OTP_KEY,
      JSON.stringify({ phone, purpose, code, expiresAt: Date.now() + 5 * 60 * 1000 })
    )
    return { sent: true, demo_code: code, expires_in: 300 }
  },

  async verifyOtp(phone, code, purpose = 'register') {
    await delay(300)
    if (!code || code.length !== 6) {
      throw makeHttpError(422, 'Enter the 6-digit verification code.', {
        otp: ['Enter the 6-digit verification code.'],
      })
    }
    const otpToken = `otp_${randomHex(16)}`
    sessionStorage.setItem(
      OTP_KEY,
      JSON.stringify({ phone, purpose, otpToken, verified: true })
    )
    return { verified: true, otp_token: otpToken }
  },

  async register({ phone, firstName, lastName, pin, pinConfirm, referralCode, deviceId }) {
    await delay(400)
    if (pin !== pinConfirm) {
      throw makeHttpError(422, 'PINs do not match.', { pin: ['PINs do not match.'] })
    }

    const accounts = await getAccounts()
    const existing = accounts.find((a) => a.phone === phone)
    if (existing) {
      throw makeHttpError(422, 'An account with this phone number already exists.', {
        phone: ['An account with this phone number already exists.'],
      })
    }

    const cleanFirst = firstName.trim()
    const cleanLast = lastName.trim()
    const tagBase = `${cleanFirst}${cleanLast}`.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user'
    const newAccount = {
      id: `usr-${Date.now()}`,
      first_name: cleanFirst,
      last_name: cleanLast,
      full_name: `${cleanFirst} ${cleanLast}`.trim(),
      email: `${tagBase}@blocpoint.africa`,
      phone,
      tag: `@${tagBase}`,
      status: 'active',
      tier: { level: 1, name: 'Tier 1', daily_limit: 500000 },
      referral_code: referralCode || null,
      pin_hash: await hashPin(pin),
      device_ids: deviceId ? [deviceId] : [],
    }

    accounts.push(newAccount)
    saveAccounts(accounts)

    return {
      token: randomHex(20),
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      user: publicUser(newAccount),
    }
  },

  async login({ phone, pin, deviceId }) {
    await delay(350)
    const accounts = await getAccounts()
    const account = accounts.find((a) => a.phone === phone)

    if (!account) {
      throw makeHttpError(401, 'Invalid phone number or PIN.', {
        phone: ['No account found for this phone number.'],
      })
    }

    const incomingHash = await hashPin(pin)
    if (incomingHash !== account.pin_hash) {
      throw makeHttpError(401, 'Invalid phone number or PIN.', {
        pin: ['Incorrect 4-digit PIN.'],
      })
    }

    if (deviceId && !account.device_ids.includes(deviceId)) {
      account.device_ids.push(deviceId)
      saveAccounts(accounts)
    }

    return {
      token: randomHex(20),
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      user: publicUser(account),
    }
  },

  async quickLogin({ deviceId, pin }) {
    await delay(300)
    const accounts = await getAccounts()
    const cachedUser = JSON.parse(localStorage.getItem('bp_user') || 'null')

    const account =
      accounts.find((a) => a.device_ids.includes(deviceId)) ||
      (cachedUser ? accounts.find((a) => a.phone === cachedUser.phone) : null)

    if (!account) {
      throw makeHttpError(422, 'Device not recognized. Please sign in with phone and PIN.', {
        device_id: ['Device not recognized.'],
      })
    }

    const incomingHash = await hashPin(pin)
    if (incomingHash !== account.pin_hash) {
      throw makeHttpError(401, 'Incorrect 4-digit PIN.', {
        pin: ['Incorrect 4-digit PIN.'],
      })
    }

    if (deviceId && !account.device_ids.includes(deviceId)) {
      account.device_ids.push(deviceId)
      saveAccounts(accounts)
    }

    return {
      token: randomHex(20),
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      user: publicUser(account),
    }
  },

  async requestForgotPinOtp(phone) {
    await delay(300)
    const accounts = await getAccounts()
    const exists = accounts.some((a) => a.phone === phone)
    if (!exists) {
      throw makeHttpError(404, 'No account found with that phone number.')
    }
    return this.requestOtp(phone, 'reset_pin')
  },

  async resetPin({ phone, newPin }) {
    await delay(350)
    const accounts = await getAccounts()
    const idx = accounts.findIndex((a) => a.phone === phone)
    if (idx === -1) {
      throw makeHttpError(404, 'Account not found.')
    }
    accounts[idx].pin_hash = await hashPin(newPin)
    saveAccounts(accounts)
    return { reset: true }
  },

  async me() {
    await delay(150)
    const cachedUser = JSON.parse(localStorage.getItem('bp_user') || 'null')
    if (!cachedUser) return null
    const accounts = await getAccounts()
    const account = accounts.find((a) => a.phone === cachedUser.phone)
    return account ? publicUser(account) : cachedUser
  },
}

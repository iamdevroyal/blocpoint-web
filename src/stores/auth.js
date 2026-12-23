import { defineStore } from 'pinia'
import apiClient from '../api/axios'
import { getDeviceId, getDeviceInfo, clearDeviceId } from '../utils/device'
import { USE_MOCK_AUTH, mockAuthService } from '../services/mockAuth'

const USER_KEY = 'bp_user'

export const useAuthStore = defineStore('auth', {
    state: () => ({
        /** @type {object|null} Authenticated agent object */
        user: JSON.parse(localStorage.getItem(USER_KEY) || 'null'),

        /** @type {string|null} Bearer plaintext token */
        token: localStorage.getItem('token') || null,

        /** @type {string|null} ISO timestamp when the token expires */
        expiresAt: localStorage.getItem('token_expires_at') || null,

        /**
         * Transient OTP token returned by /auth/verify-otp.
         * Passed to /auth/register to prove phone ownership.
         * Never persisted to localStorage.
         * @type {string|null}
         */
        otpToken: null,

        /** @type {string|null} SHA-256 hash of the user's PIN for offline unlocking */
        pinHash: localStorage.getItem('bp_pin_hash') || null,
    }),

    getters: {
        /** True when a token exists in state. Does not check expiry. */
        isAuthenticated: (state) => !!state.token,
    },

    actions: {
        // ─── Internal helper ─────────────────────────────────────────────────

        /**
         * Persist token and user to localStorage after a successful auth call.
         *
         * @param {string} token
         * @param {string} expiresAt  ISO date string
         * @param {object} agent
         */
        async _persistSession(token, expiresAt, agent, pin = null) {
            this.token = token
            this.expiresAt = expiresAt
            this.user = agent
            localStorage.setItem('token', token)
            localStorage.setItem('token_expires_at', expiresAt)
            localStorage.setItem(USER_KEY, JSON.stringify(agent))

            if (pin) {
                const hash = await this._hashPin(pin)
                this.pinHash = hash
                localStorage.setItem('bp_pin_hash', hash)
            }
            // Immediately fetch fresh notifications so the bell icon shows
            // the new login-activity in-app record (dispatched via NotificationJob)
            // without waiting for the dashboard's 2-minute TTL to expire.
            // Use a short delay to give the backend time to process the queue job.
            setTimeout(async () => {
                try {
                    const { useDashboardStore } = await import('./dashboard')
                    const dashboardStore = useDashboardStore()
                    await dashboardStore.fetchNotifications()
                } catch { /* non-critical — bell will refresh on next load */ }
            }, 2000) // 2s: queue worker typically processes in < 1s
        },

        /**
         * Securely hash a PIN using SHA-256.
         * @param {string} pin 
         * @returns {Promise<string>}
         */
        async _hashPin(pin) {
            try {
                const msgUint8 = new TextEncoder().encode(pin)
                const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8)
                const hashArray = Array.from(new Uint8Array(hashBuffer))
                return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
            } catch (err) {
                // Fallback for environments lacking crypto.subtle (e.g. non-secure HTTP contexts on older PWAs)
                return btoa(pin + '_fallback')
            }
        },

        /**
         * Clear all auth state from memory and localStorage.
         */
        _clearSession() {
            this.token = null
            this.expiresAt = null
            this.user = null
            this.otpToken = null
            this.pinHash = null
            localStorage.removeItem('token')
            localStorage.removeItem('token_expires_at')
            localStorage.removeItem(USER_KEY)
            localStorage.removeItem('bp_pin_hash')
            // Clear persisted dashboard/notification state so next login
            // always fetches fresh data (avoids stale "no notifications" from
            // the previous session showing in the bell icon on first load).
            localStorage.removeItem('bp_dash_notifs')
            localStorage.removeItem('bp_dash_wallet')
            localStorage.removeItem('bp_dash_txns')
        },

        // ─── OTP helpers (registration onboarding) ───────────────────────────

        /**
         * Request an OTP SMS for the given phone number.
         * Corresponds to Step 1 of the registration flow.
         *
         * @param {string} phone  Normalized +234 phone number
         * @returns {Promise<object>} Backend response data
         * @throws {import('axios').AxiosError}
         */
        async requestOtp(phone) {
            if (USE_MOCK_AUTH) {
                return await mockAuthService.requestOtp(phone, 'register')
            }
            const { data } = await apiClient.post('/auth/request-otp', {
                phone,
                purpose: 'register',
            })
            return data.data
        },

        /**
         * Verify the OTP code and store the returned otp_token.
         * Corresponds to Step 2 of the registration flow.
         *
         * @param {string} phone  Normalized +234 phone number
         * @param {string} code   6-digit OTP code
         * @returns {Promise<object>} Backend response data
         * @throws {import('axios').AxiosError}
         */
        async verifyOtp(phone, code) {
            if (USE_MOCK_AUTH) {
                const res = await mockAuthService.verifyOtp(phone, code, 'register')
                this.otpToken = res.otp_token ?? null
                return res
            }
            const { data } = await apiClient.post('/auth/verify-otp', {
                phone,
                code,
                purpose: 'register',
            })
            // Store the otp_token for use in the final register call
            this.otpToken = data.data?.otp_token ?? null
            return data.data
        },

        // ─── Registration ─────────────────────────────────────────────────────

        /**
         * Complete agent registration.
         * Corresponds to Step 4 (final step) of the registration flow.
         *
         * Maps frontend camelCase form fields to the backend's snake_case
         * field names and includes device binding + OTP proof.
         *
         * @param {object} formData
         * @param {string} formData.phone
         * @param {string} formData.otp        6-digit code (used if otp_token not set)
         * @param {string} formData.firstName
         * @param {string} formData.lastName
         * @param {string} formData.pin        4-digit PIN
         * @param {string} formData.pinConfirm 4-digit PIN confirmation
         * @returns {Promise<void>}
         * @throws {import('axios').AxiosError}
         */
        async register({ phone, otp, firstName, lastName, pin, pinConfirm, referralCode }) {
            if (USE_MOCK_AUTH) {
                const res = await mockAuthService.register({
                    phone,
                    firstName,
                    lastName,
                    pin,
                    pinConfirm,
                    referralCode,
                    deviceId: getDeviceId(),
                })
                await this._persistSession(res.token, res.expires_at, res.user, pin)
                this.otpToken = null
                return
            }

            const payload = {
                phone,
                pin,
                pin_confirmation: pinConfirm,
                first_name: firstName,
                last_name: lastName,
                device_id: getDeviceId(),
                device_info: getDeviceInfo(),
            }

            // Prefer otp_token (multi-step flow); fall back to inline otp_code
            if (this.otpToken) {
                payload.otp_token = this.otpToken
            } else if (otp) {
                payload.otp_code = otp
            }

            // Attach referral code if provided at registration
            if (referralCode) {
                payload.referral_code = referralCode
            }

            const { data } = await apiClient.post('/auth/register', payload)
            await this._persistSession(data.data.token, data.data.expires_at, data.data.agent ?? data.data.user, pin)
            this.otpToken = null  // clear transient state
        },

        // ─── Login ────────────────────────────────────────────────────────────

        /**
         * Full login — requires phone + PIN. Used on first login or after
         * device ID has been cleared (reinstall / logout).
         *
         * @param {object} credentials
         * @param {string} credentials.phone  Normalized +234 phone
         * @param {string} credentials.pin    4-digit PIN
         * @returns {Promise<void>}
         * @throws {import('axios').AxiosError}
         */
        async login({ phone, pin }) {
            if (USE_MOCK_AUTH) {
                const res = await mockAuthService.login({
                    phone,
                    pin,
                    deviceId: getDeviceId(),
                })
                await this._persistSession(res.token, res.expires_at, res.user, pin)
                return
            }

            const { data } = await apiClient.post('/auth/login', {
                phone,
                pin,
                device_id: getDeviceId(),
                device_info: getDeviceInfo(),
            })
            await this._persistSession(data.data.token, data.data.expires_at, data.data.agent ?? data.data.user, pin)
        },

        // ─── Quick Login ──────────────────────────────────────────────────────

        /**
         * PIN-only login for returning users on a bound device.
         *
         * @param {string} pin  4-digit PIN
         * @returns {Promise<void>}
         * @throws {import('axios').AxiosError}
         */
        async quickLogin(pin) {
            if (USE_MOCK_AUTH) {
                const res = await mockAuthService.quickLogin({
                    deviceId: getDeviceId(),
                    pin,
                })
                await this._persistSession(res.token, res.expires_at, res.user, pin)
                return
            }

            const payload = {
                device_id: getDeviceId(),
                pin,
            }
            const { data } = await apiClient.post('/auth/quick-login', payload)
            await this._persistSession(data.data.token, data.data.expires_at, data.data.agent ?? data.data.user, pin)
        },

        // ─── Forgot PIN (unauthenticated reset) ──────────────────────────────

        async requestForgotPinOtp(phone) {
            if (USE_MOCK_AUTH) {
                return await mockAuthService.requestForgotPinOtp(phone)
            }
            const { data } = await apiClient.post('/auth/forgot-pin', { phone })
            return data.data
        },

        async verifyForgotPinOtp(phone, code) {
            if (USE_MOCK_AUTH) {
                const res = await mockAuthService.verifyOtp(phone, code, 'reset_pin')
                this.otpToken = res.otp_token ?? null
                return res
            }
            const { data } = await apiClient.post('/auth/verify-otp', {
                phone,
                code,
                purpose: 'reset_pin',
            })
            // Store the otp_token transiently — passed to resetPin() below
            this.otpToken = data.data?.otp_token ?? null
            return data.data
        },

        async resetPin(phone, newPin) {
            if (USE_MOCK_AUTH) {
                const res = await mockAuthService.resetPin({ phone, newPin })
                this.otpToken = null
                return res
            }
            const { data } = await apiClient.post('/auth/reset-pin', {
                phone,
                otp_token: this.otpToken,
                new_pin: newPin,
                new_pin_confirmation: newPin,
            })
            this.otpToken = null   // clear transient state
            return data.data
        },

        /**
         * Verify PIN locally against stored hash for offline access.
         * @param {string} pin 
         * @returns {Promise<void>}
         */
        async offlineUnlock(pin) {
            if (!this.pinHash) {
                throw new Error('Local session lost. Internet connection required.')
            }

            const inputHash = await this._hashPin(pin)
            if (inputHash !== this.pinHash) {
                throw new Error('Invalid PIN. Please try again.')
            }

            // Successfully unlocked: Ensure session state is active from cache
            if (!this.user) {
                const cachedUser = localStorage.getItem(USER_KEY)
                if (cachedUser) this.user = JSON.parse(cachedUser)
            }

            // Note: Token and expiresAt are already loaded from localStorage in state()
        },

        // ─── Logout ───────────────────────────────────────────────────────────

        /**
         * Revoke the current session token on the backend, then clear local state.
         *
         * Even if the API call fails (e.g. already expired), we clear local state
         * so the user is signed out on this device.
         *
         * @returns {Promise<void>}
         */
        async logout() {
            try {
                if (!USE_MOCK_AUTH) {
                    await apiClient.post('/auth/logout')
                }
            } catch {
                // Swallow errors — token may already be expired. Always clear locally.
            } finally {
                this._clearSession()
            }
        },

        // ─── Restore Session ──────────────────────────────────────────────────

        async fetchUser() {
            // No token — nothing to fetch
            if (!this.token) return

            if (USE_MOCK_AUTH) {
                const user = await mockAuthService.me()
                if (user) {
                    this.user = user
                    localStorage.setItem(USER_KEY, JSON.stringify(user))
                }
                return
            }

            try {
                const { data } = await apiClient.get('/auth/me')
                const user = data.data?.user ?? data.data?.agent ?? data.data
                if (user) {
                    this.user = user
                    localStorage.setItem(USER_KEY, JSON.stringify(user))
                }
            } catch {
                // Graceful fallback: use whatever is in localStorage
                const cached = localStorage.getItem(USER_KEY)
                if (cached) {
                    this.user = JSON.parse(cached)
                }
            }
        },
    },
})

/**
 * Dashboard Store
 *
 * Loads and caches all data shown on the main dashboard:
 * - Wallet balance (GET /wallets/NGN/balance)
 * - Recent transactions (GET /transactions?per_page=5)
 * - Notifications (GET /notifications?per_page=10)
 *
 * All three are loaded in parallel via Promise.allSettled on mount so a
 * single failing call never blocks the others. Each section shows its own
 * skeleton state while loading.
 */

import { defineStore } from 'pinia'
import apiClient from '../api/axios'
import { USE_MOCK_WALLET } from '../services/mockAuth'
import { mockWalletService } from '../services/mockWallet'

export const useDashboardStore = defineStore('dashboard', {
    state: () => ({
        /** @type {object|null} */
        wallet: JSON.parse(localStorage.getItem('bp_dash_wallet') || 'null'),

        /** @type {Array} Recent transactions (up to 5) */
        transactions: JSON.parse(localStorage.getItem('bp_dash_txns') || '[]'),

        /** @type {Array} Notifications for the agent */
        notifications: JSON.parse(localStorage.getItem('bp_dash_notifs') || '[]'),

        isLoadingWallet: false,
        isLoadingTxns: false,
        isLoadingNotifs: false,

        walletError: null,

        /** Timestamp (ms) of last successful full load — 2 min TTL */
        _loadedAt: null,
    }),

    getters: {
        /**
         * Count of unread notifications.
         *
         * @param {*} state
         * @returns {number}
         */
        unreadCount: (state) => state.notifications.filter((n) => !n.is_read).length,

        /**
         * True while any section is still loading.
         *
         * @param {*} state
         * @returns {boolean}
         */
        isLoading: (state) =>
            state.isLoadingWallet || state.isLoadingTxns || state.isLoadingNotifs,
    },

    actions: {
        /**
         * Load all dashboard data in parallel.
         * TTL guard: skips API if last load was < 2 minutes ago, unless force=true.
         *
         * @param {boolean} force  Bypass TTL guard (e.g. pull-to-refresh)
         * @returns {Promise<void>}
         */
        async load(force = false) {
            // Guard: if offline, don't even try — keep whatever is in cache
            if (typeof navigator !== 'undefined' && !navigator.onLine) return

            const TWO_MIN = 2 * 60_000
            if (!force && this._loadedAt && Date.now() - this._loadedAt < TWO_MIN) return

            await Promise.allSettled([
                this.fetchWallet(),
                this.fetchTransactions(),
                this.fetchNotifications(),
            ])
            this._loadedAt = Date.now()
            this._persist()
        },

        _persist() {
            localStorage.setItem('bp_dash_wallet', JSON.stringify(this.wallet))
            localStorage.setItem('bp_dash_txns', JSON.stringify(this.transactions))
            localStorage.setItem('bp_dash_notifs', JSON.stringify(this.notifications))
        },

        /**
         * Fetch the NGN wallet balance breakdown.
         * Uses /wallets/NGN/balance which returns available_balance, pending_balance, total_holds.
         *
         * @returns {Promise<void>}
         */
        async fetchWallet() {
            this.isLoadingWallet = true
            this.walletError = null
            try {
                if (USE_MOCK_WALLET) {
                    this.wallet = await mockWalletService.getBalance('NGN')
                    return
                }
                const { data } = await apiClient.get('/wallets/NGN/balance')
                this.wallet = data.data
            } catch (err) {
                // If offline or error, preserve existing data. Only show warning if no data at all.
                this.walletError = err?.response?.data?.message ?? 'Network error. Viewing offline data.'
            } finally {
                this.isLoadingWallet = false
                this._persist()
            }
        },

        /**
         * Fetch the 5 most recent transactions.
         *
         * @returns {Promise<void>}
         */
        async fetchTransactions() {
            this.isLoadingTxns = true
            try {
                if (USE_MOCK_WALLET) {
                    const res = await mockWalletService.getTransactions({ per_page: 5 })
                    this.transactions = res.data
                    return
                }
                const { data } = await apiClient.get('/transactions', {
                    params: { per_page: 5 },
                })
                // Handle both paginated (data.data) and plain array responses
                this.transactions = Array.isArray(data.data) ? data.data : (data.data?.data ?? [])
            } catch {
                // Preserve existing transactions on error/offline
            } finally {
                this.isLoadingTxns = false
                this._persist()
            }
        },

        /**
         * Fetch recent notifications for the user.
         *
         * @returns {Promise<void>}
         */
        async fetchNotifications() {
            this.isLoadingNotifs = true
            try {
                if (USE_MOCK_WALLET) {
                    this.notifications = await mockWalletService.getNotifications()
                    return
                }
                const { data } = await apiClient.get('/notifications', {
                    params: { per_page: 10 },
                })
                this.notifications = Array.isArray(data.data) ? data.data : (data.data?.data ?? [])
            } catch {
                // Preserve existing notifications on error/offline
            } finally {
                this.isLoadingNotifs = false
                this._persist()
            }
        },

        /**
         * Mark a single notification as read via PATCH and update local state.
         *
         * @param {string} id Notification UUID
         * @returns {Promise<void>}
         */
        async markNotificationRead(id) {
            try {
                if (USE_MOCK_WALLET) {
                    await mockWalletService.markNotificationRead(id)
                } else {
                    await apiClient.patch(`/notifications/${id}/read`)
                }
                const notif = this.notifications.find((n) => n.id === id)
                if (notif) notif.is_read = true
            } catch {
                // Silently fail — the read state will re-sync on next load
            } finally {
                this._persist()
            }
        },

        /**
         * Delete a notification and remove it from local state.
         *
         * @param {string} id Notification UUID
         * @returns {Promise<void>}
         */
        async dismissNotification(id) {
            try {
                await apiClient.delete(`/notifications/${id}`)
                this.notifications = this.notifications.filter((n) => n.id !== id)
            } catch {
                // Silently fail
            } finally {
                this._persist()
            }
        },
    },
})

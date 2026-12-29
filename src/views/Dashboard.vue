<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import AppShell from '../components/layout/AppShell.vue'
import DemoNoticeBanner from '../components/ui/DemoNoticeBanner.vue'
import { useDashboardStore } from '../stores/dashboard'
import { useAuthStore } from '../stores/auth'
import { useWalletStore } from '../stores/wallet'
import { useSavingsStore } from '../stores/savings'
import { useUIStore } from '../stores/ui'
import {
  transactionDisplayName,
  transactionIcon,
  formatTransactionAmount,
  formatBalance,
} from '../utils/transaction'

const router      = useRouter()
const dash        = useDashboardStore()
const auth        = useAuthStore()
const walletStore = useWalletStore()
const savingsStore = useSavingsStore()
const uiStore     = useUIStore()

// ─── UI state ─────────────────────────────────────────────────────────────────

const showBalance          = ref(true)
const activeAlert          = ref(0)
const showAlerts           = ref(true)
const showCopyToast        = ref(false)
const showCurrencyMenu     = ref(false)
// ─── Computed from stores ─────────────────────────────────────────────────────

/** Available balance from the active wallet in the selected currency */
const balance = computed(() => {
  const wallet = walletStore.activeWallet
  if (!wallet) return null
  const symbol = walletStore.activeWalletMeta?.symbol ?? '₦'
  return formatBalance(wallet.available_balance, symbol)
})

/** The currently selected currency display object */
const selectedCurrency = computed(() => walletStore.activeWalletMeta ?? { code: 'NGN', symbol: '₦', name: 'Naira', flag: '🇳🇬' })

/** Total Savings balance across all products */
const totalSavings = computed(() => {
  return formatBalance(savingsStore.overview?.total_balance || 0, selectedCurrency.value.symbol)
})

/** Total interest earned across all products */
const totalInterest = computed(() => {
    const overview = savingsStore.overview
    if (!overview) return formatBalance(0, selectedCurrency.value.symbol)
    const earned = (overview.total_interest_earned || 0) + (overview.total_accrued || 0)
    return formatBalance(earned, selectedCurrency.value.symbol)
})

/**
 * Provisioned virtual account number for the active wallet (never falls back to phone).
 */
const accountNumber = computed(() => {
  return walletStore.activeWallet?.virtual_account_number || dash.wallet?.virtual_account_number || null
})

const accountBankName = computed(() => {
  return walletStore.activeWallet?.virtual_bank_name || dash.wallet?.virtual_bank_name || 'Blocpoint'
})

/**
 * "Last updated" label.
 * The wallet endpoint does not return updated_at so we just show "just now"
 * until the wallet model is extended with that field.
 */
const balanceUpdatedLabel = computed(() => {
  if (dash.isLoadingWallet) return 'Updating…'
  if (!dash.wallet)         return '—'
  return 'just now'
})

/** KYC / status alert cards driven by the agent's status from authStore */
// const alerts = computed(() => {
//   const list = []
//   const status = auth.user?.status

//   if (status === 'pending_kyc' || status === 'active') {
//     list.push({ id: 1, type: 'kyc',      title: 'KYC Updates',  message: status === 'pending_kyc' ? 'Your KYC is being verified' : 'Keep your KYC up to date',   color: 'amber' })
//   }
//   list.push({ id: 2, type: 'promo',    title: 'Gift Cards',   message: 'Get 5% cashback on all cards today',      color: 'indigo' })
//   list.push({ id: 3, type: 'security', title: 'Security',     message: 'Enable 2FA for better security',           color: 'emerald' })
//   list.push({ id: 4, type: 'reward',   title: 'Referrals',    message: 'Earn ₦500 per successful referral',        color: 'rose' })
//   return list
// })

// ─── Static UI data (UI-only, not from backend) ──────────────────────────────

const services = [
  { name: 'Airtime',    color: 'bg-orange-500/10 text-orange-500',   path: '/app/airtime' },
  { name: 'Data',       color: 'bg-emerald-500/10 text-emerald-500', path: '/app/data' },
  { name: 'Savings',    color: 'bg-primary/10 text-primary',        path: '/app/savings' },
  { name: 'Assets',     color: 'bg-yellow-500/10 text-yellow-500',   path: '/app/assets' },
  { name: 'TV',         color: 'bg-blue-500/10 text-blue-500',      path: '/app/tv' },
  { name: 'Loan',       color: 'bg-purple-500/10 text-purple-500',   path: '/app/loans' },
]

// ─── Handlers ─────────────────────────────────────────────────────────────────

const selectCurrency = async (wallet) => {
  showCurrencyMenu.value = false
  await walletStore.selectWallet(wallet.currency)
}

const copyAccount = () => {
  if (accountNumber.value) navigator.clipboard.writeText(accountNumber.value)
  showCopyToast.value = true
  setTimeout(() => (showCopyToast.value = false), 2000)
}

const go = (path) => router.push(path)

const refreshWallet = async () => {
  if (walletStore.activeWallet) {
    await walletStore.fetchBalance(walletStore.activeWallet.currency)
  }
}

// ─── Lifecycle ────────────────────────────────────────────────────────────────

onMounted(() => {
  // Load dashboard data and wallets in parallel
  dash.load()
  walletStore.fetchWallets()
  savingsStore.fetchOverview()
})
</script>

<template>
  <AppShell title="Home">
    <div class="w-full space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 overflow-x-hidden">
      <DemoNoticeBanner />

      <!-- Alerts Carousel -->
      <!-- <div v-if="showAlerts" class="relative group">
        <div class="flex overflow-x-auto gap-4 scrollbar-hide snap-x pb-2">
          <div
            v-for="alert in alerts"
            :key="alert.id"
            @click="alert.type === 'reward' ? go('/app/refer') : null"
            class="min-w-[85%] snap-center flex items-center justify-between p-4 rounded-2xl border transition-all duration-300"
            :class="[
              alert.color === 'amber'   ? 'bg-amber-50/50 dark:bg-amber-500/10 border-amber-200/50 dark:border-amber-500/20' :
              alert.color === 'indigo'  ? 'bg-indigo-50/50 dark:bg-indigo-500/10 border-indigo-200/50 dark:border-indigo-500/20' :
              alert.color === 'emerald' ? 'bg-emerald-50/50 dark:bg-emerald-500/10 border-emerald-200/50 dark:border-emerald-500/20' :
              'bg-rose-50/50 dark:bg-rose-500/10 border-rose-200/50 dark:border-rose-500/20',
              alert.type === 'reward' ? 'cursor-pointer active:scale-95' : ''
            ]"
          >
            <div class="flex items-center gap-3 overflow-hidden">
              <div
                class="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0"
                :class="[
                  alert.color === 'amber'   ? 'bg-amber-500' :
                  alert.color === 'indigo'  ? 'bg-indigo-500' :
                  alert.color === 'emerald' ? 'bg-emerald-500' :
                  'bg-rose-500'
                ]"
              >
                <svg v-if="alert.type === 'kyc'" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
                <span v-else-if="alert.type === 'promo'">🎁</span>
                <span v-else-if="alert.type === 'security'">🔒</span>
                <span v-else-if="alert.type === 'reward'">💰</span>
              </div>
              <div class="min-w-0">
                <h4 class="text-xs font-bold uppercase tracking-tight">{{ alert.title }}</h4>
                <p class="text-[10px] font-medium leading-tight truncate opacity-70">{{ alert.message }}</p>
              </div>
            </div>
            <button @click.stop="showAlerts = false" class="w-7 h-7 rounded-full flex items-center justify-center bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors shrink-0 ms-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="opacity-50"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        </div>
      </div> -->

      <!-- Hero / Account Card -->
      <div class="space-y-3">
        <div class="relative overflow-hidden p-4 rounded-3xl bg-slate-900 text-white shadow-2xl shadow-slate-950/40 transition-all active:scale-[0.99]">
          <div class="absolute top-0 right-0 w-40 h-40 bg-primary/20 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>

          <div class="relative z-10 space-y-3.5">
            <!-- Account number row -->
            <div class="flex items-center justify-between gap-2 relative z-20">
              <div
                @click="copyAccount"
                class="relative flex items-center min-w-0 gap-1.5 cursor-pointer active:scale-95 transition-all group/copy"
              >
                <!-- Skeleton while wallet loads and no account_number -->
                <template v-if="dash.isLoadingWallet && !accountNumber">
                  <span class="w-24 h-3 rounded-full bg-white/10 animate-pulse inline-block"></span>
                </template>
                <template v-else>
                  <span class="text-[11px] font-semibold tracking-tight opacity-90 whitespace-nowrap">
                    {{ accountNumber ?? 'Pending VA' }} <span class="opacity-50">| {{ accountBankName }}</span>
                  </span>
                  <svg v-if="accountNumber" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="opacity-50 shrink-0 group-hover/copy:opacity-100 transition-opacity"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                </template>

                <Transition name="fade">
                  <div v-if="showCopyToast" class="absolute inset-0 flex items-center justify-center bg-primary rounded-full text-[10px] font-bold uppercase tracking-widest text-white shadow-lg">
                    Copied!
                  </div>
                </Transition>
              </div>

              <!-- Currency Dropdown -->
              <div class="relative shrink-0">
                <div v-if="walletStore.isLoadingWallets" class="text-[10px] font-bold text-white/40 uppercase tracking-wider animate-pulse">
                  ...
                </div>
                <template v-else>
                  <button
                    type="button"
                    @click="showCurrencyMenu = !showCurrencyMenu"
                    class="flex items-center gap-1 text-[11px] font-semibold text-white/90 hover:text-white transition-all active:scale-95"
                  >
                    <span>{{ selectedCurrency.flag }}</span>
                    <span>{{ selectedCurrency.code }}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="opacity-70 transition-transform" :class="{ 'rotate-180': showCurrencyMenu }"><path d="m6 9 6 6 6-6"/></svg>
                  </button>

                  <div
                    v-if="showCurrencyMenu"
                    class="absolute right-0 mt-2 w-36 rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-white/15 shadow-2xl p-1.5 z-30 space-y-1"
                  >
                    <button
                      v-for="wallet in walletStore.enrichedWallets"
                      :key="wallet.currency"
                      type="button"
                      @click="selectCurrency(wallet)"
                      class="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors"
                      :class="walletStore.activeWallet?.currency === wallet.currency ? 'bg-primary text-white' : 'text-slate-300 hover:bg-white/10'"
                    >
                      <span class="flex items-center gap-2">
                        <span>{{ wallet.flag }}</span>
                        <span>{{ wallet.currency }}</span>
                      </span>
                      <span v-if="walletStore.activeWallet?.currency === wallet.currency" class="text-[10px]">✓</span>
                    </button>
                  </div>
                </template>
              </div>
            </div>

            <!-- Balance display -->
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <div class="relative min-w-0 flex-1">
                  <!-- Skeleton -->
                  <div v-if="dash.isLoadingWallet && !dash.wallet" class="w-44 h-9 rounded-2xl bg-white/10 animate-pulse"></div>

                  <!-- Error state -->
                  <p v-else-if="dash.walletError" class="text-xl font-bold tracking-tight text-red-400 flex items-center gap-2">
                    <span>⚠</span>
                    <button @click="refreshWallet" class="text-sm underline opacity-70">Retry</button>
                  </p>

                  <!-- Balance -->
                  <p v-else
                    class="text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums truncate transition-all duration-300"
                    :class="{ 'blur-md select-none opacity-40 scale-95': !showBalance }"
                  >
                    {{ balance ?? `${selectedCurrency.symbol}—` }}
                  </p>
                </div>

                <button @click="showBalance = !showBalance" class="w-8 h-8 shrink-0 flex items-center justify-center bg-white/10 rounded-full hover:bg-white/20 transition-colors">
                  <svg v-if="showBalance" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
                  <svg v-else xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                </button>
              </div>

              <!-- Savings Summary (Injected) -->
              <div
                v-if="selectedCurrency.code === 'NGN' && savingsStore.overview?.total_balance > 0"
                class="flex flex-nowrap items-center justify-between gap-2 w-full overflow-hidden group cursor-pointer"
                @click="go('/app/savings')"
              >
                <div class="flex items-center gap-1 min-w-0 whitespace-nowrap">
                  <span class="text-[9px] font-bold uppercase tracking-tight text-white/50 group-hover:text-primary transition-colors">Savings:</span>
                  <span class="text-[10px] font-semibold text-white tabular-nums truncate" :class="{ 'blur-sm opacity-30': !showBalance }">{{ totalSavings }}</span>
                </div>
                <div class="flex items-center gap-1 min-w-0 whitespace-nowrap shrink-0">
                  <span class="text-[9px] font-bold uppercase tracking-tight text-white/50 group-hover:text-primary transition-colors">Interest:</span>
                  <span class="text-[10px] font-semibold text-emerald-400 tabular-nums" :class="{ 'blur-sm opacity-30': !showBalance }">{{ totalInterest }}</span>
                  <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="text-white/30 shrink-0 group-hover:text-primary transition-all group-hover:translate-x-0.5"><path d="m9 18 6-6-6-6"/></svg>
                </div>
              </div>

              <p class="text-[10px] font-medium text-white/50 tracking-wider">{{ balanceUpdatedLabel }}</p>
            </div>

            <!-- CTA buttons -->
            <div class="flex justify-between">
              <!-- Add Money: only for NGN wallet (primary funding source) -->
              <button
                v-if="walletStore.activeWallet?.currency === 'NGN'"
                @click="go('/app/add-money')"
                class="flex items-center justify-center gap-2 px-3.5 py-1.5 bg-indigo-800/60 hover:bg-indigo-700/60 text-white rounded-2xl font-semibold text-[11px] border border-white/5 active:scale-95 transition-all"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
                Add Money
              </button>
              <!-- Convert: for non-NGN wallets — takes you to Convert with this wallet as source -->
              <button
                v-else
                @click="go('/app/convert')"
                class="flex items-center justify-center gap-2 px-3.5 py-1.5 bg-emerald-700/60 hover:bg-emerald-600/60 text-white rounded-2xl font-semibold text-[11px] border border-white/5 active:scale-95 transition-all"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16V4m0 0L3 8m4-4 4 4"/><path d="M17 8v12m0 0 4-4m-4 4-4-4"/></svg>
                Convert
              </button>

              <button @click="go('/app/transactions')" class="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-800/60 hover:bg-indigo-700/60 text-white rounded-2xl font-semibold text-[11px] border border-white/5 active:scale-95 transition-all">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="9"/></svg>
                History
              </button>
            </div>
          </div>
        </div>
      </div>

      <Transition name="mode-swap" mode="out-in">
      <div v-if="uiStore.dashboardMode === 'personal'" key="personal" class="space-y-6">
      <!-- Transfer Methods -->
      <div class="space-y-3">
        <div class="flex items-center justify-between px-2">
          <h3 class="text-[10px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-tighter">Transfers</h3>
        </div>
        <div class="grid grid-cols-3 gap-2 px-1">
          <button @click="go('/app/transfer/blocpoint')" class="flex flex-col items-center gap-2 transition-all active:scale-95 group">
            <div class="text-primary flex items-center justify-center transition-transform group-hover:scale-110">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </div>
            <span class="text-[10px] font-semibold text-slate-800 dark:text-slate-200 text-center whitespace-nowrap">To Blocpoint</span>
          </button>

          <button @click="go('/app/transfer/bank')" class="flex flex-col items-center gap-2 transition-all active:scale-95 group">
            <div class="text-indigo-500 flex items-center justify-center transition-transform group-hover:scale-110">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18 M3 10h18 M5 6l7-3 7 3 M4 10v11 M11 10v11 M15 10v11 M20 10v11"/></svg>
            </div>
            <span class="text-[10px] font-semibold text-slate-800 dark:text-slate-200 text-center whitespace-nowrap">To Bank</span>
          </button>

          <button @click="go('/app/remit')" class="flex flex-col items-center gap-2 transition-all active:scale-95 group">
            <div class="text-emerald-500 flex items-center justify-center transition-transform group-hover:scale-110">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/><path d="M2 12h20"/></svg>
            </div>
            <span class="text-[10px] font-semibold text-slate-800 dark:text-slate-200 text-center whitespace-nowrap">Remit</span>
          </button>
        </div>
      </div>

      <!-- Utility Services -->
      <div class="space-y-3">
        <div class="flex items-center justify-between px-2">
          <h3 class="text-[10px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-tighter">Utilities</h3>
        </div>
        <div class="flex overflow-x-auto gap-6 scrollbar-hide snap-x pb-2 px-2">
          <button
            v-for="service in services"
            :key="service.name"
            @click="go(service.path)"
            class="flex flex-col items-center gap-2 transition-all active:scale-90 snap-start shrink-0"
          >
            <div :class="[service.color.split(' ').find(c => c.startsWith('text-')) || 'text-primary', 'flex items-center justify-center']">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <!-- Assets (Gem) -->
                <path v-if="service.name === 'Assets'" d="M6 3h12l4 6-10 12L2 9z M11 3 8 9l3 12 M13 3 16 9l-3 12 M2 9h20" />
                <!-- Airtime (Zap) -->
                <path v-if="service.name === 'Airtime'" d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
                <!-- Data (Wifi) -->
                <path v-if="service.name === 'Data'" d="M5 13a10 10 0 0 1 14 0 M8.5 16.5a5 5 0 0 1 7 0 M2 8.82a15 15 0 0 1 20 0 M12 20h.01" />
                <!-- TV (Tv) -->
                <path v-if="service.name === 'TV'" d="M2 8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8z M7 21h10 M12 18v3" />
               <!-- Loan (Dollar) -->
                <path v-if="service.name === 'Loan'" d="M12 2v20 M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                <!-- Savings (Vault) -->
                <path v-if="service.name === 'Savings'" d="M21 4H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z M12 15a3 3 0 1 1 0-6 3 3 0 0 1 0 6z M6 10h.01 M18 10h.01 M6 14h.01 M18 14h.01" />
                <!-- SoftPOS (Contactless) -->
                <path v-if="service.name === 'SoftPOS'" d="M2 4a15 15 0 0 1 15 15 M2 9a10 10 0 0 1 10 10 M2 14a5 5 0 0 1 5 5 M16 4h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-4 M15 2v16" />
              </svg>
            </div>
            <span class="text-[10px] font-semibold text-slate-500 dark:text-slate-400 text-center whitespace-nowrap">{{ service.name }}</span>
          </button>
        </div>
      </div>

      <!-- Recent Transactions -->
      <div class="space-y-2">
        <div class="flex items-center justify-between px-2">
          <h3 class="text-[10px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-tighter">Recent Transactions</h3>
          <button @click="go('/app/transactions')" class="text-[10px] font-semibold text-primary uppercase tracking-wider">See All</button>
        </div>

        <div class="bg-white/50 dark:bg-slate-900/50 backdrop-blur-md border border-slate-200/50 dark:border-white/5 rounded-[2rem] overflow-hidden">

          <!-- Skeleton while loading -->
          <template v-if="dash.isLoadingTxns">
            <div v-for="i in 3" :key="i" class="flex items-center gap-4 p-4 border-b border-slate-100 dark:border-white/5 last:border-0">
              <div class="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/5 animate-pulse shrink-0"></div>
              <div class="flex-1 space-y-2">
                <div class="w-28 h-3 rounded-full bg-slate-200 dark:bg-white/10 animate-pulse"></div>
                <div class="w-20 h-2 rounded-full bg-slate-100 dark:bg-white/5 animate-pulse"></div>
              </div>
              <div class="space-y-2 text-right">
                <div class="w-16 h-3 rounded-full bg-slate-200 dark:bg-white/10 animate-pulse ml-auto"></div>
                <div class="w-12 h-2 rounded-full bg-slate-100 dark:bg-white/5 animate-pulse ml-auto"></div>
              </div>
            </div>
          </template>

          <!-- Empty state -->
          <div v-else-if="dash.transactions.length === 0" class="p-8 text-center text-slate-400">
            <p class="text-2xl mb-2">💳</p>
            <p class="text-sm font-semibold">No transactions yet</p>
            <p class="text-xs opacity-70 mt-1">Fund your wallet to get started</p>
          </div>

          <!-- Transaction list -->
          <template v-else>
            <div
              v-for="(tx, idx) in dash.transactions"
              :key="tx.id"
              class="flex items-center justify-between p-4 transition-colors hover:bg-slate-50 dark:hover:bg-white/5 group"
              :class="{ 'border-b border-slate-100 dark:border-white/5': idx !== dash.transactions.length - 1 }"
            >
              <div class="flex items-center gap-4">
                <div class="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/5 flex items-center justify-center text-xl shadow-sm border border-black/5 dark:border-white/5 group-hover:scale-110 transition-transform">
                  {{ transactionIcon(tx.type) }}
                </div>
                <div>
                  <h4 class="text-xs font-bold text-slate-800 dark:text-white">{{ transactionDisplayName(tx) }}</h4>
                  <p class="text-[10px] font-semibold text-slate-400 uppercase tracking-tighter">
                    {{ new Date(tx.created_at).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' }) }}
                    • {{ tx.type?.replace(/_/g,' ') }}
                  </p>
                </div>
              </div>
              <div class="text-right">
                <p class="text-xs font-bold tracking-tight"
                  :class="formatTransactionAmount(tx).startsWith('+') ? 'text-emerald-500' : 'text-slate-800 dark:text-white'">
                  {{ formatTransactionAmount(tx, selectedCurrency.symbol) }}
                </p>
                <p class="text-[9px] font-bold uppercase tracking-widest"
                  :class="tx.status === 'completed' ? 'text-emerald-500/70' : tx.status === 'failed' ? 'text-red-400/70' : 'text-amber-500/70'">
                  {{ tx.status }}
                </p>
              </div>
            </div>
          </template>

        </div>
      </div>

      <!-- Refer & Earn -->
      <div
        @click="go('/app/refer')"
        class="p-5 bg-slate-900 border border-white/10 rounded-[2rem] relative overflow-hidden group active:scale-[0.98] transition-all cursor-pointer shadow-xl"
      >
        <div class="absolute -right-10 -top-10 w-36 h-36 bg-primary/20 rounded-full blur-3xl group-hover:scale-125 transition-transform duration-700 pointer-events-none"></div>
        <div class="relative z-10 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3.5 min-w-0">
            <div class="w-11 h-11 rounded-2xl bg-primary/15 border border-primary/25 flex items-center justify-center text-xl shrink-0">
              🎁
            </div>
            <div class="min-w-0 space-y-0.5">
              <div class="flex items-center gap-2">
                <h3 class="text-xs font-bold text-white tracking-tight">Refer &amp; Earn</h3>
                <span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[9px] font-bold">₦500</span>
              </div>
              <p class="text-[11px] font-medium text-slate-400 truncate">Invite friends &amp; earn instant rewards</p>
            </div>
          </div>
          <button
            type="button"
            @click.stop="go('/app/refer')"
            class="px-4 py-2 bg-primary hover:bg-primary/90 text-white text-[11px] font-semibold rounded-xl shadow-lg shadow-primary/25 active:scale-95 transition-all shrink-0 whitespace-nowrap"
          >
            Invite
          </button>
        </div>
      </div>

      </div>
      <div v-else key="business" class="space-y-6">
        <!-- Business Tools -->
        <div class="space-y-3">
          <div class="flex items-center justify-between px-2">
            <h3 class="text-[10px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-tighter">Business Suite</h3>
            <span class="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[9px] font-bold uppercase tracking-wider">Business Mode</span>
          </div>
          <div class="grid grid-cols-4 gap-3 px-1">
            <button @click="go('/app/wallet')" class="flex flex-col items-center gap-2 p-3 rounded-2xl bg-white/60 dark:bg-slate-900/50 border border-slate-200/60 dark:border-white/5 active:scale-95 transition-all group">
              <div class="text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
              </div>
              <span class="text-[10px] font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">Link</span>
            </button>

            <button @click="go('/app/softpos')" class="flex flex-col items-center gap-2 p-3 rounded-2xl bg-white/60 dark:bg-slate-900/50 border border-slate-200/60 dark:border-white/5 active:scale-95 transition-all group">
              <div class="text-emerald-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4a15 15 0 0 1 15 15"/><path d="M2 9a10 10 0 0 1 10 10"/><path d="M2 14a5 5 0 0 1 5 5"/><rect x="15" y="4" width="6" height="10" rx="1.5"/></svg>
              </div>
              <span class="text-[10px] font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">SoftPOS</span>
            </button>

            <button @click="go('/app/transactions')" class="flex flex-col items-center gap-2 p-3 rounded-2xl bg-white/60 dark:bg-slate-900/50 border border-slate-200/60 dark:border-white/5 active:scale-95 transition-all group">
              <div class="text-indigo-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
              </div>
              <span class="text-[10px] font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">Invoices</span>
            </button>

            <button @click="go('/app/tax')" class="flex flex-col items-center gap-2 p-3 rounded-2xl bg-white/60 dark:bg-slate-900/50 border border-slate-200/60 dark:border-white/5 active:scale-95 transition-all group">
              <div class="text-amber-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>
              </div>
              <span class="text-[10px] font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">Analytics</span>
            </button>
          </div>
        </div>

        <!-- Business Overview Card -->
        <div class="p-5 bg-white/60 dark:bg-slate-900/50 backdrop-blur-md border border-slate-200/60 dark:border-white/5 rounded-[2rem] space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h4 class="text-xs font-bold text-slate-800 dark:text-white">Collections &amp; Settlement</h4>
              <p class="text-[10px] text-slate-400 font-medium mt-0.5">Accept payments via payment links, SoftPOS, and invoices</p>
            </div>
            <span class="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-500 text-[10px] font-bold">T+0</span>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5">
              <p class="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Payment Links</p>
              <p class="text-sm font-black text-slate-800 dark:text-white mt-1">Active</p>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5">
              <p class="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Tax &amp; Analytics</p>
              <p class="text-sm font-black text-slate-800 dark:text-white mt-1">Ready</p>
            </div>
          </div>
        </div>
      </div>
      </Transition>

    </div>
  </AppShell>
</template>

<style scoped>
.mode-swap-enter-active,
.mode-swap-leave-active {
  transition: all 0.25s ease;
}
.mode-swap-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.mode-swap-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.5s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.scrollbar-hide::-webkit-scrollbar { display: none; }
.scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
</style>

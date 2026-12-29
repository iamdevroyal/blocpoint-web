<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import AppShell from '../../components/layout/AppShell.vue'
import { useWalletStore } from '../../stores/wallet'
import { useAuthStore } from '../../stores/auth'

const router = useRouter()
const walletStore = useWalletStore()
const authStore = useAuthStore()

const selectedCurrency = ref('NGN')
const linkName = ref('')
const amount = ref('')
const description = ref('')
const generatedLink = ref('')
const copied = ref(false)
const errorMessage = ref('')

const wallets = computed(() => walletStore.wallets)
const selectedWallet = computed(() =>
  wallets.value.find(w => w.currency === selectedCurrency.value) || wallets.value[0] || null
)

onMounted(async () => {
  if (!walletStore.wallets.length) {
    await walletStore.fetchWallets().catch(() => {})
  }
  if (walletStore.activeWallet?.currency) {
    selectedCurrency.value = walletStore.activeWallet.currency
  }
})

const handleAmountInput = (e) => {
  const val = e.target.value.replace(/[^0-9.]/g, '')
  amount.value = val
  e.target.value = val
}

const generateLink = () => {
  errorMessage.value = ''
  if (!linkName.value.trim()) {
    errorMessage.value = 'Please enter a payment link name.'
    return
  }
  const slug = linkName.value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const refCode = 'BLP-' + Math.random().toString(36).substring(2, 8).toUpperCase()
  const tag = selectedWallet.value?.wallet_tag || authStore.user?.tag || '@blocpoint'
  const params = new URLSearchParams({
    ref: refCode,
    to: tag,
    currency: selectedCurrency.value,
    ...(amount.value ? { amount: amount.value } : {}),
    ...(description.value ? { desc: description.value.trim() } : {}),
  })
  generatedLink.value = `https://app.blocpoint.africa/pay/${slug || 'link'}?${params.toString()}`
}

const copyLink = async () => {
  if (!generatedLink.value) return
  await navigator.clipboard.writeText(generatedLink.value)
  copied.value = true
  setTimeout(() => { copied.value = false }, 2000)
}

const shareWhatsApp = () => {
  if (!generatedLink.value) return
  const amtText = amount.value ? ` (${selectedCurrency.value} ${Number(amount.value).toLocaleString()})` : ''
  const msg = encodeURIComponent(`Pay "${linkName.value}"${amtText} via Blocpoint:\n${generatedLink.value}`)
  window.open(`https://wa.me/?text=${msg}`, '_blank')
}
</script>

<template>
  <AppShell title="Payment Link">
    <div class="space-y-6 pb-24 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div class="flex items-center gap-4 px-2">
        <button @click="router.back()" class="w-10 h-10 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 flex items-center justify-center shadow-sm active:scale-90 transition-transform">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <div class="flex items-center gap-3">
          <img src="/icons/3d/link.png" alt="Payment Link" class="w-9 h-9 object-contain" />
          <div>
            <h2 class="text-sm font-bold text-slate-800 dark:text-white">Create Payment Link</h2>
            <p class="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Collect payments into any wallet</p>
          </div>
        </div>
      </div>

      <div v-if="errorMessage" class="mx-2 p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-xs font-bold text-rose-500">
        {{ errorMessage }}
      </div>

      <div class="mx-2 p-5 bg-white/70 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200 dark:border-white/10 rounded-3xl space-y-5">
        <div class="space-y-2">
          <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Receiving Wallet</label>
          <select
            v-model="selectedCurrency"
            class="w-full h-12 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-primary"
          >
            <option v-for="w in wallets" :key="w.currency" :value="w.currency">
              {{ w.currency }} Wallet ({{ w.wallet_tag || 'Active' }}) — Bal: {{ Number(w.available_balance || 0).toLocaleString() }}
            </option>
            <option v-if="!wallets.length" value="NGN">NGN Wallet</option>
          </select>
        </div>

        <div class="space-y-2">
          <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Link Name</label>
          <input
            v-model="linkName"
            type="text"
            placeholder="e.g. Consultation Fee / Order #104"
            class="w-full h-12 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-primary"
          />
        </div>

        <div class="space-y-2">
          <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Amount ({{ selectedCurrency }})</label>
          <input
            v-model="amount"
            type="text"
            inputmode="decimal"
            placeholder="Leave blank for open amount"
            @input="handleAmountInput"
            class="w-full h-12 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 text-sm font-black text-slate-800 dark:text-white outline-none focus:border-primary"
          />
        </div>

        <div class="space-y-2">
          <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Description</label>
          <textarea
            v-model="description"
            rows="3"
            placeholder="What is this payment link for?"
            class="w-full rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 p-4 text-xs font-semibold text-slate-800 dark:text-white outline-none focus:border-primary"
          ></textarea>
        </div>

        <button
          @click="generateLink"
          class="w-full h-14 bg-primary text-white text-xs font-black rounded-2xl shadow-lg shadow-primary/30 active:scale-95 transition-all uppercase tracking-widest"
        >
          Generate Payment Link
        </button>
      </div>

      <div v-if="generatedLink" class="mx-2 p-5 bg-emerald-500/10 border border-emerald-500/20 rounded-3xl space-y-4 animate-in zoom-in-95 duration-300">
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Link Ready</span>
          <span class="text-[10px] font-bold text-slate-500">{{ selectedCurrency }} • {{ linkName }}</span>
        </div>
        <div class="p-3 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-700 dark:text-slate-200 break-all">
          {{ generatedLink }}
        </div>
        <div class="grid grid-cols-2 gap-3">
          <button
            @click="copyLink"
            class="h-11 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold uppercase tracking-wider active:scale-95 transition-all"
          >
            {{ copied ? 'Copied!' : 'Copy Link' }}
          </button>
          <button
            @click="shareWhatsApp"
            class="h-11 rounded-xl bg-emerald-600 text-white text-xs font-bold uppercase tracking-wider active:scale-95 transition-all"
          >
            Share WhatsApp
          </button>
        </div>
      </div>
    </div>
  </AppShell>
</template>

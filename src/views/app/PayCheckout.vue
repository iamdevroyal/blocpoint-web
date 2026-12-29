<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import apiClient from '../../api/axios'
import { useAuthStore } from '../../stores/auth'
import PinInput from '../../components/ui/PinInput.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const reference = route.params.reference
const loading = ref(true)
const details = ref(null)
const error = ref('')
const customAmount = ref('')
const pin = ref('')
const isPaying = ref(false)
const paidSuccess = ref(false)
const payRef = ref('')

onMounted(async () => {
  try {
    const res = await apiClient.get(`/business/pay/${encodeURIComponent(reference)}`)
    details.value = res.data?.data ?? null
    if (details.value?.amount) {
      customAmount.value = String(details.value.amount)
    }
  } catch (err) {
    error.value = err?.response?.data?.message || 'Payment link or invoice not found.'
  } finally {
    loading.value = false
  }
})

const payWithWallet = async () => {
  if (!authStore.isAuthenticated) {
    router.push(`/auth/login?redirect=${encodeURIComponent(route.fullPath)}`)
    return
  }
  if (pin.value.length !== 4) {
    error.value = 'Enter your 4-digit PIN to authorize payment.'
    return
  }
  error.value = ''
  isPaying.value = true
  try {
    const idempKey = `bpay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const res = await apiClient.post(
      `/business/pay/${encodeURIComponent(reference)}`,
      {
        pin: pin.value,
        amount: details.value?.is_open_amount ? Number(customAmount.value) : undefined,
      },
      { headers: { 'Idempotency-Key': idempKey } }
    )
    payRef.value = res.data?.data?.reference || reference
    paidSuccess.value = true
  } catch (err) {
    pin.value = ''
    error.value = err?.response?.data?.message || 'Payment failed. Please try again.'
  } finally {
    isPaying.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white flex items-center justify-center p-4">
    <div class="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-[2rem] p-6 shadow-2xl space-y-6">
      <div class="flex items-center justify-between">
        <img src="/blocpoint-white.png" alt="BlocPoint" class="h-7 w-auto hidden dark:block" />
        <img src="/blocpoint.png" alt="BlocPoint" class="h-7 w-auto dark:hidden" />
        <span class="text-[10px] font-black uppercase tracking-widest text-primary bg-primary/10 px-3 py-1 rounded-full">
          Checkout
        </span>
      </div>

      <div v-if="loading" class="py-12 text-center text-xs font-bold text-slate-400">Loading payment details...</div>

      <div v-else-if="paidSuccess" class="py-8 text-center space-y-4">
        <div class="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center text-3xl mx-auto">✓</div>
        <h2 class="text-lg font-black">Payment Successful</h2>
        <p class="text-xs text-slate-400">Reference: {{ payRef }}</p>
        <button @click="router.push('/app/dashboard')" class="w-full h-12 rounded-2xl bg-primary text-white text-xs font-black uppercase tracking-widest">
          Done
        </button>
      </div>

      <div v-else-if="!details" class="py-10 text-center space-y-3">
        <p class="text-sm font-bold text-rose-500">{{ error || 'Not found' }}</p>
        <button @click="router.push('/app/dashboard')" class="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold">
          Back Home
        </button>
      </div>

      <template v-else>
        <div class="p-4 rounded-2xl bg-slate-100/80 dark:bg-white/5 space-y-1">
          <p class="text-[10px] font-bold uppercase tracking-widest text-slate-400">
            {{ details.kind === 'invoice' ? `Invoice ${details.invoice_number}` : 'Payment Link' }} · {{ details.merchant_name }}
          </p>
          <h1 class="text-base font-black">{{ details.title }}</h1>
          <p v-if="details.description" class="text-xs text-slate-400">{{ details.description }}</p>
          <p v-if="!details.is_open_amount" class="text-2xl font-black text-primary pt-2">
            {{ details.currency }} {{ Number(details.amount).toLocaleString() }}
          </p>
        </div>

        <div v-if="details.is_open_amount" class="space-y-1.5">
          <label class="text-[10px] font-bold uppercase tracking-widest text-slate-400 block">Enter Amount ({{ details.currency }})</label>
          <input v-model="customAmount" type="text" inputmode="decimal" placeholder="0.00" class="w-full h-12 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 text-base font-black outline-none" />
        </div>

        <div v-if="details.virtual_account_number" class="p-4 rounded-2xl border border-slate-200 dark:border-white/10 space-y-1 text-xs">
          <p class="text-[10px] font-bold uppercase tracking-widest text-slate-400">Bank Transfer Option</p>
          <p class="font-bold">{{ details.virtual_bank_name }}</p>
          <p class="font-mono text-sm font-black">{{ details.virtual_account_number }}</p>
        </div>

        <div v-if="authStore.isAuthenticated" class="space-y-4">
          <PinInput v-model="pin" :length="4" label="Enter 4-Digit Wallet PIN" />
          <p v-if="error" class="text-xs font-bold text-rose-500 text-center">{{ error }}</p>
          <button @click="payWithWallet" :disabled="isPaying" class="w-full h-13 py-3.5 rounded-2xl bg-primary text-white text-xs font-black uppercase tracking-widest disabled:opacity-50">
            {{ isPaying ? 'Processing...' : 'Pay with BlocPoint Wallet' }}
          </button>
        </div>
        <button v-else @click="payWithWallet" class="w-full h-13 py-3.5 rounded-2xl bg-primary text-white text-xs font-black uppercase tracking-widest">
          Sign In to Pay with BlocPoint
        </button>
      </template>
    </div>
  </div>
</template>

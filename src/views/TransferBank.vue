
<script setup>
import { ref, watch, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import AppShell from '../components/layout/AppShell.vue'
import LoadingOverlay from '../components/ui/LoadingOverlay.vue'
import TransactionStatusModal from '../components/ui/TransactionStatusModal.vue'

import apiClient from '../api/axios'
import { useWalletStore } from '../stores/wallet'
import { useSavingsStore } from '../stores/savings'
import { useDashboardStore } from '../stores/dashboard'

const router = useRouter()
const walletStore = useWalletStore()
const savingsStore = useSavingsStore()
const dashboardStore = useDashboardStore()

const step = ref(1) // 1: Acc No & Bank, 2: Amount & Confirm
const accountNo = ref('')
const selectedBank = ref(null)
const verifiedName = ref('')
const showBankModal = ref(false)
const bankSearch = ref('')
const isLoadingBanks = ref(false)
const isSearching = ref(false)
const amount = ref('')
const remark = ref('')
const showStatus = ref(false)
const errorMessage = ref('')
const txReference = ref('')

// Added state for OPay Checkout UX & Pin
const showCheckout = ref(false)
const showPin = ref(false)
const showStampDutyModal = ref(false)
const showCategoryModal = ref(false)
const selectedCategory = ref(null)
const saveBeneficiary = ref(false)

const quickAmounts = [
  { value: '500', label: '₦500.00', free: true },
  { value: '1000', label: '₦1,000.00', free: true },
  { value: '2000', label: '₦2,000.00', free: true },
  { value: '5000', label: '₦5,000.00', free: true },
  { value: '9999', label: '₦9,999.00', free: true },
  { value: '10000', label: '₦10,000.00', free: false },
]

const paymentCategories = [
  { id: 'food', label: 'Food', desc: 'Payment for food and groceries.', icon: '🍜' },
  { id: 'rent', label: 'Rent', desc: 'Rent and accommodation payment.', icon: '🏠' },
  { id: 'school', label: 'School', desc: 'School fees and education expenses.', icon: '🎓' },
  { id: 'salary', label: 'Salary', desc: 'Salary and wages payment.', icon: '💼' },
  { id: 'healthcare', label: 'Healthcare', desc: 'Medical and healthcare payment.', icon: '🏥' },
  { id: 'transport', label: 'Transport', desc: 'Fuel, ride-hailing, and travel expenses.', icon: '🚗' },
  { id: 'utilities', label: 'Utilities', desc: 'Power, internet, and household bills.', icon: '⚡' },
  { id: 'gift', label: 'Gift & Family', desc: 'Support and gifts to family or friends.', icon: '🎁' },
]

// Pricing & Rewards Logic
const mockRewardsBalance = ref(150.00) // Dummy accrued rewards map 1-1 to NGN
const useRewards = ref(false)
const paymentMethod = ref('wallet') // 'wallet' or 'blocflex'

const transferFee = computed(() => {
  return 25
})

const stampDutyFee = computed(() => {
  const base = parseFloat(amount.value) || 0
  return base >= 10000 ? 50 : 0
})

const rewardsOffset = computed(() => {
  if (!useRewards.value) return 0
  return Math.min(transferFee.value, mockRewardsBalance.value)
})

const totalPayable = computed(() => {
  const base = parseFloat(amount.value) || 0
  return base + transferFee.value + stampDutyFee.value - rewardsOffset.value
})

const walletBalance = computed(() => walletStore.activeWallet?.available_balance || 0)
const flexBalance = computed(() => {
    const flex = savingsStore.overview?.breakdown?.find(v => v.product_code === 'blocflex')
    return flex ? flex.available_balance : 0
})

const activeBalance = computed(() => {
  return paymentMethod.value === 'blocflex' ? flexBalance.value : walletBalance.value
})

const isInsufficientFund = computed(() => {
  const base = parseFloat(amount.value) || 0
  return base > 0 && totalPayable.value > activeBalance.value
})

const handleAccountInput = (event) => {
  const val = event.target.value.replace(/\D/g, '')
  accountNo.value = val
  event.target.value = val
  
  // Clear verification if input changes
  verifiedName.value = ''
}

const handleAmountInput = (event) => {
  const val = event.target.value.replace(/\D/g, '')
  amount.value = val
  event.target.value = val
}
const pin = ref(['', '', '', ''])
const pinInputs = ref([])

const banks = ref([])

const filteredBanks = computed(() => {
  const q = bankSearch.value.trim().toLowerCase()
  if (!q) return banks.value
  return banks.value.filter(b => b.name.toLowerCase().includes(q) || String(b.code).toLowerCase().includes(q))
})

const fetchBanks = async () => {
  isLoadingBanks.value = true
  try {
    const res = await apiClient.get('/transfers/banks')
    const list = res.data?.data || []
    banks.value = list.map(b => ({
      code: b.code,
      name: b.name,
      logo: '🏦',
    }))
  } catch (err) {
    errorMessage.value = err?.response?.data?.message || 'Failed to load bank list.'
  } finally {
    isLoadingBanks.value = false
  }
}

onMounted(() => {
  fetchBanks()
  if (!walletStore.wallets.length) {
    walletStore.fetchWallets().catch(() => {})
  }
})

// Automated Verification Watcher
watch([accountNo, selectedBank], async ([newAcc, newBank]) => {
  errorMessage.value = ''
  if (newAcc.length === 10 && newBank) {
    isSearching.value = true
    verifiedName.value = ''
    try {
      const res = await apiClient.post('/transfers/resolve-account', {
        bank_code: newBank.code,
        account_number: newAcc,
      })
      verifiedName.value = res.data?.data?.account_name || ''
      if (!verifiedName.value) {
        errorMessage.value = 'Could not resolve account name.'
      }
    } catch (err) {
      verifiedName.value = ''
      errorMessage.value = err?.response?.data?.message || 'Unable to verify account details.'
    } finally {
      isSearching.value = false
    }
  } else {
    verifiedName.value = ''
  }
})

const handlePinInput = (index, event) => {
  const val = event.target.value
  const char = val.slice(-1)
  
  if (char && /^[0-9]$/.test(char)) {
    pin.value[index] = char
    if (index < 3) {
      pinInputs.value[index + 1]?.focus()
    }
  } else {
    pin.value[index] = ''
  }
}

const handleBackspace = (index, event) => {
  if (event.key === 'Backspace') {
    if (!pin.value[index] && index > 0) {
      pinInputs.value[index - 1]?.focus()
    } else {
      pin.value[index] = ''
    }
  }
}

const processTransfer = async () => {
  const pinCode = pin.value.join('')
  if (pinCode.length !== 4) {
    errorMessage.value = 'Please enter your 4-digit PIN.'
    return
  }

  errorMessage.value = ''
  isSearching.value = true
  try {
    const narrationText = selectedCategory.value
      ? (remark.value ? `${selectedCategory.value.label} - ${remark.value}` : selectedCategory.value.label)
      : (remark.value || undefined)

    const res = await apiClient.post('/transfers/bank', {
      bank_code: selectedBank.value.code,
      bank_name: selectedBank.value.name,
      account_number: accountNo.value,
      account_name: verifiedName.value,
      currency: walletStore.activeCurrency || 'NGN',
      amount: parseFloat(amount.value),
      narration: narrationText,
      save_beneficiary: saveBeneficiary.value,
      pin: pinCode,
    })

    txReference.value = res.data?.data?.reference || ''
    showPin.value = false
    showCheckout.value = false
    pin.value = ['', '', '', '']
    showStatus.value = true

    await Promise.allSettled([
      walletStore.fetchWallets(),
      dashboardStore.fetchDashboard(true),
    ])
  } catch (err) {
    pin.value = ['', '', '', '']
    errorMessage.value = err?.response?.data?.message || 'Bank transfer failed. Please try again.'
  } finally {
    isSearching.value = false
  }
}

const goBack = () => {
  if (step.value > 1) {
    step.value--
  } else {
    router.back()
  }
}
</script>

<template>
  <AppShell title="To Other Bank">
    <div class="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-24">
      <!-- Header -->
      <div class="flex items-center gap-4 px-2">
        <button @click="goBack" class="w-10 h-10 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 flex items-center justify-center shadow-sm active:scale-90 transition-transform">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <div>
          <h2 class="text-sm font-bold text-slate-800 dark:text-white">
            {{ step === 1 ? 'Bank Details' : step === 2 ? 'Transfer Details' : 'Verify Transaction' }}
          </h2>
          <p class="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
            {{ step === 1 ? '10-digit account number' : step === 2 ? 'Set amount & remark' : 'Confirm with your PIN' }}
          </p>
        </div>
      </div>

      <!-- Error Banner -->
      <div v-if="errorMessage" class="mx-2 p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-xs font-bold text-rose-500">
        {{ errorMessage }}
      </div>

      <!-- Step 1: Account & Bank -->
      <div v-if="step === 1" class="space-y-6 px-2">
        <div class="space-y-4">
          <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block px-1">Account Number</label>
          <input 
            v-model="accountNo"
            type="tel" 
            inputmode="numeric"
            pattern="[0-9]*"
            maxlength="10"
            placeholder="0123456789"
            class="w-full h-14 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200 dark:border-white/10 rounded-2xl px-5 text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
            @input="handleAccountInput"
          />
        </div>

        <div class="space-y-4">
          <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block px-1">Select Bank</label>
          <button 
            @click="showBankModal = true"
            class="w-full h-14 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200 dark:border-white/10 rounded-2xl px-5 flex items-center justify-between text-left"
          >
            <span class="text-sm font-bold" :class="selectedBank ? 'text-slate-800 dark:text-white' : 'text-slate-400'">
              {{ selectedBank ? selectedBank.name : 'Choose receiving bank' }}
            </span>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="opacity-50"><path d="m6 9 6 6 6-6"/></svg>
          </button>
        </div>

        <!-- Verification Detail Display -->
        <div v-if="verifiedName" class="p-5 bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20 rounded-3xl flex items-center gap-4 animate-in zoom-in-95 duration-500">
          <div class="w-10 h-10 bg-emerald-500 text-white rounded-xl flex items-center justify-center text-lg">👤</div>
          <div>
            <h4 class="text-[11px] font-black text-emerald-500 uppercase tracking-widest">Account Verified</h4>
            <p class="text-sm font-extrabold text-slate-800 dark:text-white">{{ verifiedName }}</p>
          </div>
        </div>

        <!-- Loading State -->
        <div v-if="isSearching" class="p-5 flex items-center justify-center gap-3 bg-slate-50 dark:bg-white/5 rounded-3xl border border-dashed border-slate-200 dark:border-white/10">
          <div class="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          <span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Verifying Account...</span>
        </div>

        <button 
          @click="step = 2"
          :disabled="!verifiedName"
          class="w-full h-14 bg-primary text-white text-xs font-bold rounded-2xl shadow-lg shadow-primary/30 active:scale-95 transition-all uppercase tracking-widest mt-4 disabled:opacity-50 disabled:pointer-events-none"
        >
          Proceed
        </button>
      </div>

      <!-- Step 2: Amount & Confirm -->
      <div v-if="step === 2" class="space-y-6 px-2 animate-in slide-in-from-right-4 duration-500">
        <!-- Verified Acc Info -->
        <div class="p-5 bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20 rounded-3xl flex items-center gap-4">
          <div class="w-12 h-12 bg-emerald-500 text-white rounded-2xl flex items-center justify-center text-xl">👤</div>
          <div>
            <h4 class="text-sm font-extrabold text-slate-800 dark:text-white">{{ verifiedName }}</h4>
            <p class="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">{{ selectedBank.name }} • {{ accountNo }}</p>
          </div>
        </div>

        <!-- Amount Input Card -->
        <div class="p-5 bg-white/70 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200 dark:border-white/10 rounded-3xl space-y-4">
          <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Amount</label>
          <div class="relative border-b border-slate-200 dark:border-white/10 pb-3">
            <span class="absolute left-0 top-1/2 -translate-y-1/2 text-2xl font-black text-slate-800 dark:text-white">₦</span>
            <input 
              v-model="amount"
              type="number" 
              inputmode="numeric"
              pattern="[0-9]*"
              placeholder="0.00" 
              class="w-full bg-transparent pl-7 text-3xl font-black text-slate-800 dark:text-white outline-none placeholder:text-slate-300 dark:placeholder:text-white/10"
              @input="handleAmountInput"
            />
          </div>

          <!-- Balance, Fee & Stamp Duty -->
          <div class="space-y-1.5 text-xs">
            <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span class="font-semibold">Balance ₦{{ activeBalance.toLocaleString('en-US', { minimumFractionDigits: 0 }) }}</span>
              <span class="font-semibold">Fee ₦{{ transferFee.toLocaleString() }}</span>
            </div>
            <div class="flex items-center justify-between">
              <button type="button" @click="showStampDutyModal = true" class="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-semibold hover:text-primary transition-colors">
                <span>Stamp Duty</span>
                <span class="w-4 h-4 rounded-full border border-slate-400 dark:border-slate-500 text-[10px] flex items-center justify-center font-bold">i</span>
              </button>
              <span class="font-bold text-slate-800 dark:text-white">₦{{ stampDutyFee }}</span>
            </div>
            <p v-if="isInsufficientFund" class="text-[11px] font-bold text-rose-500 pt-0.5">Insufficient Fund</p>
          </div>

          <!-- Pre-formatted Quick Amounts -->
          <div class="grid grid-cols-3 gap-2.5 pt-2">
            <button
              v-for="qa in quickAmounts"
              :key="qa.value"
              type="button"
              @click="amount = qa.value"
              class="relative py-3 px-2 rounded-2xl border text-center transition-all active:scale-95"
              :class="amount === qa.value
                ? 'bg-primary/10 border-primary text-primary'
                : 'bg-slate-100/80 dark:bg-white/5 border-transparent text-slate-800 dark:text-white hover:bg-slate-200/70 dark:hover:bg-white/10'"
            >
              <span
                v-if="qa.free"
                class="absolute -top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[9px] font-bold leading-none shadow-sm"
              >
                Free
              </span>
              <span class="text-xs font-extrabold">{{ qa.label }}</span>
            </button>
          </div>
        </div>

        <!-- What is this payment for? -->
        <div class="p-5 bg-white/70 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200 dark:border-white/10 rounded-3xl space-y-3">
          <label class="text-xs font-bold text-slate-800 dark:text-white block">What is this payment for?</label>

          <button
            type="button"
            @click="showCategoryModal = true"
            class="w-full p-3.5 rounded-2xl bg-slate-100/80 dark:bg-white/5 flex items-center justify-between text-left active:scale-[0.99] transition-all"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center text-lg shrink-0 shadow-sm">
                {{ selectedCategory ? selectedCategory.icon : '💬' }}
              </div>
              <div class="min-w-0">
                <p class="text-xs font-bold text-slate-800 dark:text-white truncate">
                  {{ selectedCategory ? selectedCategory.label : 'Select a category' }}
                </p>
                <p class="text-[11px] text-slate-400 truncate">
                  {{ selectedCategory ? selectedCategory.desc : 'Food, Rent, School, Salary...' }}
                </p>
              </div>
            </div>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="text-slate-400 shrink-0"><path d="m6 9 6 6 6-6"/></svg>
          </button>

          <input 
            v-model="remark"
            type="text" 
            placeholder="Or type your own narration..." 
            class="w-full h-12 bg-slate-100/80 dark:bg-white/5 rounded-2xl px-4 text-xs font-semibold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-slate-400"
          />

          <div class="flex items-center justify-between pt-1">
            <span class="text-xs font-semibold text-slate-700 dark:text-slate-300">Save as beneficiary</span>
            <button
              type="button"
              @click="saveBeneficiary = !saveBeneficiary"
              :class="saveBeneficiary ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-700'"
              class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200"
            >
              <span
                :class="saveBeneficiary ? 'translate-x-5' : 'translate-x-0'"
                class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200"
              ></span>
            </button>
          </div>
        </div>

        <button @click="showCheckout = true" :disabled="!amount || amount <= 0 || isInsufficientFund" class="w-full h-14 bg-primary text-white text-xs font-bold rounded-2xl shadow-lg shadow-primary/30 active:scale-95 transition-all uppercase tracking-widest mt-2 disabled:opacity-50 disabled:pointer-events-none">
          Next
        </button>
      </div>

      <!-- OPay Style Checkout Bottom Sheet -->
      <Transition name="fade">
        <div v-if="showCheckout" class="fixed inset-0 z-[60] bg-slate-950/40 backdrop-blur-sm" @click="showCheckout = false"></div>
      </Transition>
      <Transition name="slide-up">
        <div v-if="showCheckout" class="fixed inset-x-0 bottom-0 z-[70] pointer-events-none flex flex-col justify-end h-full">
          <!-- Maximum height capped so it never covers the entire screen, but uses flex to manage inner overflow -->
          <div class="pointer-events-auto bg-slate-50 dark:bg-slate-950 rounded-t-[2rem] shadow-2xl animate-in slide-in-from-bottom-full duration-300 w-full flex flex-col max-h-[85vh]">
            
            <!-- Scrollable Content Viewport -->
            <div class="flex-1 overflow-y-auto px-4 pt-4 pb-2 relative">
              <!-- Header with Close -->
              <div class="flex items-center justify-between mb-2 sticky top-0 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-sm z-10 py-1">
                <button @click="showCheckout = false" class="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                </button>
              </div>
              
              <!-- Hero Amount -->
              <div class="text-center mb-4">
                <h2 class="text-3xl font-black text-slate-800 dark:text-white mb-1">₦{{ totalPayable.toLocaleString('en-US', {minimumFractionDigits: 2}) }}</h2>
              </div>

              <!-- Transaction Details Table -->
              <div class="space-y-3 mb-4 text-xs">
                <div class="flex justify-between items-center">
                  <span class="text-slate-500">Bank</span>
                  <span class="font-bold flex items-center gap-1.5 text-slate-800 dark:text-white">
                    <div class="w-3 h-3 bg-primary/20 text-primary rounded flex items-center justify-center text-[8px]">🏦</div> 
                    {{ selectedBank?.name }}
                  </span>
                </div>
                <div class="flex justify-between items-center">
                  <span class="text-slate-500">Account No</span>
                  <span class="font-bold text-slate-800 dark:text-white">{{ accountNo }}</span>
                </div>
                <div class="flex justify-between items-start">
                  <span class="text-slate-500">Name</span>
                  <span class="font-bold text-slate-800 dark:text-white text-right max-w-[65%] leading-tight">{{ verifiedName }}</span>
                </div>
                <div class="flex justify-between items-center pt-1.5 border-t border-slate-200 dark:border-white/10">
                  <span class="text-slate-500">Amount</span>
                  <span class="font-bold text-slate-800 dark:text-white">₦{{ parseFloat(amount).toLocaleString('en-US', {minimumFractionDigits: 2}) }}</span>
                </div>
                <div class="flex justify-between items-center">
                  <span class="text-slate-500">Fee</span>
                  <span class="font-bold text-slate-800 dark:text-white">₦{{ transferFee.toLocaleString('en-US', {minimumFractionDigits: 2}) }}</span>
                </div>
                <div class="flex justify-between items-center">
                  <span class="text-slate-500">Stamp Duty</span>
                  <span class="font-bold text-slate-800 dark:text-white">₦{{ stampDutyFee.toLocaleString('en-US', {minimumFractionDigits: 2}) }}</span>
                </div>
                
                <!-- Rewards Toggle Strip -->
                <div class="flex justify-between items-center pt-1.5 border-t border-slate-200 dark:border-white/10">
                  <div class="flex items-center gap-2">
                    <span class="text-slate-500 text-[10px] font-bold uppercase tracking-widest">Rewards Offset</span>
                    <p class="text-[9px] text-amber-500 font-bold bg-amber-500/10 px-1.5 py-0.5 rounded-full">Available: ₦{{ mockRewardsBalance }}</p>
                  </div>
                  <div class="flex items-center gap-2">
                    <span v-if="rewardsOffset > 0" class="text-[10px] font-black text-emerald-500">-₦{{ rewardsOffset.toLocaleString('en-US', {minimumFractionDigits: 2}) }}</span>
                    <button @click="useRewards = !useRewards" :class="[useRewards ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-700']" class="relative inline-flex h-4 w-8 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none">
                      <span :class="[useRewards ? 'translate-x-4 bg-white' : 'translate-x-0 bg-white']" class="pointer-events-none inline-block h-3 w-3 transform rounded-full shadow ring-0 transition duration-200 ease-in-out"></span>
                    </button>
                  </div>
                </div>
              </div>

              <!-- Payment Method Selector -->
              <div class="mb-2 relative">
                <label class="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Payment Method</label>
                <div class="relative">
                  <select v-model="paymentMethod" class="w-full appearance-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-primary focus:ring-2 focus:ring-primary/20">
                    <option value="wallet">💸 Main Wallet (₦{{ walletBalance.toLocaleString('en-US', {minimumFractionDigits: 2}) }})</option>
                    <option value="blocflex">🏦 BlocFlex (₦{{ flexBalance.toLocaleString('en-US', {minimumFractionDigits: 2}) }})</option>
                  </select>
                  <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-500">
                    <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                  </div>
                </div>
              </div>
            </div>

            <!-- Sticky Action Footer -->
            <div class="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-white/5 shrink-0 z-20 pb-safe">
              <button @click="showPin = true" class="w-full h-12 bg-primary text-white text-[13px] font-black rounded-2xl shadow-xl shadow-primary/30 active:scale-95 transition-all">
                Pay Securely
              </button>
            </div>
          </div>
        </div>
      </Transition>

      <!-- Step 3: PIN Modal over Checkout -->
      <Transition name="fade">
        <div v-if="showPin" class="fixed inset-0 z-[80] bg-slate-950/40 backdrop-blur-sm" @click="showPin = false"></div>
      </Transition>
      <Transition name="slide-up">
        <div v-if="showPin" class="fixed inset-x-0 bottom-0 z-[90] pointer-events-none flex flex-col justify-end h-full">
          <div class="pointer-events-auto bg-white dark:bg-slate-900 rounded-t-[2.5rem] p-6 pt-10 pb-8 shadow-2xl animate-in slide-in-from-bottom-full duration-300 flex flex-col items-center">
            <div class="text-center space-y-2 mb-8 w-full">
              <h3 class="text-lg font-extrabold text-slate-800 dark:text-white">Authorize Transfer</h3>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total: <span class="text-slate-800 dark:text-white font-black">₦{{ totalPayable.toLocaleString('en-US', {minimumFractionDigits: 2}) }}</span></p>
            </div>

            <div class="flex justify-center gap-4 mb-8 w-full">
              <input 
                v-for="(n, i) in 4" :key="i"
                :ref="el => { if (el) pinInputs[i] = el }"
                v-model="pin[i]"
                type="password"
                inputmode="numeric"
                pattern="[0-9]*"
                maxlength="1"
                class="w-14 h-14 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-white/10 rounded-2xl text-center text-xl font-black focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all"
                @input="handlePinInput(i, $event)"
                @keydown="handleBackspace(i, $event)"
              />
            </div>

            <div class="w-full shrink-0 space-y-3">
              <p v-if="errorMessage" class="text-center text-xs font-bold text-rose-500">{{ errorMessage }}</p>
              <button @click="processTransfer" :disabled="isSearching" class="w-full h-14 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[15px] font-black rounded-2xl shadow-xl active:scale-95 transition-all uppercase tracking-widest disabled:opacity-50">
                Confirm Payment
              </button>
            </div>
          </div>
        </div>
      </Transition>

      <!-- Bank Selection Modal -->
      <Transition name="fade">
        <div v-if="showBankModal" class="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <div class="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" @click="showBankModal = false"></div>
          <div class="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div class="p-6 border-b border-slate-100 dark:border-white/5 space-y-3">
              <h3 class="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-widest">Select Bank</h3>
              <input
                v-model="bankSearch"
                type="text"
                placeholder="Search bank name..."
                class="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-4 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-primary"
              />
            </div>
            <div class="max-h-[60vh] overflow-y-auto p-2">
              <div v-if="isLoadingBanks" class="p-6 text-center text-xs font-bold text-slate-400">Loading banks...</div>
              <div v-else-if="filteredBanks.length === 0" class="p-6 text-center text-xs font-bold text-slate-400">No banks found.</div>
              <button 
                v-for="bank in filteredBanks" :key="bank.code"
                @click="selectedBank = bank; showBankModal = false; bankSearch = ''"
                class="w-full flex items-center gap-4 p-4 hover:bg-slate-50 dark:hover:bg-white/5 rounded-2xl transition-colors text-left"
              >
                <div class="w-10 h-10 bg-slate-100 dark:bg-white/10 rounded-xl flex items-center justify-center text-xl shrink-0">{{ bank.logo }}</div>
                <span class="text-sm font-bold text-slate-800 dark:text-white">{{ bank.name }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>

      <!-- Stamp Duty Notice Modal -->
      <Transition name="fade">
        <div v-if="showStampDutyModal" class="fixed inset-0 z-[130] flex items-center justify-center p-6">
          <div class="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" @click="showStampDutyModal = false"></div>
          <div class="relative w-full max-w-xs bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-white/10 space-y-4 text-center">
            <h3 class="text-base font-extrabold text-slate-900 dark:text-white">Stamp Duty Notice</h3>
            <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This transfer incurs a <strong class="text-slate-900 dark:text-white">₦50</strong> stamp duty charge under the recently signed Nigeria Tax effective January 01, 2026, no charge on amount below 10,000.
            </p>
            <div class="flex justify-end pt-1">
              <button
                type="button"
                @click="showStampDutyModal = false"
                class="px-5 py-2 text-xs font-extrabold text-primary uppercase tracking-wider hover:bg-primary/10 rounded-xl transition-colors"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      </Transition>

      <!-- What is this payment for? Category Modal -->
      <Transition name="fade">
        <div v-if="showCategoryModal" class="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div class="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" @click="showCategoryModal = false"></div>
          <div class="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl overflow-hidden max-h-[80vh] flex flex-col">
            <div class="p-5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
              <h3 class="text-base font-extrabold text-slate-900 dark:text-white">What is this payment for?</h3>
              <button
                type="button"
                @click="showCategoryModal = false"
                class="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-slate-500"
              >
                ✕
              </button>
            </div>
            <div class="overflow-y-auto p-4 space-y-2.5">
              <button
                v-for="cat in paymentCategories"
                :key="cat.id"
                type="button"
                @click="selectedCategory = cat; showCategoryModal = false"
                class="w-full flex items-center gap-4 p-4 rounded-2xl border transition-all text-left"
                :class="selectedCategory?.id === cat.id
                  ? 'bg-primary/5 border-primary'
                  : 'bg-slate-50 dark:bg-white/5 border-transparent hover:border-slate-200 dark:hover:border-white/10'"
              >
                <div class="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center text-xl shadow-sm shrink-0">
                  {{ cat.icon }}
                </div>
                <div class="min-w-0">
                  <p class="text-sm font-extrabold text-slate-800 dark:text-white">{{ cat.label }}</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">{{ cat.desc }}</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </Transition>

      <LoadingOverlay :show="isSearching" />
      <TransactionStatusModal 
        :show="showStatus"
        :amount="'₦' + (parseInt(amount, 10) || 0).toLocaleString()"
        message="Your bank transfer has been submitted for processing."
        :details="[
          { label: 'Recipient', value: verifiedName },
          { label: 'Bank', value: selectedBank?.name },
          { label: 'Acc No', value: accountNo },
          ...(txReference ? [{ label: 'Reference', value: txReference }] : [])
        ]"
        @action="router.push('/app/dashboard')"
        @close="showStatus = false"
      />
    </div>
  </AppShell>
</template>

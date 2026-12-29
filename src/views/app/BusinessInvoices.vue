<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import AppShell from '../../components/layout/AppShell.vue'
import { useWalletStore } from '../../stores/wallet'
import apiClient from '../../api/axios'

const router = useRouter()
const walletStore = useWalletStore()

const selectedCurrency = ref('NGN')
const clientName = ref('')
const clientEmail = ref('')
const clientPhone = ref('')
const itemTitle = ref('')
const amount = ref('')
const dueDate = ref(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10))
const invoice = ref(null)
const copied = ref(false)
const errorMessage = ref('')
const isSubmitting = ref(false)
const savedInvoices = ref([])

const wallets = computed(() => walletStore.wallets)
const selectedWallet = computed(() =>
  wallets.value.find(w => w.currency === selectedCurrency.value) || wallets.value[0] || null
)

const fetchInvoices = async () => {
  try {
    const res = await apiClient.get('/business/invoices')
    savedInvoices.value = res.data?.data ?? []
  } catch {
    savedInvoices.value = []
  }
}

onMounted(async () => {
  if (!walletStore.wallets.length) {
    await walletStore.fetchWallets().catch(() => {})
  }
  if (walletStore.activeWallet?.currency) {
    selectedCurrency.value = walletStore.activeWallet.currency
  }
  await fetchInvoices()
})

const handleAmountInput = (e) => {
  const val = e.target.value.replace(/[^0-9.]/g, '')
  amount.value = val
  e.target.value = val
}

const createInvoice = async () => {
  errorMessage.value = ''
  if (!clientName.value.trim() || !itemTitle.value.trim() || !amount.value || Number(amount.value) <= 0) {
    errorMessage.value = 'Please fill in client name, description, and a valid amount.'
    return
  }
  isSubmitting.value = true
  try {
    const res = await apiClient.post('/business/invoices', {
      currency: selectedCurrency.value,
      client_name: clientName.value.trim(),
      client_email: clientEmail.value.trim() || null,
      client_phone: clientPhone.value.trim() || null,
      item_title: itemTitle.value.trim(),
      amount: Number(amount.value),
      due_date: dueDate.value,
    })
    const created = res.data?.data
    if (created) {
      invoice.value = {
        number: created.invoice_number,
        clientName: created.client_name,
        clientEmail: created.client_email || '',
        clientPhone: created.client_phone || '',
        itemTitle: created.item_title,
        currency: created.currency,
        amount: created.amount,
        dueDate: created.due_date,
        walletTag: created.wallet_tag || selectedWallet.value?.wallet_tag || '@blocpoint',
        accountNumber: created.account_number || selectedWallet.value?.virtual_account_number || '',
        bankName: created.bank_name || selectedWallet.value?.virtual_bank_name || '',
        payUrl: created.pay_url,
      }
      savedInvoices.value = [created, ...savedInvoices.value]
    }
  } catch (err) {
    errorMessage.value = err?.response?.data?.message || 'Unable to generate invoice.'
  } finally {
    isSubmitting.value = false
  }
}

const invoiceMessage = computed(() => {
  if (!invoice.value) return ''
  const inv = invoice.value
  const bankLine = inv.accountNumber ? `\nBank: ${inv.bankName} (${inv.accountNumber})` : ''
  return `Invoice ${inv.number} from Blocpoint\nFor: ${inv.itemTitle}\nAmount: ${inv.currency} ${inv.amount.toLocaleString()}\nDue Date: ${inv.dueDate}\nWallet Tag: ${inv.walletTag}${bankLine}\nPay Online: ${inv.payUrl}`
})

const sendEmail = () => {
  if (!invoice.value) return
  const subject = encodeURIComponent(`Invoice ${invoice.value.number} — ${invoice.value.itemTitle}`)
  const body = encodeURIComponent(invoiceMessage.value)
  window.location.href = `mailto:${invoice.value.clientEmail}?subject=${subject}&body=${body}`
}

const sendWhatsApp = () => {
  if (!invoice.value) return
  let phone = invoice.value.clientPhone.replace(/\D/g, '')
  if (phone.startsWith('0') && phone.length === 11) phone = '234' + phone.slice(1)
  const text = encodeURIComponent(invoiceMessage.value)
  window.open(phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`, '_blank')
}

const copyInvoice = async () => {
  if (!invoice.value) return
  await navigator.clipboard.writeText(invoiceMessage.value)
  copied.value = true
  setTimeout(() => { copied.value = false }, 2000)
}
</script>

<template>
  <AppShell title="Invoices">
    <div class="space-y-6 pb-24 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div class="flex items-center gap-4 px-2">
        <button @click="router.back()" class="w-10 h-10 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 flex items-center justify-center shadow-sm active:scale-90 transition-transform">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <div class="flex items-center gap-3">
          <img src="/icons/3d/invoices.png" alt="Invoices" class="w-9 h-9 object-contain" />
          <div>
            <h2 class="text-sm font-bold text-slate-800 dark:text-white">Create &amp; Send Invoice</h2>
            <p class="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Bill clients via Email or WhatsApp</p>
          </div>
        </div>
      </div>

      <div v-if="errorMessage" class="mx-2 p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-xs font-bold text-rose-500">
        {{ errorMessage }}
      </div>

      <div class="mx-2 p-5 bg-white/70 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200 dark:border-white/10 rounded-3xl space-y-4">
        <div class="space-y-1.5">
          <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Receiving Wallet</label>
          <select
            v-model="selectedCurrency"
            class="w-full h-12 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-primary"
          >
            <option v-for="w in wallets" :key="w.currency" :value="w.currency">
              {{ w.currency }} Wallet ({{ w.wallet_tag || 'Active' }})
            </option>
            <option v-if="!wallets.length" value="NGN">NGN Wallet</option>
          </select>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Client Name</label>
            <input v-model="clientName" type="text" placeholder="e.g. Acme Studio" class="w-full h-12 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-primary" />
          </div>
          <div class="space-y-1.5">
            <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Due Date</label>
            <input v-model="dueDate" type="date" class="w-full h-12 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-primary" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Client Email</label>
            <input v-model="clientEmail" type="email" placeholder="client@example.com" class="w-full h-12 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-primary" />
          </div>
          <div class="space-y-1.5">
            <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Client WhatsApp / Phone</label>
            <input v-model="clientPhone" type="tel" placeholder="08012345678" class="w-full h-12 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-primary" />
          </div>
        </div>

        <div class="space-y-1.5">
          <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Service / Item Description</label>
          <input v-model="itemTitle" type="text" placeholder="e.g. Brand Design Retainer" class="w-full h-12 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-primary" />
        </div>

        <div class="space-y-1.5">
          <label class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Amount ({{ selectedCurrency }})</label>
          <input v-model="amount" type="text" inputmode="decimal" placeholder="0.00" @input="handleAmountInput" class="w-full h-12 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 text-sm font-black text-slate-800 dark:text-white outline-none focus:border-primary" />
        </div>

        <button
          @click="createInvoice"
          :disabled="isSubmitting"
          class="w-full h-14 bg-primary text-white text-xs font-black rounded-2xl shadow-lg shadow-primary/30 active:scale-95 transition-all uppercase tracking-widest disabled:opacity-50"
        >
          {{ isSubmitting ? 'Generating...' : 'Generate Invoice' }}
        </button>
      </div>

      <div v-if="savedInvoices.length" class="mx-2 p-5 bg-white/70 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200 dark:border-white/10 rounded-3xl space-y-3">
        <p class="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Recent Invoices</p>
        <div v-for="inv in savedInvoices" :key="inv.id" class="p-3 rounded-2xl bg-slate-100/70 dark:bg-white/5 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-xs font-bold text-slate-800 dark:text-white truncate">{{ inv.invoice_number }} · {{ inv.client_name }}</p>
            <p class="text-[10px] text-slate-400 truncate">{{ inv.currency }} {{ Number(inv.amount).toLocaleString() }} · {{ inv.status.toUpperCase() }}</p>
          </div>
          <span class="px-2.5 py-1 rounded-full text-[9px] font-black uppercase" :class="inv.status === 'paid' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'">
            {{ inv.status }}
          </span>
        </div>
      </div>

      <div v-if="invoice" class="mx-2 p-5 bg-white/80 dark:bg-slate-900/70 border border-primary/20 rounded-3xl space-y-4 shadow-xl">
        <div class="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
          <div>
            <p class="text-[10px] font-black text-primary uppercase tracking-widest">{{ invoice.number }}</p>
            <h4 class="text-sm font-extrabold text-slate-800 dark:text-white">{{ invoice.clientName }}</h4>
          </div>
          <div class="text-right">
            <p class="text-lg font-black text-slate-800 dark:text-white">{{ invoice.currency }} {{ invoice.amount.toLocaleString() }}</p>
            <p class="text-[10px] text-slate-400">Due {{ invoice.dueDate }}</p>
          </div>
        </div>
        <p class="text-xs text-slate-600 dark:text-slate-300">{{ invoice.itemTitle }}</p>
        <div class="grid grid-cols-3 gap-2.5">
          <button @click="sendEmail" class="h-11 rounded-xl bg-indigo-600 text-white text-[11px] font-bold uppercase tracking-wider active:scale-95 transition-all">
            Email
          </button>
          <button @click="sendWhatsApp" class="h-11 rounded-xl bg-emerald-600 text-white text-[11px] font-bold uppercase tracking-wider active:scale-95 transition-all">
            WhatsApp
          </button>
          <button @click="copyInvoice" class="h-11 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-bold uppercase tracking-wider active:scale-95 transition-all">
            {{ copied ? 'Copied!' : 'Copy' }}
          </button>
        </div>
      </div>
    </div>
  </AppShell>
</template>

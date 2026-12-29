<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import AppShell from '../../components/layout/AppShell.vue'
import apiClient from '../../api/axios'
import { transactionDisplayName, transactionIcon, formatTransactionAmount } from '../../utils/transaction'

const router = useRouter()
const transactions = ref([])
const isLoading = ref(false)
const period = ref('30d')

const fetchTxns = async () => {
  isLoading.value = true
  try {
    const res = await apiClient.get('/transactions', { params: { per_page: 50 } })
    const raw = res.data?.data?.data ?? res.data?.data ?? []
    transactions.value = Array.isArray(raw) ? raw : []
  } catch {
    transactions.value = []
  } finally {
    isLoading.value = false
  }
}

onMounted(fetchTxns)

const totalInflow = computed(() =>
  transactions.value
    .filter(t => ['deposit', 'wallet_credit', 'transfer_in', 'nip_credit', 'interest_credit'].includes(t.type))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0)
)

const totalOutflow = computed(() =>
  transactions.value
    .filter(t => !['deposit', 'wallet_credit', 'transfer_in', 'nip_credit', 'interest_credit'].includes(t.type))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0)
)

const netVolume = computed(() => totalInflow.value - totalOutflow.value)

const categoryBreakdown = computed(() => {
  const buckets = { Transfers: 0, Deposits: 0, Bills: 0, Savings: 0 }
  for (const t of transactions.value) {
    const amt = Number(t.amount || 0)
    if (['deposit', 'wallet_credit', 'transfer_in', 'nip_credit'].includes(t.type)) buckets.Deposits += amt
    else if (['airtime', 'data', 'cable_tv', 'bill_payment'].includes(t.type)) buckets.Bills += amt
    else if (['funding', 'round_up', 'interest_credit', 'savings_withdrawal'].includes(t.type)) buckets.Savings += amt
    else buckets.Transfers += amt
  }
  const total = Object.values(buckets).reduce((a, b) => a + b, 0) || 1
  const colors = {
    Deposits: '#10b981',
    Transfers: '#6366f1',
    Bills: '#f59e0b',
    Savings: '#ec4899',
  }
  return Object.entries(buckets).map(([name, amount]) => ({
    name,
    amount,
    pct: Math.round((amount / total) * 100),
    color: colors[name],
  }))
})

const pieStyle = computed(() => {
  const items = categoryBreakdown.value
  const totalPct = items.reduce((s, i) => s + i.pct, 0)
  if (totalPct === 0) {
    return { background: 'conic-gradient(#334155 0% 100%)' }
  }
  let acc = 0
  const stops = items.map(i => {
    const start = acc
    acc += i.pct
    return `${i.color} ${start}% ${acc}%`
  })
  return { background: `conic-gradient(${stops.join(', ')})` }
})

const barSeries = computed(() => {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const totals = [0, 0, 0, 0, 0, 0, 0]
  for (const t of transactions.value) {
    const d = new Date(t.created_at)
    if (!Number.isNaN(d.getTime())) {
      const idx = (d.getDay() + 6) % 7
      totals[idx] += Number(t.amount || 0)
    }
  }
  const max = Math.max(...totals, 1)
  return days.map((label, i) => ({
    label,
    amount: totals[i],
    heightPct: Math.max(8, Math.round((totals[i] / max) * 100)),
  }))
})
</script>

<template>
  <AppShell title="Business Analytics">
    <div class="space-y-6 pb-24 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div class="flex items-center justify-between px-2">
        <div class="flex items-center gap-4">
          <button @click="router.back()" class="w-10 h-10 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 flex items-center justify-center shadow-sm active:scale-90 transition-transform">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
          </button>
          <div class="flex items-center gap-3">
            <img src="/icons/3d/analytics.png" alt="Analytics" class="w-9 h-9 object-contain" />
            <div>
              <h2 class="text-sm font-bold text-slate-800 dark:text-white">Business Analytics</h2>
              <p class="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Cashflow &amp; Volume Insights</p>
            </div>
          </div>
        </div>
        <select v-model="period" class="h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 px-3 text-[11px] font-bold text-slate-700 dark:text-slate-200">
          <option value="7d">7 Days</option>
          <option value="30d">30 Days</option>
        </select>
      </div>

      <!-- Summary KPI Cards -->
      <div class="grid grid-cols-3 gap-3 px-2">
        <div class="p-4 rounded-2xl bg-white/70 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10">
          <p class="text-[9px] font-bold uppercase tracking-wider text-slate-400">Inflow</p>
          <p class="text-sm font-black text-emerald-500 mt-1">₦{{ totalInflow.toLocaleString() }}</p>
        </div>
        <div class="p-4 rounded-2xl bg-white/70 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10">
          <p class="text-[9px] font-bold uppercase tracking-wider text-slate-400">Outflow</p>
          <p class="text-sm font-black text-rose-500 mt-1">₦{{ totalOutflow.toLocaleString() }}</p>
        </div>
        <div class="p-4 rounded-2xl bg-white/70 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10">
          <p class="text-[9px] font-bold uppercase tracking-wider text-slate-400">Net</p>
          <p class="text-sm font-black text-slate-800 dark:text-white mt-1">₦{{ netVolume.toLocaleString() }}</p>
        </div>
      </div>

      <!-- Weekly Bar Chart -->
      <div class="mx-2 p-5 rounded-3xl bg-white/70 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10 space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">Weekly Volume</h3>
          <span class="text-[10px] font-bold text-primary">{{ transactions.length }} txns</span>
        </div>
        <div class="h-36 flex items-end justify-between gap-2 pt-4">
          <div v-for="bar in barSeries" :key="bar.label" class="flex-1 flex flex-col items-center gap-2 h-full justify-end">
            <div class="w-full max-w-[28px] rounded-t-xl bg-gradient-to-t from-primary to-indigo-400 transition-all duration-500" :style="{ height: `${bar.heightPct}%` }"></div>
            <span class="text-[10px] font-semibold text-slate-400">{{ bar.label }}</span>
          </div>
        </div>
      </div>

      <!-- Pie / Donut Breakdown -->
      <div class="mx-2 p-5 rounded-3xl bg-white/70 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10 space-y-4">
        <h3 class="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">Category Breakdown</h3>
        <div class="flex items-center gap-6">
          <div class="relative w-28 h-28 rounded-full shrink-0 flex items-center justify-center" :style="pieStyle">
            <div class="w-16 h-16 rounded-full bg-white dark:bg-slate-900 flex items-center justify-center text-[10px] font-black text-slate-700 dark:text-slate-200">
              100%
            </div>
          </div>
          <div class="flex-1 space-y-2">
            <div v-for="cat in categoryBreakdown" :key="cat.name" class="flex items-center justify-between text-xs">
              <div class="flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full" :style="{ backgroundColor: cat.color }"></span>
                <span class="font-semibold text-slate-700 dark:text-slate-300">{{ cat.name }}</span>
              </div>
              <span class="font-bold text-slate-800 dark:text-white">{{ cat.pct }}%</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Transactions List -->
      <div class="mx-2 space-y-2">
        <div class="flex items-center justify-between px-2">
          <h3 class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Recent Business Activity</h3>
          <button @click="router.push('/app/transactions')" class="text-[10px] font-bold text-primary uppercase tracking-wider">Full History</button>
        </div>
        <div class="bg-white/70 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10 rounded-3xl overflow-hidden">
          <div v-if="isLoading" class="p-6 text-center text-xs text-slate-400">Loading analytics...</div>
          <div v-else-if="!transactions.length" class="p-6 text-center text-xs text-slate-400">No business transactions recorded yet.</div>
          <div
            v-for="tx in transactions.slice(0, 8)"
            :key="tx.id"
            class="flex items-center justify-between p-4 border-b border-slate-100 dark:border-white/5 last:border-0"
          >
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/5 flex items-center justify-center text-lg">
                {{ transactionIcon(tx.type) }}
              </div>
              <div>
                <p class="text-xs font-bold text-slate-800 dark:text-white">{{ transactionDisplayName(tx) }}</p>
                <p class="text-[10px] text-slate-400">{{ new Date(tx.created_at).toLocaleDateString() }}</p>
              </div>
            </div>
            <p class="text-xs font-black text-slate-800 dark:text-white">{{ formatTransactionAmount(tx, '₦') }}</p>
          </div>
        </div>
      </div>
    </div>
  </AppShell>
</template>

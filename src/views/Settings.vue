<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import AppShell from '../components/layout/AppShell.vue'
import { useUIStore } from '../stores/ui'
import { useAuthStore } from '../stores/auth'
import apiClient from '../api/axios'

const uiStore = useUIStore()
const authStore = useAuthStore()
const router = useRouter()

const userDisplayName = computed(() => {
  return authStore.user?.full_name
    || `${authStore.user?.first_name || ''} ${authStore.user?.last_name || ''}`.trim()
    || 'BlocPoint User'
})
const userTierLevel = computed(() => authStore.user?.tier?.level ?? authStore.user?.tier_level ?? 1)

// Delete Account Modal State
const showDeleteModal = ref(false)
const deletePin = ref(['', '', '', ''])
const deletePinInputs = ref([])
const isDeleting = ref(false)
const deleteError = ref('')

const openDeleteModal = () => {
  deletePin.value = ['', '', '', '']
  deleteError.value = ''
  showDeleteModal.value = true
}

const handleDeletePinInput = (index, event) => {
  const char = event.target.value.slice(-1)
  if (char && /^\d$/.test(char)) {
    deletePin.value[index] = char
    if (index < 3) deletePinInputs.value[index + 1]?.focus()
  } else {
    deletePin.value[index] = ''
  }
}

const handleDeletePinBackspace = (index, event) => {
  if (event.key === 'Backspace') {
    if (!deletePin.value[index] && index > 0) deletePinInputs.value[index - 1]?.focus()
    else deletePin.value[index] = ''
  }
}

const confirmDeleteAccount = async () => {
  const pinCode = deletePin.value.join('')
  if (pinCode.length !== 4) {
    deleteError.value = 'Please enter your 4-digit PIN.'
    return
  }
  deleteError.value = ''
  isDeleting.value = true
  try {
    await apiClient.post('/user/delete-account', { pin: pinCode })
    showDeleteModal.value = false
    await authStore.logout()
    router.replace('/login')
  } catch (err) {
    deletePin.value = ['', '', '', '']
    deleteError.value = err?.response?.data?.message || 'Unable to delete account. Check your PIN and try again.'
  } finally {
    isDeleting.value = false
  }
}

const settingsGroups = computed(() => [
  {
    title: 'Account & Security',
    items: [
      { id: 'security', name: 'Security & Access', icon: '/icons/3d/security.png', desc: 'PIN, Biometrics, Reset POS PIN', path: '/app/settings/security' },
      { id: 'limits', name: 'Transaction Limits', icon: '/icons/3d/analytics.png', desc: 'Manage spending & daily limits', path: '/app/settings/limits' },
      { id: 'kyc', name: `Account Tier (Level ${userTierLevel.value})`, icon: '/icons/3d/kyc.png', desc: 'Upgrade for higher limits', path: '/app/settings/kyc' },
      { id: 'tax', name: 'Tax Compliance', icon: '/icons/3d/tax.png', desc: 'TIN & Auto-Remittance', path: '/app/settings/tax' },
    ]
  },
  {
    title: 'Preferences',
    items: [
      { id: 'notifications', name: 'Notifications', icon: '/icons/3d/bell.png', desc: 'Alerts, Emails, Push Preferences', path: '/app/settings/notifications' },
      { id: 'darkmode', name: 'Dark Mode', icon: '/icons/3d/theme.png', toggle: ref(uiStore.isDark), action: () => uiStore.toggleTheme() },
      { id: 'language', name: 'Language', icon: '/icons/3d/remit.png', value: 'English' },
    ]
  },
  {
    title: 'Support',
    items: [
      { id: 'help', name: 'Help Center', icon: '/icons/3d/help.png', desc: 'FAQ & Platform Guide', path: '/app/help-center' },
      { id: 'contact', name: 'Contact Support', icon: '/icons/3d/support.png', desc: '24/7 Human Assistance', path: '/app/support' },
    ]
  }
])

const go = (path) => {
  if (path) router.push(path)
}
</script>

<template>
  <AppShell title="Settings">
    <div class="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-24">
      <!-- Profile Summary -->
      <div class="px-2">
        <div class="p-6 bg-gradient-to-br from-slate-800 to-slate-950 rounded-[2.5rem] border border-white/5 shadow-2xl flex items-center gap-5">
          <div class="w-16 h-16 rounded-full bg-primary/20 border-2 border-primary/30 flex items-center justify-center shadow-inner">
            <img src="/icons/3d/profile.png" alt="Profile" class="w-10 h-10 object-contain" />
          </div>
          <div class="space-y-1">
            <h2 class="text-lg font-bold text-white tracking-tight">{{ userDisplayName }}</h2>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-0.5 bg-emerald-500/10 text-emerald-500 text-[10px] font-bold rounded-full border border-emerald-500/20 uppercase">Level {{ userTierLevel }} Verified</span>
            </div>
          </div>
        </div>
      </div>

      <div v-for="group in settingsGroups" :key="group.title" class="space-y-4">
        <h3 class="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-4">{{ group.title }}</h3>
        
        <div class="bg-white/70 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200 dark:border-white/5 rounded-[2.5rem] overflow-hidden shadow-sm mx-2">
          <div v-for="(item, idx) in group.items" :key="item.id" 
            class="flex items-center justify-between p-5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors group cursor-pointer"
            :class="{ 'border-b border-slate-100 dark:border-white/5': idx !== group.items.length - 1 }"
            @click="item.path ? go(item.path) : (item.action ? item.action() : null)"
          >
            <div class="flex items-center gap-4">
              <div class="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-white/5 flex items-center justify-center shadow-sm border border-black/5 dark:border-white/5 group-hover:scale-110 transition-transform">
                <img :src="item.icon" :alt="item.name" class="w-7 h-7 object-contain" />
              </div>
              <div class="space-y-0.5">
                <span class="text-[13px] font-bold text-slate-800 dark:text-white tracking-tight">{{ item.name }}</span>
                <p v-if="item.desc" class="text-[9px] font-medium text-slate-400 uppercase tracking-widest">{{ item.desc }}</p>
              </div>
            </div>
            
            <div class="flex items-center gap-2">
              <span v-if="item.value" class="text-[10px] font-black text-primary uppercase tracking-widest">{{ item.value }}</span>
              
              <!-- Custom Toggle -->
              <label v-if="item.toggle !== undefined" :for="item.id" class="relative inline-flex items-center cursor-pointer" @click.stop>
                <input type="checkbox" :id="item.id" v-model="item.toggle.value" class="sr-only peer" @change="item.action ? item.action() : null">
                <div class="w-10 h-5 bg-slate-200 dark:bg-slate-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary transition-all duration-300"></div>
              </label>

              <svg v-else-if="!item.toggle && !item.value" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="text-slate-300 dark:text-slate-600 transition-transform group-hover:translate-x-1"><path d="m9 18 6-6-6-6"/></svg>
            </div>
          </div>
        </div>
      </div>

      <!-- Danger Zone -->
      <div class="space-y-4 px-2">
        <h3 class="text-[10px] font-black text-rose-400 uppercase tracking-[0.2em] px-4">Danger Zone</h3>
        <button @click="openDeleteModal" class="w-full flex items-center gap-4 p-5 bg-rose-500/5 border border-rose-500/10 rounded-[2.5rem] active:scale-[0.98] transition-all text-left group">
          <div class="w-11 h-11 rounded-2xl bg-rose-500 flex items-center justify-center text-xl text-white group-hover:scale-110 transition-transform shadow-lg shadow-rose-500/20">
            🗑️
          </div>
          <div class="space-y-0.5">
            <h4 class="text-[13px] font-bold text-rose-500 tracking-tight">Delete Account</h4>
            <p class="text-[9px] font-medium text-rose-500/60 uppercase tracking-widest">Permanently remove your account data</p>
          </div>
        </button>
      </div>
    </div>

    <!-- Delete Account Verification Modal -->
    <Transition name="fade">
      <div v-if="showDeleteModal" class="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" @click="showDeleteModal = false">
        <div @click.stop class="w-full max-w-sm bg-white dark:bg-slate-900 rounded-[2rem] p-6 shadow-2xl border border-slate-200 dark:border-white/10 space-y-5">
          <div class="text-center space-y-2">
            <div class="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center text-2xl mx-auto">⚠️</div>
            <h3 class="text-base font-extrabold text-slate-900 dark:text-white">Delete Account Permanently?</h3>
            <p class="text-xs font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
              This action is irreversible. All your wallets, savings, virtual cards, transactions, and profile data will be permanently erased.
            </p>
          </div>

          <div class="space-y-2">
            <label class="block text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Enter 4-Digit PIN to Confirm</label>
            <div class="flex justify-center gap-3">
              <input
                v-for="(n, i) in 4"
                :key="i"
                :ref="el => { if (el) deletePinInputs[i] = el }"
                v-model="deletePin[i]"
                type="password"
                inputmode="numeric"
                pattern="[0-9]*"
                maxlength="1"
                class="w-12 h-12 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-white/10 rounded-xl text-center text-lg font-black focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10 outline-none transition-all"
                @input="handleDeletePinInput(i, $event)"
                @keydown="handleDeletePinBackspace(i, $event)"
              />
            </div>
            <p v-if="deleteError" class="text-center text-xs font-bold text-rose-500 pt-1">{{ deleteError }}</p>
          </div>

          <div class="grid grid-cols-2 gap-3 pt-1">
            <button
              @click="showDeleteModal = false"
              :disabled="isDeleting"
              class="h-12 rounded-2xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold uppercase tracking-wider"
            >
              Cancel
            </button>
            <button
              @click="confirmDeleteAccount"
              :disabled="isDeleting"
              class="h-12 rounded-2xl bg-rose-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-rose-500/30 disabled:opacity-50"
            >
              {{ isDeleting ? 'Deleting...' : 'Delete Forever' }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </AppShell>
</template>

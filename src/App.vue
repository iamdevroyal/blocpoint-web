<script setup>
import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useUIStore } from './stores/ui'
import { useWalletStore } from './stores/wallet'
import { useDashboardStore } from './stores/dashboard'
import { useKeypadStore } from './stores/keypad'
import LoadingOverlay from './components/ui/LoadingOverlay.vue'
import ConfirmModal from './components/ui/ConfirmModal.vue'
import OfflineOverlay from './components/ui/OfflineOverlay.vue'
import DesktopRestriction from './components/ui/DesktopRestriction.vue'
import IOSInstallPrompt from './components/ui/IOSInstallPrompt.vue'
import CustomKeypad from './components/ui/CustomKeypad.vue'

const ui = useUIStore()
const route = useRoute()
const walletStore = useWalletStore()
const dashboardStore = useDashboardStore()
const keypad = useKeypadStore()

watch(() => route.fullPath, () => {
  keypad.close()
})

function isNumericKeypadTarget(el) {
  if (!(el instanceof HTMLInputElement)) return false
  if (el.disabled || el.dataset.nativeKeyboard !== undefined) return false
  const mode = (el.getAttribute('inputmode') || '').toLowerCase()
  const type = (el.getAttribute('type') || '').toLowerCase()
  return mode === 'numeric' || mode === 'decimal' || type === 'tel' || type === 'number' || el.dataset.keypad !== undefined
}

onMounted(() => {
  ui.initTheme()

  // Persist ?ref=... if user lands anywhere on app.blocpoint.africa with a referral code
  const params = new URLSearchParams(window.location.search)
  const refParam = params.get('ref')
  if (refParam && refParam.trim()) {
    localStorage.setItem('bp_pending_ref', refParam.trim().toUpperCase())
  }

  const handleFocusIn = (e) => {
    const target = e.target
    if (isNumericKeypadTarget(target)) {
      const wasNumberType = (target.getAttribute('type') || '').toLowerCase() === 'number'
      const mode = (target.getAttribute('inputmode') || '').toLowerCase()
      if (target.type === 'number') target.type = 'text'
      target.readOnly = true
      const allowDecimal = mode === 'decimal' || target.dataset.decimal === 'true' || (wasNumberType && mode !== 'numeric')
      keypad.open(target, allowDecimal)
    } else if (keypad.visible && !(target instanceof Element && target.closest('[data-custom-keypad]'))) {
      keypad.close()
    }
  }

  const handlePointerDown = (e) => {
    if (!keypad.visible) return
    const target = e.target
    if (target instanceof Element && (target.closest('[data-custom-keypad]') || isNumericKeypadTarget(target))) {
      return
    }
    keypad.close()
  }

  const handleSubmit = () => {
    keypad.close()
  }

  document.addEventListener('focusin', handleFocusIn)
  document.addEventListener('pointerdown', handlePointerDown)
  document.addEventListener('submit', handleSubmit, true)
  // Set correct offline state immediately on boot
  ui.isOffline = !navigator.onLine
  
  const handleNetworkChange = async () => {
    const wasOffline = ui.isOffline
    ui.isOffline = !navigator.onLine
    ui.updateNetworkStatus()

    // If we just came back online, refresh critical data
    if (wasOffline && !ui.isOffline) {
      ui.showToast('Back online! Refreshing data...', 'success')
      // Refresh wallets, dashboard, etc.
      await Promise.allSettled([
        walletStore.fetchWallets(),
        dashboardStore.load()
      ])
    }
  }

  window.addEventListener('online',  handleNetworkChange)
  window.addEventListener('offline', handleNetworkChange)

  // Cleanup on unmount (though App.vue rarely unmounts)
  onUnmounted(() => {
    window.removeEventListener('online',  handleNetworkChange)
    window.removeEventListener('offline', handleNetworkChange)
    document.removeEventListener('focusin', handleFocusIn)
    document.removeEventListener('pointerdown', handlePointerDown)
    document.removeEventListener('submit', handleSubmit, true)
  })
})
</script>

<template>
  <div class="min-h-screen bg-white dark:bg-dark text-slate-900 dark:text-white transition-colors duration-300 overflow-x-hidden">
    <router-view />
    
    <!-- Global UI Components -->
    <LoadingOverlay />
    <ConfirmModal />
    <OfflineOverlay />
    <DesktopRestriction />
    <IOSInstallPrompt />
    <CustomKeypad />
  </div>
</template>

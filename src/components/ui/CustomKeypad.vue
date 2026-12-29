<script setup>
import { useKeypadStore } from '../../stores/keypad'

const keypad = useKeypadStore()

const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
</script>

<template>
  <Transition name="keypad-slide">
    <div
      v-if="keypad.visible"
      data-custom-keypad
      class="fixed inset-x-0 bottom-0 z-[200] bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-t border-slate-200 dark:border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.12)] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] select-none"
      @mousedown.prevent
    >
      <div class="max-w-sm mx-auto space-y-2.5">
        <div class="flex items-center justify-between px-1">
          <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">BlocPoint Secure Keypad</span>
          <button
            type="button"
            @click="keypad.close()"
            class="px-3 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-bold active:scale-95 transition-transform"
          >
            Done
          </button>
        </div>

        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="k in keys"
            :key="k"
            type="button"
            @click="keypad.pressKey(k)"
            class="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700/80 text-slate-900 dark:text-white text-xl font-bold active:scale-95 transition-all"
          >
            {{ k }}
          </button>

          <button
            v-if="keypad.allowDecimal"
            type="button"
            @click="keypad.pressKey('.')"
            class="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700/80 text-slate-900 dark:text-white text-xl font-bold active:scale-95 transition-all"
          >
            .
          </button>
          <div v-else class="h-12"></div>

          <button
            type="button"
            @click="keypad.pressKey('0')"
            class="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700/80 text-slate-900 dark:text-white text-xl font-bold active:scale-95 transition-all"
          >
            0
          </button>

          <button
            type="button"
            @click="keypad.backspace()"
            aria-label="Backspace"
            class="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-all"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><line x1="18" y1="9" x2="12" y2="15"/><line x1="12" y1="9" x2="18" y2="15"/></svg>
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.keypad-slide-enter-active,
.keypad-slide-leave-active {
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease;
}
.keypad-slide-enter-from,
.keypad-slide-leave-to {
  transform: translateY(100%);
  opacity: 0;
}
</style>

import { defineStore } from 'pinia'

export const useKeypadStore = defineStore('keypad', {
  state: () => ({
    visible: false,
    allowDecimal: false,
    targetEl: null,
  }),
  actions: {
    open(el, allowDecimal = false) {
      this.targetEl = el
      this.allowDecimal = allowDecimal
      this.visible = true
    },
    close() {
      this.visible = false
      if (this.targetEl) {
        this.targetEl.blur()
      }
      this.targetEl = null
    },
    pressKey(key) {
      const el = this.targetEl
      if (!el || !el.isConnected) {
        this.close()
        return
      }

      const current = String(el.value ?? '')
      const maxLen = el.maxLength > 0 ? el.maxLength : 32

      if (key === '.' && (!this.allowDecimal || current.includes('.'))) {
        return
      }
      if (current.length >= maxLen) {
        return
      }

      const next = current + key
      el.value = next
      el.dispatchEvent(new Event('input', { bubbles: true }))
    },
    backspace() {
      const el = this.targetEl
      if (!el || !el.isConnected) {
        this.close()
        return
      }

      const current = String(el.value ?? '')
      if (current.length === 0) {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
        return
      }

      el.value = current.slice(0, -1)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    },
  },
})

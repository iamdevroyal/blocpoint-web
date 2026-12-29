<template>
  <div
    class="w-full overflow-hidden rounded-2xl border border-amber-300/60 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-500/10 px-3 py-2 shadow-sm"
    role="status"
    aria-live="polite"
  >
    <div class="flex items-center gap-2.5">
      <span class="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">
        Demo
      </span>
      <div class="relative flex-1 overflow-hidden">
        <div class="demo-marquee flex w-max whitespace-nowrap text-[11px] font-semibold text-amber-900 dark:text-amber-200">
          <span class="pr-12">
            ⚡ <strong>Something big is compiling...</strong> We're building, tweaking, testing and adding a little magic behind the scenes. Blocpoint launches officially in Q1 2027. What you're seeing right now is just the preview build. The full release is going to hit different. Stay tuned!
          </span>
          <span class="pr-12" aria-hidden="true">
            ⚡ <strong>Something big is compiling...</strong> We're building, tweaking, testing and adding a little magic behind the scenes. Blocpoint launches officially in Q1 2027. What you're seeing right now is just the preview build. The full release is going to hit different. Stay tuned!
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.demo-marquee {
  animation: demo-scroll 26s linear infinite;
}
.demo-marquee:hover {
  animation-play-state: paused;
}
@keyframes demo-scroll {
  0% {
    transform: translateX(0%);
  }
  100% {
    transform: translateX(-50%);
  }
}
</style>

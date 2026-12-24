<script lang="ts" setup>
defineProps<{ text: string }>()

interface TipState {
  x: number
  y: number
  placement: "top" | "bottom"
}

const tip = ref<TipState>()
const isTouch = typeof window !== "undefined" && window.matchMedia("(hover: none)").matches

function showTip(event: Event) {
  const el = event.currentTarget as HTMLElement | null
  if (!el) {
    return
  }
  const rect = el.getBoundingClientRect()
  // 提示框最大宽度 240px，居中后左右各占 134px，做一次视口收敛
  const half = 134
  const centerX = rect.left + rect.width / 2
  const placement = rect.top < 80 ? "bottom" : "top"
  tip.value = {
    x: Math.min(Math.max(centerX, half), Math.max(half, window.innerWidth - half)),
    y: placement === "top" ? rect.top - 8 : rect.bottom + 8,
    placement
  }
}

function hideTip() {
  tip.value = undefined
}

function onEnter(event: Event) {
  if (!isTouch) {
    showTip(event)
  }
}

function onLeave() {
  if (!isTouch) {
    hideTip()
  }
}

/** 触屏端没有 hover，改为点按切换 */
function onClick(event: Event) {
  if (!isTouch) {
    return
  }
  if (tip.value) {
    hideTip()
    return
  }
  showTip(event)
}
</script>

<template>
  <span
    class="help-tip"
    role="button"
    tabindex="0"
    :aria-label="text"
    @mouseenter="onEnter"
    @mouseleave="onLeave"
    @focus="onEnter"
    @blur="onLeave"
    @click="onClick"
  >?</span>
  <Teleport to="body">
    <div
      v-if="tip"
      class="help-tip-popover"
      :style="{
        left: `${tip.x}px`,
        top: `${tip.y}px`,
        transform: tip.placement === 'top' ? 'translate(-50%, -100%)' : 'translateX(-50%)'
      }"
    >{{ text }}</div>
  </Teleport>
</template>

<style scoped>
.help-tip {
  display: inline-grid;
  place-items: center;
  width: 13px;
  height: 13px;
  flex: none;
  border: 1px solid var(--line-strong);
  border-radius: 50%;
  color: var(--text-3);
  font-size: 9.5px;
  line-height: 1;
  cursor: help;
  user-select: none;
  transition: border-color 0.16s var(--ease), color 0.16s var(--ease);
}

.help-tip:hover,
.help-tip:focus-visible {
  border-color: color-mix(in srgb, var(--brass) 60%, transparent);
  color: var(--brass);
}

.help-tip:focus-visible {
  outline: none;
}

.help-tip-popover {
  position: fixed;
  z-index: 3000;
  max-width: 240px;
  padding: 7px 10px;
  border: 1px solid var(--line-strong);
  border-radius: 8px;
  background: var(--surface-2);
  box-shadow: var(--shadow-2);
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-line;
  pointer-events: none;
  animation: help-tip-in 0.14s var(--ease);
}

@keyframes help-tip-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}
</style>

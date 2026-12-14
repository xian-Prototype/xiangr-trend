<script setup lang="ts">
withDefaults(defineProps<{
  width?: number
  align?: "left" | "right"
  label?: string
}>(), {
  width: 0,
  align: "right",
  label: ""
})

const open = ref(false)
const root = ref<HTMLElement>()

function close() {
  open.value = false
}

function toggle() {
  open.value = !open.value
}

function onPointerDown(event: PointerEvent) {
  if (!open.value) {
    return
  }
  if (root.value && !root.value.contains(event.target as Node)) {
    close()
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    close()
  }
}

onMounted(() => {
  document.addEventListener("pointerdown", onPointerDown)
  document.addEventListener("keydown", onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onPointerDown)
  document.removeEventListener("keydown", onKeydown)
})
</script>

<template>
  <div ref="root" class="menu">
    <button
      type="button"
      class="menu-trigger"
      :class="{ 'is-open': open }"
      :aria-label="label || undefined"
      :aria-expanded="open"
      @click="toggle"
    >
      <slot name="trigger" :open="open" />
    </button>
    <Transition name="pop">
      <div
        v-if="open"
        class="menu-panel"
        :class="align === 'left' ? 'is-left' : 'is-right'"
        :style="width ? { width: `${width}px` } : undefined"
      >
        <slot :close="close" />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.menu {
  position: relative;
}

.menu-trigger {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 1px solid transparent;
  border-radius: 10px;
  color: var(--text-2);
  transition: color 0.2s var(--ease), background 0.2s var(--ease), border-color 0.2s var(--ease);
}

.menu-trigger:hover,
.menu-trigger.is-open {
  border-color: var(--line);
  background: var(--panel-2);
  color: var(--text);
}

.menu-panel {
  position: absolute;
  top: calc(100% + 10px);
  z-index: var(--z-popover);
  padding: 7px;
  border: 1px solid var(--line-strong);
  border-radius: 14px;
  background: color-mix(in srgb, #0c0e14 92%, transparent);
  box-shadow: 0 26px 60px rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(18px) saturate(1.2);
}

.menu-panel.is-right {
  right: 0;
}

.menu-panel.is-left {
  left: 0;
}

.pop-enter-active {
  transition: opacity 0.18s var(--ease-out), transform 0.24s var(--ease-spring);
}

.pop-leave-active {
  transition: opacity 0.12s var(--ease), transform 0.12s var(--ease);
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.97);
}
</style>

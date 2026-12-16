<script setup lang="ts">
const props = withDefaults(defineProps<{
  open: boolean
  title?: string
  width?: string
}>(), {
  title: "",
  width: "min(960px, 94vw)"
})

const emit = defineEmits<{
  (e: "close"): void
}>()

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && props.open) {
    emit("close")
  }
}

watch(() => props.open, (open) => {
  if (open) {
    document.addEventListener("keydown", onKeydown)
  } else {
    document.removeEventListener("keydown", onKeydown)
  }
})

onMounted(() => {
  if (props.open) {
    document.addEventListener("keydown", onKeydown)
  }
})

onBeforeUnmount(() => {
  document.removeEventListener("keydown", onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="tool-fade">
      <div v-if="open" class="tool-modal-backdrop" @click.self="emit('close')">
        <div class="tool-modal" :style="{ width }" role="dialog" aria-modal="true">
          <header v-if="title || $slots.header" class="tool-modal-head">
            <slot name="header">
              <h3 class="tool-modal-title">{{ title }}</h3>
            </slot>
            <button type="button" class="tool-icon-btn" aria-label="close" @click="emit('close')">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M6 6l12 12M18 6 6 18" stroke-linecap="round" />
              </svg>
            </button>
          </header>
          <div class="tool-modal-body">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="tool-modal-foot">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

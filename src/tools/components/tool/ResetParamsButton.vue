<script lang="ts" setup>
import { useTrans } from "@/locales"
import ToolModal from "@/tools/components/ToolModal.vue"

const emit = defineEmits<{
  (e: "reset"): void
}>()

const t = useTrans()
const confirmOpen = ref(false)

function confirmReset() {
  emit("reset")
  confirmOpen.value = false
}
</script>

<template>
  <button type="button" class="tool-btn is-ghost is-sm reset-params-btn" @click="confirmOpen = true">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 12a8 8 0 1 1 2.5 5.8" />
      <path d="M4 5v5h5" />
    </svg>
    <span>{{ t("还原默认值") }}</span>
  </button>

  <ToolModal :open="confirmOpen" :title="t('还原默认值')" width="min(420px, 92vw)" @close="confirmOpen = false">
    <p class="tool-confirm-message">
      {{ t("将把当前区域的参数恢复为默认值，是否继续？") }}
    </p>
    <template #footer>
      <button type="button" class="tool-btn is-ghost" @click="confirmOpen = false">
        {{ t("取消") }}
      </button>
      <button type="button" class="tool-btn is-primary" @click="confirmReset">
        {{ t("还原默认值") }}
      </button>
    </template>
  </ToolModal>
</template>

<style scoped>
.reset-params-btn {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
</style>

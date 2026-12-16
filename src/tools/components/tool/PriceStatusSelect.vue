<script setup lang="ts">
import { PRICE_STATUS_LIST, PriceStatus, useGameStore } from "@/tools/stores/game"

const emit = defineEmits<{
  (e: "change"): void
}>()
const { t } = useI18n()
function onChange() {
  useGameStore().savePriceStatus()
  emit("change")
}

function onSelect(status: "buyStatus" | "sellStatus", event: Event) {
  const value = (event.target as HTMLSelectElement).value
  useGameStore()[status] = value as PriceStatus
  onChange()
}

/** 买价/卖价选择显示开关，暂时隐藏，需要时改回 true */
const SHOW_PRICE_STATUS = false
</script>

<template>
  <template v-if="SHOW_PRICE_STATUS && useGameStore().checkSecret()">
    <div class="status-field">
      <span class="status-label">{{ t("买价") }}</span>
      <select
        class="tool-select is-sm status-select"
        :value="useGameStore().buyStatus"
        :aria-label="t('左价')"
        @change="onSelect('buyStatus', $event)"
      >
        <option v-for="item in PRICE_STATUS_LIST" :key="item.value" :value="item.value">
          {{ item.label }}
        </option>
      </select>
    </div>

    <div class="status-field">
      <span class="status-label">{{ t("卖价") }}</span>
      <select
        class="tool-select is-sm status-select"
        :value="useGameStore().sellStatus"
        :aria-label="t('右价')"
        @change="onSelect('sellStatus', $event)"
      >
        <option v-for="item in PRICE_STATUS_LIST" :key="item.value" :value="item.value">
          {{ item.label }}
        </option>
      </select>
    </div>
  </template>
</template>

<style scoped>
.status-field {
  display: inline-flex;
  gap: 8px;
  align-items: center;
}

.status-label {
  color: var(--text-2);
  font-size: 12px;
}

.status-select {
  width: 100px;
}
</style>

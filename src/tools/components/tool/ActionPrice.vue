<script setup lang="ts">
import type Calculator from "@/tools/calculator"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolModal from "@/tools/components/ToolModal.vue"
import * as Format from "@/tools/utils/format"
import { getItemDetailOf, getPriceOf } from "@/tools/apis/game"
import { getManualPriceOf, setPriceApi } from "@/tools/apis/price"
import { showToast } from "@/lib/toast"
import { COIN_HRID } from "@/tools/stores/game"

const props = defineProps<{
  modelValue: boolean
  data?: Calculator
}>()

const emit = defineEmits(["update:modelValue"])
const visible: Ref<boolean> = computed({
  get() {
    return props.modelValue
  },
  set(val) {
    emit("update:modelValue", val)
  }
})

interface PriceRow {
  hrid: string
  level?: number
  price?: any
  manual: boolean
  immutable?: boolean
}

const currentProductPriceConfigList = ref<PriceRow[]>([])
const currentIngredientPriceConfigList = ref<PriceRow[]>([])

watch(() => props.data, (row) => {
  currentIngredientPriceConfigList.value = []
  currentProductPriceConfigList.value = []
  if (row) {
    currentIngredientPriceConfigList.value = getPriceConfigList(row, "ingredient")
    currentProductPriceConfigList.value = getPriceConfigList(row, "product")
  }
}, { immediate: true })

function getPriceConfigList(row: Calculator, type: "product" | "ingredient") {
  return row[`${type}ListWithPrice`].map((item, i) => {
    const priceConfig = row[`${type}PriceConfigList`][i]
    const hasManualPrice = getManualPriceOf(item.hrid, item.level)?.[type === "ingredient" ? "ask" : "bid"]?.manual
    const manualPrice = getManualPriceOf(item.hrid, item.level)?.[type === "ingredient" ? "ask" : "bid"]?.manualPrice
    const price = priceConfig?.immutable ? priceConfig.price! : hasManualPrice ? manualPrice! : item.marketPrice
    return {
      hrid: item.hrid,
      level: item.level,
      price,
      manual: priceConfig?.manual || hasManualPrice || false,
      immutable: priceConfig?.immutable
    }
  })
}

function onConfirm() {
  try {
    setPriceApi(props.data!, currentIngredientPriceConfigList.value, currentProductPriceConfigList.value)
    visible.value = false
  } catch (e: any) {
    showToast(e.message, "error")
  }
}
const { t } = useI18n()
</script>

<template>
  <ToolModal
    :open="visible"
    :title="t('自定义价格')"
    width="min(1180px, 96vw)"
    @close="visible = false"
  >
    <div class="price-grid">
      <section class="tool-card price-card">
        <div class="tool-card-head">
          <h4 class="tool-card-title">{{ t("原料") }}</h4>
          <span class="tool-tag is-ask">ASK</span>
        </div>
        <div class="tool-table-wrap">
          <table class="tool-table is-compact">
            <thead>
              <tr>
                <th class="is-center" />
                <th>{{ t("物品") }}</th>
                <th class="is-right">{{ t("市场价格") }}</th>
                <th>{{ t("自定义价格") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in currentIngredientPriceConfigList" :key="`${row.hrid}-${row.level ?? 0}`">
                <td class="is-center">
                  <ToolItemIcon :hrid="row.hrid" :size="26" />
                </td>
                <td>
                  <span class="price-item-name">{{ t(getItemDetailOf(row.hrid).name) }}</span>
                  <span v-if="row.level" class="price-item-level">+{{ row.level }}</span>
                </td>
                <td class="is-right is-num market-price">
                  <template v-if="row.hrid === COIN_HRID">
                    {{ Format.price(row.price) }}
                  </template>
                  <template v-else>
                    <span class="is-ask-text">{{ Format.price(getPriceOf(row.hrid, row.level).ask) }}</span>
                    <span class="price-slash">/</span>
                    <span class="is-bid-text">{{ Format.price(getPriceOf(row.hrid, row.level).bid) }}</span>
                  </template>
                </td>
                <td>
                  <div class="manual-cell">
                    <label v-show="row.hrid !== COIN_HRID" class="tool-check manual-check">
                      <input v-model="row.manual" type="checkbox">
                    </label>
                    <input
                      v-show="row.manual"
                      v-model.number="row.price"
                      type="number"
                      class="tool-input is-sm is-num manual-input"
                    >
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="tool-card price-card">
        <div class="tool-card-head">
          <h4 class="tool-card-title">{{ t("产物") }}</h4>
          <span class="tool-tag is-bid">BID</span>
        </div>
        <div class="tool-table-wrap">
          <table class="tool-table is-compact">
            <thead>
              <tr>
                <th class="is-center" />
                <th>{{ t("物品") }}</th>
                <th class="is-right">{{ t("市场价格") }}</th>
                <th>{{ t("自定义价格") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in currentProductPriceConfigList" :key="`${row.hrid}-${row.level ?? 0}`">
                <td class="is-center">
                  <ToolItemIcon :hrid="row.hrid" :size="26" />
                </td>
                <td>
                  <span class="price-item-name">{{ t(getItemDetailOf(row.hrid).name) }}</span>
                  <span v-if="row.level" class="price-item-level">+{{ row.level }}</span>
                </td>
                <td class="is-right is-num market-price">
                  <template v-if="row.hrid === COIN_HRID">
                    {{ Format.price(row.price) }}
                  </template>
                  <template v-else>
                    <span class="is-ask-text">{{ Format.price(getPriceOf(row.hrid, row.level).ask) }}</span>
                    <span class="price-slash">/</span>
                    <span class="is-bid-text">{{ Format.price(getPriceOf(row.hrid, row.level).bid) }}</span>
                  </template>
                </td>
                <td>
                  <div class="manual-cell">
                    <label v-show="row.hrid !== COIN_HRID" class="tool-check manual-check">
                      <input v-model="row.manual" type="checkbox">
                    </label>
                    <input
                      v-show="row.manual"
                      v-model.number="row.price"
                      type="number"
                      class="tool-input is-sm is-num manual-input"
                    >
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <template #footer>
      <button type="button" class="tool-btn" @click="visible = false">
        {{ t("取消") }}
      </button>
      <button type="button" class="tool-btn is-primary" @click="onConfirm">
        {{ t("保存") }}
      </button>
    </template>
  </ToolModal>
</template>

<style scoped>
.price-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  align-items: start;
}

.price-card {
  min-width: 0;
}

.price-item-name {
  color: var(--text);
}

.price-item-level {
  margin-left: 4px;
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 11px;
}

.market-price {
  color: var(--text-2);
}

.is-ask-text {
  color: var(--ask);
}

.price-slash {
  margin: 0 4px;
  color: var(--text-3);
}

.is-bid-text {
  color: var(--bid);
}

.manual-cell {
  display: inline-flex;
  gap: 8px;
  align-items: center;
}

.manual-check {
  margin: 0;
}

.manual-input {
  width: 96px;
}

.manual-input::-webkit-inner-spin-button,
.manual-input::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
}

@media (max-width: 900px) {
  .price-grid {
    grid-template-columns: 1fr;
  }
}
</style>

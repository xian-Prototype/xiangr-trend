<script setup lang="ts">
import type Calculator from "@/tools/calculator"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolModal from "@/tools/components/ToolModal.vue"
import * as Format from "@/tools/utils/format"
import { EnhanceCalculator } from "@/tools/calculator/enhance"
import { WorkflowCalculator } from "@/tools/calculator/workflow"
import { getActionConfigOf } from "@/tools/apis/player"
import ActionDetailCard from "./ActionDetailCard.vue"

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
const simple = ref(false)
const { t } = useI18n()
</script>

<template>
  <ToolModal
    :open="visible"
    :title="t('详情')"
    width="min(1180px, 95vw)"
    @close="visible = false"
  >
    <div class="detail-stack">
      <div v-if="data && data instanceof WorkflowCalculator" class="detail-toolbar">
        <label class="tool-check">
          <input v-model="simple" type="checkbox">
          <span>{{ t("简易模式") }}</span>
        </label>
      </div>

      <template v-if="data">
        <div v-if="!(data instanceof WorkflowCalculator)" class="detail-row">
          <ActionDetailCard :data="data" type="ingredient" :simple="false" />

          <div class="param-wrapper">
            <div class="tea">
              <ToolItemIcon v-for="tea in getActionConfigOf(data.action).tea" :key="tea" :hrid="tea" :size="24" />
            </div>
            <div v-if="data?.result.successRate! < 1" class="param-line">
              {{ t("成功率") }}：<span class="param-value">{{ data?.result.successRateFormat }}</span>
            </div>
            <div v-if="data?.efficiency > 1" class="param-line">
              {{ t("效率") }}：<span class="param-value">{{ data?.result.efficiencyFormat }}</span>
            </div>
            <div class="param-line">
              {{ t("速度") }}：<span class="param-value">{{ data?.result.speedFormat }}</span>
            </div>
            <div class="param-line">
              {{ t("时间") }}：<span class="param-value">{{ data?.result.timeCostFormat }}</span>
            </div>
            <template v-if="data instanceof EnhanceCalculator">
              <div class="param-line">
                {{ t("强化平均耗时") }}：<span class="param-value">{{ Format.costTime(1 / data.ingredientList[0].count * data.timeCost) }}</span>
              </div>
              <div class="param-line">
                {{ t("强化平均次数") }}：<span class="param-value">{{ Format.number(1 / data.ingredientList[0].count, 3) }}</span>
              </div>
            </template>
            <svg class="flow-arrow" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
              <path d="M5 12h13M12 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>

          <ActionDetailCard :data="data" type="product" :simple="false" />
        </div>

        <template v-else>
          <div
            v-for="(calculator, i) in (simple ? [data] : data.calculatorList.flat())"
            :key="i"
            class="detail-flow-row"
          >
            <ActionDetailCard
              :data="calculator"
              type="ingredient"
              :simple="simple"
              :work-multiplier="simple ? 1 : data.workMultiplier.flat()[i]"
            />

            <div class="param-wrapper">
              <template v-if="!simple">
                <div class="tea">
                  <ToolItemIcon v-for="tea in getActionConfigOf(calculator.action).tea" :key="tea" :hrid="tea" :size="24" />
                </div>
                <div v-if="calculator?.result.successRate! < 1" class="param-line">
                  {{ t("成功率") }}：<span class="param-value">{{ calculator?.result.successRateFormat }}</span>
                </div>
                <div v-if="data?.efficiency > 1" class="param-line">
                  {{ t("效率") }}：<span class="param-value">{{ calculator?.result.efficiencyFormat }}</span>
                </div>
                <div class="param-line">
                  {{ t("速度") }}：<span class="param-value">{{ calculator?.result.speedFormat }}</span>
                </div>
                <div class="param-line">
                  {{ t("时间") }}：<span class="param-value">{{ calculator?.result.timeCostFormat }}</span>
                </div>
                <div class="param-line">
                  {{ t("时间占比") }}：<span class="param-value">{{ Format.percent(data.workMultiplier.flat()[i]!) }}</span>
                </div>
                <template v-if="calculator instanceof EnhanceCalculator">
                  <div class="param-line">
                    {{ t("强化平均耗时") }}：<span class="param-value">{{ Format.costTime(1 / calculator.ingredientList[0].count * calculator.timeCost) }}</span>
                  </div>
                  <div class="param-line">
                    {{ t("强化平均次数") }}：<span class="param-value">{{ Format.number(1 / calculator.ingredientList[0].count, 3) }}</span>
                  </div>
                </template>
              </template>

              <svg class="flow-arrow" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
                <path d="M5 12h13M12 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </div>

            <ActionDetailCard
              :data="calculator"
              type="product"
              :simple="simple"
              :work-multiplier="simple ? 1 : data.workMultiplier.flat()[i]"
            />
          </div>

          <div v-if="!simple" class="detail-summary">
            <div class="footer-wrapper">
              {{ t("总成本") }}：{{ data.result.costPHFormat }} / h
            </div>
            <div class="footer-wrapper">
              {{ t("总收入") }}：{{ data.result.incomePHFormat }}/ h
            </div>
          </div>
        </template>
      </template>
    </div>
  </ToolModal>
</template>

<style scoped>
.detail-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-toolbar {
  display: flex;
  justify-content: center;
}

.detail-row,
.detail-flow-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 210px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
}

.detail-flow-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}

.detail-flow-row:last-of-type {
  border-bottom: 0;
}

.param-wrapper {
  display: flex;
  flex-direction: column;
  gap: 5px;
  align-items: center;
  justify-content: center;
  padding: 8px 4px;
  color: var(--text-2);
  font-size: 11.5px;
  text-align: center;
}

.tea {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  justify-content: center;
  margin-bottom: 4px;
}

.param-line {
  line-height: 1.5;
}

.param-value {
  color: var(--text);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.flow-arrow {
  color: var(--brass);
  opacity: 0.7;
  margin-top: 4px;
}

.detail-summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 210px minmax(0, 1fr);
  gap: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--line-strong);
}

.footer-wrapper {
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

@media (max-width: 860px) {
  .detail-row,
  .detail-flow-row,
  .detail-summary {
    grid-template-columns: 1fr;
  }

  .flow-arrow {
    transform: rotate(90deg);
  }
}
</style>

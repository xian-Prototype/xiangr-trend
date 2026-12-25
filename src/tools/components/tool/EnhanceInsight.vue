<script lang="ts" setup>
import * as Format from "@/tools/utils/format"
import { EnhanceCalculator, getBudgetRate, getQuantile, simulateEnhanceCost } from "@/tools/calculator/enhance"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"
import { useTrans } from "@/locales"

const props = defineProps<{
  hrid: string
  enhanceLevel: number
  originLevel: number
  escapeLevel: number
  /** 每次行动的材料费 */
  matCostPerAction: number
  /** 每次行动折算的工时费 */
  hourlyPerAction: number
  /** 每个保护物的价格 */
  protectCost: number
  /** 初始物品成本 */
  itemCost: number
  /** 总成本系数（溢价率 / 税率） */
  multiplier: number
}>()

const t = useTrans()

interface ProtectRow {
  protectLevel: number
  actions: number
  protects: number
  totalCost: number
}

/** 1 级失败本来就会掉到 0 级，因此保护等级从 2 级起才有意义 */
const protectStart = computed(() => Math.min(props.enhanceLevel, Math.max(2, props.escapeLevel + 1)))

const rows = computed<ProtectRow[]>(() => {
  const list: ProtectRow[] = []
  if (!props.hrid || props.enhanceLevel <= props.originLevel) {
    return list
  }
  for (let protectLevel = protectStart.value; protectLevel <= props.enhanceLevel; protectLevel++) {
    const calc = new EnhanceCalculator({
      hrid: props.hrid,
      enhanceLevel: props.enhanceLevel,
      protectLevel,
      originLevel: props.originLevel,
      escapeLevel: props.escapeLevel
    })
    if (!calc.available) {
      continue
    }
    const { actions, protects } = calc.enhancelate()
    if (!Number.isFinite(actions) || actions <= 0) {
      continue
    }
    const totalCost = (props.itemCost + actions * (props.matCostPerAction + props.hourlyPerAction) + protects * props.protectCost) * props.multiplier
    list.push({ protectLevel, actions, protects, totalCost })
  }
  return list
})

const bestRow = computed(() => rows.value.reduce<ProtectRow | undefined>(
  (best, row) => (!best || row.totalCost < best.totalCost ? row : best),
  undefined
))

/** 用户手动指定的保护等级，为空时跟随推荐值 */
const protectLevelInput = ref<number>()
const activeRow = computed(() => rows.value.find(row => row.protectLevel === protectLevelInput.value) ?? bestRow.value)

const simulation = computed(() => {
  const row = activeRow.value
  if (!row) {
    return undefined
  }
  return simulateEnhanceCost({
    hrid: props.hrid,
    enhanceLevel: props.enhanceLevel,
    originLevel: props.originLevel,
    escapeLevel: props.escapeLevel,
    protectLevel: row.protectLevel,
    matCostPerAction: props.matCostPerAction,
    hourlyPerAction: props.hourlyPerAction,
    protectCost: props.protectCost,
    itemCost: props.itemCost,
    multiplier: props.multiplier
  })
})

const stats = computed(() => {
  const sim = simulation.value
  if (!sim || !sim.samples) {
    return []
  }
  return [
    { label: t("均值"), tip: "#均值提示", value: Format.money(sim.mean) },
    { label: "P25", tip: "#P25提示", value: Format.money(getQuantile(sim.costs, 0.25)) },
    { label: "P50", tip: "#P50提示", value: Format.money(getQuantile(sim.costs, 0.5)) },
    { label: "P75", tip: "#P75提示", value: Format.money(getQuantile(sim.costs, 0.75)) },
    { label: "P90", tip: "#P90提示", value: Format.money(getQuantile(sim.costs, 0.9)) },
    { label: "P99", tip: "#P99提示", value: Format.money(getQuantile(sim.costs, 0.99)) }
  ]
})

const budget = ref<number>()
const medianCost = computed(() => (simulation.value ? getQuantile(simulation.value.costs, 0.5) : 0))
const budgetAmount = computed(() => (typeof budget.value === "number" && budget.value >= 0 ? budget.value : medianCost.value))
const budgetRate = computed(() => {
  const sim = simulation.value
  if (!sim || !sim.samples) {
    return 0
  }
  return getBudgetRate(sim.costs, budgetAmount.value)
})

function setProtectLevel(value: string) {
  const level = Number(value)
  protectLevelInput.value = Number.isFinite(level) ? level : undefined
}

const protectLevelOptions = computed(() => rows.value.map(row => ({
  value: String(row.protectLevel),
  label: String(row.protectLevel)
})))

function setBudget(event: Event) {
  const raw = (event.target as HTMLInputElement).value
  budget.value = raw.trim() === "" ? undefined : Number(raw)
}
</script>

<template>
  <div class="insight-grid">
    <section class="tool-card">
      <header class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("成本分布") }}
        </h2>
        <span v-if="bestRow" class="insight-badge">
          {{ t("推荐保护等级") }} {{ bestRow.protectLevel }}
        </span>
      </header>

      <div v-if="rows.length" class="insight-body">
        <div class="insight-row">
          <span class="insight-label">{{ t("保护等级") }}</span>
          <ToolSelect
            class="insight-select"
            :model-value="String(activeRow?.protectLevel ?? '')"
            :options="protectLevelOptions"
            @update:model-value="setProtectLevel"
          />
        </div>

        <div class="insight-stats">
          <div v-for="item in stats" :key="item.label" class="insight-stat">
            <span class="insight-stat-label">
              {{ item.label }}
              <HelpTip :text="t(item.tip)" />
            </span>
            <span class="insight-stat-value">{{ item.value }}</span>
          </div>
        </div>

        <div class="insight-row">
          <span class="insight-label">
            {{ t("预算") }}
            <HelpTip :text="t('#预算提示')" />
          </span>
          <input
            class="tool-input is-num is-sm insight-input"
            type="number"
            min="0"
            step="1"
            :value="budget ?? ''"
            :placeholder="Format.number(medianCost)"
            @input="setBudget"
          >
        </div>

        <div class="insight-row">
          <span class="insight-label">
            {{ t("预算成功率") }}
            <HelpTip :text="t('#预算成功率提示')" />
          </span>
          <span class="insight-strong">{{ Format.percent(budgetRate) }}</span>
        </div>
      </div>
      <p v-else class="insight-empty">
        {{ t("选择装备") }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.insight-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: clamp(14px, 1.6vw, 20px);
  align-items: start;
  min-width: 0;
}

.insight-badge {
  padding: 3px 9px;
  border: 1px solid color-mix(in srgb, var(--brass) 42%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--brass) 14%, transparent);
  color: var(--brass);
  font-size: 11.5px;
  white-space: nowrap;
}

.insight-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.insight-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  min-height: 40px;
}

.insight-label {
  display: flex;
  gap: 5px;
  align-items: center;
  color: var(--text-2);
  font-size: 12.5px;
}

.insight-select,
.insight-input {
  width: 130px;
  flex: none;
  text-align: right;
}

.insight-stats {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
}

.insight-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 9px;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: var(--sunken);
}

.insight-stat-label {
  display: flex;
  gap: 4px;
  align-items: center;
  color: var(--text-3);
  font-size: 11px;
  letter-spacing: 0.04em;
}

.insight-stat-value {
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  color: var(--text);
}

.insight-strong {
  font-family: var(--font-mono);
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  color: var(--brass);
}


.insight-empty {
  margin: 0;
  padding: 24px 0;
  color: var(--text-3);
  font-size: 12.5px;
  text-align: center;
}

@media (max-width: 980px) {
  .insight-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>

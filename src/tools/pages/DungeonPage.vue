<script lang="ts" setup>
import { useToolParams } from "@/tools/composables/useToolParams"
import { useGameStore } from "@/tools/stores/game"
import { usePriceStore } from "@/tools/stores/price"
import { loadDungeonCalculator, loadPriceTableBuilder } from "@/tools/vendor/load"
import * as Format from "@/tools/utils/format"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"
import ResetParamsButton from "@/tools/components/tool/ResetParamsButton.vue"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import { useTrans } from "@/locales"

type KeySource = "market" | "craft"
/** 每日消耗品成本的输入单位：个（金币）/ 千 / 百万 / 十亿 */
type CostUnit = "unit" | "K" | "M" | "B"
type DungeonSortKey = "perRunProfit" | "hourlyProfit" | "perMemberDaily" | "teamDaily"

interface DungeonEntry {
  hrid: string
  name: string
  maxTier: number
  defaultRunMinutes: number
}

interface KeyDetail {
  name: string
  unitCost: number
  marketUnitCost: number
  craftUnitCost: number | null
  craftLevel: number
}

interface DungeonRunResult {
  entry: DungeonEntry
  tier: number
  partySize: number
  perRunProfit: number
  hourlyProfit: number
  perMemberDaily: number
  teamDaily: number
  grossIncome: number
  totalCost: number
  entryKeyCost: number
  entryKeysPerRun: number
  entryKey: KeyDetail
  chestKeyCost: number
  chestKeysPerRun: number
  recoveredKeys: number
  chestKey: KeyDetail
  mainChests: number
  refinementChests: number
  runsPerDay: number
  items: Array<{
    itemHrid: string
    name: string
    qty: number
    unitPrice: number
    subtotal: number
    isChest: boolean
    isToken: boolean
  }>
}

interface DungeonParams {
  dungeonHrid: string
  tier: number
  partySize: number
  buffLevel: number
  runMinutes: number
  keySource: KeySource
  saleTaxPercent: number
  artisanTea: boolean
  guzzlingPouch: boolean
  guzzlingLevel: number
  dailyConsumablesCost: number
  /** 每日消耗品成本的输入单位，存储始终按金币 */
  dailyConsumablesCostUnit: CostUnit
}

const t = useTrans()
const gameStore = useGameStore()
const priceStore = usePriceStore()

const DEFAULT_PARAMS: DungeonParams = {
  dungeonHrid: "",
  tier: 0,
  partySize: 5,
  buffLevel: 0,
  runMinutes: 0,
  keySource: "market",
  saleTaxPercent: 4,
  artisanTea: false,
  guzzlingPouch: false,
  guzzlingLevel: 0,
  dailyConsumablesCost: 0,
  dailyConsumablesCostUnit: "unit"
}

const { params, reset: resetParams } = useToolParams("dungeon-params", DEFAULT_PARAMS)

/** 旧版本保存的参数没有单位字段，补一次默认值 */
if (params.value.dailyConsumablesCostUnit === undefined) {
  params.value.dailyConsumablesCostUnit = "unit"
}

const COST_UNIT_MULTIPLIER: Record<CostUnit, number> = {
  unit: 1,
  K: 1_000,
  M: 1_000_000,
  B: 1_000_000_000
}

const costUnitOptions = computed(() => [
  { value: "unit", label: t("个") },
  { value: "K", label: "K" },
  { value: "M", label: "M" },
  { value: "B", label: "B" }
])

const costUnitProxy = computed({
  get: () => params.value.dailyConsumablesCostUnit,
  set: (value: string) => {
    params.value.dailyConsumablesCostUnit = (value in COST_UNIT_MULTIPLIER ? value : "unit") as CostUnit
  }
})

/** 按当前单位展示的每日消耗品成本 */
const dailyCostText = computed(() => {
  const cost = Math.max(0, Number(params.value.dailyConsumablesCost) || 0)
  const unit = params.value.dailyConsumablesCostUnit || "unit"
  return String(Math.round((cost / COST_UNIT_MULTIPLIER[unit]) * 100) / 100)
})

/** 单位为负数或非法输入时按 0 处理 */
function onDailyCostChange(event: Event) {
  const input = event.target as HTMLInputElement
  const parsed = Number(input.value)
  const positive = Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  const unit = params.value.dailyConsumablesCostUnit || "unit"
  params.value.dailyConsumablesCost = Math.round(positive * COST_UNIT_MULTIPLIER[unit])
  input.value = dailyCostText.value
}

const sortBy = ref<DungeonSortKey>("perRunProfit")
/** 行情 / 自定义价格变化后强制重算 */
const priceTick = ref(0)

watch([() => gameStore.marketData, () => priceStore.activated], () => {
  priceTick.value += 1
})
watch(priceStore, () => {
  priceTick.value += 1
}, { deep: true })

/** 计算内核与价格表都移植自 MWICombatSimulator，需在游戏数据就绪后再载入 */
const calculator = shallowRef<any>(null)
const priceTable = shallowRef<Record<string, any> | null>(null)
const loadError = ref("")

async function ensureLoaded() {
  if (calculator.value && priceTable.value) {
    return true
  }
  try {
    const [dungeonModule, priceModule] = await Promise.all([loadDungeonCalculator(), loadPriceTableBuilder()])
    calculator.value = dungeonModule
    priceTable.value = priceModule.buildPriceTable({ saleTaxPercent: params.value.saleTaxPercent })
    loadError.value = ""
    return true
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error)
    return false
  }
}

onMounted(ensureLoaded)

watch([priceTick, () => params.value.saleTaxPercent], async () => {
  if (!calculator.value) {
    await ensureLoaded()
    return
  }
  const priceModule = await loadPriceTableBuilder()
  priceTable.value = priceModule.buildPriceTable({ saleTaxPercent: params.value.saleTaxPercent })
})

const catalog = computed<DungeonEntry[]>(() => {
  void gameStore.gameData
  if (!calculator.value) {
    return []
  }
  return calculator.value.buildDungeonCatalog().map((entry: any) => ({
    hrid: entry.actionHrid,
    name: entry.name,
    maxTier: entry.maxDifficulty,
    defaultRunMinutes: entry.defaultRunMinutes
  }))
})

const entry = computed(() => catalog.value.find(item => item.hrid === params.value.dungeonHrid) || catalog.value[0])

watch(catalog, (list) => {
  if (list.length && !list.some(item => item.hrid === params.value.dungeonHrid)) {
    params.value.dungeonHrid = list[0].hrid
  }
}, { immediate: true })

const tierOptions = computed(() => Array.from({ length: (entry.value?.maxTier ?? 0) + 1 }, (_, index) => index))

/** 地牢下拉：带官方动作图标，名称走多语言 */
const dungeonOptions = computed(() => catalog.value.map(item => ({
  value: item.hrid,
  label: t(item.name),
  hrid: item.hrid
})))

const keySourceOptions = computed(() => [
  { value: "market", label: t("市场购买") },
  { value: "craft", label: t("自制") }
])

/** 自绘下拉只回传字符串，这里收回成联合类型 */
const keySourceProxy = computed({
  get: () => params.value.keySource,
  set: (value: string) => {
    params.value.keySource = value as KeySource
  }
})

const runParams = computed<DungeonParams>(() => {
  const base = params.value
  const maxTier = entry.value?.maxTier ?? 0
  return {
    ...base,
    dungeonHrid: entry.value?.hrid ?? "",
    tier: Math.min(Math.max(0, Math.floor(Number(base.tier) || 0)), maxTier),
    partySize: Math.min(5, Math.max(1, Math.floor(Number(base.partySize) || 5))),
    buffLevel: Math.min(20, Math.max(0, Math.floor(Number(base.buffLevel) || 0))),
    runMinutes: Math.max(0, Number(base.runMinutes) || 0),
    saleTaxPercent: Math.min(100, Math.max(0, Number(base.saleTaxPercent ?? 4))),
    dailyConsumablesCost: Math.max(0, Number(base.dailyConsumablesCost) || 0)
  }
})

function itemNameOf(hrid?: string) {
  if (!hrid) {
    return ""
  }
  return gameStore.gameData?.itemDetailMap?.[hrid]?.name || hrid
}

/** 页面参数 → 参考实现的入参 */
function toCalculatorParams(current: DungeonParams) {
  return {
    dungeonHrid: current.dungeonHrid,
    difficultyTier: current.tier,
    partySize: current.partySize,
    communityBuffLevel: current.buffLevel,
    runMinutes: current.runMinutes,
    keySource: current.keySource,
    artisanTea: current.artisanTea,
    guzzlingPouch: current.guzzlingPouch,
    guzzlingLevel: current.guzzlingLevel,
    dailyConsumablesCost: current.dailyConsumablesCost,
    buyMode: "ask",
    sellMode: "bid",
    priceTable: priceTable.value
  }
}

function adaptKeyDetail(detail: any): KeyDetail {
  return {
    name: itemNameOf(detail?.keyHrid),
    unitCost: Number(detail?.unitCost) || 0,
    marketUnitCost: Number(detail?.marketCost) || 0,
    craftUnitCost: detail?.craftCost == null ? null : Number(detail.craftCost),
    craftLevel: Number(detail?.craftLevel) || 0
  }
}

function adaptRows(raw: any): DungeonRunResult {
  const hours = Number(raw?.runMinutes) > 0 ? Number(raw.runMinutes) / 60 : 0
  const perMemberDaily = Number(raw?.perMemberDaily) || 0
  return {
    entry: {
      hrid: String(raw?.dungeonHrid || ""),
      name: String(raw?.dungeonName || ""),
      maxTier: Number(raw?.difficultyTier) || 0,
      defaultRunMinutes: Number(raw?.runMinutes) || 0
    },
    tier: Number(raw?.difficultyTier) || 0,
    partySize: Number(raw?.partySize) || 5,
    perRunProfit: Number(raw?.perRunProfit) || 0,
    hourlyProfit: perMemberDaily > 0 ? perMemberDaily / 24 : (hours > 0 ? (Number(raw?.perRunProfit) || 0) / hours : 0),
    perMemberDaily: Number(raw?.perMemberDaily) || 0,
    teamDaily: Number(raw?.teamDaily) || 0,
    grossIncome: Number(raw?.grossIncome) || 0,
    totalCost: Number(raw?.totalCost) || 0,
    entryKeyCost: Number(raw?.entryKeyCost) || 0,
    entryKeysPerRun: Number(raw?.entryKeyCostDetail?.keysPerRun) || 0,
    entryKey: adaptKeyDetail(raw?.entryKeyCostDetail),
    chestKeyCost: Number(raw?.chestKeyCost) || 0,
    chestKeysPerRun: Number(raw?.chestKeyCostDetail?.keysPerRun) || 0,
    recoveredKeys: Number(raw?.chestKeyCostDetail?.recoveredKeysPerRun) || 0,
    chestKey: adaptKeyDetail(raw?.chestKeyCostDetail),
    mainChests: Number(raw?.mainChestCount) || 0,
    refinementChests: Number(raw?.refinementChestCount) || 0,
    runsPerDay: Number(raw?.runsPerDay) || 0,
    items: (Array.isArray(raw?.items) ? raw.items : []).map((item: any) => ({
      itemHrid: String(item?.itemHrid || ""),
      name: String(item?.itemName || ""),
      qty: Number(item?.qty) || 0,
      unitPrice: Number(item?.unitPrice) || 0,
      subtotal: Number(item?.subtotal) || 0,
      isChest: item?.isChest === true,
      isToken: item?.priceSource === "shop_token_exchange"
    }))
  }
}

const result = computed<DungeonRunResult | null>(() => {
  void priceTick.value
  void gameStore.gameData
  if (!calculator.value || !priceTable.value) {
    return null
  }
  const raw = calculator.value.computeDungeonRunProfit(toCalculatorParams(runParams.value))
  return raw ? adaptRows(raw) : null
})

const rows = computed(() => {
  void priceTick.value
  if (!calculator.value || !priceTable.value) {
    return []
  }
  // 参考实现的批量对比只分 perRunProfit / perMemberDaily / teamDaily，每小时净利与每轮同序
  const sortKey = sortBy.value === "hourlyProfit" ? "perRunProfit" : sortBy.value
  return calculator.value.compareDungeons(toCalculatorParams(runParams.value), sortKey).map((row: any) => adaptRows(row))
})

const lootRows = computed(() => (result.value?.items ?? []).filter(row => !row.isChest))

const sortColumns: Array<{ key: DungeonSortKey, label: string }> = [
  { key: "perRunProfit", label: "每轮净利" },
  { key: "hourlyProfit", label: "每小时净利" },
  { key: "perMemberDaily", label: "每人每日" },
  { key: "teamDaily", label: "全队每日" }
]

function setSort(key: DungeonSortKey) {
  sortBy.value = key
}

function pickRow(row: DungeonRunResult) {
  params.value.dungeonHrid = row.entry.hrid
  params.value.tier = row.tier
}

function isPositive(value: number) {
  return value > 0
}
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <h1 class="tool-title">
          {{ t("地牢收益") }}
        </h1>
      </div>
    </header>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("地牢收益") }}
        </h2>
        <div class="tool-head-actions">
          <ResetParamsButton @reset="resetParams" />
        </div>
      </div>

      <form class="filter-bar" @submit.prevent>
        <label class="tool-field field-dungeon">
          <span class="tool-label">{{ t("地牢") }}</span>
          <ToolSelect v-model="params.dungeonHrid" :options="dungeonOptions" />
        </label>

        <div class="tool-field">
          <span class="tool-label">{{ t("难度") }}</span>
          <div class="tool-segment">
            <button
              v-for="tier in tierOptions"
              :key="tier"
              type="button"
              :class="{ 'is-active': runParams.tier === tier }"
              @click="params.tier = tier"
            >
              T{{ tier }}
            </button>
          </div>
        </div>

        <label class="tool-field">
          <span class="tool-label">{{ t("队伍人数") }}</span>
          <input v-model.number="params.partySize" class="tool-input is-num" type="number" min="1" max="5">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("掉落增益等级") }}</span>
          <input v-model.number="params.buffLevel" class="tool-input is-num" type="number" min="0" max="20">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("每轮分钟") }}</span>
          <input
            v-model.number="params.runMinutes"
            class="tool-input is-num"
            type="number"
            min="0"
            step="0.5"
            :placeholder="entry ? Format.number(entry.defaultRunMinutes, 1) : ''"
          >
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("出售税率%") }}</span>
          <input v-model.number="params.saleTaxPercent" class="tool-input is-num" type="number" min="0" max="100">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("钥匙来源") }}</span>
          <ToolSelect v-model="keySourceProxy" :options="keySourceOptions" />
        </label>

        <div class="tool-field">
          <span class="tool-label">
            <span class="label-with-help">
              {{ t("每日消耗品成本") }}
              <HelpTip :text="t('#每日消耗品成本说明')" />
            </span>
          </span>
          <div class="unit-field">
            <input
              class="tool-input is-num"
              type="number"
              min="0"
              step="any"
              :value="dailyCostText"
              placeholder="0"
              @change="onDailyCostChange"
            >
            <ToolSelect v-model="costUnitProxy" class="unit-select" :options="costUnitOptions" />
          </div>
        </div>

        <label class="tool-field">
          <span class="tool-label">{{ t("自制等级") }}</span>
          <input
            v-model.number="params.guzzlingLevel"
            class="tool-input is-num"
            type="number"
            min="0"
            max="20"
            :disabled="!params.artisanTea || !params.guzzlingPouch"
          >
        </label>

        <div class="tool-field check-group">
          <label class="tool-check">
            <input v-model="params.artisanTea" type="checkbox">
            <span>{{ t("工匠茶") }}</span>
          </label>
          <label class="tool-check">
            <input v-model="params.guzzlingPouch" type="checkbox" :disabled="!params.artisanTea">
            <span>{{ t("暴饮之囊") }}</span>
          </label>
        </div>
      </form>

      <p v-if="loadError" class="load-error">
        {{ t("游戏数据加载失败，请检查网络连接后重试") }}
      </p>
    </section>

    <section v-if="result" class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("收益明细") }}
          <HelpTip :text="t('#地牢口径说明')" />
        </h2>
        <span class="tool-tag is-brass">
          T{{ result.tier }}
        </span>
        <span class="tool-tag">
          {{ t("队伍人数") }} {{ result.partySize }}
        </span>
      </div>

      <div class="kpi-grid">
        <div class="kpi">
          <span class="kpi-label">{{ t("每轮净利") }}</span>
          <strong class="kpi-value" :class="isPositive(result.perRunProfit) ? 'tool-text-up' : 'tool-text-down'">
            {{ Format.price(result.perRunProfit) }}
          </strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("每小时净利") }}</span>
          <strong class="kpi-value" :class="isPositive(result.hourlyProfit) ? 'tool-text-up' : 'tool-text-down'">
            {{ Format.price(result.hourlyProfit) }}
          </strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("每人每日") }}</span>
          <strong class="kpi-value">{{ Format.price(result.perMemberDaily) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("全队每日") }}</span>
          <strong class="kpi-value">{{ Format.price(result.teamDaily) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("每日主箱") }}</span>
          <strong class="kpi-value">{{ Format.number(result.mainChests * result.runsPerDay, 1) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("每日精炼箱") }}</span>
          <strong class="kpi-value">{{ Format.number(result.refinementChests * result.runsPerDay, 1) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("每轮毛收入") }}</span>
          <strong class="kpi-value">{{ Format.price(result.grossIncome) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("每轮总成本") }}</span>
          <strong class="kpi-value">{{ Format.price(result.totalCost) }}</strong>
        </div>
      </div>

      <div class="detail-grid">
        <div class="detail-block">
          <div class="detail-row">
            <span>{{ t("门票成本") }}</span>
            <span class="num">
              {{ Format.price(result.entryKeyCost) }}
              <em>{{ Format.number(result.entryKeysPerRun, 2) }} × {{ Format.price(result.entryKey.unitCost) }}</em>
            </span>
          </div>
          <div class="detail-row">
            <span>{{ t("宝箱钥匙成本") }}</span>
            <span class="num">
              {{ Format.price(result.chestKeyCost) }}
              <em>{{ Format.number(result.chestKeysPerRun, 2) }} × {{ Format.price(result.chestKey.unitCost) }}</em>
            </span>
          </div>
          <div class="detail-row">
            <span>{{ t("回收钥匙") }}</span>
            <span class="num">{{ Format.number(result.recoveredKeys, 2) }}</span>
          </div>
        </div>

        <div class="detail-block">
          <div class="detail-row">
            <span>{{ t("普通宝箱") }}</span>
            <span class="num">{{ Format.number(result.mainChests, 2) }}</span>
          </div>
          <div class="detail-row">
            <span>{{ t("精炼宝箱") }}</span>
            <span class="num">{{ Format.number(result.refinementChests, 2) }}</span>
          </div>
          <div class="detail-row">
            <span>{{ t("每日轮数") }}</span>
            <span class="num">{{ Format.number(result.runsPerDay, 1) }}</span>
          </div>
        </div>

        <div class="detail-block">
          <div class="detail-row">
            <span>{{ result.entryKey.name ? t(result.entryKey.name) : t("门票成本") }}</span>
            <span class="num">{{ Format.price(result.entryKey.marketUnitCost) }} / {{ Format.price(result.entryKey.craftUnitCost ?? 0) }}</span>
          </div>
          <div class="detail-row">
            <span>{{ result.chestKey.name ? t(result.chestKey.name) : t("宝箱钥匙成本") }}</span>
            <span class="num">{{ Format.price(result.chestKey.marketUnitCost) }} / {{ Format.price(result.chestKey.craftUnitCost ?? 0) }}</span>
          </div>
          <div class="detail-row">
            <span>{{ t("自制等级") }}</span>
            <span class="num">{{ result.entryKey.craftLevel }} / {{ result.chestKey.craftLevel }}</span>
          </div>
        </div>
      </div>
    </section>

    <section v-if="result" class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("产出明细") }}
        </h2>
      </div>

      <div class="tool-table-wrap">
        <table class="tool-table">
          <thead>
            <tr>
              <th style="width: 52px" />
              <th>{{ t("物品") }}</th>
              <th class="is-right">
                {{ t("期望数量") }}
              </th>
              <th class="is-right">
                {{ t("单价") }}
              </th>
              <th class="is-right">
                {{ t("小计") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in lootRows" :key="row.itemHrid">
              <td>
                <ToolItemIcon :hrid="row.itemHrid" />
              </td>
              <td class="cell-name">
                {{ t(row.name) }}
                <span v-if="row.isToken" class="tool-tag is-brass token-tag">{{ t("代币") }}</span>
              </td>
              <td class="is-right is-num">
                {{ Format.number(row.qty, 2) }}
              </td>
              <td class="is-right is-num">
                {{ Format.price(row.unitPrice) }}
              </td>
              <td class="is-right is-num">
                {{ Format.price(row.subtotal) }}
              </td>
            </tr>
            <tr v-if="lootRows.length === 0">
              <td colspan="5" class="is-center tool-muted">
                {{ t("暂无数据") }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("地牢对比") }}
        </h2>
      </div>

      <div class="tool-table-wrap">
        <table class="tool-table">
          <thead>
            <tr>
              <th>{{ t("地牢") }}</th>
              <th class="is-center" style="width: 64px">
                {{ t("档位") }}
              </th>
              <th class="is-center" style="width: 78px">
                {{ t("普通宝箱") }}
              </th>
              <th
                v-for="column in sortColumns"
                :key="column.key"
                class="is-right is-sortable"
                :class="{ 'is-sorted': sortBy === column.key }"
                style="min-width: 108px"
                @click="setSort(column.key)"
              >
                {{ t(column.label) }}
              </th>
              <th class="is-right" style="min-width: 100px">
                {{ t("每轮总成本") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in rows"
              :key="`${row.entry.hrid}-${row.tier}`"
              :class="{ 'is-selected': row.entry.hrid === runParams.dungeonHrid && row.tier === runParams.tier }"
              class="is-clickable"
              @click="pickRow(row)"
            >
              <td class="cell-name">
                {{ t(row.entry.name) }}
              </td>
              <td class="is-center">
                T{{ row.tier }}
              </td>
              <td class="is-center is-num">
                {{ Format.number(row.mainChests, 1) }}
              </td>
              <td class="is-right is-num" :class="isPositive(row.perRunProfit) ? 'tool-text-up' : 'tool-text-down'">
                {{ Format.price(row.perRunProfit) }}
              </td>
              <td class="is-right is-num" :class="isPositive(row.hourlyProfit) ? 'tool-text-up' : 'tool-text-down'">
                {{ Format.price(row.hourlyProfit) }}
              </td>
              <td class="is-right is-num">
                {{ Format.price(row.perMemberDaily) }}
              </td>
              <td class="is-right is-num">
                {{ Format.price(row.teamDaily) }}
              </td>
              <td class="is-right is-num">
                {{ Format.price(row.totalCost) }}
              </td>
            </tr>
            <tr v-if="rows.length === 0">
              <td colspan="8" class="is-center tool-muted">
                {{ t("暂无数据") }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.load-error {
  margin: 12px 0 0;
  color: var(--down);
  font-size: 12px;
}
/* 两行各 6 格：地牢占两格，其余每项一格，避免换行后长短不齐 */
.filter-bar {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px 14px;
  align-items: end;
}

/* 参数标签默认 10px 偏小，本页放大以便扫读；不换行，避免英文标签撑成多行 */
.filter-bar .tool-label {
  font-size: 12px;
  letter-spacing: 0.08em;
  white-space: nowrap;
}

.field-dungeon {
  grid-column: span 2;
}

/* 标签文字与问号同排，问号紧跟文字而不是被推到单元格右侧 */
.label-with-help {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

/* 成本输入框 + 单位下拉同格 */
.unit-field {
  display: flex;
  gap: 8px;
  align-items: center;
}

.unit-field .tool-input {
  flex: 1;
  min-width: 0;
}

.unit-field .unit-select {
  flex: none;
  width: 84px;
}

/* 两个勾选项合并成一格，挨在一起，不按网格宽度拉开 */
.check-group {
  grid-column: span 2;
  flex-flow: row wrap;
  gap: 8px 18px;
  align-items: center;
  height: 36px;
}

@media (max-width: 1180px) {
  .filter-bar {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 820px) {
  .filter-bar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 520px) {
  .filter-bar {
    grid-template-columns: minmax(0, 1fr);
  }

  .field-dungeon {
    grid-column: span 1;
  }

  .check-group {
    grid-column: span 1;
  }
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.kpi {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--surface-1);
}

.kpi-label {
  color: var(--text-3);
  font-size: 11.5px;
  letter-spacing: 0.06em;
}

.kpi-value {
  font-family: var(--font-mono);
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px 20px;
}

.detail-block {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.detail-row {
  display: flex;
  gap: 12px;
  align-items: baseline;
  justify-content: space-between;
  color: var(--text-2);
  font-size: 12px;
}

.detail-row .num {
  display: inline-flex;
  gap: 6px;
  align-items: baseline;
  color: var(--text);
  font-family: var(--font-mono);
}

.detail-row em {
  color: var(--text-3);
  font-size: 11px;
  font-style: normal;
}

/* 名称列是纵向 flex，标签需收成内容宽度并与上方文字左对齐 */
.token-tag {
  align-self: flex-start;
  margin-top: 3px;
}

.tool-table tbody tr.is-clickable {
  cursor: pointer;
}
</style>

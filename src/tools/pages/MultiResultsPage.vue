<script lang="ts" setup>
import { useGameStore } from "@/tools/stores/game"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import * as Format from "@/tools/utils/format"
import { currentLang, useTrans } from "@/locales"
import { navigateTool } from "@/tools/router"
import {
  buildChangedEquipmentKeys,
  buildSelectionKey,
  getQueueStore,
  QUEUE_PRICE_METHOD_LEFT1,
  QUEUE_PRICE_METHOD_MANUAL,
  QUEUE_PRICE_METHOD_MIRROR,
  QUEUE_PRICE_METHOD_RIGHT1,
  resolveQueuePerformanceSubweights
} from "@/tools/vendor/queueBridge"

interface TriggerRecord {
  dependencyHrid?: string
  conditionHrid?: string
  comparatorHrid?: string
  value?: number
}

interface QueueChangeDetail {
  kind?: string
  key?: string
  slot?: string
  index?: number
  beforeLevel?: number
  afterLevel?: number
  beforeItemHrid?: string
  afterItemHrid?: string
  beforeEnhancementLevel?: number
  afterEnhancementLevel?: number
  beforeAbilityHrid?: string
  afterAbilityHrid?: string
  beforeState?: string
  afterState?: string
  beforeTriggers?: TriggerRecord[]
  afterTriggers?: TriggerRecord[]
  targetHrid?: string
  roomHrid?: string
  guildBuffHrid?: string
}

interface RankingColumn {
  key: string
  label: string
  align?: "num" | "center"
  sortKey?: string
  width?: string
}

const t = useTrans()
const gameStore = useGameStore()
const store = getQueueStore()

const RANKING_ROWS_LIMIT = 300
const RAW_ROWS_LIMIT = 800
const ONE_HOUR = 60 * 60 * 1e9

/* ------------------------------ 队列状态 ------------------------------ */

const queueState = computed<Record<string, any>>(() => store.activeQueueState || {})
const queueSettings = computed<Record<string, any>>(() => queueState.value?.settings || {})
const partyStatus = computed<Record<string, any>>(
  () => store.activeQueuePartyStatus || { hasMismatch: false, messageKey: "", memberNames: [] }
)
const isQueueRunning = computed(
  () => Boolean(queueState.value?.isRunning) && String(queueState.value?.lastRunStatus || "") === "running"
)

const sortedRankingRows = computed<Record<string, any>[]>(() => {
  const rows = Array.isArray(queueState.value?.ranking) ? queueState.value.ranking : []
  const limited = rows.length > RANKING_ROWS_LIMIT ? rows.slice(0, RANKING_ROWS_LIMIT) : rows
  return sortRankingRows(limited)
})

const rawRows = computed<Record<string, any>[]>(() => {
  const rows = Array.isArray(queueState.value?.rawRuns) ? queueState.value.rawRuns : []
  return rows.length > RAW_ROWS_LIMIT ? rows.slice(0, RAW_ROWS_LIMIT) : rows
})

const hasData = computed(() => sortedRankingRows.value.length > 0 || rawRows.value.length > 0)
const queueRoundCount = computed(() => Math.max(0, Math.floor(Number(queueSettings.value?.rounds || 0))))
const totalRunCount = computed(() => {
  const queueSize = Math.max(0, Number(queueState.value?.items?.length || 0))
  return Math.max(0, queueRoundCount.value * queueSize)
})
const rawRunCount = computed(() => Math.max(0, Number(queueState.value?.rawRuns?.length || 0)))
const completedSimCountText = computed(() => `${rawRunCount.value}/${totalRunCount.value}`)
const progressPercent = computed(() => {
  const value = Number(queueState.value?.progress || 0)
  if (!Number.isFinite(value)) {
    return 0
  }
  return Math.max(0, Math.min(100, Math.floor(value * 100)))
})

const lastRunText = computed(() => {
  const at = Number(queueState.value?.lastRunAt || 0)
  if (!at) {
    return "-"
  }
  return new Date(at).toLocaleString()
})

const partyMemberText = computed(() => {
  const names = Array.isArray(partyStatus.value?.memberNames) ? partyStatus.value.memberNames : []
  return names.join(" / ")
})

const partyWarningText = computed(() =>
  partyStatus.value?.hasMismatch ? t("队伍成员或队友配置已变化，请重新点击「设为基准」后再加入或运行队列。") : ""
)

/* ------------------------------ 名称解析 ------------------------------ */

/** 展示名一律读本站已加载的游戏数据（用 computed 保证数据加载后自动刷新） */
const gameData = computed<Record<string, any>>(() => (gameStore.gameData as Record<string, any>) || {})

function mapName(mapKey: string, hrid: string, fallback?: string) {
  const name = gameData.value?.[mapKey]?.[hrid]?.name
  if (name) {
    return t(String(name))
  }
  return fallback || hrid
}

function shortHrid(hrid: unknown) {
  const value = String(hrid || "")
  return value.split("/").filter(Boolean).pop() || value
}

function actionName(hrid: string, fallback?: string) {
  return mapName("actionDetailMap", hrid, fallback || shortHrid(hrid))
}

function itemName(hrid: string) {
  const value = String(hrid || "")
  if (!value) {
    return ""
  }
  return mapName("itemDetailMap", value, shortHrid(value))
}

function skillName(key: string) {
  const raw = String(key || "")
  const detail = gameData.value?.skillDetailMap?.[raw]?.name
  if (detail) {
    return t(String(detail))
  }
  const normalized = `/skills/${(raw.split("/").filter(Boolean).pop() || raw).toLowerCase()}`
  const normalizedName = gameData.value?.skillDetailMap?.[normalized]?.name
  return normalizedName ? t(String(normalizedName)) : raw
}

function slotLabel(slotKey: string) {
  const raw = String(slotKey || "")
  if (!raw) {
    return "-"
  }
  const key = raw === "weapon" ? "main_hand" : raw.replace(/^\/equipment_types\//, "")
  const name = gameData.value?.equipmentTypeDetailMap?.[`/equipment_types/${key}`]?.name
  return name ? t(String(name)) : key
}

function houseRoomName(hrid: string) {
  return mapName("houseRoomDetailMap", hrid, shortHrid(hrid))
}

function displayHridName(hrid: string) {
  const value = String(hrid || "")
  if (!value) {
    return "-"
  }
  const data = gameData.value
  if (data?.itemDetailMap?.[value]?.name) {
    return t(String(data.itemDetailMap[value].name))
  }
  if (data?.abilityDetailMap?.[value]?.name) {
    return t(String(data.abilityDetailMap[value].name))
  }
  if (data?.actionDetailMap?.[value]?.name) {
    return t(String(data.actionDetailMap[value].name))
  }
  if (data?.houseRoomDetailMap?.[value]?.name) {
    return t(String(data.houseRoomDetailMap[value].name))
  }
  if (data?.guildBuffDetailMap?.[value]?.name) {
    return t(String(data.guildBuffDetailMap[value].name))
  }
  return value
}

function formatTriggerLine(trigger: TriggerRecord) {
  const dependency = mapName("combatTriggerDependencyDetailMap", String(trigger?.dependencyHrid || ""))
  const condition = mapName("combatTriggerConditionDetailMap", String(trigger?.conditionHrid || ""))
  const comparator = mapName("combatTriggerComparatorDetailMap", String(trigger?.comparatorHrid || ""))
  const allowValue = Boolean(
    gameData.value?.combatTriggerComparatorDetailMap?.[String(trigger?.comparatorHrid || "")]?.allowValue
  )
  const value = allowValue ? Format.number(Number(trigger?.value) || 0, 0) : ""
  return `${dependency} ${condition} ${comparator} ${value}`.trim()
}

function triggerStateText(state?: string) {
  const normalized = String(state || "default").toLowerCase()
  if (normalized === "custom") {
    return t("自定义")
  }
  if (normalized === "disabled") {
    return t("无条件")
  }
  return t("默认")
}

function triggerStateWithSummary(state?: string, triggers?: TriggerRecord[]) {
  const normalized = String(state || "default").toLowerCase()
  if (normalized === "disabled") {
    return triggerStateText(state)
  }
  const lines = (Array.isArray(triggers) ? triggers : []).map(formatTriggerLine).filter(Boolean)
  if (!lines.length) {
    return triggerStateText(state)
  }
  const visible = lines.slice(0, 2).join(" / ")
  const hidden = Math.max(0, lines.length - 2)
  return `${triggerStateText(state)}(${visible}${hidden > 0 ? ` +${hidden}` : ""})`
}

/* ------------------------------ 变更明细文案 ------------------------------ */

function changeLabel(change: QueueChangeDetail) {
  switch (change.kind) {
    case "level":
      return skillName(String(change.key || ""))
    case "equipment":
      return slotLabel(String(change.slot || ""))
    case "food":
      return t("食物槽 {0}", [Number(change.index || 0) + 1])
    case "drink":
      return t("饮料槽 {0}", [Number(change.index || 0) + 1])
    case "ability":
      return t("技能槽 {0}", [Number(change.index || 0) + 1])
    case "trigger":
      return `${t("触发器")} ${displayHridName(String(change.targetHrid || ""))}`
    case "house_room":
      return houseRoomName(String(change.roomHrid || ""))
    case "guild_buff":
      return mapName("guildBuffDetailMap", String(change.guildBuffHrid || ""), shortHrid(change.guildBuffHrid))
    default:
      return ""
  }
}

function changeValue(change: QueueChangeDetail, side: "before" | "after") {
  switch (change.kind) {
    case "level": {
      const value = Number(side === "before" ? change.beforeLevel : change.afterLevel)
      return Number.isFinite(value) ? String(value) : "-"
    }
    case "house_room":
    case "guild_buff": {
      const value = Number(side === "before" ? change.beforeLevel : change.afterLevel)
      return Number.isFinite(value) ? String(Math.max(0, Math.floor(value))) : "-"
    }
    case "equipment": {
      const hrid = String((side === "before" ? change.beforeItemHrid : change.afterItemHrid) || "")
      if (!hrid) {
        return "-"
      }
      const enh = Math.max(
        0,
        Math.floor(Number((side === "before" ? change.beforeEnhancementLevel : change.afterEnhancementLevel) || 0))
      )
      return `${displayHridName(hrid)}(+${enh})`
    }
    case "food":
    case "drink": {
      const hrid = String((side === "before" ? change.beforeItemHrid : change.afterItemHrid) || "")
      return hrid ? displayHridName(hrid) : "-"
    }
    case "ability": {
      const hrid = String((side === "before" ? change.beforeAbilityHrid : change.afterAbilityHrid) || "")
      if (!hrid) {
        return "-"
      }
      const level = Math.max(1, Math.floor(Number((side === "before" ? change.beforeLevel : change.afterLevel) || 1)))
      return `${displayHridName(hrid)}(Lv.${level})`
    }
    case "trigger": {
      const state = side === "before" ? change.beforeState : change.afterState
      const triggers = side === "before" ? change.beforeTriggers : change.afterTriggers
      return triggerStateWithSummary(state, triggers)
    }
    default:
      return "-"
  }
}

function formatChangeLine(change: QueueChangeDetail) {
  const label = changeLabel(change)
  const text = `${changeValue(change, "before")} → ${changeValue(change, "after")}`
  return label ? `${label}: ${text}` : text
}

function variantLinesOf(row: Record<string, any>) {
  const details: QueueChangeDetail[] = Array.isArray(row?.changeDetails) ? row.changeDetails : []
  if (details.length) {
    return details.map(formatChangeLine).filter((line) => Boolean(String(line || "").trim()))
  }
  return (Array.isArray(row?.changes) ? row.changes : []).map((line: unknown) => String(line || "")).filter(Boolean)
}

const inlineSeparator = computed(() => (String(currentLang.value || "").toLowerCase().includes("zh") ? "、" : ", "))
const priceMethodColon = computed(() => (String(currentLang.value || "").toLowerCase().includes("zh") ? "：" : ": "))
const priceMethodJoin = computed(() => (String(currentLang.value || "").toLowerCase().includes("zh") ? "；" : "; "))

function variantSummaryLines(row: Record<string, any>, limit = 2) {
  const lines = variantLinesOf(row)
  if (!lines.length) {
    return { main: String(row?.label || "-"), more: 0 }
  }
  const safeLimit = Math.max(1, limit)
  return {
    main: lines.slice(0, safeLimit).join(inlineSeparator.value),
    more: Math.max(0, lines.length - safeLimit)
  }
}

function variantSummaryForExport(row: Record<string, any>) {
  const lines = variantLinesOf(row)
  if (!lines.length) {
    return String(row?.label || "-")
  }
  return lines.join(inlineSeparator.value)
}

/* ------------------------------ 数值格式 ------------------------------ */

function formatNumber(value: unknown) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) {
    return "-"
  }
  return Format.number(numeric, 2)
}

function formatCurrency(value: unknown) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "-"
  }
  return Format.number(Number(value), 0)
}

function formatCompactCurrency(value: unknown, digits = 1) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "-"
  }
  const numeric = Number(value)
  const abs = Math.abs(numeric)
  if (abs >= 1e9) {
    return `${(numeric / 1e9).toFixed(digits)}b`
  }
  if (abs >= 1e6) {
    return `${(numeric / 1e6).toFixed(digits)}m`
  }
  if (abs >= 1e3) {
    return `${(numeric / 1e3).toFixed(digits)}k`
  }
  return formatCurrency(numeric)
}

function formatSignedPercent(value: unknown) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "-"
  }
  const numeric = Number(value)
  return `${numeric > 0 ? "+" : ""}${numeric.toFixed(2)}%`
}

function formatSignedNumber(value: unknown) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "-"
  }
  const numeric = Number(value)
  const rounded = Math.round(numeric * 10) / 10
  const normalized = rounded === 0 ? 0 : rounded
  return `${normalized > 0 ? "+" : ""}${normalized.toFixed(1)}`
}

function formatPurchaseDuration(daysValue: unknown) {
  const numeric = Number(daysValue)
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return "-"
  }
  if (numeric < 1) {
    return `${(numeric * 24).toFixed(1)}h`
  }
  return `${numeric.toFixed(1)}d`
}

function formatCostPerPoint01Pct(value: unknown) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "N/A"
  }
  return formatCompactCurrency(value)
}

function deltaTone(value: unknown) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric === 0) {
    return ""
  }
  return numeric > 0 ? "is-positive" : "is-negative"
}

/* ------------------------------ 评分模型摘要 ------------------------------ */

const queueRuntimeWeightText = computed(() => {
  const weights = store.queueRuntime?.finalWeights || {}
  const toPct = (value: unknown, fallback: number) => Number((Number(value ?? fallback) * 100).toFixed(2))
  return {
    performance: toPct(weights.performance, 0.4),
    stability: toPct(weights.stability, 0.2),
    cost: toPct(weights.cost, 0.4)
  }
})

const performanceSubweightText = computed(() => {
  const weights = resolveQueuePerformanceSubweights(queueSettings.value || {}) as Record<string, any>
  const toPct = (value: unknown) => Number((Number(value || 0) * 100).toFixed(2))
  return {
    profit: toPct(weights.weightProfit),
    xp: toPct(weights.weightXp),
    dps: toPct(weights.weightDps),
    kills: toPct(weights.weightKills)
  }
})

const medianBlendText = computed(() => {
  const blendRaw = Number(queueSettings.value?.medianBlend ?? 0.5)
  const blend = Number.isFinite(blendRaw) ? Math.max(0, Math.min(1, blendRaw)) : 0.5
  return {
    mean: Number(((1 - blend) * 100).toFixed(2)),
    median: Number((blend * 100).toFixed(2))
  }
})

const costScoreMode = computed(() =>
  store.queueRuntime?.costScoreGoldPerPointMode === "composite" ? "composite" : "strict"
)

const costScoreModeLabel = computed(() => (costScoreMode.value === "composite" ? t("综合") : t("严格")))

const weightText = computed(() =>
  t("性能 {0}% · 稳定 {1}% · 成本 {2}%", [
    queueRuntimeWeightText.value.performance,
    queueRuntimeWeightText.value.stability,
    queueRuntimeWeightText.value.cost
  ])
)

const subweightText = computed(() =>
  t("收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%", [
    performanceSubweightText.value.profit,
    performanceSubweightText.value.xp,
    performanceSubweightText.value.dps,
    performanceSubweightText.value.kills
  ])
)

const medianBlendTextValue = computed(() =>
  t("截尾均值 {0}% + 中位数 {1}%", [medianBlendText.value.mean, medianBlendText.value.median])
)

/* ------------------------------ 基准摘要 ------------------------------ */

const baselineRows = computed(() => {
  const baseline = queueState.value?.baseline
  if (!baseline) {
    return []
  }
  const settings = baseline.settings || {}
  const metrics = baseline.metrics || {}
  const simResult = baseline.simResult || {}
  const zoneHrid = String(settings.zoneHrid || "")
  const zoneName = zoneHrid ? actionName(zoneHrid) : String(simResult.zoneHrid || simResult.zoneName || "") || "-"
  const tierRaw = Number(settings.difficultyTier)
  const tierValue = Number.isFinite(tierRaw) ? tierRaw : Number(simResult.difficultyTier)
  const tierText = Number.isFinite(tierValue) ? `T${Math.max(0, Math.floor(tierValue))}` : "-"
  const hoursRaw = Number(settings.simulationTimeHours)
  const hoursValue = Number.isFinite(hoursRaw) && hoursRaw > 0 ? Math.floor(hoursRaw) : Number(simResult.simulatedTime) / ONE_HOUR
  const durationText = Number.isFinite(hoursValue) && hoursValue > 0 ? `${Math.round(hoursValue * 10) / 10}h` : "-"
  const roundsRaw = Number(settings.rounds)
  const roundsText = Number.isFinite(roundsRaw) && roundsRaw > 0 ? String(Math.floor(roundsRaw)) : baseline.simResult ? "1" : "-"
  const completedRaw = Number(baseline.completedRounds)
  const completedText =
    Number.isFinite(completedRaw) && completedRaw > 0 ? String(Math.floor(completedRaw)) : baseline.simResult ? "1" : "-"
  return [
    { key: "zone", label: t("战斗区域"), value: zoneName },
    { key: "difficulty", label: t("难度"), value: tierText },
    { key: "duration", label: t("时长"), value: durationText },
    { key: "rounds", label: t("轮次"), value: roundsText },
    { key: "samples", label: t("完成样本数"), value: completedText },
    { key: "dps", label: "DPS", value: formatNumber(metrics.dps) },
    { key: "profit", label: t("每日期望利润"), value: formatCompactCurrency(metrics.dailyNoRngProfit) },
    { key: "xp", label: t("经验/小时"), value: formatCompactCurrency(metrics.xpPerHour) },
    { key: "kills", label: t("击杀/小时"), value: formatNumber(metrics.killsPerHour) }
  ]
})

/* ------------------------------ 排名表 ------------------------------ */

const rankingSort = ref<{ key: string, direction: "desc" | "asc" }>({ key: "", direction: "desc" })

const RANKING_SORT_COLUMNS = [
  "rank",
  "rounds",
  "finalScore",
  "performanceScore",
  "stabilityScore",
  "costScore",
  "dailyNoRngProfitPerDay",
  "killsPerHour",
  "deltaProfitPerHour",
  "deltaProfitPct",
  "deltaDpsPct",
  "deltaXpPct",
  "deltaKillsPct",
  "equipmentSaleValue",
  "equipmentBuyPrice",
  "equipmentNetCost",
  "upgradeCost",
  "purchaseDays",
  "goldPerPoint01PctAvg",
  "compositeGoldPerPoint01Pct"
]

function resolveRankingSortValue(row: Record<string, any> | null, key: string): number | null {
  if (!row) {
    return null
  }
  switch (key) {
    case "equipmentSaleValue":
      return toNullableNumber(row.costInsights?.equipmentSaleValue)
    case "equipmentBuyPrice":
      return toNullableNumber(row.costInsights?.equipmentBuyPrice)
    case "equipmentNetCost":
      return toNullableNumber(row.costInsights?.equipmentNetCost)
    case "upgradeCost":
      return toNullableNumber(row.costInsights?.totalUpgradeCost)
    case "purchaseDays":
      return toNullableNumber(row.costInsights?.purchaseDays)
    case "goldPerPoint01PctAvg":
      return toNullableNumber(row.costInsights?.goldPerPoint01PctAvg)
    case "compositeGoldPerPoint01Pct":
      return toNullableNumber(row.costInsights?.compositeGoldPerPoint01Pct)
    default:
      return toNullableNumber(row[key])
  }
}

function toNullableNumber(value: unknown) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

function compareRankingRows(
  left: Record<string, any>,
  right: Record<string, any>,
  key: string,
  directionFactor: number
) {
  const leftValue = resolveRankingSortValue(left, key)
  const rightValue = resolveRankingSortValue(right, key)
  // null（N/A 成本项）无论升序降序都恒排末尾（Excel 风格）
  if (leftValue == null && rightValue == null) {
    return 0
  }
  if (leftValue == null) {
    return 1
  }
  if (rightValue == null) {
    return -1
  }
  if (leftValue === rightValue) {
    return 0
  }
  return leftValue < rightValue ? -directionFactor : directionFactor
}

function sortRankingRows(rows: Record<string, any>[]) {
  const sortKey = String(rankingSort.value.key || "")
  if (!sortKey || !RANKING_SORT_COLUMNS.includes(sortKey)) {
    return rows
  }
  const directionFactor = rankingSort.value.direction === "asc" ? 1 : -1
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => compareRankingRows(a.row, b.row, sortKey, directionFactor) || a.index - b.index)
    .map((entry) => entry.row)
}

function toggleSort(columnKey: string) {
  if (!RANKING_SORT_COLUMNS.includes(columnKey)) {
    return
  }
  if (rankingSort.value.key === columnKey) {
    if (rankingSort.value.direction === "desc") {
      rankingSort.value = { key: columnKey, direction: "asc" }
      return
    }
    rankingSort.value = { key: "", direction: "desc" }
    return
  }
  rankingSort.value = { key: columnKey, direction: "desc" }
}

function sortIndicator(columnKey: string) {
  if (rankingSort.value.key !== columnKey) {
    return "↕"
  }
  return rankingSort.value.direction === "asc" ? "↑" : "↓"
}

const rankingColumns = computed<RankingColumn[]>(() => [
  { key: "rank", label: t("排名"), align: "center", sortKey: "rank", width: "64px" },
  { key: "variant", label: t("变体"), width: "220px" },
  { key: "rounds", label: t("模拟次数"), align: "center", sortKey: "rounds", width: "88px" },
  { key: "finalScore", label: t("综合分"), align: "num", sortKey: "finalScore" },
  { key: "performanceScore", label: t("性能分"), align: "num", sortKey: "performanceScore" },
  { key: "stabilityScore", label: t("稳定分"), align: "num", sortKey: "stabilityScore" },
  { key: "costScore", label: t("成本分"), align: "num", sortKey: "costScore" },
  { key: "dailyNoRngProfitPerDay", label: t("每日期望利润"), align: "num", sortKey: "dailyNoRngProfitPerDay" },
  { key: "killsPerHour", label: t("提升后EPH"), align: "num", sortKey: "killsPerHour" },
  { key: "deltaProfitPerHour", label: t("Δ利润/小时"), align: "num", sortKey: "deltaProfitPerHour" },
  { key: "deltaProfitPct", label: t("利润变化%"), align: "num", sortKey: "deltaProfitPct" },
  { key: "deltaDpsPct", label: t("DPS变化%"), align: "num", sortKey: "deltaDpsPct" },
  { key: "deltaXpPct", label: t("经验变化%"), align: "num", sortKey: "deltaXpPct" },
  { key: "deltaKillsPct", label: t("击杀变化%"), align: "num", sortKey: "deltaKillsPct" },
  { key: "equipmentSaleValue", label: t("换下装备售价"), align: "num", sortKey: "equipmentSaleValue" },
  { key: "equipmentBuyPrice", label: t("目标装备买入价"), align: "num", sortKey: "equipmentBuyPrice" },
  { key: "equipmentNetCost", label: t("装备净成本"), align: "num", sortKey: "equipmentNetCost" },
  { key: "upgradeCost", label: t("升级成本"), align: "num", sortKey: "upgradeCost" },
  { key: "purchaseDays", label: t("回本时间"), align: "num", sortKey: "purchaseDays" },
  { key: "goldPerPoint01PctAvg", label: t("四项全正时每0.01%所需金币"), align: "num", sortKey: "goldPerPoint01PctAvg" },
  {
    key: "compositeGoldPerPoint01Pct",
    label: t("综合每0.01%所需金币"),
    align: "num",
    sortKey: "compositeGoldPerPoint01Pct"
  }
])

interface BuyPriceBadge {
  key: string
  label: string
  tone: string
  tooltip: string
}

function buyPriceBadges(row: Record<string, any>): BuyPriceBadge[] {
  const slots = Array.isArray(row?.costInsights?.priceMethodSlots) ? row.costInsights.priceMethodSlots : []
  if (!slots.length) {
    return []
  }
  const manualSlots = slots.filter((slot: Record<string, any>) => String(slot?.method || "") === "manual")
  const manualCount = manualSlots.length
  const manualTotal = manualSlots.reduce(
    (sum: number, slot: Record<string, any>) => sum + Math.max(0, Number(slot?.price || 0)),
    0
  )
  const slotNamesByMethod: Record<string, string[]> = {}
  for (const slot of slots) {
    const method = String(slot?.method || "")
    if (!method) {
      continue
    }
    const entry = `${itemName(String(slot?.itemHrid || ""))} +${Number(slot?.enhancementLevel || 0)}`
    if (!slotNamesByMethod[method]) {
      slotNamesByMethod[method] = []
    }
    slotNamesByMethod[method].push(entry)
  }
  const seen = new Set<string>()
  const badges: BuyPriceBadge[] = []
  for (const slot of slots) {
    const method = String(slot?.method || "")
    if (!method || seen.has(method)) {
      continue
    }
    seen.add(method)
    const names = (slotNamesByMethod[method] || []).join(", ")
    if (method === QUEUE_PRICE_METHOD_MANUAL) {
      badges.push({
        key: method,
        label: t("手动"),
        tone: "is-warning",
        tooltip: t("有 {0} 个装备价格为手动输入（合计 {1}），未经市场数据验证。", [
          manualCount,
          formatCompactCurrency(manualTotal)
        ])
      })
    } else if (method === QUEUE_PRICE_METHOD_MIRROR) {
      badges.push({
        key: method,
        label: t("镜子"),
        tone: "is-brass",
        tooltip: t("{0}：镜子方案总成本（含基准件，按出售价值计入）", [names])
      })
    } else if (method === QUEUE_PRICE_METHOD_RIGHT1) {
      badges.push({
        key: method,
        label: t("右一价"),
        tone: "is-info",
        tooltip: t("{0}：右一价（收购价）", [names])
      })
    } else if (method === QUEUE_PRICE_METHOD_LEFT1) {
      badges.push({
        key: method,
        label: t("左一价"),
        tone: "is-good",
        tooltip: t("{0}：左一价（买入参考价）", [names])
      })
    }
  }
  return badges
}

function rankBadgeTone(rank: number) {
  if (rank === 1) {
    return "is-rank-1"
  }
  if (rank === 2) {
    return "is-rank-2"
  }
  if (rank === 3) {
    return "is-rank-3"
  }
  return ""
}

const displayRows = computed(() =>
  sortedRankingRows.value.map((row, index) => {
    const rank = Math.max(0, Math.floor(Number(row?.rank || index + 1)))
    const summary = variantSummaryLines(row)
    const cells: Record<string, string> = {
      rounds: `${Math.max(0, Math.floor(Number(row?.rounds || 0)))}/${queueRoundCount.value}`,
      finalScore: formatNumber(row?.finalScore),
      performanceScore: formatNumber(row?.performanceScore),
      stabilityScore: formatNumber(row?.stabilityScore),
      costScore: formatNumber(row?.costScore),
      dailyNoRngProfitPerDay: formatCompactCurrency(row?.dailyNoRngProfitPerDay),
      killsPerHour: `${formatNumber(row?.killsPerHour)} (${formatSignedNumber(row?.deltaKillsPerHour)})`,
      deltaProfitPerHour: formatCompactCurrency(row?.deltaProfitPerHour),
      deltaProfitPct: formatSignedPercent(row?.deltaProfitPct),
      deltaDpsPct: formatSignedPercent(row?.deltaDpsPct),
      deltaXpPct: formatSignedPercent(row?.deltaXpPct),
      deltaKillsPct: formatSignedPercent(row?.deltaKillsPct),
      equipmentSaleValue: formatCompactCurrency(row?.costInsights?.equipmentSaleValue),
      equipmentBuyPrice: formatCompactCurrency(row?.costInsights?.equipmentBuyPrice),
      equipmentNetCost: formatCompactCurrency(row?.costInsights?.equipmentNetCost),
      upgradeCost: formatCompactCurrency(row?.costInsights?.totalUpgradeCost),
      purchaseDays: formatPurchaseDuration(row?.costInsights?.purchaseDays),
      goldPerPoint01PctAvg: formatCostPerPoint01Pct(row?.costInsights?.goldPerPoint01PctAvg),
      compositeGoldPerPoint01Pct: formatCostPerPoint01Pct(row?.costInsights?.compositeGoldPerPoint01Pct)
    }
    return {
      key: String(row?.id || index) + "-" + index,
      raw: row,
      rank,
      rankTone: rankBadgeTone(rank),
      variantMain: summary.main,
      variantMore: summary.more,
      cells,
      buyBadges: buyPriceBadges(row)
    }
  })
)

function cellClass(row: { raw: Record<string, any> }, columnKey: string) {
  const value = row.raw?.[columnKey]
  if (
    columnKey === "deltaProfitPerHour" ||
    columnKey === "deltaProfitPct" ||
    columnKey === "deltaDpsPct" ||
    columnKey === "deltaXpPct" ||
    columnKey === "deltaKillsPct"
  ) {
    return deltaTone(value)
  }
  if (columnKey === "killsPerHour") {
    return deltaTone(row.raw?.deltaKillsPerHour)
  }
  return ""
}

/* ------------------------------ 每轮原始数据 ------------------------------ */

const rawOpen = ref(false)

const rawColumns = computed<RankingColumn[]>(() => [
  { key: "variant", label: t("变体"), width: "220px" },
  { key: "round", label: t("轮次"), align: "center" },
  { key: "dps", label: "DPS", align: "num" },
  { key: "deltaDpsPct", label: t("DPS变化%"), align: "num" },
  { key: "dailyNoRngProfit", label: t("每日期望利润"), align: "num" },
  { key: "deltaProfitPct", label: t("利润变化%"), align: "num" },
  { key: "xpPerHour", label: t("经验/小时"), align: "num" },
  { key: "deltaXpPct", label: t("经验变化%"), align: "num" },
  { key: "killsPerHour", label: t("击杀/小时"), align: "num" },
  { key: "deltaKillsPct", label: t("击杀变化%"), align: "num" }
])

const rawDisplayRows = computed(() =>
  rawRows.value.map((row, index) => {
    const summary = variantSummaryLines(row)
    const metrics = row?.metrics || {}
    const deltas = row?.deltas || {}
    return {
      key: `${String(row?.id || index)}-${String(row?.round || 0)}-${index}`,
      variantMain: summary.main,
      variantMore: summary.more,
      cells: {
        round: String(Math.max(0, Math.floor(Number(row?.round || 0)))),
        dps: formatNumber(metrics.dps),
        deltaDpsPct: formatSignedPercent(deltas?.dps?.pct),
        dailyNoRngProfit: formatCompactCurrency(metrics.dailyNoRngProfit),
        deltaProfitPct: formatSignedPercent(deltas?.dailyNoRngProfit?.pct),
        xpPerHour: formatCompactCurrency(metrics.xpPerHour),
        deltaXpPct: formatSignedPercent(deltas?.xpPerHour?.pct),
        killsPerHour: formatNumber(metrics.killsPerHour),
        deltaKillsPct: formatSignedPercent(deltas?.killsPerHour?.pct)
      } as Record<string, string>,
      deltaClasses: {
        deltaDpsPct: deltaTone(deltas?.dps?.pct),
        deltaProfitPct: deltaTone(deltas?.dailyNoRngProfit?.pct),
        deltaXpPct: deltaTone(deltas?.xpPerHour?.pct),
        deltaKillsPct: deltaTone(deltas?.killsPerHour?.pct)
      } as Record<string, string>
    }
  })
)

/* ------------------------------ Excel 导出 ------------------------------ */

const exporting = ref(false)
const exportError = ref("")

function toFiniteForExport(value: unknown, digits: number | null = null) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) {
    return null
  }
  if (digits == null) {
    return numeric
  }
  return Number(numeric.toFixed(digits))
}

function deltaExportColor(value: unknown) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric === 0) {
    return null
  }
  return numeric > 0 ? "FF10B981" : "FFF43F5E"
}

function priceMethodTextOf(row: Record<string, any>) {
  const baselineSnapshot = queueState.value?.baseline?.snapshot ?? null
  const items: Record<string, any>[] = Array.isArray(queueState.value?.items) ? queueState.value.items : []
  const queueItem = items.find((item) => String(item?.id || "") === String(row?.id || ""))
  if (!queueItem) {
    return ""
  }
  const allSelections: Record<string, any>[] = Array.isArray(queueItem?.priceSelections) ? queueItem.priceSelections : []
  if (!allSelections.length) {
    return ""
  }
  const changedKeys = buildChangedEquipmentKeys(queueItem, baselineSnapshot) as Set<string>
  const selections =
    changedKeys && changedKeys.size > 0
      ? allSelections.filter((selection) =>
          changedKeys.has(buildSelectionKey(selection.itemHrid, selection.enhancementLevel) as string)
        )
      : allSelections
  return selections
    .map((selection) => {
      const method = String(selection?.method || QUEUE_PRICE_METHOD_LEFT1)
      const label =
        method === QUEUE_PRICE_METHOD_MANUAL
          ? t("手动")
          : method === QUEUE_PRICE_METHOD_MIRROR
            ? t("镜子")
            : method === QUEUE_PRICE_METHOD_RIGHT1
              ? t("右一价")
              : t("左一价")
      return `${itemName(String(selection?.itemHrid || ""))}+${Number(selection?.enhancementLevel || 0)}${priceMethodColon.value}${label}`
    })
    .join(priceMethodJoin.value)
}

function formatBuyPriceForExport(row: Record<string, any>) {
  const base = formatCompactCurrency(row?.costInsights?.equipmentBuyPrice)
  if (base === "-") {
    return base
  }
  const badges = buyPriceBadges(row)
  if (!badges.length) {
    return base
  }
  return `${base} [${badges.map((badge) => badge.label).join(", ")}]`
}

async function exportExcel() {
  if (exporting.value) {
    return
  }
  const rows = sortedRankingRows.value.slice()
  if (!rows.length) {
    return
  }
  exporting.value = true
  exportError.value = ""
  try {
    const { Workbook } = await import("exceljs")
    const workbook = new Workbook()
    workbook.creator = "XIANGR"
    workbook.created = new Date()

    const worksheet = workbook.addWorksheet("Ranking", {
      views: [{ state: "frozen", ySplit: 1 }]
    })
    worksheet.columns = [
      { header: t("排名"), key: "rank", width: 8 },
      { header: t("变体"), key: "variant", width: 56 },
      { header: t("模拟次数"), key: "simCount", width: 12 },
      { header: t("综合分"), key: "finalScore", width: 12 },
      { header: t("性能分"), key: "performanceScore", width: 16 },
      { header: t("稳定分"), key: "stabilityScore", width: 14 },
      { header: t("成本分"), key: "costScore", width: 14 },
      { header: t("每日期望利润"), key: "dailyNoRngProfitPerDay", width: 18 },
      { header: t("提升后EPH"), key: "killsPerHour", width: 16 },
      { header: t("Δ利润/小时"), key: "deltaProfitPerHour", width: 14 },
      { header: t("利润变化%"), key: "deltaProfitPct", width: 12 },
      { header: t("DPS变化%"), key: "deltaDpsPct", width: 10 },
      { header: t("经验变化%"), key: "deltaXpPct", width: 10 },
      { header: t("击杀变化%"), key: "deltaKillsPct", width: 12 },
      { header: t("换下装备售价"), key: "equipmentSaleValue", width: 18 },
      { header: t("目标装备买入价"), key: "equipmentBuyPrice", width: 18 },
      { header: t("装备净成本"), key: "equipmentNetCost", width: 14 },
      { header: t("升级成本"), key: "upgradeCost", width: 14 },
      { header: t("回本时间"), key: "purchaseDays", width: 14 },
      { header: t("四项全正时每0.01%所需金币"), key: "goldPerPoint01PctAvg", width: 26 },
      { header: t("综合每0.01%所需金币"), key: "compositeGoldPerPoint01Pct", width: 24 },
      { header: t("价格方式"), key: "priceMethod", width: 22 }
    ]

    const bodyRows = rows.map((row) => ({
      rank: toFiniteForExport(row?.rank, 0),
      variant: variantSummaryForExport(row),
      simCount: `${Math.max(0, Math.floor(Number(row?.rounds || 0)))}/${queueRoundCount.value}`,
      finalScore: toFiniteForExport(row?.finalScore, 2),
      performanceScore: toFiniteForExport(row?.performanceScore, 2),
      stabilityScore: toFiniteForExport(row?.stabilityScore, 2),
      costScore: toFiniteForExport(row?.costScore, 2),
      dailyNoRngProfitPerDay: formatCompactCurrency(row?.dailyNoRngProfitPerDay),
      killsPerHour: `${formatNumber(row?.killsPerHour)} (${formatSignedNumber(row?.deltaKillsPerHour)})`,
      deltaProfitPerHour: formatCompactCurrency(row?.deltaProfitPerHour),
      deltaProfitPct: toFiniteForExport(row?.deltaProfitPct, 2),
      deltaDpsPct: toFiniteForExport(row?.deltaDpsPct, 2),
      deltaXpPct: toFiniteForExport(row?.deltaXpPct, 2),
      deltaKillsPct: toFiniteForExport(row?.deltaKillsPct, 2),
      equipmentSaleValue: formatCompactCurrency(row?.costInsights?.equipmentSaleValue),
      equipmentBuyPrice: formatBuyPriceForExport(row),
      equipmentNetCost: formatCompactCurrency(row?.costInsights?.equipmentNetCost),
      upgradeCost: formatCompactCurrency(row?.costInsights?.totalUpgradeCost),
      purchaseDays: formatPurchaseDuration(row?.costInsights?.purchaseDays),
      goldPerPoint01PctAvg: formatCostPerPoint01Pct(row?.costInsights?.goldPerPoint01PctAvg),
      compositeGoldPerPoint01Pct: formatCostPerPoint01Pct(row?.costInsights?.compositeGoldPerPoint01Pct),
      priceMethod: priceMethodTextOf(row)
    }))
    worksheet.addRows(bodyRows)

    const headerRow = worksheet.getRow(1)
    headerRow.height = 24
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 }
    headerRow.alignment = { horizontal: "center", vertical: "middle", wrapText: true }
    headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF334155" } }

    const thinBorder = {
      top: { style: "thin", color: { argb: "FF334155" } },
      left: { style: "thin", color: { argb: "FF334155" } },
      bottom: { style: "thin", color: { argb: "FF334155" } },
      right: { style: "thin", color: { argb: "FF334155" } }
    }
    worksheet.eachRow({ includeEmpty: false }, (excelRow: any, rowNumber: number) => {
      excelRow.eachCell({ includeEmpty: true }, (cell: any) => {
        cell.border = thinBorder
      })
      if (rowNumber > 1 && rowNumber % 2 === 0) {
        excelRow.eachCell({ includeEmpty: true }, (cell: any) => {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } }
        })
      }
    })

    const centerKeys = ["rank", "simCount", "purchaseDays"]
    const rightKeys = [
      "finalScore",
      "performanceScore",
      "stabilityScore",
      "costScore",
      "dailyNoRngProfitPerDay",
      "killsPerHour",
      "deltaProfitPerHour",
      "deltaProfitPct",
      "deltaDpsPct",
      "deltaXpPct",
      "deltaKillsPct",
      "equipmentSaleValue",
      "equipmentBuyPrice",
      "equipmentNetCost",
      "upgradeCost",
      "goldPerPoint01PctAvg",
      "compositeGoldPerPoint01Pct"
    ]
    for (const key of centerKeys) {
      worksheet.getColumn(key).alignment = { horizontal: "center", vertical: "middle" }
    }
    worksheet.getColumn("variant").alignment = { horizontal: "left", vertical: "middle", wrapText: true }
    for (const key of rightKeys) {
      worksheet.getColumn(key).alignment = { horizontal: "right", vertical: "middle" }
    }

    const percentKeys = ["deltaProfitPct", "deltaDpsPct", "deltaXpPct", "deltaKillsPct"]
    for (let rowIndex = 2; rowIndex <= worksheet.rowCount; rowIndex += 1) {
      const sourceRow = rows[rowIndex - 2] || {}
      const excelRow = worksheet.getRow(rowIndex)
      for (const key of percentKeys) {
        const cell = excelRow.getCell(key)
        if (Number.isFinite(Number(cell.value))) {
          cell.numFmt = '0.00"%"'
        }
      }
      const deltaColorByKey: Record<string, string | null> = {
        deltaProfitPerHour: deltaExportColor(sourceRow?.deltaProfitPerHour),
        deltaProfitPct: deltaExportColor(sourceRow?.deltaProfitPct),
        deltaDpsPct: deltaExportColor(sourceRow?.deltaDpsPct),
        deltaXpPct: deltaExportColor(sourceRow?.deltaXpPct),
        deltaKillsPct: deltaExportColor(sourceRow?.deltaKillsPct)
      }
      for (const [key, color] of Object.entries(deltaColorByKey)) {
        if (!color) {
          continue
        }
        const cell = excelRow.getCell(key)
        cell.font = { ...(cell.font || {}), color: { argb: color } }
      }
    }

    const buffer = await workbook.xlsx.writeBuffer()
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `xiangr-multi-ranking-${Date.now()}.xlsx`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  } catch (error) {
    console.error("[multi-results] excel export failed", error)
    exportError.value = t("导出 Excel 失败，请重试。")
  } finally {
    exporting.value = false
  }
}

function goQueue() {
  navigateTool("queue")
}
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <div class="title-row">
          <h1 class="tool-title">
            {{ t("多轮结果") }}
          </h1>
          <HelpTip class="title-help" :text="t('#多轮结果说明')" />
        </div>
      </div>
      <div class="tool-head-actions">
        <button type="button" class="tool-btn is-ghost" @click="goQueue">
          {{ t("前往队列") }}
        </button>
        <button
          type="button"
          class="tool-btn is-primary"
          :disabled="!displayRows.length || exporting"
          @click="exportExcel"
        >
          {{ exporting ? t("导出中…") : t("导出 Excel") }}
        </button>
      </div>
    </header>

    <!-- 汇总 + 评分模型 + 基准摘要 -->
    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("多轮模拟汇总") }}
        </h2>
        <div class="head-actions">
          <span v-if="partyMemberText" class="tool-tag">{{ t("冻结队伍：{0}", [partyMemberText]) }}</span>
        </div>
      </div>
      <div class="kpi-grid">
        <div class="kpi">
          <span class="kpi-label">{{ t("轮次") }}</span>
          <strong class="kpi-value">{{ queueRoundCount }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("队列列表") }}</span>
          <strong class="kpi-value">{{ queueState.items?.length ?? 0 }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("模拟次数") }}</span>
          <strong class="kpi-value">{{ completedSimCountText }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("上次运行") }}</span>
          <strong class="kpi-value is-text">{{ lastRunText }}</strong>
        </div>
      </div>

      <p v-if="partyWarningText" class="calc-error">
        {{ partyWarningText }}
      </p>

      <div class="summary-cols">
        <div class="summary-block">
          <span class="section-label">{{ t("评分模型") }}</span>
          <p class="model-line">
            <span class="model-key">{{ t("分项权重") }}</span>
            <span class="model-value">{{ weightText }}</span>
          </p>
          <p class="model-line">
            <span class="model-key">{{ t("性能子权重") }}</span>
            <span class="model-value">{{ subweightText }}</span>
          </p>
          <p class="model-line">
            <span class="model-key">{{ t("稳健聚合") }}</span>
            <span class="model-value">{{ medianBlendTextValue }}</span>
          </p>
          <p class="model-line">
            <span class="model-key">{{ t("成本评分口径") }}</span>
            <span class="model-value">{{ costScoreModeLabel }}</span>
          </p>
        </div>

        <div class="summary-block">
          <span class="section-label">{{ t("基准") }}</span>
          <template v-if="baselineRows.length">
            <div class="baseline-grid">
              <div v-for="row in baselineRows" :key="row.key" class="baseline-item">
                <span class="baseline-key">{{ row.label }}</span>
                <span class="baseline-value">{{ row.value }}</span>
              </div>
            </div>
            <p class="tool-hint">
              {{ t("多轮稳健聚合：模拟器按当前轮次运行多次，并用去极值后的均值与中位数融合。") }}
            </p>
          </template>
          <p v-else class="tool-hint">
            {{ t("尚未设置基准，请先在「队列」页运行基准模拟。") }}
          </p>
        </div>
      </div>

      <p v-if="exportError" class="calc-error">
        {{ exportError }}
      </p>
    </section>

    <!-- 无数据：运行中占位 / 空提示 -->
    <section v-if="!hasData" class="tool-card">
      <template v-if="isQueueRunning">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("多轮排行正在准备中") }}
          </h2>
          <span class="tool-tag">{{ t("运行中") }}</span>
        </div>
        <p class="tool-hint">
          {{ t("队列产生首批有效样本后，排行表和原始轮次数据会显示在这里。") }}
        </p>
        <div class="progress">
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${progressPercent}%` }" />
          </div>
          <span class="progress-text">{{ progressPercent }}%</span>
        </div>
        <p class="run-meta">
          {{ t("模拟次数") }}：{{ completedSimCountText }} · {{ t("上次运行") }}：{{ lastRunText }}
        </p>
      </template>
      <template v-else>
        <p class="tool-hint">
          {{ t("尚无多轮模拟结果。请先在「队列」页设置基准并运行队列。") }}
        </p>
      </template>
    </section>

    <!-- 评分排名 -->
    <section v-if="displayRows.length" class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("评分排名") }}
        </h2>
        <div class="head-actions">
          <span class="tool-tag">{{ t("条目：{0}", [displayRows.length]) }}</span>
          <button type="button" class="tool-btn is-primary" :disabled="exporting" @click="exportExcel">
            {{ exporting ? t("导出中…") : t("导出 Excel") }}
          </button>
        </div>
      </div>
      <div class="table-scroll">
        <table class="rank-table is-ranking">
          <thead>
            <tr>
              <th
                v-for="col in rankingColumns"
                :key="col.key"
                :class="[
                  col.align === 'num' ? 'is-num' : '',
                  col.align === 'center' ? 'is-center' : '',
                  col.key === 'rank' ? 'is-sticky-rank' : '',
                  col.key === 'variant' ? 'is-sticky-variant' : ''
                ]"
                :style="col.width ? { minWidth: col.width } : undefined"
              >
                <button
                  v-if="col.sortKey"
                  type="button"
                  class="sort-btn"
                  :class="{ 'is-active': rankingSort.key === col.sortKey }"
                  @click="toggleSort(col.sortKey)"
                >
                  {{ col.label }}
                  <span class="sort-arrow">{{ sortIndicator(col.sortKey) }}</span>
                </button>
                <template v-else>{{ col.label }}</template>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in displayRows" :key="row.key">
              <td
                v-for="col in rankingColumns"
                :key="col.key"
                :class="[
                  'cell',
                  col.align === 'num' ? 'is-num mono' : '',
                  col.align === 'center' ? 'is-center' : '',
                  col.key === 'rank' ? 'is-sticky-rank' : '',
                  col.key === 'variant' ? 'is-sticky-variant' : '',
                  cellClass(row, col.key)
                ]"
              >
                <template v-if="col.key === 'rank'">
                  <span class="rank-badge" :class="row.rankTone">#{{ row.rank }}</span>
                </template>
                <template v-else-if="col.key === 'variant'">
                  <span class="variant-text">{{ row.variantMain }}</span>
                  <span v-if="row.variantMore > 0" class="variant-more">+{{ row.variantMore }}</span>
                </template>
                <template v-else-if="col.key === 'equipmentBuyPrice'">
                  <span>{{ row.cells.equipmentBuyPrice }}</span>
                  <span
                    v-for="badge in row.buyBadges"
                    :key="badge.key"
                    class="price-badge"
                    :class="badge.tone"
                    :title="badge.tooltip"
                  >{{ badge.label }}</span>
                </template>
                <template v-else>{{ row.cells[col.key] }}</template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- 每轮原始数据 -->
    <section v-if="rawDisplayRows.length" class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("每轮原始数据") }}
        </h2>
        <button type="button" class="tool-btn is-ghost is-sm" @click="rawOpen = !rawOpen">
          {{ rawOpen ? t("收起") : t("展开") }} ({{ rawDisplayRows.length }})
        </button>
      </div>
      <div v-if="rawOpen" class="table-scroll">
        <table class="rank-table is-raw">
          <thead>
            <tr>
              <th
                v-for="col in rawColumns"
                :key="col.key"
                :class="[col.align === 'num' ? 'is-num' : '', col.align === 'center' ? 'is-center' : '']"
              >
                {{ col.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rawDisplayRows" :key="row.key">
              <td v-for="col in rawColumns" :key="col.key" :class="[
                'cell',
                col.align === 'num' ? 'is-num mono' : '',
                col.align === 'center' ? 'is-center' : '',
                row.deltaClasses[col.key] || ''
              ]">
                <template v-if="col.key === 'variant'">
                  <span class="variant-text">{{ row.variantMain }}</span>
                  <span v-if="row.variantMore > 0" class="variant-more">+{{ row.variantMore }}</span>
                </template>
                <template v-else>{{ row.cells[col.key] }}</template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* 全页统一正文与标题字体，数值才用等宽字体（与站内其它页面一致） */
.tool-page {
  font-family: var(--font-ui);
}

.tool-title,
.tool-card-title {
  font-family: var(--font-display);
}

.title-row {
  display: inline-flex;
  align-items: flex-start;
  gap: 4px;
}

.title-help {
  margin-top: 4px;
  margin-left: 6px;
}

.tool-head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.tool-hint,
.calc-error {
  margin: 8px 0 0;
  font-size: 12.5px;
  line-height: 1.5;
}

.tool-hint {
  color: var(--text-3);
}

.calc-error {
  color: var(--tool-down, #d9534f);
  word-break: break-word;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 10px;
  margin: 12px 0 0;
}

.kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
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
  font-variant-numeric: tabular-nums;
  color: var(--text);
  word-break: break-word;
}

.kpi-value.is-text {
  font-size: 13px;
  font-weight: 500;
}

.summary-cols {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.summary-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--surface-1);
  min-width: 0;
}

.section-label {
  font-size: 11.5px;
  letter-spacing: 0.06em;
  color: var(--text-3);
}

.model-line {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
}

.model-key {
  color: var(--text-3);
}

.model-value {
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}

.baseline-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 6px 14px;
}

.baseline-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  font-size: 12.5px;
  line-height: 1.5;
}

.baseline-key {
  color: var(--text-3);
  white-space: nowrap;
}

.baseline-value {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  color: var(--text);
  text-align: right;
  word-break: break-word;
}

.progress {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.progress-track {
  flex: 1;
  height: 6px;
  border-radius: 999px;
  background: var(--line);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--brass);
  transition: width 0.25s ease;
}

.progress-text {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
}

.run-meta {
  margin: 8px 0 0;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--text-3);
}

.table-scroll {
  margin-top: 12px;
  overflow-x: auto;
}

.rank-table {
  width: max-content;
  min-width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 12.5px;
  line-height: 1.5;
}

.rank-table th {
  position: sticky;
  top: 0;
  padding: 7px 8px;
  border-bottom: 1px solid var(--line);
  background: var(--surface-1);
  font-family: var(--font-ui);
  font-size: 11.5px;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-align: left;
  white-space: nowrap;
  color: var(--text-3);
}

.rank-table th.is-num,
.rank-table td.is-num {
  text-align: right;
}

.rank-table th.is-center,
.rank-table td.is-center {
  text-align: center;
}

.rank-table td.cell {
  padding: 7px 8px;
  border-bottom: 1px solid var(--line);
  color: var(--text-2);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.rank-table td.cell.is-sticky-variant {
  white-space: normal;
  min-width: 220px;
  max-width: 340px;
  color: var(--text);
}

.is-sticky-rank {
  position: sticky;
  left: 0;
  z-index: 2;
  width: 64px;
  background: var(--surface-1);
}

.is-sticky-variant {
  position: sticky;
  left: 64px;
  z-index: 1;
  background: var(--surface-1);
  box-shadow: inset -1px 0 0 var(--line);
}

.sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  cursor: pointer;
  white-space: nowrap;
}

.sort-btn:hover,
.sort-btn.is-active {
  color: var(--brass);
}

.sort-arrow {
  font-family: var(--font-mono);
  font-size: 10px;
  opacity: 0.7;
}

.rank-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  padding: 1px 8px;
  border: 1px solid var(--line);
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
}

.rank-badge.is-rank-1 {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
  background: color-mix(in srgb, var(--brass) 14%, transparent);
  color: var(--brass);
}

.rank-badge.is-rank-2 {
  border-color: var(--line);
  background: color-mix(in srgb, var(--text-3) 10%, transparent);
}

.rank-badge.is-rank-3 {
  border-color: color-mix(in srgb, var(--brass) 30%, transparent);
  background: color-mix(in srgb, var(--brass) 7%, transparent);
  color: var(--text-2);
}

.variant-text {
  display: block;
  white-space: normal;
  word-break: break-word;
  color: var(--text);
}

.variant-more {
  display: inline-block;
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--text-3);
}

.mono {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.is-positive {
  color: var(--brass) !important;
}

.is-negative {
  color: var(--tool-down, #d9534f) !important;
}

.price-badge {
  display: inline-block;
  margin-left: 4px;
  padding: 0 5px;
  border: 1px solid var(--line);
  border-radius: 4px;
  font-size: 10.5px;
  line-height: 1.5;
  cursor: help;
}

.price-badge.is-warning {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
  color: var(--brass);
}

.price-badge.is-brass {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
  color: var(--brass);
}

.price-badge.is-info {
  border-color: color-mix(in srgb, var(--text-3) 55%, transparent);
  color: var(--text-2);
}

.price-badge.is-good {
  border-color: color-mix(in srgb, var(--text-3) 55%, transparent);
  color: var(--text-3);
}

@media (max-width: 900px) {
  .summary-cols {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

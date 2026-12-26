<script lang="ts" setup>
import { useGameStore } from "@/tools/stores/game"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import ToolModal from "@/tools/components/ToolModal.vue"
import * as Format from "@/tools/utils/format"
import { useTrans } from "@/locales"
import {
  constrainEditedQueuePerformanceWeights,
  getQueueStore,
  normalizeBaselineSaleSide,
  QUEUE_MULTI_ROUND_MAX_ROUNDS,
  QUEUE_MULTI_ROUND_MIN_ROUNDS,
  resolveQueuePerformanceSubweights
} from "@/tools/vendor/queueBridge"

type SettingsTab = "queue" | "prices" | "equipment"

const t = useTrans()
const gameStore = useGameStore()
const store = getQueueStore()

const activeTab = ref<SettingsTab>("queue")
const message = ref<{ type: "ok" | "error", text: string }>({ type: "ok", text: "" })

function setMessage(type: "ok" | "error", text: string) {
  message.value = { type, text }
}

/* ------------------------------ 队列配置 ------------------------------ */

const queueState = computed<Record<string, any>>(() => store.activeQueueState || {})
const queueSettings = computed<Record<string, any>>(() => queueState.value?.settings || {})
const queueRuntime = computed<Record<string, any>>(() => store.queueRuntime || {})

const activePlayerName = computed(() => String(store.activePlayer?.name || `${t("角色")} ${store.activePlayerId}`))

const partyStatus = computed<Record<string, any>>(
  () => store.activeQueuePartyStatus || { hasMismatch: false, messageKey: "", memberNames: [] }
)

const partyMemberText = computed(() => {
  const names = Array.isArray(partyStatus.value?.memberNames) ? partyStatus.value.memberNames : []
  return names.join(" / ")
})

const partyWarningText = computed(() =>
  partyStatus.value?.hasMismatch ? t("队伍成员或队友配置已变化，请重新点击「设为基准」后再加入或运行队列。") : ""
)

const hardMaxWorkers = computed(() => {
  const parsed = Number(store.queueParallelWorkerHardMax)
  return Number.isFinite(parsed) ? parsed : 64
})

const recommendedWorkers = computed(() => {
  const parsed = Number(store.queueParallelWorkerRecommended)
  return Number.isFinite(parsed) ? parsed : 4
})

const detectedCores = computed<number | null>(() => {
  const parsed = Number(store.detectedHardwareCoreCount)
  return Number.isFinite(parsed) ? Math.floor(parsed) : null
})

const workerHintText = computed(() => {
  if (detectedCores.value != null) {
    return t("当前核心数：{0}，推荐配置：{1}（按机型自动推荐）", [
      detectedCores.value,
      recommendedWorkers.value
    ])
  }
  return t("无法检测核心数，推荐配置：{0}", [recommendedWorkers.value])
})

const queueSettingsStatus = ref<{ tone: "" | "ok" | "error", text: string }>({ tone: "", text: "" })

const queueRuntimeDraft = reactive({
  performancePct: 40,
  stabilityPct: 20,
  costPct: 40,
  costScoreGoldPerPointMode: "strict" as "strict" | "composite",
  parallelWorkerLimit: 4
})

const queueRunDraft = reactive({
  rounds: 30,
  medianBlend: 0.5,
  weightProfit: 0.5,
  weightXp: 0.3,
  executionMode: "parallel" as "parallel" | "serial",
  baselineSaleSide: "bid" as "bid" | "ask"
})

const queueRunRoundPreset = ref("30")

function normalizeCostScoreMode(value: unknown) {
  return value === "composite" ? "composite" : "strict"
}

function formatWeightPercent(weight: unknown) {
  return Number((Number(weight || 0) * 100).toFixed(2))
}

function syncQueueRuntimeDraft(nextSettings: Record<string, any> = queueRuntime.value) {
  const finalWeights = nextSettings?.finalWeights || {}
  queueRuntimeDraft.performancePct = formatWeightPercent(finalWeights.performance)
  queueRuntimeDraft.stabilityPct = formatWeightPercent(finalWeights.stability)
  queueRuntimeDraft.costPct = formatWeightPercent(finalWeights.cost)
  queueRuntimeDraft.costScoreGoldPerPointMode = normalizeCostScoreMode(nextSettings?.costScoreGoldPerPointMode)
  const normalizedLimit = Number(nextSettings?.parallelWorkerLimit || recommendedWorkers.value)
  queueRuntimeDraft.parallelWorkerLimit = Math.min(
    hardMaxWorkers.value,
    Math.max(1, Math.floor(normalizedLimit))
  )
}

function syncQueueRunDraft(nextSettings: Record<string, any> = queueSettings.value) {
  const source = nextSettings || {}
  queueRunDraft.rounds = Number(source.rounds ?? 30)
  queueRunDraft.medianBlend = Number(source.medianBlend ?? 0.5)
  queueRunDraft.weightProfit = Number(source.weightProfit ?? 0.5)
  queueRunDraft.weightXp = Number(source.weightXp ?? 0.3)
  queueRunDraft.executionMode = String(source.executionMode || "parallel") === "serial" ? "serial" : "parallel"
  queueRunDraft.baselineSaleSide = normalizeBaselineSaleSide(source.baselineSaleSide) === "ask" ? "ask" : "bid"
  queueRunRoundPreset.value = ["20", "30", "50", "100", "200"].includes(String(queueRunDraft.rounds))
    ? String(queueRunDraft.rounds)
    : "custom"
}

watch(
  queueRuntime,
  (nextSettings) => {
    syncQueueRuntimeDraft(nextSettings)
  },
  { immediate: true, deep: true }
)

watch(
  queueSettings,
  (nextSettings) => {
    syncQueueRunDraft(nextSettings)
  },
  { immediate: true, deep: true }
)

const weightProfitMax = computed(() => Number(Math.max(0, 1 - Number(queueRunDraft.weightXp || 0)).toFixed(1)))
const weightXpMax = computed(() => Number(Math.max(0, 1 - Number(queueRunDraft.weightProfit || 0)).toFixed(1)))

const performanceBreakdownText = computed(() => {
  const weights = resolveQueuePerformanceSubweights(queueRunDraft) as Record<string, any>
  return t("收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%", [
    formatWeightPercent(weights.weightProfit),
    formatWeightPercent(weights.weightXp),
    formatWeightPercent(weights.weightDps),
    formatWeightPercent(weights.weightKills)
  ])
})

const medianBlendBreakdownText = computed(() => {
  const medianWeight = Number((Math.max(0, Math.min(1, Number(queueRunDraft.medianBlend || 0))) * 100).toFixed(0))
  return t("稳健平均 {0}% + 中位数 {1}%", [Math.max(0, 100 - medianWeight), medianWeight])
})

const costScoreModeOptions = computed(() => [
  { value: "strict", label: t("严格成本") },
  { value: "composite", label: t("综合成本") }
])

const executionOptions = computed(() => [
  { value: "parallel", label: t("并行") },
  { value: "serial", label: t("串行") }
])

const saleSideOptions = computed(() => [
  { value: "bid", label: t("右一价（Bid，卖出）") },
  { value: "ask", label: t("左一价（Ask，买入）") }
])

const roundPresetOptions = computed(() => [
  { value: "20", label: "20" },
  { value: "30", label: "30" },
  { value: "50", label: "50" },
  { value: "100", label: "100" },
  { value: "200", label: "200" },
  { value: "custom", label: t("自定义") }
])

const roundPresetValue = computed({
  get: () => queueRunRoundPreset.value,
  set: (value: string) => {
    queueRunRoundPreset.value = String(value || "30")
    if (queueRunRoundPreset.value !== "custom") {
      queueRunDraft.rounds = Number(queueRunRoundPreset.value || 30)
      applyQueueRunSettings()
    }
  }
})

function applyQueueRunSettings() {
  const normalized = store.updateActiveQueueSettings({
    rounds: queueRunDraft.rounds,
    medianBlend: queueRunDraft.medianBlend,
    weightProfit: queueRunDraft.weightProfit,
    weightXp: queueRunDraft.weightXp,
    executionMode: queueRunDraft.executionMode,
    baselineSaleSide: queueRunDraft.baselineSaleSide
  })
  syncQueueRunDraft(normalized || {})
}

function applyQueueRunWeightInput(changedKey: "weightProfit" | "weightXp") {
  const constrained = constrainEditedQueuePerformanceWeights(queueRunDraft, changedKey) as Record<string, any>
  queueRunDraft.weightProfit = Number(constrained.weightProfit)
  queueRunDraft.weightXp = Number(constrained.weightXp)
  applyQueueRunSettings()
}

const RUNTIME_ERROR_TEXT: Record<string, string> = {
  "common:settingsPage.queueSaveErrorInvalidWeight": "权重无效：每项需在 0 到 100 之间。",
  "common:settingsPage.queueSaveErrorWeightSum": "权重总和必须等于 100%。",
  "common:settingsPage.queueSaveErrorCostScoreGoldMetric": "成本分口径无效，请重新选择。",
  "common:settingsPage.queueSaveErrorParallelLimit": "并行线程上限无效：请输入 {0} 到 {1} 的整数。",
  "common:settingsPage.queueSaveErrorParallelLimitByCore": "并行线程上限不能超过当前核心数 {0}。",
  "common:settingsPage.queueSaveErrorStorage": "保存队列设置失败，请检查浏览器存储权限。",
  "common:settingsPage.queueSaveErrorUnsupportedTriggerChange":
    "当前队列包含触发条件变更，装备预设暂不支持保存这类队列项。",
  "common:queue.errorBusy": "已有其他模拟正在运行。",
  "common:queue.errorBaselineRunScopeSingle": "队列基准运行要求运行范围为「单一目标」。",
  "common:queue.errorBaselineNoLabyrinth": "队列基准暂不支持迷宫模式。",
  "common:queue.errorIroncowMode": "铁牛模式下无法运行队列基准，请先切回标准模式。",
  "common:queue.requireImportBeforeBaseline": "请先导入当前玩家角色信息，再设置基准。"
}

function errorTextOf(raw: unknown, options: Record<string, any> = {}) {
  const error = raw as Record<string, any>
  const key = typeof raw === "string" ? raw : String(error?.message || raw || "")
  const text = String(key || "").trim()
  if (!text) {
    return ""
  }
  const mapped = RUNTIME_ERROR_TEXT[text]
  if (mapped) {
    const params: Array<any> = []
    if (options.min != null) {
      params[0] = options.min
      params[1] = options.max
    } else if (options.cores != null) {
      params[0] = options.cores
    }
    return t(mapped, params.length ? params : undefined)
  }
  return text
}

function saveQueueRuntimeSettings() {
  const result = store.saveQueueRuntimeSettings({
    performancePct: queueRuntimeDraft.performancePct,
    stabilityPct: queueRuntimeDraft.stabilityPct,
    costPct: queueRuntimeDraft.costPct,
    costScoreGoldPerPointMode: queueRuntimeDraft.costScoreGoldPerPointMode,
    parallelWorkerLimit: queueRuntimeDraft.parallelWorkerLimit
  })
  if (!result?.ok) {
    const text = errorTextOf(result?.messageKey || "common:settingsPage.queueSaveErrorStorage", result?.messageOptions || {})
    queueSettingsStatus.value = { tone: "error", text }
    setMessage("error", text)
    return
  }
  syncQueueRuntimeDraft(result.settings)
  const text = t("队列设置已保存。")
  queueSettingsStatus.value = { tone: "ok", text }
  setMessage("ok", text)
}

function resetQueueSettings() {
  const result = store.resetQueueSettingsToDefaults()
  if (!result?.ok) {
    const text = errorTextOf(result?.messageKey || "common:settingsPage.queueSaveErrorStorage")
    queueSettingsStatus.value = { tone: "error", text }
    setMessage("error", text)
    return
  }
  syncQueueRunDraft(result.queueSettings || {})
  syncQueueRuntimeDraft(result.runtimeSettings || {})
  const text = t("已恢复默认队列设置并保存。")
  queueSettingsStatus.value = { tone: "ok", text }
  setMessage("ok", text)
}

/* ------------------------------ 价格设置 ------------------------------ */

const pricing = computed<Record<string, any>>(() => store.pricing || {})
const priceModalOpen = ref(false)

const pricingDisabled = computed(() =>
  Boolean(
    pricing.value.isLoading ||
      store.runtime?.isRunning ||
      store.isAnyQueueRunning ||
      store.advisor?.runtime?.isRunning ||
      store.advisor?.runtime?.scanInFlight ||
      store.foodOptimizer?.runtime?.isRunning
  )
)

const consumableModeValue = computed({
  get: () => (String(pricing.value.consumableMode || "") === "bid" ? "bid" : "ask"),
  set: (value: string) => {
    store.setConsumablePriceMode?.(value === "bid" ? "bid" : "ask")
  }
})

const dropModeValue = computed({
  get: () => (String(pricing.value.dropMode || "") === "ask" ? "ask" : "bid"),
  set: (value: string) => {
    store.setDropPriceMode?.(value === "ask" ? "ask" : "bid")
  }
})

const priceModeOptions = computed(() => [
  { value: "ask", label: t("卖单价 (Ask)") },
  { value: "bid", label: t("买单价 (Bid)") }
])

const dropModeOptions = computed(() => [
  { value: "bid", label: t("买单价 (Bid)") },
  { value: "ask", label: t("卖单价 (Ask)") }
])

const pricingStatusText = computed(() => {
  if (pricing.value.isLoading) {
    return t("正在加载市场价格…")
  }
  const fetchedAt = Number(pricing.value.lastFetchedAt || 0)
  if (fetchedAt > 0) {
    return t("最近拉取：{0}", [new Date(fetchedAt).toLocaleString()])
  }
  return t("当前使用商店回退价格。")
})

async function fetchMarketPrices() {
  try {
    await store.fetchMarketPrices()
    setMessage("ok", t("市场价格拉取成功。"))
  } catch (error: any) {
    setMessage("error", t("拉取市场价格失败：{0}", [String(error?.message || error)]))
  }
}

function resetPricesToVendor() {
  const ok = store.resetPricesToVendorDefaults()
  if (!ok) {
    return
  }
  setMessage("ok", t("已重置为商店回退价格。"))
}

/* 编辑价格弹窗 */

const priceSearchKeyword = ref("")
const selectedPriceCategory = ref("__all__")
const PRICE_ROWS_STEP = 200
const priceRowLimit = ref(PRICE_ROWS_STEP)

watch(priceSearchKeyword, () => {
  priceRowLimit.value = PRICE_ROWS_STEP
})
watch(selectedPriceCategory, () => {
  priceRowLimit.value = PRICE_ROWS_STEP
})

function hasOwn(target: Record<string, any>, key: string) {
  return Object.prototype.hasOwnProperty.call(target, key)
}

function toFiniteNumber(value: unknown, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function inferNameFromHrid(hrid: unknown) {
  const token = String(hrid || "").split("/").filter(Boolean).pop() || String(hrid || "")
  return token.replace(/_/g, " ")
}

const staticPriceCatalog = computed(() => {
  const data = (gameStore.gameData as Record<string, any>) || {}
  const items = data.itemDetailMap || {}
  const categories = data.itemCategoryDetailMap || {}
  const rows: Array<{ hrid: string, name: string, categoryHrid: string, categoryName: string }> = []
  for (const item of Object.values(items)) {
    const detail = item as Record<string, any>
    const hrid = String(detail?.hrid || "")
    if (!hrid) {
      continue
    }
    const categoryHrid = String(detail?.categoryHrid || "/item_categories/unknown")
    const categoryName = categories?.[categoryHrid]?.name
      ? t(String(categories[categoryHrid].name))
      : t("未知类型")
    const name = detail?.name ? t(String(detail.name)) : inferNameFromHrid(hrid)
    rows.push({ hrid, name, categoryHrid, categoryName })
  }
  return rows
})

const allPriceRows = computed(() => {
  const table = pricing.value.priceTable || {}
  const overrides = pricing.value.overrides || {}
  const rows = staticPriceCatalog.value.map((item) => {
    const entry = table[item.hrid] || {}
    const overrideEntry = overrides[item.hrid] || {}
    return {
      ...item,
      vendor: toFiniteNumber(entry.vendor, 0),
      ask: toFiniteNumber(entry.ask, -1),
      bid: toFiniteNumber(entry.bid, -1),
      askOverridden: hasOwn(overrideEntry, "ask"),
      bidOverridden: hasOwn(overrideEntry, "bid")
    }
  })
  const seen = new Set(staticPriceCatalog.value.map((item) => item.hrid))
  for (const hrid of Object.keys(table)) {
    if (seen.has(hrid)) {
      continue
    }
    const entry = table[hrid] || {}
    const overrideEntry = overrides[hrid] || {}
    rows.push({
      hrid,
      categoryHrid: "/item_categories/unknown",
      categoryName: t("未知类型"),
      name: inferNameFromHrid(hrid),
      vendor: toFiniteNumber(entry.vendor, 0),
      ask: toFiniteNumber(entry.ask, -1),
      bid: toFiniteNumber(entry.bid, -1),
      askOverridden: hasOwn(overrideEntry, "ask"),
      bidOverridden: hasOwn(overrideEntry, "bid")
    })
  }
  rows.sort(
    (left, right) =>
      left.categoryName.localeCompare(right.categoryName) ||
      left.name.localeCompare(right.name) ||
      left.hrid.localeCompare(right.hrid)
  )
  return rows
})

const priceRowMap = computed<Record<string, Record<string, any>>>(() =>
  Object.fromEntries(allPriceRows.value.map((row) => [row.hrid, row]))
)

const priceCategoryOptions = computed(() => {
  const map = new Map<string, { value: string, label: string, count: number }>()
  for (const row of allPriceRows.value) {
    const key = String(row.categoryHrid || "/item_categories/unknown")
    if (!map.has(key)) {
      map.set(key, { value: key, label: row.categoryName, count: 0 })
    }
    map.get(key)!.count += 1
  }
  return Array.from(map.values()).sort((left, right) => left.label.localeCompare(right.label))
})

const filteredPriceRows = computed(() => {
  const keyword = String(priceSearchKeyword.value || "").trim().toLowerCase()
  const category = String(selectedPriceCategory.value || "__all__")
  return allPriceRows.value.filter((row) => {
    if (category !== "__all__" && row.categoryHrid !== category) {
      return false
    }
    if (!keyword) {
      return true
    }
    return row.name.toLowerCase().includes(keyword) || row.hrid.toLowerCase().includes(keyword)
  })
})

const visiblePriceRows = computed(() => filteredPriceRows.value.slice(0, priceRowLimit.value))
const hasMorePriceRows = computed(() => visiblePriceRows.value.length < filteredPriceRows.value.length)
const priceOverrideCount = computed(() => Object.keys(pricing.value.overrides || {}).length)

function formatPriceForDisplay(value: unknown) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) {
    return "-"
  }
  return Format.number(parsed, 2)
}

function formatPriceForInput(value: unknown) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) {
    return ""
  }
  return String(parsed)
}

function onPriceInputChange(row: Record<string, any>, side: "ask" | "bid", rawValue: string) {
  const itemHrid = String(row?.hrid || "")
  const itemName = String(row?.name || itemHrid)
  const sideLabel = side === "ask" ? t("卖单价 (Ask)") : t("买单价 (Bid)")
  const normalizedText = String(rawValue ?? "").trim()
  if (!normalizedText) {
    store.setPriceOverride(itemHrid, { [side]: null })
    setMessage("ok", t("{0} 的 {1} 覆盖已清除", [itemName, sideLabel]))
    return
  }
  const parsed = Number(normalizedText)
  if (!Number.isFinite(parsed) || parsed < 0) {
    setMessage("error", t("{0} 的价格输入无效。", [itemName]))
    return
  }
  store.setPriceOverride(itemHrid, { [side]: parsed })
  setMessage("ok", t("{0} 的 {1} 已更新为 {2}", [itemName, sideLabel, parsed]))
}

function resetItemPriceOverride(row: Record<string, any>) {
  const itemName = String(row?.name || row?.hrid || "")
  const ok = store.resetPriceOverride(String(row?.hrid || ""))
  if (!ok) {
    setMessage("ok", t("当前没有可清除的手工价格覆盖。"))
    return
  }
  setMessage("ok", t("已重置 {0} 的价格覆盖", [itemName]))
}

function resetAllPriceOverrides() {
  const ok = store.resetAllPriceOverrides()
  if (!ok) {
    setMessage("ok", t("当前没有可清除的手工价格覆盖。"))
    return
  }
  setMessage("ok", t("已清空全部手工价格覆盖。"))
}

function loadMorePriceRows() {
  priceRowLimit.value += PRICE_ROWS_STEP
}

/* ------------------------------ 配装存档 ------------------------------ */

const equipmentSetName = ref("")
const importModalOpen = ref(false)
const pendingSetName = ref("")
const pendingCount = ref(0)
const pendingWithBaseline = ref(false)
const busyImport = ref(false)

const equipmentSetEntries = computed<Record<string, any>[]>(() =>
  Array.isArray(store.equipmentSetEntries) ? store.equipmentSetEntries : []
)

function formatTimestamp(timestamp: unknown) {
  const value = Number(timestamp || 0)
  if (!Number.isFinite(value) || value <= 0) {
    return "-"
  }
  return new Date(value).toLocaleString()
}

function refreshEquipmentSets() {
  store.refreshEquipmentSets()
  setMessage("ok", t("已从本地存储刷新装备预设。"))
}

function saveEquipmentSet() {
  const fallbackName = t("{0} 预设", [activePlayerName.value])
  const finalName = String(equipmentSetName.value || fallbackName).trim()
  try {
    store.saveEquipmentSet(finalName)
    setMessage("ok", t("装备预设已保存：{0}", [finalName]))
    equipmentSetName.value = ""
  } catch (error) {
    setMessage("error", t("保存装备预设失败：{0}", [errorTextOf(error)]))
  }
}

function deleteEquipmentSet(setName: string) {
  const ok = store.deleteEquipmentSet(setName)
  if (ok) {
    setMessage("ok", t("装备预设已删除：{0}", [setName]))
    return
  }
  setMessage("error", t("未找到装备预设：{0}", [setName]))
}

function openImportConfirm(entry: Record<string, any>, withBaseline: boolean) {
  const name = String(entry?.name || "").trim()
  const count = Math.max(0, Math.floor(Number(entry?.queueChangeCount || 0)))
  if (!name || count <= 0) {
    setMessage("error", t("该装备预设没有可导入的队列变更：{0}", [name || "-"]))
    return
  }
  if (store.isAnyQueueRunning || store.runtime?.isRunning) {
    setMessage("error", t("队列正在运行，无法导入队列变更。"))
    return
  }
  pendingSetName.value = name
  pendingCount.value = count
  pendingWithBaseline.value = withBaseline
  importModalOpen.value = true
}

function closeImportModal() {
  importModalOpen.value = false
  pendingSetName.value = ""
  pendingCount.value = 0
  pendingWithBaseline.value = false
}

async function confirmImport() {
  const setName = pendingSetName.value
  const withBaseline = pendingWithBaseline.value
  closeImportModal()
  if (!setName || busyImport.value) {
    return
  }
  if (!withBaseline) {
    importEquipmentSetQueueChanges(setName)
    return
  }
  await importEquipmentSetQueueChangesAndResetBaseline(setName)
}

function importFailureText(setName: string, result: Record<string, any>) {
  if (result?.messageKey === "common:vue.settings.msgQueueChangesImportEmpty") {
    return t("该装备预设没有可导入的队列变更：{0}", [setName])
  }
  return t("导入队列变更失败：{0}", [setName])
}

function importEquipmentSetQueueChanges(setName: string) {
  const result = store.importEquipmentSetQueueChanges(setName)
  if (result?.ok) {
    setMessage(
      "ok",
      t("已导入队列变更：{0}（{1} 项）。请到队列页点击「设为基准」重新设置基准。", [setName, result.importedCount])
    )
    return
  }
  setMessage("error", importFailureText(setName, result || {}))
}

async function importEquipmentSetQueueChangesAndResetBaseline(setName: string) {
  const result = store.importEquipmentSetQueueChanges(setName)
  if (!result?.ok) {
    setMessage("error", importFailureText(setName, result || {}))
    return
  }
  const queueStateBefore = store.activeQueueState
  const preservedItems = Array.isArray(queueStateBefore?.items) ? queueStateBefore.items.slice() : []
  busyImport.value = true
  setMessage("ok", t("已导入队列变更，正在运行基准模拟…"))
  try {
    await store.setQueueBaselineForActivePlayer({ runSimulation: true })
    const currentQueueState = store.activeQueueState
    if (currentQueueState) {
      currentQueueState.items = preservedItems
      currentQueueState.results = []
      currentQueueState.rawRuns = []
      currentQueueState.ranking = []
      currentQueueState.error = ""
      currentQueueState.progress = 0
      currentQueueState.lastRunAt = 0
    }
    setMessage(
      "ok",
      t("已导入队列变更：{0}（{1} 项），并已重新设置基准。", [setName, result.importedCount])
    )
  } catch (error) {
    setMessage(
      "error",
      t("已导入队列变更：{0}（{1} 项），但重新设置基准失败：{2}", [
        setName,
        result.importedCount,
        errorTextOf(error)
      ])
    )
  } finally {
    busyImport.value = false
  }
}
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <div class="title-row">
          <h1 class="tool-title">
            {{ t("设置") }}
          </h1>
          <HelpTip class="title-help" :text="t('#设置说明')" />
        </div>
      </div>
    </header>

    <div class="settings-tabs" role="tablist">
      <button
        type="button"
        class="settings-tab"
        :class="{ 'is-active': activeTab === 'queue' }"
        @click="activeTab = 'queue'"
      >
        {{ t("队列配置") }}
      </button>
      <button
        type="button"
        class="settings-tab"
        :class="{ 'is-active': activeTab === 'prices' }"
        @click="activeTab = 'prices'"
      >
        {{ t("价格设置") }}
      </button>
      <button
        type="button"
        class="settings-tab"
        :class="{ 'is-active': activeTab === 'equipment' }"
        @click="activeTab = 'equipment'"
      >
        {{ t("配装存档") }}
      </button>
    </div>

    <p v-if="message.text" :class="message.type === 'error' ? 'calc-error' : 'tool-tag is-brass message-line'">
      {{ message.text }}
    </p>

    <!-- 队列配置 -->
    <template v-if="activeTab === 'queue'">
      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("评分模型") }}
          </h2>
          <span class="tool-tag">{{ t("需保存") }}</span>
        </div>
        <p class="tool-hint">
          {{ t("设置最终总分如何组合性能、稳定、成本三部分，以及性能分内部优先看收益还是 XP。") }}
        </p>
        <div class="settings-grid">
          <div class="setting-group">
            <span class="group-label">{{ t("评分分项权重(%)") }}</span>
            <div class="filter-bar is-three">
              <label class="tool-field">
                <span class="tool-label">{{ t("性能") }}</span>
                <input v-model.number="queueRuntimeDraft.performancePct" class="tool-input is-num" type="number" min="0" max="100" step="0.01">
              </label>
              <label class="tool-field">
                <span class="tool-label">{{ t("稳定") }}</span>
                <input v-model.number="queueRuntimeDraft.stabilityPct" class="tool-input is-num" type="number" min="0" max="100" step="0.01">
              </label>
              <label class="tool-field">
                <span class="tool-label">{{ t("成本") }}</span>
                <input v-model.number="queueRuntimeDraft.costPct" class="tool-input is-num" type="number" min="0" max="100" step="0.01">
              </label>
            </div>
          </div>
          <div class="setting-group">
            <label class="tool-field">
              <span class="tool-label">{{ t("成本分口径") }}</span>
              <ToolSelect v-model="queueRuntimeDraft.costScoreGoldPerPointMode" :options="costScoreModeOptions" />
            </label>
            <p class="tool-hint">
              {{ t("只影响成本分里每 0.01% 提升所需金币采用哪种口径；多轮结果页中的严格与综合两列都会继续显示。") }}
            </p>
          </div>
        </div>

        <div class="setting-group is-divided">
          <span class="group-label">{{ t("性能分内部优先级") }}</span>
          <div class="filter-bar is-three">
            <label class="tool-field">
              <span class="tool-label">{{ t("收益权重") }}</span>
              <input
                v-model.number="queueRunDraft.weightProfit"
                class="tool-input is-num"
                type="number"
                min="0"
                :max="weightProfitMax"
                step="0.1"
                @change="applyQueueRunWeightInput('weightProfit')"
              >
            </label>
            <label class="tool-field">
              <span class="tool-label">{{ t("经验权重") }}</span>
              <input
                v-model.number="queueRunDraft.weightXp"
                class="tool-input is-num"
                type="number"
                min="0"
                :max="weightXpMax"
                step="0.1"
                @change="applyQueueRunWeightInput('weightXp')"
              >
            </label>
          </div>
          <p class="tool-hint">
            {{ t("收益和 XP 权重优先生效，剩余权重会自动平均分配给 DPS 与击杀。") }}
          </p>
          <p class="tool-hint is-inline-value">{{ performanceBreakdownText }}</p>
        </div>
      </section>

      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("执行与线程") }}
          </h2>
          <span class="tool-tag">{{ t("即时生效") }}</span>
        </div>
        <p class="tool-hint">
          {{ t("设置当前队列怎么跑、用串行还是并行，以及线程上限和当前绑定的角色与冻结队伍。") }}
        </p>
        <div class="run-context">
          <span>{{ t("当前角色：{0}", [activePlayerName]) }}</span>
          <span v-if="partyMemberText">{{ t("冻结队伍：{0}", [partyMemberText]) }}</span>
        </div>
        <p v-if="partyWarningText" class="calc-error">
          {{ partyWarningText }}
        </p>
        <div class="filter-bar is-three">
          <label class="tool-field">
            <span class="tool-label">{{ t("执行方式") }}</span>
            <ToolSelect v-model="queueRunDraft.executionMode" :options="executionOptions" @update:model-value="applyQueueRunSettings" />
          </label>
          <label class="tool-field">
            <span class="tool-label">{{ t("并行线程上限") }}</span>
            <input
              v-model.number="queueRuntimeDraft.parallelWorkerLimit"
              class="tool-input is-num"
              type="number"
              min="1"
              :max="hardMaxWorkers"
              step="1"
            >
          </label>
        </div>
        <p class="tool-hint">
          {{ workerHintText }}
        </p>
      </section>

      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("队列定价") }}
          </h2>
        </div>
        <p class="tool-hint">
          {{ t("选择以被替换基准装备的价值抵扣升级成本时，使用哪一侧市场报价。") }}
        </p>
        <div class="filter-bar is-three">
          <label class="tool-field">
            <span class="tool-label">{{ t("基准出售口径") }}</span>
            <ToolSelect v-model="queueRunDraft.baselineSaleSide" :options="saleSideOptions" @update:model-value="applyQueueRunSettings" />
          </label>
        </div>
        <p class="tool-hint">
          {{ t("右一价（最高 Bid）是实际卖出成交价，抵扣口径保守、净成本偏高；左一价（最低 Ask）是买入参考价，用它抵扣会高估抵扣、低估净成本。缺价时：Bid 回退到 Ask，Ask 按 0 处理。") }}
        </p>
      </section>

      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("采样与聚合") }}
          </h2>
          <span class="tool-tag">{{ t("即时生效") }}</span>
        </div>
        <p class="tool-hint">
          {{ t("设置轮次（基准与队列项共用），以及多轮结果聚合时更偏向平均值还是典型轮次。") }}
        </p>
        <div class="filter-bar is-three">
          <label class="tool-field">
            <span class="tool-label">{{ t("轮数") }}</span>
            <ToolSelect v-model="roundPresetValue" :options="roundPresetOptions" />
          </label>
          <label v-if="queueRunRoundPreset === 'custom'" class="tool-field">
            <span class="tool-label">{{ t("自定义轮数") }}</span>
            <input
              v-model.number="queueRunDraft.rounds"
              class="tool-input is-num"
              type="number"
              :min="QUEUE_MULTI_ROUND_MIN_ROUNDS"
              :max="QUEUE_MULTI_ROUND_MAX_ROUNDS"
              step="1"
              @change="applyQueueRunSettings"
            >
          </label>
        </div>
        <p v-if="queueRunRoundPreset === 'custom'" class="tool-hint">
          {{ t("低于 20 轮的读数波动较大，仅建议快速验证时使用。") }}
        </p>

        <div class="median-block">
          <span class="tool-label">{{ t("中位数融合（0–1）") }}</span>
          <div class="median-row">
            <input
              v-model.number="queueRunDraft.medianBlend"
              class="median-range"
              type="range"
              min="0"
              max="1"
              step="0.05"
              @change="applyQueueRunSettings"
            >
            <input
              v-model.number="queueRunDraft.medianBlend"
              class="tool-input is-num median-number"
              type="number"
              min="0"
              max="1"
              step="0.05"
              @change="applyQueueRunSettings"
            >
          </div>
          <p class="tool-hint">
            {{ t("数值越低越偏向所有轮次的稳健平均；越高越偏向中位数（更像典型的一轮，不易被极端爆赚或暴跌轮次带偏）。") }}
          </p>
          <p class="tool-hint is-inline-value">{{ medianBlendBreakdownText }}</p>
        </div>
      </section>

      <div class="settings-actions">
        <button type="button" class="tool-btn is-primary" :disabled="busyImport" @click="saveQueueRuntimeSettings">
          {{ t("保存队列设置") }}
        </button>
        <button type="button" class="tool-btn is-ghost" :disabled="busyImport" @click="resetQueueSettings">
          {{ t("恢复默认") }}
        </button>
        <span
          v-if="queueSettingsStatus.text"
          class="status-text"
          :class="{ 'is-error': queueSettingsStatus.tone === 'error' }"
        >{{ queueSettingsStatus.text }}</span>
      </div>
    </template>

    <!-- 价格设置 -->
    <template v-if="activeTab === 'prices'">
      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("价格设置") }}
          </h2>
          <span class="tool-tag">{{ pricingStatusText }}</span>
        </div>
        <p v-if="pricingDisabled" class="tool-hint">
          {{ t("有任务正在运行，暂时无法修改价格设置。") }}
        </p>
        <div class="filter-bar is-three">
          <label class="tool-field">
            <span class="tool-label">{{ t("消耗品价格") }}</span>
            <ToolSelect v-model="consumableModeValue" :options="priceModeOptions" :disabled="pricingDisabled" />
          </label>
          <label class="tool-field">
            <span class="tool-label">{{ t("掉落价格") }}</span>
            <ToolSelect v-model="dropModeValue" :options="dropModeOptions" :disabled="pricingDisabled" />
          </label>
        </div>
        <div class="settings-actions is-top">
          <button
            type="button"
            class="tool-btn is-primary"
            :disabled="pricing.isLoading"
            @click="fetchMarketPrices"
          >
            {{ pricing.isLoading ? t("加载中…") : t("获取价格") }}
          </button>
          <button type="button" class="tool-btn is-ghost" :disabled="pricingDisabled" @click="resetPricesToVendor">
            {{ t("重置为商店价") }}
          </button>
          <button type="button" class="tool-btn is-ghost" :disabled="pricingDisabled" @click="priceModalOpen = true">
            {{ t("编辑价格") }}
          </button>
        </div>
        <p class="tool-hint">
          {{ t("队列与多轮结果的收益计算使用这些模式，缺价时回退到商店价。") }}
        </p>
      </section>
    </template>

    <!-- 配装存档 -->
    <template v-if="activeTab === 'equipment'">
      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("配装存档") }}
          </h2>
          <button type="button" class="tool-btn is-ghost" :disabled="busyImport" @click="refreshEquipmentSets">
            {{ t("刷新") }}
          </button>
        </div>
        <div class="equipment-save-row">
          <input
            v-model.trim="equipmentSetName"
            class="tool-input"
            type="text"
            :placeholder="t('预设名称，例如：Fly AFK')"
          >
          <button type="button" class="tool-btn is-primary" :disabled="busyImport" @click="saveEquipmentSet">
            {{ t("保存当前配置") }}
          </button>
        </div>

        <p v-if="!equipmentSetEntries.length" class="tool-hint">
          {{ t("暂无装备预设。") }}
        </p>
        <div v-else class="table-scroll">
          <table class="settings-table">
            <thead>
              <tr>
                <th>{{ t("名称") }}</th>
                <th>{{ t("保存时间") }}</th>
                <th class="is-num">{{ t("队列变更数") }}</th>
                <th>{{ t("操作") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in equipmentSetEntries" :key="entry.name">
                <td class="cell-name">{{ entry.name }}</td>
                <td class="mono">{{ formatTimestamp(entry.savedAt) }}</td>
                <td class="is-num mono">{{ entry.queueChangeCount }}</td>
                <td>
                  <div class="row-actions">
                    <button
                      type="button"
                      class="tool-btn is-ghost is-sm"
                      :disabled="busyImport || Number(entry.queueChangeCount) <= 0"
                      @click="openImportConfirm(entry, false)"
                    >
                      {{ t("导入队列变更") }}
                    </button>
                    <button
                      type="button"
                      class="tool-btn is-primary is-sm"
                      :disabled="busyImport || Number(entry.queueChangeCount) <= 0"
                      @click="openImportConfirm(entry, true)"
                    >
                      {{ t("导入并重新设置基准") }}
                    </button>
                    <button
                      type="button"
                      class="tool-btn is-danger is-sm"
                      :disabled="busyImport"
                      @click="deleteEquipmentSet(String(entry.name || ''))"
                    >
                      {{ t("删除") }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <!-- 编辑价格弹窗 -->
    <ToolModal
      :open="priceModalOpen"
      :title="t('编辑价格')"
      width="min(1200px, 96vw)"
      @close="priceModalOpen = false"
    >
      <div class="price-editor">
        <div class="price-editor-top">
          <span class="tool-hint">{{ t("已覆盖 {0} 个物品", [priceOverrideCount]) }}</span>
          <button
            type="button"
            class="tool-btn is-ghost is-sm"
            :disabled="priceOverrideCount === 0"
            @click="resetAllPriceOverrides"
          >
            {{ t("清空全部覆盖") }}
          </button>
        </div>
        <input
          v-model.trim="priceSearchKeyword"
          class="tool-input"
          type="text"
          :placeholder="t('按物品名或 HRID 搜索')"
        >
        <div class="category-chips">
          <button
            type="button"
            class="category-chip"
            :class="{ 'is-active': selectedPriceCategory === '__all__' }"
            @click="selectedPriceCategory = '__all__'"
          >
            {{ t("全部类型") }} ({{ allPriceRows.length }})
          </button>
          <button
            v-for="option in priceCategoryOptions"
            :key="option.value"
            type="button"
            class="category-chip"
            :class="{ 'is-active': selectedPriceCategory === option.value }"
            @click="selectedPriceCategory = option.value"
          >
            {{ option.label }} ({{ option.count }})
          </button>
        </div>

        <p v-if="!visiblePriceRows.length" class="tool-hint">
          {{ t("没有匹配当前搜索的物品。") }}
        </p>
        <div v-else class="price-table-wrap">
          <table class="settings-table price-table">
            <thead>
              <tr>
                <th>{{ t("物品") }}</th>
                <th class="is-num">{{ t("商店价") }}</th>
                <th>{{ t("卖单价") }}</th>
                <th>{{ t("买单价") }}</th>
                <th>{{ t("操作") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in visiblePriceRows" :key="row.hrid">
                <td class="price-name-cell" :title="row.hrid">
                  <span>{{ row.name }}</span>
                  <span v-if="selectedPriceCategory === '__all__'" class="price-category-sub">{{ row.categoryName }}</span>
                </td>
                <td class="is-num mono">{{ formatPriceForDisplay(row.vendor) }}</td>
                <td>
                  <div class="price-input-cell">
                    <input
                      class="tool-input is-num price-input"
                      type="number"
                      min="0"
                      step="0.01"
                      :value="formatPriceForInput(row.ask)"
                      @change="onPriceInputChange(row, 'ask', ($event.target as HTMLInputElement).value)"
                    >
                    <span v-if="row.askOverridden" class="tool-tag is-brass">{{ t("已覆盖") }}</span>
                  </div>
                </td>
                <td>
                  <div class="price-input-cell">
                    <input
                      class="tool-input is-num price-input"
                      type="number"
                      min="0"
                      step="0.01"
                      :value="formatPriceForInput(row.bid)"
                      @change="onPriceInputChange(row, 'bid', ($event.target as HTMLInputElement).value)"
                    >
                    <span v-if="row.bidOverridden" class="tool-tag is-brass">{{ t("已覆盖") }}</span>
                  </div>
                </td>
                <td>
                  <button type="button" class="tool-btn is-ghost is-sm" @click="resetItemPriceOverride(row)">
                    {{ t("重置") }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="price-editor-foot">
          <span class="tool-hint">{{ t("显示 {0} / {1} 条", [visiblePriceRows.length, filteredPriceRows.length]) }}</span>
          <button v-if="hasMorePriceRows" type="button" class="tool-btn is-ghost is-sm" @click="loadMorePriceRows">
            {{ t("加载更多") }}
          </button>
        </div>
      </div>
      <template #footer>
        <button type="button" class="tool-btn is-primary" @click="priceModalOpen = false">
          {{ t("关闭") }}
        </button>
      </template>
    </ToolModal>

    <!-- 导入队列变更确认弹窗 -->
    <ToolModal
      :open="importModalOpen"
      :title="t('确认导入队列变更')"
      width="min(520px, 92vw)"
      @close="closeImportModal"
    >
      <div class="import-confirm">
        <p class="confirm-body">
          {{ t("确认从「{0}」导入队列变更（{1} 项）？", [pendingSetName, pendingCount]) }}
        </p>
        <p class="confirm-warning">
          {{
            pendingWithBaseline
              ? t("该操作会覆盖当前队列项，并清空自定义升级成本映射；随后立即运行基准模拟。")
              : t("该操作会覆盖当前队列项，并清空自定义升级成本映射。导入后请到队列页重新点击「设为基准」。")
          }}
        </p>
      </div>
      <template #footer>
        <button type="button" class="tool-btn is-ghost" @click="closeImportModal">
          {{ t("取消") }}
        </button>
        <button type="button" class="tool-btn is-primary" @click="confirmImport">
          {{ pendingWithBaseline ? t("确认导入并重设基准") : t("确认导入") }}
        </button>
      </template>
    </ToolModal>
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

.settings-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.settings-tab {
  padding: 6px 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: transparent;
  color: var(--text-2);
  font-family: var(--font-ui);
  font-size: 13px;
  cursor: pointer;
  transition: border-color 0.16s var(--ease), color 0.16s var(--ease), background 0.16s var(--ease);
}

.settings-tab:hover {
  border-color: var(--brass);
  color: var(--text);
}

.settings-tab.is-active {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
  background: color-mix(in srgb, var(--brass) 12%, transparent);
  color: var(--brass);
}

.tool-card-head .tool-tag,
.tool-btn {
  white-space: nowrap;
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

.tool-hint.is-inline-value {
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}

.calc-error {
  color: var(--tool-down, #d9534f);
  word-break: break-word;
}

.message-line {
  margin: 0;
}

.settings-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 14px 18px;
  margin-top: 12px;
}

.setting-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.setting-group.is-divided {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px dashed var(--line);
}

.group-label {
  font-size: 11.5px;
  letter-spacing: 0.06em;
  color: var(--text-3);
}

.filter-bar {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 14px;
  align-items: end;
  margin-top: 4px;
}

.filter-bar.is-three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

/* 站内默认 .tool-label 是等宽大写英文样式，中文标签沿用会字距不齐，这里统一成正文字体 */
.filter-bar .tool-label,
.median-block .tool-label {
  font-family: var(--font-ui);
  font-size: 11.5px;
  letter-spacing: 0.06em;
  white-space: nowrap;
  color: var(--text-3);
}

.run-context {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 10px;
  font-size: 12.5px;
  color: var(--text-2);
}

.median-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px dashed var(--line);
}

.median-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.median-range {
  flex: 1;
  min-width: 0;
  accent-color: var(--brass);
}

.median-number {
  width: 96px;
  flex: none;
}

.settings-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.settings-actions.is-top {
  margin-top: 12px;
}

.status-text {
  font-size: 12.5px;
  color: var(--text-2);
}

.status-text.is-error {
  color: var(--tool-down, #d9534f);
}

.equipment-save-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  margin-top: 12px;
}

.table-scroll {
  margin-top: 12px;
  overflow-x: auto;
}

.settings-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  line-height: 1.5;
}

.settings-table th {
  padding: 7px 8px;
  border-bottom: 1px solid var(--line);
  font-family: var(--font-ui);
  font-size: 11.5px;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-align: left;
  white-space: nowrap;
  color: var(--text-3);
}

.settings-table td {
  padding: 7px 8px;
  border-bottom: 1px solid var(--line);
  color: var(--text-2);
  vertical-align: middle;
}

.settings-table th.is-num,
.settings-table td.is-num {
  text-align: right;
}

.settings-table .cell-name {
  color: var(--text);
  word-break: break-word;
}

.mono {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* ---------------- 编辑价格弹窗 ---------------- */

.price-editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.price-editor-top,
.price-editor-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.price-editor-top .tool-hint,
.price-editor-foot .tool-hint {
  margin: 0;
}

.category-chips {
  display: flex;
  flex-wrap: nowrap;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
}

.category-chip {
  flex: none;
  padding: 5px 10px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: transparent;
  color: var(--text-2);
  font-family: var(--font-ui);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.16s var(--ease), color 0.16s var(--ease), background 0.16s var(--ease);
}

.category-chip:hover {
  border-color: var(--brass);
  color: var(--text);
}

.category-chip.is-active {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
  background: color-mix(in srgb, var(--brass) 12%, transparent);
  color: var(--brass);
}

.price-table-wrap {
  max-height: 60vh;
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 10px;
}

.price-table {
  min-width: 640px;
}

.price-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--surface-1);
}

.price-name-cell {
  display: flex;
  flex-direction: column;
  gap: 1px;
  color: var(--text);
}

.price-category-sub {
  font-size: 11.5px;
  color: var(--text-3);
}

.price-input-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.price-input {
  width: 116px;
  height: 30px;
  padding: 0 8px;
  font-family: var(--font-mono);
  font-size: 12px;
}

/* ---------------- 导入确认 ---------------- */

.import-confirm {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.confirm-body {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text);
}

.confirm-warning {
  margin: 0;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--brass) 42%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--brass) 10%, transparent);
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--brass);
}

@media (max-width: 900px) {
  .settings-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .filter-bar.is-three {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .filter-bar,
  .filter-bar.is-three,
  .equipment-save-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

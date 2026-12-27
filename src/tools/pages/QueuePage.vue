<script lang="ts" setup>
import { useToolParams } from "@/tools/composables/useToolParams"
import { useMainSiteImport } from "@/tools/composables/useMainSiteImport"
import { useGameStore } from "@/tools/stores/game"
import { readCharacterSnapshot, readPartySnapshots } from "@/lib/characterBridge"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import ScriptInstallHint from "@/tools/components/tool/ScriptInstallHint.vue"
import ResetParamsButton from "@/tools/components/tool/ResetParamsButton.vue"
import ClearCharacterData from "@/tools/components/tool/ClearCharacterData.vue"
import ToolModal from "@/tools/components/ToolModal.vue"
import * as Format from "@/tools/utils/format"
import { resolveCombatIconHrid } from "@/tools/utils/game"
import { useTrans } from "@/locales"
import { unwrapStationSnapshot } from "@/tools/vendor/foodOptimizerBridge"
import {
  applyQueueTarget,
  computeQueueChangeSummary,
  getQueueStore,
  QUEUE_MULTI_ROUND_MAX_ROUNDS,
  QUEUE_MULTI_ROUND_MIN_ROUNDS,
  QUEUE_PRICE_METHOD_LEFT1,
  QUEUE_PRICE_METHOD_MANUAL,
  QUEUE_PRICE_METHOD_MIRROR,
  QUEUE_PRICE_METHOD_RIGHT1,
  RUN_SCOPE_SINGLE
} from "@/tools/vendor/queueBridge"

interface QueueParams {
  useDungeon: boolean
  zoneHrid: string
  dungeonHrid: string
  difficultyTier: number
  hours: number
}

const DEFAULT_PARAMS: QueueParams = {
  useDungeon: false,
  zoneHrid: "",
  dungeonHrid: "",
  difficultyTier: 0,
  hours: 24
}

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

const t = useTrans()
const { requestImport } = useMainSiteImport()
const gameStore = useGameStore()
const store = getQueueStore()

const { params, reset: resetParams } = useToolParams("queue-params", DEFAULT_PARAMS)
if (typeof params.value.useDungeon !== "boolean") {
  params.value.useDungeon = DEFAULT_PARAMS.useDungeon
}
if (typeof params.value.difficultyTier !== "number") {
  params.value.difficultyTier = 0
}
if (!Number.isFinite(Number(params.value.hours)) || Number(params.value.hours) <= 0) {
  params.value.hours = DEFAULT_PARAMS.hours
}

/* ------------------------------ 状态 ------------------------------ */

const queueState = computed<Record<string, any>>(() => store.activeQueueState || {})
const baseline = computed<Record<string, any> | null>(() => queueState.value?.baseline || null)
const baselineSnapshot = computed<Record<string, any> | null>(() => baseline.value?.snapshot || null)
const queueSettings = computed<Record<string, any>>(() => queueState.value?.settings || {})
const items = computed<Record<string, any>[]>(() =>
  Array.isArray(queueState.value?.items) ? queueState.value.items : []
)
const ranking = computed<Record<string, any>[]>(() =>
  Array.isArray(queueState.value?.ranking) ? queueState.value.ranking : []
)
const partyStatus = computed<Record<string, any>>(
  () => store.activeQueuePartyStatus || { hasMismatch: false, messageKey: "", memberNames: [] }
)
const runtime = computed<Record<string, any>>(() => store.runtime || {})

const isRunningState = computed(() => Boolean(queueState.value?.isRunning))
const running = computed(() => isRunningState.value)

const operation = ref<"" | "baseline" | "queue">("")
const adding = ref(false)
const progressPercent = computed(() => {
  const raw = Number(queueState.value?.progress)
  const value = Number.isFinite(raw) ? raw : Number(runtime.value?.progress)
  return Math.max(0, Math.min(100, Math.floor((Number.isFinite(value) ? value : 0) * 100)))
})

const busy = computed(() => Boolean(running.value || runtime.value?.preparing))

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

function abilityName(hrid: string) {
  return mapName("abilityDetailMap", hrid)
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

/* ------------------------------ 目标场景 ------------------------------ */

const importedMap = computed<Record<string, boolean>>(() => store.queue?.importedProfileByPlayer || {})
const isImported = (id: string) => importedMap.value[id] === true
const imported = computed(() => isImported(String(store.activePlayerId)))

const playerOptions = computed(() =>
  (store.players || []).map((player: Record<string, any>) => ({
    value: String(player.id),
    label: `${player.name || `${t("角色")} ${player.id}`}${isImported(String(player.id)) ? "" : ` (${t("未导入")})`}`
  }))
)

const activePlayerIdValue = computed({
  get: () => String(store.activePlayerId),
  set: (value: string) => {
    store.setActivePlayer(value)
    importSummary.value = ""
    baselineStatus.value = ""
    baselineError.value = ""
    queueStatus.value = ""
    localQueueError.value = ""
  }
})

const activePlayerName = computed(() => String(store.activePlayer?.name || `${t("角色")} ${store.activePlayerId}`))

const targetModeValue = computed({
  get: () => (params.value.useDungeon ? "dungeon" : "zone"),
  set: (value: string) => {
    params.value.useDungeon = value === "dungeon"
  }
})

const targetModeOptions = computed(() => [
  { value: "zone", label: t("区域") },
  { value: "dungeon", label: t("地下城") }
])

const targetHrid = computed({
  get: () => (params.value.useDungeon ? params.value.dungeonHrid : params.value.zoneHrid),
  set: (value: string) => {
    if (params.value.useDungeon) {
      params.value.dungeonHrid = value
    } else {
      params.value.zoneHrid = value
    }
  }
})

const targetOptions = computed(() => {
  const list = params.value.useDungeon ? store.options?.dungeons || [] : store.options?.zones || []
  const gameData = gameStore.gameData as Record<string, any> | null
  return list.map((entry: Record<string, any>) => {
    const hrid = String(entry.hrid)
    return {
      value: hrid,
      label: actionName(hrid),
      hrid: resolveCombatIconHrid(hrid, gameData) || hrid
    }
  })
})

const maxDifficulty = computed(() => {
  const list = params.value.useDungeon ? store.options?.dungeons || [] : store.options?.zones || []
  const entry = list.find((item: Record<string, any>) => String(item.hrid) === targetHrid.value)
  return Math.max(0, Math.floor(Number(entry?.maxDifficulty ?? 0)))
})

const difficultyOptions = computed(() =>
  Array.from({ length: maxDifficulty.value + 1 }, (_, index) => ({ value: String(index), label: `T${index}` }))
)

const difficultyValue = computed({
  get: () => String(Math.min(params.value.difficultyTier || 0, maxDifficulty.value)),
  set: (value: string) => {
    params.value.difficultyTier = Math.max(0, Math.floor(Number(value) || 0))
  }
})

const hoursDraft = ref(String(params.value.hours || DEFAULT_PARAMS.hours))

function commitHours(raw: string) {
  hoursDraft.value = raw
  const value = Math.floor(Number(raw))
  if (!Number.isFinite(value) || value < 1 || value > 168) {
    return
  }
  params.value.hours = value
}

function resetHoursDraft(event: Event) {
  const input = event.target as HTMLInputElement
  const display = String(params.value.hours || DEFAULT_PARAMS.hours)
  hoursDraft.value = display
  input.value = display
}

watch(
  () => [params.value.useDungeon, targetHrid.value, params.value.difficultyTier, params.value.hours],
  () => {
    if (!targetHrid.value) {
      const list = params.value.useDungeon ? store.options?.dungeons || [] : store.options?.zones || []
      const first = String(list[0]?.hrid || "")
      if (first) {
        targetHrid.value = first
      }
      return
    }
    const appliedTier = Math.min(params.value.difficultyTier || 0, maxDifficulty.value)
    if (appliedTier !== params.value.difficultyTier) {
      params.value.difficultyTier = appliedTier
      return
    }
    applyQueueTarget(store, {
      useDungeon: params.value.useDungeon,
      targetHrid: targetHrid.value,
      difficultyTier: appliedTier,
      simulationTimeHours: Number(params.value.hours) || DEFAULT_PARAMS.hours
    })
    store.setRunScope?.(RUN_SCOPE_SINGLE)
  },
  { immediate: true }
)

/* ------------------------------ 队列设置 ------------------------------ */

const roundsValue = computed(() => {
  const raw = Math.floor(Number(queueSettings.value.rounds))
  const fallback = 30
  const value = Number.isFinite(raw) ? raw : fallback
  return Math.max(QUEUE_MULTI_ROUND_MIN_ROUNDS, Math.min(QUEUE_MULTI_ROUND_MAX_ROUNDS, value))
})

const roundsDraft = ref(String(roundsValue.value))

watch(roundsValue, (value) => {
  roundsDraft.value = String(value)
})

const roundsValid = computed(() => {
  const value = Number(roundsDraft.value)
  return (
    Number.isFinite(value) &&
    Math.floor(value) === value &&
    value >= QUEUE_MULTI_ROUND_MIN_ROUNDS &&
    value <= QUEUE_MULTI_ROUND_MAX_ROUNDS
  )
})

function commitRounds(raw: string) {
  roundsDraft.value = raw
  if (!roundsValid.value) {
    return
  }
  store.updateActiveQueueSettings({ rounds: Math.floor(Number(raw)) })
}

function resetRoundsDraft(event: Event) {
  const input = event.target as HTMLInputElement
  const display = String(roundsValue.value)
  roundsDraft.value = display
  input.value = display
}

const executionModeValue = computed({
  get: () => (queueSettings.value.executionMode === "serial" ? "serial" : "parallel"),
  set: (value: string) => {
    store.updateActiveQueueSettings({ executionMode: value === "serial" ? "serial" : "parallel" })
  }
})

const executionOptions = computed(() => [
  { value: "parallel", label: t("并行") },
  { value: "serial", label: t("串行") }
])

const roundsChangedSinceBaseline = computed(() => {
  const baselineRounds = Math.floor(Number(baseline.value?.settings?.rounds))
  return Number.isFinite(baselineRounds) && baselineRounds > 0 && baselineRounds !== roundsValue.value
})

/* ------------------------------ 导入角色 ------------------------------ */

const importing = ref(false)
const importError = ref("")
const importSummary = ref("")

async function importPlayers() {
  if (importing.value || running.value) {
    return
  }
  importing.value = true
  importError.value = ""
  importSummary.value = ""
  try {
    const collectEntries = () => {
      const list: Array<{ id: string, text: string }> = []
      const main = readCharacterSnapshot<{ text?: string }>()
      if (main?.text) {
        list.push({ id: "1", text: String(main.text) })
      }
      for (const member of readPartySnapshots()) {
        list.push({ id: String(member.playerId), text: String(member.text) })
      }
      return list
    }
    let entries = collectEntries()
    // 本地还没有快照时，直接在当前页向油猴脚本发起「从主站导入」
    if (!entries.length) {
      const scriptResult = await requestImport()
      if (!scriptResult.ok) {
        if (!scriptResult.cancelled) {
          importError.value = scriptResult.message || t("从主站导入失败，请确认已登录游戏主站标签页")
        }
        return
      }
      entries = collectEntries()
    }
    if (!entries.length) {
      importError.value = t("请先在主站导入角色快照（战斗模拟页可一键导入）")
      return
    }
    const importedIds = new Set<string>()
    const failures: string[] = []
    for (const entry of entries) {
      const payload = unwrapStationSnapshot(entry.text)
      if (!payload) {
        failures.push(`${entry.id}: ${t("角色快照无法识别，请先在战斗模拟页重新导入角色")}`)
        continue
      }
      try {
        await store.importSoloConfig(payload, entry.id)
        importedIds.add(entry.id)
      } catch (error: any) {
        failures.push(`${entry.id}: ${String(error?.message || error)}`)
      }
    }
    if (!importedIds.size) {
      importError.value = failures.length ? failures.join("；") : t("角色快照无法识别，请先在战斗模拟页重新导入角色")
      return
    }
    store.players.forEach((player: Record<string, any>) => {
      player.selected = importedIds.has(String(player.id))
    })
    store.setActivePlayer(importedIds.has("1") ? "1" : String(Array.from(importedIds)[0]))
    importSummary.value = t("已导入 {0} 个角色", [importedIds.size])
    if (failures.length) {
      importError.value = failures.join("；")
    }
    store.setRunScope?.(RUN_SCOPE_SINGLE)
  } catch (error: any) {
    importError.value = String(error?.message || error)
  } finally {
    importing.value = false
  }
}

/* ------------------------------ 错误文案映射 ------------------------------ */

const ERROR_TEXT_MAP: Record<string, string> = {
  "common:queue.errorBusy": "已有其他模拟正在运行。",
  "common:queue.errorRunScopeSingle": "队列运行要求运行范围为「单一目标」。",
  "common:queue.errorBaselineRunScopeSingle": "队列基准运行要求运行范围为「单一目标」。",
  "common:queue.errorBaselineNoLabyrinth": "队列基准暂不支持迷宫模式。",
  "common:queue.errorIroncowMode": "铁牛模式下无法运行队列基准，请先切回标准模式。",
  "common:queue.errorSetBaselineFirst": "请先设置基准，再加入并运行队列。",
  "common:queue.errorQueueEmpty": "队列为空。",
  "common:queue.errorQueueRunFailed": "队列运行失败。",
  "common:queue.errorQueueBaselineFailed": "队列基准运行失败。",
  "common:queue.errorBuildPlayerData": "无法构建玩家模拟数据，请重新导入角色后再试。",
  "common:queue.errorLoadModule": "加载模拟模块失败，请刷新页面后重试。",
  "common:queue.requireImportBeforeBaseline": "请先导入当前玩家角色信息，再设置基准。",
  "common:queue.partyChangedSinceBaseline": "队伍成员或队友配置已变化，请重新点击「设为基准」后再加入或运行队列。",
  "common:queue.missingEnhancementAskQueued": "队列中的强化装备没有可用的精确或备用价格，请移除对应变体或等待有效价格后再运行。",
  "common:queue.confirmHourlyAverageRequired": "目标强化等级没有精确卖单，需要确认是否使用小时成交均价。",
  "common:queue.confirmHourlyAverageDraftChanged": "当前方案在确认期间发生变化，请重新点击「加入队列」。",
  "common:queue.manualPriceInvalid": "请输入大于 0 的整数买入价。",
  "common:queue.priceSelectionInvalid": "选择的价格必须大于 0。",
  "common:simulation.errorLoadModule": "加载模拟模块失败，请刷新页面后重试。",
  "common:simulation.errorBuildPlayerData": "无法构建玩家模拟数据，请重新导入角色后再试。"
}

function errorTextOf(raw: unknown) {
  const error = raw as Record<string, any>
  const key = typeof raw === "string" ? raw : String(error?.message || raw || "")
  const text = String(key || "").trim()
  if (!text) {
    return ""
  }
  if (error?.code === "missing_enhancement_ask" && error?.details) {
    const details = error.details
    return t("{0}：{1} +{2} 没有可用的卖单价，无法加入队列。", [
      slotLabel(String(details.slotKey || "")),
      displayHridName(String(details.itemHrid || "")),
      Number(details.enhancementLevel || 0)
    ])
  }
  const mapped = ERROR_TEXT_MAP[text]
  return mapped ? t(mapped) : text
}

/* ------------------------------ 基准 ------------------------------ */

const baselineStatus = ref("")
const baselineError = ref("")

const partyMemberText = computed(() => {
  const names = Array.isArray(partyStatus.value?.memberNames) ? partyStatus.value.memberNames : []
  return names.join(" / ")
})

const partyWarningText = computed(() =>
  partyStatus.value?.hasMismatch ? t("队伍成员或队友配置已变化，请重新点击「设为基准」后再加入或运行队列。") : ""
)

const baselineRows = computed(() => {
  const record = baseline.value
  if (!record) {
    return []
  }
  const settings = record.settings || {}
  const metrics = record.metrics || {}
  const simResult = record.simResult || {}
  const zoneHrid = String(settings.zoneHrid || "")
  const zoneName = zoneHrid
    ? actionName(zoneHrid)
    : String(simResult.zoneHrid || simResult.zoneName || "") || "-"
  const tierRaw = Number(settings.difficultyTier)
  const tierValue = Number.isFinite(tierRaw) ? tierRaw : Number(simResult.difficultyTier)
  const tierText = Number.isFinite(tierValue) ? `T${Math.max(0, Math.floor(tierValue))}` : "-"
  const hoursRaw = Number(settings.simulationTimeHours)
  const hoursValue = Number.isFinite(hoursRaw) && hoursRaw > 0 ? Math.floor(hoursRaw) : 0
  const roundsRaw = Number(settings.rounds)
  const roundsText = Number.isFinite(roundsRaw) && roundsRaw > 0 ? String(Math.floor(roundsRaw)) : "-"
  const completedRaw = Number(record.completedRounds)
  const completedText =
    Number.isFinite(completedRaw) && completedRaw > 0 ? String(Math.floor(completedRaw)) : record.simResult ? "1" : "-"
  return [
    { key: "zone", label: t("战斗区域"), value: zoneName },
    { key: "difficulty", label: t("难度"), value: tierText },
    { key: "duration", label: t("时长"), value: hoursValue > 0 ? `${hoursValue}h` : "-" },
    { key: "rounds", label: t("轮次"), value: roundsText },
    { key: "samples", label: t("完成样本数"), value: completedText },
    { key: "dps", label: "DPS", value: Format.number(Number(metrics.dps) || 0, 2) },
    { key: "profit", label: t("每日期望利润"), value: Format.money(Number(metrics.dailyNoRngProfit) || 0) },
    { key: "xp", label: t("经验/小时"), value: Format.money(Number(metrics.xpPerHour) || 0) },
    { key: "kills", label: t("击杀/小时"), value: Format.number(Number(metrics.killsPerHour) || 0, 1) }
  ]
})

async function setBaseline() {
  if (busy.value || operation.value) {
    return
  }
  baselineStatus.value = ""
  baselineError.value = ""
  queueStatus.value = ""
  localQueueError.value = ""
  operation.value = "baseline"
  try {
    const result = await store.setQueueBaselineForActivePlayer({ runSimulation: true })
    const rounds = Math.max(1, Math.floor(Number(result?.settings?.rounds ?? roundsValue.value)))
    baselineStatus.value = t("已设为基准：{0} 轮", [rounds])
    const partialError = String(queueState.value?.error || "")
    if (partialError) {
      baselineError.value = errorTextOf(partialError)
      store.activeQueueState.error = ""
    }
  } catch (error: any) {
    if (error?.code === "cancelled") {
      baselineStatus.value = t("基准模拟已停止。")
    } else {
      baselineError.value = errorTextOf(error)
    }
    // 基准失败信息已在基准卡展示，清掉底层状态里的同一份错误，避免队列卡重复显示
    store.activeQueueState.error = ""
  } finally {
    operation.value = ""
  }
}

/* ------------------------------ 队列运行 ------------------------------ */

const queueStatus = ref("")
const localQueueError = ref("")

const queueErrorText = computed(() => localQueueError.value || errorTextOf(queueState.value?.error))

const LAST_RUN_STATUS_TEXT: Record<string, string> = {
  idle: "未运行",
  running: "运行中",
  completed: "已完成",
  partial: "部分完成",
  cancelled: "已停止",
  failed: "失败"
}

const lastRunText = computed(() => {
  const status = String(queueState.value?.lastRunStatus || "idle")
  if (status === "idle") {
    return ""
  }
  const statusText = LAST_RUN_STATUS_TEXT[status] ? t(LAST_RUN_STATUS_TEXT[status]) : status
  const at = Number(queueState.value?.lastRunAt || 0)
  if (at > 0) {
    return `${t("上次运行")}：${statusText} · ${new Date(at).toLocaleString()}`
  }
  return `${t("上次运行")}：${statusText}`
})

const canRunQueue = computed(() =>
  Boolean(
    imported.value &&
      baselineSnapshot.value &&
      items.value.length > 0 &&
      !busy.value &&
      !operation.value &&
      !adding.value &&
      !partyStatus.value?.hasMismatch
  )
)

function stopRun() {
  store.stopSimulation?.()
}

async function runQueue() {
  if (busy.value || operation.value || adding.value) {
    return
  }
  queueStatus.value = ""
  localQueueError.value = ""
  operation.value = "queue"
  try {
    const rows = await store.runActiveQueue()
    const status = String(queueState.value?.lastRunStatus || "")
    if (status === "cancelled") {
      const partialCount = Array.isArray(rows) ? rows.length : 0
      queueStatus.value =
        partialCount > 0 ? t("队列运行已停止（保留 {0} 条排名）", [partialCount]) : t("队列运行已停止。")
    } else if (Array.isArray(rows) && rows.length > 0) {
      queueStatus.value = t("队列运行完成：{0} 个变体已排名", [rows.length])
    } else if (!queueState.value?.error) {
      queueStatus.value = t("尚无队列运行结果。")
    }
  } catch (error: any) {
    if (error?.code === "cancelled") {
      queueStatus.value = t("队列运行已停止。")
    } else {
      localQueueError.value = errorTextOf(error)
    }
  } finally {
    operation.value = ""
  }
}

async function removeItem(itemId: string) {
  if (busy.value) {
    return
  }
  queueStatus.value = ""
  localQueueError.value = ""
  const removed = await store.removeQueueItem(itemId)
  if (removed) {
    queueStatus.value = t("已移出队列项。")
  } else {
    localQueueError.value = t("队列正在运行或该项目已不存在，无法移出。")
  }
}

const clearModalOpen = ref(false)

function clearQueue() {
  clearModalOpen.value = false
  if (busy.value) {
    return
  }
  store.clearActiveQueue()
  queueStatus.value = t("已清空队列。")
  localQueueError.value = ""
}

/* ------------------------------ 加入队列（价格确认） ------------------------------ */

const priceModalOpen = ref(false)
const priceRows = ref<Record<string, any>[]>([])
const priceRefreshFailed = ref(false)
const priceModalError = ref("")
const methodByKey = reactive<Record<string, string>>({})
const manualDrafts = reactive<Record<string, string>>({})
const manualUnits = reactive<Record<string, string>>({})
const draftFingerprint = ref("")
const MANUAL_UNITS = ["k", "m", "b"]

function rowKey(row: Record<string, any>) {
  return `${String(row?.itemHrid || "")}|${Math.max(0, Math.floor(Number(row?.enhancementLevel || 0)))}`
}

function hasReferencePrice(row: Record<string, any>) {
  return Boolean(row?.reference && Number(row.reference.price) > 0)
}

function hasRealTargetBid(row: Record<string, any>) {
  return Boolean(row?.targetBid && Number(row.targetBid.price) > 0 && row.targetBid.source !== "ask")
}

function mirrorAvailable(row: Record<string, any>) {
  const plan = row?.mirrorPlan
  return Boolean(plan && !plan.unavailable && Number(plan.cost) > 0)
}

function defaultMethod(row: Record<string, any>) {
  if (hasReferencePrice(row)) {
    return QUEUE_PRICE_METHOD_LEFT1
  }
  if (hasRealTargetBid(row)) {
    return QUEUE_PRICE_METHOD_RIGHT1
  }
  if (mirrorAvailable(row)) {
    return QUEUE_PRICE_METHOD_MIRROR
  }
  return QUEUE_PRICE_METHOD_MANUAL
}

function effectiveMethod(row: Record<string, any>) {
  const key = rowKey(row)
  const stored = methodByKey[key]
  if (stored === QUEUE_PRICE_METHOD_MANUAL) {
    return stored
  }
  if (stored === QUEUE_PRICE_METHOD_LEFT1 && hasReferencePrice(row)) {
    return stored
  }
  if (stored === QUEUE_PRICE_METHOD_RIGHT1 && hasRealTargetBid(row)) {
    return stored
  }
  if (stored === QUEUE_PRICE_METHOD_MIRROR && mirrorAvailable(row)) {
    return stored
  }
  return defaultMethod(row)
}

function methodOptions(row: Record<string, any>) {
  const options: Array<{ value: string, label: string }> = []
  if (hasReferencePrice(row)) {
    options.push({ value: QUEUE_PRICE_METHOD_LEFT1, label: t("参考价（左一）") })
  }
  if (hasRealTargetBid(row)) {
    options.push({ value: QUEUE_PRICE_METHOD_RIGHT1, label: t("收购价（右一）") })
  }
  if (mirrorAvailable(row)) {
    options.push({ value: QUEUE_PRICE_METHOD_MIRROR, label: t("贤者之镜合成") })
  }
  options.push({ value: QUEUE_PRICE_METHOD_MANUAL, label: t("手动输入") })
  return options
}

function setMethod(row: Record<string, any>, value: string) {
  methodByKey[rowKey(row)] = value
  priceModalError.value = ""
}

function mirrorTotal(row: Record<string, any>) {
  const plan = row?.mirrorPlan || {}
  const cost = Number(plan.cost)
  if (!Number.isFinite(cost) || cost <= 0) {
    return null
  }
  const levels = Array.isArray(plan.usedBaselineLevels) ? plan.usedBaselineLevels : []
  const piece = levels.length ? Math.max(0, Number(plan.baselinePieceSaleValue) || 0) : 0
  return piece > 0 ? cost + piece : cost
}

function sourceLabel(source: unknown) {
  const value = String(source || "")
  if (value === "ask") {
    return t("精确 Ask")
  }
  if (value === "historical_ask") {
    return t("历史 Ask")
  }
  if (value === "mirror") {
    return t("镜子")
  }
  if (value === "manual") {
    return t("手动输入")
  }
  return t("官方小时均价")
}

function quoteText(row: Record<string, any>) {
  const method = effectiveMethod(row)
  if (method === QUEUE_PRICE_METHOD_MIRROR) {
    const total = mirrorTotal(row)
    return total != null ? Format.money(total) : "-"
  }
  if (method === QUEUE_PRICE_METHOD_RIGHT1) {
    return Format.money(Number(row?.targetBid?.price || 0))
  }
  if (method === QUEUE_PRICE_METHOD_LEFT1) {
    return Format.money(Number(row?.reference?.price || 0))
  }
  return "-"
}

function quoteSourceText(row: Record<string, any>) {
  const method = effectiveMethod(row)
  if (method === QUEUE_PRICE_METHOD_MIRROR) {
    const used = Array.isArray(row?.mirrorPlan?.usedBaselineLevels) ? row.mirrorPlan.usedBaselineLevels : []
    return used.length ? t("含基准件 +{0}", [used.join(", +")]) : ""
  }
  if (method === QUEUE_PRICE_METHOD_RIGHT1) {
    return row?.targetBid?.source === "bid" ? t("精确 Bid") : ""
  }
  if (method === QUEUE_PRICE_METHOD_LEFT1) {
    return sourceLabel(row?.reference?.source)
  }
  return ""
}

function onManualInput(row: Record<string, any>, event: Event) {
  const input = event.target as HTMLInputElement
  const digits = String(input.value || "").replace(/[^\d]/g, "")
  if (input.value !== digits) {
    input.value = digits
  }
  manualDrafts[rowKey(row)] = digits
  priceModalError.value = ""
}

function setManualUnit(row: Record<string, any>, unit: string) {
  manualUnits[rowKey(row)] = unit
  priceModalError.value = ""
}

function evaluateManualDraft(raw: string, unit: string) {
  const digits = String(raw || "").replace(/[^\d]/g, "")
  if (!digits) {
    return { valid: false, price: 0 }
  }
  const multiplier = unit === "m" ? 1_000_000 : unit === "b" ? 1_000_000_000 : 1_000
  const price = Number(digits) * multiplier
  if (!Number.isFinite(price) || price <= 0) {
    return { valid: false, price: 0 }
  }
  return { valid: true, price }
}

function openPriceModal(preparation: Record<string, any>) {
  priceRows.value = (Array.isArray(preparation?.rows) ? preparation.rows : []).map((row: Record<string, any>) => ({ ...row }))
  priceRefreshFailed.value = Boolean(preparation?.refreshFailed)
  priceModalError.value = ""
  draftFingerprint.value = JSON.stringify(store.activePlayer)
  Object.keys(methodByKey).forEach((key) => delete methodByKey[key])
  Object.keys(manualDrafts).forEach((key) => delete manualDrafts[key])
  Object.keys(manualUnits).forEach((key) => delete manualUnits[key])
  for (const row of priceRows.value) {
    const key = rowKey(row)
    methodByKey[key] = defaultMethod(row)
    manualDrafts[key] = ""
    manualUnits[key] = "k"
  }
  priceModalOpen.value = true
}

function closePriceModal() {
  priceModalOpen.value = false
  priceRows.value = []
  priceRefreshFailed.value = false
  priceModalError.value = ""
  draftFingerprint.value = ""
}

function confirmPriceAdd() {
  priceModalError.value = ""
  try {
    if (JSON.stringify(store.activePlayer) !== draftFingerprint.value) {
      closePriceModal()
      localQueueError.value = t("当前方案在确认期间发生变化，请重新点击「加入队列」。")
      return
    }
    const priceSelections: Record<string, any>[] = []
    for (const row of priceRows.value) {
      const key = rowKey(row)
      const method = effectiveMethod(row)
      const itemHrid = String(row?.itemHrid || "")
      const enhancementLevel = Math.max(0, Math.floor(Number(row?.enhancementLevel || 0)))
      const name = displayHridName(itemHrid)
      if (method === QUEUE_PRICE_METHOD_MANUAL) {
        const evaluation = evaluateManualDraft(manualDrafts[key] || "", manualUnits[key] || "k")
        if (!evaluation.valid) {
          priceModalError.value = t("{0} +{1}：请输入大于 0 的整数买入价。", [name, enhancementLevel])
          return
        }
        priceSelections.push({
          itemHrid,
          enhancementLevel,
          method: QUEUE_PRICE_METHOD_MANUAL,
          price: evaluation.price,
          confirmedAt: Date.now()
        })
        continue
      }
      if (method === QUEUE_PRICE_METHOD_MIRROR) {
        const plan = row?.mirrorPlan || {}
        const cost = Number(plan.cost)
        if (!Number.isFinite(cost) || cost <= 0) {
          priceModalError.value = t("{0} +{1}：贤者之镜合成方案缺价，无法计算。", [name, enhancementLevel])
          return
        }
        const inputs = (Array.isArray(plan.inputs) ? plan.inputs : []).map((input: Record<string, any>) => ({
          itemHrid: String(input?.itemHrid || ""),
          level: input?.level,
          count: input?.count,
          price: input?.price,
          source: input?.source
        }))
        const usedBaselineLevels = Array.isArray(plan.usedBaselineLevels) ? plan.usedBaselineLevels : []
        const baselinePieceSaleValue =
          usedBaselineLevels.length > 0 ? Math.max(0, Number(plan.baselinePieceSaleValue) || 0) : 0
        priceSelections.push({
          itemHrid,
          enhancementLevel,
          method: QUEUE_PRICE_METHOD_MIRROR,
          price: cost + baselinePieceSaleValue,
          mirrorPrice: plan.mirrorPrice ?? row?.mirrorPrice ?? 0,
          mirrorCount: plan.mirrorCount || 0,
          inputs,
          baselinePieceSaleValue,
          usedBaselineLevels,
          confirmedAt: Date.now()
        })
        continue
      }
      if (method === QUEUE_PRICE_METHOD_RIGHT1) {
        if (!hasRealTargetBid(row)) {
          priceModalError.value = t("{0} +{1}：收购价不可用，请改用手动输入。", [name, enhancementLevel])
          return
        }
        priceSelections.push({
          itemHrid,
          enhancementLevel,
          method: QUEUE_PRICE_METHOD_RIGHT1,
          price: row.targetBid.price,
          source: row.targetBid.source,
          confirmedAt: Date.now()
        })
        continue
      }
      if (!hasReferencePrice(row)) {
        priceModalError.value = t("{0} +{1}：参考价不可用，请改用手动输入。", [name, enhancementLevel])
        return
      }
      priceSelections.push({
        itemHrid,
        enhancementLevel,
        method: QUEUE_PRICE_METHOD_LEFT1,
        price: row.reference.price,
        source: row.reference.source,
        volume: row.reference.volume,
        marketTimestamp: row.reference.marketTimestamp,
        confirmedAt: Date.now()
      })
    }
    const added = store.addActivePlayerToQueue({ priceSelections })
    closePriceModal()
    reportAdded(added)
  } catch (error) {
    priceModalError.value = errorTextOf(error)
  }
}

function reportAdded(added: unknown) {
  const list = Array.isArray(added) ? added : []
  if (!list.length) {
    localQueueError.value = t("没有检测到配置差异（或尚未设置基准）。")
    return
  }
  queueStatus.value = t("已加入队列：{0} 个变体", [list.length])
}

async function addToQueue() {
  if (busy.value || adding.value) {
    return
  }
  queueStatus.value = ""
  localQueueError.value = ""
  adding.value = true
  try {
    const preparation = await store.prepareActivePlayerQueueAddition()
    if (preparation?.requiresConfirmation && Array.isArray(preparation.rows) && preparation.rows.length) {
      openPriceModal(preparation)
      return
    }
    const added = store.addActivePlayerToQueue()
    reportAdded(added)
  } catch (error) {
    localQueueError.value = errorTextOf(error)
  } finally {
    adding.value = false
  }
}

/* ------------------------------ 队列条目展示 ------------------------------ */

const KIND_PRIORITY: Record<string, number> = {
  equipment: 0,
  house_room: 1,
  food: 2,
  drink: 3,
  ability: 4,
  trigger: 5,
  level: 6,
  guild_buff: 7
}

function kindBadge(kind?: string) {
  switch (kind) {
    case "equipment":
      return t("装备")
    case "house_room":
      return t("房间")
    case "food":
      return t("食物")
    case "drink":
      return t("饮料")
    case "ability":
      return t("技能")
    case "trigger":
      return t("触发器")
    case "level":
      return t("专业")
    case "guild_buff":
      return t("公会增益")
    default:
      return ""
  }
}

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
  return `${changeLabel(change)}: ${changeValue(change, "before")} → ${changeValue(change, "after")}`
}

function singleChangeName(change: QueueChangeDetail) {
  switch (change.kind) {
    case "level": {
      const before = Number(change.beforeLevel) || 0
      const after = Number(change.afterLevel) || 0
      return `${skillName(String(change.key || ""))} Lv.${before}→Lv.${after}`
    }
    case "house_room": {
      const before = Number(change.beforeLevel) || 0
      const after = Number(change.afterLevel) || 0
      return `${houseRoomName(String(change.roomHrid || ""))} Lv.${before}→Lv.${after}`
    }
    case "guild_buff": {
      const before = Number(change.beforeLevel) || 0
      const after = Number(change.afterLevel) || 0
      return `${changeLabel(change)} Lv.${before}→Lv.${after}`
    }
    case "equipment": {
      const beforeHrid = String(change.beforeItemHrid || "")
      const afterHrid = String(change.afterItemHrid || "")
      const beforeEnh = Math.max(0, Math.floor(Number(change.beforeEnhancementLevel || 0)))
      const afterEnh = Math.max(0, Math.floor(Number(change.afterEnhancementLevel || 0)))
      if (beforeHrid && afterHrid && beforeHrid === afterHrid) {
        return `${displayHridName(beforeHrid)} +${beforeEnh}→+${afterEnh}`
      }
      if (afterHrid) {
        const prefix = beforeHrid ? `${displayHridName(beforeHrid)}(+${beforeEnh}) → ` : ""
        return `${prefix}${displayHridName(afterHrid)}(+${afterEnh})`
      }
      if (beforeHrid) {
        return `${displayHridName(beforeHrid)}(+${beforeEnh}) → ${t("空")}`
      }
      return ""
    }
    case "ability": {
      const beforeHrid = String(change.beforeAbilityHrid || "")
      const afterHrid = String(change.afterAbilityHrid || "")
      const beforeLevel = Math.max(1, Math.floor(Number(change.beforeLevel || 1)))
      const afterLevel = Math.max(1, Math.floor(Number(change.afterLevel || 1)))
      if (beforeHrid && afterHrid && beforeHrid === afterHrid) {
        return `${displayHridName(beforeHrid)} Lv.${beforeLevel}→Lv.${afterLevel}`
      }
      if (afterHrid) {
        return `${displayHridName(afterHrid)} Lv.${afterLevel}`
      }
      if (beforeHrid) {
        return `${displayHridName(beforeHrid)} Lv.${beforeLevel}`
      }
      return changeLabel(change)
    }
    case "food":
    case "drink": {
      const hrid = String(change.afterItemHrid || change.beforeItemHrid || "")
      return hrid ? displayHridName(hrid) : changeLabel(change)
    }
    case "trigger":
      return `${t("触发器")} ${displayHridName(String(change.targetHrid || ""))}`
    default:
      return changeLabel(change)
  }
}

function deriveItemName(changes: QueueChangeDetail[], item: Record<string, any>, index: number) {
  const fallback = String(item?.name || "") || t("队列项 {0}", [index + 1])
  if (!Array.isArray(changes) || !changes.length) {
    return fallback
  }
  const sorted = [...changes].sort(
    (left, right) => (KIND_PRIORITY[left.kind || ""] ?? 99) - (KIND_PRIORITY[right.kind || ""] ?? 99)
  )
  const names = Array.from(new Set(sorted.map(singleChangeName).filter((name) => Boolean(String(name || "").trim()))))
  if (!names.length) {
    return fallback
  }
  if (names.length === 1) {
    return names[0]
  }
  return `${names[0]} +${names.length - 1}`
}

function formatVolume(value: unknown) {
  const volume = Number(value || 0)
  return volume > 0 ? Format.number(volume, 0) : t("未知")
}

function formatDataTime(timestampSeconds: unknown) {
  const timestamp = Number(timestampSeconds || 0)
  return timestamp > 0 ? new Date(timestamp * 1000).toLocaleString() : t("未知")
}

function formatCostWarning(warning: Record<string, any>) {
  const slot = slotLabel(String(warning?.slotKey || ""))
  const item = displayHridName(String(warning?.itemHrid || ""))
  const level = Number(warning?.enhancementLevel || 0)
  const price = Format.money(Number(warning?.price || 0))
  if (warning?.code === "historical_ask") {
    return t("{0}：{1} +{2} 使用历史 Ask {3}（成交量 {4}，数据时间 {5}）", [
      slot,
      item,
      level,
      price,
      formatVolume(warning?.volume),
      formatDataTime(warning?.marketTimestamp)
    ])
  }
  if (warning?.code === "confirmed_hourly_average") {
    return t("{0}：{1} +{2} 使用已确认的小时成交均价 {3}（成交量 {4}，数据时间 {5}）", [
      slot,
      item,
      level,
      price,
      formatVolume(warning?.volume),
      formatDataTime(warning?.marketTimestamp)
    ])
  }
  if (warning?.code === "manual_price") {
    return t("{0}：{1} +{2} 使用手动输入的价格 {3}，该价格未经市场数据验证。", [slot, item, level, price])
  }
  return t("{0}：{1} +{2} 没有精确买卖价，出售价值按 0 计算。", [slot, item, level])
}

function buildPriceLines(item: Record<string, any>) {
  const selections = Array.isArray(item?.priceSelections) ? item.priceSelections : []
  if (!selections.length) {
    return []
  }
  const rows: Record<string, any>[] = []
  for (const selection of selections) {
    const selectionItemHrid = String(selection?.itemHrid || "")
    const level = Number(selection?.enhancementLevel || 0)
    const method = String(selection?.method || QUEUE_PRICE_METHOD_LEFT1)
    const itemName = displayHridName(selectionItemHrid)
    if (method === QUEUE_PRICE_METHOD_MIRROR) {
      const inputs: Record<string, any>[] = (Array.isArray(selection?.inputs) ? selection.inputs : []).map(
        (input: Record<string, any>) => {
          const inputItemHrid = String(input?.itemHrid || selection?.itemHrid || "")
          return {
            itemName:
              inputItemHrid && inputItemHrid !== selectionItemHrid ? displayHridName(inputItemHrid) : "",
            level: Number(input?.level || 0),
            count: Math.max(1, Number(input?.count || 1)),
            price: Format.money(Number(input?.price || 0)),
            manual: String(input?.source || "") === "manual"
          }
        }
      )
      const usedBaselineLevels = Array.isArray(selection?.usedBaselineLevels) ? selection.usedBaselineLevels : []
      const rawBaselinePieceSaleValue = Number(selection?.baselinePieceSaleValue)
      if (
        usedBaselineLevels.length > 0 &&
        selection?.baselinePieceSaleValue != null &&
        Number.isFinite(rawBaselinePieceSaleValue)
      ) {
        inputs.unshift({
          baselinePiece: true,
          itemName: "",
          level: Math.max(0, Math.floor(Number(usedBaselineLevels[0] || 0))),
          count: 1,
          price: rawBaselinePieceSaleValue > 0 ? Format.money(rawBaselinePieceSaleValue) : "",
          manual: false,
          baselinePieceMissingPrice: !(rawBaselinePieceSaleValue > 0)
        })
      }
      const baselineUsedText =
        usedBaselineLevels.length > 0 ? t("用基准 +{0} 顶替", [usedBaselineLevels.join(", +")]) : ""
      rows.push({
        kind: "mirror",
        itemName,
        level,
        methodLabel: t("镜子"),
        mirrorCount: Number(selection?.mirrorCount || 0),
        mirrorPrice: Format.money(Number(selection?.mirrorPrice || 0)),
        inputs,
        total: Format.money(Number(selection?.price || 0)),
        baselineUsedText
      })
      continue
    }
    if (method === QUEUE_PRICE_METHOD_MANUAL) {
      rows.push({
        kind: "manual",
        itemName,
        level,
        methodLabel: t("手动"),
        price: Format.money(Number(selection?.price || 0))
      })
      continue
    }
    rows.push({
      kind: "reference",
      itemName,
      level,
      methodLabel: method === QUEUE_PRICE_METHOD_RIGHT1 ? t("右一价") : t("左一价"),
      price: Format.money(Number(selection?.price || 0))
    })
  }
  return rows
}

const itemRows = computed(() => {
  const base = baselineSnapshot.value
  if (!base) {
    return []
  }
  return items.value.map((item, index) => {
    const summary = computeQueueChangeSummary(base, item?.snapshot || {}) as Record<string, any>
    const changes: QueueChangeDetail[] = Array.isArray(summary?.changes) ? summary.changes : []
    const displayName = deriveItemName(changes, item, index)
    const badges = Array.from(new Set(changes.map((change) => kindBadge(change.kind)).filter(Boolean)))
    const detailLines = changes.map(formatChangeLine)
    const warnings = (Array.isArray(item?.costWarnings) ? item.costWarnings : []).map(
      (warning: Record<string, any>, warningIndex: number) => ({
        key: [warning?.code || "warning", warning?.slotKey || "slot", warningIndex].join("-"),
        text: formatCostWarning(warning)
      })
    )
    return {
      id: String(item?.id || index),
      displayName,
      badges,
      detailLines,
      priceLines: buildPriceLines(item),
      warnings
    }
  })
})

/* ------------------------------ 最近排名 ------------------------------ */

function signedPercentText(value: unknown) {
  if (value == null) {
    return "-"
  }
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) {
    return "-"
  }
  return `${numeric >= 0 ? "+" : ""}${Format.number(numeric, 1)}%`
}

function deltaClass(value: number | null) {
  if (value == null || !Number.isFinite(value) || value === 0) {
    return ""
  }
  return value > 0 ? "is-positive" : "is-negative"
}

const rankRows = computed(() => {
  if (!ranking.value.length) {
    return []
  }
  return ranking.value.map((row, index) => {
    const changes: QueueChangeDetail[] = Array.isArray(row?.changeDetails) ? row.changeDetails : []
    const name = deriveItemName(changes, { name: row?.label }, index)
    const dailyValue = Number(row?.metrics?.dailyNoRngProfit ?? row?.dailyNoRngProfitPerDay ?? 0)
    const deltaDpsRaw = row?.deltaDpsPct ?? row?.deltas?.dps?.pct
    const deltaProfitRaw = row?.deltaProfitPct ?? row?.deltas?.dailyNoRngProfit?.pct
    const deltaDps = deltaDpsRaw == null || !Number.isFinite(Number(deltaDpsRaw)) ? null : Number(deltaDpsRaw)
    const deltaProfit =
      deltaProfitRaw == null || !Number.isFinite(Number(deltaProfitRaw)) ? null : Number(deltaProfitRaw)
    return {
      key: `${String(row?.id || index)}-${index}`,
      rank: Number(row?.rank) || index + 1,
      name,
      score: Format.number(Number(row?.finalScore || 0), 1),
      daily: Format.money(dailyValue),
      deltaDps,
      deltaProfit,
      deltaDpsText: signedPercentText(deltaDpsRaw),
      deltaProfitText: signedPercentText(deltaProfitRaw)
    }
  })
})

/* ------------------------------ 生命周期 ------------------------------ */

onMounted(() => {
  if (!targetHrid.value) {
    const list = params.value.useDungeon ? store.options?.dungeons || [] : store.options?.zones || []
    targetHrid.value = String(list[0]?.hrid || "")
  }
  const priceLoading = store.ensureMarketPricesLoaded?.()
  if (priceLoading && typeof priceLoading.catch === "function") {
    priceLoading.catch((error: unknown) => {
      console.warn("[queue] market prices unavailable", error)
    })
  }
})
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <div class="title-row">
          <h1 class="tool-title">
            {{ t("队列") }}
          </h1>
          <HelpTip class="title-help" :text="t('#队列说明')" />
        </div>
      </div>
      <div class="tool-head-actions">
        <ClearCharacterData />
      </div>
    </header>

    <!-- 目标场景 -->
    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("目标场景") }}
        </h2>
        <div class="tool-head-actions">
          <ResetParamsButton @reset="resetParams" />
          <button type="button" class="tool-btn is-primary" :disabled="running || importing" @click="importPlayers">
            {{ importing ? t("导入中…") : t("导入角色数据") }}
          </button>
        </div>
      </div>
      <form class="filter-bar" @submit.prevent>
        <label class="tool-field">
          <span class="tool-label">{{ t("角色") }}</span>
          <ToolSelect v-model="activePlayerIdValue" :options="playerOptions" :disabled="running" />
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("场景类型") }}</span>
          <ToolSelect v-model="targetModeValue" :options="targetModeOptions" :disabled="running" />
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ params.useDungeon ? t("目标地下城") : t("目标区域") }}</span>
          <ToolSelect v-model="targetHrid" :options="targetOptions" :disabled="running" />
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("难度") }}</span>
          <ToolSelect v-model="difficultyValue" :options="difficultyOptions" :disabled="running" />
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("模拟时长（小时）") }}</span>
          <input
            class="tool-input is-num"
            type="number"
            min="1"
            max="168"
            step="1"
            :value="hoursDraft"
            :disabled="running"
            @input="commitHours(($event.target as HTMLInputElement).value)"
            @blur="resetHoursDraft"
          >
        </label>
      </form>
      <p v-if="importSummary" class="tool-tag is-brass">
        {{ importSummary }}
      </p>
      <p v-if="importError" class="calc-error">
        {{ importError }}
      </p>
      <p v-else-if="!imported" class="tool-hint">
        {{ t("尚未导入当前角色，点击右上角「导入角色数据」") }}
      </p>
      <p v-else class="tool-hint">
        {{ t("当前角色：{0} · {1} T{2}", [activePlayerName, targetHrid ? actionName(targetHrid) : "-", params.difficultyTier || 0]) }}
      </p>
      <ScriptInstallHint />
    </section>

    <!-- 基准 -->
    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("基准") }}
        </h2>
        <div class="head-actions">
          <span v-if="partyMemberText" class="tool-tag">{{ t("冻结队伍：{0}", [partyMemberText]) }}</span>
          <button
            type="button"
            class="tool-btn is-primary"
            :disabled="busy || Boolean(operation) || !imported || !targetHrid"
            @click="setBaseline"
          >
            {{ operation === "baseline" ? t("基准模拟中…") : t("设为基准") }}
          </button>
        </div>
      </div>
      <template v-if="baseline">
        <div class="kpi-grid">
          <div v-for="row in baselineRows" :key="row.key" class="kpi">
            <span class="kpi-label">{{ row.label }}</span>
            <strong class="kpi-value">{{ row.value }}</strong>
          </div>
        </div>
        <p class="tool-hint">
          {{ t("多轮稳健聚合：模拟器按当前轮次运行多次，并用去极值后的均值与中位数融合。") }}
        </p>
        <p v-if="!baseline.simResult" class="calc-error">
          {{ t("基准收益尚未计算，请点击「设为基准」运行基准模拟。") }}
        </p>
        <p v-if="roundsChangedSinceBaseline" class="tool-hint is-warning-text">
          {{ t("轮数已变化，建议重新点击「设为基准」以刷新基准样本。") }}
        </p>
      </template>
      <p v-else class="tool-hint">
        {{ t("尚未设置基准，请先点击「设为基准」。") }}
      </p>
      <p v-if="partyWarningText" class="calc-error">
        {{ partyWarningText }}
      </p>
      <p v-if="baselineStatus" class="tool-tag is-brass">
        {{ baselineStatus }}
      </p>
      <p v-if="baselineError" class="calc-error">
        {{ baselineError }}
      </p>
    </section>

    <!-- 队列设置 -->
    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("队列设置") }}
        </h2>
        <span class="tool-tag">{{ t("当前轮次：{0} 轮", [roundsValue]) }}</span>
      </div>
      <form class="filter-bar is-settings" @submit.prevent>
        <label class="tool-field">
          <span class="tool-label">{{ t("轮数") }}</span>
          <input
            class="tool-input is-num"
            type="number"
            :min="QUEUE_MULTI_ROUND_MIN_ROUNDS"
            :max="QUEUE_MULTI_ROUND_MAX_ROUNDS"
            step="1"
            :value="roundsDraft"
            :disabled="running"
            :aria-invalid="!roundsValid"
            @input="commitRounds(($event.target as HTMLInputElement).value)"
            @blur="resetRoundsDraft"
          >
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("执行方式") }}</span>
          <ToolSelect v-model="executionModeValue" :options="executionOptions" :disabled="running" />
        </label>
      </form>
      <p class="tool-hint">
        {{ t("基准与队列项共享同一组随机种子逐轮配对；建议至少 10 轮，常用 20–30 轮。") }}
      </p>
      <p v-if="!roundsValid" class="calc-error">
        {{ t("轮数须为 {0}–{1} 之间的整数。", [QUEUE_MULTI_ROUND_MIN_ROUNDS, QUEUE_MULTI_ROUND_MAX_ROUNDS]) }}
      </p>
    </section>

    <!-- 队列列表 -->
    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("队列列表") }}
        </h2>
        <div class="head-actions">
          <span class="tool-tag">{{ t("条目：{0}", [items.length]) }}</span>
          <button type="button" class="tool-btn is-primary" :disabled="busy || adding" @click="addToQueue">
            {{ adding ? t("检查市场价中…") : t("加入队列") }}
          </button>
          <button v-if="!running" type="button" class="tool-btn is-primary" :disabled="!canRunQueue" @click="runQueue">
            {{ t("运行队列") }}
          </button>
          <button v-else type="button" class="tool-btn is-ghost" @click="stopRun">
            {{ t("停止") }}
          </button>
          <button
            type="button"
            class="tool-btn is-ghost"
            :disabled="running || !items.length"
            @click="clearModalOpen = true"
          >
            {{ t("清空队列") }}
          </button>
        </div>
      </div>

      <div v-if="running" class="progress">
        <div class="progress-track">
          <div class="progress-fill" :style="{ width: `${progressPercent}%` }" />
        </div>
        <span class="progress-text">{{ progressPercent }}%</span>
      </div>
      <p v-if="running" class="run-phase">
        {{ operation === "baseline" ? t("正在运行基准模拟…") : t("正在运行队列…") }}
      </p>
      <p v-if="lastRunText && !running" class="run-meta">
        {{ lastRunText }}
      </p>
      <p v-if="queueErrorText" class="calc-error">
        {{ queueErrorText }}
      </p>
      <p v-if="queueStatus" class="tool-tag is-brass">
        {{ queueStatus }}
      </p>
      <p v-if="!baseline" class="tool-hint">
        {{ t("请先设置基准，再加入并运行队列。") }}
      </p>
      <p v-else-if="!itemRows.length" class="tool-hint">
        {{ t("队列为空。先设置基准，再修改角色配置（可由优化器应用结果产生差异）后点击「加入队列」。") }}
      </p>
      <div v-else class="queue-list">
        <article v-for="item in itemRows" :key="item.id" class="queue-item">
          <div class="queue-item-head">
            <strong class="queue-item-name">{{ item.displayName }}</strong>
            <span v-for="badge in item.badges" :key="badge" class="tool-tag">{{ badge }}</span>
            <button
              type="button"
              class="tool-btn is-ghost is-sm queue-item-remove"
              :disabled="running"
              @click="removeItem(item.id)"
            >
              {{ t("移出队列") }}
            </button>
          </div>
          <p v-for="warning in item.warnings" :key="warning.key" class="queue-warning">
            {{ warning.text }}
          </p>
          <div v-if="item.priceLines.length" class="price-lines">
            <div v-for="(row, index) in item.priceLines" :key="`${item.id}-price-${index}`" class="price-line">
              <div class="price-line-head">
                <span class="price-item">{{ row.itemName }}</span>
                <span class="price-level">+{{ row.level }}</span>
                <span class="tool-tag">{{ row.methodLabel }}</span>
              </div>
              <template v-if="row.kind === 'mirror'">
                <div class="price-line-meta">
                  <span>{{ t("镜子数量") }} ×{{ row.mirrorCount }}</span>
                  <span>{{ t("镜子价格") }} <b class="mono">{{ row.mirrorPrice }}</b></span>
                </div>
                <ul class="price-inputs">
                  <li v-for="(input, inputIndex) in row.inputs" :key="inputIndex" class="price-input">
                    <span v-if="input.itemName" class="price-input-name">{{ input.itemName }}</span>
                    <span v-if="input.baselinePiece" class="tool-tag">{{ t("基准件") }}</span>
                    <span>+{{ input.level }}</span>
                    <span>×</span>
                    <span>{{ input.count }}</span>
                    <span>·</span>
                    <span v-if="input.baselinePieceMissingPrice" class="queue-warning-inline">
                      {{ t("无市场价，未计入") }}
                    </span>
                    <span v-else class="mono">{{ input.price }}</span>
                    <span v-if="input.manual" class="tool-tag">{{ t("手动") }}</span>
                  </li>
                </ul>
                <div class="price-line-total">
                  <span>{{ t("合计") }} <b class="mono">{{ row.total }}</b></span>
                  <span v-if="row.baselineUsedText" class="price-baseline-used">{{ row.baselineUsedText }}</span>
                </div>
              </template>
              <div v-else class="price-line-total">
                <span>{{ t("价格") }} <b class="mono">{{ row.price }}</b></span>
              </div>
            </div>
          </div>
          <ul class="change-lines">
            <li v-for="(line, lineIndex) in item.detailLines" :key="lineIndex">{{ line }}</li>
          </ul>
        </article>
      </div>

      <div v-if="rankRows.length" class="rank-wrap">
        <span class="section-label">{{ t("最近排名") }}</span>
        <div class="table-scroll">
          <table class="rank-table">
            <thead>
              <tr>
                <th>{{ t("排名") }}</th>
                <th>{{ t("变体") }}</th>
                <th class="is-num">{{ t("综合分") }}</th>
                <th class="is-num">{{ t("每日期望利润") }}</th>
                <th class="is-num">ΔDPS</th>
                <th class="is-num">{{ t("Δ日利润") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rankRows" :key="row.key">
                <td class="rank-no">#{{ row.rank }}</td>
                <td class="rank-name">{{ row.name }}</td>
                <td class="is-num mono">{{ row.score }}</td>
                <td class="is-num mono">{{ row.daily }}</td>
                <td class="is-num mono" :class="deltaClass(row.deltaDps)">{{ row.deltaDpsText }}</td>
                <td class="is-num mono" :class="deltaClass(row.deltaProfit)">{{ row.deltaProfitText }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- 价格确认弹窗 -->
    <ToolModal :open="priceModalOpen" :title="t('选择目标装备价格')" width="min(920px, 94vw)" @close="closePriceModal">
      <div class="price-modal">
        <p class="tool-hint">
          {{ t("每个变化装备行可选择参考价、右一价、贤者之镜合成或手动输入。确认前请逐行核对。") }}
        </p>
        <p v-if="priceRefreshFailed" class="calc-error">
          {{ t("官方市场数据刷新失败，请核对下方备用价格的来源和数据时间。") }}
        </p>
        <p v-if="priceModalError" class="calc-error">
          {{ priceModalError }}
        </p>
        <div class="price-modal-list">
          <div v-for="row in priceRows" :key="rowKey(row)" class="price-modal-row">
            <div class="price-modal-equip">
              <strong>{{ displayHridName(String(row.itemHrid || "")) }}</strong>
              <span class="price-level">+{{ Number(row.enhancementLevel || 0) }}</span>
            </div>
            <div class="price-modal-body">
              <div class="tool-field price-modal-field">
                <span class="tool-label">{{ t("定价方式") }}</span>
                <ToolSelect
                  :model-value="effectiveMethod(row)"
                  :options="methodOptions(row)"
                  @update:model-value="(value: string) => setMethod(row, value)"
                />
              </div>
              <div v-if="effectiveMethod(row) === QUEUE_PRICE_METHOD_MANUAL" class="price-modal-field">
                <span class="tool-label">{{ t("买入价") }}</span>
                <div class="manual-price-row">
                  <input
                    class="tool-input is-num"
                    type="text"
                    inputmode="numeric"
                    autocomplete="off"
                    :placeholder="t('仅数字')"
                    :value="manualDrafts[rowKey(row)] || ''"
                    @input="onManualInput(row, $event)"
                  >
                  <div class="unit-group" role="group">
                    <button
                      v-for="unit in MANUAL_UNITS"
                      :key="unit"
                      type="button"
                      class="unit-btn"
                      :class="{ 'is-active': (manualUnits[rowKey(row)] || 'k') === unit }"
                      @click="setManualUnit(row, unit)"
                    >
                      {{ unit }}
                    </button>
                  </div>
                </div>
              </div>
              <div v-else class="price-modal-field">
                <span class="tool-label">{{ t("价格") }}</span>
                <div class="quote-line">
                  <strong class="mono">{{ quoteText(row) }}</strong>
                  <span v-if="quoteSourceText(row)" class="quote-source">{{ quoteSourceText(row) }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <button type="button" class="tool-btn is-ghost" @click="closePriceModal">
          {{ t("取消") }}
        </button>
        <button type="button" class="tool-btn is-primary" @click="confirmPriceAdd">
          {{ t("确认并加入队列") }}
        </button>
      </template>
    </ToolModal>

    <!-- 清空确认 -->
    <ToolModal :open="clearModalOpen" :title="t('清空队列')" width="min(420px, 92vw)" @close="clearModalOpen = false">
      <p class="tool-hint">
        {{ t("将清空队列中的所有条目，无法恢复。") }}
      </p>
      <template #footer>
        <button type="button" class="tool-btn is-ghost" @click="clearModalOpen = false">
          {{ t("取消") }}
        </button>
        <button type="button" class="tool-btn is-primary" @click="clearQueue">
          {{ t("清空队列") }}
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

.head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.filter-bar {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px 14px;
  align-items: end;
}

.filter-bar.is-settings {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

/* 站内默认 .tool-label 是等宽大写英文样式，中文标签沿用会字距不齐，这里统一成正文字体 */
.filter-bar .tool-label {
  font-family: var(--font-ui);
  font-size: 12px;
  letter-spacing: 0.06em;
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

.tool-hint.is-warning-text {
  color: var(--brass);
}

.calc-error {
  color: var(--tool-down, #d9534f);
  word-break: break-word;
}

.tool-card-head .tool-btn,
.tool-tag {
  white-space: nowrap;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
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
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text);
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

.run-phase,
.run-meta {
  margin: 8px 0 0;
  font-size: 12.5px;
  line-height: 1.5;
}

.run-phase {
  color: var(--text-2);
}

.run-meta {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--text-3);
}

.queue-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}

.queue-item {
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
}

.queue-item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.queue-item-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
}

.queue-item-remove {
  margin-left: auto;
}

.queue-warning {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--brass);
  word-break: break-word;
}

.queue-warning-inline {
  color: var(--brass);
}

.price-lines {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
}

.price-line {
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface-1);
}

.price-line-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  line-height: 1.5;
}

.price-item {
  font-weight: 600;
  color: var(--text);
}

.price-level {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-3);
}

.price-line-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-3);
}

.price-inputs {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}

.price-input {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
}

.price-input-name {
  color: var(--text-3);
}

.price-line-total {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px dashed var(--line);
  font-size: 12.5px;
  color: var(--text-2);
}

.price-line-total b {
  font-weight: 600;
  color: var(--text);
}

.price-baseline-used {
  color: var(--brass);
}

.mono {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.change-lines {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-ui);
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text-2);
}

.change-lines li {
  white-space: pre-wrap;
  word-break: break-word;
}

.rank-wrap {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--line);
}

.section-label {
  display: block;
  font-size: 11.5px;
  letter-spacing: 0.06em;
  color: var(--text-3);
}

.table-scroll {
  margin-top: 8px;
  overflow-x: auto;
}

.rank-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  line-height: 1.5;
}

.rank-table th {
  padding: 6px 8px 6px 0;
  border-bottom: 1px solid var(--line);
  font-family: var(--font-ui);
  font-size: 11.5px;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-align: left;
  white-space: nowrap;
  color: var(--text-3);
}

.rank-table td {
  padding: 6px 8px 6px 0;
  border-bottom: 1px solid var(--line);
  color: var(--text-2);
  white-space: nowrap;
}

.rank-table th.is-num,
.rank-table td.is-num {
  text-align: right;
}

.rank-no {
  font-family: var(--font-mono);
  font-weight: 600;
  color: var(--text);
}

.rank-name {
  white-space: normal;
  word-break: break-word;
  color: var(--text);
}

.rank-table td.is-positive {
  color: var(--brass);
}

.rank-table td.is-negative {
  color: var(--tool-down, #d9534f);
}

/* ---------------- 价格确认弹窗 ---------------- */

.price-modal {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.price-modal-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 4px;
}

.price-modal-row {
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
}

.price-modal-equip {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 13px;
  color: var(--text);
}

.price-modal-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px 14px;
  margin-top: 8px;
}

.price-modal-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.price-modal-field .tool-label {
  font-family: var(--font-ui);
  font-size: 11.5px;
  letter-spacing: 0.06em;
  color: var(--text-3);
}

.manual-price-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.unit-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--line);
  border-radius: 8px;
}

.unit-btn {
  min-width: 28px;
  height: 28px;
  padding: 0 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.unit-btn.is-active {
  background: var(--brass);
  color: var(--surface-1);
}

.quote-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-height: 36px;
  font-size: 13px;
  color: var(--text);
}

.quote-source {
  font-size: 11.5px;
  color: var(--text-3);
}

@media (max-width: 900px) {
  .filter-bar,
  .filter-bar.is-settings {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 520px) {
  .filter-bar,
  .filter-bar.is-settings,
  .price-modal-body {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

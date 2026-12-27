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
import * as Format from "@/tools/utils/format"
import { resolveCombatIconHrid } from "@/tools/utils/game"
import { useTrans } from "@/locales"
import { unwrapStationSnapshot } from "@/tools/vendor/foodOptimizerBridge"
import {
  applyBudgetTarget,
  BUDGET_OPTIMIZER_DEFAULT_BAND_RATIO,
  BUDGET_OPTIMIZER_EVIDENCE_BAND_FREE,
  BUDGET_OPTIMIZER_MAX_CHAIN_STEPS,
  BUDGET_OPTIMIZER_MAX_MAX_LEVEL_UP,
  BUDGET_OPTIMIZER_MAX_SIMULATION_HOURS,
  BUDGET_OPTIMIZER_MIN_CHAIN_STEPS,
  BUDGET_OPTIMIZER_MIN_MAX_LEVEL_UP,
  BUDGET_OPTIMIZER_MIN_SIMULATION_HOURS,
  BUDGET_OPTIMIZER_OBJECTIVE_DPS,
  BUDGET_OPTIMIZER_OBJECTIVE_PROFIT,
  BUDGET_OPTIMIZER_OBJECTIVE_XP,
  BUDGET_OPTIMIZER_PRESET_FAST,
  BUDGET_OPTIMIZER_PRESET_FINE,
  BUDGET_OPTIMIZER_PRESET_STANDARD,
  BUDGET_OPTIMIZER_STEP_CANDIDATES_LIMIT,
  BUDGET_OPTIMIZER_STEP_LIMIT_MODE_CUSTOM,
  BUDGET_OPTIMIZER_STEP_LIMIT_MODE_PRESET,
  BUDGET_OPTIMIZER_STEP_LIMIT_MODE_UNLIMITED,
  BUDGET_OPTIMIZER_STEP_LIMIT_PRESETS,
  BUDGET_OPTIMIZER_STOP_CANCELLED,
  BUDGET_OPTIMIZER_STOP_EXHAUSTED,
  BUDGET_OPTIMIZER_STOP_SIGNIFICANCE,
  BUDGET_OPTIMIZER_STOP_STEP_LIMIT,
  budgetOptimizerBusy,
  getBudgetOptimizerStore,
  isValidBudgetOptimizerSettings,
  resolveBudgetEvidenceBand,
  resolveBudgetHigh,
  resolveBudgetObjectiveMetricKey,
  RUN_SCOPE_SINGLE
} from "@/tools/vendor/budgetOptimizerBridge"

interface BudgetTargetParams {
  useDungeon: boolean
  zoneHrid: string
  dungeonHrid: string
  difficultyTier: number
}

/** 目标场景（区域/地下城 + 难度）：与食物优化器同款，独立于参考站页面持久化 */
const DEFAULT_PARAMS: BudgetTargetParams = {
  useDungeon: false,
  zoneHrid: "",
  dungeonHrid: "",
  difficultyTier: 0
}

interface EffectRecord {
  type?: string
  slotKey?: string
  itemHrid?: string
  enhancementLevel?: number
  abilityHrid?: string
  level?: number
  roomHrid?: string
}

interface CandidateRecord {
  id?: string
  groupKey?: string
  kind?: string
  label?: string
  fromLabel?: string
  toLabel?: string
  effect?: EffectRecord | null
  fromEffect?: EffectRecord | null
  cost?: number
  deltaObjective?: number | null
  deltaDps?: number | null
  refined?: boolean
  manaRegression?: boolean
  significant?: boolean
}

interface StepRecord {
  index?: number
  candidate?: CandidateRecord
  cost?: number
  deltaObjective?: number | null
  deltaDps?: number | null
  se?: number | null
  remainingBudgetAfter?: number
  elapsedSeconds?: number
  candidatesSnapshot?: { candidates?: CandidateRecord[], total?: number, truncated?: number }
}

const t = useTrans()
const { requestImport } = useMainSiteImport()
const gameStore = useGameStore()
const store = getBudgetOptimizerStore()

const { params, reset: resetParams } = useToolParams("budget-optimizer-params", DEFAULT_PARAMS)
if (typeof params.value.useDungeon !== "boolean") {
  params.value.useDungeon = DEFAULT_PARAMS.useDungeon
}
if (typeof params.value.difficultyTier !== "number") {
  params.value.difficultyTier = 0
}

/* ------------------------------ 状态与选项 ------------------------------ */

const settings = computed<Record<string, any>>(() => store.budgetOptimizer?.settings || {})
const runtime = computed<Record<string, any>>(() => store.budgetOptimizer?.runtime || {})
const results = computed<Record<string, any>>(() => store.budgetOptimizer?.results || {})
const running = computed(() => Boolean(runtime.value.isRunning))
const busy = computed(() => Boolean(budgetOptimizerBusy(store)))
const stale = computed(() => Boolean(store.budgetOptimizerReportStale))
const hasResults = computed(() => Boolean(results.value?.createdAt))
/** 停止收尾窗口：isRunning 已置假、取消报告尚未回填 */
const stopping = computed(() => !running.value && !hasResults.value && Boolean(runtime.value.serviceRunInFlight))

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

/* ------------------------------ 名称解析 ------------------------------ */

/**
 * 展示名一律读本站已加载的游戏数据（与食物优化器同源）：参考站的数据桥在模块导入时
 * 就固化了快照，主站页面静态引用它时游戏数据尚未绑定，只会拿到空表并回退成 hrid。
 */
const gameData = computed<Record<string, any>>(() => (gameStore.gameData as Record<string, any>) || {})

function pickName(mapKey: string, hrid: string) {
  const name = gameData.value?.[mapKey]?.[hrid]?.name
  return name ? t(String(name)) : hrid
}

function itemName(hrid: string) {
  return pickName("itemDetailMap", hrid)
}

function abilityName(hrid: string) {
  return pickName("abilityDetailMap", hrid)
}

function roomName(hrid: string) {
  return pickName("houseRoomDetailMap", hrid)
}

function actionName(hrid: string) {
  return pickName("actionDetailMap", hrid)
}

function slotName(slotKey: string) {
  const key = slotKey === "weapon" ? "main_hand" : slotKey.replace(/^\/equipment_types\//, "")
  const name = gameData.value?.equipmentTypeDetailMap?.[`/equipment_types/${key}`]?.name
  if (name) {
    return t(String(name))
  }
  return key
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

/* ------------------------------ 目标同步 ------------------------------ */

watch(
  () => [params.value.useDungeon, targetHrid.value, params.value.difficultyTier],
  () => {
    if (!targetHrid.value) {
      const list = params.value.useDungeon ? store.options?.dungeons || [] : store.options?.zones || []
      const first = String(list[0]?.hrid || "")
      if (first) {
        targetHrid.value = first
      }
      return
    }
    const applied = Math.min(params.value.difficultyTier || 0, maxDifficulty.value)
    if (applied !== params.value.difficultyTier) {
      params.value.difficultyTier = applied
      return
    }
    applyBudgetTarget(store, {
      useDungeon: params.value.useDungeon,
      targetHrid: targetHrid.value,
      difficultyTier: applied
    })
    store.setRunScope?.(RUN_SCOPE_SINGLE)
  },
  { immediate: true }
)

/* ------------------------------ 设置草稿 ------------------------------ */

function toMillions(value: unknown) {
  const millions = Number(value) / 1_000_000
  return Number.isFinite(millions) ? String(millions) : ""
}

const budgetDraft = ref(toMillions(settings.value.budgetCoins))
const hoursDraft = ref(String(settings.value.simulationHours ?? ""))
const maxLevelUpDraft = ref(String(settings.value.maxLevelUp ?? ""))
const maxChainStepsDraft = ref(String(settings.value.maxChainSteps ?? ""))

watch(
  settings,
  (value) => {
    budgetDraft.value = toMillions(value.budgetCoins)
    hoursDraft.value = String(value.simulationHours ?? "")
    maxLevelUpDraft.value = String(value.maxLevelUp ?? "")
    maxChainStepsDraft.value = String(value.maxChainSteps ?? "")
  },
  { deep: true }
)

const draftCoins = computed(() => {
  const value = Number(budgetDraft.value) * 1_000_000
  return Number.isFinite(value) ? value : 0
})

const validDraft = computed(() =>
  Boolean(isValidBudgetOptimizerSettings({
    ...settings.value,
    budgetCoins: draftCoins.value,
    simulationHours: Number(hoursDraft.value),
    maxLevelUp: Number(maxLevelUpDraft.value),
    maxHouseUp: Number(settings.value.maxHouseUp),
    maxChainSteps: Number(maxChainStepsDraft.value)
  }))
)

function commitSetting(patch: Record<string, unknown>) {
  store.setBudgetOptimizerSettings(patch)
}

function commitNumber(key: string, raw: string | number) {
  if (raw === "" || raw == null) {
    return
  }
  const value = Number(raw)
  if (!Number.isFinite(value)) {
    return
  }
  commitSetting({ [key]: value })
}

function commitBudget(raw: string) {
  if (raw === "") {
    return
  }
  const value = Number(raw)
  if (!Number.isFinite(value) || value <= 0) {
    return
  }
  commitSetting({ budgetCoins: value * 1_000_000 })
}

function commitToggle(key: string, checked: boolean) {
  commitSetting({ [key]: checked === true })
}

/* 派生区间（与 domain 同口径） */
const budgetCoins = computed(() => Number(settings.value.budgetCoins) || 0)
const bandRatio = computed(() => Number(settings.value.bandRatio) || BUDGET_OPTIMIZER_DEFAULT_BAND_RATIO)
const bandLow = computed(() => Math.max(0, budgetCoins.value * (1 - bandRatio.value)))
const bandHigh = computed(() => Number(resolveBudgetHigh(settings.value)) || 0)

/* 下拉选项 */
const objectiveValue = computed({
  get: () => String(settings.value.objective || BUDGET_OPTIMIZER_OBJECTIVE_PROFIT),
  set: (value: string) => {
    if (value === BUDGET_OPTIMIZER_OBJECTIVE_DPS || value === BUDGET_OPTIMIZER_OBJECTIVE_PROFIT || value === BUDGET_OPTIMIZER_OBJECTIVE_XP) {
      commitSetting({ objective: value })
    }
  }
})

const objectiveOptions = computed(() => [
  { value: BUDGET_OPTIMIZER_OBJECTIVE_PROFIT, label: t("利润") },
  { value: BUDGET_OPTIMIZER_OBJECTIVE_DPS, label: "DPS" },
  { value: BUDGET_OPTIMIZER_OBJECTIVE_XP, label: t("经验") }
])

const presetValue = computed({
  get: () => String(settings.value.searchPreset || BUDGET_OPTIMIZER_PRESET_STANDARD),
  set: (value: string) => {
    if (value === BUDGET_OPTIMIZER_PRESET_FAST || value === BUDGET_OPTIMIZER_PRESET_STANDARD || value === BUDGET_OPTIMIZER_PRESET_FINE) {
      commitSetting({ searchPreset: value })
    }
  }
})

const presetOptions = computed(() => [
  { value: BUDGET_OPTIMIZER_PRESET_FAST, label: t("快速") },
  { value: BUDGET_OPTIMIZER_PRESET_STANDARD, label: t("标准") },
  { value: BUDGET_OPTIMIZER_PRESET_FINE, label: t("精细") }
])

const stepLimitSelectValue = computed(() => {
  const mode = settings.value.stepLimitMode
  if (mode === BUDGET_OPTIMIZER_STEP_LIMIT_MODE_CUSTOM) {
    return BUDGET_OPTIMIZER_STEP_LIMIT_MODE_CUSTOM
  }
  if (mode === BUDGET_OPTIMIZER_STEP_LIMIT_MODE_PRESET) {
    return String(Number(settings.value.maxChainSteps))
  }
  return BUDGET_OPTIMIZER_STEP_LIMIT_MODE_UNLIMITED
})

const isCustomStepLimit = computed(() => stepLimitSelectValue.value === BUDGET_OPTIMIZER_STEP_LIMIT_MODE_CUSTOM)

const stepLimitOptions = computed(() => [
  { value: BUDGET_OPTIMIZER_STEP_LIMIT_MODE_UNLIMITED, label: t("用完预算") },
  ...(BUDGET_OPTIMIZER_STEP_LIMIT_PRESETS as number[]).map((count) => ({
    value: String(count),
    label: t("{0} 步", [count])
  })),
  { value: BUDGET_OPTIMIZER_STEP_LIMIT_MODE_CUSTOM, label: t("自定义") }
])

const stepLimitValue = computed({
  get: () => stepLimitSelectValue.value,
  set: (value: string) => {
    if (value === BUDGET_OPTIMIZER_STEP_LIMIT_MODE_UNLIMITED || value === BUDGET_OPTIMIZER_STEP_LIMIT_MODE_CUSTOM) {
      commitSetting({ stepLimitMode: value })
      return
    }
    const count = Number(value)
    if (!Number.isInteger(count)) {
      return
    }
    commitSetting({ stepLimitMode: BUDGET_OPTIMIZER_STEP_LIMIT_MODE_PRESET, maxChainSteps: count })
  }
})

/* 队友（整队模拟） */
const partyCandidates = computed(() =>
  (store.players || [])
    .filter((player: Record<string, any>) => String(player.id) !== String(store.activePlayerId))
    .filter((player: Record<string, any>) => isImported(String(player.id)))
    .map((player: Record<string, any>) => ({ id: String(player.id), name: String(player.name || player.id) }))
)

const selectedPartyIds = computed<string[]>(() => (settings.value.partyPlayerIds || []).map(String))

function toggleParty(id: string, checked: boolean) {
  const next = selectedPartyIds.value.filter((item) => item !== id)
  if (checked) {
    next.push(id)
  }
  store.setBudgetOptimizerPartyPlayers(next)
}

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

/* ------------------------------ 运行控制 ------------------------------ */

const ERROR_TEXT_MAP: Record<string, string> = {
  "common:budgetOptimizer.requireImport": "当前玩家尚未导入角色信息。",
  "common:budgetOptimizer.requireZone": "尚未选择目标地图。",
  "common:budgetOptimizer.requireSingle": "预算优化仅支持单目标地图，当前为批量模式。",
  "common:budgetOptimizer.labyrinthUnsupported": "预算优化不支持迷宫，请选择普通地图或地下城。",
  "common:budgetOptimizer.busy": "其他模拟或行情任务正在运行，请先结束当前任务。",
  "common:budgetOptimizer.invalidSettings": "预算须大于 0；区间半径 0–50%；模拟时长 1–72 小时；强化上限 1–10 级、房子上限 1–8 级；模拟步数 1–40 步。",
  "common:budgetOptimizer.noChangesToRevert": "没有可撤销的应用记录。",
  "common:budgetOptimizer.revertBlockedEdited": "被链涉及的装备、技能或房子在应用之后被手工修改过，撤销会覆盖这些改动，已取消。",
  "common:budgetOptimizer.revertTargetUnavailable": "撤销目标角色已不存在，已取消撤销，未修改任何配置。",
  "common:simulation.errorLoadModule": "加载模拟模块失败，请刷新页面后重试。",
  "common:simulation.errorBuildPlayerData": "构建角色数据失败，请重新导入角色后再试。"
}

function errorTextOf(raw: unknown) {
  const text = String(raw || "").trim()
  if (!text) {
    return ""
  }
  const mapped = ERROR_TEXT_MAP[text]
  return mapped ? t(mapped) : text
}

const blockReason = computed(() => {
  if (!imported.value) {
    return "当前玩家尚未导入角色信息。"
  }
  if (store.simulationSettings?.runScope !== RUN_SCOPE_SINGLE) {
    return "预算优化仅支持单目标地图，当前为批量模式。"
  }
  if (!targetHrid.value) {
    return "尚未选择目标地图。"
  }
  if (!running.value && busy.value && !stopping.value) {
    return "其他模拟或行情任务正在运行，请先结束当前任务。"
  }
  return ""
})

const errorText = computed(() => errorTextOf(runtime.value.error))
const canStart = computed(() => !running.value && !busy.value && !blockReason.value && validDraft.value)

const lastAction = ref("")

function start() {
  if (!canStart.value) {
    return
  }
  lastAction.value = ""
  applyBudgetTarget(store, {
    useDungeon: params.value.useDungeon,
    targetHrid: targetHrid.value,
    difficultyTier: params.value.difficultyTier || 0
  })
  store.setRunScope?.(RUN_SCOPE_SINGLE)
  try {
    const result = store.startBudgetOptimizer()
    if (result && typeof result.catch === "function") {
      result.catch((error: unknown) => {
        console.warn("[budget-optimizer] run failed", error)
      })
    }
  } catch (error) {
    console.warn("[budget-optimizer] run failed", error)
  }
}

function stop() {
  store.stopBudgetOptimizer()
}

const appliedSteps = computed(() => (store.budgetOptimizer?.baselineSnapshots || []).length)
const applied = computed(() => Boolean(results.value?.appliedInputSignature))
const canRevert = computed(() => !running.value && !busy.value && appliedSteps.value > 0)

function revert() {
  lastAction.value = ""
  const ok = store.revertBudgetOptimizerChanges()
  if (ok) {
    lastAction.value = "reverted"
  }
}

function resetResults() {
  lastAction.value = ""
  store.resetBudgetOptimizerResults()
}

/* ------------------------------ 进度与步骤 ------------------------------ */

const liveView = computed(() => !hasResults.value && String(runtime.value.phase || "idle") !== "idle")

const chainSteps = computed<StepRecord[]>(() => {
  const source = liveView.value ? runtime.value.chainSteps : results.value?.steps
  return Array.isArray(source) ? (source as StepRecord[]) : []
})

const totalCost = computed(() =>
  liveView.value
    ? chainSteps.value.reduce((sum, step) => sum + (Number(step.cost) || 0), 0)
    : Number(results.value?.totalCost) || 0
)

const remainingBudget = computed(() => {
  if (liveView.value) {
    const steps = chainSteps.value
    return steps.length > 0 ? Number(steps[steps.length - 1].remainingBudgetAfter) || 0 : Number(resolveBudgetHigh(settings.value)) || 0
  }
  return Number(results.value?.remainingBudget) || 0
})

const budgetUsedPercent = computed(() => {
  const used = Math.max(0, Number(totalCost.value) || 0)
  const remaining = Math.max(0, Number(remainingBudget.value) || 0)
  const total = used + remaining
  if (!(total > 0)) {
    return 0
  }
  return Math.min(100, (used / total) * 100)
})

const PHASE_LABELS: Record<string, string> = {
  idle: "未开始",
  preparing: "准备运行快照",
  costing: "成本预计算",
  screening: "候选粗筛",
  refining: "候选精筛",
  applying: "应用到链",
  verifying: "最终复验",
  done: "链已完成",
  cancelled: "链已停止",
  error: "链异常中断"
}

const phaseKey = computed(() => {
  if (running.value || !hasResults.value) {
    return String(runtime.value.phase || "idle")
  }
  if (results.value?.cancelled) {
    return "cancelled"
  }
  if (results.value?.error) {
    return "error"
  }
  return "done"
})

const phaseText = computed(() => t(PHASE_LABELS[phaseKey.value] || PHASE_LABELS.idle))

const progressValue = computed(() => {
  if (liveView.value) {
    return Math.min(1, Math.max(0, Number(runtime.value.progress) || 0))
  }
  return hasResults.value ? 1 : 0
})

const progressPercent = computed(() => Math.round(progressValue.value * 100))

const elapsedSeconds = computed(() =>
  liveView.value ? Number(runtime.value.elapsedSeconds) || 0 : Number(results.value?.elapsedSeconds) || 0
)

const evaluatedTotal = computed(() => Number(runtime.value.total) || 0)
const evaluatedDone = computed(() => Number(runtime.value.evaluated) || 0)
const stepsDone = computed(() => Number(runtime.value.stepsDone) || 0)

/* ------------------------------ 结果指标 ------------------------------ */

const OBJECTIVE_LABELS: Record<string, string> = {
  [BUDGET_OPTIMIZER_OBJECTIVE_DPS]: "DPS",
  [BUDGET_OPTIMIZER_OBJECTIVE_PROFIT]: "利润",
  [BUDGET_OPTIMIZER_OBJECTIVE_XP]: "经验"
}

const objective = computed(() => String(results.value?.objective || settings.value?.objective || BUDGET_OPTIMIZER_OBJECTIVE_PROFIT))
const objectiveMetricKey = computed(() => String(resolveBudgetObjectiveMetricKey(objective.value)))
const objectiveTitle = computed(() => t(OBJECTIVE_LABELS[objective.value] || OBJECTIVE_LABELS[BUDGET_OPTIMIZER_OBJECTIVE_PROFIT]))

const baselineFailed = computed(() => !running.value && results.value?.diagnostics?.baselineFailed === true)

const baselineRaw = computed<number | null>(() => {
  if (running.value || baselineFailed.value) {
    return null
  }
  const value = Number(results.value?.baseline?.metrics?.[objectiveMetricKey.value])
  return Number.isFinite(value) ? value : null
})

const baselineMetric = computed(() => (baselineRaw.value != null && baselineRaw.value > 0 ? baselineRaw.value : null))

const baselineValueText = computed(() => (baselineRaw.value == null ? "—" : Format.price(baselineRaw.value)))

function deltaToPercent(value: unknown) {
  if (!baselineMetric.value) {
    return null
  }
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) {
    return null
  }
  return (numeric / baselineMetric.value) * 100
}

function percentText(value: number | null | undefined) {
  if (value == null) {
    return "—"
  }
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) {
    return "—"
  }
  const abs = Math.abs(numeric)
  if (abs > 0 && abs < 0.005) {
    return `${numeric > 0 ? "+" : "-"}<0.01%`
  }
  return `${numeric > 0 ? "+" : ""}${numeric.toFixed(2)}%`
}

function stepDeltaOf(step: StepRecord) {
  return Number(step?.deltaObjective ?? step?.deltaDps)
}

function candidateDeltaOf(candidate: CandidateRecord) {
  return Number(candidate?.deltaObjective ?? candidate?.deltaDps)
}

const chainTotalDelta = computed(() => chainSteps.value.reduce((sum, step) => sum + (stepDeltaOf(step) || 0), 0))

function stepConservativeDelta(step: StepRecord) {
  const mean = Number(step?.deltaObjective ?? step?.deltaDps)
  if (!Number.isFinite(mean)) {
    return 0
  }
  const se = Number(step?.se)
  return Number.isFinite(se) ? mean - se : mean
}

const chainConservativeDelta = computed(() => chainSteps.value.reduce((sum, step) => sum + stepConservativeDelta(step), 0))

const conservativeObjectiveValue = computed<number | null>(() => {
  const baseline = baselineRaw.value
  if (!Number.isFinite(baseline)) {
    return null
  }
  const value = (baseline as number) + chainConservativeDelta.value
  return Number.isFinite(value) ? value : null
})

/* 链终复验（新形状 { rounds, baseline, final, paired }，兼容旧形状 { metrics, deltaVsBaseline }） */
const verificationShape = computed(() => (running.value ? null : results.value?.verification ?? null))

const verificationFinalRaw = computed<number | null>(() => {
  const shape = verificationShape.value as Record<string, any> | null
  const metrics = shape?.final?.metrics ?? shape?.metrics ?? null
  if (!metrics || metrics.failed === true) {
    return null
  }
  const value = Number(metrics[objectiveMetricKey.value])
  return Number.isFinite(value) ? value : null
})

const verificationBaselineRaw = computed<number | null>(() => {
  const shape = verificationShape.value as Record<string, any> | null
  const metrics = shape?.baseline?.metrics ?? null
  if (!metrics || metrics.failed === true) {
    return null
  }
  const value = Number(metrics[objectiveMetricKey.value])
  return Number.isFinite(value) ? value : null
})

const verificationDelta = computed<number | null>(() => {
  if (verificationFinalRaw.value == null) {
    return null
  }
  const shape = verificationShape.value as Record<string, any> | null
  const pairedMean = Number(shape?.paired?.mean)
  if (Number.isFinite(pairedMean)) {
    return pairedMean
  }
  if (verificationBaselineRaw.value != null) {
    return (verificationFinalRaw.value as number) - verificationBaselineRaw.value
  }
  const legacy = Number(shape?.deltaVsBaseline)
  return Number.isFinite(legacy) ? legacy : null
})

const verificationRounds = computed(() => {
  const shape = verificationShape.value as Record<string, any> | null
  return Number(shape?.rounds ?? shape?.metrics?.rounds) || 0
})

const optimizedVerified = computed(() => verificationFinalRaw.value != null)

const optimizedValueText = computed(() => {
  if (optimizedVerified.value) {
    return Format.price(verificationFinalRaw.value as number)
  }
  return conservativeObjectiveValue.value == null ? "—" : Format.price(conservativeObjectiveValue.value)
})

const optimizedDelta = computed<number | null>(() =>
  optimizedVerified.value ? verificationDelta.value : chainConservativeDelta.value
)

const optimizedDeltaPercent = computed(() => deltaToPercent(optimizedDelta.value))

const stopReasonText = computed(() => {
  if (running.value) {
    return ""
  }
  if (baselineFailed.value && !chainSteps.value.length) {
    return t("链起点基线评估失败：本轮无可用对比基准，未评估升级项。")
  }
  const reason = String(results.value?.stopReason || "")
  if (reason === BUDGET_OPTIMIZER_STOP_EXHAUSTED) {
    return t("正常收尾：剩余额度内已无可买项。")
  }
  if (reason === BUDGET_OPTIMIZER_STOP_SIGNIFICANCE) {
    return t("本轮所有候选都未通过显著性检验：链已停止。")
  }
  if (reason === BUDGET_OPTIMIZER_STOP_STEP_LIMIT) {
    return t("已到单次运行步数上限，可再次点「开始」从当前配置续跑。")
  }
  if (reason === BUDGET_OPTIMIZER_STOP_CANCELLED) {
    return t("已手动停止：已完成的步骤照常写回。")
  }
  return ""
})

const skippedNoPrice = computed(() => Number(results.value?.diagnostics?.skippedNoPrice) || 0)

/* ------------------------------ 步骤与候选 ------------------------------ */

const expandedStep = ref<number | null>(null)

function toggleCandidates(index: number) {
  expandedStep.value = expandedStep.value === index ? null : index
}

watch(running, (value) => {
  if (value) {
    expandedStep.value = null
  }
})

function isLatestStep(index: number) {
  return running.value && index === chainSteps.value.length - 1
}

function stepCandidatesOf(step: StepRecord) {
  const list = Array.isArray(step?.candidatesSnapshot?.candidates) ? step.candidatesSnapshot!.candidates! : []
  const shown = list.slice(0, BUDGET_OPTIMIZER_STEP_CANDIDATES_LIMIT)
  const chosenId = step?.candidate?.id
  if (chosenId && shown.length > 0 && !shown.some((candidate) => candidate.id === chosenId)) {
    const chosen = list.find((candidate) => candidate.id === chosenId)
    if (chosen) {
      shown[shown.length - 1] = chosen
    }
  }
  return shown
}

function stepCandidatesTruncatedOf(step: StepRecord) {
  const snapshot = step?.candidatesSnapshot
  const list = Array.isArray(snapshot?.candidates) ? snapshot!.candidates! : []
  const shown = stepCandidatesOf(step).length
  const total = Number(snapshot?.total)
  if (Number.isFinite(total) && total > 0) {
    return Math.max(0, total - shown)
  }
  return Math.max(0, (Number(snapshot?.truncated) || 0) + list.length - shown)
}

function evidenceRankOf(candidate: CandidateRecord) {
  return resolveBudgetEvidenceBand({
    manaRegression: candidate?.manaRegression,
    delta: candidateDeltaOf(candidate),
    cost: candidate?.cost,
    refined: candidate?.refined
  })
}

function candidateTag(candidate: CandidateRecord) {
  const rank = evidenceRankOf(candidate)
  if (rank === BUDGET_OPTIMIZER_EVIDENCE_BAND_FREE) {
    return t("免费项（净支出 0）")
  }
  if (rank === 1) {
    return t("粗筛")
  }
  if (rank === 2) {
    return t("不可用（空蓝回归 / 负提升）")
  }
  return ""
}

function efficiencyText(candidate: CandidateRecord) {
  const cost = Number(candidate?.cost)
  const delta = candidateDeltaOf(candidate)
  if (Number.isFinite(cost) && cost <= 0 && Number.isFinite(delta) && delta > 0) {
    return t("免费")
  }
  const percent = deltaToPercent(delta)
  if (percent == null || !(cost > 0)) {
    return "—"
  }
  return `${(percent / (cost / 1_000_000_000)).toFixed(1)}%/B`
}

function groupLabelOf(candidate: CandidateRecord) {
  const groupKey = String(candidate?.groupKey || "")
  const separator = groupKey.indexOf(":")
  const id = separator >= 0 ? groupKey.slice(separator + 1) : ""
  const kind = String(candidate?.kind || "")
  if (kind === "equipment") {
    return id ? slotName(id) : ""
  }
  if (kind === "ability") {
    return id ? abilityName(id) : ""
  }
  if (kind === "house") {
    return id ? roomName(id) : ""
  }
  return id
}

function effectText(effect: EffectRecord | null | undefined) {
  const type = String(effect?.type || "")
  if (type === "equipment") {
    const hrid = String(effect?.itemHrid || "")
    if (!hrid) {
      return t("空")
    }
    return `${itemName(hrid)} +${Number(effect?.enhancementLevel) || 0}`
  }
  if (type === "ability") {
    const hrid = String(effect?.abilityHrid || "")
    if (!hrid) {
      return ""
    }
    return `${abilityName(hrid)} Lv.${Number(effect?.level) || 0}`
  }
  if (type === "house") {
    const hrid = String(effect?.roomHrid || "")
    if (!hrid) {
      return ""
    }
    return `${roomName(hrid)} ${t("{0} 级", [Number(effect?.level) || 0])}`
  }
  return ""
}

function changeTextOf(record: { fromEffect?: EffectRecord | null, effect?: EffectRecord | null, fromLabel?: string, toLabel?: string, label?: string }) {
  const from = effectText(record?.fromEffect) || String(record?.fromLabel || "")
  const to = effectText(record?.effect) || String(record?.toLabel || record?.label || "")
  if (!from || !to) {
    return to || from
  }
  return `${from} → ${to}`
}

function stepChangeText(step: StepRecord) {
  return changeTextOf(step?.candidate || {})
}

/* ------------------------------ 生命周期 ------------------------------ */

onMounted(() => {
  // 一次性迁移：旧默认预算 1000M 计算太慢，若本地存的仍是这个旧默认值则改小为新的 100M。
  const migrationKey = "budget-optimizer-budget-default-migrated"
  try {
    if (!localStorage.getItem(migrationKey)) {
      if (Number(settings.value.budgetCoins) === 1_000_000_000) {
        commitSetting({ budgetCoins: 100_000_000 })
      }
      localStorage.setItem(migrationKey, "1")
    }
  } catch {
    // localStorage 不可用时跳过迁移，不影响页面使用
  }
  if (!targetHrid.value) {
    const list = params.value.useDungeon ? store.options?.dungeons || [] : store.options?.zones || []
    targetHrid.value = String(list[0]?.hrid || "")
  }
  // 参考站的行情表独立于本站，这里按需拉一次（90 分钟新鲜度内直接命中缓存）。
  const priceLoading = store.ensureMarketPricesLoaded?.()
  if (priceLoading && typeof priceLoading.catch === "function") {
    priceLoading.catch((error: unknown) => {
      console.warn("[budget-optimizer] market prices unavailable", error)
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
            {{ t("预算优化器") }}
          </h1>
          <HelpTip class="title-help" :text="t('#预算优化器说明')" />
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
        {{ t("当前角色：{0} · {1} T{2}", [activePlayerName, targetHrid ? actionName(targetHrid) : "—", params.difficultyTier || 0]) }}
      </p>
      <ScriptInstallHint />
    </section>

    <!-- 优化设置 -->
    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("优化设置") }}
        </h2>
        <span class="tool-tag">{{ t("净支出区间") }} {{ Format.price(bandLow) }} ~ {{ Format.price(bandHigh) }}</span>
      </div>
      <form class="filter-bar is-settings" @submit.prevent>
        <label class="tool-field">
          <span class="tool-label">{{ t("预算（M）") }}</span>
          <input
            v-model="budgetDraft"
            class="tool-input is-num"
            type="number"
            min="1"
            step="1"
            :disabled="running"
            :aria-invalid="!validDraft"
            @input="commitBudget(($event.target as HTMLInputElement).value)"
          >
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("优化目标") }}</span>
          <ToolSelect v-model="objectiveValue" :options="objectiveOptions" :disabled="running" />
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("搜索强度") }}</span>
          <ToolSelect v-model="presetValue" :options="presetOptions" :disabled="running" />
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("模拟时长（小时）") }}</span>
          <input
            v-model="hoursDraft"
            class="tool-input is-num"
            type="number"
            :min="BUDGET_OPTIMIZER_MIN_SIMULATION_HOURS"
            :max="BUDGET_OPTIMIZER_MAX_SIMULATION_HOURS"
            step="1"
            :disabled="running"
            :aria-invalid="!validDraft"
            @input="commitNumber('simulationHours', ($event.target as HTMLInputElement).value)"
          >
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("强化上限") }}</span>
          <input
            v-model="maxLevelUpDraft"
            class="tool-input is-num"
            type="number"
            :min="BUDGET_OPTIMIZER_MIN_MAX_LEVEL_UP"
            :max="BUDGET_OPTIMIZER_MAX_MAX_LEVEL_UP"
            step="1"
            :disabled="running"
            :aria-invalid="!validDraft"
            @input="commitNumber('maxLevelUp', ($event.target as HTMLInputElement).value)"
          >
        </label>
        <div class="tool-field">
          <span class="tool-label">{{ t("模拟步数") }}</span>
          <div class="step-limit">
            <ToolSelect v-model="stepLimitValue" :options="stepLimitOptions" :disabled="running" />
            <input
              v-if="isCustomStepLimit"
              v-model="maxChainStepsDraft"
              class="tool-input is-num is-step"
              type="number"
              :min="BUDGET_OPTIMIZER_MIN_CHAIN_STEPS"
              :max="BUDGET_OPTIMIZER_MAX_CHAIN_STEPS"
              step="1"
              :disabled="running"
              :aria-invalid="!validDraft"
              @input="commitNumber('maxChainSteps', ($event.target as HTMLInputElement).value)"
            >
          </div>
        </div>
        <div class="tool-field is-wide">
          <span class="tool-label">{{ t("优化范围") }}</span>
          <div class="range-toggles">
            <label class="tool-check">
              <input
                type="checkbox"
                :checked="settings.enableEquipment !== false"
                :disabled="running"
                @change="commitToggle('enableEquipment', ($event.target as HTMLInputElement).checked)"
              >
              <span>{{ t("装备") }}</span>
            </label>
            <label class="tool-check">
              <input
                type="checkbox"
                :checked="settings.enableAbilities !== false"
                :disabled="running"
                @change="commitToggle('enableAbilities', ($event.target as HTMLInputElement).checked)"
              >
              <span>{{ t("技能书") }}</span>
            </label>
            <label class="tool-check">
              <input
                type="checkbox"
                :checked="settings.enableHouses !== false"
                :disabled="running"
                @change="commitToggle('enableHouses', ($event.target as HTMLInputElement).checked)"
              >
              <span>{{ t("房子") }}</span>
            </label>
            <label class="tool-check">
              <input
                type="checkbox"
                :checked="settings.pickSignificanceGate !== false"
                :disabled="running"
                @change="commitToggle('pickSignificanceGate', ($event.target as HTMLInputElement).checked)"
              >
              <span>{{ t("定选显著性门槛") }}</span>
            </label>
          </div>
        </div>
      </form>
      <p v-if="partyCandidates.length" class="party-block">
        <span class="tool-label">{{ t("队友（整队模拟）") }}</span>
        <span class="party-list">
          <label v-for="player in partyCandidates" :key="player.id" class="tool-check">
            <input
              type="checkbox"
              :checked="selectedPartyIds.includes(player.id)"
              :disabled="running"
              @change="toggleParty(player.id, ($event.target as HTMLInputElement).checked)"
            >
            <span>{{ player.name }}</span>
          </label>
        </span>
      </p>
      <p class="tool-hint">
        {{ t("勾选队友后按整队评估：更贴近组队刷怪，但每场模拟约慢 3~4 倍；只改主角的装备 / 技能 / 房子。") }}
      </p>

      <p v-if="!validDraft" class="calc-error">
        {{ t("预算须大于 0；区间半径 0–50%；模拟时长 1–72 小时；强化上限 1–10 级、房子上限 1–8 级；模拟步数 1–40 步。") }}
      </p>
      <p v-else-if="blockReason" class="tool-hint">
        {{ t(blockReason) }}
      </p>
      <p v-if="errorText" class="calc-error">
        {{ errorText }}
      </p>
      <p v-if="lastAction === 'reverted'" class="tool-tag is-brass">
        {{ t("已撤销最近一条链的应用，恢复为应用前的配置。") }}
      </p>
      <p v-if="stale" class="calc-error">
        {{ t("配置或优化设置已变化，结果已过期。") }}
      </p>

      <div class="run-bar">
        <button v-if="!running" type="button" class="tool-btn is-primary" :disabled="!canStart" @click="start">
          {{ t("开始搜索") }}
        </button>
        <button v-else type="button" class="tool-btn is-ghost" @click="stop">
          {{ t("停止搜索") }}
        </button>
        <button v-if="canRevert" type="button" class="tool-btn is-ghost" @click="revert">
          {{ t("撤销应用") }}（{{ appliedSteps }}）
        </button>
        <button v-if="hasResults || chainSteps.length" type="button" class="tool-btn is-ghost" :disabled="running" @click="resetResults">
          {{ t("清空结果") }}
        </button>
        <span v-if="running || elapsedSeconds > 0" class="run-phase">{{ phaseText }}</span>
      </div>

      <div v-if="running || hasResults || chainSteps.length" class="progress">
        <div class="progress-track">
          <div class="progress-fill" :style="{ width: `${progressPercent}%` }" />
        </div>
        <span class="progress-text">{{ progressPercent }}% · {{ Format.number(elapsedSeconds, 1) }}s</span>
      </div>
      <p v-if="running || hasResults || chainSteps.length" class="tool-hint">
        <template v-if="running && evaluatedTotal > 0">
          {{ t("候选评估") }} {{ Format.number(evaluatedDone) }} / {{ Format.number(evaluatedTotal) }} ·
        </template>
        {{ t("已完成步数") }} {{ stepsDone || chainSteps.length }}
      </p>
    </section>

    <!-- 结果 -->
    <template v-if="hasResults || chainSteps.length">
      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("优化结果") }}
          </h2>
          <span v-if="applied" class="tool-tag is-brass">{{ t("已应用") }}</span>
        </div>

        <div class="result-summary">
          <div class="result-side">
            <span class="result-side-label">{{ t("链起点 · {0}", [objectiveTitle]) }}</span>
            <strong class="result-side-value">
              {{ baselineValueText }}
            </strong>
          </div>
          <span class="result-arrow" aria-hidden="true">→</span>
          <div class="result-side">
            <span class="result-side-label">
              {{ optimizedVerified ? t("优化后 · {0}", [objectiveTitle]) : t("优化后（预估）· {0}", [objectiveTitle]) }}
            </span>
            <strong class="result-side-value is-strong">
              {{ optimizedValueText }}
            </strong>
          </div>
          <span v-if="optimizedDeltaPercent != null && optimizedDeltaPercent !== 0" class="result-delta" :class="optimizedDeltaPercent > 0 ? 'is-positive' : 'is-negative'">
            {{ percentText(optimizedDeltaPercent) }}
          </span>
          <span v-if="optimizedVerified" class="tool-tag">
            {{ t("复验 {0} 场（配对）", [Format.number(verificationRounds)]) }}
          </span>
        </div>

        <div class="kpi-grid">
          <div class="kpi">
            <span class="kpi-label">{{ t("总花费") }}</span>
            <strong class="kpi-value">{{ Format.price(totalCost) }}</strong>
          </div>
          <div class="kpi">
            <span class="kpi-label">{{ t("剩余额度") }}</span>
            <strong class="kpi-value">{{ Format.price(remainingBudget) }}</strong>
          </div>
          <div class="kpi">
            <span class="kpi-label">{{ t("升级步数") }}</span>
            <strong class="kpi-value">{{ chainSteps.length }}</strong>
          </div>
          <div class="kpi">
            <span class="kpi-label">{{ t("预算占用") }}</span>
            <strong class="kpi-value">{{ Math.round(budgetUsedPercent) }}%</strong>
          </div>
        </div>
        <div class="progress budget-bar">
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${budgetUsedPercent}%` }" />
          </div>
        </div>

        <p v-if="stopReasonText" class="tool-hint">
          {{ stopReasonText }}
        </p>
        <p v-if="skippedNoPrice > 0" class="tool-hint">
          {{ t("因缺价跳过 {0} 个候选（不参与搜索）。", [skippedNoPrice]) }}
        </p>
        <p class="tool-hint">
          {{ t("链结束后自动把全部已应用步骤写回主角配置；撤销一次退回链起点。") }}
        </p>
      </section>

      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("升级链") }}
          </h2>
          <span class="tool-tag is-brass">{{ chainSteps.length }}</span>
        </div>

        <p v-if="!chainSteps.length" class="tool-hint">
          {{ baselineFailed ? t("基线模拟失败，本轮没有产生升级步骤。") : t("本轮没有可买的升级项（额度内候选为空或全部不可用）。") }}
        </p>

        <div class="step-list">
          <article
            v-for="(step, index) in chainSteps"
            :key="step.index ?? index"
            class="step-card"
            :class="{ 'is-latest': isLatestStep(index) }"
          >
            <div class="step-head">
              <span class="step-badge">{{ t("第 {0} 步", [index + 1]) }}</span>
              <span v-if="isLatestStep(index)" class="step-latest">{{ t("最新") }}</span>
              <span class="step-change">{{ stepChangeText(step) }}</span>
              <span class="step-metric">
                <em>{{ t("花费") }}</em>
                <strong>{{ Format.price(Number(step.cost) || 0) }}</strong>
              </span>
              <span
                class="step-metric"
                :class="(stepDeltaOf(step) || 0) > 0 ? 'is-positive' : (stepDeltaOf(step) || 0) < 0 ? 'is-negative' : ''"
              >
                <em>Δ{{ objectiveTitle }}</em>
                <strong>{{ percentText(deltaToPercent(stepDeltaOf(step))) }}</strong>
              </span>
              <span class="step-metric">
                <em>{{ t("剩余额度") }}</em>
                <strong>{{ Format.price(Number(step.remainingBudgetAfter) || 0) }}</strong>
              </span>
              <button type="button" class="tool-btn is-ghost step-toggle" @click="toggleCandidates(index)">
                {{ expandedStep === index ? t("收起明细") : t("候选明细") }}
              </button>
            </div>

            <div v-if="expandedStep === index" class="cand-wrap">
              <p v-if="!stepCandidatesOf(step).length" class="tool-hint">
                {{ t("本步没有候选明细。") }}
              </p>
              <table v-else class="cand-table">
                <thead>
                  <tr>
                    <th>{{ t("组") }}</th>
                    <th>{{ t("变化") }}</th>
                    <th class="is-num">{{ t("花费") }}</th>
                    <th class="is-num">Δ{{ objectiveTitle }}</th>
                    <th class="is-num">{{ t("性价比") }}</th>
                    <th>{{ t("标记") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="candidate in stepCandidatesOf(step)"
                    :key="candidate.id || `${candidate.groupKey}-${candidate.label}`"
                    :class="{ 'is-chosen': candidate.id && candidate.id === step.candidate?.id }"
                  >
                    <td>{{ groupLabelOf(candidate) }}</td>
                    <td class="cand-change">{{ changeTextOf(candidate) }}</td>
                    <td class="is-num">{{ Format.price(Number(candidate.cost) || 0) }}</td>
                    <td class="is-num">{{ percentText(deltaToPercent(candidateDeltaOf(candidate))) }}</td>
                    <td class="is-num">{{ efficiencyText(candidate) }}</td>
                    <td class="cand-tags">
                      <span v-if="candidate.id && candidate.id === step.candidate?.id" class="tool-tag is-brass">{{ t("已选定") }}</span>
                      <span v-if="candidateTag(candidate)" class="tool-tag">{{ candidateTag(candidate) }}</span>
                      <span v-if="candidate.manaRegression" class="tool-tag">{{ t("空蓝退步") }}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
              <p v-if="stepCandidatesTruncatedOf(step) > 0" class="tool-hint">
                {{ t("另有 {0} 条候选未展示（快照按性价比截断）。", [stepCandidatesTruncatedOf(step)]) }}
              </p>
            </div>
          </article>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.title-row {
  display: inline-flex;
  align-items: flex-start;
  gap: 4px;
}

.title-help {
  margin-top: 4px;
  margin-left: 6px;
}

.filter-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px 14px;
  align-items: end;
}

.filter-bar .tool-label {
  font-size: 12px;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.filter-bar.is-settings {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.field-wide,
.tool-field.is-wide {
  grid-column: 1 / -1;
}

.step-limit {
  display: flex;
  align-items: center;
  gap: 8px;
}

.step-limit > :first-child {
  flex: 1;
  min-width: 0;
}

.is-step {
  width: 72px;
  flex: none;
}

.range-toggles {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  align-items: center;
  min-height: 36px;
}

.party-block {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin: 12px 0 0;
}

.party-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
}

.tool-hint {
  margin: 8px 0 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-3);
}

.calc-error {
  margin: 8px 0 0;
  color: var(--tool-down, #d9534f);
  font-size: 12px;
  line-height: 1.5;
  word-break: break-word;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 10px;
  margin: 14px 0 0;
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
  color: var(--text);
}

.run-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
}

.run-bar .tool-btn.is-primary {
  min-width: 120px;
}

.run-phase {
  font-size: 12.5px;
  color: var(--text-2);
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

.budget-bar {
  margin-top: 10px;
}

.result-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--surface-1);
}

.result-side {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.result-side-label {
  font-size: 11.5px;
  letter-spacing: 0.04em;
  color: var(--text-3);
}

.result-side-value {
  font-family: var(--font-mono);
  font-size: 20px;
  font-weight: 600;
  color: var(--text-2);
}

.result-side-value.is-strong {
  color: var(--text);
}

.result-arrow {
  color: var(--text-3);
}

.result-delta {
  padding: 2px 10px;
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 600;
}

.result-delta.is-positive {
  color: var(--brass);
  background: color-mix(in srgb, var(--brass) 12%, transparent);
}

.result-delta.is-negative {
  color: #d9534f;
  background: color-mix(in srgb, #d9534f 12%, transparent);
}

.step-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}

.step-card {
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  transition: border-color 0.18s var(--ease);
}

.step-card.is-latest {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
}

.step-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  font-size: 13px;
  color: var(--text-2);
}

.step-badge {
  padding: 2px 8px;
  border: 1px solid var(--line);
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-3);
}

.step-latest {
  font-size: 11px;
  color: var(--brass);
}

.step-change {
  flex: 1;
  min-width: 200px;
  color: var(--text);
}

.step-metric {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.step-metric em {
  font-style: normal;
  font-size: 11.5px;
  color: var(--text-3);
}

.step-metric strong {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.step-metric.is-positive strong {
  color: var(--brass);
}

.step-metric.is-negative strong {
  color: #d9534f;
}

.step-toggle {
  margin-left: auto;
}

.cand-wrap {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
  overflow-x: auto;
}

.cand-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  color: var(--text-2);
}

.cand-table th {
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--text-3);
  text-align: left;
  white-space: nowrap;
}

.cand-table td {
  padding: 6px 8px;
  border-top: 1px solid var(--line);
  vertical-align: middle;
}

.cand-table .is-num {
  text-align: right;
  font-family: var(--font-mono);
  white-space: nowrap;
}

.cand-table tr.is-chosen td {
  color: var(--text);
  background: color-mix(in srgb, var(--brass) 7%, transparent);
}

.cand-change {
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cand-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

@media (max-width: 900px) {
  .filter-bar,
  .filter-bar.is-settings {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 520px) {
  .filter-bar,
  .filter-bar.is-settings {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

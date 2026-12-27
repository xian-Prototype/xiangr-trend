<script lang="ts" setup>
import { useToolParams } from "@/tools/composables/useToolParams"
import { useMainSiteImport } from "@/tools/composables/useMainSiteImport"
import { useGameStore } from "@/tools/stores/game"
import { readCharacterSnapshot, readPartySnapshots } from "@/lib/characterBridge"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import ScriptInstallHint from "@/tools/components/tool/ScriptInstallHint.vue"
import ResetParamsButton from "@/tools/components/tool/ResetParamsButton.vue"
import ClearCharacterData from "@/tools/components/tool/ClearCharacterData.vue"
import * as Format from "@/tools/utils/format"
import { resolveCombatIconHrid } from "@/tools/utils/game"
import { useTrans } from "@/locales"
import { getDefaultTriggerDtosForHrid, unwrapStationSnapshot } from "@/tools/vendor/foodOptimizerBridge"
import {
  ABILITY_SLOT_COUNT,
  applyTriggerTarget,
  buildNetMetricRows,
  getTriggerOptimizerPresetSettings,
  getTriggerOptimizerStore,
  isAbilitySlotActive,
  isTriggerOptimizerResultRejected,
  isValidTriggerOptimizerSettings,
  netMetricSignificanceKey,
  resolveBestTriggers,
  resolveOriginalTriggers,
  resolveTriggerOptimizerPresetId,
  RUN_SCOPE_SINGLE,
  snapshotTriggerOptimizerInput,
  TRIGGER_OPTIMIZER_DEFAULT_OBJECTIVE_WEIGHTS,
  TRIGGER_OPTIMIZER_MAX_CANDIDATE_LIMIT,
  TRIGGER_OPTIMIZER_MAX_MAX_ROUNDS,
  TRIGGER_OPTIMIZER_MAX_ROUNDS,
  TRIGGER_OPTIMIZER_MAX_SIMULATION_HOURS,
  TRIGGER_OPTIMIZER_MIN_CANDIDATE_LIMIT,
  TRIGGER_OPTIMIZER_MIN_MAX_ROUNDS,
  TRIGGER_OPTIMIZER_MIN_ROUNDS,
  TRIGGER_OPTIMIZER_MIN_SIMULATION_HOURS,
  TRIGGER_OPTIMIZER_PRESET_CUSTOM,
  TRIGGER_OPTIMIZER_PRESET_FAST,
  TRIGGER_OPTIMIZER_PRESET_FINE,
  TRIGGER_OPTIMIZER_PRESET_STANDARD,
  triggerOptimizerBusy
} from "@/tools/vendor/triggerOptimizerBridge"

interface TriggerTargetParams {
  useDungeon: boolean
  zoneHrid: string
  dungeonHrid: string
  difficultyTier: number
}

const DEFAULT_PARAMS: TriggerTargetParams = {
  useDungeon: false,
  zoneHrid: "",
  dungeonHrid: "",
  difficultyTier: 0
}

interface TriggerRecord {
  dependencyHrid?: string
  conditionHrid?: string
  comparatorHrid?: string
  value?: number
}

interface NetMetricRow {
  key: string
  mean: number
  stdError: number | null
  verdict: string
}

const t = useTrans()
const { requestImport } = useMainSiteImport()
const gameStore = useGameStore()
const store = getTriggerOptimizerStore()

const { params, reset: resetParams } = useToolParams("trigger-optimizer-params", DEFAULT_PARAMS)
if (typeof params.value.useDungeon !== "boolean") {
  params.value.useDungeon = DEFAULT_PARAMS.useDungeon
}
if (typeof params.value.difficultyTier !== "number") {
  params.value.difficultyTier = 0
}

/* ------------------------------ 状态 ------------------------------ */

const settings = computed<Record<string, any>>(() => store.triggerOptimizer?.settings || {})
const runtime = computed<Record<string, any>>(() => store.triggerOptimizer?.runtime || {})
const results = computed<Record<string, any>>(() => store.triggerOptimizer?.results || {})
const running = computed(() => Boolean(runtime.value.isRunning))
const busy = computed(() => Boolean(triggerOptimizerBusy(store)))
const stale = computed(() => Boolean(store.triggerOptimizerReportStale))
const hasResults = computed(() => Boolean(results.value?.createdAt))
const applied = computed(() => Boolean(results.value?.appliedInputSignature))
const stopping = computed(() => !running.value && !hasResults.value && Boolean(runtime.value.serviceRunInFlight))

const input = computed<Record<string, any>>(() => snapshotTriggerOptimizerInput(store) as Record<string, any>)
const playerConfig = computed<Record<string, any>>(() => input.value?.player || {})

/* ------------------------------ 名称解析 ------------------------------ */

/** 展示名一律读本站已加载的游戏数据（用 computed 保证数据加载后自动刷新） */
const gameData = computed<Record<string, any>>(() => (gameStore.gameData as Record<string, any>) || {})

function mapName(mapKey: string, hrid: string) {
  const name = gameData.value?.[mapKey]?.[hrid]?.name
  return name ? t(String(name)) : hrid
}

function actionName(hrid: string) {
  return mapName("actionDetailMap", hrid)
}

function abilityName(hrid: string) {
  return mapName("abilityDetailMap", hrid)
}

function formatTriggerLine(trigger: TriggerRecord) {
  const dependency = mapName("combatTriggerDependencyDetailMap", String(trigger?.dependencyHrid || ""))
  const condition = mapName("combatTriggerConditionDetailMap", String(trigger?.conditionHrid || ""))
  const comparator = mapName("combatTriggerComparatorDetailMap", String(trigger?.comparatorHrid || ""))
  const value = String(trigger?.comparatorHrid || "").endsWith("_equal")
    ? Format.number(Number(trigger?.value) || 0, 0)
    : ""
  return `${dependency} ${condition} ${comparator} ${value}`.trim()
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
    const appliedTier = Math.min(params.value.difficultyTier || 0, maxDifficulty.value)
    if (appliedTier !== params.value.difficultyTier) {
      params.value.difficultyTier = appliedTier
      return
    }
    applyTriggerTarget(store, {
      useDungeon: params.value.useDungeon,
      targetHrid: targetHrid.value,
      difficultyTier: appliedTier
    })
    store.setRunScope?.(RUN_SCOPE_SINGLE)
  },
  { immediate: true }
)

/* ------------------------------ 设置草稿 ------------------------------ */

const presetId = computed(() => String(resolveTriggerOptimizerPresetId(settings.value)))

const presetOptions = computed(() => {
  const options = [
    { value: TRIGGER_OPTIMIZER_PRESET_FAST, label: t("快速") },
    { value: TRIGGER_OPTIMIZER_PRESET_STANDARD, label: t("标准") },
    { value: TRIGGER_OPTIMIZER_PRESET_FINE, label: t("精细") }
  ]
  if (presetId.value === TRIGGER_OPTIMIZER_PRESET_CUSTOM) {
    options.push({ value: TRIGGER_OPTIMIZER_PRESET_CUSTOM, label: t("自定义") })
  }
  return options
})

const presetValue = computed({
  get: () => presetId.value,
  set: (value: string) => {
    if (value === TRIGGER_OPTIMIZER_PRESET_CUSTOM) {
      return
    }
    const partial = getTriggerOptimizerPresetSettings(value, Number(settings.value.simulationHours) || 24)
    if (partial) {
      store.setTriggerOptimizerSettings(partial)
    }
  }
})

function toPercentDraft(value: unknown) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? String(Math.round(numeric * 1000) / 10) : ""
}

const hoursDraft = ref(String(settings.value.simulationHours ?? ""))
const roundsDraft = ref(String(settings.value.rounds ?? ""))
const maxRoundsDraft = ref(String(settings.value.maxRounds ?? ""))
const candidateLimitDraft = ref(String(settings.value.candidateLimit ?? ""))
const profitDraft = ref(toPercentDraft(settings.value.objectiveWeights?.weightProfit))
const xpDraft = ref(toPercentDraft(settings.value.objectiveWeights?.weightXp))

watch(
  settings,
  (value) => {
    hoursDraft.value = String(value.simulationHours ?? "")
    roundsDraft.value = String(value.rounds ?? "")
    maxRoundsDraft.value = String(value.maxRounds ?? "")
    candidateLimitDraft.value = String(value.candidateLimit ?? "")
    profitDraft.value = toPercentDraft(value.objectiveWeights?.weightProfit)
    xpDraft.value = toPercentDraft(value.objectiveWeights?.weightXp)
  },
  { deep: true }
)

function toFraction(value: unknown) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric / 100 : 0
}

const deathSafetyPercent = computed(() => {
  const profit = Number(profitDraft.value)
  const xp = Number(xpDraft.value)
  if (!Number.isFinite(profit) || !Number.isFinite(xp)) {
    return 0
  }
  return Math.max(0, Math.round((100 - profit - xp) * 10) / 10)
})

const validDraft = computed(() =>
  Boolean(isValidTriggerOptimizerSettings({
    ...settings.value,
    objectiveWeights: {
      ...(settings.value.objectiveWeights || TRIGGER_OPTIMIZER_DEFAULT_OBJECTIVE_WEIGHTS),
      weightProfit: toFraction(profitDraft.value),
      weightXp: toFraction(xpDraft.value)
    },
    rounds: Number(roundsDraft.value),
    maxRounds: Number(maxRoundsDraft.value),
    candidateLimit: Number(candidateLimitDraft.value),
    simulationHours: Number(hoursDraft.value)
  }))
)

function commitNumber(key: string, raw: string) {
  if (raw === "") {
    return
  }
  const value = Number(raw)
  if (!Number.isFinite(value)) {
    return
  }
  store.setTriggerOptimizerSettings({ [key]: value })
}

function commitHours(raw: string) {
  if (raw === "") {
    return
  }
  const value = Number(raw)
  if (!Number.isFinite(value) || value <= 0) {
    return
  }
  // 预设档位的重复次数随时长自适应；改动时长时同步重算（与参考页同款）。
  const currentPreset = presetId.value
  if (currentPreset !== TRIGGER_OPTIMIZER_PRESET_CUSTOM) {
    const partial = getTriggerOptimizerPresetSettings(currentPreset, value)
    if (partial) {
      store.setTriggerOptimizerSettings({ simulationHours: value, ...partial })
      return
    }
  }
  store.setTriggerOptimizerSettings({ simulationHours: value })
}

function commitWeights() {
  store.setTriggerOptimizerSettings({
    objectiveWeights: {
      weightProfit: toFraction(profitDraft.value),
      weightXp: toFraction(xpDraft.value)
    }
  })
}

function commitToggle(key: string, checked: boolean) {
  store.setTriggerOptimizerSettings({ [key]: checked === true })
}

/* 锁定不优化的技能 */
const abilitySlots = computed(() => {
  const player = playerConfig.value
  const locked = new Set<string>((settings.value.lockedAbilityHrids || []).map(String))
  const slots: Array<{ slotIndex: number, abilityHrid: string, locked: boolean }> = []
  for (let slotIndex = 0; slotIndex < ABILITY_SLOT_COUNT; slotIndex += 1) {
    if (!isAbilitySlotActive(player, slotIndex)) {
      continue
    }
    const abilityHrid = String(player?.abilities?.[slotIndex]?.abilityHrid || "")
    if (!abilityHrid) {
      continue
    }
    slots.push({ slotIndex, abilityHrid, locked: locked.has(abilityHrid) })
  }
  return slots
})

function toggleLockedAbility(abilityHrid: string) {
  const current: string[] = (settings.value.lockedAbilityHrids || []).map(String)
  const next = current.includes(abilityHrid)
    ? current.filter((item: string) => item !== abilityHrid)
    : [...current, abilityHrid]
  store.setTriggerOptimizerLockedAbilities(next)
}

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
  store.setTriggerOptimizerPartyPlayers(next)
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

/* ------------------------------ 运行 ------------------------------ */

const ERROR_TEXT_MAP: Record<string, string> = {
  "common:triggerOptimizer.requireImport": "当前玩家尚未导入角色信息。",
  "common:triggerOptimizer.requireZone": "尚未选择目标地图。",
  "common:triggerOptimizer.requireSingle": "技能触发器优化仅支持单目标地图，当前为批量模式。",
  "common:triggerOptimizer.labyrinthUnsupported": "技能触发器优化不支持迷宫，请选择普通地图或地下城。",
  "common:triggerOptimizer.busy": "其他模拟或行情任务正在运行，请先结束当前任务。",
  "common:triggerOptimizer.invalidSettings": "权重须为 0–100 且利润与经验之和不超过 100；搜索轮数上限 1–5；每技能候选上限 2–20；重复次数 1–12；模拟时长 1–168 小时。",
  "common:triggerOptimizer.noResults": "尚无可用结果。",
  "common:triggerOptimizer.noChangesToRevert": "没有可撤销的应用记录。",
  "common:triggerOptimizer.revertBlockedEdited": "被优化的技能触发器在应用之后被手工修改过，撤销会覆盖这些改动，已取消。",
  "common:triggerOptimizer.applyBlockedNegative": "复验判定该方案比当前配置显著更差，不可应用；建议提高重复次数或改用「精细」档重跑。",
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
    return "技能触发器优化仅支持单目标地图，当前为批量模式。"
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
const localError = ref("")

function start() {
  if (!canStart.value) {
    return
  }
  lastAction.value = ""
  localError.value = ""
  applyTriggerTarget(store, {
    useDungeon: params.value.useDungeon,
    targetHrid: targetHrid.value,
    difficultyTier: params.value.difficultyTier || 0
  })
  store.setRunScope?.(RUN_SCOPE_SINGLE)
  try {
    const result = store.startTriggerOptimizer()
    if (result && typeof result.catch === "function") {
      result.catch((error: unknown) => {
        console.warn("[trigger-optimizer] run failed", error)
      })
    }
  } catch (error) {
    console.warn("[trigger-optimizer] run failed", error)
  }
}

function stop() {
  store.stopTriggerOptimizer()
}

const canRevert = computed(() => Boolean(store.triggerOptimizer?.baselineSnapshot) && !running.value && !busy.value)

function applyResult() {
  lastAction.value = ""
  localError.value = ""
  const ok = store.applyTriggerOptimizerResult()
  if (ok) {
    lastAction.value = "applied"
  } else if (runtime.value.error) {
    localError.value = errorTextOf(runtime.value.error)
  }
}

function revert() {
  lastAction.value = ""
  localError.value = ""
  const ok = store.revertTriggerOptimizerChanges()
  if (ok) {
    lastAction.value = "reverted"
  } else if (runtime.value.error) {
    localError.value = errorTextOf(runtime.value.error)
  }
}

/* ------------------------------ 进度 ------------------------------ */

const PHASE_LABELS: Record<string, string> = {
  idle: "未开始",
  preparing: "准备运行快照",
  baseline: "模拟当前配置基线",
  searching: "搜索候选触发器",
  verifying: "复验最优结果",
  done: "搜索已完成",
  cancelled: "搜索已停止",
  error: "搜索异常中断"
}

const phaseKey = computed(() => {
  const raw = String(runtime.value.phase || "idle")
  if (running.value) {
    return raw
  }
  if (raw === "done" || raw === "cancelled" || raw === "error") {
    return raw
  }
  if (!hasResults.value) {
    return raw
  }
  if (results.value?.cancelled) {
    return "cancelled"
  }
  return "done"
})

const phaseText = computed(() => t(PHASE_LABELS[phaseKey.value] || PHASE_LABELS.idle))
const progressPercent = computed(() => Math.round(Math.min(1, Math.max(0, Number(runtime.value.progress) || 0)) * 100))

const currentAbilityText = computed(() => {
  const hrid = String(runtime.value.abilityHrid || "")
  if (!hrid) {
    return ""
  }
  return abilityName(hrid)
})

/* ------------------------------ 结果 ------------------------------ */

const improvement = computed<Record<string, any> | null>(() => results.value?.improvement || null)
const verification = computed<Record<string, any> | null>(() => results.value?.verification || null)
const choices = computed<Array<Record<string, any>>>(() =>
  Array.isArray(results.value?.perAbilityChoices) ? results.value.perAbilityChoices : []
)
const adoptedSlots = computed<number[]>(() =>
  Array.isArray(results.value?.adoptedSlots) ? results.value.adoptedSlots.map(Number) : []
)

function isAdopted(choice: Record<string, any>) {
  return adoptedSlots.value.includes(Number(choice?.slotIndex))
}

const improvedCount = computed(() => adoptedSlots.value.length)
const searchableCount = computed(() => choices.value.filter((choice) => choice?.locked !== true).length)

const headlineText = computed(() => {
  if (!hasResults.value) {
    return ""
  }
  if (improvedCount.value === 0) {
    return t("未找到更优配置")
  }
  const verdict = String(verification.value?.verdict || "unknown")
  if (verdict === "positive") {
    return t("优化生效，推荐应用")
  }
  if (verdict === "negative") {
    return t("复验显示更差，不建议应用")
  }
  if (verdict === "inconclusive") {
    return t("提升不明显，建议谨慎")
  }
  return t("样本不足，结论待定")
})

const METRIC_LABELS: Record<string, string> = {
  dps: "DPS",
  dailyNoRngProfit: "日利润",
  xpPerHour: "经验/小时",
  killsPerHour: "击杀/小时",
  deathsPerHour: "死亡/小时"
}

function metricLabel(key: string) {
  return t(METRIC_LABELS[key] || key)
}

function metricValueText(key: string, value: unknown) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) {
    return "—"
  }
  if (key === "dailyNoRngProfit" || key === "xpPerHour") {
    return Format.price(numeric)
  }
  if (key === "deathsPerHour") {
    return Format.number(numeric, 2)
  }
  return Format.number(numeric, 1)
}

function signedMetric(key: string, value: unknown) {
  const numeric = Number(value) || 0
  if (numeric === 0) {
    return metricValueText(key, 0)
  }
  const body = key === "dailyNoRngProfit" || key === "xpPerHour"
    ? Format.price(Math.abs(numeric))
    : Format.number(Math.abs(numeric), key === "deathsPerHour" ? 2 : 1)
  return `${numeric > 0 ? "+" : "-"}${body}`
}

function percentDeltaText(value: unknown) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) {
    return "—"
  }
  if (numeric === 0) {
    return "0.00%"
  }
  return `${numeric > 0 ? "+" : ""}${numeric.toFixed(2)}%`
}

const deltaRows = computed(() => {
  const deltas = improvement.value?.deltas
  if (!deltas) {
    return [] as Array<{ key: string, label: string, absolute: number, percent: number }>
  }
  const keys = ["dps", "dailyNoRngProfit", "xpPerHour", "killsPerHour"]
  return keys.map((key) => ({
    key,
    label: metricLabel(key),
    absolute: Number(deltas[key]?.absolute) || 0,
    percent: Number(deltas[key]?.percent) || 0
  }))
})

const deathsDelta = computed(() => Number(improvement.value?.deathsAbsolute) || 0)

const verificationVerdictText = computed(() => {
  const verdict = String(verification.value?.verdict || "")
  if (verdict === "positive") {
    return t("提升成立（p < 0.05）")
  }
  if (verdict === "negative") {
    return t("结果更差（p < 0.05）")
  }
  if (verdict === "inconclusive") {
    return t("未达显著：可能只是噪声")
  }
  return t("样本不足")
})

const verificationPValueText = computed(() => {
  const value = Number(verification.value?.paired?.score?.pValue)
  return Number.isFinite(value) ? value.toFixed(4) : "—"
})

const verificationRounds = computed(() => Number(verification.value?.rounds) || 0)

const resultRejected = computed(() => Boolean(isTriggerOptimizerResultRejected(results.value)))

const canApply = computed(() =>
  hasResults.value && !running.value && !busy.value && !stale.value && !resultRejected.value && improvedCount.value > 0
)

/* 每个技能的配置对比 */
function originalOf(choice: Record<string, any>) {
  return resolveOriginalTriggers(choice, results.value?.baselineTriggerMap ?? null)
}

function bestOf(choice: Record<string, any>) {
  const original = originalOf(choice)
  return resolveBestTriggers(results.value?.bestTriggerMap ?? null, String(choice?.abilityHrid || ""), original)
}

function configTexts(triggers: unknown, abilityHrid: string) {
  if (triggers == null) {
    const dtos = getDefaultTriggerDtosForHrid(String(abilityHrid || "")) || []
    return (Array.isArray(dtos) ? dtos : []).map((trigger: TriggerRecord) => formatTriggerLine(trigger))
  }
  return Array.isArray(triggers) ? (triggers as TriggerRecord[]).map((trigger) => formatTriggerLine(trigger)) : []
}

function originalLines(choice: Record<string, any>) {
  return configTexts(originalOf(choice), String(choice?.abilityHrid || ""))
}

function bestLines(choice: Record<string, any>) {
  const originalTexts = configTexts(originalOf(choice), String(choice?.abilityHrid || ""))
  const bestTexts = configTexts(bestOf(choice), String(choice?.abilityHrid || ""))
  const originalSet = new Set(originalTexts)
  if (bestTexts.length === 0) {
    return [{ text: t("立即释放"), changed: originalTexts.length > 0 }]
  }
  return bestTexts.map((text) => ({ text, changed: !originalSet.has(text) }))
}

function netRowsOf(choice: Record<string, any>) {
  if (!isAdopted(choice)) {
    return [] as NetMetricRow[]
  }
  return buildNetMetricRows(choice) as NetMetricRow[]
}

function netDeltaText(row: NetMetricRow) {
  const se = row.stdError == null ? "—" : signedMetric(row.key, row.stdError)
  return `${signedMetric(row.key, row.mean)} ± ${se}`
}

function significanceLabel(verdict: string) {
  const key = String(netMetricSignificanceKey(verdict) || "unknown")
  if (key === "significant") {
    return t("显著变化")
  }
  if (key === "inconclusive") {
    return t("不显著")
  }
  return t("样本不足")
}

/** 逐指标显著性配色：方向中立（显著即高亮），死亡类指标好坏与符号相反 */
function netRowClass(row: NetMetricRow) {
  if (String(netMetricSignificanceKey(row.verdict)) !== "significant") {
    return ""
  }
  const better = row.key === "deathsPerHour" ? row.mean < 0 : row.mean > 0
  return better ? "is-positive" : "is-negative"
}

const roundLimitReached = computed(() => Boolean(results.value?.roundLimitReached))
const evidenceBlocked = computed(() => Boolean(results.value?.evidenceBlocked))
const resourcesAvailable = computed(() => results.value?.resourcesAvailable !== false)

/* ------------------------------ 生命周期 ------------------------------ */

onMounted(() => {
  if (!targetHrid.value) {
    const list = params.value.useDungeon ? store.options?.dungeons || [] : store.options?.zones || []
    targetHrid.value = String(list[0]?.hrid || "")
  }
  const priceLoading = store.ensureMarketPricesLoaded?.()
  if (priceLoading && typeof priceLoading.catch === "function") {
    priceLoading.catch((error: unknown) => {
      console.warn("[trigger-optimizer] market prices unavailable", error)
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
            {{ t("触发器优化器") }}
          </h1>
          <HelpTip class="title-help" :text="t('#触发器优化器说明')" />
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

    <!-- 搜索设置 -->
    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("搜索设置") }}
        </h2>
        <span class="tool-tag">{{ t("死亡安全权重 {0}%", [deathSafetyPercent]) }}</span>
      </div>
      <form class="filter-bar is-settings" @submit.prevent>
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
            :min="TRIGGER_OPTIMIZER_MIN_SIMULATION_HOURS"
            :max="TRIGGER_OPTIMIZER_MAX_SIMULATION_HOURS"
            step="1"
            :disabled="running"
            :aria-invalid="!validDraft"
            @input="commitHours(($event.target as HTMLInputElement).value)"
          >
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("重复次数") }}</span>
          <input
            v-model="roundsDraft"
            class="tool-input is-num"
            type="number"
            :min="TRIGGER_OPTIMIZER_MIN_ROUNDS"
            :max="TRIGGER_OPTIMIZER_MAX_ROUNDS"
            step="1"
            :disabled="running"
            :aria-invalid="!validDraft"
            @input="commitNumber('rounds', ($event.target as HTMLInputElement).value)"
          >
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("搜索轮数上限") }}</span>
          <input
            v-model="maxRoundsDraft"
            class="tool-input is-num"
            type="number"
            :min="TRIGGER_OPTIMIZER_MIN_MAX_ROUNDS"
            :max="TRIGGER_OPTIMIZER_MAX_MAX_ROUNDS"
            step="1"
            :disabled="running"
            :aria-invalid="!validDraft"
            @input="commitNumber('maxRounds', ($event.target as HTMLInputElement).value)"
          >
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("每技能候选上限") }}</span>
          <input
            v-model="candidateLimitDraft"
            class="tool-input is-num"
            type="number"
            :min="TRIGGER_OPTIMIZER_MIN_CANDIDATE_LIMIT"
            :max="TRIGGER_OPTIMIZER_MAX_CANDIDATE_LIMIT"
            step="1"
            :disabled="running"
            :aria-invalid="!validDraft"
            @input="commitNumber('candidateLimit', ($event.target as HTMLInputElement).value)"
          >
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("利润权重 (%)") }}</span>
          <input
            v-model="profitDraft"
            class="tool-input is-num"
            type="number"
            min="0"
            max="100"
            step="1"
            :disabled="running"
            :aria-invalid="!validDraft"
            @input="commitWeights"
          >
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("经验权重 (%)") }}</span>
          <input
            v-model="xpDraft"
            class="tool-input is-num"
            type="number"
            min="0"
            max="100"
            step="1"
            :disabled="running"
            :aria-invalid="!validDraft"
            @input="commitWeights"
          >
        </label>
        <div class="tool-field is-wide">
          <span class="tool-label">{{ t("锁定不优化") }}</span>
          <div class="lock-list">
            <button
              v-for="slot in abilitySlots"
              :key="`${slot.slotIndex}:${slot.abilityHrid}`"
              type="button"
              class="lock-chip"
              :class="{ 'is-locked': slot.locked }"
              :disabled="running"
              @click="toggleLockedAbility(slot.abilityHrid)"
            >
              <ToolItemIcon :hrid="slot.abilityHrid" :size="16" />
              <span class="lock-chip-name">{{ abilityName(slot.abilityHrid) }}</span>
              <span class="lock-chip-state">{{ slot.locked ? t("已锁定") : t("不锁定") }}</span>
            </button>
            <span v-if="!abilitySlots.length" class="tool-hint">
              {{ t("没有可优化的技能：请先佩戴技能") }}
            </span>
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
        {{ t("勾选队友后按整队评估：更贴近组队刷怪，但每场模拟约慢 3~4 倍；只改主角触发器，指标按主角结算。") }}
      </p>

      <p v-if="!validDraft" class="calc-error">
        {{ t("权重须为 0–100 且利润与经验之和不超过 100；搜索轮数上限 1–5；每技能候选上限 2–20；重复次数 1–12；模拟时长 1–168 小时。") }}
      </p>
      <p v-else-if="blockReason" class="tool-hint">
        {{ t(blockReason) }}
      </p>
      <p v-if="errorText" class="calc-error">
        {{ errorText }}
      </p>
      <p v-if="localError" class="calc-error">
        {{ localError }}
      </p>
      <p v-if="stale" class="calc-error">
        {{ t("配置或优化设置已变化，结果已过期。") }}
      </p>

      <div class="run-bar">
        <button v-if="!running" type="button" class="tool-btn is-primary" :disabled="!canStart" @click="start">
          {{ t("开始搜索") }}
        </button>
        <button v-else type="button" class="tool-btn is-ghost" @click="stop">
          {{ t("停止") }}
        </button>
        <button v-if="hasResults && !running" type="button" class="tool-btn is-primary" :disabled="!canApply" @click="applyResult">
          {{ applied ? t("已应用") : t("应用方案") }}
        </button>
        <button v-if="canRevert" type="button" class="tool-btn is-ghost" @click="revert">
          {{ t("撤销应用") }}
        </button>
        <span v-if="running || hasResults" class="run-phase">{{ phaseText }}</span>
      </div>
      <p v-if="lastAction === 'applied'" class="tool-tag is-brass">
        {{ t("已应用：仅覆盖参与优化的技能触发器，食物与饮品不受影响。") }}
      </p>
      <p v-if="lastAction === 'reverted'" class="tool-tag is-brass">
        {{ t("已撤销应用，恢复为应用前的触发器。") }}
      </p>

      <div v-if="running || hasResults" class="progress">
        <div class="progress-track">
          <div class="progress-fill" :style="{ width: `${progressPercent}%` }" />
        </div>
        <span class="progress-text">{{ progressPercent }}%</span>
      </div>
      <p v-if="running || hasResults" class="tool-hint">
        <template v-if="running && currentAbilityText">
          {{ t("正在优化：{0} · 第 {1} 轮", [currentAbilityText, Number(runtime.round) || 0]) }} ·
        </template>
        {{ t("候选评估") }} {{ Format.number(Number(runtime.evaluations) || 0) }} / {{ Format.number(Number(runtime.totalEvaluations) || 0) }} ·
        {{ t("已用时间") }} {{ Format.number(Number(runtime.elapsedSeconds) || 0, 1) }}s
      </p>
    </section>

    <!-- 结果 -->
    <template v-if="hasResults">
      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("本次优化结果") }}
          </h2>
          <span v-if="applied" class="tool-tag is-brass">{{ t("已应用") }}</span>
        </div>

        <div class="result-summary">
          <strong class="result-headline">{{ headlineText }}</strong>
          <span
            v-if="improvement"
            class="result-delta"
            :class="Number(improvement.scoreDelta) > 0 ? 'is-positive' : Number(improvement.scoreDelta) < 0 ? 'is-negative' : ''"
          >
            {{ t("得分变化") }} {{ signedMetric('deathsPerHour', improvement.scoreDelta) }}
          </span>
          <span class="tool-tag">{{ t("已优化技能") }} {{ improvedCount }} / {{ searchableCount }}</span>
        </div>

        <div class="kpi-grid">
          <div v-for="row in deltaRows" :key="row.key" class="kpi">
            <span class="kpi-label">{{ row.label }}</span>
            <strong class="kpi-value" :class="row.absolute > 0 ? 'is-positive' : row.absolute < 0 ? 'is-negative' : ''">
              {{ signedMetric(row.key, row.absolute) }}
            </strong>
            <span class="kpi-sub">{{ percentDeltaText(row.percent) }}</span>
          </div>
          <div class="kpi">
            <span class="kpi-label">{{ t("死亡/小时") }}</span>
            <strong class="kpi-value" :class="deathsDelta > 0 ? 'is-negative' : deathsDelta < 0 ? 'is-positive' : ''">
              {{ signedMetric('deathsPerHour', deathsDelta) }}
            </strong>
            <span class="kpi-sub">{{ percentDeltaText(0) }}</span>
          </div>
        </div>

        <div v-if="hasResults" class="verify-row">
          <span class="verify-label">{{ t("独立复验") }}</span>
          <span class="verify-value" :class="verification?.verdict === 'positive' ? 'is-positive' : verification?.verdict === 'negative' ? 'is-negative' : ''">
            {{ verification ? verificationVerdictText : t("结论未经独立复验") }}
          </span>
          <span v-if="verification" class="verify-sub">
            {{ t("复验 {0} 轮", [verificationRounds]) }} · p = {{ verificationPValueText }}
          </span>
        </div>

        <p v-if="roundLimitReached" class="tool-hint">
          {{ t("搜索已跑满「搜索轮数上限」且最后一轮仍在采纳，可能还有改进空间：可提高上限或改用「精细」档再跑。") }}
        </p>
        <p v-if="evidenceBlocked" class="tool-hint">
          {{ t("有候选分数更高但配对证据不足，未被采纳；可提高重复次数或改用「精细」档。") }}
        </p>
        <p v-if="!resourcesAvailable" class="tool-hint">
          {{ t("未能读取角色的最大生命/法力，本次跳过需要数值阈值的候选。") }}
        </p>
        <p v-if="resultRejected" class="calc-error">
          {{ t("复验判定该方案比当前配置显著更差，不可应用；建议提高重复次数或改用「精细」档重跑。") }}
        </p>
        <p v-else class="tool-hint">
          {{ t("应用仅覆盖参与优化的技能触发器，食物与饮品不受影响；配置变化后结果会过期。") }}
        </p>
      </section>

      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("技能触发器推荐") }}
          </h2>
          <span class="tool-tag is-brass">{{ choices.length }}</span>
        </div>
        <p v-if="!choices.length" class="tool-hint">
          {{ t("没有可优化的技能：请先佩戴技能") }}
        </p>

        <div class="ability-list">
          <article
            v-for="choice in choices"
            :key="`${choice.slotIndex}:${choice.abilityHrid}`"
            class="ability-card"
            :class="{ 'is-adopted': isAdopted(choice) }"
          >
            <div class="ability-head">
              <span class="ability-name">
                <ToolItemIcon :hrid="String(choice.abilityHrid || '')" :size="18" />
                <span>{{ abilityName(String(choice.abilityHrid || "")) }}</span>
              </span>
              <span v-if="choice.locked" class="tool-tag">{{ t("已锁定") }}</span>
              <span v-else-if="isAdopted(choice)" class="tool-tag is-brass">{{ t("推荐采纳") }}</span>
              <span v-else class="tool-tag">{{ t("保持当前配置") }}</span>
              <span v-if="isAdopted(choice) && choice.chosen" class="ability-score">
                {{ t("得分 {0}", [Number(choice.chosen?.score || 0).toFixed(3)]) }}
              </span>
            </div>

            <div class="ability-body">
              <div class="config-block">
                <span class="config-label">{{ t("当前配置") }}</span>
                <template v-if="originalLines(choice).length">
                  <code v-for="(line, lineIndex) in originalLines(choice)" :key="`o:${lineIndex}`" class="config-line">{{ line }}</code>
                </template>
                <code v-else class="config-line is-muted">{{ t("立即释放") }}</code>
              </div>
              <span class="config-arrow" aria-hidden="true">→</span>
              <div class="config-block">
                <span class="config-label">{{ t("推荐配置") }}</span>
                <code
                  v-for="(line, lineIndex) in bestLines(choice)"
                  :key="`b:${lineIndex}`"
                  class="config-line"
                  :class="{ 'is-changed': line.changed }"
                >{{ line.text }}</code>
              </div>
            </div>

            <div v-if="netRowsOf(choice).length" class="net-wrap">
              <span class="config-label">{{ t("本槽净效应") }}</span>
              <table class="net-table">
                <tbody>
                  <tr v-for="row in netRowsOf(choice)" :key="row.key">
                    <td class="net-metric">{{ metricLabel(row.key) }}</td>
                    <td class="net-delta">{{ netDeltaText(row) }}</td>
                    <td
                      class="net-verdict"
                      :class="netRowClass(row)"
                    >{{ significanceLabel(row.verdict) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>
        </div>
      </section>
    </template>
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

.filter-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px 14px;
  align-items: end;
}

.filter-bar.is-settings {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

/* 站内默认 .tool-label 是等宽大写英文样式，中文标签沿用会字距不齐，这里统一成正文字体 */
.filter-bar .tool-label,
.party-block .tool-label {
  font-family: var(--font-ui);
  font-size: 12px;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.tool-field.is-wide {
  grid-column: 1 / -1;
}

.lock-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 36px;
  align-items: center;
}

.lock-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: transparent;
  color: var(--text-2);
  font-family: var(--font-ui);
  font-size: 13px;
  cursor: pointer;
  transition: border-color 0.18s var(--ease), color 0.18s var(--ease), background 0.18s var(--ease);
}

.lock-chip:hover:not(:disabled) {
  border-color: var(--brass);
  color: var(--text);
}

.lock-chip.is-locked {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
  background: color-mix(in srgb, var(--brass) 10%, transparent);
  color: var(--brass);
}

.lock-chip-state {
  font-size: 11.5px;
  color: var(--text-3);
}

.lock-chip.is-locked .lock-chip-state {
  color: var(--brass);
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
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
  margin: 14px 0 0;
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
}

.kpi-value.is-positive {
  color: var(--brass);
}

.kpi-value.is-negative {
  color: #d9534f;
}

.kpi-sub {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-3);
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

.result-headline {
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
}

/* 这一行是「中文标签 + 数值」的混排，整段走正文字体，数值用等宽数字对齐 */
.result-delta {
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  color: var(--text-3);
}

.result-delta.is-positive {
  color: var(--brass);
}

.result-delta.is-negative {
  color: #d9534f;
}

.verify-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px 14px;
  margin-top: 14px;
  font-size: 13px;
}

.verify-label {
  font-size: 11.5px;
  letter-spacing: 0.06em;
  color: var(--text-3);
}

.verify-value {
  color: var(--text);
  font-weight: 600;
}

.verify-value.is-positive {
  color: var(--brass);
}

.verify-value.is-negative {
  color: #d9534f;
}

/* 「复验 N 轮 · p = 0.012」同为中文与数值混排，用正文字体 + 等宽数字 */
.verify-sub {
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  color: var(--text-3);
}

.ability-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}

.ability-card {
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  transition: border-color 0.18s var(--ease);
}

.ability-card.is-adopted {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
  background: color-mix(in srgb, var(--brass) 4%, transparent);
}

.ability-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.ability-name {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
}

.ability-score {
  margin-left: auto;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--text-3);
}

.ability-body {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 10px 16px;
  margin-top: 10px;
}

.config-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 200px;
  flex: 1;
}

.config-label {
  font-size: 11.5px;
  letter-spacing: 0.06em;
  color: var(--text-3);
}

/* 触发器条目是本地化句子（条件名 + 比较符），用正文字体而不是等宽字体，
   否则中文字符会被等宽字体带去字距，和页内其它文案明显不齐。 */
.config-line {
  font-family: var(--font-ui);
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text-2);
  white-space: pre-wrap;
  word-break: break-word;
}

.config-line.is-muted {
  color: var(--text-3);
}

.config-line.is-changed {
  color: var(--brass);
  font-weight: 600;
}

.config-arrow {
  align-self: center;
  color: var(--text-3);
}

.net-wrap {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
}

.net-table {
  width: 100%;
  margin-top: 6px;
  border-collapse: collapse;
  font-size: 12.5px;
  line-height: 1.5;
}

.net-table td {
  padding: 4px 8px 4px 0;
  color: var(--text-2);
}

.net-metric {
  width: 110px;
  color: var(--text-3);
}

.net-delta {
  font-family: var(--font-mono);
  font-size: 12px;
}

.net-verdict {
  font-size: 12px;
  color: var(--text-3);
}

.net-verdict.is-positive {
  color: var(--brass);
}

.net-verdict.is-negative {
  color: #d9534f;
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

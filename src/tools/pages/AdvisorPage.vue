<script lang="ts" setup>
import { useToolParams } from "@/tools/composables/useToolParams"
import { useGameStore } from "@/tools/stores/game"
import { getCombatRuntime } from "@/tools/vendor/load"
import { cancelAdvisorScan, runAdvisorScan } from "@/tools/vendor/advisorClient"
import type { AdvisorRow } from "@/tools/vendor/advisorClient"
import { parseSnapshot } from "@/tools/calculator/assets"
import { readJSON } from "@/lib/storage"
import { CHARACTER_IMPORTED_EVENT, parsePartySnapshotText, readPartySnapshots } from "@/lib/characterBridge"
import { navigateTool } from "@/tools/router"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"
import ImportPrompt from "@/tools/components/tool/ImportPrompt.vue"
import ClearCharacterData from "@/tools/components/tool/ClearCharacterData.vue"
import ResetParamsButton from "@/tools/components/tool/ResetParamsButton.vue"
import ScriptInstallHint from "@/tools/components/tool/ScriptInstallHint.vue"
import { useImportScriptState } from "@/tools/composables/useImportScriptState"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import * as Format from "@/tools/utils/format"
import { useTrans } from "@/locales"

type AdvisorSortKey = "score" | "profitPerHour" | "xpPerHour" | "killsPerHour" | "deathsPerHour" | "efficiencyPerHour"

interface AdvisorParams {
  goalPreset: string
  includeGroupZones: boolean
  includeSoloZones: boolean
  quickRounds: number
  refineTopEnabled: boolean
  refineTopCount: number
  refineRounds: number
  simulationMinutes: number
  /** 模拟时长的展示单位，存储始终按分钟 */
  simulationUnit: "minutes" | "hours"
  parallel: number
  customProfitWeight: number
  customXpWeight: number
  dropItemHrids: string[]
}

/** 参考实现的默认值：均衡预设、群体区域、粗排 3 轮、精算 8 目标 × 20 轮、24 小时模拟 */
const DEFAULT_PARAMS: AdvisorParams = {
  goalPreset: "balanced",
  includeGroupZones: true,
  includeSoloZones: false,
  quickRounds: 3,
  refineTopEnabled: true,
  refineTopCount: 8,
  refineRounds: 20,
  simulationMinutes: 1440,
  simulationUnit: "minutes",
  parallel: Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)),
  customProfitWeight: 0.5,
  customXpWeight: 0.5,
  dropItemHrids: []
}

const t = useTrans()
const { missing: importScriptMissing } = useImportScriptState()
const gameStore = useGameStore()

const { params, reset: resetParams } = useToolParams("advisor-params", DEFAULT_PARAMS)
for (const [key, value] of Object.entries(DEFAULT_PARAMS)) {
  if ((params.value as unknown as Record<string, unknown>)[key] === undefined) {
    (params.value as unknown as Record<string, unknown>)[key] = value
  }
}
params.value.dropItemHrids = Array.isArray(params.value.dropItemHrids) ? params.value.dropItemHrids : []

const GOAL_OPTIONS = computed(() => [
  { value: "balanced", label: t("均衡") },
  { value: "profit", label: t("利润优先") },
  { value: "xp", label: t("经验优先") },
  { value: "safe", label: t("安全优先") },
  { value: "custom", label: t("自定义权重") },
  { value: "ironcow", label: t("铁牛效率") }
])

const loading = ref(true)
const loadError = ref("")
const running = ref(false)
const runError = ref("")
const progress = ref({ phase: "" as "" | "quick" | "refine", completed: 0, total: 0 })
const rows = shallowRef<AdvisorRow[]>([])
const topCards = shallowRef<Array<Record<string, any>>>([])
const lastElapsed = ref(0)
const lastFailed = ref(0)
const lastCandidateCount = ref(0)
const sortKey = ref<AdvisorSortKey>("score")
const sortDesc = ref(true)

const dropItemOptions = shallowRef<Array<{ itemHrid: string, name: string }>>([])
const dropItemSearch = ref("")

const advisorModule = shallowRef<any>(null)

async function ensureLoaded() {
  if (advisorModule.value) {
    return true
  }
  try {
    await getCombatRuntime()
    advisorModule.value = await import("@/tools/vendor/combat/services/advisorDropItems.js")
    const filters = currentFilters()
    const options = advisorModule.value.buildAdvisorDropItemOptions(filters) as Array<{ itemHrid: string }>
    dropItemOptions.value = options
      .map((option) => ({
        itemHrid: String(option.itemHrid || ""),
        name: String(gameStore.gameData?.itemDetailMap?.[option.itemHrid]?.name || option.itemHrid || "")
      }))
      .sort((left, right) => left.name.localeCompare(right.name))
    loadError.value = ""
    loading.value = false
    return true
  } catch (error: any) {
    loadError.value = String(error?.message || error)
    loading.value = false
    return false
  }
}

function currentFilters() {
  return {
    includeGroupZones: params.value.includeGroupZones,
    includeSoloZones: params.value.includeSoloZones,
    refineTopEnabled: params.value.refineTopEnabled,
    refineTopCount: params.value.refineTopCount,
    refineRounds: params.value.refineRounds,
    quickRounds: params.value.quickRounds,
    dropItemHrids: params.value.dropItemHrids,
    dropItemWeights: {}
  }
}

const isIroncow = computed(() => params.value.goalPreset === "ironcow")

/** 模拟时长单位：内部一律按分钟存储 */
const durationUnitOptions = computed(() => [
  { value: "minutes", label: t("分钟") },
  { value: "hours", label: t("小时") }
])

const durationUnitProxy = computed({
  get: () => params.value.simulationUnit,
  set: (value: string) => {
    params.value.simulationUnit = value === "hours" ? "hours" : "minutes"
  }
})

/** 按当前单位展示的时长文本，最多两位小数 */
const durationText = computed(() => {
  const minutes = Math.max(1, Math.floor(Number(params.value.simulationMinutes) || 1))
  if (params.value.simulationUnit === "hours") {
    return String(Math.round((minutes / 60) * 100) / 100)
  }
  return String(minutes)
})

/** 只接受正数：留空、负数或非法输入回落到 1，并按单位换算成分钟存储 */
function onDurationChange(event: Event) {
  const input = event.target as HTMLInputElement
  const parsed = Number(input.value)
  const positive = Number.isFinite(parsed) && parsed > 0 ? parsed : 1
  const minutes = params.value.simulationUnit === "hours" ? Math.round(positive * 60) : Math.round(positive)
  params.value.simulationMinutes = Math.min(2880, Math.max(1, minutes))
  input.value = durationText.value
}

/** 「精算前 N 名」里的 N 跟随实际配置的目标数；输入框留空或非法时回退默认 8 名 */
const refineLabel = computed(() => {
  const raw = Number(params.value.refineTopCount)
  const count = Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 8
  return t("精算前 N 名").replace("N", String(count))
})

const filteredDropItems = computed(() => {
  const keyword = dropItemSearch.value.trim().toLowerCase()
  const list = dropItemOptions.value
  const filtered = keyword
    ? list.filter((option) => option.name.toLowerCase().includes(keyword) || option.itemHrid.toLowerCase().includes(keyword))
    : list
  return filtered.slice(0, 60)
})

function isDropItemSelected(hrid: string) {
  return params.value.dropItemHrids.includes(hrid)
}

function toggleDropItem(hrid: string) {
  const list = params.value.dropItemHrids
  params.value.dropItemHrids = list.includes(hrid) ? list.filter((item) => item !== hrid) : [...list, hrid]
}

const selectedDropItems = computed(() =>
  params.value.dropItemHrids.map((hrid) => ({
    hrid,
    name: String(gameStore.gameData?.itemDetailMap?.[hrid]?.name || hrid)
  }))
)

/** 与战斗模拟页共用同一份角色快照与配装：扫描直接用那边的参数口径 */
function readCombatParams() {
  return readJSON<Record<string, any>>("combat-params", {})
}

function loadSnapshot() {
  const saved = readJSON<{ text?: string }>("xiangr-trend:character-snapshot", {})
  if (!saved?.text) {
    return null
  }
  const parsed = parseSnapshot(saved.text)
  return parsed.ok ? (parsed.payload as Record<string, any>) : null
}

/** 是否有可用的角色快照（未导入时显示引导提示，导入后随事件刷新） */
const hasSnapshot = ref(Boolean(loadSnapshot()))

function refreshSnapshotPresence() {
  hasSnapshot.value = Boolean(loadSnapshot())
}

/** 队友快照与配装覆盖：两者按下标对齐，覆盖来自战斗模拟页保存的参数 */
function loadPartyForCombat(combat: Record<string, any>) {
  const overrides = (combat.partyLoadouts || {}) as Record<string, any>
  const snapshots: Record<string, any>[] = []
  const loadouts: Array<Record<string, any> | null> = []
  for (const entry of readPartySnapshots()) {
    const parsed = parsePartySnapshotText(entry.text)
    if (!parsed.ok) {
      continue
    }
    snapshots.push(parsed.payload as Record<string, any>)
    loadouts.push(overrides[String(entry.playerId)] || null)
  }
  return { snapshots, loadouts: loadouts as any }
}

function buildCombatInput(snapshot: Record<string, any>) {
  const combat = readCombatParams()
  const party = loadPartyForCombat(combat)
  return {
    snapshot,
    partySnapshots: party.snapshots,
    partyLoadouts: party.loadouts,
    extra: {
      mooPass: Boolean(combat.mooPass),
      comExp: Number(combat.comExp) || 0,
      comDrop: Number(combat.comDrop) || 0
    },
    pricing: {
      dropMode: (combat.dropMode === "ask" ? "ask" : "bid") as "ask" | "bid",
      consumableMode: (combat.consumableMode === "bid" ? "bid" : "ask") as "ask" | "bid",
      taxMode: (combat.taxMode === "none" ? "none" : "market") as "none" | "market",
      nonTradableValuation: combat.nonTradableValuation !== false
    },
    combatScrollsEnabled: Boolean(combat.combatScrollsEnabled),
    combatScrolls: (combat.scrollSelection || {}) as Record<string, number | null>,
    guildBuffLevels: (combat.guildBuffLevels || {}) as Record<string, number>,
    houseRoomLevels: (combat.houseRoomLevels || {}) as Record<string, number>,
    achievementStates: (combat.achievementStates || {}) as Record<string, boolean>,
    triggerOverrides: (combat.triggerOverrides || {}) as Record<string, any>,
    loadoutId: String(combat.loadoutId || ""),
    combatLoadout: combat.combatLoadout || null
  }
}

function progressPercent() {
  if (!progress.value.total) {
    return 0
  }
  return Math.min(100, Math.round((progress.value.completed / progress.value.total) * 100))
}

async function start() {
  if (running.value) {
    return
  }
  runError.value = ""
  if (!(await ensureLoaded())) {
    return
  }
  const snapshot = loadSnapshot()
  hasSnapshot.value = Boolean(snapshot)
  if (!snapshot) {
    runError.value = ""
    return
  }
  if (isIroncow.value && params.value.dropItemHrids.length === 0) {
    runError.value = t("请至少选择一个目标掉落物品")
    return
  }
  running.value = true
  rows.value = []
  topCards.value = []
  progress.value = { phase: "quick", completed: 0, total: 0 }
  try {
    const result = await runAdvisorScan({
      filters: currentFilters(),
      goalPreset: params.value.goalPreset,
      customWeights: {
        profitPerHour: params.value.customProfitWeight,
        xpPerHour: params.value.customXpWeight
      },
      ironcowWeights: {},
      simulationMinutes: params.value.simulationMinutes,
      parallel: Math.max(1, Math.min(8, Math.floor(params.value.parallel) || 1)),
      combat: buildCombatInput(snapshot),
      onProgress: (next) => {
        progress.value = { phase: next.phase, completed: next.completed, total: next.total }
      }
    })
    rows.value = result.rows
    topCards.value = result.topCards ? Object.values(result.topCards) : []
    lastElapsed.value = result.elapsedMs
    lastFailed.value = result.failedCount
    lastCandidateCount.value = result.candidateCount
  } catch (error: any) {
    const message = String(error?.message || error)
    if (message === "snapshot-required") {
      runError.value = ""
      refreshSnapshotPresence()
    } else {
      runError.value = message
    }
  } finally {
    running.value = false
  }
}

function cancel() {
  cancelAdvisorScan()
  running.value = false
}

const sortedRows = computed(() => {
  const list = [...rows.value]
  if (sortKey.value === "score") {
    return list
  }
  const direction = sortDesc.value ? -1 : 1
  return list.sort((left, right) => {
    const leftValue = Number((left as any)[sortKey.value] || 0)
    const rightValue = Number((right as any)[sortKey.value] || 0)
    return (leftValue - rightValue) * direction
  })
})

function setSort(key: AdvisorSortKey) {
  if (sortKey.value === key) {
    sortDesc.value = !sortDesc.value
    return
  }
  sortKey.value = key
  sortDesc.value = true
}

function sortMark(key: AdvisorSortKey) {
  if (sortKey.value !== key) {
    return ""
  }
  return sortDesc.value ? " ↓" : " ↑"
}

/** 应用到战斗模拟：写回战斗页参数后跳转（战斗页挂载时读取同一份 localStorage） */
function applyRow(row: AdvisorRow) {
  const stored = readCombatParams()
  const next = {
    ...stored,
    mode: "zone",
    runScope: "single",
    useDungeon: false,
    zoneHrid: String(row.targetHrid || stored.zoneHrid || ""),
    difficultyTier: Math.max(0, Math.floor(Number(row.difficultyTier) || 0))
  }
  localStorage.setItem("combat-params", JSON.stringify(next))
  navigateTool("combat")
}

function rowOfCard(card: Record<string, any>) {
  return rows.value.find((item) => item.id === card.rowId)
}

function applyCard(card: Record<string, any>) {
  const row = rowOfCard(card)
  if (row) {
    applyRow(row)
  }
}

function cardValue(card: Record<string, any>) {
  const row = rowOfCard(card)
  if (!row) {
    return ""
  }
  if (card.key === "efficiency") {
    return `${Format.number(row.efficiencyPerHour, 2)} /h`
  }
  if (card.key === "quantity") {
    return `${Format.number(row.weightedDropsPerHour, 2)} /h`
  }
  if (card.key === "profit") {
    return Format.price(row.profitPerHour)
  }
  if (card.key === "xp") {
    return `${Format.number(row.xpPerHour)} /h`
  }
  if (card.key === "safe") {
    return t("死亡 / h") + " " + Format.number(row.deathsPerHour, 2)
  }
  return t("综合评分") + " " + Format.number(row.finalScore, 1)
}

const CARD_TITLES: Record<string, string> = {
  best_overall: "综合最佳",
  best_profit: "最高利润",
  best_efficiency: "最高效率",
  best_quantity: "最高产出",
  best_xp: "最高经验",
  safest: "最安全"
}

onMounted(() => {
  ensureLoaded()
  refreshSnapshotPresence()
  window.addEventListener(CHARACTER_IMPORTED_EVENT, refreshSnapshotPresence)
})

onBeforeUnmount(() => {
  window.removeEventListener(CHARACTER_IMPORTED_EVENT, refreshSnapshotPresence)
})
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <div class="title-row">
          <h1 class="tool-title">
            {{ t("刷图推荐") }}
          </h1>
          <HelpTip class="title-help" :text="t('#刷图推荐说明')" />
        </div>
      </div>
      <div class="tool-head-actions">
        <ClearCharacterData />
      </div>
    </header>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("配置") }}
          <HelpTip :text="t('将光标置于输入框内，使用鼠标滚轮即可便捷地调节数值')" />
        </h2>
        <div class="tool-head-actions">
          <ResetParamsButton @reset="resetParams" />
        </div>
      </div>
      <form class="filter-bar" @submit.prevent>
        <label class="tool-field">
          <span class="tool-label">{{ t("目标") }}</span>
          <ToolSelect v-model="params.goalPreset" :options="GOAL_OPTIONS" :disabled="running" />
        </label>

        <label v-if="params.goalPreset === 'custom'" class="tool-field">
          <span class="tool-label">{{ t("利润权重") }}</span>
          <input v-model.number="params.customProfitWeight" class="tool-input is-num" type="number" min="0" max="1" step="0.05" :disabled="running">
        </label>

        <label v-if="params.goalPreset === 'custom'" class="tool-field">
          <span class="tool-label">{{ t("经验权重") }}</span>
          <input v-model.number="params.customXpWeight" class="tool-input is-num" type="number" min="0" max="1" step="0.05" :disabled="running">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("粗排轮数") }}</span>
          <input v-model.number="params.quickRounds" class="tool-input is-num" type="number" min="1" max="10" :disabled="running">
        </label>

        <div class="tool-field">
          <span class="tool-label">{{ t("模拟时长") }}</span>
          <div class="duration-field">
            <input
              class="tool-input is-num"
              type="number"
              min="0.01"
              step="any"
              :value="durationText"
              :disabled="running"
              @change="onDurationChange"
            >
            <ToolSelect v-model="durationUnitProxy" class="duration-unit" :options="durationUnitOptions" :disabled="running" />
          </div>
        </div>

        <label class="tool-field">
          <span class="tool-label">{{ t("并行线程") }}</span>
          <input v-model.number="params.parallel" class="tool-input is-num" type="number" min="1" max="8" :disabled="running">
        </label>

        <div class="tool-field check-row">
          <label class="tool-check">
            <input v-model="params.includeGroupZones" type="checkbox" :disabled="running">
            <span>{{ t("刷星球") }}</span>
          </label>

          <label class="tool-check">
            <input v-model="params.includeSoloZones" type="checkbox" :disabled="running">
            <span>{{ t("刷单体") }}</span>
          </label>

          <label class="tool-check">
            <input v-model="params.refineTopEnabled" type="checkbox" :disabled="running">
            <span>{{ refineLabel }}</span>
          </label>
        </div>

        <label v-if="params.refineTopEnabled" class="tool-field">
          <span class="tool-label">{{ t("精算目标数") }}</span>
          <input v-model.number="params.refineTopCount" class="tool-input is-num" type="number" min="1" max="32" :disabled="running">
        </label>

        <label v-if="params.refineTopEnabled" class="tool-field">
          <span class="tool-label">{{ t("精算轮数") }}</span>
          <input v-model.number="params.refineRounds" class="tool-input is-num" type="number" min="1" max="30" :disabled="running">
        </label>
      </form>

      <div v-if="isIroncow" class="drop-picker">
        <div class="drop-picker-head">
          <span class="tool-label">{{ t("目标掉落物品") }}</span>
          <input
            v-model="dropItemSearch"
            class="tool-input drop-search"
            type="text"
            :placeholder="t('搜索物品')"
            :disabled="running"
          >
        </div>
        <div v-if="selectedDropItems.length" class="drop-chips">
          <button
            v-for="item in selectedDropItems"
            :key="item.hrid"
            type="button"
            class="drop-chip"
            :disabled="running"
            @click="toggleDropItem(item.hrid)"
          >
            <ToolItemIcon :hrid="item.hrid" :size="16" />
            <span>{{ t(item.name) }}</span>
            <span class="drop-chip-close">×</span>
          </button>
        </div>
        <div class="drop-list">
          <label v-for="item in filteredDropItems" :key="item.itemHrid" class="drop-option">
            <input
              type="checkbox"
              :checked="isDropItemSelected(item.itemHrid)"
              :disabled="running"
              @change="toggleDropItem(item.itemHrid)"
            >
            <ToolItemIcon :hrid="item.itemHrid" :size="18" />
            <span>{{ t(item.name) }}</span>
          </label>
        </div>
      </div>

      <div class="run-bar">
        <button type="button" class="tool-btn is-primary" :disabled="running || loading" @click="start">
          {{ running ? t("扫描中") : t("开始推荐") }}
        </button>
        <button v-if="running" type="button" class="tool-btn is-ghost" @click="cancel">
          {{ t("取消") }}
        </button>
        <span v-if="!running && rows.length" class="tool-tag">
          {{ t("候选") }} {{ lastCandidateCount }} · {{ t("耗时") }} {{ (lastElapsed / 1000).toFixed(1) }}s
          <template v-if="lastFailed"> · {{ t("失败") }} {{ lastFailed }}</template>
        </span>
      </div>

      <div v-if="running" class="progress">
        <div class="progress-track">
          <div class="progress-fill" :style="{ width: `${progressPercent()}%` }" />
        </div>
        <span class="progress-text">
          {{ progress.phase === "refine" ? t("精算中") : t("粗排中") }}
          {{ progress.completed }} / {{ progress.total }}
        </span>
      </div>

      <ScriptInstallHint class="advisor-import-prompt" />
      <p v-if="loadError" class="calc-error">
        {{ t("游戏数据加载失败，请检查网络连接后重试") }}
        <span class="calc-error-detail">{{ loadError }}</span>
      </p>
      <p v-else-if="runError" class="calc-error">
        {{ runError }}
      </p>
      <ImportPrompt v-else-if="!hasSnapshot && !importScriptMissing" class="advisor-import-prompt" />
    </section>

    <section v-if="topCards.length" class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("最佳目标") }}
        </h2>
      </div>
      <div class="kpi-grid">
        <div v-for="card in topCards" :key="card.key" class="kpi">
          <span class="kpi-label">{{ t(CARD_TITLES[card.titleKey] || card.titleKey) }}</span>
          <strong class="kpi-value">
            {{ t(String(card.targetName || "")) }}
          </strong>
          <span class="kpi-sub">{{ cardValue(card) }}</span>
          <button type="button" class="tool-btn is-ghost kpi-btn" @click="applyCard(card)">
            {{ t("应用到战斗模拟") }}
          </button>
        </div>
      </div>
    </section>

    <section v-if="rows.length" class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("推荐结果") }}
        </h2>
        <span class="tool-tag is-brass">{{ rows.length }}</span>
      </div>
      <div class="tool-table-wrap">
        <table class="tool-table">
          <thead>
            <tr>
              <th style="width: 56px">
                {{ t("排名") }}
              </th>
              <th>{{ t("区域") }}</th>
              <th class="is-center" style="width: 72px">
                {{ t("难度") }}
              </th>
              <th class="is-right" style="width: 110px" @click="setSort('profitPerHour')">
                {{ t("利润 / h") }}{{ sortMark("profitPerHour") }}
              </th>
              <th class="is-right" style="width: 110px" @click="setSort('xpPerHour')">
                {{ t("经验 / h") }}{{ sortMark("xpPerHour") }}
              </th>
              <th class="is-right" style="width: 96px" @click="setSort('killsPerHour')">
                {{ t("击杀 / h") }}{{ sortMark("killsPerHour") }}
              </th>
              <th class="is-right" style="width: 96px" @click="setSort('deathsPerHour')">
                {{ t("死亡 / h") }}{{ sortMark("deathsPerHour") }}
              </th>
              <th v-if="isIroncow" class="is-right" style="width: 110px" @click="setSort('efficiencyPerHour')">
                {{ t("效率") }}{{ sortMark("efficiencyPerHour") }}
              </th>
              <th class="is-center" style="width: 88px">
                {{ t("轮次") }}
              </th>
              <th class="is-right" style="width: 112px">
                {{ t("操作") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, index) in sortedRows" :key="row.id">
              <td>{{ index + 1 }}</td>
              <td>
                {{ t(String(row.targetName || row.targetHrid)) }}
              </td>
              <td class="is-center">
                T{{ row.difficultyTier }}
              </td>
              <td class="is-right">
                {{ Format.price(row.profitPerHour) }}
              </td>
              <td class="is-right">
                {{ Format.number(row.xpPerHour) }}
              </td>
              <td class="is-right">
                {{ Format.number(row.killsPerHour, 2) }}
              </td>
              <td class="is-right">
                {{ Format.number(row.deathsPerHour, 2) }}
              </td>
              <td v-if="isIroncow" class="is-right">
                {{ Format.number(row.efficiencyPerHour, 2) }}
              </td>
              <td class="is-center">
                {{ row.successfulRounds }}<template v-if="row.isRefined">*</template>
              </td>
              <td class="is-right">
                <button type="button" class="tool-btn is-ghost" @click="applyRow(row)">
                  {{ t("应用") }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="table-note">
        {{ t("带 * 的行为精算结果；模拟使用战斗模拟页当前的配装、增益与触发器配置。") }}
      </p>
    </section>
  </div>
</template>

<style scoped>
/* 标题与说明问号同排，问号靠标题右上角 */
.title-row {
  display: inline-flex;
  align-items: flex-start;
  gap: 4px;
}

.title-help {
  margin-top: 4px;
  margin-left: 6px;
}

/* 参数区：等宽网格均匀排布，标签紧跟自己的输入框 */
.filter-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px 14px;
  align-items: end;
}

.filter-bar .tool-label {
  font-size: 12px;
  letter-spacing: 0.08em;
  white-space: nowrap;
}

/* 模拟时长与单位下拉同一格：输入框占满剩余宽度 */
.duration-field {
  display: flex;
  gap: 8px;
  align-items: center;
}

.duration-field .tool-input {
  flex: 1;
  min-width: 0;
}

.duration-field .duration-unit {
  flex: none;
  width: 104px;
}

/* 三个勾选项合占一整行，保留间距避免挤在一起 */
.check-row {
  grid-column: 1 / -1;
  flex-flow: row wrap;
  gap: 10px 22px;
  align-items: center;
  height: 36px;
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
}

.drop-picker {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 0 4px;
  border-top: 1px solid var(--line);
}

.drop-picker-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.drop-search {
  max-width: 260px;
}

.drop-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.drop-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: transparent;
  color: var(--text-2);
  font-size: 12px;
  cursor: pointer;
}

.drop-chip:hover {
  border-color: var(--brass);
  color: var(--brass);
}

.drop-chip-close {
  color: var(--text-3);
}

.drop-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 6px 16px;
  max-height: 216px;
  overflow-y: auto;
  padding-right: 4px;
}

.drop-option {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
}

.run-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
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

.kpi-sub {
  display: block;
  margin-top: 2px;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-3);
}

.kpi-btn {
  margin-top: 8px;
}

.table-note {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--text-3);
}

.tool-table thead th[class*="is-right"],
.tool-table thead th:nth-child(3) {
  cursor: pointer;
  user-select: none;
}

.advisor-import-prompt {
  margin-top: 12px;
}
</style>

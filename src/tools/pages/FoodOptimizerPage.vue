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
import {
  applyOptimizerTarget,
  FOOD_OPTIMIZER_MAX_LOCKED_SLOTS,
  FOOD_OPTIMIZER_MAX_ROUNDS,
  FOOD_OPTIMIZER_MAX_STEP_PERCENT,
  FOOD_OPTIMIZER_MIN_ROUNDS,
  FOOD_OPTIMIZER_MIN_STEP_PERCENT,
  FOOD_OPTIMIZER_SEARCH_MODE_COMPLETE,
  FOOD_OPTIMIZER_SEARCH_MODE_TOP10,
  foodOptimizerBusy,
  getDefaultTriggerDtosForHrid,
  getFoodOptimizerItems,
  getFoodOptimizerStore,
  isValidFoodOptimizerSettings,
  normalizeFoodOptimizerZeroDeaths,
  ONE_HOUR,
  resolveMarketPrice,
  snapshotFoodOptimizerInput,
  unwrapStationSnapshot
} from "@/tools/vendor/foodOptimizerBridge"

interface OptimizerParams {
  zoneHrid: string
  difficultyTier: number
  hours: number
}

/** 参考站食物优化器的默认目标：当前首个区域、T0、24 小时模拟 */
const DEFAULT_PARAMS: OptimizerParams = {
  zoneHrid: "",
  difficultyTier: 0,
  hours: 24
}

const t = useTrans()
const { requestImport } = useMainSiteImport()
const gameStore = useGameStore()
const store = getFoodOptimizerStore()

const { params, reset: resetParams } = useToolParams("food-optimizer-params", DEFAULT_PARAMS)
if (typeof params.value.hours !== "number" || !Number.isFinite(params.value.hours)) {
  params.value.hours = DEFAULT_PARAMS.hours
}
if (typeof params.value.difficultyTier !== "number") {
  params.value.difficultyTier = 0
}

/* ------------------------------ 角色与目标 ------------------------------ */

const importing = ref(false)
const importError = ref("")
const importSummary = ref("")

const playerOptions = computed(() => {
  const imported = store.queue?.importedProfileByPlayer || {}
  return (store.players || []).map((player: Record<string, any>) => ({
    value: String(player.id),
    label: `${player.name || t("角色") + " " + player.id}${imported[String(player.id)] === true ? "" : ` (${t("未导入")})`}`
  }))
})

const activePlayerId = computed({
  get: () => String(store.activePlayerId),
  set: (value: string) => {
    store.setActivePlayer(value)
    importSummary.value = ""
  }
})

const zoneOptions = computed(() => {
  const gameData = gameStore.gameData as Record<string, any> | null
  return (store.options?.zones || []).map((zone: Record<string, any>) => {
    const hrid = String(zone.hrid)
    return {
      value: hrid,
      label: actionName(hrid),
      hrid: resolveCombatIconHrid(hrid, gameData) || hrid
    }
  })
})

const difficultyOptions = computed(() => {
  const max = Math.max(0, Math.floor(Number(store.currentMaxDifficulty) || 0))
  return Array.from({ length: max + 1 }, (_, index) => ({ value: String(index), label: `T${index}` }))
})

/** ToolSelect 只接受字符串值，这里与 params.difficultyTier（数字）互转 */
const difficultyValue = computed({
  get: () => String(params.value.difficultyTier ?? 0),
  set: (value: string) => {
    params.value.difficultyTier = Math.max(0, Math.floor(Number(value) || 0))
  }
})

function actionName(hrid: string) {
  const name = gameStore.gameData?.actionDetailMap?.[hrid]?.name
  return name ? t(String(name)) : hrid
}

function itemName(hrid: string) {
  const name = gameStore.gameData?.itemDetailMap?.[hrid]?.name
  return name ? t(String(name)) : hrid
}

/* ------------------------------ 状态快照 ------------------------------ */

const input = computed(() => snapshotFoodOptimizerInput(store) as Record<string, any>)
const running = computed(() => Boolean(store.foodOptimizer?.runtime?.isRunning))
const busy = computed(() => Boolean(foodOptimizerBusy(store)))
const report = computed(() => store.foodOptimizer?.report || null)
const preview = computed(() => {
  const current = store.foodOptimizer?.preview
  return current && current.inputSignature === store.foodOptimizerInputSignature ? current : null
})
const resources = computed(() => preview.value?.resources || null)
const imported = computed(() => store.queue?.importedProfileByPlayer?.[String(store.activePlayerId)] === true)
const prices = computed(() => input.value.prices || { priceTable: {}, consumableMode: "ask" })

/* ------------------------------ 目标同步 ------------------------------ */

watch(
  () => [params.value.zoneHrid, params.value.difficultyTier, params.value.hours],
  () => {
    if (!params.value.zoneHrid) {
      params.value.zoneHrid = String(store.options?.zones?.[0]?.hrid || "")
      return
    }
    applyOptimizerTarget(store, params.value)
    store.setRunScope("single")
  },
  { immediate: true }
)

/* ------------------------------ 候选食物范围 ------------------------------ */

const foodSearch = ref("")
const scopeOpen = ref(true)

const scopeItems = computed(() => {
  const current = resources.value
  if (!current) {
    return [] as Array<{ hrid: string, price: number }>
  }
  const items = getFoodOptimizerItems({
    ...current,
    thresholdStepPercent: store.foodOptimizer.settings.thresholdStepPercent,
    prices: prices.value.priceTable,
    consumableMode: prices.value.consumableMode
  }) as Array<{ hrid: string, price: number } | null>
  return items.filter(Boolean) as Array<{ hrid: string, price: number }>
})

const equippedHrids = computed(() => ((store.activePlayer?.food || []) as Array<string>).filter(Boolean))

const selectedFoodHrids = computed<string[]>(() => {
  const configured = store.foodOptimizer?.settings?.foodHrids
  if (Array.isArray(configured)) {
    return configured as string[]
  }
  return equippedHrids.value
})

const filteredScopeItems = computed(() => {
  const keyword = foodSearch.value.trim().toLowerCase()
  if (!keyword) {
    return scopeItems.value
  }
  return scopeItems.value.filter((item) => itemName(item.hrid).toLowerCase().includes(keyword) || item.hrid.toLowerCase().includes(keyword))
})

function isFoodSelected(hrid: string) {
  return selectedFoodHrids.value.includes(hrid)
}

function setFoodScope(hrids: string[]) {
  store.setFoodOptimizerSettings({ foodHrids: hrids })
}

function toggleFood(hrid: string) {
  const current = selectedFoodHrids.value
  setFoodScope(current.includes(hrid) ? current.filter((item) => item !== hrid) : [...current, hrid])
}

function selectAllFoods() {
  setFoodScope(scopeItems.value.map((item) => item.hrid))
}

function selectEquippedFoods() {
  setFoodScope([...equippedHrids.value])
}

/* ------------------------------ 锁定食物 ------------------------------ */

const lockedFoodHrids = computed<string[]>(() => (store.foodOptimizer?.lockedFoodHrids || []) as string[])
const maxLocked = computed(() => Math.max(0, Math.min(FOOD_OPTIMIZER_MAX_LOCKED_SLOTS, Number(resources.value?.foodSlots || 0) - 1)))

function toggleLock(hrid: string) {
  const current = lockedFoodHrids.value
  if (current.includes(hrid)) {
    store.setFoodOptimizerLockedFoods(current.filter((item) => item !== hrid))
    return
  }
  if (current.length >= maxLocked.value) {
    return
  }
  store.setFoodOptimizerLockedFoods([...current, hrid])
}

interface FoodSlot {
  hrid: string
  slotIndex: number
  triggerCount: number
  price: number
}

const currentSlots = computed<FoodSlot[]>(() => {
  const player = store.activePlayer
  return ((player?.food || []) as Array<string>)
    .map((hrid, slotIndex) => {
      if (!hrid) {
        return null
      }
      const triggers = player?.triggerMap?.[hrid] ?? getDefaultTriggerDtosForHrid(hrid)
      return {
        hrid,
        slotIndex,
        triggerCount: Array.isArray(triggers) ? triggers.length : 0,
        price: Number(resolveMarketPrice(prices.value.priceTable, hrid, prices.value.consumableMode) || 0)
      }
    })
    .filter(Boolean) as FoodSlot[]
})

/* ------------------------------ 搜索设置 ------------------------------ */

const SEARCH_MODE_OPTIONS = computed(() => [
  { value: FOOD_OPTIMIZER_SEARCH_MODE_TOP10, label: t("推荐优先") },
  { value: FOOD_OPTIMIZER_SEARCH_MODE_COMPLETE, label: t("完整搜索") }
])

const searchMode = computed({
  get: () => String(store.foodOptimizer?.settings?.searchMode || FOOD_OPTIMIZER_SEARCH_MODE_TOP10),
  set: (value: string) => {
    store.setFoodOptimizerSettings({ searchMode: value })
  }
})

const stepDraft = ref(store.foodOptimizer?.settings?.thresholdStepPercent)
const roundsDraft = ref(store.foodOptimizer?.settings?.rounds)

watch(
  () => store.foodOptimizer?.settings,
  (settings: Record<string, any>) => {
    stepDraft.value = settings?.thresholdStepPercent
    roundsDraft.value = settings?.rounds
  },
  { deep: true }
)

const validDraft = computed(() =>
  Boolean(isValidFoodOptimizerSettings({
    thresholdStepPercent: stepDraft.value,
    rounds: roundsDraft.value,
    searchMode: searchMode.value,
    requireZeroDeaths: zeroDeaths.value
  }))
)

function updateSetting(key: "thresholdStepPercent" | "rounds", value: string) {
  store.setFoodOptimizerSettings({ [key]: value === "" ? "" : Number(value) })
}

const zeroDeaths = computed({
  get: () => Boolean(normalizeFoodOptimizerZeroDeaths(store.foodOptimizer?.settings?.requireZeroDeaths)),
  set: (value: boolean) => {
    store.setFoodOptimizerSettings({ requireZeroDeaths: Boolean(value) })
  }
})

const candidateCount = computed(() => preview.value?.totalCandidates ?? null)

const maxRounds = computed(() =>
  candidateCount.value == null ? null : (Number(candidateCount.value) + 1) * Number(store.foodOptimizer?.settings?.rounds || 1)
)

const blockReason = computed(() => {
  if (!imported.value) {
    return t("请先导入角色数据")
  }
  if (input.value.runScope !== "single") {
    return t("请在战斗模拟页把运行范围设为单体")
  }
  if (busy.value) {
    return t("正在运行其它任务，请稍后再试")
  }
  if (!selectedFoodHrids.value.length) {
    return t("请至少选择一种候选食物")
  }
  return ""
})

const canStart = computed(() => !running.value && !blockReason.value && validDraft.value && Boolean(resources.value))

const stepDraftInvalid = computed(() => {
  const value = Number(stepDraft.value)
  return !Number.isFinite(value) || value < FOOD_OPTIMIZER_MIN_STEP_PERCENT || value > FOOD_OPTIMIZER_MAX_STEP_PERCENT
})
const roundsDraftInvalid = computed(() => {
  const value = Number(roundsDraft.value)
  return !Number.isInteger(value) || value < FOOD_OPTIMIZER_MIN_ROUNDS || value > FOOD_OPTIMIZER_MAX_ROUNDS
})

/* ------------------------------ 运行 ------------------------------ */

const phaseText = computed(() => {
  const phase = String(store.foodOptimizer?.runtime?.phase || "")
  if (phase === "baseline") {
    return t("计算基线")
  }
  if (phase === "screening") {
    return t("初筛方案")
  }
  if (phase === "searching") {
    return t("搜索最优方案")
  }
  return t("准备中")
})

const progressPercent = computed(() => {
  const value = Number(report.value?.complete ? 1 : store.foodOptimizer?.runtime?.progress || 0)
  return Math.max(0, Math.min(100, Math.round(value * 100)))
})

const runError = computed(() => String(store.foodOptimizer?.runtime?.error || store.foodOptimizer?.previewError || ""))

const reportStale = computed(() => Boolean(store.foodOptimizerReportStale))

const reportHours = computed(() => {
  const limit = Number(report.value?.request?.payload?.simulationTimeLimit)
  return Number.isFinite(limit) && limit > 0 ? limit / ONE_HOUR : params.value.hours
})

const reportDeaths = computed(() => Number(report.value?.baseline?.deaths || 0))
const reportDeathsLabel = computed(() => {
  const rounds = Number(report.value?.request?.rounds)
  return Number.isInteger(rounds) && rounds > 0 ? `${t("累计死亡")}（${rounds} ${t("轮")}）` : t("累计死亡")
})

/* ------------------------------ 导入 ------------------------------ */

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
      importError.value = failures.length
        ? failures.join("；")
        : t("角色快照无法识别，请先在战斗模拟页重新导入角色")
      return
    }
    store.players.forEach((player: Record<string, any>) => {
      player.selected = importedIds.has(String(player.id))
    })
    if (importedIds.has("1")) {
      store.setActivePlayer("1")
    } else {
      store.setActivePlayer(String(Array.from(importedIds)[0]))
    }
    importSummary.value = t("已导入 {0} 个角色", [importedIds.size])
    if (failures.length) {
      importError.value = failures.join("；")
    }
    store.setRunScope("single")
    refreshPreview()
  } catch (error: any) {
    importError.value = String(error?.message || error)
  } finally {
    importing.value = false
  }
}

/* ------------------------------ 结果 ------------------------------ */

interface ResultCard {
  signature: string
  costPerHour: number
  savingsPerHour: number
  deaths: number
  slots: Array<{ hrid: string, slotIndex: number }>
  triggerMap?: Record<string, unknown[]>
}

/** 结果卡片里每种食物在该方案下挂载的触发器数量（缺失按 0 处理） */
function triggerCountOf(card: ResultCard, hrid: string) {
  const list = card.triggerMap?.[hrid]
  return Array.isArray(list) ? list.length : 0
}

const topResults = computed<ResultCard[]>(() => (report.value?.topResults || []) as ResultCard[])
const appliedSignature = computed(() => String(report.value?.appliedSignature || ""))

function applyResult(card: ResultCard) {
  if (running.value) {
    return
  }
  try {
    store.applyFoodOptimizerResult(card.signature, reportStale.value ? { force: true } : undefined)
  } catch (error: any) {
    console.warn("[food-optimizer] apply failed", error)
  }
}

function start() {
  if (!canStart.value) {
    return
  }
  applyOptimizerTarget(store, params.value)
  store.setRunScope("single")
  try {
    const result = store.startFoodOptimizer()
    if (result && typeof result.catch === "function") {
      result.catch((error: unknown) => {
        console.warn("[food-optimizer] run failed", error)
      })
    }
  } catch (error) {
    console.warn("[food-optimizer] run failed", error)
  }
}

function stop() {
  store.stopFoodOptimizer()
}

/* ------------------------------ 预览刷新 ------------------------------ */

function refreshPreview() {
  try {
    const result = store.refreshFoodOptimizerPreview()
    if (result && typeof result.catch === "function") {
      result.catch((error: unknown) => {
        console.warn("[food-optimizer] preview failed", error)
      })
    }
  } catch (error) {
    console.warn("[food-optimizer] preview failed", error)
  }
}

watch(
  [() => store.foodOptimizerInputSignature, running],
  () => {
    refreshPreview()
  },
  { immediate: true }
)

onMounted(() => {
  if (!params.value.zoneHrid) {
    params.value.zoneHrid = String(store.options?.zones?.[0]?.hrid || "")
  }
  // 参考站的价格表独立于本站行情，这里按需拉一次官方市场快照（90 分钟新鲜度内直接命中缓存）。
  const priceLoading = store.ensureMarketPricesLoaded?.()
  if (priceLoading && typeof priceLoading.catch === "function") {
    priceLoading.catch((error: unknown) => {
      console.warn("[food-optimizer] market prices unavailable", error)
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
            {{ t("食物优化器") }}
          </h1>
          <HelpTip class="title-help" :text="t('#食物优化器说明')" />
        </div>
      </div>
      <div class="tool-head-actions">
        <ClearCharacterData />
      </div>
    </header>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("角色与目标") }}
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
          <ToolSelect v-model="activePlayerId" :options="playerOptions" :disabled="running" />
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("目标区域") }}</span>
          <ToolSelect v-model="params.zoneHrid" :options="zoneOptions" :disabled="running" />
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("难度") }}</span>
          <ToolSelect v-model="difficultyValue" :options="difficultyOptions" :disabled="running" />
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("模拟时长（小时）") }}</span>
          <input v-model.number="params.hours" class="tool-input is-num" type="number" min="1" max="168" step="1" :disabled="running">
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
      <ScriptInstallHint />
    </section>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("候选食物范围") }}
        </h2>
        <span class="tool-tag is-brass">{{ selectedFoodHrids.length }} / {{ scopeItems.length }}</span>
      </div>
      <div class="scope-bar">
        <button type="button" class="tool-btn is-ghost" :disabled="running" @click="scopeOpen = !scopeOpen">
          {{ scopeOpen ? t("收起") : t("展开") }}
        </button>
        <button type="button" class="tool-btn is-ghost" :disabled="running" @click="selectAllFoods">
          {{ t("全选") }}
        </button>
        <button type="button" class="tool-btn is-ghost" :disabled="running" @click="selectEquippedFoods">
          {{ t("仅已装备") }}
        </button>
        <input
          v-model="foodSearch"
          class="tool-input scope-search"
          type="text"
          :placeholder="t('搜索物品')"
          :disabled="running"
        >
      </div>
      <div v-if="scopeOpen" class="scope-list">
        <label v-for="item in filteredScopeItems" :key="item.hrid" class="scope-option">
          <input type="checkbox" :checked="isFoodSelected(item.hrid)" :disabled="running" @change="toggleFood(item.hrid)">
          <ToolItemIcon :hrid="item.hrid" :size="18" />
          <span class="scope-name">{{ itemName(item.hrid) }}</span>
          <span
            v-if="equippedHrids.includes(item.hrid)"
            class="scope-equipped"
            :title="t('仅已装备')"
            aria-hidden="true"
          />
          <span class="scope-price">{{ Format.price(item.price) }}</span>
        </label>
        <p v-if="!filteredScopeItems.length" class="tool-hint">
          {{ runError || (imported ? t("请至少选择一种候选食物") : t("请先导入角色数据")) }}
        </p>
      </div>
    </section>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("当前食物") }}
        </h2>
        <span class="tool-tag">
          {{ t("单价模式") }}: {{ prices.consumableMode === "bid" ? t("买单价") : t("卖单价") }}
        </span>
      </div>
      <div class="food-slots">
        <button
          v-for="slot in currentSlots"
          :key="`${slot.slotIndex}:${slot.hrid}`"
          type="button"
          class="food-slot"
          :class="{ 'is-locked': lockedFoodHrids.includes(slot.hrid) }"
          :disabled="running"
          @click="toggleLock(slot.hrid)"
        >
          <span class="food-slot-index">{{ slot.slotIndex + 1 }}</span>
          <ToolItemIcon :hrid="slot.hrid" :size="22" />
          <span class="food-slot-name">{{ itemName(slot.hrid) }}</span>
          <span class="food-slot-meta">{{ t("触发器") }} {{ slot.triggerCount }}</span>
          <span class="food-slot-price">{{ Format.price(slot.price) }}</span>
          <span class="food-slot-lock" :class="{ 'is-on': lockedFoodHrids.includes(slot.hrid) }">
            {{ lockedFoodHrids.includes(slot.hrid) ? t("已锁定") : t("锁定") }}
          </span>
        </button>
        <p v-if="!currentSlots.length" class="tool-hint">
          {{ t("当前角色没有装备食物") }}
        </p>
      </div>
      <p class="tool-hint">
        {{ t("锁定的食物不参与搜索，最多可锁定 {0} 个", [maxLocked]) }}
      </p>
    </section>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("搜索设置") }}
        </h2>
      </div>
      <form class="filter-bar" @submit.prevent>
        <label class="tool-field">
          <span class="tool-label">{{ t("搜索模式") }}</span>
          <ToolSelect v-model="searchMode" :options="SEARCH_MODE_OPTIONS" :disabled="running" />
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("阈值步长（%）") }}</span>
          <input
            v-model="stepDraft"
            class="tool-input is-num"
            type="number"
            :min="FOOD_OPTIMIZER_MIN_STEP_PERCENT"
            :max="FOOD_OPTIMIZER_MAX_STEP_PERCENT"
            step="1"
            :disabled="running"
            :aria-invalid="stepDraftInvalid"
            @input="updateSetting('thresholdStepPercent', ($event.target as HTMLInputElement).value)"
          >
        </label>
        <label class="tool-field">
          <span class="tool-label">{{ t("每轮模拟次数") }}</span>
          <input
            v-model="roundsDraft"
            class="tool-input is-num"
            type="number"
            :min="FOOD_OPTIMIZER_MIN_ROUNDS"
            :max="FOOD_OPTIMIZER_MAX_ROUNDS"
            step="1"
            :disabled="running"
            :aria-invalid="roundsDraftInvalid"
            @input="updateSetting('rounds', ($event.target as HTMLInputElement).value)"
          >
        </label>
        <label class="tool-check filter-check">
          <input v-model="zeroDeaths" type="checkbox" :disabled="running">
          <span>{{ t("排除有死亡的方案") }}</span>
        </label>
      </form>

      <div class="kpi-grid">
        <div class="kpi">
          <span class="kpi-label">{{ t("候选组合") }}</span>
          <strong class="kpi-value">{{ candidateCount == null ? "…" : Format.number(candidateCount, 0) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("最大模拟轮次") }}</span>
          <strong class="kpi-value">{{ maxRounds == null ? "…" : Format.number(maxRounds, 0) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("生命 / 法力 / 槽位") }}</span>
          <strong class="kpi-value">
            {{ resources ? `${Format.number(resources.maxHp, 0)} / ${Format.number(resources.maxMp, 0)} / ${resources.foodSlots}` : "…" }}
          </strong>
        </div>
      </div>

      <p v-if="stepDraftInvalid || roundsDraftInvalid" class="calc-error">
        {{ t("步长或轮次超出允许范围") }}
      </p>
      <p v-else-if="blockReason" class="tool-hint">
        {{ blockReason }}
      </p>
      <p v-if="runError" class="calc-error">
        {{ runError }}
      </p>

      <div class="run-bar">
        <button v-if="!running" type="button" class="tool-btn is-primary" :disabled="!canStart" @click="start">
          {{ t("开始优化") }}
        </button>
        <button v-else type="button" class="tool-btn is-ghost" @click="stop">
          {{ t("停止") }}
        </button>
        <span v-if="running || report" class="progress-text">
          {{ phaseText }} · {{ Format.number(store.foodOptimizer?.runtime?.elapsedSeconds, 1) }}s
        </span>
      </div>

      <div v-if="running || report" class="progress">
        <div class="progress-track">
          <div class="progress-fill" :style="{ width: `${progressPercent}%` }" />
        </div>
        <span class="progress-text">{{ progressPercent }}%</span>
      </div>
    </section>

    <section v-if="report?.baseline" class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("基线方案") }}
        </h2>
        <span class="tool-tag">{{ reportHours }} {{ t("小时") }}</span>
      </div>
      <div class="kpi-grid">
        <div class="kpi">
          <span class="kpi-label">{{ t("每小时成本") }}</span>
          <strong class="kpi-value">{{ Format.price(report.baseline.costPerHour) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ reportDeathsLabel }}</span>
          <strong class="kpi-value">{{ Format.number(reportDeaths, 0) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("法力") }}</span>
          <strong class="kpi-value">
            {{ report.baseline.ranOutOfMana ? t("中途耗尽") : t("全程充足") }}
          </strong>
        </div>
      </div>
      <p v-if="reportStale" class="calc-error">
        {{ t("结果对应的角色或参数已变化，请重新搜索") }}
      </p>
    </section>

    <section v-if="report?.baseline" class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ report.complete ? t("最优方案") : t("部分结果（尚未跑完全部候选）") }}
        </h2>
        <span class="tool-tag is-brass">{{ topResults.length }}</span>
      </div>
      <p v-if="!topResults.length" class="tool-hint">
        {{ t("没有满足条件的方案") }}
      </p>
      <div class="result-list">
        <article
          v-for="(card, index) in topResults"
          :key="card.signature"
          class="result-card"
          :class="{ 'is-top': index === 0, 'is-applied': appliedSignature === card.signature }"
        >
          <div class="result-head">
            <span class="result-rank">#{{ index + 1 }}</span>
            <span class="result-metric">
              <em>{{ t("每小时成本") }}</em>
              <strong>{{ Format.price(card.costPerHour) }}</strong>
            </span>
            <span class="result-metric" :class="card.savingsPerHour >= 0 ? 'is-positive' : 'is-negative'">
              <em>{{ t("较基线节省 / h") }}</em>
              <strong>{{ Format.price(card.savingsPerHour) }}</strong>
            </span>
            <span class="result-metric">
              <em>{{ t("累计死亡") }}</em>
              <strong class="is-mono">{{ Format.number(card.deaths, 0) }}</strong>
            </span>
            <button
              type="button"
              class="tool-btn is-ghost result-apply"
              :disabled="running || appliedSignature === card.signature"
              @click="applyResult(card)"
            >
              {{ appliedSignature === card.signature ? t("已应用") : t("应用为当前食物") }}
            </button>
          </div>
          <div class="result-slots">
            <div v-for="slot in card.slots" :key="`${card.signature}:${slot.slotIndex}`" class="result-slot">
              <ToolItemIcon :hrid="slot.hrid" :size="20" />
              <span class="result-slot-name">{{ itemName(slot.hrid) }}</span>
              <span class="result-slot-meta">{{ t("触发器") }} {{ triggerCountOf(card, slot.hrid) }}</span>
            </div>
          </div>
        </article>
      </div>
    </section>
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

/* 说明/空态文案：沿用站内正文与次要文字的字号、行高与配色 */
.tool-hint {
  margin: 8px 0 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-3);
}

/* 参数区：默认一行 4 格等宽，窄屏逐级收敛为 2 列 / 1 列 */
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

.filter-check {
  grid-column: 1 / -1;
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

/* KPI 指标卡：与资产/地牢等页面同一规格 */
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

/* 与技能路线/刷图推荐页一致的错误文案规格 */
.calc-error {
  margin: 8px 0 0;
  color: var(--tool-down, #d9534f);
  font-size: 12px;
  line-height: 1.5;
  word-break: break-word;
}

.scope-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.scope-search {
  min-width: 180px;
  max-width: 260px;
  margin-left: auto;
}

.scope-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 4px 16px;
  max-height: 264px;
  margin-top: 12px;
  padding: 2px 4px 2px 0;
  overflow-y: auto;
}

.scope-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 6px;
  border-radius: 7px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  transition: background 0.16s var(--ease), color 0.16s var(--ease);
}

.scope-option:hover {
  background: color-mix(in srgb, var(--brass) 8%, transparent);
  color: var(--text);
}

.scope-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scope-equipped {
  flex: none;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--brass);
}

.scope-price {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-3);
}

.food-slots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px;
}

.food-slot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: transparent;
  color: var(--text-2);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.18s var(--ease), background 0.18s var(--ease), color 0.18s var(--ease);
}

.food-slot-index {
  display: grid;
  flex: none;
  place-items: center;
  width: 18px;
  height: 18px;
  border: 1px solid var(--line);
  border-radius: 50%;
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-3);
}

.food-slot-price {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--brass);
}

.food-slot-lock.is-on {
  color: var(--brass);
}

.food-slot.is-locked .food-slot-index {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
  color: var(--brass);
}

.food-slot:hover:not(:disabled) {
  border-color: var(--brass);
  color: var(--text);
}

.food-slot.is-locked {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
  color: var(--brass);
}

.food-slot-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.food-slot-meta {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-3);
}

.food-slot-lock {
  font-size: 11.5px;
  color: var(--text-3);
}

.result-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.result-card {
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  transition: border-color 0.18s var(--ease), background 0.18s var(--ease);
}

.result-card:hover {
  border-color: color-mix(in srgb, var(--brass) 42%, var(--line));
}

.result-card.is-top {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
  background: color-mix(in srgb, var(--brass) 5%, transparent);
}

.result-card.is-applied {
  border-style: dashed;
}

.result-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 18px;
  font-size: 13px;
  color: var(--text-2);
}

.result-rank {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  color: var(--text-3);
}

.result-card.is-top .result-rank {
  color: var(--brass);
}

.result-metric {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.result-metric em {
  font-style: normal;
  font-size: 11.5px;
  color: var(--text-3);
}

.result-metric strong {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.result-metric.is-positive strong {
  color: var(--brass);
}

.result-metric.is-negative strong {
  color: #d9534f;
}

.result-apply {
  margin-left: auto;
}

.result-slots {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.result-slot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px 4px 6px;
  border: 1px solid var(--line);
  border-radius: 999px;
  font-size: 12.5px;
  color: var(--text-2);
}

.result-slot-name {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-slot-meta {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-3);
}

.run-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
}

.run-bar .tool-btn {
  min-width: 120px;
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
</style>

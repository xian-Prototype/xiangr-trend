<script lang="ts" setup>
import type { PlanMode } from "@/tools/vendor/skillingClient"
import { parseSnapshot } from "@/tools/calculator/assets"
import { useToolParams } from "@/tools/composables/useToolParams"
import { useGameStore } from "@/tools/stores/game"
import { usePriceStore } from "@/tools/stores/price"
import { getSkillingRuntime } from "@/tools/vendor/load"
import { cancelSkillingRoute, planSkillingRoute } from "@/tools/vendor/skillingClient"
import { readJSON } from "@/lib/storage"
import { CHARACTER_IMPORTED_EVENT } from "@/lib/characterBridge"
import * as Format from "@/tools/utils/format"
import { getKeyOf } from "@/tools/utils/game"
import { ACTION_ICON_KEYS } from "@/tools/utils/actionIconKeys"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import ScriptInstallHint from "@/tools/components/tool/ScriptInstallHint.vue"
import ClearCharacterData from "@/tools/components/tool/ClearCharacterData.vue"
import ResetParamsButton from "@/tools/components/tool/ResetParamsButton.vue"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import { useTrans } from "@/locales"

const t = useTrans()
const gameStore = useGameStore()
const priceStore = usePriceStore()

/** 参考实现的规划器可规划的 6 个技能 */
const SKILL_LABELS: Record<string, string> = {
  "/skills/foraging": "Foraging",
  "/skills/brewing": "Brewing",
  "/skills/cheesesmithing": "Cheesesmithing",
  "/skills/cooking": "Cooking",
  "/skills/crafting": "Crafting",
  "/skills/tailoring": "Tailoring"
}

const DEFAULT_PARAMS = {
  skillHrid: "",
  fromLevel: 1,
  toLevel: 100,
  mode: "balanced" as PlanMode,
  speed: 0,
  efficiency: 0,
  output: 0,
  exp: 0,
  saleTaxPercent: 4,
  useSnapshot: true
}

const { params, reset: resetParams } = useToolParams("skilling-params", DEFAULT_PARAMS)

/** 资产估值页导入的角色快照，在这里复用其装备 / 饮品 / 房屋等加成 */
const snapshot = shallowRef<{ payload: Record<string, any> } | null>(null)

/** 每次重算都重新读一次快照：在别的标签页刚导入时无需刷新页面 */
function loadSnapshot() {
  const saved = readJSON<{ text?: string }>("xiangr-trend:character-snapshot", {})
  if (!saved?.text) {
    return null
  }
  const parsed = parseSnapshot(saved.text)
  return parsed.ok ? (parsed.payload as Record<string, any>) : null
}

const initialSnapshot = loadSnapshot()
snapshot.value = initialSnapshot ? { payload: initialSnapshot } : null

/** 油猴脚本导入角色后重新读取快照，并把起始等级对齐到角色当前等级 */
function onCharacterImported() {
  const payload = loadSnapshot()
  snapshot.value = payload ? { payload } : null
  if (!payload) {
    return
  }
  params.value.useSnapshot = true
  const level = skillLevels.value[params.value.skillHrid]
  if (level) {
    params.value.fromLevel = level
  }
}

window.addEventListener(CHARACTER_IMPORTED_EVENT, onCharacterImported)
onBeforeUnmount(() => {
  window.removeEventListener(CHARACTER_IMPORTED_EVENT, onCharacterImported)
})

/** 快照里每项技能的当前等级，用于下拉展示与一键同步起始等级 */
const skillLevels = computed<Record<string, number>>(() => {
  const list = (snapshot.value?.payload as Record<string, any> | undefined)?.characterSkills
  const levels: Record<string, number> = {}
  if (Array.isArray(list)) {
    for (const entry of list) {
      const hrid = String(entry?.skillHrid || "")
      const level = Number(entry?.level)
      if (hrid && Number.isFinite(level)) {
        levels[hrid] = level
      }
    }
  }
  return levels
})

const currentSkillLevel = computed(() => skillLevels.value[params.value.skillHrid] ?? 0)

/** 切换职业时把起始等级自动对齐到该职业的当前等级 */
watch(
  () => params.value.skillHrid,
  (skillHrid) => {
    const level = skillLevels.value[skillHrid]
    if (!level || !runtime.value) {
      return
    }
    params.value.fromLevel = level
    if (params.value.toLevel <= level) {
      params.value.toLevel = Math.min(maxLv.value, level + 1)
    }
  }
)

/** 技能索引与经验表由游戏数据投影得到，数据没就绪时这里会一直等到超时 */
const runtime = shallowRef<any>(null)
const loadError = ref("")

async function ensureRuntime(retry = 0) {
  if (runtime.value) {
    return
  }
  try {
    runtime.value = await getSkillingRuntime()
    loadError.value = ""
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error)
    // 首次进页面时数据可能还在加载，自动再试几次
    if (retry < 3) {
      window.setTimeout(() => ensureRuntime(retry + 1), 1500 * (retry + 1))
    }
  }
}

onMounted(ensureRuntime)

const skills = computed(() =>
  ((runtime.value?.skillingIndex?.skillHrids ?? []) as string[]).map(hrid => ({
    hrid,
    name: SKILL_LABELS[hrid] || hrid
  }))
)

/** 自绘下拉的选项：带上角色当前等级，方便直接对比 */
const skillOptions = computed(() =>
  skills.value.map(skill => ({
    value: skill.hrid,
    label: skillLevels.value[skill.hrid] ? `${t(skill.name)} · ${skillLevels.value[skill.hrid]}` : t(skill.name)
  }))
)

const maxLv = computed(() => Math.max(1, (runtime.value?.levelExperienceTable?.length ?? 201) - 1))

watch(skills, (list) => {
  if (list.length && !list.some(skill => skill.hrid === params.value.skillHrid)) {
    params.value.skillHrid = list[0].hrid
  }
}, { immediate: true })

const fromLevel = computed(() => Math.max(1, Math.min(maxLv.value, Math.floor(Number(params.value.fromLevel) || 1))))
const toLevel = computed(() => Math.max(fromLevel.value, Math.min(maxLv.value, Math.floor(Number(params.value.toLevel) || fromLevel.value))))

const actionIndex = computed(() => {
  const map = new Map<string, any>()
  for (const action of runtime.value?.skillingIndex?.actions ?? []) {
    map.set(action.hrid, action)
  }
  return map
})

/** 优先用官方 actions_sprite 里的动作专属图标（采集地点），没有才回退到产物图标 */
function iconHridOf(actionHrid?: string) {
  const key = getKeyOf(actionHrid)
  return actionHrid && key && ACTION_ICON_KEYS.has(key) ? actionHrid : outputHridOf(actionHrid)
}

function outputHridOf(actionHrid?: string) {
  const action = actionHrid ? actionIndex.value.get(actionHrid) : null
  if (!action) {
    return ""
  }
  const output = action.outputItems?.[0]?.itemHrid
  if (output) {
    return output
  }
  // 采集类动作没有 outputItems，取掉率最高的掉落物当图标（原来固定取第一个，容易取到稀有掉落）
  const drops = Array.isArray(action.dropTable)
    ? action.dropTable.filter((entry: Record<string, any>) => entry?.itemHrid)
    : []
  if (!drops.length) {
    return ""
  }
  const primary = drops.reduce((left: Record<string, any>, right: Record<string, any>) =>
    (Number(right.dropRate) || 0) > (Number(left.dropRate) || 0) ? right : left
  )
  return String(primary?.itemHrid || "")
}

function itemNameOf(hrid?: string) {
  return hrid ? gameStore.gameData?.itemDetailMap?.[hrid]?.name || "" : ""
}

/** 展开展示的饮品：同名合并数量（总共要准备的瓶数），不截断 */
function drinkChips(phases: any[]) {
  const totals = new Map<string, number>()
  for (const phase of phases) {
    for (const drink of phase?.drinks ?? []) {
      const hrid = String(drink?.itemHrid || "")
      if (!hrid) {
        continue
      }
      const count = Math.max(0, Math.round(Number(drink?.count) || 0))
      totals.set(hrid, (totals.get(hrid) || 0) + count)
    }
  }
  return Array.from(totals.entries()).map(([hrid, count]) => ({
    key: hrid,
    name: t(itemNameOf(hrid) || hrid),
    count
  }))
}

/** 展开展示的装备：保留强化等级（如 +7），与数量区分开 */
function equipmentChips(phases: any[]) {
  const entries = new Map<string, { key: string, name: string, boost: string }>()
  for (const phase of phases) {
    for (const item of phase?.equipment ?? []) {
      const hrid = String(item?.itemHrid || "")
      if (!hrid) {
        continue
      }
      const level = Math.max(0, Math.trunc(Number(item?.enhancementLevel) || 0))
      const key = `${hrid}@${level}`
      if (!entries.has(key)) {
        entries.set(key, {
          key,
          name: t(itemNameOf(hrid) || hrid),
          boost: level > 0 ? `+${level}` : ""
        })
      }
    }
  }
  return Array.from(entries.values())
}

/** 把每个原始小段展开成一行，供用户查看同等级内的具体步骤（续杯/换装顺序） */
function buildPhaseRows(phases: any[], bandKey: string) {
  return phases.map((phase, index) => {
    const hours = Number(phase.durationHours) || 0
    const netCost = Number(phase.netCost) || 0
    const gainedExperience = Number(phase.gainedExperience) || 0
    const icon = outputHridOf(phase.actionHrid)
    return {
      key: `${bandKey}-phase-${index}`,
      icon,
      name: t(phase.actionName || ""),
      outputName: itemNameOf(icon),
      fromLevel: Number(phase.fromLevel) || 0,
      toLevel: Number(phase.toLevel) || 0,
      drinks: drinkChips([phase]),
      equipment: equipmentChips([phase]),
      expPerHour: hours > 0 ? gainedExperience / hours : 0,
      netPerHour: hours > 0 ? netCost / hours : 0,
      netPerExp: gainedExperience > 0 ? netCost / gainedExperience : 0,
      hours,
      net: netCost
    }
  })
}

function uniqueList(values: Array<string | undefined>) {
  const seen = new Set<string>()
  const result: string[] = []
  for (const value of values) {
    if (!value || seen.has(value)) {
      continue
    }
    seen.add(value)
    result.push(value)
  }
  return result
}

/**
 * 原始规划段会被饮品续杯、换装拆成很多小段（甚至同一等级出现多行），
 * 这里按等级区间合并：同等级内的零进度小段并入相邻区间，同一区间多段汇总为一行，
 * 让表格自上而下直接对应每个等级区间该做的事。
 */
function groupSegmentsByLevel(segments: any[]) {
  const bands: Array<{ fromLevel: number, toLevel: number, phases: any[] }> = []
  let pending: any[] = []
  const pushBand = (band: { fromLevel: number, toLevel: number, phases: any[] }) => {
    const previous = bands[bands.length - 1]
    if (previous && previous.fromLevel === band.fromLevel && previous.toLevel === band.toLevel) {
      previous.phases.push(...band.phases)
      return
    }
    bands.push(band)
  }
  for (const segment of segments) {
    const from = Number(segment?.fromLevel) || 0
    const to = Number(segment?.toLevel) || 0
    if (to > from) {
      pushBand({ fromLevel: from, toLevel: to, phases: [...pending, segment] })
      pending = []
    } else {
      pending.push(segment)
    }
  }
  if (pending.length) {
    const previous = bands[bands.length - 1]
    if (previous) {
      previous.phases.push(...pending)
    } else {
      const from = Number(pending[0]?.fromLevel) || 0
      pushBand({
        fromLevel: from,
        toLevel: Number(pending[pending.length - 1]?.toLevel) || from,
        phases: pending
      })
    }
  }
  return bands
}

const plan = ref<any>(null)
const loading = ref(false)
const errorMessage = ref("")

const priceTick = ref(0)
watch([() => gameStore.marketData, () => priceStore.activated], () => {
  priceTick.value += 1
})
watch(priceStore, () => {
  priceTick.value += 1
}, { deep: true })

let runToken = 0
async function recalc() {  if (!runtime.value || !params.value.skillHrid) {
    return
  }
  const token = ++runToken
  loading.value = true
  errorMessage.value = ""
  const payload = loadSnapshot()
  snapshot.value = payload ? { payload } : null
  try {
    const raw = await planSkillingRoute({
      skillHrid: params.value.skillHrid,
      fromLevel: fromLevel.value,
      toLevel: toLevel.value,
      mode: params.value.mode,
      saleTaxPercent: Math.min(100, Math.max(0, Number(params.value.saleTaxPercent ?? 4))),
      snapshot: payload,
      useSnapshot: Boolean(params.value.useSnapshot && payload),
      manual: {
        speed: Number(params.value.speed) || 0,
        efficiency: Number(params.value.efficiency) || 0,
        output: Number(params.value.output) || 0,
        exp: Number(params.value.exp) || 0
      }
    })
    if (token !== runToken) {
      return
    }
    plan.value = raw?.plansBySkill?.[params.value.skillHrid] ?? null
  } catch (error) {
    if (token === runToken) {
      errorMessage.value = error instanceof Error ? error.message : String(error)
      plan.value = null
    }
  } finally {
    if (token === runToken) {
      loading.value = false
    }
  }
}

let recalcTimer: number | undefined
watch([
  () => params.value.skillHrid,
  fromLevel,
  toLevel,
  () => params.value.mode,
  () => params.value.saleTaxPercent,
  () => params.value.speed,
  () => params.value.efficiency,
  () => params.value.output,
  () => params.value.exp,
  () => params.value.useSnapshot,
  priceTick,
  runtime
], () => {
  window.clearTimeout(recalcTimer)
  recalcTimer = window.setTimeout(recalc, 260)
}, { immediate: true })

onBeforeUnmount(() => {
  window.clearTimeout(recalcTimer)
  cancelSkillingRoute()
})

const expandedRows = ref<Record<string, boolean>>({})
function toggleRow(key: string) {
  expandedRows.value = { ...expandedRows.value, [key]: !expandedRows.value[key] }
}

watch(() => plan.value, () => {
  expandedRows.value = {}
})

const rows = computed(() => {
  const segments = ((plan.value?.segments ?? []) as any[]).filter(Boolean)
  return groupSegmentsByLevel(segments).map((band, index) => {
    const phases = band.phases
    const key = `${band.fromLevel}-${band.toLevel}-${index}`
    const hours = phases.reduce((sum, phase) => sum + (Number(phase.durationHours) || 0), 0)
    const netCost = phases.reduce((sum, phase) => sum + (Number(phase.netCost) || 0), 0)
    const gainedExperience = phases.reduce((sum, phase) => sum + (Number(phase.gainedExperience) || 0), 0)
    const actionNames = uniqueList(phases.map(phase => phase?.actionName))
    const primaryActionHrid = phases[0]?.actionHrid
    const icon = outputHridOf(primaryActionHrid)
    return {
      key,
      icon,
      name: actionNames.map(name => t(name)).join(" / "),
      outputName: itemNameOf(icon),
      fromLevel: band.fromLevel,
      toLevel: band.toLevel,
      phaseCount: phases.length,
      phases: buildPhaseRows(phases, key),
      drinks: drinkChips(phases),
      equipment: equipmentChips(phases),
      expPerHour: hours > 0 ? gainedExperience / hours : 0,
      netPerHour: hours > 0 ? netCost / hours : 0,
      netPerExp: gainedExperience > 0 ? netCost / gainedExperience : 0,
      hours,
      net: netCost
    }
  })
})

const ranking = computed(() => ((plan.value?.alternatives ?? []) as any[]).slice(0, 12).map(item => {
  const hours = Number(item.durationHours) || 0
  const netCost = Number(item.netCost) || 0
  return {
    hrid: item.actionHrid,
    icon: iconHridOf(item.actionHrid),
    name: item.actionName,
    level: item.skillLevel,
    expPerHour: Number(item.experiencePerHour) || 0,
    netPerHour: hours > 0 ? netCost / hours : 0,
    netPerExp: Number(item.costPerExperience) || 0
  }
}))

const MODES: Array<{ value: PlanMode, label: string }> = [
  { value: "cost", label: "最省钱" },
  { value: "speed", label: "最快" },
  { value: "balanced", label: "均衡" }
]

function setMode(mode: PlanMode) {
  params.value.mode = mode
}

/** 净花费为负数时是净赚，颜色按盈亏区分 */
function netClass(net: number) {
  return net < 0 ? "tool-text-up" : "tool-text-down"
}

/** 时长按小时展示：升级路线动辄上千小时，h/m/s 在这里既难读也容易看漏位数 */
function duration(hours: number) {
  if (!Number.isFinite(hours) || hours <= 0) {
    return "—"
  }
  const totalMinutes = Math.round(hours * 60)
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  if (h <= 0) {
    return `${m}m`
  }
  return `${Format.number(h)}h ${String(m).padStart(2, "0")}m`
}
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <h1 class="tool-title">
          {{ t("生活技能路线") }}
        </h1>
      </div>
      <div class="tool-head-actions">
        <ClearCharacterData />
      </div>
    </header>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("路线参数") }}
          <HelpTip :text="t('#技能路线说明')" />
        </h2>
        <div class="head-actions" data-tm-import-anchor="simulator-home-actions">
          <ResetParamsButton @reset="resetParams" />
          <!-- 油猴脚本会把「一键导入」按钮插到这个占位后面 -->
          <span data-tm-import-reference="import-export" hidden />
          <span v-if="loading" class="tool-tag">
            {{ t("计算中") }}
          </span>
        </div>
      </div>

      <ScriptInstallHint />

      <form class="filter-bar" @submit.prevent>
        <label class="tool-field field-skill">
          <span class="tool-label">{{ t("技能") }}</span>
          <ToolSelect v-model="params.skillHrid" :options="skillOptions" />
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("起始等级") }}</span>
          <div class="field-inline">
            <input v-model.number="params.fromLevel" class="tool-input is-num" type="number" min="1" :max="maxLv">
            <button
              type="button"
              class="tool-btn is-ghost field-sync"
              :disabled="!currentSkillLevel"
              @click="params.fromLevel = currentSkillLevel"
            >
              {{ t("同步技能等级") }}
            </button>
          </div>
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("目标等级") }}</span>
          <input v-model.number="params.toLevel" class="tool-input is-num" type="number" min="1" :max="maxLv">
        </label>

        <div class="tool-field">
          <span class="tool-label">{{ t("目标模式") }}</span>
          <div class="tool-segment">
            <button
              v-for="mode in MODES"
              :key="mode.value"
              type="button"
              :class="{ 'is-active': params.mode === mode.value }"
              @click="setMode(mode.value)"
            >
              {{ t(mode.label) }}
            </button>
          </div>
        </div>

        <label class="tool-field">
          <span class="tool-label">{{ t("出售税率%") }}</span>
          <input v-model.number="params.saleTaxPercent" class="tool-input is-num" type="number" min="0" max="100">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("速度加成%") }}</span>
          <input v-model.number="params.speed" class="tool-input is-num" type="number" min="-100" max="500" :disabled="params.useSnapshot">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("效率加成%") }}</span>
          <input v-model.number="params.efficiency" class="tool-input is-num" type="number" min="-100" max="500" :disabled="params.useSnapshot">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("产出加成%") }}</span>
          <input v-model.number="params.output" class="tool-input is-num" type="number" min="-100" max="500" :disabled="params.useSnapshot">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("经验加成%") }}</span>
          <input v-model.number="params.exp" class="tool-input is-num" type="number" min="-100" max="500" :disabled="params.useSnapshot">
        </label>

        <label class="tool-check field-check">
          <input v-model="params.useSnapshot" type="checkbox" :disabled="!snapshot">
          <span>{{ t("使用快照加成") }}</span>
        </label>
      </form>

      <p v-if="loadError" class="calc-error">
        {{ t("游戏数据加载失败，请检查网络连接后重试") }}
        <span class="calc-error-detail">{{ loadError }}</span>
      </p>
      <p v-if="errorMessage" class="calc-error">
        {{ errorMessage }}
      </p>
    </section>

    <section v-if="plan" class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("路线方案") }}
          <HelpTip :text="t('#路线方案说明')" />
        </h2>
        <span class="tool-tag is-brass">
          {{ t(SKILL_LABELS[params.skillHrid] || params.skillHrid) }} · {{ fromLevel }}–{{ toLevel }}
        </span>
      </div>

      <div class="kpi-grid">
        <div class="kpi">
          <span class="kpi-label">{{ t("总经验") }}</span>
          <strong class="kpi-value">{{ Format.number(plan.totalExperience) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("总时长") }}</span>
          <strong class="kpi-value">{{ duration(plan.totalDurationHours) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("总花费") }}</span>
          <strong class="kpi-value" :class="netClass(plan.totalNetCost)">{{ Format.price(plan.totalNetCost) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("每点经验花费") }}</span>
          <strong class="kpi-value" :class="netClass(plan.costPerExperience)">{{ Format.number(plan.costPerExperience, 2) }}</strong>
        </div>
        <div class="kpi">
          <span class="kpi-label">{{ t("经验 / h") }}</span>
          <strong class="kpi-value">{{ Format.number(plan.experiencePerHour) }}</strong>
        </div>
      </div>

      <div class="tool-table-wrap">
        <table class="tool-table">
          <thead>
            <tr>
              <th style="width: 52px" />
              <th>{{ t("动作") }}</th>
              <th class="is-center" style="width: 92px">
                {{ t("等级区间") }}
              </th>
              <th>
                {{ t("饮品") }}
              </th>
              <th>
                {{ t("装备") }}
              </th>
              <th class="is-right">
                {{ t("经验 / h") }}
              </th>
              <th class="is-right">
                {{ t("净花费 / h") }}
              </th>
              <th class="is-right">
                {{ t("每点经验花费") }}
              </th>
              <th class="is-right">
                {{ t("单项时长") }}
              </th>
              <th class="is-right">
                {{ t("单项花费") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <template v-for="row in rows" :key="row.key">
              <tr class="route-row">
                <td>
                  <ToolItemIcon :hrid="row.icon" />
                </td>
                <td class="cell-name">
                  {{ row.name }}
                  <span class="cell-sub">{{ t(row.outputName) }}</span>
                </td>
                <td class="is-center is-num">
                  <span class="range-label">{{ row.fromLevel }} → {{ row.toLevel }}</span>
                  <button
                    v-if="row.phaseCount > 1"
                    type="button"
                    class="phase-toggle"
                    :aria-expanded="Boolean(expandedRows[row.key])"
                    @click="toggleRow(row.key)"
                  >
                    {{ expandedRows[row.key] ? t("收起阶段") : t("展开 {0} 个阶段", [row.phaseCount]) }}
                  </button>
                </td>
                <td>
                  <div class="chip-list">
                    <span v-for="drink in row.drinks" :key="drink.key" class="item-chip is-drink">
                      {{ drink.name }}
                      <span v-if="drink.count > 0" class="chip-count">×{{ Format.number(drink.count) }}</span>
                    </span>
                    <span v-if="!row.drinks.length" class="cell-muted">—</span>
                  </div>
                </td>
                <td>
                  <div class="chip-list">
                    <span v-for="item in row.equipment" :key="item.key" class="item-chip">
                      {{ item.name }}
                      <span v-if="item.boost" class="chip-boost">{{ item.boost }}</span>
                    </span>
                    <span v-if="!row.equipment.length" class="cell-muted">—</span>
                  </div>
                </td>
                <td class="is-right is-num">
                  {{ Format.number(row.expPerHour) }}
                </td>
                <td class="is-right is-num" :class="netClass(row.netPerHour)">
                  {{ Format.price(row.netPerHour) }}
                </td>
                <td class="is-right is-num" :class="netClass(row.netPerExp)">
                  {{ Format.number(row.netPerExp, 2) }}
                </td>
                <td class="is-right is-num">
                  {{ duration(row.hours) }}
                </td>
                <td class="is-right is-num" :class="netClass(row.net)">
                  {{ Format.price(row.net) }}
                </td>
              </tr>
              <template v-if="expandedRows[row.key]">
                <tr v-for="(phase, phaseIndex) in row.phases" :key="phase.key" class="phase-row">
                  <td>
                    <div class="phase-indent">
                      <span class="phase-index">{{ phaseIndex + 1 }}</span>
                      <ToolItemIcon :hrid="phase.icon" />
                    </div>
                  </td>
                  <td class="cell-name">
                    <span class="phase-name">{{ phase.name }}</span>
                    <span class="cell-sub">{{ t(phase.outputName) }}</span>
                  </td>
                  <td class="is-center is-num">
                    {{ phase.fromLevel }}–{{ phase.toLevel }}
                  </td>
                  <td>
                    <div class="chip-list">
                      <span v-for="drink in phase.drinks" :key="drink.key" class="item-chip is-drink">
                        {{ drink.name }}
                        <span v-if="drink.count > 0" class="chip-count">×{{ Format.number(drink.count) }}</span>
                      </span>
                      <span v-if="!phase.drinks.length" class="cell-muted">—</span>
                    </div>
                  </td>
                  <td>
                    <div class="chip-list">
                      <span v-for="item in phase.equipment" :key="item.key" class="item-chip">
                        {{ item.name }}
                        <span v-if="item.boost" class="chip-boost">{{ item.boost }}</span>
                      </span>
                      <span v-if="!phase.equipment.length" class="cell-muted">—</span>
                    </div>
                  </td>
                  <td class="is-right is-num">
                    {{ Format.number(phase.expPerHour) }}
                  </td>
                  <td class="is-right is-num" :class="netClass(phase.netPerHour)">
                    {{ Format.price(phase.netPerHour) }}
                  </td>
                  <td class="is-right is-num" :class="netClass(phase.netPerExp)">
                    {{ Format.number(phase.netPerExp, 2) }}
                  </td>
                  <td class="is-right is-num">
                    {{ duration(phase.hours) }}
                  </td>
                  <td class="is-right is-num" :class="netClass(phase.net)">
                    {{ Format.price(phase.net) }}
                  </td>
                </tr>
              </template>
            </template>
            <tr v-if="rows.length === 0">
              <td colspan="10" class="is-center tool-muted">
                {{ loading ? t("计算中") : t("暂无数据") }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("可选动作排行") }}
        </h2>
        <span class="tool-tag">
          {{ t("等级") }} {{ fromLevel }}
        </span>
      </div>

      <div class="tool-table-wrap">
        <table class="tool-table">
          <thead>
            <tr>
              <th style="width: 52px" />
              <th>{{ t("动作") }}</th>
              <th class="is-center" style="width: 72px">
                {{ t("等级") }}
              </th>
              <th class="is-right">
                {{ t("经验 / h") }}
              </th>
              <th class="is-right">
                {{ t("净花费 / h") }}
              </th>
              <th class="is-right">
                {{ t("每点经验花费") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in ranking" :key="row.hrid">
              <td>
                <ToolItemIcon :hrid="row.icon" />
              </td>
              <td class="cell-name">
                {{ t(row.name) }}
              </td>
              <td class="is-center is-num">
                {{ row.level }}
              </td>
              <td class="is-right is-num">
                {{ Format.number(row.expPerHour) }}
              </td>
              <td class="is-right is-num" :class="netClass(row.netPerHour)">
                {{ Format.price(row.netPerHour) }}
              </td>
              <td class="is-right is-num" :class="netClass(row.netPerExp)">
                {{ Format.number(row.netPerExp, 2) }}
              </td>
            </tr>
            <tr v-if="ranking.length === 0">
              <td colspan="6" class="is-center tool-muted">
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

.field-skill {
  grid-column: span 2;
}

.field-inline {
  display: flex;
  gap: 6px;
  align-items: center;
}

.field-inline .tool-input {
  min-width: 0;
}

.field-sync {
  height: 36px;
  padding: 0 10px;
  font-size: 12px;
  white-space: nowrap;
}

.calc-error {
  margin: 8px 0 0;
  color: var(--tool-down, #d9534f);
  font-size: 12px;
}

.range-label {
  display: block;
  font-weight: 600;
  white-space: nowrap;
}

.phase-toggle {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-top: 4px;
  padding: 2px 7px;
  border: 1px solid color-mix(in srgb, var(--brass) 38%, var(--line));
  border-radius: 6px;
  background: color-mix(in srgb, var(--brass) 9%, transparent);
  color: var(--brass);
  font-size: 11px;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.16s var(--ease), background 0.16s var(--ease);
}

.phase-toggle:hover,
.phase-toggle:focus-visible {
  border-color: var(--brass);
  background: color-mix(in srgb, var(--brass) 18%, transparent);
  outline: none;
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  align-items: center;
}

.item-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 2px 7px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--surface-1);
  color: var(--text-2);
  font-size: 11.5px;
  line-height: 1.45;
  white-space: nowrap;
}

.item-chip.is-drink {
  border-color: color-mix(in srgb, var(--brass) 38%, var(--line));
  background: color-mix(in srgb, var(--brass) 8%, transparent);
  color: var(--text);
}

.chip-count {
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.chip-boost {
  color: var(--brass);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.cell-muted {
  color: var(--text-3);
}

.route-row > td {
  vertical-align: top;
}

.phase-row > td {
  background: color-mix(in srgb, var(--surface-1) 55%, transparent);
  border-top-color: color-mix(in srgb, var(--line) 55%, transparent);
  vertical-align: top;
}

.phase-row .cell-name,
.phase-row .is-num {
  color: var(--text-2);
}

.phase-indent {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: center;
  padding-left: 6px;
}

.phase-index {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--surface-1);
  color: var(--text-3);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

.phase-name {
  font-weight: 500;
  color: var(--text);
}

.calc-error-detail {
  opacity: 0.7;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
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
}

@media (max-width: 900px) {
  .filter-bar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 520px) {
  .filter-bar {
    grid-template-columns: minmax(0, 1fr);
  }

  .field-skill {
    grid-column: span 1;
  }
}
</style>

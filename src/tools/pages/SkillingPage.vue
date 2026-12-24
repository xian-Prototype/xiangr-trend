<script lang="ts" setup>
import type { PlanMode } from "@/tools/vendor/skillingClient"
import { parseSnapshot } from "@/tools/calculator/assets"
import { useMemory } from "@/tools/composables/useMemory"
import { useGameStore } from "@/tools/stores/game"
import { usePriceStore } from "@/tools/stores/price"
import { getSkillingRuntime } from "@/tools/vendor/load"
import { cancelSkillingRoute, planSkillingRoute } from "@/tools/vendor/skillingClient"
import { readJSON } from "@/lib/storage"
import { CHARACTER_IMPORTED_EVENT } from "@/lib/characterBridge"
import * as Format from "@/tools/utils/format"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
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

const params = useMemory("skilling-params", {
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
})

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

/** 油猴脚本导入角色后重新读取快照 */
function onCharacterImported() {
  const payload = loadSnapshot()
  snapshot.value = payload ? { payload } : null
  if (payload) {
    params.value.useSnapshot = true
  }
}

window.addEventListener(CHARACTER_IMPORTED_EVENT, onCharacterImported)
onBeforeUnmount(() => {
  window.removeEventListener(CHARACTER_IMPORTED_EVENT, onCharacterImported)
})

/** 技能索引与经验表由游戏数据投影得到，数据没就绪时这里会一直等到超时 */
const runtime = shallowRef<any>(null)
const loadError = ref("")

async function ensureRuntime() {
  if (runtime.value) {
    return
  }
  try {
    runtime.value = await getSkillingRuntime()
    loadError.value = ""
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error)
  }
}

onMounted(ensureRuntime)

const skills = computed(() =>
  ((runtime.value?.skillingIndex?.skillHrids ?? []) as string[]).map(hrid => ({
    hrid,
    name: SKILL_LABELS[hrid] || hrid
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

function outputHridOf(actionHrid?: string) {
  const action = actionHrid ? actionIndex.value.get(actionHrid) : null
  return action?.outputItems?.[0]?.itemHrid || action?.dropTable?.[0]?.itemHrid || ""
}

function itemNameOf(hrid?: string) {
  return hrid ? gameStore.gameData?.itemDetailMap?.[hrid]?.name || "" : ""
}

/** 参考站会把规划器选中的饮品与装备列出来，这里同样展开，便于和参考站逐列对照 */
function describeItems(hrids: string[]) {
  const list = hrids.filter(Boolean)
  if (!list.length) {
    return "—"
  }
  const names = list.slice(0, 2).map(hrid => itemNameOf(hrid) || hrid)
  return list.length > 2 ? `${names.join(" + ")} +${list.length - 2}` : names.join(" + ")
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

const rows = computed(() => ((plan.value?.segments ?? []) as any[]).map((segment) => {
  const icon = outputHridOf(segment.actionHrid)
  const hours = Number(segment.durationHours) || 0
  const netCost = Number(segment.netCost) || 0
  return {
    key: `${segment.actionHrid}-${segment.fromLevel}`,
    icon,
    name: segment.actionName,
    outputName: itemNameOf(icon),
    drinks: describeItems((segment.drinks ?? []).map((drink: any) => drink.itemHrid)),
    equipment: describeItems((segment.equipment ?? []).map((item: any) => item.itemHrid)),
    fromLevel: segment.fromLevel,
    toLevel: segment.toLevel,
    expPerHour: Number(segment.experiencePerHour) || 0,
    netPerHour: hours > 0 ? netCost / hours : 0,
    netPerExp: Number(segment.costPerExperience) || 0,
    hours,
    net: netCost
  }
}))

const ranking = computed(() => ((plan.value?.alternatives ?? []) as any[]).slice(0, 12).map(item => {
  const hours = Number(item.durationHours) || 0
  const netCost = Number(item.netCost) || 0
  return {
    hrid: item.actionHrid,
    icon: outputHridOf(item.actionHrid),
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
    </header>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("路线参数") }}
          <HelpTip :text="t('#技能路线说明')" />
        </h2>
        <div class="head-actions" data-tm-import-anchor="simulator-home-actions">
          <!-- 油猴脚本会把「一键导入」按钮插到这个占位后面 -->
          <span data-tm-import-reference="import-export" hidden />
          <span v-if="loading" class="tool-tag">
            {{ t("计算中") }}
          </span>
        </div>
      </div>

      <form class="filter-bar" @submit.prevent>
        <label class="tool-field field-skill">
          <span class="tool-label">{{ t("技能") }}</span>
          <select v-model="params.skillHrid" class="tool-select">
            <option v-for="skill in skills" :key="skill.hrid" :value="skill.hrid">
              {{ t(skill.name) }}
            </option>
          </select>
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("起始等级") }}</span>
          <input v-model.number="params.fromLevel" class="tool-input is-num" type="number" min="1" :max="maxLv">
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
      </p>
      <p v-if="errorMessage" class="calc-error">
        {{ errorMessage }}
      </p>
    </section>

    <section v-if="plan" class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("路线方案") }}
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
            <tr v-for="row in rows" :key="row.key">
              <td>
                <ToolItemIcon :hrid="row.icon" />
              </td>
              <td class="cell-name">
                {{ t(row.name) }}
                <span class="cell-sub">{{ t(row.outputName) }}</span>
              </td>
              <td class="is-center is-num">
                {{ row.fromLevel }}–{{ row.toLevel }}
              </td>
              <td class="cell-sub">
                {{ row.drinks }}
              </td>
              <td class="cell-sub">
                {{ row.equipment }}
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

.calc-error {
  margin: 8px 0 0;
  color: var(--tool-down, #d9534f);
  font-size: 12px;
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

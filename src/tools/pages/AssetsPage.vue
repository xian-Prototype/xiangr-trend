<script lang="ts" setup>
import type { AssetGroupKey, AssetSummary, SnapshotPayload } from "@/tools/calculator/assets"
import { parseSnapshot, summarizeAssets, totalSkillLevel } from "@/tools/calculator/assets"
import { buildAssetValueSeries, collectHoldings } from "@/tools/calculator/assetHistory"
import type { AssetValuePoint } from "@/tools/calculator/assetHistory"
import { isHistoryEnabled } from "@/lib/history"
import AssetValueChart from "@/tools/components/AssetValueChart.vue"
import { useMemory } from "@/tools/composables/useMemory"
import { useGameStore } from "@/tools/stores/game"
import { usePriceStore } from "@/tools/stores/price"
import * as Format from "@/tools/utils/format"
import { readJSON, writeJSON } from "@/lib/storage"
import { CHARACTER_IMPORTED_EVENT, readCharacterSnapshot } from "@/lib/characterBridge"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import ScriptInstallHint from "@/tools/components/tool/ScriptInstallHint.vue"
import { useTrans } from "@/locales"

const t = useTrans()
const gameStore = useGameStore()
const priceStore = usePriceStore()

const STORE_KEY = "xiangr-trend:character-snapshot"

const raw = ref("")
const error = ref("")
const payload = shallowRef<SnapshotPayload | null>(null)
const capturedAt = ref("")
const filter = useMemory("assets-filter", { group: "all" as AssetGroupKey | "all" })
const fileInput = ref<HTMLInputElement>()

const priceTick = ref(0)
watch([() => gameStore.marketData, () => priceStore.activated], () => {
  priceTick.value += 1
})
watch(priceStore, () => {
  priceTick.value += 1
}, { deep: true })

/** 估值随价格加载完成再刷新，避免导入瞬间按 0 价锁死 */
const summary = computed<AssetSummary | null>(() => {
  void priceTick.value
  void gameStore.gameData
  const data = payload.value
  return data ? summarizeAssets(data, capturedAt.value) : null
})

const skillLevel = computed(() => (payload.value ? totalSkillLevel(payload.value) : 0))

/* -------------------------------- 价值曲线 -------------------------------- */

/** 是否配置了历史数据源；没有源时不展示价值曲线卡片 */
const historyAvailable = isHistoryEnabled()

const valueDays = ref<7 | 30>(7)
const valueState = ref<"idle" | "loading" | "ready" | "empty" | "error">("idle")
const valuePoints = ref<AssetValuePoint[]>([])
const valueProgress = ref({ done: 0, total: 0 })
const valueTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Shanghai"
let valueRequest = 0

async function loadValueCurve() {
  const data = payload.value
  if (!historyAvailable || !data) {
    valueState.value = "idle"
    valuePoints.value = []
    return
  }
  const current = ++valueRequest
  valueState.value = "loading"
  valueProgress.value = { done: 0, total: 0 }
  try {
    const holdings = collectHoldings(data)
    const series = await buildAssetValueSeries(holdings, valueDays.value, (done, total) => {
      if (current === valueRequest) {
        valueProgress.value = { done, total }
      }
    })
    if (current !== valueRequest) {
      return
    }
    valuePoints.value = series
    valueState.value = series.length > 1 ? "ready" : "empty"
  } catch (err) {
    if (current !== valueRequest) {
      return
    }
    console.error(err)
    valuePoints.value = []
    valueState.value = "error"
  }
}

watch([payload, valueDays], () => {
  loadValueCurve()
}, { immediate: true })

function apply(text: string, remember: boolean) {
  const parsed = parseSnapshot(text)
  if (!parsed.ok) {
    error.value = parsed.error
    payload.value = null
    return
  }
  error.value = ""
  raw.value = text
  capturedAt.value = parsed.capturedAt
  payload.value = parsed.payload
  if (remember) {
    writeJSON(STORE_KEY, { savedAt: Date.now(), text })
  }
}

const saved = readJSON<{ savedAt?: number, text?: string }>(STORE_KEY, {})
if (saved?.text) {
  apply(saved.text, false)
}

function onPasteInput() {
  if (raw.value.trim()) {
    apply(raw.value, true)
  }
}

async function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) {
    return
  }
  const text = await file.text()
  apply(text, true)
  input.value = ""
}

function clearAll() {
  raw.value = ""
  error.value = ""
  payload.value = null
  capturedAt.value = ""
  writeJSON(STORE_KEY, {})
}

/** 油猴脚本导入成功后会把快照写进 localStorage，这里同步刷新展示 */
function refreshFromSnapshot() {
  const snapshot = readCharacterSnapshot<{ text?: string }>()
  if (snapshot?.text) {
    apply(snapshot.text, false)
  }
}

onMounted(refreshFromSnapshot)
onBeforeUnmount(() => {
  window.removeEventListener(CHARACTER_IMPORTED_EVENT, refreshFromSnapshot)
})
window.addEventListener(CHARACTER_IMPORTED_EVENT, refreshFromSnapshot)

const visibleGroups = computed(() => {
  void priceTick.value
  const plan = summary.value
  if (!plan) {
    return []
  }
  return filter.value.group === "all" ? plan.groups : plan.groups.filter(group => group.key === filter.value.group)
})

const total = computed(() => {
  void priceTick.value
  return summary.value?.total ?? 0
})

const GROUP_TABS: Array<{ value: AssetGroupKey | "all", label: string }> = [
  { value: "all", label: "全部" },
  { value: "inventory", label: "背包" },
  { value: "equipment", label: "装备栏" },
  { value: "tool", label: "工具" },
  { value: "house", label: "房屋" }
]

function setGroup(group: AssetGroupKey | "all") {
  filter.value.group = group
}

function capturedLabel() {
  if (!capturedAt.value) {
    return t("未知时间")
  }
  const date = new Date(capturedAt.value)
  if (Number.isNaN(date.getTime())) {
    return capturedAt.value
  }
  return date.toLocaleString()
}
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <h1 class="tool-title">
          {{ t("资产估值") }}
        </h1>
      </div>
    </header>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("角色数据") }}
          <HelpTip :text="t('#资产估值说明')" />
        </h2>
        <div class="head-actions" data-tm-import-anchor="simulator-home-actions">
          <!-- 油猴脚本会把「一键导入」按钮插到这个占位后面 -->
          <span data-tm-import-reference="import-export" hidden />
          <button type="button" class="tool-btn is-ghost" @click="fileInput?.click()">
            {{ t("选择文件") }}
          </button>
          <button v-if="summary" type="button" class="tool-btn is-ghost" @click="clearAll">
            {{ t("清除") }}
          </button>
        </div>
        <input ref="fileInput" type="file" accept=".json,application/json,text/plain" hidden @change="onFile">
      </div>

      <ScriptInstallHint />

      <textarea
        v-model="raw"
        class="tool-textarea"
        rows="5"
        :placeholder="t('#资产导入占位')"
        @change="onPasteInput"
      />

      <p v-if="error" class="tool-muted is-error">
        {{ error }}
      </p>
    </section>

    <template v-if="summary">
      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("估值结果") }}
          </h2>
          <span class="tool-tag is-brass">
            {{ summary.characterName || t("未命名角色") }} · {{ capturedLabel() }}
          </span>
        </div>

        <div class="kpi-grid">
          <div class="kpi">
            <span class="kpi-label">{{ t("总资产") }}</span>
            <strong class="kpi-value">{{ Format.price(total) }}</strong>
          </div>
          <div class="kpi">
            <span class="kpi-label">{{ t("物品件数") }}</span>
            <strong class="kpi-value">{{ Format.number(summary.itemCount) }}</strong>
          </div>
          <div class="kpi">
            <span class="kpi-label">{{ t("强化装备") }}</span>
            <strong class="kpi-value">{{ summary.enhancedCount }} / +{{ summary.enhancedLevels }}</strong>
          </div>
          <div class="kpi">
            <span class="kpi-label">{{ t("技能总等级") }}</span>
            <strong class="kpi-value">{{ Format.number(skillLevel) }}</strong>
          </div>
        </div>

        <div class="group-list">
          <div v-for="group in summary.groups" :key="group.key" class="group-row">
            <span class="group-label">{{ t(group.label) }}</span>
            <span class="group-bar">
              <span class="group-bar-fill" :style="{ width: `${total > 0 ? (group.total / total) * 100 : 0}%` }" />
            </span>
            <span class="group-value">{{ Format.price(group.total) }}</span>
            <span class="group-share">{{ total > 0 ? ((group.total / total) * 100).toFixed(1) : "0.0" }}%</span>
          </div>
        </div>
      </section>

      <section v-if="historyAvailable" class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("价值曲线") }}
            <HelpTip :text="t('#价值曲线说明')" />
          </h2>
          <div class="value-range">
            <button
              type="button"
              class="tool-btn is-ghost"
              :class="{ 'is-active': valueDays === 7 }"
              @click="valueDays = 7"
            >
              {{ t("近 7 天") }}
            </button>
            <button
              type="button"
              class="tool-btn is-ghost"
              :class="{ 'is-active': valueDays === 30 }"
              @click="valueDays = 30"
            >
              {{ t("近 30 天") }}
            </button>
          </div>
        </div>

        <div class="value-chart">
          <AssetValueChart
            v-if="valueState === 'ready'"
            :points="valuePoints"
            :time-zone="valueTimeZone"
          />
          <div v-else-if="valueState === 'loading'" class="value-placeholder">
            <span class="skeleton-line skeleton-line-a" />
            <p class="tool-muted">
              {{ t("正在计算价值曲线") }}
              <template v-if="valueProgress.total > 0">
                {{ valueProgress.done }} / {{ valueProgress.total }}
              </template>
            </p>
          </div>
          <div v-else class="value-placeholder">
            <p class="tool-muted">
              {{ valueState === "error" ? t("价值曲线计算失败，请稍后重试") : t("该时间段内暂无足够的价格历史") }}
            </p>
            <button v-if="valueState === 'error'" type="button" class="tool-btn is-ghost" @click="loadValueCurve">
              {{ t("重试") }}
            </button>
          </div>
        </div>
      </section>

      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("资产明细") }}
          </h2>
          <div class="tool-segment">
            <button
              v-for="tab in GROUP_TABS"
              :key="tab.value"
              type="button"
              :class="{ 'is-active': filter.group === tab.value }"
              @click="setGroup(tab.value)"
            >
              {{ t(tab.label) }}
            </button>
          </div>
        </div>

        <div class="tool-table-wrap">
          <table class="tool-table">
            <thead>
              <tr>
                <th style="width: 52px" />
                <th>{{ t("物品") }}</th>
                <th class="is-center" style="width: 84px">
                  {{ t("分类") }}
                </th>
                <th class="is-center" style="width: 72px">
                  {{ t("数量") }}
                </th>
                <th class="is-center" style="width: 84px">
                  {{ t("强化") }}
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
              <template v-for="group in visibleGroups" :key="group.key">
                <tr v-for="row in group.rows" :key="`${row.group}-${row.itemHrid}-${row.enhancementLevel}`">
                  <td>
                    <ToolItemIcon :hrid="row.itemHrid" />
                  </td>
                  <td>
                    <span class="asset-name">
                      {{ t(row.name) }}
                    </span>
                  </td>
                  <td class="is-center tool-muted">
                    {{ t(group.label) }}
                  </td>
                  <td class="is-center is-num">
                    {{ Format.number(row.count) }}
                  </td>
                  <td class="is-center is-num">
                    {{ row.group === "house" ? `Lv.${row.count}` : (row.enhancementLevel > 0 ? `+${row.enhancementLevel}` : "—") }}
                  </td>
                  <td class="is-right is-num">
                    {{ Format.price(row.unitPrice) }}
                  </td>
                  <td class="is-right is-num">
                    {{ Format.price(row.total) }}
                  </td>
                </tr>
              </template>
              <tr v-if="visibleGroups.length === 0">
                <td colspan="7" class="is-center tool-muted">
                  {{ t("暂无数据") }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.head-actions {
  display: inline-flex;
  gap: 8px;
  align-items: center;
}

.tool-muted.is-error {
  margin: 8px 0 0;
  color: var(--down);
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

.group-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.group-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) 108px 52px;
  gap: 10px;
  align-items: center;
  font-size: 12px;
}

.group-label {
  color: var(--text-2);
}

.group-bar {
  display: block;
  height: 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--text-3) 18%, transparent);
  overflow: hidden;
}

.group-bar-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--brass);
}

.group-value {
  font-family: var(--font-mono);
  text-align: right;
}

.group-share {
  color: var(--text-3);
  font-family: var(--font-mono);
  text-align: right;
}

@media (max-width: 640px) {
  .group-row {
    grid-template-columns: 64px minmax(0, 1fr) 90px;
  }

  .group-share {
    display: none;
  }
}

/* 明细表：名称与图标垂直居中 */
.asset-name {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  line-height: 1.35;
}

/* 价值曲线：时间范围切换与图表容器 */
.value-range {
  display: inline-flex;
  flex: none;
  gap: 6px;
}

.value-range .tool-btn.is-active {
  border-color: color-mix(in srgb, var(--brass) 60%, transparent);
  background: color-mix(in srgb, var(--brass) 16%, transparent);
  color: var(--brass);
}

.value-chart {
  height: 300px;
  min-height: 220px;
}

.value-placeholder {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: center;
  justify-content: center;
  height: 100%;
  border: 1px dashed color-mix(in srgb, var(--line) 80%, transparent);
  border-radius: 12px;
}

.value-placeholder .skeleton-line {
  width: min(360px, 80%);
  height: 10px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--text-3) 16%, transparent);
}

@media (max-width: 640px) {
  .value-chart {
    height: 240px;
  }
}
</style>

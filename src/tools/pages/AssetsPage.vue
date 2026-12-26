<script lang="ts" setup>
import type { AssetGroupKey, AssetSummary, SnapshotPayload } from "@/tools/calculator/assets"
import { parseSnapshot, summarizeAssets, totalSkillLevel } from "@/tools/calculator/assets"
import { useMemory } from "@/tools/composables/useMemory"
import { useGameStore } from "@/tools/stores/game"
import { usePriceStore } from "@/tools/stores/price"
import * as Format from "@/tools/utils/format"
import { readJSON, writeJSON } from "@/lib/storage"
import { CHARACTER_IMPORTED_EVENT, IMPORT_SCRIPT_URL, inspectImportScript, readCharacterSnapshot } from "@/lib/characterBridge"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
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

const scriptInstallUrl = IMPORT_SCRIPT_URL
const scriptState = ref<{ installed: boolean, version: string, latest: string, outdated: boolean } | null>(null)

async function refreshScriptState() {
  scriptState.value = await inspectImportScript()
}

onMounted(() => {
  window.setTimeout(refreshScriptState, 1200)
  window.setTimeout(refreshScriptState, 3000)
})

/** 油猴脚本导入成功后会把快照写进 localStorage，这里同步刷新展示 */
function refreshFromSnapshot() {
  const snapshot = readCharacterSnapshot<{ text?: string }>()
  if (snapshot?.text) {
    apply(snapshot.text, false)
  }
  refreshScriptState()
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

      <div v-if="scriptState && !scriptState.installed" class="script-hint" role="status">
        <span class="script-hint-icon" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3v11M7.5 9.5 12 14l4.5-4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
          </svg>
        </span>
        <p class="script-hint-text">
          {{ t("未检测到导入脚本，请先安装") }}
        </p>
        <a :href="scriptInstallUrl" target="_blank" rel="noopener" class="tool-btn is-ghost script-hint-action">{{ t("安装导入脚本") }}</a>
      </div>
      <div v-else-if="scriptState?.outdated" class="script-hint" role="status">
        <span class="script-hint-icon" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3v11M7.5 9.5 12 14l4.5-4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
          </svg>
        </span>
        <p class="script-hint-text">
          {{ t("导入脚本有新版本（{0} → {1}），请更新", [scriptState.version || "?", scriptState.latest]) }}
        </p>
        <a :href="scriptInstallUrl" target="_blank" rel="noopener" class="tool-btn is-ghost script-hint-action">{{ t("更新导入脚本") }}</a>
      </div>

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
                    <ToolItemIcon :hrid="row.group === 'house' ? '' : row.itemHrid" />
                  </td>
                  <td class="cell-name">
                    {{ t(row.name) }}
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

/* 导入脚本提示：沿用站内提示卡风格（虚线黄铜边框 + 淡黄底 + 常驻边框按钮） */
.script-hint {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 12px;
  align-items: center;
  margin: 10px 0 0;
  padding: 10px 12px;
  border: 1px dashed color-mix(in srgb, var(--brass) 45%, var(--line));
  border-radius: 10px;
  background: color-mix(in srgb, var(--brass) 7%, transparent);
}

.script-hint-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 1px solid color-mix(in srgb, var(--brass) 42%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--brass) 14%, transparent);
  color: var(--brass);
}

.script-hint-text {
  flex: 1 1 200px;
  min-width: 0;
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-2);
}

.script-hint-action.tool-btn {
  flex: none;
  border-color: color-mix(in srgb, var(--text-3) 45%, var(--line-strong));
  background: var(--panel);
  color: var(--text);
  text-decoration: none;
}

.script-hint-action.tool-btn:hover {
  border-color: var(--brass);
  background: color-mix(in srgb, var(--brass) 10%, transparent);
  color: var(--brass);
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
</style>

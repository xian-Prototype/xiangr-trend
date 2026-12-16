<script setup lang="ts">
import type Calculator from "@/tools/calculator"
import { useTrans } from "@/locales"
import { showConfirm } from "@/lib/toast"
import { cloneDeep, debounce } from "lodash-es"

import { getEnhanposestDataApi } from "@/tools/apis/enhanposer/enhanposest"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolPagination from "@/tools/components/ToolPagination.vue"
import ActionConfig from "@/tools/components/tool/ActionConfig.vue"
import ActionDetail from "@/tools/components/tool/ActionDetail.vue"
import ActionPrice from "@/tools/components/tool/ActionPrice.vue"
import GameInfo from "@/tools/components/tool/GameInfo.vue"
import ManualPriceCard from "@/tools/components/tool/ManualPriceCard.vue"
import { useMemory } from "@/tools/composables/useMemory"
import { usePagination } from "@/tools/composables/usePagination"
import * as Format from "@/tools/utils/format"
import { useGameStore } from "@/tools/stores/game"
import { usePlayerStore } from "@/tools/stores/player"
import { usePriceStore } from "@/tools/stores/price"

const t = useTrans()

interface Sort {
  prop?: string
  order?: "ascending" | "descending" | null
}

// #region 查
const { paginationData: paginationDataLD, handleCurrentChange: handleCurrentChangeLD, handleSizeChange: handleSizeChangeLD } = usePagination({}, "enhanposest-leaderboard-pagination")
const leaderboardData = ref<Calculator[]>([])

const ldSearchData = useMemory("enhanposest-leaderboard-search-data", {
  name: "",
  project: "",
  profitRate: "",
  maxLevel: 20,
  minLevel: 1,
  banEquipment: false
})

const loadingLD = ref(false)
const getLeaderboardData = debounce(() => {
  loadingLD.value = true
  getEnhanposestDataApi({
    currentPage: paginationDataLD.currentPage,
    size: paginationDataLD.pageSize,
    ...ldSearchData.value,
    sort: sortLD.value
  }).then((data) => {
    paginationDataLD.total = data.total
    leaderboardData.value = data.list
  }).catch((e) => {
    console.error(e)
    leaderboardData.value = []
  }).finally(() => {
    loadingLD.value = false
  })
}, 300)

function handleSearchLD() {
  paginationDataLD.currentPage === 1 ? getLeaderboardData() : (paginationDataLD.currentPage = 1)
}

function clearName() {
  ldSearchData.value.name = ""
  handleSearchLD()
}

const sortLD = ref<Sort>()
function handleSortLD(sort: Sort) {
  sortLD.value = sort
  getLeaderboardData()
}

/* el-table sortable="custom" :sort-orders="['descending', null]" 的等效点击切换 */
function toggleProfitRateSort() {
  const active = sortLD.value?.prop === "result.profitRate" && sortLD.value?.order === "descending"
  handleSortLD({ prop: "result.profitRate", order: active ? null : "descending" })
}

// 监听分页参数的变化
watch([
  () => paginationDataLD.currentPage,
  () => paginationDataLD.pageSize,
  () => useGameStore().marketData,
  () => usePlayerStore().config
], getLeaderboardData, { immediate: true })

// #endregion

// #region deepWatch

watch(() => usePriceStore(), () => {
  getLeaderboardData()
}, { deep: true })
// #endregion

const currentRow = ref<Calculator>()
const detailVisible = ref<boolean>(false)
async function showDetail(row: Calculator) {
  currentRow.value = cloneDeep(row)
  detailVisible.value = true
}

const priceVisible = ref<boolean>(false)
const currentPriceRow = ref<Calculator>()
function setPrice(row: Calculator) {
  const activated = usePriceStore().activated
  if (!activated) {
    showConfirm({
      title: t("需先开启自定义价格"),
      message: t("是否确定开启自定义价格？"),
      confirmText: t("确定"),
      cancelText: t("取消")
    }).then((ok) => {
      if (ok) {
        usePriceStore().setActivated(true)
      }
    })
    return
  }
  currentPriceRow.value = cloneDeep(row)
  priceVisible.value = true
}

/* 模板中访问工作流计算器的动态字段（等价旧站 el-table 插槽的 any row） */
function calculatorOf(row: Calculator): any {
  return (row as any).calculatorList?.[0]
}
function catalystOf(row: Calculator): string | undefined {
  return (row as any).catalyst
}
function resultOf(row: Calculator): any {
  return (row as any).result ?? {}
}
function expListOf(row: Calculator): Array<{ action: string; expPHFormat: string }> {
  return (row as any).expList ?? []
}

/* 表头/单元格提示（fixed 定位，避免被表格滚动容器裁切） */
type TipKind = "profit" | "exp" | "loss" | "risk" | "rate"
interface TipState {
  kind: TipKind
  expList: Array<{ action: string; expPHFormat: string }>
  top: number
  left: number
}
const tip = ref<TipState | null>(null)
function openTip(kind: TipKind, event: Event, expList: Array<{ action: string; expPHFormat: string }> = []) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const half = 150
  const left = Math.min(window.innerWidth - half, Math.max(half, rect.left + rect.width / 2))
  tip.value = { kind, expList, top: rect.top - 8, left }
}
function closeTip() {
  tip.value = null
}
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <span class="tool-eyebrow">ENHANPOSEST</span>
        <h1 class="tool-title">
          {{ t('超级强化分解') }}
        </h1>
      </div>
      <div class="tool-head-actions">
        <GameInfo />
        <ActionConfig :actions="['enhancing']" :equipments="['hands', 'neck', 'earrings', 'ring', 'pouch']" />
      </div>
    </header>

    <div class="enhanposest-layout">
      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t('利润排行') }}
          </h2>
        </div>

        <form class="filter-bar" @submit.prevent>
          <label class="tool-field filter-name">
            <span class="tool-label">{{ t('物品') }}</span>
            <span class="name-wrap">
              <input
                v-model="ldSearchData.name"
                class="tool-input"
                type="text"
                :placeholder="t('请输入')"
                @input="handleSearchLD"
              >
              <button v-if="ldSearchData.name" type="button" class="name-clear" aria-label="clear" @click="clearName">
                ×
              </button>
            </span>
          </label>
          <div class="tool-field filter-level">
            <span class="tool-label">{{ t('目标等级从') }}</span>
            <span class="level-range">
              <input
                v-model.number="ldSearchData.minLevel"
                class="tool-input is-num"
                type="number"
                min="1"
                max="20"
                placeholder="1"
                @change="handleSearchLD"
              >
              <span class="level-sep">{{ t('到') }}</span>
              <input
                v-model.number="ldSearchData.maxLevel"
                class="tool-input is-num"
                type="number"
                min="1"
                max="20"
                placeholder="20"
                @change="handleSearchLD"
              >
            </span>
          </div>
        </form>

        <div class="table-shell">
          <div class="tool-table-wrap">
            <table class="tool-table">
              <thead>
                <tr>
                  <th style="width: 54px" />
                  <th>{{ t('物品') }}</th>
                  <th style="min-width: 90px" />
                  <th style="min-width: 100px">{{ t('动作') }}</th>
                  <th style="min-width: 60px">{{ t('逃逸') }}</th>
                  <th class="is-center" style="min-width: 120px">
                    {{ t('利润 / h') }}
                  </th>
                  <th class="is-center" style="min-width: 120px">
                    <span class="tool-th-inner">
                      {{ t('损耗 / h') }}
                      <span
                        class="tip"
                        tabindex="0"
                        @mouseenter="openTip('loss', $event)"
                        @mouseleave="closeTip"
                        @focus="openTip('loss', $event)"
                        @blur="closeTip"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <path d="M12 9v4M12 17h.01M10.3 3.9 2.4 18a1.8 1.8 0 0 0 1.6 2.7h16a1.8 1.8 0 0 0 1.6-2.7L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                      </span>
                    </span>
                  </th>
                  <th class="is-center" style="min-width: 120px">
                    <span class="tool-th-inner">
                      {{ t('风险系数') }}
                      <span
                        class="tip"
                        tabindex="0"
                        @mouseenter="openTip('risk', $event)"
                        @mouseleave="closeTip"
                        @focus="openTip('risk', $event)"
                        @blur="closeTip"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <path d="M12 9v4M12 17h.01M10.3 3.9 2.4 18a1.8 1.8 0 0 0 1.6 2.7h16a1.8 1.8 0 0 0 1.6-2.7L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                      </span>
                    </span>
                  </th>
                  <th class="is-center" style="min-width: 100px">
                    <span class="tool-th-inner">
                      {{ t('利润 / 次') }}
                      <span
                        class="tip"
                        tabindex="0"
                        @mouseenter="openTip('profit', $event)"
                        @mouseleave="closeTip"
                        @focus="openTip('profit', $event)"
                        @blur="closeTip"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <path d="M12 9v4M12 17h.01M10.3 3.9 2.4 18a1.8 1.8 0 0 0 1.6 2.7h16a1.8 1.8 0 0 0 1.6-2.7L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                      </span>
                    </span>
                  </th>
                  <th class="is-center is-sortable" style="min-width: 100px" :class="{ 'is-sorted': sortLD?.prop === 'result.profitRate' && sortLD?.order === 'descending' }">
                    <button type="button" class="sort-btn" @click="toggleProfitRateSort">
                      {{ t('利润率') }}
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                    </button>
                  </th>
                  <th class="is-center">
                    {{ t('买价') }}
                  </th>
                  <th class="is-center" style="min-width: 100px">
                    <span class="tool-th-inner">
                      {{ t('成功率') }}
                      <span
                        class="tip"
                        tabindex="0"
                        @mouseenter="openTip('rate', $event)"
                        @mouseleave="closeTip"
                        @focus="openTip('rate', $event)"
                        @blur="closeTip"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <path d="M12 9v4M12 17h.01M10.3 3.9 2.4 18a1.8 1.8 0 0 0 1.6 2.7h16a1.8 1.8 0 0 0 1.6-2.7L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                      </span>
                    </span>
                  </th>
                  <th class="is-center" style="min-width: 120px">
                    {{ t('经验 / h') }}
                  </th>
                  <th class="is-center">
                    {{ t('详情') }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in leaderboardData" :key="index">
                  <td>
                    <ToolItemIcon :hrid="row.hrid" />
                  </td>
                  <td>
                    {{ resultOf(row).name }}
                  </td>
                  <td>
                    <div class="protect-cell">
                      <template v-if="calculatorOf(row) && calculatorOf(row).protectLevel < calculatorOf(row).enhanceLevel">
                        <ToolItemIcon :hrid="calculatorOf(row).protectionItem.hrid" />
                      </template>
                      <ToolItemIcon v-if="catalystOf(row)" :hrid="`/items/${catalystOf(row)}`" />
                    </div>
                    <div v-if="calculatorOf(row) && calculatorOf(row).protectLevel < calculatorOf(row).enhanceLevel" class="protect-text">
                      {{ t('从{0}保护', [calculatorOf(row).protectLevel]) }}
                    </div>
                  </td>
                  <td>{{ row.project }}</td>
                  <td class="is-num">
                    {{ calculatorOf(row)?.realEscapeLevel }}
                  </td>
                  <td class="is-center is-num">
                    <span class="cell-actions">
                      <span :class="{ manual: row.hasManualPrice }">{{ resultOf(row).profitPHFormat }}</span>
                      <button type="button" class="tool-btn is-sm is-ghost row-action" @click="setPrice(row)">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                        {{ t('自定义') }}
                      </button>
                    </span>
                  </td>
                  <td class="is-center is-num">
                    {{ calculatorOf(row)?.result?.cost4EnhancePHFormat }}
                  </td>
                  <td class="is-center is-num">
                    <span
                      :class="{
                        error: resultOf(row).risk > 7,
                        success: resultOf(row).risk < 5,
                      }"
                    >
                      {{ resultOf(row).profitPH > 0 ? resultOf(row).riskFormat : '' }}
                    </span>
                  </td>
                  <td class="is-center is-num">
                    <span :class="{ manual: row.hasManualPrice }">{{ resultOf(row).profitPPFormat }}</span>
                  </td>
                  <td class="is-center is-num">
                    {{ resultOf(row).profitRateFormat }}
                  </td>
                  <td class="is-center is-num">
                    {{ Format.price(calculatorOf(row)?.ingredientListWithPrice?.[0]?.price) }}
                  </td>
                  <td class="is-center is-num">
                    {{ calculatorOf(row)?.result?.targetRateFormat }}
                  </td>
                  <td class="is-center is-num">
                    <span class="exp-cell">
                      {{ resultOf(row).expPHFormat }}
                      <span
                        v-if="expListOf(row).length > 1"
                        class="tip"
                        tabindex="0"
                        @mouseenter="openTip('exp', $event, expListOf(row))"
                        @mouseleave="closeTip"
                        @focus="openTip('exp', $event, expListOf(row))"
                        @blur="closeTip"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <path d="M12 9v4M12 17h.01M10.3 3.9 2.4 18a1.8 1.8 0 0 0 1.6 2.7h16a1.8 1.8 0 0 0 1.6-2.7L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                      </span>
                    </span>
                  </td>
                  <td class="is-center">
                    <button type="button" class="tool-btn is-sm row-action" @click="showDetail(row)">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <circle cx="11" cy="11" r="7" />
                        <path d="m20 20-3.5-3.5" stroke-linecap="round" />
                      </svg>
                      {{ t('查看') }}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="loadingLD" class="table-loading">
            <span class="tool-spinner" />
          </div>
          <div v-else-if="leaderboardData.length === 0" class="tool-empty">
            {{ t('暂无数据') }}
          </div>
        </div>

        <ToolPagination
          :total="paginationDataLD.total ?? 0"
          :current-page="paginationDataLD.currentPage ?? 1"
          :page-size="paginationDataLD.pageSize ?? 20"
          :page-sizes="paginationDataLD.pageSizes"
          @update:current-page="handleCurrentChangeLD"
          @update:page-size="handleSizeChangeLD"
        />
      </section>

      <aside class="enhanposest-side">
        <ManualPriceCard memory-key="enhanposest" />
      </aside>
    </div>

    <ActionDetail v-model="detailVisible" :data="currentRow" />

    <ActionPrice v-model="priceVisible" :data="currentPriceRow" />

    <Teleport to="body">
      <div
        v-if="tip"
        class="tip-bubble"
        role="tooltip"
        :style="{ top: `${tip.top}px`, left: `${tip.left}px` }"
      >
        <template v-if="tip.kind === 'profit'">
          <div>{{ t('单次动作产生的利润。') }}</div>
          <div>{{ t('#多步动作利润提示') }}</div>
          <div>{{ t('#多步动作利润举例') }}</div>
        </template>
        <template v-else-if="tip.kind === 'loss'">
          <div>{{ t('材料损耗+逃逸损耗') }}</div>
        </template>
        <template v-else-if="tip.kind === 'risk'">
          <div>{{ t('损耗 / 利润') }}</div>
        </template>
        <template v-else-if="tip.kind === 'rate'">
          <div>单件装备的强化成功率</div>
        </template>
        <template v-else>
          <span v-for="(item, i) in tip.expList" :key="i" class="tip-line">
            <span>{{ t(item.action) }}</span>
            <span>{{ item.expPHFormat }}</span>
          </span>
        </template>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.enhanposest-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(300px, 0.85fr);
  gap: clamp(14px, 1.6vw, 20px);
  align-items: start;
}

.enhanposest-side {
  min-width: 0;
}

.enhanposest-layout:has(.manual-card.is-collapsed) {
  grid-template-columns: minmax(0, 1fr) 56px;
}

.error {
  color: var(--down);
}

.success {
  color: var(--up);
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  align-items: flex-end;
  margin-bottom: 14px;
}

.tool-th-inner {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  justify-content: center;
}

.filter-name {
  width: 140px;
}

.name-wrap {
  position: relative;
  display: block;
}

.name-wrap .tool-input {
  padding-right: 26px;
}

.name-clear {
  position: absolute;
  top: 50%;
  right: 6px;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  color: var(--text-3);
  font-size: 13px;
  line-height: 1;
  transform: translateY(-50%);
  transition: color 0.18s ease, background 0.18s ease;
}

.name-clear:hover {
  background: var(--panel-2);
  color: var(--text);
}

.level-range {
  display: flex;
  gap: 6px;
  align-items: center;
}

.level-range .tool-input {
  width: 70px;
}

.level-sep {
  color: var(--text-3);
  font-size: 12px;
}

.table-shell {
  position: relative;
}

.table-loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-radius: var(--radius-md);
  background: rgba(8, 10, 14, 0.62);
  backdrop-filter: blur(2px);
}

.table-loading .tool-spinner {
  width: 28px;
  height: 28px;
}

.protect-cell {
  display: flex;
  gap: 3px;
  align-items: center;
}

.protect-text {
  color: var(--text-2);
  font-size: 11.5px;
}

.cell-actions {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}

.row-action {
  height: 26px;
  padding: 0 8px;
  font-size: 11.5px;
}

.manual {
  color: var(--brass);
}

.exp-cell {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}

.tip {
  display: inline-flex;
  align-items: center;
  color: var(--text-3);
  cursor: help;
  outline: none;
}

.tip:hover,
.tip:focus-visible {
  color: var(--brass);
}

.sort-btn {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  cursor: pointer;
  transition: color 0.18s ease;
}

.sort-btn svg {
  opacity: 0.45;
  transition: opacity 0.18s ease, color 0.18s ease;
}

.is-sortable:hover .sort-btn svg {
  opacity: 0.85;
}

.is-sorted .sort-btn {
  color: var(--brass);
}

.is-sorted .sort-btn svg {
  color: var(--brass);
  opacity: 1;
}

.tip-bubble {
  position: fixed;
  z-index: 65;
  width: max-content;
  max-width: 280px;
  padding: 9px 11px;
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  background: #10131a;
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.5);
  color: var(--text-2);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1.6;
  text-align: left;
  white-space: normal;
  transform: translate(-50%, -100%);
  pointer-events: none;
}

.tip-line {
  display: flex;
  gap: 10px;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1100px) {
  .enhanposest-layout,
  .enhanposest-layout:has(.manual-card.is-collapsed) {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .filter-name {
    width: 100%;
  }
}
</style>

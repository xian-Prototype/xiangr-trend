<script lang="ts" setup>
import type Calculator from "@/tools/calculator"
import { useTrans } from "@/locales"
import { showConfirm } from "@/lib/toast"
import { cloneDeep, debounce } from "lodash-es"

import { getItemDetailOf } from "@/tools/apis/game"
import { getDataApi } from "@/tools/apis/jungle/inherit"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolPagination from "@/tools/components/ToolPagination.vue"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"
import ActionConfig from "@/tools/components/tool/ActionConfig.vue"
import ActionDetail from "@/tools/components/tool/ActionDetail.vue"
import ActionPrice from "@/tools/components/tool/ActionPrice.vue"
import GameInfo from "@/tools/components/tool/GameInfo.vue"
import ManualPriceCard from "@/tools/components/tool/ManualPriceCard.vue"
import PriceStatusSelect from "@/tools/components/tool/PriceStatusSelect.vue"
import { useMemory } from "@/tools/composables/useMemory"
import { usePagination } from "@/tools/composables/usePagination"
import { usePriceStatus } from "@/tools/composables/usePriceStatus"
import * as Format from "@/tools/utils/format"
import { useGameStore } from "@/tools/stores/game"
import { usePlayerStore } from "@/tools/stores/player"
import { usePriceStore } from "@/tools/stores/price"

const t = useTrans()

const PROJECT_OPTIONS = ["锻造", "制造", "裁缝"]
const projectOptions = computed(() => [
  { value: "", label: t("请选择") },
  ...PROJECT_OPTIONS.map(item => ({ value: t(item), label: t(item) }))
])

function onProjectChange(value: string) {
  ldSearchData.value.project = value
  handleSearchLD()
}

interface Sort {
  prop?: string
  order?: "ascending" | "descending" | null
}

// #region 查
const { paginationData: paginationDataLD, handleCurrentChange: handleCurrentChangeLD, handleSizeChange: handleSizeChangeLD } = usePagination({}, "inherit-leaderboard-pagination")
const leaderboardData = ref<Calculator[]>([])

const ldSearchData = useMemory("inherit-leaderboard-search-data", {
  name: "",
  project: "",
  profitRate: "",
  maxLevel: 20,
  minLevel: 1,
  banEquipment: false,
  bestManufacture: false
})

const loadingLD = ref(false)
const getLeaderboardData = debounce(() => {
  loadingLD.value = true
  getDataApi({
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

// 监听分页参数的变化
watch([
  () => paginationDataLD.currentPage,
  () => paginationDataLD.pageSize,
  () => useGameStore().marketData,
  () => usePlayerStore().config,
  () => useGameStore().buyStatus,
  () => useGameStore().sellStatus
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

const onPriceStatusChange = usePriceStatus("inherit-price-status")

/* 模板中访问制造计算器的动态字段（等价旧站 el-table 插槽的 any row） */
function sourceHridOf(row: Calculator): string | undefined {
  return (row as any).actionItem?.upgradeItemHrid
}
function sourceNameOf(row: Calculator): string {
  const hrid = sourceHridOf(row)
  return hrid ? getItemDetailOf(hrid)?.name ?? "" : ""
}
function originLevelOf(row: Calculator): number {
  return (row as any).originLevel ?? 0
}
function targetLevelOf(row: Calculator): number {
  return (row as any).targetLevel ?? 0
}
function expListOf(row: Calculator): Array<{ action: string; expPHFormat: string }> {
  return (row as any).expList ?? []
}

/* 表头/单元格提示（fixed 定位，避免被表格滚动容器裁切） */
interface TipState {
  kind: "profit" | "exp"
  expList: Array<{ action: string; expPHFormat: string }>
  top: number
  left: number
}
const tip = ref<TipState | null>(null)
function openTip(kind: "profit" | "exp", event: Event, expList: Array<{ action: string; expPHFormat: string }> = []) {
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
        <h1 class="tool-title">
          {{ t('继承') }}
        </h1>
      </div>
      <div class="tool-head-actions">
        <GameInfo />
        <ActionConfig :actions="['cheesesmithing', 'crafting', 'tailoring']" :equipments="['off_hand', 'hands', 'neck', 'earrings', 'ring', 'pouch']" />
        <PriceStatusSelect @change="onPriceStatusChange" />
      </div>
    </header>

    <div class="inherit-layout">
      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t('利润排行') }}
          </h2>
        </div>

        <form class="filter-bar" @submit.prevent>
          <label class="tool-field filter-name">
            <span class="tool-label">{{ t('目标') }}</span>
            <span class="name-wrap">
              <input
                v-model="ldSearchData.name"
                class="tool-input"
                type="text"
                v-item-suggest
                :placeholder="t('请输入')"
                @input="handleSearchLD"
              >
              <button v-if="ldSearchData.name" type="button" class="name-clear" aria-label="clear" @click="clearName">
                ×
              </button>
            </span>
          </label>
          <label class="tool-field filter-project">
            <span class="tool-label">{{ t('动作') }}</span>
            <ToolSelect
              :model-value="ldSearchData.project"
              :options="projectOptions"
              @update:model-value="onProjectChange"
            />
          </label>
          <div class="tool-field filter-level">
            <span class="tool-label">{{ t('初始等级从') }}</span>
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
                  <th>{{ t('来源') }}</th>
                  <th style="width: 54px" />
                  <th>{{ t('目标') }}</th>
                  <th>{{ t('动作') }}</th>
                  <th class="is-center" style="min-width: 120px">
                    {{ t('利润 / h') }}
                  </th>
                  <th class="is-center" style="min-width: 120px">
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
                  <th class="is-center">
                    {{ t('买价') }}
                  </th>
                  <th class="is-center">
                    {{ t('售价') }}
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
                    <ToolItemIcon :hrid="sourceHridOf(row)" />
                  </td>
                  <td>
                    {{ t(sourceNameOf(row)) }}+{{ originLevelOf(row) }}
                  </td>
                  <td>
                    <ToolItemIcon :hrid="row.hrid" />
                  </td>
                  <td>
                    {{ row.result.name }}+{{ targetLevelOf(row) }}
                  </td>
                  <td>{{ row.project }}</td>
                  <td class="is-center is-num">
                    <span class="cell-actions">
                      <span :class="{ manual: row.hasManualPrice }">{{ row.result.profitPHFormat }}</span>
                      <button type="button" class="tool-btn is-sm is-ghost row-action" @click="setPrice(row)">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                        {{ t('自定义') }}
                      </button>
                    </span>
                  </td>
                  <td class="is-center is-num">
                    <span :class="{ manual: row.hasManualPrice }">{{ row.result.profitPPFormat }}</span>
                  </td>
                  <td class="is-center is-num">
                    {{ Format.price(row.ingredientListWithPrice[0].price) }}
                  </td>
                  <td class="is-center is-num">
                    <template v-if="targetLevelOf(row) % 1 === 0">
                      {{ Format.price(row.productListWithPrice[0].price) }}
                    </template>
                    <template v-else>
                      {{ Format.price(row.productListWithPrice[0].price) }} | {{ Format.price(row.productListWithPrice[1].price) }}
                    </template>
                  </td>
                  <td class="is-center is-num">
                    <span class="exp-cell">
                      {{ row.result.expPHFormat }}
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

      <aside class="inherit-side">
        <ManualPriceCard memory-key="inherit" />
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
.inherit-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(300px, 0.85fr);
  gap: clamp(14px, 1.6vw, 20px);
  align-items: start;
}

.inherit-side {
  min-width: 0;
}

.inherit-layout:has(.manual-card.is-collapsed) {
  grid-template-columns: minmax(0, 1fr) 56px;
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

.filter-project {
  width: 122px;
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
  background: var(--veil);
  backdrop-filter: blur(2px);
}

.table-loading .tool-spinner {
  width: 28px;
  height: 28px;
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

.tip-bubble {
  position: fixed;
  z-index: 65;
  width: max-content;
  max-width: 280px;
  padding: 9px 11px;
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  background: var(--surface-2);
  box-shadow: var(--shadow-2);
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
  .inherit-layout,
  .inherit-layout:has(.manual-card.is-collapsed) {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .filter-name,
  .filter-project {
    width: 100%;
  }
}
</style>

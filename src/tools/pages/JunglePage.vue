<script lang="ts" setup>
import type Calculator from "@/tools/calculator"
import type { Sort } from "@/tools/apis/leaderboard/type"
import type { Action, Equipment } from "@/tools/types/game"
import { getDataApi } from "@/tools/apis/jungle"
import { useMemory } from "@/tools/composables/useMemory"
import { usePagination } from "@/tools/composables/usePagination"
import { usePriceStatus } from "@/tools/composables/usePriceStatus"
import * as Format from "@/tools/utils/format"
import { useGameStore } from "@/tools/stores/game"
import { usePlayerStore } from "@/tools/stores/player"
import { usePriceStore } from "@/tools/stores/price"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolPagination from "@/tools/components/ToolPagination.vue"
import ActionConfig from "@/tools/components/tool/ActionConfig.vue"
import ActionDetail from "@/tools/components/tool/ActionDetail.vue"
import ActionPrice from "@/tools/components/tool/ActionPrice.vue"
import GameInfo from "@/tools/components/tool/GameInfo.vue"
import ManualPriceCard from "@/tools/components/tool/ManualPriceCard.vue"
import PriceStatusSelect from "@/tools/components/tool/PriceStatusSelect.vue"
import { useTrans } from "@/locales"
import { showConfirm } from "@/lib/toast"
import { cloneDeep, debounce } from "lodash-es"

const t = useTrans()

const JUNGLE_ACTIONS: Action[] = ["enhancing", "cheesesmithing", "crafting", "tailoring"]
const JUNGLE_EQUIPMENTS: Equipment[] = ["off_hand", "hands", "neck", "earrings", "ring", "pouch"]

// #region 查
const { paginationData: paginationDataLD, handleCurrentChange: handleCurrentChangeLD, handleSizeChange: handleSizeChangeLD } = usePagination({}, "jungle-leaderboard-pagination")
const leaderboardData = ref<Calculator[]>([])
const ldSearchFormRef = ref<HTMLElement | null>(null)

const ldSearchData = useMemory("jungle-leaderboard-search-data", {
  name: "",
  project: "",
  profitRate: "",
  maxLevel: 20,
  minLevel: 1,
  banEquipment: false,
  bestManufacture: false
})

const loadingLD = ref(false)

// 防抖处理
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

const sortLD: Ref<Sort | undefined> = ref()
function handleSortLD(sort: Sort) {
  sortLD.value = sort
  getLeaderboardData()
}
function toggleSortProfit() {
  const isAsc = sortLD.value?.prop === "result.profitPH" && sortLD.value?.order === "ascending"
  handleSortLD({ prop: "result.profitPH", order: isAsc ? null : "ascending" })
}
const isProfitSorted = computed(() => sortLD.value?.prop === "result.profitPH" && sortLD.value?.order === "ascending")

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

watch(() => usePriceStore(), () => {
  getLeaderboardData()
}, { deep: true })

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

const onPriceStatusChange = usePriceStatus("jungle-price-status")

/* 模板中访问计算器的动态字段（等价旧站 el-table 插槽的 any row） */
function workflowLastOf(row: Calculator): any {
  const list = (row as any).calculatorList
  return list && list.length ? list[list.length - 1] : null
}
function workflowProtectedOf(row: Calculator): { protectLevel: number; hrid?: string } | null {
  const last = workflowLastOf(row)
  if (last && last.protectLevel < last.enhanceLevel) {
    return { protectLevel: last.protectLevel, hrid: last.protectionItem?.hrid }
  }
  return null
}
function singleProtectedOf(row: Calculator): { protectLevel: number; hrid?: string } | null {
  const r = row as any
  if (r.protectLevel < r.enhanceLevel) {
    return { protectLevel: r.protectLevel, hrid: r.protectionItem?.hrid }
  }
  return null
}
function catalystOf(row: Calculator): string | undefined {
  return (row as any).catalyst
}
function expListOf(row: Calculator): Array<{ action: string; expPHFormat: string }> {
  return (row as any).expList ?? []
}
function sellPriceFormat(row: Calculator): string {
  const price = (row as any).calculator?.productListWithPrice?.[0]?.price
  return price === undefined ? "" : Format.price(price)
}
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <span class="tool-eyebrow">JUNGLE</span>
        <h1 class="tool-title">
          {{ t('打野工具') }}
        </h1>
      </div>
    </header>

    <section class="tool-card tool-stack">
      <GameInfo />
      <ActionConfig :actions="JUNGLE_ACTIONS" :equipments="JUNGLE_EQUIPMENTS" />
      <PriceStatusSelect @change="onPriceStatusChange" />
    </section>

    <div class="jungle-layout">
      <section class="tool-card">
        <div class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t('利润排行') }}
          </h2>
        </div>

        <form ref="ldSearchFormRef" class="filter-bar" @submit.prevent>
          <label class="tool-field filter-name">
            <span class="tool-label">{{ t('物品') }}</span>
            <input
              v-model="ldSearchData.name"
              class="tool-input"
              type="text"
              :placeholder="t('请输入')"
              @input="handleSearchLD"
            >
          </label>

          <div class="tool-field">
            <span class="tool-label">{{ t('目标等级从') }}</span>
            <span class="level-range">
              <input
                v-model.number="ldSearchData.minLevel"
                class="tool-input is-num level-input"
                type="number"
                min="1"
                max="20"
                placeholder="1"
                @change="handleSearchLD"
              >
              <span class="field-unit">{{ t('到') }}</span>
              <input
                v-model.number="ldSearchData.maxLevel"
                class="tool-input is-num level-input"
                type="number"
                min="1"
                max="20"
                placeholder="20"
                @change="handleSearchLD"
              >
            </span>
          </div>

          <label class="tool-field filter-num">
            <span class="tool-label">{{ t('售价') }} ≥</span>
            <span class="num-with-unit">
              <input
                v-model.number="ldSearchData.minSellPrice"
                class="tool-input is-num"
                type="number"
                placeholder="0"
                @change="handleSearchLD"
              >
              <span class="field-unit">M</span>
            </span>
          </label>

          <label class="tool-field filter-num">
            <span class="tool-label">{{ t('物品等级') }} ≥</span>
            <input
              v-model.number="ldSearchData.minItemLevel"
              class="tool-input is-num"
              type="number"
              placeholder="0"
              @change="handleSearchLD"
            >
          </label>

          <label class="tool-field filter-num">
            <span class="tool-label">{{ t('风险') }} ≤</span>
            <input
              v-model.number="ldSearchData.maxRisk"
              class="tool-input is-num"
              type="number"
              @change="handleSearchLD"
            >
          </label>

          <label class="tool-check filter-check">
            <input v-model="ldSearchData.bestManufacture" type="checkbox" @change="handleSearchLD">
            <span>{{ t('最佳制作方案') }}</span>
          </label>
        </form>

        <div class="table-shell">
          <div class="tool-table-wrap">
            <table class="tool-table">
              <thead>
                <tr>
                  <th style="width: 54px" />
                  <th>{{ t('物品') }}</th>
                  <th style="min-width: 70px" />
                  <th>{{ t('动作') }}</th>
                  <th
                    class="is-center is-sortable"
                    :class="{ 'is-sorted': isProfitSorted }"
                    style="min-width: 120px"
                    @click="toggleSortProfit"
                  >
                    <span class="tool-th-inner">
                      {{ t('利润 / h') }}
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="m6 15 6-6 6 6" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                    </span>
                  </th>
                  <th class="is-center">
                    {{ t('损耗 / h') }}
                  </th>
                  <th class="is-center" style="min-width: 120px">
                    <span class="tool-th-inner">
                      {{ t('风险系数') }}
                      <span class="tip" tabindex="0">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <path d="M12 9v4M12 17h.01M10.3 3.9 2.4 18a1.8 1.8 0 0 0 1.6 2.7h16a1.8 1.8 0 0 0 1.6-2.7L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                        <span class="tip-bubble">{{ t('损耗 ÷ 利润') }}</span>
                      </span>
                    </span>
                  </th>
                  <th class="is-center">
                    {{ t('利润率') }}
                  </th>
                  <th class="is-center" style="min-width: 120px">
                    <span class="tool-th-inner">
                      {{ t('利润 / 次') }}
                      <span class="tip" tabindex="0">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <path d="M12 9v4M12 17h.01M10.3 3.9 2.4 18a1.8 1.8 0 0 0 1.6 2.7h16a1.8 1.8 0 0 0 1.6-2.7L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                        <span class="tip-bubble">
                          {{ t('单次动作产生的利润。') }}<br>
                          {{ t('#多步动作利润提示') }}<br>
                          {{ t('#多步动作利润举例') }}
                        </span>
                      </span>
                    </span>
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
                    <ToolItemIcon :hrid="row.hrid" />
                  </td>
                  <td>{{ row.result.name }}</td>
                  <td>
                    <div class="protect-cell">
                      <div class="protect-icons">
                        <template v-if="workflowProtectedOf(row)">
                          <ToolItemIcon v-if="workflowProtectedOf(row)!.hrid" :hrid="workflowProtectedOf(row)!.hrid" />
                        </template>
                        <template v-if="singleProtectedOf(row)">
                          <ToolItemIcon v-if="singleProtectedOf(row)!.hrid" :hrid="singleProtectedOf(row)!.hrid" />
                        </template>
                        <ToolItemIcon v-if="catalystOf(row)" :hrid="`/items/${catalystOf(row)}`" />
                      </div>
                      <div v-if="workflowProtectedOf(row)" class="protect-text">
                        {{ t('从{0}保护', [workflowProtectedOf(row)!.protectLevel]) }}
                      </div>
                      <div v-if="singleProtectedOf(row)" class="protect-text">
                        {{ t('从{0}保护', [singleProtectedOf(row)!.protectLevel]) }}
                      </div>
                    </div>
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
                    {{ row.result.cost4EnhancePHFormat }}
                  </td>
                  <td class="is-center is-num">
                    <span
                      :class="{
                        'risk-high': row.result.risk > 7,
                        'risk-low': row.result.risk < 5,
                      }"
                    >
                      {{ row.result.profitPH > 0 ? row.result.riskFormat : '' }}
                    </span>
                  </td>
                  <td class="is-center is-num">
                    <span :class="{ manual: row.hasManualPrice }">{{ row.result.profitRateFormat }}</span>
                  </td>
                  <td class="is-center is-num">
                    <span :class="{ manual: row.hasManualPrice }">{{ row.result.profitPPFormat }}</span>
                  </td>
                  <td class="is-center is-num">
                    {{ sellPriceFormat(row) }}
                  </td>
                  <td class="is-center is-num">
                    <span class="exp-cell">
                      {{ row.result.expPHFormat }}
                      <span v-if="expListOf(row).length > 1" class="tip" tabindex="0">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <path d="M12 9v4M12 17h.01M10.3 3.9 2.4 18a1.8 1.8 0 0 0 1.6 2.7h16a1.8 1.8 0 0 0 1.6-2.7L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                        <span class="tip-bubble">
                          <span v-for="(item, i) in expListOf(row)" :key="i" class="tip-line">
                            <span>{{ t(item.action) }}</span>
                            <span>{{ item.expPHFormat }}</span>
                          </span>
                        </span>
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

      <aside class="jungle-side">
        <ManualPriceCard memory-key="jungle" />
      </aside>
    </div>

    <ActionDetail v-model="detailVisible" :data="currentRow" />

    <ActionPrice v-model="priceVisible" :data="currentPriceRow" />
  </div>
</template>

<style scoped>
.jungle-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.75fr) minmax(300px, 0.8fr);
  gap: clamp(14px, 1.6vw, 20px);
  align-items: start;
}

.jungle-side {
  min-width: 0;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  align-items: flex-end;
  margin-bottom: 14px;
}

.filter-name {
  width: 130px;
}

.filter-num {
  width: 112px;
}

.filter-check {
  height: 36px;
}

.level-range,
.num-with-unit {
  display: flex;
  align-items: center;
  gap: 6px;
}

.level-input {
  width: 68px;
}

.field-unit {
  flex: none;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11.5px;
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
  flex-direction: column;
  gap: 3px;
}

.protect-icons {
  display: flex;
  gap: 3px;
  align-items: center;
}

.protect-text {
  color: var(--text-3);
  font-size: 10.5px;
  line-height: 1.3;
  white-space: normal;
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

.risk-high {
  color: var(--down);
  font-weight: 600;
}

.risk-low {
  color: var(--up);
}

.exp-cell {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}

.tip {
  position: relative;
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
  position: absolute;
  top: calc(100% + 8px);
  left: 50%;
  z-index: 5;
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
  font-weight: 400;
  line-height: 1.6;
  letter-spacing: 0;
  text-align: left;
  text-transform: none;
  white-space: normal;
  transform: translateX(-50%);
  visibility: hidden;
  opacity: 0;
  transition: opacity 0.16s var(--ease);
  pointer-events: none;
}

.tip:hover .tip-bubble,
.tip:focus-visible .tip-bubble {
  visibility: visible;
  opacity: 1;
}

.tip-line {
  display: flex;
  gap: 10px;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1100px) {
  .jungle-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .filter-name {
    width: 100%;
  }
}
</style>

<script setup lang="ts">
import type Calculator from "@/tools/calculator"
import { cloneDeep, debounce } from "lodash-es"

import { getDataApi } from "@/tools/apis/jungle/junglerit"
import { useMemory } from "@/tools/composables/useMemory"
import { usePagination } from "@/tools/composables/usePagination"
import { usePriceStatus } from "@/tools/composables/usePriceStatus"
import * as Format from "@/tools/utils/format"
import { useGameStore } from "@/tools/stores/game"
import { usePlayerStore } from "@/tools/stores/player"
import { usePriceStore } from "@/tools/stores/price"
import { showConfirm } from "@/lib/toast"
import ActionConfig from "@/tools/components/tool/ActionConfig.vue"
import ActionDetail from "@/tools/components/tool/ActionDetail.vue"
import ActionPrice from "@/tools/components/tool/ActionPrice.vue"
import GameInfo from "@/tools/components/tool/GameInfo.vue"
import ManualPriceCard from "@/tools/components/tool/ManualPriceCard.vue"
import PriceStatusSelect from "@/tools/components/tool/PriceStatusSelect.vue"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolPagination from "@/tools/components/ToolPagination.vue"

interface SortState {
  prop?: string
  order?: "ascending" | "descending" | null
}

const { t } = useI18n()

// #region 列表查询
const { paginationData: paginationDataLD, handleCurrentChange: handleCurrentChangeLD, handleSizeChange: handleSizeChangeLD } = usePagination({}, "junglerit-leaderboard-pagination")
// 列表项为 WorkflowCalculator，模板中会访问其子类字段，沿用旧站的宽松类型
const leaderboardData = ref<any[]>([])

const ldSearchData = useMemory("junglerit-leaderboard-search-data", {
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

function handleChangeEscape() {
  paginationDataLD.currentPage = 1
  useGameStore().clearJungleCache("junglerit")
  getLeaderboardData()
}

const sortLD = ref<SortState>()
function handleSortLD(sort: SortState) {
  sortLD.value = sort
  getLeaderboardData()
}

const isProfitRateSorted = computed(() => sortLD.value?.prop === "result.profitRate" && sortLD.value?.order === "descending")
function toggleProfitRateSort() {
  // 与旧站 :sort-orders="['descending', null]" 一致：点击在降序与默认排序间切换
  handleSortLD({ prop: "result.profitRate", order: isProfitRateSorted.value ? null : "descending" })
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
    }).then((confirmed) => {
      if (confirmed) {
        usePriceStore().setActivated(true)
      }
    })
    return
  }
  currentPriceRow.value = cloneDeep(row)
  priceVisible.value = true
}

const onPriceStatusChange = usePriceStatus("junglerit-price-status")

function expTooltip(row: any) {
  return (row.expList ?? []).map((item: any) => `${t(item.action)} ${item.expPHFormat}`).join("\n")
}
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <span class="tool-eyebrow">{{ t("强化") }} · {{ t("利润排行") }}</span>
        <h1 class="tool-title">{{ t("继承打野工具") }}</h1>
      </div>
    </header>

    <div class="tool-row game-bar">
      <GameInfo />
      <ActionConfig :actions="['enhancing']" :equipments="['hands', 'neck', 'earrings', 'ring', 'pouch']" />
      <PriceStatusSelect @change="onPriceStatusChange" />
    </div>

    <div class="junglerit-layout">
    <section class="tool-card is-flush">
      <div class="tool-card-head rank-head">
        <h2 class="tool-card-title">{{ t("利润排行") }}</h2>

        <div class="rank-filters">
          <label class="filter-field">
            <span class="tool-label">{{ t("物品") }}</span>
            <span class="name-wrap">
              <input
                v-model="ldSearchData.name"
                class="tool-input name-input"
                :placeholder="t('请输入')"
                @input="handleSearchLD"
              >
              <button
                v-if="ldSearchData.name"
                type="button"
                class="clear-btn"
                aria-label="清除"
                @click="clearName"
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </span>
          </label>

          <div class="filter-field">
            <span class="tool-label">{{ t("目标等级从") }}</span>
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
              <span class="range-sep">{{ t("到") }}</span>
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

          <label class="filter-field">
            <span class="tool-label">{{ t("风险") }} ≤</span>
            <input
              v-model.number="ldSearchData.maxRisk"
              type="number"
              step="any"
              class="tool-input is-num risk-input"
              @change="handleSearchLD"
            >
          </label>

          <label class="tool-check no-escape">
            <input v-model="ldSearchData.noEscape" type="checkbox" @change="handleChangeEscape">
            <span>{{ t("不逃逸") }}</span>
          </label>
        </div>
      </div>

      <div class="rank-stage">
        <div class="tool-table-wrap is-inset">
          <table class="tool-table rank-table">
            <thead>
              <tr>
                <th class="col-icon" />
                <th>{{ t("物品") }}</th>
                <th>{{ t("保护") }}</th>
                <th>{{ t("动作") }}</th>
                <th>{{ t("逃逸等级") }}</th>
                <th class="is-center">
                  {{ t("利润 / h") }}
                </th>
                <th class="is-center">
                  <span class="tool-th-inner">
                    {{ t("损耗 / h") }}
                    <span class="help-dot" :title="t('材料损耗+逃逸损耗')" :aria-label="t('材料损耗+逃逸损耗')">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                        <path d="M12 9v4" />
                        <path d="M12 17h.01" />
                      </svg>
                    </span>
                  </span>
                </th>
                <th class="is-center">
                  <span class="tool-th-inner">
                    {{ t("风险系数") }}
                    <span class="help-dot" :title="t('损耗 / 利润')" :aria-label="t('损耗 / 利润')">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                        <path d="M12 9v4" />
                        <path d="M12 17h.01" />
                      </svg>
                    </span>
                  </span>
                </th>
                <th class="is-center">
                  <span class="tool-th-inner">
                    {{ t("利润 / 件") }}
                    <span class="help-dot" :title="t('每件初始装备产生的利润。')" :aria-label="t('每件初始装备产生的利润。')">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                        <path d="M12 9v4" />
                        <path d="M12 17h.01" />
                      </svg>
                    </span>
                  </span>
                </th>
                <th
                  class="is-center is-sortable"
                  :class="{ 'is-sorted': isProfitRateSorted }"
                  role="button"
                  tabindex="0"
                  :aria-sort="isProfitRateSorted ? 'descending' : 'none'"
                  @click="toggleProfitRateSort"
                  @keydown.enter.prevent="toggleProfitRateSort"
                  @keydown.space.prevent="toggleProfitRateSort"
                >
                  <span class="tool-th-inner">
                    {{ t("利润率") }}
                    <svg class="sort-icon" :class="{ 'is-active': isProfitRateSorted }" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </span>
                </th>
                <th class="is-center">
                  {{ t("售价") }}
                </th>
                <th>{{ t("经验 / h") }}</th>
                <th class="is-center">
                  {{ t("详情") }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in leaderboardData" :key="`${row.hrid}-${row.project}-${index}`">
                <td>
                  <ToolItemIcon :hrid="row.hrid" />
                </td>
                <td>
                  <span class="cell-item">
                    <span class="cell-name">
                      {{ row.result.name }}
                      <template v-if="row.originLevel">
                        +{{ row.originLevel }}
                      </template>
                    </span>
                  </span>
                </td>
                <td>
                  <span v-if="row.calculator.protectLevel < row.calculator.enhanceLevel" class="protect-cell">
                    <ToolItemIcon :hrid="row.calculator.protectionItem.hrid" :size="22" />
                    <span class="protect-text">{{ t("从{0}保护", [row.calculator.protectLevel]) }}</span>
                  </span>
                </td>
                <td>{{ row.project }}</td>
                <td class="is-num">
                  {{ row.calculator.realEscapeLevel }}
                </td>
                <td class="is-center is-num">
                  <span class="profit-cell">
                    <span :class="{ 'is-manual': row.hasManualPrice }">{{ row.result.profitPHFormat }}</span>
                    <button type="button" class="row-action" @click="setPrice(row)">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
                      </svg>
                      {{ t("自定义") }}
                    </button>
                  </span>
                </td>
                <td class="is-center is-num">
                  {{ row.result.cost4EnhancePHFormat }}
                </td>
                <td class="is-center is-num">
                  <span :class="{ 'risk-high': row.result.risk > 7, 'risk-low': row.result.risk < 5 }">
                    {{ row.result.profitPH > 0 ? row.result.riskFormat : "" }}
                  </span>
                </td>
                <td class="is-center is-num">
                  <span :class="{ 'is-manual': row.hasManualPrice }">
                    {{ Format.money(row.result.profitPH / row.ingredientListWithPrice[0].countPH) }}
                  </span>
                </td>
                <td class="is-center is-num">
                  {{ row.result.profitRateFormat }}
                </td>
                <td class="is-center is-num">
                  {{ Format.price(row.calculator.productListWithPrice[0].price) }}
                </td>
                <td class="is-num">
                  <span class="exp-cell">
                    {{ row.result.expPHFormat }}
                    <span
                      v-if="row.expList?.length > 1"
                      class="help-dot"
                      :title="expTooltip(row)"
                      :aria-label="expTooltip(row)"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                        <path d="M12 9v4" />
                        <path d="M12 17h.01" />
                      </svg>
                    </span>
                  </span>
                </td>
                <td class="is-center">
                  <button type="button" class="row-action" @click="showDetail(row)">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-3.5-3.5" />
                    </svg>
                    {{ t("查看") }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="loadingLD" class="rank-overlay">
          <span class="tool-spinner" aria-hidden="true" />
        </div>
        <div v-else-if="!leaderboardData.length" class="rank-overlay is-empty">
          <span>{{ t("无可匹配物品") }}</span>
        </div>
      </div>

      <div class="rank-foot">
        <ToolPagination
          :total="paginationDataLD.total ?? 0"
          :current-page="paginationDataLD.currentPage ?? 1"
          :page-size="paginationDataLD.pageSize ?? 20"
          :page-sizes="paginationDataLD.pageSizes"
          @update:current-page="handleCurrentChangeLD"
          @update:page-size="handleSizeChangeLD"
        />
      </div>
    </section>

    <aside class="junglerit-side">
      <ManualPriceCard memory-key="junglerit" />
    </aside>
    </div>

    <ActionDetail v-model="detailVisible" :data="currentRow" />

    <ActionPrice v-model="priceVisible" :data="currentPriceRow" />
  </div>
</template>

<style scoped>
.junglerit-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.75fr) minmax(300px, 0.8fr);
  gap: clamp(14px, 1.6vw, 20px);
  align-items: start;
}

.junglerit-layout:has(.manual-card.is-collapsed) {
  grid-template-columns: minmax(0, 1fr) 56px;
}

.junglerit-side {
  min-width: 0;
}

.game-bar {
  gap: 10px 16px;
  min-height: 0;
}

.tool-card.is-flush .tool-card-head.rank-head {
  align-items: flex-end;
}

.rank-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  align-items: flex-end;
}

.filter-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.filter-field .tool-label {
  white-space: nowrap;
}

.name-wrap {
  position: relative;
  display: inline-flex;
}

.name-input {
  width: 148px;
  padding-right: 28px;
}

.clear-btn {
  position: absolute;
  top: 50%;
  right: 5px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  color: var(--text-3);
  transform: translateY(-50%);
  transition: color 0.18s var(--ease), background 0.18s var(--ease);
}

.clear-btn:hover {
  background: var(--panel-2);
  color: var(--text);
}

.level-range {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.level-input {
  width: 62px;
  padding: 0 6px;
  text-align: center;
}

.risk-input {
  width: 76px;
}

.range-sep {
  color: var(--text-3);
  font-size: 12px;
}

.level-input,
.risk-input {
  appearance: textfield;
  -moz-appearance: textfield;
}

.level-input::-webkit-outer-spin-button,
.level-input::-webkit-inner-spin-button,
.risk-input::-webkit-outer-spin-button,
.risk-input::-webkit-inner-spin-button {
  margin: 0;
  -webkit-appearance: none;
}

.no-escape {
  height: 36px;
  padding: 0 2px;
  white-space: nowrap;
}

.rank-stage {
  position: relative;
}

.rank-table {
  min-width: 1160px;
}

.rank-table th.col-icon {
  width: 52px;
}

.help-dot {
  display: inline-flex;
  color: var(--text-3);
  cursor: help;
  transition: color 0.18s var(--ease);
}

.help-dot:hover {
  color: var(--brass);
}

.sort-icon {
  color: var(--text-3);
  opacity: 0.65;
  transition: color 0.18s var(--ease), opacity 0.18s var(--ease);
}

.sort-icon.is-active {
  color: var(--brass);
  opacity: 1;
}

.protect-cell {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.protect-text {
  color: var(--text-2);
  font-size: 12px;
  white-space: nowrap;
}

.profit-cell {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  justify-content: center;
}

.exp-cell {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}

.is-manual {
  color: var(--bid);
}

.risk-high {
  color: var(--down);
  font-weight: 600;
}

.risk-low {
  color: var(--up);
}

.row-action {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  height: 24px;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: 7px;
  color: var(--brass);
  font-size: 11.5px;
  white-space: nowrap;
  transition: color 0.18s var(--ease), border-color 0.18s var(--ease), background 0.18s var(--ease);
}

.row-action:hover {
  border-color: color-mix(in srgb, var(--brass) 42%, transparent);
  background: color-mix(in srgb, var(--brass) 10%, transparent);
}

.rank-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  border-radius: var(--radius-md);
  background: rgba(10, 12, 17, 0.55);
  backdrop-filter: blur(1px);
}

.rank-overlay.is-empty {
  background: rgba(10, 12, 17, 0.86);
  color: var(--text-2);
  font-size: 13px;
}

.rank-foot {
  padding: 4px 14px 10px;
  border-top: 1px solid var(--line);
}

@media (max-width: 1100px) {
  .junglerit-layout,
  .junglerit-layout:has(.manual-card.is-collapsed) {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .tool-card.is-flush .tool-card-head.rank-head {
    align-items: flex-start;
  }

  .rank-filters {
    width: 100%;
  }

  .name-wrap {
    display: flex;
  }

  .name-input {
    width: 100%;
  }

  .filter-field:first-child {
    flex: 1 1 140px;
  }
}
</style>

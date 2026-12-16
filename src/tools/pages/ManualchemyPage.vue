<script lang="ts" setup>
import type Calculator from "@/tools/calculator"
import type { Sort } from "@/tools/apis/leaderboard/type"
import { getLeaderboardDataApi } from "@/tools/apis/manualchemy"
import { getActionConfigOf } from "@/tools/apis/player"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolPagination from "@/tools/components/ToolPagination.vue"
import ActionConfig from "@/tools/components/tool/ActionConfig.vue"
import ActionDetail from "@/tools/components/tool/ActionDetail.vue"
import ActionPrice from "@/tools/components/tool/ActionPrice.vue"
import GameInfo from "@/tools/components/tool/GameInfo.vue"
import ManualPriceCard from "@/tools/components/tool/ManualPriceCard.vue"
import PriceStatusSelect from "@/tools/components/tool/PriceStatusSelect.vue"
import { useMemory } from "@/tools/composables/useMemory"
import { usePagination } from "@/tools/composables/usePagination"
import { usePriceStatus } from "@/tools/composables/usePriceStatus"
import { useGameStore } from "@/tools/stores/game"
import { usePlayerStore } from "@/tools/stores/player"
import { usePriceStore } from "@/tools/stores/price"
import { useTrans } from "@/locales"
import { showConfirm } from "@/lib/toast"
import { cloneDeep, debounce } from "lodash-es"

const t = useTrans()

// #region 查
const { paginationData: paginationDataLD, handleCurrentChange: handleCurrentChangeLD, handleSizeChange: handleSizeChangeLD } = usePagination({}, "dashboard-leaderboard-pagination")
const leaderboardData = ref<Calculator[]>([])
const ldSearchFormRef = ref<HTMLElement | null>(null)

const ldSearchData = useMemory("dashboard-manualchemy-search-data", {
  name: "",
  project: "",
  profitRate: 10,
  banEquipment: true
})

const loadingLD = ref(false)
const getLeaderboardData = debounce(() => {
  loadingLD.value = true
  getLeaderboardDataApi({
    currentPage: paginationDataLD.currentPage!,
    size: paginationDataLD.pageSize!,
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
function toggleSortRate() {
  const isDesc = sortLD.value?.prop === "result.profitRate" && sortLD.value?.order === "descending"
  handleSortLD({ prop: "result.profitRate", order: isDesc ? null : "descending" })
}
const isRateSorted = computed(() => sortLD.value?.prop === "result.profitRate" && sortLD.value?.order === "descending")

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
const onPriceStatusChange = usePriceStatus("manualchemy-price-status")

/* 模板中访问工作流计算器的动态字段（等价旧站 el-table 插槽的 any row） */
function catalystOf(row: Calculator): string | undefined {
  return (row as any).catalyst
}
function expListOf(row: Calculator): Array<{ action: string; expPHFormat: string }> {
  return (row as any).expList ?? []
}
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <span class="tool-eyebrow">MANUALCHEMY</span>
        <h1 class="tool-title">
          {{ t('制作炼金') }}
        </h1>
      </div>
    </header>

    <section class="tool-card tool-stack">
      <GameInfo />
      <ActionConfig />
      <PriceStatusSelect @change="onPriceStatusChange" />
    </section>

    <div class="manual-layout">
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
          <label class="tool-field filter-project">
            <span class="tool-label">{{ t('动作') }}</span>
            <select v-model="ldSearchData.project" class="tool-select" @change="handleSearchLD">
              <option value="">
                {{ t('请选择') }}
              </option>
              <option :value="t('挤奶')">
                {{ t('挤奶') }}
              </option>
              <option :value="t('采摘')">
                {{ t('采摘') }}
              </option>
              <option :value="t('伐木')">
                {{ t('伐木') }}
              </option>
              <option :value="t('锻造')">
                {{ t('锻造') }}
              </option>
              <option :value="t('制造')">
                {{ t('制造') }}
              </option>
              <option :value="t('裁缝')">
                {{ t('裁缝') }}
              </option>
              <option :value="t('烹饪')">
                {{ t('烹饪') }}
              </option>
              <option :value="t('冲泡')">
                {{ t('冲泡') }}
              </option>
              <option :value="t('点金')">
                {{ t('点金') }}
              </option>
              <option :value="t('分解')">
                {{ t('分解') }}
              </option>
              <option :value="t('转化')">
                {{ t('转化') }}
              </option>
            </select>
          </label>
          <label class="tool-field filter-rate">
            <span class="tool-label">{{ t('利润率') }} &gt;</span>
            <span class="rate-input">
              <input
                v-model="ldSearchData.profitRate"
                class="tool-input is-num"
                type="number"
                :placeholder="t('请输入')"
                @input="handleSearchLD"
              >
              <span class="rate-unit">%</span>
            </span>
          </label>
          <label class="tool-check filter-check">
            <input v-model="ldSearchData.banEquipment" type="checkbox" @change="handleSearchLD">
            <span>{{ t('排除装备') }}</span>
          </label>
        </form>

        <div class="table-shell">
          <div class="tool-table-wrap">
            <table class="tool-table">
              <thead>
                <tr>
                  <th style="width: 54px" />
                  <th>{{ t('物品') }}</th>
                  <th style="width: 54px" />
                  <th>{{ t('动作') }}</th>
                  <th class="is-center">
                    {{ t('要求等级') }}
                  </th>
                  <th class="is-center" style="min-width: 120px">
                    {{ t('利润 / 天') }}
                  </th>
                  <th class="is-center" style="min-width: 120px">
                    {{ t('利润 / h') }}
                  </th>
                  <th
                    class="is-center is-sortable"
                    :class="{ 'is-sorted': isRateSorted }"
                    style="min-width: 120px"
                    @click="toggleSortRate"
                  >
                    <span class="tool-th-inner">
                      {{ t('利润率') }}
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                    </span>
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
                    <ToolItemIcon v-if="catalystOf(row)" :hrid="`/items/${catalystOf(row)}`" />
                  </td>
                  <td>{{ row.project }}</td>
                  <td class="is-center is-num">
                    <span :class="row.actionLevel > getActionConfigOf(row.action).playerLevel ? 'level-warn' : ''">
                      {{ row.actionLevel }}
                    </span>
                  </td>
                  <td class="is-center is-num">
                    <span class="cell-actions">
                      <span :class="{ manual: row.hasManualPrice }">{{ row.result.profitPDFormat }}</span>
                      <button type="button" class="tool-btn is-sm is-ghost row-action" @click="setPrice(row)">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                        {{ t('自定义') }}
                      </button>
                    </span>
                  </td>
                  <td class="is-center is-num">
                    {{ row.result.profitPHFormat }}
                  </td>
                  <td class="is-center is-num">
                    {{ row.result.profitRateFormat }}
                  </td>
                  <td class="is-center is-num">
                    <span :class="{ manual: row.hasManualPrice }">{{ row.result.profitPPFormat }}</span>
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

      <aside class="manual-side">
        <ManualPriceCard memory-key="manualchemy" />
      </aside>
    </div>

    <ActionDetail v-model="detailVisible" :data="currentRow" />

    <ActionPrice v-model="priceVisible" :data="currentPriceRow" />
  </div>
</template>

<style scoped>
.manual-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(300px, 0.85fr);
  gap: clamp(14px, 1.6vw, 20px);
  align-items: start;
}

.manual-side {
  min-width: 0;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  align-items: flex-end;
  margin-bottom: 14px;
}

.filter-name,
.filter-project {
  width: 128px;
}

.filter-rate {
  width: 96px;
}

.filter-check {
  height: 36px;
}

.rate-input {
  display: flex;
  align-items: center;
  gap: 5px;
}

.rate-unit {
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

.level-warn {
  color: var(--down);
  font-weight: 600;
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
  .manual-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .filter-name,
  .filter-project {
    width: 100%;
  }

  .filter-rate {
    width: 110px;
  }
}
</style>

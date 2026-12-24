<script setup lang="ts">
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolPagination from "@/tools/components/ToolPagination.vue"
import { getItemDetailOf, getPriceOf } from "@/tools/apis/game"
import { getPriceDataApi } from "@/tools/apis/price"
import { useMemory } from "@/tools/composables/useMemory"
import { usePagination } from "@/tools/composables/usePagination"
import * as Format from "@/tools/utils/format"
import { useGameStore } from "@/tools/stores/game"
import { type StoragePriceItem, usePriceStore } from "@/tools/stores/price"
import { showToast } from "@/lib/toast"
import SinglePrice from "./SinglePrice.vue"

const props = defineProps<{
  memoryKey: string
}>()

type PriceRow = StoragePriceItem & { selected?: boolean }

const priceSearchData = useMemory(`${props.memoryKey}-price-search-data`, {
  name: ""
})

const { paginationData: paginationDataPrice, handleCurrentChange: handleCurrentChangePrice, handleSizeChange: handleSizeChangePrice } = usePagination({}, `${props.memoryKey}-price-pagination`)
const priceData = ref<PriceRow[]>([])

const loadingPrice = ref(false)
function getPriceData() {
  loadingPrice.value = true
  getPriceDataApi({
    currentPage: paginationDataPrice.currentPage!,
    size: paginationDataPrice.pageSize!,
    ...priceSearchData.value
  }).then((data) => {
    console.log("getPriceData", data)
    paginationDataPrice.total = data.total
    priceData.value = data.list
  }).catch(() => {
    priceData.value = []
  }).finally(() => {
    loadingPrice.value = false
    priceData.value.forEach((item: any) => item.selected = false)
  })
}

function onSearchInput() {
  handleSearchPrice()
}

function clearSearch() {
  priceSearchData.value.name = ""
  handleSearchPrice()
}

function handleSearchPrice() {
  paginationDataPrice.currentPage === 1 ? getPriceData() : (paginationDataPrice.currentPage = 1)
}
// 监听分页参数的变化
watch([
  () => paginationDataPrice.currentPage,
  () => paginationDataPrice.pageSize,
  () => useGameStore().marketData,
  () => useGameStore().buyStatus,
  () => useGameStore().sellStatus
], getPriceData, { immediate: true })

watch(() => usePriceStore(), () => {
  getPriceData()
}, { deep: true })

function deletePrice(row: StoragePriceItem) {
  try {
    usePriceStore().deletePrice(row)
  } catch (e: any) {
    showToast(e.message, "error")
  }
}

function deleteBatch() {
  const selectedRows = priceData.value.filter((row: any) => row.selected)
  for (const row of selectedRows) {
    deletePrice(row)
  }
}

function onActivatedChange(event: Event) {
  const value = (event.target as HTMLInputElement).checked
  usePriceStore().activated = value
  usePriceStore().setActivated(value)
}

const hasSelected = computed(() => priceData.value.some((item: any) => item.selected))
const collapsed = useMemory(`${props.memoryKey}-manual-collapsed`, false)
const { t } = useI18n()
</script>

<template>
  <section class="tool-card manual-card" :class="{ 'is-collapsed': collapsed }">
    <div v-if="collapsed" class="manual-rail">
      <button
        type="button"
        class="manual-toggle"
        :title="t('展开自定义价格')"
        :aria-label="t('展开自定义价格')"
        @click="collapsed = false"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 17l-5-5 5-5M11 17l-5-5 5-5" />
        </svg>
      </button>
      <span class="manual-rail-label">{{ t("自定义价格") }}</span>
      <span class="manual-rail-dot" :class="{ 'is-on': usePriceStore().activated }" />
    </div>

    <template v-else>
      <div class="tool-card-head manual-head">
        <div class="manual-title-wrap">
          <h4 class="tool-card-title">{{ t("自定义价格") }}</h4>
          <label class="activation-switch">
            <input
              type="checkbox"
              class="activation-check"
              :checked="usePriceStore().activated"
              @change="onActivatedChange"
            >
            <span class="activation-track" :class="{ 'is-on': usePriceStore().activated }">
              <span class="activation-thumb" />
            </span>
            <span class="activation-text" :class="{ 'is-on': usePriceStore().activated }">
              {{ usePriceStore().activated ? t("已开启") : t("已关闭") }}
            </span>
          </label>
        </div>

        <div class="manual-head-right">
          <div class="tool-field manual-search">
            <label class="tool-label" for="manual-price-search">{{ t("物品") }}</label>
            <div class="search-box">
              <input
                id="manual-price-search"
                v-model="priceSearchData.name"
                class="tool-input is-sm search-input"
                v-item-suggest
                :placeholder="t('请输入')"
                @input="onSearchInput"
              >
              <button
                v-if="priceSearchData.name"
                type="button"
                class="search-clear"
                :aria-label="t('清除')"
                @click="clearSearch"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M6 6l12 12M18 6 6 18" stroke-linecap="round" />
                </svg>
              </button>
            </div>
          </div>
          <button
            type="button"
            class="manual-toggle"
            :title="t('收起自定义价格')"
            :aria-label="t('收起自定义价格')"
            @click="collapsed = true"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 17l5-5-5-5M13 17l5-5-5-5" />
            </svg>
          </button>
        </div>
      </div>

      <div class="manual-table-wrap">
        <div v-if="loadingPrice" class="loading-mask">
          <span class="loading-spinner" />
          <span>{{ t("加载中") }}</span>
        </div>
        <table class="tool-table manual-table">
          <thead>
            <tr>
              <th class="col-select">
                <button
                  v-if="hasSelected"
                  type="button"
                  class="batch-delete"
                  :title="t('删除')"
                  :aria-label="t('删除')"
                  @click="deleteBatch"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
              </th>
              <th class="col-icon" />
              <th>{{ t("物品") }}</th>
              <th>{{ t("市场价格") }}</th>
              <th>{{ t("自定义价格") }}</th>
              <th class="col-action" />
            </tr>
          </thead>
          <tbody>
            <tr v-if="!priceData.length && !loadingPrice">
              <td colspan="6" class="empty-cell">{{ t("暂无数据") }}</td>
            </tr>
            <tr v-for="row in priceData" :key="`${row.hrid}-${row.level ?? 0}`">
              <td class="col-select">
                <input v-model="row.selected" type="checkbox" class="row-check">
              </td>
              <td class="col-icon">
                <ToolItemIcon :hrid="row.hrid" :size="28" />
              </td>
              <td class="item-name-cell">
                {{ t(getItemDetailOf(row.hrid).name) }}
                <span v-if="row.level" class="item-level">+{{ row.level }}</span>
              </td>
              <td class="market-cell">
                <span class="is-ask-text">{{ Format.price(getPriceOf(row.hrid, row.level!).ask) }}</span>
                <span class="slash">/</span>
                <span class="is-bid-text">{{ Format.price(getPriceOf(row.hrid, row.level!).bid) }}</span>
              </td>
              <td>
                <SinglePrice :data="row">
                  <span class="custom-price-trigger">
                    <span>{{ row.ask?.manual ? Format.price(row.ask?.manualPrice as number) : '-' }} / {{ row.bid?.manual ? Format.price(row.bid?.manualPrice as number) : '-' }}</span>
                    <svg class="edit-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                      <path d="M4 20h4l10-10-4-4L4 16v4zM13.5 6.5l4 4" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                  </span>
                </SinglePrice>
              </td>
              <td class="col-action">
                <button type="button" class="delete-btn" @click="deletePrice(row)">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                  <span>{{ t("删除") }}</span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="pager-wrapper">
        <ToolPagination
          :total="paginationDataPrice.total ?? 0"
          :current-page="paginationDataPrice.currentPage ?? 1"
          :page-size="paginationDataPrice.pageSize ?? 20"
          :page-sizes="paginationDataPrice.pageSizes"
          @update:current-page="handleCurrentChangePrice"
          @update:page-size="handleSizeChangePrice"
        />
      </div>
    </template>
  </section>
</template>

<style scoped>
.manual-card {
  min-width: 0;
}

.manual-card.is-collapsed {
  position: sticky;
  top: 16px;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  width: 56px;
  min-height: 168px;
  padding: 10px 6px;
  justify-self: start;
}

.manual-rail {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: center;
  width: 100%;
}

.manual-rail-label {
  color: var(--text-2);
  font-family: var(--font-display);
  font-size: 12px;
  letter-spacing: 0.18em;
  white-space: nowrap;
  writing-mode: vertical-rl;
}

.manual-rail-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--text-3);
}

.manual-rail-dot.is-on {
  background: var(--brass);
  box-shadow: 0 0 8px color-mix(in srgb, var(--brass) 60%, transparent);
}

.manual-toggle {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: color-mix(in srgb, var(--text) 3%, transparent);
  color: var(--text-2);
  cursor: pointer;
  transition: color 0.18s var(--ease), background 0.18s var(--ease), border-color 0.18s var(--ease);
}

.manual-toggle:hover {
  border-color: color-mix(in srgb, var(--brass) 42%, transparent);
  background: color-mix(in srgb, var(--brass) 12%, transparent);
  color: var(--brass);
}

.manual-head {
  flex-wrap: wrap;
  gap: 12px;
}

.manual-head-right {
  display: flex;
  gap: 8px;
  align-items: center;
}

.manual-title-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
}

.activation-switch {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  user-select: none;
}

.activation-check {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.activation-track {
  position: relative;
  display: inline-block;
  width: 34px;
  height: 18px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: var(--sunken);
  transition: background 0.18s ease, border-color 0.18s ease;
}

.activation-track.is-on {
  border-color: color-mix(in srgb, var(--brass) 65%, transparent);
  background: color-mix(in srgb, var(--brass) 28%, transparent);
}

.activation-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--text-2);
  transition: transform 0.18s ease, background 0.18s ease;
}

.activation-track.is-on .activation-thumb {
  background: var(--brass);
  transform: translateX(16px);
}

.activation-text {
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11px;
}

.activation-text.is-on {
  color: var(--brass);
}

.manual-search {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.search-box {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.search-input {
  width: 120px;
  padding-right: 26px;
}

.search-clear {
  position: absolute;
  right: 6px;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--text-3);
  cursor: pointer;
}

.search-clear:hover {
  color: var(--text);
  background: var(--panel-2);
}

.manual-table-wrap {
  position: relative;
  overflow-x: auto;
  margin-top: 8px;
}

.manual-table {
  min-width: 760px;
}

.col-select {
  width: 42px;
  text-align: center;
}

.col-icon {
  width: 48px;
}

.col-action {
  width: 88px;
  text-align: right;
}

.row-check {
  width: 14px;
  height: 14px;
  accent-color: var(--brass);
  cursor: pointer;
}

.batch-delete {
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--down) 45%, transparent);
  border-radius: 7px;
  background: color-mix(in srgb, var(--down) 12%, transparent);
  color: var(--down);
  cursor: pointer;
}

.batch-delete:hover {
  background: color-mix(in srgb, var(--down) 22%, transparent);
}

.empty-cell {
  height: 90px;
  color: var(--text-3);
  font-size: 12px;
  text-align: center;
}

.item-name-cell {
  color: var(--text);
  font-weight: 500;
}

.item-level {
  margin-left: 4px;
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 11px;
}

.market-cell {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.is-ask-text {
  color: var(--ask);
}

.is-bid-text {
  color: var(--bid);
}

.slash {
  margin: 0 4px;
  color: var(--text-3);
}

.custom-price-trigger {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.edit-icon {
  color: var(--brass);
  opacity: 0.75;
}

.delete-btn {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  padding: 3px 7px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--down);
  font-size: 12px;
  cursor: pointer;
}

.delete-btn:hover {
  border-color: color-mix(in srgb, var(--down) 40%, transparent);
  background: color-mix(in srgb, var(--down) 10%, transparent);
}

.loading-mask {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  background: var(--veil);
  color: var(--text-2);
  font-size: 12px;
  backdrop-filter: blur(1.5px);
}

.loading-spinner {
  width: 15px;
  height: 15px;
  border: 2px solid var(--line-strong);
  border-top-color: var(--brass);
  border-radius: 50%;
  animation: manual-spin 0.8s linear infinite;
}

@keyframes manual-spin {
  to {
    transform: rotate(360deg);
  }
}

.pager-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 14px;
}

</style>

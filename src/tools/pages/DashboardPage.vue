<script lang="ts" setup>
import type Calculator from "@/tools/calculator"
import type { Sort } from "@/tools/apis/leaderboard/type"
import { cloneDeep, debounce } from "lodash-es"
import { WorkflowCalculator } from "@/tools/calculator/workflow"
import { addFavoriteApi, deleteFavoriteApi, getFavoriteDataApi } from "@/tools/apis/favorite"
import { getLeaderboardDataApi } from "@/tools/apis/leaderboard"
import { clearPersonalizedContext, getPlayerLevelOf, syncPersonalizedContextFromSnapshot } from "@/tools/apis/player"
import { CHARACTER_IMPORTED_EVENT, hasCharacterSnapshot, probeImportScriptInstall } from "@/lib/characterBridge"
import { useMemory } from "@/tools/composables/useMemory"
import { usePagination } from "@/tools/composables/usePagination"
import { usePriceStatus } from "@/tools/composables/usePriceStatus"
import { useImportScriptState } from "@/tools/composables/useImportScriptState"
import { useFavoriteStore } from "@/tools/stores/favorite"
import { useGameStore } from "@/tools/stores/game"
import { usePlayerStore } from "@/tools/stores/player"
import { usePriceStore } from "@/tools/stores/price"
import { showConfirm, showToast } from "@/lib/toast"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolPagination from "@/tools/components/ToolPagination.vue"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"
import ActionConfig from "@/tools/components/tool/ActionConfig.vue"
import ActionDetail from "@/tools/components/tool/ActionDetail.vue"
import ActionPrice from "@/tools/components/tool/ActionPrice.vue"
import DrinkPicker from "@/tools/components/tool/DrinkPicker.vue"
import GameInfo from "@/tools/components/tool/GameInfo.vue"
import ManualPriceCard from "@/tools/components/tool/ManualPriceCard.vue"
import PriceStatusSelect from "@/tools/components/tool/PriceStatusSelect.vue"
import PersonalizedImportDialog from "@/tools/components/tool/PersonalizedImportDialog.vue"

const { t } = useI18n()

const PROJECT_OPTIONS = ["挤奶", "采摘", "伐木", "锻造", "制造", "裁缝", "烹饪", "冲泡", "点金", "分解", "转化"]
const projectOptions = computed(() => [
  { value: "", label: t("请选择") },
  ...PROJECT_OPTIONS.map(item => ({ value: t(item), label: t(item) }))
])

// #region 查
const favoriteStore = useFavoriteStore()
const { paginationData: paginationDataLD, handleCurrentChange: handleCurrentChangeLD, handleSizeChange: handleSizeChangeLD } = usePagination({}, "dashboard-leaderboard-pagination")
const leaderboardData = ref<Calculator[]>([])

const ldSearchData = useMemory("dashboard-leaderboard-search-data", {
  name: "",
  project: "",
  profitRate: 10,
  banEquipment: true,
  personalized: false,
  hideInaccessible: false
})
if (typeof ldSearchData.value.personalized !== "boolean") {
  ldSearchData.value.personalized = false
}
if (typeof ldSearchData.value.hideInaccessible !== "boolean") {
  ldSearchData.value.hideInaccessible = false
}

/** 是否已导入角色快照（个性化计算与等级过滤依赖它） */
const snapshotAvailable = ref(hasCharacterSnapshot())

/** 同步个性化上下文：勾选个性化且有快照时启用，否则回到默认配置 */
function syncPersonalized() {
  if (ldSearchData.value.personalized && snapshotAvailable.value) {
    return syncPersonalizedContextFromSnapshot()
  }
  clearPersonalizedContext()
  return false
}

watch([
  () => ldSearchData.value.personalized,
  snapshotAvailable,
  () => usePlayerStore().config,
  () => useGameStore().gameData
], () => {
  syncPersonalized()
}, { immediate: true })

function onCharacterImported() {
  snapshotAvailable.value = hasCharacterSnapshot()
  if (!snapshotAvailable.value) {
    ldSearchData.value.personalized = false
  }
  syncPersonalized()
  getLeaderboardData()
}

const { state: importScriptState, refresh: refreshImportScript } = useImportScriptState()
const personalizeDialogOpen = ref(false)
const personalizeDialogMode = ref<"install" | "update" | "import">("import")
const personalizeDialogVersion = computed(() => importScriptState.value?.version || "")
const personalizeDialogLatest = computed(() => importScriptState.value?.latest || "")

/** 点击安装/更新脚本后等待用户切回本站，自动探测脚本是否已安装成功 */
let awaitingInstall = false
let installWatchTimer: number | undefined
let installProbeBusy = false

function stopAwaitingInstall() {
  awaitingInstall = false
  if (installWatchTimer) {
    window.clearTimeout(installWatchTimer)
    installWatchTimer = undefined
  }
}

function onInstallClicked() {
  stopAwaitingInstall()
  awaitingInstall = true
  installWatchTimer = window.setTimeout(() => {
    awaitingInstall = false
    installWatchTimer = undefined
  }, 120000)
}

async function checkPendingInstall() {
  if (!awaitingInstall || document.visibilityState !== "visible" || installProbeBusy) {
    return
  }
  installProbeBusy = true
  try {
    const probed = await probeImportScriptInstall()
    if (!probed?.installed || !awaitingInstall) {
      return
    }
    stopAwaitingInstall()
    importScriptState.value = probed
    personalizeDialogMode.value = probed.outdated ? "update" : "import"
    personalizeDialogOpen.value = true
  } finally {
    installProbeBusy = false
  }
}

/** 未导入角色数据时点击个性化：先检测脚本是否安装，再决定提示安装或引导导入 */
async function openPersonalizeDialog() {
  try {
    await refreshImportScript()
  } catch {
    // 检测失败按未安装处理
  }
  if (!importScriptState.value?.installed) {
    // 当前页面没被注入不代表脚本没安装（刚安装但未刷新本页），用同源探针帧复核
    const probed = await probeImportScriptInstall()
    if (probed?.installed) {
      importScriptState.value = probed
    }
  }
  const script = importScriptState.value
  if (!script?.installed) {
    personalizeDialogMode.value = "install"
  } else if (script.outdated) {
    personalizeDialogMode.value = "update"
  } else {
    personalizeDialogMode.value = "import"
  }
  personalizeDialogOpen.value = true
}

async function onPersonalizedChange(event: Event) {
  const input = event.target as HTMLInputElement
  const next = input.checked
  if (next && !snapshotAvailable.value) {
    // 没有角色数据时不勾选，先弹出安装 / 导入引导
    input.checked = false
    await openPersonalizeDialog()
    return
  }
  ldSearchData.value.personalized = next
  handleSearchLD()
}

function onPersonalizeImported() {
  snapshotAvailable.value = hasCharacterSnapshot()
  if (!snapshotAvailable.value) {
    return
  }
  ldSearchData.value.personalized = true
  syncPersonalized()
  handleSearchLD()
}

onMounted(() => {
  snapshotAvailable.value = hasCharacterSnapshot()
  window.addEventListener(CHARACTER_IMPORTED_EVENT, onCharacterImported)
  document.addEventListener("visibilitychange", checkPendingInstall)
  window.addEventListener("focus", checkPendingInstall)
})
onBeforeUnmount(() => {
  window.removeEventListener(CHARACTER_IMPORTED_EVENT, onCharacterImported)
  document.removeEventListener("visibilitychange", checkPendingInstall)
  window.removeEventListener("focus", checkPendingInstall)
  stopAwaitingInstall()
  clearPersonalizedContext()
})

const loadingLD = ref(false)

const getLeaderboardData = debounce(() => {
  const personalizedActive = syncPersonalized()
  loadingLD.value = true
  getLeaderboardDataApi({
    currentPage: paginationDataLD.currentPage!,
    size: paginationDataLD.pageSize!,
    ...ldSearchData.value,
    personalized: personalizedActive,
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

const SORT_ORDERS: ("descending" | null)[] = ["descending", null]
function toggleSort(prop: string) {
  const current = sortLD.value
  if (current?.prop === prop && current.order && current.order !== null) {
    // 与 el-table 的 sort-orders: ['descending', null] 行为一致
    const index = SORT_ORDERS.indexOf(current.order as "descending" | null)
    const nextOrder = SORT_ORDERS[(index + 1) % SORT_ORDERS.length]
    handleSortLD({ prop, order: nextOrder })
  } else {
    handleSortLD({ prop, order: SORT_ORDERS[0] })
  }
}

// 监听分页参数的变化
watch([
  () => paginationDataLD.currentPage,
  () => paginationDataLD.pageSize,
  () => useGameStore().marketData,
  () => usePlayerStore().config,
  () => useGameStore().buyStatus,
  () => useGameStore().sellStatus,
  () => useGameStore().gameData,
  () => ldSearchData.value.personalized,
  snapshotAvailable
], getLeaderboardData, { immediate: true })

const { paginationData: paginationDataMN, handleCurrentChange: handleCurrentChangeFR, handleSizeChange: handleSizeChangeFR } = usePagination({}, "dashboard-favorite-pagination")
const favoriteData = ref<Calculator[]>([])
const frSearchData = useMemory("dashboard-favorite-search-data", {
  name: "",
  project: ""
})

const loadingFR = ref(false)
function getFavoriteData() {
  loadingFR.value = true
  getFavoriteDataApi({
    currentPage: paginationDataMN.currentPage!,
    size: paginationDataMN.pageSize!,
    ...frSearchData.value
  }).then((data) => {
    paginationDataMN.total = data.total
    favoriteData.value = data.list
  }).catch(() => {
    favoriteData.value = []
  }).finally(() => {
    loadingFR.value = false
  })
}

function handleSearchMN() {
  paginationDataMN.currentPage === 1 ? getFavoriteData() : (paginationDataMN.currentPage = 1)
}
// 监听分页参数的变化
watch([
  () => paginationDataMN.currentPage,
  () => paginationDataMN.pageSize,
  () => useGameStore().marketData,
  () => usePlayerStore().config,
  () => useGameStore().buyStatus,
  () => useGameStore().sellStatus
], getFavoriteData, { immediate: true })

// #endregion

// #region deepWatch
watch(() => favoriteStore.list, () => {
  getLeaderboardData()
  getFavoriteData()
}, { deep: true })

watch(() => usePriceStore(), () => {
  getLeaderboardData()
  getFavoriteData()
}, { deep: true })
// #endregion

const currentRow = ref<Calculator>()
const detailVisible = ref<boolean>(false)
async function showDetail(row: Calculator) {
  currentRow.value = cloneDeep(row)
  detailVisible.value = true
}
function addFavorite(row: Calculator) {
  const r = row || currentRow.value!
  try {
    addFavoriteApi(r)
    detailVisible.value = false
  } catch (e: any) {
    showToast(e.message, "error")
  }
}

function deleteFavorite(row: Calculator) {
  try {
    deleteFavoriteApi(row)
  } catch (e: any) {
    showToast(e.message, "error")
  }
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

const onPriceStatusChange = usePriceStatus("dashboard-price-status")

// #region UI 辅助
type CalculatorExtra = Calculator & {
  catalyst?: string
  expList?: { action: string; expPHFormat: string }[]
}
function getCatalystHrid(row: Calculator) {
  return (row as CalculatorExtra).catalyst
}
function getExpList(row: Calculator) {
  return (row as CalculatorExtra).expList
}
function onProfitRateInput(event: Event) {
  ldSearchData.value.profitRate = (event.target as HTMLInputElement).value
  handleSearchLD()
}
function onProjectChange(target: "ld" | "fr", value: string) {
  if (target === "ld") {
    ldSearchData.value.project = value
    handleSearchLD()
  } else {
    frSearchData.value.project = value
    handleSearchMN()
  }
}
function isSorted(prop: string) {
  return sortLD.value?.prop === prop && sortLD.value?.order === "descending"
}
// #endregion
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div>
        <h1 class="tool-title">{{ t("利润排行") }}</h1>
      </div>
      <div class="tool-head-actions dash-head-actions">
        <GameInfo />
        <ActionConfig />
        <PriceStatusSelect @change="onPriceStatusChange" />
      </div>
    </header>

    <div class="dash-grid">
      <!-- 利润排行 -->
      <section class="tool-card board-card leaderboard-card">
        <div class="board-head">
          <h3 class="tool-card-title">{{ t("利润排行") }}</h3>
          <div class="filters">
            <div class="filter-item">
              <span class="filter-label">{{ t("物品") }}</span>
              <input
                v-model="ldSearchData.name"
                class="tool-input is-sm filter-input"
                v-item-suggest
                :placeholder="t('请输入')"
                @input="handleSearchLD"
              >
            </div>
            <div class="filter-item">
              <span class="filter-label">{{ t("动作") }}</span>
              <ToolSelect
                class="filter-select"
                :model-value="ldSearchData.project"
                :options="projectOptions"
                @update:model-value="onProjectChange('ld', $event)"
              />
            </div>
            <div class="filter-item">
              <span class="filter-label">{{ t("利润率") }} &gt;</span>
              <input
                class="tool-input is-sm is-num filter-input is-rate"
                :value="ldSearchData.profitRate"
                inputmode="decimal"
                :placeholder="t('请输入')"
                @input="onProfitRateInput"
              >
              <span class="filter-unit">%</span>
            </div>
            <div class="filter-item">
              <span class="filter-label">{{ t("要求等级") }} ≥</span>
              <input
                v-model.number="ldSearchData.actionLevel"
                type="number"
                class="tool-input is-sm is-num filter-input is-level"
                :min="0"
                :max="120"
                @change="handleSearchLD"
              >
            </div>
            <label class="tool-check filter-check">
              <input v-model="ldSearchData.banEquipment" type="checkbox" @change="handleSearchLD">
              <span>{{ t("排除装备") }}</span>
            </label>
            <label
              class="tool-check filter-check"
              :title="t('#利润排行个性化提示')"
            >
              <input
                :checked="ldSearchData.personalized"
                type="checkbox"
                @change="onPersonalizedChange"
              >
              <span>{{ t("个性化") }}</span>
            </label>
            <label
              class="tool-check filter-check"
              :title="t('#按等级过滤提示')"
            >
              <input
                v-model="ldSearchData.hideInaccessible"
                type="checkbox"
                @change="handleSearchLD"
              >
              <span>{{ t("不显示高于当前等级的行动") }}</span>
            </label>
          </div>
          <div class="board-head-aside">
            <DrinkPicker />
          </div>
        </div>

        <div class="table-shell">
          <div v-if="loadingLD" class="table-loading">
            <span class="tool-spinner" />
            <span>{{ t("加载中") }}</span>
          </div>
          <div class="tool-table-wrap board-table-wrap">
            <table class="tool-table board-table">
              <thead>
                <tr>
                  <th class="sticky-col col-icon" />
                  <th>{{ t("物品") }}</th>
                  <th class="col-icon" />
                  <th>{{ t("动作") }}</th>
                  <th class="is-center">{{ t("要求等级") }}</th>
                  <th class="is-center">{{ t("利润 / 天") }}</th>
                  <th class="is-center">{{ t("利润 / h") }}</th>
                  <th class="is-center">
                    <button
                      type="button"
                      class="sort-btn"
                      :class="{ 'is-sorted': isSorted('result.profitRate') }"
                      @click="toggleSort('result.profitRate')"
                    >
                      <span>{{ t("利润率") }}</span>
                      <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                        <path d="M6 9.5 1.8 4.2h8.4L6 9.5z" />
                      </svg>
                    </button>
                  </th>
                  <th class="is-center">
                    <span class="th-with-tip">
                      <span>{{ t("利润 / 次") }}</span>
                      <span
                        class="tip-icon"
                        tabindex="0"
                        :title="`${t('单次动作产生的利润。')}\n${t('#多步动作利润提示')}\n${t('#多步动作利润举例')}`"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M12 4 2.5 20h19L12 4zM12 10v5M12 17.6v.4" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                      </span>
                    </span>
                  </th>
                  <th class="is-center">{{ t("经验 / h") }}</th>
                  <th class="is-center">{{ t("详情") }}</th>
                  <th class="is-center">
                    <button
                      type="button"
                      class="sort-btn"
                      :class="{ 'is-sorted': isSorted('favorite') }"
                      @click="toggleSort('favorite')"
                    >
                      <span>{{ t("收藏") }}</span>
                      <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                        <path d="M6 9.5 1.8 4.2h8.4L6 9.5z" />
                      </svg>
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!leaderboardData.length && !loadingLD">
                  <td colspan="12" class="empty-cell">{{ t("暂无数据") }}</td>
                </tr>
                <tr v-for="(row, index) in leaderboardData" :key="`${row.id}-${row.catalystRank ?? 0}-${index}`">
                  <td class="sticky-col col-icon">
                    <ToolItemIcon :hrid="row.iconHrid" :size="32" />
                  </td>
                  <td class="item-name-cell">{{ row.result.name }}</td>
                  <td class="col-icon">
                    <ToolItemIcon v-if="getCatalystHrid(row)" :hrid="`/items/${getCatalystHrid(row)}`" :size="28" />
                  </td>
                  <td class="project-cell">{{ row.project }}</td>
                  <td class="is-center is-num">
                    <div :class="row.actionLevel > getPlayerLevelOf(row.action) ? 'red' : ''">
                      {{ row.actionLevel }}
                    </div>
                  </td>
                  <td class="is-center is-num">
                    <span :class="row.hasManualPrice ? 'manual' : ''">{{ row.result.profitPDFormat }}</span>
                    <button type="button" class="link-btn" @click="setPrice(row)">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="M4 20h4l10-10-4-4L4 16v4zM13.5 6.5l4 4" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                      <span>{{ t("自定义") }}</span>
                    </button>
                  </td>
                  <td class="is-center is-num">{{ row.result.profitPHFormat }}</td>
                  <td class="is-center is-num">{{ row.result.profitRateFormat }}</td>
                  <td class="is-center is-num">
                    <span :class="row.hasManualPrice ? 'manual' : ''">{{ row.result.profitPPFormat }}</span>
                  </td>
                  <td class="is-center is-num">
                    <span class="exp-cell">
                      <span>{{ row.result.expPHFormat }}</span>
                      <span
                        v-if="(getExpList(row)?.length ?? 0) > 1"
                        class="tip-icon"
                        tabindex="0"
                        :title="getExpList(row)!.map(item => `${t(item.action)}  ${item.expPHFormat}`).join('\n')"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M12 4 2.5 20h19L12 4zM12 10v5M12 17.6v.4" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                      </span>
                    </span>
                  </td>
                  <td class="is-center">
                    <button type="button" class="link-btn" @click="showDetail(row)">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <circle cx="11" cy="11" r="6.5" />
                        <path d="m16 16 4.5 4.5" stroke-linecap="round" />
                      </svg>
                      <span>{{ t("查看") }}</span>
                    </button>
                  </td>
                  <td class="is-center">
                    <template v-if="!(row instanceof WorkflowCalculator)">
                      <button
                        v-if="!favoriteStore.hasFavorite(row)"
                        type="button"
                        class="star-btn"
                        :title="t('收藏')"
                        :aria-label="t('收藏')"
                        @click="addFavorite(row)"
                      >
                        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
                          <path d="m12 3.6 2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.9l6-.8L12 3.6z" stroke-linejoin="round" />
                        </svg>
                      </button>
                      <button
                        v-else
                        type="button"
                        class="star-btn is-active"
                        :title="t('收藏')"
                        :aria-label="t('收藏')"
                        @click="deleteFavorite(row)"
                      >
                        <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.7">
                          <path d="m12 3.6 2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.9l6-.8L12 3.6z" stroke-linejoin="round" />
                        </svg>
                      </button>
                    </template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="pager-wrapper">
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

      <!-- 自定义价格 -->
      <div class="manual-col">
        <ManualPriceCard memory-key="dashboard" />
      </div>

      <!-- 收藏夹 -->
      <section class="tool-card board-card favorites-card">
        <div class="board-head">
          <h3 class="tool-card-title">{{ t("收藏夹") }}</h3>
          <div class="filters">
            <div class="filter-item">
              <span class="filter-label">{{ t("物品") }}</span>
              <input
                v-model="frSearchData.name"
                class="tool-input is-sm filter-input"
                v-item-suggest
                :placeholder="t('请输入')"
                @input="handleSearchMN"
              >
            </div>
            <div class="filter-item">
              <span class="filter-label">{{ t("动作") }}</span>
              <ToolSelect
                class="filter-select"
                :model-value="frSearchData.project"
                :options="projectOptions"
                @update:model-value="onProjectChange('fr', $event)"
              />
            </div>
          </div>
        </div>

        <div class="table-shell">
          <div v-if="loadingFR" class="table-loading">
            <span class="tool-spinner" />
            <span>{{ t("加载中") }}</span>
          </div>
          <div class="tool-table-wrap board-table-wrap">
            <table class="tool-table board-table favorites-table">
              <thead>
                <tr>
                  <th class="sticky-col col-icon" />
                  <th>{{ t("物品") }}</th>
                  <th class="col-icon" />
                  <th>{{ t("动作") }}</th>
                  <th>{{ t("利润 / 天") }}</th>
                  <th class="is-center">{{ t("利润 / h") }}</th>
                  <th class="is-center">{{ t("利润率") }}</th>
                  <th class="is-center">
                    <span class="th-with-tip">
                      <span>{{ t("利润 / 次") }}</span>
                      <span
                        class="tip-icon"
                        tabindex="0"
                        :title="`${t('单次动作产生的利润。')}\n${t('#多步动作利润提示')}\n${t('#多步动作利润举例')}`"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M12 4 2.5 20h19L12 4zM12 10v5M12 17.6v.4" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                      </span>
                    </span>
                  </th>
                  <th>{{ t("详情") }}</th>
                  <th>{{ t("操作") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!favoriteData.length && !loadingFR">
                  <td colspan="10" class="empty-cell">{{ t("暂无数据") }}</td>
                </tr>
                <tr v-for="(row, index) in favoriteData" :key="`${row.id}-${row.catalystRank ?? 0}-${index}`">
                  <td class="sticky-col col-icon">
                    <ToolItemIcon :hrid="row.iconHrid" :size="32" />
                  </td>
                  <td class="item-name-cell">{{ row.result.name }}</td>
                  <td class="col-icon">
                    <ToolItemIcon v-if="getCatalystHrid(row)" :hrid="`/items/${getCatalystHrid(row)}`" :size="28" />
                  </td>
                  <td class="project-cell">{{ row.project }}</td>
                  <td class="is-num">
                    <span :class="row.hasManualPrice ? 'manual' : ''">{{ row.result.profitPDFormat }}</span>
                    <button v-if="usePriceStore().activated" type="button" class="link-btn" @click="setPrice(row)">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="M4 20h4l10-10-4-4L4 16v4zM13.5 6.5l4 4" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                      <span>{{ t("自定义") }}</span>
                    </button>
                  </td>
                  <td class="is-center is-num">{{ row.result.profitPHFormat }}</td>
                  <td class="is-center is-num">{{ row.result.profitRateFormat }}</td>
                  <td class="is-center is-num">
                    <span :class="row.hasManualPrice ? 'manual' : ''">{{ row.result.profitPPFormat }}</span>
                  </td>
                  <td>
                    <button type="button" class="link-btn" @click="showDetail(row)">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <circle cx="11" cy="11" r="6.5" />
                        <path d="m16 16 4.5 4.5" stroke-linecap="round" />
                      </svg>
                      <span>{{ t("查看") }}</span>
                    </button>
                  </td>
                  <td>
                    <button type="button" class="link-btn is-danger" @click="deleteFavorite(row)">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                      <span>{{ t("删除") }}</span>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="pager-wrapper">
          <ToolPagination
            :total="paginationDataMN.total ?? 0"
            :current-page="paginationDataMN.currentPage ?? 1"
            :page-size="paginationDataMN.pageSize ?? 20"
            :page-sizes="paginationDataMN.pageSizes"
            @update:current-page="handleCurrentChangeFR"
            @update:page-size="handleSizeChangeFR"
          />
        </div>
      </section>
    </div>

    <ActionDetail v-model="detailVisible" :data="currentRow" />
    <ActionPrice v-model="priceVisible" :data="currentPriceRow" />
    <PersonalizedImportDialog
      v-model:open="personalizeDialogOpen"
      :mode="personalizeDialogMode"
      :version="personalizeDialogVersion"
      :latest="personalizeDialogLatest"
      @imported="onPersonalizeImported"
      @install-clicked="onInstallClicked"
    />
  </div>
</template>

<style scoped>
.dash-head-actions {
  flex-wrap: wrap;
}

.dash-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.leaderboard-card,
.favorites-card {
  grid-column: span 2;
  min-width: 0;
}

.manual-col {
  grid-column: span 1;
  min-width: 0;
}

.dash-grid:has(.manual-card.is-collapsed) {
  grid-template-columns: minmax(0, 1fr) 56px;
}

.dash-grid:has(.manual-card.is-collapsed) .leaderboard-card,
.dash-grid:has(.manual-card.is-collapsed) .favorites-card {
  grid-column: 1;
}

.dash-grid:has(.manual-card.is-collapsed) .manual-col {
  grid-column: 2;
  grid-row: 1 / span 2;
}

.board-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.board-head {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 20px;
  align-items: flex-end;
  margin-bottom: 12px;
}

.board-head .tool-card-title {
  margin: 0;
  padding-bottom: 4px;
  white-space: nowrap;
}

/* 饮料按钮固定在利润排行栏右上角 */
.board-head-aside {
  display: flex;
  align-items: center;
  margin-left: auto;
  padding-bottom: 4px;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.filter-item {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.filter-label {
  color: var(--text-2);
  font-size: 12px;
  white-space: nowrap;
}

.filter-input {
  width: 104px;
}

.filter-input.is-rate {
  width: 58px;
  text-align: center;
}

.filter-input.is-level {
  width: 58px;
  text-align: center;
}

.filter-input::-webkit-inner-spin-button,
.filter-input::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
}

.filter-select {
  width: 104px;
}

.filter-unit {
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 12px;
}

.filter-check {
  margin: 0;
}

.table-shell {
  position: relative;
  min-width: 0;
}

.board-table-wrap {
  max-width: 100%;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--sunken);
}

.board-table {
  min-width: 1080px;
}

.favorites-table {
  min-width: 900px;
}

.board-table :deep(th),
.board-table :deep(td) {
  padding: 9px 10px;
}

.sticky-col {
  position: sticky;
  left: 0;
  z-index: 1;
  background: var(--surface-3);
}

.board-table thead .sticky-col {
  z-index: 2;
}

.col-icon {
  width: 48px;
  padding-right: 4px;
  padding-left: 4px;
  text-align: center;
}

.item-name-cell {
  color: var(--text);
  font-weight: 500;
  white-space: nowrap;
}

.project-cell {
  color: var(--text-2);
  white-space: nowrap;
}

.is-num {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.empty-cell {
  height: 110px;
  color: var(--text-3);
  font-size: 12px;
  text-align: center;
}

.manual {
  color: var(--brass);
}

.red {
  color: var(--down);
}

.green {
  color: var(--up);
}

.sort-btn {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;
}

.sort-btn svg {
  opacity: 0.3;
  transition: opacity 0.16s ease, color 0.16s ease;
}

.sort-btn:hover svg {
  opacity: 0.7;
}

.sort-btn.is-sorted {
  color: var(--brass);
}

.sort-btn.is-sorted svg {
  color: var(--brass);
  opacity: 1;
}

.th-with-tip {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  justify-content: center;
}

.tip-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  cursor: help;
  outline: none;
}

.tip-icon:hover,
.tip-icon:focus-visible {
  color: var(--brass);
}

.exp-cell {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  justify-content: center;
}

.link-btn {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  margin-left: 8px;
  padding: 2px 4px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--brass);
  font-size: 12px;
  font-family: var(--font-ui);
  cursor: pointer;
  vertical-align: middle;
}

.link-btn:hover {
  background: color-mix(in srgb, var(--brass) 12%, transparent);
}

.link-btn.is-danger {
  margin-left: 0;
  color: var(--down);
}

.link-btn.is-danger:hover {
  background: color-mix(in srgb, var(--down) 12%, transparent);
}

.star-btn {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--brass);
  cursor: pointer;
  opacity: 0.68;
  transition: opacity 0.16s ease, transform 0.16s ease, background 0.16s ease;
}

.star-btn:hover {
  opacity: 1;
  background: color-mix(in srgb, var(--brass) 10%, transparent);
}

.star-btn.is-active {
  opacity: 1;
}

.star-btn.is-active:hover {
  transform: scale(1.06);
}

.table-loading {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
  background: var(--veil);
  color: var(--text-2);
  font-size: 12px;
  backdrop-filter: blur(1.5px);
}

.pager-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 14px;
}

@media (max-width: 1199px) {
  .dash-grid,
  .dash-grid:has(.manual-card.is-collapsed) {
    grid-template-columns: minmax(0, 1fr);
  }

  .leaderboard-card,
  .favorites-card,
  .manual-col,
  .dash-grid:has(.manual-card.is-collapsed) .leaderboard-card,
  .dash-grid:has(.manual-card.is-collapsed) .favorites-card,
  .dash-grid:has(.manual-card.is-collapsed) .manual-col {
    grid-column: 1 / -1;
    grid-row: auto;
  }
}

@media (max-width: 640px) {
  .filter-input,
  .filter-select {
    width: 92px;
  }

  .board-table :deep(th),
  .board-table :deep(td) {
    padding: 8px;
  }
}
</style>

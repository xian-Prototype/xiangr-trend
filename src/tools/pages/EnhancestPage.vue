<script setup lang="ts">
import type { Action, ItemDetail } from "@/tools/types/game"
import * as Format from "@/tools/utils/format"
import { DecomposeCalculator } from "@/tools/calculator/alchemy"
import { EnhanceCalculator } from "@/tools/calculator/enhance"
import { ManufactureCalculator } from "@/tools/calculator/manufacture"
import { getItemDetailOf, getMarketDataApi, getPriceOf } from "@/tools/apis/game"
import { getEquipmentList } from "@/tools/apis/player"
import { useEnhancerStore } from "@/tools/stores/enhancer"
import { COIN_HRID } from "@/tools/stores/game"
import { usePlayerStore } from "@/tools/stores/player"
import ActionConfig from "@/tools/components/tool/ActionConfig.vue"
import GameInfo from "@/tools/components/tool/GameInfo.vue"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolModal from "@/tools/components/ToolModal.vue"
import { useTrans } from "@/locales"

const enhancerStore = useEnhancerStore()
const t = useTrans()

const dialogVisible = ref(false)
const search = ref("")
const equipmentList = computed(() => {
  return getEquipmentList().filter(item => t(item.name).toLocaleLowerCase().includes(search.value.toLowerCase())).sort((a, b) =>
    a.sortIndex - b.sortIndex
  )
})

const currentItem = ref<Item>({
  protection: {} as Ingredient,
  originPrice: 0
})
const enhancementCosts = ref<Ingredient[]>([])
const protectionList = ref<Ingredient[]>([])

const currentDecompose = ref({
  ingredientList: [] as Ingredient[],
  productList: [] as Ingredient[],
  successRate: 0
})

const defaultConfig = {
  hourlyRate: 5000000,
  taxRate: 2,
  enhanceLevel: 10,
  originLevel: 0,
  escapeLevel: -1
}

onMounted(() => {
  const hrid = enhancerStore.advancedConfig.hrid
  if (hrid) {
    onSelect(getItemDetailOf(hrid))
  }
})

watch(
  () => enhancerStore.advancedConfig,
  () => {
    enhancerStore.saveAdvancedConfig()
  },
  { deep: true }
)

interface Ingredient {
  hrid: string
  count: number
  originPrice: number
  price?: number
  rate?: number
}
interface Item {
  hrid?: string
  originPrice: number
  price?: number
  escapePrice?: number
  whitePrice?: number
  productPrice?: number
  protection?: Ingredient
}

function onSelect(item: ItemDetail | undefined) {
  if (!item) {
    return
  }
  enhancerStore.advancedConfig.hrid = item.hrid
  currentItem.value = {
    hrid: item.hrid,
    originPrice: 0
  }
  dialogVisible.value = false
  const projects: [string, Action][] = [
    [t("锻造"), "cheesesmithing"],
    [t("制造"), "crafting"],
    [t("裁缝"), "tailoring"]
  ]
  for (const [project, action] of projects) {
    const calc = new ManufactureCalculator({
      hrid: item.hrid,
      project,
      action
    })
    if (calc.available) {
      break
    }
  }

  enhancementCosts.value = item.enhancementCosts!.map(item => ({
    hrid: item.itemHrid,
    count: item.count,
    originPrice: getPriceOf(item.itemHrid).ask
  }))

  protectionList.value = item.protectionItemHrids
    ? item.protectionItemHrids.map(hrid => ({
      hrid,
      count: 1,
      originPrice: getPriceOf(hrid).ask
    }))
    : []
  if (!protectionList.value.length) {
    protectionList.value.push({
      hrid: item.hrid,
      count: 1,
      originPrice: getPriceOf(item.hrid).ask
    })
  }

  protectionList.value.push({
    hrid: "/items/mirror_of_protection",
    count: 1,
    originPrice: getPriceOf("/items/mirror_of_protection").ask
  })

  // price最低的
  currentItem.value.protection = protectionList.value.reduce((acc: Ingredient, item) => {
    if (!acc) {
      return item
    }
    return acc.originPrice < item.originPrice ? acc : item
  })
  genDecompose()
}

function genDecompose() {
  if (!currentItem.value.hrid) {
    return
  }
  const decomposer = new DecomposeCalculator({
    hrid: currentItem.value.hrid,
    enhanceLevel: enhancerStore.advancedConfig.enhanceLevel ?? defaultConfig.enhanceLevel,
    catalystRank: 2
  })
  currentDecompose.value.ingredientList = decomposer.ingredientListWithPrice.slice(1, 3).map(item => ({
    ...item,
    originPrice: item.price,
    price: undefined
  }))
  currentDecompose.value.productList = decomposer.productListWithPrice.slice(0, -2).map(item => ({
    ...item,
    originPrice: item.price,
    price: undefined
  }))
  currentDecompose.value.successRate = decomposer.successRate
}

const currentItemOriginPrice = computed(() => {
  return getPriceOf(currentItem.value.hrid!, enhancerStore.advancedConfig.originLevel ?? defaultConfig.originLevel).ask
})

const currentItemWhitePrice = computed(() => {
  return getPriceOf(currentItem.value.hrid!).ask
})

const currentItemEscapePrice = computed(() => {
  return getPriceOf(currentItem.value.hrid!, Math.max(enhancerStore.advancedConfig.escapeLevel ?? defaultConfig.escapeLevel, 0)).ask
})

const currentDecomposePrice = computed(() => {
  const ing = currentDecompose.value.ingredientList.reduce((acc, item) => {
    const price = typeof item.price === "number" ? item.price : item.originPrice
    return acc + price * item.count * (item.rate || 1)
  }, 0)

  const pro = currentDecompose.value.productList.reduce((acc, item) => {
    const price = typeof item.price === "number" ? item.price : item.originPrice
    return acc + price * item.count * (item.rate || 1)
  }, 0)
  return (pro - ing) * currentDecompose.value.successRate
})

interface EnhanceResultItem {
  actions: number
  actionsFormatted: string
  protects: number
  protectsFormatted: string
  protectLevel: number
  targetRateFormatted: string
  leapRateFormatted: string
  escapeRateFormatted: string
  realEscapeLevel: number
  time: string
  successTime: string
  expPHFormat: string
  matCost: string
  totalCostFormatted: string
  profitPPFormatted: string
  profitRate: number
  profitRateFormatted: string
  totalCost: number
  totalCostNoHourly: number
  matCostPH: string
  fallingRatePH: string
  hourlyCost: number
  hourlyCostFormatted: string
}

const results = computed<EnhanceResultItem[]>(() => {
  if (!currentItem.value.hrid) {
    return []
  }

  const result: EnhanceResultItem[] = []
  const hrid = currentItem.value.hrid
  const enhanceLevel = enhancerStore.advancedConfig.enhanceLevel ?? defaultConfig.enhanceLevel
  let protectLevel = Math.max(2, (enhancerStore.advancedConfig.escapeLevel ?? defaultConfig.escapeLevel) + 1)
  for (; protectLevel <= enhanceLevel; ++protectLevel) {
    const calc = new EnhanceCalculator({
      hrid,
      enhanceLevel,
      protectLevel,
      originLevel: enhancerStore.advancedConfig.originLevel,
      escapeLevel: enhancerStore.advancedConfig.escapeLevel
    })
    if (!calc.available) {
      continue
    }

    const { actions, protects, targetRate, leapRate, escapeRate } = calc.enhancelate()
    const matCost
      = enhancementCosts.value.reduce((acc, item) => {
        const price = typeof item.price === "number" ? item.price : item.originPrice
        return acc + (price * item.count * actions)
      }, 0) + (typeof currentItem.value.protection?.price === "number"
        ? currentItem.value.protection!.price
        : currentItem.value.protection!.originPrice) * protects
    // 初始物品价格
    const curentItemPrice
      = typeof currentItem.value.price === "number"
        ? currentItem.value.price
        : currentItemOriginPrice.value
    const totalCostNoHourly = matCost + curentItemPrice
    let totalCost = totalCostNoHourly + (enhancerStore.advancedConfig.hourlyRate ?? defaultConfig.hourlyRate) * (actions / calc.actionsPH)
    const taxRate = (1 - (enhancerStore.advancedConfig.taxRate ?? defaultConfig.taxRate) / 100)
    totalCost /= taxRate

    /**
     * tag = 0时，利用工时费计算指导价
        总成本 = 收入
        材料费用 + 总工时费 + 1个初始物品成本 = (成功率*指导价 + 逃逸率*逃逸价格或白板价格) * 98%
        因此 指导价 = (总成本 / 98% - 逃逸价格*逃逸率) / 成功率
     */

    const escapePrice = calc.realEscapeLevel === 0
      ? typeof currentItem.value.whitePrice === "number"
        ? currentItem.value.whitePrice
        : currentItemWhitePrice.value
      : (typeof currentItem.value.escapePrice === "number"
        ? currentItem.value.escapePrice
        : currentItemEscapePrice.value)

    // 逃逸损耗
    const fallingRate = (curentItemPrice - escapePrice * 0.98) / actions * calc.actionsPH

    /**
     * tag = 1时，利用指导价计算工时费
     *  总成本 = 收入
        材料费用 + 总工时费 + 1个初始物品成本 = (成功率*指导价 + 逃逸率*逃逸价格或白板价格) * 98%
        因此 总工时费 = (成功率*指导价 + 逃逸率*逃逸价格或白板价格) * 98% - 1个初始物品成本 - 材料费用
        每小时的工时费 = 总工时费  / actions * actionsPH
     */

    let productPrice = typeof currentItem.value.productPrice === "number"
      ? currentItem.value.productPrice
      : getPriceOf(hrid, enhanceLevel).bid

    // 分解
    if (enhancerStore.advancedConfig.tab === "2") {
      productPrice = currentDecomposePrice.value
    }

    const hourlyCost = ((productPrice * (targetRate + leapRate) + escapePrice * escapeRate) * 0.98 - totalCostNoHourly) / actions * calc.actionsPH

    // 单件利润
    const profitPP = (productPrice * (targetRate + leapRate) + escapePrice * escapeRate) * 0.98 - totalCostNoHourly

    const guidePrice = (totalCost - escapePrice * escapeRate) / (targetRate + leapRate)
    const seconds = actions / calc.actionsPH * 3600

    result.push({
      actions,
      actionsFormatted: Format.number(actions, 2),
      protects,
      protectsFormatted: Format.number(protects, 2),
      protectLevel,
      targetRateFormatted: Format.percent(targetRate + leapRate),
      leapRateFormatted: Format.percent(leapRate),
      escapeRateFormatted: Format.percent(escapeRate),
      realEscapeLevel: calc.realEscapeLevel,
      time: Format.costTime(seconds * 1000000000),
      successTime: Format.costTime(seconds * 1000000000 / (targetRate + leapRate)),
      expPHFormat: Format.money(calc.exp * calc.actionsPH),
      matCost: Format.money(matCost),
      totalCostFormatted: Format.money(guidePrice),
      profitPPFormatted: Format.money(profitPP),
      profitRate: profitPP / totalCostNoHourly,
      profitRateFormatted: Format.percent(profitPP / totalCostNoHourly),
      totalCost: guidePrice,
      totalCostNoHourly,
      matCostPH: `${Format.money(matCost / seconds * 3600)} / h`,
      fallingRatePH: `${Format.money(fallingRate)} / h`,
      hourlyCost,
      hourlyCostFormatted: Format.money(hourlyCost)
    })
  }
  return result
})

watch([
  () => getMarketDataApi(),
  () => usePlayerStore().config
], () => {
  const hrid = enhancerStore.advancedConfig.hrid
  if (hrid) {
    onSelect(getItemDetailOf(hrid))
  }
}, { immediate: false })

function rowClass(row: EnhanceResultItem) {
  // 利润率最高的为绿色，工时费最高的为蓝色
  if (row.profitRate === Math.max(...results.value.map(item => item.profitRate))) {
    return "is-row-best"
  }
  if (row.hourlyCost === Math.max(...results.value.map(item => item.hourlyCost))) {
    return "is-row-sub"
  }
  return ""
}

const activeTab = computed(() => enhancerStore.advancedConfig.tab ?? "0")
function setTab(tab: string) {
  enhancerStore.advancedConfig.tab = tab
}

const guidePriceTip = [
  "总成本 = 材料费用 + 工时费 + 1个初始物品成本",
  "总收入 = (成功率*指导价 + 逃逸率*逃逸价格或白板价格) * 98%",
  "总成本 = 总收入",
  "∴ 指导价 = (总成本 / 98% - 逃逸率*逃逸价格或白板价格) / 成功率"
].join("\n")

function openPicker() {
  search.value = ""
  dialogVisible.value = true
}

function parseNumber(event: Event) {
  const raw = (event.target as HTMLInputElement).value
  if (raw.trim() === "") {
    return undefined
  }
  const value = Number(raw)
  return Number.isFinite(value) ? value : undefined
}

function clampNumber(value: number | undefined, min?: number, max?: number) {
  if (value === undefined) {
    return undefined
  }
  let next = value
  if (typeof min === "number" && next < min) {
    next = min
  }
  if (typeof max === "number" && next > max) {
    next = max
  }
  return next
}

function setPrice(target: { price?: number } | undefined, event: Event) {
  if (!target) {
    return
  }
  target.price = parseNumber(event)
}

function setItemNumber(key: "price" | "escapePrice" | "whitePrice", event: Event) {
  const value = parseNumber(event)
  const item = currentItem.value
  if (key === "price") {
    item.price = value
  } else if (key === "escapePrice") {
    item.escapePrice = value
  } else {
    item.whitePrice = value
  }
}

function setProductPrice(event: Event) {
  currentItem.value.productPrice = clampNumber(parseNumber(event), 0)
}

function setOriginLevel(event: Event) {
  const max = (enhancerStore.advancedConfig.enhanceLevel ?? defaultConfig.enhanceLevel) - 1
  enhancerStore.advancedConfig.originLevel = clampNumber(parseNumber(event), 0, max)
}

function setEscapeLevel(event: Event) {
  const max = (enhancerStore.advancedConfig.originLevel ?? defaultConfig.originLevel) - 1
  enhancerStore.advancedConfig.escapeLevel = clampNumber(parseNumber(event), -1, max)
}

function setConfigNumber(key: "hourlyRate" | "taxRate" | "enhanceLevel", event: Event, min?: number, max?: number) {
  const value = clampNumber(parseNumber(event), min, max)
  const config = enhancerStore.advancedConfig
  if (key === "hourlyRate") {
    config.hourlyRate = value
  } else if (key === "taxRate") {
    config.taxRate = value
  } else {
    config.enhanceLevel = value
    genDecompose()
  }
}

const menuVisible = ref(false)
const top = ref(0)
const left = ref(0)
const selectedTag = ref("")
function openMenu(hrid: string, e: MouseEvent) {
  const menuMinWidth = 100
  // 当前页面宽度
  const offsetWidth = document.body.offsetWidth
  // 面板的最大左边距
  const maxLeft = offsetWidth - menuMinWidth
  // 面板距离鼠标指针的距离
  const left15 = e.clientX + 10
  left.value = left15 > maxLeft ? maxLeft : left15
  top.value = e.clientY
  // 显示面板
  menuVisible.value = true
  // 更新当前正在右键操作的标签页
  selectedTag.value = hrid
}

/** 关闭右键菜单面板 */
function closeMenu() {
  menuVisible.value = false
}

watch(menuVisible, (value) => {
  value ? document.body.addEventListener("click", closeMenu) : document.body.removeEventListener("click", closeMenu)
})
</script>

<template>
  <div class="tool-page">
    <ul v-show="menuVisible" class="contextmenu" :style="{ left: `${left}px`, top: `${top}px` }">
      <li v-if="!enhancerStore.hasAdvancedFavorite(selectedTag)" @click="enhancerStore.addAdvancedFavorite(selectedTag)">
        {{ t("收藏") }}
      </li>
      <li v-else @click="enhancerStore.removeAdvancedFavorite(selectedTag)">
        {{ t("取消收藏") }}
      </li>
    </ul>

    <header class="tool-head">
      <div class="tool-head-main">
        <span class="tool-eyebrow">{{ t("工具") }} · {{ t("强化计算") }}</span>
        <h1 class="tool-title">
          {{ t("超级强化计算") }}
        </h1>
      </div>
      <div class="tool-head-actions">
        <button type="button" class="tool-btn is-primary" @click="openPicker">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke-linecap="round" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="10" cy="17" r="2" />
          </svg>
          {{ t("选择装备") }}
        </button>
      </div>
    </header>

    <div class="game-config">
      <GameInfo />
      <ActionConfig :actions="['enhancing', 'alchemy']" :equipments="['hands', 'neck', 'earrings', 'ring', 'pouch']" />
    </div>

    <div class="enhancest-grid">
      <!-- 装备成本 -->
      <section class="tool-card">
        <header class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("装备成本") }}
          </h2>
        </header>

        <div class="field-list">
          <div class="field-row">
            <span class="field-label field-label-icon">
              <ToolItemIcon :hrid="currentItem.hrid" :size="34" />
            </span>
            <input
              class="tool-input is-num is-sm field-input"
              type="number"
              step="1"
              :value="currentItem.price ?? ''"
              :placeholder="Format.number(currentItemOriginPrice)"
              @input="setItemNumber('price', $event)"
            >
          </div>

          <div class="field-row">
            <span class="field-label">{{ t("初始等级") }}:</span>
            <input
              class="tool-input is-num is-sm field-input"
              type="number"
              min="0"
              step="1"
              :max="(enhancerStore.advancedConfig.enhanceLevel ?? defaultConfig.enhanceLevel) - 1"
              :value="enhancerStore.advancedConfig.originLevel ?? ''"
              :placeholder="Format.number(defaultConfig.originLevel)"
              @input="setOriginLevel"
            >
          </div>

          <div class="field-row">
            <span class="field-label field-label-tip">
              <span class="help-dot" :title="t('#逃逸等级提示')" :aria-label="t('#逃逸等级提示')">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                  <path d="M12 9v4" />
                  <path d="M12 17h.01" />
                </svg>
              </span>
              <span>{{ t("逃逸等级") }}:</span>
            </span>
            <input
              class="tool-input is-num is-sm field-input"
              type="number"
              min="-1"
              step="1"
              :max="(enhancerStore.advancedConfig.originLevel ?? defaultConfig.originLevel) - 1"
              :value="enhancerStore.advancedConfig.escapeLevel ?? ''"
              :placeholder="Format.number(defaultConfig.escapeLevel)"
              @input="setEscapeLevel"
            >
          </div>

          <div class="field-row">
            <span class="field-label field-label-tip">
              <span class="help-dot" :title="t('#逃逸价格提示')" :aria-label="t('#逃逸价格提示')">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                  <path d="M12 9v4" />
                  <path d="M12 17h.01" />
                </svg>
              </span>
              <span>{{ t("逃逸价格") }}:</span>
            </span>
            <input
              class="tool-input is-num is-sm field-input"
              type="number"
              step="1"
              :value="currentItem.escapePrice ?? ''"
              :placeholder="Format.number(currentItemEscapePrice)"
              @input="setItemNumber('escapePrice', $event)"
            >
          </div>

          <div class="field-row">
            <span class="field-label field-label-tip">
              <span class="help-dot" :title="t('#白板价格提示')" :aria-label="t('#白板价格提示')">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                  <path d="M12 9v4" />
                  <path d="M12 17h.01" />
                </svg>
              </span>
              <span>{{ t("白板价格") }}:</span>
            </span>
            <input
              class="tool-input is-num is-sm field-input"
              type="number"
              step="1"
              :value="currentItem.whitePrice ?? ''"
              :placeholder="Format.number(currentItemWhitePrice)"
              @input="setItemNumber('whitePrice', $event)"
            >
          </div>
        </div>
      </section>

      <!-- 当前装备 + 参数 -->
      <div class="tool-stack middle-stack">
        <section class="tool-card item-card">
          <div class="item-stage">
            <button type="button" class="item-picker-btn" :aria-label="t('选择装备')" :title="t('选择装备')" @click="openPicker">
              <ToolItemIcon v-if="currentItem.hrid" :hrid="currentItem.hrid" :size="104" />
              <span v-else class="item-placeholder">{{ t("选择装备") }}</span>
              <span v-if="currentItem.hrid" class="item-picker-hint">{{ t("选择装备") }}</span>
            </button>
            <button
              v-if="currentItem.hrid"
              type="button"
              class="item-fav"
              :class="{ 'is-on': enhancerStore.hasAdvancedFavorite(currentItem.hrid) }"
              :title="enhancerStore.hasAdvancedFavorite(currentItem.hrid) ? t('取消收藏') : t('收藏')"
              :aria-label="enhancerStore.hasAdvancedFavorite(currentItem.hrid) ? t('取消收藏') : t('收藏')"
              @click="enhancerStore.hasAdvancedFavorite(currentItem.hrid) ? enhancerStore.removeAdvancedFavorite(currentItem.hrid) : enhancerStore.addAdvancedFavorite(currentItem.hrid)"
            >
              <svg width="19" height="19" viewBox="0 0 24 24" :fill="enhancerStore.hasAdvancedFavorite(currentItem.hrid) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
                <path d="M12 3.2l2.75 5.57 6.15.9-4.45 4.33 1.05 6.13L12 17.2l-5.5 2.93 1.05-6.13L3.1 9.67l6.15-.9L12 3.2z" />
              </svg>
            </button>
          </div>
        </section>

        <section class="tool-card params-card">
          <div class="tool-segment param-tabs" role="tablist">
            <button type="button" role="tab" :aria-selected="activeTab === '0'" :class="{ 'is-active': activeTab === '0' }" @click="setTab('0')">
              {{ t("工时费") }}
            </button>
            <button type="button" role="tab" :aria-selected="activeTab === '1'" :class="{ 'is-active': activeTab === '1' }" @click="setTab('1')">
              {{ t("成品售价") }}
            </button>
            <button type="button" role="tab" :aria-selected="activeTab === '2'" :class="{ 'is-active': activeTab === '2' }" @click="setTab('2')">
              {{ t("分解") }}
            </button>
          </div>

          <div v-if="activeTab === '0'" class="param-pane">
            <div class="param-row">
              <span class="param-label">{{ t("工时费/h") }}</span>
              <input
                class="tool-input is-num param-input"
                type="number"
                min="0"
                max="500000000"
                step="1"
                :value="enhancerStore.advancedConfig.hourlyRate ?? ''"
                :placeholder="defaultConfig.hourlyRate.toString()"
                @input="setConfigNumber('hourlyRate', $event, 0, 500000000)"
              >
            </div>
            <div class="param-row">
              <span class="param-label">{{ t("税率%") }}</span>
              <input
                class="tool-input is-num param-input"
                type="number"
                min="0"
                max="20"
                step="1"
                :value="enhancerStore.advancedConfig.taxRate ?? ''"
                :placeholder="defaultConfig.taxRate.toString()"
                disabled
              >
            </div>
          </div>

          <div v-else-if="activeTab === '1'" class="param-pane">
            <div class="param-row">
              <span class="param-label">{{ t("价格") }}</span>
              <input
                class="tool-input is-num param-input"
                type="number"
                min="0"
                step="1"
                :value="currentItem.productPrice ?? ''"
                :placeholder="Format.number(getPriceOf(currentItem.hrid ?? '', enhancerStore.advancedConfig.enhanceLevel ?? defaultConfig.enhanceLevel).bid)"
                @input="setProductPrice($event)"
              >
            </div>
            <div class="param-row">
              <span class="param-label">{{ t("溢价率%") }}</span>
              <input
                class="tool-input is-num param-input"
                type="number"
                min="0"
                max="20"
                step="1"
                :value="enhancerStore.advancedConfig.taxRate ?? ''"
                :placeholder="defaultConfig.taxRate.toString()"
                disabled
              >
            </div>
          </div>

          <div v-else class="param-pane decomp-pane">
            <div v-for="item in currentDecompose.ingredientList" :key="item.hrid" class="decomp-row">
              <div class="decomp-item">
                <ToolItemIcon :hrid="item.hrid" :size="28" />
                <span class="decomp-qty num">{{ Format.number(item.count * (item.rate || 1), 2) }}</span>
              </div>
              <input
                class="tool-input is-num is-sm decomp-input"
                type="number"
                step="1"
                :value="item.price ?? ''"
                :placeholder="Format.number(item.originPrice)"
                :disabled="item.hrid === COIN_HRID"
                @input="setPrice(item, $event)"
              >
            </div>

            <div class="divider" />

            <div v-for="item in currentDecompose.productList" :key="item.hrid" class="decomp-row">
              <div class="decomp-item">
                <ToolItemIcon :hrid="item.hrid" :size="28" />
                <span class="decomp-qty num">{{ Format.number(item.count * (item.rate || 1), 2) }}</span>
              </div>
              <input
                class="tool-input is-num is-sm decomp-input"
                type="number"
                step="1"
                :value="item.price ?? ''"
                :placeholder="Format.number(item.originPrice)"
                @input="setPrice(item, $event)"
              >
            </div>

            <div class="decomp-stats">
              <div class="param-row decomp-stat-row">
                <span class="param-label">{{ t("成功率") }}</span>
                <span class="tool-tag is-good decomp-tag">
                  {{ currentDecompose.successRate && Format.percent(currentDecompose.successRate) }}
                </span>
              </div>
              <div class="param-row decomp-stat-row">
                <span class="param-label">{{ t("分解税后收益") }}</span>
                <span class="tool-tag is-good decomp-tag">
                  {{ currentDecomposePrice && Format.money(currentDecomposePrice * 0.98) }}
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- 强化消耗 -->
      <section class="tool-card">
        <header class="tool-card-head">
          <h2 class="tool-card-title">
            {{ t("强化消耗") }}
          </h2>
        </header>

        <div class="cost-list">
          <div class="cost-head-row">
            <span>{{ t("物品") }}</span>
            <span>{{ t("数量") }}</span>
            <span class="is-right">{{ t("价格") }}</span>
          </div>
          <div v-for="row in enhancementCosts" :key="row.hrid" class="cost-row">
            <ToolItemIcon :hrid="row.hrid" :size="30" />
            <span class="cost-qty num">{{ Format.number(row.count, 2) }}</span>
            <input
              v-if="row.hrid !== COIN_HRID"
              class="tool-input is-num is-sm cost-input"
              type="number"
              step="1"
              :value="row.price ?? ''"
              :placeholder="Format.number(row.originPrice)"
              @input="setPrice(row, $event)"
            >
            <span v-else />
          </div>
        </div>

        <div class="divider" />

        <div class="protection-row">
          <div class="protection-icons">
            <button
              v-for="item in protectionList"
              :key="item.hrid"
              type="button"
              class="protect-chip"
              :class="{ 'is-active': currentItem.protection?.hrid === item.hrid }"
              :title="t(getItemDetailOf(item.hrid)?.name ?? item.hrid)"
              :aria-pressed="currentItem.protection?.hrid === item.hrid"
              @click="currentItem.protection = item"
            >
              <ToolItemIcon :hrid="item.hrid" :size="34" />
            </button>
          </div>
          <input
            class="tool-input is-num is-sm cost-input protection-price"
            type="number"
            step="1"
            :value="currentItem.protection?.price ?? ''"
            :placeholder="Format.number(currentItem.protection?.originPrice ?? 0)"
            @input="setPrice(currentItem.protection, $event)"
          >
        </div>

        <div class="divider" />

        <div class="target-row">
          <span class="param-label">{{ t("目标") }}:</span>
          <input
            class="tool-input is-num is-sm target-input"
            type="number"
            min="1"
            max="20"
            step="1"
            :value="enhancerStore.advancedConfig.enhanceLevel ?? ''"
            :placeholder="Format.number(defaultConfig.enhanceLevel)"
            @input="setConfigNumber('enhanceLevel', $event, 1, 20)"
          >
        </div>
      </section>
    </div>

    <!-- 结果表 -->
    <section class="tool-card is-flush results-card">
      <div class="tool-table-wrap is-inset">
        <table class="tool-table results-table">
          <thead>
            <tr>
              <th class="is-right">
                {{ t("Prot") }}
              </th>
              <th class="is-right">
                {{ t("次数") }}
              </th>
              <th class="is-right">
                {{ t("时间") }}
              </th>
              <th class="is-right">
                {{ t("经验 / h") }}
              </th>
              <th v-for="item in enhancementCosts" :key="item.hrid" class="is-center cost-head">
                <ToolItemIcon :width="20" :height="20" :hrid="item.hrid" />
              </th>
              <th class="is-right">
                {{ t("保护") }}
              </th>
              <th class="is-right">
                {{ t("材料损耗") }}
              </th>
              <th class="is-right">
                <span class="tool-th-inner">
                  {{ t("逃逸损耗") }}
                  <span class="help-dot" :title="t('#逃逸损耗提示')" :aria-label="t('#逃逸损耗提示')">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                      <path d="M12 9v4" />
                      <path d="M12 17h.01" />
                    </svg>
                  </span>
                </span>
              </th>
              <template v-if="activeTab !== '0'">
                <th class="is-right">
                  <span class="tool-th-inner">
                    {{ t("利润 / 件") }}
                    <span class="help-dot" :title="t('#超级强化利润/件提示')" :aria-label="t('#超级强化利润/件提示')">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                        <path d="M12 9v4" />
                        <path d="M12 17h.01" />
                      </svg>
                    </span>
                  </span>
                </th>
                <th class="is-right">
                  {{ t("工时费") }}
                </th>
                <th class="is-right">
                  {{ t("利润率") }}
                </th>
              </template>
              <th v-else class="is-right">
                <span class="tool-th-inner">
                  {{ t("指导价") }}
                  <span class="help-dot" :title="guidePriceTip" :aria-label="guidePriceTip">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                      <path d="M12 9v4" />
                      <path d="M12 17h.01" />
                    </svg>
                  </span>
                </span>
              </th>
              <th class="is-right">
                {{ t("成功率") }}
              </th>
              <th class="is-right">
                {{ t("期望耗时") }}
              </th>
              <th class="is-right">
                {{ t("逃逸等级") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in results" :key="row.protectLevel" :class="rowClass(row)">
              <td class="is-num is-right">
                {{ row.protectLevel }}
              </td>
              <td class="is-num is-right">
                {{ row.actionsFormatted }}
              </td>
              <td class="is-num is-right">
                {{ row.time }}
              </td>
              <td class="is-num is-right">
                {{ row.expPHFormat }}
              </td>
              <td v-for="item in enhancementCosts" :key="item.hrid" class="is-num is-right">
                {{ Format.money(item.count * row.actions) }}
              </td>
              <td class="is-num is-right">
                {{ row.protectsFormatted }}
              </td>
              <td class="is-num is-right">
                {{ row.matCostPH }}
              </td>
              <td class="is-num is-right">
                {{ row.fallingRatePH }}
              </td>
              <template v-if="activeTab !== '0'">
                <td class="is-num is-right">
                  {{ row.profitPPFormatted }}
                </td>
                <td class="is-num is-right">
                  {{ row.hourlyCostFormatted }}
                </td>
                <td class="is-num is-right">
                  {{ row.profitRateFormatted }}
                </td>
              </template>
              <td v-else class="is-num is-right">
                {{ row.totalCostFormatted }}
              </td>
              <td class="is-num is-right">
                {{ row.targetRateFormatted }}
              </td>
              <td class="is-num is-right">
                {{ row.successTime }}
              </td>
              <td class="is-num is-right">
                {{ row.realEscapeLevel }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <ToolModal :open="dialogVisible" :title="t('选择装备')" width="min(760px, 94vw)" @close="dialogVisible = false">
      <div class="picker">
        <input
          v-model="search"
          class="tool-input picker-search"
          type="search"
          :placeholder="t('搜索')"
        >

        <template v-if="enhancerStore.advancedFavorite.length && !search">
          <div class="picker-section-head">
            <span>{{ t("收藏") }}</span>
            <span class="picker-hint">({{ t("右键/长按取消收藏") }})</span>
          </div>
          <div class="picker-grid">
            <button
              v-for="hrid in enhancerStore.advancedFavorite"
              :key="hrid"
              type="button"
              class="picker-cell"
              @click="onSelect(getItemDetailOf(hrid))"
              @contextmenu.prevent="openMenu(hrid, $event)"
            >
              <ToolItemIcon :hrid="hrid" :size="40" />
              <span class="picker-star is-on">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">
                  <path d="M12 3.2l2.75 5.57 6.15.9-4.45 4.33 1.05 6.13L12 17.2l-5.5 2.93 1.05-6.13L3.1 9.67l6.15-.9L12 3.2z" />
                </svg>
              </span>
            </button>
          </div>
          <div class="divider" />
        </template>

        <div class="picker-grid">
          <button
            v-for="item in equipmentList"
            :key="item.hrid"
            type="button"
            class="picker-cell"
            @click="onSelect(item)"
            @contextmenu.prevent="openMenu(item.hrid, $event)"
          >
            <ToolItemIcon :hrid="item.hrid" :size="40" />
            <span v-if="enhancerStore.hasAdvancedFavorite(item.hrid)" class="picker-star is-on">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">
                <path d="M12 3.2l2.75 5.57 6.15.9-4.45 4.33 1.05 6.13L12 17.2l-5.5 2.93 1.05-6.13L3.1 9.67l6.15-.9L12 3.2z" />
              </svg>
            </span>
          </button>
        </div>
      </div>
    </ToolModal>
  </div>
</template>

<style scoped>
.game-config {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.enhancest-grid {
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 6fr) minmax(0, 8fr);
  gap: clamp(14px, 1.6vw, 20px);
  align-items: start;
}

.middle-stack {
  gap: 14px;
}

.num {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.divider {
  height: 1px;
  margin: 12px 0;
  background: var(--line);
}

/* --------------------------------- 装备成本字段 --------------------------------- */

.field-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 142px);
  gap: 10px;
  align-items: center;
  min-height: 42px;
}

.field-label {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  color: var(--text-2);
  font-size: 12.5px;
}

.field-label-icon {
  min-height: 34px;
}

.field-label-tip .help-dot {
  flex: none;
}

.field-input {
  width: 100%;
  text-align: right;
}

/* --------------------------------- 当前装备 --------------------------------- */

.item-card {
  padding: 18px;
}

.item-stage {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  min-height: 196px;
}

.item-picker-btn {
  position: relative;
  display: grid;
  place-items: center;
  width: 168px;
  height: 168px;
  border: 1px dashed var(--line-strong);
  border-radius: 22px;
  background: radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--brass) 10%, transparent), color-mix(in srgb, var(--bg) 55%, transparent) 70%);
  color: var(--text-2);
  transition: border-color 0.22s var(--ease), background 0.22s var(--ease), transform 0.22s var(--ease);
}

.item-picker-btn:hover {
  border-color: color-mix(in srgb, var(--brass) 58%, transparent);
  transform: translateY(-1px);
}

.item-picker-btn :deep(.tool-item-svg) {
  filter: drop-shadow(0 14px 24px color-mix(in srgb, var(--bg) 85%, transparent));
}

.item-placeholder {
  font-family: var(--font-display);
  font-size: 15px;
  color: var(--text-2);
}

.item-picker-hint {
  position: absolute;
  right: 0;
  bottom: -26px;
  left: 0;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--text-3);
  opacity: 0;
  transition: opacity 0.2s var(--ease);
}

.item-picker-btn:hover .item-picker-hint {
  opacity: 1;
}

.item-fav {
  position: absolute;
  top: 4px;
  right: 4px;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid transparent;
  border-radius: 10px;
  color: var(--text-3);
  transition: color 0.2s var(--ease), border-color 0.2s var(--ease), background 0.2s var(--ease);
}

.item-fav:hover {
  border-color: var(--line);
  background: var(--panel-2);
  color: var(--text);
}

.item-fav.is-on {
  color: var(--brass);
}

/* --------------------------------- 参数 --------------------------------- */

.param-tabs {
  display: flex;
  width: 100%;
  margin-bottom: 14px;
}

.param-tabs button {
  flex: 1 1 0;
}

.param-pane {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.param-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
}

.param-label {
  color: var(--text-2);
  font-size: 12.5px;
}

.param-input {
  width: 130px;
  flex: none;
  text-align: right;
}

.param-input:disabled,
.decomp-input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.decomp-pane {
  gap: 2px;
}

.decomp-row {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  min-height: 38px;
}

.decomp-item {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.decomp-qty {
  color: var(--text-2);
  font-size: 12.5px;
  white-space: nowrap;
}

.decomp-input {
  width: 100px;
  flex: none;
  text-align: right;
}

.decomp-stats {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 6px;
}

.decomp-stat-row {
  min-height: 38px;
}

.decomp-tag {
  justify-content: center;
  width: 100px;
}

/* --------------------------------- 强化消耗列表 --------------------------------- */

.cost-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cost-head-row,
.cost-row {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) minmax(0, 130px);
  gap: 10px;
  align-items: center;
}

.cost-head-row {
  min-height: 26px;
  color: var(--text-3);
  font-size: 11px;
  letter-spacing: 0.06em;
}

.cost-head-row .is-right {
  text-align: right;
}

.cost-row {
  min-height: 38px;
}

.cost-qty {
  overflow: hidden;
  color: var(--text-2);
  font-size: 12.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cost-input {
  width: 100%;
  text-align: right;
}

/* --------------------------------- 保护与目标 --------------------------------- */

.protection-row {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.protection-icons {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.protect-chip {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--panel);
  transition: border-color 0.18s var(--ease), background 0.18s var(--ease), box-shadow 0.18s var(--ease);
}

.protect-chip:hover {
  border-color: var(--line-strong);
}

.protect-chip.is-active {
  border-color: color-mix(in srgb, var(--brass) 62%, transparent);
  background: color-mix(in srgb, var(--brass) 16%, transparent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--brass) 26%, transparent);
}

.protection-price {
  align-self: flex-end;
  width: 140px;
}

.target-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.target-input {
  width: 130px;
  flex: none;
  text-align: right;
}

/* --------------------------------- 结果表 --------------------------------- */

.results-card {
  min-width: 0;
}

.results-table {
  min-width: 1280px;
}

.results-table th {
  vertical-align: middle;
}

.results-table .cost-head {
  padding-top: 7px;
  padding-bottom: 7px;
  line-height: 1;
}

.results-table tbody tr.is-row-best {
  background: color-mix(in srgb, var(--up) 17%, transparent);
}

.results-table tbody tr.is-row-sub {
  background: color-mix(in srgb, var(--ask) 15%, transparent);
}

.results-table tbody tr.is-row-best:hover {
  background: color-mix(in srgb, var(--up) 24%, transparent);
}

.results-table tbody tr.is-row-sub:hover {
  background: color-mix(in srgb, var(--ask) 22%, transparent);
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

/* --------------------------------- 右键菜单 --------------------------------- */

.contextmenu {
  position: fixed;
  z-index: 3000;
  min-width: 100px;
  margin: 0;
  padding: 5px 0;
  border: 1px solid var(--line-strong);
  border-radius: 9px;
  background: var(--bg-soft);
  box-shadow: 0 18px 40px color-mix(in srgb, var(--bg) 90%, transparent);
  list-style: none;
  font-size: 12px;
  color: var(--text-2);
}

.contextmenu li {
  margin: 0;
  padding: 7px 16px;
  cursor: pointer;
  transition: color 0.16s var(--ease), background 0.16s var(--ease);
}

.contextmenu li:hover {
  background: color-mix(in srgb, var(--brass) 16%, transparent);
  color: var(--brass);
}

/* --------------------------------- 装备选择弹窗 --------------------------------- */

.picker {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.picker-search {
  width: 100%;
}

.picker-section-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  color: var(--text-2);
  font-size: 12.5px;
}

.picker-hint {
  color: var(--text-3);
  font-size: 11.5px;
}

.picker-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.picker-cell {
  position: relative;
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--panel);
  transition: border-color 0.18s var(--ease), background 0.18s var(--ease), transform 0.18s var(--ease);
}

.picker-cell:hover {
  border-color: color-mix(in srgb, var(--brass) 55%, transparent);
  background: var(--panel-2);
  transform: translateY(-1px);
}

.picker-star {
  position: absolute;
  right: 3px;
  bottom: 3px;
  display: grid;
  place-items: center;
  line-height: 0;
  color: var(--text-3);
}

.picker-star.is-on {
  color: var(--brass);
}

/* --------------------------------- 适配 --------------------------------- */

@media (max-width: 1120px) {
  .enhancest-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .middle-stack {
    grid-column: 1 / -1;
    grid-row: 1;
    flex-direction: row;
    align-items: stretch;
  }

  .middle-stack > * {
    flex: 1 1 0;
    min-width: 0;
  }
}

@media (max-width: 720px) {
  .enhancest-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .middle-stack {
    flex-direction: column;
  }

  .item-stage {
    min-height: 168px;
  }

  .item-picker-btn {
    width: 140px;
    height: 140px;
  }

  .param-input,
  .target-input,
  .protection-price {
    width: 120px;
  }

  .picker-cell {
    width: 48px;
    height: 48px;
  }
}
</style>

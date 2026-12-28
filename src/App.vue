<script setup lang="ts">
import type { CatalogItem } from "@/lib/catalog"
import type { PickerItem } from "@/components/ItemPicker.vue"
import type { HistoryPoint, ValuePoint } from "@/lib/history"
import ItemPicker from "@/components/ItemPicker.vue"
import AboutDialog from "@/components/AboutDialog.vue"
import NoticeDialog from "@/components/NoticeDialog.vue"
import BrandMark from "@/components/BrandMark.vue"
import BrandWordmark from "@/components/BrandWordmark.vue"
import ItemSprite from "@/components/ItemSprite.vue"
import MenuPopover from "@/components/MenuPopover.vue"
import PriceChart from "@/components/PriceChart.vue"
import XmasScene from "@/components/XmasScene.vue"
import { currentLang, setLang, useTrans } from "@/locales"
import { fetchMarket, loadCatalog, readMarketCache } from "@/lib/catalog"
import { formatChange, formatClock, formatMoney } from "@/lib/format"
import { getItemHistory, getItemValues, isHistoryEnabled } from "@/lib/history"
import { readJSON, writeJSON } from "@/lib/storage"
import { setTheme, themeMode } from "@/lib/theme"
import { analyzePriceSeries } from "@/lib/spike"
import ToolDrawer from "@/tools/components/ToolDrawer.vue"
import ToolWipNotice from "@/tools/components/ToolWipNotice.vue"
import ToastHost from "@/tools/components/ToastHost.vue"
import { dataReady, dataStatus, retryDataSync } from "@/tools/boot"
import { TOOL_PAGE_COMPONENTS } from "@/tools/pages"
import { isTrendRoute, navigateTool, toolRoute } from "@/tools/router"

type ChartState = "loading" | "ready" | "empty" | "error"

const t = useTrans()

/** 当前语言，与 vue-i18n 共享同一个 ref */
const locale = currentLang

const historyEnabled = isHistoryEnabled()

/* ---------------------------------- 语言 ---------------------------------- */

const LANG_OPTIONS = [
  { value: "en", label: "English" },
  { value: "zhCn", label: "简体中文" },
  { value: "zhTw", label: "繁體中文" },
  { value: "ja", label: "日本語" },
  { value: "ko", label: "한국어" },
  { value: "fr", label: "Français" },
  { value: "es", label: "Español" },
  { value: "pt", label: "Português" },
  { value: "ru", label: "Русский" }
] as const

const localeTag = computed(() => ({
  en: "en",
  zhCn: "zh-CN",
  zhTw: "zh-TW",
  ja: "ja",
  ko: "ko",
  fr: "fr",
  es: "es",
  pt: "pt",
  ru: "ru"
}[locale.value] ?? "en"))

function changeLang(value: string) {
  if (value === locale.value) {
    return
  }
  setLang(value)
}

/* ---------------------------------- 主题 ---------------------------------- */

const THEME_OPTIONS = [
  { value: "light", label: "浅色" },
  { value: "dark", label: "深色" },
  { value: "system", label: "跟随系统" }
] as const

/* ---------------------------------- 时区 ---------------------------------- */

const TIME_ZONES = [
  { value: "Pacific/Auckland", label: "UTC+12 · Auckland" },
  { value: "Australia/Sydney", label: "UTC+10 · Sydney" },
  { value: "Asia/Seoul", label: "UTC+9 · Seoul" },
  { value: "Asia/Tokyo", label: "UTC+9 · Tokyo" },
  { value: "Asia/Shanghai", label: "UTC+8 · Beijing" },
  { value: "Asia/Taipei", label: "UTC+8 · Taipei" },
  { value: "Asia/Kolkata", label: "UTC+5:30 · India" },
  { value: "Europe/Moscow", label: "UTC+3 · Moscow" },
  { value: "Europe/Berlin", label: "UTC+1 · Berlin" },
  { value: "Europe/Paris", label: "UTC+1 · Paris" },
  { value: "Europe/Madrid", label: "UTC+1 · Madrid" },
  { value: "Europe/London", label: "UTC+0 · London" },
  { value: "America/Sao_Paulo", label: "UTC-3 · São Paulo" },
  { value: "America/New_York", label: "UTC-5 · New York" },
  { value: "America/Los_Angeles", label: "UTC-8 · Los Angeles" }
]

const detectedTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

/** 语言 → 默认时区与货币符号，英文无法判断地区时沿用浏览器时区 */
const LANG_REGION: Record<string, { timeZone: string, currency: string }> = {
  zhCn: { timeZone: "Asia/Shanghai", currency: "¥" },
  zhTw: { timeZone: "Asia/Taipei", currency: "NT$" },
  ja: { timeZone: "Asia/Tokyo", currency: "¥" },
  ko: { timeZone: "Asia/Seoul", currency: "₩" },
  fr: { timeZone: "Europe/Paris", currency: "€" },
  es: { timeZone: "Europe/Madrid", currency: "€" },
  pt: { timeZone: "America/Sao_Paulo", currency: "R$" },
  ru: { timeZone: "Europe/Moscow", currency: "₽" },
  en: { timeZone: detectedTimeZone, currency: "$" }
}

/** 每个语言分别记住自己选过的时区，切换语言后回到该语言的默认地区 */
const zoneStore = ref<Record<string, string>>(readJSON("xiangr-trend:zones", {}))

const timeZone = ref(zoneStore.value[locale.value] ?? LANG_REGION[locale.value]?.timeZone ?? detectedTimeZone)

watch(timeZone, (value) => {
  zoneStore.value = { ...zoneStore.value, [locale.value]: value }
  writeJSON("xiangr-trend:zones", zoneStore.value)
})

watch(locale, (value) => {
  timeZone.value = zoneStore.value[value] ?? LANG_REGION[value]?.timeZone ?? detectedTimeZone
})

const timeZoneOptions = computed(() => {
  const list = [...TIME_ZONES]
  if (!list.some(item => item.value === detectedTimeZone)) {
    list.unshift({ value: detectedTimeZone, label: detectedTimeZone })
  }
  return list
})

const timeZoneLabel = computed(() =>
  timeZoneOptions.value.find(item => item.value === timeZone.value)?.label ?? timeZone.value
)

/** 货币符号跟随界面语言 */
const currency = computed(() => LANG_REGION[locale.value]?.currency ?? "$")

/* --------------------------------- 数据状态 -------------------------------- */

const catalog = ref<Map<string, CatalogItem>>(new Map())
const marketHrids = ref<string[]>([])

const prefs = readJSON("xiangr-trend:prefs", { item: "", level: "0", days: 7, showValue: true, showAsk: true, showBid: true })

const hrid = ref(prefs.item || "")
const level = ref(prefs.level || "0")
const days = ref(prefs.days === 30 ? 30 : 7)

const points = ref<HistoryPoint[]>([])
const valuePoints = ref<ValuePoint[]>([])
const showValue = ref(prefs.showValue !== false)
const showAsk = ref(prefs.showAsk !== false)
const showBid = ref(prefs.showBid !== false)
const aboutOpen = ref(false)

/* 图表全屏：铺满视口，Esc 或按钮退出；带进出场过渡 */
const expanded = ref(false)
const expandPhase = ref<"idle" | "opening" | "closing">("idle")
const expandedOnce = ref(false)
const panelEl = ref<HTMLElement>()
let expandTimer: number | undefined

/** 记录展开前卡片在视口中的位置，让全屏从卡片原位“长”出来 */
function measureFlip() {
  const el = panelEl.value
  if (!el) {
    return
  }
  const rect = el.getBoundingClientRect()
  const vw = window.innerWidth || 1
  const vh = window.innerHeight || 1
  el.style.setProperty("--flip-x", `${Math.round(rect.left + rect.width / 2 - vw / 2)}px`)
  el.style.setProperty("--flip-y", `${Math.round(rect.top + rect.height / 2 - vh / 2)}px`)
  el.style.setProperty("--flip-sx", (rect.width / vw).toFixed(4))
  el.style.setProperty("--flip-sy", (rect.height / vh).toFixed(4))
}

function setExpanded(value: boolean) {
  window.clearTimeout(expandTimer)
  if (value) {
    measureFlip()
    expanded.value = true
    expandedOnce.value = true
    expandPhase.value = "opening"
    document.body.style.overflow = "hidden"
    expandTimer = window.setTimeout(() => {
      expandPhase.value = "idle"
    }, 460)
    return
  }
  if (!expanded.value) {
    return
  }
  expandPhase.value = "closing"
  expandTimer = window.setTimeout(() => {
    expanded.value = false
    expandPhase.value = "idle"
    document.body.style.overflow = ""
  }, 300)
}

/* 公告：每次打开都显示；可选择 7 天内不再显示，公告内容更新（版本号变化）后无视该期限 */
const NOTICE_KEY = "xiangr-trend:notice-snooze"
const NOTICE_VERSION = "feedback-2026-12-v4"
const NOTICE_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000
const noticeOpen = ref(false)
/** 圣诞树动画：由顶栏「圣诞」按钮触发，播完自动收起 */
const xmasOpen = ref(false)
/** 顶栏入口使用的彩色圣诞树图标 */
const XMAS_ICON_SRC = `${import.meta.env.BASE_URL}xmas/tree-icon.svg`

function shouldShowNotice() {
  const record = readJSON<{ version?: string, until?: number }>(NOTICE_KEY, {})
  if (record.version !== NOTICE_VERSION) {
    return true
  }
  return !(typeof record.until === "number" && Date.now() < record.until)
}

function dismissNotice() {
  noticeOpen.value = false
}

function snoozeNotice() {
  writeJSON(NOTICE_KEY, { version: NOTICE_VERSION, until: Date.now() + NOTICE_SNOOZE_MS })
  noticeOpen.value = false
}
const chartState = ref<ChartState>(historyEnabled ? "loading" : "empty")
const pickerOpen = ref(false)

const placeholderText = computed(() => {
  if (!historyEnabled) {
    return t("尚未配置历史数据源")
  }
  return chartState.value === "error" ? t("历史数据加载失败") : t("暂无该物品的历史数据")
})

watch([hrid, level, days, showValue, showAsk, showBid], () => {
  writeJSON("xiangr-trend:prefs", {
    item: hrid.value,
    level: level.value,
    days: days.value,
    showValue: showValue.value,
    showAsk: showAsk.value,
    showBid: showBid.value
  })
})

/* --------------------------------- 物品列表 -------------------------------- */

function prettyHrid(value: string) {
  const slug = value.split("/").filter(Boolean).pop() || value
  const text = slug.replace(/_/g, " ")
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const pickerItems = computed<PickerItem[]>(() => {
  const map = catalog.value
  // 本地游戏数据里的可交易物品 + 行情里的物品取并集，避免任何一边缺失导致列表不全
  const hrids = [...new Set([...map.keys(), ...marketHrids.value])]
  const collator = new Intl.Collator(localeTag.value)
  return hrids
    .map((key) => {
      const item = map.get(key)
      return {
        hrid: key,
        label: item ? t(item.name) : prettyHrid(key),
        itemLevel: item?.itemLevel ?? 0,
        known: Boolean(item)
      }
    })
    .sort((a, b) => (a.known === b.known ? collator.compare(a.label, b.label) : a.known ? -1 : 1))
})

const currentItem = computed(() => catalog.value.get(hrid.value))

const itemName = computed(() => {
  const item = currentItem.value
  return item ? t(item.name) : (hrid.value ? prettyHrid(hrid.value) : t("选择物品"))
})

/* --------------------------------- 走势数据 -------------------------------- */

const levelOptions = computed(() => {
  const set = new Set<string>()
  points.value.forEach(point => Object.keys(point.levels).forEach(key => set.add(key)))
  return [...set].sort((a, b) => Number(a) - Number(b))
})

const chartPoints = computed(() =>
  points.value
    .map((point) => {
      const price = point.levels[level.value]
      return { t: point.t, ask: price?.[0] ?? -1, bid: price?.[1] ?? -1 }
    })
    .filter(point => point.ask > 0 || point.bid > 0)
)

/** 官方参考市值：只取当前选中等级，供图表画第三条曲线 */
const valueSeries = computed(() => {
  const index = Number(level.value)
  return valuePoints.value
    .map((point) => {
      const value = point.values[index]
      return { t: point.t, value: typeof value === "number" ? value : 0 }
    })
    .filter(point => point.value > 0)
})

/** 摘要与图表共用同一套异常报价修正，避免最新点被人为抬价时顶部显示天文数字 */
const askSamples = computed(() => analyzePriceSeries(chartPoints.value, "ask"))
const bidSamples = computed(() => analyzePriceSeries(chartPoints.value, "bid"))

const summary = computed(() => {
  const asks = askSamples.value.map(sample => sample.value).filter(value => value > 0)
  const bids = bidSamples.value.map(sample => sample.value).filter(value => value > 0)
  const latestAsk = asks.at(-1)
  const latestBid = bids.at(-1)
  const firstAsk = asks[0]
  return {
    ask: latestAsk,
    bid: latestBid,
    high: asks.length ? Math.max(...asks) : undefined,
    low: asks.length ? Math.min(...asks) : undefined,
    change: firstAsk && latestAsk ? (latestAsk - firstAsk) / firstAsk : undefined,
    spread: latestAsk && latestBid ? latestAsk - latestBid : undefined,
    count: chartPoints.value.length,
    updatedAt: chartPoints.value.at(-1)?.t
  }
})

const changeTone = computed(() => {
  if (summary.value.change === undefined) {
    return ""
  }
  return summary.value.change >= 0 ? "is-up" : "is-down"
})

const updatedLabel = computed(() =>
  summary.value.updatedAt ? formatClock(summary.value.updatedAt, timeZone.value) : ""
)

let requestId = 0

async function loadHistory() {
  if (!hrid.value || !historyEnabled) {
    return
  }
  const current = ++requestId
  chartState.value = "loading"
  try {
    const [result, values] = await Promise.all([
      getItemHistory(hrid.value, days.value),
      getItemValues(hrid.value, days.value).catch(() => [] as ValuePoint[])
    ])
    if (current !== requestId) {
      return
    }
    points.value = result.points
    valuePoints.value = values
    const options = levelOptions.value
    if (!options.includes(level.value)) {
      level.value = options.includes("0") ? "0" : (options[0] ?? "0")
    }
    chartState.value = chartPoints.value.length > 1 ? "ready" : "empty"
  } catch (error) {
    if (current !== requestId) {
      return
    }
    console.error(error)
    points.value = []
    valuePoints.value = []
    chartState.value = "error"
  }
}

watch(hrid, () => {
  points.value = []
  loadHistory()
})

watch(days, () => {
  points.value = []
  loadHistory()
})

/* --------------------------------- 地址同步 -------------------------------- */

function slugOf(value: string) {
  return value.split("/").filter(Boolean).pop() ?? value
}

function findHrid(keyword: string) {
  const list = pickerItems.value
  const byHrid = list.find(item => item.hrid === keyword)
  if (byHrid) {
    return byHrid.hrid
  }
  return list.find(item => slugOf(item.hrid) === keyword)?.hrid ?? ""
}

function syncAddress() {
  const params = new URLSearchParams()
  if (hrid.value) {
    params.set("item", slugOf(hrid.value))
  }
  if (level.value !== "0") {
    params.set("level", level.value)
  }
  if (days.value !== 7) {
    params.set("days", String(days.value))
  }
  const search = params.toString()
  history.replaceState(null, "", search ? `?${search}` : location.pathname)
}

watch([hrid, level, days], syncAddress)

/* ---------------------------------- 启动 ---------------------------------- */

const booting = ref(true)

onMounted(async () => {
  const cached = readMarketCache()
  if (cached) {
    marketHrids.value = cached.hrids
  }

  try {
    catalog.value = await loadCatalog()
  } catch (error) {
    console.error(error)
    booting.value = false
    chartState.value = "error"
    return
  }

  const params = new URLSearchParams(location.search)
  const paramItem = params.get("item") ?? ""
  const paramLevel = params.get("level")
  const paramDays = Number(params.get("days"))
  if (paramLevel && /^\d+$/.test(paramLevel)) {
    level.value = paramLevel
  }
  if (paramDays === 7 || paramDays === 30) {
    days.value = paramDays
  }

  const initial = (paramItem && findHrid(paramItem)) || hrid.value || pickerItems.value[0]?.hrid || ""
  if (initial) {
    if (initial === hrid.value) {
      loadHistory()
    } else {
      hrid.value = initial
    }
  } else {
    chartState.value = "empty"
  }
  booting.value = false

  fetchMarket()
    .then((snapshot) => {
      marketHrids.value = snapshot.hrids
    })
    .catch((error) => {
      console.warn("market snapshot unavailable", error)
    })
})

/* ---------------------------------- 交互 ---------------------------------- */

function openPicker() {
  pickerOpen.value = true
}

function onSelect(value: string) {
  pickerOpen.value = false
  if (value !== hrid.value) {
    hrid.value = value
  }
}

function onGlobalKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault()
    openPicker()
  } else if (event.key === "/" && !typing && !pickerOpen.value) {
    event.preventDefault()
    openPicker()
  } else if (event.key === "Escape" && pickerOpen.value) {
    pickerOpen.value = false
  } else if (event.key === "Escape" && expanded.value) {
    setExpanded(false)
  }
}

onMounted(() => {
  document.addEventListener("keydown", onGlobalKeydown)
  if (shouldShowNotice()) {
    noticeOpen.value = true
  }
})

onBeforeUnmount(() => {
  document.removeEventListener("keydown", onGlobalKeydown)
})

watch(locale, () => {
  document.documentElement.lang = localeTag.value
}, { immediate: true })

const stats = computed(() => [
  { label: t("区间最高"), value: formatMoney(currency.value, summary.value.high) },
  { label: t("区间最低"), value: formatMoney(currency.value, summary.value.low) },
  { label: t("价差"), value: formatMoney(currency.value, summary.value.spread) },
  { label: t("数据点"), value: String(summary.value.count) }
])

const rangeThumb = computed(() => ({ transform: days.value === 7 ? "translateX(0)" : "translateX(100%)" }))

/* --------------------------------- 工具路由与抽屉 --------------------------------- */

const drawerOpen = ref(false)
const isTrend = computed(() => isTrendRoute(toolRoute.value))
const activeToolPage = computed(() => TOOL_PAGE_COMPONENTS[toolRoute.value])

/** 仍在开发中的工具页：渲染内容后盖一层不可关闭的提示弹窗（当前所有页面均已可用，置空即可恢复原行为） */
const WIP_ROUTES = new Set<string>([])
const wipRoute = computed(() => WIP_ROUTES.has(toolRoute.value))

watch(toolRoute, (route) => {
  if (route !== "trend") {
    pickerOpen.value = false
    if (expanded.value) {
      setExpanded(false)
    }
  }
})

watch(isTrend, (trend) => {
  if (trend) {
    drawerOpen.value = false
  }
})
</script>

<template>
  <div class="shell">
    <div class="atmosphere" aria-hidden="true">
      <div class="glow glow-a" />
      <div class="glow glow-b" />
      <div class="mesh" />
      <div class="grain" />
    </div>

    <header class="topbar">
      <div class="wordmark">
        <BrandMark :size="24" />
        <BrandWordmark class="wordmark-name" :height="14" />
      </div>

      <div class="topbar-actions">
        <button
          type="button"
          class="tool-menu-trigger xmas-trigger"
          :aria-label="t('圣诞祝福')"
          :title="t('圣诞祝福')"
          @click="xmasOpen = true"
        >
          <img class="xmas-trigger-icon" :src="XMAS_ICON_SRC" alt="" aria-hidden="true" />
        </button>

        <button
          type="button"
          class="tool-menu-trigger"
          :class="{ 'is-open': drawerOpen }"
          :aria-label="t('工具')"
          :title="t('工具')"
          @click="drawerOpen = true"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>

        <button v-if="isTrend" type="button" class="search-trigger" :aria-label="t('搜索物品')" @click="openPicker">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.6-3.6" stroke-linecap="round" />
          </svg>
          <span class="search-trigger-label">{{ t("搜索物品") }}</span>
          <kbd class="search-trigger-key">⌘K</kbd>
        </button>

        <MenuPopover :width="188" :label="t('语言')">
          <template #trigger>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3Z" />
            </svg>
          </template>
          <template #default="{ close }">
            <ul class="menu-list">
              <li v-for="option in LANG_OPTIONS" :key="option.value">
                <button
                  type="button"
                  class="menu-item"
                  :class="{ 'is-active': option.value === locale }"
                  @click="changeLang(option.value); close()"
                >
                  <span>{{ option.label }}</span>
                  <svg v-if="option.value === locale" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <path d="m4 12.5 5 5L20 6.5" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
              </li>
            </ul>
          </template>
        </MenuPopover>

        <MenuPopover :width="286" :label="t('设置')">
          <template #trigger>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke-linecap="round" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
            </svg>
          </template>
          <template #default="{ close }">
            <div class="settings">
              <p class="micro settings-title">
                {{ t("主题") }}
              </p>
              <div class="theme-seg" role="group" :aria-label="t('主题')">
                <button
                  v-for="option in THEME_OPTIONS"
                  :key="option.value"
                  type="button"
                  class="theme-opt"
                  :class="{ 'is-active': themeMode === option.value }"
                  @click="setTheme(option.value)"
                >
                  <svg v-if="option.value === 'light'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
                    <circle cx="12" cy="12" r="4.2" />
                    <path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" stroke-linecap="round" />
                  </svg>
                  <svg v-else-if="option.value === 'dark'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
                    <path d="M20 14.2A8.2 8.2 0 1 1 9.8 4a6.6 6.6 0 0 0 10.2 10.2Z" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                  <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
                    <rect x="3" y="4.5" width="18" height="12" rx="2" />
                    <path d="M9 20h6M12 16.5V20" stroke-linecap="round" />
                  </svg>
                  <span>{{ t(option.label) }}</span>
                </button>
              </div>

              <p class="micro settings-title">
                {{ t("时区") }}
              </p>
              <ul class="menu-list settings-zones">
                <li v-for="option in timeZoneOptions" :key="option.value">
                  <button
                    type="button"
                    class="menu-item"
                    :class="{ 'is-active': option.value === timeZone }"
                    @click="timeZone = option.value; close()"
                  >
                    <span>{{ option.label }}</span>
                    <svg v-if="option.value === timeZone" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                      <path d="m4 12.5 5 5L20 6.5" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                  </button>
                </li>
              </ul>
            </div>
          </template>
        </MenuPopover>

        <button type="button" class="about-trigger" :aria-label="t('关于')" @click="aboutOpen = true">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5.5" stroke-linecap="round" />
            <circle cx="12" cy="7.7" r="1.05" fill="currentColor" stroke="none" />
          </svg>
        </button>
      </div>
    </header>

    <main v-if="isTrend" class="stage">
      <aside class="identity">
        <button type="button" class="item-card" @click="openPicker">
          <span class="item-halo" aria-hidden="true" />
          <ItemSprite v-if="hrid" :hrid="hrid" :size="54" class="item-icon" />
          <span class="item-copy">
            <span class="micro">
              {{ t("物品") }}<template v-if="currentItem && currentItem.itemLevel"> · Lv {{ currentItem.itemLevel }}</template>
            </span>
            <span class="item-name">{{ itemName }}</span>
          </span>
          <svg class="item-caret" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>

        <div v-if="levelOptions.length > 1" class="levels">
          <p class="micro">
            {{ t("等级") }}
          </p>
          <div class="level-row">
            <button
              v-for="option in levelOptions"
              :key="option"
              type="button"
              class="level-chip num"
              :class="{ 'is-active': option === level }"
              @click="level = option"
            >
              +{{ option }}
            </button>
          </div>
        </div>

        <div class="ledger">
          <div class="ledger-row">
            <span class="ledger-label">
              <i class="swatch swatch-ask" />{{ t("左价") }}
            </span>
            <span class="ledger-value num">{{ formatMoney(currency, summary.ask) }}</span>
          </div>
          <div class="ledger-row">
            <span class="ledger-label">
              <i class="swatch swatch-bid" />{{ t("右价") }}
            </span>
            <span class="ledger-value num">{{ formatMoney(currency, summary.bid) }}</span>
          </div>
          <div class="ledger-row">
            <span class="ledger-label">{{ t("区间变化") }}</span>
            <span class="ledger-value num" :class="changeTone">{{ formatChange(summary.change) }}</span>
          </div>
        </div>
      </aside>

      <section
        ref="panelEl"
        class="panel"
        :class="{
          'is-full': expanded,
          'is-opening': expandPhase === 'opening',
          'is-closing': expandPhase === 'closing',
          'no-rise': expandedOnce
        }"
      >
        <header class="panel-head">
          <div class="panel-meta">
            <button
              type="button"
              class="legend legend-toggle"
              :class="{ 'is-off': !showAsk }"
              :aria-pressed="showAsk"
              @click="showAsk = !showAsk"
            >
              <i class="swatch swatch-ask" />{{ t("左价") }}
            </button>
            <button
              type="button"
              class="legend legend-toggle"
              :class="{ 'is-off': !showBid }"
              :aria-pressed="showBid"
              @click="showBid = !showBid"
            >
              <i class="swatch swatch-bid" />{{ t("右价") }}
            </button>
            <button
              v-if="valueSeries.length > 0"
              type="button"
              class="legend legend-toggle legend-toggle-value"
              :class="{ 'is-off': !showValue }"
              :aria-pressed="showValue"
              @click="showValue = !showValue"
            >
              <i class="swatch swatch-value" />{{ t("参考值") }}
            </button>
            <span class="meta-rule" aria-hidden="true" />
            <span class="micro">{{ timeZoneLabel }}</span>
            <span class="micro">{{ currency }}</span>
          </div>
          <div class="panel-actions">
            <div class="range" role="tablist">
              <span class="range-thumb" :style="rangeThumb" aria-hidden="true" />
              <button
                v-for="option in [7, 30]"
                :key="option"
                type="button"
                class="range-btn"
                :class="{ 'is-active': days === option }"
                @click="days = option"
              >
                {{ t(option === 7 ? "近 7 天" : "近 30 天") }}
              </button>
            </div>

            <button
              type="button"
              class="full-btn"
              :class="{ 'is-on': expanded }"
              :aria-label="expanded ? t('退出全屏') : t('全屏')"
              :title="expanded ? t('退出全屏') : t('全屏')"
              @click="setExpanded(!expanded)"
            >
              <svg v-if="!expanded" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M4 9V4h5M20 15v5h-5M15 4h5v5M9 20H4v-5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M9 4v5H4M15 20v-5h5M20 9h-5V4M4 15h5v5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
        </header>

        <div class="chart-holder">
          <PriceChart
            v-if="chartState === 'ready'"
            :points="chartPoints"
            :values="showValue ? valueSeries : []"
            :show-ask="showAsk"
            :show-bid="showBid"
            :ask-label="t('左价')"
            :bid-label="t('右价')"
            :value-label="t('参考值')"
            :time-zone="timeZone"
            :currency="currency"
            :hour-unit="t('时')"
          />

          <div v-else-if="chartState === 'loading' || booting" class="skeleton" aria-hidden="true">
            <span class="skeleton-line skeleton-line-a" />
            <span class="skeleton-line skeleton-line-b" />
            <span class="skeleton-line skeleton-line-c" />
          </div>

          <div v-else class="placeholder">
            <span class="placeholder-ring" aria-hidden="true" />
            <p class="micro">
              {{ placeholderText }}
            </p>
            <button v-if="chartState === 'error'" type="button" class="placeholder-action" @click="loadHistory">
              {{ t("重试") }}
            </button>
          </div>
        </div>

        <footer class="stats">
          <div v-for="stat in stats" :key="stat.label" class="stat">
            <p class="micro">
              {{ stat.label }}
            </p>
            <p class="stat-value num">
              {{ stat.value }}
            </p>
          </div>
          <div v-if="updatedLabel" class="stat stat-updated">
            <p class="micro">
              {{ t("数据更新于：{0}", [updatedLabel]) }}
            </p>
          </div>
        </footer>
      </section>
    </main>

    <main v-else class="tool-stage">
      <template v-if="dataReady">
        <component :is="activeToolPage" v-if="activeToolPage" :key="toolRoute" />
        <div v-else class="tool-empty">
          <p>{{ t("工具") }}</p>
          <button type="button" class="tool-btn" @click="navigateTool('trend')">
            {{ t("价格走势") }}
          </button>
        </div>
      </template>
      <div v-else-if="dataStatus === 'error'" class="tool-boot">
        <div class="tool-boot-title">
          {{ t("游戏数据加载失败，请检查网络连接后重试") }}
        </div>
        <p class="tool-boot-msg">
          {{ t("暂时无法加载游戏数据") }}
        </p>
        <button type="button" class="tool-btn is-primary" @click="retryDataSync">
          {{ t("重试") }}
        </button>
      </div>
      <div v-else class="tool-boot">
        <span class="tool-spinner" aria-hidden="true" />
        <p class="tool-boot-msg">
          {{ t("正在加载游戏数据…") }}
        </p>
      </div>
    </main>

    <footer class="site-foot">
      <a href="https://rcl-license.pages.dev/" target="_blank" rel="noopener noreferrer">RCL-1.0</a> © 2026
      <a href="https://github.com/xian-Prototype/xiangr-trend" target="_blank" rel="noopener noreferrer">Xiangr</a>
    </footer>

    <ItemPicker
      v-if="pickerOpen"
      :items="pickerItems"
      :current="hrid"
      @select="onSelect"
      @close="pickerOpen = false"
    />

    <AboutDialog :open="aboutOpen" @close="aboutOpen = false" />
    <NoticeDialog :open="noticeOpen" @close="dismissNotice" @snooze="snoozeNotice" />
    <XmasScene :open="xmasOpen" @done="xmasOpen = false" />
    <ToolDrawer :open="drawerOpen" :current="toolRoute" @close="drawerOpen = false" />
    <ToolWipNotice v-if="wipRoute" />
    <ToastHost />
  </div>
</template>

<style scoped>
.shell {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

/* --------------------------------- 氛围层 --------------------------------- */

.atmosphere {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
}

.glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(70px);
}

.glow-a {
  top: -26vh;
  left: -14vw;
  width: 68vw;
  height: 68vw;
  background: radial-gradient(circle, var(--glow-ask), transparent 62%);
}

.glow-b {
  right: -18vw;
  bottom: -30vh;
  width: 62vw;
  height: 62vw;
  background: radial-gradient(circle, var(--glow-brass), transparent 64%);
}

.mesh {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(to right, var(--mesh-line) 1px, transparent 1px),
    linear-gradient(to bottom, var(--mesh-line) 1px, transparent 1px);
  background-size: 88px 88px;
  mask-image: radial-gradient(ellipse 80% 55% at 50% 0%, #000 25%, transparent 76%);
}

.grain {
  position: absolute;
  inset: 0;
  opacity: var(--grain);
  mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/></filter><rect width='160' height='160' filter='url(%23n)' opacity='0.55'/></svg>");
}

/* --------------------------------- 顶栏 --------------------------------- */

.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  height: 62px;
  padding: 0 var(--pad);
  border-bottom: 1px solid var(--line);
  background: color-mix(in srgb, var(--bg) 76%, transparent);
  backdrop-filter: blur(16px) saturate(1.15);
}

.wordmark {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
  color: var(--text);
}

.wordmark-name {
  height: 14px;
  color: var(--text);
}

.topbar-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

/* 顶栏圣诞树入口：使用彩色图标资源，尺寸与其它图标按钮对齐 */
.xmas-trigger-icon {
  display: block;
  width: 19px;
  height: 19px;
}

.about-trigger {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 1px solid transparent;
  border-radius: 10px;
  color: var(--text-2);
  transition: color 0.2s var(--ease), background 0.2s var(--ease), border-color 0.2s var(--ease);
}

.about-trigger:hover {
  border-color: var(--line);
  background: var(--panel-2);
  color: var(--text);
}

.search-trigger {
  display: flex;
  gap: 8px;
  align-items: center;
  height: 36px;
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  color: var(--text-3);
  font-size: 12.5px;
  transition: color 0.2s var(--ease), border-color 0.2s var(--ease), background 0.2s var(--ease);
}

.search-trigger:hover {
  border-color: var(--line-strong);
  background: var(--panel-2);
  color: var(--text-2);
}

.search-trigger-key {
  padding: 2px 6px;
  border: 1px solid var(--line-strong);
  border-radius: 5px;
  background: color-mix(in srgb, var(--panel-2) 80%, transparent);
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 1.4;
}

/* --------------------------------- 主舞台 --------------------------------- */

.stage {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(268px, 27%) minmax(0, 1fr);
  gap: clamp(18px, 2.2vw, 32px);
  align-items: start;
  padding: clamp(22px, 3vw, 40px) var(--pad) 0;
}

.identity {
  display: flex;
  flex-direction: column;
  gap: 22px;
  position: sticky;
  top: 88px;
  animation: rise 0.7s var(--ease-out) both;
}

.item-card {
  position: relative;
  display: flex;
  gap: 14px;
  align-items: center;
  width: 100%;
  padding: 16px;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: linear-gradient(150deg, color-mix(in srgb, var(--text) 5.2%, transparent), color-mix(in srgb, var(--text) 1.2%, transparent));
  text-align: left;
  transition: border-color 0.25s var(--ease), transform 0.25s var(--ease);
}

.item-card:hover {
  border-color: var(--line-strong);
  transform: translateY(-1px);
}

.item-halo {
  position: absolute;
  top: 50%;
  left: -10px;
  width: 132px;
  height: 132px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(227, 193, 136, 0.16), transparent 68%);
  filter: blur(6px);
  pointer-events: none;
  transform: translateY(-50%);
}

.item-icon {
  position: relative;
  filter: drop-shadow(var(--shadow-1));
}

.item-copy {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.item-name {
  overflow: hidden;
  font-family: var(--font-display);
  font-size: clamp(22px, 2.1vw, 28px);
  font-weight: 500;
  letter-spacing: -0.012em;
  line-height: 1.14;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-caret {
  flex: none;
  color: var(--text-4);
  transition: color 0.2s var(--ease), transform 0.2s var(--ease);
}

.item-card:hover .item-caret {
  color: var(--text-2);
  transform: translateY(1px);
}

.levels {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.level-row {
  display: flex;
  gap: 6px;
  padding-bottom: 2px;
  overflow-x: auto;
}

.level-chip {
  flex: none;
  padding: 5px 10px;
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--text-2);
  font-size: 11px;
  transition: color 0.18s var(--ease), border-color 0.18s var(--ease), background 0.18s var(--ease);
}

.level-chip:hover {
  border-color: var(--line-strong);
  color: var(--text);
}

.level-chip.is-active {
  border-color: color-mix(in srgb, var(--brass) 52%, transparent);
  background: color-mix(in srgb, var(--brass) 13%, transparent);
  color: var(--brass);
  box-shadow: 0 0 22px color-mix(in srgb, var(--brass) 12%, transparent);
}

.ledger {
  display: flex;
  flex-direction: column;
}

.ledger-row {
  display: flex;
  gap: 12px;
  align-items: baseline;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px dashed var(--line);
}

.ledger-row:last-child {
  border-bottom: 0;
}

.ledger-label {
  display: flex;
  gap: 8px;
  align-items: center;
  color: var(--text-2);
  font-size: 12.5px;
}

.ledger-value {
  font-size: 16px;
  letter-spacing: -0.01em;
}

.swatch {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.swatch-ask {
  background: var(--ask);
  box-shadow: 0 0 9px color-mix(in srgb, var(--ask) 70%, transparent);
}

.swatch-bid {
  background: var(--bid);
  box-shadow: 0 0 9px color-mix(in srgb, var(--bid) 70%, transparent);
}

.is-up {
  color: var(--up);
}

.is-down {
  color: var(--down);
}

/* --------------------------------- 图表面板 -------------------------------- */

.panel {
  display: flex;
  flex-direction: column;
  min-height: 560px;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 22px;
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--text) 3.8%, transparent), color-mix(in srgb, var(--text) 0.8%, transparent)),
    var(--bg-soft);
  box-shadow: var(--shadow-3);
  animation: rise 0.8s 0.06s var(--ease-out) both;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(14px);
    filter: blur(6px);
  }
  to {
    opacity: 1;
    transform: none;
    filter: blur(0);
  }
}

.panel-head {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 14px;
  border-bottom: 1px solid var(--line);
}

.panel-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.full-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--line);
  border-radius: 9px;
  color: var(--text-3);
  transition: color 0.2s var(--ease), background 0.2s var(--ease), border-color 0.2s var(--ease);
}

.full-btn:hover {
  border-color: var(--line-strong);
  background: var(--panel-2);
  color: var(--text);
}

.full-btn.is-on {
  border-color: color-mix(in srgb, var(--brass) 40%, transparent);
  color: var(--brass);
}

/* 全屏：图表铺满视口，图表靠 ResizeObserver 自行重算尺寸 */
.panel.is-full {
  position: fixed;
  inset: 0;
  z-index: 50;
  min-height: 0;
  border: 0;
  border-radius: 0;
  background: var(--bg);
  transform-origin: center;
  animation: none;
}

.panel.is-full.is-opening {
  animation: panel-expand 0.46s var(--ease-spring) both;
  will-change: transform, opacity;
}

.panel.is-full.is-closing {
  animation: panel-collapse 0.3s var(--ease) both;
  will-change: transform, opacity;
}

/* 退出全屏后不要再重放初次进入页面的抬升动画 */
.panel.no-rise {
  animation: none;
}

/* 从卡片原位“长”到铺满，位置与缩放由展开前实测的 --flip-* 变量决定 */
@keyframes panel-expand {
  from {
    opacity: 0.3;
    transform: translate(var(--flip-x, 0px), var(--flip-y, 0px)) scale(var(--flip-sx, 0.9), var(--flip-sy, 0.9));
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes panel-collapse {
  from {
    opacity: 1;
    transform: none;
  }
  to {
    opacity: 0;
    transform: translate(var(--flip-x, 0px), var(--flip-y, 0px)) scale(var(--flip-sx, 0.9), var(--flip-sy, 0.9));
  }
}

.panel.is-full .panel-head {
  padding: 18px 22px 14px;
}

.panel.is-full .chart-holder {
  flex: 1;
  height: auto;
  padding: 10px 22px 0 10px;
}

.panel.is-full .stats {
  padding: 14px 22px 18px;
}

.panel-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
}

.legend {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  color: var(--text-2);
  font-size: 12px;
}

.legend-toggle {
  padding: 2px 4px;
  margin: -2px -4px;
  border-radius: 7px;
  color: var(--text-2);
  cursor: pointer;
  transition:
    opacity 0.2s var(--ease-out),
    background 0.2s var(--ease-out),
    color 0.2s var(--ease-out);
}

.legend-toggle-value {
  color: var(--brass);
}

.legend-toggle:hover {
  background: color-mix(in srgb, var(--text) 6%, transparent);
}

.legend-toggle.is-off {
  color: var(--text-3);
  opacity: 0.5;
}

.swatch-value {
  background: var(--brass);
  box-shadow: 0 0 8px color-mix(in srgb, var(--brass) 60%, transparent);
}

.meta-rule {
  width: 1px;
  height: 11px;
  background: var(--line-strong);
}

.range {
  position: relative;
  display: flex;
  padding: 3px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--sunken);
}

.range-thumb {
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 3px;
  width: calc(50% - 3px);
  border-radius: 999px;
  background: color-mix(in srgb, var(--text) 10%, transparent);
  transition: transform 0.4s var(--ease-spring);
}

.range-btn {
  position: relative;
  z-index: 1;
  flex: 1 1 0;
  padding: 5px 14px;
  border-radius: 999px;
  color: var(--text-3);
  font-size: 12px;
  text-align: center;
  white-space: nowrap;
  transition: color 0.2s var(--ease);
}

.range-btn.is-active {
  color: var(--text);
}

.chart-holder {
  position: relative;
  flex: 1;
  min-height: 0;
  height: clamp(300px, 48vh, 460px);
  padding: 6px 12px 0 4px;
}

.placeholder {
  display: flex;
  gap: 14px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  height: 100%;
  text-align: center;
}

.placeholder-ring {
  width: 54px;
  height: 54px;
  border: 1px dashed var(--line-strong);
  border-radius: 50%;
  position: relative;
}

.placeholder-ring::after {
  content: "";
  position: absolute;
  inset: 50% 12px auto;
  height: 1px;
  background: var(--line-strong);
  transform: translateY(-50%) rotate(-24deg);
}

.placeholder-action {
  padding: 6px 14px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  color: var(--text-2);
  font-size: 12px;
  transition: color 0.2s var(--ease), border-color 0.2s var(--ease);
}

.placeholder-action:hover {
  border-color: var(--brass);
  color: var(--brass);
}

.skeleton {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 26px;
  height: 100%;
  padding: 0 8% 6%;
}

.skeleton-line {
  height: 1px;
  border-radius: 2px;
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--text) 4%, transparent) 0%,
    color-mix(in srgb, var(--text) 13%, transparent) 40%,
    color-mix(in srgb, var(--text) 4%, transparent) 80%
  );
  background-size: 220% 100%;
  animation: shimmer 1.5s ease-in-out infinite;
}

.skeleton-line-a {
  width: 62%;
}

.skeleton-line-b {
  width: 84%;
  animation-delay: 0.12s;
}

.skeleton-line-c {
  width: 46%;
  animation-delay: 0.24s;
}

@keyframes shimmer {
  from {
    background-position: 120% 0;
  }
  to {
    background-position: -40% 0;
  }
}

.stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  padding: 15px 20px 17px;
  border-top: 1px solid var(--line);
  background: color-mix(in srgb, var(--text) 1.2%, transparent);
}

.stat {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.stat-value {
  font-size: 16px;
  letter-spacing: -0.01em;
}

.stat-updated {
  grid-column: 1 / -1;
}

.stat-updated .micro {
  color: var(--text-4);
  letter-spacing: 0.1em;
}

/* 统计区标签与数据时间单独放大一号，便于阅读 */
.stat .micro {
  font-size: 11px;
}

/* --------------------------------- 菜单 --------------------------------- */

.menu-list {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.menu-item {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 8px 10px;
  border-radius: 8px;
  color: var(--text-2);
  font-size: 13px;
  text-align: left;
  transition: color 0.16s var(--ease), background 0.16s var(--ease);
}

.menu-item:hover {
  background: color-mix(in srgb, var(--text) 5%, transparent);
  color: var(--text);
}

.menu-item.is-active {
  color: var(--brass);
}

.settings {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 主题三态切换 */
.theme-seg {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 3px;
  margin: 0 4px 6px;
  padding: 4px;
  border: 1px solid var(--line);
  border-radius: 11px;
  background: var(--sunken);
}

.theme-opt {
  display: flex;
  flex-direction: column;
  gap: 5px;
  align-items: center;
  justify-content: center;
  padding: 8px 2px 7px;
  border-radius: 8px;
  color: var(--text-3);
  font-size: 11px;
  transition: color 0.18s var(--ease), background 0.18s var(--ease), box-shadow 0.18s var(--ease);
}

.theme-opt:hover {
  color: var(--text);
}

.theme-opt.is-active {
  background: color-mix(in srgb, var(--brass) 16%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--brass) 38%, transparent);
  color: var(--brass);
}

.settings-title {
  padding: 4px 10px 0;
}

.settings-zones {
  max-height: 236px;
  overflow-y: auto;
}

/* --------------------------------- 页脚 --------------------------------- */

.site-foot {
  padding: 26px 0 30px;
  color: var(--text-4);
  font-size: 11px;
  letter-spacing: 0.02em;
  text-align: center;
}

.site-foot a {
  color: var(--text-3);
  transition: color 0.2s var(--ease);
}

.site-foot a:hover {
  color: var(--brass);
}

/* --------------------------------- 适配 --------------------------------- */

@media (max-width: 960px) {
  .stage {
    grid-template-columns: minmax(0, 1fr);
  }

  .identity {
    position: static;
    gap: 18px;
  }
}

@media (max-width: 640px) {
  .topbar {
    height: 56px;
  }

  .search-trigger-label,
  .search-trigger-key {
    display: none;
  }

  .search-trigger {
    width: 36px;
    justify-content: center;
    padding: 0;
  }

  .wordmark {
    gap: 8px;
  }

  .wordmark-name {
    height: 12px;
  }

  .stage {
    padding-top: 16px;
  }

  .item-card {
    padding: 13px;
  }

  .panel {
    min-height: auto;
    border-radius: 18px;
  }

  .panel-head {
    padding: 13px 15px 12px;
  }

  .panel-meta {
    gap: 10px;
  }

  .meta-rule {
    display: none;
  }

  .chart-holder {
    height: 300px;
    padding: 4px 6px 0 0;
  }

  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: 13px 15px 15px;
  }

  .stat-value {
    font-size: 14px;
  }
}
</style>

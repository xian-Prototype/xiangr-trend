<script setup lang="ts">
import { monotonePath } from "@/lib/chart"
import { analyzePriceSeries, type PriceSample, type PriceSeriesKey } from "@/lib/spike"
import { useTrans } from "@/locales"
import { formatAxisTime, formatClock, formatCompact, formatPrice } from "@/lib/format"

export interface ChartPoint {
  t: number
  ask: number
  bid: number
}

/** 参考市值序列：每天（官方更新时）一个点，只有一个标量 */
export interface ChartValuePoint {
  t: number
  value: number
}

const props = defineProps<{
  points: ChartPoint[]
  values?: ChartValuePoint[]
  askLabel: string
  bidLabel: string
  valueLabel?: string
  showAsk?: boolean
  showBid?: boolean
  timeZone: string
  currency: string
  hourUnit?: string
}>()

const t = useTrans()

const askVisible = computed(() => props.showAsk !== false)
const bidVisible = computed(() => props.showBid !== false)

/** 每个图表实例独立的裁剪区域，防止异常报价的线段画到坐标轴外 */
const clipId = `chart-plot-${Math.random().toString(36).slice(2, 8)}`

/** 坐标范围最多允许被异常报价拉宽到基础跨度的几倍，超过则把该报价留在图外 */
const RANGE_OUTLIER_STRETCH = 4

const wrap = ref<HTMLDivElement>()
const width = ref(900)
const height = ref(380)
let observer: ResizeObserver | undefined

onMounted(() => {
  if (!wrap.value) {
    return
  }
  observer = new ResizeObserver((entries) => {
    const entry = entries[0]
    if (!entry) {
      return
    }
    width.value = Math.max(entry.contentRect.width, 260)
    height.value = Math.max(entry.contentRect.height, 200)
  })
  observer.observe(wrap.value)
})

onBeforeUnmount(() => observer?.disconnect())

const narrow = computed(() => width.value < 560)

const pad = computed(() => ({
  top: 20,
  right: narrow.value ? 44 : 62,
  bottom: 26,
  left: narrow.value ? 38 : 56
}))

const plotW = computed(() => Math.max(width.value - pad.value.left - pad.value.right, 10))
const plotH = computed(() => Math.max(height.value - pad.value.top - pad.value.bottom, 10))
const plotL = computed(() => pad.value.left)
const plotR = computed(() => pad.value.left + plotW.value)
const plotT = computed(() => pad.value.top)
const plotB = computed(() => pad.value.top + plotH.value)

const validPoints = computed(() => props.points.filter(point => point.ask > 0 || point.bid > 0))

type SeriesKey = PriceSeriesKey

type SeriesSample = PriceSample

const askSamples = computed(() => analyzePriceSeries(validPoints.value, "ask"))
const bidSamples = computed(() => analyzePriceSeries(validPoints.value, "bid"))

function seriesSamples(key: SeriesKey) {
  return key === "ask" ? askSamples.value : bidSamples.value
}

const valuePoints = computed(() =>
  (props.values ?? [])
    .filter(point => point.value > 0)
    .slice()
    .sort((a, b) => a.t - b.t)
)

const timeRange = computed(() => {
  const list = validPoints.value
  if (list.length === 0) {
    return { start: 0, end: 1 }
  }
  const start = list[0].t
  const end = list[list.length - 1].t
  if (end === start) {
    return { start: start - 1800, end: start + 1800 }
  }
  return { start, end }
})

const priceRange = computed(() => {
  // 用修正后的取值参与缩放，避免个别异常报价把真实波动压成一条直线
  const series = (askVisible.value ? askSamples.value : []).concat(bidVisible.value ? bidSamples.value : [])
  const prices = series.map(sample => sample.value).filter(value => value > 0)
  const references = valuePoints.value.map(point => point.value)
  let values = [...prices, ...references]
  if (values.length === 0) {
    // 全部曲线隐藏时退回全部价格，保证坐标轴仍可用
    values = [...askSamples.value, ...bidSamples.value].map(sample => sample.value).filter(value => value > 0)
  }
  if (values.length === 0) {
    return { min: 0, max: 1 }
  }
  let min = Math.min(...values)
  let max = Math.max(...values)
  const pad = (max - min) * 0.1 || max * 0.04 || 1
  const span = Math.max(max - min, pad)
  // 异常报价的原始价格只要没把正常波动压得过扁，就一并纳入坐标范围，直接画在图内；
  // 极端报价（拉大跨度超过 4 倍）继续留在图外，避免整条曲线被压成直线
  series
    .filter(sample => sample.spike !== "" && sample.raw > 0)
    .forEach((sample) => {
      const low = Math.min(min, sample.raw)
      const high = Math.max(max, sample.raw)
      if (high - low > span * RANGE_OUTLIER_STRETCH) {
        return
      }
      min = low
      max = high
    })
  return { min: Math.max(min - pad, 0), max: max + pad }
})

function scaleX(t: number) {
  const { start, end } = timeRange.value
  return plotL.value + ((t - start) / (end - start)) * plotW.value
}

function scaleY(value: number) {
  const { min, max } = priceRange.value
  return plotT.value + (1 - (value - min) / (max - min)) * plotH.value
}

/** 异常报价的原始价格是否仍落在坐标范围内 */
function insidePlot(sample: PriceSample) {
  const { min, max } = priceRange.value
  return sample.raw > 0 && sample.raw >= min && sample.raw <= max
}

/** 绘图取值：异常报价在坐标范围内时用原始价格，超出范围才用插值后的估计值 */
function plotPrice(sample: PriceSample) {
  return sample.spike !== "" && !insidePlot(sample) ? sample.value : sample.raw
}

interface SeriesSegment {
  line: string
  area: string
}

/** 断点（无报价）处断开，每段单独平滑；异常点使用插值后的估计值 */
function buildSeries(key: SeriesKey): SeriesSegment[] {
  const segments: SeriesSegment[] = []
  let run: { x: number, y: number }[] = []

  const flush = () => {
    if (run.length > 1) {
      const line = monotonePath(run)
      const first = run[0]
      const last = run[run.length - 1]
      segments.push({
        line,
        area: `${line}L${last.x.toFixed(2)} ${plotB.value}L${first.x.toFixed(2)} ${plotB.value}Z`
      })
    }
    run = []
  }

  for (const sample of seriesSamples(key)) {
    if (sample.raw > 0) {
      run.push({ x: scaleX(sample.t), y: scaleY(plotPrice(sample)) })
    } else {
      flush()
    }
  }
  flush()
  return segments
}

/**
 * 异常点仍画在图外，但顶点固定在图外一小段，两条连线会向顶点收拢，而不是两根平行竖线。
 * 原始价格本身就落在坐标范围内的异常点不画这一层（折线已经按真实价格画过），
 * 只有超出范围的部分才收到图外。
 */
function buildSpikePaths(key: SeriesKey): string[] {
  const samples = seriesSamples(key)
  const offset = Math.min(Math.max(plotH.value * 0.05, 8), 18)
  const paths: string[] = []
  let index = 0
  while (index < samples.length) {
    if (samples[index]!.spike === "") {
      index++
      continue
    }
    let end = index
    while (end + 1 < samples.length && samples[end + 1]!.spike !== "") {
      end++
    }
    const apexY = samples[index]!.spike === "up" ? plotT.value - offset : plotB.value + offset
    const points: { x: number, y: number }[] = []
    const left = samples[index - 1]
    if (left && left.raw > 0) {
      points.push({ x: scaleX(left.t), y: scaleY(plotPrice(left)) })
    }
    for (let cursor = index; cursor <= end; cursor++) {
      const sample = samples[cursor]!
      points.push({
        x: scaleX(sample.t),
        y: insidePlot(sample) ? scaleY(sample.raw) : apexY
      })
    }
    const right = samples[end + 1]
    if (right && right.raw > 0) {
      points.push({ x: scaleX(right.t), y: scaleY(plotPrice(right)) })
    }
    // 整段都在坐标范围内时折线已经画出真实价格，不需要再叠一层
    if (points.length > 1 && points.some(point => point.y === apexY)) {
      paths.push(points
        .map((point, position) => `${position === 0 ? "M" : "L"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
        .join(""))
    }
    index = end + 1
  }
  return paths
}

const askSegments = computed(() => (askVisible.value ? buildSeries("ask") : []))
const bidSegments = computed(() => (bidVisible.value ? buildSeries("bid") : []))
const askSpikePaths = computed(() => (askVisible.value ? buildSpikePaths("ask") : []))
const bidSpikePaths = computed(() => (bidVisible.value ? buildSpikePaths("bid") : []))

/** 参考市值线：按天取点，用直线连接，不做平滑以免伪造趋势 */
const valuePath = computed(() => {
  const list = valuePoints.value
  if (list.length < 2) {
    return ""
  }
  return list
    .map((point, index) => `${index === 0 ? "M" : "L"}${scaleX(point.t).toFixed(2)} ${scaleY(point.value).toFixed(2)}`)
    .join("")
})

/** 数据变化时重建路径，触发绘制动画 */
const seriesKey = computed(() => {
  const list = validPoints.value
  return `${list.length}-${list[0]?.t ?? 0}-${list.at(-1)?.t ?? 0}`
})

const yTicks = computed(() => {
  const { min, max } = priceRange.value
  const count = narrow.value ? 3 : 4
  return Array.from({ length: count + 1 }, (_, index) => {
    const value = min + ((max - min) * index) / count
    return { value, y: scaleY(value) }
  })
})

const spanHours = computed(() => (timeRange.value.end - timeRange.value.start) / 3600)

const xTicks = computed(() => {
  const { start, end } = timeRange.value
  const count = Math.min(Math.max(Math.floor(plotW.value / 118), 2), 7)
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = start + ((end - start) * index) / count
    return { t, x: scaleX(t), label: formatAxisTime(t, props.timeZone, spanHours.value, props.hourUnit ?? "h") }
  })
})

/** 最近的数据点，鼠标与手指滑动共用 */
const activeIndex = ref(-1)

/** 指针的纵向位置（图表坐标系），让浮层跟随鼠标高度 */
const pointerY = ref(-1)

function updateActive(clientX: number, clientY: number, element: SVGSVGElement) {
  const rect = element.getBoundingClientRect()
  const ratio = rect.width > 0 ? width.value / rect.width : 1
  const x = (clientX - rect.left) * ratio
  pointerY.value = rect.height > 0 ? (clientY - rect.top) * (height.value / rect.height) : -1
  let nearest = -1
  let distance = Number.POSITIVE_INFINITY
  validPoints.value.forEach((point, index) => {
    const dx = Math.abs(scaleX(point.t) - x)
    if (dx < distance) {
      distance = dx
      nearest = index
    }
  })
  activeIndex.value = nearest
}

function onPointerMove(event: PointerEvent) {
  updateActive(event.clientX, event.clientY, event.currentTarget as SVGSVGElement)
}

function onPointerDown(event: PointerEvent) {
  updateActive(event.clientX, event.clientY, event.currentTarget as SVGSVGElement)
}

/** 鼠标移出即隐藏，手指抬起后保留方便查看 */
function onPointerLeave(event: PointerEvent) {
  if (event.pointerType === "mouse") {
    activeIndex.value = -1
    pointerY.value = -1
  }
}

watch(() => props.points, () => {
  activeIndex.value = -1
  pointerY.value = -1
})

const active = computed(() => validPoints.value[activeIndex.value])

/** 参考市值按天一个点，悬停时在相邻两点间线性取值 */
function valueAt(t: number): number | null {
  const list = valuePoints.value
  if (list.length === 0) {
    return null
  }
  if (list.length === 1) {
    // 只有一个点时，鼠标靠近该时刻才给出参考值
    return Math.abs(t - list[0].t) <= 6 * 3600 ? list[0].value : null
  }
  if (t < list[0].t || t > list[list.length - 1].t) {
    return null
  }
  for (let index = 1; index < list.length; index++) {
    const prev = list[index - 1]
    const next = list[index]
    if (t <= next.t) {
      if (next.t === prev.t) {
        return next.value
      }
      const ratio = (t - prev.t) / (next.t - prev.t)
      return prev.value + (next.value - prev.value) * ratio
    }
  }
  return list[list.length - 1].value
}

const activeValue = computed(() => (active.value ? valueAt(active.value.t) : null))

/** 当前时刻的两条报价（含异常点的修正信息），索引与 validPoints 对齐 */
const activeAsk = computed(() => (askVisible.value ? askSamples.value[activeIndex.value] : undefined))
const activeBid = computed(() => (bidVisible.value ? bidSamples.value[activeIndex.value] : undefined))

interface TooltipRow {
  id: string
  label: string
  value: string
  tone: "ask" | "bid" | "value"
  suspect: boolean
}

/** 被抬价/压价的时刻同时给出原始报价与预估报价 */
const tooltipRows = computed<TooltipRow[]>(() => {
  const rows: TooltipRow[] = []
  const push = (key: SeriesKey, label: string, tone: "ask" | "bid") => {
    const sample = seriesSamples(key)[activeIndex.value]
    if (!sample) {
      return
    }
    if (sample.raw <= 0) {
      rows.push({ id: `${tone}-empty`, label, value: "—", tone, suspect: false })
      return
    }
    if (sample.spike !== "") {
      rows.push({
        id: `${tone}-raw`,
        label: `${label}（${t(sample.spike === "up" ? "被恶意抬价" : "被恶意压价")}）`,
        value: `${props.currency}${formatPrice(sample.raw)}`,
        tone,
        suspect: true
      })
      rows.push({
        id: `${tone}-estimate`,
        label: `${label}（${t("预估")}）`,
        value: `${props.currency}${formatPrice(sample.value)}`,
        tone,
        suspect: false
      })
      return
    }
    rows.push({ id: `${tone}-value`, label, value: `${props.currency}${formatPrice(sample.raw)}`, tone, suspect: false })
  }
  if (askVisible.value) {
    push("ask", props.askLabel, "ask")
  }
  if (bidVisible.value) {
    push("bid", props.bidLabel, "bid")
  }
  if (activeValue.value !== null) {
    rows.push({
      id: "reference",
      label: props.valueLabel ?? t("参考值"),
      value: `${props.currency}${formatPrice(activeValue.value)}`,
      tone: "value",
      suspect: false
    })
  }
  return rows
})

/** 用 canvas 量文字宽度，按实际内容撑开浮层，避免长数字溢到卡片外 */
let measureCtx: CanvasRenderingContext2D | null = null

function cssFont(name: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

function measureText(text: string, font: string) {
  if (!measureCtx) {
    measureCtx = document.createElement("canvas").getContext("2d")
  }
  if (!measureCtx) {
    return text.length * 7
  }
  measureCtx.font = font
  return measureCtx.measureText(text).width
}

const TOOLTIP_MIN_W = 172
const TOOLTIP_PADDING = 24

const tooltipWidth = computed(() => {
  const rows = tooltipRows.value
  if (rows.length === 0) {
    return TOOLTIP_MIN_W
  }
  const ui = cssFont("--font-ui", "sans-serif")
  const mono = cssFont("--font-mono", "monospace")
  let widest = TOOLTIP_MIN_W - TOOLTIP_PADDING
  for (const row of rows) {
    // 圆点 6 + 间距 8 + 标签 + 间距 8 + 数值
    const width = 6 + 8 + measureText(row.label, `12px ${ui}`) + 8 + measureText(row.value, `12px ${mono}`) + 2
    widest = Math.max(widest, width)
  }
  // 不让浮层撑出图表区域
  return Math.ceil(Math.min(widest + TOOLTIP_PADDING, Math.max(width.value - 12, 140)))
})

const TOOLTIP_H = computed(() => 42 + tooltipRows.value.length * 18)
const TOOLTIP_GAP = 14

/** 浮层横向避开竖线；纵向跟随鼠标，只在绘图区内做夹取 */
const tooltipStyle = computed(() => {
  const point = active.value
  if (!point) {
    return {}
  }
  const tipWidth = tooltipWidth.value
  const x = scaleX(point.t)
  const ys = [activeAsk.value?.value ?? 0, activeBid.value?.value ?? 0, activeValue.value ?? 0]
    .filter(value => value > 0)
    .map(value => scaleY(value))
  const centerY = ys.length
    ? ys.reduce((sum, value) => sum + value, 0) / ys.length
    : (plotT.value + plotB.value) / 2
  const anchorY = pointerY.value >= 0 ? pointerY.value : centerY
  const top = anchorY - TOOLTIP_H.value / 2

  const fitsRight = x + TOOLTIP_GAP + tipWidth <= plotR.value
  const fitsLeft = x - TOOLTIP_GAP - tipWidth >= plotL.value
  const placeLeft = fitsRight ? false : (fitsLeft || x - plotL.value > plotR.value - x)
  const left = placeLeft ? x - TOOLTIP_GAP : x + TOOLTIP_GAP

  const minTop = Math.min(plotT.value, height.value - TOOLTIP_H.value)
  const maxTop = Math.max(minTop, Math.min(plotB.value - TOOLTIP_H.value, height.value - TOOLTIP_H.value))

  return {
    top: `${Math.round(Math.min(Math.max(top, minTop), maxTop))}px`,
    left: `${Math.round(Math.min(Math.max(left, 0), width.value - tipWidth))}px`,
    width: `${tipWidth}px`,
    transform: placeLeft ? "translateX(-100%) scale(1)" : "scale(1)"
  }
})

function axisTagY(value: number) {
  return Math.min(Math.max(scaleY(value), plotT.value + 8), plotB.value - 8)
}
</script>

<template>
  <div ref="wrap" class="chart">
    <svg
      :width="width"
      :height="height"
      class="chart-svg"
      role="img"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerleave="onPointerLeave"
    >
      <defs>
        <linearGradient :id="`ask-fill-${seriesKey}`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="stop-ask" stop-opacity="0.26" />
          <stop offset="100%" class="stop-ask" stop-opacity="0" />
        </linearGradient>
        <linearGradient :id="`bid-fill-${seriesKey}`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="stop-bid" stop-opacity="0.16" />
          <stop offset="100%" class="stop-bid" stop-opacity="0" />
        </linearGradient>
        <clipPath :id="clipId">
          <rect :x="plotL" :y="plotT" :width="plotW" :height="plotH" />
        </clipPath>
      </defs>

      <!-- 横向网格与价格刻度 -->
      <g class="grid-y">
        <g v-for="tick in yTicks" :key="`y-${tick.value}`">
          <line :x1="plotL" :x2="plotR" :y1="tick.y" :y2="tick.y" />
          <text :x="plotL - 10" :y="tick.y + 3.5" text-anchor="end">
            {{ formatCompact(tick.value) }}
          </text>
        </g>
      </g>

      <!-- 时间刻度 -->
      <g class="grid-x">
        <g v-for="tick in xTicks" :key="`x-${tick.t}`">
          <line :x1="tick.x" :x2="tick.x" :y1="plotT" :y2="plotB" />
          <text :x="tick.x" :y="height - 6" text-anchor="middle">
            {{ tick.label }}
          </text>
        </g>
      </g>

      <!-- 面积 -->
      <g :key="`area-${seriesKey}`" class="areas" :clip-path="`url(#${clipId})`">
        <path
          v-for="(segment, index) in askSegments"
          :key="`ask-area-${index}`"
          :d="segment.area"
          :fill="`url(#ask-fill-${seriesKey})`"
          class="area"
          :style="{ animationDelay: `${index * 40}ms` }"
        />
        <path
          v-for="(segment, index) in bidSegments"
          :key="`bid-area-${index}`"
          :d="segment.area"
          :fill="`url(#bid-fill-${seriesKey})`"
          class="area"
          :style="{ animationDelay: `${index * 40}ms` }"
        />
      </g>

      <!-- 折线 -->
      <g :key="`line-${seriesKey}`" class="lines" :clip-path="`url(#${clipId})`">
        <path
          v-for="(segment, index) in askSegments"
          :key="`ask-${index}`"
          :d="segment.line"
          pathLength="1"
          class="line line-ask"
          :style="{ animationDelay: `${index * 60}ms` }"
        />
        <path
          v-for="(segment, index) in bidSegments"
          :key="`bid-${index}`"
          :d="segment.line"
          pathLength="1"
          class="line line-bid"
          :style="{ animationDelay: `${120 + index * 60}ms` }"
        />
      </g>

      <!-- 异常报价：顶点固定在图外一小段，两端连线向顶点收拢 -->
      <g class="spike-legs" :clip-path="`url(#${clipId})`">
        <path
          v-for="(segment, index) in askSpikePaths"
          :key="`ask-spike-${index}`"
          :d="segment"
          class="spike-leg spike-leg-ask"
        />
        <path
          v-for="(segment, index) in bidSpikePaths"
          :key="`bid-spike-${index}`"
          :d="segment"
          class="spike-leg spike-leg-bid"
        />
      </g>

      <!-- 参考市值：按天连线，虚线以免与真实成交价混淆 -->
      <path v-if="valuePath" :d="valuePath" class="line-value" />
      <circle
        v-if="valuePoints.length === 1"
        :cx="scaleX(valuePoints[0].t)"
        :cy="scaleY(valuePoints[0].value)"
        r="2.8"
        class="dot-value"
      />

      <!-- 悬停指示 -->
      <template v-if="active">
        <line
          :x1="scaleX(active.t)"
          :x2="scaleX(active.t)"
          :y1="plotT"
          :y2="plotB"
          class="crosshair"
        />
        <g v-if="activeAsk && activeAsk.raw > 0">
          <circle :cx="scaleX(active.t)" :cy="scaleY(plotPrice(activeAsk))" r="10" class="halo halo-ask" />
          <circle :cx="scaleX(active.t)" :cy="scaleY(plotPrice(activeAsk))" r="3.6" class="dot dot-ask" />
          <g class="axis-tag">
            <rect :x="plotR + 6" :y="axisTagY(plotPrice(activeAsk)) - 9" :width="narrow ? 36 : 52" height="18" rx="9" class="tag-bg tag-ask" />
            <text :x="plotR + 6 + (narrow ? 18 : 26)" :y="axisTagY(plotPrice(activeAsk)) + 3.5" text-anchor="middle" class="tag-text">
              {{ formatCompact(plotPrice(activeAsk)) }}
            </text>
          </g>
        </g>
        <g v-if="activeBid && activeBid.raw > 0">
          <circle :cx="scaleX(active.t)" :cy="scaleY(plotPrice(activeBid))" r="10" class="halo halo-bid" />
          <circle :cx="scaleX(active.t)" :cy="scaleY(plotPrice(activeBid))" r="3.6" class="dot dot-bid" />
          <g class="axis-tag">
            <rect :x="plotR + 6" :y="axisTagY(plotPrice(activeBid)) - 9" :width="narrow ? 36 : 52" height="18" rx="9" class="tag-bg tag-bid" />
            <text :x="plotR + 6 + (narrow ? 18 : 26)" :y="axisTagY(plotPrice(activeBid)) + 3.5" text-anchor="middle" class="tag-text">
              {{ formatCompact(plotPrice(activeBid)) }}
            </text>
          </g>
        </g>
        <circle
          v-if="activeValue !== null"
          :cx="scaleX(active.t)"
          :cy="scaleY(activeValue)"
          r="3"
          class="dot-value"
        />
      </template>
    </svg>

    <Transition name="tip">
      <div v-if="active" class="tooltip" :style="tooltipStyle">
        <p class="tooltip-time num">
          {{ formatClock(active.t, timeZone) }}
        </p>
        <div v-for="row in tooltipRows" :key="row.id" class="tooltip-row" :class="{ 'is-suspect': row.suspect }">
          <span class="swatch" :class="[`swatch-${row.tone}`, { 'is-suspect': row.suspect }]" />
          <span class="tooltip-label">{{ row.label }}</span>
          <span class="tooltip-value num">{{ row.value }}</span>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.chart {
  position: relative;
  width: 100%;
  height: 100%;
}

.chart-svg {
  display: block;
  width: 100%;
  height: 100%;
  /* 手指横向滑动查看价格，纵向滑动仍可滚动页面 */
  touch-action: pan-y;
  cursor: crosshair;
}

.grid-y line {
  stroke: var(--line);
  stroke-width: 1;
  stroke-dasharray: 2 6;
}

.grid-x line {
  stroke: color-mix(in srgb, var(--text) 3.5%, transparent);
  stroke-width: 1;
}

.grid-y text,
.grid-x text {
  fill: var(--text-3);
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.04em;
}

.grid-x text {
  fill: var(--text-3);
}

.area {
  opacity: 0;
  animation: area-in 1s var(--ease-out) forwards;
}

.stop-ask {
  stop-color: var(--ask);
}

.stop-bid {
  stop-color: var(--bid);
}

@keyframes area-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.line {
  fill: none;
  stroke-width: 1.7;
  stroke-linejoin: round;
  stroke-linecap: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: draw 1.25s var(--ease-out) forwards;
  filter: drop-shadow(0 0 6px rgba(0, 0, 0, 0.45));
}

@keyframes draw {
  to {
    stroke-dashoffset: 0;
  }
}

.line-ask {
  stroke: var(--ask);
}

.line-bid {
  stroke: var(--bid);
}

.spike-leg {
  fill: none;
  stroke-width: 1.3;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 3 3;
  opacity: 0.4;
}

.spike-leg-ask {
  stroke: var(--ask);
}

.spike-leg-bid {
  stroke: var(--bid);
}

.line-value {
  fill: none;
  stroke: var(--brass);
  stroke-width: 1.3;
  stroke-dasharray: 4 5;
  stroke-linecap: round;
  opacity: 0.9;
  animation: value-in 0.9s var(--ease-out) both;
}

@keyframes value-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 0.9;
  }
}

.dot-value {
  fill: var(--brass);
  stroke: color-mix(in srgb, var(--brass) 30%, var(--bg));
  stroke-width: 1;
}

.crosshair {
  stroke: color-mix(in srgb, var(--text) 24%, transparent);
  stroke-width: 1;
  stroke-dasharray: 3 4;
}

.halo {
  opacity: 0.16;
}

.halo-ask {
  fill: var(--ask);
}

.halo-bid {
  fill: var(--bid);
}

.dot-ask {
  fill: var(--ask);
}

.dot-bid {
  fill: var(--bid);
}

.tag-bg {
  stroke-width: 1;
}

.tag-ask {
  fill: color-mix(in srgb, var(--ask) 14%, var(--bg));
  stroke: color-mix(in srgb, var(--ask) 38%, transparent);
}

.tag-bid {
  fill: color-mix(in srgb, var(--bid) 12%, var(--bg));
  stroke: color-mix(in srgb, var(--bid) 34%, transparent);
}

.tag-text {
  fill: var(--text);
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: -0.02em;
}

.tooltip {
  position: absolute;
  width: 172px;
  padding: 10px 12px 11px;
  border: 1px solid var(--line-strong);
  border-radius: 12px;
  background: color-mix(in srgb, var(--surface) 92%, transparent);
  box-shadow: var(--shadow-2);
  backdrop-filter: blur(14px) saturate(1.2);
  pointer-events: none;
  white-space: nowrap;
  z-index: 2;
  transition:
    top 0.08s linear,
    left 0.12s var(--ease-out),
    transform 0.26s var(--ease-spring);
  will-change: top, left, transform;
}

.tooltip-time {
  margin-bottom: 7px;
  color: var(--text-3);
  font-size: 10px;
  letter-spacing: 0.05em;
}

.tooltip-row {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 12px;
  line-height: 1.7;
}

.swatch {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.swatch-ask {
  background: var(--ask);
  box-shadow: 0 0 8px color-mix(in srgb, var(--ask) 70%, transparent);
}

.swatch-bid {
  background: var(--bid);
  box-shadow: 0 0 8px color-mix(in srgb, var(--bid) 70%, transparent);
}

.swatch-value {
  background: var(--brass);
  box-shadow: 0 0 8px color-mix(in srgb, var(--brass) 60%, transparent);
}

/* 存疑报价：空心虚线圆点，数值淡化 */
.swatch.is-suspect {
  background: transparent;
  box-shadow: none;
  border: 1px dashed currentColor;
  opacity: 0.8;
}

.swatch-ask.is-suspect {
  border-color: var(--ask);
}

.swatch-bid.is-suspect {
  border-color: var(--bid);
}

.tooltip-row.is-suspect .tooltip-label,
.tooltip-row.is-suspect .tooltip-value {
  color: var(--text-3);
}

.tooltip-label {
  min-width: 0;
  overflow: hidden;
  color: var(--text-2);
  text-overflow: ellipsis;
}

.tooltip-value {
  margin-left: auto;
  flex-shrink: 0;
  color: var(--text);
  font-size: 12px;
}

.tip-enter-active,
.tip-leave-active {
  transition: opacity 0.18s var(--ease-out);
}

.tip-enter-from,
.tip-leave-to {
  opacity: 0;
}
</style>

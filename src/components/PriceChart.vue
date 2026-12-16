<script setup lang="ts">
import { monotonePath } from "@/lib/chart"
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

const askVisible = computed(() => props.showAsk !== false)
const bidVisible = computed(() => props.showBid !== false)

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
  const prices = validPoints.value
    .flatMap(point => [
      ...(askVisible.value ? [point.ask] : []),
      ...(bidVisible.value ? [point.bid] : [])
    ])
    .filter(value => value > 0)
  const references = valuePoints.value.map(point => point.value)
  let values = [...prices, ...references]
  if (values.length === 0) {
    // 全部曲线隐藏时退回全部价格，保证坐标轴仍可用
    values = validPoints.value.flatMap(point => [point.ask, point.bid]).filter(value => value > 0)
  }
  if (values.length === 0) {
    return { min: 0, max: 1 }
  }
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = (max - min) * 0.1 || max * 0.04 || 1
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

interface SeriesSegment {
  line: string
  area: string
}

/** 断点（无报价）处断开，每段单独平滑 */
function buildSeries(key: "ask" | "bid"): SeriesSegment[] {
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

  for (const point of validPoints.value) {
    const value = point[key]
    if (value > 0) {
      run.push({ x: scaleX(point.t), y: scaleY(value) })
    } else {
      flush()
    }
  }
  flush()
  return segments
}

const askSegments = computed(() => (askVisible.value ? buildSeries("ask") : []))
const bidSegments = computed(() => (bidVisible.value ? buildSeries("bid") : []))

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

const TOOLTIP_W = 172
const TOOLTIP_H = computed(() => {
  const rows = (askVisible.value ? 1 : 0) + (bidVisible.value ? 1 : 0) + (activeValue.value === null ? 0 : 1)
  return 42 + rows * 18
})
const TOOLTIP_GAP = 14

/** 浮层横向避开竖线；纵向跟随鼠标，只在绘图区内做夹取 */
const tooltipStyle = computed(() => {
  const point = active.value
  if (!point) {
    return {}
  }
  const x = scaleX(point.t)
  const ys = [point.ask, point.bid, activeValue.value ?? 0].filter(value => value > 0).map(value => scaleY(value))
  const centerY = ys.length
    ? ys.reduce((sum, value) => sum + value, 0) / ys.length
    : (plotT.value + plotB.value) / 2
  const anchorY = pointerY.value >= 0 ? pointerY.value : centerY
  const top = anchorY - TOOLTIP_H.value / 2

  const fitsRight = x + TOOLTIP_GAP + TOOLTIP_W <= plotR.value
  const fitsLeft = x - TOOLTIP_GAP - TOOLTIP_W >= plotL.value
  const placeLeft = fitsRight ? false : (fitsLeft || x - plotL.value > plotR.value - x)
  const left = placeLeft ? x - TOOLTIP_GAP : x + TOOLTIP_GAP

  const minTop = Math.min(plotT.value, height.value - TOOLTIP_H.value)
  const maxTop = Math.max(minTop, Math.min(plotB.value - TOOLTIP_H.value, height.value - TOOLTIP_H.value))

  return {
    top: `${Math.round(Math.min(Math.max(top, minTop), maxTop))}px`,
    left: `${Math.round(Math.min(Math.max(left, 0), width.value - TOOLTIP_W))}px`,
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
      <g :key="`area-${seriesKey}`" class="areas">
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
      <g :key="`line-${seriesKey}`" class="lines">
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
        <g v-if="askVisible && active.ask > 0">
          <circle :cx="scaleX(active.t)" :cy="scaleY(active.ask)" r="10" class="halo halo-ask" />
          <circle :cx="scaleX(active.t)" :cy="scaleY(active.ask)" r="3.6" class="dot dot-ask" />
          <g class="axis-tag">
            <rect :x="plotR + 6" :y="axisTagY(active.ask) - 9" :width="narrow ? 36 : 52" height="18" rx="9" class="tag-bg tag-ask" />
            <text :x="plotR + 6 + (narrow ? 18 : 26)" :y="axisTagY(active.ask) + 3.5" text-anchor="middle" class="tag-text">
              {{ formatCompact(active.ask) }}
            </text>
          </g>
        </g>
        <g v-if="bidVisible && active.bid > 0">
          <circle :cx="scaleX(active.t)" :cy="scaleY(active.bid)" r="10" class="halo halo-bid" />
          <circle :cx="scaleX(active.t)" :cy="scaleY(active.bid)" r="3.6" class="dot dot-bid" />
          <g class="axis-tag">
            <rect :x="plotR + 6" :y="axisTagY(active.bid) - 9" :width="narrow ? 36 : 52" height="18" rx="9" class="tag-bg tag-bid" />
            <text :x="plotR + 6 + (narrow ? 18 : 26)" :y="axisTagY(active.bid) + 3.5" text-anchor="middle" class="tag-text">
              {{ formatCompact(active.bid) }}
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
        <div v-if="askVisible" class="tooltip-row">
          <span class="swatch swatch-ask" />
          <span class="tooltip-label">{{ askLabel }}</span>
          <span class="tooltip-value num">
            {{ active.ask > 0 ? `${currency}${formatPrice(active.ask)}` : "—" }}
          </span>
        </div>
        <div v-if="bidVisible" class="tooltip-row">
          <span class="swatch swatch-bid" />
          <span class="tooltip-label">{{ bidLabel }}</span>
          <span class="tooltip-value num">
            {{ active.bid > 0 ? `${currency}${formatPrice(active.bid)}` : "—" }}
          </span>
        </div>
        <div v-if="activeValue !== null" class="tooltip-row">
          <span class="swatch swatch-value" />
          <span class="tooltip-label">{{ valueLabel ?? "参考值" }}</span>
          <span class="tooltip-value num">
            {{ `${currency}${formatPrice(activeValue)}` }}
          </span>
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
  stroke: rgba(255, 255, 255, 0.035);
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
  stroke: color-mix(in srgb, var(--brass) 30%, #0b0d12);
  stroke-width: 1;
}

.crosshair {
  stroke: rgba(255, 255, 255, 0.24);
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
  fill: color-mix(in srgb, var(--ask) 14%, #0b0d12);
  stroke: color-mix(in srgb, var(--ask) 38%, transparent);
}

.tag-bid {
  fill: color-mix(in srgb, var(--bid) 12%, #0b0d12);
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
  background: color-mix(in srgb, #0b0d12 88%, transparent);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.55);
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

.tooltip-label {
  color: var(--text-2);
}

.tooltip-value {
  margin-left: auto;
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

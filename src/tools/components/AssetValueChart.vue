<script lang="ts" setup>
import { formatAxisTime, formatClock, formatCompact } from "@/lib/format"

/** 资产价值曲线：单条折线 + 面积，悬停/点按显示时间与总资产 */
export interface AssetCurvePoint {
  /** 时间戳（秒） */
  t: number
  value: number
}

const props = defineProps<{
  points: AssetCurvePoint[]
  timeZone: string
}>()

const wrap = ref<HTMLDivElement>()
const width = ref(720)
const height = ref(280)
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
    height.value = Math.max(entry.contentRect.height, 180)
  })
  observer.observe(wrap.value)
})

onBeforeUnmount(() => observer?.disconnect())

const narrow = computed(() => width.value < 560)

const pad = computed(() => ({
  top: 18,
  right: narrow.value ? 12 : 18,
  bottom: 26,
  left: narrow.value ? 40 : 54
}))

const plotW = computed(() => Math.max(width.value - pad.value.left - pad.value.right, 10))
const plotH = computed(() => Math.max(height.value - pad.value.top - pad.value.bottom, 10))
const plotL = computed(() => pad.value.left)
const plotB = computed(() => pad.value.top + plotH.value)

const list = computed(() => props.points.filter(point => Number.isFinite(point.value) && point.value > 0))

const timeRange = computed(() => {
  const items = list.value
  if (!items.length) {
    return { start: 0, end: 1 }
  }
  const start = items[0]!.t
  const end = items[items.length - 1]!.t
  return end > start ? { start, end } : { start: start - 1800, end: start + 1800 }
})

const valueRange = computed(() => {
  const values = list.value.map(point => point.value)
  if (!values.length) {
    return { min: 0, max: 1 }
  }
  let min = Math.min(...values)
  let max = Math.max(...values)
  const span = max - min
  const margin = span > 0 ? span * 0.12 : max * 0.05 || 1
  min -= margin
  max += margin
  return { min: Math.max(min, 0), max }
})

function scaleX(t: number) {
  const { start, end } = timeRange.value
  return plotL.value + ((t - start) / (end - start)) * plotW.value
}

function scaleY(value: number) {
  const { min, max } = valueRange.value
  const ratio = max > min ? (value - min) / (max - min) : 1
  return pad.value.top + (1 - ratio) * plotH.value
}

const linePath = computed(() => list.value
  .map((point, index) => `${index === 0 ? "M" : "L"}${scaleX(point.t).toFixed(2)} ${scaleY(point.value).toFixed(2)}`)
  .join(""))

const areaPath = computed(() => {
  const items = list.value
  if (items.length < 2) {
    return ""
  }
  const first = items[0]!
  const last = items[items.length - 1]!
  return `${linePath.value}L${scaleX(last.t).toFixed(2)} ${plotB.value}L${scaleX(first.t).toFixed(2)} ${plotB.value}Z`
})

const yTicks = computed(() => {
  const { min, max } = valueRange.value
  const count = narrow.value ? 3 : 4
  return Array.from({ length: count + 1 }, (_, index) => {
    const value = min + ((max - min) * index) / count
    return { value, y: scaleY(value) }
  })
})

const spanHours = computed(() => (timeRange.value.end - timeRange.value.start) / 3600)

const xTicks = computed(() => {
  const { start, end } = timeRange.value
  const count = Math.min(Math.max(Math.floor(plotW.value / 120), 2), 5)
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = start + ((end - start) * index) / count
    return { t, x: scaleX(t), label: formatAxisTime(t, props.timeZone, spanHours.value, "h") }
  })
})

const activeIndex = ref(-1)
const activePoint = computed(() => (activeIndex.value >= 0 ? list.value[activeIndex.value] ?? null : null))

const tooltipLeft = computed(() => {
  const point = activePoint.value
  if (!point) {
    return 0
  }
  const x = scaleX(point.t)
  return Math.min(Math.max(x, 70), Math.max(width.value - 70, 70))
})

const tooltipTop = computed(() => {
  const point = activePoint.value
  return point ? Math.max(scaleY(point.value) - 14, 8) : 0
})

function updateActive(clientX: number, element: SVGSVGElement) {
  const rect = element.getBoundingClientRect()
  if (rect.width <= 0) {
    return
  }
  const ratio = width.value / rect.width
  const x = (clientX - rect.left) * ratio
  let nearest = -1
  let distance = Number.POSITIVE_INFINITY
  list.value.forEach((point, index) => {
    const dx = Math.abs(scaleX(point.t) - x)
    if (dx < distance) {
      distance = dx
      nearest = index
    }
  })
  activeIndex.value = nearest
}

function onPointerMove(event: PointerEvent) {
  updateActive(event.clientX, event.currentTarget as SVGSVGElement)
}

function onPointerLeave() {
  activeIndex.value = -1
}

function activeClock(t: number) {
  return formatClock(t, props.timeZone)
}
</script>

<template>
  <div ref="wrap" class="value-curve">
    <svg
      :width="width"
      :height="height"
      class="value-curve-svg"
      role="img"
      @pointermove="onPointerMove"
      @pointerdown="onPointerMove"
      @pointerleave="onPointerLeave"
    >
      <defs>
        <linearGradient id="asset-value-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="stop-value" stop-opacity="0.28" />
          <stop offset="100%" class="stop-value" stop-opacity="0" />
        </linearGradient>
      </defs>

      <g class="grid-y">
        <g v-for="tick in yTicks" :key="`y-${tick.value}`">
          <line :x1="plotL" :x2="plotL + plotW" :y1="tick.y" :y2="tick.y" />
          <text :x="plotL - 10" :y="tick.y + 3.5" text-anchor="end">
            {{ formatCompact(tick.value) }}
          </text>
        </g>
      </g>

      <g class="grid-x">
        <g v-for="tick in xTicks" :key="`x-${tick.t}`">
          <text :x="tick.x" :y="plotB + 18" text-anchor="middle">
            {{ tick.label }}
          </text>
        </g>
      </g>

      <path v-if="areaPath" :d="areaPath" class="value-area" />
      <path v-if="linePath" :d="linePath" class="value-line" />

      <template v-if="activePoint">
        <line
          :x1="scaleX(activePoint.t)"
          :x2="scaleX(activePoint.t)"
          :y1="pad.top"
          :y2="plotB"
          class="crosshair"
        />
        <circle :cx="scaleX(activePoint.t)" :cy="scaleY(activePoint.value)" r="3.4" class="active-dot" />
      </template>
    </svg>

    <div
      v-if="activePoint"
      class="value-tooltip"
      :style="{ left: `${tooltipLeft}px`, top: `${tooltipTop}px` }"
    >
      <strong>{{ formatCompact(activePoint.value) }}</strong>
      <span>{{ activeClock(activePoint.t) }}</span>
    </div>
  </div>
</template>

<style scoped>
.value-curve {
  position: relative;
  width: 100%;
  height: 100%;
}

.value-curve-svg {
  display: block;
  overflow: visible;
  font-family: var(--font-mono);
}

.grid-y line {
  stroke: color-mix(in srgb, var(--line) 70%, transparent);
  stroke-dasharray: 3 5;
}

.grid-y text,
.grid-x text {
  fill: var(--text-3);
  font-size: 10.5px;
}

.value-area {
  fill: url(#asset-value-fill);
}

.stop-value {
  stop-color: var(--brass);
}

.value-line {
  fill: none;
  stroke: var(--brass);
  stroke-width: 1.8;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.crosshair {
  stroke: color-mix(in srgb, var(--text-3) 65%, transparent);
  stroke-dasharray: 3 4;
}

.active-dot {
  fill: var(--brass);
  stroke: var(--surface);
  stroke-width: 1.4;
}

.value-tooltip {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 9px;
  border: 1px solid color-mix(in srgb, var(--brass) 40%, var(--line));
  border-radius: 8px;
  background: color-mix(in srgb, var(--surface) 92%, transparent);
  box-shadow: 0 6px 18px rgb(0 0 0 / 0.22);
  font-family: var(--font-ui);
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--text-2);
  pointer-events: none;
  transform: translate(-50%, -100%);
  white-space: nowrap;
}

.value-tooltip strong {
  font-family: var(--font-mono);
  font-size: 12.5px;
  color: var(--brass);
}
</style>

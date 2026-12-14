/** 数值与时间的展示格式化 */

const GROUPED = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })
const GROUPED_2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const COMPACT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 })

/** 价格：小数用两位，整数加千分位，无报价返回破折号 */
export function formatPrice(value?: number) {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    return "—"
  }
  return value < 10 ? GROUPED_2.format(value) : GROUPED.format(value)
}

/** 坐标轴刻度：大数字缩写，避免刻度文字过长 */
export function formatCompact(value: number) {
  const abs = Math.abs(value)
  if (abs >= 1e12) {
    return `${COMPACT.format(value / 1e12)}T`
  }
  if (abs >= 1e9) {
    return `${COMPACT.format(value / 1e9)}B`
  }
  if (abs >= 1e6) {
    return `${COMPACT.format(value / 1e6)}M`
  }
  if (abs >= 1e4) {
    return `${COMPACT.format(value / 1e3)}K`
  }
  return GROUPED.format(value)
}

/** 货币符号 + 价格 */
export function formatMoney(symbol: string, value?: number) {
  const text = formatPrice(value)
  return text === "—" ? text : `${symbol}${text}`
}

/** 涨跌幅，带正负号 */
export function formatChange(value?: number) {
  if (value === undefined || !Number.isFinite(value)) {
    return "—"
  }
  const sign = value > 0 ? "+" : ""
  return `${sign}${(value * 100).toFixed(2)}%`
}

const partsCache = new Map<string, Intl.DateTimeFormat>()

function timeFormatter(timeZone: string) {
  let formatter = partsCache.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    })
    partsCache.set(timeZone, formatter)
  }
  return formatter
}

export interface ClockParts {
  year: string
  month: string
  day: string
  hour: string
  minute: string
}

/** 按指定时区拆出年月日时分 */
export function clockParts(time: number, timeZone: string): ClockParts {
  const parts = timeFormatter(timeZone).formatToParts(new Date(time * 1000))
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? ""
  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: pick("hour"),
    minute: pick("minute")
  }
}

/** 悬停浮层里的完整时间 */
export function formatClock(time: number, timeZone: string) {
  const { year, month, day, hour, minute } = clockParts(time, timeZone)
  return `${year}-${month}-${day} ${hour}:${minute}`
}

/** 坐标轴时间刻度：长时间范围只显示日期，短范围带上小时 */
export function formatAxisTime(time: number, timeZone: string, spanHours: number, hourUnit = "h") {
  const { month, day, hour } = clockParts(time, timeZone)
  return spanHours > 48 ? `${month}-${day}` : `${month}-${day} ${hour}${hourUnit}`
}

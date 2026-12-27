import { analyzePriceSeries } from "@/lib/spike"
import { getItemHistory, isHistoryEnabled } from "@/lib/history"
import { getPriceOf } from "@/tools/apis/game"
import type { SnapshotPayload } from "@/tools/calculator/assets"

/**
 * 资产价值曲线：用角色快照里持有的物品数量 × 历史行情价格，估算总资产随时间的走势。
 * - 只统计背包/装备/工具里的物品（房屋按当前材料价另算，不在曲线内）；
 * - 异常报价（恶意抬价、压价）沿用价格趋势页的同一套识别与插值修正，取修正后的估值；
 * - 价格优先取修正后的买单价，缺失时退到卖单价，再退到当前市场价。
 */

export interface AssetHolding {
  hrid: string
  count: number
  /** 没有历史数据时的兜底单价（当前市场价） */
  fallbackPrice: number
}

export interface AssetValuePoint {
  /** 时间戳（秒） */
  t: number
  value: number
}

interface SeriesPoint {
  t: number
  value: number
}

interface ItemSeries {
  bid: SeriesPoint[]
  ask: SeriesPoint[]
}

/** 物品历史与查询天数绑定，7 天与 30 天各缓存一份，切换范围不重复拉取 */
const seriesCache = new Map<string, ItemSeries | null>()

const COIN_HRID = "/items/coin"

/** 最多逐件跟踪的物品种数；超出部分按当前价合并成常量基底 */
const MAX_TRACKED_ITEMS = 80
/** 逐件跟踪的物品至少要覆盖总价值的比例 */
const COVERAGE_RATIO = 0.99

/** 从快照中汇总每个物品的持有数量（同 hrid 合并，强化等级不单独计价） */
export function collectHoldings(payload: SnapshotPayload): AssetHolding[] {
  const counts = new Map<string, number>()
  for (const item of payload.characterItems || []) {
    const hrid = String(item?.itemHrid || "")
    if (!hrid) {
      continue
    }
    const count = Number(item?.count)
    if (!Number.isFinite(count) || count <= 0) {
      continue
    }
    counts.set(hrid, (counts.get(hrid) || 0) + count)
  }

  const holdings: AssetHolding[] = []
  for (const [hrid, count] of counts) {
    if (hrid === COIN_HRID) {
      holdings.push({ hrid, count, fallbackPrice: 1 })
      continue
    }
    const price = getPriceOf(hrid)
    if (typeof price !== "object") {
      holdings.push({ hrid, count, fallbackPrice: 0 })
      continue
    }
    const bid = Number(price.bid)
    const ask = Number(price.ask)
    const fallbackPrice = bid > 0 ? bid : ask > 0 ? ask : 0
    holdings.push({ hrid, count, fallbackPrice })
  }
  return holdings
}

/** 历史行情按强化等级分组，估值只看 0 级（强化等级在资产口径里不单独计价） */
function pickLevel(levels: Record<string, [number, number]>) {
  const direct = levels["0"]
  if (direct) {
    return direct
  }
  const first = Object.values(levels)[0]
  return first ?? [-1, -1]
}

async function loadSeries(hrid: string, days: number): Promise<ItemSeries | null> {
  const cacheKey = `${days >= 30 ? 30 : 7}:${hrid}`
  if (seriesCache.has(cacheKey)) {
    return seriesCache.get(cacheKey) ?? null
  }
  if (hrid === COIN_HRID) {
    seriesCache.set(cacheKey, null)
    return null
  }
  try {
    const history = await getItemHistory(hrid, days)
    if (!history.points.length) {
      seriesCache.set(cacheKey, null)
      return null
    }
    const raw = history.points.map((point) => {
      const [ask, bid] = pickLevel(point.levels)
      return { t: point.t, ask, bid }
    })
    const bidSamples = analyzePriceSeries(raw, "bid")
    const askSamples = analyzePriceSeries(raw, "ask")
    const series: ItemSeries = {
      bid: bidSamples.filter(sample => sample.value > 0).map(sample => ({ t: sample.t, value: sample.value })),
      ask: askSamples.filter(sample => sample.value > 0).map(sample => ({ t: sample.t, value: sample.value }))
    }
    seriesCache.set(cacheKey, series)
    return series
  } catch {
    seriesCache.set(cacheKey, null)
    return null
  }
}

/** 取时间点之前最近一次的有效价格；早于首个样本时用最早样本回填，避免曲线开头被当前价拉平 */
function priceAt(series: SeriesPoint[], t: number, cursor: { index: number }) {
  if (!series.length) {
    return 0
  }
  while (cursor.index + 1 < series.length && series[cursor.index + 1]!.t <= t) {
    cursor.index += 1
  }
  const sample = series[cursor.index]!
  if (sample.t <= t) {
    return sample.value
  }
  return series[0]!.value
}

/** 只跟踪占总价值 99% 的主要物品，最多 80 件；其余按当前价合并成常量基底，减少请求数 */
function pickTracked(holdings: AssetHolding[]) {
  const sorted = holdings
    .map(holding => ({ holding, value: holding.count * holding.fallbackPrice }))
    .sort((a, b) => b.value - a.value)
  const totalValue = sorted.reduce((sum, item) => sum + item.value, 0)
  const tracked: AssetHolding[] = []
  let baseline = 0
  let covered = 0
  for (const item of sorted) {
    const withinBudget = tracked.length < MAX_TRACKED_ITEMS
    const needMoreCoverage = totalValue > 0 && covered < totalValue * COVERAGE_RATIO
    if (withinBudget && (needMoreCoverage || item === sorted[0])) {
      tracked.push(item.holding)
      covered += item.value
    }
    else {
      baseline += item.value
    }
  }
  return { tracked, baseline }
}

/** 结果缓存：同一份持有列表与时间窗口只算一次，来回切换范围不重复计算 */
const resultCache = new Map<string, AssetValuePoint[]>()

function holdingsSignature(holdings: AssetHolding[], days: number) {
  let hash = 2166136261
  for (const holding of holdings) {
    const text = `${holding.hrid}:${holding.count};`
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index)
      hash = Math.imul(hash, 16777619)
    }
  }
  return `${days >= 30 ? 30 : 7}:${holdings.length}:${hash >>> 0}`
}

/**
 * 生成总资产价值曲线
 * @param holdings 持有物品与数量
 * @param days 近 7 天或近 30 天
 * @param onProgress 逐物品拉取的进度回调
 */
export async function buildAssetValueSeries(
  holdings: AssetHolding[],
  days: number,
  onProgress?: (done: number, total: number) => void
): Promise<AssetValuePoint[]> {
  if (!isHistoryEnabled() || !holdings.length) {
    return []
  }

  const signature = holdingsSignature(holdings, days)
  const cached = resultCache.get(signature)
  if (cached) {
    return cached
  }

  const { tracked, baseline } = pickTracked(holdings)

  const total = tracked.length
  let done = 0
  const queue = tracked.slice()
  const loaded = new Map<string, ItemSeries | null>()
  const CONCURRENCY = 8

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, total) }, async () => {
    for (;;) {
      const holding = queue.shift()
      if (!holding) {
        return
      }
      loaded.set(holding.hrid, await loadSeries(holding.hrid, days))
      done += 1
      onProgress?.(done, total)
    }
  }))

  const end = Math.floor(Date.now() / 1000)
  const start = end - days * 24 * 60 * 60
  // 7 天按小时取样，30 天按 3 小时取样，点数够画曲线又不会太密
  const step = days >= 30 ? 3 * 60 * 60 : 60 * 60

  const cursors = tracked.map(() => ({ bid: { index: 0 }, ask: { index: 0 } }))
  const points: AssetValuePoint[] = []
  for (let t = start; t <= end; t += step) {
    let value = baseline
    tracked.forEach((holding, index) => {
      const series = loaded.get(holding.hrid)
      const cursor = cursors[index]!
      let unit = 0
      if (holding.hrid === COIN_HRID) {
        unit = 1
      }
      else if (series) {
        unit = priceAt(series.bid, t, cursor.bid)
        if (unit <= 0) {
          unit = priceAt(series.ask, t, cursor.ask)
        }
      }
      if (unit <= 0) {
        unit = holding.fallbackPrice
      }
      value += unit * holding.count
    })
    points.push({ t, value })
  }

  const result = points.filter(point => point.value > 0)
  resultCache.set(signature, result)
  return result
}

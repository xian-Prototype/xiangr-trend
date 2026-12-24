/**
 * 市场历史数据接口：读取数据仓库 data 分支中按物品聚合的折线数据
 * 序列由定时任务生成，主源与镜像源任一可用即可
 */

const BASE_URLS = [import.meta.env.VITE_HISTORY_BASE_URL, import.meta.env.VITE_HISTORY_MIRROR_URL]
  .map(url => (url || "").replace(/\/+$/, ""))
  .filter(Boolean)

/** 单个源的超时时间，超时后切换到下一个源 */
const REQUEST_TIMEOUT = 8000

/** 记录最近一次响应成功的源，避免每次请求都先等主源超时 */
let availableBase: string | null = null

export interface HistoryPoint {
  /** 行情时间戳（秒） */
  t: number
  /** 等级 -> [最低卖价, 最高买价]，-1 表示无报价 */
  levels: Record<string, [number, number]>
}

export interface ItemHistory {
  hrid: string
  points: HistoryPoint[]
}

/** 官方参考市值：每个等级一个标量，按版本时间戳排列 */
export interface ValuePoint {
  /** 参考市值版本时间戳（秒） */
  t: number
  /** 强化等级 -> 参考市值 */
  values: number[]
}

interface RawValueHistory {
  hrid: string
  points: [number, number[]][]
}

interface RawItemHistory {
  hrid: string
  points: [number, Record<string, [number, number]>][]
}

/** 每种时间窗口对应一个预先拆分好的文件，前端只下载需要的那一个 */
function windowFolder(days: number) {
  if (days <= 7) {
    return "7d"
  }
  if (days <= 30) {
    return "30d"
  }
  return ""
}

/** 是否配置了历史数据源 */
export function isHistoryEnabled() {
  return BASE_URLS.length > 0
}

async function fetchWithTimeout(url: string, init?: RequestInit) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

/** 依次尝试主源和镜像，返回第一个可用的响应 */
async function fetchHistoryFile(path: string, init?: RequestInit) {
  const bases = availableBase ? [availableBase, ...BASE_URLS.filter(base => base !== availableBase)] : BASE_URLS
  let error: unknown = new Error("history source is not configured")
  for (const base of bases) {
    try {
      const response = await fetchWithTimeout(`${base}${path}`, init)
      // 404 表示该物品还没有聚合数据，属于有效响应，不应触发镜像切换
      if (response.ok || response.status === 404) {
        availableBase = base
        return response
      }
      error = new Error(`history HTTP ${response.status}`)
    } catch (err) {
      error = err
    }
  }
  throw error
}

/** 把 /items/abyssal_essence 转成数据文件名 abyssal_essence */
function toSlug(hrid: string) {
  return hrid.split("/").filter(Boolean).pop() || hrid
}

/**
 * 获取某个物品的历史序列
 * 主体来自按窗口预先拆分好的文件，最近一天的小时点来自按物品的增量文件
 * @param hrid 物品 hrid
 * @param days 只保留最近多少天
 */
export async function getItemHistory(hrid: string, days: number): Promise<ItemHistory> {
  if (!isHistoryEnabled()) {
    throw new Error("history source is not configured")
  }
  const slug = toSlug(hrid)
  const folder = windowFolder(days)
  const [seriesResponse, recentResponse] = await Promise.all([
    fetchHistoryFile(folder ? `/items/${folder}/${slug}.json` : `/items/${slug}.json`),
    folder ? fetchHistoryFile(`/recent/${slug}.json`, { cache: "no-cache" }).catch(() => null) : null
  ])
  // 聚合任务尚未产出时用空序列占位，不阻塞图表
  if (!seriesResponse.ok && seriesResponse.status !== 404) {
    throw new Error(`history HTTP ${seriesResponse.status}`)
  }
  const series = seriesResponse.status === 404
    ? { hrid, points: [] as RawItemHistory["points"] }
    : await seriesResponse.json() as RawItemHistory
  const points: HistoryPoint[] = series.points.map(([t, levels]) => ({ t, levels }))

  if (recentResponse?.ok) {
    const recent = await recentResponse.json() as RawItemHistory
    for (const [t, levels] of recent.points || []) {
      points.push({ t, levels })
    }
  }

  // 新物品在首次聚合前连窗口文件和增量文件都没有，用最新快照兜底一个当前点
  if (points.length === 0) {
    const latest = await fetchHistoryFile("/latest.json", { cache: "no-cache" })
      .then(response => (response.ok ? response.json() : null))
      .catch(() => null) as { t?: number, i?: Record<string, Record<string, [number, number]>> } | null
    const levels = latest?.i?.[slug]
    if (latest?.t && levels) {
      points.push({ t: latest.t, levels })
    }
  }

  const deadline = Date.now() / 1000 - days * 24 * 60 * 60
  // 窗口文件与增量文件在时间上重叠，按时间戳去重
  const unique = new Map<number, HistoryPoint>()
  for (const point of points) {
    unique.set(point.t, point)
  }
  return {
    hrid,
    points: [...unique.values()].filter(point => point.t >= deadline).sort((a, b) => a.t - b.t)
  }
}

/**
 * 获取某个物品的官方参考市值序列
 * 数据按天累积，缺失或未开始采集时返回空数组，不影响价格曲线
 * @param hrid 物品 hrid
 * @param days 只保留最近多少天
 */
export async function getItemValues(hrid: string, days: number): Promise<ValuePoint[]> {
  if (!isHistoryEnabled()) {
    return []
  }
  const slug = toSlug(hrid)
  const [seriesResponse, latestResponse] = await Promise.all([
    fetchHistoryFile(`/mv-items/${slug}.json`),
    fetchHistoryFile("/mv-latest.json", { cache: "no-cache" }).catch(() => null)
  ])
  if (!seriesResponse.ok && seriesResponse.status !== 404) {
    return []
  }
  const raw = seriesResponse.status === 404
    ? { hrid, points: [] as RawValueHistory["points"] }
    : await seriesResponse.json() as RawValueHistory
  const points: ValuePoint[] = raw.points.map(([t, values]) => ({ t: Math.round(t / 1000), values }))

  if (latestResponse?.ok) {
    const latest = await latestResponse.json() as { t?: number, v?: Record<string, number[]> }
    const values = latest?.v?.[slug]
    if (latest?.t && values) {
      points.push({ t: Math.round(latest.t / 1000), values })
    }
  }

  const deadline = Date.now() / 1000 - days * 24 * 60 * 60
  const unique = new Map<number, ValuePoint>()
  for (const point of points) {
    unique.set(point.t, point)
  }
  return [...unique.values()].filter(point => point.t >= deadline).sort((a, b) => a.t - b.t)
}

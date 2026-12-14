/** 静态游戏数据与实时行情快照，只保留价格走势页所需的最小字段 */

export interface CatalogItem {
  hrid: string
  /** 游戏内英文名，同时作为 i18n 的键 */
  name: string
  itemLevel: number
}

interface RawGameData {
  itemDetailMap: Record<string, {
    name?: string
    itemLevel?: number
    isTradable?: boolean
  }>
}

export interface MarketSnapshot {
  /** 行情时间戳（秒） */
  timestamp: number
  hrids: string[]
}

const MARKET_URL = "https://www.milkywayidle.com/game_data/marketplace.json"
const MARKET_CACHE_KEY = "xiangr-trend:market"
const MARKET_TIMEOUT = 12000

let catalogPromise: Promise<Map<string, CatalogItem>> | null = null

/** 读取随站点发布的游戏数据，仅用于物品名称与等级 */
export function loadCatalog() {
  catalogPromise ??= fetch(`${import.meta.env.BASE_URL}data/data.json`)
    .then(response => {
      if (!response.ok) {
        throw new Error(`game data HTTP ${response.status}`)
      }
      return response.json() as Promise<RawGameData>
    })
    .then((data) => {
      const map = new Map<string, CatalogItem>()
      for (const [hrid, detail] of Object.entries(data.itemDetailMap)) {
        if (!detail?.name || !detail.isTradable) {
          continue
        }
        map.set(hrid, {
          hrid,
          name: detail.name,
          itemLevel: detail.itemLevel ?? 0
        })
      }
      return map
    })
    .catch((error) => {
      catalogPromise = null
      throw error
    })
  return catalogPromise
}

/** 本地缓存的行情快照，命中后可先渲染上次的物品列表 */
export function readMarketCache(): MarketSnapshot | null {
  try {
    const raw = localStorage.getItem(MARKET_CACHE_KEY)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as MarketSnapshot
    return Array.isArray(parsed?.hrids) && parsed.hrids.length > 0 ? parsed : null
  } catch {
    return null
  }
}

/** 拉取最新行情，只关心哪些物品有报价 */
export async function fetchMarket(): Promise<MarketSnapshot> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), MARKET_TIMEOUT)
  try {
    const response = await fetch(MARKET_URL, { cache: "no-cache", signal: controller.signal })
    if (!response.ok) {
      throw new Error(`market HTTP ${response.status}`)
    }
    const data = await response.json() as {
      timestamp?: number
      marketData?: Record<string, Record<string, { a?: number, b?: number }>>
    }
    const hrids = Object.keys(data.marketData ?? {})
    if (hrids.length === 0) {
      throw new Error("market snapshot is empty")
    }
    const snapshot: MarketSnapshot = {
      timestamp: data.timestamp ?? Math.floor(Date.now() / 1000),
      hrids
    }
    try {
      localStorage.setItem(MARKET_CACHE_KEY, JSON.stringify(snapshot))
    } catch {
      // 忽略写入失败
    }
    return snapshot
  } finally {
    clearTimeout(timer)
  }
}

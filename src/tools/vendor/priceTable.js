/**
 * 把本站的行情（game-store 的 marketData，{hrid: {level: {ask, bid}}}）投影成参考实现
 * 使用的 PriceTable（{hrid: {ask, bid, vendor}}），并保留本站「自定义价格」的覆盖口径。
 */
import { getMarketDataApi } from '@/tools/apis/game'
import { usePriceStoreOutside } from '@/tools/stores/price'
import { createDefaultPriceTable, hydratePriceTableWithMarketData, setDefaultMarketSaleFeeRate } from './marketPriceService.js'

/** 参考实现按「市场数据快照」的 a/b 字段水合价格表 */
function toMarketSnapshot() {
  const market = getMarketDataApi()?.marketData || {}
  const snapshot = {}
  for (const [hrid, levels] of Object.entries(market)) {
    const levelZero = levels?.[0]
    if (!levelZero) {
      continue
    }
    snapshot[hrid] = { 0: { a: Number(levelZero.ask ?? -1), b: Number(levelZero.bid ?? -1) } }
  }
  return snapshot
}

/** 本站「自定义价格」开启时，用页面里设定的价格覆盖市场价 */
function applyCustomPrices(table) {
  const priceStore = usePriceStoreOutside()
  if (!priceStore?.activated || !(priceStore.map instanceof Map)) {
    return
  }
  for (const row of priceStore.map.values()) {
    const hrid = String(row?.hrid || '')
    if (!hrid || Number(row?.level || 0) !== 0) {
      continue
    }
    const entry = table[hrid] || { ask: -1, bid: -1, vendor: 0 }
    const ask = row?.ask?.manual && Number.isFinite(Number(row.ask.manualPrice)) ? Number(row.ask.manualPrice) : entry.ask
    const bid = row?.bid?.manual && Number.isFinite(Number(row.bid.manualPrice)) ? Number(row.bid.manualPrice) : entry.bid
    table[hrid] = { ask, bid, vendor: entry.vendor }
  }
}

/**
 * @param {{ saleTaxPercent?: number, nonTradableValuation?: boolean, taxMode?: string }} [options]
 */
export function buildPriceTable(options = {}) {
  const saleTaxPercent = Number(options.saleTaxPercent)
  setDefaultMarketSaleFeeRate((Number.isFinite(saleTaxPercent) ? Math.min(100, Math.max(0, saleTaxPercent)) : 4) / 100)
  // 与参考实现 createPricingState 同口径：不可交易物估值开关与计税模式在建表期就参与
  // 合成条目（牛铃/披风/宝箱）的注入，税档切换必须同时传到 hydrate/rebuild，否则宝箱
  // 合成价会停留在上一次税档。
  const nonTradableValuation = options.nonTradableValuation !== false
  const taxMode = String(options.taxMode || '') === 'none' ? 'none' : 'market'
  const tableOptions = { nonTradableValuation, taxMode }
  const table = hydratePriceTableWithMarketData(
    toMarketSnapshot(),
    createDefaultPriceTable(tableOptions),
    tableOptions,
  )
  applyCustomPrices(table)
  return table
}

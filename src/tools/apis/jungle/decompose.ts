import { DecomposeCalculator } from "@/tools/calculator/alchemy"

import { showCalcSuccessMessage } from "@/tools/utils/message"
import { useGameStoreOutside } from "@/tools/stores/game"
import { getGameDataApi } from "../game"
import { getUsedPriceOf } from "../price"
import { handlePage, handlePush, handleSearch, handleSort } from "../utils"

/** 查 */
export async function getDataApi(params: any) {
  const store = useGameStoreOutside()
  let profitList: DecomposeCalculator[] = []
  try {
    profitList = store.getDecomposeCache() ?? []
  } catch {
    // 市场数据尚未加载，缓存取值会失败，直接走重新计算
    profitList = []
  }
  if (!profitList.length) {
    await new Promise(resolve => setTimeout(resolve, 300))
    const startTime = Date.now()
    try {
      profitList = profitList.concat(calcProfit())
    } catch (e: any) {
      console.error(e)
    }
    // 价格尚未就绪时会算出空结果，此时不能写缓存，否则会一直读到空缓存
    if (profitList.length) {
      try {
        store.setDecomposeCache(profitList)
      } catch {
        // 市场数据尚未加载，跳过缓存
      }
    }
    showCalcSuccessMessage(startTime)
  }

  return handlePage(handleSort(handleSearch(profitList, params), params), params)
}

function calcProfit() {
  const gameData = getGameDataApi()
  // 所有物品列表
  const list = Object.values(gameData.itemDetailMap)
  const profitList: DecomposeCalculator[] = []
  let noPrice = 0
  let unavailable = 0
  list.filter(item => item.enhancementCosts).forEach((item) => {
    for (let enhanceLevel = 1; enhanceLevel <= 20; enhanceLevel++) {
      if (getUsedPriceOf(item.hrid, enhanceLevel, "ask") === -1) {
        noPrice++
        continue
      }
      let bestProfit = -Infinity
      let bestCal: DecomposeCalculator | undefined
      for (let catalystRank = 0; catalystRank <= 2; ++catalystRank) {
        const c = new DecomposeCalculator({ hrid: item.hrid, enhanceLevel, catalystRank })
        if (!c.available) {
          unavailable++
          continue
        }
        c.run()
        if (c.result.profitPH > bestProfit) {
          bestProfit = c.result.profitPH
          bestCal = c
        }
      }
      bestCal && handlePush(profitList, bestCal)
    }
  })
  return profitList
}

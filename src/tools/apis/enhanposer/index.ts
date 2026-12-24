import { DecomposeCalculator } from "@/tools/calculator/alchemy"
import { EnhanceCalculator } from "@/tools/calculator/enhance"
import { getStorageCalculatorItem } from "@/tools/calculator/utils"
import { WorkflowCalculator } from "@/tools/calculator/workflow"
import { showCalcSuccessMessage } from "@/tools/utils/message"
import { getTrans } from "@/locales"
import { useGameStoreOutside } from "@/tools/stores/game"
import { getGameDataApi } from "../game"

import { getUsedPriceOf } from "../price"
import { handlePage, handlePush, handleSearch, handleSort } from "../utils"

/** 查 */
export async function getEnhanposerDataApi(params: any) {
  let profitList: WorkflowCalculator[] = []
  if (useGameStoreOutside().getEnhanposerCache()) {
    profitList = useGameStoreOutside().getEnhanposerCache()
  } else {
    await new Promise(resolve => setTimeout(resolve, 300))
    const startTime = Date.now()
    try {
      profitList = profitList.concat(calcEnhanceProfit())
    } catch (e: any) {
      console.error(e)
    }
    useGameStoreOutside().setEnhanposerCache(profitList)
    showCalcSuccessMessage(startTime)
  }

  console.log("params", params)
  profitList = profitList.filter(item => params.maxLevel ? (item.calculator as DecomposeCalculator).enhanceLevel <= params.maxLevel : true)
  profitList = profitList.filter(item => params.minLevel ? (item.calculator as DecomposeCalculator).enhanceLevel >= params.minLevel : true)

  return handlePage(handleSort(handleSearch(profitList, params), params), params)
}

function calcEnhanceProfit() {
  const gameData = getGameDataApi()
  // 所有物品列表
  const list = Object.values(gameData.itemDetailMap)
  const profitList: WorkflowCalculator[] = []
  list.filter(item => item.enhancementCosts).forEach((item) => {
    if (getUsedPriceOf(item.hrid, 0, "ask") === -1) {
      return
    }
    for (let enhanceLevel = 1; enhanceLevel <= 20; enhanceLevel++) {
      if (getUsedPriceOf(item.hrid, 0, "ask") === -1) {
        continue
      }

      // 先用近似利润把候选收敛：盈利的组合全留，全都不盈利时只留最优的一个，
      // 避免整页因为「没有一个组合能盈利」而彻底空白
      const candidates: { approx: number, enhancer: EnhanceCalculator, decomposer: DecomposeCalculator }[] = []
      let fallback: { approx: number, enhancer: EnhanceCalculator, decomposer: DecomposeCalculator } | undefined
      for (let protectLevel = (enhanceLevel > 2 ? 2 : enhanceLevel); protectLevel <= enhanceLevel; protectLevel++) {
        const enhancer = new EnhanceCalculator({ enhanceLevel, protectLevel, hrid: item.hrid })
        for (let catalystRank = 0; catalystRank <= 2; catalystRank++) {
          if (!useGameStoreOutside().checkSecret() && item.itemLevel > 1) {
            continue
          }

          const decomposer = new DecomposeCalculator({ enhanceLevel, hrid: item.hrid, catalystRank })
          if (!decomposer.available) {
            continue
          }

          const approx = enhancer.maxProfitApproximate
          if (!Number.isFinite(approx)) {
            continue
          }
          if (approx > 0) {
            candidates.push({ approx, enhancer, decomposer })
          } else if (!fallback || approx > fallback.approx) {
            fallback = { approx, enhancer, decomposer }
          }
        }
      }
      if (!candidates.length && fallback) {
        candidates.push(fallback)
      }

      let bestProfit = -Infinity
      let bestCal: WorkflowCalculator | undefined
      for (const { enhancer, decomposer } of candidates) {
        // protectLevel = enhanceLevel 时表示不用垫子
        const c = new WorkflowCalculator([
          getStorageCalculatorItem(enhancer),
          getStorageCalculatorItem(decomposer)
        ], `${getTrans("强化分解")}+${enhanceLevel}`)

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

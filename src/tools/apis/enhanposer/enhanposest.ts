import { DecomposeCalculator } from "@/tools/calculator/alchemy"
import { EnhanceCalculator, getEnhancelateResult } from "@/tools/calculator/enhance"
import { getStorageCalculatorItem } from "@/tools/calculator/utils"
import { WorkflowCalculator } from "@/tools/calculator/workflow"
import { showCalcSuccessMessage } from "@/tools/utils/message"
import { getTrans } from "@/locales"
import { useGameStoreOutside } from "@/tools/stores/game"
import { getEnhanceTimeCost, getEnhancingEssenceDropTable, getEnhancingRareDropTable, getGameDataApi } from "../game"
import { getTeaIngredientList } from "../player"

import { getUsedPriceOf } from "../price"
import { handlePage, handlePush, handleSearch, handleSort } from "../utils"

/** 查 */
export async function getEnhanposestDataApi(params: any) {
  let profitList: WorkflowCalculator[] = []
  if (useGameStoreOutside().getJungleCache("enhanposest")) {
    profitList = useGameStoreOutside().getJungleCache("enhanposest")
  } else {
    await new Promise(resolve => setTimeout(resolve, 300))
    const startTime = Date.now()
    try {
      profitList = profitList.concat(await calcEnhanceProfit())
    } catch (e: any) {
      console.error(e)
    }
    useGameStoreOutside().setJungleCache(profitList, "enhanposest")
    showCalcSuccessMessage(startTime)
  }

  profitList = profitList.filter(item => params.maxLevel ? (item.calculator as DecomposeCalculator).enhanceLevel <= params.maxLevel : true)
  profitList = profitList.filter(item => params.minLevel ? (item.calculator as DecomposeCalculator).enhanceLevel >= params.minLevel : true)

  return handlePage(handleSort(handleSearch(profitList, params), params), params)
}

interface EnhanceBestMeta {
  originLevel: number
  escapeLevel: number
  protectLevel: number
  catalystRank: number
}

async function calcEnhanceProfit() {
  const gameData = getGameDataApi()
  // 所有物品列表
  const list = Object.values(gameData.itemDetailMap)
  const profitList: WorkflowCalculator[] = []
  const escapeLevels = [-1, 0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
  const originLevels = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]
  const targetLevels = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]
  const enhanceTimeCost = getEnhanceTimeCost()

  // 分片让出主线程，避免长时间同步计算导致页面无响应
  let lastYieldTime = Date.now()
  const yieldIfNeeded = async () => {
    if (Date.now() - lastYieldTime > 16) {
      await new Promise(resolve => setTimeout(resolve, 0))
      lastYieldTime = Date.now()
    }
  }

  for (const item of list) {
    if (!item.enhancementCosts) continue
    await yieldIfNeeded()

    // 与候选组合无关的常量，每件物品只计算一次
    // （强化转移矩阵只与 itemLevel 有关，这里取其垫子选择、动作速率、材料/茶/掉落等）
    const template = new EnhanceCalculator({ hrid: item.hrid, enhanceLevel: 10, protectLevel: 2, originLevel: 5, escapeLevel: -1 })
    const protectionPrice = template.protectionItem.price
    const actionsPH = template.actionsPH

    let matUnit = 0
    let matValid = true
    for (const cost of item.enhancementCosts) {
      const price = getUsedPriceOf(cost.itemHrid, 0, "ask")!
      if (price === -1) matValid = false
      matUnit += cost.count * price
    }

    let teaUnit = 0
    let teaValid = true
    for (const tea of getTeaIngredientList(template)) {
      const price = getUsedPriceOf(tea.hrid, 0, "ask")!
      if (price === -1) teaValid = false
      teaUnit += tea.count * price
    }

    const matUnitTotal = matUnit + teaUnit
    const staticValid = protectionPrice !== -1 && matValid && teaValid

    let dropIncome = 0
    for (const drop of getEnhancingRareDropTable(item, enhanceTimeCost)) {
      const price = getUsedPriceOf(drop.itemHrid, 0, "bid")!
      dropIncome += price * ((drop.minCount + drop.maxCount) / 2) * drop.dropRate * (1 + template.rareRatio)
    }
    for (const drop of getEnhancingEssenceDropTable(item, enhanceTimeCost)) {
      const price = getUsedPriceOf(drop.itemHrid, 0, "bid")!
      dropIncome += price * ((drop.minCount + drop.maxCount) / 2) * drop.dropRate * (1 + template.essenceRatio)
    }

    const bodyPriceCache = new Map<number, number>()
    const getBodyPrice = (level: number) => {
      let price = bodyPriceCache.get(level)
      if (price === undefined) {
        price = getUsedPriceOf(item.hrid, level, "ask")!
        bodyPriceCache.set(level, price)
      }
      return price
    }
    const escapeBidCache = new Map<number, number>()
    const getEscapeBid = (level: number) => {
      let price = escapeBidCache.get(level)
      if (price === undefined) {
        price = getUsedPriceOf(item.hrid, level, "bid")!
        escapeBidCache.set(level, price)
      }
      return price
    }

    for (const enhanceLevel of [...targetLevels].reverse()) {
      await yieldIfNeeded()

      // 预先构造 3 档催化剂的分解计算器（与 WorkflowCalculator 内一致：分解阶段本体价格置 0）
      const decomposers: (DecomposeCalculator | undefined)[] = []
      for (let catalystRank = 0; catalystRank <= 2; catalystRank++) {
        const dec = new DecomposeCalculator({ enhanceLevel, hrid: item.hrid, catalystRank })
        if (dec.available) {
          dec.ingredientPriceConfigList = [{ immutable: true, price: 0, hrid: dec.hrid }]
          dec.run()
          decomposers.push(dec)
        } else {
          decomposers.push(undefined)
        }
      }
      const dec2 = decomposers[2]
      // 催化剂 2 不可用时 maxProfitApproximate 为 -1，所有候选都会被预筛选剔除
      if (!dec2) continue

      const decomposeIncome = dec2.successRate * dec2.productListWithPrice.reduce((acc, product) => acc + product.price * product.count * (product.rate || 1), 0)
      const decomposeCost = dec2.ingredientListWithPrice.slice(1).reduce((acc, ingredient) => acc + ingredient.price * ingredient.count, 0)
      const decMetas = decomposers.map(dec => {
        if (!dec) return undefined
        const targetCount = dec.ingredientList.filter(ingredient => ingredient.hrid === item.hrid).reduce((acc, ingredient) => acc + ingredient.count, 0)
        return {
          valid: dec.valid,
          profitPH: dec.result.profitPH,
          consumePH: dec.result.consumePH,
          targetCount
        }
      })

      const protectStart = enhanceLevel > 2 ? 2 : enhanceLevel
      let bestProfit = -Infinity
      let bestMeta: EnhanceBestMeta | undefined

      for (const originLevel of originLevels) {
        if (originLevel >= enhanceLevel) continue
        const bodyPrice = getBodyPrice(originLevel)
        if (bodyPrice === -1) continue
        for (const escapeLevel of escapeLevels) {
          if (escapeLevel >= originLevel) continue
          for (let protectLevel = protectStart; protectLevel <= enhanceLevel; protectLevel++) {
            const { actions, protects, targetRate, leapRate, escapeRate } = getEnhancelateResult(item, enhanceLevel, originLevel, escapeLevel, protectLevel)
            const successTotal = targetRate + leapRate
            const targetRateOr1 = successTotal || 1
            const realEscapeLevel = escapeLevel === -1 ? -1 : (protectLevel > escapeLevel + 1 ? 0 : escapeLevel)
            const escapeTerm = escapeRate > 0 ? getEscapeBid(realEscapeLevel) * escapeRate : 0

            const costAll = bodyPrice + protectionPrice * protects + actions * matUnitTotal
            const incomeExclBody = escapeTerm + actions * dropIncome
            const maxProfitApproximate = (decomposeIncome * targetRateOr1 + incomeExclBody) * 0.98 - costAll - decomposeCost * targetRateOr1
            if (!(maxProfitApproximate > 0)) continue

            if (!staticValid) {
              if (-1 / 24 > bestProfit) {
                bestProfit = -1 / 24
                bestMeta = { originLevel, escapeLevel, protectLevel, catalystRank: 0 }
              }
              continue
            }

            // 与 WorkflowCalculator 内强化阶段一致：本体产物价格置 0（由分解阶段产出来体现价值）
            const enhanceCost = costAll / actions
            const enhanceIncome = 0.98 * incomeExclBody / actions
            const enhanceProfitPH = (enhanceIncome - enhanceCost) * actionsPH
            const targetOutput = successTotal / actions * actionsPH

            for (let catalystRank = 0; catalystRank <= 2; catalystRank++) {
              const meta = decMetas[catalystRank]
              let profitPH: number
              if (!meta || !meta.valid) {
                profitPH = -1 / 24
              } else {
                const targetInput = meta.targetCount * meta.consumePH
                const sm = targetOutput / targetInput
                const total = 1 + sm
                profitPH = enhanceProfitPH * (1 / total) + meta.profitPH * (sm / total)
              }
              if (profitPH > bestProfit) {
                bestProfit = profitPH
                bestMeta = { originLevel, escapeLevel, protectLevel, catalystRank }
              }
            }
          }
        }
      }

      if (bestMeta) {
        const { originLevel, escapeLevel, protectLevel, catalystRank } = bestMeta
        const enhancer = new EnhanceCalculator({ enhanceLevel, escapeLevel, originLevel, protectLevel, hrid: item.hrid })
        const c = new WorkflowCalculator([
          getStorageCalculatorItem(enhancer),
          getStorageCalculatorItem(new DecomposeCalculator({ enhanceLevel, hrid: item.hrid, catalystRank }))
        ], `+${originLevel} ${getTrans("→")} +${enhanceLevel}`)
        c.run()
        handlePush(profitList, c)
      }
    }
  }
  return profitList
}

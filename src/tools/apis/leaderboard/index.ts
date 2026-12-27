import type * as Leaderboard from "./type"

import type Calculator from "@/tools/calculator"
import type { Action } from "@/tools/types/game"
import { CoinifyCalculator, DecomposeCalculator, TransmuteCalculator } from "@/tools/calculator/alchemy"
import { GatherCalculator } from "@/tools/calculator/gather"
import { ManufactureCalculator } from "@/tools/calculator/manufacture"
import { getStorageCalculatorItem } from "@/tools/calculator/utils"
import { WorkflowCalculator } from "@/tools/calculator/workflow"
import { showCalcSuccessMessage } from "@/tools/utils/message"
import { getTrans, translate } from "@/locales"
import { type StorageCalculatorItem, useFavoriteStoreOutside } from "@/tools/stores/favorite"
import { useGameStoreOutside } from "@/tools/stores/game"
import { getPersonalizedContextSignature, getPlayerLevelOf, hasActivePersonalizedContext } from "../player"
import { getGameDataApi, getGatheringActionsOf } from "../game"
import { handlePage, handlePush, handleSearch, handleSort } from "../utils"

const t = translate
/** 查 */
export async function getLeaderboardDataApi(params: Leaderboard.RequestData) {
  let profitList: Calculator[] = []
  const store = useGameStoreOutside()
  // 勾选个性化且快照上下文有效时使用独立的个性缓存，普通利润排行逻辑保持不变
  const personalized = params.personalized === true && hasActivePersonalizedContext()
  if (personalized) {
    const cacheKey = `${store.marketData!.timestamp}:${getPersonalizedContextSignature()}`
    const cached = store.getPersonalizedLeaderboardCache(cacheKey)
    if (cached) {
      profitList = cached
    } else {
      await new Promise(resolve => setTimeout(resolve, 100))
      const startTime = Date.now()
      try {
        profitList = calcProfit()
        profitList = profitList.concat(calcAllFlowProfit())
      } catch (e: any) {
        console.error(e)
      }
      // 计算异常时不要缓存空结果，否则一次失败会让利润排行长期停留在无数据
      if (profitList.length) {
        store.setPersonalizedLeaderboardCache(profitList, cacheKey)
      }
      showCalcSuccessMessage(startTime)
    }
  } else if (store.getLeaderboardCache()) {
    profitList = store.getLeaderboardCache()
  } else {
    await new Promise(resolve => setTimeout(resolve, 100))
    const startTime = Date.now()
    try {
      profitList = calcProfit()
      profitList = profitList.concat(calcAllFlowProfit())
    } catch (e: any) {
      console.error(e)
    }

    // 计算异常时不要缓存空结果，否则一次失败会让利润排行长期停留在无数据
    if (profitList.length) {
      store.setLeaderBoardCache(profitList)
    }
    showCalcSuccessMessage(startTime)
  }
  profitList.forEach(item => item.favorite = useFavoriteStoreOutside().hasFavorite(item))
  profitList = profitList.filter(item => item.actionLevel >= (params.actionLevel || 0))
  if (params.hideInaccessible) {
    // 当前等级取 getPlayerLevelOf：已计入所选饮料的临时等级加成与工匠茶等行动等级要求提升
    profitList = profitList.filter(item => item.actionLevel <= getPlayerLevelOf(item.action))
  }

  return handlePage(handleSort(handleSearch(profitList, params), params), params)
}

function calcProfit() {
  const gameData = getGameDataApi()
  // 所有物品列表
  const list = Object.values(gameData.itemDetailMap)
  const profitList: Calculator[] = []
  list.forEach((item) => {
    const cList = []
    for (let catalystRank = 0; catalystRank <= 2; catalystRank++) {
      cList.push(new TransmuteCalculator({
        hrid: item.hrid,
        catalystRank
      }))
      cList.push(new DecomposeCalculator({
        hrid: item.hrid,
        catalystRank
      }))
      cList.push(new CoinifyCalculator({
        hrid: item.hrid,
        catalystRank
      }))
    }
    cList.forEach(c => handlePush(profitList, c))
    const projects: [string, Action][] = [
      [getTrans("锻造"), "cheesesmithing"],
      [getTrans("制造"), "crafting"],
      [getTrans("裁缝"), "tailoring"],
      [getTrans("烹饪"), "cooking"],
      [getTrans("冲泡"), "brewing"]
    ]
    for (const [project, action] of projects) {
      const c = new ManufactureCalculator({ hrid: item.hrid, project, action })
      handlePush(profitList, c)
    }
  })

  // 采集类按真实动作分行：同一产物可能来自多个动作（奥秘树 / 远古奥秘树），收益并不相同
  const gatherings: [string, Action][] = [
    [getTrans("挤奶"), "milking"],
    [getTrans("采摘"), "foraging"],
    [getTrans("伐木"), "woodcutting"]
  ]
  for (const [project, action] of gatherings) {
    for (const actionItem of getGatheringActionsOf(action)) {
      // 掉率最高的主掉落作为图标 / id 基准
      const primary = actionItem.dropTable!.reduce((left, right) =>
        (right.dropRate ?? 1) > (left.dropRate ?? 1) ? right : left
      )
      const c = new GatherCalculator({ hrid: primary.itemHrid, project, action, actionHrid: actionItem.hrid })
      handlePush(profitList, c)
    }
  }
  return profitList
}

function calcAllFlowProfit() {
  const gameData = getGameDataApi()
  // 所有物品列表
  const list = Object.values(gameData.itemDetailMap)
  const profitList: Calculator[] = []
  list.forEach((item) => {
    const projects: [string, Action][] = [
      [getTrans("锻造"), "cheesesmithing"],
      [getTrans("制造"), "crafting"],
      [getTrans("裁缝"), "tailoring"],
      [getTrans("烹饪"), "cooking"],
      [getTrans("冲泡"), "brewing"]
    ]
    for (const [project, action] of projects) {
      const configs: StorageCalculatorItem[] = []
      let c = new ManufactureCalculator({ hrid: item.hrid, project, action })
      let actionItem = c.actionItem
      if (!actionItem?.upgradeItemHrid) {
        continue
      }

      while (actionItem && actionItem.upgradeItemHrid) {
        configs.unshift(getStorageCalculatorItem(c))

        if (configs.length > 1) {
          let projectName = t("{0}步{1}", [configs.length, project])
          const otherProject = configs.find(conf => conf.project !== project)
          otherProject && (projectName += t("({0})", [otherProject.project || ""]))
          handlePush(profitList, new WorkflowCalculator(configs, projectName))
        }

        // D4更新后，会出现多步动作中出现不同Action组合的情况
        for (const [project, action] of projects) {
          c = new ManufactureCalculator({ hrid: actionItem.upgradeItemHrid, project, action })
          if (c.actionItem) {
            break
          }
        }

        actionItem = c.actionItem
      }
      configs.unshift(getStorageCalculatorItem(c))

      let projectName = t("{0}步{1}", [configs.length, project])
      const otherProject = configs.find(conf => conf.project !== project)
      otherProject && (projectName += t("({0})", [otherProject.project || ""]))
      handlePush(profitList, new WorkflowCalculator(configs, projectName))
    }
  })
  return profitList
}

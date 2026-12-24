import type { GameData } from "@/tools/types/game"
import { getGameDataApi } from "@/tools/apis/game"
import { bindGameData } from "./dataBinding.js"

/**
 * vendor 计算模块（移植自 MWICombatSimulator）在导入时读取游戏数据快照。
 * 数据没就绪时导入会绑到空快照且之后不会自动刷新，所以这里必须先等到非空再导入。
 */
let bound = false
let bridgePromise: Promise<any> | null = null
let dungeonPromise: Promise<any> | null = null
let priceTablePromise: Promise<any> | null = null

function waitForGameData(timeoutMs = 30000) {
  return new Promise<GameData | null>((resolve) => {
    const startedAt = Date.now()
    const tick = () => {
      const gameData = getGameDataApi() as GameData | null
      if (gameData) {
        resolve(gameData)
        return
      }
      if (Date.now() - startedAt >= timeoutMs) {
        resolve(null)
        return
      }
      window.setTimeout(tick, 200)
    }
    tick()
  })
}

async function ensureBridge() {
  if (!bound) {
    const gameData = await waitForGameData()
    if (!gameData) {
      throw new Error("game-data-not-ready")
    }
    bindGameData(gameData)
    bound = true
  }
  if (!bridgePromise) {
    bridgePromise = import("./gameDataBridge.js")
  }
  return bridgePromise
}

export async function loadDungeonCalculator() {
  await ensureBridge()
  if (!dungeonPromise) {
    dungeonPromise = import("./dungeonProfitCalculator.js")
  }
  return dungeonPromise
}

export async function loadPriceTableBuilder() {
  await ensureBridge()
  if (!priceTablePromise) {
    priceTablePromise = import("./priceTable.js")
  }
  return priceTablePromise
}

/** 生活技能计算需要发给 Worker 的技能索引与经验表 */
export async function getSkillingRuntime() {
  const bridge = await ensureBridge()
  return {
    levelExperienceTable: bridge.levelExperienceTable as number[],
    skillingIndex: bridge.skillingData
  }
}

import type { GameData } from "@/tools/types/game"
import { getGameDataApi } from "@/tools/apis/game"
import { bindGameData, getBoundGameData } from "./dataBinding.js"

/**
 * vendor 计算模块（移植自 MWICombatSimulator）在导入时读取游戏数据快照。
 * 数据没就绪时导入会绑到空快照且之后不会自动刷新，所以这里必须先等到非空再导入。
 */
let bound = false
let bridgePromise: Promise<any> | null = null
let dungeonPromise: Promise<any> | null = null
let priceTablePromise: Promise<any> | null = null

function isGameDataReady(value: GameData | null | undefined) {
  if (!value) {
    return false
  }
  const itemDetailMap = (value as Record<string, any>).itemDetailMap
  const experienceTable = (value as Record<string, any>).levelExperienceTable
  return (
    Boolean(itemDetailMap) &&
    Object.keys(itemDetailMap as Record<string, unknown>).length > 0 &&
    Array.isArray(experienceTable) &&
    experienceTable.length > 1
  )
}

function waitForGameData(timeoutMs = 30000) {
  return new Promise<GameData | null>((resolve) => {
    const startedAt = Date.now()
    const tick = () => {
      const gameData = getGameDataApi() as GameData | null
      // 商店初始化时 gameData 可能是空对象，仅判断非 null 会绑到空快照且之后不再重绑
      if (isGameDataReady(gameData)) {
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

/** 本地 localStorage 里可能缓存着旧结构的 data.json（缺经验表等字段），直接取一份完整的 */
async function fetchFullGameData() {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/data.json`)
    if (!response.ok) {
      return null
    }
    return (await response.json()) as GameData
  } catch {
    return null
  }
}

async function ensureBridge() {
  if (!bound) {
    const cached = getGameDataApi() as GameData | null
    let gameData: GameData | null = isGameDataReady(cached) ? cached : null
    if (!gameData) {
      const [fromStore, fromFetch] = await Promise.all([waitForGameData(8000), fetchFullGameData()])
      gameData = isGameDataReady(fromStore) ? fromStore : fromFetch
    }
    if (!isGameDataReady(gameData)) {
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
  const bound = getBoundGameData() as Record<string, any> | null
  // 经验表优先取已绑定的原始数据：bridge 模块若被提前求值会拿到空表
  const levelExperienceTable = (bound?.levelExperienceTable || bridge.levelExperienceTable) as number[]
  if (!Array.isArray(levelExperienceTable) || levelExperienceTable.length < 2) {
    // 缺经验表时规划器会把起始等级当成 1 级，静默算出 0 经验，宁可直接报错
    throw new Error("level-experience-table-missing")
  }
  return {
    levelExperienceTable,
    skillingIndex: bridge.skillingData
  }
}

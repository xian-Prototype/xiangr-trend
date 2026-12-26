/**
 * 参考站（MWICombatSimulator v3.3.1）食物优化器内核桥接。
 *
 * 参考站的搜索、剪枝与模拟全部落在 services/ 与 stores/ 的纯 JS 里（不依赖 Tailwind、
 * i18next、vue-router），因此本站页面直接复用这一层，只把 UI 按 tool-* 风格重写。
 * 所有 `@/ref/...` 的引用集中在本文件，页面侧不直接触碰参考站源码。
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable perfectionist/sort-imports */
// @ts-ignore 参考站源码为纯 JS，保持原样不做类型约束
import { useSimulatorStore } from "@/ref/stores/simulatorStore.js"
// @ts-ignore
import { foodOptimizerBusy } from "@/ref/stores/simulatorFoodOptimizerActions.js"
// @ts-ignore
import {
  FOOD_OPTIMIZER_MAX_LOCKED_SLOTS,
  FOOD_OPTIMIZER_MAX_ROUNDS,
  FOOD_OPTIMIZER_MAX_STEP_PERCENT,
  FOOD_OPTIMIZER_MIN_ROUNDS,
  FOOD_OPTIMIZER_MIN_STEP_PERCENT,
  FOOD_OPTIMIZER_SEARCH_MODE_COMPLETE,
  FOOD_OPTIMIZER_SEARCH_MODE_TOP10,
  getFoodOptimizerItems,
  isValidFoodOptimizerSettings,
  normalizeFoodOptimizerZeroDeaths
} from "@/ref/services/foodOptimizerDomain.js"
// @ts-ignore
import { snapshotFoodOptimizerInput } from "@/ref/services/foodOptimizerSnapshot.js"
// @ts-ignore
import { resolveMarketPrice } from "@/ref/services/marketPriceService.js"
// @ts-ignore
import { ONE_HOUR } from "@/ref/services/simulationDomain.js"
// @ts-ignore
import { getDefaultTriggerDtosForHrid } from "@/ref/services/triggerMapper.js"

export interface FoodOptimizerStore {
  [key: string]: any
}

/** 取参考站模拟器 store（与本站 Store 并存：名字不冲突，状态各存各的 localStorage 键） */
export function getFoodOptimizerStore(): FoodOptimizerStore {
  return useSimulatorStore()
}

export {
  FOOD_OPTIMIZER_MAX_LOCKED_SLOTS,
  FOOD_OPTIMIZER_MAX_ROUNDS,
  FOOD_OPTIMIZER_MAX_STEP_PERCENT,
  FOOD_OPTIMIZER_MIN_ROUNDS,
  FOOD_OPTIMIZER_MIN_STEP_PERCENT,
  FOOD_OPTIMIZER_SEARCH_MODE_COMPLETE,
  FOOD_OPTIMIZER_SEARCH_MODE_TOP10,
  foodOptimizerBusy,
  getDefaultTriggerDtosForHrid,
  getFoodOptimizerItems,
  isValidFoodOptimizerSettings,
  normalizeFoodOptimizerZeroDeaths,
  ONE_HOUR,
  resolveMarketPrice,
  snapshotFoodOptimizerInput
}

/**
 * 把本站角色快照文本转成参考站导入器认得的载荷。
 *
 * 本站油猴脚本写入的快照形如 `{ source, type, capturedAt, payload: <游戏角色数据> }`，
 * 参考站 importSoloConfig 只认顶层带 characterItems / characterSkills / sharableCharacter
 * 的载荷，因此这里剥掉外层包装；已经是参考站原生格式的文本原样返回。
 */
export function unwrapStationSnapshot(text: string): string | null {
  const raw = String(text || "").trim()
  if (!raw) {
    return null
  }
  let parsed: any
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== "object") {
    return null
  }
  const payload = parsed.payload
  if (payload && typeof payload === "object") {
    if (Array.isArray(payload.characterItems) || Array.isArray(payload.characterSkills)) {
      return JSON.stringify(payload)
    }
    if (payload.profile && typeof payload.profile === "object") {
      return JSON.stringify(payload.profile)
    }
  }
  if (Array.isArray(parsed.characterItems) || Array.isArray(parsed.characterSkills)) {
    return raw
  }
  if (parsed.profile && typeof parsed.profile === "object") {
    return JSON.stringify(parsed.profile)
  }
  if (parsed.sharableCharacter) {
    return raw
  }
  return null
}

/** 把优化目标写进参考站 store（区域 / 难度 / 模拟时长） */
export function applyOptimizerTarget(
  store: FoodOptimizerStore,
  target: { zoneHrid: string, difficultyTier: number, hours: number }
) {
  const settings = store.simulationSettings
  if (!settings) {
    return
  }
  settings.mode = "zone"
  settings.useDungeon = false
  if (target.zoneHrid) {
    settings.zoneHrid = target.zoneHrid
  }
  settings.difficultyTier = Math.max(0, Math.floor(Number(target.difficultyTier) || 0))
  const hours = Number(target.hours)
  settings.simulationTimeHours = Number.isFinite(hours) && hours > 0 ? hours : 24
  store.normalizeDifficulty?.()
}

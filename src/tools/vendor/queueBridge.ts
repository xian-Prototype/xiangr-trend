/**
 * 参考站（MWICombatSimulator v3.3.1）队列运行器内核桥接。
 *
 * 队列的基准聚合、价格确认、变体拆分与评分全部落在参考站的 services/ 与 stores/ 纯 JS 里
 * （不依赖 Tailwind / i18next / vue-router），本站页面直接复用这一层，只把 UI 按
 * tool-* 风格重写。所有 `@/ref/...` 引用集中在本文件，页面侧不直接触碰参考站源码。
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable perfectionist/sort-imports */
// @ts-ignore 参考站源码为纯 JS，保持原样不做类型约束
import { useSimulatorStore } from "@/ref/stores/simulatorStore.js"
// @ts-ignore
import { RUN_SCOPE_SINGLE } from "@/ref/services/simulationDomain.js"
// @ts-ignore
import {
  normalizeBaselineSaleSide,
  QUEUE_MULTI_ROUND_MAX_ROUNDS,
  QUEUE_MULTI_ROUND_MIN_ROUNDS
} from "@/ref/services/queueScoring.js"
// @ts-ignore
import {
  QUEUE_PRICE_METHOD_LEFT1,
  QUEUE_PRICE_METHOD_MANUAL,
  QUEUE_PRICE_METHOD_MIRROR,
  QUEUE_PRICE_METHOD_RIGHT1
} from "@/ref/services/queueUpgradeCost.js"
// @ts-ignore
import {
  computeQueueChangeSummary,
  deriveQueueVariantNameFromLabels
} from "@/ref/services/queueVariants.js"
// @ts-ignore
import { EQUIPMENT_SLOT_KEYS, LEVEL_KEYS } from "@/ref/shared/playerConfig.js"
// @ts-ignore
import {
  constrainEditedQueuePerformanceWeights,
  resolveQueuePerformanceSubweights
} from "@/ref/shared/queuePerformanceWeights.js"
// @ts-ignore
import { buildChangedEquipmentKeys, buildSelectionKey } from "@/ref/services/queuePriceSelection.js"

export interface QueueStore {
  [key: string]: any
}

/** 取参考站模拟器 store（与本站 Pinia 并存：store id `simulator` 不与本站冲突） */
export function getQueueStore(): QueueStore {
  return useSimulatorStore()
}

export {
  buildChangedEquipmentKeys,
  buildSelectionKey,
  computeQueueChangeSummary,
  constrainEditedQueuePerformanceWeights,
  deriveQueueVariantNameFromLabels,
  EQUIPMENT_SLOT_KEYS,
  LEVEL_KEYS,
  normalizeBaselineSaleSide,
  QUEUE_MULTI_ROUND_MAX_ROUNDS,
  QUEUE_MULTI_ROUND_MIN_ROUNDS,
  QUEUE_PRICE_METHOD_LEFT1,
  QUEUE_PRICE_METHOD_MANUAL,
  QUEUE_PRICE_METHOD_MIRROR,
  QUEUE_PRICE_METHOD_RIGHT1,
  resolveQueuePerformanceSubweights,
  RUN_SCOPE_SINGLE
}

/** 把队列目标场景与模拟时长写进参考站 store（普通区域或地下城 + 难度 + 小时数） */
export function applyQueueTarget(
  store: QueueStore,
  target: { useDungeon: boolean, targetHrid: string, difficultyTier: number, simulationTimeHours: number }
) {
  const settings = store.simulationSettings
  if (!settings) {
    return
  }
  settings.mode = "zone"
  settings.useDungeon = Boolean(target.useDungeon)
  if (target.useDungeon) {
    settings.dungeonHrid = target.targetHrid
  } else {
    settings.zoneHrid = target.targetHrid
  }
  settings.difficultyTier = Math.max(0, Math.floor(Number(target.difficultyTier) || 0))
  settings.simulationTimeHours = Math.max(1, Math.floor(Number(target.simulationTimeHours) || 24))
  store.normalizeDifficulty?.()
}

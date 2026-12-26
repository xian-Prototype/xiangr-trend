/**
 * 参考站（MWICombatSimulator v3.3.1）触发器优化器内核桥接。
 *
 * 候选生成、评分、搜索与复验全部落在参考站的 services/ 与 stores/ 纯 JS 里
 * （不依赖 Tailwind / i18next / vue-router），本站页面直接复用这一层，只把 UI 按
 * tool-* 风格重写。所有 `@/ref/...` 引用集中在本文件，页面侧不直接触碰参考站源码。
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable perfectionist/sort-imports */
// @ts-ignore 参考站源码为纯 JS，保持原样不做类型约束
import { useSimulatorStore } from "@/ref/stores/simulatorStore.js"
// @ts-ignore
import {
  snapshotTriggerOptimizerInput,
  triggerOptimizerBusy
} from "@/ref/stores/simulatorTriggerOptimizerActions.js"
// @ts-ignore
import {
  ABILITY_SLOT_COUNT,
  isAbilitySlotActive
} from "@/ref/services/triggerOptimizerCandidates.js"
// @ts-ignore
import {
  getTriggerOptimizerPresetSettings,
  isValidTriggerOptimizerSettings,
  normalizeTriggerOptimizerSettings,
  resolveTriggerOptimizerPresetId,
  TRIGGER_OPTIMIZER_DEFAULT_OBJECTIVE_WEIGHTS,
  TRIGGER_OPTIMIZER_MAX_CANDIDATE_LIMIT,
  TRIGGER_OPTIMIZER_MAX_MAX_ROUNDS,
  TRIGGER_OPTIMIZER_MAX_ROUNDS,
  TRIGGER_OPTIMIZER_MAX_SIMULATION_HOURS,
  TRIGGER_OPTIMIZER_METRIC_KEYS,
  TRIGGER_OPTIMIZER_MIN_CANDIDATE_LIMIT,
  TRIGGER_OPTIMIZER_MIN_MAX_ROUNDS,
  TRIGGER_OPTIMIZER_MIN_ROUNDS,
  TRIGGER_OPTIMIZER_MIN_SIMULATION_HOURS,
  TRIGGER_OPTIMIZER_PRESET_CUSTOM,
  TRIGGER_OPTIMIZER_PRESET_FAST,
  TRIGGER_OPTIMIZER_PRESET_FINE,
  TRIGGER_OPTIMIZER_PRESET_STANDARD
} from "@/ref/services/triggerOptimizerDomain.js"
// @ts-ignore
import { isTriggerOptimizerResultRejected } from "@/ref/services/triggerOptimizerScoring.js"
// @ts-ignore
import {
  buildNetMetricRows,
  netMetricSignificanceKey,
  resolveBestTriggers,
  resolveOriginalTriggers
} from "@/ref/ui/components/triggerOptimizerText.js"
// @ts-ignore
import { RUN_SCOPE_SINGLE } from "@/ref/services/simulationDomain.js"

export interface TriggerOptimizerStore {
  [key: string]: any
}

/** 取参考站模拟器 store（与本站 Pinia 并存：store id `simulator` 不与本站冲突） */
export function getTriggerOptimizerStore(): TriggerOptimizerStore {
  return useSimulatorStore()
}

export {
  ABILITY_SLOT_COUNT,
  buildNetMetricRows,
  getTriggerOptimizerPresetSettings,
  isAbilitySlotActive,
  isTriggerOptimizerResultRejected,
  isValidTriggerOptimizerSettings,
  netMetricSignificanceKey,
  normalizeTriggerOptimizerSettings,
  resolveBestTriggers,
  resolveOriginalTriggers,
  resolveTriggerOptimizerPresetId,
  RUN_SCOPE_SINGLE,
  snapshotTriggerOptimizerInput,
  TRIGGER_OPTIMIZER_DEFAULT_OBJECTIVE_WEIGHTS,
  TRIGGER_OPTIMIZER_MAX_CANDIDATE_LIMIT,
  TRIGGER_OPTIMIZER_MAX_MAX_ROUNDS,
  TRIGGER_OPTIMIZER_MAX_ROUNDS,
  TRIGGER_OPTIMIZER_MAX_SIMULATION_HOURS,
  TRIGGER_OPTIMIZER_METRIC_KEYS,
  TRIGGER_OPTIMIZER_MIN_CANDIDATE_LIMIT,
  TRIGGER_OPTIMIZER_MIN_MAX_ROUNDS,
  TRIGGER_OPTIMIZER_MIN_ROUNDS,
  TRIGGER_OPTIMIZER_MIN_SIMULATION_HOURS,
  TRIGGER_OPTIMIZER_PRESET_CUSTOM,
  TRIGGER_OPTIMIZER_PRESET_FAST,
  TRIGGER_OPTIMIZER_PRESET_FINE,
  TRIGGER_OPTIMIZER_PRESET_STANDARD,
  triggerOptimizerBusy
}

/** 把优化目标场景写进参考站 store（普通区域或地下城 + 难度），与食物/预算优化器同款 */
export function applyTriggerTarget(
  store: TriggerOptimizerStore,
  target: { useDungeon: boolean, targetHrid: string, difficultyTier: number }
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
  store.normalizeDifficulty?.()
}

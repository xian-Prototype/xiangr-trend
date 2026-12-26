/**
 * 参考站（MWICombatSimulator v3.3.1）预算优化器内核桥接。
 *
 * 搜索、剪枝、配对评估与模拟全部落在参考站的 services/ 与 stores/ 纯 JS 里（不依赖
 * Tailwind / i18next / vue-router），本站页面直接复用这一层，只把 UI 按 tool-* 风格重写。
 * 所有 `@/ref/...` 引用集中在本文件，页面侧不直接触碰参考站源码。
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable perfectionist/sort-imports */
// @ts-ignore 参考站源码为纯 JS，保持原样不做类型约束
import { useSimulatorStore } from "@/ref/stores/simulatorStore.js"
// @ts-ignore
import { budgetOptimizerBusy } from "@/ref/stores/simulatorBudgetOptimizerActions.js"
// @ts-ignore
import {
  BUDGET_OPTIMIZER_DEFAULT_BAND_RATIO,
  BUDGET_OPTIMIZER_MAX_BAND_RATIO,
  BUDGET_OPTIMIZER_MAX_CHAIN_STEPS,
  BUDGET_OPTIMIZER_MAX_MAX_LEVEL_UP,
  BUDGET_OPTIMIZER_MAX_SIMULATION_HOURS,
  BUDGET_OPTIMIZER_MIN_CHAIN_STEPS,
  BUDGET_OPTIMIZER_MIN_MAX_LEVEL_UP,
  BUDGET_OPTIMIZER_MIN_SIMULATION_HOURS,
  BUDGET_OPTIMIZER_OBJECTIVE_DPS,
  BUDGET_OPTIMIZER_OBJECTIVE_PROFIT,
  BUDGET_OPTIMIZER_OBJECTIVE_XP,
  BUDGET_OPTIMIZER_PRESET_FAST,
  BUDGET_OPTIMIZER_PRESET_FINE,
  BUDGET_OPTIMIZER_PRESET_STANDARD,
  BUDGET_OPTIMIZER_STEP_CANDIDATES_LIMIT,
  BUDGET_OPTIMIZER_STEP_LIMIT_MODE_CUSTOM,
  BUDGET_OPTIMIZER_STEP_LIMIT_MODE_PRESET,
  BUDGET_OPTIMIZER_STEP_LIMIT_MODE_UNLIMITED,
  BUDGET_OPTIMIZER_STEP_LIMIT_PRESETS,
  isValidBudgetOptimizerSettings,
  resolveBudgetHigh,
  resolveBudgetObjectiveMetricKey
} from "@/ref/services/budgetOptimizerDomain.js"
// @ts-ignore
import {
  BUDGET_OPTIMIZER_EVIDENCE_BAND_FREE,
  BUDGET_OPTIMIZER_STOP_CANCELLED,
  BUDGET_OPTIMIZER_STOP_EXHAUSTED,
  BUDGET_OPTIMIZER_STOP_SIGNIFICANCE,
  BUDGET_OPTIMIZER_STOP_STEP_LIMIT,
  resolveBudgetEvidenceBand
} from "@/ref/services/budgetOptimizerSearch.js"
// @ts-ignore
import { RUN_SCOPE_SINGLE } from "@/ref/services/simulationDomain.js"

export interface BudgetOptimizerStore {
  [key: string]: any
}

/** 取参考站模拟器 store（与本站 Pinia 并存：store id `simulator` 不与本站冲突） */
export function getBudgetOptimizerStore(): BudgetOptimizerStore {
  return useSimulatorStore()
}

export {
  BUDGET_OPTIMIZER_DEFAULT_BAND_RATIO,
  BUDGET_OPTIMIZER_EVIDENCE_BAND_FREE,
  BUDGET_OPTIMIZER_MAX_BAND_RATIO,
  BUDGET_OPTIMIZER_MAX_CHAIN_STEPS,
  BUDGET_OPTIMIZER_MAX_MAX_LEVEL_UP,
  BUDGET_OPTIMIZER_MAX_SIMULATION_HOURS,
  BUDGET_OPTIMIZER_MIN_CHAIN_STEPS,
  BUDGET_OPTIMIZER_MIN_MAX_LEVEL_UP,
  BUDGET_OPTIMIZER_MIN_SIMULATION_HOURS,
  BUDGET_OPTIMIZER_OBJECTIVE_DPS,
  BUDGET_OPTIMIZER_OBJECTIVE_PROFIT,
  BUDGET_OPTIMIZER_OBJECTIVE_XP,
  BUDGET_OPTIMIZER_PRESET_FAST,
  BUDGET_OPTIMIZER_PRESET_FINE,
  BUDGET_OPTIMIZER_PRESET_STANDARD,
  BUDGET_OPTIMIZER_STEP_CANDIDATES_LIMIT,
  BUDGET_OPTIMIZER_STEP_LIMIT_MODE_CUSTOM,
  BUDGET_OPTIMIZER_STEP_LIMIT_MODE_PRESET,
  BUDGET_OPTIMIZER_STEP_LIMIT_MODE_UNLIMITED,
  BUDGET_OPTIMIZER_STEP_LIMIT_PRESETS,
  BUDGET_OPTIMIZER_STOP_CANCELLED,
  BUDGET_OPTIMIZER_STOP_EXHAUSTED,
  BUDGET_OPTIMIZER_STOP_SIGNIFICANCE,
  BUDGET_OPTIMIZER_STOP_STEP_LIMIT,
  budgetOptimizerBusy,
  isValidBudgetOptimizerSettings,
  resolveBudgetEvidenceBand,
  resolveBudgetHigh,
  resolveBudgetObjectiveMetricKey,
  RUN_SCOPE_SINGLE
}

/** 把优化目标场景写进参考站 store（普通区域或地下城，单选 + 难度） */
export function applyBudgetTarget(
  store: BudgetOptimizerStore,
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

/** 结果里用到的展示名称来源（本站自带的游戏数据索引） */
export { abilityDetailMap, actionDetailMap, equipmentTypeDetailMap, houseRoomDetailMap, itemDetailMap } from "@/tools/vendor/combat/combatDataBridge.js"

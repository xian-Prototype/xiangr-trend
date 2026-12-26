import { getCombatRuntime, loadPriceTableBuilder } from "./load"
import type { CombatExtraBuffs, CombatLoadoutOverride, CombatPricingOptions, CombatTriggerRule } from "./combatClient"

/**
 * 刷图推荐（参考实现 AdvisorPage）主线程入口。
 *
 * 算法全部来自参考实现：候选集由 advisorDomain.buildAdvisorCandidates 生成，
 * 逐候选指标由 advisorDomain.summarizeAdvisorTargetResult（在 Worker 内，见
 * combatWorker 的 advisor 消息）计算，排名/顶卡由 advisorScoring 负责。这里只做
 * 「按并行度切候选 → 派发 Worker → 汇总逐轮指标 → 调用参考实现排名」的编排。
 */

export interface AdvisorFilters {
  includeGroupZones: boolean
  includeSoloZones: boolean
  refineTopEnabled: boolean
  refineTopCount: number
  refineRounds: number
  quickRounds: number
  dropItemHrids: string[]
  dropItemWeights: Record<string, number>
}

/** 与战斗模拟同口径的「本次扫描使用谁的角色/配装」输入 */
export interface AdvisorCombatInput {
  snapshot: Record<string, any> | null
  partySnapshots?: Record<string, any>[]
  extra: CombatExtraBuffs
  pricing: CombatPricingOptions
  combatScrollsEnabled: boolean
  combatScrolls?: Record<string, number | null>
  guildBuffLevels?: Record<string, number>
  houseRoomLevels?: Record<string, number>
  achievementStates?: Record<string, boolean>
  triggerOverrides?: Record<string, CombatTriggerRule[]>
  loadoutId?: string
  combatLoadout?: CombatLoadoutOverride | null
  partyLoadouts?: Array<CombatLoadoutOverride | null>
}

export interface AdvisorScanOptions {
  filters: AdvisorFilters
  goalPreset: string
  customWeights: Record<string, number>
  ironcowWeights: Record<string, number>
  simulationMinutes: number
  /** 并行 Worker 数（每个 Worker 顺序跑自己那一份候选） */
  parallel: number
  combat: AdvisorCombatInput
  seed?: number
  onProgress?: (progress: AdvisorProgress) => void
}

export interface AdvisorProgress {
  phase: "quick" | "refine"
  completed: number
  total: number
  /** 当前阶段已完成候选的粗排/精算行（含未排序状态，供页面增量渲染） */
  quickRows?: AdvisorRow[]
  refinedRows?: AdvisorRow[]
}

export interface AdvisorRow {
  id: string
  targetType: "zone"
  category: string
  targetHrid: string
  targetName: string
  difficultyTier: number
  profitPerHour: number
  xpPerHour: number
  killsPerHour: number
  deathsPerHour: number
  dropsPerHour: number
  efficiencyPerHour: number
  weightedDropsPerHour: number
  productionHoursPerCombatHour: number
  totalHoursPerCombatHour: number
  dropRatesByItem: Record<string, number>
  consumablesByItem: Record<string, any>
  unproducibleConsumableHrids: string[]
  normalizedMetrics: Record<string, number>
  finalScore: number
  isRefined: boolean
  refineRounds: number
  successfulRounds: number
  [key: string]: any
}

export interface AdvisorScanResult {
  rows: AdvisorRow[]
  quickRows: AdvisorRow[]
  refinedRows: AdvisorRow[]
  topCards: Record<string, any>
  elapsedMs: number
  failedCount: number
  candidateCount: number
}

interface AdvisorTarget {
  id: string
  zoneHrid: string
  difficultyTier: number
}

let activeWorkers: Worker[] = []
let activeFinishers: Array<() => void> = []
let cancelRequested = false

export function cancelAdvisorScan() {
  cancelRequested = true
  const workers = activeWorkers
  const finishers = activeFinishers
  activeWorkers = []
  activeFinishers = []
  for (const worker of workers) {
    worker.terminate()
  }
  // Worker 被 terminate 后不会再有消息，必须主动收尾，否则调用方会永久等待
  for (const finish of finishers) {
    finish()
  }
}

function chunkTargets(targets: AdvisorTarget[], parts: number): AdvisorTarget[][] {
  if (parts <= 1) {
    return [targets]
  }
  const slices: AdvisorTarget[][] = Array.from({ length: parts }, () => [])
  targets.forEach((target, index) => {
    slices[index % parts].push(target)
  })
  return slices.filter((slice) => slice.length > 0)
}

function buildWorkerPayload(options: {
  data: any
  priceTable: any
  targets: AdvisorTarget[]
  rounds: number
  simulationMinutes: number
  seed: number
  combat: AdvisorCombatInput
  dropItemHrids: string[]
  dropItemWeights: Record<string, number>
}) {
  return {
    type: "advisor",
    data: options.data,
    payload: {
      targets: options.targets,
      rounds: options.rounds,
      simulationMinutes: options.simulationMinutes,
      seed: options.seed,
      snapshot: options.combat.snapshot,
      partySnapshots: options.combat.partySnapshots || [],
      extra: options.combat.extra,
      pricing: options.combat.pricing,
      priceTable: options.priceTable,
      combatScrollsEnabled: options.combat.combatScrollsEnabled,
      combatScrolls: options.combat.combatScrolls || {},
      guildBuffLevels: options.combat.guildBuffLevels || {},
      houseRoomLevels: options.combat.houseRoomLevels || {},
      achievementStates: options.combat.achievementStates || {},
      triggerOverrides: options.combat.triggerOverrides || {},
      loadoutId: options.combat.loadoutId || "",
      combatLoadout: options.combat.combatLoadout || null,
      partyLoadouts: options.combat.partyLoadouts || [],
      metricPlayerId: "1",
      dropItemHrids: options.dropItemHrids,
      dropItemWeights: options.dropItemWeights
    }
  }
}

/** 跑一批目标（每目标 rounds 轮），逐目标回传逐轮指标 */
async function scanOnce(options: {
  targets: AdvisorTarget[]
  rounds: number
  simulationMinutes: number
  parallel: number
  seed: number
  combat: AdvisorCombatInput
  dropItemHrids: string[]
  dropItemWeights: Record<string, number>
  onTarget: (id: string, roundMetrics: any[], errors: string[]) => void
  onProgress: (done: number, total: number) => void
}): Promise<{ failedCount: number }> {
  if (options.targets.length === 0) {
    return { failedCount: 0 }
  }
  const runtime = await getCombatRuntime()
  if (!runtime.gameData) {
    throw new Error("game-data-not-ready")
  }
  const priceTableModule = await loadPriceTableBuilder()
  const priceTable = priceTableModule.buildPriceTable({
    nonTradableValuation: options.combat.pricing.nonTradableValuation,
    taxMode: options.combat.pricing.taxMode
  })

  const slices = chunkTargets(options.targets, Math.max(1, Math.min(options.parallel, options.targets.length)))
  let done = 0
  let failedCount = 0
  const total = options.targets.length

  await Promise.all(
    slices.map(
      (slice, sliceIndex) =>
        new Promise<void>((resolve, reject) => {
          if (cancelRequested) {
            resolve()
            return
          }
          const worker = new Worker(new URL("./combat/combatWorker.js", import.meta.url), { type: "module" })
          activeWorkers.push(worker)
          let settled = false
          const finish = (error?: Error) => {
            if (settled) {
              return
            }
            settled = true
            worker.terminate()
            activeWorkers = activeWorkers.filter((item) => item !== worker)
            activeFinishers = activeFinishers.filter((item) => item !== onCancel)
            if (error) {
              reject(error)
            } else {
              resolve()
            }
          }
          // 取消时由 cancelAdvisorScan 调用：Worker 已 terminate，不会再收到 done 消息
          const onCancel = () => finish()
          activeFinishers.push(onCancel)
          worker.onmessage = (event: MessageEvent) => {
            const message = event.data || {}
            if (message.type === "advisor-progress") {
              const results = Array.isArray(message.results) ? message.results : []
              for (const result of results) {
                const roundMetrics = Array.isArray(result.roundMetrics) ? result.roundMetrics : []
                const errors = Array.isArray(result.errors) ? result.errors : []
                if (roundMetrics.length === 0) {
                  failedCount += 1
                }
                options.onTarget(String(result.id || ""), roundMetrics, errors)
              }
              done += 1
              options.onProgress(done, total)
            } else if (message.type === "advisor-done") {
              finish()
            } else if (message.type === "advisor-error") {
              finish(new Error(String(message.message || "advisor scan failed")))
            }
          }
          worker.onerror = (event: ErrorEvent) => {
            finish(new Error(event.message || "advisor scan failed"))
          }
          worker.postMessage(
            buildWorkerPayload({
              data: runtime.gameData,
              priceTable,
              targets: slice,
              rounds: options.rounds,
              simulationMinutes: options.simulationMinutes,
              seed: options.seed + sliceIndex * 7919,
              combat: options.combat,
              dropItemHrids: options.dropItemHrids,
              dropItemWeights: options.dropItemWeights
            })
          )
        })
    )
  )

  return { failedCount }
}

/** 参考实现的排名入口（buildAdvisorTopCards / rankAdvisorRows 来自 vendor 的 advisorScoring） */
async function rankRows(options: {
  goalPreset: string
  customWeights: Record<string, number>
  ironcowWeights: Record<string, number>
  quickRows: AdvisorRow[]
  refinedRows: AdvisorRow[]
}): Promise<{ quickRows: AdvisorRow[]; refinedRows: AdvisorRow[]; rows: AdvisorRow[]; topCards: Record<string, any> }> {
  const scoring: any = await import("./combat/services/advisorScoring.js")
  const goalPreset = scoring.normalizeAdvisorGoalPreset(options.goalPreset)
  const rankOptions = {
    goalPreset,
    customWeights: scoring.normalizeAdvisorWeights(options.customWeights, "balanced"),
    ironcowWeights: scoring.normalizeIroncowWeights(options.ironcowWeights)
  }
  const rankedQuick = scoring.rankAdvisorRows(options.quickRows, rankOptions) as AdvisorRow[]
  const quickRankById = new Map(rankedQuick.map((row, index) => [row.id, index + 1]))
  const rankedRefined = scoring.rankAdvisorRows(options.refinedRows, { ...rankOptions, quickRankById }) as AdvisorRow[]
  const rows = rankedRefined.length > 0 ? rankedRefined : rankedQuick
  const topCards = scoring.buildAdvisorTopCards(rows, { preset: goalPreset }) as Record<string, any>
  return { quickRows: rankedQuick, refinedRows: rankedRefined, rows, topCards }
}

export async function runAdvisorScan(options: AdvisorScanOptions): Promise<AdvisorScanResult> {
  if (!options.combat.snapshot) {
    throw new Error("snapshot-required")
  }
  cancelRequested = false
  const startedAt = Date.now()
  // 参考实现的计算模块在导入时读取游戏数据索引，必须先完成数据绑定。
  await getCombatRuntime()
  const domain: any = await import("./combat/services/advisorDomain.js")

  const filters = domain.normalizeAdvisorFilters(options.filters)
  const candidates = domain.buildAdvisorCandidates(filters, options.goalPreset) as Array<Record<string, any>>
  if (candidates.length === 0) {
    return {
      rows: [],
      quickRows: [],
      refinedRows: [],
      topCards: {},
      elapsedMs: Date.now() - startedAt,
      failedCount: 0,
      candidateCount: 0
    }
  }

  const quickTotal = candidates.length * filters.quickRounds
  const quickMetricsById = new Map<string, any[]>()
  let failedCount = 0
  const seedBase = Number.isFinite(Number(options.seed)) ? Number(options.seed) : Math.floor(Math.random() * 1e9)

  const quickScan = await scanOnce({
    targets: candidates.map((candidate) => ({
      id: String(candidate.id || ""),
      zoneHrid: String(candidate.targetHrid || ""),
      difficultyTier: Number(candidate.difficultyTier) || 0
    })),
    rounds: filters.quickRounds,
    simulationMinutes: options.simulationMinutes,
    parallel: options.parallel,
    seed: seedBase,
    combat: options.combat,
    dropItemHrids: options.goalPreset === "ironcow" ? filters.dropItemHrids : [],
    dropItemWeights: options.goalPreset === "ironcow" ? filters.dropItemWeights : {},
    onTarget: (id, roundMetrics) => {
      if (!id) {
        return
      }
      const list = quickMetricsById.get(id) || []
      list.push(...roundMetrics)
      quickMetricsById.set(id, list)
    },
    onProgress: (done) => {
      options.onProgress?.({
        phase: "quick",
        completed: Math.round((done / candidates.length) * quickTotal),
        total: quickTotal
      })
    }
  })
  failedCount += quickScan.failedCount

  const candidateById = new Map(candidates.map((candidate) => [String(candidate.id || ""), candidate]))
  const quickRows = Array.from(quickMetricsById.entries())
    .filter(([, metrics]) => metrics.length > 0)
    .map(([id, metrics]) =>
      domain.buildAdvisorRowFromRoundMetrics(candidateById.get(id) || { id }, metrics, {
        isRefined: false,
        refineRounds: 0
      })
    ) as AdvisorRow[]

  if (cancelRequested) {
    const ranked = await rankRows({ ...options, quickRows, refinedRows: [] })
    return {
      rows: ranked.rows,
      quickRows: ranked.quickRows,
      refinedRows: ranked.refinedRows,
      topCards: ranked.topCards,
      elapsedMs: Date.now() - startedAt,
      failedCount,
      candidateCount: candidates.length
    }
  }

  let refinedRows: AdvisorRow[] = []
  if (filters.refineTopEnabled && quickRows.length > 0) {
    const rankedQuick = await rankRows({ ...options, quickRows, refinedRows: [] })
    const refineTargets = rankedQuick.quickRows.slice(0, Math.min(filters.refineTopCount, rankedQuick.quickRows.length))
    const refineMetricsById = new Map<string, any[]>()
    const refineTotal = refineTargets.length * filters.refineRounds
    const refineScan = await scanOnce({
      targets: refineTargets.map((row) => ({
        id: String(row.id || ""),
        zoneHrid: String(row.targetHrid || ""),
        difficultyTier: Number(row.difficultyTier) || 0
      })),
      rounds: filters.refineRounds,
      simulationMinutes: options.simulationMinutes,
      parallel: options.parallel,
      seed: seedBase + 104729,
      combat: options.combat,
      dropItemHrids: options.goalPreset === "ironcow" ? filters.dropItemHrids : [],
      dropItemWeights: options.goalPreset === "ironcow" ? filters.dropItemWeights : {},
      onTarget: (id, roundMetrics) => {
        if (!id) {
          return
        }
        const list = refineMetricsById.get(id) || []
        list.push(...roundMetrics)
        refineMetricsById.set(id, list)
      },
      onProgress: (done) => {
        options.onProgress?.({
          phase: "refine",
          completed: Math.round((done / refineTargets.length) * refineTotal),
          total: refineTotal
        })
      }
    })
    failedCount += refineScan.failedCount

    const refineById = new Map(refineTargets.map((row) => [String(row.id || ""), row]))
    refinedRows = Array.from(refineMetricsById.entries())
      .filter(([, metrics]) => metrics.length > 0)
      .map(([id, metrics]) =>
        domain.buildAdvisorRowFromRoundMetrics(refineById.get(id) || { id }, metrics, {
          isRefined: true,
          refineRounds: filters.refineRounds
        })
      ) as AdvisorRow[]
  }

  const ranked = await rankRows({ ...options, quickRows, refinedRows })
  return {
    rows: ranked.rows,
    quickRows: ranked.quickRows,
    refinedRows: ranked.refinedRows,
    topCards: ranked.topCards,
    elapsedMs: Date.now() - startedAt,
    failedCount,
    candidateCount: candidates.length
  }
}

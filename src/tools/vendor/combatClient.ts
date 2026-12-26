import { getCombatRuntime, loadPriceTableBuilder } from "./load"

/**
 * 战斗模拟（参考实现 MWICombatSimulator 的 Rust/WASM 引擎）主线程入口。
 * 数据投影与模拟都在 Worker 中执行，参数变化或页面卸载时直接 terminate 取消。
 */
export type CombatMode = "zone" | "labyrinth"
export type CombatPriceMode = "ask" | "bid"
export type CombatTaxMode = "market" | "none"

export interface CombatExtraBuffs {
  mooPass: boolean
  comExp: number
  comDrop: number
}

/**
 * postMessage 通过结构化克隆传递参数，Vue 的响应式 Proxy 无法被克隆
 * （DataCloneError: #<Object> could not be cloned），因此发送前统一转为普通对象。
 */
function toPlain<T>(value: T): T {
  if (value == null || typeof value !== "object") {
    return value
  }
  try {
    return JSON.parse(JSON.stringify(value)) as T
  } catch {
    return value
  }
}

/** 与参考实现 store.pricing 同口径的定价设置（dropMode 默认 bid、consumableMode 默认 ask、税档默认 market） */
export interface CombatPricingOptions {
  dropMode: CombatPriceMode
  consumableMode: CombatPriceMode
  taxMode: CombatTaxMode
  nonTradableValuation: boolean
}

export interface CombatLabyrinthCrates {
  coffee: string
  food: string
  tea: string
}

/** 单条战斗触发条件（与参考实现 InlineTriggerEditor 同构） */
export interface CombatTriggerRule {
  dependencyHrid: string
  conditionHrid: string
  comparatorHrid: string
  value: number
}

/** 页面手动微调的食物/饮品/技能槽（与游戏内配装同结构） */
export interface CombatLoadoutOverride {
  food: string[]
  drinks: string[]
  abilities: Array<{ abilityHrid: string, level: number }>
}

/** 单个装备槽的覆盖（未覆盖的槽位沿用快照与配装） */
export interface CombatEquipmentOverride {
  itemHrid: string
  enhancementLevel: number
}

export interface CombatSimulationOptions {
  mode: CombatMode
  zoneHrid: string
  difficultyTier: number
  labyrinthHrid: string
  roomLevel: number
  labyrinthCrates: CombatLabyrinthCrates
  labyrinthUpgrades: Record<string, number>
  simulationMinutes: number
  /** 单次模拟 / 多轮模拟的轮数（参考实现默认 1，有效范围 [1,100]） */
  rounds: number
  /** 可选：给定后本次运行完全确定（多轮时作为派生种子的基种子） */
  seed?: number
  combatScrollsEnabled: boolean
  /** 卷轴细项覆盖：{ itemHrid: quantity|null }，空对象表示沿用快照里的卷轴配置 */
  combatScrolls?: Record<string, number | null>
  /** 公会神殿等级覆盖：{ guildBuffHrid: level }，空对象沿用快照 */
  guildBuffLevels?: Record<string, number>
  /** 房屋房间等级覆盖：{ roomHrid: level }，空对象沿用快照 */
  houseRoomLevels?: Record<string, number>
  /** 成就完成状态覆盖：{ achievementHrid: boolean }，空对象沿用快照 */
  achievementStates?: Record<string, boolean>
  /** 触发器覆盖：{ 目标hrid: 规则数组 }，空数组表示不触发，空对象沿用快照 */
  triggerOverrides?: Record<string, CombatTriggerRule[]>
  /** 选中的游戏内配装 id；空字符串表示沿用快照当前配置 */
  loadoutId?: string
  /** 手动微调的食物/饮品/技能槽；null 表示沿用配装或快照 */
  combatLoadout?: CombatLoadoutOverride | null
  /** 装备槽覆盖：{ slot: { itemHrid, enhancementLevel } }，空对象沿用快照与配装 */
  equipmentOverrides?: Record<string, CombatEquipmentOverride>
  /** 等级覆盖：{ skillKey: level }，空对象沿用快照 */
  levelOverrides?: Record<string, number>
  snapshot: Record<string, any> | null
  /** 额外队友快照（同一键格式），按顺序分配 player2..player5 */
  partySnapshots?: Record<string, any>[]
  /** 与 partySnapshots 下标对齐的队友配装覆盖（null 表示沿用快照） */
  partyLoadouts?: Array<CombatLoadoutOverride | null>
  extra: CombatExtraBuffs
  pricing: CombatPricingOptions
}

export interface CombatSummaryRow {
  playerHrid: string
  playerName: string
  simulatedTime: number
  encountersPerHour: number
  deathsPerHour: number
  totalXpPerHour: number
  profitPerHour: number
  revenuePerHour: number
  expensesPerHour: number
  totalExperience: number
  noRngRevenue: number
  expenses: number
  noRngProfit: number
  staminaXpPerHour?: number
  intelligenceXpPerHour?: number
  attackXpPerHour?: number
  magicXpPerHour?: number
  rangedXpPerHour?: number
  meleeXpPerHour?: number
  defenseXpPerHour?: number
}

/** 与参考实现 profitEstimator 的 line item 同构（unitPrice 已按 dropMode/税档折算） */
export interface CombatBreakdownRow {
  itemHrid: string
  amount: number
  unitPrice: number
  totalValue: number
}

export interface CombatBreakdown {
  revenueItems: CombatBreakdownRow[]
  expenseItems: CombatBreakdownRow[]
  revenue: number
  expenses: number
  profit: number
}

export interface CombatRoundRow {
  encountersPerHour: number
  deathsPerHour: number
  totalXpPerHour: number
  profitPerHour: number
}

export interface CombatMultiRound {
  rounds: number
  /** 各轮汇总行（失败轮不进入列表）；仅保留页面展示所需的四个速率指标 */
  perRound: CombatRoundRow[]
  /** 组队时按 playerHrid 分组的逐轮行 */
  perRoundByPlayer?: Record<string, CombatRoundRow[]>
}

export interface CombatProfit {
  revenue: number
  expenses: number
  profit: number
  expectedProfit: number
}

/** 战斗属性预览（playerMapper.buildCombatPreviewData 的投影，format: int/percent/seconds/number） */
export interface CombatPreviewRow {
  key: string
  /** 官方 combatStats 文案键（已按别名表归一） */
  labelKey: string
  fallbackLabel: string
  format: string
  value: number
}

export interface CombatPreviewOptions {
  mode: CombatMode
  useDungeon: boolean
  zoneHrid: string
  difficultyTier: number
  labyrinthHrid: string
  roomLevel: number
  labyrinthCrates: CombatLabyrinthCrates
  labyrinthUpgrades: Record<string, number>
  combatScrollsEnabled: boolean
  /** 配装与手动槽位覆盖（与本次模拟同口径，否则属性面板会展示快照原始配置） */
  loadoutId?: string
  combatLoadout?: CombatLoadoutOverride | null
  partyLoadouts?: Array<CombatLoadoutOverride | null>
  /** 装备槽覆盖（与本次模拟同口径） */
  equipmentOverrides?: Record<string, CombatEquipmentOverride>
  /** 等级覆盖（与本次模拟同口径） */
  levelOverrides?: Record<string, number>
  snapshot: Record<string, any> | null
  extra: CombatExtraBuffs
}

/** 结果分析（与参考实现 SimulationResultsView 的单轮统计同口径，多轮为跨轮累计） */
export interface CombatDamageRow {
  label: string
  isTotal: boolean
  hitChance: number
  dps: number
  pct: number
  rawDamage: number
}

export interface CombatDamageGroup {
  id: string
  rows: CombatDamageRow[]
}

export interface CombatDamageSummary {
  total: CombatDamageRow[]
  details: CombatDamageGroup[]
}

export interface CombatResourceRow {
  id: string
  value: number
}

export interface CombatRestoreRow {
  id: string
  perSecond: number
  pct: number
}

export interface CombatBossRow {
  id: string
  count: number
  timeAliveNs: number
  isDungeon: boolean
}

export interface CombatWipeLog {
  time: number
  wave?: number | string
  source?: string
  ability?: string
  target?: string
  damage?: number
  beforeHp?: number
  afterHp?: number
  isCrit?: boolean
}

export interface CombatWipeEvent {
  timestamp?: number
  wave?: number | string
  simulationTime?: number
  logs?: CombatWipeLog[]
}

export interface CombatAnalytics {
  /** 跨轮累计的模拟秒数（单轮即该轮时长） */
  simulatedSeconds: number
  damageDone: CombatDamageSummary
  damageTaken: CombatDamageSummary
  hpSpent: CombatResourceRow[]
  manaUsed: CombatResourceRow[]
  hpRestored: CombatRestoreRow[]
  mpRestored: CombatRestoreRow[]
  manaStatus: { ranOut: boolean, ratio: number }
  bossTime: CombatBossRow[]
  experience: Record<string, number>
}

export interface CombatSimulationResult {
  result: Record<string, any>
  summary: CombatSummaryRow | null
  summaryRows: CombatSummaryRow[]
  profit: CombatProfit
  profitByPlayer: Record<string, CombatProfit>
  /** 每轮平均的收入/支出明细（rounds=1 时即该轮原始明细） */
  breakdown: CombatBreakdown
  breakdownByPlayer: Record<string, CombatBreakdown>
  /** 去随机（期望值）明细：掉落按期望数量计，不含 RNG 抽样 */
  noRngBreakdown: CombatBreakdown
  noRngBreakdownByPlayer: Record<string, CombatBreakdown>
  multiRound: CombatMultiRound | null
  analytics: CombatAnalytics | null
  analyticsByPlayer: Record<string, CombatAnalytics>
  wipeEvents: CombatWipeEvent[]
  /** 多轮运行不采集战斗事件日志 */
  wipeEventsCaptured: boolean
  elapsedMs: number
  playerName: string
  mode: CombatMode
  zoneHrid: string
  zoneName: string
  difficultyTier: number
  labyrinthHrid: string
  roomLevel: number
  simulationMinutes: number
}

let activeWorker: Worker | null = null
let previewWorker: Worker | null = null
let batchWorker: Worker | null = null

export function cancelCombatSimulation() {
  if (activeWorker) {
    activeWorker.terminate()
    activeWorker = null
  }
  if (batchWorker) {
    batchWorker.terminate()
    batchWorker = null
  }
}

/** 批量扫描目标（参考实现 runScope=all_group_zones / all_solo_zones / all_labyrinths） */
export interface CombatBatchTarget {
  mode: CombatMode
  zoneHrid?: string
  difficultyTier?: number
  labyrinthHrid?: string
  roomLevel?: number
  crates?: string[]
  shopUpgrades?: Record<string, number>
}

export interface CombatBatchRow {
  playerHrid: string
  playerName: string
  mode: CombatMode
  zoneHrid: string
  difficultyTier: number
  labyrinthHrid: string
  roomLevel: number
  zoneName: string
  labyrinthName: string
  encountersPerHour: number
  deathsPerHour: number
  totalXpPerHour: number
  profitPerHour: number
  revenuePerHour: number
  expensesPerHour: number
  simulatedTime: number
}

export interface CombatBatchOptions {
  targets: CombatBatchTarget[]
  snapshot: Record<string, any> | null
  partySnapshots?: Record<string, any>[]
  /** 与 partySnapshots 下标对齐的队友配装覆盖（null 表示沿用快照） */
  partyLoadouts?: Array<CombatLoadoutOverride | null>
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
  /** 装备槽覆盖：{ slot: { itemHrid, enhancementLevel } }，空对象沿用快照与配装 */
  equipmentOverrides?: Record<string, CombatEquipmentOverride>
  /** 等级覆盖：{ skillKey: level }，空对象沿用快照 */
  levelOverrides?: Record<string, number>
  simulationMinutes: number
  seed?: number
  onProgress?: (done: number, total: number, rows: CombatBatchRow[]) => void
}

export async function runCombatBatchSimulation(options: CombatBatchOptions) {
  if (!options.snapshot) {
    throw new Error("snapshot-required")
  }
  if (options.targets.length === 0) {
    throw new Error("batch-targets-empty")
  }
  const runtime = await getCombatRuntime()
  if (!runtime.gameData) {
    throw new Error("game-data-not-ready")
  }
  const priceTableModule = await loadPriceTableBuilder()
  const priceTable = priceTableModule.buildPriceTable({
    nonTradableValuation: options.pricing.nonTradableValuation,
    taxMode: options.pricing.taxMode
  })

  cancelCombatSimulation()
  const worker = new Worker(new URL("./combat/combatWorker.js", import.meta.url), { type: "module" })
  batchWorker = worker
  const rows: CombatBatchRow[] = []
  try {
    return await new Promise<{ rows: CombatBatchRow[], elapsedMs: number }>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent) => {
        const message = event.data || {}
        if (message.type === "batch-progress") {
          const incoming = Array.isArray(message.rows) ? (message.rows as CombatBatchRow[]) : []
          if (incoming.length > 0) {
            rows.push(...incoming)
          }
          options.onProgress?.(Number(message.done) || 0, Number(message.total) || 0, incoming)
        } else if (message.type === "batch-done") {
          resolve({
            rows: Array.isArray(message.rows) ? (message.rows as CombatBatchRow[]) : rows,
            elapsedMs: Number(message.elapsedMs) || 0
          })
        } else if (message.type === "batch-error") {
          reject(new Error(String(message.message || "combat batch failed")))
        }
      }
      worker.onerror = (event: ErrorEvent) => {
        reject(new Error(event.message || "combat batch failed"))
      }
      worker.postMessage({
        type: "batch",
        data: runtime.gameData,
        payload: {
          targets: options.targets,
          snapshot: options.snapshot,
          partySnapshots: options.partySnapshots || [],
          extra: options.extra,
          pricing: options.pricing,
          combatScrollsEnabled: options.combatScrollsEnabled,
          combatScrolls: toPlain(options.combatScrolls || {}),
          guildBuffLevels: toPlain(options.guildBuffLevels || {}),
          houseRoomLevels: toPlain(options.houseRoomLevels || {}),
          achievementStates: toPlain(options.achievementStates || {}),
          triggerOverrides: toPlain(options.triggerOverrides || {}),
          loadoutId: options.loadoutId || "",
          combatLoadout: toPlain(options.combatLoadout) || null,
          partyLoadouts: toPlain(options.partyLoadouts) || [],
          equipmentOverrides: toPlain(options.equipmentOverrides || {}),
          levelOverrides: toPlain(options.levelOverrides || {}),
          simulationMinutes: options.simulationMinutes,
          seed: options.seed,
          priceTable
        }
      })
    })
  } finally {
    if (batchWorker === worker) {
      batchWorker = null
    }
    worker.terminate()
  }
}

export function cancelCombatPreview() {
  if (previewWorker) {
    previewWorker.terminate()
    previewWorker = null
  }
}

/** 只构造玩家与预览上下文（不跑模拟），用于「战斗属性」面板的即时刷新 */
export async function previewCombatAttributes(options: CombatPreviewOptions) {
  if (!options.snapshot) {
    throw new Error("snapshot-required")
  }
  const runtime = await getCombatRuntime()
  if (!runtime.gameData) {
    throw new Error("game-data-not-ready")
  }

  cancelCombatPreview()
  const worker = new Worker(new URL("./combat/combatWorker.js", import.meta.url), { type: "module" })
  previewWorker = worker
  try {
    return await new Promise<CombatPreviewRow[]>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent) => {
        const message = event.data || {}
        if (message.type === "preview-result") {
          resolve((message.rows || []) as CombatPreviewRow[])
        } else if (message.type === "preview-error") {
          reject(new Error(String(message.message || "combat preview failed")))
        }
      }
      worker.onerror = (event: ErrorEvent) => {
        reject(new Error(event.message || "combat preview failed"))
      }
      worker.postMessage({
        type: "preview",
        data: runtime.gameData,
        payload: {
          mode: options.mode,
          useDungeon: options.useDungeon,
          zoneHrid: options.zoneHrid,
          difficultyTier: options.difficultyTier,
          labyrinthHrid: options.labyrinthHrid,
          roomLevel: options.roomLevel,
          labyrinthCrates: options.labyrinthCrates,
          labyrinthUpgrades: options.labyrinthUpgrades,
          combatScrollsEnabled: options.combatScrollsEnabled,
          loadoutId: options.loadoutId || "",
          combatLoadout: toPlain(options.combatLoadout) || null,
          partyLoadouts: toPlain(options.partyLoadouts) || [],
          equipmentOverrides: toPlain(options.equipmentOverrides || {}),
          levelOverrides: toPlain(options.levelOverrides || {}),
          snapshot: options.snapshot,
          extra: options.extra
        }
      })
    })
  } finally {
    if (previewWorker === worker) {
      previewWorker = null
    }
    worker.terminate()
  }
}

export async function runCombatSimulation(options: CombatSimulationOptions) {
  if (!options.snapshot) {
    throw new Error("snapshot-required")
  }

  const runtime = await getCombatRuntime()
  if (!runtime.gameData) {
    throw new Error("game-data-not-ready")
  }

  // 定价表只能在主线程构造（行情与自定义价格都在主线程的 store 里），随消息传给 Worker。
  // 不可交易物估值与税档在建表期就影响合成条目（牛铃/披风/宝箱），必须一并传入。
  const priceTableModule = await loadPriceTableBuilder()
  const priceTable = priceTableModule.buildPriceTable({
    nonTradableValuation: options.pricing.nonTradableValuation,
    taxMode: options.pricing.taxMode
  })

  cancelCombatSimulation()
  const worker = new Worker(new URL("./combat/combatWorker.js", import.meta.url), { type: "module" })
  activeWorker = worker
  try {
    return await new Promise<CombatSimulationResult>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent) => {
        const message = event.data || {}
        if (message.type === "result") {
          resolve({
            result: message.result || {},
            summary: message.summary || null,
            summaryRows: Array.isArray(message.summaryRows) ? message.summaryRows : message.summary ? [message.summary] : [],
            profit: message.profit || { revenue: 0, expenses: 0, profit: 0, expectedProfit: 0 },
            profitByPlayer: message.profitByPlayer || {},
            breakdown: message.breakdown || {
              revenueItems: [],
              expenseItems: [],
              revenue: 0,
              expenses: 0,
              profit: 0
            },
            breakdownByPlayer: message.breakdownByPlayer || {},
            noRngBreakdown: message.noRngBreakdown || {
              revenueItems: [],
              expenseItems: [],
              revenue: 0,
              expenses: 0,
              profit: 0
            },
            noRngBreakdownByPlayer: message.noRngBreakdownByPlayer || {},
            multiRound: message.multiRound || null,
            analytics: message.analytics || null,
            analyticsByPlayer: message.analyticsByPlayer || {},
            wipeEvents: Array.isArray(message.wipeEvents) ? message.wipeEvents : [],
            wipeEventsCaptured: message.wipeEventsCaptured !== false,
            elapsedMs: Number(message.elapsedMs) || 0,
            playerName: String(message.playerName || ""),
            mode: message.mode === "labyrinth" ? "labyrinth" : "zone",
            zoneHrid: String(message.zoneHrid || ""),
            zoneName: String(message.zoneName || ""),
            difficultyTier: Number(message.difficultyTier) || 0,
            labyrinthHrid: String(message.labyrinthHrid || ""),
            roomLevel: Number(message.roomLevel) || 0,
            simulationMinutes: Number(message.simulationMinutes) || 0
          })
        } else if (message.type === "error") {
          reject(new Error(String(message.message || "combat worker failed")))
        }
      }
      worker.onerror = (event: ErrorEvent) => {
        reject(new Error(event.message || "combat worker failed"))
      }
      worker.postMessage({
        type: "simulate",
        data: runtime.gameData,
        payload: {
          mode: options.mode,
          snapshot: options.snapshot,
          partySnapshots: options.partySnapshots || [],
          zoneHrid: options.zoneHrid,
          difficultyTier: options.difficultyTier,
          labyrinthHrid: options.labyrinthHrid,
          roomLevel: options.roomLevel,
          labyrinthCrates: options.labyrinthCrates,
          labyrinthUpgrades: options.labyrinthUpgrades,
          simulationMinutes: options.simulationMinutes,
          rounds: options.rounds,
          seed: options.seed,
          combatScrollsEnabled: options.combatScrollsEnabled,
          combatScrolls: toPlain(options.combatScrolls || {}),
          guildBuffLevels: toPlain(options.guildBuffLevels || {}),
          houseRoomLevels: toPlain(options.houseRoomLevels || {}),
          achievementStates: toPlain(options.achievementStates || {}),
          triggerOverrides: toPlain(options.triggerOverrides || {}),
          loadoutId: options.loadoutId || "",
          combatLoadout: toPlain(options.combatLoadout) || null,
          partyLoadouts: toPlain(options.partyLoadouts) || [],
          equipmentOverrides: toPlain(options.equipmentOverrides || {}),
          levelOverrides: toPlain(options.levelOverrides || {}),
          extra: options.extra,
          pricing: options.pricing,
          priceTable
        }
      })
    })
  } finally {
    if (activeWorker === worker) {
      activeWorker = null
    }
    worker.terminate()
  }
}

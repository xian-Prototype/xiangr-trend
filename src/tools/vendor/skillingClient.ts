import { getSkillingRuntime, loadPriceTableBuilder } from "./load"

/**
 * 必须在 bindGameData 之后才能导入：gameDataBridge 在模块求值时读取数据快照，
 * 静态 import 会让它先于数据绑定被求值，结果拿到空表（表现为 level-experience-table-missing）。
 */
let mapperPromise: Promise<any> | null = null

function loadImportMapper() {
  if (!mapperPromise) {
    mapperPromise = import("./skillingImportMapper.js")
  }
  return mapperPromise
}

export interface SkillingManualBuffs {
  speed: number
  efficiency: number
  output: number
  exp: number
}

export type PlanMode = "cost" | "speed" | "balanced"

export interface SkillingRouteOptions {
  skillHrid: string
  fromLevel: number
  toLevel: number
  mode: "cost" | "speed" | "balanced"
  saleTaxPercent: number
  snapshot: Record<string, any> | null
  useSnapshot: boolean
  manual: SkillingManualBuffs
  onProgress?: (progress: { progress: number }) => void
}

function numberOr(value: unknown, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

/** 手工加成按参考实现的 buff 口径折算成 flatBoost（页面输入是百分比） */
function manualBuffsFor(skillHrid: string, manual: SkillingManualBuffs) {
  const actionTypeHrid = `/action_types/${skillHrid.split("/").filter(Boolean).pop() || ""}`
  const buffs: Array<{ typeHrid: string, flatBoost: number }> = []
  const push = (typeHrid: string, percent: number) => {
    const flatBoost = numberOr(percent) / 100
    if (Math.abs(flatBoost) > 1e-9) {
      buffs.push({ typeHrid, flatBoost })
    }
  }
  push("/buff_types/action_speed", manual.speed)
  push("/buff_types/efficiency", manual.efficiency)
  push("/buff_types/gourmet", manual.output)
  push("/buff_types/wisdom", manual.exp)
  return buffs.length ? { [actionTypeHrid]: buffs } : {}
}

/**
 * 角色快照 → 规划用 profile 走参考实现自己的 skillingImportMapper，
 * 装备加成、饮品槽（drinkSlotsByActionType）与各类 buff 口径都由它统一产出；
 * 手写解析会漏掉饮品槽，导致算出的每小时经验只有实际的几分之一。
 */
function buildProfile(
  options: SkillingRouteOptions,
  levelExperienceTable: number[],
  buildMainSiteSkillingImport: (payload: Record<string, any>, importedAt: number) => any
) {
  const payload = options.snapshot || {}
  let profile: Record<string, any>
  if (options.useSnapshot) {
    try {
      profile = buildMainSiteSkillingImport(payload, Date.now()).profile || {}
    } catch {
      profile = {}
    }
  } else {
    profile = {}
  }

  const skills: Record<string, { level: number, experience: number | null }> = {
    ...(profile.skills || {})
  }
  // 起始等级由页面驱动；与角色实际等级相同就沿用角色的真实经验，让规划从当前进度继续
  // （固定成该级起点会多算一大截，表现为时长比参考站长好几倍）
  const startLevel = Math.max(1, Math.floor(numberOr(options.fromLevel, 1)))
  const current = skills[options.skillHrid]
  const currentLevel = Math.max(1, Math.floor(numberOr(current?.level, 1)))
  const currentExperience = Number(current?.experience)
  if (startLevel === currentLevel && Number.isFinite(currentExperience) && currentExperience >= 0) {
    skills[options.skillHrid] = { level: currentLevel, experience: currentExperience }
  } else {
    skills[options.skillHrid] = { level: startLevel, experience: numberOr(levelExperienceTable[startLevel], 0) }
  }

  // 其余技能补齐经验，避免规划器按 0 经验把等级算成 1 级（影响总等级与装备门槛）
  for (const entry of Object.values(skills)) {
    if (entry.experience == null) {
      entry.experience = numberOr(levelExperienceTable[Math.max(1, Math.floor(numberOr(entry.level, 1)))], 0)
    }
  }

  // 部分装备（如巨大袋子）按「总等级」限制穿戴，快照里缺这一项会导致饮品栏位凭空少 2 个
  if (!numberOr(skills["/skills/total_level"]?.level, 0)) {
    const totalLevel = Object.values(skills).reduce((sum, skill) => sum + Math.max(0, numberOr(skill?.level, 0)), 0)
    skills["/skills/total_level"] = { level: totalLevel, experience: 0 }
  }

  const buffsBySource: Record<string, unknown> = { ...(profile.buffsBySource || {}) }
  const manualSource = manualBuffsFor(options.skillHrid, options.manual)
  if (Object.keys(manualSource).length) {
    buffsBySource.manual = manualSource
  }

  return {
    ...profile,
    name: String(payload?.character?.name || profile.name || ""),
    skills,
    equipment: Array.isArray(profile.equipment) ? profile.equipment : [],
    inventory: profile.inventory || {},
    buffsBySource,
    drinkSlotsByActionType: options.useSnapshot ? profile.drinkSlotsByActionType || {} : {},
    importedAt: Date.now()
  }
}

/**
 * 用参考实现（MWICombatSimulator 的 skillingPlanner）规划单个技能的升级路线。
 * 计算在 Worker 中执行，参数变化时由页面调用 cancelSkillingRoute 直接终止旧任务。
 */
let activeWorker: Worker | null = null

export function cancelSkillingRoute() {
  if (activeWorker) {
    activeWorker.terminate()
    activeWorker = null
  }
}

export async function planSkillingRoute(options: SkillingRouteOptions) {
  const [runtime, priceTableModule] = await Promise.all([getSkillingRuntime(), loadPriceTableBuilder()])
  const priceTable = priceTableModule.buildPriceTable({ saleTaxPercent: options.saleTaxPercent })
  const mapperModule = await loadImportMapper()
  const profile = buildProfile(
    options,
    runtime.levelExperienceTable,
    mapperModule.buildMainSiteSkillingImport
  )
  const data = {
    levelExperienceTable: runtime.levelExperienceTable,
    skillingIndex: runtime.skillingIndex,
    saleTaxRate: Math.min(100, Math.max(0, Number(options.saleTaxPercent) || 0)) / 100
  }

  cancelSkillingRoute()
  const worker = new Worker(new URL("./skillingWorker.js", import.meta.url), { type: "module" })
  activeWorker = worker
  try {
    return await new Promise<any>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent) => {
        const message = event.data || {}
        if (message.type === "progress") {
          options.onProgress?.(message.progress)
        } else if (message.type === "result") {
          resolve(message.result)
        } else if (message.type === "error") {
          reject(new Error(String(message.message || "skilling worker failed")))
        }
      }
      worker.onerror = (event: ErrorEvent) => {
        reject(new Error(event.message || "skilling worker failed"))
      }
      worker.postMessage({
        type: "plan",
        data,
        payload: {
          profile,
          targetLevels: { [options.skillHrid]: options.toLevel },
          priceTable,
          enhancementQuotesByItem: {},
          feeRate: null,
          optimizationMode: options.mode,
          now: Date.now(),
          skillHrids: [options.skillHrid]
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

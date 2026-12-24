import { getItemDetailOf } from "@/tools/apis/game"
import { getSkillingRuntime, loadPriceTableBuilder } from "./load"

const EQUIPMENT_CATEGORY_HRID = "/item_categories/equipment"

/** 角色快照里已经按行动类型聚合好的加成来源（来自油猴脚本导出的 payload） */
const BUFF_SOURCE_KEYS = [
  "equipmentActionTypeBuffsMap",
  "consumableActionTypeBuffsMap",
  "houseActionTypeBuffsMap",
  "communityActionTypeBuffsMap",
  "achievementActionTypeBuffsMap",
  "guildActionTypeBuffsMap",
  "personalActionTypeBuffsMap",
  "mooPassActionTypeBuffsMap"
] as const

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

function buildProfile(
  options: SkillingRouteOptions,
  levelExperienceTable: number[]
) {
  const payload = options.snapshot || {}
  const skills: Record<string, { level: number, experience: number | null }> = {}
  for (const skill of Array.isArray(payload.characterSkills) ? payload.characterSkills : []) {
    const hrid = String(skill?.skillHrid || "")
    if (hrid) {
      skills[hrid] = { level: numberOr(skill?.level, 1), experience: numberOr(skill?.experience, 0) }
    }
  }
  // 页面用「起始等级」驱动规划起点：固定成该等级的起始经验，和参考实现按当前经验继续的语义一致
  const startLevel = Math.max(1, Math.floor(numberOr(options.fromLevel, 1)))
  skills[options.skillHrid] = { level: startLevel, experience: numberOr(levelExperienceTable[startLevel], 0) }

  // 部分装备（如巨大袋子）按「总等级」限制穿戴，快照里缺这一项会导致饮品栏位凭空少 2 个
  if (!numberOr(skills["/skills/total_level"]?.level, 0)) {
    const totalLevel = Object.values(skills).reduce((sum, skill) => sum + Math.max(0, numberOr(skill?.level, 0)), 0)
    skills["/skills/total_level"] = { level: totalLevel, experience: 0 }
  }

  const equipment: Array<Record<string, unknown>> = []
  const inventory: Record<string, number> = {}
  let index = 0
  for (const item of Array.isArray(payload.characterItems) ? payload.characterItems : []) {
    const itemHrid = String(item?.itemHrid || "")
    const count = Math.max(1, numberOr(item?.count, 1))
    if (!itemHrid) {
      continue
    }
    const detail = getItemDetailOf(itemHrid)
    const locationHrid = String(item?.itemLocationHrid || "")
    const isEquipped = locationHrid !== "" && locationHrid !== "/item_locations/inventory"
    if (detail?.categoryHrid === EQUIPMENT_CATEGORY_HRID) {
      equipment.push({
        id: `snapshot-${index}`,
        itemHrid,
        enhancementLevel: Math.max(0, Math.floor(numberOr(item?.enhancementLevel, 0))),
        count,
        isEquipped
      })
      index += 1
      continue
    }
    if (!isEquipped) {
      inventory[itemHrid] = numberOr(inventory[itemHrid], 0) + count
    }
  }

  const buffsBySource: Record<string, unknown> = {}
  if (options.useSnapshot) {
    for (const key of BUFF_SOURCE_KEYS) {
      const source = payload[key]
      if (source && typeof source === "object") {
        buffsBySource[key] = source
      }
    }
  }
  const manualSource = manualBuffsFor(options.skillHrid, options.manual)
  if (Object.keys(manualSource).length) {
    buffsBySource.manual = manualSource
  }

  return {
    name: String(payload?.character?.name || ""),
    skills,
    equipment,
    inventory,
    buffsBySource,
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
  const profile = buildProfile(options, runtime.levelExperienceTable)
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

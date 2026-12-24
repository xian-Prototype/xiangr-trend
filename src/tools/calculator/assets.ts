import type { GameData, ItemDetail } from "@/tools/types/game"
import { getGameDataApi, getItemDetailOf, getPriceOf } from "@/tools/apis/game"

/**
 * 角色资产估值（参考 MWICombatSimulator 的 assetScoreService 口径，按本站数据与价格重写）
 *
 * 口径：
 * - 物品与装备一律按当前 bid 价估值（不扣税，估值不等于变现）；
 * - 装备的强化等级只做统计，不额外计价——行情不区分强化等级，强行折算反而失真；
 * - 房屋按「升到当前等级所消耗的材料 + 金币」的买入价计，取物品的 ask 价；
 * - 角色数据来自游戏内 WebSocket 的 init_character_data，由油猴脚本导出后粘贴导入。
 */

export type PriceBasis = "bid" | "ask"

export interface AssetRow {
  itemHrid: string
  name: string
  group: AssetGroupKey
  count: number
  enhancementLevel: number
  unitPrice: number
  total: number
}

export type AssetGroupKey = "inventory" | "equipment" | "tool" | "house"

export interface AssetGroup {
  key: AssetGroupKey
  label: string
  total: number
  rows: AssetRow[]
}

export interface AssetSummary {
  characterName: string
  capturedAt: string
  groups: AssetGroup[]
  total: number
  itemCount: number
  enhancedCount: number
  enhancedLevels: number
}

interface SnapshotItem {
  itemHrid?: string
  itemLocationHrid?: string
  enhancementLevel?: number
  count?: number
}

interface SnapshotHouseRoom {
  houseRoomHrid?: string
  level?: number
}

export interface SnapshotPayload {
  character?: { name?: string }
  characterItems?: SnapshotItem[]
  characterHouseRoomMap?: Record<string, SnapshotHouseRoom>
  characterSkills?: Array<{ skillHrid?: string, level?: number }>
}

interface SnapshotFile {
  capturedAt?: string
  payload?: SnapshotPayload
}

const EQUIPMENT_LOCATIONS = new Set([
  "/item_locations/head",
  "/item_locations/body",
  "/item_locations/legs",
  "/item_locations/feet",
  "/item_locations/hands",
  "/item_locations/main_hand",
  "/item_locations/off_hand",
  "/item_locations/pouch",
  "/item_locations/trinket",
  "/item_locations/charm"
])

const GROUP_LABELS: Record<AssetGroupKey, string> = {
  inventory: "背包",
  equipment: "装备栏",
  tool: "工具",
  house: "房屋"
}

function num(value: unknown, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function itemName(hrid: string) {
  const detail = getItemDetailOf(hrid) as ItemDetail | undefined
  return String(detail?.name || hrid)
}

function groupOfLocation(locationHrid: string): AssetGroupKey {
  if (EQUIPMENT_LOCATIONS.has(locationHrid)) {
    return "equipment"
  }
  if (locationHrid.startsWith("/item_locations/") && locationHrid.endsWith("_tool")) {
    return "tool"
  }
  return "inventory"
}

function priceOf(hrid: string, basis: PriceBasis) {
  const price = getPriceOf(hrid)
  return Math.max(0, num(basis === "ask" ? price.ask : price.bid))
}

/** 解析油猴脚本导出的 JSON 文本，兼容「包裹一层 payload」与直接给 payload 两种形态 */
export function parseSnapshot(text: string): { ok: true, payload: SnapshotPayload, capturedAt: string } | { ok: false, error: string } {
  const trimmed = text.trim()
  if (!trimmed) {
    return { ok: false, error: "内容为空" }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  }
  catch {
    return { ok: false, error: "不是合法的 JSON" }
  }
  const file = parsed as SnapshotFile & SnapshotPayload
  const payload = file.payload || file
  if (!payload || typeof payload !== "object") {
    return { ok: false, error: "JSON 结构无法识别" }
  }
  if (!Array.isArray(payload.characterItems)) {
    return { ok: false, error: "缺少 characterItems，可能不是角色数据" }
  }
  return { ok: true, payload, capturedAt: String(file.capturedAt || "") }
}

/** 房屋价值：把各等级的升级材料按 ask 价累加（金币按面值） */
function houseValue(roomHrid: string, level: number) {
  const data = getGameDataApi() as GameData & {
    houseRoomDetailMap?: Record<string, { name?: string, upgradeCostsMap?: Record<string, Array<{ itemHrid?: string, count?: number }>> }>
  }
  const detail = data?.houseRoomDetailMap?.[roomHrid]
  if (!detail?.upgradeCostsMap) {
    return { name: itemName(roomHrid), value: 0 }
  }
  let value = 0
  for (let step = 1; step <= level; step += 1) {
    const costs = detail.upgradeCostsMap[String(step)] || []
    for (const cost of costs) {
      const hrid = String(cost?.itemHrid || "")
      if (!hrid) {
        continue
      }
      const count = num(cost?.count)
      const unit = hrid === "/items/coin" ? 1 : priceOf(hrid, "ask")
      value += count * unit
    }
  }
  return { name: String(detail.name || itemName(roomHrid)), value }
}

export function summarizeAssets(payload: SnapshotPayload, capturedAt = ""): AssetSummary {
  const buckets: Record<AssetGroupKey, AssetRow[]> = {
    inventory: [],
    equipment: [],
    tool: [],
    house: []
  }

  let itemCount = 0
  let enhancedCount = 0
  let enhancedLevels = 0

  for (const item of payload.characterItems || []) {
    const hrid = String(item?.itemHrid || "")
    if (!hrid) {
      continue
    }
    const count = Math.max(0, num(item?.count, 0))
    if (count <= 0) {
      continue
    }
    const enhancementLevel = Math.max(0, num(item?.enhancementLevel))
    const unitPrice = priceOf(hrid, "bid")
    const group = groupOfLocation(String(item?.itemLocationHrid || ""))
    buckets[group].push({
      itemHrid: hrid,
      name: itemName(hrid),
      group,
      count,
      enhancementLevel,
      unitPrice,
      total: unitPrice * count
    })
    itemCount += count
    if (enhancementLevel > 0) {
      enhancedCount += 1
      enhancedLevels += enhancementLevel
    }
  }

  for (const [roomHrid, room] of Object.entries(payload.characterHouseRoomMap || {})) {
    const level = Math.max(0, num(room?.level))
    if (level <= 0) {
      continue
    }
    const { name, value } = houseValue(String(room?.houseRoomHrid || roomHrid), level)
    buckets.house.push({
      itemHrid: String(room?.houseRoomHrid || roomHrid),
      name,
      group: "house",
      count: level,
      enhancementLevel: level,
      unitPrice: level > 0 ? value / level : 0,
      total: value
    })
  }

  const groups: AssetGroup[] = (Object.keys(buckets) as AssetGroupKey[])
    .map(key => ({
      key,
      label: GROUP_LABELS[key],
      rows: buckets[key].sort((a, b) => b.total - a.total),
      total: buckets[key].reduce((sum, row) => sum + row.total, 0)
    }))
    .filter(group => group.rows.length > 0)

  return {
    characterName: String(payload.character?.name || ""),
    capturedAt,
    groups,
    total: groups.reduce((sum, group) => sum + group.total, 0),
    itemCount,
    enhancedCount,
    enhancedLevels
  }
}

/** 技能总等级，用于「角色概览」一行摘要 */
export function totalSkillLevel(payload: SnapshotPayload) {
  return (payload.characterSkills || []).reduce((sum, skill) => sum + Math.max(0, num(skill?.level)), 0)
}

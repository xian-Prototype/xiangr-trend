import type { Action } from "@/tools/types/game"
import { getKeyOf } from "@/tools/utils/game"

const ACTION_KEYS: Action[] = [
  "milking",
  "foraging",
  "woodcutting",
  "cheesesmithing",
  "crafting",
  "tailoring",
  "cooking",
  "brewing",
  "alchemy",
  "enhancing"
]

const BUFF_SOURCE_FIELDS = [
  "houseActionTypeBuffsMap",
  "communityActionTypeBuffsMap",
  "achievementActionTypeBuffsMap",
  "personalActionTypeBuffsMap",
  "mooPassActionTypeBuffsMap"
] as const

type RawObject = Record<string, any>

export interface PersonalizedContext {
  /** 各职业等级（来自角色快照） */
  levels: Partial<Record<Action, number>>
  /** 与普通模式同口径的 buff 键，例如 milkingEfficiency / skillingExperience */
  buffs: Record<string, number>
  /** 上下文指纹：快照数据或饮料选择变化时变化，用于个性化缓存 */
  signature: string
}

function isPlainObject(value: unknown): value is RawObject {
  return value != null && typeof value === "object" && !Array.isArray(value)
}

function finiteNumber(value: unknown, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function normalizeHrid(value: unknown) {
  return String(value ?? "").trim()
}

function toValueList(value: unknown): any[] {
  if (Array.isArray(value)) {
    return value
  }
  return isPlainObject(value) ? Object.values(value) : []
}

function toKeyedEntries(value: unknown): Array<[string, any]> {
  if (Array.isArray(value)) {
    return value.map((entry, index) => [String(index), entry])
  }
  return isPlainObject(value) ? Object.entries(value) : []
}

function unwrapItem(rawEntry: unknown) {
  if (!isPlainObject(rawEntry)) {
    return null
  }
  if (isPlainObject(rawEntry.currentItem)) {
    return rawEntry.currentItem
  }
  if (isPlainObject(rawEntry.item)) {
    return rawEntry.item
  }
  return rawEntry
}

function resolvePayloadSource(payload: RawObject) {
  if (isPlainObject(payload.profile) && !payload.characterItems) {
    return payload.profile
  }
  return payload
}

function isAction(value: string | undefined): value is Action {
  return Boolean(value) && ACTION_KEYS.includes(value as Action)
}

function normalizeBuff(rawBuff: unknown) {
  if (!isPlainObject(rawBuff)) {
    return null
  }
  const nested = isPlainObject(rawBuff.buff) ? rawBuff.buff : rawBuff
  const typeHrid = normalizeHrid(nested.typeHrid || nested.buffTypeHrid || rawBuff.typeHrid || rawBuff.buffTypeHrid)
  if (!typeHrid) {
    return null
  }
  return {
    typeHrid,
    ratioBoost: finiteNumber(nested.ratioBoost ?? rawBuff.ratioBoost, 0),
    flatBoost: finiteNumber(nested.flatBoost ?? rawBuff.flatBoost, 0)
  }
}

function addBuffValue(buffs: Record<string, number>, key: string, value: number) {
  if (!value) {
    return
  }
  buffs[key] = (buffs[key] || 0) + value
}

/** 将一条通用 buff_desc 映射到利润排行计算使用的 buff 结构 */
function applyBuffEffect(buffs: Record<string, number>, action: Action, typeHrid: string, flatBoost: number, ratioBoost: number) {
  switch (typeHrid) {
    case "/buff_types/action_speed":
      addBuffValue(buffs, `${action}Speed`, flatBoost)
      break
    case "/buff_types/efficiency":
      addBuffValue(buffs, `${action}Efficiency`, flatBoost)
      break
    case "/buff_types/gathering":
      addBuffValue(buffs, `${action}Gathering`, flatBoost)
      break
    case "/buff_types/processing":
      addBuffValue(buffs, `${action}Processing`, flatBoost)
      break
    case "/buff_types/artisan":
      addBuffValue(buffs, `${action}Artisan`, flatBoost)
      break
    case "/buff_types/gourmet":
      addBuffValue(buffs, `${action}Gourmet`, flatBoost)
      break
    case "/buff_types/blessed":
      addBuffValue(buffs, `${action}Blessed`, flatBoost)
      break
    case "/buff_types/wisdom":
    case "/buff_types/skilling_experience":
    case "/buff_types/action_experience":
      addBuffValue(buffs, `${action}Experience`, flatBoost)
      break
    case "/buff_types/rare_find":
      addBuffValue(buffs, `${action}RareFind`, flatBoost)
      break
    case "/buff_types/essence_find":
      addBuffValue(buffs, `${action}EssenceFind`, flatBoost)
      break
    // 与工匠茶同口径：行动等级要求提升等价于可用等级下降
    case "/buff_types/action_level":
      addBuffValue(buffs, `${action}Level`, -flatBoost)
      break
    default:
      if (typeHrid === `/buff_types/${action}_level`) {
        addBuffValue(buffs, `${action}Level`, flatBoost)
      } else if (typeHrid === `/buff_types/${action}_success` || typeHrid === "/buff_types/success_rate") {
        addBuffValue(buffs, `${action}Success`, ratioBoost || flatBoost)
      }
      break
  }
}

function applyActionBuffMap(rawMap: unknown, buffs: Record<string, number>) {
  let count = 0
  for (const [actionTypeHrid, rawBuffs] of Object.entries(isPlainObject(rawMap) ? rawMap : {})) {
    const action = getKeyOf(normalizeHrid(actionTypeHrid))
    if (!isAction(action)) {
      continue
    }
    for (const rawBuff of toValueList(rawBuffs)) {
      const buff = normalizeBuff(rawBuff)
      if (!buff) {
        continue
      }
      applyBuffEffect(buffs, action, buff.typeHrid, buff.flatBoost, buff.ratioBoost)
      count += 1
    }
  }
  return count
}

function applyScaledTemplate(buffs: Record<string, number>, action: Action, template: RawObject, level: number) {
  const flatBoost = finiteNumber(template.flatBoost, 0) + finiteNumber(template.flatBoostLevelBonus, 0) * (level - 1)
  const ratioBoost = finiteNumber(template.ratioBoost, 0) + finiteNumber(template.ratioBoostLevelBonus, 0) * (level - 1)
  const typeHrid = normalizeHrid(template.typeHrid)
  if (!typeHrid) {
    return
  }
  applyBuffEffect(buffs, action, typeHrid, flatBoost, ratioBoost)
}

/** 快照未带房屋加成表时，按房屋房间等级现算 */
function applyHouseRoomBuffs(source: RawObject, gameData: RawObject, buffs: Record<string, number>) {
  for (const [roomKey, rawLevel] of toKeyedEntries(source.characterHouseRoomMap)) {
    const roomHrid = normalizeHrid(rawLevel?.houseRoomHrid || rawLevel?.hrid || (String(roomKey).startsWith("/house_rooms/") ? roomKey : ""))
    const level = Math.max(0, Math.trunc(finiteNumber(rawLevel?.level ?? rawLevel, 0)))
    const detail = gameData.houseRoomDetailMap?.[roomHrid]
    if (!roomHrid || !detail || level <= 0) {
      continue
    }
    const roomActions = Object.keys(detail.usableInActionTypeMap || {})
      .map(actionTypeHrid => getKeyOf(actionTypeHrid))
      .filter(isAction)
    for (const template of detail.actionBuffs || []) {
      for (const action of roomActions) {
        applyScaledTemplate(buffs, action, template, level)
      }
    }
    for (const template of detail.globalBuffs || []) {
      for (const action of ACTION_KEYS) {
        applyScaledTemplate(buffs, action, template, level)
      }
    }
  }
}

/** 快照未带社区加成表时，按社区 buff 等级现算 */
function applyCommunityBuffLevels(source: RawObject, gameData: RawObject, buffs: Record<string, number>) {
  for (const [buffKey, rawLevel] of toKeyedEntries(source.communityBuffs)) {
    const buffHrid = normalizeHrid(rawLevel?.communityBuffTypeHrid || rawLevel?.hrid || (String(buffKey).startsWith("/community_buff_types/") ? buffKey : ""))
    const level = Math.max(0, Math.trunc(finiteNumber(rawLevel?.level ?? rawLevel, 0)))
    const detail = gameData.communityBuffTypeDetailMap?.[buffHrid]
    if (!buffHrid || !detail || level <= 0 || !detail.buff) {
      continue
    }
    const actions = Object.keys(detail.usableInActionTypeMap || {})
      .map(actionTypeHrid => getKeyOf(actionTypeHrid))
      .filter(isAction)
    for (const action of actions) {
      applyScaledTemplate(buffs, action, detail.buff, level)
    }
  }
}

/** 快照未带成就加成表时，按已完成成就阶级现算 */
function applyAchievementTierBuffs(source: RawObject, gameData: RawObject, buffs: Record<string, number>) {
  const completed = new Set<string>()
  for (const [entryKey, rawValue] of toKeyedEntries(source.characterAchievements)) {
    const achievementHrid = normalizeHrid(rawValue?.achievementHrid || rawValue?.hrid || (String(entryKey).startsWith("/achievements/") ? entryKey : ""))
    const isCompleted = rawValue === true || rawValue?.isCompleted === true || rawValue?.completed === true
    if (achievementHrid && isCompleted) {
      completed.add(achievementHrid)
    }
  }
  if (!completed.size) {
    return
  }

  const achievementsByTier = new Map<string, string[]>()
  for (const achievement of Object.values(gameData.achievementDetailMap || {})) {
    const detail = achievement as RawObject
    const tierHrid = normalizeHrid(detail.tierHrid)
    if (!tierHrid || !detail.hrid) {
      continue
    }
    const list = achievementsByTier.get(tierHrid) || []
    list.push(String(detail.hrid))
    achievementsByTier.set(tierHrid, list)
  }

  for (const [tierHrid, achievementHrids] of achievementsByTier) {
    if (!achievementHrids.length || !achievementHrids.every(hrid => completed.has(hrid))) {
      continue
    }
    const tier = gameData.achievementTierDetailMap?.[tierHrid] as RawObject | undefined
    if (!tier?.buff) {
      continue
    }
    const actions = Object.keys(tier.usableInActionTypeMap || {})
      .map(actionTypeHrid => getKeyOf(actionTypeHrid))
      .filter(isAction)
    for (const action of actions) {
      applyScaledTemplate(buffs, action, tier.buff, 1)
    }
  }
}

/** 公会加成：购买等级与神龛等级取小值，套用到全部生活技能动作 */
function applyGuildBuffs(source: RawObject, gameData: RawObject, buffs: Record<string, number>) {
  const purchasedLevels: Record<string, number> = {}
  for (const [entryKey, rawValue] of toKeyedEntries(source.characterGuildBuffMap)) {
    const guildBuffHrid = normalizeHrid(rawValue?.guildBuffHrid || rawValue?.hrid || (String(entryKey).startsWith("/guild_buffs/") ? entryKey : ""))
    if (guildBuffHrid) {
      purchasedLevels[guildBuffHrid] = Math.max(0, Math.trunc(finiteNumber(rawValue?.level ?? rawValue, 0)))
    }
  }

  const buildingLevels = source.guildBuildingLevelMap
  if (!isPlainObject(buildingLevels)) {
    return
  }

  for (const detail of Object.values(gameData.guildBuffDetailMap || {})) {
    const buffDetail = detail as RawObject
    if (buffDetail.isCombat !== false) {
      continue
    }
    const purchasedLevel = purchasedLevels[String(buffDetail.hrid || "")] || 0
    const shrineValue = buildingLevels[String(buffDetail.shrineHrid || "")]
    const shrineLevel = Math.max(0, Math.trunc(finiteNumber(shrineValue?.level ?? shrineValue, 0)))
    const shrineMaximum = Math.max(0, Math.trunc(finiteNumber(gameData.guildShrineDetailMap?.[String(buffDetail.shrineHrid || "")]?.maxLevel, 0)))
    const costMaximum = Math.max(0, ...Object.keys(buffDetail.levelCosts || {}).map(level => Math.trunc(finiteNumber(level, 0))))
    const maximumLevel = shrineMaximum > 0 && costMaximum > 0
      ? Math.min(shrineMaximum, costMaximum)
      : Math.max(shrineMaximum, costMaximum)
    const effectiveLevel = Math.min(purchasedLevel, shrineLevel, maximumLevel || 0)
    if (effectiveLevel <= 0) {
      continue
    }
    for (const template of buffDetail.buffs || []) {
      for (const action of ACTION_KEYS) {
        applyScaledTemplate(buffs, action, template, effectiveLevel)
      }
    }
  }
}

/** 与 initBuffMap 的茶部分保持一致：饮料临时等级 / 效率 / 工匠茶等级要求等 */
function applyTeaBuffs(buffs: Record<string, number>, action: Action, teaHrids: string[], gameData: RawObject) {
  for (const teaHrid of teaHrids || []) {
    const item = gameData.itemDetailMap?.[teaHrid] as RawObject | undefined
    if (!Array.isArray(item?.consumableDetail?.buffs)) {
      continue
    }
    for (const buff of item.consumableDetail.buffs) {
      const concentration = buffs.drinkConcentration || 0
      if (buff.typeHrid === `/buff_types/${action}_level`) {
        addBuffValue(buffs, `${action}Level`, buff.flatBoost * (1 + concentration))
      }
      if (buff.typeHrid === "/buff_types/efficiency") {
        addBuffValue(buffs, `${action}Efficiency`, buff.flatBoost * (1 + concentration))
      }
      if (buff.typeHrid === "/buff_types/artisan") {
        addBuffValue(buffs, `${action}Artisan`, buff.flatBoost * (1 + concentration))
      }
      if (buff.typeHrid === "/buff_types/action_level") {
        addBuffValue(buffs, `${action}Level`, -buff.flatBoost)
      }
      if (buff.typeHrid === "/buff_types/gourmet") {
        addBuffValue(buffs, `${action}Gourmet`, buff.flatBoost * (1 + concentration))
      }
      if (buff.typeHrid === `/buff_types/${action}_success`) {
        addBuffValue(buffs, `${action}Success`, buff.ratioBoost * (1 + concentration))
      }
      if (buff.typeHrid === "/buff_types/blessed") {
        addBuffValue(buffs, `${action}Blessed`, buff.flatBoost * (1 + concentration))
      }
      if (buff.typeHrid === "/buff_types/action_speed") {
        addBuffValue(buffs, `${action}Speed`, buff.flatBoost * (1 + concentration))
      }
      if (buff.typeHrid === "/buff_types/gathering") {
        addBuffValue(buffs, `${action}Gathering`, buff.flatBoost * (1 + concentration))
      }
      if (buff.typeHrid === "/buff_types/processing") {
        addBuffValue(buffs, `${action}Processing`, buff.flatBoost * (1 + concentration))
      }
      if (buff.typeHrid === "/buff_types/wisdom") {
        addBuffValue(buffs, `${action}Experience`, buff.flatBoost * (1 + concentration))
      }
    }
  }
}

function hashString(text: string) {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16)
}

/**
 * 根据导入的角色快照构建个性化计算上下文。
 * 包含：已穿戴装备、各职业技能等级、房屋 / 社区 / 成就 / 个人 / 会员 / 公会加成，
 * 以及当前选择的饮料（沿用饮料选择里的自定义配置）。
 */
export function buildPersonalizedContext(
  payload: RawObject | null | undefined,
  gameData: RawObject | null | undefined,
  teaByAction: Partial<Record<Action, string[]>>
): PersonalizedContext | null {
  if (!isPlainObject(payload) || !gameData?.itemDetailMap) {
    return null
  }
  const source = resolvePayloadSource(payload)
  const buffs: Record<string, number> = {}

  /* 职业等级 */
  const levels: Partial<Record<Action, number>> = {}
  for (const [entryKey, rawSkill] of toKeyedEntries(source.characterSkills)) {
    const skillHrid = normalizeHrid(rawSkill?.skillHrid || rawSkill?.hrid || (String(entryKey).startsWith("/skills/") ? entryKey : ""))
    const action = getKeyOf(skillHrid)
    const level = Math.trunc(finiteNumber(rawSkill?.level ?? rawSkill, 0))
    if (isAction(action) && level > 0) {
      levels[action] = level
    }
  }

  /* 已穿戴装备（工具、身体、腿部、魅力与各通用部位） */
  const enhanceTable = gameData.enhancementLevelTotalBonusMultiplierTable
  for (const rawEntry of toValueList(source.characterItems)) {
    const entry = unwrapItem(rawEntry)
    if (!entry) {
      continue
    }
    const itemHrid = normalizeHrid(entry.itemHrid || entry.hrid || rawEntry?.itemHrid)
    const itemLocationHrid = normalizeHrid(entry.itemLocationHrid || rawEntry?.itemLocationHrid)
    const count = finiteNumber(entry.count ?? rawEntry?.count, 1)
    if (!itemHrid || count <= 0 || !itemLocationHrid) {
      continue
    }
    const item = gameData.itemDetailMap?.[itemHrid] as RawObject | undefined
    const equipmentType = normalizeHrid(item?.equipmentDetail?.type)
    const equipmentSlot = getKeyOf(equipmentType)
    if (!equipmentSlot || itemLocationHrid !== `/item_locations/${equipmentSlot}`) {
      continue
    }
    const enhancementLevel = Math.max(0, Math.min(20, Math.trunc(finiteNumber(entry.enhancementLevel ?? rawEntry?.enhancementLevel, 0))))
    const enhanceMultiplier = finiteNumber(enhanceTable?.[enhancementLevel], 0)
    const stats = item?.equipmentDetail?.noncombatStats as RawObject | undefined
    const bonuses = item?.equipmentDetail?.noncombatEnhancementBonuses as RawObject | undefined
    if (!stats) {
      continue
    }
    for (const [key, value] of Object.entries(stats)) {
      addBuffValue(buffs, key, finiteNumber(value, 0) + finiteNumber(bonuses?.[key], 0) * enhanceMultiplier)
    }
  }

  /* 快照里的各来源加成表 */
  let houseBuffCount = 0
  let communityBuffCount = 0
  let achievementBuffCount = 0
  for (const field of BUFF_SOURCE_FIELDS) {
    const count = applyActionBuffMap(source[field], buffs)
    if (field === "houseActionTypeBuffsMap") {
      houseBuffCount = count
    } else if (field === "communityActionTypeBuffsMap") {
      communityBuffCount = count
    } else if (field === "achievementActionTypeBuffsMap") {
      achievementBuffCount = count
    }
  }
  // 公会没有现成加成表，始终按公会 buff 等级与神龛等级现算
  applyGuildBuffs(source, gameData, buffs)

  /* 旧快照或缺失对应表时，按角色数据现算 */
  if (!houseBuffCount) {
    applyHouseRoomBuffs(source, gameData, buffs)
  }
  if (!communityBuffCount) {
    applyCommunityBuffLevels(source, gameData, buffs)
  }
  if (!achievementBuffCount) {
    applyAchievementTierBuffs(source, gameData, buffs)
  }

  /* 饮料：沿用页面里当前选中的饮料（含 DrinkPicker 自定义选择） */
  for (const action of ACTION_KEYS) {
    const teaHrids = teaByAction[action] || []
    applyTeaBuffs(buffs, action, teaHrids, gameData)
  }

  if (!Object.keys(levels).length && !Object.keys(buffs).length) {
    return null
  }
  const signature = hashString(JSON.stringify({ levels, buffs, tea: teaByAction }))
  return { levels, buffs, signature }
}

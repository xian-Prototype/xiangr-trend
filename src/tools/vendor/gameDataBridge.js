/**
 * 参考实现（MWICombatSimulator，MIT）的计算模块以「构建期生成的静态索引」为输入。
 * 本站的游戏数据是运行时从 public/data/data.json 拉取的，因此在 vendor 模块被导入时
 * 就地投影出同样的索引结构，让参考实现可以原样运行。
 *
 * 注意：本模块在导入时即捕获数据快照，调用方必须先 bindGameData 再动态导入 vendor
 * 计算器（见 src/tools/vendor/load.ts 与 src/tools/vendor/skillingWorker.js）。
 */
import { getBoundGameData } from './dataBinding.js'

const NANOSECONDS_PER_SECOND = 1_000_000_000

const SKILLING_ACTION_TYPE_HRIDS = Object.freeze([
  '/action_types/foraging',
  '/action_types/brewing',
  '/action_types/cheesesmithing',
  '/action_types/cooking',
  '/action_types/crafting',
  '/action_types/tailoring',
])
const SKILLING_ACTION_TYPE_SET = new Set(SKILLING_ACTION_TYPE_HRIDS)
const SKILLING_ACTION_FUNCTION_SET = new Set(['/action_functions/gathering', '/action_functions/production'])
const SKILLING_SKILL_HRIDS = Object.freeze(
  SKILLING_ACTION_TYPE_HRIDS.map((hrid) => hrid.replace('/action_types/', '/skills/')),
)
const SKILLING_STAT_PREFIXES = Object.freeze([
  'foraging',
  'gathering',
  'brewing',
  'cheesesmithing',
  'cooking',
  'crafting',
  'tailoring',
  'skilling',
])

const gameData = getBoundGameData() || {}

export const actionDetailMap = gameData.actionDetailMap || {}
export const itemDetailMap = gameData.itemDetailMap || {}
export const openableLootDropMap = gameData.openableLootDropMap || {}
export const shopItemDetailMap = gameData.shopItemDetailMap || {}
export const communityBuffTypeDetailMap = gameData.communityBuffTypeDetailMap || {}
export const enhancementLevelTotalBonusMultiplierTable = gameData.enhancementLevelTotalBonusMultiplierTable || []
export const levelExperienceTable = gameData.levelExperienceTable || []

// 参考实现的 itemDetailIndex 就是 itemDetailMap（按 hrid 索引），字段口径一致。
export const itemDetailIndex = itemDetailMap

// 商店收购价（vendor 兜底价），参考实现同样从 itemDetail 的 sellPrice 投影。
export const itemVendorPriceByHrid = Object.fromEntries(
  Object.values(itemDetailMap)
    .map((item) => [String(item?.hrid || ''), Math.max(0, Number(item?.sellPrice ?? 0))])
    .filter(([hrid]) => Boolean(hrid)),
)

export function getItemName(hrid, fallback = '') {
  const normalized = String(hrid || '')
  if (!normalized) {
    return String(fallback || '')
  }
  return String(itemDetailMap?.[normalized]?.name || fallback || normalized)
}

function normalizeNumberTable(table) {
  if (Array.isArray(table)) {
    return table.map((value) => Number(value ?? 0))
  }
  if (!table || typeof table !== 'object') {
    return []
  }
  const numericEntries = Object.entries(table)
    .map(([key, value]) => [Number(key), Number(value ?? 0)])
    .filter(([key]) => Number.isInteger(key) && key >= 0)
    .sort(([left], [right]) => left - right)
  if (numericEntries.length === 0) {
    return []
  }
  const result = Array(numericEntries[numericEntries.length - 1][0] + 1).fill(0)
  for (const [key, value] of numericEntries) {
    result[key] = value
  }
  return result
}

function normalizeItemAmounts(items) {
  if (!Array.isArray(items)) {
    return []
  }
  return items
    .map((entry) => ({
      itemHrid: String(entry?.itemHrid || ''),
      count: Number(entry?.count ?? 0),
    }))
    .filter((entry) => entry.itemHrid && Number.isFinite(entry.count) && entry.count > 0)
}

function normalizeLootDrops(drops) {
  if (!Array.isArray(drops)) {
    return []
  }
  return drops
    .map((entry) => ({
      itemHrid: String(entry?.itemHrid || ''),
      dropRate: Number(entry?.dropRate ?? 0),
      dropRatePerDifficultyTier: Number(entry?.dropRatePerDifficultyTier ?? 0),
      minCount: Number(entry?.minCount ?? 0),
      maxCount: Number(entry?.maxCount ?? 0),
    }))
    .filter(
      (entry) =>
        entry.itemHrid &&
        Number.isFinite(entry.dropRate) &&
        Number.isFinite(entry.dropRatePerDifficultyTier) &&
        Number.isFinite(entry.minCount) &&
        Number.isFinite(entry.maxCount) &&
        entry.maxCount > 0,
    )
}

function createBuffSummary(buff) {
  const typeHrid = String(buff?.typeHrid || '')
  if (!typeHrid) {
    return null
  }
  return {
    uniqueHrid: String(buff?.uniqueHrid || ''),
    typeHrid,
    ratioBoost: Number(buff?.ratioBoost ?? 0),
    ratioBoostLevelBonus: Number(buff?.ratioBoostLevelBonus ?? 0),
    flatBoost: Number(buff?.flatBoost ?? 0),
    flatBoostLevelBonus: Number(buff?.flatBoostLevelBonus ?? 0),
  }
}

function normalizeBuffs(buffs) {
  const source = Array.isArray(buffs) ? buffs : buffs && typeof buffs === 'object' ? [buffs] : []
  return source.map(createBuffSummary).filter(Boolean)
}

function resolveBuffDurationSeconds(buffs) {
  const source = Array.isArray(buffs) ? buffs : buffs && typeof buffs === 'object' ? [buffs] : []
  const durations = source
    .map((buff) => Number(buff?.duration ?? 0) / NANOSECONDS_PER_SECOND)
    .filter((duration) => Number.isFinite(duration) && duration > 0)
  return durations.length > 0 ? Math.min(...durations) : 0
}

function createCatalogItem(item) {
  const hrid = String(item?.hrid || '')
  return {
    hrid,
    name: String(item?.name || hrid),
    categoryHrid: String(item?.categoryHrid || ''),
    itemLevel: Number(item?.itemLevel ?? 0),
    sellPrice: Math.max(0, Number(item?.sellPrice ?? 0)),
    sortIndex: Number(item?.sortIndex ?? 0),
    isTradable: item?.isTradable === true,
  }
}

function hasSkillingSupportStat(stats) {
  return Object.keys(stats || {}).some(
    (key) =>
      SKILLING_STAT_PREFIXES.some((prefix) => key.startsWith(prefix)) ||
      key === 'actionSpeed' ||
      key === 'wisdom' ||
      key === 'drinkConcentration',
  )
}

/** 参考仓库 scripts/build-game-data-index.mjs 里 createSkillingIndex 的运行时版本 */
function createSkillingIndex() {
  const actions = Object.values(actionDetailMap || {})
    .filter(
      (action) =>
        SKILLING_ACTION_FUNCTION_SET.has(String(action?.function || '')) &&
        SKILLING_ACTION_TYPE_SET.has(String(action?.type || '')),
    )
    .map((action) => ({
      hrid: String(action?.hrid || ''),
      name: String(action?.name || action?.hrid || ''),
      type: String(action?.type || ''),
      category: String(action?.category || ''),
      sortIndex: Number(action?.sortIndex ?? 0),
      levelRequirement: {
        skillHrid: String(action?.levelRequirement?.skillHrid || ''),
        level: Number(action?.levelRequirement?.level ?? 1),
      },
      baseTimeSeconds: Number(action?.baseTimeCost ?? 0) / NANOSECONDS_PER_SECOND,
      experienceGain: {
        skillHrid: String(action?.experienceGain?.skillHrid || ''),
        value: Number(action?.experienceGain?.value ?? 0),
      },
      inputItems: normalizeItemAmounts(action?.inputItems),
      outputItems: normalizeItemAmounts(action?.outputItems),
      ...(Array.isArray(action?.dropTable) && action.dropTable.length > 0
        ? { dropTable: normalizeLootDrops(action.dropTable) }
        : {}),
      upgradeItemHrid: String(action?.upgradeItemHrid || ''),
      retainAllEnhancement: action?.retainAllEnhancement === true,
      essenceDropTable: normalizeLootDrops(action?.essenceDropTable),
      rareDropTable: normalizeLootDrops(action?.rareDropTable),
    }))
    .filter(
      (action) =>
        action.hrid && action.levelRequirement.skillHrid && action.baseTimeSeconds > 0 && action.experienceGain.value > 0,
    )
    .sort(
      (left, right) =>
        SKILLING_ACTION_TYPE_HRIDS.indexOf(left.type) - SKILLING_ACTION_TYPE_HRIDS.indexOf(right.type) ||
        left.sortIndex - right.sortIndex ||
        left.name.localeCompare(right.name),
    )

  const equipment = []
  const equipmentItemHrids = []
  const drinks = []
  for (const item of Object.values(itemDetailMap || {})) {
    const equipmentDetail = item?.equipmentDetail || {}
    const noncombatStats = equipmentDetail?.noncombatStats || {}
    const noncombatEnhancementBonuses = equipmentDetail?.noncombatEnhancementBonuses || {}
    const drinkSlots = Number(equipmentDetail?.combatStats?.drinkSlots ?? 0)
    if (String(item?.categoryHrid || '') === '/item_categories/equipment' && String(item?.hrid || '')) {
      equipmentItemHrids.push(String(item.hrid))
    }
    if (
      String(item?.categoryHrid || '') === '/item_categories/equipment' &&
      (drinkSlots > 0 || hasSkillingSupportStat(noncombatStats) || hasSkillingSupportStat(noncombatEnhancementBonuses))
    ) {
      equipment.push({
        ...createCatalogItem(item),
        equipmentType: String(equipmentDetail?.type || ''),
        levelRequirements: Array.isArray(equipmentDetail?.levelRequirements)
          ? equipmentDetail.levelRequirements
              .map((requirement) => ({
                skillHrid: String(requirement?.skillHrid || ''),
                level: Number(requirement?.level ?? 1),
              }))
              .filter((requirement) => requirement.skillHrid)
          : [],
        drinkSlots: Math.max(0, drinkSlots),
        noncombatStats,
        noncombatEnhancementBonuses,
      })
    }

    const usableInActionTypeMap = Object.fromEntries(
      SKILLING_ACTION_TYPE_HRIDS.filter(
        (actionTypeHrid) => item?.consumableDetail?.usableInActionTypeMap?.[actionTypeHrid] === true,
      ).map((actionTypeHrid) => [actionTypeHrid, true]),
    )
    const buffs = normalizeBuffs(item?.consumableDetail?.buffs)
    if (
      String(item?.categoryHrid || '') === '/item_categories/drink' &&
      Object.keys(usableInActionTypeMap).length > 0 &&
      buffs.length > 0
    ) {
      drinks.push({
        ...createCatalogItem(item),
        usableInActionTypeMap,
        durationSeconds: resolveBuffDurationSeconds(item?.consumableDetail?.buffs),
        buffs,
      })
    }
  }

  const compareCatalogItems = (left, right) =>
    Number(left?.itemLevel ?? 0) - Number(right?.itemLevel ?? 0) ||
    Number(left?.sortIndex ?? 0) - Number(right?.sortIndex ?? 0) ||
    String(left?.name || '').localeCompare(String(right?.name || ''))
  equipment.sort(compareCatalogItems)
  drinks.sort(compareCatalogItems)

  return {
    actionTypeHrids: SKILLING_ACTION_TYPE_HRIDS,
    skillHrids: SKILLING_SKILL_HRIDS,
    actions,
    equipment,
    equipmentItemHrids: Array.from(new Set(equipmentItemHrids)).sort(),
    drinks,
    totalBonusMultipliers: normalizeNumberTable(enhancementLevelTotalBonusMultiplierTable),
  }
}

// Worker 侧不需要（也不方便）传全量 itemDetailMap，可直接绑定主线程算好的技能索引。
export const skillingData = gameData.skillingIndex || createSkillingIndex()

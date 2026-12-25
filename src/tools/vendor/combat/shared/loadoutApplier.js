/**
 * 游戏内配装（Loadout）与手动槽位覆盖的套用逻辑。
 *
 * 与参考实现 simulatorStore.applyActivePlayerLoadout 同口径：配装是「装备 + 食物 + 饮品 +
 * 技能 + 触发器」五件套快照，套用时整体覆盖对应五项；等级/房屋/公会增益/卷轴等不属于配装。
 * 技能等级属于角色（不随配装走）：套用前先把当前槽位等级并入 abilityLevels，新槽位按 hrid 查表，
 * 查不到才回落 1 级。
 *
 * 主线程（页面展示有效配置）与 Worker（真正参与模拟）共用本模块，保证两侧口径一致。
 */
const COMBAT_ACTION_TYPE_HRID = '/action_types/combat'
const LOADOUT_ABILITY_SLOT_COUNT = 5
const LOADOUT_CONSUMABLE_SLOT_COUNT = 3
const MAX_ABILITY_LEVEL = 400
const MAX_ENHANCEMENT_LEVEL = 20

function toFiniteInt(value, fallback = 0) {
  const parsed = Math.floor(Number(value))
  return Number.isFinite(parsed) ? parsed : fallback
}

export function isCombatLoadoutEntry(entry) {
  const actionTypeHrid = String(entry?.actionTypeHrid || '')
  // actionTypeHrid 为空（通用配装）无法证明是非战斗配装，一律放行
  return actionTypeHrid === COMBAT_ACTION_TYPE_HRID || actionTypeHrid === ''
}

export function getCombatLoadouts(player) {
  const list = Array.isArray(player?.loadouts) ? player.loadouts : []
  return list.filter(isCombatLoadoutEntry)
}

function rememberAbilityLevels(player) {
  if (!player.abilityLevels || typeof player.abilityLevels !== 'object') {
    player.abilityLevels = {}
  }
  for (const entry of Array.isArray(player.abilities) ? player.abilities : []) {
    const hrid = String(entry?.abilityHrid || '')
    const level = toFiniteInt(entry?.level, 0)
    // 1 级是「未学过 / 归一化缺省值」，不能写进权威表
    if (!hrid || level <= 1) {
      continue
    }
    const known = toFiniteInt(player.abilityLevels[hrid], 0)
    if (level > known) {
      player.abilityLevels[hrid] = Math.min(MAX_ABILITY_LEVEL, level)
    }
  }
}

function resolveAbilityLevel(player, hrid) {
  const known = toFiniteInt(player?.abilityLevels?.[hrid], 0)
  return known > 0 ? Math.min(MAX_ABILITY_LEVEL, known) : 1
}

/** 套用游戏内配装；返回是否套用成功（配装不存在时不动玩家配置） */
export function applyLoadoutToPlayer(player, loadoutId) {
  const id = String(loadoutId || '').trim()
  if (!player || !id) {
    return false
  }
  const loadout = getCombatLoadouts(player).find((entry) => String(entry?.id || '') === id)
  if (!loadout) {
    return false
  }

  for (const [slot, entry] of Object.entries(loadout.equipment || {})) {
    if (!player.equipment || player.equipment[slot] === undefined) {
      continue
    }
    player.equipment[slot] = {
      itemHrid: String(entry?.itemHrid || ''),
      enhancementLevel: Math.min(MAX_ENHANCEMENT_LEVEL, Math.max(0, toFiniteInt(entry?.enhancementLevel, 0)))
    }
  }

  player.food = Array.from({ length: LOADOUT_CONSUMABLE_SLOT_COUNT }, (unused, index) =>
    String(loadout.food?.[index] || ''))
  player.drinks = Array.from({ length: LOADOUT_CONSUMABLE_SLOT_COUNT }, (unused, index) =>
    String(loadout.drinks?.[index] || ''))

  rememberAbilityLevels(player)
  player.abilities = Array.from({ length: LOADOUT_ABILITY_SLOT_COUNT }, (unused, index) => {
    const abilityHrid = String(loadout.abilities?.[index]?.abilityHrid || '')
    return {
      abilityHrid,
      level: abilityHrid ? resolveAbilityLevel(player, abilityHrid) : 1
    }
  })
  rememberAbilityLevels(player)

  player.triggerMap = JSON.parse(JSON.stringify(loadout.triggerMap || {}))
  return true
}

/** 页面手动微调：食物/饮品/技能槽整体覆盖（配装之后应用） */
export function applyCustomLoadoutToPlayer(player, custom) {
  if (!player || !custom || typeof custom !== 'object') {
    return false
  }

  if (Array.isArray(custom.food)) {
    player.food = Array.from({ length: LOADOUT_CONSUMABLE_SLOT_COUNT }, (unused, index) =>
      String(custom.food[index] || ''))
  }
  if (Array.isArray(custom.drinks)) {
    player.drinks = Array.from({ length: LOADOUT_CONSUMABLE_SLOT_COUNT }, (unused, index) =>
      String(custom.drinks[index] || ''))
  }
  if (Array.isArray(custom.abilities)) {
    rememberAbilityLevels(player)
    player.abilities = Array.from({ length: LOADOUT_ABILITY_SLOT_COUNT }, (unused, index) => {
      const entry = custom.abilities[index] || {}
      const abilityHrid = String(entry.abilityHrid || '')
      const level = Math.min(MAX_ABILITY_LEVEL, Math.max(1, toFiniteInt(entry.level, 1)))
      return { abilityHrid, level: abilityHrid ? level : 1 }
    })
    rememberAbilityLevels(player)
  }

  return true
}

import type { Equipment, ItemDetail } from "@/tools/types/game"

export function getKeyOf(hrid?: string) {
  return hrid?.split("/").pop()
}
export function getTypeOf(hrid?: string) {
  return hrid?.split("/")[1]
}
// 图标雪碧图版本：actions.svg 内容更新后必须递增，否则浏览器沿用旧缓存会显示空白
const ICON_SPRITE_VERSION = "2026-12-27-achievement-ability-monster-icons"

export function getIconOf(hrid?: string) {
  const type = getTypeOf(hrid)
  const key = getKeyOf(hrid)
  return `${import.meta.env.BASE_URL}sprites/${type}.svg?v=${ICON_SPRITE_VERSION}#${key}`
}

/**
 * 战斗目标的图标 hrid：星球与地下城在 actions.svg 里有专属图标，
 * 单体区域的怪物只收录在 monsters.svg，这里把这类 action hrid 换成同名怪物 hrid
 */
export function resolveCombatIconHrid(hrid?: string, gameData?: Record<string, any> | null) {
  if (!hrid || !hrid.startsWith("/actions/combat/")) {
    return hrid
  }
  const key = getKeyOf(hrid)
  if (!key) {
    return hrid
  }
  const monsterHrid = `/monsters/${key}`
  const monsterMap = gameData?.combatMonsterDetailMap as Record<string, unknown> | undefined
  return monsterMap && monsterMap[monsterHrid] ? monsterHrid : hrid
}

export function getEquipmentTypeOf(item: ItemDetail): Equipment {
  return item.equipmentDetail?.type?.split("/").pop() as Equipment
}

export function isRefined(item: ItemDetail) {
  return item.hrid.endsWith("_refined")
}

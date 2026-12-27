import type { Equipment, ItemDetail } from "@/tools/types/game"

export function getKeyOf(hrid?: string) {
  return hrid?.split("/").pop()
}
export function getTypeOf(hrid?: string) {
  return hrid?.split("/")[1]
}
// 图标雪碧图版本：actions.svg 内容更新后必须递增，否则浏览器沿用旧缓存会显示空白
const ICON_SPRITE_VERSION = "2026-12-27-constellation-icons"

export function getIconOf(hrid?: string) {
  const type = getTypeOf(hrid)
  const key = getKeyOf(hrid)
  return `${import.meta.env.BASE_URL}sprites/${type}.svg?v=${ICON_SPRITE_VERSION}#${key}`
}

export function getEquipmentTypeOf(item: ItemDetail): Equipment {
  return item.equipmentDetail?.type?.split("/").pop() as Equipment
}

export function isRefined(item: ItemDetail) {
  return item.hrid.endsWith("_refined")
}

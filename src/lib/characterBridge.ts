/**
 * 与「Xiangr 角色一键导入」油猴脚本（移植自 MWICombatSimulator 的主站导入脚本）对接。
 * 脚本在页面锚点上注入导入按钮，拿到角色后通过 postMessage 把 payload 交给页面；
 * 这里负责落盘成站内快照并回执，脚本据此显示成功/失败。
 */
import { writeJSON } from "@/lib/storage"

const SNAPSHOT_KEY = "xiangr-trend:character-snapshot"
const BRIDGE_CHANNEL = "mwi-tm-bridge"
const IMPORT_MESSAGE = "mwi-tm-import"
const RESULT_MESSAGE = "mwi-tm-import-result"

/** 导入成功事件：页面监听后刷新自己的数据 */
export const CHARACTER_IMPORTED_EVENT = "xiangr-character-imported"

interface ImportMessage {
  channel?: string
  type?: string
  requestId?: string
  payload?: Record<string, any>
  importTarget?: string
}

/** 脚本的 payload 直接是角色数据；个别格式会多包一层 profile */
function resolveCharacterPayload(payload: Record<string, any> | undefined) {
  if (!payload || typeof payload !== "object") {
    return null
  }
  const candidate = Array.isArray(payload.characterItems) || Array.isArray(payload.characterSkills)
    ? payload
    : payload.profile && typeof payload.profile === "object"
      ? (payload.profile as Record<string, any>)
      : null
  if (!candidate) {
    return null
  }
  return Array.isArray(candidate.characterItems) || Array.isArray(candidate.characterSkills) ? candidate : null
}

function handleMessage(event: MessageEvent) {
  if (event.origin !== window.location.origin) {
    return
  }
  const data = event.data as ImportMessage
  if (!data || data.channel !== BRIDGE_CHANNEL || data.type !== IMPORT_MESSAGE) {
    return
  }
  const character = resolveCharacterPayload(data.payload)
  if (character) {
    const text = JSON.stringify({
      source: "milkywayidle",
      type: "init_character_data",
      capturedAt: new Date().toISOString(),
      payload: character
    })
    writeJSON(SNAPSHOT_KEY, { savedAt: Date.now(), text })
    window.dispatchEvent(new CustomEvent(CHARACTER_IMPORTED_EVENT))
  }
  window.postMessage(
    {
      channel: BRIDGE_CHANNEL,
      type: RESULT_MESSAGE,
      requestId: data.requestId,
      ok: Boolean(character),
      message: character ? "" : "角色数据格式无法识别",
      itemCount: character?.characterItems?.length ?? 0
    },
    window.location.origin
  )
}

export function registerCharacterImportBridge() {
  window.addEventListener("message", handleMessage)
}

export function readCharacterSnapshot<T = Record<string, any>>(): T | null {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

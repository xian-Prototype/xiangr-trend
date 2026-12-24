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

export const IMPORT_SCRIPT_URL = `${import.meta.env.BASE_URL}userscript/mwi-main-site-import.user.js`

export interface ImportScriptState {
  /** 脚本是否已在当前页面注入 */
  installed: boolean
  /** 已安装脚本的版本（读 <html> 上脚本自写的属性） */
  version: string
  /** 站点上的最新版本（读脚本头部 @version） */
  latest: string
  outdated: boolean
}

function parseVersion(value: string) {
  return String(value || "")
    .split(".")
    .map(part => Number.parseInt(part, 10) || 0)
}

function isOlderVersion(installed: string, latest: string) {
  if (!installed || !latest) {
    return false
  }
  const left = parseVersion(installed)
  const right = parseVersion(latest)
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const a = left[index] ?? 0
    const b = right[index] ?? 0
    if (a !== b) {
      return a < b
    }
  }
  return false
}

/** 只取脚本头部解析 @version，避免每次加载整份 200KB 脚本 */
async function fetchLatestScriptVersion() {
  try {
    const response = await fetch(IMPORT_SCRIPT_URL, { headers: { Range: "bytes=0-1024" } })
    if (!response.ok && response.status !== 206) {
      return ""
    }
    const text = await response.text()
    const matched = text.match(/@version\s+(\S+)/)
    return matched ? matched[1].trim() : ""
  } catch {
    return ""
  }
}

export async function inspectImportScript(): Promise<ImportScriptState> {
  const root = document.documentElement
  const installed =
    root.hasAttribute("data-mwi-tm-import-script") || Boolean(document.getElementById("mwi-tm-import-control"))
  const version = String(root.getAttribute("data-mwi-tm-import-script-version") || "").trim()
  const latest = await fetchLatestScriptVersion()
  return {
    installed,
    version,
    latest,
    outdated: installed && isOlderVersion(version, latest)
  }
}

